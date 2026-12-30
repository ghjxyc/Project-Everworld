/* global window, document */
/**
 * Phase 11: live GitHub Pages probe for the v1.4.0 build.
 * Verifies the deployed build exposes Phase 11 features: device recommendation
 * row, scene prewarm state, lightweight tutorial hint, traveller's journal
 * (24 entries / 6 categories, no locked spoilers), cross-region commissions
 * accept + persistence across reload, save schema v6, all eight GLBs HTTP 200,
 * greybox not published, and no console/page errors.
 * Writes docs/evidence/phase11-pages-live.{json,png}. Automated browser probe only.
 * Usage: node scripts/pages-phase11-live-probe.mjs [url]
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
  const grayboxResponse = await fetch(new URL('graybox.html', url), { redirect: 'follow' });
  grayboxStatus = grayboxResponse.status;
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
  const enterGame = async (button) => {
    await page.click(button);
    await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 20_000 });
    if ((await snap()).mode === 'intro') {
      await page.click('#btn-intro-skip');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
    }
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
  await page.waitForTimeout(500);
  await mkdir(evidenceDir, { recursive: true });
  await page.screenshot({ path: path.join(evidenceDir, 'phase11-pages-live-title.png') });
  const titleSnap = await snap();
  const deviceProfile = await page.evaluate(() => window.__EVERWORLD__.getDeviceProfile?.() ?? null);
  const titleInfo = {
    mode: titleSnap.mode,
    snapshotVersion: titleSnap.version,
    schemaVersion: titleSnap.save?.schemaVersion ?? null,
    pickerButtons: await page.locator('#title-quality-picker .quality-option').count(),
    applyButtonVisible: await page.locator('#title-quality-picker .quality-apply-btn').isVisible().catch(() => false),
    recommendationVisible: await page.locator('.quality-recommendation:not(.hidden) .quality-reco-text').first().isVisible().catch(() => false),
    recommendationText: await page.locator('.quality-recommendation:not(.hidden) .quality-reco-text').first().textContent().catch(() => null),
  };

  await enterGame('#btn-start');
  await page.waitForFunction(() => {
    const state = window.__EVERWORLD__.getAssetState?.();
    const settled = (s) => s === 'loaded' || s === 'glb' || s === 'fallback';
    return Boolean(state?.character && state?.environment && state?.npcs?.keeper && state?.enemies?.mireMarauder &&
      settled(state.character.status) && settled(state.environment.status) && settled(state.npcs.keeper.status) && settled(state.enemies.mireMarauder.status));
  }, null, { timeout: 45_000 }).catch(() => {});
  await page.waitForFunction(() => window.__EVERWORLD__.getTutorialState?.().activeHint === 'move', null, { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(300);
  const tutorialShown = await page.evaluate(() => ({
    state: window.__EVERWORLD__.getTutorialState?.() ?? null,
    visible: !document.getElementById('tutorial-hint')?.classList.contains('hidden'),
  }));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  const tutorialDismissed = await page.evaluate(() => ({
    activeHint: window.__EVERWORLD__.getTutorialState?.().activeHint ?? null,
    hidden: document.getElementById('tutorial-hint')?.classList.contains('hidden') ?? false,
  }));

  await page.waitForTimeout(350);
  await page.keyboard.press('KeyV');
  await page.waitForFunction(() => window.__EVERWORLD__.getJournalState?.().open === true, null, { timeout: 5000 }).catch(() => {});
  const journalOpen = await page.evaluate(() => {
    const js = window.__EVERWORLD__.getJournalState?.();
    const cards = Array.from(document.querySelectorAll('.journal-entry'));
    return {
      open: js?.open ?? false,
      overlayTop: window.__EVERWORLD__.getSnapshot().overlayTop,
      screenVisible: !document.getElementById('journal-screen')?.classList.contains('hidden'),
      totalCards: cards.length,
      categories: document.querySelectorAll('.journal-category').length,
      unlocked: js?.view?.unlockedCount ?? 0,
      total: js?.view?.totalCount ?? 0,
      lockedLeak: cards.filter((c) => c.dataset.journalState === 'locked').some((c) => /驿火未熄|水汽漫过石阶|北门之外的白|暮色把驿道|芦苇把风/.test(c.textContent ?? '')),
      firstRegionUnlocked: js?.view?.entries?.find((e) => e.id === 'region-xinglan')?.unlocked ?? false,
    };
  });
  await page.screenshot({ path: path.join(evidenceDir, 'phase11-pages-live-journal.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
  await page.waitForFunction(() => window.__EVERWORLD__.getJournalState?.().journal?.unlocked?.includes('region-wetland'), null, { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(350);
  await page.keyboard.press('KeyV');
  await page.waitForFunction(() => window.__EVERWORLD__.getJournalState?.().open === true, null, { timeout: 5000 }).catch(() => {});
  await page.click('.journal-tab[data-journal-tab="commissions"]');
  await page.waitForTimeout(250);
  const commissionCards = await page.locator('.cross-region-card').count();
  const lockedCards = await page.locator('.cross-region-card.status-locked').count();
  await page.click('.cross-region-card[data-cross-id="twin-winds"] .cross-region-action[data-cross-action="accept"]');
  await page.waitForTimeout(300);
  const acceptedBeforeSave = await page.evaluate(() => window.__EVERWORLD__.getJournalState?.().crossRegion?.accepted ?? []);
  await page.screenshot({ path: path.join(evidenceDir, 'phase11-pages-live-commissions.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  await page.evaluate(() => window.__EVERWORLD__.saveNow());
  await page.waitForTimeout(350);
  await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  const afterReloadTitle = await snap();
  await enterGame('#btn-continue');
  const restored = await page.evaluate(() => ({
    snapshot: window.__EVERWORLD__.getSnapshot(),
    journal: window.__EVERWORLD__.getJournalState?.() ?? null,
    tutorial: window.__EVERWORLD__.getTutorialState?.() ?? null,
  }));
  await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 25_000 }).catch(() => {});
  await page.waitForTimeout(700);

  const glbNames = glbResponses.map((e) => e.url.split('/').pop()?.split('?')[0]).sort();
  const expectedGlb = ['frostveil-observatory-arch.glb', 'frostveil-salt-spire.glb', 'mire-marauder.glb', 'npc-artisan.glb', 'npc-keeper.glb', 'traveler-rigged.glb', 'wetland-reed-cluster.glb', 'wetland-stone-lantern.glb'];
  const checks = {
    httpOk: httpStatus === 200,
    noConsoleErrors: consoleErrors.length === 0,
    noPageErrors: pageErrors.length === 0,
    noFailedRequests: failedRequests.length === 0,
    titleMode: titleInfo.mode === 'title',
    schemaV6: restored.snapshot.save?.schemaVersion === 6 && afterReloadTitle.save?.schemaVersion === 6,
    pregameQualityPicker: titleInfo.pickerButtons === 3 && titleInfo.applyButtonVisible === true,
    deviceProfileLive: Boolean(deviceProfile) && ['high', 'standard', 'low'].includes(deviceProfile.recommended) &&
      typeof deviceProfile.signals?.webgl2 === 'boolean' && deviceProfile.unavailable?.vram === true,
    qualityRecommendationRow: titleInfo.recommendationVisible === true,
    scenePrewarmSettled: Boolean(prewarmAtTitle) && ['done', 'skipped'].includes(prewarmAtTitle.state),
    tutorialShownAndDismissible: tutorialShown.state?.activeHint === 'move' && tutorialShown.state?.tutorial?.seen?.includes('move') === true &&
      tutorialShown.visible === true && tutorialDismissed.activeHint === null && tutorialDismissed.hidden === true,
    journalOverlay24x6: journalOpen.open === true && journalOpen.screenVisible === true && journalOpen.overlayTop === 'journal' &&
      journalOpen.totalCards === 24 && journalOpen.categories === 6 && journalOpen.total === 24,
    journalNoSpoilers: journalOpen.firstRegionUnlocked === true && journalOpen.unlocked >= 1 && journalOpen.lockedLeak === false,
    commissionsThree: commissionCards === 3 && lockedCards === 1,
    commissionAccepted: acceptedBeforeSave.includes('twin-winds'),
    saveReloadRestored: restored.journal?.crossRegion?.accepted?.includes('twin-winds') === true &&
      restored.journal?.journal?.unlocked?.includes('region-wetland') === true &&
      restored.journal?.journal?.unlocked?.includes('region-xinglan') === true,
    glbHttp200AllEight: glbResponses.length >= 8 && glbResponses.every((e) => e.status === 200) && expectedGlb.every((n) => glbNames.includes(n)),
    grayboxNotPublished: grayboxStatus === 404,
  };
  const evidence = {
    phase: '11', url, startedAt, httpStatus, title: await page.title(), grayboxStatus, titleInfo, deviceProfile, prewarmAtTitle,
    tutorialShown, tutorialDismissed, journalOpen, commissionCards, lockedCards, acceptedBeforeSave,
    restored: { schemaVersion: restored.snapshot.save?.schemaVersion ?? null, journalUnlocked: restored.journal?.journal?.unlocked ?? [], crossRegion: restored.journal?.crossRegion ?? null, tutorial: restored.tutorial?.tutorial ?? null },
    checks, glbResponses, consoleErrors, pageErrors, failedRequests,
    screenshots: ['phase11-pages-live-title.png', 'phase11-pages-live-journal.png', 'phase11-pages-live-commissions.png'],
    passed: Object.values(checks).every(Boolean),
  };
  await writeFile(path.join(evidenceDir, 'phase11-pages-live.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ passed: evidence.passed, failed: Object.entries(checks).filter(([, v]) => !v).map(([k]) => k), titleInfo, prewarmAtTitle, deviceProfile: deviceProfile ? { recommended: deviceProfile.recommended, signals: deviceProfile.signals, unavailable: deviceProfile.unavailable } : null, httpStatus, grayboxStatus, consoleErrors, pageErrors, failedRequests, glbCount: glbResponses.length }, null, 2));
  if (!evidence.passed) process.exitCode = 1;
} finally {
  await browser.close();
}