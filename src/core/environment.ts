import { REVISION } from 'three';

export interface RuntimeCapabilities {
  webgl2: boolean;
  webgpuApi: boolean;
  threeRevision: string;
}

type ContextGetter = (contextId: string) => unknown;

export function supportsWebGL2(getContext: ContextGetter): boolean {
  try {
    return getContext('webgl2') != null;
  } catch {
    return false;
  }
}

export function hasWebGPUApi(nav: { gpu?: unknown } | undefined): boolean {
  return Boolean(nav?.gpu);
}

export function detectRuntimeCapabilities(): RuntimeCapabilities {
  if (typeof document === 'undefined') {
    return {
      webgl2: false,
      webgpuApi: false,
      threeRevision: REVISION,
    };
  }

  const canvas = document.createElement('canvas');
  const webgl2 = supportsWebGL2((contextId) => canvas.getContext(contextId));

  return {
    webgl2,
    webgpuApi: hasWebGPUApi(globalThis.navigator as Navigator & { gpu?: unknown }),
    threeRevision: REVISION,
  };
}