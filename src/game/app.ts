import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  ASTRAL_GATE,
  BEACONS,
  PLAYABLE_RADIUS,
  START_POSITION,
} from './config';
import { createWorld } from './world';
import { createThirdPersonCamera } from './camera';
import { createCharacter } from './character';
import { createPlayer, type PlayerMoveOverride } from './player';
import { createInput } from './input';
import { createAudio } from './audio';
import { createSaveStorage } from './storage';
import { createMinimap } from './minimap';
import { createUI, formatDuration, type AppMode, type HudData } from './ui';
import { createDuskEnvironment } from './environment';
import {
  PerformanceMonitor,
  type PerfSummary,
} from '../core/perf';
import { PLAYER_BASE_ATTRIBUTES, type AttackSpec } from '../core/combat';
import { createPlayerCombat } from './playerCombat';
import {
  CAMP_CENTER,
  createEnemySystem,
  type EnemySnapshot,
  type EnemySystem,
  type PlayerDamageResult,
} from './enemySystem';
import {
  activateBeacon,
  areAllBeaconsActivated,
  completeGate,
  getActivatedBeaconCount,
  getBeaconById,
  getObjective,
  isBeaconActivated,
  type GameProgress,
} from './progression';
import {
  parseSaveGame,
  type SaveGame,
} from './save';
import {
  addPlayStats,
  createGameStateStore,
  createInitialGameState,
  saveFromState,
  setModeState,
  type GameState,
} from './state';
import { terrainHeightAt } from './terrain';
import type { StorageBackend } from './storage';

interface DebugInteraction {
  kind: 'beacon' | 'gate';
  id: string;
  text: string;
  distance: number;
}

interface DebugSnapshot {
  version: string;
  mode: AppMode;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    speed: number;
    stamina: number;
    exhausted: boolean;
    grounded: boolean;
    verticalVelocity: number;
    wading: boolean;
  };
  camera: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    distance: number;
    fov: number;
  };
  progress: GameProgress;
  stats: {
    playTime: number;
    distanceTraveled: number;
  };
  structures: ReturnType<ReturnType<typeof createWorld>['structures']['getDebugState']>;
  interaction: DebugInteraction | null;
  promptVisible: boolean;
  save: {
    lastSavedAt: string | null;
    backend: StorageBackend | null;
    hasCachedSave: boolean;
    schemaVersion: number | null;
  };
  combat: {
    playerHp: number;
    playerMaxHp: number;
    phase: string;
    invulnerable: boolean;
    attackSpecId: string | null;
    comboIndex: number;
    attackCount: number;
    dodgeCount: number;
    enemiesDefeated: number;
    campCleared: boolean;
    enemies: EnemySnapshot[];
    ecsEntities: number;
    projectiles: number;
  };
  state: {
    mode: AppMode;
    defeatedEnemyIds: string[];
    worldFlags: Record<string, boolean>;
  };
  perf: PerfSummary;
  audio: {
    enabled: boolean;
    contextState: string;
  };
  render: {
    calls: number;
    triangles: number;
    points: number;
    geometries: number;
    textures: number;
    gpu: string;
    webglVersion: string;
  };
  pointerLocked: boolean;
  colliders: number;
  playableRadius: number;
  fps: number;
}

interface EverworldDebugApi {
  getSnapshot(): DebugSnapshot;
  teleport(x: number, z: number, yaw?: number): DebugSnapshot;
  teleportToBeacon(id: string): DebugSnapshot;
  teleportToGate(): DebugSnapshot;
  teleportToCamp(): DebugSnapshot;
  teleportNearEnemy(id: string, distance?: number): DebugSnapshot;
  resetEnemies(): DebugSnapshot;
  setPlayerHp(hp: number): DebugSnapshot;
  damagePlayer(amount: number): DebugSnapshot;
  getPerf(): PerfSummary;
  resetPerf(keepHeap?: boolean): PerfSummary;
  skipIntro(): DebugSnapshot;
  saveNow(): Promise<DebugSnapshot>;
  clearSave(): Promise<DebugSnapshot>;
}

declare global {
  interface Window {
    __EVERWORLD__?: EverworldDebugApi;
  }
}

function formatSavedAtLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '未知时间';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${month}-${day} ${hours}:${minutes}`;
}

export function startApp(): void {
  let ui: ReturnType<typeof createUI> | null = null;
  try {
    ui = createUI();
    boot(ui);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (ui) {
      ui.showFatalError(`星岚驿未能成功载入。\n${message}\n\n请确认浏览器支持 WebGL2，然后刷新页面重试。`);
    } else {
      const element = document.getElementById('fatal-error');
      if (element) {
        element.textContent = `星岚驿未能成功载入。\n${message}`;
        element.classList.remove('hidden');
      }
      const loading = document.getElementById('loading-screen');
      loading?.classList.add('hidden');
    }
    console.error('[Everworld] Fatal startup error:', error);
  }
}

function boot(ui: ReturnType<typeof createUI>): void {
  const bootStartedAt = performance.now();
  const canvas = document.getElementById('game-canvas');
  const minimapCanvas = document.getElementById('minimap');
  if (!(canvas instanceof HTMLCanvasElement) || !(minimapCanvas instanceof HTMLCanvasElement)) {
    throw new Error('游戏画布元素缺失。');
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;
  const maxPixelRatio = 1.75;
  const gl = renderer.getContext();
  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuRenderer = debugInfo
    ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
    : String(gl.getParameter(gl.RENDERER));
  const webglVersion = String(gl.getParameter(gl.VERSION));
  let pixelRatio = Math.min(window.devicePixelRatio || 1, maxPixelRatio);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const world = createWorld();
  const environmentTexture = createDuskEnvironment(renderer);
  if (environmentTexture) {
    world.scene.environment = environmentTexture;
    world.scene.environmentIntensity = 0.42;
  }
  const cameraController = createThirdPersonCamera();
  const character = createCharacter();
  world.scene.add(character.group);
  const player = createPlayer(START_POSITION.x, START_POSITION.z, START_POSITION.yaw);
  character.group.position.copy(player.position);
  character.group.rotation.y = player.facingYaw;

  const input = createInput(canvas);
  const audio = createAudio();
  const storage = createSaveStorage();
  const minimap = createMinimap(minimapCanvas);
  const perf = new PerformanceMonitor(gl as WebGL2RenderingContext);

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(window.innerWidth, window.innerHeight);
  const renderPass = new RenderPass(world.scene, cameraController.camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.34,
    0.55,
    0.68,
  );
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  // Unified state store. `mode`, `progress` and `stats` below are synchronized
  // mirrors for legacy call-sites; every write funnels through the helpers
  // below so the store stays the single source of truth for persistence.
  const gameStore = createGameStateStore(null);
  let mode: AppMode = gameStore.getState().mode;
  let progress: GameProgress = gameStore.getState().progress;
  const stats = { ...gameStore.getState().stats };
  let savedGameCache: SaveGame | null = null;
  let lastSaveBackend: StorageBackend | null = null;
  let lastSaveLabel = '尚未存档';
  let lastSaveAt: string | null = null;
  let saveQueue: Promise<unknown> = Promise.resolve();
  let autoSaveTimer = 0;
  let hudTimer = 0;
  let minimapTimer = 0;
  let perfUiTimer = 0;
  let perfVisible = false;
  let sceneLoadRecorded = false;
  let lastStaminaNoticeAt = -9999;
  let playerRespawnTimer = 0;
  let worldTime = 0;
  let lastFrame = performance.now();
  let fps = 60;
  let pausedAt = 0;
  let activeInteraction: DebugInteraction | null = null;
  let promptVisible = false;
  let destroyed = false;

  function mirrorFromStore(state: GameState): void {
    mode = state.mode;
    progress = state.progress;
    stats.playTime = state.stats.playTime;
    stats.distanceTraveled = state.stats.distanceTraveled;
  }

  function commitState(reason: string, mutator: (state: GameState) => GameState): GameState {
    const next = gameStore.setState(mutator, reason);
    mirrorFromStore(next);
    return next;
  }

  const gateGround = terrainHeightAt(ASTRAL_GATE.x, ASTRAL_GATE.z);
  const gateFocus = new THREE.Vector3(ASTRAL_GATE.x, gateGround + 4.6, ASTRAL_GATE.z);
  const cinematicLook = new THREE.Vector3(ASTRAL_GATE.x, gateGround + 5.2, ASTRAL_GATE.z + 0.6);

  function setMode(nextMode: AppMode): void {
    setModeState(gameStore, nextMode);
    mirrorFromStore(gameStore.getState());
    ui.setMode(nextMode);
  }

  const playerCombat = createPlayerCombat(
    PLAYER_BASE_ATTRIBUTES.maxHp,
    {
      onAttackStart: (_spec, _comboIndex, heavy) => {
        audio.playSwing(heavy);
      },
      onAttackHit: (spec) => {
        handlePlayerAttackHit(spec);
      },
      onDodge: () => {
        audio.playDodge();
      },
      onStaminaDenied: () => {
        handleStaminaDenied();
      },
      onHurt: (amount) => {
        audio.playPlayerHurt();
        showDamageAt(player.position.x, player.position.y + 2.0, player.position.z, `-${amount}`, 'hurt');
        hudTimer = 1;
      },
      onDeath: () => {
        handlePlayerDeath();
      },
      onHpChanged: (hp) => {
        handlePlayerHpChanged(hp);
      },
    },
    gameStore.getState().combat.playerHp,
  );

  const enemySystem: EnemySystem = createEnemySystem(
    world.colliders,
    {
      onAlert: () => {
        audio.playEnemyAlert();
        hudTimer = 1;
      },
      onDefeated: (enemy) => {
        handleEnemyDefeated(enemy);
      },
      onCampCleared: () => {
        handleCampCleared();
      },
      onProjectileImpact: (_hit, dodged) => {
        if (dodged) showPlayerStatusText('闪避', 'dodge');
      },
    },
    gameStore.getState().combat.defeatedEnemies,
  );
  world.scene.add(enemySystem.group);

  function syncWorldFromProgress(immediate = true): void {
    for (const beacon of BEACONS) {
      const active = isBeaconActivated(progress, beacon.id);
      world.structures.setBeaconActivated(beacon.id, active, immediate);
    }
    world.structures.setGateCompleted(progress.gateCompleted, immediate);
  }

  function updateSoundUI(): void {
    ui.updateSound(audio.isEnabled());
  }

  const ENEMY_STATE_LABELS: Record<string, string> = {
    idle: '游荡',
    patrol: '巡行',
    alert: '警觉',
    chase: '追击',
    windup: '蓄力',
    recover: '收招',
    stagger: '失衡',
    return: '退却',
    dead: '倒下',
  };

  function updateEnemyBarNow(): void {
    if (mode !== 'playing') {
      ui.updateEnemyBar(null);
      return;
    }
    const target = enemySystem.getHudTarget(player.position.x, player.position.z);
    if (!target) {
      ui.updateEnemyBar(null);
      return;
    }
    ui.updateEnemyBar({
      name: target.name,
      hp: target.hp,
      maxHp: target.maxHp,
      stateLabel: ENEMY_STATE_LABELS[target.state] ?? target.state,
      aggro: target.aggro,
    });
  }

  function getHudData(): HudData {
    const objective = getObjective(progress);
    return {
      objectiveTitle: objective.title,
      objectiveDetail: objective.detail,
      activatedBeacons: new Set(progress.activatedBeacons),
      gateCompleted: progress.gateCompleted,
      stamina: player.stamina,
      exhausted: player.exhausted,
      hp: playerCombat.hp,
      maxHp: playerCombat.maxHp,
      distance: stats.distanceTraveled,
      wading: player.wading,
    };
  }

  function updateHUDNow(): void {
    ui.updateHUD(getHudData());
    updateEnemyBarNow();
  }

  const projectionScratch = new THREE.Vector3();

  function projectToScreen(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    const camera = cameraController.camera;
    camera.updateMatrixWorld();
    projectionScratch.set(x, y, z).project(camera);
    const visible =
      projectionScratch.z > -1 &&
      projectionScratch.z < 1 &&
      Math.abs(projectionScratch.x) <= 1.15 &&
      Math.abs(projectionScratch.y) <= 1.15;
    return {
      x: (projectionScratch.x * 0.5 + 0.5) * window.innerWidth,
      y: (-projectionScratch.y * 0.5 + 0.5) * window.innerHeight,
      visible,
    };
  }

  function showDamageAt(
    x: number,
    y: number,
    z: number,
    text: string,
    kind: 'normal' | 'crit' | 'hurt' | 'dodge' | 'kill' = 'normal',
  ): void {
    const projected = projectToScreen(x, y, z);
    if (!projected.visible) return;
    ui.spawnDamageText(text, projected.x, projected.y, kind);
  }

  function showPlayerStatusText(text: string, kind: 'dodge'): void {
    showDamageAt(player.position.x, player.position.y + 2.15, player.position.z, text, kind);
  }

  function handleStaminaDenied(): void {
    const now = performance.now();
    if (now - lastStaminaNoticeAt < 1400) return;
    lastStaminaNoticeAt = now;
    ui.toast('体力不足', '放慢动作，片刻后会重新恢复。', 'warn');
  }

  function handlePlayerHpChanged(hp: number): void {
    commitState('player-hp', (state) => ({
      ...state,
      combat: { ...state.combat, playerHp: Math.max(0, Math.round(hp)) },
    }));
    if (mode === 'playing') hudTimer = 1;
  }

  function handlePlayerAttackHit(spec: AttackSpec): void {
    const hits = enemySystem.applyPlayerHit(
      spec,
      { x: player.position.x, z: player.position.z, yaw: player.facingYaw },
      PLAYER_BASE_ATTRIBUTES,
      Math.random,
    );
    if (hits.length === 0) return;
    audio.playHit(hits.some((hit) => hit.critical));
    for (const hit of hits) {
      showDamageAt(
        hit.x,
        hit.y,
        hit.z,
        hit.critical ? `${hit.damage}!` : String(hit.damage),
        hit.critical ? 'crit' : 'normal',
      );
      if (hit.killed) {
        showDamageAt(hit.x, hit.y + 0.45, hit.z, '击破', 'kill');
      }
    }
    hudTimer = 1;
  }

  function handleEnemyDefeated(enemy: EnemySnapshot): void {
    commitState('enemy-defeated', (state) => {
      const already = state.combat.defeatedEnemies.includes(enemy.id);
      const defeatedEnemies = already
        ? state.combat.defeatedEnemies
        : [...state.combat.defeatedEnemies, enemy.id];
      return {
        ...state,
        combat: {
          ...state.combat,
          defeatedEnemies,
          enemiesDefeated: state.combat.enemiesDefeated + (already ? 0 : 1),
        },
      };
    });
    audio.playEnemyDeath();
    hudTimer = 1;
  }

  function handleCampCleared(): void {
    commitState('camp-cleared', (state) => ({
      ...state,
      world: { flags: { ...state.world.flags, campCleared: true } },
      combat: { ...state.combat, playerHp: playerCombat.hp },
    }));
    audio.playCampCleared();
    ui.toast('营地已肃清', '残火渐息，这片高地的星光重新安静下来。', 'good');
    hudTimer = 1;
    void persistGame('营地已肃清', true);
  }

  function applyPlayerDamage(damage: number, sourceX: number, sourceZ: number): PlayerDamageResult {
    const result = playerCombat.takeDamage(
      damage,
      sourceX,
      sourceZ,
      player.position.x,
      player.position.z,
    );
    if (result.dodged) showPlayerStatusText('闪避', 'dodge');
    return result;
  }

  function handlePlayerDeath(): void {
    if (playerRespawnTimer > 0) return;
    playerRespawnTimer = 1.9;
    input.clearTransient();
    ui.toast('星辉护佑', '你倒下了。星辉会把你带回星岚驿广场。', 'warn');
    hudTimer = 1;
    minimapTimer = 1;
  }

  function respawnAfterDeath(): void {
    playerRespawnTimer = 0;
    resetQaView(START_POSITION.x, START_POSITION.z, START_POSITION.yaw);
    player.stamina = 100;
    player.exhausted = false;
    playerCombat.revive(Math.round(playerCombat.maxHp * 0.6));
    enemySystem.resetAll();
    commitState('respawn', (state) => ({
      ...state,
      combat: {
        ...state.combat,
        playerHp: playerCombat.hp,
        defeatedEnemies: [],
      },
      world: { flags: { ...state.world.flags, campCleared: false } },
    }));
    ui.toast('重新站起', '生命恢复至六成，继续前行。', 'good');
    hudTimer = 1;
  }

  function formatPerfText(): string {
    const summary = perf.getSummary();
    const heap = summary.jsHeapMb === null ? 'n/a' : `${summary.jsHeapMb.toFixed(1)} / ${summary.jsHeapLimitMb ?? '?'} MB`;
    const trend = summary.heapTrendMb
      ? `${summary.heapTrendMb.delta >= 0 ? '+' : ''}${summary.heapTrendMb.delta.toFixed(2)} MB (${summary.heapSamples} samples)`
      : 'n/a';
    return [
      `PERF · ${summary.fps.toFixed(1)} fps (loop) · window ${summary.elapsedSeconds.toFixed(1)}s`,
      `frame ${summary.frameMsAvg.toFixed(2)}ms p95 ${summary.frameMsP95.toFixed(2)}ms`,
      `cpu   ${summary.cpuFrameMsAvg.toFixed(2)}ms p95 ${summary.cpuFrameMsP95.toFixed(2)}ms`,
      `render ${summary.renderMsAvg.toFixed(2)}ms p95 ${summary.renderMsP95.toFixed(2)}ms`,
      `gpu   ${summary.gpuFrameMs === null ? 'n/a (timer ext unavailable)' : `${summary.gpuFrameMs.toFixed(2)}ms`}`,
      `calls ${summary.drawCalls} · tris ${summary.triangles} · pts ${summary.points}`,
      `geo ${summary.geometries} · tex ${summary.textures}`,
      `heap ${heap} · Δ ${trend}`,
      `vram  n/a (WebGL cannot report reliably)`,
      `load  ${summary.sceneLoadMs === null ? '...' : `${summary.sceneLoadMs.toFixed(0)}ms`} · F3 toggle`,
    ].join('\n');
  }

  function refreshPerfPanel(force = false): void {
    if (!perfVisible) return;
    if (!force && perfUiTimer < 0.25) return;
    perfUiTimer = 0;
    ui.updatePerf(formatPerfText());
  }

  function drawMinimap(time: number): void {
    let objectiveX: number | null = null;
    let objectiveZ: number | null = null;
    if (!progress.gateCompleted) {
      if (areAllBeaconsActivated(progress)) {
        objectiveX = ASTRAL_GATE.x;
        objectiveZ = ASTRAL_GATE.z;
      } else {
        const nextBeacon = BEACONS.find((beacon) => !progress.activatedBeacons.includes(beacon.id));
        if (nextBeacon) {
          objectiveX = nextBeacon.x;
          objectiveZ = nextBeacon.z;
        }
      }
    }
    minimap.draw(
      {
        playerX: player.position.x,
        playerZ: player.position.z,
        playerYaw: player.facingYaw,
        cameraYaw: cameraController.yaw,
        activated: new Set(progress.activatedBeacons),
        gateCompleted: progress.gateCompleted,
        objectiveX,
        objectiveZ,
      },
      time,
    );
  }

  function findInteractionTarget(): DebugInteraction | null {
    let best: DebugInteraction | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const beacon of BEACONS) {
      if (isBeaconActivated(progress, beacon.id)) continue;
      const distance = Math.hypot(player.position.x - beacon.x, player.position.z - beacon.z);
      if (distance <= beacon.interactRadius && distance < bestDistance) {
        bestDistance = distance;
        best = {
          kind: 'beacon',
          id: beacon.id,
          text: `唤醒 · ${beacon.name}`,
          distance,
        };
      }
    }

    if (!progress.gateCompleted) {
      const distance = Math.hypot(player.position.x - ASTRAL_GATE.x, player.position.z - ASTRAL_GATE.z);
      if (distance <= ASTRAL_GATE.interactRadius && distance < bestDistance) {
        const remaining = BEACONS.length - getActivatedBeaconCount(progress);
        best = {
          kind: 'gate',
          id: ASTRAL_GATE.id,
          text: remaining === 0 ? '触碰 · 星门' : `触碰 · 星门（还需 ${remaining} 座星标）`,
          distance,
        };
      }
    }

    return best;
  }

  function updateInteractionPrompt(): void {
    if (mode !== 'playing') {
      activeInteraction = null;
      if (promptVisible) {
        ui.hidePrompt();
        promptVisible = false;
      }
      return;
    }
    const target = findInteractionTarget();
    activeInteraction = target;
    if (!target) {
      if (promptVisible) {
        ui.hidePrompt();
        promptVisible = false;
      }
      return;
    }
    ui.showPrompt(target.text);
    promptVisible = true;
  }

  function hideInteractionPrompt(): void {
    activeInteraction = null;
    if (promptVisible) {
      ui.hidePrompt();
      promptVisible = false;
    }
  }

  function persistGame(reason: string, flash = true): Promise<SaveGame | null> {
    const run = async (): Promise<SaveGame | null> => {
      try {
        const current = gameStore.getState();
        const save = saveFromState(
          {
            ...current,
            settings: { soundEnabled: audio.isEnabled() },
            combat: {
              ...current.combat,
              playerHp: Math.max(1, Math.round(playerCombat.hp)),
              maxHp: playerCombat.maxHp,
            },
          },
          {
            player: {
              x: player.position.x,
              y: player.position.y,
              z: player.position.z,
              yaw: player.facingYaw,
            },
            camera: {
              yaw: cameraController.yaw,
              pitch: cameraController.pitch,
            },
          },
        );
        const backend = await storage.save(save);
        savedGameCache = save;
        lastSaveBackend = backend;
        lastSaveAt = save.savedAt;
        lastSaveLabel = `${reason} · ${formatSavedAtLabel(save.savedAt)}`;
        ui.setSaveStatus(lastSaveLabel, flash);
        return save;
      } catch (error) {
        console.error('[Everworld] Save failed:', error);
        ui.toast('存档未写入', '浏览器存储暂时不可用，请稍后再试。', 'warn');
        return null;
      }
    };
    const next = saveQueue.then(run, run);
    saveQueue = next;
    return next;
  }

  function buildTitleSummary(save: SaveGame): string {
    const count = save.progress.activatedBeacons.length;
    const gateText = save.progress.gateCompleted ? ' · 星门已苏醒' : '';
    return `${count} / ${BEACONS.length} 座信标${gateText} · 行程 ${Math.round(save.stats.distanceTraveled)} m · ${formatDuration(save.stats.playTime)} · 存档 ${formatSavedAtLabel(save.savedAt)}`;
  }

  function refreshTitleAfterReturn(): void {
    if (!savedGameCache) return;
    hideInteractionPrompt();
    ui.hidePause();
    ui.hideComplete();
    ui.showHUD(false);
    ui.setCinematic(false);
    input.setEnabled(false);
    input.clearTransient();
    input.releasePointerLock();
    setMode('title');
    ui.showTitle({ hasSave: true, summary: buildTitleSummary(savedGameCache) });
  }

  function applySaveToGame(save: SaveGame): void {
    commitState('load-save', (state) => ({
      ...state,
      progress: {
        activatedBeacons: [...save.progress.activatedBeacons],
        gateCompleted: save.progress.gateCompleted,
      },
      stats: {
        playTime: save.stats.playTime,
        distanceTraveled: save.stats.distanceTraveled,
      },
      settings: { soundEnabled: save.settings.soundEnabled },
      combat: {
        playerHp: save.combat.playerHp,
        maxHp: save.combat.maxHp,
        defeatedEnemies: [...save.combat.defeatedEnemies],
        enemiesDefeated: save.combat.enemiesDefeated,
      },
      world: { flags: { ...save.world.flags } },
    }));
    audio.setEnabled(save.settings.soundEnabled);
    updateSoundUI();
    player.placeAt(save.player.x, save.player.z, save.player.yaw);
    player.stamina = 100;
    player.exhausted = false;
    playerRespawnTimer = 0;
    playerCombat.refillHp();
    playerCombat.setHp(save.combat.playerHp);
    enemySystem.resetAll();
    enemySystem.restoreDefeated(save.combat.defeatedEnemies);
    cameraController.setView(save.camera.yaw, save.camera.pitch);
    cameraController.setDistance(4.35);
    syncWorldFromProgress(true);
    autoSaveTimer = 0;
    character.group.position.copy(player.position);
    character.group.rotation.y = player.facingYaw;
    cameraController.update(0, player.position, world.colliders, true);
  }

  function enterPlaying(freshStart: boolean): void {
    hideInteractionPrompt();
    ui.hideTitle();
    ui.hidePause();
    ui.hideComplete();
    ui.setCinematic(false);
    setMode('playing');
    ui.showHUD(true);
    input.setEnabled(true);
    input.clearTransient();
    input.requestPointerLock();
    autoSaveTimer = 0;
    hudTimer = 1;
    minimapTimer = 1;
    character.group.position.copy(player.position);
    character.group.rotation.y = player.facingYaw;
    cameraController.snap();
    cameraController.update(0, player.position, world.colliders, true);
    updateHUDNow();
    drawMinimap(worldTime);
    updateInteractionPrompt();
    if (freshStart) {
      void persistGame('旅程开始', true);
    }
  }

  function resetForNewGame(): void {
    commitState('new-game', (state) => ({
      mode: state.mode,
      progress: createInitialGameState().progress,
      stats: { playTime: 0, distanceTraveled: 0 },
      settings: { soundEnabled: state.settings.soundEnabled },
      combat: createInitialGameState().combat,
      world: { flags: {} },
    }));
    autoSaveTimer = 0;
    player.placeAt(START_POSITION.x, START_POSITION.z, START_POSITION.yaw);
    player.stamina = 100;
    player.exhausted = false;
    playerRespawnTimer = 0;
    playerCombat.refillHp();
    enemySystem.resetAll();
    cameraController.setView(START_POSITION.yaw, 0.24);
    cameraController.setDistance(4.35);
    character.group.position.copy(player.position);
    character.group.rotation.y = player.facingYaw;
    syncWorldFromProgress(true);
    lastSaveAt = null;
    lastSaveLabel = '尚未存档';
    lastSaveBackend = null;
  }

  function pauseGame(): void {
    if (mode !== 'playing') return;
    pausedAt = performance.now();
    hideInteractionPrompt();
    setMode('paused');
    input.setEnabled(false);
    input.clearTransient();
    input.releasePointerLock();
    audio.playUiClick();
    ui.showPause({
      objectiveTitle: getObjective(progress).title,
      distance: stats.distanceTraveled,
      playTime: stats.playTime,
      saveStatus: lastSaveLabel,
      defeatedEnemies: gameStore.getState().combat.enemiesDefeated,
    });
    void persistGame('暂停存档', false);
  }

  function resumeGame(): void {
    if (mode !== 'paused') return;
    ui.hidePause();
    setMode('playing');
    input.setEnabled(true);
    input.clearTransient();
    input.requestPointerLock();
    audio.playUiClick();
    cameraController.snap();
    updateInteractionPrompt();
  }

  function continueExploring(): void {
    if (mode !== 'complete') return;
    ui.hideComplete();
    setMode('playing');
    input.setEnabled(true);
    input.clearTransient();
    input.requestPointerLock();
    audio.playUiClick();
    cameraController.snap();
    updateInteractionPrompt();
  }

  async function returnToTitle(): Promise<void> {
    if (mode === 'loading' || mode === 'title' || mode === 'intro') return;
    hideInteractionPrompt();
    ui.hidePause();
    ui.hideComplete();
    ui.showHUD(false);
    input.setEnabled(false);
    input.clearTransient();
    setMode('title');
    input.releasePointerLock();
    const saved = await persistGame('返回标题', false);
    if (saved) savedGameCache = saved;
    refreshTitleAfterReturn();
  }

  function showCompletion(): void {
    hideInteractionPrompt();
    setMode('complete');
    input.setEnabled(false);
    input.clearTransient();
    input.releasePointerLock();
    ui.showComplete(stats.distanceTraveled, stats.playTime);
    updateHUDNow();
  }

  function handleBeaconActivation(beaconId: string): void {
    const beacon = getBeaconById(beaconId);
    if (!beacon) return;
    const result = activateBeacon(progress, beaconId);
    if (!result.changed) return;
    commitState('beacon-activated', (state) => ({ ...state, progress: result.progress }));
    world.structures.setBeaconActivated(beaconId, true);
    audio.playBeaconChime(beacon.order);
    const count = getActivatedBeaconCount(progress);
    const objective = getObjective(progress);
    if (count === BEACONS.length) {
      ui.toast(`信标已唤醒 · ${beacon.name}`, '三座信标已经共鸣。回到北侧星门，让星辉重归环心。', 'good');
    } else {
      ui.toast(`信标已唤醒 · ${beacon.name}`, objective.detail, 'good');
    }
    updateHUDNow();
    drawMinimap(worldTime);
    updateInteractionPrompt();
    void persistGame(`已唤醒${beacon.name}`, true);
  }

  function handleGateInteract(): void {
    if (progress.gateCompleted) return;
    const activated = getActivatedBeaconCount(progress);
    if (activated < BEACONS.length) {
      const remaining = BEACONS.length - activated;
      world.structures.triggerGateReject();
      audio.playGateReject(remaining);
      ui.toast('星门尚未回应', `还需要唤醒 ${remaining} 座星辉信标，环心才会重新亮起。`, 'warn');
      return;
    }
    const result = completeGate(progress);
    if (!result.changed) return;
    commitState('gate-completed', (state) => ({ ...state, progress: result.progress }));
    world.structures.setGateCompleted(true);
    audio.playGateComplete();
    updateWorldStateAfterProgress();
    void persistGame('星门苏醒', true);
    showCompletion();
  }

  function updateWorldStateAfterProgress(): void {
    drawMinimap(worldTime);
    updateHUDNow();
  }

  function handleInteract(): void {
    if (!activeInteraction) return;
    if (activeInteraction.kind === 'beacon') {
      handleBeaconActivation(activeInteraction.id);
    } else {
      handleGateInteract();
    }
  }

  function tickPlayingTimers(dt: number): void {
    autoSaveTimer += dt;
    if (autoSaveTimer >= 20) {
      autoSaveTimer = 0;
      void persistGame('自动存档', true);
    }
    hudTimer += dt;
    minimapTimer += dt;
    if (hudTimer >= 0.08) {
      hudTimer = 0;
      updateHUDNow();
    }
    if (minimapTimer >= 0.05) {
      minimapTimer = 0;
      drawMinimap(worldTime);
    }
  }

  function stepPlaying(dt: number): void {
    const look = input.consumeLook();
    if (look.x !== 0 || look.y !== 0) cameraController.applyLook(look.x, look.y);
    const zoom = input.consumeZoom();
    if (zoom !== 0) cameraController.addZoom(zoom);

    if (input.consumePause()) {
      pauseGame();
      return;
    }

    if (playerRespawnTimer > 0) {
      playerRespawnTimer = Math.max(0, playerRespawnTimer - dt);
      const deadFrame = playerCombat.update(dt, {
        moveX: 0,
        moveZ: 0,
        facingYaw: player.facingYaw,
        playerX: player.position.x,
        playerZ: player.position.z,
        spendStamina: () => false,
      });
      character.group.position.copy(player.position);
      character.group.rotation.y = player.facingYaw;
      character.update(
        worldTime,
        dt,
        { speed: 0, verticalVelocity: 0, grounded: true, sprinting: false, moving: false },
        deadFrame.action,
        { weaponDrawn: false },
      );
      cameraController.update(dt, player.position, world.colliders);
      audio.update(worldTime, dt, {
        speed: 0,
        grounded: true,
        sprinting: false,
        wading: false,
      });
      updateInteractionPrompt();
      if (playerRespawnTimer <= 0) {
        respawnAfterDeath();
      } else {
        tickPlayingTimers(dt);
      }
      return;
    }

    const axes = input.getMoveAxes();
    const sprint = input.isSprinting();
    const jump = input.consumeJump();
    const lightRequested = input.consumeLightAttack();
    const heavyRequested = input.consumeHeavyAttack();
    const dodgeRequested = input.consumeDodge();
    if (lightRequested) playerCombat.requestLight();
    if (heavyRequested) playerCombat.requestHeavy();
    if (dodgeRequested) playerCombat.requestDodge();

    const cameraYaw = cameraController.yaw;
    const worldMoveX = -Math.sin(cameraYaw) * axes.z + Math.cos(cameraYaw) * axes.x;
    const worldMoveZ = -Math.cos(cameraYaw) * axes.z - Math.sin(cameraYaw) * axes.x;

    const combatFrame = playerCombat.update(dt, {
      moveX: worldMoveX,
      moveZ: worldMoveZ,
      facingYaw: player.facingYaw,
      playerX: player.position.x,
      playerZ: player.position.z,
      findSoftTarget: () => {
        const target = enemySystem.getNearestEnemy(player.position.x, player.position.z, 3.9);
        return target ? { x: target.x, z: target.z } : null;
      },
      faceYaw: (yaw) => {
        player.facingYaw = yaw;
      },
      spendStamina: (amount) => player.spendStamina(amount),
    });

    const override: PlayerMoveOverride = {
      speedScale: combatFrame.speedScale,
      forcedVx: combatFrame.forcedVx,
      forcedVz: combatFrame.forcedVz,
      lockFacing: combatFrame.lockFacing,
    };

    const wasGrounded = player.grounded;
    const previousVerticalVelocity = player.verticalVelocity;
    const oldX = player.position.x;
    const oldZ = player.position.z;

    const moveAllowed = combatFrame.phase !== 'dead';
    if (moveAllowed) {
      const moveColliders = world.colliders.concat(enemySystem.getEnemyColliders());
      player.update(dt, axes, sprint, jump, cameraYaw, moveColliders, override);
    }

    const moved = Math.hypot(player.position.x - oldX, player.position.z - oldZ);
    addPlayStats(gameStore, dt, moved);
    const nextStats = gameStore.getState().stats;
    stats.playTime = nextStats.playTime;
    stats.distanceTraveled = nextStats.distanceTraveled;

    if (moveAllowed && jump && wasGrounded && !player.grounded) audio.playJump();
    if (moveAllowed && !wasGrounded && player.grounded) {
      audio.playLand(Math.abs(previousVerticalVelocity));
    }

    enemySystem.update(dt, worldTime, {
      playerX: player.position.x,
      playerY: player.position.y,
      playerZ: player.position.z,
      colliders: world.colliders,
      hitPlayer: (damage, sourceX, sourceZ) => applyPlayerDamage(damage, sourceX, sourceZ),
    });

    const actionAfterUpdate = playerCombat.getAnimationAction();
    character.group.position.copy(player.position);
    character.group.rotation.y = player.facingYaw;
    character.update(worldTime, dt, player.getMotionState(), actionAfterUpdate, {
      weaponDrawn: combatFrame.weaponDrawn,
    });
    cameraController.update(dt, player.position, world.colliders);
    audio.update(worldTime, dt, {
      speed: player.speed,
      grounded: player.grounded,
      sprinting: player.sprinting,
      wading: player.wading,
    });

    updateInteractionPrompt();
    if (input.consumeInteract() && playerCombat.phase === 'idle') {
      handleInteract();
    }
    if (mode !== 'playing') return;

    tickPlayingTimers(dt);
  }

  function updateCinematicCamera(time: number, intro: boolean): void {
    const camera = cameraController.camera;
    const angle = intro
      ? 0.72 + Math.sin(time * 0.055) * 0.42
      : -0.62 + Math.sin(time * 0.042) * 0.5;
    const radius = intro
      ? 21.5 + Math.sin(time * 0.07) * 1.4
      : 26.5 + Math.sin(time * 0.05) * 1.8;
    const height = intro
      ? 5.15 + Math.sin(time * 0.08) * 0.55
      : 8.4 + Math.sin(time * 0.07) * 0.75;
    const camX = Math.sin(angle) * radius;
    const camZ = ASTRAL_GATE.z + Math.cos(angle) * radius;
    const camY = gateGround + height;
    camera.position.set(camX, camY, camZ);
    camera.lookAt(cinematicLook);
  }

  function onResize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    pixelRatio = Math.min(window.devicePixelRatio || 1, maxPixelRatio);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);
    const camera = cameraController.camera;
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
  }

  // UI hooks.
  ui.bind({
    onStartNew() {
      void audio.unlock();
      audio.playUiClick();
      if (savedGameCache) {
        const confirmed = window.confirm('开始新的旅程将覆盖当前存档，确定继续吗？');
        if (!confirmed) return;
      }
      resetForNewGame();
      setMode('intro');
      ui.startIntro();
    },
    onContinue() {
      void audio.unlock();
      audio.playUiClick();
      if (!savedGameCache) {
        ui.toast('未找到存档', '可以开始一段新的旅程。', 'warn');
        return;
      }
      applySaveToGame(savedGameCache);
      enterPlaying(false);
      ui.toast('旅程已恢复', '位置、镜头与信标状态均已载入。', 'good');
    },
    onIntroFinished() {
      enterPlaying(true);
    },
    onResume() {
      resumeGame();
    },
    onSave() {
      void saveGameManually();
    },
    onReturnTitle() {
      void returnToTitle();
    },
    onToggleSound() {
      void audio.unlock();
      const next = !audio.isEnabled();
      audio.setEnabled(next);
      updateSoundUI();
      return next;
    },
    onContinueExplore() {
      continueExploring();
    },
  });

  async function saveGameManually(): Promise<void> {
    const saved = await persistGame('手动存档', false);
    if (saved) {
      ui.toast('存档已写入', `位置、信标与镜头状态已保存（${formatSavedAtLabel(saved.savedAt)}）。`, 'good');
    }
  }

  input.attach();
  input.onPointerLockLost = () => {
    if (mode === 'playing') pauseGame();
  };

  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', (event) => {
    if (mode === 'paused' && event.code === 'Escape' && performance.now() - pausedAt > 220) {
      event.preventDefault();
      resumeGame();
    }
  });
  window.addEventListener('pagehide', () => {
    if (mode === 'playing' || mode === 'paused' || mode === 'complete') {
      void persistGame('自动存档', false);
    }
    destroyed = true;
  });

  // Debug / QA API (read, teleport, save; interaction itself is exercised through real key input).
  function getSnapshot(): DebugSnapshot {
    const camera = cameraController.camera;
    const info = renderer.info;
    const state = gameStore.getState();
    return {
      version: 'phase03a-character-combat',
      mode: state.mode,
      player: {
        x: player.position.x,
        y: player.position.y,
        z: player.position.z,
        yaw: player.facingYaw,
        speed: player.speed,
        stamina: player.stamina,
        exhausted: player.exhausted,
        grounded: player.grounded,
        verticalVelocity: player.verticalVelocity,
        wading: player.wading,
      },
      camera: {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
        yaw: cameraController.yaw,
        pitch: cameraController.pitch,
        distance: cameraController.distance,
        fov: camera.fov,
      },
      progress: {
        activatedBeacons: [...progress.activatedBeacons],
        gateCompleted: progress.gateCompleted,
      },
      stats: {
        playTime: stats.playTime,
        distanceTraveled: stats.distanceTraveled,
      },
      structures: world.structures.getDebugState(),
      interaction: activeInteraction ? { ...activeInteraction } : null,
      promptVisible,
      save: {
        lastSavedAt: lastSaveAt ?? savedGameCache?.savedAt ?? null,
        backend: lastSaveBackend,
        hasCachedSave: savedGameCache !== null,
        schemaVersion: savedGameCache?.version ?? null,
      },
      combat: {
        playerHp: playerCombat.hp,
        playerMaxHp: playerCombat.maxHp,
        phase: playerCombat.phase,
        invulnerable: playerCombat.getInvulnerable(),
        attackSpecId: playerCombat.attackSpec?.id ?? null,
        comboIndex: playerCombat.comboIndex,
        attackCount: playerCombat.attackCount,
        dodgeCount: playerCombat.dodgeCount,
        enemiesDefeated: state.combat.enemiesDefeated,
        campCleared: state.world.flags.campCleared === true,
        enemies: enemySystem.getEnemies(),
        ecsEntities: enemySystem.getEcsEntityCount(),
        projectiles: enemySystem.getProjectileCount(),
      },
      state: {
        mode: state.mode,
        defeatedEnemyIds: [...state.combat.defeatedEnemies],
        worldFlags: { ...state.world.flags },
      },
      perf: perf.getSummary(),
      audio: {
        enabled: audio.isEnabled(),
        contextState: audio.getContextState(),
      },
      render: {
        calls: info.render.calls,
        triangles: info.render.triangles,
        points: info.render.points,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
        gpu: gpuRenderer,
        webglVersion,
      },
      pointerLocked: input.isPointerLocked(),
      colliders: world.colliders.length,
      playableRadius: PLAYABLE_RADIUS,
      fps,
    };
  }

  function resetQaView(x: number, z: number, yaw: number): void {
    player.teleport(x, z, yaw);
    player.stamina = 100;
    player.exhausted = false;
    cameraController.setView(yaw, 0.24);
    cameraController.setDistance(4.35);
    cameraController.snap();
    cameraController.update(0, player.position, world.colliders, true);
    character.group.position.copy(player.position);
    character.group.rotation.y = player.facingYaw;
    updateInteractionPrompt();
    updateHUDNow();
    drawMinimap(worldTime);
  }

  window.__EVERWORLD__ = {
    getSnapshot,
    teleport(x, z, yaw = 0) {
      if (mode === 'playing') resetQaView(x, z, yaw);
      return getSnapshot();
    },
    teleportToBeacon(id) {
      const beacon = getBeaconById(id);
      if (mode === 'playing' && beacon) {
        resetQaView(beacon.x, beacon.z + 2.95, 0);
      }
      return getSnapshot();
    },
    teleportToGate() {
      if (mode === 'playing') {
        resetQaView(ASTRAL_GATE.x, ASTRAL_GATE.z + 4.5, 0);
      }
      return getSnapshot();
    },
    teleportToCamp() {
      if (mode === 'playing') {
        resetQaView(CAMP_CENTER.x, CAMP_CENTER.z + 6.2, 0);
      }
      return getSnapshot();
    },
    teleportNearEnemy(id: string, distance = 1.9) {
      const target = enemySystem.getEnemies().find((enemy) => enemy.id === id && enemy.alive);
      if (mode === 'playing' && target) {
        resetQaView(target.x, target.z + distance, 0);
      }
      return getSnapshot();
    },
    resetEnemies() {
      enemySystem.resetAll();
      commitState('qa-reset-enemies', (state) => ({
        ...state,
        combat: { ...state.combat, defeatedEnemies: [], enemiesDefeated: 0 },
        world: { flags: { ...state.world.flags, campCleared: false } },
      }));
      hudTimer = 1;
      updateHUDNow();
      return getSnapshot();
    },
    setPlayerHp(hp: number) {
      playerRespawnTimer = 0;
      playerCombat.revive(Math.max(1, Math.min(playerCombat.maxHp, Math.round(hp))));
      hudTimer = 1;
      updateHUDNow();
      return getSnapshot();
    },
    damagePlayer(amount: number) {
      playerCombat.forceDamage(amount);
      hudTimer = 1;
      updateHUDNow();
      return getSnapshot();
    },
    getPerf() {
      return perf.getSummary();
    },
    resetPerf(keepHeap = false) {
      perf.resetSamples({ keepHeap });
      return perf.getSummary();
    },
    skipIntro() {
      if (ui.isIntroActive()) ui.skipIntro();
      return getSnapshot();
    },
    async saveNow() {
      await persistGame('QA存档', false);
      return getSnapshot();
    },
    async clearSave() {
      await storage.clear();
      savedGameCache = null;
      lastSaveAt = null;
      lastSaveLabel = '尚未存档';
      lastSaveBackend = null;
      return getSnapshot();
    },
  };

  function frame(now: number): void {
    if (destroyed) return;
    requestAnimationFrame(frame);

    perf.beginFrame(now);
    const frameWorkStart = performance.now();
    const rawFrameMs = Math.max(0, now - lastFrame);
    const rawDt = rawFrameMs / 1000;
    lastFrame = now;
    const dt = Math.min(Math.max(Number.isFinite(rawDt) ? rawDt : 0.016, 0), 0.05);
    if (dt > 0) fps = fps * 0.92 + Math.min(120, 1 / dt) * 0.08;

    if (input.consumePerfToggle()) {
      if (mode === 'playing') {
        perfVisible = !perfVisible;
        ui.setPerfVisible(perfVisible);
        perfUiTimer = 1;
        if (perfVisible) refreshPerfPanel(true);
      } else if (perfVisible) {
        perfVisible = false;
        ui.setPerfVisible(false);
      }
    }

    const visualDt = mode === 'paused' ? 0 : dt;
    if (mode !== 'paused') worldTime += dt;

    if (mode === 'playing') {
      stepPlaying(dt);
    } else if (mode === 'complete') {
      const look = input.consumeLook();
      void look;
      character.update(
        worldTime,
        dt,
        {
          speed: 0,
          verticalVelocity: 0,
          grounded: true,
          sprinting: false,
          moving: false,
        },
        playerCombat.getAnimationAction(),
        { weaponDrawn: false },
      );
      cameraController.update(dt, player.position, world.colliders);
    } else if (mode === 'intro') {
      updateCinematicCamera(worldTime, true);
    } else if (mode === 'title') {
      updateCinematicCamera(worldTime, false);
    }

    if (mode === 'title' || mode === 'intro') {
      world.update(worldTime, visualDt, cameraController.camera, gateFocus);
      audio.update(worldTime, visualDt, {
        speed: 0,
        grounded: true,
        sprinting: false,
        wading: false,
      });
    } else if (mode === 'playing') {
      world.update(worldTime, visualDt, cameraController.camera, player.position);
    } else if (mode === 'complete') {
      world.update(worldTime, visualDt, cameraController.camera, player.position);
      audio.update(worldTime, visualDt, {
        speed: 0,
        grounded: true,
        sprinting: false,
        wading: false,
      });
    } else if (mode === 'paused') {
      world.update(worldTime, 0, cameraController.camera, player.position);
    }

    perfUiTimer += dt;
    refreshPerfPanel();

    renderer.info.reset();
    perf.beginGpuTimer();
    const renderStartedAt = performance.now();
    composer.render(dt);
    const renderMs = performance.now() - renderStartedAt;
    perf.endGpuTimer();
    const cpuMs = renderStartedAt - frameWorkStart + renderMs;
    const info = renderer.info;
    perf.endFrame(Math.min(rawFrameMs, 1000), cpuMs, renderMs, {
      calls: info.render.calls,
      triangles: info.render.triangles,
      points: info.render.points,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
    });
    if (!sceneLoadRecorded) {
      sceneLoadRecorded = true;
      perf.setSceneLoadMs(performance.now() - bootStartedAt);
    }
  }

  async function initialize(): Promise<void> {
    updateSoundUI();
    updateCinematicCamera(0, false);
    cameraController.camera.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    cameraController.camera.updateProjectionMatrix();

    const loaded: SaveGame | null = parseSaveGame(await storage.load().catch(() => null));

    if (loaded) {
      savedGameCache = loaded;
      lastSaveAt = loaded.savedAt;
      lastSaveLabel = `上次旅程 · ${formatSavedAtLabel(loaded.savedAt)}`;
      commitState('hydrate-save', (state) => ({
        ...state,
        progress: {
          activatedBeacons: [...loaded.progress.activatedBeacons],
          gateCompleted: loaded.progress.gateCompleted,
        },
        stats: {
          playTime: loaded.stats.playTime,
          distanceTraveled: loaded.stats.distanceTraveled,
        },
        settings: { soundEnabled: loaded.settings.soundEnabled },
        combat: {
          playerHp: loaded.combat.playerHp,
          maxHp: loaded.combat.maxHp,
          defeatedEnemies: [...loaded.combat.defeatedEnemies],
          enemiesDefeated: loaded.combat.enemiesDefeated,
        },
        world: { flags: { ...loaded.world.flags } },
      }));
      audio.setEnabled(loaded.settings.soundEnabled);
      updateSoundUI();
      syncWorldFromProgress(true);
      enemySystem.resetAll();
      enemySystem.restoreDefeated(loaded.combat.defeatedEnemies);
      playerCombat.setHp(loaded.combat.playerHp);
    }

    ui.showTitle({
      hasSave: loaded !== null,
      summary: loaded ? buildTitleSummary(loaded) : '',
    });
    setMode('title');
    ui.finishLoading();
    lastFrame = performance.now();
    requestAnimationFrame(frame);
  }

  void initialize();
}