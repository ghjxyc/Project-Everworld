/* global window */
/**
 * Phase 10-D KI-41 object-level resource attribution and >=300 s long run
 * (headless automated Edge 1280x720 DPR1; NOT human playtest, NOT low-end hardware).
 *
 * Routes: Xinglan<->Wetland, Xinglan<->Frostveil, Wetland<->Frostveil cycles,
 * repeated enter/exit, combat/projectile bursts, repeated UI open/close,
 * quality switches, and a continuous >=300 s loop. Every checkpoint forces GC
 * and records heap before/after, DOM counters, renderer.info, attached scene
 * resource indexes with owner paths, Frostveil ResourceScope stats and GLB cache.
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
const durationSec = Number(process.env.EVERWORLD_LONGRUN_SEC || 315);
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const browserCandidates = [
  process.env.EVERWORLD_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

function diffIndex(baseIndex, nextIndex) {
  const added = [];
  const removed = [];
  for (const [uuid, sig] of Object.entries(nextIndex)) {
    if (!(uuid in baseIndex)) added.push({ uuid: uuid.slice(0, 8), sig });
  }
  for (const [uuid, sig] of Object.entries(baseIndex)) {
    if (!(uuid in nextIndex)) removed.push({ uuid: uuid.slice(0, 8), sig });
  }
  return { added, removed };
}

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const consoleErrors = [];
  const pageErrors = [];
  const executablePath = browserCandidates.find((candidate) => existsSync(candidate));
  const output = {
    phase: '10-D',
    kind: 'KI-41 object-level attribution + long run (headless automated Edge 1280x720; not human playtest)',
    requestedDurationSec: durationSec,
    startedAt: new Date().toISOString(),
  };
  let browser = null;
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: true, executablePath, args: ['--js-flags=--expose-gc'] });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    const cdp = await context.newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    await cdp.send('Performance.enable').catch(() => {});
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => Boolean(window.__EVERWORLD__), null, { timeout: 30_000 });
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'intro', null, { timeout: 15_000 });
    await page.click('#btn-intro-skip');
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().mode === 'playing', null, { timeout: 15_000 });
    await page.waitForFunction(() => {
      const s = window.__EVERWORLD__.getAssetState?.();
      return s?.npcs?.artisan?.status === 'loaded' || s?.npcs?.artisan?.status === 'fallback';
    }, null, { timeout: 30_000 });
    await page.evaluate(() => window.__EVERWORLD__.setWorldTime(1, 660));
    await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));
    await page.waitForTimeout(500);

    // Warm legacy regions and Frostveil first so first-upload resources are in baseline.
    await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('wetland'));
    await page.waitForTimeout(700);
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
    await page.waitForFunction(() => window.__EVERWORLD__.getSnapshot().frostveil.system.status === 'ready', null, { timeout: 20_000 }).catch(() => {});
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate-return'));
    await page.waitForTimeout(650);

    const startedAt = Date.now();
    const elapsed = () => Number(((Date.now() - startedAt) / 1000).toFixed(2));
    const heapNow = async () => {
      const h = await page.evaluate(() => (performance.memory ? Math.round((performance.memory.usedJSHeapSize / 1048576) * 1000) / 1000 : null));
      const runtime = await cdp.send('Runtime.getHeapUsage').catch(() => null);
      return { heapMB: h, runtimeUsedMB: runtime ? Math.round((runtime.usedSize / 1048576) * 1000) / 1000 : null };
    };
    const report = () => page.evaluate(() => window.__EVERWORLD__.getSceneResourceReport());
    const settleAtGate = async () => {
      await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
      await page.waitForTimeout(420);
    };
    const checkpoints = [];
    let baseline = null;
    const checkpoint = async (label, extra = {}) => {
      const heapBeforeGC = await heapNow();
      await cdp.send('HeapProfiler.collectGarbage').catch(() => {});
      await page.waitForTimeout(220);
      const heapAfterGC = await heapNow();
      const dom = await cdp.send('Memory.getDOMCounters').catch(() => ({}));
      const rep = await report();
      const snap = await page.evaluate(() => {
        const s = window.__EVERWORLD__.getSnapshot();
        return {
          mode: s.mode,
          quality: s.quality.profile,
          worldTime: s.worldTime,
          frostveilActive: s.frostveil.active,
          frostveilStatus: s.frostveil.system.status,
          weather: s.frostveil.weather?.kind ?? null,
        };
      });
      const entry = {
        label,
        tSec: elapsed(),
        heapBeforeGC,
        heapAfterGC,
        dom,
        renderer: rep.renderer,
        scene: rep.scene,
        geometryTypes: rep.geometryTypes,
        materialNames: rep.materialNames,
        textureTypes: rep.textureTypes,
        frostveilRootAttached: rep.frostveilRootAttached,
        frostveilRootChildren: rep.frostveilRootChildren,
        frostveilScope: rep.frostveilScope,
        assetPipeline: rep.assetPipeline,
        snap,
        unattached: {
          geometries: rep.renderer.geometries - rep.scene.geometries,
          textures: rep.renderer.textures - rep.scene.textures,
        },
        ...extra,
      };
      if (!baseline) {
        baseline = {
          geometryIndex: rep.geometryIndex,
          materialIndex: rep.materialIndex,
          textureIndex: rep.textureIndex,
          entry,
        };
        entry.diffVsBaseline = { geometry: { added: [], removed: [] }, material: { added: [], removed: [] }, texture: { added: [], removed: [] } };
      } else {
        entry.diffVsBaseline = {
          geometry: diffIndex(baseline.geometryIndex, rep.geometryIndex),
          material: diffIndex(baseline.materialIndex, rep.materialIndex),
          texture: diffIndex(baseline.textureIndex, rep.textureIndex),
        };
      }
      checkpoints.push(entry);
      console.log(`[${entry.tSec}s] ${label} heap=${heapAfterGC.heapMB}/${heapAfterGC.runtimeUsedMB}MB (preGC ${heapBeforeGC.heapMB}) rend=g${rep.renderer.geometries}/t${rep.renderer.textures}/p${rep.renderer.programs} scene=g${rep.scene.geometries}/t${rep.scene.textures} scope=${rep.frostveilScope.liveResources} glb=${rep.assetPipeline.cachedBuffers}/${rep.assetPipeline.cachedBytes}B dom=${dom.nodes}/${dom.jsEventListeners} diffG=+${entry.diffVsBaseline.geometry.added.length} diffT=+${entry.diffVsBaseline.texture.added.length}`);
      return entry;
    };
    const waitFrostReady = async () => {
      await page.waitForFunction(() => {
        const s = window.__EVERWORLD__.getSnapshot();
        return s.frostveil.active && s.frostveil.system.status === 'ready';
      }, null, { timeout: 20_000 }).catch(() => {});
      await page.waitForTimeout(350);
    };

    // Baseline at Xinglan gate with all regions warmed.
    await checkpoint('baseline');

    const inFrostObservations = [];
    const routeA = async (index) => {
      await settleAtGate();
      await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('wetland'));
      await page.waitForTimeout(550);
      await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
      await page.waitForTimeout(500);
      return checkpoint(`routeA-xinglan-wetland-xinglan-${index}`);
    };
    const routeB = async (index) => {
      await settleAtGate();
      await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate'));
      await waitFrostReady();
      for (const spot of ['basin', 'ridge', 'observatory']) {
        await page.evaluate((s) => window.__EVERWORLD__.teleportToFrostveil(s), spot);
        await page.waitForTimeout(420);
      }
      const inside = await report();
      inFrostObservations.push({ round: index, renderer: inside.renderer, scene: inside.scene, scope: inside.frostveilScope });
      await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('gate-return'));
      await page.waitForTimeout(620);
      return checkpoint(`routeB-xinglan-frostveil-xinglan-${index}`);
    };
    const routeC = async (index) => {
      await settleAtGate();
      await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('wetland'));
      await page.waitForTimeout(500);
      await page.evaluate(() => window.__EVERWORLD__.teleportToFrostveil('basin'));
      await waitFrostReady();
      await page.evaluate(() => window.__EVERWORLD__.teleportToBeacon('wetland'));
      await page.waitForTimeout(550);
      await page.evaluate(() => window.__EVERWORLD__.teleportToGate());
      await page.waitForTimeout(500);
      return checkpoint(`routeC-xinglan-wetland-frostveil-wetland-xinglan-${index}`);
    };
    const combatBurst = async (index) => {
      await page.evaluate(() => {
        window.__EVERWORLD__.resetEnemies();
        window.__EVERWORLD__.teleportNearEnemy('mire-2', 3.0);
        window.__EVERWORLD__.setPlayerHp(240);
      });
      await page.waitForTimeout(900);
      for (let i = 0; i < 14; i += 1) {
        await page.keyboard.press(i % 4 === 3 ? 'KeyK' : 'KeyJ');
        await page.waitForTimeout(110);
      }
      const beforeLeave = await report();
      const activeProjectiles = Object.values(beforeLeave.materialIndex).filter((v) => /SpriteMaterial/i.test(v)).length;
      await page.waitForTimeout(800);
      return checkpoint(`combat-projectiles-${index}`, { activeProjectileMaterialsBeforeLeave: activeProjectiles });
    };
    const uiChurn = async (index) => {
      for (let i = 0; i < 6; i += 1) {
        await page.keyboard.press('KeyB');
        await page.waitForTimeout(120);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(120);
        await page.keyboard.press('KeyL');
        await page.waitForTimeout(120);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(120);
      }
      await page.waitForTimeout(300);
      return checkpoint(`ui-open-close-${index}`);
    };

    // Explicit route coverage regardless of duration.
    await routeA(1);
    await routeA(2);
    await routeB(1);
    await routeB(2);
    await routeC(1);
    await routeC(2);
    await combatBurst(1);
    await uiChurn(1);

    // Continuous mixed long-run loop to >= durationSec.
    let loopIndex = 0;
    while (elapsed() < durationSec) {
      loopIndex += 1;
      const mod = loopIndex % 5;
      if (mod === 1) await routeA(2 + loopIndex);
      else if (mod === 2) await routeB(2 + loopIndex);
      else if (mod === 3) await routeC(2 + loopIndex);
      else if (mod === 4) await combatBurst(1 + Math.floor(loopIndex / 5));
      else await uiChurn(1 + Math.floor(loopIndex / 5));
      if (loopIndex % 6 === 0) {
        const tier = loopIndex % 12 === 0 ? 'low' : 'standard';
        await page.evaluate((t) => window.__EVERWORLD__.setQualityProfile(t), tier);
        await page.waitForTimeout(450);
        await page.evaluate(() => window.__EVERWORLD__.setQualityProfile('high'));
        await page.waitForTimeout(450);
        await checkpoint(`quality-switch-${loopIndex}`);
      }
    }
    // Final settle at gate and forced GC.
    await settleAtGate();
    await page.waitForTimeout(600);
    const finalPoint = await checkpoint('final-settled');

    const base = baseline.entry;
    const finalHeapDelta = Number(((finalPoint.heapAfterGC.heapMB ?? 0) - (base.heapAfterGC.heapMB ?? 0)).toFixed(3));
    const finalRendererDelta = {
      geometries: finalPoint.renderer.geometries - base.renderer.geometries,
      textures: finalPoint.renderer.textures - base.renderer.textures,
      programs: finalPoint.renderer.programs - base.renderer.programs,
    };
    const finalSceneDelta = {
      geometries: finalPoint.scene.geometries - base.scene.geometries,
      materials: finalPoint.scene.materials - base.scene.materials,
      textures: finalPoint.scene.textures - base.scene.textures,
      objects: finalPoint.scene.objects - base.scene.objects,
    };
    const unloadedCheckpoints = checkpoints.filter((c) => c.label.includes('route') || c.label === 'final-settled' || c.label.includes('combat') || c.label.includes('ui') || c.label.includes('quality'));
    const maxScopeLiveWhenUnloaded = Math.max(...unloadedCheckpoints.map((c) => c.frostveilScope.liveResources));
    const baselinePipeline = base.assetPipeline;
    output.durationSec = elapsed();
    output.baseline = {
      tSec: base.tSec,
      heapAfterGC: base.heapAfterGC,
      renderer: base.renderer,
      scene: base.scene,
      dom: base.dom,
      frostveilScope: base.frostveilScope,
      assetPipeline: baselinePipeline,
    };
    output.final = {
      tSec: finalPoint.tSec,
      heapBeforeGC: finalPoint.heapBeforeGC,
      heapAfterGC: finalPoint.heapAfterGC,
      heapDeltaMB: finalHeapDelta,
      renderer: finalPoint.renderer,
      rendererDelta: finalRendererDelta,
      scene: finalPoint.scene,
      sceneDelta: finalSceneDelta,
      dom: finalPoint.dom,
      unattached: finalPoint.unattached,
      frostveilScope: finalPoint.frostveilScope,
      assetPipeline: finalPoint.assetPipeline,
      diffVsBaseline: finalPoint.diffVsBaseline,
    };
    output.inFrostObservations = inFrostObservations;
    output.checkpoints = checkpoints;
    output.summary = {
      checkpoints: checkpoints.length,
      maxScopeLiveWhenUnloaded,
      finalGeometriesDelta: finalRendererDelta.geometries,
      finalTexturesDelta: finalRendererDelta.textures,
      finalHeapDeltaMB: finalHeapDelta,
      detachedDomNodes: finalPoint.dom.nodes ?? null,
      jsEventListeners: finalPoint.dom.jsEventListeners ?? null,
      glbCacheBuffers: finalPoint.assetPipeline.cachedBuffers,
      glbCacheBytes: finalPoint.assetPipeline.cachedBytes,
      glbHits: finalPoint.assetPipeline.hits,
      glbMisses: finalPoint.assetPipeline.misses,
      finalSceneAddedGeometryOwners: finalPoint.diffVsBaseline.geometry.added.map((x) => x.sig),
      finalSceneAddedTextureOwners: finalPoint.diffVsBaseline.texture.added.map((x) => x.sig),
      finalSceneAddedMaterialOwners: finalPoint.diffVsBaseline.material.added.map((x) => x.sig),
      consoleErrors: [...new Set(consoleErrors)].slice(0, 10),
      pageErrors: pageErrors.slice(0, 10),
    };
    output.passed = maxScopeLiveWhenUnloaded === 0 && consoleErrors.length === 0 && pageErrors.length === 0;
    output.gpuNote = 'GPU frame time and VRAM unavailable (null). Headless Edge 1280x720 DPR1 on RTX 5060 Laptop; not human playtest or low-end hardware.';
    output.finishedAt = new Date().toISOString();
  } catch (error) {
    output.error = error instanceof Error ? error.stack ?? error.message : String(error);
    output.passed = false;
    console.error('RESOURCES PHASE10D FAILED', error);
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
  await writeFile(path.join(evidenceDir, 'phase10d-resources.json'), JSON.stringify(output, null, 2));
  console.log(`PHASE10D RESOURCES: passed=${output.passed} duration=${output.durationSec ?? 'n/a'}s checkpoints=${output.checkpoints?.length ?? 0}`);
  if (output.summary) console.log(JSON.stringify(output.summary, null, 2));
  process.exitCode = output.passed ? 0 : 1;
}
void main();