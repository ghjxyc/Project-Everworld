/* global window */
/**
 * Headed (GUI) Edge performance sampler for Phase 03-C (World Simulation).
 *
 * This script launches a real visible Edge window (headless: false) on the local
 * desktop with GPU acceleration enabled. All frame statistics come from
 * requestAnimationFrame and real renderer submissions in that GUI session.
 * Headless browser runs are only used for functional checks and never as a
 * real-machine performance claim.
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
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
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
      // Preview server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Preview server did not become ready within ${timeoutMs}ms.`);
}

const VIEWPORT = { width: 1920, height: 1080 };
const DEVICE_SCALE = 1;

async function main() {
  let serverLog = '';
  const server = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  server.stdout.on('data', (chunk) => {
    serverLog += chunk.toString();
  });
  server.stderr.on('data', (chunk) => {
    serverLog += chunk.toString();
  });

  let browser = null;
  const startedAt = new Date().toISOString();
  const consoleErrors = [];
  let result;
  let wallTimeToPlayingMs;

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
    const browserVersion = browser.version();
    const context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: DEVICE_SCALE,
    });
    const page = await context.newPage();
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => consoleErrors.push(`PAGEERROR: ${error.message}`));

    const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const perf = () => page.evaluate(() => window.__EVERWORLD__.getPerf());
    const shot = async (name) => {
      await page.screenshot({ path: path.join(evidenceDir, name), fullPage: false });
    };

    const navStarted = Date.now();
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'title', null, { timeout: 15_000 });
    await page.bringToFront();
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'intro', null, { timeout: 15_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__?.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    wallTimeToPlayingMs = Date.now() - navStarted;
    await page.waitForTimeout(1800);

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
        snapshot: {
          mode: snapshot.mode,
          player: snapshot.player,
          render: {
            calls: snapshot.render.calls,
            triangles: snapshot.render.triangles,
            geometries: snapshot.render.geometries,
            textures: snapshot.render.textures,
          },
          combat: {
            playerHp: snapshot.combat.playerHp,
            playerMaxHp: snapshot.combat.playerMaxHp,
            phase: snapshot.combat.phase,
            aliveEnemies: snapshot.combat.enemies.filter((enemy) => enemy.alive).length,
            projectiles: snapshot.combat.projectiles,
          },
          attributes: snapshot.attributes,
          inventory: { usedSlots: snapshot.inventory.usedSlots, capacity: snapshot.inventory.capacity, open: snapshot.inventory.open },
          life: snapshot.life,
          worldTime: snapshot.worldTime,
          environment: snapshot.environment,
          npcs: snapshot.npcs,
          quests: {
            ember: snapshot.quests.ember,
            highland: snapshot.quests.highland,
            night: snapshot.quests.night,
          },
          overlayTop: snapshot.overlayTop,
          ui: snapshot.ui,
        },
      };
      console.log(
        `${name}: fps=${summary.fps} frame=${summary.frameMsAvg}ms p95=${summary.frameMsP95}ms cpu=${summary.cpuFrameMsAvg}ms render=${summary.renderMsAvg}ms calls=${summary.drawCalls} tris=${summary.triangles} heap=${summary.jsHeapMb}MB`,
      );
      return summary;
    }

    // 1) Idle overview at the waystation in default dusk lighting.
    await measurePhase('idleOverview', 5000, null);

    // 2) Exploration: sprint and walk with real keyboard input.
    await measurePhase('exploration', 6000, async () => {
      await page.keyboard.down('ShiftLeft');
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(2300);
      await page.keyboard.up('KeyW');
      await page.keyboard.up('ShiftLeft');
      await page.waitForTimeout(250);
      await page.keyboard.down('KeyS');
      await page.waitForTimeout(1900);
      await page.keyboard.up('KeyS');
    });
    await shot('phase03c-headed-explore.png');

    // 3) Active combat at the camp: light attacks, heavy, dodge, enemy AI + projectiles.
    await measurePhase('combat', 7000, async () => {
      await page.evaluate(() => {
        const api = window.__EVERWORLD__;
        api.resetEnemies();
        api.teleportNearEnemy('marauder-1');
        api.setPlayerHp(120);
      });
      const start = Date.now();
      let i = 0;
      while (Date.now() - start < 6300) {
        await page.keyboard.press(i % 16 === 15 ? 'KeyK' : 'KeyJ');
        if (i % 23 === 22) await page.keyboard.press('KeyF');
        const current = await snap();
        if (current.combat.phase === 'dead') {
          await page.waitForTimeout(700);
          await page.evaluate(() => {
            const api = window.__EVERWORLD__;
            api.resetEnemies();
            api.teleportNearEnemy('marauder-1');
            api.setPlayerHp(120);
          });
        }
        i += 1;
        await page.waitForTimeout(95);
      }
      await shot('phase03c-headed-combat.png');
    });

    // 4) Life simulation loop: gather node, craft potion, inventory overlay, rest point.
    await measurePhase('lifeSimulation', 12_000, async () => {
      await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-1'));
      await page.waitForTimeout(300);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.gathering === 'herb-1', null, { timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(1500);
      await page.evaluate(() => {
        window.__EVERWORLD__.teleportToStation('workbench');
        window.__EVERWORLD__.grantItem('star-ore', 2);
      });
      await page.waitForTimeout(300);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === true, null, { timeout: 2000 });
      await page.waitForTimeout(350);
      await page.locator('.recipe-craft-btn[data-recipe-id="recipe-healing-potion"]').click();
      await page.waitForTimeout(260);
      await shot('phase03c-headed-life.png');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().life.crafts >= 1, null, { timeout: 2500 });
      await page.waitForTimeout(220);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(240);
      await page.keyboard.press('KeyB');
      await page.waitForTimeout(650);
      await page.keyboard.press('KeyB');
      await page.waitForTimeout(240);
      await page.evaluate(() => window.__EVERWORLD__.teleportToStation('rest'));
      await page.waitForTimeout(300);
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(1500);
    });

    // 5) World simulation: night lighting, NPC dialogue, journal overlay, patrol movement.
    await measurePhase('worldSimulation', 11_000, async () => {
      await page.evaluate(() => {
        const api = window.__EVERWORLD__;
        api.setWorldTime(1, 21 * 60);
        api.teleportToNpc('keeper');
      });
      await page.waitForTimeout(650);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().dialogue.open === true, null, { timeout: 2500 });
      await page.waitForTimeout(500);
      await shot('phase03c-headed-dialogue.png');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().dialogue.open === false, null, { timeout: 2000 });
      await page.waitForTimeout(300);
      await page.keyboard.press('KeyL');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.questLogOpen === true, null, { timeout: 2000 });
      await page.waitForTimeout(600);
      await shot('phase03c-headed-questlog.png');
      await page.keyboard.press('KeyL');
      await page.waitForTimeout(300);
      // Patrol route: walk with real keys at each night patrol site.
      for (const [x, z] of [[0, 30], [40, 4], [-41, -18]]) {
        await page.evaluate(([tx, tz]) => window.__EVERWORLD__.teleport(tx, tz, 0), [x, z]);
        await page.waitForTimeout(220);
        await page.keyboard.down('KeyW');
        await page.waitForTimeout(520);
        await page.keyboard.up('KeyW');
        await page.waitForTimeout(180);
      }
    });

    // 6) Long running stability: 30 seconds of mixed movement + combat + day/night cycle.
    //    World clock runs at 10x (the allowed maximum) from 04:30 to ~08:30 so lighting,
    //    NPC schedule transitions and night lamps all cross phases live during the run.
    const longRunTimeline = [];
    await page.evaluate(() => {
      const api = window.__EVERWORLD__;
      api.setWorldTime(1, 4 * 60 + 30);
      api.setTimeScale(10);
      api.resetEnemies();
      api.teleportNearEnemy('marauder-1');
      api.setPlayerHp(120);
    });
    await measurePhase('longRun', 30_000, async (durationMs) => {
      const start = Date.now();
      let sampleAt = 0;
      let i = 0;
      while (Date.now() - start < durationMs - 250) {
        const elapsed = Date.now() - start;
        if (elapsed - sampleAt >= 2000) {
          sampleAt = elapsed;
          const p = await perf();
          const s = await snap();
          longRunTimeline.push({
            atSeconds: Math.round(elapsed / 100) / 10,
            heapMb: p.jsHeapMb,
            fps: p.fps,
            frameMsAvg: p.frameMsAvg,
            frameMsP95: p.frameMsP95,
            drawCalls: p.drawCalls,
            triangles: p.triangles,
            worldMinute: Math.round(s.worldTime.minuteOfDay),
            phase: s.worldTime.phase,
            npcsMoving: s.npcs.filter((npc) => npc.moving).length,
          });
        }
        if (i % 12 === 11) {
          const s = await snap();
          if (s.combat.phase === 'dead') {
            await page.evaluate(() => {
              const api = window.__EVERWORLD__;
              api.resetEnemies();
              api.teleportNearEnemy('marauder-1');
              api.setPlayerHp(120);
            });
          }
        }
        if (i % 24 === 0) {
          await page.keyboard.down('ShiftLeft');
          await page.keyboard.down(i % 48 === 0 ? 'KeyW' : 'KeyS');
        }
        if (i % 24 === 11) {
          await page.keyboard.up('KeyW');
          await page.keyboard.up('KeyS');
          await page.keyboard.up('ShiftLeft');
        }
        if (i % 24 >= 12) {
          await page.keyboard.press(i % 9 === 0 ? 'KeyK' : 'KeyJ');
          if (i % 17 === 0) await page.keyboard.press('KeyF');
        }
        i += 1;
        await page.waitForTimeout(90);
      }
      await page.keyboard.up('KeyW').catch(() => {});
      await page.keyboard.up('KeyS').catch(() => {});
      await page.keyboard.up('ShiftLeft').catch(() => {});
    });
    await page.keyboard.press('F3');
    await page.waitForTimeout(650);
    await shot('phase03c-perf-1080p.png');
    await page.keyboard.press('F3');
    await page.waitForTimeout(150);
    const finalSnap = await snap();

    result = {
      timestamp: new Date().toISOString(),
      startedAt,
      passed: true,
      headless: false,
      benchmarkKind: 'headed-gui-playwright-controlled',
      url: baseUrl,
      browser: browserVersion,
      executablePath,
      viewport: VIEWPORT,
      deviceScaleFactor: DEVICE_SCALE,
      userAgent: await page.evaluate(() => navigator.userAgent),
      gpu: finalSnap.render.gpu,
      webglVersion: finalSnap.render.webglVersion,
      sceneLoadMs: finalSnap.perf.sceneLoadMs,
      wallTimeToPlayingMs,
      performanceTarget: '1080p 60 FPS',
      monitorNotes: [
        'fps = frameCount / elapsedSeconds over the rolling window (up to 600 frame samples).',
        'frameMsAvg / frameMsP95 come from real rAF frame intervals in the headed window.',
        'cpuFrameMs = JS work inside the rAF callback (gameplay + world + UI updates + composer.render call).',
        'renderMs = wall time of composer.render(dt) call.',
        'gpuFrameMs uses EXT_disjoint_timer_query_webgl2 when available; otherwise null (not estimated).',
        'gpuMemoryMb is always null: WebGL cannot reliably report VRAM usage.',
        'jsHeapMb uses Chromium performance.memory (non-standard); longRunTimeline samples heap at >=2s intervals.',
        'QA helpers (teleport/grantItem/setWorldTime/setTimeScale) are used only for staging; all UI actions and combat use real keyboard/mouse input.',
        'Sampling is a headed Edge window driven by Playwright scripts on the local Windows desktop; it is not a human free-play session.',
      ],
      gpuTimerSupported: finalSnap.perf.gpuTimerSupported,
      gpuFrameMs: finalSnap.perf.gpuFrameMs,
      gpuMemoryMb: finalSnap.perf.gpuMemoryMb,
      phases,
      longRunTimeline,
      consoleErrors,
      evidence: [
        'docs/evidence/phase03c-perf-1080p.png',
        'docs/evidence/phase03c-headed-explore.png',
        'docs/evidence/phase03c-headed-combat.png',
        'docs/evidence/phase03c-headed-life.png',
        'docs/evidence/phase03c-headed-dialogue.png',
        'docs/evidence/phase03c-headed-questlog.png',
      ],
    };
  } catch (error) {
    const failure = error instanceof Error ? `${error.stack ?? error.message}` : String(error);
    console.error('PERF SAMPLE FAILED:', error);
    if (serverLog.trim()) console.error(serverLog.trim());
    result = {
      timestamp: new Date().toISOString(),
      startedAt,
      passed: false,
      headless: false,
      fatal: failure,
      consoleErrors,
    };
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
  await writeFile(path.join(evidenceDir, 'phase03c-perf-headed.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  if (!result.passed) process.exitCode = 1;
}

await main();