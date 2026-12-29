/* global window */
/**
 * Phase 07-C isolated graybox sampling script.
 * Serves the Vite dev server (graybox is intentionally excluded from the release
 * production build), opens /graybox.html in a real
 * headed Edge window at 1920×1080, checks terrain/walkability/input, samples
 * 12 s of frame times, and verifies the page never touches localStorage/save.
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
const baseUrl = 'http://127.0.0.1:4173/graybox.html';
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

async function main() {
  const server = spawn(process.execPath, [viteBin, '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const consoleErrors = [];
  const pageErrors = [];
  const executablePath = browserCandidates.find((candidate) => existsSync(candidate));
  let browser = null;
  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: false, executablePath });
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => window.__GRAYBOX__?.getSnapshot?.().ready === true, null, { timeout: 30_000 });

    const initial = await page.evaluate(() => window.__GRAYBOX__.getSnapshot());
    check('graybox page loaded isolated API', initial.ready === true && initial.isolated === true, JSON.stringify({ region: initial.region, loadMs: initial.loadMs }));
    check('terrain is 180×150 m / 13,500 tris with 4 walkable samples and out-of-bounds rejected', initial.terrain.width === 180 && initial.terrain.depth === 150 && initial.terrain.triangles === 13500 && Object.values(initial.walkableSamples).slice(0, 4).every(Boolean) && initial.walkableSamples.outOfBounds === false, JSON.stringify({ terrain: initial.terrain, samples: initial.walkableSamples }));
    check('instanced placeholders placed: rocks/arches/reeds', initial.resources.rockInstances > 0 && initial.resources.archInstances === 27 && initial.resources.reedInstances > 0, JSON.stringify(initial.resources));

    const beforeMove = await page.evaluate(() => window.__GRAYBOX__.getSnapshot());
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(2000);
    await page.keyboard.up('KeyW');
    const afterMove = await page.evaluate(() => window.__GRAYBOX__.getSnapshot());
    const moved = Math.hypot(afterMove.player.x - beforeMove.player.x, afterMove.player.z - beforeMove.player.z);
    check('WASD moves player on the graybox heightfield', moved > 2.5, `moved=${moved.toFixed(2)}m`);

    const basin = await page.evaluate(() => window.__GRAYBOX__.teleport(-8, 0, Math.PI));
    await page.waitForTimeout(400);
    check('teleport to basin stays walkable and updates zone', basin.zone.includes('盐镜盆地') || basin.zone.includes('风蚀') || basin.zone.includes('南侧'), basin.zone);
    const ridge = await page.evaluate(() => window.__GRAYBOX__.teleport(38, -34, 0));
    await page.waitForTimeout(400);
    check('teleport to wind ridge stays walkable', ridge.zone.includes('风蚀脊地'), JSON.stringify({ zone: ridge.zone, x: ridge.player.x, z: ridge.player.z, y: ridge.player.y }));

    // Sample 12 s in the salt basin looking across the arches toward the ridge.
    await page.evaluate(() => { window.__GRAYBOX__.teleport(-8, 0, Math.PI * 0.65); window.__GRAYBOX__.resetPerf(); });
    await page.waitForTimeout(12_000);
    const perf = await page.evaluate(() => window.__GRAYBOX__.getSnapshot());
    await page.screenshot({ path: path.join(evidenceDir, 'phase07c-graybox.png') });
    const storage = await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }));
    check('graybox writes nothing to localStorage/sessionStorage (no save contamination)', storage.local === 0 && storage.session === 0, JSON.stringify(storage));
    check('sampled at least 300 frames in 12 s', perf.perf.frames >= 300, `frames=${perf.perf.frames}`);
    check('render stats captured', perf.render.calls > 0 && perf.render.triangles > 10000, JSON.stringify(perf.render));
    check('no unexpected console or page errors', consoleErrors.length === 0 && pageErrors.length === 0, JSON.stringify({ consoleErrors, pageErrors }));

    const passed = checks.every((c) => c.ok);
    const evidence = {
      phase: '07-C',
      ranAt: new Date().toISOString(),
      mode: 'local headed Edge 1920x1080 (actual machine)',
      isolatedPage: '/graybox.html (dev-only; not linked from index.html)',
      passed,
      total: checks.length,
      passedCount: checks.filter((c) => c.ok).length,
      checks,
      perf,
      storage,
      consoleErrors,
      pageErrors,
      gpuNote: 'GPU frame time and VRAM unavailable in this browser context; reported as null. Headed local run only, not low-end hardware.',
    };
    await writeFile(path.join(evidenceDir, 'phase07c-graybox.json'), JSON.stringify(evidence, null, 2));
    console.log(JSON.stringify({ passed, total: checks.length, passedCount: evidence.passedCount, failed: checks.filter((c) => !c.ok), perf: perf.perf, render: perf.render, loadMs: perf.loadMs, heapMB: perf.heapMB, resources: perf.resources }, null, 2));
    if (!passed) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });