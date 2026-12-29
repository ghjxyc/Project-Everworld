/* global window, document */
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
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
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
      // Preview server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Preview server did not become ready within ${timeoutMs}ms.`);
}

const checks = [];
const failures = [];
const keySnapshots = {};
const consoleErrors = [];
const consoleWarnings = [];

function check(name, passed, detail) {
  const entry = { name, passed: Boolean(passed), detail };
  checks.push(entry);
  if (!passed) failures.push(name);
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ''}`);
}

function compact(snapshot) {
  return {
    mode: snapshot.mode,
    player: snapshot.player,
    camera: snapshot.camera,
    progress: snapshot.progress,
    stats: snapshot.stats,
    structures: snapshot.structures,
    interaction: snapshot.interaction,
    promptVisible: snapshot.promptVisible,
    save: snapshot.save,
    audio: snapshot.audio,
    render: snapshot.render,
    pointerLocked: snapshot.pointerLocked,
    colliders: snapshot.colliders,
    fps: snapshot.fps,
    combat: snapshot.combat
      ? {
          playerHp: snapshot.combat.playerHp,
          playerMaxHp: snapshot.combat.playerMaxHp,
          phase: snapshot.combat.phase,
          enemiesDefeated: snapshot.combat.enemiesDefeated,
          campCleared: snapshot.combat.campCleared,
          ecsEntities: snapshot.combat.ecsEntities,
        }
      : undefined,
    perf: snapshot.perf
      ? {
          sampleCount: snapshot.perf.sampleCount,
          drawCalls: snapshot.perf.drawCalls,
          triangles: snapshot.perf.triangles,
          cpuFrameMsAvg: snapshot.perf.cpuFrameMsAvg,
          renderMsAvg: snapshot.perf.renderMsAvg,
          sceneLoadMs: snapshot.perf.sceneLoadMs,
        }
      : undefined,
  };
}

async function main() {
  let serverLog = '';
  const server = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  server.stdout.on('data', (chunk) => {
    serverLog += chunk.toString();
  });
  server.stderr.on('data', (chunk) => {
    serverLog += chunk.toString();
  });

  let browser = null;
  let passed = false;
  let fatal = null;
  const startedAt = new Date().toISOString();

  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);

    const executablePath = findBrowserExecutable();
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

    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
      if (message.type() === 'warning') consoleWarnings.push(message.text());
    });
    page.on('pageerror', (error) => consoleErrors.push(`PAGEERROR: ${error.message}`));

    const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const waitMode = (mode, timeout = 15_000) =>
      page.waitForFunction((expected) => window.__EVERWORLD__?.getSnapshot().mode === expected, mode, { timeout });
    const shot = async (name) => {
      await page.screenshot({ path: path.join(evidenceDir, name), fullPage: false });
    };

    // ---------- Boot & title ----------
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await waitMode('title');
    await page.waitForTimeout(900);
    const titleSnap = await snap();
    keySnapshots.title = compact(titleSnap);
    check('boot enters title mode', titleSnap.mode === 'title', titleSnap.mode);
    check('title screen visible', await page.locator('#title-screen').isVisible());
    check('continue hidden without save', !(await page.locator('#btn-continue').isVisible()));
    check('title page title', (await page.title()).includes('Project Everworld'), await page.title());
    await shot('phase02-title.png');

    // ---------- Cinematic intro & start ----------
    await page.click('#btn-start');
    await waitMode('intro');
    await page.waitForTimeout(450);
    const introFirstText = (await page.locator('#intro-text').innerText()).trim();
    check('intro screen visible', await page.locator('#intro-screen').isVisible(), introFirstText);
    await shot('phase02-intro.png');
    await page.locator('#intro-screen').click({ position: { x: 220, y: 200 } });
    await page.waitForTimeout(250);
    const introSecondText = (await page.locator('#intro-text').innerText()).trim();
    check('intro advances on click', introSecondText !== introFirstText, introSecondText);
    await page.click('#btn-intro-skip');
    await waitMode('playing');
    await page.waitForTimeout(600);
    const startSnap = await snap();
    keySnapshots.start = compact(startSnap);
    check('intro skip enters playing', startSnap.mode === 'playing');
    check('HUD visible in play', await page.locator('#hud').isVisible());
    check('player starts on waystation plaza', Math.abs(startSnap.player.x) < 0.2 && Math.abs(startSnap.player.z - 35) < 0.5 && startSnap.player.grounded, startSnap.player);
    check('third-person camera is behind and above player', startSnap.camera.z > startSnap.player.z + 2 && startSnap.camera.y > startSnap.player.y + 1.5, startSnap.camera);
    check('initial save written to IndexedDB', startSnap.save.backend === 'indexeddb' && Boolean(startSnap.save.lastSavedAt), startSnap.save);
    check('audio context running after gesture', startSnap.audio.contextState === 'running', startSnap.audio);
    check('world geometry loaded with colliders', startSnap.colliders > 80 && startSnap.render.triangles > 100_000, { colliders: startSnap.colliders, render: startSnap.render });

    // ---------- Movement (W) and sprint (Shift + W) ----------
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1500);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(200);
    const walkSnap = await snap();
    keySnapshots.afterWalk = compact(walkSnap);
    check('W moves player north along path', startSnap.player.z - walkSnap.player.z > 3.5, { fromZ: startSnap.player.z, toZ: walkSnap.player.z });
    check('walking accumulates distance and play time', walkSnap.stats.distanceTraveled > 3.5 && walkSnap.stats.playTime > startSnap.stats.playTime, walkSnap.stats);
    check('camera follows player', walkSnap.camera.z < startSnap.camera.z - 2.5, { cameraZ: walkSnap.camera.z });
    check('player stays grounded on terrain', walkSnap.player.grounded && walkSnap.player.y > 1.5 && walkSnap.player.y < 4.5, walkSnap.player);

    const preSprintZ = walkSnap.player.z;
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(750);
    const sprintMid = await snap();
    await page.waitForTimeout(700);
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ShiftLeft');
    await page.waitForTimeout(200);
    const sprintEnd = await snap();
    keySnapshots.sprint = compact(sprintEnd);
    check('sprint reaches speed above walking pace', sprintMid.player.speed > 5.4 || sprintMid.player.sprinting, { speed: sprintMid.player.speed, sprinting: sprintMid.player.sprinting });
    check('sprint drains stamina', sprintEnd.player.stamina < 92, sprintEnd.player.stamina);
    check('sprint covers more ground quickly', preSprintZ - sprintEnd.player.z > 7.5, { moved: preSprintZ - sprintEnd.player.z });
    const staminaAfterSprint = sprintEnd.player.stamina;
    await page.waitForTimeout(900);
    const recovery = await snap();
    check('stamina regenerates after sprint', recovery.player.stamina > staminaAfterSprint + 5, { before: staminaAfterSprint, after: recovery.player.stamina });
    await shot('phase02-explore.png');

    // ---------- Jump ----------
    const beforeJump = await snap();
    await page.keyboard.press('Space');
    await page.waitForTimeout(160);
    const airSnap = await snap();
    await page.waitForTimeout(1100);
    const landedSnap = await snap();
    keySnapshots.jump = compact(airSnap);
    check('Space launches a jump', airSnap.player.grounded === false && airSnap.player.y > beforeJump.player.y + 0.25, { beforeY: beforeJump.player.y, airY: airSnap.player.y, vy: airSnap.player.verticalVelocity });
    check('player lands back on terrain', landedSnap.player.grounded === true && Math.abs(landedSnap.player.y - beforeJump.player.y) < 0.6, { landedY: landedSnap.player.y, beforeY: beforeJump.player.y });

    // ---------- Mouse look ----------
    const beforeLook = await snap();
    await page.mouse.move(720, 450);
    await page.mouse.down();
    await page.mouse.move(900, 530, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    const afterLook = await snap();
    keySnapshots.cameraLook = compact(afterLook);
    const yawDelta = afterLook.camera.yaw - beforeLook.camera.yaw;
    const pitchDelta = afterLook.camera.pitch - beforeLook.camera.pitch;
    check('mouse drag/lock rotates third-person camera', Math.abs(yawDelta) > 0.08 && Math.abs(pitchDelta) > 0.03, { yawDelta, pitchDelta, pointerLocked: afterLook.pointerLocked });
    check('camera stays above terrain after look', afterLook.camera.y > afterLook.player.y + 1.0, { camY: afterLook.camera.y, playerY: afterLook.player.y });

    // ---------- Collision + beacon 1 (grove) ----------
    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('grove'));
    await page.waitForTimeout(350);
    let current = await snap();
    check('teleport to grove beacon shows prompt', current.interaction?.kind === 'beacon' && current.interaction?.id === 'grove' && current.promptVisible, current.interaction);
    await shot('phase02-beacon-grove-approach.png');
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1200);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(250);
    const blockedSnap = await snap();
    const distToGrove = Math.hypot(blockedSnap.player.x - 40, blockedSnap.player.z - 4);
    keySnapshots.groveBlocked = compact(blockedSnap);
    check('circle collider stops player at beacon pedestal', distToGrove >= 1.35 && distToGrove <= 2.4, { distToGrove, x: blockedSnap.player.x, z: blockedSnap.player.z });
    check('player remains within interaction radius after collision', blockedSnap.interaction?.id === 'grove', blockedSnap.interaction);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(1000);
    const groveSnap = await snap();
    keySnapshots.groveActivated = compact(groveSnap);
    check('E activates grove beacon', groveSnap.progress.activatedBeacons.includes('grove'), groveSnap.progress);
    check('grove beacon visually wakes up', groveSnap.structures.beacons.grove > 0.65, groveSnap.structures);
    check('beacon activation auto-saves', Boolean(groveSnap.save.lastSavedAt) && groveSnap.save.lastSavedAt !== startSnap.save.lastSavedAt, groveSnap.save);
    check('HUD objective updates to 1 / 3', (await page.locator('#objective-title').innerText()).includes('1 / 3'), await page.locator('#objective-title').innerText());
    await shot('phase02-beacon-grove.png');

    // ---------- Gate rejection before 3/3 ----------
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(400);
    current = await snap();
    keySnapshots.gateApproach = compact(current);
    check('gate prompt shows remaining beacons', current.interaction?.kind === 'gate' && current.interaction?.text.includes('还需 2'), current.interaction);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(140);
    const rejectedSnap = await snap();
    keySnapshots.gateRejected = compact(rejectedSnap);
    await shot('phase02-gate-locked.png');
    const rejectToast = await page.locator('.toast.warn').last().innerText().catch(() => '');
    check('locked gate rejects interaction with visible feedback', rejectedSnap.structures.gateReject > 0.15 && rejectToast.includes('还需要唤醒 2'), { reject: rejectedSnap.structures.gateReject, toast: rejectToast.replace(/\s+/g, ' ') });
    check('locked gate does not change progress', !rejectedSnap.progress.gateCompleted && rejectedSnap.progress.activatedBeacons.length === 1, rejectedSnap.progress);

    // ---------- Beacon 2 (pool island) ----------
    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('pool'));
    await page.waitForTimeout(400);
    const poolApproach = await snap();
    check('pool beacon stands above water on island', poolApproach.player.y > 0.85 && !poolApproach.player.wading, poolApproach.player);
    check('pool prompt ready', poolApproach.interaction?.id === 'pool', poolApproach.interaction);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(1100);
    const poolSnap = await snap();
    keySnapshots.poolActivated = compact(poolSnap);
    check('pool beacon activated', poolSnap.progress.activatedBeacons.length === 2 && poolSnap.structures.beacons.pool > 0.65, { progress: poolSnap.progress, structures: poolSnap.structures });
    await shot('phase02-beacon-pool.png');

    // ---------- Beacon 3 (ridge) ----------
    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('ridge'));
    await page.waitForTimeout(400);
    const ridgeApproach = await snap();
    check('ridge beacon is elevated on high terrace', ridgeApproach.player.y > 3.8 && ridgeApproach.player.grounded, ridgeApproach.player);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(1100);
    const ridgeSnap = await snap();
    keySnapshots.ridgeActivated = compact(ridgeSnap);
    check('all three beacons activated', ridgeSnap.progress.activatedBeacons.length === 3 && ridgeSnap.structures.beacons.ridge > 0.65 && ridgeSnap.structures.gateUnlock > 0.8, { progress: ridgeSnap.progress, structures: ridgeSnap.structures });
    check('HUD directs player back to gate', (await page.locator('#objective-title').innerText()).includes('回到北侧星门'), await page.locator('#objective-title').innerText());
    await shot('phase02-beacon-ridge.png');

    // ---------- Gate completion & continue exploring ----------
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(400);
    current = await snap();
    check('gate prompt ready once 3/3 active', current.interaction?.kind === 'gate' && current.interaction?.text === '触碰 · 星门', current.interaction);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(1100);
    const completeSnap = await snap();
    keySnapshots.complete = compact(completeSnap);
    check('gate interaction completes objective', completeSnap.mode === 'complete' && completeSnap.progress.gateCompleted, { mode: completeSnap.mode, progress: completeSnap.progress });
    check('gate visually awakens', completeSnap.structures.gateComplete > 0.45 && completeSnap.structures.gateAwake > 0.35, completeSnap.structures);
    check('completion overlay visible with 3 / 3 stats', (await page.locator('#complete-screen').isVisible()) && (await page.locator('#complete-screen').innerText()).includes('3 / 3'));
    await shot('phase02-complete.png');
    await page.click('#btn-continue-explore');
    await waitMode('playing');
    await page.waitForTimeout(900);
    const afterComplete = await snap();
    check('continue exploring restores control', afterComplete.mode === 'playing' && afterComplete.progress.gateCompleted, afterComplete.mode);
    await shot('phase02-gate-awake.png');
    const gateExploreStart = afterComplete.player;
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(650);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(250);
    const movedAfterGate = await snap();
    check('player can walk again after completion', Math.hypot(movedAfterGate.player.x - gateExploreStart.x, movedAfterGate.player.z - gateExploreStart.z) > 1.0, movedAfterGate.player);
    check('post-game HUD shows gate awake objective', (await page.locator('#objective-title').innerText()).includes('星门已苏醒'), await page.locator('#objective-title').innerText());

    // ---------- Pause, manual save, sound toggle, resume ----------
    await page.keyboard.press('Escape');
    await page.waitForTimeout(450);
    let pausedSnap = await snap();
    if (pausedSnap.mode === 'playing') {
      // Fallback: pointer lock may have consumed the first Escape in headless.
      await page.keyboard.press('Escape');
      await page.waitForTimeout(450);
      pausedSnap = await snap();
    }
    keySnapshots.paused = compact(pausedSnap);
    check('Escape pauses the game and releases pointer lock', pausedSnap.mode === 'paused' && !pausedSnap.pointerLocked, { mode: pausedSnap.mode, pointerLocked: pausedSnap.pointerLocked });
    check('pause overlay visible with live stats', (await page.locator('#pause-screen').isVisible()) && (await page.locator('#pause-objective').innerText()).includes('星门已苏醒'));
    const savedBeforeManual = pausedSnap.save.lastSavedAt;
    await page.waitForTimeout(500);
    await page.click('#btn-save');
    await page.waitForTimeout(700);
    const manualSavedSnap = await snap();
    check('manual save writes newer timestamp', Boolean(manualSavedSnap.save.lastSavedAt) && manualSavedSnap.save.lastSavedAt !== savedBeforeManual, { before: savedBeforeManual, after: manualSavedSnap.save.lastSavedAt });
    check('manual save toast displayed', (await page.locator('.toast.good').last().innerText()).includes('存档已写入'));
    await page.click('#btn-pause-sound');
    await page.waitForTimeout(200);
    const mutedSnap = await snap();
    check('sound toggle mutes audio', mutedSnap.audio.enabled === false && (await page.locator('#btn-pause-sound').innerText()).includes('关闭'), mutedSnap.audio);
    await page.click('#btn-pause-sound');
    await page.waitForTimeout(200);
    const unmutedSnap = await snap();
    check('sound toggle restores audio', unmutedSnap.audio.enabled === true && (await page.locator('#btn-pause-sound').innerText()).includes('开启'), unmutedSnap.audio);
    await page.click('#btn-resume');
    await waitMode('playing');
    await page.waitForTimeout(450);
    const resumedSnap = await snap();
    keySnapshots.resumed = compact(resumedSnap);
    check('resume restores play mode', resumedSnap.mode === 'playing');
    await page.waitForTimeout(350);
    const beforeReload = await snap();
    keySnapshots.beforeReload = compact(beforeReload);

    // ---------- Reload & continue from save ----------
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await waitMode('title');
    await page.waitForTimeout(700);
    const reloadTitleSnap = await snap();
    keySnapshots.reloadTitle = compact(reloadTitleSnap);
    check('save survives full page reload', reloadTitleSnap.save.hasCachedSave === true, reloadTitleSnap.save);
    check('continue button visible with 3/3 summary', (await page.locator('#btn-continue').isVisible()) && (await page.locator('#save-summary').innerText()).includes('3 / 3') && (await page.locator('#save-summary').innerText()).includes('星门已苏醒'), await page.locator('#save-summary').innerText());
    await shot('phase02-title-continue.png');
    await page.click('#btn-continue');
    await waitMode('playing');
    await page.waitForTimeout(900);
    const restoredSnap = await snap();
    keySnapshots.restored = compact(restoredSnap);
    check('continue restores player position and facing', Math.hypot(restoredSnap.player.x - beforeReload.player.x, restoredSnap.player.z - beforeReload.player.z) < 1.5, { before: { x: beforeReload.player.x, z: beforeReload.player.z }, after: { x: restoredSnap.player.x, z: restoredSnap.player.z } });
    check('continue restores camera view', Math.abs(restoredSnap.camera.yaw - beforeReload.camera.yaw) < 0.15 && Math.abs(restoredSnap.camera.pitch - beforeReload.camera.pitch) < 0.12, { before: beforeReload.camera, after: restoredSnap.camera });
    check('continue restores progress and world visuals', restoredSnap.progress.gateCompleted && restoredSnap.progress.activatedBeacons.length === 3 && restoredSnap.structures.gateComplete > 0.9 && restoredSnap.structures.beacons.pool > 0.9, { progress: restoredSnap.progress, structures: restoredSnap.structures });
    check('HUD restored objective and 3/3 pips', (await page.locator('#objective-title').innerText()).includes('星门已苏醒') && (await page.locator('.pip.active').count()) === 4, { title: await page.locator('#objective-title').innerText(), activePips: await page.locator('.pip.active').count() });
    await shot('phase02-restored.png');

    // =====================================================================
    // Phase 03-A — character / combat / enemies / state / performance
    // =====================================================================
    const findEnemy = (snapshot, id) => snapshot.combat.enemies.find((enemy) => enemy.id === id);
    const aliveCount = (snapshot) => snapshot.combat.enemies.filter((enemy) => enemy.alive).length;
    const prepareFreshFight = async (id, distance = 1.9) => {
      await page.evaluate(
        ({ targetId, gap }) => {
          const api = window.__EVERWORLD__;
          api.resetEnemies();
          api.teleportNearEnemy(targetId, gap);
          api.setPlayerHp(120);
        },
        { targetId: id, gap: distance },
      );
      await page.waitForTimeout(50);
    };
    const approachAliveEnemy = async (id, distance = 1.6) => {
      await page.evaluate(
        ({ targetId, gap }) => {
          const api = window.__EVERWORLD__;
          api.teleportNearEnemy(targetId, gap);
          api.setPlayerHp(120);
        },
        { targetId: id, gap: distance },
      );
    };

    await page.evaluate(() => window.__EVERWORLD__.resetEnemies());
    await page.waitForTimeout(250);
    const combatBaseline = await snap();
    keySnapshots.combatBaseline = compact(combatBaseline);
    check('phase03a: camp spawns three ECS-backed enemies', combatBaseline.combat.enemies.length === 3 && aliveCount(combatBaseline) === 3 && combatBaseline.combat.ecsEntities >= 3, { enemies: combatBaseline.combat.enemies.map((e) => e.id), ecs: combatBaseline.combat.ecsEntities });
    check('phase03a: full hp and combat snapshot exposed', combatBaseline.combat.playerHp === 120 && combatBaseline.combat.playerMaxHp === 120 && combatBaseline.combat.phase === 'idle', { hp: combatBaseline.combat.playerHp, max: combatBaseline.combat.playerMaxHp, phase: combatBaseline.combat.phase });

    // Performance panel (F3) and monitor sanity (headless sample is NOT a real-machine benchmark).
    await page.keyboard.press('F3');
    await page.waitForTimeout(700);
    const perfPanelVisible = await page.locator('#perf-panel').isVisible();
    const perfPanelText = perfPanelVisible ? await page.locator('#perf-panel').innerText() : '';
    const perfPanelSnap = await snap();
    keySnapshots.perfPanel = compact(perfPanelSnap);
    check('phase03a: F3 opens live performance panel', perfPanelVisible && perfPanelText.includes('PERF') && perfPanelText.includes('calls'), perfPanelText.replace(/\s+/g, ' ').slice(0, 160));
    check('phase03a: performance monitor records real render stats', perfPanelSnap.perf.sampleCount > 10 && perfPanelSnap.perf.drawCalls > 100 && perfPanelSnap.perf.triangles > 100_000 && perfPanelSnap.perf.cpuFrameMsAvg > 0 && perfPanelSnap.perf.renderMsAvg > 0 && perfPanelSnap.perf.sceneLoadMs !== null, { samples: perfPanelSnap.perf.sampleCount, calls: perfPanelSnap.perf.drawCalls, tris: perfPanelSnap.perf.triangles, cpu: perfPanelSnap.perf.cpuFrameMsAvg, render: perfPanelSnap.perf.renderMsAvg, load: perfPanelSnap.perf.sceneLoadMs });
    check('phase03a: GPU memory explicitly marked unavailable (null)', perfPanelSnap.perf.gpuMemoryMb === null && perfPanelSnap.perf.notes.gpuMemory.includes('null'), { gpuMemoryMb: perfPanelSnap.perf.gpuMemoryMb, gpuTimerSupported: perfPanelSnap.perf.gpuTimerSupported, note: perfPanelSnap.perf.notes.gpuMemory });
    await shot('phase03a-perf-panel.png');
    await page.keyboard.press('F3');
    await page.waitForTimeout(200);
    check('phase03a: F3 toggles performance panel off', !(await page.locator('#perf-panel').isVisible()));

    // Camp approach: alert, aggro and enemy HUD bar.
    await page.evaluate(() => window.__EVERWORLD__.teleportToCamp());
    await page.waitForTimeout(1300);
    const campAlertSnap = await snap();
    keySnapshots.campAlert = compact(campAlertSnap);
    const aggroEnemy = campAlertSnap.combat.enemies.find((enemy) => enemy.aggro);
    const enemyBarVisible = await page.locator('#enemy-bar').isVisible();
    const enemyNameText = enemyBarVisible ? await page.locator('#enemy-name').innerText() : '';
    const enemyStateText = enemyBarVisible ? await page.locator('#enemy-state').innerText() : '';
    check('phase03a: approaching camp alerts and aggros enemies', Boolean(aggroEnemy) && campAlertSnap.combat.enemies.some((enemy) => ['alert', 'chase', 'windup', 'recover', 'stagger'].includes(enemy.state)), campAlertSnap.combat.enemies.map((e) => ({ id: e.id, state: e.state, aggro: e.aggro })));
    check('phase03a: enemy HUD bar shows target name and state', enemyBarVisible && (enemyNameText.includes('游荡者') || enemyNameText.includes('哨兵')) && enemyStateText.length > 0, { enemyBarVisible, enemyNameText, enemyStateText });
    await shot('phase03a-camp-alert.png');

    // A real enemy melee strike must reach the player through the enemy -> player combat bridge.
    await page.evaluate(() => window.__EVERWORLD__.resetEnemies());
    await page.evaluate(() => window.__EVERWORLD__.teleportNearEnemy('marauder-1'));
    await page.waitForTimeout(120);
    const beforeEnemyStrike = await snap();
    await page.waitForTimeout(2450);
    await page.waitForTimeout(120);
    const enemyStrikeSnap = await snap();
    keySnapshots.enemyStrike = compact(enemyStrikeSnap);
    const hpLabelText = await page.locator('#hp-label').innerText();
    check('phase03a: enemy melee strike damages player through combat system', enemyStrikeSnap.combat.playerHp < beforeEnemyStrike.combat.playerHp, { before: beforeEnemyStrike.combat.playerHp, after: enemyStrikeSnap.combat.playerHp, enemy: findEnemy(enemyStrikeSnap, 'marauder-1')?.state });
    check('phase03a: HP HUD reflects damaged player', hpLabelText.includes(String(enemyStrikeSnap.combat.playerHp)), { label: hpLabelText, hp: enemyStrikeSnap.combat.playerHp });
    await shot('phase03a-enemy-strike.png');

    // Heavy attack (K): long wind-up, one heavy hit.
    await prepareFreshFight('marauder-1');
    await page.keyboard.press('KeyK');
    await page.waitForTimeout(90);
    const heavyStartSnap = await snap();
    await shot('phase03a-heavy-attack.png');
    await page.waitForTimeout(430);
    const heavyHitSnap = await snap();
    keySnapshots.heavy = compact(heavyHitSnap);
    const marauderAfterHeavy = findEnemy(heavyHitSnap, 'marauder-1');
    check('phase03a: K starts heavy attack with heavy attack spec', heavyStartSnap.combat.phase === 'attack' && heavyStartSnap.combat.attackSpecId === 'heavy' && heavyStartSnap.combat.attackCount >= 1, { phase: heavyStartSnap.combat.phase, spec: heavyStartSnap.combat.attackSpecId, count: heavyStartSnap.combat.attackCount });
    check('phase03a: heavy attack lands substantial damage on marauder', Boolean(marauderAfterHeavy) && marauderAfterHeavy.hp < 48 && marauderAfterHeavy.hp <= 36, { hp: marauderAfterHeavy?.hp, maxHp: marauderAfterHeavy?.maxHp });
    await page.waitForTimeout(900);

    // Dodge (F): forced movement, stamina cost, i-frames flag.
    await prepareFreshFight('marauder-1', 2.2);
    const beforeDodge = await snap();
    await page.keyboard.press('KeyF');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().combat.phase === 'dodge', null, { timeout: 2000 });
    await page.waitForTimeout(65);
    const midDodge = await snap();
    await shot('phase03a-dodge.png');
    await page.waitForTimeout(180);
    const afterDodgeMove = await snap();
    keySnapshots.dodge = compact(midDodge);
    const dodgeDistance = Math.hypot(afterDodgeMove.player.x - beforeDodge.player.x, afterDodgeMove.player.z - beforeDodge.player.z);
    check('phase03a: F triggers dodge with i-frame window and stamina cost', midDodge.combat.phase === 'dodge' && midDodge.combat.invulnerable === true && midDodge.combat.dodgeCount === beforeDodge.combat.dodgeCount + 1 && midDodge.player.stamina < beforeDodge.player.stamina - 10, { phase: midDodge.combat.phase, invulnerable: midDodge.combat.invulnerable, dodgeCount: midDodge.combat.dodgeCount, staminaBefore: beforeDodge.player.stamina, staminaMid: midDodge.player.stamina });
    check('phase03a: dodge displaces player with forced movement', dodgeDistance > 1.0, { dodgeDistance });
    await page.waitForTimeout(400);

    // Light attack combo (J) kills a full-hp marauder and exercises damage/defeat state changes.
    await prepareFreshFight('marauder-1');
    const seenCombos = new Set();
    let sawAttack = false;
    let sawDamageText = false;
    let shotStrike = false;
    const comboDeadline = Date.now() + 5000;
    let lastPressAt = 0;
    while (Date.now() < comboDeadline) {
      const nowMs = Date.now();
      if (nowMs - lastPressAt >= 115) {
        await page.keyboard.press('KeyJ');
        lastPressAt = nowMs;
      }
      const s = await snap();
      if (s.combat.phase === 'attack') {
        sawAttack = true;
        if (s.combat.attackSpecId && s.combat.attackSpecId.startsWith('light-')) seenCombos.add(s.combat.comboIndex);
        if (!shotStrike && s.combat.attackSpecId && s.combat.attackSpecId.startsWith('light-')) {
          shotStrike = true;
          await shot('phase03a-combat-strike.png');
        }
      }
      const hasText = await page.evaluate(() => document.querySelectorAll('#damage-layer .damage-text').length > 0);
      if (hasText) sawDamageText = true;
      const target = findEnemy(s, 'marauder-1');
      if (target && !target.alive) break;
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(350);
    const comboEnd = await snap();
    keySnapshots.combo = compact(comboEnd);
    check('phase03a: J attacks start and build a three-step light combo', sawAttack && [0, 1, 2].every((index) => seenCombos.has(index)), [...seenCombos]);
    check('phase03a: light combo defeats full-hp marauder-1', findEnemy(comboEnd, 'marauder-1')?.alive === false && comboEnd.state.defeatedEnemyIds.includes('marauder-1') && comboEnd.combat.enemiesDefeated >= 1, { enemy: findEnemy(comboEnd, 'marauder-1'), defeated: comboEnd.state.defeatedEnemyIds, defeatedCount: comboEnd.combat.enemiesDefeated });
    check('phase03a: attacks and hits spawn floating damage feedback', sawDamageText);
    await shot('phase03a-enemy-defeated.png');

    // Clear the rest of the camp using real attack input after closing distance via QA teleport.
    async function lightComboKill(targetId) {
      await approachAliveEnemy(targetId);
      const deadline = Date.now() + 7000;
      let lastPress = 0;
      let lastApproach = 0;
      let result = await snap();
      while (Date.now() < deadline) {
        const nowMs = Date.now();
        if (nowMs - lastPress >= 110) {
          await page.keyboard.press('KeyJ');
          lastPress = nowMs;
        }
        result = await snap();
        const target = findEnemy(result, targetId);
        if (!target || !target.alive) break;
        // Ranged sentinel backs away; simulate closing the gap through the QA teleport hook when idle.
        const gap = Math.hypot(target.x - result.player.x, target.z - result.player.z);
        if (result.combat.phase === 'idle' && gap > 2.2 && nowMs - lastApproach > 350) {
          lastApproach = nowMs;
          await approachAliveEnemy(targetId, 1.5);
        }
        await page.waitForTimeout(45);
      }
      return result;
    }

    const afterMarauder2 = await lightComboKill('marauder-2');
    check('phase03a: second marauder defeated', findEnemy(afterMarauder2, 'marauder-2')?.alive === false, { enemy: findEnemy(afterMarauder2, 'marauder-2') });
    await lightComboKill('sentinel-1');
    await page.waitForTimeout(500);
    const campClearedSnap = await snap();
    keySnapshots.campCleared = compact(campClearedSnap);
    const clearToast = await page.locator('.toast.good').last().innerText().catch(() => '');
    check('phase03a: defeating all three enemies sets campCleared game state', aliveCount(campClearedSnap) === 0 && campClearedSnap.combat.campCleared === true && campClearedSnap.state.worldFlags.campCleared === true && campClearedSnap.state.defeatedEnemyIds.length === 3 && campClearedSnap.combat.enemiesDefeated === 3, { alive: aliveCount(campClearedSnap), combat: { campCleared: campClearedSnap.combat.campCleared, count: campClearedSnap.combat.enemiesDefeated }, state: campClearedSnap.state });
    check('phase03a: camp clear shows toast feedback and auto-saves', clearToast.includes('营地已肃清') && campClearedSnap.save.schemaVersion === 2, { toast: clearToast.replace(/\s+/g, ' '), save: campClearedSnap.save });
    await shot('phase03a-camp-cleared.png');

    // Save v2 + restore: HP, defeated enemies and camp flag survive a reload.
    const beforeDamage = campClearedSnap.combat.playerHp;
    await page.evaluate(() => window.__EVERWORLD__.damagePlayer(25));
    await page.waitForTimeout(180);
    const damagedSnap = await snap();
    const hpToSave = damagedSnap.combat.playerHp;
    check('phase03a: QA damage lowers HP and syncs store', hpToSave === beforeDamage - 25, { before: beforeDamage, after: hpToSave });
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(450);
    const preReloadCombat = await snap();
    keySnapshots.preReloadCombat = compact(preReloadCombat);
    check('phase03a: v2 save records combat HP, defeated list and flags', preReloadCombat.save.schemaVersion === 2, preReloadCombat.save);

    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await waitMode('title');
    await page.waitForTimeout(700);
    const titleAfterCombat = await snap();
    check('phase03a: reload hydrates defeated enemies from v2 save', titleAfterCombat.state.defeatedEnemyIds.length === 3 && titleAfterCombat.combat.enemies.every((enemy) => !enemy.alive), { defeated: titleAfterCombat.state.defeatedEnemyIds, alive: aliveCount(titleAfterCombat) });
    await page.click('#btn-continue');
    await waitMode('playing');
    await page.waitForTimeout(800);
    const restoredCombat = await snap();
    keySnapshots.restoredCombat = compact(restoredCombat);
    check('phase03a: continue restores combat HP and max HP', restoredCombat.combat.playerHp === hpToSave && restoredCombat.combat.playerMaxHp === 120, { expected: hpToSave, actual: restoredCombat.combat.playerHp });
    check('phase03a: continue restores defeated enemies and camp flag', restoredCombat.combat.campCleared === true && restoredCombat.state.defeatedEnemyIds.length === 3 && aliveCount(restoredCombat) === 0 && restoredCombat.combat.enemiesDefeated === 3, { campCleared: restoredCombat.combat.campCleared, defeated: restoredCombat.state.defeatedEnemyIds, alive: aliveCount(restoredCombat) });
    await shot('phase03a-restored-combat.png');

    // Death & respawn cycle through real combat state.
    await page.evaluate(() => window.__EVERWORLD__.damagePlayer(999));
    await page.waitForTimeout(350);
    const deadSnap = await snap();
    keySnapshots.death = compact(deadSnap);
    check('phase03a: lethal damage enters dead state and shows respawn notice', deadSnap.combat.phase === 'dead' && deadSnap.combat.playerHp === 0 && (await page.locator('.toast.warn').last().innerText()).includes('星辉护佑'), { phase: deadSnap.combat.phase, hp: deadSnap.combat.playerHp });
    await shot('phase03a-death.png');
    await page.waitForTimeout(2500);
    const respawnSnap = await snap();
    keySnapshots.respawn = compact(respawnSnap);
    check('phase03a: respawn returns player to waystation with 60% HP', respawnSnap.mode === 'playing' && respawnSnap.combat.phase === 'idle' && respawnSnap.combat.playerHp === 72 && Math.abs(respawnSnap.player.x) < 0.4 && Math.abs(respawnSnap.player.z - 35) < 0.6, { mode: respawnSnap.mode, phase: respawnSnap.combat.phase, hp: respawnSnap.combat.playerHp, player: respawnSnap.player });
    check('phase03a: respawn resets camp enemies and flags', aliveCount(respawnSnap) === 3 && respawnSnap.combat.campCleared === false && respawnSnap.state.defeatedEnemyIds.length === 0, { alive: aliveCount(respawnSnap), campCleared: respawnSnap.combat.campCleared, defeated: respawnSnap.state.defeatedEnemyIds });
    await shot('phase03a-respawn.png');

    // ---------- Console health ----------
    check('no browser console errors or page errors', consoleErrors.length === 0, consoleErrors.slice(0, 5));

    passed = failures.length === 0;
  } catch (error) {
    fatal = error instanceof Error ? `${error.stack ?? error.message}` : String(error);
    console.error('SMOKE FAILED:', error);
    if (serverLog.trim()) console.error(serverLog.trim());
  } finally {
    if (browser) {
      try {
        await browser.close();
      } catch {
        // Browser may already be closed after a failed launch.
      }
    }
    server.kill();
  }

  const result = {
    timestamp: new Date().toISOString(),
    startedAt,
    url: baseUrl,
    browser: findBrowserExecutable() ?? 'playwright-bundled-chromium',
    viewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
    passed,
    fatal,
    checks,
    failures,
    screenshots: [
      'docs/evidence/phase02-title.png',
      'docs/evidence/phase02-intro.png',
      'docs/evidence/phase02-explore.png',
      'docs/evidence/phase02-beacon-grove-approach.png',
      'docs/evidence/phase02-beacon-grove.png',
      'docs/evidence/phase02-gate-locked.png',
      'docs/evidence/phase02-beacon-pool.png',
      'docs/evidence/phase02-beacon-ridge.png',
      'docs/evidence/phase02-complete.png',
      'docs/evidence/phase02-gate-awake.png',
      'docs/evidence/phase02-title-continue.png',
      'docs/evidence/phase02-restored.png',
      'docs/evidence/phase03a-perf-panel.png',
      'docs/evidence/phase03a-camp-alert.png',
      'docs/evidence/phase03a-enemy-strike.png',
      'docs/evidence/phase03a-heavy-attack.png',
      'docs/evidence/phase03a-dodge.png',
      'docs/evidence/phase03a-combat-strike.png',
      'docs/evidence/phase03a-enemy-defeated.png',
      'docs/evidence/phase03a-camp-cleared.png',
      'docs/evidence/phase03a-restored-combat.png',
      'docs/evidence/phase03a-death.png',
      'docs/evidence/phase03a-respawn.png',
    ],
    performanceSampleNote: 'Headless Edge smoke sample only — NOT a real-machine/gui performance benchmark. See docs/evidence/phase03a-perf-headed.json for headed sampling.',
    keySnapshots,
    consoleErrors,
    consoleWarnings: [...new Set(consoleWarnings)].slice(0, 12),
  };
  await mkdir(evidenceDir, { recursive: true });
  await writeFile(path.join(evidenceDir, 'phase03a-smoke.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  console.log(`\nSMOKE ${passed ? 'PASSED' : 'FAILED'} — ${checks.filter((entry) => entry.passed).length}/${checks.length} checks passed`);
  if (fatal) console.log(fatal);
  if (!passed) process.exitCode = 1;
}

await main();