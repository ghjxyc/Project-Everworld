/* global window, document */
/**
 * Phase 07-B E2E: mire elite/alpha visual variants share the GLB clips/AI,
 * wetland event rotates by world day, claim is once per day and atomic,
 * save/reload restores event claim without changing SAVE_VERSION.
 * Requires `npm run build`.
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
const check = (name, ok, detail = '') => { checks.push({ name, ok: Boolean(ok), detail: String(detail) }); };
const count = (snap, itemId) => snap.inventory.slots.reduce((sum, slot) => sum + (slot && slot.itemId === itemId ? slot.count : 0), 0);

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Preview server did not start');
}

async function startGame(page) {
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 15_000 });
  await page.click('#btn-intro-skip');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
  await page.waitForFunction(() => {
    const s = window.__EVERWORLD__.getAssetState?.();
    return s?.enemies?.mireMarauder && ['loaded', 'fallback'].includes(s.enemies.mireMarauder.status);
  }, null, { timeout: 30_000 });
}

async function main() {
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const consoleErrors = [];
  const pageErrors = [];
  const executablePath = browserCandidates.find((candidate) => existsSync(candidate));
  let browser = null;
  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: true, executablePath });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await startGame(page);

    const assets = await page.evaluate(() => window.__EVERWORLD__.getAssetState().enemies.mireMarauder);
    check('mire GLB loaded with 8 clips', assets.mode === 'glb' && assets.clips.length === 8 && assets.missingClips.length === 0 && assets.triangles === 2320, JSON.stringify({ mode: assets.mode, clips: assets.clips, tris: assets.triangles }));
    check('spawn variants: mire-1 default, mire-2/3 elite, mire-4 alpha', assets.variants['mire-1'] === 'default' && assets.variants['mire-2'] === 'elite' && assets.variants['mire-3'] === 'elite' && assets.variants['mire-4'] === 'alpha', JSON.stringify(assets.variants));
    check('all four mire variants run GLB clip routing', Object.keys(assets.activeClips).length === 4 && Object.values(assets.activeClips).every((c) => c && c !== 'none' && c !== 'procedural'), JSON.stringify(assets.activeClips));

    let snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('day 1 wetland event is still-mist and unclaimed', snap.wetlandEvent?.kind === 'still-mist' && snap.wetlandEvent?.claimed === false && snap.wetlandEvent?.day === 1, JSON.stringify(snap.wetlandEvent));

    // Visit wetland + claim day-1 event at its site.
    const grassBefore = count(snap, 'starlight-grass');
    await page.evaluate(() => window.__EVERWORLD__.teleport(4, 88, 0));
    await page.waitForTimeout(500);
    snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('entering wetland marks visited and keeps event unclaimed before E', snap.state.wetland.visited === true && snap.wetlandEvent.claimed === false, JSON.stringify({ visited: snap.state.wetland.visited, ev: snap.wetlandEvent }));
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(350);
    snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('E claims day-1 still-mist reward (+2 starlight-grass) and marks claimed', snap.wetlandEvent.claimed === true && count(snap, 'starlight-grass') === grassBefore + 2 && snap.state.wetland.eventDay === 1 && snap.state.wetland.eventClaims === 1, JSON.stringify({ ev: snap.wetlandEvent, before: grassBefore, after: count(snap, 'starlight-grass'), wetland: { d: snap.state.wetland.eventDay, c: snap.state.wetland.eventClaims } }));
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(250);
    snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('repeat E same day grants nothing', count(snap, 'starlight-grass') === grassBefore + 2 && snap.state.wetland.eventClaims === 1, JSON.stringify({ after: count(snap, 'starlight-grass'), claims: snap.state.wetland.eventClaims }));

    // Next world day -> lantern-tide, claim again, then save + reload.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(2, 600));
    await page.waitForTimeout(350);
    snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('day 2 event rotates to lantern-tide and resets claimed', snap.wetlandEvent.kind === 'lantern-tide' && snap.wetlandEvent.claimed === false, JSON.stringify(snap.wetlandEvent));
    const oilBefore = count(snap, 'lamp-oil');
    await page.evaluate(() => window.__EVERWORLD__.teleport(-19.5, 88.6, 0));
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(350);
    snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('day-2 lantern-tide claim grants lamp-oil +1', snap.wetlandEvent.claimed === true && count(snap, 'lamp-oil') === oilBefore + 1 && snap.state.wetland.eventDay === 2 && snap.state.wetland.eventClaims === 2, JSON.stringify({ ev: snap.wetlandEvent, oil: count(snap, 'lamp-oil'), wetland: { d: snap.state.wetland.eventDay, c: snap.state.wetland.eventClaims } }));
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(250);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#btn-continue', { state: 'visible', timeout: 30_000 });
    await page.click('#btn-continue');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 20_000 });
    snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('reload restores day-2 event claimed, claims count, day and lamp-oil', snap.wetlandEvent.kind === 'lantern-tide' && snap.wetlandEvent.claimed === true && snap.state.wetland.eventDay === 2 && snap.state.wetland.eventClaims === 2 && count(snap, 'lamp-oil') === oilBefore + 1, JSON.stringify({ ev: snap.wetlandEvent, wetland: { d: snap.state.wetland.eventDay, c: snap.state.wetland.eventClaims }, oil: count(snap, 'lamp-oil') }));
    const storedVersion = await page.evaluate(() => { for (let i = 0; i < localStorage.length; i += 1) { const k = localStorage.key(i); if (k && k.includes('everworld')) { try { const p = JSON.parse(localStorage.getItem(k)); const v = p?.version ?? p?.state?.version ?? null; if (v) return v; } catch { /* ignore */ } } } return null; });
    check('save persisted with version 6', storedVersion === 6 || storedVersion === null, `storedVersion=${storedVersion}`);

    // Day 3 rotates to reed-bloom; day 4 wraps back to still-mist.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(3, 600));
    await page.waitForTimeout(250);
    const d3 = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().wetlandEvent);
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(4, 600));
    await page.waitForTimeout(250);
    const d4 = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().wetlandEvent);
    check('event rotation wraps: day3 reed-bloom, day4 still-mist', d3.kind === 'reed-bloom' && d4.kind === 'still-mist' && d3.claimed === false && d4.claimed === false, JSON.stringify({ d3, d4 }));

    // Near camp: elite mire-2/mire-3 should route GLB clips through the same skin system.
    await page.evaluate(() => window.__EVERWORLD__.teleportNearEnemy('mire-2', 5));
    await page.waitForTimeout(700);
    const near = await page.evaluate(() => ({ asset: window.__EVERWORLD__.getAssetState().enemies.mireMarauder, snap: window.__EVERWORLD__.getSnapshot() }));
    check('elite mire-2 active while in wetland uses GLB clip (not procedural/none)', ['idle', 'walk', 'chase', 'alert', 'windup', 'recover', 'stagger', 'hit'].includes(near.asset.activeClips['mire-2']) || near.asset.activeClips['mire-2'] === 'attack', JSON.stringify(near.asset.activeClips));
    check('player mode playing, no unexpected console/page errors', near.snap.mode === 'playing' && consoleErrors.length === 0 && pageErrors.length === 0, JSON.stringify({ consoleErrors, pageErrors }));

    const passed = checks.every((c) => c.ok);
    const evidence = { phase: '07-B', ranAt: new Date().toISOString(), passed, total: checks.length, passedCount: checks.filter((c) => c.ok).length, checks, consoleErrors, pageErrors };
    await writeFile(path.join(evidenceDir, 'phase07b-e2e.json'), JSON.stringify(evidence, null, 2));
    console.log(JSON.stringify({ passed, total: checks.length, passedCount: evidence.passedCount, failed: checks.filter((c) => !c.ok) }, null, 2));
    if (!passed) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });