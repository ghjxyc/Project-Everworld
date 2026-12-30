/* global window */
/**
 * Phase 13 performance evidence (v1.6.0).
 * Headed Edge on the developer machine; NOT a human playtest, NOT low-end hardware.
 * Measures: baseline, all 3 bosses + 3 elites present simultaneously (QA stress
 * fixture, normal progression spawns only the active task's encounter), combat FX
 * sampling, post-unload resource return, Frostveil cold-load time, and heap trend.
 * GPU frame time is whatever WebGL timer extension reports (null when unavailable);
 * VRAM is not exposed by the platform and is recorded as null.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { fightEnemy } from './phase13-common.mjs';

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
  phase: '13-perf',
  kind: 'headed-automated-edge',
  humanPlaytest: false,
  ranAt: new Date().toISOString(),
  vramMb: null,
  notes: [
    'GPU frame time comes from the WebGL timer extension; null means unavailable.',
    'Simultaneous 3 bosses + 3 elites uses the QA stress fixture; normal mainline state spawns only the active task encounter.',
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
  frameMsP95: s.perf.frameMsP95,
  cpuFrameMsAvg: s.perf.cpuFrameMsAvg,
  renderMsAvg: s.perf.renderMsAvg,
  gpuFrameMs: s.perf.gpuFrameMs ?? null,
  vramMb: null,
  jsHeapMb: s.perf.jsHeapMb,
  heapTrendMb: s.perf.heapTrendMb ?? null,
  drawCalls: s.render.calls,
  triangles: s.render.triangles,
  geometries: s.render.geometries,
  textures: s.render.textures,
  gpu: s.render.gpu,
  webglVersion: s.render.webglVersion,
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
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 10_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 10_000 });
    await page.bringToFront();
    await page.waitForTimeout(3000);
    const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const resetPerf = () => page.evaluate(() => window.__EVERWORLD__.resetPerf(true));

    await resetPerf();
    await page.waitForTimeout(3200);
    let s = await snap();
    output.scenarios.baseline = summarize(s);
    const baseGeo = s.render.geometries;
    const baseTex = s.render.textures;

    // All 3 bosses + 3 elites simultaneous stress.
    await page.evaluate(() => window.__EVERWORLD__.debugMainlineStressSpawn());
    await page.waitForTimeout(1200);
    await resetPerf();
    await page.waitForTimeout(3200);
    s = await snap();
    const mainlineEnemies = s.combat.enemies.filter((e) => e.group === 'mainline');
    output.scenarios.stressSix = {
      ...summarize(s),
      mainlineEnemies: mainlineEnemies.map((e) => ({ id: e.id, role: e.role, hp: e.hp, maxHp: e.maxHp })),
    };
    check('13-perf stress: 3 bosses and 3 elites exist simultaneously', mainlineEnemies.filter((e) => e.role === 'boss').length === 3 && mainlineEnemies.filter((e) => e.role === 'elite').length === 3, mainlineEnemies.map((e) => e.id));

    // Combat FX sampling: stand at the gate, boss-gate attacks, player attacks back (HP topped up).
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(800);
    await resetPerf();
    const fxStart = Date.now();
    let phase2Seen = false;
    while (Date.now() - fxStart < 5200) {
      const r = await page.evaluate(() => {
        const w = window.__EVERWORLD__;
        const v = w.getSnapshot();
        w.setPlayerHp(v.combat.playerMaxHp);
        w.debugAttack(false);
        return v;
      });
      if (r.combat.enemies.find((e) => e.id === 'boss-gate')?.phase === 2) phase2Seen = true;
      await page.waitForTimeout(220);
    }
    s = await snap();
    output.scenarios.combatFx = { ...summarize(s), phase2Seen, gate: s.combat.enemies.find((e) => e.id === 'boss-gate') ?? null };
    await page.screenshot({ path: path.join(evidenceDir, 'phase13-perf-combat.png') });

    // Unload all mainline resources via a clean active-task state without spawns.
    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-04'));
    await page.waitForTimeout(3500);
    await resetPerf();
    await page.waitForTimeout(2600);
    s = await snap();
    output.scenarios.afterUnload = { ...summarize(s), remainingMainline: s.combat.enemies.filter((e) => e.group === 'mainline').length };
    const after = output.scenarios.afterUnload;
    check('13-perf unload: all mainline enemies removed after state change', after.remainingMainline === 0, after.remainingMainline);
    check('13-perf unload: geometries/textures do not grow unbounded after fight', s.render.geometries <= baseGeo + 45 && s.render.textures <= baseTex + 8, { baseGeo, baseTex, geo: s.render.geometries, tex: s.render.textures, note: 'residual delta recorded for KI-41 observation' });

    // Frostveil cold load timing (KI-46 observation).
    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-12'));
    const loadStart = Date.now();
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.active === true, null, { timeout: 12_000 });
    const activeMs = Date.now() - loadStart;
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 30_000 });
    const readyMs = Date.now() - loadStart;
    await page.waitForTimeout(1200);
    await resetPerf();
    await page.waitForTimeout(3200);
    s = await snap();
    output.scenarios.frostveilCold = { ...summarize(s), frostveilActiveMs: activeMs, frostveilReadyMs: readyMs, bossFrost: s.combat.enemies.find((e) => e.id === 'boss-frost') ?? null };

    // Defeat boss-frost, then return to Xinglan to check boss unload.
    const frostFight = await fightEnemy(page, 'boss-frost', { timeoutMs: 60_000, observeBeforeMs: 1500 });
    output.scenarios.frostveilBossFight = { ok: frostFight.ok, observed: frostFight.observed };
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(2600);
    s = await snap();
    output.scenarios.backToXinglan = { ...summarize(s), frostveilActive: s.frostveil.active, mainline: s.combat.enemies.filter((e) => e.group === 'mainline').map((e) => e.id) };
    check('13-perf region: boss-frost unloaded after defeat and leaving Frostveil', output.scenarios.backToXinglan.mainline.length === 0 && s.frostveil.active === false && frostFight.ok, output.scenarios.backToXinglan);
    check('13-perf console: no page or console errors', consoleErrors.length === 0, consoleErrors.join(' | '));
    output.heapTrend = s.perf.heapTrendMb ?? null;
  } catch (error) {
    output.fatal = String(error?.stack ?? error);
    check('13-perf run: completed without fatal exception', false, String(error));
  } finally {
    if (browser) await browser.close();
    if (server) server.kill();
  }
  output.passed = output.checks.length > 0 && output.checks.every((c) => c.ok) && !output.fatal;
  output.summary = `${output.checks.filter((c) => c.ok).length}/${output.checks.length} checks passed`;
  await writeFile(path.join(evidenceDir, 'phase13-perf.json'), JSON.stringify(output, null, 2));
  console.log(output.summary);
  if (!output.passed) process.exitCode = 1;
}

main().catch((error) => { console.error(error); process.exitCode = 1; });