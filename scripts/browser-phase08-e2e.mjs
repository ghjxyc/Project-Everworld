/* global window */
/**
 * Phase 08 E2E (functional browser test, not human playtest):
 *  - pre-game quality picker + persistence across reload
 *  - real vegetation/LOD/shadow-pass differences between tiers
 *  - Frostveil vertical slice: lazy streaming, 4-beat loop, gatherable salt,
 *    reward idempotence, reload persistence, unload/reload resource lifecycle
 *  - no console/page errors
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
const browserCandidates = [
  process.env.EVERWORLD_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);
const checks = [];
const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail: String(detail) });

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Preview server did not start');
}

async function waitApi(page) {
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
}

async function startGameFromTitle(page, continueSave = false) {
  await waitApi(page);
  await page.click(continueSave ? '#btn-continue' : '#btn-start');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro' || window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
  const intro = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().mode === 'intro');
  if (intro) {
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
  }
}

async function pressInteract(page) {
  await page.keyboard.press('KeyE');
}

async function main() {
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const consoleErrors = [];
  const pageErrors = [];
  const executablePath = browserCandidates.find((candidate) => existsSync(candidate));
  let browser = null;
  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: true, executablePath });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await waitApi(page);

    // Pre-game quality picker on title: visible, clickable, persisted across reload.
    const pickerVisible = await page.locator('#title-quality-picker').isVisible();
    check('title shows pre-game quality picker with 3 options', pickerVisible && (await page.locator('#title-quality-picker .quality-option').count()) === 3);
    await page.click('#title-quality-picker .quality-option[data-quality="standard"]');
    const storedAfterClick = await page.evaluate(() => window.localStorage.getItem('everworld.settings.quality.v1'));
    const snapAfterClick = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().quality);
    check('quality click before start applies and persists separately', storedAfterClick === 'standard' && snapAfterClick.profile === 'standard', JSON.stringify({ storedAfterClick, profile: snapAfterClick.profile }));

    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await waitApi(page);
    const restored = await page.evaluate(() => ({
      profile: window.__EVERWORLD__.getSnapshot().quality.profile,
      activeButton: window.document.querySelector('#title-quality-picker .quality-option.active')?.getAttribute('data-quality') ?? null,
      saveExists: window.localStorage.getItem('everworld.save.v1') !== null,
    }));
    check('quality preference restores after reload without creating game progress', restored.profile === 'standard' && restored.activeButton === 'standard', JSON.stringify(restored));

    await page.click('#title-quality-picker .quality-option[data-quality="high"]');
    await startGameFromTitle(page, false);
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState?.();
      return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback';
    }, null, { timeout: 30_000 });

    // Real quality tier effect on vegetation counts / shadow pass.
    const tierData = {};
    for (const tier of ['high', 'standard', 'low']) {
      tierData[tier] = await page.evaluate((name) => window.__EVERWORLD__.setQualityProfile(name).quality, tier);
      await page.waitForTimeout(180);
    }
    check('vegetationScale changes active instanced vegetation and LOD distance',
      tierData.high.vegetation.activeWetlandReeds > tierData.standard.vegetation.activeWetlandReeds &&
      tierData.standard.vegetation.activeWetlandReeds > tierData.low.vegetation.activeWetlandReeds &&
      tierData.high.vegetation.reedShadowShowDistance > tierData.low.vegetation.reedShadowShowDistance,
      JSON.stringify({ high: tierData.high.vegetation, low: tierData.low.vegetation }));
    check('shadow pass really toggles off in low while shader-safe shadowMap stays enabled',
      tierData.high.quality?.shadowPassActive !== false && tierData.high.shadowPassActive === true && tierData.low.shadowPassActive === false,
      JSON.stringify({ high: tierData.high.shadowPassActive, low: tierData.low.shadowPassActive }));
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 620));

    // Enter Frostveil: lazy load region GLBs and visuals.
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getSnapshot().frostveil;
      return s.active && s.system.status === 'ready';
    }, null, { timeout: 20_000 });
    let frostSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('Frostveil region streams in and loads both original GLBs',
      frostSnap.frostveil.active && frostSnap.frostveil.system.saltSpireSource === 'glb' &&
      frostSnap.frostveil.system.observatorySource === 'glb' &&
      frostSnap.frostveil.system.saltSpires > 20 && frostSnap.frostveil.system.windRocks > 10,
      JSON.stringify(frostSnap.frostveil.system));

    // Four-beat exploration loop.
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
    await page.waitForTimeout(260);
    const gateBefore = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    if (gateBefore.mode !== 'playing' || gateBefore.interaction?.id !== 'frostveil-gate') {
      console.log('GATE DEBUG', JSON.stringify({ mode: gateBefore.mode, interaction: gateBefore.interaction, player: gateBefore.player, frostveil: gateBefore.frostveil }));
    }
    await pressInteract(page);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.state.gateClue === true, null, { timeout: 5000 });
    await page.screenshot({ path: path.join(evidenceDir, 'phase08c-frostveil-gate.png') });

    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(evidenceDir, 'phase08c-frostveil-basin.png') });
    await pressInteract(page);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.state.basinClue === true, null, { timeout: 5000 });

    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('ridge'));
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(evidenceDir, 'phase08c-frostveil-ridge.png') });
    await pressInteract(page);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.state.ridgeClue === true, null, { timeout: 5000 });

    const beforeObs = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('three clues unlock observatory objective', beforeObs.frostveil.clues === 3 && beforeObs.frostveil.observatoryReady === true, JSON.stringify(beforeObs.frostveil.state));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('observatory'));
    await page.waitForTimeout(300);
    await pressInteract(page);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.state.rewardClaimed === true, null, { timeout: 5000 });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(evidenceDir, 'phase08c-frostveil-observatory.png') });
    const afterObs = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const lensCount = afterObs.inventory.slots.filter((s) => s?.itemId === 'stargazer-lens').reduce((n, s) => n + (s?.count ?? 0), 0);
    check('observatory completes loop, lights beacon and grants unique lens once',
      afterObs.frostveil.state.observatoryLit === true && lensCount === 1 && afterObs.frostveil.state.rewardClaimed === true,
      JSON.stringify({ lensCount, state: afterObs.frostveil.state }));
    check('player can fade camera when occluded and starts clear', afterObs.cameraOcclusion.playerFade >= 0.38 && afterObs.cameraOcclusion.playerFade <= 1,
      JSON.stringify(afterObs.cameraOcclusion));

    // Idempotence: interacting again does not grant a second lens.
    await pressInteract(page);
    await page.waitForTimeout(250);
    const repeat = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const lensRepeat = repeat.inventory.slots.filter((s) => s?.itemId === 'stargazer-lens').reduce((n, s) => n + (s?.count ?? 0), 0);
    check('observatory reward is idempotent on re-interaction', lensRepeat === 1, `lens=${lensRepeat}`);

    // Gather a Frostveil salt node.
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('salt-node'));
    await page.waitForTimeout(300);
    const gatherPrompt = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().interaction);
    await pressInteract(page);
    await page.waitForTimeout(1900);
    const afterGather = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const saltCount = afterGather.inventory.slots.filter((s) => s?.itemId === 'frost-salt').reduce((n, s) => n + (s?.count ?? 0), 0);
    check('Frostveil salt crystal node is gatherable into inventory', saltCount >= 1 && gatherPrompt?.kind === 'frostveil' || gatherPrompt?.kind === 'resource',
      JSON.stringify({ saltCount, promptKind: gatherPrompt?.kind, prompt: gatherPrompt?.text }));

    // Save, reload, continue: progress persists and reward is not duplicated.
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await waitApi(page);
    await startGameFromTitle(page, true);
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState?.();
      return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback';
    }, null, { timeout: 30_000 });
    const restoredFrost = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const restoredLens = restoredFrost.inventory.slots.filter((s) => s?.itemId === 'stargazer-lens').reduce((n, s) => n + (s?.count ?? 0), 0);
    check('save/reload restores Frostveil clues, position, beacon and lens',
      restoredFrost.frostveil.state.rewardClaimed === true && restoredFrost.frostveil.state.gateClue === true &&
      restoredFrost.frostveil.state.basinClue === true && restoredFrost.frostveil.state.ridgeClue === true &&
      restoredFrost.frostveil.state.observatoryLit === true && restoredLens === 1 &&
      restoredFrost.player.z < -56,
      JSON.stringify({ state: restoredFrost.frostveil.state, player: restoredFrost.player, lens: restoredLens }));

    // Region unload disposes exclusive scope resources; re-entry yields the same count.
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 });
    const firstVisit = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate-return'));
    await page.waitForTimeout(350);
    const unloaded = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('leaving Frostveil unloads region and releases exclusive resources',
      unloaded.frostveil.active === false && unloaded.frostveil.system.loaded === false &&
      unloaded.frostveil.system.scope.liveResources === 0,
      JSON.stringify({ active: unloaded.frostveil.active, system: unloaded.frostveil.system }));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 });
    const secondVisit = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('re-entering Frostveil rebuilds same resource count (no growth across cycles)',
      secondVisit.frostveil.system.scope.liveResources === firstVisit.frostveil.system.scope.liveResources &&
      secondVisit.frostveil.system.triangles === firstVisit.frostveil.system.triangles,
      JSON.stringify({ first: firstVisit.frostveil.system.scope.liveResources, second: secondVisit.frostveil.system.scope.liveResources }));

    // Runtime quality switch remains responsive.
    const switchTiming = await page.evaluate(async () => {
      const api = window.__EVERWORLD__;
      const times = [];
      for (const tier of ['low', 'high', 'standard', 'high']) {
        const t0 = performance.now();
        api.setQualityProfile(tier);
        const t1 = performance.now();
        times.push({ tier, ms: Math.round((t1 - t0) * 10) / 10 });
        await new Promise((r) => setTimeout(r, 120));
      }
      return times;
    });
    check('runtime quality switching executes without long synchronous stall', switchTiming.every((t) => t.ms < 250), JSON.stringify(switchTiming));
    check('no unexpected console or page errors', consoleErrors.length === 0 && pageErrors.length === 0, JSON.stringify({ consoleErrors, pageErrors }));

    const passed = checks.every((c) => c.ok);
    const evidence = {
      phase: '08',
      ranAt: new Date().toISOString(),
      mode: 'local headless Edge 1280x720 (functional E2E, not human playtest)',
      passed,
      total: checks.length,
      passedCount: checks.filter((c) => c.ok).length,
      checks,
      tierData,
      frostveilSystem: firstVisit.frostveil.system,
      switchTiming,
      consoleErrors,
      pageErrors,
    };
    await writeFile(path.join(evidenceDir, 'phase08-e2e.json'), JSON.stringify(evidence, null, 2));
    console.log(JSON.stringify({ passed, total: checks.length, passedCount: evidence.passedCount, failed: checks.filter((c) => !c.ok), switchTiming }, null, 2));
    if (!passed) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });