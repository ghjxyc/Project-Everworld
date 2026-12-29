/* global window, document */
/**
 * Phase 04-C: live GitHub Pages probe for the v0.7.0 build.
 *
 * Opens the deployed URL in headless Edge, asserts the deployed snapshot is
 * phase04c-wetland with save schema v6, the 3-beacon HUD objective, the new
 * daily/npcChoices/lore/ferryLamp/minimapObjective fields, starts a fresh
 * session and writes phase04c-pages-live.{json,png} evidence without touching
 * any historical phase04* evidence.
 *
 * Usage: node scripts/pages-phase04c-live-probe.mjs [url]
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
  await page.screenshot({ path: path.join(evidenceDir, 'phase04c-pages-live-title.png') });

  const titleSnapshot = await page.evaluate(() => {
    const snap = window.__EVERWORLD__.getSnapshot();
    return {
      mode: snap.mode,
      version: snap.version,
      schemaVersion: snap.save?.schemaVersion ?? null,
    };
  });

  await page.click('#btn-start');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(evidenceDir, 'phase04c-pages-live-playing.png') });

  const snapshot = await page.evaluate(() => {
    const snap = window.__EVERWORLD__.getSnapshot();
    return {
      mode: snap.mode,
      version: snap.version,
      schemaVersion: snap.save?.schemaVersion ?? null,
      scene: snap.scene ?? null,
      worldDay: snap.worldTime?.day ?? null,
      player: snap.player ? { x: Math.round(snap.player.x), z: Math.round(snap.player.z) } : null,
      activatedBeacons: snap.progress?.activatedBeacons ?? null,
      wetland: snap.state?.wetland
        ? {
            visited: snap.state.wetland.visited,
            loreRead: snap.state.wetland.loreRead,
            campCleared: snap.state.wetland.campCleared,
            captainDefeated: snap.state.wetland.captainDefeated,
            openedChests: snap.state.wetland.openedChests,
            dailyDrops: snap.state.wetland.dailyDrops,
          }
        : null,
      daily: snap.daily ?? null,
      npcChoices: snap.npcChoices ?? null,
      dailyStatus: snap.dailyStatus ?? null,
      loreEntries: (snap.loreEntries ?? []).map((entry) => entry.id),
      ferryLamp: snap.ferryLamp ?? null,
      minimapObjective: snap.minimapObjective ?? null,
      equipmentUpgrades: snap.state?.equipmentUpgrades ?? null,
      enemyIds: (snap.combat?.enemies ?? []).map((enemy) => enemy.id),
      enemyGroups: [...new Set((snap.combat?.enemies ?? []).map((enemy) => enemy.group))],
      objectiveTitle: document.querySelector('#objective-title')?.textContent?.trim() ?? null,
      canvas: (() => {
        const canvas = document.querySelector('#game-canvas');
        return canvas ? { width: canvas.width, height: canvas.height } : null;
      })(),
    };
  });
  const objectiveTitle = await page.locator('#objective-title').innerText();

  const checks = {
    httpOk: httpStatus === 200,
    noConsoleErrors: consoleErrors.length === 0,
    noFailedRequests: failedRequests.length === 0,
    titleMode: titleSnapshot.mode === 'title',
    deployedVersion: titleSnapshot.version === 'phase04c-wetland',
    deployedSchema: snapshot.schemaVersion === 6,
    playing: snapshot.mode === 'playing',
    gateObjective: objectiveTitle.includes('唤醒星辉信标（0 / 3）'),
    wetlandSlicePresent: Boolean(snapshot.wetland),
    wetlandEnemiesSpawned: ['mire-1', 'mire-2', 'mire-3', 'mire-4', 'sentinel-2', 'captain-1'].every((id) => snapshot.enemyIds.includes(id)),
    upgradeLedgerPresent: snapshot.equipmentUpgrades !== null && typeof snapshot.equipmentUpgrades === 'object',
    wetlandDailyDropsPresent: Boolean(snapshot.wetland?.dailyDrops),
    dailyPresent: Boolean(snapshot.daily) && snapshot.daily.day === snapshot.worldDay && snapshot.daily.completed.ferryLamp === false,
    npcChoicesEmpty: snapshot.npcChoices !== null && typeof snapshot.npcChoices === 'object' && Object.keys(snapshot.npcChoices).length === 0,
    loreEntriesFive: Array.isArray(snapshot.loreEntries) && snapshot.loreEntries.length === 5,
    loreReadEmpty: Array.isArray(snapshot.wetland?.loreRead) && snapshot.wetland.loreRead.length === 0,
    ferryLampUnlit: snapshot.ferryLamp?.lit === false && snapshot.ferryLamp?.glowVisible === false,
    minimapObjectiveGateBeacon: snapshot.minimapObjective?.source === 'gate-beacon' && snapshot.minimapObjective?.targetId !== 'wetland',
  };

  const evidence = {
    phase: '04-C',
    url,
    startedAt,
    httpStatus,
    title: await page.title(),
    titleSnapshot,
    snapshot,
    checks,
    consoleErrors,
    failedRequests,
    screenshots: ['phase04c-pages-live-title.png', 'phase04c-pages-live-playing.png'],
    passed: Object.values(checks).every(Boolean),
  };
  await writeFile(path.join(evidenceDir, 'phase04c-pages-live.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(evidence, null, 2));
  if (!evidence.passed) process.exitCode = 1;
} finally {
  await browser.close();
}