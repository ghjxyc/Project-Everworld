/* global window */
/**
 * Phase 07-D headed (GUI) 1080p performance benchmark.
 * Measures high / standard / low quality tiers (low/standard are software-limit
 * profiles, NOT real low-end hardware), wet combat, NPC gathering, asset switch,
 * first-screen loading profile, bundle stats and draw-call breakdown.
 * No 300 s long-run here: see scripts/memory-phase07d.mjs (CDP heap snapshots + 300 s).
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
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
const VIEWPORT = { width: 1920, height: 1080 };

function collectBundleStats() {
  const assetsDir = path.join(root, 'dist', 'assets');
  const files = readdirSync(assetsDir).filter((n) => /\.(js|css)$/.test(n)).map((name) => {
    const full = path.join(assetsDir, name);
    const raw = readFileSync(full);
    const gzip = gzipSync(raw, { level: 9 });
    return { file: `dist/assets/${name}`, bytes: statSync(full).size, kb: Number((raw.length / 1000).toFixed(2)), gzipBytes: gzip.length, gzipKb: Number((gzip.length / 1000).toFixed(2)), kind: name.endsWith('.js') ? 'js' : 'css' };
  }).sort((a, b) => b.bytes - a.bytes);
  const jsFiles = files.filter((f) => f.kind === 'js');
  return {
    totalJsKb: Number((jsFiles.reduce((s, f) => s + f.bytes, 0) / 1000).toFixed(2)),
    totalJsGzipKb: Number((jsFiles.reduce((s, f) => s + f.gzipBytes, 0) / 1000).toFixed(2)),
    jsChunks: jsFiles.length,
    files: files.slice(0, 14),
  };
}

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

async function main() {
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const startedAt = new Date().toISOString();
  const consoleErrors = [];
  const pageErrors = [];
  const executablePath = browserCandidates.find((c) => existsSync(c));
  let browser = null;
  let result;
  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    browser = await chromium.launch({
      headless: false,
      executablePath,
      args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--window-position=0,0'],
    });
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    const navStarted = Date.now();
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    const apiReadyMs = Date.now() - navStarted;
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'title', null, { timeout: 15_000 });
    const titleReadyMs = Date.now() - navStarted;
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(evidenceDir, 'phase07d-perf-title.png') });
    await page.bringToFront();
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'intro', null, { timeout: 15_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    const wallTimeToPlayingMs = Date.now() - navStarted;
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState?.();
      return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback';
    }, null, { timeout: 30_000 });
    await page.waitForTimeout(1200);

    const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const perf = () => page.evaluate(() => window.__EVERWORLD__.getPerf());
    const shot = (name) => page.screenshot({ path: path.join(evidenceDir, name) });
    const phases = {};

    async function measurePhase(name, durationMs, action) {
      await page.evaluate(() => window.__EVERWORLD__.resetPerf(false));
      const phaseStarted = Date.now();
      if (action) await action(durationMs);
      const elapsed = Date.now() - phaseStarted;
      if (elapsed < durationMs) await page.waitForTimeout(durationMs - elapsed);
      const summary = await perf();
      const snapshot = await snap();
      phases[name] = {
        requestedDurationMs: durationMs,
        measuredDurationMs: Date.now() - phaseStarted,
        summary,
        quality: snapshot.quality,
        cameraOcclusion: snapshot.cameraOcclusion,
        render: { calls: snapshot.render.calls, triangles: snapshot.render.triangles, geometries: snapshot.render.geometries, textures: snapshot.render.textures, gpu: snapshot.render.gpu, webglVersion: snapshot.render.webglVersion },
        combat: { phase: snapshot.combat.phase, playerHp: snapshot.combat.playerHp, aliveEnemies: snapshot.combat.enemies.filter((e) => e.alive).length },
        npcs: snapshot.npcs.map((n) => ({ id: n.id, moving: n.moving, activity: n.activity })),
      };
      console.log(`${name}: fps=${summary.fps} p50=${summary.frameMsP50} p95=${summary.frameMsP95} p99=${summary.frameMsP99} over16.67=${summary.framesOver16_67} (${(summary.framesOver16_67Ratio * 100).toFixed(2)}%) calls=${summary.drawCalls} tris=${summary.triangles} heap=${summary.jsHeapMb}MB render=${summary.renderMsAvg}ms`);
      return summary;
    }

    const stageWetlandFight = () => page.evaluate(() => {
      const api = window.__EVERWORLD__;
      api.resetEnemies();
      api.teleportNearEnemy('mire-2');
      api.setPlayerHp(240);
    });
    const combatAction = async (durationMs) => {
      await stageWetlandFight();
      const start = Date.now();
      let i = 0;
      while (Date.now() - start < durationMs - 500) {
        if (i > 0 && i % 16 === 0) await stageWetlandFight();
        await page.keyboard.press(i % 14 === 13 ? 'KeyK' : 'KeyJ');
        if (i % 21 === 20) await page.keyboard.press('KeyF');
        const cur = await snap();
        if (cur.combat.phase === 'dead') { await page.waitForTimeout(500); await stageWetlandFight(); }
        i += 1;
        await page.waitForTimeout(90);
      }
    };

    // Idle overview (camp, default high tier).
    await measurePhase('idleHigh', 5000, null);
    await shot('phase07d-perf-idle-high.png');

    // High tier wetland combat.
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));
    await measurePhase('wetlandCombatHigh', 7000, combatAction);
    const highBreakdown = await page.evaluate(() => window.__EVERWORLD__.getRenderBreakdown());
    await shot('phase07d-perf-wetland-combat-high.png');

    // Standard tier wetland combat. Runtime profile switches can trigger one-off
    // Three.js shadow/composer shader recompilation stalls; wait them out and
    // measure steady-state separately (switch stall is reported in notes).
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('standard'));
    await page.waitForTimeout(2600);
    await measurePhase('wetlandCombatStandard', 7000, combatAction);
    await shot('phase07d-perf-wetland-combat-standard.png');

    // Low tier wetland combat (software profile).
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('low'));
    await page.waitForTimeout(2800);
    await measurePhase('wetlandCombatLow', 7000, combatAction);
    const lowBreakdown = await page.evaluate(() => window.__EVERWORLD__.getRenderBreakdown());
    await shot('phase07d-perf-wetland-combat-low.png');

    // Restore high; NPC gathering with Keeper + Artisan daytime.
    await page.evaluate(() => { window.__EVERWORLD__.setQualityProfile('high'); window.__EVERWORLD__.setWorldTime(1, 10 * 60); window.__EVERWORLD__.resetEnemies(); window.__EVERWORLD__.teleport(0, 34, 0); });
    await page.waitForTimeout(900);
    await measurePhase('npcGatheringHigh', 5000, async () => {
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(1300);
      await page.keyboard.up('KeyW');
      await page.waitForTimeout(200);
      await shot('phase07d-perf-npc-gathering.png');
    });

    // Asset switch QA path (KI-38 timing).
    await measurePhase('assetSwitch', 2500, async () => {
      await page.evaluate(() => { const api = window.__EVERWORLD__; api.setWorldTime(1, 10 * 60); api.teleport(0, 30, 0); api.setCharacterAssetMode('procedural'); });
      await page.waitForTimeout(500);
      await page.evaluate(() => window.__EVERWORLD__.setCharacterAssetMode('auto'));
      await page.waitForTimeout(600);
    });

    const finalSnap = await snap();
    const bootProfile = await page.evaluate(() => window.__EVERWORLD__.getBootProfile());
    const assetState = await page.evaluate(() => window.__EVERWORLD__.getAssetState());
    const assetPipelineStats = await page.evaluate(() => window.__EVERWORLD__.getAssetPipelineStats());
    const rendererMemory = await page.evaluate(() => window.__EVERWORLD__.getRendererMemory());
    const budget = { drawCalls: 933, triangles: 878000, margin10Triangles: 790200 };
    const combatHigh = phases.wetlandCombatHigh.summary;
    result = {
      phase: '07-D',
      timestamp: new Date().toISOString(),
      startedAt,
      passed: combatHigh.drawCalls <= budget.drawCalls && combatHigh.triangles <= budget.triangles,
      headless: false,
      benchmarkKind: 'headed-gui-playwright-controlled',
      browser: browser.version(),
      executablePath,
      viewport: VIEWPORT,
      deviceScaleFactor: 1,
      userAgent: await page.evaluate(() => navigator.userAgent),
      gpu: finalSnap.render.gpu,
      webglVersion: finalSnap.render.webglVersion,
      firstScreen: { apiReadyMs, titleReadyMs, wallTimeToPlayingMs, sceneLoadMs: finalSnap.perf.sceneLoadMs, bootProfile },
      budget,
      budgetPassed: {
        wetlandCombatHigh: combatHigh.drawCalls <= budget.drawCalls && combatHigh.triangles <= budget.triangles,
        margin10: combatHigh.triangles <= budget.margin10Triangles,
      },
      bundle: collectBundleStats(),
      phases,
      renderBreakdown: { high: highBreakdown, low: lowBreakdown },
      assetState,
      assetPipelineStats,
      rendererMemory,
      consoleErrors,
      pageErrors,
      notes: [
        'Headed Edge window on this single local Windows desktop; results are NOT generalized to other devices.',
        'standard/low tiers are software-limit quality profiles (pixelRatioScale, cameraFar, shadows, bloom, fog density) — NOT real low-end hardware testing.',
        'vegetationScale and lodBias are recorded in the quality profile/snapshot but are not yet consumed by vegetation/LOD subsystems in this phase (not verified as visual density change).',
        'GPU frame time / VRAM unavailable on this device: null.',
        'Runtime quality-profile switches can cause one-off shader/render-target recompilation stalls (observed in an earlier run without settle waits); each tier phase here starts after a 2.6-2.8 s settle wait and measures steady state only. Setting a tier before play begins is the recommended real flow; runtime-switch hitch is a known follow-up.',
        'Low-tier visual check via phase07d-perf-wetland-combat-low.png and phase07d-quality-low.png; human visual acceptance is still pending.',
        '300 s long-run memory evidence is separate in phase07d-longrun.json (headless 1280x720, CDP).',
      ],
    };
  } catch (error) {
    result = { phase: '07-D', timestamp: new Date().toISOString(), passed: false, headless: false, fatal: error instanceof Error ? `${error.stack ?? error.message}` : String(error), consoleErrors, pageErrors };
    console.error('PHASE07D PERF FAILED:', error);
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
  await mkdir(evidenceDir, { recursive: true });
  await writeFile(path.join(evidenceDir, 'phase07d-perf.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  if (!result.passed) process.exitCode = 1;
  console.log(JSON.stringify({ passed: result.passed, fatal: result.fatal ?? null, firstScreen: result.firstScreen, phases: Object.fromEntries(Object.entries(result.phases ?? {}).map(([k, v]) => [k, { calls: v.summary.drawCalls, tris: v.summary.triangles, fps: v.summary.fps, p50: v.summary.frameMsP50, p95: v.summary.frameMsP95, p99: v.summary.frameMsP99, over16: v.summary.framesOver16_67, heap: v.summary.jsHeapMb, pixelRatio: v.quality?.pixelRatio }])) }, null, 2));
}
await main();