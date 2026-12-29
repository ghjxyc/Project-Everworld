/**
 * Phase 07-C isolated graybox viewer (dev preview only).
 * Entry: graybox.html — never imported by the main game bundle, no save I/O.
 */
import * as THREE from 'three';
import {
  GRAYBOX_GATE,
  GRAYBOX_TERRAIN,
  GRAYBOX_ZONES,
  grayboxHeightAt,
  isGrayboxWalkable,
  resolveGrayboxPosition,
} from './terrain';

interface GrayboxSnapshot {
  ready: boolean;
  isolated: true;
  region: string;
  player: { x: number; y: number; z: number; yaw: number };
  camera: { x: number; y: number; z: number };
  terrain: { width: number; depth: number; segmentsX: number; segmentsZ: number; triangles: number };
  zone: string;
  render: { calls: number; triangles: number; geometries: number; textures: number; programs: number };
  perf: {
    frames: number;
    fps: number;
    p50: number;
    p95: number;
    p99: number;
    max: number;
    over16_67: number;
    over33_33: number;
    windowMs: number;
  };
  heapMB: number | null;
  loadMs: number;
  resources: { rockInstances: number; reedInstances: number; archInstances: number; total: number };
  walkableSamples: { gate: boolean; basin: boolean; ridge: boolean; eastShelf: boolean; outOfBounds: boolean };
}

interface GrayboxApi {
  getSnapshot(): GrayboxSnapshot;
  resetPerf(): void;
  teleport(x: number, z: number, yaw?: number): GrayboxSnapshot;
}

declare global {
  interface Window {
    __GRAYBOX__?: GrayboxApi;
  }
}

const loadStart = performance.now();
const canvas = document.getElementById('graybox-canvas') as HTMLCanvasElement;
const hud = document.getElementById('graybox-hud') as HTMLDivElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#bfd9dd');
scene.fog = new THREE.FogExp2('#c7dde0', 0.0085);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 320);

scene.add(new THREE.HemisphereLight('#e6fbff', '#7d8b70', 1.35));
const sun = new THREE.DirectionalLight('#fff1d6', 2.1);
sun.position.set(-60, 80, 35);
scene.add(sun);

// ---------- Terrain mesh from the shared heightfield ----------
const { width, depth, segmentsX, segmentsZ, minX, minZ } = GRAYBOX_TERRAIN;
const vertexCount = (segmentsX + 1) * (segmentsZ + 1);
const positions = new Float32Array(vertexCount * 3);
const colors = new Float32Array(vertexCount * 3);
const color = new THREE.Color();
let vi = 0;
for (let iz = 0; iz <= segmentsZ; iz += 1) {
  for (let ix = 0; ix <= segmentsX; ix += 1) {
    const x = minX + (ix / segmentsX) * width;
    const z = minZ + (iz / segmentsZ) * depth;
    const h = grayboxHeightAt(x, z);
    positions[vi * 3] = x;
    positions[vi * 3 + 1] = h;
    positions[vi * 3 + 2] = z;
    // Salt basin pale cyan-white, ridge dry ochre, ramp warm pale, edge rim muted sage.
    const basin = Math.exp(-((x + 8) ** 2 + z ** 2) / (2 * 30 * 30));
    const ridge = Math.exp(-((x - 38) ** 2 + (z + 34) ** 2) / (2 * 22 * 22));
    const shelf = Math.exp(-((x - 55) ** 2 + (z - 22) ** 2) / (2 * 18 * 18));
    if (basin > 0.45) color.set('#d8eef0');
    else if (ridge > 0.35) color.set('#b9a98c');
    else if (shelf > 0.35) color.set('#c2c9a8');
    else color.set('#d7d3bd');
    const shade = 0.86 + (h % 1) * 0.18;
    colors[vi * 3] = color.r * shade;
    colors[vi * 3 + 1] = color.g * shade;
    colors[vi * 3 + 2] = color.b * shade;
    vi += 1;
  }
}
const indices: number[] = [];
for (let iz = 0; iz < segmentsZ; iz += 1) {
  for (let ix = 0; ix < segmentsX; ix += 1) {
    const a = iz * (segmentsX + 1) + ix;
    const b = a + 1;
    const c = a + segmentsX + 1;
    const d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
}
const terrainGeometry = new THREE.BufferGeometry();
terrainGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
terrainGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
terrainGeometry.setIndex(indices);
terrainGeometry.computeVertexNormals();
const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
const terrainMesh = new THREE.Mesh(terrainGeometry, terrainMat);
terrainMesh.name = 'graybox-terrain';
scene.add(terrainMesh);

// ---------- Low-cost instanced placeholders ----------
function seeded(index: number, salt: number): number {
  const s = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

const dummy = new THREE.Object3D();

// Salt reeds: 260 instances of a 4-sided cone, one draw call.
const REED_COUNT = 260;
const reedGeo = new THREE.ConeGeometry(0.07, 0.95, 4);
reedGeo.translate(0, 0.47, 0);
const reedMat = new THREE.MeshStandardMaterial({ color: '#cfe4dc', roughness: 0.85 });
const reeds = new THREE.InstancedMesh(reedGeo, reedMat, REED_COUNT);
let reedPlaced = 0;
for (let i = 0; i < 1600 && reedPlaced < REED_COUNT; i += 1) {
  const x = minX + 10 + seeded(i, 1) * (width - 20);
  const z = minZ + 10 + seeded(i, 2) * (depth - 20);
  if (!isGrayboxWalkable(x, z, 0.7)) continue;
  const basin = Math.exp(-((x + 8) ** 2 + z ** 2) / (2 * 30 * 30));
  if (basin < 0.25 && seeded(i, 3) > 0.18) continue;
  if (Math.abs(x) < 4 && z > 30) continue;
  dummy.position.set(x, grayboxHeightAt(x, z), z);
  dummy.rotation.set(0, seeded(i, 4) * Math.PI, 0);
  const s = 0.65 + seeded(i, 5) * 0.75;
  dummy.scale.set(s, s * (0.8 + seeded(i, 6) * 0.6), s);
  dummy.updateMatrix();
  reeds.setMatrixAt(reedPlaced, dummy.matrix);
  reedPlaced += 1;
}
reeds.count = reedPlaced;
reeds.instanceMatrix.needsUpdate = true;
reeds.name = 'graybox-salt-reeds';
scene.add(reeds);

// Rocks: 120 instanced dodecahedra, one draw call.
const ROCK_COUNT = 120;
const rockGeo = new THREE.DodecahedronGeometry(0.6, 0);
const rockMat = new THREE.MeshStandardMaterial({ color: '#9da398', roughness: 0.92 });
const rocks = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
let rockPlaced = 0;
for (let i = 0; i < 800 && rockPlaced < ROCK_COUNT; i += 1) {
  const x = minX + 8 + seeded(i, 11) * (width - 16);
  const z = minZ + 8 + seeded(i, 12) * (depth - 16);
  if (!isGrayboxWalkable(x, z, 0.85)) continue;
  if (Math.abs(x) < 5 && z > 30) continue;
  dummy.position.set(x, grayboxHeightAt(x, z) - 0.15, z);
  dummy.rotation.set(seeded(i, 13) * 0.8, seeded(i, 14) * Math.PI, seeded(i, 15) * 0.8);
  const s = 0.55 + seeded(i, 16) * 1.25;
  dummy.scale.set(s * 1.25, s * 0.8, s);
  dummy.updateMatrix();
  rocks.setMatrixAt(rockPlaced, dummy.matrix);
  rockPlaced += 1;
}
rocks.count = rockPlaced;
rocks.instanceMatrix.needsUpdate = true;
rocks.name = 'graybox-rocks';
scene.add(rocks);

// Wind arches: 9 arches × (2 pillars + 1 lintel) = 27 box instances, one draw call.
const ARCH_COUNT = 9;
const archGeo = new THREE.BoxGeometry(1, 1, 1);
const archMat = new THREE.MeshStandardMaterial({ color: '#d2b894', roughness: 0.82 });
const arches = new THREE.InstancedMesh(archGeo, archMat, ARCH_COUNT * 3);
let archIndex = 0;
const archCenters = [
  [-22, -12], [-4, -24], [12, -10], [24, -28], [40, -22], [50, -6], [34, 6], [58, 34], [-34, 16],
];
for (const [cx, cz] of archCenters) {
  const baseY = grayboxHeightAt(cx, cz);
  const rot = seeded(cx + cz, 31) * 0.8 - 0.4;
  const span = 4.4 + seeded(cx, cz) * 1.6;
  const height = 3.4 + seeded(cz, cx) * 1.2;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  for (const side of [-1, 1]) {
    dummy.position.set(cx + cos * side * span * 0.5, baseY + height * 0.5, cz - sin * side * span * 0.5);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(0.75, height, 0.75);
    dummy.updateMatrix();
    arches.setMatrixAt(archIndex, dummy.matrix);
    archIndex += 1;
  }
  dummy.position.set(cx, baseY + height + 0.35, cz);
  dummy.rotation.set(0, rot, 0);
  dummy.scale.set(span + 1.1, 0.7, 0.9);
  dummy.updateMatrix();
  arches.setMatrixAt(archIndex, dummy.matrix);
  archIndex += 1;
}
arches.instanceMatrix.needsUpdate = true;
arches.name = 'graybox-wind-arches';
scene.add(arches);

// Gate marker placeholder (orientation + connection reference).
const gateGroup = new THREE.Group();
gateGroup.name = 'graybox-gate-placeholder';
const gateMat = new THREE.MeshStandardMaterial({ color: '#5d7f80', roughness: 0.6, metalness: 0.3 });
const gatePostGeo = new THREE.CylinderGeometry(0.28, 0.34, 3.2, 6);
for (const side of [-1, 1]) {
  const post = new THREE.Mesh(gatePostGeo, gateMat);
  post.position.set(side * 2.0, 1.6, 0);
  gateGroup.add(post);
}
const gateGlow = new THREE.Mesh(
  new THREE.OctahedronGeometry(0.42, 0),
  new THREE.MeshStandardMaterial({ color: '#8de8df', emissive: '#39c9bf', emissiveIntensity: 1.5, roughness: 0.3 }),
);
gateGlow.position.set(0, 2.6, 0);
gateGroup.add(gateGlow);
gateGroup.position.set(GRAYBOX_GATE.x, grayboxHeightAt(GRAYBOX_GATE.x, GRAYBOX_GATE.z), GRAYBOX_GATE.z);
scene.add(gateGroup);

// ---------- Player placeholder (third-person capsule-ish) ----------
const player = new THREE.Group();
player.name = 'graybox-player';
const bodyMat = new THREE.MeshStandardMaterial({ color: '#3b5b66', roughness: 0.7 });
const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.95, 4, 8), bodyMat);
body.position.y = 0.8;
player.add(body);
const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.23, 10, 8),
  new THREE.MeshStandardMaterial({ color: '#e7d8bd', roughness: 0.75 }),
);
head.position.y = 1.52;
player.add(head);
scene.add(player);

const playerState: { x: number; y: number; z: number; yaw: number; vy: number } = {
  x: GRAYBOX_GATE.x,
  y: grayboxHeightAt(GRAYBOX_GATE.x, GRAYBOX_GATE.z),
  z: GRAYBOX_GATE.z - 2,
  yaw: Math.PI,
  vy: 0,
};
player.position.set(playerState.x, playerState.y, playerState.z);

// Camera orbit around player; added camera collision with the heightfield.
let camYaw = Math.PI;
let camPitch = 0.22;
const camDistance = 6.0;
let dragging = false;
let lastPointerX = 0;
let lastPointerY = 0;
canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointerup', (e) => {
  dragging = false;
  try { canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  camYaw -= (e.clientX - lastPointerX) * 0.0045;
  camPitch = Math.max(-0.15, Math.min(0.85, camPitch + (e.clientY - lastPointerY) * 0.0035));
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
});

const keys = new Set<string>();
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

function updatePlayer(dt: number): void {
  const forward = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
  const strafe = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  if (forward !== 0 || strafe !== 0) {
    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 8.4 : 4.8;
    const len = Math.hypot(forward, strafe) || 1;
    const fx = -Math.sin(camYaw) * (forward / len) + Math.cos(camYaw) * (strafe / len);
    const fz = -Math.cos(camYaw) * (forward / len) - Math.sin(camYaw) * (strafe / len);
    const nx = playerState.x + fx * speed * dt;
    const nz = playerState.z + fz * speed * dt;
    if (isGrayboxWalkable(nx, nz)) {
      playerState.x = nx;
      playerState.z = nz;
      playerState.yaw = Math.atan2(fx, fz);
    } else if (isGrayboxWalkable(nx, playerState.z)) {
      playerState.x = nx;
    } else if (isGrayboxWalkable(playerState.x, nz)) {
      playerState.z = nz;
    } else {
      const resolved = resolveGrayboxPosition(nx, nz);
      playerState.x = resolved.x;
      playerState.z = resolved.z;
    }
  }
  const ground = grayboxHeightAt(playerState.x, playerState.z);
  playerState.y += (ground - playerState.y) * Math.min(1, dt * 14);
  player.position.set(playerState.x, playerState.y, playerState.z);
  player.rotation.y = playerState.yaw;

  // Third-person camera with simple heightfield collision.
  const horiz = Math.cos(camPitch) * camDistance;
  let cx = playerState.x + Math.sin(camYaw) * horiz;
  let cz = playerState.z + Math.cos(camYaw) * horiz;
  let cy = playerState.y + 1.55 + Math.sin(camPitch) * camDistance;
  const camFloor = grayboxHeightAt(Math.max(minX, Math.min(-minX, cx)), Math.max(minZ, Math.min(-minZ, cz))) + 0.55;
  if (cy < camFloor) cy = camFloor;
  // If camera ray segment would clip the outer rim, shorten distance toward player.
  let dist = camDistance;
  for (let step = 1; step <= 4; step += 1) {
    const t = step / 5;
    const sx = playerState.x + (cx - playerState.x) * t;
    const sz = playerState.z + (cz - playerState.z) * t;
    const sy = playerState.y + 1.55 + (cy - (playerState.y + 1.55)) * t;
    if (sy < grayboxHeightAt(sx, sz) + 0.35) {
      dist = Math.max(1.8, dist * 0.72);
      cx = playerState.x + Math.sin(camYaw) * Math.cos(camPitch) * dist;
      cz = playerState.z + Math.cos(camYaw) * Math.cos(camPitch) * dist;
      cy = playerState.y + 1.55 + Math.sin(camPitch) * dist;
      break;
    }
  }
  camera.position.set(cx, cy, cz);
  camera.lookAt(playerState.x, playerState.y + 1.35, playerState.z);
}

// ---------- Performance monitor & QA API ----------
let frameTimes: number[] = [];
let lastFrameAt = performance.now();
let loadMs = 0;
let perfWindowStart = performance.now();
let perfWindowFrames = 0;
const NOTES = { rockInstances: rockPlaced, reedInstances: reedPlaced, archInstances: archIndex };

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx]!;
}

function zoneName(x: number, z: number): string {
  let best = '盐镜盆地';
  let bestD = Infinity;
  for (const zone of GRAYBOX_ZONES) {
    const d = Math.hypot(x - zone.x, z - zone.z) - zone.radius * 0.4;
    if (d < bestD) {
      bestD = d;
      best = zone.name;
    }
  }
  return best;
}

function getSnapshot(): GrayboxSnapshot {
  const sorted = [...frameTimes].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const avg = sorted.length ? sum / sorted.length : 0;
  const over16 = sorted.filter((v) => v > 16.67).length;
  const over33 = sorted.filter((v) => v > 33.33).length;
  const memory = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  const info = renderer.info;
  return {
    ready: loadMs > 0,
    isolated: true,
    region: '霜垣盐原 · Graybox Probe (Candidate A)',
    player: { ...playerState },
    camera: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
    terrain: { width, depth, segmentsX, segmentsZ, triangles: (segmentsX * segmentsZ) * 2 },
    zone: zoneName(playerState.x, playerState.z),
    render: {
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? 0,
    },
    perf: {
      frames: sorted.length,
      fps: avg > 0 ? 1000 / avg : 0,
      p50: percentile(sorted, 50),
      p95: percentile(sorted, 95),
      p99: percentile(sorted, 99),
      max: sorted.length ? sorted[sorted.length - 1]! : 0,
      over16_67: over16,
      over33_33: over33,
      windowMs: Math.max(0, performance.now() - perfWindowStart),
    },
    heapMB: memory ? memory.usedJSHeapSize / (1024 * 1024) : null,
    loadMs,
    resources: {
      rockInstances: NOTES.rockInstances,
      reedInstances: NOTES.reedInstances,
      archInstances: NOTES.archInstances,
      total: NOTES.rockInstances + NOTES.reedInstances + NOTES.archInstances,
    },
    walkableSamples: {
      gate: isGrayboxWalkable(0, 66),
      basin: isGrayboxWalkable(-8, 0),
      ridge: isGrayboxWalkable(38, -34),
      eastShelf: isGrayboxWalkable(55, 22),
      outOfBounds: isGrayboxWalkable(200, 0),
    },
  };
}

function resetPerf(): void {
  frameTimes = [];
  perfWindowStart = performance.now();
  perfWindowFrames = 0;
}

window.__GRAYBOX__ = {
  getSnapshot,
  resetPerf,
  teleport(x, z, yaw = 0) {
    const resolved = resolveGrayboxPosition(x, z);
    playerState.x = resolved.x;
    playerState.z = resolved.z;
    playerState.y = grayboxHeightAt(resolved.x, resolved.z);
    playerState.yaw = yaw;
    camYaw = yaw + Math.PI;
    return getSnapshot();
  },
};

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

function animate(now: number): void {
  const dt = Math.min(0.05, Math.max(0.0005, (now - lastFrameAt) / 1000));
  lastFrameAt = now;
  updatePlayer(dt);
  gateGlow.rotation.y += dt * 0.9;
  renderer.render(scene, camera);
  if (loadMs > 0) {
    frameTimes.push(dt * 1000);
    if (frameTimes.length > 24000) frameTimes.splice(0, 4000);
    perfWindowFrames += 1;
  } else {
    loadMs = Math.max(1, performance.now() - loadStart);
  }
  if (Math.floor(now / 250) !== Math.floor((now - dt * 1000) / 250)) {
    const snap = getSnapshot();
    hud.textContent =
      `07-C 灰盒 · ${snap.zone}\n` +
      `位置 ${snap.player.x.toFixed(1)}, ${snap.player.z.toFixed(1)} ｜ yaw ${snap.player.yaw.toFixed(2)}\n` +
      `Draw Calls ${snap.render.calls} ｜ Tris ${snap.render.triangles} ｜ FPS ${snap.perf.fps.toFixed(1)}\n` +
      `p50 ${snap.perf.p50.toFixed(2)} / p95 ${snap.perf.p95.toFixed(2)} / p99 ${snap.perf.p99.toFixed(2)} ms\n` +
      `>16.67ms ${snap.perf.over16_67}/${snap.perf.frames} ｜ Heap ${snap.heapMB === null ? 'null' : snap.heapMB.toFixed(1) + ' MB'} ｜ 加载 ${snap.loadMs.toFixed(1)} ms\n` +
      `WASD 移动 · Shift 疾走 · 拖拽鼠标旋转镜头`;
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);