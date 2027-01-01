/* global window */
/**
 * v1.10.0 automated browser verification for looping BGM (headless Edge).
 * Automated browser verification is NOT human listening (KI-54 stays open).
 *
 * Covers: manifest load + title track auto-start/fade-in, real MP3 fetch,
 * crossfade to the region track after leaving the title, duck while a voice
 * line plays and restore after closing dialogue, pause keeps the track,
 * return to title switches back to the title track.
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
  startNewGameFromIntro,
  openNpcDialogue,
  closeDialogue,
} from './phase13-common.mjs';

const { output, checks, check } = createRecorder('v1.10-music');
const allErrors = [];

const musicState = (page) => page.evaluate(() => window.__EVERWORLD__.getMusicState());
const voiceState = (page) => page.evaluate(() => window.__EVERWORLD__.getVoiceState());

async function resourceLoaded(page, file) {
  return page.evaluate((needle) => {
    const list = performance.getEntriesByType('resource');
    const hit = list.find((entry) => entry.name.includes(needle));
    if (!hit) return null;
    return { name: hit.name, initiatorType: hit.initiatorType, transferSize: hit.transferSize, duration: Math.round(hit.duration) };
  }, file);
}

async function main() {
  let server = null;
  let browser = null;
  try {
    server = await startPreview();
    browser = await chromium.launch({
      headless: true,
      executablePath: edge,
      args: ['--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required'],
    });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    page.on('pageerror', (e) => allErrors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') allErrors.push(m.text()); });
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });

    // 1) manifest + title track start
    await page.waitForFunction(() => {
      const m = window.__EVERWORLD__.getMusicState();
      return m.manifestState === 'ready' && m.active === 'title';
    }, null, { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(700);
    // play() resolves asynchronously (media load/decode); give it a moment before sampling state.
    await page.waitForFunction(() => {
      const m = window.__EVERWORLD__.getMusicState();
      return m.state === 'playing' || m.state === 'blocked' || m.errors > 0;
    }, null, { timeout: 8_000 }).catch(() => {});
    const title1 = await musicState(page);
    check('music manifest ready with 6 tracks; title track requested + active on title screen',
      title1.manifestState === 'ready' && title1.trackCount === 6 && title1.requested === 'title' && title1.active === 'title' && title1.errors === 0,
      title1);
    check('title track is playing (or autoplay-blocked) with fade-in in progress',
      ['playing', 'blocked'].includes(title1.state) && title1.level > 0 && ['in', 'hold'].includes(title1.phase),
      title1);

    // 2) fade-in completes to hold
    await page.waitForFunction(() => {
      const m = window.__EVERWORLD__.getMusicState();
      return m.phase === 'hold' && m.level >= 0.99;
    }, null, { timeout: 8_000 }).catch(() => {});
    const titleHold = await musicState(page);
    check('fade-in reaches full level and holds', titleHold.phase === 'hold' && titleHold.level >= 0.99 && titleHold.state === 'playing', titleHold);
    const titleRes = await resourceLoaded(page, 'audio/music/title.mp3');
    check('title.mp3 fetched over the network by an audio request', Boolean(titleRes) && titleRes.transferSize > 0 && /audio/i.test(titleRes.initiatorType), titleRes);
    await page.screenshot({ path: path.join(evidenceDir, 'v1.10-music-title.png') });

    // 3) leave title → region track with crossfade
    const beforeSwitch = await musicState(page);
    await startNewGameFromIntro(page);
    await page.waitForFunction(() => {
      const m = window.__EVERWORLD__.getMusicState();
      return m.requested === 'xinglan' && m.active === 'xinglan';
    }, null, { timeout: 8_000 }).catch(() => {});
    await page.waitForFunction(() => {
      const m = window.__EVERWORLD__.getMusicState();
      return m.phase === 'hold' && m.level >= 0.99;
    }, null, { timeout: 8_000 }).catch(() => {});
    const afterSwitch = await musicState(page);
    check('entering the world switches request to region track xinglan and completes fade-in',
      afterSwitch.requested === 'xinglan' && afterSwitch.active === 'xinglan' && afterSwitch.phase === 'hold' && afterSwitch.level >= 0.99 &&
      afterSwitch.state === 'playing' && afterSwitch.switches >= beforeSwitch.switches + 1,
      { before: beforeSwitch, after: afterSwitch });
    const xinglanRes = await resourceLoaded(page, 'audio/music/xinglan.mp3');
    check('xinglan.mp3 fetched over the network by an audio request', Boolean(xinglanRes) && xinglanRes.transferSize > 0, xinglanRes);

    // 4) voice playback ducks the music; closing dialogue restores it
    await openNpcDialogue(page, 'keeper');
    await page.waitForTimeout(450);
    const during = { music: await musicState(page), voice: await voiceState(page) };
    check('music duck state follows voice playback while dialogue voice is active',
      during.music.ducked === (during.voice.state === 'playing'),
      { ducked: during.music.ducked, voice: during.voice.state, track: during.music.active });
    await page.screenshot({ path: path.join(evidenceDir, 'v1.10-music-ducked.png') });
    await closeDialogue(page);
    await page.waitForTimeout(350);
    const afterClose = { music: await musicState(page), voice: await voiceState(page) };
    check('closing dialogue stops voice and restores music (not ducked)',
      afterClose.voice.state !== 'playing' && afterClose.music.ducked === false && afterClose.music.active === 'xinglan',
      { ducked: afterClose.music.ducked, voice: afterClose.voice.state, track: afterClose.music.active });

    // 5) pause keeps the region track playing (deliberate: no track for pause)
    await page.waitForTimeout(200);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'paused', null, { timeout: 4000 });
    await page.waitForTimeout(300);
    const paused = await musicState(page);
    check('paused menu keeps region track requested and active (no switch, still playing)',
      paused.requested === 'xinglan' && paused.active === 'xinglan' && paused.state === 'playing' && paused.switches === afterSwitch.switches,
      paused);

    // 6) return to title → title track again
    await page.click('#btn-return-title');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 10_000 });
    await page.waitForFunction(() => {
      const m = window.__EVERWORLD__.getMusicState();
      return m.active === 'title' && m.phase === 'hold' && m.level >= 0.99;
    }, null, { timeout: 10_000 }).catch(() => {});
    const backTitle = await musicState(page);
    check('returning to title crossfades back to the title track',
      backTitle.requested === 'title' && backTitle.active === 'title' && backTitle.phase === 'hold' &&
      backTitle.state === 'playing' && backTitle.switches >= afterSwitch.switches + 1,
      backTitle);
    check('no music errors during the whole flow', backTitle.errors === 0 && !backTitle.lastError, backTitle);

    output.finalState = backTitle;
    output.consoleErrors = allErrors;
    await context.close();
  } catch (error) {
    check('music e2e run completed without exception', false, String(error && error.stack ? error.stack : error));
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) server.kill();
  }
  output.checks = checks;
  output.consoleErrors = allErrors;
  output.passed = checks.length > 0 && checks.every((c) => c.ok) && allErrors.length === 0;
  output.summary = `${checks.filter((c) => c.ok).length}/${checks.length} passed, consoleErrors=${allErrors.length}`;
  await writeFile(path.join(evidenceDir, 'v1.10-music-e2e.json'), JSON.stringify(output, null, 2));
  console.log(`\n${output.summary}`);
  if (!output.passed) process.exitCode = 1;
}

main();
