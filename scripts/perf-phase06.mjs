/* global window */
/**
 * Headed (GUI) Edge performance benchmark for Phase 06 (v0.9.0).
 *
 * Usage: node scripts/perf-phase06.mjs <label>   (e.g. after)
 * Writes docs/evidence/phase06-perf-<label>.json and screenshots
 * docs/evidence/phase06-perf-<label>-*.png.
 *
 * Launches a real visible Edge window (headless: false) with GPU enabled.
 * All frame statistics come from requestAnimationFrame and renderer.info in
 * that GUI session. Headless runs are never used as performance evidence.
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
const label = (process.argv[2] ?? 'run').replace(/[^a-z0-9_-]/gi, '');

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

function collectBundleStats() {
  const assetsDir = path.join(root, 'dist', 'assets');
  const files = readdirSync(assetsDir)
    .filter((name) => /\.(js|css)$/.test(name))
    .map((name) => {
      const full = path.join(assetsDir, name);
      const raw = readFileSync(full);
      const gzip = gzipSync(raw, { level: 9 });
      return {
        file: `dist/assets/${name}`,
        bytes: statSync(full).size,
        kb: Number((raw.length / 1000).toFixed(2)),
        gzipBytes: gzip.length,
        gzipKb: Number((gzip.length / 1000).toFixed(2)),
        kind: name.endsWith('.js') ? 'js' : 'css',
      };
    })
    .sort((a, b) => b.bytes - a.bytes);
  const jsFiles = files.filter((entry) => entry.kind === 'js');
  return {
    totalJsKb: Number((jsFiles.reduce((sum, entry) => sum + entry.bytes, 0) / 1000).toFixed(2)),
    totalJsGzipKb: Number((jsFiles.reduce((sum, entry) => sum + entry.gzipBytes, 0) / 1000).toFixed(2)),
    jsChunks: jsFiles.length,
    files,
  };
}

const VIEWPORT = { width: 1920, height: 1080 };
const DEVICE_SCALE = 1;
const LONG_RUN_MS = 185_000;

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
  const bundle = collectBundleStats();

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
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: DEVICE_SCALE });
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
    let idleBreakdown = null;
    let wetlandBreakdown = null;

    async function measurePhase(name, durationMs, action) {
      await page.evaluate(() => window.__EVERWORLD__.resetPerf(false));
      const phaseStarted = Date.now();
      if (action) await action(durationMs);
      const elapsed = Date.now() - phaseStarted;
      if (elapsed < durationMs) await page.waitForTimeout(durationMs - elapsed);
      const summary = await perf();
      const snapshot = await snap();
      const impliedFps = summary.frameMsAvg > 0 ? Number((1000 / summary.frameMsAvg).toFixed(1)) : 0;
      phases[name] = {
        requestedDurationMs: durationMs,
        measuredDurationMs: Date.now() - phaseStarted,
        summary,
        fpsConsistency: {
          fpsReported: summary.fps,
          impliedFpsFromAvgFrameMs: impliedFps,
          ratio: impliedFps > 0 ? Number((summary.fps / impliedFps).toFixed(3)) : null,
          definition:
            'fps = frameCount / accumulated rAF interval seconds; frameMsAvg = mean(min(rawIntervalMs, 1000)). The two agree within rounding unless a frame exceeded 1000 ms.',
        },
        snapshot: {
          mode: snapshot.mode,
          render: {
            calls: snapshot.render.calls,
            triangles: snapshot.render.triangles,
            geometries: snapshot.render.geometries,
            textures: snapshot.render.textures,
          },
          attributes: snapshot.attributes,
          proficiency: snapshot.proficiency
            ? {
                exploration: snapshot.proficiency.exploration.level,
                combat: snapshot.proficiency.combat.level,
                life: snapshot.proficiency.life.level,
              }
            : null,
          combat: {
            playerHp: snapshot.combat.playerHp,
            playerMaxHp: snapshot.combat.playerMaxHp,
            aliveEnemies: snapshot.combat.enemies.filter((enemy) => enemy.alive).length,
            projectiles: snapshot.combat.projectiles,
          },
          inventory: { usedSlots: snapshot.inventory.usedSlots, open: snapshot.inventory.open },
          worldTime: snapshot.worldTime,
          environment: snapshot.environment,
          overlayTop: snapshot.overlayTop,
        },
      };
      console.log(
        `${name}: fps=${summary.fps} frame=${summary.frameMsAvg}ms p50=${summary.frameMsP50}ms p95=${summary.frameMsP95}ms p99=${summary.frameMsP99}ms over16.67=${(summary.framesOver16_67Ratio * 100).toFixed(1)}% cpu=${summary.cpuFrameMsAvg}ms render=${summary.renderMsAvg}ms calls=${summary.drawCalls} tris=${summary.triangles} heap=${summary.jsHeapMb}MB samples=${summary.sampleCount}`,
      );
      return summary;
    }

    // 1) Idle overview at the waystation in default dusk lighting.
    await measurePhase('idleOverview', 5000, null);
    idleBreakdown = await page.evaluate(() => window.__EVERWORLD__.getRenderBreakdown?.() ?? null);
    await shot(`phase06-perf-${label}-idle.png`);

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
    await shot(`phase06-perf-${label}-explore.png`);

    // 2b) Wetland stage: boardwalk, ferry, shallow pool, camp and lost tower with real movement.
    await measurePhase('wetlandTraversal', 9000, async () => {
      const api = (fn, ...args) => page.evaluate(fn, ...args);
      await api(() => window.__EVERWORLD__.teleport(12.2, 91, -2.066));
      await page.waitForTimeout(250);
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(1700);
      await page.keyboard.up('KeyW');
      await page.waitForTimeout(150);
      await api(() => window.__EVERWORLD__.teleport(-22, 84.5, 0.75));
      await page.waitForTimeout(250);
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(1000);
      await page.keyboard.up('KeyW');
      await page.waitForTimeout(150);
      await shot(`phase06-perf-${label}-wetland.png`);
      await api(() => window.__EVERWORLD__.teleport(2, 88.6, Math.PI));
      await page.waitForTimeout(250);
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(1400);
      await page.keyboard.up('KeyW');
      await page.waitForTimeout(150);
      await api(() => window.__EVERWORLD__.teleport(-10, 100, Math.PI));
      await page.waitForTimeout(250);
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(1100);
      await page.keyboard.up('KeyW');
      await page.waitForTimeout(150);
      await api(() => window.__EVERWORLD__.teleport(34, 104.2, Math.PI));
      await page.waitForTimeout(250);
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(1500);
      await page.keyboard.up('KeyW');
      await page.waitForTimeout(150);
    });
    wetlandBreakdown = await page.evaluate(() => window.__EVERWORLD__.getRenderBreakdown?.() ?? null);
    await shot(`phase06-perf-${label}-wetland-tower.png`);

    // 3) Combat at the camp.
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
      await shot(`phase06-perf-${label}-combat.png`);
    });

    // 3b) Phase 04-B wetland combat: mire marauders + ranged sentinel at the wetland camp.
    await measurePhase('wetlandCombat', 7000, async () => {
      const stageWetlandFight = () => page.evaluate(() => {
        const api = window.__EVERWORLD__;
        api.resetEnemies();
        api.teleportNearEnemy('mire-2');
        api.setPlayerHp(240);
      });
      await stageWetlandFight();
      const start = Date.now();
      let i = 0;
      while (Date.now() - start < 6300) {
        if (i > 0 && i % 16 === 0) await stageWetlandFight();
        await page.keyboard.press(i % 14 === 13 ? 'KeyK' : 'KeyJ');
        if (i % 21 === 20) await page.keyboard.press('KeyF');
        const current = await snap();
        if (current.combat.phase === 'dead') {
          await page.waitForTimeout(650);
          await stageWetlandFight();
        }
        i += 1;
        await page.waitForTimeout(90);
      }
      await shot(`phase06-perf-${label}-wetland-combat.png`);
    });

    // 3c) Phase 04-B workbench enhancement overlay and +1 enhance via real UI.
    await measurePhase('workbenchEnhance', 4500, async () => {
      await page.evaluate(() => {
        const api = window.__EVERWORLD__;
        api.grantItem('gale-blade', 1);
        api.grantItem('star-ore', 6);
        api.grantItem('sunken-sand', 6);
        api.grantItem('lamp-oil', 2);
        api.teleportToStation('workbench');
      });
      await page.waitForTimeout(300);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === true, null, { timeout: 3000 });
      await page.waitForTimeout(200);
      await page.click('#station-tab-enhance');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationTab === 'enhance', null, { timeout: 3000 });
      await page.waitForTimeout(220);
      await page.locator('.enhance-btn[data-item-id="gale-blade"]').click();
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().state.equipmentUpgrades['type:gale-blade'] === 1, null, { timeout: 4000 }).catch(() => {});
      await page.waitForTimeout(250);
      await shot(`phase06-perf-${label}-workbench-enhance.png`);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(220);
    });

    // 4) Life simulation loop: gather, craft, inventory overlay, rest.
    await measurePhase('lifeSimulation', 10_000, async () => {
      await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-1'));
      await page.waitForTimeout(300);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.gathering === 'herb-1', null, { timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(1500);
      await page.evaluate(() => {
        const api = window.__EVERWORLD__;
        api.grantItem('starlight-grass', 2);
        api.grantItem('star-ore', 2);
        api.teleportToStation('workbench');
      });
      await page.waitForTimeout(300);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === true, null, { timeout: 2000 });
      await page.waitForTimeout(350);
      await page.locator('.recipe-craft-btn[data-recipe-id="recipe-healing-potion"]').click();
      await page.waitForTimeout(260);
      await shot(`phase06-perf-${label}-life.png`);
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

    // 5) Day/night cycle: dusk -> night -> dawn -> day at 10x clock.
    await measurePhase('dayNightCycle', 9000, async () => {
      const stops = [18 * 60 + 40, 22 * 60, 4 * 60 + 50, 9 * 60 + 30];
      for (const minute of stops) {
        await page.evaluate((m) => window.__EVERWORLD__.setWorldTime(1, m), minute);
        await page.waitForTimeout(1700);
      }
      await shot(`phase06-perf-${label}-daynight.png`);
    });

    // 5b) Phase 06 NPC gathering: all three NPCs active in Star Post during daytime.
    await measurePhase('npcGathering', 5_000, async () => {
      await page.evaluate(() => {
        const api = window.__EVERWORLD__;
        api.setWorldTime(1, 10 * 60);
        api.teleport(0, 34, 0);
      });
      await page.waitForTimeout(700);
      await shot(`phase06-perf-${label}-npc-gathering.png`);
      // Walk slowly across the square while all NPCs are within their LOD range.
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(1300);
      await page.keyboard.up('KeyW');
      await page.waitForTimeout(150);
    });

    // 5c) Phase 06 asset switch: procedural fallback <-> external GLB reattach.
    await measurePhase('assetSwitch', 2_500, async () => {
      await page.evaluate(() => {
        const api = window.__EVERWORLD__;
        api.setWorldTime(1, 10 * 60);
        api.teleport(0, 30, 0);
        api.setCharacterAssetMode('procedural');
      });
      await page.waitForTimeout(500);
      await page.evaluate(() => window.__EVERWORLD__.setCharacterAssetMode('auto'));
      await page.waitForTimeout(600);
      await shot(`phase06-perf-${label}-asset-switch.png`);
    });

    // 6) NPC, dialogue and journal overlays at night.
    await measurePhase('npcDialogue', 8_000, async () => {
      await page.evaluate(() => {
        const api = window.__EVERWORLD__;
        api.setWorldTime(1, 21 * 60);
        api.teleportToNpc('keeper');
      });
      await page.waitForTimeout(650);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().dialogue.open === true, null, { timeout: 2500 });
      await page.waitForTimeout(500);
      await shot(`phase06-perf-${label}-dialogue.png`);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().dialogue.open === false, null, { timeout: 2000 });
      await page.waitForTimeout(300);
      await page.keyboard.press('KeyL');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.questLogOpen === true, null, { timeout: 2000 });
      await page.waitForTimeout(600);
      await page.keyboard.press('KeyL');
      await page.waitForTimeout(300);
      for (const [x, z] of [[0, 30], [40, 4], [-41, -18]]) {
        await page.evaluate(([tx, tz]) => window.__EVERWORLD__.teleport(tx, tz, 0), [x, z]);
        await page.waitForTimeout(220);
        await page.keyboard.down('KeyW');
        await page.waitForTimeout(520);
        await page.keyboard.up('KeyW');
        await page.waitForTimeout(180);
      }
    });

    // 6b) Phase 04-C lore reading panel (new overlay UI, no new real-time lights).
    await measurePhase('lorePanel', 5_000, async () => {
      await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
      await page.waitForTimeout(450);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().lore.open === true, null, { timeout: 3000 });
      await page.waitForTimeout(900);
      await shot(`phase06-perf-${label}-lore.png`);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().lore.open === false, null, { timeout: 3000 });
      await page.waitForTimeout(300);
    });

    // 7) Long run >= 180s in wetland combat: day/night, movement, real attacks, UI open/close.
    const longRunTimeline = [];
    const resetLongRunFight = () =>
      page.evaluate(() => {
        const api = window.__EVERWORLD__;
        api.resetEnemies();
        api.teleportNearEnemy('mire-2');
        api.setPlayerHp(120);
      });
    await page.evaluate(() => {
      const api = window.__EVERWORLD__;
      api.setWorldTime(1, 16 * 60 + 20);
      api.setTimeScale(10);
      api.resetEnemies();
      api.teleportNearEnemy('mire-2');
      api.setPlayerHp(120);
    });
    await measurePhase('longRun', LONG_RUN_MS, async (durationMs) => {
      const start = Date.now();
      let sampleAt = 0;
      let i = 0;
      let uiToggled = false;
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
            cpuFrameMsAvg: p.cpuFrameMsAvg,
            drawCalls: p.drawCalls,
            triangles: p.triangles,
            worldMinute: Math.round(s.worldTime.minuteOfDay),
            worldDay: s.worldTime.day,
            phase: s.worldTime.phase,
            combatPhase: s.combat.phase,
            playerHp: s.combat.playerHp,
            wetlandAlive: s.combat.enemies.filter((enemy) => enemy.alive && String(enemy.group).startsWith('wetland')).length,
            npcsMoving: s.npcs.filter((npc) => npc.moving).length,
          });
        }
        // Mid-run jump: restart from pre-dawn so the long window covers dusk -> night -> dawn -> day repeatedly.
        if (!uiToggled && elapsed >= 31_000) {
          uiToggled = true;
          await page.keyboard.up('KeyW').catch(() => {});
          await page.keyboard.up('KeyS').catch(() => {});
          await page.keyboard.up('ShiftLeft').catch(() => {});
          await page.evaluate(() => {
            const api = window.__EVERWORLD__;
            api.setWorldTime(2, 4 * 60 + 40);
            api.teleportNearEnemy('mire-2');
            api.setPlayerHp(120);
          });
          await page.keyboard.press('KeyB');
          await page.waitForTimeout(700);
          await page.keyboard.press('KeyB');
          await page.waitForTimeout(250);
          await page.keyboard.press('KeyL');
          await page.waitForTimeout(600);
          await page.keyboard.press('KeyL');
          await page.waitForTimeout(200);
        }
        // Keep the wetland fight alive for the whole run (real input still drives every attack).
        if (i > 0 && i % 70 === 0) await resetLongRunFight();
        if (i % 12 === 11) {
          const s = await snap();
          if (s.combat.phase === 'dead') {
            await resetLongRunFight();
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
    await page.evaluate(() => window.__EVERWORLD__.setTimeScale(0.8));
    await page.waitForTimeout(400);
    await page.keyboard.press('F3');
    await page.waitForTimeout(650);
    await shot(`phase06-perf-${label}-panel.png`);
    await page.keyboard.press('F3');
    await page.waitForTimeout(150);
    const finalSnap = await snap();
    const assetState = await page.evaluate(() => window.__EVERWORLD__.getAssetState?.() ?? null);
    const assetPipelineStats = await page.evaluate(() => window.__EVERWORLD__.getAssetPipelineStats?.() ?? null);
    const bootProfile = await page.evaluate(() => window.__EVERWORLD__.getBootProfile?.() ?? null);
    const heapValues = longRunTimeline.map((entry) => entry.heapMb).filter((value) => typeof value === 'number');
    const heapFirstHalf = heapValues.slice(0, Math.floor(heapValues.length / 2));
    const heapSecondHalf = heapValues.slice(Math.floor(heapValues.length / 2));
    const mean = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);
    const r2 = (value) => (value === null || value === undefined ? null : Number(value.toFixed(2)));
    const windowMean = (fromSec, toSec) => {
      const values = longRunTimeline
        .filter((entry) => typeof entry.heapMb === 'number' && entry.atSeconds >= fromSec && entry.atSeconds <= toSec)
        .map((entry) => entry.heapMb);
      return r2(mean(values));
    };
    const nearestSample = (seconds) => {
      let best = null;
      for (const entry of longRunTimeline) {
        if (typeof entry.heapMb !== 'number') continue;
        if (best === null || Math.abs(entry.atSeconds - seconds) < Math.abs(best.atSeconds - seconds)) best = entry;
      }
      return best;
    };
    const longRunStages = [0, 30, 60, 90, 120, 150, 180].map((seconds) => {
      const entry = nearestSample(seconds);
      return entry
        ? {
            targetSeconds: seconds,
            atSeconds: entry.atSeconds,
            heapMb: entry.heapMb,
            fps: entry.fps,
            drawCalls: entry.drawCalls,
            triangles: entry.triangles,
            combatPhase: entry.combatPhase,
            wetlandAlive: entry.wetlandAlive,
            worldDay: entry.worldDay,
            worldPhase: entry.phase,
          }
        : { targetSeconds: seconds, heapMb: null };
    });
    const lastTimelineEntry = longRunTimeline.filter((entry) => typeof entry.heapMb === 'number').at(-1) ?? null;
    if (lastTimelineEntry) longRunStages.push({ targetSeconds: 'last', ...lastTimelineEntry });
    // Observed GC-like downward steps in the 2s sampled heap series (no direct GC event API is exposed by the page).
    const gcDips = [];
    for (let index = 1; index < longRunTimeline.length; index += 1) {
      const previous = longRunTimeline[index - 1];
      const current = longRunTimeline[index];
      if (typeof previous.heapMb !== 'number' || typeof current.heapMb !== 'number') continue;
      const dropMb = Number((previous.heapMb - current.heapMb).toFixed(2));
      if (dropMb >= 0.25) {
        gcDips.push({ atSeconds: current.atSeconds, fromMb: previous.heapMb, toMb: current.heapMb, dropMb });
      }
    }
    const gcDipTotalDropMb = r2(gcDips.reduce((sum, dip) => sum + dip.dropMb, 0));
    const gcLargestDropMb = gcDips.length ? Math.max(...gcDips.map((dip) => dip.dropMb)) : 0;
    const MARGIN_10_LIMIT = 790200;
    const withinBudget = (phase) =>
      (phase?.summary?.drawCalls ?? Number.POSITIVE_INFINITY) <= 933 &&
      (phase?.summary?.triangles ?? Number.POSITIVE_INFINITY) <= 878000;
    const within10Margin = (phase) =>
      (phase?.summary?.drawCalls ?? Number.POSITIVE_INFINITY) <= 933 &&
      (phase?.summary?.triangles ?? Number.POSITIVE_INFINITY) <= MARGIN_10_LIMIT;
    const idleWithinBudget = withinBudget(phases.idleOverview);
    const wetlandWithinBudget = withinBudget(phases.wetlandTraversal);
    const wetlandCombatWithinBudget = withinBudget(phases.wetlandCombat);
    const npcGatheringWithinBudget = withinBudget(phases.npcGathering);
    const longRunWithinBudget = withinBudget(phases.longRun);
    const budgetPassed = idleWithinBudget && wetlandWithinBudget && wetlandCombatWithinBudget && npcGatheringWithinBudget && longRunWithinBudget;
    const margin10Target = {
      limitTriangles: MARGIN_10_LIMIT,
      basis: '10% headroom against the Phase 04 upper limit of 878,000 triangles (878,000 * 0.9 = 790,200); budget numbers are NOT modified.',
      wetlandCombat: {
        triangles: phases.wetlandCombat?.summary?.triangles ?? null,
        drawCalls: phases.wetlandCombat?.summary?.drawCalls ?? null,
        headroomTriangles: phases.wetlandCombat?.summary ? 878000 - phases.wetlandCombat.summary.triangles : null,
        passed: within10Margin(phases.wetlandCombat),
      },
      longRun: {
        triangles: phases.longRun?.summary?.triangles ?? null,
        drawCalls: phases.longRun?.summary?.drawCalls ?? null,
        headroomTriangles: phases.longRun?.summary ? 878000 - phases.longRun.summary.triangles : null,
        passed: within10Margin(phases.longRun),
      },
      idleOverview: {
        triangles: phases.idleOverview?.summary?.triangles ?? null,
        passed: within10Margin(phases.idleOverview),
      },
      npcGathering: {
        triangles: phases.npcGathering?.summary?.triangles ?? null,
        passed: within10Margin(phases.npcGathering),
      },
    };
    const longRunHeapSummary = {
      samples: heapValues.length,
      initialMb: heapValues.length ? heapValues[0] : null,
      finalMb: heapValues.length ? heapValues[heapValues.length - 1] : null,
      firstHalfMeanMb: r2(mean(heapFirstHalf)),
      secondHalfMeanMb: r2(mean(heapSecondHalf)),
      deltaMeanMb: heapFirstHalf.length && heapSecondHalf.length ? r2(mean(heapSecondHalf) - mean(heapFirstHalf)) : null,
      stageWindowMeans: {
        first30sMb: windowMean(0, 30),
        seconds30to90Mb: windowMean(30, 90),
        seconds90to150Mb: windowMean(90, 150),
        last30sMb: windowMean(150, 190),
      },
      last30sMinusInitialMb: heapValues.length ? r2(mean(heapValues.slice(-15)) - heapValues[0]) : null,
      minMb: heapValues.length ? Math.min(...heapValues) : null,
      maxMb: heapValues.length ? Math.max(...heapValues) : null,
      gcDips: {
        thresholdMb: 0.25,
        count: gcDips.length,
        totalDropMb: gcDipTotalDropMb,
        largestDropMb: gcLargestDropMb,
        events: gcDips,
      },
      longCombatLast30sMeanMb: r2(mean(heapValues.slice(-15))),
      longRunStages,
      note:
        'jsHeapMb = performance.memory.usedJSHeapSize sampled every 2s. Drops >=0.25MB between samples are reported as observed GC-like dips; the page exposes no direct GC event hook.',
    };

    result = {
      timestamp: new Date().toISOString(),
      startedAt,
      label,
      passed: budgetPassed,
      budgetPassed,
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
      assetState,
      assetPipelineStats,
      bootProfile,
      margin10Target,
      bundle,
      monitorNotes: [
        'fps = frameCount / elapsedSeconds where elapsedSeconds sums rAF intervals (performance.now between frames) over the measurement window.',
        'frameMsAvg / frameMsP95 come from real rAF frame intervals (each clamped to <=1000 ms) in the headed window.',
        'Definition check: 1000 / frameMsAvg should approximately equal fps; per-phase fpsConsistency records both.',
        'cpuFrameMs = JS work inside the rAF callback (gameplay + world + UI updates + composer.render call).',
        'renderMs = wall time of composer.render(dt) call.',
        'gpuFrameMs uses EXT_disjoint_timer_query_webgl2 when available; otherwise null (not estimated).',
        'gpuMemoryMb is always null: WebGL cannot reliably report VRAM usage.',
        'jsHeapMb uses Chromium performance.memory (non-standard); longRunTimeline samples it every 2s across a >=185s wetland-combat run; stage samples and observed downward steps (GC-like dips) are summarised in longRunHeapSummary.',
        'Phase 06 performance gates: 1080p idle, wetland traversal, wetland combat, NPC gathering and long run all require Draw Calls <= 933 and Triangles <= 878000; the 10% triangle headroom target (<= 790200) is reported separately in margin10Target and never enforced by editing budget numbers.',
        'Phase 06 adds P50/P99/max frame time and framesOver16_67 / framesOver33_33 ratios to every phase summary (60 FPS = 16.67 ms).',
        'QA helpers (teleport/grantItem/setWorldTime/setTimeScale) are used only for staging; UI/combat actions use real keyboard/mouse input.',
        'Sampling is a headed Edge window driven by Playwright on this one local Windows desktop; results are not generalized to all devices.',
      ],
      gpuTimerSupported: finalSnap.perf.gpuTimerSupported,
      gpuFrameMs: finalSnap.perf.gpuFrameMs,
      gpuMemoryMb: finalSnap.perf.gpuMemoryMb,
      phases,
      idleRenderBreakdown: idleBreakdown,
      wetlandRenderBreakdown: wetlandBreakdown,
      outlineBudgets: {
        phase04cBaseline: {
          idleOverview: { drawCalls: 836, triangles: 673486 },
          wetlandTraversal: { drawCalls: 282, triangles: 299134 },
          wetlandCombat: { drawCalls: 776, triangles: 737892 },
          note: 'Phase 04-C final headed 1080p measurement (docs/evidence/phase04c-perf-after.json).',
        },
        phase04aObservedBaseline: {
          idleOverview: { drawCalls: 833, triangles: 870598 },
          wetlandTraversal: { drawCalls: 216, triangles: 338266 },
          note: 'Phase 04-A final headed 1080p measurement (docs/evidence/phase04a-perf-after.json).',
        },
        phase04UpperLimits: {
          drawCalls: 933,
          triangles: 878000,
        },
        observedIdleOverview: {
          drawCalls: phases.idleOverview?.summary?.drawCalls ?? null,
          triangles: phases.idleOverview?.summary?.triangles ?? null,
        },
        observedWetlandTraversal: {
          drawCalls: phases.wetlandTraversal?.summary?.drawCalls ?? null,
          triangles: phases.wetlandTraversal?.summary?.triangles ?? null,
        },
        observedWetlandCombat: {
          drawCalls: phases.wetlandCombat?.summary?.drawCalls ?? null,
          triangles: phases.wetlandCombat?.summary?.triangles ?? null,
        },
        observedOldCampCombat: {
          drawCalls: phases.combat?.summary?.drawCalls ?? null,
          triangles: phases.combat?.summary?.triangles ?? null,
        },
        idleWithinBudget,
        wetlandWithinBudget,
        wetlandCombatWithinBudget,
        npcGatheringWithinBudget,
        longRunWithinBudget,
        allRequiredBudgetsPassed: budgetPassed,
      },
      longRunTimeline,
      longRunHeapSummary,
      consoleErrors,
      evidence: [
        `docs/evidence/phase06-perf-${label}-idle.png`,
        `docs/evidence/phase06-perf-${label}-explore.png`,
        `docs/evidence/phase06-perf-${label}-wetland.png`,
        `docs/evidence/phase06-perf-${label}-wetland-tower.png`,
        `docs/evidence/phase06-perf-${label}-combat.png`,
        `docs/evidence/phase06-perf-${label}-wetland-combat.png`,
        `docs/evidence/phase06-perf-${label}-workbench-enhance.png`,
        `docs/evidence/phase06-perf-${label}-life.png`,
        `docs/evidence/phase06-perf-${label}-daynight.png`,
        `docs/evidence/phase06-perf-${label}-npc-gathering.png`,
        `docs/evidence/phase06-perf-${label}-asset-switch.png`,
        `docs/evidence/phase06-perf-${label}-dialogue.png`,
        `docs/evidence/phase06-perf-${label}-panel.png`,
      ],
    };
  } catch (error) {
    const failure = error instanceof Error ? `${error.stack ?? error.message}` : String(error);
    console.error('PERF SAMPLE FAILED:', error);
    if (serverLog.trim()) console.error(serverLog.trim());
    result = {
      timestamp: new Date().toISOString(),
      startedAt,
      label,
      passed: false,
      headless: false,
      fatal: failure,
      consoleErrors,
      bundle,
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
  await writeFile(path.join(evidenceDir, `phase06-perf-${label}.json`), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  if (!result.passed) process.exitCode = 1;
}

await main();

