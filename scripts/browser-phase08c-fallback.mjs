/* global window */
/** Phase 08-C: abort Frostveil GLBs and verify procedural fallbacks keep the region playable. */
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
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Preview server did not start');
}

async function main() {
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const pageErrors = [];
  let browser = null;
  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    const executablePath = browserCandidates.find((candidate) => existsSync(candidate));
    browser = await chromium.launch({ headless: true, executablePath });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    let blocked = 0;
    await page.route('**/assets/models/frostveil-*.glb', (route) => { blocked += 1; return route.abort(); });
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 15_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    await page.evaluate(() => { window.__EVERWORLD__.setWorldTime(1, 620); window.__EVERWORLD__.teleportToFrostveil('basin'); });
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getSnapshot().frostveil;
      return s.active && s.system.status === 'ready';
    }, null, { timeout: 20_000 });
    const snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    await page.screenshot({ path: path.join(evidenceDir, 'phase08c-frostveil-fallback.png') });
    const ok = blocked >= 2 && snap.frostveil.system.saltSpireSource === 'procedural' &&
      snap.frostveil.system.observatorySource === 'procedural' &&
      snap.frostveil.system.saltSpires > 0 && snap.frostveil.system.windRocks > 0 &&
      pageErrors.length === 0;
    const evidence = {
      phase: '08-C fallback',
      ranAt: new Date().toISOString(),
      blockedRequests: blocked,
      passed: ok,
      system: snap.frostveil.system,
      pageErrors,
    };
    await writeFile(path.join(evidenceDir, 'phase08c-fallback.json'), JSON.stringify(evidence, null, 2));
    console.log(JSON.stringify(evidence, null, 2));
    if (!ok) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });