/* global window */
/**
 * Quick headed Edge draw-call / visual probe for Phase 03-D (D4).
 *
 * Usage: node scripts/probe-phase03d.mjs <label>
 * Writes docs/evidence/phase03d-probe-<label>.json and
 * docs/evidence/phase03d-probe-<label>-idle.png.
 *
 * This is a fast per-optimization checkpoint (idle overview at the waystation only).
 * The full multi-phase benchmark lives in scripts/perf-phase03d.mjs.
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
const label = (process.argv[2] ?? 'probe').replace(/[^a-z0-9_-]/gi, '');

const browserCandidates = [
  process.env.EVERWORLD_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);

function findBrowserExecutable() {
  return browserCandidates.find((candidate) => existsSync(candidate));
}

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // retry
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Preview server did not start within ${timeoutMs} ms`);
}

async function main() {
  let serverLog = '';
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (chunk) => {
    serverLog += chunk.toString();
  });
  server.stderr.on('data', (chunk) => {
    serverLog += chunk.toString();
  });

  let browser = null;
  const consoleErrors = [];
  let result;
  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    const executablePath = findBrowserExecutable();
    if (!executablePath) throw new Error('No local Chromium-based browser executable found.');
    browser = await chromium.launch({
      headless: false,
      executablePath,
      args: [
        '--use-angle=d3d11',
        '--enable-gpu',
        '--ignore-gpu-blocklist',
        '--enable-webgl',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        '--disable-backgrounding-occluded-windows',
        '--window-position=0,0',
      ],
    });
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => consoleErrors.push(`PAGEERROR: ${error.message}`));

    const navStarted = Date.now();
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'title', null, { timeout: 15_000 });
    await page.bringToFront();
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'intro', null, { timeout: 15_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    const wallTimeToPlayingMs = Date.now() - navStarted;
    await page.waitForTimeout(1800);

    await page.evaluate(() => window.__EVERWORLD__.resetPerf(false));
    await page.waitForTimeout(3000);
    const perf = await page.evaluate(() => window.__EVERWORLD__.getPerf());
    const snapshot = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const breakdown = await page.evaluate(() => window.__EVERWORLD__.getRenderBreakdown?.() ?? null);
    await page.screenshot({ path: path.join(evidenceDir, `phase03d-probe-${label}-idle.png`), fullPage: false });

    result = {
      timestamp: new Date().toISOString(),
      label,
      headless: false,
      wallTimeToPlayingMs,
      sampleMs: 3000,
      perf,
      render: snapshot.render,
      breakdown,
      consoleErrors,
    };
    console.log(
      `probe ${label}: fps=${perf.fps} frame=${perf.frameMsAvg}ms cpu=${perf.cpuFrameMsAvg}ms render=${perf.renderMsAvg}ms calls=${perf.drawCalls} tris=${perf.triangles} heap=${perf.jsHeapMb}MB`,
    );
    if (breakdown?.totals) {
      const totals = breakdown.totals;
      console.log(
        `breakdown totals: meshes=${totals.meshes} visible=${totals.visibleMeshes} shadowCasters=${totals.shadowCasters} materials=${totals.materials} geometries=${totals.geometries}`,
      );
      const groups = (breakdown.groups ?? [])
        .slice()
        .sort((a, b) => b.meshes - a.meshes)
        .slice(0, 14)
        .map((group) => `${group.name}=${group.meshes}/${group.visibleMeshes}v/${group.shadowCasters}s`)
        .join('  ');
      console.log(`top groups: ${groups}`);
    }
  } catch (error) {
    result = {
      timestamp: new Date().toISOString(),
      label,
      passed: false,
      fatal: error instanceof Error ? `${error.stack ?? error.message}` : String(error),
      consoleErrors,
    };
    console.error('PROBE FAILED:', error);
    if (serverLog.trim()) console.error(serverLog.trim());
    process.exitCode = 1;
  } finally {
    if (browser) {
      try {
        await browser.close();
      } catch {
        // ignore
      }
    }
    server.kill();
  }

  await mkdir(evidenceDir, { recursive: true });
  await writeFile(path.join(evidenceDir, `phase03d-probe-${label}.json`), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
}

await main();