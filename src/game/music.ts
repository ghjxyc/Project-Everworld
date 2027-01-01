/**
 * Post-1.9 (v1.10.0): looping background music playlist.
 *
 * Tracks are offline-composed with ACE-Step 1.5 and shipped as static MP3s under
 * `public/audio/music/` (see `tools/music/`). Like `voice.ts`, this module is pure
 * browser-API glue and is safe to import from Node unit tests: nothing touches DOM
 * until `loadManifest()` / `setTrack()` run.
 *
 * Design:
 *  - `MusicDirector` owns at most one <audio loop> element at a time.
 *  - `setTrack(id)` records the desired track; calling it every frame is cheap (no-op
 *    when already requested). Switching fades the old track out, then the new one in.
 *  - `update(dt)` advances the fade; the main loop calls it once per frame.
 *  - Gain = getGain() (master × music, 0 when muted/disabled) × fade level × duck.
 *    Ducking only lowers the music while a voice line is playing.
 *  - Missing manifest, missing track or a rejected play() never throws: state falls back
 *    to idle/blocked/error and the game simply stays on its procedural audio bed.
 */

export type MusicTrackId = 'title' | 'xinglan' | 'wetland' | 'frostveil' | 'boss' | 'ending';

export const MUSIC_TRACK_IDS: readonly MusicTrackId[] = [
  'title',
  'xinglan',
  'wetland',
  'frostveil',
  'boss',
  'ending',
];

export interface MusicTrackEntry {
  file: string;
  title: string;
  dur: number;
  bytes: number;
}

export interface MusicManifest {
  schema: number;
  generatedAt?: string;
  baseUrl?: string;
  backend?: string;
  tracks: Record<string, MusicTrackEntry>;
}

export type MusicState = 'idle' | 'playing' | 'blocked' | 'error';
export type MusicPhase = 'none' | 'in' | 'hold' | 'out';

export interface MusicDebugState {
  manifestState: 'unloaded' | 'loading' | 'ready' | 'failed';
  trackCount: number;
  requested: string | null;
  active: string | null;
  phase: MusicPhase;
  level: number;
  state: MusicState;
  ducked: boolean;
  lastError: string | null;
  switches: number;
  blocked: number;
  errors: number;
}

export interface MusicDirectorOptions {
  manifestUrl?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  audioFactory?: (src: string) => HTMLAudioElement;
  /** Effective gain of the music bus (master × music × enabled), 0..1. */
  getGain?: () => number;
  fadeOutSeconds?: number;
  fadeInSeconds?: number;
  onTrackChange?: (track: string | null) => void;
}

const DUCK_FACTOR = 0.45;

function isValidManifest(data: unknown): data is MusicManifest {
  if (!data || typeof data !== 'object') return false;
  const tracks = (data as { tracks?: unknown }).tracks;
  return Boolean(tracks) && typeof tracks === 'object';
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export class MusicDirector {
  static readonly DEFAULT_MANIFEST_URL = './audio/music/manifest.json';
  static readonly DEFAULT_BASE_URL = './audio/music/';

  readonly manifestUrl: string;
  baseUrl: string;
  manifest: MusicManifest | null = null;
  manifestState: 'unloaded' | 'loading' | 'ready' | 'failed' = 'unloaded';
  requested: string | null = null;
  active: string | null = null;
  phase: MusicPhase = 'none';
  level = 0;
  state: MusicState = 'idle';
  lastError: string | null = null;

  private options: MusicDirectorOptions;
  private gainProvider: () => number;
  private fadeOutSeconds: number;
  private fadeInSeconds: number;
  private audio: HTMLAudioElement | null = null;
  private pending: string | null = null;
  private ducked = false;
  private switches = 0;
  private blockedCount = 0;
  private errorCount = 0;
  private manifestPromise: Promise<void> | null = null;
  private token = 0;

  constructor(options: MusicDirectorOptions = {}) {
    this.options = options;
    this.manifestUrl = options.manifestUrl ?? MusicDirector.DEFAULT_MANIFEST_URL;
    this.baseUrl = options.baseUrl ?? MusicDirector.DEFAULT_BASE_URL;
    this.gainProvider = options.getGain ?? (() => 1);
    this.fadeOutSeconds = Math.max(0.01, options.fadeOutSeconds ?? 1.1);
    this.fadeInSeconds = Math.max(0.01, options.fadeInSeconds ?? 1.8);
  }

  /** Non-blocking manifest load; failure simply means the game runs without BGM. */
  loadManifest(): Promise<void> {
    if (this.manifestState === 'ready' || this.manifestState === 'failed') return Promise.resolve();
    if (this.manifestPromise) return this.manifestPromise;
    this.manifestState = 'loading';
    const fetchImpl = this.options.fetchImpl ?? globalThis.fetch?.bind(globalThis);
    if (!fetchImpl) {
      this.manifestState = 'failed';
      this.manifest = { schema: 1, tracks: {} };
      return Promise.resolve();
    }
    this.manifestPromise = (async () => {
      try {
        const response = await fetchImpl(this.manifestUrl, { cache: 'force-cache' });
        if (!response.ok) throw new Error(`music manifest HTTP ${response.status}`);
        const data: unknown = await response.json();
        if (!isValidManifest(data)) throw new Error('music manifest schema invalid');
        this.manifest = { ...data, tracks: data.tracks ?? {} };
        if (data.baseUrl) this.baseUrl = data.baseUrl;
        this.manifestState = 'ready';
        // A track may have been requested before the manifest arrived.
        this.reconcile();
      } catch (err) {
        this.manifest = { schema: 1, tracks: {} };
        this.manifestState = 'failed';
        this.lastError = err instanceof Error ? err.message : String(err);
      }
    })();
    return this.manifestPromise;
  }

  get trackCount(): number {
    return this.manifest ? Object.keys(this.manifest.tracks).length : 0;
  }

  resolve(id: string): MusicTrackEntry | null {
    return this.manifest?.tracks[id] ?? null;
  }

  /** Desired track for the current game context. Idempotent; safe to call every frame. */
  setTrack(id: string | null): void {
    const next = id && id.length > 0 ? id : null;
    if (this.requested === next) return;
    this.requested = next;
    this.reconcile();
  }

  /** Re-apply volume after a settings change (volume sliders, sound toggle). */
  sync(): void {
    this.applyVolume();
  }

  /** Lower the music while a voice line is speaking; restores on release. */
  setDucked(on: boolean): void {
    if (this.ducked === on) return;
    this.ducked = on;
    this.applyVolume();
  }

  /** Retry a play() that was rejected as autoplay-blocked (call from a user gesture). */
  retry(): void {
    const audio = this.audio;
    if (!audio || this.state !== 'blocked') return;
    const token = ++this.token;
    this.tryPlay(audio, token);
  }

  /** Advance the crossfade. Call once per frame with the frame delta in seconds. */
  update(dt: number): void {
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
    if (this.phase === 'out') {
      this.level = Math.max(0, this.level - step / this.fadeOutSeconds);
      if (this.level <= 0) {
        const next = this.pending;
        this.pending = null;
        this.teardown();
        if (next !== null) {
          this.start(next);
        } else {
          if (this.active !== null) {
            this.active = null;
            this.options.onTrackChange?.(null);
          }
          this.setState('idle');
        }
        return;
      }
    } else if (this.phase === 'in') {
      this.level = Math.min(1, this.level + step / this.fadeInSeconds);
      if (this.level >= 1) this.phase = 'hold';
    }
    this.applyVolume();
  }

  dispose(): void {
    this.pending = null;
    this.requested = null;
    this.teardown();
    if (this.active !== null) {
      this.active = null;
      this.options.onTrackChange?.(null);
    }
    this.manifest = null;
    this.manifestState = 'unloaded';
    this.state = 'idle';
  }

  getDebugState(): MusicDebugState {
    return {
      manifestState: this.manifestState,
      trackCount: this.trackCount,
      requested: this.requested,
      active: this.active,
      phase: this.phase,
      level: Math.round(this.level * 1000) / 1000,
      state: this.state,
      ducked: this.ducked,
      lastError: this.lastError,
      switches: this.switches,
      blocked: this.blockedCount,
      errors: this.errorCount,
    };
  }

  // ── internals ──────────────────────────────────────────────────────────────

  private reconcile(): void {
    const desired = this.requested;
    if (desired === null) {
      if (this.audio && this.phase !== 'out') {
        this.pending = null;
        this.flush(this.token);
        this.phase = 'out';
      }
      return;
    }
    // Already active (fading in / holding) for the desired track.
    if (this.active === desired && this.phase !== 'out' && this.phase !== 'none') return;
    // Fade-out already heading toward the same desired track.
    if (this.phase === 'out' && this.pending === desired) return;
    if (this.manifestState !== 'ready') {
      // Manifest still loading: keep the request; reconcile() runs again when ready.
      if (this.manifestState === 'failed') this.setState('idle');
      return;
    }
    if (this.audio && this.phase !== 'out') {
      this.pending = desired;
      this.flush(this.token);
      this.phase = 'out';
      return;
    }
    if (this.phase === 'out') {
      // Previous track is fading out; it will start `pending` when it reaches zero.
      // If the old fade was heading to a *different* or no track, retarget it.
      this.pending = desired;
      return;
    }
    this.start(desired);
  }

  private start(id: string): void {
    const entry = this.resolve(id);
    if (!entry) {
      this.lastError = `missing track: ${id}`;
      this.setState('error');
      if (this.active !== null) {
        this.active = null;
        this.options.onTrackChange?.(null);
      }
      return;
    }
    let audio: HTMLAudioElement;
    try {
      audio = this.options.audioFactory
        ? this.options.audioFactory(`${this.baseUrl}${entry.file}`)
        : new Audio(`${this.baseUrl}${entry.file}`);
    } catch (err) {
      this.errorCount += 1;
      this.lastError = err instanceof Error ? err.message : String(err);
      this.active = null;
      this.setState('error');
      return;
    }
    try {
      audio.preload = 'auto';
      audio.loop = true;
      audio.volume = 0;
    } catch {
      // Some test doubles / locked-down media elements may reject property writes.
    }
    this.audio = audio;
    this.active = id;
    this.level = 0;
    this.phase = 'in';
    this.switches += 1;
    const token = ++this.token;
    audio.onerror = () => {
      if (this.token !== token) return;
      this.errorCount += 1;
      this.lastError = `load failed: ${entry.file}`;
      this.teardown();
      this.active = null;
      this.options.onTrackChange?.(null);
      this.setState('error');
    };
    this.options.onTrackChange?.(id);
    this.applyVolume();
    this.tryPlay(audio, token);
  }

  private tryPlay(audio: HTMLAudioElement, token: number): void {
    try {
      const result = audio.play();
      if (result && typeof result.then === 'function') {
        result.then(
          () => {
            if (this.token !== token) return;
            if (this.state !== 'playing') this.setState('playing');
          },
          (err: unknown) => {
            if (this.token !== token) return;
            const name = err instanceof Error ? err.name : '';
            if (name === 'NotAllowedError') {
              this.blockedCount += 1;
              this.lastError = 'autoplay blocked';
              this.setState('blocked');
            } else {
              this.errorCount += 1;
              this.lastError = err instanceof Error ? err.message : String(err);
              this.setState('error');
            }
          },
        );
      } else if (this.state !== 'playing') {
        this.setState('playing');
      }
    } catch (err) {
      this.errorCount += 1;
      this.lastError = err instanceof Error ? err.message : String(err);
      this.setState('error');
    }
  }

  /** Invalidate pending play() callbacks (caller flips phase right after). */
  private flush(token: number): void {
    if (this.audio) {
      try {
        this.audio.onerror = null;
      } catch {
        // ignore
      }
    }
    // Bump the token so stale play() resolutions cannot flip the state.
    this.token = Math.max(this.token, token) + 1;
  }

  private teardown(): void {
    this.token += 1;
    const audio = this.audio;
    this.audio = null;
    this.phase = 'none';
    this.level = 0;
    if (audio) {
      try {
        audio.onerror = null;
        audio.pause();
        audio.removeAttribute('src');
        audio.load?.();
      } catch {
        // Ignore teardown errors from detached media elements.
      }
    }
  }

  private applyVolume(): void {
    const audio = this.audio;
    if (!audio) return;
    const gain = clamp01(this.gainProvider());
    const volume = clamp01(gain * this.level * (this.ducked ? DUCK_FACTOR : 1));
    try {
      audio.volume = volume;
    } catch {
      // ignore
    }
  }

  private setState(next: MusicState): void {
    this.state = next;
  }
}
