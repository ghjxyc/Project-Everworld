import * as THREE from 'three';
import type {
  CharacterActionState,
  CharacterMotionState,
  CharacterSystem,
} from './character';

export type AssetSlot = 'character' | 'enemy' | 'prop' | 'environment' | 'audio';

export interface AssetManifestEntry {
  id: string;
  slot: AssetSlot;
  kind: 'procedural' | 'gltf';
  url?: string;
  license?: string;
  notes?: string;
}

export interface AssetManifest {
  version: number;
  entries: AssetManifestEntry[];
}

/**
 * Phase 03-A asset registry. Gameplay code depends on the `CharacterSystem`
 * interface (and enemy visual adapters), not on how the mesh was produced.
 * That allows replacing procedural placeholders with rigged GLTF/GLB assets
 * one entry at a time, without touching combat, save, or UI code.
 */
export const ASSET_MANIFEST: AssetManifest = {
  version: 1,
  entries: [
    {
      id: 'traveler.procedural',
      slot: 'character',
      kind: 'procedural',
      notes: 'Phase 03-A upgraded procedural traveler with hand sword and combat animation layers.',
    },
    {
      id: 'enemy.marauder',
      slot: 'enemy',
      kind: 'procedural',
      notes: 'Procedural moss-clad marauder; replaceable by rigged GLB via the enemy visual interface.',
    },
    {
      id: 'enemy.sentinel',
      slot: 'enemy',
      kind: 'procedural',
      notes: 'Procedural floating astral sentinel with crystal and projectile.',
    },
    {
      id: 'environment.dusk-pmrem',
      slot: 'environment',
      kind: 'procedural',
      notes: 'Procedural dusk environment prefiltered by PMREMGenerator for PBR reflections.',
    },
  ],
};

export interface RiggedAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  mixer: THREE.AnimationMixer;
  dispose(): void;
}

export interface GltfLoadOptions {
  dracoDecoderPath?: string;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

/**
 * Lazily loads a rigged GLB/GLTF asset and its animations. Kept out of the
 * main bundle through dynamic imports so procedural builds stay lean until a
 * real high-quality asset is actually added to the manifest.
 */
export async function loadRiggedGltf(url: string, options: GltfLoadOptions = {}): Promise<RiggedAsset> {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();
  if (options.dracoDecoderPath) {
    const { DRACOLoader } = await import('three/addons/loaders/DRACOLoader.js');
    const draco = new DRACOLoader();
    draco.setDecoderPath(options.dracoDecoderPath);
    loader.setDRACOLoader(draco);
  }
  const gltf = await loader.loadAsync(url);
  const scene = gltf.scene as THREE.Group;
  scene.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) {
      const mesh = node as THREE.Mesh;
      if (options.castShadow !== false) mesh.castShadow = true;
      if (options.receiveShadow === true) mesh.receiveShadow = true;
    }
  });
  const mixer = new THREE.AnimationMixer(scene);
  return {
    scene,
    animations: gltf.animations,
    mixer,
    dispose() {
      mixer.stopAllAction();
      scene.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material?.dispose();
      });
    },
  };
}

export interface RiggedCharacterClipMap {
  idle: string;
  walk?: string;
  run?: string;
  jump?: string;
  attack?: string[];
  heavy?: string;
  dodge?: string;
  hurt?: string;
  dead?: string;
}

/**
 * Adapter that turns a rigged GLTF character into the same CharacterSystem
 * contract used by the player/combat code. It is not used by Phase 03-A yet
 * (no external rigged asset has been selected), but compiling it here proves
 * the gameplay layer can accept future high-quality skeletal animation assets
 * through AnimationMixer crossfades instead of procedural transforms.
 */
export function createRiggedCharacterSystem(
  asset: RiggedAsset,
  clipNames: RiggedCharacterClipMap,
): CharacterSystem {
  const group = new THREE.Group();
  group.add(asset.scene);
  const actions = new Map<string, THREE.AnimationAction>();

  const resolveAction = (name: string | undefined): THREE.AnimationAction | null => {
    if (!name) return null;
    const cached = actions.get(name);
    if (cached) return cached;
    const clip = asset.animations.find((item) => item.name === name);
    if (!clip) return null;
    const action = asset.mixer.clipAction(clip);
    actions.set(name, action);
    return action;
  };

  let current: THREE.AnimationAction | null = null;
  let currentKey = '';

  const play = (key: string, clipName: string | undefined, fade = 0.18, once = false): void => {
    if (!clipName || key === currentKey) return;
    const next = resolveAction(clipName);
    if (!next) return;
    if (once) {
      next.reset();
      next.setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = true;
    } else {
      next.setLoop(THREE.LoopRepeat, Infinity);
    }
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.play();
    if (current && current !== next) current.crossFadeTo(next, fade, false);
    current = next;
    currentKey = key;
  };

  const idleAction = resolveAction(clipNames.idle);
  if (idleAction) {
    current = idleAction;
    currentKey = 'idle';
    idleAction.play();
  }

  return {
    group,
    getPosition() {
      return group.position;
    },
    update(
      time: number,
      dt: number,
      state: CharacterMotionState,
      action?: CharacterActionState | null,
      view?: { weaponDrawn: boolean },
    ) {
      void time;
      void view;
      if (action) {
        if (action.kind === 'attack') {
          const clip = clipNames.attack?.length
            ? clipNames.attack[action.comboIndex % clipNames.attack.length]
            : undefined;
          play(`attack-${action.comboIndex}`, clip ?? clipNames.attack?.[0], 0.08, true);
        } else if (action.kind === 'heavy') {
          play('heavy', clipNames.heavy ?? clipNames.attack?.[0], 0.1, true);
        } else if (action.kind === 'dodge') {
          play('dodge', clipNames.dodge, 0.08, true);
        } else if (action.kind === 'hurt') {
          play('hurt', clipNames.hurt, 0.06, true);
        } else if (action.kind === 'dead') {
          play('dead', clipNames.dead, 0.15, true);
        }
      } else if (state.speed > 5.2 && clipNames.run) {
        play('run', clipNames.run, 0.2);
      } else if (state.moving && state.speed > 0.2 && clipNames.walk) {
        play('walk', clipNames.walk, 0.2);
      } else if (!state.grounded && clipNames.jump) {
        play('jump', clipNames.jump, 0.12);
      } else {
        play('idle', clipNames.idle, 0.22);
      }
      asset.mixer.update(dt);
    },
  };
}

export function validateAssetManifest(manifest: AssetManifest): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const entry of manifest.entries) {
    if (ids.has(entry.id)) errors.push(`duplicate asset id: ${entry.id}`);
    ids.add(entry.id);
    if (entry.kind === 'gltf' && !entry.url) errors.push(`gltf asset missing url: ${entry.id}`);
    if (entry.kind === 'gltf' && !entry.license) errors.push(`gltf asset missing license: ${entry.id}`);
  }
  return errors;
}