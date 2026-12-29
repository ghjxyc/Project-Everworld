import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bakeStaticGroup } from '../src/game/renderBatch';

function meshCount(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) count += 1;
  });
  return count;
}

describe('renderBatch.bakeStaticGroup', () => {
  it('合并同材质、同阴影标志的静态 Mesh 并保持世界位置', () => {
    const root = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({ color: '#ffffff' });
    const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    a.position.set(3, 0, 0);
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), material);
    b.position.set(-3, 0, 0);
    const holder = new THREE.Group();
    holder.position.set(0, 5, 0);
    const c = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), material);
    c.position.set(0, 1, 0);
    holder.add(c);
    root.add(a, b, holder);

    const stats = bakeStaticGroup(root);
    expect(stats.mergedBuckets).toBe(1);
    expect(meshCount(root)).toBe(1);
    const baked = root.children.find((child) => (child as THREE.Mesh).isMesh) as THREE.Mesh;
    baked.geometry.computeBoundingBox();
    const box = baked.geometry.boundingBox!;
    // a 的 x 范围 [2.5,3.5]，b 的 [-3.5,-2.5]，c 的世界坐标 y∈[5.5,6.5]
    expect(box.min.x).toBeCloseTo(-3.5, 5);
    expect(box.max.x).toBeCloseTo(3.5, 5);
    // a/b 的 y 范围 [-1,1]（b 高 2），c 的世界坐标 y∈[5.5,6.5]
    expect(box.min.y).toBeCloseTo(-1, 5);
    expect(box.max.y).toBeCloseTo(6.5, 5);
  });

  it('保留阴影标志差异：castShadow 不同的同材质 Mesh 不合并到同一桶', () => {
    const root = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({ color: '#ffffff' });
    const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    a.castShadow = true;
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    b.castShadow = false;
    root.add(a, b);
    bakeStaticGroup(root);
    expect(meshCount(root)).toBe(2);
    const casters = root.children.filter((child) => (child as THREE.Mesh).castShadow === true);
    expect(casters).toHaveLength(1);
  });

  it('跳过透明材质、noBake 节点、负缩放与 InstancedMesh', () => {
    const root = new THREE.Group();
    const solid = new THREE.MeshStandardMaterial({ color: '#888888' });
    const glass = new THREE.MeshStandardMaterial({ color: '#888888', transparent: true, opacity: 0.4 });
    const glassA = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glass);
    const glassB = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glass);
    const dynamicA = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), solid);
    dynamicA.userData.noBake = true;
    const dynamicB = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), solid);
    dynamicB.userData.noBake = true;
    const flippedA = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), solid);
    flippedA.scale.set(-1, 1, 1);
    const flippedB = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), solid);
    flippedB.scale.set(-1, 1, 1);
    const instanced = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), solid, 3);
    const staticA = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), solid);
    const staticB = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), solid);
    root.add(glassA, glassB, dynamicA, dynamicB, flippedA, flippedB, instanced, staticA, staticB);

    const stats = bakeStaticGroup(root);
    expect(stats.mergedBuckets).toBe(1);
    // 两个透明 + 两个动态 + 两个负缩放 + 1 个实例化 + 合并后的 1 个 = 8 个可渲染对象
    expect(meshCount(root)).toBe(8);
    root.traverse((node) => {
      if (node === dynamicA || node === dynamicB) expect(node.parent).toBe(root);
    });
  });

  it('directOnly 只合并 root 的直接子 Mesh，不进入子 Group；对子 Group 可单独合批', () => {
    const root = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#111111' });
    const limbMat = new THREE.MeshStandardMaterial({ color: '#222222' });
    const bodyA = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), bodyMat);
    const bodyB = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), bodyMat);
    const pivot = new THREE.Group();
    const limbA = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), limbMat);
    const limbB = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), limbMat);
    pivot.add(limbA, limbB);
    root.add(bodyA, bodyB, pivot);

    bakeStaticGroup(root, { directOnly: true });
    // 躯干两个合并为 1，枢轴内仍为 2 个，且未被移出枢轴
    expect(meshCount(root)).toBe(3);
    expect(pivot.children.filter((child) => (child as THREE.Mesh).isMesh)).toHaveLength(2);

    bakeStaticGroup(pivot);
    expect(meshCount(root)).toBe(2);
    expect(pivot.children.filter((child) => (child as THREE.Mesh).isMesh)).toHaveLength(1);
  });
});