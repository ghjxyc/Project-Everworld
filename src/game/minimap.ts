import {
  ASTRAL_GATE,
  BEACONS,
  BRIDGE,
  FROSTVEIL_PATH,
  FROSTVEIL_SPOTS,
  OBSERVATORY,
  PATHS,
  PAVILION,
  START_POSITION,
  WATER_LEVEL,
  WETLAND_DECKS,
  WETLAND_SPOTS,
} from './config';
import {
  MAX_WADE_DEPTH,
  terrainColorAt,
  terrainHeightAt,
  terrainSlopeAt,
  waterDepthAt,
} from './terrain';

export interface MinimapState {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cameraYaw: number;
  activated: Set<string>;
  gateCompleted: boolean;
  objectiveX: number | null;
  objectiveZ: number | null;
}

export interface Minimap {
  draw(state: MinimapState, time: number): void;
}

const MAP_SIZE = 320;
const MAP_RADIUS_WORLD = 226;
const MAP_CENTER_Z = -28;

type LandmarkKind = 'pavilion' | 'observatory' | 'gate' | 'ferry' | 'tower' | 'camp' | 'entry';

export function isMinimapRevealed(x: number, z: number): boolean {
  return Math.hypot(x, z) <= 74 ||
    (Math.abs(x) <= 54 && z >= 54 && z <= 128) ||
    (Math.abs(x) <= 60 && z <= -52 && z >= -198);
}

/** Unified minimap water class: thresholds match movement collision exactly. */
export function classifyMinimapWater(x: number, z: number): 'dry' | 'shallow' | 'deep' {
  const depth = waterDepthAt(x, z);
  if (depth <= 0) return 'dry';
  return depth > MAX_WADE_DEPTH ? 'deep' : 'shallow';
}

/** Returns the baked minimap colour for a world point, or null outside the revealed area. */
export function sampleMinimapColor(x: number, z: number): [number, number, number, number] | null {
  if (!isMinimapRevealed(x, z)) return null;
  const height = terrainHeightAt(x, z);
  const slope = terrainSlopeAt(x, z);
  const [r, g, b] = terrainColorAt(x, z, height, slope);
  let red = Math.pow(r, 1 / 1.7) * 255;
  let green = Math.pow(g, 1 / 1.7) * 255;
  let blue = Math.pow(b, 1 / 1.7) * 255;

  // Unified water depth: same walkable height & threshold as movement/collision.
  const depth = waterDepthAt(x, z);
  if (depth > 0) {
    const wadeT = Math.max(0, Math.min(1, depth / MAX_WADE_DEPTH));
    red = 126 + (62 - 126) * wadeT;
    green = 172 + (104 - 172) * wadeT;
    blue = 168 + (112 - 168) * wadeT;
    if (depth > MAX_WADE_DEPTH) {
      const over = Math.min(1, (depth - MAX_WADE_DEPTH) / 0.55);
      red += (42 - red) * over * 0.85;
      green += (70 - green) * over * 0.85;
      blue += (82 - blue) * over * 0.85;
    }
  } else if (height < WATER_LEVEL + 0.26) {
    red = red * 0.58 + 166 * 0.42;
    green = green * 0.58 + 143 * 0.42;
    blue = blue * 0.58 + 104 * 0.42;
  }
  const shade = 0.82 + Math.max(-0.25, Math.min(0.25, (height - 2) * 0.055));
  const clampByte = (value: number): number => Math.max(0, Math.min(255, value));
  return [clampByte(red * shade), clampByte(green * shade), clampByte(blue * shade), 255];
}

export function createMinimap(canvas: HTMLCanvasElement): Minimap {
  canvas.width = MAP_SIZE;
  canvas.height = MAP_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create minimap context.');

  const scale = MAP_SIZE / (MAP_RADIUS_WORLD * 2);
  const center = MAP_SIZE / 2;
  const toMapX = (x: number): number => center + x * scale;
  const toMapY = (z: number): number => center + (z - MAP_CENTER_Z) * scale;

  const backdrop = document.createElement('canvas');
  backdrop.width = MAP_SIZE;
  backdrop.height = MAP_SIZE;
  const backdropContext = backdrop.getContext('2d')!;
  const image = backdropContext.createImageData(MAP_SIZE, MAP_SIZE);

  for (let py = 0; py < MAP_SIZE; py += 1) {
    for (let px = 0; px < MAP_SIZE; px += 1) {
      const x = (px - center) / scale;
      const z = (py - center) / scale + MAP_CENTER_Z;
      const index = (py * MAP_SIZE + px) * 4;
      const color = sampleMinimapColor(x, z);
      if (!color) {
        image.data[index + 3] = 0;
        continue;
      }
      image.data[index] = color[0];
      image.data[index + 1] = color[1];
      image.data[index + 2] = color[2];
      image.data[index + 3] = color[3];
    }
  }
  backdropContext.putImageData(image, 0, 0);

  // Path lines on top of the baked terrain.
  backdropContext.lineCap = 'round';
  backdropContext.lineJoin = 'round';
  for (const path of [...PATHS, FROSTVEIL_PATH]) {
    backdropContext.beginPath();
    path.forEach((point, index) => {
      const px = toMapX(point.x);
      const py = toMapY(point.z);
      if (index === 0) backdropContext.moveTo(px, py);
      else backdropContext.lineTo(px, py);
    });
    backdropContext.strokeStyle = 'rgba(238, 216, 172, 0.62)';
    backdropContext.lineWidth = 2.6;
    backdropContext.stroke();
    backdropContext.strokeStyle = 'rgba(96, 74, 46, 0.55)';
    backdropContext.lineWidth = 0.9;
    backdropContext.stroke();
  }

  const strokeDeckLine = (ax: number, az: number, bx: number, bz: number): void => {
    backdropContext.strokeStyle = '#d7cfba';
    backdropContext.lineWidth = 4;
    backdropContext.beginPath();
    backdropContext.moveTo(toMapX(ax), toMapY(az));
    backdropContext.lineTo(toMapX(bx), toMapY(bz));
    backdropContext.stroke();
    backdropContext.strokeStyle = '#7b6b52';
    backdropContext.lineWidth = 1.2;
    backdropContext.stroke();
  };
  // Legacy bridge marker.
  strokeDeckLine(BRIDGE.ax, BRIDGE.az, BRIDGE.bx, BRIDGE.bz);
  for (const deck of WETLAND_DECKS) {
    strokeDeckLine(deck.ax, deck.az, deck.bx, deck.bz);
  }

  const drawLandmark = (x: number, z: number, kind: LandmarkKind): void => {
    const px = toMapX(x);
    const py = toMapY(z);
    backdropContext.save();
    backdropContext.translate(px, py);
    backdropContext.fillStyle = 'rgba(23, 33, 37, 0.86)';
    backdropContext.strokeStyle = 'rgba(240, 218, 176, 0.95)';
    backdropContext.lineWidth = 1.8;
    backdropContext.beginPath();
    if (kind === 'pavilion') {
      backdropContext.rect(-5, -5, 10, 10);
    } else if (kind === 'observatory') {
      backdropContext.arc(0, 0, 5.4, 0, Math.PI * 2);
    } else if (kind === 'gate') {
      backdropContext.moveTo(0, -6.5);
      backdropContext.lineTo(6.5, 0);
      backdropContext.lineTo(0, 6.5);
      backdropContext.lineTo(-6.5, 0);
      backdropContext.closePath();
    } else if (kind === 'ferry') {
      // Small moored boat.
      backdropContext.moveTo(-6.5, 1.5);
      backdropContext.lineTo(6.5, 1.5);
      backdropContext.lineTo(4.2, 4.8);
      backdropContext.lineTo(-4.2, 4.8);
      backdropContext.closePath();
      backdropContext.moveTo(0, 1.5);
      backdropContext.lineTo(0, -5.8);
      backdropContext.lineTo(3.6, -2.8);
      backdropContext.lineTo(0, -2.4);
    } else if (kind === 'tower') {
      // Broken tower with a crenellated top.
      backdropContext.moveTo(-4, 5.5);
      backdropContext.lineTo(-4, -4.5);
      backdropContext.lineTo(-2, -4.5);
      backdropContext.lineTo(-2, -6);
      backdropContext.lineTo(0.2, -6);
      backdropContext.lineTo(0.2, -4.5);
      backdropContext.lineTo(2.2, -4.5);
      backdropContext.lineTo(2.2, 5.5);
      backdropContext.closePath();
    } else if (kind === 'camp') {
      // Tent.
      backdropContext.moveTo(0, -6.5);
      backdropContext.lineTo(6.5, 5.5);
      backdropContext.lineTo(-6.5, 5.5);
      backdropContext.closePath();
    } else {
      // Entrance steps.
      backdropContext.moveTo(-5.5, -5);
      backdropContext.lineTo(5.5, -5);
      backdropContext.lineTo(5.5, -1.5);
      backdropContext.lineTo(-5.5, -1.5);
      backdropContext.closePath();
      backdropContext.moveTo(-3.8, -0.6);
      backdropContext.lineTo(3.8, -0.6);
      backdropContext.lineTo(3.8, 2.4);
      backdropContext.lineTo(-3.8, 2.4);
      backdropContext.closePath();
      backdropContext.moveTo(-2.2, 3.2);
      backdropContext.lineTo(2.2, 3.2);
      backdropContext.lineTo(2.2, 5.8);
      backdropContext.lineTo(-2.2, 5.8);
      backdropContext.closePath();
    }
    backdropContext.fill();
    backdropContext.stroke();
    backdropContext.restore();
  };
  drawLandmark(PAVILION.x, PAVILION.z, 'pavilion');
  drawLandmark(OBSERVATORY.x, OBSERVATORY.z, 'observatory');
  drawLandmark(ASTRAL_GATE.x, ASTRAL_GATE.z, 'gate');
  drawLandmark(START_POSITION.x, START_POSITION.z, 'pavilion');
  drawLandmark(WETLAND_SPOTS.ferry.x, WETLAND_SPOTS.ferry.z, 'ferry');
  drawLandmark(WETLAND_SPOTS.tower.x, WETLAND_SPOTS.tower.z, 'tower');
  drawLandmark(WETLAND_SPOTS.camp.x, WETLAND_SPOTS.camp.z, 'camp');
  drawLandmark(WETLAND_SPOTS.entry.x, WETLAND_SPOTS.entry.z, 'entry');
  drawLandmark(FROSTVEIL_SPOTS.northGate.x, FROSTVEIL_SPOTS.northGate.z, 'entry');
  drawLandmark(FROSTVEIL_SPOTS.basin.x, FROSTVEIL_SPOTS.basin.z, 'tower');
  drawLandmark(FROSTVEIL_SPOTS.windRidge.x, FROSTVEIL_SPOTS.windRidge.z, 'camp');
  drawLandmark(FROSTVEIL_SPOTS.observatory.x, FROSTVEIL_SPOTS.observatory.z, 'observatory');

  return {
    draw(state, time) {
      context.clearRect(0, 0, MAP_SIZE, MAP_SIZE);
      context.save();
      context.beginPath();
      context.arc(center, center, center - 3, 0, Math.PI * 2);
      context.clip();
      context.drawImage(backdrop, 0, 0);

      // Subtle dark edge gradient for contrast (Phase 15-A: lighter so the rim
      // no longer swallows terrain, paths and markers).
      const edge = context.createRadialGradient(center, center, center * 0.68, center, center, center);
      edge.addColorStop(0, 'rgba(8, 18, 22, 0)');
      edge.addColorStop(1, 'rgba(8, 18, 22, 0.42)');
      context.fillStyle = edge;
      context.fillRect(0, 0, MAP_SIZE, MAP_SIZE);

      // Beacons (three legacy gate beacons + independent wetland beacon).
      for (const beacon of BEACONS) {
        const px = toMapX(beacon.x);
        const py = toMapY(beacon.z);
        const active = state.activated.has(beacon.id);
        const color = `#${beacon.color.toString(16).padStart(6, '0')}`;
        context.beginPath();
        context.arc(px, py, active ? 7.8 : 5.6, 0, Math.PI * 2);
        if (active) {
          context.fillStyle = color;
          context.globalAlpha = 0.28 + Math.sin(time * 2.2) * 0.08;
          context.fill();
          context.globalAlpha = 1;
        }
        context.beginPath();
        context.arc(px, py, active ? 4.2 : 3.5, 0, Math.PI * 2);
        context.fillStyle = active ? color : 'rgba(24, 34, 38, 0.82)';
        context.fill();
        context.strokeStyle = color;
        context.lineWidth = 1.8;
        context.stroke();
      }

      // Objective ping.
      if (state.objectiveX !== null && state.objectiveZ !== null) {
        const pulse = (time * 0.85) % 1;
        const radius = 5 + pulse * 13;
        context.beginPath();
        context.arc(toMapX(state.objectiveX), toMapY(state.objectiveZ), radius, 0, Math.PI * 2);
        context.strokeStyle = `rgba(255, 224, 164, ${0.85 * (1 - pulse)})`;
        context.lineWidth = 2;
        context.stroke();
      }

      // Camera view wedge.
      const playerX = toMapX(state.playerX);
      const playerY = toMapY(state.playerZ);
      const cameraAngle = -state.cameraYaw;
      context.save();
      context.translate(playerX, playerY);
      context.rotate(cameraAngle);
      const wedge = context.createLinearGradient(0, 0, 0, -40);
      wedge.addColorStop(0, 'rgba(255, 235, 196, 0.28)');
      wedge.addColorStop(1, 'rgba(255, 235, 196, 0)');
      context.fillStyle = wedge;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(-20, -38);
      context.lineTo(20, -38);
      context.closePath();
      context.fill();
      context.restore();

      // Player arrow (Phase 15-A: dark backing disc + larger marker for contrast).
      context.save();
      context.translate(playerX, playerY);
      context.beginPath();
      context.arc(0, 0, 13, 0, Math.PI * 2);
      context.fillStyle = 'rgba(8, 20, 24, 0.58)';
      context.fill();
      context.rotate(-state.playerYaw);
      context.beginPath();
      context.moveTo(0, -11);
      context.lineTo(7.6, 7.6);
      context.lineTo(0, 4);
      context.lineTo(-7.6, 7.6);
      context.closePath();
      context.fillStyle = '#fff6e2';
      context.strokeStyle = '#16262e';
      context.lineWidth = 2.4;
      context.lineJoin = 'round';
      context.fill();
      context.stroke();
      context.restore();

      // North indicator.
      context.fillStyle = 'rgba(255, 242, 214, 0.92)';
      context.font = '600 15px Georgia, serif';
      context.textAlign = 'center';
      context.fillText('N', center, 25);
      context.restore();

      // Outer rim.
      context.beginPath();
      context.arc(center, center, center - 3, 0, Math.PI * 2);
      context.strokeStyle = 'rgba(247, 224, 178, 0.82)';
      context.lineWidth = 4;
      context.stroke();

      // Objective direction arrow on the outer rim (never points into the 4th
      // wetland beacon; app only supplies gate objectives).
      if (state.objectiveX !== null && state.objectiveZ !== null) {
        const dx = toMapX(state.objectiveX) - playerX;
        const dy = toMapY(state.objectiveZ) - playerY;
        if (Math.hypot(dx, dy) > 1.5) {
          const angle = Math.atan2(dy, dx);
          const rimRadius = center - 19;
          const ax = center + Math.cos(angle) * rimRadius;
          const ay = center + Math.sin(angle) * rimRadius;
          context.save();
          context.translate(ax, ay);
          // Dark disc keeps the arrow readable over bright terrain.
          context.beginPath();
          context.arc(0, 0, 10.5, 0, Math.PI * 2);
          context.fillStyle = 'rgba(9, 22, 26, 0.88)';
          context.fill();
          context.strokeStyle = 'rgba(255, 229, 174, 0.7)';
          context.lineWidth = 1.2;
          context.stroke();
          context.rotate(angle + Math.PI / 2);
          context.beginPath();
          context.moveTo(0, -8.6);
          context.lineTo(6.2, 5);
          context.lineTo(0, 2.2);
          context.lineTo(-6.2, 5);
          context.closePath();
          context.fillStyle = '#ffe9b8';
          context.strokeStyle = 'rgba(32, 43, 46, 0.9)';
          context.lineWidth = 1.6;
          context.fill();
          context.stroke();
          context.restore();
        }
      }
    },
  };
}