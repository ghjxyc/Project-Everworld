/* global window */
/**
 * Phase 10-D three-realm integration & save round-trip check (headless Edge 1280x720).
 * Automated browser check; NOT human playtest.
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
async function startGame(page, fresh = true) {
  if (fresh) {
    await page.click('#btn-start');
    await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 15_000 });
    if (await page.evaluate(() => window.__EVERWORLD__.getSnapshot().mode === 'intro')) {
      await page.click('#btn-intro-skip');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    }
  } else {
    await page.click('#btn-continue');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
  }
}

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const errors = [];
  const output = { phase: '10-D', kind: 'three-realm integration + save roundtrip (headless automated Edge; not human playtest)', ranAt: new Date().toISOString() };
  let browser = null;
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
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState?.();
      return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback';
    }, null, { timeout: 30_000 });
    await page.waitForTimeout(700);

    // 1. Consecutive three-realm travel and world-clock continuity.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(2, 720));
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(450);
    const startTime = await page.evaluate(() => window.__EVERWORLD__.getLivelinessDebug().worldTime);
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForTimeout(550);
    const wet = await page.evaluate(() => ({ d: window.__EVERWORLD__.getLivelinessDebug(), s: window.__EVERWORLD__.getSnapshot() }));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 }).catch(() => {});
    await page.waitForTimeout(450);
    const fv = await page.evaluate(() => ({ d: window.__EVERWORLD__.getLivelinessDebug(), s: window.__EVERWORLD__.getSnapshot() }));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate-return'));
    await page.waitForTimeout(600);
    const back = await page.evaluate(() => ({ d: window.__EVERWORLD__.getLivelinessDebug(), s: window.__EVERWORLD__.getSnapshot(), r: window.__EVERWORLD__.getSceneResourceReport() }));
    output.travel = {
      startTime,
      wetRegion: wet.d.region,
      fvRegion: fv.d.region,
      fvWeather: fv.d.weatherKind,
      backRegion: back.d.region,
      backScopeLive: back.r.frostveilScope.liveResources,
    };
    check('10-D travel: Xinglan -> Wetland -> Frostveil -> Xinglan keeps regions/time coherent', startTime.day === 2 && wet.d.region === 'wetland' && fv.d.region === 'frostveil' && fv.s.frostveil.active && back.d.region === 'xinglan' && !back.s.frostveil.active && back.r.frostveilScope.liveResources === 0 && back.d.worldTime.day === 2, JSON.stringify(output.travel));

    // 2. Frostveil weather determinism and resource release after leaving.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('ridge'));
    await page.waitForTimeout(500);
    const wCold = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().frostveil.weather);
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(3, 600));
    await page.waitForTimeout(500);
    const wDust = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().frostveil.weather);
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(600);
    const fvAfter = await page.evaluate(() => window.__EVERWORLD__.getSceneResourceReport().frostveilScope.liveResources);
    output.weather = { cold: wCold?.kind, dust: wDust?.kind, fvScopeAfter: fvAfter };
    check('10-D weather: deterministic cold-wind/salt-dust and Frostveil scope fully released on exit', wCold?.kind === 'cold-wind' && wDust?.kind === 'salt-dust' && fvAfter === 0, JSON.stringify(output.weather));

    // 3. Toast cleanup across region switch, and NPC dialogue compatibility.
    await page.evaluate(() => { window.__EVERWORLD__.debugClearToasts(); window.__EVERWORLD__.debugToast('普通测试', '切区应清空', 'normal'); });
    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('wetland'));
    await page.waitForTimeout(450);
    const ts = await page.evaluate(() => window.__EVERWORLD__.getToastState());
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 720));
    await page.evaluate(() => window.__EVERWORLD__.teleport(-24, 8));
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(500);
    const npcSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(350);
    const dialog = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    output.ui = { toastAfterSwitch: ts, npcIx: npcSnap.interaction?.kind ?? null, dialogOpen: dialog.overlayTop ?? dialog.ui?.dialogueOpen ?? null };
    check('10-D UI: region switch clears toasts and NPC interaction/dialogue still works', !ts.titles.includes('普通测试') && ts.queued === 0 && ts.visible <= 1 && npcSnap.interaction?.kind === 'npc' && npcSnap.interaction?.id === 'keeper' && dialog.overlayTop === 'dialogue', JSON.stringify(output.ui));

    // 4. Quality tiers change visuals only; gameplay/progress state unchanged.
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForTimeout(500);
    const qHigh = await page.evaluate(() => ({ n: window.__EVERWORLD__.getLodStates().nature, snap: window.__EVERWORLD__.getSnapshot() }));
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('low'));
    await page.waitForTimeout(500);
    const qLow = await page.evaluate(() => ({ n: window.__EVERWORLD__.getLodStates().nature, snap: window.__EVERWORLD__.getSnapshot() }));
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('standard'));
    await page.waitForTimeout(500);
    const qStd = await page.evaluate(() => ({ n: window.__EVERWORLD__.getLodStates().nature, snap: window.__EVERWORLD__.getSnapshot() }));
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));
    output.quality = {
      highReeds: qHigh.n.activeWetlandReeds, stdReeds: qStd.n.activeWetlandReeds, lowReeds: qLow.n.activeWetlandReeds,
      progressSame: JSON.stringify(qHigh.snap.progress) === JSON.stringify(qLow.snap.progress) && JSON.stringify(qHigh.snap.progress) === JSON.stringify(qStd.snap.progress),
      tasksSame: JSON.stringify(qHigh.snap.quests) === JSON.stringify(qLow.snap.quests),
      timeDaySame: qHigh.snap.worldTime.day === qLow.snap.worldTime.day,
    };
    check('10-D quality: low/standard reduce vegetation without changing progress/tasks/time', qHigh.n.activeWetlandReeds > qStd.n.activeWetlandReeds && qStd.n.activeWetlandReeds > qLow.n.activeWetlandReeds && output.quality.progressSame && output.quality.tasksSame && output.quality.timeDaySame, JSON.stringify(output.quality));

    // 5. Save/reload: rest + inventory + position + world time restored; repeated reload is idempotent.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 60));
    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('rest'));
    await page.waitForTimeout(450);
    const restBefore = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    await page.keyboard.press('KeyE');
    await page.waitForFunction((n) => window.__EVERWORLD__.getSnapshot().life.restCount > n, restBefore.life.restCount, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(450);
    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-1'));
    await page.waitForTimeout(450);
    const beforeGather = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    await page.keyboard.press('KeyE');
    await page.waitForFunction((n) => window.__EVERWORLD__.getSnapshot().life.totalGathered > n, beforeGather.life.totalGathered, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(350);
    const saved = await page.evaluate(() => window.__EVERWORLD__.saveNow());
    const savedState = await page.evaluate(() => {
      const s = window.__EVERWORLD__.getSnapshot();
      return {
        schema: s.save.schemaVersion,
        rest: s.life.restCount,
        gathered: s.life.totalGathered,
        slots: s.inventory.slots.reduce((a, x) => a + (x?.count ?? 0), 0),
        day: s.worldTime.day,
        minute: s.worldTime.minuteOfDay,
        pos: { x: Math.round(s.player.x * 10) / 10, z: Math.round(s.player.z * 10) / 10 },
      };
    });
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 15_000 });
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().save.hasCachedSave === true, null, { timeout: 10000 }).catch(() => {});
    await startGame(page, false);
    await page.waitForTimeout(600);
    const restored1 = await page.evaluate(() => {
      const s = window.__EVERWORLD__.getSnapshot();
      return {
        schema: s.save.schemaVersion,
        rest: s.life.restCount,
        gathered: s.life.totalGathered,
        slots: s.inventory.slots.reduce((a, x) => a + (x?.count ?? 0), 0),
        day: s.worldTime.day,
        minute: s.worldTime.minuteOfDay,
        pos: { x: Math.round(s.player.x * 10) / 10, z: Math.round(s.player.z * 10) / 10 },
      };
    });
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 15_000 });
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().save.hasCachedSave === true, null, { timeout: 10000 }).catch(() => {});
    await startGame(page, false);
    await page.waitForTimeout(600);
    const restored2 = await page.evaluate(() => {
      const s = window.__EVERWORLD__.getSnapshot();
      return {
        rest: s.life.restCount,
        gathered: s.life.totalGathered,
        slots: s.inventory.slots.reduce((a, x) => a + (x?.count ?? 0), 0),
        day: s.worldTime.day,
      };
    });
    output.save = { saved: savedState, restored1, restored2, saveOk: Boolean(saved?.lastSavedAt ?? saved) };
    check('10-D save: v6 save restores rest/gather/inventory/position/time after reload', savedState.schema === 6 && restored1.schema === 6 && restored1.rest === savedState.rest && restored1.gathered === savedState.gathered && restored1.slots === savedState.slots && restored1.day === savedState.day && Math.abs(restored1.pos.x - savedState.pos.x) < 1 && Math.abs(restored1.pos.z - savedState.pos.z) < 1, JSON.stringify(output.save));
    check('10-D save: second reload is idempotent (no duplicated rewards/items)', restored2.rest === restored1.rest && restored2.gathered === restored1.gathered && restored2.slots === restored1.slots && restored2.day === restored1.day, JSON.stringify(restored2));

    check('10-D integration: no page errors or console errors', errors.length === 0, JSON.stringify(errors.slice(0, 5)));
    output.errors = errors.slice(0, 10);
  } catch (error) {
    check('10-D integration harness completed without exception', false, error instanceof Error ? error.stack ?? error.message : String(error));
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
  output.checks = checks;
  output.passed = checks.filter((c) => c.ok).length;
  output.total = checks.length;
  await writeFile(path.join(evidenceDir, 'phase10d-integration.json'), JSON.stringify(output, null, 2));
  console.log(`PHASE10D INTEGRATION: ${output.passed}/${output.total} passed`);
  for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'} ${c.name}${c.ok ? '' : ` :: ${c.detail}`}`);
  process.exitCode = output.passed === output.total ? 0 : 1;
}
void main();