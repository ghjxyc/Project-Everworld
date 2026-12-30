/* global window */
/**
 * Phase 09-B KI-41 resource attribution evidence (headless automated Edge).
 *
 * Runs comparable three-realm traversal cycles (Xinglan -> Wetland -> Frostveil
 * all Phase 09 anchors -> leave). At baseline and after every cycle it forces
 * GC, captures a CDP heap snapshot, DOM/listener counters, renderer.info and
 * scene-level resource indexes (geometry/material/texture UUID + signature).
 * The script answers which objects persist across cycles and whether they are
 * still attached to the active scene or only retained by caches/renderer.
 * It does not assume a leak or "normal cache" without the diff evidence.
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
const durationSec = Number(process.env.EVERWORLD_LONGRUN_SEC || 180);
const cycleCount = Number(process.env.EVERWORLD_CYCLES || 4);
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
  let listenerCount = 0;
  const typeCounts = {};
  const constructorCounts = {};
  for (let i = 0; i < nodes.length; i += stride) {
    nodeCount += 1;
    totalSelfSize += nodes[i + sizeIdx];
    const typeName = types[nodes[i + typeIdx]];
    typeCounts[typeName] = (typeCounts[typeName] || 0) + 1;
    const name = strings[nodes[i + nameIdx]];
    if (typeof name === 'string' && name.length <= 64 && !name.includes('\n') && TRACKED.test(name)) {
      constructorCounts[name] = (constructorCounts[name] || 0) + 1;
    }
    const isDetached = detachedIdx >= 0 && nodes[i + detachedIdx] === 2;
    if (isDetached) detachedCount += 1;
    if (isDetached || (typeof name === 'string' && name.startsWith('Detached '))) detachedNamed += 1;
  }
  return {
    nodeCount,
    totalSelfSizeMB: Number((totalSelfSize / 1048576).toFixed(3)),
    detachedCount,
    detachedNamed,
    listenerCount,
    typeCounts,
    constructorCounts,
    stringCount: strings.length,
  };
}

function diffIndex(baseIndex, nextIndex) {
  const added = [];
  const removed = [];
  for (const [uuid, sig] of Object.entries(nextIndex)) {
    if (!(uuid in baseIndex)) added.push({ uuid, sig });
  }
  for (const [uuid, sig] of Object.entries(baseIndex)) {
    if (!(uuid in nextIndex)) removed.push({ uuid, sig });
  }
  return { added, removed };
}

async function collectSceneReport(page) {
  return page.evaluate(() => window.__EVERWORLD__.getSceneResourceReport());
}

async function collectPoint(cdp, page, label, baselineIndexes) {
  await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate-return'));
  await page.waitForTimeout(450);
  await cdp.send('HeapProfiler.collectGarbage');
  await page.waitForTimeout(250);
  const dom = await cdp.send('Memory.getDOMCounters');
  const usage = await cdp.send('Runtime.getHeapUsage');
  const heap = await takeHeapSnapshot(cdp);
  const report = await collectSceneReport(page);
  const snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  const diff = baselineIndexes
    ? {
        vsBaseline: {
          geometry: diffIndex(baselineIndexes.geometryIndex, report.geometryIndex),
          material: diffIndex(baselineIndexes.materialIndex, report.materialIndex),
          texture: diffIndex(baselineIndexes.textureIndex, report.textureIndex),
        },
      }
    : {};
  return {
    label,
    tSec: Number((Date.now() - globalThis.__startedAt) / 1000).toFixed(1),
    runtimeHeapUsedMB: Number((usage.usedSize / 1048576).toFixed(3)),
    dom,
    renderer: report.renderer,
    scene: report.scene,
    geometryTypes: report.geometryTypes,
    materialNames: report.materialNames,
    textureTypes: report.textureTypes,
    frostveilRootAttached: report.frostveilRootAttached,
    frostveilRootChildren: report.frostveilRootChildren,
    frostveilScope: report.frostveilScope,
    assetPipeline: report.assetPipeline,
    frostveil: { active: snap.frostveil.active, state: snap.frostveil.state, scope: snap.frostveil.system.scope, system: snap.frostveil.system },
    heap,
    diff,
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

    // Warm the legacy regions before taking the baseline so first-upload
    // resources are already present (same approach as Phase 08-A).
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
    const baselineReport = await collectSceneReport(page);
    const baselineIndexes = {
      geometryIndex: baselineReport.geometryIndex,
      materialIndex: baselineReport.materialIndex,
      textureIndex: baselineReport.textureIndex,
    };
    const points = [await collectPoint(cdp, page, 'baseline', null)];
    const inFrostveilReports = [];
    let tick = 0;
    const steps = [
      () => window.__EVERWORLD__.teleportToGate(),
      () => window.__EVERWORLD__.teleportToNpc('artisan'),
      () => window.__EVERWORLD__.teleportToCamp(),
      () => window.__EVERWORLD__.teleportToBeacon('wetland'),
      () => window.__EVERWORLD__.teleportToFrostveil('gate'),
      () => window.__EVERWORLD__.teleportToFrostveil('basin'),
      () => window.__EVERWORLD__.teleportToFrostveil('ridge'),
      () => window.__EVERWORLD__.teleportToFrostveil('archive-case'),
      () => window.__EVERWORLD__.teleportToFrostveil('wind-stele'),
      () => window.__EVERWORLD__.teleportToFrostveil('observatory'),
      () => window.__EVERWORLD__.teleportToFrostveil('gate-return'),
    ];
    let currentCycle = 0;
    while (Date.now() - globalThis.__startedAt < durationSec * 1000) {
      const elapsed = Date.now() - globalThis.__startedAt;
      const due = Math.min(cycleCount, Math.floor((elapsed / (durationSec * 1000)) * cycleCount) + 1);
      while (currentCycle < Math.min(cycleCount, Math.floor((elapsed / (durationSec * 1000)) * cycleCount))) {
        currentCycle += 1;
        if (currentCycle > 0) {
          points.push(await collectPoint(cdp, page, `cycle-${currentCycle}-unloaded`, baselineIndexes));
        }
      }
      void due;
      const stepIndex = tick % (steps.length - 1);
      await page.evaluate(steps[stepIndex]);
      if (tick % 7 === 0) await page.evaluate(() => window.__EVERWORLD__.advanceGameMinutes(15));
      await page.waitForTimeout(650);
      // Capture an in-Frostveil snapshot once per cycle near the observatory step.
      if (stepIndex === 9) {
        const report = await collectSceneReport(page);
        inFrostveilReports.push({
          tick,
          renderer: report.renderer,
          scene: report.scene,
          frostveilRootAttached: report.frostveilRootAttached,
          frostveilRootChildren: report.frostveilRootChildren,
          frostveilScope: report.frostveilScope,
          assetPipeline: report.assetPipeline,
        });
      }
      tick += 1;
    }
    while (currentCycle < cycleCount) {
      currentCycle += 1;
      points.push(await collectPoint(cdp, page, `cycle-${currentCycle}-unloaded`, baselineIndexes));
    }
    const actualDurationSec = Number(((Date.now() - globalThis.__startedAt) / 1000).toFixed(2));
    const rendererSeries = points.map((p) => ({ label: p.label, renderer: p.renderer, scene: p.scene, scope: p.frostveil.scope, assetPipeline: p.assetPipeline }));
    // Tracked constructor deltas baseline -> final (only keys that differ).
    const baseCtor = points[0].heap.constructorCounts;
    const finalCtor = points[points.length - 1].heap.constructorCounts;
    const ctorDelta = {};
    for (const key of new Set([...Object.keys(baseCtor), ...Object.keys(finalCtor)])) {
      const d = (finalCtor[key] || 0) - (baseCtor[key] || 0);
      if (d !== 0) ctorDelta[key] = { baseline: baseCtor[key] || 0, final: finalCtor[key] || 0, delta: d };
    }
    const summary = {
      phase: '09-B',
      kind: 'KI-41 object-level attribution (headless automated Edge; not human playtest)',
      ranAt: new Date().toISOString(),
      mode: 'local headless Edge 1280x720 DPR1',
      requestedDurationSec: durationSec,
      actualDurationSec,
      cycles: cycleCount,
      ticks: tick,
      points,
      inFrostveilReports,
      rendererSeries,
      constructorDelta: ctorDelta,
      consoleErrors,
      pageErrors,
    };
    const outPath = path.join(evidenceDir, 'phase09b-resources.json');
    await writeFile(outPath, JSON.stringify(summary, null, 2));
    console.log(`WROTE ${outPath}`);
    console.log('rendererSeries', JSON.stringify(rendererSeries.map((r) => ({ label: r.label, g: r.renderer.geometries, t: r.renderer.textures, p: r.renderer.programs, sg: r.scene.geometries, st: r.scene.textures, scopeLive: r.scope.liveResources }))));
    for (const p of points.slice(1)) {
      console.log(p.label, 'renderer', JSON.stringify(p.renderer), 'scene', JSON.stringify(p.scene));
      console.log('  addedGeom', p.diff.vsBaseline.geometry.added.length, JSON.stringify(p.diff.vsBaseline.geometry.added.slice(0, 12)));
      console.log('  addedTex', p.diff.vsBaseline.texture.added.length, JSON.stringify(p.diff.vsBaseline.texture.added.slice(0, 12)));
      console.log('  addedMat', p.diff.vsBaseline.material.added.length, JSON.stringify(p.diff.vsBaseline.material.added.slice(0, 12)));
    }
    console.log('constructorDelta', JSON.stringify(ctorDelta));
    console.log('errors', consoleErrors.length, pageErrors.length);
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
}

main().catch((err) => { console.error(err); process.exitCode = 1; });