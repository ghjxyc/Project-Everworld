/* global window, document, requestAnimationFrame */
/**
 * Phase 12-D unified first-screen measurement (KI-44).
 * Headless Edge against local `vite preview` build. Every timestamp is seconds
 * since navigation start expressed in ms, sampled inside the page. Cold runs
 * use a fresh browser instance + fresh context; warm uses one reload in the
 * same context. This measures the local preview build, not the GitHub Pages CDN.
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
const edge = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => existsSync(p));

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

async function measureOnce(browser, label, warm = false) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e)}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 35_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title' && !document.getElementById('title-screen')?.classList.contains('hidden'), null, { timeout: 35_000 });
  const titleInteractiveMs = await page.evaluate(() => Math.round(performance.now() * 10) / 10);
  // Title idle prewarm (Phase 11-D KI-46 mitigation) — let it finish and record it.
  await page.waitForFunction(() => window.__EVERWORLD__.getScenePrewarmState().state !== 'idle' && window.__EVERWORLD__.getScenePrewarmState().state !== 'scheduled', null, { timeout: 15_000 }).catch(() => {});
  const prewarm = await page.evaluate(() => window.__EVERWORLD__.getScenePrewarmState());
  const nav = await page.evaluate(() => {
    const entry = performance.getEntriesByType('navigation')[0];
    const resources = performance.getEntriesByType('resource').map((r) => ({
      name: r.name.split('/').pop(), initiatorType: r.initiatorType, durationMs: Math.round(r.duration * 10) / 10,
      responseEndMs: Math.round(r.responseEnd * 10) / 10, transferSize: r.transferSize, encodedBodySize: r.encodedBodySize,
    }));
    return entry ? {
      responseEndMs: Math.round(entry.responseEnd * 10) / 10,
      domInteractiveMs: Math.round(entry.domInteractive * 10) / 10,
      domContentLoadedMs: Math.round(entry.domContentLoadedEventEnd * 10) / 10,
      loadEventEndMs: Math.round(entry.loadEventEnd * 10) / 10,
      resources,
    } : null;
  });
  // GLB async loads (title starts them after first frame).
  await page.waitForFunction(() => {
    const a = window.__EVERWORLD__.getAssetState();
    return ['loaded', 'fallback'].includes(a.character.status) && ['loaded', 'fallback'].includes(a.npcs.artisan.status);
  }, null, { timeout: 30_000 }).catch(() => {});
  const glbLoadedAtMs = await page.evaluate(() => Math.round(performance.now() * 10) / 10);
  const assets = await page.evaluate(() => window.__EVERWORLD__.getAssetState());
  const bootProfile = await page.evaluate(() => window.__EVERWORLD__.getBootProfile());
  const titleSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());

  // Enter play and sample first post-transition animation frame.
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 10_000 });
  const introMs = await page.evaluate(() => Math.round(performance.now() * 10) / 10);
  await page.click('#btn-intro-skip');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
  const playingFirstRafMs = await page.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(Math.round(performance.now() * 10) / 10)));
  }));
  await page.waitForTimeout(1200);
  const playingPerf = await page.evaluate(() => window.__EVERWORLD__.getPerf());
  const playingSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  await context.close();

  const jsResources = (nav?.resources ?? []).filter((r) => r.initiatorType === 'script' || /\.js$/.test(r.name));
  const glbResources = (nav?.resources ?? []).filter((r) => /\.glb$/i.test(r.name));
  const cssResources = (nav?.resources ?? []).filter((r) => r.initiatorType === 'link' || /\.css$/i.test(r.name));
  const sum = (list) => Math.round(list.reduce((s, r) => s + r.durationMs, 0) * 10) / 10;
  const max = (list) => list.length ? Math.max(...list.map((r) => r.durationMs)) : null;

  return {
    label,
    warm,
    unified: {
      htmlResponseEndMs: nav?.responseEndMs ?? null,
      domInteractiveMs: nav?.domInteractiveMs ?? null,
      domContentLoadedMs: nav?.domContentLoadedMs ?? null,
      loadEventEndMs: nav?.loadEventEndMs ?? null,
      jsLoadSumMs: sum(jsResources),
      jsLoadMaxMs: max(jsResources),
      cssLoadSumMs: sum(cssResources),
      jsResourceCount: jsResources.length,
      jsExecuteEntryMs: bootProfile.stages.find((s) => s.name === 'entry')?.atMs ?? null,
      jsExecuteUiInitMs: bootProfile.uiInitMs,
      threeInitMs: bootProfile.rendererInitMs,
      sceneInitMs: {
        worldCreateMs: bootProfile.worldCreateMs,
        environmentMs: bootProfile.environmentMs,
        systemsInitMs: bootProfile.systemsInitMs,
        saveLoadMs: bootProfile.saveLoadMs,
        sumMs: [bootProfile.worldCreateMs, bootProfile.environmentMs, bootProfile.systemsInitMs, bootProfile.saveLoadMs]
          .filter((v) => typeof v === 'number').reduce((a, b) => a + b, 0),
      },
      glbLoadedAtMs,
      glbResourceCount: glbResources.length,
      glbResourceDurationSumMs: sum(glbResources),
      glbResourceMaxMs: max(glbResources),
      firstValidRenderMs: bootProfile.firstFrameMs,
      titleShownMarkMs: bootProfile.titleShownMs,
      titleInteractiveMs,
      enterIntroClickMs: introMs,
      playingFirstRafMs,
      bootStages: bootProfile.stages,
      prewarm,
      render: { webglVersion: titleSnap.render.webglVersion, calls: titleSnap.render.calls, triangles: titleSnap.render.triangles, gpuFrameMs: playingPerf.gpuFrameMs },
      playingPerf: { fps: playingPerf.fps, frameMsAvg: playingPerf.frameMsAvg, drawCalls: playingPerf.drawCalls, triangles: playingPerf.triangles },
    },
    assetStatus: { character: assets.character.status, keeper: assets.npcs.keeper.status, artisan: assets.npcs.artisan.status, environment: assets.environment?.status ?? assets.environment },
    playingMode: playingSnap.mode,
    errors,
  };
}

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const runs = [];
  try {
    await waitForServer(baseUrl);
    for (let i = 1; i <= 3; i += 1) {
      const browser = await chromium.launch({ headless: true, executablePath: edge, args: ['--disable-background-timer-throttling'] });
      runs.push(await measureOnce(browser, `cold-${i}`, false));
      await browser.close();
    }
  } catch (error) {
    runs.push({ fatal: String(error?.stack ?? error) });
  } finally {
    server.kill();
  }
  const output = {
    phase: '12-d',
    metric: 'KI-44 unified first-screen specification v1',
    kind: 'headless-automated-edge',
    ranAt: new Date().toISOString(),
    baseUrl,
    definitions: {
      htmlResponseEndMs: 'NavigationTiming.responseEnd since navigation start',
      jsLoadSumMs: 'sum of PerformanceResourceTiming.duration for script resources',
      jsExecuteUiInitMs: 'bootProfiler span entry -> ui-init (module eval + UI construction)',
      threeInitMs: 'bootProfiler span ui-init -> renderer-init (WebGLRenderer + Three setup)',
      sceneInitMs: 'world-create + environment + systems-init + save-load spans',
      glbLoadedAtMs: 'performance.now() when character and artisan asset statuses settle (loaded or fallback)',
      firstValidRenderMs: 'bootProfiler firstFrameMs (first renderer frame)',
      titleInteractiveMs: 'performance.now() when mode===title and title screen visible',
      playingFirstRafMs: 'performance.now() at second requestAnimationFrame after mode===playing',
    },
    runs,
    gpuNote: 'GPU frame time / VRAM unavailable (null); headless results are not real low-end hardware validation.',
  };
  await writeFile(path.join(evidenceDir, 'phase12d-first-screen.json'), JSON.stringify(output, null, 2));
  for (const run of runs) {
    if (run.fatal) { console.error('FATAL', run.fatal); continue; }
    const u = run.unified;
    console.log(JSON.stringify({ label: run.label, html: u.htmlResponseEndMs, jsLoad: u.jsLoadSumMs, uiInit: u.jsExecuteUiInitMs, three: u.threeInitMs, scene: Math.round(u.sceneInitMs.sumMs * 10) / 10, glbAt: u.glbLoadedAtMs, firstRender: u.firstValidRenderMs, titleInteractive: u.titleInteractiveMs, playingRaf: u.playingFirstRafMs, prewarm: u.prewarm, status: run.assetStatus, errors: run.errors.length }));
  }
  if (runs.some((r) => r.fatal || r.errors.length > 0)) process.exitCode = 1;
}

main().catch((error) => { console.error(error); process.exitCode = 1; });