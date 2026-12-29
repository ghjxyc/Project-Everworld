import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng, fbm2D } from '../core/math';
import type { Collider } from '../core/collision';
import {
  ASTRAL_GATE,
  BEACONS,
  BRIDGE,
  OBSERVATORY,
  PAVILION,
  PLAYABLE_RADIUS,
  START_POSITION,
  WATER_LEVEL,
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

  const trunk = new THREE.CylinderGeometry(trunkRadius * 0.62, trunkRadius * 1.15, height, 8, 4);
  const trunkPosition = trunk.getAttribute('position');
  for (let i = 0; i < trunkPosition.count; i += 1) {
    const y = trunkPosition.getY(i) + height / 2;
    const t = y / height;
    trunkPosition.setX(i, trunkPosition.getX(i) + Math.sin(t * 2.4) * 0.22 * t);
    trunkPosition.setY(i, y);
  }
  trunk.computeVertexNormals();
  parts.push(colorize(trunk, makeColor('#5a4435'), 0.48, 0.95));

  const rootFlare = new THREE.ConeGeometry(trunkRadius * 1.75, 1.0, 8, 1);
  rootFlare.translate(0, 0.5, 0);
  parts.push(colorize(rootFlare, makeColor('#49372d'), 0.45, 0.85));

  const branchCount = kind === 'pine' ? 2 : 4;
  for (let i = 0; i < branchCount; i += 1) {
    const angle = (i / branchCount) * Math.PI * 2 + rng() * 0.8;
    const length = 1.8 + rng() * 1.4;
    const branch = new THREE.CylinderGeometry(0.07, 0.15, length, 6, 1);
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
      const cone = new THREE.ConeGeometry(radius, 2.4 - t * 0.7, 12, 2);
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
      const blob = new THREE.SphereGeometry(radius, 12, 8);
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

function createGrassGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const bladeAngles = [0, Math.PI / 3, (Math.PI * 2) / 3, Math.PI / 6];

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
  const stem = new THREE.CylinderGeometry(0.012, 0.018, 0.34, 5);
  stem.translate(0, 0.17, 0);
  parts.push(colorize(stem, makeColor('#496c46'), 0.7, 1.05));

  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    const petal = new THREE.SphereGeometry(0.075, 6, 4);
    petal.scale(1.15, 0.28, 0.62);
    petal.translate(Math.cos(angle) * 0.085, 0.36, Math.sin(angle) * 0.085);
    parts.push(colorize(petal, makeColor(petalColor), 0.86, 1.1));
  }

  const center = new THREE.SphereGeometry(0.05, 6, 4);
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

export interface NatureSystem {
  update(time: number): void;
}

export function createNature(scene: THREE.Scene, colliders: Collider[]): NatureSystem {
  const rng = createRng(42077);
  const dummy = new THREE.Object3D();
  const windUniform = { value: 0 };

  const treeGeometries = {
    ginkgo: buildTreeGeometry('ginkgo'),
    pine: buildTreeGeometry('pine'),
    blossom: buildTreeGeometry('blossom'),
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

  return {
    update(time) {
      windUniform.value = time;
    },
  };
}

function distanceToBridge(x: number, z: number): number {
  const abx = BRIDGE.bx - BRIDGE.ax;
  const abz = BRIDGE.bz - BRIDGE.az;
  const lengthSq = abx * abx + abz * abz;
  const t = Math.max(0, Math.min(1, ((x - BRIDGE.ax) * abx + (z - BRIDGE.az) * abz) / lengthSq));
  return Math.hypot(x - (BRIDGE.ax + abx * t), z - (BRIDGE.az + abz * t));
}