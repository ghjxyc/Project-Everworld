import * as THREE from 'three';
import type { Collider } from '../core/collision';
import { terrainHeightAt } from './terrain';
import { bakeStaticGroup } from './renderBatch';
import { WETLAND_CHESTS, type WetlandChestDefinition } from './wetlandDrops';

export interface WetlandChestSystem {
  group: THREE.Group;
  update(time: number, openedKeys: readonly string[]): void;
  getChests(): readonly WetlandChestDefinition[];
}

interface ChestProp {
  def: WetlandChestDefinition;
  root: THREE.Group;
  lid: THREE.Group;
  opened: boolean;
  openBlend: number;
  glowMat?: THREE.MeshStandardMaterial;
}

/** Two deterministic wetland reward chests; simple shared geometries keep the triangle budget tiny. */
export function createWetlandChests(
  scene: THREE.Scene,
  colliders: Collider[],
  initialOpened: readonly string[] = [],
): WetlandChestSystem {
  const group = new THREE.Group();
  group.name = 'wetland-chests';
  scene.add(group);

  const woodMat = new THREE.MeshStandardMaterial({ color: '#4b3829', roughness: 0.88 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#6b6f68', roughness: 0.5, metalness: 0.65 });
  const emberMat = new THREE.MeshStandardMaterial({
    color: '#ffd08a',
    emissive: '#ff9a4a',
    emissiveIntensity: 1.8,
    roughness: 0.4,
  });
  const bodyGeo = new THREE.BoxGeometry(0.86, 0.44, 0.58);
  const lidGeo = new THREE.BoxGeometry(0.9, 0.16, 0.62);
  const bandGeo = new THREE.BoxGeometry(0.92, 0.07, 0.64);
  const latchGeo = new THREE.BoxGeometry(0.14, 0.16, 0.06);
  const lampGeo = new THREE.SphereGeometry(0.07, 7, 5);

  const props: ChestProp[] = WETLAND_CHESTS.map((def) => {
    const root = new THREE.Group();
    root.name = def.id;
    const baseY = terrainHeightAt(def.x, def.z);
    root.position.set(def.x, baseY, def.z);
    root.rotation.y = def.requires === 'captain-defeated' ? -0.35 : 0.28;

    const body = new THREE.Mesh(bodyGeo, woodMat);
    body.position.y = 0.22;
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);
    for (const x of [-0.32, 0.32]) {
      const band = new THREE.Mesh(bandGeo, trimMat);
      band.position.set(x, 0.22, 0);
      root.add(band);
    }
    const latch = new THREE.Mesh(latchGeo, trimMat);
    latch.position.set(0, 0.3, 0.31);
    root.add(latch);

    const lid = new THREE.Group();
    lid.userData.noBake = true;
    lid.position.set(0, 0.44, -0.28);
    const lidMesh = new THREE.Mesh(lidGeo, woodMat);
    lidMesh.position.set(0, 0.06, 0.29);
    lidMesh.castShadow = true;
    lid.add(lidMesh);
    const lidBand = new THREE.Mesh(bandGeo, trimMat);
    lidBand.position.set(0, 0.08, 0.29);
    lidBand.scale.set(0.96, 0.7, 0.98);
    lid.add(lidBand);
    root.add(lid);

    let glowMat: THREE.MeshStandardMaterial | undefined;
    if (def.key === 'captain-cache') {
      glowMat = emberMat.clone();
      const lamp = new THREE.Mesh(lampGeo, glowMat);
      lamp.position.set(0.42, 0.7, 0.12);
      root.add(lamp);
    }

    bakeStaticGroup(lid);
    bakeStaticGroup(root);
    group.add(root);
    colliders.push({ kind: 'circle', x: def.x, z: def.z, radius: 0.5 });
    return { def, root, lid, opened: false, openBlend: 0, glowMat };
  });

  const system: WetlandChestSystem = {
    group,
    update(time, openedKeys) {
      for (const prop of props) {
        const shouldOpen = openedKeys.includes(prop.def.key);
        if (shouldOpen !== prop.opened) {
          prop.opened = shouldOpen;
          // When the lid opens, restore its own transform (bake leaves static mesh only).
          prop.root.rotation.y = prop.def.requires === 'captain-defeated' ? -0.35 : 0.28;
        }
        prop.openBlend += ((prop.opened ? 1 : 0) - prop.openBlend) * 0.12;
        prop.lid.rotation.x = -prop.openBlend * 1.85;
        if (prop.glowMat) {
          prop.glowMat.emissiveIntensity = prop.opened ? 0.4 : 1.6 + Math.sin(time * 3.1) * 0.25;
        }
      }
    },
    getChests() {
      return WETLAND_CHESTS;
    },
  };

  system.update(0, initialOpened);
  return system;
}