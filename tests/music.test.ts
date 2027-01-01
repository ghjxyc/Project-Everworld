import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  MusicDirector,
  MUSIC_TRACK_IDS,
  type MusicManifest,
} from '../src/game/music';

const root = path.resolve(__dirname, '..');
const musicDir = path.join(root, 'public', 'audio', 'music');
const manifestPath = path.join(musicDir, 'manifest.json');
const planPath = path.join(root, 'tools', 'music', 'music-plan.json');
const reportPath = path.join(root, 'tools', 'music', 'music-build-report.json');

function readManifest(): MusicManifest {
  return JSON.parse(readFileSync(manifestPath, 'utf8'));
}

interface PlanTrack {
  id: string;
  title: string;
  caption: string;
  bpm: number;
  duration: number;
  trimTo: number;
  lufs: number;
  seed: number;
  take?: number;
}

function readPlan(): { tracks: PlanTrack[]; encode: Record<string, unknown>; engine: Record<string, unknown> } {
  return JSON.parse(readFileSync(planPath, 'utf8'));
}

interface FakeAudio {
  src: string;
  preload: string;
  loop: boolean;
  volume: number;
  onended: (() => void) | null;
  onerror: (() => void) | null;
  playCalls: number;
  pauseCalls: number;
  removed: boolean;
  playImpl: () => Promise<void>;
  play(): Promise<void>;
  pause(): void;
  removeAttribute(name: string): void;
  load(): void;
}

function createFakeAudioFactory() {
  const instances: FakeAudio[] = [];
  const state = { rejectName: '' as '' | 'NotAllowedError' | 'Other', failSync: false };
  const factory = (src: string): HTMLAudioElement => {
    if (state.failSync) throw new Error('audio ctor failed');
    const audio: FakeAudio = {
      src,
      preload: '',
      loop: false,
      volume: 1,
      onended: null,
      onerror: null,
      playCalls: 0,
      pauseCalls: 0,
      removed: false,
      playImpl: () => Promise.resolve(),
      play() {
        audio.playCalls += 1;
        if (state.rejectName === 'NotAllowedError') {
          const err = new Error('blocked');
          err.name = 'NotAllowedError';
          return Promise.reject(err);
        }
        if (state.rejectName === 'Other') return Promise.reject(new Error('decode failed'));
        return audio.playImpl();
      },
      pause() {
        audio.pauseCalls += 1;
      },
      removeAttribute() {
        audio.removed = true;
      },
      load() {
        // no-op
      },
    };
    instances.push(audio);
    return audio as unknown as HTMLAudioElement;
  };
  return { factory, instances, state };
}

function manifestFetch(data: unknown, ok = true): typeof fetch {
  return (async () =>
    ({
      ok,
      status: ok ? 200 : 404,
      json: async () => data,
    }) as unknown as Response) as typeof fetch;
}

const flushMicrotasks = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

describe('v1.10.0: music assets contract', () => {
  it('ships six verified looping MP3 tracks within the size budget', () => {
    const manifest = readManifest();
    expect(manifest.schema).toBe(1);
    expect(manifest.baseUrl).toBe('./audio/music/');
    expect(manifest.backend).toContain('ace-step');
    expect(Object.keys(manifest.tracks)).toEqual([...MUSIC_TRACK_IDS]);
    let totalBytes = 0;
    let totalDur = 0;
    for (const id of MUSIC_TRACK_IDS) {
      const entry = manifest.tracks[id]!;
      expect(entry, `track ${id}`).toBeTruthy();
      expect(entry.file).toBe(`${id}.mp3`);
      expect(entry.title.length).toBeGreaterThan(0);
      const file = path.join(musicDir, entry.file);
      expect(existsSync(file), `missing ${entry.file}`).toBe(true);
      const size = statSync(file).size;
      expect(size).toBe(entry.bytes);
      expect(size).toBeGreaterThan(250_000);
      expect(entry.dur).toBeGreaterThanOrEqual(50);
      // Real MP3 frame sync or ID3 tag at the head of the file.
      const head = readFileSync(file).subarray(0, 3);
      const isId3 = head.toString('latin1') === 'ID3';
      const isFrameSync = head[0] === 0xff && (head[1]! & 0xe0) === 0xe0;
      expect(isId3 || isFrameSync, `${entry.file} head`).toBe(true);
      totalBytes += size;
      totalDur += entry.dur;
    }
    // Volume budget: BGM stays a few MB, not tens of MB.
    expect(totalBytes).toBeLessThan(3_200_000);
    expect(totalDur).toBeGreaterThanOrEqual(320);
  });

  it('build report matches the manifest, the plan and the files on disk', () => {
    const manifest = readManifest();
    const plan = readPlan();
    const report = JSON.parse(readFileSync(reportPath, 'utf8')) as {
      trackCount: number;
      totalBytes: number;
      totalDurationSec: number;
      encode: { bitrate: string; sampleRate: number; channels: number };
      model: { config: string; llm: boolean; license: string };
      tracks: Array<{ id: string; file: string; bytes: number; dur: number; caption: string; seed: number; sha256: string }>;
      lastRun: { failures: unknown[] };
    };
    expect(plan.tracks.map((t) => t.id)).toEqual([...MUSIC_TRACK_IDS]);
    expect(report.trackCount).toBe(plan.tracks.length);
    expect(report.tracks.map((t) => t.id)).toEqual([...MUSIC_TRACK_IDS]);
    expect(report.lastRun.failures).toEqual([]);
    expect(report.model.config).toBe('acestep-v15-turbo');
    expect(report.model.llm).toBe(false);
    expect(report.model.license).toBe('MIT');
    expect(report.encode.bitrate).toBe('64k');
    let bytes = 0;
    let dur = 0;
    for (const t of report.tracks) {
      const entry = manifest.tracks[t.id]!;
      expect(entry.bytes).toBe(t.bytes);
      expect(entry.dur).toBe(t.dur);
      expect(t.sha256).toMatch(/^[0-9a-f]{64}$/);
      const planTrack = plan.tracks.find((p) => p.id === t.id)!;
      expect(t.caption).toBe(planTrack.caption);
      expect(t.seed).toBe(planTrack.seed);
      const file = path.join(musicDir, t.file);
      expect(statSync(file).size).toBe(t.bytes);
      bytes += t.bytes;
      dur += t.dur;
    }
    expect(report.totalBytes).toBe(bytes);
    expect(report.totalDurationSec).toBeCloseTo(dur, 1);
  });
});

describe('v1.10.0: MusicDirector playback state machine', () => {
  const manifest = readManifest();

  it('waits for the manifest, then starts the requested track with loop and fade-in', async () => {
    const { factory, instances } = createFakeAudioFactory();
    const d = new MusicDirector({
      audioFactory: factory,
      fetchImpl: manifestFetch(manifest),
      getGain: () => 0.4,
      fadeInSeconds: 2,
      fadeOutSeconds: 1,
    });
    d.setTrack('xinglan');
    expect(d.active).toBeNull();
    expect(d.requested).toBe('xinglan');
    await d.loadManifest();
    expect(d.manifestState).toBe('ready');
    expect(d.trackCount).toBe(MUSIC_TRACK_IDS.length);
    expect(instances.length).toBe(1);
    const audio = instances[0]!;
    expect(audio.src).toBe('./audio/music/xinglan.mp3');
    expect(audio.loop).toBe(true);
    expect(audio.playCalls).toBe(1);
    expect(d.active).toBe('xinglan');
    expect(d.phase).toBe('in');
    expect(d.level).toBe(0);
    await flushMicrotasks();
    expect(d.state).toBe('playing');
    d.update(1);
    expect(d.level).toBeCloseTo(0.5, 5);
    expect(audio.volume).toBeCloseTo(0.2, 5);
    d.update(1.5);
    expect(d.level).toBe(1);
    expect(d.phase).toBe('hold');
    expect(audio.volume).toBeCloseTo(0.4, 5);
  });

  it('ignores repeated setTrack calls for the same target', async () => {
    const { factory, instances } = createFakeAudioFactory();
    const d = new MusicDirector({ audioFactory: factory, fetchImpl: manifestFetch(manifest) });
    await d.loadManifest();
    d.setTrack('title');
    for (let i = 0; i < 30; i += 1) d.setTrack('title');
    expect(instances.length).toBe(1);
    expect(d.getDebugState().switches).toBe(1);
  });

  it('crossfades out the old track before starting the new one', async () => {
    const { factory, instances } = createFakeAudioFactory();
    const d = new MusicDirector({
      audioFactory: factory,
      fetchImpl: manifestFetch(manifest),
      getGain: () => 0.5,
      fadeInSeconds: 1,
      fadeOutSeconds: 1,
    });
    await d.loadManifest();
    d.setTrack('xinglan');
    d.update(1);
    expect(d.phase).toBe('hold');
    const first = instances[0]!;
    expect(first.volume).toBeCloseTo(0.5, 5);

    d.setTrack('boss');
    expect(d.phase).toBe('out');
    d.update(0.5);
    expect(d.level).toBeCloseTo(0.5, 5);
    expect(first.volume).toBeCloseTo(0.25, 5);
    expect(instances.length).toBe(1); // still fading the old one, new not started yet
    expect(first.pauseCalls).toBe(0);

    d.update(0.6); // old reaches zero -> torn down, boss starts
    expect(first.pauseCalls).toBe(1);
    expect(first.removed).toBe(true);
    expect(instances.length).toBe(2);
    const second = instances[1]!;
    expect(second.src).toBe('./audio/music/boss.mp3');
    expect(second.loop).toBe(true);
    expect(d.active).toBe('boss');
    expect(d.phase).toBe('in');
    expect(d.level).toBe(0);
    d.update(1);
    expect(second.volume).toBeCloseTo(0.5, 5);
    expect(d.getDebugState().switches).toBe(2);
  });

  it('a request made mid-fade-out is honoured when the fade ends', async () => {
    const { factory, instances } = createFakeAudioFactory();
    const d = new MusicDirector({ audioFactory: factory, fetchImpl: manifestFetch(manifest), fadeOutSeconds: 1, fadeInSeconds: 1 });
    await d.loadManifest();
    d.setTrack('xinglan');
    d.update(1);
    d.setTrack('boss');
    d.update(0.4);
    d.setTrack('wetland');
    d.update(0.7); // finish fade out
    expect(instances.length).toBe(2);
    expect(instances[1]!.src).toBe('./audio/music/wetland.mp3');
    expect(d.requested).toBe('wetland');
    expect(d.active).toBe('wetland');
  });

  it('setTrack(null) fades out to silence and releases the element', async () => {
    const { factory, instances } = createFakeAudioFactory();
    const d = new MusicDirector({ audioFactory: factory, fetchImpl: manifestFetch(manifest), fadeOutSeconds: 1 });
    await d.loadManifest();
    d.setTrack('title');
    d.update(1);
    d.setTrack(null);
    expect(d.phase).toBe('out');
    d.update(1.2);
    expect(d.active).toBeNull();
    expect(d.phase).toBe('none');
    expect(d.state).toBe('idle');
    expect(instances[0]!.pauseCalls).toBe(1);
    expect(instances[0]!.removed).toBe(true);
  });

  it('applies gain changes, ducking and the mute shortcut', async () => {
    const { factory, instances } = createFakeAudioFactory();
    let gain = 0.5;
    const d = new MusicDirector({ audioFactory: factory, fetchImpl: manifestFetch(manifest), getGain: () => gain, fadeInSeconds: 1 });
    await d.loadManifest();
    d.setTrack('wetland');
    d.update(1);
    const audio = instances[0]!;
    expect(audio.volume).toBeCloseTo(0.5, 5);
    d.setDucked(true);
    expect(audio.volume).toBeCloseTo(0.5 * 0.45, 5);
    d.setDucked(false);
    expect(audio.volume).toBeCloseTo(0.5, 5);
    gain = 0.2;
    d.sync();
    expect(audio.volume).toBeCloseTo(0.2, 5);
    gain = 0; // master muted or sound disabled
    d.sync();
    expect(audio.volume).toBe(0);
    expect(d.phase).toBe('hold'); // playback keeps running silently
  });

  it('degrades to an error state for a missing track or a failing element, without throwing', async () => {
    const { factory, instances } = createFakeAudioFactory();
    const d = new MusicDirector({ audioFactory: factory, fetchImpl: manifestFetch({ schema: 1, tracks: { a: { file: 'a.mp3', title: 'A', dur: 10, bytes: 1 } } }) });
    await d.loadManifest();
    d.setTrack('nope');
    expect(d.state).toBe('error');
    expect(d.lastError).toContain('missing track');
    expect(d.active).toBeNull();
    expect(instances.length).toBe(0);

    d.setTrack('a');
    expect(d.active).toBe('a');
    instances[0]!.onerror?.();
    expect(d.state).toBe('error');
    expect(d.lastError).toContain('load failed');
    expect(d.active).toBeNull();
  });

  it('handles autoplay blocking: state=blocked, then retry() inside a user gesture starts playback', async () => {
    const { factory, instances, state } = createFakeAudioFactory();
    state.rejectName = 'NotAllowedError';
    const d = new MusicDirector({ audioFactory: factory, fetchImpl: manifestFetch(manifest) });
    await d.loadManifest();
    d.setTrack('title');
    await flushMicrotasks();
    expect(d.state).toBe('blocked');
    expect(d.getDebugState().blocked).toBe(1);
    expect(d.active).toBe('title');
    state.rejectName = '';
    d.retry();
    await flushMicrotasks();
    expect(d.state).toBe('playing');
    expect(instances[0]!.playCalls).toBe(2);
  });

  it('handles a failed manifest or constructor without throwing', async () => {
    const { factory, state } = createFakeAudioFactory();
    const bad = new MusicDirector({ audioFactory: factory, fetchImpl: manifestFetch({}, false) });
    await bad.loadManifest();
    expect(bad.manifestState).toBe('failed');
    bad.setTrack('title');
    expect(bad.active).toBeNull();
    expect(bad.state).toBe('idle');

    const broken = new MusicDirector({ audioFactory: factory, fetchImpl: manifestFetch(manifest) });
    await broken.loadManifest();
    state.failSync = true;
    broken.setTrack('title');
    expect(broken.state).toBe('error');
    expect(broken.active).toBeNull();
  });

  it('dispose() tears down the audio element and clears the request', async () => {
    const { factory, instances } = createFakeAudioFactory();
    const d = new MusicDirector({ audioFactory: factory, fetchImpl: manifestFetch(manifest) });
    await d.loadManifest();
    d.setTrack('ending');
    d.update(2);
    d.dispose();
    expect(instances[0]!.pauseCalls).toBe(1);
    expect(instances[0]!.removed).toBe(true);
    expect(d.requested).toBeNull();
    expect(d.active).toBeNull();
    expect(d.manifestState).toBe('unloaded');
  });
});
