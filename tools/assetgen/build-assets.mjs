/**
 * Project Everworld — original 3D asset generator (Phase 05-B).
 *
 * Writes:
 *   public/assets/models/traveler-rigged.glb       rigged, animated traveler
 *   public/assets/models/wetland-stone-lantern.glb wetland stone lantern prop
 *   public/assets/models/wetland-reed-cluster.glb  wetland reed clump (instanced)
 *   public/assets/models/npc-keeper.glb            rigged Watchkeeper NPC 岑岚 (Phase 06-B)
 *   public/assets/models/asset-manifest.generated.json  stats & hashes
 *
 * Usage: node tools/assetgen/build-assets.mjs
 * Zero external dependencies. Every vertex, weight, keyframe and color is
 * authored here; no third-party meshes or textures are used.
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { GlbBuilder, finalizeExtensions, srgbToLinear } from './glb.mjs';
import { buildTravelerGlb } from './build-traveler.mjs';
import { buildKeeperGlb } from './build-keeper.mjs';
import { buildArtisanGlb } from './build-artisan.mjs';
import { buildMireMarauderGlb } from './build-mire-marauder.mjs';
import {
  latheY, ellipsoid, boxSoup, toSoup,
} from './geometry.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const outDir = path.join(root, 'public', 'assets', 'models');

function hashNoise(x, y, z) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

// ---------------------------------------------------------------- lantern
function buildLanternGlb() {
  const b = new GlbBuilder({ extras: { assetId: 'wetland-stone-lantern', version: '1.0.0', phase: '05-B' } });
  const stoneMat = b.addMaterial({ name: 'MossStone', baseColor: [1, 1, 1], roughness: 0.93, metallic: 0 });
  const glowMat = b.addMaterial({
    name: 'LanternGlow',
    baseColor: srgbToLinear('#5a3a1c'),
    emissive: srgbToLinear('#f2a44e'),
    emissiveStrength: 0.85,
    roughness: 0.42,
  });
  const darkStoneMat = b.addMaterial({ name: 'WetSlate', baseColor: [1, 1, 1], roughness: 0.86, metallic: 0 });

  const stoneColors = {
    base: srgbToLinear('#596153'),
    shaft: srgbToLinear('#74766a'),
    top: srgbToLinear('#8b8678'),
    roof: srgbToLinear('#4c5853'),
  };
  const stoneShade = () => (x, y, z, nx, ny) => {
    const n = 0.86 + hashNoise(x * 3.1, y * 2.7, z * 3.3) * 0.26;
    const up = Math.max(0, ny);
    const down = Math.max(0, -ny);
    const moss = Math.max(0, 1 - y / 0.55) * 0.28;
    return n * (0.82 + up * 0.3 - down * 0.18) * (1 - moss * 0.55);
  };
  const add = (bucket, prim, color, shade) => {
    const soup = prim.normals ? prim : toSoup(prim, color, shade);
    bucket.push({ positions: soup.positions, normals: soup.normals, colors: soup.colors });
  };
  const stone = [];
  const dark = [];

  // Plinth (octagonal, mossy at the foot)
  add(stone, latheY([
    { y: 0.0, r: 0.31, rz: 0.31 }, { y: 0.09, r: 0.3, rz: 0.3 },
    { y: 0.16, r: 0.25, rz: 0.25 }, { y: 0.19, r: 0.225, rz: 0.225 },
  ], 8), stoneColors.base, stoneShade());
  // Pedestal shaft and capital
  add(stone, latheY([
    { y: 0.19, r: 0.155, rz: 0.155 }, { y: 0.24, r: 0.15, rz: 0.15 },
    { y: 0.31, r: 0.115, rz: 0.115 }, { y: 0.42, r: 0.108, rz: 0.108 },
    { y: 0.72, r: 0.102, rz: 0.102 }, { y: 0.8, r: 0.16, rz: 0.16 },
    { y: 0.86, r: 0.27, rz: 0.27 }, { y: 0.92, r: 0.27, rz: 0.27 }, { y: 0.94, r: 0.235, rz: 0.235 },
  ], 8), stoneColors.shaft, stoneShade());
  // Light chamber: four corner posts + glowing inner core
  for (const dx of [-0.155, 0.155]) {
    for (const dz of [-0.155, 0.155]) {
      add(dark, boxSoup([dx, 1.13, dz], [0.06, 0.38, 0.06]), stoneColors.roof, stoneShade());
    }
  }
  // Glow core (paper shade look) as a tapered 4-sided prism
  const glow = [];
  add(glow, latheY([
    { y: 0.95, r: 0.116, rz: 0.116 }, { y: 1.31, r: 0.122, rz: 0.122 },
  ], 4), null, null);

  // Window mullions (thin slate bars) on each face
  for (const [dx, dz, sx, sz] of [[0, 0.145, 0.25, 0.025], [0, -0.145, 0.25, 0.025], [0.145, 0, 0.025, 0.25], [-0.145, 0, 0.025, 0.25]]) {
    add(dark, boxSoup([dx, 1.13, dz], [sx, 0.34, sz]), stoneColors.roof, stoneShade());
  }
  // Roof with upturned eaves + finial
  add(dark, latheY([
    { y: 1.32, r: 0.37, rz: 0.37 }, { y: 1.36, r: 0.335, rz: 0.335 },
    { y: 1.44, r: 0.26, rz: 0.26 }, { y: 1.54, r: 0.16, rz: 0.16 },
    { y: 1.62, r: 0.075, rz: 0.075 }, { y: 1.66, r: 0.04, rz: 0.04 },
  ], 8), stoneColors.roof, stoneShade());
  add(stone, ellipsoid([0, 1.71, 0], [0.055, 0.075, 0.055], 8, 6), stoneColors.top, stoneShade());

  const primFrom = (list, material) => {
    const positions = [], normals = [], colors = [];
    for (const p of list) {
      positions.push(...p.positions);
      normals.push(...p.normals);
      if (p.colors && p.colors.length) colors.push(...p.colors);
    }
    const prim = {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      material,
    };
    if (colors.length === positions.length) prim.colors = new Float32Array(colors);
    return prim;
  };
  const prims = [primFrom(stone, stoneMat), primFrom(dark, darkStoneMat), primFrom(glow, glowMat)];
  const meshIdx = b.addMesh('WetlandStoneLantern', prims);
  const nodeIdx = b.addNode({ name: 'WetlandStoneLantern', mesh: meshIdx });
  b.setSceneNodes([nodeIdx]);
  finalizeExtensions(b);
  const glb = b.build();
  const tris = prims.reduce((s, p) => s + p.positions.length / 9, 0);
  return { glb, stats: { triangles: Math.round(tris), materials: 3, height: 1.78, bytes: glb.length } };
}

// ---------------------------------------------------------------- reeds
function buildReedGlb() {
  const b = new GlbBuilder({ extras: { assetId: 'wetland-reed-cluster', version: '1.0.0', phase: '05-B' } });
  const mat = b.addMaterial({
    name: 'WetlandReed',
    baseColor: [1, 1, 1],
    roughness: 0.94,
    metallic: 0,
    doubleSided: true,
  });
  const dish = [];
  const add = (prim, colorHex, shadeFn) => {
    const soup = toSoup(prim, srgbToLinear(colorHex), shadeFn);
    dish.push(soup);
  };
  const gradient = (bottom, top) => (x, y) => {
    const t = Math.max(0, Math.min(1, y / 2.1));
    const n = 0.92 + hashNoise(x * 9.1, y * 7.3, 0.5) * 0.16;
    return (bottom + (top - bottom) * t) * n;
  };
  // 3 stems (4-sided tapered tubes, no caps)
  const stems = [
    { ang: 0.4, off: 0.15, h: 1.95, bend: 0.08, color: '#727f49', tilt: [0.1, 0.06] },
    { ang: 2.5, off: 0.19, h: 1.55, bend: -0.07, color: '#7d8a50', tilt: [-0.12, 0.08] },
    { ang: 4.6, off: 0.13, h: 1.25, bend: 0.05, color: '#889158', tilt: [0.05, -0.1] },
  ];
  for (const s of stems) {
    const cx = Math.cos(s.ang) * s.off;
    const cz = Math.sin(s.ang) * s.off;
    // 4-sided stem approximated with two stacked tapered rings (8 tris)
    const base = latheY([
      { y: 0, r: 0.034, rz: 0.034 }, { y: s.h * 0.55, r: 0.024, rz: 0.024 }, { y: s.h, r: 0.013, rz: 0.013 },
    ], 4);
    for (let i = 0; i < base.positions.length; i += 3) {
      const t = base.positions[i + 1] / s.h;
      base.positions[i] += cx + s.bend * t * t * 2.2 + s.tilt[0] * t * base.positions[i + 1];
      base.positions[i + 1] += s.off * 0.0;
      base.positions[i + 2] += cz + s.tilt[1] * t * base.positions[i + 1];
    }
    add(base, s.color, gradient(0.72, 1.12));
  }
  // 2 seed heads on the tallest stems
  for (let i = 0; i < 2; i += 1) {
    const s = stems[i];
    const head = latheY([
      { y: 0, r: 0.05, rz: 0.05 }, { y: 0.2, r: 0.058, rz: 0.058 }, { y: 0.4, r: 0.02, rz: 0.02 },
    ], 4);
    const cx = Math.cos(s.ang) * s.off + s.bend * 2.2 + s.tilt[0] * s.h;
    const cz = Math.sin(s.ang) * s.off + s.tilt[1] * s.h;
    for (let k = 0; k < head.positions.length; k += 3) {
      head.positions[k] += cx;
      head.positions[k + 1] += s.h - 0.03;
      head.positions[k + 2] += cz;
    }
    add(head, i === 0 ? '#b8a374' : '#a68e61', gradient(0.88, 1.06));
  }
  // 3 curved leaf blades (2 segments each, 4 tris per blade)
  const blades = [
    { ang: 1.1, lean: 0.32, h: 1.12, w: 0.085, color: '#76854c' },
    { ang: 3.5, lean: 0.42, h: 0.95, w: 0.075, color: '#889459' },
    { ang: 5.4, lean: 0.3, h: 1.3, w: 0.09, color: '#7d8b50' },
  ];
  for (const bl of blades) {
    const dx = Math.cos(bl.ang), dz = Math.sin(bl.ang);
    const sx = -dz, sz = dx;
    const positions = [];
    const indices = [];
    const segs = 3;
    for (let i = 0; i <= segs; i += 1) {
      const t = i / segs;
      const y = bl.h * t;
      const out = bl.lean * t * t * 0.9;
      const half = bl.w * (1 - t * 0.85) * 0.5;
      const cx = dx * (out + 0.12), cz = dz * (out + 0.12);
      positions.push(cx + sx * half, y, cz + sz * half);
      positions.push(cx - sx * half, y, cz - sz * half);
    }
    for (let i = 0; i < segs; i += 1) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    add({ positions, indices }, bl.color, gradient(0.65, 1.06));
  }

  const positions = [], normals = [], colors = [];
  for (const soup of dish) {
    positions.push(...soup.positions);
    normals.push(...soup.normals);
    colors.push(...soup.colors);
  }
  const prim = {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    material: mat,
  };
  const meshIdx = b.addMesh('WetlandReedCluster', [prim]);
  const nodeIdx = b.addNode({ name: 'WetlandReedCluster', mesh: meshIdx });
  b.setSceneNodes([nodeIdx]);
  const glb = b.build();
  return {
    glb,
    stats: {
      triangles: Math.round(positions.length / 9),
      attributes: ['POSITION', 'NORMAL', 'COLOR_0'],
      materials: 1,
      bytes: glb.length,
      note: 'Designed for InstancedMesh (680 instances in wetland-reeds). Contains vertex colors; PBR material uses vertexColors.',
    },
  };
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const results = [];
  const traveler = buildTravelerGlb();
  const lantern = buildLanternGlb();
  const reed = buildReedGlb();
  const keeper = buildKeeperGlb();
  const artisan = buildArtisanGlb();
  const marauder = buildMireMarauderGlb();
  const outputs = [
    ['traveler-rigged.glb', traveler],
    ['wetland-stone-lantern.glb', lantern],
    ['wetland-reed-cluster.glb', reed],
    ['npc-keeper.glb', keeper],
    ['npc-artisan.glb', artisan],
    ['mire-marauder.glb', marauder],
  ];
  const manifest = { generatedBy: 'tools/assetgen/build-assets.mjs', license: 'Original work — Project Everworld (author-owned)', assets: {} };
  for (const [name, result] of outputs) {
    const file = path.join(outDir, name);
    await writeFile(file, result.glb);
    const sha256 = createHash('sha256').update(result.glb).digest('hex');
    manifest.assets[name] = { ...result.stats, sha256, bytes: result.glb.length };
    results.push({ name, ...result.stats, sha256 });
    console.log(`${name}: ${result.glb.length} bytes, ${result.stats.triangles} tris, sha256=${sha256.slice(0, 12)}…`);
  }
  await writeFile(path.join(outDir, 'asset-manifest.generated.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});