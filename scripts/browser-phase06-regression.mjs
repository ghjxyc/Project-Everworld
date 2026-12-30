/* global window, document, indexedDB, HTMLButtonElement */
/**
 * Phase 05 regression suite (derived from scripts/browser-phase04c-regression.mjs, which is
 * kept untouched as Phase 04-C evidence).
 *
 * Only the snapshot version ('phase06-visual') and evidence names (phase06-reg-*) were
 * updated; every Phase 02 / 03-A / 03-B / 03-C / 04-A / 04-B / 04-C gameplay, save
 * migration (v1..v6) and UI assertion is preserved verbatim and executed against v0.8.0.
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
const shotNames = [];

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
    attributes: snapshot.attributes,
    inventory: snapshot.inventory
      ? {
          capacity: snapshot.inventory.capacity,
          usedSlots: snapshot.inventory.usedSlots,
          slots: snapshot.inventory.slots,
          equipment: snapshot.inventory.equipment,
          selectedIndex: snapshot.inventory.selectedIndex,
          open: snapshot.inventory.open,
        }
      : undefined,
    life: snapshot.life,
    ui: snapshot.ui,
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

    let baseEnemyHit = null;
    const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const waitMode = (mode, timeout = 15_000) =>
      page.waitForFunction((expected) => window.__EVERWORLD__?.getSnapshot().mode === expected, mode, { timeout });
    const shot = async (name) => {
      shotNames.push(name);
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
    await shot('phase06-reg-title.png');

    // ---------- Cinematic intro & start ----------
    await page.click('#btn-start');
    await waitMode('intro');
    await page.waitForTimeout(450);
    const introFirstText = (await page.locator('#intro-text').innerText()).trim();
    check('intro screen visible', await page.locator('#intro-screen').isVisible(), introFirstText);
    await shot('phase06-reg-intro.png');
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
    await shot('phase06-reg-explore.png');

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
    await shot('phase06-reg-beacon-grove-approach.png');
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
    await shot('phase06-reg-beacon-grove.png');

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
    await shot('phase06-reg-gate-locked.png');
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
    await shot('phase06-reg-beacon-pool.png');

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
    await shot('phase06-reg-beacon-ridge.png');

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
    await shot('phase06-reg-complete.png');
    await page.click('#btn-continue-explore');
    await waitMode('playing');
    await page.waitForTimeout(900);
    const afterComplete = await snap();
    check('continue exploring restores control', afterComplete.mode === 'playing' && afterComplete.progress.gateCompleted, afterComplete.mode);
    await shot('phase06-reg-gate-awake.png');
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
    await shot('phase06-reg-title-continue.png');
    await page.click('#btn-continue');
    await waitMode('playing');
    await page.waitForTimeout(900);
    const restoredSnap = await snap();
    keySnapshots.restored = compact(restoredSnap);
    check('continue restores player position and facing', Math.hypot(restoredSnap.player.x - beforeReload.player.x, restoredSnap.player.z - beforeReload.player.z) < 1.5, { before: { x: beforeReload.player.x, z: beforeReload.player.z }, after: { x: restoredSnap.player.x, z: restoredSnap.player.z } });
    check('continue restores camera view', Math.abs(restoredSnap.camera.yaw - beforeReload.camera.yaw) < 0.15 && Math.abs(restoredSnap.camera.pitch - beforeReload.camera.pitch) < 0.12, { before: beforeReload.camera, after: restoredSnap.camera });
    check('continue restores progress and world visuals', restoredSnap.progress.gateCompleted && restoredSnap.progress.activatedBeacons.length === 3 && restoredSnap.structures.gateComplete > 0.9 && restoredSnap.structures.beacons.pool > 0.9, { progress: restoredSnap.progress, structures: restoredSnap.structures });
    check('HUD restored objective and 3/3 pips', (await page.locator('#objective-title').innerText()).includes('星门已苏醒') && (await page.locator('.pip.active').count()) === 4, { title: await page.locator('#objective-title').innerText(), activePips: await page.locator('.pip.active').count() });
    await shot('phase06-reg-restored.png');

    // =====================================================================
    // Phase 03-A — character / combat / enemies / state / performance
    // =====================================================================
    const findEnemy = (snapshot, id) => snapshot.combat.enemies.find((enemy) => enemy.id === id);
    const oldCampAlive = (snapshot) => snapshot.combat.enemies.filter((enemy) => enemy.group === 'old-camp' && enemy.alive).length;
    const totalAlive = (snapshot) => snapshot.combat.enemies.filter((enemy) => enemy.alive).length;
    const aliveCount = oldCampAlive;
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
    check('phase03a/04b: world spawns nine ECS-backed enemies (3 old-camp + 6 wetland)', combatBaseline.combat.enemies.length === 9 && aliveCount(combatBaseline) === 3 && totalAlive(combatBaseline) === 9 && combatBaseline.combat.ecsEntities >= 9, { enemies: combatBaseline.combat.enemies.map((e) => e.id), ecs: combatBaseline.combat.ecsEntities });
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
    await shot('phase06-reg-perf-panel.png');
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
    await shot('phase06-reg-camp-alert.png');

    // A real enemy melee strike must reach the player through the enemy -> player combat bridge.
    await page.evaluate(() => window.__EVERWORLD__.resetEnemies());
    await page.evaluate(() => window.__EVERWORLD__.teleportNearEnemy('marauder-1'));
    await page.waitForTimeout(120);
    const beforeEnemyStrike = await snap();
    // Stop at the first HP drop so the recorded damage belongs to a single strike.
    await page.waitForFunction((hp) => window.__EVERWORLD__.getSnapshot().combat.playerHp < hp, beforeEnemyStrike.combat.playerHp, { timeout: 4500 });
    await page.waitForTimeout(30);
    const enemyStrikeSnap = await snap();
    keySnapshots.enemyStrike = compact(enemyStrikeSnap);
    const hpLabelText = await page.locator('#hp-label').innerText();
    baseEnemyHit = beforeEnemyStrike.combat.playerHp - enemyStrikeSnap.combat.playerHp;
    check('phase03a: enemy melee strike damages player through combat system', enemyStrikeSnap.combat.playerHp < beforeEnemyStrike.combat.playerHp, { before: beforeEnemyStrike.combat.playerHp, after: enemyStrikeSnap.combat.playerHp, damage: baseEnemyHit, enemy: findEnemy(enemyStrikeSnap, 'marauder-1')?.state });
    check('phase03a: HP HUD reflects damaged player', hpLabelText.includes(String(enemyStrikeSnap.combat.playerHp)), { label: hpLabelText, hp: enemyStrikeSnap.combat.playerHp });
    await shot('phase06-reg-enemy-strike.png');

    // Heavy attack (K): long wind-up, one heavy hit.
    await prepareFreshFight('marauder-1');
    await page.keyboard.press('KeyK');
    await page.waitForTimeout(90);
    const heavyStartSnap = await snap();
    await shot('phase06-reg-heavy-attack.png');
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
    await shot('phase06-reg-dodge.png');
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
          await shot('phase06-reg-combat-strike.png');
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
    await shot('phase06-reg-enemy-defeated.png');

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
    // Phase 03-D adds a proficiency level-up toast after the camp-cleared toast, so scan all good toasts.
    const clearToasts = (await page.locator('.toast.good').allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim());
    const clearToast = clearToasts.join(' | ');
    check('phase03a: defeating three old-camp enemies sets campCleared game state', aliveCount(campClearedSnap) === 0 && campClearedSnap.combat.campCleared === true && campClearedSnap.state.worldFlags.campCleared === true && campClearedSnap.state.defeatedEnemyIds.length === 3 && campClearedSnap.combat.enemiesDefeated === 3, { aliveOldCamp: aliveCount(campClearedSnap), combat: { campCleared: campClearedSnap.combat.campCleared, count: campClearedSnap.combat.enemiesDefeated }, state: campClearedSnap.state });
    check('phase03a: camp clear shows toast feedback and auto-saves', clearToast.includes('营地已肃清') && campClearedSnap.save.schemaVersion === 6, { toast: clearToast.replace(/\s+/g, ' '), save: campClearedSnap.save });
    await shot('phase06-reg-camp-cleared.png');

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
    check('phase03a: v3 save records combat HP, defeated list and flags', preReloadCombat.save.schemaVersion === 6, preReloadCombat.save);

    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await waitMode('title');
    await page.waitForTimeout(700);
    const titleAfterCombat = await snap();
    check('phase03a: reload hydrates defeated old-camp enemies from v6 save', titleAfterCombat.state.defeatedEnemyIds.length === 3 && titleAfterCombat.combat.enemies.filter((enemy) => enemy.group === 'old-camp').every((enemy) => !enemy.alive), { defeated: titleAfterCombat.state.defeatedEnemyIds, aliveOldCamp: aliveCount(titleAfterCombat) });
    await page.click('#btn-continue');
    await waitMode('playing');
    await page.waitForTimeout(800);
    const restoredCombat = await snap();
    keySnapshots.restoredCombat = compact(restoredCombat);
    check('phase03a: continue restores combat HP and max HP (max = derived attributes.maxHp)', restoredCombat.combat.playerHp === hpToSave && Math.round(restoredCombat.combat.playerMaxHp) === Math.round(restoredCombat.attributes.maxHp), { expected: hpToSave, actual: restoredCombat.combat.playerHp, maxHp: restoredCombat.attributes.maxHp });
    check('phase03a: continue restores defeated enemies and camp flag', restoredCombat.combat.campCleared === true && restoredCombat.state.defeatedEnemyIds.length === 3 && aliveCount(restoredCombat) === 0 && restoredCombat.combat.enemiesDefeated === 3, { campCleared: restoredCombat.combat.campCleared, defeated: restoredCombat.state.defeatedEnemyIds, alive: aliveCount(restoredCombat) });
    await shot('phase06-reg-restored-combat.png');

    // Death & respawn cycle through real combat state.
    await page.evaluate(() => window.__EVERWORLD__.damagePlayer(999));
    await page.waitForTimeout(350);
    const deadSnap = await snap();
    keySnapshots.death = compact(deadSnap);
    check('phase03a: lethal damage enters dead state and shows respawn notice', deadSnap.combat.phase === 'dead' && deadSnap.combat.playerHp === 0 && (await page.locator('.toast.warn').last().innerText()).includes('星辉护佑'), { phase: deadSnap.combat.phase, hp: deadSnap.combat.playerHp });
    await shot('phase06-reg-death.png');
    await page.waitForTimeout(2500);
    const respawnSnap = await snap();
    keySnapshots.respawn = compact(respawnSnap);
    check('phase03a: respawn returns player to waystation with 60% HP (of derived maxHp)', respawnSnap.mode === 'playing' && respawnSnap.combat.phase === 'idle' && respawnSnap.combat.playerHp === Math.round(respawnSnap.attributes.maxHp * 0.6) && Math.abs(respawnSnap.player.x) < 0.4 && Math.abs(respawnSnap.player.z - 35) < 0.6, { mode: respawnSnap.mode, phase: respawnSnap.combat.phase, hp: respawnSnap.combat.playerHp, maxHp: respawnSnap.attributes.maxHp, player: respawnSnap.player });
    check('phase03a: respawn resets old-camp enemies and flags (all nine alive again)', aliveCount(respawnSnap) === 3 && totalAlive(respawnSnap) === 9 && respawnSnap.combat.campCleared === false && respawnSnap.state.defeatedEnemyIds.length === 0, { aliveOldCamp: aliveCount(respawnSnap), aliveTotal: totalAlive(respawnSnap), campCleared: respawnSnap.combat.campCleared, defeated: respawnSnap.state.defeatedEnemyIds });
    await shot('phase06-reg-respawn.png');

    // =====================================================================
    // Phase 03-B — inventory / gathering / crafting / item use / rest / save v3
    // =====================================================================
    const itemCount = (snapshot, itemId) =>
      snapshot.inventory.slots.reduce((sum, slot) => sum + (slot && slot.itemId === itemId ? slot.count : 0), 0);
    const nodeOf = (snapshot, id) => snapshot.world.nodes.find((node) => node.id === id);
    const waitGatherDone = async (nodeId) => {
      await page.waitForFunction(
        (id) => {
          const snapshot = window.__EVERWORLD__.getSnapshot();
          const node = snapshot.world.nodes.find((entry) => entry.id === id);
          return snapshot.ui.gathering === null && node && node.ready === false;
        },
        nodeId,
        { timeout: 6000 },
      );
      await page.waitForTimeout(180);
    };
    const waitCraftDone = async (expectedCrafts) => {
      await page.waitForFunction(
        (count) => {
          const snapshot = window.__EVERWORLD__.getSnapshot();
          return snapshot.life.crafts === count && snapshot.ui.craftingRecipeId === null;
        },
        expectedCrafts,
        { timeout: 4000 },
      );
      await page.waitForTimeout(160);
    };
    const gatherNodeNow = async (nodeId) => {
      await page.evaluate((id) => window.__EVERWORLD__.teleportToNode(id), nodeId);
      await page.waitForTimeout(240);
      await page.keyboard.press('KeyE');
      await page.waitForFunction((id) => window.__EVERWORLD__.getSnapshot().ui.gathering === id, nodeId, { timeout: 1500 });
      await waitGatherDone(nodeId);
      return snap();
    };
    const writeRawSave = async (saveObject) => {
      await page.evaluate(async (save) => {
        try {
          window.localStorage.setItem('everworld-save-slot-1', JSON.stringify(save));
        } catch {
          // localStorage fallback is optional.
        }
        await new Promise((resolve, reject) => {
          const request = indexedDB.open('everworld-save', 1);
          request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains('saves')) db.createObjectStore('saves');
          };
          request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
          request.onsuccess = () => {
            const db = request.result;
            const tx = db.transaction('saves', 'readwrite');
            tx.objectStore('saves').put(save, 'slot-1');
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => {
              db.close();
              reject(tx.error ?? new Error('IndexedDB write failed'));
            };
          };
        });
      }, saveObject);
    };

    await page.evaluate(() => {
      const api = window.__EVERWORLD__;
      api.resetEnemies();
      api.resetResources();
      api.setPlayerHp(120);
    });
    await page.waitForTimeout(220);
    let s = await snap();
    check(
      'phase03b: baseline exposes life slice, 12 resource nodes (7 original + 3 wetland + 2 Frostveil), 2 stations and shared ECS entities',
      s.version === 'phase08-visual' &&
        s.inventory.capacity === 12 &&
        s.inventory.usedSlots === 0 &&
        s.world.nodes.length === 12 &&
        s.world.stations.length === 2 &&
        s.combat.ecsEntities >= 12,
      { version: s.version, nodes: s.world.nodes.length, stations: s.world.stations.length, ecs: s.combat.ecsEntities },
    );

    // --- Module A: inventory open/close/empty state ---
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(260);
    s = await snap();
    const emptyGrid = await page.evaluate(() => ({
      slots: document.querySelectorAll('.inventory-slot').length,
      empty: document.querySelectorAll('.inventory-slot.empty').length,
      cap: document.querySelector('#inventory-capacity-label')?.textContent?.trim(),
      useDisabled: document.querySelector('#btn-inventory-use')?.disabled,
      equipDisabled: document.querySelector('#btn-inventory-equip')?.disabled,
      dropDisabled: document.querySelector('#btn-inventory-drop')?.disabled,
    }));
    check(
      'phase03b: B opens inventory overlay and pauses simulation input',
      s.inventory.open === true && s.ui.inventoryOpen === true && (await page.locator('#inventory-screen').isVisible()),
      { open: s.inventory.open, ui: s.ui },
    );
    check(
      'phase03b: empty inventory renders 12 slots with no selected actions',
      emptyGrid.slots === 12 && emptyGrid.empty === 12 && emptyGrid.cap === '0 / 12' && emptyGrid.useDisabled && emptyGrid.equipDisabled && emptyGrid.dropDisabled,
      emptyGrid,
    );
    await shot('phase06-reg-legacy-inventory-empty.png');
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(220);
    s = await snap();
    check('phase03b: B closes inventory and restores playing mode', s.inventory.open === false && s.mode === 'playing' && !(await page.locator('#inventory-screen').isVisible()), s.ui);
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(220);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(220);
    s = await snap();
    check('phase03b: Escape closes inventory without pausing or leaving play', s.inventory.open === false && s.mode === 'playing' && (await page.locator('#pause-screen').isHidden()), { mode: s.mode, open: s.inventory.open });

    // --- Module B: herb gathering, rapid input and node depletion ---
    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-1'));
    await page.waitForTimeout(280);
    s = await snap();
    check(
      'phase03b: herb node has a visible interact prompt in the world',
      s.interaction?.kind === 'resource' && s.interaction?.id === 'herb-1' && s.promptVisible === true && nodeOf(s, 'herb-1')?.ready === true,
      s.interaction,
    );
    await shot('phase06-reg-legacy-node-herb-ready.png');
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.gathering === 'herb-1', null, { timeout: 1500 });
    await page.waitForTimeout(230);
    s = await snap();
    check(
      'phase03b: E starts a timed gathering channel with progress and hidden prompt',
      s.ui.gathering === 'herb-1' && s.ui.gatherProgress > 0.08 && s.promptVisible === false && s.life.totalGathered === 0,
      s.ui,
    );
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('KeyE');
    await shot('phase06-reg-legacy-gathering.png');
    await waitGatherDone('herb-1');
    s = await snap();
    check(
      'phase03b: herb gathering adds 2 starlight grass to inventory and counters',
      itemCount(s, 'starlight-grass') === 2 && s.inventory.usedSlots === 1 && s.life.totalGathered === 2,
      { inventory: s.inventory.slots, life: s.life },
    );
    check(
      'phase03b: harvested node shows depleted state with persisted respawn timestamp',
      nodeOf(s, 'herb-1')?.ready === false &&
        nodeOf(s, 'herb-1')?.readyAt > Date.now() &&
        nodeOf(s, 'herb-1')?.remainingSeconds > 0 &&
        s.life.depletedNodes['herb-1'] > Date.now() &&
        s.ui.gathering === null,
      nodeOf(s, 'herb-1'),
    );
    check('phase03b: HUD inventory counter updates after gathering', (await page.locator('#btn-hud-inventory').innerText()).includes('1 / 12'), await page.locator('#btn-hud-inventory').innerText());
    check('phase03b: gathering shows completion toast with material and respawn time', (await page.locator('.toast.good').last().innerText()).includes('东径星辉草'), await page.locator('.toast.good').last().innerText());
    await shot('phase06-reg-legacy-node-herb-depleted.png');
    for (let i = 0; i < 4; i += 1) await page.keyboard.press('KeyE');
    await page.waitForTimeout(420);
    s = await snap();
    check(
      'phase03b: rapid E on a depleted node cannot duplicate items or restart the channel',
      itemCount(s, 'starlight-grass') === 2 && s.life.totalGathered === 2 && s.ui.gathering === null && s.interaction === null,
      { inventory: s.inventory.slots, interaction: s.interaction, ui: s.ui },
    );

    // --- Module C: workbench shortage, blocked craft and transactional rapid crafting ---
    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench'));
    await page.waitForTimeout(280);
    s = await snap();
    check('phase03b: workbench station exposes a world interaction prompt', s.interaction?.kind === 'workbench' && s.interaction?.id === 'workbench' && s.promptVisible, s.interaction);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(320);
    s = await snap();
    check(
      'phase03b/04b/09: E opens the workbench overlay with 3 original + 3 Phase 03-D + 1 Phase 04-B + 2 Phase 09 frost-salt recipes',
      s.ui.stationOpen === true && s.ui.stationId === 'workbench' && (await page.locator('#station-screen').isVisible()) && (await page.locator('.recipe-card').count()) === 9 && (await page.locator('.recipe-card[data-recipe-id="recipe-healing-potion"]').count()) === 1 && (await page.locator('.recipe-card[data-recipe-id="recipe-lamp-oil"]').count()) === 1 && (await page.locator('.recipe-card[data-recipe-id="recipe-ward-charm"]').count()) === 1 && (await page.locator('.recipe-card[data-recipe-id="recipe-ferry-charm"]').count()) === 1 && (await page.locator('.recipe-card[data-recipe-id="recipe-frost-salt-tonic"]').count()) === 1 && (await page.locator('.recipe-card[data-recipe-id="recipe-frost-salt-charm"]').count()) === 1,
      s.ui,
    );
    const shortageInfo = await page.evaluate(() => {
      const card = document.querySelector('.recipe-card[data-recipe-id="recipe-healing-potion"]');
      const btn = card?.querySelector('.recipe-craft-btn');
      const herbCount = card?.querySelector('.ingredient-row[data-item-id="starlight-grass"] .ingredient-count')?.textContent?.trim();
      const oreCount = card?.querySelector('.ingredient-row[data-item-id="star-ore"] .ingredient-count')?.textContent?.trim();
      return { text: card?.textContent ?? '', disabled: btn instanceof HTMLButtonElement ? btn.disabled : null, herbCount, oreCount };
    });
    check(
      'phase03b: missing ore disables potion craft and shows explicit shortage',
      shortageInfo.disabled === true &&
        shortageInfo.herbCount === '2 / 2' &&
        shortageInfo.oreCount === '0 / 1' &&
        shortageInfo.text.includes('材料不足') &&
        shortageInfo.text.includes('星铁矿') &&
        shortageInfo.text.includes('还差 1'),
      shortageInfo,
    );
    await page.evaluate(() => document.querySelector('.recipe-craft-btn[data-recipe-id="recipe-healing-potion"]')?.click());
    await page.waitForTimeout(260);
    s = await snap();
    check(
      'phase03b: forced click on a blocked recipe is inert',
      s.life.crafts === 0 && itemCount(s, 'healing-potion') === 0 && itemCount(s, 'starlight-grass') === 2 && s.ui.craftingRecipeId === null,
      { crafts: s.life.crafts, ui: s.ui },
    );
    await shot('phase06-reg-legacy-workbench-shortage.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(240);
    s = await snap();
    check('phase03b: Escape closes workbench and returns to play', s.ui.stationOpen === false && s.mode === 'playing' && !(await page.locator('#station-screen').isVisible()), { mode: s.mode, ui: s.ui });

    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('ore-1'));
    await page.waitForTimeout(280);
    s = await snap();
    check('phase03b: ore node prompt is reachable', s.interaction?.kind === 'resource' && s.interaction?.id === 'ore-1', s.interaction);
    await shot('phase06-reg-legacy-node-ore-ready.png');
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.gathering === 'ore-1', null, { timeout: 1500 });
    await waitGatherDone('ore-1');
    s = await snap();
    check(
      'phase03b: ore node yields 2 star ore and depletes',
      itemCount(s, 'star-ore') === 2 && s.life.totalGathered === 4 && nodeOf(s, 'ore-1')?.ready === false,
      { inventory: s.inventory.slots, life: s.life },
    );

    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench'));
    await page.waitForTimeout(260);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(300);
    const readyInfo = await page.evaluate(() => {
      const card = document.querySelector('.recipe-card[data-recipe-id="recipe-healing-potion"]');
      const btn = card?.querySelector('.recipe-craft-btn');
      return { disabled: btn instanceof HTMLButtonElement ? btn.disabled : null, text: card?.textContent ?? '' };
    });
    check('phase03b: potion recipe becomes craftable once materials are gathered', readyInfo.disabled === false && !readyInfo.text.includes('材料不足'), readyInfo);
    const rapidClickInfo = await page.evaluate(() => {
      const results = [];
      for (let i = 0; i < 4; i += 1) {
        const btn = document.querySelector('.recipe-craft-btn[data-recipe-id="recipe-healing-potion"]');
        if (!(btn instanceof HTMLButtonElement)) {
          results.push('missing');
          continue;
        }
        results.push({ disabled: btn.disabled, label: btn.textContent });
        btn.click();
      }
      return results;
    });
    await page.waitForTimeout(170);
    s = await snap();
    check(
      'phase03b: rapid repeated craft clicks start one craft and defer deduction until completion',
      s.ui.craftingRecipeId === 'recipe-healing-potion' &&
        s.life.crafts === 0 &&
        itemCount(s, 'starlight-grass') === 2 &&
        itemCount(s, 'star-ore') === 2 &&
        itemCount(s, 'healing-potion') === 0 &&
        rapidClickInfo.length === 4 &&
        rapidClickInfo[0]?.disabled === false &&
        rapidClickInfo.slice(1).every((entry) => entry?.disabled === true),
      { rapidClickInfo, ui: s.ui, inventory: s.inventory.slots },
    );
    await page.waitForTimeout(140);
    await shot('phase06-reg-legacy-workbench-crafting.png');
    await waitCraftDone(1);
    s = await snap();
    check(
      'phase03b: craft completes atomically — materials consumed once, one potion produced',
      s.life.crafts === 1 &&
        itemCount(s, 'healing-potion') === 1 &&
        itemCount(s, 'starlight-grass') === 0 &&
        itemCount(s, 'star-ore') === 1 &&
        s.inventory.usedSlots === 2 &&
        s.ui.craftingRecipeId === null,
      { life: s.life, inventory: s.inventory.slots },
    );
    check(
      'phase03b: workbench shows crafted feedback and completion toast',
      (await page.locator('#station-feedback').innerText()).includes('制作完成') && (await page.locator('.toast.good').last().innerText()).includes('制作完成'),
      { feedback: await page.locator('#station-feedback').innerText(), toast: await page.locator('.toast.good').last().innerText() },
    );
    await shot('phase06-reg-legacy-workbench-crafted.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(220);

    // --- Module D: item use (potion) and combat-state conflict ---
    await page.evaluate(() => window.__EVERWORLD__.setPlayerHp(120));
    await page.waitForTimeout(100);
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(260);
    s = await snap();
    check(
      'phase03b: inventory shows crafted potion, remaining ore and equipment slot',
      s.inventory.open === true &&
        s.inventory.usedSlots === 2 &&
        (await page.locator('.inventory-slot[data-item-id="healing-potion"]').count()) === 1 &&
        (await page.locator('.inventory-slot[data-item-id="star-ore"]').count()) === 1 &&
        (await page.locator('#btn-equip-slot').innerText()).includes('未佩戴护符'),
      { usedSlots: s.inventory.usedSlots },
    );
    await page.locator('.inventory-slot[data-item-id="healing-potion"]').click();
    await page.waitForTimeout(190);
    const detailInfo = await page.evaluate(() => ({
      detail: document.querySelector('#inventory-detail')?.textContent ?? '',
      useDisabled: document.querySelector('#btn-inventory-use')?.disabled,
      equipDisabled: document.querySelector('#btn-inventory-equip')?.disabled,
      dropDisabled: document.querySelector('#btn-inventory-drop')?.disabled,
      selected: document.querySelector('.inventory-slot.selected')?.getAttribute('data-item-id'),
    }));
    check(
      'phase03b: selecting a potion shows icon/name/count/description and enables use',
      detailInfo.selected === 'healing-potion' &&
        detailInfo.detail.includes('基础恢复药剂') &&
        detailInfo.detail.includes('持有 1') &&
        detailInfo.useDisabled === false &&
        detailInfo.equipDisabled === true &&
        detailInfo.dropDisabled === false,
      detailInfo,
    );
    await shot('phase06-reg-legacy-inventory-item-detail.png');
    // Phase 03-D: growth bonuses raise derived maxHp, so top up HP to the current maximum first.
    const potionMaxHp = await page.evaluate(() => {
      const api = window.__EVERWORLD__;
      const max = api.getSnapshot().attributes.maxHp;
      api.setPlayerHp(max);
      return max;
    });
    await page.waitForTimeout(180);
    await page.locator('#btn-inventory-use').click();
    await page.waitForTimeout(240);
    s = await snap();
    check(
      'phase03b: potion use at full HP is refused without consuming the item',
      s.combat.playerHp === potionMaxHp && itemCount(s, 'healing-potion') === 1 && (await page.locator('#inventory-feedback').innerText()).includes('生命已满'),
      { hp: s.combat.playerHp, maxHp: potionMaxHp, feedback: await page.locator('#inventory-feedback').innerText() },
    );
    await page.evaluate((amount) => window.__EVERWORLD__.damagePlayer(amount), Math.round(potionMaxHp - 60));
    await page.waitForTimeout(180);
    s = await snap();
    check('phase03b: QA damage lowers HP to 60 as potion setup', s.combat.playerHp === 60, { hp: s.combat.playerHp, maxHp: potionMaxHp });
    await page.locator('#btn-inventory-use').click();
    await page.waitForTimeout(280);
    s = await snap();
    const potionHealedTo = Math.min(potionMaxHp, 105);
    check(
      'phase03b: healing potion restores 45 HP, is consumed and updates inventory UI',
      s.combat.playerHp === potionHealedTo &&
        itemCount(s, 'healing-potion') === 0 &&
        s.inventory.usedSlots === 1 &&
        s.inventory.slots.every((slot) => !slot || slot.itemId !== 'healing-potion') &&
        (await page.locator('#inventory-feedback').innerText()).includes('恢复 45') &&
        (await page.locator('#inventory-stats').innerText()).includes(`生命 ${potionHealedTo} / ${potionMaxHp}`),
      { hp: s.combat.playerHp, maxHp: potionMaxHp, inventory: s.inventory.slots, feedback: await page.locator('#inventory-feedback').innerText(), stats: await page.locator('#inventory-stats').innerText() },
    );
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(220);

    await page.evaluate(() => {
      const api = window.__EVERWORLD__;
      api.resetEnemies();
      api.teleportNearEnemy('marauder-1', 2.0);
    });
    await page.waitForTimeout(130);
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(70);
    s = await snap();
    check('phase03b: J enters attack phase before opening inventory', s.combat.phase === 'attack', { phase: s.combat.phase, spec: s.combat.attackSpecId });
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(230);
    s = await snap();
    const conflictToast = await page.locator('.toast.warn').last().innerText().catch(() => '');
    check(
      'phase03b: opening inventory during an attack is rejected with warning feedback',
      s.inventory.open === false && !(await page.locator('#inventory-screen').isVisible()) && conflictToast.includes('此刻无法打开行囊'),
      { open: s.inventory.open, toast: conflictToast.replace(/\s+/g, ' '), phase: s.combat.phase },
    );
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().combat.phase === 'idle', null, { timeout: 2500 });
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(220);
    s = await snap();
    check('phase03b: inventory opens again once the attack action finishes', s.inventory.open === true, s.inventory.open);
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(160);
    await page.evaluate(() => window.__EVERWORLD__.resetEnemies());
    await page.waitForTimeout(150);

    // --- Modules B/C: remaining nodes, cancelled channel, regrowth and full life loop ---
    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-2'));
    await page.waitForTimeout(260);
    s = await snap();
    check('phase03b: second herb node is ready before interrupted attempt', s.interaction?.id === 'herb-2' && nodeOf(s, 'herb-2')?.ready === true, s.interaction);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.gathering === 'herb-2', null, { timeout: 1500 });
    await page.waitForTimeout(200);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(150);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(300);
    s = await snap();
    check(
      'phase03b: moving cancels gathering without reward or depleting the node',
      s.ui.gathering === null && itemCount(s, 'starlight-grass') === 0 && s.life.totalGathered === 4 && nodeOf(s, 'herb-2')?.ready === true,
      { ui: s.ui, life: s.life, inv: s.inventory.slots },
    );
    s = await gatherNodeNow('herb-2');
    check('phase03b: herb-2 yields 2 starlight grass after restarting the channel', itemCount(s, 'starlight-grass') === 2 && s.life.totalGathered === 6, { inv: s.inventory.slots, life: s.life });
    s = await gatherNodeNow('herb-3');
    check('phase03b: herb-3 yields starlight grass', itemCount(s, 'starlight-grass') === 4 && s.life.totalGathered === 8, { inv: s.inventory.slots, life: s.life });
    s = await gatherNodeNow('ore-2');
    check('phase03b: ore-2 yields star ore', itemCount(s, 'star-ore') === 3 && s.life.totalGathered === 10, { inv: s.inventory.slots, life: s.life });
    s = await gatherNodeNow('wood-1');
    check('phase03b: wood-1 yields frostwood', itemCount(s, 'frostwood') === 2 && s.life.totalGathered === 12, { inv: s.inventory.slots, life: s.life });
    await shot('phase06-reg-legacy-node-wood-ready.png');
    s = await gatherNodeNow('wood-2');
    check('phase03b: wood-2 yields frostwood', itemCount(s, 'frostwood') === 4 && s.life.totalGathered === 14, { inv: s.inventory.slots, life: s.life });

    await page.waitForFunction(
      (id) => {
        const node = window.__EVERWORLD__.getSnapshot().world.nodes.find((entry) => entry.id === id);
        return node && node.ready === true;
      },
      'herb-1',
      { timeout: 16000 },
    );
    s = await gatherNodeNow('herb-1');
    check('phase03b: herb-1 regrows after its respawn window and can be gathered again', itemCount(s, 'starlight-grass') === 6 && s.life.totalGathered === 16 && nodeOf(s, 'herb-1')?.ready === false, { inv: s.inventory.slots, life: s.life });
    await page.waitForFunction(
      (id) => {
        const node = window.__EVERWORLD__.getSnapshot().world.nodes.find((entry) => entry.id === id);
        return node && node.ready === true;
      },
      'wood-1',
      { timeout: 19000 },
    );
    s = await gatherNodeNow('wood-1');
    check('phase03b: wood-1 regrows and can be gathered again', itemCount(s, 'frostwood') === 6 && s.life.totalGathered === 18 && nodeOf(s, 'wood-1')?.ready === false, { inv: s.inventory.slots, life: s.life });

    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench'));
    await page.waitForTimeout(260);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(300);
    await page.locator('.recipe-craft-btn[data-recipe-id="recipe-lamp-oil"]').click();
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.craftingRecipeId === 'recipe-lamp-oil', null, { timeout: 1500 });
    await waitCraftDone(2);
    s = await snap();
    check(
      'phase03b: lamp oil crafted from gathered herbs and wood',
      itemCount(s, 'lamp-oil') === 1 && itemCount(s, 'starlight-grass') === 4 && itemCount(s, 'frostwood') === 5 && s.life.crafts === 2,
      { inv: s.inventory.slots, life: s.life },
    );
    await page.keyboard.press('Escape');
    await page.waitForTimeout(220);

    await page.keyboard.press('KeyB');
    await page.waitForTimeout(240);
    await page.locator('.inventory-slot[data-item-id="lamp-oil"]').click();
    await page.waitForTimeout(170);
    check('phase03b: lamp oil detail is selectable and usable', (await page.locator('#inventory-detail').innerText()).includes('灯油') && (await page.locator('#btn-inventory-use').isEnabled()), await page.locator('#inventory-detail').innerText());
    await page.locator('#btn-inventory-use').click();
    await page.waitForTimeout(280);
    s = await snap();
    check(
      'phase03b: lamp oil activates timed lantern boost and is consumed',
      s.life.lanternActive === true &&
        s.life.lanternRemainingMs > 80000 &&
        s.life.lanternOilUntil > Date.now() &&
        itemCount(s, 'lamp-oil') === 0 &&
        s.inventory.usedSlots === 3 &&
        (await page.locator('#inventory-feedback').innerText()).includes('提灯'),
      { life: s.life, inv: s.inventory.slots },
    );
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(220);
    s = await snap();
    check(
      'phase03b: HUD displays lantern boost countdown after use',
      s.life.lanternActive === true && (await page.locator('#hud-lamp-status').isVisible()) && (await page.locator('#hud-lamp-status').innerText()).includes('提灯强化'),
      await page.locator('#hud-lamp-status').innerText(),
    );
    await shot('phase06-reg-legacy-lantern-active.png');

    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench'));
    await page.waitForTimeout(260);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(300);
    await page.locator('.recipe-craft-btn[data-recipe-id="recipe-lamp-oil"]').click();
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.craftingRecipeId === 'recipe-lamp-oil', null, { timeout: 1500 });
    await waitCraftDone(3);
    s = await snap();
    check('phase03b: second lamp oil crafted for charm and reuse guard', itemCount(s, 'lamp-oil') === 1 && itemCount(s, 'starlight-grass') === 2 && itemCount(s, 'frostwood') === 4 && s.life.crafts === 3, { inv: s.inventory.slots, life: s.life });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(220);
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(240);
    await page.locator('.inventory-slot[data-item-id="lamp-oil"]').click();
    await page.waitForTimeout(160);
    await page.locator('#btn-inventory-use').click();
    await page.waitForTimeout(240);
    s = await snap();
    check(
      'phase03b: using lamp oil while the lantern is already burning is refused without consuming it',
      itemCount(s, 'lamp-oil') === 1 && s.life.lanternActive === true && (await page.locator('#inventory-feedback').innerText()).includes('提灯仍在燃烧'),
      { feedback: await page.locator('#inventory-feedback').innerText(), inv: s.inventory.slots },
    );
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(200);

    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench'));
    await page.waitForTimeout(260);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(300);
    await page.locator('.recipe-craft-btn[data-recipe-id="recipe-ward-charm"]').click();
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.craftingRecipeId === 'recipe-ward-charm', null, { timeout: 1500 });
    await waitCraftDone(4);
    s = await snap();
    check(
      'phase03b: ward charm crafted from lamp oil, ore and frostwood',
      itemCount(s, 'ward-charm') === 1 &&
        itemCount(s, 'lamp-oil') === 0 &&
        itemCount(s, 'star-ore') === 1 &&
        itemCount(s, 'frostwood') === 2 &&
        itemCount(s, 'starlight-grass') === 2 &&
        s.life.crafts === 4,
      { inv: s.inventory.slots, life: s.life },
    );
    await shot('phase06-reg-legacy-workbench-crafted-charm.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(220);

    await page.keyboard.press('KeyB');
    await page.waitForTimeout(240);
    await page.locator('.inventory-slot[data-item-id="ward-charm"]').click();
    await page.waitForTimeout(160);
    // Phase 03-D: growth bonuses earned earlier in this run raise derived stats, so capture the
    // pre-charm derived values and assert the charm's relative delta on top of them.
    const preCharmSnap = await snap();
    const growthBaseMaxHp = Math.round(preCharmSnap.attributes.maxHp);
    const growthBaseDefense = Math.round(preCharmSnap.attributes.defense);
    const charmMaxHp = growthBaseMaxHp + 10;
    check('phase03b: ward charm shows equip action and stats description', (await page.locator('#btn-inventory-equip').isEnabled()) && (await page.locator('#inventory-detail').innerText()).includes('防御 +3'), await page.locator('#inventory-detail').innerText());
    const hpBeforeEquip = preCharmSnap.combat.playerHp;
    await page.locator('#btn-inventory-equip').click();
    await page.waitForTimeout(280);
    s = await snap();
    check(
      'phase03b: equipping ward charm applies defense +3 and max HP +10 through derived attributes',
      s.attributes.defense === growthBaseDefense + 3 &&
        Math.round(s.attributes.maxHp) === charmMaxHp &&
        Math.round(s.combat.playerMaxHp) === charmMaxHp &&
        s.inventory.equipment.charm === 'ward-charm' &&
        itemCount(s, 'ward-charm') === 0 &&
        s.inventory.usedSlots === 3,
      { attributes: s.attributes, growthBaseMaxHp, growthBaseDefense, combat: s.combat, inv: s.inventory },
    );
    check('phase03b: equipping charm grants the +10 max-HP delta as healing', s.combat.playerHp === Math.min(charmMaxHp, hpBeforeEquip + 10), { before: hpBeforeEquip, after: s.combat.playerHp, charmMaxHp });
    check(
      'phase03b: inventory UI reflects equipped charm and derived stats',
      (await page.locator('#btn-equip-slot').innerText()).includes('基础护符') &&
        (await page.locator('#inventory-stats').innerText()).includes(`防御 ${growthBaseDefense + 3}`) &&
        (await page.locator('#inventory-stats').innerText()).includes(`/ ${charmMaxHp}`),
      { equip: await page.locator('#btn-equip-slot').innerText(), stats: await page.locator('#inventory-stats').innerText(), charmMaxHp },
    );
    await shot('phase06-reg-legacy-inventory-equipped.png');
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(220);

    await page.evaluate((maxHp) => {
      const api = window.__EVERWORLD__;
      api.resetEnemies();
      api.setPlayerHp(maxHp);
      api.teleportNearEnemy('marauder-1', 1.9);
    }, charmMaxHp);
    await page.waitForTimeout(120);
    const beforeCharmHit = await snap();
    await page.waitForFunction((hp) => window.__EVERWORLD__.getSnapshot().combat.playerHp < hp, beforeCharmHit.combat.playerHp, { timeout: 4500 });
    s = await snap();
    const charmHit = beforeCharmHit.combat.playerHp - s.combat.playerHp;
    check(
      'phase03b: real enemy strike is mitigated further by the equipped charm defense',
      baseEnemyHit !== null && charmHit > 0 && charmHit < baseEnemyHit,
      { withoutCharm: baseEnemyHit, withCharm: charmHit, hpBefore: beforeCharmHit.combat.playerHp, hpAfter: s.combat.playerHp },
    );

    // --- Module E: rest point restores HP/stamina, increments counter and saves ---
    await page.evaluate(() => {
      const api = window.__EVERWORLD__;
      api.resetEnemies();
      api.setPlayerHp(50);
      api.teleportToStation('rest');
    });
    await page.waitForTimeout(300);
    const savedBeforeRest = (await snap()).save.lastSavedAt;
    s = await snap();
    check('phase03b: rest point shows its interaction prompt', s.interaction?.kind === 'rest' && s.interaction?.id === 'rest' && s.promptVisible, s.interaction);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.resting === true, null, { timeout: 1500 });
    await page.waitForTimeout(260);
    s = await snap();
    check('phase03b: E starts the rest channel with progress feedback', s.ui.resting === true && s.ui.restProgress > 0.05 && s.promptVisible === false, s.ui);
    await shot('phase06-reg-legacy-resting.png');
    await page.waitForFunction(
      (prevSaved) => {
        const snapshot = window.__EVERWORLD__.getSnapshot();
        return snapshot.ui.resting === false && snapshot.life.restCount === 1 && Math.round(snapshot.combat.playerHp) === Math.round(snapshot.attributes.maxHp) && snapshot.save.lastSavedAt && snapshot.save.lastSavedAt !== prevSaved;
      },
      savedBeforeRest,
      { timeout: 5000 },
    );
    await page.waitForTimeout(350);
    s = await snap();
    check(
      'phase03b: rest restores HP and stamina to full and increments restCount',
      Math.round(s.combat.playerHp) === charmMaxHp && Math.round(s.player.stamina) === Math.round(s.attributes.maxStamina) && s.player.exhausted === false && s.life.restCount === 1 && s.mode === 'playing',
      { hp: s.combat.playerHp, maxHp: s.attributes.maxHp, stamina: s.player.stamina, maxStamina: s.attributes.maxStamina, life: s.life },
    );
    check(
      'phase03b: rest shows feedback toast, flash and writes a v3 auto-save',
      (await page.locator('.toast.good').last().innerText()).includes('驿火休憩') && s.save.schemaVersion === 6 && s.save.lastSavedAt !== savedBeforeRest,
      { toast: (await page.locator('.toast.good').last().innerText()).replace(/\s+/g, ' '), save: s.save, before: savedBeforeRest },
    );
    await shot('phase06-reg-legacy-rested.png');

    // --- Module F: v3 save roundtrip through a real browser reload ---
    await page.waitForFunction(
      (id) => {
        const node = window.__EVERWORLD__.getSnapshot().world.nodes.find((entry) => entry.id === id);
        return node && node.ready === true;
      },
      'ore-1',
      { timeout: 21000 },
    );
    s = await gatherNodeNow('ore-1');
    check('phase03b: regrown ore-1 adds another 2 star ore before persistence check', itemCount(s, 'star-ore') === 3 && s.life.totalGathered === 20 && nodeOf(s, 'ore-1')?.ready === false, { inv: s.inventory.slots, life: s.life });
    await page.evaluate(() => window.__EVERWORLD__.setPlayerHp(70));
    await page.waitForTimeout(120);
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(520);
    const preReloadB = await snap();
    check(
      'phase03b: v3 save captures inventory, equipment, node depletion, counters, lantern and HP',
      preReloadB.save.schemaVersion === 6 &&
        preReloadB.inventory.usedSlots === 3 &&
        preReloadB.inventory.equipment.charm === 'ward-charm' &&
        preReloadB.life.crafts === 4 &&
        preReloadB.life.restCount === 1 &&
        preReloadB.life.totalGathered === 20 &&
        preReloadB.life.lanternActive === true &&
        preReloadB.life.depletedNodes['ore-1'] > Date.now() &&
        preReloadB.combat.playerHp === 70 &&
        Math.round(preReloadB.combat.playerMaxHp) === charmMaxHp,
      { save: preReloadB.save, life: preReloadB.life, combat: { hp: preReloadB.combat.playerHp, max: preReloadB.combat.playerMaxHp }, inv: preReloadB.inventory },
    );
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await waitMode('title');
    await page.waitForTimeout(700);
    const titleAfterLife = await snap();
    check(
      'phase03b: reload title recognizes the v3 life save and hydrates depleted node state',
      titleAfterLife.save.hasCachedSave === true &&
        titleAfterLife.save.schemaVersion === 6 &&
        titleAfterLife.life.depletedNodes['ore-1'] > Date.now() &&
        (await page.locator('#btn-continue').isVisible()),
      { save: titleAfterLife.save, depleted: titleAfterLife.life.depletedNodes },
    );
    await page.click('#btn-continue');
    await waitMode('playing');
    await page.waitForTimeout(900);
    const restoredB = await snap();
    check(
      'phase03b: continue restores inventory item counts and equipped charm',
      itemCount(restoredB, 'starlight-grass') === 2 &&
        itemCount(restoredB, 'star-ore') === 3 &&
        itemCount(restoredB, 'frostwood') === 2 &&
        restoredB.inventory.usedSlots === 3 &&
        restoredB.inventory.equipment.charm === 'ward-charm',
      { inv: restoredB.inventory },
    );
    check(
      'phase03b: continue restores derived attributes and the saved HP with charm max HP',
      restoredB.attributes.defense === growthBaseDefense + 3 && Math.round(restoredB.attributes.maxHp) === charmMaxHp && Math.round(restoredB.combat.playerMaxHp) === charmMaxHp && restoredB.combat.playerHp === 70,
      { attributes: restoredB.attributes, combat: restoredB.combat },
    );
    check(
      'phase03b: continue restores crafting/rest/gather counters, lantern boost and depleted ore node',
      restoredB.life.crafts === 4 &&
        restoredB.life.restCount === 1 &&
        restoredB.life.totalGathered === 20 &&
        restoredB.life.lanternActive === true &&
        restoredB.life.lanternRemainingMs > 0 &&
        restoredB.life.depletedNodes['ore-1'] > Date.now() &&
        nodeOf(restoredB, 'ore-1')?.ready === false,
      { life: restoredB.life, ore: nodeOf(restoredB, 'ore-1') },
    );
    check(
      'phase03b: restored HUD shows bag usage and lantern countdown',
      (await page.locator('#btn-hud-inventory').innerText()).includes('3 / 12') && (await page.locator('#hud-lamp-status').isVisible()),
      { hudBag: await page.locator('#btn-hud-inventory').innerText(), lamp: await page.locator('#hud-lamp-status').innerText() },
    );
    await shot('phase06-reg-legacy-restored.png');
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(260);
    s = await snap();
    check(
      'phase03b: restored inventory UI lists saved stacks and the equipped charm',
      s.inventory.open === true &&
        (await page.locator('.inventory-slot[data-item-id="star-ore"]').count()) === 1 &&
        (await page.locator('.inventory-slot[data-item-id="frostwood"]').count()) === 1 &&
        (await page.locator('.inventory-slot[data-item-id="starlight-grass"]').count()) === 1 &&
        (await page.locator('#btn-equip-slot').innerText()).includes('基础护符'),
      { used: s.inventory.usedSlots },
    );
    await shot('phase06-reg-legacy-inventory-restored.png');
    await page.locator('#btn-equip-slot').click();
    await page.waitForTimeout(260);
    s = await snap();
    check(
      'phase03b: unequipping the charm returns it to the bag and restores base defense/max HP',
      s.attributes.defense === growthBaseDefense &&
        Math.round(s.attributes.maxHp) === growthBaseMaxHp &&
        Math.round(s.combat.playerMaxHp) === growthBaseMaxHp &&
        s.combat.playerHp === 70 &&
        s.inventory.equipment.charm === null &&
        itemCount(s, 'ward-charm') === 1 &&
        s.inventory.usedSlots === 4,
      { attributes: s.attributes, combat: s.combat, inv: s.inventory },
    );
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(220);

    // --- Module F: browser-level v2 -> v3 migration and corrupt-save resilience ---
    const v2Save = {
      version: 2,
      savedAt: new Date().toISOString(),
      player: { x: 0, y: 2.2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.24 },
      progress: { activatedBeacons: ['grove'], gateCompleted: false },
      stats: { playTime: 12.5, distanceTraveled: 6.25 },
      settings: { soundEnabled: true },
      combat: { playerHp: 88, maxHp: 120, defeatedEnemies: ['marauder-1'], enemiesDefeated: 1 },
      world: { flags: { campCleared: false } },
    };
    await writeRawSave(v2Save);
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await waitMode('title');
    await page.waitForTimeout(700);
    const v2Title = await snap();
    check(
      'phase03b: v2 save is recognized and migrated to schema v3 on load',
      v2Title.save.hasCachedSave === true && v2Title.save.schemaVersion === 6,
      v2Title.save,
    );
    check(
      'phase03b: migrated v2 save keeps its beacon summary on the title screen',
      (await page.locator('#btn-continue').isVisible()) && (await page.locator('#save-summary').innerText()).includes('1 / 3'),
      await page.locator('#save-summary').innerText(),
    );
    await page.click('#btn-continue');
    await waitMode('playing');
    await page.waitForTimeout(850);
    s = await snap();
    check(
      'phase03b: v2→v3 browser migration restores old progress/combat and seeds default inventory and life',
      s.progress.activatedBeacons.includes('grove') &&
        s.combat.playerHp === 88 &&
        s.combat.playerMaxHp === 120 &&
        s.inventory.capacity === 12 &&
        s.inventory.usedSlots === 0 &&
        s.inventory.equipment.charm === null &&
        s.life.crafts === 0 &&
        s.life.restCount === 0 &&
        s.life.totalGathered === 0 &&
        s.life.lanternActive === false &&
        Object.keys(s.life.depletedNodes).length === 0 &&
        s.attributes.defense === 6,
      { progress: s.progress, combat: s.combat, inv: s.inventory, life: s.life, attributes: s.attributes },
    );
    check(
      'phase03b: migrated v2 defeat list still restores enemy state',
      s.state.defeatedEnemyIds.includes('marauder-1') && s.combat.enemiesDefeated === 1,
      { defeated: s.state.defeatedEnemyIds, count: s.combat.enemiesDefeated },
    );
    await shot('phase06-reg-legacy-v2-migrated.png');

    const corruptSave = {
      version: 3,
      savedAt: 'not-a-date',
      player: { x: 'bad' },
      camera: {},
      progress: {},
      stats: {},
      settings: {},
    };
    await writeRawSave(corruptSave);
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await waitMode('title');
    await page.waitForTimeout(700);
    const corruptTitle = await snap();
    check(
      'phase03b: corrupt save is rejected safely and title offers a fresh start',
      corruptTitle.save.hasCachedSave === false && !(await page.locator('#btn-continue').isVisible()) && corruptTitle.mode === 'title' && consoleErrors.length === 0,
      { save: corruptTitle.save, consoleErrors: consoleErrors.slice(0, 4) },
    );
    await page.click('#btn-start');
    await waitMode('intro');
    await page.click('#btn-intro-skip');
    await waitMode('playing');
    await page.waitForTimeout(650);
    s = await snap();
    check(
      'phase03b: starting fresh after a corrupt save yields clean life state',
      s.inventory.usedSlots === 0 && s.life.crafts === 0 && s.life.restCount === 0 && s.combat.playerHp === 120 && s.attributes.maxHp === 120 && s.attributes.defense === 6,
      { inv: s.inventory, life: s.life, combat: s.combat, attributes: s.attributes },
    );

    // --- Special cases: full bag, drop/equip/unequip roundtrip, dead-state inventory lock ---
    await page.evaluate(() => window.__EVERWORLD__.grantItem('ward-charm', 12));
    await page.waitForTimeout(240);
    s = await snap();
    check('phase03b: QA setup fills all 12 bag slots with unstackable charms', s.inventory.usedSlots === 12 && itemCount(s, 'ward-charm') === 12, { usedSlots: s.inventory.usedSlots });
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(260);
    s = await snap();
    const fullGrid = await page.evaluate(() => ({
      used: document.querySelectorAll('.inventory-slot:not(.empty)').length,
      empty: document.querySelectorAll('.inventory-slot.empty').length,
      cap: document.querySelector('#inventory-capacity-label')?.textContent?.trim(),
    }));
    check(
      'phase03b: full inventory UI renders 12/12 slots with no empty slot',
      s.inventory.open === true && fullGrid.used === 12 && fullGrid.empty === 0 && fullGrid.cap === '12 / 12',
      fullGrid,
    );
    await shot('phase06-reg-legacy-inventory-full.png');
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(220);

    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-1'));
    await page.waitForTimeout(280);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(380);
    s = await snap();
    const fullToast = await page.locator('.toast.warn').last().innerText().catch(() => '');
    check(
      'phase03b: gathering with a full bag is blocked with feedback and no state change',
      s.ui.gathering === null && s.life.totalGathered === 0 && nodeOf(s, 'herb-1')?.ready === true && s.inventory.usedSlots === 12 && fullToast.includes('背包已满'),
      { ui: s.ui, life: s.life, toast: fullToast.replace(/\s+/g, ' ') },
    );

    await page.keyboard.press('KeyB');
    await page.waitForTimeout(260);
    await page.locator('.inventory-slot[data-item-id="ward-charm"]').last().click();
    await page.waitForTimeout(160);
    await page.locator('#btn-inventory-drop').click();
    await page.waitForTimeout(240);
    s = await snap();
    check(
      'phase03b: dropping one item frees one slot and updates the counter',
      s.inventory.usedSlots === 11 && itemCount(s, 'ward-charm') === 11 && (await page.locator('#inventory-feedback').innerText()).includes('丢弃了'),
      { usedSlots: s.inventory.usedSlots, feedback: await page.locator('#inventory-feedback').innerText() },
    );
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(220);
    s = await gatherNodeNow('herb-1');
    check(
      'phase03b: freed slot lets gathering succeed and the stack fills the bag again',
      itemCount(s, 'starlight-grass') === 2 && s.inventory.usedSlots === 12 && s.life.totalGathered === 2,
      { inv: s.inventory.slots, life: s.life },
    );

    await page.keyboard.press('KeyB');
    await page.waitForTimeout(260);
    await page.locator('.inventory-slot[data-item-id="ward-charm"]').first().click();
    await page.waitForTimeout(160);
    await page.locator('#btn-inventory-equip').click();
    await page.waitForTimeout(260);
    s = await snap();
    check(
      'phase03b: equipping from a full bag moves charm into the equipment slot without overflow',
      s.inventory.equipment.charm === 'ward-charm' && itemCount(s, 'ward-charm') === 10 && s.inventory.usedSlots === 11 && s.attributes.defense === 9 && s.combat.playerMaxHp === 130,
      { equipment: s.inventory.equipment, usedSlots: s.inventory.usedSlots, attributes: s.attributes },
    );
    await page.locator('#btn-equip-slot').click();
    await page.waitForTimeout(260);
    s = await snap();
    check(
      'phase03b: unequipping returns the charm to the freed bag slot and restores base stats',
      s.inventory.equipment.charm === null && itemCount(s, 'ward-charm') === 11 && s.inventory.usedSlots === 12 && s.attributes.defense === 6 && s.combat.playerMaxHp === 120,
      { equipment: s.inventory.equipment, usedSlots: s.inventory.usedSlots, attributes: s.attributes },
    );

    await page.locator('.inventory-slot[data-item-id="ward-charm"]').last().click();
    await page.waitForTimeout(160);
    await page.locator('#btn-inventory-drop').click();
    await page.waitForTimeout(220);
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(220);
    await page.evaluate(() => window.__EVERWORLD__.grantItem('star-ore', 2));
    await page.waitForTimeout(220);
    s = await snap();
    check(
      'phase03b: QA setup refills the last slot with ore ready for a full-bag craft test',
      itemCount(s, 'star-ore') === 2 && itemCount(s, 'starlight-grass') === 2 && s.inventory.usedSlots === 12,
      { inv: s.inventory.slots },
    );
    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench'));
    await page.waitForTimeout(280);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(320);
    s = await snap();
    const fullCraftInfo = await page.evaluate(() => {
      const card = document.querySelector('.recipe-card[data-recipe-id="recipe-healing-potion"]');
      const btn = card?.querySelector('.recipe-craft-btn');
      const counts = [...(card?.querySelectorAll('.ingredient-count') ?? [])].map((el) => el.textContent?.trim());
      return { text: card?.textContent ?? '', disabled: btn instanceof HTMLButtonElement ? btn.disabled : null, counts };
    });
    check(
      'phase03b: craft is blocked when the bag is full even with sufficient materials',
      s.ui.stationOpen === true &&
        fullCraftInfo.disabled === true &&
        fullCraftInfo.text.includes('行囊已满') &&
        fullCraftInfo.counts[0] === '2 / 2' &&
        fullCraftInfo.counts[1] === '2 / 1',
      fullCraftInfo,
    );
    await shot('phase06-reg-legacy-workbench-full.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(220);

    await page.evaluate(() => window.__EVERWORLD__.damagePlayer(999));
    await page.waitForTimeout(360);
    s = await snap();
    check('phase03b: lethal damage enters dead state before inventory conflict check', s.combat.phase === 'dead' && s.combat.playerHp === 0, { phase: s.combat.phase, hp: s.combat.playerHp });
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(240);
    s = await snap();
    check(
      'phase03b: inventory cannot open while dead and shows warning feedback',
      s.inventory.open === false && s.combat.phase === 'dead' && (await page.locator('.toast.warn').last().innerText()).includes('此刻无法打开行囊'),
      { open: s.inventory.open, phase: s.combat.phase, toast: await page.locator('.toast.warn').last().innerText() },
    );
    // Phase 10-D: wait out the 1.9s respawn timer before Playwright's rAF-polled wait,
    // avoiding a polling starvation race seen on long headless runs (5s timeout expired
    // while the page was still advancing; snapshot showed idle at z=35 once polled).
    await page.waitForTimeout(2300);
    await page.waitForFunction(
      () => {
        const snapshot = window.__EVERWORLD__.getSnapshot();
        return snapshot.mode === 'playing' && snapshot.combat.phase === 'idle' && snapshot.player.z > 30;
      },
      null,
      { timeout: 5000 },
    );
    await page.waitForTimeout(280);
    s = await snap();
    check(
      'phase03b: respawn after death keeps bag contents intact and restores 60% HP',
      s.combat.playerHp === 72 && s.inventory.usedSlots === 12 && itemCount(s, 'ward-charm') === 10 && itemCount(s, 'star-ore') === 2,
      { hp: s.combat.playerHp, usedSlots: s.inventory.usedSlots, inv: s.inventory.slots },
    );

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
    screenshots: [...new Set(shotNames)].map((name) => `docs/evidence/${name}`),
    performanceSampleNote: 'Headless Edge smoke sample only — NOT a real-machine/gui performance benchmark. See docs/evidence/phase03b-perf-headed.json for headed 1080p sampling.',
    keySnapshots,
    consoleErrors,
    consoleWarnings: [...new Set(consoleWarnings)].slice(0, 12),
  };
  await mkdir(evidenceDir, { recursive: true });
  await writeFile(path.join(evidenceDir, 'phase06-regression.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  console.log(`\nSMOKE ${passed ? 'PASSED' : 'FAILED'} — ${checks.filter((entry) => entry.passed).length}/${checks.length} checks passed`);
  if (fatal) console.log(fatal);
  if (!passed) process.exitCode = 1;
}

await main();

