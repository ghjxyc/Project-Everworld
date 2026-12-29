/**
 * Builds public/assets/models/mire-marauder.glb — original rigged wetland
 * marauder for Project Everworld Phase 06-C.
 *
 * Zero third-party geometry, textures or animation data. Design: moss-cloaked
 * reed-stalk raider with a pale antlered bone mask, glowing amber eyes, reed
 * plume shoulders, tattered marsh cloak and a rusted cleaver. Authored facing
 * -Z to match the enemy system's yaw convention (atan2(-dx, -dz)).
 * ~2.5k triangles, 22-bone skeleton with skin weights, 10 PBR materials and
 * eight clips: Idle/Walk/Chase/Alert/Attack/Hit/Stagger/Death.
 *
 * Attack clip duration is 1.67 s (0.72 s wind-up + 0.95 s recovery) so the
 * logic-side strike time can map directly to clip progress.
 */
import { GlbBuilder, finalizeExtensions, srgbToLinear } from './glb.mjs';
import {
  ellipsoid, latheY, tube, ribbon, boxSoup, toSoup,
} from './geometry.mjs';

const MATERIALS = [
  ['Cloak', { baseColor: srgbToLinear('#36503f'), roughness: 0.92, doubleSided: true }],
  ['CloakDark', { baseColor: srgbToLinear('#22362c'), roughness: 0.95, doubleSided: true }],
  ['Leather', { baseColor: srgbToLinear('#3f4a36'), roughness: 0.82 }],
  ['Armor', { baseColor: srgbToLinear('#56755c'), roughness: 0.52, metallic: 0.55 }],
  ['ArmorDark', { baseColor: srgbToLinear('#2f4037'), roughness: 0.6, metallic: 0.45 }],
  ['Bone', { baseColor: srgbToLinear('#b6c79a'), roughness: 0.75 }],
  ['Dark', { baseColor: srgbToLinear('#191c1b'), roughness: 0.85 }],
  ['Reed', { baseColor: srgbToLinear('#8a7a4a'), roughness: 0.88 }],
  ['Blade', { baseColor: srgbToLinear('#9aa1a0'), roughness: 0.36, metallic: 0.75, emissive: srgbToLinear('#b4612c'), emissiveStrength: 0.35 }],
  ['Eye', { baseColor: srgbToLinear('#ffbd66'), emissive: srgbToLinear('#ff9a3c'), emissiveStrength: 2.2, roughness: 0.2 }],
];

const BONES = {
  Root: { parent: null, pos: [0, 0, 0] },
  Hips: { parent: 'Root', pos: [0, 0.86, 0] },
  Spine: { parent: 'Hips', pos: [0, 1.02, 0.01] },
  Chest: { parent: 'Spine', pos: [0, 1.24, -0.01] },
  Neck: { parent: 'Chest', pos: [0, 1.5, -0.03] },
  Head: { parent: 'Neck', pos: [0, 1.6, -0.05] },
  ShoulderL: { parent: 'Chest', pos: [0.1, 1.43, -0.03] },
  UpperArmL: { parent: 'ShoulderL', pos: [0.3, 1.42, -0.04] },
  ForeArmL: { parent: 'UpperArmL', pos: [0.37, 1.16, -0.1] },
  HandL: { parent: 'ForeArmL', pos: [0.39, 0.93, -0.2] },
  ShoulderR: { parent: 'Chest', pos: [-0.1, 1.43, -0.03] },
  UpperArmR: { parent: 'ShoulderR', pos: [-0.3, 1.42, -0.04] },
  ForeArmR: { parent: 'UpperArmR', pos: [-0.37, 1.16, -0.1] },
  HandR: { parent: 'ForeArmR', pos: [-0.39, 0.93, -0.2] },
  ThighL: { parent: 'Hips', pos: [0.13, 0.84, 0] },
  ShinL: { parent: 'ThighL', pos: [0.15, 0.48, -0.03] },
  FootL: { parent: 'ShinL', pos: [0.15, 0.08, -0.02] },
  ThighR: { parent: 'Hips', pos: [-0.13, 0.84, 0] },
  ShinR: { parent: 'ThighR', pos: [-0.15, 0.48, -0.03] },
  FootR: { parent: 'ShinR', pos: [-0.15, 0.08, -0.02] },
  CapeUpper: { parent: 'Chest', pos: [0, 1.38, 0.14] },
  CapeMid: { parent: 'CapeUpper', pos: [0, 1.08, 0.23] },
  CapeLower: { parent: 'CapeMid', pos: [0, 0.78, 0.29] },
};

const BONE_NAMES = Object.keys(BONES);
const SEGMENTS = {};
for (const name of BONE_NAMES) {
  const def = BONES[name];
  let end;
  const child = Object.entries(BONES).find(([, b]) => b.parent === name && name !== 'Root');
  if (name === 'Root') end = [0, 0.2, 0];
  else if (name === 'Head') end = [0, 1.82, -0.08];
  else if (name === 'HandL') end = [0.4, 0.84, -0.24];
  else if (name === 'HandR') end = [-0.4, 0.84, -0.24];
  else if (name === 'FootL' || name === 'FootR') end = [def.pos[0], 0.04, -0.2];
  else if (name === 'CapeLower') end = [0, 0.42, 0.32];
  else if (name === 'CapeMid') end = [0, 0.78, 0.29];
  else if (name === 'ShoulderL') end = [0.3, 1.42, -0.04];
  else if (name === 'ShoulderR') end = [-0.3, 1.42, -0.04];
  else end = child ? child[1].pos : [def.pos[0], def.pos[1] - 0.16, def.pos[2]];
  SEGMENTS[name] = [def.pos, end];
}

function distToSegment2(p, seg) {
  const [a, b] = seg;
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const len2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1e-6;
  let t = (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / len2;
  t = Math.max(0, Math.min(1, t));
  const dx = ap[0] - ab[0] * t, dy = ap[1] - ab[1] * t, dz = ap[2] - ab[2] * t;
  return dx * dx + dy * dy + dz * dz;
}

function assignWeights(positions, boneNames) {
  const joints = [];
  const weights = [];
  if (boneNames.length === 1) {
    const idx = BONE_NAMES.indexOf(boneNames[0]);
    for (let i = 0; i < positions.length / 3; i += 1) {
      joints.push(idx, 0, 0, 0);
      weights.push(1, 0, 0, 0);
    }
    return { joints, weights };
  }
  for (let i = 0; i < positions.length / 3; i += 1) {
    const p = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
    const scores = boneNames.map((name) => {
      const d2 = distToSegment2(p, SEGMENTS[name]);
      return { idx: BONE_NAMES.indexOf(name), w: 1 / Math.pow(d2 + 0.004, 2) };
    }).sort((a, b) => b.w - a.w);
    const a = scores[0], b = scores[1];
    const total = a.w + b.w;
    joints.push(a.idx, b.idx, 0, 0);
    weights.push(a.w / total, b.w / total, 0, 0);
  }
  return { joints, weights };
}

function eulerQuat(rx, ry, rz) {
  const c1 = Math.cos(rx / 2), s1 = Math.sin(rx / 2);
  const c2 = Math.cos(ry / 2), s2 = Math.sin(ry / 2);
  const c3 = Math.cos(rz / 2), s3 = Math.sin(rz / 2);
  return [
    s1 * c2 * c3 + c1 * s2 * s3,
    c1 * s2 * c3 - s1 * c2 * s3,
    c1 * c2 * s3 + s1 * s2 * c3,
    c1 * c2 * c3 - s1 * s2 * s3,
  ];
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (p, a, b) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function arm(pose, side, rx, ry, rz, elbow) {
  pose[`UpperArm${side}`] = { rx, ry, rz: side === 'L' ? rz : -rz };
  pose[`ForeArm${side}`] = { rx: elbow };
  pose[`Hand${side}`] = { rx: side === 'R' ? -0.15 : 0.1 };
}
function leg(pose, side, thigh, shin, foot = 0) {
  pose[`Thigh${side}`] = { rx: thigh };
  pose[`Shin${side}`] = { rx: shin };
  pose[`Foot${side}`] = { rx: foot };
}
function basePose(pose) {
  pose.Hips = { rx: 0.16, y: 0.85, z: 0 };
  pose.Spine = { rx: 0.18 };
  pose.Chest = { rx: 0.16 };
  pose.Neck = { rx: -0.12 };
  pose.Head = { rx: -0.12 };
  pose.CapeUpper = { rx: 0.12 };
  pose.CapeMid = { rx: 0.1 };
  pose.CapeLower = { rx: 0.08 };
  arm(pose, 'L', -0.18, 0, 0.3, -0.55);
  arm(pose, 'R', -0.28, 0, 0.25, -0.5);
  leg(pose, 'L', -0.12, 0.3, 0.05);
  leg(pose, 'R', 0.08, 0.26, -0.04);
  return pose;
}

const CLIPS = [
  {
    name: 'Idle', duration: 2.4, keys: 9,
    pose(p) {
      const w = Math.PI * 2 * p;
      const b = Math.sin(w);
      const pose = basePose({});
      pose.Hips = { rx: 0.16 + 0.02 * b, y: 0.85 + 0.015 * b, z: 0 };
      pose.Chest = { rx: 0.16 + 0.025 * b, ry: 0.04 * b };
      pose.Head = { rx: -0.12 + 0.04 * Math.sin(w + 0.7), ry: 0.12 * Math.sin(w * 0.5 + 0.3) };
      arm(pose, 'L', -0.18 + 0.05 * b, 0, 0.3, -0.55 - 0.06 * b);
      arm(pose, 'R', -0.28 - 0.06 * b, 0, 0.25, -0.5 - 0.05 * b);
      pose.CapeMid = { rx: 0.1 + 0.06 * b };
      pose.CapeLower = { rx: 0.08 + 0.09 * Math.sin(w - 0.5) };
      return pose;
    },
  },
  {
    name: 'Walk', duration: 1.0, keys: 11,
    pose(p) {
      const w = Math.PI * 2 * p;
      const s = Math.sin(w);
      const c = Math.cos(w);
      const pose = basePose({});
      pose.Hips = { rx: 0.17, y: 0.84 + 0.025 * Math.abs(c), z: 0 };
      pose.Chest = { rx: 0.17, ry: -0.1 * s };
      pose.Head = { rx: -0.12, ry: 0.04 * s };
      arm(pose, 'L', -0.18 + 0.32 * s, 0, 0.28, -0.5);
      arm(pose, 'R', -0.28 - 0.28 * s, 0, 0.24, -0.55);
      leg(pose, 'L', 0.46 * s - 0.06, 0.26 + 0.32 * Math.max(0, -c), 0.1 * s);
      leg(pose, 'R', -0.46 * s - 0.06, 0.26 + 0.32 * Math.max(0, c), -0.1 * s);
      pose.CapeMid = { rx: 0.18 + 0.07 * c };
      pose.CapeLower = { rx: 0.16 + 0.1 * Math.sin(w - 0.7) };
      return pose;
    },
  },
  {
    name: 'Chase', duration: 0.66, keys: 11,
    pose(p) {
      const w = Math.PI * 2 * p;
      const s = Math.sin(w);
      const c = Math.cos(w);
      const pose = basePose({});
      pose.Hips = { rx: 0.28, y: 0.82 + 0.04 * Math.abs(c), z: 0 };
      pose.Spine = { rx: 0.24 };
      pose.Chest = { rx: 0.22, ry: -0.14 * s };
      pose.Neck = { rx: -0.2 };
      pose.Head = { rx: -0.22 };
      arm(pose, 'L', -0.3 + 0.5 * s, 0, 0.34, -0.75);
      arm(pose, 'R', -0.5 - 0.35 * s, 0, 0.3, -0.55);
      leg(pose, 'L', 0.62 * s - 0.1, 0.35 + 0.45 * Math.max(0, -c), 0.14 * s);
      leg(pose, 'R', -0.62 * s - 0.1, 0.35 + 0.45 * Math.max(0, c), -0.14 * s);
      pose.CapeUpper = { rx: 0.28 };
      pose.CapeMid = { rx: 0.32 + 0.1 * c };
      pose.CapeLower = { rx: 0.28 + 0.14 * Math.sin(w - 0.6) };
      return pose;
    },
  },
  {
    name: 'Alert', duration: 0.42, keys: 7,
    pose(p) {
      const k = smooth(p, 0, 0.55);
      const pose = basePose({});
      pose.Hips = { rx: 0.1 * k + 0.16, y: 0.88 * k + 0.85 * (1 - k), z: 0 };
      pose.Chest = { rx: 0.08, ry: 0.06 * Math.sin(p * Math.PI) };
      pose.Neck = { rx: -0.26 * k };
      pose.Head = { rx: -0.3 * k, rz: 0.12 * k };
      arm(pose, 'L', -0.5 * k - 0.18 * (1 - k), 0, 0.55 * k + 0.3 * (1 - k), -0.95 * k - 0.55 * (1 - k));
      arm(pose, 'R', -0.55 * k - 0.28 * (1 - k), 0, 0.45 * k + 0.25 * (1 - k), -0.85 * k - 0.5 * (1 - k));
      leg(pose, 'L', -0.28 * k - 0.12 * (1 - k), 0.4 * k + 0.3 * (1 - k), 0.05);
      leg(pose, 'R', 0.2 * k + 0.08 * (1 - k), 0.34 * k + 0.26 * (1 - k), -0.04);
      return pose;
    },
  },
  {
    name: 'Attack', duration: 1.67, keys: 13,
    pose(p) {
      // 0..0.431 wind-up (raise cleaver overhead), 0.431..0.55 slam,
      // 0.55..1.0 recovery back to chase-ready stance.
      const raise = smooth(p, 0.04, 0.42);
      const slam = smooth(p, 0.431, 0.54);
      const settle = smooth(p, 0.56, 1.0);
      const pose = basePose({});
      pose.Hips = { rx: 0.16 - 0.22 * raise + 0.3 * slam - 0.08 * settle, y: 0.85 + 0.03 * raise - 0.09 * slam + 0.02 * settle, z: 0.05 * raise - 0.08 * slam };
      pose.Spine = { rx: 0.18 - 0.2 * raise + 0.28 * slam - 0.08 * settle, ry: -0.35 * raise + 0.5 * slam - 0.12 * settle };
      pose.Chest = { rx: 0.16 - 0.2 * raise + 0.3 * slam - 0.08 * settle, ry: -0.3 * raise + 0.45 * slam - 0.1 * settle };
      pose.Neck = { rx: -0.12 + 0.12 * raise - 0.1 * slam };
      pose.Head = { rx: -0.12 + 0.15 * raise - 0.12 * slam };
      // Left arm balances forward; right arm lifts high then chops down.
      arm(pose, 'L', -0.18 - 0.7 * raise + 0.35 * slam - 0.1 * settle, 0.12, 0.42 + 0.2 * raise, -0.7 - 0.25 * raise + 0.15 * settle);
      arm(pose, 'R', -0.28 - 2.15 * raise + 3.1 * slam - 0.38 * settle, -0.1, 0.35 + 0.3 * raise - 0.25 * slam, -0.5 - 0.75 * raise + 0.55 * slam + 0.15 * settle);
      leg(pose, 'L', -0.12 - 0.28 * raise + 0.42 * slam - 0.05 * settle, 0.3 + 0.18 * raise + 0.12 * slam, 0.05 + 0.08 * raise);
      leg(pose, 'R', 0.08 + 0.3 * raise - 0.25 * slam, 0.26 + 0.14 * raise + 0.16 * slam, -0.04 - 0.1 * raise);
      pose.CapeUpper = { rx: 0.12 + 0.12 * raise - 0.2 * slam };
      pose.CapeMid = { rx: 0.1 + 0.18 * raise - 0.25 * slam };
      pose.CapeLower = { rx: 0.08 + 0.22 * raise - 0.3 * slam };
      return pose;
    },
  },
  {
    name: 'Hit', duration: 0.35, keys: 7,
    pose(p) {
      const hit = Math.sin(p * Math.PI);
      const pose = basePose({});
      pose.Hips = { rx: 0.16 - 0.12 * hit, y: 0.85 - 0.03 * hit, z: 0.07 * hit };
      pose.Spine = { rx: 0.18 - 0.22 * hit, ry: 0.15 * hit };
      pose.Chest = { rx: 0.16 - 0.2 * hit, ry: 0.18 * hit };
      pose.Neck = { rx: -0.12 + 0.2 * hit };
      pose.Head = { rx: -0.12 + 0.28 * hit, rz: 0.16 * hit };
      arm(pose, 'L', -0.18 + 0.45 * hit, 0, 0.55 * hit + 0.3, -0.95 * hit - 0.55);
      arm(pose, 'R', -0.28 + 0.3 * hit, 0, 0.45 * hit + 0.25, -0.8 * hit - 0.5);
      leg(pose, 'L', -0.12 - 0.1 * hit, 0.3 + 0.1 * hit, 0.05);
      leg(pose, 'R', 0.08 + 0.15 * hit, 0.26, -0.04);
      return pose;
    },
  },
  {
    name: 'Stagger', duration: 0.7, keys: 9,
    pose(p) {
      const sway = Math.sin(p * Math.PI * 2);
      const k = Math.sin(p * Math.PI);
      const pose = basePose({});
      pose.Hips = { rx: 0.14, y: 0.82 - 0.04 * k, z: 0.05 * k };
      pose.Spine = { rx: 0.24 + 0.12 * k, rz: 0.18 * sway };
      pose.Chest = { rx: 0.2 + 0.1 * k, rz: 0.2 * sway };
      pose.Neck = { rx: -0.1 + 0.25 * k };
      pose.Head = { rx: -0.1 + 0.3 * k, rz: -0.22 * sway };
      arm(pose, 'L', -0.1 + 0.35 * k, 0, 0.55 + 0.3 * sway, -0.7 - 0.2 * k);
      arm(pose, 'R', -0.2 - 0.3 * k, 0, 0.5 - 0.3 * sway, -0.6 - 0.25 * k);
      leg(pose, 'L', -0.18 - 0.15 * k, 0.36 + 0.2 * k, 0.06);
      leg(pose, 'R', 0.14 + 0.2 * k, 0.3 + 0.18 * k, -0.05);
      pose.CapeMid = { rx: 0.18 + 0.08 * sway };
      pose.CapeLower = { rx: 0.16 + 0.12 * sway };
      return pose;
    },
  },
  {
    name: 'Death', duration: 1.0, keys: 9,
    pose(p) {
      const fall = smooth(p, 0.05, 0.72);
      const sag = smooth(p, 0.5, 1.0);
      const pose = basePose({});
      pose.Hips = { rx: 0.16 + 1.15 * fall, y: 0.85 - 0.62 * fall, z: 0.12 * fall };
      pose.Spine = { rx: 0.18 - 0.1 * fall + 0.2 * sag };
      pose.Chest = { rx: 0.16 - 0.16 * fall };
      pose.Neck = { rx: -0.12 + 0.3 * fall };
      pose.Head = { rx: -0.12 + 0.25 * fall, rz: 0.18 * fall };
      arm(pose, 'L', -0.18 + 0.75 * fall, 0, 0.3 + 0.35 * fall, -0.55 - 0.5 * fall);
      arm(pose, 'R', -0.28 - 0.65 * fall, 0, 0.25 + 0.25 * fall, -0.5 - 0.3 * fall);
      leg(pose, 'L', -0.12 - 0.9 * fall, 0.3 + 0.55 * fall, 0.05);
      leg(pose, 'R', 0.08 - 0.55 * fall, 0.26 + 0.3 * fall, -0.04);
      pose.CapeUpper = { rx: 0.12 - 0.35 * fall };
      pose.CapeMid = { rx: 0.1 - 0.25 * fall };
      pose.CapeLower = { rx: 0.08 - 0.15 * fall };
      return pose;
    },
  },
];

export function buildMireMarauderGlb() {
  const b = new GlbBuilder({
    extras: { assetId: 'enemy-mire-marauder', version: '1.0.0', phase: '06-C', original: true },
  });
  const materialIndex = {};
  MATERIALS.forEach(([name, def]) => { materialIndex[name] = b.addMaterial({ name, ...def }); });

  const boneNode = {};
  for (const name of BONE_NAMES) {
    const def = BONES[name];
    const parent = def.parent;
    const pp = parent ? BONES[parent].pos : [0, 0, 0];
    const idx = b.addNode({ name, translation: [def.pos[0] - pp[0], def.pos[1] - pp[1], def.pos[2] - pp[2]] });
    boneNode[name] = idx;
    if (parent) {
      const pn = b.nodes[boneNode[parent]];
      pn.children = pn.children ?? [];
      pn.children.push(idx);
    }
  }
  const joints = BONE_NAMES.map((name) => boneNode[name]);
  const inverseBindMatrices = BONE_NAMES.map((name) => {
    const p = BONES[name].pos;
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1];
  });

  const parts = [];
  const addPart = (material, prim, bones) => {
    const soup = prim.normals ? prim : toSoup(prim);
    if (!soup.positions.length) return;
    parts.push({ material, positions: soup.positions, normals: soup.normals, bones });
  };
  const addSoup = (material, soup, bones) => parts.push({ material, positions: soup.positions, normals: soup.normals, bones });

  // ---------- hunched moss-cloaked torso (-Z forward) ----------
  addPart('Cloak', latheY([
    { y: 0.82, r: 0.24, rz: 0.2, z: 0.02 },
    { y: 0.98, r: 0.3, rz: 0.23, z: 0.02 },
    { y: 1.16, r: 0.31, rz: 0.24, z: 0.01 },
    { y: 1.34, r: 0.36, rz: 0.26, z: -0.02 },
    { y: 1.46, r: 0.3, rz: 0.22, z: -0.02 },
    { y: 1.52, r: 0.13, rz: 0.12, z: -0.02 },
  ], 12), ['Hips', 'Spine', 'Chest']);
  addPart('Leather', latheY([
    { y: 0.86, r: 0.28, rz: 0.225, z: 0.02 },
    { y: 0.94, r: 0.315, rz: 0.245, z: 0.02 },
    { y: 1.02, r: 0.31, rz: 0.24, z: 0.02 },
  ], 12), ['Hips', 'Spine']);
  // Chest armor plate + dark rim on the front (-Z).
  addSoup('Armor', boxSoup([0, 1.26, -0.235], [0.42, 0.34, 0.1]), ['Chest', 'Spine']);
  addSoup('ArmorDark', boxSoup([0, 1.08, -0.225], [0.34, 0.16, 0.08]), ['Spine']);
  addSoup('Bone', boxSoup([0, 1.29, -0.292], [0.12, 0.12, 0.03]), ['Chest']);
  // Shoulder plates + reed plumes.
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    addPart('Armor', ellipsoid([0.34 * s, 1.46, -0.02], [0.18, 0.12, 0.2], 10, 6), [`Shoulder${side}`, 'Chest']);
    addPart('ArmorDark', ellipsoid([0.35 * s, 1.41, -0.02], [0.17, 0.06, 0.18], 8, 4), [`Shoulder${side}`]);
    addPart('Reed', tube([[0.34 * s, 1.52, 0.06], [0.39 * s, 1.78, 0.13], [0.41 * s, 1.98, 0.17]], [0.035, 0.03, 0.004], 6, false), [`Shoulder${side}`, 'Chest']);
    addPart('Reed', tube([[0.27 * s, 1.53, 0.1], [0.31 * s, 1.74, 0.2], [0.33 * s, 1.88, 0.25]], [0.028, 0.024, 0.004], 6, false), [`Shoulder${side}`, 'Chest']);
  }
  // Tattered waist rags (front + back).
  addPart('CloakDark', latheY([
    { y: 0.84, r: 0.29, rz: 0.23, z: 0.02 },
    { y: 0.68, r: 0.34, rz: 0.27, z: 0.04 },
    { y: 0.54, r: 0.39, rz: 0.3, z: 0.05 },
  ], 12), ['Hips', 'ThighL', 'ThighR']);
  addPart('CloakDark', ribbon([
    { y: 1.44, z: 0.15, width: 0.44, bow: 0.04 },
    { y: 1.24, z: 0.23, width: 0.52, bow: 0.05 },
    { y: 1.0, z: 0.29, width: 0.56, bow: 0.06 },
    { y: 0.74, z: 0.33, width: 0.52, bow: 0.05 },
    { y: 0.46, z: 0.34, width: 0.4, bow: 0.04 },
    { y: 0.3, z: 0.33, width: 0.24, bow: 0.03 },
  ], 4), ['Chest', 'CapeUpper', 'CapeMid', 'CapeLower']);
  addPart('Cloak', ribbon([
    { y: 1.36, z: 0.17, width: 0.3, bow: 0.035 },
    { y: 1.1, z: 0.25, width: 0.34, bow: 0.04 },
    { y: 0.84, z: 0.3, width: 0.3, bow: 0.035 },
    { y: 0.62, z: 0.32, width: 0.2, bow: 0.03 },
  ], 3), ['CapeUpper', 'CapeMid', 'CapeLower']);

  // ---------- head: dark skull, pale antlered mask, amber eyes ----------
  addPart('Dark', tube([[0, 1.46, -0.02], [0, 1.54, -0.04]], [0.09, 0.085], 8, false), ['Chest', 'Neck', 'Head']);
  addPart('Dark', ellipsoid([0, 1.64, -0.05], [0.155, 0.175, 0.165], 12, 8), ['Head', 'Neck']);
  // Bone mask on -Z face.
  addPart('Bone', ellipsoid([0, 1.62, -0.17], [0.12, 0.15, 0.11], 10, 7), ['Head']);
  addPart('Bone', tube([[0, 1.63, -0.2], [0, 1.5, -0.26], [0, 1.42, -0.3]], [0.075, 0.045, 0.008], 7, true), ['Head']);
  addPart('Bone', ellipsoid([0, 1.76, -0.1], [0.14, 0.06, 0.13], 8, 4), ['Head']);
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    addPart('Bone', tube([[0.13 * s, 1.76, -0.04], [0.24 * s, 1.95, 0.0], [0.3 * s, 2.14, 0.04]], [0.036, 0.028, 0.006], 6, true), ['Head']);
    addPart('Bone', tube([[0.22 * s, 1.92, 0.0], [0.34 * s, 1.9, 0.04], [0.42 * s, 1.99, 0.07]], [0.024, 0.018, 0.004], 5, true), ['Head']);
    addPart('Eye', ellipsoid([0.072 * s, 1.66, -0.225], [0.034, 0.038, 0.028], 8, 5), ['Head']);
  }
  // Nose ridge / brow shadow.
  addPart('ArmorDark', ellipsoid([0, 1.72, -0.22], [0.1, 0.035, 0.05], 8, 4), ['Head']);

  // ---------- arms + claws ----------
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    addPart('Cloak', tube([
      [0.3 * s, 1.42, -0.04], [0.34 * s, 1.28, -0.07], [0.37 * s, 1.16, -0.1],
    ], [[0.1, 0.095], [0.095, 0.09], [0.085, 0.08]], 8, false), ['Chest', `Shoulder${side}`, `UpperArm${side}`, `ForeArm${side}`]);
    addPart('Leather', tube([
      [0.37 * s, 1.16, -0.1], [0.38 * s, 1.04, -0.15], [0.39 * s, 0.93, -0.2],
    ], [[0.082, 0.078], [0.075, 0.07], [0.07, 0.065]], 8, false), [`UpperArm${side}`, `ForeArm${side}`, `Hand${side}`]);
    addPart('Bone', ellipsoid([0.39 * s, 0.88, -0.22], [0.062, 0.07, 0.075], 7, 5), [`Hand${side}`]);
    for (const k of [-1, 0, 1]) {
      addPart('Bone', tube([
        [0.39 * s + k * 0.025, 0.84, -0.25], [0.4 * s + k * 0.035, 0.76, -0.31],
      ], [0.018, 0.004], 5, true), [`Hand${side}`]);
    }
  }

  // ---------- rusted cleaver (right hand, hanging forward -Z) ----------
  addPart('Dark', tube([[-0.39, 0.93, -0.2], [-0.41, 0.78, -0.25]], [0.03, 0.03], 6, true), ['HandR']);
  addSoup('Blade', boxSoup([-0.415, 0.56, -0.27], [0.055, 0.5, 0.26]), ['HandR']);
  addPart('Blade', tube([[-0.415, 0.34, -0.39], [-0.415, 0.28, -0.48]], [0.05, 0.01], 4, true), ['HandR']);
  addPart('ArmorDark', ellipsoid([-0.415, 0.8, -0.245], [0.045, 0.04, 0.07], 6, 4), ['HandR']);

  // ---------- legs + boots ----------
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    addPart('Leather', tube([
      [0.13 * s, 0.86, 0], [0.14 * s, 0.66, -0.02], [0.15 * s, 0.48, -0.03],
    ], [[0.11, 0.105], [0.095, 0.09], [0.08, 0.075]], 8, false), ['Hips', `Thigh${side}`, `Shin${side}`]);
    addPart('CloakDark', tube([
      [0.15 * s, 0.48, -0.03], [0.15 * s, 0.28, -0.02], [0.15 * s, 0.1, -0.02],
    ], [[0.085, 0.08], [0.075, 0.07], [0.065, 0.06]], 8, false), [`Thigh${side}`, `Shin${side}`, `Foot${side}`]);
    addSoup('Dark', boxSoup([0.15 * s, 0.06, -0.07], [0.15, 0.12, 0.3]), [`Foot${side}`, `Shin${side}`]);
    addPart('ArmorDark', ellipsoid([0.15 * s, 0.46, -0.11], [0.075, 0.08, 0.055], 6, 4), [`Shin${side}`]);
  }

  // Merge parts by material into primitives.
  const byMaterial = new Map();
  for (const part of parts) {
    if (!part.positions.length) continue;
    let bucket = byMaterial.get(part.material);
    if (!bucket) { bucket = []; byMaterial.set(part.material, bucket); }
    bucket.push(part);
  }
  const primitives = [];
  for (const [material, list] of byMaterial) {
    const positions = [], normals = [], jointsOut = [], weightsOut = [];
    for (const part of list) {
      const { joints: j, weights: w } = assignWeights(part.positions, part.bones);
      positions.push(...part.positions);
      normals.push(...part.normals);
      jointsOut.push(...j);
      weightsOut.push(...w);
    }
    primitives.push({
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      joints: new Uint16Array(jointsOut),
      weights: new Float32Array(weightsOut),
      material: materialIndex[material],
    });
  }
  const meshIdx = b.addMesh('MireMarauderMesh', primitives);
  const skinIdx = b.addSkin({ name: 'MireMarauderArmature', joints, inverseBindMatrices, skeleton: boneNode.Root });
  const meshNode = b.addNode({ name: 'MireMarauderMesh', mesh: meshIdx, skin: skinIdx });
  const armatureNode = b.addNode({ name: 'MireMarauder', children: [boneNode.Root, meshNode] });
  b.setSceneNodes([armatureNode]);

  // ---------- animations ----------
  const animatedBones = BONE_NAMES.filter((n) => n !== 'Root');
  for (const clip of CLIPS) {
    const times = [];
    for (let i = 0; i < clip.keys; i += 1) times.push((i / (clip.keys - 1)) * clip.duration);
    const sampled = times.map((t) => clip.pose(t / clip.duration));
    const channels = [];
    for (const bone of animatedBones) {
      const values = [];
      for (const pose of sampled) {
        const p = pose[bone] ?? {};
        const q = eulerQuat(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
        values.push(q[0], q[1], q[2], q[3]);
      }
      channels.push({ node: boneNode[bone], path: 'rotation', times, values });
      if (bone === 'Hips') {
        const posValues = [];
        for (const pose of sampled) {
          const p = pose.Hips ?? {};
          posValues.push(p.x ?? 0, p.y ?? 0.85, p.z ?? 0);
        }
        channels.push({ node: boneNode.Hips, path: 'translation', times, values: posValues });
      }
    }
    b.addAnimation(clip.name, channels);
  }

  finalizeExtensions(b);
  const glb = b.build();
  const vertexCount = primitives.reduce((sum, p) => sum + p.positions.length / 3, 0);
  return {
    glb,
    stats: {
      triangles: Math.round(vertexCount / 3),
      vertices: Math.round(vertexCount),
      primitives: primitives.length,
      materials: MATERIALS.length,
      bones: BONE_NAMES.length,
      clips: CLIPS.map((c) => c.name),
      bytes: glb.length,
    },
  };
}