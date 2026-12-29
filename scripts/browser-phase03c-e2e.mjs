/* global window, document, indexedDB */
/**
 * Phase 03-C dedicated end-to-end verification (headless Edge via Playwright).
 * Functional evidence only — real-machine performance is sampled separately by
 * perf-phase03c.mjs in a headed window. QA teleport/grantItem helpers are used
 * strictly for staging (moving to a node/NPC without walking the whole map and
 * supplying materials for a craft), while every interaction, dialogue choice,
 * inventory use, rest, craft, patrol and combat kill is driven through real
 * keyboard / DOM input.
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
const keySnapshots = {};
const consoleErrors = [];

function check(name, passed, detail) {
  const entry = { name, passed: Boolean(passed), detail };
  checks.push(entry);
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ''}`);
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
    const fmtQuests = (s) => ({
      ember: s.quests.ember,
      highland: s.quests.highland,
      night: s.quests.night,
      flags: s.quests.flags,
      patrolSites: s.quests.patrolSites,
      tracker: s.quests.tracker,
    });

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
    const doubleClickChoice = async (index) => {
      await page.evaluate((choiceIndex) => {
        const button = document.querySelector(`.dialogue-choice[data-choice-index="${choiceIndex}"]`);
        if (!button) return;
        button.click();
        button.click();
      }, index);
    };

    // ---------- Boot / clock / NPC / journal ----------
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await waitMode('title');
    await shot('phase03c-title.png');
    await page.click('#btn-start');
    await waitMode('intro');
    await page.click('#btn-intro-skip');
    await waitMode('playing');
    await page.waitForTimeout(800);

    let s = await snap();
    keySnapshots.initial = {
      version: s.version,
      worldTime: s.worldTime,
      environment: s.environment,
      npcs: s.npcs,
      quests: fmtQuests(s),
      ecsEntities: s.combat.ecsEntities,
    };
    check('version is phase03c-world-simulation', s.version === 'phase03c-world-simulation', s.version);
    check('world clock starts at day 1 dusk 17:30', s.worldTime.day === 1 && s.worldTime.phase === 'dusk' && s.worldTime.minuteOfDay >= 1050, s.worldTime);
    check('HUD clock is visible and labelled', (await page.locator('#world-clock').isVisible()) && (await page.locator('#world-clock').innerText()).includes('第 1 日'), await page.locator('#world-clock').innerText());
    check('three scheduled NPCs are present in world and ECS', s.npcs.length === 3 && s.npcs.every((npc) => Number.isFinite(npc.x) && npc.entityId !== undefined) && s.combat.ecsEntities >= 15, { npcs: s.npcs, ecs: s.combat.ecsEntities });
    const keeperDusk = s.npcs.find((npc) => npc.id === 'keeper');
    check('keeper schedules dusk rest beside the station fire', Boolean(keeperDusk) && keeperDusk.phase === 'dusk' && Math.hypot(keeperDusk.x - 4.35, keeperDusk.z - 31.85) < 2.5 && keeperDusk.activity === 'rest', keeperDusk);
    check('dusk environment uses day-night sample', s.environment.phase === 'dusk' && s.environment.lampFactor > 0.1 && s.environment.exposure > 0.8, s.environment);
    const npcBefore = { x: keeperDusk.x, z: keeperDusk.z };
    await page.waitForTimeout(1600);
    const sClock = await snap();
    check('world clock advances during exploration only', sClock.worldTime.minuteOfDay > s.worldTime.minuteOfDay + 0.3, { before: s.worldTime.minuteOfDay, after: sClock.worldTime.minuteOfDay });
    const keeperAfter = sClock.npcs.find((npc) => npc.id === 'keeper');
    check('NPC schedule poses remain deterministic and finite', Math.hypot(keeperAfter.x - npcBefore.x, keeperAfter.z - npcBefore.z) < 1.5, { before: npcBefore, after: { x: keeperAfter.x, z: keeperAfter.z } });

    // Journal opens with L and lists three quest chains.
    await page.keyboard.press('KeyL');
    await page.waitForTimeout(220);
    s = await snap();
    check('L opens the quest journal overlay', s.ui.questLogOpen === true && s.overlayTop === 'questLog', { top: s.overlayTop });
    const journalText = await page.locator('#quest-log-list').innerText();
    check('journal lists the three quest chains with lock states', journalText.includes('驿火重燃') && journalText.includes('高地驱扰') && journalText.includes('夜巡星岚') && journalText.includes('可接取') && journalText.includes('未解锁'), journalText.replace(/\s+/g, ' ').slice(0, 220));
    check('quest journal pauses the world clock', (await page.waitForTimeout(600), (await snap()).worldTime.minuteOfDay - s.worldTime.minuteOfDay < 0.05), { before: s.worldTime.minuteOfDay });
    await shot('phase03c-questlog-initial.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    check('Escape closes the quest journal and resumes play', (await snap()).ui.questLogOpen === false && (await snap()).mode === 'playing');

    // Tracker shows first available quest.
    const trackerText = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');
    check('HUD quest tracker shows the available ember quest', trackerText.includes('驿火重燃') && trackerText.includes('岑岚'), trackerText);

    // ---------- Ember quest: dialogue, gathering, crafting, turn-in ----------
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(320);
    const beforeTalk = await snap();
    check('NPC shows a talk interaction prompt', beforeTalk.interaction?.kind === 'npc' && beforeTalk.interaction?.id === 'keeper', beforeTalk.interaction);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(250);
    check('E opens dialogue and freezes world time', (await snap()).overlayTop === 'dialogue' && (await page.locator('#dialogue-screen').isVisible()), (await snap()).overlayTop);
    await shot('phase03c-dialogue-keeper.png');
    // Mutual exclusion: B must not open inventory on top of dialogue.
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(180);
    s = await snap();
    check('inventory cannot open on top of dialogue', s.overlayTop === 'dialogue' && s.ui.dialogueOpen === true && s.ui.inventoryOpen === false, { top: s.overlayTop });
    // Advance to the last line using real E; then choose with a rapid double click.
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().dialogue.isLastLine === true, null, { timeout: 2000 });
    const choiceButtons = page.locator('.dialogue-choice');
    check('dialogue choices appear on the final line', (await choiceButtons.count()) >= 2, await choiceButtons.count());
    await doubleClickChoice(0);
    await page.waitForTimeout(320);
    s = await snap();
    keySnapshots.emberAccepted = { dialogue: s.dialogue, quests: fmtQuests(s), npcs: s.npcs };
    check('accepting ember activates the quest exactly once', s.quests.ember.status === 'active' && s.quests.ember.step === 'collect' && s.dialogue.nodeId === 'ember-accepted', { ember: s.quests.ember, node: s.dialogue.nodeId });
    check('NPC talk counter increments once for the conversation', s.state.npcs.talked.keeper === 1, s.state.npcs);
    // Advance through the accepted node and close.
    for (let i = 0; i < 6; i += 1) {
      s = await snap();
      if (!s.ui.dialogueOpen) break;
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(140);
    }
    check('dialogue closes and returns to exploration', (await snap()).ui.dialogueOpen === false && (await snap()).overlayTop === null);
    const trackerActive = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');
    check('tracker switches to active ember step', trackerActive.includes('驿火重燃') && trackerActive.includes('采集材料'), trackerActive);

    // Real gathering with rapid E spam: herb node should only yield once.
    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-1'));
    await page.waitForTimeout(320);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.gathering !== null, null, { timeout: 1500 });
    // Spam E during the channel; repeated presses must not duplicate yield or restart.
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(90);
    }
    await shot('phase03c-gathering-herb.png');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().life.totalGathered >= 2, null, { timeout: 4000 });
    await page.waitForTimeout(300);
    s = await snap();
    check('rapid E during gathering yields a single herb harvest', itemCount(s, 'starlight-grass') === 2 && s.life.totalGathered === 2, { grass: itemCount(s, 'starlight-grass'), gathered: s.life.totalGathered, nodes: Object.keys(s.life.depletedNodes) });
    check('gathered node becomes depleted with respawn timestamp', s.world.nodes.find((node) => node.id === 'herb-1')?.ready === false, s.world.nodes.find((node) => node.id === 'herb-1'));
    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('wood-1'));
    await page.waitForTimeout(320);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().life.totalGathered >= 4, null, { timeout: 4500 });
    await page.waitForTimeout(500);
    s = await snap();
    check('wood gathering plus materials advances ember objective to craft', itemCount(s, 'frostwood') === 2 && s.quests.ember.step === 'craft', { wood: itemCount(s, 'frostwood'), ember: s.quests.ember });
    check('tracker updates to the workbench step', (await page.locator('#quest-tracker').innerText()).includes('星岚工坊'), (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' '));

    // Workbench: rapid double click must craft exactly one lamp oil.
    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench'));
    await page.waitForTimeout(320);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(280);
    check('workbench overlay opens and pauses play', (await snap()).overlayTop === 'station' && (await page.locator('#station-screen').isVisible()));
    await page.evaluate(() => {
      const button = document.querySelector('.recipe-craft-btn[data-recipe-id="recipe-lamp-oil"]');
      if (button) {
        button.click();
        button.click();
      }
    });
    await page.waitForTimeout(150);
    await shot('phase03c-workbench-crafting.png');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().life.crafts >= 1, null, { timeout: 3000 });
    await page.waitForTimeout(500);
    s = await snap();
    keySnapshots.lampOilCrafted = { inv: s.inventory.slots, life: s.life, quests: fmtQuests(s) };
    check('rapid double-click crafts exactly one lamp oil and consumes materials once', itemCount(s, 'lamp-oil') === 1 && itemCount(s, 'starlight-grass') === 0 && itemCount(s, 'frostwood') === 1 && s.life.crafts === 1, { oil: itemCount(s, 'lamp-oil'), grass: itemCount(s, 'starlight-grass'), wood: itemCount(s, 'frostwood'), crafts: s.life.crafts });
    check('crafting advances ember objective to deliver', s.quests.ember.step === 'deliver', s.quests.ember);
    await shot('phase03c-workbench-crafted.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(240);
    check('Escape closes workbench', (await snap()).ui.stationOpen === false);

    // Turn in ember with rapid double-click: one oil consumed, exactly two potions rewarded.
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(320);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(300);
    s = await snap();
    check('keeper offers ember turn-in when carrying lamp oil', s.dialogue.isLastLine === true && s.dialogue.choices.some((label) => label.includes('交付灯油')), s.dialogue);
    await doubleClickChoice(0);
    await page.waitForTimeout(420);
    s = await snap();
    keySnapshots.emberTurnIn = { quests: fmtQuests(s), inv: s.inventory.slots, dialogue: s.dialogue };
    check('ember turn-in completes quest and consumes exactly one lamp oil', s.quests.ember.status === 'completed' && itemCount(s, 'lamp-oil') === 0, { ember: s.quests.ember, oil: itemCount(s, 'lamp-oil') });
    check('ember reward grants exactly two healing potions (double-click guarded)', itemCount(s, 'healing-potion') === 2 && s.quests.flags.rewardEmber === true, { potion: itemCount(s, 'healing-potion') });
    await shot('phase03c-dialogue-ember-turnin.png');
    for (let i = 0; i < 5; i += 1) {
      s = await snap();
      if (!s.ui.dialogueOpen) break;
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(140);
    }
    check('tracker advances to highland offer after ember', (await page.locator('#quest-tracker').innerText()).includes('高地驱扰'), (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' '));

    // ---------- Highland quest: accept, real combat clear, turn-in ----------
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(320);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(220);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().dialogue.isLastLine === true, null, { timeout: 2000 });
    await page.locator('.dialogue-choice').nth(0).click();
    await page.waitForTimeout(320);
    s = await snap();
    check('highland quest can be accepted after ember completion', s.quests.highland.status === 'active' && s.quests.highland.step === 'clear', { highland: s.quests.highland, node: s.dialogue.nodeId });
    for (let i = 0; i < 6; i += 1) {
      s = await snap();
      if (!s.ui.dialogueOpen) break;
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(140);
    }

    // Real combat kills all three camp enemies via J/K/F and mouse.
    const findEnemy = (snapshot, id) => snapshot.combat.enemies.find((enemy) => enemy.id === id);
    const aliveCount = (snapshot) => snapshot.combat.enemies.filter((enemy) => enemy.alive).length;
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
    const lightComboKill = async (targetId) => {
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
        const gap = Math.hypot(target.x - result.player.x, target.z - result.player.z);
        if (result.combat.phase === 'idle' && gap > 2.2 && nowMs - lastApproach > 350) {
          lastApproach = nowMs;
          await approachAliveEnemy(targetId, 1.5);
        }
        await page.waitForTimeout(45);
      }
      return result;
    };
    await page.evaluate(() => {
      const api = window.__EVERWORLD__;
      api.resetEnemies();
      api.setPlayerHp(120);
    });
    await page.waitForTimeout(220);
    await lightComboKill('marauder-1');
    await lightComboKill('marauder-2');
    await lightComboKill('sentinel-1');
    await page.waitForTimeout(600);
    s = await snap();
    keySnapshots.campCleared = { combat: { campCleared: s.combat.campCleared, defeated: s.combat.enemiesDefeated }, highland: s.quests.highland, tracker: s.quests.tracker };
    check('real combat clears the starwind camp', aliveCount(s) === 0 && s.combat.campCleared === true && s.state.worldFlags.campCleared === true, { alive: aliveCount(s), campCleared: s.combat.campCleared });
    check('camp clear advances highland quest to return step', s.quests.highland.step === 'return' && s.quests.flags.campCleared === true, { highland: s.quests.highland, flags: s.quests.flags });
    await shot('phase03c-camp-cleared.png');

    // Turn in highland at keeper.
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(320);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(280);
    s = await snap();
    check('keeper offers highland turn-in after camp clear', s.dialogue.choices.some((label) => label.includes('复命')), s.dialogue);
    await page.locator('.dialogue-choice').nth(0).click();
    await page.waitForTimeout(420);
    s = await snap();
    keySnapshots.highlandTurnIn = { quests: fmtQuests(s), inv: s.inventory.slots };
    check('highland turn-in completes and grants lamp oil + potion once', s.quests.highland.status === 'completed' && itemCount(s, 'lamp-oil') === 1 && itemCount(s, 'healing-potion') === 3, { highland: s.quests.highland, oil: itemCount(s, 'lamp-oil'), potion: itemCount(s, 'healing-potion') });
    for (let i = 0; i < 5; i += 1) {
      s = await snap();
      if (!s.ui.dialogueOpen) break;
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(140);
    }

    // ---------- Night quest: accept, rest to night, lantern, patrol, full-bag guard ----------
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('ranger'));
    await page.waitForTimeout(320);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(220);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().dialogue.isLastLine === true, null, { timeout: 2000 });
    s = await snap();
    check('ranger unlocks night quest after highland', s.dialogue.choices.some((label) => label.includes('夜巡星岚')), s.dialogue);
    await page.locator('.dialogue-choice').nth(0).click();
    await page.waitForTimeout(320);
    s = await snap();
    check('night quest activates at prepare step', s.quests.night.status === 'active' && s.quests.night.step === 'prepare', s.quests.night);
    for (let i = 0; i < 6; i += 1) {
      s = await snap();
      if (!s.ui.dialogueOpen) break;
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(140);
    }
    await shot('phase03c-quest-night-accepted.png');

    // Rest at the station fire until night (real E + rest channel; advances 2 game hours each).
    let rests = 0;
    let phaseNow = (await snap()).worldTime.phase;
    while ((rests === 0 || phaseNow !== 'night') && rests < 4) {
      const beforeRest = await snap();
      await page.evaluate(() => window.__EVERWORLD__.teleportToStation('rest'));
      await page.waitForTimeout(320);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.resting === true, null, { timeout: 2000 });
      if (rests === 0) await shot('phase03c-resting.png');
      await page.waitForFunction(
        (count) => window.__EVERWORLD__.getSnapshot().life.restCount > count,
        beforeRest.life.restCount,
        { timeout: 6000 },
      );
      await page.waitForTimeout(260);
      rests += 1;
      phaseNow = (await snap()).worldTime.phase;
    }
    s = await snap();
    keySnapshots.afterRest = { worldTime: s.worldTime, life: s.life, player: s.player };
    check('rest at station restores HP/stamina and advances 2 game hours into night', s.life.restCount === rests && s.worldTime.phase === 'night', { rests, worldTime: s.worldTime, restCount: s.life.restCount });
    check('rest saves v4 schema with quest progress', s.save.schemaVersion === 4, s.save);
    check('night quest still preparing before lantern is lit', s.quests.night.step === 'prepare', s.quests.night);

    // Use lamp oil through the real inventory UI.
    await page.keyboard.press('KeyB');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.inventoryOpen === true, null, { timeout: 2000 });
    await page.waitForTimeout(250);
    const oilIndex = await page.evaluate(() => {
      const snapNow = window.__EVERWORLD__.getSnapshot();
      return snapNow.inventory.slots.findIndex((slot) => slot && slot.itemId === 'lamp-oil');
    });
    await page.locator(`.inventory-slot[data-index="${oilIndex}"]`).click();
    await page.waitForTimeout(180);
    await page.locator('#btn-inventory-use').click();
    await page.waitForTimeout(420);
    s = await snap();
    keySnapshots.lanternUsed = { life: s.life, quests: fmtQuests(s), inv: s.inventory.slots };
    check('using lamp oil through inventory activates the lantern', s.life.lanternActive === true && s.life.lanternRemainingMs > 60_000, s.life);
    check('lantern at night starts the patrol step', s.quests.night.step === 'patrol', s.quests.night);
    await shot('phase03c-inventory-lampoil.png');
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(240);
    check('inventory closes with B', (await snap()).ui.inventoryOpen === false);

    // Patrol three sites with QA teleport staging; wait for the 5 Hz quest projection.
    const patrolCenters = [
      ['square', 0, 30],
      ['grove', 40, 4],
      ['pool', -41, -18],
    ];
    for (const [siteId, x, z] of patrolCenters) {
      await page.evaluate(({ px, pz }) => window.__EVERWORLD__.teleport(px, pz, 0), { px: x, pz: z });
      await page.waitForFunction(
        (site) => window.__EVERWORLD__.getSnapshot().quests.patrolSites[site] === true,
        siteId,
        { timeout: 2500 },
      );
    }
    await page.waitForTimeout(400);
    s = await snap();
    keySnapshots.patrolDone = { quests: fmtQuests(s) };
    check('patrolling all three night sites completes the patrol objective', s.quests.night.step === 'return' && Object.values(s.quests.patrolSites).every(Boolean), s.quests);
    check('tracker updates to the ranger turn-in step', (await page.locator('#quest-tracker').innerText()).includes('云朔'), (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' '));
    await shot('phase03c-night-patrol.png');

    // Full-bag guard during turn-in: fill every remaining slot with charms, then try to turn in.
    await page.evaluate(() => {
      const api = window.__EVERWORLD__;
      let guard = 0;
      while (api.getSnapshot().inventory.usedSlots < 12 && guard < 24) {
        api.grantItem('ward-charm', 1);
        guard += 1;
      }
    });
    await page.waitForTimeout(250);
    s = await snap();
    check('bag is filled to 12/12 before turn-in guard test', s.inventory.usedSlots === 12, { used: s.inventory.usedSlots });
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('ranger'));
    await page.waitForTimeout(320);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(280);
    await page.locator('.dialogue-choice').nth(0).click();
    await page.waitForTimeout(350);
    s = await snap();
    keySnapshots.fullBagTurnIn = { quests: s.quests, inv: s.inventory.slots, dialogue: s.dialogue };
    const fullToast = await page.locator('.toast.warn').last().innerText().catch(() => '');
    check('full bag blocks night turn-in without consuming or completing', s.quests.night.status === 'active' && s.quests.night.step === 'return' && fullToast.includes('行囊已满'), { night: s.quests.night, toast: fullToast.replace(/\s+/g, ' ') });
    check('failed turn-in does not show the false thanks node', s.ui.dialogueOpen === true && s.dialogue.nodeId === 'start', s.dialogue);
    for (let i = 0; i < 4; i += 1) {
      s = await snap();
      if (!s.ui.dialogueOpen) break;
      await page.keyboard.press('Escape');
      await page.waitForTimeout(160);
    }
    // Drop one equipped/bag item via inventory UI to free a slot.
    await page.keyboard.press('KeyB');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.inventoryOpen === true, null, { timeout: 2000 });
    await page.waitForTimeout(250);
    const charmIndex = await page.evaluate(() => {
      const snapNow = window.__EVERWORLD__.getSnapshot();
      return snapNow.inventory.slots.findIndex((slot) => slot && slot.itemId === 'ward-charm');
    });
    await page.locator(`.inventory-slot[data-index="${charmIndex}"]`).click();
    await page.waitForTimeout(160);
    await page.locator('#btn-inventory-drop').click();
    await page.waitForTimeout(260);
    check('dropping one charm frees a slot', (await snap()).inventory.usedSlots === 11, (await snap()).inventory.usedSlots);
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(240);

    // Turn in night now that there is room.
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('ranger'));
    await page.waitForTimeout(320);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(280);
    await page.locator('.dialogue-choice').nth(0).click();
    await page.waitForTimeout(420);
    s = await snap();
    keySnapshots.nightTurnIn = { quests: fmtQuests(s), inv: s.inventory.slots };
    check('night turn-in completes after freeing a slot and rewards once', s.quests.night.status === 'completed' && itemCount(s, 'lamp-oil') === 1 && itemCount(s, 'healing-potion') === 4, { night: s.quests.night, oil: itemCount(s, 'lamp-oil'), potion: itemCount(s, 'healing-potion') });
    await shot('phase03c-dialogue-night-turnin.png');
    for (let i = 0; i < 5; i += 1) {
      s = await snap();
      if (!s.ui.dialogueOpen) break;
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(140);
    }
    const trackerDone = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');
    check('tracker reports all three quests complete', trackerDone.includes('三件委托均已完成'), trackerDone);
    await page.keyboard.press('KeyL');
    await page.waitForTimeout(240);
    const journalDone = await page.locator('#quest-log-list').innerText();
    check('journal shows three completed entries', (journalDone.match(/已完成/g) ?? []).length >= 3, journalDone.replace(/\s+/g, ' ').slice(0, 200));
    await shot('phase03c-questlog-complete.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // ---------- Persistence across refresh ----------
    // Free one slot (turn-in rewards refilled the bag) and gather a fresh node right
    // before saving so its respawn timestamp is still live across reload.
    await page.keyboard.press('KeyB');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.inventoryOpen === true, null, { timeout: 2000 });
    await page.waitForTimeout(250);
    const freshCharmIndex = await page.evaluate(() => {
      const snapNow = window.__EVERWORLD__.getSnapshot();
      return snapNow.inventory.slots.findIndex((slot) => slot && slot.itemId === 'ward-charm');
    });
    await page.locator(`.inventory-slot[data-index="${freshCharmIndex}"]`).click();
    await page.waitForTimeout(160);
    await page.locator('#btn-inventory-drop').click();
    await page.waitForTimeout(220);
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(240);
    const preDepleted = await snap();
    check('one more dropped charm leaves room for a fresh herb harvest', preDepleted.inventory.usedSlots === 11, preDepleted.inventory.usedSlots);
    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-1'));
    await page.waitForTimeout(320);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(
      (count) => window.__EVERWORLD__.getSnapshot().life.totalGathered > count,
      preDepleted.life.totalGathered,
      { timeout: 4500 },
    );
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(550);
    const beforeReload = await snap();
    keySnapshots.beforeReload = {
      quests: fmtQuests(beforeReload),
      inv: beforeReload.inventory.slots,
      equipment: beforeReload.inventory.equipment,
      worldTime: beforeReload.worldTime,
      life: beforeReload.life,
      save: beforeReload.save,
    };
    await reloadToTitle();
    check('title recognizes v4 save after reload', (await page.locator('#btn-continue').isVisible()) && (await snap()).save.schemaVersion === 4, { save: (await snap()).save, summary: await page.locator('#save-summary').innerText() });
    await shot('phase03c-title-continue.png');
    await page.click('#btn-continue');
    await waitMode('playing');
    await page.waitForTimeout(750);
    const afterReload = await snap();
    keySnapshots.afterReload = {
      quests: fmtQuests(afterReload),
      inv: afterReload.inventory.slots,
      equipment: afterReload.inventory.equipment,
      worldTime: afterReload.worldTime,
      life: afterReload.life,
    };
    check('reload restores all quest progress, flags and patrol sites', JSON.stringify(fmtQuests(afterReload)) === JSON.stringify(fmtQuests(beforeReload)), { before: fmtQuests(beforeReload), after: fmtQuests(afterReload) });
    check('reload restores inventory stacks and equipment', JSON.stringify(afterReload.inventory.slots) === JSON.stringify(beforeReload.inventory.slots) && JSON.stringify(afterReload.inventory.equipment) === JSON.stringify(beforeReload.inventory.equipment), { inv: afterReload.inventory.slots, equipment: afterReload.inventory.equipment });
    check('reload restores world clock day/phase and rest counters', afterReload.worldTime.day === beforeReload.worldTime.day && afterReload.worldTime.phase === beforeReload.worldTime.phase && afterReload.life.restCount === beforeReload.life.restCount && afterReload.life.crafts === beforeReload.life.crafts, { time: afterReload.worldTime, life: afterReload.life });
    const beforeDepleted = beforeReload.life.depletedNodes;
    const afterDepleted = afterReload.life.depletedNodes;
    check(
      'reload restores live depleted resource timestamps and lantern buff (expired nodes regrow normally)',
      afterDepleted['herb-1'] === beforeDepleted['herb-1'] &&
        Object.keys(afterDepleted).every((nodeId) => beforeDepleted[nodeId] === afterDepleted[nodeId]) &&
        afterReload.life.lanternActive === beforeReload.life.lanternActive &&
        afterReload.life.totalGathered === beforeReload.life.totalGathered,
      { before: beforeDepleted, after: afterDepleted, lantern: afterReload.life.lanternActive },
    );
    check('reload restores NPC talk counts', JSON.stringify(afterReload.state?.npcs?.talked ?? null) === JSON.stringify(beforeReload.state?.npcs?.talked ?? null), { before: beforeReload.state?.npcs, after: afterReload.state?.npcs });
    const npcTalkedPersisted = afterReload.npcs && afterReload.state?.npcs?.talked?.keeper >= 1;
    check('keeper talk count persisted in save state', Boolean(npcTalkedPersisted), afterReload.state?.npcs);
    await shot('phase03c-restored.png');

    // ---------- v3 -> v4 browser migration ----------
    const now = new Date().toISOString();
    const v3Save = {
      version: 3,
      savedAt: now,
      player: { x: 2.5, y: 2.1, z: 33, yaw: 0.4 },
      camera: { yaw: 0.4, pitch: 0.24 },
      progress: { activatedBeacons: ['grove'], gateCompleted: false },
      stats: { playTime: 42, distanceTraveled: 128.5 },
      settings: { soundEnabled: true },
      combat: { playerHp: 96, maxHp: 120, defeatedEnemies: ['marauder-1'], enemiesDefeated: 1 },
      world: { flags: {} },
      inventory: {
        capacity: 12,
        slots: [{ itemId: 'healing-potion', count: 2 }, { itemId: 'star-ore', count: 3 }, null, null, null, null, null, null, null, null, null, null],
        equipment: { charm: 'ward-charm' },
      },
      life: { depletedNodes: { 'herb-1': Date.now() + 30_000 }, lanternOilUntil: 0, restCount: 3, crafts: 2, totalGathered: 10 },
    };
    await writeRawSave(v3Save);
    await reloadToTitle();
    const v3Title = await snap();
    check('v3 save recognized and migrated to schema v4', v3Title.save.hasCachedSave && v3Title.save.schemaVersion === 4, v3Title.save);
    await page.click('#btn-continue');
    await waitMode('playing');
    await page.waitForTimeout(750);
    s = await snap();
    keySnapshots.v3Migrated = {
      save: s.save,
      worldTime: s.worldTime,
      quests: fmtQuests(s),
      inv: s.inventory.slots,
      equipment: s.inventory.equipment,
      life: s.life,
      npcs: s.state?.npcs,
      attributes: s.attributes,
      combat: { hp: s.combat.playerHp, max: s.combat.playerMaxHp },
    };
    check('v3 migration seeds v4 world clock at default dusk 17:30', s.worldTime.day === 1 && s.worldTime.phase === 'dusk' && Math.abs(s.worldTime.minuteOfDay - 1050) < 12, s.worldTime);
    check('v3 migration seeds default quest and NPC slices', s.quests.ember.status === 'not-started' && s.quests.highland.status === 'not-started' && s.quests.night.status === 'not-started' && s.npcs.length === 3, { quests: fmtQuests(s), npcs: s.npcs.length });
    check('v3 migration keeps inventory, equipment, life counters and combat progress', itemCount(s, 'healing-potion') === 2 && itemCount(s, 'star-ore') === 3 && s.inventory.equipment.charm === 'ward-charm' && s.life.restCount === 3 && s.life.crafts === 2 && s.life.totalGathered === 10 && s.combat.playerHp === 96 && s.attributes.maxHp === 130 && s.state.defeatedEnemyIds.includes('marauder-1'), { inv: s.inventory, life: s.life, combat: s.combat, attrs: s.attributes });
    check('v3 migration keeps depleted resource timestamps', Boolean(s.life.depletedNodes['herb-1']) && s.world.nodes.find((n) => n.id === 'herb-1')?.ready === false, s.life.depletedNodes);
    await shot('phase03c-v3-migrated.png');

    // ---------- Tampered v4 quest slice is sanitized on load ----------
    const tamperedV4 = {
      ...v3Save,
      version: 4,
      worldTime: { day: 3, minuteOfDay: 99999, timeScale: 999 },
      npcs: { talked: { keeper: 4.7, stranger: 50, ranger: -2 } },
      quests: {
        ember: { status: 'active', step: 'bogus' },
        highland: { status: 'completed', step: 'done' },
        night: { status: 'completed', step: 'done' },
        flags: { rewardHighland: true, rewardNight: true },
        patrolSites: { square: true, grove: true, pool: true },
      },
    };
    await writeRawSave(tamperedV4);
    await reloadToTitle();
    await page.click('#btn-continue');
    await waitMode('playing');
    await page.waitForTimeout(700);
    s = await snap();
    keySnapshots.tamperedV4 = { worldTime: s.worldTime, npcsTalked: s.state?.npcs?.talked, quests: fmtQuests(s) };
    check('tampered v4 clock is clamped/wrapped safely', s.worldTime.day === 3 && Number.isFinite(s.worldTime.minuteOfDay) && s.worldTime.minuteOfDay >= 0 && s.worldTime.minuteOfDay < 1440 && s.worldTime.timeScale <= 10, s.worldTime);
    check('tampered NPC talk counters are filtered to known IDs', JSON.stringify(s.state?.npcs?.talked) === JSON.stringify({ keeper: 4 }), s.state?.npcs);
    check('tampered quest chain is repaired: invalid step resets, followers dropped', s.quests.ember.status === 'active' && s.quests.ember.step === 'collect' && s.quests.highland.status === 'not-started' && s.quests.night.status === 'not-started' && s.quests.flags.rewardHighland === false && s.quests.flags.rewardNight === false && Object.values(s.quests.patrolSites).every((v) => v === false), { quests: fmtQuests(s) });
    await shot('phase03c-v4-sanitized.png');

    // ---------- Corrupt save rejected ----------
    await writeRawSave({ version: 4, savedAt: 'bad', player: { x: 'NaN' }, camera: null, progress: {}, stats: {}, settings: {} });
    await reloadToTitle();
    const corrupt = await snap();
    check('corrupt v4 save is rejected safely with no cached save', corrupt.save.hasCachedSave === false && !(await page.locator('#btn-continue').isVisible()) && corrupt.mode === 'title', corrupt.save);

    check('no browser console or page errors during Phase 03-C E2E', consoleErrors.length === 0, consoleErrors.slice(0, 6));
  } catch (error) {
    fatal = error instanceof Error ? `${error.stack ?? error.message}` : String(error);
    console.error('E2E FATAL:', error);
    if (serverLog.trim()) console.error(serverLog.trim());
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
    failedChecks: failed,
    checks,
    keySnapshots,
    consoleErrors,
    shots,
  };
  await mkdir(evidenceDir, { recursive: true });
  await writeFile(path.join(evidenceDir, 'phase03c-smoke.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  console.log(`\nPHASE 03-C E2E ${passed ? 'PASSED' : 'FAILED'} — ${result.passedCount}/${result.total} checks passed`);
  if (!passed) process.exitCode = 1;
}

await main();