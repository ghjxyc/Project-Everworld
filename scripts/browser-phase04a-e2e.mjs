/* global window, indexedDB */
/**
 * Phase 04-A dedicated end-to-end browser test (wetland terrain, beacon,
 * gathering nodes, save v6 and legacy v5 migration).
 *
 * Usage: node scripts/browser-phase04a-e2e.mjs
 * Requires a fresh `npm run build` (served through `vite preview` on port 4173).
 * Writes docs/evidence/phase04a-e2e.json and screenshots
 * docs/evidence/phase04a-e2e-*.png.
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

function findBrowserExecutable() {
  return browserCandidates.find((candidate) => existsSync(candidate));
}

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // retry
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Preview server did not start within ${timeoutMs} ms`);
}

const checks = [];
const keySnapshots = {};
const consoleErrors = [];

function check(name, passed, detail) {
  const entry = { name, passed: Boolean(passed) };
  if (detail !== undefined) entry.detail = detail;
  checks.push(entry);
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ''}`);
}

const round2 = (value) => Math.round(value * 100) / 100;

async function main() {
  let serverLog = '';
  const server = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  server.stdout.on('data', (chunk) => {
    serverLog += chunk.toString();
  });
  server.stderr.on('data', (chunk) => {
    serverLog += chunk.toString();
  });

  let browser = null;
  let fatal = null;
  const startedAt = new Date().toISOString();
  const shots = [];

  try {
    await mkdir(evidenceDir, { recursive: true });
    await waitForServer(baseUrl);
    const executablePath = findBrowserExecutable();
    if (!executablePath) throw new Error('No local Chromium-based browser executable found.');

    browser = await chromium.launch({
      headless: true,
      executablePath,
      args: [
        '--use-angle=d3d11',
        '--enable-gpu',
        '--ignore-gpu-blocklist',
        '--enable-webgl',
        '--enable-unsafe-swiftshader',
      ],
    });

    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => consoleErrors.push(`PAGEERROR: ${error.message}`));

    const snap = () => page.evaluate(() => window.__EVERWORLD__.getSnapshot());
    const waitMode = (mode, timeout = 15_000) =>
      page.waitForFunction((expected) => window.__EVERWORLD__?.getSnapshot().mode === expected, mode, { timeout });
    const shot = async (name) => {
      shots.push(name);
      await page.screenshot({ path: path.join(evidenceDir, name), fullPage: false });
    };
    const itemCount = (s, itemId) =>
      s.inventory.slots.reduce((sum, slot) => (slot && slot.itemId === itemId ? sum + slot.count : sum), 0);

    const writeRawSave = async (saveObject) => {
      await page.evaluate(async (save) => {
        try {
          window.localStorage.setItem('everworld-save-slot-1', JSON.stringify(save));
        } catch {
          // localStorage fallback is optional.
        }
        await new Promise((resolve, reject) => {
          const request = indexedDB.open('everworld-save', 1);
          request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains('saves')) db.createObjectStore('saves');
          };
          request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
          request.onsuccess = () => {
            const db = request.result;
            const tx = db.transaction('saves', 'readwrite');
            tx.objectStore('saves').put(save, 'slot-1');
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => {
              db.close();
              reject(tx.error ?? new Error('IndexedDB write failed'));
            };
          };
        });
      }, saveObject);
    };

    const reloadToTitle = async () => {
      await page.reload({ waitUntil: 'networkidle', timeout: 60_000 });
      await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
      await waitMode('title');
      await page.waitForTimeout(650);
    };

    const continueFromTitle = async () => {
      await page.click('#btn-continue');
      await waitMode('playing');
      await page.waitForTimeout(800);
      return snap();
    };

    // ================= Boot & fresh game =================
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await waitMode('title');
    await page.click('#btn-start');
    await waitMode('intro');
    await page.click('#btn-intro-skip');
    await waitMode('playing');
    await page.waitForTimeout(1000);

    let s = await snap();
    keySnapshots.initial = {
      version: s.version,
      save: s.save,
      wetland: s.state.wetland,
      progress: s.progress,
      render: { calls: s.render.calls, triangles: s.render.triangles },
    };
    check('snapshot version is phase04a-wetland', s.version === 'phase04a-wetland', s.version);
    check('fresh game starts with gate/beacon progress empty and wetland not visited', s.progress.activatedBeacons.length === 0 && s.progress.gateCompleted === false && s.state.wetland.visited === false, { progress: s.progress, wetland: s.state.wetland });
    check('HUD objective still shows the 3-beacon gate objective (0 / 3)', (await page.locator('#objective-title').innerText()).includes('唤醒星辉信标（0 / 3）'), (await page.locator('#objective-title').innerText()).trim());
    await shot('phase04a-e2e-initial.png');

    // ================= Walk from the legacy south slope into the wetland =================
    await page.evaluate(() => window.__EVERWORLD__.teleport(0, 54, Math.PI));
    await page.waitForTimeout(400);
    const walkStart = await snap();
    await page.keyboard.down('KeyW');
    try {
      await page.waitForFunction(
        () => window.__EVERWORLD__.getSnapshot().player.z >= 69 && window.__EVERWORLD__.getSnapshot().player.x > -9 && window.__EVERWORLD__.getSnapshot().player.x < 9,
        null,
        { timeout: 7000 },
      );
    } finally {
      await page.keyboard.up('KeyW');
    }
    await page.waitForTimeout(700);
    s = await snap();
    keySnapshots.entryWalk = {
      from: { x: round2(walkStart.player.x), z: round2(walkStart.player.z) },
      to: { x: round2(s.player.x), z: round2(s.player.z) },
      y: round2(s.player.y),
      wetlandVisited: s.state.wetland.visited,
      wading: s.player.wading,
    };
    check(
      'real W-key walking crosses the old south slope and entrance corridor into the wetland',
      walkStart.player.z < 56 && s.player.z >= 69 && Math.abs(s.player.x) < 9,
      keySnapshots.entryWalk,
    );
    check('first entry into wetland sets wetland.visited = true at runtime', s.state.wetland.visited === true, s.state.wetland);
    await shot('phase04a-e2e-wetland-entry.png');

    // ================= Walk across the reed boardwalk (deck stays dry and elevated) =================
    await page.evaluate(() => window.__EVERWORLD__.teleport(12.2, 91, -2.066));
    await page.waitForTimeout(400);
    const deckStart = await snap();
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1500);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(250);
    const deckEnd = await snap();
    keySnapshots.boardwalk = {
      from: { x: round2(deckStart.player.x), z: round2(deckStart.player.z), y: round2(deckStart.player.y) },
      to: { x: round2(deckEnd.player.x), z: round2(deckEnd.player.z), y: round2(deckEnd.player.y) },
      wading: deckEnd.player.wading,
    };
    check(
      'walking the reed boardwalk keeps the player on the dry raised deck (no wading)',
      deckEnd.player.x > deckStart.player.x + 3.5 &&
        deckEnd.player.z > deckStart.player.z + 1.8 &&
        deckEnd.player.y > 0.25 &&
        deckEnd.player.y < 0.85 &&
        deckEnd.player.wading === false,
      keySnapshots.boardwalk,
    );
    await shot('phase04a-e2e-boardwalk.png');

    // ================= Wade into the shallow pool (wading flag + slowed speed) =================
    await page.evaluate(() => window.__EVERWORLD__.teleport(2, 88.6, Math.PI));
    await page.waitForTimeout(400);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(900);
    const wadeMid = await snap();
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(250);
    const wadeEnd = await snap();
    keySnapshots.shallowWade = {
      position: { x: round2(wadeEnd.player.x), z: round2(wadeEnd.player.z), y: round2(wadeEnd.player.y) },
      wading: wadeMid.player.wading,
      speed: round2(wadeMid.player.speed),
      sprinting: wadeMid.player.sprinting,
    };
    check(
      'walking into the shallow pool sets wading=true and lowers movement speed',
      wadeMid.player.wading === true && wadeMid.player.speed > 0.8 && wadeMid.player.speed < 4.2,
      keySnapshots.shallowWade,
    );
    await shot('phase04a-e2e-shallow-wade.png');

    // ================= Deep water (> 0.88 m) blocks walking =================
    await page.evaluate(() => window.__EVERWORLD__.teleport(10, 74.5, Math.PI));
    await page.waitForTimeout(400);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(2600);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(250);
    const deepBlocked = await snap();
    keySnapshots.deepBlocked = {
      position: { x: round2(deepBlocked.player.x), z: round2(deepBlocked.player.z), y: round2(deepBlocked.player.y) },
      wading: deepBlocked.player.wading,
      speed: round2(deepBlocked.player.speed),
    };
    check(
      'deep pool blocks walking before the player reaches its centre (no crossing deep water)',
      deepBlocked.player.x > 8.5 &&
        deepBlocked.player.x < 11.5 &&
        deepBlocked.player.z > 74.8 &&
        deepBlocked.player.z < 80.4 &&
        deepBlocked.player.y > -1.08 &&
        deepBlocked.player.speed < 0.1,
      keySnapshots.deepBlocked,
    );
    await shot('phase04a-e2e-deep-blocked.png');

    // ================= Fourth beacon is independent from the Astral Gate =================
    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('wetland'));
    await page.waitForTimeout(500);
    const beaconApproach = await snap();
    check(
      'teleport to wetland beacon shows its interaction prompt',
      beaconApproach.interaction?.kind === 'beacon' && beaconApproach.interaction?.id === 'wetland' && beaconApproach.promptVisible,
      beaconApproach.interaction,
    );
    await shot('phase04a-e2e-wetland-beacon-approach.png');
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().progress.activatedBeacons.includes('wetland'), null, { timeout: 4000 });
    await page.waitForTimeout(900);
    s = await snap();
    keySnapshots.wetlandBeacon = {
      progress: s.progress,
      structures: s.structures,
      objectiveTitle: (await page.locator('#objective-title').innerText()).trim(),
      toasts: (await page.locator('.toast.good').allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim()),
    };
    check(
      'activating the fourth beacon lights it without changing gate progress (still 0 / 3, gate closed)',
      s.progress.activatedBeacons.includes('wetland') &&
        s.progress.activatedBeacons.length === 1 &&
        s.progress.gateCompleted === false &&
        s.structures.beacons.wetland > 0.55 &&
        s.structures.gateUnlock < 0.05 &&
        s.structures.gateComplete < 0.05,
      keySnapshots.wetlandBeacon,
    );
    check(
      'fourth beacon keeps the HUD objective on the 3-beacon gate objective',
      keySnapshots.wetlandBeacon.objectiveTitle.includes('唤醒星辉信标（0 / 3）') && keySnapshots.wetlandBeacon.toasts.some((text) => text.includes('落星台信标')),
      { objectiveTitle: keySnapshots.wetlandBeacon.objectiveTitle, toasts: keySnapshots.wetlandBeacon.toasts },
    );
    await shot('phase04a-e2e-wetland-beacon-active.png');

    // ================= Gather the new wetland nodes =================
    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('herb-4'));
    await page.waitForTimeout(450);
    const herbApproach = await snap();
    check('wetland herb node (herb-4) is interactable at 芦苇星辉草', herbApproach.interaction?.kind === 'resource' && herbApproach.interaction?.id === 'herb-4' && herbApproach.interaction?.text.includes('芦苇星辉草'), herbApproach.interaction);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().life.totalGathered >= 1, null, { timeout: 5000 });
    await page.waitForTimeout(350);
    s = await snap();
    check('gathering herb-4 yields 1 星辉草 and counts toward life XP', itemCount(s, 'starlight-grass') === 1 && s.life.totalGathered === 1 && s.state.proficiency.life.xp >= 4, { grass: itemCount(s, 'starlight-grass'), life: s.state.proficiency.life, totalGathered: s.life.totalGathered });

    await page.evaluate(() => window.__EVERWORLD__.teleportToNode('ore-3'));
    await page.waitForTimeout(450);
    const oreApproach = await snap();
    check('wetland ore node (ore-3) is interactable at 浅滩沉星砂', oreApproach.interaction?.kind === 'resource' && oreApproach.interaction?.id === 'ore-3' && oreApproach.interaction?.text.includes('浅滩沉星砂'), oreApproach.interaction);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().life.totalGathered >= 2, null, { timeout: 5500 });
    await page.waitForTimeout(400);
    s = await snap();
    keySnapshots.gather = {
      sunkenSand: itemCount(s, 'sunken-sand'),
      grass: itemCount(s, 'starlight-grass'),
      totalGathered: s.life.totalGathered,
      life: s.state.proficiency.life,
      inventory: s.inventory.slots.filter(Boolean),
    };
    check('gathering ore-3 yields the new material 沉星砂 and persists in the bag', itemCount(s, 'sunken-sand') === 1 && s.life.totalGathered === 2, keySnapshots.gather);
    await shot('phase04a-e2e-wetland-gather.png');

    // ================= Save v6 + reload =================
    await page.evaluate(() => window.__EVERWORLD__.saveNow());
    await page.waitForTimeout(650);
    const beforeReload = await snap();
    keySnapshots.beforeReload = {
      save: beforeReload.save,
      progress: beforeReload.progress,
      wetland: beforeReload.state.wetland,
      sunkenSand: itemCount(beforeReload, 'sunken-sand'),
      grass: itemCount(beforeReload, 'starlight-grass'),
      structures: beforeReload.structures,
      totalGathered: beforeReload.life.totalGathered,
    };
    check('manual save writes wetland-aware schema version 6', beforeReload.save.schemaVersion === 6 && Boolean(beforeReload.save.lastSavedAt), beforeReload.save);
    await reloadToTitle();
    const titleSnap = await snap();
    check('title recognizes v6 save and offers continue', titleSnap.save.hasCachedSave && titleSnap.save.schemaVersion === 6 && (await page.locator('#btn-continue').isVisible()), titleSnap.save);
    await shot('phase04a-e2e-title-v6.png');
    const afterReload = await continueFromTitle();
    keySnapshots.afterReload = {
      save: afterReload.save,
      progress: afterReload.progress,
      wetland: afterReload.state.wetland,
      sunkenSand: itemCount(afterReload, 'sunken-sand'),
      grass: itemCount(afterReload, 'starlight-grass'),
      structures: afterReload.structures,
      totalGathered: afterReload.life.totalGathered,
      position: { x: round2(afterReload.player.x), z: round2(afterReload.player.z) },
    };
    check(
      'reload keeps wetland.visited, fourth beacon activation, wetland gathered items and totalGathered',
      afterReload.state.wetland.visited === true &&
        afterReload.progress.activatedBeacons.includes('wetland') &&
        afterReload.structures.beacons.wetland > 0.55 &&
        itemCount(afterReload, 'sunken-sand') === 1 &&
        itemCount(afterReload, 'starlight-grass') === 1 &&
        afterReload.life.totalGathered === 2,
      keySnapshots.afterReload,
    );
    check(
      'reload restores the player inside the wetland region (no fallback to start)',
      Math.abs(afterReload.player.x - beforeReload.player.x) < 0.6 && Math.abs(afterReload.player.z - beforeReload.player.z) < 0.6,
      { before: { x: beforeReload.player.x, z: beforeReload.player.z }, after: keySnapshots.afterReload.position },
    );
    await shot('phase04a-e2e-reloaded.png');

    // ================= Legacy v5 save with completed gate =================
    const nowIso = new Date().toISOString();
    const v5Completed = {
      version: 5,
      savedAt: nowIso,
      player: { x: 4, y: 2.5, z: 12, yaw: 0.5 },
      camera: { yaw: 0.25, pitch: 0.24 },
      progress: { activatedBeacons: ['grove', 'pool', 'ridge'], gateCompleted: true },
      stats: { playTime: 900, distanceTraveled: 640 },
      settings: { soundEnabled: true },
      combat: { playerHp: 110, maxHp: 120, defeatedEnemies: ['marauder-1', 'marauder-2', 'sentinel-1'], enemiesDefeated: 3 },
      world: { flags: { campCleared: true, gateAwakened: true } },
      inventory: {
        capacity: 12,
        slots: [{ itemId: 'gale-blade', count: 1 }, { itemId: 'ward-charm', count: 1 }, null, null, null, null, null, null, null, null, null, null],
        equipment: { weapon: 'gale-blade', charm: 'ward-charm' },
      },
      life: { depletedNodes: {}, lanternOilUntil: 0, restCount: 3, crafts: 4, totalGathered: 9 },
      worldTime: { day: 4, minuteOfDay: 700, timeScale: 0.8 },
      npcs: { talked: { keeper: 2 } },
      quests: {
        ember: { status: 'completed', step: 'done' },
        highland: { status: 'completed', step: 'done' },
        night: { status: 'not-started', step: '' },
        flags: { campCleared: true, rewardEmber: true, rewardHighland: true, rewardNight: false },
      },
      proficiency: {
        exploration: { xp: 375, level: 5 },
        combat: { xp: 215, level: 4 },
        life: { xp: 70, level: 2 },
        claimedEvents: ['beacon:grove', 'beacon:pool', 'beacon:ridge', 'gate:completed', 'landmark:square', 'quest:ember', 'quest:highland', 'camp:cleared'],
        daily: { day: 4, exploration: 0, combat: 48, life: 24 },
      },
    };
    await writeRawSave(v5Completed);
    await reloadToTitle();
    const v5TitleSnap = await snap();
    await shot('phase04a-e2e-title-v5.png');
    const migrated = await continueFromTitle();
    await page.waitForTimeout(450);
    const migratedLive = await snap();
    keySnapshots.v5Migrated = {
      titleSave: v5TitleSnap.save,
      progress: migrated.progress,
      wetland: migrated.state.wetland,
      structures: migrated.structures,
      objectiveTitle: (await page.locator('#objective-title').innerText()).trim(),
      attributes: migrated.attributes,
      position: { x: round2(migratedLive.player.x), z: round2(migratedLive.player.z) },
      inventory: migrated.inventory.slots.filter(Boolean),
      proficiency: migrated.state.proficiency,
    };
    check(
      'old v5 completed-gate save migrates to v6 and keeps gateCompleted + all three gate beacons',
      migrated.save.schemaVersion === 6 &&
        migrated.progress.gateCompleted === true &&
        JSON.stringify(migrated.progress.activatedBeacons) === JSON.stringify(['grove', 'pool', 'ridge']),
      { save: migrated.save, progress: migrated.progress },
    );
    check(
      'migrated old save keeps gate awake, wetland beacon untouched and HUD objective 星门已苏醒',
      migrated.structures.gateComplete > 0.9 &&
        migrated.structures.beacons.grove > 0.55 &&
        migrated.structures.beacons.pool > 0.55 &&
        migrated.structures.beacons.ridge > 0.55 &&
        migrated.structures.beacons.wetland < 0.05 &&
        migrated.state.wetland.visited === false &&
        keySnapshots.v5Migrated.objectiveTitle === '星门已苏醒',
      { structures: migrated.structures, wetland: migrated.state.wetland, objectiveTitle: keySnapshots.v5Migrated.objectiveTitle },
    );
    check(
      'migrated old save keeps inventory/equipment/proficiency/attributes and old spawn position',
      itemCount(migrated, 'gale-blade') === 1 &&
        migrated.inventory.equipment.weapon === 'gale-blade' &&
        migrated.inventory.equipment.charm === 'ward-charm' &&
        round2(migrated.attributes.attack) === 28 &&
        migrated.state.proficiency.exploration.level === 5 &&
        migrated.state.proficiency.life.level === 2 &&
        Math.abs(migratedLive.player.x - 4) < 1.2 &&
        Math.abs(migratedLive.player.z - 12) < 1.2,
      { attributes: migrated.attributes, proficiency: migrated.state.proficiency, position: keySnapshots.v5Migrated.position },
    );
    await shot('phase04a-e2e-v5-migrated.png');

    // The old mainline remains playable after migration: keeper dialogue still opens.
    await page.evaluate(() => window.__EVERWORLD__.teleportToNpc('keeper'));
    await page.waitForTimeout(420);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().ui.dialogueOpen === true, null, { timeout: 3000 });
    const dialogueSnap = await snap();
    check('old save can still talk to the keeper after v5 → v6 migration', dialogueSnap.ui.dialogueOpen === true && dialogueSnap.dialogue?.npcId === 'keeper', dialogueSnap.dialogue);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);

    // Fourth beacon remains optional and independent on the migrated save.
    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('wetland'));
    await page.waitForTimeout(450);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().progress.activatedBeacons.includes('wetland'), null, { timeout: 4000 });
    await page.waitForTimeout(700);
    const migratedWithWetland = await snap();
    check(
      'lighting the fourth beacon on a completed-gate save keeps gateCompleted true and 3/3 HUD',
      migratedWithWetland.progress.gateCompleted === true &&
        migratedWithWetland.progress.activatedBeacons.length === 4 &&
        (await page.locator('#objective-title').innerText()).trim() === '星门已苏醒',
      { progress: migratedWithWetland.progress, objectiveTitle: (await page.locator('#objective-title').innerText()).trim() },
    );

    // ================= Tampered v6 wetland slice is sanitized =================
    const tamperedV6 = {
      version: 6,
      savedAt: nowIso,
      player: { x: 0, y: 2.1, z: 30, yaw: 0 },
      camera: { yaw: 0, pitch: 0.24 },
      progress: { activatedBeacons: ['grove', 'wetland', 'unknown'], gateCompleted: true },
      stats: { playTime: 12, distanceTraveled: 3 },
      settings: { soundEnabled: true },
      worldTime: { day: 2, minuteOfDay: 1080, timeScale: 0.8 },
      wetland: {
        visited: 'yes',
        loreRead: ['lore:fake', 7],
        campCleared: 1,
        captainDefeated: null,
        openedChests: ['wetland-camp', 'wetland-camp', 'fake-chest', 'captain-cache'],
        dailyDrops: { day: 2, mireKills: 999, captainDay: 2 },
      },
    };
    await writeRawSave(tamperedV6);
    await reloadToTitle();
    const tampered = await continueFromTitle();
    await page.waitForTimeout(350);
    const tamperedLive = await snap();
    keySnapshots.tamperedV6 = {
      progress: tampered.progress,
      wetland: tampered.state.wetland,
      save: tampered.save,
    };
    check(
      'tampered v6 save is sanitized: unknown beacon/chest/lore dropped, booleans coerced, gate requires 3 gate beacons',
      JSON.stringify(tampered.progress.activatedBeacons) === JSON.stringify(['grove', 'wetland']) &&
        tampered.progress.gateCompleted === false &&
        tampered.state.wetland.visited === false &&
        tampered.state.wetland.campCleared === false &&
        tampered.state.wetland.captainDefeated === false &&
        tampered.state.wetland.loreRead.length === 0 &&
        JSON.stringify(tampered.state.wetland.openedChests) === JSON.stringify(['wetland-camp', 'captain-cache']) &&
        tampered.state.wetland.dailyDrops.day === 2 &&
        tampered.state.wetland.dailyDrops.mireKills === 999 &&
        tamperedLive.mode === 'playing',
      keySnapshots.tamperedV6,
    );
    await shot('phase04a-e2e-v6-sanitized.png');

    check('no browser console or page errors during Phase 04-A E2E', consoleErrors.length === 0, consoleErrors.slice(0, 6));
  } catch (error) {
    fatal = error instanceof Error ? `${error.stack ?? error.message}` : String(error);
    console.error('E2E FATAL:', error);
  } finally {
    if (browser) {
      try {
        await browser.close();
      } catch {
        // ignore
      }
    }
    server.kill();
  }

  const failed = checks.filter((entry) => !entry.passed).map((entry) => entry.name);
  const passed = fatal === null && failed.length === 0 && checks.length > 0;
  const result = {
    timestamp: new Date().toISOString(),
    startedAt,
    passed,
    fatal,
    total: checks.length,
    passedCount: checks.filter((entry) => entry.passed).length,
    failed,
    checks,
    keySnapshots,
    consoleErrors,
    shots,
    evidence: { json: 'docs/evidence/phase04a-e2e.json', screenshots: shots.map((name) => `docs/evidence/${name}`) },
  };
  await mkdir(evidenceDir, { recursive: true });
  await writeFile(path.join(evidenceDir, 'phase04a-e2e.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  console.log(`\nPHASE 04-A E2E ${passed ? 'PASSED' : 'FAILED'} — ${result.passedCount}/${result.total} checks passed`);
  if (!passed) {
    if (fatal) console.error(fatal);
    if (serverLog.trim()) console.error(serverLog.trim());
    process.exitCode = 1;
  }
}

await main();