/* global window, document */
/**
 * Phase 09 E2E (headless automated browser test, NOT human playtest):
 *  - 09-A three-realm smoke route + representative screenshots
 *  - 09-C Frostveil side quests A/B, three-mirror puzzle, rewards/idempotency
 *  - Phase 08 observatory regression, save/reload persistence, region unload
 *  - 09-C frost-salt recipes through the real workbench station UI
 *  - 09-C deterministic cold-wind / salt-dust weather state + fog + particles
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
  await page.waitForFunction(() => {
    const mode = window.__EVERWORLD__.getSnapshot().mode;
    return mode === 'intro' || mode === 'playing';
  }, null, { timeout: 15_000 });
  const intro = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().mode === 'intro');
  if (intro) {
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
  }
}

async function teleport(page, spot) {
  await page.evaluate((s) => window.__EVERWORLD__.teleportToFrostveil(s), spot);
  await page.waitForTimeout(280);
}

async function interactAt(page, spot, expectedId) {
  await teleport(page, spot);
  if (expectedId) {
    await page.waitForFunction((id) => window.__EVERWORLD__.getSnapshot().interaction?.id === id, expectedId, { timeout: 5000 });
  }
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(220);
}

const countItem = (snap, itemId) => snap.inventory.slots.filter((s) => s?.itemId === itemId).reduce((n, s) => n + (s?.count ?? 0), 0);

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
    await page.click('#title-quality-picker .quality-option[data-quality="standard"]');
    await startGameFromTitle(page, false);
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState?.();
      return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback';
    }, null, { timeout: 30_000 });
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 60));

    // 09-A smoke: Xinglan initial movement + inventory overlay.
    const xinglanStart = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1400);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(150);
    const xinglanMoved = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const movedDistance = Math.hypot(xinglanMoved.player.x - xinglanStart.player.x, xinglanMoved.player.z - xinglanStart.player.z);
    check('09-A Xinglan: WASD movement changes player position in playing mode',
      xinglanMoved.mode === 'playing' && movedDistance > 0.2,
      JSON.stringify({ from: [xinglanStart.player.x, xinglanStart.player.z], to: [xinglanMoved.player.x, xinglanMoved.player.z], movedDistance }));
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(250);
    const invOpen = await page.evaluate(() => ({ open: window.__EVERWORLD__.getSnapshot().inventory.open, visible: !window.document.getElementById('inventory-panel')?.classList.contains('hidden') }));
    check('09-A Xinglan: inventory opens with KeyB', invOpen.open === true && invOpen.visible === true, JSON.stringify(invOpen));
    await page.screenshot({ path: path.join(evidenceDir, 'phase09a-xinglan-inventory.png') });
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(200);

    // 09-A smoke: wetland location render/teleport.
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForTimeout(500);
    const wetlandSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-A wetland: teleport to ferry stone stays playing and renders', wetlandSnap.mode === 'playing' && wetlandSnap.player.z > 60, JSON.stringify(wetlandSnap.player));
    await page.screenshot({ path: path.join(evidenceDir, 'phase09a-wetland-ferry.png') });

    // 09-C weather: cold-wind at day 1 slot 1, salt-dust at day 3 slot 1, calm at day 3 slot 2.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 600));
    await teleport(page, 'basin');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 });
    await page.waitForTimeout(500);
    const windSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C weather: cold-wind selected deterministically and drives particle layer + fog multiplier',
      windSnap.frostveil.weather.kind === 'cold-wind' && windSnap.frostveil.system.weatherKind === 'cold-wind' &&
      windSnap.frostveil.system.weatherParticlesVisible === 1 && windSnap.frostveil.weather.fogMultiplier > 1,
      JSON.stringify({ weather: windSnap.frostveil.weather, system: windSnap.frostveil.system, fog: windSnap.quality.fogDensity }));

    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(3, 600));
    await page.waitForTimeout(700);
    const dustSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C weather: salt-dust selects stronger fog and dust particles without damaging player',
      dustSnap.frostveil.weather.kind === 'salt-dust' && dustSnap.frostveil.system.weatherKind === 'salt-dust' &&
      dustSnap.frostveil.system.weatherParticlesVisible === 1 &&
      dustSnap.quality.fogDensity > windSnap.quality.fogDensity &&
      dustSnap.combat.playerHp === dustSnap.combat.playerMaxHp,
      JSON.stringify({ weather: dustSnap.frostveil.weather, fog: dustSnap.quality.fogDensity, hp: dustSnap.combat.playerHp, maxHp: dustSnap.combat.playerMaxHp }));
    await teleport(page, 'basin');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(evidenceDir, 'phase09c-salt-dust-basin.png') });

    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(3, 1000));
    await page.waitForTimeout(650);
    const calmSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    // Phase 10-D: compare weather fog multiplier against the same-frame day/night base.
    // Dust is sampled at day3 10:00 (base ~0.0042) and calm at day3 16:40 (base ~0.0058),
    // so raw densities are confounded by time of day; Phase 10-B also intentionally lowered
    // salt-dust fogMultiplier from 1.42 to 1.24 (exposure 0.87 / bloom 0.74 anti-whiteout).
    const dustFogRatio = dustSnap.quality.fogDensity / dustSnap.environment.fogDensity;
    const calmFogRatio = calmSnap.quality.fogDensity / calmSnap.environment.fogDensity;
    check('09-C weather: event ends back to calm, particles hide and fog restores',
      calmSnap.frostveil.weather.kind === 'calm' && calmSnap.frostveil.system.weatherKind === 'calm' &&
      calmSnap.frostveil.system.weatherParticlesVisible === 0 &&
      dustFogRatio > calmFogRatio * 1.15 && calmFogRatio <= 1.06,
      JSON.stringify({ weather: calmSnap.frostveil.weather, system: calmSnap.frostveil.system, fog: calmSnap.quality.fogDensity, baseFog: calmSnap.environment.fogDensity, dustFogRatio, calmFogRatio }));

    // Ensure storm content is tested under deterministic calm unless specified.
    const frostReady = await page.evaluate(() => {
      const s = window.__EVERWORLD__.getSnapshot().frostveil;
      return s.active && s.system.status === 'ready' && s.system.questObjects >= 20 && s.system.puzzleMirrors.length === 3;
    });
    check('09-C region GLBs still load and Phase 09 procedural quest props are registered',
      frostReady, JSON.stringify(await page.evaluate(() => window.__EVERWORLD__.getSnapshot().frostveil.system)));

    // Side quest A — 盐镜中的旧影.
    const invBeforeA = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    await teleport(page, 'archive-case');
    await page.screenshot({ path: path.join(evidenceDir, 'phase09c-archive-case.png') });
    await interactAt(page, 'archive-case', 'frostveil-archive-case');
    let snapA = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C side quest A: archive case starts quest (stage 0 → 1)', snapA.frostveil.state.saltArchiveStage === 1, JSON.stringify(snapA.frostveil.state));
    await interactAt(page, 'archive-mirror', 'frostveil-archive-mirror');
    snapA = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C side quest A: salt mirror investigation advances (stage 1 → 2)', snapA.frostveil.state.saltArchiveStage === 2, JSON.stringify(snapA.frostveil.state));
    await interactAt(page, 'archive-ledger', 'frostveil-archive-ledger');
    snapA = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C side quest A: ridge ledger advances (stage 2 → 3)', snapA.frostveil.state.saltArchiveStage === 3, JSON.stringify(snapA.frostveil.state));
    await interactAt(page, 'archive-case', 'frostveil-archive-case');
    snapA = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const saltAfterA = countItem(snapA, 'frost-salt');
    const potionAfterA = countItem(snapA, 'healing-potion');
    check('09-C side quest A: hand-in completes (stage 3 → 4) and grants frost-salt×3 + healing-potion×1 once',
      snapA.frostveil.state.saltArchiveStage === 4 &&
      saltAfterA === countItem(invBeforeA, 'frost-salt') + 3 &&
      potionAfterA === countItem(invBeforeA, 'healing-potion') + 1,
      JSON.stringify({ stage: snapA.frostveil.state.saltArchiveStage, saltAfterA, potionAfterA }));
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(220);
    const repeatA = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C side quest A: reward idempotent on re-interaction',
      countItem(repeatA, 'frost-salt') === saltAfterA && countItem(repeatA, 'healing-potion') === potionAfterA,
      JSON.stringify({ salt: countItem(repeatA, 'frost-salt'), potion: countItem(repeatA, 'healing-potion') }));

    // Side quest B — 听风者的遗愿.
    const invBeforeB = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    await interactAt(page, 'wind-strip', 'frostveil-wind-strip');
    await page.screenshot({ path: path.join(evidenceDir, 'phase09c-wind-ridge.png') });
    let snapB = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C side quest B: wind strip starts quest (0 → 1)', snapB.frostveil.state.windVowStage === 1, JSON.stringify(snapB.frostveil.state));
    await interactAt(page, 'overlook', 'frostveil-ridge-overlook');
    snapB = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C side quest B: listening at ridge overlook advances (1 → 2)', snapB.frostveil.state.windVowStage === 2, JSON.stringify(snapB.frostveil.state));
    await interactAt(page, 'wind-stele', 'frostveil-wind-stele');
    snapB = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C side quest B: stele carving completes (2 → 3) and grants lamp-oil×2 + frost-salt×2',
      snapB.frostveil.state.windVowStage === 3 &&
      countItem(snapB, 'lamp-oil') === countItem(invBeforeB, 'lamp-oil') + 2 &&
      countItem(snapB, 'frost-salt') === countItem(invBeforeB, 'frost-salt') + 2,
      JSON.stringify({ stage: snapB.frostveil.state.windVowStage, lamp: countItem(snapB, 'lamp-oil'), salt: countItem(snapB, 'frost-salt') }));
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(220);
    const repeatB = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C side quest B: reward idempotent on re-interaction',
      countItem(repeatB, 'lamp-oil') === countItem(snapB, 'lamp-oil') && countItem(repeatB, 'frost-salt') === countItem(snapB, 'frost-salt'),
      'checked');

    // Ruin puzzle — 星光三镜.
    await interactAt(page, 'puzzle-claim', 'frostveil-puzzle-claim');
    const earlyClaim = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C puzzle: claim before solving is rejected and grants nothing',
      earlyClaim.frostveil.state.mirrorRewardClaimed === false && countItem(earlyClaim, 'frost-salt-tonic') === 0,
      JSON.stringify({ claimed: earlyClaim.frostveil.state.mirrorRewardClaimed, tonic: countItem(earlyClaim, 'frost-salt-tonic') }));
    await interactAt(page, 'puzzle-clue', 'frostveil-puzzle-clue');
    const clueRead = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C puzzle: clue stele is readable without altering puzzle state',
      clueRead.frostveil.state.mirrorA === 0 && clueRead.frostveil.state.mirrorB === 0 && clueRead.frostveil.state.mirrorC === 0 && clueRead.frostveil.state.mirrorSolved === false,
      JSON.stringify(clueRead.frostveil.state));
    // Retry loop: rotate left mirror 4 times (returns to north), then solve with one click on middle.
    for (let i = 0; i < 4; i += 1) {
      await interactAt(page, 'mirror-0', 'frostveil-mirror-0');
    }
    const afterLoop = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C puzzle: failed attempts can be retried indefinitely (4 rotations return to start)',
      afterLoop.frostveil.state.mirrorA === 0 && afterLoop.frostveil.state.mirrorSolved === false,
      JSON.stringify(afterLoop.frostveil.state));
    await teleport(page, 'mirror-1');
    await page.screenshot({ path: path.join(evidenceDir, 'phase09c-puzzle-mirrors.png') });
    await interactAt(page, 'mirror-1', 'frostveil-mirror-1');
    const solvedSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C puzzle: aligning mirrors to [north, east, north] solves puzzle and updates region visuals',
      solvedSnap.frostveil.state.mirrorA === 0 && solvedSnap.frostveil.state.mirrorB === 1 && solvedSnap.frostveil.state.mirrorC === 0 &&
      solvedSnap.frostveil.state.mirrorSolved === true && solvedSnap.frostveil.system.puzzleSolved === true &&
      JSON.stringify(solvedSnap.frostveil.system.puzzleMirrors) === JSON.stringify([0, 1, 0]),
      JSON.stringify({ state: solvedSnap.frostveil.state, system: solvedSnap.frostveil.system.puzzleMirrors }));
    const invBeforeClaim = solvedSnap;
    await interactAt(page, 'puzzle-claim', 'frostveil-puzzle-claim');
    const claimedSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C puzzle: claim grants frost-salt×2 + frost-salt-tonic×1 once',
      claimedSnap.frostveil.state.mirrorRewardClaimed === true &&
      countItem(claimedSnap, 'frost-salt') === countItem(invBeforeClaim, 'frost-salt') + 2 &&
      countItem(claimedSnap, 'frost-salt-tonic') === countItem(invBeforeClaim, 'frost-salt-tonic') + 1,
      JSON.stringify({ salt: countItem(claimedSnap, 'frost-salt'), tonic: countItem(claimedSnap, 'frost-salt-tonic') }));
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(220);
    const claimedRepeat = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C puzzle: reward idempotent on re-interaction',
      countItem(claimedRepeat, 'frost-salt') === countItem(claimedSnap, 'frost-salt') &&
      countItem(claimedRepeat, 'frost-salt-tonic') === countItem(claimedSnap, 'frost-salt-tonic'),
      'checked');

    // Phase 08 observatory loop remains intact alongside Phase 09 content.
    await interactAt(page, 'gate', 'frostveil-gate');
    await interactAt(page, 'basin', 'frostveil-basin-clue');
    await interactAt(page, 'ridge', 'frostveil-ridge-clue');
    await interactAt(page, 'observatory', 'frostveil-observatory');
    await page.waitForTimeout(300);
    const obsSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C regression: Phase 08 observatory calibration still completes and grants unique lens once',
      obsSnap.frostveil.state.rewardClaimed === true && countItem(obsSnap, 'stargazer-lens') === 1 && obsSnap.frostveil.state.observatoryLit === true,
      JSON.stringify({ state: obsSnap.frostveil.state, lens: countItem(obsSnap, 'stargazer-lens') }));
    await page.screenshot({ path: path.join(evidenceDir, 'phase09c-observatory-complete.png') });

    // Save, reload, continue: Phase 09 progress persists; rewards not duplicated.
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await waitApi(page);
    await startGameFromTitle(page, true);
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState?.();
      return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback';
    }, null, { timeout: 30_000 });
    const restored = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-D save/reload restores side quests, puzzle state, rewards and observatory without duplication',
      restored.frostveil.state.saltArchiveStage === 4 && restored.frostveil.state.windVowStage === 3 &&
      restored.frostveil.state.mirrorA === 0 && restored.frostveil.state.mirrorB === 1 && restored.frostveil.state.mirrorC === 0 &&
      restored.frostveil.state.mirrorSolved === true && restored.frostveil.state.mirrorRewardClaimed === true &&
      countItem(restored, 'stargazer-lens') === 1 && countItem(restored, 'frost-salt') === countItem(claimedSnap, 'frost-salt') &&
      countItem(restored, 'frost-salt-tonic') === countItem(claimedSnap, 'frost-salt-tonic'),
      JSON.stringify({ state: restored.frostveil.state, lens: countItem(restored, 'stargazer-lens'), salt: countItem(restored, 'frost-salt'), tonic: countItem(restored, 'frost-salt-tonic') }));

    // Workbench recipes via real station UI (grant missing ingredients first).
    await page.evaluate(() => {
      window.__EVERWORLD__.grantItem('frost-salt', 3);
      window.__EVERWORLD__.grantItem('starlight-grass', 2);
      window.__EVERWORLD__.grantItem('star-ore', 1);
      window.__EVERWORLD__.grantItem('lamp-oil', 1);
    });
    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench'));
    await page.waitForTimeout(350);
    const stationInteraction = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().interaction?.id ?? null);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(500);
    const stationOpen = await page.evaluate(() => !document.getElementById('station-panel')?.classList.contains('hidden'));
    const recipeInfo = await page.evaluate(() => {
      const ids = [...document.querySelectorAll('#station-recipes .recipe-card')].map((el) => el.getAttribute('data-recipe-id'));
      return {
        ids,
        tonicText: document.querySelector('[data-recipe-id="recipe-frost-salt-tonic"]')?.textContent ?? '',
        charmText: document.querySelector('[data-recipe-id="recipe-frost-salt-charm"]')?.textContent ?? '',
      };
    });
    check('09-C recipes: workbench UI lists frost-salt-tonic and frost-salt-charm recipes',
      stationOpen && recipeInfo.ids.includes('recipe-frost-salt-tonic') && recipeInfo.ids.includes('recipe-frost-salt-charm') &&
      recipeInfo.tonicText.includes('霜盐醒神饮') && recipeInfo.charmText.includes('霜晶护符'),
      JSON.stringify({ stationOpen, stationInteraction, recipeIds: recipeInfo.ids }));
    if (stationOpen) {
      const beforeCraft = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
      const tonicBtn = page.locator('[data-recipe-id="recipe-frost-salt-tonic"] .recipe-btn');
      if (await tonicBtn.count()) {
        await tonicBtn.click();
        await page.waitForTimeout(1100);
      }
      const afterTonic = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
      const charmBtn = page.locator('[data-recipe-id="recipe-frost-salt-charm"] .recipe-btn');
      if (await charmBtn.count()) {
        await charmBtn.click();
        await page.waitForTimeout(1250);
      }
      const afterCharm = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
      check('09-C recipes: crafting via station UI consumes materials and grants both items atomically',
        countItem(afterTonic, 'frost-salt-tonic') === countItem(beforeCraft, 'frost-salt-tonic') + 1 &&
        countItem(afterTonic, 'starlight-grass') === countItem(beforeCraft, 'starlight-grass') - 2 &&
        countItem(afterCharm, 'frost-salt-charm') === countItem(beforeCraft, 'frost-salt-charm') + 1 &&
        countItem(afterCharm, 'frost-salt') === countItem(beforeCraft, 'frost-salt') - 3 &&
        countItem(afterCharm, 'lamp-oil') === countItem(beforeCraft, 'lamp-oil') - 1,
        JSON.stringify({
          before: { tonic: countItem(beforeCraft, 'frost-salt-tonic'), salt: countItem(beforeCraft, 'frost-salt'), grass: countItem(beforeCraft, 'starlight-grass'), lamp: countItem(beforeCraft, 'lamp-oil') },
          afterTonic: { tonic: countItem(afterTonic, 'frost-salt-tonic'), salt: countItem(afterTonic, 'frost-salt'), grass: countItem(afterTonic, 'starlight-grass') },
          afterCharm: { charm: countItem(afterCharm, 'frost-salt-charm'), salt: countItem(afterCharm, 'frost-salt'), lamp: countItem(afterCharm, 'lamp-oil') },
        }));
      await page.keyboard.press('Escape');
      await page.waitForTimeout(250);
    } else {
      check('09-C recipes: crafting via station UI consumes materials and grants both items atomically', false, `station did not open; interaction=${stationInteraction}`);
    }

    // Region unload / re-entry resource lifecycle with Phase 09 content.
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 60));
    await teleport(page, 'basin');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 });
    const visit1 = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    await teleport(page, 'gate-return');
    await page.waitForTimeout(350);
    const unloaded = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C lifecycle: leaving Frostveil releases Phase 09 scope-owned objects (liveResources=0)',
      unloaded.frostveil.active === false && unloaded.frostveil.system.loaded === false && unloaded.frostveil.system.scope.liveResources === 0,
      JSON.stringify({ scope: unloaded.frostveil.system.scope, active: unloaded.frostveil.active }));
    await teleport(page, 'observatory');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 });
    const visit2 = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    check('09-C lifecycle: re-entry rebuilds identical resource count and restores puzzle visuals from saved state',
      visit2.frostveil.system.scope.liveResources === visit1.frostveil.system.scope.liveResources &&
      visit2.frostveil.system.questObjects === visit1.frostveil.system.questObjects &&
      visit2.frostveil.system.puzzleSolved === true &&
      JSON.stringify(visit2.frostveil.system.puzzleMirrors) === JSON.stringify([0, 1, 0]),
      JSON.stringify({ first: visit1.frostveil.system.scope.liveResources, second: visit2.frostveil.system.scope.liveResources, questObjects: visit2.frostveil.system.questObjects, mirrors: visit2.frostveil.system.puzzleMirrors, solved: visit2.frostveil.system.puzzleSolved, stateSolved: visit2.frostveil.state.mirrorSolved }));

    check('no browser console errors', consoleErrors.length === 0, JSON.stringify(consoleErrors.slice(0, 5)));
    check('no uncaught page errors', pageErrors.length === 0, JSON.stringify(pageErrors.slice(0, 5)));
  } catch (error) {
    check('e2e harness completed without exception', false, error instanceof Error ? error.stack ?? error.message : String(error));
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
  const passed = checks.filter((c) => c.ok).length;
  const result = { phase: '09', kind: 'headless-e2e', ranAt: new Date().toISOString(), passed, total: checks.length, checks };
  await mkdir(evidenceDir, { recursive: true });
  await writeFile(path.join(evidenceDir, 'phase09-e2e.json'), JSON.stringify(result, null, 2));
  console.log(`PHASE09 E2E: ${passed}/${checks.length} passed`);
  for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'} ${c.name}${c.ok ? '' : ` :: ${c.detail}`}`);
  process.exitCode = passed === checks.length ? 0 : 1;
}

void main();
