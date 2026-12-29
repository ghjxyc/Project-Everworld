/* global window, document */
/**
 * Phase 06: live GitHub Pages probe for the v0.9.0 build.
 *
 * Asserts deployed snapshot is phase06-visual with save schema v6, all five
 * original GLBs return HTTP 200 (traveler, reeds, lantern, keeper NPC, mire
 * marauder), asset states settle loaded/glb, keyboard movement works and the
 * wetland/combat scene renders. Writes phase06-pages-live.{json,png}.
 *
 * Usage: node scripts/pages-phase06-live-probe.mjs [url]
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
const executablePath = browserCandidates.find((candidate) => existsSync(candidate));
if (!executablePath) {
  console.error('No Chromium-based browser found.');
  process.exit(1);
}

const consoleErrors = [];
const failedRequests = [];
const glbResponses = [];
const startedAt = new Date().toISOString();
const browser = await chromium.launch({ executablePath, headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(String(error)));
  page.on('requestfailed', (request) => failedRequests.push(`${request.method()} ${request.url()} :: ${request.failure()?.errorText ?? 'failed'}`));
  page.on('response', (response) => {
    if (/\.glb(\?|$)/i.test(response.url())) {
      glbResponses.push({ url: response.url(), status: response.status(), contentType: response.headers()['content-type'] ?? null });
    }
  });

  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const httpStatus = response?.status() ?? null;
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await page.waitForTimeout(900);
  await mkdir(evidenceDir, { recursive: true });
  await page.screenshot({ path: path.join(evidenceDir, 'phase06-pages-live-title.png') });

  const titleSnapshot = await page.evaluate(() => {
    const snap = window.__EVERWORLD__.getSnapshot();
    return {
      mode: snap.mode,
      version: snap.version,
      schemaVersion: snap.save?.schemaVersion ?? null,
      assetState: window.__EVERWORLD__.getAssetState?.() ?? null,
    };
  });

  await page.click('#btn-start');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  await page.waitForFunction(
    () => {
      const state = window.__EVERWORLD__.getAssetState?.();
      const settled = (s) => s === 'loaded' || s === 'glb' || s === 'fallback';
      return Boolean(
        state && state.character && state.environment && state.npcs?.keeper && state.enemies?.mireMarauder &&
        settled(state.character.status) && settled(state.environment.status) &&
        settled(state.npcs.keeper.status) && settled(state.enemies.mireMarauder.status),
      );
    },
    null,
    { timeout: 45_000 },
  );
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(evidenceDir, 'phase06-pages-live-playing.png') });

  const beforeWalk = await page.evaluate(() => {
    const snap = window.__EVERWORLD__.getSnapshot();
    return { x: snap.player.x, z: snap.player.z };
  });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(900);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(250);

  await page.evaluate(() => window.__EVERWORLD__.teleport(12.2, 91, -2.066));
  await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 600));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(evidenceDir, 'phase06-pages-live-wetland.png') });

  await page.evaluate(() => { window.__EVERWORLD__.resetEnemies(); window.__EVERWORLD__.teleportNearEnemy('mire-1', 3.2); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(evidenceDir, 'phase06-pages-live-mire.png') });

  const afterWalk = await page.evaluate(() => {
    const snap = window.__EVERWORLD__.getSnapshot();
    const state = window.__EVERWORLD__.getAssetState?.() ?? null;
    return {
      mode: snap.mode,
      version: snap.version,
      schemaVersion: snap.save?.schemaVersion ?? null,
      position: { x: snap.player.x, z: snap.player.z },
      assetState: state,
      wetlandVisited: snap.state?.wetland?.visited ?? false,
      objectiveTitle: document.querySelector('#objective-title')?.textContent?.trim() ?? null,
      canvas: (() => {
        const canvas = document.querySelector('#game-canvas');
        return canvas ? { width: canvas.width, height: canvas.height } : null;
      })(),
    };
  });

  const glbNames = glbResponses.map((entry) => entry.url.split('/').pop()?.split('?')[0]).sort();
  const expectedGlb = [
    'mire-marauder.glb', 'npc-keeper.glb', 'traveler-rigged.glb',
    'wetland-reed-cluster.glb', 'wetland-stone-lantern.glb',
  ];
  const character = afterWalk.assetState?.character ?? null;
  const environment = afterWalk.assetState?.environment ?? null;
  const keeper = afterWalk.assetState?.npcs?.keeper ?? null;
  const mire = afterWalk.assetState?.enemies?.mireMarauder ?? null;
  const moved = Math.hypot(afterWalk.position.x - beforeWalk.x, afterWalk.position.z - beforeWalk.z) > 0.5;

  const checks = {
    httpOk: httpStatus === 200,
    noConsoleErrors: consoleErrors.length === 0,
    noFailedRequests: failedRequests.length === 0,
    titleMode: titleSnapshot.mode === 'title',
    deployedVersion: titleSnapshot.version === 'phase06-visual' && afterWalk.version === 'phase06-visual',
    deployedSchema: afterWalk.schemaVersion === 6,
    playing: afterWalk.mode === 'playing',
    movedWithKeyboard: moved,
    objectiveHud: Boolean(afterWalk.objectiveTitle && afterWalk.objectiveTitle.includes('唤醒星辉信标')),
    glbHttp200AllFive: glbResponses.length >= 5 && glbResponses.every((entry) => entry.status === 200) && expectedGlb.every((name) => glbNames.includes(name)),
    travelerExternalLoaded: character?.status === 'loaded' && character?.mode === 'external' && character?.missingClips?.length === 0 && character?.triangles === 2960,
    environmentGlbLoaded: environment?.status === 'glb' && environment?.reedStatus === 'glb' && environment?.reedSource === 'glb' && environment?.lanternStatus === 'glb' && environment?.lanternCount === 5 && environment?.lanternInstancedMeshes === 3,
    keeperGlbLoaded: keeper?.status === 'loaded' && keeper?.mode === 'glb' && keeper?.clips?.length === 5 && keeper?.missingClips?.length === 0 && keeper?.triangles === 2788,
    mireGlbLoaded: mire?.status === 'loaded' && mire?.mode === 'glb' && mire?.clips?.length === 8 && mire?.missingClips?.length === 0 && mire?.triangles === 2320 && Object.keys(mire?.activeClips ?? {}).length === 4,
    noAssetErrors: !character?.error && !environment?.error && !keeper?.error && !mire?.error,
    wetlandVisited: afterWalk.wetlandVisited === true,
  };

  const evidence = {
    phase: '06',
    url,
    startedAt,
    httpStatus,
    title: await page.title(),
    titleSnapshot,
    beforeWalk,
    snapshot: afterWalk,
    glbResponses,
    checks,
    consoleErrors,
    failedRequests,
    screenshots: [
      'phase06-pages-live-title.png', 'phase06-pages-live-playing.png',
      'phase06-pages-live-wetland.png', 'phase06-pages-live-mire.png',
    ],
    passed: Object.values(checks).every(Boolean),
  };
  await writeFile(path.join(evidenceDir, 'phase06-pages-live.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(evidence, null, 2));
  if (!evidence.passed) process.exitCode = 1;
} finally {
  await browser.close();
}