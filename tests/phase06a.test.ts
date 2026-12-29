import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PerformanceMonitor } from '../src/core/perf';
import {
  clearGltfBufferCache,
  getAssetPipelineStats,
  prefetchGltf,
} from '../src/game/assetPipeline';

const root = path.resolve(__dirname, '..');

describe('Phase 06-A performance monitor frame-time distribution', () => {
  it('reports P50/P99/max and 16.67ms/33.33ms over-budget ratios', () => {
    const monitor = new PerformanceMonitor(null);
    const frames = [10, 20, 12, 40, 100];
    let now = 0;
    for (const frameMs of frames) {
      now += frameMs;
      monitor.beginFrame(now);
      monitor.endFrame(frameMs, 1, 1, { calls: 1, triangles: 10, points: 0, geometries: 1, textures: 1 });
    }
    const summary = monitor.getSummary();
    expect(summary.sampleCount).toBe(5);
    expect(summary.frameMsAvg).toBe(36.4);
    expect(summary.frameMsP50).toBe(20);
    expect(summary.frameMsP95).toBe(100);
    expect(summary.frameMsP99).toBe(100);
    expect(summary.frameMsMax).toBe(100);
    expect(summary.framesOver16_67).toBe(3);
    expect(summary.framesOver33_33).toBe(2);
    expect(summary.framesOver16_67Ratio).toBe(0.6);
    expect(summary.framesOver33_33Ratio).toBe(0.4);
  });
});

describe('Phase 06-A asset pipeline prefetch cache', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearGltfBufferCache();
  });

  it('single-flights repeated prefetches and reports bounded cache stats', async () => {
    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      return new Response(new ArrayBuffer(256), { status: 200 });
    }) as typeof fetch;
    clearGltfBufferCache();
    prefetchGltf('/assets/models/test-a.glb');
    prefetchGltf('/assets/models/test-a.glb');
    await new Promise((resolve) => setTimeout(resolve, 20));
    const stats = getAssetPipelineStats();
    expect(fetchCalls).toBe(1);
    expect(stats.prefetches).toBe(1);
    expect(stats.misses).toBe(1);
    expect(stats.hits).toBe(0);
    expect(stats.cachedBuffers).toBe(1);
    expect(stats.cachedBytes).toBe(256);
    expect(stats.cacheMaxEntries).toBe(16);
    expect(stats.cacheMaxBytes).toBe(24 * 1024 * 1024);
    clearGltfBufferCache();
    expect(getAssetPipelineStats().cachedBuffers).toBe(0);
  });
});

describe('Phase 06-A source-level guarantees', () => {
  it('keeps the formal budget untouched and only tracks the 10% target separately', () => {
    const perfScript = readFileSync(path.join(root, 'scripts/perf-phase06.mjs'), 'utf8');
    expect(perfScript).toContain('<= 933');
    expect(perfScript).toContain('<= 878000');
    expect(perfScript).toContain('const MARGIN_10_LIMIT = 790200;');
    expect(perfScript).toContain('margin10Target');
  });

  it('uses a lightweight reed shadow proxy and reduced tree segments in nature.ts', () => {
    const source = readFileSync(path.join(root, 'src/game/nature.ts'), 'utf8');
    expect(source).toContain('createReedShadowProxyGeometry');
    expect(source).toContain("wetlandReedShadow.name = 'wetland-reeds-shadow'");
    expect(source).toContain('wetlandReedShadow.visible = reedsShadowWanted');
    expect(source).toContain('new THREE.SphereGeometry(radius, 8, 6)');
    expect(source).toContain('new THREE.ConeGeometry(radius, 2.4 - t * 0.7, 8, 1)');
    expect(source).toContain('new THREE.CylinderGeometry(trunkRadius * 0.62, trunkRadius * 1.15, height, 6, 3)');
  });

  it('prefetches GLBs during first-frame compile and keeps the owned traveler handle alive across mode switches', () => {
    const app = readFileSync(path.join(root, 'src/game/app.ts'), 'utf8');
    expect(app).toContain('startPhase06AssetPrefetch');
    expect(app).toContain('prefetchGltf(TRAVELER_ASSET_URL)');
    expect(app).toContain("character.attachSkin(null, { dispose: false })");
    const character = readFileSync(path.join(root, 'src/game/character.ts'), 'utf8');
    expect(character).toContain('detachExternalSkin(options?.dispose !== false)');
  });
});