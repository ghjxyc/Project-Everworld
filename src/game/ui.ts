import { isQualityProfileName, type QualityProfileName } from './qualityProfiles';
import type { VolumeSettings, VoiceStatus } from './voice';
import type { EquipmentSlot, ItemIconId } from './items';
import { JOURNAL_CATEGORIES, type JournalView } from './journal';
import type { CrossRegionView } from './crossRegion';
import type { TutorialHintId } from './tutorial';

export interface JournalPanelView {
  activeTab: 'journal' | 'commissions';
  journal: JournalView;
  cross: CrossRegionView;
}

export interface TutorialHintView {
  id: TutorialHintId;
  keyHint: string;
  title: string;
  text: string;
}

export interface DeviceRecommendationView {
  text: string;
  recommended: QualityProfileName;
  recommendedLabel: string;
}

export interface ProficiencyHudView {
  track: string;
  shortName: string;
  level: number;
  progress: number;
  levelLabel: string;
  detail: string;
}

export type AppMode = 'loading' | 'title' | 'intro' | 'playing' | 'paused' | 'complete';

export interface HudData {
  regionName: string;
  regionSub: string;
  objectiveTitle: string;
  objectiveDetail: string;
  /** Phase 15-A: beacon pips only belong to the legacy beacon objective. */
  showBeaconPips: boolean;
  activatedBeacons: Set<string>;
  gateCompleted: boolean;
  stamina: number;
  exhausted: boolean;
  distance: number;
  wading: boolean;
  hp: number;
  maxHp: number;
  inventoryUsed: number;
  inventoryCapacity: number;
  lanternRemainingMs: number;
  worldClockLabel: string;
  worldPhase: string;
  questTracker: QuestTrackerView | null;
  questLogCount: number;
  proficiency: ProficiencyHudView[];
}

export interface QuestTrackerView {
  questId: string;
  title: string;
  step: string;
  statusLabel: string;
  progressText: string;
  guidanceText?: string;
}

export interface DialogueChoiceView {
  label: string;
}

export interface DialogueView {
  npcId: string;
  speakerName: string;
  speakerRole: string;
  text: string;
  lineIndex: number;
  lineCount: number;
  isLastLine: boolean;
  showChoices: boolean;
  choices: DialogueChoiceView[];
  /** Phase 04-C: lore entries reuse the dialogue card as a single-page read panel. */
  panelKind?: 'dialogue' | 'lore';
  loreId?: string;
}

export interface QuestLogEntryView {
  id: string;
  title: string;
  giver: string;
  status: 'not-started' | 'active' | 'completed';
  statusLabel: string;
  stepLabel: string;
  objective: string;
  reward: string;
  progressText: string;
}

export interface InventorySlotView {
  index: number;
  itemId: string | null;
  name: string;
  description: string;
  icon: ItemIconId | '';
  categoryLabel: string;
  count: number;
  stackLimit: number;
  selected: boolean;
  usable: boolean;
  equippable: boolean;
  statsLabel: string;
  /** Affix summary lines, e.g. "锋锐（攻击 +2）"; empty for non-equipment. */
  affixesLabel: string;
  /** Whether this item is currently worn in its slot. */
  equipped: boolean;
  /** Equip-slot name, e.g. "武器"; empty for non-equipment. */
  equipSlotLabel: string;
  /** Comparison against currently equipped item when equipment is selectable. */
  comparisonText: string;
  /** Enhancement badge, e.g. "强化 +2"; empty when level 0 or non-equipment. */
  upgradeLabel: string;
}

export interface EquippedCharmView {
  itemId: string;
  name: string;
  description: string;
  statsLabel: string;
  affixesLabel: string;
  icon: ItemIconId;
  upgradeLabel: string;
}

export interface InventoryView {
  capacity: number;
  usedSlots: number;
  slots: InventorySlotView[];
  equipment: Record<EquipmentSlot, EquippedCharmView | null>;
  selectedIndex: number | null;
  selected: InventorySlotView | null;
  stats: {
    hp: number;
    maxHp: number;
    attack: number;
    defense: number;
    critChance: number;
    maxStamina: number;
  };
  feedback: { text: string; tone: 'normal' | 'good' | 'warn' } | null;
}

export interface RecipeIngredientView {
  itemId: string;
  name: string;
  icon: ItemIconId;
  have: number;
  need: number;
  ok: boolean;
}

export interface RecipeView {
  id: string;
  name: string;
  description: string;
  icon: ItemIconId;
  outputName: string;
  outputCount: number;
  craftTimeMs: number;
  ingredients: RecipeIngredientView[];
  canCraft: boolean;
  requirementText: string;
  crafting: boolean;
  progress: number;
}

export interface EnhancementView {
  itemId: string;
  name: string;
  icon: ItemIconId;
  slotLabel: string;
  currentLevel: number;
  nextLevel: number;
  maxLevel: boolean;
  equipped: boolean;
  currentStatsLabel: string;
  nextStatsLabel: string;
  durationMs: number;
  ingredients: RecipeIngredientView[];
  canEnhance: boolean;
  requirementText: string;
  enhancing: boolean;
  progress: number;
}

export interface StationView {
  id: string;
  kind: 'workbench' | 'rest';
  kicker: string;
  title: string;
  subtitle: string;
  description: string;
  /** Active workbench tab; rest stations only use 'craft'. */
  tab: 'craft' | 'enhance';
  recipes: RecipeView[];
  enhancements: EnhancementView[];
  feedback: { text: string; tone: 'normal' | 'good' | 'warn' } | null;
  busy: boolean;
}

export interface EnemyBarData {
  name: string;
  hp: number;
  maxHp: number;
  stateLabel: string;
  aggro: boolean;
}

export interface TitleData {
  hasSave: boolean;
  summary: string;
}

export interface PauseData {
  objectiveTitle: string;
  distance: number;
  playTime: number;
  saveStatus: string;
  defeatedEnemies: number;
}

/** EW-03: result of an export / import action in the pause menu. */
export interface SaveTransferResult {
  ok: boolean;
  message: string;
  tone?: 'normal' | 'good' | 'warn';
}

export interface EndingView {
  chapter?: string;
  title: string;
  subtitle: string;
  paragraphs: string[];
  fates: { name: string; line: string }[];
  stats: { label: string; value: string }[];
  credits: string[];
  continueLabel: string;
  continueHint?: string;
}

export interface BossBannerView {
  kicker: string;
  title: string;
  hint: string;
  tone: 'elite' | 'boss' | 'phase';
}

export interface UIHooks {
  onStartNew(): void;
  onContinue(): void;
  onIntroFinished(): void;
  onResume(): void;
  onSave(): void;
  onReturnTitle(): void;
  onToggleSound(): boolean;
  onContinueExplore(): void;
  onToggleInventory(): void;
  onInventorySelect(index: number): void;
  onInventoryUse(): void;
  onInventoryEquip(): void;
  onInventoryUnequip(slot: EquipmentSlot): void;
  onInventoryDrop(): void;
  onInventoryClose(): void;
  onRecipeCraft(recipeId: string): void;
  onStationTab(tab: 'craft' | 'enhance'): void;
  onEnhanceItem(itemId: string): void;
  onStationClose(): void;
  onToggleQuestLog(): void;
  onQuestLogClose(): void;
  onDialogueAdvance(): void;
  onDialogueChoice(index: number): void;
  onDialogueClose(): void;
  onQualityChange?(name: QualityProfileName): void;
  onApplyRecommendedQuality?(): void;
  onToggleJournal?(): void;
  onJournalClose?(): void;
  onJournalTab?(tab: 'journal' | 'commissions'): void;
  onJournalRead?(id: string): void;
  onCrossRegionAction?(id: string, action: 'accept' | 'turnin'): void;
  onTutorialDismiss?(): void;
  onTutorialDisable?(): void;
  onTutorialToggle?(): boolean;
  onEndingContinue?(): void;
  /** Phase 16-C: independent volume buses (persisted by the app, never in save slots). */
  onVolumeChange?(bus: 'master' | 'music' | 'sfx' | 'voice', value: number): void;
  /** Phase 16-C: skip the currently playing dialogue voice without advancing. */
  onDialogueVoiceSkip?(): void;
  /** EW-03: build an export code for the current save (pause menu 「导出存档」). */
  onExportSave?(): { ok: boolean; code?: string; message: string };
  /** EW-03: validate and apply a pasted save code (pause menu 「导入存档」). */
  onImportSave?(code: string): Promise<SaveTransferResult> | SaveTransferResult;
}

export interface ConfirmDialogOptions {
  kicker?: string;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
}

export interface ObjectiveCompassView {
  visible: boolean;
  /** Screen-relative yaw in radians: 0 = straight ahead, positive = to the right. */
  angle: number;
  label: string;
  distanceText: string;
}

export interface NpcNameplateView {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface UISystem {
  bind(hooks: UIHooks): void;
  setMode(mode: AppMode): void;
  getMode(): AppMode;
  finishLoading(): void;
  showTitle(data: TitleData): void;
  hideTitle(): void;
  startIntro(): void;
  advanceIntro(): void;
  skipIntro(): void;
  isIntroActive(): boolean;
  showHUD(visible: boolean): void;
  updateHUD(data: HudData): void;
  updateEnemyBar(data: EnemyBarData | null): void;
  spawnDamageText(text: string, x: number, y: number, kind?: 'normal' | 'crit' | 'hurt' | 'dodge' | 'kill' | 'gain'): void;
  updatePerf(text: string): void;
  setPerfVisible(visible: boolean): void;
  isPerfVisible(): boolean;
  showPrompt(text: string, disabled?: boolean): void;
  hidePrompt(): void;
  /** Phase 15-A: in-game confirmation dialog (replaces window.confirm). */
  showConfirm(options: ConfirmDialogOptions): Promise<boolean>;
  updateObjectiveCompass(view: ObjectiveCompassView): void;
  updateNpcNameplates(plates: NpcNameplateView[]): void;
  toast(title: string, message?: string, tone?: 'normal' | 'good' | 'warn', hold?: boolean): void;
  /** Phase 10-B: clears queued/visible toasts (region switch, reset, title). */
  clearToasts(): void;
  /** Phase 10-B: observability for automated QA. */
  getToastState(): { visible: number; queued: number; priorities: number[]; titles: string[]; limit: number; combat: boolean };
  /** EW-05: fold controls for the left HUD column (mouse click + C / T hotkeys). */
  toggleProficiencyExpanded(): boolean;
  toggleQuestCollapsed(): boolean;
  getPanelCollapseState(): { proficiencyExpanded: boolean; questCollapsed: boolean };
  showPause(data: PauseData): void;
  hidePause(): void;
  updateSound(enabled: boolean): void;
  setQualitySelection(name: QualityProfileName): void;
  setSaveStatus(text: string, flash?: boolean): void;
  showComplete(distance: number, playTime: number): void;
  hideComplete(): void;
  showEnding(view: EndingView): void;
  hideEnding(): void;
  showBossBanner(view: BossBannerView): void;
  hideBossBanner(): void;
  getBossBannerState(): { visible: boolean; kicker: string; title: string; hint: string; tone: string };
  setCinematic(active: boolean): void;
  showFatalError(message: string): void;
  showInventory(view: InventoryView): void;
  updateInventory(view: InventoryView): void;
  hideInventory(): void;
  isInventoryOpen(): boolean;
  showStation(view: StationView): void;
  updateStation(view: StationView): void;
  hideStation(): void;
  isStationOpen(): boolean;
  playRestFlash(): void;
  updateQuestTracker(view: QuestTrackerView | null): void;
  showDialogue(view: DialogueView): void;
  updateDialogue(view: DialogueView): void;
  hideDialogue(): void;
  showQuestLog(entries: QuestLogEntryView[]): void;
  hideQuestLog(): void;
  showJournal(view: JournalPanelView): void;
  updateJournal(view: JournalPanelView): void;
  hideJournal(): void;
  isJournalOpen(): boolean;
  setDeviceRecommendation(info: DeviceRecommendationView): void;
  showTutorialHint(hint: TutorialHintView): void;
  hideTutorialHint(): void;
  setTutorialEnabled(enabled: boolean): void;
  /** Phase 16-C: dialogue voice indicator / skip button. */
  updateVoiceStatus(status: VoiceStatus): void;
  /** Phase 16-C: four independent volume sliders in the pause menu. */
  setVolumeSettings(settings: VolumeSettings): void;
  /** Phase 16-B/C: one-line subtitle for boss voice lines / ambient barks. */
  showSubtitle(speaker: string, text: string, durationMs?: number): void;
  hideSubtitle(): void;
  /** Phase 16-B: boss defeat cinematic skip hint. */
  setCinematicSkip(visible: boolean, text?: string): void;
  getSubtitleState(): { visible: boolean; speaker: string; text: string };
  getVoiceSkipVisible(): boolean;
}

const ICON_SVGS: Record<ItemIconId, string> = {
  herb: `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><radialGradient id="herbGlow" cx="50%" cy="42%" r="55%"><stop offset="0%" stop-color="#fff7cf"/><stop offset="55%" stop-color="#8ff0dc"/><stop offset="100%" stop-color="#2d8b7c"/></radialGradient></defs><path d="M24 41V23" stroke="#5fae8f" stroke-width="2.6" stroke-linecap="round"/><path d="M24 34c-7-1-10-5-11-10 6 0 10 3 11 8" fill="#3f8a72"/><path d="M24 31c6-1 9-4 10-9-6 0-9 3-10 7" fill="#62b798"/><g transform="translate(24 18)"><path d="M0-11 3.2-3.4 11 0 3.2 3.4 0 11-3.2 3.4-11 0-3.2-3.4Z" fill="url(#herbGlow)" stroke="#d6fff4" stroke-width="1"/><circle r="3.2" fill="#ffe7a3"/></g><circle cx="35" cy="12" r="1.4" fill="#b9fff0" opacity=".8"/><circle cx="13" cy="19" r="1" fill="#b9fff0" opacity=".6"/></svg>`,
  wood: `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="woodBark" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#b6c9d0"/><stop offset="55%" stop-color="#6b5849"/><stop offset="100%" stop-color="#3b2c25"/></linearGradient></defs><path d="M12 40 34 8" stroke="url(#woodBark)" stroke-width="10" stroke-linecap="round"/><ellipse cx="12.5" cy="39.5" rx="6" ry="4.2" transform="rotate(-36 12.5 39.5)" fill="#d8b98d" stroke="#7d5e42" stroke-width="1.4"/><ellipse cx="12.5" cy="39.5" rx="2.6" ry="1.7" transform="rotate(-36 12.5 39.5)" fill="none" stroke="#8e6b4a" stroke-width="1"/><path d="M27 20c3-3 6-4 9-4-1 3-3 6-7 7" fill="#a9d6dc" stroke="#e4fbff" stroke-width="1"/><path d="M31 15c1-4 4-6 8-6-1 4-3 7-7 8" fill="#c2e7ee" opacity=".9"/><path d="M22 26c-4-1-6-3-8-6 4 0 6 1 8 4" fill="#6fa6b4"/><circle cx="35" cy="29" r="1.6" fill="#d6fbff"/><circle cx="18" cy="15" r="1.2" fill="#d6fbff" opacity=".7"/></svg>`,
  ore: `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="oreRock" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6e7a7e"/><stop offset="100%" stop-color="#2d363a"/></linearGradient><linearGradient id="oreGem" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e8ffff"/><stop offset="50%" stop-color="#6dd7ec"/><stop offset="100%" stop-color="#237b99"/></linearGradient></defs><path d="M7 36 12 25 21 23 29 14 37 21 42 33 34 40 14 41Z" fill="url(#oreRock)" stroke="#182226" stroke-width="1.2"/><path d="M22 27 27 9 31 22 28 32 24 31Z" fill="url(#oreGem)" stroke="#d4fbff" stroke-width="1"/><path d="M31 25 37 17 39 27 34 33Z" fill="url(#oreGem)" opacity=".85"/><path d="M15 30 18 21 22 28 19 33Z" fill="#69c7dc" opacity=".75"/><path d="M24 31 28 16" stroke="#f2ffff" stroke-width="1" opacity=".6"/><circle cx="38" cy="13" r="1.4" fill="#b9f6ff"/><circle cx="11" cy="17" r="1" fill="#b9f6ff" opacity=".65"/></svg>`,
  potion: `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="potionFluid" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff9d7b"/><stop offset="100%" stop-color="#b43c46"/></linearGradient></defs><path d="M20 6h8v4l-2 2v6c5 2 9 6 9 12 0 7-5 12-11 12s-11-5-11-12c0-6 4-10 9-12v-6l-2-2Z" fill="rgba(190,235,227,.16)" stroke="#bfe6df" stroke-width="1.6"/><path d="M15 29c0-5 4-8 9-8s9 3 9 8c0 6-4 10-9 10s-9-4-9-10Z" fill="url(#potionFluid)"/><ellipse cx="21" cy="27" rx="2.6" ry="1.4" fill="#ffd3bd" opacity=".7" transform="rotate(-24 21 27)"/><path d="M17 9h14" stroke="#d0ad64" stroke-width="2.6" stroke-linecap="round"/><circle cx="31" cy="33" r="1.3" fill="#ffe6bd"/><circle cx="19" cy="35" r="1" fill="#ffe6bd" opacity=".8"/></svg>`,
  oil: `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="oilFlame" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#ff8b3a"/><stop offset="65%" stop-color="#ffd06b"/><stop offset="100%" stop-color="#fff7d6"/></linearGradient></defs><rect x="17" y="6" width="14" height="5" rx="2" fill="#b69358"/><path d="M19 11h10v6l5 7v11c0 4-4 6-10 6s-10-2-10-6V24l5-7Z" fill="rgba(190,225,220,.14)" stroke="#c9a86c" stroke-width="1.7"/><path d="M18 28c0-2 2-4 6-4s6 2 6 4v6c0 3-2 5-6 5s-6-2-6-5Z" fill="#e6b95d" opacity=".72"/><path d="M24 16c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9Z" fill="url(#oilFlame)"/><circle cx="24" cy="26" r="1.6" fill="#fff8de"/><circle cx="35" cy="15" r="1.3" fill="#ffd796"/><circle cx="12" cy="30" r="1" fill="#ffd796" opacity=".7"/></svg>`,
  charm: `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="charmGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fbe6b4"/><stop offset="50%" stop-color="#d0ad64"/><stop offset="100%" stop-color="#7c5a2a"/></linearGradient><linearGradient id="charmGem" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#d9fff7"/><stop offset="55%" stop-color="#67d9c6"/><stop offset="100%" stop-color="#1e6e6a"/></linearGradient></defs><path d="M24 4 34 17 24 44 14 17Z" fill="url(#charmGold)" stroke="#6e4e24" stroke-width="1.4"/><path d="M14 17h20" stroke="#7f5c2a" stroke-width="1.4"/><path d="M19 17 24 44 29 17" fill="none" stroke="#8d6a35" stroke-width="1.1" opacity=".8"/><path d="M24 12 29 20 24 28 19 20Z" fill="url(#charmGem)" stroke="#e7fffa" stroke-width="1"/><circle cx="24" cy="20" r="2.1" fill="#fff3c4"/><circle cx="24" cy="7.5" r="1.6" fill="none" stroke="#d0ad64" stroke-width="1.4"/><path d="M38 9l1 2.4L41.4 12.5 39 13.6 38 16l-1-2.4L34.6 12.5 37 11.4Z" fill="#f8e2b2" opacity=".8"/></svg>`,
  blade: `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="bladeSteel" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#7f9aa3"/><stop offset="50%" stop-color="#e4f6f7"/><stop offset="100%" stop-color="#b6e9ee"/></linearGradient></defs><path d="M39 7 41 11 19 34 14 29Z" fill="url(#bladeSteel)" stroke="#38515b" stroke-width="1.3"/><path d="M37 11 16 31" stroke="#fff" stroke-width="1" opacity=".7"/><path d="M11 27 20 36 17 39 8 30Z" fill="#d0ad64" stroke="#6e4e24" stroke-width="1.2"/><path d="M9 33 5 43 15 39Z" fill="#6b4a2f" stroke="#3a2718" stroke-width="1.2"/><circle cx="24" cy="24" r="1.7" fill="#b9fff0"/><path d="M35 14l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1Z" fill="#f8e2b2" opacity=".85"/></svg>`,
  crystal: `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="crystalIce" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#bce9ff"/><stop offset="100%" stop-color="#4f8fb5"/></linearGradient></defs><path d="M24 4 34 16 31 39 24 44 17 39 14 16Z" fill="url(#crystalIce)" stroke="#315d78" stroke-width="1.4"/><path d="M24 4 24 44" stroke="#f2fdff" stroke-width="1.2" opacity=".75"/><path d="M14 16 24 21 34 16" fill="none" stroke="#f2fdff" stroke-width="1.2" opacity=".85"/><path d="M17 39 24 21 31 39" fill="none" stroke="#7bb9da" stroke-width="1" opacity=".8"/><circle cx="39" cy="10" r="1.4" fill="#d7f6ff"/><circle cx="9" cy="27" r="1.1" fill="#d7f6ff" opacity=".7"/></svg>`,
};


interface IntroLine {
  chapter: string;
  text: string;
}

const INTRO_LINES: IntroLine[] = [
  { chapter: '序章 · 旧信', text: '星历初年，天穹与大地之间裂开一道无人能解释的缝隙。' },
  { chapter: '序章 · 旧信', text: '东方飞檐与西境星盘，在同一个暮色里听见了同一阵回响。' },
  { chapter: '序章 · 旅者', text: '你是循旧信而来的旅者。关于你的出身，只有腰间那盏提灯记得答案。' },
  { chapter: '序章 · 星岚驿', text: '三座星辉信标沉睡百年。唤醒它们，北侧的星门或将再次回应。' },
  { chapter: '序章 · 启程', text: '暮色正好，驿道尚长。' },
];

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing UI element #${id}`);
  return element as T;
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const remaining = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`;
}

export function createUI(): UISystem {
  const appElement = requireElement<HTMLDivElement>('app');
  const loadingScreen = requireElement<HTMLElement>('loading-screen');
  const titleScreen = requireElement<HTMLElement>('title-screen');
  const introScreen = requireElement<HTMLElement>('intro-screen');
  const pauseScreen = requireElement<HTMLElement>('pause-screen');
  const completeScreen = requireElement<HTMLElement>('complete-screen');
  const endingScreen = requireElement<HTMLElement>('ending-screen');
  const endingChapter = requireElement<HTMLElement>('ending-chapter');
  const endingSubtitle = requireElement<HTMLElement>('ending-subtitle');
  const endingTitle = requireElement<HTMLElement>('ending-title');
  const endingParagraphs = requireElement<HTMLElement>('ending-paragraphs');
  const endingFates = requireElement<HTMLElement>('ending-fates');
  const endingStats = requireElement<HTMLElement>('ending-stats');
  const endingCredits = requireElement<HTMLElement>('ending-credits');
  const endingContinueHint = requireElement<HTMLElement>('ending-continue-hint');
  const btnEndingContinue = requireElement<HTMLButtonElement>('btn-ending-continue');
  const bossBanner = requireElement<HTMLElement>('boss-banner');
  const bossBannerKicker = requireElement<HTMLElement>('boss-banner-kicker');
  const bossBannerTitle = requireElement<HTMLElement>('boss-banner-title');
  const bossBannerHint = requireElement<HTMLElement>('boss-banner-hint');
  const hud = requireElement<HTMLElement>('hud');
  const fadeLayer = requireElement<HTMLDivElement>('fade-layer');
  const fatalError = requireElement<HTMLDivElement>('fatal-error');

  const btnStart = requireElement<HTMLButtonElement>('btn-start');
  const btnContinue = requireElement<HTMLButtonElement>('btn-continue');
  const saveSummary = requireElement<HTMLSpanElement>('save-summary');
  const btnIntroSkip = requireElement<HTMLButtonElement>('btn-intro-skip');
  const introText = requireElement<HTMLParagraphElement>('intro-text');
  const introChapter = requireElement<HTMLDivElement>('intro-chapter');
  const introDots = requireElement<HTMLDivElement>('intro-dots');

  const objectiveTitle = requireElement<HTMLDivElement>('objective-title');
  const hudLocaleName = requireElement<HTMLElement>('hud-locale-name');
  const hudLocaleSub = requireElement<HTMLElement>('hud-locale-sub');
  const worldClockLabel = requireElement<HTMLSpanElement>('world-clock-label');
  const worldClock = requireElement<HTMLDivElement>('world-clock');
  const objectiveDetail = requireElement<HTMLDivElement>('objective-detail');
  const objectivePips = Array.from(document.querySelectorAll<HTMLElement>('.pip'));
  const objectivePipsBox = requireElement<HTMLDivElement>('objective-pips');
  const staminaFill = requireElement<HTMLDivElement>('stamina-fill');
  const staminaLabel = requireElement<HTMLSpanElement>('stamina-label');
  const hpFill = requireElement<HTMLDivElement>('hp-fill');
  const hpLabel = requireElement<HTMLSpanElement>('hp-label');
  const enemyBar = requireElement<HTMLDivElement>('enemy-bar');
  const enemyName = requireElement<HTMLSpanElement>('enemy-name');
  const enemyState = requireElement<HTMLSpanElement>('enemy-state');
  const enemyFill = requireElement<HTMLDivElement>('enemy-fill');
  const damageLayer = requireElement<HTMLDivElement>('damage-layer');
  const perfPanel = requireElement<HTMLPreElement>('perf-panel');
  let perfVisible = false;
  let lastEnemyVisible: boolean | null = null;
  const travelDistance = requireElement<HTMLDivElement>('travel-distance');
  const interactionPrompt = requireElement<HTMLDivElement>('interaction-prompt');
  const interactionText = requireElement<HTMLSpanElement>('interaction-text');
  const toastLayer = requireElement<HTMLDivElement>('toast-layer');
  const objectiveCompass = requireElement<HTMLDivElement>('objective-compass');
  const objectiveCompassArrow = requireElement<HTMLSpanElement>('objective-compass-arrow');
  const objectiveCompassLabel = requireElement<HTMLSpanElement>('objective-compass-label');
  const npcNameplatesLayer = requireElement<HTMLDivElement>('npc-nameplates');
  const confirmDialog = requireElement<HTMLDivElement>('confirm-dialog');
  const confirmKicker = requireElement<HTMLDivElement>('confirm-kicker');
  const confirmTitle = requireElement<HTMLHeadingElement>('confirm-title');
  const confirmMessage = requireElement<HTMLParagraphElement>('confirm-message');
  const confirmOk = requireElement<HTMLButtonElement>('btn-confirm-ok');
  const confirmCancel = requireElement<HTMLButtonElement>('btn-confirm-cancel');

  // Phase 15-A: choice buttons are armed briefly after appearing so a rapid
  // double-click used to advance text can never select the option that just
  // popped up under the cursor.
  const CHOICE_ARM_DELAY_MS = 260;
  let choicesShownAt = 0;
  let confirmResolver: ((confirmed: boolean) => void) | null = null;
  const nameplateElements = new Map<string, HTMLDivElement>();

  // Phase 10-B unified toast scheduler: bounded queue, priority, de-dup,
  // staggered visibility and lifecycle cleanup. Important messages are never
  // displaced by low-priority spam; repeated spam is coalesced.
  type ToastTone = 'normal' | 'good' | 'warn';
  type ToastPriority = 0 | 1 | 2 | 3;
  interface ToastEntry {
    id: number;
    key: string;
    priority: ToastPriority;
    tone: ToastTone;
    title: string;
    message: string;
    /** Debug-only: skip the auto-dismiss timer so evidence screenshots can outlive it. */
    hold?: boolean;
    element?: HTMLDivElement;
    timer?: number;
    leaveTimer?: number;
  }
  const TOAST_MAX_VISIBLE = 3;
  // EW-05: in combat only two notices may share the top strip with the enemy
  // bar, and non-urgent notices (lore unlocks, proficiency gains, pickups)
  // wait until combat ends instead of stacking over the fight.
  const TOAST_COMBAT_MAX_VISIBLE = 2;
  const TOAST_COMBAT_MIN_PRIORITY: ToastPriority = 2;
  const TOAST_QUEUE_CAPACITY = 12;
  const TOAST_DURATION_MS: Record<ToastPriority, number> = { 0: 2300, 1: 3200, 2: 3900, 3: 4700 };
  const TOAST_DEDUPE_MS = 1600;
  const toastQueue: ToastEntry[] = [];
  const activeToasts: ToastEntry[] = [];
  const toastRecent = new Map<string, number>();
  let toastSequence = 0;
  // EW-05: true while the enemy bar is showing (an enemy is engaged/targeted).
  let combatActive = false;

  function toastPriority(title: string, message: string, tone: ToastTone): ToastPriority {
    const text = `${title} ${message}`;
    // Explicit manual save is direct user feedback and must preempt visible good toasts
    // (Phase 10-D regression: 3 level-up/beacon toasts could hide the save confirmation).
    if (/存档已写入|手动存档/.test(text)) return 3;
    // Phase 14-B: act transitions are pacing beats and should preempt minor pickups.
    if (/第二幕|第三幕|终章 ·/.test(title)) return 3;
    if (tone === 'warn') return 3;
    if (tone === 'good' || /任务|委托|完成|奖励|护符|谜题/.test(text)) return 2;
    if (/已保存|自动存档|存档完成/.test(text)) return 0;
    return 1;
  }

  function removeToastEntry(entry: ToastEntry): void {
    if (entry.timer !== undefined) window.clearTimeout(entry.timer);
    if (entry.leaveTimer !== undefined) window.clearTimeout(entry.leaveTimer);
    entry.timer = undefined;
    entry.leaveTimer = undefined;
    const activeIndex = activeToasts.indexOf(entry);
    if (activeIndex >= 0) activeToasts.splice(activeIndex, 1);
    entry.element?.remove();
    entry.element = undefined;
  }

  function dismissToast(entry: ToastEntry): void {
    if (!entry.element || entry.leaveTimer !== undefined) return;
    entry.element.classList.add('leaving');
    entry.leaveTimer = window.setTimeout(() => removeToastEntry(entry), 340);
  }

  function showToastEntry(entry: ToastEntry): void {
    const element = document.createElement('div');
    element.className = `toast ${entry.tone === 'normal' ? '' : entry.tone}`.trim();
    element.dataset.priority = String(entry.priority);
    const titleElement = document.createElement('div');
    titleElement.className = 'toast-title';
    titleElement.textContent = entry.title;
    element.appendChild(titleElement);
    if (entry.message) {
      const messageElement = document.createElement('div');
      messageElement.className = 'toast-message';
      messageElement.textContent = entry.message;
      element.appendChild(messageElement);
    }
    toastLayer.appendChild(element);
    entry.element = element;
    activeToasts.push(entry);
    if (!entry.hold) {
      entry.timer = window.setTimeout(() => dismissToast(entry), TOAST_DURATION_MS[entry.priority]);
    }
  }

  function pumpToasts(): void {
    // Drop any unrelated DOM leftovers (e.g. hot reload) without touching tracked entries.
    for (const child of Array.from(toastLayer.children)) {
      if (!activeToasts.some((entry) => entry.element === child)) child.remove();
    }
    const limit = combatActive ? TOAST_COMBAT_MAX_VISIBLE : TOAST_MAX_VISIBLE;
    while (activeToasts.length > limit) {
      const victim = activeToasts.reduce((a, b) => (a.priority <= b.priority && a.id < b.id ? a : b));
      removeToastEntry(victim);
    }
    while (activeToasts.length < limit && toastQueue.length > 0) {
      let nextIndex = 0;
      if (combatActive) {
        nextIndex = toastQueue.findIndex((entry) => entry.priority >= TOAST_COMBAT_MIN_PRIORITY);
        // Non-urgent notices wait for combat to end unless the bounded queue is
        // nearly full (then they are shown normally instead of being dropped).
        if (nextIndex < 0) {
          if (toastQueue.length < TOAST_QUEUE_CAPACITY - 1) break;
          nextIndex = 0;
        }
      }
      const [next] = toastQueue.splice(nextIndex, 1);
      if (next) showToastEntry(next);
    }
    if (activeToasts.length >= limit && toastQueue.length > 0) {
      // Higher-priority queued message preempts the lowest-priority visible one.
      const next = toastQueue.reduce((a, b) => (a.priority > b.priority || (a.priority === b.priority && a.id < b.id) ? a : b));
      const victim = activeToasts.reduce((a, b) => (a.priority <= b.priority && a.id < b.id ? a : b));
      if (next.priority > victim.priority) {
        toastQueue.splice(toastQueue.indexOf(next), 1);
        removeToastEntry(victim);
        showToastEntry(next);
      }
    }
  }

  function clearToasts(): void {
    for (const entry of [...activeToasts]) removeToastEntry(entry);
    for (const entry of toastQueue) removeToastEntry(entry);
    activeToasts.length = 0;
    toastQueue.length = 0;
    toastRecent.clear();
    toastLayer.replaceChildren();
  }

  /** EW-05: switches the toast strip between normal (3) and combat (2) density. */
  function setCombatActive(active: boolean): void {
    if (combatActive === active) return;
    combatActive = active;
    hud.dataset.combat = active ? 'true' : 'false';
    pumpToasts();
  }
  const saveIndicator = requireElement<HTMLDivElement>('save-indicator');

  const btnHudSound = requireElement<HTMLButtonElement>('btn-hud-sound');
  const btnResume = requireElement<HTMLButtonElement>('btn-resume');
  const btnPauseSound = requireElement<HTMLButtonElement>('btn-pause-sound');
  const qualityPickers = [
    requireElement<HTMLElement>('title-quality-picker'),
    requireElement<HTMLElement>('pause-quality-picker'),
  ];
  const btnSave = requireElement<HTMLButtonElement>('btn-save');
  const btnReturnTitle = requireElement<HTMLButtonElement>('btn-return-title');
  const pauseObjective = requireElement<HTMLElement>('pause-objective');
  const pauseDistance = requireElement<HTMLElement>('pause-distance');
  const pauseTime = requireElement<HTMLElement>('pause-time');
  const pauseDefeated = requireElement<HTMLElement>('pause-defeated');
  const pauseSaveStatus = requireElement<HTMLDivElement>('pause-save-status');
  const saveTransferCode = requireElement<HTMLTextAreaElement>('save-transfer-code');
  const saveTransferStatus = requireElement<HTMLDivElement>('save-transfer-status');
  const btnSaveExport = requireElement<HTMLButtonElement>('btn-save-export');
  const btnSaveImport = requireElement<HTMLButtonElement>('btn-save-import');

  const completeTime = requireElement<HTMLElement>('complete-time');
  const completeDistance = requireElement<HTMLElement>('complete-distance');
  const btnContinueExplore = requireElement<HTMLButtonElement>('btn-continue-explore');
  const btnCompleteTitle = requireElement<HTMLButtonElement>('btn-complete-title');

  const btnHudInventory = requireElement<HTMLButtonElement>('btn-hud-inventory');
  const hudLampStatus = requireElement<HTMLDivElement>('hud-lamp-status');
  const inventoryScreen = requireElement<HTMLElement>('inventory-screen');
  const inventoryGrid = requireElement<HTMLDivElement>('inventory-grid');
  const inventoryCapacityLabel = requireElement<HTMLSpanElement>('inventory-capacity-label');
  const btnWeaponSlot = requireElement<HTMLButtonElement>('btn-weapon-slot');
  const weaponSlotIcon = requireElement<HTMLSpanElement>('weapon-slot-icon');
  const weaponSlotName = requireElement<HTMLElement>('weapon-slot-name');
  const weaponSlotStats = requireElement<HTMLElement>('weapon-slot-stats');
  const btnEquipSlot = requireElement<HTMLButtonElement>('btn-equip-slot');
  const equipSlotIcon = requireElement<HTMLSpanElement>('equip-slot-icon');
  const equipSlotName = requireElement<HTMLElement>('equip-slot-name');
  const equipSlotStats = requireElement<HTMLElement>('equip-slot-stats');
  const proficiencyHud = requireElement<HTMLDivElement>('proficiency-hud');
  const proficiencyRows = new Map<string, { level: HTMLElement; fill: HTMLElement; row: HTMLElement }>();
  for (const row of Array.from(proficiencyHud.querySelectorAll<HTMLElement>('.proficiency-row'))) {
    const track = row.dataset.track;
    const level = row.querySelector<HTMLElement>('.prof-level');
    const fill = row.querySelector<HTMLElement>('.prof-bar i');
    if (track && level && fill) proficiencyRows.set(track, { level, fill, row });
  }
  const inventoryDetail = requireElement<HTMLDivElement>('inventory-detail');
  const btnInventoryUse = requireElement<HTMLButtonElement>('btn-inventory-use');
  const btnInventoryEquip = requireElement<HTMLButtonElement>('btn-inventory-equip');
  const btnInventoryDrop = requireElement<HTMLButtonElement>('btn-inventory-drop');
  const inventoryStats = requireElement<HTMLDivElement>('inventory-stats');
  const inventoryFeedback = requireElement<HTMLDivElement>('inventory-feedback');
  const btnInventoryClose = requireElement<HTMLButtonElement>('btn-inventory-close');
  const stationScreen = requireElement<HTMLElement>('station-screen');
  const stationKicker = requireElement<HTMLDivElement>('station-kicker');
  const stationTitle = requireElement<HTMLHeadingElement>('station-title');
  const stationSubtitle = requireElement<HTMLDivElement>('station-subtitle');
  const stationDescription = requireElement<HTMLParagraphElement>('station-description');
  const stationRecipes = requireElement<HTMLDivElement>('station-recipes');
  const stationEnhancements = requireElement<HTMLDivElement>('station-enhancements');
  const stationTabCraft = requireElement<HTMLButtonElement>('station-tab-craft');
  const stationTabEnhance = requireElement<HTMLButtonElement>('station-tab-enhance');
  const stationTabs = requireElement<HTMLDivElement>('station-tabs');
  const stationFeedback = requireElement<HTMLDivElement>('station-feedback');
  const btnStationClose = requireElement<HTMLButtonElement>('btn-station-close');
  const btnHudQuestLog = requireElement<HTMLButtonElement>('btn-hud-quest-log');
  const questTrackerElement = requireElement<HTMLDivElement>('quest-tracker');
  const questTrackerStatus = requireElement<HTMLSpanElement>('quest-tracker-status');
  const questTrackerTitle = requireElement<HTMLDivElement>('quest-tracker-title');
  const questTrackerStep = requireElement<HTMLDivElement>('quest-tracker-step');
  const questTrackerGuidance = requireElement<HTMLDivElement>('quest-tracker-guidance');
  const dialogueScreen = requireElement<HTMLElement>('dialogue-screen');
  const dialogueCard = requireElement<HTMLDivElement>('dialogue-card');
  const dialogueSpeakerName = requireElement<HTMLSpanElement>('dialogue-speaker-name');
  const dialogueSpeakerRole = requireElement<HTMLSpanElement>('dialogue-speaker-role');
  const dialogueText = requireElement<HTMLParagraphElement>('dialogue-text');
  const dialogueChoices = requireElement<HTMLDivElement>('dialogue-choices');
  const dialogueHintText = requireElement<HTMLSpanElement>('dialogue-hint-text');
  // Phase 16: voice avatar/status/skip + subtitle + cinematic skip + volume sliders.
  const dialogueAvatar = requireElement<HTMLSpanElement>('dialogue-avatar');
  const dialogueVoiceStatus = requireElement<HTMLSpanElement>('dialogue-voice-status');
  const btnVoiceSkip = requireElement<HTMLButtonElement>('btn-voice-skip');
  const subtitleLine = requireElement<HTMLDivElement>('subtitle-line');
  const subtitleSpeaker = requireElement<HTMLSpanElement>('subtitle-speaker');
  const subtitleText = requireElement<HTMLSpanElement>('subtitle-text');
  const cinematicSkip = requireElement<HTMLDivElement>('cinematic-skip');
  const volumeInputs: Array<{ bus: 'master' | 'music' | 'sfx' | 'voice'; input: HTMLInputElement; output: HTMLOutputElement }> = [
    { bus: 'master', input: requireElement<HTMLInputElement>('volume-master'), output: requireElement<HTMLOutputElement>('volume-master-value') },
    { bus: 'music', input: requireElement<HTMLInputElement>('volume-music'), output: requireElement<HTMLOutputElement>('volume-music-value') },
    { bus: 'sfx', input: requireElement<HTMLInputElement>('volume-sfx'), output: requireElement<HTMLOutputElement>('volume-sfx-value') },
    { bus: 'voice', input: requireElement<HTMLInputElement>('volume-voice'), output: requireElement<HTMLOutputElement>('volume-voice-value') },
  ];
  const questLogScreen = requireElement<HTMLElement>('quest-log-screen');
  const questLogList = requireElement<HTMLDivElement>('quest-log-list');
  const btnQuestLogClose = requireElement<HTMLButtonElement>('btn-quest-log-close');
  const restFlash = requireElement<HTMLDivElement>('rest-flash');

  // Phase 11-C / 11-B: journal overlay, tutorial hint card and device recommendation rows.
  const btnHudJournal = requireElement<HTMLButtonElement>('btn-hud-journal');
  const journalScreen = requireElement<HTMLElement>('journal-screen');
  const journalGrid = requireElement<HTMLDivElement>('journal-grid');
  const journalCountLabel = requireElement<HTMLSpanElement>('journal-count-label');
  const journalTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.journal-tab'));
  const btnJournalClose = requireElement<HTMLButtonElement>('btn-journal-close');
  const tutorialHint = requireElement<HTMLElement>('tutorial-hint');
  const tutorialHintKey = requireElement<HTMLSpanElement>('tutorial-hint-key');
  const tutorialHintTitle = requireElement<HTMLElement>('tutorial-hint-title');
  const tutorialHintText = requireElement<HTMLParagraphElement>('tutorial-hint-text');
  const btnTutorialDismiss = requireElement<HTMLButtonElement>('btn-tutorial-dismiss');
  const btnTutorialDisable = requireElement<HTMLButtonElement>('btn-tutorial-disable');
  const btnPauseTutorial = requireElement<HTMLButtonElement>('btn-pause-tutorial');
  const qualityRecommendations = Array.from(document.querySelectorAll<HTMLElement>('.quality-recommendation'));
  // EW-05: collapsible left-column panels (proficiency line + quest tracker).
  const btnProficiencyToggle = requireElement<HTMLButtonElement>('btn-proficiency-toggle');
  const profSummary = requireElement<HTMLSpanElement>('prof-summary');
  const btnQuestCollapse = requireElement<HTMLButtonElement>('btn-quest-collapse');

  let hooks: UIHooks | null = null;
  let mode: AppMode = 'loading';
  let introIndex = 0;
  let introTimer: number | null = null;
  let introActive = false;
  let loadingHideTimer: number | null = null;
  let saveFlashTimer: number | null = null;
  let bossBannerTimer: number | null = null;
  let inventoryVisible = false;
  let stationVisible = false;
  let journalVisible = false;
  let tutorialEnabled = true;
  let currentQuality: QualityProfileName = 'high';
  let lastRecommendation: DeviceRecommendationView | null = null;
  let restFlashTimer: number | null = null;
  let subtitleTimer: number | null = null;
  let proficiencyExpanded = false;
  let questCollapsed = false;
  hud.dataset.combat = 'false';

  function setProficiencyExpanded(expanded: boolean): void {
    proficiencyExpanded = expanded;
    proficiencyHud.dataset.collapsed = expanded ? 'false' : 'true';
    btnProficiencyToggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    btnProficiencyToggle.setAttribute('aria-label', expanded ? '收起熟练度详情' : '展开熟练度详情');
  }

  function setQuestCollapsed(collapsed: boolean): void {
    questCollapsed = collapsed;
    questTrackerElement.classList.toggle('collapsed', collapsed);
    btnQuestCollapse.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    btnQuestCollapse.setAttribute('aria-label', collapsed ? '展开星岚札记' : '折叠星岚札记');
  }

  function setSaveTransferStatus(message: string, tone: 'normal' | 'good' | 'warn' = 'normal'): void {
    saveTransferStatus.textContent = message;
    saveTransferStatus.dataset.tone = tone;
  }

  const VOICE_STATUS_TEXT: Record<string, string> = {
    idle: '',
    playing: '语音播放中',
    missing: '纯文字 · 暂无语音',
    muted: '语音已静音',
    error: '语音加载失败 · 已退回文字',
    blocked: '自动播放受限 · 已退回文字',
  };

  function setVoiceStatusUI(status: VoiceStatus): void {
    const state = status.state ?? 'idle';
    dialogueScreen.dataset.voiceState = state;
    dialogueCard.classList.toggle('voice-playing', state === 'playing');
    const text = VOICE_STATUS_TEXT[state] ?? '';
    if (dialogueVoiceStatus.textContent !== text) dialogueVoiceStatus.textContent = text;
    dialogueVoiceStatus.dataset.state = state;
    btnVoiceSkip.classList.toggle('hidden', state !== 'playing');
  }

  function refreshRecommendationRows(): void {
    for (const row of qualityRecommendations) {
      const textEl = row.querySelector<HTMLElement>('.quality-reco-text');
      const applyBtn = row.querySelector<HTMLButtonElement>('.quality-apply-btn');
      if (!lastRecommendation) {
        row.classList.add('hidden');
        continue;
      }
      row.classList.remove('hidden');
      row.dataset.recommended = lastRecommendation.recommended;
      if (textEl) textEl.textContent = lastRecommendation.text;
      if (applyBtn) {
        const applied = currentQuality === lastRecommendation.recommended;
        applyBtn.textContent = applied ? '已采用建议' : `采用建议（${lastRecommendation.recommendedLabel}）`;
        applyBtn.disabled = applied;
      }
    }
  }

  INTRO_LINES.forEach(() => {
    const dot = document.createElement('span');
    dot.className = 'intro-dot';
    introDots.appendChild(dot);
  });

  function setIntroLine(index: number): void {
    const line = INTRO_LINES[index]!;
    introChapter.textContent = line.chapter;
    introText.textContent = line.text;
    introText.classList.remove('reveal');
    void introText.offsetWidth;
    introText.classList.add('reveal');
    Array.from(introDots.children).forEach((dot, i) => {
      dot.classList.toggle('active', i === index);
    });
  }

  function clearIntroTimer(): void {
    if (introTimer !== null) {
      window.clearTimeout(introTimer);
      introTimer = null;
    }
  }

  function scheduleIntroAdvance(): void {
    clearIntroTimer();
    const holdMs = introIndex === INTRO_LINES.length - 1 ? 3600 : 4800;
    introTimer = window.setTimeout(() => {
      system.advanceIntro();
    }, holdMs);
  }

  function showIntroLine(index: number): void {
    introIndex = index;
    setIntroLine(index);
    scheduleIntroAdvance();
  }

  function finishIntro(): void {
    if (!introActive) return;
    introActive = false;
    clearIntroTimer();
    introScreen.classList.add('hidden');
    system.setCinematic(false);
    hooks?.onIntroFinished();
  }

  function renderInventoryView(view: InventoryView): void {
    inventoryCapacityLabel.textContent = `${view.usedSlots} / ${view.capacity}`;
    inventoryGrid.replaceChildren();
    for (const slot of view.slots) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `inventory-slot${slot.itemId ? '' : ' empty'}${slot.selected ? ' selected' : ''}`;
      button.dataset.index = String(slot.index);
      if (slot.itemId) {
        button.dataset.itemId = slot.itemId;
        button.dataset.count = String(slot.count);
        button.setAttribute('role', 'option');
        button.setAttribute('aria-selected', String(slot.selected));
        button.setAttribute('aria-label', `${slot.name}，数量 ${slot.count}`);
        const icon = document.createElement('span');
        icon.className = 'item-icon';
        icon.innerHTML = ICON_SVGS[slot.icon as ItemIconId] ?? '';
        const count = document.createElement('span');
        count.className = 'slot-count';
        count.textContent = `×${slot.count}`;
        const name = document.createElement('span');
        name.className = 'slot-name';
        name.textContent = slot.name;
        button.append(icon, count, name);
      } else {
        const mark = document.createElement('span');
        mark.className = 'slot-empty-mark';
        mark.textContent = '✧';
        button.append(mark);
      }
      inventoryGrid.append(button);
    }

    const renderEquipSlot = (
      slot: EquipmentSlot,
      button: HTMLButtonElement,
      iconElement: HTMLSpanElement,
      nameElement: HTMLElement,
      statsElement: HTMLElement,
    ): void => {
      const item = view.equipment[slot];
      if (item) {
        button.classList.remove('empty');
        button.dataset.itemId = item.itemId;
        button.setAttribute('aria-label', `已装备 ${item.name}，点击卸下`);
        iconElement.innerHTML = ICON_SVGS[item.icon] ?? '';
        nameElement.textContent = item.name;
        statsElement.textContent = `${item.upgradeLabel ? `${item.upgradeLabel} · ` : ''}${item.statsLabel} · 点击卸下`;
        button.disabled = false;
      } else {
        button.classList.add('empty');
        delete button.dataset.itemId;
        button.setAttribute('aria-label', slot === 'charm' ? '护符栏为空' : '武器栏为空');
        iconElement.innerHTML = '';
        nameElement.textContent = slot === 'charm' ? '未佩戴护符' : '未装备武器';
        statsElement.textContent = slot === 'charm' ? '从行囊中选择基础护符并装备' : '从行囊中选择武器并装备';
        button.disabled = true;
      }
    };
    renderEquipSlot('weapon', btnWeaponSlot, weaponSlotIcon, weaponSlotName, weaponSlotStats);
    renderEquipSlot('charm', btnEquipSlot, equipSlotIcon, equipSlotName, equipSlotStats);

    inventoryDetail.replaceChildren();
    if (view.selected) {
      const selected = view.selected;
      const head = document.createElement('div');
      head.className = 'item-detail-head';
      const icon = document.createElement('span');
      icon.className = 'item-icon';
      icon.innerHTML = ICON_SVGS[selected.icon as ItemIconId] ?? '';
      const copy = document.createElement('div');
      const kicker = document.createElement('div');
      kicker.className = 'item-detail-kicker';
      kicker.textContent = selected.categoryLabel;
      const name = document.createElement('div');
      name.className = 'item-detail-name';
      name.textContent = selected.name;
      copy.append(kicker, name);
      head.append(icon, copy);
      const description = document.createElement('p');
      description.className = 'item-detail-desc';
      description.textContent = selected.description;
      inventoryDetail.append(head, description);
      if (selected.statsLabel) {
        const stats = document.createElement('div');
        stats.className = 'item-detail-stats';
        stats.textContent = selected.statsLabel;
        inventoryDetail.append(stats);
      }
      if (selected.upgradeLabel) {
        const upgrade = document.createElement('div');
        upgrade.className = 'item-detail-upgrade';
        upgrade.textContent = `${selected.upgradeLabel} · 当前合计属性：${selected.statsLabel.replace(/^装备：/, '')}`;
        inventoryDetail.append(upgrade);
      }
      if (selected.affixesLabel) {
        const affixes = document.createElement('div');
        affixes.className = 'item-detail-affixes';
        affixes.textContent = `词缀：${selected.affixesLabel}`;
        inventoryDetail.append(affixes);
      }
      if (selected.equipped) {
        const badge = document.createElement('div');
        badge.className = 'item-detail-equipped';
        badge.textContent = `当前已装备 · ${selected.equipSlotLabel}`;
        inventoryDetail.append(badge);
      } else if (selected.comparisonText) {
        const compare = document.createElement('div');
        compare.className = 'item-detail-compare';
        compare.textContent = selected.comparisonText;
        inventoryDetail.append(compare);
      }
      const meta = document.createElement('div');
      meta.className = 'item-detail-meta';
      meta.textContent = `持有 ${selected.count} / 堆叠上限 ${selected.stackLimit}`;
      inventoryDetail.append(meta);
    } else {
      const empty = document.createElement('div');
      empty.className = 'item-detail-empty';
      empty.textContent = '选择一件物品查看说明与用途';
      inventoryDetail.append(empty);
    }

    btnInventoryUse.disabled = !view.selected?.usable;
    btnInventoryEquip.disabled = !view.selected?.equippable;
    btnInventoryDrop.disabled = !view.selected;

    inventoryStats.replaceChildren();
    const statItems: string[] = [
      `生命 ${Math.round(view.stats.hp)} / ${view.stats.maxHp}`,
      `攻击 ${Math.round(view.stats.attack * 10) / 10}`,
      `防御 ${Math.round(view.stats.defense * 10) / 10}`,
      `暴击 ${Math.round(view.stats.critChance * 100)}%`,
      `体力上限 ${Math.round(view.stats.maxStamina)}`,
    ];
    for (const text of statItems) {
      const span = document.createElement('span');
      span.textContent = text;
      inventoryStats.append(span);
    }

    inventoryFeedback.className = `inventory-feedback${view.feedback ? ` ${view.feedback.tone}` : ''}`;
    inventoryFeedback.textContent = view.feedback?.text ?? '';
  }

  function renderEnhancementView(view: StationView): void {
    stationEnhancements.replaceChildren();
    if (view.enhancements.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'station-enhance-empty';
      empty.textContent = '行囊与装备栏里还没有可强化的装备。先去制作一把武器或一枚护符吧。';
      stationEnhancements.append(empty);
      return;
    }
    for (const item of view.enhancements) {
      const card = document.createElement('div');
      card.className = `recipe-card enhance-card${item.enhancing ? ' crafting' : item.canEnhance ? ' craftable' : ' blocked'}`;
      card.dataset.itemId = item.itemId;
      const head = document.createElement('div');
      head.className = 'recipe-head';
      const icon = document.createElement('span');
      icon.className = 'item-icon';
      icon.innerHTML = ICON_SVGS[item.icon] ?? '';
      const titleWrap = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'recipe-name';
      name.textContent = `${item.name}${item.equipped ? '（已装备）' : ''}`;
      const time = document.createElement('div');
      time.className = 'recipe-time';
      time.textContent = `${item.slotLabel} · 当前强化 +${item.currentLevel}${item.maxLevel ? ' · 已满级' : ` → +${item.nextLevel} · 耗时 ${(item.durationMs / 1000).toFixed(2)} 秒`}`;
      titleWrap.append(name, time);
      head.append(icon, titleWrap);
      card.append(head);

      const stats = document.createElement('div');
      stats.className = 'enhance-stats';
      stats.textContent = `当前：${item.currentStatsLabel.replace(/^装备：/, '')}${item.maxLevel ? '' : ` · 下一级：${item.nextStatsLabel.replace(/^装备：/, '')}`}`;
      card.append(stats);

      const ingredients = document.createElement('div');
      ingredients.className = 'recipe-ingredients';
      for (const ingredient of item.ingredients) {
        const row = document.createElement('div');
        row.className = `ingredient-row${ingredient.ok ? '' : ' missing'}`;
        row.dataset.itemId = ingredient.itemId;
        const label = document.createElement('span');
        label.className = 'ingredient-name';
        const ingIcon = document.createElement('span');
        ingIcon.className = 'item-icon';
        ingIcon.innerHTML = ICON_SVGS[ingredient.icon] ?? '';
        const ingText = document.createElement('span');
        ingText.textContent = ingredient.name;
        label.append(ingIcon, ingText);
        const count = document.createElement('span');
        count.className = 'ingredient-count';
        count.textContent = `${ingredient.have} / ${ingredient.need}`;
        row.append(label, count);
        ingredients.append(row);
      }
      card.append(ingredients);

      if (item.enhancing) {
        const progress = document.createElement('div');
        progress.className = 'recipe-progress';
        const fill = document.createElement('i');
        fill.style.width = `${Math.round(item.progress * 100)}%`;
        progress.append(fill);
        card.append(progress);
      }
      if (item.requirementText) {
        const requirement = document.createElement('div');
        requirement.className = 'recipe-requirement';
        requirement.textContent = item.requirementText;
        card.append(requirement);
      }
      const enhanceButton = document.createElement('button');
      enhanceButton.type = 'button';
      enhanceButton.className = 'btn btn-primary recipe-btn enhance-btn';
      enhanceButton.dataset.itemId = item.itemId;
      enhanceButton.disabled = item.enhancing || view.busy || !item.canEnhance;
      enhanceButton.textContent = item.enhancing
        ? `强化中 ${Math.round(item.progress * 100)}%`
        : item.maxLevel
          ? '已达强化上限 +3'
          : `强化至 +${item.nextLevel}`;
      card.append(enhanceButton);
      stationEnhancements.append(card);
    }
  }

  function renderStationView(view: StationView): void {
    stationKicker.textContent = view.kicker;
    stationTitle.textContent = view.title;
    stationSubtitle.textContent = view.subtitle;
    stationDescription.textContent = view.description;
    const showTabs = view.kind === 'workbench';
    stationTabs.classList.toggle('hidden', !showTabs);
    stationTabCraft.classList.toggle('active', view.tab === 'craft');
    stationTabEnhance.classList.toggle('active', view.tab === 'enhance');
    stationTabCraft.setAttribute('aria-selected', String(view.tab === 'craft'));
    stationTabEnhance.setAttribute('aria-selected', String(view.tab === 'enhance'));
    stationRecipes.classList.toggle('hidden', showTabs && view.tab !== 'craft');
    stationEnhancements.classList.toggle('hidden', !showTabs || view.tab !== 'enhance');
    stationRecipes.replaceChildren();
    for (const recipe of view.recipes) {
      const card = document.createElement('div');
      card.className = `recipe-card${recipe.crafting ? ' crafting' : recipe.canCraft ? ' craftable' : ' blocked'}`;
      card.dataset.recipeId = recipe.id;
      const head = document.createElement('div');
      head.className = 'recipe-head';
      const icon = document.createElement('span');
      icon.className = 'item-icon';
      icon.innerHTML = ICON_SVGS[recipe.icon] ?? '';
      const titleWrap = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'recipe-name';
      name.textContent = recipe.name;
      const time = document.createElement('div');
      time.className = 'recipe-time';
      time.textContent = `制作耗时 ${(recipe.craftTimeMs / 1000).toFixed(2)} 秒 · 产出 ×${recipe.outputCount}`;
      titleWrap.append(name, time);
      head.append(icon, titleWrap);
      card.append(head);

      const description = document.createElement('p');
      description.className = 'recipe-desc';
      description.textContent = recipe.description;
      card.append(description);

      const ingredients = document.createElement('div');
      ingredients.className = 'recipe-ingredients';
      for (const ingredient of recipe.ingredients) {
        const row = document.createElement('div');
        row.className = `ingredient-row${ingredient.ok ? '' : ' missing'}`;
        row.dataset.itemId = ingredient.itemId;
        const label = document.createElement('span');
        label.className = 'ingredient-name';
        const ingIcon = document.createElement('span');
        ingIcon.className = 'item-icon';
        ingIcon.innerHTML = ICON_SVGS[ingredient.icon] ?? '';
        const ingText = document.createElement('span');
        ingText.textContent = ingredient.name;
        label.append(ingIcon, ingText);
        const count = document.createElement('span');
        count.className = 'ingredient-count';
        count.textContent = `${ingredient.have} / ${ingredient.need}`;
        row.append(label, count);
        ingredients.append(row);
      }
      card.append(ingredients);

      if (recipe.crafting) {
        const progress = document.createElement('div');
        progress.className = 'recipe-progress';
        const fill = document.createElement('i');
        fill.style.width = `${Math.round(recipe.progress * 100)}%`;
        progress.append(fill);
        card.append(progress);
      }

      if (recipe.requirementText) {
        const requirement = document.createElement('div');
        requirement.className = 'recipe-requirement';
        requirement.textContent = recipe.requirementText;
        card.append(requirement);
      }

      const craftButton = document.createElement('button');
      craftButton.type = 'button';
      craftButton.className = 'btn btn-primary recipe-btn recipe-craft-btn';
      craftButton.dataset.recipeId = recipe.id;
      craftButton.disabled = recipe.crafting || view.busy || !recipe.canCraft;
      craftButton.textContent = recipe.crafting
        ? `制作中 ${Math.round(recipe.progress * 100)}%`
        : `制作 · ${recipe.name}`;
      card.append(craftButton);
      stationRecipes.append(card);
    }
    renderEnhancementView(view);
    stationFeedback.className = `station-feedback${view.feedback ? ` ${view.feedback.tone}` : ''}`;
    stationFeedback.textContent = view.feedback?.text ?? '';
  }

  function renderDialogueView(view: DialogueView): void {
    const panelKind = view.panelKind ?? 'dialogue';
    dialogueScreen.dataset.panelKind = panelKind;
    dialogueScreen.dataset.loreId = panelKind === 'lore' ? (view.loreId ?? view.npcId) : '';
    dialogueScreen.dataset.npcId = view.npcId;
    dialogueSpeakerName.textContent = view.speakerName;
    dialogueSpeakerRole.textContent = view.speakerRole;
    // Phase 16-C: speaker avatar chip (first glyph of the display name).
    const glyph = panelKind === 'lore' ? '' : Array.from(view.speakerName)[0] ?? '';
    if (dialogueAvatar.textContent !== glyph) dialogueAvatar.textContent = glyph;
    dialogueAvatar.classList.toggle('hidden', panelKind === 'lore');
    dialogueVoiceStatus.classList.toggle('hidden', panelKind === 'lore');
    setVoiceStatusUI({ state: 'idle', key: null, speaker: null, detail: '' });
    dialogueText.textContent = view.text;
    dialogueChoices.replaceChildren();
    dialogueCard.classList.toggle('has-choices', view.showChoices);
    dialogueCard.classList.toggle('is-lore', panelKind === 'lore');
    dialogueChoices.classList.toggle('hidden', !view.showChoices);
    if (view.showChoices) choicesShownAt = performance.now();
    if (panelKind === 'lore') {
      dialogueHintText.textContent = 'E / 空格 / 点击 合上';
    } else if (view.showChoices) {
      view.choices.forEach((choice, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'dialogue-choice';
        button.dataset.choiceIndex = String(index);
        const keyBadge = document.createElement('span');
        keyBadge.className = 'dialogue-choice-key';
        keyBadge.textContent = String(index + 1);
        keyBadge.setAttribute('aria-hidden', 'true');
        const label = document.createElement('span');
        label.className = 'dialogue-choice-label';
        label.textContent = choice.label;
        button.append(keyBadge, label);
        button.addEventListener('click', (event) => {
          event.stopPropagation();
          if (event.isTrusted && performance.now() - choicesShownAt < CHOICE_ARM_DELAY_MS) return;
          hooks?.onDialogueChoice(index);
        });
        dialogueChoices.append(button);
      });
      dialogueHintText.textContent = '按 1–9 或点击选择 · Esc 离开';
    } else {
      dialogueHintText.textContent = view.isLastLine ? 'E / 空格 / 点击 继续' : `E / 空格 / 点击 继续（${view.lineIndex + 1} / ${view.lineCount}）`;
    }
  }

  function settleConfirm(confirmed: boolean): void {
    if (!confirmResolver) return;
    const resolve = confirmResolver;
    confirmResolver = null;
    confirmDialog.classList.add('hidden');
    confirmDialog.setAttribute('aria-hidden', 'true');
    resolve(confirmed);
  }

  function showConfirmDialog(options: ConfirmDialogOptions): Promise<boolean> {
    if (confirmResolver) settleConfirm(false);
    confirmKicker.textContent = options.kicker ?? '';
    confirmKicker.classList.toggle('hidden', !options.kicker);
    confirmTitle.textContent = options.title;
    confirmMessage.textContent = options.message;
    confirmOk.textContent = options.confirmLabel;
    confirmCancel.textContent = options.cancelLabel;
    confirmDialog.classList.remove('hidden');
    confirmDialog.setAttribute('aria-hidden', 'false');
    // Default focus on the safe choice so a stray Enter/Space never overwrites.
    confirmCancel.focus({ preventScroll: true });
    return new Promise<boolean>((resolve) => {
      confirmResolver = resolve;
    });
  }

  function renderQuestLog(entries: QuestLogEntryView[]): void {
    questLogList.replaceChildren();
    const active = entries.filter((entry) => entry.status === 'active').length;
    const completed = entries.filter((entry) => entry.status === 'completed').length;
    const summary = document.createElement('div');
    summary.className = 'quest-log-summary';
    summary.textContent = `进行中 ${active} · 已完成 ${completed} · 未接取 ${entries.length - active - completed}`;
    questLogList.append(summary);
    if (entries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'quest-log-empty';
      empty.textContent = '札记还是空白。去星岚驿与人们说说话吧。';
      questLogList.append(empty);
      return;
    }
    for (const entry of entries) {
      const card = document.createElement('article');
      card.className = `quest-log-entry ${entry.status}`;
      card.dataset.questId = entry.id;
      card.dataset.status = entry.status;
      const head = document.createElement('div');
      head.className = 'quest-log-entry-head';
      const title = document.createElement('strong');
      title.textContent = entry.title;
      const status = document.createElement('span');
      status.className = 'quest-log-status';
      status.textContent = entry.statusLabel;
      head.append(title, status);
      const giver = document.createElement('div');
      giver.className = 'quest-log-giver';
      giver.textContent = `委托人 · ${entry.giver}`;
      const objective = document.createElement('p');
      objective.className = 'quest-log-objective';
      objective.textContent = entry.objective;
      const step = document.createElement('div');
      step.className = 'quest-log-step';
      step.textContent = entry.stepLabel;
      const reward = document.createElement('div');
      reward.className = 'quest-log-reward';
      reward.textContent = `奖励 · ${entry.reward}`;
      card.append(head, giver, objective, step, reward);
      if (entry.status === 'not-started') card.classList.add('undiscovered');
      questLogList.append(card);
    }
  }

  function makeEl<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className: string,
    text?: string,
  ): HTMLElementTagNameMap[K] {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function renderJournalPanel(view: JournalPanelView): void {
    journalScreen.dataset.activeTab = view.activeTab;
    journalCountLabel.textContent = `${view.journal.unlockedCount}/${view.journal.totalCount}`;
    btnHudJournal.textContent = `旅者见闻 ${view.journal.unlockedCount}/${view.journal.totalCount} · V`;
    for (const tab of journalTabs) {
      const active = tab.dataset.journalTab === view.activeTab;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    journalGrid.replaceChildren();
    if (view.activeTab === 'journal') {
      for (const category of JOURNAL_CATEGORIES) {
        const entries = view.journal.entries.filter((entry) => entry.category === category.id);
        if (entries.length === 0) continue;
        const section = makeEl('section', 'journal-category');
        section.dataset.category = category.id;
        const heading = makeEl('div', 'journal-category-head');
        heading.append(
          makeEl('span', 'journal-category-kicker', category.kicker),
          makeEl('h3', '', category.label),
          makeEl(
            'span',
            'journal-category-count',
            `${entries.filter((entry) => entry.unlocked).length}/${entries.length}`,
          ),
        );
        const cards = makeEl('div', 'journal-card-grid');
        for (const entry of entries) {
          const card = makeEl(
            'article',
            `journal-entry ${entry.unlocked ? 'unlocked' : 'locked'}${entry.unread ? ' unread' : ''}`,
          );
          card.dataset.journalId = entry.id;
          card.dataset.journalState = entry.unlocked ? 'unlocked' : 'locked';
          card.dataset.category = entry.category;
          if (entry.unlocked) {
            card.tabIndex = 0;
            card.setAttribute('role', 'button');
            card.setAttribute('aria-label', `查看见闻：${entry.title}`);
            card.append(
              makeEl('div', 'journal-entry-meta', entry.region),
              makeEl('strong', 'journal-entry-title', entry.title),
              makeEl('p', 'journal-entry-body', entry.body),
            );
            if (entry.unread) card.append(makeEl('span', 'journal-unread-dot', '新'));
            const openEntry = (): void => hooks?.onJournalRead?.(entry.id);
            card.addEventListener('click', openEntry);
            card.addEventListener('keydown', (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openEntry();
              }
            });
          } else {
            card.append(
              makeEl('div', 'journal-entry-meta', category.label),
              makeEl('strong', 'journal-entry-title', '尚未记录'),
              makeEl('p', 'journal-entry-body locked-hint', entry.lockedHint),
            );
          }
          cards.append(card);
        }
        section.append(heading, cards);
        journalGrid.append(section);
      }
      return;
    }
    const list = makeEl('div', 'cross-region-list');
    for (const quest of view.cross.quests) {
      const card = makeEl('article', `cross-region-card status-${quest.status}`);
      card.dataset.crossId = quest.id;
      card.dataset.status = quest.status;
      const head = makeEl('div', 'cross-region-head');
      head.append(
        makeEl('strong', 'cross-region-title', quest.title),
        makeEl('span', 'cross-region-status', quest.statusLabel),
      );
      card.append(head);
      if (quest.status === 'locked') {
        card.append(
          makeEl('p', 'cross-region-summary', '继续在三域间走动，也许会有人向你提起这件事。'),
        );
        list.append(card);
        continue;
      }
      card.append(
        makeEl('div', 'cross-region-giver', `${quest.giverName} · ${quest.giverRole} · ${quest.region}`),
        makeEl('p', 'cross-region-summary', quest.summary),
        makeEl('p', 'cross-region-objective', quest.objective),
      );
      if (quest.requirements.length > 0) {
        const reqs = makeEl('div', 'cross-region-reqs');
        for (const req of quest.requirements) {
          reqs.append(
            makeEl(
              'span',
              `cross-region-req ${req.ok ? 'ok' : 'missing'}`,
              `${req.name} ${Math.min(req.have, req.need)}/${req.need}`,
            ),
          );
        }
        card.append(reqs);
      }
      card.append(makeEl('div', 'cross-region-reward', `奖励 · ${quest.rewardText} · ${quest.xpLabel}`));
      const footer = makeEl('div', 'cross-region-footer');
      if (quest.canAccept) {
        const btn = makeEl('button', 'btn btn-secondary cross-region-action', '接取委托');
        btn.type = 'button';
        btn.dataset.crossAction = 'accept';
        btn.dataset.crossId = quest.id;
        btn.addEventListener('click', () => hooks?.onCrossRegionAction?.(quest.id, 'accept'));
        footer.append(btn);
      } else if (quest.canTurnIn) {
        const btn = makeEl('button', 'btn btn-primary cross-region-action', '交付委托');
        btn.type = 'button';
        btn.dataset.crossAction = 'turnin';
        btn.dataset.crossId = quest.id;
        btn.addEventListener('click', () => hooks?.onCrossRegionAction?.(quest.id, 'turnin'));
        footer.append(btn);
      } else {
        footer.append(
          makeEl(
            'span',
            'cross-region-state-note',
            quest.status === 'completed' ? '已记录在旅者见闻中' : '达成条件后回来交付',
          ),
        );
      }
      card.append(footer);
      list.append(card);
    }
    journalGrid.append(list);
  }

  const system: UISystem = {
    bind(nextHooks) {
      hooks = nextHooks;

      btnStart.addEventListener('click', () => {
        hooks?.onStartNew();
      });
      btnContinue.addEventListener('click', () => {
        hooks?.onContinue();
      });
      btnIntroSkip.addEventListener('click', (event) => {
        event.stopPropagation();
        finishIntro();
      });
      introScreen.addEventListener('click', () => {
        if (introActive) system.advanceIntro();
      });
      btnResume.addEventListener('click', () => hooks?.onResume());
      btnSave.addEventListener('click', () => hooks?.onSave());
      btnSaveExport.addEventListener('click', () => {
        const result = hooks?.onExportSave?.();
        if (!result) return;
        if (result.ok && result.code) {
          saveTransferCode.value = result.code;
          saveTransferCode.focus();
          saveTransferCode.select();
          try {
            void navigator.clipboard?.writeText(result.code).catch(() => undefined);
          } catch {
            // Clipboard may be unavailable (insecure context); the code stays selected for manual copy.
          }
        }
        setSaveTransferStatus(result.message, result.ok ? 'good' : 'warn');
      });
      btnSaveImport.addEventListener('click', () => {
        if (!hooks?.onImportSave) return;
        const code = saveTransferCode.value;
        btnSaveImport.disabled = true;
        void Promise.resolve(hooks.onImportSave(code))
          .then((result) => {
            setSaveTransferStatus(result.message, result.tone ?? (result.ok ? 'good' : 'warn'));
            if (result.ok) saveTransferCode.value = '';
          })
          .catch(() => setSaveTransferStatus('导入失败：存档码无法读取，现有存档未改动。', 'warn'))
          .finally(() => {
            btnSaveImport.disabled = false;
          });
      });
      saveTransferCode.addEventListener('click', (event) => event.stopPropagation());
      btnReturnTitle.addEventListener('click', () => hooks?.onReturnTitle());
      btnContinueExplore.addEventListener('click', () => hooks?.onContinueExplore());
      btnCompleteTitle.addEventListener('click', () => hooks?.onReturnTitle());
      btnEndingContinue.addEventListener('click', () => hooks?.onEndingContinue?.());
      const toggleSound = (): void => {
        const enabled = hooks?.onToggleSound() ?? false;
        system.updateSound(enabled);
      };
      btnPauseSound.addEventListener('click', toggleSound);
      for (const picker of qualityPickers) {
        picker.addEventListener('click', (event) => {
          const target = event.target instanceof Element
            ? event.target.closest<HTMLButtonElement>('.quality-option')
            : null;
          const quality = target?.dataset.quality;
          if (!quality || !isQualityProfileName(quality)) return;
          hooks?.onQualityChange?.(quality);
          system.setQualitySelection(quality);
        });
      }
      for (const row of qualityRecommendations) {
        const applyBtn = row.querySelector<HTMLButtonElement>('.quality-apply-btn');
        applyBtn?.addEventListener('click', (event) => {
          event.stopPropagation();
          hooks?.onApplyRecommendedQuality?.();
        });
      }
      btnHudSound.addEventListener('click', toggleSound);
      btnVoiceSkip.addEventListener('click', (event) => {
        event.stopPropagation();
        hooks?.onDialogueVoiceSkip?.();
      });
      for (const row of volumeInputs) {
        row.input.addEventListener('input', () => {
          const value = Math.max(0, Math.min(100, Number(row.input.value) || 0));
          row.output.textContent = `${value}%`;
          hooks?.onVolumeChange?.(row.bus, value / 100);
        });
        // Slider keys/clicks must not leak to gameplay handlers while paused.
        row.input.addEventListener('click', (event) => event.stopPropagation());
      }
      btnHudInventory.addEventListener('click', () => hooks?.onToggleInventory());
      btnInventoryClose.addEventListener('click', () => hooks?.onInventoryClose());
      btnInventoryUse.addEventListener('click', () => hooks?.onInventoryUse());
      btnInventoryEquip.addEventListener('click', () => hooks?.onInventoryEquip());
      btnInventoryDrop.addEventListener('click', () => hooks?.onInventoryDrop());
      btnEquipSlot.addEventListener('click', () => {
        if (!btnEquipSlot.disabled) hooks?.onInventoryUnequip('charm');
      });
      btnWeaponSlot.addEventListener('click', () => {
        if (!btnWeaponSlot.disabled) hooks?.onInventoryUnequip('weapon');
      });
      inventoryGrid.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.inventory-slot') : null;
        if (!target || target.classList.contains('empty')) return;
        const index = Number(target.dataset.index);
        if (Number.isInteger(index)) hooks?.onInventorySelect(index);
      });
      btnStationClose.addEventListener('click', () => hooks?.onStationClose());
      stationRecipes.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.recipe-craft-btn') : null;
        if (!target || target.disabled) return;
        const recipeId = target.dataset.recipeId;
        if (recipeId) hooks?.onRecipeCraft(recipeId);
      });
      stationEnhancements.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.enhance-btn') : null;
        if (!target || target.disabled) return;
        const itemId = target.dataset.itemId;
        if (itemId) hooks?.onEnhanceItem(itemId);
      });
      stationTabCraft.addEventListener('click', () => hooks?.onStationTab('craft'));
      stationTabEnhance.addEventListener('click', () => hooks?.onStationTab('enhance'));
      btnHudQuestLog.addEventListener('click', () => hooks?.onToggleQuestLog());
      btnQuestLogClose.addEventListener('click', () => hooks?.onQuestLogClose());
      btnHudJournal.addEventListener('click', () => hooks?.onToggleJournal?.());
      btnJournalClose.addEventListener('click', () => hooks?.onJournalClose?.());
      for (const tab of journalTabs) {
        tab.addEventListener('click', () => {
          const next = tab.dataset.journalTab;
          if (next === 'journal' || next === 'commissions') hooks?.onJournalTab?.(next);
        });
      }
      btnTutorialDismiss.addEventListener('click', () => {
        hooks?.onTutorialDismiss?.();
        system.hideTutorialHint();
      });
      btnTutorialDisable.addEventListener('click', () => {
        hooks?.onTutorialDisable?.();
        system.setTutorialEnabled(false);
      });
      btnPauseTutorial.addEventListener('click', () => {
        const next = hooks?.onTutorialToggle?.();
        if (typeof next === 'boolean') system.setTutorialEnabled(next);
      });
      btnProficiencyToggle.addEventListener('click', (event) => {
        event.stopPropagation();
        setProficiencyExpanded(!proficiencyExpanded);
      });
      btnQuestCollapse.addEventListener('click', (event) => {
        event.stopPropagation();
        setQuestCollapsed(!questCollapsed);
      });
      dialogueCard.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target.closest('.dialogue-choice') : null;
        if (target) return;
        hooks?.onDialogueAdvance();
      });
      confirmOk.addEventListener('click', () => settleConfirm(true));
      confirmCancel.addEventListener('click', () => settleConfirm(false));
      confirmDialog.addEventListener('click', (event) => {
        if (event.target === confirmDialog) settleConfirm(false);
      });
      // Capture phase so Esc cancels the dialog before any gameplay/UI handler.
      window.addEventListener(
        'keydown',
        (event) => {
          if (!confirmResolver) return;
          if (event.code === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            settleConfirm(false);
          } else if (event.code === 'Enter' && document.activeElement === confirmOk) {
            event.preventDefault();
            event.stopPropagation();
            settleConfirm(true);
          }
        },
        true,
      );

      window.addEventListener('keydown', (event) => {
        if (!introActive) return;
        if (event.code === 'Space' || event.code === 'Enter' || event.code === 'KeyE') {
          event.preventDefault();
          system.advanceIntro();
        } else if (event.code === 'Escape') {
          event.preventDefault();
          finishIntro();
        }
      });
    },

    setMode(nextMode) {
      mode = nextMode;
      appElement.dataset.state = nextMode;
    },
    getMode() {
      return mode;
    },

    finishLoading() {
      loadingScreen.classList.add('leaving');
      if (loadingHideTimer !== null) window.clearTimeout(loadingHideTimer);
      loadingHideTimer = window.setTimeout(() => {
        loadingScreen.classList.add('hidden');
      }, 720);
    },

    showTitle(data) {
      system.setMode('title');
      fadeLayer.classList.remove('active');
      titleScreen.classList.remove('hidden');
      introScreen.classList.add('hidden');
      pauseScreen.classList.add('hidden');
      completeScreen.classList.add('hidden');
      endingScreen.classList.add('hidden');
      hud.classList.add('hidden');
      btnContinue.classList.toggle('hidden', !data.hasSave);
      saveSummary.textContent = data.summary;
      const mainLabel = btnStart.querySelector('.btn-main');
      if (mainLabel) mainLabel.textContent = data.hasSave ? '重新启程' : '开始新的旅程';
      const subLabel = btnStart.querySelector('.btn-sub');
      if (subLabel) {
        subLabel.textContent = data.hasSave
          ? '将开启一段新旅程并覆盖当前存档'
          : '第三视角越肩 · 实时探索 · 自动存档';
      }
      system.setCinematic(false);
    },

    hideTitle() {
      titleScreen.classList.add('hidden');
    },

    startIntro() {
      system.setMode('intro');
      introActive = true;
      titleScreen.classList.add('hidden');
      hud.classList.add('hidden');
      introScreen.classList.remove('hidden');
      system.setCinematic(true);
      showIntroLine(0);
    },

    advanceIntro() {
      if (!introActive) return;
      if (introIndex >= INTRO_LINES.length - 1) {
        finishIntro();
        return;
      }
      showIntroLine(introIndex + 1);
    },

    skipIntro() {
      finishIntro();
    },

    isIntroActive() {
      return introActive;
    },

    showHUD(visible) {
      hud.classList.toggle('hidden', !visible);
      if (!visible) {
        system.hidePrompt();
        system.updateEnemyBar(null);
      }
    },

    updateHUD(data) {
      objectiveTitle.textContent = data.objectiveTitle;
      objectiveDetail.textContent = data.objectiveDetail;
      objectivePipsBox.classList.toggle('hidden', data.showBeaconPips === false);
      worldClockLabel.textContent = data.worldClockLabel;
      worldClock.dataset.phase = data.worldPhase;
      hudLocaleName.textContent = data.regionName;
      hudLocaleSub.textContent = data.regionSub;
      for (const pip of objectivePips) {
        const beaconId = pip.dataset.beacon;
        if (beaconId === 'gate') {
          pip.classList.toggle('active', data.gateCompleted);
        } else if (beaconId) {
          pip.classList.toggle('active', data.activatedBeacons.has(beaconId));
        }
      }
      const staminaPercent = Math.max(0, Math.min(100, data.stamina));
      staminaFill.style.width = `${staminaPercent}%`;
      staminaFill.classList.toggle('exhausted', data.exhausted);
      staminaLabel.textContent = data.exhausted
        ? '体力耗尽 · 恢复中'
        : `体力 ${Math.round(staminaPercent)}%`;
      travelDistance.textContent = `已行走 ${Math.round(data.distance)} m${data.wading ? ' · 涉水中' : ''}`;
      const hpPercent = Math.max(0, Math.min(100, (data.hp / Math.max(1, data.maxHp)) * 100));
      hpFill.style.width = `${hpPercent}%`;
      hpFill.classList.toggle('low', hpPercent <= 30);
      hpLabel.textContent = `生命 ${Math.max(0, Math.round(data.hp))} / ${Math.round(data.maxHp)}`;
      btnHudInventory.textContent = `行囊 ${data.inventoryUsed} / ${data.inventoryCapacity} · B`;
      btnHudQuestLog.textContent = `札记 ${data.questLogCount} · L`;
      if (data.questTracker) {
        questTrackerElement.classList.remove('hidden');
        questTrackerElement.dataset.questId = data.questTracker.questId;
        questTrackerTitle.textContent = data.questTracker.title;
        questTrackerStep.textContent = data.questTracker.step;
        questTrackerStatus.textContent = data.questTracker.statusLabel;
        const guidance = data.questTracker.guidanceText ?? '';
        questTrackerGuidance.textContent = guidance;
        questTrackerGuidance.classList.toggle('hidden', guidance.length === 0);
      } else {
        questTrackerElement.classList.add('hidden');
        questTrackerElement.dataset.questId = '';
      }
      for (const view of data.proficiency) {
        const row = proficiencyRows.get(view.track);
        if (!row) continue;
        row.row.dataset.level = String(view.level);
        row.level.textContent = `Lv.${view.level}`;
        row.fill.style.width = `${Math.round(Math.max(0, Math.min(1, view.progress)) * 100)}%`;
        row.row.title = view.detail;
        row.row.setAttribute('aria-label', `${view.shortName} ${view.levelLabel}`);
      }
      if (data.proficiency.length > 0) {
        profSummary.textContent = data.proficiency.map((view) => `${view.shortName} Lv.${view.level}`).join(' · ');
      }
      if (data.lanternRemainingMs > 0) {
        hudLampStatus.classList.remove('hidden');
        hudLampStatus.textContent = `✦ 提灯强化 ${formatDuration(Math.ceil(data.lanternRemainingMs / 1000))}`;
      } else {
        hudLampStatus.classList.add('hidden');
        hudLampStatus.textContent = '';
      }
    },

    updateEnemyBar(data) {
      if (!data) {
        if (lastEnemyVisible !== false) {
          enemyBar.classList.add('hidden');
          lastEnemyVisible = false;
          setCombatActive(false);
        }
        return;
      }
      if (lastEnemyVisible !== true) {
        enemyBar.classList.remove('hidden');
        lastEnemyVisible = true;
        setCombatActive(true);
      }
      if (enemyName.textContent !== data.name) enemyName.textContent = data.name;
      if (enemyState.textContent !== data.stateLabel) enemyState.textContent = data.stateLabel;
      enemyBar.classList.toggle('aggro', data.aggro);
      const percent = Math.max(0, Math.min(100, (data.hp / Math.max(1, data.maxHp)) * 100));
      enemyFill.style.width = `${percent}%`;
    },

    spawnDamageText(text, x, y, kind = 'normal') {
      const element = document.createElement('div');
      element.className = `damage-text ${kind}`;
      element.textContent = text;
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;
      damageLayer.appendChild(element);
      while (damageLayer.children.length > 18) {
        damageLayer.firstElementChild?.remove();
      }
      window.setTimeout(() => element.remove(), 1100);
    },

    updatePerf(text) {
      if (perfPanel.textContent !== text) perfPanel.textContent = text;
    },

    setPerfVisible(visible) {
      perfVisible = visible;
      perfPanel.classList.toggle('hidden', !visible);
    },

    isPerfVisible() {
      return perfVisible;
    },

    showPrompt(text, disabled = false) {
      if (interactionText.textContent !== text) interactionText.textContent = text;
      interactionPrompt.classList.toggle('disabled', disabled);
      interactionPrompt.classList.remove('hidden');
    },

    hidePrompt() {
      interactionPrompt.classList.add('hidden');
      interactionPrompt.classList.remove('disabled');
    },

    showConfirm(options) {
      return showConfirmDialog(options);
    },

    updateObjectiveCompass(view) {
      if (!view.visible) {
        if (!objectiveCompass.classList.contains('hidden')) objectiveCompass.classList.add('hidden');
        return;
      }
      objectiveCompass.classList.remove('hidden');
      const deg = Math.round((view.angle * 180) / Math.PI);
      objectiveCompassArrow.style.transform = `rotate(${deg}deg)`;
      const text = `${view.label} · ${view.distanceText}`;
      if (objectiveCompassLabel.textContent !== text) objectiveCompassLabel.textContent = text;
      objectiveCompass.dataset.angle = String(deg);
    },

    updateNpcNameplates(plates) {
      for (const plate of plates) {
        let element = nameplateElements.get(plate.id);
        if (!element) {
          element = document.createElement('div');
          element.className = 'npc-nameplate';
          element.dataset.npcId = plate.id;
          const name = document.createElement('strong');
          name.className = 'npc-nameplate-name';
          const role = document.createElement('span');
          role.className = 'npc-nameplate-role';
          element.append(name, role);
          npcNameplatesLayer.append(element);
          nameplateElements.set(plate.id, element);
        }
        const nameEl = element.querySelector<HTMLElement>('.npc-nameplate-name');
        const roleEl = element.querySelector<HTMLElement>('.npc-nameplate-role');
        if (nameEl && nameEl.textContent !== plate.name) nameEl.textContent = plate.name;
        if (roleEl && roleEl.textContent !== plate.role) roleEl.textContent = plate.role;
        if (!plate.visible) {
          if (!element.classList.contains('hidden')) element.classList.add('hidden');
          continue;
        }
        element.classList.remove('hidden');
        element.style.transform = `translate3d(${Math.round(plate.x)}px, ${Math.round(plate.y)}px, 0) translate(-50%, -100%)`;
      }
    },

    toast(title, message = '', tone = 'normal', hold = false) {
      const now = Date.now();
      const key = `${tone}|${title}|${message}`;
      const lastShown = toastRecent.get(key) ?? -Infinity;
      if (now - lastShown < TOAST_DEDUPE_MS) return;
      if (activeToasts.some((entry) => entry.key === key) || toastQueue.some((entry) => entry.key === key)) return;
      toastRecent.set(key, now);
      // Opportunistic prune keeps the recent map bounded on long sessions.
      if (toastRecent.size > 96) {
        for (const [k, t] of toastRecent) if (now - t > TOAST_DEDUPE_MS * 4) toastRecent.delete(k);
      }
      const priority = toastPriority(title, message, tone);
      const entry: ToastEntry = { id: ++toastSequence, key, priority, tone, title, message, hold };
      if (toastQueue.length >= TOAST_QUEUE_CAPACITY) {
        // Bounded queue: drop the oldest lowest-priority item; discard the new
        // item entirely if it is lower priority than everything queued.
        let dropIndex = 0;
        for (let i = 1; i < toastQueue.length; i += 1) {
          if (toastQueue[i]!.priority < toastQueue[dropIndex]!.priority) dropIndex = i;
        }
        if (toastQueue[dropIndex]!.priority < priority) toastQueue.splice(dropIndex, 1);
        else return;
      }
      toastQueue.push(entry);
      pumpToasts();
    },

    clearToasts,

    getToastState() {
      return {
        visible: activeToasts.length,
        queued: toastQueue.length,
        priorities: activeToasts.map((entry) => entry.priority),
        titles: activeToasts.map((entry) => entry.title),
        limit: combatActive ? TOAST_COMBAT_MAX_VISIBLE : TOAST_MAX_VISIBLE,
        combat: combatActive,
      };
    },

    // EW-05: pointer lock routes mouse clicks to the canvas while exploring
    // (same constraint as 11A-01), so both fold controls also have hotkeys.
    toggleProficiencyExpanded() {
      setProficiencyExpanded(!proficiencyExpanded);
      return proficiencyExpanded;
    },

    toggleQuestCollapsed() {
      setQuestCollapsed(!questCollapsed);
      return questCollapsed;
    },

    getPanelCollapseState() {
      return { proficiencyExpanded, questCollapsed };
    },

    showPause(data) {
      system.setMode('paused');
      pauseObjective.textContent = data.objectiveTitle;
      pauseDistance.textContent = `${Math.round(data.distance)} m`;
      pauseTime.textContent = formatDuration(data.playTime);
      pauseDefeated.textContent = String(data.defeatedEnemies);
      pauseSaveStatus.textContent = `上次存档：${data.saveStatus}`;
      saveTransferStatus.textContent = '';
      saveTransferStatus.dataset.tone = 'normal';
      pauseScreen.classList.remove('hidden');
    },

    hidePause() {
      pauseScreen.classList.add('hidden');
      // Phase 15-A: a hidden pause button must not keep focus, otherwise Space
      // (jump) or Enter can re-activate it after resuming.
      const active = document.activeElement;
      if (active instanceof HTMLElement && pauseScreen.contains(active)) active.blur();
    },

    setQualitySelection(name) {
      currentQuality = name;
      for (const picker of qualityPickers) {
        for (const button of picker.querySelectorAll<HTMLButtonElement>('.quality-option')) {
          const active = button.dataset.quality === name;
          button.classList.toggle('active', active);
          button.setAttribute('aria-pressed', active ? 'true' : 'false');
        }
      }
      refreshRecommendationRows();
    },
    updateSound(enabled) {
      btnHudSound.textContent = enabled ? '♪ 声音开' : '♪ 声音关';
      btnPauseSound.textContent = `声音：${enabled ? '开启' : '关闭'}`;
    },

    setSaveStatus(text, flash = true) {
      pauseSaveStatus.textContent = `上次存档：${text}`;
      saveIndicator.textContent = text;
      if (!flash) return;
      saveIndicator.classList.add('visible');
      if (saveFlashTimer !== null) window.clearTimeout(saveFlashTimer);
      saveFlashTimer = window.setTimeout(() => {
        saveIndicator.classList.remove('visible');
      }, 1900);
    },

    showComplete(distance, playTime) {
      system.setMode('complete');
      completeTime.textContent = formatDuration(playTime);
      completeDistance.textContent = `${Math.round(distance)} m`;
      completeScreen.classList.remove('hidden');
      system.hidePrompt();
    },

    hideComplete() {
      completeScreen.classList.add('hidden');
    },

    showEnding(view) {
      endingChapter.textContent = view.chapter ?? '';
      endingChapter.classList.toggle('hidden', !view.chapter);
      endingSubtitle.textContent = view.subtitle;
      endingTitle.textContent = view.title;
      endingParagraphs.replaceChildren();
      view.paragraphs.forEach((paragraph, index) => {
        const p = document.createElement('p');
        p.textContent = paragraph;
        p.style.setProperty('--ending-delay', `${0.18 + index * 0.22}s`);
        endingParagraphs.append(p);
      });
      endingFates.replaceChildren();
      view.fates.forEach((fate, index) => {
        const row = document.createElement('div');
        row.className = 'ending-fate';
        row.style.setProperty('--ending-delay', `${0.5 + index * 0.14}s`);
        const name = document.createElement('strong');
        name.textContent = fate.name;
        const line = document.createElement('span');
        line.textContent = fate.line;
        row.append(name, line);
        endingFates.append(row);
      });
      endingStats.replaceChildren();
      view.stats.forEach((stat, index) => {
        const item = document.createElement('div');
        item.style.setProperty('--ending-delay', `${0.68 + index * 0.08}s`);
        const label = document.createElement('span');
        label.textContent = stat.label;
        const value = document.createElement('strong');
        value.textContent = stat.value;
        item.append(label, value);
        endingStats.append(item);
      });
      endingCredits.replaceChildren();
      view.credits.forEach((credit) => {
        const line = document.createElement('div');
        line.textContent = credit;
        endingCredits.append(line);
      });
      endingContinueHint.textContent = view.continueHint ?? '';
      endingContinueHint.classList.toggle('hidden', !view.continueHint);
      btnEndingContinue.textContent = view.continueLabel;
      endingScreen.classList.remove('hidden');
      endingScreen.classList.remove('ending-enter');
      // Restart the golden dawn CSS transition each time the ending opens.
      void endingScreen.offsetWidth;
      endingScreen.classList.add('ending-enter');
      system.hidePrompt();
      system.hideBossBanner();
    },

    hideEnding() {
      endingScreen.classList.add('hidden');
      endingScreen.classList.remove('ending-enter');
    },

    showBossBanner(view) {
      bossBannerKicker.textContent = view.kicker;
      bossBannerTitle.textContent = view.title;
      bossBannerHint.textContent = view.hint;
      bossBanner.dataset.tone = view.tone;
      bossBanner.classList.remove('hidden');
      bossBanner.classList.remove('boss-banner-enter');
      void bossBanner.offsetWidth;
      bossBanner.classList.add('boss-banner-enter');
      if (bossBannerTimer !== null) window.clearTimeout(bossBannerTimer);
      bossBannerTimer = window.setTimeout(() => {
        bossBanner.classList.add('hidden');
        bossBannerTimer = null;
      }, view.tone === 'phase' ? 4600 : 3800);
    },

    hideBossBanner() {
      if (bossBannerTimer !== null) {
        window.clearTimeout(bossBannerTimer);
        bossBannerTimer = null;
      }
      bossBanner.classList.add('hidden');
      bossBanner.classList.remove('boss-banner-enter');
    },

    getBossBannerState() {
      return {
        visible: !bossBanner.classList.contains('hidden'),
        kicker: bossBannerKicker.textContent ?? '',
        title: bossBannerTitle.textContent ?? '',
        hint: bossBannerHint.textContent ?? '',
        tone: bossBanner.dataset.tone ?? '',
      };
    },

    setCinematic(active) {
      appElement.classList.toggle('cinematic', active);
    },

    showFatalError(message) {
      fatalError.textContent = message;
      fatalError.classList.remove('hidden');
      loadingScreen.classList.add('hidden');
      titleScreen.classList.add('hidden');
    },

    showInventory(view) {
      inventoryVisible = true;
      inventoryScreen.classList.remove('hidden');
      renderInventoryView(view);
    },

    updateInventory(view) {
      renderInventoryView(view);
    },

    hideInventory() {
      inventoryVisible = false;
      inventoryScreen.classList.add('hidden');
    },

    isInventoryOpen() {
      return inventoryVisible;
    },

    showStation(view) {
      stationVisible = true;
      stationScreen.classList.remove('hidden');
      renderStationView(view);
    },

    updateStation(view) {
      renderStationView(view);
    },

    hideStation() {
      stationVisible = false;
      stationScreen.classList.add('hidden');
    },

    isStationOpen() {
      return stationVisible;
    },

    playRestFlash() {
      restFlash.classList.remove('active');
      void restFlash.offsetWidth;
      restFlash.classList.add('active');
      if (restFlashTimer !== null) window.clearTimeout(restFlashTimer);
      restFlashTimer = window.setTimeout(() => {
        restFlash.classList.remove('active');
        restFlashTimer = null;
      }, 1250);
    },

    updateQuestTracker(view) {
      if (!view) {
        questTrackerElement.classList.add('hidden');
        questTrackerElement.dataset.questId = '';
        return;
      }
      questTrackerElement.classList.remove('hidden');
      questTrackerElement.dataset.questId = view.questId;
      questTrackerTitle.textContent = view.title;
      questTrackerStep.textContent = view.step;
      questTrackerStatus.textContent = view.statusLabel;
      const guidance = view.guidanceText ?? '';
      questTrackerGuidance.textContent = guidance;
      questTrackerGuidance.classList.toggle('hidden', guidance.length === 0);
      questTrackerElement.title = view.progressText;
    },

    showDialogue(view) {
      dialogueScreen.classList.remove('hidden');
      renderDialogueView(view);
    },

    updateDialogue(view) {
      renderDialogueView(view);
    },

    hideDialogue() {
      dialogueScreen.classList.add('hidden');
      dialogueScreen.dataset.npcId = '';
      dialogueScreen.dataset.panelKind = 'dialogue';
      dialogueScreen.dataset.loreId = '';
      dialogueChoices.replaceChildren();
      choicesShownAt = 0;
      dialogueScreen.dataset.npcId = '';
      dialogueScreen.dataset.panelKind = 'dialogue';
      dialogueScreen.dataset.loreId = '';
      setVoiceStatusUI({ state: 'idle', key: null, speaker: null, detail: '' });
      btnVoiceSkip.classList.add('hidden');
      const active = document.activeElement;
      if (active instanceof HTMLElement && dialogueScreen.contains(active)) active.blur();
    },

    showQuestLog(entries) {
      questLogScreen.classList.remove('hidden');
      renderQuestLog(entries);
    },

    hideQuestLog() {
      questLogScreen.classList.add('hidden');
    },

    showJournal(view) {
      journalVisible = true;
      journalScreen.classList.remove('hidden');
      renderJournalPanel(view);
    },

    updateJournal(view) {
      if (journalVisible) renderJournalPanel(view);
    },

    hideJournal() {
      journalVisible = false;
      journalScreen.classList.add('hidden');
    },

    isJournalOpen() {
      return journalVisible;
    },

    setDeviceRecommendation(info) {
      lastRecommendation = info;
      refreshRecommendationRows();
    },

    showTutorialHint(hint) {
      if (!tutorialEnabled) {
        tutorialHint.classList.add('hidden');
        return;
      }
      tutorialHint.dataset.hintId = hint.id;
      tutorialHintKey.textContent = hint.keyHint;
      tutorialHintTitle.textContent = hint.title;
      tutorialHintText.textContent = hint.text;
      tutorialHint.classList.remove('hidden');
    },

    hideTutorialHint() {
      tutorialHint.classList.add('hidden');
      tutorialHint.dataset.hintId = '';
    },

    setTutorialEnabled(enabled) {
      tutorialEnabled = enabled;
      btnPauseTutorial.textContent = `旅途提示：${enabled ? '开启' : '关闭'}`;
      btnPauseTutorial.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      if (!enabled) system.hideTutorialHint();
    },

    updateVoiceStatus(status) {
      setVoiceStatusUI(status);
    },

    setVolumeSettings(settings) {
      for (const row of volumeInputs) {
        const percent = Math.round(Math.min(1, Math.max(0, settings[row.bus])) * 100);
        if (Number(row.input.value) !== percent) row.input.value = String(percent);
        const text = `${percent}%`;
        if (row.output.textContent !== text) row.output.textContent = text;
        row.input.setAttribute('aria-valuetext', text);
      }
    },

    showSubtitle(speaker, text, durationMs = 4200) {
      if (!text) {
        system.hideSubtitle();
        return;
      }
      subtitleSpeaker.textContent = speaker;
      subtitleSpeaker.classList.toggle('hidden', speaker.length === 0);
      subtitleText.textContent = text;
      subtitleLine.classList.remove('hidden');
      subtitleLine.classList.remove('subtitle-enter');
      void subtitleLine.offsetWidth;
      subtitleLine.classList.add('subtitle-enter');
      if (subtitleTimer !== null) window.clearTimeout(subtitleTimer);
      subtitleTimer = window.setTimeout(() => {
        subtitleLine.classList.add('hidden');
        subtitleTimer = null;
      }, Math.max(800, durationMs));
    },

    hideSubtitle() {
      if (subtitleTimer !== null) {
        window.clearTimeout(subtitleTimer);
        subtitleTimer = null;
      }
      subtitleLine.classList.add('hidden');
    },

    setCinematicSkip(visible, text) {
      if (text) cinematicSkip.textContent = text;
      cinematicSkip.classList.toggle('hidden', !visible);
    },

    getSubtitleState() {
      return {
        visible: !subtitleLine.classList.contains('hidden'),
        speaker: subtitleSpeaker.textContent ?? '',
        text: subtitleText.textContent ?? '',
      };
    },

    getVoiceSkipVisible() {
      return !btnVoiceSkip.classList.contains('hidden');
    },
  };

  void fadeLayer;
  return system;
}