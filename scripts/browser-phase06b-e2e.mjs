/* global window */
/**
 * Phase 06-B browser E2E: rigged keeper NPC GLB (岑岚) inside the real game.
 * Verifies normal load/clips/dialogue/mode switch and abort fallback.
 * Usage: node scripts/browser-phase06b-e2e.mjs (requires `npm run build`)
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
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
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
      headless: true,
      executablePath,
      args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--enable-unsafe-swiftshader'],
    });
    // -------- Normal load path --------
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push(`PAGEERROR: ${e.message}`));
    await startGame(page);
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState();
      return s.npcs?.keeper && ['loaded', 'fallback'].includes(s.npcs.keeper.status) && s.character.status !== 'loading';
    }, null, { timeout: 25_000 });
    await page.waitForTimeout(400);
    const asset = await page.evaluate(() => window.__EVERWORLD__.getAssetState());
    const keeper = asset.npcs.keeper;
    check('keeper GLB loaded (not fallback)', keeper.status === 'loaded', keeper.status + ' / ' + String(keeper.error));
    check('keeper uses GLB mode', keeper.mode === 'glb', keeper.mode);
    check('keeper has 5 clips and no missing clip', keeper.clips.length === 5 && keeper.missingClips.length === 0, { clips: keeper.clips, missing: keeper.missingClips });
    check('keeper triangle count within budget', keeper.triangles > 1000 && keeper.triangles <= 4000, keeper.triangles);
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(evidenceDir, 'phase06b-keeper-idle.png') });
    const idleClip = await page.evaluate(() => window.__EVERWORLD__.getAssetState().npcs.keeper.activeClip);
    check('keeper idle clip active near player', ['idle', 'walk', 'turn', 'talk', 'rest'].includes(idleClip), idleClip);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(700);
    const dialogueOpen = await page.locator('#dialogue-screen').isVisible().catch(() => false);
    const talkClip = await page.evaluate(() => window.__EVERWORLD__.getAssetState().npcs.keeper.activeClip);
    await page.screenshot({ path: path.join(evidenceDir, 'phase06b-keeper-talk.png') });
    check('keeper dialogue opens with E', dialogueOpen, dialogueOpen);
    check('keeper Talk clip active during dialogue', talkClip === 'talk', talkClip);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const proc = await page.evaluate(() => window.__EVERWORLD__.setNpcAssetMode('procedural'));
    check('setNpcAssetMode(procedural) switches to procedural fallback', proc.npcs.keeper.mode === 'procedural', proc.npcs.keeper.mode);
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(evidenceDir, 'phase06b-keeper-procedural.png') });
    const auto = await page.evaluate(() => window.__EVERWORLD__.setNpcAssetMode('auto'));
    check('setNpcAssetMode(auto) restores GLB mode', auto.npcs.keeper.mode === 'glb', auto.npcs.keeper.mode);
    result.normal = { keeper, idleClip, talkClip, dialogueOpen, modeAfterAuto: auto.npcs.keeper.mode };
    await page.close();

    // -------- Fallback path: keeper GLB request aborted --------
    const page2 = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const fallbackErrors = [];
    page2.on('pageerror', (e) => fallbackErrors.push(e.message));
    await page2.route('**/npc-keeper.glb', (route) => route.abort());
    await startGame(page2);
    await page2.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState();
      return s.npcs?.keeper && ['loaded', 'fallback'].includes(s.npcs.keeper.status);
    }, null, { timeout: 25_000 });
    await page2.waitForTimeout(300);
    const fbAsset = await page2.evaluate(() => window.__EVERWORLD__.getAssetState());
    const fbKeeper = fbAsset.npcs.keeper;
    check('aborted keeper GLB falls back to procedural', fbKeeper.status === 'fallback' && fbKeeper.mode === 'procedural', { status: fbKeeper.status, mode: fbKeeper.mode });
    await page2.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page2.waitForTimeout(700);
    await page2.keyboard.press('KeyE');
    await page2.waitForTimeout(500);
    const fbDialogue = await page2.locator('#dialogue-screen').isVisible().catch(() => false);
    check('fallback keeper still talkable', fbDialogue, fbDialogue);
    check('fallback path has no page errors', fallbackErrors.length === 0, fallbackErrors);
    await page2.screenshot({ path: path.join(evidenceDir, 'phase06b-keeper-fallback.png') });
    result.fallback = { keeper: fbKeeper, dialogueOpen: fbDialogue, pageErrors: fallbackErrors };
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
  const report = { phase: '06-b', startedAt, timestamp: new Date().toISOString(), passed: failed === 0 && !fatal, fatal, checks, consoleErrors, result };
  await writeFile(path.join(evidenceDir, 'phase06b-e2e.json'), JSON.stringify(report, null, 2));
  console.log(`\nPhase 06-B E2E: ${passed}/${checks.length} passed, consoleErrors=${consoleErrors.length}, fatal=${fatal}`);
  process.exit(report.passed ? 0 : 1);
}
main();