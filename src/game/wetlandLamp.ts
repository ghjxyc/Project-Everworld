import * as THREE from 'three';
import { WETLAND_SPOTS } from './config';
import { terrainHeightAt } from './terrain';

/**
 * Phase 04-C ferry lamp glow.
 *
 * Deliberately a single on-demand additive sprite (CanvasTexture) instead of a
 * new realtime PointLight: lit state adds at most one draw call, unlit state
 * hides the sprite entirely (0 draw calls), and no extra light changes the
 * shader cost of every lit material in the scene.
 */
export interface WetlandLampGlow {
  setLit(lit: boolean): void;
  isLit(): boolean;
  update(time: number): void;
  dispose(): void;
}

function createGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255, 244, 206, 1)');
    gradient.addColorStop(0.22, 'rgba(255, 210, 126, 0.86)');
    gradient.addColorStop(0.55, 'rgba(255, 160, 74, 0.32)');
    gradient.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createWetlandLampGlow(scene: THREE.Scene): WetlandLampGlow {
  const lamp = WETLAND_SPOTS.ferryLamp;
  const baseY = terrainHeightAt(lamp.x, lamp.z);
  const texture = createGlowTexture();
  const material = new THREE.SpriteMaterial({
    map: texture,
    color: 0xffd489,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
  const sprite = new THREE.Sprite(material);
  sprite.name = 'wetland-ferry-lamp-glow';
  // Matches the lantern glass position built in structures.ts (lamp.x + 0.92, y + 3.05).
  sprite.position.set(lamp.x + 0.92, baseY + 3.05, lamp.z);
  sprite.scale.set(1.75, 1.75, 1);
  sprite.visible = false;
  sprite.renderOrder = 3;
  scene.add(sprite);

  let lit = false;
  return {
    setLit(next) {
      lit = next === true;
      sprite.visible = lit;
    },
    isLit() {
      return lit;
    },
    update(time) {
      if (!lit) return;
      const pulse = 1 + Math.sin(time * 2.4) * 0.06;
      sprite.scale.set(1.75 * pulse, 1.75 * pulse, 1);
      material.opacity = 0.8 + Math.sin(time * 2.4 + 0.6) * 0.08;
    },
    dispose() {
      scene.remove(sprite);
      material.dispose();
      texture.dispose();
    },
  };
}