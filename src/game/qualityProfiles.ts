/**
 * Phase 07-D quality tiers. Values are explicit and testable; the shipped
 * runtime applies pixelRatioScale, cameraFar, shadows, bloom and fogScale.
 * vegetationScale / lodBias are recorded tier parameters reserved for future
 * instanced-vegetation culling (not silently claimed as applied).
 */
export type QualityProfileName = 'high' | 'standard' | 'low';

export interface QualityProfile {
  name: QualityProfileName;
  label: string;
  pixelRatioScale: number;
  maxPixelRatio: number;
  cameraFar: number;
  shadows: boolean;
  bloom: boolean;
  fogScale: number;
  vegetationScale: number;
  lodBias: number;
  notes: string;
}

export const QUALITY_PROFILES: Record<QualityProfileName, QualityProfile> = {
  high: {
    name: 'high',
    label: '高画质',
    pixelRatioScale: 1,
    maxPixelRatio: 1.75,
    cameraFar: 460,
    shadows: true,
    bloom: true,
    fogScale: 1,
    vegetationScale: 1,
    lodBias: 1,
    notes: '默认：完整阴影/泛光/远景；保持既有核心视觉辨识度。',
  },
  standard: {
    name: 'standard',
    label: '标准画质',
    pixelRatioScale: 0.85,
    maxPixelRatio: 1.5,
    cameraFar: 400,
    shadows: true,
    bloom: true,
    fogScale: 1.05,
    vegetationScale: 0.85,
    lodBias: 1.15,
    notes: '略降渲染分辨率与远景，保留阴影/泛光；核心地标与角色轮廓不变。',
  },
  low: {
    name: 'low',
    label: '低画质（软件限制模拟档）',
    pixelRatioScale: 0.7,
    maxPixelRatio: 1.0,
    cameraFar: 320,
    shadows: false,
    bloom: false,
    fogScale: 1.12,
    vegetationScale: 0.65,
    lodBias: 1.35,
    notes: '关闭实时阴影/泛光并降低内部分辨率与远景；白天/夜晚色温与地标/敌人/NPC 轮廓保持可辨。非真实低端硬件验证。',
  },
};

export function getQualityProfile(name: QualityProfileName): QualityProfile {
  return QUALITY_PROFILES[name];
}