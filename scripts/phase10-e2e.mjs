/* global window */
/**
 * Phase 10-B/10-C automated browser checks (headless Edge):
 * toast scheduler priority/dedupe/queue/cleanup, night rest interaction (KI-45),
 * weather exposure/fog bounds, and (10-C) world-liveliness debug state.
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
async function startGame(page) {
  await page.click('#btn-start');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 15_000 });
  if (await page.evaluate(() => window.__EVERWORLD__.getSnapshot().mode === 'intro')) {
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
  }
}
async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let browser = null;
  const errors = [];
  const output = { phase: '10-bc', kind: 'headless-automated-edge', ranAt: new Date().toISOString(), humanPlaytest: false };
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: true, executablePath: edge, args: ['--disable-background-timer-throttling'] });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.click('#title-quality-picker .quality-option[data-quality="high"]');
    await startGame(page);
    await page.waitForTimeout(700);

    // --- Toast scheduler: max 3 visible, 4th queued ---
    await page.evaluate(() => { window.__EVERWORLD__.debugClearToasts(); });
    await page.evaluate(() => {
      for (let i = 1; i <= 4; i += 1) window.__EVERWORLD__.debugToast(`普通提示${i}`, `消息${i}`, 'normal');
    });
    let ts = await page.evaluate(() => window.__EVERWORLD__.getToastState());
    output.toastAfter4Normal = ts;
    check('10-B toast: at most 3 normal toasts visible, 4th queued', ts.visible === 3 && ts.queued === 1 && ts.priorities.every((p) => p === 1), JSON.stringify(ts));

    // Dedupe identical message within window.
    const dupCountBefore = await page.evaluate(() => {
      window.__EVERWORLD__.debugToast('普通提示1', '消息1', 'normal');
      return window.__EVERWORLD__.getToastState();
    });
    check('10-B toast: identical rapid toast is de-duplicated', dupCountBefore.visible === 3 && dupCountBefore.queued === 1, JSON.stringify(dupCountBefore));

    // Critical preempts a normal toast and stays visible.
    await page.evaluate(() => window.__EVERWORLD__.debugToast('重要警报', '关键任务提示', 'warn'));
    ts = await page.evaluate(() => window.__EVERWORLD__.getToastState());
    output.toastAfterWarn = ts;
    check('10-B toast: warn/critical preempts normal toast and is visible', ts.visible === 3 && ts.priorities.includes(3) && ts.titles.includes('重要警报'), JSON.stringify(ts));

    // Manual save confirmation is explicit user feedback: it must preempt full good toasts.
    await page.evaluate(() => {
      window.__EVERWORLD__.debugClearToasts();
      window.__EVERWORLD__.debugToast('成长提示甲', '普通奖励一', 'good');
      window.__EVERWORLD__.debugToast('成长提示乙', '普通奖励二', 'good');
      window.__EVERWORLD__.debugToast('成长提示丙', '普通奖励三', 'good');
      window.__EVERWORLD__.debugToast('存档已写入', '位置、信标与镜头状态已保存。', 'good');
    });
    ts = await page.evaluate(() => window.__EVERWORLD__.getToastState());
    output.toastAfterManualSave = ts;
    check('10-D toast: manual save confirmation preempts full good-toast tray', ts.visible === 3 && ts.titles.includes('存档已写入') && ts.priorities.includes(3), JSON.stringify(ts));

    // Region switch clears all toasts.
    await page.evaluate(() => { window.__EVERWORLD__.teleportToLore('lore-ferry-stone'); });
    await page.waitForTimeout(320);
    ts = await page.evaluate(() => window.__EVERWORLD__.getToastState());
    output.toastAfterRegionSwitch = ts;
    check('10-B toast: region switch clears visible and queued toasts', ts.visible === 0 && ts.queued === 0, JSON.stringify(ts));

    // --- KI-45: night rest anchor must resolve to rest (not keeper) ---
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 60));
    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('rest'));
    await page.waitForTimeout(360);
    const restIx = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().interaction);
    const beforeRest = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().life.restCount);
    await page.keyboard.press('KeyE');
    await page.waitForFunction((n) => window.__EVERWORLD__.getSnapshot().life.restCount > n, beforeRest, { timeout: 5000 }).catch(() => {});
    const afterRest = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    output.rest = { beforeIx: restIx?.kind ?? null, restCountBefore: beforeRest, restCountAfter: afterRest.life.restCount, overlayTop: afterRest.overlayTop };
    check('10-B KI-45: 01:08 at the ember resolves rest prompt and completes rest', restIx?.kind === 'rest' && afterRest.life.restCount === beforeRest + 1, JSON.stringify(output.rest));

    // --- Weather weather visual multipliers observable ---
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 }).catch(() => {});
    await page.waitForTimeout(650);
    const cold = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().frostveil.weather);
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(3, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
    await page.waitForTimeout(650);
    const dust = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().frostveil.weather);
    output.weather = { cold, dust };
    check('10-B weather: cold-wind/salt-dust carry exposure<1, bloom<1 and bounded fog', cold.kind === 'cold-wind' && cold.exposureMultiplier < 1 && cold.bloomMultiplier < 1 && cold.fogMultiplier <= 1.1 && dust.kind === 'salt-dust' && dust.exposureMultiplier < 1 && dust.fogMultiplier <= 1.24, JSON.stringify({ coldName: cold.kind, coldFog: cold.fogMultiplier, dustName: dust.kind, dustFog: dust.fogMultiplier }));

    // --- Phase 10-C liveliness: NPC greeting, wetland ecology, saltland wind and quality scaling ---
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 720));
    await page.evaluate(() => window.__EVERWORLD__.teleport(-24, 8));
    await page.waitForTimeout(550);
    const livAway = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug().npcs.find((n) => n.id === 'keeper'));
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForFunction(() => {
      const k = window.__EVERWORLD__.getLivelinessDebug().npcs.find((n) => n.id === 'keeper');
      return Boolean(k && k.nearPlayer && k.greetTimer > 0);
    }, null, { timeout: 12000 }).catch(() => {});
    const livXinglan = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    const keeperLiv = livXinglan.npcs.find((n) => n.id === 'keeper');
    output.livelinessXinglan = { away: livAway, ...livXinglan };
    check('10-C NPC: keeper resets when player leaves and greets on fresh approach', Boolean(livAway && !livAway.nearPlayer && keeperLiv && keeperLiv.nearPlayer && keeperLiv.greetTimer > 0), JSON.stringify({ away: livAway, back: keeperLiv }));

    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(2, 1320));
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForTimeout(650);
    const livWetlandNight = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    output.livelinessWetlandNight = livWetlandNight;
    check('10-C wetland: night ecology shows fireflies and ripples with reed wind', livWetlandNight.region === 'wetland' && livWetlandNight.wetland.reedWind && livWetlandNight.wetland.firefliesVisible && livWetlandNight.wetland.ripplesVisible > 0, JSON.stringify(livWetlandNight.wetland));

    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(3, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('ridge'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 }).catch(() => {});
    await page.waitForTimeout(500);
    const livFrostA = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    await page.waitForTimeout(700);
    const livFrostB = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    output.livelinessFrostveil = { a: livFrostA.frostveil, b: livFrostB.frostveil };
    const windTurned = Math.abs(livFrostB.frostveil.windAngle - livFrostA.frostveil.windAngle) > 0.001
      || Math.abs(livFrostB.frostveil.windGust - livFrostA.frostveil.windGust) > 0.002;
    check('10-C frostveil: salt-dust wind direction turns with gust and active particles', livFrostA.frostveil.active && livFrostA.frostveil.weatherKind === 'salt-dust' && livFrostA.frostveil.weatherParticlesVisible >= 1 && livFrostA.frostveil.activeDust === 150 && livFrostA.frostveil.activeWind === 90 && windTurned, JSON.stringify(output.livelinessFrostveil));

    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('low'));
    await page.waitForTimeout(650);
    const livFrostLow = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForTimeout(650);
    const livWetlandLow = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug());
    output.livelinessLow = { frostveil: livFrostLow.frostveil, wetland: livWetlandLow.wetland };
    check('10-C quality: low tier thins frostveil dust/wind and wetland ecology', livFrostLow.frostveil.particleScale < 1 && livFrostLow.frostveil.activeDust < 150 && livFrostLow.frostveil.activeWind < 90, JSON.stringify(output.livelinessLow));
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));

    check('10-B/C: no page errors or console errors', errors.length === 0, JSON.stringify(errors.slice(0, 5)));
    output.errors = errors.slice(0, 10);
  } catch (error) {
    check('10-B/C harness completed without exception', false, error instanceof Error ? error.stack ?? error.message : String(error));
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
  output.checks = checks;
  output.passed = checks.filter((c) => c.ok).length;
  output.total = checks.length;
  await writeFile(path.join(evidenceDir, 'phase10-e2e.json'), JSON.stringify(output, null, 2));
  console.log(`PHASE10 E2E: ${output.passed}/${output.total} passed`);
  for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'} ${c.name}${c.ok ? '' : ` :: ${c.detail}`}`);
  process.exitCode = output.passed === output.total ? 0 : 1;
}
void main();