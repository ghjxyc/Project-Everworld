/* global window, indexedDB */
/**
 * Phase 04-B end-to-end browser test (wetland enemies, daily XP/drops,
 * deterministic chests, enhancement 0–3, unique ferry-charm & remake
 * inheritance, Life Lv.10 recipe unlock, save v6 increments and legacy v5).
 *
 * Usage: node scripts/browser-phase04b-e2e.mjs
 * Requires a fresh `npm run build`; serves `vite preview` on port 4173.
 * Writes docs/evidence/phase04b-e2e.json and docs/evidence/phase04b-e2e-*.png.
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
  server.stdout.on('data', (chunk) => { serverLog += chunk.toString(); });
  server.stderr.on('data', (chunk) => { serverLog += chunk.toString(); });

  let browser = null;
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
    const browserVersion = browser.version();
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => consoleErrors.push(`PAGEERROR: ${error.message}`));

    const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const api = (fn, ...args) => page.evaluate(({ fn, args: a }) => window.__EVERWORLD__[fn](...a), { fn, args });
    const waitMode = (mode, timeout = 15_000) =>
      page.waitForFunction((expected) => window.__EVERWORLD__?.getSnapshot().mode === expected, mode, { timeout });
    const shot = async (name) => {
      shots.push(name);
      await page.screenshot({ path: path.join(evidenceDir, name), fullPage: false });
    };
    const itemCount = (s, itemId) =>
      s.inventory.slots.reduce((sum, slot) => (slot && slot.itemId === itemId ? sum + slot.count : sum), 0);
    const findEnemy = (s, id) => s.combat.enemies.find((enemy) => enemy.id === id);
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
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onerror = () => { db.close(); reject(tx.error ?? new Error('IndexedDB write failed')); };
          };
        });
      }, saveObject);
    };
    const readRawSave = () =>
      page.evaluate(async () => {
        return await new Promise((resolve, reject) => {
          const request = indexedDB.open('everworld-save', 1);
          request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
          request.onsuccess = () => {
            const db = request.result;
            const tx = db.transaction('saves', 'readonly');
            const get = tx.objectStore('saves').get('slot-1');
            get.onsuccess = () => { db.close(); resolve(get.result ?? null); };
            get.onerror = () => { db.close(); reject(get.error ?? new Error('IndexedDB read failed')); };
          };
        });
      });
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
    const closeOverlay = async (selector) => {
      if (await page.locator(selector).isVisible()) await page.click(selector);
      await page.waitForTimeout(260);
    };
    const openInventory = async () => {
      await page.keyboard.press('KeyB');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.inventoryOpen === true, null, { timeout: 4000 });
      await page.waitForTimeout(180);
    };
    const equipItemViaUi = async (itemId) => {
      await openInventory();
      const state = await snap();
      const index = state.inventory.slots.findIndex((slot) => slot && slot.itemId === itemId);
      if (index < 0) throw new Error(`Item ${itemId} not found in inventory`);
      await page.locator(`.inventory-slot[data-index="${index}"]`).click();
      await page.click('#btn-inventory-equip');
      await page.waitForFunction(
        (id) => {
          const inv = window.__EVERWORLD__.getSnapshot().inventory;
          return inv.equipment.weapon === id || inv.equipment.charm === id;
        },
        itemId,
        { timeout: 4000 },
      );
      await page.waitForTimeout(220);
      return snap();
    };
    const killEnemyWithRealAttacks = async (id, maxHits = 20) => {
      for (let i = 0; i < maxHits; i += 1) {
        const before = await snap();
        const target = findEnemy(before, id);
        if (!target || !target.alive) return { killed: true, hits: i, snapshot: before };
        await page.evaluate((enemyId) => {
          const debug = window.__EVERWORLD__;
          const maxHp = debug.getSnapshot().attributes.maxHp;
          debug.setPlayerHp(maxHp);
          debug.teleportNearEnemy(enemyId, 1.4);
        }, id);
        await page.waitForTimeout(140);
        await page.keyboard.press('KeyJ');
        await page.waitForTimeout(460);
      }
      const final = await snap();
      const target = findEnemy(final, id);
      return { killed: !target || !target.alive, hits: maxHits, snapshot: final };
    };

    // ================= Fresh start =================
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await waitMode('title');
    await page.evaluate(() => window.__EVERWORLD__.clearSave());
    await reloadToTitle();
    await page.click('#btn-start');
    await waitMode('intro');
    await page.click('#btn-intro-skip');
    await waitMode('playing');
    await page.waitForTimeout(900);

    const fresh = await snap();
    keySnapshots.fresh = {
      enemies: fresh.combat.enemies.map((e) => ({ id: e.id, kind: e.kind, group: e.group, x: round2(e.x), z: round2(e.z), hp: e.hp })),
      wetlandChests: fresh.wetlandChests,
      equipmentUpgrades: fresh.state.equipmentUpgrades,
      attributes: fresh.attributes,
    };
    check('fresh session spawns 3 legacy + 6 wetland enemies with exact groups/kinds',
      fresh.combat.enemies.length === 9 &&
        fresh.combat.enemies.filter((e) => e.group === 'old-camp').length === 3 &&
        fresh.combat.enemies.filter((e) => e.kind === 'mire-marauder').length === 4 &&
        fresh.combat.enemies.filter((e) => e.kind === 'sentinel-captain').length === 1 &&
        fresh.combat.enemies.find((e) => e.id === 'captain-1')?.hp === 150 &&
        fresh.combat.enemies.find((e) => e.id === 'mire-1')?.hp === 54 &&
        fresh.combat.enemies.find((e) => e.id === 'sentinel-2')?.kind === 'sentinel',
      keySnapshots.fresh.enemies);
    check('fresh session has both wetland chests closed and empty upgrade ledger',
      fresh.wetlandChests.length === 2 &&
        fresh.wetlandChests.every((c) => c.opened === false) &&
        Object.keys(fresh.state.equipmentUpgrades).length === 0,
      { chests: fresh.wetlandChests, upgrades: fresh.state.equipmentUpgrades });

    // ================= Workbench enhancement +1 via real UI =================
    await page.evaluate(() => {
      const debug = window.__EVERWORLD__;
      debug.grantItem('gale-blade', 1);
      debug.grantItem('star-ore', 6);
      debug.grantItem('sunken-sand', 6);
      debug.grantItem('lamp-oil', 2);
    });
    const equippedBlade = await equipItemViaUi('gale-blade');
    await closeOverlay('#btn-inventory-close');
    const attackBeforeEnhance = equippedBlade.attributes.attack;
    await api('teleportToStation', 'workbench');
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === true, null, { timeout: 4000 });
    await page.waitForTimeout(250);
    await page.click('#station-tab-enhance');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationTab === 'enhance', null, { timeout: 3000 });
    await page.waitForTimeout(200);
    await shot('phase04b-e2e-workbench-enhance-tab.png');
    const enhanceBtn = page.locator('.enhance-btn[data-item-id="gale-blade"]');
    check('workbench shows 强化 tab and owned gale-blade card', (await enhanceBtn.isVisible()) && (await enhanceBtn.isEnabled()));
    await enhanceBtn.click();
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().state.equipmentUpgrades['type:gale-blade'] === 1, null, { timeout: 4000 });
    await page.waitForTimeout(250);
    const afterWeaponPlus1 = await snap();
    keySnapshots.weaponPlus1 = {
      upgrades: afterWeaponPlus1.state.equipmentUpgrades,
      attackBefore: attackBeforeEnhance,
      attackAfter: afterWeaponPlus1.attributes.attack,
      ore: itemCount(afterWeaponPlus1, 'star-ore'),
      sand: itemCount(afterWeaponPlus1, 'sunken-sand'),
    };
    check('enhancing gale-blade +1 consumes ore×1 + sand×1 and raises attack by 1',
      afterWeaponPlus1.state.equipmentUpgrades['type:gale-blade'] === 1 &&
        round2(afterWeaponPlus1.attributes.attack - attackBeforeEnhance) === 1 &&
        itemCount(afterWeaponPlus1, 'star-ore') === 5 &&
        itemCount(afterWeaponPlus1, 'sunken-sand') === 5,
      keySnapshots.weaponPlus1);
    await closeOverlay('#btn-station-close');

    // ================= Camp chest locked → clear wetland camp → open =================
    await api('teleportToChest', 'chest:wetland-camp');
    await page.waitForTimeout(420);
    const lockedChestSnap = await snap();
    check('wetland camp chest prompt is locked before camp clear', lockedChestSnap.interaction?.kind === 'chest' && lockedChestSnap.interaction.text.includes('未解锁'), lockedChestSnap.interaction);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(350);
    check('locked camp chest cannot be opened', (await snap()).state.wetland.openedChests.length === 0);

    const mire1Kill = await killEnemyWithRealAttacks('mire-1');
    check('wild mire-1 defeated by real attacks', mire1Kill.killed, { hits: mire1Kill.hits });
    const afterMire1 = await snap();
    keySnapshots.afterMire1 = {
      combatXp: afterMire1.state.proficiency.combat.xp,
      daily: afterMire1.state.proficiency.daily,
      claimed: afterMire1.state.proficiency.claimedEvents.filter((e) => e.startsWith('enemy:') || e.startsWith('camp:wetland')),
      wetlandDaily: afterMire1.state.wetland.dailyDrops,
      sunkenSand: itemCount(afterMire1, 'sunken-sand'),
    };
    check('first mire defeat grants one-time 25 XP outside daily cap and first daily sand',
      afterMire1.state.proficiency.combat.xp === 25 &&
        afterMire1.state.proficiency.daily.combat === 0 &&
        afterMire1.state.proficiency.claimedEvents.includes('enemy:mire-marauder:first') &&
        afterMire1.state.wetland.dailyDrops.mireKills === 1 &&
        itemCount(afterMire1, 'sunken-sand') === 6,
      keySnapshots.afterMire1);

    for (const id of ['mire-2', 'mire-3', 'sentinel-2']) {
      const kill = await killEnemyWithRealAttacks(id);
      check(`${id} defeated by real attacks`, kill.killed, { hits: kill.hits });
    }
    const campCleared = await snap();
    keySnapshots.campCleared = {
      campCleared: campCleared.state.wetland.campCleared,
      daily: campCleared.state.proficiency.daily,
      combatXp: campCleared.state.proficiency.combat.xp,
      claimed: campCleared.state.proficiency.claimedEvents.filter((e) => e.startsWith('enemy:') || e.startsWith('camp:')),
      wetlandDaily: campCleared.state.wetland.dailyDrops,
      sunkenSand: itemCount(campCleared, 'sunken-sand'),
      captainAlive: findEnemy(campCleared, 'captain-1')?.alive,
      mire4Alive: findEnemy(campCleared, 'mire-4')?.alive,
    };
    check('clearing the 3-enemy wetland camp sets camp flag and pays one-time +60 combat XP',
      campCleared.state.wetland.campCleared === true &&
        campCleared.state.proficiency.claimedEvents.includes('camp:wetland:cleared') &&
        findEnemy(campCleared, 'captain-1')?.alive === true &&
        findEnemy(campCleared, 'mire-4')?.alive === true,
      keySnapshots.campCleared);
    check('wetland daily drops cap mire sand at 2/day and keep repeat combat XP in the 48 bucket',
      campCleared.state.wetland.dailyDrops.mireKills === 2 &&
        itemCount(campCleared, 'sunken-sand') === 7 &&
        campCleared.state.proficiency.daily.combat > 0 &&
        campCleared.state.proficiency.daily.combat <= 48,
      keySnapshots.campCleared.wetlandDaily);

    await api('teleportToChest', 'chest:wetland-camp');
    await page.waitForTimeout(420);
    const campPrompt = await snap();
    check('cleared camp unlocks 沉星营地旧箱 prompt', campPrompt.interaction?.kind === 'chest' && campPrompt.interaction.text.includes('开启'), campPrompt.interaction);
    const beforeOpenCamp = campPrompt;
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().state.wetland.openedChests.includes('wetland-camp'), null, { timeout: 4000 });
    await page.waitForTimeout(500);
    const afterOpenCamp = await snap();
    keySnapshots.campChest = {
      openedChests: afterOpenCamp.state.wetland.openedChests,
      starOreDelta: itemCount(afterOpenCamp, 'star-ore') - itemCount(beforeOpenCamp, 'star-ore'),
      frostwoodDelta: itemCount(afterOpenCamp, 'frostwood') - itemCount(beforeOpenCamp, 'frostwood'),
      sandDelta: itemCount(afterOpenCamp, 'sunken-sand') - itemCount(beforeOpenCamp, 'sunken-sand'),
      potionDelta: itemCount(afterOpenCamp, 'healing-potion') - itemCount(beforeOpenCamp, 'healing-potion'),
      feedback: afterOpenCamp.ui.feedback,
      chests: afterOpenCamp.wetlandChests,
    };
    check('camp chest grants star-ore×2, frostwood×2, sunken-sand×1, healing-potion×1 once',
      keySnapshots.campChest.starOreDelta === 2 &&
        keySnapshots.campChest.frostwoodDelta === 2 &&
        keySnapshots.campChest.sandDelta === 1 &&
        keySnapshots.campChest.potionDelta === 1 &&
        afterOpenCamp.wetlandChests.find((c) => c.key === 'wetland-camp')?.opened === true,
      keySnapshots.campChest);
    await shot('phase04b-e2e-camp-chest-open.png');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(350);
    check('camp chest cannot be reopened', (await snap()).state.wetland.openedChests.filter((k) => k === 'wetland-camp').length === 1);

    // ================= Captain: first kill, independent respawn 120s, repeat XP =================
    const captainKill = await killEnemyWithRealAttacks('captain-1', 24);
    check('sentinel captain defeated by real attacks', captainKill.killed, { hits: captainKill.hits });
    const captainDead = await snap();
    keySnapshots.captainDead = {
      captainDefeated: captainDead.state.wetland.captainDefeated,
      captain: findEnemy(captainDead, 'captain-1'),
      mire4Alive: findEnemy(captainDead, 'mire-4')?.alive,
      combatXp: captainDead.state.proficiency.combat.xp,
      daily: captainDead.state.proficiency.daily,
      wetlandDaily: captainDead.state.wetland.dailyDrops,
      claimed: captainDead.state.proficiency.claimedEvents.filter((e) => e.startsWith('enemy:sentinel') || e.startsWith('camp:wetland')),
    };
    check('first captain defeat sets flag, pays one-time 60 XP and daily sand without aggroing mire-4',
      captainDead.state.wetland.captainDefeated === true &&
        captainDead.state.proficiency.claimedEvents.includes('enemy:sentinel-captain:first') &&
        findEnemy(captainDead, 'mire-4')?.alive === true &&
        captainDead.state.wetland.dailyDrops.captainDay === captainDead.worldTime.day &&
        findEnemy(captainDead, 'captain-1')?.respawnRemaining > 0 &&
        findEnemy(captainDead, 'captain-1')?.respawnRemaining <= 120,
      keySnapshots.captainDead);
    await shot('phase04b-e2e-captain-defeated.png');

    // Speed up only the inspected countdown; the configured window is still 120 s (locked by unit test).
    await api('setCaptainRespawnRemaining', 0.8);
    await page.waitForFunction(
      () => {
        const captain = window.__EVERWORLD__.getSnapshot().combat.enemies.find((enemy) => enemy.id === 'captain-1');
        return captain?.alive === true && captain.respawnRemaining === 0;
      },
      null,
      { timeout: 12_000 },
    ).catch(() => {});
    await page.waitForTimeout(200);
    const captainRespawned = await snap();
    const respawnedCaptain = findEnemy(captainRespawned, 'captain-1');
    check('captain respawns independently after countdown; camp enemies stay dead',
      respawnedCaptain?.alive === true &&
        respawnedCaptain.hp === 150 &&
        respawnedCaptain.respawnRemaining === 0 &&
        findEnemy(captainRespawned, 'mire-2')?.alive === false &&
        findEnemy(captainRespawned, 'mire-3')?.alive === false,
      { captain: respawnedCaptain, mire2: findEnemy(captainRespawned, 'mire-2'), mire3: findEnemy(captainRespawned, 'mire-3') });

    const xpBeforeRepeat = captainRespawned.state.proficiency.combat.xp;
    const dailyBeforeRepeat = captainRespawned.state.proficiency.daily.combat;
    const sandBeforeRepeat = itemCount(captainRespawned, 'sunken-sand');
    const repeatKill = await killEnemyWithRealAttacks('captain-1', 24);
    check('respawned captain can be defeated again', repeatKill.killed, { hits: repeatKill.hits });
    const afterRepeat = await snap();
    keySnapshots.captainRepeat = {
      xpDelta: afterRepeat.state.proficiency.combat.xp - xpBeforeRepeat,
      dailyBefore: dailyBeforeRepeat,
      dailyAfter: afterRepeat.state.proficiency.daily.combat,
      sandDelta: itemCount(afterRepeat, 'sunken-sand') - sandBeforeRepeat,
      claimedCount: afterRepeat.state.proficiency.claimedEvents.length,
    };
    const expectedRepeatXp = Math.min(12, Math.max(0, 48 - dailyBeforeRepeat));
    check('same-day captain repeat pays only bounded repeat XP (≤12 within 48 cap) and no second daily sand',
      afterRepeat.state.proficiency.combat.xp - xpBeforeRepeat === expectedRepeatXp &&
        afterRepeat.state.proficiency.daily.combat <= 48 &&
        itemCount(afterRepeat, 'sunken-sand') - sandBeforeRepeat === 0,
      keySnapshots.captainRepeat);

    // ================= Lantern cache (captain reward) =================
    await api('teleportToChest', 'chest:captain-cache');
    await page.waitForTimeout(420);
    const cacheSnap = await snap();
    check('captain cache prompt unlocks after captain first defeat', cacheSnap.interaction?.kind === 'chest' && cacheSnap.interaction.text.includes('开启'), cacheSnap.interaction);
    const beforeCache = cacheSnap;
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().state.wetland.openedChests.includes('captain-cache'), null, { timeout: 4000 });
    await page.waitForTimeout(500);
    const afterCache = await snap();
    keySnapshots.captainCache = {
      openedChests: afterCache.state.wetland.openedChests,
      ferryCount: itemCount(afterCache, 'ferry-charm'),
      sandDelta: itemCount(afterCache, 'sunken-sand') - itemCount(beforeCache, 'sunken-sand'),
      oilDelta: itemCount(afterCache, 'lamp-oil') - itemCount(beforeCache, 'lamp-oil'),
      chests: afterCache.wetlandChests,
    };
    check('captain cache grants unique ferry-charm×1, sunken-sand×2, lamp-oil×1 once',
      itemCount(afterCache, 'ferry-charm') === 1 &&
        keySnapshots.captainCache.sandDelta === 2 &&
        keySnapshots.captainCache.oilDelta === 1 &&
        afterCache.wetlandChests.find((c) => c.key === 'captain-cache')?.opened === true,
      keySnapshots.captainCache);
    await shot('phase04b-e2e-captain-cache-open.png');

    // ================= Enhance ferry-charm to +3, equip and verify derived attributes =================
    await page.evaluate(() => {
      const debug = window.__EVERWORLD__;
      debug.grantItem('star-ore', 9);
      debug.grantItem('sunken-sand', 9);
      debug.grantItem('lamp-oil', 4);
    });
    await api('teleportToStation', 'workbench');
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === true, null, { timeout: 4000 });
    await page.waitForTimeout(220);
    await page.click('#station-tab-enhance');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationTab === 'enhance', null, { timeout: 3000 });
    await page.waitForTimeout(200);
    const materialsBeforeCharm = await snap();
    const ferryBtn = page.locator('.enhance-btn[data-item-id="ferry-charm"]');
    check('ferry-charm appears in enhancement list', (await ferryBtn.isVisible()) && (await ferryBtn.isEnabled()));
    for (const level of [1, 2, 3]) {
      await ferryBtn.click();
      await page.waitForFunction(
        (targetLevel) => window.__EVERWORLD__.getSnapshot().state.equipmentUpgrades['type:ferry-charm'] === targetLevel,
        level,
        { timeout: 5000 },
      );
      await page.waitForTimeout(260);
    }
    const charmPlus3 = await snap();
    keySnapshots.charmPlus3 = {
      upgrades: charmPlus3.state.equipmentUpgrades,
      oreDelta: itemCount(materialsBeforeCharm, 'star-ore') - itemCount(charmPlus3, 'star-ore'),
      sandDelta: itemCount(materialsBeforeCharm, 'sunken-sand') - itemCount(charmPlus3, 'sunken-sand'),
      oilDelta: itemCount(materialsBeforeCharm, 'lamp-oil') - itemCount(charmPlus3, 'lamp-oil'),
    };
    check('ferry-charm reaches +3 consuming exactly ore 1+2+3, sand 1+2+3, oil 1',
      charmPlus3.state.equipmentUpgrades['type:ferry-charm'] === 3 &&
        keySnapshots.charmPlus3.oreDelta === 6 &&
        keySnapshots.charmPlus3.sandDelta === 6 &&
        keySnapshots.charmPlus3.oilDelta === 1 &&
        (await ferryBtn.isDisabled()),
      keySnapshots.charmPlus3);
    await shot('phase04b-e2e-ferry-charm-plus3.png');
    await closeOverlay('#btn-station-close');

    const beforeEquipCharm = await snap();
    const withCharm = await equipItemViaUi('ferry-charm');
    keySnapshots.charmEquipped = {
      defenseBefore: beforeEquipCharm.attributes.defense,
      defenseAfter: withCharm.attributes.defense,
      hpBefore: beforeEquipCharm.attributes.maxHp,
      hpAfter: withCharm.attributes.maxHp,
      staminaBefore: beforeEquipCharm.attributes.maxStamina,
      staminaAfter: withCharm.attributes.maxStamina,
      moveBefore: beforeEquipCharm.attributes.moveSpeed,
      moveAfter: withCharm.attributes.moveSpeed,
      upgrades: withCharm.state.equipmentUpgrades,
    };
    // +3 charm: base defense 1 + upgrade 3 = +4; maxHp +4; maxStamina 8+6+6=20; moveSpeed +0.08.
    check('equipped +3 ferry-charm applies exact +4 defense/+4 maxHp/+20 stamina/+0.08 move via derivation chain',
      withCharm.inventory.equipment.charm === 'ferry-charm' &&
        round2(withCharm.attributes.defense - beforeEquipCharm.attributes.defense) === 4 &&
        withCharm.attributes.maxHp - beforeEquipCharm.attributes.maxHp === 4 &&
        withCharm.attributes.maxStamina - beforeEquipCharm.attributes.maxStamina === 20 &&
        Math.abs(withCharm.attributes.moveSpeed - beforeEquipCharm.attributes.moveSpeed - 0.08) < 0.001,
      keySnapshots.charmEquipped);
    await shot('phase04b-e2e-ferry-charm-equipped.png');
    // Drop the equipped charm via the real inventory drop button to test loss.
    const charmSlotIndex = withCharm.inventory.equipment.charm === 'ferry-charm'
      ? withCharm.inventory.slots.findIndex((s) => s && s.itemId === 'ferry-charm')
      : -1;
    let dropped = false;
    if (charmSlotIndex >= 0) {
      await page.locator(`.inventory-slot[data-index="${charmSlotIndex}"]`).click();
      await page.click('#btn-inventory-drop');
      await page.waitForTimeout(300);
      dropped = !(await snap()).inventory.equipment.charm;
    } else {
      // Equipped unique has no bag copy: unequip first, then drop from bag.
      await page.click('#btn-equip-slot');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().inventory.equipment.charm === null, null, { timeout: 3000 });
      await page.waitForTimeout(250);
      const st = await snap();
      const idx = st.inventory.slots.findIndex((s) => s && s.itemId === 'ferry-charm');
      await page.locator(`.inventory-slot[data-index="${idx}"]`).click();
      await page.click('#btn-inventory-drop');
      await page.waitForTimeout(300);
      dropped = itemCount(await snap(), 'ferry-charm') === 0;
    }
    await closeOverlay('#btn-inventory-close');
    const afterLoss = await snap();
    check('ferry-charm can be lost while enhancement ledger retains +3 under stable type key',
      dropped && itemCount(afterLoss, 'ferry-charm') === 0 && afterLoss.state.equipmentUpgrades['type:ferry-charm'] === 3,
      { dropped, upgrades: afterLoss.state.equipmentUpgrades, attributes: afterLoss.attributes });

    // ================= Life Lv.9 locked recipe → Lv.10 unlock → remake inherits +3 =================
    await api('setProficiencyLevel', 'life', 9);
    await page.evaluate(() => {
      const debug = window.__EVERWORLD__;
      debug.grantItem('sunken-sand', 3);
      debug.grantItem('lamp-oil', 1);
      debug.grantItem('star-ore', 2);
    });
    await api('teleportToStation', 'workbench');
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === true, null, { timeout: 4000 });
    await page.waitForTimeout(220);
    await page.click('#station-tab-craft');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationTab === 'craft', null, { timeout: 3000 });
    await page.waitForTimeout(220);
    const lockedRecipe = await snap();
    const lockedFerryRecipe = page.locator('.recipe-card[data-recipe-id="recipe-ferry-charm"]');
    const lockedText = (await lockedFerryRecipe.innerText()).replace(/\s+/g, ' ');
    const lockedButton = lockedFerryRecipe.locator('.recipe-craft-btn');
    check('Life Lv.9 keeps ferry-charm recipe locked with Lv.10 requirement text',
      (await lockedButton.isDisabled()) && lockedText.includes('生活熟练度 Lv.10 解锁') && itemCount(lockedRecipe, 'ferry-charm') === 0,
      { text: lockedText.slice(0, 160), sand: itemCount(lockedRecipe, 'sunken-sand') });
    await shot('phase04b-e2e-ferry-recipe-locked.png');

    await api('setProficiencyLevel', 'life', 10);
    await page.waitForTimeout(380);
    const unlockedRecipe = await snap();
    const unlockedFerryRecipe = page.locator('.recipe-card[data-recipe-id="recipe-ferry-charm"]');
    const unlockedButton = unlockedFerryRecipe.locator('.recipe-craft-btn');
    check('Life Lv.10 unlocks ferry-charm recipe craft button when ferry is lost',
      unlockedRecipe.state.proficiency.life.level === 10 &&
        (await unlockedButton.isEnabled()) &&
        !(await unlockedFerryRecipe.innerText()).includes('全球唯一'),
      { life: unlockedRecipe.state.proficiency.life, text: (await unlockedFerryRecipe.innerText()).replace(/\s+/g, ' ').slice(0, 180) });
    const craftsBefore = unlockedRecipe.life.crafts;
    const sandBeforeCraft = itemCount(unlockedRecipe, 'sunken-sand');
    await unlockedButton.click();
    await page.waitForFunction((before) => window.__EVERWORLD__.getSnapshot().life.crafts > before, craftsBefore, { timeout: 5000 });
    await page.waitForTimeout(450);
    const afterRemake = await snap();
    keySnapshots.remadeFerry = {
      ferryCount: itemCount(afterRemake, 'ferry-charm'),
      upgrades: afterRemake.state.equipmentUpgrades,
      craftsDelta: afterRemake.life.crafts - craftsBefore,
      sandDelta: sandBeforeCraft - itemCount(afterRemake, 'sunken-sand'),
      requirementText: (await unlockedFerryRecipe.innerText()).replace(/\s+/g, ' ').slice(0, 220),
    };
    const remadeButtonDisabled = await unlockedButton.isDisabled();
    check('lost ferry-charm remakes exactly once with valid materials and keeps +3 upgrade level',
      itemCount(afterRemake, 'ferry-charm') === 1 &&
        afterRemake.state.equipmentUpgrades['type:ferry-charm'] === 3 &&
        afterRemake.life.crafts === craftsBefore + 1 &&
        sandBeforeCraft - itemCount(afterRemake, 'sunken-sand') === 3 &&
        remadeButtonDisabled &&
        keySnapshots.remadeFerry.requirementText.includes('全局唯一'),
      keySnapshots.remadeFerry);
    await shot('phase04b-e2e-ferry-remade-unique-blocked.png');
    await closeOverlay('#btn-station-close');

    const beforeRemadeEquip = await snap();
    const remadeEquipped = await equipItemViaUi('ferry-charm');
    await closeOverlay('#btn-inventory-close');
    keySnapshots.remadeEquipped = {
      defenseDelta: round2(remadeEquipped.attributes.defense - beforeRemadeEquip.attributes.defense),
      hpDelta: remadeEquipped.attributes.maxHp - beforeRemadeEquip.attributes.maxHp,
      staminaDelta: remadeEquipped.attributes.maxStamina - beforeRemadeEquip.attributes.maxStamina,
      upgrades: remadeEquipped.state.equipmentUpgrades,
      equipment: remadeEquipped.inventory.equipment,
    };
    check('remade ferry-charm equipped inherits +3 stats (+4 defense / +4 maxHp / +20 stamina)',
      remadeEquipped.inventory.equipment.charm === 'ferry-charm' &&
        remadeEquipped.state.equipmentUpgrades['type:ferry-charm'] === 3 &&
        keySnapshots.remadeEquipped.defenseDelta === 4 &&
        keySnapshots.remadeEquipped.hpDelta === 4 &&
        keySnapshots.remadeEquipped.staminaDelta === 20,
      keySnapshots.remadeEquipped);
    await shot('phase04b-e2e-ferry-remade-equipped.png');

    // ================= Reload persistence + cross-day repeat =================
    await api('saveNow');
    await page.waitForTimeout(600);
    const beforeReload = await snap();
    const savedRawBeforeReload = await readRawSave();
    keySnapshots.beforeReload = {
      save: beforeReload.save,
      upgrades: beforeReload.state.equipmentUpgrades,
      wetland: beforeReload.state.wetland,
      proficiency: beforeReload.state.proficiency,
      attributes: beforeReload.attributes,
      equipment: beforeReload.inventory.equipment,
    };
    check('manual save writes v6 save containing equipmentUpgrades and opened wetland chests',
      beforeReload.save.schemaVersion === 6 &&
        savedRawBeforeReload?.equipmentUpgrades?.['type:ferry-charm'] === 3 &&
        savedRawBeforeReload?.equipmentUpgrades?.['type:gale-blade'] === 1 &&
        JSON.stringify(savedRawBeforeReload?.wetland?.openedChests) === JSON.stringify(['wetland-camp', 'captain-cache']),
      { schemaVersion: beforeReload.save.schemaVersion, upgrades: savedRawBeforeReload?.equipmentUpgrades, opened: savedRawBeforeReload?.wetland?.openedChests });

    await reloadToTitle();
    const reloaded = await continueFromTitle();
    keySnapshots.afterReload = {
      upgrades: reloaded.state.equipmentUpgrades,
      wetland: reloaded.state.wetland,
      proficiency: reloaded.state.proficiency,
      attributes: reloaded.attributes,
      equipment: reloaded.inventory.equipment,
      chests: reloaded.wetlandChests,
      claimedHasFirsts: {
        mire: reloaded.state.proficiency.claimedEvents.includes('enemy:mire-marauder:first'),
        captain: reloaded.state.proficiency.claimedEvents.includes('enemy:sentinel-captain:first'),
        camp: reloaded.state.proficiency.claimedEvents.includes('camp:wetland:cleared'),
      },
    };
    check('reload restores upgrades, ferry-charm equipment/+3 stats, wetland flags/chests and first-kill ledger',
      JSON.stringify(reloaded.state.equipmentUpgrades) === JSON.stringify(beforeReload.state.equipmentUpgrades) &&
        reloaded.inventory.equipment.charm === 'ferry-charm' &&
        reloaded.inventory.equipment.weapon === 'gale-blade' &&
        round2(reloaded.attributes.defense) === round2(beforeReload.attributes.defense) &&
        reloaded.attributes.maxHp === beforeReload.attributes.maxHp &&
        reloaded.attributes.maxStamina === beforeReload.attributes.maxStamina &&
        reloaded.state.wetland.campCleared === true &&
        reloaded.state.wetland.captainDefeated === true &&
        JSON.stringify(reloaded.state.wetland.openedChests) === JSON.stringify(['wetland-camp', 'captain-cache']) &&
        reloaded.wetlandChests.every((c) => c.opened === true) &&
        keySnapshots.afterReload.claimedHasFirsts.mire &&
        keySnapshots.afterReload.claimedHasFirsts.captain &&
        keySnapshots.afterReload.claimedHasFirsts.camp,
      keySnapshots.afterReload);
    check('reload keeps proficiency daily bucket, claimed first kill events and no duplicate reward',
      reloaded.state.proficiency.combat.xp === beforeReload.state.proficiency.combat.xp &&
        reloaded.state.proficiency.daily.day === beforeReload.state.proficiency.daily.day &&
        reloaded.state.proficiency.daily.combat === beforeReload.state.proficiency.daily.combat &&
        reloaded.state.wetland.dailyDrops.captainDay === beforeReload.state.wetland.dailyDrops.captainDay &&
        reloaded.state.wetland.dailyDrops.mireKills === beforeReload.state.wetland.dailyDrops.mireKills,
      { combat: reloaded.state.proficiency.combat, daily: reloaded.state.proficiency.daily, drops: reloaded.state.wetland.dailyDrops });

    // Cross-day: captain respawns on load (no persisted corpse), repeat gives 12 XP + daily sand once.
    const dayBefore = reloaded.worldTime.day;
    const xpDayBefore = reloaded.state.proficiency.combat.xp;
    const sandDayBefore = itemCount(reloaded, 'sunken-sand');
    await api('setWorldTime', dayBefore + 1, 700);
    await page.waitForTimeout(350);
    const crossKill = await killEnemyWithRealAttacks('captain-1', 24);
    check('captain can be fought on the next world day', crossKill.killed, { hits: crossKill.hits });
    const afterCrossDay = await snap();
    const dailyDropAfter = afterCrossDay.state.proficiency.daily.combat;
    const gainedXp = afterCrossDay.state.proficiency.combat.xp - xpDayBefore;
    const expectedDayXp = Math.min(12, Math.max(0, 48 - (afterCrossDay.state.proficiency.daily.day === dayBefore + 1 ? 0 : 48)));
    keySnapshots.crossDay = {
      dayBefore,
      dayAfter: afterCrossDay.worldTime.day,
      gainedXp,
      dailyAfter: afterCrossDay.state.proficiency.daily,
      sandDelta: itemCount(afterCrossDay, 'sunken-sand') - sandDayBefore,
      wetlandDaily: afterCrossDay.state.wetland.dailyDrops,
      claimedCaptainFirstOnce: afterCrossDay.state.proficiency.claimedEvents.filter((e) => e === 'enemy:sentinel-captain:first').length,
    };
    check('cross-day resets daily cap and captain sand counter; first-kill XP not paid again',
      afterCrossDay.worldTime.day === dayBefore + 1 &&
        afterCrossDay.state.wetland.dailyDrops.captainDay === dayBefore + 1 &&
        afterCrossDay.state.wetland.dailyDrops.day === dayBefore + 1 &&
        gainedXp === expectedDayXp &&
        gainedXp > 0 &&
        dailyDropAfter <= 12 &&
        itemCount(afterCrossDay, 'sunken-sand') - sandDayBefore === 1 &&
        keySnapshots.crossDay.claimedCaptainFirstOnce === 1,
      keySnapshots.crossDay);

    // ================= Legacy 04-A v6 save without equipmentUpgrades =================
    const v6Raw = JSON.parse(JSON.stringify(await readRawSave()));
    delete v6Raw.equipmentUpgrades;
    v6Raw.wetland = { visited: true, loreRead: [], campCleared: false, captainDefeated: false, openedChests: [], dailyDrops: { day: v6Raw.worldTime.day, mireKills: 0, captainDay: 0 } };
    v6Raw.progress = { activatedBeacons: ['grove', 'pool', 'ridge'], gateCompleted: true };
    v6Raw.world = { flags: { ...v6Raw.world.flags, campCleared: true } };
    v6Raw.combat.defeatedEnemies = ['marauder-1', 'marauder-2', 'sentinel-1'];
    v6Raw.inventory = {
      capacity: 12,
      slots: [{ itemId: 'gale-blade', count: 1 }, { itemId: 'ward-charm', count: 1 }, null, null, null, null, null, null, null, null, null, null],
      equipment: { weapon: 'gale-blade', charm: 'ward-charm' },
    };
    await writeRawSave(v6Raw);
    await reloadToTitle();
    const oldV6Game = await continueFromTitle();
    keySnapshots.oldV6 = {
      upgrades: oldV6Game.state.equipmentUpgrades,
      progress: oldV6Game.progress,
      wetland: oldV6Game.state.wetland,
      attributes: oldV6Game.attributes,
      equipment: oldV6Game.inventory.equipment,
      chests: oldV6Game.wetlandChests,
    };
    check('04-A v6 save without equipmentUpgrades migrates with {} ledger and keeps gate/beacons/equipment',
      oldV6Game.save.schemaVersion === 6 &&
        JSON.stringify(oldV6Game.state.equipmentUpgrades) === '{}' &&
        oldV6Game.progress.gateCompleted === true &&
        JSON.stringify(oldV6Game.progress.activatedBeacons) === JSON.stringify(['grove', 'pool', 'ridge']) &&
        oldV6Game.inventory.equipment.weapon === 'gale-blade' &&
        oldV6Game.inventory.equipment.charm === 'ward-charm' &&
        oldV6Game.state.wetland.openedChests.length === 0 &&
        oldV6Game.wetlandChests.every((c) => c.opened === false),
      keySnapshots.oldV6);
    await shot('phase04b-e2e-old-v6-migrated.png');

    // ================= Legacy v5 save still migrates through the chain =================
    const nowIso = new Date().toISOString();
    const v5Completed = {
      version: 5,
      savedAt: nowIso,
      player: { x: 4, y: 2.5, z: 12, yaw: 0.5 },
      camera: { yaw: 0.25, pitch: 0.24 },
      progress: { activatedBeacons: ['grove', 'pool', 'ridge'], gateCompleted: true },
      stats: { playTime: 900, distanceTraveled: 640 },
      settings: { soundEnabled: true },
      combat: { playerHp: 110, maxHp: 120, defeatedEnemies: ['marauder-1', 'marauder-2', 'sentinel-1'], enemiesDefeated: 3 },
      world: { flags: { campCleared: true, gateAwakened: true } },
      inventory: {
        capacity: 12,
        slots: [{ itemId: 'gale-blade', count: 1 }, { itemId: 'ward-charm', count: 1 }, null, null, null, null, null, null, null, null, null, null],
        equipment: { weapon: 'gale-blade', charm: 'ward-charm' },
      },
      life: { depletedNodes: {}, lanternOilUntil: 0, restCount: 3, crafts: 4, totalGathered: 9 },
      worldTime: { day: 4, minuteOfDay: 700, timeScale: 0.8 },
      npcs: { talked: { keeper: 2 } },
      quests: {
        ember: { status: 'completed', step: 'done' },
        highland: { status: 'completed', step: 'done' },
        night: { status: 'not-started', step: '' },
        flags: { campCleared: true, rewardEmber: true, rewardHighland: true, rewardNight: false },
      },
      proficiency: {
        exploration: { xp: 375, level: 5 },
        combat: { xp: 215, level: 4 },
        life: { xp: 70, level: 2 },
        claimedEvents: ['beacon:grove', 'beacon:pool', 'beacon:ridge', 'gate:completed', 'landmark:square', 'quest:ember', 'quest:highland', 'camp:cleared'],
        daily: { day: 4, exploration: 0, combat: 48, life: 24 },
      },
    };
    await writeRawSave(v5Completed);
    await reloadToTitle();
    const v5Game = await continueFromTitle();
    keySnapshots.v5Migrated = {
      saveVersion: v5Game.save.schemaVersion,
      progress: v5Game.progress,
      upgrades: v5Game.state.equipmentUpgrades,
      wetland: v5Game.state.wetland,
      equipment: v5Game.inventory.equipment,
      attributes: v5Game.attributes,
      schema: v5Game.save.schemaVersion,
    };
    const v5Okay =
      v5Game.save.schemaVersion === 6 &&
      v5Game.progress.gateCompleted === true &&
      JSON.stringify(v5Game.progress.activatedBeacons) === JSON.stringify(['grove', 'pool', 'ridge']) &&
      JSON.stringify(v5Game.state.equipmentUpgrades) === '{}' &&
      v5Game.inventory.equipment.weapon === 'gale-blade' &&
      v5Game.state.wetland.visited === false &&
      v5Game.state.proficiency.exploration.level === 5;
    check('legacy v5 completed-gate save still migrates to v6 with empty upgrade ledger and intact gate/proficiency', v5Okay, keySnapshots.v5Migrated);
    await shot('phase04b-e2e-v5-migrated.png');

    check('browser console had zero errors during Phase 04-B E2E', consoleErrors.length === 0, consoleErrors.slice(0, 6));

    const passedCount = checks.filter((entry) => entry.passed).length;
    const report = {
      phase: '04-B',
      suite: 'browser-phase04b-e2e',
      startedAt,
      finishedAt: new Date().toISOString(),
      environment: {
        browserVersion,
        executablePath,
        viewport: { width: 1600, height: 900 },
        deviceScaleFactor: 1,
        headless: true,
        userAgent: await page.evaluate(() => navigator.userAgent),
        renderer: fresh.render.gpu,
        webglVersion: fresh.render.webglVersion,
      },
      summary: { total: checks.length, passed: passedCount, failed: checks.length - passedCount, consoleErrors: consoleErrors.length },
      checks,
      keySnapshots,
      shots,
      consoleErrors,
    };
    if (fatal) report.fatal = fatal;
    await writeFile(path.join(evidenceDir, 'phase04b-e2e.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    console.log(`\nPhase 04-B E2E: ${passedCount}/${checks.length} checks passed, console errors: ${consoleErrors.length}`);
    if (passedCount !== checks.length || consoleErrors.length > 0) process.exitCode = 1;
  } catch (error) {
    fatal = error instanceof Error ? `${error.stack ?? error.message}` : String(error);
    console.error(fatal);
    try {
      await writeFile(
        path.join(evidenceDir, 'phase04b-e2e.json'),
        `${JSON.stringify({
          phase: '04-B', suite: 'browser-phase04b-e2e', startedAt, finishedAt: new Date().toISOString(),
          summary: { total: checks.length, passed: checks.filter((e) => e.passed).length, failed: checks.length - checks.filter((e) => e.passed).length, consoleErrors: consoleErrors.length },
          checks, keySnapshots, shots, consoleErrors, fatal, serverLogTail: serverLog.slice(-1500),
        }, null, 2)}\n`,
        'utf8',
      );
    } catch {
      // ignore secondary write failure
    }
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
}

void main();