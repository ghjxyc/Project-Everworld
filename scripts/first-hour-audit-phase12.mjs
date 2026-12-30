/* global window, document */
/**
 * Phase 12-C first-hour automated audit (headless Edge, real build via vite preview).
 * Walks the real new-player path: title -> intro keyboard controls -> HUD tracker
 * guidance -> accept ember via NPC dialogue -> gather -> craft -> turn in ->
 * next-step closure -> accept highland -> wetland keeps its own objective.
 * This is automated browser verification, NOT human playtesting (KI-42).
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
const edge = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => existsSync(p));
const checks = [];
const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail: String(detail) });
const snap = (page) => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
const itemCount = (s, id) => s.inventory.slots.filter((slot) => slot && slot.itemId === id).reduce((sum, slot) => sum + slot.count, 0);

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

async function advanceDialogueToChoices(page) {
  for (let i = 0; i < 8; i += 1) {
    const s = await snap(page);
    if (!s.ui.dialogueOpen || s.dialogue.isLastLine) return s;
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(160);
  }
  return snap(page);
}

async function closeDialogue(page) {
  for (let i = 0; i < 8; i += 1) {
    const s = await snap(page);
    if (!s.ui.dialogueOpen) return;
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(150);
  }
}

async function doubleClickChoice(page, index = 0) {
  await page.evaluate((choiceIndex) => {
    const button = document.querySelector(`.dialogue-choice[data-choice-index="${choiceIndex}"]`);
    if (!button) return;
    button.click();
    button.click();
  }, index);
}

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const errors = [];
  const output = { phase: '12-c', kind: 'headless-automated-edge', ranAt: new Date().toISOString(), humanPlaytest: false };
  let browser = null;
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: true, executablePath: edge, args: ['--disable-background-timer-throttling'] });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
    check('12-C load: title reachable', (await snap(page)).mode === 'title', (await snap(page)).mode);

    // --- Intro keyboard controls ---
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 10_000 });
    const line0 = await page.locator('#intro-text').textContent();
    await page.keyboard.press('Space');
    await page.waitForTimeout(260);
    const line1 = await page.locator('#intro-text').textContent();
    const modeAfterSpace = (await snap(page)).mode;
    check('12-C intro: Space advances to the next prologue line', line0 !== line1 && modeAfterSpace === 'intro', JSON.stringify({ line0, line1, modeAfterSpace }));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(260);
    const line2 = await page.locator('#intro-text').textContent();
    const modeAfterEnter = (await snap(page)).mode;
    check('12-C intro: Enter advances to the next prologue line', line2 !== line1 && modeAfterEnter === 'intro', JSON.stringify({ line1, line2, modeAfterEnter }));
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 10_000 });
    check('12-C intro: skip button enters play after keyboard advance', (await snap(page)).mode === 'playing');

    // Tutorial hint still works; dismiss with Enter as in Phase 11.
    await page.waitForFunction(() => window.__EVERWORLD__.getTutorialState().activeHint === 'move', null, { timeout: 10_000 }).catch(() => {});
    const tut = await page.evaluate(() => window.__EVERWORLD__.getTutorialState());
    check('12-C tutorial: move hint appears on fresh start', tut.activeHint === 'move', JSON.stringify({ active: tut.activeHint, seen: tut.tutorial.seen }));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(350);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(350);
    await page.keyboard.up('KeyW');
    const moved = (await snap(page)).stats.distanceTraveled;
    check('12-C movement: player moves after dismissing hint', moved > 0.2, String(moved));

    // --- Fresh HUD: tracker guidance + minimap objective point to keeper ---
    const fresh = await snap(page);
    const trackerFresh = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');
    const guidanceFresh = await page.locator('#quest-tracker-guidance').innerText();
    output.fresh = { trackerFresh, guidance: guidanceFresh, minimapObjective: fresh.minimapObjective, questGuidance: fresh.quests.guidance };
    check('12-C fresh: tracker shows first commission and keeper guidance', trackerFresh.includes('驿火重燃') && trackerFresh.includes('岑岚') && guidanceFresh.includes('岑岚') && /约 \d+ m|就在附近/.test(guidanceFresh), JSON.stringify({ trackerFresh, guidanceFresh }));
    check('12-C fresh: minimap objective follows main quest (keeper)', fresh.minimapObjective?.source === 'main-quest' && fresh.minimapObjective?.targetId === 'keeper', JSON.stringify(fresh.minimapObjective));
    await page.screenshot({ path: path.join(evidenceDir, 'phase12-first-hour-guidance.png') });

    // --- Accept ember via real NPC dialogue ---
    await page.evaluate(() => { window.__EVERWORLD__.debugClearToasts(); window.__EVERWORLD__.teleportToNpc('keeper'); });
    await page.waitForTimeout(350);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 3000 });
    await advanceDialogueToChoices(page);
    await doubleClickChoice(page, 0);
    await page.waitForTimeout(350);
    let s = await snap(page);
    const acceptToast = (await page.locator('#toast-layer').innerText()).replace(/\s+/g, ' ');
    await page.screenshot({ path: path.join(evidenceDir, 'phase12-first-hour-ember-accepted.png') });
    check('12-C accept: ember becomes active and toast states the current objective', s.quests.ember.status === 'active' && s.quests.ember.step === 'collect' && acceptToast.includes('接取') && acceptToast.includes('当前目标'), JSON.stringify({ ember: s.quests.ember, acceptToast }));
    await closeDialogue(page);
    await page.waitForTimeout(250);
    const trackerCollect = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');
    s = await snap(page);
    check('12-C collect: guidance points to nearest needed herb node and minimap target matches', trackerCollect.includes('星辉草') && s.minimapObjective?.source === 'main-quest' && String(s.minimapObjective?.targetId).startsWith('herb-'), JSON.stringify({ trackerCollect, obj: s.minimapObjective }));

    // --- Gather herb-1, then wood-1 ---
    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-1'));
    await page.waitForTimeout(350);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().life.totalGathered >= 2, null, { timeout: 5000 });
    await page.waitForTimeout(350);
    s = await snap(page);
    const trackerAfterHerb = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');
    check('12-C gather: after herb, guidance switches to frostwood node', trackerAfterHerb.includes('沉霜木') && s.minimapObjective?.targetId === 'wood-1', JSON.stringify({ trackerAfterHerb, obj: s.minimapObjective }));

    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('wood-1'));
    await page.waitForTimeout(350);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().quests.ember.step === 'craft', null, { timeout: 6000 });
    await page.waitForTimeout(350);
    s = await snap(page);
    const trackerCraft = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');
    check('12-C craft step: guidance points to workbench', trackerCraft.includes('星岚工坊') && s.minimapObjective?.targetId === 'workbench' && s.minimapObjective?.source === 'main-quest', JSON.stringify({ trackerCraft, obj: s.minimapObjective }));

    // --- Craft lamp oil ---
    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench'));
    await page.waitForTimeout(350);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === true, null, { timeout: 3000 });
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      const button = document.querySelector('.recipe-craft-btn[data-recipe-id="recipe-lamp-oil"]');
      if (button) button.click();
    });
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().life.crafts >= 1, null, { timeout: 4000 });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === false, null, { timeout: 3000 });
    await page.waitForTimeout(350);
    s = await snap(page);
    const trackerDeliver = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');
    check('12-C deliver step: guidance returns to keeper with lamp oil in bag', itemCount(s, 'lamp-oil') >= 1 && trackerDeliver.includes('岑岚') && s.minimapObjective?.targetId === 'keeper', JSON.stringify({ oil: itemCount(s, 'lamp-oil'), trackerDeliver, obj: s.minimapObjective }));
    await page.screenshot({ path: path.join(evidenceDir, 'phase12-first-hour-deliver-guidance.png') });

    // --- Turn in ember, verify next-step closure ---
    await page.evaluate(() => { window.__EVERWORLD__.debugClearToasts(); window.__EVERWORLD__.teleportToNpc('keeper'); });
    await page.waitForTimeout(350);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 3000 });
    await advanceDialogueToChoices(page);
    await doubleClickChoice(page, 0);
    await page.waitForTimeout(450);
    s = await snap(page);
    const turnInToast = (await page.locator('#toast-layer').innerText()).replace(/\s+/g, ' ');
    check('12-C turn-in: ember completes and toast names the next quest', s.quests.ember.status === 'completed' && turnInToast.includes('委托完成') && turnInToast.includes('高地驱扰') && turnInToast.includes('下一步'), JSON.stringify({ ember: s.quests.ember, turnInToast }));
    await closeDialogue(page);
    await page.waitForTimeout(300);
    const trackerNext = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');
    check('12-C closure: tracker advances to highland offer at keeper', trackerNext.includes('高地驱扰') && trackerNext.includes('岑岚'), trackerNext);

    // --- Accept highland: guidance switches to the old camp ---
    await page.evaluate(() => { window.__EVERWORLD__.debugClearToasts(); window.__EVERWORLD__.teleportToNpc('keeper'); });
    await page.waitForTimeout(350);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 3000 });
    await advanceDialogueToChoices(page);
    await doubleClickChoice(page, 0);
    await page.waitForTimeout(350);
    await closeDialogue(page);
    await page.waitForTimeout(350);
    s = await snap(page);
    const trackerHighland = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');
    check('12-C highland: clearing step guides to the old camp', s.quests.highland.status === 'active' && s.quests.highland.step === 'clear' && trackerHighland.includes('星风营地') && s.minimapObjective?.targetId === 'highland-camp', JSON.stringify({ highland: s.quests.highland, trackerHighland, obj: s.minimapObjective }));

    // --- Outside Xinglan the main-quest minimap guidance steps aside ---
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForTimeout(500);
    s = await snap(page);
    const guidanceHiddenInWetland = await page.evaluate(() => document.getElementById('quest-tracker-guidance').classList.contains('hidden'));
    check('12-C region: wetland keeps its own minimap objective and hides Xinglan distance line', s.minimapObjective?.source !== 'main-quest' && guidanceHiddenInWetland && (s.quests.guidance === null || s.quests.guidance === undefined), JSON.stringify({ obj: s.minimapObjective, hidden: guidanceHiddenInWetland, guidance: s.quests.guidance }));

    output.errors = errors;
    check('12-C console: no page errors or console errors', errors.length === 0, errors.join(' | '));
  } catch (error) {
    output.fatal = String(error?.stack ?? error);
    check('12-C run: completed without fatal exception', false, String(error));
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  output.checks = checks;
  output.passed = checks.length > 0 && checks.every((c) => c.ok);
  output.summary = `${checks.filter((c) => c.ok).length}/${checks.length} passed`;
  await writeFile(path.join(evidenceDir, 'phase12-first-hour-audit.json'), JSON.stringify(output, null, 2));
  console.log(output.summary);
  for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.name}${c.ok ? '' : ` — ${c.detail}`}`);
  if (!output.passed) process.exitCode = 1;
}

main().catch((error) => { console.error(error); process.exitCode = 1; });