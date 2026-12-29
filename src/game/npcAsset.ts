/**
 * Phase 06-B: rigged GLB skin adapter for the Watchkeeper NPC 岑岚.
 *
 * The GLB (authored +Z forward, matching the NPC yaw convention) is mounted
 * under the existing NPC root so LOD, shadow tiering, collider, schedules,
 * dialogue, quests and saves all stay untouched. Clip playback is driven by
 * live NPC state:
 *   talking -> Talk, moving -> Walk (speed-scaled), resting -> Rest,
 *   in-place facing change -> Turn (one-shot synced), otherwise -> Idle.
 * Missing clips or a broken asset never hide the NPC: actions are optional and
 * callers keep the procedural model as fallback.
 */
import * as THREE from 'three';
import type { NpcActivity } from './npcData';
import { loadRiggedGltf, type RiggedAsset } from './assetPipeline';

export const KEEPER_ASSET_URL = `${import.meta.env.BASE_URL}assets/models/npc-keeper.glb`;
export const ARTISAN_ASSET_URL = `${import.meta.env.BASE_URL}assets/models/npc-artisan.glb`;

export type NpcAssetId = 'keeper' | 'artisan';
export const NPC_ASSET_URLS: Partial<Record<NpcAssetId, string>> = {
  keeper: KEEPER_ASSET_URL,
  artisan: ARTISAN_ASSET_URL,
};

export const KEEPER_REQUIRED_CLIPS = ['idle', 'walk', 'talk', 'turn'] as const;
export const KEEPER_OPTIONAL_CLIPS = ['rest'] as const;
export const ARTISAN_REQUIRED_CLIPS = ['idle', 'walk', 'talk', 'turn'] as const;
export const ARTISAN_OPTIONAL_CLIPS = ['rest', 'work'] as const;

export interface NpcSkinUpdate {
  dt: number;
  time: number;
  moving: boolean;
  talking: boolean;
  activity: NpcActivity;
  /** Accumulated in-place turning time in seconds, clamped to [0, 0.85]. */
  turnTimer: number;
  /** World speed normalized around the keeper base speed (1.45 m/s). */
  speedNorm: number;
  nightFactor: number;
}

export interface NpcSkin {
  root: THREE.Object3D;
  update(info: NpcSkinUpdate): void;
  dispose(): void;
}

export interface KeeperSkinHandle extends NpcSkin {
  readonly clipNames: string[];
  readonly missingClips: string[];
  readonly triangles: number;
  readonly meshes: number;
  readonly activeClip: string;
  readonly materials: string[];
}

export async function loadKeeperAsset(url = KEEPER_ASSET_URL): Promise<KeeperSkinHandle> {
  const asset = await loadRiggedGltf(url, { castShadow: true });
  try {
    return createKeeperAssetSkin(asset);
  } catch (error) {
    asset.dispose();
    throw error;
  }
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export function createKeeperAssetSkin(asset: RiggedAsset): KeeperSkinHandle {
  const root = asset.scene;
  root.name = 'npc-keeper-glb';
  // Authored +Z forward; NPC root yaw = atan2(dx, dz) already expects +Z.
  root.rotation.y = 0;
  const mixer = asset.mixer;
  let meshes = 0;
  let triangles = 0;
  const materials = new Set<THREE.Material>();
  const materialNames: string[] = [];
  const glowMaterials: THREE.MeshStandardMaterial[] = [];
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshes += 1;
    const geo = mesh.geometry;
    const count = geo.index ? geo.index.count : geo.attributes.position?.count ?? 0;
    triangles += Math.floor(count / 3);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) mesh.frustumCulled = false;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of list) {
      if (mat) materials.add(mat);
    }
  });
  if (meshes === 0 || triangles === 0) throw new Error('npc-keeper.glb contains no mesh geometry');
  for (const mat of materials) {
    const std = mat as THREE.MeshStandardMaterial;
    materialNames.push(std.name || 'unnamed');
    if (std.name === 'Glow') glowMaterials.push(std);
  }
  // Base emission for the star charm/staff; nightFactor boosts it in update().
  const glowBase = new Map<THREE.MeshStandardMaterial, number>();
  for (const mat of glowMaterials) glowBase.set(mat, mat.emissiveIntensity ?? 1.8);

  const clips = new Map<string, THREE.AnimationClip>();
  for (const clip of asset.animations) clips.set(clip.name.toLowerCase(), clip);
  const clipNames = asset.animations.map((clip) => clip.name);
  const missingClips = [...KEEPER_REQUIRED_CLIPS, ...KEEPER_OPTIONAL_CLIPS].filter((key) => !clips.has(key));

  const actions = new Map<string, THREE.AnimationAction>();
  const resolveAction = (clipKey: string): THREE.AnimationAction | null => {
    const cached = actions.get(clipKey);
    if (cached) return cached;
    const clip = clips.get(clipKey);
    if (!clip) return null;
    const action = mixer.clipAction(clip);
    actions.set(clipKey, action);
    return action;
  };

  let current: THREE.AnimationAction | null = null;
  let currentKey = '';
  let activeClip = 'none';

  const switchTo = (
    key: string,
    clipKey: string,
    fade: number,
    options: { synced: boolean; progress: number; timeScale: number },
  ): void => {
    const next = resolveAction(clipKey);
    if (!next) return;
    const duration = Math.max(0.001, next.getClip().duration);
    if (key === currentKey && current === next) {
      if (options.synced) {
        next.time = clamp01(options.progress) * duration;
      } else {
        next.setEffectiveTimeScale(options.timeScale);
      }
      return;
    }
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.setEffectiveTimeScale(options.timeScale);
    next.clampWhenFinished = options.synced;
    if (options.synced) {
      next.setLoop(THREE.LoopOnce, 1);
      next.paused = true;
      next.time = clamp01(options.progress) * duration;
    } else {
      next.setLoop(THREE.LoopRepeat, Infinity);
      next.paused = false;
    }
    next.play();
    if (current && current !== next) next.crossFadeFrom(current, fade, true);
    current = next;
    currentKey = key;
    activeClip = clipKey;
  };

  const playLoop = (clipKey: string, fade: number, timeScale = 1): void => {
    switchTo(`loop:${clipKey}`, clipKey, fade, { synced: false, progress: 0, timeScale });
  };
  const playSynced = (kind: string, clipKey: string, fade: number, progress: number): void => {
    switchTo(`${kind}:${clipKey}`, clipKey, fade, { synced: true, progress, timeScale: 1 });
  };

  return {
    root,
    clipNames,
    missingClips,
    triangles,
    meshes,
    materials: materialNames,
    get activeClip() {
      return activeClip;
    },
    update(info: NpcSkinUpdate) {
      const dt = Math.max(0, Math.min(info.dt, 0.1));
      if (info.talking && clips.has('talk')) {
        playLoop('talk', 0.18, 1);
      } else if (info.moving && clips.has('walk')) {
        playLoop('walk', 0.2, Math.max(0.72, Math.min(1.35, 0.86 + info.speedNorm * 0.22)));
      } else if (info.activity === 'rest' && clips.has('rest')) {
        playLoop('rest', 0.28, 1);
      } else if (info.turnTimer > 0.02 && clips.has('turn')) {
        playSynced('turn', 'turn', 0.12, clamp01(info.turnTimer / 0.85));
      } else if (clips.has('idle')) {
        playLoop('idle', 0.25, 1);
      } else if (clips.size > 0) {
        // Degraded asset: at least keep whatever clip exists playing.
        const anyKey = clips.keys().next().value as string;
        playLoop(anyKey, 0.25, 1);
      }
      for (const mat of glowMaterials) {
        const base = glowBase.get(mat) ?? 1.8;
        mat.emissiveIntensity = base * (0.72 + clamp01(info.nightFactor) * 0.95);
      }
      mixer.update(dt);
    },
    dispose() {
      mixer.stopAllAction();
      for (const mat of materials) mat.dispose();
      asset.dispose();
    },
  };
}
export async function loadArtisanAsset(url = ARTISAN_ASSET_URL): Promise<KeeperSkinHandle> {
  const asset = await loadRiggedGltf(url, { castShadow: true });
  try {
    return createArtisanAssetSkin(asset);
  } catch (error) {
    asset.dispose();
    throw error;
  }
}

/** Phase 07-A: same pipeline as 岑岚, adding a dedicated Work clip for the daytime forge. */
export function createArtisanAssetSkin(asset: RiggedAsset): KeeperSkinHandle {
  const root = asset.scene;
  root.name = 'npc-artisan-glb';
  root.rotation.y = 0;
  const mixer = asset.mixer;
  let meshes = 0;
  let triangles = 0;
  const materials = new Set<THREE.Material>();
  const materialNames: string[] = [];
  const glowMaterials: THREE.MeshStandardMaterial[] = [];
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshes += 1;
    const geo = mesh.geometry;
    const count = geo.index ? geo.index.count : geo.attributes.position?.count ?? 0;
    triangles += Math.floor(count / 3);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) mesh.frustumCulled = false;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of list) if (mat) materials.add(mat);
  });
  if (meshes === 0 || triangles === 0) throw new Error('npc-artisan.glb contains no mesh geometry');
  for (const mat of materials) {
    const std = mat as THREE.MeshStandardMaterial;
    materialNames.push(std.name || 'unnamed');
    if (std.name === 'Glow') glowMaterials.push(std);
  }
  const glowBase = new Map<THREE.MeshStandardMaterial, number>();
  for (const mat of glowMaterials) glowBase.set(mat, mat.emissiveIntensity ?? 1.8);

  const clips = new Map<string, THREE.AnimationClip>();
  for (const clip of asset.animations) clips.set(clip.name.toLowerCase(), clip);
  const clipNames = asset.animations.map((clip) => clip.name);
  const missingClips = [...ARTISAN_REQUIRED_CLIPS, ...ARTISAN_OPTIONAL_CLIPS].filter((key) => !clips.has(key));

  const actions = new Map<string, THREE.AnimationAction>();
  const resolveAction = (clipKey: string): THREE.AnimationAction | null => {
    const cached = actions.get(clipKey);
    if (cached) return cached;
    const clip = clips.get(clipKey);
    if (!clip) return null;
    const action = mixer.clipAction(clip);
    actions.set(clipKey, action);
    return action;
  };

  let current: THREE.AnimationAction | null = null;
  let currentKey = '';
  let activeClip = 'none';
  const switchTo = (
    key: string, clipKey: string, fade: number,
    options: { synced: boolean; progress: number; timeScale: number },
  ): void => {
    const next = resolveAction(clipKey);
    if (!next) return;
    const duration = Math.max(0.001, next.getClip().duration);
    if (key === currentKey && current === next) {
      if (options.synced) next.time = clamp01(options.progress) * duration;
      else next.setEffectiveTimeScale(options.timeScale);
      return;
    }
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.setEffectiveTimeScale(options.timeScale);
    next.clampWhenFinished = options.synced;
    if (options.synced) {
      next.setLoop(THREE.LoopOnce, 1);
      next.paused = true;
      next.time = clamp01(options.progress) * duration;
    } else {
      next.setLoop(THREE.LoopRepeat, Infinity);
      next.paused = false;
    }
    next.play();
    if (current && current !== next) next.crossFadeFrom(current, fade, true);
    current = next;
    currentKey = key;
    activeClip = clipKey;
  };
  const playLoop = (clipKey: string, fade: number, timeScale = 1): void => {
    switchTo(`loop:${clipKey}`, clipKey, fade, { synced: false, progress: 0, timeScale });
  };
  const playSynced = (kind: string, clipKey: string, fade: number, progress: number): void => {
    switchTo(`${kind}:${clipKey}`, clipKey, fade, { synced: true, progress, timeScale: 1 });
  };

  return {
    root, clipNames, missingClips, triangles, meshes, materials: materialNames,
    get activeClip() { return activeClip; },
    update(info: NpcSkinUpdate) {
      const dt = Math.max(0, Math.min(info.dt, 0.1));
      if (info.talking && clips.has('talk')) playLoop('talk', 0.18, 1);
      else if (info.moving && clips.has('walk')) playLoop('walk', 0.2, Math.max(0.72, Math.min(1.35, 0.86 + info.speedNorm * 0.22)));
      else if (info.activity === 'rest' && clips.has('rest')) playLoop('rest', 0.28, 1);
      else if (info.activity === 'work' && clips.has('work')) playLoop('work', 0.28, 1);
      else if (info.turnTimer > 0.02 && clips.has('turn')) playSynced('turn', 'turn', 0.12, clamp01(info.turnTimer / 0.85));
      else if (clips.has('idle')) playLoop('idle', 0.25, 1);
      else if (clips.size > 0) playLoop(clips.keys().next().value as string, 0.25, 1);
      for (const mat of glowMaterials) {
        const base = glowBase.get(mat) ?? 1.8;
        mat.emissiveIntensity = base * (0.72 + clamp01(info.nightFactor) * 0.95);
      }
      mixer.update(dt);
    },
    dispose() {
      mixer.stopAllAction();
      for (const mat of materials) mat.dispose();
      asset.dispose();
    },
  };
}
