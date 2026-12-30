/* global window, document */
/**
 * Phase 12: live GitHub Pages probe for the v1.5.0 build.
 * Verifies deployment of Phase 12 first-hour changes: intro Space/Enter advance,
 * HUD tracker guidance + main-quest minimap objective, ember accept/gather/craft
 * guidance chain, accept toast current objective, save/reload schema v6 restore,
 * eight GLBs HTTP 200, greybox 404, and no console/page errors.
 * Writes docs/evidence/phase12-pages-live.{json,png}. Automated browser probe only.
 * Usage: node scripts/pages-phase12-live-probe.mjs [url]
 */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(root, 'docs', 'evidence');
const url = process.argv[2] ?? 'https://ghjxyc.github.io/Project-Everworld/';
const browserCandidates = [
  process.env.EVERWORLD_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);
const executablePath = browserCandidates.find((c) => existsSync(c));
if (!executablePath) {
  console.error('No Chromium-based browser found.');
  process.exit(1);
}

const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];
const glbResponses = [];
const startedAt = new Date().toISOString();
let grayboxStatus;
try {
  const r = await fetch(new URL('graybox.html', url), { redirect: 'follow' });
  grayboxStatus = r.status;
} catch { grayboxStatus = 0; }

const browser = await chromium.launch({ executablePath, headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('requestfailed', (r) => failedRequests.push(`${r.method()} ${r.url()} :: ${r.failure()?.errorText ?? 'failed'}`));
  page.on('response', (r) => {
    if (/\.glb(\?|$)/i.test(r.url())) glbResponses.push({ url: r.url(), status: r.status(), contentType: r.headers()['content-type'] ?? null });
  });
  const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  const itemCount = (s, id) => s.inventory.slots.filter((slot) => slot && slot.itemId === id).reduce((sum, slot) => sum + slot.count, 0);
  const enterGame = async (button) => {
    await page.click(button);
    await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 20_000 });
    if ((await snap()).mode === 'intro') {
      await page.click('#btn-intro-skip');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
    }
  };
  const advanceDialogueToChoices = async () => {
    for (let i = 0; i < 8; i += 1) {
      const s = await snap();
      if (!s.ui.dialogueOpen || s.dialogue.isLastLine) return s;
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(170);
    }
    return snap();
  };
  const closeDialogue = async () => {
    for (let i = 0; i < 8; i += 1) {
      const s = await snap();
      if (!s.ui.dialogueOpen) return;
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(150);
    }
  };
  const doubleClickChoice = async (index = 0) => {
    await page.evaluate((choiceIndex) => {
      const button = document.querySelector(`.dialogue-choice[data-choice-index="${choiceIndex}"]`);
      if (!button) return;
      button.click();
      button.click();
    }, index);
  };

  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const httpStatus = response?.status() ?? null;
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await page.waitForFunction(() => {
    const s = window.__EVERWORLD__.getScenePrewarmState?.().state;
    return s === 'done' || s === 'failed' || s === 'skipped';
  }, null, { timeout: 25_000 }).catch(() => {});
  const prewarmAtTitle = await page.evaluate(() => window.__EVERWORLD__.getScenePrewarmState?.() ?? null);
  await page.waitForTimeout(400);
  await mkdir(evidenceDir, { recursive: true });
  await page.screenshot({ path: path.join(evidenceDir, 'phase12-pages-live-title.png') });
  const titleSnap = await snap();
  const deviceProfile = await page.evaluate(() => window.__EVERWORLD__.getDeviceProfile?.() ?? null);
  const titleInfo = {
    mode: titleSnap.mode,
    snapshotVersion: titleSnap.version,
    schemaVersion: titleSnap.save?.schemaVersion ?? null,
    pickerButtons: await page.locator('#title-quality-picker .quality-option').count(),
    applyButtonVisible: await page.locator('#title-quality-picker .quality-apply-btn').isVisible().catch(() => false),
    recommendationVisible: await page.locator('.quality-recommendation:not(.hidden) .quality-reco-text').first().isVisible().catch(() => false),
  };

  // --- Intro keyboard advance (Phase 12-C) ---
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 15_000 });
  const introLine0 = await page.locator('#intro-text').textContent();
  await page.keyboard.press('Space');
  await page.waitForTimeout(260);
  const introLine1 = await page.locator('#intro-text').textContent();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(260);
  const introLine2 = await page.locator('#intro-text').textContent();
  const introMode = (await snap()).mode;
  await page.click('#btn-intro-skip');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  const introCheck = {
    spaceAdvanced: introLine0 !== introLine1,
    enterAdvanced: introLine1 !== introLine2,
    stayedIntroAfterKeys: introMode === 'intro',
    skippedIntoPlaying: (await snap()).mode === 'playing',
    line0: introLine0, line1: introLine1, line2: introLine2,
  };

  // --- Fresh first-hour HUD guidance ---
  await page.waitForFunction(() => {
    const state = window.__EVERWORLD__.getAssetState?.();
    const settled = (s) => s === 'loaded' || s === 'glb' || s === 'fallback';
    return Boolean(state?.character && settled(state.character.status) && settled(state?.npcs?.keeper?.status));
  }, null, { timeout: 45_000 }).catch(() => {});
  await page.waitForTimeout(600);
  const freshSnap = await snap();
  const freshTracker = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');
  const freshGuidance = await page.locator('#quest-tracker-guidance').innerText();
  const freshGuidanceVisible = await page.locator('#quest-tracker-guidance').isVisible();
  await page.screenshot({ path: path.join(evidenceDir, 'phase12-pages-live-guidance.png') });
  const freshCheck = {
    tracker: freshTracker,
    guidance: freshGuidance,
    guidanceVisible: freshGuidanceVisible,
    minimapObjective: freshSnap.minimapObjective ?? null,
    guidanceState: freshSnap.quests?.guidance ?? null,
  };

  // Dismiss the move tutorial hint (Enter) as before continuing.
  await page.waitForFunction(() => window.__EVERWORLD__.getTutorialState?.().activeHint === 'move', null, { timeout: 10_000 }).catch(() => {});
  await page.keyboard.press('Enter');
  await page.waitForTimeout(350);

  // --- Accept ember via real NPC dialogue, then verify collect guidance chain ---
  await page.evaluate(() => { window.__EVERWORLD__.debugClearToasts(); window.__EVERWORLD__.teleportToNpc('keeper'); });
  await page.waitForTimeout(350);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 5000 });
  await advanceDialogueToChoices();
  await doubleClickChoice(0);
  await page.waitForTimeout(400);
  const acceptSnap = await snap();
  const acceptToast = (await page.locator('#toast-layer').innerText()).replace(/\s+/g, ' ');
  await closeDialogue();
  await page.waitForTimeout(300);
  const collectTracker = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');
  const collectSnap = await snap();
  await page.screenshot({ path: path.join(evidenceDir, 'phase12-pages-live-ember.png') });

  // Gather nearest herb and wood via debug teleports + real E presses.
  const herbTarget = collectSnap.minimapObjective?.targetId;
  await page.evaluate((id) => window.__EVERWORLD__.teleportToNode(id || 'herb-1'), herbTarget);
  await page.waitForTimeout(350);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().life.totalGathered >= 2, null, { timeout: 6000 });
  await page.waitForTimeout(350);
  const afterHerbSnap = await snap();
  const afterHerbTracker = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');
  const woodTarget = afterHerbSnap.minimapObjective?.targetId;
  await page.evaluate((id) => window.__EVERWORLD__.teleportToNode(id || 'wood-1'), woodTarget);
  await page.waitForTimeout(350);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().quests.ember.step === 'craft', null, { timeout: 7000 });
  await page.waitForTimeout(350);
  const craftSnap = await snap();
  const craftTracker = (await page.locator('#quest-tracker').innerText()).replace(/\s+/g, ' ');

  // Save -> reload -> continue.
  await page.evaluate(() => window.__EVERWORLD__.saveNow());
  await page.waitForTimeout(350);
  await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  const afterReloadTitle = await snap();
  await enterGame('#btn-continue');
  await page.waitForTimeout(500);
  const restored = await page.evaluate(() => ({
    snapshot: window.__EVERWORLD__.getSnapshot(),
    tutorial: window.__EVERWORLD__.getTutorialState?.() ?? null,
  }));
  await page.waitForTimeout(300);

  // 霜垣 GLB 仅在进入霜垣时按需加载；首小时探针未进入霜垣，需显式 HTTP 核验剩余资产。
  const expectedGlb = ['frostveil-observatory-arch.glb', 'frostveil-salt-spire.glb', 'mire-marauder.glb', 'npc-artisan.glb', 'npc-keeper.glb', 'traveler-rigged.glb', 'wetland-reed-cluster.glb', 'wetland-stone-lantern.glb'];
  const observedGlbNames = new Set(glbResponses.map((e) => e.url.split('/').pop()?.split('?')[0]));
  const missingGlb = expectedGlb.filter((n) => !observedGlbNames.has(n));
  if (missingGlb.length) {
    const fetched = await page.evaluate(async ({ base, names }) => {
      const out = [];
      for (const name of names) {
        try {
          const res = await fetch(new URL(`assets/models/${name}`, base), { cache: 'no-store' });
          out.push({ name, status: res.status, contentType: res.headers.get('content-type') });
        } catch (err) {
          out.push({ name, status: 0, contentType: null, error: String(err) });
        }
      }
      return out;
    }, { base: url, names: missingGlb });
    for (const item of fetched) {
      glbResponses.push({ url: new URL(`assets/models/${item.name}`, url).href, status: item.status, contentType: item.contentType, fetchedByProbe: true });
    }
  }
  const glbNames = glbResponses.map((e) => e.url.split('/').pop()?.split('?')[0]).sort();
  const checks = {
    httpOk: httpStatus === 200,
    noConsoleErrors: consoleErrors.length === 0,
    noPageErrors: pageErrors.length === 0,
    noFailedRequests: failedRequests.length === 0,
    titleMode: titleInfo.mode === 'title',
    schemaV6: restored.snapshot.save?.schemaVersion === 6 && afterReloadTitle.save?.schemaVersion === 6,
    pregameQualityPicker: titleInfo.pickerButtons === 3 && titleInfo.applyButtonVisible === true && titleInfo.recommendationVisible === true,
    deviceProfileLive: Boolean(deviceProfile) && ['high', 'standard', 'low'].includes(deviceProfile.recommended) && typeof deviceProfile.signals?.webgl2 === 'boolean' && deviceProfile.unavailable?.vram === true,
    scenePrewarmSettled: Boolean(prewarmAtTitle) && ['done', 'skipped'].includes(prewarmAtTitle.state),
    introKeyboardAdvance: introCheck.spaceAdvanced && introCheck.enterAdvanced && introCheck.stayedIntroAfterKeys && introCheck.skippedIntoPlaying,
    freshGuidanceShown: freshCheck.guidanceVisible === true && freshCheck.guidance.includes('岑岚') && freshCheck.tracker.includes('驿火重燃') && freshCheck.minimapObjective?.source === 'main-quest' && freshCheck.minimapObjective?.targetId === 'keeper',
    emberAcceptedWithGuidance: acceptSnap.quests.ember.status === 'active' && acceptToast.includes('当前目标') && collectTracker.includes('星辉草') && collectSnap.minimapObjective?.targetId?.startsWith?.('herb-'),
    herbThenWoodGuidance: afterHerbTracker.includes('沉霜木') && afterHerbSnap.minimapObjective?.targetId === woodTarget && itemCount(afterHerbSnap, 'starlight-grass') >= 2,
    craftGuidance: craftSnap.quests.ember.step === 'craft' && craftTracker.includes('星岚工坊') && craftSnap.minimapObjective?.targetId === 'workbench',
    saveReloadRestored: restored.snapshot.quests.ember.status === 'active' && restored.snapshot.quests.ember.step === 'craft' && itemCount(restored.snapshot, 'starlight-grass') >= 2 && restored.tutorial?.tutorial?.seen?.includes('move') === true,
    glbHttp200AllEight: glbResponses.length >= 8 && glbResponses.every((e) => e.status === 200) && expectedGlb.every((n) => glbNames.includes(n)),
    grayboxNotPublished: grayboxStatus === 404,
  };
  const evidence = {
    phase: '12', url, startedAt, httpStatus, title: await page.title(), grayboxStatus, titleInfo, deviceProfile, prewarmAtTitle,
    introCheck, freshCheck, accept: { quest: acceptSnap.quests.ember, toast: acceptToast, tracker: collectTracker, minimapObjective: collectSnap.minimapObjective },
    afterHerb: { quest: afterHerbSnap.quests.ember, tracker: afterHerbTracker, minimapObjective: afterHerbSnap.minimapObjective },
    craft: { quest: craftSnap.quests.ember, tracker: craftTracker, minimapObjective: craftSnap.minimapObjective },
    restored: { schemaVersion: restored.snapshot.save?.schemaVersion ?? null, quests: restored.snapshot.quests, inventorySlots: restored.snapshot.inventory?.slots?.filter(Boolean) ?? [], tutorial: restored.tutorial?.tutorial ?? null },
    checks, glbResponses, consoleErrors, pageErrors, failedRequests,
    screenshots: ['phase12-pages-live-title.png', 'phase12-pages-live-guidance.png', 'phase12-pages-live-ember.png'],
    passed: Object.values(checks).every(Boolean),
  };
  await writeFile(path.join(evidenceDir, 'phase12-pages-live.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ passed: evidence.passed, failed: Object.entries(checks).filter(([, v]) => !v).map(([k]) => k), titleInfo, prewarmAtTitle, freshCheck, accept: evidence.accept, afterHerb: evidence.afterHerb, craft: evidence.craft, restored: { schemaVersion: evidence.restored.schemaVersion, quests: evidence.restored.quests, tutorial: evidence.restored.tutorial }, httpStatus, grayboxStatus, consoleErrors, pageErrors, failedRequests, glbCount: glbResponses.length }, null, 2));
  if (!evidence.passed) process.exitCode = 1;
} finally {
  await browser.close();
}