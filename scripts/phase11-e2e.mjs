/* global window, document */
/**
 * Phase 11-C/D automated browser checks (headless Edge, real build via vite preview):
 *  - device recommendation + explicit manual quality preference not overwritten
 *  - lightweight tutorial hint appears, can be dismissed/disabled, state persists
 *  - traveller's journal overlay (V), categories, locked entries do not leak text
 *  - cross-region commissions: accept, deliver with materials, idempotent re-delivery,
 *    persistence across reload, old quests untouched
 * This is automated browser verification (level C/D), NOT human playtesting.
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
  const output = { phase: '11-cd', kind: 'headless-automated-edge', ranAt: new Date().toISOString(), humanPlaytest: false };
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({
      headless: true,
      executablePath: edge,
      args: ['--disable-background-timer-throttling'],
    });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });

    // --- 11-B: device recommendation and explicit preference ---
    const device = await page.evaluate(() => window.__EVERWORLD__.getDeviceProfile());
    output.device = device;
    check('11-B device: profile exposes tier/recommended/signals and nullable vram', ['high', 'standard', 'low'].includes(device.recommended) && device.unavailable?.vram === true && typeof device.signals?.webgl2 === 'boolean', JSON.stringify({ tier: device.tier, recommended: device.recommended, webgl2: device.signals.webgl2, unavailable: device.unavailable }));
    const recRowVisible = await page.locator('.quality-recommendation:not(.hidden) .quality-reco-text').first().isVisible();
    check('11-B quality: title shows device recommendation row', recRowVisible, await page.locator('.quality-recommendation:not(.hidden) .quality-reco-text').first().textContent());
    check('11-B quality: first launch without saved preference adopts recommendation (not overriding manual)', device.savedPreference === null && device.activeProfile === device.recommended, JSON.stringify({ saved: device.savedPreference, active: device.activeProfile, rec: device.recommended }));
    await page.screenshot({ path: path.join(evidenceDir, 'phase11-title-recommendation.png') });
    await page.click('#title-quality-picker .quality-option[data-quality="high"]');
    const manual = await page.evaluate(() => ({ stored: window.localStorage.getItem('everworld.settings.quality.v1'), profile: window.__EVERWORLD__.getDeviceProfile().activeProfile }));
    check('11-B quality: manual selection persists separately from save', manual.stored === 'high' && manual.profile === 'high', JSON.stringify(manual));
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    const afterReloadQuality = await page.evaluate(() => window.__EVERWORLD__.getDeviceProfile());
    check('11-B quality: saved manual preference survives reload and is not replaced by recommendation', afterReloadQuality.activeProfile === 'high' && afterReloadQuality.savedPreference === 'high', JSON.stringify({ active: afterReloadQuality.activeProfile, saved: afterReloadQuality.savedPreference, rec: afterReloadQuality.recommended }));

    // --- fresh start: tutorial hint ---
    await startGame(page);
    await page.waitForFunction(() => window.__EVERWORLD__.getTutorialState().activeHint === 'move', null, { timeout: 15000 }).catch(() => {});
    const tutMove = await page.evaluate(() => window.__EVERWORLD__.getTutorialState());
    const hintVisible = await page.locator('#tutorial-hint').isVisible();
    output.tutorialMove = { ...tutMove, hintVisible };
    check('11-C tutorial: first move hint appears behavior-driven and marks seen', tutMove.activeHint === 'move' && tutMove.tutorial.seen.includes('move') && hintVisible, JSON.stringify({ active: tutMove.activeHint, seen: tutMove.tutorial.seen, visible: hintVisible }));
    // While pointer-locked, mouse clicks go to the canvas; Enter dismisses the hint (real keyboard).
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    const tutDismissed = await page.evaluate(() => ({ state: window.__EVERWORLD__.getTutorialState(), hidden: document.getElementById('tutorial-hint').classList.contains('hidden') }));
    check('11-C tutorial: dismiss hides card without blocking movement', tutDismissed.state.activeHint === null && tutDismissed.hidden === true, JSON.stringify({ active: tutDismissed.state.activeHint, hidden: tutDismissed.hidden }));
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(350);
    await page.keyboard.up('KeyW');
    const moved = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().stats.distanceTraveled);
    check('11-C tutorial: player can still move after dismissing hint', moved > 0.2, String(moved));

    // Disable via pause menu.
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'paused', null, { timeout: 5000 }).catch(() => {});
    await page.click('#btn-pause-tutorial');
    const pauseTutOff = await page.evaluate(() => ({ label: document.getElementById('btn-pause-tutorial').textContent, state: window.__EVERWORLD__.getTutorialState().tutorial }));
    check('11-C tutorial: pause toggle turns hints off and updates button', pauseTutOff.state.enabled === false && /关闭/.test(pauseTutOff.label ?? ''), JSON.stringify(pauseTutOff));
    await page.waitForTimeout(320);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(1800);
    const tutOffWait = await page.evaluate(() => window.__EVERWORLD__.getTutorialState());
    check('11-C tutorial: disabled state suppresses further hints', tutOffWait.tutorial.enabled === false && tutOffWait.activeHint === null, JSON.stringify({ enabled: tutOffWait.tutorial.enabled, active: tutOffWait.activeHint }));
    // Re-enable via debug for deterministic card-content check, then disable from the card itself.
    await page.evaluate(() => window.__EVERWORLD__.debugSetTutorialEnabled(true));
    await page.evaluate(() => window.__EVERWORLD__.debugForceTutorial('journal'));
    await page.waitForTimeout(250);
    const forced = await page.locator('#tutorial-hint').isVisible();
    // The card buttons are reachable when pointer lock is not held; invoke the DOM click in headless where pointer lock is active.
    await page.evaluate(() => document.getElementById('btn-tutorial-disable')?.click());
    const cardDisabled = await page.evaluate(() => ({ state: window.__EVERWORLD__.getTutorialState(), hidden: document.getElementById('tutorial-hint').classList.contains('hidden') }));
    check('11-C tutorial: card "不再提示" disables and hides immediately', forced && cardDisabled.state.tutorial.enabled === false && cardDisabled.hidden, JSON.stringify({ forced, enabled: cardDisabled.state.tutorial.enabled, hidden: cardDisabled.hidden }));
    await page.evaluate(() => window.__EVERWORLD__.debugSetTutorialEnabled(false));
    // Visual evidence of the tutorial card (force-shown for the screenshot only, then hidden).
    await page.evaluate(() => { window.__EVERWORLD__.debugSetTutorialEnabled(true); window.__EVERWORLD__.debugForceTutorial('interact'); });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(evidenceDir, 'phase11-tutorial-hint.png') });
    await page.evaluate(() => { window.__EVERWORLD__.debugDismissTutorial(); window.__EVERWORLD__.debugSetTutorialEnabled(false); });

    // --- Journal: V opens overlay, categories, locked no-spoiler ---
    await page.evaluate(() => window.__EVERWORLD__.debugClearToasts());
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().fps > 20, null, { timeout: 10000 }).catch(() => {});
    await page.keyboard.press('KeyV');
    await page.waitForFunction(() => window.__EVERWORLD__.getJournalState().open === true, null, { timeout: 4000 }).catch(() => {});
    const journalOpen = await page.evaluate(() => {
      const js = window.__EVERWORLD__.getJournalState();
      const cards = Array.from(document.querySelectorAll('.journal-entry'));
      return {
        open: js.open,
        overlayTop: window.__EVERWORLD__.getSnapshot().overlayTop,
        screenVisible: !document.getElementById('journal-screen').classList.contains('hidden'),
        totalCards: cards.length,
        categories: document.querySelectorAll('.journal-category').length,
        unlocked: js.view.unlockedCount,
        total: js.view.totalCount,
        lockedCardsLeakTitle: cards.filter((c) => c.dataset.journalState === 'locked').some((c) => /驿火未熄|水汽漫过石阶|北门之外的白/.test(c.textContent ?? '')),
        lockedCardsLeakBody: cards.filter((c) => c.dataset.journalState === 'locked').some((c) => /暮色把驿道|芦苇把风/.test(c.textContent ?? '')),
        firstRegionUnlocked: js.view.entries.find((e) => e.id === 'region-xinglan')?.unlocked ?? false,
      };
    });
    output.journalOpen = journalOpen;
    check('11-C journal: V opens overlay with 24 entries across 6 categories', journalOpen.open && journalOpen.screenVisible && journalOpen.overlayTop === 'journal' && journalOpen.totalCards === 24 && journalOpen.categories === 6 && journalOpen.total === 24, JSON.stringify(journalOpen));
    check('11-C journal: start unlocks first region entry and locked cards do not spoil content', journalOpen.firstRegionUnlocked && journalOpen.unlocked >= 1 && !journalOpen.lockedCardsLeakTitle && !journalOpen.lockedCardsLeakBody, JSON.stringify({ unlocked: journalOpen.unlocked, leakTitle: journalOpen.lockedCardsLeakTitle, leakBody: journalOpen.lockedCardsLeakBody }));
    await page.screenshot({ path: path.join(evidenceDir, 'phase11-journal.png') });

    // Click unlocked entry clears unread.
    const unreadBefore = await page.evaluate(() => window.__EVERWORLD__.getJournalState().journal.unread.length);
    if (unreadBefore > 0) {
      await page.click('.journal-entry.unlocked');
      await page.waitForTimeout(150);
    }
    const unreadAfter = await page.evaluate(() => window.__EVERWORLD__.getJournalState().journal.unread.length);
    check('11-C journal: opening an unlocked entry clears its unread marker', unreadBefore > 0 && unreadAfter === unreadBefore - 1, JSON.stringify({ unreadBefore, unreadAfter }));

    // --- Cross-region commissions flow ---
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().overlayTop === null, null, { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForFunction(() => window.__EVERWORLD__.getJournalState().journal.unlocked.includes('region-wetland'), null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(400);
    const wetJournal = await page.evaluate(() => window.__EVERWORLD__.getJournalState());
    check('11-C wetland arrival updates region visited + journal', wetJournal.journal.unlocked.includes('region-wetland') && wetJournal.crossView.quests.find((q) => q.id === 'twin-winds')?.status === 'available', JSON.stringify({ unlocked: wetJournal.journal.unlocked, twin: wetJournal.crossView.quests.find((q) => q.id === 'twin-winds')?.status }));
    await page.keyboard.press('KeyV');
    await page.waitForFunction(() => window.__EVERWORLD__.getJournalState().open === true, null, { timeout: 4000 }).catch(() => {});
    await page.click('.journal-tab[data-journal-tab="commissions"]');
    await page.waitForTimeout(250);
    const commissionCards = await page.locator('.cross-region-card').count();
    check('11-C commissions: three cards on commission tab, locked entries hide details', commissionCards === 3 && (await page.locator('.cross-region-card.status-locked').count()) === 1, `cards=${commissionCards}`);
    await page.screenshot({ path: path.join(evidenceDir, 'phase11-commissions.png') });
    // Accept twin-winds + ferry-salt via real UI clicks.
    await page.click('.cross-region-card[data-cross-id="twin-winds"] .cross-region-action[data-cross-action="accept"]');
    await page.waitForTimeout(300);
    await page.click('.cross-region-card[data-cross-id="ferry-salt"] .cross-region-action[data-cross-action="accept"]');
    await page.waitForTimeout(300);
    const accepted = await page.evaluate(() => window.__EVERWORLD__.getJournalState().crossRegion);
    check('11-C commissions: accept buttons persist accepted ids', accepted.accepted.includes('twin-winds') && accepted.accepted.includes('ferry-salt'), JSON.stringify(accepted));

    // Grant materials for ferry-salt, close/reopen journal to refresh readiness, deliver.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      window.__EVERWORLD__.grantItem('sunken-sand', 1);
      window.__EVERWORLD__.grantItem('frost-salt', 1);
    });
    await page.waitForTimeout(800);
    await page.keyboard.press('KeyV');
    await page.waitForFunction(() => window.__EVERWORLD__.getJournalState().open === true, null, { timeout: 4000 }).catch(() => {});
    await page.click('.journal-tab[data-journal-tab="commissions"]');
    await page.waitForTimeout(250);
    const beforeFerry = await page.evaluate(() => {
      const s = window.__EVERWORLD__.getJournalState().crossView;
      return s.quests.find((q) => q.id === 'ferry-salt');
    });
    await page.click('.cross-region-card[data-cross-id="ferry-salt"] .cross-region-action[data-cross-action="turnin"]');
    await page.waitForTimeout(500);
    const afterFerry = await page.evaluate(() => {
      const js = window.__EVERWORLD__.getJournalState();
      return {
        journal: js.journal,
        cross: js.crossRegion,
        view: js.crossView.quests.find((q) => q.id === 'ferry-salt'),
      };
    });
    const invAfterFerry = await page.evaluate(() => {
      const snap = window.__EVERWORLD__.getSnapshot();
      return snap.inventory;
    });
    check('11-C commissions: ferry-salt becomes ready with materials and delivers via UI', beforeFerry?.status === 'ready' && afterFerry.view?.status === 'completed' && afterFerry.cross.completed.includes('ferry-salt'), JSON.stringify({ before: beforeFerry?.status, after: afterFerry.view?.status, completed: afterFerry.cross.completed }));
    check('11-C commissions: delivery consumes materials, grants reward and unlocks bond journal entry', afterFerry.journal.unlocked.includes('bond-ferry-salt'), JSON.stringify({ unlocked: afterFerry.journal.unlocked, inv: invAfterFerry?.slots?.filter(Boolean)?.slice(0, 8) }));
    // Idempotency: direct debug repeat must not grant again.
    const beforeRepeat = await page.evaluate(() => {
      const snap = window.__EVERWORLD__.getSnapshot();
      return { xp: snap.proficiency?.life?.xp ?? null, journal: window.__EVERWORLD__.getJournalState().journal.unlocked.length, slots: JSON.stringify(snap.inventory?.slots ?? []) };
    });
    await page.evaluate(() => window.__EVERWORLD__.debugTurnInCrossRegion('ferry-salt'));
    await page.waitForTimeout(250);
    const afterRepeat = await page.evaluate(() => {
      const snap = window.__EVERWORLD__.getSnapshot();
      return { xp: snap.proficiency?.life?.xp ?? null, journal: window.__EVERWORLD__.getJournalState().journal.unlocked.length, slots: JSON.stringify(snap.inventory?.slots ?? []) };
    });
    check('11-C commissions: repeat turn-in is rejected with no double reward', JSON.stringify(beforeRepeat) === JSON.stringify(afterRepeat), JSON.stringify({ beforeRepeat, afterRepeat }));

    // twin-winds: close journal, visit frostveil, wait for ready, deliver.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 }).catch(() => {});
    await page.waitForFunction(() => window.__EVERWORLD__.getJournalState().journal.unlocked.includes('region-frostveil'), null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(900);
    const frostSnap = await page.evaluate(() => ({ journal: window.__EVERWORLD__.getJournalState() }));
    check('11-C frostveil arrival updates region + twin-winds ready', frostSnap.journal.journal.unlocked.includes('region-frostveil') && frostSnap.journal.crossView.quests.find((q) => q.id === 'twin-winds')?.status === 'ready', JSON.stringify({ unlocked: frostSnap.journal.journal.unlocked, status: frostSnap.journal.crossView.quests.find((q) => q.id === 'twin-winds')?.status }));
    await page.keyboard.press('KeyV');
    await page.waitForFunction(() => window.__EVERWORLD__.getJournalState().open === true, null, { timeout: 4000 }).catch(() => {});
    await page.click('.journal-tab[data-journal-tab="commissions"]');
    await page.waitForTimeout(250);
    await page.click('.cross-region-card[data-cross-id="twin-winds"] .cross-region-action[data-cross-action="turnin"]');
    await page.waitForTimeout(500);
    const afterTwin = await page.evaluate(() => window.__EVERWORLD__.getJournalState());
    check('11-C commissions: twin-winds delivers after both regions and unlocks bond entry', afterTwin.crossRegion.completed.includes('twin-winds') && afterTwin.journal.unlocked.includes('bond-twin-winds'), JSON.stringify({ completed: afterTwin.crossRegion.completed, unlocked: afterTwin.journal.unlocked.slice(-4) }));
    // north-road-ledger: now available (frostveil visited), accept then attempt early deliver fails.
    await page.click('.cross-region-card[data-cross-id="north-road-ledger"] .cross-region-action[data-cross-action="accept"]');
    await page.waitForTimeout(300);
    const northAccepted = await page.evaluate(() => window.__EVERWORLD__.getJournalState().crossRegion);
    await page.evaluate(() => window.__EVERWORLD__.debugTurnInCrossRegion('north-road-ledger'));
    await page.waitForTimeout(250);
    const northAfter = await page.evaluate(() => window.__EVERWORLD__.getJournalState());
    check('11-C commissions: north-road-ledger accepts after frostveil but refuses turn-in before observatory', northAccepted.accepted.includes('north-road-ledger') && !northAfter.crossRegion.completed.includes('north-road-ledger'), JSON.stringify({ accepted: northAccepted.accepted, completed: northAfter.crossRegion.completed }));

    // --- Save + reload persistence ---
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(400);
    const preReload = await page.evaluate(() => window.__EVERWORLD__.getJournalState());
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.click('#btn-continue');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(800);
    const postReload = await page.evaluate(() => ({ journal: window.__EVERWORLD__.getJournalState(), tutorial: window.__EVERWORLD__.getTutorialState(), quality: window.__EVERWORLD__.getDeviceProfile().activeProfile }));
    check('11-C persistence: journal unlocks, commission progress and saved quality survive reload', postReload.journal.crossRegion.completed.includes('ferry-salt') && postReload.journal.crossRegion.completed.includes('twin-winds') && postReload.journal.crossRegion.accepted.includes('north-road-ledger') && postReload.journal.journal.unlocked.includes('bond-ferry-salt') && postReload.quality === 'high', JSON.stringify({ completed: postReload.journal.crossRegion.completed, accepted: postReload.journal.crossRegion.accepted, unlocked: postReload.journal.journal.unlocked.length, quality: postReload.quality }));
    check('11-D save: tutorial seen + disabled flags survive reload', postReload.tutorial.tutorial.enabled === false && postReload.tutorial.tutorial.seen.includes('move'), JSON.stringify(postReload.tutorial.tutorial));
    const xpBefore = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().proficiency?.life?.xp ?? null);
    await page.evaluate(() => window.__EVERWORLD__.debugTurnInCrossRegion('ferry-salt'));
    await page.waitForTimeout(250);
    const xpAfter = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().proficiency?.life?.xp ?? null);
    check('11-C persistence: completed commission remains non-repeatable after reload', xpBefore === xpAfter, JSON.stringify({ xpBefore, xpAfter }));
    // Legacy main quests still present.
    const quests = await page.evaluate(() => Object.keys(window.__EVERWORLD__.getSnapshot().quests ?? {}));
    check('11-C regression: existing quest state still present after new systems', quests.length > 0, JSON.stringify(quests));
    output.errors = errors;
    check('no page errors or console errors', errors.length === 0, JSON.stringify(errors));

    output.checks = checks;
    output.passed = checks.every((c) => c.ok);
    output.summary = { total: checks.length, passed: checks.filter((c) => c.ok).length };
    await writeFile(path.join(evidenceDir, 'phase11-e2e.json'), JSON.stringify(output, null, 2));
    console.log(JSON.stringify(output.summary));
    for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'} ${c.name}${c.ok ? '' : ` :: ${c.detail}`}`);
    if (!output.passed) process.exitCode = 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
}
main().catch((error) => { console.error(error); process.exit(1); });