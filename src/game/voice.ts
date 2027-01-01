/**
 * Phase 16-C: unified voice system.
 *
 * Layers:
 *  - VoiceAssetRegistry  : manifest of generated clips keyed by `speaker-fnv1a32(text)`.
 *  - VoiceSettings       : independent master / music / sfx / voice gains stored
 *                          separately from save slots (never touches SAVE_VERSION 6).
 *  - VoicePlaybackController (VoiceManager): single-voice playback, skip, stop on
 *                          dialogue change/close/pause, graceful text-only fallback
 *                          when the manifest or a clip is missing or fails to load.
 *
 * The module is safe to import from Node tests: nothing touches DOM at module load.
 */

export type VoiceSpeakerId = 'keeper' | 'artisan' | 'ranger' | 'boss-mire' | 'boss-frost' | 'boss-gate';

export interface VoiceLineEntry {
  file: string;
  speaker: string;
  kind: string;
  dur: number;
  bytes: number;
}

export interface VoiceManifest {
  schema: number;
  backend?: string;
  generatedAt?: string;
  baseUrl?: string;
  /** Build-time metadata only; the legacy edge-tts generator wrote rate/pitch, the Kokoro generator writes engine/speed. */
  voices?: Record<string, { voice: string; rate?: string; pitch?: string; speed?: number; engine?: string; label?: string }>;
  lines: Record<string, VoiceLineEntry>;
}

export interface VolumeSettings {
  master: number;
  music: number;
  sfx: number;
  voice: number;
}

export const VOLUME_STORAGE_KEY = 'everworld.settings.volume.v1';

export const DEFAULT_VOLUME_SETTINGS: VolumeSettings = {
  master: 0.8,
  music: 0.65,
  sfx: 0.85,
  voice: 0.95,
};

export function normalizeVoiceText(text: string): string {
  return text.normalize('NFC').replace(/\s+/g, ' ').trim();
}

/** Deterministic 32-bit FNV-1a over UTF-16 code units (matches tools/voice/build-voice.mjs). */
export function fnv1a32(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i) & 0xff;
    hash = Math.imul(hash, 0x01000193) >>> 0;
    hash ^= (text.charCodeAt(i) >>> 8) & 0xff;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** Dialogue/clip id: speaker + hash of the exact displayed text. Text edits never collide silently. */
export function voiceKey(speaker: string, text: string): string {
  const id = `${speaker}-${fnv1a32(`${speaker}:${normalizeVoiceText(text)}`).toString(16).padStart(8, '0')}`;
  return id;
}

export function voiceKeyForDialogue(npcId: string, text: string): string {
  return voiceKey(npcId, text);
}

export function clampVolume(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.min(1, Math.max(0, n)) * 100) / 100;
}

export function sanitizeVolumeSettings(raw: unknown): VolumeSettings {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof VolumeSettings, unknown>>;
  return {
    master: clampVolume(source.master, DEFAULT_VOLUME_SETTINGS.master),
    music: clampVolume(source.music, DEFAULT_VOLUME_SETTINGS.music),
    sfx: clampVolume(source.sfx, DEFAULT_VOLUME_SETTINGS.sfx),
    voice: clampVolume(source.voice, DEFAULT_VOLUME_SETTINGS.voice),
  };
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export function loadVolumeSettings(storage?: StorageLike | null): VolumeSettings {
  try {
    const store = storage ?? globalThis.localStorage;
    const raw = store?.getItem(VOLUME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_VOLUME_SETTINGS };
    return sanitizeVolumeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_VOLUME_SETTINGS };
  }
}

export function saveVolumeSettings(settings: VolumeSettings, storage?: StorageLike | null): VolumeSettings {
  const clean = sanitizeVolumeSettings(settings);
  try {
    const store = storage ?? globalThis.localStorage;
    store?.setItem(VOLUME_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Private mode / quota: keep in-memory values, persistence is best-effort.
  }
  return clean;
}

/** Final linear gain for a bus: master × bus. Muting master (0) silences everything. */
export function effectiveGain(settings: VolumeSettings, bus: 'music' | 'sfx' | 'voice'): number {
  return Math.round(clampVolume(settings.master, 0) * clampVolume(settings[bus], 0) * 1000) / 1000;
}

export type VoicePlaybackState = 'idle' | 'playing' | 'missing' | 'muted' | 'error' | 'blocked';

export interface VoiceStatus {
  state: VoicePlaybackState;
  key: string | null;
  speaker: string | null;
  detail: string;
}

export interface VoiceDebugState {
  manifestState: 'unloaded' | 'loading' | 'ready' | 'failed';
  lineCount: number;
  currentKey: string | null;
  state: VoicePlaybackState;
  lastError: string | null;
  played: string[];
  errors: number;
  blocked: number;
}

export interface VoiceManagerOptions {
  manifestUrl?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  audioFactory?: (src: string) => HTMLAudioElement;
  getGain?: () => number;
  onStatus?: (status: VoiceStatus) => void;
}

function isValidManifest(data: unknown): data is VoiceManifest {
  if (!data || typeof data !== 'object') return false;
  const lines = (data as { lines?: unknown }).lines;
  if (!lines || typeof lines !== 'object') return false;
  return true;
}

export class VoiceManager {
  static readonly DEFAULT_MANIFEST_URL = './audio/voice/manifest.json';
  static readonly DEFAULT_BASE_URL = './audio/voice/';

  readonly manifestUrl: string;
  baseUrl: string;
  manifest: VoiceManifest | null = null;
  manifestState: 'unloaded' | 'loading' | 'ready' | 'failed' = 'unloaded';
  currentKey: string | null = null;
  state: VoicePlaybackState = 'idle';
  lastError: string | null = null;
  private audio: HTMLAudioElement | null = null;
  private token = 0;
  private options: VoiceManagerOptions;
  private gainProvider: () => number;
  private played: string[] = [];
  private errors = 0;
  private blocked = 0;
  private manifestPromise: Promise<void> | null = null;

  constructor(options: VoiceManagerOptions = {}) {
    this.options = options;
    this.manifestUrl = options.manifestUrl ?? VoiceManager.DEFAULT_MANIFEST_URL;
    this.baseUrl = options.baseUrl ?? VoiceManager.DEFAULT_BASE_URL;
    this.gainProvider = options.getGain ?? (() => 1);
  }

  /** Non-blocking manifest load; failure simply means every line degrades to text. */
  loadManifest(): Promise<void> {
    if (this.manifestState === 'ready' || this.manifestState === 'failed') return Promise.resolve();
    if (this.manifestPromise) return this.manifestPromise;
    this.manifestState = 'loading';
    const fetchImpl = this.options.fetchImpl ?? globalThis.fetch?.bind(globalThis);
    if (!fetchImpl) {
      this.manifestState = 'failed';
      this.manifest = { schema: 1, lines: {} };
      return Promise.resolve();
    }
    this.manifestPromise = (async () => {
      try {
        const response = await fetchImpl(this.manifestUrl, { cache: 'force-cache' });
        if (!response.ok) throw new Error(`manifest HTTP ${response.status}`);
        const data: unknown = await response.json();
        if (!isValidManifest(data)) throw new Error('manifest schema invalid');
        this.manifest = { ...data, lines: data.lines ?? {} };
        if (data.baseUrl) this.baseUrl = data.baseUrl;
        this.manifestState = 'ready';
      } catch (err) {
        this.manifest = { schema: 1, lines: {} };
        this.manifestState = 'failed';
        this.lastError = err instanceof Error ? err.message : String(err);
      }
    })();
    return this.manifestPromise;
  }

  get lineCount(): number {
    return this.manifest ? Object.keys(this.manifest.lines).length : 0;
  }

  resolve(key: string): VoiceLineEntry | null {
    if (!this.manifest) return null;
    return this.manifest.lines[key] ?? null;
  }

  has(key: string): boolean {
    return this.resolve(key) !== null;
  }

  hasSpeaker(speaker: string): boolean {
    if (!this.manifest) return false;
    return Object.values(this.manifest.lines).some((entry) => entry.speaker === speaker);
  }

  /** Play a dialogue line by speaker + displayed text. Returns the resulting state. */
  playForText(speaker: string, text: string): VoicePlaybackState {
    return this.playKey(voiceKey(speaker, text));
  }

  playKey(key: string): VoicePlaybackState {
    const entry = this.resolve(key);
    if (!entry) {
      this.stopInternal();
      this.emit('missing', null, null);
      return 'missing';
    }
    const gain = this.gainProvider();
    if (!(gain > 0.001)) {
      this.stopInternal();
      this.emit('muted', key, entry.speaker);
      return 'muted';
    }
    this.stopInternal();
    this.currentKey = key;
    const src = `${this.baseUrl}${entry.file}`;
    const token = ++this.token;
    let audio: HTMLAudioElement;
    try {
      audio = this.options.audioFactory ? this.options.audioFactory(src) : new Audio(src);
    } catch (err) {
      this.errors += 1;
      this.lastError = err instanceof Error ? err.message : String(err);
      this.currentKey = null;
      this.emit('error', null, entry.speaker);
      return 'error';
    }
    audio.preload = 'auto';
    audio.volume = Math.min(1, Math.max(0, gain));
    this.audio = audio;
    audio.onended = () => {
      if (this.token !== token) return;
      this.audio = null;
      this.currentKey = null;
      this.state = 'idle';
      this.emit('idle', null, entry.speaker);
    };
    audio.onerror = () => {
      if (this.token !== token) return;
      this.errors += 1;
      this.lastError = `load failed: ${entry.file}`;
      this.audio = null;
      this.currentKey = null;
      this.emit('error', null, entry.speaker);
    };
    this.state = 'playing';
    this.played.push(key);
    if (this.played.length > 12) this.played.shift();
    this.emit('playing', key, entry.speaker);
    try {
      const result = audio.play();
      if (result && typeof result.catch === 'function') {
        result.catch((err: unknown) => {
          if (this.token !== token) return;
          const name = err instanceof Error ? err.name : '';
          if (name === 'NotAllowedError') {
            this.blocked += 1;
            this.lastError = 'autoplay blocked';
            this.audio = null;
            this.currentKey = null;
            this.emit('blocked', null, entry.speaker);
          } else {
            this.errors += 1;
            this.lastError = err instanceof Error ? err.message : String(err);
            this.audio = null;
            this.currentKey = null;
            this.emit('error', null, entry.speaker);
          }
        });
      }
    } catch (err) {
      this.errors += 1;
      this.lastError = err instanceof Error ? err.message : String(err);
      this.audio = null;
      this.currentKey = null;
      this.emit('error', null, entry.speaker);
      return 'error';
    }
    return 'playing';
  }

  /** Stop current clip. `nextState` records why (idle / missing / muted). */
  stop(nextState: 'idle' | 'missing' | 'muted' = 'idle'): void {
    this.stopInternal();
    if (this.state !== nextState || this.currentKey !== null) {
      this.state = nextState;
      this.emit(nextState, null, null);
    }
  }

  /** Skip the currently playing line without leaving the dialogue. */
  skip(): void {
    if (this.audio || this.currentKey) this.stop('idle');
  }

  isPlaying(): boolean {
    return this.state === 'playing' && this.audio !== null;
  }

  /** Re-apply the current voice gain (called when volume sliders move). */
  applyGain(): void {
    const gain = this.gainProvider();
    if (this.audio) {
      if (gain > 0.001) {
        this.audio.volume = Math.min(1, Math.max(0, gain));
      } else {
        this.stop('muted');
      }
    }
  }

  dispose(): void {
    this.stopInternal();
    this.manifest = null;
    this.manifestState = 'unloaded';
  }

  getDebugState(): VoiceDebugState {
    return {
      manifestState: this.manifestState,
      lineCount: this.lineCount,
      currentKey: this.currentKey,
      state: this.state,
      lastError: this.lastError,
      played: [...this.played],
      errors: this.errors,
      blocked: this.blocked,
    };
  }

  private stopInternal(): void {
    this.token += 1;
    const audio = this.audio;
    this.audio = null;
    this.currentKey = null;
    if (audio) {
      try {
        audio.onended = null;
        audio.onerror = null;
        audio.pause();
        audio.removeAttribute('src');
        audio.load?.();
      } catch {
        // Ignore teardown errors from detached media elements.
      }
    }
  }

  private emit(state: VoicePlaybackState, key: string | null, speaker: string | null): void {
    this.state = state;
    if (state === 'playing') this.state = 'playing';
    this.options.onStatus?.({ state, key, speaker, detail: this.lastError ?? '' });
  }
}
