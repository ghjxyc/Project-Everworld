import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { ASSET_MANIFEST, validateAssetManifest, createRiggedCharacterSystem } from '../src/game/assetPipeline';
import { createTravelerAssetSkin } from '../src/game/travelerAsset';

const root = path.resolve(__dirname, '..');

function mixerActions(mixer: THREE.AnimationMixer): THREE.AnimationAction[] {
  return (mixer as unknown as { _actions: THREE.AnimationAction[] })._actions;
}

function makeClip(name: string, duration = 1): THREE.AnimationClip {
  return new THREE.AnimationClip(name, duration, [
    new THREE.NumberKeyframeTrack('.position[x]', [0, duration], [0, 1]),
  ]);
}

function makeSyntheticAsset(clipNames: string[]): {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  mixer: THREE.AnimationMixer;
  dispose: () => void;
} {
  const scene = new THREE.Group();
  const bone = new THREE.Object3D();
  bone.name = 'Hips';
  scene.add(bone);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.8, 0.3), new THREE.MeshStandardMaterial());
  mesh.name = 'Body';
  scene.add(mesh);
  const mixer = new THREE.AnimationMixer(scene);
  return {
    scene,
    animations: clipNames.map((name) => makeClip(name)),
    mixer,
    dispose: () => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    },
  };
}

describe('Phase 05-B GLB asset deliverables', () => {
  it('manifest includes the three original GLB assets with licenses and validates cleanly', () => {
    expect(validateAssetManifest(ASSET_MANIFEST)).toEqual([]);
    const gltfEntries = ASSET_MANIFEST.entries.filter((entry) => entry.kind === 'gltf');
    expect(gltfEntries.map((entry) => entry.url).sort()).toEqual([
      'assets/models/mire-marauder.glb',
      'assets/models/npc-artisan.glb',
      'assets/models/npc-keeper.glb',
      'assets/models/traveler-rigged.glb',
      'assets/models/wetland-reed-cluster.glb',
      'assets/models/wetland-stone-lantern.glb',
    ]);
    for (const entry of gltfEntries) {
      expect(entry.license ?? '').toMatch(/Original work/);
    }
  });

  it('traveler GLB exists, is a valid glTF 2.0 binary with skin + 14 named clips', () => {
    const file = path.join(root, 'public/assets/models/traveler-rigged.glb');
    expect(existsSync(file)).toBe(true);
    const buffer = readFileSync(file);
    expect(buffer.toString('utf8', 0, 4)).toBe('glTF');
    expect(buffer.readUInt32LE(4)).toBe(2);
    expect(buffer.readUInt32LE(8)).toBe(buffer.length);
    const jsonLength = buffer.readUInt32LE(12);
    const json = JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength)) as {
      animations?: { name: string }[];
      skins?: { joints: number[] }[];
      meshes?: unknown[];
      materials?: unknown[];
    };
    const clipNames = (json.animations ?? []).map((clip) => clip.name);
    for (const required of ['Idle', 'Walk', 'Run', 'Jump', 'Dodge', 'Attack1', 'Attack2', 'Attack3', 'Heavy', 'Hurt', 'Dead', 'Gather', 'Craft', 'Rest']) {
      expect(clipNames).toContain(required);
    }
    expect(json.animations?.length).toBe(14);
    expect(json.skins?.[0]?.joints.length).toBeGreaterThanOrEqual(20);
    expect(json.meshes?.length).toBeGreaterThan(0);
    expect(json.materials?.length).toBeGreaterThanOrEqual(8);
  });

  it('environment GLBs exist and match the generated manifest stats', () => {
    type GeneratedAsset = { triangles: number; bytes: number; sha256: string };
    const generated = JSON.parse(
      readFileSync(path.join(root, 'public/assets/models/asset-manifest.generated.json'), 'utf8'),
    ) as { assets: Record<string, GeneratedAsset> };
    const files = Object.keys(generated.assets).sort();
    expect(files).toEqual([
      'frostveil-observatory-arch.glb',
      'frostveil-salt-spire.glb',
      'mire-marauder.glb',
      'npc-artisan.glb',
      'npc-keeper.glb',
      'traveler-rigged.glb',
      'wetland-reed-cluster.glb',
      'wetland-stone-lantern.glb',
    ]);
    for (const file of files) {
      const entry = generated.assets[file]!;
      const buffer = readFileSync(path.join(root, 'public/assets/models', file));
      expect(buffer.toString('utf8', 0, 4)).toBe('glTF');
      expect(buffer.readUInt32LE(8)).toBe(buffer.length);
      expect(buffer.length).toBe(entry.bytes);
      expect(entry.triangles).toBeGreaterThan(50);
      expect(entry.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(generated.assets['wetland-reed-cluster.glb']?.triangles).toBe(98);
    expect(generated.assets['wetland-stone-lantern.glb']?.triangles).toBe(456);
    expect(generated.assets['traveler-rigged.glb']?.triangles).toBe(2960);
    expect(generated.assets['npc-keeper.glb']?.triangles).toBe(2788);
    expect(generated.assets['npc-artisan.glb']?.triangles).toBe(3044);
    expect(generated.assets['mire-marauder.glb']?.triangles).toBe(2320);
  });
});

describe('Phase 05-B traveler skin clip routing', () => {
  const allClips = [
    'idle', 'walk', 'run', 'jump', 'dodge',
    'attack1', 'attack2', 'attack3', 'heavy',
    'hurt', 'dead', 'gather', 'craft', 'rest',
  ];
  const idle = { speed: 0, verticalVelocity: 0, grounded: true, sprinting: false, moving: false };

  it('reports all clips present and drives loop clips from motion state', () => {
    const asset = makeSyntheticAsset(allClips);
    const skin = createTravelerAssetSkin(asset);
    expect(skin.missingClips).toEqual([]);
    expect(skin.clipNames.length).toBe(14);
    expect(skin.triangles).toBeGreaterThan(0);
    skin.update(0, 0.016, idle);
    expect(skin.activeClip).toBe('idle');
    skin.update(0.016, 0.016, { ...idle, grounded: false, verticalVelocity: 2.5 });
    expect(skin.activeClip).toBe('jump');
    skin.update(0.032, 0.016, { ...idle, speed: 3.2, moving: true });
    expect(skin.activeClip).toBe('walk');
    skin.update(0.048, 0.016, { ...idle, speed: 6.5, moving: true, sprinting: true });
    expect(skin.activeClip).toBe('run');
    skin.dispose();
  });

  it('maps combat and life-sim actions and restarts a one-shot when progress resets', () => {
    const asset = makeSyntheticAsset(allClips);
    const skin = createTravelerAssetSkin(asset);
    skin.update(0, 0.016, idle, { kind: 'attack', progress: 0.2, comboIndex: 0 });
    expect(skin.activeClip).toBe('attack1');
    const first = mixerActions(asset.mixer).find((action) => action.getClip().name === 'attack1');
    expect(first).toBeTruthy();
    expect(first!.time).toBeCloseTo(0.2, 2);
    skin.update(0.016, 0.016, idle, { kind: 'attack', progress: 0.8, comboIndex: 0 });
    expect(first!.time).toBeCloseTo(0.8, 2);
    // Progress jumps back to 0.1 within the same combo → must restart/replay, not freeze.
    skin.update(0.032, 0.016, idle, { kind: 'attack', progress: 0.1, comboIndex: 0 });
    expect(first!.time).toBeCloseTo(0.1, 2);
    skin.update(0.048, 0.016, idle, { kind: 'attack', progress: 0.4, comboIndex: 1 });
    expect(skin.activeClip).toBe('attack2');
    skin.update(0.064, 0.016, idle, { kind: 'attack', progress: 0.4, comboIndex: 2 });
    expect(skin.activeClip).toBe('attack3');
    for (const kind of ['heavy', 'dodge', 'hurt', 'dead', 'gather', 'craft', 'rest'] as const) {
      skin.update(0.08, 0.016, idle, { kind, progress: 0.5, comboIndex: 0 });
      expect(skin.activeClip).toBe(kind);
    }
    skin.dispose();
  });

  it('createRiggedCharacterSystem replays a restarted one-shot after KI-15 fix', () => {
    const asset = makeSyntheticAsset(['idle', 'attack1', 'attack2']);
    const system = createRiggedCharacterSystem(asset, { idle: 'idle', attack: ['attack1', 'attack2'] });
    system.update(0, 0.016, idle, { kind: 'attack', progress: 0.1, comboIndex: 0 });
    const action = mixerActions(asset.mixer).find((item) => item.getClip().name === 'attack1');
    expect(action).toBeTruthy();
    // Mixer advances by the frame dt after the sync, so compare at 1-decimal precision.
    expect(action!.time).toBeCloseTo(0.1, 1);
    system.update(0.016, 0.016, idle, { kind: 'attack', progress: 0.9, comboIndex: 0 });
    expect(action!.time).toBeCloseTo(0.9, 1);
    system.update(0.032, 0.016, idle, { kind: 'attack', progress: 0.05, comboIndex: 0 });
    expect(action!.time).toBeCloseTo(0.05, 1);
    system.update(0.048, 0.016, idle, { kind: 'gather', progress: 0.5, comboIndex: 0 });
    expect(system.getSkinMode()).toBe('external');
  });
});