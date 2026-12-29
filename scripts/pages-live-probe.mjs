/* global window, document */
/**
 * Phase 04-0: live GitHub Pages smoke probe.
 *
 * Opens the deployed URL in headless Edge, waits for the game to bootstrap,
 * starts a fresh session, captures the title + gameplay screenshots and
 * writes evidence to docs/evidence/phase04-pages-live.{json,png}.
 *
 * Usage: node scripts/pages-live-probe.mjs [url]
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

  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const httpStatus = response?.status() ?? null;
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await page.waitForTimeout(900);
  await mkdir(evidenceDir, { recursive: true });
  await page.screenshot({ path: path.join(evidenceDir, 'phase04-pages-live-title.png') });

  await page.click('#btn-start');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(evidenceDir, 'phase04-pages-live-playing.png') });

  const snapshot = await page.evaluate(() => {
    const snap = window.__EVERWORLD__.getSnapshot();
    return {
      mode: snap.mode,
      version: snap.version,
      schemaVersion: snap.schemaVersion,
      scene: snap.scene ?? null,
      worldDay: snap.worldTime?.day ?? null,
      player: snap.player ? { x: Math.round(snap.player.x), z: Math.round(snap.player.z) } : null,
      canvas: (() => {
        const canvas = document.querySelector('#game-canvas');
        return canvas ? { width: canvas.width, height: canvas.height } : null;
      })(),
    };
  });

  const evidence = {
    phase: '04-0',
    url,
    startedAt,
    httpStatus,
    title: await page.title(),
    snapshot,
    consoleErrors,
    failedRequests,
    screenshots: ['phase04-pages-live-title.png', 'phase04-pages-live-playing.png'],
    passed: httpStatus === 200 && consoleErrors.length === 0 && failedRequests.length === 0 && snapshot.mode === 'playing',
  };
  await writeFile(path.join(evidenceDir, 'phase04-pages-live.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(evidence, null, 2));
  if (!evidence.passed) process.exitCode = 1;
} finally {
  await browser.close();
}