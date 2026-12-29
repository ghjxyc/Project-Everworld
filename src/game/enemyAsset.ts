/**
 * Phase 06-C: rigged GLB skin adapter for the 沉星渡湿地游荡者 (`mire-marauder`).
 *
 * One parsed GLB template is cloned per enemy with SkeletonUtils; each clone
 * gets its own AnimationMixer and cloned materials (hit flash / eye glow must
 * not flash every marauder at once), while geometry stays shared. The enemy AI
 * remains authoritative: synced clips (Attack/Hit/Stagger/Death/Alert) are
 * positioned by logic state time, so the visible cleaver impact lands exactly
 * when the logic strike fires. Missing clips fall back safely to procedural.
 */
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { loadRiggedGltf, type RiggedAsset } from './assetPipeline';

export type EnemyAssetState =
  | 'idle'
  | 'patrol'
  | 'alert'
  | 'chase'
  | 'windup'
  | 'recover'
  | 'stagger'
  | 'return'
  | 'dead';

export const MIRE_MARAUDER_ASSET_URL = `${import.meta.env.BASE_URL}assets/models/mire-marauder.glb`;

export const MIRE_REQUIRED_CLIPS = ['idle', 'walk', 'chase', 'attack', 'hit', 'stagger', 'death'] as const;
export const MIRE_OPTIONAL_CLIPS = ['alert'] as const;

export interface MireMarauderSource {
  readonly scene: THREE.Group;
  readonly animations: THREE.AnimationClip[];
  readonly clipNames: string[];
  readonly missingClips: string[];
  readonly triangles: number;
  readonly meshes: number;
  readonly materials: string[];
  dispose(): void;
}

export interface MireMarauderSkinUpdate {
  time: number;
  dt: number;
  moveBlend: number;
  state: EnemyAssetState;
  stateTime: number;
  windupTime: number;
  recoverTime: number;
  staggerDuration: number;
  charge: number;
  hitFlash: number;
  deadTimer: number;
  /** Distance to player; used to throttle far mixer updates. */
  distance?: number;
}

export interface MireMarauderSkin {
  readonly root: THREE.Group;
  readonly activeClip: string;
  update(info: MireMarauderSkinUpdate): void;
  dispose(): void;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export async function loadMireMarauderSource(url = MIRE_MARAUDER_ASSET_URL): Promise<MireMarauderSource> {
  const asset = await loadRiggedGltf(url, { castShadow: true });
  try {
    return createMireMarauderSource(asset);
  } catch (error) {
    asset.dispose();
    throw error;
  }
}

function createMireMarauderSource(asset: RiggedAsset): MireMarauderSource {
  const materials = new Set<THREE.Material>();
  const materialNames: string[] = [];
  asset.scene.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (mat && !materials.has(mat)) {
        materials.add(mat);
        materialNames.push(mat.name || 'unnamed');
      }
    }
  });
  if (asset.meshCount === 0 || asset.triangleCount === 0) {
    throw new Error('mire-marauder.glb contains no mesh geometry');
  }
  const clipNames = asset.animations.map((clip) => clip.name);
  const lower = new Set(clipNames.map((name) => name.toLowerCase()));
  const missingClips = [...MIRE_REQUIRED_CLIPS, ...MIRE_OPTIONAL_CLIPS].filter((key) => !lower.has(key));
  return {
    scene: asset.scene,
    animations: asset.animations,
    clipNames,
    missingClips,
    triangles: asset.triangleCount ?? 0,
    meshes: asset.meshCount ?? 0,
    materials: materialNames,
    dispose() {
      asset.dispose();
    },
  };
}

export type MireMarauderVariant = 'default' | 'elite' | 'alpha';

export function createMireMarauderSkin(source: MireMarauderSource, variant: MireMarauderVariant = 'default'): MireMarauderSkin {
  const root = cloneSkeleton(source.scene) as THREE.Group;
  root.name = variant === 'default' ? 'mire-marauder-glb' : `mire-marauder-glb-${variant}`;
  // Source is authored -Z forward; enemy root yaw already matches that.
  root.rotation.y = 0;
  if (variant === 'elite') root.scale.setScalar(1.14);
  else if (variant === 'alpha') root.scale.setScalar(1.24);
  const mixer = new THREE.AnimationMixer(root);
  const clips = new Map<string, THREE.AnimationClip>();
  for (const clip of source.animations) clips.set(clip.name.toLowerCase(), clip);

  // Clone materials per instance, geometry stays shared with the template.
  const byName = new Map<string, THREE.MeshStandardMaterial>();
  const allMaterials = new Set<THREE.Material>();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const cloneMat = (mat: THREE.Material): THREE.Material => {
      const copy = mat.clone();
      allMaterials.add(copy);
      if (mat.name) byName.set(mat.name, copy as THREE.MeshStandardMaterial);
      return copy;
    };
    if (Array.isArray(mesh.material)) mesh.material = mesh.material.map(cloneMat);
    else if (mesh.material) mesh.material = cloneMat(mesh.material);
    mesh.receiveShadow = false;
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) mesh.frustumCulled = false;
  });
  const armorMat = byName.get('Armor');
  const bladeMat = byName.get('Blade');
  const eyeMat = byName.get('Eye');
  if (armorMat) armorMat.emissive.set('#ffd9a0');
  // Phase 07-B visual variants reuse the exact same skeleton/clips/AI hitboxes:
  // elite camp guards get slate-violet crests, tower alpha gets rust-red horns.
  if (variant !== 'default') {
    const alpha = variant === 'alpha';
    const crestColor = alpha ? '#ff7a55' : '#c08cff';
    if (armorMat) {
      armorMat.color.set(alpha ? '#4a2f36' : '#2f3b4a');
      armorMat.emissive.set(alpha ? '#ff8a5c' : '#b78cff');
      armorMat.emissiveIntensity = 0.32;
    }
    if (bladeMat) {
      bladeMat.color.set(alpha ? '#e06a48' : '#9b7ad6');
      bladeMat.emissive.set(alpha ? '#ff6a3a' : '#a678ff');
    }
    if (eyeMat) {
      eyeMat.color.set('#ffe08a');
      eyeMat.emissive.set('#ffb347');
      eyeMat.emissiveIntensity = alpha ? 2.7 : 2.3;
    }
    const crestMat = new THREE.MeshStandardMaterial({
      color: crestColor,
      emissive: crestColor,
      emissiveIntensity: 0.85,
      roughness: 0.42,
      metalness: 0.25,
    });
    allMaterials.add(crestMat);
    const head = root.getObjectByName('Head');
    if (head) {
      const spikes: Array<[number, number, number, number, number]> = alpha
        ? [[-0.07, 0.1, 0, 0.045, 0.27], [0.07, 0.1, 0, 0.045, 0.27], [0, 0.12, 0.03, 0.05, 0.34]]
        : [[-0.055, 0.09, -0.01, 0.035, 0.19], [0.055, 0.09, -0.01, 0.035, 0.19], [0, 0.1, -0.035, 0.04, 0.24]];
      for (const [x, y, z, radius, height] of spikes) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 5), crestMat);
        spike.position.set(x, y, z);
        spike.rotation.x = -0.28;
        spike.castShadow = true;
        head.add(spike);
      }
    }
  }
  const bladeBase = bladeMat?.emissiveIntensity ?? 0.35;
  const eyeBase = eyeMat?.emissiveIntensity ?? 2.2;

  const actions = new Map<string, THREE.AnimationAction>();
  const resolve = (clipKey: string): THREE.AnimationAction | null => {
    const existing = actions.get(clipKey);
    if (existing) return existing;
    const clip = clips.get(clipKey);
    if (!clip) return null;
    const action = mixer.clipAction(clip);
    actions.set(clipKey, action);
    return action;
  };
  const fallbackKey = (): string | null => {
    for (const key of ['idle', 'walk', 'chase', 'stagger', 'death']) {
      if (clips.has(key)) return key;
    }
    return clips.size > 0 ? clips.keys().next().value as string : null;
  };

  let current: THREE.AnimationAction | null = null;
  let currentKey = '';
  let activeClip = 'none';
  let synced = false;
  let tick = 0;
  let pendingDt = 0;

  const enterLoop = (clipKey: string, fade: number, timeScale: number): void => {
    const next = resolve(clipKey);
    if (!next) return;
    if (current === next && currentKey === `loop:${clipKey}`) {
      synced = false;
      next.setEffectiveTimeScale(timeScale);
      return;
    }
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.setEffectiveTimeScale(timeScale);
    next.clampWhenFinished = false;
    next.setLoop(THREE.LoopRepeat, Infinity);
    next.paused = false;
    next.play();
    if (current && current !== next) next.crossFadeFrom(current, fade, true);
    current = next;
    currentKey = `loop:${clipKey}`;
    activeClip = clipKey;
    synced = false;
  };

  const enterSynced = (clipKey: string, fade: number, progress: number): void => {
    const next = resolve(clipKey);
    if (!next) return;
    const key = `sync:${clipKey}`;
    const duration = Math.max(0.001, next.getClip().duration);
    if (current !== next || currentKey !== key) {
      next.reset();
      next.enabled = true;
      next.setEffectiveWeight(1);
      next.setEffectiveTimeScale(1);
      next.clampWhenFinished = true;
      next.setLoop(THREE.LoopOnce, 1);
      next.paused = true;
      next.play();
      if (current && current !== next) next.crossFadeFrom(current, fade, true);
      current = next;
      currentKey = key;
      activeClip = clipKey;
    }
    next.paused = true;
    next.time = clamp01(progress) * duration;
    synced = true;
  };

  const loopFor = (clipKey: string, fade: number, timeScale: number): void => {
    if (clips.has(clipKey)) enterLoop(clipKey, fade, timeScale);
    else {
      const fallback = fallbackKey();
      if (fallback) enterLoop(fallback, fade, timeScale);
    }
  };

  return {
    root,
    get activeClip() {
      return activeClip;
    },
    update(info) {
      const dt = Math.max(0, Math.min(info.dt, 0.1));
      const attackTotal = Math.max(0.05, info.windupTime + info.recoverTime);
      if (info.state === 'dead') {
        const fallback = clips.has('death') ? 'death' : fallbackKey();
        if (fallback) enterSynced(fallback, 0.08, info.deadTimer / Math.max(0.2, clips.get('death')?.duration ?? 1));
      } else if (info.state === 'windup') {
        const fallback = clips.has('attack') ? 'attack' : null;
        if (fallback) enterSynced(fallback, 0.08, info.stateTime / attackTotal);
        else loopFor('chase', 0.08, 1.1);
      } else if (info.state === 'recover') {
        const fallback = clips.has('attack') ? 'attack' : null;
        if (fallback) enterSynced(fallback, 0.04, (info.windupTime + info.stateTime) / attackTotal);
        else loopFor('chase', 0.12, 1.0);
      } else if (info.state === 'stagger') {
        // First 0.28 s reads as Hit reaction, the remainder as Stagger balance sway.
        if (info.stateTime < 0.28 && clips.has('hit')) {
          enterSynced('hit', 0.04, info.stateTime / 0.28);
        } else if (clips.has('stagger')) {
          const span = Math.max(0.05, info.staggerDuration - 0.28);
          enterSynced('stagger', 0.08, (info.stateTime - 0.28) / span);
        } else {
          loopFor('idle', 0.08, 1);
        }
      } else if (info.state === 'alert' && clips.has('alert')) {
        enterSynced('alert', 0.08, info.stateTime / 0.42);
      } else if (info.state === 'chase' || info.state === 'return') {
        if (info.moveBlend > 0.12) {
          if (info.state === 'chase' && clips.has('chase')) enterLoop('chase', 0.14, 0.95 + info.moveBlend * 0.25);
          else loopFor('walk', 0.18, 0.85 + info.moveBlend * 0.45);
        } else loopFor('idle', 0.22, 1);
      } else if (info.moveBlend > 0.12) {
        loopFor('walk', 0.18, 0.8 + info.moveBlend * 0.35);
      } else {
        loopFor('idle', 0.22, 1);
      }

      // Distance LOD: far enemies update looped skeleton at 1/2–1/3 rate,
      // synced (paused) poses still evaluate every frame.
      tick += 1;
      const dist = info.distance ?? 0;
      if (synced) {
        mixer.update(0);
        pendingDt = 0;
      } else {
        const stride = dist > 36 ? 3 : dist > 22 ? 2 : 1;
        pendingDt += dt;
        if (tick % stride === 0) {
          mixer.update(pendingDt);
          pendingDt = 0;
        }
      }

      const flash = clamp01(info.hitFlash);
      if (armorMat) armorMat.emissiveIntensity = flash * 1.5;
      if (bladeMat) {
        let bladeGlow = bladeBase;
        if (info.state === 'windup') bladeGlow = 0.4 + clamp01(info.charge) * 1.8;
        else if (info.state === 'recover') bladeGlow = bladeBase + Math.max(0, 1.8 * (1 - info.stateTime / Math.max(0.05, info.recoverTime)));
        bladeMat.emissiveIntensity = bladeGlow;
      }
      if (eyeMat) {
        const deadProgress = info.state === 'dead' ? clamp01(info.deadTimer / 0.55) : 0;
        const active = info.state === 'chase' || info.state === 'alert' ? 0.8 : 0;
        eyeMat.emissiveIntensity = Math.max(0, (eyeBase + Math.sin(info.time * 5) * 0.3 + active) * (1 - deadProgress));
      }
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
      for (const mat of allMaterials) mat.dispose();
    },
  };
}