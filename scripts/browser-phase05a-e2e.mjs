/* global window */
/**
 * Phase 05-A browser E2E: boot profile segmentation (KI-30), combat-aware
 * interaction gating (KI-33) and LOD hysteresis / shadow tier / reed shadow
 * (KI-32).
 *
 * Usage: node scripts/browser-phase05a-e2e.mjs
 * Requires a fresh `npm run build`; serves `vite preview` on port 4173.
 * Writes docs/evidence/phase05a-e2e.json and docs/evidence/phase05a-*.png.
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
const consoleErrors = [];
function check(name, passed, detail) {
  const entry = { name, passed: Boolean(passed) };
  if (detail !== undefined) entry.detail = detail;
  checks.push(entry);
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ''}`);
}

const round2 = (v) => Math.round(v * 100) / 100;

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
  let bootProfile = null;
  const shots = [];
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
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => consoleErrors.push(`PAGEERROR: ${error.message}`));

    const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const api = (fn, ...args) => page.evaluate(({ fn, args: a }) => window.__EVERWORLD__[fn](...a), { fn, args });
    const waitMode = (mode, timeout = 20_000) =>
      page.waitForFunction((expected) => window.__EVERWORLD__?.getSnapshot().mode === expected, mode, { timeout });
    const shot = async (name) => {
      shots.push(name);
      await page.screenshot({ path: path.join(evidenceDir, name), fullPage: false });
    };

    // ---------- Boot segmentation (KI-30) ----------
    await page.goto(baseUrl, { waitUntil: 'load', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 40_000 });
    await waitMode('title');
    await page.waitForFunction(() => window.__EVERWORLD__.getBootProfile().firstFrameMs !== null, null, { timeout: 20_000 });
    await page.waitForTimeout(500);
    bootProfile = await page.evaluate(() => window.__EVERWORLD__.getBootProfile());
    const stageNames = bootProfile.stages.map((stage) => stage.name);
    console.log('BOOT_PROFILE', JSON.stringify({
      stages: bootProfile.stages,
      world: bootProfile.stages.filter((s) => s.name.startsWith('world:')),
      navigation: bootProfile.navigation,
      resources: bootProfile.resources,
      summary: {
        uiInitMs: bootProfile.uiInitMs,
        rendererInitMs: bootProfile.rendererInitMs,
        worldCreateMs: bootProfile.worldCreateMs,
        environmentMs: bootProfile.environmentMs,
        systemsInitMs: bootProfile.systemsInitMs,
        saveLoadMs: bootProfile.saveLoadMs,
        titleShownMs: bootProfile.titleShownMs,
        firstFrameMs: bootProfile.firstFrameMs,
        firstRenderMs: bootProfile.firstRenderMs,
      },
    }));
    for (const required of ['entry', 'ui-init', 'renderer-init', 'world-create', 'environment-pmrem', 'systems-init', 'save-load', 'title-shown', 'first-frame']) {
      check(`boot stage recorded: ${required}`, stageNames.includes(required), stageNames);
    }
    for (const field of ['uiInitMs', 'rendererInitMs', 'worldCreateMs', 'environmentMs', 'systemsInitMs', 'saveLoadMs', 'titleShownMs', 'firstFrameMs', 'firstRenderMs']) {
      check(`boot metric finite: ${field}`, typeof bootProfile[field] === 'number' && Number.isFinite(bootProfile[field]), bootProfile[field]);
    }
    check('boot stage ordering is monotonic', bootProfile.stages.every((s, i, arr) => i === 0 || s.atMs >= arr[i - 1].atMs));
    check('boot resource timing includes app and three-vendor scripts',
      bootProfile.resources.some((r) => r.name.startsWith('index-')) && bootProfile.resources.some((r) => r.name.startsWith('three-vendor')),
      bootProfile.resources.map((r) => `${r.name}:${r.durationMs}`));
    await shot('phase05a-boot-title.png');

    // ---------- Start game ----------
    await page.click('#btn-start');
    await waitMode('intro');
    await page.click('#btn-intro-skip');
    await waitMode('playing');
    await page.waitForTimeout(700);
    await api('setPlayerHp', 999);
    await api('setTimeScale', 0.0001); // freeze world clock for deterministic time-of-day while keeping gameplay dt
    await page.waitForTimeout(120);

    // ---------- KI-33: service interaction blocked under combat threat ----------
    await api('teleportToNode', 'herb-4'); // herb-4 is ~1.4 m from mire-1
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getSnapshot();
      return s.interaction?.id === 'herb-4' && s.interaction.inCombatThreat === true && s.combat.threatDistance !== null;
    }, null, { timeout: 8000 });
    await page.waitForTimeout(250);
    let s = await snap();
    const blockedTarget = s.interaction;
    check('combat threat detected near mire-1', s.combat.threatDistance !== null && blockedTarget?.inCombatThreat === true,
      { threatDistance: round2(s.combat.threatDistance ?? -1), target: blockedTarget?.id });
    check('service interaction blocked under threat', blockedTarget?.allowed === false && blockedTarget?.blockReason === 'combat',
      { allowed: blockedTarget?.allowed, blockReason: blockedTarget?.blockReason });
    const promptBlocked = {
      text: (await page.locator('#interaction-text').innerText()).trim(),
      visible: await page.locator('#interaction-prompt').evaluate((el) => !el.classList.contains('hidden')),
    };
    check('HUD prompt matches evaluated blocked target', promptBlocked.visible && promptBlocked.text === blockedTarget?.text && promptBlocked.text.includes('战斗中不可用'),
      promptBlocked);
    const beforeGather = s.life.totalGathered;
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(550);
    s = await snap();
    check('E does not start gathering while blocked', s.life.totalGathered === beforeGather && s.overlayTop === null && s.mode === 'playing',
      { totalGatheredBefore: beforeGather, after: s.life.totalGathered, overlayTop: s.overlayTop });
    await shot('phase05a-combat-blocked.png');

    // ---------- KI-33: lore remains readable under threat (with real E key) ----------
    await api('setPlayerHp', 999);
    await api('teleportToLore', 'lore-tower-plate');
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getSnapshot();
      return s.interaction?.id === 'lore-tower-plate' && s.interaction.inCombatThreat === true;
    }, null, { timeout: 8000 });
    let loreOpened = false;
    let loreAttempts = 0;
    for (let attempt = 0; attempt < 8 && !loreOpened; attempt += 1) {
      loreAttempts += 1;
      await api('setPlayerHp', 999);
      try {
        await page.waitForFunction(() => {
          const s = window.__EVERWORLD__.getSnapshot();
          return s.interaction?.id === 'lore-tower-plate' && s.interaction.allowed === true;
        }, null, { timeout: 2500 });
      } catch {
        continue;
      }
      const allowedSnap = await snap();
      if (attempt === 0) {
        const promptAllowed = {
          text: (await page.locator('#interaction-text').innerText()).trim(),
          visible: await page.locator('#interaction-prompt').evaluate((el) => !el.classList.contains('hidden')),
        };
        check('lore prompt allowed during threat with no block suffix',
          allowedSnap.interaction?.allowed === true && allowedSnap.interaction?.inCombatThreat === true &&
          promptAllowed.text === allowedSnap.interaction?.text && !promptAllowed.text.includes('战斗中不可用'),
          { prompt: promptAllowed.text, allowed: allowedSnap.interaction?.allowed, inCombatThreat: allowedSnap.interaction?.inCombatThreat });
      }
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(280);
      const after = await snap();
      if (after.lore?.open === true && after.lore?.id === 'lore-tower-plate') {
        loreOpened = true;
        await shot('phase05a-combat-lore.png');
      }
    }
    check('lore opens via E during combat threat (not mid-action)', loreOpened, { attempts: loreAttempts });
    if (loreOpened) {
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => {
        const s = window.__EVERWORLD__.getSnapshot();
        return s.mode === 'playing' && s.lore?.open === false && s.overlayTop === null;
      }, null, { timeout: 5000 });
    } else {
      const stuck = await snap();
      console.log('LORE_DEBUG', JSON.stringify({ lore: stuck.lore, interaction: stuck.interaction, combat: stuck.combat.phase, overlayTop: stuck.overlayTop, player: stuck.player }));
    }

    // ---------- KI-33: after leaving combat, service interaction works again ----------
    await api('setPlayerHp', 999);
    await api('teleportToNode', 'herb-1'); // far from any enemy
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getSnapshot();
      return s.interaction?.id === 'herb-1' && s.combat.threatDistance === null;
    }, null, { timeout: 6000 });
    await page.waitForTimeout(220);
    s = await snap();
    check('service interaction allowed once threat clears', s.interaction?.allowed === true && s.interaction?.blockReason === null,
      { allowed: s.interaction?.allowed, threatDistance: s.combat.threatDistance });
    const gatherBefore = s.life.totalGathered;
    await page.keyboard.press('KeyE');
    let gathered = false;
    try {
      await page.waitForFunction((before) => window.__EVERWORLD__.getSnapshot().life.totalGathered > before, gatherBefore, { timeout: 6000 });
      gathered = true;
    } catch {
      gathered = false;
    }
    check('E gathers successfully after combat clears', gathered, { before: gatherBefore, after: (await snap()).life.totalGathered });

    // ---------- KI-32: enemy LOD hysteresis + smooth scale + shadow tier ----------
    const enemyPos = async (id) => {
      const snapshot = await snap();
      const enemy = snapshot.combat.enemies.find((e) => e.id === id);
      return enemy ? { x: enemy.x, z: enemy.z } : null;
    };
    const mire1 = await enemyPos('mire-1');
    check('mire-1 present for LOD test', Boolean(mire1), mire1);
    if (mire1) {
      const lodOf = async (id) => {
        const states = await api('getLodStates');
        return states.enemies.find((entry) => entry.id === id) ?? null;
      };
      const move = async (dz) => {
        await api('teleport', mire1.x, mire1.z - dz, 0);
        await page.waitForTimeout(750);
      };
      await move(64);
      let lod = await lodOf('mire-1');
      check('enemy hidden beyond hide distance (64 m)', lod?.wantedVisible === false && lod?.visible === false, lod);
      // Re-read enemy position (it may patrol); recompute 54 m from current position.
      const p2 = await enemyPos('mire-1');
      await api('teleport', p2.x, p2.z - 54, 0);
      await page.waitForTimeout(750);
      const dist2 = round2(Math.hypot((await snap()).player.x - (await enemyPos('mire-1')).x, (await snap()).player.z - (await enemyPos('mire-1')).z));
      lod = await lodOf('mire-1');
      check('hysteresis: enemy stays hidden at ~54 m (between show 48 and hide 58)', lod?.wantedVisible === false && lod?.visible === false,
        { dist: dist2, lod });
      const p3 = await enemyPos('mire-1');
      await api('teleport', p3.x, p3.z - 42, 0);
      await page.waitForTimeout(800);
      const dist3 = round2(Math.hypot((await snap()).player.x - (await enemyPos('mire-1')).x, (await snap()).player.z - (await enemyPos('mire-1')).z));
      lod = await lodOf('mire-1');
      check('enemy appears within show distance (~42 m) with eased scale', lod?.wantedVisible === true && lod?.visible === true && lod?.scale > 0.95,
        { dist: dist3, lod });
      check('enemy shadow tier reduced between 36 m and 44 m', lod?.shadowTier === 'reduced', lod);
      const p4 = await enemyPos('mire-1');
      await api('teleport', p4.x, p4.z - 54, 0);
      await page.waitForTimeout(700);
      const dist4 = round2(Math.hypot((await snap()).player.x - (await enemyPos('mire-1')).x, (await snap()).player.z - (await enemyPos('mire-1')).z));
      lod = await lodOf('mire-1');
      check('hysteresis: enemy remains visible at ~54 m once shown', lod?.wantedVisible === true && lod?.visible === true, { dist: dist4, lod });
      check('enemy shadow casting disabled beyond 44 m while still visible', lod?.shadowTier === 'hidden', lod);
      const p5 = await enemyPos('mire-1');
      await api('teleport', p5.x, p5.z - 20, 0);
      await page.waitForTimeout(500);
      lod = await lodOf('mire-1');
      check('enemy shadow tier restored to full within 36 m', lod?.shadowTier === 'full' && lod?.visible === true, lod);
      const p6 = await enemyPos('mire-1');
      await api('teleport', p6.x, p6.z - 64, 0);
      await page.waitForTimeout(900);
      lod = await lodOf('mire-1');
      check('enemy hides again beyond 58 m (eased shrink)', lod?.wantedVisible === false && lod?.visible === false, lod);
    }

    // ---------- KI-32: NPC LOD + wetland reed shadow LOD ----------
    await api('teleport', 40, 90, 0);
    await page.waitForTimeout(900);
    let lodStates = await api('getLodStates');
    check('NPC LOD states exposed for all 3 NPCs', lodStates.npcs.length === 3, lodStates.npcs);
    check('NPCs hidden beyond 60 m (from 40,90)', lodStates.npcs.every((n) => n.visible === false && n.wantedVisible === false), lodStates.npcs);
    await api('teleport', 0, 32, 0);
    await page.waitForTimeout(700);
    lodStates = await api('getLodStates');
    check('NPCs visible again in square', lodStates.npcs.every((n) => n.visible === true), lodStates.npcs);
    check('reeds do not cast shadows far from the bed', lodStates.nature.wetlandReedsCastShadow === false && lodStates.nature.wetlandReedInstances === 680 && lodStates.nature.wetlandSedgeInstances === 3600,
      lodStates.nature);
    await api('teleportToNode', 'herb-4');
    await page.waitForTimeout(600);
    lodStates = await api('getLodStates');
    check('reeds cast shadows near the bed (hysteresis enter < 26 m)', lodStates.nature.wetlandReedsCastShadow === true, lodStates.nature);
    await shot('phase05a-reeds-near.png');
    await api('teleport', 0, 32, 0);
    await page.waitForTimeout(600);
    lodStates = await api('getLodStates');
    check('reeds shadow turns off again far from the bed (> 34 m)', lodStates.nature.wetlandReedsCastShadow === false, lodStates.nature);

    check('no console errors during Phase 05-A E2E', consoleErrors.length === 0, consoleErrors.slice(0, 5));
  } catch (error) {
    fatal = error instanceof Error ? error.stack ?? error.message : String(error);
    console.error('FATAL', fatal);
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }

  const passedCount = checks.filter((c) => c.passed).length;
  const report = {
    phase: '05-A',
    startedAt,
    finishedAt: new Date().toISOString(),
    passed: fatal === null && passedCount === checks.length,
    passedCount,
    totalCount: checks.length,
    fatal,
    bootProfile,
    checks,
    screenshots: shots,
    consoleErrors,
    serverLogTail: serverLog.slice(-2000),
  };
  await writeFile(path.join(evidenceDir, 'phase05a-e2e.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(`\nPhase 05-A E2E: ${passedCount}/${checks.length} checks passed${fatal ? ' (FATAL)' : ''}`);
  if (!report.passed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});