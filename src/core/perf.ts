export interface RenderStats {
  calls: number;
  triangles: number;
  points: number;
  geometries: number;
  textures: number;
}

export interface HeapSample {
  atSeconds: number;
  usedMb: number;
}

export interface PerfSummary {
  /** Samples are averaged over the recent window (up to 600 frames). */
  sampleCount: number;
  elapsedSeconds: number;
  fps: number;
  frameMsAvg: number;
  frameMsP50: number;
  frameMsP95: number;
  frameMsP99: number;
  frameMsMax: number;
  /** Frames slower than the 60 FPS budget (16.67 ms) and 30 FPS budget (33.33 ms). */
  framesOver16_67: number;
  framesOver33_33: number;
  framesOver16_67Ratio: number;
  framesOver33_33Ratio: number;
  cpuFrameMsAvg: number;
  cpuFrameMsP95: number;
  renderMsAvg: number;
  renderMsP95: number;
  drawCalls: number;
  triangles: number;
  points: number;
  geometries: number;
  textures: number;
  jsHeapMb: number | null;
  jsHeapLimitMb: number | null;
  heapSamples: number;
  heapTrendMb: { first: number; last: number; min: number; max: number; delta: number } | null;
  gpuFrameMs: number | null;
  gpuTimerSupported: boolean;
  gpuMemoryMb: null;
  sceneLoadMs: number | null;
  notes: {
    gpuMemory: string;
    gpuFrameTime: string;
    jsHeap: string;
  };
}

interface ChromePerformanceMemory {
  usedJSHeapSize: number;
  totalJSHeapSize: number;
  jsHeapSizeLimit: number;
}

interface ExtDisjointTimerQueryWebGL2 {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
  createQuery(): WebGLQuery;
  beginQuery(target: number, query: WebGLQuery): void;
  endQuery(target: number): void;
  getQuery(target: number, pname: number): WebGLQuery | null;
  getQueryParameter(query: WebGLQuery, pname: number): number;
  deleteQuery(query: WebGLQuery | null): void;
}

interface FrameSample {
  frameMs: number;
  cpuMs: number;
  renderMs: number;
}

const MAX_WINDOW = 600;
const MAX_HEAP_SAMPLES = 3600;

export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index] ?? 0;
}

function average(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let total = 0;
  for (const value of values) total += value;
  return total / values.length;
}

function getHeapMemory(): ChromePerformanceMemory | null {
  const memory = (performance as Performance & { memory?: ChromePerformanceMemory }).memory;
  if (!memory || typeof memory.usedJSHeapSize !== 'number') return null;
  return memory;
}

/**
 * Continuous performance monitor. It records frame intervals, main-thread JS
 * work, DOM render stats, JS heap trend, optional GPU timer queries (only when
 * EXT_disjoint_timer_query_webgl2 is actually exposed) and scene load time.
 * GPU memory cannot be read reliably from WebGL and is always reported as
 * `null` with an explicit note rather than guessed.
 */
export class PerformanceMonitor {
  private readonly gl: WebGL2RenderingContext | null;
  private readonly timerExt: ExtDisjointTimerQueryWebGL2 | null;
  private readonly samples: FrameSample[] = [];
  private readonly heapSamples: HeapSample[] = [];
  private lastFrameTime: number | null = null;
  private lastHeapSampleAt = -Infinity;
  private frameCount = 0;
  private elapsedSeconds = 0;
  private sceneLoadMs: number | null = null;
  private renderStats: RenderStats = { calls: 0, triangles: 0, points: 0, geometries: 0, textures: 0 };
  private gpuFrameMs: number | null = null;
  private gpuQuery: WebGLQuery | null = null;
  private gpuQueryStarted = false;

  constructor(gl: WebGL2RenderingContext | null = null) {
    this.gl = gl;
    let ext: ExtDisjointTimerQueryWebGL2 | null = null;
    if (gl) {
      try {
        const raw = gl.getExtension('EXT_disjoint_timer_query_webgl2') as ExtDisjointTimerQueryWebGL2 | null;
        if (raw && typeof raw.createQuery === 'function') ext = raw;
      } catch {
        ext = null;
      }
    }
    this.timerExt = ext;
  }

  beginFrame(nowMs: number): void {
    if (this.lastFrameTime !== null) {
      const dtMs = Math.max(0, nowMs - this.lastFrameTime);
      if (dtMs > 0) this.elapsedSeconds += dtMs / 1000;
    }
    this.lastFrameTime = nowMs;
  }

  endFrame(frameMs: number, cpuMs: number, renderMs: number, stats: RenderStats): void {
    this.frameCount += 1;
    this.renderStats = { ...stats };
    this.samples.push({ frameMs, cpuMs, renderMs });
    if (this.samples.length > MAX_WINDOW) this.samples.shift();
    this.pollGpuQuery();
    this.sampleHeap();
  }

  setSceneLoadMs(ms: number): void {
    this.sceneLoadMs = Math.max(0, ms);
  }

  /**
   * Clears the rolling measurement window so a benchmark phase can be isolated.
   * Scene load time is kept; heap history is cleared unless keepHeap is true.
   */
  resetSamples(options: { keepHeap?: boolean } = {}): void {
    this.samples.length = 0;
    this.frameCount = 0;
    this.elapsedSeconds = 0;
    this.lastFrameTime = null;
    this.gpuFrameMs = null;
    if (!options.keepHeap) {
      this.heapSamples.length = 0;
      this.lastHeapSampleAt = -Infinity;
    }
  }

  /** Optional hardware GPU timer query; no-op when the extension is absent. */
  beginGpuTimer(): void {
    const gl = this.gl;
    const ext = this.timerExt;
    if (!gl || !ext) return;
    this.pollGpuQuery();
    if (this.gpuQuery) return;
    try {
      const query = gl.createQuery();
      if (!query) return;
      gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
      this.gpuQuery = query;
      this.gpuQueryStarted = true;
    } catch {
      this.gpuQuery = null;
      this.gpuQueryStarted = false;
    }
  }

  endGpuTimer(): void {
    const gl = this.gl;
    const ext = this.timerExt;
    if (!gl || !ext || !this.gpuQuery || !this.gpuQueryStarted) return;
    try {
      gl.endQuery(ext.TIME_ELAPSED_EXT);
    } catch {
      // Query failure is non-fatal; GPU frame time stays unavailable.
    }
    this.gpuQueryStarted = false;
  }

  private pollGpuQuery(): void {
    const gl = this.gl;
    const ext = this.timerExt;
    if (!gl || !ext || !this.gpuQuery || this.gpuQueryStarted) return;
    try {
      const available = gl.getQueryParameter(this.gpuQuery, gl.QUERY_RESULT_AVAILABLE);
      if (!available) return;
      const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
      if (!disjoint) {
        const ns = Number(gl.getQueryParameter(this.gpuQuery, gl.QUERY_RESULT));
        if (Number.isFinite(ns) && ns >= 0) this.gpuFrameMs = ns / 1_000_000;
      }
      gl.deleteQuery(this.gpuQuery);
      this.gpuQuery = null;
    } catch {
      try {
        gl.deleteQuery(this.gpuQuery);
      } catch {
        // Ignore cleanup errors.
      }
      this.gpuQuery = null;
    }
  }

  private sampleHeap(): void {
    const memory = getHeapMemory();
    if (!memory) return;
    if (this.elapsedSeconds - this.lastHeapSampleAt < 1) return;
    this.lastHeapSampleAt = this.elapsedSeconds;
    this.heapSamples.push({
      atSeconds: Number(this.elapsedSeconds.toFixed(2)),
      usedMb: Number((memory.usedJSHeapSize / (1024 * 1024)).toFixed(2)),
    });
    if (this.heapSamples.length > MAX_HEAP_SAMPLES) this.heapSamples.shift();
  }

  getSummary(): PerfSummary {
    const memory = getHeapMemory();
    const heapMb = memory ? memory.usedJSHeapSize / (1024 * 1024) : null;
    const heapLimitMb = memory ? memory.jsHeapSizeLimit / (1024 * 1024) : null;
    const frameValues = this.samples.map((sample) => sample.frameMs);
    const cpuValues = this.samples.map((sample) => sample.cpuMs);
    const renderValues = this.samples.map((sample) => sample.renderMs);
    const heapValues = this.heapSamples.map((sample) => sample.usedMb);
    const heapTrend =
      heapValues.length > 0
        ? {
            first: heapValues[0]!,
            last: heapValues[heapValues.length - 1]!,
            min: Math.min(...heapValues),
            max: Math.max(...heapValues),
            delta: heapValues[heapValues.length - 1]! - heapValues[0]!,
          }
        : null;

    const frameCount = frameValues.length;
    const framesOver16_67 = frameValues.filter((value) => value > 16.67).length;
    const framesOver33_33 = frameValues.filter((value) => value > 33.33).length;
    const ratio = (count: number): number => (frameCount > 0 ? Number((count / frameCount).toFixed(4)) : 0);
    return {
      sampleCount: this.frameCount,
      elapsedSeconds: Number(this.elapsedSeconds.toFixed(2)),
      fps: this.elapsedSeconds > 0 ? Number((this.frameCount / this.elapsedSeconds).toFixed(1)) : 0,
      frameMsAvg: Number(average(frameValues).toFixed(2)),
      frameMsP50: Number(percentile(frameValues, 50).toFixed(2)),
      frameMsP95: Number(percentile(frameValues, 95).toFixed(2)),
      frameMsP99: Number(percentile(frameValues, 99).toFixed(2)),
      frameMsMax: frameCount > 0 ? Number(Math.max(...frameValues).toFixed(2)) : 0,
      framesOver16_67,
      framesOver33_33,
      framesOver16_67Ratio: ratio(framesOver16_67),
      framesOver33_33Ratio: ratio(framesOver33_33),
      cpuFrameMsAvg: Number(average(cpuValues).toFixed(2)),
      cpuFrameMsP95: Number(percentile(cpuValues, 95).toFixed(2)),
      renderMsAvg: Number(average(renderValues).toFixed(2)),
      renderMsP95: Number(percentile(renderValues, 95).toFixed(2)),
      drawCalls: this.renderStats.calls,
      triangles: this.renderStats.triangles,
      points: this.renderStats.points,
      geometries: this.renderStats.geometries,
      textures: this.renderStats.textures,
      jsHeapMb: heapMb === null ? null : Number(heapMb.toFixed(2)),
      jsHeapLimitMb: heapLimitMb === null ? null : Number(heapLimitMb.toFixed(1)),
      heapSamples: this.heapSamples.length,
      heapTrendMb: heapTrend
        ? {
            first: heapTrend.first,
            last: heapTrend.last,
            min: heapTrend.min,
            max: heapTrend.max,
            delta: Number(heapTrend.delta.toFixed(2)),
          }
        : null,
      gpuFrameMs: this.gpuFrameMs === null ? null : Number(this.gpuFrameMs.toFixed(2)),
      gpuTimerSupported: this.timerExt !== null,
      gpuMemoryMb: null,
      sceneLoadMs: this.sceneLoadMs,
      notes: {
        gpuMemory: 'WebGL 不提供可靠的显存占用查询，因此为 null，不以估算值代替。',
        gpuFrameTime: this.timerExt
          ? '使用 EXT_disjoint_timer_query_webgl2 硬件计时查询。'
          : '当前浏览器/驱动未暴露 EXT_disjoint_timer_query_webgl2，GPU 帧时间标记为 null。',
        jsHeap: memory
          ? '来自 performance.memory.usedJSHeapSize（Chromium 非标准接口）。'
          : '当前浏览器未暴露 performance.memory，JS Heap 标记为 null。',
      },
    };
  }

  getHeapSamples(): readonly HeapSample[] {
    return this.heapSamples;
  }
}