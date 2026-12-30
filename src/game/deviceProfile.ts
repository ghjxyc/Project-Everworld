import { isQualityProfileName, QUALITY_STORAGE_KEY, type QualityProfileName } from './qualityProfiles';

/**
 * Phase 11-B: device capability assessment and quality recommendation.
 *
 * The recommendation is advisory only: it is applied on first launch when the
 * player has no saved quality preference, and the player can always override
 * it from the title or pause screen (which persists an explicit preference).
 * Missing or unreliable fields (memory, GPU model, VRAM) are left as null and
 * fall back to the safe `standard` recommendation — nothing here invents
 * hardware capabilities, and WebGL has no API for VRAM so it is never guessed.
 */

export type DeviceTier = 'high' | 'standard' | 'low';
export type DeviceConfidence = 'low' | 'medium' | 'high';

export interface DeviceSignals {
  webgl2: boolean | null;
  /** Unmasked WebGL renderer string when the browser exposes it. */
  renderer: string | null;
  vendor?: string | null;
  dpr: number | null;
  viewportWidth: number | null;
  viewportHeight: number | null;
  /** navigator.deviceMemory (GiB, coarse bucketed value) or null when unavailable. */
  deviceMemoryGb: number | null;
  /** navigator.hardwareConcurrency (logical cores) or null when unavailable. */
  hardwareConcurrency: number | null;
  /** True for touch-first/coarse primary pointer devices. */
  pointerCoarse: boolean | null;
  reducedMotion?: boolean | null;
}

export interface DeviceProfile {
  tier: DeviceTier;
  recommended: QualityProfileName;
  confidence: DeviceConfidence;
  reasons: string[];
  signals: DeviceSignals;
  /** Explicitly nullable facts the browser/WebGL could not provide. */
  unavailable: {
    gpuModel: boolean;
    vram: true;
    deviceMemory: boolean;
  };
  /** Short human-facing recommendation line for title/pause UI. */
  recommendationText: string;
  generatedAt: number;
}

function clampNumber(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, value));
}

function cleanString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, 160);
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeDeviceSignals(input: Partial<DeviceSignals>): DeviceSignals {
  return {
    webgl2: typeof input.webgl2 === 'boolean' ? input.webgl2 : null,
    renderer: cleanString(input.renderer),
    vendor: cleanString(input.vendor),
    dpr: clampNumber(input.dpr, 0.1, 16),
    viewportWidth: clampNumber(input.viewportWidth, 1, 20000),
    viewportHeight: clampNumber(input.viewportHeight, 1, 20000),
    deviceMemoryGb: clampNumber(input.deviceMemoryGb, 0.1, 1024),
    hardwareConcurrency: clampNumber(input.hardwareConcurrency, 1, 1024),
    pointerCoarse: typeof input.pointerCoarse === 'boolean' ? input.pointerCoarse : null,
    reducedMotion: typeof input.reducedMotion === 'boolean' ? input.reducedMotion : null,
  };
}

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic|mesa offscreen/i;
const STRONG_DISCRETE_GPU = /\b(rtx|gtx|quadro|geforce|radeon rx|radeon pro|arc a|arc b)\b/i;
const APPLE_GPU = /apple m[1-9]\b|apple gpu/i;
const WEAK_GPU = /intel.*(hd|uhd|iris)|uhd graphics|hd graphics|radeon(tm)? graphics|mali|adreno|powervr|videocore/i;
const MOBILE_UA = /android|iphone|ipad|ipod|mobile/i;

function assess(signals: DeviceSignals): {
  tier: DeviceTier;
  confidence: DeviceConfidence;
  reasons: string[];
} {
  const reasons: string[] = [];

  if (signals.webgl2 === false) {
    reasons.push('WebGL2 不可用，无法承载完整 3D 场景');
    return { tier: 'low', confidence: 'high', reasons };
  }

  if (signals.webgl2 === null) reasons.push('未能确认 WebGL2 状态，采用安全默认');
  if (signals.renderer === null) reasons.push('浏览器未暴露 GPU 型号');

  const renderer = signals.renderer ?? '';
  const isSoftware = SOFTWARE_RENDERER.test(renderer);
  const isStrong = STRONG_DISCRETE_GPU.test(renderer) || APPLE_GPU.test(renderer);
  const isWeak = WEAK_GPU.test(renderer);
  const coarse = signals.pointerCoarse === true;
  const minViewport = Math.min(signals.viewportWidth ?? 9999, signals.viewportHeight ?? 9999);
  const smallViewport = minViewport <= 540;
  const lowMemory = signals.deviceMemoryGb !== null && signals.deviceMemoryGb <= 4;
  const lowCores = signals.hardwareConcurrency !== null && signals.hardwareConcurrency <= 4;

  // High: a recognised strong GPU (or Apple silicon), no software fallback, not
  // a coarse-pointer/small-screen device, and no strong low-end signals.
  if (
    signals.webgl2 === true &&
    isStrong &&
    !isSoftware &&
    !coarse &&
    !smallViewport &&
    !lowMemory &&
    !lowCores &&
    !isWeak
  ) {
    const memNote = signals.deviceMemoryGb !== null ? `内存 ${signals.deviceMemoryGb}GB` : '内存未暴露';
    const coreNote =
      signals.hardwareConcurrency !== null ? `${signals.hardwareConcurrency} 线程` : '核心数未暴露';
    reasons.push(`检测到高性能 GPU（${renderer.slice(0, 64)}）`, `${coreNote} · ${memNote}`);
    if (signals.dpr !== null && signals.dpr > 2.5) reasons.push('设备像素比较高，仍建议让玩家按需切换');
    return { tier: 'high', confidence: isSoftware ? 'low' : 'high', reasons };
  }

  // Low: software rendering, coarse pointer/small screen, or clearly constrained
  // memory/CPU. Unavailable fields never trigger low on their own.
  if (isSoftware) {
    reasons.push('检测到软件渲染（非硬件 GPU 加速）');
    return { tier: 'low', confidence: 'high', reasons };
  }
  if (coarse || smallViewport) {
    reasons.push(coarse ? '触屏/粗指针设备' : '视口较小（窄屏设备）');
    if (lowMemory) reasons.push(`设备内存约 ${signals.deviceMemoryGb}GB`);
    return { tier: 'low', confidence: 'medium', reasons };
  }
  if (lowMemory || (lowCores && signals.hardwareConcurrency !== null && signals.hardwareConcurrency <= 2)) {
    reasons.push(lowMemory ? `设备内存约 ${signals.deviceMemoryGb}GB` : `${signals.hardwareConcurrency} 线程`);
    return { tier: 'low', confidence: 'medium', reasons };
  }

  // Standard: integrated GPU, modest CPU, or unknown hardware (safe default).
  if (isWeak) {
    reasons.push('检测到集成/移动级 GPU，建议标准画质');
    return { tier: 'standard', confidence: 'medium', reasons };
  }
  if (lowCores) {
    reasons.push(`CPU 逻辑核心较少（${signals.hardwareConcurrency} 线程）`);
    return { tier: 'standard', confidence: 'medium', reasons };
  }
  if (isStrong) {
    // Strong GPU but a constraint above prevented high (e.g. low memory).
    reasons.push('GPU 尚可，但存在内存/线程限制');
    return { tier: 'standard', confidence: 'medium', reasons };
  }
  if (renderer) reasons.push(`GPU 未在已知型号库中（${renderer.slice(0, 48)}）`);
  reasons.push('采用安全默认：标准画质');
  return { tier: 'standard', confidence: signals.renderer ? 'medium' : 'low', reasons };
}

export function assessDeviceProfile(input: Partial<DeviceSignals>): DeviceProfile {
  const signals = normalizeDeviceSignals(input);
  const result = assess(signals);
  const recommended: QualityProfileName = result.tier === 'high' ? 'high' : result.tier === 'low' ? 'low' : 'standard';
  const text =
    result.tier === 'high'
      ? '设备建议：高画质（可随时在设置中切换）'
      : result.tier === 'low'
        ? '设备建议：低画质（保留核心画面与玩法信息）'
        : '设备建议：标准画质（兼顾画面与流畅度）';
  return {
    tier: result.tier,
    recommended,
    confidence: result.confidence,
    reasons: result.reasons,
    signals,
    unavailable: {
      gpuModel: signals.renderer === null,
      vram: true,
      deviceMemory: signals.deviceMemoryGb === null,
    },
    recommendationText: text,
    generatedAt: Date.now(),
  };
}

/** True when the player has an explicit, valid saved quality choice. */
export function hasSavedQualityPreference(): boolean {
  try {
    const raw = globalThis.localStorage?.getItem(QUALITY_STORAGE_KEY);
    return isQualityProfileName(raw);
  } catch {
    return false;
  }
}

export function readSavedQualityPreference(): QualityProfileName | null {
  try {
    const raw = globalThis.localStorage?.getItem(QUALITY_STORAGE_KEY);
    return isQualityProfileName(raw) ? raw : null;
  } catch {
    return null;
  }
}

function detectGpuStrings(gl: WebGL2RenderingContext | null): { renderer: string | null; vendor: string | null } {
  if (!gl) return { renderer: null, vendor: null };
  let renderer: string | null = null;
  let vendor: string | null = null;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      renderer = cleanString(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
      vendor = cleanString(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
    }
  } catch {
    // Extension blocked by privacy settings; fall through to generic strings.
  }
  if (!renderer) {
    try {
      renderer = cleanString(gl.getParameter(gl.RENDERER));
      if (!vendor) vendor = cleanString(gl.getParameter(gl.VENDOR));
    } catch {
      // Context lost or unavailable.
    }
  }
  return { renderer, vendor };
}

/**
 * Collects real browser signals when available. Every field is nullable; on
 * privacy-hardened browsers the renderer/memory will be null and the profile
 * falls back to `standard`.
 */
export function collectBrowserDeviceSignals(gl: WebGL2RenderingContext | null): DeviceSignals {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
  const win = typeof window !== 'undefined' ? window : null;
  const gpu = detectGpuStrings(gl);
  let pointerCoarse: boolean | null = null;
  let reducedMotion: boolean | null = null;
  try {
    if (win && typeof win.matchMedia === 'function') {
      pointerCoarse = win.matchMedia('(pointer: coarse)').matches;
      reducedMotion = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {
    pointerCoarse = null;
    reducedMotion = null;
  }
  const ua = nav?.userAgent ?? '';
  const uaMobile = MOBILE_UA.test(ua);
  return normalizeDeviceSignals({
    webgl2: gl !== null,
    renderer: gpu.renderer,
    vendor: gpu.vendor,
    dpr: win?.devicePixelRatio ?? null,
    viewportWidth: win?.innerWidth ?? null,
    viewportHeight: win?.innerHeight ?? null,
    deviceMemoryGb: typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : null,
    hardwareConcurrency:
      typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null,
    pointerCoarse: pointerCoarse === true || uaMobile ? true : pointerCoarse,
    reducedMotion,
  });
}

/**
 * Whether the recommendation should be auto-applied at boot: only when there
 * is no valid saved preference. Never overrides an explicit player choice.
 */
export function shouldApplyRecommendedQuality(): boolean {
  return !hasSavedQualityPreference();
}