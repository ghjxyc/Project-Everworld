/**
 * Phase 05-B: environment asset integration (GLB pilot).
 *
 *  - wetland reed clump GLB replaces the procedural geometry/material of the
 *    existing 680-instance `wetland-reeds` InstancedMesh (instance matrices,
 *    frustum culling and Phase 05-A shadow hysteresis are untouched);
 *  - wetland stone lantern GLB is instanced (one InstancedMesh per GLB
 *    primitive → 3 draw calls total for all lanterns) along the ferry pier,
 *    reed boardwalk and tower approach, with matching collision circles;
 *  - if a GLB fails to load, procedural fallbacks are used silently and the
 *    state records `fallback` so QA/tests can verify the path.
 */
import * as THREE from 'three';
import type { Collider } from '../core/collision';
import { WETLAND_DECKS } from './config';
import { terrainHeightAt } from './terrain';
import type { NatureSystem } from './nature';
import { loadRiggedGltf } from './assetPipeline';

export type EnvironmentAssetStatus = 'idle' | 'loading' | 'glb' | 'fallback';

export interface EnvironmentAssetState {
  status: EnvironmentAssetStatus;
  reedStatus: EnvironmentAssetStatus;
  lanternStatus: EnvironmentAssetStatus;
  lanternCount: number;
  lanternInstancedMeshes: number;
  reedSource: 'procedural' | 'glb';
  reedTrianglesPerClump: number;
  loadMs: number;
  error: string | null;
}

export interface EnvironmentAssetOptions {
  scene: THREE.Scene;
  nature: NatureSystem;
  colliders: Collider[];
  baseUrl?: string;
}

export const STONE_LANTERN_MODEL_URL = 'assets/models/wetland-stone-lantern.glb';
export const REED_CLUSTER_MODEL_URL = 'assets/models/wetland-reed-cluster.glb';

interface LanternPlacement {
  x: number;
  y: number;
  z: number;
  rotationY: number;
  onDeck: boolean;
}

/** Lantern spots derived from existing wetland decks and the tower approach. */
function computeLanternPlacements(): LanternPlacement[] {
  const placements: LanternPlacement[] = [];
  const addDeckLantern = (
    deck: (typeof WETLAND_DECKS)[number],
    t: number,
    side: 1 | -1,
  ): void => {
    const dx = deck.bx - deck.ax;
    const dz = deck.bz - deck.az;
    const length = Math.hypot(dx, dz) || 1;
    const ux = dx / length;
    const uz = dz / length;
    // Perpendicular pointing to the chosen deck edge.
    const px = -uz * side;
    const pz = ux * side;
    const inset = Math.min(0.85, length * 0.12);
    const along = inset + (length - inset * 2) * t;
    // Outboard of the deck lane: the base inner edge rests on the rim and the
    // body hangs over the edge, leaving the full walkway clear.
    const lateral = deck.width / 2 + 0.16;
    const x = deck.ax + ux * along + px * lateral;
    const z = deck.az + uz * along + pz * lateral;
    placements.push({
      x,
      y: deck.deckY + 0.09,
      z,
      rotationY: Math.atan2(-px, -pz),
      onDeck: true,
    });
  };
  const pier = WETLAND_DECKS[0];
  const walk = WETLAND_DECKS[1];
  if (pier) {
    addDeckLantern(pier, 0.06, 1);
    addDeckLantern(pier, 0.94, -1);
  }
  if (walk) {
    addDeckLantern(walk, 0.08, -1);
    addDeckLantern(walk, 0.92, 1);
  }
  // Tower approach: inside the flattened plateau around WETLAND_SPOTS.tower (34, 108),
  // on the south-west approach side visible from the path.
  const towerX = 30.9;
  const towerZ = 105.6;
  placements.push({
    x: towerX,
    y: Math.max(terrainHeightAt(towerX, towerZ), -0.12),
    z: towerZ,
    rotationY: -0.6,
    onDeck: false,
  });
  return placements;
}

function buildFallbackLanternPrototype(): THREE.Group {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0x7c8278, roughness: 0.92, metalness: 0 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x4c534f, roughness: 0.88, metalness: 0 });
  const warm = new THREE.MeshStandardMaterial({
    color: 0xd8b070,
    emissive: new THREE.Color('#ffb860'),
    emissiveIntensity: 0.95,
    roughness: 0.55,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.56), dark);
  base.position.y = 0.09;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.86, 6), stone);
  shaft.position.y = 0.61;
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), stone);
  shelf.position.y = 1.09;
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), warm);
  lamp.position.y = 1.3;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.3, 4), dark);
  roof.position.y = 1.6;
  roof.rotation.y = Math.PI / 4;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), stone);
  cap.position.y = 1.79;
  for (const mesh of [base, shaft, shelf, lamp, roof, cap]) {
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    group.add(mesh);
  }
  return group;
}

function buildFallbackLanterns(
  scene: THREE.Scene,
  placements: LanternPlacement[],
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'wetland-stone-lanterns-fallback';
  const prototype = buildFallbackLanternPrototype();
  for (const spot of placements) {
    const clone = prototype.clone(true);
    clone.position.set(spot.x, spot.y, spot.z);
    clone.rotation.y = spot.rotationY;
    root.add(clone);
  }
  scene.add(root);
  return root;
}

export async function loadEnvironmentAssets(options: EnvironmentAssetOptions): Promise<EnvironmentAssetState> {
  const base = options.baseUrl ?? './';
  const joined = (path: string): string => `${base}${path}`;
  const state: EnvironmentAssetState = {
    status: 'loading',
    reedStatus: 'loading',
    lanternStatus: 'loading',
    lanternCount: 0,
    lanternInstancedMeshes: 0,
    reedSource: options.nature.getDebugState().reedSource,
    reedTrianglesPerClump: options.nature.getDebugState().reedTrianglesPerClump,
    loadMs: 0,
    error: null,
  };
  const startedAt = performance.now();
  const placements = computeLanternPlacements();
  state.lanternCount = placements.length;
  const errors: string[] = [];

  const reedPromise = (async () => {
    try {
      const asset = await loadRiggedGltf(joined(REED_CLUSTER_MODEL_URL), { castShadow: false });
      let sourceMesh: THREE.Mesh | null = null;
      asset.scene.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!sourceMesh && mesh.isMesh && mesh.geometry.getAttribute('position')) sourceMesh = mesh;
      });
      if (!sourceMesh) {
        asset.dispose();
        throw new Error('reed GLB contains no mesh');
      }
      const geometry = (sourceMesh as THREE.Mesh).geometry.clone();
      const sourceMaterial = (sourceMesh as THREE.Mesh).material;
      const material = new THREE.MeshStandardMaterial({
        name: 'WetlandReedGLB',
        vertexColors: Boolean(geometry.getAttribute('color')),
        roughness: 0.94,
        metalness: 0,
        side: THREE.DoubleSide,
        color: 0xffffff,
      });
      void sourceMaterial;
      asset.dispose();
      const applied = options.nature.applyReedAsset(geometry, material);
      if (!applied) throw new Error('reed geometry rejected');
      state.reedStatus = 'glb';
    } catch (error) {
      state.reedStatus = 'fallback';
      errors.push(`reed: ${error instanceof Error ? error.message : String(error)}`);
    }
  })();

  const lanternPromise = (async () => {
    try {
      const asset = await loadRiggedGltf(joined(STONE_LANTERN_MODEL_URL), { castShadow: true });
      const primitives: THREE.Mesh[] = [];
      asset.scene.updateMatrixWorld(true);
      asset.scene.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (mesh.isMesh) primitives.push(mesh);
      });
      if (!primitives.length) {
        asset.dispose();
        throw new Error('lantern GLB contains no mesh');
      }
      const root = new THREE.Group();
      root.name = 'wetland-stone-lanterns';
      const dummy = new THREE.Object3D();
      for (const primitive of primitives) {
        const geometry = primitive.geometry.clone();
        geometry.applyMatrix4(primitive.matrixWorld);
        const material = primitive.material as THREE.Material;
        const instanced = new THREE.InstancedMesh(geometry, material, placements.length);
        placements.forEach((spot, index) => {
          dummy.position.set(spot.x, spot.y, spot.z);
          dummy.rotation.set(0, spot.rotationY, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          instanced.setMatrixAt(index, dummy.matrix);
        });
        instanced.instanceMatrix.needsUpdate = true;
        instanced.castShadow = true;
        instanced.receiveShadow = false;
        instanced.computeBoundingSphere();
        instanced.name = `wetland-stone-lantern-${primitives.indexOf(primitive)}`;
        root.add(instanced);
        state.lanternInstancedMeshes += 1;
      }
      options.scene.add(root);
      // Materials/geometries on the temporary gltf scene are the same objects
      // now owned by the InstancedMeshes — only release the loader wrapper.
      asset.mixer.stopAllAction();
      asset.mixer.uncacheRoot(asset.scene);
      state.lanternStatus = 'glb';
    } catch (error) {
      state.lanternStatus = 'fallback';
      errors.push(`lantern: ${error instanceof Error ? error.message : String(error)}`);
      buildFallbackLanterns(options.scene, placements);
      state.lanternInstancedMeshes = 0;
    }
  })();

  await Promise.all([reedPromise, lanternPromise]);

  // Collision parity: lantern footprints block the player regardless of which
  // visual variant was loaded.
  for (const spot of placements) {
    // Deck-rim lanterns stay outside the walk lane (no collider); ground
    // lanterns block like any other solid prop.
    if (!spot.onDeck) {
      options.colliders.push({ kind: 'circle', x: spot.x, z: spot.z, radius: 0.28 });
    }
  }

  state.reedSource = options.nature.getDebugState().reedSource;
  state.reedTrianglesPerClump = options.nature.getDebugState().reedTrianglesPerClump;
  state.loadMs = Math.round((performance.now() - startedAt) * 10) / 10;
  state.error = errors.length ? errors.join(' | ') : null;
  state.status = state.reedStatus === 'glb' || state.lanternStatus === 'glb' ? 'glb' : 'fallback';
  return state;
}