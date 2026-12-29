/* global window */
/**
 * Phase 07-D long-run & memory evidence (KI-40 / KI-27 note: repo KI-27 is
 * human-playtest gap; long-run memory is tracked under KI-40).
 * Runs 300 s continuous play in headless Edge, samples CDP Runtime heap every
 * 10 s, takes CDP HeapProfiler snapshots before/after, collects DOM counters,
 * renderer memory, perf summary, and asset resource states. Does NOT claim
 * object-level proof if only aggregate snapshot counters are analyzed.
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
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const browserCandidates = [
  process.env.EVERWORLD_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);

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
  const text = chunks.join('');
  const parsed = JSON.parse(text);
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
  for (let i = 0; i < nodes.length; i += stride) {
    nodeCount += 1;
    totalSelfSize += nodes[i + sizeIdx];
    const typeName = types[nodes[i + typeIdx]];
    typeCounts[typeName] = (typeCounts[typeName] || 0) + 1;
    const isDetached = detachedIdx >= 0 && nodes[i + detachedIdx] === 2;
    const name = strings[nodes[i + nameIdx]];
    if (isDetached) detachedCount += 1;
    if (isDetached || (typeof name === 'string' && name.startsWith('Detached '))) {
      if (isDetached || name.startsWith('Detached ')) detachedNamed += 1;
      if (detachedSamples.length < 20) detachedSamples.push(name);
    }
  }
  return {
    bytesTextApprox: text.length,
    nodeCount,
    totalSelfSizeBytes: totalSelfSize,
    totalSelfSizeMB: Number((totalSelfSize / 1048576).toFixed(3)),
    detachedCount,
    detachedNamed,
    detachedSamples,
    typeCounts,
    stringCount: strings.length,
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
    await page.waitForTimeout(3000);
    // Warmup movement across locations then start clean sampling window.
    const spots = ['camp', 'npc:artisan', 'npc:keeper', 'enemy:mire-1', 'enemy:mire-2', 'enemy:mire-4', 'wetland-tide', 'gate'];
    const bootMs = await page.evaluate(() => window.__EVERWORLD__.getBootProfile());
    for (const spot of spots) {
      await page.evaluate((s) => {
        const api = window.__EVERWORLD__;
        if (s === 'camp') api.teleportToCamp();
        else if (s === 'gate') api.teleportToGate();
        else if (s === 'wetland-tide') api.teleportToBeacon('wetland');
        else if (s.startsWith('npc:')) api.teleportToNpc(s.slice(4));
        else if (s.startsWith('enemy:')) api.teleportNearEnemy(s.slice(6), 6);
      }, spot);
      await page.waitForTimeout(350);
    }
    await page.evaluate(() => { window.__EVERWORLD__.setWorldTime(1, 540); window.__EVERWORLD__.resetPerf(true); });
    await cdp.send('HeapProfiler.collectGarbage');
    const domBefore = await cdp.send('Memory.getDOMCounters');
    const heapBefore = await takeHeapSnapshot(cdp);
    const rendererBefore = await page.evaluate(() => window.__EVERWORLD__.getRendererMemory());
    const assetPipelineBefore = await page.evaluate(() => window.__EVERWORLD__.getAssetPipelineStats());
    const heapSeries = [];
    const start = Date.now();
    let tick = 0;
    while (Date.now() - start < durationSec * 1000) {
      const elapsed = (Date.now() - start) / 1000;
      const spot = spots[tick % spots.length];
      await page.evaluate(({ s, k }) => {
        const api = window.__EVERWORLD__;
        if (s === 'camp') api.teleportToCamp();
        else if (s === 'gate') api.teleportToGate();
        else if (s === 'wetland-tide') api.teleportToBeacon('wetland');
        else if (s.startsWith('npc:')) api.teleportToNpc(s.slice(4));
        else if (s.startsWith('enemy:')) api.teleportNearEnemy(s.slice(6), 5 + (k % 3));
        api.teleport(api.getSnapshot().player.x + 0.01, api.getSnapshot().player.z, (k % 12) * 0.52);
      }, { s: spot, k: tick });
      if (tick % 8 === 0) {
        await page.evaluate(() => window.__EVERWORLD__.advanceGameMinutes(20));
      }
      if (tick % 90 === 89) {
        // Exercise asset detach/reattach (cache reuse path) roughly every 3 min.
        await page.evaluate(() => {
          const api = window.__EVERWORLD__;
          api.setNpcAssetMode('procedural');
          api.setEnemyAssetMode('procedural');
        });
        await page.waitForTimeout(120);
        await page.evaluate(() => {
          const api = window.__EVERWORLD__;
          api.setNpcAssetMode('auto');
          api.setEnemyAssetMode('auto');
        });
      }
      await page.waitForTimeout(1000);
      if (tick % 10 === 0 || elapsed >= durationSec - 2) {
        const usage = await cdp.send('Runtime.getHeapUsage');
        const dom = await cdp.send('Memory.getDOMCounters');
        heapSeries.push({
          tSec: Number(elapsed.toFixed(1)),
          usedMB: Number((usage.usedSize / 1048576).toFixed(3)),
          totalMB: Number((usage.totalSize / 1048576).toFixed(3)),
          embedderMB: Number((usage.embedderHeapUsedSize / 1048576).toFixed(3)),
          backingMB: Number((usage.backingStorageSize / 1048576).toFixed(3)),
          nodes: dom.nodes,
          listeners: dom.jsEventListeners,
          documents: dom.documents,
        });
      }
      tick += 1;
    }
    const actualDurationSec = Number(((Date.now() - start) / 1000).toFixed(2));
    await page.waitForTimeout(500);
    await cdp.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(300);
    const domAfter = await cdp.send('Memory.getDOMCounters');
    const heapAfter = await takeHeapSnapshot(cdp);
    const rendererAfter = await page.evaluate(() => window.__EVERWORLD__.getRendererMemory());
    const assetPipelineAfter = await page.evaluate(() => window.__EVERWORLD__.getAssetPipelineStats());
    const perf = await page.evaluate(() => window.__EVERWORLD__.getPerf());
    const renderBreakdown = await page.evaluate(() => window.__EVERWORLD__.getRenderBreakdown());
    const lodStates = await page.evaluate(() => window.__EVERWORLD__.getLodStates());
    const finalSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const snapshot = perf.snapshot || perf;
    const mid = Math.floor(heapSeries.length / 2);
    const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    const front = heapSeries.slice(0, mid);
    const back = heapSeries.slice(mid);
    const summary = {
      phase: '07-D',
      ranAt: new Date().toISOString(),
      mode: 'local headless Edge 1280x720 DPR1 (software environment, not a low-end device/human playtest)',
      requestedDurationSec: durationSec,
      actualDurationSec,
      heapSeries,
      frontHalfAvgUsedMB: Number(avg(front.map((p) => p.usedMB)).toFixed(3)),
      backHalfAvgUsedMB: Number(avg(back.map((p) => p.usedMB)).toFixed(3)),
      backMinusFrontMB: Number((avg(back.map((p) => p.usedMB)) - avg(front.map((p) => p.usedMB))).toFixed(3)),
      peakUsedMB: Math.max(...heapSeries.map((p) => p.usedMB)),
      minUsedMB: Math.min(...heapSeries.map((p) => p.usedMB)),
      heapSnapshots: { before: heapBefore, after: heapAfter, deltaNodes: heapAfter.nodeCount - heapBefore.nodeCount, deltaSelfSizeMB: Number((heapAfter.totalSelfSizeMB - heapBefore.totalSelfSizeMB).toFixed(3)) },
      domCounters: { before: domBefore, after: domAfter },
      rendererMemory: { before: rendererBefore, after: rendererAfter },
      assetPipeline: { before: assetPipelineBefore, after: assetPipelineAfter },
      perf,
      snapshot,
      renderBreakdown,
      lodStates,
      bootMs,
      finalMode: finalSnap.mode,
      finalQuality: finalSnap.quality,
      finalCameraOcclusion: finalSnap.cameraOcclusion,
      consoleErrors,
      pageErrors,
      notes: [
        'CDP HeapProfiler snapshots taken before and after 300 s loop with GC forced; aggregate node/self-size/detached counters analyzed, detailed retaining-tree/object-level attribution NOT verified.',
        'Three.js geometry/material/texture counts are renderer.info.memory counters (before/after); animation mixer/action counts per asset are from asset pipeline state, not per-object heap attribution.',
        'GPU frame time and VRAM are unavailable on this device: null.',
      ],
    };
    await writeFile(path.join(evidenceDir, 'phase07d-longrun.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify({ actualDurationSec, heapSeriesLen: heapSeries.length, frontHalfAvgUsedMB: summary.frontHalfAvgUsedMB, backHalfAvgUsedMB: summary.backHalfAvgUsedMB, backMinusFrontMB: summary.backMinusFrontMB, peakUsedMB: summary.peakUsedMB, minUsedMB: summary.minUsedMB, heapSnapshots: summary.heapSnapshots, dom: summary.domCounters, renderer: summary.rendererMemory, perfKeys: Object.keys(perf), snapshot, consoleErrors, pageErrors }, null, 2));
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });