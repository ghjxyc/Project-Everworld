/* global window */
/**
 * Phase 06-D visual acceptance capture: orbit the third-person camera with a
 * pointer drag so the keeper NPC and mire marauder are visible beside the
 * player (normal over-the-shoulder framing hides the target directly ahead).
 * Writes docs/evidence/phase06-visual-{keeper,mire}.png + phase06-visual.json.
 *
 * Usage: node scripts/browser-phase06d-visual.mjs (requires `npm run build`)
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
const browserCandidates = [
  process.env.EVERWORLD_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch { /* retry */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Preview server did not start');
}

async function orbit(page, dx) {
  const cx = 640;
  const cy = 420;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 1; i <= 12; i += 1) {
    await page.mouse.move(cx + (dx * i) / 12, cy);
    await page.waitForTimeout(20);
  }
  await page.mouse.up();
  await page.mouse.move(cx, cy);
}

async function main() {
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const consoleErrors = [];
  let browser = null;
  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    const executablePath = browserCandidates.find((candidate) => existsSync(candidate));
    if (!executablePath) throw new Error('No local Chromium-based browser found');
    browser = await chromium.launch({
      headless: true, executablePath,
      args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--enable-unsafe-swiftshader'],
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push(`PAGEERROR: ${e.message}`));
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 15_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState();
      return s.npcs?.keeper?.status === 'loaded' && s.enemies?.mireMarauder?.status === 'loaded';
    }, null, { timeout: 30_000 });

    // Keeper: daytime at the station, step back from the default 1.6 m approach.
    await page.evaluate(() => { window.__EVERWORLD__.setWorldTime(1, 600); window.__EVERWORLD__.teleportToNpc('keeper'); });
    await page.waitForTimeout(500);
    await orbit(page, 250);
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(420);
    await page.keyboard.up('KeyA');
    await page.waitForTimeout(260);
    await page.screenshot({ path: path.join(evidenceDir, 'phase06-visual-keeper.png') });
    const keeperState = await page.evaluate(() => {
      const s = window.__EVERWORLD__.getAssetState().npcs.keeper;
      return { status: s.status, mode: s.mode, activeClip: s.activeClip, clips: s.clips, triangles: s.triangles };
    });

    // Mire marauder: open ground by the camp approach, orbit to profile right after it wakes.
    await page.evaluate(() => { window.__EVERWORLD__.resetEnemies(); window.__EVERWORLD__.teleportNearEnemy('mire-3', 4.6); });
    await page.waitForTimeout(260);
    await orbit(page, 300);
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(360);
    await page.keyboard.up('KeyA');
    await page.waitForTimeout(260);
    await page.screenshot({ path: path.join(evidenceDir, 'phase06-visual-mire.png') });
    const mireState = await page.evaluate(() => {
      const s = window.__EVERWORLD__.getAssetState().enemies.mireMarauder;
      const e = window.__EVERWORLD__.getSnapshot().combat.enemies.find((enemy) => enemy.id === 'mire-3');
      return { status: s.status, mode: s.mode, activeClips: s.activeClips, clips: s.clips, triangles: s.triangles, enemy: e };
    });

    const evidence = {
      phase: '06-D',
      timestamp: new Date().toISOString(),
      screenshots: ['phase06-visual-keeper.png', 'phase06-visual-mire.png'],
      keeperState,
      mireState,
      consoleErrors,
      passed: consoleErrors.length === 0 && keeperState.status === 'loaded' && mireState.status === 'loaded',
    };
    await writeFile(path.join(evidenceDir, 'phase06-visual.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
    console.log(JSON.stringify(evidence, null, 2));
    if (!evidence.passed) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((error) => { console.error(error); process.exit(1); });