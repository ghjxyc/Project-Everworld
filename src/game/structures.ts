import * as THREE from 'three';
import { damp, lerp } from '../core/math';
import type { Collider } from '../core/collision';
import {
  ASTRAL_GATE,
  BEACONS,
  BRIDGE,
  GATE_BEACON_IDS,
  GATE_BEACON_COUNT,
  OBSERVATORY,
  PAVILION,
  START_POSITION,
  WETLAND_DECKS,
  WETLAND_SPOTS,
  isGateBeaconId,
  type BeaconDefinition,
} from './config';
import { terrainHeightAt } from './terrain';
import { bakeStaticGroup } from './renderBatch';
import {
  createGlowTexture,
  createPlazaTexture,
  createRuneTexture,
} from './textures';

const stoneMaterial = new THREE.MeshStandardMaterial({ color: '#77746a', roughness: 0.9 });
const darkStoneMaterial = new THREE.MeshStandardMaterial({ color: '#4c5150', roughness: 0.86 });
const paleStoneMaterial = new THREE.MeshStandardMaterial({ color: '#a29b89', roughness: 0.88 });
const woodMaterial = new THREE.MeshStandardMaterial({ color: '#4d3025', roughness: 0.76 });
const darkWoodMaterial = new THREE.MeshStandardMaterial({ color: '#2c211d', roughness: 0.82 });
const roofMaterial = new THREE.MeshStandardMaterial({
  color: '#233b3d',
  roughness: 0.52,
  metalness: 0.22,
});
const goldMaterial = new THREE.MeshStandardMaterial({
  color: '#caa45f',
  roughness: 0.32,
  metalness: 0.72,
});
const lanternMaterial = new THREE.MeshStandardMaterial({
  color: '#ffcb7d',
  emissive: '#ffb358',
  emissiveIntensity: 2.4,
  roughness: 0.4,
});
const wetlandGlassMaterial = new THREE.MeshStandardMaterial({
  color: '#b58f5b',
  roughness: 0.42,
  metalness: 0.08,
});
const clothMaterial = new THREE.MeshStandardMaterial({
  color: '#8f7b64',
  roughness: 0.96,
  side: THREE.DoubleSide,
});

function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createPagodaRoof(width: number, depth: number, height: number): THREE.Group {
  const group = new THREE.Group();
  const roofGeometry = new THREE.ConeGeometry(Math.SQRT2, height, 4, 1);
  roofGeometry.rotateY(Math.PI / 4);
  const roof = addMesh(group, roofGeometry, roofMaterial, 0, 0, 0);
  roof.scale.set(width / 2, 1, depth / 2);

  const cornerPositions: [number, number][] = [
    [width * 0.49, depth * 0.49],
    [-width * 0.49, depth * 0.49],
    [width * 0.49, -depth * 0.49],
    [-width * 0.49, -depth * 0.49],
  ];

  for (const [x, z] of cornerPositions) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.52, 5), roofMaterial);
    horn.position.set(x, -height * 0.42, z);
    horn.rotation.z = x > 0 ? -0.95 : 0.95;
    horn.rotation.x = z > 0 ? 0.95 : -0.95;
    horn.castShadow = true;
    group.add(horn);
  }

  return group;
}

function createStoneLantern(lightSink?: THREE.PointLight[]): THREE.Group {
  const group = new THREE.Group();
  addMesh(group, new THREE.CylinderGeometry(0.1, 0.16, 2.05, 6), darkWoodMaterial, 0, 1.025, 0);
  addMesh(group, new THREE.CylinderGeometry(0.28, 0.3, 0.12, 8), darkStoneMaterial, 0, 0.06, 0);
  addMesh(group, new THREE.CylinderGeometry(0.28, 0.28, 0.08, 8), darkWoodMaterial, 0, 2.04, 0);

  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.23, 0.34, 6),
    lanternMaterial,
  );
  lantern.position.set(0, 2.25, 0);
  lantern.castShadow = false;
  group.add(lantern);

  addMesh(group, new THREE.ConeGeometry(0.34, 0.22, 6), roofMaterial, 0, 2.53, 0);
  addMesh(group, new THREE.SphereGeometry(0.055, 8, 6), goldMaterial, 0, 2.68, 0);

  if (lightSink) {
    // Only a couple of stone lanterns receive real point lights; the rest rely
    // on emissive material + bloom so the night scene stays within budget.
    const light = new THREE.PointLight(0xffb96e, 0, 9.5, 2);
    light.position.set(0, 2.25, 0);
    light.castShadow = false;
    group.add(light);
    lightSink.push(light);
  }
  return group;
}

interface BeaconVisual {
  definition: BeaconDefinition;
  root: THREE.Group;
  crystal: THREE.Mesh;
  crystalMaterial: THREE.MeshStandardMaterial;
  halo: THREE.Sprite;
  haloMaterial: THREE.SpriteMaterial;
  beam: THREE.Mesh;
  beamMaterial: THREE.ShaderMaterial;
  runeMaterial: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  orbitRing: THREE.Mesh;
  orbitRingTwo: THREE.Mesh;
  target: number;
  level: number;
  phase: number;
}

function createBeaconVisual(
  definition: BeaconDefinition,
  scene: THREE.Scene,
  colliders: Collider[],
  glowTexture: THREE.Texture,
  runeTexture: THREE.Texture,
): BeaconVisual {
  const root = new THREE.Group();
  const ground = terrainHeightAt(definition.x, definition.z);
  root.position.set(definition.x, ground, definition.z);
  scene.add(root);

  addMesh(root, new THREE.CylinderGeometry(2.8, 3.08, 0.28, 28), paleStoneMaterial, 0, 0.14, 0);
  addMesh(root, new THREE.CylinderGeometry(2.12, 2.32, 0.18, 24), darkStoneMaterial, 0, 0.35, 0);
  addMesh(root, new THREE.CylinderGeometry(0.58, 0.84, 0.95, 8), stoneMaterial, 0, 0.9, 0);
  addMesh(root, new THREE.CylinderGeometry(0.8, 0.8, 0.1, 8), goldMaterial, 0, 1.39, 0);
  addMesh(root, new THREE.CylinderGeometry(0.44, 0.54, 0.24, 8), darkStoneMaterial, 0, 1.54, 0);
  colliders.push({ kind: 'circle', x: definition.x, z: definition.z, radius: 1.0 });

  const crystalMaterial = new THREE.MeshStandardMaterial({
    color: '#7f6748',
    emissive: '#c48a4c',
    emissiveIntensity: 0.5,
    roughness: 0.2,
    metalness: 0.18,
  });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), crystalMaterial);
  crystal.scale.set(0.82, 1.55, 0.82);
  crystal.position.set(0, 2.75, 0);
  crystal.castShadow = true;
  root.add(crystal);

  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.98, 0.045, 8, 48),
    new THREE.MeshStandardMaterial({
      color: '#c19e62',
      emissive: '#a6804b',
      emissiveIntensity: 0.32,
      metalness: 0.72,
      roughness: 0.34,
    }),
  );
  orbitRing.position.set(0, 2.75, 0);
  root.add(orbitRing);

  const orbitRingTwo = new THREE.Mesh(
    new THREE.TorusGeometry(1.22, 0.025, 6, 48),
    goldMaterial,
  );
  orbitRingTwo.position.set(0, 2.75, 0);
  orbitRingTwo.rotation.x = 1.05;
  root.add(orbitRingTwo);

  const haloMaterial = new THREE.SpriteMaterial({
    map: glowTexture,
    color: definition.color,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Sprite(haloMaterial);
  halo.position.set(0, 2.75, 0);
  halo.scale.setScalar(3.4);
  root.add(halo);

  const runeMaterial = new THREE.MeshBasicMaterial({
    map: runeTexture,
    color: definition.color,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const runePlane = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 5.3), runeMaterial);
  runePlane.rotation.x = -Math.PI / 2;
  runePlane.position.y = 0.301;
  runePlane.renderOrder = 2;
  root.add(runePlane);

  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      intensity: { value: 0 },
      color: { value: new THREE.Color(definition.color) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform float intensity;
      uniform vec3 color;
      varying vec2 vUv;
      void main() {
        float baseFade = pow(1.0 - vUv.y, 2.1);
        float streaks = 0.72 + 0.28 * sin(vUv.y * 38.0 - time * 3.2 + vUv.x * 18.0);
        float rim = pow(abs(sin(vUv.x * 3.14159)), 2.0);
        float alpha = baseFade * streaks * (0.35 + rim * 0.65) * intensity;
        gl_FragColor = vec4(color * (0.8 + baseFade), alpha);
      }
    `,
  });
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 0.36, 28, 18, 1, true),
    beamMaterial,
  );
  beam.position.set(0, 2.6 + 14, 0);
  beam.renderOrder = 4;
  beam.frustumCulled = false;
  root.add(beam);

  const light = new THREE.PointLight(definition.color, 0, 24, 2);
  light.position.set(0, 2.8, 0);
  root.add(light);

  const angles = [0.4, 2.45, 4.55, 5.35];
  angles.forEach((angle, index) => {
    const radius = 2.75;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const width = 0.34 + (index % 2) * 0.12;
    const height = 1.55 + (index % 3) * 0.34;
    const stone = addMesh(
      root,
      new THREE.CylinderGeometry(width * 0.72, width, height, 5),
      index % 2 === 0 ? darkStoneMaterial : stoneMaterial,
      x,
      height / 2 + 0.26,
      z,
    );
    stone.rotation.z = (index % 2 === 0 ? 1 : -1) * 0.08;
    stone.rotation.y = angle * 0.6;
    colliders.push({
      kind: 'circle',
      x: definition.x + x,
      z: definition.z + z,
      radius: width + 0.2,
    });
  });

  // 静态基座与散石按材质合批；水晶、轨道环、光晕、符文盘、光柱为动态/特效对象，不参与合批。
  crystal.userData.noBake = true;
  orbitRing.userData.noBake = true;
  orbitRingTwo.userData.noBake = true;
  bakeStaticGroup(root);

  return {
    definition,
    root,
    crystal,
    crystalMaterial,
    halo,
    haloMaterial,
    beam,
    beamMaterial,
    runeMaterial,
    light,
    orbitRing,
    orbitRingTwo,
    target: 0,
    level: 0,
    phase: definition.order * 1.7,
  };
}

interface GateNodeVisual {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  target: number;
  level: number;
}

interface GateVisual {
  root: THREE.Group;
  ringMaterial: THREE.MeshStandardMaterial;
  innerRingMaterial: THREE.MeshStandardMaterial;
  portalMaterial: THREE.ShaderMaterial;
  runeMaterial: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  halo: THREE.Sprite;
  haloMaterial: THREE.SpriteMaterial;
  nodes: GateNodeVisual[];
  unlockTarget: number;
  unlockLevel: number;
  completeTarget: number;
  completeLevel: number;
  reject: number;
}

function createGateVisual(
  scene: THREE.Scene,
  colliders: Collider[],
  glowTexture: THREE.Texture,
  runeTexture: THREE.Texture,
): GateVisual {
  const root = new THREE.Group();
  const ground = terrainHeightAt(ASTRAL_GATE.x, ASTRAL_GATE.z);
  root.position.set(ASTRAL_GATE.x, ground, ASTRAL_GATE.z);
  scene.add(root);

  addMesh(root, new THREE.CylinderGeometry(7.9, 8.5, 0.24, 40), darkStoneMaterial, 0, 0.12, 0);
  addMesh(root, new THREE.CylinderGeometry(6.8, 7.2, 0.22, 36), paleStoneMaterial, 0, 0.35, 0);
  addMesh(root, new THREE.CylinderGeometry(5.9, 6.1, 0.06, 36), darkStoneMaterial, 0, 0.49, 0);

  const stepSpecs: [number, number][] = [
    [0.32, 8.15],
    [0.21, 8.75],
    [0.1, 9.35],
  ];
  for (const [top, z] of stepSpecs) {
    const step = addMesh(root, new THREE.BoxGeometry(5.8, top, 0.7), paleStoneMaterial, 0, top / 2, z);
    step.receiveShadow = true;
  }

  const pylonPositions = [-4.95, 4.95];
  for (const x of pylonPositions) {
    addMesh(root, new THREE.BoxGeometry(1.65, 0.8, 2.05), darkStoneMaterial, x, 0.82, 0);
    addMesh(root, new THREE.CylinderGeometry(0.55, 0.78, 5.8, 4), stoneMaterial, x, 4.12, 0).rotation.y = Math.PI / 4;
    addMesh(root, new THREE.CylinderGeometry(0.72, 0.72, 0.24, 4), goldMaterial, x, 7.12, 0).rotation.y = Math.PI / 4;
    const roof = createPagodaRoof(2.5, 2.5, 1.35);
    roof.position.set(x, 7.95, 0);
    root.add(roof);
    addMesh(root, new THREE.SphereGeometry(0.18, 10, 8), goldMaterial, x, 8.78, 0);
    colliders.push({ kind: 'box', x: ASTRAL_GATE.x + x, z: ASTRAL_GATE.z, halfX: 0.92, halfZ: 1.1 });
  }

  addMesh(root, new THREE.BoxGeometry(6.4, 0.44, 1.1), darkStoneMaterial, 0, 0.64, -0.1);

  const ringMaterial = new THREE.MeshStandardMaterial({
    color: '#777468',
    roughness: 0.4,
    metalness: 0.68,
    emissive: '#79dcc8',
    emissiveIntensity: 0.045,
  });
  const outerRing = addMesh(root, new THREE.TorusGeometry(3.55, 0.34, 14, 72), ringMaterial, 0, 5.3, 0);
  outerRing.castShadow = true;

  const innerRingMaterial = new THREE.MeshStandardMaterial({
    color: '#725a38',
    roughness: 0.3,
    metalness: 0.8,
    emissive: '#ffcf8c',
    emissiveIntensity: 0.04,
  });
  addMesh(root, new THREE.TorusGeometry(2.92, 0.12, 10, 72), innerRingMaterial, 0, 5.3, 0.08);

  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const tooth = addMesh(root, new THREE.BoxGeometry(0.22, 0.54, 0.48), goldMaterial, 0, 5.3, 0);
    tooth.position.set(Math.cos(angle) * 3.93, 5.3 + Math.sin(angle) * 3.93, 0);
    tooth.rotation.z = angle + Math.PI / 2;
    tooth.castShadow = false;
  }

  const runeMaterial = new THREE.MeshBasicMaterial({
    map: runeTexture,
    color: '#94ead9',
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const runeDisc = new THREE.Mesh(new THREE.PlaneGeometry(7.25, 7.25), runeMaterial);
  runeDisc.position.set(0, 5.3, 0.42);
  runeDisc.renderOrder = 3;
  root.add(runeDisc);

  const portalMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      gatePower: { value: 0 },
      innerColor: { value: new THREE.Color('#8fe8d8') },
      outerColor: { value: new THREE.Color('#ffce8e') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform float gatePower;
      uniform vec3 innerColor;
      uniform vec3 outerColor;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float a = atan(p.y, p.x);
        float swirl = sin(a * 5.0 + r * 9.0 - time * 1.3) * 0.5 + 0.5;
        float rim = smoothstep(1.0, 0.82, r) * smoothstep(0.0, 0.16, 1.0 - r);
        float core = smoothstep(0.86, 0.05, r);
        vec3 color = mix(innerColor, outerColor, smoothstep(0.25, 0.95, r));
        color *= 0.46 + core * 0.42 + swirl * 0.2;
        float alpha = (core * 0.16 + rim * (0.22 + swirl * 0.22)) * gatePower;
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
  const portal = new THREE.Mesh(new THREE.CircleGeometry(2.84, 64), portalMaterial);
  portal.position.set(0, 5.3, 0.35);
  portal.renderOrder = 2;
  root.add(portal);

  const haloMaterial = new THREE.SpriteMaterial({
    map: glowTexture,
    color: '#9de7da',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Sprite(haloMaterial);
  halo.position.set(0, 4.8, 0.65);
  halo.scale.setScalar(11);
  root.add(halo);

  const gateBeacons = BEACONS.filter((beacon) => GATE_BEACON_IDS.includes(beacon.id));
  const nodes: GateNodeVisual[] = gateBeacons.map((beacon, index) => {
    const angle = [-2.4, -0.55, 1.1][index]!;
    const material = new THREE.MeshStandardMaterial({
      color: '#5e5848',
      emissive: beacon.color,
      emissiveIntensity: 0.05,
      roughness: 0.28,
      metalness: 0.2,
    });
    const node = addMesh(
      root,
      new THREE.OctahedronGeometry(0.27, 0),
      material,
      Math.cos(angle) * 3.55,
      5.3 + Math.sin(angle) * 3.55,
      0.62,
    );
    node.castShadow = false;
    return { mesh: node, material, target: 0, level: 0 };
  });

  const light = new THREE.PointLight(0x9be8dc, 0, 34, 2);
  light.position.set(0, 4.6, 2.2);
  root.add(light);

  // 静态石构、塔柱、檐顶与金饰合批；门环材质独立、节点与符文/传送门为动态/特效对象，不参与合批。
  for (const node of nodes) node.mesh.userData.noBake = true;
  outerRing.userData.noBake = true;
  bakeStaticGroup(root);

  return {
    root,
    ringMaterial,
    innerRingMaterial,
    portalMaterial,
    runeMaterial,
    light,
    halo,
    haloMaterial,
    nodes,
    unlockTarget: 0,
    unlockLevel: 0,
    completeTarget: 0,
    completeLevel: 0,
    reject: 0,
  };
}

function createPavilion(scene: THREE.Scene, colliders: Collider[]): THREE.PointLight {
  const root = new THREE.Group();
  root.position.set(PAVILION.x, terrainHeightAt(PAVILION.x, PAVILION.z), PAVILION.z);
  scene.add(root);

  addMesh(root, new THREE.BoxGeometry(6.5, 0.34, 5.1), paleStoneMaterial, 0, 0.17, 0);
  addMesh(root, new THREE.BoxGeometry(5.8, 0.08, 4.4), darkStoneMaterial, 0, 0.38, 0);

  const columnPositions: [number, number][] = [
    [-2.55, -1.85],
    [2.55, -1.85],
    [-2.55, 1.85],
    [2.55, 1.85],
  ];
  for (const [x, z] of columnPositions) {
    addMesh(root, new THREE.CylinderGeometry(0.15, 0.18, 3.45, 10), woodMaterial, x, 2.1, z);
    addMesh(root, new THREE.CylinderGeometry(0.26, 0.26, 0.12, 10), goldMaterial, x, 3.82, z);
    colliders.push({
      kind: 'circle',
      x: PAVILION.x + x,
      z: PAVILION.z + z,
      radius: 0.3,
    });
  }

  const lowerRoof = createPagodaRoof(7.8, 6.3, 1.55);
  lowerRoof.position.y = 4.22;
  root.add(lowerRoof);

  const upperRoof = createPagodaRoof(4.9, 3.9, 1.15);
  upperRoof.position.y = 5.15;
  root.add(upperRoof);
  addMesh(root, new THREE.SphereGeometry(0.16, 10, 8), goldMaterial, 0, 5.86, 0);
  addMesh(root, new THREE.CylinderGeometry(0.04, 0.06, 0.55, 6), goldMaterial, 0, 6.08, 0);

  // Lattice back wall and benches.
  addMesh(root, new THREE.BoxGeometry(4.6, 1.85, 0.1), darkWoodMaterial, 0, 1.42, -1.95);
  for (let i = -3; i <= 3; i += 1) {
    addMesh(root, new THREE.BoxGeometry(0.07, 1.72, 0.12), woodMaterial, i * 0.58, 1.42, -1.86);
  }
  addMesh(root, new THREE.BoxGeometry(4.4, 0.12, 0.55), woodMaterial, 0, 0.8, -1.55);
  addMesh(root, new THREE.BoxGeometry(4.4, 0.12, 0.55), woodMaterial, 0, 0.8, 1.52);
  colliders.push({
    kind: 'box',
    x: PAVILION.x,
    z: PAVILION.z - 1.95,
    halfX: 2.35,
    halfZ: 0.24,
  });

  for (const x of [-2.05, 2.05]) {
    const lantern = addMesh(root, new THREE.CylinderGeometry(0.16, 0.2, 0.42, 8), lanternMaterial, x, 3.35, 1.55);
    lantern.castShadow = false;
    addMesh(root, new THREE.CylinderGeometry(0.24, 0.2, 0.08, 8), darkWoodMaterial, x, 3.62, 1.55);
    addMesh(root, new THREE.CylinderGeometry(0.24, 0.2, 0.08, 8), darkWoodMaterial, x, 3.09, 1.55);
  }

  const warmLight = new THREE.PointLight(0xffb96e, 12, 11, 2);
  warmLight.position.set(0, 2.8, 0.3);
  root.add(warmLight);
  bakeStaticGroup(root);
  return warmLight;
}

function createBridge(scene: THREE.Scene): void {
  const dx = BRIDGE.bx - BRIDGE.ax;
  const dz = BRIDGE.bz - BRIDGE.az;
  const length = Math.hypot(dx, dz);
  const midX = (BRIDGE.ax + BRIDGE.bx) / 2;
  const midZ = (BRIDGE.az + BRIDGE.bz) / 2;
  const root = new THREE.Group();
  root.position.set(midX, BRIDGE.deckY, midZ);
  root.rotation.y = Math.atan2(dx, dz);
  scene.add(root);

  addMesh(root, new THREE.BoxGeometry(BRIDGE.width, 0.18, length + 0.55), stoneMaterial, 0, -0.09, 0);
  addMesh(root, new THREE.BoxGeometry(BRIDGE.width - 0.34, 0.05, length + 0.32), paleStoneMaterial, 0, 0.005, 0);

  const crossBeamCount = 6;
  for (let i = 0; i < crossBeamCount; i += 1) {
    const z = -length / 2 + 0.7 + (i / (crossBeamCount - 1)) * (length - 1.4);
    addMesh(root, new THREE.BoxGeometry(BRIDGE.width + 0.24, 0.18, 0.26), darkWoodMaterial, 0, -0.2, z);
  }

  const postStep = 2.25;
  const postCount = Math.floor(length / postStep);
  for (const side of [-1, 1]) {
    const x = side * (BRIDGE.width / 2 - 0.12);
    for (let i = 0; i <= postCount; i += 1) {
      const z = -length / 2 + 0.35 + (i / postCount) * (length - 0.7);
      addMesh(root, new THREE.BoxGeometry(0.16, 0.95, 0.16), woodMaterial, x, 0.46, z);
      addMesh(root, new THREE.SphereGeometry(0.11, 8, 6), goldMaterial, x, 0.98, z);
    }
    addMesh(root, new THREE.BoxGeometry(0.12, 0.12, length - 0.6), woodMaterial, x, 0.88, 0);
    addMesh(root, new THREE.BoxGeometry(0.09, 0.09, length - 0.8), darkWoodMaterial, x, 0.47, 0);
  }

  for (const z of [-length * 0.24, length * 0.24]) {
    addMesh(root, new THREE.BoxGeometry(BRIDGE.width - 0.5, 1.75, 0.62), darkStoneMaterial, 0, -0.92, z);
  }

  for (const z of [-length / 2 + 0.25, length / 2 - 0.25]) {
    const x = BRIDGE.width / 2 - 0.12;
    addMesh(root, new THREE.CylinderGeometry(0.07, 0.1, 1.7, 6), darkWoodMaterial, x, 1.0, z);
    const lantern = addMesh(root, new THREE.CylinderGeometry(0.18, 0.22, 0.4, 8), lanternMaterial, x, 1.95, z);
    lantern.castShadow = false;
    addMesh(root, new THREE.ConeGeometry(0.28, 0.18, 6), roofMaterial, x, 2.24, z);
  }
  bakeStaticGroup(root);
}

function createObservatory(scene: THREE.Scene, colliders: Collider[]): { update(time: number): void } {
  const root = new THREE.Group();
  root.position.set(OBSERVATORY.x, terrainHeightAt(OBSERVATORY.x, OBSERVATORY.z), OBSERVATORY.z);
  root.rotation.y = -0.39;
  scene.add(root);

  addMesh(root, new THREE.CylinderGeometry(3.95, 4.2, 0.42, 28), darkStoneMaterial, 0, 0.21, 0);
  addMesh(root, new THREE.CylinderGeometry(2.95, 3.55, 8.7, 20, 5), stoneMaterial, 0, 4.72, 0);

  for (const y of [2.4, 5.1, 7.75]) {
    const band = addMesh(root, new THREE.TorusGeometry(3.24 - (y - 2.4) * 0.035, 0.15, 8, 28), darkStoneMaterial, 0, y, 0);
    band.rotation.x = Math.PI / 2;
  }

  for (let i = 0; i < 10; i += 1) {
    if (i === 2 || i === 7) continue;
    const angle = (i / 10) * Math.PI * 2;
    const block = addMesh(root, new THREE.BoxGeometry(0.9, 0.62, 0.55), paleStoneMaterial, 0, 9.36, 0);
    block.position.set(Math.cos(angle) * 2.95, 9.36, Math.sin(angle) * 2.95);
    block.rotation.y = -angle + Math.PI / 2;
  }

  // Doorway facing the path.
  addMesh(root, new THREE.BoxGeometry(1.55, 2.4, 0.3), darkStoneMaterial, 0, 1.55, 3.23);
  addMesh(root, new THREE.BoxGeometry(1.1, 2.08, 0.18), new THREE.MeshStandardMaterial({ color: '#141719', roughness: 1 }), 0, 1.37, 3.4);

  const armillary = new THREE.Group();
  armillary.position.set(0, 11.25, 0);
  root.add(armillary);

  const ringA = addMesh(armillary, new THREE.TorusGeometry(2.15, 0.085, 8, 48), goldMaterial, 0, 0, 0);
  const ringB = addMesh(armillary, new THREE.TorusGeometry(1.78, 0.065, 8, 48), goldMaterial, 0, 0, 0);
  ringB.rotation.x = Math.PI / 2.4;
  const ringC = addMesh(armillary, new THREE.TorusGeometry(1.38, 0.055, 8, 48), goldMaterial, 0, 0, 0);
  ringC.rotation.y = Math.PI / 3;
  ringC.rotation.x = Math.PI / 2.8;

  const starMaterial = new THREE.MeshStandardMaterial({
    color: '#8cd8d0',
    emissive: '#74d2c5',
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const star = addMesh(armillary, new THREE.OctahedronGeometry(0.42, 0), starMaterial, 0, 0, 0);
  star.castShadow = false;

  const light = new THREE.PointLight(0x8de1d7, 8, 12, 2);
  light.position.set(0, 0, 0);
  armillary.add(light);

  colliders.push({ kind: 'circle', x: OBSERVATORY.x, z: OBSERVATORY.z, radius: 3.8 });
  // 塔身静态部分合批；浑天仪组（环与星体会逐帧旋转）保持独立。
  armillary.userData.noBake = true;
  bakeStaticGroup(root);

  return {
    update(time) {
      ringA.rotation.z = time * 0.12;
      ringA.rotation.x = 0.45 + Math.sin(time * 0.21) * 0.18;
      ringB.rotation.z = -time * 0.16;
      ringC.rotation.y = Math.PI / 3 + time * 0.1;
      star.rotation.y = time * 0.5;
      star.position.y = Math.sin(time * 1.2) * 0.15;
    },
  };
}

/** Static wetland landmarks: entrance steps/gate, old ferry, reed boardwalk, camp and lost tower. */
function createWetlandStructures(scene: THREE.Scene, colliders: Collider[]): void {
  const root = new THREE.Group();
  root.name = 'wetland-structures';
  scene.add(root);
  const ground = (x: number, z: number): number => terrainHeightAt(x, z);

  // ---------- ① Entrance: stone steps, low side walls and a half-collapsed gate ----------
  for (let i = 0; i < 6; i += 1) {
    const z = 63.7 + i * 1.02;
    const width = 3.35 - i * 0.07;
    const slab = addMesh(
      root,
      new THREE.BoxGeometry(width, 0.16, 0.94),
      i % 2 === 0 ? paleStoneMaterial : stoneMaterial,
      0,
      ground(0, z) + 0.05,
      z,
    );
    slab.rotation.x = (i % 2 === 0 ? 1 : -1) * 0.012;
  }
  const sideWallZ = [64.4, 66.0, 67.6, 69.2];
  for (const side of [-1, 1]) {
    sideWallZ.forEach((z, index) => {
      if (side === 1 && index === 3) return; // broken south end on one side
      const wall = addMesh(
        root,
        new THREE.BoxGeometry(0.52, 0.72, 1.5),
        index % 2 === 0 ? stoneMaterial : darkStoneMaterial,
        side * 2.18,
        ground(side * 2.18, z) + 0.28,
        z,
      );
      wall.rotation.y = side * 0.015;
      const cap = addMesh(
        root,
        new THREE.BoxGeometry(0.66, 0.14, 1.56),
        paleStoneMaterial,
        side * 2.18,
        ground(side * 2.18, z) + 0.68,
        z,
      );
      cap.rotation.y = side * 0.015;
      colliders.push({ kind: 'box', x: side * 2.18, z, halfX: 0.3, halfZ: 0.82 });
    });
  }
  const gateZ = 69.55;
  const gateBaseY = ground(0, gateZ);
  const pillarXs = [-2.78, 2.78];
  pillarXs.forEach((x, index) => {
    const height = index === 0 ? 4.5 : 3.05;
    const baseY = ground(x, gateZ);
    addMesh(root, new THREE.BoxGeometry(1.05, 0.42, 1.05), darkStoneMaterial, x, baseY + 0.2, gateZ);
    const pillar = addMesh(
      root,
      new THREE.CylinderGeometry(0.36, 0.44, height, 8),
      index === 0 ? stoneMaterial : darkStoneMaterial,
      x,
      baseY + 0.4 + height / 2,
      gateZ,
    );
    pillar.rotation.y = 0.35;
    colliders.push({ kind: 'circle', x, z: gateZ, radius: 0.56 });
    if (index === 0) {
      addMesh(root, new THREE.BoxGeometry(1.15, 0.22, 1.15), paleStoneMaterial, x, baseY + 0.4 + height + 0.1, gateZ);
      const cap = addMesh(root, new THREE.ConeGeometry(0.88, 0.58, 4), roofMaterial, x, baseY + 0.4 + height + 0.55, gateZ);
      cap.rotation.y = Math.PI / 4;
    } else {
      // jagged broken top
      const stump = addMesh(root, new THREE.BoxGeometry(0.62, 0.34, 0.62), stoneMaterial, x + 0.08, baseY + 0.4 + height + 0.08, gateZ - 0.05);
      stump.rotation.y = 0.4;
      stump.rotation.z = 0.18;
    }
  });
  const lintel = addMesh(
    root,
    new THREE.BoxGeometry(6.6, 0.38, 0.55),
    darkWoodMaterial,
    0.1,
    gateBaseY + 4.42,
    gateZ,
  );
  lintel.rotation.z = -0.15;
  const brokenLintel = addMesh(
    root,
    new THREE.BoxGeometry(1.9, 0.28, 0.44),
    woodMaterial,
    -2.55,
    gateBaseY + 3.4,
    gateZ + 0.12,
  );
  brokenLintel.rotation.z = 0.62;
  brokenLintel.rotation.y = 0.2;

  // ---------- ③ 古渡口: pier, wrecked ferry, stele, old lamp post, voyage log ----------
  const ferry = WETLAND_SPOTS.ferry;
  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2;
    const x = ferry.x + Math.cos(angle) * 2.3;
    const z = ferry.z + Math.sin(angle) * 2.3;
    if (Math.abs(x - ferry.x) < 1.2 && z < ferry.z) continue;
    const slab = addMesh(
      root,
      new THREE.BoxGeometry(1.1, 0.12, 0.8),
      i % 3 === 0 ? paleStoneMaterial : stoneMaterial,
      x,
      ground(x, z) + 0.03,
      z,
    );
    slab.rotation.y = angle * 0.6;
  }

  const pier = WETLAND_DECKS[0]!;
  const pierDx = pier.bx - pier.ax;
  const pierDz = pier.bz - pier.az;
  const pierLength = Math.hypot(pierDx, pierDz);
  const pierGroup = new THREE.Group();
  pierGroup.position.set((pier.ax + pier.bx) / 2, pier.deckY, (pier.az + pier.bz) / 2);
  pierGroup.rotation.y = Math.atan2(pierDx, pierDz);
  root.add(pierGroup);
  addMesh(pierGroup, new THREE.BoxGeometry(pier.width, 0.16, pierLength), darkWoodMaterial, 0, -0.08, 0);
  const plankCount = 12;
  for (let i = 0; i < plankCount; i += 1) {
    const localZ = -pierLength / 2 + 0.36 + (i / (plankCount - 1)) * (pierLength - 0.72);
    const plank = addMesh(
      pierGroup,
      new THREE.BoxGeometry(pier.width + 0.18, 0.09, 0.48),
      i % 3 === 0 ? darkWoodMaterial : woodMaterial,
      0,
      0.045,
      localZ,
    );
    if (i === plankCount - 1) {
      plank.rotation.x = 0.07;
      plank.position.z -= 0.08;
    }
    if (i === plankCount - 2) plank.rotation.y = 0.05;
  }
  for (const side of [-1, 1]) {
    addMesh(
      pierGroup,
      new THREE.BoxGeometry(0.16, 0.2, pierLength),
      darkWoodMaterial,
      side * (pier.width / 2 - 0.1),
      -0.22,
      0,
    );
    for (let i = 0; i <= 4; i += 1) {
      const z = -pierLength / 2 + 0.35 + (i / 4) * (pierLength - 0.7);
      addMesh(
        pierGroup,
        new THREE.CylinderGeometry(0.11, 0.15, 2.8, 6),
        darkWoodMaterial,
        side * (pier.width / 2 - 0.08),
        -1.2,
        z,
      );
      if (side === -1 || i < 3) {
        const postHeight = i === 4 && side === 1 ? 0.42 : 0.92 + (i % 2) * 0.1;
        addMesh(
          pierGroup,
          new THREE.CylinderGeometry(0.075, 0.09, postHeight, 6),
          woodMaterial,
          side * (pier.width / 2 - 0.08),
          0.09 + postHeight / 2,
          z,
        );
      }
    }
  }
  addMesh(pierGroup, new THREE.BoxGeometry(0.045, 0.045, pierLength * 0.72), woodMaterial, -(pier.width / 2 - 0.08), 0.76, -pierLength * 0.1);
  addMesh(pierGroup, new THREE.BoxGeometry(0.045, 0.045, pierLength * 0.4), darkWoodMaterial, pier.width / 2 - 0.08, 0.7, pierLength * 0.2);
  // a fallen plank hanging from the end
  const fallen = addMesh(pierGroup, new THREE.BoxGeometry(0.42, 0.08, 1.5), woodMaterial, 0.52, 0.1, pierLength / 2 + 0.25);
  fallen.rotation.x = 0.72;
  fallen.rotation.y = 0.32;
  // mooring bollard by the shore
  const bollardX = pier.ax - 0.9;
  const bollardZ = pier.az + 0.6;
  addMesh(root, new THREE.CylinderGeometry(0.18, 0.23, 1.0, 7), darkWoodMaterial, bollardX, ground(bollardX, bollardZ) + 0.42, bollardZ);
  addMesh(root, new THREE.CylinderGeometry(0.24, 0.24, 0.12, 7), darkStoneMaterial, bollardX, ground(bollardX, bollardZ) + 0.94, bollardZ);

  // Wrecked ferry boat, half sunk in the shallows near the pier end.
  const boat = new THREE.Group();
  boat.position.set(-13.2, -0.3, 92.0);
  boat.rotation.set(0.9, 0.55, 0.26);
  root.add(boat);
  addMesh(boat, new THREE.BoxGeometry(4.3, 0.18, 1.45), darkWoodMaterial, 0, 0, 0);
  for (const side of [-1, 1]) {
    const wall = addMesh(boat, new THREE.BoxGeometry(4.2, 0.58, 0.14), woodMaterial, 0, 0.32, side * 0.7);
    wall.rotation.x = side * 0.18;
    const rail = addMesh(boat, new THREE.BoxGeometry(4.35, 0.12, 0.16), darkWoodMaterial, 0, 0.62, side * 0.82);
    rail.rotation.x = side * 0.18;
  }
  const bow = addMesh(boat, new THREE.ConeGeometry(0.72, 1.55, 4, 1), woodMaterial, 2.25, 0.24, 0);
  bow.rotation.z = -Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1, 1, 0.72);
  const stern = addMesh(boat, new THREE.BoxGeometry(0.45, 0.55, 1.35), darkWoodMaterial, -2.15, 0.26, 0);
  stern.rotation.z = 0.18;
  for (const x of [-0.85, 0.85]) {
    addMesh(boat, new THREE.BoxGeometry(0.28, 0.09, 1.22), darkWoodMaterial, x, 0.36, 0);
  }
  const mast = addMesh(boat, new THREE.CylinderGeometry(0.07, 0.11, 2.9, 6), darkWoodMaterial, -0.4, 1.05, 0.1);
  mast.rotation.z = 0.42;
  const boom = addMesh(boat, new THREE.CylinderGeometry(0.05, 0.06, 1.8, 5), woodMaterial, -0.15, 1.35, 0.15);
  boom.rotation.z = 1.05;
  const tornSail = addMesh(boat, new THREE.BoxGeometry(1.35, 0.92, 0.035), clothMaterial, -1.0, 1.05, 0.2);
  tornSail.rotation.z = 0.35;
  tornSail.rotation.y = 0.2;
  const oar = addMesh(boat, new THREE.CylinderGeometry(0.045, 0.055, 2.5, 5), woodMaterial, 1.1, 0.7, 0.55);
  oar.rotation.z = 1.05;
  colliders.push({ kind: 'circle', x: -13.2, z: 92.0, radius: 1.9 });

  // Ferry stele (渡口石碑)
  const stele = WETLAND_SPOTS.ferryStele;
  const steleY = ground(stele.x, stele.z);
  addMesh(root, new THREE.BoxGeometry(1.35, 0.34, 0.72), darkStoneMaterial, stele.x, steleY + 0.15, stele.z);
  const steleSlab = addMesh(root, new THREE.BoxGeometry(0.88, 1.62, 0.22), paleStoneMaterial, stele.x, steleY + 1.12, stele.z);
  steleSlab.rotation.y = 0.28;
  steleSlab.rotation.z = -0.04;
  for (let row = 0; row < 4; row += 1) {
    const mark = addMesh(
      root,
      new THREE.BoxGeometry(0.5 - (row % 2) * 0.12, 0.05, 0.03),
      darkStoneMaterial,
      stele.x + Math.sin(0.28) * 0.12,
      steleY + 1.62 - row * 0.24,
      stele.z + Math.cos(0.28) * 0.12,
    );
    mark.rotation.y = 0.28;
  }
  colliders.push({ kind: 'circle', x: stele.x, z: stele.z, radius: 0.55 });

  // Old ferry lamp post (渡口旧灯柱) — visual only in 04-A, daily quest hook lands in 04-C.
  const lamp = WETLAND_SPOTS.ferryLamp;
  const lampY = ground(lamp.x, lamp.z);
  addMesh(root, new THREE.CylinderGeometry(0.28, 0.38, 0.55, 6), darkStoneMaterial, lamp.x, lampY + 0.25, lamp.z);
  addMesh(root, new THREE.CylinderGeometry(0.12, 0.17, 3.3, 7), darkWoodMaterial, lamp.x, lampY + 2.1, lamp.z);
  const arm = addMesh(root, new THREE.BoxGeometry(1.15, 0.11, 0.11), woodMaterial, lamp.x + 0.48, lampY + 3.62, lamp.z);
  arm.rotation.z = 0.06;
  addMesh(root, new THREE.CylinderGeometry(0.03, 0.03, 0.34, 5), darkWoodMaterial, lamp.x + 0.92, lampY + 3.42, lamp.z);
  addMesh(root, new THREE.ConeGeometry(0.24, 0.2, 6), roofMaterial, lamp.x + 0.92, lampY + 3.28, lamp.z);
  addMesh(root, new THREE.CylinderGeometry(0.16, 0.19, 0.3, 6), wetlandGlassMaterial, lamp.x + 0.92, lampY + 3.05, lamp.z);
  addMesh(root, new THREE.CylinderGeometry(0.2, 0.16, 0.06, 6), darkWoodMaterial, lamp.x + 0.92, lampY + 2.88, lamp.z);
  colliders.push({ kind: 'circle', x: lamp.x, z: lamp.z, radius: 0.32 });

  // Half voyage log (半截航簿) on a small crate beside the boat.
  const log = WETLAND_SPOTS.ferryLog;
  const logY = ground(log.x, log.z);
  addMesh(root, new THREE.BoxGeometry(0.78, 0.62, 0.62), woodMaterial, log.x, logY + 0.31, log.z);
  const logTilt = addMesh(root, new THREE.BoxGeometry(0.82, 0.1, 0.66), darkWoodMaterial, log.x, logY + 0.56, log.z);
  logTilt.rotation.y = 0.25;
  const bookA = addMesh(root, new THREE.BoxGeometry(0.46, 0.05, 0.34), paleStoneMaterial, log.x - 0.06, logY + 0.69, log.z + 0.04);
  bookA.rotation.y = 0.35;
  bookA.rotation.z = 0.08;
  const bookB = addMesh(root, new THREE.BoxGeometry(0.42, 0.045, 0.32), paleStoneMaterial, log.x + 0.17, logY + 0.68, log.z - 0.07);
  bookB.rotation.y = -0.18;
  bookB.rotation.x = 0.05;
  colliders.push({ kind: 'box', x: log.x, z: log.z, halfX: 0.44, halfZ: 0.36 });
  // shore crates near the ferry
  const crate = addMesh(root, new THREE.BoxGeometry(0.7, 0.7, 0.7), woodMaterial, -21.0, ground(-21.0, 87.4) + 0.34, 87.4);
  crate.rotation.y = 0.3;
  addMesh(root, new THREE.BoxGeometry(0.74, 0.08, 0.74), darkWoodMaterial, -21.0, ground(-21.0, 87.4) + 0.68, 87.4).rotation.y = 0.3;
  colliders.push({ kind: 'box', x: -21.0, z: 87.4, halfX: 0.42, halfZ: 0.42 });

  // ---------- ④ 芦苇荡: boardwalk and the carved old post ----------
  const walk = WETLAND_DECKS[1]!;
  const walkDx = walk.bx - walk.ax;
  const walkDz = walk.bz - walk.az;
  const walkLength = Math.hypot(walkDx, walkDz);
  const walkGroup = new THREE.Group();
  walkGroup.position.set((walk.ax + walk.bx) / 2, walk.deckY, (walk.az + walk.bz) / 2);
  walkGroup.rotation.y = Math.atan2(walkDx, walkDz);
  root.add(walkGroup);
  addMesh(walkGroup, new THREE.BoxGeometry(walk.width, 0.14, walkLength), darkWoodMaterial, 0, -0.07, 0);
  const walkPlanks = 12;
  for (let i = 0; i < walkPlanks; i += 1) {
    const localZ = -walkLength / 2 + 0.35 + (i / (walkPlanks - 1)) * (walkLength - 0.7);
    const plank = addMesh(
      walkGroup,
      new THREE.BoxGeometry(walk.width + 0.14, 0.08, 0.44),
      i % 2 === 0 ? woodMaterial : darkWoodMaterial,
      0,
      0.04,
      localZ,
    );
    if (i === 5) plank.rotation.y = 0.04;
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 4; i += 1) {
      const z = -walkLength / 2 + 0.35 + (i / 4) * (walkLength - 0.7);
      addMesh(
        walkGroup,
        new THREE.CylinderGeometry(0.1, 0.13, 1.9, 6),
        darkWoodMaterial,
        side * (walk.width / 2 - 0.08),
        -0.75,
        z,
      );
      if (side === 1 || i % 2 === 0) {
        addMesh(
          walkGroup,
          new THREE.CylinderGeometry(0.055, 0.065, 0.72, 5),
          woodMaterial,
          side * (walk.width / 2 - 0.08),
          0.38,
          z,
        );
      }
    }
  }
  addMesh(walkGroup, new THREE.BoxGeometry(0.035, 0.035, walkLength * 0.8), woodMaterial, walk.width / 2 - 0.08, 0.72, 0);
  const postX = walk.bx + 0.75;
  const postZ = walk.bz + 0.35;
  const postY = ground(postX, postZ);
  addMesh(root, new THREE.CylinderGeometry(0.15, 0.19, 1.65, 7), darkWoodMaterial, postX, postY + 0.8, postZ);
  for (let i = 0; i < 3; i += 1) {
    addMesh(root, new THREE.CylinderGeometry(0.175, 0.175, 0.06, 7), i === 1 ? paleStoneMaterial : goldMaterial, postX, postY + 0.95 + i * 0.2, postZ);
  }
  colliders.push({ kind: 'circle', x: postX, z: postZ, radius: 0.24 });

  // ---------- ⑤ 沉星营地: old ferrymen's shelter, crates, fire ring and tattered flag ----------
  const camp = WETLAND_SPOTS.camp;
  const campY = ground(camp.x, camp.z);
  const campGroup = new THREE.Group();
  campGroup.position.set(camp.x, campY, camp.z);
  root.add(campGroup);
  const shed = { x: -1.1, z: 1.1 };
  const shedPosts: [number, number][] = [
    [-3.05, -0.45],
    [0.85, -0.45],
    [-3.05, 2.55],
    [0.85, 2.55],
  ];
  for (const [lx, lz] of shedPosts) {
    addMesh(campGroup, new THREE.CylinderGeometry(0.14, 0.18, 2.65, 7), darkWoodMaterial, lx, 1.32, lz);
    colliders.push({ kind: 'circle', x: camp.x + lx, z: camp.z + lz, radius: 0.25 });
  }
  for (const lx of [-3.05, 0.85]) {
    addMesh(campGroup, new THREE.BoxGeometry(0.16, 0.16, 3.35), darkWoodMaterial, lx, 2.58, shed.z);
  }
  const roofA = addMesh(campGroup, new THREE.BoxGeometry(4.35, 0.13, 1.85), roofMaterial, -1.1, 2.92, 0.72);
  roofA.rotation.x = -0.28;
  const roofB = addMesh(campGroup, new THREE.BoxGeometry(2.2, 0.09, 1.7), woodMaterial, -2.05, 2.45, 2.05);
  roofB.rotation.x = 0.52;
  roofB.rotation.z = 0.08;
  const tarp = addMesh(campGroup, new THREE.BoxGeometry(1.6, 0.035, 2.6), clothMaterial, 0.45, 2.3, 1.1);
  tarp.rotation.z = -0.24;
  for (let i = 0; i < 6; i += 1) {
    const lx = -2.9 + i * 0.66;
    const plank = addMesh(campGroup, new THREE.BoxGeometry(0.56, 1.86, 0.1), i % 2 === 0 ? woodMaterial : darkWoodMaterial, lx, 1.02, 2.58);
    plank.rotation.x = i === 4 ? 0.14 : 0;
  }
  addMesh(campGroup, new THREE.BoxGeometry(3.8, 0.12, 0.14), darkWoodMaterial, -1.1, 1.92, 2.52);
  // camp props (world coords via group-local offsets)
  const propCrate = addMesh(campGroup, new THREE.BoxGeometry(0.8, 0.76, 0.8), woodMaterial, 1.55, 0.38, -1.65);
  propCrate.rotation.y = 0.28;
  addMesh(campGroup, new THREE.BoxGeometry(0.84, 0.09, 0.84), darkWoodMaterial, 1.55, 0.78, -1.65).rotation.y = 0.28;
  colliders.push({ kind: 'box', x: camp.x + 1.55, z: camp.z - 1.65, halfX: 0.46, halfZ: 0.46 });
  const propCrate2 = addMesh(campGroup, new THREE.BoxGeometry(0.66, 0.6, 0.66), darkWoodMaterial, -0.4, 0.3, -2.1);
  propCrate2.rotation.y = -0.2;
  colliders.push({ kind: 'box', x: camp.x - 0.4, z: camp.z - 2.1, halfX: 0.38, halfZ: 0.38 });
  addMesh(campGroup, new THREE.CylinderGeometry(0.3, 0.34, 0.78, 10), woodMaterial, 2.25, 0.4, 0.65);
  addMesh(campGroup, new THREE.TorusGeometry(0.32, 0.035, 5, 12), darkWoodMaterial, 2.25, 0.62, 0.65).rotation.x = Math.PI / 2;
  colliders.push({ kind: 'circle', x: camp.x + 2.25, z: camp.z + 0.65, radius: 0.36 });
  // fire ring
  addMesh(campGroup, new THREE.CylinderGeometry(0.62, 0.66, 0.08, 12), darkStoneMaterial, 0.45, 0.045, -0.85);
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.2;
    const stone = addMesh(
      campGroup,
      new THREE.DodecahedronGeometry(0.18 + (i % 2) * 0.04, 0),
      i % 2 === 0 ? stoneMaterial : darkStoneMaterial,
      0.45 + Math.cos(angle) * 0.66,
      0.14,
      -0.85 + Math.sin(angle) * 0.66,
    );
    stone.scale.set(1.1, 0.75, 0.95);
  }
  colliders.push({ kind: 'circle', x: camp.x + 0.45, z: camp.z - 0.85, radius: 0.62 });
  // tattered flag pole
  const flagX = 2.95;
  const flagZ = -1.15;
  addMesh(campGroup, new THREE.CylinderGeometry(0.07, 0.1, 3.9, 6), darkWoodMaterial, flagX, 1.95, flagZ);
  const flag = addMesh(campGroup, new THREE.BoxGeometry(1.35, 0.72, 0.035), clothMaterial, flagX + 0.7, 3.3, flagZ);
  flag.rotation.z = -0.12;
  flag.rotation.y = 0.35;
  colliders.push({ kind: 'circle', x: camp.x + flagX, z: camp.z + flagZ, radius: 0.22 });
  // drying rack
  for (const lx of [-3.9, -2.4]) {
    addMesh(campGroup, new THREE.CylinderGeometry(0.06, 0.07, 1.8, 5), woodMaterial, lx, 0.9, -1.2);
  }
  addMesh(campGroup, new THREE.CylinderGeometry(0.05, 0.05, 1.75, 5), darkWoodMaterial, -3.15, 1.66, -1.2).rotation.z = Math.PI / 2;
  for (const lx of [-3.55, -3.1, -2.7]) {
    addMesh(campGroup, new THREE.BoxGeometry(0.34, 0.62, 0.03), clothMaterial, lx, 1.25, -1.17);
  }
  colliders.push({ kind: 'box', x: camp.x - 3.15, z: camp.z - 1.2, halfX: 0.95, halfZ: 0.22 });

  // ---------- ⑥ 落星台: ruined observation tower with an enterable hollow ring ----------
  const tower = WETLAND_SPOTS.tower;
  const towerBase = ground(tower.x, tower.z);
  const towerGroup = new THREE.Group();
  towerGroup.position.set(tower.x, towerBase, tower.z);
  root.add(towerGroup);
  // Raised floor (walkableHeightAt adds the same 0.18 offset inside radius 3.05).
  addMesh(towerGroup, new THREE.CylinderGeometry(3.05, 3.15, 0.18, 28), paleStoneMaterial, 0, 0.09, 0);
  addMesh(towerGroup, new THREE.CylinderGeometry(2.12, 2.12, 0.2, 24), darkStoneMaterial, 0, 0.1, 0);
  const wallRadius = 2.42;
  const columnCount = 16;
  for (let i = 0; i < columnCount; i += 1) {
    const angle = (i / columnCount) * Math.PI * 2;
    const doorDiff = Math.abs(Math.atan2(Math.sin(angle - Math.PI), Math.cos(angle - Math.PI)));
    if (doorDiff < 0.43) continue; // west-facing doorway gap
    const upperArc = Math.cos(angle - 0.7) > 0.1;
    const rowCount = 3 + (upperArc ? 1 + (i % 3 === 0 ? 1 : 0) : i % 4 === 0 ? 1 : 0);
    const radial = wallRadius + (i % 2 === 0 ? 0.04 : -0.02);
    const bx = Math.cos(angle) * radial;
    const bz = Math.sin(angle) * radial;
    for (let row = 0; row < rowCount; row += 1) {
      const jitter = ((i * 7 + row * 13) % 5 - 2) * 0.025;
      const block = addMesh(
        towerGroup,
        new THREE.BoxGeometry(0.98, 1.12, 0.48 - (row % 2) * 0.05),
        (i + row) % 3 === 0 ? stoneMaterial : row % 2 === 0 ? darkStoneMaterial : paleStoneMaterial,
        bx - Math.cos(angle) * jitter,
        0.18 + 0.56 + row * 1.1,
        bz - Math.sin(angle) * jitter,
      );
      block.rotation.y = -(angle + Math.PI / 2) + ((i + row) % 3 - 1) * 0.025;
      block.rotation.z = ((i * 3 + row) % 4 - 1.5) * 0.012;
    }
    colliders.push({ kind: 'circle', x: tower.x + bx, z: tower.z + bz, radius: 0.5 });
  }
  // broken door lintel across the west gap
  const lintelA = addMesh(towerGroup, new THREE.BoxGeometry(1.35, 0.62, 0.5), darkStoneMaterial, -2.2, 3.42, 0.85);
  lintelA.rotation.z = 0.42;
  lintelA.rotation.y = 0.28;
  // exposed broken timbers
  const beamA = addMesh(towerGroup, new THREE.BoxGeometry(4.1, 0.15, 0.17), darkWoodMaterial, 0.2, 5.86, -0.25);
  beamA.rotation.y = 0.55;
  beamA.rotation.z = 0.08;
  const beamB = addMesh(towerGroup, new THREE.BoxGeometry(3.2, 0.13, 0.15), woodMaterial, -0.35, 4.12, 0.35);
  beamB.rotation.y = -0.7;
  beamB.rotation.z = -0.16;
  const beamC = addMesh(towerGroup, new THREE.BoxGeometry(2.4, 0.13, 0.15), darkWoodMaterial, 0.5, 6.92, 0.15);
  beamC.rotation.y = 1.15;
  beamC.rotation.z = 0.25;
  // interior remnants: inscription slab (lore-tower-plate) and log lectern (lore-tower-page)
  addMesh(towerGroup, new THREE.BoxGeometry(0.95, 0.24, 0.5), darkStoneMaterial, 0.25, 0.3, -1.55);
  const plaque = addMesh(towerGroup, new THREE.BoxGeometry(0.88, 1.2, 0.14), paleStoneMaterial, 0.25, 0.95, -1.62);
  plaque.rotation.x = -0.12;
  for (let row = 0; row < 3; row += 1) {
    addMesh(towerGroup, new THREE.BoxGeometry(0.48, 0.045, 0.03), darkStoneMaterial, 0.25, 1.24 - row * 0.24, -1.5);
  }
  addMesh(towerGroup, new THREE.BoxGeometry(0.55, 0.68, 0.42), darkStoneMaterial, 0.5, 0.52, 0.55);
  const lecternTop = addMesh(towerGroup, new THREE.BoxGeometry(0.72, 0.09, 0.56), stoneMaterial, 0.5, 0.9, 0.55);
  lecternTop.rotation.x = 0.32;
  const page = addMesh(towerGroup, new THREE.BoxGeometry(0.42, 0.03, 0.32), paleStoneMaterial, 0.5, 0.96, 0.55);
  page.rotation.x = 0.32;
  // fallen exterior masonry
  const chunkA = addMesh(towerGroup, new THREE.BoxGeometry(1.1, 0.72, 0.86), stoneMaterial, 3.35, 0.36, -1.15);
  chunkA.rotation.y = 0.4;
  chunkA.rotation.z = 0.12;
  colliders.push({ kind: 'circle', x: tower.x + 3.35, z: tower.z - 1.15, radius: 0.72 });
  const chunkB = addMesh(towerGroup, new THREE.BoxGeometry(0.8, 0.55, 0.68), darkStoneMaterial, 2.85, 0.27, 2.25);
  chunkB.rotation.y = -0.3;
  colliders.push({ kind: 'circle', x: tower.x + 2.85, z: tower.z + 2.25, radius: 0.56 });

  // ---------- ⑦ 西侧苇塘: quiet sandbank marker + small mooring stake ----------
  const west = WETLAND_SPOTS.westPool;
  const westY = ground(west.x, west.z);
  addMesh(root, new THREE.CylinderGeometry(0.16, 0.2, 1.5, 6), darkWoodMaterial, west.x + 1.25, westY + 0.7, west.z - 0.55);
  addMesh(root, new THREE.BoxGeometry(0.5, 0.34, 0.48), stoneMaterial, west.x - 0.6, westY + 0.15, west.z + 0.4);
  bakeStaticGroup(root);
}

function createPlazaPaving(scene: THREE.Scene): void {
  const ground = terrainHeightAt(START_POSITION.x, START_POSITION.z);
  const pavingMaterial = new THREE.MeshStandardMaterial({
    map: createPlazaTexture(),
    roughness: 0.88,
    metalness: 0.05,
    color: new THREE.Color(1.08, 1.06, 1.02),
  });
  const disk = new THREE.Mesh(new THREE.CircleGeometry(4.95, 72), pavingMaterial);
  disk.rotation.x = -Math.PI / 2;
  disk.position.set(START_POSITION.x, ground + 0.022, START_POSITION.z);
  disk.receiveShadow = true;
  disk.castShadow = false;
  disk.name = 'waystation-plaza';
  scene.add(disk);

  const border = new THREE.Mesh(new THREE.RingGeometry(4.95, 5.24, 80), paleStoneMaterial);
  border.rotation.x = -Math.PI / 2;
  border.position.set(START_POSITION.x, ground + 0.019, START_POSITION.z);
  border.receiveShadow = true;
  scene.add(border);

  const outerTrim = new THREE.Mesh(
    new THREE.RingGeometry(5.24, 5.34, 80),
    new THREE.MeshStandardMaterial({
      color: '#b89a62',
      roughness: 0.5,
      metalness: 0.55,
    }),
  );
  outerTrim.rotation.x = -Math.PI / 2;
  outerTrim.position.set(START_POSITION.x, ground + 0.021, START_POSITION.z);
  outerTrim.receiveShadow = true;
  scene.add(outerTrim);
}

export interface StructureDebugState {
  beacons: Record<string, number>;
  gateAwake: number;
  gateUnlock: number;
  gateComplete: number;
  gateReject: number;
}

export interface StructuresSystem {
  beaconVisuals: Map<string, BeaconVisual>;
  setBeaconActivated(id: string, activated: boolean, immediate?: boolean): void;
  setGateCompleted(completed: boolean, immediate?: boolean): void;
  triggerGateReject(): void;
  getGateAwakeLevel(): number;
  getDebugState(): StructureDebugState;
  getBeaconPosition(id: string): THREE.Vector3;
  getGatePosition(): THREE.Vector3;
  update(time: number, dt: number, nightFactor?: number): void;
}

export function createStructures(scene: THREE.Scene, colliders: Collider[]): StructuresSystem {
  const glowTexture = createGlowTexture();
  const runeTexture = createRuneTexture();
  const gateRuneBase = new THREE.Color('#94ead9');
  const gateRejectColor = new THREE.Color('#ff8f70');
  const beaconColorScratch = new THREE.Color();
  const beaconIdleColorScratch = new THREE.Color('#c58a4b');
  const gateBaseScratch = new THREE.Color('#79dcc8');
  const gateWarmScratch = new THREE.Color('#ffcf8c');
  const gateLightScratch = new THREE.Color('#9be8dc');

  createPlazaPaving(scene);
  const pavilionWarmLight = createPavilion(scene, colliders);
  createBridge(scene);
  const observatory = createObservatory(scene, colliders);
  createWetlandStructures(scene, colliders);

  const lanternPositions: [number, number][] = [
    [2.9, 28.5],
    [-2.9, 19.5],
    [3.1, 9.5],
    [-3.1, -5.5],
    [3.0, -18.0],
  ];
  const stoneLanternLights: THREE.PointLight[] = [];
  lanternPositions.forEach(([x, z], index) => {
    const post = createStoneLantern(index < 2 ? stoneLanternLights : undefined);
    post.position.set(x, terrainHeightAt(x, z), z);
    post.scale.setScalar(0.88);
    bakeStaticGroup(post);
    scene.add(post);
    colliders.push({ kind: 'circle', x, z, radius: 0.25 });
  });

  const beaconVisuals = new Map<string, BeaconVisual>();
  for (const definition of BEACONS) {
    beaconVisuals.set(
      definition.id,
      createBeaconVisual(definition, scene, colliders, glowTexture, runeTexture),
    );
  }
  // Only the three legacy beacons feed the Astral Gate; the fourth wetland
  // beacon is independent exploration content.
  const gateBeacons = BEACONS.filter((beacon) => GATE_BEACON_IDS.includes(beacon.id));
  const gate = createGateVisual(scene, colliders, glowTexture, runeTexture);

  const getBeaconPosition = (id: string): THREE.Vector3 => {
    const beacon = BEACONS.find((entry) => entry.id === id);
    if (!beacon) throw new Error(`Unknown beacon: ${id}`);
    return new THREE.Vector3(beacon.x, terrainHeightAt(beacon.x, beacon.z) + 0.3, beacon.z);
  };

  return {
    beaconVisuals,
    setBeaconActivated(id, activated, immediate = false) {
      const visual = beaconVisuals.get(id);
      if (!visual) return;
      visual.target = activated ? 1 : 0;
      if (immediate) visual.level = visual.target;

      if (isGateBeaconId(id)) {
        const beaconIndex = gateBeacons.findIndex((beacon) => beacon.id === id);
        const node = gate.nodes[beaconIndex];
        if (node) {
          node.target = activated ? 1 : 0;
          if (immediate) node.level = node.target;
        }
      }
      // Only the three legacy gate beacons feed the Astral Gate; the 4th
      // wetland beacon is independent exploration content.
      const activatedGateCount = gateBeacons.filter(
        (beacon) => (beaconVisuals.get(beacon.id)?.target ?? 0) > 0.5,
      ).length;
      gate.unlockTarget =
        activatedGateCount === GATE_BEACON_COUNT
          ? 1
          : (activatedGateCount / GATE_BEACON_COUNT) * 0.35;
    },
    setGateCompleted(completed, immediate = false) {
      gate.completeTarget = completed ? 1 : 0;
      if (immediate) gate.completeLevel = gate.completeTarget;
      gate.unlockTarget = Math.max(gate.unlockTarget, completed ? 1 : 0);
      if (immediate) gate.unlockLevel = gate.unlockTarget;
    },
    triggerGateReject() {
      gate.reject = 1;
    },
    getGateAwakeLevel() {
      return Math.min(1, gate.unlockLevel * 0.5 + gate.completeLevel);
    },
    getDebugState() {
      const beacons: Record<string, number> = {};
      for (const [id, visual] of beaconVisuals) beacons[id] = visual.level;
      return {
        beacons,
        gateAwake: Math.min(1, gate.unlockLevel * 0.5 + gate.completeLevel),
        gateUnlock: gate.unlockLevel,
        gateComplete: gate.completeLevel,
        gateReject: gate.reject,
      };
    },
    getBeaconPosition,
    getGatePosition() {
      return new THREE.Vector3(ASTRAL_GATE.x, terrainHeightAt(ASTRAL_GATE.x, ASTRAL_GATE.z) + 0.5, ASTRAL_GATE.z);
    },
    update(time, dt, nightFactor = 0.55) {
      const lamp = Math.max(0, Math.min(1, nightFactor));
      lanternMaterial.emissiveIntensity = lerp(0.42, 3.1, lamp);
      pavilionWarmLight.intensity = lerp(2.4, 15, lamp);
      for (const light of stoneLanternLights) if (light) light.intensity = lamp * 5.2;
      observatory.update(time);

      for (const visual of beaconVisuals.values()) {
        visual.level = damp(visual.level, visual.target, 2.8, dt);
        const active = visual.level;
        const color = beaconColorScratch.setHex(visual.definition.color);
        const idleColor = beaconIdleColorScratch;

        visual.crystal.position.y = 2.75 + Math.sin(time * 1.4 + visual.phase) * 0.16;
        visual.crystal.rotation.y = time * (0.35 + active * 0.5);
        visual.crystal.rotation.z = Math.sin(time * 0.8 + visual.phase) * 0.1;
        visual.crystalMaterial.color.copy(idleColor).lerp(color, active * 0.65);
        visual.crystalMaterial.emissive.copy(idleColor).lerp(color, active);
        visual.crystalMaterial.emissiveIntensity = lerp(0.45, 3.4, active) + Math.sin(time * 3 + visual.phase) * 0.15 * active;

        visual.halo.position.y = visual.crystal.position.y;
        visual.haloMaterial.opacity = lerp(0.1, 0.4, active);
        visual.halo.scale.setScalar(lerp(3.2, 4.8, active));
        visual.haloMaterial.color.copy(color);

        visual.beamMaterial.uniforms.time!.value = time;
        visual.beamMaterial.uniforms.intensity!.value = active * 0.52;
        visual.beam.scale.set(lerp(0.55, 1, active), 1, lerp(0.55, 1, active));
        visual.beam.visible = active > 0.015;

        visual.runeMaterial.opacity = lerp(0.14, 0.5, active);
        visual.runeMaterial.color.copy(color);
        visual.light.intensity = active * 15;
        visual.light.color.copy(color);

        visual.orbitRing.rotation.x = time * 0.42 + visual.phase;
        visual.orbitRing.rotation.y = time * 0.28;
        visual.orbitRingTwo.rotation.z = -time * 0.3 + visual.phase;
        visual.orbitRingTwo.rotation.y = time * 0.18;
      }

      gate.unlockLevel = damp(gate.unlockLevel, gate.unlockTarget, 1.6, dt);
      gate.completeLevel = damp(gate.completeLevel, gate.completeTarget, 1.2, dt);

      for (const node of gate.nodes) {
        node.level = damp(node.level, node.target, 2.4, dt);
        node.mesh.rotation.y = time * (0.4 + node.level * 0.7);
        node.mesh.position.y += 0;
        node.material.emissiveIntensity = lerp(0.05, 3.4, node.level);
        node.material.color.setRGB(
          lerp(0.36, 0.8, node.level),
          lerp(0.34, 0.9, node.level),
          lerp(0.28, 0.8, node.level),
          THREE.SRGBColorSpace,
        );
      }

      const portalActive = gate.unlockLevel * 0.18 + gate.completeLevel * 0.46;
      gate.reject = damp(gate.reject, 0, 4.2, dt);
      gate.portalMaterial.uniforms.time!.value = time;
      gate.portalMaterial.uniforms.gatePower!.value = portalActive;
      gate.runeMaterial.opacity = 0.16 + gate.unlockLevel * 0.16 + gate.completeLevel * 0.2;
      gate.runeMaterial.color.copy(gateRuneBase).lerp(gateRejectColor, gate.reject);
      gate.ringMaterial.emissiveIntensity = 0.045 + gate.unlockLevel * 0.5 + gate.completeLevel * 0.7;
      gate.ringMaterial.emissive.copy(gateBaseScratch).lerp(gateRejectColor, gate.reject * 0.8);
      gate.innerRingMaterial.emissiveIntensity = 0.04 + gate.unlockLevel * 0.34 + gate.completeLevel * 0.5;
      gate.innerRingMaterial.emissive.copy(gateWarmScratch).lerp(gateRejectColor, gate.reject * 0.5);
      gate.light.intensity = gate.unlockLevel * 8 + gate.completeLevel * 15;
      gate.light.color.copy(gateLightScratch).lerp(gateRejectColor, gate.reject * 0.75);
      gate.haloMaterial.opacity = gate.completeLevel * 0.24 + gate.unlockLevel * 0.09;
      gate.halo.scale.setScalar(8 + gate.completeLevel * 2);

      gate.root.position.x = ASTRAL_GATE.x + Math.sin(time * 48) * 0.055 * gate.reject;
      gate.root.position.z = ASTRAL_GATE.z + Math.cos(time * 43) * 0.03 * gate.reject;
      gate.root.rotation.y = Math.sin(time * 0.18) * 0.008;
    },
  };
}