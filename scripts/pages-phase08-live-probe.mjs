/* global window, document */
/**
 * Phase 08: live GitHub Pages probe for the v1.1.0 candidate build.
 * Asserts deployed snapshot is phase08-visual with save schema v6, all eight
 * original GLBs return HTTP 200, pre-game quality picker persists independently,
 * Frostveil Saltlands streams in with both new GLBs, the three-clue -> observatory
 * loop completes and grants the unique lens, low tier disables the shadow pass,
 * the graybox page is NOT published, and no console/page errors occur.
 * Writes phase08-pages-live.{json,png}. Usage: node scripts/pages-phase08-live-probe.mjs [url]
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
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  page.on('requestfailed', (r) => failedRequests.push(`${r.method()} ${r.url()} :: ${r.failure()?.errorText ?? 'failed'}`));
  page.on('response', (r) => {
    if (/\.glb(\?|$)/i.test(r.url())) glbResponses.push({ url: r.url(), status: r.status(), contentType: r.headers()['content-type'] ?? null });
  });

  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const httpStatus = response?.status() ?? null;
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await page.waitForTimeout(900);
  await mkdir(evidenceDir, { recursive: true });
  await page.screenshot({ path: path.join(evidenceDir, 'phase08-pages-live-title.png') });

  const titleSnapshot = await page.evaluate(() => {
    const snap = window.__EVERWORLD__.getSnapshot();
    return {
      mode: snap.mode,
      version: snap.version,
      schemaVersion: snap.save?.schemaVersion ?? null,
      pickerButtons: document.querySelectorAll('#title-quality-picker button').length,
      qualityProfile: snap.quality.profile,
    };
  });
  await page.click('#title-quality-picker button:nth-child(2)');
  await page.waitForTimeout(250);
  const afterPick = await page.evaluate(() => ({
    profile: window.__EVERWORLD__.getSnapshot().quality.profile,
    stored: window.localStorage.getItem('everworld.settings.quality.v1'),
    hasProgress: Boolean(window.localStorage.getItem('everworld.save.v1')),
  }));

  await page.click('#btn-start');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 20_000 });
  if (await page.evaluate(() => window.__EVERWORLD__.getSnapshot().mode === 'intro')) await page.click('#btn-intro-skip');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  await page.waitForFunction(() => {
    const state = window.__EVERWORLD__.getAssetState?.();
    const settled = (s) => s === 'loaded' || s === 'glb' || s === 'fallback';
    return Boolean(state?.character && state?.environment && state?.npcs?.keeper && state?.npcs?.artisan && state?.enemies?.mireMarauder &&
      settled(state.character.status) && settled(state.environment.status) && settled(state.npcs.keeper.status) &&
      settled(state.npcs.artisan.status) && settled(state.enemies.mireMarauder.status));
  }, null, { timeout: 45_000 });
  await page.waitForTimeout(900);

  const beforeWalk = await page.evaluate(() => { const s = window.__EVERWORLD__.getSnapshot(); return { x: s.player.x, z: s.player.z }; });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(900);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(250);
  const afterWalkPos = await page.evaluate(() => { const s = window.__EVERWORLD__.getSnapshot(); return { x: s.player.x, z: s.player.z }; });

  await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));
  await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 25_000 });
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(evidenceDir, 'phase08-pages-live-frostveil-gate.png') });

  await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(evidenceDir, 'phase08-pages-live-frostveil-basin.png') });
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(450);

  await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('ridge'));
  await page.waitForTimeout(650);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(450);

  await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('observatory'));
  await page.waitForTimeout(650);
  const beforeObs = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(650);
  await page.screenshot({ path: path.join(evidenceDir, 'phase08-pages-live-frostveil-observatory.png') });

  const qualityLow = await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('low').quality);
  const lowRender = await page.evaluate(() => { const s = window.__EVERWORLD__.getSnapshot(); return { shadowPassActive: s.quality.shadowPassActive, calls: s.render.calls, triangles: s.render.triangles }; });
  await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));

  const afterObs = await page.evaluate(() => {
    const snap = window.__EVERWORLD__.getSnapshot();
    const state = window.__EVERWORLD__.getAssetState?.() ?? null;
    const canvas = document.querySelector('#game-canvas');
    return {
      mode: snap.mode, version: snap.version, schemaVersion: snap.save?.schemaVersion ?? null,
      frostveil: snap.frostveil, assetState: state,
      lensCount: snap.inventory.slots.filter((s) => s?.itemId === 'stargazer-lens').reduce((n, s) => n + (s?.count ?? 0), 0),
      quality: snap.quality, render: { calls: snap.render.calls, triangles: snap.render.triangles, geometries: snap.render.geometries, textures: snap.render.textures },
      canvas: canvas ? { width: canvas.width, height: canvas.height } : null,
    };
  });

  const glbNames = glbResponses.map((e) => e.url.split('/').pop()?.split('?')[0]).sort();
  const expectedGlb = ['frostveil-observatory-arch.glb', 'frostveil-salt-spire.glb', 'mire-marauder.glb', 'npc-artisan.glb', 'npc-keeper.glb', 'traveler-rigged.glb', 'wetland-reed-cluster.glb', 'wetland-stone-lantern.glb'];
  const moved = Math.hypot(afterWalkPos.x - beforeWalk.x, afterWalkPos.z - beforeWalk.z) > 0.5;
  const fv = afterObs.frostveil;
  const checks = {
    httpOk: httpStatus === 200,
    noConsoleErrors: consoleErrors.length === 0,
    noFailedRequests: failedRequests.length === 0,
    titleMode: titleSnapshot.mode === 'title',
    deployedVersion: titleSnapshot.version === 'phase08-visual' && afterObs.version === 'phase08-visual',
    deployedSchema: afterObs.schemaVersion === 6,
    pregameQualityPicker: titleSnapshot.pickerButtons === 3 && afterPick.profile === 'standard' && Boolean(afterPick.stored) && !afterPick.hasProgress,
    playing: afterObs.mode === 'playing',
    movedWithKeyboard: moved,
    glbHttp200AllEight: glbResponses.length >= 8 && glbResponses.every((e) => e.status === 200) && expectedGlb.every((n) => glbNames.includes(n)),
    frostveilLoadedFromGlb: fv.system.status === 'ready' && fv.system.saltSpireSource === 'glb' && fv.system.observatorySource === 'glb' && fv.system.saltSpires === 72 && fv.system.windRocks === 46,
    cluesComplete: beforeObs.frostveil.clues === 3 && beforeObs.frostveil.observatoryReady === true,
    observatoryComplete: fv.state.observatoryLit === true && fv.state.rewardClaimed === true && beforeObs.frostveil.state.rewardClaimed === false && afterObs.lensCount === 1,
    qualityLowApplied: qualityLow.profile === 'low' && qualityLow.shadowPassActive === false && qualityLow.shadows === false && lowRender.shadowPassActive === false,
    grayboxNotPublished: grayboxStatus === 404,
  };
  const evidence = {
    phase: '08', url, startedAt, httpStatus, title: await page.title(), grayboxStatus,
    titleSnapshot, afterPick, beforeWalk, afterWalkPos, snapshot: {
      version: afterObs.version, schemaVersion: afterObs.schemaVersion, frostveil: fv, quality: afterObs.quality,
      lensCount: afterObs.lensCount, render: afterObs.render, canvas: afterObs.canvas,
    },
    lowRender, glbResponses, checks, consoleErrors, failedRequests,
    screenshots: ['phase08-pages-live-title.png', 'phase08-pages-live-frostveil-gate.png', 'phase08-pages-live-frostveil-basin.png', 'phase08-pages-live-frostveil-observatory.png'],
    passed: Object.values(checks).every(Boolean),
  };
  await writeFile(path.join(evidenceDir, 'phase08-pages-live.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(evidence, null, 2));
  if (!evidence.passed) process.exitCode = 1;
} finally {
  await browser.close();
}