import * as THREE from 'three';
import type { Collider } from '../core/collision';
import { createRng } from '../core/math';
import { FROSTVEIL_BOUNDS, FROSTVEIL_PATH, FROSTVEIL_SPOTS } from './config';
import { distanceToPath, terrainHeightAt, walkableHeightAt } from './terrain';
import { createGlowTexture } from './textures';
import { loadRiggedGltf, type RiggedAsset } from './assetPipeline';
import { ResourceScope, type ScopeStats } from './resourceLifecycle';
import { MIRROR_TARGET } from './frostveilData';
import type { FrostveilWeatherKind, FrostveilWeatherState } from './frostveilWeather';

export type FrostveilLoadStatus = 'unloaded' | 'loading' | 'ready' | 'fallback';

export interface FrostveilDebugState {
  status: FrostveilLoadStatus;
  loaded: boolean;
  saltSpireSource: 'glb' | 'procedural' | 'none';
  observatorySource: 'glb' | 'procedural' | 'none';
  saltSpires: number;
  windRocks: number;
  triangles: number;
  drawCalls: number;
  /** Phase 09-C: procedural quest/puzzle props owned by the region scope. */
  questObjects: number;
  puzzleMirrors: [number, number, number];
  puzzleSolved: boolean;
  weatherKind: FrostveilWeatherKind;
  weatherParticlesVisible: number;
  /** Phase 10-C: wind direction/gust and quality-scaled particle counts. */
  windAngle: number;
  windGust: number;
  particleScale: number;
  activeDust: number;
  activeWind: number;
  scope: ScopeStats;
  loadMs: number;
  error: string | null;
}

export interface FrostveilSystem {
  readonly root: THREE.Group;
  readonly active: boolean;
  readonly loaded: boolean;
  setActive(active: boolean): void;
  setObservatoryLit(lit: boolean): void;
  /** Updates mirror orientation/glow from saved puzzle state (idempotent). */
  setPuzzleState(orientations: readonly [number, number, number], solved: boolean): void;
  /** Phase 10-C: thins salt-dust/wind motes on standard/low without changing weather rules. */
  setParticleScale(scale: number): void;
  update(
    time: number,
    dt?: number,
    focus?: { x: number; z: number },
    weather?: FrostveilWeatherState | null,
  ): void;
  dispose(): void;
  getDebugState(): FrostveilDebugState;
}

const SALT_SPIRE_URL = 'assets/models/frostveil-salt-spire.glb';
const OBSERVATORY_ARCH_URL = 'assets/models/frostveil-observatory-arch.glb';

/** Phase 10-C: deterministic slow-turning wind + low-frequency gusts for Frostveil. */
export function frostveilWindAt(time: number): { angle: number; gust: number; dirX: number; dirZ: number } {
  const angle = 0.18 + Math.sin(time * 0.11) * 0.34 + Math.sin(time * 0.037 + 1.2) * 0.12;
  const gust = 0.78 + Math.sin(time * 0.63) * 0.22 + Math.sin(time * 1.37 + 0.8) * 0.1;
  return { angle, gust, dirX: Math.cos(angle), dirZ: Math.sin(angle) * 0.85 };
}

export function isInsideFrostveil(x: number, z: number, margin = 0): boolean {
  const inRect =
    x >= FROSTVEIL_BOUNDS.minX - margin &&
    x <= FROSTVEIL_BOUNDS.maxX + margin &&
    z >= FROSTVEIL_BOUNDS.minZ - margin &&
    z <= FROSTVEIL_BOUNDS.maxZ + margin;
  const inCorridor =
    x >= FROSTVEIL_BOUNDS.corridorMinX - margin &&
    x <= FROSTVEIL_BOUNDS.corridorMaxX + margin &&
    z >= FROSTVEIL_BOUNDS.corridorMinZ - margin &&
    z <= FROSTVEIL_BOUNDS.corridorMaxZ + margin;
  return inRect || inCorridor;
}

function buildProceduralSaltSpireGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(0.12, 0.46, 2.1, 6, 3);
  geometry.translate(0, 1.05, 0);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i) / 2.1;
    colors[i * 3] = 0.66 + y * 0.16;
    colors[i * 3 + 1] = 0.84 + y * 0.09;
    colors[i * 3 + 2] = 0.92 + y * 0.05;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function buildProceduralObservatoryFallback(): THREE.Group {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#6f7d88', roughness: 0.92 });
  const bronze = new THREE.MeshStandardMaterial({ color: '#9fc0cf', roughness: 0.45, metalness: 0.5 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 3.05, 0.38, 18), stone);
  plinth.position.y = 0.19;
  group.add(plinth);
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.8, 0.82), stone);
    pillar.position.set(sx * 1.72, 1.78, 0);
    group.add(pillar);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.52, 0.9), stone);
  lintel.position.y = 3.62;
  group.add(lintel);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.075, 6, 28), bronze);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.46;
  group.add(ring);
  const obelisk = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.82, 6), bronze);
  obelisk.position.y = 0.78;
  group.add(obelisk);
  for (const mesh of group.children) {
    mesh.castShadow = true;
    mesh.receiveShadow = false;
  }
  return group;
}

export interface FrostveilOptions {
  scene: THREE.Scene;
  colliders: Collider[];
  rootScope: ResourceScope;
  baseUrl?: string;
}

export function createFrostveilSystem(options: FrostveilOptions): FrostveilSystem {
  const { scene, colliders, rootScope } = options;
  const base = options.baseUrl ?? import.meta.env.BASE_URL ?? './';
  const root = new THREE.Group();
  root.name = 'frostveil-region';
  root.visible = false;
  scene.add(root);

  let scope: ResourceScope | null = null;
  let status: FrostveilLoadStatus = 'unloaded';
  let active = false;
  let loadToken = 0;
  let loadMs = 0;
  let saltSpireSource: FrostveilDebugState['saltSpireSource'] = 'none';
  let observatorySource: FrostveilDebugState['observatorySource'] = 'none';
  let saltSpires = 0;
  let windRocks = 0;
  let triangles = 0;
  let drawCalls = 0;
  let error: string | null = null;
  const regionColliders: Collider[] = [];
  let beaconSprite: THREE.Sprite | null = null;
  let beaconMaterial: THREE.SpriteMaterial | null = null;
  let observatoryBase: THREE.Object3D | null = null;
  let observatoryLit = false;
  // Phase 09-C state (all cleared on unload; objects owned by the region scope).
  let questObjects = 0;
  let mirrorGroups: THREE.Group[] = [];
  let mirrorMaterials: THREE.MeshStandardMaterial[] = [];
  let claimGlowMaterial: THREE.MeshStandardMaterial | null = null;
  let puzzleOrientations: [number, number, number] = [0, 0, 0];
  let puzzleSolved = false;
  let weatherKind: FrostveilWeatherKind = 'calm';
  let dustPoints: THREE.Points | null = null;
  let dustMaterial: THREE.PointsMaterial | null = null;
  let dustBase: Float32Array | null = null;
  let windPoints: THREE.Points | null = null;
  let windMaterial: THREE.PointsMaterial | null = null;
  let windBase: Float32Array | null = null;
  let weatherParticlesVisible = 0;
  let frostParticleScale = 1;
  let windAngle = 0.2;
  let windGust = 1;
  let activeDustCount = 150;
  let activeWindCount = 90;

  function addRegionCollider(collider: Collider): void {
    colliders.push(collider);
    regionColliders.push(collider);
  }

  function makeMaterial(name: string, color: string, roughness: number, metalness = 0): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ name, color, roughness, metalness, vertexColors: false });
    scope?.own(material, 'material');
    return material;
  }

  function buildStaticLandmarks(currentScope: ResourceScope): void {
    const stone = makeMaterial('FrostveilStone', '#6f7d88', 0.92);
    const dark = makeMaterial('FrostveilDarkStone', '#4a5662', 0.9);
    const bronze = makeMaterial('FrostveilBronze', '#9fc0cf', 0.42, 0.5);

    // North gate salt-stele + paired posts framing the transition from Xinglan.
    const gate = new THREE.Group();
    gate.name = 'frostveil-north-gate';
    const gx = FROSTVEIL_SPOTS.northGate.x;
    const gz = FROSTVEIL_SPOTS.northGate.z;
    gate.position.set(gx, terrainHeightAt(gx, gz) + 0.04, gz);
    for (const sx of [-1.65, 1.65]) {
      const postGeometry = new THREE.CylinderGeometry(0.24, 0.34, 2.5, 7);
      currentScope.own(postGeometry, 'geometry');
      const post = new THREE.Mesh(postGeometry, stone);
      post.position.set(sx, 1.25, 0);
      post.castShadow = true;
      gate.add(post);
      addRegionCollider({ kind: 'circle', x: gx + sx, z: gz, radius: 0.38 });
      const capGeometry = new THREE.OctahedronGeometry(0.2, 0);
      currentScope.own(capGeometry, 'geometry');
      const cap = new THREE.Mesh(capGeometry, bronze);
      cap.position.set(sx, 2.68, 0);
      gate.add(cap);
    }
    const steleGeometry = new THREE.BoxGeometry(1.1, 1.65, 0.28);
    currentScope.own(steleGeometry, 'geometry');
    const stele = new THREE.Mesh(steleGeometry, dark);
    stele.position.set(2.55, 0.82, -0.25);
    stele.rotation.y = -0.22;
    stele.castShadow = true;
    gate.add(stele);
    addRegionCollider({ kind: 'circle', x: gx + 2.55, z: gz - 0.25, radius: 0.6 });
    root.add(gate);

    // Basin degree stone: an old circular survey slab with an ice-blue inlay.
    const basin = new THREE.Group();
    basin.name = 'frostveil-basin-inscription';
    const bx = FROSTVEIL_SPOTS.basinShrine.x;
    const bz = FROSTVEIL_SPOTS.basinShrine.z;
    basin.position.set(bx, terrainHeightAt(bx, bz), bz);
    const baseGeometry = new THREE.CylinderGeometry(1.05, 1.25, 0.42, 10);
    currentScope.own(baseGeometry, 'geometry');
    const baseMesh = new THREE.Mesh(baseGeometry, stone);
    baseMesh.position.y = 0.21;
    baseMesh.castShadow = true;
    basin.add(baseMesh);
    const ringGeometry = new THREE.TorusGeometry(0.72, 0.07, 6, 24);
    currentScope.own(ringGeometry, 'geometry');
    const ring = new THREE.Mesh(ringGeometry, bronze);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.45;
    basin.add(ring);
    addRegionCollider({ kind: 'circle', x: bx, z: bz, radius: 1.2 });
    root.add(basin);

    // Listening Wind Stone on the ridge saddle.
    const ridge = new THREE.Group();
    ridge.name = 'frostveil-wind-stone';
    const rx = FROSTVEIL_SPOTS.windRidge.x;
    const rz = FROSTVEIL_SPOTS.windRidge.z;
    ridge.position.set(rx, terrainHeightAt(rx, rz), rz);
    const monolithGeometry = new THREE.CylinderGeometry(0.28, 0.52, 2.6, 6, 3);
    currentScope.own(monolithGeometry, 'geometry');
    const monolith = new THREE.Mesh(monolithGeometry, dark);
    monolith.position.y = 1.3;
    monolith.rotation.z = 0.08;
    monolith.castShadow = true;
    ridge.add(monolith);
    const vaneGeometry = new THREE.TorusGeometry(0.45, 0.05, 6, 18, Math.PI * 1.35);
    currentScope.own(vaneGeometry, 'geometry');
    const vane = new THREE.Mesh(vaneGeometry, bronze);
    vane.position.set(0.18, 2.25, 0);
    vane.rotation.y = 0.7;
    ridge.add(vane);
    addRegionCollider({ kind: 'circle', x: rx, z: rz, radius: 0.58 });
    root.add(ridge);

    // Observatory glow sprite (additive, owned texture) toggled by quest state.
    const glowTexture = scope?.own(createGlowTexture(), 'texture') ?? createGlowTexture();
    beaconMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      color: '#bfe8ff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    currentScope.own(beaconMaterial, 'material');
    beaconSprite = new THREE.Sprite(beaconMaterial);
    beaconSprite.position.set(
      FROSTVEIL_SPOTS.observatory.x,
      terrainHeightAt(FROSTVEIL_SPOTS.observatory.x, FROSTVEIL_SPOTS.observatory.z) + 4.9,
      FROSTVEIL_SPOTS.observatory.z,
    );
    beaconSprite.scale.setScalar(4.2);
    root.add(beaconSprite);
  }

  function applyPuzzleVisuals(): void {
    mirrorGroups.forEach((group, index) => {
      group.rotation.y = -(puzzleOrientations[index] ?? 0) * Math.PI / 2;
    });
    for (const material of mirrorMaterials) {
      material.emissiveIntensity = puzzleSolved ? 0.85 : 0.24;
      material.color.set(puzzleSolved ? '#e8fbff' : '#cfe9ff');
    }
    if (claimGlowMaterial) {
      claimGlowMaterial.emissiveIntensity = puzzleSolved ? 0.85 : 0.18;
    }
  }

  /**
   * Phase 09-C: lightweight procedural quest props, the three-mirror ruin
   * puzzle, and two points-based weather layers. Everything created here is
   * owned by the region ResourceScope and released with it on region exit.
   */
  function buildPhase09Content(currentScope: ResourceScope): void {
    questObjects = 0;
    mirrorGroups = [];
    mirrorMaterials = [];
    claimGlowMaterial = null;
    const sealSalt = makeMaterial('FrostveilSealSalt', '#d7f1fb', 0.3, 0.18);
    sealSalt.emissive.set('#2a5a6a');
    sealSalt.emissiveIntensity = 0.12;
    const ironDark = makeMaterial('FrostveilIronDark', '#3f4750', 0.82, 0.25);
    const cloth = new THREE.MeshStandardMaterial({
      name: 'FrostveilWindCloth',
      color: '#b46a4e',
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    currentScope.own(cloth, 'material');
    const glint = new THREE.MeshStandardMaterial({
      name: 'FrostveilGlyphGlow',
      color: '#8fd6ea',
      roughness: 0.35,
      metalness: 0.2,
      emissive: '#3b93b0',
      emissiveIntensity: 0.34,
    });
    currentScope.own(glint, 'material');

    const addMesh = (
      group: THREE.Group,
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      x: number,
      y: number,
      z: number,
      rotationY = 0,
      castShadow = true,
    ): THREE.Mesh => {
      currentScope.own(geometry, 'geometry');
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotationY;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      group.add(mesh);
      questObjects += 1;
      return mesh;
    };
    const placeGroup = (name: string, x: number, z: number): THREE.Group => {
      const group = new THREE.Group();
      group.name = name;
      group.position.set(x, terrainHeightAt(x, z), z);
      root.add(group);
      return group;
    };

    // Side quest A — 盐镜中的旧影
    const archiveCase = placeGroup('frostveil-archive-case', 12.5, -103.2);
    addMesh(archiveCase, new THREE.BoxGeometry(0.82, 0.46, 0.56), ironDark, 0, 0.23, 0, 0.18);
    const caseLid = addMesh(archiveCase, new THREE.BoxGeometry(0.9, 0.1, 0.62), sealSalt, 0.02, 0.5, 0, 0.18);
    caseLid.rotation.z = 0.06;
    addMesh(archiveCase, new THREE.BoxGeometry(0.24, 0.12, 0.08), glint, 0.4, 0.3, 0.25, 0.18, false);
    addRegionCollider({ kind: 'circle', x: 12.5, z: -103.2, radius: 0.56 });

    const archiveMirror = placeGroup('frostveil-archive-mirror', 14.5, -107.5);
    addMesh(archiveMirror, new THREE.CylinderGeometry(0.42, 0.52, 0.55, 8), ironDark, 0, 0.275, 0);
    const archiveDisc = addMesh(archiveMirror, new THREE.CircleGeometry(0.48, 20), sealSalt, 0, 0.62, 0, 0, false);
    archiveDisc.rotation.x = -Math.PI / 2;
    const archiveRing = addMesh(archiveMirror, new THREE.TorusGeometry(0.5, 0.045, 6, 20), glint, 0, 0.63, 0, 0, false);
    archiveRing.rotation.x = Math.PI / 2;
    addRegionCollider({ kind: 'circle', x: 14.5, z: -107.5, radius: 0.55 });

    const archiveLedger = placeGroup('frostveil-archive-ledger', 19.0, -131.0);
    addMesh(archiveLedger, new THREE.BoxGeometry(0.26, 1.0, 0.26), ironDark, 0, 0.5, 0, -0.25);
    const lectern = addMesh(archiveLedger, new THREE.BoxGeometry(0.74, 0.1, 0.54), ironDark, 0, 1.02, 0, -0.25);
    lectern.rotation.x = -0.32;
    const book = addMesh(archiveLedger, new THREE.BoxGeometry(0.44, 0.07, 0.34), cloth, 0, 1.12, 0.02, -0.25);
    book.rotation.x = -0.32;
    addRegionCollider({ kind: 'circle', x: 19.0, z: -131.0, radius: 0.46 });

    // Side quest B — 听风者的遗愿
    const windStrip = placeGroup('frostveil-wind-strip', 28.5, -141.5);
    addMesh(windStrip, new THREE.CylinderGeometry(0.06, 0.09, 2.5, 6), ironDark, 0, 1.25, 0);
    const stripCloth = addMesh(windStrip, new THREE.PlaneGeometry(0.38, 1.1), cloth, 0.22, 1.72, 0, 0.25, false);
    stripCloth.rotation.z = -0.12;
    addRegionCollider({ kind: 'circle', x: 28.5, z: -141.5, radius: 0.26 });

    const ridgeOverlook = placeGroup('frostveil-ridge-overlook', 22.0, -139.0);
    addMesh(ridgeOverlook, new THREE.CylinderGeometry(0.82, 0.98, 0.24, 9), ironDark, 0, 0.12, 0);
    addMesh(ridgeOverlook, new THREE.TorusGeometry(0.52, 0.035, 5, 16), glint, 0, 0.255, 0, 0, false).rotation.x = Math.PI / 2;
    addRegionCollider({ kind: 'circle', x: 22.0, z: -139.0, radius: 0.85 });

    const windStele = placeGroup('frostveil-wind-stele', -6.2, -171.5);
    addMesh(windStele, new THREE.BoxGeometry(0.74, 1.7, 0.3), ironDark, 0, 0.85, 0, 0.22);
    addMesh(windStele, new THREE.BoxGeometry(0.18, 1.15, 0.03), glint, 0.02, 0.92, 0.17, 0.22, false);
    addRegionCollider({ kind: 'circle', x: -6.2, z: -171.5, radius: 0.52 });

    // Ruin puzzle — 星光三镜
    const clueStele = placeGroup('frostveil-puzzle-clue-stele', -13.0, -172.5);
    addMesh(clueStele, new THREE.BoxGeometry(1.12, 1.52, 0.32), ironDark, 0, 0.76, 0, -0.3);
    addMesh(clueStele, new THREE.BoxGeometry(0.74, 0.62, 0.035), glint, 0, 1.05, 0.18, -0.3, false);
    for (const [cx, cy] of [[-0.22, 1.18], [0.02, 1.02], [0.22, 1.2]] as const) {
      const marker = addMesh(clueStele, new THREE.OctahedronGeometry(0.075, 0), sealSalt, cx, cy, 0.2, -0.3, false);
      marker.castShadow = false;
    }
    addRegionCollider({ kind: 'circle', x: -13.0, z: -172.5, radius: 0.66 });

    const mirrorPositions: ReadonlyArray<readonly [number, number]> = [[-15.0, -179.0], [-10.0, -181.0], [-5.0, -179.0]];
    mirrorPositions.forEach(([mx, mz], index) => {
      const group = placeGroup(`frostveil-puzzle-mirror-${index}`, mx, mz);
      addMesh(group, new THREE.CylinderGeometry(0.36, 0.52, 0.86, 8), ironDark, 0, 0.43, 0);
      const mirrorMaterial = new THREE.MeshStandardMaterial({
        name: `FrostveilStarMirror-${index}`,
        color: '#cfe9ff',
        metalness: 0.72,
        roughness: 0.12,
        emissive: '#3a6a80',
        emissiveIntensity: 0.24,
        side: THREE.DoubleSide,
      });
      currentScope.own(mirrorMaterial, 'material');
      mirrorMaterials.push(mirrorMaterial);
      addMesh(group, new THREE.CircleGeometry(0.58, 24), mirrorMaterial, 0, 1.55, 0, 0, false);
      const frame = addMesh(group, new THREE.TorusGeometry(0.59, 0.055, 6, 24), glint, 0, 1.55, 0.02, 0, false);
      frame.castShadow = true;
      addMesh(group, new THREE.CylinderGeometry(0.045, 0.06, 0.72, 5), ironDark, 0, 1.06, 0);
      // North-pointing needle makes each mirror's orientation readable from the approach path.
      const needle = addMesh(group, new THREE.ConeGeometry(0.12, 0.44, 4), glint, 0, 2.38, -0.26, 0, false);
      needle.rotation.x = -Math.PI / 2;
      addRegionCollider({ kind: 'circle', x: mx, z: mz, radius: 0.52 });
      mirrorGroups.push(group);
    });

    const claimPedestal = placeGroup('frostveil-puzzle-claim', -10.0, -177.2);
    addMesh(claimPedestal, new THREE.CylinderGeometry(0.56, 0.72, 0.56, 9), ironDark, 0, 0.28, 0);
    addMesh(claimPedestal, new THREE.CylinderGeometry(0.43, 0.32, 0.16, 10), sealSalt, 0, 0.64, 0);
    claimGlowMaterial = new THREE.MeshStandardMaterial({
      name: 'FrostveilClaimCore',
      color: '#bfe8ff',
      roughness: 0.25,
      metalness: 0.35,
      emissive: '#7fd4f4',
      emissiveIntensity: 0.14,
    });
    currentScope.own(claimGlowMaterial, 'material');
    addMesh(claimPedestal, new THREE.OctahedronGeometry(0.19, 0), claimGlowMaterial, 0, 0.9, 0, 0, false);
    addRegionCollider({ kind: 'circle', x: -10.0, z: -177.2, radius: 0.6 });

    // Lightweight weather layers: salt-dust (warm white) and cold-wind ice motes.
    const rngDust = createRng(9901);
    dustBase = new Float32Array(150 * 3);
    for (let i = 0; i < 150; i += 1) {
      dustBase[i * 3] = (rngDust() - 0.5) * 38;
      dustBase[i * 3 + 1] = rngDust() * 7;
      dustBase[i * 3 + 2] = (rngDust() - 0.5) * 38;
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustBase, 3));
    currentScope.own(dustGeometry, 'geometry');
    dustMaterial = new THREE.PointsMaterial({
      name: 'FrostveilSaltDust',
      color: '#f3ead2',
      size: 0.085,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    currentScope.own(dustMaterial, 'material');
    dustPoints = new THREE.Points(dustGeometry, dustMaterial);
    dustPoints.name = 'frostveil-weather-salt-dust';
    dustPoints.frustumCulled = false;
    dustPoints.visible = false;
    root.add(dustPoints);

    const rngWind = createRng(9917);
    windBase = new Float32Array(90 * 3);
    for (let i = 0; i < 90; i += 1) {
      windBase[i * 3] = (rngWind() - 0.5) * 34;
      windBase[i * 3 + 1] = 0.4 + rngWind() * 5.5;
      windBase[i * 3 + 2] = (rngWind() - 0.5) * 34;
    }
    const windGeometry = new THREE.BufferGeometry();
    windGeometry.setAttribute('position', new THREE.BufferAttribute(windBase, 3));
    currentScope.own(windGeometry, 'geometry');
    windMaterial = new THREE.PointsMaterial({
      name: 'FrostveilColdWindMotes',
      color: '#dff2ff',
      size: 0.06,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    currentScope.own(windMaterial, 'material');
    windPoints = new THREE.Points(windGeometry, windMaterial);
    windPoints.name = 'frostveil-weather-cold-wind';
    windPoints.frustumCulled = false;
    windPoints.visible = false;
    root.add(windPoints);

    drawCalls += questObjects;
    applyPuzzleVisuals();
  }

  function buildSaltSpires(currentScope: ResourceScope, geometry: THREE.BufferGeometry, material: THREE.Material, source: 'glb' | 'procedural'): void {
    const rng = createRng(8041);
    const matrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    let attempts = 0;
    while (matrices.length < 72 && attempts < 1600) {
      attempts += 1;
      const x = (rng() - 0.5) * 92;
      const z = -72 - rng() * 112;
      if (x < FROSTVEIL_BOUNDS.minX + 4 || x > FROSTVEIL_BOUNDS.maxX - 4) continue;
      if (z < FROSTVEIL_BOUNDS.minZ + 4) continue;
      // Phase 09-C: keep the main path camera corridor and the observatory
      // approach/teleport view clear of large instanced spires.
      if (distanceToPath(x, z) < 5.0) continue;
      if (Math.hypot(x - FROSTVEIL_SPOTS.observatory.x, z - FROSTVEIL_SPOTS.observatory.z) < 16) continue;
      const basinDistance = Math.hypot(x - FROSTVEIL_SPOTS.basin.x, (z - FROSTVEIL_SPOTS.basin.z) * 0.82);
      if (basinDistance < 12.5) continue;
      if (terrainHeightAt(x, z) < 1.45) continue;
      const scale = 0.55 + rng() * 0.95;
      dummy.position.set(x, terrainHeightAt(x, z) - 0.05, z);
      dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
      dummy.scale.set(scale, scale * (0.8 + rng() * 0.5), scale);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
    }
    saltSpires = matrices.length;
    if (!saltSpires) return;
    const instanced = new THREE.InstancedMesh(geometry, material, saltSpires);
    instanced.name = `frostveil-salt-spires-${source}`;
    matrices.forEach((matrix, index) => instanced.setMatrixAt(index, matrix));
    instanced.instanceMatrix.needsUpdate = true;
    instanced.castShadow = true;
    instanced.receiveShadow = false;
    instanced.computeBoundingSphere();
    root.add(instanced);
    currentScope.own(instanced, 'other', () => instanced.dispose());
    saltSpireSource = source;
    drawCalls += 1;
    const indexCount = geometry.index ? geometry.index.count : geometry.getAttribute('position')?.count ?? 0;
    triangles += Math.floor(indexCount / 3) * saltSpires;
  }

  function buildWindRocks(currentScope: ResourceScope): void {
    const rng = createRng(9317);
    const geometry = new THREE.IcosahedronGeometry(1, 1);
    const position = geometry.getAttribute('position');
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i += 1) {
      const n = 0.85 + ((Math.sin(position.getX(i) * 6.3 + position.getY(i) * 4.1 + position.getZ(i) * 7.7) * 43758.5) % 1 + 1) % 1 * 0.2;
      position.setXYZ(
        i,
        position.getX(i) * (0.75 + rng() * 0.45),
        position.getY(i) * (0.55 + rng() * 0.35),
        position.getZ(i) * (0.75 + rng() * 0.45),
      );
      colors[i * 3] = 0.44 * n;
      colors[i * 3 + 1] = 0.51 * n;
      colors[i * 3 + 2] = 0.59 * n;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    currentScope.own(geometry, 'geometry');
    const material = new THREE.MeshStandardMaterial({
      name: 'FrostveilWindRock',
      vertexColors: true,
      roughness: 0.96,
      metalness: 0,
    });
    currentScope.own(material, 'material');
    const matrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    let attempts = 0;
    while (matrices.length < 46 && attempts < 1400) {
      attempts += 1;
      const x = (rng() - 0.5) * 100;
      const z = -72 - rng() * 112;
      if (x < FROSTVEIL_BOUNDS.minX + 3 || x > FROSTVEIL_BOUNDS.maxX - 3) continue;
      if (z < FROSTVEIL_BOUNDS.minZ + 3) continue;
      if (distanceToPath(x, z) < 5.6) continue;
      if (Math.hypot(x - FROSTVEIL_SPOTS.basin.x, (z - FROSTVEIL_SPOTS.basin.z) * 0.82) < 14) continue;
      if (Math.hypot(x - FROSTVEIL_SPOTS.observatory.x, z - FROSTVEIL_SPOTS.observatory.z) < 17) continue;
      const ridgeWeight = Math.exp(-((x - 27) ** 2 + (z + 145) ** 2) / (2 * 24 * 24));
      const scale = 0.55 + ridgeWeight * 1.2 + rng() * 0.65;
      dummy.position.set(x, terrainHeightAt(x, z) + scale * 0.16, z);
      dummy.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.3);
      dummy.scale.set(scale * (0.8 + rng() * 0.5), scale * (0.55 + rng() * 0.35), scale * (0.8 + rng() * 0.5));
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
    }
    windRocks = matrices.length;
    if (!windRocks) return;
    const instanced = new THREE.InstancedMesh(geometry, material, windRocks);
    instanced.name = 'frostveil-wind-rocks';
    matrices.forEach((matrix, index) => instanced.setMatrixAt(index, matrix));
    instanced.instanceMatrix.needsUpdate = true;
    instanced.castShadow = true;
    instanced.receiveShadow = true;
    instanced.computeBoundingSphere();
    root.add(instanced);
    currentScope.own(instanced, 'other', () => instanced.dispose());
    drawCalls += 1;
    const indexCount = geometry.index ? geometry.index.count : geometry.getAttribute('position')?.count ?? 0;
    triangles += Math.floor(indexCount / 3) * windRocks;
  }

  function buildSaltMirror(currentScope: ResourceScope): void {
    const geometry = new THREE.CircleGeometry(12.8, 40);
    geometry.rotateX(-Math.PI / 2);
    currentScope.own(geometry, 'geometry');
    const material = new THREE.MeshStandardMaterial({
      name: 'FrostveilSaltMirror',
      color: '#c6e8f2',
      roughness: 0.28,
      metalness: 0.3,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    currentScope.own(material, 'material');
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'frostveil-salt-mirror';
    mesh.position.set(
      FROSTVEIL_SPOTS.basin.x,
      1.17,
      FROSTVEIL_SPOTS.basin.z,
    );
    mesh.receiveShadow = false;
    mesh.castShadow = false;
    mesh.renderOrder = 1;
    root.add(mesh);
    drawCalls += 1;
    triangles += 40 * 2;
  }

  async function loadRegion(token: number): Promise<void> {
    const currentScope = scope;
    if (!currentScope) return;
    const startedAt = performance.now();
    status = 'loading';
    const joined = (path: string): string => `${base}${path}`;

    try {
      const saltAsset: RiggedAsset = await loadRiggedGltf(joined(SALT_SPIRE_URL), { castShadow: true });
      if (token !== loadToken || !scope) {
        saltAsset.dispose();
        return;
      }
      let sourceMesh: THREE.Mesh | null = null;
      saltAsset.scene.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!sourceMesh && mesh.isMesh && mesh.geometry.getAttribute('position')) sourceMesh = mesh;
      });
      if (!sourceMesh) {
        saltAsset.dispose();
        throw new Error('salt spire GLB contains no mesh');
      }
      const geometry = currentScope.own((sourceMesh as THREE.Mesh).geometry.clone(), 'geometry');
      const material = currentScope.own(new THREE.MeshStandardMaterial({
        name: 'FrostveilSaltSpireGLB',
        vertexColors: Boolean(geometry.getAttribute('color')),
        roughness: 0.46,
        metalness: 0.05,
        color: 0xf2f6f7,
      }), 'material');
      saltAsset.dispose();
      buildSaltSpires(currentScope, geometry, material, 'glb');
    } catch (err) {
      if (token !== loadToken) return;
      error = err instanceof Error ? err.message : String(err);
      saltSpireSource = 'procedural';
      const geometry = currentScope.own(buildProceduralSaltSpireGeometry(), 'geometry');
      const material = currentScope.own(new THREE.MeshStandardMaterial({
        name: 'FrostveilSaltSpireFallback',
        vertexColors: true,
        roughness: 0.52,
        metalness: 0.04,
        color: 0xf2f6f7,
      }), 'material');
      buildSaltSpires(currentScope, geometry, material, 'procedural');
    }

    try {
      const archAsset: RiggedAsset = await loadRiggedGltf(joined(OBSERVATORY_ARCH_URL), { castShadow: true });
      if (token !== loadToken || !scope) {
        archAsset.dispose();
        return;
      }
      const group = archAsset.scene;
      group.position.set(
        FROSTVEIL_SPOTS.observatory.x,
        walkableHeightAt(FROSTVEIL_SPOTS.observatory.x, FROSTVEIL_SPOTS.observatory.z) - 0.16,
        FROSTVEIL_SPOTS.observatory.z,
      );
      group.rotation.y = 0;
      group.name = 'frostveil-observatory-arch';
      archAsset.scene.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        currentScope.own(mesh.geometry, 'geometry');
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of materials) if (mat) currentScope.own(mat, 'material');
        const count = mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.getAttribute('position')?.count ?? 0;
        triangles += Math.floor(count / 3);
      });
      currentScope.own(archAsset, 'other', () => archAsset.dispose());
      root.add(group);
      observatoryBase = group;
      observatorySource = 'glb';
      drawCalls += 2;
      // Colliders for the two arch pillars (world coordinates).
      addRegionCollider({
        kind: 'circle',
        x: FROSTVEIL_SPOTS.observatory.x - 1.72,
        z: FROSTVEIL_SPOTS.observatory.z,
        radius: 0.56,
      });
      addRegionCollider({
        kind: 'circle',
        x: FROSTVEIL_SPOTS.observatory.x + 1.72,
        z: FROSTVEIL_SPOTS.observatory.z,
        radius: 0.56,
      });
    } catch (err) {
      if (token !== loadToken) return;
      const message = err instanceof Error ? err.message : String(err);
      error = error ? `${error}; ${message}` : message;
      observatorySource = 'procedural';
      const fallback = buildProceduralObservatoryFallback();
      fallback.position.set(
        FROSTVEIL_SPOTS.observatory.x,
        walkableHeightAt(FROSTVEIL_SPOTS.observatory.x, FROSTVEIL_SPOTS.observatory.z) - 0.16,
        FROSTVEIL_SPOTS.observatory.z,
      );
      fallback.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        currentScope.own(mesh.geometry, 'geometry');
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) if (mat) currentScope.own(mat, 'material');
      });
      root.add(fallback);
      observatoryBase = fallback;
      drawCalls += 5;
    }

    if (token !== loadToken) return;
    buildWindRocks(currentScope);
    buildSaltMirror(currentScope);
    buildStaticLandmarks(currentScope);
    buildPhase09Content(currentScope);
    loadMs = Math.round((performance.now() - startedAt) * 10) / 10;
    status = 'ready';
  }

  function ensureLoaded(): void {
    if (scope) return;
    scope = new ResourceScope('frostveil-region', rootScope);
    active = true;
    root.visible = true;
    saltSpires = 0;
    windRocks = 0;
    triangles = 0;
    drawCalls = 0;
    loadMs = 0;
    error = null;
    saltSpireSource = 'none';
    observatorySource = 'none';
    beaconSprite = null;
    beaconMaterial = null;
    observatoryBase = null;
    questObjects = 0;
    mirrorGroups = [];
    mirrorMaterials = [];
    claimGlowMaterial = null;
    puzzleOrientations = [0, 0, 0];
    puzzleSolved = false;
    weatherKind = 'calm';
    dustPoints = null;
    dustMaterial = null;
    dustBase = null;
    windPoints = null;
    windMaterial = null;
    windBase = null;
    weatherParticlesVisible = 0;
    loadToken += 1;
    void loadRegion(loadToken);
  }

  function unload(): void {
    if (!scope) return;
    loadToken += 1;
    for (const collider of regionColliders) {
      const index = colliders.indexOf(collider);
      if (index >= 0) colliders.splice(index, 1);
    }
    regionColliders.length = 0;
    root.clear();
    root.visible = false;
    scope.dispose();
    scope = null;
    active = false;
    status = 'unloaded';
    saltSpires = 0;
    windRocks = 0;
    triangles = 0;
    drawCalls = 0;
    saltSpireSource = 'none';
    observatorySource = 'none';
    beaconSprite = null;
    beaconMaterial = null;
    observatoryBase = null;
    questObjects = 0;
    mirrorGroups = [];
    mirrorMaterials = [];
    claimGlowMaterial = null;
    puzzleOrientations = [0, 0, 0];
    puzzleSolved = false;
    weatherKind = 'calm';
    dustPoints = null;
    dustMaterial = null;
    dustBase = null;
    windPoints = null;
    windMaterial = null;
    windBase = null;
    weatherParticlesVisible = 0;
  }

  return {
    root,
    get active() {
      return active;
    },
    get loaded() {
      return scope !== null && status === 'ready';
    },
    setActive(next) {
      if (next) {
        if (!scope) ensureLoaded();
        else {
          active = true;
          root.visible = true;
        }
      } else if (scope) {
        unload();
      }
    },
    setObservatoryLit(lit) {
      observatoryLit = lit;
      if (beaconMaterial) beaconMaterial.opacity = lit ? 0.7 : 0;
    },
    setPuzzleState(orientations, solved) {
      puzzleOrientations = [
        Math.max(0, Math.min(3, Math.trunc(orientations[0]))),
        Math.max(0, Math.min(3, Math.trunc(orientations[1]))),
        Math.max(0, Math.min(3, Math.trunc(orientations[2]))),
      ];
      puzzleSolved = solved || (
        puzzleOrientations[0] === MIRROR_TARGET[0] &&
        puzzleOrientations[1] === MIRROR_TARGET[1] &&
        puzzleOrientations[2] === MIRROR_TARGET[2]
      );
      applyPuzzleVisuals();
    },
    setParticleScale(scale) {
      frostParticleScale = Math.max(0.35, Math.min(1, Number.isFinite(scale) ? scale : 1));
    },
    update(time, dt = 0, focus, weather) {
      if (beaconSprite && beaconMaterial) {
        if (!observatoryLit) {
          beaconMaterial.opacity = 0;
        } else {
          const pulse = 0.72 + Math.sin(time * 1.8) * 0.22;
          beaconSprite.scale.setScalar((observatoryBase ? 4.1 : 3.4) * pulse);
          beaconMaterial.opacity = 0.55 + Math.sin(time * 1.8) * 0.16;
        }
      }
      weatherKind = weather?.kind ?? 'calm';
      // Phase 10-C: slowly turning wind + low-frequency gusts drive both layers.
      const wind = frostveilWindAt(time);
      windAngle = wind.angle;
      windGust = wind.gust;
      const windDirX = wind.dirX;
      const windDirZ = wind.dirZ;
      activeDustCount = Math.max(12, Math.round(150 * frostParticleScale));
      activeWindCount = Math.max(8, Math.round(90 * frostParticleScale));
      // Salt-dust layer: slow diagonal drift, visible only during salt-dust.
      if (dustPoints && dustMaterial && dustBase) {
        if (dustPoints.geometry.drawRange.count !== activeDustCount) {
          dustPoints.geometry.setDrawRange(0, activeDustCount);
        }
        const strength = weather?.kind === 'salt-dust' ? weather.dustStrength : 0;
        dustPoints.visible = active && strength > 0.02;
        const dustTarget = 0.42 * strength * (0.86 + 0.14 * windGust);
        dustMaterial.opacity = Number.isFinite(dt) ? dustMaterial.opacity + (dustTarget - dustMaterial.opacity) * Math.min(1, dt * 1.8) : dustTarget;
        if (dustPoints.visible) {
          const attribute = dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = attribute.array as Float32Array;
          const drift = dt > 0 ? dt : 0.016;
          for (let i = 0; i < 150; i += 1) {
            const speed = (3.2 + (i % 5) * 0.32) * (0.65 + windGust * 0.55);
            let x = arr[i * 3] + drift * speed * windDirX;
            let y = arr[i * 3 + 1] + Math.sin(time * 1.7 + i) * drift * 0.25;
            let z = arr[i * 3 + 2] + drift * speed * windDirZ;
            if (x > 19) x = -19;
            else if (x < -19) x = 19;
            if (z > 19) z = -19;
            else if (z < -19) z = 19;
            if (y > 7.2) y = 0.35;
            arr[i * 3] = x;
            arr[i * 3 + 1] = y;
            arr[i * 3 + 2] = z;
          }
          attribute.needsUpdate = true;
          if (focus) dustPoints.position.set(focus.x, terrainHeightAt(focus.x, focus.z) + 1.2, focus.z);
        }
      }
      // Cold-wind layer: faster pale motes streaming along the current wind direction.
      if (windPoints && windMaterial && windBase) {
        if (windPoints.geometry.drawRange.count !== activeWindCount) {
          windPoints.geometry.setDrawRange(0, activeWindCount);
        }
        const strength = weather?.kind === 'cold-wind' ? weather.windStrength : 0;
        windPoints.visible = active && strength > 0.02;
        const windTarget = 0.3 * strength * (0.85 + 0.15 * windGust);
        windMaterial.opacity = Number.isFinite(dt) ? windMaterial.opacity + (windTarget - windMaterial.opacity) * Math.min(1, dt * 2.2) : windTarget;
        if (windPoints.visible) {
          const attribute = windPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = attribute.array as Float32Array;
          const drift = dt > 0 ? dt : 0.016;
          for (let i = 0; i < 90; i += 1) {
            const speed = (8.5 + (i % 7) * 0.55) * (0.7 + windGust * 0.45);
            let x = arr[i * 3] + drift * speed * windDirX;
            let y = arr[i * 3 + 1] + Math.sin(time * 2.4 + i * 0.7) * drift * 0.6;
            let z = arr[i * 3 + 2] + drift * speed * windDirZ;
            if (x > 17) x = -17;
            else if (x < -17) x = 17;
            if (z > 17) z = -17;
            else if (z < -17) z = 17;
            if (y > 6) y = 0.4;
            if (y < 0.2) y = 5.7;
            arr[i * 3] = x;
            arr[i * 3 + 1] = y;
            arr[i * 3 + 2] = z;
          }
          attribute.needsUpdate = true;
          if (focus) windPoints.position.set(focus.x, terrainHeightAt(focus.x, focus.z) + 1.0, focus.z);
        }
      }
      weatherParticlesVisible = (dustPoints?.visible ? 1 : 0) + (windPoints?.visible ? 1 : 0);
    },
    dispose() {
      unload();
      scene.remove(root);
    },
    getDebugState() {
      return {
        status,
        loaded: scope !== null && status === 'ready',
        saltSpireSource,
        observatorySource,
        saltSpires,
        windRocks,
        triangles,
        drawCalls,
        questObjects,
        puzzleMirrors: [puzzleOrientations[0], puzzleOrientations[1], puzzleOrientations[2]],
        puzzleSolved,
        weatherKind,
        weatherParticlesVisible,
        windAngle: Math.round(windAngle * 1000) / 1000,
        windGust: Math.round(windGust * 1000) / 1000,
        particleScale: frostParticleScale,
        activeDust: activeDustCount,
        activeWind: activeWindCount,
        scope: scope
          ? scope.stats
          : { id: 'frostveil-region-inactive', liveResources: 0, liveByKind: {}, acquired: 0, released: 0, disposed: 0 },
        loadMs,
        error,
      };
    },
  };
}

/** Exposed for tests: confirms the route visits all four vertical-slice beats. */
export const FROSTVEIL_ROUTE_ANCHORS = {
  gate: FROSTVEIL_SPOTS.northGate,
  basin: FROSTVEIL_SPOTS.basin,
  ridge: FROSTVEIL_SPOTS.windRidge,
  observatory: FROSTVEIL_SPOTS.observatory,
  pathLength: FROSTVEIL_PATH.length,
} as const;