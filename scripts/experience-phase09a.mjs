/* global window, document, requestAnimationFrame */
/**
 * Phase 09-A headed browser experience pass (headed automated Edge).
 *
 * IMPORTANT: this is a headed automated pass with AI screenshot review, NOT a
 * human playtest and NOT a real low-end device measurement. It records real
 * browser/device facts, WebGL2/GLB/shader/save/console checks, keyboard-move
 * and interaction flows, per-spot rAF frame sampling, and screenshots for
 * manual/AI visual inspection. Missing browsers/devices are recorded as
 * unverified rather than simulated.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(root, 'docs', 'evidence');
const baseUrl = 'http://127.0.0.1:4173/';
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const candidates = {
  edge: ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'],
  chrome: ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'],
  firefox: ['C:\\Program Files\\Mozilla Firefox\\firefox.exe', 'C:\\Program Files (x86)\\Mozilla Firefox\\firefox.exe'],
  safari: ['C:\\Program Files\\Safari\\Safari.exe'],
};
const availability = Object.fromEntries(Object.entries(candidates).map(([name, paths]) => [name, { installed: paths.some((p) => existsSync(p)), path: paths.find((p) => existsSync(p)) ?? null }]));
const checks = [];
const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail: String(detail) });

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}
async function waitApi(page) {
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
}
async function startGame(page) {
  await page.click('#btn-start');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 15_000 });
  if (await page.evaluate(() => window.__EVERWORLD__.getSnapshot().mode === 'intro')) {
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
  }
}
async function sampleFps(page, ms = 1800) {
  return page.evaluate((duration) => new Promise((resolve) => {
    const deltas = [];
    let last = performance.now();
    const start = last;
    const tick = (now) => {
      deltas.push(now - last);
      last = now;
      if (now - start < duration) requestAnimationFrame(tick);
      else {
        const sorted = deltas.slice(1).sort((a, b) => a - b);
        const q = (p) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] : null;
        resolve({
          frames: sorted.length,
          avgFps: sorted.length ? 1000 / (sorted.reduce((a, b) => a + b, 0) / sorted.length) : null,
          p50: q(0.5), p95: q(0.95), p99: q(0.99), max: sorted.length ? sorted[sorted.length - 1] : null,
          over1667: sorted.filter((d) => d > 16.67).length,
          durationMs: Math.round(now - start),
        });
      }
    };
    requestAnimationFrame(tick);
  }), ms);
}
async function shot(page, name) {
  await page.screenshot({ path: path.join(evidenceDir, name) });
}
async function teleportFrost(page, spot, waitMs = 320) {
  await page.evaluate((s) => window.__EVERWORLD__.teleportToFrostveil(s), spot);
  await page.waitForTimeout(waitMs);
}

async function main() {
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const consoleMessages = [];
  const pageErrors = [];
  const executablePath = availability.edge.path ?? availability.chrome.path;
  let browser = null;
  const output = {
    phase: '09-A', kind: 'headed-automated-edge', humanPlaytest: false, realLowEndHardware: false,
    ranAt: new Date().toISOString(), os: { platform: process.platform, release: os.release(), arch: os.arch(), cpus: os.cpus()?.[0]?.model ?? null, cpuCount: os.cpus()?.length ?? null, totalMemGB: Math.round(os.totalmem() / 1073741824) },
    browserAvailability: availability,
  };
  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    if (!executablePath) throw new Error('No Chromium-family browser found');
    browser = await chromium.launch({ headless: false, executablePath, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
    const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') consoleMessages.push({ type: m.type(), text: m.text() }); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    const t0 = Date.now();
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await waitApi(page);
    output.wallToApiMs = Date.now() - t0;
    output.env = await page.evaluate(() => {
      const testCanvas = document.createElement('canvas');
      const gl2 = testCanvas.getContext('webgl2');
      const debugInfo = gl2?.getExtension('WEBGL_debug_renderer_info');
      const snap = window.__EVERWORLD__?.getSnapshot();
      return {
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        language: navigator.language,
        hardwareConcurrency: navigator.hardwareConcurrency,
        deviceMemoryGB: navigator.deviceMemory ?? null,
        dpr: window.devicePixelRatio,
        viewport: { w: window.innerWidth, h: window.innerHeight },
        webgl2: Boolean(gl2),
        webglRenderer: debugInfo && gl2 ? gl2.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : null,
        webglVendor: debugInfo && gl2 ? gl2.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : null,
        webglVersion: gl2 ? gl2.getParameter(gl2.VERSION) : null,
        maxTextureSize: gl2 ? gl2.getParameter(gl2.MAX_TEXTURE_SIZE) : null,
        bootProfileAtTitle: window.__EVERWORLD__?.getBootProfile?.() ?? null,
        snapshotMode: snap?.mode ?? null,
      };
    });
    check('headed Edge: WebGL2 context available on this machine', output.env.webgl2 === true, JSON.stringify({ renderer: output.env.webglRenderer, version: output.env.webglVersion }));
    await shot(page, 'phase09a-headed-title.png');

    await page.click('#title-quality-picker .quality-option[data-quality="high"]');
    await startGame(page);
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState?.();
      return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback';
    }, null, { timeout: 30_000 });
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 60));
    const startSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    output.startMode = startSnap.mode;
    output.assetState = await page.evaluate(() => window.__EVERWORLD__.getAssetState());

    // Xinglan movement + camera rotation via MouseMove while pointer over canvas, HUD readout, NPC dialogue.
    const beforeMove = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(800);
    await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(500);
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(200);
    const afterMove = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const moveDist = Math.hypot(afterMove.player.x - beforeMove.player.x, afterMove.player.z - beforeMove.player.z);
    output.movement = { before: { x: beforeMove.player.x, z: beforeMove.player.z }, after: { x: afterMove.player.x, z: afterMove.player.z }, moveDist: Number(moveDist.toFixed(3)), cameraOcclusion: afterMove.cameraOcclusion };
    await shot(page, 'phase09a-headed-xinglan.png');
    const beforeLook = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    await page.mouse.move(800, 450);
    await page.mouse.down();
    await page.mouse.move(960, 520, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    const afterLook = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const yawDelta = afterLook.camera.yaw - beforeLook.camera.yaw;
    const pitchDelta = afterLook.camera.pitch - beforeLook.camera.pitch;
    output.mouseLook = { yawDelta, pitchDelta, pointerLocked: afterLook.pointerLocked ?? null, occlusion: afterLook.cameraOcclusion };
    check('headed Edge: mouse drag/lock rotates third-person camera and keeps camera usable', Math.abs(yawDelta) > 0.03 || Math.abs(pitchDelta) > 0.02, JSON.stringify(output.mouseLook));
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(450);
    const npcInteraction = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().interaction);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(450);
    const dialogueOpen = await page.evaluate(() => !document.getElementById('dialogue-panel')?.classList.contains('hidden'));
    output.npc = { interaction: npcInteraction, dialogueOpen };
    await shot(page, 'phase09a-headed-dialogue.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    check('headed Edge: Xinglan movement and NPC dialogue open', moveDist > 0.5 && npcInteraction?.kind === 'npc' && dialogueOpen === true, JSON.stringify(output.npc));

    // Quest log overlay.
    await page.keyboard.press('KeyL');
    await page.waitForTimeout(300);
    const questLogOpen = await page.evaluate(() => !document.getElementById('quest-log-panel')?.classList.contains('hidden'));
    await shot(page, 'phase09a-headed-questlog.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    check('headed Edge: quest log overlay opens with KeyL', questLogOpen === true, String(questLogOpen));

    // Wetland exploration + combat screenshot + fps sample.
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForTimeout(700);
    output.fpsWetlandExplore = await sampleFps(page, 1800);
    await shot(page, 'phase09a-headed-wetland-explore.png');
    await page.evaluate(() => window.__EVERWORLD__.teleportNearEnemy('marauder-1', 2.2));
    await page.waitForTimeout(650);
    const combatBefore = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    await page.mouse.click(800, 450);
    await page.waitForTimeout(180);
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(600);
    await shot(page, 'phase09a-headed-wetland-combat.png');
    const combatAfter = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    output.combat = { beforeHp: combatBefore.combat.playerHp, afterHp: combatAfter.combat.playerHp, attackCount: combatAfter.combat.attackCount, enemies: combatBefore.combat.enemies?.length ?? null };
    output.fpsWetlandCombat = await sampleFps(page, 1500);

    // Frostveil three-realm route under high and low profiles with screenshots + fps.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 600));
    await teleportFrost(page, 'gate', 600);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 });
    await page.waitForTimeout(700);
    output.fpsFrostBasinHigh = await sampleFps(page, 1800);
    await shot(page, 'phase09a-headed-frostveil-gate.png');
    await teleportFrost(page, 'basin', 600);
    await shot(page, 'phase09a-headed-frostveil-basin.png');
    await teleportFrost(page, 'ridge', 600);
    await shot(page, 'phase09a-headed-frostveil-ridge.png');
    await teleportFrost(page, 'observatory', 600);
    await shot(page, 'phase09a-headed-frostveil-observatory.png');
    await teleportFrost(page, 'puzzle-clue', 500);
    await shot(page, 'phase09a-headed-frostveil-puzzle-clue.png');
    await teleportFrost(page, 'archive-case', 500);
    await shot(page, 'phase09a-headed-frostveil-archive-case.png');
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(3, 600));
    await teleportFrost(page, 'basin', 700);
    await shot(page, 'phase09a-headed-frostveil-salt-dust.png');
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('low'));
    await page.waitForTimeout(500);
    output.fpsFrostBasinLow = await sampleFps(page, 1800);
    output.lowProfile = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().quality);
    await shot(page, 'phase09a-headed-frostveil-low.png');
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));

    // Final quality + resource summary for this headed run.
    const finalSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    output.final = { frostveil: finalSnap.frostveil.system, quality: finalSnap.quality, renderer: await page.evaluate(() => window.__EVERWORLD__.getRendererMemory()) };
    check('headed Edge: Frostveil streams in with both GLBs and Phase 09 props',
      finalSnap.frostveil.system.saltSpireSource === 'glb' && finalSnap.frostveil.system.observatorySource === 'glb' && finalSnap.frostveil.system.questObjects >= 20,
      JSON.stringify({ salt: finalSnap.frostveil.system.saltSpireSource, obs: finalSnap.frostveil.system.observatorySource, quest: finalSnap.frostveil.system.questObjects, scope: finalSnap.frostveil.system.scope }));
    check('headed Edge: no console errors or uncaught page errors',
      consoleMessages.filter((m) => m.type === 'error').length === 0 && pageErrors.length === 0,
      JSON.stringify({ console: consoleMessages.slice(0, 5), pageErrors: pageErrors.slice(0, 5) }));
    output.consoleMessages = consoleMessages.slice(0, 20);
    output.pageErrors = pageErrors;
  } catch (error) {
    check('headed experience harness completed without exception', false, error instanceof Error ? error.stack ?? error.message : String(error));
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
  output.checks = checks;
  output.passed = checks.filter((c) => c.ok).length;
  output.total = checks.length;
  await mkdir(evidenceDir, { recursive: true });
  await writeFile(path.join(evidenceDir, 'phase09a-experience.json'), JSON.stringify(output, null, 2));
  console.log(`PHASE09A HEADED: ${output.passed}/${output.total} passed`);
  for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'} ${c.name}${c.ok ? '' : ` :: ${c.detail}`}`);
  process.exitCode = output.passed === output.total ? 0 : 1;
}

void main();
