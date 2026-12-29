/**
 * Phase 05-A: segmented first-load profiling (KI-30).
 *
 * Records named boot stages relative to `performance.now()` (which is ms since
 * time origin = navigation start) plus Navigation/Resource Timing summaries.
 * No overhead beyond a handful of timestamps; exposed through QA for scripts
 * and the perf panel summary.
 */

export interface BootStageMark {
  name: string;
  /** ms since page navigation start. */
  atMs: number;
  /** ms elapsed since the previous mark (or navigation start). */
  deltaMs: number;
}

export interface BootResourceEntry {
  name: string;
  initiatorType: string;
  durationMs: number;
  transferSize: number;
  encodedBodySize: number;
}

export interface BootProfile {
  stages: BootStageMark[];
  navigation: {
    domInteractiveMs: number | null;
    domContentLoadedMs: number | null;
    loadEventEndMs: number | null;
    responseEndMs: number | null;
  };
  resources: BootResourceEntry[];
  firstFrameMs: number | null;
  titleShownMs: number | null;
  sceneLoadMs: number | null;
  /* Convenience deltas (ms) for reports. */
  uiInitMs: number | null;
  rendererInitMs: number | null;
  worldCreateMs: number | null;
  environmentMs: number | null;
  systemsInitMs: number | null;
  saveLoadMs: number | null;
  firstRenderMs: number | null;
}

export interface BootProfiler {
  mark(name: string): void;
  markTitleShown(): void;
  markFirstFrame(): void;
  finalize(): BootProfile;
  getProfile(): BootProfile;
}

function readNavigation(perf: Performance): BootProfile['navigation'] {
  const entries = perf.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const entry = entries[0];
  if (!entry) {
    return { domInteractiveMs: null, domContentLoadedMs: null, loadEventEndMs: null, responseEndMs: null };
  }
  const round = (value: number): number | null => (Number.isFinite(value) && value > 0 ? Math.round(value * 10) / 10 : null);
  return {
    domInteractiveMs: round(entry.domInteractive),
    domContentLoadedMs: round(entry.domContentLoadedEventEnd),
    loadEventEndMs: round(entry.loadEventEnd),
    responseEndMs: round(entry.responseEnd),
  };
}

function readResources(perf: Performance): BootResourceEntry[] {
  const entries = perf.getEntriesByType('resource') as PerformanceResourceTiming[];
  return entries
    .filter((entry) => entry.initiatorType === 'script' || entry.initiatorType === 'link' || /\.(js|css|glb|gltf)$/i.test(entry.name))
    .map((entry) => ({
      name: entry.name.split('/').pop() ?? entry.name,
      initiatorType: entry.initiatorType,
      durationMs: Math.round(entry.duration * 10) / 10,
      transferSize: entry.transferSize,
      encodedBodySize: entry.encodedBodySize,
    }));
}

export function createBootProfiler(): BootProfiler {
  const stages: BootStageMark[] = [];
  let previousAt = 0;
  let firstFrameMs: number | null = null;
  let titleShownMs: number | null = null;
  let lastProfile: BootProfile | null = null;

  const mark = (name: string): void => {
    const atMs = Math.round(performance.now() * 10) / 10;
    stages.push({ name, atMs, deltaMs: Math.round((atMs - previousAt) * 10) / 10 });
    previousAt = atMs;
  };

  const build = (): BootProfile => {
    const perf = performance;
    const atOf = (name: string): number | null => {
      const found = stages.find((stage) => stage.name === name);
      return found ? found.atMs : null;
    };
    const span = (from: string | null, to: string): number | null => {
      const end = atOf(to);
      const start = from === null ? 0 : atOf(from);
      if (end === null || start === null) return null;
      return Math.round((end - start) * 10) / 10;
    };
    return {
      stages: stages.map((stage) => ({ ...stage })),
      navigation: readNavigation(perf),
      resources: readResources(perf),
      firstFrameMs,
      titleShownMs,
      sceneLoadMs: firstFrameMs,
      uiInitMs: span('entry', 'ui-init'),
      rendererInitMs: span('ui-init', 'renderer-init'),
      worldCreateMs: span('renderer-init', 'world-create'),
      environmentMs: span('world-create', 'environment-pmrem'),
      systemsInitMs: span('environment-pmrem', 'systems-init'),
      saveLoadMs: span('systems-init', 'save-load'),
      firstRenderMs: firstFrameMs !== null && titleShownMs !== null ? Math.round((firstFrameMs - titleShownMs) * 10) / 10 : null,
    };
  };

  return {
    mark,
    markTitleShown() {
      titleShownMs = Math.round(performance.now() * 10) / 10;
      mark('title-shown');
    },
    markFirstFrame() {
      firstFrameMs = Math.round(performance.now() * 10) / 10;
      mark('first-frame');
    },
    finalize() {
      lastProfile = build();
      return lastProfile;
    },
    getProfile() {
      return lastProfile ?? build();
    },
  };
}