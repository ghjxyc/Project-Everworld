import * as THREE from 'three';
import { clamp, damp, lerp } from '../core/math';
import { createContactShadowTexture, createGlowTexture } from './textures';

export interface CharacterMotionState {
  speed: number;
  verticalVelocity: number;
  grounded: boolean;
  sprinting: boolean;
  moving: boolean;
}

export interface CharacterSystem {
  group: THREE.Group;
  update(time: number, dt: number, state: CharacterMotionState): void;
  getPosition(): THREE.Vector3;
}

const PALETTE = {
  tunic: '#294a5a',
  tunicDark: '#1d3442',
  trousers: '#272b34',
  leather: '#593d2c',
  leatherDark: '#39271d',
  linen: '#cbb994',
  bronze: '#a88a57',
  gold: '#c5a35c',
  straw: '#c9a35f',
  strawDark: '#886a3e',
  scarf: '#9d4d39',
  skin: '#c79775',
  hair: '#24201f',
};

function fabric(color: string, roughness = 0.86): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
}

function metal(color: string, roughness = 0.36, metalness = 0.72): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

export function createCharacter(): CharacterSystem {
  const group = new THREE.Group();
  group.name = 'traveler';

  const rig = new THREE.Group();
  group.add(rig);

  const shadowTexture = createContactShadowTexture();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 1.55),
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

  const tunicMat = fabric(PALETTE.tunic);
  const tunicDarkMat = fabric(PALETTE.tunicDark);
  const trousersMat = fabric(PALETTE.trousers, 0.9);
  const leatherMat = fabric(PALETTE.leather, 0.78);
  const leatherDarkMat = fabric(PALETTE.leatherDark, 0.82);
  const linenMat = fabric(PALETTE.linen, 0.9);
  const bronzeMat = metal(PALETTE.bronze, 0.4, 0.68);
  const goldMat = metal(PALETTE.gold, 0.28, 0.78);
  const strawMat = fabric(PALETTE.straw, 0.88);
  strawMat.side = THREE.DoubleSide;
  const strawDarkMat = fabric(PALETTE.strawDark, 0.9);
  const scarfMat = fabric(PALETTE.scarf, 0.84);
  const skinMat = fabric(PALETTE.skin, 0.72);
  const hairMat = fabric(PALETTE.hair, 0.9);

  // Torso and layered tunic.
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.54, 14, 2), tunicMat);
  torso.position.set(0, 1.26, 0);
  torso.castShadow = true;
  rig.add(torso);

  const chestWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.24, 0.26, 12, 1, true), linenMat);
  chestWrap.position.set(0, 1.34, -0.065);
  chestWrap.scale.set(1, 1, 0.74);
  chestWrap.material.side = THREE.DoubleSide;
  chestWrap.castShadow = true;
  rig.add(chestWrap);

  const tunicSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.225, 0.36, 0.44, 12, 2, true),
    tunicDarkMat,
  );
  (tunicSkirt.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  tunicSkirt.position.set(0, 0.86, 0);
  tunicSkirt.castShadow = true;
  rig.add(tunicSkirt);

  // Front and rear split panels create silhouette and motion readability.
  const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.46, 0.035), tunicMat);
  frontPanel.position.set(0, 0.83, -0.245);
  frontPanel.rotation.x = -0.1;
  frontPanel.castShadow = true;
  rig.add(frontPanel);

  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.44, 0.035), tunicMat);
  backPanel.position.set(0, 0.85, 0.21);
  backPanel.rotation.x = 0.12;
  backPanel.castShadow = true;
  rig.add(backPanel);

  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.045, 8, 24), scarfMat);
  sash.rotation.x = Math.PI / 2;
  sash.position.set(0, 1.01, 0);
  sash.castShadow = true;
  rig.add(sash);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.248, 0.248, 0.085, 18, 1, true), leatherMat);
  belt.material.side = THREE.DoubleSide;
  belt.position.set(0, 1.065, 0);
  rig.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.105, 0.035), goldMat);
  buckle.position.set(0, 1.06, -0.25);
  buckle.castShadow = true;
  rig.add(buckle);

  // Scarf collar and clasp.
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 8, 22), scarfMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.52, 0);
  collar.scale.set(1.05, 1, 1.0);
  collar.castShadow = true;
  rig.add(collar);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.46, 0.035), scarfMat);
  scarfTail.position.set(0.14, 1.25, -0.23);
  scarfTail.rotation.z = -0.12;
  scarfTail.rotation.x = -0.06;
  scarfTail.castShadow = true;
  rig.add(scarfTail);

  const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 18), goldMat);
  clasp.position.set(-0.08, 1.5, -0.225);
  clasp.rotation.x = Math.PI / 2;
  rig.add(clasp);

  // Head, hair, face wrap, hat.
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0);
  rig.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 14), skinMat);
  head.scale.set(0.93, 1.04, 0.95);
  head.castShadow = true;
  headGroup.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.set(0, 0.045, 0.03);
  hair.scale.set(0.96, 1.02, 0.98);
  hair.castShadow = true;
  headGroup.add(hair);

  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), hairMat);
  bun.position.set(0, 0.07, 0.14);
  bun.castShadow = true;
  headGroup.add(bun);

  const faceWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.17, 0.12, 16, 1, true), scarfMat);
  faceWrap.material.side = THREE.DoubleSide;
  faceWrap.position.set(0, -0.075, -0.005);
  headGroup.add(faceWrap);

  // Subtle eyes: two tiny dark spheres so the traveler reads as facing forward.
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#201b19', roughness: 0.35 });
  for (const x of [-0.062, 0.062]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), eyeMat);
    eye.position.set(x, 0.02, -0.149);
    eye.scale.set(1, 0.72, 0.5);
    headGroup.add(eye);
  }

  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.155, 0);
  hatGroup.rotation.x = 0.065;
  headGroup.add(hatGroup);

  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.27, 28, 2, true), strawMat);
  hatCone.position.y = 0.08;
  hatCone.castShadow = true;
  hatGroup.add(hatCone);

  const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.525, 0.022, 6, 36), strawDarkMat);
  hatRim.rotation.x = Math.PI / 2;
  hatRim.position.y = -0.053;
  hatRim.castShadow = true;
  hatGroup.add(hatRim);

  const hatPeak = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.11, 8), goldMat);
  hatPeak.position.y = 0.24;
  hatGroup.add(hatPeak);

  // Cloak: procedural grid that reacts to movement and airborne state.
  const cloakCols = 8;
  const cloakRows = 10;
  const cloakPositions = new Float32Array((cloakCols + 1) * (cloakRows + 1) * 3);
  const cloakColors = new Float32Array((cloakCols + 1) * (cloakRows + 1) * 3);
  const cloakIndices: number[] = [];
  const cloakTopColor = new THREE.Color('#1a3842');
  const cloakMidColor = new THREE.Color('#28515c');
  const cloakBottomColor = new THREE.Color('#49686a');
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

  const updateCloak = (time: number, speedNorm: number, airborne: number, dt: number): void => {
    const rowHeight = 1.15;
    const buffer = cloakGeometry.getAttribute('position') as THREE.BufferAttribute;
    for (let row = 0; row <= cloakRows; row += 1) {
      const v = row / cloakRows;
      const width = lerp(0.4, 1.02, Math.pow(v, 0.82));
      for (let col = 0; col <= cloakCols; col += 1) {
        const u = col / cloakCols - 0.5;
        const index = row * (cloakCols + 1) + col;
        const edgeLift = Math.pow(Math.abs(u) * 2, 2) * 0.045 * v;
        const wave =
          Math.sin(time * (4.2 + speedNorm * 3.2) - v * 5.2 + u * 1.7) *
          (0.018 + speedNorm * 0.07 + airborne * 0.06) *
          Math.pow(v, 1.25);
        const x = u * width * (1 + speedNorm * 0.06 * v) + Math.sin(time * 2.3 - v * 3.1) * 0.015 * v;
        const y = 1.5 - v * rowHeight - speedNorm * 0.025 * v - airborne * 0.05 * v;
        const z = 0.17 + Math.pow(v, 0.78) * 0.17 + speedNorm * 0.14 * v * v + airborne * 0.23 * v + edgeLift + wave;
        buffer.setXYZ(index, x, y, z);
      }
    }
    buffer.needsUpdate = true;
    cloakGeometry.computeVertexNormals();
    void dt;
  };
  updateCloak(0, 0, 0, 0.016);

  // Asymmetric bronze pauldron (left shoulder) and leather bracer.
  const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), bronzeMat);
  pauldron.position.set(-0.305, 1.49, 0);
  pauldron.scale.set(1.12, 0.72, 1.08);
  pauldron.castShadow = true;
  rig.add(pauldron);

  const pauldronRim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.018, 6, 20), goldMat);
  pauldronRim.rotation.x = Math.PI / 2;
  pauldronRim.position.set(-0.305, 1.47, 0);
  rig.add(pauldronRim);

  // Arms.
  interface ArmRig {
    shoulder: THREE.Group;
    elbow: THREE.Group;
  }
  const buildArm = (side: -1 | 1): ArmRig => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.305, 1.46, 0);
    rig.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.066, 0.32, 10), tunicMat);
    upper.position.y = -0.16;
    upper.castShadow = true;
    shoulder.add(upper);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.074, 0.13, 10), tunicDarkMat);
    sleeve.position.y = -0.06;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const elbow = new THREE.Group();
    elbow.position.y = -0.33;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.055, 0.29, 10), linenMat);
    forearm.position.y = -0.145;
    forearm.castShadow = true;
    elbow.add(forearm);

    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.16, 10), leatherMat);
    bracer.position.y = -0.19;
    bracer.castShadow = true;
    elbow.add(bracer);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), leatherDarkMat);
    hand.position.y = -0.315;
    hand.scale.set(0.9, 1.05, 0.95);
    hand.castShadow = true;
    elbow.add(hand);

    return { shoulder, elbow };
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs and boots.
  interface LegRig {
    hip: THREE.Group;
    knee: THREE.Group;
  }
  const buildLeg = (side: -1 | 1): LegRig => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.135, 0.95, 0);
    rig.add(hip);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.082, 0.42, 10), trousersMat);
    upper.position.y = -0.21;
    upper.castShadow = true;
    hip.add(upper);

    const thighGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.094, 0.2, 10, 1, true), leatherMat);
    thighGuard.position.y = -0.19;
    thighGuard.castShadow = true;
    hip.add(thighGuard);

    const knee = new THREE.Group();
    knee.position.y = -0.43;
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.39, 10), trousersMat);
    shin.position.y = -0.195;
    shin.castShadow = true;
    knee.add(shin);

    const bootWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.074, 0.2, 10), leatherMat);
    bootWrap.position.y = -0.31;
    bootWrap.castShadow = true;
    knee.add(bootWrap);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.145, 0.29), leatherDarkMat);
    boot.position.set(0, -0.435, -0.055);
    boot.castShadow = true;
    knee.add(boot);

    const bootCap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.075, 0.09), leatherMat);
    bootCap.position.set(0, -0.405, -0.19);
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

  const lanternFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.075, 0.16, 8, 1, true), bronzeMat);
  lanternFrame.position.y = -0.22;
  lanternFrame.material.side = THREE.DoubleSide;
  lanternGroup.add(lanternFrame);

  const lanternCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 10, 8),
    new THREE.MeshStandardMaterial({
      color: '#ffd69a',
      emissive: '#ffb158',
      emissiveIntensity: 2.8,
      roughness: 0.2,
    }),
  );
  lanternCore.position.y = -0.22;
  lanternGroup.add(lanternCore);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.075, 8), bronzeMat);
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

  const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.25, 0.26), leatherMat);
  satchel.position.set(-0.3, 0.9, 0.02);
  satchel.rotation.z = -0.08;
  satchel.castShadow = true;
  rig.add(satchel);

  const satchelFlap = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.265), leatherDarkMat);
  satchelFlap.position.set(-0.3, 0.98, 0.02);
  satchelFlap.rotation.z = -0.08;
  satchelFlap.castShadow = true;
  rig.add(satchelFlap);

  // Side scabbard with a longsword hilt.
  const scabbard = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.9, 0.045), leatherDarkMat);
  scabbard.position.set(-0.36, 0.88, 0.04);
  scabbard.rotation.z = -0.24;
  scabbard.rotation.x = 0.08;
  scabbard.castShadow = true;
  rig.add(scabbard);

  const swordGuard = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.035, 0.055), goldMat);
  swordGuard.position.set(-0.255, 1.36, 0.03);
  swordGuard.rotation.z = -0.24;
  swordGuard.castShadow = true;
  rig.add(swordGuard);

  const swordGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.21, 8), leatherMat);
  swordGrip.position.set(-0.215, 1.47, 0.025);
  swordGrip.rotation.z = -0.24;
  swordGrip.castShadow = true;
  rig.add(swordGrip);

  const swordPommel = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), goldMat);
  swordPommel.position.set(-0.19, 1.575, 0.022);
  swordPommel.castShadow = true;
  rig.add(swordPommel);

  let phase = 0;
  let moveBlend = 0;
  let sprintBlend = 0;
  let jumpBlend = 0;
  let cloakSpeed = 0;

  return {
    group,
    getPosition() {
      return group.position;
    },
    update(time, dt, state) {
      const speedNorm = clamp(state.speed / 7.4, 0, 1);
      const moving = state.moving && state.speed > 0.2;
      const grounded = state.grounded;

      moveBlend = damp(moveBlend, moving && grounded ? 1 : 0, 9, dt);
      sprintBlend = damp(sprintBlend, state.sprinting && moving ? 1 : 0, 6, dt);
      jumpBlend = damp(jumpBlend, grounded ? 0 : 1, 10, dt);
      cloakSpeed = damp(cloakSpeed, speedNorm, 5, dt);

      const gaitRate = state.sprinting ? 13.6 : 9.4;
      phase += dt * (moving ? gaitRate : 1.5) * (moving ? clamp(state.speed / 4.2, 0.72, 1.25) : 1);
      const amp = (state.sprinting ? 0.86 : 0.62) * moveBlend;
      const swing = Math.sin(phase);

      // Body bob, lean, breathing.
      const bob = Math.abs(Math.cos(phase)) * (state.sprinting ? 0.065 : 0.042) * moveBlend;
      const breathe = Math.sin(time * 1.7) * 0.008 * (1 - moveBlend);
      rig.position.y = bob + breathe - moveBlend * 0.015;
      rig.position.x = Math.cos(phase) * 0.014 * moveBlend;
      const forwardLean = (0.055 + sprintBlend * 0.1) * moveBlend;
      const airTilt = clamp(-state.verticalVelocity * 0.011, -0.1, 0.13);
      rig.rotation.x = -forwardLean + airTilt * jumpBlend;
      rig.rotation.z = Math.sin(time * 1.1) * 0.008 * (1 - moveBlend);

      // Legs.
      const legAir = jumpBlend;
      const airLegL = -0.16;
      const airLegR = 0.38;
      const hipL = lerp(swing * amp, airLegL, legAir);
      const hipR = lerp(-swing * amp, airLegR, legAir);
      leftLeg.hip.rotation.x = hipL;
      rightLeg.hip.rotation.x = hipR;
      leftLeg.hip.rotation.z = 0.025;
      rightLeg.hip.rotation.z = -0.025;

      const kneeBendL = Math.pow(Math.max(0, Math.cos(phase)), 1.4) * (0.82 + sprintBlend * 0.34) * moveBlend;
      const kneeBendR = Math.pow(Math.max(0, -Math.cos(phase)), 1.4) * (0.82 + sprintBlend * 0.34) * moveBlend;
      leftLeg.knee.rotation.x = lerp(-0.05 - kneeBendL, -0.95, legAir);
      rightLeg.knee.rotation.x = lerp(-0.05 - kneeBendR, -0.62, legAir);

      // Arms counter-swing.
      const armAmp = (0.58 + sprintBlend * 0.42) * moveBlend;
      const shoulderBase = 0.04;
      const armL = -swing * armAmp;
      const armR = swing * armAmp;
      leftArm.shoulder.rotation.x = lerp(shoulderBase + armL, 0.35, legAir * 0.8);
      rightArm.shoulder.rotation.x = lerp(shoulderBase + armR, -0.2, legAir * 0.8);
      leftArm.shoulder.rotation.z = -0.09 - sprintBlend * 0.07 - legAir * 0.32;
      rightArm.shoulder.rotation.z = 0.09 + sprintBlend * 0.07 + legAir * 0.32;
      leftArm.elbow.rotation.x = 0.22 + moveBlend * 0.58 + sprintBlend * 0.32 + Math.max(0, -swing) * 0.16 * moveBlend;
      rightArm.elbow.rotation.x = 0.22 + moveBlend * 0.58 + sprintBlend * 0.32 + Math.max(0, swing) * 0.16 * moveBlend;

      // Head and hat micro-motion, lantern swing.
      headGroup.rotation.y = Math.sin(time * 0.55) * 0.075 * (1 - moveBlend * 0.7);
      headGroup.rotation.x = Math.sin(time * 0.8) * 0.018 - forwardLean * 0.45;
      hatGroup.rotation.z = Math.sin(phase) * 0.018 * moveBlend;
      lanternGroup.rotation.z = Math.sin(phase * 1.0 + 0.6) * 0.16 * moveBlend + Math.sin(time * 1.4) * 0.025;
      lanternGroup.rotation.x = Math.cos(phase) * 0.08 * moveBlend;
      lanternGlowMaterial.opacity = 0.48 + Math.sin(time * 3.1) * 0.06;
      lanternCore.scale.setScalar(1 + Math.sin(time * 4.2) * 0.05);

      updateCloak(time, cloakSpeed, Math.max(jumpBlend, sprintBlend * 0.35), dt);

      shadow.material.opacity = lerp(0.82, 0.35, jumpBlend);
      shadow.scale.setScalar(1 - jumpBlend * 0.18);
    },
  };
}