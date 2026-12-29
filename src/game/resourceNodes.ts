import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Collider } from '../core/collision';
import type { EcsWorld } from '../core/ecs';
import {
  RESOURCE_NODES,
  getNodeRespawnRemainingMs,
  isResourceNodeReady,
  type ResourceNodeDefinition,
  type ResourceKind,
} from './lifeData';
import { terrainHeightAt } from './terrain';
import { createGlowTexture } from './textures';

export interface ResourceNodeView {
  id: string;
  kind: ResourceKind;
  name: string;
  itemId: string;
  x: number;
  y: number;
  z: number;
  ready: boolean;
  readyAt: number | null;
  remainingSeconds: number;
  gatherTime: number;
  yieldCount: number;
  interactRadius: number;
}

export interface ResourceNodeSystem {
  group: THREE.Group;
  update(time: number, dt: number, depletedNodes: Readonly<Record<string, number>>, now: number): void;
  getNodes(): ResourceNodeView[];
  getNode(id: string): ResourceNodeView | null;
}

interface NodeVisual {
  def: ResourceNodeDefinition;
  root: THREE.Group;
  readyGroup: THREE.Group;
  depletedGroup: THREE.Group;
  halo: THREE.Mesh;
  haloMaterial: THREE.MeshBasicMaterial;
  glowMaterials: THREE.SpriteMaterial[];
  idPrefix: string;
  ease: number;
  wasReady: boolean;
}

interface NodeRuntime {
  ready: boolean;
  readyAt: number | null;
}

const herbStemMaterial = new THREE.MeshStandardMaterial({ color: '#3d7a65', roughness: 0.82 });
const herbLeafMaterial = new THREE.MeshStandardMaterial({ color: '#5da98b', roughness: 0.7 });
const herbPetalMaterial = new THREE.MeshStandardMaterial({
  color: '#d7fff4',
  emissive: '#58d8c4',
  emissiveIntensity: 1.35,
  roughness: 0.3,
});
const herbCoreMaterial = new THREE.MeshStandardMaterial({
  color: '#fff4c8',
  emissive: '#ffd979',
  emissiveIntensity: 1.8,
  roughness: 0.2,
});
const rockMaterial = new THREE.MeshStandardMaterial({ color: '#4c5558', roughness: 0.9, metalness: 0.08 });
const rockDarkMaterial = new THREE.MeshStandardMaterial({ color: '#343c40', roughness: 0.94 });
const oreCrystalMaterial = new THREE.MeshStandardMaterial({
  color: '#b9e7f2',
  emissive: '#58c8e6',
  emissiveIntensity: 1.25,
  roughness: 0.16,
  metalness: 0.35,
});
const barkMaterial = new THREE.MeshStandardMaterial({ color: '#6c5a4a', roughness: 0.86 });
const barkFrostMaterial = new THREE.MeshStandardMaterial({ color: '#b7c9d1', roughness: 0.55, metalness: 0.08 });
const frostLeafMaterial = new THREE.MeshStandardMaterial({
  color: '#9ec9d4',
  emissive: '#2e6d80',
  emissiveIntensity: 0.42,
  roughness: 0.52,
});
const stumpMaterial = new THREE.MeshStandardMaterial({ color: '#4a3d33', roughness: 0.92 });
const cutRingMaterial = new THREE.MeshStandardMaterial({ color: '#c7a77a', roughness: 0.82 });

function deterministicAngle(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 360;
  return (hash / 360) * Math.PI * 2;
}

/**
 * Collapses a static group into one mesh per (material, shadow-flag) bucket.
 * Resource nodes are built from dozens of tiny primitives; baking keeps each
 * node around 4–7 draw calls instead of 15–25 without changing its silhouette.
 */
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

function mesh(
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
  return result;
}

function buildHerb(glowTexture: THREE.Texture): { ready: THREE.Group; depleted: THREE.Group; glowMaterials: THREE.SpriteMaterial[] } {
  const ready = new THREE.Group();
  const glowMaterials: THREE.SpriteMaterial[] = [];

  // Soft moonlight leaf rosette.
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2 + 0.3;
    const leaf = mesh(new THREE.SphereGeometry(0.13, 7, 5), herbLeafMaterial, Math.cos(angle) * 0.24, 0.08, Math.sin(angle) * 0.24);
    leaf.scale.set(1.25, 0.28, 0.52);
    leaf.rotation.y = -angle;
    leaf.rotation.z = 0.22;
    ready.add(leaf);
  }

  const flowerOffsets: [number, number, number][] = [
    [0, 0.78, 0],
    [0.26, 0.58, 0.16],
    [-0.22, 0.62, 0.2],
    [0.1, 0.54, -0.26],
    [-0.16, 0.48, -0.2],
  ];
  flowerOffsets.forEach(([fx, fy, fz], index) => {
    const stalk = mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.68 + (index % 2) * 0.08, 6), herbStemMaterial, fx * 0.45, fy * 0.5, fz * 0.45);
    stalk.rotation.z = -fx * 0.55;
    stalk.rotation.x = fz * 0.55;
    ready.add(stalk);

    const flower = new THREE.Group();
    flower.position.set(fx, fy, fz);
    // Five-pointed star blossom built from two crossed petals + glowing core.
    for (let p = 0; p < 2; p += 1) {
      const petals = mesh(new THREE.OctahedronGeometry(0.135, 0), herbPetalMaterial, 0, 0, 0, false);
      petals.scale.set(1, 0.24, 1);
      petals.rotation.y = p * (Math.PI / 2);
      flower.add(petals);
    }
    const core = mesh(new THREE.SphereGeometry(0.052, 8, 6), herbCoreMaterial, 0, 0.025, 0, false);
    flower.add(core);
    ready.add(flower);
  });

  const glowMaterial = new THREE.SpriteMaterial({
    map: glowTexture,
    color: '#7ef0dd',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glow = new THREE.Sprite(glowMaterial);
  glow.position.set(0, 0.46, 0);
  glow.scale.setScalar(1.35);
  ready.add(glow);
  glowMaterials.push(glowMaterial);

  // Depleted state: low cut stems and a few dull leaves.
  const depleted = new THREE.Group();
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + 0.7;
    const stub = mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.14, 5), herbStemMaterial, Math.cos(angle) * 0.16, 0.07, Math.sin(angle) * 0.16);
    stub.rotation.z = Math.cos(angle) * 0.22;
    depleted.add(stub);
  }
  const droop = mesh(new THREE.SphereGeometry(0.11, 6, 4), herbLeafMaterial, 0.1, 0.04, -0.08);
  droop.scale.set(1.2, 0.2, 0.5);
  droop.rotation.z = 0.12;
  depleted.add(droop);
  return { ready, depleted, glowMaterials };
}

function buildOre(glowTexture: THREE.Texture): { ready: THREE.Group; depleted: THREE.Group; glowMaterials: THREE.SpriteMaterial[] } {
  const base = new THREE.Group();
  const rockGeometry = new THREE.DodecahedronGeometry(0.34, 0);
  const placements: [number, number, number, number][] = [
    [0, 0.2, 0, 1.05],
    [0.32, 0.13, 0.12, 0.78],
    [-0.28, 0.14, 0.16, 0.72],
    [0.06, 0.1, -0.3, 0.68],
    [-0.16, 0.08, -0.24, 0.5],
  ];
  placements.forEach(([x, y, z, scale], index) => {
    const rock = mesh(rockGeometry, index % 2 === 0 ? rockMaterial : rockDarkMaterial, x, y, z);
    rock.scale.set(scale, scale * 0.72, scale);
    rock.rotation.set(index * 0.35, index * 0.8, index * 0.21);
    base.add(rock);
  });

  const ready = new THREE.Group();
  ready.add(base.clone());
  const crystalGeometry = new THREE.ConeGeometry(0.095, 0.52, 5);
  crystalGeometry.translate(0, 0.26, 0);
  const crystals: [number, number, number, number, number, number][] = [
    [0.02, 0.42, 0, 1.1, 0.05, -0.08],
    [0.2, 0.34, 0.12, 0.8, 0.15, 0.42],
    [-0.18, 0.36, 0.08, 0.85, -0.28, -0.22],
    [0.06, 0.32, -0.22, 0.72, 0.24, 0.3],
    [-0.2, 0.26, -0.14, 0.62, -0.35, 0.18],
  ];
  crystals.forEach(([x, y, z, scale, tiltZ, tiltX]) => {
    const crystal = mesh(crystalGeometry, oreCrystalMaterial, x, y, z, false);
    crystal.scale.setScalar(scale);
    crystal.rotation.z = tiltZ;
    crystal.rotation.x = tiltX;
    ready.add(crystal);
  });
  const glowMaterial = new THREE.SpriteMaterial({
    map: glowTexture,
    color: '#7ddcf5',
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glow = new THREE.Sprite(glowMaterial);
  glow.position.set(0, 0.55, 0);
  glow.scale.setScalar(1.7);
  ready.add(glow);

  const depleted = new THREE.Group();
  depleted.add(base.clone());
  // Dull, snapped crystal stubs mark the mined seam.
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2 + 0.5;
    const stub = mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.13, 5), rockDarkMaterial, Math.cos(angle) * 0.18, 0.36, Math.sin(angle) * 0.18);
    stub.rotation.z = Math.cos(angle) * 0.25;
    depleted.add(stub);
  }
  return { ready, depleted, glowMaterials: [glowMaterial] };
}

function buildWood(glowTexture: THREE.Texture): { ready: THREE.Group; depleted: THREE.Group; glowMaterials: THREE.SpriteMaterial[] } {
  const ready = new THREE.Group();
  const trunk = mesh(new THREE.CylinderGeometry(0.16, 0.27, 2.05, 8), barkMaterial, 0, 1.02, 0);
  ready.add(trunk);
  // Frost rings wrapping the trunk.
  for (const y of [0.55, 1.15, 1.62]) {
    const band = mesh(new THREE.TorusGeometry(0.22 - (y - 0.55) * 0.035, 0.028, 5, 10), barkFrostMaterial, 0, y, 0, false);
    band.rotation.x = Math.PI / 2;
    ready.add(band);
  }

  const branchSpecs: [number, number, number, number, number][] = [
    [0.42, 1.5, 0.08, 1.05, 0.55],
    [-0.38, 1.72, -0.06, 1.0, -0.6],
    [0.06, 1.88, 0.3, 1.15, 0.28],
  ];
  branchSpecs.forEach(([bx, by, bz, len, tilt], index) => {
    const branch = mesh(new THREE.CylinderGeometry(0.035, 0.075, len, 6), barkMaterial, bx * 0.55, by, bz * 0.55);
    branch.rotation.z = tilt * 0.55;
    branch.rotation.x = index === 2 ? -0.25 : 0.12;
    ready.add(branch);

    const crown = mesh(new THREE.IcosahedronGeometry(0.34, 0), frostLeafMaterial, bx, by + 0.24, bz, false);
    crown.scale.set(1.15, 0.62, 1.0);
    crown.rotation.y = index * 1.1;
    ready.add(crown);

    // Hanging frost shard.
    const shard = mesh(new THREE.ConeGeometry(0.055, 0.2, 5), oreCrystalMaterial, bx * 1.08, by - 0.08, bz * 1.08, false);
    shard.rotation.x = Math.PI;
    ready.add(shard);
  });

  const glowMaterial = new THREE.SpriteMaterial({
    map: glowTexture,
    color: '#b7dff2',
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glow = new THREE.Sprite(glowMaterial);
  glow.position.set(0, 1.35, 0);
  glow.scale.setScalar(2.3);
  ready.add(glow);

  const depleted = new THREE.Group();
  const stump = mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.42, 8), stumpMaterial, 0, 0.21, 0);
  depleted.add(stump);
  const cut = mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.025, 8), cutRingMaterial, 0, 0.43, 0, false);
  depleted.add(cut);
  // Exposed roots.
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + 0.25;
    const root = mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.36, 5), stumpMaterial, Math.cos(angle) * 0.27, 0.1, Math.sin(angle) * 0.27);
    root.rotation.z = Math.PI / 2 - 0.35;
    root.rotation.y = -angle;
    depleted.add(root);
  }
  return { ready, depleted, glowMaterials: [glowMaterial] };
}

function buildNodeVisual(def: ResourceNodeDefinition, glowTexture: THREE.Texture, timeOffset: number): NodeVisual {
  const root = new THREE.Group();
  root.name = `resource-${def.id}`;
  const x = def.x;
  const z = def.z;
  const y = terrainHeightAt(x, z);
  root.position.set(x, y, z);
  root.rotation.y = deterministicAngle(def.id) * 0.08;

  const built =
    def.kind === 'herb'
      ? buildHerb(glowTexture)
      : def.kind === 'ore'
        ? buildOre(glowTexture)
        : buildWood(glowTexture);

  const readyGroup = built.ready;
  const depletedGroup = built.depleted;
  // Bake each state into a handful of per-material meshes (sprites stay separate
  // because their opacity is animated independently).
  bakeStaticGroup(readyGroup);
  bakeStaticGroup(depletedGroup);
  // Each visual gets its own geometry transform only via group scale, so
  // build clones share nothing mutable between nodes.
  readyGroup.name = `${def.id}-ready`;
  depletedGroup.name = `${def.id}-depleted`;
  root.add(readyGroup);
  root.add(depletedGroup);

  // Ground halo marks the gatherable footprint without relying on UI markers.
  const haloMaterial = new THREE.MeshBasicMaterial({
    color: def.kind === 'herb' ? '#7fe6d3' : def.kind === 'ore' ? '#8fd9f2' : '#c7e2ee',
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 28), haloMaterial);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.045;
  halo.renderOrder = 2;
  root.add(halo);

  const visual: NodeVisual = {
    def,
    root,
    readyGroup,
    depletedGroup,
    halo,
    haloMaterial,
    glowMaterials: built.glowMaterials,
    idPrefix: def.id,
    ease: 1,
    wasReady: true,
  };
  // Time offsets are stored on group userData for deterministic sway animation.
  root.userData.timeOffset = timeOffset;
  return visual;
}

export function createResourceNodeSystem(
  scene: THREE.Scene,
  colliders: Collider[],
  ecs: EcsWorld,
): ResourceNodeSystem {
  const group = new THREE.Group();
  group.name = 'resource-nodes';
  scene.add(group);

  const glowTexture = createGlowTexture();
  const visuals: NodeVisual[] = [];
  const runtimes = new Map<string, NodeRuntime>();
  const renderedParent = new THREE.Group();
  for (const def of RESOURCE_NODES) {
    const visual = buildNodeVisual(def, glowTexture, visuals.length * 0.37);
    renderedParent.add(visual.root);
    visual.readyGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.castShadow = m.castShadow !== false;
      }
    });
    visuals.push(visual);
    colliders.push({ kind: 'circle', x: def.x, z: def.z, radius: def.colliderRadius });

    const runtime: NodeRuntime = { ready: true, readyAt: null };
    runtimes.set(def.id, runtime);
    const entityId = ecs.createEntity();
    ecs.addComponent(entityId, 'transform', { x: def.x, y: visual.root.position.y, z: def.z, yaw: 0 });
    ecs.addComponent(entityId, 'resource', { id: def.id, kind: def.kind, itemId: def.itemId, ready: runtime.ready });
    (visual as NodeVisual & { entityId: number }).entityId = entityId;
  }
  group.add(renderedParent);

  const snapshot: ResourceNodeView[] = visuals.map((visual) => ({
    id: visual.def.id,
    kind: visual.def.kind,
    name: visual.def.name,
    itemId: visual.def.itemId,
    x: visual.def.x,
    y: visual.root.position.y,
    z: visual.def.z,
    ready: true,
    readyAt: null,
    remainingSeconds: 0,
    gatherTime: visual.def.gatherTime,
    yieldCount: visual.def.yieldCount,
    interactRadius: visual.def.interactRadius,
  }));

  const system: ResourceNodeSystem = {
    group,
    update(time, dt, depletedNodes, now) {
      const safeDt = Math.min(Math.max(dt, 0), 0.05);
      for (let i = 0; i < visuals.length; i += 1) {
        const visual = visuals[i]!;
        const def = visual.def;
        const runtime = runtimes.get(def.id)!;
        const ready = isResourceNodeReady(depletedNodes, def.id, now);
        const readyAt = typeof depletedNodes[def.id] === 'number' && depletedNodes[def.id]! > now ? depletedNodes[def.id]! : null;
        // "Ready" ease 0..1 controls model blend; depleted eases down faster so
        // feedback is immediate when the harvest finishes.
        const target = ready ? 1 : 0;
        const speed = ready ? 2.8 : 6.5;
        visual.ease += (target - visual.ease) * Math.min(1, safeDt * speed);
        const ease = THREE.MathUtils.clamp(visual.ease, 0, 1);
        const offset = (visual.root.userData.timeOffset as number) ?? 0;

        visual.readyGroup.visible = ease > 0.02;
        visual.depletedGroup.visible = ease < 0.98;
        const scale = 0.32 + 0.68 * ease;
        visual.readyGroup.scale.setScalar(scale);
        visual.readyGroup.position.y = (1 - ease) * -0.05;
        if (def.kind === 'herb') {
          visual.readyGroup.rotation.z = Math.sin(time * 1.55 + offset) * 0.045 * ease;
          visual.readyGroup.rotation.x = Math.cos(time * 1.25 + offset) * 0.03 * ease;
        } else if (def.kind === 'wood') {
          visual.readyGroup.rotation.z = Math.sin(time * 0.9 + offset) * 0.018 * ease;
        }
        for (const mat of visual.glowMaterials) {
          mat.opacity = ease * (def.kind === 'herb' ? 0.38 + Math.sin(time * 2.3 + offset) * 0.12 : 0.28 + Math.sin(time * 1.7 + offset) * 0.08);
        }
        visual.halo.visible = ready;
        if (ready) {
          visual.haloMaterial.opacity = 0.16 + Math.sin(time * 2.1 + offset) * 0.07;
          visual.halo.scale.setScalar(1 + Math.sin(time * 1.4 + offset) * 0.08);
        }
        if (ready && !visual.wasReady) {
          // Soft pop when regrowth completes.
          visual.halo.scale.setScalar(1.45);
        }
        visual.wasReady = ready;

        runtime.ready = ready;
        runtime.readyAt = readyAt;
        const entry = snapshot[i]!;
        entry.ready = ready;
        entry.readyAt = readyAt;
        entry.remainingSeconds = Math.ceil(getNodeRespawnRemainingMs(depletedNodes, def.id, now) / 1000);
        const entityId = (visual as NodeVisual & { entityId: number }).entityId;
        const resourceComponent = ecs.getComponent<{ ready: boolean; itemId: string }>(entityId, 'resource');
        if (resourceComponent) {
          resourceComponent.ready = ready;
          resourceComponent.itemId = def.itemId;
        }
      }
    },
    getNodes() {
      return snapshot.map((entry) => ({ ...entry, readyAt: entry.ready ? null : entry.readyAt }));
    },
    getNode(id) {
      const index = visuals.findIndex((visual) => visual.def.id === id);
      if (index < 0) return null;
      return { ...snapshot[index]! };
    },
  };
  return system;
}
