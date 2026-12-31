/* global window, indexedDB */
/**
 * Phase 13 focused browser verification (headless Edge, real build):
 *  A. mainline save compatibility (legacy v6 without mainline, corrupted mainline),
 *     mid-task refresh, monotonic progression, region switching;
 *  B. elite/boss encounter checks: telegraphed windups, phase 2, player death and
 *     full-HP respawn, no respawn after defeat, rewards claimed once;
 *  C. optional side stories: accept, insufficient-material guard, deliver once,
 *     duplicate talk does not duplicate rewards, persistence after reload.
 *
 * QA fixture: debugPrepareMainline(taskId) builds a valid monotonic prefix for
 * focused tests. It is NOT used by phase13-full-run.mjs, which never writes
 * mainline state directly. Automated browser verification ≠ human playtest.
 */
import {
  closeDialogue,
  continueFromTitle,
  createRecorder,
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

const rec = createRecorder('13-special');
const { check, output } = rec;
const itemCount = (s, id) => s.inventory.slots.filter((slot) => slot && slot.itemId === id).reduce((sum, slot) => sum + slot.count, 0);

async function pressE(page) {
  await page.keyboard.down('KeyE');
  await page.waitForTimeout(60);
  await page.keyboard.up('KeyE');
  await page.waitForTimeout(220);
}

async function rewriteSave(page, mode) {
  await page.evaluate(async (kind) => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('everworld-save', 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const data = await new Promise((resolve, reject) => {
      const tx = db.transaction('saves', 'readonly');
      const req = tx.objectStore('saves').get('slot-1');
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
    if (!data) { db.close(); throw new Error('no save record'); }
    if (kind === 'legacy-no-mainline') {
      delete data.mainline;
      data.version = 6;
    } else if (kind === 'corrupt-mainline') {
      data.mainline = { started: true, activeTaskId: 'bogus', completed: ['main-15', 'main-99'], endingSeen: 'yes', endingCount: 99, claimedRewards: 'x' };
    }
    await new Promise((resolve, reject) => {
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(data, 'slot-1');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    localStorage.setItem('everworld-save-slot-1', JSON.stringify(data));
  }, mode);
}

async function reloadAndContinue(page) {
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__) && window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await continueFromTitle(page);
}

async function gatherNode(page, nodeId, itemId, minCount) {
  await page.evaluate((id) => window.__EVERWORLD__.teleportToNode(id), nodeId);
  await page.waitForTimeout(420);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await pressE(page);
    const done = await page.waitForFunction(({ item, min }) => {
      const s = window.__EVERWORLD__.getSnapshot();
      return s.inventory.slots.some((slot) => slot?.itemId === item && slot.count >= min);
    }, { item: itemId, min: minCount }, { timeout: 2600 }).then(() => true).catch(() => false);
    if (done) return;
    await page.evaluate((id) => window.__EVERWORLD__.teleportToNode(id), nodeId);
    await page.waitForTimeout(420);
  }
  const shot = await snap(page);
  throw new Error(`gather failed: ${nodeId} ${itemId} interaction=${JSON.stringify(shot.interaction)} mode=${shot.mode} overlay=${shot.overlayTop}`);
}

async function main() {
  const server = await startPreview();
  const { browser, page, errors } = await launchGame();
  try {
    await startNewGameFromIntro(page);
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(400);

    // ---------- A1. legacy v6 save without mainline ----------
    await rewriteSave(page, 'legacy-no-mainline');
    await reloadAndContinue(page);
    let ml = await mainlineState(page);
    let s = await snap(page);
    check('13-special compat: legacy save without mainline loads cleanly', ml.mainline.started === false && ml.mainline.completed.length === 0 && ml.mainline.endingSeen === false && s.mode === 'playing', ml.mainline);

    // ---------- A2. corrupted mainline slice is sanitized ----------
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(350);
    await rewriteSave(page, 'corrupt-mainline');
    await reloadAndContinue(page);
    ml = await mainlineState(page);
    check('13-special compat: corrupted mainline slice is repaired, no crash', ml.mainline.endingSeen === false && !ml.mainline.completed.includes('main-99') && (ml.mainline.activeTaskId === null || /^main-\d\d$/.test(String(ml.mainline.activeTaskId))) && ml.mainline.endingCount === 0, ml.mainline);

    // ---------- A3. mainline start via real dialogue, idempotent repeat ----------
    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-04'));
    await page.waitForTimeout(350);
    ml = await mainlineState(page);
    check('13-special mainline: QA prefix main-04 sets valid completed prefix', ['main-01', 'main-02', 'main-03'].every((id) => ml.mainline.completed.includes(id)) && ml.view.taskId === 'main-04' && !ml.mainline.endingSeen, ml.mainline);

    let result = await talkNpcByText(page, 'keeper', /星岚的异象/);
    await page.waitForFunction(() => window.__EVERWORLD__.getMainlineState().view.taskId === 'main-05', null, { timeout: 5000 });
    ml = await mainlineState(page);
    check('13-special mainline: main-04 dialogue starts mainline and opens main-05', Boolean(result.first) && ml.mainline.started && ml.mainline.completed.includes('main-04') && ml.view.taskId === 'main-05' && ml.activeEnemyIds.includes('elite-grove'), { ml: ml.mainline, active: ml.activeEnemyIds });

    await openNpcDialogue(page, 'keeper');
    const keeperChoicesAfter = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().dialogue?.choices ?? []);
    await closeDialogue(page);
    ml = await mainlineState(page);
    check('13-special mainline: started task is not offered again at keeper', !keeperChoicesAfter.some((c) => String(c).includes('星岚的异象')) && ml.mainline.completed.filter((id) => id === 'main-04').length === 1, keeperChoicesAfter);

    // ---------- A4. mid-task refresh restores task and fresh elite ----------
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(400);
    await reloadAndContinue(page);
    ml = await mainlineState(page);
    s = await snap(page);
    const grove = findEnemy(s, 'elite-grove');
    check('13-special refresh: mid-main-05 reload restores task and full-HP elite', ml.mainline.started && ml.view.taskId === 'main-05' && ml.mainline.completed.includes('main-04') && grove?.alive === true && grove.hp === grove.maxHp, { ml: ml.mainline, grove });

    // ---------- C. optional side stories ----------
    result = await talkNpcByText(page, 'keeper', /岑岚的旧灯芯/);
    ml = await mainlineState(page);
    check('13-special side: keeper side quest accepted via dialogue', Boolean(result.first) && ml.mainline.sideKeeperStage === 1, { stage: ml.mainline.sideKeeperStage, choice: result.label });
    const beforeMats = await snap(page);
    result = await talkNpcByText(page, 'keeper', /交付旧灯芯材料/);
    ml = await mainlineState(page);
    const noMatsSnap = await snap(page);
    const noMatsToast = await page.locator('#toast-layer').innerText().catch(() => '');
    check('13-special side: delivery rejected without starlight-grass ×2', ml.mainline.sideKeeperStage === 1 && itemCount(noMatsSnap, 'healing-potion') === itemCount(beforeMats, 'healing-potion') && itemCount(noMatsSnap, 'starlight-grass') === itemCount(beforeMats, 'starlight-grass') && !result.first?.clicked && !noMatsToast.includes('交付成功'), { stage: ml.mainline.sideKeeperStage, choice: result.label, before: itemCount(beforeMats, 'starlight-grass'), after: itemCount(noMatsSnap, 'starlight-grass'), toast: noMatsToast.slice(0, 60) });

    await gatherNode(page, 'herb-1', 'starlight-grass', 2);
    const grassBefore = itemCount(await snap(page), 'starlight-grass');
    const potionsBefore = itemCount(await snap(page), 'healing-potion');
    result = await talkNpcByText(page, 'keeper', /交付旧灯芯材料/);
    ml = await mainlineState(page);
    s = await snap(page);
    check('13-special side: keeper delivery consumes 2 grass and grants potion once', Boolean(result.first) && ml.mainline.sideKeeperStage === 2 && itemCount(s, 'starlight-grass') === grassBefore - 2 && itemCount(s, 'healing-potion') === potionsBefore + 1, { stage: ml.mainline.sideKeeperStage, grassBefore, grass: itemCount(s, 'starlight-grass'), potionsBefore, potions: itemCount(s, 'healing-potion') });

    const potionsAfter = itemCount(s, 'healing-potion');
    await openNpcDialogue(page, 'keeper');
    const keeperTextAfter = await page.locator('#dialogue-text').innerText().catch(() => '');
    const keeperChoicesDone = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().dialogue?.choices ?? []);
    await closeDialogue(page);
    result = await talkNpcByText(page, 'keeper', /交付旧灯芯材料/);
    s = await snap(page);
    ml = await mainlineState(page);
    check('13-special side: completed keeper side has new line and no duplicate reward', ml.mainline.sideKeeperStage === 2 && itemCount(s, 'healing-potion') === potionsAfter && keeperTextAfter.length > 0 && !keeperChoicesDone.some((c) => String(c).includes('旧灯芯')), { stage: ml.mainline.sideKeeperStage, text: keeperTextAfter.slice(0, 40), choices: keeperChoicesDone, repeatClick: result.label });

    result = await talkNpcByText(page, 'ranger', /云朔的北行路签/);
    ml = await mainlineState(page);
    check('13-special side: ranger side quest accepted via dialogue', Boolean(result.first) && ml.mainline.sideRangerStage === 1, { stage: ml.mainline.sideRangerStage, choice: result.label });
    await gatherNode(page, 'ore-4', 'sunken-sand', 1);
    const sandBefore = itemCount(await snap(page), 'sunken-sand');
    const potionsBeforeRanger = itemCount(await snap(page), 'healing-potion');
    const tonicBefore = itemCount(await snap(page), 'frost-salt-tonic');
    result = await talkNpcByText(page, 'ranger', /交付北行路签材料/);
    ml = await mainlineState(page);
    s = await snap(page);
    check('13-special side: ranger delivery consumes sand and grants frost tonic once', Boolean(result.first) && ml.mainline.sideRangerStage === 2 && itemCount(s, 'sunken-sand') === sandBefore - 1 && itemCount(s, 'frost-salt-tonic') === tonicBefore + 1 && itemCount(s, 'healing-potion') === potionsBeforeRanger, { stage: ml.mainline.sideRangerStage, sandBefore, sand: itemCount(s, 'sunken-sand'), tonicBefore, tonic: itemCount(s, 'frost-salt-tonic'), potions: itemCount(s, 'healing-potion') });

    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(400);
    await reloadAndContinue(page);
    ml = await mainlineState(page);
    check('13-special side: side stage persists across reload', ml.mainline.sideKeeperStage === 2 && ml.mainline.sideRangerStage === 2, ml.mainline);

    // ---------- A5. region switch preserves progress; act 3 entry via mirror ----------
    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-10'));
    await page.waitForTimeout(350);
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.active === true, null, { timeout: 12_000 });
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 25_000 });
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(700);
    ml = await mainlineState(page);
    check('13-special region: leaving frostveil mid-main-10 keeps task state', ml.view.taskId === 'main-10' && !ml.mainline.completed.includes('main-10') && ml.activeEnemyIds.length === 0, ml);
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('mirror-1'));
    await page.waitForTimeout(600);
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().interaction?.id === 'frostveil-mirror-1', null, { timeout: 10_000 });
    await pressE(page);
    await page.waitForFunction(() => window.__EVERWORLD__.getMainlineState().view.taskId === 'main-11', null, { timeout: 8000 });
    ml = await mainlineState(page);
    check('13-special region: returning to frostveil and solving mirror opens main-11', ml.mainline.completed.includes('main-10') && ml.view.taskId === 'main-11' && ml.activeEnemyIds.includes('elite-frost'), ml.view);

    // ---------- B. battle: elite → boss with player death and respawn ----------
    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-07'));
    await page.waitForTimeout(500);
    s = await snap(page);
    const reed = findEnemy(s, 'elite-reed');
    check('13-special elite: elite-reed has elite role and distinct HP', reed?.role === 'elite' && reed.maxHp === 140 && reed.alive === true, reed);
    let fight = await fightEnemy(page, 'elite-reed', { timeoutMs: 45_000, observeBeforeMs: 700 });
    check('13-special elite: elite-reed defeated through real attacks with windup', fight.ok && fight.observed.sawWindup === true, fight.observed);
    await page.waitForFunction(() => window.__EVERWORLD__.getMainlineState().view.taskId === 'main-08', null, { timeout: 8000 });

    // Player dies during boss-mire encounter → respawn, boss resets fresh at full HP, task stays main-08.
    await page.evaluate(() => window.__EVERWORLD__.teleportNearEnemy('boss-mire', 2.0));
    await page.waitForTimeout(400);
    for (let i = 0; i < 4; i += 1) await page.evaluate(() => window.__EVERWORLD__.debugAttack(false));
    await page.waitForTimeout(300);
    s = await snap(page);
    const mireHurt = findEnemy(s, 'boss-mire');
    await page.evaluate(() => window.__EVERWORLD__.damagePlayer(9999));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().combat.phase === 'dead', null, { timeout: 4000 }).catch(() => {});
    const deadPhase = (await snap(page)).combat.phase;
    await page.waitForFunction(() => {
      const v = window.__EVERWORLD__.getSnapshot();
      return v.combat.phase !== 'dead' && v.player && Math.hypot(v.player.x, v.player.z - 35) < 4;
    }, null, { timeout: 9000 });
    await page.waitForTimeout(450);
    s = await snap(page);
    ml = await mainlineState(page);
    const mireAfter = findEnemy(s, 'boss-mire');
    check('13-special death: player dies in boss fight and respawns at camp', deadPhase === 'dead' && s.combat.phase !== 'dead' && s.mode === 'playing' && Math.hypot(s.player.x, s.player.z - 35) < 4, { deadPhase, phase: s.combat.phase, player: s.player });
    check('13-special death: boss resets to full HP and task remains main-08', mireHurt && mireHurt.hp < mireHurt.maxHp && mireAfter?.alive === true && mireAfter.hp === mireAfter.maxHp && ml.view.taskId === 'main-08' && !ml.mainline.completed.includes('main-08'), { hurt: mireHurt?.hp, after: mireAfter, task: ml.view.taskId });

    fight = await fightEnemy(page, 'boss-mire', { timeoutMs: 60_000, observeBeforeMs: 1600 });
    check('13-special boss: boss-mire crosses phase 2 with distinct patterns', fight.ok && fight.observed.sawWindup && fight.observed.reachedPhase2 && fight.observed.sawTelegraphPattern.length >= 2, fight.observed);
    await page.waitForFunction(() => window.__EVERWORLD__.getMainlineState().view.taskId === 'main-09', null, { timeout: 8000 });
    // Phase 16-B adaptation: let the short boss defeat cinematic finish before further input.
    await page.waitForFunction(() => window.__EVERWORLD__.getCombatPresentationState?.().bossCinematic === null, null, { timeout: 6000 }).catch(() => {});
    ml = await mainlineState(page);
    s = await snap(page);
    check('13-special boss: boss-mire reward claimed once', ml.mainline.claimedRewards.includes('main-08') && ml.mainline.pendingRewards.length === 0 && itemCount(s, 'mire-braid-charm') === 1, { claimed: ml.mainline.claimedRewards.filter((id) => id === 'main-08'), charm: itemCount(s, 'mire-braid-charm') });

    // No respawn and no duplicate claim after reload.
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(400);
    await reloadAndContinue(page);
    ml = await mainlineState(page);
    s = await snap(page);
    check('13-special boss: defeated boss does not respawn and cannot be rewarded twice', !ml.mainline.defeatedBosses.filter((id) => id === 'boss-mire').includes(undefined) && ml.activeEnemyIds.length === 0 && findEnemy(s, 'boss-mire') === undefined && ml.mainline.claimedRewards.filter((id) => id === 'main-08').length === 1 && itemCount(s, 'mire-braid-charm') === 1, { active: ml.activeEnemyIds, charm: itemCount(s, 'mire-braid-charm') });

    // ---------- B2. boss-frost & boss-gate focused checks ----------
    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-12'));
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.active === true, null, { timeout: 12_000 });
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 25_000 });
    await page.waitForTimeout(500);
    fight = await fightEnemy(page, 'boss-frost', { timeoutMs: 60_000, observeBeforeMs: 1800 });
    check('13-special boss: boss-frost phase 2, ranged pressure and distinct patterns', fight.ok && fight.observed.sawWindup && fight.observed.reachedPhase2 && fight.observed.sawTelegraphPattern.length >= 2, fight.observed);
    await page.waitForFunction(() => window.__EVERWORLD__.getMainlineState().view.taskId === 'main-13', null, { timeout: 8000 });

    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-14'));
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(600);
    fight = await fightEnemy(page, 'boss-gate', { timeoutMs: 70_000, observeBeforeMs: 1600 });
    check('13-special boss: boss-gate phase 2, telegraphed windups and distinct patterns', fight.ok && fight.observed.sawWindup && fight.observed.reachedPhase2 && fight.observed.sawTelegraphPattern.length >= 2, fight.observed);
    await page.waitForFunction(() => window.__EVERWORLD__.getMainlineState().view.taskId === 'main-15', null, { timeout: 8000 });
    ml = await mainlineState(page);
    s = await snap(page);
    const uniqueGear = ['mire-braid-charm', 'froststeel-blade', 'dawnbreak-charm'];
    check('13-special boss: later unique rewards are single-copy and pending drained', ml.mainline.pendingRewards.length === 0 && uniqueGear.every((id) => itemCount(s, id) <= 1), { gear: uniqueGear.map((id) => [id, itemCount(s, id)]), pending: ml.mainline.pendingRewards });

    check('13-special console: no page or console errors', errors.length === 0, errors.join(' | '));
    output.finalMainline = (await mainlineState(page)).mainline;
  } catch (error) {
    output.fatal = String(error?.stack ?? error);
    check('13-special run: completed without fatal exception', false, String(error));
  } finally {
    await browser.close();
    server.kill();
  }
  await rec.finish('phase13-special-e2e.json', errors);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });