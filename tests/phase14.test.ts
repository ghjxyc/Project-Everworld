import { describe, expect, it } from 'vitest';
import {
  MAINLINE_TASKS,
  createInitialMainline,
  createMainlinePrefix,
  getActTransitionCopy,
} from '../src/game/mainline';
import {
  getMainlineEncounterBanner,
} from '../src/game/combatFeedback';
import { getMainlineGuidance, getMainlineProgressHint } from '../src/game/mainline';
import { getTimePhase, ENDING_DAWN_MINUTE } from '../src/game/worldTime';
import { getEnemyDefinition } from '../src/game/enemySystem';

const ctxIdle = { wetlandVisited: false, frostveilVisited: false };

describe('Phase 14-B mainline guidance & pacing helpers', () => {
  it('every active mainline task has a concrete nearest-goal target', () => {
    for (const task of MAINLINE_TASKS.filter((entry) => entry.id !== 'main-01' && entry.id !== 'main-02' && entry.id !== 'main-03')) {
      const save = createMainlinePrefix(task.id);
      const guidance = getMainlineGuidance(save, ctxIdle, 0, 0);
      expect(guidance, `${task.id} guidance`).not.toBeNull();
      expect(guidance!.label.length).toBeGreaterThan(0);
      expect(Number.isFinite(guidance!.distance)).toBe(true);
      expect(guidance!.text).toContain(guidance!.label);
    }
  });

  it('two-step tasks switch targets as the player makes progress', () => {
    const m06 = createMainlinePrefix('main-06');
    const m06Start = getMainlineGuidance(m06, ctxIdle, 0, 0)!;
    expect(m06Start.targetId).toBe('wetland-entry');
    expect(m06Start.x).toBe(0);
    expect(m06Start.z).toBe(68);
    const m06Ferry = getMainlineGuidance(m06, { wetlandVisited: true, frostveilVisited: false }, 0, 70)!;
    expect(m06Ferry.targetId).toBe('wetland-ferry-log');
    expect(m06Ferry.x).toBe(-20);

    const m10 = createMainlinePrefix('main-10');
    const m10Gate = getMainlineGuidance(m10, ctxIdle, 0, 0)!;
    expect(m10Gate.targetId).toBe('frostveil-gate');
    expect(m10Gate.z).toBe(-60);
    const m10Mirror = getMainlineGuidance(m10, { wetlandVisited: true, frostveilVisited: true }, 0, -100)!;
    expect(m10Mirror.targetId).toBe('frostveil-mirrors');
    expect(m10Mirror.x).toBe(-10);
  });

  it('ending and unstarted states do not show a mainline arrow', () => {
    const initial = createInitialMainline();
    expect(getMainlineGuidance(initial, ctxIdle, 0, 0)).toBeNull();
    const done = { ...createMainlinePrefix('main-15'), endingSeen: true, activeTaskId: null, completed: [...MAINLINE_TASKS.map((t) => t.id)] };
    expect(getMainlineGuidance(done as never, ctxIdle, 0, 0)).toBeNull();
  });

  it('act transitions are limited to the three act/ending entries', () => {
    const transitions = MAINLINE_TASKS.map((t) => t.id).filter((id) => getActTransitionCopy(id) !== null);
    expect(transitions).toEqual(['main-06', 'main-10', 'main-15']);
    for (const id of transitions) {
      const copy = getActTransitionCopy(id)!;
      expect(copy.title.length).toBeGreaterThan(3);
      expect(copy.message.length).toBeGreaterThan(10);
    }
  });

  it('NPC progress hints exist for active non-talk objectives and never override dialogue offers', () => {
    const m05 = createMainlinePrefix('main-05');
    expect(getMainlineProgressHint(m05, 'keeper')).toContain('东林');
    expect(getMainlineProgressHint(m05, 'ranger')).toContain('突进');
    expect(getMainlineProgressHint(m05, 'artisan')).toContain('强化');
    // main-04 is a keeper talk task: keeper gets the offer, ranger still gets contextual guidance.
    const m04 = createMainlinePrefix('main-04');
    expect(getMainlineProgressHint(m04, 'keeper')).toBeNull();
    // Ending state stops progress hints.
    const done = { ...createMainlinePrefix('main-15'), endingSeen: true, activeTaskId: null };
    expect(getMainlineProgressHint(done as never, 'keeper')).toBeNull();
  });
});

describe('Phase 14-C encounter feedback coverage', () => {
  it('all six mainline encounters have intro, phase-2 and defeat banners', () => {
    const ids = ['elite-grove', 'elite-reed', 'elite-frost', 'boss-mire', 'boss-frost', 'boss-gate'] as const;
    for (const id of ids) {
      for (const event of ['intro', 'phase2', 'defeat'] as const) {
        const banner = getMainlineEncounterBanner(id, event);
        expect(banner, `${id}:${event}`).not.toBeNull();
        expect(banner!.title.length).toBeGreaterThan(0);
        expect(banner!.hint.length).toBeGreaterThan(6);
        expect(banner!.kicker.length).toBeGreaterThan(0);
      }
      const def = getEnemyDefinition(id);
      expect(getMainlineEncounterBanner(id, 'intro')!.title).toBe(def.name);
    }
    expect(getMainlineEncounterBanner('unknown-enemy', 'intro')).toBeNull();
  });

  it('boss phase-two hints name the actual mechanic added in phase two', () => {
    expect(getMainlineEncounterBanner('boss-mire', 'phase2')!.hint).toContain('震地');
    expect(getMainlineEncounterBanner('boss-frost', 'phase2')!.hint).toContain('霜环');
    expect(getMainlineEncounterBanner('boss-gate', 'phase2')!.hint).toContain('十字');
    expect(getMainlineEncounterBanner('boss-gate', 'phase2')!.kicker).toContain('第二阶段');
  });

  it('boss definitions keep their three-region escalation', () => {
    const mire = getEnemyDefinition('boss-mire');
    const frost = getEnemyDefinition('boss-frost');
    const gate = getEnemyDefinition('boss-gate');
    expect(mire.maxHp).toBe(260);
    expect(frost.maxHp).toBe(300);
    expect(gate.maxHp).toBe(360);
    expect(mire.phase2Threshold).toBe(0.5);
    expect(frost.phase2Threshold).toBe(0.55);
    expect(gate.phase2Threshold).toBe(0.5);
  });
});

describe('Phase 14-D ending dawn', () => {
  it('ending world sample minute is a dawn minute distinct from the dusk opening', () => {
    expect(getTimePhase(ENDING_DAWN_MINUTE)).toBe('dawn');
    expect(ENDING_DAWN_MINUTE).toBeGreaterThanOrEqual(5 * 60);
    expect(ENDING_DAWN_MINUTE).toBeLessThan(7 * 60);
  });
});
