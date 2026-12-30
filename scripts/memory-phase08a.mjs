/* global window */
/**
 * Phase 08-A resource-lifecycle evidence.
 * 300 s headless run split into three comparable traversal cycles:
 *   Xinglan -> Wetland/combat/NPC -> Frostveil enter (GLB stream) -> leave
 * At baseline and after each cycle: forced GC, CDP Heap Snapshot (aggregate +
 * constructor-level counts), DOM counters, Renderer.info memory, asset cache
 * stats and Frostveil ResourceScope stats. Does not claim zero leaks.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(root, 'docs', 'evidence');
const baseUrl = 'http://127.0.0.1:4173/';
const durationSec = Number(process.env.EVERWORLD_LONGRUN_SEC || 300);
const cycleCount = Number(process.env.EVERWORLD_CYCLES || 3);
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const browserCandidates = [
  process.env.EVERWORLD_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);
const TRACKED = /BufferGeometry|Texture|Material|WebGLRenderTarget|AnimationMixer|AnimationAction|Skeleton|GLTF|InstancedMesh|ResourceScope|Frostveil/i;

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

async function takeHeapSnapshot(cdp) {
  const chunks = [];
  const onChunk = (event) => chunks.push(event.chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', onChunk);
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false, treatGlobalObjectsAsRoots: true, captureNumericValue: false });
  cdp.off('HeapProfiler.addHeapSnapshotChunk', onChunk);
  const parsed = JSON.parse(chunks.join(''));
  const fields = parsed.snapshot.meta.node_fields;
  const types = parsed.snapshot.meta.node_types[0];
  const stride = fields.length;
  const typeIdx = fields.indexOf('type');
  const nameIdx = fields.indexOf('name');
  const sizeIdx = fields.indexOf('self_size');
  const detachedIdx = fields.indexOf('detachedness');
  const nodes = parsed.nodes;
  const strings = parsed.strings;
  let nodeCount = 0;
  let totalSelfSize = 0;
  let detachedCount = 0;
  let detachedNamed = 0;
  const detachedSamples = [];
  const typeCounts = {};
  const constructorCounts = {};
  for (let i = 0; i < nodes.length; i += stride) {
    nodeCount += 1;
    totalSelfSize += nodes[i + sizeIdx];
    const typeName = types[nodes[i + typeIdx]];
    typeCounts[typeName] = (typeCounts[typeName] || 0) + 1;
    const name = strings[nodes[i + nameIdx]];
    if (typeof name === 'string' && TRACKED.test(name)) {
      constructorCounts[name] = (constructorCounts[name] || 0) + 1;
    }
    const isDetached = detachedIdx >= 0 && nodes[i + detachedIdx] === 2;
    if (isDetached) detachedCount += 1;
    if (isDetached || (typeof name === 'string' && name.startsWith('Detached '))) {
      detachedNamed += 1;
      if (detachedSamples.length < 20) detachedSamples.push(name);
    }
  }
  return {
    nodeCount,
    totalSelfSizeMB: Number((totalSelfSize / 1048576).toFixed(3)),
    detachedCount,
    detachedNamed,
    detachedSamples,
    typeCounts,
    constructorCounts,
    stringCount: strings.length,
  };
}

async function collectPoint(cdp, page, label) {
  await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate-return'));
  await page.waitForTimeout(350);
  await cdp.send('HeapProfiler.collectGarbage');
  await page.waitForTimeout(250);
  const dom = await cdp.send('Memory.getDOMCounters');
  const usage = await cdp.send('Runtime.getHeapUsage');
  const heap = await takeHeapSnapshot(cdp);
  const snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  return {
    label,
    tSec: Number((Date.now() - globalThis.__startedAt) / 1000).toFixed(1),
    runtimeHeapUsedMB: Number((usage.usedSize / 1048576).toFixed(3)),
    dom,
    renderer: await page.evaluate(() => window.__EVERWORLD__.getRendererMemory()),
    assetPipeline: await page.evaluate(() => window.__EVERWORLD__.getAssetPipelineStats()),
    frostveil: { active: snap.frostveil.active, state: snap.frostveil.state, scope: snap.frostveil.system.scope, system: snap.frostveil.system },
    heap,
  };
}

async function main() {
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const consoleErrors = [];
  const pageErrors = [];
  const executablePath = browserCandidates.find((candidate) => existsSync(candidate));
  let browser = null;
  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: true, executablePath, args: ['--js-flags=--expose-gc'] });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable').catch(() => {});
    await cdp.send('HeapProfiler.enable');
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 15_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState?.();
      return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback';
    }, null, { timeout: 30_000 });
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 600));

    // Warm up original regions without touching Frostveil (baseline).
    for (const spot of ['gate', 'npc:artisan', 'camp', 'wetland-tide', 'gate']) {
      await page.evaluate((s) => {
        const api = window.__EVERWORLD__;
        if (s === 'gate') api.teleportToGate();
        else if (s === 'camp') api.teleportToCamp();
        else if (s === 'wetland-tide') api.teleportToBeacon('wetland');
        else if (s.startsWith('npc:')) api.teleportToNpc(s.slice(4));
      }, spot);
      await page.waitForTimeout(350);
    }
    globalThis.__startedAt = Date.now();
    const points = [await collectPoint(cdp, page, 'baseline')];
    const cycleEnds = [];
    for (let c = 1; c <= cycleCount; c += 1) cycleEnds.push(globalThis.__startedAt + (durationSec * 1000 * c) / cycleCount);
    let tick = 0;
    let currentCycle = 1;
    while (Date.now() - globalThis.__startedAt < durationSec * 1000) {
      const elapsed = Date.now() - globalThis.__startedAt;
      while (currentCycle <= cycleCount && elapsed >= (durationSec * 1000 * currentCycle) / cycleCount) {
        points.push(await collectPoint(cdp, page, `cycle-${currentCycle}-unloaded`));
        currentCycle += 1;
      }
      if (currentCycle > cycleCount) break;
      // Comparable traversal cycle: Xinglan -> Wetland/NPC -> Frostveil full route -> leave.
      const steps = [
        () => window.__EVERWORLD__.teleportToGate(),
        () => window.__EVERWORLD__.teleportToNpc('artisan'),
        () => window.__EVERWORLD__.teleportToCamp(),
        () => window.__EVERWORLD__.teleportNearEnemy('mire-1', 5),
        () => window.__EVERWORLD__.teleportNearEnemy('mire-4', 6),
        () => window.__EVERWORLD__.teleportToBeacon('wetland'),
        () => window.__EVERWORLD__.teleportToFrostveil('gate'),
        () => window.__EVERWORLD__.teleportToFrostveil('basin'),
        () => window.__EVERWORLD__.teleportToFrostveil('ridge'),
        () => window.__EVERWORLD__.teleportToFrostveil('observatory'),
        () => window.__EVERWORLD__.teleportToFrostveil('gate-return'),
      ];
      await page.evaluate(steps[tick % steps.length]);
      if (tick % 7 === 0) await page.evaluate(() => window.__EVERWORLD__.advanceGameMinutes(15));
      await page.waitForTimeout(700);
      tick += 1;
    }
    while (currentCycle <= cycleCount) {
      points.push(await collectPoint(cdp, page, `cycle-${currentCycle}-unloaded`));
      currentCycle += 1;
    }
    const actualDurationSec = Number(((Date.now() - globalThis.__startedAt) / 1000).toFixed(2));
    const rendererSeries = points.map((p) => ({ label: p.label, renderer: p.renderer, scope: p.frostveil.scope, assetPipeline: p.assetPipeline }));
    const summary = {
      phase: '08-A',
      ranAt: new Date().toISOString(),
      mode: 'local headless Edge 1280x720 DPR1 (software environment; not low-end hardware)',
      requestedDurationSec: durationSec,
      actualDurationSec,
      cycles: cycleCount,
      ticks: tick,
      points,
      rendererSeries,
      deltas: points.slice(1).map((p, i) => ({
        from: points[i].label,
        to: p.label,
        heapSelfSizeMB: Number((p.heap.totalSelfSizeMB - points[i].heap.totalSelfSizeMB).toFixed(3)),
        nodeCount: p.heap.nodeCount - points[i].heap.nodeCount,
        geometries: p.renderer.geometries - points[i].renderer.geometries,
        textures: p.renderer.textures - points[i].renderer.textures,
        programs: p.renderer.programs - points[i].renderer.programs,
        detached: p.heap.detachedCount - points[i].heap.detachedCount,
        listeners: p.dom.jsEventListeners - points[i].dom.jsEventListeners,
      })),
      frostveilCycleStability: {
        baselineScopeLive: points[0].frostveil.scope.liveResources,
        cycleScopeLive: points.slice(1).map((p) => p.frostveil.scope.liveResources),
        cycleTriangles: points.slice(1).map((p) => p.frostveil.system.triangles),
        cycleLoadMs: points.slice(1).map((p) => p.frostveil.system.loadMs),
      },
      consoleErrors,
      pageErrors,
      notes: [
        'All snapshots after forced GC via CDP HeapProfiler.collectGarbage; Frostveil is explicitly unloaded before each collection.',
        'Renderer.info counts grow as previously unrevealed scene resources are first uploaded to WebGL; three repeated full cycles test convergence.',
        'Constructor-level heap counts are aggregate name matches, not a retaining-tree object attribution for every node.',
        'GPU frame time and VRAM unavailable: null.',
      ],
    };
    await writeFile(path.join(evidenceDir, 'phase08a-longrun.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify({
      actualDurationSec,
      deltas: summary.deltas,
      frostveilCycleStability: summary.frostveilCycleStability,
      points: points.map((p) => ({
        label: p.label,
        heapMB: p.heap.totalSelfSizeMB,
        nodes: p.heap.nodeCount,
        detached: p.heap.detachedCount,
        listeners: p.dom.jsEventListeners,
        renderer: p.renderer,
        frostScope: p.frostveil.scope.liveResources,
        geometryCtor: p.heap.constructorCounts.BufferGeometry ?? 0,
        textureCtor: p.heap.constructorCounts.Texture ?? 0,
      })),
      consoleErrors,
      pageErrors,
    }, null, 2));
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });