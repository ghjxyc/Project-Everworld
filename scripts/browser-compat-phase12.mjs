/* global window */
/**
 * Phase 12-B cross-browser compatibility probe (headless, real build via vite preview).
 * Usage: node scripts/browser-compat-phase12.mjs edge|chrome|firefox
 * Automated coverage only; real low-end / Safari / physical mobile are NOT represented here.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium, firefox } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(root, 'docs', 'evidence');
const baseUrl = 'http://127.0.0.1:4173/';
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const which = (process.argv[2] ?? 'edge').toLowerCase();
const checks = [];
const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail: String(detail) });
const snap = (page) => page.evaluate(() => window.__EVERWORLD__.getSnapshot());

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

function launchOptions() {
  if (which === 'edge') {
    const edge = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => existsSync(p));
    if (!edge) throw new Error('Edge executable not found');
    return { engine: chromium, options: { headless: true, executablePath: edge } };
  }
  if (which === 'chrome') {
    const chrome = chromium.executablePath();
    if (!existsSync(chrome)) throw new Error(`Chromium/Chrome executable not found: ${chrome}`);
    return { engine: chromium, options: { headless: true, executablePath: chrome } };
  }
  if (which === 'mobile') {
    const chrome = chromium.executablePath();
    if (!existsSync(chrome)) throw new Error(`Chromium executable not found: ${chrome}`);
    return { engine: chromium, options: { headless: true, executablePath: chrome } };
  }
  if (which === 'firefox') {
    const ff = firefox.executablePath();
    if (!existsSync(ff)) throw new Error(`Playwright Firefox executable not found: ${ff}`);
    return { engine: firefox, options: { headless: true, executablePath: ff } };
  }
  throw new Error(`Unknown browser: ${which}`);
}

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const errors = [];
  const output = {
    phase: '12-b',
    browser: which,
    kind: 'headless-automated',
    ranAt: new Date().toISOString(),
    humanPlaytest: false,
    realLowEndHardware: false,
  };
  let browser = null;
  try {
    await waitForServer(baseUrl);
    const { engine, options } = launchOptions();
    browser = await engine.launch({ ...options, args: which === 'firefox' ? [] : ['--disable-background-timer-throttling'] });
    output.browserVersion = browser.version();
    const context = which === 'mobile'
      ? await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
      : await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`pageerror: ${String(e)}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('requestfailed', (req) => errors.push(`requestfailed: ${req.url()} ${req.failure()?.errorText ?? ''}`));

    const t0 = Date.now();
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 35_000 });
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 35_000 });
    output.loadToTitleMs = Date.now() - t0;
    const titleSnap = await snap(page);
    const titleVisible = await page.locator('#title-screen').isVisible().catch(() => false);
    output.title = {
      mode: titleSnap.mode,
      webglVersion: titleSnap.render.webglVersion,
      gpu: titleSnap.render.gpu,
      calls: titleSnap.render.calls,
      triangles: titleSnap.render.triangles,
      geometries: titleSnap.render.geometries,
      textures: titleSnap.render.textures,
      titleVisible,
    };
    check('page loads and reaches title', titleSnap.mode === 'title' && titleVisible, JSON.stringify(output.title));
    check('WebGL2 context is active', /WebGL\s*2/i.test(String(titleSnap.render.webglVersion)), titleSnap.render.webglVersion);
    check('Three.js renders the title scene', titleSnap.render.calls > 0 && titleSnap.render.triangles > 0 && titleSnap.render.textures > 0, JSON.stringify({ calls: titleSnap.render.calls, tris: titleSnap.render.triangles, geo: titleSnap.render.geometries, tex: titleSnap.render.textures }));

    const device = await page.evaluate(() => window.__EVERWORLD__.getDeviceProfile());
    output.device = { tier: device.tier, recommended: device.recommended, activeProfile: device.activeProfile, webgl2: device.signals?.webgl2, unavailable: device.unavailable };
    check('device profile detects WebGL2 and selects a quality profile', device.signals?.webgl2 === true && ['high', 'standard', 'low'].includes(device.recommended), JSON.stringify(output.device));

    // Enter play via real UI.
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 10_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    await page.waitForTimeout(1600);
    const playSnap = await snap(page);
    check('start + skip intro enters playing with HUD', playSnap.mode === 'playing' && (await page.locator('#hud').isVisible()), playSnap.mode);

    // Wait for GLB assets (bounded; fallback is recorded transparently).
    await page.waitForFunction(() => {
      const a = window.__EVERWORLD__.getAssetState();
      return a.character.status !== 'idle' && a.character.status !== 'loading';
    }, null, { timeout: 12_000 }).catch(() => {});
    const assets = await page.evaluate(() => window.__EVERWORLD__.getAssetState());
    output.assets = {
      character: { status: assets.character.status, mode: assets.character.mode, clips: assets.character.clips, activeClip: assets.character.activeClip, triangles: assets.character.triangles, error: assets.character.error },
      keeper: { status: assets.npcs.keeper.status, mode: assets.npcs.keeper.mode, clips: assets.npcs.keeper.clips, activeClip: assets.npcs.keeper.activeClip, error: assets.npcs.keeper.error },
      artisan: { status: assets.npcs.artisan.status, mode: assets.npcs.artisan.mode, error: assets.npcs.artisan.error },
      environment: assets.environment,
      mireMarauder: { status: assets.enemies.mireMarauder.status, mode: assets.enemies.mireMarauder.mode, error: assets.enemies.mireMarauder.error },
    };
    const glbOk = assets.character.status === 'loaded' && assets.character.mode === 'external' && (assets.character.clips?.length ?? 0) > 0;
    check('GLB character loads with animation clips', glbOk, JSON.stringify(output.assets.character));
    check('environment / NPC GLB assets load without error', ['loaded', 'fallback'].includes(assets.npcs.keeper.status) && !assets.npcs.keeper.error && !assets.character.error, JSON.stringify({ keeper: assets.npcs.keeper.status, env: assets.environment?.status ?? assets.environment, charError: assets.character.error }));

    // Keyboard movement.
    const beforeMove = await snap(page);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(420);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(200);
    const afterMove = await snap(page);
    const moveDist = afterMove.stats.distanceTraveled - beforeMove.stats.distanceTraveled;
    output.movement = { moveDist, activeClip: (await page.evaluate(() => window.__EVERWORLD__.getAssetState())).character.activeClip };
    check('keyboard movement moves the player', moveDist > 0.3, String(moveDist));
    check('character animation switches while active', Boolean(output.movement.activeClip), JSON.stringify(output.movement));

    // UI overlays: inventory, quest log, journal, pause.
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(250);
    const invOpen = (await snap(page)).ui.inventoryOpen;
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(200);
    const invClosed = !(await snap(page)).ui.inventoryOpen;
    check('inventory overlay opens and closes from keyboard', invOpen && invClosed, JSON.stringify({ invOpen, invClosed }));
    await page.keyboard.press('KeyL');
    await page.waitForTimeout(250);
    const questLogOpen = (await snap(page)).ui.questLogOpen;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    const questLogClosed = !(await snap(page)).ui.questLogOpen;
    check('quest log overlay opens and closes', questLogOpen && questLogClosed, JSON.stringify({ questLogOpen, questLogClosed }));
    await page.keyboard.press('KeyV');
    await page.waitForTimeout(300);
    const journalOpen = await page.evaluate(() => window.__EVERWORLD__.getJournalState().open);
    const journalCards = await page.locator('.journal-entry').count();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    const journalClosed = !(await page.evaluate(() => window.__EVERWORLD__.getJournalState().open));
    check('journal overlay opens with 24 entries and closes', journalOpen && journalCards === 24 && journalClosed, JSON.stringify({ journalOpen, journalCards, journalClosed }));
    await page.waitForTimeout(250);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'paused', null, { timeout: 4000 }).catch(() => {});
    const paused = (await snap(page)).mode === 'paused' && (await page.locator('#pause-screen').isVisible());
    const audioState = (await snap(page)).audio;
    output.audio = audioState;
    check('pause opens and audio state is queryable', paused && typeof audioState.contextState === 'string', JSON.stringify({ paused, audio: audioState }));
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 4000 }).catch(() => {});
    check('Escape resumes from pause', (await snap(page)).mode === 'playing');

    // Mouse look (drag fallback works without pointer lock).
    const beforeLook = await snap(page);
    await page.mouse.move(720, 450);
    await page.mouse.down();
    await page.mouse.move(900, 530, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    const afterLook = await snap(page);
    const yawDelta = afterLook.camera.yaw - beforeLook.camera.yaw;
    const pitchDelta = afterLook.camera.pitch - beforeLook.camera.pitch;
    output.mouseLook = { yawDelta, pitchDelta, pointerLocked: afterLook.pointerLocked };
    check('mouse rotates the third-person camera', Math.abs(yawDelta) > 0.05 && Math.abs(pitchDelta) > 0.02, JSON.stringify(output.mouseLook));
    if ((await snap(page)).mode === 'paused') {
      // Headless pointer-lock release can auto-pause after a synthetic drag; resume before UI keys.
      await page.waitForTimeout(300);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 4000 }).catch(() => {});
      output.pointerLockAutoPaused = true;
    }

    // Three-region traversal.
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForTimeout(500);
    const wet = await snap(page);
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
    await page.waitForTimeout(600);
    const frost = await snap(page);
    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('grove'));
    await page.waitForTimeout(500);
    const back = await snap(page);
    output.regions = { wetland: { z: wet.player.z, region: wet.region ?? null }, frost: { z: frost.player.z }, back: { z: back.player.z } };
    check('wetland and Frostveil remain traversable', wet.player.z > 60 && frost.player.z < -50 && back.player.z > -40, JSON.stringify(output.regions));

    // Save -> reload -> continue.
    await page.evaluate(() => window.__EVERWORLD__.grantItem('starlight-grass', 1));
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(400);
    const saveBackend = (await snap(page)).save.backend;
    const beforeReload = await snap(page);
    output.save = { backend: saveBackend, schemaVersion: beforeReload.save.schemaVersion };
    check('save writes schema v6 to IndexedDB', saveBackend === 'indexeddb' && beforeReload.save.schemaVersion === 6, JSON.stringify(output.save));
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 35_000 });
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 35_000 });
    const hasContinue = await page.locator('#btn-continue').isEnabled().catch(() => false);
    await page.click('#btn-continue');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    await page.waitForTimeout(500);
    const restored = await snap(page);
    const restoredGrass = restored.inventory.slots.filter((slot) => slot && slot.itemId === 'starlight-grass').reduce((sum, slot) => sum + slot.count, 0);
    output.reload = { hasContinue, schemaVersion: restored.save.schemaVersion, restoredGrass, restoredZ: restored.player.z };
    check('reload + continue restores schema v6 save and progress', hasContinue && restored.save.schemaVersion === 6 && restoredGrass >= 1 && Math.abs(restored.player.z - beforeReload.player.z) < 1.5, JSON.stringify(output.reload));

    // Performance sanity (headless is NOT a real GPU perf benchmark).
    await page.waitForTimeout(1500);
    const perf = await page.evaluate(() => window.__EVERWORLD__.getPerf());
    output.perfSanity = { fps: perf.fps, frameMsAvg: perf.frameMsAvg, frameMsP95: perf.frameMsP95, gpuFrameMs: perf.gpuFrameMs, drawCalls: perf.drawCalls, triangles: perf.triangles };
    check('frame loop keeps running (headless sanity only, not a perf benchmark)', perf.fps > 0 && perf.frameMsAvg > 0 && Number.isFinite(perf.frameMsAvg) && perf.gpuFrameMs === null, JSON.stringify(output.perfSanity));

    output.errors = errors;
    check('no console errors, page errors or failed requests', errors.length === 0, errors.join(' | '));
  } catch (error) {
    output.fatal = String(error?.stack ?? error);
    check('run completed without fatal exception', false, String(error));
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  output.checks = checks;
  output.passed = checks.length > 0 && checks.every((c) => c.ok);
  output.summary = `${checks.filter((c) => c.ok).length}/${checks.length} passed`;
  await writeFile(path.join(evidenceDir, `phase12-compat-${which}.json`), JSON.stringify(output, null, 2));
  console.log(`[${which}] ${output.browserVersion ?? ''} ${output.summary}`);
  for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.name}${c.ok ? '' : ` — ${c.detail}`}`);
  if (!output.passed) process.exitCode = 1;
}

main().catch((error) => { console.error(error); process.exitCode = 1; });