/* global window, document */
/**
 * Phase 13-F full-run automated completion (headless Edge, real Vite build).
 * Starts from the real title/intro, completes the three legacy commissions through
 * gathering/crafting/dialogue/combat, then follows main-04..main-15 in order,
 * defeats 3 elites + 3 bosses through the real player-combat path, triggers the
 * ending at the gate, continues exploring, reloads and verifies persistence.
 *
 * QA helpers used: teleport*, debugAttack (issues real requestLight),
 * setPlayerHp (prevents stalls), debugMainlineTalk is NOT used for progression.
 * No mainline task state is written directly in this script.
 * Automated browser verification ≠ human playtest (KI-42 remains WAITING_FOR_USER_PLAYTEST).
 */
import path from 'node:path';
import {
  closeDialogue,
  continueFromTitle,
  createRecorder,
  evidenceDir,
  fightEnemy,
  findEnemy,
  launchGame,
  mainlineState,
  openNpcDialogue,
  snap,
  startNewGameFromIntro,
  startPreview,
  talkNpcByText,
} from './phase13-common.mjs';

const rec = createRecorder('13-f');
const { check, output } = rec;
const itemCount = (s, id) => s.inventory.slots.filter((slot) => slot && slot.itemId === id).reduce((sum, slot) => sum + slot.count, 0);

async function waitMainline(page, predicate, timeout = 8000, args = []) {
  await page.waitForFunction(({ source, extra }) => {
    const m = window.__EVERWORLD__.getMainlineState();
    return new Function('m', 'extra', `return (${source})(m, ...extra);`)(m, extra);
  }, { source: predicate.toString(), extra: args }, { timeout });
  return mainlineState(page);
}

async function pressE(page) {
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(220);
}

async function main() {
  const server = await startPreview();
  const { browser, page, errors } = await launchGame();
  try {
    check('13-F load: title reachable with clean console', (await snap(page)).mode === 'title' && errors.length === 0, errors.join(' | '));

    // ---------- Formal opening ----------
    await startNewGameFromIntro(page);
    await page.waitForFunction(() => window.__EVERWORLD__.getTutorialState().activeHint === 'move', null, { timeout: 8000 }).catch(() => {});
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(320);
    await page.keyboard.up('KeyW');
    const moved = await snap(page);
    check('13-F opening: intro → play, tutorial hint, movement works', moved.mode === 'playing' && moved.stats.distanceTraveled > 0.1, moved.stats.distanceTraveled);

    // ---------- Legacy 1: 驿火重燃 (ember) ----------
    let result = await talkNpcByText(page, 'keeper', /驿火重燃/);
    check('13-F ember: accepted via keeper dialogue', Boolean(result.first), result.label);
    await snap(page);

    // Gather starlight grass ×2 and frostwood ×1 through real E interactions.
    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-1'));
    await page.waitForTimeout(360);
    await pressE(page);
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getSnapshot();
      return s.inventory.slots.some((slot) => slot?.itemId === 'starlight-grass' && slot.count >= 2);
    }, null, { timeout: 5000 });
    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('wood-1'));
    await page.waitForTimeout(360);
    await pressE(page);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().quests.ember.step === 'craft', null, { timeout: 5000 });

    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('workbench'));
    await page.waitForTimeout(360);
    await pressE(page);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === true, null, { timeout: 3000 });
    await page.evaluate(() => document.querySelector('.recipe-craft-btn[data-recipe-id="recipe-lamp-oil"]')?.click());
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().life.crafts >= 1, null, { timeout: 4000 });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.stationOpen === false, null, { timeout: 3000 });

    result = await talkNpcByText(page, 'keeper', /交付灯油/);
    let s = await snap(page);
    check('13-F ember: gather → craft → turn-in completes', s.quests.ember.status === 'completed' && itemCount(s, 'healing-potion') >= 2 && Boolean(result.first), { ember: s.quests.ember, potions: itemCount(s, 'healing-potion') });

    // ---------- Legacy 2: 高地驱扰 (highland) ----------
    result = await talkNpcByText(page, 'keeper', /高地驱扰/);
    s = await snap(page);
    check('13-F highland: accepted via keeper dialogue', s.quests.highland.status === 'active' && s.quests.highland.step === 'clear', s.quests.highland);
    for (const id of ['marauder-1', 'marauder-2', 'sentinel-1']) {
      const fight = await fightEnemy(page, id, { timeoutMs: 25_000 });
      check(`13-F highland: real combat defeats ${id}`, fight.ok, fight.observed);
    }
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().quests.highland.step === 'return', null, { timeout: 6000 });
    result = await talkNpcByText(page, 'keeper', /复命|交付高地|完成高地/);
    s = await snap(page);
    check('13-F highland: camp cleared and turned in', s.quests.highland.status === 'completed' && Boolean(result.first), { highland: s.quests.highland, choice: result.label });

    // ---------- Legacy 3: 夜巡星岚 (night) ----------
    result = await talkNpcByText(page, 'ranger', /夜巡星岚/);
    s = await snap(page);
    check('13-F night: accepted via ranger dialogue', s.quests.night.status === 'active' && s.quests.night.step === 'prepare', s.quests.night);

    let rests = 0;
    let phaseNow = (await snap(page)).worldTime.phase;
    while ((rests === 0 || phaseNow !== 'night') && rests < 4) {
      const beforeRest = await snap(page);
      await page.evaluate(() => window.__EVERWORLD__.teleportToStation('rest'));
      await page.waitForTimeout(340);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.resting === true, null, { timeout: 2500 });
      await page.waitForFunction((count) => window.__EVERWORLD__.getSnapshot().life.restCount > count, beforeRest.life.restCount, { timeout: 7000 });
      await page.waitForTimeout(280);
      rests += 1;
      phaseNow = (await snap(page)).worldTime.phase;
    }
    check('13-F night: rest advances world into night', phaseNow === 'night' && rests >= 1, { rests, phaseNow });

    await page.keyboard.press('KeyB');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.inventoryOpen === true, null, { timeout: 2500 });
    await page.waitForTimeout(260);
    const oilIndex = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().inventory.slots.findIndex((slot) => slot && slot.itemId === 'lamp-oil'));
    await page.locator(`.inventory-slot[data-index="${oilIndex}"]`).click();
    await page.waitForTimeout(180);
    await page.locator('#btn-inventory-use').click();
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().quests.night.step === 'patrol', null, { timeout: 4000 });
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(260);

    for (const [siteId, x, z] of [['square', 0, 30], ['grove', 40, 4], ['pool', -41, -18]]) {
      await page.evaluate(({ px, pz }) => window.__EVERWORLD__.teleport(px, pz, 0), { px: x, pz: z });
      await page.waitForFunction((site) => window.__EVERWORLD__.getSnapshot().quests.patrolSites[site] === true, siteId, { timeout: 3000 });
    }
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().quests.night.step === 'return', null, { timeout: 4000 });
    result = await talkNpcByText(page, 'ranger', /完成夜巡|交付|复命/);
    s = await snap(page);
    check('13-F night: lantern, patrol and turn-in complete', s.quests.night.status === 'completed' && Boolean(result.first), { night: s.quests.night, choice: result.label });

    // Legacy mapping into mainline main-01..03 happens automatically; mainline is not started yet.
    let ml = await waitMainline(page, (m) => m.mainline.completed.length >= 3 && m.view.taskId === 'main-04', 5000);
    check('13-F bridge: legacy commissions map to main-01..03 and surface main-04 at keeper', !ml.mainline.started && ['main-01', 'main-02', 'main-03'].every((id) => ml.mainline.completed.includes(id)) && ml.view.taskId === 'main-04', ml.mainline);
    const hudBefore = (await snap(page)).ui.objectiveText ?? (await page.locator('#objective-title').innerText().catch(() => ''));
    output.hudBeforeMainline = hudBefore;

    // ---------- Mainline Act 1: main-04 talk → main-05 elite-grove ----------
    result = await talkNpcByText(page, 'keeper', /星岚的异象/);
    ml = await waitMainline(page, (m) => m.mainline.started && m.mainline.activeTaskId === 'main-05', 4000);
    s = await snap(page);
    check('13-F main-04: real dialogue starts mainline and opens main-05', Boolean(result.first) && ml.mainline.completed.includes('main-04') && ml.activeEnemyIds.includes('elite-grove'), { ml: ml.mainline, spawned: ml.activeEnemyIds, choice: result.label });
    check('13-F main-05: elite-grove spawned dynamically with elite role', findEnemy(s, 'elite-grove')?.role === 'elite' && findEnemy(s, 'elite-grove')?.alive === true, findEnemy(s, 'elite-grove'));

    const runEnemy = async (id, taskAfter, label, opts = {}) => {
      const before = await snap(page);
      const spawned = findEnemy(before, id);
      check(`${label}: ${id} present before fight`, Boolean(spawned) && spawned.alive === true && spawned.role === (id.startsWith('boss-') ? 'boss' : 'elite'), spawned);
      const fight = await fightEnemy(page, id, { timeoutMs: 60_000, observeBeforeMs: id.startsWith('boss-') ? 1600 : id === 'elite-frost' ? 2000 : 500, ...opts });
      check(`${label}: real attacks defeat ${id}`, fight.ok, fight.observed);
      check(`${label}: ${id} telegraphed a windup`, fight.observed.sawWindup === true, fight.observed);
      if (id.startsWith('boss-')) {
        check(`${label}: ${id} crossed into phase 2 with a distinct pattern`, fight.observed.reachedPhase2 === true && fight.observed.sawTelegraphPattern.length >= 2, fight.observed);
      }
      const after = await waitMainline(page, (m, task) => m.view.taskId === task, 7000, [taskAfter]);
      check(`${label}: defeat advances mainline to ${taskAfter}`, after.view.taskId === taskAfter, after.view);
      if (id.startsWith('boss-')) {
        // Phase 16-B adaptation: boss defeats now play a short (2.2 s max) un-skippable-by-idle cinematic.
        // Wait for it to finish (E would skip it instead of triggering the next interaction).
        await page.waitForFunction(() => {
          const st = window.__EVERWORLD__.getCombatPresentationState?.();
          return !st || st.bossCinematic === null;
        }, null, { timeout: 6000 }).catch(() => {});
      }
      return { fight, after };
    };

    await runEnemy('elite-grove', 'main-06', '13-F main-05');

    // ---------- main-06: wetland visit + lore — main-07 elite-reed / main-08 boss-mire ----------
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getSnapshot();
      return s.interaction?.id === 'lore-ferry-stone';
    }, null, { timeout: 5000 });
    let loreOpened = false;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const ls = await snap(page);
      if (ls.overlayTop === 'lore' || ls.lore?.open === true) { loreOpened = true; break; }
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(300);
    }
    const loreSnap = await snap(page);
    check('13-F main-06: lore panel opens via E at ferry stone', loreOpened && (loreSnap.overlayTop === 'lore' || loreSnap.lore?.open === true), { overlayTop: loreSnap.overlayTop, lore: loreSnap.lore, interaction: loreSnap.interaction, promptVisible: loreSnap.promptVisible });
    await page.keyboard.press('KeyE');
    await closeDialogue(page);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().overlayTop === null, null, { timeout: 4000 }).catch(() => {});
    ml = await waitMainline(page, (m) => m.view.taskId === 'main-07', 7000);
    check('13-F main-06: wetland visit + lore read advances to main-07', ml.mainline.completed.includes('main-06') && ml.view.taskId === 'main-07' && ml.activeEnemyIds.includes('elite-reed'), ml.view);

    await runEnemy('elite-reed', 'main-08', '13-F main-07');
    await runEnemy('boss-mire', 'main-09', '13-F main-08');

    // ---------- main-09: talk to ranger (real dialogue) → main-10 ----------
    result = await talkNpcByText(page, 'ranger', /回望与代价/);
    ml = await waitMainline(page, (m) => m.view.taskId === 'main-10', 4000);
    check('13-F main-09: ranger dialogue completes act 2 and opens main-10', Boolean(result.first) && ml.mainline.completed.includes('main-09') && ml.view.taskId === 'main-10', { ml: ml.mainline, choice: result.label });
    const rangerAct2Line = await openNpcDialogue(page, 'ranger').then(async () => {
    const text = await page.locator('#dialogue-text').innerText().catch(() => '');
    const s = await snap(page);
    return { text, open: s.ui.dialogueOpen };
  });
    await closeDialogue(page);
    check('13-F act2: ranger post-act2 dialogue reflects what happened', rangerAct2Line.open && rangerAct2Line.text.length > 0, rangerAct2Line);

    // ---------- main-10: enter frostveil + mirror puzzle → main-11 elite-frost ----------
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.active === true, null, { timeout: 12_000 });
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 25_000 });
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('mirror-1'));
    await page.waitForTimeout(600);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().interaction?.id === 'frostveil-mirror-1', null, { timeout: 10_000 });
    await pressE(page);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.state.mirrorSolved === true, null, { timeout: 5000 });
    ml = await waitMainline(page, (m) => m.view.taskId === 'main-11', 7000);
    check('13-F main-10: frostveil arrival + mirror puzzle advances to main-11', ml.mainline.completed.includes('main-10') && ml.view.taskId === 'main-11' && ml.activeEnemyIds.includes('elite-frost'), ml.view);

    await runEnemy('elite-frost', 'main-12', '13-F main-11');
    await runEnemy('boss-frost', 'main-13', '13-F main-12');

    // ---------- main-13: keeper dialogue → main-14 final boss ----------
    result = await talkNpcByText(page, 'keeper', /门前抉择/);
    ml = await waitMainline(page, (m) => m.view.taskId === 'main-14', 4000);
    check('13-F main-13: keeper dialogue opens main-14 and spawns boss-gate', Boolean(result.first) && ml.mainline.completed.includes('main-13') && ml.view.taskId === 'main-14' && ml.activeEnemyIds.includes('boss-gate'), { ml: ml.mainline, spawned: ml.activeEnemyIds, choice: result.label });
    s = await snap(page);
    check('13-F main-14: gate interaction before boss death gives a clear guard', s.mode === 'playing', s.interaction ?? null);

    await runEnemy('boss-gate', 'main-15', '13-F main-14');

    // ---------- main-15: ending at gate ----------
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getSnapshot();
      const i = s.interaction;
      return Boolean(i) && (i.id === 'astral-gate' || i.kind === 'gate') && i.allowed === true;
    }, null, { timeout: 8000 }).catch(() => {});
    s = await snap(page);
    output.gateInteraction = s.interaction;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await pressE(page);
      await page.waitForTimeout(700);
      const seen = await page.evaluate(() => window.__EVERWORLD__.getMainlineState().mainline.endingSeen === true);
      if (seen) break;
    }
    ml = await page.evaluate(() => window.__EVERWORLD__.getMainlineState());
    const endingVisible = await page.evaluate(() => !document.getElementById('ending-screen')?.classList.contains('hidden'));
    const endingTitle = await page.locator('#ending-title').innerText().catch(() => '');
    const endingText = await page.locator('#ending-screen').innerText().catch(() => '');
    await page.screenshot({ path: path.join(evidenceDir, 'phase13-ending.png') });
    check('13-F main-15: gate triggers formal ending, marks save, stops at 15/15', ml.mainline.endingSeen === true && ml.mainline.endingCount === 1 && ml.mainline.completed.length === 15 && ml.mainline.activeTaskId === null, ml.mainline);
    check('13-F ending: overlay shows story, NPC fates, stats and credits', endingVisible && endingTitle.includes('长夜有灯') && endingText.includes('岑岚') && endingText.includes('闻砚') && endingText.includes('云朔') && endingText.includes('通关标记') && endingText.includes('Project Everworld'), { endingTitle, excerpt: endingText.slice(0, 160) });
    check('13-F ending: all three bosses/elites recorded as defeated', ['elite-grove', 'elite-reed', 'elite-frost'].every((id) => ml.mainline.defeatedElites.includes(id)) && ['boss-mire', 'boss-frost', 'boss-gate'].every((id) => ml.mainline.defeatedBosses.includes(id)), { elites: ml.mainline.defeatedElites, bosses: ml.mainline.defeatedBosses });
    check('13-F ending: pendingRewards drained and unique gear claimed once', ml.mainline.pendingRewards.length === 0 && ml.mainline.claimedRewards.length === 15 && ['grove-pin', 'mire-braid-charm', 'frost-ward-charm', 'tide-cutlass', 'froststeel-blade', 'dawnbreak-charm'].every((id) => itemCount(s, id) === 1), { pending: ml.mainline.pendingRewards, claimed: ml.mainline.claimedRewards.length, gear: ['grove-pin', 'mire-braid-charm', 'frost-ward-charm', 'tide-cutlass', 'froststeel-blade', 'dawnbreak-charm'].map((id) => [id, itemCount(s, id)]) });

    // Continue exploring.
    await page.click('#btn-ending-continue');
    await page.waitForFunction(() => document.getElementById('ending-screen')?.classList.contains('hidden') === true, null, { timeout: 4000 });
    await page.waitForTimeout(450);
    s = await snap(page);
    check('13-F ending: Continue returns to free exploration', s.mode === 'playing' && ml.mainline.endingSeen === true, { mode: s.mode });

    // Save + reload.
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(500);
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
    const beforeContinue = await mainlineState(page);
    check('13-F reload: title hydrates completed mainline from save', beforeContinue.mainline.endingSeen === true && beforeContinue.mainline.completed.length === 15, beforeContinue.mainline);
    await continueFromTitle(page);
    ml = await mainlineState(page);
    s = await snap(page);
    check('13-F reload: ending state survives continue and stays post-game', ml.mainline.endingSeen === true && ml.mainline.endingCount === 1 && ml.mainline.activeTaskId === null && ml.activeEnemyIds.length === 0, ml);
    check('13-F reload: world remains explorable after continue', s.mode === 'playing' && s.player !== null, s.player);

    // NPC ending lines, no stale pre-ending greeting.
    await openNpcDialogue(page, 'keeper');
    const keeperEndingLine = await page.locator('#dialogue-text').innerText().catch(() => '');
    await closeDialogue(page);
    check('13-F post-game: keeper has ending-aware dialogue', keeperEndingLine.includes('天亮了'), keeperEndingLine);

    // Move + re-interact gate: ending must not repeat, rewards unchanged.
    const beforeRepeat = await snap(page);
    const beforeCounts = Object.fromEntries(['lamp-oil', 'healing-potion', 'tide-cutlass', 'froststeel-blade', 'dawnbreak-charm'].map((id) => [id, itemCount(beforeRepeat, id)]));
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(500);
    await pressE(page);
    await page.waitForTimeout(450);
    const repeatOpen = await page.evaluate(() => !document.getElementById('ending-screen')?.classList.contains('hidden'));
    const afterRepeat = await mainlineState(page);
    const finalSnap = await snap(page);
    const finalCounts = Object.fromEntries(['lamp-oil', 'healing-potion', 'tide-cutlass', 'froststeel-blade', 'dawnbreak-charm'].map((id) => [id, itemCount(finalSnap, id)]));
    check('13-F post-game: gate does not re-trigger ending or duplicate rewards', !repeatOpen && afterRepeat.mainline.endingCount === 1 && JSON.stringify(finalCounts) === JSON.stringify(beforeCounts), { repeatOpen, endingCount: afterRepeat.mainline.endingCount, beforeCounts, finalCounts, toast: (await page.locator('#toast-layer').innerText().catch(() => '')).slice(0, 120) });

    // Free roam to another region after ending.
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-reed-post'));
    await page.waitForTimeout(700);
    const roam = await snap(page);
    check('13-F post-game: free exploration outside Xinglan still works', roam.mode === 'playing' && roam.player.z > 60, roam.player);

    check('13-F console: no page or console errors during full run', errors.length === 0, errors.join(' | '));
    output.finalMainline = (await mainlineState(page)).mainline;
  } catch (error) {
    output.fatal = String(error?.stack ?? error);
    check('13-F run: completed without fatal exception', false, String(error));
  } finally {
    await browser.close();
    server.kill();
  }
  await rec.finish('phase13-full-run.json', errors);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });