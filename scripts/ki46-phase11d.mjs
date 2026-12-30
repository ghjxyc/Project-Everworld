/* global window, requestAnimationFrame */
/**
 * Phase 11-D KI-46: wetland first-entry intermittent hitch investigation.
 * Three fresh browser contexts, headed Edge 1080p (RTX 5060 Laptop).
 * Captures rAF frame gaps, PerformanceObserver longtask entries, renderer memory
 * before/after, and a warm re-entry control. GPU frame timing is unavailable (null).
 * This is diagnostic evidence, not a root-cause claim when numbers do not reproduce.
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
const baseUrl = 'http://127.0.0.1:4176/';
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const executablePath = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => existsSync(p));

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

async function runOnce(browser, index) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.bringToFront();
    // Allow the title-idle scene warm-up (scheduled 1.2s after title) to finish.
    const titleWarmDeadline = Date.now() + 25_000;
    while (Date.now() < titleWarmDeadline) {
      const s = await page.evaluate(() => window.__EVERWORLD__.getScenePrewarmState?.() ?? null);
      if (!s || s.state === 'done' || s.state === 'failed' || s.state === 'skipped') break;
      await page.waitForTimeout(200);
    }
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 15_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    await page.waitForFunction(() => { const s = window.__EVERWORLD__.getAssetState?.(); return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback'; }, null, { timeout: 30_000 });
    await page.evaluate(() => { window.__EVERWORLD__.debugSetTutorialEnabled(false); window.__EVERWORLD__.setWorldTime(1, 620); window.__EVERWORLD__.setQualityProfile('high'); window.__EVERWORLD__.teleportToGate(); });
    // Phase 11-D fix: wait for any pending scene warm-up to settle before timing entry.
    const prewarmDeadline = Date.now() + 20_000;
    while (Date.now() < prewarmDeadline) {
      const s = await page.evaluate(() => window.__EVERWORLD__.getScenePrewarmState?.() ?? null);
      const state = s?.state ?? 'missing';
      if (state === 'done' || state === 'failed' || state === 'skipped' || state === 'missing') break;
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(900);
    const before = await page.evaluate(() => ({
      resources: window.__EVERWORLD__.getRendererMemory?.() ?? window.__EVERWORLD__.getSceneResourceReport().renderer,
      heapMB: performance.memory ? Math.round((performance.memory.usedJSHeapSize / 1048576) * 100) / 100 : null,
      wetlandVisited: window.__EVERWORLD__.getSnapshot().state?.wetland?.visited ?? null,
      prewarmState: window.__EVERWORLD__.getScenePrewarmState?.() ?? 'missing',
    }));

    await page.evaluate(() => {
      window.__ki46 = { gaps: [], longtasks: [], running: true };
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) window.__ki46.longtasks.push({ startTime: e.startTime, duration: e.duration, name: e.name });
        }).observe({ type: 'longtask', buffered: false });
      } catch { /* longtask unsupported */ }
      let last = performance.now();
      const tick = (now) => {
        window.__ki46.gaps.push({ t: now, d: now - last });
        last = now;
        if (window.__ki46.running) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      window.__ki46Start = performance.now();
      window.__EVERWORLD__.teleportToBeacon('wetland');
    });
    await page.waitForTimeout(4500);
    const first = await page.evaluate(() => {
      const k = window.__ki46;
      k.running = false;
      const start = window.__ki46Start;
      const gaps = k.gaps.map((g) => ({ t: Math.round((g.t - start) * 10) / 10, d: Math.round(g.d * 10) / 10 }));
      const d = gaps.map((g) => g.d);
      const top = gaps.filter((g) => g.d > 16.67).sort((a, b) => b.d - a.d).slice(0, 8);
      const report = window.__EVERWORLD__.getSceneResourceReport();
      return {
        frames: d.length,
        p50: d.length ? Math.round([...d].sort((a, b) => a - b)[Math.floor(d.length * 0.5)] * 10) / 10 : null,
        p95: d.length ? Math.round([...d].sort((a, b) => a - b)[Math.floor(d.length * 0.95)] * 10) / 10 : null,
        maxMs: d.length ? Math.round(Math.max(...d) * 10) / 10 : null,
        over16_67: d.filter((x) => x > 16.67).length,
        over50: d.filter((x) => x > 50).length,
        over100: d.filter((x) => x > 100).length,
        over200: d.filter((x) => x > 200).length,
        topGaps: top,
        longtasks: k.longtasks.map((l) => ({ startRelMs: Math.round((l.startTime - start) * 10) / 10, durationMs: Math.round(l.duration * 10) / 10 })),
        after: report.renderer,
        scopeLive: report.frostveilScope?.liveResources ?? null,
        wetland: { visited: window.__EVERWORLD__.getSnapshot().state?.wetland?.visited ?? null, ecology: window.__EVERWORLD__.getSnapshot().environment?.wetland ?? null },
      };
    });

    // Warm re-entry control: leave wetland, wait, reset observer, re-enter.
    await page.evaluate(() => { window.__EVERWORLD__.teleportToGate(); });
    await page.waitForTimeout(900);
    await page.evaluate(() => {
      window.__ki46 = { gaps: [], longtasks: [], running: true };
      try {
        new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__ki46.longtasks.push({ startTime: e.startTime, duration: e.duration }); }).observe({ type: 'longtask', buffered: false });
      } catch { /* ignore */ }
      let last = performance.now();
      const tick = (now) => { window.__ki46.gaps.push({ t: now, d: now - last }); last = now; if (window.__ki46.running) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      window.__ki46Start = performance.now();
      window.__EVERWORLD__.teleportToBeacon('wetland');
    });
    await page.waitForTimeout(3500);
    const warm = await page.evaluate(() => {
      const k = window.__ki46; k.running = false;
      const d = k.gaps.map((g) => g.d);
      const sorted = [...d].sort((a, b) => a - b);
      return {
        frames: d.length,
        p50: d.length ? Math.round(sorted[Math.floor(d.length * 0.5)] * 10) / 10 : null,
        p95: d.length ? Math.round(sorted[Math.floor(d.length * 0.95)] * 10) / 10 : null,
        maxMs: d.length ? Math.round(Math.max(...d) * 10) / 10 : null,
        over16_67: d.filter((x) => x > 16.67).length,
        over50: d.filter((x) => x > 50).length,
        over100: d.filter((x) => x > 100).length,
        longtasks: k.longtasks.map((l) => Math.round(l.duration * 10) / 10),
      };
    });
    return { run: index, before, firstEntry: first, warmReentry: warm, errors };
  } finally {
    await context.close().catch(() => {});
  }
}

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4176', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let browser = null;
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({
      headless: false,
      executablePath,
      args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--enable-precise-memory-info', '--window-position=0,0'],
    });
    const runs = [];
    for (let i = 1; i <= 3; i += 1) {
      const r = await runOnce(browser, i);
      runs.push(r);
      console.log(`run ${i}: first max=${r.firstEntry.maxMs}ms >50=${r.firstEntry.over50} >100=${r.firstEntry.over100} longtasks=${r.firstEntry.longtasks.length} warm max=${r.warmReentry.maxMs}ms`);
    }
    const output = {
      phase: '11-D-KI-46', ranAt: new Date().toISOString(),
      kind: 'headed-automated-edge-1920x1080-dpr1-fresh-contexts', humanPlaytest: false,
      gpuFrameMs: null, vramMb: null,
      gpuTimerNote: 'WebGL EXT_disjoint_timer_query not used / unavailable; GPU frame timing and VRAM remain null.',
      runs,
    };
    await writeFile(path.join(evidenceDir, 'phase11d-ki46.json'), JSON.stringify(output, null, 2));
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });