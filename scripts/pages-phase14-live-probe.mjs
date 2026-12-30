/* global window, document */
/**
 * Phase 14: live GitHub Pages probe for the v1.7.0 build.
 * Verifies deployment of the Phase 14 experience polish: title/schema v6,
 * main-06 guidance + HUD text, mainline start via real keeper dialogue,
 * mid-task reload, boss banner DOM presence, ending screen v1.7.0 markup and
 * chapter/save-hint elements, 8 GLBs HTTP 200, graybox 404, no errors.
 * Writes docs/evidence/phase14-pages-live.{json,png}. Automated browser probe only.
 * Usage: node scripts/pages-phase14-live-probe.mjs [url]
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
const glbResponses = [];
const startedAt = new Date().toISOString();
let grayboxStatus;
let grayboxPublished = false;
try {
  const r = await fetch(new URL('graybox.html', url), { redirect: 'follow' });
  grayboxStatus = r.status;
  const body = await r.text();
  grayboxPublished = r.status === 200 && /graybox/i.test(body) && !body.includes('Project Everworld');
} catch { grayboxStatus = 0; }

const browser = await chromium.launch({ executablePath, headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('requestfailed', (r) => failedRequests.push(`${r.method()} ${r.url()} :: ${r.failure()?.errorText ?? 'failed'}`));
  page.on('response', (r) => {
    if (/\.glb(\?|$)/i.test(r.url())) glbResponses.push({ url: r.url(), status: r.status(), contentType: r.headers()['content-type'] ?? null });
  });
  const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  const mainlineState = () => page.evaluate(() => window.__EVERWORLD__.getMainlineState());

  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const httpStatus = response?.status() ?? null;
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await page.waitForTimeout(500);
  await mkdir(evidenceDir, { recursive: true });
  await page.screenshot({ path: path.join(evidenceDir, 'phase14-pages-live-title.png') });
  const titleInfo = { title: await page.title(), mode: (await snap()).mode, schemaVersion: (await snap()).save?.schemaVersion ?? null };

  await page.click('#btn-start');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 20_000 });
  if ((await snap()).mode === 'intro') {
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  }
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  const freshMainline = (await mainlineState()).mainline;

  // 14-B guidance check on main-06.
  await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-06'));
  await page.evaluate(() => window.__EVERWORLD__.teleport(0, 50, 0));
  await page.waitForTimeout(650);
  const guideSnap = await snap();
  const guideDetail = await page.locator('#objective-detail').innerText();

  // QA prefix to main-04, then real keeper dialogue to start mainline.
  await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-04'));
  await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 6000 });
  let clicked = 0;
  for (let i = 0; i < 20; i += 1) {
    const mlNow = await mainlineState();
    if (mlNow.mainline.started && mlNow.view.taskId === 'main-05') break;
    const r = await page.evaluate(() => {
      const target = [...document.querySelectorAll('.dialogue-choice')].find((b) => (b.textContent ?? '').includes('星岚的异象'));
      if (target) { target.click(); return 'clicked'; }
      return window.__EVERWORLD__.getSnapshot().ui.dialogueOpen ? 'open' : 'closed';
    });
    if (r === 'clicked') clicked += 1;
    if (r === 'open' || r === 'closed') await page.keyboard.press('KeyE');
    await page.waitForTimeout(350);
  }
  for (let i = 0; i < 10; i += 1) {
    const s = await snap();
    if (!s.ui.dialogueOpen && s.overlayTop !== 'dialogue') break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(350);
  const afterTalkMainline = await mainlineState();
  const afterTalkSnap = await snap();
  const eliteGrove = afterTalkSnap.combat.enemies.find((e) => e.id === 'elite-grove') ?? null;
  await page.screenshot({ path: path.join(evidenceDir, 'phase14-pages-live-mainline.png') });

  await page.evaluate(() => window.__EVERWORLD__.saveNow());
  await page.waitForTimeout(400);
  await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await page.click('#btn-continue');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 20_000 });
  if ((await snap()).mode === 'intro') {
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 30_000 });
  }
  await page.waitForTimeout(800);
  const restoredMainline = await mainlineState();
  const restoredSnap = await snap();
  const bossBannerExists = await page.locator('#boss-banner').count();
  const endingChapterExists = await page.locator('#ending-chapter').count();
  const endingHintExists = await page.locator('#ending-continue-hint').count();
  const endingTitle = await page.locator('#ending-title').innerText().catch(() => '');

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
    for (const item of fetched) {
      glbResponses.push({ url: new URL(`assets/models/${item.name}`, url).href, status: item.status, contentType: item.contentType, fetchedByProbe: true });
    }
  }
  const glbNames = glbResponses.map((e) => e.url.split('/').pop()?.split('?')[0]).sort();

  const checks = {
    httpOk: httpStatus === 200,
    noConsoleErrors: consoleErrors.length === 0,
    noPageErrors: pageErrors.length === 0,
    noFailedRequests: failedRequests.length === 0,
    titleMode: titleInfo.mode === 'title',
    schemaV6: restoredSnap.save?.schemaVersion === 6,
    freshMainlineDefaults: freshMainline.started === false && freshMainline.completed.length === 0 && freshMainline.endingSeen === false && freshMainline.sideKeeperStage === 0 && freshMainline.sideRangerStage === 0,
    guidanceMain06: guideSnap.mainlineGuidance?.targetId === 'wetland-entry' && guideSnap.minimapObjective.targetId === 'wetland-entry' && guideDetail.includes('最近目标') && guideDetail.includes('沉星渡渡口'),
    mainlineDialogueStart: afterTalkMainline.mainline.started === true && afterTalkMainline.view.taskId === 'main-05' && afterTalkMainline.mainline.completed.includes('main-04') && clicked >= 1,
    eliteGroveSpawned: Boolean(eliteGrove) && eliteGrove.role === 'elite' && eliteGrove.hp === eliteGrove.maxHp,
    reloadRestoresMainline: restoredMainline.mainline.started === true && restoredMainline.view.taskId === 'main-05' && restoredMainline.mainline.completed.includes('main-04') && restoredSnap.mode === 'playing',
    bossBannerDomPresent: bossBannerExists === 1,
    endingV170MarkupPresent: endingChapterExists === 1 && endingHintExists === 1 && endingTitle.includes('长夜有灯'),
    glbHttp200AllEight: glbResponses.length >= 8 && glbResponses.every((e) => e.status === 200) && expectedGlb.every((n) => glbNames.includes(n)),
    grayboxNotPublished: !grayboxPublished,
  };
  const evidence = {
    phase: '14', url, startedAt, httpStatus, title: titleInfo.title, grayboxStatus, titleInfo,
    freshMainline, clicked, guide: { target: guideSnap.mainlineGuidance, minimap: guideSnap.minimapObjective, detail: guideDetail },
    afterTalk: { mainline: afterTalkMainline.mainline, view: afterTalkMainline.view, activeEnemyIds: afterTalkMainline.activeEnemyIds, eliteGrove },
    restored: { schemaVersion: restoredSnap.save?.schemaVersion ?? null, mainline: restoredMainline.mainline, view: restoredMainline.view, mode: restoredSnap.mode },
    bossBannerExists, endingChapterExists, endingHintExists, endingTitle, checks, glbResponses, consoleErrors, pageErrors, failedRequests,
    screenshots: ['phase14-pages-live-title.png', 'phase14-pages-live-mainline.png'],
    passed: Object.values(checks).every(Boolean),
  };
  await writeFile(path.join(evidenceDir, 'phase14-pages-live.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ passed: evidence.passed, failed: Object.entries(checks).filter(([, v]) => !v).map(([k]) => k), titleInfo, guide: evidence.guide, clicked, restored: { schema: evidence.restored.schemaVersion, view: evidence.restored.view, mode: evidence.restored.mode }, endingTitle, httpStatus, grayboxStatus, consoleErrors, pageErrors, failedRequests, glbCount: glbResponses.length }, null, 2));
  if (!evidence.passed) process.exitCode = 1;
} finally {
  await browser.close();
}
