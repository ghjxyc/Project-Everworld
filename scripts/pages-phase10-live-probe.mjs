/* global window, document */
/**
 * Phase 10: live GitHub Pages probe for the v1.3.0 build.
 * Verifies deployment freshness via Phase 09 content (38 quest objects, side
 * quests A/B, three-mirror puzzle, deterministic weather, both frost-salt
 * recipes via workbench UI), Phase 08 observatory regression, save schema v6,
 * all eight GLBs HTTP 200, greybox not published, and no console/page errors.
 * Writes docs/evidence/phase10-pages-live.{json,png}.
 * Usage: node scripts/pages-phase09-live-probe.mjs [url]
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
  const countItem = (s, itemId) => s.inventory.slots.filter((x) => x?.itemId === itemId).reduce((n, x) => n + (x?.count ?? 0), 0);
  const teleport = async (spot) => {
    await page.evaluate((s) => window.__EVERWORLD__.teleportToFrostveil(s), spot);
    await page.waitForTimeout(280);
  };
  const interactAt = async (spot, expectedId) => {
    await teleport(spot);
    if (expectedId) await page.waitForFunction((id) => window.__EVERWORLD__.getSnapshot().interaction?.id === id, expectedId, { timeout: 5000 });
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(220);
  };

  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const httpStatus = response?.status() ?? null;
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await page.waitForTimeout(900);
  await mkdir(evidenceDir, { recursive: true });
  await page.screenshot({ path: path.join(evidenceDir, 'phase10-pages-live-title.png') });
  const titleSnap = await snap();
  const titleInfo = {
    mode: titleSnap.mode,
    version: titleSnap.version,
    schemaVersion: titleSnap.save?.schemaVersion ?? null,
    pickerButtons: await page.locator('#title-quality-picker button').count(),
  };

  await page.click('#btn-start');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 20_000 });
  if ((await snap()).mode === 'intro') await page.click('#btn-intro-skip');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  await page.waitForFunction(() => {
    const state = window.__EVERWORLD__.getAssetState?.();
    const settled = (s) => s === 'loaded' || s === 'glb' || s === 'fallback';
    return Boolean(state?.character && state?.environment && state?.npcs?.keeper && state?.npcs?.artisan && state?.enemies?.mireMarauder &&
      settled(state.character.status) && settled(state.environment.status) && settled(state.npcs.keeper.status) &&
      settled(state.npcs.artisan.status) && settled(state.enemies.mireMarauder.status));
  }, null, { timeout: 45_000 });
  await page.waitForTimeout(800);

  // Phase 10-B/10-C live checks: toast scheduler and wetland night ecology.
  await page.evaluate(() => {
    const api = window.__EVERWORLD__;
    api.debugClearToasts();
    for (let i = 1; i <= 4; i += 1) api.debugToast(`普通提示${i}`, `消息${i}`, 'normal');
  });
  const toastAfter4 = await page.evaluate(() => window.__EVERWORLD__.getToastState());
  await page.evaluate(() => window.__EVERWORLD__.debugToast('存档已写入', '位置、信标与镜头状态已保存。', 'good'));
  const toastAfterSave = await page.evaluate(() => window.__EVERWORLD__.getToastState());
  await page.evaluate(() => { window.__EVERWORLD__.setWorldTime(1, 1320); window.__EVERWORLD__.teleportToLore('lore-ferry-stone'); });
  await page.waitForTimeout(600);
  const wetlandDebug = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
  await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
  await page.waitForTimeout(450);

  const beforeWalk = (await snap()).player;
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(900);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(250);
  const afterWalk = (await snap()).player;

  await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));
  await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 620));
  await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 25_000 });
  await page.waitForTimeout(500);
  const gateSnap = await snap();
  const gateLiveliness = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
  await page.screenshot({ path: path.join(evidenceDir, 'phase10-pages-live-gate.png') });

  await teleport('basin');
  const windSnap = await snap();
  await page.evaluate(() => window.__EVERWORLD__.setWorldTime(2, 960));
  await page.waitForTimeout(500);
  const dustSnap = await snap();
  await page.screenshot({ path: path.join(evidenceDir, 'phase10-pages-live-salt-dust.png') });
  await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 620));
  await page.waitForTimeout(350);

  // Side quest A: archive case -> mirror -> ledger -> case.
  await interactAt('archive-case', 'frostveil-archive-case');
  await interactAt('archive-mirror', 'frostveil-archive-mirror');
  await interactAt('archive-ledger', 'frostveil-archive-ledger');
  await interactAt('archive-case', 'frostveil-archive-case');
  const afterA = await snap();
  // Side quest B: wind strip -> overlook -> stele.
  await interactAt('wind-strip', 'frostveil-wind-strip');
  await interactAt('overlook', 'frostveil-ridge-overlook');
  await interactAt('wind-stele', 'frostveil-wind-stele');
  const afterB = await snap();

  // Mirror puzzle: clue, 4x retry on mirror-0, solve on mirror-1, claim.
  await interactAt('puzzle-clue', 'frostveil-puzzle-clue');
  for (let i = 0; i < 4; i += 1) await interactAt('mirror-0', 'frostveil-mirror-0');
  await interactAt('mirror-1', 'frostveil-mirror-1');
  await interactAt('puzzle-claim', 'frostveil-puzzle-claim');
  const afterPuzzle = await snap();

  // Phase 08 observatory loop regression.
  await interactAt('gate', 'frostveil-gate');
  await interactAt('basin', 'frostveil-basin-clue');
  await interactAt('ridge', 'frostveil-ridge-clue');
  await interactAt('observatory', 'frostveil-observatory');
  await page.waitForTimeout(300);
  const afterObs = await snap();
  await page.screenshot({ path: path.join(evidenceDir, 'phase10-pages-live-observatory.png') });

  // Recipe UI: grant ingredients, open workbench, craft frost-salt-tonic.
  await page.evaluate(() => {
    const api = window.__EVERWORLD__;
    api.grantItem('frost-salt', 3);
    api.grantItem('starlight-grass', 2);
    api.grantItem('star-ore', 1);
    api.grantItem('lamp-oil', 1);
  });
  await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench'));
  await page.waitForTimeout(350);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(500);
  const recipeIds = await page.evaluate(() => [...document.querySelectorAll('#station-recipes .recipe-card')].map((el) => el.getAttribute('data-recipe-id')));
  const beforeCraft = await snap();
  await page.locator('#station-recipes .recipe-card[data-recipe-id="recipe-frost-salt-tonic"] button').click();
  await page.waitForTimeout(900);
  const afterCraft = await snap();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);

  // Save/reload/continue restores progress.
  await page.evaluate(() => window.__EVERWORLD__.saveNow());
  await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  const afterReloadTitle = await snap();
  await page.click('#btn-continue');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 20_000 });
  if ((await snap()).mode === 'intro') await page.click('#btn-intro-skip');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  const restored = await snap();
  await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate-return'));
  await page.waitForTimeout(550);
  const afterUnload = await page.evaluate(() => window.__EVERWORLD__.getSceneResourceReport());

  const glbNames = glbResponses.map((e) => e.url.split('/').pop()?.split('?')[0]).sort();
  const expectedGlb = ['frostveil-observatory-arch.glb', 'frostveil-salt-spire.glb', 'mire-marauder.glb', 'npc-artisan.glb', 'npc-keeper.glb', 'traveler-rigged.glb', 'wetland-reed-cluster.glb', 'wetland-stone-lantern.glb'];
  const fv = gateSnap.frostveil;
  const checks = {
    httpOk: httpStatus === 200,
    noConsoleErrors: consoleErrors.length === 0,
    noPageErrors: pageErrors.length === 0,
    noFailedRequests: failedRequests.length === 0,
    titleMode: titleInfo.mode === 'title',
    schemaV6: restored.save?.schemaVersion === 6 && afterReloadTitle.save?.schemaVersion === 6,
    pregameQualityPicker: titleInfo.pickerButtons === 3,
    toastSchedulerLive: toastAfter4.visible === 3 && toastAfter4.queued === 1 &&
      toastAfterSave.titles.includes('存档已写入') && toastAfterSave.priorities.includes(3),
    wetlandEcologyNightLive: wetlandDebug.region === 'wetland' && wetlandDebug.wetland.firefliesVisible === true &&
      wetlandDebug.wetland.reedWind === true && wetlandDebug.wetland.fireflies >= 32 && wetlandDebug.wetland.ripplesVisible >= 2,
    frostveilWindLive: gateLiveliness.region === 'frostveil' && gateLiveliness.frostveil.active === true &&
      Number.isFinite(gateLiveliness.frostveil.windAngle) && Number.isFinite(gateLiveliness.frostveil.windGust) &&
      gateLiveliness.frostveil.activeDust >= 60 && gateLiveliness.frostveil.activeWind >= 35,
    movedWithKeyboard: Math.hypot(afterWalk.x - beforeWalk.x, afterWalk.z - beforeWalk.z) > 0.5,
    glbHttp200AllEight: glbResponses.length >= 8 && glbResponses.every((e) => e.status === 200) && expectedGlb.every((n) => glbNames.includes(n)),
    frostveilGlbAndPhase09Content: fv.system.status === 'ready' && fv.system.saltSpireSource === 'glb' && fv.system.observatorySource === 'glb' &&
      fv.system.saltSpires === 72 && fv.system.windRocks === 46 && fv.system.questObjects === 38,
    weatherDeterministic: windSnap.frostveil.weather.kind === 'cold-wind' && dustSnap.frostveil.weather.kind === 'salt-dust' &&
      dustSnap.frostveil.weather.fogMultiplier > windSnap.frostveil.weather.fogMultiplier,
    sideQuestAComplete: afterA.frostveil.state.saltArchiveStage === 4,
    sideQuestBComplete: afterB.frostveil.state.windVowStage === 3,
    mirrorPuzzleSolvedAndClaimed: afterPuzzle.frostveil.state.mirrorA === 0 && afterPuzzle.frostveil.state.mirrorB === 1 &&
      afterPuzzle.frostveil.state.mirrorC === 0 && afterPuzzle.frostveil.state.mirrorSolved === true && afterPuzzle.frostveil.state.mirrorRewardClaimed === true,
    observatoryCompleteLensOnce: afterObs.frostveil.state.observatoryLit === true && afterObs.frostveil.state.rewardClaimed === true && countItem(afterObs, 'stargazer-lens') === 1,
    recipesListed: recipeIds.includes('recipe-frost-salt-tonic') && recipeIds.includes('recipe-frost-salt-charm'),
    recipeCrafted: countItem(afterCraft, 'frost-salt-tonic') === countItem(beforeCraft, 'frost-salt-tonic') + 1 &&
      countItem(afterCraft, 'frost-salt') === countItem(beforeCraft, 'frost-salt') - 1 && countItem(afterCraft, 'starlight-grass') === countItem(beforeCraft, 'starlight-grass') - 2,
    saveReloadRestored: restored.frostveil.state.saltArchiveStage === 4 && restored.frostveil.state.windVowStage === 3 &&
      restored.frostveil.state.mirrorSolved === true && restored.frostveil.state.mirrorRewardClaimed === true &&
      restored.frostveil.state.rewardClaimed === true && countItem(restored, 'stargazer-lens') === 1 &&
      restored.frostveil.state.saltArchiveStage === afterPuzzle.frostveil.state.saltArchiveStage,
    scopeReleasedAfterUnload: afterUnload.frostveilScope.liveResources === 0 && afterUnload.frostveilRootChildren === 0,
    grayboxNotPublished: grayboxStatus === 404,
  };
  const evidence = {
    phase: '10', url, startedAt, httpStatus, title: await page.title(), grayboxStatus, titleInfo,
    toastAfter4, toastAfterSave, wetlandDebug, gateLiveliness,
    beforeWalk, afterWalk, checks, counts: {
      questObjects: fv.system.questObjects, saltSpires: fv.system.saltSpires, windRocks: fv.system.windRocks,
      lens: countItem(afterObs, 'stargazer-lens'), tonic: countItem(afterCraft, 'frost-salt-tonic'), frostSalt: countItem(afterCraft, 'frost-salt'),
      renderer: afterObs.render, afterUnloadScope: afterUnload.frostveilScope,
    },
    glbResponses, recipeIds, consoleErrors, pageErrors, failedRequests,
    screenshots: ['phase10-pages-live-title.png', 'phase10-pages-live-gate.png', 'phase10-pages-live-salt-dust.png', 'phase10-pages-live-observatory.png'],
    passed: Object.values(checks).every(Boolean),
  };
  await writeFile(path.join(evidenceDir, 'phase10-pages-live.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ passed: evidence.passed, failed: Object.entries(checks).filter(([, v]) => !v).map(([k]) => k), counts: evidence.counts, titleInfo, httpStatus, grayboxStatus, consoleErrors, pageErrors, failedRequests, glbCount: glbResponses.length, recipeIds }, null, 2));
  if (!evidence.passed) process.exitCode = 1;
} finally {
  await browser.close();
}