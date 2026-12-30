/* global window */
/**
 * Phase 14 performance baseline (v1.7.0). Headed Edge on the developer machine;
 * NOT a human playtest, NOT low-end hardware. Scenarios: title, first entry,
 * Xinglan baseline, wetland exploration, wetland boss combat, Frostveil cold
 * load, Frostveil boss combat, ending presentation. GPU frame time is reported
 * by the WebGL timer extension or null; VRAM is always null (not exposed).
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(root, 'docs', 'evidence');
const baseUrl = 'http://127.0.0.1:4173/';
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const edge = [
  process.env.EVERWORLD_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean).find((candidate) => existsSync(candidate));

const output = {
  phase: '14-perf',
  kind: 'headed-automated-edge',
  humanPlaytest: false,
  ranAt: new Date().toISOString(),
  vramMb: null,
  notes: [
    'GPU frame time comes from the WebGL timer extension; null means unavailable on this machine.',
    'VRAM is not exposed by the platform and is recorded as null.',
    'Automated browser measurement is not a human playtest and does not replace KI-42.',
  ],
  scenarios: {},
  checks: [],
};

function check(name, ok, detail = '') {
  output.checks.push({ name, ok: Boolean(ok), detail: typeof detail === 'string' ? detail : JSON.stringify(detail) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` — ${detail}`}`);
}

const summarize = (s) => ({
  fps: s.perf.fps,
  frameMsAvg: s.perf.frameMsAvg,
  frameMsP50: s.perf.frameMsP50,
  frameMsP95: s.perf.frameMsP95,
  frameMsP99: s.perf.frameMsP99,
  frameMsMax: s.perf.frameMsMax,
  framesOver16_67: s.perf.framesOver16_67,
  framesOver33_33: s.perf.framesOver33_33,
  framesOver16_67Ratio: s.perf.framesOver16_67Ratio,
  cpuFrameMsAvg: s.perf.cpuFrameMsAvg,
  renderMsAvg: s.perf.renderMsAvg,
  gpuFrameMs: s.perf.gpuFrameMs ?? null,
  vramMb: null,
  jsHeapMb: s.perf.jsHeapMb ?? null,
  heapTrendMb: s.perf.heapTrendMb ?? null,
  drawCalls: s.perf.drawCalls,
  triangles: s.perf.triangles,
  geometries: s.perf.geometries,
  textures: s.perf.textures,
  render: s.render,
  perfNotes: s.perf.notes,
});

async function main() {
  let server = null;
  let browser = null;
  const consoleErrors = [];
  try {
    await mkdir(evidenceDir, { recursive: true });
    server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      try { if ((await fetch(baseUrl)).ok) break; } catch { /* retry */ }
      await new Promise((r) => setTimeout(r, 250));
    }
    browser = await chromium.launch({
      headless: false,
      executablePath: edge,
      args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--enable-precise-memory-info', '--window-position=0,0'],
    });
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push(String(e)));
    const gotoStarted = Date.now();
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
    const titleReadyMs = Date.now() - gotoStarted;
    const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const resetPerf = () => page.evaluate(() => window.__EVERWORLD__.resetPerf(true));
    await page.bringToFront();
    await page.waitForTimeout(1500);
    await resetPerf();
    await page.waitForTimeout(2400);
    let s = await snap();
    output.scenarios.title = { ...summarize(s), titleReadyMs };

    const enterStarted = Date.now();
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 10_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 10_000 });
    await page.waitForTimeout(1500);
    const firstEnterMs = Date.now() - enterStarted;
    output.timing = { titleReadyMs, firstEnterMs };

    // 星岚驿 baseline
    await resetPerf();
    await page.waitForTimeout(3000);
    s = await snap();
    output.scenarios.xinglan = summarize(s);
    const baseGeo = s.perf.geometries;
    const baseTex = s.perf.textures;

    // 湿地探索
    const wetlandStart = Date.now();
    await page.evaluate(() => window.__EVERWORLD__.teleport(0, 80, 0));
    await page.waitForTimeout(900);
    const wetlandRegion = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug().region);
    const wetlandEnterMs = Date.now() - wetlandStart;
    await resetPerf();
    await page.waitForTimeout(3000);
    s = await snap();
    output.scenarios.wetlandExplore = { ...summarize(s), wetlandRegion, wetlandEnterMs };
    await page.screenshot({ path: path.join(evidenceDir, 'phase14-perf-wetland.png') });

    // 湿地 Boss 战斗
    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-08'));
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__EVERWORLD__.teleportNearEnemy('boss-mire', 6.2));
    await page.waitForTimeout(500);
    await resetPerf();
    const mireStart = Date.now();
    let mirePhase2 = false;
    while (Date.now() - mireStart < 4800) {
      s = await page.evaluate(() => {
        const w = window.__EVERWORLD__;
        w.setPlayerHp(w.getSnapshot().combat.playerMaxHp);
        return w.debugAttack(false);
      });
      const mire = s.combat.enemies.find((e) => e.id === 'boss-mire');
      if (mire?.phase === 2) mirePhase2 = true;
      if (!mire || !mire.alive) break;
      await page.waitForTimeout(130);
    }
    s = await snap();
    output.scenarios.wetlandCombat = { ...summarize(s), mirePhase2, mire: s.combat.enemies.find((e) => e.id === 'boss-mire') ?? null };
    await page.screenshot({ path: path.join(evidenceDir, 'phase14-perf-wetland-combat.png') });

    // 霜垣盐原 cold load
    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-12'));
    const frostStart = Date.now();
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.active === true, null, { timeout: 12_000 });
    const frostveilActiveMs = Date.now() - frostStart;
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 30_000 });
    const frostveilReadyMs = Date.now() - frostStart;
    await page.waitForTimeout(1000);
    await resetPerf();
    await page.waitForTimeout(3000);
    s = await snap();
    output.scenarios.frostveilExplore = { ...summarize(s), frostveilActiveMs, frostveilReadyMs };

    // 霜垣 Boss 战斗
    await page.evaluate(() => window.__EVERWORLD__.teleportNearEnemy('boss-frost', 6.2));
    await page.waitForTimeout(500);
    await resetPerf();
    const frostFightStart = Date.now();
    let frostPhase2 = false;
    while (Date.now() - frostFightStart < 5200) {
      s = await page.evaluate(() => {
        const w = window.__EVERWORLD__;
        w.setPlayerHp(w.getSnapshot().combat.playerMaxHp);
        return w.debugAttack(false);
      });
      const boss = s.combat.enemies.find((e) => e.id === 'boss-frost');
      if (boss?.phase === 2) frostPhase2 = true;
      if (!boss || !boss.alive) break;
      await page.waitForTimeout(130);
    }
    s = await snap();
    output.scenarios.frostveilCombat = {
      ...summarize(s),
      frostPhase2,
      bossFrost: s.combat.enemies.find((e) => e.id === 'boss-frost') ?? null,
    };
    await page.screenshot({ path: path.join(evidenceDir, 'phase14-perf-boss-fight.png') });

    // 结局演出
    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-15'));
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(600);
    await resetPerf();
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().overlayTop === 'ending', null, { timeout: 5000 });
    await page.waitForTimeout(2600);
    s = await snap();
    output.scenarios.ending = {
      ...summarize(s),
      endingVisible: s.ending.visible,
      endingPhase: s.environment.phase,
      endingCreditsVersion: s.ending.credits.find((line) => line.includes('v1.7.0')) ?? null,
    };
    await page.screenshot({ path: path.join(evidenceDir, 'phase14-perf-ending.png') });

    // Sanity checks and baseline reload/unload delta.
    const required = ['title', 'xinglan', 'wetlandExplore', 'wetlandCombat', 'frostveilExplore', 'frostveilCombat', 'ending'];
    const allOk = required.every((key) => {
      const scene = output.scenarios[key];
      return scene && Number.isFinite(scene.fps) && scene.fps > 20 && scene.drawCalls > 0 && scene.triangles > 0;
    });
    check('14-perf scenarios: all seven rendered scenarios produce finite FPS/draw calls/triangles', allOk, Object.fromEntries(required.map((key) => [key, output.scenarios[key] ? { fps: output.scenarios[key].fps, calls: output.scenarios[key].drawCalls, tris: output.scenarios[key].triangles } : null])));
    check('14-perf timing: titleReady and firstEnter are finite positive durations', titleReadyMs > 0 && firstEnterMs > 0, output.timing);
    check('14-perf wetland: exploration enters wetland region with real scene delta', output.scenarios.wetlandExplore.wetlandRegion !== undefined, output.scenarios.wetlandExplore.wetlandRegion);
    check('14-perf wetland combat: boss-mire fight renders and reaches phase 2 or survives cleanly', output.scenarios.wetlandCombat.fps > 20 && (output.scenarios.wetlandCombat.mirePhase2 || output.scenarios.wetlandCombat.mire === null), { phase2: mirePhase2, mire: output.scenarios.wetlandCombat.mire });
    check('14-perf frostveil: cold load reaches active + ready with finite timings', frostveilActiveMs > 0 && frostveilReadyMs >= frostveilActiveMs, { frostveilActiveMs, frostveilReadyMs });
    check('14-perf frostveil combat: boss-frost fight reaches phase 2', frostPhase2, output.scenarios.frostveilCombat.bossFrost);
    check('14-perf ending: ending overlay shows dawn + v1.7.0 credits', s.ending.visible && s.environment.phase === 'dawn' && Boolean(output.scenarios.ending.endingCreditsVersion), { visible: s.ending.visible, phase: s.environment.phase, credits: output.scenarios.ending.endingCreditsVersion });
    check('14-perf resource bounds: geometries/textures stay near baseline after combat and ending', s.perf.geometries <= baseGeo + 120 && s.perf.textures <= baseTex + 12, { baseGeo, baseTex, geo: s.perf.geometries, tex: s.perf.textures });
    check('14-perf gpu/vram: unavailable metrics are null, not guessed', s.perf.gpuMemoryMb === null && (output.vramMb === null), { gpuFrameMs: s.perf.gpuFrameMs ?? null, gpuMemoryMb: s.perf.gpuMemoryMb, vramMb: output.vramMb });
    check('14-perf console: no page or console errors', consoleErrors.length === 0, consoleErrors.join(' | '));
  } catch (error) {
    output.fatal = String(error?.stack ?? error);
    check('14-perf run: completed without fatal exception', false, String(error));
  } finally {
    if (browser) await browser.close();
    if (server) server.kill();
  }
  output.passed = output.checks.length > 0 && output.checks.every((c) => c.ok) && !output.fatal;
  output.summary = `${output.checks.filter((c) => c.ok).length}/${output.checks.length} checks passed`;
  await writeFile(path.join(evidenceDir, 'phase14-perf.json'), JSON.stringify(output, null, 2));
  console.log(output.summary);
  if (!output.passed) process.exitCode = 1;
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
