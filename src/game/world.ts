import * as THREE from 'three';
import type { Collider } from '../core/collision';
import type { CanopyObstacle } from './camera';
import { createNature, type NatureSystem } from './nature';
import { createSkyAndAtmosphere, type SkySystem } from './sky';
import { createStructures, type StructuresSystem } from './structures';
import { terrainColorAt, terrainHeightAt, terrainSlopeAt } from './terrain';
import { createTerrainDetailTexture } from './textures';
import type { DayNightSample } from './timeOfDay';

export interface WorldSystem {
  scene: THREE.Scene;
  colliders: Collider[];
  /** EW-01: camera-only crown obstacles; never passed to movement code. */
  cameraObstacles: CanopyObstacle[];
  sky: SkySystem;
  nature: NatureSystem;
  structures: StructuresSystem;
  update(
    time: number,
    dt: number,
    camera: THREE.Camera,
    focus: THREE.Vector3,
    dayNight: DayNightSample,
  ): void;
}

function createTerrainMesh(): THREE.Mesh {
  // Phase 08-C: cover the legacy valley, southern wetland (z→132) and northern Frostveil (−196).
  const width = 176;
  const depth = 356;
  const centerZ = -28;
  const segmentsX = 180;
  const segmentsZ = 256;
  const geometry = new THREE.PlaneGeometry(width, depth, segmentsX, segmentsZ);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, centerZ);

  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const height = terrainHeightAt(x, z);
    const slope = terrainSlopeAt(x, z);
    position.setY(i, height);
    const [r, g, b] = terrainColorAt(x, z, height, slope);
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  position.needsUpdate = true;
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const detailTexture = createTerrainDetailTexture();
  detailTexture.repeat.set(48, 58);

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailTexture,
    roughness: 0.96,
    metalness: 0,
    color: new THREE.Color(1.26, 1.23, 1.15),
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'xinglan-terrain';
  return mesh;
}

interface MountainRingOptions {
  innerRadius: number;
  ridgeRadius: number;
  outerRadius: number;
  baseHeight: number;
  amplitude: number;
  seed: number;
  lowColor: string;
  highColor: string;
  columns: number;
  southStretch?: number;
  northStretch?: number;
}

function createMountainRing(scene: THREE.Scene, options: MountainRingOptions): void {
  const {
    innerRadius,
    ridgeRadius,
    outerRadius,
    baseHeight,
    amplitude,
    seed,
    lowColor,
    highColor,
    columns,
    southStretch = 0,
    northStretch = 0,
  } = options;
  const rowHeights = [-5, 0.3, 1, 0.68, -6];
  const rows = rowHeights.length;
  const verticesPerRow = columns + 1;
  const positions = new Float32Array(verticesPerRow * rows * 3);
  const colors = new Float32Array(verticesPerRow * rows * 3);
  const indices: number[] = [];
  const low = new THREE.Color(lowColor);
  const high = new THREE.Color(highColor);
  const temp = new THREE.Color();

  for (let col = 0; col <= columns; col += 1) {
    const angle = (col / columns) * Math.PI * 2;
    // Push the southern arc of each ring outward so the wetland never clips a mountain.
    const southFactor = 1 + southStretch * Math.max(0, Math.sin(angle)) ** 1.25;
    // Phase 08-C: push the northern arc outward so Frostveil's observatory stays clear.
    const northFactor = 1 + northStretch * Math.max(0, -Math.sin(angle)) ** 1.25;
    const arcFactor = southFactor * northFactor;
    const ridgeWave =
      0.56 +
      0.24 * Math.sin(angle * 3.1 + seed) +
      0.15 * Math.sin(angle * 6.9 + seed * 1.9) +
      0.09 * Math.sin(angle * 14.3 + seed * 3.7) +
      0.04 * Math.sin(angle * 27.0 + seed * 5.1);
    const ridgeHeight = baseHeight + amplitude * Math.max(0.28, ridgeWave);
    const backShift = Math.sin(angle * 5.3 + seed * 2.2) * 0.5;

    for (let row = 0; row < rows; row += 1) {
      let radius: number;
      if (row === 0) radius = innerRadius;
      else if (row === 1) radius = innerRadius + (ridgeRadius - innerRadius) * 0.58 + backShift * 10;
      else if (row === 2) radius = ridgeRadius + backShift * 10;
      else if (row === 3) radius = ridgeRadius + (outerRadius - ridgeRadius) * 0.52 + backShift * 8;
      else radius = outerRadius;
      radius *= arcFactor;
      const index = col * rows + row;
      positions[index * 3] = Math.cos(angle) * radius;
      positions[index * 3 + 1] = ridgeHeight * rowHeights[row]!;
      positions[index * 3 + 2] = Math.sin(angle) * radius;

      const colorMix = row === 0 || row === rows - 1 ? 0.05 : row === 2 ? 1 : row === 1 ? 0.36 : 0.74;
      temp.copy(low).lerp(high, colorMix);
      colors[index * 3] = temp.r;
      colors[index * 3 + 1] = temp.g;
      colors[index * 3 + 2] = temp.b;
    }
  }

  for (let col = 0; col < columns; col += 1) {
    for (let row = 0; row < rows - 1; row += 1) {
      const a = col * rows + row;
      const b = (col + 1) * rows + row;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.name = 'mountain-ring';
  scene.add(mesh);
}

function createDistantPeaks(scene: THREE.Scene): void {
  createMountainRing(scene, {
    innerRadius: 86,
    ridgeRadius: 106,
    outerRadius: 128,
    baseHeight: 7.5,
    amplitude: 16.5,
    seed: 1.37,
    lowColor: '#455b61',
    highColor: '#74837f',
    columns: 176,
    southStretch: 0.62,
    // Phase 09-C: push the nearest northern arc beyond Frostveil's observatory
    // (z≈−174) and playable bounds (z≥−196); 0.62 left the ridge crossing the
    // observatory plateau and filling the teleport camera view.
    northStretch: 1.35,
  });
  createMountainRing(scene, {
    innerRadius: 138,
    ridgeRadius: 174,
    outerRadius: 228,
    baseHeight: 20,
    amplitude: 32,
    seed: 4.72,
    lowColor: '#68757a',
    highColor: '#9a9287',
    columns: 176,
    southStretch: 0.55,
    northStretch: 0.5,
  });
  createMountainRing(scene, {
    innerRadius: 224,
    ridgeRadius: 262,
    outerRadius: 310,
    baseHeight: 34,
    amplitude: 40,
    seed: 8.15,
    lowColor: '#8a8f8e',
    highColor: '#b7a696',
    columns: 144,
    southStretch: 0.6,
    northStretch: 0.42,
  });
}

export function createWorld(onStage?: (stage: string) => void): WorldSystem {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1a2c3c');

  const colliders: Collider[] = [];
  const cameraObstacles: CanopyObstacle[] = [];
  const terrain = createTerrainMesh();
  scene.add(terrain);
  onStage?.('terrain');
  createDistantPeaks(scene);
  onStage?.('peaks');

  const sky = createSkyAndAtmosphere(scene);
  onStage?.('sky');
  const nature = createNature(scene, colliders, cameraObstacles);
  onStage?.('nature');
  const structures = createStructures(scene, colliders);
  onStage?.('structures');

  return {
    scene,
    colliders,
    cameraObstacles,
    sky,
    nature,
    structures,
    update(time, dt, camera, focus, dayNight) {
      sky.update(time, camera, focus, structures.getGateAwakeLevel(), dayNight);
      nature.update(time, focus.x, focus.z, dayNight.lampFactor);
      structures.update(time, dt, dayNight.lampFactor);
    },
  };
}