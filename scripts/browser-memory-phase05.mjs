/* global window, document */
/**
 * Phase 05-A memory investigation (KI-27).
 *
 * Runs a scripted mixed-activity session (movement, combat, gathering,
 * crafting station, NPC dialogue, lore, inventory/quest UI, region switching)
 * for 5 minutes by default on the production build, sampling JS heap and
 * renderer resource counts, and capturing two CDP Heap Snapshots (after
 * warm-up and at the end) for object-level attribution.
 *
 * Usage:
 *   node scripts/browser-memory-phase05.mjs [--seconds=300]
 * Writes docs/evidence/phase05-memory.json and phase05-memory-heap-{before,after}.json
 * (the raw snapshots are compressed summaries of top constructors, not the
 * multi-hundred-MB raw snapshots).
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
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const args = new Map(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? 'true'];
}));
const durationSec = Number(args.get('seconds') ?? 300);

const browserCandidates = [
  process.env.EVERWORLD_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // retry
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Preview server did not start within ${timeoutMs} ms`);
}

const round1 = (v) => Math.round(v * 10) / 10;
const round2 = (v) => Math.round(v * 100) / 100;

function summarizeHeapSnapshot(raw, label) {
  const data = JSON.parse(raw);
  const meta = data.snapshot.meta;
  const nodeFields = meta.node_fields;
  const nodeTypes = meta.node_types[0];
  const stride = nodeFields.length;
  const typeIdx = nodeFields.indexOf('type');
  const nameIdx = nodeFields.indexOf('name');
  const sizeIdx = nodeFields.indexOf('self_size');
  const nodes = data.nodes;
  const strings = data.strings;
  const byName = new Map();
  let totalSize = 0;
  let totalCount = 0;
  let detachedCount = 0;
  let detachedSize = 0;
  for (let i = 0; i < nodes.length; i += stride) {
    const type = nodeTypes[nodes[i + typeIdx]];
    const name = strings[nodes[i + nameIdx]];
    const size = nodes[i + sizeIdx];
    totalSize += size;
    totalCount += 1;
    const key = `${type}:${name}`;
    let entry = byName.get(key);
    if (!entry) {
      entry = { name: key, count: 0, size: 0 };
      byName.set(key, entry);
    }
    entry.count += 1;
    entry.size += size;
    if (name.includes('Detached') || name.includes(' detached')) {
      detachedCount += 1;
      detachedSize += size;
      entry.detached = (entry.detached ?? 0) + 1;
    }
  }
  const all = [...byName.values()];
  return {
    label,
    totalSize,
    totalCount,
    detachedCount,
    detachedSize,
    topBySize: all.sort((a, b) => b.size - a.size).slice(0, 40),
    topByCount: [...all].sort((a, b) => b.count - a.count).slice(0, 40),
    constructorIndex: Object.fromEntries(all.map((e) => [e.name, { count: e.count, size: e.size }])),
  };
}

async function takeHeapSnapshot(cdp) {
  const chunks = [];
  const onChunk = (payload) => { chunks.push(payload.chunk); };
  cdp.on('HeapProfiler.addHeapSnapshotChunk', onChunk);
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false, captureNumericValue: false });
  cdp.off('HeapProfiler.addHeapSnapshotChunk', onChunk);
  return chunks.join('');
}

async function tryGc(page) {
  try {
    await page.evaluate(() => {
      if (typeof globalThis.gc === 'function') globalThis.gc();
    });
    return await page.evaluate(() => typeof globalThis.gc === 'function');
  } catch {
    return false;
  }
}

async function main() {
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', () => {});
  server.stderr.on('data', () => {});

  let browser = null;
  let fatal = null;
  const heapSamples = [];
  let beforeSummary;
  let afterSummary;
  const startedAt = new Date().toISOString();
  const consoleErrors = [];

  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    const executablePath = browserCandidates.find((candidate) => existsSync(candidate));
    if (!executablePath) throw new Error('No local Chromium-based browser executable found.');
    browser = await chromium.launch({
      headless: true,
      executablePath,
      args: [
        '--use-angle=d3d11',
        '--enable-gpu',
        '--ignore-gpu-blocklist',
        '--enable-webgl',
        '--enable-unsafe-swiftshader',
        '--js-flags=--expose-gc',
      ],
    });
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push(`PAGEERROR: ${e.message}`));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.enable');

    const api = (fn, ...a) => page.evaluate(({ fn, args: callArgs }) => window.__EVERWORLD__[fn](...callArgs), { fn, args: a });
    const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const waitMode = (mode, timeout = 20_000) =>
      page.waitForFunction((expected) => window.__EVERWORLD__?.getSnapshot().mode === expected, mode, { timeout });
    const sample = async (stage) => {
      const data = await page.evaluate(() => {
        const mem = performance.memory ?? null;
        const s = window.__EVERWORLD__.getSnapshot();
        return {
          heapUsedMB: mem ? Math.round((mem.usedJSHeapSize / 1048576) * 100) / 100 : null,
          heapTotalMB: mem ? Math.round((mem.totalJSHeapSize / 1048576) * 100) / 100 : null,
          domNodes: document.getElementsByTagName('*').length,
          canvases: document.getElementsByTagName('canvas').length,
          renderer: window.__EVERWORLD__.getRendererMemory(),
          mode: s.mode,
          stats: { gathered: s.life.totalGathered, defeats: s.combat.enemiesDefeated, crafts: s.life.crafts },
        };
      });
      heapSamples.push({ atSec: round1((Date.now() - t0) / 1000), stage, ...data });
      return data;
    };

    await page.goto(baseUrl, { waitUntil: 'load', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 40_000 });
    await waitMode('title');
    await page.click('#btn-start');
    await waitMode('intro');
    await page.click('#btn-intro-skip');
    await waitMode('playing');
    await page.waitForTimeout(600);
    await api('setTimeScale', 15);
    const t0 = Date.now();

    const walk = async (ms) => {
      await page.keyboard.down('KeyW');
      await page.keyboard.down('ShiftLeft');
      await page.waitForTimeout(ms);
      await page.keyboard.up('ShiftLeft');
      await page.keyboard.up('KeyW');
    };
    const press = async (code, waitMs = 180) => {
      await page.keyboard.press(code);
      await page.waitForTimeout(waitMs);
    };
    const closeAnyOverlay = async () => {
      for (let i = 0; i < 3; i += 1) {
        const s = await snap();
        if (s.mode === 'playing' && s.overlayTop === null) return;
        await page.keyboard.press('Escape');
        await page.waitForTimeout(200);
      }
    };

    const steps = [
      async () => { // 1. square movement + jump + attacks
        await api('teleport', 0, 30, 0);
        await api('setPlayerHp', 999);
        await walk(1500);
        await press('Space');
        await walk(600);
        await press('KeyJ', 260);
        await press('KeyJ', 260);
        await press('KeyJ', 420);
      },
      async () => { // 2. old camp combat
        await api('teleportToCamp');
        await api('setPlayerHp', 999);
        await walk(900);
        await press('KeyJ', 260);
        await press('KeyJ', 260);
        await press('KeyJ', 500);
        await press('Space');
      },
      async () => { // 3. gather + inventory open/close
        await api('teleportToNode', 'herb-1');
        await page.waitForTimeout(350);
        await press('KeyE', 1900);
        await press('KeyB', 350);
        await press('KeyB', 200);
      },
      async () => { // 4. station craft UI
        await api('teleportToStation', 'workbench');
        await page.waitForTimeout(350);
        await press('KeyE', 500);
        await closeAnyOverlay();
      },
      async () => { // 5. NPC dialogue
        await api('teleportToNpc', 'keeper');
        await api('setPlayerHp', 999);
        await page.waitForTimeout(350);
        await press('KeyE', 450);
        await press('KeyE', 220);
        await press('KeyE', 220);
        await closeAnyOverlay();
      },
      async () => { // 6. lore near tower (combat zone)
        await api('setPlayerHp', 999);
        await api('teleportToLore', 'lore-tower-plate');
        await page.waitForTimeout(400);
        await press('KeyE', 400);
        await press('KeyE', 260);
        await closeAnyOverlay();
      },
      async () => { // 7. wetland crossing + quest log
        await api('setPlayerHp', 999);
        await api('teleport', 0, 92, 0);
        await walk(1600);
        await press('KeyL', 350);
        await press('KeyL', 200);
      },
      async () => { // 8. wetland chest approach + attack
        await api('teleportToChest', 'chest:wetland-camp');
        await api('setPlayerHp', 999);
        await page.waitForTimeout(500);
        await press('KeyE', 400);
        await closeAnyOverlay();
        await press('KeyJ', 420);
      },
      async () => { // 9. second pass inventory + use
        await api('teleport', 5, 32, 0);
        await press('KeyB', 300);
        await press('Escape', 220);
      },
    ];

    // Warm-up: 2 cycles.
    for (let i = 0; i < 2; i += 1) {
      await steps[i]().catch(() => {});
      await closeAnyOverlay().catch(() => {});
    }
    await api('teleport', 0, 30, 0);
    await closeAnyOverlay();
    await page.waitForTimeout(1000);
    const gcAvailable = await tryGc(page);
    await sample('warmup');
    const rawBefore = await takeHeapSnapshot(cdp);
    beforeSummary = summarizeHeapSnapshot(rawBefore, 'before');

    const runStarted = Date.now();
    let index = 0;
    let lastSampleAt = 0;
    while ((Date.now() - runStarted) / 1000 < durationSec) {
      const step = steps[index % steps.length];
      await step().catch((err) => { consoleErrors.push(`step ${index % steps.length}: ${err.message}`); });
      await closeAnyOverlay().catch(() => {});
      index += 1;
      const now = Date.now();
      if (now - lastSampleAt >= 10_000) {
        lastSampleAt = now;
        await sample(`cycle-${index}`);
      }
      await page.waitForTimeout(150);
    }

    await api('teleport', 0, 30, 0);
    await closeAnyOverlay();
    await page.waitForTimeout(1200);
    await tryGc(page);
    await sample('final');
    const rawAfter = await takeHeapSnapshot(cdp);
    afterSummary = summarizeHeapSnapshot(rawAfter, 'after');

    // Compare constructor-level retention.
    const deltas = [];
    const names = new Set([...Object.keys(beforeSummary.constructorIndex), ...Object.keys(afterSummary.constructorIndex)]);
    for (const name of names) {
      const a = beforeSummary.constructorIndex[name] ?? { count: 0, size: 0 };
      const b = afterSummary.constructorIndex[name] ?? { count: 0, size: 0 };
      deltas.push({ name, countBefore: a.count, countAfter: b.count, countDelta: b.count - a.count, sizeBefore: a.size, sizeAfter: b.size, sizeDelta: b.size - a.size });
    }
    deltas.sort((x, y) => y.sizeDelta - x.sizeDelta);
    const topGrowth = deltas.slice(0, 30).map((d) => ({
      ...d, sizeBefore: round1(d.sizeBefore / 1024), sizeAfter: round1(d.sizeAfter / 1024), sizeDelta: round1(d.sizeDelta / 1024), sizeUnit: 'KiB',
    }));
    const topCountGrowth = [...deltas].sort((x, y) => y.countDelta - x.countDelta).slice(0, 20);

    const numbers = heapSamples.filter((s) => s.heapUsedMB !== null);
    const firstSteady = numbers.find((s) => s.stage !== 'warmup') ?? numbers[0];
    const finalSample = numbers[numbers.length - 1];
    const summary = {
      phase: '05-A',
      startedAt,
      finishedAt: new Date().toISOString(),
      durationSec,
      cycles: index,
      gcExposed: gcAvailable,
      samples: heapSamples,
      heapTrend: {
        firstSteadyMB: firstSteady?.heapUsedMB ?? null,
        finalMB: finalSample?.heapUsedMB ?? null,
        deltaMB: firstSteady && finalSample ? round2(finalSample.heapUsedMB - firstSteady.heapUsedMB) : null,
        minMB: numbers.length ? Math.min(...numbers.map((n) => n.heapUsedMB)) : null,
        maxMB: numbers.length ? Math.max(...numbers.map((n) => n.heapUsedMB)) : null,
      },
      rendererMemory: {
        before: heapSamples.find((s) => s.stage === 'warmup')?.renderer ?? null,
        after: finalSample?.renderer ?? null,
      },
      domNodes: {
        before: heapSamples.find((s) => s.stage === 'warmup')?.domNodes ?? null,
        after: finalSample?.domNodes ?? null,
      },
      snapshots: {
        before: { totalSize: beforeSummary.totalSize, totalCount: beforeSummary.totalCount, detachedCount: beforeSummary.detachedCount, detachedSize: beforeSummary.detachedSize, topBySize: beforeSummary.topBySize.slice(0, 15), topByCount: beforeSummary.topByCount.slice(0, 15) },
        after: { totalSize: afterSummary.totalSize, totalCount: afterSummary.totalCount, detachedCount: afterSummary.detachedCount, detachedSize: afterSummary.detachedSize, topBySize: afterSummary.topBySize.slice(0, 15), topByCount: afterSummary.topByCount.slice(0, 15) },
        totalSizeDelta: afterSummary.totalSize - beforeSummary.totalSize,
        totalCountDelta: afterSummary.totalCount - beforeSummary.totalCount,
        detachedDelta: afterSummary.detachedCount - beforeSummary.detachedCount,
        topGrowth,
        topCountGrowth,
      },
      consoleErrors: consoleErrors.slice(0, 20),
    };
    await writeFile(path.join(evidenceDir, 'phase05-memory.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
    console.log('MEMORY_SUMMARY', JSON.stringify({
      durationSec,
      cycles: index,
      gcExposed: gcAvailable,
      heapTrend: summary.heapTrend,
      rendererMemory: summary.rendererMemory,
      domNodes: summary.domNodes,
      snapshotTotals: { before: beforeSummary.totalSize, after: afterSummary.totalSize, delta: afterSummary.totalSize - beforeSummary.totalSize, detachedDelta: afterSummary.detachedCount - beforeSummary.detachedCount },
      topGrowth: topGrowth.slice(0, 12).map((d) => `${d.name} ${d.sizeDelta >= 0 ? '+' : ''}${d.sizeDelta}KiB (${d.countDelta >= 0 ? '+' : ''}${d.countDelta})`),
      topCountGrowth: topCountGrowth.slice(0, 10).map((d) => `${d.name} ${d.countDelta >= 0 ? '+' : ''}${d.countDelta}`),
    }));
    if (consoleErrors.length) console.log('CONSOLE_ERRORS', consoleErrors.length, consoleErrors.slice(0, 5));
  } catch (error) {
    fatal = error instanceof Error ? error.stack ?? error.message : String(error);
    console.error('FATAL', fatal);
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
  if (fatal) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});