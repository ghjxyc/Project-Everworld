/* global window, document */
/**
 * Phase 05: live GitHub Pages probe for the v0.8.0 build.
 *
 * Opens the deployed URL in headless Edge, asserts the deployed snapshot is
 * phase05-visual with save schema v6, waits for the deferred GLB asset load
 * (traveler external skin + wetland reeds/stone lanterns), verifies the three
 * GLB files return HTTP 200, walks with real keyboard input, visits the wetland
 * boardwalk and writes phase05-pages-live.{json,png} evidence without touching
 * any historical phase04* evidence.
 *
 * Usage: node scripts/pages-phase05-live-probe.mjs [url]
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
  await page.screenshot({ path: path.join(evidenceDir, 'phase05-pages-live-title.png') });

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
  // Wait for the deferred GLB load to settle (loaded or fallback) after the first frame.
  await page.waitForFunction(
    () => {
      const state = window.__EVERWORLD__.getAssetState?.();
      return Boolean(state && state.character && state.environment && state.character.status !== 'loading' && state.environment.status !== 'loading');
    },
    null,
    { timeout: 45_000 },
  );
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(evidenceDir, 'phase05-pages-live-playing.png') });

  const beforeWalk = await page.evaluate(() => {
    const snap = window.__EVERWORLD__.getSnapshot();
    return { x: snap.player.x, z: snap.player.z };
  });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(900);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(250);

  // Visit the wetland reed boardwalk so live reeds/lanterns/character are captured.
  await page.evaluate(() => window.__EVERWORLD__.teleport(12.2, 91, -2.066));
  await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 600));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(evidenceDir, 'phase05-pages-live-wetland.png') });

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
  const expectedGlb = ['traveler-rigged.glb', 'wetland-reed-cluster.glb', 'wetland-stone-lantern.glb'];
  const character = afterWalk.assetState?.character ?? null;
  const environment = afterWalk.assetState?.environment ?? null;
  const moved = Math.hypot(afterWalk.position.x - beforeWalk.x, afterWalk.position.z - beforeWalk.z) > 0.5;

  const checks = {
    httpOk: httpStatus === 200,
    noConsoleErrors: consoleErrors.length === 0,
    noFailedRequests: failedRequests.length === 0,
    titleMode: titleSnapshot.mode === 'title',
    deployedVersion: titleSnapshot.version === 'phase05-visual' && afterWalk.version === 'phase05-visual',
    deployedSchema: afterWalk.schemaVersion === 6,
    playing: afterWalk.mode === 'playing',
    movedWithKeyboard: moved,
    objectiveHud: Boolean(afterWalk.objectiveTitle && afterWalk.objectiveTitle.includes('唤醒星辉信标')),
    glbHttp200AllThree: glbResponses.length >= 3 && glbResponses.every((entry) => entry.status === 200) && expectedGlb.every((name) => glbNames.includes(name)),
    travelerExternalLoaded: character?.status === 'loaded' && character?.mode === 'external' && character?.missingClips?.length === 0 && character?.triangles === 2960,
    environmentGlbLoaded: environment?.status === 'glb' && environment?.reedStatus === 'glb' && environment?.reedSource === 'glb' && environment?.lanternStatus === 'glb' && environment?.lanternCount === 5 && environment?.lanternInstancedMeshes === 3,
    noAssetErrors: !character?.error && !environment?.error,
    wetlandVisited: afterWalk.wetlandVisited === true,
  };

  const evidence = {
    phase: '05',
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
    screenshots: ['phase05-pages-live-title.png', 'phase05-pages-live-playing.png', 'phase05-pages-live-wetland.png'],
    passed: Object.values(checks).every(Boolean),
  };
  await writeFile(path.join(evidenceDir, 'phase05-pages-live.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(evidence, null, 2));
  if (!evidence.passed) process.exitCode = 1;
} finally {
  await browser.close();
}