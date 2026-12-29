import { describe, expect, it } from 'vitest';
import { computeOcclusionShoulder } from '../src/game/camera';
import { getQualityProfile, QUALITY_PROFILES } from '../src/game/qualityProfiles';

describe('Phase 07-D KI-40 over-shoulder occlusion helper', () => {
  it('widens shoulder offset smoothly when a target is close to the forward axis', () => {
    const aligned = computeOcclusionShoulder(0, 0, 0, -1, 0, -3);
    expect(aligned).toBeGreaterThan(0.56);
    expect(aligned).toBeLessThanOrEqual(0.9);
    const near = computeOcclusionShoulder(0, 0, 0, -1, 0, -1.2);
    const mid = computeOcclusionShoulder(0, 0, 0, -1, 0, -6);
    expect(near).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(0.56);
  });

  it('keeps base offset for far, off-axis, behind, or invalid targets', () => {
    expect(computeOcclusionShoulder(0, 0, 0, -1, 0, -20)).toBe(0.56);
    expect(computeOcclusionShoulder(0, 0, 0, -1, 5, -1)).toBe(0.56);
    expect(computeOcclusionShoulder(0, 0, 0, -1, 0, 4)).toBe(0.56);
    expect(computeOcclusionShoulder(0, 0, 0, -1, 0, 0)).toBe(0.56);
    expect(computeOcclusionShoulder(0, 0, 0, -1, 0, -3, 0.56)).toBeLessThanOrEqual(0.9);
  });
});

describe('Phase 07-D quality profiles', () => {
  it('defines high / standard / low tiers with monotonic pixel ratio, far plane and effects', () => {
    const high = getQualityProfile('high');
    const standard = getQualityProfile('standard');
    const low = getQualityProfile('low');
    expect(Object.keys(QUALITY_PROFILES)).toEqual(['high', 'standard', 'low']);
    expect(high.pixelRatioScale).toBeGreaterThan(standard.pixelRatioScale);
    expect(standard.pixelRatioScale).toBeGreaterThan(low.pixelRatioScale);
    expect(high.cameraFar).toBeGreaterThan(standard.cameraFar);
    expect(standard.cameraFar).toBeGreaterThan(low.cameraFar);
    expect(high.shadows && standard.shadows && !low.shadows).toBe(true);
    expect(high.bloom && standard.bloom && !low.bloom).toBe(true);
    expect(low.fogScale).toBeGreaterThan(high.fogScale);
    expect(low.vegetationScale).toBeLessThan(high.vegetationScale);
    expect(low.lodBias).toBeGreaterThan(high.lodBias);
    expect(low.notes).toContain('非真实低端硬件验证');
  });
});