/* global window, document, getComputedStyle */
/**
 * Phase 15 automated browser verification (headless Edge).
 * Automated browser verification is NOT human playtesting.
 *
 * Covers: dialogue number keys + click arming, Esc/pause/resume input recovery,
 * gather with residual movement keys + stale prompt cleanup, unified opening
 * objective, objective compass + NPC nameplates, save/reload freshness after
 * pagehide, in-game restart confirmation (no window.confirm), title/HUD layout
 * at 640x400, 800x500, 1024x768, 1280x720 and 1920x1080.
 */
import path from 'node:path';
import { evidenceDir, startPreview, createRecorder, launchGame, snap, startNewGameFromIntro } from './phase13-common.mjs';

const { output, checks, check } = createRecorder('15-e2e');
const allErrors = [];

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

async function layoutCheck(page, label, kind) {
  const vp = { w: page.viewportSize().width, h: page.viewportSize().height };
  let sels;
  if (kind === 'title') {
    sels = ['.title-kicker', '.game-title', '.title-copy', '.title-actions', '#title-quality-picker', '.title-footer'];
  } else {
    sels = ['.locale-card', '.world-clock', '.objective-card', '.quest-tracker', '.minimap-shell', '.hud-actions', '.vital-card', '#interaction-prompt', '#tutorial-hint'];
  }
  const m = await measure(page, sels);
  const problems = [];
  const visible = Object.entries(m).filter(([k, v]) => k !== '__viewport' && v);
  for (const [name, rect] of visible) {
    if (!insideViewport(rect, m.__viewport)) problems.push(`${name} clipped (${Math.round(rect.left)},${Math.round(rect.top)}-${Math.round(rect.right)},${Math.round(rect.bottom)})`);
  }
  // Ignore the case where the tutorial hint is hidden.
  for (let i = 0; i < visible.length; i += 1) {
    for (let j = i + 1; j < visible.length; j += 1) {
      const [na, ra] = visible[i];
      const [nb, rb] = visible[j];
      if (kind === 'title') {
        // Title copy/kicker may sit above buttons freely; only interactive blocks must not collide.
        const interactive = new Set(['.title-actions', '#title-quality-picker', '.title-footer', '.game-title']);
        if (!interactive.has(na) || !interactive.has(nb)) continue;
      }
      const area = overlap(ra, rb);
      if (area > 0) problems.push(`${na} × ${nb} overlap ${area}px²`);
    }
  }
  // Hit-test the primary button.
  const buttonSel = kind === 'title' ? '#btn-start' : '#btn-hud-inventory';
  const clickable = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return { ok: false, reason: 'missing' };
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return { ok: false, reason: 'zero-size' };
    if (r.left < 0 || r.top < 0 || r.right > window.innerWidth || r.bottom > window.innerHeight) return { ok: false, reason: 'outside-viewport' };
    if (sel === '#btn-start') {
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { ok: hit === el || el.contains(hit), reason: String(hit?.id || hit?.className || hit?.tagName) };
    }
    return { ok: true, reason: 'n/a' };
  }, buttonSel);
  if (!clickable.ok) problems.push(`button ${buttonSel} not clickable (${clickable.reason})`);
  const detail = { viewport: `${vp.w}x${vp.h}`, sizes: Object.fromEntries(visible.map(([k, v]) => [k, `${Math.round(v.width)}x${Math.round(v.height)}@${Math.round(v.left)},${Math.round(v.top)}`])) };
  check(`layout ${label} (${vp.w}x${vp.h})`, problems.length === 0, problems.length ? { problems, ...detail } : detail);
  await page.screenshot({ path: path.join(evidenceDir, `phase15-${kind}-${vp.w}x${vp.h}.png`) });
}

async function runLayouts(browser) {
  for (const [w, h] of [[640, 400], [800, 500], [1024, 768], [1280, 720], [1920, 1080]]) {
    const context = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await context.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
    await page.waitForTimeout(1100); // let the loading fade-out finish before hit-testing
    await layoutCheck(page, 'title', 'title');
    await startNewGameFromIntro(page);
    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('wood-1'));
    await page.waitForTimeout(600);
    await layoutCheck(page, 'hud', 'hud');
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
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await startNewGameFromIntro(page);
  await page.waitForTimeout(250);

  // D: unified opening objective + compass + NPC nameplates
  const objective = await page.evaluate(() => ({
    card: document.getElementById('objective-title')?.textContent ?? '',
    tracker: document.getElementById('quest-tracker-title')?.textContent ?? '',
    compassHidden: document.getElementById('objective-compass')?.classList.contains('hidden') ?? true,
    compassLabel: document.getElementById('objective-compass-label')?.textContent ?? '',
  }));
  check('D1 opening objective card matches quest tracker (no dual goals)', objective.card === objective.tracker && objective.card.length > 0, objective);
  check('D2 objective compass visible with direction label at spawn', objective.compassHidden === false && objective.compassLabel.length > 0, objective);

  await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
  await page.waitForTimeout(450);
  const plates = await page.evaluate(() => Array.from(document.querySelectorAll('.npc-nameplate')).map((el) => ({
    hidden: el.classList.contains('hidden'),
    text: el.textContent ?? '',
    transform: el.style.transform,
  })));
  const visiblePlates = plates.filter((p) => !p.hidden);
  check('D3 NPC nameplate visible and legible near 岑岚', visiblePlates.some((p) => p.text.includes('岑岚')), visiblePlates);

  // C: gather while still holding W + tutorial hint cleanup + immediate HUD count
  // Dismiss the NPC note first; the next note waits out the cooldown, then the
  // resource prompt should surface the gather-specific note.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__EVERWORLD__.teleportToNode('wood-1'));
  await page.waitForTimeout(3000);
  const hintBefore = await page.evaluate(() => ({
    hidden: document.getElementById('tutorial-hint')?.classList.contains('hidden') ?? true,
    title: document.getElementById('tutorial-hint-title')?.textContent ?? '',
    text: document.getElementById('tutorial-hint-text')?.textContent ?? '',
    prompt: document.getElementById('interaction-text')?.textContent ?? '',
  }));
  check('C1 gather tutorial note matches resource prompt (prefers gather hint)', hintBefore.hidden === false && /采集|沉霜木|木/.test(`${hintBefore.title}${hintBefore.text}`), hintBefore);

  const beforeGather = await snap(page);
  const beforeUsed = beforeGather.inventory.usedSlots;
  const beforeTotal = beforeGather.life.totalGathered;
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(120);
  await page.keyboard.press('KeyE');
  const started = await page.waitForFunction(() => Boolean(window.__EVERWORLD__.getSnapshot().ui.gathering), null, { timeout: 2000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(180);
  await page.keyboard.up('KeyW');
  const afterPress = await snap(page);
  check('C2 E starts gather channel even while movement key is still held', started && afterPress.ui.gathering === 'wood-1', { started, gathering: afterPress.ui.gathering });
  const gathered = await page.waitForFunction((t) => window.__EVERWORLD__.getSnapshot().life.totalGathered > t, beforeTotal, { timeout: 6000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(250);
  const afterGather = await snap(page);
  const promptAfter = await page.evaluate(() => {
    const el = document.getElementById('interaction-prompt');
    return { hidden: el?.classList.contains('hidden') ?? true, disabled: el?.classList.contains('disabled') ?? false, text: document.getElementById('interaction-text')?.textContent ?? '' };
  });
  const hintAfter = await page.evaluate(() => document.getElementById('tutorial-hint')?.classList.contains('hidden') ?? true);
  const hudUsed = await page.evaluate(() => document.getElementById('btn-hud-inventory')?.textContent ?? '');
  check('C3 gather succeeds without repeated E presses', gathered && afterGather.life.totalGathered > beforeTotal, { gathered, beforeTotal, after: afterGather.life.totalGathered });
  check('C4 tutorial note cleared after harvest', hintAfter === true, { hintAfter });
  check('C5 stale E prompt gone; depleted node shows muted regen note', promptAfter.hidden === true || (promptAfter.disabled && promptAfter.text.includes('已采尽')), promptAfter);
  check('C6 HUD inventory count updates immediately after harvest', afterGather.inventory.usedSlots > beforeUsed && hudUsed.includes(String(afterGather.inventory.usedSlots)), { beforeUsed, after: afterGather.inventory.usedSlots, hudUsed });

  // A: dialogue number key + click arming + Esc pause + resume input
  await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
  await page.waitForTimeout(350);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 4000 });
  for (let i = 0; i < 14; i += 1) {
    const cur = await snap(page);
    if (cur.dialogue.isLastLine && (cur.dialogue.choices?.length ?? 0) > 0) break;
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(140);
  }
  const choiceInfo = await page.evaluate(() => Array.from(document.querySelectorAll('.dialogue-choice')).map((b) => ({ key: b.querySelector('.dialogue-choice-key')?.textContent ?? '', label: b.textContent ?? '' })));
  check('A1 dialogue choices show number key badges (1..n)', choiceInfo.length > 0 && choiceInfo[0].key === '1', choiceInfo.slice(0, 4));

  // Early TRUSTED mouse click (within arming delay) must be ignored; programmatic .click() used by QA scripts is exempt.
  const earlyBox = await page.evaluate(() => {
    const first = document.querySelector('.dialogue-choice');
    if (!first) return null;
    const r = first.getBoundingClientRect();
    const before = window.__EVERWORLD__.getSnapshot().dialogue;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, beforeText: before.text, beforeLine: before.lineIndex };
  });
  let earlyClickResult = { clicked: false };
  if (earlyBox) {
    await page.mouse.click(earlyBox.x, earlyBox.y);
    await page.waitForTimeout(70);
    const after = await snap(page);
    earlyClickResult = { clicked: true, beforeText: earlyBox.beforeText, afterText: after.dialogue.text, beforeLine: earlyBox.beforeLine, afterLine: after.dialogue.lineIndex, open: after.ui.dialogueOpen };
  }
  const earlyIgnored = earlyClickResult.clicked && earlyClickResult.open && earlyClickResult.afterText === earlyClickResult.beforeText && earlyClickResult.afterLine === earlyClickResult.beforeLine;
  check('A2 immediate trusted click right after choices render is ignored (no mis-select)', earlyIgnored, earlyClickResult);
  await page.waitForTimeout(320);

  // Number key 1 selects the first option.
  const beforeDigit = await snap(page);
  await page.keyboard.press('Digit1');
  await page.waitForTimeout(280);
  const afterDigit = await snap(page);
  const digitChanged = !afterDigit.ui.dialogueOpen || afterDigit.dialogue.text !== beforeDigit.dialogue.text || afterDigit.overlayTop !== beforeDigit.overlayTop;
  check('A3 Digit1 selects the first dialogue option', digitChanged, { beforeText: beforeDigit.dialogue.text, afterText: afterDigit.dialogue.text, open: afterDigit.ui.dialogueOpen });

  // Close any dialogue with Escape.
  for (let i = 0; i < 8; i += 1) {
    const cur = await snap(page);
    if (!cur.ui.dialogueOpen && cur.overlayTop !== 'dialogue') break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(160);
  }
  const closed = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  check('A4 dialogue closes cleanly with Escape', closed.ui.dialogueOpen === false && closed.overlayTop === null, { open: closed.ui.dialogueOpen, overlayTop: closed.overlayTop });

  // Escape must still pause the game right after dialogue closes.
  await page.waitForTimeout(280);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'paused', null, { timeout: 3000 }).catch(() => null);
  const paused = await snap(page);
  check('A5 Escape pauses the game after a dialogue ended', paused.mode === 'paused', { mode: paused.mode });

  // Resume: must stay playing (stale pause queue regression) and keep focus/WASD alive.
  const resumeFocusBefore = await page.evaluate(() => document.activeElement?.id ?? '');
  await page.click('#btn-resume');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 3000 });
  await page.waitForTimeout(420);
  const resumed = await snap(page);
  const focusAfter = await page.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName ?? '');
  check('A6 pause → resume stays playing (no stale pause re-trigger)', resumed.mode === 'playing', { mode: resumed.mode });
  check('A7 focus leaves the hidden pause button after resume', !['btn-resume', 'btn-save', 'btn-return-title'].includes(focusAfter), { before: resumeFocusBefore, after: focusAfter });

  const posBefore = await snap(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(450);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(120);
  const posAfter = await snap(page);
  const moved = Math.hypot(posAfter.player.x - posBefore.player.x, posAfter.player.z - posBefore.player.z);
  check('A8 keyboard movement works immediately after dialogue + resume', moved > 0.15, { moved: Number(moved.toFixed(3)) });
  const timeAfterMove = posAfter.worldTime.minuteOfDay;
  check('A9 world clock advances while playing after resume', timeAfterMove > posBefore.worldTime.minuteOfDay, { before: posBefore.worldTime.minuteOfDay, after: timeAfterMove });

  // B: pagehide sync flush — walk, reload immediately, continue, check no rollback.
  const preWalk = await snap(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(80);
  const preReload = await snap(page);
  const walked = preReload.stats && preReload.stats.distanceTraveled >= preWalk.stats.distanceTraveled;
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30000 });
  await page.click('#btn-continue');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 10000 });
  await page.waitForTimeout(500);
  const restored = await snap(page);
  const restoredDistance = restored.stats.distanceTraveled;
  const restoredMinuteOfDay = restored.worldTime.minuteOfDay;
  const restoredTotalMinutes = (restored.worldTime.day - 1) * 1440 + restoredMinuteOfDay;
  const preTotalMinutes = (preReload.worldTime.day - 1) * 1440 + preReload.worldTime.minuteOfDay;
  check('B1 reload immediately after walking keeps latest distance (no 50m→43m rollback)', walked && restoredDistance >= preReload.stats.distanceTraveled - 0.05, { pre: preReload.stats.distanceTraveled, restored: restoredDistance });
  check('B2 reload keeps world clock (no time rollback)', restoredTotalMinutes >= preTotalMinutes - 0.05, { pre: preTotalMinutes, restored: restoredTotalMinutes });
  check('B3 restored save keeps SAVE_VERSION 6', restored.save.schemaVersion === 6, { schema: restored.save.schemaVersion });

  // F: in-game restart confirmation replaces window.confirm
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30000 });
  await page.waitForTimeout(250);
  await page.click('#btn-start');
  await page.waitForTimeout(200);
  const confirmState = await page.evaluate(() => {
    const dialog = document.getElementById('confirm-dialog');
    return {
      visible: dialog ? !dialog.classList.contains('hidden') : false,
      title: document.getElementById('confirm-title')?.textContent ?? '',
      message: document.getElementById('confirm-message')?.textContent ?? '',
      okLabel: document.getElementById('btn-confirm-ok')?.textContent ?? '',
      cancelLabel: document.getElementById('btn-confirm-cancel')?.textContent ?? '',
      active: document.activeElement?.id ?? '',
      mode: window.__EVERWORLD__.getSnapshot().mode,
    };
  });
  check('F1 restart uses in-game confirm dialog (no native confirm)', confirmState.visible && nativeDialogs.length === 0, { ...confirmState, nativeDialogs });
  check('F2 confirm dialog explains consequences and defaults to cancel', /清除|覆盖|无法恢复/.test(confirmState.message) && confirmState.active === 'btn-confirm-cancel', confirmState);

  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const afterCancel = await page.evaluate(() => ({
    hidden: document.getElementById('confirm-dialog')?.classList.contains('hidden') ?? false,
    mode: window.__EVERWORLD__.getSnapshot().mode,
    hasContinue: !document.getElementById('btn-continue')?.classList.contains('hidden'),
  }));
  check('F3 Escape cancels confirm and preserves the save', afterCancel.hidden && afterCancel.mode === 'title' && afterCancel.hasContinue, afterCancel);

  await page.click('#btn-start');
  await page.waitForTimeout(180);
  await page.click('#btn-confirm-ok');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 4000 }).catch(() => null);
  const afterConfirm = await page.evaluate(() => ({ mode: window.__EVERWORLD__.getSnapshot().mode, hidden: document.getElementById('confirm-dialog')?.classList.contains('hidden') }));
  check('F4 confirming starts a new journey (intro) and closes the dialog', afterConfirm.mode === 'intro' && afterConfirm.hidden, afterConfirm);

  allErrors.push(...errs.map((e) => `[main] ${e}`));
  await context.close();
}

async function main() {
  let server = null;
  let browser = null;
  try {
    server = await startPreview();
    const first = await launchGame({ width: 1280, height: 720 });
    browser = first.browser;
    allErrors.push(...first.errors);
    await first.context.close();
    await runLayouts(browser);
    await runMainFlow(browser);
  } catch (error) {
    check('phase15 e2e run completed without exception', false, String(error && error.stack ? error.stack : error));
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) server.kill();
  }
  await writeOutput();
  if (!checks.every((c) => c.ok) || allErrors.length > 0) process.exitCode = 1;
}

async function writeOutput() {
  const { writeFile } = await import('node:fs/promises');
  output.checks = checks;
  output.consoleErrors = allErrors;
  output.passed = checks.length > 0 && checks.every((c) => c.ok) && allErrors.length === 0;
  output.summary = `${checks.filter((c) => c.ok).length}/${checks.length} passed, consoleErrors=${allErrors.length}`;
  await writeFile(path.join(evidenceDir, 'phase15-e2e.json'), JSON.stringify(output, null, 2));
  console.log(`\n${output.summary}`);
  if (allErrors.length) console.log('console errors:', allErrors.slice(0, 10));
}

main();
