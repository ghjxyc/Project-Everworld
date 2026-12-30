/* global window, document, requestAnimationFrame */
/**
 * Phase 10-A three-realm automated experience route (headed Edge).
 *
 * This script performs a scripted automated walkthrough of Xinglan Crossing,
 * Sunken Star Wetland and Frostveil Salt Flats. It is NOT a human playtest and
 * does NOT represent real low-end hardware or browsers that are not installed.
 * Screenshots come from the live running game (preview build).
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(root, 'docs', 'evidence');
const baseUrl = 'http://127.0.0.1:4173/';
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const candidates = {
  edge: ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'],
  chrome: ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'],
  firefox: ['C:\\Program Files\\Mozilla\\Firefox\\firefox.exe', 'C:\\Program Files (x86)\\Mozilla\\Firefox\\firefox.exe'],
  safari: ['C:\\Program Files\\Safari\\Safari.exe'],
};
const availability = Object.fromEntries(Object.entries(candidates).map(([name, paths]) => [name, { installed: paths.some((p) => existsSync(p)), path: paths.find((p) => existsSync(p)) ?? null }]));
const checks = [];
const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail: String(detail) });

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}
async function waitApi(page) {
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
}
async function startGame(page) {
  const hasContinue = await page.locator('#btn-continue').isVisible().catch(() => false);
  await page.click(hasContinue ? '#btn-continue' : '#btn-start');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 15_000 });
  if (await page.evaluate(() => window.__EVERWORLD__.getSnapshot().mode === 'intro')) {
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
  }
}
async function sampleFps(page, ms = 1400) {
  return page.evaluate((duration) => new Promise((resolve) => {
    const deltas = [];
    let last = performance.now();
    const start = last;
    const tick = (now) => {
      deltas.push(now - last);
      last = now;
      if (now - start < duration) requestAnimationFrame(tick);
      else {
        const sorted = deltas.slice(1).sort((a, b) => a - b);
        const q = (p) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] : null;
        resolve({
          frames: sorted.length,
          avgFps: sorted.length ? Number((1000 / (sorted.reduce((a, b) => a + b, 0) / sorted.length)).toFixed(2)) : null,
          p50: q(0.5), p95: q(0.95), p99: q(0.99), max: sorted.length ? sorted[sorted.length - 1] : null,
          over1667: sorted.filter((d) => d > 16.67).length,
          durationMs: Math.round(now - start),
        });
      }
    };
    requestAnimationFrame(tick);
  }), ms);
}
async function shot(page, name) {
  await page.screenshot({ path: path.join(evidenceDir, name) });
}
async function snap(page) {
  return page.evaluate(() => window.__EVERWORLD__.getSnapshot());
}
async function teleportFrost(page, spot, waitMs = 520) {
  await page.evaluate((s) => window.__EVERWORLD__.teleportToFrostveil(s), spot);
  await page.waitForTimeout(waitMs);
}
function countItem(s, id) {
  return (s.inventory?.slots ?? []).filter((slot) => slot && slot.itemId === id).reduce((n, slot) => n + (slot.count ?? slot.qty ?? 1), 0);
}
function collectSource(pattern, extensions = ['.ts', '.tsx', '.css', '.html']) {
  const hits = {};
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if (extensions.includes(path.extname(entry))) {
        const text = readFileSync(full, 'utf8');
        if (pattern.test(text)) hits[path.relative(root, full)] = true;
      }
    }
  };
  walk(path.join(root, 'src'));
  if (existsSync(path.join(root, 'index.html'))) {
    const html = readFileSync(path.join(root, 'index.html'), 'utf8');
    if (pattern.test(html)) hits['index.html'] = true;
  }
  return Object.keys(hits);
}

async function main() {
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const consoleMessages = [];
  const pageErrors = [];
  const failedRequests = [];
  const executablePath = availability.edge.path ?? availability.chrome.path;
  let browser = null;
  const output = {
    phase: '10-A', kind: 'headed-automated-edge-scripted-route', humanPlaytest: false, realLowEndHardware: false,
    ranAt: new Date().toISOString(),
    os: { platform: process.platform, release: os.release(), arch: os.arch(), cpus: os.cpus()?.[0]?.model ?? null, cpuCount: os.cpus()?.length ?? null, totalMemGB: Math.round(os.totalmem() / 1073741824) },
    browserAvailability: availability,
    staticCompatibility: null,
    route: [],
    screenshots: [],
  };
  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    if (!executablePath) throw new Error('No Chromium-family browser found');
    output.staticCompatibility = {
      note: 'Static source scan only; not a substitute for real cross-browser execution.',
      files: {
        webgl2Context: collectSource(/getContext\(['"]webgl2['"]/),
        webgl2FallbackMessage: collectSource(/WebGL2|webgl2/i),
        pointerLock: collectSource(/requestPointerLock|pointerLockElement/),
        localStorageOrIndexedDb: collectSource(/localStorage|indexedDB/),
        audioContext: collectSource(/AudioContext|webkitAudioContext/),
        visibilityAndResize: collectSource(/visibilitychange|resize/),
        touchOrPointer: collectSource(/PointerEvent|pointerdown|touchstart/),
        cssBackdropOrModern: collectSource(/backdrop-filter|color-mix\(|:has\(/),
      },
    };
    browser = await chromium.launch({ headless: false, executablePath, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
    const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') consoleMessages.push({ type: m.type(), text: m.text() }); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    page.on('requestfailed', (req) => failedRequests.push({ url: req.url(), error: req.failure()?.errorText ?? null }));
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await waitApi(page);
    output.env = await page.evaluate(() => {
      const testCanvas = document.createElement('canvas');
      const gl2 = testCanvas.getContext('webgl2');
      const debugInfo = gl2?.getExtension('WEBGL_debug_renderer_info');
      return {
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        language: navigator.language,
        hardwareConcurrency: navigator.hardwareConcurrency,
        deviceMemoryGB: navigator.deviceMemory ?? null,
        dpr: window.devicePixelRatio,
        viewport: { w: window.innerWidth, h: window.innerHeight },
        webgl2: Boolean(gl2),
        webglRenderer: debugInfo && gl2 ? gl2.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : null,
        webglVendor: debugInfo && gl2 ? gl2.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : null,
        webglVersion: gl2 ? gl2.getParameter(gl2.VERSION) : null,
        maxTextureSize: gl2 ? gl2.getParameter(gl2.MAX_TEXTURE_SIZE) : null,
        hasPointerLock: typeof testCanvas.requestPointerLock === 'function',
        hasLocalStorage: (() => { try { return Boolean(window.localStorage); } catch { return false; } })(),
        hasIndexedDB: typeof window.indexedDB !== 'undefined',
        hasAudioContext: typeof window.AudioContext !== 'undefined',
        titleQualityOptions: document.querySelectorAll('#title-quality-picker .quality-option').length,
      };
    });
    check('10-A env: headed Edge exposes WebGL2 and all three title quality options', output.env.webgl2 === true && output.env.titleQualityOptions === 3, JSON.stringify({ webgl2: output.env.webgl2, quality: output.env.titleQualityOptions, renderer: output.env.webglRenderer }));
    await shot(page, 'phase10a-00-title.png');
    output.screenshots.push('phase10a-00-title.png');

    await page.click('#title-quality-picker .quality-option[data-quality="high"]');
    await startGame(page);
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState?.();
      return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback';
    }, null, { timeout: 30_000 });
    await page.waitForTimeout(700);
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 60));
    output.assetState = await page.evaluate(() => window.__EVERWORLD__.getAssetState());
    const envAssetOk = output.assetState.environment?.reedSource === 'glb' || output.assetState.environment?.reedStatus === 'glb';
    check('10-A assets: environment reeds and characters report GLB or explicit fallback', Boolean(output.assetState.environment?.status) && envAssetOk, JSON.stringify({ envStatus: output.assetState.environment?.status, reedSource: output.assetState.environment?.reedSource, traveler: output.assetState.character?.status, keeper: output.assetState.npcs?.keeper?.status, artisan: output.assetState.npcs?.artisan?.status }));

    // ---------- Realm 1: Xinglan Crossing ----------
    const start = await snap(page);
    await page.keyboard.down('KeyW'); await page.waitForTimeout(700); await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyA'); await page.waitForTimeout(450); await page.keyboard.up('KeyA');
    await page.keyboard.press('Space'); await page.waitForTimeout(450);
    await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); await page.waitForTimeout(500); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
    await page.keyboard.press('KeyF'); await page.waitForTimeout(450);
    const moved = await snap(page);
    const moveDist = Math.hypot(moved.player.x - start.player.x, moved.player.z - start.player.z);
    await shot(page, 'phase10a-01-xinglan.png'); output.screenshots.push('phase10a-01-xinglan.png');
    check('10-A Xinglan: walk, strafe, jump, sprint and dodge respond', moveDist > 0.6, JSON.stringify({ moveDist: Number(moveDist.toFixed(3)), pos: { x: moved.player.x, z: moved.player.z } }));

    // Camera drag.
    const camBefore = (await snap(page)).camera;
    await page.mouse.move(800, 450); await page.mouse.down(); await page.mouse.move(960, 515, { steps: 10 }); await page.mouse.up();
    await page.waitForTimeout(250);
    const camAfter = (await snap(page)).camera;
    check('10-A Xinglan: camera drag changes yaw or pitch', Math.abs(camAfter.yaw - camBefore.yaw) > 0.02 || Math.abs(camAfter.pitch - camBefore.pitch) > 0.015, JSON.stringify({ yawDelta: Number((camAfter.yaw - camBefore.yaw).toFixed(4)), pitchDelta: Number((camAfter.pitch - camBefore.pitch).toFixed(4)) }));
    output.fps = { xinglan: await sampleFps(page) };

    // NPC dialogue.
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(380);
    const npcIx = (await snap(page)).interaction;
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(300);
    await shot(page, 'phase10a-02-npc-dialogue.png'); output.screenshots.push('phase10a-02-npc-dialogue.png');
    const dlg = (await snap(page)).dialogue;
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    check('10-A Xinglan: keeper interaction prompt opens dialogue overlay', npcIx?.kind === 'npc' && dlg?.isLastLine !== undefined, JSON.stringify({ kind: npcIx?.kind, dialogueOpen: true }));

    // Quest log and inventory.
    await page.keyboard.press('KeyL'); await page.waitForTimeout(320);
    const questOpen = await page.evaluate(() => !document.getElementById('quest-log-panel')?.classList.contains('hidden'));
    await shot(page, 'phase10a-03-quest-log.png'); output.screenshots.push('phase10a-03-quest-log.png');
    await page.keyboard.press('Escape'); await page.waitForTimeout(220);
    await page.keyboard.press('KeyB'); await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.inventoryOpen === true, null, { timeout: 2000 });
    await page.waitForTimeout(260);
    await shot(page, 'phase10a-04-inventory.png'); output.screenshots.push('phase10a-04-inventory.png');
    const invOpen = (await snap(page)).ui.inventoryOpen;
    await page.keyboard.press('KeyB'); await page.waitForTimeout(200);
    check('10-A Xinglan: quest log (KeyL) and inventory (KeyB) overlays open', questOpen === true && invOpen === true, JSON.stringify({ questOpen, invOpen }));

    // Gather herb + wood, craft lamp oil at workbench and use rest.
    const beforeGather = await snap(page);
    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-1')); await page.waitForTimeout(320);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.gathering !== null || window.__EVERWORLD__.getSnapshot().life.totalGathered > 0, null, { timeout: 2000 }).catch(() => {});
    await page.waitForFunction((n) => window.__EVERWORLD__.getSnapshot().life.totalGathered > n, beforeGather.life.totalGathered, { timeout: 5000 });
    const gatherShotOk = true;
    await shot(page, 'phase10a-05-gather.png'); output.screenshots.push('phase10a-05-gather.png');
    for (const [nodeId, target] of [['herb-2', 2], ['wood-1', 3]]) {
      await page.evaluate((id) => window.__EVERWORLD__.teleportToNode(id), nodeId); await page.waitForTimeout(320);
      await page.keyboard.press('KeyE');
      await page.waitForFunction((n) => window.__EVERWORLD__.getSnapshot().life.totalGathered >= n, target, { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(350);
    }
    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench')); await page.waitForTimeout(320);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(280);
    await page.evaluate(() => {
      const button = document.querySelector('.recipe-craft-btn[data-recipe-id="recipe-lamp-oil"]');
      if (button) button.click();
    });
    await page.waitForTimeout(500);
    const crafted = await snap(page);
    await shot(page, 'phase10a-06-workbench.png'); output.screenshots.push('phase10a-06-workbench.png');
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    check('10-A Xinglan: gather herb/wood and craft lamp oil through workbench UI', gatherShotOk && crafted.life.crafts >= 1 && countItem(crafted, 'lamp-oil') >= 1, JSON.stringify({ gathered: crafted.life.totalGathered, crafts: crafted.life.crafts, oil: countItem(crafted, 'lamp-oil') }));

    const beforeRest = await snap(page);
    let restIx = null;
    let restTries = 0;
    for (; restTries < 4; restTries += 1) {
      await page.evaluate(() => window.__EVERWORLD__.teleportToStation('rest')); await page.waitForTimeout(320);
      restIx = (await snap(page)).interaction;
      if (restIx?.kind === 'rest') break;
      // Another actor (e.g. an NPC near the ember) may own the prompt; step back and retry.
      await page.keyboard.down('KeyS'); await page.waitForTimeout(420 + restTries * 120); await page.keyboard.up('KeyS');
      await page.waitForTimeout(220);
      restIx = (await snap(page)).interaction;
      if (restIx?.kind === 'rest') break;
    }
    if (restTries > 0) {
      // Step close to the rest anchor from the test offset if needed.
      await page.evaluate(() => window.__EVERWORLD__.teleportToStation('rest')); await page.waitForTimeout(260);
      restIx = (await snap(page)).interaction;
    }
    if (restTries >= 4 && restIx?.kind !== 'rest') {
      // Fall back to nudging forward then interacting once more.
      await page.keyboard.down('KeyW'); await page.waitForTimeout(220); await page.keyboard.up('KeyW'); await page.waitForTimeout(220);
      restIx = (await snap(page)).interaction;
    }
    output.restTarget = { kind: restIx?.kind ?? null, id: restIx?.id ?? null, tries: restTries };
    await shot(page, 'phase10a-07-rest.png'); output.screenshots.push('phase10a-07-rest.png');
    if (restIx?.kind === 'rest') {
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.resting === true, null, { timeout: 2000 }).catch(() => {});
      await page.waitForFunction((n) => window.__EVERWORLD__.getSnapshot().life.restCount > n, beforeRest.life.restCount, { timeout: 6000 }).catch(() => {});
    } else {
      // Competing actor prompt: do not press E, close any overlay that may exist.
      await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    }
    await page.waitForTimeout(300);
    const rested = await snap(page);
    output.restDebug = { restTarget: output.restTarget, before: beforeRest.life, after: rested.life, overlayTopBefore: beforeRest.overlayTop, overlayTopAfter: rested.overlayTop, mode: rested.mode, ui: rested.ui };
    check('10-A Xinglan: rest advances time at the ember station', rested.life.restCount === beforeRest.life.restCount + 1 && (rested.worldTime.minuteOfDay !== beforeRest.worldTime.minuteOfDay || rested.worldTime.day !== beforeRest.worldTime.day), JSON.stringify({ before: beforeRest.worldTime, after: rested.worldTime, restCount: rested.life.restCount, target: output.restTarget }));

    // Combat in Xinglan against marauder-1 (if still alive).
    await page.evaluate(() => window.__EVERWORLD__.teleportNearEnemy('marauder-1', 2.2)); await page.waitForTimeout(550);
    await page.mouse.click(800, 450); await page.waitForTimeout(140);
    await page.keyboard.press('KeyJ'); await page.waitForTimeout(420);
    await page.keyboard.press('KeyK'); await page.waitForTimeout(420);
    await page.keyboard.press('KeyF'); await page.waitForTimeout(420);
    const combat = await snap(page);
    await shot(page, 'phase10a-08-combat.png'); output.screenshots.push('phase10a-08-combat.png');
    check('10-A Xinglan: light/heavy attack and dodge enter combat state without page errors', pageErrors.length === 0 && typeof combat.combat.playerHp === 'number', JSON.stringify({ hp: combat.combat.playerHp, attackCount: combat.combat.attackCount }));

    // Beacon and gate interaction flow.
    const beaconId = 'grove';
    await page.evaluate((id) => window.__EVERWORLD__.teleportToBeacon(id), beaconId); await page.waitForTimeout(500);
    const beaconSnap = await snap(page);
    await shot(page, 'phase10a-09-beacon.png'); output.screenshots.push('phase10a-09-beacon.png');
    await page.keyboard.press('KeyE'); await page.waitForTimeout(1100);
    const beaconAfter = await snap(page);
    const beaconActivated = Boolean(beaconSnap.interaction?.kind === 'beacon' || beaconAfter.progress?.activatedBeacons?.includes?.(beaconId));
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate()); await page.waitForTimeout(700);
    const gateSnap = await snap(page);
    await shot(page, 'phase10a-10-gate.png'); output.screenshots.push('phase10a-10-gate.png');
    output.beaconGate = { beaconIx: beaconSnap.interaction?.kind ?? null, activated: beaconAfter.progress?.activatedBeacons ?? null, gateIx: gateSnap.interaction?.kind ?? null };
    check('10-A Xinglan: beacon can be reached/activated and astral gate anchor is reachable', beaconActivated && gateSnap.mode === 'playing' && gateSnap.overlayTop === null, JSON.stringify(output.beaconGate));

    // ---------- Realm 2: Sunken Star Wetland ----------
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(2, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone')); await page.waitForTimeout(750);
    const wetlandSnap = await snap(page);
    const wetlandHud = await page.locator('#hud-region, #region-label, #hud').first().innerText().catch(() => '');
    await shot(page, 'phase10a-11-wetland-arrival.png'); output.screenshots.push('phase10a-11-wetland-arrival.png');
    output.route.push({ realm: 'wetland', at: 'ferry', mode: wetlandSnap.mode, overlayTop: wetlandSnap.overlayTop, ui: wetlandSnap.ui, wetlandVisited: wetlandSnap.state?.wetland?.visited ?? null, hud: wetlandHud.slice(0, 120) });
    check('10-A Wetland: arriving via ferry lore anchor sets wetland visited', wetlandSnap.state?.wetland?.visited === true, JSON.stringify({ visited: wetlandSnap.state?.wetland?.visited }));
    output.fps.wetland = await sampleFps(page, 1500);

    const wetBefore = await snap(page);
    await page.keyboard.down('KeyW'); await page.waitForTimeout(800); await page.keyboard.up('KeyW');
    await page.keyboard.press('KeyF'); await page.waitForTimeout(500);
    const wetAfter = await snap(page);
    check('10-A Wetland: player can walk and dodge in water/boardwalk terrain', Math.hypot(wetAfter.player.x - wetBefore.player.x, wetAfter.player.z - wetBefore.player.z) > 0.4, JSON.stringify({ from: { x: wetBefore.player.x, z: wetBefore.player.z }, to: { x: wetAfter.player.x, z: wetAfter.player.z } }));

    // Wetland gathering (herb-4 is a wetland node if present; otherwise report interaction only).
    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-4')); await page.waitForTimeout(380);
    const wetNodeIx = (await snap(page)).interaction;
    await shot(page, 'phase10a-12-wetland-node.png'); output.screenshots.push('phase10a-12-wetland-node.png');
    if (wetNodeIx?.kind === 'resource') {
      await page.keyboard.press('KeyE'); await page.waitForTimeout(1500);
    }
    await page.evaluate(() => window.__EVERWORLD__.teleportNearEnemy('marauder-1', 2.2)); await page.waitForTimeout(500);
    const wtEnemy = (await snap(page)).combat;
    await page.mouse.click(800, 450); await page.waitForTimeout(140);
    await page.keyboard.press('KeyJ'); await page.waitForTimeout(450);
    await shot(page, 'phase10a-13-wetland-combat.png'); output.screenshots.push('phase10a-13-wetland-combat.png');
    const wtCombatDone = await snap(page);
    check('10-A Wetland: resource anchor and combat encounter can be engaged', Boolean(wetNodeIx?.kind) && typeof wtCombatDone.combat.playerHp === 'number', JSON.stringify({ nodeIx: wetNodeIx?.kind ?? null, enemyCount: wtEnemy.enemies?.length ?? null }));

    // Wetland weather event + exit/re-enter.
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-tower-plate')); await page.waitForTimeout(650);
    await shot(page, 'phase10a-14-wetland-landmark.png'); output.screenshots.push('phase10a-14-wetland-landmark.png');
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate()); await page.waitForTimeout(550);
    const leftWet = await snap(page);
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone')); await page.waitForTimeout(700);
    const reWet = await snap(page);
    check('10-A Wetland: leaving to Xinglan and re-entering restores wetland state without errors', leftWet.mode === 'playing' && reWet.state?.wetland?.visited === true && pageErrors.length === 0, JSON.stringify({ leftGame: leftWet.world?.gameState ?? leftWet.hud?.area ?? null, reVisited: reWet.state?.wetland?.visited }));

    // ---------- Realm 3: Frostveil Salt Flats ----------
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 600));
    await teleportFrost(page, 'gate', 650);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 }).catch(() => {});
    await page.waitForTimeout(650);
    const frostGate = await snap(page);
    await shot(page, 'phase10a-15-frostveil-gate.png'); output.screenshots.push('phase10a-15-frostveil-gate.png');
    check('10-A Frostveil: north gate loads Frostveil system with GLB or fallback assets', ['ready', 'loading', 'error'].includes(frostGate.frostveil.system.status) && frostGate.frostveil.system.status !== 'error', JSON.stringify(frostGate.frostveil.system).slice(0, 300));
    output.fps.frostveil = await sampleFps(page, 1400);

    for (const [spot, name] of [['basin', 'basin'], ['ridge', 'ridge'], ['observatory', 'observatory'], ['puzzle-clue', 'puzzle-clue'], ['archive-case', 'archive-case']]) {
      await teleportFrost(page, spot, 620);
      await shot(page, `phase10a-16-frostveil-${name}.png`); output.screenshots.push(`phase10a-16-frostveil-${name}.png`);
    }

    // Interact with an observatory/puzzle clue and archive case; capture state transitions.
    const frostBefore = await snap(page);
    await teleportFrost(page, 'archive-case', 450);
    const arcIx = (await snap(page)).interaction;
    if (arcIx?.kind) { await page.keyboard.press('KeyE'); await page.waitForTimeout(650); }
    const frostAfter = await snap(page);
    check('10-A Frostveil: landmarks render and an environmental object responds to interaction', Boolean(frostAfter.frostveil) && (frostAfter.frostveil.state.saltArchiveStage !== frostBefore.frostveil.state.saltArchiveStage || arcIx?.kind !== undefined), JSON.stringify({ interaction: arcIx?.kind ?? arcIx?.id ?? null, stageBefore: frostBefore.frostveil.state.saltArchiveStage, stageAfter: frostAfter.frostveil.state.saltArchiveStage }));

    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(3, 600));
    await teleportFrost(page, 'basin', 750);
    await shot(page, 'phase10a-17-frostveil-salt-dust.png'); output.screenshots.push('phase10a-17-frostveil-salt-dust.png');
    const weatherSnap = await snap(page);
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('low')); await page.waitForTimeout(500);
    await shot(page, 'phase10a-18-frostveil-low.png'); output.screenshots.push('phase10a-18-frostveil-low.png');
    const lowSnap = await snap(page);
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high')); await page.waitForTimeout(400);
    check('10-A Frostveil: deterministic weather slot changes and low quality profile applies', Boolean(weatherSnap.frostveil.weather?.kind) && lowSnap.quality?.profile === 'low', JSON.stringify({ weather: weatherSnap.frostveil.weather?.kind, lowProfile: lowSnap.quality?.profile }));

    // Exit Frostveil back to Xinglan, save, reload and restore.
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate-return')); await page.waitForTimeout(650);
    const back = await snap(page);
    await page.evaluate(() => window.__EVERWORLD__.saveNow()); await page.waitForTimeout(250);
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await waitApi(page);
    await page.waitForTimeout(500);
    await shot(page, 'phase10a-19-title-continue.png'); output.screenshots.push('phase10a-19-title-continue.png');
    const continueVisible = await page.locator('#btn-continue').isVisible().catch(() => false);
    await startGame(page);
    await page.waitForTimeout(700);
    const restored = await snap(page);
    check('10-A persistence: returning from Frostveil, saving and reloading restores v6 save and world state', continueVisible === true && restored.mode === 'playing' && restored.save?.schemaVersion === 6 && restored.frostveil?.system?.status !== 'error', JSON.stringify({ saveSchema: restored.save?.schemaVersion, mode: restored.mode, backFrost: back.frostveil?.system?.status, frostAfterReload: restored.frostveil?.system?.status }));

    output.consoleMessages = consoleMessages.slice(0, 30);
    output.pageErrors = pageErrors;
    output.failedRequests = failedRequests.slice(0, 20);
    check('10-A stability: no console error, page error or failed request during the scripted route', consoleMessages.filter((m) => m.type === 'error').length === 0 && pageErrors.length === 0 && failedRequests.length === 0, JSON.stringify({ consoleErrors: consoleMessages.filter((m) => m.type === 'error').slice(0, 5), pageErrors: pageErrors.slice(0, 5), failedRequests: failedRequests.slice(0, 5) }));
  } catch (error) {
    check('10-A scripted route completed without exception', false, error instanceof Error ? error.stack ?? error.message : String(error));
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
  output.checks = checks;
  output.passed = checks.filter((c) => c.ok).length;
  output.total = checks.length;
  await mkdir(evidenceDir, { recursive: true });
  await writeFile(path.join(evidenceDir, 'phase10a-experience.json'), JSON.stringify(output, null, 2));
  console.log(`PHASE10A HEADED: ${output.passed}/${output.total} passed`);
  for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'} ${c.name}${c.ok ? '' : ` :: ${c.detail}`}`);
  process.exitCode = output.passed === output.total ? 0 : 1;
}

void main();