/**
 * Phase 08-C original Frostveil Saltlands assets.
 *   - frostveil-salt-spire.glb      crystal-salt spire cluster (instanced)
 *   - frostveil-observatory-arch.glb ancient observatory arch + dial plinth
 * Every vertex/color is authored here; original work, no third-party content.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { GlbBuilder } from './glb.mjs';
import { latheY, boxSoup, torusY, rotatePoints, toSoup } from './geometry.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const outDir = path.join(root, 'public', 'assets', 'models');

function hashNoise(x, y, z) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function compose(parts) {
  const positions = [];
  const normals = [];
  const colors = [];
  for (const part of parts) {
    positions.push(...part.positions);
    normals.push(...part.normals);
    colors.push(...part.colors);
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
  };
}

function shaded(prim, color, shade = () => 0.9) {
  const soup = prim.normals ? prim : toSoup(prim, color, shade);
  return soup;
}

export function buildSaltSpireGlb() {
  const b = new GlbBuilder({ extras: { assetId: 'frostveil-salt-spire', version: '1.0.0', phase: '08-C' } });
  const mat = b.addMaterial({ name: 'FrostSaltCrystal', baseColor: [1, 1, 1], roughness: 0.34, metallic: 0.05 });
  const iceShade = (x, y, z, nx, ny) => {
    const n = 0.88 + hashNoise(x * 4.1, y * 3.3, z * 4.7) * 0.22;
    const up = Math.max(0, ny);
    return n * (0.78 + up * 0.4);
  };
  const parts = [];
  // Main spire: faceted hexagonal salt crystal with stepped shoulders.
  const main = latheY([
    { y: 0.0, r: 0.52, rz: 0.46 },
    { y: 0.22, r: 0.48, rz: 0.4 },
    { y: 0.96, r: 0.34, rz: 0.28 },
    { y: 1.62, r: 0.2, rz: 0.17 },
    { y: 2.26, r: 0.05, rz: 0.05 },
  ], 6);
  parts.push(shaded(main, [0.62, 0.82, 0.9], iceShade));
  // Secondary shards leaning outward.
  const shards = [
    { h: 1.35, r: 0.24, x: 0.48, z: 0.18, rz: -0.38, rx: 0.12, c: [0.7, 0.88, 0.95] },
    { h: 1.12, r: 0.2, x: -0.42, z: 0.28, rz: 0.44, rx: -0.1, c: [0.52, 0.72, 0.82] },
    { h: 0.95, r: 0.18, x: -0.16, z: -0.44, rz: 0.16, rx: 0.42, c: [0.74, 0.9, 0.96] },
    { h: 0.8, r: 0.15, x: 0.2, z: -0.34, rz: -0.18, rx: -0.4, c: [0.58, 0.78, 0.88] },
  ];
  for (const s of shards) {
    const prim = latheY([
      { y: 0.0, r: s.r, rz: s.r * 0.88 },
      { y: s.h * 0.45, r: s.r * 0.7, rz: s.r * 0.62 },
      { y: s.h, r: 0.035, rz: 0.035 },
    ], 5);
    rotatePoints(prim, s.rx, 0, s.rz, [0, 0, 0], [s.x, 0.02, s.z]);
    parts.push(shaded(prim, s.c, iceShade));
  }
  const prim = compose(parts);
  const meshIdx = b.addMesh('FrostSaltSpire', [{ ...prim, material: mat }]);
  const nodeIdx = b.addNode({ name: 'FrostSaltSpire', mesh: meshIdx });
  b.setSceneNodes([nodeIdx]);
  const glb = b.build();
  const triangles = prim.positions.length / 9;
  return { glb, stats: { triangles, attributes: ['POSITION', 'NORMAL', 'COLOR_0'], materials: 1, bytes: glb.length } };
}

export function buildObservatoryArchGlb() {
  const b = new GlbBuilder({ extras: { assetId: 'frostveil-observatory-arch', version: '1.0.0', phase: '08-C' } });
  const stoneMat = b.addMaterial({ name: 'FrostWeatheredStone', baseColor: [1, 1, 1], roughness: 0.9, metallic: 0 });
  const rimMat = b.addMaterial({ name: 'FrostStarBronze', baseColor: [1, 1, 1], roughness: 0.48, metallic: 0.55 });
  const stoneShade = (x, y, z, nx, ny) => {
    const n = 0.84 + hashNoise(x * 2.7, y * 2.3, z * 2.9) * 0.28;
    const up = Math.max(0, ny);
    const frost = Math.max(0, up) * 0.12;
    return n * (0.76 + up * 0.3 + frost);
  };
  const bronzeShade = (x, y, z, nx, ny) => 0.84 + Math.max(0, ny) * 0.3 + hashNoise(x * 5, y * 5, z * 5) * 0.12;
  const stoneColor = [0.44, 0.5, 0.56];
  const rimColor = [0.62, 0.76, 0.82];
  const stone = [];
  const rim = [];

  // Plinth / stepped dais.
  stone.push(shaded(latheY([
    { y: 0.0, r: 3.1, rz: 3.1 }, { y: 0.18, r: 3.05, rz: 3.05 },
    { y: 0.26, r: 2.78, rz: 2.78 }, { y: 0.38, r: 2.66, rz: 2.66 },
  ], 18), stoneColor, stoneShade));
  // Twin weathered pillars and lintel arch.
  for (const sx of [-1, 1]) {
    stone.push(shaded(boxSoup([sx * 1.72, 1.78, 0], [0.72, 2.8, 0.82]), stoneColor, stoneShade));
    stone.push(shaded(boxSoup([sx * 1.72, 0.62, 0], [0.92, 0.55, 1.0]), stoneColor, stoneShade));
    stone.push(shaded(boxSoup([sx * 1.72, 3.15, 0], [0.88, 0.32, 0.98]), stoneColor, stoneShade));
  }
  stone.push(shaded(boxSoup([0, 3.62, 0], [4.5, 0.52, 0.9]), stoneColor, stoneShade));
  stone.push(shaded(boxSoup([0, 3.98, 0], [3.6, 0.26, 0.72]), stoneColor, stoneShade));
  // Broken side slabs for ruin silhouette.
  stone.push(shaded(boxSoup([-2.65, 0.72, 0.6], [0.62, 1.0, 0.78]), stoneColor, stoneShade));
  stone.push(shaded(boxSoup([2.5, 0.52, -0.5], [0.7, 0.62, 0.72]), stoneColor, stoneShade));
  // Armillary / star-dial rings on top and at the plinth centre.
  const ringTop = torusY([0, 4.34, 0], 0.9, 0.09, 22, 7);
  rotatePoints(ringTop, Math.PI / 2.8, 0.2, 0, [0, 0, 0], [0, 0, 0]);
  rim.push(shaded(ringTop, rimColor, bronzeShade));
  rim.push(shaded(torusY([0, 0.46, 0], 1.42, 0.075, 28, 6), rimColor, bronzeShade));
  rim.push(shaded(torusY([0, 0.5, 0], 0.94, 0.05, 24, 5), rimColor, bronzeShade));
  // Central star sight (thin obelisk) on plinth.
  rim.push(shaded(latheY([
    { y: 0.38, r: 0.16, rz: 0.16 }, { y: 0.52, r: 0.13, rz: 0.13 },
    { y: 1.05, r: 0.045, rz: 0.045 }, { y: 1.18, r: 0.012, rz: 0.012 },
  ], 6), rimColor, bronzeShade));

  const stonePrim = compose(stone);
  const rimPrim = compose(rim);
  const meshIdx = b.addMesh('FrostveilObservatoryArch', [
    { ...stonePrim, material: stoneMat },
    { ...rimPrim, material: rimMat },
  ]);
  const nodeIdx = b.addNode({ name: 'FrostveilObservatoryArch', mesh: meshIdx });
  b.setSceneNodes([nodeIdx]);
  const glb = b.build();
  const triangles = (stonePrim.positions.length + rimPrim.positions.length) / 9;
  return { glb, stats: { triangles, attributes: ['POSITION', 'NORMAL', 'COLOR_0'], materials: 2, bytes: glb.length } };
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const manifestPath = path.join(outDir, 'asset-manifest.generated.json');
  let manifest = { generatedBy: 'tools/assetgen/build-assets.mjs', license: 'Original work — Project Everworld (author-owned)', assets: {} };
  try {
    manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  } catch {
    /* first run without base manifest: write a frostveil-only manifest */
  }
  const entries = [
    ['frostveil-salt-spire.glb', buildSaltSpireGlb(), 'Phase 08-C; designed for InstancedMesh salt spires; generated by tools/assetgen/build-frostveil.mjs'],
    ['frostveil-observatory-arch.glb', buildObservatoryArchGlb(), 'Phase 08-C; old observatory arch + dial plinth; generated by tools/assetgen/build-frostveil.mjs'],
  ];
  manifest.assets ??= {};
  for (const [name, result, note] of entries) {
    await writeFile(path.join(outDir, name), result.glb);
    manifest.assets[name] = {
      triangles: result.stats.triangles,
      attributes: result.stats.attributes,
      materials: result.stats.materials,
      bytes: result.glb.length,
      sha256: createHash('sha256').update(result.glb).digest('hex'),
      note,
    };
    console.log(`${name}: ${result.glb.length} bytes, ${result.stats.triangles} tris`);
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`asset-manifest.generated.json updated (${Object.keys(manifest.assets).length} assets)`);
  void boxSoup;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});