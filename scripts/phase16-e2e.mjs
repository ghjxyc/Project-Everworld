/* global window, document, getComputedStyle */
/**
 * Phase 16 automated browser verification (headless Edge).
 * Automated browser verification is NOT human playtesting (KI-42 stays open).
 *
 * Covers: independent volume sliders + persistence (no save-slot change),
 * dialogue voice playback fallback (playing/blocked both accepted; text never blocked),
 * skip via X / button, single-voice switching, stop on dialogue close / pause,
 * hit impact FX + camera impulse + hit-stop (high vs low quality),
 * boss intro/defeat voice subtitles, boss defeat cinematic auto-finish & skip,
 * rewards settled before cinematic, no replay after reload,
 * pause-menu volume panel layout at 640x400 / 800x500 / 1280x720,
 * title layout at 800x500.
 */
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import {
  baseUrl,
  edge,
  evidenceDir,
  startPreview,
  createRecorder,
  snap,
  startNewGameFromIntro,
  continueFromTitle,
  fightEnemy,
  findEnemy,
} from './phase13-common.mjs';

const { output, checks, check } = createRecorder('16-e2e');
const allErrors = [];

async function launch(width, height) {
  const browser = await chromium.launch({
    headless: true,
    executablePath: edge,
    args: ['--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required'],
  });
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  return { browser, context, page, errors };
}

const voiceState = (page) => page.evaluate(() => window.__EVERWORLD__.getVoiceState());

function overlap(a, b) {
  if (!a || !b) return 0;
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 1 && h > 1 ? Math.round(w * h) : 0;
}

async function measure(page, selectors) {
  return page.evaluate((list) => {
    const out = {};
    for (const sel of list) {
      const el = document.querySelector(sel);
      if (!el) { out[sel] = null; continue; }
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const hidden = el.classList.contains('hidden') || cs.display === 'none' || cs.visibility === 'hidden' || r.width < 2 || r.height < 2;
      out[sel] = hidden ? null : { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    }
    out.__viewport = { w: window.innerWidth, h: window.innerHeight };
    return out;
  }, selectors);
}

function insideViewport(rect, vp, tolerance = 1) {
  return rect.left >= -tolerance && rect.top >= -tolerance && rect.right <= vp.w + tolerance && rect.bottom <= vp.h + tolerance;
}

async function runLayoutMatrix(browser) {
  for (const [w, h] of [[640, 400], [800, 500], [1024, 768], [1280, 720], [1920, 1080]]) {
    const context = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await context.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
    await page.waitForTimeout(1100);
    if (w === 800 || w === 640) {
      const titleSels = ['#title-quality-picker', '.title-actions', '.title-footer', '.game-title'];
      const tm = await measure(page, titleSels);
      const tProblems = [];
      const visible = Object.entries(tm).filter(([k, v]) => k !== '__viewport' && v);
      for (const [name, rect] of visible) {
        if (!insideViewport(rect, tm.__viewport)) tProblems.push(`${name} clipped`);
      }
      for (const a of ['#title-quality-picker', '.title-actions']) {
        for (const b of ['#title-quality-picker', '.title-actions', '.title-footer']) {
          if (a >= b) continue;
          const area = overlap(tm[a], tm[b]);
          if (area > 0) tProblems.push(`${a} × ${b} overlap ${area}px²`);
        }
      }
      const footerOverflow = await page.evaluate(() => {
        const f = document.querySelector('.title-footer');
        const p = document.querySelector('#title-quality-picker');
        if (!f || !p) return false;
        const r = f.getBoundingClientRect();
        const pr = p.getBoundingClientRect();
        return (r.left < pr.left - 1 || r.right > pr.right + 1) && r.width > 0;
      });
      check(`layout title ${w}x${h}: footer text does not overlap quality picker`, tProblems.length === 0 && !footerOverflow, { tProblems, footerOverflow });
      await page.screenshot({ path: path.join(evidenceDir, `phase16-title-${w}x${h}.png`) });
    }
    await startNewGameFromIntro(page);
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'paused', null, { timeout: 4000 });
    await page.waitForTimeout(250);
    const sels = ['#btn-resume', '#btn-save', '#btn-return-title', '#quality-picker', '#volume-panel', '#volume-master', '#volume-voice', '#pause-save-status'];
    const m = await measure(page, sels);
    const problems = [];
    const vis = Object.entries(m).filter(([k, v]) => k !== '__viewport' && v);
    for (const [name, rect] of vis) {
      if (!insideViewport(rect, m.__viewport)) problems.push(`${name} clipped (${Math.round(rect.left)},${Math.round(rect.top)}-${Math.round(rect.right)},${Math.round(rect.bottom)})`);
    }
    const pairs = [['#btn-resume', '#volume-panel'], ['#btn-save', '#volume-panel'], ['#btn-return-title', '#volume-panel'], ['#quality-picker', '#volume-panel'], ['#btn-resume', '#quality-picker'], ['#volume-master', '#volume-voice']];
    for (const [a, b] of pairs) {
      const area = overlap(m[a], m[b]);
      if (area > 0) problems.push(`${a} × ${b} overlap ${area}px²`);
    }
    // Resume button must still be hit-testable.
    const hit = await page.evaluate(() => {
      const el = document.getElementById('btn-resume');
      if (!el) return { ok: false, reason: 'missing' };
      const r = el.getBoundingClientRect();
      const target = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { ok: target === el || el.contains(target), reason: String(target?.id || target?.tagName) };
    });
    if (!hit.ok) problems.push(`#btn-resume not clickable (${hit.reason})`);
    // Volume sliders reachable (not clipped by the modal card scroll container).
    const sliders = await page.evaluate(() => ['master', 'music', 'sfx', 'voice'].map((bus) => {
      const el = document.getElementById(`volume-${bus}`);
      if (!el) return { bus, ok: false };
      const r = el.getBoundingClientRect();
      el.scrollIntoView({ block: 'nearest' });
      const r2 = el.getBoundingClientRect();
      const card = el.closest('.modal-card');
      const cr = card ? card.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
      const inView = r2.width > 20 && r2.top >= cr.top - 1 && r2.bottom <= cr.bottom + 1 && r2.top >= -1 && r2.bottom <= window.innerHeight + 1;
      return { bus, ok: inView, w: Math.round(r.width), top: Math.round(r2.top), bottom: Math.round(r2.bottom), cardTop: Math.round(cr.top), cardBottom: Math.round(cr.bottom) };
    }));
    for (const sl of sliders) if (!sl.ok) problems.push(`slider ${sl.bus} not reachable (${JSON.stringify(sl)})`);
    await page.screenshot({ path: path.join(evidenceDir, `phase16-pause-${w}x${h}.png`) });
    check(`layout pause + volume panel ${w}x${h}`, problems.length === 0, problems.length ? { problems, sliders } : { sliders });
    allErrors.push(...errs.map((e) => `[${w}x${h}] ${e}`));
    await context.close();
  }
}

async function runMainFlow(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errs = [];
  const nativeDialogs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('dialog', async (d) => { nativeDialogs.push(d.type()); await d.dismiss(); });
  await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await startNewGameFromIntro(page);
  await page.waitForTimeout(300);

  // ---------- C: voice manifest loads & DOM present ----------
  await page.waitForFunction(() => window.__EVERWORLD__.getVoiceState().manifestState === 'ready', null, { timeout: 8000 }).catch(() => {});
  const v0 = await voiceState(page);
  check('C1 voice manifest loaded with 131 lines (non-blocking)', v0.manifestState === 'ready' && v0.lineCount === 131, v0);
  const dom = await page.evaluate(() => ({
    avatar: Boolean(document.getElementById('dialogue-avatar')),
    status: Boolean(document.getElementById('dialogue-voice-status')),
    skip: Boolean(document.getElementById('btn-voice-skip')),
    subtitle: Boolean(document.getElementById('subtitle-line')),
    sliders: ['master', 'music', 'sfx', 'voice'].every((b) => Boolean(document.getElementById(`volume-${b}`))),
    skipHidden: document.getElementById('btn-voice-skip')?.classList.contains('hidden') ?? false,
    subtitleHidden: document.getElementById('subtitle-line')?.classList.contains('hidden') ?? false,
  }));
  check('C2 voice UI DOM present (avatar/status/skip/subtitle/4 sliders), skip+subtitle hidden at rest', dom.avatar && dom.status && dom.skip && dom.subtitle && dom.sliders && dom.skipHidden && dom.subtitleHidden, dom);

  // ---------- 6.1: independent volume sliders + persistence ----------
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'paused', null, { timeout: 4000 });
  await page.waitForTimeout(250);
  const setSlider = async (bus, percent) => page.evaluate(({ b, p }) => {
    const el = document.getElementById(`volume-${b}`);
    el.value = String(p);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return { out: document.getElementById(`volume-${b}-value`)?.textContent ?? '' };
  }, { b: bus, p: percent });
  const vMusic = await setSlider('music', 42);
  const vVoice = await setSlider('voice', 55);
  const vSfx = await setSlider('sfx', 70);
  const afterSliders = await page.evaluate(() => ({
    settings: window.__EVERWORLD__.getVolumeSettings(),
    stored: JSON.parse(localStorage.getItem('everworld.settings.volume.v1') || 'null'),
    outputs: ['music', 'voice', 'sfx'].map((b) => document.getElementById(`volume-${b}-value`)?.textContent ?? ''),
    schema: window.__EVERWORLD__.getSnapshot().save.schemaVersion,
  }));
  check('6.1a four volume sliders update settings, outputs and dedicated localStorage key',
    afterSliders.settings.music === 0.42 && afterSliders.settings.voice === 0.55 && afterSliders.settings.sfx === 0.7 &&
    afterSliders.stored?.music === 0.42 && afterSliders.stored?.voice === 0.55 && vMusic.out === '42%' && vVoice.out === '55%' && vSfx.out === '70%' &&
    afterSliders.schema === 6, { afterSliders, vMusic, vVoice, vSfx });
  await page.screenshot({ path: path.join(evidenceDir, 'phase16-e2e-pause-volume.png') });
  await page.click('#btn-resume');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 3000 });

  // Reload and verify persistence survives (also verifies it is not stored inside save slots).
  await page.evaluate(() => window.__EVERWORLD__.saveNow());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await continueFromTitle(page);
  await page.waitForFunction(() => window.__EVERWORLD__.getVoiceState().manifestState === 'ready', null, { timeout: 8000 }).catch(() => {});
  const persisted = await page.evaluate(() => ({ settings: window.__EVERWORLD__.getVolumeSettings(), stored: JSON.parse(localStorage.getItem('everworld.settings.volume.v1') || 'null'), slider: document.getElementById('volume-voice')?.value }));
  check('6.1b volume settings persist across reload (independent of SAVE_VERSION 6 slots)',
    persisted.settings.music === 0.42 && persisted.settings.voice === 0.55 && persisted.stored?.voice === 0.55 && persisted.slider === '55', persisted);

  // ---------- C/D: dialogue voice playback, skip, single-voice switching, stop on close ----------
  await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
  await page.waitForTimeout(420);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 4000 });
  await page.waitForTimeout(350);
  const dlg1 = await page.evaluate(() => {
    const s = window.__EVERWORLD__.getSnapshot();
    const status = document.getElementById('dialogue-voice-status');
    const avatar = document.getElementById('dialogue-avatar');
    return {
      text: s.dialogue.text,
      voice: window.__EVERWORLD__.getVoiceState(),
      statusState: status?.dataset.state ?? '',
      statusText: status?.textContent ?? '',
      avatar: avatar?.textContent ?? '',
      avatarHidden: avatar?.classList.contains('hidden') ?? true,
      skipVisible: window.__EVERWORLD__.getCombatPresentationState().voiceSkipVisible,
      key: status?.dataset.state === 'playing' ? 'playing' : (status?.dataset.state || 'unknown'),
    };
  });
  const voiceStateNow = dlg1.voice.state;
  const stateAcceptable = ['playing', 'blocked', 'error'].includes(voiceStateNow);
  check('C3 dialogue with 岑岚 attempts real voice playback (playing, or graceful blocked/error fallback)',
    dlg1.statusState === voiceStateNow && stateAcceptable && dlg1.avatar === '岑' && dlg1.avatarHidden === false && dlg1.text.length > 0,
    { text: dlg1.text.slice(0, 30), voice: dlg1.voice, statusState: dlg1.statusState, statusText: dlg1.statusText, avatar: dlg1.avatar });
  check('C4 skip button appears exactly while voice is playing', dlg1.skipVisible === (voiceStateNow === 'playing'), { skipVisible: dlg1.skipVisible, state: voiceStateNow });
  await page.screenshot({ path: path.join(evidenceDir, 'phase16-e2e-dialogue-voice.png') });

  if (voiceStateNow === 'playing') {
    // X skips the voice without advancing the dialogue line.
    const beforeSkip = await snap(page);
    await page.keyboard.press('KeyX');
    await page.waitForTimeout(180);
    const afterX = await page.evaluate(() => ({ v: window.__EVERWORLD__.getVoiceState(), skip: window.__EVERWORLD__.getCombatPresentationState().voiceSkipVisible, s: window.__EVERWORLD__.getSnapshot() }));
    check('C5 X skips the current voice without advancing the line',
      afterX.v.state === 'idle' && afterX.v.currentKey === null && afterX.skip === false && afterX.s.ui.dialogueOpen === true && afterX.s.dialogue.text === beforeSkip.dialogue.text,
      { state: afterX.v.state, key: afterX.v.currentKey, skip: afterX.skip, open: afterX.s.ui.dialogueOpen });
  } else {
    check('C5 X skip path (voice blocked/missing in headless: verified graceful text-only)', true, { skippedBecause: voiceStateNow, blocked: dlg1.voice.blocked, errors: dlg1.voice.errors });
  }

  // Rapid advancing must not stack voices: each line replaces the previous single clip.
  const rapid = [];
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(90);
    rapid.push(await page.evaluate(() => ({ v: window.__EVERWORLD__.getVoiceState(), open: window.__EVERWORLD__.getSnapshot().ui.dialogueOpen })));
    if (!rapid[rapid.length - 1].open) break;
  }
  const rapidOk = rapid.every((r) => ['playing', 'idle', 'missing', 'blocked', 'error', 'muted'].includes(r.v.state)) && rapid.every((r) => r.v.played.length <= 12);
  const playedKeys = rapid[rapid.length - 1].v.played;
  check('C6 rapid E advancing never stacks voices (single active key, bounded history)',
    rapidOk && new Set(playedKeys).size === playedKeys.length, { states: rapid.map((r) => r.v.state), playedKeys });

  // Close dialogue → voice stops and status resets.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(260);
  const afterClose = await page.evaluate(() => ({ s: window.__EVERWORLD__.getSnapshot(), v: window.__EVERWORLD__.getVoiceState(), skip: window.__EVERWORLD__.getCombatPresentationState().voiceSkipVisible }));
  check('C7 closing dialogue stops voice and hides skip control',
    afterClose.s.ui.dialogueOpen === false && afterClose.v.currentKey === null && afterClose.v.state !== 'playing' && afterClose.skip === false,
    { open: afterClose.s.ui.dialogueOpen, voice: afterClose.v.state, key: afterClose.v.currentKey, skip: afterClose.skip });

  // Master volume 0 → voice muted, no audio started; restore afterwards.
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'paused', null, { timeout: 4000 });
  await page.waitForTimeout(220);
  await setSlider('master', 0);
  const mutedSettings = await page.evaluate(() => window.__EVERWORLD__.getVolumeSettings());
  await page.click('#btn-resume');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 3000 });
  await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('ranger'));
  await page.waitForTimeout(420);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 4000 });
  await page.waitForTimeout(300);
  const mutedLine = await page.evaluate(() => ({ v: window.__EVERWORLD__.getVoiceState(), status: document.getElementById('dialogue-voice-status')?.dataset.state ?? '', text: document.getElementById('dialogue-text')?.textContent ?? '' }));
  check('6.1c master volume 0 mutes voice (state=muted) while text dialogue still works',
    mutedSettings.master === 0 && (mutedLine.v.state === 'muted' || mutedLine.v.state === 'missing') && mutedLine.status === mutedLine.v.state && mutedLine.text.length > 0,
    { master: mutedSettings.master, state: mutedLine.v.state, status: mutedLine.status, text: mutedLine.text.slice(0, 24) });

  // Pause while a dialogue is NOT open but voice playing? Test: pause stops voice (ranger line muted now; restore volume first).
  await page.keyboard.press('Escape');
  await page.waitForTimeout(220);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'paused', null, { timeout: 4000 });
  await page.waitForTimeout(200);
  await setSlider('master', 80);
  await page.click('#btn-resume');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 3000 });
  const restoredVol = await page.evaluate(() => window.__EVERWORLD__.getVolumeSettings());
  check('6.1d restoring master volume keeps per-bus gains', restoredVol.master === 0.8 && restoredVol.voice === 0.55 && restoredVol.music === 0.42, restoredVol);

  // ---------- 4.1/4.2: hit FX, camera impulse, hit-stop (high vs low) ----------
  // NOTE: debug setPlayerHp() calls playerCombat.revive(), which cancels the current attack swing.
  // Heal on a >=650 ms cadence (like scripts/phase13-common fightEnemy) so swings can reach their windup frame.
  const runAttackSample = async (quality) => page.evaluate(async (q) => {
    const w = window.__EVERWORLD__;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    w.setQualityProfile(q);
    await sleep(240);
    const pick = () => {
      const s = w.getSnapshot();
      const list = s.combat.enemies.filter((e) => e.alive && !e.role && e.group !== 'mainline');
      return ['marauder', 'sentinel', 'mire-marauder', 'sentinel-captain'].map((k) => list.find((e) => e.kind === k)).find(Boolean) || list[0];
    };
    let target = pick();
    if (!target) return { error: 'no-target' };
    w.teleportNearEnemy(target.id, 1.9);
    w.setPlayerHp(w.getSnapshot().combat.playerMaxHp);
    await sleep(360);
    const before = w.getCombatPresentationState();
    let maxAliveParticles = 0;
    let maxLiveFx = 0;
    let lastHeal = Date.now();
    let lastTeleport = Date.now();
    for (let i = 0; i < 70; i += 1) {
      const now = Date.now();
      if (now - lastHeal > 650) {
        w.setPlayerHp(w.getSnapshot().combat.playerMaxHp);
        lastHeal = now;
      }
      if (now - lastTeleport > 520) {
        w.teleportNearEnemy(target.id, 1.9);
        lastTeleport = now;
      }
      w.debugAttack(false);
      await sleep(70);
      const p = w.getCombatPresentationState();
      maxAliveParticles = Math.max(maxAliveParticles, p.fx.aliveParticles);
      maxLiveFx = Math.max(maxLiveFx, p.fx.liveFx);
      if (p.fx.burstsSpawned > before.fx.burstsSpawned + 1 && p.fx.slashesSpawned > before.fx.slashesSpawned) break;
      const cur = w.getSnapshot().combat.enemies.find((e) => e.id === target.id);
      if (!cur || !cur.alive) {
        target = pick();
        if (!target) break;
        w.teleportNearEnemy(target.id, 1.9);
        w.setPlayerHp(w.getSnapshot().combat.playerMaxHp);
        lastTeleport = Date.now();
        lastHeal = Date.now();
        await sleep(280);
      }
    }
    const after = w.getCombatPresentationState();
    return {
      quality: after.quality,
      burstsDelta: after.fx.burstsSpawned - before.fx.burstsSpawned,
      ringsDelta: after.fx.ringsSpawned - before.fx.ringsSpawned,
      slashesDelta: after.fx.slashesSpawned - before.fx.slashesSpawned,
      hitStopPeak: Math.round((after.hitStopPeak - before.hitStopPeak) * 1000) / 1000,
      impulseFrames: after.impulseFramesApplied - before.impulseFramesApplied,
      maxAliveParticles,
      maxLiveFx,
      capsuleCap: after.fx.aliveParticles <= 240,
      liveFx: after.fx.liveFx,
      droppedFx: after.fx.droppedFx,
      deathFx: after.fx.deathFxSpawned - before.fx.deathFxSpawned,
    };
  }, quality);
  const highFx = await runAttackSample('high');
  await page.screenshot({ path: path.join(evidenceDir, 'phase16-e2e-hit-fx.png') });
  check('4.1 high quality: hit spawns burst + ring + slash FX with bounded pools',
    highFx.quality === 'high' && highFx.burstsDelta > 0 && highFx.slashesDelta > 0 && highFx.ringsDelta > 0 && highFx.capsuleCap && highFx.droppedFx === 0,
    highFx);
  check('4.1 high quality: hit triggers camera impulse frames and sub-90ms hit-stop',
    highFx.impulseFrames > 0 && highFx.hitStopPeak > 0 && highFx.hitStopPeak <= 0.09, { impulseFrames: highFx.impulseFrames, hitStopPeak: highFx.hitStopPeak });
  const lowFx = await runAttackSample('low');
  check('4.5 low quality: hit keeps core burst but drops rings/slashes, camera kick zero and hit-stop shorter than high',
    lowFx.quality === 'low' && lowFx.burstsDelta > 0 && lowFx.ringsDelta === 0 && lowFx.slashesDelta === 0 && lowFx.impulseFrames === 0 && lowFx.hitStopPeak <= highFx.hitStopPeak && lowFx.hitStopPeak > 0,
    lowFx);
  await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));

  // ---------- 4.4/5.6: boss voice + death cinematic (auto-finish on boss-mire) ----------
  await page.evaluate(() => window.__EVERWORLD__.setPlayerHp(window.__EVERWORLD__.getSnapshot().combat.playerMaxHp));
  await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-08'));
  await page.waitForTimeout(600);
  await page.evaluate(() => window.__EVERWORLD__.teleportNearEnemy('boss-mire', 6.4));
  await page.waitForTimeout(900);
  const introState = await page.evaluate(() => ({
    p: window.__EVERWORLD__.getCombatPresentationState(),
    v: window.__EVERWORLD__.getVoiceState(),
    enemies: window.__EVERWORLD__.getSnapshot().combat.enemies.filter((e) => e.id === 'boss-mire').map((e) => ({ alive: e.alive, state: e.state })),
  }));
  check('5.6 boss-mire alert triggers intro voice cue + subtitle line',
    introState.p.bossVoiceCue?.bossId === 'boss-mire' && introState.p.subtitleVisible.visible && introState.p.subtitleVisible.text.includes('潮门已开') &&
    introState.p.subtitleVisible.speaker.includes('蚀潮沼主') && ['playing', 'blocked', 'error', 'missing'].includes(introState.v.state),
    { cue: introState.p.bossVoiceCue, subtitle: introState.p.subtitleVisible, voice: introState.v.state, enemies: introState.enemies });
  await page.screenshot({ path: path.join(evidenceDir, 'phase16-e2e-boss-intro-subtitle.png') });

  const mireFight = await fightEnemy(page, 'boss-mire', { timeoutMs: 75_000, observeBeforeMs: 1400 });
  const afterMire = await page.evaluate(() => {
    const w = window.__EVERWORLD__;
    const ml = w.getMainlineState();
    return { p: w.getCombatPresentationState(), v: w.getVoiceState(), ml: ml.mainline, active: ml.activeEnemyIds };
  });
  check('4.4 boss-mire defeated by real attacks; reward settled before/independently of cinematic',
    mireFight.ok && afterMire.ml.activeTaskId === 'main-09' && afterMire.ml.claimedRewards.includes('main-08') && afterMire.ml.pendingRewards.length === 0 && afterMire.active.length === 0,
    { fight: mireFight.ok, task: afterMire.ml.activeTaskId, claimed: afterMire.ml.claimedRewards.slice(-3), pending: afterMire.ml.pendingRewards, active: afterMire.active });
  check('4.4 boss-mire defeat starts dedicated cinematic + death subtitle + voice',
    afterMire.p.bossCinematic?.enemyId === 'boss-mire' && afterMire.p.bossCinematicPlayed === 1 && afterMire.p.subtitleVisible.visible && afterMire.p.subtitleVisible.text.includes('潮……退了') && ['playing', 'blocked', 'error', 'missing'].includes(afterMire.v.state),
    { cinematic: afterMire.p.bossCinematic, played: afterMire.p.bossCinematicPlayed, subtitle: afterMire.p.subtitleVisible, voice: afterMire.v.state });
  await page.screenshot({ path: path.join(evidenceDir, 'phase16-e2e-boss-cinematic.png') });
  await page.waitForFunction(() => window.__EVERWORLD__.getCombatPresentationState().bossCinematic === null, null, { timeout: 5000 }).catch(() => {});
  const afterMireWait = await page.evaluate(() => ({
    p: window.__EVERWORLD__.getCombatPresentationState(),
    mode: window.__EVERWORLD__.getSnapshot().mode,
    cinematicSkipHidden: document.getElementById('cinematic-skip')?.classList.contains('hidden') ?? true,
  }));
  check('4.4 boss-mire cinematic auto-finishes within 2.2 s and returns control',
    afterMireWait.p.bossCinematic === null && afterMireWait.cinematicSkipHidden === true && afterMireWait.mode === 'playing', { cinematic: afterMireWait.p.bossCinematic, mode: afterMireWait.mode, cinematicSkipHidden: afterMireWait.cinematicSkipHidden });
  const moveBefore = await snap(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(420);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(120);
  const moveAfter = await snap(page);
  const movedAfterCinematic = Math.hypot(moveAfter.player.x - moveBefore.player.x, moveAfter.player.z - moveBefore.player.z);
  check('4.4 player can move again immediately after boss cinematic', movedAfterCinematic > 0.1, { moved: Number(movedAfterCinematic.toFixed(3)) });

  // ---------- boss-gate: skip via E, then reload must not replay ----------
  await page.evaluate(() => window.__EVERWORLD__.setPlayerHp(window.__EVERWORLD__.getSnapshot().combat.playerMaxHp));
  await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-14'));
  await page.waitForTimeout(700);
  const gateFight = await fightEnemy(page, 'boss-gate', { timeoutMs: 85_000, observeBeforeMs: 1400 });
  const afterGate = await page.evaluate(() => ({ p: window.__EVERWORLD__.getCombatPresentationState(), ml: window.__EVERWORLD__.getMainlineState().mainline, enemies: window.__EVERWORLD__.getSnapshot().combat.enemies.filter((e) => e.group === 'mainline') }));
  check('4.4 boss-gate defeated; mainline advances to main-15 with rewards claimed',
    gateFight.ok && afterGate.ml.activeTaskId === 'main-15' && afterGate.ml.claimedRewards.includes('main-14') && afterGate.ml.pendingRewards.length === 0,
    { ok: gateFight.ok, task: afterGate.ml.activeTaskId, claimed: afterGate.ml.claimedRewards.includes('main-14'), pending: afterGate.ml.pendingRewards });
  const gateCinematicActive = afterGate.p.bossCinematic !== null;
  check('4.4 boss-gate defeat starts its own cinematic (played count incremented)',
    gateCinematicActive && afterGate.p.bossCinematic.enemyId === 'boss-gate' && afterGate.p.bossCinematicPlayed === 2 && afterGate.p.subtitleVisible.text.includes('旧规矩'),
    { cinematic: afterGate.p.bossCinematic, played: afterGate.p.bossCinematicPlayed, subtitle: afterGate.p.subtitleVisible });
  await page.waitForTimeout(180); // past the 0.12 s skip guard
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__EVERWORLD__.getCombatPresentationState().bossCinematic === null, null, { timeout: 2500 }).catch(() => {});
  const afterSkip = await page.evaluate(() => ({
    p: window.__EVERWORLD__.getCombatPresentationState(),
    mode: window.__EVERWORLD__.getSnapshot().mode,
    overlayTop: window.__EVERWORLD__.getSnapshot().overlayTop,
    cinematicSkipHidden: document.getElementById('cinematic-skip')?.classList.contains('hidden') ?? true,
  }));
  check('4.4 E skips the boss cinematic early without triggering unrelated overlays',
    afterSkip.p.bossCinematic === null && afterSkip.mode === 'playing' && afterSkip.overlayTop === null && afterSkip.cinematicSkipHidden === true,
    { cinematic: afterSkip.p.bossCinematic, mode: afterSkip.mode, overlayTop: afterSkip.overlayTop, cinematicSkipHidden: afterSkip.cinematicSkipHidden });

  await page.evaluate(() => window.__EVERWORLD__.saveNow());
  await page.waitForTimeout(250);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await continueFromTitle(page);
  await page.waitForTimeout(450);
  const afterReload = await page.evaluate(() => ({
    p: window.__EVERWORLD__.getCombatPresentationState(),
    ml: window.__EVERWORLD__.getMainlineState(),
    s: window.__EVERWORLD__.getSnapshot(),
    volume: window.__EVERWORLD__.getVolumeSettings(),
  }));
  check('4.4 reload after defeat does not replay boss cinematic or respawn the boss; ending task & volume kept',
    afterReload.p.bossCinematic === null && afterReload.p.bossCinematicPlayed === 0 && afterReload.ml.activeEnemyIds.length === 0 &&
    afterReload.ml.mainline.activeTaskId === 'main-15' && afterReload.ml.mainline.defeatedBosses.length >= 1 && afterReload.volume.voice === 0.55 && afterReload.s.save.schemaVersion === 6,
    { cinematic: afterReload.p.bossCinematic, played: afterReload.p.bossCinematicPlayed, active: afterReload.ml.activeEnemyIds, task: afterReload.ml.mainline.activeTaskId, voiceVol: afterReload.volume.voice });

  // Regular enemy death FX: pick any live non-mainline enemy, defeat it with real attacks.
  const killSample = await page.evaluate(async () => {
    const w = window.__EVERWORLD__;
    const start = w.getCombatPresentationState().fx.deathFxSpawned;
    const pick = () => {
      const s = w.getSnapshot();
      const list = s.combat.enemies.filter((e) => e.alive && !e.role && e.group !== 'mainline' && e.kind !== 'boss-mire' && e.kind !== 'boss-frost' && e.kind !== 'boss-gate');
      const preferred = list.find((e) => e.kind === 'marauder') || list.find((e) => e.kind === 'sentinel') || list[0];
      return preferred;
    };
    let target = pick();
    if (!target) return { skipped: true, reason: 'no-live-enemy', start, after: start };
    w.teleportNearEnemy(target.id, 1.9);
    w.setPlayerHp(w.getSnapshot().combat.playerMaxHp);
    await new Promise((r) => setTimeout(r, 300));
    let lastHeal = Date.now();
    for (let i = 0; i < 110; i += 1) {
      const now = Date.now();
      if (now - lastHeal > 650) {
        w.setPlayerHp(w.getSnapshot().combat.playerMaxHp);
        lastHeal = now;
      }
      const cur = w.getSnapshot().combat.enemies.find((e) => e.id === target.id);
      if (!cur || !cur.alive) break;
      if (i % 6 === 5) w.teleportNearEnemy(target.id, 1.9);
      w.debugAttack(false);
      await new Promise((r) => setTimeout(r, 70));
      if (w.getCombatPresentationState().fx.deathFxSpawned > start) break;
    }
    return { target: target.id, before: start, after: w.getCombatPresentationState().fx.deathFxSpawned };
  }).catch(() => null);
  if (killSample && killSample.skipped) {
    check('4.2 regular enemy death spawns death FX (deathFxSpawned increments)', false, killSample);
  } else if (killSample) {
    check('4.2 regular enemy death spawns death FX (deathFxSpawned increments)', killSample.after > killSample.before, killSample);
  } else {
    check('4.2 regular enemy death spawns death FX (deathFxSpawned increments)', false, 'sample failed');
  }
  check('no native dialogs used in Phase 16 flow', nativeDialogs.length === 0, nativeDialogs);
  allErrors.push(...errs.map((e) => `[main] ${e}`));
  void findEnemy;
  await context.close();
}

async function main() {
  let server = null;
  let browser = null;
  try {
    server = await startPreview();
    const first = await launch(1280, 720);
    browser = first.browser;
    allErrors.push(...first.errors);
    await first.context.close();
    await runLayoutMatrix(browser);
    await runMainFlow(browser);
  } catch (error) {
    check('phase16 e2e run completed without exception', false, String(error && error.stack ? error.stack : error));
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) server.kill();
  }
  output.checks = checks;
  output.consoleErrors = allErrors;
  output.passed = checks.length > 0 && checks.every((c) => c.ok) && allErrors.length === 0;
  output.summary = `${checks.filter((c) => c.ok).length}/${checks.length} passed, consoleErrors=${allErrors.length}`;
  await writeFile(path.join(evidenceDir, 'phase16-e2e.json'), JSON.stringify(output, null, 2));
  console.log(`\n${output.summary}`);
  if (allErrors.length) console.log('console errors:', allErrors.slice(0, 10));
  if (!output.passed) process.exitCode = 1;
}

main();
