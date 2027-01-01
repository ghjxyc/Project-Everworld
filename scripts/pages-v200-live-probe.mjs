/* global window, document */
/**
 * v2.0.0: live GitHub Pages probe for the formal launch build.
 * Verifies deployment of the v2.0.0 release: bundle carries the v2.0.0 ending label,
 * title meta description / og:image / footer copy (no Phase 16 dev text) and feedback link,
 * release docs served from Pages (LICENSE, CONTENT-LICENSE.md, THIRD_PARTY_NOTICES.md,
 * PRIVACY.md, RELEASE_NOTES_v2.0.0.md, og-cover.png), plus the full v1.10.0 runtime checks:
 * voice manifest (131 clips, backend kokoro-82m-v1.1-zh) + sample MP3s, music manifest
 * (6 tracks) + all 6 MP3s with audio bytes/mime/ID3 magic and manifest byte sizes, title
 * BGM auto-start/fade, region crossfade, keeper voice + music duck, X skip, reload schema 6,
 * graybox unpublished, no console/page errors. Automated browser probe only.
 *
 * Usage: node scripts/pages-v200-live-probe.mjs [url]
 * Behind a local proxy: PROBE_PROXY=http://127.0.0.1:10808 node scripts/pages-v200-live-probe.mjs
 * (browser and asset checks all go through the same proxy; Node 22's built-in fetch ignores
 *  HTTPS_PROXY, so asset checks use Chromium's request context instead.)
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
const proxyServer = process.env.PROBE_PROXY ?? process.env.HTTPS_PROXY ?? process.env.HTTP_PROXY ?? '';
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
const abortedAudioRequests = [];
const nativeDialogs = [];
const startedAt = new Date().toISOString();
const isMp3AudioMime = (t) => /^audio\/(mpeg|mp3)\b/i.test(String(t || ''));
const isId3 = (buf) => buf.byteLength > 4 && String.fromCharCode(...new Uint8Array(buf.slice(0, 3))) === 'ID3';

const browser = await chromium.launch({
  executablePath,
  headless: true,
  ...(proxyServer ? { proxy: { server: proxyServer } } : {}),
  args: ['--autoplay-policy=no-user-gesture-required'],
});
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('requestfailed', (r) => {
    const errText = r.failure()?.errorText ?? 'failed';
    // Skipping a dialogue or crossfading a track intentionally cancels an in-flight audio request;
    // Chromium reports that as net::ERR_ABORTED. Record separately, keep every other failure an error.
    if (/\/audio\/(voice|music)\/.*\.mp3(\?|$)/.test(r.url()) && errText === 'net::ERR_ABORTED') {
      abortedAudioRequests.push(`${r.method()} ${r.url()}`);
      return;
    }
    failedRequests.push(`${r.method()} ${r.url()} :: ${errText}`);
  });
  page.on('dialog', async (d) => { nativeDialogs.push(`${d.type()}:${d.message()}`); await d.dismiss(); });

  // Asset checks go through Chromium's request context so they share the browser proxy.
  const httpGet = async (target) => {
    let lastErr;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const res = await context.request.get(target, { failOnStatusCode: false, timeout: 45_000 });
        // GitHub Pages occasionally answers 503 through the proxy under burst traffic; retry before giving up.
        if (res.status() >= 500 && attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
          continue;
        }
        const buf = await res.body();
        const headers = res.headers();
        return { status: res.status(), contentType: headers['content-type'] ?? null, buf };
      } catch (err) {
        lastErr = err;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
    throw lastErr;
  };

  let grayboxStatus;
  let grayboxPublished = false;
  try {
    const r = await httpGet(new URL('graybox.html', url).href);
    grayboxStatus = r.status;
    const body = r.buf.toString('utf8');
    grayboxPublished = r.status === 200 && /graybox/i.test(body) && !body.includes('Project Everworld');
  } catch { grayboxStatus = 0; }

  // ---------- static asset probes ----------
  const voiceProbe = { status: 0, lines: 0, backend: null, contentType: null, error: null };
  const voiceMp3 = [];
  try {
    const res = await httpGet(new URL('audio/voice/manifest.json', url).href);
    voiceProbe.status = res.status;
    voiceProbe.contentType = res.contentType;
    const json = JSON.parse(res.buf.toString('utf8'));
    voiceProbe.backend = json.backend ?? null;
    voiceProbe.lines = Object.keys(json.lines ?? {}).length;
    const keys = Object.keys(json.lines ?? {});
    const pick = ['keeper', 'artisan', 'ranger', 'boss-mire'].map((sp) => keys.find((k) => json.lines[k].speaker === sp)).filter(Boolean);
    for (const key of pick) {
      const entry = json.lines[key];
      const r = await httpGet(new URL(`audio/voice/${entry.file}`, url).href);
      voiceMp3.push({
        key, file: entry.file, status: r.status, contentType: r.contentType,
        bytes: r.buf.byteLength, manifestBytes: entry.bytes, magicOk: isId3(r.buf),
      });
    }
  } catch (err) {
    voiceProbe.error = String(err);
  }

  const musicProbe = { status: 0, tracks: 0, backend: null, license: null, baseUrl: null, totalBytes: 0, contentType: null, ids: [], error: null };
  const musicFiles = [];
  try {
    const res = await httpGet(new URL('audio/music/manifest.json', url).href);
    musicProbe.status = res.status;
    musicProbe.contentType = res.contentType;
    const json = JSON.parse(res.buf.toString('utf8'));
    musicProbe.tracks = Object.keys(json.tracks ?? {}).length;
    musicProbe.ids = Object.keys(json.tracks ?? {});
    musicProbe.backend = json.backend ?? null;
    musicProbe.license = json.license ?? null;
    musicProbe.baseUrl = json.baseUrl ?? null;
    for (const id of musicProbe.ids) {
      const entry = json.tracks[id];
      const r = await httpGet(new URL(`audio/music/${entry.file}`, url).href);
      musicProbe.totalBytes += r.buf.byteLength;
      musicFiles.push({
        id, file: entry.file, status: r.status, contentType: r.contentType,
        bytes: r.buf.byteLength, manifestBytes: entry.bytes, manifestDur: entry.dur, magicOk: isId3(r.buf),
      });
    }
  } catch (err) {
    musicProbe.error = String(err);
  }

  // Release / compliance docs must be served from Pages next to the game.
  const docsProbe = {};
  for (const name of ['LICENSE', 'CONTENT-LICENSE.md', 'THIRD_PARTY_NOTICES.md', 'PRIVACY.md', 'RELEASE_NOTES_v2.0.0.md', 'og-cover.png']) {
    try {
      const r = await httpGet(new URL(name, url).href);
      docsProbe[name] = { status: r.status, contentType: r.contentType, bytes: r.buf.byteLength, text: name.endsWith('.png') ? '' : r.buf.toString('utf8') };
    } catch (err) {
      docsProbe[name] = { status: 0, contentType: null, bytes: 0, text: '', error: String(err) };
    }
  }

  const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  const musicState = () => page.evaluate(() => window.__EVERWORLD__.getMusicState());

  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  const httpStatus = response?.status() ?? null;
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 90_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await mkdir(evidenceDir, { recursive: true });
  const titleInfo = {
    title: await page.title(),
    mode: (await snap()).mode,
    schemaVersion: (await snap()).save?.schemaVersion ?? null,
    metaDescription: await page.evaluate(() => document.querySelector('meta[name="description"]')?.getAttribute('content') ?? ''),
    ogImage: await page.evaluate(() => document.querySelector('meta[property="og:image"]')?.getAttribute('content') ?? ''),
    footerText: await page.evaluate(() => document.querySelector('.title-footer')?.textContent?.replace(/\s+/g, ' ').trim() ?? ''),
    feedbackHref: await page.evaluate(() => document.querySelector('.title-footer a')?.getAttribute('href') ?? ''),
  };

  // Title BGM: manifest ready, title track active, fades in to full level.
  await page.waitForFunction(() => {
    const m = window.__EVERWORLD__.getMusicState();
    return m.manifestState === 'ready' && m.active === 'title' && m.phase === 'hold' && m.level >= 0.99 && m.state === 'playing';
  }, null, { timeout: 20_000 }).catch(() => {});
  const titleMusic = await musicState();
  await page.screenshot({ path: path.join(evidenceDir, 'v200-pages-live-title.png') });

  const bundleUrls = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /\/assets\/main-[^/]+\.js(\?|$)/.test(n)));
  let bundleHasV200 = false;
  for (const u of bundleUrls) {
    try {
      const r = await httpGet(u);
      if (r.status === 200 && r.buf.toString('utf8').includes('v2.0.0 正式版')) { bundleHasV200 = true; break; }
    } catch { /* ignore individual bundle fetch errors */ }
  }

  await page.click('#btn-start');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 20_000 });
  if ((await snap()).mode === 'intro') {
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  }
  await page.waitForFunction(() => {
    const m = window.__EVERWORLD__.getMusicState();
    return m.active === 'xinglan' && m.phase === 'hold' && m.level >= 0.99;
  }, null, { timeout: 12_000 }).catch(() => {});
  await page.waitForFunction(() => window.__EVERWORLD__.getVoiceState().manifestState === 'ready', null, { timeout: 10_000 }).catch(() => {});
  const playMusic = await musicState();
  const voiceReady = await page.evaluate(() => window.__EVERWORLD__.getVoiceState());

  // Keeper dialogue: voice plays and ducks the music; X skips; Escape closes and restores music.
  await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
  await page.waitForTimeout(450);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 5000 });
  await page.waitForTimeout(550);
  const dlg = await page.evaluate(() => ({
    text: window.__EVERWORLD__.getSnapshot().dialogue.text,
    voice: window.__EVERWORLD__.getVoiceState(),
    music: window.__EVERWORLD__.getMusicState(),
    status: document.getElementById('dialogue-voice-status')?.dataset.state ?? '',
    avatar: document.getElementById('dialogue-avatar')?.textContent ?? '',
  }));
  await page.screenshot({ path: path.join(evidenceDir, 'v200-pages-live-dialogue.png') });
  await page.keyboard.press('KeyX');
  await page.waitForTimeout(200);
  const afterX = await page.evaluate(() => ({ v: window.__EVERWORLD__.getVoiceState(), open: window.__EVERWORLD__.getSnapshot().ui.dialogueOpen }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
  const afterClose = await page.evaluate(() => ({ v: window.__EVERWORLD__.getVoiceState(), m: window.__EVERWORLD__.getMusicState(), open: window.__EVERWORLD__.getSnapshot().ui.dialogueOpen }));

  // Save → reload → continue: gameplay restored, schema 6, region music returns.
  await page.evaluate(() => window.__EVERWORLD__.saveNow());
  await page.waitForTimeout(350);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 90_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 90_000 });
  await page.click('#btn-continue');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 20_000 });
  if ((await snap()).mode === 'intro') {
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  }
  await page.waitForFunction(() => {
    const m = window.__EVERWORLD__.getMusicState();
    return m.active === 'xinglan' && m.phase === 'hold' && m.level >= 0.99;
  }, null, { timeout: 12_000 }).catch(() => {});
  const restored = await page.evaluate(() => ({
    mode: window.__EVERWORLD__.getSnapshot().mode,
    schema: window.__EVERWORLD__.getSnapshot().save?.schemaVersion ?? null,
    music: window.__EVERWORLD__.getMusicState(),
    voice: window.__EVERWORLD__.getVoiceState(),
  }));

  const checks = {
    httpOk: httpStatus === 200,
    noConsoleErrors: consoleErrors.length === 0,
    noPageErrors: pageErrors.length === 0,
    noFailedRequests: failedRequests.length === 0,
    noNativeDialogs: nativeDialogs.length === 0,
    titleMode: titleInfo.mode === 'title',
    bundleHasV200: bundleHasV200,
    titleMetaAndFooter: titleInfo.metaDescription.includes('v2.0.0 正式版') && titleInfo.ogImage.endsWith('/og-cover.png') && titleInfo.footerText.includes('v2.0.0 正式版') && !titleInfo.footerText.includes('Phase 16') && titleInfo.feedbackHref.includes('github.com/ghjxyc/Project-Everworld/issues'),
    releaseDocsServed: docsProbe['LICENSE'].status === 200 && docsProbe['LICENSE'].text.includes('MIT License')
      && docsProbe['CONTENT-LICENSE.md'].status === 200 && docsProbe['CONTENT-LICENSE.md'].text.includes('保留所有权利')
      && docsProbe['THIRD_PARTY_NOTICES.md'].status === 200 && docsProbe['THIRD_PARTY_NOTICES.md'].text.includes('three.js authors') && docsProbe['THIRD_PARTY_NOTICES.md'].text.includes('Kokoro') && docsProbe['THIRD_PARTY_NOTICES.md'].text.includes('ACE-Step')
      && docsProbe['PRIVACY.md'].status === 200 && docsProbe['PRIVACY.md'].text.includes('不收集')
      && docsProbe['RELEASE_NOTES_v2.0.0.md'].status === 200 && docsProbe['RELEASE_NOTES_v2.0.0.md'].text.includes('v2.0.0 正式版')
      && docsProbe['og-cover.png'].status === 200 && docsProbe['og-cover.png'].bytes > 100000,
    titleBgmPlaysAndFadesIn: titleMusic.manifestState === 'ready' && titleMusic.trackCount === 6 && titleMusic.requested === 'title' && titleMusic.active === 'title' && titleMusic.state === 'playing' && titleMusic.phase === 'hold' && titleMusic.level >= 0.99 && titleMusic.errors === 0,
    regionBgmAfterEnteringWorld: playMusic.requested === 'xinglan' && playMusic.active === 'xinglan' && playMusic.state === 'playing' && playMusic.phase === 'hold' && playMusic.switches >= 2,
    voiceManifestKokoro131: voiceProbe.status === 200 && voiceProbe.lines === 131 && voiceProbe.backend === 'kokoro-82m-v1.1-zh' && voiceReady.manifestState === 'ready' && voiceReady.lineCount === 131,
    voiceMp3sOk: voiceMp3.length === 4 && voiceMp3.every((p) => p.status === 200 && isMp3AudioMime(p.contentType) && p.bytes === p.manifestBytes && p.bytes > 12000 && p.magicOk),
    musicManifestSixTracks: musicProbe.status === 200 && musicProbe.tracks === 6 && musicProbe.baseUrl === './audio/music/' && musicProbe.ids.join(',') === 'title,xinglan,wetland,frostveil,boss,ending',
    musicMp3sOk: musicFiles.length === 6 && musicFiles.every((p) => p.status === 200 && isMp3AudioMime(p.contentType) && p.bytes === p.manifestBytes && p.bytes > 300000 && p.magicOk),
    musicBudgetUnder32MB: musicProbe.totalBytes > 2_500_000 && musicProbe.totalBytes <= 3_200_000,
    keeperVoicePlaysAndDucksMusic: dlg.text.length > 0 && dlg.voice.state === 'playing' && dlg.status === 'playing' && dlg.avatar === '岑' && dlg.music.ducked === true && dlg.music.state === 'playing',
    xSkipsVoiceWithoutAdvancing: afterX.v.state === 'idle' && afterX.v.currentKey === null && afterX.open === true,
    closeRestoresMusic: afterClose.open === false && afterClose.v.state !== 'playing' && afterClose.m.ducked === false && afterClose.m.active === 'xinglan',
    reloadRestoresWithSchema6AndRegionMusic: restored.mode === 'playing' && restored.schema === 6 && restored.music.active === 'xinglan' && restored.music.state === 'playing' && restored.voice.manifestState === 'ready',
    grayboxNotPublished: !grayboxPublished,
  };
  const evidence = {
    phase: 'v2.0.0-release', url, startedAt, httpStatus, grayboxStatus, titleInfo, bundleUrls: bundleUrls.length, bundleHasV200,
    docs: Object.fromEntries(Object.entries(docsProbe).map(([k, v]) => [k, { status: v.status, contentType: v.contentType, bytes: v.bytes }])),
    voiceProbe, voiceMp3, musicProbe, musicFiles, titleMusic, playMusic, voiceReady, dlg, afterX, afterClose, restored, checks,
    consoleErrors, pageErrors, failedRequests, abortedAudioRequests, nativeDialogs,
    screenshots: ['v200-pages-live-title.png', 'v200-pages-live-dialogue.png'],
    passed: Object.values(checks).every(Boolean),
  };
  await writeFile(path.join(evidenceDir, 'v200-pages-live.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({
    passed: evidence.passed,
    failed: Object.entries(checks).filter(([, v]) => !v).map(([k]) => k),
    httpStatus, grayboxStatus, bundleHasV200,
    titleMusic: { state: titleMusic.state, active: titleMusic.active, phase: titleMusic.phase, level: titleMusic.level },
    playMusic: { state: playMusic.state, active: playMusic.active, switches: playMusic.switches },
    voiceProbe, musicProbe,
    musicFiles: musicFiles.map((p) => ({ id: p.id, status: p.status, contentType: p.contentType, bytes: p.bytes, magicOk: p.magicOk })),
    dlg: { voice: dlg.voice.state, ducked: dlg.music.ducked, avatar: dlg.avatar },
    restored: { mode: restored.mode, schema: restored.schema, music: restored.music.active },
    consoleErrors, pageErrors, failedRequests,
  }, null, 2));
  if (!evidence.passed) process.exitCode = 1;
} finally {
  await browser.close();
}
