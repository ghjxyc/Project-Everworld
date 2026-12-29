import { describe, expect, it } from 'vitest';
import {
  advanceDialogue,
  buildDialogueTree,
  chooseDialogueOption,
  createDialogueSession,
  getCurrentDialogueLine,
  getDialogueNode,
  getVisibleDialogueChoices,
  isAtLastDialogueLine,
  type DialogueContext,
} from '../src/game/dialogues';

const baseContext = (): DialogueContext => ({
  phase: 'day',
  ember: { status: 'not-started', step: '' },
  highland: { status: 'not-started', step: '' },
  night: { status: 'not-started', step: '' },
  hasLampOil: false,
  lanternActive: false,
  campCleared: false,
  patrolVisited: 0,
});

function gotoLastLine(tree: ReturnType<typeof buildDialogueTree>) {
  let state = createDialogueSession(tree);
  while (!isAtLastDialogueLine(tree, state)) state = advanceDialogue(tree, state).state;
  return state;
}

describe('dialogue data and state machine (Phase 03-C)', () => {
  it('keeper offers the ember quest only before it starts and changes lines by step', () => {
    const ctx = baseContext();
    const startTree = buildDialogueTree('keeper', ctx);
    const startNode = startTree.nodes[startTree.start]!;
    expect(startNode.choices?.[0]?.action).toBe('accept-quest-ember');
    expect(startNode.choices?.[0]?.next).toBe('ember-accepted');

    const collectTree = buildDialogueTree('keeper', {
      ...ctx,
      ember: { status: 'active', step: 'collect' },
    });
    expect(getCurrentDialogueLine(collectTree, createDialogueSession(collectTree))).toContain('采集');
    expect(collectTree.nodes[collectTree.start]!.choices?.[0]?.action).toBeUndefined();

    const craftTree = buildDialogueTree('keeper', {
      ...ctx,
      ember: { status: 'active', step: 'craft' },
    });
    expect(getCurrentDialogueLine(craftTree, createDialogueSession(craftTree))).toContain('工坊');

    const deliverTree = buildDialogueTree('keeper', {
      ...ctx,
      ember: { status: 'active', step: 'deliver' },
      hasLampOil: true,
    });
    expect(getCurrentDialogueLine(deliverTree, createDialogueSession(deliverTree))).toContain('驿火');
  });

  it('keeper offers the ember turn-in only when the player actually carries lamp oil', () => {
    const ctx = baseContext();
    const deliverable = buildDialogueTree('keeper', {
      ...ctx,
      ember: { status: 'active', step: 'deliver' },
      hasLampOil: true,
    });
    const choice = deliverable.nodes[deliverable.start]!.choices?.[0];
    expect(choice?.action).toBe('turnin-quest-ember');
    expect(choice?.next).toBe('ember-thanks');
    expect(deliverable.nodes['ember-thanks']).toBeDefined();

    const stale = buildDialogueTree('keeper', {
      ...ctx,
      ember: { status: 'active', step: 'deliver' },
      hasLampOil: false,
    });
    expect(stale.nodes[stale.start]!.choices?.some((item) => item.action === 'turnin-quest-ember')).toBe(false);
    expect(getCurrentDialogueLine(stale, createDialogueSession(stale))).toContain('工坊');
  });

  it('keeper offers highland clearing after ember completion and adapts if the camp is already cleared', () => {
    const ctx = baseContext();
    const normal = buildDialogueTree('keeper', {
      ...ctx,
      ember: { status: 'completed', step: 'done' },
    });
    expect(normal.nodes[normal.start]!.choices?.[0]?.action).toBe('accept-quest-highland');
    expect(normal.nodes[normal.start]!.lines.join('')).toContain('星风营地');

    const cleared = buildDialogueTree('keeper', {
      ...ctx,
      ember: { status: 'completed', step: 'done' },
      campCleared: true,
    });
    expect(cleared.nodes[cleared.start]!.lines.join('')).toContain('已经被清掉');
  });

  it('keeper offers highland turn-in only when the quest is returning or the camp is cleared', () => {
    const ctx = baseContext();
    const clearing = buildDialogueTree('keeper', {
      ...ctx,
      ember: { status: 'completed', step: 'done' },
      highland: { status: 'active', step: 'clear' },
    });
    expect(clearing.nodes[clearing.start]!.choices?.some((choice) => choice.action?.startsWith('turnin-'))).toBe(false);

    const returning = buildDialogueTree('keeper', {
      ...ctx,
      ember: { status: 'completed', step: 'done' },
      highland: { status: 'active', step: 'return' },
    });
    expect(returning.nodes[returning.start]!.choices?.[0]?.action).toBe('turnin-quest-highland');

    const clearedReturn = buildDialogueTree('keeper', {
      ...ctx,
      ember: { status: 'completed', step: 'done' },
      highland: { status: 'active', step: 'clear' },
      campCleared: true,
    });
    expect(clearedReturn.nodes[clearedReturn.start]!.choices?.[0]?.action).toBe('turnin-quest-highland');
  });

  it('artisan gives recipe hints and reacts to lamp oil in the bag', () => {
    const ctx = baseContext();
    const recipes = buildDialogueTree('artisan', ctx);
    const session = gotoLastLine(recipes);
    const result = chooseDialogueOption(recipes, session, 0);
    expect(result.state.nodeId).toBe('recipes');
    expect(getCurrentDialogueLine(recipes, result.state)).toContain('星辉草 ×2');
    let recipeState = result.state;
    while (recipeState.nodeId === 'recipes' && !isAtLastDialogueLine(recipes, recipeState)) {
      recipeState = advanceDialogue(recipes, recipeState).state;
    }
    expect(recipeState.nodeId).toBe('recipes');
    expect(advanceDialogue(recipes, recipeState).state.nodeId).toBe('bye');

    const smelling = buildDialogueTree('artisan', { ...ctx, hasLampOil: true });
    expect(getCurrentDialogueLine(smelling, createDialogueSession(smelling))).toContain('灯油熬出来了');
  });

  it('ranger gating distinguishes locked, day, unlit night, lit night and ready-to-turn-in states', () => {
    const ctx = baseContext();
    const locked = buildDialogueTree('ranger', ctx);
    expect(locked.nodes[locked.start]!.choices?.some((choice) => choice.action === 'accept-quest-night')).toBe(false);
    expect(locked.nodes[locked.start]!.lines.join('')).toContain('先把驿火和高地的事处理完');

    const notStarted = buildDialogueTree('ranger', {
      ...ctx,
      highland: { status: 'completed', step: 'done' },
    });
    expect(notStarted.nodes[notStarted.start]!.choices?.[0]?.action).toBe('accept-quest-night');

    const dayPrep = buildDialogueTree('ranger', {
      ...ctx,
      night: { status: 'active', step: 'prepare' },
    });
    expect(getCurrentDialogueLine(dayPrep, createDialogueSession(dayPrep))).toContain('休憩处');

    const unlit = buildDialogueTree('ranger', {
      ...ctx,
      phase: 'night',
      night: { status: 'active', step: 'prepare' },
    });
    expect(getCurrentDialogueLine(unlit, createDialogueSession(unlit))).toContain('灯油');

    const lit = buildDialogueTree('ranger', {
      ...ctx,
      phase: 'night',
      lanternActive: true,
      night: { status: 'active', step: 'prepare' },
    });
    expect(getCurrentDialogueLine(lit, createDialogueSession(lit))).toContain('灯亮着');

    const patrol = buildDialogueTree('ranger', {
      ...ctx,
      phase: 'night',
      lanternActive: true,
      night: { status: 'active', step: 'patrol' },
      patrolVisited: 1,
    });
    expect(getCurrentDialogueLine(patrol, createDialogueSession(patrol))).toContain('还有 2 处');

    const returning = buildDialogueTree('ranger', {
      ...ctx,
      night: { status: 'active', step: 'return' },
    });
    expect(returning.nodes[returning.start]!.choices?.[0]?.action).toBe('turnin-quest-night');
  });

  it('advances lines in order, reveals choices only on the last line, and stops auto-finishing on choices', () => {
    const tree = buildDialogueTree('keeper', baseContext());
    let state = createDialogueSession(tree);
    const node = getDialogueNode(tree, state);
    expect(node.lines).toHaveLength(2);
    expect(getVisibleDialogueChoices(tree, state)).toHaveLength(0);
    expect(isAtLastDialogueLine(tree, state)).toBe(false);
    const step1 = advanceDialogue(tree, state);
    state = step1.state;
    expect(state.lineIndex).toBe(1);
    expect(step1.done).toBe(false);
    expect(isAtLastDialogueLine(tree, state)).toBe(true);
    expect(getVisibleDialogueChoices(tree, state)).toHaveLength(2);
    const blocked = advanceDialogue(tree, state);
    expect(blocked.state).toEqual(state);
    expect(blocked.done).toBe(false);
    expect(blocked.action).toBeNull();
  });

  it('choosing a quest choice returns its action and moves to the next node', () => {
    const tree = buildDialogueTree('keeper', baseContext());
    const state = { ...createDialogueSession(tree), lineIndex: 1 };
    const accepted = chooseDialogueOption(tree, state, 0);
    expect(accepted.action).toBe('accept-quest-ember');
    expect(accepted.done).toBe(false);
    expect(accepted.state.nodeId).toBe('ember-accepted');
    expect(accepted.state.lineIndex).toBe(0);
    const afterLine = advanceDialogue(tree, accepted.state);
    expect(afterLine.state.lineIndex).toBe(1);
    const finished = advanceDialogue(tree, afterLine.state);
    expect(finished.done).toBe(true);
    expect(finished.action).toBeNull();
  });

  it('choosing a dialogue choice before the last line or out of bounds is a safe no-op', () => {
    const tree = buildDialogueTree('keeper', baseContext());
    const firstLine = createDialogueSession(tree);
    expect(chooseDialogueOption(tree, firstLine, 0).state).toEqual(firstLine);
    const lastLine = { ...firstLine, lineIndex: 1 };
    expect(chooseDialogueOption(tree, lastLine, 99).state).toEqual(lastLine);
  });

  it('declining a quest choice closes without emitting an action', () => {
    const tree = buildDialogueTree('keeper', baseContext());
    const state = { ...createDialogueSession(tree), lineIndex: 1 };
    const decline = chooseDialogueOption(tree, state, 1);
    expect(decline.action).toBeNull();
    expect(decline.done).toBe(false);
    expect(decline.state.nodeId).toBe('bye');
    const done = advanceDialogue(tree, decline.state);
    expect(done.done).toBe(true);
  });

  it('fires a node-level action once when leaving the node', () => {
    const tree = {
      id: 'test',
      npcId: 'keeper' as const,
      start: 'a',
      nodes: {
        a: { id: 'a', lines: ['hello'], action: 'turnin-quest-highland' as const, next: 'b' },
        b: { id: 'b', lines: ['done'] },
      },
    };
    const state = createDialogueSession(tree);
    const next = advanceDialogue(tree, state);
    expect(next.action).toBe('turnin-quest-highland');
    expect(next.state.nodeId).toBe('b');
    expect(next.done).toBe(false);
    const finish = advanceDialogue(tree, next.state);
    expect(finish.done).toBe(true);
    expect(finish.action).toBeNull();
  });

  it('handles empty dialogue sessions safely and stays deterministic', () => {
    const tree = buildDialogueTree('artisan', baseContext());
    const session = createDialogueSession(tree, 'non-existent-node');
    expect(session.nodeId).toBe(tree.start);
    expect(getCurrentDialogueLine(tree, session)).toBe(tree.nodes[tree.start]!.lines[0]);
    expect(createDialogueSession(tree)).toEqual(createDialogueSession(tree));
  });
});