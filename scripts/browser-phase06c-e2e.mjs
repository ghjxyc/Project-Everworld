/* global window */
/**
 * Phase 06-C browser E2E: rigged mire-marauder GLB integrated with combat AI.
 * Usage: node scripts/browser-phase06c-e2e.mjs (requires `npm run build`)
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
const checks = [];
function check(name, passed, detail) {
  const entry = { name, passed: Boolean(passed) };
  if (detail !== undefined) entry.detail = detail;
  checks.push(entry);
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ''}`);
}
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
async function startGame(page) {
  await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 20_000 });
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 15_000 });
  await page.click('#btn-intro-skip');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
  await page.waitForTimeout(500);
}

async function main() {
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let browser = null;
  const consoleErrors = [];
  let fatal = null;
  const startedAt = new Date().toISOString();
  const result = { normal: null, fallback: null };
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
    await startGame(page);
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState();
      return s.enemies?.mireMarauder && ['loaded', 'fallback'].includes(s.enemies.mireMarauder.status);
    }, null, { timeout: 25_000 });
    await page.waitForTimeout(400);
    const asset = await page.evaluate(() => window.__EVERWORLD__.getAssetState());
    const mar = asset.enemies.mireMarauder;
    check('mire-marauder GLB loaded (not fallback)', mar.status === 'loaded', mar.status + ' / ' + String(mar.error));
    check('mire-marauder uses GLB mode', mar.mode === 'glb', mar.mode);
    check('8 clips present with no missing clip', mar.clips.length === 8 && mar.missingClips.length === 0, { clips: mar.clips, missing: mar.missingClips });
    check('mire triangle count within budget', mar.triangles > 1500 && mar.triangles <= 4000, mar.triangles);
    const mireIds = Object.keys(mar.activeClips);
    check('all 4 mire instances use GLB skins', mireIds.length === 4 && mireIds.every((id) => mar.activeClips[id] !== 'procedural'), mar.activeClips);

    // Walk toward a wetland marauder and run a real fight, sampling clip routing.
    // Portrait view at ~4.6 m before the marauder closes in.
    await page.evaluate(() => { window.__EVERWORLD__.resetEnemies(); window.__EVERWORLD__.teleportNearEnemy('mire-3', 3.6); });
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(evidenceDir, 'phase06c-mire-portrait.png') });
    await page.evaluate(() => { window.__EVERWORLD__.teleportNearEnemy('mire-1', 2.2); });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(evidenceDir, 'phase06c-mire-approach.png') });
    const clipsSeen = new Set();
    let minHp = 54;
    let playerDamaged = false;
    const hpBefore = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().combat.playerHp);
    for (let i = 0; i < 70; i += 1) {
      if (i % 14 === 5) await page.keyboard.press('KeyJ');
      await page.waitForTimeout(70);
      const sample = await page.evaluate(() => {
        const api = window.__EVERWORLD__;
        const s = api.getSnapshot();
        const a = api.getAssetState().enemies.mireMarauder.activeClips;
        const e = s.combat.enemies.find((enemy) => enemy.id === 'mire-1');
        return { clip: a['mire-1'], hp: e?.hp ?? 0, state: e?.state, playerHp: s.combat.playerHp };
      });
      if (sample.clip) clipsSeen.add(sample.clip);
      if (sample.state) clipsSeen.add(`state:${sample.state}`);
      minHp = Math.min(minHp, sample.hp);
      if (sample.playerHp < hpBefore) playerDamaged = true;
      if (i === 34) await page.screenshot({ path: path.join(evidenceDir, 'phase06c-mire-combat.png') });
    }
    check('player attacks reduce mire-marauder hp through real combat', minHp < 54, { hpBefore: 54, minHp });
    check('mire animation follows AI/combat states', ['idle', 'walk', 'chase', 'alert'].some((c) => clipsSeen.has(c)) && ['state:alert', 'state:chase', 'state:windup', 'state:stagger'].some((s) => clipsSeen.has(s)), [...clipsSeen]);
    check('mire shows attack/enemy windup during fight', [...clipsSeen].some((c) => c === 'attack' || c === 'state:windup'), [...clipsSeen]);
    check('mire shows hit/stagger reaction during fight', [...clipsSeen].some((c) => c === 'hit' || c === 'stagger' || c.startsWith('state:stagger')), [...clipsSeen]);
    check('enemy melee can still damage player (logic intact)', playerDamaged, { hpBefore });

    const proc = await page.evaluate(() => window.__EVERWORLD__.setEnemyAssetMode('procedural'));
    check('setEnemyAssetMode(procedural) switches mire to procedural', proc.enemies.mireMarauder.mode === 'procedural' && Object.values(proc.enemies.mireMarauder.activeClips).every((c) => c === 'procedural'), proc.enemies.mireMarauder.mode);
    const auto = await page.evaluate(() => window.__EVERWORLD__.setEnemyAssetMode('auto'));
    check('setEnemyAssetMode(auto) restores GLB mode', auto.enemies.mireMarauder.mode === 'glb', auto.enemies.mireMarauder.mode);
    result.normal = { mar, clipsSeen: [...clipsSeen], minHp, playerDamaged, modeAfterAuto: auto.enemies.mireMarauder.mode };
    await page.close();

    // Fallback: abort enemy GLB request.
    const page2 = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const fallbackErrors = [];
    page2.on('pageerror', (e) => fallbackErrors.push(e.message));
    await page2.route('**/mire-marauder.glb', (route) => route.abort());
    await startGame(page2);
    await page2.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState();
      return s.enemies?.mireMarauder && ['loaded', 'fallback'].includes(s.enemies.mireMarauder.status);
    }, null, { timeout: 25_000 });
    await page2.waitForTimeout(300);
    const fbAsset = await page2.evaluate(() => window.__EVERWORLD__.getAssetState());
    const fb = fbAsset.enemies.mireMarauder;
    check('aborted enemy GLB falls back to procedural', fb.status === 'fallback' && fb.mode === 'procedural', { status: fb.status, mode: fb.mode });
    await page2.evaluate(() => { window.__EVERWORLD__.resetEnemies(); window.__EVERWORLD__.teleportNearEnemy('mire-1', 1.7); });
    await page2.waitForTimeout(250);
    await page2.keyboard.press('KeyJ');
    await page2.waitForTimeout(650);
    await page2.keyboard.press('KeyJ');
    await page2.waitForTimeout(400);
    const fbHp = await page2.evaluate(() => window.__EVERWORLD__.getSnapshot().combat.enemies.find((enemy) => enemy.id === 'mire-1')?.hp ?? 54);
    check('fallback mire can still be damaged in combat', fbHp < 54, fbHp);
    check('fallback path has no page errors', fallbackErrors.length === 0, fallbackErrors);
    await page2.screenshot({ path: path.join(evidenceDir, 'phase06c-mire-fallback.png') });
    result.fallback = { mar: fb, hpAfterHit: fbHp, pageErrors: fallbackErrors };
    await page2.close();
  } catch (error) {
    fatal = error instanceof Error ? error.message : String(error);
    console.error(fatal);
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  const passed = checks.filter((c) => c.passed).length;
  const failed = checks.length - passed;
  const report = { phase: '06-c', startedAt, timestamp: new Date().toISOString(), passed: failed === 0 && !fatal, fatal, checks, consoleErrors, result };
  await writeFile(path.join(evidenceDir, 'phase06c-e2e.json'), JSON.stringify(report, null, 2));
  console.log(`\nPhase 06-C E2E: ${passed}/${checks.length} passed, consoleErrors=${consoleErrors.length}, fatal=${fatal}`);
  process.exit(report.passed ? 0 : 1);
}
main();