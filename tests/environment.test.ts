import { REVISION } from 'three';
import { describe, expect, it } from 'vitest';
import {
  detectRuntimeCapabilities,
  hasWebGPUApi,
  supportsWebGL2,
} from '../src/core/environment';

describe('runtime capability helpers', () => {
  it('detects whether WebGL2 context creation succeeds', () => {
    expect(supportsWebGL2(() => ({ kind: 'webgl2' }))).toBe(true);
    expect(supportsWebGL2(() => null)).toBe(false);
    expect(
      supportsWebGL2(() => {
        throw new Error('context unavailable');
      }),
    ).toBe(false);
  });

  it('detects whether the WebGPU API is exposed without assuming adapter support', () => {
    expect(hasWebGPUApi({ gpu: {} })).toBe(true);
    expect(hasWebGPUApi({})).toBe(false);
    expect(hasWebGPUApi(undefined)).toBe(false);
  });

  it('returns safe defaults outside a browser', () => {
    const capabilities = detectRuntimeCapabilities();

    expect(capabilities.webgl2).toBe(false);
    expect(capabilities.webgpuApi).toBe(false);
    expect(capabilities.threeRevision).toBe(REVISION);
    expect(capabilities.threeRevision).toMatch(/^\d+$/);
  });
});