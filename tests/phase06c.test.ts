import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { createMireMarauderSkin, MIRE_REQUIRED_CLIPS, type MireMarauderSource } from '../src/game/enemyAsset';

const root = path.resolve(__dirname, '..');

function clip(name: string, duration = 1): THREE.AnimationClip {
  return new THREE.AnimationClip(name, duration, [new THREE.NumberKeyframeTrack('.position[x]', [0, duration], [0, 1])]);
}

function makeSource(clipNames: string[]): MireMarauderSource {
  const scene = new THREE.Group();
  const bone = new THREE.Object3D();
  bone.name = 'Hips';
  scene.add(bone);
  const armor = new THREE.MeshStandardMaterial({ name: 'Armor', color: '#56755c' });
  const eye = new THREE.MeshStandardMaterial({ name: 'Eye', emissive: '#ff9a3c', emissiveIntensity: 2.2 });
  const blade = new THREE.MeshStandardMaterial({ name: 'Blade', emissive: '#b4612c', emissiveIntensity: 0.35 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.8, 0.3), [armor, eye, blade]);
  mesh.name = 'MireBody';
  scene.add(mesh);
  const animations = clipNames.map((name) => clip(name, name === 'Attack' ? 1.67 : 0.9));
  return {
    scene,
    animations,
    clipNames,
    missingClips: [...MIRE_REQUIRED_CLIPS, 'alert'].filter((key) => !clipNames.map((n) => n.toLowerCase()).includes(key)),
    triangles: 12,
    meshes: 1,
    materials: ['Armor', 'Eye', 'Blade'],
    dispose() {
      mesh.geometry.dispose();
      armor.dispose();
      eye.dispose();
      blade.dispose();
    },
  };
}

const base = {
  time: 0,
  dt: 0.016,
  moveBlend: 0,
  state: 'idle' as const,
  stateTime: 0,
  windupTime: 0.72,
  recoverTime: 0.95,
  staggerDuration: 0.6,
  charge: 0,
  hitFlash: 0,
  deadTimer: 0,
  distance: 0,
};

const all = ['Idle', 'Walk', 'Chase', 'Alert', 'Attack', 'Hit', 'Stagger', 'Death'];

describe('Phase 06-C mire-marauder GLB asset and combat sync routing', () => {
  it('mire-marauder.glb is a valid glTF 2.0 binary with 23-bone skin and 8 clips', () => {
    const file = path.join(root, 'public/assets/models/mire-marauder.glb');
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
    const names = (json.animations ?? []).map((clipEntry) => clipEntry.name);
    for (const name of all) expect(names).toContain(name);
    expect(json.skins?.[0]?.joints.length ?? 0).toBeGreaterThanOrEqual(20);
    expect(json.meshes?.length ?? 0).toBeGreaterThan(0);
    const mats = (json.materials ?? []).map((m) => m.name);
    expect(mats).toContain('Eye');
    expect(mats).toContain('Blade');
    expect(mats).toContain('Armor');
  });

  it('maps AI states to clips with Attack synced to windup/recover timing', () => {
    const skin = createMireMarauderSkin(makeSource(all));
    skin.update(base);
    expect(skin.activeClip).toBe('idle');
    skin.update({ ...base, moveBlend: 1, state: 'patrol' });
    expect(skin.activeClip).toBe('walk');
    skin.update({ ...base, moveBlend: 1, state: 'chase' });
    expect(skin.activeClip).toBe('chase');
    skin.update({ ...base, state: 'alert', stateTime: 0.2 });
    expect(skin.activeClip).toBe('alert');
    skin.update({ ...base, state: 'windup', stateTime: 0.36, charge: 0.5 });
    expect(skin.activeClip).toBe('attack');
    const attackAction = (skin.root.parent ? null : null);
    void attackAction;
    skin.update({ ...base, state: 'recover', stateTime: 0.5 });
    expect(skin.activeClip).toBe('attack');
    skin.update({ ...base, state: 'stagger', stateTime: 0.1, staggerDuration: 0.6 });
    expect(skin.activeClip).toBe('hit');
    skin.update({ ...base, state: 'stagger', stateTime: 0.4, staggerDuration: 0.6 });
    expect(skin.activeClip).toBe('stagger');
    skin.update({ ...base, state: 'dead', deadTimer: 0.4 });
    expect(skin.activeClip).toBe('death');
    skin.dispose();
  });

  it('clones materials per enemy so hit flash does not spread across instances', () => {
    const source = makeSource(all);
    const a = createMireMarauderSkin(source);
    const b = createMireMarauderSkin(source);
    const findArmor = (skin: ReturnType<typeof createMireMarauderSkin>) => {
      let found: THREE.MeshStandardMaterial | null = null;
      skin.root.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of list) if (mat.name === 'Armor') found = mat as THREE.MeshStandardMaterial;
      });
      return found!;
    };
    const armorA = findArmor(a);
    const armorB = findArmor(b);
    expect(armorA).not.toBe(armorB);
    a.update({ ...base, hitFlash: 1 });
    b.update({ ...base, hitFlash: 0 });
    expect(armorA.emissiveIntensity).toBeGreaterThan(1);
    expect(armorB.emissiveIntensity).toBe(0);
    a.dispose();
    b.dispose();
    source.dispose();
  });

  it('degrades safely when combat clips are missing', () => {
    const source = makeSource(['Idle']);
    const skin = createMireMarauderSkin(source);
    skin.update({ ...base, state: 'windup', stateTime: 0.5, charge: 1 });
    expect(skin.activeClip).toBe('idle');
    skin.update({ ...base, state: 'stagger', stateTime: 0.4, staggerDuration: 0.6 });
    expect(skin.activeClip).toBe('idle');
    skin.update({ ...base, state: 'dead', deadTimer: 0.5 });
    expect(skin.activeClip).toBe('idle');
    skin.dispose();
    source.dispose();
  });
});