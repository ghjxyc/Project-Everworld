import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng, fbm2D } from '../core/math';
import type { Collider } from '../core/collision';
import type { CanopyObstacle } from './camera';
import {
  ASTRAL_GATE,
  BEACONS,
  BRIDGE,
  OBSERVATORY,
  PAVILION,
  PLAYABLE_RADIUS,
  START_POSITION,
  WATER_LEVEL,
  WETLAND_BOUNDS,
  WETLAND_DECKS,
  WETLAND_SPOTS,
  WORLD_RADIUS,
} from './config';
import { distanceToPath, terrainHeightAt, terrainSlopeAt } from './terrain';

function makeColor(hex: string, shade = 1): THREE.Color {
  return new THREE.Color(hex).multiplyScalar(shade);
}

function colorize(geometry: THREE.BufferGeometry, color: THREE.Color, shadeBottom = 0.72, shadeTop = 1.14): THREE.BufferGeometry {
  const output = geometry.index ? geometry.toNonIndexed() : geometry;
  if (output.getAttribute('uv')) output.deleteAttribute('uv');
  if (!output.getAttribute('normal')) output.computeVertexNormals();
  const position = output.getAttribute('position');
  if (!position) throw new Error('Colored geometry is missing a position attribute.');
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const span = Math.max(maxY - minY, 0.001);
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const normalizedY = (position.getY(i) - minY) / span;
    const shade = shadeBottom + (shadeTop - shadeBottom) * normalizedY;
    colors[i * 3] = color.r * shade;
    colors[i * 3 + 1] = color.g * shade;
    colors[i * 3 + 2] = color.b * shade;
  }
  output.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return output;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  if (!merged) throw new Error('Unable to merge procedural geometry parts.');
  merged.computeBoundingSphere();
  return merged;
}

function distortGeometry(geometry: THREE.BufferGeometry, seed: number, amount: number): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const rng = createRng(seed);
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const scale = 1 + (rng() - 0.5) * amount * 2;
    position.setXYZ(i, x * scale, y * scale * (0.88 + rng() * 0.18), z * scale);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function buildTreeGeometry(kind: 'ginkgo' | 'pine' | 'blossom'): THREE.BufferGeometry {
  const rng = createRng(kind === 'ginkgo' ? 101 : kind === 'pine' ? 202 : 303);
  const parts: THREE.BufferGeometry[] = [];
  const height = kind === 'ginkgo' ? 8.2 : kind === 'pine' ? 9.4 : 6.8;
  const trunkRadius = kind === 'pine' ? 0.3 : 0.36;

  // Phase 06-A: reduced radial/height segments on trees (ginkgo 1704→864 tris,
  // blossom 1536→784, pine 432→200) keep the silhouette while restoring
  // triangle-budget headroom in wetland combat where trees are drawn in both
  // the main and sun-shadow passes.
  const trunk = new THREE.CylinderGeometry(trunkRadius * 0.62, trunkRadius * 1.15, height, 6, 3);
  const trunkPosition = trunk.getAttribute('position');
  for (let i = 0; i < trunkPosition.count; i += 1) {
    const y = trunkPosition.getY(i) + height / 2;
    const t = y / height;
    trunkPosition.setX(i, trunkPosition.getX(i) + Math.sin(t * 2.4) * 0.22 * t);
    trunkPosition.setY(i, y);
  }
  trunk.computeVertexNormals();
  parts.push(colorize(trunk, makeColor('#5a4435'), 0.48, 0.95));

  const rootFlare = new THREE.ConeGeometry(trunkRadius * 1.75, 1.0, 6, 1);
  rootFlare.translate(0, 0.5, 0);
  parts.push(colorize(rootFlare, makeColor('#49372d'), 0.45, 0.85));

  const branchCount = kind === 'pine' ? 2 : 4;
  for (let i = 0; i < branchCount; i += 1) {
    const angle = (i / branchCount) * Math.PI * 2 + rng() * 0.8;
    const length = 1.8 + rng() * 1.4;
    const branch = new THREE.CylinderGeometry(0.07, 0.15, length, 5, 1);
    branch.translate(0, length / 2, 0);
    branch.rotateZ((0.55 + rng() * 0.3) * (i % 2 === 0 ? 1 : -1));
    branch.rotateY(angle);
    branch.translate(Math.sin(angle) * 0.15, height * (0.42 + rng() * 0.18), Math.cos(angle) * 0.15);
    parts.push(colorize(branch, makeColor('#5a4435'), 0.5, 0.86));
  }

  if (kind === 'pine') {
    const tiers = 6;
    for (let i = 0; i < tiers; i += 1) {
      const t = i / (tiers - 1);
      const radius = 2.9 * (1 - t * 0.78);
      const cone = new THREE.ConeGeometry(radius, 2.4 - t * 0.7, 8, 1);
      cone.translate((rng() - 0.5) * 0.35, 3.2 + t * 5.2, (rng() - 0.5) * 0.35);
      const green = makeColor(i % 2 === 0 ? '#28554f' : '#346a5e', 0.86 + t * 0.18);
      parts.push(colorize(cone, green, 0.62, 1.18));
    }
  } else {
    const blobCount = kind === 'ginkgo' ? 9 : 8;
    const baseColor = kind === 'ginkgo' ? '#c9953f' : '#dca7a1';
    const highlight = kind === 'ginkgo' ? '#e6bc5d' : '#f1c9bc';
    for (let i = 0; i < blobCount; i += 1) {
      const angle = (i / blobCount) * Math.PI * 2 + rng() * 0.9;
      const layer = i % 3;
      const spread = layer === 0 ? 2.2 : layer === 1 ? 1.55 : 0.85;
      const radius = (layer === 0 ? 1.85 : layer === 1 ? 1.65 : 1.32) * (0.85 + rng() * 0.28);
      const blob = new THREE.SphereGeometry(radius, 8, 6);
      distortGeometry(blob, 500 + i * 17 + (kind === 'ginkgo' ? 1 : 2), 0.12);
      blob.translate(
        Math.cos(angle) * spread,
        height * (0.7 + layer * 0.075) + (rng() - 0.5) * 0.4,
        Math.sin(angle) * spread * 0.82,
      );
      const tint = new THREE.Color(baseColor).lerp(new THREE.Color(highlight), rng() * 0.72);
      parts.push(colorize(blob, tint, 0.62, 1.18));
    }
  }

  return mergeParts(parts);
}

/** Below this local height a tree geometry is trunk/root only (no crown). */
const CANOPY_MIN_LOCAL_Y = 1.9;
/** Vertical slices sampled from the crown to build a camera-only obstacle. */
export const CANOPY_SLICE_COUNT = 6;

export interface CanopyProfile {
  minY: number;
  maxY: number;
  /** Max horizontal crown radius around each evenly spaced height slice. */
  radii: number[];
}

/**
 * EW-01: measure the crown of a tree geometry so the camera boom can treat it
 * as a real obstacle. The trunk is instanced together with the crown and the
 * gameplay collider only covers the trunk, so the crown silhouette is derived
 * from the rendered vertices instead of hand-tuned constants.
 */
export function measureCanopyProfile(geometry: THREE.BufferGeometry): CanopyProfile {
  const position = geometry.getAttribute('position');
  if (!position || position.count === 0) return { minY: 0, maxY: 0, radii: [] };
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    if (y < CANOPY_MIN_LOCAL_Y) continue;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minY) || !Number.isFinite(maxY) || maxY - minY < 0.01) {
    return { minY: 0, maxY: 0, radii: [] };
  }
  const radii = new Array<number>(CANOPY_SLICE_COUNT).fill(0);
  const step = (maxY - minY) / (CANOPY_SLICE_COUNT - 1);
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    if (y < CANOPY_MIN_LOCAL_Y) continue;
    const slice = Math.max(0, Math.min(CANOPY_SLICE_COUNT - 1, Math.round((y - minY) / step)));
    const radius = Math.hypot(x, z);
    if (radius > radii[slice]!) radii[slice] = radius;
  }
  return { minY, maxY, radii };
}

function createGrassGeometry(): THREE.BufferGeometry {  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const bladeAngles = [0, Math.PI / 3, (Math.PI * 2) / 3];

  for (const angle of bladeAngles) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const width = 0.062;
    const height = 0.38;
    const base = positions.length / 3;
    positions.push(-width * cos, 0, -width * sin);
    positions.push(width * cos, 0, width * sin);
    positions.push(0.065 * sin, height, -0.065 * cos);
    colors.push(0.3, 0.37, 0.22, 0.3, 0.37, 0.22, 0.74, 0.8, 0.5);
    indices.push(base, base + 1, base + 2);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createFlowerGeometry(petalColor: string, centerColor: string): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stem = new THREE.CylinderGeometry(0.012, 0.018, 0.34, 3, 1, true);
  stem.translate(0, 0.17, 0);
  parts.push(colorize(stem, makeColor('#496c46'), 0.7, 1.05));

  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    const petal = new THREE.SphereGeometry(0.075, 3, 2);
    petal.scale(1.15, 0.28, 0.62);
    petal.translate(Math.cos(angle) * 0.085, 0.36, Math.sin(angle) * 0.085);
    parts.push(colorize(petal, makeColor(petalColor), 0.86, 1.1));
  }

  const center = new THREE.SphereGeometry(0.05, 3, 2);
  center.translate(0, 0.37, 0);
  parts.push(colorize(center, makeColor(centerColor), 0.85, 1.1));
  return mergeParts(parts);
}

function createRockGeometry(seed: number): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, 9, 7);
  distortGeometry(geometry, seed, 0.22);
  geometry.scale(1.1, 0.68, 1);
  return colorize(geometry, makeColor('#777468'), 0.58, 1.1);
}

const WETLAND_FIREFLY_COUNT = 64;
const WETLAND_RIPPLE_COUNT = 4;

/** Phase 10-C: shared visual budget for wetland ecology across quality tiers. */
export function wetlandEcologyBudget(vegetationScale: number, nightFactor: number): {
  fireflies: number;
  fireflyOpacity: number;
  ripples: number;
} {
  const veg = Math.max(0.2, Math.min(1, Number.isFinite(vegetationScale) ? vegetationScale : 1));
  const night = Math.max(0, Math.min(1, Number.isFinite(nightFactor) ? nightFactor : 0));
  const fireflyOpacity = Math.max(0, Math.min(0.9, (night - 0.18) * 1.35));
  const fireflies = fireflyOpacity > 0.01 ? Math.round(WETLAND_FIREFLY_COUNT * veg) : 0;
  const ripples = veg >= 0.95 ? WETLAND_RIPPLE_COUNT : veg >= 0.62 ? 3 : 2;
  return { fireflies, fireflyOpacity, ripples };
}

export interface NatureSystem {
  update(time: number, focusX?: number, focusZ?: number, nightFactor?: number): void;
  /**
   * Phase 05-B: swap the instanced wetland reed geometry/material for the
   * original GLB clump. Keeps all 680 instance matrices and the Phase 05-A
   * near-range shadow hysteresis. Returns false (and keeps procedural reeds)
   * if the geometry is unusable.
   */
  applyReedAsset(geometry: THREE.BufferGeometry, material: THREE.Material): boolean;
  /** Phase 08-B: real tier application — instanced vegetation counts + reed LOD shadow distance. */
  applyQualitySettings(settings: { vegetationScale: number; lodBias: number }): void;
  getDebugState(): {
    wetlandReedsCastShadow: boolean;
    wetlandReedInstances: number;
    wetlandSedgeInstances: number;
    reedSource: 'procedural' | 'glb';
    reedTrianglesPerClump: number;
    reedShadowProxy: boolean;
    reedShadowTrianglesPerClump: number;
    vegetationScale: number;
    lodBias: number;
    activeWetlandReeds: number;
    activeWetlandSedge: number;
    activeGrass: number;
    activeTrees: number;
    reedShadowShowDistance: number;
    wetlandEcology: {
      reedWind: boolean;
      sedgeCount: number;
      fireflies: number;
      firefliesVisible: boolean;
      ripplesVisible: number;
    };
  };
}

export function createNature(
  scene: THREE.Scene,
  colliders: Collider[],
  cameraObstacles?: CanopyObstacle[],
): NatureSystem {
  const rng = createRng(42077);
  const dummy = new THREE.Object3D();
  const windUniform = { value: 0 };
  // Phase 10-C: directional reed sway shares the existing wind clock; also
  // re-applied to the swapped-in GLB reed material.
  const applyReedWind = (material: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windUniform;
      shader.vertexShader = `uniform float uWindTime;\n${shader.vertexShader}`;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        /* glsl */ `
          #include <begin_vertex>
          #ifdef USE_INSTANCING
            float reedPhase = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23;
            float reedBend = sin(uWindTime * 1.9 + reedPhase) * 0.16 + sin(uWindTime * 3.7 + reedPhase * 1.7) * 0.045;
            float reedHeight = clamp(position.y / 1.8, 0.0, 1.5);
            transformed.x += reedBend * reedHeight * reedHeight;
            transformed.z += reedBend * 0.35 * reedHeight * reedHeight;
          #endif
        `,
      );
    };
    material.customProgramCacheKey = () => 'everworld-reed-wind';
    material.needsUpdate = true;
    return material;
  };

  const treeGeometries = {
    ginkgo: buildTreeGeometry('ginkgo'),
    pine: buildTreeGeometry('pine'),
    blossom: buildTreeGeometry('blossom'),
  };
  const treeCanopies = {
    ginkgo: measureCanopyProfile(treeGeometries.ginkgo),
    pine: measureCanopyProfile(treeGeometries.pine),
    blossom: measureCanopyProfile(treeGeometries.blossom),
  };
  const treeMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0,
  });
  const treePositions: Record<keyof typeof treeGeometries, { x: number; z: number; scale: number; rotation: number }[]> = {
    ginkgo: [],
    pine: [],
    blossom: [],
  };
  const placedTrees: { x: number; z: number }[] = [];

  const pointClear = (x: number, z: number, clearance: number): boolean => {
    if (Math.hypot(x, z) > WORLD_RADIUS - 4) return false;
    if (distanceToPath(x, z) < clearance) return false;
    if (terrainHeightAt(x, z) < WATER_LEVEL + 0.25) return false;
    if (terrainSlopeAt(x, z) > 0.68) return false;
    if (Math.hypot(x - START_POSITION.x, z - START_POSITION.z) < 9.5) return false;
    if (Math.hypot(x - ASTRAL_GATE.x, z - ASTRAL_GATE.z) < 13) return false;
    if (Math.hypot(x - PAVILION.x, z - PAVILION.z) < 5.4) return false;
    if (Math.hypot(x - OBSERVATORY.x, z - OBSERVATORY.z) < 6.2) return false;
    for (const beacon of BEACONS) {
      if (Math.hypot(x - beacon.x, z - beacon.z) < 7.2) return false;
    }
    if (distanceToBridge(x, z) < 3.2) return false;
    for (const tree of placedTrees) {
      if (Math.hypot(x - tree.x, z - tree.z) < 3.1) return false;
    }
    return true;
  };

  const pickKind = (x: number, z: number): keyof typeof treeGeometries => {
    const east = Math.hypot(x - 40, z - 4);
    const pond = Math.hypot(x + 38, z + 16);
    const outer = Math.hypot(x, z);
    const roll = rng();

    if (east < 23) return roll < 0.8 ? 'ginkgo' : 'blossom';
    if (pond < 22) return roll < 0.45 ? 'blossom' : roll < 0.75 ? 'pine' : 'ginkgo';
    if (outer > 47) return roll < 0.72 ? 'pine' : roll < 0.9 ? 'ginkgo' : 'blossom';
    return roll < 0.42 ? 'ginkgo' : roll < 0.72 ? 'pine' : 'blossom';
  };

  let treeAttempts = 0;
  while (placedTrees.length < 76 && treeAttempts < 1200) {
    treeAttempts += 1;
    const angle = rng() * Math.PI * 2;
    const radius = 12 + Math.sqrt(rng()) * 55;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (!pointClear(x, z, 4.3)) continue;
    const kind = pickKind(x, z);
    const scale = 0.82 + rng() * 0.42;
    const rotation = rng() * Math.PI * 2;
    treePositions[kind].push({ x, z, scale, rotation });
    placedTrees.push({ x, z });
    if (Math.hypot(x, z) < PLAYABLE_RADIUS) {
      colliders.push({ kind: 'circle', x, z, radius: 0.48 * scale });
    }
    // EW-01: camera-only crown obstacle (never blocks walking). The crown is
    // instanced, so it cannot be faded separately; the boom is kept outside it.
    if (cameraObstacles) {
      const canopy = treeCanopies[kind];
      if (canopy.radii.length > 0) {
        cameraObstacles.push({
          x,
          z,
          baseY: terrainHeightAt(x, z) - 0.05 + canopy.minY * scale,
          stepY: ((canopy.maxY - canopy.minY) * scale) / Math.max(1, canopy.radii.length - 1),
          radii: canopy.radii.map((radius) => radius * scale),
        });
      }
    }
  }

  for (const kind of Object.keys(treeGeometries) as (keyof typeof treeGeometries)[]) {
    const entries = treePositions[kind];
    const mesh = new THREE.InstancedMesh(treeGeometries[kind], treeMaterial, entries.length);
    entries.forEach((entry, index) => {
      dummy.position.set(entry.x, terrainHeightAt(entry.x, entry.z) - 0.05, entry.z);
      dummy.rotation.set(0, entry.rotation, 0);
      dummy.scale.setScalar(entry.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `trees-${kind}`;
    scene.add(mesh);
  }

  const grassGeometry = createGrassGeometry();
  const grassMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  grassMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader = `uniform float uWindTime;\n${shader.vertexShader}`;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          float grassPhase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29;
          float grassBend = sin(uWindTime * 1.65 + grassPhase) * 0.11 * max(position.y, 0.0);
          transformed.x += grassBend;
          transformed.z += grassBend * 0.42;
        #endif
      `,
    );
  };
  grassMaterial.customProgramCacheKey = () => 'everworld-grass-wind';

  const grassEntries: { x: number; z: number; scale: number; rotation: number; tint: THREE.Color }[] = [];
  let grassAttempts = 0;
  while (grassEntries.length < 14500 && grassAttempts < 42000) {
    grassAttempts += 1;
    const angle = rng() * Math.PI * 2;
    const radius = Math.sqrt(rng()) * 62;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const h = terrainHeightAt(x, z);
    if (h < WATER_LEVEL + 0.12) continue;
    if (distanceToPath(x, z) < 2.35) continue;
    if (Math.hypot(x - ASTRAL_GATE.x, z - ASTRAL_GATE.z) < 9.8) continue;
    if (Math.hypot(x - START_POSITION.x, z - START_POSITION.z) < 5.7) continue;
    if (Math.hypot(x - PAVILION.x, z - PAVILION.z) < 4.0) continue;
    if (terrainSlopeAt(x, z) > 0.72) continue;

    const meadow = fbm2D(x * 0.08 + 2.2, z * 0.08 - 7.7, 2) * 0.5 + 0.5;
    if (meadow < 0.25 && rng() < 0.72) continue;
    const tint = new THREE.Color().setRGB(
      0.7 + rng() * 0.3,
      0.78 + meadow * 0.24,
      0.56 + rng() * 0.24,
      THREE.SRGBColorSpace,
    );
    grassEntries.push({ x, z, scale: 0.62 + rng() * 0.7, rotation: rng() * Math.PI * 2, tint });
  }
  const grassMesh = new THREE.InstancedMesh(grassGeometry, grassMaterial, grassEntries.length);
  grassEntries.forEach((entry, index) => {
    dummy.position.set(entry.x, terrainHeightAt(entry.x, entry.z), entry.z);
    dummy.rotation.set(0, entry.rotation, 0);
    dummy.scale.set(entry.scale, entry.scale * (0.8 + rng() * 0.55), entry.scale);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(index, dummy.matrix);
    grassMesh.setColorAt(index, entry.tint);
  });
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.receiveShadow = true;
  grassMesh.frustumCulled = false;
  grassMesh.name = 'meadow-grass';
  scene.add(grassMesh);

  const flowerConfigs: [string, string][] = [
    ['#f4dfb2', '#e0a44c'],
    ['#cab8e8', '#f1d58a'],
    ['#f1b7a2', '#f3d27c'],
  ];
  const flowerEntries: { meshIndex: number; x: number; z: number; scale: number; rotation: number }[] = [];
  let flowerAttempts = 0;
  while (flowerEntries.length < 360 && flowerAttempts < 5000) {
    flowerAttempts += 1;
    const angle = rng() * Math.PI * 2;
    const radius = Math.sqrt(rng()) * 56;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const h = terrainHeightAt(x, z);
    if (h < WATER_LEVEL + 0.3 || distanceToPath(x, z) < 2.8) continue;
    if (Math.hypot(x - ASTRAL_GATE.x, z - ASTRAL_GATE.z) < 10.5) continue;
    if (terrainSlopeAt(x, z) > 0.55) continue;
    if (fbm2D(x * 0.11 - 5, z * 0.11 + 2, 2) < -0.05) continue;
    flowerEntries.push({
      meshIndex: Math.floor(rng() * flowerConfigs.length),
      x,
      z,
      scale: 0.65 + rng() * 0.65,
      rotation: rng() * Math.PI * 2,
    });
  }
  flowerConfigs.forEach(([petal, center], meshIndex) => {
    const entries = flowerEntries.filter((entry) => entry.meshIndex === meshIndex);
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    const geometry = createFlowerGeometry(petal, center);
    const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
    entries.forEach((entry, index) => {
      dummy.position.set(entry.x, terrainHeightAt(entry.x, entry.z), entry.z);
      dummy.rotation.set(0, entry.rotation, 0);
      dummy.scale.setScalar(entry.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.name = `wildflowers-${meshIndex}`;
    scene.add(mesh);
  });

  const rockMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0,
  });
  const rockEntries: { x: number; z: number; scale: number; rotation: number; variant: number }[] = [];
  let rockAttempts = 0;
  while (rockEntries.length < 46 && rockAttempts < 1200) {
    rockAttempts += 1;
    const angle = rng() * Math.PI * 2;
    const radius = 12 + Math.sqrt(rng()) * 49;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (!pointClear(x, z, 3.4)) continue;
    if (distanceToPath(x, z) < 2.7) continue;
    const scale = 0.45 + rng() * 1.15;
    rockEntries.push({ x, z, scale, rotation: rng() * Math.PI * 2, variant: Math.floor(rng() * 3) });
    if (scale > 0.65) {
      colliders.push({ kind: 'circle', x, z, radius: scale * 0.72 });
    }
  }
  for (let variant = 0; variant < 3; variant += 1) {
    const entries = rockEntries.filter((entry) => entry.variant === variant);
    const geometry = createRockGeometry(880 + variant * 31);
    const mesh = new THREE.InstancedMesh(geometry, rockMaterial, entries.length);
    entries.forEach((entry, index) => {
      dummy.position.set(entry.x, terrainHeightAt(entry.x, entry.z) + entry.scale * 0.28, entry.z);
      dummy.rotation.set((rng() - 0.5) * 0.35, entry.rotation, (rng() - 0.5) * 0.25);
      dummy.scale.set(entry.scale, entry.scale * (0.75 + rng() * 0.4), entry.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `boulders-${variant}`;
    scene.add(mesh);
  }

  const reedGeometry = new THREE.CylinderGeometry(0.028, 0.045, 1.35, 4, 2);
  reedGeometry.translate(0, 0.675, 0);
  const reedMaterial = new THREE.MeshStandardMaterial({
    color: '#7c8b52',
    roughness: 0.95,
  });
  const reedEntries: { x: number; z: number; scale: number; rotation: number }[] = [];
  let reedAttempts = 0;
  while (reedEntries.length < 190 && reedAttempts < 10000) {
    reedAttempts += 1;
    const angle = rng() * Math.PI * 2;
    const radius = 8.5 + rng() * 8.8;
    const x = -38 + Math.cos(angle) * radius;
    const z = -16 + Math.sin(angle) * radius;
    const h = terrainHeightAt(x, z);
    if (h < WATER_LEVEL - 0.25 || h > WATER_LEVEL + 0.38) continue;
    if (Math.hypot(x - BRIDGE.ax, z - BRIDGE.az) < 2.5 || Math.hypot(x - BRIDGE.bx, z - BRIDGE.bz) < 2.5) continue;
    reedEntries.push({ x, z, scale: 0.65 + rng() * 0.65, rotation: rng() * Math.PI * 2 });
  }
  const reeds = new THREE.InstancedMesh(reedGeometry, reedMaterial, reedEntries.length);
  reedEntries.forEach((entry, index) => {
    dummy.position.set(entry.x, Math.max(terrainHeightAt(entry.x, entry.z), WATER_LEVEL - 0.2), entry.z);
    dummy.rotation.set((rng() - 0.5) * 0.12, entry.rotation, (rng() - 0.5) * 0.16);
    dummy.scale.setScalar(entry.scale);
    dummy.updateMatrix();
    reeds.setMatrixAt(index, dummy.matrix);
  });
  reeds.instanceMatrix.needsUpdate = true;
  reeds.castShadow = true;
  reeds.name = 'mirror-pool-reeds';
  scene.add(reeds);

  // ---------- 沉星渡湿地: dedicated reed beds and marsh sedge ----------
  const wetlandRng = createRng(88421);
  const wetlandReedGeometry = createWetlandReedGeometry();
  const wetlandReedMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    side: THREE.DoubleSide,
  });
  applyReedWind(wetlandReedMaterial);
  const wetlandCleared = (x: number, z: number): boolean => {
    const spots = [
      [WETLAND_SPOTS.entry.x, WETLAND_SPOTS.entry.z, 5.0],
      [WETLAND_SPOTS.ferry.x, WETLAND_SPOTS.ferry.z, 6.5],
      [WETLAND_SPOTS.camp.x, WETLAND_SPOTS.camp.z, 7.2],
      [WETLAND_SPOTS.tower.x, WETLAND_SPOTS.tower.z, 7.2],
      [WETLAND_SPOTS.towerBeacon.x, WETLAND_SPOTS.towerBeacon.z, 4.4],
      [18, 91, 2.6],
      [26, 99, 2.8],
      [WETLAND_SPOTS.westPool.x, WETLAND_SPOTS.westPool.z, 2.8],
      [-13.2, 92.0, 3.0],
    ] as const;
    for (const [sx, sz, radius] of spots) {
      if (Math.hypot(x - sx, z - sz) < radius) return false;
    }
    for (const deck of WETLAND_DECKS) {
      if (distanceToSegment2D(x, z, deck.ax, deck.az, deck.bx, deck.bz) < deck.width / 2 + 0.9) return false;
    }
    if (distanceToPath(x, z) < 1.8) return false;
    return true;
  };
  const wetlandReedEntries: { x: number; z: number; scale: number; rotation: number }[] = [];
  let wetlandReedAttempts = 0;
  while (wetlandReedEntries.length < 680 && wetlandReedAttempts < 16000) {
    wetlandReedAttempts += 1;
    const roll = wetlandRng();
    let x: number;
    let z: number;
    if (roll < 0.62) {
      // 芦苇荡 core around (16, 92)
      const angle = wetlandRng() * Math.PI * 2;
      const radius = Math.sqrt(wetlandRng());
      x = WETLAND_SPOTS.reeds.x + Math.cos(angle) * radius * 11.5;
      z = WETLAND_SPOTS.reeds.z + Math.sin(angle) * radius * 9.5;
    } else if (roll < 0.82) {
      // 西侧苇塘 fringe around (-38, 98)
      const angle = wetlandRng() * Math.PI * 2;
      const radius = Math.sqrt(wetlandRng());
      x = WETLAND_SPOTS.westPool.x + Math.cos(angle) * radius * 10;
      z = WETLAND_SPOTS.westPool.z + Math.sin(angle) * radius * 8;
    } else {
      x = WETLAND_BOUNDS.minX + 2 + wetlandRng() * (WETLAND_BOUNDS.maxX - WETLAND_BOUNDS.minX - 4);
      z = WETLAND_BOUNDS.minZ + 2 + wetlandRng() * (WETLAND_BOUNDS.maxZ - WETLAND_BOUNDS.minZ - 4);
    }
    if (x < WETLAND_BOUNDS.minX + 1 || x > WETLAND_BOUNDS.maxX - 1) continue;
    if (z < WETLAND_BOUNDS.minZ + 1 || z > WETLAND_BOUNDS.maxZ - 1) continue;
    const h = terrainHeightAt(x, z);
    if (h < WATER_LEVEL - 0.52 || h > WATER_LEVEL + 0.16) continue;
    if (!wetlandCleared(x, z)) continue;
    wetlandReedEntries.push({
      x,
      z,
      scale: 0.72 + wetlandRng() * 0.62,
      rotation: wetlandRng() * Math.PI * 2,
    });
  }
  const wetlandReeds = new THREE.InstancedMesh(wetlandReedGeometry, wetlandReedMaterial, wetlandReedEntries.length);
  wetlandReedEntries.forEach((entry, index) => {
    dummy.position.set(entry.x, Math.max(terrainHeightAt(entry.x, entry.z), WATER_LEVEL - 0.4), entry.z);
    dummy.rotation.set(0, entry.rotation, 0);
    dummy.scale.setScalar(entry.scale);
    dummy.updateMatrix();
    wetlandReeds.setMatrixAt(index, dummy.matrix);
  });
  wetlandReeds.instanceMatrix.needsUpdate = true;
  // Reeds are thin vertical blades; the detailed 98-tri clump never casts
  // shadows itself. Phase 06-A: near the bed, a 6-triangle crossed-card proxy
  // (sharing the 680 instance matrices) casts the same contact shadow for
  // ~1/16 of the shadow triangles (4,080 vs 66,640), preserving the Phase 05-A
  // 26/34 m hysteresis and near-range shadow look without eating the budget.
  wetlandReeds.castShadow = false;
  wetlandReeds.receiveShadow = false;
  wetlandReeds.name = 'wetland-reeds';
  scene.add(wetlandReeds);

  const reedShadowGeometry = createReedShadowProxyGeometry();
  const reedShadowMaterial = new THREE.MeshBasicMaterial({
    color: 0x000000,
    colorWrite: false,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const wetlandReedShadow = new THREE.InstancedMesh(reedShadowGeometry, reedShadowMaterial, wetlandReedEntries.length);
  for (let index = 0; index < wetlandReedEntries.length; index += 1) {
    wetlandReeds.getMatrixAt(index, dummy.matrix);
    wetlandReedShadow.setMatrixAt(index, dummy.matrix);
  }
  // Instances were transformed above with the shared dummy; reset its local
  // matrix so later generators do not inherit stale transforms.
  dummy.position.set(0, 0, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.setScalar(1);
  wetlandReedShadow.instanceMatrix.needsUpdate = true;
  wetlandReedShadow.castShadow = true;
  wetlandReedShadow.receiveShadow = false;
  wetlandReedShadow.frustumCulled = false;
  wetlandReedShadow.visible = false;
  wetlandReedShadow.name = 'wetland-reeds-shadow';
  scene.add(wetlandReedShadow);

  const wetlandGrassEntries: { x: number; z: number; scale: number; rotation: number; tint: THREE.Color }[] = [];
  let wetlandGrassAttempts = 0;
  while (wetlandGrassEntries.length < 3600 && wetlandGrassAttempts < 14000) {
    wetlandGrassAttempts += 1;
    const x = WETLAND_BOUNDS.minX + 1 + wetlandRng() * (WETLAND_BOUNDS.maxX - WETLAND_BOUNDS.minX - 2);
    const z = WETLAND_BOUNDS.minZ + 1 + wetlandRng() * (WETLAND_BOUNDS.maxZ - WETLAND_BOUNDS.minZ - 2);
    const h = terrainHeightAt(x, z);
    if (h < WATER_LEVEL - 0.04 || h > WATER_LEVEL + 0.92) continue;
    if (terrainSlopeAt(x, z) > 0.55) continue;
    if (!wetlandCleared(x, z)) continue;
    if (distanceToPath(x, z) < 1.5) continue;
    const meadow = fbm2D(x * 0.09 - 4.3, z * 0.09 + 2.7, 2) * 0.5 + 0.5;
    if (meadow < 0.3 && wetlandRng() < 0.6) continue;
    const tint = new THREE.Color().setRGB(
      0.62 + wetlandRng() * 0.22,
      0.74 + meadow * 0.2,
      0.5 + wetlandRng() * 0.18,
      THREE.SRGBColorSpace,
    );
    wetlandGrassEntries.push({
      x,
      z,
      scale: 0.7 + wetlandRng() * 0.8,
      rotation: wetlandRng() * Math.PI * 2,
      tint,
    });
  }
  const wetlandGrass = new THREE.InstancedMesh(grassGeometry, grassMaterial, wetlandGrassEntries.length);
  wetlandGrassEntries.forEach((entry, index) => {
    dummy.position.set(entry.x, terrainHeightAt(entry.x, entry.z), entry.z);
    dummy.rotation.set(0, entry.rotation, 0);
    dummy.scale.set(entry.scale, entry.scale * (1.05 + wetlandRng() * 0.6), entry.scale);
    dummy.updateMatrix();
    wetlandGrass.setMatrixAt(index, dummy.matrix);
    wetlandGrass.setColorAt(index, entry.tint);
  });
  wetlandGrass.instanceMatrix.needsUpdate = true;
  if (wetlandGrass.instanceColor) wetlandGrass.instanceColor.needsUpdate = true;
  wetlandGrass.receiveShadow = true;
  wetlandGrass.frustumCulled = false;
  wetlandGrass.name = 'wetland-sedge';
  scene.add(wetlandGrass);

  // Phase 10-C: lightweight wetland ecology. Fireflies are one Points draw call
  // (only at dusk/night, thinned by quality); ripples are a handful of shared
  // ring meshes near the ferry, tower and reed beds. No colliders, no combat
  // interaction, no save fields.
  const fireflyCount = WETLAND_FIREFLY_COUNT;
  const fireflyBase = new Float32Array(fireflyCount * 3);
  const fireflyPositions = new Float32Array(fireflyCount * 3);
  const fireflyColors = new Float32Array(fireflyCount * 3);
  const fireflyRng = createRng(77311);
  for (let i = 0; i < fireflyCount; i += 1) {
    const x = WETLAND_BOUNDS.minX + 2 + fireflyRng() * (WETLAND_BOUNDS.maxX - WETLAND_BOUNDS.minX - 4);
    const z = WETLAND_BOUNDS.minZ + 2 + fireflyRng() * (WETLAND_BOUNDS.maxZ - WETLAND_BOUNDS.minZ - 4);
    const y = Math.max(terrainHeightAt(x, z), WATER_LEVEL) + 0.55 + fireflyRng() * 1.4;
    fireflyBase[i * 3] = x;
    fireflyBase[i * 3 + 1] = y;
    fireflyBase[i * 3 + 2] = z;
    fireflyPositions[i * 3] = x;
    fireflyPositions[i * 3 + 1] = y;
    fireflyPositions[i * 3 + 2] = z;
    fireflyColors[i * 3] = 0.72 + fireflyRng() * 0.2;
    fireflyColors[i * 3 + 1] = 0.86 + fireflyRng() * 0.12;
    fireflyColors[i * 3 + 2] = 0.5 + fireflyRng() * 0.18;
  }
  const fireflyGeometry = new THREE.BufferGeometry();
  fireflyGeometry.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
  fireflyGeometry.setAttribute('color', new THREE.BufferAttribute(fireflyColors, 3));
  const fireflyMaterial = new THREE.PointsMaterial({
    name: 'WetlandFireflies',
    size: 0.105,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fireflies = new THREE.Points(fireflyGeometry, fireflyMaterial);
  fireflies.name = 'wetland-fireflies';
  fireflies.frustumCulled = false;
  fireflies.visible = false;
  scene.add(fireflies);

  const rippleGeometry = new THREE.RingGeometry(0.18, 0.215, 20);
  rippleGeometry.rotateX(-Math.PI / 2);
  const rippleMaterial = new THREE.MeshBasicMaterial({
    name: 'WetlandRipple',
    color: '#cfe8df',
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rippleSpots: ReadonlyArray<readonly [number, number]> = [
    [WETLAND_SPOTS.ferry.x + 4.6, WETLAND_SPOTS.ferry.z + 5.2],
    [WETLAND_SPOTS.reeds.x - 2.2, WETLAND_SPOTS.reeds.z + 1.6],
    [WETLAND_SPOTS.westPool.x + 1.4, WETLAND_SPOTS.westPool.z - 1.1],
    [22.6, 104.2],
  ];
  const ripples: THREE.Mesh[] = [];
  for (const [rx, rz] of rippleSpots) {
    const mesh = new THREE.Mesh(rippleGeometry, rippleMaterial);
    mesh.name = 'wetland-ripple';
    mesh.position.set(rx, Math.max(terrainHeightAt(rx, rz), WATER_LEVEL) + 0.035, rz);
    mesh.renderOrder = 2;
    mesh.visible = false;
    scene.add(mesh);
    ripples.push(mesh);
  }
  let ecologyNight = 0;
  let ecologyWetlandVisible = false;
  let ecologyFirefliesShown = 0;

  // Phase 05-A LOD (KI-32): reeds keep their relaxed no-shadow baseline at
  // range, but near the player they cast contact shadows so the reed bed sits
  // in the light instead of floating. Hysteresis avoids shadow flicker at the
  // boundary (same idea as enemy/NPC show/hide gates).
  const REED_SHADOW_SHOW_DISTANCE = 26;
  const REED_SHADOW_HIDE_DISTANCE = 34;
  let reedShadowShowDistance = REED_SHADOW_SHOW_DISTANCE;
  let reedShadowHideDistance = REED_SHADOW_HIDE_DISTANCE;
  let currentVegetationScale = 1;
  let currentLodBias = 1;
  let reedsShadowWanted = false;
  const baseInstanceCounts = {
    trees: Object.values(treePositions).reduce((sum, list) => sum + list.length, 0),
    grass: grassMesh.count,
    rocks: rockEntries.length,
    reeds: reeds.count,
    wetlandReeds: wetlandReeds.count,
    wetlandGrass: wetlandGrass.count,
  };
  const reedBedCenters: ReadonlyArray<{ x: number; z: number }> = [
    { x: WETLAND_SPOTS.reeds.x, z: WETLAND_SPOTS.reeds.z },
    { x: WETLAND_SPOTS.westPool.x, z: WETLAND_SPOTS.westPool.z },
  ];
  const distanceToReedBeds = (x: number, z: number): number => {
    let best = Number.POSITIVE_INFINITY;
    for (const center of reedBedCenters) {
      const distance = Math.hypot(x - center.x, z - center.z);
      if (distance < best) best = distance;
    }
    return best;
  };

  let reedSource: 'procedural' | 'glb' = 'procedural';
  const reedTriangleCount = (geometry: THREE.BufferGeometry): number => {
    const index = geometry.getIndex();
    const position = geometry.getAttribute('position');
    return Math.floor((index ? index.count : position ? position.count : 0) / 3);
  };
  let reedTrianglesPerClump = reedTriangleCount(wetlandReedGeometry);

  return {
    applyReedAsset(geometry, material) {
      const position = geometry.getAttribute('position');
      if (!position || position.count < 3) {
        geometry.dispose();
        material.dispose();
        return false;
      }
      const previousGeometry = wetlandReeds.geometry;
      const previousMaterial = wetlandReeds.material;
      wetlandReeds.geometry = geometry;
      if ((material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        applyReedWind(material as THREE.MeshStandardMaterial);
      }
      wetlandReeds.material = material as THREE.MeshStandardMaterial;
      wetlandReeds.computeBoundingSphere();
      previousGeometry.dispose();
      if (Array.isArray(previousMaterial)) previousMaterial.forEach((item) => item.dispose());
      else previousMaterial.dispose();
      reedSource = 'glb';
      reedTrianglesPerClump = reedTriangleCount(geometry);
      return true;
    },
    applyQualitySettings(settings) {
      const veg = Math.max(0.2, Math.min(1, Number.isFinite(settings.vegetationScale) ? settings.vegetationScale : 1));
      const lod = Math.max(0.5, Math.min(2.5, Number.isFinite(settings.lodBias) ? settings.lodBias : 1));
      currentVegetationScale = veg;
      currentLodBias = lod;
      const scaled = (base: number, share = 1): number => Math.max(0, Math.min(base, Math.round(base * share * veg)));
      // Trees and landmark rocks keep their silhouettes; dense grass/reeds/sedge
      // are thinned. Tree meshes stay full count to preserve navigation cues.
      grassMesh.count = scaled(baseInstanceCounts.grass);
      reeds.count = scaled(baseInstanceCounts.reeds);
      wetlandReeds.count = scaled(baseInstanceCounts.wetlandReeds);
      wetlandGrass.count = scaled(baseInstanceCounts.wetlandGrass);
      wetlandReedShadow.count = wetlandReeds.count;
      // Phase 10-C: low tier keeps a lighter firefly cloud and fewer ripple rings.
      fireflyGeometry.setDrawRange(0, Math.max(0, Math.round(fireflyCount * veg)));
      const rippleSlots = wetlandEcologyBudget(veg, 0).ripples;
      ripples.forEach((mesh, index) => {
        mesh.userData.qualityEnabled = index < rippleSlots;
        if (!mesh.userData.qualityEnabled) mesh.visible = false;
      });
      reedShadowShowDistance = REED_SHADOW_SHOW_DISTANCE / lod;
      reedShadowHideDistance = REED_SHADOW_HIDE_DISTANCE / lod;
    },
    update(time, focusX, focusZ, nightFactor) {
      windUniform.value = time;
      if (focusX !== undefined && focusZ !== undefined) {
        const bedDistance = distanceToReedBeds(focusX, focusZ);
        const previous = reedsShadowWanted;
        reedsShadowWanted =
          previous
            ? bedDistance <= reedShadowHideDistance
            : bedDistance <= reedShadowShowDistance;
        if (reedsShadowWanted !== previous) {
          wetlandReedShadow.visible = reedsShadowWanted;
        }
        // Phase 10-C: wetland ecology only evaluates/animates while the player
        // is inside or near the wetland bounds (zero cost in Xinglan/Frostveil).
        ecologyWetlandVisible =
          focusX >= WETLAND_BOUNDS.minX - 8 &&
          focusX <= WETLAND_BOUNDS.maxX + 8 &&
          focusZ >= WETLAND_BOUNDS.minZ - 8 &&
          focusZ <= WETLAND_BOUNDS.maxZ + 8;
      }
      ecologyNight = nightFactor ?? 0;
      const budget = wetlandEcologyBudget(currentVegetationScale, ecologyWetlandVisible ? ecologyNight : 0);
      const fireflyOpacity = ecologyWetlandVisible ? budget.fireflyOpacity : 0;
      fireflyMaterial.opacity = fireflyOpacity;
      fireflies.visible = fireflyOpacity > 0.01;
      ecologyFirefliesShown = budget.fireflies;
      if (fireflies.visible) {
        const pos = fireflyGeometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = pos.array as Float32Array;
        for (let i = 0; i < fireflyCount; i += 1) {
          const base = i * 3;
          const seed = i * 1.37;
          arr[base] = fireflyBase[base]! + Math.sin(time * 0.37 + seed) * 0.75;
          arr[base + 1] = fireflyBase[base + 1]! + Math.sin(time * 0.83 + seed * 1.9) * 0.32;
          arr[base + 2] = fireflyBase[base + 2]! + Math.cos(time * 0.31 + seed * 0.7) * 0.75;
        }
        pos.needsUpdate = true;
      }
      for (let i = 0; i < ripples.length; i += 1) {
        const mesh = ripples[i]!;
        const enabled = mesh.userData.qualityEnabled !== false;
        mesh.visible = ecologyWetlandVisible && enabled;
        if (mesh.visible) {
          const cycle = (time * 0.16 + i * 0.27) % 1;
          const scale = 0.75 + cycle * 3.1;
          mesh.scale.setScalar(scale);
        }
      }
    },
    getDebugState() {
      return {
        // Reported as true while the near-range reed shadow proxy is casting,
        // preserving the Phase 05-A QA contract.
        wetlandReedsCastShadow: wetlandReedShadow.visible,
        wetlandReedInstances: wetlandReedEntries.length,
        wetlandSedgeInstances: wetlandGrassEntries.length,
        reedSource,
        reedTrianglesPerClump,
        reedShadowProxy: true,
        reedShadowTrianglesPerClump: reedTriangleCount(wetlandReedShadow.geometry),
        vegetationScale: currentVegetationScale,
        lodBias: currentLodBias,
        activeWetlandReeds: wetlandReeds.count,
        activeWetlandSedge: wetlandGrass.count,
        activeGrass: grassMesh.count,
        activeTrees: baseInstanceCounts.trees,
        reedShadowShowDistance,
        wetlandEcology: {
          reedWind: true,
          sedgeCount: wetlandGrass.count,
          fireflies: fireflyCount,
          firefliesVisible: fireflies.visible && ecologyFirefliesShown > 0,
          ripplesVisible: ripples.filter((mesh) => mesh.visible).length,
        },
      };
    },
  };
}

/** Phase 06-A: 3 crossed vertical cards (6 triangles) used only for the near reed bed shadow pass. */
function createReedShadowProxyGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const width = 0.5;
  const height = 1.55;
  const angles = [0, Math.PI / 3, (Math.PI * 2) / 3];
  for (const angle of angles) {
    const cx = Math.cos(angle) * (width / 2);
    const cz = Math.sin(angle) * (width / 2);
    const base = positions.length / 3;
    positions.push(-cx, 0, -cz, cx, 0, cz, cx, height, cz, -cx, height, -cz);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

function createWetlandReedGeometry(): THREE.BufferGeometry {
  const rng = createRng(55109);
  const parts: THREE.BufferGeometry[] = [];
  const stemColors = ['#6f7d47', '#7f8b50', '#8e9659'];
  const headColors = ['#b8a374', '#a68e61'];
  // Keep the clump silhouette rich but low-poly: open-ended 4-sided stems
  // and heads (no caps) plus two crossed leaf blades (~44 tris per clump).
  for (let i = 0; i < 3; i += 1) {
    const height = 1.15 + rng() * 0.85;
    const angle = (i / 3) * Math.PI * 2 + rng() * 0.9;
    const offset = 0.12 + rng() * 0.18;
    const stem = new THREE.CylinderGeometry(0.022, 0.034, height, 4, 1, true);
    stem.translate(Math.cos(angle) * offset, height / 2, Math.sin(angle) * offset);
    stem.rotateZ((rng() - 0.5) * 0.24);
    stem.rotateX((rng() - 0.5) * 0.2);
    parts.push(colorize(stem, makeColor(stemColors[i % stemColors.length]!), 0.7, 1.12));
    if (i < 2) {
      const head = new THREE.CylinderGeometry(0.045, 0.028, 0.34 + rng() * 0.12, 4, 1, true);
      head.translate(Math.cos(angle) * offset, height + 0.06, Math.sin(angle) * offset);
      head.rotateZ((rng() - 0.5) * 0.24);
      parts.push(colorize(head, makeColor(headColors[i % headColors.length]!), 0.8, 1.08));
    }
  }
  // Crossed flat leaves carry the waving silhouette at a fraction of the triangles.
  for (let i = 0; i < 2; i += 1) {
    const leaf = new THREE.PlaneGeometry(0.16, 0.95, 1, 1);
    leaf.translate((i === 0 ? -1 : 1) * (0.16 + rng() * 0.08), 0.46, (rng() - 0.5) * 0.18);
    leaf.rotateY(i === 0 ? 0.55 : -0.7);
    leaf.rotateZ((i === 0 ? -1 : 1) * (0.24 + rng() * 0.18));
    parts.push(colorize(leaf, makeColor('#77854c'), 0.65, 1.05));
  }
  return mergeParts(parts);
}

function distanceToSegment2D(
  x: number,
  z: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lengthSq = abx * abx + abz * abz;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / lengthSq));
  return Math.hypot(x - (ax + abx * t), z - (az + abz * t));
}

function distanceToBridge(x: number, z: number): number {
  const abx = BRIDGE.bx - BRIDGE.ax;
  const abz = BRIDGE.bz - BRIDGE.az;
  const lengthSq = abx * abx + abz * abz;
  const t = Math.max(0, Math.min(1, ((x - BRIDGE.ax) * abx + (z - BRIDGE.az) * abz) / lengthSq));
  return Math.hypot(x - (BRIDGE.ax + abx * t), z - (BRIDGE.az + abz * t));
}