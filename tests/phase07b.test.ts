import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createMireMarauderSkin, MIRE_REQUIRED_CLIPS, type MireMarauderSource } from '../src/game/enemyAsset';
import { mireVariantFor } from '../src/game/enemySystem';
import { createInitialWetland, SAVE_VERSION, sanitizeWetland } from '../src/game/save';
import {
  claimWetlandEvent,
  isWetlandEventClaimed,
  normalizeWetlandEvent,
  WETLAND_EVENT_ORDER,
  wetlandEventForDay,
} from '../src/game/wetlandEvents';

function clip(name: string, duration = 1): THREE.AnimationClip {
  return new THREE.AnimationClip(name, duration, [new THREE.NumberKeyframeTrack('.position[x]', [0, duration], [0, 1])]);
}

function makeSource(): MireMarauderSource {
  const scene = new THREE.Group();
  const hips = new THREE.Object3D();
  hips.name = 'Hips';
  scene.add(hips);
  const head = new THREE.Object3D();
  head.name = 'Head';
  hips.add(head);
  const armor = new THREE.MeshStandardMaterial({ name: 'Armor', color: '#56755c' });
  const eye = new THREE.MeshStandardMaterial({ name: 'Eye', emissive: '#ff9a3c', emissiveIntensity: 2.2 });
  const blade = new THREE.MeshStandardMaterial({ name: 'Blade', emissive: '#b4612c', emissiveIntensity: 0.35 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.8, 0.3), [armor, eye, blade]);
  mesh.name = 'MireBody';
  scene.add(mesh);
  const all = ['Idle', 'Walk', 'Chase', 'Alert', 'Attack', 'Hit', 'Stagger', 'Death'];
  return {
    scene,
    animations: all.map((name) => clip(name, name === 'Attack' ? 1.67 : 0.9)),
    clipNames: all,
    missingClips: [...MIRE_REQUIRED_CLIPS, 'alert'].filter((key) => !all.map((n) => n.toLowerCase()).includes(key)),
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

describe('Phase 07-B mire visual variants (same skeleton/clips/AI)', () => {
  it('maps spawn ids deterministically: camp pair elite, tower guard alpha', () => {
    expect(mireVariantFor('mire-1')).toBe('default');
    expect(mireVariantFor('mire-2')).toBe('elite');
    expect(mireVariantFor('mire-3')).toBe('elite');
    expect(mireVariantFor('mire-4')).toBe('alpha');
    expect(mireVariantFor('sentinel-1')).toBe('default');
  });

  it('elite/alpha skins change scale, armor tint and add crest spikes under Head without changing clip routing', () => {
    const source = makeSource();
    const base = createMireMarauderSkin(source, 'default');
    const elite = createMireMarauderSkin(source, 'elite');
    const alpha = createMireMarauderSkin(source, 'alpha');

    expect(base.root.scale.x).toBe(1);
    expect(elite.root.scale.x).toBe(1.14);
    expect(alpha.root.scale.x).toBe(1.24);
    expect(elite.root.name).toBe('mire-marauder-glb-elite');
    expect(alpha.root.name).toBe('mire-marauder-glb-alpha');

    const armorOf = (root: THREE.Object3D): THREE.MeshStandardMaterial => {
    let found: THREE.MeshStandardMaterial | null = null;
    root.traverse((obj) => {
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) {
        for (const m of mat) if (m.name === 'Armor') found = m as THREE.MeshStandardMaterial;
      } else if (mat && mat.name === 'Armor') {
        found = mat as THREE.MeshStandardMaterial;
      }
    });
    if (!found) throw new Error('Armor material not found');
    return found;
  };
  const baseArmor = armorOf(base.root);
  const eliteArmor = armorOf(elite.root);
  const alphaArmor = armorOf(alpha.root);
    expect(eliteArmor.color.getHex()).not.toBe(baseArmor.color.getHex());
    expect(alphaArmor.color.getHex()).not.toBe(baseArmor.color.getHex());
    expect(eliteArmor).not.toBe(baseArmor);

    const eliteSpikes = elite.root.getObjectByName('Head')!.children.filter((c) => (c as THREE.Mesh).isMesh);
    const alphaSpikes = alpha.root.getObjectByName('Head')!.children.filter((c) => (c as THREE.Mesh).isMesh);
    const baseSpikes = base.root.getObjectByName('Head')!.children.filter((c) => (c as THREE.Mesh).isMesh);
    expect(baseSpikes.length).toBe(0);
    expect(eliteSpikes.length).toBe(3);
    expect(alphaSpikes.length).toBe(3);

    const info = {
      time: 0.1, dt: 0.016, moveBlend: 1, stride: 1, state: 'chase' as const, stateTime: 0.2,
      windupTime: 0.72, recoverTime: 0.95, staggerDuration: 0.6, charge: 0, hitFlash: 0, deadTimer: 0, distance: 4,
    };
    base.update(info);
    elite.update(info);
    alpha.update(info);
    expect(['walk', 'chase', 'run']).toContain(elite.activeClip);
    expect(elite.activeClip).toBe(base.activeClip);

    base.dispose();
    elite.dispose();
    alpha.dispose();
    source.dispose();
  });
});

describe('Phase 07-B wetland event rotation and persistence', () => {
  it('cycles three events deterministically by world day without changing save version', () => {
    expect(SAVE_VERSION).toBe(6);
    expect(wetlandEventForDay(1).kind).toBe('still-mist');
    expect(wetlandEventForDay(2).kind).toBe('lantern-tide');
    expect(wetlandEventForDay(3).kind).toBe('reed-bloom');
    expect(wetlandEventForDay(4).kind).toBe('still-mist');
    expect(new Set(WETLAND_EVENT_ORDER).size).toBe(3);
    expect(wetlandEventForDay(0).kind).toBe('still-mist');
    for (const day of [1, 2, 3]) {
      const ev = wetlandEventForDay(day);
      expect(ev.reward.qty).toBeGreaterThan(0);
      expect(Number.isFinite(ev.site.x) && Number.isFinite(ev.site.z)).toBe(true);
    }
  });

  it('claims once per world day, is pure/atomic on repeat, and rotates next day', () => {
    const start = createInitialWetland();
    expect(isWetlandEventClaimed(start, 1)).toBe(false);
    const first = claimWetlandEvent(start, 1);
    expect(first.ok).toBe(true);
    expect(first.reward).toEqual(wetlandEventForDay(1).reward);
    expect(first.wetland.eventDay).toBe(1);
    expect(first.wetland.eventClaims).toBe(1);
    expect(start.eventDay).toBe(0);
    expect(isWetlandEventClaimed(first.wetland, 1)).toBe(true);

    const repeat = claimWetlandEvent(first.wetland, 1);
    expect(repeat.ok).toBe(false);
    expect(repeat.reason).toBe('already-claimed');
    expect(repeat.wetland).toBe(first.wetland);

    const invalid = claimWetlandEvent(first.wetland, 0);
    expect(invalid.ok).toBe(false);
    expect(invalid.reason).toBe('invalid-day');

    const day2 = claimWetlandEvent(first.wetland, 2);
    expect(day2.ok).toBe(true);
    expect(day2.reward).toEqual(wetlandEventForDay(2).reward);
    expect(day2.wetland.eventClaims).toBe(2);
    expect(day2.wetland.eventDay).toBe(2);
  });

  it('legacy v6 wetland slices default event fields safely and sanitize preserves valid claims', () => {
    const legacy = {
      visited: true,
      loreRead: ['ferry-stele'],
      campCleared: true,
      captainDefeated: false,
      openedChests: ['wetland-camp'],
      dailyDrops: { day: 1, mireKills: 2, captainDay: 0 },
    };
    const sanitized = sanitizeWetland(legacy, 1);
    expect(sanitized.eventDay).toBe(0);
    expect(sanitized.eventClaims).toBe(0);
    expect(sanitized.visited).toBe(true);
    expect(sanitized.openedChests).toEqual(['wetland-camp']);

    const normalized = normalizeWetlandEvent({ ...legacy } as ReturnType<typeof createInitialWetland>);
    expect(normalized.eventDay).toBe(0);
    expect(normalized.eventClaims).toBe(0);

    const claimed = claimWetlandEvent(createInitialWetland(), 2).wetland;
    const round = sanitizeWetland(JSON.parse(JSON.stringify(claimed)), 2);
    expect(round.eventDay).toBe(2);
    expect(round.eventClaims).toBe(1);
    expect(isWetlandEventClaimed(round, 2)).toBe(true);

    const garbage = sanitizeWetland({ ...claimed, eventDay: 'x', eventClaims: -5 }, 2);
    expect(garbage.eventDay).toBe(0);
    expect(garbage.eventClaims).toBe(0);
  });
});