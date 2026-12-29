/**
 * Phase 05-B: rigged GLB traveler skin adapter.
 *
 * Wraps the original `traveler-rigged.glb` in the `CharacterSkin` contract so
 * the procedural CharacterSystem can swap its visual without touching player
 * physics, combat timing, stats or saves. Clip playback is driven by the same
 * state/action/view inputs as the procedural rig, with gameplay-progress
 * synced one-shot actions (attack/hurt/dodge/gather/craft/rest/dead).
 */
import type * as THREE from 'three';
import { LoopOnce, LoopRepeat } from 'three';
import type {
  CharacterActionState,
  CharacterMotionState,
  CharacterSkin,
  CharacterViewState,
} from './character';
import type { RiggedAsset } from './assetPipeline';
import { loadRiggedGltf } from './assetPipeline';

export const TRAVELER_ASSET_URL = `${import.meta.env.BASE_URL}assets/models/traveler-rigged.glb`;

const CLIP_KEYS = [
  'idle', 'walk', 'run', 'jump', 'dodge',
  'attack1', 'attack2', 'attack3', 'heavy',
  'hurt', 'dead', 'gather', 'craft', 'rest',
] as const;

export interface TravelerSkinHandle extends CharacterSkin {
  readonly clipNames: string[];
  readonly missingClips: string[];
  readonly triangles: number;
  readonly meshes: number;
  readonly activeClip: string;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export async function loadTravelerAsset(url = TRAVELER_ASSET_URL): Promise<TravelerSkinHandle> {
  const asset = await loadRiggedGltf(url, { castShadow: true });
  try {
    return createTravelerAssetSkin(asset);
  } catch (error) {
    asset.dispose();
    throw error;
  }
}

export function createTravelerAssetSkin(asset: RiggedAsset): TravelerSkinHandle {
  const root = asset.scene;
  root.name = 'traveler-glb-skin';
  // Authored +Z forward; the procedural rig and gameplay yaw treat -Z as
  // forward, so mount the GLB rotated 180° to match the procedural traveler.
  root.rotation.y = Math.PI;
  const mixer = asset.mixer;
  let meshes = 0;
  let triangles = 0;
  const materials = new Set<THREE.Material>();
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
    const mat = mesh.material;
    if (Array.isArray(mat)) mat.forEach((m) => materials.add(m));
    else if (mat) materials.add(mat);
  });

  const clips = new Map<string, THREE.AnimationClip>();
  for (const clip of asset.animations) {
    clips.set(clip.name.toLowerCase(), clip);
  }
  const clipNames = asset.animations.map((clip) => clip.name);
  const missingClips = CLIP_KEYS.filter((key) => !clips.has(key));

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
  let currentSynced = false;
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
      next.setLoop(LoopOnce, 1);
      next.paused = true;
      next.time = clamp01(options.progress) * duration;
    } else {
      next.setLoop(LoopRepeat, Infinity);
      next.paused = false;
    }
    next.play();
    if (current && current !== next) {
      next.crossFadeFrom(current, fade, true);
    }
    current = next;
    currentKey = key;
    currentSynced = options.synced;
    activeClip = clipKey;
  };

  const playSynced = (kind: string, clipKey: string, fade: number, progress: number): void => {
    switchTo(`${kind}:${clipKey}`, clipKey, fade, { synced: true, progress, timeScale: 1 });
  };
  const playLoop = (clipKey: string, fade: number, timeScale = 1): void => {
    switchTo(`loop:${clipKey}`, clipKey, fade, { synced: false, progress: 0, timeScale });
  };

  const reduceMotion = (): void => {
    // Keep the current one-shot pose frozen (used when the player dies and the
    // dead clip has reached its final frame).
    if (current && currentSynced) current.time = current.getClip().duration;
  };

  return {
    root,
    clipNames,
    missingClips,
    triangles,
    meshes,
    get activeClip() {
      return activeClip;
    },
    update(
      _time: number,
      dt: number,
      state: CharacterMotionState,
      action?: CharacterActionState | null,
      view?: CharacterViewState,
    ) {
      void view;
      const step = Math.max(0, Math.min(dt, 0.1));
      if (action) {
        const progress = clamp01(action.progress);
        if (action.kind === 'attack') {
          const index = ((Math.max(0, Math.floor(action.comboIndex)) % 3) + 1);
          playSynced('attack', `attack${index}`, 0.08, progress);
        } else if (action.kind === 'heavy') {
          playSynced('heavy', 'heavy', 0.1, progress);
        } else if (action.kind === 'dodge') {
          playSynced('dodge', 'dodge', 0.07, progress);
        } else if (action.kind === 'hurt') {
          playSynced('hurt', 'hurt', 0.05, progress);
        } else if (action.kind === 'dead') {
          playSynced('dead', 'dead', 0.12, progress);
        } else if (action.kind === 'gather') {
          playSynced('gather', 'gather', 0.12, progress);
        } else if (action.kind === 'craft') {
          playSynced('craft', 'craft', 0.12, progress);
        } else if (action.kind === 'rest') {
          playSynced('rest', 'rest', 0.15, progress);
        }
        if (action.kind === 'dead' && progress >= 0.999) reduceMotion();
      } else if (!state.grounded || Math.abs(state.verticalVelocity) > 0.8) {
        playLoop('jump', 0.1, 1.15);
      } else if (state.moving && state.speed > 0.2) {
        if (state.sprinting || state.speed > 5.2) {
          playLoop('run', 0.18, Math.max(0.75, Math.min(1.35, state.speed / 6.4)));
        } else {
          playLoop('walk', 0.2, Math.max(0.65, Math.min(1.5, state.speed / 3.4)));
        }
      } else {
        playLoop('idle', 0.25, 1);
      }
      mixer.update(step);
    },
    dispose() {
      mixer.stopAllAction();
      for (const mat of materials) mat.dispose();
      asset.dispose();
    },
  };
}