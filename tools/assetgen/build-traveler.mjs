/**
 * Builds public/assets/models/traveler-rigged.glb — the original rigged
 * traveler character for Project Everworld Phase 05-B.
 *
 * 21-bone skeleton, ~5k triangles, 10 PBR materials, 14 animation clips
 * (Idle/Walk/Run/Jump/Dodge/Attack1-3/Heavy/Hurt/Dead/Gather/Craft/Rest).
 * All geometry, skin weights and keyframes are authored here from scratch.
 */
import { GlbBuilder, finalizeExtensions, srgbToLinear } from './glb.mjs';
import {
  ellipsoid, latheY, tube, ribbon, boxSoup, torusY, toSoup, translatePrim,
} from './geometry.mjs';

const MATERIALS = [
  ['Tunic', { baseColor: srgbToLinear('#294a5a'), roughness: 0.82 }],
  ['TunicDark', { baseColor: srgbToLinear('#1b3340'), roughness: 0.88, doubleSided: true }],
  ['Linen', { baseColor: srgbToLinear('#d2c09a'), roughness: 0.9, doubleSided: true }],
  ['Leather', { baseColor: srgbToLinear('#5a3d2a'), roughness: 0.72 }],
  ['LeatherDark', { baseColor: srgbToLinear('#36251c'), roughness: 0.8 }],
  ['Metal', { baseColor: srgbToLinear('#c8d2d8'), metallic: 0.9, roughness: 0.26 }],
  ['Bronze', { baseColor: srgbToLinear('#ad8d58'), metallic: 0.8, roughness: 0.4 }],
  ['Straw', { baseColor: srgbToLinear('#cfa961'), roughness: 0.86, doubleSided: true }],
  ['Scarf', { baseColor: srgbToLinear('#a34d38'), roughness: 0.82, doubleSided: true }],
  ['Skin', { baseColor: srgbToLinear('#cc9c79'), roughness: 0.66 }],
  ['Glow', { baseColor: srgbToLinear('#5a3a1e'), emissive: srgbToLinear('#ffb765'), emissiveStrength: 2.6, roughness: 0.4 }],
];

// Bind-pose skeleton (world space). Left side = +X, facing +Z.
const BONES = {
  Root: { parent: null, pos: [0, 0, 0] },
  Hips: { parent: 'Root', pos: [0, 0.96, 0] },
  Spine: { parent: 'Hips', pos: [0, 1.10, 0] },
  Chest: { parent: 'Spine', pos: [0, 1.32, 0] },
  Neck: { parent: 'Chest', pos: [0, 1.50, 0] },
  Head: { parent: 'Neck', pos: [0, 1.60, 0.005] },
  ShoulderL: { parent: 'Chest', pos: [0.075, 1.45, 0] },
  UpperArmL: { parent: 'ShoulderL', pos: [0.195, 1.44, 0] },
  ForeArmL: { parent: 'UpperArmL', pos: [0.255, 1.165, 0.018] },
  HandL: { parent: 'ForeArmL', pos: [0.305, 0.915, 0.046] },
  ShoulderR: { parent: 'Chest', pos: [-0.075, 1.45, 0] },
  UpperArmR: { parent: 'ShoulderR', pos: [-0.195, 1.44, 0] },
  ForeArmR: { parent: 'UpperArmR', pos: [-0.255, 1.165, 0.018] },
  HandR: { parent: 'ForeArmR', pos: [-0.305, 0.915, 0.046] },
  ThighL: { parent: 'Hips', pos: [0.105, 0.95, 0] },
  ShinL: { parent: 'ThighL', pos: [0.11, 0.50, 0.015] },
  FootL: { parent: 'ShinL', pos: [0.11, 0.09, 0] },
  ThighR: { parent: 'Hips', pos: [-0.105, 0.95, 0] },
  ShinR: { parent: 'ThighR', pos: [-0.11, 0.50, 0.015] },
  FootR: { parent: 'ShinR', pos: [-0.11, 0.09, 0] },
  CapeUpper: { parent: 'Chest', pos: [0, 1.42, -0.13] },
  CapeMid: { parent: 'CapeUpper', pos: [0, 1.22, -0.19] },
  CapeLower: { parent: 'CapeMid', pos: [0, 0.96, -0.23] },
};

const BONE_NAMES = Object.keys(BONES);
const SEGMENTS = {};
for (const name of BONE_NAMES) {
  const def = BONES[name];
  let end;
  const child = Object.entries(BONES).find(([, b]) => b.parent === name && name !== 'Root');
  if (name === 'Root') end = [0, 0.15, 0];
  else if (name === 'Head') end = [0, 1.80, 0.01];
  else if (name === 'HandL') end = [0.325, 0.85, 0.055];
  else if (name === 'HandR') end = [-0.325, 0.85, 0.055];
  else if (name === 'FootL' || name === 'FootR') end = [def.pos[0], 0.035, 0.16];
  else if (name === 'CapeLower') end = [0, 0.65, -0.25];
  else if (name === 'CapeMid') end = [0, 0.96, -0.23];
  else if (name === 'ShoulderL') end = [0.195, 1.44, 0];
  else if (name === 'ShoulderR') end = [-0.195, 1.44, 0];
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
/** 0 → 1 over [a,b], 1 → 0 over [b,c]. */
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

const CLIPS = [
  {
    name: 'Idle', duration: 2.4, keys: 9,
    pose(p) {
      const w = Math.PI * 2 * p;
      const b = Math.sin(w);
      const pose = {
        Hips: { rx: 0.012 * b, ry: 0.02 * Math.sin(w + 0.5), y: 0.96 + 0.007 * Math.sin(w + 0.4) },
        Spine: { rx: -0.014 * b },
        Chest: { rx: -0.022 * b },
        Head: { rx: 0.02 * Math.sin(w + 1), ry: 0.06 * Math.sin(w + 0.3) },
        CapeUpper: { rx: 0.05 + 0.03 * Math.sin(w - 0.6) },
        CapeMid: { rx: 0.04 * Math.sin(w - 1.0) },
        CapeLower: { rx: 0.05 * Math.sin(w - 1.4) },
      };
      arm(pose, 'L', 0.02 * b, 0, 0.07 + 0.015 * b, -0.14);
      arm(pose, 'R', 0.02 * b, 0, 0.07 + 0.015 * b, -0.14);
      leg(pose, 'L', 0.01 * b, 0.03, 0);
      leg(pose, 'R', -0.01 * b, 0.03, 0);
      return pose;
    },
  },
  {
    name: 'Walk', duration: 1.0, keys: 9,
    pose(p) {
      const w = Math.PI * 2 * p;
      const s = Math.sin(w);
      const c2 = Math.cos(2 * w);
      const pose = {
        Hips: { rx: 0.04, ry: -0.1 * s, y: 0.96 + 0.016 * c2 },
        Spine: { rx: 0.03, ry: 0.1 * s },
        Chest: { rx: 0.02, ry: 0.09 * s },
        Head: { ry: -0.11 * s, rx: -0.03 },
        CapeUpper: { rx: 0.18 + 0.05 * c2 },
        CapeMid: { rx: 0.12 + 0.06 * Math.sin(w - 0.8) },
        CapeLower: { rx: 0.1 + 0.07 * Math.sin(w - 1.5) },
      };
      leg(pose, 'L', -0.5 * s, 0.2 + 0.45 * Math.max(0, -s), 0.15 * s);
      leg(pose, 'R', 0.5 * s, 0.2 + 0.45 * Math.max(0, s), -0.15 * s);
      arm(pose, 'L', 0.38 * s, 0, 0.06, -0.3 - 0.1 * s);
      arm(pose, 'R', -0.38 * s, 0, 0.06, -0.3 + 0.1 * s);
      return pose;
    },
  },
  {
    name: 'Run', duration: 0.64, keys: 9,
    pose(p) {
      const w = Math.PI * 2 * p;
      const s = Math.sin(w);
      const c2 = Math.cos(2 * w);
      const pose = {
        Hips: { rx: 0.19, ry: -0.16 * s, y: 0.945 + 0.042 * c2 },
        Spine: { rx: 0.11, ry: 0.2 * s },
        Chest: { rx: 0.08, ry: 0.16 * s },
        Neck: { rx: -0.1 },
        Head: { rx: -0.12, ry: -0.1 * s },
        CapeUpper: { rx: 0.52 + 0.1 * c2 },
        CapeMid: { rx: 0.42 + 0.14 * Math.sin(w - 0.8) },
        CapeLower: { rx: 0.34 + 0.18 * Math.sin(w - 1.6) },
      };
      leg(pose, 'L', -0.95 * s - 0.08, 0.35 + 0.85 * Math.max(0, -s), 0.25 * s);
      leg(pose, 'R', 0.95 * s - 0.08, 0.35 + 0.85 * Math.max(0, s), -0.25 * s);
      arm(pose, 'L', 0.85 * s - 0.12, 0, -0.1, -1.15 + 0.25 * s);
      arm(pose, 'R', -0.85 * s - 0.12, 0, -0.1, -1.15 - 0.25 * s);
      return pose;
    },
  },
  {
    name: 'Jump', duration: 0.55, keys: 11,
    pose(p) {
      const tuck = Math.sin(Math.PI * p);
      const pose = {
        Hips: { rx: 0.08 * tuck, y: 0.96 + 0.05 * tuck },
        Spine: { rx: 0.12 * tuck },
        Chest: { rx: 0.08 * tuck },
        Head: { rx: -0.08 * tuck },
        CapeUpper: { rx: 0.35 * tuck },
        CapeMid: { rx: 0.28 * tuck },
        CapeLower: { rx: 0.22 * tuck },
      };
      leg(pose, 'L', -0.62 * tuck - 0.08, 0.95 * tuck + 0.12, 0.28 * tuck);
      leg(pose, 'R', -0.45 * tuck - 0.02, 0.8 * tuck + 0.12, 0.22 * tuck);
      arm(pose, 'L', -0.85 * tuck, 0, 0.3 * tuck, -0.5 * tuck);
      arm(pose, 'R', -0.85 * tuck, 0, 0.3 * tuck, -0.5 * tuck);
      return pose;
    },
  },
  {
    name: 'Dodge', duration: 0.52, keys: 13,
    pose(p) {
      const e = Math.sin(Math.PI * p);
      const roll = Math.PI * 2 * smooth(p, 0.06, 0.92);
      const pose = {
        Hips: { rx: roll, y: 0.96 - 0.42 * e, z: 0.18 * e },
        Spine: { rx: 0.55 * e },
        Chest: { rx: 0.35 * e },
        Neck: { rx: 0.2 * e },
        Head: { rx: 0.3 * e },
        CapeUpper: { rx: 0.45 * e },
        CapeMid: { rx: 0.3 * e },
        CapeLower: { rx: 0.25 * e },
      };
      leg(pose, 'L', -1.1 * e - 0.08, 1.3 * e + 0.15, 0.2 * e);
      leg(pose, 'R', -0.95 * e - 0.08, 1.2 * e + 0.15, 0.2 * e);
      arm(pose, 'L', -0.85 * e, 0, -0.15 * e, -1.0 * e);
      arm(pose, 'R', -0.85 * e, 0, -0.15 * e, -1.0 * e);
      return pose;
    },
  },
  {
    name: 'Attack1', duration: 0.44, keys: 12,
    pose(p) {
      const wind = tri(p, 0, 0.3, 0.8);
      const strike = tri(p, 0.22, 0.46, 0.8);
      const pose = {
        Hips: { ry: 0.16 * strike - 0.1 * wind, y: 0.96 - 0.04 * strike },
        Spine: { ry: -0.25 * wind + 0.35 * strike, rx: 0.06 * strike },
        Chest: { ry: -0.55 * wind + 0.65 * strike, rx: 0.05 * strike },
        Head: { ry: 0.25 * strike },
        CapeUpper: { rx: 0.22 * wind + 0.28 * strike },
        CapeMid: { rx: 0.15 * wind + 0.2 * strike },
        CapeLower: { rx: 0.12 * wind + 0.15 * strike },
      };
      pose.UpperArmR = { rx: -2.15 * wind + 1.4 * strike, ry: -0.25 * wind + 0.35 * strike, rz: -0.45 * wind - 0.1 * strike };
      pose.ForeArmR = { rx: -1.2 * wind + 0.55 * strike };
      pose.HandR = { rx: -0.4 * wind + 0.35 * strike };
      arm(pose, 'L', 0.35 * wind - 0.45 * strike, 0, 0.3, -0.5);
      leg(pose, 'L', -0.28 * strike, 0.22 * strike, 0);
      leg(pose, 'R', 0.2 * strike, 0.1 * strike, 0);
      return pose;
    },
  },
  {
    name: 'Attack2', duration: 0.44, keys: 12,
    pose(p) {
      const wind = tri(p, 0, 0.28, 0.78);
      const strike = tri(p, 0.2, 0.44, 0.8);
      const pose = {
        Hips: { ry: -0.16 * strike + 0.12 * wind, y: 0.96 - 0.035 * strike },
        Spine: { ry: 0.28 * wind - 0.38 * strike, rx: 0.04 * strike },
        Chest: { ry: 0.55 * wind - 0.68 * strike },
        Head: { ry: -0.3 * strike },
        CapeUpper: { rx: 0.25 * wind + 0.25 * strike },
        CapeMid: { rx: 0.15 * wind + 0.2 * strike },
        CapeLower: { rx: 0.12 * wind + 0.15 * strike },
      };
      pose.UpperArmR = { rx: -1.25 * wind - 0.1 * strike, ry: -0.35 * wind + 0.55 * strike, rz: -0.95 * wind + 0.55 * strike };
      pose.ForeArmR = { rx: -0.85 * wind + 0.1 * strike };
      pose.HandR = { ry: 0.4 * strike };
      arm(pose, 'L', -0.1 * strike, 0, 0.32, -0.45 - 0.2 * strike);
      leg(pose, 'L', 0.16 * strike, 0.12 * strike, 0);
      leg(pose, 'R', -0.24 * strike, 0.2 * strike, 0);
      return pose;
    },
  },
  {
    name: 'Attack3', duration: 0.56, keys: 13,
    pose(p) {
      const wind = tri(p, 0, 0.34, 0.82);
      const strike = tri(p, 0.28, 0.52, 0.86);
      const pose = {
        Hips: { rx: -0.08 * wind + 0.16 * strike, y: 0.96 - 0.08 * strike, ry: 0.05 * strike },
        Spine: { rx: -0.16 * wind + 0.25 * strike },
        Chest: { rx: -0.22 * wind + 0.34 * strike },
        Neck: { rx: 0.05 * wind },
        Head: { rx: 0.16 * strike },
        CapeUpper: { rx: 0.3 * wind + 0.35 * strike },
        CapeMid: { rx: 0.2 * wind + 0.25 * strike },
        CapeLower: { rx: 0.15 * wind + 0.18 * strike },
      };
      pose.UpperArmR = { rx: -2.65 * wind + 2.75 * strike, rz: -0.25 * wind - 0.05 * strike };
      pose.ForeArmR = { rx: -0.55 * wind + 0.4 * strike };
      pose.HandR = { rx: -0.25 * wind + 0.3 * strike };
      arm(pose, 'L', -0.35 * wind + 0.1 * strike, 0, 0.28, -0.55 - 0.2 * wind);
      leg(pose, 'L', -0.38 * strike, 0.5 * strike, 0);
      leg(pose, 'R', 0.16 * strike, 0.2 * strike, 0);
      return pose;
    },
  },
  {
    name: 'Heavy', duration: 0.68, keys: 14,
    pose(p) {
      const wind = tri(p, 0, 0.42, 0.9);
      const strike = tri(p, 0.36, 0.6, 0.92);
      const pose = {
        Hips: { rx: -0.12 * wind + 0.2 * strike, ry: -0.18 * wind + 0.22 * strike, y: 0.96 - 0.1 * strike },
        Spine: { rx: -0.2 * wind + 0.32 * strike, ry: -0.18 * wind + 0.24 * strike },
        Chest: { rx: -0.28 * wind + 0.42 * strike, ry: -0.3 * wind + 0.38 * strike },
        Head: { rx: 0.16 * strike },
        CapeUpper: { rx: 0.35 * wind + 0.4 * strike },
        CapeMid: { rx: 0.25 * wind + 0.3 * strike },
        CapeLower: { rx: 0.18 * wind + 0.2 * strike },
      };
      pose.UpperArmR = { rx: -2.85 * wind + 3.1 * strike, rz: -0.3 * wind, ry: 0.2 * wind };
      pose.ForeArmR = { rx: -0.65 * wind + 0.55 * strike };
      pose.HandR = { rx: -0.3 * wind + 0.35 * strike };
      arm(pose, 'L', -1.25 * wind - 0.25 * strike, 0, 0.22 + 0.1 * wind, -0.9 * wind - 0.3 * strike);
      leg(pose, 'L', -0.45 * strike, 0.55 * strike, 0);
      leg(pose, 'R', 0.28 * strike, 0.24 * strike, 0);
      return pose;
    },
  },
  {
    name: 'Hurt', duration: 0.32, keys: 9,
    pose(p) {
      const e = tri(p, 0, 0.24, 0.96);
      const pose = {
        Hips: { rx: -0.08 * e, y: 0.96 - 0.045 * e, ry: 0.1 * e },
        Spine: { rx: -0.22 * e, ry: 0.08 * e },
        Chest: { rx: -0.22 * e },
        Head: { rx: -0.28 * e, ry: 0.14 * e },
        CapeUpper: { rx: -0.25 * e },
        CapeMid: { rx: -0.15 * e },
        CapeLower: { rx: -0.1 * e },
      };
      arm(pose, 'L', -0.35 * e, 0, 0.38 * e, -0.5 * e);
      arm(pose, 'R', -0.3 * e, 0, 0.42 * e, -0.45 * e);
      leg(pose, 'L', -0.22 * e, 0.3 * e, 0);
      leg(pose, 'R', 0.16 * e, 0.12 * e, 0);
      return pose;
    },
  },
  {
    name: 'Dead', duration: 1.0, keys: 14,
    pose(p) {
      const fall = smooth(p, 0, 0.62);
      const settle = smooth(p, 0.5, 1.0);
      const pose = {
        Hips: { rx: -1.45 * fall, y: 0.96 - 0.68 * fall, z: -0.22 * fall, ry: 0.12 * fall },
        Spine: { rx: 0.18 * fall },
        Chest: { rx: 0.12 * fall },
        Neck: { rx: 0.22 * fall },
        Head: { rx: 0.24 * fall, ry: 0.3 * fall },
        CapeUpper: { rx: 0.3 * fall },
        CapeMid: { rx: 0.22 * fall },
        CapeLower: { rx: 0.18 * fall },
      };
      arm(pose, 'L', -0.2 * fall, 0, 0.9 * fall, -0.3 * fall);
      arm(pose, 'R', -0.3 * fall, 0, 0.7 * fall, -0.35 * fall);
      leg(pose, 'L', -0.55 * fall, 0.95 * fall, 0.3 * fall);
      leg(pose, 'R', -0.2 * fall, 0.5 * fall, 0.25 * settle);
      return pose;
    },
  },
  {
    name: 'Gather', duration: 0.9, keys: 10,
    pose(p) {
      const crouch = smooth(p, 0, 0.2) * (1 - smooth(p, 0.82, 1));
      const reach = Math.sin(Math.PI * 2 * p * 2) * crouch;
      const pose = {
        Hips: { rx: 0.25 * crouch, y: 0.96 - 0.3 * crouch, z: 0.04 * crouch },
        Spine: { rx: 0.32 * crouch },
        Chest: { rx: 0.22 * crouch },
        Head: { rx: 0.2 * crouch },
        CapeUpper: { rx: -0.15 * crouch },
        CapeMid: { rx: -0.1 * crouch },
        CapeLower: { rx: -0.08 * crouch },
      };
      arm(pose, 'R', -0.78 * crouch - 0.08 * reach, 0, -0.08 * crouch, -0.4 * crouch - 0.12 * reach);
      arm(pose, 'L', -0.95 * crouch, 0, 0.1 * crouch, -0.5 * crouch);
      leg(pose, 'L', -1.0 * crouch, 1.35 * crouch, -0.22 * crouch);
      leg(pose, 'R', -0.9 * crouch, 1.25 * crouch, -0.2 * crouch);
      return pose;
    },
  },
  {
    name: 'Craft', duration: 0.8, keys: 13,
    pose(p) {
      const w = Math.PI * 2 * p;
      const s = Math.sin(w);
      const pose = {
        Hips: { rx: 0.05, y: 0.955 },
        Spine: { rx: 0.18 },
        Chest: { rx: 0.15 },
        Head: { rx: 0.16 },
        CapeUpper: { rx: 0.1 },
        CapeMid: { rx: 0.06 },
        CapeLower: { rx: 0.04 },
      };
      arm(pose, 'R', -1.15 + 0.35 * s, 0, -0.05, -0.9 + 0.35 * s);
      pose.HandR = { rx: 0.3 * s };
      arm(pose, 'L', -0.85, 0, 0.05, -0.7);
      leg(pose, 'L', -0.15, 0.25, 0);
      leg(pose, 'R', -0.15, 0.25, 0);
      return pose;
    },
  },
  {
    name: 'Rest', duration: 1.6, keys: 9,
    pose(p) {
      const w = Math.PI * 2 * p;
      const b = Math.sin(w);
      const pose = {
        Hips: { rx: 0.12, y: 0.55 + 0.007 * b },
        Spine: { rx: 0.16 + 0.015 * b },
        Chest: { rx: 0.12 + 0.022 * b },
        Neck: { rx: 0.08 },
        Head: { rx: 0.15 + 0.02 * b },
        CapeUpper: { rx: 0.2 },
        CapeMid: { rx: 0.15 },
        CapeLower: { rx: 0.12 },
      };
      arm(pose, 'L', -0.55, 0, 0.15, -0.85);
      arm(pose, 'R', -0.55, 0, 0.15, -0.85);
      leg(pose, 'L', -1.45, 1.55, 0.25);
      leg(pose, 'R', -1.45, 1.55, 0.25);
      return pose;
    },
  },
];

export function buildTravelerGlb() {
  const b = new GlbBuilder({
    extras: { assetId: 'traveler-rigged', version: '1.0.0', phase: '05-B' },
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

  // ---------- geometry parts ----------
  const parts = [];
  const addPart = (material, prim, bones, soupOptions) => {
    const soup = prim.normals ? prim : toSoup(prim, soupOptions?.color ?? null, soupOptions?.shade ?? null);
    if (prim.normals && !prim.positions.length) return;
    parts.push({ material, positions: soup.positions, normals: soup.normals, bones });
  };
  const addSoup = (material, soup, bones) => {
    parts.push({ material, positions: soup.positions, normals: soup.normals, bones });
  };

  // Torso core (tunic), waist, chest wrap, trim, coat skirt, belt
  addPart('Tunic', latheY([
    { y: 0.96, r: 0.205, rz: 0.15 },
    { y: 1.02, r: 0.225, rz: 0.16 },
    { y: 1.14, r: 0.205, rz: 0.148 },
    { y: 1.3, r: 0.246, rz: 0.172 },
    { y: 1.42, r: 0.236, rz: 0.162 },
    { y: 1.475, r: 0.165, rz: 0.12 },
    { y: 1.5, r: 0.062, rz: 0.058 },
  ], 16), ['Hips', 'Spine', 'Chest']);
  addPart('Leather', latheY([
    { y: 0.995, r: 0.229, rz: 0.165 }, { y: 1.005, r: 0.238, rz: 0.171 },
    { y: 1.06, r: 0.234, rz: 0.168 }, { y: 1.07, r: 0.226, rz: 0.162 },
  ], 16), ['Hips', 'Spine']);
  addPart('Linen', latheY([
    { y: 1.295, r: 0.25, rz: 0.176 }, { y: 1.32, r: 0.252, rz: 0.178 },
    { y: 1.40, r: 0.243, rz: 0.17 }, { y: 1.425, r: 0.238, rz: 0.165 },
  ], 16), ['Spine', 'Chest']);
  addPart('Bronze', latheY([
    { y: 1.43, r: 0.24, rz: 0.166 }, { y: 1.445, r: 0.243, rz: 0.168 }, { y: 1.46, r: 0.24, rz: 0.166 },
  ], 16), ['Chest']);
  addPart('TunicDark', latheY([
    { y: 1.03, r: 0.23, rz: 0.165 },
    { y: 0.92, r: 0.278, rz: 0.205 },
    { y: 0.8, r: 0.32, rz: 0.24 },
    { y: 0.68, r: 0.345, rz: 0.26 },
  ], 16), ['Hips', 'Spine', 'ThighL', 'ThighR']);
  const buckle = boxSoup([0, 1.035, 0.174], [0.072, 0.062, 0.024]);
  addSoup('Bronze', buckle, ['Hips']);
  const pouch = boxSoup([-0.21, 1.0, 0.045], [0.085, 0.11, 0.075]);
  addSoup('LeatherDark', pouch, ['Hips']);

  // Shoulder mantle / scarf collar + tail
  addPart('Scarf', latheY([
    { y: 1.46, r: 0.17, rz: 0.138 }, { y: 1.505, r: 0.142, rz: 0.122 },
    { y: 1.535, r: 0.1, rz: 0.094 }, { y: 1.55, r: 0.068, rz: 0.064 },
  ], 14), ['Chest', 'Neck']);
  addPart('Scarf', ribbon([
    { y: 1.5, z: -0.135, width: 0.1 },
    { y: 1.34, z: -0.185, width: 0.12 },
    { y: 1.12, z: -0.21, width: 0.11 },
    { y: 0.92, z: -0.225, width: 0.085 },
  ], 2), ['Chest', 'CapeUpper', 'CapeMid']);

  // Main cape
  addPart('TunicDark', ribbon([
    { y: 1.45, z: -0.145, width: 0.42, bow: 0.03 },
    { y: 1.27, z: -0.19, width: 0.46, bow: 0.035 },
    { y: 1.05, z: -0.225, width: 0.48, bow: 0.035 },
    { y: 0.83, z: -0.245, width: 0.5, bow: 0.03 },
    { y: 0.62, z: -0.25, width: 0.46, bow: 0.025 },
  ], 4), ['Chest', 'CapeUpper', 'CapeMid', 'CapeLower']);

  // Neck / head / hair / eyes
  addPart('Skin', tube([[0, 1.45, 0], [0, 1.5, 0.002], [0, 1.6, 0.006]], [0.06, 0.056, 0.054], 10, false), ['Chest', 'Neck', 'Head']);
  addPart('Skin', ellipsoid([0, 1.645, 0.012], [0.112, 0.135, 0.12], 14, 10), ['Neck', 'Head']);
  addPart('TunicDark', ellipsoid([0, 1.672, -0.012], [0.118, 0.122, 0.124], 12, 7, 0, Math.PI * 0.6), ['Head']);
  const eyeL = boxSoup([0.043, 1.655, 0.122], [0.026, 0.013, 0.012]);
  const eyeR = boxSoup([-0.043, 1.655, 0.122], [0.026, 0.013, 0.012]);
  addSoup('TunicDark', eyeL, ['Head']);
  addSoup('TunicDark', eyeR, ['Head']);

  // Straw hat (斗笠) + band
  addPart('Straw', latheY([
    { y: 1.955, r: 0 },
    { y: 1.85, r: 0.15 },
    { y: 1.775, r: 0.3 },
    { y: 1.74, r: 0.37 },
    { y: 1.728, r: 0.365 },
    { y: 1.78, r: 0.27 },
    { y: 1.845, r: 0.145 },
    { y: 1.855, r: 0 },
  ], 18), ['Head']);
  addPart('Scarf', latheY([
    { y: 1.802, r: 0.208, rz: 0.21 }, { y: 1.836, r: 0.182, rz: 0.184 },
  ], 16), ['Head']);

  // Arms + shoulder pads + hands
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    addPart('Tunic', tube([
      [0.19 * s, 1.45, 0], [0.225 * s, 1.3, 0.008], [0.255 * s, 1.165, 0.018],
    ], [[0.08, 0.076], [0.07, 0.068], [0.06, 0.06]], 10, false), ['Chest', `Shoulder${side}`, `UpperArm${side}`, `ForeArm${side}`]);
    addPart('Leather', tube([
      [0.25 * s, 1.19, 0.016], [0.28 * s, 1.045, 0.032], [0.305 * s, 0.915, 0.046],
    ], [[0.066, 0.064], [0.06, 0.058], [0.05, 0.05]], 10, false), [`UpperArm${side}`, `ForeArm${side}`, `Hand${side}`]);
    addPart('Leather', ellipsoid([0.2 * s, 1.46, 0], [0.105, 0.075, 0.098], 10, 6), ['Chest', `Shoulder${side}`, `UpperArm${side}`]);
    // Bronze cuff ring near the wrist.
    addPart('Bronze', tube([
      [0.303 * s, 0.95, 0.045], [0.303 * s, 0.93, 0.045],
    ], [0.053, 0.053], 10, false), [`ForeArm${side}`, `Hand${side}`]);
    addPart('Skin', ellipsoid([0.322 * s, 0.868, 0.054], [0.048, 0.07, 0.046], 8, 6), [`Hand${side}`]);
  }

  // Legs, boots, knees
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    addPart('TunicDark', tube([
      [0.105 * s, 0.96, 0], [0.11 * s, 0.74, 0.01], [0.11 * s, 0.51, 0.015],
    ], [[0.094, 0.092], [0.084, 0.082], [0.065, 0.063]], 10, false), ['Hips', `Thigh${side}`, `Shin${side}`]);
    addPart('LeatherDark', tube([
      [0.11 * s, 0.51, 0.015], [0.11 * s, 0.3, 0.006], [0.11 * s, 0.09, 0],
    ], [[0.069, 0.067], [0.065, 0.063], [0.059, 0.057]], 10, false), [`Thigh${side}`, `Shin${side}`, `Foot${side}`]);
    addPart('Leather', ellipsoid([0.11 * s, 0.052, 0.055], [0.063, 0.055, 0.137], 10, 6), [`Shin${side}`, `Foot${side}`]);
    addPart('Leather', ellipsoid([0.11 * s, 0.505, 0.058], [0.052, 0.062, 0.044], 8, 5), [`Shin${side}`]);
    addPart('Bronze', tube([
      [0.11 * s, 0.315, 0.007], [0.11 * s, 0.295, 0.006],
    ], [0.069, 0.069], 10, false), [`Shin${side}`]);
  }

  // Sword in right hand (rigid to HandR)
  {
    const cx = -0.332, cz = 0.076;
    addSoup('LeatherDark', boxSoup([cx, 0.80, cz], [0.034, 0.17, 0.036]), ['HandR']);
    addSoup('Bronze', boxSoup([cx, 0.712, cz], [0.13, 0.026, 0.05]), ['HandR']);
    const blade = latheY([
      { y: 0.7, r: 0.028, rz: 0.01 },
      { y: 0.55, r: 0.026, rz: 0.009 },
      { y: 0.15, r: 0.022, rz: 0.007 },
      { y: -0.02, r: 0.003, rz: 0.0015 },
    ], 4);
    translatePrim(blade, cx, 0, cz);
    addPart('Metal', blade, ['HandR']);
    // Pommel
    addSoup('Bronze', boxSoup([cx, 0.885, cz], [0.044, 0.034, 0.044]), ['HandR']);
  }

  // Lantern in left hand (rigid to HandL)
  {
    const cx = 0.35, cz = 0.095;
    addSoup('Bronze', boxSoup([cx, 0.838, cz], [0.092, 0.022, 0.092]), ['HandL']);
    addSoup('Bronze', boxSoup([cx, 0.655, cz], [0.088, 0.02, 0.088]), ['HandL']);
    for (const dx of [-0.036, 0.036]) {
      for (const dz of [-0.036, 0.036]) {
        addSoup('Bronze', boxSoup([cx + dx, 0.747, cz + dz], [0.012, 0.165, 0.012]), ['HandL']);
      }
    }
    addPart('Glow', tube([[cx, 0.664, cz], [cx, 0.83, cz]], [0.034, 0.034], 10, true), ['HandL']);
    addPart('Metal', torusY([cx, 0.868, cz], 0.028, 0.007, 10, 5), ['HandL']);
  }

  // Merge parts by material into primitives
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
  const meshIdx = b.addMesh('TravelerMesh', primitives);
  const skinIdx = b.addSkin({ name: 'TravelerArmature', joints, inverseBindMatrices, skeleton: boneNode.Root });
  const meshNode = b.addNode({ name: 'TravelerMesh', mesh: meshIdx, skin: skinIdx });
  const armatureNode = b.addNode({ name: 'Traveler', children: [boneNode.Root, meshNode] });
  b.setSceneNodes([armatureNode]);

  // ---------- animations ----------
  const animatedBones = BONE_NAMES.filter((n) => n !== 'Root');
  for (const clip of CLIPS) {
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
          posValues.push(p.x ?? 0, p.y ?? 0.96, p.z ?? 0);
        }
        channels.push({ node: boneNode.Hips, path: 'translation', times, values: posValues });
      }
    }
    b.addAnimation(clip.name, channels);
  }

  finalizeExtensions(b);
  const glb = b.build();
  const triCount = primitives.reduce((sum, p) => sum + p.positions.length / 3, 0) / 3;
  const vertCount = primitives.reduce((sum, p) => sum + p.positions.length / 3, 0);
  return {
    glb,
    stats: {
      triangles: Math.round(triCount),
      vertices: Math.round(vertCount),
      primitives: primitives.length,
      materials: MATERIALS.length,
      bones: BONE_NAMES.length,
      clips: CLIPS.map((c) => c.name),
      bytes: glb.length,
    },
  };
}