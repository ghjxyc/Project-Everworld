/* global window, indexedDB, document */
/**
 * Phase 03-D dedicated end-to-end browser test (D1 growth, D2 equipment, D3 save v5).
 *
 * Usage: node scripts/browser-phase03d-e2e.mjs
 * Requires a fresh `npm run build` (served through `vite preview` on port 4173).
 * Writes docs/evidence/phase03d-e2e.json and screenshots
 * docs/evidence/phase03d-e2e-*.png.
 *
 * Real interactions (keyboard / mouse clicks / dialogs) drive every gameplay claim:
 * beacons, gate, gathering, crafting, quest turn-ins, combat damage and reloads.
 * The __EVERWORLD__ debug API is only used for deterministic positioning (teleport),
 * reading snapshots, staging inventory items and seeding save fixtures.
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
const keySnapshots = {};
const consoleErrors = [];

function check(name, passed, detail) {
  const entry = { name, passed: Boolean(passed) };
  if (detail !== undefined) entry.detail = detail;
  checks.push(entry);
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ''}`);
}

const round2 = (value) => Math.round(value * 100) / 100;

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
  let passed;
  let fatal = null;
  const startedAt = new Date().toISOString();
  const shots = [];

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
    const waitMode = (mode, timeout = 15_000) =>
      page.waitForFunction((expected) => window.__EVERWORLD__?.getSnapshot().mode === expected, mode, { timeout });
    const shot = async (name) => {
      shots.push(name);
      await page.screenshot({ path: path.join(evidenceDir, name), fullPage: false });
    };
    const itemCount = (s, itemId) =>
      s.inventory.slots.reduce((sum, slot) => (slot && slot.itemId === itemId ? sum + slot.count : sum), 0);
    const profSummary = (s) => ({
      exploration: { ...s.state.proficiency.exploration },
      combat: { ...s.state.proficiency.combat },
      life: { ...s.state.proficiency.life },
      claimedEvents: [...s.state.proficiency.claimedEvents],
      daily: { ...s.state.proficiency.daily },
    });
    const attrsOf = (s) => ({
      maxHp: round2(s.attributes.maxHp),
      maxStamina: round2(s.attributes.maxStamina),
      attack: round2(s.attributes.attack),
      defense: round2(s.attributes.defense),
      moveSpeed: round2(s.attributes.moveSpeed),
    });
    const hudRow = async (track) => {
      const row = page.locator(`.proficiency-row[data-track="${track}"]`);
      return {
        level: (await row.locator('.prof-level').innerText()).trim(),
        text: (await row.innerText()).replace(/\s+/g, ' ').trim(),
      };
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

    const reloadToTitle = async () => {
      await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
      await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
      await waitMode('title');
      await page.waitForTimeout(650);
    };

    const continueFromTitle = async () => {
      await page.click('#btn-continue');
      await waitMode('playing');
      await page.waitForTimeout(800);
      return snap();
    };

    const doubleClickChoice = async (index) => {
      await page.evaluate((choiceIndex) => {
        const button = document.querySelector(`.dialogue-choice[data-choice-index="${choiceIndex}"]`);
        if (!button) return;
        button.click();
        button.click();
      }, index);
    };

    const closeDialogue = async () => {
      for (let i = 0; i < 6; i += 1) {
        const current = await snap();
        if (!current.ui.dialogueOpen) break;
        await page.keyboard.press('KeyE');
        await page.waitForTimeout(140);
      }
    };

    const openInventory = async () => {
      // The game refuses to open the bag during attack recovery or while gathering/crafting,
      // so wait for the player combat phase to settle and retry the real key press.
      await page.waitForFunction(
        () => {
          const current = window.__EVERWORLD__.getSnapshot();
          return current.ui.inventoryOpen === true || current.combat.phase === 'idle';
        },
        null,
        { timeout: 3000 },
      ).catch(() => {});
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const current = await snap();
        if (current.ui.inventoryOpen) return;
        await page.keyboard.press('KeyB');
        try {
          await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.inventoryOpen === true, null, { timeout: 500 });
          await page.waitForTimeout(220);
          return;
        } catch {
          await page.waitForTimeout(180);
        }
      }
      const stuck = await snap();
      throw new Error(`Inventory did not open; mode=${stuck.mode} phase=${stuck.combat.phase} hp=${stuck.combat.playerHp} ui=${JSON.stringify(stuck.ui)}`);
    };
    const closeInventory = async () => {
      const current = await snap();
      if (current.ui.inventoryOpen) {
        await page.keyboard.press('KeyB');
        await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.inventoryOpen === false, null, { timeout: 2000 });
        await page.waitForTimeout(200);
      }
    };
    const selectItem = async (itemId) => {
      await openInventory();
      const index = await page.evaluate((id) => {
        const current = window.__EVERWORLD__.getSnapshot();
        return current.inventory.slots.findIndex((slot) => slot && slot.itemId === id);
      }, itemId);
      if (index < 0) throw new Error(`Item ${itemId} not found in inventory`);
      await page.locator(`.inventory-slot[data-index="${index}"]`).click();
      await page.waitForTimeout(170);
      return index;
    };
    const inventoryDetailText = async () => (await page.locator('#inventory-detail').innerText()).replace(/\s+/g, ' ').trim();
    const inventoryStatsText = async () => (await page.locator('#inventory-stats').innerText()).replace(/\s+/g, ' ').trim();

    const singleLightHitDamage = async (targetId, trials) => {
      const damages = [];
      for (let trial = 0; trial < trials; trial += 1) {
        await page.evaluate((id) => {
          const api = window.__EVERWORLD__;
          api.resetEnemies();
          api.teleportNearEnemy(id, 1.55);
          api.setPlayerHp(api.getSnapshot().attributes.maxHp);
        }, targetId);
        await page.waitForTimeout(140);
        const before = await snap();
        const targetBefore = before.combat.enemies.find((enemy) => enemy.id === targetId);
        if (!targetBefore || !targetBefore.alive) throw new Error(`Target ${targetId} not alive before trial ${trial}`);
        await page.keyboard.press('KeyJ');
        await page.waitForFunction(
          ({ id, hp }) => {
            const enemy = window.__EVERWORLD__.getSnapshot().combat.enemies.find((entry) => entry.id === id);
            return !enemy || enemy.hp < hp;
          },
          { id: targetId, hp: targetBefore.hp },
          { timeout: 2500 },
        );
        await page.waitForTimeout(130);
        const after = await snap();
        const targetAfter = after.combat.enemies.find((enemy) => enemy.id === targetId);
        damages.push(targetBefore.hp - (targetAfter?.hp ?? 0));
      }
      return damages;
    };

    const approachAliveEnemy = async (id, distance = 1.6) => {
      await page.evaluate(
        ({ targetId, gap }) => {
          const api = window.__EVERWORLD__;
          api.teleportNearEnemy(targetId, gap);
          api.setPlayerHp(api.getSnapshot().attributes.maxHp);
        },
        { targetId: id, gap: distance },
      );
    };
    const lightComboKill = async (targetId) => {
      await approachAliveEnemy(targetId);
      const deadline = Date.now() + 9000;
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
        const target = result.combat.enemies.find((enemy) => enemy.id === targetId);
        if (!target || !target.alive) break;
        const gap = Math.hypot(target.x - result.player.x, target.z - result.player.z);
        if (result.combat.phase === 'idle' && gap > 2.2 && nowMs - lastApproach > 350) {
          lastApproach = nowMs;
          await approachAliveEnemy(targetId, 1.5);
        }
        await page.waitForTimeout(45);
      }
      return result;
    };

    // ================= Boot =================
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await waitMode('title');
    await page.click('#btn-start');
    await waitMode('intro');
    await page.click('#btn-intro-skip');
    await waitMode('playing');
    await page.waitForTimeout(1000);

    let s = await snap();
    keySnapshots.initial = { version: s.version, attributes: attrsOf(s), proficiency: profSummary(s), equipment: s.inventory.equipment };
    check('snapshot version is phase03d-growth-equipment', s.version === 'phase03d-growth-equipment', s.version);
    check(
      'HUD proficiency panel is visible with three level rows',
      (await page.locator('#proficiency-hud').isVisible()) &&
        (await page.locator('.proficiency-row').count()) === 3 &&
        (await hudRow('exploration')).text.includes('探索') &&
        (await hudRow('combat')).text.includes('战斗') &&
        (await hudRow('life')).text.includes('生活'),
      { exploration: await hudRow('exploration'), combat: await hudRow('combat'), life: await hudRow('life') },
    );
    check('base derived attributes match PLAYER_BASE_ATTRIBUTES', attrsOf(s).maxHp === 120 && attrsOf(s).maxStamina === 100 && attrsOf(s).attack === 18 && attrsOf(s).defense === 6 && attrsOf(s).moveSpeed === 4.3, attrsOf(s));
    check(
      'starting plaza landmark grants one-time exploration XP (25)',
      s.state.proficiency.claimedEvents.includes('landmark:square') && s.state.proficiency.exploration.xp === 25 && s.state.proficiency.exploration.level === 1,
      profSummary(s),
    );
    check('fresh game starts with no equipment equipped', s.inventory.equipment.weapon === null && s.inventory.equipment.charm === null, s.inventory.equipment);
    await shot('phase03d-e2e-initial-hud.png');

    // ================= D1: exploration track (beacons, landmarks, gate) =================
    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('grove'));
    await page.waitForTimeout(420);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().progress.activatedBeacons.includes('grove'), null, { timeout: 4000 });
    await page.waitForTimeout(700);
    s = await snap();
    keySnapshots.grove = { proficiency: profSummary(s), attributes: attrsOf(s) };
    check(
      'grove beacon + grove landmark grant 75 XP and reach exploration Lv.2',
      s.state.proficiency.exploration.xp === 100 &&
        s.state.proficiency.exploration.level === 2 &&
        s.state.proficiency.claimedEvents.includes('beacon:grove') &&
        s.state.proficiency.claimedEvents.includes('landmark:grove'),
      profSummary(s),
    );
    check('exploration Lv.2 raises maxStamina (+2) and moveSpeed (+0.02)', attrsOf(s).maxStamina === 102 && attrsOf(s).moveSpeed === 4.32, attrsOf(s));
    check('player stamina pool actually follows the derived ceiling (100 → 102)', round2(s.player.stamina) === 102, { stamina: s.player.stamina, maxStamina: attrsOf(s).maxStamina });
    const exploreHudAfterGrove = await hudRow('exploration');
    check('HUD exploration row updates to Lv.2 without reload', exploreHudAfterGrove.level.includes('Lv.2'), exploreHudAfterGrove);
    const toastTexts = (await page.locator('.toast.good').allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim());
    keySnapshots.groveToasts = toastTexts;
    check(
      'level-up toast announces exploration Lv.2 and bonus',
      toastTexts.some((text) => text.includes('探索熟练度提升') && text.includes('Lv.2') && text.includes('体力')),
      toastTexts,
    );
    await shot('phase03d-e2e-exploration-level2.png');

    const replayBeacon = await page.evaluate(() => window.__EVERWORLD__.awardProficiency('beacon:grove'));
    check('replaying beacon:grove is idempotent (no extra XP)', replayBeacon.state.proficiency.exploration.xp === 100, replayBeacon.state.proficiency.exploration);
    await page.evaluate(() => window.__EVERWORLD__.teleport(40, 4, 0));
    await page.waitForTimeout(450);
    s = await snap();
    check('re-entering an already discovered landmark does not award XP again', s.state.proficiency.exploration.xp === 100, s.state.proficiency.exploration);

    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('pool'));
    await page.waitForTimeout(420);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().progress.activatedBeacons.includes('pool'), null, { timeout: 4000 });
    await page.waitForTimeout(700);
    s = await snap();
    check('pool beacon + pool landmark reach exploration Lv.3 (175 XP)', s.state.proficiency.exploration.xp === 175 && s.state.proficiency.exploration.level === 3 && attrsOf(s).maxStamina === 104 && attrsOf(s).moveSpeed === 4.34, { prof: s.state.proficiency.exploration, attrs: attrsOf(s) });

    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('ridge'));
    await page.waitForTimeout(420);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().progress.activatedBeacons.includes('ridge'), null, { timeout: 4000 });
    await page.waitForTimeout(700);
    s = await snap();
    check('ridge beacon + ridge landmark reach exploration Lv.4 (250 XP)', s.state.proficiency.exploration.xp === 250 && s.state.proficiency.exploration.level === 4 && attrsOf(s).maxStamina === 106 && attrsOf(s).moveSpeed === 4.36, { prof: s.state.proficiency.exploration, attrs: attrsOf(s) });

    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(420);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'complete', null, { timeout: 5000 });
    await page.waitForTimeout(350);
    await page.click('#btn-continue-explore');
    await waitMode('playing');
    await page.waitForTimeout(800);
    s = await snap();
    keySnapshots.gate = { proficiency: profSummary(s), attributes: attrsOf(s) };
    // 250 (previous) + 25 (landmark:gate reached for the first time) + 100 (gate:completed) = 375 XP, Lv.5 (320–449).
    check(
      'gate first-visit landmark (+25) and gate:completed (+100) reach exploration Lv.5 (375 XP)',
      s.progress.gateCompleted === true &&
        s.state.proficiency.exploration.xp === 375 &&
        s.state.proficiency.exploration.level === 5 &&
        s.state.proficiency.claimedEvents.includes('gate:completed') &&
        s.state.proficiency.claimedEvents.includes('landmark:gate') &&
        attrsOf(s).maxStamina === 108 &&
        attrsOf(s).moveSpeed === 4.38,
      { prof: s.state.proficiency.exploration, attrs: attrsOf(s) },
    );
    check('HUD exploration row shows Lv.5', (await hudRow('exploration')).level.includes('Lv.5'), await hudRow('exploration'));

    // ================= D1/D3: life track through real quest (ember) =================
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(380);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(220);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().dialogue.isLastLine === true, null, { timeout: 2000 });
    await doubleClickChoice(0);
    await page.waitForTimeout(350);
    s = await snap();
    check('ember quest accepted through dialogue', s.quests.ember.status === 'active' && s.quests.ember.step === 'collect', s.quests.ember);
    await closeDialogue();

    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-1'));
    await page.waitForTimeout(380);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().life.totalGathered >= 2, null, { timeout: 4500 });
    await page.waitForTimeout(350);
    s = await snap();
    check('gathering herb grants +4 life XP once and counts toward daily cap', s.state.proficiency.life.xp === 4 && s.state.proficiency.life.level === 1 && s.state.proficiency.daily.life === 4 && itemCount(s, 'starlight-grass') === 2, { life: s.state.proficiency.life, daily: s.state.proficiency.daily, grass: itemCount(s, 'starlight-grass') });

    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('wood-1'));
    await page.waitForTimeout(380);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().life.totalGathered >= 4, null, { timeout: 5000 });
    await page.waitForTimeout(400);
    s = await snap();
    check('gathering wood grants another +4 life XP and advances ember to craft', s.state.proficiency.life.xp === 8 && s.state.proficiency.daily.life === 8 && s.quests.ember.step === 'craft' && itemCount(s, 'frostwood') === 2, { life: s.state.proficiency.life, ember: s.quests.ember });

    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench'));
    await page.waitForTimeout(380);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(280);
    await page.evaluate(() => {
      const button = document.querySelector('.recipe-craft-btn[data-recipe-id="recipe-lamp-oil"]');
      if (button) {
        button.click();
        button.click();
      }
    });
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().life.crafts >= 1, null, { timeout: 3000 });
    await page.waitForTimeout(500);
    s = await snap();
    check('crafting lamp oil grants +12 life XP once (double click guarded)', s.state.proficiency.life.xp === 20 && s.state.proficiency.daily.life === 20 && s.life.crafts === 1 && itemCount(s, 'lamp-oil') === 1, { life: s.state.proficiency.life, daily: s.state.proficiency.daily, crafts: s.life.crafts });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);

    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(380);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(280);
    await doubleClickChoice(0);
    await page.waitForTimeout(450);
    s = await snap();
    keySnapshots.emberTurnIn = { proficiency: profSummary(s), attributes: attrsOf(s), ember: s.quests.ember, maxHp: s.combat.playerMaxHp };
    check(
      'ember turn-in completes quest and grants one-time +50 life XP → Lv.2 (70 XP)',
      s.quests.ember.status === 'completed' && s.state.proficiency.life.xp === 70 && s.state.proficiency.life.level === 2 && s.state.proficiency.claimedEvents.includes('quest:ember'),
      { life: s.state.proficiency.life, ember: s.quests.ember },
    );
    check('life Lv.2 raises maxHp by +2 in derived combat attributes', attrsOf(s).maxHp === 122 && round2(s.combat.playerMaxHp) === 122, { attrs: attrsOf(s), playerMaxHp: s.combat.playerMaxHp });
    const lifeHud = await hudRow('life');
    check('HUD life row updates to Lv.2', lifeHud.level.includes('Lv.2'), lifeHud);
    await closeDialogue();
    const replayQuest = await page.evaluate(() => window.__EVERWORLD__.awardProficiency('quest:ember'));
    check('replaying quest:ember cannot pay twice', replayQuest.state.proficiency.life.xp === 70, replayQuest.state.proficiency.life);
    const invalidEvent = await page.evaluate(() => window.__EVERWORLD__.awardProficiency('totally:unknown-event'));
    check('unknown proficiency event is ignored safely', JSON.stringify(invalidEvent.state.proficiency) === JSON.stringify(replayQuest.state.proficiency), invalidEvent.state.proficiency.exploration);

    // ================= D1/D2: combat track, weapon damage, charms, slots =================
    // Accept highland quest so the real camp clear can be turned in afterwards.
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(380);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(220);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().dialogue.isLastLine === true, null, { timeout: 2000 });
    await page.locator('.dialogue-choice').nth(0).click();
    await page.waitForTimeout(350);
    s = await snap();
    check('highland quest accepted after ember completion', s.quests.highland.status === 'active' && s.quests.highland.step === 'clear', s.quests.highland);
    await closeDialogue();

    // Measure real single-hit damage with the bare traveler (base attack 18).
    const baseDamages = await singleLightHitDamage('marauder-1', 6);
    keySnapshots.baseDamages = baseDamages;
    // Attack rolls vary ±8% and crits (×1.65) land ~14% of the time, so non-crit samples sit in [13,16].
    const nonCritBase = baseDamages.filter((value) => value <= 18);
    check('bare-hand light hits deal real damage to marauder-1 with at least 3 non-crit samples', baseDamages.length === 6 && baseDamages.every((value) => value >= 10 && value <= 32) && nonCritBase.length >= 3, baseDamages);

    // Equip gale-blade through the real inventory UI.
    await page.evaluate(() => window.__EVERWORLD__.grantItem('gale-blade', 1));
    await page.waitForTimeout(200);
    const attackBeforeWeapon = round2((await snap()).attributes.attack);
    await selectItem('gale-blade');
    const bladeDetail = await inventoryDetailText();
    keySnapshots.bladeDetail = bladeDetail;
    check('weapon detail shows stats, affixes and comparison with empty slot', bladeDetail.includes('逐风长剑') && bladeDetail.includes('攻击 +7') && bladeDetail.includes('词缀') && bladeDetail.includes('轻灵') && bladeDetail.includes('装备后'), bladeDetail);
    const statsBeforeWeapon = await inventoryStatsText();
    await page.locator('#btn-inventory-equip').click();
    await page.waitForTimeout(320);
    s = await snap();
    keySnapshots.galeEquipped = { equipment: s.inventory.equipment, attributes: attrsOf(s) };
    check('equipping gale-blade fills the weapon slot and removes it from the bag', s.inventory.equipment.weapon === 'gale-blade' && itemCount(s, 'gale-blade') === 0, s.inventory.equipment);
    check('weapon attack +7 flows into derived attributes (18 → 25)', attackBeforeWeapon === 18 && attrsOf(s).attack === 25, { before: attackBeforeWeapon, after: attrsOf(s).attack });
    const statsAfterWeapon = await inventoryStatsText();
    check('inventory stat line reflects the equipped weapon immediately', statsBeforeWeapon.includes('攻击 18') && statsAfterWeapon.includes('攻击 25'), { before: statsBeforeWeapon, after: statsAfterWeapon });
    const weaponSlotText = (await page.locator('#btn-weapon-slot').innerText()).replace(/\s+/g, ' ').trim();
    check('weapon slot button shows equipped weapon name and stats', weaponSlotText.includes('逐风长剑') && weaponSlotText.includes('攻击 +7'), weaponSlotText);
    const weaponSlotStats = (await page.locator('#btn-weapon-slot').innerText()).replace(/\s+/g, ' ').trim();
    check('equipped weapon slot offers unequip affordance', weaponSlotStats.includes('点击卸下'), weaponSlotText);
    await shot('phase03d-e2e-weapon-equipped.png');
    await closeInventory();

    const galeDamages = await singleLightHitDamage('marauder-1', 6);
    keySnapshots.galeDamages = galeDamages;
    const galeMin = Math.min(...galeDamages);
    check(
      'gale-blade raises real combat damage over bare hands (boosted non-crit floor beats bare non-crit ceiling)',
      galeMin >= 17 && galeMin > Math.max(...nonCritBase),
      { bare: baseDamages, nonCritBase, gale: galeDamages, galeMin },
    );

    // Slot exclusivity: equip a second weapon and make sure the old one returns to the bag.
    await page.evaluate(() => window.__EVERWORLD__.grantItem('starlight-blade', 1));
    await page.waitForTimeout(200);
    await selectItem('starlight-blade');
    const starDetail = await inventoryDetailText();
    check('second weapon detail compares against the currently equipped weapon', starDetail.includes('星辉短剑') && starDetail.includes('替换当前装备'), starDetail);
    await page.locator('#btn-inventory-equip').click();
    await page.waitForTimeout(320);
    s = await snap();
    check(
      'weapon slot is exclusive: starlight-blade replaces gale-blade and gale-blade returns to bag',
      s.inventory.equipment.weapon === 'starlight-blade' && itemCount(s, 'gale-blade') === 1 && itemCount(s, 'starlight-blade') === 0 && attrsOf(s).attack === 23,
      { equipment: s.inventory.equipment, gale: itemCount(s, 'gale-blade'), star: itemCount(s, 'starlight-blade'), attack: attrsOf(s).attack },
    );
    await selectItem('gale-blade');
    await page.locator('#btn-inventory-equip').click();
    await page.waitForTimeout(320);
    s = await snap();
    check('re-equipping gale-blade restores attack 25 and returns starlight-blade to bag', s.inventory.equipment.weapon === 'gale-blade' && itemCount(s, 'starlight-blade') === 1 && attrsOf(s).attack === 25, { equipment: s.inventory.equipment, attack: attrsOf(s).attack });
    await closeInventory();

    // Charm: equip, verify defense/HP/stamina, then unequip through the slot button.
    await page.evaluate(() => window.__EVERWORLD__.grantItem('frost-charm', 1));
    await page.waitForTimeout(200);
    await selectItem('frost-charm');
    const charmDetail = await inventoryDetailText();
    keySnapshots.frostCharmDetail = charmDetail;
    check('charm detail lists defense, max HP, stamina and affixes', charmDetail.includes('霜纹护符') && charmDetail.includes('防御 +3') && charmDetail.includes('词缀'), charmDetail);
    await page.locator('#btn-inventory-equip').click();
    await page.waitForTimeout(320);
    s = await snap();
    keySnapshots.frostEquipped = { equipment: s.inventory.equipment, attributes: attrsOf(s) };
    check(
      'equipping frost-charm fills charm slot and stacks on top of growth bonuses (def 6→9, maxHp 122→136, maxStamina 108→114)',
      s.inventory.equipment.charm === 'frost-charm' && attrsOf(s).defense === 9 && attrsOf(s).maxHp === 136 && attrsOf(s).maxStamina === 114 && attrsOf(s).attack === 25,
      attrsOf(s),
    );
    const charmSlotText = (await page.locator('#btn-equip-slot').innerText()).replace(/\s+/g, ' ').trim();
    check('charm slot button shows name and stats', charmSlotText.includes('霜纹护符') && charmSlotText.includes('防御 +3'), charmSlotText);
    check('inventory stats line reflects charm defense 9', (await inventoryStatsText()).includes('防御 9'), await inventoryStatsText());
    await shot('phase03d-e2e-equipment-both-slots.png');

    await page.locator('#btn-equip-slot').click();
    await page.waitForTimeout(320);
    s = await snap();
    check(
      'clicking the charm slot unequips frost-charm and reverts derived attributes',
      s.inventory.equipment.charm === null && itemCount(s, 'frost-charm') === 1 && attrsOf(s).defense === 6 && attrsOf(s).maxHp === 122 && attrsOf(s).maxStamina === 108,
      { equipment: s.inventory.equipment, attrs: attrsOf(s) },
    );
    check('empty charm slot button reverts to 未佩戴护符', (await page.locator('#btn-equip-slot').innerText()).includes('未佩戴护符'), (await page.locator('#btn-equip-slot').innerText()).replace(/\s+/g, ' '));

    // Full-bag boundaries.
    await selectItem('frost-charm');
    await page.locator('#btn-inventory-equip').click();
    await page.waitForTimeout(300);
    s = await snap();
    check('frost-charm re-equipped before full-bag test', s.inventory.equipment.charm === 'frost-charm');
    await closeInventory();
    await page.evaluate(() => {
      const api = window.__EVERWORLD__;
      let guard = 0;
      while (api.getSnapshot().inventory.usedSlots < 12 && guard < 30) {
        api.grantItem('ward-charm', 1);
        guard += 1;
      }
    });
    await page.waitForTimeout(250);
    await openInventory();
    s = await snap();
    check('bag filled to 12/12 with charms', s.inventory.usedSlots === 12, { used: s.inventory.usedSlots, slots: s.inventory.slots });

    await page.locator('#btn-equip-slot').click();
    await page.waitForTimeout(320);
    s = await snap();
    const fullFeedback = (await page.locator('#inventory-feedback').innerText()).replace(/\s+/g, ' ').trim();
    keySnapshots.fullBagUnequip = { equipment: s.inventory.equipment, feedback: fullFeedback, used: s.inventory.usedSlots, defense: attrsOf(s).defense };
    check(
      'unequip with a full bag is refused without losing the charm or changing attributes',
      s.inventory.equipment.charm === 'frost-charm' && attrsOf(s).defense === 9 && s.inventory.usedSlots === 12 && fullFeedback.includes('行囊已满'),
      keySnapshots.fullBagUnequip,
    );

    await selectItem('ward-charm');
    await page.locator('#btn-inventory-equip').click();
    await page.waitForTimeout(320);
    s = await snap();
    check(
      'swapping charms with a full bag succeeds: ward-charm equipped, frost-charm returned to the freed slot',
      s.inventory.equipment.charm === 'ward-charm' && itemCount(s, 'frost-charm') === 1 && s.inventory.usedSlots === 12 && attrsOf(s).defense === 9 && attrsOf(s).maxHp === 132,
      { equipment: s.inventory.equipment, frost: itemCount(s, 'frost-charm'), used: s.inventory.usedSlots, attrs: attrsOf(s) },
    );

    // Drop one charm via UI to free a slot, then unequip/equip works again.
    const dropIndex = await page.evaluate(() => {
      const current = window.__EVERWORLD__.getSnapshot();
      return current.inventory.slots.findIndex((slot) => slot && slot.itemId === 'ward-charm');
    });
    await page.locator(`.inventory-slot[data-index="${dropIndex}"]`).click();
    await page.waitForTimeout(160);
    await page.locator('#btn-inventory-drop').click();
    await page.waitForTimeout(280);
    s = await snap();
    check('dropping a charm frees one slot (12 → 11)', s.inventory.usedSlots === 11, s.inventory.usedSlots);
    await page.locator('#btn-equip-slot').click();
    await page.waitForTimeout(300);
    s = await snap();
    check('unequip succeeds after freeing a slot', s.inventory.equipment.charm === null && itemCount(s, 'ward-charm') >= 1 && s.inventory.usedSlots === 12, { equipment: s.inventory.equipment, used: s.inventory.usedSlots, wardCharms: itemCount(s, 'ward-charm') });
    await selectItem('frost-charm');
    await page.locator('#btn-inventory-equip').click();
    await page.waitForTimeout(300);
    await closeInventory();
    s = await snap();
    keySnapshots.beforeCombat = { equipment: s.inventory.equipment, attributes: attrsOf(s), proficiency: profSummary(s) };
    check('frost-charm equipped again before combat (full bag + equipment swap)', s.inventory.equipment.charm === 'frost-charm' && attrsOf(s).defense === 9 && attrsOf(s).maxHp === 136, attrsOf(s));

    // Real combat: clear the camp and turn in highland.
    await page.evaluate(() => window.__EVERWORLD__.setPlayerHp(window.__EVERWORLD__.getSnapshot().attributes.maxHp));
    await page.waitForTimeout(200);
    await lightComboKill('marauder-1');
    await page.waitForTimeout(250);
    s = await snap();
    check('first defeat of marauder-1 grants one-time combat XP (+25)', s.state.proficiency.combat.xp === 25 && s.state.proficiency.claimedEvents.includes('enemy:marauder-1'), s.state.proficiency.combat);
    await lightComboKill('marauder-2');
    await lightComboKill('sentinel-1');
    await page.waitForTimeout(650);
    s = await snap();
    keySnapshots.campCleared = { combat: profSummary(s).combat, attributes: attrsOf(s), campCleared: s.combat.campCleared, highland: s.quests.highland };
    const aliveNow = s.combat.enemies.filter((enemy) => enemy.alive).length;
    check('camp cleared by real combat', aliveNow === 0 && s.combat.campCleared === true && s.quests.highland.step === 'return', { alive: aliveNow, highland: s.quests.highland });
    check(
      'camp clear grants +25 per first defeat and +60 one-time → combat Lv.3 (135 XP)',
      s.state.proficiency.combat.xp === 135 && s.state.proficiency.combat.level === 3 && s.state.proficiency.claimedEvents.includes('camp:cleared') && s.state.proficiency.claimedEvents.includes('enemy:sentinel-1'),
      profSummary(s),
    );
    check(
      'combat Lv.3 stacks with life Lv.2 and gear (attack 25+2=27, maxHp 120+4+2+14=140)',
      attrsOf(s).attack === 27 && attrsOf(s).maxHp === 140 && attrsOf(s).defense === 9,
      attrsOf(s),
    );
    const combatHud = await hudRow('combat');
    keySnapshots.combatHud = combatHud;
    check('HUD combat row updates to Lv.3', combatHud.level.includes('Lv.3'), combatHud);
    await shot('phase03d-e2e-combat-level3.png');

    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(380);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(280);
    await page.locator('.dialogue-choice').nth(0).click();
    await page.waitForTimeout(450);
    s = await snap();
    check(
      'highland turn-in grants one-time +80 combat XP → Lv.4 (215 XP) and stacks attack 28 / maxHp 142',
      s.quests.highland.status === 'completed' && s.state.proficiency.combat.xp === 215 && s.state.proficiency.combat.level === 4 && attrsOf(s).attack === 28 && attrsOf(s).maxHp === 142,
      { combat: s.state.proficiency.combat, attack: attrsOf(s).attack, maxHp: attrsOf(s).maxHp },
    );
    await closeDialogue();

    // Repeat events and daily caps through debug award calls.
    const afterHighland = await snap();
    const replayCamp = await page.evaluate(() => window.__EVERWORLD__.awardProficiency('camp:cleared'));
    check('replaying camp:cleared is idempotent', replayCamp.state.proficiency.combat.xp === 215, replayCamp.state.proficiency.combat);
    const replayEnemy = await page.evaluate(() => window.__EVERWORLD__.awardProficiency('enemy:marauder-1'));
    check('replaying enemy:marauder-1 is idempotent', replayEnemy.state.proficiency.combat.xp === 215, replayEnemy.state.proficiency.combat);

    let repeatCombat = null;
    for (let i = 0; i < 10; i += 1) {
      repeatCombat = await page.evaluate(() => window.__EVERWORLD__.awardProficiency('combat:repeat-kill'));
    }
    s = repeatCombat;
    keySnapshots.repeatCombatCap = { combat: s.state.proficiency.combat, daily: s.state.proficiency.daily };
    check(
      'repeat-kill XP is capped at 48 per day (215 → 263) and further awards are ignored',
      s.state.proficiency.combat.xp === 263 && s.state.proficiency.daily.combat === 48 && s.state.proficiency.combat.level === 4,
      keySnapshots.repeatCombatCap,
    );
    const repeatCombatExtra = await page.evaluate(() => window.__EVERWORLD__.awardProficiency('combat:repeat-kill'));
    check('combat repeat XP stays capped after additional calls', repeatCombatExtra.state.proficiency.combat.xp === 263, repeatCombatExtra.state.proficiency.daily);

    let repeatLife = null;
    for (let i = 0; i < 14; i += 1) {
      repeatLife = await page.evaluate(() => window.__EVERWORLD__.awardProficiency('gather'));
    }
    s = repeatLife;
    check(
      'gather XP respects the 60/day life cap (70 → 110, daily.life = 60)',
      s.state.proficiency.life.xp === 110 && s.state.proficiency.daily.life === 60 && s.state.proficiency.life.level === 2,
      { life: s.state.proficiency.life, daily: s.state.proficiency.daily },
    );
    const repeatLifeExtra = await page.evaluate(() => window.__EVERWORLD__.awardProficiency('gather'));
    check('life repeat XP stays capped after additional calls', repeatLifeExtra.state.proficiency.life.xp === 110, repeatLifeExtra.state.proficiency.daily);
    check('exploration daily cap is tracked separately and untouched by life/combat repeats', repeatLifeExtra.state.proficiency.daily.exploration === 0 && repeatLifeExtra.state.proficiency.daily.combat === 48, repeatLifeExtra.state.proficiency.daily);
    void afterHighland;

    // ================= D3: manual save v5 + reload restore =================
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(600);
    const beforeReload = await snap();
    keySnapshots.beforeReload = {
      save: beforeReload.save,
      proficiency: profSummary(beforeReload),
      equipment: beforeReload.inventory.equipment,
      attributes: attrsOf(beforeReload),
      slots: beforeReload.inventory.slots,
      worldTime: beforeReload.worldTime,
    };
    check('manual save writes schemaVersion 5', beforeReload.save.schemaVersion === 5 && Boolean(beforeReload.save.lastSavedAt), beforeReload.save);
    await reloadToTitle();
    const titleSnap = await snap();
    check('title recognizes v5 save and offers continue', (await page.locator('#btn-continue').isVisible()) && titleSnap.save.hasCachedSave && titleSnap.save.schemaVersion === 5, titleSnap.save);
    await shot('phase03d-e2e-title-v5-continue.png');
    const afterReload = await continueFromTitle();
    keySnapshots.afterReload = {
      save: afterReload.save,
      proficiency: profSummary(afterReload),
      equipment: afterReload.inventory.equipment,
      attributes: attrsOf(afterReload),
      slots: afterReload.inventory.slots,
      worldTime: afterReload.worldTime,
      playerMaxHp: round2(afterReload.combat.playerMaxHp),
    };
    check('reload restores proficiency XP, levels, claimed events and daily counters exactly', JSON.stringify(profSummary(afterReload)) === JSON.stringify(profSummary(beforeReload)), { before: profSummary(beforeReload), after: profSummary(afterReload) });
    check('reload restores both equipment slots and inventory stacks', JSON.stringify(afterReload.inventory.equipment) === JSON.stringify(beforeReload.inventory.equipment) && JSON.stringify(afterReload.inventory.slots) === JSON.stringify(beforeReload.inventory.slots), { equipment: afterReload.inventory.equipment, slots: afterReload.inventory.slots.length });
    check('reload re-derives identical attributes from growth + equipment', JSON.stringify(attrsOf(afterReload)) === JSON.stringify(attrsOf(beforeReload)) && attrsOf(afterReload).attack === 28 && attrsOf(afterReload).defense === 9 && attrsOf(afterReload).maxHp === 142 && attrsOf(afterReload).maxStamina === 114, attrsOf(afterReload));
    check('player max HP follows derived maxHp after reload', round2(afterReload.combat.playerMaxHp) === 142, afterReload.combat.playerMaxHp);
    check('reload keeps world clock day/phase and completed quests', afterReload.worldTime.day === beforeReload.worldTime.day && afterReload.worldTime.phase === beforeReload.worldTime.phase && afterReload.quests.ember.status === 'completed' && afterReload.quests.highland.status === 'completed', { before: beforeReload.worldTime, after: afterReload.worldTime, ember: afterReload.quests.ember.status });
    const hudAfterReload = { exploration: await hudRow('exploration'), combat: await hudRow('combat'), life: await hudRow('life') };
    check(
      'HUD after reload shows restored levels (探索 Lv.5 / 战斗 Lv.4 / 生活 Lv.2)',
      hudAfterReload.exploration.level.includes('Lv.5') && hudAfterReload.combat.level.includes('Lv.4') && hudAfterReload.life.level.includes('Lv.2'),
      hudAfterReload,
    );
    await shot('phase03d-e2e-reloaded.png');

    // ================= D3: browser migration chain & sanitization =================
    const nowIso = new Date().toISOString();
    const lastSavedIso = new Date(Date.now() - 60_000).toISOString();

    // --- v1 → v5 ---
    const v1Save = {
      version: 1,
      savedAt: nowIso,
      player: { x: 0, y: 2.17, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.24 },
      progress: { activatedBeacons: ['grove'], gateCompleted: false },
      stats: { playTime: 30, distanceTraveled: 20 },
      settings: { soundEnabled: false },
    };
    await writeRawSave(v1Save);
    await reloadToTitle();
    const v1Title = await snap();
    check('v1 save recognized and migrated to schema v5 at title', v1Title.save.hasCachedSave && v1Title.save.schemaVersion === 5, v1Title.save);
    let migrated = await continueFromTitle();
    await page.waitForTimeout(450);
    migrated = await snap();
    keySnapshots.v1Migrated = { save: migrated.save, proficiency: profSummary(migrated), attributes: attrsOf(migrated), equipment: migrated.inventory.equipment, used: migrated.inventory.usedSlots, worldTime: migrated.worldTime };
    check(
      'v1 → v5 seeds default growth, empty inventory, no equipment and base attributes',
      migrated.inventory.equipment.weapon === null &&
        migrated.inventory.equipment.charm === null &&
        migrated.inventory.usedSlots === 0 &&
        migrated.state.proficiency.exploration.level === 1 &&
        migrated.state.proficiency.combat.xp === 0 &&
        migrated.state.proficiency.life.xp === 0 &&
        migrated.state.proficiency.exploration.xp === 25 && // starting plaza landmark discovered after load
        attrsOf(migrated).attack === 18 &&
        attrsOf(migrated).defense === 6 &&
        attrsOf(migrated).maxHp === 120 &&
        migrated.state.proficiency.daily.day === 1 &&
        migrated.worldTime.day === 1,
      keySnapshots.v1Migrated,
    );
    await shot('phase03d-e2e-v1-migrated.png');

    // --- v3 → v5 ---
    const v3Save = {
      version: 3,
      savedAt: nowIso,
      player: { x: 0, y: 2.1, z: 0, yaw: 0.3 },
      camera: { yaw: 0.3, pitch: 0.24 },
      progress: { activatedBeacons: ['grove'], gateCompleted: false },
      stats: { playTime: 77, distanceTraveled: 44 },
      settings: { soundEnabled: true },
      combat: { playerHp: 96, maxHp: 120, defeatedEnemies: ['marauder-1'], enemiesDefeated: 1 },
      world: { flags: {} },
      inventory: {
        capacity: 12,
        slots: [{ itemId: 'lamp-oil', count: 2 }, { itemId: 'ward-charm', count: 1 }, null, null, null, null, null, null, null, null, null, null],
        equipment: { charm: 'ward-charm' },
      },
      life: { depletedNodes: {}, lanternOilUntil: 0, restCount: 3, crafts: 2, totalGathered: 10 },
    };
    await writeRawSave(v3Save);
    await reloadToTitle();
    const v3Title = await snap();
    check('v3 save recognized and migrated to schema v5', v3Title.save.hasCachedSave && v3Title.save.schemaVersion === 5, v3Title.save);
    migrated = await continueFromTitle();
    keySnapshots.v3Migrated = { save: migrated.save, equipment: migrated.inventory.equipment, attributes: attrsOf(migrated), proficiency: profSummary(migrated), combatHp: migrated.combat.playerHp, life: { restCount: migrated.life.restCount, crafts: migrated.life.crafts, totalGathered: migrated.life.totalGathered } };
    check(
      'v3 → v5 keeps ward-charm equipped (defense 6+3=9, maxHp 130) with weapon slot null and default growth',
      migrated.inventory.equipment.weapon === null &&
        migrated.inventory.equipment.charm === 'ward-charm' &&
        attrsOf(migrated).defense === 9 &&
        attrsOf(migrated).maxHp === 130 &&
        migrated.state.proficiency.exploration.xp === 0 &&
        migrated.state.proficiency.life.level === 1 &&
        migrated.combat.playerHp === 96 &&
        itemCount(migrated, 'lamp-oil') === 2,
      keySnapshots.v3Migrated,
    );
    await shot('phase03d-e2e-v3-migrated.png');

    // --- v4 → v5 ---
    const v4Save = {
      version: 4,
      savedAt: nowIso,
      player: { x: 0, y: 2.1, z: 0, yaw: 0.2 },
      camera: { yaw: 0.2, pitch: 0.24 },
      progress: { activatedBeacons: ['grove', 'pool'], gateCompleted: false },
      stats: { playTime: 300, distanceTraveled: 210 },
      settings: { soundEnabled: true },
      combat: { playerHp: 88, maxHp: 130, defeatedEnemies: ['marauder-1'], enemiesDefeated: 1 },
      world: { flags: {} },
      inventory: {
        capacity: 12,
        slots: [{ itemId: 'ward-charm', count: 1 }, { itemId: 'lamp-oil', count: 2 }, null, null, null, null, null, null, null, null, null, null],
        equipment: { charm: 'ward-charm' },
      },
      life: { depletedNodes: {}, lanternOilUntil: 0, restCount: 3, crafts: 4, totalGathered: 9 },
      worldTime: { day: 3, minuteOfDay: 615, timeScale: 0.8 },
      npcs: { talked: { keeper: 2 } },
      quests: { ember: { status: 'completed', step: 'done' }, highland: { status: 'active', step: 'clear-camp' } },
      lastSavedAt: lastSavedIso,
    };
    await writeRawSave(v4Save);
    await reloadToTitle();
    const v4Title = await snap();
    check('v4 save recognized and migrated to schema v5', v4Title.save.hasCachedSave && v4Title.save.schemaVersion === 5, v4Title.save);
    migrated = await continueFromTitle();
    keySnapshots.v4Migrated = { save: migrated.save, worldTime: migrated.worldTime, proficiency: profSummary(migrated), equipment: migrated.inventory.equipment, quests: { ember: migrated.quests.ember, highland: migrated.quests.highland }, npcs: migrated.state.npcs };
    check(
      'v4 → v5 keeps world clock (day 3, day phase 10:15), quests, NPC talk and equipment while seeding day-3 growth defaults',
      migrated.worldTime.day === 3 &&
        migrated.worldTime.phase === 'day' &&
        Math.abs(migrated.worldTime.minuteOfDay - 616) < 12 &&
        migrated.quests.ember.status === 'completed' &&
        migrated.quests.highland.status === 'active' &&
        migrated.state.npcs.talked.keeper === 2 &&
        migrated.inventory.equipment.charm === 'ward-charm' &&
        migrated.state.proficiency.exploration.xp === 0 &&
        migrated.state.proficiency.daily.day === 3 &&
        attrsOf(migrated).defense === 9,
      keySnapshots.v4Migrated,
    );
    await shot('phase03d-e2e-v4-migrated.png');

    // --- tampered v5 sanitization ---
    const tamperedV5 = {
      version: 5,
      savedAt: nowIso,
      player: { x: 0, y: 2.1, z: 0, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: { activatedBeacons: ['grove'], gateCompleted: false },
      stats: { playTime: 12, distanceTraveled: 3 },
      settings: { soundEnabled: true },
      worldTime: { day: 2, minuteOfDay: 1080, timeScale: 0.8 },
      inventory: {
        capacity: 12,
        slots: [{ itemId: 'gale-blade', count: 1 }, { itemId: 'not-a-real-item', count: 5 }, null, null, null, null, null, null, null, null, null, null],
        equipment: { weapon: 'ward-charm', charm: 'not-real' },
      },
      proficiency: {
        exploration: { xp: 50_000, level: -3 },
        combat: { xp: 'lots', level: 9 },
        life: 300,
        claimedEvents: ['quest:ember', 'quest:ember', 'quest:fake', 'gather', 7],
        daily: { day: 2, exploration: 75, combat: -1, life: 999 },
      },
    };
    await writeRawSave(tamperedV5);
    await reloadToTitle();
    migrated = await continueFromTitle();
    await page.waitForTimeout(400);
    migrated = await snap();
    keySnapshots.tamperedV5 = { proficiency: profSummary(migrated), equipment: migrated.inventory.equipment, attributes: attrsOf(migrated), slots: migrated.inventory.slots, hud: { exploration: await hudRow('exploration'), combat: await hudRow('combat'), life: await hudRow('life') } };
    const tp = migrated.state.proficiency;
    check(
      'tampered v5 proficiency is clamped: exploration 50000→1170 Lv.10, combat garbage→0 Lv.1, life 300→Lv.4',
      tp.exploration.xp === 1170 && tp.exploration.level === 10 && tp.combat.xp === 0 && tp.combat.level === 1 && tp.life.xp === 300 && tp.life.level === 4,
      profSummary(migrated),
    );
    check('tampered claimedEvents deduped and filtered to real one-time IDs', JSON.stringify(tp.claimedEvents) === JSON.stringify(['quest:ember']), tp.claimedEvents);
    check('tampered daily repeat counters are clamped to per-track caps', tp.daily.day === 2 && tp.daily.exploration === 30 && tp.daily.combat === 0 && tp.daily.life === 60, tp.daily);
    check('tampered equipment (wrong slot / unknown id) and unknown inventory items are dropped', migrated.inventory.equipment.weapon === null && migrated.inventory.equipment.charm === null && itemCount(migrated, 'not-a-real-item') === 0 && itemCount(migrated, 'gale-blade') === 1, { equipment: migrated.inventory.equipment, slots: migrated.inventory.slots });
    check(
      'level cap attributes are derived correctly: Lv.10 exploration (maxStamina 118, moveSpeed 4.48) + Lv.4 life (maxHp 126, defense 7)',
      attrsOf(migrated).maxStamina === 118 && attrsOf(migrated).moveSpeed === 4.48 && attrsOf(migrated).maxHp === 126 && attrsOf(migrated).defense === 7 && attrsOf(migrated).attack === 18,
      attrsOf(migrated),
    );
    check(
      'level-capped HUD renders Lv.10 / Lv.1 / Lv.4 after loading tampered save',
      keySnapshots.tamperedV5.hud.exploration.level.includes('Lv.10') && keySnapshots.tamperedV5.hud.combat.level.includes('Lv.1') && keySnapshots.tamperedV5.hud.life.level.includes('Lv.4'),
      keySnapshots.tamperedV5.hud,
    );
    await shot('phase03d-e2e-v5-sanitized.png');

    // Capped proficiency ignores further XP awards.
    const cappedAward = await page.evaluate(() => window.__EVERWORLD__.awardProficiency('landmark:grove'));
    check('max-level exploration cannot exceed 1170 XP or Lv.10', cappedAward.state.proficiency.exploration.xp === 1170 && cappedAward.state.proficiency.exploration.level === 10, cappedAward.state.proficiency.exploration);

    // --- corrupt saves are rejected without crashing the game ---
    await writeRawSave({ version: 5, savedAt: 'bad-date', player: { x: 'NaN', y: null, z: {} }, camera: null, progress: 'broken', stats: {} });
    await reloadToTitle();
    const corruptTitle = await snap();
    check('structurally corrupt v5 save is rejected safely at title (no cached save, start available)', corruptTitle.mode === 'title' && corruptTitle.save.hasCachedSave === false && (await page.locator('#btn-continue').isVisible()) === false, corruptTitle.save);
    await writeRawSave('{this is not valid json');
    await reloadToTitle();
    const brokenStringTitle = await snap();
    check('non-object save payload is rejected safely at title', brokenStringTitle.mode === 'title' && brokenStringTitle.save.hasCachedSave === false && (await page.locator('#btn-start').isVisible()), brokenStringTitle.save);
    await page.click('#btn-start');
    await waitMode('intro');
    await page.click('#btn-intro-skip');
    await waitMode('playing');
    await page.waitForTimeout(600);
    const freshAfterCorrupt = await snap();
    check('a new game can still start after a corrupt save was rejected', freshAfterCorrupt.mode === 'playing' && freshAfterCorrupt.state.proficiency.exploration.level === 1 && freshAfterCorrupt.inventory.equipment.charm === null, { mode: freshAfterCorrupt.mode, prof: freshAfterCorrupt.state.proficiency.exploration });
    await shot('phase03d-e2e-corrupt-rejected-newgame.png');

    check('no browser console or page errors during Phase 03-D E2E', consoleErrors.length === 0, consoleErrors.slice(0, 6));
  } catch (error) {
    fatal = error instanceof Error ? `${error.stack ?? error.message}` : String(error);
    console.error('E2E FATAL:', error);
  } finally {
    if (browser) {
      try {
        await browser.close();
      } catch {
        // ignore
      }
    }
    server.kill();
  }

  const failed = checks.filter((entry) => !entry.passed).map((entry) => entry.name);
  passed = fatal === null && failed.length === 0 && checks.length > 0;
  const result = {
    timestamp: new Date().toISOString(),
    startedAt,
    passed,
    fatal,
    total: checks.length,
    passedCount: checks.filter((entry) => entry.passed).length,
    failed,
    checks,
    keySnapshots,
    consoleErrors,
    shots,
    evidence: { json: 'docs/evidence/phase03d-e2e.json', screenshots: shots.map((name) => `docs/evidence/${name}`) },
  };
  await mkdir(evidenceDir, { recursive: true });
  await writeFile(path.join(evidenceDir, 'phase03d-e2e.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  console.log(`\nPHASE 03-D E2E ${passed ? 'PASSED' : 'FAILED'} — ${result.passedCount}/${result.total} checks passed`);
  if (!passed) {
    if (fatal) console.error(fatal);
    if (serverLog.trim()) console.error(serverLog.trim());
    process.exitCode = 1;
  }
}

await main();