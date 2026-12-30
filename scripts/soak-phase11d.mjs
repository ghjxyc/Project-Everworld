/* global window, document, requestAnimationFrame */
/**
 * Phase 11-D 300s soak + multi-region round-trips (headed Edge 1080p, RTX 5060 Laptop).
 * Automated browser measurement, NOT a human playtest and NOT low-end hardware.
 * Samples forced-GC JS heap, renderer geometry/texture counts, Frostveil scope live
 * resources after unload, and continuous rAF frame deltas. GPU time/VRAM are null.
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
const executablePath = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => existsSync(p));
const SOAK_MS = Number(process.env.EVERWORLD_SOAK_MS || 300_000);

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let browser = null;
  const output = { phase: '11-D-soak', ranAt: new Date().toISOString(), requestedDurationMs: SOAK_MS, kind: 'headed-automated-edge-1920x1080-dpr1', humanPlaytest: false, gpuFrameMs: null, vramMb: null };
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({
      headless: false,
      executablePath,
      args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--enable-precise-memory-info', '--window-position=0,0'],
    });
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.bringToFront();
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 15_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    await page.waitForFunction(() => { const s = window.__EVERWORLD__.getAssetState?.(); return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback'; }, null, { timeout: 30_000 });
    await page.evaluate(() => { window.__EVERWORLD__.debugSetTutorialEnabled(false); window.__EVERWORLD__.setWorldTime(1, 620); window.__EVERWORLD__.setQualityProfile('high'); });
    await page.waitForTimeout(1500);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable').catch(() => {});

    await page.evaluate(() => {
      window.__soakFrames = [];
      window.__soakRunning = true;
      let last = performance.now();
      const tick = (now) => {
        window.__soakFrames.push(now - last);
        last = now;
        if (window.__soakRunning) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    const sample = async () => {
      await cdp.send('HeapProfiler.collectGarbage').catch(() => {});
      await page.waitForTimeout(60);
      return page.evaluate(() => {
        const api = window.__EVERWORLD__;
        const report = api.getSceneResourceReport();
        const rm = api.getRendererMemory();
        return {
          heapMB: performance.memory ? Math.round((performance.memory.usedJSHeapSize / 1048576) * 100) / 100 : null,
          heapTotalMB: performance.memory ? Math.round((performance.memory.totalJSHeapSize / 1048576) * 100) / 100 : null,
          renderer: rm ?? report.renderer,
          frostveilScopeLive: report.frostveilScope.liveResources,
          scene: report.scene,
          nodes: document.querySelectorAll('*').length,
        };
      });
    };

    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(500);
    const baseline = await sample();
    const samples = [];
    const started = Date.now();
    let round = 0;
    while (Date.now() - started < SOAK_MS) {
      round += 1;
      await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
      await page.waitForTimeout(280);
      await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('wetland'));
      await page.waitForTimeout(280);
      await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
      await page.waitForFunction(() => { const s = window.__EVERWORLD__.getSnapshot(); return s.frostveil.active && s.frostveil.system.status === 'ready'; }, null, { timeout: 15_000 }).catch(() => {});
      await page.waitForTimeout(220);
      const mid = await sample();
      await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate-return'));
      await page.waitForTimeout(320);
      const after = await sample();
      samples.push({ round, atMs: Date.now() - started, mid, after });
      if (round % 5 === 0) console.log(`soak round ${round} at ${Math.round((Date.now() - started) / 1000)}s heap=${after.heapMB} renderer=g${after.renderer?.geometries}/t${after.renderer?.textures} scopeLive=${after.frostveilScopeLive}`);
    }
    const elapsedMs = Date.now() - started;
    const frames = await page.evaluate(() => { window.__soakRunning = false; const f = window.__soakFrames.slice(1); return f; });
    const sorted = [...frames].sort((a, b) => a - b);
    const pct = (p) => sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] * 10) / 10 : null;
    const frameSummary = {
      frames: frames.length,
      avgFps: frames.length && elapsedMs ? Math.round((frames.length / (elapsedMs / 1000)) * 10) / 10 : null,
      p50Ms: pct(0.5), p95Ms: pct(0.95), p99Ms: pct(0.99), maxMs: sorted.length ? Math.round(sorted[sorted.length - 1] * 10) / 10 : null,
      over16_67: frames.filter((d) => d > 16.67).length,
      over50: frames.filter((d) => d > 50).length,
      over100: frames.filter((d) => d > 100).length,
    };
    const final = await sample();
    const geos = samples.map((s) => s.after.renderer?.geometries).filter((v) => typeof v === 'number');
    const texs = samples.map((s) => s.after.renderer?.textures).filter((v) => typeof v === 'number');
    const heaps = samples.map((s) => s.after.heapMB).filter((v) => typeof v === 'number');
    const scopeLiveAfter = samples.map((s) => s.after.frostveilScopeLive);
    const outputSamples = samples.filter((s) => s.round <= 3 || s.round % 5 === 0 || s.round === samples.length).map((s) => ({ round: s.round, atMs: s.atMs, heapMB: s.after.heapMB, renderer: s.after.renderer, scopeLive: s.after.frostveilScopeLive, nodes: s.after.nodes }));
    Object.assign(output, {
      completedRounds: round,
      elapsedMs,
      baseline,
      final,
      frameSummary,
      resourceRange: {
        geometries: { min: Math.min(...geos), max: Math.max(...geos), baseline: baseline.renderer?.geometries, final: final.renderer?.geometries },
        textures: { min: Math.min(...texs), max: Math.max(...texs), baseline: baseline.renderer?.textures, final: final.renderer?.textures },
        heapMB: { min: Math.min(...heaps), max: Math.max(...heaps), baseline: baseline.heapMB, final: final.heapMB },
        frostveilScopeLiveAfterUnload: { min: Math.min(...scopeLiveAfter), max: Math.max(...scopeLiveAfter) },
        frostveilScopeLiveMidVisitMax: Math.max(...samples.map((s) => s.mid.frostveilScopeLive)),
      },
      samples: outputSamples,
      errors,
    });
    await writeFile(path.join(evidenceDir, 'phase11d-soak.json'), JSON.stringify(output, null, 2));
    console.log(JSON.stringify({ elapsedMs, completedRounds: round, baseline, final, frameSummary, resourceRange: output.resourceRange, errors }, null, 2));
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });