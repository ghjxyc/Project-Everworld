/* global window, document */
/* Shared helpers for Phase 13 automated browser verification (headless Edge).
 * Automated browser verification is NOT human playtesting (KI-42 stays open). */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const evidenceDir = path.join(root, 'docs', 'evidence');
export const baseUrl = 'http://127.0.0.1:4173/';
export const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
export const edge = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find((p) => existsSync(p));

export async function startPreview() {
  await mkdir(evidenceDir, { recursive: true });
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try { if ((await fetch(baseUrl)).ok) return server; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  server.kill();
  throw new Error('Preview server did not start');
}

export function createRecorder(phase) {
  const checks = [];
  const output = { phase, kind: 'headless-automated-edge', ranAt: new Date().toISOString(), humanPlaytest: false };
  return {
    output,
    checks,
    check(name, ok, detail = '') {
      const entry = { name, ok: Boolean(ok), detail: typeof detail === 'string' ? detail : JSON.stringify(detail) };
      checks.push(entry);
      console.log(`${entry.ok ? 'PASS' : 'FAIL'}  ${name}${entry.ok ? '' : ` — ${entry.detail}`}`);
      return entry;
    },
    async finish(fileName, errors = []) {
      output.checks = checks;
      output.consoleErrors = errors;
      output.passed = checks.length > 0 && checks.every((c) => c.ok) && errors.length === 0;
      output.summary = `${checks.filter((c) => c.ok).length}/${checks.length} passed`;
      await writeFile(path.join(evidenceDir, fileName), JSON.stringify(output, null, 2));
      console.log(output.summary);
      if (!output.passed) process.exitCode = 1;
    },
  };
}

export async function launchGame({ width = 1280, height = 720 } = {}) {
  const browser = await chromium.launch({ headless: true, executablePath: edge, args: ['--disable-background-timer-throttling'] });
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  return { browser, context, page, errors };
}

export const snap = (page) => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
export const mainlineState = (page) => page.evaluate(() => window.__EVERWORLD__.getMainlineState());

export async function startNewGameFromIntro(page) {
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 10_000 });
  await page.click('#btn-intro-skip');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 10_000 });
  await page.waitForTimeout(350);
}

export async function continueFromTitle(page) {
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'title', null, { timeout: 30_000 });
  await page.click('#btn-continue');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 10_000 });
  await page.waitForTimeout(650);
}

export async function advanceToChoices(page) {
  for (let i = 0; i < 16; i += 1) {
    const s = await snap(page);
    if (!s.ui.dialogueOpen) return s;
    if (s.dialogue.isLastLine && (s.dialogue.choices?.length ?? 0) > 0) return s;
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(150);
  }
  return snap(page);
}

export async function chooseDialogueByText(page, pattern) {
  await advanceToChoices(page);
  const before = await snap(page);
  const labels = before.dialogue?.choices ?? [];
  const clicked = await page.evaluate((source) => {
    const regex = new RegExp(source);
    const buttons = [...document.querySelectorAll('.dialogue-choice')];
    const target = buttons.find((button) => regex.test(button.textContent ?? ''));
    if (!target) return null;
    target.click();
    return target.textContent;
  }, pattern.source);
  await page.waitForTimeout(320);
  return { clicked, label: clicked ?? labels.join(' | ') };
}

export async function closeDialogue(page) {
  for (let i = 0; i < 8; i += 1) {
    const s = await snap(page);
    if (!s.ui.dialogueOpen && s.overlayTop !== 'dialogue') return;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(170);
  }
  for (let i = 0; i < 8; i += 1) {
    const s = await snap(page);
    if (!s.ui.dialogueOpen && s.overlayTop !== 'dialogue') return;
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(150);
  }
}

export async function openNpcDialogue(page, npcId) {
  await page.evaluate((id) => window.__EVERWORLD__.teleportToNpc(id), npcId);
  await page.waitForTimeout(360);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 4000 });
  await page.waitForTimeout(200);
}

/** Real dialogue flow: talk → choose matching option → advance → choose action option → close. */
export async function talkNpcByText(page, npcId, pattern) {
  await openNpcDialogue(page, npcId);
  const first = await chooseDialogueByText(page, pattern);
  if (!first.clicked) {
    await closeDialogue(page);
    return { ok: false, first, second: null };
  }
  // If the first choice opens an offer node, the follow-up node carries the action choice.
  const afterFirst = await snap(page);
  let second = null;
  if (afterFirst.ui.dialogueOpen) {
    await advanceToChoices(page);
    const s = await snap(page);
    if (s.ui.dialogueOpen && s.dialogue.isLastLine && (s.dialogue.choices?.length ?? 0) > 0) {
      const again = await chooseDialogueByText(page, pattern);
      second = again.clicked;
      if (!again.clicked) second = await chooseDialogueByText(page, /接下支线|交付|完成|主线/);
    }
  }
  await closeDialogue(page);
  return { ok: true, first: first.clicked, second };
}

export function findEnemy(s, id) {
  return s.combat.enemies.find((enemy) => enemy.id === id);
}

/**
 * Persistent real-combat loop: every attack goes through the game's own
 * playerCombat.requestLight + hit detection. QA teleport keeps the player
 * facing the target; QA HP top-up prevents the run from stalling on death
 * (death/respawn is verified separately, and this is not a difficulty proof).
 */
export async function fightEnemy(page, id, { timeoutMs = 45_000, observeBeforeMs = 0 } = {}) {
  const api = page.evaluate.bind(page);
  let first = await api(() => window.__EVERWORLD__.getSnapshot());
  let target = findEnemy(first, id);
  if (!target) return { ok: false, reason: 'target-not-spawned', observed: {} };
  const ranged = id === 'elite-frost' || id === 'boss-frost';
  const observeGap = ranged ? 6.2 : 2.1;
  const phase2Gap = id === 'boss-frost' ? 4.9 : 2.2;
  const maxHp = first.combat.playerMaxHp;
  const observed = {
    role: target.role ?? null,
    maxHp: target.maxHp,
    startHp: target.hp,
    sawWindup: false,
    sawTelegraphPattern: [],
    reachedPhase2: false,
    maxPhase: target.maxPhase ?? 1,
    playerHpMin: first.combat.playerHp,
    samples: 0,
  };
  const patterns = new Set();
  await api(({ targetId, hp, gap }) => {
    const w = window.__EVERWORLD__;
    w.teleportNearEnemy(targetId, gap);
    w.setPlayerHp(hp);
  }, { targetId: id, hp: maxHp, gap: observeGap });
  await page.waitForTimeout(250);

  const started = Date.now();
  let lastTeleport = 0;
  let lastHeal = 0;
  const observeUntil = started + observeBeforeMs;
  while (Date.now() < observeUntil) {
    const nowMs = Date.now();
    const s = await api(({ hp, heal }) => {
      const w = window.__EVERWORLD__;
      if (heal) w.setPlayerHp(hp);
      const view = w.getSnapshot();
      return view;
    }, { hp: maxHp, heal: nowMs - lastHeal > 400 });
    if (nowMs - lastHeal > 400) lastHeal = nowMs;
    const t = findEnemy(s, id);
    if (!t || !t.alive) break;
    if (t.state === 'windup') { observed.sawWindup = true; if (t.pattern) patterns.add(t.pattern); }
    if (t.phase >= 2) observed.reachedPhase2 = true;
    observed.playerHpMin = Math.min(observed.playerHpMin, s.combat.playerHp);
    if (nowMs - lastTeleport > 700) {
      await api(({ targetId, gap }) => window.__EVERWORLD__.teleportNearEnemy(targetId, gap), { targetId: id, gap: observeGap });
      lastTeleport = nowMs;
    }
    await page.waitForTimeout(90);
  }

  const deadline = started + timeoutMs;
  let dead = false;
  let phase2PauseUntil = 0;
  let phase2PauseEntered = false;
  while (Date.now() < deadline) {
    const nowMs = Date.now();
    const s = await api(({ hp, heal, observe }) => {
      const w = window.__EVERWORLD__;
      if (heal) w.setPlayerHp(hp);
      if (observe) return w.getSnapshot();
      return w.debugAttack(false);
    }, { hp: maxHp, heal: nowMs - lastHeal > 650, observe: nowMs < phase2PauseUntil });
    if (nowMs - lastHeal > 650) lastHeal = nowMs;
    if (nowMs >= phase2PauseUntil) observed.samples += 1;
    const t = findEnemy(s, id);
    if (!t || !t.alive) { dead = true; break; }
    if (t.state === 'windup') { observed.sawWindup = true; if (t.pattern) patterns.add(t.pattern); }
    if (t.phase >= 2) {
      observed.reachedPhase2 = true;
      if (!phase2PauseEntered) {
        phase2PauseEntered = true;
        // Stop attacking briefly so phase-2-only telegraphs can be observed.
        phase2PauseUntil = nowMs + 6200;
      }
    }
    observed.playerHpMin = Math.min(observed.playerHpMin, s.combat.playerHp);
    if (nowMs - lastTeleport > 420) {
      const gap = phase2PauseEntered && nowMs < phase2PauseUntil ? phase2Gap : 1.9;
      await api(({ targetId, distance }) => window.__EVERWORLD__.teleportNearEnemy(targetId, distance), { targetId: id, distance: gap });
      lastTeleport = nowMs;
    }
    await page.waitForTimeout(65);
  }
  observed.sawTelegraphPattern = [...patterns];
  observed.elapsedMs = Date.now() - started;
  // Allow the death beat / task sync to settle.
  await page.waitForTimeout(750);
  return { ok: dead, observed };
}