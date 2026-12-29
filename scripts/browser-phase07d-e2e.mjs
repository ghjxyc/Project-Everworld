/* global window */
/**
 * Phase 07-D E2E: KI-40 camera occlusion adaptation, quality tiers
 * (high/standard/low software profiles), KI-38 asset-switch timing (QA path),
 * and no console/page errors. Requires `npm run build`.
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
    return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback';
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

    // KI-40: face 闻砚 at close range in daylight -> focus active and shoulder widens smoothly.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('artisan'));
    await page.waitForTimeout(700);
    let snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const npc = snap.npcs.find((n) => n.id === 'artisan');
    const dx = npc.x - snap.player.x;
    const dz = npc.z - snap.player.z;
    const fx = -Math.sin(snap.camera.yaw);
    const fz = -Math.cos(snap.camera.yaw);
    const fwd = dx * fx + dz * fz;
    // Aim the camera yaw at the NPC if teleportToNpc's default yaw is not aligned.
    if (fwd <= 0.25) {
      const targetYaw = Math.atan2(-dx, -dz);
      await page.evaluate((yaw) => { const s = window.__EVERWORLD__.getSnapshot(); window.__EVERWORLD__.teleport(s.player.x, s.player.z, yaw); }, targetYaw);
      await page.waitForTimeout(700);
      snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    }
    check('KI-40: nearby NPC ahead activates camera occlusion focus', snap.cameraOcclusion.focusActive === true, JSON.stringify(snap.cameraOcclusion));
    check('KI-40: shoulder offset widens smoothly within 0.56..0.90', snap.cameraOcclusion.shoulderOffset > 0.56 && snap.cameraOcclusion.shoulderOffset <= 0.900001, JSON.stringify(snap.cameraOcclusion));

    // Face away to a clear direction -> focus should drop and shoulder return toward base.
    await page.evaluate(() => { const s = window.__EVERWORLD__.getSnapshot(); window.__EVERWORLD__.teleport(s.player.x, s.player.z, s.camera.yaw + Math.PI); });
    await page.waitForTimeout(1000);
    const clear = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('KI-40: facing clear direction relaxes focus / shoulder back toward base', clear.cameraOcclusion.focusActive === false || clear.cameraOcclusion.shoulderOffset < snap.cameraOcclusion.shoulderOffset, JSON.stringify(clear.cameraOcclusion));

    // Quality tiers: applied runtime properties + screenshot for low profile.
    const high = await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high').quality);
    check('quality high: far 460, shadows+bloom on, pixelRatio >= 1', high.profile === 'high' && high.cameraFar === 460 && high.shadows === true && high.bloom === true && high.pixelRatio >= 1, JSON.stringify(high));
    const standard = await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('standard').quality);
    check('quality standard: far 400, shadows+bloom on, reduced pixel ratio', standard.profile === 'standard' && standard.cameraFar === 400 && standard.shadows === true && standard.bloom === true && standard.pixelRatio <= high.pixelRatio, JSON.stringify(standard));
    const low = await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('low').quality);
    check('quality low: far 320, shadows/bloom off, reduced pixel ratio, stronger fog', low.profile === 'low' && low.cameraFar === 320 && low.shadows === false && low.bloom === false && low.pixelRatio <= 1 && low.fogDensity > high.fogDensity, JSON.stringify(low));
    await page.screenshot({ path: path.join(evidenceDir, 'phase07d-quality-low.png') });
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(evidenceDir, 'phase07d-quality-high.png') });

    // KI-38: measure QA-only asset mode toggle duration (not a normal player flow).
    const switchTiming = await page.evaluate(async () => {
      const api = window.__EVERWORLD__;
      const times = [];
      for (let i = 0; i < 3; i += 1) {
        const t0 = performance.now();
        api.setNpcAssetMode('procedural');
        const t1 = performance.now();
        api.setNpcAssetMode('auto');
        const t2 = performance.now();
        times.push({ detachMs: t1 - t0, attachMs: t2 - t1 });
        await new Promise((r) => setTimeout(r, 250));
      }
      return times;
    });
    const worstToggle = Math.max(...switchTiming.flatMap((t) => [t.detachMs, t.attachMs]));
    check('KI-38: QA asset toggle executes synchronously (measured, QA-only path)', switchTiming.length === 3 && worstToggle < 1500, JSON.stringify({ switchTiming, worstToggle }));
    const finalSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const finalAssets = await page.evaluate(() => window.__EVERWORLD__.getAssetState());
    check('game remains playable with Keeper/Artisan GLBs re-attached', finalSnap.mode === 'playing' && finalSnap.quality.profile === 'high' && finalAssets.npcs.artisan.status === 'loaded' && finalAssets.npcs.keeper.status === 'loaded', JSON.stringify({ mode: finalSnap.mode, keeper: finalAssets.npcs.keeper.status, artisan: finalAssets.npcs.artisan.status }));
    check('no unexpected console or page errors', consoleErrors.length === 0 && pageErrors.length === 0, JSON.stringify({ consoleErrors, pageErrors }));

    const passed = checks.every((c) => c.ok);
    const evidence = {
      phase: '07-D',
      ranAt: new Date().toISOString(),
      mode: 'local headless Edge 1280x720 (functional E2E, not human playtest)',
      passed,
      total: checks.length,
      passedCount: checks.filter((c) => c.ok).length,
      checks,
      quality: { high, standard, low },
      switchTiming,
      consoleErrors,
      pageErrors,
      gpuNote: 'GPU frame time/VRAM unavailable (null); low tier is a software-limit profile, not real low-end hardware testing.',
    };
    await writeFile(path.join(evidenceDir, 'phase07d-e2e.json'), JSON.stringify(evidence, null, 2));
    console.log(JSON.stringify({ passed, total: checks.length, passedCount: evidence.passedCount, failed: checks.filter((c) => !c.ok), switchTiming }, null, 2));
    if (!passed) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });