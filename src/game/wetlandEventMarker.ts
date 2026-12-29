import * as THREE from 'three';
import type { WetlandEventDefinition } from './wetlandEvents';

/**
 * Minimal additive-sprite marker for the current wetland event: one CanvasTexture
 * sprite + one small octahedron mote (2 draw calls when visible, 0 when hidden).
 * No lights, no per-frame allocations.
 */
export interface WetlandEventMarker {
  group: THREE.Group;
  setEvent(event: WetlandEventDefinition): void;
  update(time: number, visible: boolean): void;
  dispose(): void;
}

function glowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWetlandEventMarker(scene: THREE.Scene, heightAt: (x: number, z: number) => number): WetlandEventMarker {
  const group = new THREE.Group();
  group.name = 'wetland-event-marker';
  group.visible = false;
  const tex = glowTexture();
  const spriteMat = new THREE.SpriteMaterial({
    map: tex,
    color: '#9fe8ff',
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.setScalar(2.4);
  group.add(sprite);
  const moteMat = new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.85 });
  const mote = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), moteMat);
  group.add(mote);
  scene.add(group);
  let current: WetlandEventDefinition | null = null;

  return {
    group,
    setEvent(event) {
      current = event;
      group.position.set(event.site.x, heightAt(event.site.x, event.site.z) + 1.05, event.site.z);
      spriteMat.color.set(event.color);
      moteMat.color.set(event.color);
    },
    update(time, visible) {
      if (!current) return;
      group.visible = visible;
      if (!visible) return;
      const pulse = 0.85 + Math.sin(time * 2.4) * 0.15;
      sprite.scale.setScalar(2.1 * pulse);
      spriteMat.opacity = 0.5 + Math.sin(time * 2.4) * 0.16;
      mote.rotation.y = time * 1.4;
      mote.position.y = 0.22 + Math.sin(time * 1.7) * 0.08;
      mote.scale.setScalar(0.85 + Math.sin(time * 3.1) * 0.12);
    },
    dispose() {
      scene.remove(group);
      tex.dispose();
      spriteMat.dispose();
      moteMat.dispose();
      mote.geometry.dispose();
    },
  };
}