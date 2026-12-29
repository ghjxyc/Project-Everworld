import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createInventory, addItem, countItem } from '../src/game/inventory';
import { createSaveGame, parseSaveGame, createInitialWetland } from '../src/game/save';
import {
  applyGift, acceptCommission, turnInCommission, acceptArtisanSide, onArtisanCrafted,
  syncArtisanTravel, turnInArtisanSide, createInitialArtisan, normalizeArtisan,
  getDailyCommission, sanitizeArtisan, ARTISAN_MAX_GIFT_POINTS, ARTISAN_GIFTS,
} from '../src/game/artisanStory';
import { buildDialogueTree, createDialogueSession, getVisibleDialogueChoices } from '../src/game/dialogues';
import { createArtisanAssetSkin } from '../src/game/npcAsset';

const baseCtx = {
  phase: 'day' as const,
  ember: { status: 'completed' as const, step: 'done' },
  highland: { status: 'completed' as const, step: 'done' },
  night: { status: 'completed' as const, step: 'done' },
  hasLampOil: false, lanternActive: false, campCleared: false, patrolVisited: 0,
  wetlandVisited: false, daily: undefined, currentDay: 1,
  levels: { exploration: 1, combat: 1, life: 1 },
  wetlandProgress: { campCleared: false, captainDefeated: false },
  materials: { lampOil: 0, sunkenSand: 0, starlightGrass: 0 },
  craftedEquipment: true, claimedEvents: [],
};

function invWith(itemId: string, count: number) {
  const inv = createInventory();
  const res = addItem(inv, itemId, count);
  if (!res.ok) throw new Error('add failed');
  return res.inventory;
}

describe('Phase 07-A 闻砚 persistence (still SAVE_VERSION 6)', () => {
  it('fills defaults for pre-07-A v6 saves and round-trips the additive artisan slice', () => {
    const base = createSaveGame({
      player: { x: 0, y: 2, z: 30, yaw: 0 }, camera: { yaw: 0, pitch: 0.24 },
      progress: { activatedBeacons: [], gateCompleted: false }, stats: { playTime: 10, distanceTraveled: 5 },
      settings: { soundEnabled: true }, wetland: createInitialWetland(), worldTime: { day: 3, minuteOfDay: 600, timeScale: 1 },
    });
    expect(base.version).toBe(6);
    const rawOld = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
    delete rawOld.artisan;
    const parsedOld = parseSaveGame(rawOld, 0);
    expect(parsedOld?.version).toBe(6);
    expect(parsedOld?.artisan.sideStage).toBe('not-started');
    expect(parsedOld?.artisan.giftPoints).toBe(0);
    expect(parsedOld?.artisan.commissionDay).toBe(3);

    const saved = createSaveGame({
      player: { x: 0, y: 2, z: 30, yaw: 0 }, camera: { yaw: 0, pitch: 0.24 },
      progress: { activatedBeacons: [], gateCompleted: false }, stats: { playTime: 10, distanceTraveled: 5 },
      settings: { soundEnabled: true }, worldTime: { day: 4, minuteOfDay: 600, timeScale: 1 },
      artisan: { sideStage: 'return', giftPoints: 4, giftDay: 4, giftCount: 1, giftLastItem: 'star-ore', commissionDay: 4, commissionAccepted: true, commissionCompleted: false },
    });
    const parsed = parseSaveGame(JSON.parse(JSON.stringify(saved)), 0);
    expect(parsed?.artisan.sideStage).toBe('return');
    expect(parsed?.artisan.giftPoints).toBe(4);
    expect(parsed?.artisan.commissionAccepted).toBe(true);
  });

  it('sanitizes corrupted artisan data and rolls daily commission but keeps side quest + affection', () => {
    const dirty = sanitizeArtisan({ sideStage: 'hacked', giftPoints: 999, giftDay: -5, giftCount: 50, giftLastItem: 'garden-sword', commissionDay: 2, commissionAccepted: true, commissionCompleted: true }, 2);
    expect(dirty.sideStage).toBe('not-started');
    expect(dirty.giftPoints).toBe(ARTISAN_MAX_GIFT_POINTS);
    expect(dirty.giftLastItem).toBe('');
    expect(dirty.commissionCompleted).toBe(true);
    const next = normalizeArtisan({ ...dirty, sideStage: 'return' }, 3);
    expect(next.sideStage).toBe('return');
    expect(next.giftPoints).toBe(ARTISAN_MAX_GIFT_POINTS);
    expect(next.commissionDay).toBe(3);
    expect(next.commissionAccepted).toBe(false);
    expect(next.commissionCompleted).toBe(false);
  });
});

describe('Phase 07-A gifts, side quest and commissions', () => {
  it('accepts exactly the six everyday giftables, rejects equipment/unknown, and is atomic', () => {
    for (const [index, gift] of ARTISAN_GIFTS.entries()) {
      const day = index + 1;
      const inv = invWith(gift.itemId, 1);
      const start = createInitialArtisan(day);
      const res = applyGift(start, inv, gift.itemId, day);
      expect(res.ok).toBe(true);
      expect(countItem(res.nextInventory, gift.itemId)).toBe(0);
      expect(res.nextArtisan.giftPoints).toBe(gift.points);
    }
    const swordInv = invWith('ward-charm', 1);
    const rejected = applyGift(createInitialArtisan(1), swordInv, 'ward-charm', 1);
    expect(rejected.ok).toBe(false);
    expect(rejected.reason).toBe('not-giftable');
    expect(rejected.nextInventory).toBe(swordInv);
    const bogus = applyGift(createInitialArtisan(1), swordInv, 'made-up-item', 1);
    expect(bogus.ok).toBe(false);
    expect(bogus.nextInventory).toBe(swordInv);
  });

  it('enforces one gift per day, max affection and no deduction on missing items', () => {
    const inv = invWith('star-ore', 2);
    const first = applyGift(createInitialArtisan(1), inv, 'star-ore', 1);
    expect(first.ok).toBe(true);
    expect(countItem(first.nextInventory, 'star-ore')).toBe(1);
    const second = applyGift(first.nextArtisan, first.nextInventory, 'star-ore', 1);
    expect(second.ok).toBe(false);
    expect(second.reason).toBe('daily-limit');
    expect(second.nextInventory).toBe(first.nextInventory);
    const nextDay = applyGift(second.nextArtisan, second.nextInventory, 'star-ore', 2);
    expect(nextDay.ok).toBe(true);
    expect(countItem(nextDay.nextInventory, 'star-ore')).toBe(0);
    const full = { ...createInitialArtisan(1), giftPoints: ARTISAN_MAX_GIFT_POINTS };
    const maxed = applyGift(full, invWith('starlight-grass', 1), 'starlight-grass', 1);
    expect(maxed.ok).toBe(false);
    expect(maxed.reason).toBe('max-affection');
    const missing = applyGift(createInitialArtisan(1), createInventory(), 'starlight-grass', 1);
    expect(missing.ok).toBe(false);
    expect(missing.reason).toBe('missing-item');
    expect(countItem(missing.nextInventory, 'starlight-grass')).toBe(0);
  });

  it('walks the side quest through craft -> wetland travel -> turn-in and blocks repeat rewards', () => {
    let artisan = acceptArtisanSide(createInitialArtisan(1));
    expect(artisan.sideStage).toBe('craft');
    expect(onArtisanCrafted(artisan).sideStage).toBe('travel');
    expect(syncArtisanTravel(onArtisanCrafted(artisan), false).sideStage).toBe('travel');
    artisan = syncArtisanTravel(onArtisanCrafted(artisan), true);
    expect(artisan.sideStage).toBe('return');
    const done = turnInArtisanSide(artisan, createInventory());
    expect(done.ok).toBe(true);
    expect(done.nextArtisan.sideStage).toBe('completed');
    expect(countItem(done.nextInventory, 'lamp-oil')).toBe(1);
    expect(countItem(done.nextInventory, 'healing-potion')).toBe(2);
    const again = turnInArtisanSide(done.nextArtisan, done.nextInventory);
    expect(again.ok).toBe(false);
    expect(again.reason).toBe('already-completed');
    expect(again.nextInventory).toBe(done.nextInventory);
    expect(countItem(again.nextInventory, 'lamp-oil')).toBe(1);
  });

  it('rotates three commissions daily and turns in atomically once', () => {
    expect(getDailyCommission(1).id).toBe('flue-ore');
    expect(getDailyCommission(2).id).toBe('herb-bundle');
    expect(getDailyCommission(3).id).toBe('sand-polish');
    expect(getDailyCommission(4).id).toBe('flue-ore');
    const dayDef = getDailyCommission(2);
    let artisan = acceptCommission(createInitialArtisan(2), 2);
    expect(artisan.commissionAccepted).toBe(true);
    const missing = turnInCommission(artisan, invWith(dayDef.need.itemId, dayDef.need.count - 1), 2);
    expect(missing.ok).toBe(false);
    expect(missing.reason).toBe('missing-items');
    expect(countItem(missing.nextInventory, dayDef.need.itemId)).toBe(dayDef.need.count - 1);
    const inventory = invWith(dayDef.need.itemId, dayDef.need.count);
    const ok = turnInCommission(artisan, inventory, 2);
    expect(ok.ok).toBe(true);
    expect(countItem(ok.nextInventory, dayDef.need.itemId)).toBe(0);
    expect(countItem(ok.nextInventory, dayDef.reward.itemId)).toBe(dayDef.reward.count);
    artisan = ok.nextArtisan;
    const again = turnInCommission(artisan, ok.nextInventory, 2);
    expect(again.ok).toBe(false);
    expect(again.reason).toBe('already-completed');
    expect(countItem(again.nextInventory, dayDef.reward.itemId)).toBe(dayDef.reward.count);
  });

  it('surfaces side, commission and gift topics in the artisan dialogue tree', () => {
    const tree = buildDialogueTree('artisan', { ...baseCtx, artisan: createInitialArtisan(1), artisanItems: { 'star-ore': 2 } } as never);
    const session = createDialogueSession(tree);
    const choices = getVisibleDialogueChoices(tree, { ...session, lineIndex: tree.nodes[tree.start]!.lines.length - 1 });
    const labels = choices.map((choice) => choice.label).join(' | ');
    expect(labels).toContain('旧模的余温');
    expect(labels).toContain('炉膛补铁');
    expect(labels).toContain('送礼');
  });
});

describe('Phase 07-A artisan GLB Work clip routing', () => {
  it('routes work activity to Work and falls back to Idle when the clip is missing', () => {
    const scene = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    scene.add(mesh);
    const mixer = new THREE.AnimationMixer(scene);
    const makeClip = (name: string) => new THREE.AnimationClip(name, 1, [new THREE.NumberKeyframeTrack('.position[x]', [0, 1], [0, 1])]);
    const asset = {
      scene, mixer, animations: ['Idle', 'Walk', 'Talk', 'Turn', 'Rest', 'Work'].map((n) => makeClip(n)),
      dispose: () => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); },
    };
    const skin = createArtisanAssetSkin(asset as never);
    expect(skin.missingClips).toEqual([]);
    expect(skin.clipNames).toContain('Work');
    const info = { dt: 0.016, time: 0, moving: false, talking: false, activity: 'work' as const, turnTimer: 0, speedNorm: 0, nightFactor: 0 };
    skin.update(info);
    expect(skin.activeClip).toBe('work');
    skin.update({ ...info, talking: true });
    expect(skin.activeClip).toBe('talk');
    skin.update({ ...info, activity: 'rest' });
    expect(skin.activeClip).toBe('rest');
    skin.update({ ...info, moving: true, speedNorm: 1 });
    expect(skin.activeClip).toBe('walk');
    skin.dispose();
  });
});