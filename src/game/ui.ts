export type AppMode = 'loading' | 'title' | 'intro' | 'playing' | 'paused' | 'complete';

export interface HudData {
  objectiveTitle: string;
  objectiveDetail: string;
  activatedBeacons: Set<string>;
  gateCompleted: boolean;
  stamina: number;
  exhausted: boolean;
  distance: number;
  wading: boolean;
  hp: number;
  maxHp: number;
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

export interface UIHooks {
  onStartNew(): void;
  onContinue(): void;
  onIntroFinished(): void;
  onResume(): void;
  onSave(): void;
  onReturnTitle(): void;
  onToggleSound(): boolean;
  onContinueExplore(): void;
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
  spawnDamageText(text: string, x: number, y: number, kind?: 'normal' | 'crit' | 'hurt' | 'dodge' | 'kill'): void;
  updatePerf(text: string): void;
  setPerfVisible(visible: boolean): void;
  isPerfVisible(): boolean;
  showPrompt(text: string): void;
  hidePrompt(): void;
  toast(title: string, message?: string, tone?: 'normal' | 'good' | 'warn'): void;
  showPause(data: PauseData): void;
  hidePause(): void;
  updateSound(enabled: boolean): void;
  setSaveStatus(text: string, flash?: boolean): void;
  showComplete(distance: number, playTime: number): void;
  hideComplete(): void;
  setCinematic(active: boolean): void;
  showFatalError(message: string): void;
}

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
  const objectiveDetail = requireElement<HTMLDivElement>('objective-detail');
  const objectivePips = Array.from(document.querySelectorAll<HTMLElement>('.pip'));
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
  const saveIndicator = requireElement<HTMLDivElement>('save-indicator');

  const btnHudSound = requireElement<HTMLButtonElement>('btn-hud-sound');
  const btnResume = requireElement<HTMLButtonElement>('btn-resume');
  const btnPauseSound = requireElement<HTMLButtonElement>('btn-pause-sound');
  const btnSave = requireElement<HTMLButtonElement>('btn-save');
  const btnReturnTitle = requireElement<HTMLButtonElement>('btn-return-title');
  const pauseObjective = requireElement<HTMLElement>('pause-objective');
  const pauseDistance = requireElement<HTMLElement>('pause-distance');
  const pauseTime = requireElement<HTMLElement>('pause-time');
  const pauseDefeated = requireElement<HTMLElement>('pause-defeated');
  const pauseSaveStatus = requireElement<HTMLDivElement>('pause-save-status');

  const completeTime = requireElement<HTMLElement>('complete-time');
  const completeDistance = requireElement<HTMLElement>('complete-distance');
  const btnContinueExplore = requireElement<HTMLButtonElement>('btn-continue-explore');
  const btnCompleteTitle = requireElement<HTMLButtonElement>('btn-complete-title');

  let hooks: UIHooks | null = null;
  let mode: AppMode = 'loading';
  let introIndex = 0;
  let introTimer: number | null = null;
  let introActive = false;
  let loadingHideTimer: number | null = null;
  let saveFlashTimer: number | null = null;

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
      btnReturnTitle.addEventListener('click', () => hooks?.onReturnTitle());
      btnContinueExplore.addEventListener('click', () => hooks?.onContinueExplore());
      btnCompleteTitle.addEventListener('click', () => hooks?.onReturnTitle());
      const toggleSound = (): void => {
        const enabled = hooks?.onToggleSound() ?? false;
        system.updateSound(enabled);
      };
      btnPauseSound.addEventListener('click', toggleSound);
      btnHudSound.addEventListener('click', toggleSound);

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
    },

    updateEnemyBar(data) {
      if (!data) {
        if (lastEnemyVisible !== false) {
          enemyBar.classList.add('hidden');
          lastEnemyVisible = false;
        }
        return;
      }
      if (lastEnemyVisible !== true) {
        enemyBar.classList.remove('hidden');
        lastEnemyVisible = true;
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

    showPrompt(text) {
      if (interactionText.textContent !== text) interactionText.textContent = text;
      interactionPrompt.classList.remove('hidden');
    },

    hidePrompt() {
      interactionPrompt.classList.add('hidden');
    },

    toast(title, message, tone = 'normal') {
      const element = document.createElement('div');
      element.className = `toast ${tone === 'normal' ? '' : tone}`.trim();
      const titleElement = document.createElement('div');
      titleElement.className = 'toast-title';
      titleElement.textContent = title;
      element.appendChild(titleElement);
      if (message) {
        const messageElement = document.createElement('div');
        messageElement.className = 'toast-message';
        messageElement.textContent = message;
        element.appendChild(messageElement);
      }
      toastLayer.appendChild(element);
      while (toastLayer.children.length > 4) {
        toastLayer.firstElementChild?.remove();
      }
      window.setTimeout(() => {
        element.classList.add('leaving');
        window.setTimeout(() => element.remove(), 340);
      }, 3500);
    },

    showPause(data) {
      system.setMode('paused');
      pauseObjective.textContent = data.objectiveTitle;
      pauseDistance.textContent = `${Math.round(data.distance)} m`;
      pauseTime.textContent = formatDuration(data.playTime);
      pauseDefeated.textContent = String(data.defeatedEnemies);
      pauseSaveStatus.textContent = `上次存档：${data.saveStatus}`;
      pauseScreen.classList.remove('hidden');
    },

    hidePause() {
      pauseScreen.classList.add('hidden');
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

    setCinematic(active) {
      appElement.classList.toggle('cinematic', active);
    },

    showFatalError(message) {
      fatalError.textContent = message;
      fatalError.classList.remove('hidden');
      loadingScreen.classList.add('hidden');
      titleScreen.classList.add('hidden');
    },
  };

  void fadeLayer;
  return system;
}