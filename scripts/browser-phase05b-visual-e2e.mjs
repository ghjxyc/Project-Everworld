/* global window */
/**
 * Phase 05-B browser E2E: original GLB assets in the real game.
 *
 * Verifies:
 *  - traveler-rigged.glb loads after first frame and drives idle/walk/run/jump/
 *    attack/heavy/dodge/hurt/dead/gather clips through the CharacterSkin contract;
 *  - procedural fallback still works via setCharacterAssetMode('procedural') and
 *    when every GLB request is aborted (route abort) the game stays playable;
 *  - wetland reed GLB replaces the 680-instance InstancedMesh and stone lantern
 *    GLB is instanced (3 InstancedMeshes for 5 lanterns);
 *  - screenshots in 星岚驿 + 沉星渡湿地 at day/dusk/combat/gather for visual review;
 *  - records renderer breakdown/perf snapshots per visual scenario.
 *
 * Usage: node scripts/browser-phase05b-visual-e2e.mjs
 * Requires a fresh `npm run build`; serves `vite preview` on port 4173.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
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

function findBrowserExecutable() {
  return browserCandidates.find((candidate) => existsSync(candidate));
}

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

const checks = [];
function check(name, passed, detail) {
  const entry = { name, passed: Boolean(passed) };
  if (detail !== undefined) entry.detail = detail;
  checks.push(entry);
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ''}`);
}

const round2 = (v) => Math.round(v * 100) / 100;

async function waitAssetsResolved(page) {
  await page.waitForFunction(() => {
    const api = window.__EVERWORLD__;
    if (!api || typeof api.getAssetState !== 'function') return false;
    const a = api.getAssetState();
    const c = a.character?.status;
    const r = a.environment?.reedStatus;
    const l = a.environment?.lanternStatus;
    const settled = (s) => s === 'loaded' || s === 'glb' || s === 'fallback';
    return settled(c) && settled(r) && settled(l);
  }, null, { timeout: 25_000 });
}

async function main() {
  const server = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let serverLog = '';
  server.stdout.on('data', (chunk) => { serverLog += chunk.toString(); });
  server.stderr.on('data', (chunk) => { serverLog += chunk.toString(); });

  let browser = null;
  let fatal = null;
  const consoleErrors = [];
  const pageErrors = [];
  const shots = [];
  const perfScenarios = {};
  const startedAt = new Date().toISOString();

  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    const executablePath = findBrowserExecutable();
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
      ],
    });
    const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => pageErrors.push(`PAGEERROR: ${error.message}`));

    const api = (fn, ...args) => page.evaluate(({ fn, args: a }) => window.__EVERWORLD__[fn](...a), { fn, args });
    const assetState = () => page.evaluate(() => window.__EVERWORLD__.getAssetState());
    const waitMode = (mode, timeout = 20_000) =>
      page.waitForFunction((expected) => window.__EVERWORLD__?.getSnapshot().mode === expected, mode, { timeout });
    const shot = async (name) => {
      shots.push(name);
      await page.screenshot({ path: path.join(evidenceDir, name), fullPage: false });
    };
    const measureScenario = async (name, ms = 1400) => {
      await api('resetPerf', false);
      await page.waitForTimeout(ms);
      const summary = await page.evaluate(() => window.__EVERWORLD__.getPerf());
      const breakdown = await page.evaluate(() => window.__EVERWORLD__.getRenderBreakdown());
      const state = await assetState();
      perfScenarios[name] = {
        fps: summary.fps,
        frameMsAvg: round2(summary.frameMsAvg),
        frameMsP95: round2(summary.frameMsP95),
        drawCalls: summary.drawCalls,
        triangles: summary.triangles,
        jsHeapMb: summary.jsHeapMb,
        breakdown,
        activeClip: state.character.activeClip,
      };
      return perfScenarios[name];
    };

    // ================= Page 1: GLB assets active =================
    await page.goto(baseUrl, { waitUntil: 'load', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 40_000 });
    await waitMode('title');
    await page.waitForFunction(() => window.__EVERWORLD__.getBootProfile().firstFrameMs !== null, null, { timeout: 20_000 });
    await waitAssetsResolved(page);
    await page.waitForTimeout(350);

    const boot = await page.evaluate(() => window.__EVERWORLD__.getBootProfile());
    const initialAssets = await assetState();
    const glbResources = await page.evaluate(() => performance.getEntriesByType('resource')
      .filter((entry) => entry.name.includes('.glb'))
      .map((entry) => ({
        name: entry.name.split('/').pop(),
        durationMs: Math.round(entry.duration * 10) / 10,
        transferSize: entry.transferSize,
        encodedBodySize: entry.encodedBodySize,
      })));

    console.log('BOOT_05B', JSON.stringify({
      titleShownMs: round2(boot.titleShownMs),
      firstFrameMs: round2(boot.firstFrameMs),
      firstRenderMs: round2(boot.firstRenderMs),
    }));
    console.log('ASSET_STATE_INITIAL', JSON.stringify(initialAssets));
    console.log('GLB_RESOURCES', JSON.stringify(glbResources));

    check('title is shown before GLB loading completes (deferred asset load)',
      boot.titleShownMs !== null && boot.firstFrameMs !== null && boot.firstFrameMs >= boot.titleShownMs,
      { titleShownMs: round2(boot.titleShownMs), firstFrameMs: round2(boot.firstFrameMs) });
    check('traveler GLB loaded and attached as external skin',
      initialAssets.character.status === 'loaded' && initialAssets.character.mode === 'external',
      { status: initialAssets.character.status, mode: initialAssets.character.mode, loadMs: initialAssets.character.loadMs, error: initialAssets.character.error });
    check('traveler GLB exposes 14 clips with no missing clips',
      initialAssets.character.clips.length === 14 && initialAssets.character.missingClips.length === 0,
      { clips: initialAssets.character.clips, missing: initialAssets.character.missingClips });
    check('traveler GLB mesh stats match manifest (2960 tris, >0 meshes)',
      initialAssets.character.triangles === 2960 && initialAssets.character.meshes > 0,
      { triangles: initialAssets.character.triangles, meshes: initialAssets.character.meshes });
    check('reed GLB replaced procedural instanced reeds (98 tris/clump)',
      initialAssets.environment.reedStatus === 'glb' && initialAssets.environment.reedSource === 'glb' && initialAssets.environment.reedTrianglesPerClump === 98,
      { reedStatus: initialAssets.environment.reedStatus, reedSource: initialAssets.environment.reedSource, tris: initialAssets.environment.reedTrianglesPerClump });
    check('stone lantern GLB loaded and instanced (5 lanterns → 3 InstancedMeshes)',
      initialAssets.environment.lanternStatus === 'glb' && initialAssets.environment.lanternCount === 5 && initialAssets.environment.lanternInstancedMeshes === 3,
      { status: initialAssets.environment.lanternStatus, count: initialAssets.environment.lanternCount, meshes: initialAssets.environment.lanternInstancedMeshes, loadMs: initialAssets.environment.loadMs });
    check('environment asset status glb with no errors',
      initialAssets.environment.status === 'glb' && initialAssets.environment.error === null,
      { status: initialAssets.environment.status, error: initialAssets.environment.error, loadMs: initialAssets.environment.loadMs });
    check('all three GLB files fetched over HTTP',
      glbResources.length === 3 && glbResources.every((r) => r.transferSize > 0),
      glbResources);

    // Start the game.
    await page.click('#btn-start');
    await waitMode('intro');
    await page.click('#btn-intro-skip');
    await waitMode('playing');
    await page.waitForTimeout(650);
    await api('setPlayerHp', 999);
    await api('setTimeScale', 0.0001);
    await api('setWorldTime', 1, 600); // 10:00 day
    await api('teleport', 0, 30, 0);
    await page.waitForTimeout(700);

    // ---- Idle / day / star post ----
    let state = await assetState();
    check('idle state plays Idle clip on external skin', state.character.activeClip === 'idle', state.character.activeClip);
    perfScenarios.starPostDayIdle = await measureScenario('starPostDayIdle');
    await shot('phase05b-starla-day-idle.png');
    console.log('PERF starPostDayIdle', JSON.stringify(perfScenarios.starPostDayIdle));

    // ---- Movement: walk / run / jump ----
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => window.__EVERWORLD__.getAssetState().character.activeClip === 'walk', null, { timeout: 2000 }).catch(() => {});
    state = await assetState();
    const walkClip = state.character.activeClip;
    await page.keyboard.down('ShiftLeft');
    await page.waitForFunction(() => window.__EVERWORLD__.getAssetState().character.activeClip === 'run', null, { timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(260);
    state = await assetState();
    const runClip = state.character.activeClip;
    await shot('phase05b-starla-day-run.png');
    await page.keyboard.up('ShiftLeft');
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(260);
    check('walking selects Walk clip', walkClip === 'walk', walkClip);
    check('sprinting selects Run clip', runClip === 'run', runClip);

    await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__EVERWORLD__.getAssetState().character.activeClip === 'jump', null, { timeout: 2000 }).catch(() => {});
    state = await assetState();
    const jumpClip = state.character.activeClip;
    await page.waitForTimeout(850);
    check('jumping selects Jump clip', jumpClip === 'jump', jumpClip);

    // ---- Combat clips ----
    await page.keyboard.press('KeyJ');
    await page.waitForFunction(() => /^attack[123]$/.test(window.__EVERWORLD__.getAssetState().character.activeClip), null, { timeout: 2000 }).catch(() => {});
    state = await assetState();
    const attackClip1 = state.character.activeClip;
    await shot('phase05b-starla-day-attack.png');
    await page.waitForTimeout(750);
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(180);
    await page.keyboard.press('KeyJ');
    await page.waitForFunction(() => /^attack[123]$/.test(window.__EVERWORLD__.getAssetState().character.activeClip), null, { timeout: 1500 }).catch(() => {});
    state = await assetState();
    const attackClipCombo = state.character.activeClip;
    await page.waitForTimeout(800);
    check('light attack selects attack clip', /^attack[123]$/.test(attackClip1), attackClip1);
    check('attack combo advances to another attack clip', /^attack[123]$/.test(attackClipCombo), attackClipCombo);

    await page.keyboard.press('KeyK');
    await page.waitForFunction(() => window.__EVERWORLD__.getAssetState().character.activeClip === 'heavy', null, { timeout: 2000 }).catch(() => {});
    state = await assetState();
    const heavyClip = state.character.activeClip;
    await page.waitForTimeout(950);
    check('heavy attack selects Heavy clip', heavyClip === 'heavy', heavyClip);

    await page.keyboard.press('KeyF');
    await page.waitForFunction(() => window.__EVERWORLD__.getAssetState().character.activeClip === 'dodge', null, { timeout: 2000 }).catch(() => {});
    state = await assetState();
    const dodgeClip = state.character.activeClip;
    await page.waitForTimeout(800);
    check('dodge roll selects Dodge clip', dodgeClip === 'dodge', dodgeClip);

    // ---- Hurt (real enemy hit) + Dead ----
    await api('teleportNearEnemy', 'mire-1', 2.2);
    await api('setPlayerHp', 999);
    await page.waitForFunction(() => window.__EVERWORLD__.getAssetState().character.activeClip === 'hurt', null, { timeout: 9000 }).catch(() => {});
    state = await assetState();
    const hurtClip = state.character.activeClip;
    check('taking enemy damage selects Hurt clip', hurtClip === 'hurt', hurtClip);
    await page.waitForTimeout(600);
    await api('setPlayerHp', 999);
    await api('teleport', 0, 30, 0);
    await page.waitForTimeout(500);

    await api('setPlayerHp', 40);
    await api('damagePlayer', 999);
    await page.waitForFunction(() => window.__EVERWORLD__.getAssetState().character.activeClip === 'dead', null, { timeout: 2000 }).catch(() => {});
    state = await assetState();
    const deadClip = state.character.activeClip;
    await page.waitForTimeout(250);
    await shot('phase05b-traveler-dead.png');
    await api('setPlayerHp', 999);
    await page.waitForTimeout(600);
    state = await assetState();
    check('lethal damage selects Dead clip', deadClip === 'dead', deadClip);
    check('player revives cleanly after Dead clip', state.character.activeClip !== 'dead', state.character.activeClip);

    // ---- Gather ----
    await api('teleportToNode', 'herb-1');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().interaction?.id === 'herb-1' && window.__EVERWORLD__.getSnapshot().interaction?.allowed === true, null, { timeout: 6000 });
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getAssetState().character.activeClip === 'gather', null, { timeout: 1800 }).catch(() => {});
    state = await assetState();
    const gatherClip = state.character.activeClip;
    await shot('phase05b-starla-gather.png');
    await page.waitForTimeout(2200);
    check('gathering selects Gather clip', gatherClip === 'gather', gatherClip);

    // ---- Dusk in star post ----
    await api('setWorldTime', 1, 1140); // 19:00 night/dusk
    await api('teleport', 0, 30, 0);
    await page.waitForTimeout(900);
    await measureScenario('starPostDuskIdle', 1200);
    await shot('phase05b-starla-dusk-idle.png');

    // ---- Wetland: boardwalk + reeds (day) ----
    await api('setWorldTime', 1, 600);
    await api('teleport', 12.2, 91, -2.066);
    await page.waitForTimeout(1100);
    const wetlandDayPerf = await measureScenario('wetlandDayBoardwalk', 1400);
    await shot('phase05b-wetland-day-boardwalk.png');
    const lod = await api('getLodStates');
    check('wetland reeds active near boardwalk with GLB clump + shadow hysteresis',
      lod.nature.reedSource === 'glb' && lod.nature.reedTrianglesPerClump === 98 && lod.nature.wetlandReedInstances === 680,
      { reedSource: lod.nature.reedSource, tris: lod.nature.reedTrianglesPerClump, instances: lod.nature.wetlandReedInstances, castShadow: lod.nature.wetlandReedsCastShadow });
    console.log('PERF wetlandDayBoardwalk', JSON.stringify(wetlandDayPerf));

    // ---- Wetland: ferry pier stone lanterns ----
    await api('teleport', -18.6, 88.2, 1.03);
    await page.waitForTimeout(900);
    await shot('phase05b-wetland-ferry-lanterns.png');

    // ---- Wetland: tower approach lantern (same approach path as Phase 04-C perf) ----
    await api('teleport', 34, 104.2, Math.PI);
    await page.waitForTimeout(350);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1000);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(450);
    await shot('phase05b-wetland-tower-lantern.png');

    // ---- Wetland: dusk ----
    await api('setWorldTime', 1, 1150);
    await api('teleport', 12.2, 91, -2.066);
    await page.waitForTimeout(1100);
    await shot('phase05b-wetland-dusk-ferry.png');

    // ---- Wetland combat at day ----
    await api('setWorldTime', 1, 600);
    await api('resetEnemies');
    await api('teleportNearEnemy', 'mire-1', 3);
    await api('setPlayerHp', 999);
    await page.waitForTimeout(650);
    await api('resetPerf', false);
    await page.waitForTimeout(350);
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(260);
    await shot('phase05b-wetland-combat.png');
    await page.waitForTimeout(800);
    const combatSummary = await page.evaluate(() => window.__EVERWORLD__.getPerf());
    const combatBreakdown = await page.evaluate(() => window.__EVERWORLD__.getRenderBreakdown());
    perfScenarios.wetlandCombat = {
      fps: combatSummary.fps,
      frameMsAvg: round2(combatSummary.frameMsAvg),
      frameMsP95: round2(combatSummary.frameMsP95),
      drawCalls: combatSummary.drawCalls,
      triangles: combatSummary.triangles,
      breakdown: combatBreakdown,
      activeClip: (await assetState()).character.activeClip,
    };
    console.log('PERF wetlandCombat', JSON.stringify(perfScenarios.wetlandCombat));

    // ---- Procedural vs external comparison (same view, same time) ----
    await api('setWorldTime', 1, 600);
    await api('teleport', 0, 30, 0);
    await page.waitForTimeout(700);
    await shot('phase05b-compare-external.png');
    const externalMode = await api('setCharacterAssetMode', 'procedural');
    await page.waitForTimeout(450);
    const proceduralAssets = await assetState();
    check('setCharacterAssetMode(procedural) restores procedural traveler', externalMode.character.mode === 'procedural' && proceduralAssets.character.mode === 'procedural', { mode: proceduralAssets.character.mode, status: proceduralAssets.character.status });
    await shot('phase05b-compare-procedural.png');
    const restoredMode = await api('setCharacterAssetMode', 'auto');
    await page.waitForTimeout(450);
    check('setCharacterAssetMode(auto) re-attaches external skin', restoredMode.character.mode === 'external', restoredMode.character.mode);
    await shot('phase05b-compare-external-restored.png');
    const md5 = (buffer) => createHash('md5').update(buffer).digest('hex');
    const md5External = md5(await readFile(path.join(evidenceDir, 'phase05b-compare-external.png')));
    const md5Procedural = md5(await readFile(path.join(evidenceDir, 'phase05b-compare-procedural.png')));
    check('procedural and external traveler screenshots differ (real visual switch)', md5External !== md5Procedural, { md5External, md5Procedural });

    const finalAssets = await assetState();
    check('external traveler GLB has no fallback warnings in main run', finalAssets.character.status === 'loaded' && finalAssets.environment.status === 'glb' && finalAssets.character.error === null && finalAssets.environment.error === null, { character: finalAssets.character.status, env: finalAssets.environment.status });
    check('no console errors during main Phase 05-B run', consoleErrors.length === 0, consoleErrors.slice(0, 5));
    check('no page errors during main Phase 05-B run', pageErrors.length === 0, pageErrors.slice(0, 5));

    // ================= Page 2: full GLB failure fallback =================
    const fallbackErrors = [];
    let fallbackAssets;
    let fallbackPlayable = false;
    let fallbackYawMoved = 0;
    const fallbackContext = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    const fallbackPage = await fallbackContext.newPage();
    const fallbackConsoleErrors = [];
    fallbackPage.on('console', (message) => { if (message.type() === 'error') fallbackConsoleErrors.push(message.text()); });
    fallbackPage.on('pageerror', (error) => fallbackErrors.push(error.message));
    await fallbackPage.route('**/*.glb', (route) => route.abort());
    await fallbackPage.goto(baseUrl, { waitUntil: 'load', timeout: 60_000 });
    await fallbackPage.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 40_000 });
    await fallbackPage.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'title', null, { timeout: 20_000 });
    await waitAssetsResolved(fallbackPage);
    await fallbackPage.waitForTimeout(300);
    fallbackAssets = await fallbackPage.evaluate(() => window.__EVERWORLD__.getAssetState());
    await fallbackPage.bringToFront();
    await fallbackPage.screenshot({ path: path.join(evidenceDir, 'phase05b-fallback-title.png') });
    await fallbackPage.click('#btn-start');
    // A cached save from the main run can jump straight into 'playing' instead of 'intro'.
    await fallbackPage.waitForFunction(() => {
      const mode = window.__EVERWORLD__?.getSnapshot().mode;
      return mode === 'intro' || mode === 'playing';
    }, null, { timeout: 15_000 });
    if ((await fallbackPage.evaluate(() => window.__EVERWORLD__.getSnapshot().mode)) === 'intro') {
      await fallbackPage.click('#btn-intro-skip');
    }
    await fallbackPage.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    await fallbackPage.waitForTimeout(450);
    const beforeMove = await fallbackPage.evaluate(() => window.__EVERWORLD__.getSnapshot().player);
    await fallbackPage.keyboard.down('KeyW');
    await fallbackPage.waitForTimeout(500);
    await fallbackPage.keyboard.up('KeyW');
    await fallbackPage.keyboard.press('KeyJ');
    await fallbackPage.waitForTimeout(450);
    const afterMove = await fallbackPage.evaluate(() => window.__EVERWORLD__.getSnapshot().player);
    fallbackPlayable = (await fallbackPage.evaluate(() => window.__EVERWORLD__.getSnapshot().mode)) === 'playing';
    fallbackYawMoved = Math.hypot(afterMove.x - beforeMove.x, afterMove.z - beforeMove.z);
    await fallbackPage.screenshot({ path: path.join(evidenceDir, 'phase05b-fallback-playing.png') });

    check('fallback: traveler GLB failure keeps procedural traveler (status fallback)',
      fallbackAssets.character.status === 'fallback' && fallbackAssets.character.mode === 'procedural' && typeof fallbackAssets.character.error === 'string' && fallbackAssets.character.error.length > 0,
      { status: fallbackAssets.character.status, mode: fallbackAssets.character.mode, error: fallbackAssets.character.error });
    check('fallback: environment GLB failure keeps procedural reeds + fallback lanterns',
      fallbackAssets.environment.status === 'fallback' && fallbackAssets.environment.reedStatus === 'fallback' && fallbackAssets.environment.reedSource === 'procedural' && fallbackAssets.environment.lanternStatus === 'fallback' && fallbackAssets.environment.lanternCount === 5,
      { status: fallbackAssets.environment.status, reed: fallbackAssets.environment.reedStatus, reedSource: fallbackAssets.environment.reedSource, lantern: fallbackAssets.environment.lanternStatus, count: fallbackAssets.environment.lanternCount });
    check('fallback: game remains playable (moves + survives attack) with GLBs blocked',
      fallbackPlayable && fallbackYawMoved > 0.2 && fallbackErrors.length === 0,
      { playable: fallbackPlayable, movedMeters: round2(fallbackYawMoved), pageErrors: fallbackErrors });
    check('fallback: expected resource-abort console noise only (no crash errors)',
      fallbackConsoleErrors.every((text) => /Failed to load resource|net::ERR_FAILED/i.test(text)),
      fallbackConsoleErrors.slice(0, 6));

    await fallbackPage.close();
    await fallbackContext.close();
  } catch (error) {
    fatal = error instanceof Error ? error.stack ?? error.message : String(error);
    console.error('FATAL', fatal);
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }

  const passed = checks.filter((entry) => entry.passed).length;
  const failed = checks.filter((entry) => !entry.passed).map((entry) => entry.name);
  const result = {
    phase: '05-B',
    startedAt,
    finishedAt: new Date().toISOString(),
    passed,
    total: checks.length,
    failed,
    fatal,
    perfScenarios,
    shots,
    checks,
    serverLogTail: serverLog.slice(-500),
  };
  await writeFile(path.join(evidenceDir, 'phase05b-e2e.json'), JSON.stringify(result, null, 2));
  console.log(`\nPhase 05-B E2E: ${passed}/${checks.length} checks passed`);
  if (fatal || failed.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});