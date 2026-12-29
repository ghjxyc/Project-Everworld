import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Collider } from '../core/collision';
import type { EcsWorld } from '../core/ecs';
import { LIFE_STATIONS, type StationDefinition } from './lifeData';
import { terrainHeightAt } from './terrain';
import { createGlowTexture } from './textures';

export interface LifeStationsSystem {
  group: THREE.Group;
  update(time: number, dt: number, resting: boolean): void;
  getStations(): readonly StationDefinition[];
}

const timberMaterial = new THREE.MeshStandardMaterial({ color: '#5a3a2a', roughness: 0.78 });
const timberDarkMaterial = new THREE.MeshStandardMaterial({ color: '#34231b', roughness: 0.86 });
const stoneMaterial = new THREE.MeshStandardMaterial({ color: '#6f716b', roughness: 0.92 });
const paleStoneMaterial = new THREE.MeshStandardMaterial({ color: '#9d9a8a', roughness: 0.88 });
const ironMaterial = new THREE.MeshStandardMaterial({ color: '#3b4348', roughness: 0.38, metalness: 0.82 });
const brassMaterial = new THREE.MeshStandardMaterial({ color: '#c7a35f', roughness: 0.32, metalness: 0.76 });
const clothMaterial = new THREE.MeshStandardMaterial({ color: '#21474b', roughness: 0.55, metalness: 0.12 });
const clothTrimMaterial = new THREE.MeshStandardMaterial({ color: '#b59156', roughness: 0.5, metalness: 0.35 });
const parchmentMaterial = new THREE.MeshStandardMaterial({ color: '#d8c79f', roughness: 0.88 });
const emberMaterial = new THREE.MeshStandardMaterial({ color: '#ffcc84', emissive: '#ff7a2e', emissiveIntensity: 2.1, roughness: 0.3 });
const bottleGlassMaterial = new THREE.MeshPhysicalMaterial({
  color: '#9fd8cf',
  roughness: 0.15,
  metalness: 0.05,
  transmission: 0.55,
  thickness: 0.3,
  transparent: true,
  opacity: 0.82,
  emissive: '#2b7a70',
  emissiveIntensity: 0.45,
});
const flameOuterMaterial = new THREE.MeshBasicMaterial({ color: '#ff8b3a', transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false });
const flameMidMaterial = new THREE.MeshBasicMaterial({ color: '#ffd06b', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
const flameInnerMaterial = new THREE.MeshBasicMaterial({ color: '#fff4cf', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
const ashMaterial = new THREE.MeshStandardMaterial({ color: '#26221f', roughness: 1 });

/** Merges static decoration into one mesh per material/shadow bucket; animated parts opt out via `userData.noBake`. */
function bakeStaticGroup(root: THREE.Group): void {
  root.updateMatrixWorld(true);
  const rootInverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    if ((object as THREE.Mesh).isMesh) meshes.push(object as THREE.Mesh);
  });
  const buckets = new Map<
    string,
    { material: THREE.Material; castShadow: boolean; receiveShadow: boolean; geometries: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }
  >();
  for (const source of meshes) {
    if (Array.isArray(source.material) || source.userData.noBake === true) continue;
    const material = source.material as THREE.Material;
    const key = `${material.uuid}:${source.castShadow ? 1 : 0}:${source.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { material, castShadow: source.castShadow, receiveShadow: source.receiveShadow, geometries: [], meshes: [] };
      buckets.set(key, bucket);
    }
    const geometry = source.geometry.index ? source.geometry.toNonIndexed() : source.geometry.clone();
    const relative = new THREE.Matrix4().copy(rootInverse).multiply(source.matrixWorld);
    geometry.applyMatrix4(relative);
    bucket.geometries.push(geometry);
    bucket.meshes.push(source);
  }
  for (const bucket of buckets.values()) {
    const merged = mergeGeometries(bucket.geometries, false);
    for (const geometry of bucket.geometries) geometry.dispose();
    if (!merged) continue;
    for (const source of bucket.meshes) source.parent?.remove(source);
    const baked = new THREE.Mesh(merged, bucket.material);
    baked.name = `${root.name}-baked`;
    baked.castShadow = bucket.castShadow;
    baked.receiveShadow = bucket.receiveShadow;
    root.add(baked);
  }
  const pruneEmptyGroups = (node: THREE.Object3D): void => {
    for (const child of [...node.children]) {
      pruneEmptyGroups(child);
      if (child.type === 'Group' && child.children.length === 0) node.remove(child);
    }
  };
  pruneEmptyGroups(root);
}

function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  castShadow = true,
): THREE.Mesh {
  const result = new THREE.Mesh(geometry, material);
  result.position.set(x, y, z);
  result.castShadow = castShadow;
  result.receiveShadow = true;
  parent.add(result);
  return result;
}

function buildWorkbench(definition: StationDefinition, scene: THREE.Scene, colliders: Collider[]): { root: THREE.Group; update(time: number): void } {
  const root = new THREE.Group();
  root.name = 'station-workbench';
  root.position.set(definition.x, terrainHeightAt(definition.x, definition.z), definition.z);
  root.rotation.y = definition.yaw;
  scene.add(root);

  // Raised timber-bordered work pad.
  addMesh(root, new THREE.BoxGeometry(3.1, 0.14, 2.25), stoneMaterial, 0, 0.07, 0.1);
  addMesh(root, new THREE.BoxGeometry(2.85, 0.05, 2.0), paleStoneMaterial, 0, 0.16, 0.1, false);

  // Heavy workbench: trestle legs, triple plank top and lower shelf.
  for (const x of [-1.05, 1.05]) {
    for (const z of [-0.38, 0.42]) {
      addMesh(root, new THREE.BoxGeometry(0.14, 0.86, 0.14), timberDarkMaterial, x, 0.55, z);
    }
    addMesh(root, new THREE.BoxGeometry(0.12, 0.1, 0.86), timberDarkMaterial, x, 0.34, 0.02);
  }
  addMesh(root, new THREE.BoxGeometry(2.32, 0.08, 0.94), timberDarkMaterial, 0, 0.36, 0.02);
  for (const z of [-0.3, 0.02, 0.34]) {
    addMesh(root, new THREE.BoxGeometry(2.46, 0.12, 0.3), timberMaterial, 0, 1.0, z);
  }
  for (const z of [-0.5, 0.52]) {
    addMesh(root, new THREE.BoxGeometry(2.5, 0.12, 0.12), timberDarkMaterial, 0, 0.88, z);
  }

  // Low back rail and a sloped cloth awning on two carved posts.
  for (const x of [-1.18, 1.18]) {
    addMesh(root, new THREE.CylinderGeometry(0.07, 0.085, 2.45, 8), timberMaterial, x, 1.38, -0.52);
    addMesh(root, new THREE.SphereGeometry(0.1, 8, 6), brassMaterial, x, 2.63, -0.52);
  }
  addMesh(root, new THREE.BoxGeometry(2.55, 0.1, 0.1), timberDarkMaterial, 0, 2.42, -0.52);
  const awning = addMesh(root, new THREE.BoxGeometry(2.75, 0.06, 1.55), clothMaterial, 0, 2.55, -0.05);
  awning.rotation.x = 0.16;
  const awningStripe = addMesh(root, new THREE.BoxGeometry(2.76, 0.065, 0.12), clothTrimMaterial, 0, 2.4, 0.68, false);
  awningStripe.rotation.x = 0.16;

  // Tool rack on the back rail.
  addMesh(root, new THREE.BoxGeometry(1.9, 0.08, 0.08), timberMaterial, 0, 1.72, -0.5);
  for (const [x, len, angle] of [
    [-0.62, 0.5, 0.06],
    [-0.18, 0.62, -0.08],
    [0.34, 0.45, 0.04],
  ] as const) {
    const tool = new THREE.Group();
    tool.position.set(x, 1.66, -0.42);
    tool.rotation.z = angle;
    addMesh(tool, new THREE.CylinderGeometry(0.025, 0.032, len, 6), timberMaterial, 0, -len / 2, 0);
    addMesh(tool, new THREE.BoxGeometry(0.16, 0.1, 0.08), ironMaterial, 0, -len - 0.02, 0);
    root.add(tool);
  }

  // Small star-iron anvil at the left end of the bench.
  addMesh(root, new THREE.BoxGeometry(0.4, 0.18, 0.28), ironMaterial, -0.82, 1.15, 0.06);
  addMesh(root, new THREE.BoxGeometry(0.24, 0.12, 0.18), ironMaterial, -0.82, 1.29, 0.06);
  const horn = addMesh(root, new THREE.ConeGeometry(0.11, 0.34, 8), ironMaterial, -0.53, 1.29, 0.06);
  horn.rotation.z = -Math.PI / 2;

  // Alchemical burner with ember glow and a real light source.
  const burnerBase = addMesh(root, new THREE.CylinderGeometry(0.18, 0.22, 0.08, 10), ironMaterial, 0.36, 1.1, 0.1);
  void burnerBase;
  addMesh(root, new THREE.TorusGeometry(0.17, 0.035, 6, 14), brassMaterial, 0.36, 1.14, 0.1, false).rotation.x = Math.PI / 2;
  const ember = addMesh(root, new THREE.SphereGeometry(0.115, 10, 8), emberMaterial, 0.36, 1.2, 0.1, false);
  ember.userData.noBake = true;
  ember.scale.set(1, 0.62, 1);
  const glowTex = createGlowTexture();
  const burnerGlowMat = new THREE.SpriteMaterial({ map: glowTex, color: '#72e6d6', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const burnerGlow = new THREE.Sprite(burnerGlowMat);
  burnerGlow.position.set(0.36, 1.3, 0.1);
  burnerGlow.scale.setScalar(1.15);
  root.add(burnerGlow);
  const burnerLight = new THREE.PointLight(0x6fe2d2, 5.5, 6.5, 2);
  burnerLight.position.set(0.36, 1.5, 0.1);
  root.add(burnerLight);

  // Glass reagent bottles and stacked blueprint scrolls.
  for (const [x, z, h] of [
    [0.72, -0.18, 0.28],
    [0.84, 0.08, 0.22],
    [0.62, 0.2, 0.19],
  ] as const) {
    addMesh(root, new THREE.CylinderGeometry(0.055, 0.065, h, 8), bottleGlassMaterial, x, 1.07 + h / 2, z, false);
    addMesh(root, new THREE.CylinderGeometry(0.028, 0.028, 0.06, 8), brassMaterial, x, 1.1 + h, z, false);
  }
  for (let i = 0; i < 3; i += 1) {
    const scroll = addMesh(root, new THREE.CylinderGeometry(0.045, 0.045, 0.55, 10), parchmentMaterial, -0.28 + i * 0.02, 1.1 + i * 0.075, 0.33 - i * 0.03, false);
    scroll.rotation.z = Math.PI / 2;
    scroll.rotation.y = 0.16 * i;
  }

  // Supply crate and barrel beside the bench.
  addMesh(root, new THREE.BoxGeometry(0.62, 0.55, 0.58), timberMaterial, 1.72, 0.43, 0.1);
  for (const y of [0.23, 0.62]) {
    addMesh(root, new THREE.BoxGeometry(0.66, 0.07, 0.62), brassMaterial, 1.72, y, 0.1, false);
  }
  const barrel = addMesh(root, new THREE.CylinderGeometry(0.28, 0.3, 0.68, 12), timberDarkMaterial, -1.62, 0.5, -0.15);
  barrel.rotation.z = 0.05;
  addMesh(root, new THREE.TorusGeometry(0.295, 0.025, 5, 14), ironMaterial, -1.62, 0.35, -0.15, false).rotation.x = Math.PI / 2;
  addMesh(root, new THREE.TorusGeometry(0.285, 0.025, 5, 14), ironMaterial, -1.62, 0.65, -0.15, false).rotation.x = Math.PI / 2;

  // Hanging wrought star emblem.
  const emblemRing = addMesh(root, new THREE.TorusGeometry(0.19, 0.028, 6, 16), brassMaterial, 1.18, 2.2, 0.1, false);
  emblemRing.rotation.y = Math.PI / 2;
  const star = addMesh(root, new THREE.OctahedronGeometry(0.095, 0), emberMaterial, 1.18, 2.2, 0.1, false);
  star.userData.noBake = true;
  star.rotation.y = Math.PI / 2;
  star.scale.set(0.55, 1, 1);

  bakeStaticGroup(root);

  colliders.push({ kind: 'box', x: definition.x, z: definition.z, halfX: 1.42, halfZ: 0.66 });
  colliders.push({ kind: 'circle', x: definition.x + 1.72 * Math.cos(definition.yaw), z: definition.z - 1.72 * Math.sin(definition.yaw), radius: 0.42 });

  return {
    root,
    update(time: number) {
      const pulse = 0.5 + Math.sin(time * 3.2) * 0.12;
      burnerGlowMat.opacity = 0.4 + pulse * 0.2;
      burnerLight.intensity = 4.8 + Math.sin(time * 4.1) * 1.1;
      ember.scale.setScalar(1 + Math.sin(time * 5.2) * 0.04);
      ember.scale.y *= 0.62;
      star.rotation.x = Math.sin(time * 0.9) * 0.15;
    },
  };
}

function buildRestSite(definition: StationDefinition, scene: THREE.Scene, colliders: Collider[]): {
  root: THREE.Group;
  light: THREE.PointLight;
  flames: THREE.Mesh[];
  glowMat: THREE.SpriteMaterial;
  update(time: number, resting: boolean): void;
} {
  const root = new THREE.Group();
  root.name = 'station-rest';
  root.position.set(definition.x, terrainHeightAt(definition.x, definition.z), definition.z);
  root.rotation.y = definition.yaw;
  scene.add(root);

  // Flagstone apron around the fire.
  addMesh(root, new THREE.CylinderGeometry(1.42, 1.5, 0.12, 20), paleStoneMaterial, 0, 0.06, 0, false);
  addMesh(root, new THREE.CylinderGeometry(0.86, 0.92, 0.05, 18), ashMaterial, 0, 0.13, 0, false);

  // Ring of firestones.
  const stoneGeo = new THREE.DodecahedronGeometry(0.16, 0);
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2;
    const stone = addMesh(root, stoneGeo, i % 2 === 0 ? stoneMaterial : paleStoneMaterial, Math.cos(angle) * 0.68, 0.18 + (i % 3) * 0.015, Math.sin(angle) * 0.68);
    stone.scale.set(1.1, 0.72, 0.95);
    stone.rotation.set(i * 0.3, angle, i * 0.14);
  }

  // Charred logs crossed in the firepit.
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + 0.35;
    const log = addMesh(root, new THREE.CylinderGeometry(0.075, 0.09, 0.92, 7), timberDarkMaterial, Math.cos(angle) * 0.1, 0.22, Math.sin(angle) * 0.1);
    log.rotation.z = Math.PI / 2 - 0.12;
    log.rotation.y = -angle;
  }

  // Layered flame cones and glow sprite.
  const flameSpecs: [number, number, number, number, THREE.Material, number][] = [
    [0, 0.52, 0, 0.24, flameOuterMaterial, 0.92],
    [0.07, 0.56, 0.03, 0.17, flameMidMaterial, 0.75],
    [-0.06, 0.5, -0.04, 0.14, flameMidMaterial, 0.68],
    [0, 0.46, 0, 0.12, flameInnerMaterial, 0.72],
  ];
  const flames: THREE.Mesh[] = [];
  flameSpecs.forEach(([x, y, z, height, material, radius], index) => {
    const flame = addMesh(root, new THREE.ConeGeometry(radius, height, 7), material, x, y, z, false);
    flame.userData.noBake = true;
    flame.userData.phase = index * 1.37;
    flame.userData.baseY = y;
    flames.push(flame);
  });

  const glowTexture = createGlowTexture();
  const glowMat = new THREE.SpriteMaterial({ map: glowTexture, color: '#ffb45e', transparent: true, opacity: 0.62, depthWrite: false, blending: THREE.AdditiveBlending });
  const glow = new THREE.Sprite(glowMat);
  glow.position.set(0, 0.62, 0);
  glow.scale.setScalar(2.35);
  root.add(glow);

  const light = new THREE.PointLight(0xffad5e, 13, 13, 2);
  light.position.set(0, 1.15, 0);
  root.add(light);

  // Iron tripod and hanging kettle.
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2 + 0.4;
    const rod = addMesh(root, new THREE.CylinderGeometry(0.026, 0.034, 1.72, 6), ironMaterial, Math.cos(angle) * 0.34, 0.86, Math.sin(angle) * 0.34);
    rod.rotation.z = Math.cos(angle) * 0.36;
    rod.rotation.x = -Math.sin(angle) * 0.36;
  }
  addMesh(root, new THREE.TorusGeometry(0.12, 0.022, 6, 14), ironMaterial, 0, 1.56, 0, false);
  addMesh(root, new THREE.SphereGeometry(0.17, 10, 8), ironMaterial, 0, 1.02, 0);
  const spout = addMesh(root, new THREE.CylinderGeometry(0.03, 0.045, 0.22, 6), ironMaterial, 0.18, 1.04, 0);
  spout.rotation.z = -0.85;

  // Carved log bench with folded blanket and cushion to the fire's side.
  const benchGroup = new THREE.Group();
  benchGroup.position.set(1.56, 0, 0.52);
  benchGroup.rotation.y = -0.38;
  const seat = addMesh(benchGroup, new THREE.CylinderGeometry(0.27, 0.3, 1.62, 10), timberMaterial, 0, 0.38, 0);
  seat.rotation.z = Math.PI / 2;
  for (const x of [-0.55, 0.55]) {
    addMesh(benchGroup, new THREE.BoxGeometry(0.16, 0.32, 0.46), timberDarkMaterial, x, 0.16, 0);
  }
  const blanket = addMesh(benchGroup, new THREE.BoxGeometry(0.54, 0.07, 0.44), clothMaterial, -0.36, 0.58, 0);
  blanket.rotation.y = 0.12;
  const cushion = addMesh(benchGroup, new THREE.SphereGeometry(0.23, 10, 8), clothTrimMaterial, 0.36, 0.62, 0);
  cushion.scale.set(1.25, 0.32, 1);
  root.add(benchGroup);

  // Warm lantern post marking the rest site.
  addMesh(root, new THREE.CylinderGeometry(0.055, 0.075, 1.65, 7), timberDarkMaterial, -1.2, 0.82, -0.45);
  addMesh(root, new THREE.BoxGeometry(0.42, 0.06, 0.06), timberDarkMaterial, -1.02, 1.62, -0.45);
  const lantern = addMesh(root, new THREE.CylinderGeometry(0.1, 0.12, 0.26, 8), emberMaterial, -0.82, 1.45, -0.45, false);

  // Small woodpile.
  for (let i = 0; i < 5; i += 1) {
    const log = addMesh(root, new THREE.CylinderGeometry(0.075, 0.08, 0.62, 7), timberMaterial, 0.72 + (i % 2) * 0.15, 0.23 + Math.floor(i / 2) * 0.135, -0.9);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = 0.15 * i;
  }
  void lantern;
  bakeStaticGroup(root);

  colliders.push({ kind: 'circle', x: definition.x, z: definition.z, radius: 0.86 });

  return {
    root,
    light,
    flames,
    glowMat,
    update(time: number, resting: boolean) {
      const boost = resting ? 1.35 : 1;
      const flicker = 0.86 + Math.sin(time * 9.3) * 0.08 + Math.sin(time * 17.1) * 0.05;
      light.intensity = 12.5 * flicker * boost;
      glowMat.opacity = (0.52 + Math.sin(time * 6.4) * 0.07) * boost;
      for (const flame of flames) {
        const phase = (flame.userData.phase as number) ?? 0;
        const stretch = 0.88 + Math.sin(time * 11.2 + phase) * 0.13 + Math.sin(time * 23.7 + phase * 2) * 0.04;
        flame.scale.set(0.86 + Math.sin(time * 8.1 + phase) * 0.12, stretch * boost, 0.86 + Math.cos(time * 7.3 + phase) * 0.12);
        flame.position.x = Math.sin(time * 3.1 + phase) * 0.025;
        flame.position.y = (flame.userData.baseY as number) + Math.sin(time * 5.7 + phase) * 0.02;
      }
    },
  };
}

export function createLifeStations(scene: THREE.Scene, colliders: Collider[], ecs: EcsWorld): LifeStationsSystem {
  const group = new THREE.Group();
  group.name = 'life-stations';
  scene.add(group);

  const workbenchDef = LIFE_STATIONS.find((station) => station.kind === 'workbench');
  const restDef = LIFE_STATIONS.find((station) => station.kind === 'rest');
  const workbench = workbenchDef ? buildWorkbench(workbenchDef, scene, colliders) : null;
  const rest = restDef ? buildRestSite(restDef, scene, colliders) : null;

  for (const definition of LIFE_STATIONS) {
    const y = terrainHeightAt(definition.x, definition.z);
    const entityId = ecs.createEntity();
    ecs.addComponent(entityId, 'transform', { x: definition.x, y, z: definition.z, yaw: definition.yaw });
    ecs.addComponent(entityId, 'station', { id: definition.id, kind: definition.kind, name: definition.name });
  }

  const system: LifeStationsSystem = {
    group,
    update(time, _dt, resting) {
      workbench?.update(time);
      rest?.update(time, resting);
    },
    getStations() {
      return LIFE_STATIONS;
    },
  };
  return system;
}