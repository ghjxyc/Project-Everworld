import { createStore, type Store } from '../core/store';
import { PLAYER_BASE_ATTRIBUTES } from '../core/combat';
import type { AppMode } from './ui';
import { createInitialProgress, type GameProgress } from './progression';
import {
  cloneInventory,
  createInventory,
  type InventoryState,
} from './inventory';
import { sanitizeEquipmentUpgrades } from './inventory';
import {
  createSaveGame,
  createInitialLife,
  createInitialNpcs,
  createInitialWetland,
  type SaveCombat,
  type SaveGame,
  type SaveLife,
  type SaveNpcs,
  type SaveWetland,
  type SaveWorld,
} from './save';
import {
  cloneQuests,
  createInitialQuests,
  type SaveQuests,
} from './quests';
import { createInitialWorldTime, type WorldTimeState } from './worldTime';
import { cloneProficiency, createInitialProficiency, type ProficiencyState } from './proficiency';
import {
  createInitialDaily,
  sanitizeDaily,
  sanitizeNpcChoices,
  type NpcChoices,
  type SaveDaily,
} from './wetlandStory';
import {
  cloneArtisan,
  createInitialArtisan,
  normalizeArtisan,
  type SaveArtisan,
} from './artisanStory';
import {
  cloneFrostveil,
  createInitialFrostveil,
  type SaveFrostveil,
} from './frostveilData';
import { cloneJournal, createInitialJournal, type SaveJournal } from './journal';
import { cloneCrossRegion, createInitialCrossRegion, type SaveCrossRegion } from './crossRegion';
import { cloneTutorial, createInitialTutorial, type SaveTutorial } from './tutorial';
import { cloneMainline, createInitialMainline, type SaveMainline } from './mainline';

/**
 * Single source of truth for cross-system game state. Rendering, UI, combat,
 * quests, inventory/crafting, world timers and save/load read from and write
 * through this store instead of keeping independent copies of persistent fields.
 */
export interface GameState {
  mode: AppMode;
  progress: GameProgress;
  stats: {
    playTime: number;
    distanceTraveled: number;
  };
  settings: {
    soundEnabled: boolean;
  };
  combat: SaveCombat;
  world: SaveWorld;
  inventory: InventoryState;
  life: SaveLife;
  worldTime: WorldTimeState;
  npcs: SaveNpcs;
  quests: SaveQuests;
  proficiency: ProficiencyState;
  wetland: SaveWetland;
  equipmentUpgrades: Record<string, number>;
  daily: SaveDaily;
  npcChoices: NpcChoices;
  artisan: SaveArtisan;
  frostveil: SaveFrostveil;
  journal: SaveJournal;
  crossRegion: SaveCrossRegion;
  tutorial: SaveTutorial;
  mainline: SaveMainline;
}

export function createInitialGameState(): GameState {
  return {
    mode: 'loading',
    progress: createInitialProgress(),
    stats: { playTime: 0, distanceTraveled: 0 },
    settings: { soundEnabled: true },
    combat: {
      playerHp: PLAYER_BASE_ATTRIBUTES.maxHp,
      maxHp: PLAYER_BASE_ATTRIBUTES.maxHp,
      defeatedEnemies: [],
      enemiesDefeated: 0,
    },
    world: { flags: {} },
    inventory: createInventory(),
    life: createInitialLife(),
    worldTime: createInitialWorldTime(),
    npcs: createInitialNpcs(),
    quests: createInitialQuests(),
    proficiency: createInitialProficiency(),
    wetland: createInitialWetland(),
    equipmentUpgrades: {},
    daily: createInitialDaily(),
    npcChoices: {},
    artisan: createInitialArtisan(),
    frostveil: createInitialFrostveil(),
    journal: createInitialJournal(),
    crossRegion: createInitialCrossRegion(),
    tutorial: createInitialTutorial(),
    mainline: createInitialMainline(),
  };
}

export function createGameStateStore(initial?: SaveGame | null): Store<GameState> {
  const base = createInitialGameState();
  if (!initial) return createStore(base);
  return createStore({
    ...base,
    progress: {
      activatedBeacons: [...initial.progress.activatedBeacons],
      gateCompleted: initial.progress.gateCompleted,
    },
    stats: { ...initial.stats },
    settings: { ...initial.settings },
    combat: {
      playerHp: initial.combat.playerHp,
      maxHp: initial.combat.maxHp,
      defeatedEnemies: [...initial.combat.defeatedEnemies],
      enemiesDefeated: initial.combat.enemiesDefeated,
    },
    world: { flags: { ...initial.world.flags } },
    inventory: cloneInventory(initial.inventory),
    life: { ...initial.life, depletedNodes: { ...initial.life.depletedNodes } },
    worldTime: { ...initial.worldTime },
    npcs: { talked: { ...initial.npcs.talked } },
    quests: cloneQuests(initial.quests),
    proficiency: cloneProficiency(initial.proficiency),
    wetland: {
      visited: initial.wetland.visited,
      loreRead: [...initial.wetland.loreRead],
      campCleared: initial.wetland.campCleared,
      captainDefeated: initial.wetland.captainDefeated,
      openedChests: [...initial.wetland.openedChests],
      dailyDrops: { ...initial.wetland.dailyDrops },
      eventDay: initial.wetland.eventDay ?? 0,
      eventClaims: initial.wetland.eventClaims ?? 0,
    },
    equipmentUpgrades: sanitizeEquipmentUpgrades(initial.equipmentUpgrades),
    daily: sanitizeDaily(initial.daily, initial.worldTime.day),
    npcChoices: sanitizeNpcChoices(initial.npcChoices),
    artisan: normalizeArtisan(initial.artisan, initial.worldTime.day),
    frostveil: cloneFrostveil(initial.frostveil),
    journal: cloneJournal(initial.journal),
    crossRegion: cloneCrossRegion(initial.crossRegion),
    tutorial: cloneTutorial(initial.tutorial),
    mainline: cloneMainline(initial.mainline),
  });
}

export function saveFromState(state: GameState, input: {
  player: SaveGame['player'];
  camera: SaveGame['camera'];
  savedAt?: string;
}): SaveGame {
  return createSaveGame({
    player: input.player,
    camera: input.camera,
    progress: state.progress,
    stats: state.stats,
    settings: state.settings,
    combat: state.combat,
    world: state.world,
    inventory: state.inventory,
    life: state.life,
    worldTime: state.worldTime,
    npcs: state.npcs,
    quests: state.quests,
    proficiency: state.proficiency,
    wetland: state.wetland,
    equipmentUpgrades: state.equipmentUpgrades,
    daily: state.daily,
    npcChoices: state.npcChoices,
    artisan: cloneArtisan(state.artisan),
    frostveil: cloneFrostveil(state.frostveil),
    journal: cloneJournal(state.journal),
    crossRegion: cloneCrossRegion(state.crossRegion),
    tutorial: cloneTutorial(state.tutorial),
    mainline: cloneMainline(state.mainline),
    savedAt: input.savedAt,
  });
}

export function setModeState(store: Store<GameState>, mode: AppMode): void {
  store.setState((previous) => (previous.mode === mode ? previous : { ...previous, mode }), 'mode');
}

export function addPlayStats(store: Store<GameState>, dt: number, moved: number): void {
  store.setState(
    (previous) => ({
      ...previous,
      stats: {
        playTime: previous.stats.playTime + dt,
        distanceTraveled: previous.stats.distanceTraveled + moved,
      },
    }),
    'stats',
  );
}