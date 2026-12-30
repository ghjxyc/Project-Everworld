/* global window */
/** Phase 10 visual review capture (headless Edge, 1280x720, high). */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(root, 'docs', 'evidence');
const baseUrl = 'http://127.0.0.1:4173/';
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const edge = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => existsSync(p));
async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}
async function shot(page, name) { await page.screenshot({ path: path.join(evidenceDir, name) }); }

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let browser = null;
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: true, executablePath: edge, args: ['--disable-background-timer-throttling'] });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.click('#title-quality-picker .quality-option[data-quality="high"]');
    await page.click('#btn-start');
    await page.waitForFunction(() => ['intro', 'playing'].includes(window.__EVERWORLD__.getSnapshot().mode), null, { timeout: 15_000 });
    if (await page.evaluate(() => window.__EVERWORLD__.getSnapshot().mode === 'intro')) {
      await page.click('#btn-intro-skip');
      await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    }
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState?.();
      return s?.environment?.status && !['loading', 'idle'].includes(s.environment.status) && ['loaded', 'fallback'].includes(s?.npcs?.artisan?.status);
    }, null, { timeout: 30_000 });
    await page.waitForTimeout(1800);

    // 10-B: night rest prompt (KI-45) + ferry anchor
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 60));
    await page.evaluate(() => window.__EVERWORLD__.teleportToStation('rest'));
    await page.waitForTimeout(650);
    await shot(page, 'phase10b-rest-night.png');
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(2, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForTimeout(750);
    await shot(page, 'phase10b-wetland-ferry-day.png');

    // 10-B: Frostveil weather visuals (cold-wind day1 10:00; salt-dust day3 10:00)
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 }).catch(() => {});
    await page.waitForTimeout(700);
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('ridge'));
    await page.waitForTimeout(750);
    await shot(page, 'phase10b-cold-wind-ridge.png');
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
    await page.waitForTimeout(750);
    await shot(page, 'phase10b-cold-wind-basin.png');
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(3, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
    await page.waitForTimeout(800);
    await shot(page, 'phase10b-salt-dust-basin.png');
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('observatory'));
    await page.waitForTimeout(750);
    await shot(page, 'phase10b-salt-dust-observatory.png');

    // 10-C: liveliness snapshots (if implemented)
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 12 * 60));
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(700);
    await shot(page, 'phase10c-xinglan-npc-day.png');
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('artisan'));
    await page.waitForTimeout(700);
    await shot(page, 'phase10c-xinglan-artisan-day.png');
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(2, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToLore('lore-ferry-stone'));
    await page.waitForTimeout(800);
    await shot(page, 'phase10c-wetland-ecology-day.png');
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(3, 600));
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('ridge'));
    await page.waitForTimeout(850);
    await shot(page, 'phase10c-frostveil-salt-dust-ridge.png');

    const liv = await page.evaluate(() => (typeof window.__EVERWORLD__.getLivelinessDebug === 'function' ? window.__EVERWORLD__.getLivelinessDebug() : null));
    console.log('PHASE10 visual shots done, liveliness=', JSON.stringify(liv).slice(0, 300));
  } catch (error) {
    console.error('VISUAL PHASE10 FAILED', error);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
}
void main();