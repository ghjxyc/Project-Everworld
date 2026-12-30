import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  PinnedLruCache,
  ResourceScope,
  type DisposableResource,
} from '../src/game/resourceLifecycle';
import {
  QUALITY_PROFILES,
  QUALITY_STORAGE_KEY,
  loadQualityPreference,
  saveQualityPreference,
} from '../src/game/qualityProfiles';
import { sampleBoomOcclusion } from '../src/game/camera';
import {
  FROSTVEIL_BOUNDS,
  FROSTVEIL_PATH,
  FROSTVEIL_SPOTS,
} from '../src/game/config';
import {
  clampToPlayableRegion,
  frostveilMaskAt,
  isInPlayableRegion,
  terrainHeightAt,
  walkableHeightAt,
  waterDepthAt,
} from '../src/game/terrain';
import {
  completeObservatory,
  createInitialFrostveil,
  frostveilClueCount,
  frostveilInteractions,
  observatoryReady,
  readFrostveilClue,
  sanitizeFrostveil,
} from '../src/game/frostveilData';
import { addItem, createInventory, INVENTORY_CAPACITY } from '../src/game/inventory';
import { getItemDefinition, ITEM_DEFINITIONS } from '../src/game/items';
import { RESOURCE_NODES } from '../src/game/lifeData';

function disposable(name: string, log: string[]): DisposableResource {
  return {
    dispose() {
      log.push(name);
    },
  };
}

describe('Phase 08-A resource lifecycle ownership', () => {
  it('keeps shared resources alive until the last owning region releases them', () => {
    const log: string[] = [];
    const root = new ResourceScope('root');
    const shared = disposable('shared', log);
    const exclusiveA = disposable('a-exclusive', log);
    root.own(shared, 'texture');
    const a = new ResourceScope('region-a', root);
    const b = new ResourceScope('region-b', root);
    a.acquireShared(root, shared, 'texture');
    b.acquireShared(root, shared, 'texture');
    a.own(exclusiveA, 'geometry');

    a.dispose();
    expect(log).toEqual(['a-exclusive']);
    expect(root.stats.liveResources).toBe(1); // shared still held by root + b

    b.dispose();
    expect(log).toEqual(['a-exclusive']);
    root.dispose();
    expect(log).toEqual(['a-exclusive', 'shared']);
    expect(root.isDisposed).toBe(true);
  });

  it('releases regional exclusive resources on dispose and is idempotent', () => {
    const log: string[] = [];
    const root = new ResourceScope('root');
    const region = new ResourceScope('frostveil', root);
    const geo = disposable('geo', log);
    const mat = disposable('mat', log);
    region.own(geo, 'geometry');
    region.own(mat, 'material');
    region.own(geo, 'geometry');
    expect(region.release(geo)).toBe(false); // one reference remains
    expect(log).toEqual([]);
    expect(region.release(geo)).toBe(true);
    expect(log).toEqual(['geo']);
    region.dispose();
    region.dispose();
    expect(log).toEqual(['geo', 'mat']);
    expect(region.stats.liveResources).toBe(0);
  });

  it('evicts LRU entries without touching pinned in-use resources', () => {
    const evicted: string[] = [];
    const cache = new PinnedLruCache<string, string>(2, 100, (key) => evicted.push(key));
    cache.set('a', 'A', 40);
    cache.set('b', 'B', 40);
    cache.set('c', 'C', 40); // forces eviction of LRU 'a'
    expect(evicted).toEqual(['a']);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe('B');
    cache.pin('b');
    cache.pin('c');
    cache.set('d', 'D', 40); // all existing entries pinned → no unsafe eviction
    expect(cache.has('b')).toBe(true);
    expect(cache.has('c')).toBe(true);
    cache.unpin('b');
    cache.unpin('c');
    cache.set('e', 'E', 40);
    expect(cache.has('b')).toBe(false);
    expect(cache.bytes).toBeLessThanOrEqual(160);
  });
});

describe('Phase 08-B quality tiers and camera occlusion', () => {
  it('defines three clearly distinct real-cost tiers', () => {
    const { high, standard, low } = QUALITY_PROFILES;
    expect(high.vegetationScale).toBeGreaterThan(standard.vegetationScale);
    expect(standard.vegetationScale).toBeGreaterThan(low.vegetationScale);
    expect(high.lodBias).toBeLessThan(standard.lodBias);
    expect(standard.lodBias).toBeLessThan(low.lodBias);
    expect(high.cameraFar).toBeGreaterThan(standard.cameraFar);
    expect(standard.cameraFar).toBeGreaterThan(low.cameraFar);
    expect(high.shadows).toBe(true);
    expect(standard.shadows).toBe(true);
    expect(low.shadows).toBe(false);
    expect(low.bloom).toBe(false);
    expect(high.shadowExtent).toBeGreaterThan(standard.shadowExtent);
    expect(standard.shadowExtent).toBeGreaterThan(low.shadowExtent);
  });

  it('persists the quality preference separately from game saves', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    };
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { value: mockStorage, configurable: true });
    try {
      expect(loadQualityPreference()).toBe('high');
      saveQualityPreference('low');
      expect(store.get(QUALITY_STORAGE_KEY)).toBe('low');
      expect(loadQualityPreference()).toBe('low');
      saveQualityPreference('standard');
      expect(loadQualityPreference()).toBe('standard');
    } finally {
      if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
      else delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });

  it('swept-sphere boom probe stops before walls and terrain', () => {
    const pivot = new THREE.Vector3(0, 1.6, 0);
    const clear = new THREE.Vector3(0, 2.4, -4.4);
    expect(sampleBoomOcclusion(pivot, clear, []).blocked).toBe(false);
    const wall = [{ kind: 'circle' as const, x: 0, z: -2.4, radius: 0.9 }];
    const blocked = sampleBoomOcclusion(pivot, clear, wall);
    expect(blocked.blocked).toBe(true);
    expect(blocked.allowed).toBeLessThan(0.6);
    expect(blocked.allowed).toBeGreaterThan(0);
  });
});

describe('Phase 08-C Frostveil Saltlands vertical slice', () => {
  it('connects Xinglan to all four route beats with walkable terrain and no deep water', () => {
    expect(isInPlayableRegion(0, -60, 0.42)).toBe(true);
    expect(isInPlayableRegion(FROSTVEIL_SPOTS.basin.x, FROSTVEIL_SPOTS.basin.z, 0.42)).toBe(true);
    expect(isInPlayableRegion(FROSTVEIL_SPOTS.windRidge.x, FROSTVEIL_SPOTS.windRidge.z, 0.42)).toBe(true);
    expect(isInPlayableRegion(FROSTVEIL_SPOTS.observatory.x, FROSTVEIL_SPOTS.observatory.z, 0.42)).toBe(true);
    expect(FROSTVEIL_PATH.length).toBeGreaterThanOrEqual(8);

    // Gate transition is continuous (north gap blends Xinglan into Frostveil).
    const south = terrainHeightAt(0, -56);
    const gate = terrainHeightAt(FROSTVEIL_SPOTS.northGate.x, FROSTVEIL_SPOTS.northGate.z);
    const north = terrainHeightAt(0, -66);
    expect(Math.abs(south - gate)).toBeLessThan(1.4);
    expect(Math.abs(north - gate)).toBeLessThan(1.4);
    expect(frostveilMaskAt(0, -60)).toBe(0);
    expect(frostveilMaskAt(0, -90)).toBeGreaterThan(0.9);
    expect(frostveilMaskAt(0, 20)).toBe(0);

    for (const point of FROSTVEIL_PATH) {
      expect(isInPlayableRegion(point.x, point.z, 0.42)).toBe(true);
      expect(waterDepthAt(point.x, point.z)).toBe(0);
      expect(Number.isFinite(walkableHeightAt(point.x, point.z))).toBe(true);
    }
    // Basin is a low salt pan; ridge overlook and observatory stand higher.
    expect(terrainHeightAt(FROSTVEIL_SPOTS.basin.x, FROSTVEIL_SPOTS.basin.z)).toBeLessThan(1.4);
    expect(terrainHeightAt(FROSTVEIL_SPOTS.windRidge.x, FROSTVEIL_SPOTS.windRidge.z)).toBeGreaterThan(5.5);
    expect(terrainHeightAt(FROSTVEIL_SPOTS.observatory.x, FROSTVEIL_SPOTS.observatory.z)).toBeGreaterThan(4.6);
  });

  it('clamps far north positions into Frostveil and keeps region bounds finite', () => {
    const inside = clampToPlayableRegion(FROSTVEIL_SPOTS.basin.x, FROSTVEIL_SPOTS.basin.z, 0.42);
    expect(inside.clamped).toBe(false);
    const outside = clampToPlayableRegion(-90, -150, 0.42);
    expect(outside.clamped).toBe(true);
    expect(isInPlayableRegion(outside.x, outside.z, 0.42)).toBe(true);
    expect(outside.x).toBeGreaterThanOrEqual(FROSTVEIL_BOUNDS.minX + 0.42);
  });

  it('completes the exploration loop with persistent clues and an idempotent reward', () => {
    let state = createInitialFrostveil();
    expect(frostveilInteractions(state)).toHaveLength(15);
    expect(observatoryReady(state)).toBe(false);

    let inventory = createInventory();
    const early = completeObservatory(inventory, state);
    expect(early.ok).toBe(false);
    expect(early.reason).toBe('missing-clues');

    state = readFrostveilClue(state, 'gate');
    expect(state.visited).toBe(true);
    state = readFrostveilClue(state, 'basin');
    state = readFrostveilClue(state, 'ridge');
    expect(frostveilClueCount(state)).toBe(3);
    expect(observatoryReady(state)).toBe(true);

    const result = completeObservatory(inventory, state);
    expect(result.ok).toBe(true);
    expect(result.grantedItemId).toBe('stargazer-lens');
    state = result.state;
    inventory = result.inventory;
    expect(state.observatoryLit).toBe(true);
    expect(state.rewardClaimed).toBe(true);
    expect(getItemDefinition('stargazer-lens')?.equippable).toBe(true);

    // Re-interacting never double-grants.
    const again = completeObservatory(inventory, state);
    expect(again.ok).toBe(false);
    expect(again.reason).toBe('already-claimed');
    expect(sanitizeFrostveil({ rewardClaimed: true }).observatoryLit).toBe(true);
  });

  it('keeps the observatory open when the backpack is full', () => {
    let state = createInitialFrostveil();
    state = readFrostveilClue(state, 'gate');
    state = readFrostveilClue(state, 'basin');
    state = readFrostveilClue(state, 'ridge');
    let inventory = createInventory();
    for (let i = 0; i < INVENTORY_CAPACITY; i += 1) {
      const added = addItem(inventory, 'ward-charm', 1);
      expect(added.ok).toBe(true);
      inventory = added.inventory;
    }
    const result = completeObservatory(inventory, state);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('inventory-full');
    expect(result.state.rewardClaimed).toBe(false);
  });

  it('registers new items, icons, and Frostveil resource nodes', () => {
    const frostNodes = RESOURCE_NODES.filter((node) => node.itemId === 'frost-salt');
    expect(frostNodes.length).toBe(2);
    expect(getItemDefinition('frost-salt')?.icon).toBe('crystal');
    expect(ITEM_DEFINITIONS.some((item) => item.id === 'stargazer-lens')).toBe(true);
  });
});