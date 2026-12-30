export type QualityProfileName = 'high' | 'standard' | 'low';

export interface QualityProfile {
  name: QualityProfileName;
  label: string;
  pixelRatioScale: number;
  maxPixelRatio: number;
  cameraFar: number;
  shadows: boolean;
  /** Shadow orthographic half-extent in metres (smaller = sharper/cheaper local shadows). */
  shadowExtent: number;
  bloom: boolean;
  fogScale: number;
  vegetationScale: number;
  lodBias: number;
  notes: string;
}

/**
 * Phase 08-B: high / standard / low now drive real render cost:
 * resolution, far plane, shadow pass + extent, bloom, fog, instanced
 * vegetation density and LOD/shadow-distance bias.
 */
export const QUALITY_PROFILES: Record<QualityProfileName, QualityProfile> = {
  high: {
    name: 'high',
    label: '高画质',
    pixelRatioScale: 1,
    maxPixelRatio: 1.75,
    cameraFar: 460,
    shadows: true,
    shadowExtent: 44,
    bloom: true,
    fogScale: 1,
    vegetationScale: 1,
    lodBias: 1,
    notes: '完整阴影/泛光/远景，100% 植被密度与 LOD 质量；默认档。',
  },
  standard: {
    name: 'standard',
    label: '标准画质',
    pixelRatioScale: 0.85,
    maxPixelRatio: 1.5,
    cameraFar: 400,
    shadows: true,
    shadowExtent: 38,
    bloom: true,
    fogScale: 1.05,
    vegetationScale: 0.85,
    lodBias: 1.15,
    notes: '略降渲染分辨率、阴影范围、远景与 15% 植被密度；保留阴影/泛光。',
  },
  low: {
    name: 'low',
    label: '低画质（软件限制模拟档）',
    pixelRatioScale: 0.7,
    maxPixelRatio: 1.0,
    cameraFar: 320,
    shadows: false,
    shadowExtent: 30,
    bloom: false,
    fogScale: 1.12,
    vegetationScale: 0.65,
    lodBias: 1.35,
    notes: '跳过阴影贴图更新、关闭泛光并降低内部分辨率/远景/35% 植被密度；保留核心地标轮廓。非真实低端硬件验证。',
  },
};

export function getQualityProfile(name: QualityProfileName): QualityProfile {
  return QUALITY_PROFILES[name];
}

export function isQualityProfileName(value: unknown): value is QualityProfileName {
  return value === 'high' || value === 'standard' || value === 'low';
}

/** Settings are persisted separately from save slots (no game-progress coupling). */
export const QUALITY_STORAGE_KEY = 'everworld.settings.quality.v1';

export function loadQualityPreference(): QualityProfileName {
  try {
    const raw = globalThis.localStorage?.getItem(QUALITY_STORAGE_KEY);
    return isQualityProfileName(raw) ? raw : 'high';
  } catch {
    return 'high';
  }
}

export function saveQualityPreference(name: QualityProfileName): void {
  try {
    globalThis.localStorage?.setItem(QUALITY_STORAGE_KEY, name);
  } catch {
    // Storage may be unavailable (private mode); the in-memory selection still applies.
  }
}