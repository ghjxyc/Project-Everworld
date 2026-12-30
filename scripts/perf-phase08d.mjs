/* global window, requestAnimationFrame */
/**
 * Phase 08-D headed 1080p performance & experience evidence.
 * Measures first screen, three quality tiers on Frostveil heaviest viewpoints,
 * original wetland combat regression, runtime quality switch frame stalls, and
 * draw-call breakdown. Software environment (not real low-end hardware).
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
const browserCandidates = [
  process.env.EVERWORLD_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);
const VIEWPORT = { width: 1920, height: 1080 };

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Preview server did not start');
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
    browser = await chromium.launch({
      headless: false,
      executablePath,
      args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--window-position=0,0'],
    });
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    const navStarted = Date.now();
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    const apiReadyMs = Date.now() - navStarted;
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'title', null, { timeout: 15_000 });
    const titleReadyMs = Date.now() - navStarted;
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(evidenceDir, 'phase08d-perf-title.png') });
    await page.bringToFront();
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'intro', null, { timeout: 15_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    const wallTimeToPlayingMs = Date.now() - navStarted;
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState?.();
      return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback';
    }, null, { timeout: 30_000 });
    await page.waitForTimeout(1000);
    const bootProfile = await page.evaluate(() => window.__EVERWORLD__.getBootProfile());
    const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const perf = () => page.evaluate(() => window.__EVERWORLD__.getPerf());
    const shot = (name) => page.screenshot({ path: path.join(evidenceDir, name) });
    const phases = {};

    async function measurePhase(name, durationMs, action, screenshotName) {
      await page.evaluate(() => window.__EVERWORLD__.resetPerf(false));
      const started = Date.now();
      if (action) await action(durationMs);
      const elapsed = Date.now() - started;
      if (elapsed < durationMs) await page.waitForTimeout(durationMs - elapsed);
      const summary = await perf();
      const snapshot = await snap();
      phases[name] = {
        requestedDurationMs: durationMs,
        measuredDurationMs: Date.now() - started,
        summary,
        quality: snapshot.quality,
        frostveil: { active: snapshot.frostveil.active, system: snapshot.frostveil.system },
        render: {
          calls: snapshot.render.calls,
          triangles: snapshot.render.triangles,
          geometries: snapshot.render.geometries,
          textures: snapshot.render.textures,
          gpu: snapshot.render.gpu,
          webglVersion: snapshot.render.webglVersion,
        },
      };
      if (screenshotName) await shot(screenshotName);
      console.log(`${name}: fps=${summary.fps} p50=${summary.frameMsP50} p95=${summary.frameMsP95} p99=${summary.frameMsP99} over=${summary.framesOver16_67} calls=${summary.drawCalls} tris=${summary.triangles} tier=${snapshot.quality.profile}`);
    }

    async function setTier(tier) {
      await page.evaluate((t) => window.__EVERWORLD__.setQualityProfile(t), tier);
      await page.waitForTimeout(550);
    }

    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 620));

    // Heaviest Frostveil viewpoints across tiers.
    await setTier('high');
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 });
    await page.waitForTimeout(800);
    await measurePhase('frostveilBasinHigh', 6000, null, 'phase08d-perf-frostveil-basin-high.png');

    await setTier('standard');
    await measurePhase('frostveilBasinStandard', 6000, null, 'phase08d-perf-frostveil-basin-standard.png');

    await setTier('low');
    await measurePhase('frostveilBasinLow', 6000, null, 'phase08d-perf-frostveil-basin-low.png');

    await setTier('high');
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('observatory'));
    await page.waitForTimeout(650);
    await measurePhase('frostveilObservatoryHigh', 6000, null, 'phase08d-perf-frostveil-observatory-high.png');
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('ridge'));
    await page.waitForTimeout(650);
    await measurePhase('frostveilRidgeHigh', 6000, null, 'phase08d-perf-frostveil-ridge-high.png');

    // Original wetland combat regression at high tier.
    await page.evaluate(() => { window.__EVERWORLD__.resetEnemies(); window.__EVERWORLD__.teleportNearEnemy('mire-2'); window.__EVERWORLD__.setPlayerHp(240); });
    const combatAction = async (durationMs) => {
      const start = Date.now();
      let i = 0;
      while (Date.now() - start < durationMs - 600) {
        await page.keyboard.press(i % 14 === 13 ? 'KeyK' : 'KeyJ');
        if (i % 18 === 17) await page.keyboard.press('KeyF');
        const current = await snap();
        if (current.combat.phase === 'dead') {
          await page.waitForTimeout(300);
          await page.evaluate(() => { window.__EVERWORLD__.resetEnemies(); window.__EVERWORLD__.teleportNearEnemy('mire-2'); window.__EVERWORLD__.setPlayerHp(240); });
        }
        i += 1;
        await page.waitForTimeout(90);
      }
    };
    await measurePhase('wetlandCombatHigh', 7000, combatAction, 'phase08d-perf-wetland-combat-high.png');
    const highBreakdown = await page.evaluate(() => window.__EVERWORLD__.getRenderBreakdown());

    // Runtime quality switch frame-stall probe (normal UI path, measured during switch).
    const switchProbe = async (tier) => page.evaluate(async (nextTier) => {
      const api = window.__EVERWORLD__;
      const deltas = [];
      let previous = performance.now();
      let running = true;
      const sample = (now) => {
        deltas.push(now - previous);
        previous = now;
        if (running) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
      await new Promise((r) => setTimeout(r, 350));
      const t0 = performance.now();
      api.setQualityProfile(nextTier);
      const syncMs = performance.now() - t0;
      await new Promise((r) => setTimeout(r, 1100));
      running = false;
      deltas.shift();
      return {
        tier: nextTier,
        syncMs: Math.round(syncMs * 10) / 10,
        maxFrameMs: Math.round(Math.max(...deltas) * 10) / 10,
        framesOver100ms: deltas.filter((d) => d > 100).length,
        frames: deltas.length,
      };
    }, tier);
    const switchTiming = [];
    switchTiming.push(await switchProbe('low'));
    switchTiming.push(await switchProbe('high'));
    switchTiming.push(await switchProbe('standard'));
    switchTiming.push(await switchProbe('high'));

    const finalSnap = await snap();
    const evidence = {
      phase: '08-D',
      ranAt: new Date().toISOString(),
      mode: 'local headed Edge 1920x1080 DPR1 (automated browser run; not human playtest; software environment / not low-end hardware)',
      firstScreen: { apiReadyMs, titleReadyMs, wallTimeToPlayingMs, bootProfile },
      phases,
      switchTiming,
      highBreakdown,
      finalMode: finalSnap.mode,
      finalQuality: finalSnap.quality,
      frostveilSystem: finalSnap.frostveil.system,
      consoleErrors,
      pageErrors,
      gpuNote: 'GPU frame time and VRAM are unavailable on this machine: null. Low tier is a software-limit profile, not real low-end hardware validation.',
    };
    await writeFile(path.join(evidenceDir, 'phase08d-perf.json'), JSON.stringify(evidence, null, 2));
    console.log(JSON.stringify({ firstScreen: evidence.firstScreen, switchTiming, phaseSummary: Object.fromEntries(Object.entries(phases).map(([k, v]) => [k, { fps: v.summary.fps, p50: v.summary.frameMsP50, p95: v.summary.frameMsP95, p99: v.summary.frameMsP99, over16: v.summary.framesOver16_67, calls: v.summary.drawCalls, tris: v.summary.triangles, tier: v.quality.profile }])), consoleErrors, pageErrors }, null, 2));
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });