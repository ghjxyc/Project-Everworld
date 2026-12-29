import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/math';
import { createContactShadowTexture, createGlowTexture } from './textures';
import { bakeStaticGroup } from './renderBatch';

export interface CharacterMotionState {
  speed: number;
  verticalVelocity: number;
  grounded: boolean;
  sprinting: boolean;
  moving: boolean;
}

export interface CharacterActionState {
  kind: 'attack' | 'heavy' | 'dodge' | 'hurt' | 'dead' | 'gather' | 'craft' | 'rest';
  /** Normalized 0..1 progress across the whole action. */
  progress: number;
  comboIndex: number;
}

export interface CharacterViewState {
  weaponDrawn: boolean;
  /** 0..1 lantern oil boost; driven by the active lamp-oil buff. */
  lanternBoost?: number;
}

/**
 * Phase 05-B: optional external skin (rigged GLB) mounted over the procedural
 * traveler. The procedural CharacterSystem stays authoritative for movement,
 * combat timing, lantern light and fallback; the skin only renders the model
 * and consumes the same state/action/view inputs each frame.
 */
export interface CharacterSkin {
  readonly root: THREE.Object3D;
  update(
    time: number,
    dt: number,
    state: CharacterMotionState,
    action?: CharacterActionState | null,
    view?: CharacterViewState,
  ): void;
  dispose(): void;
}

export interface CharacterSystem {
  group: THREE.Group;
  update(
    time: number,
    dt: number,
    state: CharacterMotionState,
    action?: CharacterActionState | null,
    view?: CharacterViewState,
  ): void;
  getPosition(): THREE.Vector3;
  /**
   * Phase 05-B: attach a rigged GLB skin (pass null to restore procedural).
   * Phase 06-A: pass `{ dispose: false }` when the caller keeps ownership of
   * the handle (so a later re-attach reuses live AnimationActions instead of a
   * disposed mixer). Defaults to true for direct callers.
   */
  attachSkin(skin: CharacterSkin | null, options?: { dispose?: boolean }): void;
  getSkinMode(): 'procedural' | 'external';
}

const PALETTE = {
  tunic: '#294a5a',
  tunicDark: '#1b3340',
  trousers: '#242832',
  leather: '#5a3d2a',
  leatherDark: '#36251c',
  linen: '#d2c09a',
  bronze: '#ad8d58',
  gold: '#d0ad64',
  steel: '#c8d2d8',
  straw: '#cfa961',
  strawDark: '#8b6a3a',
  scarf: '#a34d38',
  skin: '#cc9c79',
  hair: '#231f1e',
};

function fabric(color: string, roughness = 0.86, sheen = 0): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0,
    sheen: sheen,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color('#d9c7a3'),
  });
}

function metal(color: string, roughness = 0.34, metalness = 0.86): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat: 0.32,
    clearcoatRoughness: 0.35,
    envMapIntensity: 1.15,
  });
}

function createBladeGeometry(): THREE.BufferGeometry {
  const w = 0.046;
  const wt = 0.038;
  const d = 0.013;
  const dt = 0.01;
  const sections: { y: number; w: number; d: number }[] = [
    { y: -0.16, w, d },
    { y: -0.62, w: w * 0.94, d: d * 0.92 },
    { y: -0.92, w: wt * 0.7, d: dt * 0.72 },
    { y: -1.05, w: 0, d: 0 },
  ];
  const positions: number[] = [];
  const push = (x: number, y: number, z: number): void => {
    positions.push(x, y, z);
  };
  for (let i = 0; i < sections.length - 1; i += 1) {
    const a = sections[i]!;
    const b = sections[i + 1]!;
    // Right face, left face, front edge, back edge (diamond cross-section).
    push(a.w, a.y, 0); push(a.w, a.y, -a.d * 0.5); push(b.w, b.y, 0);
    push(b.w, b.y, 0); push(a.w, a.y, -a.d * 0.5); push(b.w, b.y, -b.d * 0.5);
    if (a.d > 0 && b.d > 0) {
      push(-a.w, a.y, 0); push(-a.w, a.y, a.d * 0.5); push(-b.w, b.y, 0);
      push(-b.w, b.y, 0); push(-a.w, a.y, a.d * 0.5); push(-b.w, b.y, b.d * 0.5);
      push(a.w, a.y, -a.d * 0.5); push(-a.w, a.y, 0); push(b.w, b.y, -b.d * 0.5);
      push(-a.w, a.y, 0); push(-b.w, b.y, 0); push(b.w, b.y, -b.d * 0.5);
      push(a.w, a.y, -a.d * 0.5); push(-a.w, a.y, 0); push(b.w, b.y, -b.d * 0.5);
      push(-a.w, a.y, 0); push(-b.w, b.y, 0); push(b.w, b.y, -b.d * 0.5);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createCharacter(): CharacterSystem {
  const group = new THREE.Group();
  group.name = 'traveler';

  // rollPivot allows dodge rolls and knockdowns to rotate around the torso
  // instead of the feet.
  const rollPivot = new THREE.Group();
  rollPivot.position.y = 0.95;
  group.add(rollPivot);

  const rig = new THREE.Group();
  rig.position.y = -0.95;
  rollPivot.add(rig);

  const shadowTexture = createContactShadowTexture();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 1.6),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      color: 0x000000,
      blending: THREE.NormalBlending,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.035;
  shadow.renderOrder = 1;
  group.add(shadow);

  const tunicMat = fabric(PALETTE.tunic, 0.84, 0.25);
  const tunicDarkMat = fabric(PALETTE.tunicDark, 0.9, 0.15);
  const trousersMat = fabric(PALETTE.trousers, 0.9);
  const leatherMat = fabric(PALETTE.leather, 0.74);
  const leatherDarkMat = fabric(PALETTE.leatherDark, 0.8);
  const linenMat = fabric(PALETTE.linen, 0.9);
  const bronzeMat = metal(PALETTE.bronze, 0.4, 0.82);
  const goldMat = metal(PALETTE.gold, 0.26, 0.9);
  const steelMat = metal(PALETTE.steel, 0.22, 0.94);
  steelMat.emissive = new THREE.Color('#9fd8ee');
  steelMat.emissiveIntensity = 0.12;
  const strawMat = fabric(PALETTE.straw, 0.84, 0.3);
  strawMat.side = THREE.DoubleSide;
  const strawDarkMat = fabric(PALETTE.strawDark, 0.88);
  const scarfMat = fabric(PALETTE.scarf, 0.82, 0.35);
  const skinMat = fabric(PALETTE.skin, 0.68);
  const hairMat = fabric(PALETTE.hair, 0.88);

  // Torso: capsule silhouette with layered chest wrap and flared coat skirt.
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.235, 0.3, 8, 18), tunicMat);
  torso.position.set(0, 1.28, 0.005);
  torso.scale.set(1.06, 1, 0.74);
  torso.castShadow = true;
  rig.add(torso);

  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.215, 0.2, 18, 1), tunicDarkMat);
  waist.position.set(0, 1.04, 0);
  waist.scale.set(1, 1, 0.76);
  waist.castShadow = true;
  rig.add(waist);

  const chestWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.235, 0.27, 18, 1, true), linenMat);
  chestWrap.position.set(0, 1.36, -0.058);
  chestWrap.scale.set(0.96, 1, 0.72);
  (chestWrap.material as THREE.MeshPhysicalMaterial).side = THREE.DoubleSide;
  chestWrap.castShadow = true;
  rig.add(chestWrap);

  const chestTrim = new THREE.Mesh(new THREE.TorusGeometry(0.208, 0.016, 6, 26), goldMat);
  chestTrim.rotation.x = Math.PI / 2;
  chestTrim.position.set(0, 1.49, -0.015);
  chestTrim.scale.set(0.96, 0.74, 1);
  rig.add(chestTrim);

  const skirtProfile = [
    new THREE.Vector2(0.225, 1.06),
    new THREE.Vector2(0.3, 0.94),
    new THREE.Vector2(0.355, 0.78),
    new THREE.Vector2(0.405, 0.62),
  ];
  const tunicSkirt = new THREE.Mesh(new THREE.LatheGeometry(skirtProfile, 22), tunicDarkMat);
  tunicSkirt.material.side = THREE.DoubleSide;
  tunicSkirt.position.set(0, 0, 0);
  tunicSkirt.scale.set(1, 1, 0.82);
  tunicSkirt.castShadow = true;
  rig.add(tunicSkirt);

  const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.47, 0.03), tunicMat);
  frontPanel.position.set(0, 0.82, -0.232);
  frontPanel.rotation.x = -0.09;
  frontPanel.castShadow = true;
  rig.add(frontPanel);

  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.46, 0.03), tunicMat);
  backPanel.position.set(0, 0.83, 0.205);
  backPanel.rotation.x = 0.1;
  backPanel.castShadow = true;
  rig.add(backPanel);

  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.045, 8, 26), scarfMat);
  sash.rotation.x = Math.PI / 2;
  sash.position.set(0, 1.01, 0);
  sash.scale.set(1, 0.8, 1);
  sash.castShadow = true;
  rig.add(sash);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.238, 0.238, 0.085, 20, 1, true), leatherMat);
  belt.material.side = THREE.DoubleSide;
  belt.position.set(0, 1.065, 0);
  belt.scale.set(1, 1, 0.8);
  rig.add(belt);

  const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 16), goldMat);
  buckle.rotation.x = Math.PI / 2;
  buckle.position.set(0, 1.06, -0.205);
  buckle.castShadow = true;
  rig.add(buckle);

  const buckleGem = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#7fe1d2', emissive: '#4cc9b5', emissiveIntensity: 1.4, roughness: 0.2 }),
  );
  buckleGem.position.set(0, 1.06, -0.225);
  rig.add(buckleGem);

  // Scarf collar and tails.
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.198, 0.068, 10, 24), scarfMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.53, 0);
  collar.scale.set(1.04, 1, 0.98);
  collar.castShadow = true;
  rig.add(collar);

  const scarfTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.34, 4, 10), scarfMat);
  scarfTail.position.set(0.14, 1.25, -0.225);
  scarfTail.rotation.z = -0.12;
  scarfTail.rotation.x = -0.06;
  scarfTail.castShadow = true;
  rig.add(scarfTail);

  const scarfTailBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.42, 4, 10), scarfMat);
  scarfTailBack.position.set(0.09, 1.33, 0.2);
  scarfTailBack.rotation.x = 0.16;
  scarfTailBack.rotation.z = -0.16;
  scarfTailBack.castShadow = true;
  rig.add(scarfTailBack);

  const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.017, 8, 18), goldMat);
  clasp.position.set(-0.08, 1.5, -0.215);
  clasp.rotation.x = Math.PI / 2;
  rig.add(clasp);

  // Head and layered straw hat.
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.68, 0);
  rig.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.158, 24, 18), skinMat);
  head.scale.set(0.92, 1.05, 0.95);
  head.castShadow = true;
  headGroup.add(head);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 8), skinMat);
  nose.position.set(0, 0.005, -0.155);
  nose.rotation.x = -Math.PI / 2;
  headGroup.add(nose);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.166, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.set(0, 0.038, 0.028);
  hair.scale.set(0.95, 1.02, 0.98);
  hair.castShadow = true;
  headGroup.add(hair);

  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), hairMat);
  bun.position.set(0, 0.065, 0.145);
  bun.castShadow = true;
  headGroup.add(bun);

  const faceWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.168, 0.115, 20, 1, true), scarfMat);
  faceWrap.material.side = THREE.DoubleSide;
  faceWrap.position.set(0, -0.072, -0.004);
  headGroup.add(faceWrap);

  const eyeMat = new THREE.MeshStandardMaterial({ color: '#1f1a19', roughness: 0.3 });
  for (const x of [-0.06, 0.06]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), eyeMat);
    eye.position.set(x, 0.022, -0.143);
    eye.scale.set(1, 0.72, 0.5);
    headGroup.add(eye);
  }

  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.148, 0);
  hatGroup.rotation.x = 0.06;
  headGroup.add(hatGroup);

  const hatProfile: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i += 1) {
    const t = i / 8;
    const radius = lerp(0.56, 0.012, Math.pow(t, 0.82));
    const height = Math.pow(t, 1.18) * 0.27;
    hatProfile.push(new THREE.Vector2(radius, height));
  }
  const hatCone = new THREE.Mesh(new THREE.LatheGeometry(hatProfile, 36), strawMat);
  hatCone.position.y = -0.035;
  hatCone.castShadow = true;
  hatGroup.add(hatCone);

  const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.552, 0.024, 8, 40), strawDarkMat);
  hatRim.rotation.x = Math.PI / 2;
  hatRim.position.y = -0.035;
  hatRim.castShadow = true;
  hatGroup.add(hatRim);

  const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.012, 6, 32), strawDarkMat);
  hatBand.rotation.x = Math.PI / 2;
  hatBand.position.y = 0.078;
  hatGroup.add(hatBand);

  const hatPeak = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.038, 0.11, 10), goldMat);
  hatPeak.position.y = 0.245;
  hatGroup.add(hatPeak);

  // Cloak: higher-resolution procedural grid reacting to motion and action.
  const cloakCols = 12;
  const cloakRows = 14;
  const cloakPositions = new Float32Array((cloakCols + 1) * (cloakRows + 1) * 3);
  const cloakColors = new Float32Array((cloakCols + 1) * (cloakRows + 1) * 3);
  const cloakIndices: number[] = [];
  const cloakTopColor = new THREE.Color('#18343e');
  const cloakMidColor = new THREE.Color('#28515c');
  const cloakBottomColor = new THREE.Color('#4a6b6d');
  const tempColor = new THREE.Color();

  for (let row = 0; row <= cloakRows; row += 1) {
    const v = row / cloakRows;
    tempColor.copy(cloakTopColor).lerp(cloakMidColor, clamp(v * 2, 0, 1));
    if (v > 0.5) tempColor.lerp(cloakBottomColor, (v - 0.5) * 2);
    for (let col = 0; col <= cloakCols; col += 1) {
      const index = row * (cloakCols + 1) + col;
      cloakColors[index * 3] = tempColor.r;
      cloakColors[index * 3 + 1] = tempColor.g;
      cloakColors[index * 3 + 2] = tempColor.b;
    }
  }
  for (let row = 0; row < cloakRows; row += 1) {
    for (let col = 0; col < cloakCols; col += 1) {
      const a = row * (cloakCols + 1) + col;
      const b = a + 1;
      const c = a + (cloakCols + 1);
      const d = c + 1;
      cloakIndices.push(a, c, b, b, c, d);
    }
  }
  const cloakGeometry = new THREE.BufferGeometry();
  cloakGeometry.setAttribute('position', new THREE.BufferAttribute(cloakPositions, 3));
  cloakGeometry.setAttribute('color', new THREE.BufferAttribute(cloakColors, 3));
  cloakGeometry.setIndex(cloakIndices);
  const cloakMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const cloak = new THREE.Mesh(cloakGeometry, cloakMaterial);
  cloak.castShadow = true;
  cloak.frustumCulled = false;
  rig.add(cloak);

  const updateCloak = (time: number, speedNorm: number, airborne: number, action: CharacterActionState | null, dt: number): void => {
    const rowHeight = 1.16;
    const buffer = cloakGeometry.getAttribute('position') as THREE.BufferAttribute;
    const roll = action?.kind === 'dodge' ? Math.sin(action.progress * Math.PI) : 0;
    for (let row = 0; row <= cloakRows; row += 1) {
      const v = row / cloakRows;
      const width = lerp(0.39, 1.04, Math.pow(v, 0.82));
      for (let col = 0; col <= cloakCols; col += 1) {
        const u = col / cloakCols - 0.5;
        const index = row * (cloakCols + 1) + col;
        const edgeLift = Math.pow(Math.abs(u) * 2, 2) * 0.045 * v;
        const wave =
          Math.sin(time * (4.2 + speedNorm * 3.2) - v * 5.2 + u * 1.7) *
          (0.016 + speedNorm * 0.065 + airborne * 0.055) *
          Math.pow(v, 1.25);
        const x = u * width * (1 + speedNorm * 0.06 * v) + Math.sin(time * 2.3 - v * 3.1) * 0.012 * v;
        const y = 1.51 - v * rowHeight - speedNorm * 0.024 * v - airborne * 0.045 * v + roll * 0.04 * v;
        const z =
          0.165 +
          Math.pow(v, 0.78) * 0.165 +
          speedNorm * 0.14 * v * v +
          airborne * 0.22 * v +
          edgeLift +
          wave;
        buffer.setXYZ(index, x, y, z);
      }
    }
    buffer.needsUpdate = true;
    cloakGeometry.computeVertexNormals();
    void dt;
  };
  updateCloak(0, 0, 0, null, 0.016);

  // Layered bronze pauldron (left shoulder) with gold trim.
  const pauldron = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    bronzeMat,
  );
  pauldron.position.set(-0.31, 1.5, 0);
  pauldron.scale.set(1.12, 0.7, 1.08);
  pauldron.castShadow = true;
  rig.add(pauldron);

  const pauldronPlate = new THREE.Mesh(
    new THREE.SphereGeometry(0.165, 16, 10, 0, Math.PI * 2, Math.PI * 0.38, Math.PI * 0.24),
    goldMat,
  );
  pauldronPlate.position.set(-0.34, 1.45, 0);
  pauldronPlate.scale.set(1.08, 0.72, 1.04);
  pauldronPlate.castShadow = true;
  rig.add(pauldronPlate);

  const pauldronRim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 24), goldMat);
  pauldronRim.rotation.x = Math.PI / 2;
  pauldronRim.position.set(-0.31, 1.47, 0);
  pauldronRim.scale.set(1, 0.96, 1);
  rig.add(pauldronRim);

  interface ArmRig {
    shoulder: THREE.Group;
    elbow: THREE.Group;
  }
  const buildArm = (side: -1 | 1): ArmRig => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.3, 1.46, 0);
    rig.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.2, 4, 12), tunicMat);
    upper.position.y = -0.16;
    upper.castShadow = true;
    shoulder.add(upper);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.076, 0.13, 12), tunicDarkMat);
    sleeve.position.y = -0.065;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const elbow = new THREE.Group();
    elbow.position.y = -0.33;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.17, 4, 10), linenMat);
    forearm.position.y = -0.145;
    forearm.castShadow = true;
    elbow.add(forearm);

    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.17, 12), leatherMat);
    bracer.position.y = -0.19;
    bracer.castShadow = true;
    elbow.add(bracer);

    const bracerBand = new THREE.Mesh(new THREE.TorusGeometry(0.067, 0.01, 6, 16), goldMat);
    bracerBand.rotation.x = Math.PI / 2;
    bracerBand.position.y = -0.24;
    elbow.add(bracerBand);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 10), leatherDarkMat);
    hand.position.y = -0.315;
    hand.scale.set(0.9, 1.05, 0.95);
    hand.castShadow = true;
    elbow.add(hand);

    return { shoulder, elbow };
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  interface LegRig {
    hip: THREE.Group;
    knee: THREE.Group;
  }
  const buildLeg = (side: -1 | 1): LegRig => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.135, 0.95, 0);
    rig.add(hip);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.26, 4, 12), trousersMat);
    upper.position.y = -0.21;
    upper.castShadow = true;
    hip.add(upper);

    const thighGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.094, 0.19, 12, 1, true), leatherMat);
    thighGuard.position.y = -0.19;
    thighGuard.castShadow = true;
    hip.add(thighGuard);

    const knee = new THREE.Group();
    knee.position.y = -0.43;
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), bronzeMat);
    kneeCap.position.set(0, 0, -0.045);
    kneeCap.rotation.x = -Math.PI / 2;
    knee.add(kneeCap);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.24, 4, 12), trousersMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    knee.add(shin);

    const bootWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.2, 12), leatherMat);
    bootWrap.position.y = -0.31;
    bootWrap.castShadow = true;
    knee.add(bootWrap);

    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.17, 4, 10), leatherDarkMat);
    boot.rotation.x = Math.PI / 2;
    boot.scale.set(1.05, 1, 0.88);
    boot.position.set(0, -0.435, -0.055);
    boot.castShadow = true;
    knee.add(boot);

    const bootCap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), leatherMat);
    bootCap.scale.set(1, 0.72, 1.15);
    bootCap.position.set(0, -0.43, -0.19);
    bootCap.castShadow = true;
    knee.add(bootCap);

    return { hip, knee };
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Hip lantern (right) and satchel (left).
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0.32, 0.94, 0.045);
  rig.add(lanternGroup);

  const lanternHanger = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.17, 6), goldMat);
  lanternHanger.position.y = -0.07;
  lanternGroup.add(lanternHanger);

  const lanternFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.075, 0.16, 10, 1, true), bronzeMat);
  lanternFrame.position.y = -0.22;
  lanternFrame.material.side = THREE.DoubleSide;
  lanternGroup.add(lanternFrame);

  const lanternCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 12, 10),
    new THREE.MeshStandardMaterial({
      color: '#ffd69a',
      emissive: '#ffb158',
      emissiveIntensity: 2.6,
      roughness: 0.2,
    }),
  );
  lanternCore.position.y = -0.22;
  lanternGroup.add(lanternCore);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.075, 10), bronzeMat);
  lanternCap.position.y = -0.13;
  lanternGroup.add(lanternCap);

  const glowTexture = createGlowTexture();
  const lanternGlowMaterial = new THREE.SpriteMaterial({
    map: glowTexture,
    color: '#ffb765',
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lanternGlow = new THREE.Sprite(lanternGlowMaterial);
  lanternGlow.position.y = -0.22;
  lanternGlow.scale.setScalar(0.72);
  lanternGroup.add(lanternGlow);

  // Real point light so lamp oil improves exploration visibility (not just a HUD flag).
  const lanternLight = new THREE.PointLight(0xffb765, 0.9, 4.6, 2);
  lanternLight.position.y = -0.22;
  lanternGroup.add(lanternLight);

  const satchel = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.12, 4, 10), leatherMat);
  satchel.position.set(-0.3, 0.9, 0.02);
  satchel.scale.set(0.8, 1, 1.3);
  satchel.rotation.z = -0.08;
  satchel.castShadow = true;
  rig.add(satchel);

  const satchelFlap = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.1, 0.255), leatherDarkMat);
  satchelFlap.position.set(-0.3, 0.99, 0.02);
  satchelFlap.rotation.z = -0.08;
  satchelFlap.castShadow = true;
  rig.add(satchelFlap);

  // Hip scabbard with the sheathed hilt; the drawn blade lives in the hand.
  const scabbard = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.78, 4, 10), leatherDarkMat);
  scabbard.position.set(-0.365, 0.88, 0.045);
  scabbard.rotation.z = -0.24;
  scabbard.rotation.x = 0.08;
  scabbard.castShadow = true;
  rig.add(scabbard);

  const scabbardChape = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 10), goldMat);
  scabbardChape.position.set(-0.452, 0.45, 0.07);
  scabbardChape.rotation.z = -0.24;
  scabbardChape.castShadow = true;
  rig.add(scabbardChape);

  const sheathedHilt = new THREE.Group();
  sheathedHilt.position.set(-0.255, 1.36, 0.03);
  sheathedHilt.rotation.z = -0.24;
  rig.add(sheathedHilt);

  const swordGuard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.055), goldMat);
  swordGuard.castShadow = true;
  sheathedHilt.add(swordGuard);

  const swordGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.03, 0.21, 10), leatherMat);
  swordGrip.position.y = 0.11;
  swordGrip.castShadow = true;
  sheathedHilt.add(swordGrip);

  const swordPommel = new THREE.Mesh(new THREE.SphereGeometry(0.041, 10, 8), goldMat);
  swordPommel.position.y = 0.235;
  swordPommel.castShadow = true;
  sheathedHilt.add(swordPommel);

  // Drawn sword, attached to the right hand. Points along local -Y.
  const handSword = new THREE.Group();
  handSword.position.set(0, -0.32, -0.01);
  handSword.visible = false;
  rightArm.elbow.add(handSword);

  const handGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.029, 0.22, 10), leatherMat);
  handGrip.position.y = -0.01;
  handGrip.castShadow = true;
  handSword.add(handGrip);

  const handPommel = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), goldMat);
  handPommel.position.y = 0.12;
  handSword.add(handPommel);

  const handGuard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.038, 0.06), goldMat);
  handGuard.position.y = -0.125;
  handGuard.castShadow = true;
  handSword.add(handGuard);

  const guardGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.028, 0),
    new THREE.MeshStandardMaterial({ color: '#8be9da', emissive: '#56d6c2', emissiveIntensity: 1.6, roughness: 0.18 }),
  );
  guardGem.position.set(0, -0.125, -0.034);
  handSword.add(guardGem);

  const blade = new THREE.Mesh(createBladeGeometry(), steelMat);
  blade.castShadow = true;
  handSword.add(blade);

  const bladeFuller = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.72, 0.012),
    new THREE.MeshStandardMaterial({ color: '#7fe2d6', emissive: '#5ad8c8', emissiveIntensity: 0.9, roughness: 0.2 }),
  );
  bladeFuller.position.y = -0.54;
  handSword.add(bladeFuller);

  // Blade trail arc, shown briefly during active swings.
  const trailMaterial = new THREE.MeshBasicMaterial({
    color: '#bfeee4',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const bladeTrail = new THREE.Mesh(new THREE.RingGeometry(0.55, 1.45, 24, 1, -1.0, 2.0), trailMaterial);
  bladeTrail.position.set(0, 1.25, -0.18);
  bladeTrail.rotation.x = -Math.PI / 2;
  bladeTrail.visible = false;
  rig.add(bladeTrail);

  // Phase 03-D (D4)：按刚体部件合批。动画只驱动 rollPivot / rig / 各枢轴 Group 的变换，
  // 各部件内部的静态 Mesh 按材质与阴影标志合并，外观不变。
  bakeStaticGroup(rig, { directOnly: true });
  bakeStaticGroup(headGroup, { directOnly: true });
  bakeStaticGroup(hatGroup);
  bakeStaticGroup(leftArm.shoulder, { directOnly: true });
  bakeStaticGroup(rightArm.shoulder, { directOnly: true });
  bakeStaticGroup(leftArm.elbow, { directOnly: true });
  bakeStaticGroup(rightArm.elbow, { directOnly: true });
  bakeStaticGroup(leftLeg.hip, { directOnly: true });
  bakeStaticGroup(rightLeg.hip, { directOnly: true });
  bakeStaticGroup(leftLeg.knee, { directOnly: true });
  bakeStaticGroup(rightLeg.knee, { directOnly: true });
  bakeStaticGroup(sheathedHilt);
  bakeStaticGroup(handSword);
  bakeStaticGroup(lanternGroup, { directOnly: true });

  let phase = 0;
  let moveBlend = 0;
  let sprintBlend = 0;
  let jumpBlend = 0;
  let cloakSpeed = 0;
  let weaponBlend = 0;
  let trailFlash = 0;
  let lanternBoostSmoothed = 0;
  let externalSkin: CharacterSkin | null = null;
  const hiddenRigChildren = new Map<THREE.Object3D, boolean>();
  const hiddenLanternChildren = new Map<THREE.Object3D, boolean>();

  const restoreProceduralVisibility = (): void => {
    for (const [child, visible] of hiddenRigChildren) child.visible = visible;
    hiddenRigChildren.clear();
    for (const [child, visible] of hiddenLanternChildren) child.visible = visible;
    hiddenLanternChildren.clear();
  };

  const detachExternalSkin = (dispose = true): void => {
    if (!externalSkin) return;
    group.remove(externalSkin.root);
    if (dispose) externalSkin.dispose();
    externalSkin = null;
    restoreProceduralVisibility();
  };

  return {
    group,
    getPosition() {
      return group.position;
    },
    attachSkin(skin, options) {
      if (skin === externalSkin) return;
      detachExternalSkin(options?.dispose !== false);
      if (!skin) return;
      externalSkin = skin;
      group.add(skin.root);
      // Hide the procedural body meshes but keep the lantern point light alive.
      for (const child of rig.children) {
        if (child === lanternGroup) {
          for (const lanternChild of lanternGroup.children) {
            if ((lanternChild as THREE.Light).isLight) continue;
            hiddenLanternChildren.set(lanternChild, lanternChild.visible);
            lanternChild.visible = false;
          }
        } else {
          hiddenRigChildren.set(child, child.visible);
          child.visible = false;
        }
      }
    },
    getSkinMode() {
      return externalSkin ? 'external' : 'procedural';
    },
    update(time, dt, state, action = null, view = { weaponDrawn: false }) {
      const speedNorm = clamp(state.speed / 7.4, 0, 1);
      const moving = state.moving && state.speed > 0.2;
      const grounded = state.grounded;

      moveBlend = damp(moveBlend, moving && grounded ? 1 : 0, 9, dt);
      sprintBlend = damp(sprintBlend, state.sprinting && moving ? 1 : 0, 6, dt);
      jumpBlend = damp(jumpBlend, grounded ? 0 : 1, 10, dt);
      cloakSpeed = damp(cloakSpeed, speedNorm, 5, dt);
      weaponBlend = damp(weaponBlend, view.weaponDrawn ? 1 : 0, 14, dt);
      lanternBoostSmoothed = damp(lanternBoostSmoothed, clamp(view.lanternBoost ?? 0, 0, 1), 5, dt);
      handSword.visible = weaponBlend > 0.02;
      sheathedHilt.visible = weaponBlend < 0.55;
      handSword.scale.setScalar(lerp(0.7, 1, weaponBlend));

      const gaitRate = state.sprinting ? 13.6 : 9.4;
      phase += dt * (moving ? gaitRate : 1.5) * (moving ? clamp(state.speed / 4.2, 0.72, 1.25) : 1);
      const amp = (state.sprinting ? 0.86 : 0.62) * moveBlend;
      const swing = Math.sin(phase);

      // Reset pivots every frame before action overrides.
      rollPivot.rotation.set(0, 0, 0);
      rollPivot.position.y = 0.95;
      rig.position.z = 0;
      rig.rotation.y = 0;
      rig.rotation.z = Math.sin(time * 1.1) * 0.008 * (1 - moveBlend);

      const bob = Math.abs(Math.cos(phase)) * (state.sprinting ? 0.065 : 0.042) * moveBlend;
      const breathe = Math.sin(time * 1.7) * 0.008 * (1 - moveBlend);
      rig.position.y = -0.95 + bob + breathe - moveBlend * 0.015;
      rig.position.x = Math.cos(phase) * 0.014 * moveBlend;
      const forwardLean = (0.055 + sprintBlend * 0.1) * moveBlend;
      const airTilt = clamp(-state.verticalVelocity * 0.011, -0.1, 0.13);
      rig.rotation.x = -forwardLean + airTilt * jumpBlend;

      // Base gait.
      const legAir = jumpBlend;
      let hipL = lerp(swing * amp, -0.16, legAir);
      let hipR = lerp(-swing * amp, 0.38, legAir);
      const hipZL = 0.025;
      const hipZR = -0.025;
      let kneeL = lerp(-0.05 - Math.pow(Math.max(0, Math.cos(phase)), 1.4) * (0.82 + sprintBlend * 0.34) * moveBlend, -0.95, legAir);
      let kneeR = lerp(-0.05 - Math.pow(Math.max(0, -Math.cos(phase)), 1.4) * (0.82 + sprintBlend * 0.34) * moveBlend, -0.62, legAir);

      const armAmp = (0.58 + sprintBlend * 0.42) * moveBlend;
      let shoulderLX = lerp(0.04 - swing * armAmp, 0.35, legAir * 0.8);
      let shoulderRX = lerp(0.04 + swing * armAmp, -0.2, legAir * 0.8);
      let shoulderLZ = -0.09 - sprintBlend * 0.07 - legAir * 0.32;
      let shoulderRZ = 0.09 + sprintBlend * 0.07 + legAir * 0.32;
      let shoulderLY = 0;
      let shoulderRY = 0;
      let elbowLX = 0.22 + moveBlend * 0.58 + sprintBlend * 0.32 + Math.max(0, -swing) * 0.16 * moveBlend;
      let elbowRX = 0.22 + moveBlend * 0.58 + sprintBlend * 0.32 + Math.max(0, swing) * 0.16 * moveBlend;

      // Combat-ready right arm blend.
      if (weaponBlend > 0.01 && !action) {
        shoulderRX = lerp(shoulderRX, 0.28, weaponBlend);
        shoulderRZ = lerp(shoulderRZ, 0.22, weaponBlend);
        elbowRX = lerp(elbowRX, 0.68, weaponBlend);
      }

      let headY = Math.sin(time * 0.55) * 0.075 * (1 - moveBlend * 0.7);
      let headX = Math.sin(time * 0.8) * 0.018 - forwardLean * 0.45;

      trailFlash = Math.max(0, trailFlash - dt * 5.5);
      bladeTrail.visible = trailFlash > 0.02;
      trailMaterial.opacity = trailFlash * 0.42;

      if (action) {
        const p = clamp(action.progress, 0, 1);
        if (action.kind === 'dodge') {
          const tuck = Math.sin(p * Math.PI);
          rollPivot.rotation.x = -p * Math.PI * 2;
          rollPivot.position.y = 0.95 - tuck * 0.18;
          rig.position.y = -0.95 + tuck * 0.05;
          rig.rotation.x = -tuck * 0.35;
          hipL = -1.15 * tuck - 0.15;
          hipR = -0.95 * tuck - 0.15;
          kneeL = -1.55 * tuck - 0.1;
          kneeR = -1.45 * tuck - 0.1;
          shoulderLX = 0.95 * tuck;
          shoulderRX = 0.6 * tuck;
          shoulderLZ = -0.25 * tuck;
          shoulderRZ = 0.25 * tuck;
          elbowLX = 1.35 * tuck + 0.25;
          elbowRX = 1.25 * tuck + 0.3;
          headX = 0.35 * tuck;
          rig.rotation.y = 0;
          bladeTrail.visible = false;
        } else if (action.kind === 'hurt') {
          const recoil = Math.sin(p * Math.PI);
          rig.rotation.x = 0.34 * recoil;
          rig.position.z = 0.09 * recoil;
          rig.rotation.z = 0.06 * recoil;
          hipL = 0.12 * recoil;
          hipR = -0.2 * recoil;
          kneeL = -0.4 * recoil;
          kneeR = -0.55 * recoil;
          shoulderLX = 0.6 * recoil;
          shoulderRX = 0.45 * recoil;
          shoulderLZ = -0.45 * recoil;
          shoulderRZ = 0.4 * recoil;
          elbowLX = 0.9 * recoil + 0.2;
          elbowRX = 0.85 * recoil + 0.2;
          headX = -0.25 * recoil;
          bladeTrail.visible = false;
        } else if (action.kind === 'dead') {
          rollPivot.rotation.x = 1.38;
          rollPivot.rotation.z = 0.12;
          rollPivot.position.y = 0.38;
          rig.rotation.x = 0;
          hipL = -0.2;
          hipR = -0.1;
          kneeL = -0.35;
          kneeR = -0.25;
          shoulderLX = 0.2;
          shoulderRX = -0.2;
          shoulderRZ = 0.5;
          elbowRX = 0.25;
          elbowLX = 0.25;
          headX = 0.25;
          bladeTrail.visible = false;
        } else if (action.kind === 'gather') {
          // Crouch and work the hands near the ground: herbs, ore and wood all share this harvest posture.
          const work = Math.sin(clamp(p, 0, 1) * Math.PI);
          const dig = Math.sin(p * Math.PI * 9) * 0.09 * work;
          rig.position.y = -0.95 - 0.16 * work;
          rig.rotation.x = 0.3 * work;
          rollPivot.position.y = 0.95 - 0.06 * work;
          hipL = -0.78 * work;
          hipR = -0.86 * work;
          kneeL = -1.25 * work - 0.04;
          kneeR = -1.18 * work - 0.04;
          shoulderLX = 0.42 + 0.62 * work + dig;
          shoulderRX = 0.46 + 0.72 * work - dig;
          shoulderLZ = -0.14 - 0.12 * work;
          shoulderRZ = 0.14 + 0.12 * work;
          elbowLX = 0.38 + 0.55 * work;
          elbowRX = 0.34 + 0.62 * work;
          headX = 0.3 * work;
          headY *= 0.3;
          bladeTrail.visible = false;
        } else if (action.kind === 'craft') {
          // Hammering / assembling at the workbench.
          const work = Math.sin(clamp(p, 0, 1) * Math.PI);
          const tap = Math.sin(p * Math.PI * 6) * 0.34 * work;
          rig.position.y = -0.95 - 0.025 * work;
          rig.rotation.x = 0.08 * work;
          hipL = -0.12 * work;
          hipR = 0.04 * work;
          kneeL = -0.22 * work;
          kneeR = -0.18 * work;
          shoulderRX = -0.72 + tap;
          shoulderRZ = 0.16;
          shoulderRY = 0.1;
          elbowRX = 0.95 - tap * 0.7;
          shoulderLX = 0.68 + tap * 0.2;
          shoulderLZ = -0.18;
          elbowLX = 0.82;
          headX = 0.22 * work;
          headY *= 0.25;
          bladeTrail.visible = false;
        } else if (action.kind === 'rest') {
          // Sit cross-legged by the waystation ember, breathing slowly.
          const settle = smoothstep(0, 0.22, p);
          const breatheRest = Math.sin(time * 2.1) * 0.012;
          rollPivot.position.y = lerp(0.95, 0.56, settle);
          rig.position.y = -0.95;
          rig.rotation.x = lerp(0, 0.1, settle) + breatheRest;
          hipL = -1.3 * settle;
          hipR = -1.24 * settle;
          kneeL = -1.16 * settle;
          kneeR = -1.08 * settle;
          shoulderLX = 0.5 * settle;
          shoulderRX = 0.44 * settle;
          shoulderLZ = -0.26 * settle;
          shoulderRZ = 0.26 * settle;
          elbowLX = 0.74 * settle + 0.15;
          elbowRX = 0.68 * settle + 0.15;
          headX = 0.1 * settle;
          headY *= 0.2;
          bladeTrail.visible = false;
        } else {
          // Attack / heavy: windup → strike → recovery.
          const isHeavy = action.kind === 'heavy';
          const strikeStart = isHeavy ? 0.46 : 0.27;
          const strikeEnd = isHeavy ? 0.66 : 0.54;
          const wind = smoothstep(0, strikeStart, p);
          const strike = smoothstep(strikeStart, strikeEnd, p);
          const rec = smoothstep(strikeEnd + 0.08, 1, p);
          const arc = strike - rec;
          const style = isHeavy ? 3 : action.comboIndex % 3;
          trailFlash = Math.max(trailFlash, strike > 0.2 && rec < 0.45 ? 1 : 0);
          rig.position.y = -0.95 + bob - (isHeavy ? 0.09 : 0.035) * arc;
          if (style === 0) {
            // Right-to-left horizontal slash.
            rig.rotation.y = lerp(-0.46, 0.52, arc) * (1 - rec * 0.3);
            shoulderRX = lerp(0.65, 1.38, wind) + 0.22 * arc;
            shoulderRZ = lerp(0.95, -0.2, arc);
            shoulderRY = lerp(-0.35, 0.45, arc);
            elbowRX = lerp(0.95, 0.18, arc);
            shoulderLX = 0.35 + 0.5 * arc;
            shoulderLZ = -0.25;
            elbowLX = 0.85;
            rig.rotation.x = -0.1 * arc;
          } else if (style === 1) {
            // Backhand return slash.
            rig.rotation.y = lerp(0.48, -0.5, arc);
            shoulderRX = lerp(0.75, 1.32, wind) + 0.16 * arc;
            shoulderRZ = lerp(0.3, 1.1, arc);
            shoulderRY = lerp(0.35, -0.4, arc);
            elbowRX = lerp(1.05, 0.2, arc);
            shoulderLX = 0.2 + 0.35 * arc;
            shoulderLZ = -0.2;
            elbowLX = 0.7;
          } else if (style === 2) {
            // Overhead starfall finisher.
            const raise = wind * (1 - strike);
            rig.rotation.x = -0.3 * raise + 0.28 * arc;
            rig.position.y -= 0.05 * arc;
            shoulderRX = lerp(-2.35, 1.45, arc);
            shoulderRZ = 0.1;
            shoulderRY = 0.1;
            elbowRX = lerp(0.75, 0.12, arc);
            shoulderLX = lerp(0.5, 1.15, arc);
            shoulderLZ = -0.2;
            elbowLX = 0.8;
          } else {
            // Heavy two-handed slam.
            const raise = wind * (1 - strike);
            rig.rotation.x = -0.42 * raise + 0.36 * arc;
            rig.position.y -= 0.1 * arc;
            shoulderRX = lerp(-2.65, 1.62, arc);
            shoulderRZ = 0.08;
            shoulderRY = 0.16;
            elbowRX = lerp(0.55, 0.1, arc);
            shoulderLX = lerp(-2.35, 1.5, arc);
            shoulderLZ = 0.2;
            shoulderLY = -0.16;
            elbowLX = lerp(0.65, 0.14, arc);
            hipL = -0.28 * arc;
            hipR = 0.2 * arc;
            kneeL = -0.5 * arc - 0.05;
            kneeR = -0.42 * arc - 0.05;
          }
          headY *= 0.2;
          headX += 0.15 * arc;
        }
      }

      leftLeg.hip.rotation.x = hipL;
      rightLeg.hip.rotation.x = hipR;
      leftLeg.hip.rotation.z = hipZL;
      rightLeg.hip.rotation.z = hipZR;
      leftLeg.knee.rotation.x = kneeL;
      rightLeg.knee.rotation.x = kneeR;

      leftArm.shoulder.rotation.set(shoulderLX, shoulderLY, shoulderLZ);
      rightArm.shoulder.rotation.set(shoulderRX, shoulderRY, shoulderRZ);
      leftArm.elbow.rotation.x = elbowLX;
      rightArm.elbow.rotation.x = elbowRX;

      headGroup.rotation.y = headY;
      headGroup.rotation.x = headX;
      hatGroup.rotation.z = Math.sin(phase) * 0.018 * moveBlend;
      lanternGroup.rotation.z = Math.sin(phase + 0.6) * 0.16 * moveBlend + Math.sin(time * 1.4) * 0.025;
      lanternGroup.rotation.x = Math.cos(phase) * 0.08 * moveBlend;
      const lantBoost = lanternBoostSmoothed;
      const flicker = 1 + Math.sin(time * 3.1) * 0.06 + Math.sin(time * 7.7) * 0.025;
      lanternGlowMaterial.opacity = lerp(0.48, 0.96, lantBoost) * flicker;
      lanternGlow.scale.setScalar(lerp(0.72, 1.72, lantBoost) * (1 + Math.sin(time * 4.2) * 0.04));
      lanternCore.scale.setScalar(lerp(1, 1.4, lantBoost) * (1 + Math.sin(time * 4.2) * 0.05));
      (lanternCore.material as THREE.MeshStandardMaterial).emissiveIntensity = lerp(2.6, 6.4, lantBoost) * flicker;
      lanternLight.intensity = lerp(0.9, 13.5, lantBoost) * flicker;
      lanternLight.distance = lerp(4.6, 12.5, lantBoost);

      updateCloak(time, cloakSpeed, Math.max(jumpBlend, sprintBlend * 0.35), action, dt);

      const lying = action?.kind === 'dead' ? 1 : 0;
      shadow.material.opacity = lerp(0.82, 0.35, jumpBlend) * (1 - lying * 0.45);
      shadow.scale.setScalar(1 - jumpBlend * 0.18);

      // Phase 05-B: drive the optional rigged GLB skin with the same gameplay state.
      if (externalSkin) externalSkin.update(time, dt, state, action, view);
    },
  };
}