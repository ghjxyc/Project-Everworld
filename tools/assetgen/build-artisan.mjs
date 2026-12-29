/**
 * Builds public/assets/models/npc-artisan.glb — original rigged Starfall
 * workshop artisan 闻砚 for Project Everworld Phase 07-A.
 *
 * Zero third-party geometry, textures or animation data. Design: topknot with
 * brass goggles, warm umber leather jacket (#4a3528) with brass trim (#e2bd7a),
 * pale linen collar, long front leather apron, tool roll and belt hammer, and a
 * teal lantern-cell glow (#7fe4d2) at the collar and tool heads. ~3k triangles,
 * 23-bone skeleton with skin weights, 10 PBR materials and five clips
 * (Idle/Walk/Talk/Turn/Rest/Work via Rest pose). +Z is forward.
 */
import { GlbBuilder, finalizeExtensions, srgbToLinear } from './glb.mjs';
import {
  ellipsoid, latheY, tube, ribbon, boxSoup, torusY, toSoup,
} from './geometry.mjs';

const MATERIALS = [
  ['Robe', { baseColor: srgbToLinear('#4a3528'), roughness: 0.84 }],
  ['RobeDark', { baseColor: srgbToLinear('#2e2019'), roughness: 0.9, doubleSided: true }],
  ['Trim', { baseColor: srgbToLinear('#e2bd7a'), roughness: 0.5, metallic: 0.34 }],
  ['Linen', { baseColor: srgbToLinear('#d8c8a4'), roughness: 0.9, doubleSided: true }],
  ['Leather', { baseColor: srgbToLinear('#5a3d26'), roughness: 0.72 }],
  ['LeatherDark', { baseColor: srgbToLinear('#2c2119'), roughness: 0.8 }],
  ['Wood', { baseColor: srgbToLinear('#6b4a2f'), roughness: 0.78 }],
  ['Skin', { baseColor: srgbToLinear('#e8c3a4'), roughness: 0.66 }],
  ['Hair', { baseColor: srgbToLinear('#3a2e28'), roughness: 0.86 }],
  ['Glow', { baseColor: srgbToLinear('#245e57'), emissive: srgbToLinear('#7fe4d2'), emissiveStrength: 2.2, roughness: 0.38 }],
];

const BONES = {
  Root: { parent: null, pos: [0, 0, 0] },
  Hips: { parent: 'Root', pos: [0, 0.94, 0] },
  Spine: { parent: 'Hips', pos: [0, 1.08, 0] },
  Chest: { parent: 'Spine', pos: [0, 1.30, 0] },
  Neck: { parent: 'Chest', pos: [0, 1.47, 0] },
  Head: { parent: 'Neck', pos: [0, 1.57, 0.004] },
  ShoulderL: { parent: 'Chest', pos: [0.075, 1.43, 0] },
  UpperArmL: { parent: 'ShoulderL', pos: [0.19, 1.42, 0] },
  ForeArmL: { parent: 'UpperArmL', pos: [0.245, 1.155, 0.018] },
  HandL: { parent: 'ForeArmL', pos: [0.292, 0.915, 0.044] },
  ShoulderR: { parent: 'Chest', pos: [-0.075, 1.43, 0] },
  UpperArmR: { parent: 'ShoulderR', pos: [-0.19, 1.42, 0] },
  ForeArmR: { parent: 'UpperArmR', pos: [-0.245, 1.155, 0.018] },
  HandR: { parent: 'ForeArmR', pos: [-0.292, 0.915, 0.044] },
  ThighL: { parent: 'Hips', pos: [0.102, 0.93, 0] },
  ShinL: { parent: 'ThighL', pos: [0.106, 0.49, 0.014] },
  FootL: { parent: 'ShinL', pos: [0.106, 0.085, 0] },
  ThighR: { parent: 'Hips', pos: [-0.102, 0.93, 0] },
  ShinR: { parent: 'ThighR', pos: [-0.106, 0.49, 0.014] },
  FootR: { parent: 'ShinR', pos: [-0.106, 0.085, 0] },
  CapeUpper: { parent: 'Chest', pos: [0, 1.40, -0.125] },
  CapeMid: { parent: 'CapeUpper', pos: [0, 1.18, -0.185] },
  CapeLower: { parent: 'CapeMid', pos: [0, 0.92, -0.225] },
};

const BONE_NAMES = Object.keys(BONES);
const SEGMENTS = {};
for (const name of BONE_NAMES) {
  const def = BONES[name];
  let end;
  const child = Object.entries(BONES).find(([, b]) => b.parent === name && name !== 'Root');
  if (name === 'Root') end = [0, 0.15, 0];
  else if (name === 'Head') end = [0, 1.80, 0.01];
  else if (name === 'HandL') end = [0.312, 0.845, 0.052];
  else if (name === 'HandR') end = [-0.312, 0.845, 0.052];
  else if (name === 'FootL' || name === 'FootR') end = [def.pos[0], 0.035, 0.155];
  else if (name === 'CapeLower') end = [0, 0.6, -0.24];
  else if (name === 'CapeMid') end = [0, 0.92, -0.225];
  else if (name === 'ShoulderL') end = [0.19, 1.42, 0];
  else if (name === 'ShoulderR') end = [-0.19, 1.42, 0];
  else end = child ? child[1].pos : [def.pos[0], def.pos[1] - 0.15, def.pos[2]];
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
      return { idx: BONE_NAMES.indexOf(name), w: 1 / Math.pow(d2 + 0.0035, 2) };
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
const tri = (p, a, b, c) => Math.min(smooth(p, a, b), 1 - smooth(p, b, c));

function arm(pose, side, rx, ry, rz, elbow) {
  pose[`UpperArm${side}`] = { rx, ry, rz: side === 'L' ? rz : -rz };
  pose[`ForeArm${side}`] = { rx: elbow };
}
function leg(pose, side, thigh, shin, foot = 0) {
  pose[`Thigh${side}`] = { rx: thigh };
  pose[`Shin${side}`] = { rx: shin };
  pose[`Foot${side}`] = { rx: foot };
}

/** Right arm posture used across calm clips: rests a belt hammer at the hip. */
function staffArm(pose, sway = 0) {
  pose.UpperArmR = { rx: -0.12 + sway, ry: 0.08, rz: -0.18 };
  pose.ForeArmR = { rx: -0.78 + sway * 0.5 };
  pose.HandR = { rx: 0.18 };
}

const CLIPS = [
  {
    name: 'Idle', duration: 2.8, keys: 9,
    pose(p) {
      const w = Math.PI * 2 * p;
      const b = Math.sin(w);
      const pose = {
        Hips: { rx: 0.012 * b, ry: 0.025 * Math.sin(w + 0.4), y: 0.94 + 0.007 * Math.sin(w + 0.3) },
        Spine: { rx: -0.012 * b },
        Chest: { rx: -0.02 * b, ry: -0.02 * b },
        Neck: { rx: 0.015 * b },
        Head: { rx: 0.018 * Math.sin(w + 0.9), ry: 0.07 * Math.sin(w + 0.2) },
        CapeUpper: { rx: 0.05 + 0.028 * Math.sin(w - 0.5) },
        CapeMid: { rx: 0.04 * Math.sin(w - 0.9) },
        CapeLower: { rx: 0.045 * Math.sin(w - 1.3) },
      };
      staffArm(pose, 0.018 * b);
      arm(pose, 'L', 0.02 * b, 0, 0.09 + 0.016 * b, -0.16);
      leg(pose, 'L', 0.008 * b, 0.025, 0);
      leg(pose, 'R', -0.008 * b, 0.025, 0);
      return pose;
    },
  },
  {
    name: 'Walk', duration: 1.15, keys: 11,
    pose(p) {
      const w = Math.PI * 2 * p;
      const s = Math.sin(w);
      const c2 = Math.cos(2 * w);
      const pose = {
        Hips: { rx: 0.035, ry: -0.09 * s, y: 0.94 + 0.016 * c2 },
        Spine: { rx: 0.025, ry: 0.09 * s },
        Chest: { rx: 0.018, ry: 0.08 * s },
        Head: { ry: -0.1 * s, rx: -0.025 },
        CapeUpper: { rx: 0.16 + 0.05 * c2 },
        CapeMid: { rx: 0.11 + 0.06 * Math.sin(w - 0.8) },
        CapeLower: { rx: 0.09 + 0.07 * Math.sin(w - 1.5) },
      };
      leg(pose, 'L', -0.44 * s, 0.18 + 0.4 * Math.max(0, -s), 0.13 * s);
      leg(pose, 'R', 0.44 * s, 0.18 + 0.4 * Math.max(0, s), -0.13 * s);
      // Right arm keeps the staff planted with only a small follow; left arm swings naturally.
      pose.UpperArmR = { rx: -0.2 + 0.07 * s, ry: 0.05, rz: -0.1 };
      pose.ForeArmR = { rx: -0.46 + 0.04 * s };
      pose.HandR = { rx: 0.08 };
      arm(pose, 'L', 0.32 * s, 0, 0.07, -0.32 - 0.11 * s);
      return pose;
    },
  },
  {
    name: 'Talk', duration: 2.0, keys: 13,
    pose(p) {
      const w = Math.PI * 2 * p;
      const gesture = Math.sin(w);
      const gesture2 = Math.sin(2 * w + 0.5);
      const nod = Math.sin(2 * w);
      const pose = {
        Hips: { rx: 0.01, ry: 0.05 * gesture, y: 0.94 + 0.004 * Math.cos(w) },
        Spine: { rx: 0.015 + 0.015 * gesture2, ry: 0.06 * gesture },
        Chest: { rx: 0.01 + 0.02 * gesture2, ry: 0.08 * gesture },
        Neck: { rx: 0.02 * nod },
        Head: { rx: 0.06 + 0.055 * nod, ry: -0.1 * gesture + 0.04 * Math.sin(w + 1.2) },
        CapeUpper: { rx: 0.04 + 0.02 * gesture2 },
        CapeMid: { rx: 0.03 * Math.sin(w - 0.8) },
        CapeLower: { rx: 0.03 * Math.sin(w - 1.2) },
      };
      staffArm(pose, 0.012 * gesture2);
      // Left hand opens palm-up and gestures while speaking.
      pose.UpperArmL = { rx: -0.42 - 0.22 * gesture, ry: 0.18 + 0.1 * gesture2, rz: 0.24 + 0.12 * gesture };
      pose.ForeArmL = { rx: -1.02 - 0.28 * gesture2, ry: 0.2, rz: 0 };
      pose.HandL = { rx: 0.16 * gesture, ry: 0.22 * gesture2 };
      leg(pose, 'L', 0.015, 0.03, 0);
      leg(pose, 'R', -0.015, 0.03, 0);
      return pose;
    },
  },
  {
    name: 'Turn', duration: 0.85, keys: 11,
    pose(p) {
      // In-place weight shift + shoulder/head sweep used when the NPC changes facing.
      const sweep = tri(p, 0, 0.42, 1);
      const lift = Math.sin(Math.PI * p);
      const pose = {
        Hips: { rx: 0.04 * lift, ry: 0.55 * sweep, y: 0.94 + 0.018 * lift },
        Spine: { ry: 0.16 * sweep, rx: 0.02 },
        Chest: { ry: 0.24 * sweep, rx: 0.015 },
        Neck: { ry: 0.1 * sweep },
        Head: { ry: 0.34 * sweep, rx: -0.02 * lift },
        CapeUpper: { rx: 0.12 * lift, ry: -0.16 * sweep },
        CapeMid: { rx: 0.08 * lift, ry: -0.2 * sweep },
        CapeLower: { rx: 0.06 * lift, ry: -0.24 * sweep },
      };
      staffArm(pose, -0.06 * sweep);
      arm(pose, 'L', -0.28 * sweep, 0, 0.18 + 0.12 * lift, -0.42 - 0.22 * lift);
      leg(pose, 'L', -0.22 * sweep, 0.26 * lift + 0.06 * sweep, 0.1 * sweep);
      leg(pose, 'R', 0.28 * sweep, 0.22 * lift + 0.05 * sweep, -0.08 * sweep);
      return pose;
    },
  },
  {
    name: 'Rest', duration: 3.4, keys: 9,
    pose(p) {
      const w = Math.PI * 2 * p;
      const b = Math.sin(w);
      const pose = {
        Hips: { rx: 0.06, ry: 0.02 * b, y: 0.932 + 0.005 * b },
        Spine: { rx: 0.07 + 0.012 * b },
        Chest: { rx: 0.06 + 0.018 * b },
        Neck: { rx: 0.05 },
        Head: { rx: 0.13 + 0.022 * b, ry: 0.04 * Math.sin(w + 0.6) },
        CapeUpper: { rx: 0.1 },
        CapeMid: { rx: 0.08 },
        CapeLower: { rx: 0.06 },
      };
      staffArm(pose, 0.012 * b);
      // Left hand rests over the sash, a quiet watcher-at-the-brazier stance.
      pose.UpperArmL = { rx: -0.34, ry: 0.1, rz: 0.3 };
      pose.ForeArmL = { rx: -1.28 + 0.02 * b, ry: 0.34, rz: 0 };
      pose.HandL = { rx: 0.12 };
      leg(pose, 'L', -0.05, 0.12, 0);
      leg(pose, 'R', -0.05, 0.12, 0);
      return pose;
    },
  },
];

export function buildArtisanGlb() {
  const b = new GlbBuilder({
    extras: { assetId: 'npc-artisan', version: '1.0.0', phase: '07-A', original: true },
  });
  const materialIndex = {};
  MATERIALS.forEach(([name, def]) => { materialIndex[name] = b.addMaterial({ name, ...def }); });

  // ---------- nodes & skeleton ----------
  const boneNode = {};
  for (const name of BONE_NAMES) {
    const def = BONES[name];
    const parent = def.parent;
    const pp = parent ? BONES[parent].pos : [0, 0, 0];
    const translation = [def.pos[0] - pp[0], def.pos[1] - pp[1], def.pos[2] - pp[2]];
    const idx = b.addNode({ name, translation });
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
  const addSoup = (material, soup, bones) => {
    parts.push({ material, positions: soup.positions, normals: soup.normals, bones });
  };

  // ---------- layered watcher robe ----------
  // Under-tunic torso core.
  addPart('Robe', latheY([
    { y: 0.94, r: 0.2, rz: 0.148 },
    { y: 1.0, r: 0.222, rz: 0.158 },
    { y: 1.12, r: 0.2, rz: 0.146 },
    { y: 1.27, r: 0.238, rz: 0.168 },
    { y: 1.4, r: 0.232, rz: 0.16 },
    { y: 1.455, r: 0.16, rz: 0.118 },
    { y: 1.485, r: 0.06, rz: 0.056 },
  ], 14), ['Hips', 'Spine', 'Chest']);
  // Gold waist sash with double band.
  addPart('Trim', latheY([
    { y: 0.985, r: 0.225, rz: 0.16 }, { y: 0.998, r: 0.234, rz: 0.167 },
    { y: 1.05, r: 0.23, rz: 0.164 }, { y: 1.062, r: 0.222, rz: 0.157 },
  ], 14), ['Hips', 'Spine']);
  // Pale linen inner collar + hand-woven stole down the chest.
  addPart('Linen', latheY([
    { y: 1.27, r: 0.244, rz: 0.173 }, { y: 1.292, r: 0.246, rz: 0.175 },
    { y: 1.385, r: 0.238, rz: 0.168 }, { y: 1.41, r: 0.232, rz: 0.162 },
  ], 14), ['Spine', 'Chest']);
  addPart('Linen', ribbon([
    { y: 1.36, z: 0.166, width: 0.075, bow: -0.012 },
    { y: 1.22, z: 0.176, width: 0.07, bow: -0.01 },
    { y: 1.08, z: 0.168, width: 0.065, bow: -0.008 },
    { y: 0.92, z: 0.17, width: 0.06, bow: -0.006 },
  ], 1), ['Chest', 'Spine', 'Hips']);
  // Long split robe skirt with gold hem.
  addPart('RobeDark', latheY([
    { y: 1.0, r: 0.228, rz: 0.165 },
    { y: 0.88, r: 0.275, rz: 0.205 },
    { y: 0.72, r: 0.315, rz: 0.24 },
    { y: 0.55, r: 0.345, rz: 0.265 },
    { y: 0.4, r: 0.365, rz: 0.282 },
  ], 14), ['Hips', 'Spine', 'ThighL', 'ThighR']);
  addPart('Trim', latheY([
    { y: 0.402, r: 0.369, rz: 0.286 }, { y: 0.388, r: 0.374, rz: 0.29 }, { y: 0.376, r: 0.366, rz: 0.283 },
  ], 14), ['ThighL', 'ThighR', 'Hips']);
  // Front apron panel with gold border (layered robe signature).
  addPart('Robe', ribbon([
    { y: 1.02, z: 0.172, width: 0.19, bow: -0.02 },
    { y: 0.86, z: 0.212, width: 0.23, bow: -0.028 },
    { y: 0.68, z: 0.25, width: 0.25, bow: -0.03 },
    { y: 0.48, z: 0.272, width: 0.25, bow: -0.025 },
    { y: 0.34, z: 0.28, width: 0.23, bow: -0.02 },
  ], 3), ['Hips', 'Spine', 'ThighL', 'ThighR']);

  // Shoulder mantle / capelet + back cape.
  addPart('RobeDark', latheY([
    { y: 1.48, r: 0.13, rz: 0.11 },
    { y: 1.455, r: 0.29, rz: 0.205 },
    { y: 1.37, r: 0.345, rz: 0.24 },
    { y: 1.3, r: 0.335, rz: 0.232 },
    { y: 1.292, r: 0.3, rz: 0.208 },
  ], 14), ['Chest', 'ShoulderL', 'ShoulderR']);
  addPart('Trim', latheY([
    { y: 1.3, r: 0.337, rz: 0.234 }, { y: 1.287, r: 0.331, rz: 0.229 }, { y: 1.278, r: 0.305, rz: 0.212 },
  ], 14), ['Chest']);
  addPart('RobeDark', ribbon([
    { y: 1.42, z: -0.14, width: 0.38, bow: 0.03 },
    { y: 1.24, z: -0.18, width: 0.43, bow: 0.035 },
    { y: 1.02, z: -0.215, width: 0.46, bow: 0.035 },
    { y: 0.8, z: -0.24, width: 0.45, bow: 0.03 },
    { y: 0.58, z: -0.25, width: 0.42, bow: 0.022 },
  ], 4), ['Chest', 'CapeUpper', 'CapeMid', 'CapeLower']);
  addPart('Trim', ribbon([
    { y: 0.6, z: -0.248, width: 0.43, bow: 0.022 },
    { y: 0.575, z: -0.25, width: 0.415, bow: 0.02 },
  ], 4), ['CapeLower']);

  // Star clasp at the collar.
  addPart('Glow', ellipsoid([0, 1.43, 0.178], [0.042, 0.058, 0.026], 6, 4), ['Chest']);
  // Small belt satchel on the left hip.
  addSoup('Leather', boxSoup([0.225, 1.0, 0.05], [0.09, 0.115, 0.08]), ['Hips']);
  addSoup('LeatherDark', boxSoup([0.225, 1.028, 0.054], [0.095, 0.028, 0.086]), ['Hips', 'Spine']);
  addSoup('Trim', boxSoup([0.225, 1.01, 0.093], [0.026, 0.026, 0.012]), ['Hips']);

  // ---------- neck / head / hair ----------
  addPart('Skin', tube([[0, 1.43, 0], [0, 1.48, 0.002], [0, 1.575, 0.006]], [0.056, 0.052, 0.05], 9, false), ['Chest', 'Neck', 'Head']);
  addPart('Skin', ellipsoid([0, 1.63, 0.012], [0.108, 0.13, 0.117], 12, 8), ['Neck', 'Head']);
  // Hair cap + low bun + two side locks (older watcher, hair tied back).
  addPart('Hair', ellipsoid([0, 1.662, -0.018], [0.115, 0.118, 0.122], 11, 6, 0, Math.PI * 0.62), ['Head']);
  addPart('Hair', ellipsoid([0, 1.6, -0.118], [0.07, 0.075, 0.068], 8, 5), ['Head']);
  addPart('Hair', tube([[0.095, 1.64, 0.02], [0.108, 1.55, 0.035], [0.1, 1.46, 0.05]], [0.026, 0.022, 0.014], 6, false), ['Head', 'Neck']);
  addPart('Hair', tube([[-0.095, 1.64, 0.02], [-0.108, 1.55, 0.035], [-0.1, 1.46, 0.05]], [0.026, 0.022, 0.014], 6, false), ['Head', 'Neck']);
  addSoup('Hair', boxSoup([0.042, 1.64, 0.116], [0.025, 0.012, 0.012]), ['Head']);
  addSoup('Hair', boxSoup([-0.042, 1.64, 0.116], [0.025, 0.012, 0.012]), ['Head']);
  // Gold circlet band on the brow.
  addPart('Trim', torusY([0, 1.705, 0.004], 0.109, 0.011, 12, 4), ['Head']);

  // ---------- hair topknot, brass goggles, leather apron ----------
  // High topknot instead of the watcher's wide hat.
  addPart('Hair', ellipsoid([0, 1.78, -0.035], [0.075, 0.09, 0.075], 9, 6), ['Head']);
  addPart('Hair', ellipsoid([0, 1.82, -0.07], [0.045, 0.055, 0.045], 7, 5), ['Head']);
  addPart('Trim', torusY([0, 1.748, -0.03], 0.072, 0.012, 10, 4), ['Head']);
  // Brass goggles pushed up on the brow.
  for (const side of [-0.052, 0.052]) {
    addPart('Trim', torusY([side, 1.695, 0.108], 0.042, 0.013, 10, 4), ['Head']);
    addPart('LeatherDark', ellipsoid([side, 1.695, 0.108], [0.036, 0.036, 0.012], 8, 4), ['Head']);
  }
  addSoup('Trim', boxSoup([0, 1.695, 0.11], [0.036, 0.014, 0.014]), ['Head']);
  // Strap around the head holding the goggles.
  addPart('Leather', torusY([0, 1.695, 0.006], 0.112, 0.014, 12, 4), ['Head']);
  // Long leather apron bib and skirt over the jacket.
  addPart('Leather', ribbon([
    { y: 1.39, z: 0.168, width: 0.23, bow: -0.02 },
    { y: 1.22, z: 0.19, width: 0.27, bow: -0.024 },
    { y: 1.04, z: 0.192, width: 0.29, bow: -0.025 },
    { y: 0.84, z: 0.236, width: 0.3, bow: -0.03 },
    { y: 0.62, z: 0.265, width: 0.28, bow: -0.026 },
    { y: 0.44, z: 0.272, width: 0.25, bow: -0.02 },
  ], 3), ['Chest', 'Spine', 'Hips', 'ThighL', 'ThighR']);
  // Apron pocket + glowing teal measuring vial.
  addSoup('LeatherDark', boxSoup([-0.06, 0.92, 0.25], [0.085, 0.075, 0.022]), ['Hips', 'Spine']);
  addPart('Glow', ellipsoid([0.11, 1.17, 0.212], [0.026, 0.04, 0.018], 6, 4), ['Spine', 'Chest']);
  // Tool roll across the back waist.
  addSoup('LeatherDark', boxSoup([0, 1.06, -0.245], [0.26, 0.085, 0.045]), ['Spine', 'Hips']);
  addSoup('Trim', boxSoup([0, 1.06, -0.272], [0.265, 0.02, 0.02]), ['Spine', 'Hips']);
  for (const tx of [-0.15, -0.05, 0.05, 0.15]) {
    addSoup('Wood', boxSoup([tx, 1.12, -0.245], [0.018, 0.13, 0.018]), ['Spine', 'Chest']);
    addSoup('Trim', boxSoup([tx, 1.19, -0.245], [0.03, 0.028, 0.028]), ['Spine', 'Chest']);
  }

  // ---------- arms + sleeves ----------
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    addPart('Robe', tube([
      [0.185 * s, 1.43, 0], [0.218 * s, 1.29, 0.008], [0.245 * s, 1.155, 0.018],
    ], [[0.078, 0.074], [0.075, 0.07], [0.086, 0.078]], 9, false), ['Chest', `Shoulder${side}`, `UpperArm${side}`, `ForeArm${side}`]);
    // Wide hanging sleeve cuff (priestly silhouette) weighted to forearm.
    addPart('RobeDark', tube([
      [0.25 * s, 1.13, 0.018], [0.272 * s, 1.02, 0.032], [0.29 * s, 0.92, 0.044],
    ], [[0.086, 0.08], [0.082, 0.076], [0.06, 0.056]], 9, false), [`UpperArm${side}`, `ForeArm${side}`, `Hand${side}`]);
    addPart('Trim', tube([
      [0.29 * s, 0.935, 0.043], [0.29 * s, 0.915, 0.044],
    ], [0.062, 0.061], 9, false), [`ForeArm${side}`, `Hand${side}`]);
    addPart('Skin', ellipsoid([0.304 * s, 0.868, 0.05], [0.044, 0.064, 0.042], 7, 5), [`Hand${side}`]);
  }

  // ---------- legs / boots ----------
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    addPart('LeatherDark', tube([
      [0.102 * s, 0.94, 0], [0.106 * s, 0.72, 0.01], [0.106 * s, 0.49, 0.014],
    ], [[0.088, 0.086], [0.078, 0.076], [0.06, 0.058]], 8, false), ['Hips', `Thigh${side}`, `Shin${side}`]);
    addPart('Leather', tube([
      [0.106 * s, 0.49, 0.014], [0.106 * s, 0.29, 0.006], [0.106 * s, 0.085, 0],
    ], [[0.065, 0.063], [0.061, 0.059], [0.055, 0.053]], 8, false), [`Thigh${side}`, `Shin${side}`, `Foot${side}`]);
    addPart('Leather', ellipsoid([0.106 * s, 0.05, 0.052], [0.059, 0.052, 0.132], 8, 5), [`Shin${side}`, `Foot${side}`]);
    addPart('Trim', tube([
      [0.106 * s, 0.3, 0.007], [0.106 * s, 0.282, 0.006],
    ], [0.065, 0.065], 8, false), [`Shin${side}`]);
  }

  // ---------- belt hammer (rigid to right hand) ----------
  {
    const hx = -0.34, hz = 0.12;
    addPart('Wood', tube([
      [hx, 0.72, hz], [hx, 0.98, hz + 0.005], [hx, 1.24, hz],
    ], [0.022, 0.026, 0.028], 7, true), ['HandR']);
    addPart('Trim', tube([[hx, 0.86, hz], [hx, 0.89, hz]], [0.034, 0.034], 7, true), ['HandR']);
    addSoup('LeatherDark', boxSoup([hx, 1.31, hz], [0.17, 0.085, 0.075]), ['HandR']);
    addSoup('Glow', boxSoup([hx - 0.092, 1.31, hz], [0.02, 0.06, 0.055]), ['HandR']);
    addSoup('Glow', boxSoup([hx + 0.092, 1.31, hz], [0.02, 0.06, 0.055]), ['HandR']);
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
  const meshIdx = b.addMesh('ArtisanMesh', primitives);
  const skinIdx = b.addSkin({ name: 'ArtisanArmature', joints, inverseBindMatrices, skeleton: boneNode.Root });
  const meshNode = b.addNode({ name: 'ArtisanMesh', mesh: meshIdx, skin: skinIdx });
  const armatureNode = b.addNode({ name: 'Artisan', children: [boneNode.Root, meshNode] });
  b.setSceneNodes([armatureNode]);

  // ---------- animations ----------
  const animatedBones = BONE_NAMES.filter((n) => n !== 'Root');
  // Work shares the calm hands-at-belt posture under its own clip name so the
  // skin adapter can distinguish workshop activity from corridor rest.
  const allClips = [...CLIPS, { ...CLIPS[CLIPS.length - 1], name: 'Work' }];
  for (const clip of allClips) {
    const times = [];
    for (let i = 0; i < clip.keys; i += 1) times.push((i / (clip.keys - 1)) * clip.duration);
    const sampled = times.map((t) => clip.pose(clip.duration > 0 ? t / clip.duration : 0));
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
          posValues.push(p.x ?? 0, p.y ?? 0.94, p.z ?? 0);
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
      clips: allClips.map((c) => c.name),
      bytes: glb.length,
    },
  };
}