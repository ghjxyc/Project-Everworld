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
import { createPlayer } from './player';
import { createInput } from './input';
import { createAudio } from './audio';
import { createSaveStorage } from './storage';
import { createMinimap } from './minimap';
import { createUI, formatDuration, type AppMode, type HudData } from './ui';
import {
  activateBeacon,
  areAllBeaconsActivated,
  completeGate,
  createInitialProgress,
  getActivatedBeaconCount,
  getBeaconById,
  getObjective,
  isBeaconActivated,
  type GameProgress,
} from './progression';
import {
  createSaveGame,
  parseSaveGame,
  type SaveGame,
} from './save';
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
  };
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

  let mode: AppMode = 'loading';
  let progress: GameProgress = createInitialProgress();
  const stats = { playTime: 0, distanceTraveled: 0 };
  let savedGameCache: SaveGame | null = null;
  let lastSaveBackend: StorageBackend | null = null;
  let lastSaveLabel = '尚未存档';
  let lastSaveAt: string | null = null;
  let saveQueue: Promise<unknown> = Promise.resolve();
  let autoSaveTimer = 0;
  let hudTimer = 0;
  let minimapTimer = 0;
  let worldTime = 0;
  let lastFrame = performance.now();
  let fps = 60;
  let pausedAt = 0;
  let activeInteraction: DebugInteraction | null = null;
  let promptVisible = false;
  let destroyed = false;

  const gateGround = terrainHeightAt(ASTRAL_GATE.x, ASTRAL_GATE.z);
  const gateFocus = new THREE.Vector3(ASTRAL_GATE.x, gateGround + 4.6, ASTRAL_GATE.z);
  const cinematicLook = new THREE.Vector3(ASTRAL_GATE.x, gateGround + 5.2, ASTRAL_GATE.z + 0.6);

  function setMode(nextMode: AppMode): void {
    mode = nextMode;
    ui.setMode(nextMode);
  }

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

  function getHudData(): HudData {
    const objective = getObjective(progress);
    return {
      objectiveTitle: objective.title,
      objectiveDetail: objective.detail,
      activatedBeacons: new Set(progress.activatedBeacons),
      gateCompleted: progress.gateCompleted,
      stamina: player.stamina,
      exhausted: player.exhausted,
      distance: stats.distanceTraveled,
      wading: player.wading,
    };
  }

  function updateHUDNow(): void {
    ui.updateHUD(getHudData());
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
        const save = createSaveGame({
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
          progress,
          stats: {
            playTime: stats.playTime,
            distanceTraveled: stats.distanceTraveled,
          },
          settings: {
            soundEnabled: audio.isEnabled(),
          },
        });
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
    progress = {
      activatedBeacons: [...save.progress.activatedBeacons],
      gateCompleted: save.progress.gateCompleted,
    };
    stats.playTime = save.stats.playTime;
    stats.distanceTraveled = save.stats.distanceTraveled;
    audio.setEnabled(save.settings.soundEnabled);
    updateSoundUI();
    player.placeAt(save.player.x, save.player.z, save.player.yaw);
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
    progress = createInitialProgress();
    stats.playTime = 0;
    stats.distanceTraveled = 0;
    autoSaveTimer = 0;
    player.placeAt(START_POSITION.x, START_POSITION.z, START_POSITION.yaw);
    player.stamina = 100;
    player.exhausted = false;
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
    progress = result.progress;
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
    progress = result.progress;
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

  function stepPlaying(dt: number): void {
    const look = input.consumeLook();
    if (look.x !== 0 || look.y !== 0) cameraController.applyLook(look.x, look.y);
    const zoom = input.consumeZoom();
    if (zoom !== 0) cameraController.addZoom(zoom);

    if (input.consumePause()) {
      pauseGame();
      return;
    }

    const axes = input.getMoveAxes();
    const sprint = input.isSprinting();
    const jump = input.consumeJump();
    const wasGrounded = player.grounded;
    const previousVerticalVelocity = player.verticalVelocity;
    const oldX = player.position.x;
    const oldZ = player.position.z;

    player.update(dt, axes, sprint, jump, cameraController.yaw, world.colliders);

    const moved = Math.hypot(player.position.x - oldX, player.position.z - oldZ);
    stats.distanceTraveled += moved;
    stats.playTime += dt;

    if (jump && wasGrounded && !player.grounded) audio.playJump();
    if (!wasGrounded && player.grounded) audio.playLand(Math.abs(previousVerticalVelocity));

    character.group.position.copy(player.position);
    character.group.rotation.y = player.facingYaw;
    character.update(worldTime, dt, player.getMotionState());
    cameraController.update(dt, player.position, world.colliders);
    audio.update(worldTime, dt, {
      speed: player.speed,
      grounded: player.grounded,
      sprinting: player.sprinting,
      wading: player.wading,
    });

    autoSaveTimer += dt;
    if (autoSaveTimer >= 20) {
      autoSaveTimer = 0;
      void persistGame('自动存档', true);
    }

    updateInteractionPrompt();
    if (input.consumeInteract()) {
      handleInteract();
    }
    if (mode !== 'playing') return;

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
    return {
      version: 'phase02-core-slice',
      mode,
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
      },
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

    const rawDt = (now - lastFrame) / 1000;
    lastFrame = now;
    const dt = Math.min(Math.max(Number.isFinite(rawDt) ? rawDt : 0.016, 0), 0.05);
    if (dt > 0) fps = fps * 0.92 + Math.min(120, 1 / dt) * 0.08;

    const visualDt = mode === 'paused' ? 0 : dt;
    if (mode !== 'paused') worldTime += dt;

    if (mode === 'playing') {
      stepPlaying(dt);
    } else if (mode === 'complete') {
      const look = input.consumeLook();
      void look;
      character.update(worldTime, dt, {
        speed: 0,
        verticalVelocity: 0,
        grounded: true,
        sprinting: false,
        moving: false,
      });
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

    renderer.info.reset();
    composer.render(dt);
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
      progress = {
        activatedBeacons: [...loaded.progress.activatedBeacons],
        gateCompleted: loaded.progress.gateCompleted,
      };
      audio.setEnabled(loaded.settings.soundEnabled);
      updateSoundUI();
      syncWorldFromProgress(true);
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