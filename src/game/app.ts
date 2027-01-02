import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  ASTRAL_GATE,
  BEACONS,
  FROSTVEIL_SPOTS,
  GATE_BEACON_COUNT,
  PLAYABLE_RADIUS,
  START_POSITION,
  WETLAND_BOUNDS,
  WETLAND_SPOTS,
} from './config';
import { createWorld } from './world';
import { createThirdPersonCamera } from './camera';
import { createCharacter } from './character';
import { loadTravelerAsset, TRAVELER_ASSET_URL, type TravelerSkinHandle } from './travelerAsset';
import {
  ARTISAN_ASSET_URL,
  KEEPER_ASSET_URL,
  loadArtisanAsset,
  loadKeeperAsset,
  type KeeperSkinHandle,
} from './npcAsset';
import { loadEnvironmentAssets,
  REED_CLUSTER_MODEL_URL,
  STONE_LANTERN_MODEL_URL,
  type EnvironmentAssetState,
} from './environmentAssets';
import { getAssetPipelineStats, preloadGltfLoader, prefetchGltf } from './assetPipeline';
import { createPlayer, type PlayerMoveOverride } from './player';
import { createInput } from './input';
import { createTouchControls, type TouchDebugState } from './touchControls';
import { createAudio } from './audio';
import { createCombatFx, type CombatFxDebugState } from './combatFx';
import {
  createCameraImpulse,
  applyCameraImpulse,
  applyBossCinematicPose,
  restoreCameraFov,
} from './cameraImpulse';
import {
  hitImpactSpec,
  fxScaleForQuality,
  cameraKickSpec,
  bossDefeatCinematicSpec,
  stepBossCinematic,
  computeBossCinematicCamera,
  themeForEnemy,
  rankForEnemy,
  BOSS_HINT_DELAY_SECONDS,
  BOSS_VOICE_LINES,
  BOSS_SPEAKER_NAMES,
  type AttackKind,
  type BossDefeatCinematicSpec,
  type BossVoiceKind,
  type BossCinematicState,
} from './combatPresentation';
import {
  VoiceManager,
  voiceKey,
  loadVolumeSettings,
  saveVolumeSettings,
  effectiveGain,
  type VolumeSettings,
  type VoiceDebugState,
  type VoiceStatus,
} from './voice';
import { MusicDirector, type MusicDebugState } from './music';
import { createSaveStorage } from './storage';
import { createMinimap } from './minimap';
import {
  createUI,
  type AppMode,
  type EnhancementView,
  type HudData,
  type InventorySlotView,
  type InventoryView,
  type QuestLogEntryView,
  type RecipeView,
  type StationView,
  type JournalPanelView,
  type UISystem,
} from './ui';
import { createOverlayStack } from './overlay';
import { createNpcSystem, type NpcSystem } from './npcSystem';
import type { NpcId } from './npcData';
import {
  advanceDialogue,
  buildDialogueTree,
  chooseDialogueOption,
  createDialogueSession,
  getCurrentDialogueLine,
  getDialogueNode,
  getVisibleDialogueChoices,
  isAtLastDialogueLine,
  type DialogueAction,
  type DialogueContext,
  type DialogueState,
  type DialogueTree,
} from './dialogues';
import {
  acceptQuest,
  advanceQuestState,
  cloneQuests,
  countPatrolVisited,
  createInitialQuests,
  getQuestLogEntries,
  getQuestTracker,
  PATROL_SITES,
  PATROL_SITE_IDS,
  turnInQuest,
  type QuestId,
  type QuestLogEntry,
  type QuestTrackerData,
  type QuestWorldContext,
  type SaveQuests,
} from './quests';
import { describeNextStep, resolveQuestGuidance } from './firstHour';
import { createDuskEnvironment } from './environment';
import {
  PerformanceMonitor,
  type PerfSummary,
} from '../core/perf';
import {
  PLAYER_BASE_ATTRIBUTES,
  PLAYER_HEAVY_ATTACK,
  deriveAttributes,
  mitigateDamage,
  type AttackSpec,
} from '../core/combat';
import { EcsWorld } from '../core/ecs';
import { createPlayerCombat } from './playerCombat';
import { createResourceNodeSystem, type ResourceNodeSystem, type ResourceNodeView } from './resourceNodes';
import { createLifeStations } from './lifeStations';
import {
  addItem,
  checkCraft,
  checkEnhanceEquipment,
  cloneInventory,
  consumeFromSlot,
  countItem,
  countUsedSlots,
  craftItem,
  dropFromSlot,
  enhanceEquipment,
  equipFromSlot,
  removeItem,
  unequipSlot,
} from './inventory';
import {
  RECIPE_DEFINITIONS,
  describeEquipmentComparison,
  describeEquipmentStats,
  getEquipmentModifiers,
  getEquipmentUpgradeLevel,
  getEquipmentUpgradeRule,
  getItemAffixes,
  getItemDefinition,
  getRecipeDefinition,
  isRecipeUnlocked,
  STAT_LABELS,
  formatModifierValue,
  EQUIPMENT_SLOTS,
  type EquipmentSlot,
  type ItemCategory,
  type RecipeDefinition,
} from './items';
import {
  DAILY_REPEAT_XP_CAP,
  LANDMARKS,
  PROFICIENCY_LEVEL_THRESHOLDS,
  PROFICIENCY_TRACK_DEFINITIONS,
  awardProficiency,
  cloneProficiency,
  createInitialProficiency,
  describeProficiencyBonuses,
  getGatherDurationMultiplier,
  getProficiencyModifiers,
  getProficiencyViews,
  getWadingSpeedMultiplier,
  type ProficiencyState,
  type ProficiencyTrack,
} from './proficiency';
import {
  LANTERN_OIL_DURATION_MS,
  LIFE_STATIONS,
  RESOURCE_NODES,
  getResourceNodeDefinition,
  getStationDefinition,
  isResourceNodeReady,
} from './lifeData';
import {
  CAMP_CENTER,
  createEnemySystem,
  type EnemySnapshot,
  type EnemySystem,
  type PlayerDamageResult,
} from './enemySystem';
import {
  MIRE_MARAUDER_ASSET_URL,
  loadMireMarauderSource,
  type MireMarauderSource,
} from './enemyAsset';
import { createWetlandChests } from './wetlandChests';
import { createWetlandLampGlow } from './wetlandLamp';
import {
  getQualityProfile,
  saveQualityPreference,
  type QualityProfileName,
} from './qualityProfiles';
import { ResourceScope } from './resourceLifecycle';
import { createFrostveilSystem, isInsideFrostveil, type FrostveilSystem } from './frostveil';
import {
  claimMirrorReward,
  completeObservatory,
  cycleMirror,
  frostveilClueCount,
  frostveilInteractions,
  frostveilSideContentSummary,
  mirrorOrientations,
  observatoryReady,
  progressSaltArchive,
  progressWindVow,
  readFrostveilClue,
  type FrostveilClueId,
  type FrostveilGrant,
  type FrostveilQuestResult,
  type SaveFrostveil,
} from './frostveilData';
import { frostveilWeatherAt, type FrostveilWeatherState } from './frostveilWeather';
import {
  claimWetlandEvent,
  isWetlandEventClaimed,
  wetlandEventForDay,
} from './wetlandEvents';
import { createWetlandEventMarker } from './wetlandEventMarker';
import {
  createInteractionCandidate,
  resolveInteractionTarget,
  type InteractionCandidate,
  type InteractionTarget,
} from './interactables';
import {
  INTERACTION_THREAT_RADIUS,
  describeInteractionBlock,
  evaluateInteractionCombat,
  formatInteractionPrompt,
  shouldCancelGatherForMove,
  updateGatherArming,
  type InteractionBlockReason,
  type InteractionCombatContext,
} from './interactionRules';
import { createBootProfiler, type BootProfile, type BootProfiler } from './bootProfile';
import {
  cloneJournal,
  deriveJournalUnlocks,
  getJournalView,
  journalToastTitle,
  markJournalRead,
  updateJournal,
  type SaveJournal,
} from './journal';
import {
  acceptCrossRegion,
  cloneCrossRegion,
  CROSS_REGION_MAP,
  getCrossRegionView,
  turnInCrossRegion,
  type CrossRegionContext,
  type CrossRegionId,
  type CrossRegionView,
} from './crossRegion';
import {
  TUTORIAL_HINT_MAP,
  createTutorialContext,
  markTutorialSeen,
  pickTutorialHint,
  setTutorialEnabled,
  tutorialHintView,
  type SaveTutorial,
  type TutorialContext,
  type TutorialHintId,
} from './tutorial';
import {
  assessDeviceProfile,
  collectBrowserDeviceSignals,
  readSavedQualityPreference,
  shouldApplyRecommendedQuality,
  type DeviceProfile,
} from './deviceProfile';
import {
  DAILY_QUESTS,
  LORE_ENTRIES,
  NPC_MILESTONE_META,
  acceptDaily,
  dailyEquals,
  getFerryLampStatus,
  getLoreEntry,
  getShallowSampleStatus,
  isLoreId,
  lightFerryLamp,
  normalizeDaily,
  parseNpcChoiceAction,
  readWetlandLore,
  resolveMinimapObjective,
  sanitizeDaily,
  setNpcChoice,
  turnInFerryLamp,
  turnInShallowSample,
  type DailyFailureReason,
  type LoreEntry,
  type MinimapObjective,
  type SaveDaily,
} from './wetlandStory';
import {
  acceptArtisanSide,
  acceptCommission,
  applyGift,
  getDailyCommission,
  normalizeArtisan,
  onArtisanCrafted,
  syncArtisanTravel,
  turnInArtisanSide,
  turnInCommission,
  type SaveArtisan,
} from './artisanStory';
import {
  WETLAND_CHESTS,
  applyWetlandDailyDrop,
  canOpenWetlandChest,
  describeWetlandRewards,
  getWetlandChest,
  getWetlandEnemyEventIds,
  openWetlandChest,
} from './wetlandDrops';
import {
  activateBeacon,
  completeGate,
  getActivatedBeaconCount,
  getBeaconById,
  getObjective,
  isBeaconActivated,
  type GameProgress,
} from './progression';
import {
  decodeSaveCode,
  encodeSaveCode,
  parseSaveGame,
  saveCodeErrorMessage,
  type SaveGame,
  type SaveWetland,
} from './save';
import {
  addPlayStats,
  createGameStateStore,
  createInitialGameState,
  saveFromState,
  setModeState,
  type GameState,
} from './state';
import {
  MAINLINE_TASKS,
  acceptMainlineSide,
  cloneMainline,
  completeMainlineEnding,
  completeMainlineSide,
  completeMainlineTalk,
  createMainlinePrefix,
  getMainlineEndingNpcLine,
  getMainlineEnemyActiveIds,
  getMainlineGuidance,
  getMainlineNpcOffer,
  getMainlineProgressHint,
  getActTransitionCopy,
  getMainlineSideOffer,
  getMainlineSideStatusLine,
  getMainlineTask,
  getMainlineTalkCopy,
  getMainlineView,
  recordMainlineEnemyDefeat,
  sanitizeMainline,
  syncMainline,
  type MainlineContext,
  type MainlineEnemyId,
  type MainlineGuidanceView,
  type MainlineTaskId,
  type MainlineTaskDefinition,
} from './mainline';
import { getMainlineEncounterBanner } from './combatFeedback';
import { dialogueChoiceIndexFromCode } from './dialogueKeys';
import { clampToPlayableRegion, terrainHeightAt, walkableHeightAt } from './terrain';
import type { StorageBackend } from './storage';
import {
  ENDING_DAWN_MINUTE,
  REST_TIME_ADVANCE_MINUTES,
  advanceWorldTime,
  advanceWorldTimeByGameMinutes,
  createInitialWorldTime,
  formatWorldClock,
  getTimePhase,
  setWorldClock,
  setWorldTimeScale,
  type WorldTimeState,
} from './worldTime';
import {
  createDayNightSample,
  sampleDayNight,
  type DayNightSample,
} from './timeOfDay';

type DebugInteraction = InteractionTarget & {
  /** Base prompt before combat gating. */
  baseText: string;
  /** Whether E currently executes this interaction (same evaluation as the HUD prompt). */
  allowed: boolean;
  blockReason: InteractionBlockReason;
  inCombatThreat: boolean;
};

type LifeFeedbackTone = 'normal' | 'good' | 'warn';
interface LifeFeedback {
  text: string;
  tone: LifeFeedbackTone;
}

interface GatherChannelState {
  nodeId: string;
  elapsed: number;
  duration: number;
  /**
   * Phase 15-A: movement only cancels a channel after the player has released
   * the movement keys they were holding when starting it. Without this, E while
   * walking up to a node cancelled on the next frame and looked like "E did not
   * register" (needed repeated presses).
   */
  moveArmed: boolean;
}

interface RestChannelState {
  elapsed: number;
  duration: number;
}

interface CraftingState {
  recipeId: string;
  elapsed: number;
  duration: number;
}

interface EnhancingState {
  itemId: string;
  targetLevel: number;
  elapsed: number;
  duration: number;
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
  /** Phase 07-D (KI-40): over-shoulder occlusion adaptation diagnostics. */
  cameraOcclusion: {
    shoulderOffset: number;
    focusActive: boolean;
    occlusionRatio: number;
    occluded: boolean;
    playerFade: number;
  };
  quality: {
    profile: QualityProfileName;
    pixelRatio: number;
    cameraFar: number;
    shadows: boolean;
    shadowPassActive: boolean;
    bloom: boolean;
    fogDensity: number;
    vegetationScale: number;
    lodBias: number;
    shadowExtent: number;
    vegetation: ReturnType<ReturnType<typeof createWorld>['nature']['getDebugState']>;
  };
  frostveil: {
    active: boolean;
    playerInside: boolean;
    state: SaveFrostveil;
    clues: number;
    observatoryReady: boolean;
    weather: {
      kind: FrostveilWeatherState['kind'];
      label: string;
      fogMultiplier: number;
      exposureMultiplier: number;
      bloomMultiplier: number;
      slotId: string;
      minutesRemaining: number;
    };
    questSummary: string;
    system: ReturnType<FrostveilSystem['getDebugState']>;
  };
  progress: GameProgress;
  mainline: {
    state: ReturnType<typeof cloneMainline>;
    view: ReturnType<typeof getMainlineView>;
    activeEnemyIds: MainlineEnemyId[];
  };
  mainlineGuidance: MainlineGuidanceView | null;
  bossBanner: ReturnType<UISystem['getBossBannerState']>;
  ending: {
    visible: boolean;
    chapter: string;
    subtitle: string;
    title: string;
    continueLabel: string;
    continueHint: string;
    credits: string[];
  };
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
    threatDistance: number | null;
  };
  attributes: {
    maxHp: number;
    maxStamina: number;
    attack: number;
    defense: number;
    critChance: number;
    critMultiplier: number;
    moveSpeed: number;
    attackSpeed: number;
  };
  inventory: {
    capacity: number;
    usedSlots: number;
    slots: Array<{ itemId: string; count: number } | null>;
    equipment: { weapon: string | null; charm: string | null };
    selectedIndex: number | null;
    open: boolean;
  };
  life: {
    depletedNodes: Record<string, number>;
    lanternOilUntil: number;
    lanternActive: boolean;
    lanternRemainingMs: number;
    restCount: number;
    crafts: number;
    totalGathered: number;
  };
  worldTime: WorldTimeState & {
    phase: string;
    phaseLabel: string;
    clockLabel: string;
  };
  environment: {
    phase: string;
    sunIntensity: number;
    hemiIntensity: number;
    exposure: number;
    lampFactor: number;
    starIntensity: number;
    moteIntensity: number;
    fogDensity: number;
    sunDirection: { x: number; y: number; z: number };
  };
  npcs: Array<{
    id: string;
    name: string;
    role: string;
    x: number;
    z: number;
    activity: string;
    activityLabel: string;
    phase: string;
    moving: boolean;
    entityId: number;
  }>;
  dialogue: {
    open: boolean;
    npcId: string | null;
    nodeId: string | null;
    lineIndex: number;
    text: string;
    isLastLine: boolean;
    choices: string[];
  } | null;
  overlayTop: string | null;
  ui: {
    inventoryOpen: boolean;
    stationOpen: boolean;
    stationId: string | null;
    dialogueOpen: boolean;
    questLogOpen: boolean;
    gathering: string | null;
    gatherProgress: number;
    resting: boolean;
    restProgress: number;
    craftingRecipeId: string | null;
    craftingProgress: number;
    stationTab: 'craft' | 'enhance';
    enhancingItemId: string | null;
    enhancingProgress: number;
    feedback: string | null;
  };
  equipmentUpgrades: Record<string, number>;
  daily: SaveDaily;
  npcChoices: Record<string, string>;
  dailyStatus: { ferryLamp: string; shallowSample: string };
  artisan: SaveArtisan;
  wetlandEvent: {
    kind: string;
    name: string;
    day: number;
    claimed: boolean;
    siteX: number;
    siteZ: number;
    rewardItem: string;
    rewardQty: number;
  };
  lore: { open: boolean; id: string | null; title: string; category: string };
  ferryLamp: { lit: boolean; glowVisible: boolean; x: number; z: number };
  minimapObjective: MinimapObjective;
  loreEntries: Array<{
    id: string;
    title: string;
    category: string;
    x: number;
    z: number;
    read: boolean;
    eventId: string;
  }>;
  wetlandChests: Array<{
    id: string;
    key: string;
    name: string;
    opened: boolean;
    x: number;
    z: number;
  }>;
  world: {
    nodes: ResourceNodeView[];
    stations: Array<{ id: string; kind: string; name: string; x: number; z: number }>;
  };
  state: {
    mode: AppMode;
    defeatedEnemyIds: string[];
    worldFlags: Record<string, boolean>;
    quests: SaveQuests;
    npcs: { talked: Record<string, number> };
    proficiency: ProficiencyState;
    wetland: SaveWetland;
    equipmentUpgrades: Record<string, number>;
    daily: SaveDaily;
    npcChoices: Record<string, string>;
  };
  proficiency: ProficiencyState & {
    views: Array<{
      track: ProficiencyTrack;
      level: number;
      xp: number;
      progress: number;
      maxLevel: boolean;
    }>;
    dailyCaps: Record<ProficiencyTrack, number>;
    landmarks: Array<{ id: string; name: string; claimed: boolean }>;
  };
  quests: SaveQuests & {
    patrolVisited: number;
    tracker: QuestTrackerData | null;
    guidance: string | null;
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

interface RenderBreakdownGroup {
  name: string;
  meshes: number;
  visibleMeshes: number;
  instancedMeshes: number;
  instances: number;
  shadowCasters: number;
  visibleTriangles: number;
}

interface RenderBreakdown {
  groups: RenderBreakdownGroup[];
  totals: {
    meshes: number;
    visibleMeshes: number;
    shadowCasters: number;
    visibleTriangles: number;
    materials: number;
    geometries: number;
    textures: number;
  };
}

interface NpcAssetStateView {
  status: 'idle' | 'loading' | 'loaded' | 'fallback';
  mode: 'procedural' | 'glb';
  preference: 'auto' | 'procedural';
  clips: string[];
  missingClips: string[];
  triangles: number;
  meshes: number;
  loadMs: number;
  activeClip: string;
  error: string | null;
}

interface AssetStateView {
  character: {
    status: 'idle' | 'loading' | 'loaded' | 'fallback';
    mode: 'procedural' | 'external';
    preference: 'auto' | 'procedural';
    clips: string[];
    missingClips: string[];
    triangles: number;
    meshes: number;
    loadMs: number;
    activeClip: string;
    error: string | null;
  };
  environment: EnvironmentAssetState;
  npcs: {
    keeper: NpcAssetStateView;
    artisan: NpcAssetStateView;
  };
  enemies: {
    mireMarauder: {
      status: 'idle' | 'loading' | 'loaded' | 'fallback';
      mode: 'procedural' | 'glb';
      preference: 'auto' | 'procedural';
      clips: string[];
      missingClips: string[];
      triangles: number;
      meshes: number;
      loadMs: number;
      activeClips: Record<string, string>;
      variants: Record<string, 'default' | 'elite' | 'alpha'>;
      error: string | null;
    };
  };
}

interface EverworldDebugApi {
  getSnapshot(): DebugSnapshot;
  teleport(x: number, z: number, yaw?: number): DebugSnapshot;
  teleportToBeacon(id: string): DebugSnapshot;
  teleportToGate(): DebugSnapshot;
  teleportToCamp(): DebugSnapshot;
  teleportNearEnemy(id: string, distance?: number): DebugSnapshot;
  teleportToNode(id: string): DebugSnapshot;
  teleportToStation(id: string): DebugSnapshot;
  teleportToNpc(id: string): DebugSnapshot;
  teleportToChest(id: string): DebugSnapshot;
  teleportToLore(id: string): DebugSnapshot;
  teleportToFerryLamp(): DebugSnapshot;
  teleportToFrostveil(spot:
      | 'gate' | 'basin' | 'ridge' | 'observatory' | 'salt-node' | 'crystal-node' | 'gate-return'
      | 'archive-case' | 'archive-mirror' | 'archive-ledger'
      | 'wind-strip' | 'overlook' | 'wind-stele'
      | 'puzzle-clue' | 'puzzle-claim' | 'mirror-0' | 'mirror-1' | 'mirror-2'
    ): DebugSnapshot;
  setProficiencyLevel(track: ProficiencyTrack, level: number): DebugSnapshot;
  setCaptainRespawnRemaining(seconds: number): DebugSnapshot;
  resetResources(): DebugSnapshot;
  grantItem(itemId: string, count?: number): DebugSnapshot;
  awardProficiency(eventId: string): DebugSnapshot;
  resetEnemies(): DebugSnapshot;
  setPlayerHp(hp: number): DebugSnapshot;
  damagePlayer(amount: number): DebugSnapshot;
  setWorldTime(day: number, minuteOfDay: number): DebugSnapshot;
  setTimeScale(scale: number): DebugSnapshot;
  advanceGameMinutes(minutes: number): DebugSnapshot;
  getPerf(): PerfSummary;
  getRenderBreakdown(): RenderBreakdown;
  resetPerf(keepHeap?: boolean): PerfSummary;
  getBootProfile(): BootProfile;
    getScenePrewarmState(): { state: 'idle' | 'scheduled' | 'done' | 'failed' | 'skipped'; durationMs: number | null };
  debugToast(title: string, message?: string, tone?: 'normal' | 'good' | 'warn', hold?: boolean): ToastDebugState;
  getToastState(): ToastDebugState;
  debugClearToasts(): ToastDebugState;
  getLivelinessDebug(): {
    region: string;
    weatherKind: string;
    worldTime: { day: number; minuteOfDay: number };
    npcs: Array<{ id: string; activity: string; greetTimer: number; greetCooldown: number; nearPlayer: boolean; weatherKind: string }>;
    wetland: { reedWind: boolean; sedgeCount: number; fireflies: number; firefliesVisible: boolean; ripplesVisible: number };
    frostveil: { active: boolean; windAngle: number; windGust: number; particleScale: number; activeDust: number; activeWind: number; weatherKind: string; weatherParticlesVisible: number };
    ambientChat: { count: number; last: string | null; nextIn: number };
  };
  getRendererMemory(): { geometries: number; textures: number; programs: number };
  getSceneResourceReport(): {
    renderer: { geometries: number; textures: number; programs: number };
    scene: {
      geometries: number;
      materials: number;
      textures: number;
      meshes: number;
      instancedMeshes: number;
      points: number;
      sprites: number;
      objects: number;
    };
    geometryTypes: Record<string, number>;
    materialNames: Record<string, number>;
    textureTypes: Record<string, number>;
    geometryIndex: Record<string, string>;
    materialIndex: Record<string, string>;
    textureIndex: Record<string, string>;
    frostveilRootAttached: boolean;
    frostveilRootChildren: number;
    frostveilScope: ReturnType<FrostveilSystem['getDebugState']>['scope'];
    assetPipeline: ReturnType<typeof getAssetPipelineStats>;
  };
  getLodStates(): {
    enemies: ReturnType<EnemySystem['getLodStates']>;
    npcs: ReturnType<ReturnType<typeof createNpcSystem>['getLodStates']>;
    nature: ReturnType<ReturnType<typeof createWorld>['nature']['getDebugState']>;
  };
  getAssetState(): AssetStateView;
  getAssetPipelineStats(): ReturnType<typeof getAssetPipelineStats>;
  setCharacterAssetMode(mode: 'auto' | 'procedural'): AssetStateView;
  setNpcAssetMode(mode: 'auto' | 'procedural'): AssetStateView;
  setEnemyAssetMode(mode: 'auto' | 'procedural'): AssetStateView;
  setQualityProfile(name: QualityProfileName): DebugSnapshot;
  getDeviceProfile(): DeviceProfile & { activeProfile: QualityProfileName; savedPreference: QualityProfileName | null };
  getJournalState(): {
    journal: SaveJournal;
    view: ReturnType<typeof getJournalView>;
    crossRegion: GameState['crossRegion'];
    crossView: CrossRegionView;
    activeTab: 'journal' | 'commissions';
    open: boolean;
    runtime: { biome: string; frostveilArrived: boolean; weatherSeen: string[] };
  };
  getTutorialState(): {
    tutorial: SaveTutorial;
    activeHint: TutorialHintId | null;
    hintVisible: boolean;
    context: TutorialContext;
  };
  getMainlineState(): {
    mainline: ReturnType<typeof cloneMainline>;
    view: ReturnType<typeof getMainlineView>;
    activeEnemyIds: MainlineEnemyId[];
  };
  debugAttack(heavy?: boolean): DebugSnapshot;
  debugMainlineTalk(npcId: NpcId): DebugSnapshot;
  /** QA fixture for focused boss/side E2E only; never used by full-run completion checks. */
  debugPrepareMainline(taskId: MainlineTaskId): DebugSnapshot;
  /** QA-only stress fixture: spawns all six mainline enemies at once for perf profiling. */
  debugMainlineStressSpawn(): DebugSnapshot;
  debugForceTutorial(id: string): DebugSnapshot;
  debugDismissTutorial(): DebugSnapshot;
  debugSetTutorialEnabled(enabled: boolean): DebugSnapshot;
  debugAcceptCrossRegion(id: string): DebugSnapshot;
  debugTurnInCrossRegion(id: string): DebugSnapshot;
  skipIntro(): DebugSnapshot;
  artisanAction(action: 'accept-side' | 'turnin-side' | 'accept-commission' | 'turnin-commission' | 'gift', itemId?: string): DebugSnapshot;
  saveNow(): Promise<DebugSnapshot>;
  clearSave(): Promise<DebugSnapshot>;
  /** Phase 16: voice / volume / combat presentation QA probes (read-only). */
  getVoiceState(): VoiceDebugState;
  getMusicState(): MusicDebugState;
  getVolumeSettings(): VolumeSettings;
  getCombatPresentationState(): CombatPresentationDebugState;
  skipBossCinematic(): DebugSnapshot;
  /** EW-01: camera-only tree crown obstacles (read-only QA probe). */
  getCameraObstacles(): { x: number; z: number; baseY: number; stepY: number; radii: number[] }[];
  /** EW-02: touch overlay state (read-only QA probe). */
  getTouchState(): TouchDebugState;
}

interface ToastDebugState {
  visible: number;
  queued: number;
  priorities: number[];
  titles: string[];
  /** EW-05: simultaneous toast cap (3 normally, 2 during combat). */
  limit: number;
  combat: boolean;
}

interface CombatPresentationDebugState {
  quality: QualityProfileName;
  hitStopRemaining: number;
  impulseActive: boolean;
  hitStopPeak: number;
  impulseFramesApplied: number;
  fx: CombatFxDebugState;
  bossCinematic: { enemyId: string; elapsed: number; duration: number } | null;
  bossCinematicPlayed: number;
  bossVoiceCue: { bossId: string; elapsed: number; battleDone: boolean; hintDone: boolean } | null;
  subtitleVisible: { visible: boolean; speaker: string; text: string };
  voiceSkipVisible: boolean;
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
  const bootProfiler = createBootProfiler();
  bootProfiler.mark('entry');
  let ui: ReturnType<typeof createUI> | null = null;
  try {
    ui = createUI();
    bootProfiler.mark('ui-init');
    boot(ui, bootProfiler);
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

function boot(ui: ReturnType<typeof createUI>, bootProfiler: BootProfiler): void {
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
  bootProfiler.mark('renderer-init');

  const world = createWorld((stage) => bootProfiler.mark(`world:${stage}`));
  bootProfiler.mark('world-create');
  // Phase 08-A: long-lived root scope; streamed Frostveil region leases through it.
  const rootResourceScope = new ResourceScope('everworld-root');
  const frostveilSystem = createFrostveilSystem({
    scene: world.scene,
    colliders: world.colliders,
    rootScope: rootResourceScope,
    baseUrl: import.meta.env.BASE_URL,
  });
  const environmentTexture = createDuskEnvironment(renderer);
  if (environmentTexture) {
    world.scene.environment = environmentTexture;
    world.scene.environmentIntensity = 0.42;
  }
  bootProfiler.mark('environment-pmrem');
  const cameraController = createThirdPersonCamera();
  // EW-01: tree crowns are invisible to gameplay colliders; the boom probe gets
  // its own camera-only obstacle list so the lens never parks inside a canopy.
  cameraController.setObstacles(world.cameraObstacles);
  const character = createCharacter();
  /** Phase 08-B: materials are prepared once so camera-proximity fading never recompiles at runtime. */
  const fadeMaterials = new Set<THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>();
  function preparePlayerFadeMaterials(): void {
    character.group.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const raw of list) {
        const mat = raw as THREE.MeshStandardMaterial;
        if (!mat || !('opacity' in mat) || fadeMaterials.has(mat)) continue;
        mat.transparent = true;
        mat.depthWrite = true;
        mat.opacity = 1;
        fadeMaterials.add(mat);
      }
    });
  }
  let playerCameraFade = 1;
  function applyPlayerCameraFade(dt: number, immediate = false): void {
    const target = cameraController.occlusionRatio < 0.72 ? 0.42 : 1;
    playerCameraFade = immediate
      ? target
      : target < playerCameraFade
        ? Math.min(target, playerCameraFade + (target - playerCameraFade) * (1 - Math.exp(-18 * dt)))
        : playerCameraFade + (target - playerCameraFade) * (1 - Math.exp(-6 * dt));
    if (Math.abs(playerCameraFade - 1) < 0.004 && target === 1) {
      playerCameraFade = 1;
      for (const mat of fadeMaterials) if (mat.opacity !== 1) mat.opacity = 1;
      return;
    }
    for (const mat of fadeMaterials) mat.opacity = 0.38 + 0.62 * playerCameraFade;
  }
  preparePlayerFadeMaterials();
  bootProfiler.mark('character-create');
  world.scene.add(character.group);
  const player = createPlayer(START_POSITION.x, START_POSITION.z, START_POSITION.yaw);
  character.group.position.copy(player.position);
  character.group.rotation.y = player.facingYaw;

  // Phase 05-B asset lifecycle: GLBs load asynchronously after the first
  // rendered frame so title/first-frame timings are not regressed; any
  // failure keeps the procedural traveler/reeds and fallback lanterns.
  let characterAssetStatus: 'idle' | 'loading' | 'loaded' | 'fallback' = 'idle';
  let characterAssetError: string | null = null;
  let characterAssetLoadMs = 0;
  let characterAssetHandle: TravelerSkinHandle | null = null;
  let characterAssetMode: 'auto' | 'procedural' = 'auto';
  let environmentAssetState: EnvironmentAssetState = {
    status: 'idle',
    reedStatus: 'idle',
    lanternStatus: 'idle',
    lanternCount: 0,
    lanternInstancedMeshes: 0,
    reedSource: world.nature.getDebugState().reedSource,
    reedTrianglesPerClump: world.nature.getDebugState().reedTrianglesPerClump,
    loadMs: 0,
    error: null,
  };
  let phase05AssetLoadStarted = false;
  let phase06PrefetchStarted = false;
  let npcAssetMode: 'auto' | 'procedural' = 'auto';
  let npcAssetStatus: 'idle' | 'loading' | 'loaded' | 'fallback' = 'idle';
  let npcAssetError: string | null = null;
  let npcAssetLoadMs = 0;
  let npcAssetHandle: KeeperSkinHandle | null = null;
  let artisanAssetStatus: 'idle' | 'loading' | 'loaded' | 'fallback' = 'idle';
  let artisanAssetError: string | null = null;
  let artisanAssetLoadMs = 0;
  let artisanAssetHandle: KeeperSkinHandle | null = null;
  let enemyAssetMode: 'auto' | 'procedural' = 'auto';
  let enemyAssetStatus: 'idle' | 'loading' | 'loaded' | 'fallback' = 'idle';
  let enemyAssetError: string | null = null;
  let enemyAssetLoadMs = 0;
  let enemyAssetSource: MireMarauderSource | null = null;

  /**
   * Phase 06-A: start network prefetch + GLTFLoader chunk download while the
   * first frame compiles shaders, so asset bytes overlap GPU work. Nothing is
   * attached before first paint; loadRiggedGltf still awaits the real bytes.
   */
  function startPhase06AssetPrefetch(): void {
    if (phase06PrefetchStarted) return;
    phase06PrefetchStarted = true;
    bootProfiler.mark('asset-prefetch-start');
    void preloadGltfLoader();
    const base = import.meta.env.BASE_URL;
    prefetchGltf(TRAVELER_ASSET_URL);
    prefetchGltf(KEEPER_ASSET_URL);
    prefetchGltf(ARTISAN_ASSET_URL);
    prefetchGltf(MIRE_MARAUDER_ASSET_URL);
    prefetchGltf(`${base}${STONE_LANTERN_MODEL_URL}`);
    prefetchGltf(`${base}${REED_CLUSTER_MODEL_URL}`);
  }

  async function loadCharacterAsset(): Promise<void> {
    if (characterAssetHandle || characterAssetStatus === 'loading') return;
    characterAssetStatus = 'loading';
    const startedAt = performance.now();
    try {
      const handle = await loadTravelerAsset();
      characterAssetHandle = handle;
      characterAssetLoadMs = Math.round((performance.now() - startedAt) * 10) / 10;
      characterAssetStatus = 'loaded';
      characterAssetError = null;
      if (characterAssetMode === 'auto') {
    character.attachSkin(handle);
    preparePlayerFadeMaterials();
  }
    } catch (error) {
      characterAssetStatus = 'fallback';
      characterAssetError = error instanceof Error ? error.message : String(error);
      console.warn('[Everworld] Traveler GLB skin unavailable — keeping procedural traveler:', characterAssetError);
    }
  }

  /**
   * Phase 06-B: load the keeper GRB after the traveler asset (key asset
   * first). Failure keeps all procedural NPCs and never blocks gameplay.
   */
  async function loadKeeperNpcAsset(): Promise<void> {
    if (npcAssetHandle || npcAssetStatus === 'loading') return;
    npcAssetStatus = 'loading';
    const startedAt = performance.now();
    try {
      const handle = await loadKeeperAsset();
      npcAssetHandle = handle;
      npcAssetLoadMs = Math.round((performance.now() - startedAt) * 10) / 10;
      npcAssetStatus = 'loaded';
      npcAssetError = null;
      if (npcAssetMode === 'auto') npcSystem.attachSkin('keeper', handle);
    } catch (error) {
      npcAssetStatus = 'fallback';
      npcAssetError = error instanceof Error ? error.message : String(error);
      console.warn('[Everworld] Keeper NPC GLB unavailable — keeping procedural NPC:', npcAssetError);
    }
  }

  /**
   * Phase 07-A: load 闻砚 artisan GLB through the same pipeline as 岑岚.
   * Failure keeps the procedural artisan and never blocks dialogue or quests.
   */
  async function loadArtisanNpcAsset(): Promise<void> {
    if (artisanAssetHandle || artisanAssetStatus === 'loading') return;
    artisanAssetStatus = 'loading';
    const startedAt = performance.now();
    try {
      const handle = await loadArtisanAsset();
      artisanAssetHandle = handle;
      artisanAssetLoadMs = Math.round((performance.now() - startedAt) * 10) / 10;
      artisanAssetStatus = 'loaded';
      artisanAssetError = null;
      if (npcAssetMode === 'auto') npcSystem.attachSkin('artisan', handle);
    } catch (error) {
      artisanAssetStatus = 'fallback';
      artisanAssetError = error instanceof Error ? error.message : String(error);
      console.warn('[Everworld] Artisan NPC GLB unavailable — keeping procedural NPC:', artisanAssetError);
    }
  }

  /**
   * Phase 06-C: load the mire-marauder GLB after traveler/keeper. Failure
   * keeps every procedural marauder and never blocks combat or saves.
   */
  async function loadMireMarauderAsset(): Promise<void> {
    if (enemyAssetSource || enemyAssetStatus === 'loading') return;
    enemyAssetStatus = 'loading';
    const startedAt = performance.now();
    try {
      const source = await loadMireMarauderSource();
      enemyAssetSource = source;
      enemyAssetLoadMs = Math.round((performance.now() - startedAt) * 10) / 10;
      enemyAssetStatus = 'loaded';
      enemyAssetError = null;
      enemySystem.attachMireMarauderSource(source, enemyAssetMode === 'auto');
    } catch (error) {
      enemyAssetStatus = 'fallback';
      enemyAssetError = error instanceof Error ? error.message : String(error);
      console.warn('[Everworld] Mire marauder GLB unavailable — keeping procedural enemies:', enemyAssetError);
    }
  }

  let lastRegionKey: string | null = null;
  let currentBiome: 'xinglan' | 'wetland' | 'frostveil' = 'xinglan';
  let activeWeatherKind = 'calm';
  let ambientChatTimer = 34;
  let ambientChatCount = 0;
  let ambientChatLast: string | null = null;
  let weatherExposureMult = 1;
  let weatherBloomMult = 1;
  // EW-06: Frostveil region trims layered on top of the weather multipliers.
  const FROSTVEIL_REGION_EXPOSURE_TRIM = 0.9;
  const FROSTVEIL_REGION_BLOOM_TRIM = 0.6;
  function startPhase05AssetLoad(): void {
    if (phase05AssetLoadStarted) return;
    phase05AssetLoadStarted = true;
    void loadCharacterAsset()
      .catch(() => {
        // loadCharacterAsset records fallback state internally.
      })
      .then(() => loadKeeperNpcAsset())
      .then(() => loadArtisanNpcAsset())
      .finally(() => loadMireMarauderAsset());
    void loadEnvironmentAssets({
      scene: world.scene,
      nature: world.nature,
      colliders: world.colliders,
      baseUrl: import.meta.env.BASE_URL,
    })
      .then((state) => {
        environmentAssetState = state;
        if (state.status === 'fallback') {
          console.warn('[Everworld] Environment GLB assets unavailable — using fallback:', state.error);
        }
      })
      .catch((error: unknown) => {
        environmentAssetState = {
          ...environmentAssetState,
          status: 'fallback',
          reedStatus: 'fallback',
          lanternStatus: 'fallback',
          error: error instanceof Error ? error.message : String(error),
        };
        console.warn('[Everworld] Environment asset load failed:', error);
      });
  }

  function collectAssetState(): AssetStateView {
    return {
      character: {
        status: characterAssetStatus,
        mode: character.getSkinMode(),
        preference: characterAssetMode,
        clips: characterAssetHandle?.clipNames ?? [],
        missingClips: characterAssetHandle?.missingClips ?? [],
        triangles: characterAssetHandle?.triangles ?? 0,
        meshes: characterAssetHandle?.meshes ?? 0,
        loadMs: characterAssetLoadMs,
        activeClip: characterAssetHandle?.activeClip ?? 'none',
        error: characterAssetError,
      },
      environment: {
        ...environmentAssetState,
        reedSource: world.nature.getDebugState().reedSource,
        reedTrianglesPerClump: world.nature.getDebugState().reedTrianglesPerClump,
      },
      npcs: {
        keeper: {
          status: npcAssetStatus,
          mode: npcSystem.getSkinStates().find((state) => state.id === 'keeper')?.mode ?? 'procedural',
          preference: npcAssetMode,
          clips: npcAssetHandle?.clipNames ?? [],
          missingClips: npcAssetHandle?.missingClips ?? [],
          triangles: npcAssetHandle?.triangles ?? 0,
          meshes: npcAssetHandle?.meshes ?? 0,
          loadMs: npcAssetLoadMs,
          activeClip: npcAssetHandle?.activeClip ?? 'none',
          error: npcAssetError,
        },
        artisan: {
          status: artisanAssetStatus,
          mode: npcSystem.getSkinStates().find((state) => state.id === 'artisan')?.mode ?? 'procedural',
          preference: npcAssetMode,
          clips: artisanAssetHandle?.clipNames ?? [],
          missingClips: artisanAssetHandle?.missingClips ?? [],
          triangles: artisanAssetHandle?.triangles ?? 0,
          meshes: artisanAssetHandle?.meshes ?? 0,
          loadMs: artisanAssetLoadMs,
          activeClip: artisanAssetHandle?.activeClip ?? 'none',
          error: artisanAssetError,
        },
      },
      enemies: {
        mireMarauder: (() => {
          const states = enemySystem.getAssetStates().filter((state) => state.kind === 'mire-marauder');
          const activeClips: Record<string, string> = {};
          const variants: Record<string, 'default' | 'elite' | 'alpha'> = {};
          for (const state of states) {
            activeClips[state.id] = state.activeClip;
            variants[state.id] = state.variant;
          }
          return {
            status: enemyAssetStatus,
            mode: states.some((state) => state.mode === 'glb') ? 'glb' as const : 'procedural' as const,
            preference: enemyAssetMode,
            clips: enemyAssetSource?.clipNames ?? [],
            missingClips: enemyAssetSource?.missingClips ?? [],
            triangles: enemyAssetSource?.triangles ?? 0,
            meshes: enemyAssetSource?.meshes ?? 0,
            loadMs: enemyAssetLoadMs,
            activeClips,
            variants,
            error: enemyAssetError,
          };
        })(),
      },
    };
  }

  const input = createInput(canvas);
  // EW-02: touch overlay (stick + action buttons + pause). Inert on mouse/keyboard
  // devices; on coarse-pointer devices the existing DOM overlays stay in charge
  // of title / intro / dialogue / inventory / pause.
  const touchControls = createTouchControls(input);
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

  // Phase 08-B: selectable quality tier; preference loads before the first frame
// and is stored separately from game saves. Runtime switching avoids shader
// recompilation: renderer.shadowMap stays enabled and only skips shadow-map
// updates (plus shadow intensity/extent, bloom pass, fog, vegetation counts).
  let qualityProfileName: QualityProfileName = 'high';
  // Phase 11-B: assess real browser/WebGL signals once at boot. Missing fields
  // (GPU model, memory, VRAM) stay null; the recommendation only auto-applies
  // when the player has no explicit saved quality preference.
  const deviceProfile: DeviceProfile = assessDeviceProfile(
    collectBrowserDeviceSignals(gl as WebGL2RenderingContext),
  );
  const baseFogDensity = (() => {
    const fog = world.scene.fog;
    return fog && 'density' in fog ? (fog as THREE.FogExp2).density : 0;
  })();
  let qualityFogScale = 1;
  let appliedPuzzleKey = '';
  function applyQualityProfile(name: QualityProfileName): void {
    qualityProfileName = name;
    const profile = getQualityProfile(name);
    qualityFogScale = profile.fogScale;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    pixelRatio = Math.min(profile.maxPixelRatio, dpr * profile.pixelRatioScale);
    renderer.setPixelRatio(pixelRatio);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(window.innerWidth, window.innerHeight);
    cameraController.camera.far = profile.cameraFar;
    cameraController.camera.updateProjectionMatrix();
    // Keep shadowMap.enabled true to avoid rebuilding every material program;
    // low skips the shadow pass and zeroes shadow intensity instead.
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = profile.shadows;
    if (profile.shadows) renderer.shadowMap.needsUpdate = true;
    const sun = world.sky.sun;
    sun.shadow.intensity = profile.shadows ? 1 : 0;
    sun.shadow.autoUpdate = profile.shadows;
    if (profile.shadows) sun.shadow.needsUpdate = true;
    const extent = profile.shadowExtent;
    sun.shadow.camera.left = -extent;
    sun.shadow.camera.right = extent;
    sun.shadow.camera.top = extent;
    sun.shadow.camera.bottom = -extent;
    sun.shadow.camera.updateProjectionMatrix();
    bloomPass.enabled = profile.bloom;
    if (baseFogDensity > 0 && world.scene.fog && 'density' in world.scene.fog) {
      (world.scene.fog as THREE.FogExp2).density = baseFogDensity * profile.fogScale;
    }
    world.nature.applyQualitySettings({
      vegetationScale: profile.vegetationScale,
      lodBias: profile.lodBias,
    });
    frostveilSystem.setParticleScale(profile.vegetationScale);
    ui.setQualitySelection(name);
  }
  const savedQualityPreference = readSavedQualityPreference();
  applyQualityProfile(
    shouldApplyRecommendedQuality() || savedQualityPreference === null
      ? deviceProfile.recommended
      : savedQualityPreference,
  );
  ui.setDeviceRecommendation({
    text: deviceProfile.recommendationText,
    recommended: deviceProfile.recommended,
    recommendedLabel: getQualityProfile(deviceProfile.recommended).label,
  });

  // ===== Phase 16: combat presentation, camera impulse, character voice =====
  const combatFx = createCombatFx(world.scene, { getQuality: () => qualityProfileName });
  const cameraImpulse = createCameraImpulse();
  let hitStopRemaining = 0;
  // QA counters (read by getCombatPresentationState; never used by gameplay logic).
  let hitStopPeak = 0;
  let impulseFramesApplied = 0;

  interface BossCinematicRuntime {
    spec: BossDefeatCinematicSpec;
    enemyId: string;
    state: BossCinematicState;
    bossPos: { x: number; y: number; z: number };
    startYaw: number;
    startPos: { x: number; y: number; z: number };
  }
  let bossCinematic: BossCinematicRuntime | null = null;
  let bossCinematicPlayed = 0;

  interface BossVoiceRuntime {
    bossId: string;
    elapsed: number;
    battleDone: boolean;
    hintDone: boolean;
  }
  let bossVoiceCue: BossVoiceRuntime | null = null;

  let volumeSettings: VolumeSettings = loadVolumeSettings();

  // v1.10.0: looping BGM (ACE-Step offline-composed static MP3s). Shares the master/music
  // bus with the procedural ambient bed; ducks under voice lines.
  const music = new MusicDirector({
    getGain: () => (audio.isEnabled() ? effectiveGain(volumeSettings, 'music') : 0),
  });

  const voice = new VoiceManager({
    getGain: () => (audio.isEnabled() ? effectiveGain(volumeSettings, 'voice') : 0),
    onStatus: (status: VoiceStatus) => {
      ui.updateVoiceStatus(status);
      music.setDucked(status.state === 'playing');
    },
  });

  /** v1.10.0: pick the looping BGM track for the current mode / region / boss state. */
  function syncMusicTarget(): void {
    let track: string | null = null;
    const endingOpen = overlays.isOpen('ending');
    if (mode === 'complete' || endingOpen) {
      track = 'ending';
    } else if (mode === 'title' || mode === 'intro' || mode === 'loading') {
      track = 'title';
    } else if (mode === 'playing' || mode === 'paused') {
      const bossEngaged = enemySystem
        .getEnemies()
        .some((enemy) => enemy.alive && enemy.role === 'boss' && enemy.group === 'mainline' && enemy.aggro);
      track = bossEngaged ? 'boss' : currentBiome;
    }
    music.setTrack(track);
  }

  function applyVolumeSettings(persist = true): void {
    audio.setBusVolume(volumeSettings);
    voice.applyGain();
    music.sync();
    ui.setVolumeSettings(volumeSettings);
    if (persist) volumeSettings = saveVolumeSettings(volumeSettings);
  }

  function changeVolumeBus(bus: 'master' | 'music' | 'sfx' | 'voice', value: number): void {
    const clean = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
    volumeSettings = { ...volumeSettings, [bus]: clean };
    applyVolumeSettings(true);
  }

  applyVolumeSettings(false);
  void voice.loadManifest();
  void music.loadManifest();
  ui.setVolumeSettings(volumeSettings);

  const DIALOGUE_VOICE_SPEAKERS = new Set<string>(['keeper', 'artisan', 'ranger']);

  /** Phase 16-C: play the current dialogue line's voice (if any); always stops the previous one first. */
  function syncDialogueVoice(): void {
    voice.stop();
    if (overlays.top()?.kind !== 'dialogue' || !dialogueNpcId) return;
    if (!DIALOGUE_VOICE_SPEAKERS.has(dialogueNpcId)) return;
    const view = buildDialogueView();
    if (!view) return;
    voice.playForText(dialogueNpcId, view.text);
  }

  function playBossVoice(bossId: string, kind: BossVoiceKind): void {
    const lines = BOSS_VOICE_LINES[bossId];
    const text = lines?.[kind];
    if (!text) return;
    const speaker = BOSS_SPEAKER_NAMES[bossId] ?? bossId;
    ui.showSubtitle(speaker, text, Math.min(6800, Math.max(2200, 1200 + text.length * 110)));
    voice.playKey(voiceKey(bossId, text));
  }

  function startBossVoiceCue(bossId: string): void {
    bossVoiceCue = { bossId, elapsed: 0, battleDone: false, hintDone: false };
    playBossVoice(bossId, 'boss-intro');
  }

  function updateBossVoiceCue(dt: number): void {
    if (!bossVoiceCue) return;
    bossVoiceCue.elapsed += dt;
    if (!bossVoiceCue.battleDone && bossVoiceCue.elapsed >= 3.4) {
      bossVoiceCue.battleDone = true;
      playBossVoice(bossVoiceCue.bossId, 'boss-battle');
    }
    if (!bossVoiceCue.hintDone && bossVoiceCue.elapsed >= BOSS_HINT_DELAY_SECONDS + 3.4) {
      bossVoiceCue.hintDone = true;
      playBossVoice(bossVoiceCue.bossId, 'boss-hint');
    }
  }

  function beginBossDefeatCinematic(enemy: EnemySnapshot): void {
    if (qaMainlineStress) return;
    const spec = bossDefeatCinematicSpec(enemy.id);
    if (!spec) return;
    const cam = cameraController.camera;
    // Phase 16-B audit fix: a boss-defeat shot freezes the simulation for its whole length.
    // Without this, the killing swing would stay frozen mid-recovery and the player would
    // resume slow-mo/hurt/combo state after the shot (blocking E interactions for ~0.3-1 s).
    const duration = fxScaleForQuality(qualityProfileName).bossCinematicSeconds;
    playerCombat.cancelAction();
    hitStopRemaining = 0;
    bossCinematic = {
      spec,
      enemyId: enemy.id,
      state: { bossId: enemy.id, elapsed: 0, duration },
      bossPos: { x: enemy.x, y: enemy.y, z: enemy.z },
      startYaw: cameraController.yaw,
      startPos: { x: cam.position.x, y: cam.position.y, z: cam.position.z },
    };
    bossCinematicPlayed += 1;
    bossVoiceCue = null;
    input.clearTransient();
    input.releasePointerLock();
    ui.setCinematicSkip(true, spec.skipHint);
    playBossVoice(enemy.id, 'boss-death');
    combatFx.playBossPhasePulse({ x: enemy.x, y: enemy.y, z: enemy.z }, spec.theme);
    cameraImpulse.add(cameraKickSpec('boss-death', qualityProfileName), 1);
  }

  function endBossDefeatCinematic(): void {
    if (!bossCinematic) return;
    bossCinematic = null;
    ui.setCinematicSkip(false);
    restoreCameraFov(cameraController.camera, 56);
    cameraController.snap();
    // Phase 16-B audit fix: drop any swing/dodge request buffered while the shot was
    // playing (e.g. a player mashing attack as the boss fell) so control returns clean.
    playerCombat.cancelAction();
    hitStopRemaining = 0;
    input.setEnabled(true);
    input.clearTransient();
  }

  function updateBossCinematic(dt: number): boolean {
    const runtime = bossCinematic;
    if (!runtime) return false;
    const cam = cameraController.camera;
    // Skip request: interact (E), jump (Space), pause (Esc) or attack keys.
    const skipKeys = Boolean(input.consumeInteract());
    const skipRaw =
      skipKeys ||
      input.consumeJump() ||
      input.consumePause() ||
      input.consumeLightAttack() ||
      input.consumeHeavyAttack();
    input.clearTransient();
    const step = stepBossCinematic(runtime.state, dt, { skipRequested: skipRaw });
    runtime.state.elapsed = step.elapsed;
    if (step.finished) {
      endBossDefeatCinematic();
      return false;
    }
    const pose = computeBossCinematicCamera(
      step.progress,
      { x: player.position.x, y: player.position.y, z: player.position.z },
      runtime.bossPos,
      runtime.startYaw,
      runtime.startPos,
    );
    applyBossCinematicPose(cam, pose);
    return true;
  }

  function resetCombatPresentation(): void {
    hitStopRemaining = 0;
    cameraImpulse.reset();
    combatFx.reset();
    bossVoiceCue = null;
    if (bossCinematic) {
      bossCinematic = null;
      ui.setCinematicSkip(false);
      restoreCameraFov(cameraController.camera, 56);
    }
  }

  // Ambient chat lines: toast text plus the voice-script speaker/text without the "名字：" prefix.
  const AMBIENT_CHAT_LINES: ReadonlyArray<{ toast: string; speaker: 'keeper' | 'artisan'; text: string }> = [
    { toast: '岑岚：炉上的水开了，歇一会儿再走。', speaker: 'keeper', text: '炉上的水开了，歇一会儿再走。' },
    { toast: '闻砚：这卷皮子还得再晾半个时辰。', speaker: 'artisan', text: '这卷皮子还得再晾半个时辰。' },
    { toast: '岑岚：北边的风今天有点硬，出驿记得添衣。', speaker: 'keeper', text: '北边的风今天有点硬，出驿记得添衣。' },
    { toast: '闻砚：灯油放东架了，缺了就来取。', speaker: 'artisan', text: '灯油放东架了，缺了就来取。' },
  ];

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
  let lastWorldPhase = getTimePhase(gameStore.getState().worldTime.minuteOfDay);
  const dayNightSample: DayNightSample = createDayNightSample();
  let dayNightSampleTimer = 0;

  function refreshDayNightEnvironment(): void {
    const state = gameStore.getState();
    const clock = state.worldTime;
    // Phase 14-D: after the formal ending the sky settles into dawn permanently.
    const sampleMinute = state.mainline.endingSeen ? ENDING_DAWN_MINUTE : clock.minuteOfDay;
    // The interpolated palette is continuous; sampling at ~7 Hz is visually
    // indistinguishable from per-frame sampling while avoiding per-frame work.
    sampleDayNight(sampleMinute, dayNightSample);
    // Phase 10-B: Frostveil weather exposure/bloom multipliers keep cold-wind
    // from washing out and salt-dust from flattening contrast.
    renderer.toneMappingExposure = dayNightSample.exposure * weatherExposureMult;
    bloomPass.strength = dayNightSample.bloomStrength * weatherBloomMult;
    audio.setNightAmbience(dayNightSample.lampFactor);
  }
  refreshDayNightEnvironment();

  // Phase 03-B life-simulation state. All persistent slices live in gameStore;
  // these locals only hold transient UI selection and timed channels.
  let selectedSlotIndex: number | null = null;
  let inventoryOpen = false;
  const overlays = createOverlayStack();
  let questLogOpen = false;
  let dialogueOpen = false;
  let dialogueNpcId: NpcId | null = null;
  let dialogueTree: DialogueTree | null = null;
  let dialogueState: DialogueState | null = null;
  let inventoryFeedback: LifeFeedback | null = null;
  let stationOpenId: string | null = null;
  let stationFeedback: LifeFeedback | null = null;
  let stationUiTimer = 0;
  let stationTab: 'craft' | 'enhance' = 'craft';
  let craftingState: CraftingState | null = null;
  let enhancingState: EnhancingState | null = null;
  let gatherState: GatherChannelState | null = null;
  let restState: RestChannelState | null = null;
  // Phase 15-A: last grounded, healthy, overlay-free pose. Used as the save
  // anchor whenever the live player/camera pose is not trustworthy (dead or
  // respawning, mid-air, out of bounds, or non-finite camera values).
  const saveAnchor = {
    x: START_POSITION.x,
    y: walkableHeightAt(START_POSITION.x, START_POSITION.z),
    z: START_POSITION.z,
    yaw: START_POSITION.yaw,
    cameraYaw: 0,
    cameraPitch: 0.24,
  };
  const CATEGORY_LABELS: Record<ItemCategory, string> = {
    material: '材料 · MATERIAL',
    consumable: '消耗品 · CONSUMABLE',
    equipment: '装备 · EQUIPMENT',
  };
  const gameEcs = new EcsWorld();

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
    syncMusicTarget();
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
        combatFx.playDodgeFx({ x: player.position.x, y: player.position.y + 1.0, z: player.position.z });
        cameraImpulse.add(cameraKickSpec('dodge', qualityProfileName), 1);
      },
      onStaminaDenied: () => {
        handleStaminaDenied();
      },
      onHurt: (amount) => {
        audio.playPlayerHurt();
        showDamageAt(player.position.x, player.position.y + 2.0, player.position.z, `-${amount}`, 'hurt');
        combatFx.playPlayerHurtFx({ x: player.position.x, y: player.position.y + 1.1, z: player.position.z });
        cameraImpulse.add(cameraKickSpec('player-hurt', qualityProfileName), 1);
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

  const wetlandChests = createWetlandChests(
    world.scene,
    world.colliders,
    gameStore.getState().wetland.openedChests,
  );
  const wetlandLamp = createWetlandLampGlow(world.scene);
  const wetlandEventMarker = createWetlandEventMarker(world.scene, terrainHeightAt);
  let wetlandEventDayShown = -1;
  const syncWetlandEventMarker = (): void => {
    const st = gameStore.getState();
    const day = st.worldTime.day;
    if (day !== wetlandEventDayShown) {
      wetlandEventDayShown = day;
      wetlandEventMarker.setEvent(wetlandEventForDay(day));
    }
    wetlandEventMarker.update(worldTime, st.wetland.visited);
  };
  const announcedMainlineEncounters = new Set<string>();
  const enemySystem: EnemySystem = createEnemySystem(
    world.colliders,
    {
      onAlert: (enemy) => {
        audio.playEnemyAlert();
        hudTimer = 1;
        if (
          enemy.group === 'mainline' &&
          enemy.role === 'boss' &&
          !qaMainlineStress &&
          !announcedMainlineEncounters.has(enemy.id)
        ) {
          announcedMainlineEncounters.add(enemy.id);
          const copy = getMainlineEncounterBanner(enemy.id, 'intro');
          if (copy) ui.showBossBanner(copy);
          startBossVoiceCue(enemy.id);
        }
      },
      onDefeated: (enemy) => {
        handleEnemyDefeated(enemy);
      },
      onCampCleared: (group) => {
        handleCampCleared(group);
      },
      onProjectileImpact: (_hit, dodged) => {
        if (dodged) showPlayerStatusText('闪避', 'dodge');
      },
      onBossPhase: (enemy) => {
        audio.playBossPhase();
        const copy = getMainlineEncounterBanner(enemy.id, 'phase2');
        if (copy) {
          ui.showBossBanner(copy);
        } else {
          ui.toast(`${enemy.name} · 第二阶段`, '它的出手方式变了——留意新的地面预警与齐射节奏。', 'warn');
        }
        // Phase 16-B/C: boss phase shockwave FX + camera kick + phase voice.
        const phaseTheme = themeForEnemy(enemy.kind, 'boss');
        combatFx.playBossPhasePulse({ x: enemy.x, y: enemy.y, z: enemy.z }, phaseTheme);
        cameraImpulse.add(cameraKickSpec('boss-phase', qualityProfileName), 1);
        if (BOSS_VOICE_LINES[enemy.id]) playBossVoice(enemy.id, 'boss-phase2');
        hudTimer = 1;
        void persistGame('Boss 阶段转换', true);
      },
    },
    gameStore.getState().combat.defeatedEnemies,
    gameEcs,
  );
  world.scene.add(enemySystem.group);
  bootProfiler.mark('enemies-create');
  const resourceSystem: ResourceNodeSystem = createResourceNodeSystem(world.scene, world.colliders, gameEcs);
  const lifeStations = createLifeStations(world.scene, world.colliders, gameEcs);
  const npcSystem: NpcSystem = createNpcSystem(world.scene, world.colliders, gameEcs);
  npcSystem.snapToSchedule(gameStore.getState().worldTime.minuteOfDay);
  bootProfiler.mark('npcs-create');
  bootProfiler.mark('systems-init');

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
    let objective = getObjective(progress);
    let showBeaconPips = true;
    const state = gameStore.getState();
    const inFrostveil = isInsideFrostveil(player.position.x, player.position.z, 2) || player.position.z < -64;
    let regionName = '星岚驿';
    let regionSub = 'XINGLAN CROSSING';
    if (!inFrostveil) {
      const px = player.position.x;
      const pz = player.position.z;
      const inWetlandRect =
        px >= WETLAND_BOUNDS.minX && px <= WETLAND_BOUNDS.maxX &&
        pz >= WETLAND_BOUNDS.minZ && pz <= WETLAND_BOUNDS.maxZ;
      const inWetlandCorridor =
        px >= WETLAND_BOUNDS.corridorMinX && px <= WETLAND_BOUNDS.corridorMaxX &&
        pz >= WETLAND_BOUNDS.corridorMinZ && pz <= WETLAND_BOUNDS.corridorMaxZ;
      if (inWetlandRect || inWetlandCorridor) {
        regionName = '沉星渡湿地';
        regionSub = 'SINKFALL WETLAND';
      }
    }
    if (inFrostveil) {
      regionName = '霜垣盐原';
      regionSub = 'FROSTVEIL SALTLANDS';
      showBeaconPips = false;
      const fv = state.frostveil;
      if (fv.rewardClaimed) {
        objective = { title: '霜垣盐原 · 星晷已校准', detail: '盐镜与听风脊的刻度已齐，旧观星台的星环亮起冷光。', progressText: '探索完成', complete: true };
      } else if (!fv.gateClue) {
        objective = { title: '霜垣盐原 · 北门盐碑', detail: '察看星岚北门外的盐蚀路碑，辨明北行路线。', progressText: '线索 0 / 3', complete: false };
      } else if (!fv.basinClue) {
        objective = { title: '盐镜盆地 · 辨认刻痕', detail: '沿盐镜边缘寻找旧观测刻度，留意可采集的霜盐晶。', progressText: '线索 1 / 3', complete: false };
      } else if (!fv.ridgeClue) {
        objective = { title: '听风脊 · 聆听风石', detail: '登上东侧山脊，找到风蚀测风石与远眺点。', progressText: '线索 2 / 3', complete: false };
      } else {
        objective = { title: '旧观星台 · 校准星晷', detail: '三处线索已齐，前往西北高台校准旧观星台星晷。', progressText: '线索 3 / 3', complete: false };
      }
      // Phase 09-C: surface deterministic weather + side-content progress in the HUD.
      const weatherLabel = frostveilWeatherAt(state.worldTime.day, state.worldTime.minuteOfDay).label;
      objective = {
        ...objective,
        detail: `${objective.detail} 天气：${weatherLabel}。支线：${frostveilSideContentSummary(fv)}`,
      };
    }
    // Phase 13: once the mainline is accepted from 岑岚 it takes over HUD guidance;
// untouched legacy saves / pre-mainline flow keep their exact old objectives.
    if (state.mainline.started) {
      showBeaconPips = false;
      const mv = getMainlineView(state.mainline);
      const mainGuide = getMainlineGuidanceNow(state);
      objective = {
        title: mv.endingSeen ? '长夜有灯 · 主线完成' : `${mv.actLabel} · ${mv.name}`,
        detail: mv.endingSeen ? mv.detail : `${mv.objective}。${mv.detail}${mainGuide ? ` ${mainGuide.text}。` : ''}`,
        progressText: mv.progressText,
        complete: mv.endingSeen,
      };
    } else {
      const waiting = getMainlineView(state.mainline);
      if (waiting.taskId === 'main-04') {
        showBeaconPips = false;
        objective = {
          title: '主线 · 长夜将至',
          detail: '三件旧委托已了结。回星岚驿找岑岚，问一问长夜与星火的异样。',
          progressText: '星岚驿 · 岑岚',
          complete: false,
        };
      }
    }
    const tracker = getQuestTracker(state.quests, state.inventory);
    const guidance = tracker ? getFirstHourGuidance(state) : null;
    const mainlineWaiting = !state.mainline.started && getMainlineView(state.mainline).taskId === 'main-04';
    // Phase 15-A: one opening objective. At a fresh start the legacy beacon card
    // and the quest tracker showed two conflicting first goals ("唤醒星辉信标"
    // vs "与岑岚交谈"). While no beacon progress exists the tracker + guidance is
    // the single source; as soon as the player starts the beacon route (any
    // beacon activated or the gate completed) the legacy beacon objective and
    // its pips return, keeping the Phase 03 beacon flow intact.
    const noBeaconProgress = progress.activatedBeacons.length === 0 && !progress.gateCompleted;
    if (!state.mainline.started && !inFrostveil && !mainlineWaiting && tracker && guidance && noBeaconProgress) {
      showBeaconPips = false;
      objective = {
        title: tracker.title,
        detail: `${tracker.step}。${guidance.text}。`,
        progressText: tracker.progress ?? (tracker.status === 'available' ? '可接取' : ''),
        complete: false,
      };
    }
    const usedSlots = countUsedSlots(state.inventory);
    const lanternRemainingMs = Math.max(0, state.life.lanternOilUntil - Date.now());
    const clock = formatWorldClock(state.worldTime);
    const logEntries = getQuestLogEntries(state.quests, state.inventory);
    return {
      regionName,
      regionSub,
      objectiveTitle: objective.title,
      objectiveDetail: objective.detail,
      showBeaconPips,
      activatedBeacons: new Set(progress.activatedBeacons),
      gateCompleted: progress.gateCompleted,
      stamina: player.stamina,
      exhausted: player.exhausted,
      hp: playerCombat.hp,
      maxHp: playerCombat.maxHp,
      distance: stats.distanceTraveled,
      wading: player.wading,
      inventoryUsed: usedSlots,
      inventoryCapacity: state.inventory.capacity,
      lanternRemainingMs,
      worldClockLabel: state.mainline.endingSeen ? '天明 · 长夜有灯' : clock.label,
      worldPhase: state.mainline.endingSeen ? 'dawn' : getTimePhase(state.worldTime.minuteOfDay),
      questTracker: tracker
        ? {
            questId: tracker.questId,
            title: tracker.title,
            step: tracker.step,
            statusLabel:
              tracker.status === 'active' ? '进行中' : tracker.status === 'available' ? '可接取' : '已完成',
            progressText: tracker.progress ?? '',
            guidanceText: guidance?.text ?? '',
          }
        : null,
      questLogCount: logEntries.filter((entry) => entry.status === 'active' || entry.statusLabel === '可接取').length,
      proficiency: getProficiencyViews(state.proficiency).map((view) => ({
        track: view.track,
        shortName: view.shortName,
        level: view.level,
        progress: view.levelProgress,
        levelLabel: view.maxLevel ? `Lv.${view.level} 已满级` : `Lv.${view.level}（${view.xpIntoLevel}/${view.xpForNextLevel}）`,
        detail: `${view.name} Lv.${view.level} · ${view.maxLevel ? '已满级' : `${view.xpIntoLevel}/${view.xpForNextLevel}`} · ${describeProficiencyBonuses(view.track, view.level)}`,
      })),
    };
  }

  /** Single centralized world-clock advance; runs once per rendered frame. */
  function advanceWorldClockTick(dt: number): void {
    const state = gameStore.getState();
    const next = advanceWorldTime(state.worldTime, dt);
    if (next === state.worldTime) return;
    const nextPhase = getTimePhase(next.minuteOfDay);
    const phaseChanged = nextPhase !== lastWorldPhase;
    commitState('world-time', (current) => ({ ...current, worldTime: next }));
    if (phaseChanged) {
      lastWorldPhase = nextPhase;
      hudTimer = 1;
    }
  }

  function updateHUDNow(): void {
    ui.updateHUD(getHudData());
    updateEnemyBarNow();
    updateObjectiveCompass();
    updateNpcNameplatesNow();
  }

  // ======================= Phase 03-B: inventory, crafting & life loop =======================

  function getDerivedAttributes() {
    const state = gameStore.getState();
    return deriveAttributes(PLAYER_BASE_ATTRIBUTES, [
      ...getEquipmentModifiers(state.inventory.equipment, state.equipmentUpgrades),
      ...getProficiencyModifiers(state.proficiency),
    ]);
  }

  function getLanternBoost(): number {
    return gameStore.getState().life.lanternOilUntil > Date.now() ? 1 : 0;
  }

  function syncEquipmentStats(healDelta: boolean): void {
    const attrs = getDerivedAttributes();
    const previousMax = playerCombat.maxHp;
    playerCombat.setMaxHp(attrs.maxHp, healDelta);
    // Phase 03-D: stamina ceiling is part of the same derived attribute chain
    // (exploration proficiency + steadfast charm affix), so keep the controller in sync.
    const previousMaxStamina = player.maxStamina;
    if (Math.abs(previousMaxStamina - attrs.maxStamina) > 0.001) {
      player.setMaxStamina(attrs.maxStamina, healDelta);
    }
    if (previousMax !== playerCombat.maxHp) {
      commitState('equipment-max-hp', (state) => ({
        ...state,
        combat: {
          ...state.combat,
          maxHp: playerCombat.maxHp,
          playerHp: Math.max(0, Math.round(playerCombat.hp)),
        },
      }));
    }
    if (mode === 'playing') {
      hudTimer = 1;
      updateHUDNow();
    }
  }

  function buildInventoryView(): InventoryView {
    const state = gameStore.getState();
    const inventory = state.inventory;
    const attrs = getDerivedAttributes();
    const slots: InventorySlotView[] = inventory.slots.map((slot, index) => {
      if (!slot) {
        return {
          index,
          itemId: null,
          name: '',
          description: '',
          icon: '',
          categoryLabel: '',
          count: 0,
          stackLimit: 0,
          selected: false,
          usable: false,
          equippable: false,
          statsLabel: '',
          affixesLabel: '',
          equipped: false,
          equipSlotLabel: '',
          comparisonText: '',
          upgradeLabel: '',
        };
      }
      const def = getItemDefinition(slot.itemId);
      const equipSlot = def?.equippable ? def.equipSlot ?? null : null;
      const equipped = Boolean(equipSlot && inventory.equipment[equipSlot] === slot.itemId);
      const affixText = def
        ? getItemAffixes(def)
            .map((affix) => `${affix.name}（${STAT_LABELS[affix.stat].name} ${formatModifierValue(affix.stat, affix.value)}）`)
            .join(' · ')
        : '';
      const comparison = equipSlot ? describeEquipmentComparison(slot.itemId, inventory.equipment[equipSlot]) : null;
      const upgradeLevel = state.equipmentUpgrades ? getEquipmentUpgradeLevel(state.equipmentUpgrades, slot.itemId) : 0;
      return {
        index,
        itemId: slot.itemId,
        name: def?.name ?? slot.itemId,
        description: def?.description ?? '',
        icon: def?.icon ?? '',
        categoryLabel: def ? CATEGORY_LABELS[def.category] : '',
        count: slot.count,
        stackLimit: def?.stackLimit ?? 0,
        selected: selectedSlotIndex === index,
        usable: def?.usable === true,
        equippable: def?.equippable === true,
        statsLabel: def ? (def.equippable ? describeEquipmentStats(slot.itemId, upgradeLevel) : def.statsLabel ?? '') : '',
        affixesLabel: affixText,
        equipped,
        equipSlotLabel: equipSlot ? (equipSlot === 'weapon' ? '武器栏' : '护符栏') : '',
        comparisonText: comparison && !equipped ? comparison.text : '',
        upgradeLabel: def?.equippable && upgradeLevel > 0 ? `强化 +${upgradeLevel}` : '',
      };
    });
    const selected = selectedSlotIndex !== null ? slots[selectedSlotIndex] ?? null : null;
    const equipment: InventoryView['equipment'] = { weapon: null, charm: null };
    for (const slot of ['weapon', 'charm'] as const) {
      const equippedId = inventory.equipment[slot];
      if (!equippedId) continue;
      const def = getItemDefinition(equippedId);
      if (!def) continue;
      const upgradeLevel = getEquipmentUpgradeLevel(state.equipmentUpgrades, equippedId);
      equipment[slot] = {
        itemId: equippedId,
        name: def.name,
        description: def.description,
        statsLabel: describeEquipmentStats(equippedId, upgradeLevel),
        affixesLabel: getItemAffixes(def)
          .map((affix) => `${affix.name}（${STAT_LABELS[affix.stat].name} ${formatModifierValue(affix.stat, affix.value)}）`)
          .join(' · '),
        icon: def.icon,
        upgradeLabel: upgradeLevel > 0 ? `强化 +${upgradeLevel}` : '',
      };
    }
    return {
      capacity: inventory.capacity,
      usedSlots: countUsedSlots(inventory),
      slots,
      equipment,
      selectedIndex: selectedSlotIndex,
      selected,
      stats: {
        hp: playerCombat.hp,
        maxHp: playerCombat.maxHp,
        attack: attrs.attack,
        defense: attrs.defense,
        critChance: attrs.critChance,
        maxStamina: attrs.maxStamina,
      },
      feedback: inventoryFeedback ? { ...inventoryFeedback } : null,
    };
  }

  function refreshInventoryUI(show = false): void {
    const view = buildInventoryView();
    if (show || inventoryOpen) {
      if (!ui.isInventoryOpen()) ui.showInventory(view);
      else ui.updateInventory(view);
    }
  }

  function setInventoryFeedback(text: string, tone: LifeFeedbackTone): void {
    inventoryFeedback = { text, tone };
  }

  function describeCraftFailure(inventory: ReturnType<typeof cloneInventory>, recipe: RecipeDefinition): LifeFeedback {
    const check = checkCraft(inventory, recipe);
    if (check.reason === 'missing-materials') {
      const parts = (check.missing ?? []).map((entry) => {
        const def = getItemDefinition(entry.itemId);
        return `${def?.name ?? entry.itemId} 还差 ${entry.need - entry.have}`;
      });
      return { text: `材料不足：${parts.join('、')}。`, tone: 'warn' };
    }
    if (check.reason === 'inventory-full') {
      return { text: '行囊已满，成品没有空位可放；材料未扣除。', tone: 'warn' };
    }
    if (check.reason === 'already-owned') {
      return {
        text: `「${getItemDefinition(recipe.output.itemId)?.name ?? recipe.output.itemId}」全局唯一，已持有时无法再次制作；材料未扣除。`,
        tone: 'warn',
      };
    }
    return { text: '当前无法制作这件物品。', tone: 'warn' };
  }

  function buildCraftRequirementText(
    inventory: ReturnType<typeof cloneInventory>,
    recipe: RecipeDefinition,
    unlocked: boolean,
    check: ReturnType<typeof checkCraft>,
  ): string {
    if (!unlocked) {
      return `生活熟练度 Lv.${recipe.unlock?.level ?? 10} 解锁（当前 Lv.${trackLevel(gameStore.getState().proficiency, 'life')}）`;
    }
    if (!check.ok) {
      if (check.reason === 'missing-materials') {
        return describeCraftFailure(inventory, recipe).text;
      }
      if (check.reason === 'inventory-full') {
        return '行囊已满，无法放入成品';
      }
      if (check.reason === 'already-owned') {
        return `「${getItemDefinition(recipe.output.itemId)?.name ?? recipe.output.itemId}」全局唯一，已持有时无法再次制作`;
      }
      return '需要工作台';
    }
    return '';
  }

  function buildEnhancementViews(): EnhancementView[] {
    const state = gameStore.getState();
    const inventory = state.inventory;
    const upgrades = state.equipmentUpgrades;
    const ownedIds: string[] = [];
    for (const slot of EQUIPMENT_SLOTS) {
      const equippedId = inventory.equipment[slot];
      if (equippedId && !ownedIds.includes(equippedId)) ownedIds.push(equippedId);
    }
    for (const stack of inventory.slots) {
      if (!stack) continue;
      const def = getItemDefinition(stack.itemId);
      if (def?.equippable && !ownedIds.includes(stack.itemId)) ownedIds.push(stack.itemId);
    }
    return ownedIds.map((itemId) => {
      const def = getItemDefinition(itemId);
      const currentLevel = getEquipmentUpgradeLevel(upgrades, itemId);
      const rule = getEquipmentUpgradeRule(currentLevel);
      const check = checkEnhanceEquipment(inventory, upgrades, itemId);
      const ingredients = (rule?.ingredients ?? []).map((ingredient) => {
        const ingDef = getItemDefinition(ingredient.itemId);
        const have = countItem(inventory, ingredient.itemId);
        return {
          itemId: ingredient.itemId,
          name: ingDef?.name ?? ingredient.itemId,
          icon: ingDef?.icon ?? 'ore',
          have,
          need: ingredient.count,
          ok: have >= ingredient.count,
        };
      });
      const enhancing = enhancingState?.itemId === itemId;
      let requirementText = '';
      if (check.reason === 'missing-materials') {
        const parts = check.missing.map((entry) => {
          const ingDef = getItemDefinition(entry.itemId);
          return `${ingDef?.name ?? entry.itemId} 还差 ${entry.need - entry.have}`;
        });
        requirementText = `材料不足：${parts.join('、')}。`;
      } else if (check.reason === 'max-upgrade') {
        requirementText = '已达强化上限 +3。';
      } else if (check.reason === 'not-owned') {
        requirementText = '需要先拥有这件装备。';
      }
      return {
        itemId,
        name: def?.name ?? itemId,
        icon: def?.icon ?? 'charm',
        slotLabel: def?.equipSlot === 'weapon' ? '武器' : '护符',
        currentLevel,
        nextLevel: rule?.level ?? currentLevel,
        maxLevel: rule === null,
        equipped: EQUIPMENT_SLOTS.some((slot) => inventory.equipment[slot] === itemId),
        currentStatsLabel: describeEquipmentStats(itemId, currentLevel),
        nextStatsLabel: describeEquipmentStats(itemId, rule?.level ?? currentLevel),
        durationMs: rule?.durationMs ?? 0,
        ingredients,
        canEnhance: check.ok && !enhancingState,
        requirementText,
        enhancing,
        progress: enhancing && enhancingState
          ? Math.min(1, enhancingState.elapsed / Math.max(0.01, enhancingState.duration))
          : 0,
      };
    });
  }

  function buildStationView(): StationView {
    const state = gameStore.getState();
    const inventory = state.inventory;
    const stationDef = stationOpenId ? getStationDefinition(stationOpenId) : undefined;
    const lifeLevel = trackLevel(state.proficiency, 'life');
    const recipes: RecipeView[] = RECIPE_DEFINITIONS.map((recipe) => {
      const outputDef = getItemDefinition(recipe.output.itemId);
      const check = checkCraft(inventory, recipe);
      const unlocked = isRecipeUnlocked(recipe, lifeLevel);
      const ingredients = recipe.ingredients.map((ingredient) => {
        const def = getItemDefinition(ingredient.itemId);
        const have = countItem(inventory, ingredient.itemId);
        return {
          itemId: ingredient.itemId,
          name: def?.name ?? ingredient.itemId,
          icon: def?.icon ?? 'herb',
          have,
          need: ingredient.count,
          ok: have >= ingredient.count,
        };
      });
      const crafting = craftingState?.recipeId === recipe.id;
      const requirementText = buildCraftRequirementText(inventory, recipe, unlocked, check);
      return {
        id: recipe.id,
        name: recipe.name,
        description: recipe.description,
        icon: outputDef?.icon ?? 'charm',
        outputName: outputDef?.name ?? recipe.output.itemId,
        outputCount: recipe.output.count,
        craftTimeMs: recipe.craftTimeMs,
        ingredients,
        canCraft: unlocked && check.ok,
        requirementText,
        crafting,
        progress: crafting && craftingState ? Math.min(1, craftingState.elapsed / Math.max(0.01, craftingState.duration)) : 0,
      };
    });
    const isWorkbench = stationDef?.kind === 'workbench';
    return {
      id: stationDef?.id ?? 'workbench',
      kind: stationDef?.kind ?? 'workbench',
      kicker: stationDef?.subtitle ?? 'XINGLAN WORKBENCH · 工作台',
      title: stationDef?.name ?? '星岚工坊',
      subtitle: stationDef?.subtitle ?? '',
      description:
        '星岚驿的老木台上摆着铁砧、玻璃试剂瓶与未卷起的图纸。把采集来的星辉草、沉霜木与星铁矿放上工作台，制作旅途中真正用得上的物品；「强化」页签可用星铁矿石与沉星砂提升已有装备。',
      tab: isWorkbench ? stationTab : 'craft',
      recipes,
      enhancements: isWorkbench ? buildEnhancementViews() : [],
      feedback: stationFeedback ? { ...stationFeedback } : null,
      busy: craftingState !== null || enhancingState !== null,
    };
  }

  function refreshStationUI(): void {
    if (!stationOpenId) return;
    const view = buildStationView();
    if (!ui.isStationOpen()) ui.showStation(view);
    else ui.updateStation(view);
  }

  function cancelLifeChannel(): void {
    if (!gatherState && !restState) return;
    gatherState = null;
    restState = null;
    input.clearTransient();
    hudTimer = 1;
  }

  function closeLifePanels(): void {
    overlays.clear();
    inventoryOpen = false;
    stationOpenId = null;
    questLogOpen = false;
    journalOpen = false;
    dialogueOpen = false;
    dialogueTree = null;
    dialogueState = null;
    npcSystem.setTalkingNpc(null);
    dialogueNpcId = null;
    ui.hideInventory();
    ui.hideStation();
    ui.hideDialogue();
    ui.hideQuestLog();
    ui.hideJournal();
    craftingState = null;
    enhancingState = null;
    stationTab = 'craft';
    stationFeedback = null;
    inventoryFeedback = null;
    selectedSlotIndex = null;
    cancelLifeChannel();
  }

  function syncOverlayMirrors(): void {
    const top = overlays.top();
    inventoryOpen = top?.kind === 'inventory';
    stationOpenId = top?.kind === 'station' ? top.id ?? null : null;
    questLogOpen = top?.kind === 'questLog';
    journalOpen = top?.kind === 'journal';
    const nextDialogueOpen = top?.kind === 'dialogue';
    if (!nextDialogueOpen) {
      dialogueOpen = false;
      dialogueTree = null;
      dialogueState = null;
      if (dialogueNpcId) npcSystem.setTalkingNpc(null);
      dialogueNpcId = null;
    } else {
      dialogueOpen = true;
    }
  }

  /**
   * Phase 15-A unified input recovery. Every path that returns control to live
   * exploration (overlay close, pause resume, ending close, focus return) goes
   * through here so keyboard queues, held keys and pointer lock are restored in
   * exactly one way.
   */
  function restoreGameplayInput(): void {
    if (mode !== 'playing' || overlays.size() > 0) {
      input.setEnabled(false);
      return;
    }
    input.resetState();
    input.setEnabled(true);
    input.requestPointerLock();
    hudTimer = 1;
  }

  function resumeAfterLifeOverlay(): void {
    if (mode !== 'playing') {
      input.setEnabled(false);
      return;
    }
    restoreGameplayInput();
    cameraController.snap();
    hudTimer = 1;
    updateHUDNow();
    updateInteractionPrompt();
  }

  function canOpenLifePanel(): boolean {
    return (
      mode === 'playing' &&
      overlays.size() === 0 &&
      playerRespawnTimer <= 0 &&
      playerCombat.phase === 'idle' &&
      !gatherState &&
      !restState &&
      !craftingState &&
      !enhancingState
    );
  }

  function openInventory(): void {
    if (mode !== 'playing' || overlays.isOpen()) return;
    if (!canOpenLifePanel()) {
      audio.playDenied();
      ui.toast('此刻无法打开行囊', '请先脱离战斗、完成当前动作，或等待倒地恢复。', 'warn');
      return;
    }
    overlays.open('inventory');
    syncOverlayMirrors();
    tutorialRuntime.inventoryOpened = true;
    hideTutorialHintForOverlay();
    inventoryFeedback = null;
    const state = gameStore.getState();
    if (selectedSlotIndex === null || !state.inventory.slots[selectedSlotIndex]) {
      const first = state.inventory.slots.findIndex((slot) => slot !== null);
      selectedSlotIndex = first >= 0 ? first : null;
    }
    input.setEnabled(false);
    input.clearTransient();
    input.releasePointerLock();
    hideInteractionPrompt();
    audio.playUiClick();
    refreshInventoryUI(true);
  }

  function closeInventory(): void {
    if (overlays.top()?.kind !== 'inventory') return;
    overlays.closeTop();
    syncOverlayMirrors();
    selectedSlotIndex = null;
    inventoryFeedback = null;
    ui.hideInventory();
    resumeAfterLifeOverlay();
  }

  function selectInventorySlot(index: number): void {
    const inventory = gameStore.getState().inventory;
    if (!Number.isInteger(index) || index < 0 || index >= inventory.capacity) return;
    if (!inventory.slots[index]) return;
    selectedSlotIndex = index;
    inventoryFeedback = null;
    refreshInventoryUI();
    audio.playUiClick();
  }

  function failureTextForReason(reason: string | undefined): string {
    switch (reason) {
      case 'not-equippable':
        return '这件物品无法装备。';
      case 'empty-slot':
        return '该槽位已经空了。';
      case 'invalid-slot':
        return '无效的物品槽位。';
      case 'inventory-full':
        return '行囊已满，无法完成这次调整。';
      case 'empty-equipment':
        return '当前没有佩戴护符。';
      case 'already-owned':
        return '这件装备全局唯一，你已经持有一件，无法重复制作或获得。';
      case 'max-upgrade':
        return '这件装备已强化至 +3 上限。';
      case 'not-owned':
        return '需要先拥有这件装备才能强化。';
      case 'unknown-item':
        return '未知的物品。';
      default:
        return '当前无法完成这次操作。';
    }
  }

  function finalizeInventoryUse(): void {
    const inventory = gameStore.getState().inventory;
    if (selectedSlotIndex !== null && !inventory.slots[selectedSlotIndex]) {
      const first = inventory.slots.findIndex((slot) => slot !== null);
      selectedSlotIndex = first >= 0 ? first : null;
    }
    hudTimer = 1;
    updateHUDNow();
    refreshInventoryUI();
  }

  function useSelectedItem(): void {
    if (!inventoryOpen || selectedSlotIndex === null) return;
    const state = gameStore.getState();
    const slot = state.inventory.slots[selectedSlotIndex];
    if (!slot) return;
    const def = getItemDefinition(slot.itemId);
    if (!def || !def.usable || !def.useEffect) {
      setInventoryFeedback('这件物品不能直接使用。', 'warn');
      audio.playDenied();
      refreshInventoryUI();
      return;
    }
    if (playerCombat.phase === 'dead' || playerRespawnTimer > 0) {
      setInventoryFeedback('倒地时无法使用物品。', 'warn');
      audio.playDenied();
      refreshInventoryUI();
      return;
    }
    const now = Date.now();
    if (def.useEffect.kind === 'heal') {
      if (playerCombat.hp >= playerCombat.maxHp) {
        setInventoryFeedback('生命已满，无需使用恢复药剂。', 'warn');
        audio.playDenied();
        refreshInventoryUI();
        return;
      }
      const consumed = consumeFromSlot(state.inventory, selectedSlotIndex);
      if (!consumed.ok) return;
      const amount = def.useEffect.amount ?? 0;
      const before = playerCombat.hp;
      const healed = Math.min(playerCombat.maxHp, before + amount);
      const gained = healed - before;
      playerCombat.setHp(healed);
      commitState('use-healing-potion', (current) => ({
        ...current,
        inventory: consumed.inventory,
      }));
      audio.playItemUse(true);
      showDamageAt(player.position.x, player.position.y + 2.05, player.position.z, `+${gained}`, 'gain');
      setInventoryFeedback(`饮用${def.name}，恢复 ${gained} 点生命（生命上限 ${playerCombat.maxHp}）。`, 'good');
      ui.toast('使用物品', `${def.name} · 生命恢复 ${gained}`, 'good');
      finalizeInventoryUse();
      void persistGame('使用药剂', true);
      return;
    }
    if (def.useEffect.kind === 'lantern-oil') {
      const remaining = state.life.lanternOilUntil - now;
      if (remaining > 0) {
        setInventoryFeedback(`提灯仍在燃烧（剩余 ${Math.ceil(remaining / 1000)} 秒），无需添油。`, 'warn');
        audio.playDenied();
        refreshInventoryUI();
        return;
      }
      const consumed = consumeFromSlot(state.inventory, selectedSlotIndex);
      if (!consumed.ok) return;
      const duration = def.useEffect.durationMs ?? LANTERN_OIL_DURATION_MS;
      commitState('use-lamp-oil', (current) => ({
        ...current,
        inventory: consumed.inventory,
        life: { ...current.life, lanternOilUntil: now + duration },
      }));
      audio.playItemUse(false);
      setInventoryFeedback(`将${def.name}添入提灯：照明范围与亮度增强 ${Math.round(duration / 1000)} 秒。`, 'good');
      ui.toast('提灯已添油', '提灯的暖光将照亮更远的路。', 'good');
      finalizeInventoryUse();
      void persistGame('使用灯油', true);
      return;
    }
    if (def.useEffect.kind === 'tonic') {
      const hpMissing = playerCombat.maxHp - playerCombat.hp;
      const staminaMissing = player.maxStamina - player.stamina;
      if (hpMissing <= 0.01 && staminaMissing <= 0.01) {
        setInventoryFeedback('生命与体力已满，无需饮用醒神饮。', 'warn');
        audio.playDenied();
        refreshInventoryUI();
        return;
      }
      const consumed = consumeFromSlot(state.inventory, selectedSlotIndex);
      if (!consumed.ok) return;
      const hpBefore = playerCombat.hp;
      const healedHp = Math.min(playerCombat.maxHp, hpBefore + (def.useEffect.amount ?? 0));
      const gainedHp = healedHp - hpBefore;
      const staminaBefore = player.stamina;
      const restoredStamina = Math.min(player.maxStamina, staminaBefore + (def.useEffect.stamina ?? 0));
      const gainedStamina = restoredStamina - staminaBefore;
      playerCombat.setHp(healedHp);
      player.stamina = restoredStamina;
      if (restoredStamina > 0) player.exhausted = false;
      commitState('use-frost-salt-tonic', (current) => ({
        ...current,
        inventory: consumed.inventory,
      }));
      audio.playItemUse(true);
      if (gainedHp > 0) showDamageAt(player.position.x, player.position.y + 2.05, player.position.z, `+${Math.round(gainedHp)}`, 'gain');
      setInventoryFeedback(
        `饮用${def.name}：恢复 ${Math.round(gainedHp)} 点生命、${Math.round(gainedStamina)} 点体力。`,
        'good',
      );
      ui.toast('使用物品', `${def.name} · 生命 +${Math.round(gainedHp)} · 体力 +${Math.round(gainedStamina)}`, 'good');
      finalizeInventoryUse();
      void persistGame('使用霜盐醒神饮', true);
    }
  }

  function equipSelectedItem(): void {
    if (!inventoryOpen || selectedSlotIndex === null) return;
    const state = gameStore.getState();
    const result = equipFromSlot(state.inventory, selectedSlotIndex);
    if (!result.ok) {
      setInventoryFeedback(failureTextForReason(result.reason), 'warn');
      audio.playDenied();
      refreshInventoryUI();
      return;
    }
    const equippedSlotIndex = selectedSlotIndex;
    const slot = state.inventory.slots[equippedSlotIndex];
    const itemId = slot?.itemId ?? '';
    commitState('equip-item', (current) => ({ ...current, inventory: result.inventory }));
    if (!result.inventory.slots[equippedSlotIndex]) {
      const nextIndex = result.inventory.slots.findIndex((entry) => entry !== null);
      selectedSlotIndex = nextIndex >= 0 ? nextIndex : null;
    }
    const def = getItemDefinition(itemId);
    const slotName = def?.equipSlot === 'weapon' ? '武器' : '护符';
    syncEquipmentStats(true);
    setInventoryFeedback(`已装备${def?.name ?? '装备'}：${def?.statsLabel ?? ''}。`, 'good');
    audio.playEquip();
    ui.toast(`已装备 · ${def?.name ?? '装备'}`, (def?.statsLabel ?? '').replace(/^装备：/, ''), 'good');
    finalizeInventoryUse();
    void persistGame(`装备${slotName}`, true);
  }

  function unequipSlotItem(slot: EquipmentSlot): void {
    if (!inventoryOpen) return;
    const state = gameStore.getState();
    const equippedId = state.inventory.equipment[slot];
    const def = equippedId ? getItemDefinition(equippedId) : undefined;
    const result = unequipSlot(state.inventory, slot);
    if (!result.ok) {
      setInventoryFeedback(failureTextForReason(result.reason), 'warn');
      audio.playDenied();
      refreshInventoryUI();
      return;
    }
    const slotLabel = slot === 'weapon' ? '武器' : '护符';
    commitState('unequip-item', (current) => ({ ...current, inventory: result.inventory }));
    if (selectedSlotIndex === null || !result.inventory.slots[selectedSlotIndex]) {
      const returnedIndex = result.inventory.slots.findIndex((entry) => entry?.itemId === equippedId);
      if (returnedIndex >= 0) selectedSlotIndex = returnedIndex;
    }
    syncEquipmentStats(false);
    setInventoryFeedback(`已卸下${def?.name ?? slotLabel}，属性已即时更新。`, 'normal');
    audio.playEquip();
    ui.toast(`已卸下${slotLabel}`, `${def?.name ?? slotLabel}已返回行囊。`, 'normal');
    finalizeInventoryUse();
    void persistGame(`卸下${slotLabel}`, true);
  }

  // ======================= Phase 03-D: proficiency growth =======================

  function awardProficiencyEvent(eventId: string, announce = false): boolean {
    const before = gameStore.getState();
    const result = awardProficiency(before.proficiency, eventId, before.worldTime.day);
    if (result.event && result.awarded > 0 && announce && result.levelUps.length === 0) {
      const def = PROFICIENCY_TRACK_DEFINITIONS[result.event.track];
      ui.toast(`成长 · ${def.shortName}熟练度`, `${eventDisplayName(eventId)} · ${def.name} +${result.awarded}`, 'good');
    }
    if (result.changed) {
      commitState('proficiency-award', (current) => ({ ...current, proficiency: result.state }));
    }
    if (result.event && result.levelUps.length > 0) {
      const track = result.event.track;
      const afterLevel = trackLevel(result.state, track);
      const def = PROFICIENCY_TRACK_DEFINITIONS[track];
      ui.toast(`${def.name}提升 · Lv.${afterLevel}`, describeProficiencyBonuses(track, afterLevel), 'good');
      audio.playBeaconChime(Math.min(3, Math.max(1, afterLevel - 1)));
      syncEquipmentStats(true);
      refreshInventoryUI();
    }
    if (mode === 'playing') hudTimer = 1;
    return result.awarded > 0;
  }

  function trackLevel(proficiency: ProficiencyState, track: ProficiencyTrack): number {
    const view = getProficiencyViews(proficiency).find((entry) => entry.track === track);
    return view?.level ?? 1;
  }

  function eventDisplayName(eventId: string): string {
    if (eventId.startsWith('mainline:')) {
      const task = MAINLINE_TASKS.find((entry) => entry.proficiencyEvent === eventId);
      return `主线「${task?.name ?? eventId.slice('mainline:'.length)}」`;
    }
    if (eventId === 'side:keeper-wick') return '完成支线「岑岚的旧灯芯」';
    if (eventId === 'side:ranger-tag') return '完成支线「云朔的北行路签」';
    if (eventId.startsWith('landmark:')) {
      const id = eventId.slice('landmark:'.length);
      return `发现地标「${LANDMARKS.find((landmark) => landmark.id === id)?.name ?? id}」`;
    }
    if (eventId.startsWith('beacon:')) return '信标重新回应';
    if (eventId.startsWith('enemy:mire-marauder')) return '首次击败湿地游荡者';
    if (eventId.startsWith('enemy:sentinel-captain')) return '首次击败哨兵队长';
    if (eventId.startsWith('enemy:')) return '首次击败敌人';
    if (eventId === 'camp:cleared') return '肃清星风营地';
    if (eventId === 'camp:wetland:cleared') return '肃清沉星渡湿地营地';
    if (eventId === 'combat:repeat-mire') return '再次击败湿地游荡者';
    if (eventId === 'combat:repeat-captain') return '再次击败哨兵队长';
    if (eventId === 'gate:completed') return '星门重新贯通';
    if (eventId === 'quest:ember') return '完成委托「驿火重燃」';
    if (eventId === 'quest:highland') return '完成委托「高地驱扰」';
    if (eventId === 'quest:night') return '完成委托「夜巡星岚」';
    if (eventId === 'cross:twin-winds') return '完成驿使委托「风过两域」';
    if (eventId === 'cross:ferry-salt') return '完成驿使委托「渡口的盐与砂」';
    if (eventId === 'cross:north-road-ledger') return '完成驿使委托「北行札记」';
    if (eventId === 'gather') return '采集';
    if (eventId === 'craft') return '制作';
    if (eventId === 'combat:repeat-kill') return '再次击败敌人';
    return eventId;
  }

  // ======================= Phase 13: mainline state machine & ending =======================
  let mainlineSpawnSignature = '';
  let qaMainlineStress = false;
  let mainlineSyncAccumulator = 0;

  function getMainlineRuntimeContext(): MainlineContext {
    const state = gameStore.getState();
    return {
      quests: state.quests,
      wetlandVisited: state.wetland.visited,
      wetlandLoreCount: state.wetland.loreRead.length,
      frostveilVisited: state.frostveil.visited,
      frostveilMirrorSolved: state.frostveil.mirrorSolved,
    };
  }

  function getDialogueMainlineContext(npcId: NpcId): NonNullable<DialogueContext['mainline']> {
    const state = gameStore.getState();
    const mainline = state.mainline;
    const offer = getMainlineNpcOffer(mainline, npcId);
    const copy = offer ? getMainlineTalkCopy(offer.task) : null;
    const sideOffer = getMainlineSideOffer(mainline, npcId, {
      starlightGrass: countItem(state.inventory, 'starlight-grass'),
      sunkenSand: countItem(state.inventory, 'sunken-sand'),
    });
    return {
      offerTaskId: offer?.task.id ?? null,
      offerLabel: offer ? copy?.offerLabel ?? `主线 · ${offer.task.name}` : null,
      offerLines: copy?.offerLines ?? [],
      ackLines: copy?.ackLines ?? [],
      endingSeen: mainline.endingSeen,
      endingLine: getMainlineEndingNpcLine(npcId),
      sideOfferLabel: sideOffer?.label ?? null,
      sideOfferLines: sideOffer?.lines ?? [],
      sideAckLines: sideOffer?.ackLines ?? [],
      sideStatusLine: getMainlineSideStatusLine(mainline, npcId),
      progressHint: getMainlineProgressHint(mainline, npcId),
    };
  }

  function getMainlineGuidanceNow(state: GameState = gameStore.getState()): MainlineGuidanceView | null {
    const npcPositions: Partial<Record<NpcId, { x: number; z: number }>> = {};
    for (const id of ['keeper', 'artisan', 'ranger'] as const) {
      const npc = npcSystem.getNpc(id);
      if (npc) npcPositions[id] = { x: npc.x, z: npc.z };
    }
    return getMainlineGuidance(
      state.mainline,
      { wetlandVisited: state.wetland.visited, frostveilVisited: state.frostveil.visited },
      player.position.x,
      player.position.z,
      npcPositions,
    );
  }

  function handleMainlineSideTalk(npcId: NpcId): boolean {
    if (npcId !== 'keeper' && npcId !== 'ranger') return true;
    const state = gameStore.getState();
    const mainline = state.mainline;
    const stage = npcId === 'keeper' ? mainline.sideKeeperStage : mainline.sideRangerStage;
    if (stage === 0) {
      const next = acceptMainlineSide(mainline, npcId);
      if (!next) return false;
      commitState('mainline-side-accept', (current) => ({ ...current, mainline: next }));
      audio.playInteract();
      if (npcId === 'keeper') {
        ui.toast('支线接取 · 岑岚的旧灯芯', '在星岚驿采集星辉草 ×2，带回给岑岚。', 'good');
      } else {
        ui.toast('支线接取 · 云朔的北行路签', '在沉星渡湿地取得沉星砂 ×1，带回给云朔。', 'good');
      }
      refreshQuestLogUI();
      void persistGame('接取主线支线', true);
      return true;
    }
    if (stage !== 1) return false;
    const needItem = npcId === 'keeper' ? 'starlight-grass' : 'sunken-sand';
    const needCount = npcId === 'keeper' ? 2 : 1;
    const removed = removeItem(state.inventory, needItem, needCount);
    if (!removed.ok) {
      audio.playDenied();
      ui.toast('支线材料不足', npcId === 'keeper' ? '还需要星辉草 ×2。' : '还需要沉星砂 ×1。', 'warn');
      return false;
    }
    const rewardItem = npcId === 'keeper' ? 'healing-potion' : 'frost-salt-tonic';
    const added = addItem(removed.inventory, rewardItem, 1);
    if (!added.ok) {
      audio.playDenied();
      ui.toast('行囊已满', '先腾出一个空位再交付支线材料，本次未扣除物品。', 'warn');
      return false;
    }
    const nextMainline = completeMainlineSide(mainline, npcId);
    if (!nextMainline) return false;
    commitState('mainline-side-complete', (current) => ({
      ...current,
      mainline: nextMainline,
      inventory: added.inventory,
    }));
    awardProficiencyEvent(npcId === 'keeper' ? 'side:keeper-wick' : 'side:ranger-tag', true);
    audio.playEquip();
    ui.toast(
      npcId === 'keeper' ? '支线完成 · 岑岚的旧灯芯' : '支线完成 · 云朔的北行路签',
      npcId === 'keeper' ? '奖励：基础恢复药剂 ×1。旧灯芯的故事有了下文。' : '奖励：霜盐醒神饮 ×1。北行路上多了一枚夜里的路签。',
      'good',
    );
    refreshQuestLogUI();
    updateHUDNow();
    void persistGame('完成主线支线', true);
    return true;
  }

  function syncMainlineSpawns(force = false): void {
    const mainline = gameStore.getState().mainline;
    const activeIds = qaMainlineStress
      ? (['elite-grove', 'elite-reed', 'elite-frost', 'boss-mire', 'boss-frost', 'boss-gate'] as MainlineEnemyId[])
      : getMainlineEnemyActiveIds(mainline);
    const signature = activeIds.join(',');
    if (!force && signature === mainlineSpawnSignature) return;
    mainlineSpawnSignature = signature;
    enemySystem.setMainlineSpawns(
      activeIds,
      [...mainline.defeatedElites, ...mainline.defeatedBosses],
      force,
    );
  }

  function prepareMainlineSettlement(
    current: GameState,
    proposed: ReturnType<typeof cloneMainline>,
  ): { mainline: ReturnType<typeof cloneMainline>; inventory: GameState['inventory']; granted: MainlineTaskDefinition[] } {
    const mainline = cloneMainline(proposed);
    let inventory = current.inventory;
    const granted: MainlineTaskDefinition[] = [];
    for (const task of MAINLINE_TASKS) {
      if (!mainline.completed.includes(task.id) || mainline.claimedRewards.includes(task.id)) continue;
      let nextInventory = inventory;
      let ok = true;
      for (const reward of task.rewards) {
        const added = addItem(nextInventory, reward.itemId, reward.count);
        if (!added.ok) {
          ok = false;
          break;
        }
        nextInventory = added.inventory;
      }
      if (ok) {
        inventory = nextInventory;
        mainline.claimedRewards.push(task.id);
        mainline.claimedRewards = MAINLINE_TASKS.map((entry) => entry.id).filter((id) => mainline.claimedRewards.includes(id));
        mainline.pendingRewards = mainline.pendingRewards.filter((id) => id !== task.id);
        granted.push(task);
      } else if (!mainline.pendingRewards.includes(task.id)) {
        mainline.pendingRewards.push(task.id);
      }
    }
    return { mainline, inventory, granted };
  }

  function commitMainlineProposal(
    proposed: ReturnType<typeof cloneMainline>,
    newlyCompleted: MainlineTaskDefinition[],
    announce: boolean,
    reason: string,
  ): boolean {
    const current = gameStore.getState();
    const settled = prepareMainlineSettlement(current, proposed);
    const stateChanged = JSON.stringify(settled.mainline) !== JSON.stringify(current.mainline);
    const inventoryChanged = settled.inventory !== current.inventory;
    if (!stateChanged && !inventoryChanged) {
      syncMainlineSpawns();
      return false;
    }
    commitState(reason, (state) => ({
      ...state,
      mainline: settled.mainline,
      inventory: inventoryChanged ? settled.inventory : state.inventory,
    }));
    for (const task of newlyCompleted) {
      const isLegacy = task.id === 'main-01' || task.id === 'main-02' || task.id === 'main-03';
      if (announce && !isLegacy) {
        const pending = settled.mainline.pendingRewards.includes(task.id);
        if (task.id === 'main-15') {
          ui.toast('主线完成 · 长夜有灯', '三域灯火同燃，星门完成黎明校准。通关标记已写入存档。', 'good');
        } else if (pending) {
          ui.toast(`主线完成 · ${task.name}`, `行囊已满，奖励「${task.rewardText}」已记录，腾出空位后自动补发。`, 'warn');
        } else {
          ui.toast(`主线完成 · ${task.name}`, `奖励：${task.rewardText}。${task.objective}`, 'good');
        }
      }
      if (task.proficiencyEvent) awardProficiencyEvent(task.proficiencyEvent, announce && !isLegacy);
    }
    if (announce) {
      for (const task of settled.granted) {
        if (newlyCompleted.includes(task) || task.rewards.length === 0) continue;
        if (task.id === 'main-01' || task.id === 'main-02' || task.id === 'main-03') continue;
        ui.toast(`补发主线奖励 · ${task.name}`, task.rewardText, 'good');
      }
      if (mode === 'playing' && settled.mainline.activeTaskId && settled.mainline.activeTaskId !== current.mainline.activeTaskId) {
        const transition = getActTransitionCopy(settled.mainline.activeTaskId);
        if (transition) ui.toast(transition.title, transition.message, 'normal');
      }
    }
    syncMainlineSpawns();
    if (announce && mode === 'playing') {
      refreshQuestLogUI();
      updateHUDNow();
      void persistGame(reason, true);
    }
    return true;
  }

  function syncMainlineRuntime(announce = true, reason = '主线推进'): void {
    const state = gameStore.getState();
    const synced = syncMainline(state.mainline, getMainlineRuntimeContext());
    if (synced.completedNow.length === 0 && JSON.stringify(synced.state) === JSON.stringify(state.mainline)) {
      syncMainlineSpawns();
      return;
    }
    commitMainlineProposal(synced.state, synced.completedNow, announce, reason);
  }

  function handleMainlineTalk(npcId: NpcId): boolean {
    const before = gameStore.getState();
    const ctx = getMainlineRuntimeContext();
    const result = completeMainlineTalk(before.mainline, npcId, ctx);
    if (!result.completed) {
      audio.playDenied();
      ui.toast('主线尚未到这一步', '先完成当前主线目标，再回来与故人交谈。', 'warn');
      return false;
    }
    commitMainlineProposal(result.state, [result.completed, ...result.completedNow], true, `主线对话·${result.completed.name}`);
    audio.playInteract();
    return true;
  }

  function handleMainlineEnemyDefeated(enemy: EnemySnapshot): boolean {
    if (enemy.group !== 'mainline') return false;
    const id = enemy.id as MainlineEnemyId;
    const before = gameStore.getState();
    const recorded = recordMainlineEnemyDefeat(before.mainline, id);
    const ctx = getMainlineRuntimeContext();
    const synced = syncMainline(recorded.state, ctx);
    const role = enemy.role === 'boss' ? 'Boss' : '精英';
    announcedMainlineEncounters.delete(enemy.id);
    const defeatBanner = getMainlineEncounterBanner(enemy.id, 'defeat');
    if (recorded.firstKill && defeatBanner) {
      ui.showBossBanner(defeatBanner);
    } else if (recorded.firstKill) {
      ui.toast(`${role}已击败 · ${enemy.name}`, '星络节点重新回应，战利品与成长奖励已结算。', 'good');
    }
    commitMainlineProposal(synced.state, synced.completedNow, true, `击败主线${role}·${enemy.name}`);
    // Phase 16-B: rank-specific death presentation. Rewards/quests above are already
    // committed; the boss cinematic never blocks settlement.
    const rank = rankForEnemy(enemy.role, enemy.kind);
    const theme = themeForEnemy(enemy.kind, rank);
    const deathSpec = combatFx.playEnemyDeathFx({ x: enemy.x, y: enemy.y, z: enemy.z }, enemy.kind, rank);
    if (deathSpec.camera) cameraImpulse.add(cameraKickSpec(deathSpec.camera, qualityProfileName), 1);
    if (rank === 'boss') {
      audio.playBossDeath(theme);
      audio.playEnemyDeath();
      audio.playVictorySting();
      if (recorded.firstKill) beginBossDefeatCinematic(enemy);
    } else {
      audio.playEliteDeath(theme);
      audio.playEnemyDeath();
    }
    hudTimer = 1;
    return true;
  }

  function buildEndingView() {
    const state = gameStore.getState();
    const clock = formatWorldClock(state.worldTime);
    const progressLabel = `主线 ${state.mainline.completed.length} / ${MAINLINE_TASKS.length}`;
    const playClock = `${Math.floor(stats.playTime / 60)}:${String(Math.floor(stats.playTime % 60)).padStart(2, '0')}`;
    return {
      chapter: '终章 · 长夜有灯',
      title: '长夜有灯',
      subtitle: 'Project Everworld · v2.0.0 正式版结局',
      paragraphs: [
        '星门不再只是勉强亮着。星岚驿的驿火、沉星渡的潮灯、霜垣盐原的镜光沿环心汇到一处，像三股细流终于找到同一片河床。',
        '守夜残影在光里停了一瞬。它没有脸，却像终于确认了什么，缓缓散成无数细小的光点。旧观测队留下的誓言没有消失，只是被重新写下：三域共守，不必再由一个人留在门里。',
        '长夜退成清晨。湿地的潮雾沿栈道散去，盐原的风停了一刻，星岚驿的驿火重新变成暖色。你站在门前，听见远处有人推开窗，也听见自己脚下的路还在向前。',
      ],
      fates: [
        { name: '岑岚 · 星岚守望者', line: '“灯不是用来困住一个人的。你把它带来了，我们都接得住。”她仍守着星岚驿，只是不再独自守夜。' },
        { name: '闻砚 · 星岚匠人', line: '“灯芯我早该多打几枚。旧模不是让人守旧的，是让人把火传下去。”工坊的炉火重新暖了起来。' },
        { name: '云朔 · 巡林人', line: '“北边的路我熟。以后巡林，不用一个人走了。”他把巡林线连到了湿地与北门之间。' },
      ],
      stats: [
        { label: '通关标记', value: '长夜有灯 · 已记录' },
        { label: '主线进度', value: progressLabel },
        { label: '信标', value: `${getActivatedBeaconCount(progress)} / ${GATE_BEACON_COUNT}` },
        { label: '用时', value: `${playClock} · ${clock.label}` },
        { label: '行程', value: `${Math.round(stats.distanceTraveled)} m` },
      ],
      credits: [
        'Project Everworld · v2.0.0 正式版《长夜有灯》',
        '游戏设计 / 程序 / 世界与文本：Project Everworld 开发组（AI 协作开发）',
        '语音 Kokoro-82M（Apache-2.0）· 配乐 ACE-Step 1.5（MIT）离线生成 · 引擎 Three.js（MIT）',
        '测试与发布：自动化回归 · 浏览器验证 · GitHub Actions · GitHub Pages',
        '特别致谢：每一位仍在探索星岚驿、沉星渡与霜垣盐原的旅人。',
      ],
      continueLabel: '继续探索',
      continueHint: '通关标记已保存 · 世界已转入清晨，仍可自由探索三域',
    };
  }

  function showEndingOverlay(): void {
    if (overlays.top()?.kind === 'ending') return;
    // Close life panels first: closeLifePanels() clears the overlay stack.
    closeLifePanels();
    voice.stop();
    ui.hideSubtitle();
    endBossDefeatCinematic();
    overlays.open('ending');
    syncOverlayMirrors();
    syncMusicTarget();
    hideInteractionPrompt();
    input.setEnabled(false);
    input.clearTransient();
    input.releasePointerLock();
    ui.showEnding(buildEndingView());
  }

  function closeEnding(): void {
    if (overlays.top()?.kind !== 'ending') return;
    overlays.closeTop();
    syncOverlayMirrors();
    syncMusicTarget();
    ui.hideEnding();
    restoreGameplayInput();
    audio.playUiClick();
    hudTimer = 1;
    updateHUDNow();
    void persistGame('结局后继续探索', true);
  }

  function triggerMainlineEnding(): boolean {
    const state = gameStore.getState();
    const endingState = completeMainlineEnding(state.mainline);
    if (!endingState) {
      if (state.mainline.endingSeen) {
        ui.toast('长夜有灯', '星门已完成黎明校准。通关状态已记录，世界仍可自由探索。', 'normal');
      } else {
        ui.toast('星门尚未回应', '先完成「守夜之试」，再回到星门完成仪式。', 'warn');
      }
      return false;
    }
    world.structures.setGateCompleted(true);
    commitMainlineProposal(endingState, [getMainlineTask('main-15')], true, '正式结局·长夜有灯');
    audio.playGateComplete();
    audio.playEndingDawn();
    refreshDayNightEnvironment();
    showEndingOverlay();
    updateHUDNow();
    void persistGame('正式结局·长夜有灯', true);
    return true;
  }

  /** Discovers named landmarks once the player steps inside their radius. */
  function syncLandmarks(): void {
    if (mode !== 'playing' || overlays.size() > 0) return;
    const state = gameStore.getState();
    for (const landmark of LANDMARKS) {
      const eventId = `landmark:${landmark.id}`;
      if (state.proficiency.claimedEvents.includes(eventId)) continue;
      if (Math.hypot(player.position.x - landmark.x, player.position.z - landmark.z) <= landmark.radius) {
        awardProficiencyEvent(eventId, true);
        return;
      }
    }
  }

  function dropSelectedItem(): void {
    if (!inventoryOpen || selectedSlotIndex === null) return;
    const state = gameStore.getState();
    const slot = state.inventory.slots[selectedSlotIndex];
    if (!slot) return;
    const def = getItemDefinition(slot.itemId);
    const result = dropFromSlot(state.inventory, selectedSlotIndex, 1);
    if (!result.ok) return;
    commitState('drop-item', (current) => ({ ...current, inventory: result.inventory }));
    if (!result.inventory.slots[selectedSlotIndex]) {
      const first = result.inventory.slots.findIndex((entry) => entry !== null);
      selectedSlotIndex = first >= 0 ? first : null;
    }
    setInventoryFeedback(`丢弃了 1 件${def?.name ?? slot.itemId}。`, 'normal');
    audio.playUiClick();
    finalizeInventoryUse();
    void persistGame('丢弃物品', false);
  }

  function openWorkbench(): void {
    const def = getStationDefinition('workbench');
    if (!def) return;
    if (!canOpenLifePanel()) {
      audio.playDenied();
      ui.toast('此刻无法使用工作台', '请先脱离战斗或完成当前动作。', 'warn');
      return;
    }
    overlays.open('station', def.id);
    tutorialRuntime.stationOpened = true;
    hideTutorialHintForOverlay();
    syncOverlayMirrors();
    stationFeedback = null;
    craftingState = null;
    enhancingState = null;
    stationTab = 'craft';
    stationUiTimer = 0;
    input.setEnabled(false);
    input.clearTransient();
    input.releasePointerLock();
    hideInteractionPrompt();
    audio.playInteract();
    refreshStationUI();
  }

  function closeStation(): void {
    if (overlays.top()?.kind !== 'station' || !stationOpenId) return;
    if (craftingState) {
      stationFeedback = { text: '制作尚未完成，请稍候片刻。', tone: 'normal' };
      refreshStationUI();
      return;
    }
    if (enhancingState) {
      stationFeedback = { text: '强化尚未完成，请稍候片刻。', tone: 'normal' };
      refreshStationUI();
      return;
    }
    overlays.closeTop();
    syncOverlayMirrors();
    stationFeedback = null;
    craftingState = null;
    enhancingState = null;
    stationTab = 'craft';
    ui.hideStation();
    resumeAfterLifeOverlay();
  }

  function isDailyLampLit(daily: SaveDaily): boolean {
    return daily.lit.ferryLamp || daily.completed.ferryLamp;
  }

  function hasCraftedEquipmentNow(state: GameState): boolean {
    if (state.world.flags.craftedEquipment === true) return true;
    if (Object.keys(state.equipmentUpgrades).length > 0) return true;
    if (Object.values(state.inventory.equipment).some((itemId) => typeof itemId === 'string' && itemId.length > 0)) {
      return true;
    }
    return state.inventory.slots.some(
      (slot) => slot !== null && getItemDefinition(slot.itemId)?.category === 'equipment',
    );
  }

  /** Resets daily flags when the world day changes and keeps lamp glow in sync. */
  function syncDailyState(): boolean {
    const state = gameStore.getState();
    const normalized = sanitizeDaily(state.daily, state.worldTime.day);
    if (!dailyEquals(normalized, state.daily)) {
      commitState('daily-reset', (current) => ({ ...current, daily: normalized }));
    }
    const latest = gameStore.getState();
    // Phase 07-A: rollover 闻砚's daily commission + follow wetland travel progress.
    const normalizedArtisan = normalizeArtisan(latest.artisan, latest.worldTime.day);
    const traveledArtisan = syncArtisanTravel(normalizedArtisan, latest.wetland.visited);
    if (
      traveledArtisan.sideStage !== latest.artisan.sideStage ||
      traveledArtisan.commissionDay !== latest.artisan.commissionDay ||
      traveledArtisan.commissionAccepted !== latest.artisan.commissionAccepted ||
      traveledArtisan.commissionCompleted !== latest.artisan.commissionCompleted
    ) {
      commitState('artisan-day-sync', (current) => ({ ...current, artisan: traveledArtisan }));
    }
    const lit = isDailyLampLit(latest.daily);
    if (wetlandLamp.isLit() !== lit) wetlandLamp.setLit(lit);
    return !dailyEquals(normalized, state.daily);
  }

  const artisanFailureText = (reason: string | undefined): string => {
    if (reason === 'daily-limit') return '闻砚今天已经收过礼物了，明天再来。';
    if (reason === 'max-affection') return '与闻砚已是挚友，不再收礼。';
    if (reason === 'not-giftable') return '闻砚不收这个。只收常用的草、木、矿、砂、灯油与药剂。';
    if (reason === 'missing-item') return '行囊里没有这件物品。';
    if (reason === 'inventory-full') return '行囊已满，未扣材料、未发奖励。';
    if (reason === 'already-completed') return '今日委托已结，明日再来。';
    if (reason === 'not-accepted') return '还没有接取今天的委托。';
    if (reason === 'missing-items') return '材料不足，未扣除任何物品。';
    if (reason === 'not-ready') return '支线还没到交付这一步。';
    return '当前无法完成这项操作。';
  };

  function handleArtisanSide(action: 'accept' | 'turnin'): boolean {
    const state = gameStore.getState();
    if (action === 'accept') {
      const next = acceptArtisanSide(state.artisan);
      if (next === state.artisan) return true;
      commitState('artisan-side-accept', (current) => ({ ...current, artisan: next }));
      audio.playInteract();
      ui.toast('接取支线 · 旧模的余温', '先在星岚工坊试制一件器物，再去沉星渡湿地查看砂脉。', 'good');
      void persistGame('接取支线', true);
      return true;
    }
    const result = turnInArtisanSide(state.artisan, state.inventory);
    if (!result.ok) {
      audio.playDenied();
      ui.toast('无法交付 · 旧模的余温', artisanFailureText(result.reason), 'warn');
      return false;
    }
    commitState('artisan-side-turnin', (current) => ({
      ...current, artisan: result.nextArtisan, inventory: result.nextInventory,
    }));
    audio.playEquip();
    ui.toast('支线完成 · 旧模的余温', '奖励：灯油 ×1、基础恢复药剂 ×2。', 'good');
    hudTimer = 1;
    refreshQuestLogUI();
    updateHUDNow();
    updateInteractionPrompt();
    void persistGame('完成支线', true);
    return true;
  }

  function handleArtisanCommission(action: 'accept' | 'turnin'): boolean {
    const state = gameStore.getState();
    const day = state.worldTime.day;
    const def = getDailyCommission(day);
    if (action === 'accept') {
      const next = acceptCommission(state.artisan, day);
      commitState('artisan-commission-accept', (current) => ({ ...current, artisan: next }));
      audio.playInteract();
      ui.toast(`接取委托 · ${def.title}`, `需要 ${def.need.name} ×${def.need.count}。`, 'good');
      void persistGame('接取闻砚委托', true);
      return true;
    }
    const result = turnInCommission(state.artisan, state.inventory, day);
    if (!result.ok) {
      audio.playDenied();
      ui.toast(`无法交付 · ${def.title}`, artisanFailureText(result.reason), 'warn');
      return false;
    }
    commitState('artisan-commission-turnin', (current) => ({
      ...current, artisan: result.nextArtisan, inventory: result.nextInventory,
    }));
    audio.playEquip();
    ui.toast(`完成委托 · ${def.title}`, `奖励：${def.reward.name} ×${def.reward.count}。`, 'good');
    hudTimer = 1;
    refreshQuestLogUI();
    updateHUDNow();
    updateInteractionPrompt();
    void persistGame('交付闻砚委托', true);
    return true;
  }

  function handleArtisanGift(itemId: string): boolean {
    const state = gameStore.getState();
    const result = applyGift(state.artisan, state.inventory, itemId, state.worldTime.day);
    if (!result.ok) {
      audio.playDenied();
      ui.toast('赠礼未送出', artisanFailureText(result.reason), 'warn');
      return false;
    }
    commitState('artisan-gift', (current) => ({
      ...current, artisan: result.nextArtisan, inventory: result.nextInventory,
    }));
    if (dialogueTree) dialogueTree = { ...dialogueTree, nodes: { ...dialogueTree.nodes, 'p07-gift-reply': { id: 'p07-gift-reply', lines: [result.reply] } } };
    audio.playEquip();
    ui.toast('赠礼 · 闻砚', `好感 +${result.pointsGained}。${result.reply}`, 'good');
    hudTimer = 1;
    refreshQuestLogUI();
    updateHUDNow();
    updateInteractionPrompt();
    void persistGame('赠送闻砚礼物', true);
    return true;
  }

  function dailyFailureText(reason: DailyFailureReason | undefined): string {
    if (reason === 'not-visited') return '先踏入沉星渡湿地，委托才会出现。';
    if (reason === 'not-accepted') return '还没有接取这条委托。';
    if (reason === 'already-completed') return '今天的这份委托已经交付过了，明日再来。';
    if (reason === 'already-lit') return '灯芯今日已经添过油了。';
    if (reason === 'not-lit') return '还需要先去古渡口旧灯柱添灯。';
    if (reason === 'missing-materials') return '材料不足，未扣除任何物品。';
    if (reason === 'inventory-full') return '行囊已满，腾出空位后再来交付；本次未扣料、未发奖。';
    return '当前无法完成这条委托。';
  }

  function handleAcceptDaily(questId: 'ferry-lamp' | 'shallow-sample'): boolean {
    const state = gameStore.getState();
    const result = acceptDaily(state.daily, state.worldTime.day, state.wetland.visited, questId);
    if (!result.ok) {
      audio.playDenied();
      ui.toast('无法接取委托', dailyFailureText(result.reason), 'warn');
      return false;
    }
    if (!dailyEquals(result.daily, state.daily)) {
      commitState('daily-accept', (current) => ({ ...current, daily: result.daily }));
      void persistGame('接取日常委托', true);
    }
    audio.playInteract();
    const def = DAILY_QUESTS[questId];
    ui.toast(`接取委托 · ${def.title}`, def.objective, 'good');
    hudTimer = 1;
    updateHUDNow();
    updateInteractionPrompt();
    return true;
  }

  function handleLightFerryLamp(): void {
    const state = gameStore.getState();
    const result = lightFerryLamp(state.daily, state.inventory, state.worldTime.day, state.wetland.visited);
    if (!result.ok) {
      audio.playDenied();
      ui.toast('渡口旧灯柱', dailyFailureText(result.reason), 'warn');
      updateInteractionPrompt();
      return;
    }
    commitState('daily-light-ferry-lamp', (current) => ({
      ...current,
      daily: result.daily,
      inventory: result.inventory,
    }));
    wetlandLamp.setLit(true);
    audio.playCraft();
    ui.toast('添灯 · 渡口旧灯柱', '灯油 ×1 已添入。回星岚驿向岑岚交付。', 'good');
    hudTimer = 1;
    updateHUDNow();
    updateInteractionPrompt();
    void persistGame('渡口添灯', true);
  }

  function handleTurnInDailyFerryLamp(): boolean {
    const state = gameStore.getState();
    const result = turnInFerryLamp(state.daily, state.inventory, state.proficiency, state.worldTime.day);
    if (!result.ok) {
      audio.playDenied();
      ui.toast('无法交付 · 渡口换灯', dailyFailureText(result.reason), 'warn');
      return false;
    }
    commitState('daily-turnin-ferry-lamp', (current) => ({
      ...current,
      daily: result.daily,
      inventory: result.inventory,
      proficiency: result.proficiency ?? current.proficiency,
    }));
    const def = DAILY_QUESTS['ferry-lamp'];
    audio.playEquip();
    ui.toast('完成委托 · 渡口换灯', `奖励：${def.rewardText}。`, 'good');
    hudTimer = 1;
    updateHUDNow();
    updateInteractionPrompt();
    void persistGame('交付渡口换灯', true);
    return true;
  }

  function handleTurnInShallowSample(): boolean {
    const state = gameStore.getState();
    const result = turnInShallowSample(state.daily, state.inventory, state.proficiency, state.worldTime.day);
    if (!result.ok) {
      audio.playDenied();
      ui.toast('无法交付 · 浅滩取样', dailyFailureText(result.reason), 'warn');
      return false;
    }
    commitState('daily-turnin-shallow-sample', (current) => ({
      ...current,
      daily: result.daily,
      inventory: result.inventory,
      proficiency: result.proficiency ?? current.proficiency,
    }));
    const def = DAILY_QUESTS['shallow-sample'];
    audio.playEquip();
    ui.toast('完成委托 · 浅滩取样', `奖励：${def.rewardText}。`, 'good');
    hudTimer = 1;
    updateHUDNow();
    updateInteractionPrompt();
    void persistGame('交付浅滩取样', true);
    return true;
  }

  function handleNpcChoiceAction(key: string, option: string): boolean {
    const state = gameStore.getState();
    const result = setNpcChoice(state.npcChoices, key, option);
    if (!result.ok) {
      audio.playDenied();
      return false;
    }
    commitState('npc-choice', (current) => ({ ...current, npcChoices: result.choices }));
    void persistGame('对话分支选择', true);
    return true;
  }

  function handleNpcMilestoneAction(npcId: NpcId): boolean {
    const meta = NPC_MILESTONE_META[npcId];
    if (!meta) return false;
    const state = gameStore.getState();
    const award = awardProficiency(state.proficiency, meta.eventId, state.worldTime.day);
    if (!award.changed && award.awarded === 0) {
      return false;
    }
    commitState('npc-milestone', (current) => ({ ...current, proficiency: award.state }));
    audio.playEquip();
    const xpText = award.awarded > 0 ? `熟练度 +${award.awarded}` : '已领取过这份见闻';
    ui.toast('人物见闻', xpText, 'good');
    hudTimer = 1;
    updateHUDNow();
    void persistGame('人物见闻', true);
    return true;
  }

  function buildLoreDialogueView(entry: LoreEntry) {
    return {
      npcId: entry.id,
      speakerName: entry.title,
      speakerRole: `${entry.category} · 沉星渡湿地`,
      text: entry.body,
      lineIndex: 0,
      lineCount: 1,
      isLastLine: true,
      showChoices: false,
      choices: [],
      panelKind: 'lore' as const,
      loreId: entry.id,
    };
  }

  function openLore(loreId: string): void {
    if (!isLoreId(loreId)) return;
    if (mode !== 'playing' || overlays.isOpen()) return;
    if (!canOpenLifePanel()) {
      audio.playDenied();
      ui.toast('此刻无法细看', '请先脱离战斗或完成当前动作。', 'warn');
      return;
    }
    const entry = getLoreEntry(loreId);
    if (!entry) return;
    const state = gameStore.getState();
    const currentDaily = normalizeDaily(state.daily, state.worldTime.day);
    if (!dailyEquals(currentDaily, state.daily)) syncDailyState();
    const latest = gameStore.getState();
    const read = readWetlandLore(entry.id, latest.wetland.loreRead, latest.proficiency, latest.worldTime.day);
    if (!read.ok) return;
    if (read.firstRead || read.proficiency !== latest.proficiency) {
      commitState('read-lore', (current) => ({
        ...current,
        wetland: { ...current.wetland, loreRead: read.loreRead },
        proficiency: read.proficiency,
      }));
    }
    overlays.open('lore', entry.id);
    syncOverlayMirrors();
    input.setEnabled(false);
    input.clearTransient();
    input.releasePointerLock();
    hideInteractionPrompt();
    audio.playInteract();
    voice.stop();
    ui.showDialogue(buildLoreDialogueView(entry));
    if (read.firstRead || read.awarded > 0) {
      ui.toast(`环境叙事 · ${entry.title}`, read.awarded > 0 ? `首次阅读 · 探索熟练度 +${read.awarded}` : '已记录', 'good');
      void persistGame(`阅读${entry.title}`, true);
    }
    hudTimer = 1;
    updateHUDNow();
  }

  function closeLore(): void {
    if (overlays.top()?.kind !== 'lore') return;
    overlays.closeTop();
    syncOverlayMirrors();
    voice.stop();
    ui.hideDialogue();
    resumeAfterLifeOverlay();
    hudTimer = 1;
    updateHUDNow();
  }

  function getDialogueContext(npcId?: NpcId): DialogueContext {
    const state = gameStore.getState();
    const quests = state.quests;
    return {
      phase: getTimePhase(state.worldTime.minuteOfDay),
      ember: { status: quests.ember.status, step: quests.ember.step },
      highland: { status: quests.highland.status, step: quests.highland.step },
      night: { status: quests.night.status, step: quests.night.step },
      hasLampOil: countItem(state.inventory, 'lamp-oil') > 0,
      lanternActive: state.life.lanternOilUntil > Date.now(),
      campCleared: isCampClearedNow(state),
      patrolVisited: countPatrolVisited(quests),
      wetlandVisited: state.wetland.visited,
      daily: state.daily,
      npcChoices: state.npcChoices,
      currentDay: state.worldTime.day,
      levels: {
        exploration: trackLevel(state.proficiency, 'exploration'),
        combat: trackLevel(state.proficiency, 'combat'),
        life: trackLevel(state.proficiency, 'life'),
      },
      wetlandProgress: {
        campCleared: state.wetland.campCleared,
        captainDefeated: state.wetland.captainDefeated,
      },
      materials: {
        lampOil: countItem(state.inventory, 'lamp-oil'),
        sunkenSand: countItem(state.inventory, 'sunken-sand'),
        starlightGrass: countItem(state.inventory, 'starlight-grass'),
      },
      craftedEquipment: hasCraftedEquipmentNow(state),
      claimedEvents: [...state.proficiency.claimedEvents],
      artisan: state.artisan,
      artisanItems: {
        'starlight-grass': countItem(state.inventory, 'starlight-grass'),
        'frostwood': countItem(state.inventory, 'frostwood'),
        'star-ore': countItem(state.inventory, 'star-ore'),
        'sunken-sand': countItem(state.inventory, 'sunken-sand'),
        'lamp-oil': countItem(state.inventory, 'lamp-oil'),
        'healing-potion': countItem(state.inventory, 'healing-potion'),
      },
      ...(npcId ? { mainline: getDialogueMainlineContext(npcId) } : {}),
    };
  }

  function isCampClearedNow(state: GameState = gameStore.getState()): boolean {
    return state.world.flags.campCleared === true || enemySystem.isCampCleared();
  }

  const QUEST_REWARD_TEXT: Record<QuestId, string> = {
    ember: '基础恢复药剂 ×2',
    highland: '灯油 ×1、基础恢复药剂 ×1',
    night: '基础恢复药剂 ×1、灯油 ×1',
  };

  function questTurnInFailureText(reason: string | undefined): string {
    if (reason === 'inventory-full') return '行囊已满，请腾出至少一个空位再交付。';
    if (reason === 'missing-materials') return '缺少交付所需的灯油。';
    if (reason === 'wrong-step') return '委托目标尚未完成。';
    return '当前无法交付这件委托。';
  }

  function handleAcceptQuest(id: QuestId): boolean {
    const state = gameStore.getState();
    const result = acceptQuest(state.quests, id, state.inventory);
    if (!result.ok) {
      audio.playDenied();
      if (result.reason === 'prerequisite-missing') {
        ui.toast('委托尚未解锁', '需要先完成前一件委托。', 'warn');
      }
      return false;
    }
    commitState('quest-accept', (current) => ({ ...current, quests: result.quests }));
    audio.playInteract();
    const nextTracker = getQuestTracker(result.quests, state.inventory);
    const objectiveLine = nextTracker ? `当前目标：${nextTracker.step}。` : '';
    ui.toast('接受委托', `已接取「${QUEST_TITLE[id]}」。${objectiveLine}按 L 可翻阅任务札记。`, 'good');
    hudTimer = 1;
    refreshQuestLogUI();
    updateHUDNow();
    void persistGame('接受委托', true);
    return true;
  }

  function handleTurnInQuest(id: QuestId): boolean {
    const state = gameStore.getState();
    const result = turnInQuest(state.quests, state.inventory, id);
    if (!result.ok) {
      audio.playDenied();
      ui.toast('无法交付委托', questTurnInFailureText(result.reason), 'warn');
      return false;
    }
    commitState('quest-turnin', (current) => ({
      ...current,
      quests: result.quests,
      inventory: result.inventory,
    }));
    awardProficiencyEvent(`quest:${id}`);
    audio.playEquip();
    const nextTracker = getQuestTracker(result.quests, result.inventory);
    const nextStep = describeNextStep(result.quests, nextTracker);
    ui.toast('委托完成', `「${QUEST_TITLE[id]}」已完成。奖励：${QUEST_REWARD_TEXT[id]}。${nextStep}`, 'good');
    hudTimer = 1;
    refreshQuestLogUI();
    updateHUDNow();
    void persistGame('完成委托', true);
    // Legacy commission completions map to mainline main-01..03 (no duplicate reward/XP).
    syncMainlineRuntime(true, '主线推进');
    return true;
  }

  const QUEST_TITLE: Record<QuestId, string> = {
    ember: '驿火重燃',
    highland: '高地驱扰',
    night: '夜巡星岚',
  };

  function executeDialogueAction(action: DialogueAction | null): boolean {
    if (!action) return true;
    if (action === 'accept-quest-ember') return handleAcceptQuest('ember');
    if (action === 'accept-quest-highland') return handleAcceptQuest('highland');
    if (action === 'accept-quest-night') return handleAcceptQuest('night');
    if (action === 'turnin-quest-ember') return handleTurnInQuest('ember');
    if (action === 'turnin-quest-highland') return handleTurnInQuest('highland');
    if (action === 'turnin-quest-night') return handleTurnInQuest('night');
    if (action === 'accept-daily-ferry-lamp') return handleAcceptDaily('ferry-lamp');
    if (action === 'accept-daily-shallow-sample') return handleAcceptDaily('shallow-sample');
    if (action === 'turnin-daily-ferry-lamp') return handleTurnInDailyFerryLamp();
    if (action === 'turnin-daily-shallow-sample') return handleTurnInShallowSample();
    if (action === 'npc-milestone:keeper') return handleNpcMilestoneAction('keeper');
    if (action === 'npc-milestone:artisan') return handleNpcMilestoneAction('artisan');
    if (action === 'npc-milestone:ranger') return handleNpcMilestoneAction('ranger');
    if (action === 'mainline-talk') return dialogueNpcId ? handleMainlineTalk(dialogueNpcId) : true;
    if (action === 'side-keeper') return handleMainlineSideTalk('keeper');
    if (action === 'side-ranger') return handleMainlineSideTalk('ranger');
    if (action === 'accept-artisan-side') return handleArtisanSide('accept');
    if (action === 'turnin-artisan-side') return handleArtisanSide('turnin');
    if (action === 'accept-artisan-commission') return handleArtisanCommission('accept');
    if (action === 'turnin-artisan-commission') return handleArtisanCommission('turnin');
    if (action.startsWith('gift-artisan:')) return handleArtisanGift(action.slice('gift-artisan:'.length));
    const npcChoice = parseNpcChoiceAction(action);
    if (npcChoice) return handleNpcChoiceAction(npcChoice.key, npcChoice.option);
    return true;
  }

  /** Keeps an open dialogue tree in sync when time/quest state changed underneath it. */
  function refreshOpenDialogueAfterStateChange(): void {
    if (!dialogueOpen || !dialogueNpcId) return;
    // While a player is mid-conversation the current node is kept stable; fresh
    // quest branches are built the next time the dialogue is opened.
  }

  function buildDialogueView() {
    if (!dialogueTree || !dialogueState || !dialogueNpcId) return null;
    const def = npcSystem.getNpc(dialogueNpcId);
    if (!def) return null;
    const node = getDialogueNode(dialogueTree, dialogueState);
    const choices = getVisibleDialogueChoices(dialogueTree, dialogueState).map((choice) => ({
      label: choice.label,
    }));
    return {
      npcId: def.id,
      speakerName: def.name,
      speakerRole: `${def.role} · ${def.epithet}`,
      text: getCurrentDialogueLine(dialogueTree, dialogueState),
      lineIndex: dialogueState.lineIndex,
      lineCount: node.lines.length,
      isLastLine: isAtLastDialogueLine(dialogueTree, dialogueState),
      showChoices: choices.length > 0,
      choices,
    };
  }

  function openDialogue(npcId: NpcId): void {
    if (mode !== 'playing' || overlays.isOpen()) return;
    if (!canOpenLifePanel()) {
      audio.playDenied();
      ui.toast('此刻无法交谈', '请先脱离战斗或完成当前动作。', 'warn');
      return;
    }
    const tree = buildDialogueTree(npcId, getDialogueContext(npcId));
    overlays.open('dialogue', npcId);
    tutorialRuntime.dialogueOpened = true;
    hideTutorialHintForOverlay();
    dialogueNpcId = npcId;
    dialogueTree = tree;
    dialogueState = createDialogueSession(tree);
    syncOverlayMirrors();
    npcSystem.setTalkingNpc(npcId);
    commitState('npc-talk', (current) => ({
      ...current,
      npcs: {
        talked: {
          ...current.npcs.talked,
          [npcId]: Math.min(1_000_000, (current.npcs.talked[npcId] ?? 0) + 1),
        },
      },
    }));
    input.setEnabled(false);
    input.clearTransient();
    input.releasePointerLock();
    hideInteractionPrompt();
    audio.playInteract();
    const view = buildDialogueView();
    if (view) ui.showDialogue(view);
    syncDialogueVoice();
    hudTimer = 1;
  }

  function closeDialogue(): void {
    if (overlays.top()?.kind !== 'dialogue') return;
    overlays.closeTop();
    syncOverlayMirrors();
    voice.stop();
    ui.hideDialogue();
    resumeAfterLifeOverlay();
    hudTimer = 1;
    updateHUDNow();
  }

  function handleDialogueAdvance(): void {
    if (overlays.top()?.kind === 'lore') {
      closeLore();
      return;
    }
    if (!dialogueTree || !dialogueState || overlays.top()?.kind !== 'dialogue') return;
    if (getVisibleDialogueChoices(dialogueTree, dialogueState).length > 0) return;
    const result = advanceDialogue(dialogueTree, dialogueState);
    dialogueState = result.state;
    executeDialogueAction(result.action);
    audio.playUiClick();
    if (result.done) {
      closeDialogue();
      return;
    }
    const view = buildDialogueView();
    if (view) ui.updateDialogue(view);
    syncDialogueVoice();
  }

  function handleDialogueChoice(choiceIndex: number): void {
    if (!dialogueTree || !dialogueState || overlays.top()?.kind !== 'dialogue') return;
    if (getVisibleDialogueChoices(dialogueTree, dialogueState).length === 0) return;
    const result = chooseDialogueOption(dialogueTree, dialogueState, choiceIndex);
    dialogueState = result.state;
    const actionSucceeded = executeDialogueAction(result.action);
    if (
      result.action &&
      (result.action.startsWith('turnin-') || result.action.startsWith('side-')) &&
      !actionSucceeded &&
      dialogueNpcId
    ) {
      // Failed turn-in (e.g. full bag) rolls the conversation back to the fresh
      // quest branch so the player never sees a false "thanks" line.
      dialogueTree = buildDialogueTree(dialogueNpcId, getDialogueContext(dialogueNpcId));
      dialogueState = createDialogueSession(dialogueTree);
    }
    audio.playUiClick();
    if (result.done) {
      closeDialogue();
      return;
    }
    const view = buildDialogueView();
    if (view) ui.updateDialogue(view);
    syncDialogueVoice();
  }

  function buildQuestLogEntries(): QuestLogEntryView[] {
    const state = gameStore.getState();
    const entries: QuestLogEntry[] = getQuestLogEntries(state.quests, state.inventory);
    const legacyEntries: QuestLogEntryView[] = entries.map((entry) => ({
      id: entry.id,
      title: entry.title,
      giver: entry.giver,
      status: entry.status,
      statusLabel: entry.statusLabel,
      stepLabel: entry.progress ? `${entry.objective} · ${entry.progress}` : entry.objective,
      objective: entry.objective,
      reward: QUEST_REWARD_TEXT[entry.id],
      progressText: entry.progress ?? '',
    }));
    const mv = getMainlineView(state.mainline);
    if (!mv.started && !mv.endingSeen) return legacyEntries;
    const mainlineEntry: QuestLogEntryView = {
      id: 'mainline',
      title: `主线 · ${mv.name}`,
      giver: '星岚驿 · 长夜有灯',
      status: mv.endingSeen ? 'completed' : 'active',
      statusLabel: mv.endingSeen ? '已完成' : '进行中',
      stepLabel: mv.endingSeen ? mv.detail : `${mv.objective} · ${mv.progressText}`,
      objective: mv.endingSeen ? mv.detail : `${mv.objective}。${mv.detail}`,
      reward: mv.rewardText,
      progressText: mv.progressText,
    };
    const entriesOut: QuestLogEntryView[] = [mainlineEntry];
    if (state.mainline.sideKeeperStage === 1) {
      entriesOut.push({
        id: 'side-keeper',
        title: '支线 · 岑岚的旧灯芯',
        giver: '岑岚',
        status: 'active',
        statusLabel: '进行中',
        stepLabel: `收集星辉草 ${Math.min(2, countItem(state.inventory, 'starlight-grass'))} / 2，交给岑岚`,
        objective: '采集星辉草 ×2，回星岚驿交给岑岚补编旧灯芯。',
        reward: '基础恢复药剂 ×1 · 生活熟练度',
        progressText: `星辉草 ${Math.min(2, countItem(state.inventory, 'starlight-grass'))} / 2`,
      });
    }
    if (state.mainline.sideRangerStage === 1) {
      entriesOut.push({
        id: 'side-ranger',
        title: '支线 · 云朔的北行路签',
        giver: '云朔',
        status: 'active',
        statusLabel: '进行中',
        stepLabel: `取得沉星砂 ${Math.min(1, countItem(state.inventory, 'sunken-sand'))} / 1，交给云朔`,
        objective: '在沉星渡湿地取得沉星砂 ×1，回星岚驿交给云朔做路签。',
        reward: '霜盐醒神饮 ×1 · 探索熟练度',
        progressText: `沉星砂 ${Math.min(1, countItem(state.inventory, 'sunken-sand'))} / 1`,
      });
    }
    return [...entriesOut, ...legacyEntries];
  }

  function refreshQuestLogUI(): void {
    if (!questLogOpen) return;
    ui.showQuestLog(buildQuestLogEntries());
  }

  // ======================= Phase 11: journal, cross-region commissions, tutorial =======================
  let journalOpen = false;
  let journalTab: 'journal' | 'commissions' = 'journal';
  let journalSyncTimer = 0;
  let wetlandNightSeen = false;
  let frostveilArrivedSeen = false;
  const frostveilWeatherSeen = new Set<string>();
  const crossReadyNotified = new Set<string>();
  let tutorialRuntime: TutorialContext = createTutorialContext();
  let tutorialActiveId: TutorialHintId | null = null;
  let tutorialHideAt = 0;
  let tutorialCooldownUntil = 0;

  function crossRegionContext(): CrossRegionContext {
    const state = gameStore.getState();
    return {
      wetlandVisited: state.wetland.visited,
      frostveilVisited: state.frostveil.visited || state.journal.unlocked.includes('region-frostveil'),
      frostveilObservatoryLit: state.frostveil.observatoryLit,
      frostveilRewardClaimed: state.frostveil.rewardClaimed,
      frostveilMirrorSolved: state.frostveil.mirrorSolved,
      inventory: state.inventory,
    };
  }

  function buildJournalPanelView(): JournalPanelView {
    const state = gameStore.getState();
    return {
      activeTab: journalTab,
      journal: getJournalView(state.journal),
      cross: getCrossRegionView(state.crossRegion, crossRegionContext()),
    };
  }

  function refreshJournalPanel(): void {
    if (!journalOpen) return;
    ui.updateJournal(buildJournalPanelView());
  }

  /** Merges state-derived journal entries; announce=false is used on load/open. */
  function syncJournalFromState(announce = true): string[] {
    const state = gameStore.getState();
    const derived = deriveJournalUnlocks({
      wetland: { visited: state.wetland.visited, loreRead: state.wetland.loreRead },
      frostveil: state.frostveil,
      npcsTalked: state.npcs.talked,
      claimedEvents: state.proficiency.claimedEvents,
      crossRegionCompleted: state.crossRegion.completed,
      runtime: {
        wetlandNight: wetlandNightSeen,
        frostveilWeatherSeen: [...frostveilWeatherSeen],
        frostveilArrived: frostveilArrivedSeen,
      },
    });
    const result = updateJournal(state.journal, derived);
    if (result.unlockedNow.length > 0) {
      commitState('journal-unlock', (current) => ({ ...current, journal: result.journal }));
      if (announce) {
        for (const id of result.unlockedNow) {
          ui.toast(journalToastTitle(id), '按 V 翻开旅者见闻录查看。', 'good');
        }
      }
      refreshJournalPanel();
    }
    return result.unlockedNow;
  }

  function observeJournalRuntime(): void {
    if (mode !== 'playing' || overlays.size() > 0) return;
    const state = gameStore.getState();
    if (currentBiome === 'wetland' && getTimePhase(state.worldTime.minuteOfDay) === 'night') {
      wetlandNightSeen = true;
    }
    if (currentBiome === 'frostveil') {
      frostveilArrivedSeen = true;
      if (activeWeatherKind === 'cold-wind' || activeWeatherKind === 'salt-dust') {
        frostveilWeatherSeen.add(activeWeatherKind);
      }
    }
  }

  function syncCrossRegionNotices(): void {
    const state = gameStore.getState();
    const view = getCrossRegionView(state.crossRegion, crossRegionContext());
    for (const quest of view.quests) {
      if (quest.status === 'ready') {
        if (!crossReadyNotified.has(quest.id)) {
          crossReadyNotified.add(quest.id);
          ui.toast(
            `委托可交付 · ${quest.title}`,
            `回星岚驿找${quest.giverName}交付。`,
            'good',
          );
          audio.playUiClick();
        }
      } else if (quest.status !== 'completed') {
        crossReadyNotified.delete(quest.id);
      }
    }
    refreshJournalPanel();
  }

  function primeCrossRegionNotices(): void {
    crossReadyNotified.clear();
    const state = gameStore.getState();
    const view = getCrossRegionView(state.crossRegion, crossRegionContext());
    for (const quest of view.quests) {
      if (quest.status === 'ready' || quest.status === 'completed') crossReadyNotified.add(quest.id);
    }
  }

  function syncExplorationProgress(dt: number): void {
    journalSyncTimer += dt;
    if (journalSyncTimer < 0.5) return;
    journalSyncTimer = 0;
    observeJournalRuntime();
    syncJournalFromState(true);
    syncCrossRegionNotices();
  }

  function openJournal(tab: 'journal' | 'commissions' = journalTab): void {
    if (mode !== 'playing' || overlays.isOpen()) return;
    if (!canOpenLifePanel()) {
      audio.playDenied();
      ui.toast('此刻无法翻阅见闻录', '请先脱离战斗或完成当前动作。', 'warn');
      return;
    }
    journalTab = tab;
    overlays.open('journal');
    syncOverlayMirrors();
    input.setEnabled(false);
    input.clearTransient();
    input.releasePointerLock();
    hideInteractionPrompt();
    hideTutorialHintForOverlay();
    audio.playUiClick();
    syncJournalFromState(false);
    ui.showJournal(buildJournalPanelView());
  }

  function closeJournal(): void {
    if (overlays.top()?.kind !== 'journal') return;
    overlays.closeTop();
    syncOverlayMirrors();
    ui.hideJournal();
    resumeAfterLifeOverlay();
    hudTimer = 1;
  }

  function handleJournalRead(id: string): void {
    const state = gameStore.getState();
    if (!state.journal.unread.includes(id)) return;
    commitState('journal-read', (current) => ({
      ...current,
      journal: markJournalRead(current.journal, id),
    }));
    audio.playUiClick();
    refreshJournalPanel();
  }

  function handleCrossRegionAction(id: string, action: 'accept' | 'turnin'): void {
    const state = gameStore.getState();
    const ctx = crossRegionContext();
    const quest = CROSS_REGION_MAP.get(id as CrossRegionId);
    if (action === 'accept') {
      const result = acceptCrossRegion(state.crossRegion, id, ctx);
      if (!result.ok) {
        audio.playDenied();
        const text =
          result.reason === 'already-accepted'
            ? '这项委托已经接取了。'
            : result.reason === 'already-completed'
              ? '这项委托已经完成过了。'
              : '继续探索三域后，也许会有人向你提起这件事。';
        ui.toast('暂无法接取委托', text, 'warn');
        return;
      }
      commitState('cross-accept', (current) => ({ ...current, crossRegion: result.crossRegion }));
      audio.playUiClick();
      ui.toast(`驿使委托已接取 · ${quest?.title ?? '委托'}`, quest?.objective ?? '', 'good');
      syncCrossRegionNotices();
      refreshJournalPanel();
      void persistGame('接取委托', false);
      return;
    }
    const result = turnInCrossRegion(state.crossRegion, id, state.inventory, ctx);
    if (!result.ok) {
      audio.playDenied();
      const text =
        result.reason === 'already-completed'
          ? '这份委托已经交付过了，不会重复发放奖励。'
          : result.reason === 'not-accepted'
            ? '请先接取这项委托。'
            : result.reason === 'inventory-full'
              ? '行囊已满，请先腾出一格再交付。'
              : '交付所需的条件或材料还没有齐备。';
      ui.toast('暂无法交付委托', text, 'warn');
      refreshJournalPanel();
      return;
    }
    commitState('cross-turnin', (current) => ({
      ...current,
      inventory: result.inventory,
      crossRegion: result.crossRegion,
    }));
    if (result.xpEvent) awardProficiencyEvent(result.xpEvent, false);
    // Completed commissions unlock their bond entry; suppress the extra toast
    // because the completion toast below already names the journal.
    syncJournalFromState(false);
    syncCrossRegionNotices();
    audio.playUiClick();
    ui.toast(
      `委托完成 · ${quest?.title ?? '委托'}`,
      `获得 ${quest?.rewardText ?? '奖励'} · ${quest?.xpLabel ?? ''}。见闻录已记下新的一页。`,
      'good',
    );
    refreshJournalPanel();
    hudTimer = 1;
    void persistGame('交付委托', true);
  }

  function hideTutorialHintForOverlay(): void {
    if (tutorialActiveId === null) return;
    tutorialActiveId = null;
    tutorialCooldownUntil = performance.now() + 2200;
    ui.hideTutorialHint();
  }

  function dismissTutorialHint(): void {
    tutorialActiveId = null;
    tutorialCooldownUntil = performance.now() + 2400;
    ui.hideTutorialHint();
  }

  function disableTutorialHints(): void {
    commitState('tutorial-disable', (current) => ({
      ...current,
      tutorial: setTutorialEnabled(current.tutorial, false),
    }));
    ui.setTutorialEnabled(false);
    dismissTutorialHint();
    void persistGame('关闭旅途提示', false);
  }

  function toggleTutorialHints(): boolean {
    const state = gameStore.getState();
    const next = !state.tutorial.enabled;
    commitState('tutorial-toggle', (current) => ({
      ...current,
      tutorial: setTutorialEnabled(current.tutorial, next),
    }));
    ui.setTutorialEnabled(next);
    if (!next) {
      dismissTutorialHint();
    } else {
      tutorialCooldownUntil = performance.now() + 1800;
    }
    void persistGame(next ? '开启旅途提示' : '关闭旅途提示', false);
    return next;
  }

  function showTutorialHintById(id: TutorialHintId, force = false): boolean {
    const hint = TUTORIAL_HINT_MAP.get(id);
    const state = gameStore.getState();
    if (!hint || !state.tutorial.enabled) return false;
    if (!force && state.tutorial.seen.includes(id)) return false;
    if (!state.tutorial.seen.includes(id)) {
      commitState('tutorial-seen', (current) => ({
        ...current,
        tutorial: markTutorialSeen(current.tutorial, id),
      }));
    }
    tutorialActiveId = id;
    tutorialHideAt = performance.now() + 9000;
    ui.showTutorialHint(tutorialHintView(hint));
    return true;
  }

  function tickTutorial(dt: number): void {
    const now = performance.now();
    const state = gameStore.getState();
    tutorialRuntime.elapsed += dt;
    tutorialRuntime.gatheredCount = state.life.totalGathered;
    tutorialRuntime.journalUnlockedCount = state.journal.unlocked.length;
    if (!state.tutorial.enabled) {
      if (tutorialActiveId !== null) dismissTutorialHint();
      return;
    }
    if (tutorialActiveId !== null) {
      if (now >= tutorialHideAt) {
        // Phase 15-A: an auto-hidden note waits much longer before the next
        // one so notes never chain back-to-back across the screen.
        tutorialActiveId = null;
        tutorialCooldownUntil = now + 16000;
        ui.hideTutorialHint();
      }
      return;
    }
    // Phase 15-A: never pop a note mid-channel, while dead, or under threat.
    if (gatherState || restState || playerRespawnTimer > 0 || activeInteraction?.inCombatThreat) return;
    tutorialRuntime.anyPrompt = promptVisible && activeInteraction !== null;
    tutorialRuntime.promptKind = activeInteraction?.kind ?? null;
    const cooldown = Math.max(0, (tutorialCooldownUntil - now) / 1000);
    const hint = pickTutorialHint(state.tutorial, tutorialRuntime, null, cooldown);
    if (!hint) return;
    commitState('tutorial-seen', (current) => ({
      ...current,
      tutorial: markTutorialSeen(current.tutorial, hint.id),
    }));
    tutorialActiveId = hint.id;
    tutorialHideAt = now + 6500;
    ui.showTutorialHint(tutorialHintView(hint));
    void persistGame('旅途提示', false);
  }

  function resetTutorialRuntime(): void {
    tutorialRuntime = createTutorialContext();
    tutorialActiveId = null;
    tutorialHideAt = 0;
    tutorialCooldownUntil = 0;
    ui.hideTutorialHint();
  }

  let questSyncAccumulator = 0;

  function handleQuestEvents(events: readonly string[], quests: GameState['quests']): void {
    for (const event of events) {
      if (event === 'ember-became-craftable') {
        ui.toast('材料齐备', '前往星岚工坊制作 1 瓶灯油。', 'good');
      } else if (event === 'ember-became-deliverable') {
        ui.toast('灯油已完成', '把灯油交给驿火旁的岑岚。', 'good');
      } else if (event === 'highland-return') {
        ui.toast('营地已肃清', '回星岚驿向岑岚复命。', 'good');
        void persistGame('营地肃清', false);
      } else if (event === 'night-patrol-start') {
        ui.toast('夜巡开始', '提灯亮着，沿星道巡查广场、东林与镜池三处。', 'good');
      } else if (event.startsWith('patrol-')) {
        const siteId = event.slice('patrol-'.length);
        if ((PATROL_SITE_IDS as readonly string[]).includes(siteId)) {
          const site = PATROL_SITES[siteId as keyof typeof PATROL_SITES];
          const visited = countPatrolVisited(quests);
          ui.toast(`已巡查 · ${site.name}`, `夜巡进度 ${visited}/3。`, 'good');
        }
      } else if (event === 'night-all-patrolled') {
        ui.toast('三处已巡完', '回星岚驿向云朔复命。', 'good');
        void persistGame('夜巡完成', false);
      }
    }
    if (events.length > 0) hudTimer = 1;
  }

  /**
   * Projects world state (bag contents, night phase, lantern, patrol position,
   * camp clear) into the pure quest state machine. Called on a 5 Hz budget
   * during active exploration and explicitly after key state transitions.
   */
  function syncQuestWorld(force = false): void {
    if (mode !== 'playing') return;
    if (!force && (overlays.size() > 0 || playerRespawnTimer > 0)) return;
    const state = gameStore.getState();
    const ctx: QuestWorldContext = {
      inventory: state.inventory,
      phase: getTimePhase(state.worldTime.minuteOfDay),
      lanternActive: getLanternBoost() > 0,
      x: player.position.x,
      z: player.position.z,
      campCleared: isCampClearedNow(state),
    };
    const result = advanceQuestState(state.quests, ctx);
    if (!result.changed) return;
    commitState('quest-world-sync', (current) => ({ ...current, quests: result.quests }));
    handleQuestEvents(result.events, result.quests);
  }

  function openQuestLog(): void {
    if (mode !== 'playing' || overlays.isOpen()) return;
    if (!canOpenLifePanel()) {
      audio.playDenied();
      ui.toast('此刻无法翻看札记', '请先脱离战斗或完成当前动作。', 'warn');
      return;
    }
    overlays.open('questLog');
    syncOverlayMirrors();
    hideTutorialHintForOverlay();
    input.setEnabled(false);
    input.clearTransient();
    input.releasePointerLock();
    hideInteractionPrompt();
    audio.playUiClick();
    refreshQuestLogUI();
  }

  function closeQuestLog(): void {
    if (overlays.top()?.kind !== 'questLog') return;
    overlays.closeTop();
    syncOverlayMirrors();
    ui.hideQuestLog();
    resumeAfterLifeOverlay();
  }

  function beginCraft(recipeId: string): void {
    if (stationOpenId !== 'workbench' || craftingState || enhancingState) return;
    stationTab = 'craft';
    const recipe = getRecipeDefinition(recipeId);
    if (!recipe) return;
    const state = gameStore.getState();
    if (!isRecipeUnlocked(recipe, trackLevel(state.proficiency, 'life'))) {
      stationFeedback = {
        text: `「${recipe.name}」需要生活熟练度 Lv.${recipe.unlock?.level ?? 10} 解锁（当前 Lv.${trackLevel(state.proficiency, 'life')}）。`,
        tone: 'warn',
      };
      audio.playDenied();
      refreshStationUI();
      return;
    }
    const check = checkCraft(state.inventory, recipe);
    if (!check.ok) {
      stationFeedback = describeCraftFailure(state.inventory, recipe);
      audio.playDenied();
      refreshStationUI();
      return;
    }
    craftingState = { recipeId, elapsed: 0, duration: recipe.craftTimeMs / 1000 };
    stationFeedback = { text: `正在制作：${recipe.name}…`, tone: 'normal' };
    stationUiTimer = 1;
    audio.playUiClick();
    refreshStationUI();
  }

  function finishCraft(recipeId: string): void {
    craftingState = null;
    const recipe = getRecipeDefinition(recipeId);
    if (!recipe) {
      stationFeedback = { text: '配方不存在，制作已取消。', tone: 'warn' };
      refreshStationUI();
      return;
    }
    const state = gameStore.getState();
    const result = craftItem(state.inventory, recipe);
    if (!result.ok) {
      stationFeedback = describeCraftFailure(state.inventory, recipe);
      audio.playDenied();
      refreshStationUI();
      return;
    }
    const outputDef = getItemDefinition(recipe.output.itemId);
    const craftedEquipment = outputDef?.category === 'equipment';
    commitState('craft-complete', (current) => ({
      ...current,
      inventory: result.inventory,
      life: { ...current.life, crafts: current.life.crafts + 1 },
      artisan: onArtisanCrafted(current.artisan),
      world: craftedEquipment
        ? { flags: { ...current.world.flags, craftedEquipment: true } }
        : current.world,
    }));
    stationFeedback = {
      text: `制作完成：${outputDef?.name ?? recipe.output.itemId} ×${recipe.output.count}，已放入行囊。`,
      tone: 'good',
    };
    audio.playCraft();
    ui.toast('制作完成', `${outputDef?.name ?? '物品'} 已放入行囊。`, 'good');
    awardProficiencyEvent('craft');
    hudTimer = 1;
    updateHUDNow();
    refreshStationUI();
    void persistGame('制作完成', true);
  }

  function beginEnhance(itemId: string): void {
    if (stationOpenId !== 'workbench' || craftingState || enhancingState) return;
    stationTab = 'enhance';
    const state = gameStore.getState();
    const check = checkEnhanceEquipment(state.inventory, state.equipmentUpgrades, itemId);
    const def = getItemDefinition(itemId);
    if (!check.ok) {
      let text = '当前无法强化这件装备。';
      if (check.reason === 'missing-materials') {
        const parts = check.missing.map((entry) => {
          const ingDef = getItemDefinition(entry.itemId);
          return `${ingDef?.name ?? entry.itemId} 还差 ${entry.need - entry.have}`;
        });
        text = `材料不足：${parts.join('、')}；材料未扣除。`;
      } else if (check.reason === 'max-upgrade') {
        text = `${def?.name ?? '装备'}已强化至 +3 上限。`;
      } else if (check.reason === 'not-owned') {
        text = '需要先拥有这件装备才能强化。';
      }
      stationFeedback = { text, tone: 'warn' };
      audio.playDenied();
      refreshStationUI();
      return;
    }
    const currentLevel = getEquipmentUpgradeLevel(state.equipmentUpgrades, itemId);
    const rule = getEquipmentUpgradeRule(currentLevel);
    if (!rule) return;
    enhancingState = { itemId, targetLevel: rule.level, elapsed: 0, duration: rule.durationMs / 1000 };
    stationFeedback = { text: `正在强化：${def?.name ?? itemId} → +${rule.level}…`, tone: 'normal' };
    stationUiTimer = 1;
    audio.playUiClick();
    refreshStationUI();
  }

  function finishEnhance(itemId: string): void {
    enhancingState = null;
    const state = gameStore.getState();
    const def = getItemDefinition(itemId);
    const result = enhanceEquipment(state.inventory, state.equipmentUpgrades, itemId);
    if (!result.ok) {
      let text = '强化未完成，材料未扣除。';
      if (result.reason === 'missing-materials') text = '材料不足，强化已取消。';
      else if (result.reason === 'max-upgrade') text = '已达强化上限 +3。';
      stationFeedback = { text, tone: 'warn' };
      audio.playDenied();
      refreshStationUI();
      return;
    }
    commitState('enhance-complete', (current) => ({
      ...current,
      inventory: result.inventory,
      equipmentUpgrades: result.upgrades,
      world: { flags: { ...current.world.flags, craftedEquipment: true } },
    }));
    syncEquipmentStats(true);
    stationFeedback = {
      text: `强化完成：${def?.name ?? itemId} +${result.level}，新增属性已即时生效。`,
      tone: 'good',
    };
    audio.playCraft();
    ui.toast(`强化完成 · ${def?.name ?? itemId} +${result.level}`, describeEquipmentStats(itemId, result.level).replace(/^装备：/, ''), 'good');
    hudTimer = 1;
    updateHUDNow();
    refreshInventoryUI();
    refreshStationUI();
    void persistGame('强化完成', true);
  }

  function updateStationOverlay(dt: number): void {
    if (craftingState) craftingState.elapsed += dt;
    if (enhancingState) enhancingState.elapsed += dt;
    const activeElapsed = craftingState?.elapsed ?? enhancingState?.elapsed ?? 0;
    const activeDuration = craftingState?.duration ?? enhancingState?.duration ?? 1;
    const progress = craftingState || enhancingState ? Math.min(1, activeElapsed / Math.max(0.01, activeDuration)) : 0;
    character.group.position.copy(player.position);
    character.group.rotation.y = player.facingYaw;
    character.update(
      worldTime,
      dt,
      { speed: 0, verticalVelocity: 0, grounded: true, sprinting: false, moving: false },
      craftingState || enhancingState ? { kind: 'craft', progress, comboIndex: 0 } : null,
      { weaponDrawn: false, lanternBoost: getLanternBoost() },
    );
    cameraController.update(dt, player.position, world.colliders);
    audio.update(worldTime, dt, { speed: 0, grounded: true, sprinting: false, wading: false });
    if (craftingState || enhancingState) {
      stationUiTimer += dt;
      if (stationUiTimer >= 0.07) {
        stationUiTimer = 0;
        refreshStationUI();
      }
      if (craftingState && craftingState.elapsed >= craftingState.duration) {
        finishCraft(craftingState.recipeId);
      } else if (enhancingState && enhancingState.elapsed >= enhancingState.duration) {
        finishEnhance(enhancingState.itemId);
      }
    }
  }

  function canStartLifeAction(): boolean {
    return (
      mode === 'playing' &&
      overlays.size() === 0 &&
      !gatherState &&
      !restState &&
      !craftingState &&
      !enhancingState &&
      playerRespawnTimer <= 0 &&
      playerCombat.phase === 'idle'
    );
  }

  function facePoint(x: number, z: number): void {
    const dx = x - player.position.x;
    const dz = z - player.position.z;
    if (Math.hypot(dx, dz) > 0.001) {
      player.facingYaw = Math.atan2(-dx, -dz);
    }
  }

  function startGather(nodeId: string): void {
    if (!canStartLifeAction()) return;
    const def = getResourceNodeDefinition(nodeId);
    if (!def) return;
    const state = gameStore.getState();
    const now = Date.now();
    if (!isResourceNodeReady(state.life.depletedNodes, nodeId, now)) return;
    // Up-front capacity check avoids starting a channel that cannot finish;
    // finishGather re-validates transactionally against the latest inventory.
    const preview = addItem(state.inventory, def.itemId, def.yieldCount);
    if (!preview.ok) {
      audio.playDenied();
      ui.toast('背包已满', '行囊里没有空位放下采集到的材料。', 'warn');
      return;
    }
    facePoint(def.x, def.z);
    const startAxes = input.getMoveAxes();
    gatherState = {
      nodeId,
      elapsed: 0,
      duration: def.gatherTime * getGatherDurationMultiplier(state.proficiency),
      // Residual movement keys held while pressing E must not cancel the channel.
      moveArmed: Math.hypot(startAxes.x, startAxes.z) < 0.05,
    };
    input.clearTransient();
    hideInteractionPrompt();
    // Phase 15-A: the gather hint must not sit on top of the channel / reward toast.
    if (tutorialActiveId === 'interact' || tutorialActiveId === 'gather') {
      tutorialActiveId = null;
      ui.hideTutorialHint();
    }
    audio.playGatherStart();
    hudTimer = 1;
  }

  function startRest(): void {
    if (!canStartLifeAction()) return;
    const def = getStationDefinition('rest');
    if (!def) return;
    facePoint(def.x, def.z);
    restState = { elapsed: 0, duration: 1.25 };
    input.clearTransient();
    hideInteractionPrompt();
    audio.playInteract();
    hudTimer = 1;
  }

  function finishGather(nodeId: string): void {
    const def = getResourceNodeDefinition(nodeId);
    gatherState = null;
    input.clearTransient();
    if (!def) return;
    const state = gameStore.getState();
    const now = Date.now();
    if (!isResourceNodeReady(state.life.depletedNodes, nodeId, now)) {
      hudTimer = 1;
      updateHUDNow();
      return;
    }
    const result = addItem(state.inventory, def.itemId, def.yieldCount);
    if (!result.ok) {
      audio.playDenied();
      ui.toast('背包已满', '没有空位放下这次采集的收获，节点仍留在原地。', 'warn');
      hudTimer = 1;
      updateHUDNow();
      drawMinimap(worldTime);
      updateInteractionPrompt();
      return;
    }
    const respawnAt = now + def.respawnSeconds * 1000;
    commitState('gather-complete', (current) => ({
      ...current,
      inventory: result.inventory,
      tutorial: markTutorialSeen(current.tutorial, 'gather'),
      life: {
        ...current.life,
        depletedNodes: { ...current.life.depletedNodes, [nodeId]: respawnAt },
        totalGathered: current.life.totalGathered + result.added,
      },
    }));
    // Phase 15-A: a successful harvest proves the player knows how to gather —
    // hide any lingering note, mark the gather note as learned and hold the
    // next auto note back so nothing stays on screen after the reward toast.
    tutorialActiveId = null;
    tutorialHideAt = 0;
    tutorialCooldownUntil = performance.now() + 4000;
    ui.hideTutorialHint();
    audio.playGatherComplete();
    const node = resourceSystem.getNode(nodeId);
    if (node) {
      showDamageAt(node.x, node.y + 1.05, node.z, `+${def.yieldCount} ${def.name}`, 'gain');
    }
    ui.toast(`采集 · ${def.name}`, `获得${def.name}×${def.yieldCount}，节点将在 ${def.respawnSeconds} 秒后重生。`, 'good');
    awardProficiencyEvent('gather');
    hudTimer = 1;
    minimapTimer = 1;
    updateHUDNow();
    drawMinimap(worldTime);
    updateInteractionPrompt();
    void persistGame(`采集${def.name}`, true);
  }

  function finishRest(): void {
    restState = null;
    input.clearTransient();
    player.stamina = player.maxStamina;
    player.exhausted = false;
    playerCombat.refillHp();
    commitState('rest-complete', (current) => ({
      ...current,
      life: { ...current.life, restCount: current.life.restCount + 1 },
      worldTime: advanceWorldTimeByGameMinutes(current.worldTime, REST_TIME_ADVANCE_MINUTES),
    }));
    lastWorldPhase = getTimePhase(gameStore.getState().worldTime.minuteOfDay);
    refreshDayNightEnvironment();
    audio.playRest();
    ui.playRestFlash();
    ui.toast(
      '驿火休憩',
      '生命与体力已完全恢复，时间流逝 2 个游戏小时；行囊、装备、采集状态与战斗进度已记入存档。',
      'good',
    );
    hudTimer = 1;
    minimapTimer = 1;
    updateHUDNow();
    drawMinimap(worldTime);
    updateInteractionPrompt();
    void persistGame('驿火休憩', true);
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
    kind: 'normal' | 'crit' | 'hurt' | 'dodge' | 'kill' | 'gain' = 'normal',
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
      getDerivedAttributes(),
      Math.random,
    );
    if (hits.length === 0) return;
    const anyCrit = hits.some((hit) => hit.critical);
    audio.playHit(anyCrit);
    // Phase 16-B: hit-stop / camera kick / impact FX scale with attack type, crit, rank and quality.
    const attackKind: AttackKind =
      spec.id === 'heavy' || spec === PLAYER_HEAVY_ATTACK
        ? 'heavy'
        : spec.id.toLowerCase().includes('counter')
          ? 'dodgeCounter'
          : 'light';
    if (attackKind === 'heavy') audio.playHitHeavy();
    if (attackKind === 'dodgeCounter') audio.playDodgeCounter();
    const anyKilled = hits.some((hit) => hit.killed);
    const fxSpec = hitImpactSpec(attackKind, anyCrit, anyKilled, 'normal', qualityProfileName);
    const firstHit = hits[0]!;
    combatFx.playHitImpact({ x: firstHit.x, y: firstHit.y, z: firstHit.z }, attackKind, anyCrit, fxSpec, 'moss');
    cameraImpulse.add(fxSpec.kick, 1);
    if (fxSpec.hitStop > 0) {
      hitStopRemaining = Math.max(hitStopRemaining, fxSpec.hitStop);
      hitStopPeak = Math.max(hitStopPeak, hitStopRemaining);
    }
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
    if (enemy.group === 'mainline' || enemy.role) {
      if (handleMainlineEnemyDefeated(enemy)) return;
    }
    const isMire = enemy.kind === 'mire-marauder';
    const isCaptain = enemy.kind === 'sentinel-captain';
    if (!isMire && !isCaptain) {
      const alreadyDefeated = gameStore.getState().combat.defeatedEnemies.includes(enemy.id);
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
      // First defeat per enemy ID pays one-time XP; repeat kills (after respawn)
      // pay the bounded repeatable reward.
      awardProficiencyEvent(alreadyDefeated ? 'combat:repeat-kill' : `enemy:${enemy.id}`);
      const killRank = rankForEnemy(enemy.role, enemy.kind);
      const killFx = combatFx.playEnemyDeathFx({ x: enemy.x, y: enemy.y, z: enemy.z }, enemy.kind, killRank);
      if (killFx.camera) cameraImpulse.add(cameraKickSpec(killFx.camera, qualityProfileName), 1);
      audio.playEnemyDeath();
      hudTimer = 1;
      return;
    }

    const kind = isMire ? 'mire-marauder' : 'sentinel-captain';
    const eventIds = getWetlandEnemyEventIds(kind);
    const before = gameStore.getState();
    // First-kill reward is determined by the persisted one-time event ledger,
    // not by combat.defeatedEnemies (which clears on respawn / load edge cases).
    const firstTime = !before.proficiency.claimedEvents.includes(eventIds.firstId);
    const drop = applyWetlandDailyDrop(before.wetland, before.inventory, before.worldTime.day, kind);
    const alreadyDefeated = before.combat.defeatedEnemies.includes(enemy.id);
    commitState('wetland-enemy-defeated', (state) => {
      const already = state.combat.defeatedEnemies.includes(enemy.id);
      return {
        ...state,
        combat: {
          ...state.combat,
          defeatedEnemies: already ? state.combat.defeatedEnemies : [...state.combat.defeatedEnemies, enemy.id],
          enemiesDefeated: state.combat.enemiesDefeated + (already ? 0 : 1),
        },
        inventory: drop.inventory,
        wetland: {
          ...drop.wetland,
          captainDefeated: drop.wetland.captainDefeated || isCaptain,
        },
      };
    });
    awardProficiencyEvent(firstTime ? eventIds.firstId : eventIds.repeatId, true);
    if (drop.grantedSunkenSand > 0) {
      ui.toast('战利品 · 沉星砂', `${enemy.name} · 沉星砂 ×${drop.grantedSunkenSand} 已放入行囊`, 'good');
    } else if (drop.inventoryFull) {
      ui.toast('行囊已满', '沉星砂掉落未领取，腾出空位后再次击败仍可补领。', 'warn');
    }
    if (firstTime && isCaptain) {
      ui.toast('哨兵队长已击败', '落星台灯匣已可开启（首次击败奖励已记录）。', 'good');
      void persistGame('首次击败哨兵队长', true);
    }
    if (alreadyDefeated) hudTimer = 1;
    const wetRank = rankForEnemy(enemy.role, enemy.kind);
    const wetTheme = themeForEnemy(enemy.kind, wetRank);
    const wetFx = combatFx.playEnemyDeathFx({ x: enemy.x, y: enemy.y, z: enemy.z }, enemy.kind, wetRank);
    if (wetFx.camera) cameraImpulse.add(cameraKickSpec(wetFx.camera, qualityProfileName), 1);
    if (wetRank === 'elite') audio.playEliteDeath(wetTheme);
    audio.playEnemyDeath();
    hudTimer = 1;
  }

  function handleCampCleared(group: 'old-camp' | 'wetland-camp' = 'old-camp'): void {
    if (group === 'wetland-camp') {
      commitState('wetland-camp-cleared', (state) => ({
        ...state,
        wetland: { ...state.wetland, campCleared: true },
      }));
      audio.playCampCleared();
      ui.toast('湿地营地已肃清', '残哨散尽，沉星营地旧箱已可开启；营地敌人仍会在重置后重生。', 'good');
      awardProficiencyEvent('camp:wetland:cleared', true);
      hudTimer = 1;
      void persistGame('湿地营地已肃清', true);
      return;
    }
    commitState('camp-cleared', (state) => ({
      ...state,
      world: { flags: { ...state.world.flags, campCleared: true } },
      combat: { ...state.combat, playerHp: playerCombat.hp },
    }));
    syncQuestWorld(true);
    audio.playCampCleared();
    ui.toast('营地已肃清', '残火渐息，这片高地的星光重新安静下来。', 'good');
    awardProficiencyEvent('camp:cleared');
    hudTimer = 1;
    void persistGame('营地已肃清', true);
  }

  function applyPlayerDamage(damage: number, sourceX: number, sourceZ: number): PlayerDamageResult {
    // Defense from the shared attribute pipeline mitigates incoming damage
    // (base defense 6, ward charm +3 => 14 damage becomes 11 vs 10).
    const attrs = getDerivedAttributes();
    const mitigated = Math.max(1, Math.round(mitigateDamage(damage, attrs.defense)));
    const result = playerCombat.takeDamage(
      mitigated,
      sourceX,
      sourceZ,
      player.position.x,
      player.position.z,
    );
    if (result.dodged) showPlayerStatusText('闪避', 'dodge');
    else if (result.applied && (gatherState || restState)) cancelLifeChannel();
    return result;
  }

  function handlePlayerDeath(): void {
    if (playerRespawnTimer > 0) return;
    playerRespawnTimer = 1.9;
    bossVoiceCue = null;
    if (bossCinematic) endBossDefeatCinematic();
    cancelLifeChannel();
    input.clearTransient();
    ui.toast('星辉护佑', '你倒下了。星辉会把你带回星岚驿广场。', 'warn');
    hudTimer = 1;
    minimapTimer = 1;
  }

  function respawnAfterDeath(): void {
    playerRespawnTimer = 0;
    closeLifePanels();
    cameraImpulse.reset();
    hitStopRemaining = 0;
    bossVoiceCue = null;
    resetQaView(START_POSITION.x, START_POSITION.z, START_POSITION.yaw);
    player.stamina = player.maxStamina;
    player.exhausted = false;
    playerCombat.revive(Math.round(playerCombat.maxHp * 0.6));
    enemySystem.resetAll();
    // Mainline elites/bosses respawn fresh at full HP after a player death.
    syncMainlineSpawns(true);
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

  function getFirstHourGuidance(state: ReturnType<typeof gameStore.getState>) {
    const px = player.position.x;
    const pz = player.position.z;
    if (isInsideFrostveil(px, pz, 2) || pz < -64) return null;
    const inWetlandRect =
      px >= WETLAND_BOUNDS.minX && px <= WETLAND_BOUNDS.maxX &&
      pz >= WETLAND_BOUNDS.minZ && pz <= WETLAND_BOUNDS.maxZ;
    const inWetlandCorridor =
      px >= WETLAND_BOUNDS.corridorMinX && px <= WETLAND_BOUNDS.corridorMaxX &&
      pz >= WETLAND_BOUNDS.corridorMinZ && pz <= WETLAND_BOUNDS.corridorMaxZ;
    if (inWetlandRect || inWetlandCorridor) return null;
    const npcPositions: Partial<Record<NpcId, { x: number; z: number }>> = {};
    for (const npc of npcSystem.getNpcs()) {
      npcPositions[npc.id as NpcId] = { x: npc.x, z: npc.z };
    }
    const now = Date.now();
    const nodes = resourceSystem.getNodes().map((node) => ({
      id: node.id,
      itemId: node.itemId,
      x: node.x,
      z: node.z,
      ready: isResourceNodeReady(state.life.depletedNodes, node.id, now),
    }));
    return resolveQuestGuidance({
      playerX: px,
      playerZ: pz,
      inXinglan: true,
      quests: state.quests,
      inventory: state.inventory,
      nodes,
      npcPositions,
    });
  }

  type CompassObjective = MinimapObjective & { label?: string };
  const OBJECTIVE_SOURCE_LABELS: Record<MinimapObjective['source'], string> = {
    daily: '今日委托',
    'main-quest': '当前目标',
    'gate-beacon': '星辉信标',
    gate: '星门',
    none: '',
  };

  function computeMinimapObjective(): CompassObjective {
    const state = gameStore.getState();
    const npcPositions: Partial<Record<NpcId, { x: number; z: number }>> = {};
    for (const npc of npcSystem.getNpcs()) {
      npcPositions[npc.id as NpcId] = { x: npc.x, z: npc.z };
    }
    const base = resolveMinimapObjective({
      playerX: player.position.x,
      playerZ: player.position.z,
      activatedBeacons: progress.activatedBeacons,
      gateCompleted: progress.gateCompleted,
      daily: state.daily,
      currentDay: state.worldTime.day,
      wetlandVisited: state.wetland.visited,
      npcPositions,
    });
    if (base.source === 'daily') {
      return { ...base, label: OBJECTIVE_SOURCE_LABELS[base.source] };
    }
    if (state.mainline.started) {
      const mainGuide = getMainlineGuidanceNow(state);
      if (mainGuide) {
        return {
          source: 'main-quest',
          targetId: mainGuide.targetId,
          x: mainGuide.x,
          z: mainGuide.z,
          label: mainGuide.label,
        };
      }
    }
    const guidance = getFirstHourGuidance(state);
    if (guidance) {
      return {
        source: 'main-quest',
        targetId: guidance.targetId,
        x: guidance.x,
        z: guidance.z,
        label: guidance.label,
      };
    }
    return { ...base, label: OBJECTIVE_SOURCE_LABELS[base.source] };
  }

  /**
   * Phase 15-A: one compact HUD compass pointing at the same nearest objective
   * the minimap rim arrow uses. Hidden when the objective is within 2.5 m.
   */
  function updateObjectiveCompass(): void {
    const hidden = { visible: false, angle: 0, label: '', distanceText: '' };
    if (mode !== 'playing' || overlays.size() > 0) {
      ui.updateObjectiveCompass(hidden);
      return;
    }
    const objective = computeMinimapObjective();
    if (objective.x === null || objective.z === null) {
      ui.updateObjectiveCompass(hidden);
      return;
    }
    const dx = objective.x - player.position.x;
    const dz = objective.z - player.position.z;
    const distance = Math.hypot(dx, dz);
    if (!Number.isFinite(distance) || distance < 2.5) {
      ui.updateObjectiveCompass(hidden);
      return;
    }
    const fx = -Math.sin(cameraController.yaw);
    const fz = -Math.cos(cameraController.yaw);
    const angle = Math.atan2(fx * dz - fz * dx, fx * dx + fz * dz);
    ui.updateObjectiveCompass({
      visible: true,
      angle,
      label: objective.label || OBJECTIVE_SOURCE_LABELS[objective.source],
      distanceText: `约 ${Math.max(1, Math.round(distance))} m`,
    });
  }

  /** Phase 15-A: readable screen-space nameplates above the three Xinglan NPCs. */
  function updateNpcNameplatesNow(): void {
    const show = mode === 'playing' && overlays.size() === 0;
    const plates = npcSystem.getNpcs().map((npc) => {
      if (!show) return { id: npc.id, name: npc.name, role: npc.role, x: 0, y: 0, visible: false };
      const dist = Math.hypot(npc.x - player.position.x, npc.z - player.position.z);
      if (dist > 24) return { id: npc.id, name: npc.name, role: npc.role, x: 0, y: 0, visible: false };
      const projected = projectToScreen(npc.x, walkableHeightAt(npc.x, npc.z) + 2.5, npc.z);
      const onScreen = projected.visible &&
        projected.x > 24 && projected.x < window.innerWidth - 24 &&
        projected.y > 24 && projected.y < window.innerHeight - 24;
      return { id: npc.id, name: npc.name, role: npc.role, x: projected.x, y: projected.y, visible: onScreen };
    });
    ui.updateNpcNameplates(plates);
  }

  function drawMinimap(time: number): void {
    const objective = computeMinimapObjective();
    const objectiveX = objective.x;
    const objectiveZ = objective.z;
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

  /**
   * Phase 04-C unified E-key interaction resolution. Every interactable enters
   * the same candidate list and goes through resolveInteractionTarget(); the
   * HUD prompt and handleInteract() both use the returned single target.
   */
  function findInteractionTarget(): DebugInteraction | null {
    const state = gameStore.getState();
    const px = player.position.x;
    const pz = player.position.z;
    const candidates: InteractionCandidate[] = [];
    const push = (
      kind: InteractionCandidate['kind'],
      id: string,
      x: number,
      z: number,
      radius: number,
      text: string,
      enabled = true,
      distanceScale = 1,
    ): void => {
      candidates.push(
        createInteractionCandidate({
          kind,
          id,
          x,
          z,
          radius,
          distance: Math.hypot(px - x, pz - z) * distanceScale,
          text,
          enabled,
        }),
      );
    };

    for (const beacon of BEACONS) {
      const active = isBeaconActivated(progress, beacon.id);
      push('beacon', beacon.id, beacon.x, beacon.z, beacon.interactRadius, `唤醒 · ${beacon.name}`, !active);
    }

    const mainlineNow = state.mainline;
    if (!progress.gateCompleted || mainlineNow.started || mainlineNow.endingSeen) {
      const remaining = GATE_BEACON_COUNT - getActivatedBeaconCount(progress);
      let gateText = remaining === 0 ? '触碰 · 星门' : `触碰 · 星门（还需 ${remaining} 座星标）`;
      if (mainlineNow.endingSeen) gateText = '触碰 · 星门（长夜有灯 · 可继续探索）';
      else if (mainlineNow.activeTaskId === 'main-15') gateText = '触碰 · 星门 · 完成守夜仪式';
      else if (mainlineNow.activeTaskId === 'main-14') gateText = '触碰 · 星门（守夜残影挡在门前）';
      push(
        'gate',
        ASTRAL_GATE.id,
        ASTRAL_GATE.x,
        ASTRAL_GATE.z,
        ASTRAL_GATE.interactRadius,
        gateText,
      );
    }

    const depletedNodes = state.life.depletedNodes;
    const now = Date.now();
    for (const node of RESOURCE_NODES) {
      const ready = isResourceNodeReady(depletedNodes, node.id, now);
      push('resource', node.id, node.x, node.z, node.interactRadius, `采集 · ${node.name}`, ready);
    }

    for (const chest of WETLAND_CHESTS) {
      if (state.wetland.openedChests.includes(chest.key)) {
        push('chest', chest.id, chest.x, chest.z, 2.15, `开启 · ${chest.name}`, false);
        continue;
      }
      const access = canOpenWetlandChest(chest, state.wetland);
      push(
        'chest',
        chest.id,
        chest.x,
        chest.z,
        2.15,
        access.allowed ? `开启 · ${chest.name}` : `查看 · ${chest.name}（未解锁）`,
      );
    }

    for (const station of LIFE_STATIONS) {
      push(
        station.kind === 'workbench' ? 'workbench' : 'rest',
        station.id,
        station.x,
        station.z,
        station.interactRadius,
        station.prompt,
        true,
        // Phase 10-B (KI-45): station prompts win when an NPC schedule anchor
        // overlaps the ember/workbench approach spot at dusk/night.
        station.kind === 'rest' ? 0.68 : 0.9,
      );
    }

    for (const npc of npcSystem.getNpcs()) {
      push('npc', npc.id, npc.x, npc.z, npc.interactRadius, `交谈 · ${npc.name}（${npc.role}）`);
    }

    for (const entry of LORE_ENTRIES) {
      push('lore', entry.id, entry.x, entry.z, entry.radius, `细看 · ${entry.title}`);
    }

    const daily = normalizeDaily(state.daily, state.worldTime.day);
    const ferryStatus = getFerryLampStatus(daily, state.worldTime.day, state.wetland.visited);
    const lamp = WETLAND_SPOTS.ferryLamp;
    if (ferryStatus === 'accepted') {
      push(
        'ferry-lamp',
        'ferry-lamp-post',
        lamp.x,
        lamp.z,
        1.5,
        '添灯 · 渡口旧灯柱（灯油 ×1）',
      );
    } else if (ferryStatus === 'ready') {
      push(
        'ferry-lamp',
        'ferry-lamp-post',
        lamp.x,
        lamp.z,
        1.5,
        '查看 · 渡口旧灯柱（灯已添油）',
      );
    }

    const tideEvent = wetlandEventForDay(state.worldTime.day);
    if (state.wetland.visited) {
      const claimed = isWetlandEventClaimed(state.wetland, state.worldTime.day);
      push(
        'tide',
        'wetland-tide',
        tideEvent.site.x,
        tideEvent.site.z,
        2.0,
        `拾取 · ${tideEvent.name}`,
        !claimed,
      );
    }

    for (const interaction of frostveilInteractions(state.frostveil)) {
      push(
        'frostveil',
        `frostveil-${interaction.key}`,
        interaction.x,
        interaction.z,
        interaction.radius,
        interaction.text,
        interaction.enabled,
      );
    }

    const resolved = resolveInteractionTarget(candidates);
    if (!resolved) return null;
    // Phase 05-A (KI-33): combat rules are evaluated on the resolved target so
    // distance/priority/id ordering from Phase 04-C is untouched.
    const rule = evaluateInteractionCombat(resolved.kind, currentInteractionContext());
    return {
      ...resolved,
      baseText: resolved.text,
      text: formatInteractionPrompt(resolved.text, rule),
      allowed: rule.allowed,
      blockReason: rule.reason,
      inCombatThreat: rule.inCombatThreat,
    };
  }

  let cameraFocusActive = false;
  const cameraFocusScratch = new THREE.Vector3();
  /** Phase 07-D (KI-40): pick the nearest forward aim target so the camera can widen its shoulder offset smoothly. */
  function updateCameraOcclusionFocus(): void {
    const fx = -Math.sin(cameraController.yaw);
    const fz = -Math.cos(cameraController.yaw);
    const px = player.position.x;
    const pz = player.position.z;
    let bestScore = Number.POSITIVE_INFINITY;
    let bestX = 0;
    let bestZ = 0;
    let found = false;
    const consider = (x: number, z: number, maxDist: number, weight: number): void => {
      const dx = x - px;
      const dz = z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.8 || dist > maxDist) return;
      const forwardDist = dx * fx + dz * fz;
      if (forwardDist <= 0.25) return;
      const lateral = Math.abs(dx * fz - dz * fx);
      const corridor = 0.95 + dist * 0.14;
      if (lateral > corridor) return;
      const score = dist + lateral * 3 - weight;
      if (score < bestScore) {
        bestScore = score;
        bestX = x;
        bestZ = z;
        found = true;
      }
    };
    for (const enemy of enemySystem.getEnemies()) {
      if (!enemy.alive) continue;
      consider(enemy.x, enemy.z, 12, enemy.aggro ? 2.5 : 0.8);
    }
    for (const npc of npcSystem.getNpcs()) {
      consider(npc.x, npc.z, 9, 0.6);
    }
    cameraFocusActive = found;
    if (found) {
      cameraFocusScratch.set(bestX, player.position.y + 1.15, bestZ);
      cameraController.setFocusPoint(cameraFocusScratch);
    } else {
      cameraController.setFocusPoint(null);
    }
  }

  function currentInteractionContext(): InteractionCombatContext {
    return {
      playerPhase: playerCombat.phase,
      threatDistance: enemySystem.getThreatDistance(
        player.position.x,
        player.position.z,
        INTERACTION_THREAT_RADIUS,
      ),
      threatRadius: INTERACTION_THREAT_RADIUS,
    };
  }

  function updateInteractionPrompt(): DebugInteraction | null {
    if (
      mode !== 'playing' ||
      overlays.size() > 0 ||
      gatherState !== null ||
      restState !== null
    ) {
      activeInteraction = null;
      if (promptVisible) {
        ui.hidePrompt();
        promptVisible = false;
      }
      return null;
    }
    const target = findInteractionTarget();
    activeInteraction = target;
    if (!target) {
      // Phase 15-A: a freshly harvested node is dropped from the resolver, so
      // show a muted regeneration note instead of a stale "E 采集" prompt.
      const depletedHint = findDepletedResourceHint();
      if (depletedHint) {
        ui.showPrompt(depletedHint, true);
        promptVisible = true;
        return null;
      }
      if (promptVisible) {
        ui.hidePrompt();
        promptVisible = false;
      }
      return null;
    }
    ui.showPrompt(target.text);
    promptVisible = true;
    return target;
  }

  function findDepletedResourceHint(): string | null {
    const state = gameStore.getState();
    const now = Date.now();
    const px = player.position.x;
    const pz = player.position.z;
    let bestNode: (typeof RESOURCE_NODES)[number] | null = null;
    let bestRespawnAt = Number.POSITIVE_INFINITY;
    for (const node of RESOURCE_NODES) {
      const respawnAt = state.life.depletedNodes[node.id];
      if (respawnAt === undefined || now >= respawnAt) continue;
      if (Math.hypot(px - node.x, pz - node.z) > node.interactRadius) continue;
      if (respawnAt < bestRespawnAt) {
        bestNode = node;
        bestRespawnAt = respawnAt;
      }
    }
    if (!bestNode) return null;
    const seconds = Math.max(1, Math.ceil((bestRespawnAt - now) / 1000));
    return `${bestNode.name}已采尽 · ${seconds} 秒后再生`;
  }

  function hideInteractionPrompt(): void {
    activeInteraction = null;
    if (promptVisible) {
      ui.hidePrompt();
      promptVisible = false;
    }
  }

  function normalizeYaw(yaw: number): number {
    if (!Number.isFinite(yaw)) return 0;
    const twoPi = Math.PI * 2;
    return ((((yaw + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
  }

  /**
   * Phase 15-A: builds a save snapshot from one consistent moment and
   * sanitizes the player/camera pose so a dead, mid-air or out-of-bounds pose
   * never replaces the last safe anchor on refresh.
   */
  function buildSaveGame(reason: string): SaveGame {
    const current = gameStore.getState();
    const liveAlive =
      playerRespawnTimer <= 0 &&
      playerCombat.hp > 0 &&
      playerCombat.phase !== 'dead';
    const px = player.position.x;
    const pz = player.position.z;
    const posFinite = Number.isFinite(px) && Number.isFinite(pz) && Number.isFinite(player.position.y);
    const posInside = posFinite && !clampToPlayableRegion(px, pz, 0).clamped;
    const poseTrusted = liveAlive && posFinite && posInside && player.grounded && overlays.size() === 0;
    const playerPose = poseTrusted
      ? { x: px, y: player.position.y, z: pz, yaw: normalizeYaw(player.facingYaw) }
      : {
          x: saveAnchor.x,
          y: saveAnchor.y,
          z: saveAnchor.z,
          yaw: normalizeYaw(saveAnchor.yaw),
        };
    const camYaw = Number.isFinite(cameraController.yaw) ? cameraController.yaw : saveAnchor.cameraYaw;
    const camPitch = Number.isFinite(cameraController.pitch) ? cameraController.pitch : saveAnchor.cameraPitch;
    const hp = liveAlive
      ? Math.max(1, Math.min(playerCombat.maxHp, Math.round(playerCombat.hp)))
      : Math.max(1, Math.round(playerCombat.maxHp * 0.6));
    const time = current.worldTime;
    const timeFinite =
      Number.isFinite(time.day) &&
      time.day >= 1 &&
      Number.isFinite(time.minuteOfDay) &&
      time.minuteOfDay >= 0 &&
      time.minuteOfDay < 1440 &&
      Number.isFinite(time.timeScale);
    const safeState = {
      ...current,
      settings: { soundEnabled: audio.isEnabled() },
      combat: {
        ...current.combat,
        playerHp: hp,
        maxHp: playerCombat.maxHp,
      },
      stats: {
        playTime: Number.isFinite(current.stats.playTime) ? Math.max(0, current.stats.playTime) : 0,
        distanceTraveled: Number.isFinite(current.stats.distanceTraveled)
          ? Math.max(0, current.stats.distanceTraveled)
          : 0,
      },
      worldTime: timeFinite ? time : { ...createInitialWorldTime() },
    };
    void reason;
    return saveFromState(safeState, {
      player: playerPose,
      camera: {
        yaw: normalizeYaw(camYaw),
        pitch: Math.max(-0.2, Math.min(0.92, camPitch)),
      },
    });
  }

  function persistGame(reason: string, flash = true): Promise<SaveGame | null> {
    const run = async (): Promise<SaveGame | null> => {
      try {
        if (mode === 'playing') syncQuestWorld(true);
        const save = buildSaveGame(reason);
        const backend = await storage.save(save);
        // A newer synchronous flush (pagehide) may already have won; never let
        // an older async write roll the in-memory cache/label backwards.
        if (lastSaveAt === null || save.savedAt >= lastSaveAt) {
          savedGameCache = save;
          lastSaveBackend = backend;
          lastSaveAt = save.savedAt;
          lastSaveLabel = `${reason} · ${formatSavedAtLabel(save.savedAt)}`;
          ui.setSaveStatus(lastSaveLabel, flash);
        }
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

  /**
   * Phase 15-A: synchronous flush for pagehide / visibilitychange(hidden).
   * IndexedDB writes started during unload are routinely dropped, which made
   * the next launch restore a save up to 20 s old (distance 50 m -> 43 m and
   * the clock rolling back). Writes the localStorage mirror synchronously; the
   * loader then picks whichever copy carries the newer savedAt.
   */
  function persistGameSync(reason: string): SaveGame | null {
    try {
      if (mode === 'playing') syncQuestWorld(true);
      const save = buildSaveGame(reason);
      const flushed = storage.saveSync(save);
      if (!flushed) return null;
      savedGameCache = save;
      lastSaveAt = save.savedAt;
      lastSaveLabel = `${reason} · ${formatSavedAtLabel(save.savedAt)}`;
      return save;
    } catch (error) {
      console.error('[Everworld] Sync save failed:', error);
      return null;
    }
  }

  function buildTitleSummary(save: SaveGame): string {
    const count = getActivatedBeaconCount(save.progress);
    const gateText = save.progress.gateCompleted ? ' · 星门已苏醒' : '';
    const clock = formatWorldClock(save.worldTime);
    return `第 ${save.worldTime.day} 日 ${clock.time} ${clock.phaseLabel} · ${count} / ${GATE_BEACON_COUNT} 座信标${gateText} · 行程 ${Math.round(save.stats.distanceTraveled)} m · 存档 ${formatSavedAtLabel(save.savedAt)}`;
  }

  function refreshTitleAfterReturn(): void {
    if (!savedGameCache) return;
    closeLifePanels();
    hideInteractionPrompt();
    ui.hidePause();
    ui.hideComplete();
    ui.hideEnding();
    ui.showHUD(false);
    ui.setCinematic(false);
    input.setEnabled(false);
    input.clearTransient();
    input.releasePointerLock();
    setMode('title');
    ui.showTitle({ hasSave: true, summary: buildTitleSummary(savedGameCache) });
  }

  function applySaveToGame(save: SaveGame): void {
    closeLifePanels();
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
      inventory: cloneInventory(save.inventory),
      life: {
        ...save.life,
        depletedNodes: { ...save.life.depletedNodes },
      },
      worldTime: { ...save.worldTime },
      npcs: { talked: { ...save.npcs.talked } },
      quests: cloneQuests(save.quests),
      proficiency: cloneProficiency(save.proficiency),
      wetland: {
        visited: save.wetland.visited,
        loreRead: [...save.wetland.loreRead],
        campCleared: save.wetland.campCleared,
        captainDefeated: save.wetland.captainDefeated,
        openedChests: [...save.wetland.openedChests],
        dailyDrops: { ...save.wetland.dailyDrops },
        eventDay: save.wetland.eventDay ?? 0,
        eventClaims: save.wetland.eventClaims ?? 0,
      },
      equipmentUpgrades: { ...save.equipmentUpgrades },
      daily: sanitizeDaily(save.daily, save.worldTime.day),
      npcChoices: { ...save.npcChoices },
      artisan: normalizeArtisan(save.artisan, save.worldTime.day),
      frostveil: { ...save.frostveil },
      journal: cloneJournal(save.journal),
      crossRegion: cloneCrossRegion(save.crossRegion),
      tutorial: { seen: [...save.tutorial.seen], enabled: save.tutorial.enabled },
      mainline: sanitizeMainline(save.mainline),
    }));
    mainlineSpawnSignature = '';
    mainlineSyncAccumulator = 0;
    syncMainlineRuntime(false, '主线状态同步');
    syncMainlineSpawns(true);
    wetlandNightSeen = false;
    frostveilArrivedSeen = false;
    frostveilWeatherSeen.clear();
    journalSyncTimer = 0;
    syncJournalFromState(false);
    primeCrossRegionNotices();
    frostveilSystem.setActive(false);
    frostveilSystem.setObservatoryLit(save.frostveil.observatoryLit);
    wetlandChests.update(0, save.wetland.openedChests);
    wetlandLamp.setLit(isDailyLampLit(gameStore.getState().daily));
    lastWorldPhase = getTimePhase(save.worldTime.minuteOfDay);
    refreshDayNightEnvironment();
    npcSystem.snapToSchedule(save.worldTime.minuteOfDay);
    audio.setEnabled(save.settings.soundEnabled);
    music.sync();
    updateSoundUI();
    player.placeAt(save.player.x, save.player.z, save.player.yaw);
    player.exhausted = false;
    playerRespawnTimer = 0;
    // Equipment/growth-derived max HP and stamina ceiling are applied before restoring saved HP.
    syncEquipmentStats(false);
    player.stamina = player.maxStamina;
    playerCombat.refillHp();
    playerCombat.setHp(save.combat.playerHp);
    enemySystem.resetAll(true);
    enemySystem.restoreDefeated(save.combat.defeatedEnemies);
    syncQuestWorld(true);
    cameraController.setView(save.camera.yaw, save.camera.pitch);
    cameraController.setDistance(4.35);
    syncWorldFromProgress(true);
    autoSaveTimer = 0;
    character.group.position.copy(player.position);
    character.group.rotation.y = player.facingYaw;
    cameraController.update(0, player.position, world.colliders, true);
    resetTutorialRuntime();
    ui.setTutorialEnabled(gameStore.getState().tutorial.enabled);
    hudTimer = 1;
  }

  // Phase 11-D KI-46: wetland-only geometry/texture uploads and shader links
  // previously ran synchronously on the first wetland frame (160ms–3.6s main-
  // thread task on RTX 5060). Warm the visible scene and its shadow-pass
  // variants with one tiny offscreen render while the title screen is idle, so
  // title/first-frame timing and gameplay are untouched unless the player
  // starts before the warm-up opportunity.
  let scenePrewarmState: 'idle' | 'scheduled' | 'done' | 'failed' | 'skipped' = 'idle';
  let scenePrewarmMs: number | null = null;
  function scheduleScenePrewarm(): void {
    if (scenePrewarmState !== 'idle') return;
    scenePrewarmState = 'scheduled';
    const scheduledAt = performance.now();
    const settled = (status: string): boolean => status === 'loaded' || status === 'glb' || status === 'fallback';
    const warmWhenReady = (): void => {
      if (mode !== 'title') {
        scenePrewarmState = 'skipped';
        return;
      }
      const assetsReady =
        phase05AssetLoadStarted &&
        settled(characterAssetStatus) &&
        settled(npcAssetStatus) &&
        settled(artisanAssetStatus) &&
        settled(enemyAssetStatus) &&
        settled(environmentAssetState.status);
      if (!assetsReady) {
        if (performance.now() - scheduledAt > 15_000) {
          scenePrewarmState = 'skipped';
          return;
        }
        window.setTimeout(warmWhenReady, 200);
        return;
      }
      const doWarm = (): void => {
        if (mode !== 'title') {
          scenePrewarmState = 'skipped';
          return;
        }
        const target = new THREE.WebGLRenderTarget(64, 36, {
          type: composer.renderTarget1.texture.type,
          colorSpace: composer.renderTarget1.texture.colorSpace as THREE.ColorSpace,
        });
        const warmCamera = new THREE.PerspectiveCamera(60, 16 / 9, 1, 720);
        warmCamera.position.set(0, 185, 190);
        warmCamera.lookAt(0, 0, 96);
        warmCamera.updateMatrixWorld(true);
        const warmFocus = new THREE.Vector3(0, 0, 104);
        const started = performance.now();
        const hidden: THREE.Object3D[] = [];
        try {
          // Point the shadow camera at the wetland while warming all visible
          // colour-pass materials and shadow depth variants from a top-down view.
          // Reveal LOD-hidden enemies/props for this tiny warm frame only.
          // Lights stay untouched: enemy lights now live in a persistent
          // always-visible pool, so the active point-light count is constant
          // across title, Xinglan and wetland and this program set is reused.
          world.scene.traverse((object) => {
            if (!object.visible && !(object as THREE.Light).isLight) {
              hidden.push(object);
              object.visible = true;
            }
          });
          world.update(worldTime, 0, warmCamera, warmFocus, dayNightSample);
          renderer.setRenderTarget(target);
          renderer.render(world.scene, warmCamera);
          renderer.setRenderTarget(null);
          scenePrewarmState = 'done';
        } catch {
          scenePrewarmState = 'failed';
        } finally {
          for (const object of hidden) object.visible = false;
          renderer.setRenderTarget(null);
          target.dispose();
          scenePrewarmMs = Math.round((performance.now() - started) * 10) / 10;
        }
      };
      // Let asset-swap effects and the final enemy/NPC attachments settle for
      // a few frames before running the warm pass.
      window.setTimeout(doWarm, 700);
    };
    window.setTimeout(warmWhenReady, 400);
  }

  function enterPlaying(freshStart: boolean): void {
    ui.clearToasts();
    lastRegionKey = null;
    weatherExposureMult = 1;
    weatherBloomMult = 1;
    syncDailyState();
    if (freshStart) wetlandLamp.setLit(isDailyLampLit(gameStore.getState().daily));
    closeLifePanels();
    hideInteractionPrompt();
    ui.hideTitle();
    ui.hidePause();
    ui.hideComplete();
    ui.setCinematic(false);
    setMode('playing');
    ui.showHUD(true);
    restoreGameplayInput();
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
    resetTutorialRuntime();
    ui.setTutorialEnabled(gameStore.getState().tutorial.enabled);
    syncJournalFromState(false);
    primeCrossRegionNotices();
    refreshJournalPanel();
    if (freshStart) {
      void persistGame('旅程开始', true);
    }
  }

  function resetForNewGame(): void {
    closeLifePanels();
    commitState('new-game', (state) => {
      const fresh = createInitialGameState();
      return {
        mode: state.mode,
        progress: fresh.progress,
        stats: { playTime: 0, distanceTraveled: 0 },
        settings: { soundEnabled: state.settings.soundEnabled },
        combat: fresh.combat,
        world: { flags: {} },
        inventory: cloneInventory(fresh.inventory),
        life: { ...fresh.life, depletedNodes: {} },
        worldTime: { ...fresh.worldTime },
        npcs: { talked: {} },
        quests: createInitialQuests(),
        proficiency: createInitialProficiency(1),
        wetland: fresh.wetland,
        equipmentUpgrades: {},
        daily: fresh.daily,
        npcChoices: {},
        artisan: fresh.artisan,
        frostveil: fresh.frostveil,
        journal: cloneJournal(fresh.journal),
        crossRegion: cloneCrossRegion(fresh.crossRegion),
        tutorial: { seen: [...fresh.tutorial.seen], enabled: true },
        mainline: cloneMainline(fresh.mainline),
      };
    });
    overlays.close('ending');
    ui.hideEnding();
    mainlineSpawnSignature = '';
    mainlineSyncAccumulator = 0;
    syncMainlineSpawns(true);
    syncMainlineRuntime(false, '新游戏主线同步');
    frostveilSystem.setActive(false);
    frostveilSystem.setObservatoryLit(false);
    wetlandChests.update(0, []);
    wetlandLamp.setLit(false);
    wetlandNightSeen = false;
    frostveilArrivedSeen = false;
    frostveilWeatherSeen.clear();
    journalSyncTimer = 0;
    crossReadyNotified.clear();
    tutorialRuntime = createTutorialContext();
    tutorialActiveId = null;
    ui.hideTutorialHint();
    ui.setTutorialEnabled(true);
    questSyncAccumulator = 0;
    lastWorldPhase = getTimePhase(gameStore.getState().worldTime.minuteOfDay);
    refreshDayNightEnvironment();
    npcSystem.snapToSchedule(gameStore.getState().worldTime.minuteOfDay);
    autoSaveTimer = 0;
    player.placeAt(START_POSITION.x, START_POSITION.z, START_POSITION.yaw);
    // Phase 15-A: never let a new journey inherit the previous game's safe save anchor.
    saveAnchor.x = START_POSITION.x;
    saveAnchor.y = player.position.y;
    saveAnchor.z = START_POSITION.z;
    saveAnchor.yaw = normalizeYaw(START_POSITION.yaw);
    saveAnchor.cameraYaw = START_POSITION.yaw;
    saveAnchor.cameraPitch = 0.24;
    player.exhausted = false;
    playerRespawnTimer = 0;
    syncEquipmentStats(false);
    player.stamina = player.maxStamina;
    playerCombat.refillHp();
    enemySystem.resetAll(true);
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
    closeLifePanels();
    hideInteractionPrompt();
    voice.stop();
    setMode('paused');
    input.setEnabled(false);
    input.clearTransient();
    input.releasePointerLock();
    audio.playUiClick();
    ui.showPause({
      objectiveTitle: getHudData().objectiveTitle,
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
    voice.stop();
    hitStopRemaining = 0;
    cameraImpulse.reset();
    setMode('playing');
    restoreGameplayInput();
    audio.playUiClick();
    cameraController.snap();
    updateInteractionPrompt();
  }

  function continueExploring(): void {
    if (mode !== 'complete') return;
    ui.hideComplete();
    setMode('playing');
    restoreGameplayInput();
    audio.playUiClick();
    cameraController.snap();
    updateInteractionPrompt();
  }

  async function returnToTitle(): Promise<void> {
    if (mode === 'loading' || mode === 'title' || mode === 'intro') return;
    closeLifePanels();
    hideInteractionPrompt();
    overlays.close('ending');
    voice.stop();
    ui.hideSubtitle();
    resetCombatPresentation();
    ui.hidePause();
    ui.hideComplete();
    ui.hideEnding();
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
    closeLifePanels();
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
    awardProficiencyEvent(`beacon:${beaconId}`);
    audio.playBeaconChime(beacon.order);
    const count = getActivatedBeaconCount(progress);
    const objective = getObjective(progress);
    if (beaconId === 'wetland') {
      ui.toast(
        `信标已唤醒 · ${beacon.name}`,
        '落星台的信标重新亮起。它不属于星门的三重共鸣，只是沉星渡自己的光。',
        'good',
      );
    } else if (count === GATE_BEACON_COUNT) {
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
    const mainlineState = gameStore.getState().mainline;
    if (mainlineState.endingSeen) {
      ui.toast('长夜有灯', '星门已完成黎明校准。通关状态已记录，可继续自由探索。', 'normal');
      return;
    }
    if (mainlineState.activeTaskId === 'main-15') {
      triggerMainlineEnding();
      return;
    }
    if (mainlineState.activeTaskId === 'main-14') {
      ui.toast('星门尚未回应 · 守夜之试', '守夜残影仍守在门前，先通过它的试炼。', 'warn');
      return;
    }
    if (progress.gateCompleted) return;
    const activated = getActivatedBeaconCount(progress);
    if (activated < GATE_BEACON_COUNT) {
      const remaining = GATE_BEACON_COUNT - activated;
      world.structures.triggerGateReject();
      audio.playGateReject(remaining);
      ui.toast('星门尚未回应', `还需要唤醒 ${remaining} 座星辉信标，环心才会重新亮起。`, 'warn');
      return;
    }
    const result = completeGate(progress);
    if (!result.changed) return;
    commitState('gate-completed', (state) => ({ ...state, progress: result.progress }));
    world.structures.setGateCompleted(true);
    awardProficiencyEvent('gate:completed');
    audio.playGateComplete();
    updateWorldStateAfterProgress();
    void persistGame('星门苏醒', true);
    showCompletion();
  }

  function updateWorldStateAfterProgress(): void {
    drawMinimap(worldTime);
    updateHUDNow();
  }

  function handleFerryLampInteract(): void {
    syncDailyState();
    const state = gameStore.getState();
    const daily = normalizeDaily(state.daily, state.worldTime.day);
    const status = getFerryLampStatus(daily, state.worldTime.day, state.wetland.visited);
    if (status === 'ready') {
      ui.toast('渡口旧灯柱', '今日已添灯。回星岚驿向岑岚交付。', 'normal');
      return;
    }
    if (status === 'completed') {
      ui.toast('渡口旧灯柱', '今日的灯已经换过了，明日再来。', 'normal');
      return;
    }
    handleLightFerryLamp();
  }

  function handleInteract(target: DebugInteraction): void {
    if (!target.allowed) {
      audio.playDenied();
      if (target.blockReason === 'combat') {
        ui.toast('战斗中无法交互', describeInteractionBlock('combat'), 'warn');
      }
      return;
    }
    switch (target.kind) {
      case 'beacon':
        handleBeaconActivation(target.id);
        break;
      case 'gate':
        handleGateInteract();
        break;
      case 'resource':
        startGather(target.id);
        break;
      case 'workbench':
        openWorkbench();
        break;
      case 'rest':
        startRest();
        break;
      case 'npc':
        openDialogue(target.id as NpcId);
        break;
      case 'chest':
        handleOpenWetlandChest(target.id);
        break;
      case 'lore':
        openLore(target.id);
        break;
      case 'ferry-lamp':
        handleFerryLampInteract();
        break;
      case 'tide':
        handleWetlandTide();
        break;
      case 'frostveil':
        handleFrostveilInteract(target.id);
        break;
    }
  }

  function handleFrostveilInteract(targetId: string): void {
    const state = gameStore.getState();
    const key = targetId.replace(/^frostveil-/, '');
    if (key === 'gate' || key === 'basin-clue' || key === 'ridge-clue') {
      const clueId: FrostveilClueId = key === 'gate' ? 'gate' : key === 'basin-clue' ? 'basin' : 'ridge';
      const before = state.frostveil;
      const alreadyHad = clueId === 'gate'
        ? before.gateClue && before.visited
        : clueId === 'basin'
          ? before.basinClue
          : before.ridgeClue;
      const next = readFrostveilClue(before, clueId);
      if (alreadyHad) {
        const titles: Record<FrostveilClueId, string> = {
          gate: '星岚北门 · 盐碑',
          basin: '盐镜刻痕',
          ridge: '听风石',
        };
        ui.toast(titles[clueId], clueId === 'gate'
          ? '碑上的北行刻度已记下：穿过盐镜盆地，沿听风脊去旧观星台。'
          : clueId === 'basin'
            ? '刻度已经摹下：「风脊之后，星晷自鸣。」'
            : '石环余响已辨明方向：旧观星台在西北高台。', 'normal');
        updateInteractionPrompt();
        return;
      }
      commitState(`frostveil-clue-${clueId}`, (current) => ({
        ...current,
        frostveil: next,
      }));
      audio.playEquip();
      if (clueId === 'gate') {
        ui.toast('星岚北门 · 盐碑', '盐蚀碑面露出旧观测队的北行刻度：盐镜盆地在前，听风脊居东，旧观星台在北。', 'good');
      } else if (clueId === 'basin') {
        ui.toast('盐镜刻痕', '盐纹间嵌着一圈观测刻度：「风脊之后，星晷自鸣。」（线索 2/3）', 'good');
      } else {
        ui.toast('听风石', '风穿过石环，余响指向西北的旧观星台。（线索 3/3）', 'good');
      }
      hudTimer = 1;
      updateHUDNow();
      updateInteractionPrompt();
      void persistGame('霜垣盐原线索', true);
      return;
    }
    if (key === 'observatory') {
      const result = completeObservatory(state.inventory, state.frostveil);
      if (!result.ok) {
        audio.playDenied();
        if (result.reason === 'already-claimed') {
          ui.toast('旧观星台 · 星晷', '星晷已校准，星纹镜片已经取下。残存的刻度仍指向更远的北方。', 'normal');
        } else if (result.reason === 'inventory-full') {
          ui.toast('行囊已满', '星晷底座松开了镜片，但行囊没有空位；腾出空间后可再次校准。', 'warn');
        } else {
          ui.toast(
            '旧观星台 · 星晷',
            `星晷的刻度尚未对齐：先确认星岚北门盐碑、盐镜刻痕与听风石（当前 ${frostveilClueCount(state.frostveil)} / 3）。`,
            'warn',
          );
        }
        updateInteractionPrompt();
        return;
      }
      commitState('frostveil-observatory', (current) => ({
        ...current,
        inventory: result.inventory,
        frostveil: result.state,
      }));
      frostveilSystem.setObservatoryLit(true);
      audio.playEquip();
      ui.toast('旧观星台 · 星晷校准', '星纹镜片落入掌中：获得「观星残镜」。旧观星台的星环亮起冷白微光。（探索完成）', 'good');
      hudTimer = 1;
      updateHUDNow();
      updateInteractionPrompt();
      void persistGame('旧观星台校准', true);
      return;
    }

    // Phase 09-C side quests, ruin puzzle. All state transitions are pure
    // functions in frostveilData; this layer only commits and gives feedback.
    const describeGrants = (granted: readonly FrostveilGrant[]): string =>
      granted
        .map((grant) => `${getItemDefinition(grant.itemId)?.name ?? grant.itemId} ×${grant.count}`)
        .join('、');

    const applyQuestResult = (
      result: FrostveilQuestResult,
      copy: {
        title: string;
        started?: [string, string];
        progress?: [string, string];
        completed?: [string, string];
        info?: [string, string];
        wrongStep?: [string, string];
        alreadyDone?: [string, string];
        full?: [string, string];
      },
    ): void => {
      if (result.outcome === 'inventory-full') {
        audio.playDenied();
        const [t, body] = copy.full ?? ['行囊已满', '奖励无法全部放下，已保留当前进度；腾出空位后可再来。'];
        ui.toast(t, body, 'warn');
        updateInteractionPrompt();
        return;
      }
      if (result.outcome === 'wrong-step' || result.outcome === 'already-done') {
        audio.playDenied();
        const pair = result.outcome === 'wrong-step'
          ? copy.wrongStep ?? [copy.title, '这里的线索还接不上，先完成前一步。']
          : copy.alreadyDone ?? [copy.title, '这件事已经办妥。'];
        ui.toast(pair[0], pair[1], 'normal');
        updateInteractionPrompt();
        return;
      }
      commitState(`frostveil-quest-${key}`, (current) => ({
        ...current,
        inventory: result.inventory,
        frostveil: result.state,
      }));
      if (result.outcome === 'completed') {
        audio.playEquip();
        const [t, body] = copy.completed ?? [copy.title, '完成了。'];
        const suffix = result.granted.length ? ` 获得：${describeGrants(result.granted)}。` : '';
        ui.toast(t, `${body}${suffix}`, 'good');
      } else if (result.outcome === 'started' || result.outcome === 'progress') {
        audio.playInteract();
        const pair = result.outcome === 'started' ? copy.started : copy.progress;
        const [t, body] = pair ?? [copy.title, '记录已更新。'];
        ui.toast(t, body, 'good');
      } else {
        audio.playInteract();
        const [t, body] = copy.info ?? [copy.title, '没有新的发现。'];
        ui.toast(t, body, 'normal');
      }
      hudTimer = 1;
      updateHUDNow();
      updateInteractionPrompt();
      void persistGame(copy.title, true);
    };

    if (key === 'archive-case' || key === 'archive-mirror' || key === 'archive-ledger') {
      const target = key === 'archive-case' ? 'case' : key === 'archive-mirror' ? 'mirror' : 'ledger';
      const result = progressSaltArchive(state.inventory, state.frostveil, target);
      applyQuestResult(result, {
        title: '盐镜中的旧影',
        started: [
          '盐镜中的旧影 · 接取',
          '盐封旧匣里有一枚观测队的铜牌和半页清单，末尾写着：「旧影留在盐镜里，手记留在风里。」去盐镜边细看倒影，再沿听风脊找那本手记。',
        ],
        progress: target === 'mirror'
          ? ['盐镜中的旧影 · 旧影', '盐镜倒影里浮出一列褪色的观测刻度，指向听风脊的方向。去听风脊找观测队留下的手记。']
          : ['盐镜中的旧影 · 手记', '风蚀木架上的手记只剩最后几页：「最后一批器材已封存于盐镜边的旧匣，等后来者把名字带回。」回盐镜盆地把手记交还旧匣。'],
        completed: ['盐镜中的旧影 · 完成', '手记放回盐封旧匣，铜牌与观测刻度重新对上。旧观测队留在盐原上的痕迹终于被人读完。'],
        info: target === 'case'
          ? ['盐镜中的旧影', '旧匣还开着，里面缺一本观测手记。先去细看盐镜里的旧影。']
          : ['盐镜中的旧影', '这里的东西已经查看过了，按照线索继续调查即可。'],
        wrongStep: ['盐镜中的旧影', '盐镜和手记还没有线索可循；先去看看盐镜盆地边的盐封旧匣。'],
        alreadyDone: ['盐镜中的旧影', '旧匣里的东西已经归位，旧观测队的痕迹安静地留在盐镜边。'],
        full: ['行囊已满', '盐封旧匣可以合上，但两份回礼无法全部放进行囊；腾出空位后再来交付。'],
      });
      return;
    }

    if (key === 'wind-strip' || key === 'ridge-overlook' || key === 'wind-stele') {
      const target = key === 'wind-strip' ? 'strip' : key === 'ridge-overlook' ? 'overlook' : 'stele';
      const result = progressWindVow(state.inventory, state.frostveil, target);
      applyQuestResult(result, {
        title: '听风者的遗愿',
        started: [
          '听风者的遗愿 · 接取',
          '旧布风幡背面缝着一行褪色小字：「把我没听完的风听完，再在观星台侧的碑上刻下我的名字——听风者·祁澜。」去听风崖口静立听风。',
        ],
        progress: target === 'overlook'
          ? ['听风者的遗愿 · 听风', '风从崖口穿过，带着旧测风石的回响。布幡上的嘱托已经完成一半，去旧观星台东侧找那面侧碑。']
          : ['听风者的遗愿 · 刻名', '侧碑上多了一道新刻的名字。祁澜没有留下别的，只有一句：「风往北去，星晷记得每个听风的人。」'],
        completed: ['听风者的遗愿 · 完成', '观星台侧碑上刻下「听风者·祁澜」，旧布风幡在崖口重新扬起。'],
        info: target === 'overlook'
          ? ['听风者的遗愿', '风已经听过，去旧观星台东侧找侧碑。']
          : ['听风者的遗愿', '布幡已经解下；按照上面的嘱托继续即可。'],
        wrongStep: ['听风者的遗愿', '这里还没有可做的事；先去听风脊上看看那面旧布风幡。'],
        alreadyDone: ['听风者的遗愿', '侧碑上的名字已经刻好，风也替祁澜听完了。'],
        full: ['行囊已满', '侧碑已经刻完，但回礼无法全部放进行囊；腾出空位后再来刻名。'],
      });
      return;
    }

    if (key === 'puzzle-clue') {
      audio.playInteract();
      ui.toast('星图刻石', '刻石上只有三行短句：「左镜朝北，中镜朝东，右镜朝北。三镜指向同一颗星，星晷的馈赠才会亮起。」转动旧观星台后的三面观星镜，使指针与刻石一致。', 'normal');
      updateInteractionPrompt();
      return;
    }

    if (key === 'mirror-0' || key === 'mirror-1' || key === 'mirror-2') {
      const index = Number(key.slice(-1));
      const result = cycleMirror(state.frostveil, index);
      if (result.outcome === 'already-done') {
        audio.playInteract();
        ui.toast('星光三镜', '三面观星镜已经对齐，镜面映着同一颗星。到馈赠座领取奖励吧。', 'normal');
        updateInteractionPrompt();
        return;
      }
      commitState(`frostveil-mirror-${index}`, (current) => ({
        ...current,
        frostveil: result.state,
      }));
      frostveilSystem.setPuzzleState(mirrorOrientations(result.state), result.state.mirrorSolved);
      const mirrorName = ['左观星镜', '中观星镜', '右观星镜'][result.index] ?? '观星镜';
      const dirName = ['北', '东', '南', '西'][result.orientation] ?? '北';
      if (result.outcome === 'solved') {
        audio.playEquip();
        ui.toast('星光三镜 · 归位', '三面观星镜同时映出同一颗星，观星台后的馈赠座亮起冷光。', 'good');
      } else {
        audio.playInteract();
        ui.toast(mirrorName, `镜面缓缓转向${dirName}。重新对准星图刻石上的三个方向即可。`, 'normal');
      }
      hudTimer = 1;
      updateHUDNow();
      updateInteractionPrompt();
      void persistGame('星光三镜', true);
      return;
    }

    if (key === 'puzzle-claim') {
      const result = claimMirrorReward(state.inventory, state.frostveil);
      if (!result.ok) {
        audio.playDenied();
        if (result.outcome === 'inventory-full') {
          ui.toast('行囊已满', '馈赠座已经亮起，但奖励无法全部放下；腾出空位后再来领取。', 'warn');
        } else if (result.outcome === 'already-done') {
          ui.toast('星晷馈赠座', '奖励已经领取，馈赠座只剩余温。', 'normal');
        } else {
          ui.toast('星晷馈赠座', '三面观星镜尚未对齐。先读星图刻石，再转动左、中、右三面观星镜。', 'warn');
        }
        updateInteractionPrompt();
        return;
      }
      commitState('frostveil-puzzle-claim', (current) => ({
        ...current,
        inventory: result.inventory,
        frostveil: result.state,
      }));
      audio.playEquip();
      ui.toast('星光三镜 · 馈赠', `三镜归位，馈赠座落下回礼：获得 ${describeGrants(result.granted)}。`, 'good');
      hudTimer = 1;
      updateHUDNow();
      updateInteractionPrompt();
      void persistGame('星光三镜馈赠', true);
      return;
    }
  }

  function handleWetlandTide(): void {
    const state = gameStore.getState();
    const day = state.worldTime.day;
    const event = wetlandEventForDay(day);
    const claim = claimWetlandEvent(state.wetland, day);
    if (!claim.ok || !claim.reward) {
      audio.playDenied();
      if (claim.reason === 'already-claimed') {
        ui.toast(`${event.name} · 今日已拾遗`, '潮汐的痕迹要等下一个世界日才会换新。', 'warn');
      }
      updateInteractionPrompt();
      return;
    }
    const added = addItem(state.inventory, claim.reward.itemId, claim.reward.qty);
    if (!added.ok) {
      // Atomic: nothing committed, claim stays available once there is room.
      audio.playDenied();
      ui.toast('行囊已满', `${event.name}的拾遗无法全部放下，奖励未领取。`, 'warn');
      updateInteractionPrompt();
      return;
    }
    commitState('wetland-event-claim', (current) => ({
      ...current,
      inventory: added.inventory,
      wetland: claim.wetland,
    }));
    audio.playEquip();
    const itemName = getItemDefinition(claim.reward.itemId)?.name ?? claim.reward.itemId;
    ui.toast(`湿地事件 · ${event.name}`, `拾得 ${itemName} ×${claim.reward.qty}。今日该事件不再重复发放。`, 'good');
    hudTimer = 1;
    updateHUDNow();
    updateInteractionPrompt();
    void persistGame('湿地事件拾遗', true);
  }

  function chestAccessMessage(reason: 'already-opened' | 'camp-not-cleared' | 'captain-not-defeated' | undefined): string {
    if (reason === 'already-opened') return '这只旧箱已经开启过了。';
    if (reason === 'camp-not-cleared') return '先肃清沉星渡湿地营地，旧箱才会松开锈扣。';
    if (reason === 'captain-not-defeated') return '灯匣仍被哨兵余威锁着，需先击败哨兵队长。';
    return '当前无法开启这只旧箱。';
  }

  function handleOpenWetlandChest(chestId: string): void {
    const state = gameStore.getState();
    const chest = getWetlandChest(chestId);
    if (!chest) return;
    const access = canOpenWetlandChest(chest, state.wetland);
    if (!access.allowed) {
      audio.playDenied();
      ui.toast(chest.name, chestAccessMessage(access.reason), 'warn');
      updateInteractionPrompt();
      return;
    }
    const result = openWetlandChest(state.inventory, state.wetland, chestId);
    if (!result.ok) {
      audio.playDenied();
      if (result.reason === 'inventory-full') {
        ui.toast('行囊已满', `${chest.name}的奖励无法全部放下，奖励未领取、旧箱仍可再次开启。`, 'warn');
      } else {
        ui.toast(chest.name, chestAccessMessage(result.reason), 'warn');
      }
      return;
    }
    commitState('open-wetland-chest', (current) => ({
      ...current,
      inventory: result.inventory,
      wetland: result.wetland,
    }));
    wetlandChests.update(worldTime, result.wetland.openedChests);
    const skipped = result.skippedUnique.length > 0 ? '；已持有渡灯坠，灯匣未重复发放' : '';
    ui.toast(`开启 · ${chest.name}`, `${describeWetlandRewards(result.granted)}${skipped}`, 'good');
    audio.playCraft();
    hudTimer = 1;
    updateHUDNow();
    updateInteractionPrompt();
    void persistGame(`开启${chest.name}`, true);
  }

  function tickPlayingTimers(dt: number, realDt = dt): void {
    // Phase 15-A: autosave timing follows real elapsed time (capped per frame),
    // so low FPS no longer stretches the 20 s autosave interval.
    const safeRealDt = Number.isFinite(realDt) ? Math.min(Math.max(realDt, 0), 2) : dt;
    autoSaveTimer += safeRealDt;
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
    syncExplorationProgress(dt);
  }

  function stepPlaying(dt: number, realDt = dt): void {
    // Phase 16-B: boss defeat cinematic owns the frame (short orbit shot; E/Space/Esc skips).
    if (bossCinematic) {
      updateBossCinematic(dt);
      return;
    }
    const look = input.consumeLook();
    if (look.x !== 0 || look.y !== 0) cameraController.applyLook(look.x, look.y);
    const zoom = input.consumeZoom();
    if (zoom !== 0) cameraController.addZoom(zoom);

    if (overlays.size() > 0) {
      // Panels freeze simulation; the workbench still animates the craft gesture.
      if (overlays.top()?.kind === 'station' && stationOpenId === 'workbench') updateStationOverlay(dt);
      input.clearTransient();
      return;
    }

    // Phase 15-A safety net: live exploration always runs with input enabled.
    if (!input.isEnabled()) input.setEnabled(true);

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
        { weaponDrawn: false, lanternBoost: getLanternBoost() },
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
        tickPlayingTimers(dt, realDt);
      }
      return;
    }

    const axes = input.getMoveAxes();
    if (gatherState || restState) {
      const jumpRequested = input.consumeJump();
      const lightRequested = input.consumeLightAttack();
      const heavyRequested = input.consumeHeavyAttack();
      const dodgeRequested = input.consumeDodge();
      input.consumeInteract(); // discard rapid E presses during timed channels
      const hasAxes = Math.abs(axes.x) > 0.05 || Math.abs(axes.z) > 0.05;
      if (gatherState) {
        gatherState.moveArmed = updateGatherArming(gatherState.moveArmed, hasAxes);
      }
      const moveCancels = restState !== null
        ? hasAxes
        : gatherState !== null && shouldCancelGatherForMove(gatherState.moveArmed, hasAxes);
      if (
        moveCancels ||
        jumpRequested ||
        lightRequested ||
        heavyRequested ||
        dodgeRequested
      ) {
        cancelLifeChannel();
        updateInteractionPrompt();
        return;
      }

      if (gatherState) gatherState.elapsed += dt;
      if (restState) restState.elapsed += dt;

      // Nearby threats can interrupt; applyPlayerDamage cancels the channel on a landed hit.
      enemySystem.update(dt, worldTime, {
        playerX: player.position.x,
        playerY: player.position.y,
        playerZ: player.position.z,
        colliders: world.colliders,
        hitPlayer: (damage, sourceX, sourceZ) => applyPlayerDamage(damage, sourceX, sourceZ),
      });
      if (!gatherState && !restState) {
        character.group.position.copy(player.position);
        character.group.rotation.y = player.facingYaw;
        character.update(
          worldTime,
          dt,
          player.getMotionState(),
          playerCombat.getAnimationAction(),
          { weaponDrawn: false, lanternBoost: getLanternBoost() },
        );
        cameraController.update(dt, player.position, world.colliders);
        updateInteractionPrompt();
        tickPlayingTimers(dt, realDt);
        return;
      }

      const activeElapsed = gatherState ? gatherState.elapsed : restState ? restState.elapsed : 0;
      const activeDuration = gatherState ? gatherState.duration : restState ? restState.duration : 1;
      const channelProgress = Math.min(1, activeElapsed / Math.max(0.05, activeDuration));
      const isGathering = gatherState !== null;
      playerCombat.update(dt, {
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
        { kind: isGathering ? 'gather' : 'rest', progress: channelProgress, comboIndex: 0 },
        { weaponDrawn: false, lanternBoost: getLanternBoost() },
      );
      cameraController.update(dt, player.position, world.colliders);
      audio.update(worldTime, dt, { speed: 0, grounded: true, sprinting: false, wading: false });
      if (channelProgress >= 1) {
        if (gatherState) finishGather(gatherState.nodeId);
        else finishRest();
      }
      updateInteractionPrompt();
      tickPlayingTimers(dt, realDt);
      return;
    }

    const sprint = input.isSprinting();
    const jump = input.consumeJump();
    const lightRequested = input.consumeLightAttack();
    const heavyRequested = input.consumeHeavyAttack();
    const dodgeRequested = input.consumeDodge();
    if (lightRequested || heavyRequested) tutorialRuntime.hasAttacked = true;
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
      player.update(
        dt,
        axes,
        sprint,
        jump,
        cameraYaw,
        moveColliders,
        override,
        getWadingSpeedMultiplier(gameStore.getState().proficiency),
      );
    }

    const moved = Math.hypot(player.position.x - oldX, player.position.z - oldZ);
    addPlayStats(gameStore, dt, moved);
    if (!gameStore.getState().wetland.visited) {
      const px = player.position.x;
      const pz = player.position.z;
      if (
        px >= WETLAND_BOUNDS.minX &&
        px <= WETLAND_BOUNDS.maxX &&
        pz >= WETLAND_BOUNDS.minZ &&
        pz <= WETLAND_BOUNDS.maxZ
      ) {
        commitState('wetland-visited', (state) => ({
          ...state,
          wetland: { ...state.wetland, visited: true },
        }));
      }
    }
    const nextStats = gameStore.getState().stats;
    stats.playTime = nextStats.playTime;
    stats.distanceTraveled = nextStats.distanceTraveled;

    if (moveAllowed && jump && wasGrounded && !player.grounded) audio.playJump();
    if (moveAllowed && !wasGrounded && player.grounded) {
      audio.playLand(Math.abs(previousVerticalVelocity));
    }

    wetlandChests.update(worldTime, gameStore.getState().wetland.openedChests);
    wetlandLamp.update(worldTime);
    syncWetlandEventMarker();
    enemySystem.update(dt, worldTime, {
      playerX: player.position.x,
      playerY: player.position.y,
      playerZ: player.position.z,
      colliders: world.colliders,
      hitPlayer: (damage, sourceX, sourceZ) => applyPlayerDamage(damage, sourceX, sourceZ),
    });
    updateBossVoiceCue(dt);

    const actionAfterUpdate = playerCombat.getAnimationAction();
    character.group.position.copy(player.position);
    character.group.rotation.y = player.facingYaw;
    character.update(worldTime, dt, player.getMotionState(), actionAfterUpdate, {
      weaponDrawn: combatFrame.weaponDrawn,
      lanternBoost: getLanternBoost(),
    });
    updateCameraOcclusionFocus();
    cameraController.update(dt, player.position, world.colliders);
    applyPlayerCameraFade(dt);
    // Phase 15-A: remember the last grounded, healthy, overlay-free pose so a
    // death/mid-air save can anchor to it instead of storing a broken position.
    if (player.grounded && playerCombat.phase !== 'dead' && Number.isFinite(player.position.x) && Number.isFinite(player.position.z)) {
      const onMap = !clampToPlayableRegion(player.position.x, player.position.z, 0).clamped;
      if (onMap) {
        saveAnchor.x = player.position.x;
        saveAnchor.y = player.position.y;
        saveAnchor.z = player.position.z;
        saveAnchor.yaw = player.facingYaw;
        if (Number.isFinite(cameraController.yaw)) saveAnchor.cameraYaw = cameraController.yaw;
        if (Number.isFinite(cameraController.pitch)) saveAnchor.cameraPitch = cameraController.pitch;
      }
    }
    // Phase 08-A/08-C: stream the Frostveil region scope in/out with the player.
    const inFrostveil = isInsideFrostveil(player.position.x, player.position.z, 2) || player.position.z < -64;
    frostveilSystem.setActive(inFrostveil);
    if (!frostveilSystem.active) appliedPuzzleKey = '';
    const liveState = gameStore.getState();
    frostveilSystem.setObservatoryLit(liveState.frostveil.observatoryLit);
    const puzzleKey = `${liveState.frostveil.mirrorA}${liveState.frostveil.mirrorB}${liveState.frostveil.mirrorC}:${liveState.frostveil.mirrorSolved}`;
    if (!frostveilSystem.active) {
      appliedPuzzleKey = '';
    } else if (puzzleKey !== appliedPuzzleKey) {
      appliedPuzzleKey = puzzleKey;
      frostveilSystem.setPuzzleState(mirrorOrientations(liveState.frostveil), liveState.frostveil.mirrorSolved);
    }
    const weather = inFrostveil
      ? frostveilWeatherAt(liveState.worldTime.day, liveState.worldTime.minuteOfDay)
      : null;
    // EW-06: Frostveil's bright salt pan also gets a region-level exposure /
    // bloom trim (on top of the Phase 10-B weather multipliers) so the high
    // quality tier keeps the character silhouette and distant ridges readable.
    weatherExposureMult = weather ? weather.exposureMultiplier * FROSTVEIL_REGION_EXPOSURE_TRIM : 1;
    weatherBloomMult = weather ? weather.bloomMultiplier * FROSTVEIL_REGION_BLOOM_TRIM : 1;
    {
      const px = player.position.x;
      const pz = player.position.z;
      const inWetland =
        !inFrostveil &&
        ((px >= WETLAND_BOUNDS.minX && px <= WETLAND_BOUNDS.maxX && pz >= WETLAND_BOUNDS.minZ && pz <= WETLAND_BOUNDS.maxZ) ||
          (px >= WETLAND_BOUNDS.corridorMinX && px <= WETLAND_BOUNDS.corridorMaxX && pz >= WETLAND_BOUNDS.corridorMinZ && pz <= WETLAND_BOUNDS.corridorMaxZ));
      const regionKey = inFrostveil ? 'frostveil' : inWetland ? 'wetland' : 'xinglan';
      if (lastRegionKey !== null && lastRegionKey !== regionKey) ui.clearToasts();
      lastRegionKey = regionKey;
      currentBiome = regionKey;
      const windDist = Math.hypot(
        px - FROSTVEIL_SPOTS.windRidge.x,
        pz - FROSTVEIL_SPOTS.windRidge.z,
      );
      const windProximity = Math.max(0.4, Math.min(1, 1.15 - windDist / 220));
      frostveilSystem.update(worldTime, dt, { x: px, z: pz }, weather);
      activeWeatherKind = weather?.kind ?? 'calm';
      audio.setWeatherAmbience(weather?.kind ?? 'calm', windProximity);
      audio.setBiomeAmbience(regionKey);
      syncMusicTarget();
    }
    audio.update(worldTime, dt, {
      speed: player.speed,
      grounded: player.grounded,
      sprinting: player.sprinting,
      wading: player.wading,
    });
    // Phase 10-C: low-frequency ambient chat between Xinglan's resident NPCs.
    // Only fires when both are nearby and the player can plausibly overhear.
    if (currentBiome === 'xinglan') {
      ambientChatTimer -= dt;
      if (ambientChatTimer <= 0) {
        const keeper = npcSystem.getNpc('keeper');
        const artisan = npcSystem.getNpc('artisan');
        const pairClose =
          keeper &&
          artisan &&
          Math.hypot(keeper.x - artisan.x, keeper.z - artisan.z) < 13 &&
          Math.hypot(keeper.x - player.position.x, keeper.z - player.position.z) < 16;
        if (pairClose) {
          const entry = AMBIENT_CHAT_LINES[ambientChatCount % AMBIENT_CHAT_LINES.length]!;
          ui.toast('星岚驿 · 闲谈', entry.toast, 'normal');
          // Phase 16-C: ambient line plays with short voice + subtitle; never steals dialogue focus.
          if (overlays.size() === 0 && !bossCinematic) {
            ui.showSubtitle(entry.speaker === 'keeper' ? '岑岚' : '闻砚', entry.text, 3200);
            voice.playForText(entry.speaker, entry.text);
          }
          ambientChatLast = entry.toast;
          ambientChatCount += 1;
          ambientChatTimer = 78;
        } else {
          ambientChatTimer = 20;
        }
      }
    } else if (ambientChatTimer < 24) {
      ambientChatTimer = 24;
    }

    const interactionTarget = updateInteractionPrompt();
    if (input.consumeInteract() && interactionTarget) {
      // HUD target and executed target come from the same evaluation, so
      // combat state changes can never execute a stale interaction or lie in
      // the prompt.
      handleInteract(interactionTarget);
    }
    if (mode !== 'playing') return;

    tickTutorial(dt);
    tickPlayingTimers(dt, realDt);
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
    pixelRatio = Math.min(
      getQualityProfile(qualityProfileName).maxPixelRatio,
      (window.devicePixelRatio || 1) * getQualityProfile(qualityProfileName).pixelRatioScale,
    );
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);
    const camera = cameraController.camera;
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
  }

  function beginNewJourney(): void {
    resetForNewGame();
    setMode('intro');
    ui.startIntro();
  }

  // UI hooks.
  ui.bind({
    onStartNew() {
      void audio.unlock();
      music.retry();
      audio.playUiClick();
      if (savedGameCache) {
        // Phase 15-A: in-game confirmation instead of window.confirm (blocked
        // or suppressed in embedded browsers, and easy to mis-click).
        void ui
          .showConfirm({
            kicker: '新的旅程',
            title: '覆盖当前存档？',
            message:
              '开始新的旅程会清除现有进度：信标、任务、行囊、采集点与主线记录都会从零开始，且无法恢复。',
            confirmLabel: '覆盖并重新开始',
            cancelLabel: '保留存档',
          })
          .then((confirmed) => {
            if (!confirmed) return;
            beginNewJourney();
          });
        return;
      }
      beginNewJourney();
    },
    onContinue() {
      void audio.unlock();
      music.retry();
      audio.playUiClick();
      if (!savedGameCache) {
        ui.toast('未找到存档', '可以开始一段新的旅程。', 'warn');
        return;
      }
      applySaveToGame(savedGameCache);
      enterPlaying(false);
      ui.toast('旅程已恢复', '位置、镜头、行囊、装备与采集状态均已载入。', 'good');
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
    onExportSave() {
      return exportSaveCode();
    },
    onImportSave(code) {
      return importSaveCode(code);
    },
    onReturnTitle() {
      void returnToTitle();
    },
    onToggleSound() {
      void audio.unlock();
      music.retry();
      const next = !audio.isEnabled();
      audio.setEnabled(next);
      music.sync();
      updateSoundUI();
      return next;
    },
    onContinueExplore() {
      continueExploring();
    },
    onEndingContinue() {
      closeEnding();
    },
    onToggleInventory() {
      if (mode !== 'playing') return;
      if (inventoryOpen) closeInventory();
      else if (stationOpenId === null) openInventory();
    },
    onInventorySelect(index) {
      selectInventorySlot(index);
    },
    onInventoryUse() {
      useSelectedItem();
    },
    onInventoryEquip() {
      equipSelectedItem();
    },
    onInventoryUnequip(slot) {
      unequipSlotItem(slot);
    },
    onInventoryDrop() {
      dropSelectedItem();
    },
    onInventoryClose() {
      closeInventory();
    },
    onRecipeCraft(recipeId) {
      beginCraft(recipeId);
    },
    onStationTab(tab) {
      if (stationOpenId !== 'workbench' || craftingState || enhancingState) return;
      stationTab = tab;
      stationFeedback = null;
      audio.playUiClick();
      refreshStationUI();
    },
    onEnhanceItem(itemId) {
      beginEnhance(itemId);
    },
    onStationClose() {
      closeStation();
    },
    onToggleQuestLog() {
      if (questLogOpen) closeQuestLog();
      else if (!overlays.isOpen()) openQuestLog();
    },
    onQuestLogClose() {
      closeQuestLog();
    },
    onToggleJournal() {
      if (journalOpen) closeJournal();
      else if (!overlays.isOpen()) openJournal();
    },
    onJournalClose() {
      closeJournal();
    },
    onJournalTab(tab) {
      journalTab = tab;
      audio.playUiClick();
      refreshJournalPanel();
    },
    onJournalRead(id) {
      handleJournalRead(id);
    },
    onCrossRegionAction(id, action) {
      handleCrossRegionAction(id, action);
    },
    onTutorialDismiss() {
      dismissTutorialHint();
    },
    onTutorialDisable() {
      disableTutorialHints();
    },
    onTutorialToggle() {
      return toggleTutorialHints();
    },
    onApplyRecommendedQuality() {
      const name = deviceProfile.recommended;
      applyQualityProfile(name);
      saveQualityPreference(name);
      ui.setQualitySelection(name);
      ui.toast('已采用设备建议画质', getQualityProfile(name).notes, 'normal');
    },
    onDialogueAdvance() {
      handleDialogueAdvance();
    },
    onDialogueChoice(index) {
      handleDialogueChoice(index);
    },
    onDialogueClose() {
      if (overlays.top()?.kind === 'lore') closeLore();
      else closeDialogue();
    },
    onDialogueVoiceSkip() {
      voice.skip();
    },
    onVolumeChange(bus, value) {
      changeVolumeBus(bus, value);
    },
    onQualityChange(name) {
      applyQualityProfile(name);
      saveQualityPreference(name);
    },
  });

  async function saveGameManually(): Promise<void> {
    const saved = await persistGame('手动存档', false);
    if (saved) {
      ui.toast('存档已写入', `位置、信标与镜头状态已保存（${formatSavedAtLabel(saved.savedAt)}）。`, 'good');
    }
  }

  /**
   * EW-03: pause-menu save backup. Export serializes the live save snapshot into
   * a portable code; import validates the code, runs the standard migration /
   * sanitize chain and only then replaces the current save — a bad code throws
   * nothing away.
   */
  function exportSaveCode(): { ok: boolean; code?: string; message: string } {
    try {
      const save = buildSaveGame('导出存档');
      const code = encodeSaveCode(save);
      return {
        ok: true,
        code,
        message: `已生成存档码（${code.length} 字符，复制到文本框并已尝试复制到剪贴板）。请妥善保存，任何拿到它的人都能读取你的存档。`,
      };
    } catch (error) {
      console.error('[Everworld] Save export failed:', error);
      return { ok: false, message: '导出失败：当前存档状态无法序列化，现有存档未改动。' };
    }
  }

  async function importSaveCode(code: string): Promise<{ ok: boolean; message: string; tone?: 'normal' | 'good' | 'warn' }> {
    const decoded = decodeSaveCode(code);
    if (!decoded.ok) {
      return { ok: false, message: `导入失败：${saveCodeErrorMessage(decoded.reason)}`, tone: 'warn' };
    }
    try {
      // Re-stamp savedAt so the imported copy is newer than whatever this
      // browser currently mirrors, and the storage layer accepts it.
      const imported: SaveGame = { ...decoded.save, savedAt: new Date().toISOString() };
      applySaveToGame(imported);
      const backend = await storage.save(imported);
      savedGameCache = imported;
      lastSaveAt = imported.savedAt;
      lastSaveBackend = backend;
      lastSaveLabel = `导入存档 · ${formatSavedAtLabel(imported.savedAt)}`;
      ui.setSaveStatus(lastSaveLabel, false);
      if (mode === 'paused') {
        ui.showPause({
          objectiveTitle: getHudData().objectiveTitle,
          distance: stats.distanceTraveled,
          playTime: stats.playTime,
          saveStatus: lastSaveLabel,
          defeatedEnemies: gameStore.getState().combat.enemiesDefeated,
        });
      }
      updateHUDNow();
      const migratedNote = decoded.fromVersion !== imported.version ? `（已从 v${decoded.fromVersion} 迁移到 v${imported.version}）` : '';
      ui.toast('存档已导入', `位置、行囊、任务进度与熟练度均已恢复${migratedNote}。`, 'good');
      return { ok: true, message: `导入成功${migratedNote}：已恢复到第 ${imported.worldTime.day} 日，并写回本机存档。`, tone: 'good' };
    } catch (error) {
      console.error('[Everworld] Save import failed:', error);
      return { ok: false, message: '导入失败：写入本机存档时出错，请重试或检查浏览器存储权限。', tone: 'warn' };
    }
  }

  input.attach();
  touchControls.attach();
  input.onPointerLockLost = () => {
    if (mode === 'playing') pauseGame();
  };

  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', (event) => {
    if (mode === 'intro') {
      if (event.code === 'Space' || event.code === 'Enter') {
        event.preventDefault();
        ui.advanceIntro();
        return;
      }
    }
    if (mode === 'paused' && event.code === 'Escape' && performance.now() - pausedAt > 220) {
      event.preventDefault();
      resumeGame();
      return;
    }
    if (mode !== 'playing') return;
    if (overlays.size() > 0) {
      const top = overlays.top();
      if (top?.kind === 'ending') {
        if (
          event.code === 'Escape' ||
          event.code === 'KeyE' ||
          event.code === 'Space' ||
          event.code === 'Enter'
        ) {
          event.preventDefault();
          closeEnding();
        }
        return;
      }
      if (top?.kind === 'inventory') {
        if (event.code === 'Escape' || event.code === 'KeyB') {
          event.preventDefault();
          closeInventory();
        }
        return;
      }
      if (top?.kind === 'station') {
        if (event.code === 'Escape') {
          event.preventDefault();
          closeStation();
        }
        return;
      }
      if (top?.kind === 'lore') {
        if (
          event.code === 'Escape' ||
          event.code === 'KeyE' ||
          event.code === 'Space' ||
          event.code === 'Enter'
        ) {
          event.preventDefault();
          closeLore();
        }
        return;
      }
      if (top?.kind === 'dialogue') {
        if (event.code === 'Escape') {
          event.preventDefault();
          closeDialogue();
        } else if (event.code === 'KeyX') {
          // Phase 16-C: X skips the current voice line without advancing the dialogue.
          event.preventDefault();
          if (!event.repeat) voice.skip();
        } else if (event.code === 'KeyE' || event.code === 'Space' || event.code === 'Enter') {
          event.preventDefault();
          handleDialogueAdvance();
        } else {
          // Phase 15-A: number keys 1-9 pick the matching visible choice.
          const choiceIndex = dialogueChoiceIndexFromCode(event.code);
          if (choiceIndex !== null) {
            event.preventDefault();
            if (!event.repeat) handleDialogueChoice(choiceIndex);
          }
        }
        return;
      }
      if (top?.kind === 'questLog') {
        if (event.code === 'Escape' || event.code === 'KeyL') {
          event.preventDefault();
          closeQuestLog();
        }
        return;
      }
      if (top?.kind === 'journal') {
        if (event.code === 'Escape' || event.code === 'KeyV') {
          event.preventDefault();
          closeJournal();
        }
        return;
      }
      return;
    }
    if (tutorialActiveId !== null && (event.code === 'Enter' || event.code === 'KeyX')) {
      // Pointer lock routes mouse clicks to the canvas, so the hint card must also be
      // dismissible from the keyboard while playing.
      event.preventDefault();
      dismissTutorialHint();
      return;
    }
    if (event.code === 'KeyC') {
      // EW-05: the fold buttons live on the HUD, which pointer lock makes mouse-unreachable
      // (11A-01), so the proficiency detail also opens/closes from the keyboard.
      event.preventDefault();
      if (!event.repeat) ui.toggleProficiencyExpanded();
      return;
    }
    if (event.code === 'KeyT') {
      event.preventDefault();
      if (!event.repeat) ui.toggleQuestCollapsed();
      return;
    }
    if (event.code === 'KeyB') {
      event.preventDefault();
      openInventory();
    } else if (event.code === 'KeyL') {
      event.preventDefault();
      openQuestLog();
    } else if (event.code === 'KeyV') {
      event.preventDefault();
      openJournal();
    }
  });
  window.addEventListener('pagehide', () => {
    voice.stop();
    voice.dispose();
    music.dispose();
    combatFx.dispose();
    if (mode === 'playing' || mode === 'paused' || mode === 'complete') {
      // Phase 15-A: flush synchronously first — an async IDB write started here
      // is typically abandoned when the page unloads.
      persistGameSync('离开页面');
      void persistGame('自动存档', false);
    }
    destroyed = true;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      voice.stop();
      cameraImpulse.reset();
      if (mode === 'playing' || mode === 'paused' || mode === 'complete') {
        persistGameSync('切出页面');
      }
      return;
    }
    recoverInputFocus();
  });
  window.addEventListener('focus', recoverInputFocus);

  /**
   * Phase 15-A: unified focus recovery. If the tab regains focus (or a frame
   * observes gameplay running) while the input controller is still disabled or
   * holding stale queues, restore it instead of leaving keys dead.
   */
  function recoverInputFocus(): void {
    if (mode !== 'playing' || overlays.size() > 0) return;
    if (!input.isEnabled()) {
      input.resetState();
      input.setEnabled(true);
    }
    hudTimer = 1;
  }

  // Debug / QA API (read, teleport, save; interaction itself is exercised through real key input).
  function getRenderBreakdown(): RenderBreakdown {
    const groups: RenderBreakdownGroup[] = [];
    const materialIds = new Set<string>();
    const geometryIds = new Set<string>();
    const textureIds = new Set<string>();
    const total = { meshes: 0, visibleMeshes: 0, shadowCasters: 0, visibleTriangles: 0 };
    const collectTextures = (material: THREE.Material): void => {
      for (const value of Object.values(material)) {
        if (value && typeof value === 'object' && (value as THREE.Texture).isTexture) {
          textureIds.add((value as THREE.Texture).uuid);
        }
      }
    };
    const children = world.scene.children;
    children.forEach((rootChild, index) => {
      const group: RenderBreakdownGroup = {
        name:
          rootChild === character.group
            ? 'character'
            : rootChild === enemySystem.group
              ? 'enemySystem'
              : rootChild.name || `${rootChild.type}#${index}`,
        meshes: 0,
        visibleMeshes: 0,
        instancedMeshes: 0,
        instances: 0,
        shadowCasters: 0,
        visibleTriangles: 0,
      };
      const walk = (object: THREE.Object3D, parentVisible: boolean): void => {
        const visible = parentVisible && object.visible;
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh) {
          group.meshes += 1;
          total.meshes += 1;
          const instanced = (mesh as THREE.InstancedMesh).isInstancedMesh === true;
          const count = instanced ? (mesh as THREE.InstancedMesh).count : 1;
          if (instanced) {
            group.instancedMeshes += 1;
            group.instances += count;
          }
          const geometry = mesh.geometry;
          const triangles = geometry
            ? Math.floor((geometry.index ? geometry.index.count : (geometry.getAttribute('position')?.count ?? 0)) / 3) * count
            : 0;
          if (visible) {
            group.visibleMeshes += 1;
            group.visibleTriangles += triangles;
            total.visibleMeshes += 1;
            total.visibleTriangles += triangles;
          }
          if (mesh.castShadow) {
            group.shadowCasters += 1;
            total.shadowCasters += 1;
          }
          if (geometry) geometryIds.add(geometry.uuid);
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const material of materials) {
            if (!material) continue;
            materialIds.add(material.uuid);
            collectTextures(material);
          }
        }
        for (const child of object.children) walk(child, visible);
      };
      walk(rootChild, true);
      groups.push(group);
    });
    groups.sort((a, b) => b.visibleMeshes - a.visibleMeshes || b.meshes - a.meshes);
    return {
      groups,
      totals: {
        ...total,
        materials: materialIds.size,
        geometries: geometryIds.size,
        textures: textureIds.size,
      },
    };
  }

  function getSnapshot(): DebugSnapshot {
    const camera = cameraController.camera;
    const info = renderer.info;
    const state = gameStore.getState();
    const attrs = getDerivedAttributes();
    const now = Date.now();
    const lanternRemainingMs = Math.max(0, state.life.lanternOilUntil - now);
    const inventory = state.inventory;
    return {
      version: 'phase08-visual',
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
      cameraOcclusion: {
        shoulderOffset: cameraController.shoulderOffset,
        focusActive: cameraFocusActive,
        occlusionRatio: cameraController.occlusionRatio,
        occluded: cameraController.occluded,
        playerFade: playerCameraFade,
      },
      quality: (() => {
        const profile = getQualityProfile(qualityProfileName);
        const fog = world.scene.fog;
        return {
          profile: qualityProfileName,
          pixelRatio: renderer.getPixelRatio(),
          cameraFar: cameraController.camera.far,
          shadows: profile.shadows,
          shadowPassActive: renderer.shadowMap.autoUpdate,
          bloom: bloomPass.enabled,
          fogDensity: fog && 'density' in fog ? (fog as THREE.FogExp2).density : 0,
          vegetationScale: profile.vegetationScale,
          lodBias: profile.lodBias,
          shadowExtent: profile.shadowExtent,
          vegetation: world.nature.getDebugState(),
        };
      })(),
      frostveil: (() => {
        const weather = frostveilWeatherAt(state.worldTime.day, state.worldTime.minuteOfDay);
        return {
          active: frostveilSystem.active,
          playerInside: isInsideFrostveil(player.position.x, player.position.z, 2),
          state: { ...state.frostveil },
          clues: frostveilClueCount(state.frostveil),
          observatoryReady: observatoryReady(state.frostveil),
          weather: {
            kind: weather.kind,
            label: weather.label,
            fogMultiplier: weather.fogMultiplier,
            exposureMultiplier: weather.exposureMultiplier,
            bloomMultiplier: weather.bloomMultiplier,
            slotId: weather.slotId,
            minutesRemaining: weather.minutesRemaining,
          },
          questSummary: frostveilSideContentSummary(state.frostveil),
          system: frostveilSystem.getDebugState(),
        };
      })(),
      progress: {
        activatedBeacons: [...progress.activatedBeacons],
        gateCompleted: progress.gateCompleted,
      },
      mainline: {
        state: cloneMainline(state.mainline),
        view: getMainlineView(state.mainline),
        activeEnemyIds: getMainlineEnemyActiveIds(state.mainline),
      },
      mainlineGuidance: getMainlineGuidanceNow(state),
      bossBanner: ui.getBossBannerState(),
      ending: {
        visible: overlays.top()?.kind === 'ending',
        chapter: document.getElementById('ending-chapter')?.textContent ?? '',
        subtitle: document.getElementById('ending-subtitle')?.textContent ?? '',
        title: document.getElementById('ending-title')?.textContent ?? '',
        continueLabel: document.getElementById('btn-ending-continue')?.textContent ?? '',
        continueHint: document.getElementById('ending-continue-hint')?.textContent ?? '',
        credits: Array.from(document.querySelectorAll('#ending-credits div')).map((el) => el.textContent ?? ''),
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
        threatDistance: enemySystem.getThreatDistance(
          player.position.x,
          player.position.z,
          INTERACTION_THREAT_RADIUS,
        ),
      },
      attributes: {
        maxHp: attrs.maxHp,
        maxStamina: attrs.maxStamina,
        attack: attrs.attack,
        defense: attrs.defense,
        critChance: attrs.critChance,
        critMultiplier: attrs.critMultiplier,
        moveSpeed: attrs.moveSpeed,
        attackSpeed: attrs.attackSpeed,
      },
      inventory: {
        capacity: inventory.capacity,
        usedSlots: countUsedSlots(inventory),
        slots: inventory.slots.map((slot) => (slot ? { itemId: slot.itemId, count: slot.count } : null)),
        equipment: { ...inventory.equipment },
        selectedIndex: selectedSlotIndex,
        open: inventoryOpen,
      },
      life: {
        depletedNodes: { ...state.life.depletedNodes },
        lanternOilUntil: state.life.lanternOilUntil,
        lanternActive: lanternRemainingMs > 0,
        lanternRemainingMs: Math.round(lanternRemainingMs),
        restCount: state.life.restCount,
        crafts: state.life.crafts,
        totalGathered: state.life.totalGathered,
      },
      worldTime: (() => {
        const clock = formatWorldClock(state.worldTime);
        return {
          ...state.worldTime,
          phase: getTimePhase(state.worldTime.minuteOfDay),
          phaseLabel: clock.phaseLabel,
          clockLabel: clock.label,
        };
      })(),
      environment: {
        phase: dayNightSample.phase,
        sunIntensity: dayNightSample.sunIntensity,
        hemiIntensity: dayNightSample.hemiIntensity,
        exposure: dayNightSample.exposure,
        lampFactor: dayNightSample.lampFactor,
        starIntensity: dayNightSample.starIntensity,
        moteIntensity: dayNightSample.moteIntensity,
        fogDensity: dayNightSample.fogDensity,
        sunDirection: {
          x: dayNightSample.sunDirectionX,
          y: dayNightSample.sunDirectionY,
          z: dayNightSample.sunDirectionZ,
        },
      },
      npcs: npcSystem.getNpcs().map((npc) => ({
        id: npc.id,
        name: npc.name,
        role: npc.role,
        x: npc.x,
        z: npc.z,
        activity: npc.activity,
        activityLabel: npc.activityLabel,
        phase: npc.phase,
        moving: npc.moving,
        entityId: npc.entityId,
      })),
      dialogue:
        dialogueOpen && dialogueTree && dialogueState && dialogueNpcId
          ? {
              open: true,
              npcId: dialogueNpcId,
              nodeId: dialogueState.nodeId,
              lineIndex: dialogueState.lineIndex,
              text: getCurrentDialogueLine(dialogueTree, dialogueState),
              isLastLine: isAtLastDialogueLine(dialogueTree, dialogueState),
              choices: getVisibleDialogueChoices(dialogueTree, dialogueState).map((choice) => choice.label),
            }
          : { open: false, npcId: null, nodeId: null, lineIndex: 0, text: '', isLastLine: false, choices: [] },
      overlayTop: overlays.top()?.kind ?? null,
      quests: {
        ember: { ...state.quests.ember },
        highland: { ...state.quests.highland },
        night: { ...state.quests.night },
        flags: { ...state.quests.flags },
        patrolSites: { ...state.quests.patrolSites },
        patrolVisited: countPatrolVisited(state.quests),
        tracker: getQuestTracker(state.quests, state.inventory),
        guidance: getFirstHourGuidance(state)?.text ?? null,
      },
      ui: {
        inventoryOpen,
        stationOpen: stationOpenId !== null,
        stationId: stationOpenId,
        dialogueOpen,
        questLogOpen,
        gathering: gatherState?.nodeId ?? null,
        gatherProgress: gatherState ? Math.min(1, gatherState.elapsed / Math.max(0.05, gatherState.duration)) : 0,
        resting: restState !== null,
        restProgress: restState ? Math.min(1, restState.elapsed / Math.max(0.05, restState.duration)) : 0,
        craftingRecipeId: craftingState?.recipeId ?? null,
        craftingProgress: craftingState
          ? Math.min(1, craftingState.elapsed / Math.max(0.01, craftingState.duration))
          : 0,
        stationTab,
        enhancingItemId: enhancingState?.itemId ?? null,
        enhancingProgress: enhancingState
          ? Math.min(1, enhancingState.elapsed / Math.max(0.01, enhancingState.duration))
          : 0,
        feedback: stationFeedback?.text ?? inventoryFeedback?.text ?? null,
      },
      equipmentUpgrades: { ...state.equipmentUpgrades },
      daily: {
        day: state.daily.day,
        accepted: { ...state.daily.accepted },
        lit: { ...state.daily.lit },
        completed: { ...state.daily.completed },
      },
      npcChoices: { ...state.npcChoices },
      dailyStatus: {
        ferryLamp: getFerryLampStatus(state.daily, state.worldTime.day, state.wetland.visited),
        shallowSample: getShallowSampleStatus(state.daily, state.worldTime.day, state.wetland.visited),
      },
      artisan: { ...state.artisan },
      wetlandEvent: (() => {
        const ev = wetlandEventForDay(state.worldTime.day);
        return {
          kind: ev.kind,
          name: ev.name,
          day: state.worldTime.day,
          claimed: isWetlandEventClaimed(state.wetland, state.worldTime.day),
          siteX: ev.site.x,
          siteZ: ev.site.z,
          rewardItem: ev.reward.itemId,
          rewardQty: ev.reward.qty,
        };
      })(),
      lore: (() => {
        const top = overlays.top();
        const entry = top?.kind === 'lore' && top.id ? getLoreEntry(top.id) : null;
        return entry
          ? { open: true, id: entry.id, title: entry.title, category: entry.category }
          : { open: false, id: null, title: '', category: '' };
      })(),
      ferryLamp: {
        lit: isDailyLampLit(state.daily),
        glowVisible: wetlandLamp.isLit(),
        x: WETLAND_SPOTS.ferryLamp.x,
        z: WETLAND_SPOTS.ferryLamp.z,
      },
      minimapObjective: computeMinimapObjective(),
      loreEntries: LORE_ENTRIES.map((entry) => ({
        id: entry.id,
        title: entry.title,
        category: entry.category,
        x: entry.x,
        z: entry.z,
        read: state.wetland.loreRead.includes(entry.id),
        eventId: entry.eventId,
      })),
      wetlandChests: WETLAND_CHESTS.map((chest) => ({
        id: chest.id,
        key: chest.key,
        name: chest.name,
        opened: state.wetland.openedChests.includes(chest.key),
        x: chest.x,
        z: chest.z,
      })),
      world: {
        nodes: resourceSystem.getNodes(),
        stations: LIFE_STATIONS.map((station) => ({
          id: station.id,
          kind: station.kind,
          name: station.name,
          x: station.x,
          z: station.z,
        })),
      },
      state: {
        mode: state.mode,
        defeatedEnemyIds: [...state.combat.defeatedEnemies],
        worldFlags: { ...state.world.flags },
        quests: cloneQuests(state.quests),
        npcs: { talked: { ...state.npcs.talked } },
        proficiency: {
          exploration: { ...state.proficiency.exploration },
          combat: { ...state.proficiency.combat },
          life: { ...state.proficiency.life },
          claimedEvents: [...state.proficiency.claimedEvents],
          daily: { ...state.proficiency.daily },
        },
        wetland: {
          visited: state.wetland.visited,
          loreRead: [...state.wetland.loreRead],
          campCleared: state.wetland.campCleared,
          captainDefeated: state.wetland.captainDefeated,
          openedChests: [...state.wetland.openedChests],
          dailyDrops: { ...state.wetland.dailyDrops },
          eventDay: state.wetland.eventDay ?? 0,
          eventClaims: state.wetland.eventClaims ?? 0,
        },
        equipmentUpgrades: { ...state.equipmentUpgrades },
        daily: {
          day: state.daily.day,
          accepted: { ...state.daily.accepted },
          lit: { ...state.daily.lit },
          completed: { ...state.daily.completed },
        },
        npcChoices: { ...state.npcChoices },
      },
      proficiency: {
        exploration: { ...state.proficiency.exploration },
        combat: { ...state.proficiency.combat },
        life: { ...state.proficiency.life },
        claimedEvents: [...state.proficiency.claimedEvents],
        daily: { ...state.proficiency.daily },
        views: getProficiencyViews(state.proficiency).map((view) => ({
          track: view.track,
          level: view.level,
          xp: view.xp,
          progress: view.levelProgress,
          maxLevel: view.maxLevel,
        })),
        dailyCaps: { ...DAILY_REPEAT_XP_CAP },
        landmarks: LANDMARKS.map((landmark) => ({
          id: landmark.id,
          name: landmark.name,
          claimed: state.proficiency.claimedEvents.includes(`landmark:${landmark.id}`),
        })),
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
    cancelLifeChannel();
    player.teleport(x, z, yaw);
    player.stamina = player.maxStamina;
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
    getTouchState() {
      return touchControls.getDebugState();
    },
    getCameraObstacles() {
      return world.cameraObstacles.map((obstacle) => ({
        x: obstacle.x,
        z: obstacle.z,
        baseY: obstacle.baseY,
        stepY: obstacle.stepY,
        radii: [...obstacle.radii],
      }));
    },
    getMainlineState() {
      const mainline = gameStore.getState().mainline;
      return {
        mainline: cloneMainline(mainline),
        view: getMainlineView(mainline),
        activeEnemyIds: getMainlineEnemyActiveIds(mainline),
      };
    },
    debugAttack(heavy = false) {
      if (mode === 'playing' && overlays.size() === 0) {
        if (heavy) playerCombat.requestHeavy();
        else playerCombat.requestLight();
      }
      return getSnapshot();
    },
    debugMainlineTalk(npcId) {
      if (mode === 'playing') handleMainlineTalk(npcId);
      return getSnapshot();
    },
    debugPrepareMainline(taskId) {
      if (mode === 'playing') {
        qaMainlineStress = false;
        announcedMainlineEncounters.clear();
        ui.hideBossBanner();
        const next = createMainlinePrefix(taskId);
        commitState('qa-mainline-prefix', (current) => ({ ...current, mainline: next }));
        mainlineSpawnSignature = '';
        syncMainlineSpawns(true);
        updateHUDNow();
        drawMinimap(worldTime);
      }
      return getSnapshot();
    },
    debugMainlineStressSpawn() {
      if (mode === 'playing') {
        qaMainlineStress = true;
        announcedMainlineEncounters.clear();
        ui.hideBossBanner();
        mainlineSpawnSignature = 'qa-mainline-stress';
        enemySystem.setMainlineSpawns(
          ['elite-grove', 'elite-reed', 'elite-frost', 'boss-mire', 'boss-frost', 'boss-gate'],
          [],
          true,
        );
      }
      return getSnapshot();
    },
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
    teleportToNode(id: string) {
      const node = getResourceNodeDefinition(id);
      if (mode === 'playing' && node) {
        resetQaView(node.x, node.z + 1.9, 0);
      }
      return getSnapshot();
    },
    teleportToStation(id: string) {
      const station = getStationDefinition(id);
      if (mode === 'playing' && station) {
        resetQaView(station.x, station.z + station.approachOffset, 0);
      }
      return getSnapshot();
    },
    teleportToNpc(id: string) {
      const npc = npcSystem.getNpc(id as NpcId);
      if (mode === 'playing' && npc) {
        resetQaView(npc.x, npc.z + Math.min(1.6, npc.interactRadius * 0.7), 0);
      }
      return getSnapshot();
    },
    teleportToChest(id: string) {
      const chest = getWetlandChest(id);
      if (mode === 'playing' && chest) {
        resetQaView(chest.x, chest.z + 1.55, 0);
      }
      return getSnapshot();
    },
    teleportToLore(id: string) {
      if (mode !== 'playing' || !isLoreId(id)) return getSnapshot();
      const anchors: Record<string, { x: number; z: number }> = {
        'lore-ferry-stone': { x: -22.6, z: 86.6 },
        'lore-ferry-log': { x: -18.6, z: 87.5 },
        'lore-tower-plate': { x: 34.25, z: 103.2 },
        'lore-tower-page': { x: 34.5, z: 113.0 },
        'lore-reed-post': { x: 22.3, z: 95.55 },
      };
      const anchor = anchors[id];
      if (anchor) resetQaView(anchor.x, anchor.z, 0);
      return getSnapshot();
    },
    teleportToFerryLamp() {
      if (mode === 'playing') {
        const lamp = WETLAND_SPOTS.ferryLamp;
        resetQaView(lamp.x - 1.15, lamp.z, 0);
      }
      return getSnapshot();
    },
    teleportToFrostveil(spot) {
      if (mode === 'playing') {
        const anchors: Record<typeof spot, { x: number; z: number; yaw: number }> = {
          gate: { x: FROSTVEIL_SPOTS.northGate.x, z: FROSTVEIL_SPOTS.northGate.z + 2.2, yaw: 0 },
          basin: { x: FROSTVEIL_SPOTS.basinShrine.x, z: FROSTVEIL_SPOTS.basinShrine.z + 1.8, yaw: 0 },
          ridge: { x: FROSTVEIL_SPOTS.windRidge.x, z: FROSTVEIL_SPOTS.windRidge.z + 1.8, yaw: 0 },
          observatory: { x: FROSTVEIL_SPOTS.observatoryDial.x, z: FROSTVEIL_SPOTS.observatoryDial.z + 2.0, yaw: 0 },
          'salt-node': { x: FROSTVEIL_SPOTS.saltNode.x, z: FROSTVEIL_SPOTS.saltNode.z + 1.8, yaw: 0 },
          'crystal-node': { x: FROSTVEIL_SPOTS.crystalNode.x, z: FROSTVEIL_SPOTS.crystalNode.z + 1.8, yaw: 0 },
          'gate-return': { x: 0, z: -53.5, yaw: Math.PI },
          // Phase 09-C content anchors (kept inside each interaction radius, clear of neighbours).
          'archive-case': { x: 11.2, z: -102.0, yaw: 0 },
          'archive-mirror': { x: 14.5, z: -105.6, yaw: 0 },
          'archive-ledger': { x: 19.0, z: -129.0, yaw: 0 },
          'wind-strip': { x: 28.5, z: -139.4, yaw: 0 },
          overlook: { x: 22.0, z: -136.9, yaw: 0 },
          'wind-stele': { x: -6.2, z: -169.6, yaw: 0 },
          'puzzle-clue': { x: -15.4, z: -172.4, yaw: 0 },
          'puzzle-claim': { x: -10.0, z: -175.1, yaw: 0 },
          'mirror-0': { x: -16.8, z: -178.4, yaw: 0 },
          'mirror-1': { x: -11.9, z: -180.6, yaw: 0 },
          'mirror-2': { x: -3.2, z: -178.4, yaw: 0 },
        };
        const anchor = anchors[spot];
        if (anchor) {
          resetQaView(anchor.x, anchor.z, anchor.yaw);
          cameraController.update(0, player.position, world.colliders, true);
        }
      }
      return getSnapshot();
    },
    setProficiencyLevel(track: ProficiencyTrack, level: number) {
      const safeLevel = Math.max(1, Math.min(10, Math.floor(level)));
      const targetXp = PROFICIENCY_LEVEL_THRESHOLDS[safeLevel - 1] ?? 0;
      commitState('qa-proficiency-level', (state) => {
        const next = cloneProficiency(state.proficiency);
        if (targetXp > next[track].xp) {
          next[track].xp = targetXp;
          next[track].level = safeLevel;
        }
        return { ...state, proficiency: next };
      });
      syncEquipmentStats(true);
      hudTimer = 1;
      updateHUDNow();
      if (inventoryOpen) refreshInventoryUI();
      if (stationOpenId) refreshStationUI();
      return getSnapshot();
    },
    setCaptainRespawnRemaining(seconds: number) {
      enemySystem.setCaptainRespawnRemaining(seconds);
      return getSnapshot();
    },
    resetResources() {
      commitState('qa-reset-resources', (state) => ({
        ...state,
        life: { ...state.life, depletedNodes: {} },
      }));
      hudTimer = 1;
      updateHUDNow();
      updateInteractionPrompt();
      return getSnapshot();
    },
    awardProficiency(eventId: string) {
      awardProficiencyEvent(eventId);
      return getSnapshot();
    },
    grantItem(itemId: string, count = 1) {
      const result = addItem(gameStore.getState().inventory, itemId, count);
      if (result.ok) {
        commitState('qa-grant-item', (state) => ({ ...state, inventory: result.inventory }));
      }
      hudTimer = 1;
      updateHUDNow();
      if (inventoryOpen) refreshInventoryUI();
      if (stationOpenId) refreshStationUI();
      return getSnapshot();
    },
    resetEnemies() {
      enemySystem.resetAll(true);
      commitState('qa-reset-enemies', (state) => ({
        ...state,
        combat: { ...state.combat, defeatedEnemies: [], enemiesDefeated: 0 },
        world: { flags: { ...state.world.flags, campCleared: false } },
      }));
      syncQuestWorld(true);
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
    setWorldTime(day: number, minuteOfDay: number) {
      commitState('qa-world-time', (state) => ({
        ...state,
        worldTime: setWorldClock(state.worldTime, day, minuteOfDay),
      }));
      lastWorldPhase = getTimePhase(gameStore.getState().worldTime.minuteOfDay);
      refreshDayNightEnvironment();
      npcSystem.snapToSchedule(gameStore.getState().worldTime.minuteOfDay);
      hudTimer = 1;
      updateHUDNow();
      if (dialogueOpen) refreshOpenDialogueAfterStateChange();
      syncDailyState();
      return getSnapshot();
    },
    setTimeScale(scale: number) {
      commitState('qa-time-scale', (state) => ({
        ...state,
        worldTime: setWorldTimeScale(state.worldTime, scale),
      }));
      return getSnapshot();
    },
    advanceGameMinutes(minutes: number) {
      commitState('qa-advance-time', (state) => ({
        ...state,
        worldTime: advanceWorldTimeByGameMinutes(state.worldTime, minutes),
      }));
      lastWorldPhase = getTimePhase(gameStore.getState().worldTime.minuteOfDay);
      refreshDayNightEnvironment();
      npcSystem.snapToSchedule(gameStore.getState().worldTime.minuteOfDay);
      hudTimer = 1;
      updateHUDNow();
      if (dialogueOpen) refreshOpenDialogueAfterStateChange();
      syncDailyState();
      return getSnapshot();
    },
    getPerf() {
      return perf.getSummary();
    },
    getRenderBreakdown() {
      return getRenderBreakdown();
    },
    getBootProfile() {
      return bootProfiler.getProfile();
    },
    getScenePrewarmState() {
      return { state: scenePrewarmState, durationMs: scenePrewarmMs };
    },
    debugToast(title, message = '', tone = 'normal', hold = false) {
      ui.toast(title, message, tone, hold);
      return ui.getToastState();
    },
    getToastState() {
      return ui.getToastState();
    },
    debugClearToasts() {
      ui.clearToasts();
      return ui.getToastState();
    },
    getLivelinessDebug() {
      const stateNow = gameStore.getState();
      const fv = frostveilSystem.getDebugState();
      return {
        region: lastRegionKey ?? 'xinglan',
        weatherKind: activeWeatherKind,
        worldTime: { day: stateNow.worldTime.day, minuteOfDay: stateNow.worldTime.minuteOfDay },
        npcs: npcSystem.getLivelinessState(),
        wetland: world.nature.getDebugState().wetlandEcology,
        frostveil: {
          active: frostveilSystem.active,
          windAngle: fv.windAngle,
          windGust: fv.windGust,
          particleScale: fv.particleScale,
          activeDust: fv.activeDust,
          activeWind: fv.activeWind,
          weatherKind: fv.weatherKind,
          weatherParticlesVisible: fv.weatherParticlesVisible,
        },
        ambientChat: {
          count: ambientChatCount,
          last: ambientChatLast,
          nextIn: Math.round(Math.max(0, ambientChatTimer) * 10) / 10,
        },
      };
    },
    getRendererMemory() {
      return {
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        programs: renderer.info.programs?.length ?? 0,
      };
    },
    getSceneResourceReport() {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      const textures = new Set<THREE.Texture>();
      const geometryTypes: Record<string, number> = {};
      const materialNames: Record<string, number> = {};
      const textureTypes: Record<string, number> = {};
      const geometryIndex: Record<string, string> = {};
      const materialIndex: Record<string, string> = {};
      const textureIndex: Record<string, string> = {};
      let meshes = 0;
      let instancedMeshes = 0;
      let points = 0;
      let sprites = 0;
      let objects = 0;
      const recordTexture = (value: THREE.Texture, owner: string): void => {
        if (textures.has(value)) return;
        textures.add(value);
        const tKey = value.name || value.type;
        textureTypes[tKey] = (textureTypes[tKey] ?? 0) + 1;
        const image = value.image as { width?: number; height?: number } | undefined;
        textureIndex[value.uuid] = `${value.type}|${value.name || '-'}|${image?.width ?? '?'}x${image?.height ?? '?'}|owner=${owner}`;
      };
      const collectMaterial = (material: THREE.Material, owner: string): void => {
        if (materials.has(material)) return;
        materials.add(material);
        const key = material.name || material.type;
        materialNames[key] = (materialNames[key] ?? 0) + 1;
        materialIndex[material.uuid] = `${material.type}|${material.name || '-'}|owner=${owner}`;
        const record = material as unknown as Record<string, unknown>;
        for (const prop of Object.keys(record)) {
          const value = record[prop];
          if (value instanceof THREE.Texture) recordTexture(value, `${material.name || material.type}.${prop}`);
        }
        const uniforms = (material as THREE.ShaderMaterial).uniforms;
        if (uniforms && typeof uniforms === 'object') {
          for (const [uniformName, uniform] of Object.entries(uniforms)) {
            const value = (uniform as { value?: unknown } | null)?.value;
            if (value instanceof THREE.Texture) recordTexture(value, `${material.name || material.type}.uniform:${uniformName}`);
          }
        }
      };
      world.scene.traverse((object) => {
        objects += 1;
        const mesh = object as THREE.Mesh;
        const instanced = object as THREE.InstancedMesh;
        const pts = object as THREE.Points;
        const sprite = object as THREE.Sprite;
        if (sprite.isSprite) sprites += 1;
        if (pts.isPoints) points += 1;
        if (instanced.isInstancedMesh) instancedMeshes += 1;
        if (mesh.isMesh || pts.isPoints || sprite.isSprite) {
          if (mesh.isMesh) meshes += 1;
          const owner = `${object.name || object.type}${object.parent?.name ? `<${object.parent.name}` : ''}`;
          const geometry = (mesh as THREE.Mesh).geometry;
          if (geometry && !geometries.has(geometry)) {
            geometries.add(geometry);
            const key = geometry.name || geometry.type;
            geometryTypes[key] = (geometryTypes[key] ?? 0) + 1;
            const attrs = geometry.attributes ? Object.keys(geometry.attributes).join(',') : '';
            const vertexCount = geometry.getAttribute?.('position')?.count ?? 0;
            geometryIndex[geometry.uuid] = `${geometry.type}|${geometry.name || '-'}|v=${vertexCount}|attrs=${attrs}|owner=${owner}`;
          }
          const material = (mesh as THREE.Mesh).material;
          if (Array.isArray(material)) material.forEach((m) => collectMaterial(m, owner));
          else if (material) collectMaterial(material, owner);
        }
      });
      if (world.scene.environment instanceof THREE.Texture) {
        recordTexture(world.scene.environment, 'scene.environment');
      }
      const frostDebug = frostveilSystem.getDebugState();
      return {
        renderer: {
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          programs: renderer.info.programs?.length ?? 0,
        },
        scene: {
          geometries: geometries.size,
          materials: materials.size,
          textures: textures.size,
          meshes,
          instancedMeshes,
          points,
          sprites,
          objects,
        },
        geometryTypes,
        materialNames,
        textureTypes,
        geometryIndex,
        materialIndex,
        textureIndex,
        frostveilRootAttached: frostveilSystem.root.parent === world.scene,
        frostveilRootChildren: frostveilSystem.root.children.length,
        frostveilScope: frostDebug.scope,
        assetPipeline: getAssetPipelineStats(),
      };
    },
    getLodStates() {
      return {
        enemies: enemySystem.getLodStates(),
        npcs: npcSystem.getLodStates(),
        nature: world.nature.getDebugState(),
      };
    },
    getAssetState() {
      return collectAssetState();
    },
    getAssetPipelineStats() {
      return getAssetPipelineStats();
    },
    setCharacterAssetMode(mode: 'auto' | 'procedural') {
      characterAssetMode = mode;
      if (mode === 'procedural') {
        // Phase 06-A: keep the handle alive in app ownership so switching back
        // to 'auto' re-attaches the same live mixer/actions (no disposed-handle
        // AnimationMixer errors and no GLB re-parse).
        character.attachSkin(null, { dispose: false });
      } else if (characterAssetHandle) {
        character.attachSkin(characterAssetHandle);
      } else {
        void loadCharacterAsset();
      }
      return collectAssetState();
    },
    setNpcAssetMode(mode: 'auto' | 'procedural') {
      npcAssetMode = mode;
      if (mode === 'procedural') {
        npcSystem.attachSkin('keeper', null, { dispose: false });
        npcSystem.attachSkin('artisan', null, { dispose: false });
      } else {
        if (npcAssetHandle) npcSystem.attachSkin('keeper', npcAssetHandle);
        else void loadKeeperNpcAsset();
        if (artisanAssetHandle) npcSystem.attachSkin('artisan', artisanAssetHandle);
        else void loadArtisanNpcAsset();
      }
      return collectAssetState();
    },
    setEnemyAssetMode(mode: 'auto' | 'procedural') {
      enemyAssetMode = mode;
      if (mode === 'procedural') {
        enemySystem.attachMireMarauderSource(null, false);
      } else if (enemyAssetSource) {
        enemySystem.attachMireMarauderSource(enemyAssetSource, true);
      } else {
        void loadMireMarauderAsset();
      }
      return collectAssetState();
    },
    setQualityProfile(name: QualityProfileName) {
      applyQualityProfile(name);
      // QA metric: per-profile hit-stop peak (peak is otherwise a session-long running max).
      hitStopPeak = 0;
      hitStopRemaining = 0;
      return getSnapshot();
    },
    getDeviceProfile() {
      return {
        ...deviceProfile,
        activeProfile: qualityProfileName,
        savedPreference: readSavedQualityPreference(),
      };
    },
    getJournalState() {
      const state = gameStore.getState();
      return {
        journal: cloneJournal(state.journal),
        view: getJournalView(state.journal),
        crossRegion: cloneCrossRegion(state.crossRegion),
        crossView: getCrossRegionView(state.crossRegion, crossRegionContext()),
        activeTab: journalTab,
        open: journalOpen,
        runtime: {
          biome: currentBiome,
          frostveilArrived: frostveilArrivedSeen,
          weatherSeen: [...frostveilWeatherSeen],
        },
      };
    },
    getTutorialState() {
      return {
        tutorial: { seen: [...gameStore.getState().tutorial.seen], enabled: gameStore.getState().tutorial.enabled },
        activeHint: tutorialActiveId,
        hintVisible: tutorialActiveId !== null,
        context: { ...tutorialRuntime },
      };
    },
    debugForceTutorial(id: string) {
      if (TUTORIAL_HINT_MAP.has(id as TutorialHintId)) {
        showTutorialHintById(id as TutorialHintId, true);
      }
      return getSnapshot();
    },
    debugDismissTutorial() {
      dismissTutorialHint();
      return getSnapshot();
    },
    debugSetTutorialEnabled(enabled: boolean) {
      commitState('qa-tutorial-toggle', (current) => ({
        ...current,
        tutorial: setTutorialEnabled(current.tutorial, enabled),
      }));
      ui.setTutorialEnabled(enabled);
      if (!enabled) dismissTutorialHint();
      else tutorialCooldownUntil = performance.now() + 1200;
      return getSnapshot();
    },
    debugAcceptCrossRegion(id: string) {
      handleCrossRegionAction(id, 'accept');
      return getSnapshot();
    },
    debugTurnInCrossRegion(id: string) {
      handleCrossRegionAction(id, 'turnin');
      return getSnapshot();
    },
    artisanAction(action, itemId) {
      if (action === 'accept-side') handleArtisanSide('accept');
      else if (action === 'turnin-side') handleArtisanSide('turnin');
      else if (action === 'accept-commission') handleArtisanCommission('accept');
      else if (action === 'turnin-commission') handleArtisanCommission('turnin');
      else if (action === 'gift' && itemId) handleArtisanGift(itemId);
      return getSnapshot();
    },
    resetPerf(keepHeap = false) {
      perf.resetSamples({ keepHeap });
      return perf.getSummary();
    },
    skipIntro() {
      if (ui.isIntroActive()) ui.skipIntro();
      return getSnapshot();
    },
    getVoiceState() {
      return voice.getDebugState();
    },
    getMusicState() {
      return music.getDebugState();
    },
    getVolumeSettings() {
      return { ...volumeSettings };
    },
    getCombatPresentationState() {
      const fx = combatFx.getDebugState();
      return {
        quality: qualityProfileName,
        hitStopRemaining,
        impulseActive: cameraImpulse.isActive(),
        hitStopPeak,
        impulseFramesApplied,
        fx,
        bossCinematic: bossCinematic
          ? {
              enemyId: bossCinematic.enemyId,
              elapsed: bossCinematic.state.elapsed,
              duration: bossCinematic.state.duration,
            }
          : null,
        bossCinematicPlayed,
        bossVoiceCue: bossVoiceCue ? { ...bossVoiceCue } : null,
        subtitleVisible: ui.getSubtitleState(),
        voiceSkipVisible: ui.getVoiceSkipVisible(),
      };
    },
    skipBossCinematic() {
      if (bossCinematic) {
        endBossDefeatCinematic();
      }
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
    // v1.10.0: the BGM crossfade advances in every mode (title / intro / paused / complete too);
    // stepPlaying() only runs while 'playing', so updating the fade there left the title track silent.
    music.update(dt);

    if (mode === 'playing') {
      const clockDt = Number.isFinite(rawDt) ? Math.min(Math.max(rawDt, 0), 0.25) : dt;
      // Phase 16-B: hit stop only scales the simulation step (≤90 ms); world clock and
      // real-time timers below keep using un-scaled dt so mechanics/timing stay intact.
      let simDt = dt;
      if (hitStopRemaining > 0 && !bossCinematic) {
        simDt = dt * 0.12;
        hitStopRemaining = Math.max(0, hitStopRemaining - clockDt);
      }
      stepPlaying(simDt, clockDt);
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
        { weaponDrawn: false, lanternBoost: getLanternBoost() },
      );
      cameraController.update(dt, player.position, world.colliders);
    } else if (mode === 'intro') {
      updateCinematicCamera(worldTime, true);
    } else if (mode === 'title') {
      updateCinematicCamera(worldTime, false);
    }

    // Phase 16-B: pooled combat FX + camera impulse, applied after cameraController.update
    // and before world/render consume the camera. Cinematic mode owns the camera directly.
    combatFx.update(visualDt);
    if (mode === 'playing' && !bossCinematic) {
      cameraImpulse.update(dt);
      const impulseSample = cameraImpulse.sample();
      if (impulseSample.back !== 0 || impulseSample.up !== 0 || impulseSample.side !== 0 || impulseSample.pitch !== 0 || impulseSample.roll !== 0) {
        impulseFramesApplied += 1;
        applyCameraImpulse(cameraController.camera, impulseSample);
      }
    } else if (mode !== 'playing') {
      cameraImpulse.reset();
    }

    // Unified world-clock rule: time only advances during active exploration.
    // Pause, title, intro and any overlay (inventory/station/dialogue/journal) freeze it.
    // Phase 15-A: use real elapsed time capped at 0.25 s so low FPS (<20 fps)
    // does not slow the 30-minute day/night cycle; the day length itself is unchanged.
    if (mode === 'playing' && overlays.size() === 0) {
      const rawClockDt = Number.isFinite(rawDt) ? Math.min(Math.max(rawDt, 0), 0.25) : dt;
      advanceWorldClockTick(rawClockDt);
    }
    questSyncAccumulator -= dt;
    if (questSyncAccumulator <= 0) {
      questSyncAccumulator = 0.2;
      if (mode === 'playing' || mode === 'paused' || mode === 'complete') syncDailyState();
      syncQuestWorld();
      syncLandmarks();
    }
    mainlineSyncAccumulator -= dt;
    if (mainlineSyncAccumulator <= 0) {
      mainlineSyncAccumulator = 0.4;
      if (mode === 'playing') syncMainlineRuntime(true, '主线推进');
    }
    wetlandLamp.update(worldTime);
    dayNightSampleTimer += dt;
    if (dayNightSampleTimer >= 0.15) {
      dayNightSampleTimer = 0;
      refreshDayNightEnvironment();
    }
    const clockNow = gameStore.getState().worldTime.minuteOfDay;
    const npcSimActive = mode === 'playing' && overlays.size() === 0 && playerRespawnTimer <= 0;
    npcSystem.update(dt, clockNow, player.position.x, player.position.z, dayNightSample.lampFactor, npcSimActive, activeWeatherKind);

    if (mode === 'title' || mode === 'intro') {
      world.update(worldTime, visualDt, cameraController.camera, gateFocus, dayNightSample);
      audio.update(worldTime, visualDt, {
        speed: 0,
        grounded: true,
        sprinting: false,
        wading: false,
      });
    } else if (mode === 'playing') {
      world.update(worldTime, visualDt, cameraController.camera, player.position, dayNightSample);
    } else if (mode === 'complete') {
      world.update(worldTime, visualDt, cameraController.camera, player.position, dayNightSample);
      audio.update(worldTime, visualDt, {
        speed: 0,
        grounded: true,
        sprinting: false,
        wading: false,
      });
    } else if (mode === 'paused') {
      world.update(worldTime, 0, cameraController.camera, player.position, dayNightSample);
    }

    if (mode !== 'playing') {
      if (mode === 'title' || mode === 'intro' || mode === 'complete') {
        frostveilSystem.setActive(false);
        audio.setWeatherAmbience('calm');
        audio.setBiomeAmbience('xinglan');
        activeWeatherKind = 'calm';
        currentBiome = 'xinglan';
        weatherExposureMult = 1;
        weatherBloomMult = 1;
        if (mode === 'title') lastRegionKey = null;
      }
      frostveilSystem.update(worldTime, 0, undefined, null);
    }
    // Single authoritative fog-density write each frame: day-night baseline ×
    // quality profile fog scale × Frostveil weather multiplier (calm = 1).
    {
      const fog = world.scene.fog;
      if (fog && 'density' in fog) {
        const stateNow = gameStore.getState();
        const weatherMult = mode === 'playing' && frostveilSystem.active
          ? frostveilWeatherAt(stateNow.worldTime.day, stateNow.worldTime.minuteOfDay).fogMultiplier
          : 1;
        (fog as THREE.FogExp2).density = dayNightSample.fogDensity * qualityFogScale * weatherMult;
      }
    }
    // Life-simulation world visuals: resource nodes show depleted/regrowth
    // state from the persisted epoch timestamps, stations keep their ember lit.
    resourceSystem.update(worldTime, visualDt, gameStore.getState().life.depletedNodes, Date.now());
    lifeStations.update(worldTime, visualDt, restState !== null);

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
      bootProfiler.markFirstFrame();
      bootProfiler.finalize();
      // Defer GLB asset loading to the frame after first paint.
      window.setTimeout(startPhase05AssetLoad, 0);
    }
  }

  async function loadInitialSave(): Promise<SaveGame | null> {
    const primary = await storage.load().catch(() => null);
    const parsedPrimary = parseSaveGame(primary);
    if (parsedPrimary) return parsedPrimary;
    // The freshest copy failed validation; fall back to the other mirror.
    const fallback = await storage.loadFallback().catch(() => null);
    if (fallback === primary) return null;
    return parseSaveGame(fallback);
  }

  async function initialize(): Promise<void> {
    updateSoundUI();
    updateCinematicCamera(0, false);
    cameraController.camera.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    cameraController.camera.updateProjectionMatrix();

    const loaded: SaveGame | null = await loadInitialSave();
    bootProfiler.mark('save-load');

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
        inventory: cloneInventory(loaded.inventory),
        life: {
          ...loaded.life,
          depletedNodes: { ...loaded.life.depletedNodes },
        },
        worldTime: { ...loaded.worldTime },
        npcs: { talked: { ...loaded.npcs.talked } },
        quests: cloneQuests(loaded.quests),
        proficiency: cloneProficiency(loaded.proficiency),
        wetland: {
          visited: loaded.wetland.visited,
          loreRead: [...loaded.wetland.loreRead],
          campCleared: loaded.wetland.campCleared,
          captainDefeated: loaded.wetland.captainDefeated,
          openedChests: [...loaded.wetland.openedChests],
          dailyDrops: { ...loaded.wetland.dailyDrops },
          eventDay: loaded.wetland.eventDay ?? 0,
          eventClaims: loaded.wetland.eventClaims ?? 0,
        },
        equipmentUpgrades: { ...loaded.equipmentUpgrades },
        daily: sanitizeDaily(loaded.daily, loaded.worldTime.day),
        npcChoices: { ...loaded.npcChoices },
        artisan: normalizeArtisan(loaded.artisan, loaded.worldTime.day),
        frostveil: { ...loaded.frostveil },
        journal: cloneJournal(loaded.journal),
        crossRegion: cloneCrossRegion(loaded.crossRegion),
        tutorial: { seen: [...loaded.tutorial.seen], enabled: loaded.tutorial.enabled },
        mainline: sanitizeMainline(loaded.mainline),
      }));
      wetlandChests.update(0, loaded.wetland.openedChests);
      wetlandLamp.setLit(isDailyLampLit(gameStore.getState().daily));
      lastWorldPhase = getTimePhase(loaded.worldTime.minuteOfDay);
      refreshDayNightEnvironment();
      npcSystem.snapToSchedule(loaded.worldTime.minuteOfDay);
      audio.setEnabled(loaded.settings.soundEnabled);
      music.sync();
      updateSoundUI();
      syncWorldFromProgress(true);
      enemySystem.resetAll(true);
      enemySystem.restoreDefeated(loaded.combat.defeatedEnemies);
      mainlineSpawnSignature = '';
      syncMainlineSpawns(true);
      // Equipment from the loaded inventory determines max HP before HP is restored.
      syncEquipmentStats(false);
      playerCombat.setHp(loaded.combat.playerHp);
    }

    ui.showTitle({
      hasSave: loaded !== null,
      summary: loaded ? buildTitleSummary(loaded) : '',
    });
    setMode('title');
    ui.finishLoading();
    bootProfiler.markTitleShown();
    startPhase06AssetPrefetch();
    scheduleScenePrewarm();
    // Phase 06-A note: renderer.compileAsync was evaluated on this hardware and
    // made time-to-first-frame worse (1.64 s compileAsync + 3.53 s first render
    // vs ~1.5 s single first render), so the synchronous first render is kept.
    bootProfiler.mark('shader-compile-start');
    bootProfiler.mark('shader-compile-ready');
    lastFrame = performance.now();
    requestAnimationFrame(frame);
  }

  void initialize();
}