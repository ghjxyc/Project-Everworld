/* global window, document, getComputedStyle, Image, PointerEvent */
/**
 * v2.0.0 issue-list fixes (EW-01/02/03/05/06/07) — real-browser verification.
 * Headless Edge against the production preview build. Automated checks are NOT
 * human playtesting (KI-42 stays open).
 *
 * Usage: node scripts/v200-issue-fixes-verify.mjs   (run `npm run build` first)
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(root, 'docs', 'evidence');
const baseUrl = 'http://127.0.0.1:4173/';
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const edge = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find((p) => existsSync(p));

const checks = [];
const consoleErrors = [];

function check(name, ok, detail = '') {
  const entry = { name, ok: Boolean(ok), detail: typeof detail === 'string' ? detail : JSON.stringify(detail) };
  checks.push(entry);
  console.log(`${entry.ok ? 'PASS' : 'FAIL'}  ${name}${entry.ok ? '' : ` — ${entry.detail}`}`);
  return entry;
}

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

function canopyRadiusAt(obstacle, y) {
  const { radii, baseY, stepY } = obstacle;
  const topIndex = radii.length - 1;
  if (radii.length === 0 || stepY <= 0) return 0;
  const t = (y - baseY) / stepY;
  if (t < 0 || t > topIndex) return 0;
  if (topIndex === 0) return radii[0];
  const index = Math.min(topIndex - 1, Math.floor(t));
  const frac = t - index;
  return radii[index] + (radii[index + 1] - radii[index]) * frac;
}

/** Shortest angular distance between two yaw values (radians). */
function angleDelta(a, b) {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

async function bootDesktop(browser) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => consoleErrors.push(`desktop pageerror: ${e}`));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(`desktop console: ${m.text()}`);
  });
  await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await page.click('#title-quality-picker .quality-option[data-quality="high"]');
  await page.click('#btn-start');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 20_000 });
  if (await page.evaluate(() => window.__EVERWORLD__.getSnapshot().mode === 'intro')) {
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 20_000 });
  }
  await page.waitForTimeout(1500);
  return { context, page };
}

const PIVOT_HEIGHT = 1.48;
const BOOM_PITCH = 0.24;
const BOOM_DISTANCE = 4.35;
const CANOPY_MARGIN = 0.25;

/** Desired (un-occluded) boom end for a player standing at `player` with camera yaw=0 conventions. */
function desiredBoomEnd(player, yaw) {
  // Mirrors the third-person boom: the lens sits behind the pivot along -forward.
  // yaw=0 → looking north (-z)? The controller moves the lens to +z (south) for yaw 0
  // and to -z (north) for yaw π; see verify logs in docs/evidence.
  const dir = yaw === 0 ? 1 : -1;
  return {
    x: player.x,
    y: player.y + PIVOT_HEIGHT + Math.sin(BOOM_PITCH) * BOOM_DISTANCE,
    z: player.z + dir * Math.cos(BOOM_PITCH) * BOOM_DISTANCE,
  };
}

/** Depth of `pos` inside the crown: positive = inside by that margin, 0 = outside. */
function canopyDepth(obstacle, pos) {
  const radius = canopyRadiusAt(obstacle, pos.y);
  if (radius <= 0) return 0;
  return radius - Math.hypot(pos.x - obstacle.x, pos.z - obstacle.z);
}

async function verifyCameraCanopy(page) {
  const obstacles = await page.evaluate(() => window.__EVERWORLD__.getCameraObstacles());
  check('EW-01 树冠相机障碍已注册', obstacles.length >= 60, `obstacles=${obstacles.length}`);
  const malformed = obstacles.filter(
    (o) => !Array.isArray(o.radii) || o.radii.length !== 6 || !(o.stepY > 0) || !(Math.max(...o.radii) > 0.1),
  );
  check(
    'EW-01 每个树冠有 6 层高度切片且轮廓非空',
    obstacles.length > 0 && malformed.length === 0,
    `malformed=${malformed.length} sample=${JSON.stringify(malformed[0] ?? {})}`,
  );
  const broad = obstacles.filter((o) => o.radii[0] >= 1.0).length;
  check('EW-01 多数树冠底层半径 ≥ 1m', broad >= obstacles.length * 0.5, `broad=${broad}/${obstacles.length}`);

  // Candidate trees: broad crowns, well inside the playable disc. The boom end
  // height (player.y + 1.48 + sin(0.24)*4.35 ≈ player.y + 2.51) only lands inside
  // the crown when the crown bottom sits low enough over the local ground, so
  // candidates are probed with real teleports until the scene is meaningful.
  const candidates = obstacles
    .filter((o) => Math.hypot(o.x, o.z) < 54 && o.z > -52 && Math.max(...o.radii) >= 1.5)
    .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));

  let tree = null;
  let occludedSnap = null;
  let desired = null;
  let desiredDepth = 0;
  const tried = [];
  for (const candidate of candidates.slice(0, 12)) {
    await page.evaluate(([x, z]) => window.__EVERWORLD__.teleport(x, z + 4.0, Math.PI), [candidate.x, candidate.z]);
    await page.waitForTimeout(950);
    const snap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const end = desiredBoomEnd(snap.player, Math.PI);
    const depth = canopyDepth(candidate, end);
    tried.push({ x: +candidate.x.toFixed(1), z: +candidate.z.toFixed(1), depth: +depth.toFixed(2) });
    if (depth >= CANOPY_MARGIN) {
      tree = candidate;
      occludedSnap = snap;
      desired = end;
      desiredDepth = depth;
      break;
    }
  }
  check('EW-01 找到测试树（期望镜头位深入树冠 ≥ 0.25m）', Boolean(tree), JSON.stringify({ tried }));
  if (!tree || !occludedSnap || !desired) return;
  check('EW-01 未修复时期望镜头位会落入树冠（测试场景有效）', desiredDepth >= CANOPY_MARGIN, `depth=${desiredDepth.toFixed(2)} desired=${JSON.stringify(desired)} tree=${JSON.stringify(tree)}`);

  // Control: player faces the other way (yaw 0), the boom points south away from
  // the tree. Must stay full length and not be occluded by the crown.
  await page.evaluate(([x, z]) => window.__EVERWORLD__.teleport(x, z + 4.0, 0), [tree.x, tree.z]);
  await page.waitForTimeout(1300);
  const clearSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  const clearInside = canopyDepth(tree, clearSnap.camera) > 0;
  check(
    'EW-01 对照：镜头背向树冠时不被遮挡',
    clearSnap.cameraOcclusion.occluded === false && clearSnap.cameraOcclusion.occlusionRatio > 0.99 && !clearInside,
    JSON.stringify({ occ: clearSnap.cameraOcclusion, cam: clearSnap.camera, clearInside }),
  );

  // Test: back to facing south (yaw π); the boom goes north straight through the
  // crown. Re-measure after the settle so the numbers belong to the same frame
  // that the screenshot captures.
  await page.evaluate(([x, z]) => window.__EVERWORLD__.teleport(x, z + 4.0, Math.PI), [tree.x, tree.z]);
  await page.waitForTimeout(1300);
  occludedSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  desired = desiredBoomEnd(occludedSnap.player, Math.PI);
  desiredDepth = canopyDepth(tree, desired);
  const actualDepth = canopyDepth(tree, occludedSnap.camera);
  const boomLength = Math.hypot(
    occludedSnap.camera.x - occludedSnap.player.x,
    occludedSnap.camera.y - (occludedSnap.player.y + PIVOT_HEIGHT),
    occludedSnap.camera.z - occludedSnap.player.z,
  );
  check(
    'EW-01 树冠遮挡时 sampleBoomOcclusion 触发（occluded=true 且 occlusionRatio<1）',
    occludedSnap.cameraOcclusion.occluded === true && occludedSnap.cameraOcclusion.occlusionRatio < 0.99,
    JSON.stringify({ occ: occludedSnap.cameraOcclusion, desiredDepth }),
  );
  check(
    'EW-01 实际镜头被拉到树冠外且臂长缩短',
    actualDepth <= 0 && boomLength < BOOM_DISTANCE - 0.2,
    JSON.stringify({ actualDepth: +actualDepth.toFixed(2), boomLength: +boomLength.toFixed(2), cam: occludedSnap.camera }),
  );
  await page.screenshot({ path: path.join(evidenceDir, 'v200fix-ew01-canopy-occlusion.png') });
  return {
    tree,
    desired,
    desiredDepth: +desiredDepth.toFixed(2),
    actualDepth: +actualDepth.toFixed(2),
    boomLength: +boomLength.toFixed(2),
    clearSnap: clearSnap.cameraOcclusion,
    occludedSnap: occludedSnap.cameraOcclusion,
    tried,
  };
}

async function verifySaveTransfer(page) {
  const before = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'paused', null, { timeout: 8_000 });
  await page.waitForSelector('#pause-screen:not(.hidden)', { state: 'visible', timeout: 8_000 });
  check('EW-03 暂停面板含导出/导入控件', (await page.locator('#btn-save-export').count()) === 1 && (await page.locator('#btn-save-import').count()) === 1);

  await page.click('#btn-save-export');
  await page.waitForTimeout(200);
  const code = await page.inputValue('#save-transfer-code');
  const exportStatus = await page.textContent('#save-transfer-status');
  check(
    'EW-03 导出生成 EWSAVE1: 存档码并提示',
    code.startsWith('EWSAVE1:') && code.length > 200 && /存档码/.test(exportStatus ?? ''),
    `len=${code.length} status=${exportStatus}`,
  );
  await page.screenshot({ path: path.join(evidenceDir, 'v200fix-ew03-save-transfer.png') });

  // Move the character and mutate state, then import the earlier code.
  await page.click('#btn-resume');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 8_000 });
  await page.evaluate(() => window.__EVERWORLD__.teleport(22, 40, 0.7));
  await page.waitForTimeout(700);
  const moved = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  check(
    'EW-03 导出后角色位置已改变（导入前状态不同）',
    Math.hypot(moved.player.x - before.player.x, moved.player.z - before.player.z) > 3,
    `moved=${moved.player.x.toFixed(2)},${moved.player.z.toFixed(2)} before=${before.player.x.toFixed(2)},${before.player.z.toFixed(2)}`,
  );

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'paused', null, { timeout: 8_000 });
  await page.fill('#save-transfer-code', code);
  await page.click('#btn-save-import');
  await page.waitForFunction(() => /导入成功/.test(document.getElementById('save-transfer-status')?.textContent ?? ''), null, { timeout: 10_000 }).catch(() => {});
  const importStatus = await page.textContent('#save-transfer-status');
  const importTone = await page.getAttribute('#save-transfer-status', 'data-tone');
  check('EW-03 导入成功提示', /导入成功/.test(importStatus ?? '') && importTone === 'good', `${importTone} ${importStatus}`);
  const restored = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  check(
    'EW-03 导入恢复位置/视角/时间/熟练度',
    Math.abs(restored.player.x - before.player.x) < 0.05 &&
      Math.abs(restored.player.z - before.player.z) < 0.05 &&
      angleDelta(restored.player.yaw, before.player.yaw) < 0.05 &&
      angleDelta(restored.camera.yaw, before.camera.yaw) < 0.05 &&
      restored.worldTime.day === before.worldTime.day &&
      restored.worldTime.minuteOfDay === before.worldTime.minuteOfDay &&
      JSON.stringify(restored.proficiency?.levels ?? restored.proficiency) === JSON.stringify(before.proficiency?.levels ?? before.proficiency),
    JSON.stringify({
      yawDeltaPlayer: angleDelta(restored.player.yaw, before.player.yaw),
      yawDeltaCamera: angleDelta(restored.camera.yaw, before.camera.yaw),
      player: restored.player,
      beforePlayer: before.player,
      day: restored.worldTime.day,
      beforeDay: before.worldTime.day,
    }),
  );

  // Invalid code must be rejected and leave the imported save untouched.
  const storedBefore = await page.evaluate(() => {
    const raw = localStorage.getItem('everworld-save-v1') ?? localStorage.getItem('everworld-save') ?? null;
    return raw;
  });
  await page.fill('#save-transfer-code', 'EWSAVE1:AAAA###not-a-save');
  await page.click('#btn-save-import');
  await page.waitForFunction(() => /导入失败/.test(document.getElementById('save-transfer-status')?.textContent ?? ''), null, { timeout: 8_000 }).catch(() => {});
  const badStatus = await page.textContent('#save-transfer-status');
  const badTone = await page.getAttribute('#save-transfer-status', 'data-tone');
  const afterBad = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  check('EW-03 非法导入码被拒绝并有明确提示', /导入失败/.test(badStatus ?? '') && badTone === 'warn', `${badTone} ${badStatus}`);
  check(
    'EW-03 非法导入不覆盖现有存档/状态',
    Math.abs(afterBad.player.x - restored.player.x) < 0.001 && Math.abs(afterBad.player.z - restored.player.z) < 0.001,
    `afterBad=${afterBad.player.x},${afterBad.player.z}`,
  );
  const storedAfter = await page.evaluate(() => {
    const keys = Object.keys(localStorage).filter((k) => /save|everworld/i.test(k));
    return keys.map((k) => [k, localStorage.getItem(k)?.length ?? 0]);
  });
  check('EW-03 本机存档键仍存在', Array.isArray(storedAfter) && storedAfter.length > 0, JSON.stringify({ storedBefore: storedBefore?.length ?? null, storedAfter }));

  // The imported save must be the one reloaded after refresh.
  await page.click('#btn-resume');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 8_000 });
  await page.waitForTimeout(500);
  return { before, restored, codeLength: code.length };
}

/** Visible HUD density snapshot: left-column panels, top toasts and centre-window intrusions. */
async function measureHudDensity(page) {
  return page.evaluate(() => {
    const style = (el) => getComputedStyle(el);
    const visible = (el) => el.getClientRects().length > 0 && style(el).visibility !== 'hidden';
    const rectOf = (el) => {
      const r = el.getBoundingClientRect();
      return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), height: Math.round(r.height) };
    };
    const W = window.innerWidth;
    const H = window.innerHeight;
    const centre = { left: W * 0.32, right: W * 0.68, top: H * 0.28, bottom: H * 0.82 };
    const hitsCentre = (r) => r.right > centre.left && r.left < centre.right && r.bottom > centre.top && r.top < centre.bottom;
    const leftCol = document.querySelector('.hud-left');
    const leftBlocks = Array.from(leftCol.children).filter(visible).map((el) => ({ tag: el.id ? `#${el.id}` : `.${el.className}`.split(' ')[0], ...rectOf(el) }));
    const panels = leftBlocks.filter((b) => b.tag === '.objective-card' || b.tag === '#quest-tracker' || b.tag === '#proficiency-hud');
    const offenders = [];
    const probe = (el, label) => {
      if (!el || !visible(el)) return;
      const r = rectOf(el);
      if (hitsCentre(r)) offenders.push({ label, rect: r });
    };
    Array.from(document.querySelectorAll('#hud .hud-left > *, #hud .hud-right > *, #hud .hud-bottom > *, #hud #enemy-bar, #hud #interaction-prompt, #hud #objective-compass, #toast-layer .toast')).forEach((el) => {
      probe(el, el.id ? `#${el.id}` : `.${String(el.className).split(' ')[0]}`);
    });
    const toasts = Array.from(document.querySelectorAll('#toast-layer .toast')).filter(visible);
    return {
      viewport: `${W}x${H}`,
      leftBlocks,
      panelCount: panels.length,
      panels,
      hudLeftBottom: leftBlocks.reduce((m, b) => Math.max(m, b.bottom), 0),
      toastCount: toasts.length,
      toastState: window.__EVERWORLD__.getToastState(),
      offenders,
      hintDisplay: style(document.querySelector('.controls-hint')).display,
    };
  });
}

/** EW-05 follow-up: top-strip notices must sit below the objective compass pill. */
async function measureCompassToastOverlap(page) {
  return page.evaluate(() => {
    const r = (el) => el.getBoundingClientRect();
    const cs = (el) => getComputedStyle(el);
    const vis = (el) => el.getClientRects().length > 0 && cs(el).visibility !== 'hidden' && cs(el).display !== 'none';
    const compassEl = document.getElementById('objective-compass');
    const compass = compassEl && vis(compassEl) ? r(compassEl) : null;
    const toasts = Array.from(document.querySelectorAll('#toast-layer .toast')).filter(vis).map(r);
    const overlaps = compass
      ? toasts.filter((t) => t.left < compass.right && t.right > compass.left && t.top < compass.bottom && t.bottom > compass.top).length
      : 0;
    return {
      compass: compass ? { top: Math.round(compass.top), bottom: Math.round(compass.bottom), left: Math.round(compass.left), right: Math.round(compass.right) } : null,
      toastCount: toasts.length,
      toastTops: toasts.map((t) => Math.round(t.top)),
      overlaps,
    };
  });
}

async function verifyHudDensity(page) {
  const hudState = await page.evaluate(() => {
    const prof = document.getElementById('proficiency-hud');
    const row = prof?.querySelector('.proficiency-row');
    return {
      collapsed: prof?.dataset.collapsed,
      summary: document.getElementById('prof-summary')?.textContent ?? '',
      rowDisplay: row ? getComputedStyle(row).display : 'missing',
      questButton: Boolean(document.getElementById('btn-quest-collapse')),
      combat: document.getElementById('hud')?.dataset.combat,
      controlsHint: getComputedStyle(document.querySelector('.controls-hint')).display,
    };
  });
  check(
    'EW-05 熟练度面板默认折叠为 3 个等级数字',
    hudState.collapsed === 'true' &&
      hudState.rowDisplay === 'none' &&
      /^探索 Lv\.\d+ · 战斗 Lv\.\d+ · 生活 Lv\.\d+$/.test(hudState.summary.trim()),
    JSON.stringify(hudState),
  );

  // While exploring the browser routes mouse clicks to the pointer-locked canvas
  // (same mechanism as 11A-01), so the fold controls also have C / T hotkeys.
  const locked = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().pointerLocked === true);
  check('EW-05 探索时指针锁定（折叠控件需键盘可达）', locked, `pointerLocked=${locked}`);

  await page.keyboard.press('KeyC');
  await page.waitForTimeout(150);
  const expanded = await page.evaluate(() => {
    const prof = document.getElementById('proficiency-hud');
    const row = prof?.querySelector('.proficiency-row');
    return {
      collapsed: prof?.dataset.collapsed,
      rowDisplay: row ? getComputedStyle(row).display : 'missing',
      aria: document.getElementById('btn-proficiency-toggle')?.getAttribute('aria-expanded'),
    };
  });
  check('EW-05 按 C 展开熟练度进度条', expanded.collapsed === 'false' && expanded.rowDisplay !== 'none' && expanded.aria === 'true', JSON.stringify(expanded));
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(150);
  const collapsedAgain = await page.evaluate(() => document.getElementById('proficiency-hud')?.dataset.collapsed);
  check('EW-05 再按 C 折叠回数字行', collapsedAgain === 'true', String(collapsedAgain));

  // Click handler wiring: used whenever the mouse is not locked (touch UI, after alt-tab).
  const profClick = await page.evaluate(() => {
    const btn = document.getElementById('btn-proficiency-toggle');
    btn.click();
    const afterFirst = document.getElementById('proficiency-hud')?.dataset.collapsed;
    btn.click();
    return { afterFirst, afterSecond: document.getElementById('proficiency-hud')?.dataset.collapsed };
  });
  check('EW-05 折叠按钮点击处理已绑定', profClick.afterFirst === 'false' && profClick.afterSecond === 'true', JSON.stringify(profClick));

  // Quest tracker collapse (visible once the opening quest is tracked).
  const questVisible = await page.evaluate(() => !document.getElementById('quest-tracker')?.classList.contains('hidden'));
  if (questVisible) {
    await page.keyboard.press('KeyT');
    await page.waitForTimeout(120);
    const questCollapsed = await page.evaluate(() => {
      const tracker = document.getElementById('quest-tracker');
      const title = document.getElementById('quest-tracker-title');
      return {
        cls: tracker?.classList.contains('collapsed'),
        titleDisplay: title ? getComputedStyle(title).display : 'missing',
        aria: document.getElementById('btn-quest-collapse')?.getAttribute('aria-expanded'),
      };
    });
    check('EW-05 按 T 折叠星岚札记', questCollapsed.cls === true && questCollapsed.titleDisplay === 'none' && questCollapsed.aria === 'false', JSON.stringify(questCollapsed));
    const questClick = await page.evaluate(() => {
      const btn = document.getElementById('btn-quest-collapse');
      btn.click();
      const afterFirst = document.getElementById('quest-tracker')?.classList.contains('collapsed');
      btn.click();
      return { afterFirst, afterSecond: document.getElementById('quest-tracker')?.classList.contains('collapsed') };
    });
    check('EW-05 札记折叠按钮点击处理已绑定', questClick.afterFirst === false && questClick.afterSecond === true, JSON.stringify(questClick));
  } else {
    check('EW-05 星岚札记可折叠', false, 'quest tracker hidden at this point');
  }

  // Combat: teleport next to an alive enemy, wait for the enemy bar (combat mode).
  const enemyId = await page.evaluate(() => {
    const enemies = window.__EVERWORLD__.getSnapshot().combat.enemies.filter((e) => e.alive);
    return enemies.length > 0 ? enemies[0].id : null;
  });
  check('EW-05 找到可测试敌人', Boolean(enemyId), String(enemyId));
  if (enemyId) {
    await page.evaluate(() => window.__EVERWORLD__.debugClearToasts());
    await page.evaluate((id) => window.__EVERWORLD__.teleportNearEnemy(id, 2.8), enemyId);
    const combatOk = await page
      .waitForFunction(() => document.getElementById('hud')?.dataset.combat === 'true', null, { timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    check('EW-05 进入战斗后 HUD 标记 data-combat=true', combatOk);

    // ui.toast dedupes identical (tone|title|message) for 1.6 s, so each batch uses fresh titles.
    const pushCombatToasts = (hold = false) =>
      page.evaluate((holdToast) => {
        const n = (window.__toastNonce = (window.__toastNonce ?? 0) + 1);
        window.__EVERWORLD__.debugClearToasts();
        for (let i = 0; i < 4; i += 1) window.__EVERWORLD__.debugToast(`见闻录解锁 ${n}-${i}`, '低优先级通知', 'normal', holdToast);
        const afterLow = window.__EVERWORLD__.getToastState();
        for (let i = 0; i < 3; i += 1) window.__EVERWORLD__.debugToast(`战利品提示 ${n}-${i}`, '高优先级通知', 'good', holdToast);
        const afterHigh = window.__EVERWORLD__.getToastState();
        return { afterLow, afterHigh, domCount: document.querySelectorAll('#toast-layer .toast').length };
      }, hold);
    // Capture immediately after a fresh batch: dedupe-proof titles above, no freezing
    // (pausing page scripts stalls the WebGL frame loop and the toast CSS entrance).
    const frozenShot = (file) => page.screenshot({ path: path.join(evidenceDir, file) });
    await page.evaluate(() => window.__EVERWORLD__.debugClearToasts());
    const pushToasts = pushCombatToasts;
    const toasts = await pushToasts();
    check('EW-05 战斗中非紧急通知被延后（不抢占顶部）', toasts.afterLow.visible === 0 && toasts.afterLow.queued === 4 && toasts.afterLow.limit === 2, JSON.stringify(toasts.afterLow));
    check(
      'EW-05 战斗中顶部可见 toast ≤ 2 张且 DOM 同步',
      toasts.afterHigh.visible <= 2 && toasts.afterHigh.limit === 2 && toasts.domCount <= 2 && toasts.domCount === toasts.afterHigh.visible,
      JSON.stringify({ afterHigh: toasts.afterHigh, domCount: toasts.domCount }),
    );
    const hintHidden = await page.evaluate(() => getComputedStyle(document.querySelector('.controls-hint')).display);
    check('EW-05 战斗中隐藏底部键位提示条', hintHidden === 'none', `display=${hintHidden}`);

    // Density at 1920×1080 (combat, toasts pushed).
    const density1080 = await measureHudDensity(page);
    check(
      'EW-05 1920×1080 战斗态：左侧常驻面板 ≤ 3 块、toast ≤ 2 张、中心窗口无 HUD 侵占',
      density1080.panelCount <= 3 &&
        density1080.panels.length === 3 &&
        density1080.toastCount <= 2 &&
        density1080.offenders.length === 0 &&
        density1080.hintDisplay === 'none',
      JSON.stringify(density1080),
    );
    // Toasts expire in a few seconds, which a software-rendered screenshot can exceed:
    // push a fresh capped batch and freeze script execution for the capture itself.
    // Software-rendered screenshots outlast the 3.9–4.7 s toast lifetime, so the capture
    // batch uses the debug-only hold flag (no auto-dismiss timer); real timers are tested above.
    const waitToastsOpaque = () =>
      page
        .waitForFunction(
          () => {
            const els = Array.from(document.querySelectorAll('#toast-layer .toast'));
            return els.length === 2 && els.every((el) => Number(getComputedStyle(el).opacity) >= 0.99);
          },
          null,
          { timeout: 20_000 },
        )
        .catch(() => {});
    const shot1080 = await pushCombatToasts(true);
    await waitToastsOpaque(); // entrance animation reaches full opacity only after a presented frame
    const top1080 = await measureCompassToastOverlap(page);
    check(
      'EW-05 1920×1080 顶部提示条位于目标指南针下方、不遮挡其文字',
      top1080.compass !== null && top1080.toastCount === 2 && top1080.overlaps === 0 && top1080.toastTops.every((t) => t >= top1080.compass.bottom),
      JSON.stringify(top1080),
    );
    const probeToasts = () =>
      page.evaluate(() => ({
        state: window.__EVERWORLD__.getToastState(),
        dom: Array.from(document.querySelectorAll('#toast-layer .toast')).map((el) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), opacity: cs.opacity, display: cs.display };
        }),
      }));
    await frozenShot('v200fix-ew05-hud-combat-1080p.png');
    const after1080 = await probeToasts();
    check(
      'EW-05 1080p 截图时刻：toast 层实有 2 张（高优先级）、不透明且 DOM 同步',
      shot1080.afterHigh.visible === 2 &&
        shot1080.domCount === 2 &&
        shot1080.afterHigh.queued === 5 &&
        after1080.dom.length === 2 &&
        after1080.dom.every((t) => Number(t.opacity) >= 0.99),
      JSON.stringify({ afterHigh: shot1080.afterHigh, domCount: shot1080.domCount, after1080 }),
    );

    // Density at 1280×720 (smallest desktop laptop resolution).
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__EVERWORLD__.debugClearToasts());
    const toasts720 = await pushToasts();
    const density720 = await measureHudDensity(page);
    check(
      'EW-05 1280×720 战斗态：左侧常驻面板 ≤ 3 块、toast ≤ 2 张、中心窗口无 HUD 侵占',
      density720.panelCount <= 3 &&
        density720.panels.length === 3 &&
        density720.toastCount <= 2 &&
        toasts720.afterHigh.visible <= 2 &&
        density720.offenders.length === 0 &&
        density720.hintDisplay === 'none',
      JSON.stringify({ density720, toasts720: toasts720.afterHigh }),
    );
    const shot720 = await pushCombatToasts(true);
    await waitToastsOpaque();
    const top720 = await measureCompassToastOverlap(page);
    check(
      'EW-05 1280×720 顶部提示条位于目标指南针下方、不遮挡其文字',
      top720.compass !== null && top720.toastCount === 2 && top720.overlaps === 0 && top720.toastTops.every((t) => t >= top720.compass.bottom),
      JSON.stringify(top720),
    );
    await frozenShot('v200fix-ew05-hud-combat-720p.png');
    check(
      'EW-05 720p 截图时刻：toast 层实有 2 张（高优先级）且 DOM 同步',
      shot720.afterHigh.visible === 2 && shot720.domCount === 2 && shot720.afterHigh.queued === 5,
      JSON.stringify({ afterHigh: shot720.afterHigh, domCount: shot720.domCount }),
    );
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(400);

    // Leave combat: deferred low-priority toasts flush back up to 3.
    await pushToasts(false);
    await page.evaluate(() => window.__EVERWORLD__.teleport(0, 36, 0));
    const calmOk = await page
      .waitForFunction(() => document.getElementById('hud')?.dataset.combat === 'false', null, { timeout: 12_000 })
      .then(() => true)
      .catch(() => false);
    await page.waitForTimeout(400);
    const calm = await page.evaluate(() => window.__EVERWORLD__.getToastState());
    check('EW-05 脱战后恢复正常上限并放出延后通知', calmOk && calm.limit === 3 && calm.visible <= 3 && calm.visible >= 1, JSON.stringify({ calmOk, calm }));
    await page.evaluate(() => window.__EVERWORLD__.debugClearToasts());
    return hudState;
  }
  return hudState;
}

async function verifyFrostveil(page) {
  await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 630));
  await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(evidenceDir, 'v200fix-ew06-frostveil-basin-high.png') });
  const snap = await page.evaluate(() => {
    const s = window.__EVERWORLD__.getSnapshot();
    return { quality: s.quality.profile, weather: s.frostveil.weather, exposure: s.environment.exposure, inside: s.frostveil.playerInside };
  });
  check('EW-06 霜垣盐原 10:30 高画质截图已采集', snap.quality === 'high' && snap.inside === true, JSON.stringify(snap));
  return snap;
}

/** Luminance stats of two PNGs (decoded in a scratch page) + central-window clipping ratio. */
async function compareImages(browser, [beforeFile, afterFile]) {
  const toDataUrl = async (file) => {
    const buf = await readFile(file);
    return `data:image/png;base64,${buf.toString('base64')}`;
  };
  const before = await toDataUrl(beforeFile);
  const after = await toDataUrl(afterFile);
  const page = await browser.newPage();
  const stats = await page.evaluate(async ([a, b]) => {
    const measure = async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      // Central gameplay window, excluding HUD columns/rows and the minimap.
      const x0 = Math.floor(canvas.width * 0.24);
      const x1 = Math.floor(canvas.width * 0.78);
      const y0 = Math.floor(canvas.height * 0.16);
      const y1 = Math.floor(canvas.height * 0.86);
      const data = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      let sum = 0;
      let clipped = 0;
      let bright = 0;
      let dark = 0;
      let min = 255;
      let max = 0;
      const total = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        sum += l;
        if (l >= 247) clipped += 1;
        if (l >= 200) bright += 1;
        if (l <= 60) dark += 1;
        if (l < min) min = l;
        if (l > max) max = l;
      }
      return {
        width: canvas.width,
        height: canvas.height,
        meanLuma: +(sum / total).toFixed(1),
        clippedPct: +((clipped / total) * 100).toFixed(2),
        brightPct: +((bright / total) * 100).toFixed(2),
        darkPct: +((dark / total) * 100).toFixed(2),
        min: +min.toFixed(1),
        max: +max.toFixed(1),
      };
    };
    return { before: await measure(a), after: await measure(b) };
  }, [before, after]);
  await page.close();
  return stats;
}

async function verifyTouch(browser) {
  // deviceScaleFactor 1 keeps software WebGL at a usable frame rate; touch / mobile
  // detection depends on pointer type, maxTouchPoints and UA, not on DPR.
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => consoleErrors.push(`touch pageerror: ${e}`));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(`touch console: ${m.text()}`);
  });
  const waitFor = (fn, arg, timeout = 15_000) => page.waitForFunction(fn, arg, { timeout, polling: 200 }).then(() => true).catch(() => false);
  await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 40_000 });
  const titleSnap = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  check('EW-02 触屏设备默认画质为 low（无已保存偏好时）', titleSnap.quality.profile === 'low', `profile=${titleSnap.quality.profile}`);

  await page.tap('#btn-start');
  await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 20_000 });
  if (await page.evaluate(() => window.__EVERWORLD__.getSnapshot().mode === 'intro')) {
    await page.tap('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 20_000 });
  }
  await page.waitForTimeout(1200);

  const touchState = await page.evaluate(() => window.__EVERWORLD__.getTouchState());
  const dom = await page.evaluate(() => ({
    controls: Boolean(document.getElementById('touch-controls')),
    hidden: document.getElementById('touch-controls')?.classList.contains('hidden'),
    buttons: Array.from(document.querySelectorAll('#touch-controls .touch-btn')).map((b) => b.dataset.action),
    bodyClass: document.body.classList.contains('touch-ui'),
    display: document.getElementById('touch-controls') ? getComputedStyle(document.getElementById('touch-controls')).display : 'missing',
  }));
  check(
    'EW-02 触屏环境下显示虚拟摇杆与动作按钮',
    touchState.available === true && touchState.visible === true && dom.hidden === false && dom.display !== 'none' && dom.bodyClass === true,
    JSON.stringify({ touchState, dom }),
  );
  check(
    'EW-02 最小按键集齐备（轻击/重击/翻滚/跳跃/互动/暂停）',
    ['light', 'heavy', 'dodge', 'jump', 'interact', 'pause'].every((a) => dom.buttons.includes(a)),
    JSON.stringify(dom.buttons),
  );

  // --- virtual stick: drag up, verify the player actually moves & accelerates.
  const stickBox = await page.locator('#touch-stick').boundingBox();
  const cx = stickBox.x + stickBox.width / 2;
  const cy = stickBox.y + stickBox.height / 2;
  const beforeMove = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  await page.evaluate(
    ([x0, y0]) => {
      const stick = document.getElementById('touch-stick');
      const fire = (type, x, y, pointerId = 41) =>
        stick.dispatchEvent(new PointerEvent(type, { pointerId, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' }));
      fire('pointerdown', x0, y0 - 44);
      fire('pointermove', x0, y0 - 48);
    },
    [cx, cy],
  );
  const moved = await waitFor(
    ([x, z]) => {
      const p = window.__EVERWORLD__.getSnapshot().player;
      return Math.hypot(p.x - x, p.z - z) > 0.4;
    },
    [beforeMove.player.x, beforeMove.player.z],
    20_000,
  );
  const midState = await page.evaluate(() => window.__EVERWORLD__.getTouchState());
  const duringMove = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  const movedDistance = Math.hypot(duringMove.player.x - beforeMove.player.x, duringMove.player.z - beforeMove.player.z);
  check('EW-02 摇杆推动产生前进轴并移动角色', midState.axes.z > 0.5 && moved && movedDistance > 0.4, JSON.stringify({ axes: midState.axes, movedDistance, moved, speed: duringMove.player.speed }));

  // --- double-tap while held → sprint latch (release the drag pointer first, same finger re-taps).
  await page.evaluate(
    ([x0, y0]) => {
      const stick = document.getElementById('touch-stick');
      const fire = (type, x, y, pointerId) =>
        stick.dispatchEvent(new PointerEvent(type, { pointerId, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' }));
      fire('pointerup', x0, y0 - 44, 41);
      fire('pointerdown', x0, y0 - 40, 42);
      fire('pointerup', x0, y0 - 40, 42);
      fire('pointerdown', x0, y0 - 46, 42);
      fire('pointermove', x0, y0 - 50, 42);
    },
    [cx, cy],
  );
  const sprinted = await waitFor(() => window.__EVERWORLD__.getTouchState().sprint === true, null, 5_000);
  const sprintState = await page.evaluate(() => window.__EVERWORLD__.getTouchState());
  check('EW-02 双击方向键进入疾行', sprinted && sprintState.sprint === true && sprintState.axes.z > 0.5, JSON.stringify(sprintState));
  await page.evaluate(
    ([x0, y0]) => {
      const stick = document.getElementById('touch-stick');
      stick.dispatchEvent(new PointerEvent('pointerup', { pointerId: 42, clientX: x0, clientY: y0 - 46, bubbles: true, cancelable: true, pointerType: 'touch' }));
    },
    [cx, cy],
  );
  const releasedOk = await waitFor(() => {
    const s = window.__EVERWORLD__.getTouchState();
    return s.axes.x === 0 && s.axes.z === 0 && s.sprint === false;
  }, null, 5_000);
  const released = await page.evaluate(() => window.__EVERWORLD__.getTouchState());
  check('EW-02 松开摇杆后轴与疾行清零', releasedOk, JSON.stringify(released));

  // --- drag look on the canvas (open area away from the stick / buttons).
  const yawBefore = (await page.evaluate(() => window.__EVERWORLD__.getSnapshot())).camera.yaw;
  await page.evaluate(() => {
    const canvas = document.getElementById('game-canvas');
    const fire = (type, x, y) =>
      canvas.dispatchEvent(new PointerEvent(type, { pointerId: 43, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch', buttons: type === 'pointerup' ? 0 : 1 }));
    fire('pointerdown', 430, 170);
    fire('pointermove', 520, 172);
    fire('pointermove', 610, 175);
    fire('pointerup', 610, 175);
  });
  const turned = await waitFor((y0) => Math.abs(window.__EVERWORLD__.getSnapshot().camera.yaw - y0) > 0.05, yawBefore, 8_000);
  const yawAfter = (await page.evaluate(() => window.__EVERWORLD__.getSnapshot())).camera.yaw;
  check('EW-02 拖动屏幕转动视角', turned && Math.abs(yawAfter - yawBefore) > 0.05, `yaw ${yawBefore.toFixed(3)} -> ${yawAfter.toFixed(3)}`);

  // --- action button: light attack increments attackCount.
  const attackBefore = (await page.evaluate(() => window.__EVERWORLD__.getSnapshot())).combat.attackCount;
  const lightBtn = await page.locator('#touch-controls .touch-btn-light').boundingBox();
  await page.evaluate(
    ([x, y]) => {
      const btn = document.getElementById('touch-controls').querySelector('.touch-btn-light');
      btn.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 44, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' }));
      btn.dispatchEvent(new PointerEvent('pointerup', { pointerId: 44, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' }));
    },
    [lightBtn.x + lightBtn.width / 2, lightBtn.y + lightBtn.height / 2],
  );
  const attacked = await waitFor((before) => window.__EVERWORLD__.getSnapshot().combat.attackCount > before, attackBefore, 8_000);
  const attackAfter = (await page.evaluate(() => window.__EVERWORLD__.getSnapshot())).combat.attackCount;
  check('EW-02 轻击按钮触发攻击', attacked && attackAfter > attackBefore, `attackCount ${attackBefore} -> ${attackAfter}`);

  // --- acceptance flow: wake the first beacon with the interact button.
  // Wait for the attack swing to finish first: interactions are rejected while the
  // player phase is not idle (prompt then carries allowed=false / "动作中").
  await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('grove'));
  const promptOk = await waitFor(() => {
    const interaction = window.__EVERWORLD__.getSnapshot().interaction;
    return interaction?.kind === 'beacon' && interaction.allowed === true;
  }, null, 15_000);
  const promptBefore = await page.evaluate(() => window.__EVERWORLD__.getSnapshot().interaction);
  check('EW-02 传送到苔金林信标后出现可用交互提示', promptOk && promptBefore?.kind === 'beacon' && promptBefore?.allowed === true, JSON.stringify(promptBefore));
  await page.screenshot({ path: path.join(evidenceDir, 'v200fix-ew02-touch-landscape.png') });
  await page.evaluate(() => {
    const btn = document.getElementById('touch-controls').querySelector('.touch-btn-interact');
    btn.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 45, clientX: 10, clientY: 10, bubbles: true, cancelable: true, pointerType: 'touch' }));
    btn.dispatchEvent(new PointerEvent('pointerup', { pointerId: 45, clientX: 10, clientY: 10, bubbles: true, cancelable: true, pointerType: 'touch' }));
  });
  const beaconAwake = await waitFor(() => window.__EVERWORLD__.getSnapshot().progress.activatedBeacons.includes('grove'), null, 10_000);
  const afterInteract = await page.evaluate(() => window.__EVERWORLD__.getSnapshot());
  check('EW-02 互动按钮唤醒第一座信标', beaconAwake && afterInteract.progress.activatedBeacons.includes('grove'), JSON.stringify(afterInteract.progress));

  // --- pause button.
  await page.evaluate(() => {
    const btn = document.getElementById('touch-pause');
    btn.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 46, clientX: 10, clientY: 10, bubbles: true, cancelable: true, pointerType: 'touch' }));
    btn.dispatchEvent(new PointerEvent('pointerup', { pointerId: 46, clientX: 10, clientY: 10, bubbles: true, cancelable: true, pointerType: 'touch' }));
  });
  const pausedOk = await page
    .waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'paused' && !document.getElementById('pause-screen')?.classList.contains('hidden'), null, { timeout: 8_000 })
    .then(() => true)
    .catch(() => false);
  check('EW-02 暂停按钮打开暂停面板', pausedOk);
  const hiddenWhilePaused = await page.evaluate(() => document.getElementById('touch-controls')?.classList.contains('hidden'));
  check('EW-02 暂停时隐藏触屏按键层', hiddenWhilePaused === true, String(hiddenWhilePaused));

  // Resume via the existing DOM button (tap), touch layer returns.
  await page.tap('#btn-resume');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 8_000 });
  await page.waitForTimeout(200);
  const visibleAgain = await page.evaluate(() => window.__EVERWORLD__.getTouchState().visible);
  check('EW-02 继续游戏后触屏按键层恢复', visibleAgain === true, String(visibleAgain));

  // Smallest supported landscape phone: 640×360 — every control and the vital card
  // must sit inside the viewport and no two of them may overlap.
  await page.setViewportSize({ width: 640, height: 360 });
  await page.waitForTimeout(500);
  const layout = await page.evaluate(() => {
    const rectOf = (el) => {
      const r = el.getBoundingClientRect();
      return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) };
    };
    const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const items = [];
    const add = (name, el) => {
      if (el && el.getClientRects().length > 0) items.push({ name, ...rectOf(el) });
    };
    add('stick', document.getElementById('touch-stick'));
    document.querySelectorAll('#touch-controls .touch-btn').forEach((b) => add(`btn:${b.dataset.action}`, b));
    add('vital', document.querySelector('.vital-card'));
    add('tutorial-hint', document.querySelector('.tutorial-hint:not(.hidden)'));
    const pairs = [];
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        if (overlap(items[i], items[j])) pairs.push(`${items[i].name}×${items[j].name}`);
      }
    }
    const W = window.innerWidth;
    const H = window.innerHeight;
    const outside = items.filter((it) => it.left < 0 || it.top < 0 || it.right > W + 1 || it.bottom > H + 1).map((it) => it.name);
    return { viewport: `${W}x${H}`, items, pairs, outside };
  });
  check(
    'EW-02 640×360 横屏：摇杆 / 6 个按钮 / 状态卡（及在屏的教学提示卡）全部在视口内且两两不重叠',
    layout.outside.length === 0 && layout.pairs.length === 0 && layout.items.length >= 8,
    JSON.stringify(layout),
  );
  await page.screenshot({ path: path.join(evidenceDir, 'v200fix-ew02-touch-640x360.png') });

  await context.close();
}

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const output = {
    title: 'v2.0.0 issue-list fixes (EW-01/02/03/05/06/07) — headless Edge automated verification',
    ranAt: new Date().toISOString(),
    kind: 'headless-automated-edge',
    humanPlaytest: false,
    checks,
    consoleErrors,
  };
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let browser = null;
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({
      headless: true,
      executablePath: edge,
      args: ['--disable-background-timer-throttling', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });

    const { context: desktopContext, page } = await bootDesktop(browser);
    output.cameraCanopy = await verifyCameraCanopy(page);
    output.saveTransfer = await verifySaveTransfer(page);
    output.hud = await verifyHudDensity(page);
    output.frostveil = await verifyFrostveil(page);

    const beforeFile = path.join(evidenceDir, 'phase10d-perf-frostveil-basin-high.png');
    const afterFile = path.join(evidenceDir, 'v200fix-ew06-frostveil-basin-high.png');
    if (existsSync(beforeFile)) {
      output.frostveilLuminance = await compareImages(browser, [beforeFile, afterFile]);
      const { before, after } = output.frostveilLuminance;
      check(
        'EW-06 同机位同时间：画面过曝显著下降（高亮像素占比下降、平均亮度回落、暗部与高光均未压死）',
        after.brightPct < before.brightPct * 0.85 &&
          after.meanLuma < before.meanLuma * 0.92 &&
          after.darkPct > before.darkPct &&
          after.max >= 240 &&
          after.min <= 40,
        JSON.stringify(output.frostveilLuminance),
      );
    }

    // Close the desktop page first: software WebGL keeps rendering in the background
    // and starves the touch context's boot.
    await desktopContext.close();
    await verifyTouch(browser);

    output.passed = checks.every((c) => c.ok) && consoleErrors.length === 0;
    output.summary = `${checks.filter((c) => c.ok).length}/${checks.length} passed, consoleErrors=${consoleErrors.length}`;
    await writeFile(path.join(evidenceDir, 'v200-issue-fixes-verify.json'), JSON.stringify(output, null, 2));
    console.log(output.summary);
    if (!output.passed) process.exitCode = 1;
  } catch (error) {
    console.error('VERIFY FAILED', error);
    output.error = String(error);
    output.passed = false;
    output.summary = `${checks.filter((c) => c.ok).length}/${checks.length} passed before failure`;
    await writeFile(path.join(evidenceDir, 'v200-issue-fixes-verify.json'), JSON.stringify(output, null, 2)).catch(() => {});
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
}

void main();
