import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { createKeeperAssetSkin, KEEPER_REQUIRED_CLIPS } from '../src/game/npcAsset';
import type { RiggedAsset } from '../src/game/assetPipeline';

const root = path.resolve(__dirname, '..');

function clip(name: string, duration = 1): THREE.AnimationClip {
  return new THREE.AnimationClip(name, duration, [new THREE.NumberKeyframeTrack('.position[x]', [0, duration], [0, 1])]);
}

function makeKeeperAsset(clipNames: string[]): RiggedAsset {
  const scene = new THREE.Group();
  const bone = new THREE.Object3D();
  bone.name = 'Hips';
  scene.add(bone);
  const glow = new THREE.MeshStandardMaterial({ name: 'Glow', emissive: new THREE.Color('#ffcf8a'), emissiveIntensity: 2 });
  const robe = new THREE.MeshStandardMaterial({ name: 'Robe', color: '#214247' });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.8, 0.3), [robe, glow]);
  mesh.name = 'KeeperBody';
  scene.add(mesh);
  const mixer = new THREE.AnimationMixer(scene);
  return {
    scene,
    animations: clipNames.map((name) => clip(name)),
    mixer,
    loadMs: 1,
    meshes: 1,
    triangles: 12,
    dispose: () => {
      mesh.geometry.dispose();
      glow.dispose();
      robe.dispose();
    },
  } as unknown as RiggedAsset;
}

describe('Phase 06-B keeper NPC GLB skeleton and skin routing', () => {
  it('npc-keeper.glb is a valid glTF 2.0 binary with skin + skeleton and all required clips', () => {
    const file = path.join(root, 'public/assets/models/npc-keeper.glb');
    const buffer = readFileSync(file);
    expect(buffer.toString('utf8', 0, 4)).toBe('glTF');
    expect(buffer.readUInt32LE(4)).toBe(2);
    expect(buffer.readUInt32LE(8)).toBe(buffer.length);
    const jsonLength = buffer.readUInt32LE(12);
    const json = JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength)) as {
      animations?: { name: string }[];
      skins?: { joints: number[] }[];
      meshes?: unknown[];
      materials?: { name?: string }[];
    };
    const clips = (json.animations ?? []).map((entry) => entry.name);
    for (const name of ['Idle', 'Walk', 'Talk', 'Turn', 'Rest']) expect(clips).toContain(name);
    expect(json.skins?.[0]?.joints.length ?? 0).toBeGreaterThanOrEqual(20);
    expect(json.meshes?.length ?? 0).toBeGreaterThan(0);
    const materialNames = (json.materials ?? []).map((m) => m.name);
    expect(materialNames).toContain('Glow');
    expect(materialNames).toContain('Robe');
  });

  it('routes idle/walk/talk/turn/rest from live NPC state and boosts Glow at night', () => {
    const asset = makeKeeperAsset(['Idle', 'Walk', 'Talk', 'Turn', 'Rest']);
    const skin = createKeeperAssetSkin(asset);
    expect(skin.missingClips).toEqual([]);
    expect(skin.triangles).toBeGreaterThan(0);
    const base = { dt: 0.016, time: 0, moving: false, talking: false, activity: 'idle' as const, turnTimer: 0, speedNorm: 1, nightFactor: 0 };
    skin.update(base);
    expect(skin.activeClip).toBe('idle');
    skin.update({ ...base, moving: true });
    expect(skin.activeClip).toBe('walk');
    skin.update({ ...base, talking: true });
    expect(skin.activeClip).toBe('talk');
    skin.update({ ...base, activity: 'rest' });
    expect(skin.activeClip).toBe('rest');
    skin.update({ ...base, turnTimer: 0.4 });
    expect(skin.activeClip).toBe('turn');
    const glowDay = skin.root.getObjectByProperty('name', 'KeeperBody') as THREE.Mesh;
    const mats = glowDay.material as THREE.MeshStandardMaterial[];
    skin.update({ ...base, nightFactor: 0 });
    const day = mats[1]!.emissiveIntensity;
    skin.update({ ...base, nightFactor: 1 });
    expect(mats[1]!.emissiveIntensity).toBeGreaterThan(day);
    skin.dispose();
  });

  it('degrades safely when animation clips are missing', () => {
    const asset = makeKeeperAsset(['Idle']);
    const skin = createKeeperAssetSkin(asset);
    expect(skin.missingClips).toEqual([...KEEPER_REQUIRED_CLIPS.filter((c) => c !== 'idle'), 'rest']);
    const base = { dt: 0.016, time: 0, moving: true, talking: true, activity: 'rest' as const, turnTimer: 0.5, speedNorm: 1, nightFactor: 0 };
    skin.update(base);
    expect(skin.activeClip).toBe('idle');
    skin.dispose();
  });
});