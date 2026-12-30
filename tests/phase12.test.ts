import { describe, expect, it } from 'vitest';
import { describeNextStep, resolveQuestGuidance, type GuidanceNode } from '../src/game/firstHour';
import { addItem, createInventory } from '../src/game/inventory';
import { createInitialQuests, getQuestTracker, type SaveQuests } from '../src/game/quests';

const NPC_POSITIONS = {
  keeper: { x: 0, z: 26 },
  ranger: { x: 12, z: 22 },
  artisan: { x: -3, z: 31 },
} as const;

const NODES: GuidanceNode[] = [
  { id: 'herb-1', itemId: 'starlight-grass', x: -5.6, z: 39.2, ready: true },
  { id: 'wood-1', itemId: 'frostwood', x: 9.5, z: 21.5, ready: true },
  { id: 'herb-wetland', itemId: 'starlight-grass', x: 18, z: 91, ready: true },
  { id: 'ore-1', itemId: 'star-ore', x: -7.8, z: 26.8, ready: true },
];

function resolve(
  quests: SaveQuests,
  overrides: Partial<Parameters<typeof resolveQuestGuidance>[0]> = {},
) {
  return resolveQuestGuidance({
    playerX: 0,
    playerZ: 35,
    inXinglan: true,
    quests,
    inventory: createInventory(),
    nodes: NODES,
    npcPositions: NPC_POSITIONS,
    ...overrides,
  });
}

function activeQuests(id: 'ember' | 'highland' | 'night'): SaveQuests {
  const quests = createInitialQuests();
  if (id !== 'ember') {
    quests.ember.status = 'completed';
    quests.ember.step = 'done';
  }
  if (id === 'night') {
    quests.highland.status = 'completed';
    quests.highland.step = 'done';
  }
  quests[id].status = 'active';
  if (id === 'highland') quests.highland.step = 'clear';
  if (id === 'night') quests.night.step = 'prepare';
  return quests;
}

describe('Phase 12 first-hour quest guidance', () => {
  it('points a fresh save at keeper Cen Lan for the first commission', () => {
    const guidance = resolve(createInitialQuests());
    expect(guidance).not.toBeNull();
    expect(guidance?.targetId).toBe('keeper');
    expect(guidance?.label).toBe('岑岚');
    expect(guidance?.text).toContain('岑岚');
    expect(guidance?.text).toContain('m');
  });

  it('returns null outside Xinglan so wetland/Frostveil objectives are untouched', () => {
    expect(resolve(createInitialQuests(), { inXinglan: false })).toBeNull();
  });

  it('guides ember collection to the nearest ready needed Xinglan node', () => {
    const g = resolve(activeQuests('ember'));
    expect(g?.targetId).toBe('herb-1');
    expect(g?.label).toBe('星辉草');

    const inv = addItem(addItem(createInventory(), 'starlight-grass', 2).inventory, 'frostwood', 0).inventory;
    const wood = resolve(activeQuests('ember'), { inventory: inv });
    expect(wood?.targetId).toBe('wood-1');
    expect(wood?.label).toBe('沉霜木');
  });

  it('marks a waiting node when every needed node is depleted', () => {
    const nodes = NODES.map((n) => ({ ...n, ready: false }));
    const g = resolve(activeQuests('ember'), { nodes });
    expect(g?.text).toContain('等待再生');
  });

  it('guides crafting to the workbench, then delivery back to keeper', () => {
    const craftInv = addItem(addItem(createInventory(), 'starlight-grass', 2).inventory, 'frostwood', 1).inventory;
    const craft = resolve(activeQuests('ember'), { inventory: craftInv });
    expect(craft?.targetId).toBe('workbench');
    expect(craft?.x).toBe(-5.2);
    expect(craft?.z).toBe(33.4);

    const deliverInv = addItem(createInventory(), 'lamp-oil', 1).inventory;
    const deliver = resolve(activeQuests('ember'), { inventory: deliverInv });
    expect(deliver?.targetId).toBe('keeper');
  });

  it('guides highland clear to the camp and return to keeper', () => {
    const clear = resolve(activeQuests('highland'));
    expect(clear?.targetId).toBe('highland-camp');
    expect(clear?.label).toBe('星风营地');

    const ret = activeQuests('highland');
    ret.highland.step = 'return';
    expect(resolve(ret)?.targetId).toBe('keeper');

    const available = createInitialQuests();
    available.ember.status = 'completed';
    available.ember.step = 'done';
    expect(resolve(available)?.targetId).toBe('keeper');
  });

  it('guides night prepare to workbench without oil, rest with oil, and patrol to unvisited sites', () => {
    const noOil = resolve(activeQuests('night'));
    expect(noOil?.targetId).toBe('workbench');

    const withOil = resolve(activeQuests('night'), {
      inventory: addItem(createInventory(), 'lamp-oil', 1).inventory,
    });
    expect(withOil?.targetId).toBe('rest');

    const patrol = activeQuests('night');
    patrol.night.step = 'patrol';
    patrol.patrolSites.square = true;
    const first = resolve(patrol);
    expect(first?.targetId).toBe('patrol-grove');

    patrol.patrolSites.grove = true;
    const second = resolve(patrol);
    expect(second?.targetId).toBe('patrol-pool');

    patrol.patrolSites.pool = true;
    expect(resolve(patrol)?.targetId).toBe('ranger');

    const availableNight = createInitialQuests();
    availableNight.ember.status = 'completed';
    availableNight.ember.step = 'done';
    availableNight.highland.status = 'completed';
    availableNight.highland.step = 'done';
    expect(resolve(availableNight)?.targetId).toBe('ranger');
  });

  it('returns null once all three main commissions are complete', () => {
    const done = createInitialQuests();
    for (const id of ['ember', 'highland', 'night'] as const) {
      done[id].status = 'completed';
      done[id].step = 'done';
    }
    expect(resolve(done)).toBeNull();
  });

  it('formats near-target text and next-step guidance from the shared tracker', () => {
    const g = resolve(activeQuests('ember'), { playerX: -5.6, playerZ: 39.0 });
    expect(g?.text).toContain('就在附近');

    const quests = activeQuests('ember');
    const inventory = addItem(createInventory(), 'lamp-oil', 1).inventory;
    const tracker = getQuestTracker(quests, inventory);
    const line = describeNextStep(quests, tracker);
    expect(line).toContain('当前目标');
    expect(line).toContain('驿火重燃');
    expect(describeNextStep(quests, null)).toContain('沉星渡湿地');
  });
});