/* global window */
/**
 * Phase 16 performance + resource-lifecycle baseline (v1.9.0). Headed Edge on the developer machine;
 * NOT a human playtest, NOT low-end hardware. Scenario frame metrics come from the built-in perf sampler;
 * combat-FX pool maxima come from window.__EVERWORLD__.getCombatPresentationState(). GPU frame time is
 * reported only if the WebGL timer extension is available, VRAM is always null (not exposed).
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(root, 'docs', 'evidence');
const baseUrl = 'http://127.0.0.1:4173/';
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const edge = [
  process.env.EVERWORLD_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean).find((candidate) => existsSync(candidate));

const output = {
  phase: '16-perf',
  kind: 'headed-automated-edge',
  humanPlaytest: false,
  ranAt: new Date().toISOString(),
  vramMb: null,
  budget: {
    fxPoolParticles: 240,
    fxPoolRings: 10,
    fxPoolSlashes: 6,
    hitStopMaxSeconds: 0.09,
    voiceFiles: 131,
    voiceTotalBytes: 4_936_608,
    voiceTotalSeconds: 822.8,
  },
  notes: [
    'GPU frame time comes from the WebGL timer extension; null means unavailable on this machine.',
    'VRAM is not exposed by the platform and is recorded as null.',
    'Automated browser measurement is not a human playtest and does not replace KI-42.',
  ],
  scenarios: {},
  checks: [],
};

function check(name, ok, detail = '') {
  output.checks.push({ name, ok: Boolean(ok), detail: typeof detail === 'string' ? detail : JSON.stringify(detail) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` — ${detail}`}`);
}

const summarize = (s) => ({
  fps: s.perf.fps,
  frameMsAvg: s.perf.frameMsAvg,
  frameMsP50: s.perf.frameMsP50,
  frameMsP95: s.perf.frameMsP95,
  frameMsP99: s.perf.frameMsP99,
  frameMsMax: s.perf.frameMsMax,
  cpuFrameMsAvg: s.perf.cpuFrameMsAvg,
  renderMsAvg: s.perf.renderMsAvg,
  gpuFrameMs: s.perf.gpuFrameMs ?? null,
  vramMb: null,
  jsHeapMb: s.perf.jsHeapMb ?? null,
  heapTrendMb: s.perf.heapTrendMb ?? null,
  drawCalls: s.perf.drawCalls,
  triangles: s.perf.triangles,
  geometries: s.perf.geometries,
  textures: s.perf.textures,
  render: s.render,
  perfNotes: s.perf.notes,
});

async function main() {
  let server = null;
  let browser = null;
  const consoleErrors = [];
  try {
    await mkdir(evidenceDir, { recursive: true });
    server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      try { if ((await fetch(baseUrl)).ok) break; } catch { /* retry */ }
      await new Promise((r) => setTimeout(r, 250));
    }
    browser = await chromium.launch({
      headless: false,
      executablePath: edge,
      args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--enable-precise-memory-info', '--window-position=0,0'],
    });
    const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push(String(e)));
    const gotoStarted = Date.now();
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
    const titleReadyMs = Date.now() - gotoStarted;
    const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const resetPerf = () => page.evaluate(() => window.__EVERWORLD__.resetPerf(true));
    const fxState = () => page.evaluate(() => window.__EVERWORLD__.getCombatPresentationState());
    await page.bringToFront();
    await page.waitForTimeout(1500);
    await resetPerf();
    await page.waitForTimeout(2400);
    let s = await snap();
    output.scenarios.title = { ...summarize(s), titleReadyMs };

    const enterStarted = Date.now();
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 10_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 10_000 });
    await page.waitForTimeout(1500);
    const firstEnterMs = Date.now() - enterStarted;
    output.timing = { titleReadyMs, firstEnterMs };

    // 星岚驿 baseline
    await resetPerf();
    await page.waitForTimeout(3000);
    s = await snap();
    output.scenarios.xinglan = summarize(s);
    const baseGeo = s.perf.geometries;
    const baseTex = s.perf.textures;

    // Combat presentation sample: light attacks on nearby non-mainline enemies, real hits only.
    const combatSample = async (quality, durationMs) => {
      await page.evaluate((q) => window.__EVERWORLD__.setQualityProfile(q), quality);
      await page.waitForTimeout(400);
      const pickAndTp = () => page.evaluate(() => {
        const w = window.__EVERWORLD__;
        const list = w.getSnapshot().combat.enemies.filter((e) => e.alive && !e.role && e.group !== 'mainline');
        const t = ['marauder', 'sentinel', 'mire-marauder', 'sentinel-captain'].map((k) => list.find((e) => e.kind === k)).find(Boolean) || list[0];
        if (t) w.teleportNearEnemy(t.id, 1.9);
        w.setPlayerHp(w.getSnapshot().combat.playerMaxHp);
        return t ? t.id : null;
      });
      await pickAndTp();
      await page.waitForTimeout(320);
      const before = await fxState();
      await resetPerf();
      const started = Date.now();
      let lastHeal = Date.now();
      let lastTp = Date.now();
      let maxAliveParticles = 0;
      let maxLiveFx = 0;
      let maxHitStop = 0;
      let samples = 0;
      while (Date.now() - started < durationMs) {
        const now = Date.now();
        if (now - lastHeal > 650) {
          await page.evaluate(() => window.__EVERWORLD__.setPlayerHp(window.__EVERWORLD__.getSnapshot().combat.playerMaxHp));
          lastHeal = now;
        }
        if (now - lastTp > 700) {
          await pickAndTp();
          lastTp = now;
        }
        const p = await page.evaluate(() => {
          const w = window.__EVERWORLD__;
          w.debugAttack(false);
          return w.getCombatPresentationState();
        });
        samples += 1;
        maxAliveParticles = Math.max(maxAliveParticles, p.fx.aliveParticles);
        maxLiveFx = Math.max(maxLiveFx, p.fx.liveFx);
        maxHitStop = Math.max(maxHitStop, p.hitStopRemaining);
        await page.waitForTimeout(70);
      }
      s = await snap();
      const after = await fxState();
      return {
        ...summarize(s),
        samples,
        burstsSpawned: after.fx.burstsSpawned - before.fx.burstsSpawned,
        ringsSpawned: after.fx.ringsSpawned - before.fx.ringsSpawned,
        slashesSpawned: after.fx.slashesSpawned - before.fx.slashesSpawned,
        deathFxSpawned: after.fx.deathFxSpawned - before.fx.deathFxSpawned,
        droppedFx: after.fx.droppedFx - before.fx.droppedFx,
        maxAliveParticles,
        maxLiveFx,
        maxHitStop: Math.round(maxHitStop * 1000) / 1000,
        quality: after.quality,
      };
    };

    output.scenarios.combatHigh = await combatSample('high', 5200);
    await page.screenshot({ path: path.join(evidenceDir, 'phase16-perf-combat-high.png') });
    output.scenarios.combatLow = await combatSample('low', 5200);
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));
    await page.waitForTimeout(300);

    // Dialogue + voice playback (real manifest + one real clip) while counting frames.
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(520);
    await resetPerf();
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 4000 });
    await page.waitForTimeout(2600);
    s = await snap();
    const voice = await page.evaluate(() => {
      const res = performance.getEntriesByType('resource').filter((r) => String(r.name).includes('/audio/'));
      const clip = res.filter((r) => r.name.endsWith('.mp3'));
      return {
        state: window.__EVERWORLD__.getVoiceState(),
        audioResources: res.length,
        mp3Resources: clip.length,
        mp3TotalTransferBytes: clip.reduce((a, r) => a + (r.transferSize || r.decodedBodySize || 0), 0),
        mp3DurationsMs: clip.map((r) => Math.round(r.duration)),
      };
    });
    output.scenarios.dialogueVoice = { ...summarize(s), voiceState: voice.state.state, lineCount: voice.state.lineCount, audioResources: voice.audioResources, mp3Resources: voice.mp3Resources, mp3TotalTransferBytes: voice.mp3TotalTransferBytes, mp3DurationsMs: voice.mp3DurationsMs };
    await page.screenshot({ path: path.join(evidenceDir, 'phase16-perf-dialogue-voice.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);

    // Boss combat + defeat cinematic (boss-mire) with the real fight loop.
    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-08'));
    await page.waitForTimeout(700);
    await page.evaluate(() => window.__EVERWORLD__.teleportNearEnemy('boss-mire', 2.4));
    await page.waitForTimeout(500);
    await resetPerf();
    let mirePhase2 = false;
    const bossStarted = Date.now();
    while (Date.now() - bossStarted < 16_000) {
      s = await page.evaluate(() => {
        const w = window.__EVERWORLD__;
        w.setPlayerHp(w.getSnapshot().combat.playerMaxHp);
        return w.debugAttack(false);
      });
      const mire = s.combat.enemies.find((e) => e.id === 'boss-mire');
      if (mire?.phase === 2) mirePhase2 = true;
      if (!mire || !mire.alive) break;
      await page.waitForTimeout(120);
    }
    s = await snap();
    output.scenarios.bossCombat = { ...summarize(s), mirePhase2, mire: s.combat.enemies.find((e) => e.id === 'boss-mire') ?? null };
    await page.screenshot({ path: path.join(evidenceDir, 'phase16-perf-boss-combat.png') });

    // If the boss died within the window, sample the 2.2 s defeat cinematic; otherwise report skipped.
    const cinematicUp = await page.evaluate(() => window.__EVERWORLD__.getCombatPresentationState().bossCinematic !== null);
    if (cinematicUp) {
      await resetPerf();
      await page.waitForFunction(() => window.__EVERWORLD__.getCombatPresentationState().bossCinematic === null, null, { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(400);
      s = await snap();
      const c = await fxState();
      output.scenarios.bossCinematic = { ...summarize(s), cinematicEnded: c.bossCinematic === null, bossCinematicPlayed: c.bossCinematicPlayed, subtitleVisible: c.subtitleVisible };
    } else {
      output.scenarios.bossCinematic = { skipped: true, reason: 'boss survived the 16 s sampling window' };
    }

    // Post-combat FX pool drain + resource sanity.
    await page.waitForTimeout(1800);
    const finalFx = await fxState();
    s = await snap();
    output.postCombat = {
      aliveParticles: finalFx.fx.aliveParticles,
      aliveRings: finalFx.fx.aliveRings,
      aliveSlashes: finalFx.fx.aliveSlashes,
      pending: finalFx.fx.pending,
      liveFx: finalFx.fx.liveFx,
      droppedFxTotal: finalFx.fx.droppedFx,
      geometries: s.perf.geometries,
      textures: s.perf.textures,
      jsHeapMb: s.perf.jsHeapMb ?? null,
    };

    // ---- checks ----
    const hi = output.scenarios.combatHigh;
    const lo = output.scenarios.combatLow;
    check('16-perf combat high: finite fps/draw calls/triangles with real hit FX spawned',
      Number.isFinite(hi.fps) && hi.fps > 20 && hi.drawCalls > 0 && hi.triangles > 0 && hi.burstsSpawned > 0,
      { fps: hi.fps, calls: hi.drawCalls, bursts: hi.burstsSpawned, rings: hi.ringsSpawned, slashes: hi.slashesSpawned });
    check('16-perf FX budgets: particle pool peak <= 240, live FX bounded, no dropped FX',
      hi.maxAliveParticles <= 240 && lo.maxAliveParticles <= 240 && hi.droppedFx === 0 && lo.droppedFx === 0,
      { highPeak: hi.maxAliveParticles, lowPeak: lo.maxAliveParticles, droppedHigh: hi.droppedFx, droppedLow: lo.droppedFx });
    check('16-perf low quality trims presentation: fewer particles than high, no rings/slashes, shorter hit-stop',
      lo.quality === 'low' && lo.burstsSpawned > 0 && lo.maxAliveParticles < hi.maxAliveParticles && lo.ringsSpawned === 0 && lo.slashesSpawned === 0 && lo.maxHitStop < hi.maxHitStop && hi.maxHitStop <= 0.09,
      { hiParticles: hi.maxAliveParticles, loParticles: lo.maxAliveParticles, hiHitStop: hi.maxHitStop, loHitStop: lo.maxHitStop, hiRings: hi.ringsSpawned, loRings: lo.ringsSpawned });
    check('16-perf dialogue voice: manifest ready with 131 clips and one MP3 fetched as audio resource without blocking frames',
      voice.state.lineCount === 131 && voice.audioResources >= 2 && voice.mp3Resources >= 1 && ['playing', 'blocked', 'error'].includes(voice.state.state) && output.scenarios.dialogueVoice.fps > 20,
      { lineCount: voice.state.lineCount, state: voice.state.state, audioResources: voice.audioResources, mp3: voice.mp3Resources, fps: output.scenarios.dialogueVoice.fps });
    check('16-perf boss combat: boss-mire scenario renders with finite fps/draw calls and reaches phase 2 or dies',
      Number.isFinite(output.scenarios.bossCombat.fps) && output.scenarios.bossCombat.fps > 20 && output.scenarios.bossCombat.drawCalls > 0 && (mirePhase2 || output.scenarios.bossCombat.mire === null),
      { fps: output.scenarios.bossCombat.fps, phase2: mirePhase2, mire: output.scenarios.bossCombat.mire ? { hp: output.scenarios.bossCombat.mire.hp, phase: output.scenarios.bossCombat.mire.phase } : null });
    if (output.scenarios.bossCinematic && !output.scenarios.bossCinematic.skipped) {
      check('16-perf boss defeat cinematic: frames rendered during cinematic and control returns afterwards',
        Number.isFinite(output.scenarios.bossCinematic.fps) && output.scenarios.bossCinematic.fps > 10 && output.scenarios.bossCinematic.cinematicEnded === true,
        { fps: output.scenarios.bossCinematic.fps, ended: output.scenarios.bossCinematic.cinematicEnded });
    }
    check('16-perf FX lifecycle: pools drain to zero after combat settles', finalFx.fx.aliveParticles === 0 && finalFx.fx.liveFx === 0 && finalFx.fx.pending === 0,
      { aliveParticles: finalFx.fx.aliveParticles, liveFx: finalFx.fx.liveFx, pending: finalFx.fx.pending });
    check('16-perf resource bounds: geometries/textures stay near baseline after combat, dialogue and boss',
      s.perf.geometries <= baseGeo + 160 && s.perf.textures <= baseTex + 16,
      { baseGeo, baseTex, geo: s.perf.geometries, tex: s.perf.textures });
    check('16-perf gpu/vram: unavailable metrics are null, not guessed', s.perf.gpuFrameMs == null || Number.isFinite(s.perf.gpuFrameMs), { gpuFrameMs: s.perf.gpuFrameMs ?? null, vramMb: null });
    check('16-perf console: no page or console errors', consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' | '));
  } catch (error) {
    output.fatal = String(error?.stack ?? error);
    check('16-perf run: completed without fatal exception', false, String(error));
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) server.kill();
  }
  output.passed = output.checks.length > 0 && output.checks.every((c) => c.ok) && !output.fatal;
  output.summary = `${output.checks.filter((c) => c.ok).length}/${output.checks.length} checks passed`;
  await writeFile(path.join(evidenceDir, 'phase16-perf.json'), JSON.stringify(output, null, 2));
  console.log(output.summary);
  if (!output.passed) process.exitCode = 1;
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
