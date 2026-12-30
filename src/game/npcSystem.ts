import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import type { Collider } from '../core/collision';
import type { EcsWorld } from '../core/ecs';
import { terrainHeightAt } from './terrain';
import {
  NPC_DEFINITIONS,
  NPC_BY_ID,
  getNpcPose,
  type NpcActivity,
  type NpcDefinition,
  type NpcId,
} from './npcData';
import type { TimePhase } from './worldTime';
import { bakeStaticGroup } from './renderBatch';
import { createLodEnvelope, nextHysteresisVisibility, type LodEnvelope, type VisibilityHysteresis } from './lod';
import { createShadowLodController, type ShadowLodController } from './lodScene';
import type { NpcSkin } from './npcAsset';

/** NPCs stay visible up to 60 m once shown and reappear within 50 m (KI-32 hysteresis). */
export const NPC_LOD_HYSTERESIS: VisibilityHysteresis = { showDistance: 50, hideDistance: 60 };
export const NPC_SHADOW_LOD = { fullUntil: 32, reducedUntil: 46, hysteresis: 0 };

interface NpcLodState {
  envelope: LodEnvelope;
  wantedVisible: boolean;
  shadowLod: ShadowLodController;
}

export interface NpcSnapshot {
  id: NpcId;
  name: string;
  role: string;
  epithet: string;
  x: number;
  z: number;
  yaw: number;
  activity: NpcActivity;
  activityLabel: string;
  phase: TimePhase;
  moving: boolean;
  interactRadius: number;
  entityId: number;
}

export interface NpcSystem {
  update(
    dt: number,
    minuteOfDay: number,
    playerX: number,
    playerZ: number,
    nightFactor: number,
    simulationActive: boolean,
    weatherKind?: string,
  ): void;
  snapToSchedule(minuteOfDay: number): void;
  setTalkingNpc(id: NpcId | null): void;
  getNpcs(): NpcSnapshot[];
  getNpc(id: NpcId): NpcSnapshot | null;
  getNearest(playerX: number, playerZ: number): NpcSnapshot | null;
  getColliders(): Collider[];
  getEcsEntityIds(): number[];
  /**
   * Phase 06-B: mount/detach a rigged GLB skin for one NPC. Pass
   * `{ dispose: false }` when the caller owns the handle (mode switches).
   */
  attachSkin(id: NpcId, skin: NpcSkin | null, options?: { dispose?: boolean }): void;
  getSkinStates(): Array<{
    id: NpcId;
    mode: 'glb' | 'procedural';
    activeClip: string;
  }>;
  /** Phase 05-A: QA/debug view of LOD state for automated hysteresis checks. */
  /** Phase 10-C: read-only liveliness state for QA/debug. */
  getLivelinessState(): Array<{
    id: NpcId;
    activity: NpcActivity;
    greetTimer: number;
    greetCooldown: number;
    nearPlayer: boolean;
    weatherKind: string;
  }>;
  getLodStates(): Array<{
    id: NpcId;
    visible: boolean;
    scale: number;
    wantedVisible: boolean;
    shadowTier: 'full' | 'reduced' | 'hidden';
  }>;
}

interface NpcRuntime {
  def: NpcDefinition;
  entityId: number;
  root: THREE.Group;
  rig: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  lanternMaterial: THREE.MeshStandardMaterial | null;
  accentMaterial: THREE.MeshStandardMaterial;
  collider: Collider & { kind: 'circle' };
  x: number;
  z: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  activity: NpcActivity;
  activityLabel: string;
  phase: TimePhase;
  moving: boolean;
  walkPhase: number;
  idlePhase: number;
  /** Phase 06-B external GLB skin (null → procedural model). */
  skin: NpcSkin | null;
  turnTimer: number;
  lod: NpcLodState;
  greetTimer: number;
  greetCooldown: number;
  nearPlayer: boolean;
  greetedApproach: boolean;
  gesturePhase: number;
}

function shadowMesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = castShadow;
  mesh.userData.noBake = true;
  return mesh;
}

function createNpcModel(def: NpcDefinition): {
  root: THREE.Group;
  rig: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  lanternMaterial: THREE.MeshStandardMaterial | null;
  accentMaterial: THREE.MeshStandardMaterial;
} {
  const palette = def.palette;
  const robeMaterial = new THREE.MeshStandardMaterial({ color: palette.robe, roughness: 0.86, metalness: 0.04 });
  const trimMaterial = new THREE.MeshStandardMaterial({ color: palette.trim, roughness: 0.55, metalness: 0.28 });
  const skinMaterial = new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.72 });
  const hairMaterial = new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.88 });
  const darkMaterial = new THREE.MeshStandardMaterial({ color: '#20252b', roughness: 0.9 });
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: palette.accent,
    emissive: palette.accent,
    emissiveIntensity: 1.2,
    roughness: 0.4,
  });

  const root = new THREE.Group();
  root.name = `npc-${def.id}`;
  const rig = new THREE.Group();
  root.add(rig);

  const makeLeg = (side: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.125, 0.66, 0);
    const leg = shadowMesh(new THREE.CylinderGeometry(0.11, 0.1, 0.62, 7), darkMaterial);
    leg.position.y = -0.31;
    pivot.add(leg);
    const boot = shadowMesh(new THREE.BoxGeometry(0.2, 0.15, 0.3), trimMaterial, false);
    boot.position.set(0, -0.58, 0.05);
    pivot.add(boot);
    rig.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Layered robe silhouette.
  const skirt = shadowMesh(new THREE.CylinderGeometry(0.27, 0.37, 0.72, 9), robeMaterial);
  skirt.position.y = 0.93;
  rig.add(skirt);
  const hem = shadowMesh(new THREE.TorusGeometry(0.34, 0.035, 6, 12), trimMaterial, false);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.58;
  rig.add(hem);
  const torso = shadowMesh(new THREE.CylinderGeometry(0.24, 0.28, 0.48, 9), robeMaterial);
  torso.position.y = 1.48;
  rig.add(torso);
  const belt = shadowMesh(new THREE.CylinderGeometry(0.285, 0.285, 0.075, 9), trimMaterial, false);
  belt.position.y = 1.24;
  rig.add(belt);
  const clasp = shadowMesh(new THREE.OctahedronGeometry(0.075, 0), accentMaterial, false);
  clasp.position.set(0, 1.47, 0.255);
  rig.add(clasp);
  const shoulderMantle = shadowMesh(new THREE.CylinderGeometry(0.2, 0.36, 0.22, 9), robeMaterial);
  shoulderMantle.position.y = 1.67;
  rig.add(shoulderMantle);

  const makeArm = (side: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.33, 1.58, 0);
    const arm = shadowMesh(new THREE.CylinderGeometry(0.07, 0.06, 0.56, 7), robeMaterial);
    arm.position.y = -0.26;
    pivot.add(arm);
    const cuff = shadowMesh(new THREE.CylinderGeometry(0.072, 0.072, 0.07, 7), trimMaterial, false);
    cuff.position.y = -0.5;
    pivot.add(cuff);
    const hand = shadowMesh(new THREE.SphereGeometry(0.065, 7, 6), skinMaterial, false);
    hand.position.y = -0.57;
    pivot.add(hand);
    rig.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const head = new THREE.Group();
  head.position.y = 1.9;
  const skull = shadowMesh(new THREE.SphereGeometry(0.185, 12, 10), skinMaterial);
  head.add(skull);
  const faceShade = shadowMesh(new THREE.SphereGeometry(0.19, 10, 8), hairMaterial, false);
  faceShade.scale.set(1.03, 0.66, 1.02);
  faceShade.position.set(0, 0.09, -0.035);
  head.add(faceShade);

  let lanternMaterial: THREE.MeshStandardMaterial | null = null;

  if (def.id === 'keeper') {
    // Wide watcher hat with a warm band.
    const brim = shadowMesh(new THREE.CylinderGeometry(0.36, 0.39, 0.045, 12), hairMaterial);
    brim.position.y = 0.16;
    head.add(brim);
    const crown = shadowMesh(new THREE.CylinderGeometry(0.18, 0.25, 0.2, 12), robeMaterial);
    crown.position.y = 0.27;
    head.add(crown);
    const band = shadowMesh(new THREE.CylinderGeometry(0.235, 0.25, 0.05, 12), trimMaterial, false);
    band.position.y = 0.19;
    head.add(band);
    // Staff planted at the right hand.
    const staff = shadowMesh(new THREE.CylinderGeometry(0.032, 0.042, 1.72, 6), darkMaterial);
    staff.position.set(0.08, -0.35, 0.06);
    rightArm.add(staff);
    const staffStar = shadowMesh(new THREE.OctahedronGeometry(0.085, 0), accentMaterial, false);
    staffStar.position.set(0.08, 0.53, 0.06);
    rightArm.add(staffStar);
  } else if (def.id === 'artisan') {
    // Hair bun + goggles + leather apron.
    const bun = shadowMesh(new THREE.SphereGeometry(0.11, 8, 7), hairMaterial);
    bun.position.set(0, 0.2, -0.08);
    head.add(bun);
    const band = shadowMesh(new THREE.TorusGeometry(0.185, 0.032, 6, 12), trimMaterial, false);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.06;
    head.add(band);
    for (const side of [-0.075, 0.075]) {
      const lens = shadowMesh(new THREE.TorusGeometry(0.055, 0.017, 6, 10), trimMaterial, false);
      lens.position.set(side, 0.065, 0.175);
      head.add(lens);
    }
    const apron = shadowMesh(new THREE.BoxGeometry(0.36, 0.64, 0.045), trimMaterial, false);
    apron.position.set(0, 1.08, 0.29);
    rig.add(apron);
    const toolRoll = shadowMesh(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 7), darkMaterial, false);
    toolRoll.rotation.z = Math.PI / 2;
    toolRoll.position.set(0, 1.27, -0.27);
    rig.add(toolRoll);
  } else {
    // Ranger hood, scarf and handheld lantern.
    const hood = shadowMesh(new THREE.SphereGeometry(0.225, 10, 8), robeMaterial, false);
    hood.scale.set(1.02, 1.02, 1.1);
    hood.position.set(0, 0.07, -0.05);
    head.add(hood);
    const cowl = shadowMesh(new THREE.ConeGeometry(0.24, 0.32, 9), robeMaterial, false);
    cowl.position.set(0, 0.17, -0.12);
    cowl.rotation.x = -0.32;
    head.add(cowl);
    const scarf = shadowMesh(new THREE.TorusGeometry(0.21, 0.055, 6, 12), trimMaterial, false);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.77;
    rig.add(scarf);
    const pole = shadowMesh(new THREE.CylinderGeometry(0.026, 0.032, 0.9, 6), darkMaterial, false);
    pole.position.set(0.07, -0.48, 0.1);
    rightArm.add(pole);
    lanternMaterial = new THREE.MeshStandardMaterial({
      color: '#ffe0a6',
      emissive: '#ffb65f',
      emissiveIntensity: 1.8,
      roughness: 0.3,
    });
    const lamp = shadowMesh(new THREE.CylinderGeometry(0.12, 0.14, 0.26, 8), lanternMaterial, false);
    lamp.position.set(0.07, -0.92, 0.1);
    rightArm.add(lamp);
    const lampCap = shadowMesh(new THREE.ConeGeometry(0.16, 0.12, 8), trimMaterial, false);
    lampCap.position.set(0.07, -0.75, 0.1);
    rightArm.add(lampCap);
  }

  // Phase 03-D (D4)：按刚体部件合批（头、双臂、双腿各自为一个刚体；静态躯干直接挂在 rig 上）。
  // 每个部件内部仍保留原材质与阴影标志，动画只旋转枢轴 Group，不改变外观。
  bakeStaticGroup(head);
  bakeStaticGroup(leftArm);
  bakeStaticGroup(rightArm);
  bakeStaticGroup(leftLeg);
  bakeStaticGroup(rightLeg);
  bakeStaticGroup(rig, { directOnly: true });
  rig.add(head);

  return {
    root,
    rig,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    lanternMaterial,
    accentMaterial,
  };
}

export function createNpcSystem(
  scene: THREE.Scene,
  colliders: Collider[],
  ecs: EcsWorld,
): NpcSystem {
  const runtimes: NpcRuntime[] = [];
  let talkingNpcId: NpcId | null = null;

  for (const def of NPC_DEFINITIONS) {
    const model = createNpcModel(def);
    scene.add(model.root);
    const collider: Collider & { kind: 'circle' } = {
      kind: 'circle',
      x: 0,
      z: 0,
      radius: 0.42,
    };
    colliders.push(collider);
    const entityId = ecs.createEntity();
    ecs.addComponent(entityId, 'transform', { x: 0, y: 0, z: 0, yaw: 0 });
    ecs.addComponent(entityId, 'npc', { id: def.id, name: def.name, role: def.role });
    ecs.addComponent(entityId, 'schedule', { activity: 'idle', label: '', phase: 'day' });
    const runtime: NpcRuntime = {
      def,
      entityId,
      ...model,
      collider,
      x: 0,
      z: 0,
      yaw: 0,
      targetX: 0,
      targetZ: 0,
      activity: 'idle',
      activityLabel: '',
      phase: 'day',
      moving: false,
      walkPhase: 0,
      idlePhase: runtimes.length * 1.7 + 0.4,
      skin: null,
      turnTimer: 0,
      lod: {
        envelope: createLodEnvelope(),
        wantedVisible: true,
        shadowLod: createShadowLodController(model.root, NPC_SHADOW_LOD),
      },
      greetTimer: 0,
      greetCooldown: 1.5,
      nearPlayer: false,
      greetedApproach: false,
      gesturePhase: runtimes.length * 1.7,
    };
    runtimes.push(runtime);
  }

  function applyPose(runtime: NpcRuntime, minuteOfDay: number, snap: boolean, dt = 0): void {
    const pose = getNpcPose(runtime.def, minuteOfDay);
    runtime.targetX = pose.x;
    runtime.targetZ = pose.z;
    runtime.activity = pose.activity;
    runtime.activityLabel = pose.label;
    runtime.phase = pose.phase;

    const dx = runtime.targetX - runtime.x;
    const dz = runtime.targetZ - runtime.z;
    const dist = Math.hypot(dx, dz);
    const talking = talkingNpcId === runtime.def.id;
    const previousYaw = runtime.yaw;
    const distToPlayer = Math.hypot(playerX - runtime.x, playerZ - runtime.z);
    const playerInRange = distToPlayer < 4.6;

    if (snap) {
      runtime.x = runtime.targetX;
      runtime.z = runtime.targetZ;
      runtime.yaw = Math.atan2(dx, dz);
      runtime.moving = false;
    } else if (dt > 0 && !talking && dist > 0.08) {
      const step = Math.min(dist, runtime.def.moveSpeed * dt);
      runtime.x += (dx / dist) * step;
      runtime.z += (dz / dist) * step;
      runtime.moving = true;
      runtime.yaw = damp(runtime.yaw, Math.atan2(dx, dz), 8, dt);
      runtime.walkPhase += dt * runtime.def.moveSpeed * 4.1;
    } else {
      runtime.moving = false;
    }

    if (!snap && dt > 0 && talking && talkingNpcId) {
      // Face the player while speaking; the app passes the player position
      // through the closure below.
      const toPlayerYaw = Math.atan2(playerX - runtime.x, playerZ - runtime.z);
      runtime.yaw = damp(runtime.yaw, toPlayerYaw, 9, dt);
    }

    // Phase 10-C: low-frequency daily-life gestures and a gentle greeting when
    // the player walks into range. Purely visual; never edits schedule/labels.
    if (!snap && dt > 0) {
      runtime.greetTimer = Math.max(0, runtime.greetTimer - dt);
      runtime.greetCooldown = Math.max(0, runtime.greetCooldown - dt);
      if (!talking && playerInRange && !runtime.greetedApproach && runtime.greetCooldown <= 0) {
        runtime.greetTimer = 1.5;
        runtime.greetCooldown = 11;
        runtime.greetedApproach = true;
      }
      if (!playerInRange) runtime.greetedApproach = false;
      runtime.nearPlayer = playerInRange;
      if (!talking && !runtime.moving && distToPlayer > 0.4 && distToPlayer < 4.6) {
        const toPlayerYaw = Math.atan2(playerX - runtime.x, playerZ - runtime.z);
        // Partial, slow head/body acknowledgement while keeping the scheduled stance.
        runtime.yaw = damp(runtime.yaw, toPlayerYaw, 1.1, dt);
      }
    }

    // Phase 06-B: drive the optional GLB skin's Turn clip from actual facing change.
    let yawDelta = runtime.yaw - previousYaw;
    if (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    if (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    const yawRate = !snap && dt > 0 ? Math.abs(yawDelta) / dt : 0;
    if (!talking && !runtime.moving && yawRate > 0.6) {
      runtime.turnTimer = Math.min(0.85, runtime.turnTimer + dt);
    } else {
      runtime.turnTimer = Math.max(0, runtime.turnTimer - dt * 2.4);
    }

    const groundY = terrainHeightAt(runtime.x, runtime.z);
    runtime.root.position.set(runtime.x, groundY, runtime.z);
    runtime.root.rotation.y = runtime.yaw;

    const bob = runtime.moving
      ? Math.abs(Math.sin(runtime.walkPhase)) * 0.045
      : Math.sin(idlePhaseClock * 1.35 + runtime.idlePhase) * 0.012;
    runtime.rig.position.y = bob;
    runtime.head.rotation.x = talking
      ? Math.sin(idlePhaseClock * 2.1 + runtime.idlePhase) * 0.035
      : Math.sin(idlePhaseClock * 0.8 + runtime.idlePhase) * 0.015;

    const swing = runtime.moving ? Math.sin(runtime.walkPhase) * 0.55 : 0;
    // Phase 10-C: activity-specific ambient gestures (work hands, rest breathing,
    // occasional stretch) plus proximity greeting raise.
    const gestureClock = idlePhaseClock * 1.0 + runtime.gesturePhase;
    let rightGesture = 0;
    let leftGesture = 0;
    if (!runtime.moving) {
      if (runtime.activity === 'work') {
        leftGesture = Math.sin(gestureClock * 2.7) * 0.2 - 0.35;
        rightGesture = Math.sin(gestureClock * 2.7 + 1.1) * 0.26 - 0.42;
      } else if (runtime.activity === 'rest') {
        const breathe = Math.sin(gestureClock * 0.7) * 0.04;
        leftGesture = -0.16 + breathe;
        rightGesture = -0.12 - breathe;
        // Low-frequency, brief shoulder/arm stretch while resting.
        const stretch = Math.max(0, Math.sin(gestureClock * 0.16 - 0.6) - 0.94) * 7.5;
        rightGesture -= stretch * 0.9;
      }
    }
    const greetProgress = runtime.greetTimer > 0 ? 1 - runtime.greetTimer / 1.5 : 0;
    const greetEnvelope = runtime.greetTimer > 0 ? Math.sin(Math.min(1, Math.max(0, greetProgress)) * Math.PI) : 0;
    const greetWave = greetEnvelope * (0.9 + Math.sin(idlePhaseClock * 9.0) * 0.14);
    runtime.leftLeg.rotation.x = swing;
    runtime.rightLeg.rotation.x = -swing;
    runtime.leftArm.rotation.x = -swing * 0.62 + leftGesture;
    runtime.rightArm.rotation.x =
      (runtime.def.id === 'ranger' ? swing * 0.24 - 0.22 : swing * 0.62) + rightGesture - greetWave * 1.25;
    runtime.rightArm.rotation.z = greetWave * -0.32;
    // Phase 10-C: weather posture reaction (lightweight, presentation only).
    const lean = currentWeatherKind === 'cold-wind' || currentWeatherKind === 'salt-dust' ? 0.035 : 0;
    runtime.rig.rotation.x = lean;
    runtime.head.rotation.x += lean * 0.6;

    runtime.collider.x = runtime.x;
    runtime.collider.z = runtime.z;

    ecs.addComponent(runtime.entityId, 'transform', {
      x: runtime.x,
      y: groundY,
      z: runtime.z,
      yaw: runtime.yaw,
    });
    ecs.addComponent(runtime.entityId, 'schedule', {
      activity: runtime.activity,
      label: runtime.activityLabel,
      phase: runtime.phase,
    });
  }

  let idlePhaseClock = 0;
  let playerX = 0;
  let playerZ = 0;
  let currentWeatherKind = 'calm';

  const system: NpcSystem = {
    update(dt, minuteOfDay, px, pz, nightFactor, simulationActive, weatherKind) {
      playerX = px;
      playerZ = pz;
      currentWeatherKind = weatherKind ?? 'calm';
      idlePhaseClock += dt;
      for (const runtime of runtimes) {
        applyPose(runtime, minuteOfDay, false, simulationActive ? dt : 0);
        // Phase 05-A LOD (KI-32): hysteresis + smooth scale envelope + shadow tiering
        // replace the hard 58 m visibility cut; schedules and interaction logic keep running.
        const lodDistance = Math.hypot(runtime.x - px, runtime.z - pz);
        runtime.lod.wantedVisible = nextHysteresisVisibility(
          runtime.lod.wantedVisible,
          lodDistance,
          NPC_LOD_HYSTERESIS,
        );
        const showNpc = runtime.lod.envelope.update(dt, runtime.lod.wantedVisible);
        runtime.root.visible = showNpc;
        if (showNpc) {
          runtime.root.scale.setScalar(runtime.lod.envelope.scale);
          runtime.lod.shadowLod.update(lodDistance);
        }
        if (runtime.lanternMaterial) {
          runtime.lanternMaterial.emissiveIntensity = 0.7 + clamp(nightFactor, 0, 1) * 2.8;
        }
        runtime.accentMaterial.emissiveIntensity = 0.75 + Math.sin(idlePhaseClock * 1.8 + runtime.idlePhase) * 0.25;
        if (runtime.skin && showNpc) {
          runtime.skin.update({
            dt,
            time: idlePhaseClock,
            moving: runtime.moving,
            talking: talkingNpcId === runtime.def.id,
            activity: runtime.activity,
            turnTimer: runtime.turnTimer,
            speedNorm: runtime.def.moveSpeed / 1.45,
            nightFactor: clamp(nightFactor, 0, 1),
          });
        }}
    },
    snapToSchedule(minuteOfDay) {
      for (const runtime of runtimes) {
        const previousX = runtime.x;
        const previousZ = runtime.z;
        runtime.x = previousX;
        runtime.z = previousZ;
        const pose = getNpcPose(runtime.def, minuteOfDay);
        const dx = pose.x - runtime.x;
        const dz = pose.z - runtime.z;
        applyPose(runtime, minuteOfDay, true, 0);
        runtime.yaw = Math.atan2(dx, dz);
        runtime.root.rotation.y = runtime.yaw;
        runtime.turnTimer = 0;
      }
    },
    setTalkingNpc(id) {
      talkingNpcId = id;
    },
    getNpcs() {
      return runtimes.map((runtime) => ({
        id: runtime.def.id,
        name: runtime.def.name,
        role: runtime.def.role,
        epithet: runtime.def.epithet,
        x: runtime.x,
        z: runtime.z,
        yaw: runtime.yaw,
        activity: runtime.activity,
        activityLabel: runtime.activityLabel,
        phase: runtime.phase,
        moving: runtime.moving,
        interactRadius: runtime.def.interactRadius,
        entityId: runtime.entityId,
      }));
    },
    getLivelinessState() {
      return runtimes.map((runtime) => ({
        id: runtime.def.id,
        activity: runtime.activity,
        greetTimer: Math.round(runtime.greetTimer * 100) / 100,
        greetCooldown: Math.round(runtime.greetCooldown * 100) / 100,
        nearPlayer: runtime.nearPlayer,
        weatherKind: currentWeatherKind,
      }));
    },
    getNpc(id) {
      const runtime = runtimes.find((entry) => entry.def.id === id);
      if (!runtime) return null;
      return {
        id: runtime.def.id,
        name: runtime.def.name,
        role: runtime.def.role,
        epithet: runtime.def.epithet,
        x: runtime.x,
        z: runtime.z,
        yaw: runtime.yaw,
        activity: runtime.activity,
        activityLabel: runtime.activityLabel,
        phase: runtime.phase,
        moving: runtime.moving,
        interactRadius: runtime.def.interactRadius,
        entityId: runtime.entityId,
      };
    },
    getNearest(px, pz) {
      let best: NpcSnapshot | null = null;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (const runtime of runtimes) {
        const distance = Math.hypot(px - runtime.x, pz - runtime.z);
        if (distance <= runtime.def.interactRadius && distance < bestDistance) {
          bestDistance = distance;
          best = system.getNpc(runtime.def.id);
        }
      }
      return best;
    },
    getColliders() {
      return runtimes.map((runtime) => runtime.collider);
    },
    getEcsEntityIds() {
      return runtimes.map((runtime) => runtime.entityId);
    },
    attachSkin(id, skin, options) {
      const runtime = runtimes.find((entry) => entry.def.id === id);
      if (!runtime || runtime.skin === skin) return;
      if (runtime.skin) {
        runtime.root.remove(runtime.skin.root);
        if (options?.dispose !== false) runtime.skin.dispose();
        runtime.skin = null;
      }
      runtime.turnTimer = 0;
      if (skin) {
        runtime.skin = skin;
        runtime.root.add(skin.root);
        runtime.rig.visible = false;
      } else {
        runtime.rig.visible = true;
      }
      // Rebuild shadow tiering over the active visual only; dispose() restores
      // castShadow on old procedural meshes before they are dropped.
      runtime.lod.shadowLod.dispose();
      runtime.lod.shadowLod = createShadowLodController(runtime.root, NPC_SHADOW_LOD);
    },
    getSkinStates() {
      return runtimes.map((runtime) => ({
        id: runtime.def.id,
        mode: runtime.skin ? 'glb' as const : 'procedural' as const,
        activeClip:
          runtime.skin && 'activeClip' in runtime.skin
            ? String((runtime.skin as NpcSkin & { activeClip?: string }).activeClip ?? 'none')
            : 'procedural',
      }));
    },
    getLodStates() {
      return runtimes.map((runtime) => ({
        id: runtime.def.id,
        visible: runtime.root.visible,
        scale: runtime.lod.envelope.scale,
        wantedVisible: runtime.lod.wantedVisible,
        shadowTier: runtime.lod.shadowLod.tier,
      }));
    },
  };

  return system;
}

export function getNpcDefinition(id: NpcId): NpcDefinition {
  return NPC_BY_ID[id];
}