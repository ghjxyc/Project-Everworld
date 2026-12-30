/* global window, document */
/**
 * Phase 10-D KI-44 cold-start baseline evidence (same harness as Phase 09-B).
 *
 * Headed Edge 1920x1080 DPR1, 3 independent cold runs (fresh browser process
 * each). Records Navigation/Resource Timing (JS download), boot stage marks
 * (init/terrain/nature/structures/sky/characters/enemies/NPCs/systems/save/
 * title/prefetch) and firstFrameMs. Automated baseline only — not a human
 * playtest and not low-end hardware.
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
const RUNS = Number(process.env.EVERWORLD_BOOT_RUNS || 3);

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

async function coldRun(executablePath, index) {
  const consoleErrors = [];
  const pageErrors = [];
  const browser = await chromium.launch({
    headless: false,
    executablePath,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--window-position=0,0'],
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    const wallStart = Date.now();
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    const domContentLoadedWallMs = Date.now() - wallStart;
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    const apiReadyWallMs = Date.now() - wallStart;
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'title', null, { timeout: 15_000 });
    const titleReadyWallMs = Date.now() - wallStart;
    // Wait until the first rendered frame after title has been marked.
    await page.waitForFunction(() => {
      const p = window.__EVERWORLD__?.getBootProfile();
      return p && typeof p.firstFrameMs === 'number' && p.firstFrameMs > 0;
    }, null, { timeout: 20_000 });
    await page.waitForTimeout(400);
    const result = await page.evaluate(() => {
      const api = window.__EVERWORLD__;
      const profile = api.getBootProfile();
      const perf = performance;
      const nav = perf.getEntriesByType('navigation')[0];
      const resources = perf.getEntriesByType('resource').map((r) => ({
        name: String(r.name).split('/').pop(),
        initiatorType: r.initiatorType,
        durationMs: Math.round(r.duration * 10) / 10,
        transferSize: r.transferSize,
        encodedBodySize: r.encodedBodySize,
      }));
      const canvas = document.getElementById('game-canvas');
      const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl');
      let renderer = null;
      let vendor = null;
      if (gl) {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        vendor = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
      }
      return {
        profile,
        navigation: nav ? {
          responseEndMs: Math.round(nav.responseEnd * 10) / 10,
          domInteractiveMs: Math.round(nav.domInteractive * 10) / 10,
          domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd * 10) / 10,
          loadEventEndMs: Math.round(nav.loadEventEnd * 10) / 10,
          transferSize: nav.transferSize,
          encodedBodySize: nav.encodedBodySize,
        } : null,
        resources,
        env: {
          userAgent: navigator.userAgent,
          hardwareConcurrency: navigator.hardwareConcurrency,
          deviceMemoryGB: navigator.deviceMemory,
          dpr: window.devicePixelRatio,
          viewport: { w: window.innerWidth, h: window.innerHeight },
          webglRenderer: renderer,
          webglVendor: vendor,
          webgl2: Boolean(canvas?.getContext('webgl2')),
        },
        quality: api.getSnapshot().quality?.profile ?? null,
      };
    });
    return {
      run: index + 1,
      domContentLoadedWallMs,
      apiReadyWallMs,
      titleReadyWallMs,
      ...result,
      consoleErrors,
      pageErrors,
    };
  } finally {
    await browser.close().catch(() => {});
  }
}

function median(values) {
  const arr = values.filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
  if (!arr.length) return null;
  const mid = Math.floor(arr.length / 2);
  return arr.length % 2 ? arr[mid] : Math.round(((arr[mid - 1] + arr[mid]) / 2) * 10) / 10;
}

async function main() {
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const executablePath = browserCandidates.find((candidate) => existsSync(candidate));
  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    const runs = [];
    for (let i = 0; i < RUNS; i += 1) {
      const run = await coldRun(executablePath, i);
      runs.push(run);
      console.log('run', run.run, JSON.stringify({
        titleShownMs: run.profile.titleShownMs,
        firstFrameMs: run.profile.firstFrameMs,
        firstRenderMs: run.profile.firstRenderMs,
        worldCreateMs: run.profile.worldCreateMs,
        environmentMs: run.profile.environmentMs,
        systemsInitMs: run.profile.systemsInitMs,
        navDCL: run.navigation?.domContentLoadedMs,
        wallApi: run.apiReadyWallMs,
        wallTitle: run.titleReadyWallMs,
      }));
    }
    const stageNames = [...new Set(runs.flatMap((r) => r.profile.stages.map((s) => s.name)))];
    const stageMedians = stageNames.map((name) => {
      const marks = runs.map((r) => r.profile.stages.find((s) => s.name === name));
      return {
        name,
        atMsMedian: median(marks.map((m) => m?.atMs ?? null)),
        deltaMsMedian: median(marks.map((m) => m?.deltaMs ?? null)),
      };
    });
    const evidence = {
      phase: '10-D',
      kind: 'KI-44 cold-load baseline (headed automated Edge 1920x1080 DPR1, fresh browser profile per run; cacheState: cold; not human playtest; not low-end hardware)',
      ranAt: new Date().toISOString(),
      runs: runs.length,
      runsData: runs,
      medians: {
        apiReadyWallMs: median(runs.map((r) => r.apiReadyWallMs)),
        titleReadyWallMs: median(runs.map((r) => r.titleReadyWallMs)),
        titleShownMs: median(runs.map((r) => r.profile.titleShownMs)),
        firstFrameMs: median(runs.map((r) => r.profile.firstFrameMs)),
        firstRenderMs: median(runs.map((r) => r.profile.firstRenderMs)),
        uiInitMs: median(runs.map((r) => r.profile.uiInitMs)),
        rendererInitMs: median(runs.map((r) => r.profile.rendererInitMs)),
        worldCreateMs: median(runs.map((r) => r.profile.worldCreateMs)),
        environmentMs: median(runs.map((r) => r.profile.environmentMs)),
        systemsInitMs: median(runs.map((r) => r.profile.systemsInitMs)),
        saveLoadMs: median(runs.map((r) => r.profile.saveLoadMs)),
        sceneLoadMs: median(runs.map((r) => r.profile.sceneLoadMs)),
        domContentLoadedMs: median(runs.map((r) => r.navigation?.domContentLoadedMs ?? null)),
        responseEndMs: median(runs.map((r) => r.navigation?.responseEndMs ?? null)),
        stages: stageMedians,
      },
    };
    const outPath = path.join(evidenceDir, 'phase10d-boot.json');
    await writeFile(outPath, JSON.stringify(evidence, null, 2));
    console.log('WROTE', outPath);
    console.log(JSON.stringify(evidence.medians, null, 2));
  } finally {
    server.kill();
  }
}

main().catch((err) => { console.error(err); process.exitCode = 1; });