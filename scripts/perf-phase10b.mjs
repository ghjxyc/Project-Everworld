/* global window, performance, requestAnimationFrame */
/**
 * Phase 10-B wetland first-entry frame-time comparison (headed Edge, 1920x1080, DPR1, high).
 * Each run is a fresh browser context: load page -> start new game -> wait for all
 * post-first-frame GLB loads + 2.5s settle -> teleport to Xinglan gate -> sample 1.2s
 * -> teleport to wetland ferry lore anchor -> sample 3s rAF frame deltas.
 * Output: docs/evidence/phase10b-wetland-entry.json (label from argv, default 'run').
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const label = process.argv[2] || 'run';
const runs = Number(process.argv[3] || 3);
const evidenceDir = path.join(root, 'docs', 'evidence');
const baseUrl = 'http://127.0.0.1:4173/';
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const edge = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => existsSync(p));
if (!edge) throw new Error('Edge not installed');

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

async function runOnce(browser, index) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  if (label.startsWith('before')) await context.addInitScript(() => { window.__EVERWORLD_NO_WARMUP__ = true; });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
  await page.click('#title-quality-picker .quality-option[data-quality="high"]');
  await page.click('#btn-start');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 15_000 });
  if (await page.evaluate(() => window.__EVERWORLD__.getSnapshot().mode === 'intro')) {
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
  }
  await page.waitForFunction(() => {
    const s = window.__EVERWORLD__.getAssetState?.();
    return s?.environment?.status && s.environment.status !== 'loading' && s.environment.status !== 'idle'
      && ['loaded', 'fallback'].includes(s?.npcs?.artisan?.status);
  }, null, { timeout: 30_000 });
  const warmupAtReady = await page.evaluate(() => {
    const api = window.__EVERWORLD__;
    return typeof api.getEnvironmentWarmup === 'function' ? api.getEnvironmentWarmup() : null;
  });
  if (warmupAtReady && warmupAtReady.status === 'running') {
    await page.waitForFunction(() => window.__EVERWORLD__.getEnvironmentWarmup?.().status !== 'running', null, { timeout: 15_000 }).catch(() => {});
  }
  await page.waitForTimeout(2500);
  await page.evaluate(() => { window.__EVERWORLD__.teleportToGate(); });
  await page.waitForTimeout(1200);
  // Install frame recorder right before the wetland entry.
  await page.evaluate(() => {
    window.__phase10b = { deltas: [], last: performance.now(), active: true };
    const tick = (now) => {
      const rec = window.__phase10b;
      if (!rec) return;
      rec.deltas.push(now - rec.last);
      rec.last = now;
      if (rec.active) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => { window.__phase10b.entryAt = performance.now(); window.__EVERWORLD__.teleportToLore('lore-ferry-stone'); });
  await page.waitForTimeout(3200);
  const result = await page.evaluate(() => {
    window.__phase10b.active = false;
    const rec = window.__phase10b;
    const deltas = rec.deltas.slice(1);
    const sorted = [...deltas].sort((a, b) => a - b);
    const q = (p) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] : null;
    const snap = window.__EVERWORLD__.getSnapshot();
    return {
      frames: sorted.length,
      avgFps: sorted.length ? Number((1000 / (sorted.reduce((a, b) => a + b, 0) / sorted.length)).toFixed(2)) : null,
      p50: q(0.5), p95: q(0.95), p99: q(0.99), max: sorted.length ? sorted[sorted.length - 1] : null,
      firstFrameAfterTeleport: deltas[0] ?? null,
      framesOver16_67: sorted.filter((d) => d > 16.67).length,
      framesOver50: sorted.filter((d) => d > 50).length,
      framesOver75: sorted.filter((d) => d > 75).length,
      topFrames: [...sorted].reverse().slice(0, 8).map((v) => Number(v.toFixed(2))),
      warmup: typeof window.__EVERWORLD__.getEnvironmentWarmup === 'function' ? window.__EVERWORLD__.getEnvironmentWarmup() : null,
      quality: snap.quality,
      wetlandVisited: snap.state?.wetland?.visited ?? null,
      env: window.__EVERWORLD__.getAssetState().environment,
      slowFrames: window.__SLOW_FRAMES__ ?? [],
    };
  });
  await context.close();
  return { index, errors, ...result };
}

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let browser = null;
  const output = { phase: '10-B', label, kind: 'headed-edge-1920x1080-dpr1-high', ranAt: new Date().toISOString(), note: 'Scripted teleport into wetland after GLB assets settle; measures rAF frame deltas. Not a human playtest.', runs: [] };
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: false, executablePath: edge, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
    for (let i = 0; i < runs; i += 1) output.runs.push(await runOnce(browser, i + 1));
  } catch (error) {
    output.error = error instanceof Error ? error.stack ?? error.message : String(error);
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
  const valid = output.runs.filter((r) => r.frames);
  const med = (key) => {
    const vals = valid.map((r) => r[key]).filter((v) => typeof v === 'number').sort((a, b) => a - b);
    return vals.length ? (vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2) : null;
  };
  output.median = { firstFrameAfterTeleport: med('firstFrameAfterTeleport'), max: med('max'), p95: med('p95'), p99: med('p99'), avgFps: med('avgFps'), framesOver50: med('framesOver50'), framesOver75: med('framesOver75') };
  const file = path.join(evidenceDir, `phase10b-wetland-entry-${label}.json`);
  await writeFile(file, JSON.stringify(output, null, 2));
  console.log(`PHASE10B WETLAND ${label}: runs=${valid.length} median=`, JSON.stringify(output.median));
  for (const r of output.runs) console.log(` run${r.index}: first=${Number(r.firstFrameAfterTeleport).toFixed(2)} max=${Number(r.max).toFixed(2)} p95=${Number(r.p95).toFixed(2)} over50=${r.framesOver50} over75=${r.framesOver75} top=${JSON.stringify(r.topFrames)} warmup=${JSON.stringify(r.warmup)}`);
  if (output.error) console.log('ERROR', output.error);
  process.exitCode = output.error || valid.length !== runs ? 1 : 0;
}

void main();