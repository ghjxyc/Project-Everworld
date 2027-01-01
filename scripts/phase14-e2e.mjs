/* global window */
/**
 * Phase 14 automated browser verification (headless Edge).
 * Covers 14-B guidance/hints/act transition, 14-C boss banner & real combat flow,
 * 14-D ending presentation, persistent dawn and post-ending reload.
 * Automated browser verification is NOT human playtesting (KI-42 stays open).
 */
import path from 'node:path';
import {
  evidenceDir,
  startPreview,
  createRecorder,
  launchGame,
  snap,
  mainlineState,
  startNewGameFromIntro,
  openNpcDialogue,
  closeDialogue,
  fightEnemy,
} from './phase13-common.mjs';

const { output, checks, check } = createRecorder('14-e2e');

async function waitFor(page, fn, arg, timeout = 5000) {
  await page.waitForFunction(fn, arg, { timeout });
}

async function fightBossWithBanner(page) {
  const observed = { introBanner: null, phaseBanner: null, defeatBanner: null, reachedPhase2: false, sawWindup: false };
  await page.evaluate(() => {
    const w = window.__EVERWORLD__;
    w.teleportNearEnemy('boss-gate', 7.5);
    w.setPlayerHp(w.getSnapshot().combat.playerMaxHp);
  });
  await page.waitForTimeout(900);
  let s = await snap(page);
  observed.introBanner = s.bossBanner;
  await page.screenshot({ path: path.join(evidenceDir, 'phase14-e2e-boss-intro.png') });

  let lastTeleport = Date.now();
  let lastHeal = Date.now();
  let pausedUntil = 0;
  let pauseEntered = false;
  const deadline = Date.now() + 55_000;
  while (Date.now() < deadline) {
    const now = Date.now();
    s = await page.evaluate(({ heal, observe }) => {
      const w = window.__EVERWORLD__;
      if (heal) w.setPlayerHp(w.getSnapshot().combat.playerMaxHp);
      return observe ? w.getSnapshot() : w.debugAttack(false);
    }, { heal: now - lastHeal > 700, observe: now < pausedUntil });
    if (now - lastHeal > 700) lastHeal = now;
    const boss = s.combat.enemies.find((e) => e.id === 'boss-gate');
    if (!boss || !boss.alive) {
      await page.waitForTimeout(450);
      s = await snap(page);
      observed.defeatBanner = s.bossBanner;
      break;
    }
    if (boss.phase >= 2) {
      observed.reachedPhase2 = true;
      if (!pauseEntered) {
        pauseEntered = true;
        pausedUntil = now + 2200;
      }
      if (s.bossBanner.visible && s.bossBanner.kicker.includes('第二阶段')) {
        observed.phaseBanner = s.bossBanner;
        await page.screenshot({ path: path.join(evidenceDir, 'phase14-e2e-boss-phase2.png') });
      }
    }
    if (boss.state === 'windup') observed.sawWindup = true;
    if (now - lastTeleport > 450) {
      await page.evaluate(() => {
        const w = window.__EVERWORLD__;
        w.teleportNearEnemy('boss-gate', 2.1);
      });
      lastTeleport = now;
    }
    await page.waitForTimeout(65);
  }
  await page.waitForTimeout(700);
  return observed;
}

async function main() {
  let server = null;
  let game = null;
  try {
    server = await startPreview();
    game = await launchGame({ width: 1280, height: 720 });
    const { page, errors } = game;
    await startNewGameFromIntro(page);

    // --- 14-A/B: mainline guidance in HUD + minimap ---
    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-06'));
    await page.evaluate(() => window.__EVERWORLD__.teleport(0, 50, 0));
    await page.waitForTimeout(650);
    let s = await snap(page);
    const detail = await page.locator('#objective-detail').innerText();
    check('14-B guidance: main-06 starts by pointing to wetland entry', s.mainlineGuidance?.targetId === 'wetland-entry' && s.mainlineGuidance.x === 0 && s.mainlineGuidance.z === 68, s.mainlineGuidance);
    check('14-B guidance: minimap uses active mainline target', s.minimapObjective.targetId === 'wetland-entry' && s.minimapObjective.source === 'main-quest', s.minimapObjective);
    check('14-B guidance: HUD objective detail includes distance text', detail.includes('最近目标') && detail.includes('沉星渡渡口'), detail);

    await page.evaluate(() => window.__EVERWORLD__.teleport(0, 70, 0));
    await page.waitForTimeout(500);
    s = await snap(page);
    check('14-B guidance: after entering wetland, main-06 target switches to ferry log', s.mainlineGuidance?.targetId === 'wetland-ferry-log' && s.mainlineGuidance.x === -20, s.mainlineGuidance);

    // Progress hint in NPC dialogue.
    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-05'));
    await page.waitForTimeout(300);
    await openNpcDialogue(page, 'keeper');
    const keeperLines = [];
    for (let i = 0; i < 10; i += 1) {
      const d = await snap(page);
      if (!d.ui.dialogueOpen) break;
      if (d.dialogue?.text) keeperLines.push(d.dialogue.text);
      if (d.dialogue?.isLastLine && (d.dialogue.choices?.length ?? 0) > 0) break;
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(180);
    }
    check('14-B dialogue: keeper adds contextual progress hint for main-05', keeperLines.some((line) => line.includes('东林') && line.includes('侧开')), keeperLines);
    await closeDialogue(page);

    // Act transition toast after real elite-grove combat.
    const eliteFight = await fightEnemy(page, 'elite-grove', { timeoutMs: 25_000 });
    await page.waitForTimeout(550);
    s = await snap(page);
    const toastText = await page.locator('#toast-layer').innerText().catch(() => '');
    const ml = await mainlineState(page);
    check('14-B transition: defeating elite-grove advances to main-06 with real combat', eliteFight.ok && ml.mainline.activeTaskId === 'main-06' && ml.mainline.completed.includes('main-05'), { fight: eliteFight, active: ml.mainline.activeTaskId });
    check('14-B transition: act-2 toast appears once on entering main-06', toastText.includes('第二幕 · 沉星渡湿地') && toastText.includes('南坡缺口'), toastText.replace(/\s+/g, ' ').slice(0, 220));

    // --- 14-C: real dodge input, boss intro/phase/defeat banners ---
    const beforeDodge = await snap(page);
    await page.keyboard.press('KeyF');
    await page.waitForTimeout(450);
    const afterDodge = await snap(page);
    check('14-C combat: real F dodge input increments dodgeCount', afterDodge.combat.dodgeCount > beforeDodge.combat.dodgeCount, { before: beforeDodge.combat.dodgeCount, after: afterDodge.combat.dodgeCount });

    await page.evaluate(() => window.__EVERWORLD__.debugPrepareMainline('main-14'));
    await page.waitForTimeout(550);
    const observed = await fightBossWithBanner(page);
    s = await snap(page);
    const afterBoss = await mainlineState(page);
    check('14-C boss: boss-gate intro banner appears on alert', Boolean(observed.introBanner?.visible) && observed.introBanner?.kicker.includes('BOSS') && observed.introBanner?.title.includes('守夜残影'), observed.introBanner);
    check('14-C boss: real attacks drive boss-gate to phase 2 with telegraph', observed.reachedPhase2 && observed.sawWindup, observed);
    check('14-C boss: phase-two banner names 无相 and cross/ring hint', Boolean(observed.phaseBanner) && observed.phaseBanner.title.includes('无相') && observed.phaseBanner.hint.includes('十字'), observed.phaseBanner);
    check('14-C boss: defeat banner appears after kill', Boolean(observed.defeatBanner?.visible) && observed.defeatBanner?.kicker.includes('BOSS 已击败'), observed.defeatBanner);
    check('14-C boss: boss-gate kill advances mainline to main-15', afterBoss.mainline.activeTaskId === 'main-15', afterBoss.mainline);

    // Real damage + death/respawn flow, keeping mainline progress.
    await page.evaluate(() => window.__EVERWORLD__.damagePlayer(9999));
    await page.waitForTimeout(250);
    const dead = await snap(page);
    check('14-C death: lethal damage enters dead state', dead.combat.phase === 'dead' && dead.combat.playerHp === 0, { phase: dead.combat.phase, hp: dead.combat.playerHp });
    await waitFor(page, () => window.__EVERWORLD__.getSnapshot().combat.phase !== 'dead', null, 8000);
    await page.waitForTimeout(800);
    const revived = await snap(page);
    check('14-C death: respawn restores HP and keeps main-15 progress', revived.combat.phase !== 'dead' && revived.combat.playerHp > 0 && revived.mainline.state.activeTaskId === 'main-15' && revived.mainline.state.endingSeen === false, { phase: revived.combat.phase, hp: revived.combat.playerHp, active: revived.mainline.state.activeTaskId });

    // --- 14-D: ending presentation, persistent dawn, continue, reload ---
    const beforeEnding = await snap(page);
    const beforeCounts = JSON.stringify(beforeEnding.inventory.slots);
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyE');
    await waitFor(page, () => window.__EVERWORLD__.getSnapshot().overlayTop === 'ending', null, 5000);
    await page.waitForTimeout(900);
    const ending = await snap(page);
    const endingEnterClass = await page.locator('#ending-screen').getAttribute('class');
    await page.screenshot({ path: path.join(evidenceDir, 'phase14-e2e-ending.png') });
    check('14-D ending: overlay opens with chapter + v1.10.0 subtitle and credits', ending.ending.visible && ending.ending.chapter.includes('终章') && ending.ending.subtitle.includes('v1.10.0') && ending.ending.credits.some((line) => line.includes('v1.10.0')), ending.ending);
    check('14-D ending: staged dawn entry animation class is applied', endingEnterClass.includes('ending-enter'), endingEnterClass);
    check('14-D ending: continue keeps single continue button with save hint', ending.ending.continueLabel === '继续探索' && ending.ending.continueHint.includes('通关标记已保存'), { label: ending.ending.continueLabel, hint: ending.ending.continueHint });
    check('14-D ending: world settles into dawn while overlay is open', ending.environment.phase === 'dawn', { env: ending.environment.phase });
    check('14-D ending: ending state recorded exactly once (15/15, endingCount=1)', ending.mainline.state.endingSeen && ending.mainline.state.endingCount === 1 && ending.mainline.state.completed.length === 15, ending.mainline.state);

    await page.click('#btn-ending-continue');
    await page.waitForTimeout(700);
    const afterContinue = await snap(page);
    const hudClock = await page.locator('#world-clock-label').innerText().catch(() => '');
    const slotsAfterContinue = JSON.stringify(afterContinue.inventory.slots);
    check('14-D post-ending: Continue closes overlay and returns to exploration', afterContinue.overlayTop === null && afterContinue.mode === 'playing' && afterContinue.ending.visible === false, { top: afterContinue.overlayTop, mode: afterContinue.mode });
    check('14-D post-ending: dawn persists after closing overlay and HUD clock shows 天明', afterContinue.environment.phase === 'dawn' && hudClock.includes('天明'), { env: afterContinue.environment.phase, clock: hudClock });
    check('14-D post-ending: no duplicate rewards on continue', slotsAfterContinue === beforeCounts, { before: beforeCounts, after: slotsAfterContinue });

    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(300);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(700);
    const repeat = await snap(page);
    check('14-D post-ending: gate does not re-open ending or increment endingCount', repeat.overlayTop !== 'ending' && repeat.mainline.state.endingCount === 1, { top: repeat.overlayTop, count: repeat.mainline.state.endingCount });

    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(350);
    await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
    await waitFor(page, () => window.__EVERWORLD__?.getSnapshot().mode === 'title', null, 30_000);
    await page.click('#btn-continue');
    await waitFor(page, () => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, 10_000);
    await page.waitForTimeout(1100);
    const reloaded = await snap(page);
    check('14-D persistence: reload after ending restores post-game dawn state', reloaded.mainline.state.endingSeen === true && reloaded.mainline.state.endingCount === 1 && reloaded.environment.phase === 'dawn' && reloaded.mainline.view.taskId === null, { endingSeen: reloaded.mainline.state.endingSeen, env: reloaded.environment.phase });

    check('14-e2e console: no page or console errors', errors.length === 0, errors.join(' | '));
    await page.evaluate(() => window.__EVERWORLD__.clearSave()).catch(() => {});
  } catch (error) {
    check('14-e2e run: completed without fatal exception', false, String(error?.stack ?? error));
  } finally {
    if (game?.browser) await game.browser.close();
    if (server) server.kill();
  }
  output.checks = checks;
  output.passed = checks.length > 0 && checks.every((c) => c.ok);
  output.summary = `${checks.filter((c) => c.ok).length}/${checks.length} checks passed`;
  await (await import('node:fs/promises')).writeFile(path.join(evidenceDir, 'phase14-e2e.json'), JSON.stringify(output, null, 2));
  console.log(output.summary);
  if (!output.passed) process.exitCode = 1;
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
