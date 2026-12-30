/* global window, document */
/**
 * Phase 07: live GitHub Pages probe for the v1.0.0 build.
 * Asserts deployed snapshot is phase07-visual with save schema v6, all six
 * original GLBs return HTTP 200 (traveler, reeds, lantern, keeper, artisan,
 * mire marauder), asset states settle loaded/glb, keyboard movement works,
 * Artisan NPC / wetland event marker / quality profiles are present, the
 * graybox page is NOT published in the release bundle, and the wetland/combat
 * scene renders. Writes phase07-pages-live.{json,png}.
 * Usage: node scripts/pages-phase07-live-probe.mjs [url]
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
  await page.screenshot({ path: path.join(evidenceDir, 'phase07-pages-live-title.png') });

  const titleSnapshot = await page.evaluate(() => {
    const snap = window.__EVERWORLD__.getSnapshot();
    return { mode: snap.mode, version: snap.version, schemaVersion: snap.save?.schemaVersion ?? null };
  });

  await page.click('#btn-start');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  await page.waitForFunction(() => {
    const state = window.__EVERWORLD__.getAssetState?.();
    const settled = (s) => s === 'loaded' || s === 'glb' || s === 'fallback';
    return Boolean(
      state && state.character && state.environment && state.npcs?.keeper && state.npcs?.artisan && state.enemies?.mireMarauder &&
      settled(state.character.status) && settled(state.environment.status) && settled(state.npcs.keeper.status) &&
      settled(state.npcs.artisan.status) && settled(state.enemies.mireMarauder.status),
    );
  }, null, { timeout: 45_000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(evidenceDir, 'phase07-pages-live-playing.png') });

  const beforeWalk = await page.evaluate(() => { const s = window.__EVERWORLD__.getSnapshot(); return { x: s.player.x, z: s.player.z }; });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(900);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(250);

  // Artisan work pose screenshot at the workshop (daytime).
  await page.evaluate(() => { window.__EVERWORLD__.setWorldTime(1, 600); window.__EVERWORLD__.teleportToNpc('artisan'); });
  await page.waitForTimeout(1100);
  await page.screenshot({ path: path.join(evidenceDir, 'phase07-pages-live-artisan.png') });

  await page.evaluate(() => { window.__EVERWORLD__.teleport(12.2, 91, -2.066); window.__EVERWORLD__.setWorldTime(1, 600); });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(evidenceDir, 'phase07-pages-live-wetland.png') });

  await page.evaluate(() => { window.__EVERWORLD__.resetEnemies(); window.__EVERWORLD__.teleportNearEnemy('mire-2', 3.6); });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(evidenceDir, 'phase07-pages-live-mire-elite.png') });

  const qualityHigh = await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high').quality.profile);
  const qualityLow = await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('low').quality);
  await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));

  const afterWalk = await page.evaluate(() => {
    const snap = window.__EVERWORLD__.getSnapshot();
    const state = window.__EVERWORLD__.getAssetState?.() ?? null;
    return {
      mode: snap.mode, version: snap.version, schemaVersion: snap.save?.schemaVersion ?? null,
      position: { x: snap.player.x, z: snap.player.z }, assetState: state,
      wetlandVisited: snap.state?.wetland?.visited ?? false,
      wetlandEvent: snap.wetlandEvent ?? null,
      cameraOcclusion: snap.cameraOcclusion ?? null,
      objectiveTitle: document.querySelector('#objective-title')?.textContent?.trim() ?? null,
      canvas: (() => { const c = document.querySelector('#game-canvas'); return c ? { width: c.width, height: c.height } : null; })(),
    };
  });

  const glbNames = glbResponses.map((e) => e.url.split('/').pop()?.split('?')[0]).sort();
  const expectedGlb = ['mire-marauder.glb', 'npc-artisan.glb', 'npc-keeper.glb', 'traveler-rigged.glb', 'wetland-reed-cluster.glb', 'wetland-stone-lantern.glb'];
  const character = afterWalk.assetState?.character ?? null;
  const environment = afterWalk.assetState?.environment ?? null;
  const keeper = afterWalk.assetState?.npcs?.keeper ?? null;
  const artisan = afterWalk.assetState?.npcs?.artisan ?? null;
  const mire = afterWalk.assetState?.enemies?.mireMarauder ?? null;
  const moved = Math.hypot(afterWalk.position.x - beforeWalk.x, afterWalk.position.z - beforeWalk.z) > 0.5;
  const checks = {
    httpOk: httpStatus === 200,
    noConsoleErrors: consoleErrors.length === 0,
    noFailedRequests: failedRequests.length === 0,
    titleMode: titleSnapshot.mode === 'title',
    deployedVersion: titleSnapshot.version === 'phase07-visual' && afterWalk.version === 'phase07-visual',
    deployedSchema: afterWalk.schemaVersion === 6,
    playing: afterWalk.mode === 'playing',
    movedWithKeyboard: moved,
    objectiveHud: Boolean(afterWalk.objectiveTitle && afterWalk.objectiveTitle.includes('唤醒星辉信标')),
    glbHttp200AllSix: glbResponses.length >= 6 && glbResponses.every((e) => e.status === 200) && expectedGlb.every((n) => glbNames.includes(n)),
    travelerExternalLoaded: character?.status === 'loaded' && character?.mode === 'external' && character?.missingClips?.length === 0 && character?.triangles === 2960,
    environmentGlbLoaded: environment?.status === 'glb' && environment?.reedStatus === 'glb' && environment?.lanternStatus === 'glb' && environment?.lanternCount === 5,
    keeperGlbLoaded: keeper?.status === 'loaded' && keeper?.mode === 'glb' && keeper?.clips?.length === 5 && keeper?.missingClips?.length === 0 && keeper?.triangles === 2788,
    artisanGlbLoaded: artisan?.status === 'loaded' && artisan?.mode === 'glb' && artisan?.clips?.length === 6 && artisan?.missingClips?.length === 0 && artisan?.triangles === 3044,
    mireGlbLoaded: mire?.status === 'loaded' && mire?.mode === 'glb' && mire?.clips?.length === 8 && mire?.missingClips?.length === 0 && mire?.triangles === 2320 && mire?.variants && ['default', 'elite', 'alpha'].every((v) => Object.values(mire.variants).includes(v)),
    qualityLowApplied: qualityHigh === 'high' && qualityLow.profile === 'low' && qualityLow.shadows === false && qualityLow.cameraFar === 320,
    cameraOcclusionExposed: Boolean(afterWalk.cameraOcclusion && typeof afterWalk.cameraOcclusion.shoulderOffset === 'number'),
    grayboxNotPublished: grayboxStatus === 404,
    noAssetErrors: !character?.error && !environment?.error && !keeper?.error && !artisan?.error && !mire?.error,
    wetlandVisited: afterWalk.wetlandVisited === true,
  };
  const evidence = {
    phase: '07', url, startedAt, httpStatus, title: await page.title(), grayboxStatus,
    titleSnapshot, beforeWalk, snapshot: afterWalk, glbResponses, checks, consoleErrors, failedRequests,
    screenshots: ['phase07-pages-live-title.png', 'phase07-pages-live-playing.png', 'phase07-pages-live-artisan.png', 'phase07-pages-live-wetland.png', 'phase07-pages-live-mire-elite.png'],
    passed: Object.values(checks).every(Boolean),
  };
  await writeFile(path.join(evidenceDir, 'phase07-pages-live.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(evidence, null, 2));
  if (!evidence.passed) process.exitCode = 1;
} finally {
  await browser.close();
}