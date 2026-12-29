/* global window, indexedDB */
/**
 * Phase 04-C end-to-end browser test: five lore entries, three wetland
 * landmarks, NPC branch/greetings/Lv.7 milestone topics, two daily
 * commissions (transaction safety, cross-day reset), minimap objective
 * priority, unified E-key interaction, save v6 increments and legacy saves.
 *
 * Usage: node scripts/browser-phase04c-e2e.mjs
 * Requires a fresh `npm run build`; serves `vite preview` on port 4173.
 * Writes docs/evidence/phase04c-e2e.json and docs/evidence/phase04c-e2e-*.png.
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

const LORE_EXPECTED = [
  { id: 'lore-ferry-stone', title: '渡口石碑', category: '民间刻字', body: '沉星渡。潮落可涉，潮起候灯。' },
  { id: 'lore-ferry-log', title: '半截航簿', category: '航行日志', body: '第三十七日，雾。渡船未归。' },
  { id: 'lore-tower-plate', title: '观测塔铭牌', category: '地方志', body: '落星台，观测旧渡潮位与雾信。' },
  { id: 'lore-tower-page', title: '观测日志残页', category: '观测记录', body: '今夜潮位较昨低一指。' },
  { id: 'lore-reed-post', title: '旧灯柱刻字', category: '民间刻字', body: '灯在，路在。灯灭，等天亮再走。' },
];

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
      page.evaluate(async () => new Promise((resolve, reject) => {
        const request = indexedDB.open('everworld-save', 1);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('saves', 'readonly');
          const get = tx.objectStore('saves').get('slot-1');
          get.onsuccess = () => { db.close(); resolve(get.result ?? null); };
          get.onerror = () => { db.close(); reject(get.error ?? new Error('IndexedDB read failed')); };
        };
      }));
    const reloadToTitle = async () => {
      await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
      await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
      await waitMode('title');
      await page.waitForTimeout(650);
    };
    const continueFromTitle = async () => {
      await page.click('#btn-continue');
      await waitMode('playing');
      await page.waitForTimeout(850);
      return snap();
    };
    const waitInteraction = async (id, timeout = 4000) => {
      try {
        await page.waitForFunction(
          (expected) => window.__EVERWORLD__.getSnapshot().interaction?.id === expected,
          id,
          { timeout },
        );
      } catch (error) {
        const s = await snap();
        throw new Error(`waitInteraction(${id}) failed: current=${JSON.stringify({ player: s.player, interaction: s.interaction, promptVisible: s.promptVisible, mode: s.mode, overlayTop: s.overlayTop })}; ${error.message}`, { cause: error });
      }
      await page.waitForTimeout(160);
      return snap();
    };
    const hudPrompt = async () => ({
      text: (await page.locator('#interaction-text').innerText()).trim(),
      visible: await page.locator('#interaction-prompt').evaluate((el) => !el.classList.contains('hidden')),
    });
    const waitDialogueOpen = async (timeout = 5000) => {
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().dialogue?.open === true, null, { timeout });
      await page.waitForTimeout(180);
    };
    const waitDialogueClosed = async (timeout = 5000) => {
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().dialogue?.open !== true, null, { timeout });
      await page.waitForTimeout(220);
    };
    const advanceToChoiceLine = async () => {
      for (let i = 0; i < 5; i += 1) {
        const s = await snap();
        if (!s.dialogue?.open) return s;
        if (s.dialogue.isLastLine) return s;
        await page.keyboard.press('KeyE');
        await page.waitForTimeout(240);
      }
      return snap();
    };
    const openNpcDialogue = async (npcId) => {
      await api('teleportToNpc', npcId);
      await waitInteraction(npcId);
      await page.keyboard.press('KeyE');
      await waitDialogueOpen();
      const opened = await snap();
      const firstText = opened.dialogue?.text ?? '';
      const final = await advanceToChoiceLine();
      return { ...final, firstText };
    };
    const closeDialogue = async () => {
      await page.keyboard.press('Escape');
      await waitDialogueClosed();
    };
    const clickChoice = async (label) => {
      const button = page.locator('.dialogue-choice', { hasText: label }).first();
      await button.waitFor({ state: 'visible', timeout: 4000 });
      await button.click();
      await page.waitForTimeout(350);
    };
    const openLoreWithE = async (loreId) => {
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const s = await snap();
        if (s.lore.open && s.lore.id === loreId) return s;
        if (s.mode !== 'playing' || s.overlayTop !== null) {
          throw new Error(`lore ${loreId} blocked before open: ${JSON.stringify({ mode: s.mode, overlayTop: s.overlayTop, player: s.player })}`);
        }
        await page.keyboard.press('KeyE');
        await page.waitForTimeout(300);
      }
      const s = await snap();
      throw new Error(`lore ${loreId} did not open after retries: ${JSON.stringify({ mode: s.mode, player: s.player, interaction: s.interaction, promptVisible: s.promptVisible, overlayTop: s.overlayTop, lore: s.lore, combatHp: s.combat?.playerHp })}`);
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
    const startDay = fresh.worldTime.day;
    keySnapshots.fresh = {
      version: fresh.version,
      day: startDay,
      daily: fresh.daily,
      dailyStatus: fresh.dailyStatus,
      npcChoices: fresh.npcChoices,
      loreEntries: fresh.loreEntries.map((e) => [e.id, e.title]),
      ferryLamp: fresh.ferryLamp,
      minimapObjective: fresh.minimapObjective,
      oil: itemCount(fresh, 'lamp-oil'),
    };
    check('fresh save exposes five lore entries, empty daily/npcChoices and unlit ferry lamp',
      fresh.version === 'phase04c-wetland' &&
        fresh.loreEntries.length === 5 &&
        LORE_EXPECTED.every((expected) => fresh.loreEntries.some((e) => e.id === expected.id && e.title === expected.title)) &&
        fresh.daily.day === startDay &&
        fresh.daily.accepted.ferryLamp === false &&
        fresh.daily.accepted.shallowSample === false &&
        Object.keys(fresh.npcChoices).length === 0 &&
        fresh.ferryLamp.lit === false &&
        fresh.ferryLamp.glowVisible === false &&
        itemCount(fresh, 'lamp-oil') === 0,
      keySnapshots.fresh);
    check('fresh minimap objective falls back to a legacy gate beacon (never wetland)',
      fresh.minimapObjective.source === 'gate-beacon' &&
        ['grove', 'pool', 'ridge'].includes(fresh.minimapObjective.targetId) &&
        fresh.minimapObjective.targetId !== 'wetland' &&
        Number.isFinite(fresh.minimapObjective.x) &&
        Number.isFinite(fresh.minimapObjective.z),
      fresh.minimapObjective);

    // ================= Wetland entry landmark =================
    const xpBeforeWetland = fresh.state.proficiency.exploration.xp;
    await api('teleport', 0, 74, 0);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().state.proficiency.claimedEvents.includes('landmark:wetland'), null, { timeout: 6000 });
    await page.waitForTimeout(300);
    const entered = await snap();
    const exploredAfterEntry = entered.state.proficiency.exploration.xp;
    keySnapshots.wetlandEntry = {
      xpBeforeWetland,
      player: entered.player,
      claimed: entered.state.proficiency.claimedEvents.filter((e) => e.startsWith('landmark:')),
      exploration: entered.state.proficiency.exploration,
    };
    check('entering Sunken Ferry Wetland marks landmark:wetland once (+25 exploration XP)',
      entered.state.wetland.visited === true &&
        entered.state.proficiency.claimedEvents.includes('landmark:wetland') &&
        exploredAfterEntry === xpBeforeWetland + 25,
      keySnapshots.wetlandEntry);
    await page.waitForTimeout(650);
    const enteredAgain = await snap();
    check('staying in wetland does not repeat landmark:wetland reward',
      enteredAgain.state.proficiency.exploration.xp === exploredAfterEntry &&
        enteredAgain.state.proficiency.claimedEvents.filter((e) => e === 'landmark:wetland').length === 1,
      { before: exploredAfterEntry, after: enteredAgain.state.proficiency.exploration.xp });

    // ================= Remaining two landmarks (discovered before lore to isolate lore XP) =================
    const xpBeforeFerry = exploredAfterEntry;
    await api('teleport', -20, 84, 0);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().state.proficiency.claimedEvents.includes('landmark:ancient-ferry'), null, { timeout: 6000 });
    await page.waitForTimeout(300);
    const atFerry = await snap();
    const xpAtFerry = atFerry.state.proficiency.exploration.xp;
    await page.waitForTimeout(700);
    const atFerryAgain = await snap();
    check('ancient-ferry landmark discovered once (+25 exploration XP)',
      atFerry.state.wetland.visited === true &&
        atFerry.state.proficiency.claimedEvents.includes('landmark:ancient-ferry') &&
        xpAtFerry === xpBeforeFerry + 25 &&
        atFerryAgain.state.proficiency.exploration.xp === xpAtFerry &&
        atFerryAgain.state.proficiency.claimedEvents.filter((e) => e === 'landmark:ancient-ferry').length === 1,
      { exploration: atFerry.state.proficiency.exploration, xpBeforeFerry, xpAtFerry, xpLater: atFerryAgain.state.proficiency.exploration.xp });
    const xpBeforeTower = xpAtFerry;
    await api('teleport', 31, 103, 0);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().state.proficiency.claimedEvents.includes('landmark:lost-tower'), null, { timeout: 6000 });
    await page.waitForTimeout(300);
    const atTower = await snap();
    const xpAtTower = atTower.state.proficiency.exploration.xp;
    await page.waitForTimeout(700);
    const atTowerAgain = await snap();
    check('lost-tower landmark discovered once (+25 exploration XP)',
      atTower.state.proficiency.claimedEvents.includes('landmark:lost-tower') &&
        xpAtTower === xpBeforeTower + 25 &&
        atTowerAgain.state.proficiency.exploration.xp === xpAtTower &&
        atTowerAgain.state.proficiency.claimedEvents.filter((e) => e === 'landmark:lost-tower').length === 1,
      { exploration: atTower.state.proficiency.exploration, xpBeforeTower, xpAtTower, xpLater: atTowerAgain.state.proficiency.exploration.xp });

    // ================= Five lore entries: unified E, HUD consistency, one-time XP =================
    const loreSnapshots = [];
    let loreXP = (await snap()).state.proficiency.exploration.xp;
    for (const expected of LORE_EXPECTED) {
      await api('setPlayerHp', 120);
      await api('teleportToLore', expected.id);
      const near = await waitInteraction(expected.id);
      const hud = await hudPrompt();
      const interactionOk = near.interaction?.kind === 'lore' &&
        near.interaction.id === expected.id &&
        near.interaction.text === `细看 · ${expected.title}` &&
        near.promptVisible === true &&
        hud.visible === true &&
        hud.text === near.interaction.text;
      await openLoreWithE(expected.id);
      await page.waitForTimeout(220);
      const inLore = await snap();
      const panel = await page.evaluate(() => {
        const doc = globalThis.document;
        const screen = doc.getElementById('dialogue-screen');
        const title = doc.getElementById('dialogue-speaker-name')?.textContent ?? '';
        const role = doc.getElementById('dialogue-speaker-role')?.textContent ?? '';
        const text = doc.getElementById('dialogue-text')?.textContent ?? '';
        const hint = doc.getElementById('dialogue-hint-text')?.textContent ?? '';
        const choicesHidden = doc.getElementById('dialogue-choices')?.classList.contains('hidden') ?? false;
        return {
          panelKind: screen?.dataset.panelKind ?? '',
          loreId: screen?.dataset.loreId ?? '',
          title,
          role,
          text,
          hint,
          choicesHidden,
          cardLore: doc.getElementById('dialogue-card')?.classList.contains('is-lore') ?? false,
        };
      });
      const xpAfter = inLore.state.proficiency.exploration.xp;
      const firstReadOk = interactionOk &&
        inLore.overlayTop === 'lore' &&
        panel.panelKind === 'lore' &&
        panel.loreId === expected.id &&
        panel.title.includes(expected.title) &&
        panel.text.includes(expected.body) &&
        panel.cardLore &&
        panel.choicesHidden &&
        panel.hint.includes('合上') &&
        xpAfter === loreXP + 15 &&
        inLore.state.wetland.loreRead.filter((id) => id === expected.id).length === 1 &&
        inLore.state.proficiency.claimedEvents.filter((e) => e === `lore:${expected.id}`).length === 1;
      check(`lore ${expected.id} opens via unified HUD-matched E target, shows styled panel and awards +15 once`,
        firstReadOk,
        { interactionOk, hud, panel, xpBefore: loreXP, xpAfter, lore: inLore.lore, loreRead: inLore.state.wetland.loreRead });
      if (expected.id === 'lore-ferry-stone') await shot('phase04c-e2e-lore-ferry-stone.png');
      if (expected.id === 'lore-tower-page') await shot('phase04c-e2e-lore-tower-page.png');
      await page.keyboard.press('KeyE');
      await waitDialogueClosed();
      const closed = await snap();
      // Reopen: read again, XP must not change.
      await api('setPlayerHp', 120);
      await api('teleportToLore', expected.id);
      await waitInteraction(expected.id);
      await openLoreWithE(expected.id);
      await page.waitForTimeout(220);
      const reopened = await snap();
      const repeatOk = reopened.state.proficiency.exploration.xp === xpAfter &&
        reopened.state.wetland.loreRead.filter((id) => id === expected.id).length === 1 &&
        reopened.state.proficiency.claimedEvents.filter((e) => e === `lore:${expected.id}`).length === 1 &&
        closed.lore.open === false &&
        closed.dialogue?.open !== true;
      check(`lore ${expected.id} re-read is idempotent (no second XP/event, panel closes cleanly)`,
        repeatOk,
        { xpAfter, xpReopened: reopened.state.proficiency.exploration.xp, loreRead: reopened.state.wetland.loreRead });
      await page.keyboard.press('KeyE');
      await waitDialogueClosed();
      loreXP = xpAfter;
      loreSnapshots.push({ id: expected.id, xp: xpAfter, panel });
    }
    keySnapshots.lore = { xp: loreXP, entries: loreSnapshots };

    // ================= Landmark revisit idempotence after all lore reads =================
    const xpBeforeRevisit = (await snap()).state.proficiency.exploration.xp;
    await api('teleport', -20, 84, 0);
    await page.waitForTimeout(700);
    await api('teleport', 31, 103, 0);
    await page.waitForTimeout(700);
    const revisit = await snap();
    check('revisiting ancient-ferry and lost-tower after lore reads awards no extra landmark XP',
      revisit.state.proficiency.exploration.xp === xpBeforeRevisit &&
        revisit.state.proficiency.claimedEvents.filter((e) => e.startsWith('landmark:')).length === 4 &&
        revisit.state.proficiency.claimedEvents.filter((e) => e === 'landmark:ancient-ferry' || e === 'landmark:lost-tower').length === 2,
      { xpBeforeRevisit, xpAfter: revisit.state.proficiency.exploration.xp, landmarks: revisit.state.proficiency.claimedEvents.filter((e) => e.startsWith('landmark:')) });
    keySnapshots.landmarks = {
      all: revisit.state.proficiency.claimedEvents.filter((e) => e.startsWith('landmark:')),
      exploration: revisit.state.proficiency.exploration,
    };

    // ================= Daily 1: ferry lamp (accept → missing oil → light → turn in) =================
    let dlg = await openNpcDialogue('keeper');
    keySnapshots.keeperFreshChoices = dlg.dialogue.choices;
    check('keeper offers ferry-lamp daily after wetland visit; branch topic locked before ember completion',
      dlg.dialogue.choices.includes('委托 · 渡口换灯') &&
        !dlg.dialogue.choices.some((c) => c.includes('南边的旧渡')) &&
        dlg.state.wetland.visited === true,
      dlg.dialogue.choices);
    await clickChoice('委托 · 渡口换灯');
    let afterAccept = await snap();
    check('accepting ferry-lamp daily records accepted state without consuming items',
      afterAccept.daily.accepted.ferryLamp === true &&
        afterAccept.daily.lit.ferryLamp === false &&
        afterAccept.daily.completed.ferryLamp === false &&
        afterAccept.dailyStatus.ferryLamp === 'accepted' &&
        itemCount(afterAccept, 'lamp-oil') === 0,
      { daily: afterAccept.daily, status: afterAccept.dailyStatus });
    await closeDialogue();
    const objAfterAccept = (await snap()).minimapObjective;
    check('minimap objective tracks accepted ferry-lamp daily to the old lamp post',
      objAfterAccept.source === 'daily' &&
        objAfterAccept.dailyId === 'ferry-lamp' &&
        objAfterAccept.targetId === 'ferry-lamp-post' &&
        round2(objAfterAccept.x) === -24.2 &&
        round2(objAfterAccept.z) === 87.6,
      objAfterAccept);

    await api('teleportToFerryLamp');
    const atLamp = await waitInteraction('ferry-lamp-post');
    const lampHud = await hudPrompt();
    check('lamp post uses ferry-lamp interaction with HUD prompt matching snapshot',
      atLamp.interaction.kind === 'ferry-lamp' &&
        atLamp.interaction.text === '添灯 · 渡口旧灯柱（灯油 ×1）' &&
        lampHud.visible &&
        lampHud.text === atLamp.interaction.text,
      { interaction: atLamp.interaction, hud: lampHud });
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(420);
    const missingOil = await snap();
    check('lighting the ferry lamp without lamp oil is rejected (no lit flag, no fake fuel)',
      missingOil.daily.lit.ferryLamp === false &&
        missingOil.dailyStatus.ferryLamp === 'accepted' &&
        itemCount(missingOil, 'lamp-oil') === 0 &&
        missingOil.ferryLamp.lit === false &&
        missingOil.ferryLamp.glowVisible === false,
      { daily: missingOil.daily, ferryLamp: missingOil.ferryLamp, status: missingOil.dailyStatus });

    await api('grantItem', 'lamp-oil', 1);
    await page.waitForTimeout(260);
    const beforeLight = await snap();
    check('granted lamp-oil is present before lighting', itemCount(beforeLight, 'lamp-oil') === 1, { oil: itemCount(beforeLight, 'lamp-oil') });
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().daily.lit.ferryLamp === true, null, { timeout: 4000 });
    await page.waitForTimeout(420);
    const lit = await snap();
    check('lighting consumes exactly one lamp oil, sets daily lit and lights the lamp sprite',
      lit.daily.lit.ferryLamp === true &&
        lit.daily.completed.ferryLamp === false &&
        itemCount(lit, 'lamp-oil') === 0 &&
        lit.dailyStatus.ferryLamp === 'ready' &&
        lit.ferryLamp.lit === true &&
        lit.ferryLamp.glowVisible === true,
      { daily: lit.daily, oil: itemCount(lit, 'lamp-oil'), status: lit.dailyStatus, ferryLamp: lit.ferryLamp });
    await shot('phase04c-e2e-ferry-lamp-lit.png');
    // Repeat E on the already-lit lamp must not consume anything.
    await api('grantItem', 'lamp-oil', 1);
    await page.waitForTimeout(260);
    const extraOil = itemCount(await snap(), 'lamp-oil');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(420);
    const litRepeat = await snap();
    check('interacting with an already-lit lamp keeps state and does not consume extra lamp oil',
      litRepeat.daily.lit.ferryLamp === true &&
        litRepeat.daily.completed.ferryLamp === false &&
        itemCount(litRepeat, 'lamp-oil') === extraOil &&
        extraOil === 1 &&
        litRepeat.ferryLamp.glowVisible === true,
      { oil: itemCount(litRepeat, 'lamp-oil'), daily: litRepeat.daily });
    const objReady = (await snap()).minimapObjective;
    check('minimap objective switches to keeper after lamp lighting',
      objReady.source === 'daily' && objReady.dailyId === 'ferry-lamp' && objReady.targetId === 'keeper' && Number.isFinite(objReady.x) && Number.isFinite(objReady.z),
      objReady);

    // Turn in at keeper.
    const lifeBeforeTurnIn = (await snap()).state.proficiency.life.xp;
    const potionBeforeTurnIn = itemCount(await snap(), 'healing-potion');
    dlg = await openNpcDialogue('keeper');
    check('keeper offers turn-in only after lamp is lit', dlg.dialogue.choices.includes('交付 · 渡口换灯'), dlg.dialogue.choices);
    await clickChoice('交付 · 渡口换灯');
    const turned = await snap();
    keySnapshots.ferryTurnIn = {
      daily: turned.daily,
      lifeXpBefore: lifeBeforeTurnIn,
      lifeXpAfter: turned.state.proficiency.life.xp,
      dailyLife: turned.state.proficiency.daily.life,
      potionDelta: itemCount(turned, 'healing-potion') - potionBeforeTurnIn,
      dialogue: turned.dialogue?.choices,
    };
    check('ferry-lamp turn-in awards +1 healing potion and +25 life XP bypassing daily cap, marks completed',
      turned.daily.completed.ferryLamp === true &&
        turned.dailyStatus.ferryLamp === 'completed' &&
        itemCount(turned, 'healing-potion') - potionBeforeTurnIn === 1 &&
        turned.state.proficiency.life.xp === lifeBeforeTurnIn + 25 &&
        turned.state.proficiency.daily.life === 0 &&
        !turned.dialogue.choices.some((c) => c.startsWith('交付 · 渡口换灯') || c === '委托 · 渡口换灯'),
      keySnapshots.ferryTurnIn);
    await shot('phase04c-e2e-ferry-turnin.png');
    await closeDialogue();
    // Same-day repeat delivery guard.
    dlg = await openNpcDialogue('keeper');
    check('same-day repeat talk with keeper no longer offers ferry-lamp accept/turn-in',
      !dlg.dialogue.choices.some((c) => c.includes('渡口换灯')),
      dlg.dialogue.choices);
    await closeDialogue();
    await api('teleportToFerryLamp');
    await page.waitForTimeout(420);
    const lampDone = await snap();
    const xpBeforeLampDoneE = lampDone.state.proficiency.life.xp;
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(420);
    const lampDoneE = await snap();
    check('completed ferry lamp is no longer an E-key target and repeat E changes nothing',
      lampDone.interaction === null &&
        lampDoneE.daily.completed.ferryLamp === true &&
        lampDoneE.state.proficiency.life.xp === xpBeforeLampDoneE &&
        itemCount(lampDoneE, 'lamp-oil') === 1,
      { interaction: lampDone.interaction, daily: lampDoneE.daily });

    // ================= Daily 2: shallow sample (accept → missing materials → real consume → turn in) =================
    dlg = await openNpcDialogue('artisan');
    check('artisan offers shallow-sample daily after wetland visit', dlg.dialogue.choices.includes('委托 · 浅滩取样'), dlg.dialogue.choices);
    await clickChoice('委托 · 浅滩取样');
    const shallowAccepted = await snap();
    check('accepting shallow-sample daily records accepted state and ready turn-in status',
      shallowAccepted.daily.accepted.shallowSample === true &&
        shallowAccepted.daily.completed.shallowSample === false &&
        shallowAccepted.dailyStatus.shallowSample === 'ready',
      { daily: shallowAccepted.daily, status: shallowAccepted.dailyStatus });
    await closeDialogue();
    const objShallow = (await snap()).minimapObjective;
    check('with ferry-lamp done, minimap objective prioritizes accepted shallow-sample at artisan',
      objShallow.source === 'daily' &&
        objShallow.dailyId === 'shallow-sample' &&
        objShallow.targetId === 'artisan' &&
        Number.isFinite(objShallow.x) &&
        Number.isFinite(objShallow.z),
      objShallow);

    const lifeBeforeShallow = (await snap()).state.proficiency.life.xp;
    const oilBeforeShallow = itemCount(await snap(), 'lamp-oil');
    // Missing materials: turn-in attempt must fail atomically and stay in dialogue.
    dlg = await openNpcDialogue('artisan');
    check('artisan exposes turn-in option for accepted shallow-sample', dlg.dialogue.choices.includes('交付 · 浅滩取样（沉星砂 ×1 · 星辉草 ×3）'), dlg.dialogue.choices);
    await clickChoice('交付 · 浅滩取样');
    await page.waitForTimeout(280);
    const failedTurnIn = await snap();
    check('shallow-sample turn-in with insufficient materials fails atomically (no completion, no reward, no materials lost)',
      failedTurnIn.daily.completed.shallowSample === false &&
        failedTurnIn.dailyStatus.shallowSample === 'ready' &&
        failedTurnIn.state.proficiency.life.xp === lifeBeforeShallow &&
        itemCount(failedTurnIn, 'lamp-oil') === oilBeforeShallow &&
        itemCount(failedTurnIn, 'sunken-sand') === 0 &&
        itemCount(failedTurnIn, 'starlight-grass') === 0 &&
        failedTurnIn.dialogue?.open === true &&
        (failedTurnIn.dialogue?.choices ?? []).some((c) => c.includes('交付 · 浅滩取样')),
      { daily: failedTurnIn.daily, lifeXp: failedTurnIn.state.proficiency.life.xp, choices: failedTurnIn.dialogue?.choices });
    await closeDialogue();

    // Partial materials still rejected.
    await api('grantItem', 'starlight-grass', 2);
    await page.waitForTimeout(260);
    dlg = await openNpcDialogue('artisan');
    await clickChoice('交付 · 浅滩取样');
    await page.waitForTimeout(280);
    const partialFail = await snap();
    check('shallow-sample turn-in rejects partial materials (1 sand + 2 grass) without consuming them',
      partialFail.daily.completed.shallowSample === false &&
        itemCount(partialFail, 'starlight-grass') === 2 &&
        itemCount(partialFail, 'lamp-oil') === oilBeforeShallow &&
        partialFail.state.proficiency.life.xp === lifeBeforeShallow,
      { daily: partialFail.daily, grass: itemCount(partialFail, 'starlight-grass'), oil: itemCount(partialFail, 'lamp-oil') });
    await closeDialogue();

    // Exact materials → success.
    await api('grantItem', 'sunken-sand', 1);
    await api('grantItem', 'starlight-grass', 1);
    await page.waitForTimeout(260);
    const preShallow = await snap();
    check('shallow-sample materials prepared exactly (1 sand, 3 grass, 1 oil)',
      itemCount(preShallow, 'sunken-sand') === 1 &&
        itemCount(preShallow, 'starlight-grass') === 3 &&
        itemCount(preShallow, 'lamp-oil') === 1,
      { sand: itemCount(preShallow, 'sunken-sand'), grass: itemCount(preShallow, 'starlight-grass'), oil: itemCount(preShallow, 'lamp-oil') });
    dlg = await openNpcDialogue('artisan');
    await clickChoice('交付 · 浅滩取样');
    const shallowTurned = await snap();
    keySnapshots.shallowTurnIn = {
      daily: shallowTurned.daily,
      sand: itemCount(shallowTurned, 'sunken-sand'),
      grass: itemCount(shallowTurned, 'starlight-grass'),
      oil: itemCount(shallowTurned, 'lamp-oil'),
      lifeXpBefore: lifeBeforeShallow,
      lifeXpAfter: shallowTurned.state.proficiency.life.xp,
      dailyLife: shallowTurned.state.proficiency.daily.life,
      potion: itemCount(shallowTurned, 'healing-potion'),
    };
    check('shallow-sample turn-in consumes 1 sand + 3 grass, grants 1 lamp oil and +25 life XP, marks completed',
      shallowTurned.daily.completed.shallowSample === true &&
        shallowTurned.dailyStatus.shallowSample === 'completed' &&
        itemCount(shallowTurned, 'sunken-sand') === 0 &&
        itemCount(shallowTurned, 'starlight-grass') === 0 &&
        itemCount(shallowTurned, 'lamp-oil') === oilBeforeShallow + 1 &&
        shallowTurned.state.proficiency.life.xp === lifeBeforeShallow + 25 &&
        shallowTurned.state.proficiency.daily.life === 0 &&
        itemCount(shallowTurned, 'healing-potion') === 1,
      keySnapshots.shallowTurnIn);
    await closeDialogue();
    const afterBoth = await snap();
    check('when both dailies are complete the minimap objective falls back to a legacy gate beacon',
      afterBoth.minimapObjective.source === 'gate-beacon' &&
        ['grove', 'pool', 'ridge'].includes(afterBoth.minimapObjective.targetId),
      afterBoth.minimapObjective);

    // Both-complete greeting (no branch chosen) and no repeat rewards.
    dlg = await openNpcDialogue('artisan');
    keySnapshots.dailyAllGreeting = { text: dlg.firstText, choices: dlg.dialogue.choices };
    check('both-complete greeting appears for artisan and repeat talk has no daily reward options',
      dlg.firstText === '砂备齐了，灯油也换过了，今天炉边清闲。' &&
        !dlg.dialogue.choices.some((c) => c.startsWith('委托 · 浅滩取样') || c.startsWith('交付 · 浅滩取样')),
      keySnapshots.dailyAllGreeting);
    await shot('phase04c-e2e-daily-complete-greeting.png');
    await closeDialogue();

    // ================= Save v6 persistence + reload same-day idempotence =================
    await api('saveNow');
    await page.waitForTimeout(650);
    const beforeReload = await snap();
    const rawSaved = await readRawSave();
    keySnapshots.savedRaw = {
      version: rawSaved?.version,
      daily: rawSaved?.daily,
      npcChoices: rawSaved?.npcChoices,
      loreRead: rawSaved?.wetland?.loreRead,
      hasVersion7: rawSaved?.version !== 6,
    };
    check('manual save writes schema v6 with daily, npcChoices and wetland.loreRead persisted',
      beforeReload.save.schemaVersion === 6 &&
        rawSaved?.version === 6 &&
        rawSaved?.daily?.day === startDay &&
        rawSaved?.daily?.completed?.ferryLamp === true &&
        rawSaved?.daily?.completed?.shallowSample === true &&
        rawSaved?.daily?.lit?.ferryLamp === true &&
        JSON.stringify(rawSaved?.wetland?.loreRead) === JSON.stringify(LORE_EXPECTED.map((e) => e.id)) &&
        JSON.stringify(rawSaved?.npcChoices) === JSON.stringify(beforeReload.npcChoices),
      keySnapshots.savedRaw);
    await reloadToTitle();
    const reloaded = await continueFromTitle();
    keySnapshots.afterReload = {
      daily: reloaded.daily,
      dailyStatus: reloaded.dailyStatus,
      loreRead: reloaded.state.wetland.loreRead,
      claimed: reloaded.state.proficiency.claimedEvents.filter((e) => e.startsWith('lore:') || e.startsWith('landmark:')),
      lifeXp: reloaded.state.proficiency.life.xp,
      explorationXp: reloaded.state.proficiency.exploration.xp,
      ferryLamp: reloaded.ferryLamp,
      minimapObjective: reloaded.minimapObjective,
      version: reloaded.version,
    };
    check('reload restores daily completion, loreRead, landmark/lore ledger, XP and lit lamp sprite',
      reloaded.daily.day === beforeReload.daily.day &&
        reloaded.daily.completed.ferryLamp === true &&
        reloaded.daily.completed.shallowSample === true &&
        reloaded.daily.lit.ferryLamp === true &&
        reloaded.dailyStatus.ferryLamp === 'completed' &&
        reloaded.dailyStatus.shallowSample === 'completed' &&
        reloaded.state.wetland.loreRead.length === 5 &&
        reloaded.state.proficiency.life.xp === beforeReload.state.proficiency.life.xp &&
        reloaded.state.proficiency.exploration.xp === beforeReload.state.proficiency.exploration.xp &&
        reloaded.state.proficiency.claimedEvents.filter((e) => e.startsWith('lore:')).length === 5 &&
        reloaded.state.proficiency.claimedEvents.filter((e) => e === 'landmark:wetland' || e === 'landmark:ancient-ferry' || e === 'landmark:lost-tower').length === 3 &&
        reloaded.ferryLamp.lit === true &&
        reloaded.ferryLamp.glowVisible === true &&
        reloaded.minimapObjective.source === 'gate-beacon' &&
        reloaded.version === 'phase04c-wetland',
      keySnapshots.afterReload);

    // After reload: re-reading lore and re-opening daily NPCs must not duplicate rewards.
    const xpAfterReload = reloaded.state.proficiency.exploration.xp;
    const lifeAfterReload = reloaded.state.proficiency.life.xp;
    await api('teleportToLore', 'lore-reed-post');
    await waitInteraction('lore-reed-post');
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().lore.open === true, null, { timeout: 4000 });
    await page.waitForTimeout(240);
    await page.keyboard.press('KeyE');
    await waitDialogueClosed();
    dlg = await openNpcDialogue('keeper');
    check('after reload, re-reading lore and reopening keeper produces no duplicate XP or daily options',
      (await snap()).state.proficiency.exploration.xp === xpAfterReload &&
        (await snap()).state.proficiency.life.xp === lifeAfterReload &&
        !dlg.dialogue.choices.some((c) => c.includes('渡口换灯')),
      { exploration: (await snap()).state.proficiency.exploration.xp, life: (await snap()).state.proficiency.life.xp, choices: dlg.dialogue.choices });
    await closeDialogue();

    // ================= Cross-day reset =================
    const dayBeforeCross = reloaded.worldTime.day;
    await api('setWorldTime', dayBeforeCross + 1, 480);
    await page.waitForTimeout(500);
    const nextDay = await snap();
    keySnapshots.crossDay = {
      day: nextDay.worldTime.day,
      daily: nextDay.daily,
      dailyStatus: nextDay.dailyStatus,
      ferryLamp: nextDay.ferryLamp,
      loreRead: nextDay.state.wetland.loreRead,
      claimed: nextDay.state.proficiency.claimedEvents.filter((e) => e.startsWith('lore:') || e.startsWith('landmark:')).length,
    };
    check('cross-day resets daily accepted/lit/completed and darkens the lamp, without clearing lore/landmarks',
      nextDay.worldTime.day === dayBeforeCross + 1 &&
        nextDay.daily.day === dayBeforeCross + 1 &&
        nextDay.daily.accepted.ferryLamp === false &&
        nextDay.daily.accepted.shallowSample === false &&
        nextDay.daily.lit.ferryLamp === false &&
        nextDay.daily.completed.ferryLamp === false &&
        nextDay.daily.completed.shallowSample === false &&
        nextDay.dailyStatus.ferryLamp === 'available' &&
        nextDay.dailyStatus.shallowSample === 'available' &&
        nextDay.ferryLamp.lit === false &&
        nextDay.ferryLamp.glowVisible === false &&
        nextDay.state.wetland.loreRead.length === 5 &&
        keySnapshots.crossDay.claimed === 9,
      keySnapshots.crossDay);
    await shot('phase04c-e2e-cross-day-lamp-dark.png');

    dlg = await openNpcDialogue('keeper');
    await clickChoice('委托 · 渡口换灯');
    const day2Accepted = await snap();
    await closeDialogue();
    await api('teleportToFerryLamp');
    await waitInteraction('ferry-lamp-post');
    const oilDay2Before = itemCount(day2Accepted, 'lamp-oil');
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().daily.lit.ferryLamp === true, null, { timeout: 4000 });
    await page.waitForTimeout(420);
    const day2Lit = await snap();
    check('new day allows accepting and lighting the ferry-lamp daily again with real oil consumption',
      day2Accepted.daily.accepted.ferryLamp === true &&
        oilDay2Before >= 1 &&
        day2Lit.daily.lit.ferryLamp === true &&
        day2Lit.daily.completed.ferryLamp === false &&
        itemCount(day2Lit, 'lamp-oil') === oilDay2Before - 1 &&
        day2Lit.ferryLamp.glowVisible === true,
      { oilBefore: oilDay2Before, day2Lit: day2Lit.daily, ferryLamp: day2Lit.ferryLamp });

    // ================= NPC branches, greetings and Lv.7 milestones (state-injected save) =================
    // Persist current state, then inject main-quest completion + craftedEquipment flag for branch unlocks.
    await api('saveNow');
    await page.waitForTimeout(600);
    const branchRaw = JSON.parse(JSON.stringify(await readRawSave()));
    branchRaw.quests = {
      ...branchRaw.quests,
      ember: { status: 'completed', step: 'done' },
      highland: { status: 'completed', step: 'done' },
      night: { status: 'completed', step: 'done' },
      flags: { ...(branchRaw.quests?.flags ?? {}), campCleared: true, rewardEmber: true, rewardHighland: true, rewardNight: true },
    };
    branchRaw.world = { ...(branchRaw.world ?? {}), flags: { ...(branchRaw.world?.flags ?? {}), campCleared: true, craftedEquipment: true } };
    branchRaw.npcChoices = {};
    branchRaw.daily = { day: branchRaw.worldTime.day, accepted: { ferryLamp: false, shallowSample: false }, lit: { ferryLamp: false }, completed: { ferryLamp: false, shallowSample: false } };
    await writeRawSave(branchRaw);
    await reloadToTitle();
    await continueFromTitle();
    await api('setProficiencyLevel', 'exploration', 7);
    await api('setProficiencyLevel', 'life', 7);
    await api('setProficiencyLevel', 'combat', 7);
    await page.waitForTimeout(350);
    const lvl7 = await snap();
    check('Lv.7 tracks and injected completed quests make branch + milestone options available',
      lvl7.state.proficiency.exploration.level === 7 &&
        lvl7.state.proficiency.life.level === 7 &&
        lvl7.state.proficiency.combat.level === 7,
      { levels: { e: lvl7.state.proficiency.exploration.level, l: lvl7.state.proficiency.life.level, c: lvl7.state.proficiency.combat.level } });

    // --- Keeper: branch visit + Lv.7 milestone exploration +20 ---
    const expBeforeKeeper = (await snap()).state.proficiency.exploration.xp;
    dlg = await openNpcDialogue('keeper');
    keySnapshots.keeperBranchChoices = dlg.dialogue.choices;
    check('keeper shows branch topic and Lv.7 milestone options',
      dlg.dialogue.choices.includes('话题 · 南边的旧渡') && dlg.dialogue.choices.includes('让我去看看落星台。'),
      dlg.dialogue.choices);
    await clickChoice('话题 · 南边的旧渡');
    await advanceToChoiceLine();
    const branchNode = await snap();
    const branchQuestionOk = branchNode.dialogue.nodeId === 'p04c-branch-keeper' && branchNode.dialogue.choices.includes('我去看看旧渡');
    await clickChoice('我去看看旧渡');
    const branchChosen = await snap();
    check('keeper branch choice stores visit and shows acknowledgement',
      branchQuestionOk &&
        branchChosen.state.npcChoices['keeper:ferry'] === 'visit' &&
        branchChosen.dialogue.text.includes('石阶湿，踩稳') &&
        !branchChosen.dialogue.choices.some((c) => c.includes('南边的旧渡')),
      { node: branchNode.dialogue, after: branchChosen.dialogue, choices: branchChosen.state.npcChoices });
    await closeDialogue();
    dlg = await openNpcDialogue('keeper');
    keySnapshots.keeperBranchGreeting = { text: dlg.firstText, choices: dlg.dialogue.choices };
    check('keeper greeting prioritizes branch choice and keeps gameplay options available',
      dlg.firstText === '石阶湿，踩稳。渡口红柱上那盏灯，早没人添油了。' &&
        dlg.dialogue.choices.includes('让我去看看落星台。') &&
        dlg.dialogue.choices.includes('委托 · 渡口换灯'),
      keySnapshots.keeperBranchGreeting);
    if (!dlg.dialogue.choices.includes('让我去看看落星台。')) {
      dlg = await openNpcDialogue('keeper');
    }
    await clickChoice('让我去看看落星台。');
    const keeperMilestone = await snap();
    check('keeper Lv.7 milestone reply and +20 exploration one-time reward',
      keeperMilestone.state.npcChoices['keeper:ferry'] === 'visit' &&
        keeperMilestone.dialogue.text.includes('塔里还剩几页旧日志') &&
        keeperMilestone.state.proficiency.exploration.xp === expBeforeKeeper + 20 &&
        keeperMilestone.state.proficiency.claimedEvents.filter((e) => e === 'npc:keeper:ferry-lore').length === 1,
      { xpBefore: expBeforeKeeper, xpAfter: keeperMilestone.state.proficiency.exploration.xp, claimed: keeperMilestone.state.proficiency.claimedEvents.includes('npc:keeper:ferry-lore') });
    await closeDialogue();
    dlg = await openNpcDialogue('keeper');
    const keeperRepeat = await snap();
    check('keeper milestone option disappears after claim; repeated talk does not re-award',
      !dlg.dialogue.choices.includes('让我去看看落星台。') &&
        keeperRepeat.state.proficiency.exploration.xp === expBeforeKeeper + 20 &&
        keeperRepeat.state.proficiency.claimedEvents.filter((e) => e === 'npc:keeper:ferry-lore').length === 1,
      { choices: dlg.dialogue.choices, xp: keeperRepeat.state.proficiency.exploration.xp });
    await closeDialogue();

    // --- Artisan: branch enhance + Lv.7 milestone life +20 ---
    const lifeBeforeArtisan = (await snap()).state.proficiency.life.xp;
    dlg = await openNpcDialogue('artisan');
    check('artisan shows branch topic and Lv.7 milestone options',
      dlg.dialogue.choices.includes('话题 · 工坊的新料') && dlg.dialogue.choices.includes('沉星砂怎么磨'),
      dlg.dialogue.choices);
    await clickChoice('话题 · 工坊的新料');
    await advanceToChoiceLine();
    const artisanQuestion = await snap();
    await clickChoice('强化靠材料');
    const artisanChosen = await snap();
    check('artisan branch choice stores enhance and shows acknowledgement',
      artisanQuestion.dialogue.nodeId === 'p04c-branch-artisan' &&
        artisanQuestion.dialogue.choices.includes('强化靠材料') &&
        artisanChosen.state.npcChoices['artisan:material'] === 'enhance' &&
        artisanChosen.dialogue.text.includes('沉星砂吃火'),
      { node: artisanQuestion.dialogue.text, after: artisanChosen.dialogue.text, choices: artisanChosen.state.npcChoices });
    await closeDialogue();
    dlg = await openNpcDialogue('artisan');
    keySnapshots.artisanBranchGreeting = { text: dlg.firstText, choices: dlg.dialogue.choices };
    check('artisan greeting prioritizes branch choice',
      dlg.firstText === '沉星砂吃火，别贪快。急了，刃口会裂。' &&
        dlg.dialogue.choices.includes('沉星砂怎么磨'),
      keySnapshots.artisanBranchGreeting);
    await clickChoice('沉星砂怎么磨');
    const artisanMilestone = await snap();
    check('artisan Lv.7 milestone reply and +20 life one-time reward',
      artisanMilestone.dialogue.text.includes('先干磨') &&
        artisanMilestone.state.proficiency.life.xp === lifeBeforeArtisan + 20 &&
        artisanMilestone.state.proficiency.claimedEvents.filter((e) => e === 'npc:artisan:sand-lore').length === 1,
      { xpBefore: lifeBeforeArtisan, xpAfter: artisanMilestone.state.proficiency.life.xp });
    await closeDialogue();

    // --- Ranger: branch night + Lv.7 milestone combat +20 ---
    const combatBeforeRanger = (await snap()).state.proficiency.combat.xp;
    dlg = await openNpcDialogue('ranger');
    keySnapshots.rangerChoices = dlg.dialogue.choices;
    check('ranger shows branch topic and Lv.7 milestone options',
      dlg.dialogue.choices.includes('话题 · 湿地的灯') && dlg.dialogue.choices.includes('落星台那个队长'),
      dlg.dialogue.choices);
    await clickChoice('话题 · 湿地的灯');
    await advanceToChoiceLine();
    const rangerQuestion = await snap();
    await clickChoice('我夜里去');
    const rangerChosen = await snap();
    check('ranger branch choice stores night and shows acknowledgement',
      rangerQuestion.dialogue.nodeId === 'p04c-branch-ranger' &&
        rangerQuestion.dialogue.choices.includes('我夜里去') &&
        rangerChosen.state.npcChoices['ranger:lamp'] === 'night' &&
        rangerChosen.dialogue.text.includes('夜里浅滩反光'),
      { node: rangerQuestion.dialogue.text, after: rangerChosen.dialogue.text });
    await closeDialogue();
    dlg = await openNpcDialogue('ranger');
    keySnapshots.rangerBranchGreeting = { text: dlg.firstText, choices: dlg.dialogue.choices };
    check('ranger greeting prioritizes branch choice',
      dlg.firstText === '夜里浅滩反光，看不清深浅。提灯，别信水面。' &&
        dlg.dialogue.choices.includes('落星台那个队长'),
      keySnapshots.rangerBranchGreeting);
    await clickChoice('落星台那个队长');
    const rangerMilestone = await snap();
    check('ranger Lv.7 milestone reply and +20 combat one-time reward',
      rangerMilestone.dialogue.text.includes('披旧甲的，转身慢') &&
        rangerMilestone.state.proficiency.combat.xp === combatBeforeRanger + 20 &&
        rangerMilestone.state.proficiency.claimedEvents.filter((e) => e === 'npc:ranger:captain-lore').length === 1,
      { xpBefore: combatBeforeRanger, xpAfter: rangerMilestone.state.proficiency.combat.xp });
    await closeDialogue();
    await api('saveNow');
    await page.waitForTimeout(550);
    await reloadToTitle();
    const branchReloaded = await continueFromTitle();
    keySnapshots.branchReload = {
      npcChoices: branchReloaded.state.npcChoices,
      levels: { e: branchReloaded.state.proficiency.exploration.level, l: branchReloaded.state.proficiency.life.level, c: branchReloaded.state.proficiency.combat.level },
      milestones: branchReloaded.state.proficiency.claimedEvents.filter((e) => e.startsWith('npc:')),
      xp: {
        e: branchReloaded.state.proficiency.exploration.xp,
        l: branchReloaded.state.proficiency.life.xp,
        c: branchReloaded.state.proficiency.combat.xp,
      },
    };
    check('reload preserves all three NPC branch choices and milestone claims',
      branchReloaded.state.npcChoices['keeper:ferry'] === 'visit' &&
        branchReloaded.state.npcChoices['artisan:material'] === 'enhance' &&
        branchReloaded.state.npcChoices['ranger:lamp'] === 'night' &&
        branchReloaded.state.proficiency.claimedEvents.filter((e) => e.startsWith('npc:')).length === 3 &&
        branchReloaded.state.proficiency.exploration.xp === expBeforeKeeper + 20 &&
        branchReloaded.state.proficiency.life.xp === lifeBeforeArtisan + 20 &&
        branchReloaded.state.proficiency.combat.xp === combatBeforeRanger + 20,
      keySnapshots.branchReload);
    dlg = await openNpcDialogue('ranger');
    check('after reload ranger keeps branch greeting and hides claimed milestone',
      dlg.firstText === '夜里浅滩反光，看不清深浅。提灯，别信水面。' &&
        !dlg.dialogue.choices.includes('落星台那个队长'),
      { text: dlg.firstText, choices: dlg.dialogue.choices });
    await closeDialogue();

    // ================= Legacy 04-B v6 save without daily/npcChoices =================
    await api('saveNow');
    await page.waitForTimeout(600);
    const legacyV6 = JSON.parse(JSON.stringify(await readRawSave()));
    delete legacyV6.daily;
    delete legacyV6.npcChoices;
    delete legacyV6.wetland.loreRead;
    legacyV6.progress = { activatedBeacons: ['grove', 'pool', 'ridge'], gateCompleted: true };
    legacyV6.wetland.visited = true;
    await writeRawSave(legacyV6);
    await reloadToTitle();
    const oldV6 = await continueFromTitle();
    keySnapshots.legacyV6 = {
      saveVersion: oldV6.save.schemaVersion,
      progress: oldV6.progress,
      daily: oldV6.daily,
      npcChoices: oldV6.npcChoices,
      loreRead: oldV6.state.wetland.loreRead,
      minimapObjective: oldV6.minimapObjective,
    };
    check('legacy 04-B v6 save without daily/npcChoices migrates with defaults and preserves gate completion',
      oldV6.save.schemaVersion === 6 &&
        oldV6.progress.gateCompleted === true &&
        JSON.stringify(oldV6.progress.activatedBeacons) === JSON.stringify(['grove', 'pool', 'ridge']) &&
        oldV6.daily.day === oldV6.worldTime.day &&
        oldV6.daily.completed.ferryLamp === false &&
        oldV6.daily.completed.shallowSample === false &&
        Object.keys(oldV6.npcChoices).length === 0 &&
        oldV6.state.wetland.loreRead.length === 0 &&
        oldV6.minimapObjective.source === 'none',
      keySnapshots.legacyV6);
    await shot('phase04c-e2e-legacy-v6-migrated.png');

    // ================= Legacy v5 completed-gate save still migrates to v6 =================
    const v5Completed = {
      version: 5,
      savedAt: new Date().toISOString(),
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
      daily: v5Game.daily,
      npcChoices: v5Game.npcChoices,
      loreRead: v5Game.state.wetland.loreRead,
      explorationLevel: v5Game.state.proficiency.exploration.level,
    };
    check('legacy v5 completed-gate save migrates to v6 with daily/npcChoices defaults and intact gate/proficiency',
      v5Game.save.schemaVersion === 6 &&
        v5Game.progress.gateCompleted === true &&
        JSON.stringify(v5Game.progress.activatedBeacons) === JSON.stringify(['grove', 'pool', 'ridge']) &&
        v5Game.daily.day === 4 &&
        v5Game.daily.completed.ferryLamp === false &&
        Object.keys(v5Game.npcChoices).length === 0 &&
        v5Game.state.wetland.loreRead.length === 0 &&
        v5Game.state.proficiency.exploration.level === 5,
      keySnapshots.v5Migrated);
    await shot('phase04c-e2e-v5-migrated.png');

    check('browser console had zero errors during Phase 04-C E2E', consoleErrors.length === 0, consoleErrors.slice(0, 6));

    const passedCount = checks.filter((entry) => entry.passed).length;
    const report = {
      phase: '04-C',
      suite: 'browser-phase04c-e2e',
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
    await writeFile(path.join(evidenceDir, 'phase04c-e2e.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    console.log(`\nPhase 04-C E2E: ${passedCount}/${checks.length} checks passed, console errors: ${consoleErrors.length}`);
    if (passedCount !== checks.length || consoleErrors.length > 0) process.exitCode = 1;
  } catch (error) {
    fatal = error instanceof Error ? `${error.stack ?? error.message}` : String(error);
    console.error(fatal);
    try {
      await writeFile(
        path.join(evidenceDir, 'phase04c-e2e.json'),
        `${JSON.stringify({
          phase: '04-C', suite: 'browser-phase04c-e2e', startedAt, finishedAt: new Date().toISOString(),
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
    if (browser) await browser.close();
    server.kill();
  }
}

await main();