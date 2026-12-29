import * as THREE from 'three';
import { createRng } from '../core/math';

function makeCanvas(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

export function createTerrainDetailTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = makeCanvas(size);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create terrain texture context.');
  const image = context.createImageData(size, size);
  const rng = createRng(20480915);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4;
      const coarse = Math.sin((x / size) * Math.PI * 6) * Math.sin((y / size) * Math.PI * 4) * 6;
      const grain = (rng() - 0.5) * 22;
      const value = Math.max(150, Math.min(255, Math.round(212 + coarse + grain)));
      image.data[index] = value;
      image.data[index + 1] = value;
      image.data[index + 2] = value;
      image.data[index + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function createGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = makeCanvas(size);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create glow texture context.');
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.18, 'rgba(255,245,220,0.9)');
  gradient.addColorStop(0.48, 'rgba(255,220,170,0.32)');
  gradient.addColorStop(1, 'rgba(255,200,140,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = makeCanvas(size);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create contact shadow texture context.');
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(0,0,0,0.6)');
  gradient.addColorStop(0.45, 'rgba(0,0,0,0.36)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createPlazaTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = makeCanvas(size);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create plaza texture context.');
  const rng = createRng(35112);
  const center = size / 2;

  context.fillStyle = '#4e4b42';
  context.fillRect(0, 0, size, size);

  const rings: [number, number, number][] = [
    [34, 112, 8],
    [118, 196, 12],
    [202, 286, 18],
    [292, 376, 24],
    [382, 466, 30],
  ];
  const stoneTones = ['#69655a', '#736e61', '#5f5d54', '#7a7363', '#64665d', '#807968'];

  for (const [inner, outer, count] of rings) {
    const offset = rng() * Math.PI * 2;
    for (let i = 0; i < count; i += 1) {
      const a0 = offset + (i / count) * Math.PI * 2;
      const a1 = offset + ((i + 1) / count) * Math.PI * 2;
      const gap = 0.012;
      context.beginPath();
      context.arc(center, center, outer - 2, a0 + gap, a1 - gap);
      context.arc(center, center, inner + 2, a1 - gap, a0 + gap, true);
      context.closePath();
      context.fillStyle = stoneTones[Math.floor(rng() * stoneTones.length)]!;
      context.fill();
      context.strokeStyle = 'rgba(22, 25, 24, 0.62)';
      context.lineWidth = 3;
      context.stroke();
      // Subtle worn highlight on each slab.
      context.strokeStyle = 'rgba(255, 238, 205, 0.08)';
      context.lineWidth = 1.2;
      context.stroke();
    }
  }

  // Central astrolabe-inspired inlay: a fusion of western compass rose and eastern star motifs.
  context.beginPath();
  context.arc(center, center, 30, 0, Math.PI * 2);
  context.fillStyle = '#3d3f3a';
  context.fill();
  context.strokeStyle = 'rgba(229, 196, 133, 0.78)';
  context.lineWidth = 3;
  context.stroke();

  context.save();
  context.translate(center, center);
  for (let i = 0; i < 8; i += 1) {
    context.save();
    context.rotate((i / 8) * Math.PI * 2);
    context.beginPath();
    context.moveTo(0, -26);
    context.lineTo(6, -7);
    context.lineTo(0, 0);
    context.lineTo(-6, -7);
    context.closePath();
    context.fillStyle = i % 2 === 0 ? 'rgba(234, 203, 145, 0.92)' : 'rgba(143, 224, 207, 0.78)';
    context.fill();
    context.restore();
  }
  context.beginPath();
  context.arc(0, 0, 7, 0, Math.PI * 2);
  context.fillStyle = '#2f3b3b';
  context.fill();
  context.strokeStyle = 'rgba(234, 203, 145, 0.9)';
  context.lineWidth = 2;
  context.stroke();
  context.restore();

  // Concentric brass guide lines.
  for (const radius of [112, 196, 286, 376, 464]) {
    context.beginPath();
    context.arc(center, center, radius, 0, Math.PI * 2);
    context.strokeStyle = 'rgba(223, 190, 128, 0.28)';
    context.lineWidth = 2;
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function createRuneTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = makeCanvas(size);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create rune texture context.');
  const rng = createRng(7731);
  const center = size / 2;

  context.clearRect(0, 0, size, size);
  context.translate(center, center);

  const rings = [92, 126, 162, 205, 228];
  rings.forEach((radius, index) => {
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.strokeStyle = index % 2 === 0 ? 'rgba(255,214,150,0.72)' : 'rgba(142,226,210,0.5)';
    context.lineWidth = index === 2 ? 4 : 2;
    context.stroke();
  });

  for (let ringIndex = 0; ringIndex < 3; ringIndex += 1) {
    const radius = [108, 144, 188][ringIndex]!;
    const glyphCount = [18, 24, 30][ringIndex]!;
    for (let i = 0; i < glyphCount; i += 1) {
      const angle = (i / glyphCount) * Math.PI * 2 + ringIndex * 0.31;
      context.save();
      context.rotate(angle);
      context.translate(radius, 0);
      context.strokeStyle =
        ringIndex === 1 ? 'rgba(143,231,209,0.78)' : 'rgba(255,216,160,0.78)';
      context.lineWidth = 2.4;
      context.beginPath();
      const type = Math.floor(rng() * 5);
      if (type === 0) {
        context.moveTo(-6, -8);
        context.lineTo(4, 0);
        context.lineTo(-5, 8);
      } else if (type === 1) {
        context.moveTo(0, -9);
        context.lineTo(0, 9);
        context.moveTo(-6, 0);
        context.lineTo(6, 0);
      } else if (type === 2) {
        context.arc(0, 0, 6, 0.2, Math.PI * 1.5);
        context.moveTo(0, -8);
        context.lineTo(0, -13);
      } else if (type === 3) {
        context.moveTo(-7, -7);
        context.lineTo(7, -7);
        context.lineTo(0, 8);
        context.closePath();
      } else {
        context.moveTo(-6, 8);
        context.quadraticCurveTo(0, -12, 6, 8);
        context.moveTo(-2, 1);
        context.lineTo(2, 1);
      }
      context.stroke();
      context.restore();
    }
  }

  const rays = 12;
  for (let i = 0; i < rays; i += 1) {
    context.save();
    context.rotate((i / rays) * Math.PI * 2);
    context.beginPath();
    context.moveTo(0, -52);
    context.lineTo(0, -76);
    context.strokeStyle = 'rgba(255,225,175,0.45)';
    context.lineWidth = 3;
    context.stroke();
    context.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}