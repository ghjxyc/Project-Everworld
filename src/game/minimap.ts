import {
  ASTRAL_GATE,
  BEACONS,
  BRIDGE,
  OBSERVATORY,
  PATHS,
  PAVILION,
  START_POSITION,
  WATER_LEVEL,
} from './config';
import { terrainColorAt, terrainHeightAt, terrainSlopeAt } from './terrain';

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
const MAP_RADIUS_WORLD = 72;

export function createMinimap(canvas: HTMLCanvasElement): Minimap {
  canvas.width = MAP_SIZE;
  canvas.height = MAP_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create minimap context.');

  const scale = MAP_SIZE / (MAP_RADIUS_WORLD * 2);
  const center = MAP_SIZE / 2;
  const toMapX = (x: number): number => center + x * scale;
  const toMapY = (z: number): number => center + z * scale;

  const backdrop = document.createElement('canvas');
  backdrop.width = MAP_SIZE;
  backdrop.height = MAP_SIZE;
  const backdropContext = backdrop.getContext('2d')!;
  const image = backdropContext.createImageData(MAP_SIZE, MAP_SIZE);

  for (let py = 0; py < MAP_SIZE; py += 1) {
    for (let px = 0; px < MAP_SIZE; px += 1) {
      const x = (px - center) / scale;
      const z = (py - center) / scale;
      const index = (py * MAP_SIZE + px) * 4;
      const distance = Math.hypot(x, z);
      if (distance > MAP_RADIUS_WORLD) {
        image.data[index + 3] = 0;
        continue;
      }
      const height = terrainHeightAt(x, z);
      const slope = terrainSlopeAt(x, z);
      const [r, g, b] = terrainColorAt(x, z, height, slope);
      let red = Math.pow(r, 1 / 1.7) * 255;
      let green = Math.pow(g, 1 / 1.7) * 255;
      let blue = Math.pow(b, 1 / 1.7) * 255;
      if (height < WATER_LEVEL) {
        const depth = Math.min(1, (WATER_LEVEL - height) / 2.6);
        red = 58 - depth * 22;
        green = 126 - depth * 40;
        blue = 146 - depth * 26;
      } else if (height < WATER_LEVEL + 0.32) {
        red = red * 0.55 + 166 * 0.45;
        green = green * 0.55 + 143 * 0.45;
        blue = blue * 0.55 + 104 * 0.45;
      }
      const shade = 0.82 + Math.max(-0.25, Math.min(0.25, (height - 2) * 0.055));
      image.data[index] = Math.max(0, Math.min(255, red * shade));
      image.data[index + 1] = Math.max(0, Math.min(255, green * shade));
      image.data[index + 2] = Math.max(0, Math.min(255, blue * shade));
      image.data[index + 3] = 255;
    }
  }
  backdropContext.putImageData(image, 0, 0);

  // Path lines on top of the baked terrain.
  backdropContext.lineCap = 'round';
  backdropContext.lineJoin = 'round';
  for (const path of PATHS) {
    backdropContext.beginPath();
    path.forEach((point, index) => {
      const px = toMapX(point.x);
      const py = toMapY(point.z);
      if (index === 0) backdropContext.moveTo(px, py);
      else backdropContext.lineTo(px, py);
    });
    backdropContext.strokeStyle = 'rgba(238, 216, 172, 0.62)';
    backdropContext.lineWidth = 3.2;
    backdropContext.stroke();
    backdropContext.strokeStyle = 'rgba(96, 74, 46, 0.55)';
    backdropContext.lineWidth = 1;
    backdropContext.stroke();
  }

  // Bridge marker.
  backdropContext.strokeStyle = '#d7cfba';
  backdropContext.lineWidth = 5;
  backdropContext.beginPath();
  backdropContext.moveTo(toMapX(BRIDGE.ax), toMapY(BRIDGE.az));
  backdropContext.lineTo(toMapX(BRIDGE.bx), toMapY(BRIDGE.bz));
  backdropContext.stroke();
  backdropContext.strokeStyle = '#7b6b52';
  backdropContext.lineWidth = 1.4;
  backdropContext.stroke();

  const drawLandmark = (x: number, z: number, kind: 'pavilion' | 'observatory' | 'gate'): void => {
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
    } else {
      backdropContext.moveTo(0, -6.5);
      backdropContext.lineTo(6.5, 0);
      backdropContext.lineTo(0, 6.5);
      backdropContext.lineTo(-6.5, 0);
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

  return {
    draw(state, time) {
      context.clearRect(0, 0, MAP_SIZE, MAP_SIZE);
      context.save();
      context.beginPath();
      context.arc(center, center, center - 3, 0, Math.PI * 2);
      context.clip();
      context.drawImage(backdrop, 0, 0);

      // Subtle dark edge gradient for contrast.
      const edge = context.createRadialGradient(center, center, center * 0.62, center, center, center);
      edge.addColorStop(0, 'rgba(8, 18, 22, 0)');
      edge.addColorStop(1, 'rgba(8, 18, 22, 0.62)');
      context.fillStyle = edge;
      context.fillRect(0, 0, MAP_SIZE, MAP_SIZE);

      // Beacons.
      for (const beacon of BEACONS) {
        const px = toMapX(beacon.x);
        const py = toMapY(beacon.z);
        const active = state.activated.has(beacon.id);
        const color = `#${beacon.color.toString(16).padStart(6, '0')}`;
        context.beginPath();
        context.arc(px, py, active ? 9 : 6.5, 0, Math.PI * 2);
        if (active) {
          context.fillStyle = color;
          context.globalAlpha = 0.28 + Math.sin(time * 2.2) * 0.08;
          context.fill();
          context.globalAlpha = 1;
        }
        context.beginPath();
        context.arc(px, py, active ? 4.8 : 4, 0, Math.PI * 2);
        context.fillStyle = active ? color : 'rgba(24, 34, 38, 0.82)';
        context.fill();
        context.strokeStyle = color;
        context.lineWidth = 2;
        context.stroke();
      }

      // Objective ping.
      if (state.objectiveX !== null && state.objectiveZ !== null) {
        const pulse = (time * 0.85) % 1;
        const radius = 6 + pulse * 14;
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
      const wedge = context.createLinearGradient(0, 0, 0, -46);
      wedge.addColorStop(0, 'rgba(255, 235, 196, 0.28)');
      wedge.addColorStop(1, 'rgba(255, 235, 196, 0)');
      context.fillStyle = wedge;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(-24, -44);
      context.lineTo(24, -44);
      context.closePath();
      context.fill();
      context.restore();

      // Player arrow.
      context.save();
      context.translate(playerX, playerY);
      context.rotate(-state.playerYaw);
      context.beginPath();
      context.moveTo(0, -10);
      context.lineTo(7, 7);
      context.lineTo(0, 4);
      context.lineTo(-7, 7);
      context.closePath();
      context.fillStyle = '#fff3da';
      context.strokeStyle = '#22343d';
      context.lineWidth = 2;
      context.fill();
      context.stroke();
      context.restore();

      // North indicator.
      context.fillStyle = 'rgba(255, 242, 214, 0.92)';
      context.font = '600 16px Georgia, serif';
      context.textAlign = 'center';
      context.fillText('N', center, 22);
      context.restore();

      // Outer rim.
      context.beginPath();
      context.arc(center, center, center - 3, 0, Math.PI * 2);
      context.strokeStyle = 'rgba(247, 224, 178, 0.62)';
      context.lineWidth = 3;
      context.stroke();
    },
  };
}