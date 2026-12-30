/* global window, requestAnimationFrame */
/**
 * Phase 11-D headed 1080p final performance evidence (v1.4.0).
 * Covers Xinglan, wetland exploration/combat, all Frostveil viewpoints,
 * salt-dust / cold-wind / calm weather, quality switching, multi-region
 * round-trips, region load times and asset-cache hit rate.
 * Automated browser run on the developer machine (RTX 5060 Laptop); NOT a
 * human playtest and NOT real low-end hardware validation.
 * GPU frame time and VRAM are unavailable here and are recorded as null.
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
      args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--enable-precise-memory-info', '--window-position=0,0'],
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
    await page.screenshot({ path: path.join(evidenceDir, 'phase11d-perf-title.png') });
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
    const heap = () => page.evaluate(() => (performance.memory ? {
      usedJSHeapMB: Math.round((performance.memory.usedJSHeapSize / 1048576) * 100) / 100,
      totalJSHeapMB: Math.round((performance.memory.totalJSHeapSize / 1048576) * 100) / 100,
    } : null));
    const shot = (name) => page.screenshot({ path: path.join(evidenceDir, name) });
    const phases = {};
    const regionLoads = [];

    async function measurePhase(name, durationMs, action, screenshotName) {
      await page.evaluate(() => window.__EVERWORLD__.resetPerf(false));
      const started = Date.now();
      if (action) await action(durationMs);
      const elapsed = Date.now() - started;
      if (elapsed < durationMs) await page.waitForTimeout(durationMs - elapsed);
      const summary = await perf();
      const snapshot = await snap();
      const heapNow = await heap();
      phases[name] = {
        requestedDurationMs: durationMs,
        measuredDurationMs: Date.now() - started,
        summary,
        heap: heapNow,
        quality: snapshot.quality,
        weather: snapshot.frostveil.weather ?? null,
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
      console.log(`${name}: fps=${summary.fps} p50=${summary.frameMsP50} p95=${summary.frameMsP95} p99=${summary.frameMsP99} over=${summary.framesOver16_67} calls=${summary.drawCalls} tris=${summary.triangles} g=${snapshot.render.geometries} t=${snapshot.render.textures} heap=${heapNow?.usedJSHeapMB ?? 'n/a'} weather=${snapshot.frostveil.weather?.kind ?? '-'} tier=${snapshot.quality.profile}`);
    }

    async function setTier(tier) {
      await page.evaluate((t) => window.__EVERWORLD__.setQualityProfile(t), tier);
      await page.waitForTimeout(550);
    }

    async function teleportTimed(spot) {
      const entry = await page.evaluate(async (s) => {
        const api = window.__EVERWORLD__;
        const t0 = performance.now();
        api.teleportToFrostveil(s);
        await new Promise((resolve) => {
          let frames = 0;
          const check = () => {
            frames += 1;
            const state = api.getSnapshot();
            if (state.frostveil.active && state.frostveil.system.status === 'ready') resolve();
            else if (frames > 1200) resolve();
            else requestAnimationFrame(check);
          };
          check();
        });
        const state = api.getSnapshot();
        return {
          spot: s,
          ms: Math.round((performance.now() - t0) * 10) / 10,
          status: state.frostveil.system.status,
          active: state.frostveil.active,
          loadMs: state.frostveil.system.loadMs,
        };
      }, spot);
      regionLoads.push(entry);
      return entry;
    }

    await page.evaluate(() => { window.__EVERWORLD__.debugSetTutorialEnabled(false); });
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 620));
    await setTier('high');

    // 1. Xinglan settlement at high.
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(800);
    await measurePhase('xinglanHigh', 6000, null, 'phase11d-perf-xinglan-high.png');
    // 1b. Xinglan NPC-active viewpoint (Phase 10-C household gestures/greeting).
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(800);
    await measurePhase('xinglanNpcHigh', 5000, null, 'phase11d-perf-xinglan-npc-high.png');
    // 1c. New Phase 11 journal overlay (24 entries, 6 categories).
    await page.keyboard.press('KeyV');
    await page.waitForFunction(() => window.__EVERWORLD__.getJournalState().open === true, null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(250);
    await measurePhase('journalPanel', 5000, null, 'phase11d-perf-journal.png');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().overlayTop === null, null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(500);

    // 2. Wetland exploration at high.
    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('wetland'));
    await page.waitForTimeout(800);
    await measurePhase('wetlandExploreHigh', 6000, null, 'phase11d-perf-wetland-explore-high.png');

    // 3. Wetland combat at high.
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
    await measurePhase('wetlandCombatHigh', 7000, combatAction, 'phase11d-perf-wetland-combat-high.png');

    // 3b. Wetland exploration again after assets/shaders are warm (isolates the
    // first-visit lazy-load hitch recorded by wetlandExploreHigh).
    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('wetland'));
    await page.waitForTimeout(800);
    await measurePhase('wetlandExploreWarmHigh', 6000, null, 'phase11d-perf-wetland-explore-warm-high.png');

    // 3c. Wetland ecology at night (Phase 10-C fireflies + ripples), high and low.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(2, 1320));
    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('wetland'));
    await page.waitForTimeout(800);
    await measurePhase('wetlandEcologyNightHigh', 6000, null, 'phase11d-perf-wetland-ecology-night-high.png');
    await setTier('low');
    await measurePhase('wetlandEcologyNightLow', 5000, null, 'phase11d-perf-wetland-ecology-night-low.png');
    await setTier('high');

    // 4. Frostveil basin (cold-wind active at day1 620) across quality tiers.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 620));
    await teleportTimed('basin');
    await page.waitForTimeout(800);
    await measurePhase('frostveilBasinHigh', 6000, null, 'phase11d-perf-frostveil-basin-high.png');
    await setTier('standard');
    await measurePhase('frostveilBasinStandard', 6000, null, 'phase11d-perf-frostveil-basin-standard.png');
    await setTier('low');
    await measurePhase('frostveilBasinLow', 6000, null, 'phase11d-perf-frostveil-basin-low.png');
    await setTier('high');

    // 5. Weather events at ridge / basin (deterministic clock slots).
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 620));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('ridge'));
    await page.waitForTimeout(750);
    await measurePhase('ridgeColdWindHigh', 6000, null, 'phase11d-perf-ridge-cold-wind-high.png');
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(2, 960));
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
    await page.waitForTimeout(750);
    await measurePhase('basinSaltDustHigh', 6000, null, 'phase11d-perf-basin-salt-dust-high.png');
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 100));
    await page.waitForTimeout(600);
    await measurePhase('basinCalmHigh', 6000, null, 'phase11d-perf-basin-calm-high.png');

    // 6. Old observatory & archive viewpoints at high.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 620));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('observatory'));
    await page.waitForTimeout(800);
    await measurePhase('observatoryHigh', 6000, null, 'phase11d-perf-observatory-high.png');
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('archive-case'));
    await page.waitForTimeout(700);
    await measurePhase('archiveCaseHigh', 5000, null, 'phase11d-perf-archive-case-high.png');

    // 7. Runtime quality switch frame-stall probe.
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

    // 8. Multi-region round-trips (unload/reload Frostveil twice).
    const roundTrips = [];
    for (let round = 1; round <= 2; round += 1) {
      const t0 = Date.now();
      await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
      await page.waitForTimeout(500);
      await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('wetland'));
      await page.waitForTimeout(500);
      const basinEntry = await teleportTimed('basin');
      await page.waitForTimeout(450);
      await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('observatory'));
      await page.waitForTimeout(450);
      await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate-return'));
      await page.waitForTimeout(600);
      const after = await snap();
      const report = await page.evaluate(() => window.__EVERWORLD__.getSceneResourceReport());
      const heapNow = await heap();
      roundTrips.push({
        round,
        wallMs: Date.now() - t0,
        basinLoadMs: basinEntry.ms,
        frostveilActiveAfterUnload: after.frostveil.active,
        scopeLive: report.frostveilScope.liveResources,
        renderer: report.renderer,
        scene: report.scene,
        heap: heapNow,
      });
      console.log(`roundTrip ${round}: wall=${Date.now() - t0}ms basinLoad=${basinEntry.ms}ms scopeLive=${report.frostveilScope.liveResources} renderer=g${report.renderer.geometries}/t${report.renderer.textures}/p${report.renderer.programs}`);
    }

    const finalSnap = await snap();
    const pipelineStats = await page.evaluate(() => window.__EVERWORLD__.getAssetPipelineStats());
    const cacheHitRate = pipelineStats.hits + pipelineStats.misses > 0
      ? Math.round((pipelineStats.hits / (pipelineStats.hits + pipelineStats.misses)) * 1000) / 1000
      : null;
    const evidence = {
      phase: '11-D',
      ranAt: new Date().toISOString(),
      mode: 'local headed Edge 1920x1080 DPR1 (automated browser run; not human playtest; RTX 5060 Laptop / i9-13900HX, not low-end hardware)',
      firstScreen: { apiReadyMs, titleReadyMs, wallTimeToPlayingMs, bootProfile },
      phases,
      regionLoads,
      roundTrips,
      switchTiming,
      pipelineStats,
      cacheHitRate,
      finalMode: finalSnap.mode,
      finalQuality: finalSnap.quality,
      frostveilSystem: finalSnap.frostveil.system,
      consoleErrors,
      pageErrors,
      gpuNote: 'GPU frame time and VRAM are unavailable on this machine: null. Low tier is a software-limit profile, not real low-end hardware validation.',
    };
    await writeFile(path.join(evidenceDir, 'phase11d-perf.json'), JSON.stringify(evidence, null, 2));
    console.log(JSON.stringify({ firstScreen: { apiReadyMs, titleReadyMs, wallTimeToPlayingMs, firstFrameMs: bootProfile.firstFrameMs }, cacheHitRate, pipelineStats, regionLoads, roundTrips, switchTiming, consoleErrors, pageErrors, phaseSummary: Object.fromEntries(Object.entries(phases).map(([k, v]) => [k, { fps: v.summary.fps, p50: v.summary.frameMsP50, p95: v.summary.frameMsP95, p99: v.summary.frameMsP99, over16: v.summary.framesOver16_67, calls: v.summary.drawCalls, tris: v.summary.triangles, g: v.render.geometries, t: v.render.textures, heap: v.heap?.usedJSHeapMB ?? null, weather: v.weather?.kind ?? null, tier: v.quality.profile }])) }, null, 2));
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });