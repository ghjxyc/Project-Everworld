/* global window, document */
/**
 * Phase 16: live GitHub Pages probe for the v1.9.0 build.
 * Verifies deployment of combat presentation + voice infrastructure: v1.9.0 bundle,
 * voice manifest (131 clips) + sample MP3s return 200 with real audio bytes/mime,
 * voice UI DOM + volume sliders present, manifest ready at runtime, a keeper dialogue line
 * plays real voice with single-voice switching + X skip + stop on close, volume persisted
 * independently (SAVE_VERSION stays 6), real hit spawns combat FX, reload keeps voice setting,
 * 8 GLBs 200, graybox unpublished, no console/page errors. Automated browser probe only.
 * Usage: node scripts/pages-phase16-live-probe.mjs [url]
 */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(root, 'docs', 'evidence');
const url = process.argv[2] ?? 'https://ghjxyc.github.io/Project-Everworld/';
const executablePath = [
  process.env.EVERWORLD_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean).find((candidate) => existsSync(candidate));
if (!executablePath) {
  console.error('No Chromium-based browser found.');
  process.exit(1);
}

const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];
const abortedVoiceRequests = [];
const glbResponses = [];
const nativeDialogs = [];
const startedAt = new Date().toISOString();
let grayboxStatus;
let grayboxPublished = false;
try {
  const r = await fetch(new URL('graybox.html', url), { redirect: 'follow' });
  grayboxStatus = r.status;
  const body = await r.text();
  grayboxPublished = r.status === 200 && /graybox/i.test(body) && !body.includes('Project Everworld');
} catch { grayboxStatus = 0; }

// ---------- static asset probes (manifest + sample MP3s) ----------
const manifestUrl = new URL('audio/voice/manifest.json', url).href;
let manifestProbe = { status: 0, lines: 0, contentType: null, error: null };
const mp3Probes = [];
// GitHub Pages serves .mp3 as `audio/mp3` (unregistered alias) rather than `audio/mpeg`;
// browsers accept both, so require an audio/* MP3 media type and let in-page playback (keeperDialogueVoiced) prove decodability.
const isMp3AudioMime = (t) => /^audio\/(mpeg|mp3)\b/i.test(String(t || ''));
const fetchWithRetry = async (target) => {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try { return await fetch(target, { cache: 'no-store' }); } catch (err) { lastErr = err; await new Promise((r) => setTimeout(r, 400)); }
  }
  throw lastErr;
};
try {
  const res = await fetchWithRetry(manifestUrl);
  manifestProbe.status = res.status;
  manifestProbe.contentType = res.headers.get('content-type');
  const json = await res.json();
  manifestProbe.lines = Object.keys(json.lines ?? {}).length;
  const keys = Object.keys(json.lines ?? {});
  const pick = ['keeper', 'artisan', 'ranger', 'boss-mire'].map((sp) => keys.find((k) => json.lines[k].speaker === sp)).filter(Boolean);
  for (const key of pick) {
    const entry = json.lines[key];
    const mp3Url = new URL(`audio/voice/${entry.file}`, url).href;
    const r = await fetchWithRetry(mp3Url);
    const buf = await r.arrayBuffer();
    mp3Probes.push({
      key, file: entry.file, speaker: entry.speaker, status: r.status,
      contentType: r.headers.get('content-type'), bytes: buf.byteLength, manifestBytes: entry.bytes,
      magicOk: buf.byteLength > 4 && (String.fromCharCode(...new Uint8Array(buf.slice(0, 3))) === 'ID3' || (buf.byteLength > 2 && (new Uint8Array(buf)[0] & 0xff) === 0xff)),
      sha256FromManifest: entry.sha256 ? String(entry.sha256).slice(0, 12) : null,
    });
  }
} catch (err) {
  manifestProbe.error = String(err);
}

const browser = await chromium.launch({ executablePath, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('requestfailed', (r) => {
    const errText = r.failure()?.errorText ?? 'failed';
    // Skipping / closing a dialogue intentionally cancels the in-flight voice clip; Chromium reports that as
    // net::ERR_ABORTED. Record these separately (expected lifecycle) and keep every other failure as an error.
    if (/\/audio\/voice\/.*\.mp3(\?|$)/.test(r.url()) && errText === 'net::ERR_ABORTED') {
      abortedVoiceRequests.push(`${r.method()} ${r.url()}`);
      return;
    }
    failedRequests.push(`${r.method()} ${r.url()} :: ${errText}`);
  });
  page.on('dialog', async (d) => { nativeDialogs.push(`${d.type()}:${d.message()}`); await d.dismiss(); });
  page.on('response', (r) => {
    if (/\.glb(\?|$)/i.test(r.url())) glbResponses.push({ url: r.url(), status: r.status(), contentType: r.headers()['content-type'] ?? null });
  });
  const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());

  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const httpStatus = response?.status() ?? null;
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await page.waitForTimeout(500);
  await mkdir(evidenceDir, { recursive: true });
  await page.screenshot({ path: path.join(evidenceDir, 'phase16-pages-live-title.png') });
  const titleInfo = { title: await page.title(), mode: (await snap()).mode, schemaVersion: (await snap()).save?.schemaVersion ?? null };

  const bundleUrls = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /\.js(\?|$)/.test(n)));
  let bundleHasV190 = false;
  for (const u of bundleUrls) {
    let text = '';
    try {
      const res = await fetchWithRetry(u);
      text = await res.text();
    } catch { /* fall back to in-page fetch below */ }
    if (!text.includes('v1.9.0 正式结局')) {
      try {
        text = await page.evaluate(async (target) => {
          const r = await fetch(target, { cache: 'no-store' });
          return r.ok ? await r.text() : '';
        }, u);
      } catch { /* ignore individual bundle fetch errors */ }
    }
    if (text.includes('v1.9.0 正式结局')) { bundleHasV190 = true; break; }
  }

  await page.click('#btn-start');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 20_000 });
  if ((await snap()).mode === 'intro') {
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  }
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__EVERWORLD__.getVoiceState().manifestState === 'ready', null, { timeout: 10_000 }).catch(() => {});
  const voiceReady = await page.evaluate(() => window.__EVERWORLD__.getVoiceState());
  const dom = await page.evaluate(() => ({
    sliders: ['master', 'music', 'sfx', 'voice'].every((b) => Boolean(document.getElementById(`volume-${b}`))),
    skip: Boolean(document.getElementById('btn-voice-skip')),
    avatar: Boolean(document.getElementById('dialogue-avatar')),
    subtitle: Boolean(document.getElementById('subtitle-line')),
    cinematicSkip: Boolean(document.getElementById('cinematic-skip')),
    saveButtons: ['btn-save', 'btn-return-title', 'btn-resume'].every((id) => Boolean(document.getElementById(id))),
  }));

  // Volume persistence (independent localStorage key; save schema remains 6).
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'paused', null, { timeout: 4000 });
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    const el = document.getElementById('volume-voice');
    el.value = '55';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const afterSlider = await page.evaluate(() => ({
    settings: window.__EVERWORLD__.getVolumeSettings(),
    stored: JSON.parse(localStorage.getItem('everworld.settings.volume.v1') || 'null'),
    schema: window.__EVERWORLD__.getSnapshot().save?.schemaVersion ?? null,
  }));
  await page.screenshot({ path: path.join(evidenceDir, 'phase16-pages-live-pause.png') });
  await page.click('#btn-resume');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 3000 });

  // Keeper dialogue: real voice clip plays; X skips; Escape closes and stops voice.
  await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
  await page.waitForTimeout(450);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 5000 });
  await page.waitForTimeout(500);
  const dlg = await page.evaluate(() => ({
    text: window.__EVERWORLD__.getSnapshot().dialogue.text,
    voice: window.__EVERWORLD__.getVoiceState(),
    status: document.getElementById('dialogue-voice-status')?.dataset.state ?? '',
    statusText: document.getElementById('dialogue-voice-status')?.textContent ?? '',
    avatar: document.getElementById('dialogue-avatar')?.textContent ?? '',
    skipVisible: !document.getElementById('btn-voice-skip')?.classList.contains('hidden'),
  }));
  await page.screenshot({ path: path.join(evidenceDir, 'phase16-pages-live-dialogue.png') });
  await page.keyboard.press('KeyX');
  await page.waitForTimeout(180);
  const afterX = await page.evaluate(() => ({ v: window.__EVERWORLD__.getVoiceState(), open: window.__EVERWORLD__.getSnapshot().ui.dialogueOpen }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  const afterClose = await page.evaluate(() => ({ v: window.__EVERWORLD__.getVoiceState(), open: window.__EVERWORLD__.getSnapshot().ui.dialogueOpen }));

  // Real hit on a camp enemy produces combat FX + finite debug state.
  await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));
  await page.waitForTimeout(250);
  const hit = await page.evaluate(async () => {
    const w = window.__EVERWORLD__;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const s = w.getSnapshot();
    const t = s.combat.enemies.find((e) => e.alive && e.kind === 'marauder') || s.combat.enemies.find((e) => e.alive && !e.role && e.group !== 'mainline');
    if (!t) return { error: 'no-target' };
    w.teleportNearEnemy(t.id, 1.9);
    w.setPlayerHp(w.getSnapshot().combat.playerMaxHp);
    await sleep(360);
    const before = w.getCombatPresentationState();
    for (let i = 0; i < 20; i += 1) {
      if (i === 9) w.setPlayerHp(w.getSnapshot().combat.playerMaxHp);
      w.debugAttack(false);
      await sleep(70);
      const p = w.getCombatPresentationState();
      if (p.fx.burstsSpawned > before.fx.burstsSpawned) break;
    }
    const after = w.getCombatPresentationState();
    return { target: t.id, bursts: after.fx.burstsSpawned - before.fx.burstsSpawned, slashes: after.fx.slashesSpawned - before.fx.slashesSpawned, rings: after.fx.ringsSpawned - before.fx.ringsSpawned, impulse: after.impulseFramesApplied - before.impulseFramesApplied, hitStopPeak: after.hitStopPeak, quality: after.quality };
  });
  await page.screenshot({ path: path.join(evidenceDir, 'phase16-pages-live-hit.png') });

  // Save → reload → continue: voice volume persisted; gameplay restored; schema 6.
  await page.evaluate(() => window.__EVERWORLD__.saveNow());
  await page.waitForTimeout(350);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 60_000 });
  await page.waitForTimeout(300);
  await page.click('#btn-continue');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 20_000 });
  if ((await snap()).mode === 'intro') {
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  }
  await page.waitForTimeout(700);
  const restored = await page.evaluate(() => ({
    mode: window.__EVERWORLD__.getSnapshot().mode,
    schema: window.__EVERWORLD__.getSnapshot().save?.schemaVersion ?? null,
    volume: window.__EVERWORLD__.getVolumeSettings(),
    stored: JSON.parse(localStorage.getItem('everworld.settings.volume.v1') || 'null'),
  }));

  const expectedGlb = ['frostveil-observatory-arch.glb', 'frostveil-salt-spire.glb', 'mire-marauder.glb', 'npc-artisan.glb', 'npc-keeper.glb', 'traveler-rigged.glb', 'wetland-reed-cluster.glb', 'wetland-stone-lantern.glb'];
  const observedGlbNames = new Set(glbResponses.map((e) => e.url.split('/').pop()?.split('?')[0]));
  const missingGlb = expectedGlb.filter((n) => !observedGlbNames.has(n));
  if (missingGlb.length) {
    const fetched = await page.evaluate(async ({ base, names }) => {
      const out = [];
      for (const name of names) {
        try {
          const res = await fetch(new URL(`assets/models/${name}`, base), { cache: 'no-store' });
          out.push({ name, status: res.status, contentType: res.headers.get('content-type') });
        } catch (err) {
          out.push({ name, status: 0, contentType: null, error: String(err) });
        }
      }
      return out;
    }, { base: url, names: missingGlb });
    for (const item of fetched) glbResponses.push({ url: new URL(`assets/models/${item.name}`, url).href, status: item.status, contentType: item.contentType, fetchedByProbe: true });
  }
  const glbNames = glbResponses.map((e) => e.url.split('/').pop()?.split('?')[0]).sort();

  const checks = {
    httpOk: httpStatus === 200,
    noConsoleErrors: consoleErrors.length === 0,
    noPageErrors: pageErrors.length === 0,
    noFailedRequests: failedRequests.length === 0,
    noNativeDialogs: nativeDialogs.length === 0,
    titleMode: titleInfo.mode === 'title',
    bundleV190: bundleHasV190,
    manifestHttp200: manifestProbe.status === 200 && manifestProbe.lines === 131,
    sampleMp3Http200WithAudioMime: mp3Probes.length === 4 && mp3Probes.every((p) => p.status === 200 && isMp3AudioMime(p.contentType) && p.bytes === p.manifestBytes && p.bytes > 12000 && p.magicOk),
    voiceUiDomPresent: dom.sliders && dom.skip && dom.avatar && dom.subtitle && dom.cinematicSkip && dom.saveButtons,
    voiceManifestReady: voiceReady.manifestState === 'ready' && voiceReady.lineCount === 131,
    volumeSliderPersistsIndependently: afterSlider.settings.voice === 0.55 && afterSlider.stored?.voice === 0.55 && afterSlider.schema === 6,
    keeperDialogueVoiced: dlg.text.length > 0 && dlg.voice.state === 'playing' && dlg.status === 'playing' && dlg.statusText.length > 0 && dlg.avatar === '岑' && dlg.skipVisible,
    xSkipsVoiceWithoutAdvancing: afterX.v.state === 'idle' && afterX.v.currentKey === null && afterX.open === true,
    closeStopsVoice: afterClose.open === false && afterClose.v.currentKey === null && afterClose.v.state !== 'playing',
    realHitSpawnsCombatFx: Boolean(hit && !hit.error) && hit.bursts > 0 && hit.slashes > 0 && hit.rings > 0 && hit.impulse > 0 && hit.hitStopPeak > 0 && hit.hitStopPeak <= 0.09 && hit.quality === 'high',
    reloadRestoresWithV6AndVolume: restored.mode === 'playing' && restored.schema === 6 && restored.volume.voice === 0.55 && restored.stored?.voice === 0.55,
    glbHttp200AllEight: glbResponses.length >= 8 && glbResponses.every((e) => e.status === 200) && expectedGlb.every((n) => glbNames.includes(n)),
    grayboxNotPublished: !grayboxPublished,
  };
  const evidence = {
    phase: '16', url, startedAt, httpStatus, title: titleInfo.title, grayboxStatus, titleInfo, bundleUrls: bundleUrls.length, bundleHasV190,
    manifestProbe, mp3Probes, voiceReady, dom, afterSlider, dlg, afterX, afterClose, hit, restored, checks,
    glbResponses, consoleErrors, pageErrors, failedRequests, abortedVoiceRequests, nativeDialogs,
    screenshots: ['phase16-pages-live-title.png', 'phase16-pages-live-pause.png', 'phase16-pages-live-dialogue.png', 'phase16-pages-live-hit.png'],
    passed: Object.values(checks).every(Boolean),
  };
  await writeFile(path.join(evidenceDir, 'phase16-pages-live.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ passed: evidence.passed, failed: Object.entries(checks).filter(([, v]) => !v).map(([k]) => k), httpStatus, grayboxStatus, bundleHasV190, manifestProbe, mp3: mp3Probes.map((p) => ({ key: p.key, status: p.status, contentType: p.contentType, bytes: p.bytes, magicOk: p.magicOk })), voiceReady: { manifestState: voiceReady.manifestState, lineCount: voiceReady.lineCount }, dlg: { state: dlg.voice.state, status: dlg.status, avatar: dlg.avatar, skip: dlg.skipVisible }, hit, restored, glbCount: glbResponses.length, consoleErrors, pageErrors, failedRequests }, null, 2));
  if (!evidence.passed) process.exitCode = 1;
} finally {
  await browser.close();
}
