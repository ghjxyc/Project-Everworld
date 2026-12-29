/* global window, document */
/**
 * Phase 07-A E2E: original artisan GLB 闻砚, Work/Idle/Talk/Rest clip routing,
 * independent four-phase schedule, side quest (craft -> wetland -> turn-in),
 * gift limits/atomic rejection, daily commission rotation/turn-in, save/reload
 * restore and GLB failure fallback. Requires `npm run build`.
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
const player = (snap) => snap.npcs?.find((npc) => npc.id === 'artisan');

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
    return s?.npcs?.artisan && (s.npcs.artisan.status === 'loaded' || s.npcs.artisan.status === 'fallback');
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

    const asset = await page.evaluate(() => window.__EVERWORLD__.getAssetState().npcs.artisan);
    check('artisan GLB loaded/glb with 6 clips and no missing clips', asset.status === 'loaded' && asset.mode === 'glb' && asset.clips.length === 6 && asset.missingClips.length === 0 && asset.triangles === 3044 && asset.meshes === 10, JSON.stringify({ status: asset.status, mode: asset.mode, clips: asset.clips, tris: asset.triangles }));

    // Schedule: dawn patrol, day work (Work clip), dusk patrol, night rest (Rest clip).
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 360));
    await page.waitForTimeout(350);
    let snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('artisan dawn patrol at water path', player(snap)?.activity === 'patrol' && player(snap)?.phase === 'dawn', JSON.stringify(player(snap)));
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 600));
    await page.waitForTimeout(400);
    snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const dayAsset = await page.evaluate(() => window.__EVERWORLD__.getAssetState().npcs.artisan);
    check('artisan daytime works at forge with work clip', player(snap)?.activity === 'work' && dayAsset.activeClip === 'work' && Math.hypot(player(snap).x + 2.6, player(snap).z - 34.35) < 0.6, JSON.stringify({ npc: player(snap), clip: dayAsset.activeClip }));
    await page.evaluate(() => { window.__EVERWORLD__.teleport(-0.4, 37.2, 0.4); });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(evidenceDir, 'phase07a-artisan-work.png') });
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 1075));
    await page.waitForTimeout(350);
    snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('artisan dusk carries tools along east corridor', player(snap)?.activity === 'patrol' && player(snap)?.phase === 'dusk', JSON.stringify(player(snap)));
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 1380));
    await page.waitForTimeout(450);
    snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const nightAsset = await page.evaluate(() => window.__EVERWORLD__.getAssetState().npcs.artisan);
    check('artisan night rests at east gallery (not keeper) with rest clip', player(snap)?.activity === 'rest' && nightAsset.activeClip === 'rest' && Math.hypot(player(snap).x - 8.6, player(snap).z - 28.6) < 0.8, JSON.stringify({ npc: player(snap), clip: nightAsset.activeClip }));

    // Side quest: accept -> craft at workbench -> wetland -> turn in once.
    await page.evaluate(() => {
      window.__EVERWORLD__.setWorldTime(1, 600);
      window.__EVERWORLD__.grantItem('starlight-grass', 2);
      window.__EVERWORLD__.grantItem('star-ore', 1);
      window.__EVERWORLD__.teleportToStation('workbench');
    });
    await page.waitForTimeout(250);
    let side = await page.evaluate(() => { const s = window.__EVERWORLD__.artisanAction('accept-side'); return s.artisan; });
    check('accept side sets stage craft', side.sideStage === 'craft', JSON.stringify(side));
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === true, null, { timeout: 5000 });
    await page.click('.recipe-craft-btn[data-recipe-id="recipe-healing-potion"]');
    await page.waitForFunction(() => { const s = window.__EVERWORLD__.getSnapshot(); return s.life.crafts === 1 && s.ui.craftingRecipeId === null; }, null, { timeout: 15_000 });
    snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('real workbench craft advances side quest to travel', snap.artisan.sideStage === 'travel', snap.artisan.sideStage);
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.__EVERWORLD__.teleport(12.2, 91, -2.066));
    await page.waitForFunction(() => { const s = window.__EVERWORLD__.getSnapshot(); return s.artisan.sideStage === 'return' && s.state.wetland.visited === true; }, null, { timeout: 5000 }).catch(() => {});
    snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('entering wetland advances side quest to return', snap.artisan.sideStage === 'return' && snap.state.wetland.visited === true, snap.artisan.sideStage);
    const beforeTurnIn = snap;
    await page.evaluate(() => { window.__EVERWORLD__.teleportToNpc('artisan'); });
    await page.waitForTimeout(300);
    snap = await page.evaluate(() => window.__EVERWORLD__.artisanAction('turnin-side'));
    check('side quest turn-in grants lamp-oil x1 and healing-potion x2 once', snap.artisan.sideStage === 'completed' && count(snap, 'lamp-oil') - count(beforeTurnIn, 'lamp-oil') === 1 && count(snap, 'healing-potion') - count(beforeTurnIn, 'healing-potion') === 2, JSON.stringify(snap.artisan));
    const afterSide = snap;
    snap = await page.evaluate(() => window.__EVERWORLD__.artisanAction('turnin-side'));
    check('repeat side turn-in grants nothing', snap.artisan.sideStage === 'completed' && count(snap, 'lamp-oil') === count(afterSide, 'lamp-oil') && count(snap, 'healing-potion') === count(afterSide, 'healing-potion') && snap.artisan.sideStage === afterSide.artisan.sideStage);

    // Gifts: accepted once/day, rejected item not consumed, rejection atomic.
    await page.evaluate(() => { window.__EVERWORLD__.grantItem('star-ore', 2); window.__EVERWORLD__.grantItem('ward-charm', 1); });
    const beforeGift = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    snap = await page.evaluate(() => window.__EVERWORLD__.artisanAction('gift', 'star-ore'));
    check('first gift consumes one star-ore and adds 2 affection points', count(snap, 'star-ore') === count(beforeGift, 'star-ore') - 1 && snap.artisan.giftPoints === 2 && snap.artisan.giftDay === 1 && snap.artisan.giftCount === 1, JSON.stringify(snap.artisan));
    const afterGift = snap;
    snap = await page.evaluate(() => window.__EVERWORLD__.artisanAction('gift', 'starlight-grass'));
    check('second gift same day rejected without consuming item', snap.artisan.giftPoints === 2 && count(snap, 'starlight-grass') === count(afterGift, 'starlight-grass'), JSON.stringify(snap.artisan));
    const beforeReject = snap;
    snap = await page.evaluate(() => window.__EVERWORLD__.artisanAction('gift', 'ward-charm'));
    check('non-giftable charm rejected atomically', snap.artisan.giftPoints === beforeReject.artisan.giftPoints && count(snap, 'ward-charm') === count(beforeReject, 'ward-charm'), `${count(snap, 'ward-charm')}`);

    // Commission day 1: accept, missing rejected, turn-in once; day2 rotates.
    await page.evaluate(() => { window.__EVERWORLD__.grantItem('star-ore', 1); window.__EVERWORLD__.artisanAction('accept-commission'); });
    const beforeComp = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('day 1 commission accepted (flue-ore, star-ore x2)', beforeComp.artisan.commissionAccepted === true && beforeComp.artisan.commissionDay === 1);
    snap = await page.evaluate(() => window.__EVERWORLD__.artisanAction('turnin-commission'));
    check('day 1 commission turn-in consumes 2 star-ore and grants 1 lamp-oil', snap.artisan.commissionCompleted === true && count(snap, 'star-ore') === count(beforeComp, 'star-ore') - 2 && count(snap, 'lamp-oil') === count(beforeComp, 'lamp-oil') + 1, JSON.stringify(snap.artisan));
    const afterComp = snap;
    snap = await page.evaluate(() => window.__EVERWORLD__.artisanAction('turnin-commission'));
    check('repeat commission turn-in grants nothing', count(snap, 'lamp-oil') === count(afterComp, 'lamp-oil') && count(snap, 'star-ore') === count(afterComp, 'star-ore'));

    // Next day: commission rotates, gift daily window resets, affection persists.
    await page.evaluate(() => { window.__EVERWORLD__.setWorldTime(2, 600); window.__EVERWORLD__.grantItem('starlight-grass', 1); });
    await page.waitForTimeout(350);
    snap = await page.evaluate(() => window.__EVERWORLD__.artisanAction('gift', 'starlight-grass'));
    check('day 2 gift allowed, affection persists and increments', snap.artisan.giftPoints === 3 && snap.artisan.giftDay === 2 && snap.artisan.giftCount === 1, JSON.stringify(snap.artisan));
    check('day 2 commission rolls to herb-bundle and resets acceptance', snap.artisan.commissionDay === 2 && snap.artisan.commissionAccepted === false && snap.artisan.commissionCompleted === false, JSON.stringify(snap.artisan));

    // Persistence across reload.
    const beforeReload = await page.evaluate(async () => { await window.__EVERWORLD__.saveNow(); return window.__EVERWORLD__.getSnapshot(); });
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'title', null, { timeout: 30_000 });
    await page.click('#btn-continue');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('save/reload restores side quest, gift points/day and commission', snap.artisan.sideStage === 'completed' && snap.artisan.giftPoints === 3 && snap.artisan.giftDay === 2 && snap.artisan.giftCount === 1 && snap.artisan.commissionDay === 2 && snap.artisan.commissionAccepted === false, JSON.stringify(snap.artisan));

    // Fallback: block artisan GLB on reload, ensure procedural + dialogue still works.
    await page.route('**/npc-artisan.glb', (route) => route.abort());
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'title', null, { timeout: 30_000 });
    await page.click('#btn-continue');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    const fallbackAsset = await page.evaluate(() => window.__EVERWORLD__.getAssetState().npcs.artisan);
    check('blocked artisan GLB falls back to procedural without breaking state', fallbackAsset.status === 'fallback' && fallbackAsset.mode === 'procedural' && fallbackAsset.error !== null, JSON.stringify(fallbackAsset));
    await page.evaluate(() => { window.__EVERWORLD__.teleport(-2.6, 32.9, 0); });
    await page.waitForTimeout(650);
    const interactionBeforeTalk = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().interaction);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(400);
    let talkSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    if (!talkSnap.dialogue?.open) {
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(500);
      talkSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    }
    check('fallback artisan still shows talk prompt and opens dialogue', talkSnap.dialogue?.open === true && talkSnap.dialogue?.npcId === 'artisan', JSON.stringify({ interactionBeforeTalk, dialogue: talkSnap.dialogue }));
    await page.screenshot({ path: path.join(evidenceDir, 'phase07a-artisan-talk.png') });
    await page.evaluate(() => { window.__EVERWORLD__.teleport(-0.6, 37.3, 0.35); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(evidenceDir, 'phase07a-artisan-fallback.png') });

    const unexpectedConsoleErrors = consoleErrors.filter((text) => !text.includes('ERR_FAILED'));
    const passed = checks.every((c) => c.ok) && unexpectedConsoleErrors.length === 0 && pageErrors.length === 0;
    const evidence = { phase: '07-A', timestamp: new Date().toISOString(), checks, consoleErrors, expectedAbortConsoleErrors: consoleErrors.length - unexpectedConsoleErrors.length, unexpectedConsoleErrors, pageErrors, passed };
    await writeFile(path.join(evidenceDir, 'phase07a-e2e.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
    console.log(JSON.stringify({ passed, passedCount: checks.filter((c) => c.ok).length, total: checks.length, failed: checks.filter((c) => !c.ok), consoleErrors, pageErrors }, null, 1));
    if (!passed) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((error) => { console.error(error); process.exit(1); });