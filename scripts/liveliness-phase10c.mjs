/* global window, requestAnimationFrame */
/**
 * Phase 10-C headed Edge liveliness capture + automated observations.
 * 1280x720, high quality unless noted, Windows Edge on RTX 5060 Laptop.
 * These are headed automated checks, NOT human playtest evidence.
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
const edge = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => existsSync(p));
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
async function shot(page, name) {
  await page.screenshot({ path: path.join(evidenceDir, name) });
}
async function sampleFps(page, ms = 1500) {
  return page.evaluate((duration) => new Promise((resolve) => {
    const times = [];
    let last = performance.now();
    const start = last;
    function tick(now) {
      times.push(now - last);
      last = now;
      if (now - start < duration) requestAnimationFrame(tick);
      else {
        const sorted = [...times].sort((a, b) => a - b);
        const avg = times.reduce((a, b) => a + b, 0) / Math.max(1, times.length);
        resolve({
          frames: times.length,
          avgFps: Math.round((1000 / avg) * 100) / 100,
          p95FrameMs: Math.round((sorted[Math.floor(sorted.length * 0.95)] ?? 0) * 10) / 10,
          maxFrameMs: Math.round((sorted[sorted.length - 1] ?? 0) * 10) / 10,
        });
      }
    }
    requestAnimationFrame(tick);
  }), ms);
}

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let browser = null;
  const errors = [];
  const output = {
    phase: '10-c',
    kind: 'headed-automated-edge',
    humanPlaytest: false,
    viewport: '1280x720',
    quality: 'high',
    startedAt: new Date().toISOString(),
  };
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: false, executablePath: edge, args: ['--disable-background-timer-throttling'] });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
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
      return s?.environment?.status && !['loading', 'idle'].includes(s.environment.status)
        && ['loaded', 'fallback'].includes(s?.npcs?.artisan?.status);
    }, null, { timeout: 30_000 });
    await page.waitForTimeout(1400);

    // Xinglan day: NPC daily-life poses + proximity greeting.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 12 * 60));
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForFunction(() => {
      const k = window.__EVERWORLD__.getLivelinessDebug().npcs.find((n) => n.id === 'keeper');
      return Boolean(k && k.nearPlayer && k.greetTimer > 0);
    }, null, { timeout: 4000 }).catch(() => {});
    const livKeeper = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    output.xinglanKeeper = livKeeper;
    await shot(page, 'phase10c-xinglan-npc-day.png');
    const keeper = livKeeper.npcs.find((n) => n.id === 'keeper');
    check('10-C headed: Xinglan keeper proactive greeting on approach', Boolean(keeper && keeper.nearPlayer && keeper.greetTimer > 0), JSON.stringify(keeper));

    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('artisan'));
    await page.waitForTimeout(700);
    const livArtisan = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    output.xinglanArtisan = livArtisan;
    await shot(page, 'phase10c-xinglan-artisan-day.png');
    const artisan = livArtisan.npcs.find((n) => n.id === 'artisan');
    check('10-C headed: Xinglan artisan has schedule activity and near-player state', Boolean(artisan && artisan.activity && artisan.nearPlayer), JSON.stringify(artisan));

    // Low-frequency ambient chat: wait out the 34 s initial timer while near both NPCs.
    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench'));
    await page.evaluate(() => window.__EVERWORLD__.debugClearToasts());
    await page.waitForFunction(() => window.__EVERWORLD__.getLivelinessDebug().ambientChat.count > 0, null, { timeout: 45_000 }).catch(() => {});
    const livChat = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    output.ambientChat = livChat.ambientChat;
    await shot(page, 'phase10c-xinglan-ambient-chat.png');
    check('10-C headed: low-frequency ambient chat fires in Xinglan', livChat.ambientChat.count > 0 && Boolean(livChat.ambientChat.last), JSON.stringify(livChat.ambientChat));
    output.xinglanPerf = await sampleFps(page, 1500);

    // Wetland day: reeds/ripples visible.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(2, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForTimeout(750);
    const livWetDay = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    output.wetlandDay = { preview: livWetDay.wetland, time: livWetDay.worldTime };
    await shot(page, 'phase10c-wetland-ecology-day.png');
    check('10-C headed: wetland daytime reeds/ripples active, fireflies dormant', livWetDay.region === 'wetland' && livWetDay.wetland.reedWind && livWetDay.wetland.ripplesVisible > 0 && !livWetDay.wetland.firefliesVisible, JSON.stringify(livWetDay.wetland));

    // Wetland night: fireflies + ripples.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(2, 22 * 60));
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForTimeout(750);
    const livWetNight = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    output.wetlandNight = { preview: livWetNight.wetland, time: livWetNight.worldTime };
    await shot(page, 'phase10c-wetland-fireflies-night.png');
    check('10-C headed: wetland night fireflies visible', livWetNight.wetland.firefliesVisible && livWetNight.wetland.ripplesVisible > 0, JSON.stringify(livWetNight.wetland));
    output.wetlandPerf = await sampleFps(page, 1500);

    // Low quality night wetland: reduced ecology counts.
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('low'));
    await page.waitForTimeout(700);
    const livWetLow = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    output.wetlandLow = { preview: livWetLow.wetland, time: livWetLow.worldTime };
    await shot(page, 'phase10c-wetland-low-night.png');
    check('10-C headed: low quality thins wetland ecology without changing time', livWetLow.wetland.ripplesVisible <= livWetNight.wetland.ripplesVisible && livWetLow.worldTime.day === 2, JSON.stringify(livWetLow.wetland));
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));

    // Frostveil cold-wind (day 1 10:00) and salt-dust (day 3 10:00): ridge wind.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('ridge'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 }).catch(() => {});
    await page.waitForTimeout(800);
    const livCold = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    output.frostveilColdWind = livCold;
    await shot(page, 'phase10c-frostveil-cold-wind-ridge.png');
    check('10-C headed: cold-wind drives ridge particles with live wind angle', livCold.frostveil.weatherKind === 'cold-wind' && livCold.frostveil.activeWind === 90 && livCold.frostveil.weatherParticlesVisible >= 1, JSON.stringify(livCold.frostveil));
    output.frostveilPerf = await sampleFps(page, 1500);

    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(3, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('ridge'));
    await page.waitForTimeout(800);
    const livDust = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    output.frostveilSaltDust = livDust;
    await shot(page, 'phase10c-frostveil-salt-dust-ridge.png');
    const timeBefore = livDust.worldTime;
    await page.waitForTimeout(1200);
    const livDust2 = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    check('10-C headed: salt-dust particles use turning wind and time stays consistent', livDust.frostveil.weatherKind === 'salt-dust' && livDust.frostveil.activeDust === 150 && Math.abs(livDust2.frostveil.windAngle - livDust.frostveil.windAngle) > 0.001 && livDust2.worldTime.day === timeBefore.day, JSON.stringify({ a: livDust.frostveil, b: livDust2.frostveil, timeBefore, after: livDust2.worldTime }));

    // Low quality frostveil.
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('low'));
    await page.waitForTimeout(700);
    const livDustLow = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    output.frostveilLow = livDustLow.frostveil;
    await shot(page, 'phase10c-frostveil-low-salt-dust.png');
    check('10-C headed: low quality thins salt-dust motes', livDustLow.frostveil.activeDust < 150 && livDustLow.frostveil.activeWind < 90, JSON.stringify(livDustLow.frostveil));
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));

    check('10-C headed: no page errors or console errors', errors.length === 0, JSON.stringify(errors.slice(0, 5)));
    output.errors = errors.slice(0, 10);
  } catch (error) {
    check('10-C headed harness completed without exception', false, error instanceof Error ? error.stack ?? error.message : String(error));
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
  output.finishedAt = new Date().toISOString();
  output.checks = checks;
  output.passed = checks.filter((c) => c.ok).length;
  output.total = checks.length;
  await writeFile(path.join(evidenceDir, 'phase10c-liveliness.json'), JSON.stringify(output, null, 2));
  console.log(`PHASE10C HEADED: ${output.passed}/${output.total} passed`);
  for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'} ${c.name}${c.ok ? '' : ` :: ${c.detail}`}`);
  process.exitCode = output.passed === output.total ? 0 : 1;
}
void main();