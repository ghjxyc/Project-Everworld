import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Phase 03-D (D4)：通用静态合批工具。
 *
 * 将同一刚体/静态组内共享同一材质、同一阴影标志且顶点属性布局一致的多个 Mesh 合并为一个 Mesh，
 * 从而减少 Draw Call（包括阴影通道的 Draw Call），不改变任何几何外观。
 *
 * 使用约束：
 * - 只合并“刚体”组：组内不得包含会被逐帧修改变换（position/rotation/scale）的子 Mesh；
 *   若组内存在动态子节点，请给该节点（或其祖先）设置 userData.noBake = true，或通过 exclude 传入。
 * - 带骨骼蒙皮（SkinnedMesh）、实例化（InstancedMesh）、透明/叠加混合（decal、光束、符文盘等）材质不参与合并。
 * - 通过 options.directOnly 可以只合并 root 的直接子 Mesh，不进入子 Group（用于“静态躯干 + 动态枢轴”的分层模型）。
 */
export interface BakeOptions {
  /** 只合并 root 的直接子 Mesh，不进入子 Group。 */
  directOnly?: boolean;
  /** 额外排除的节点（其自身与后代都不参与合并）。 */
  exclude?: Set<THREE.Object3D>;
  /** 每个合并桶至少包含多少个 Mesh 才执行合并，默认 2。 */
  minBucket?: number;
}

export interface BakeStats {
  inputMeshes: number;
  outputMeshes: number;
  mergedBuckets: number;
}

interface BakeBucket {
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  signature: string;
  geometries: THREE.BufferGeometry[];
  meshes: THREE.Mesh[];
}

function isBakeableMaterial(material: THREE.Material): boolean {
  const standardLike = (material as THREE.MeshStandardMaterial).isMeshStandardMaterial === true
    || (material as THREE.MeshBasicMaterial).isMeshBasicMaterial === true;
  if (!standardLike) return false;
  if (material.transparent === true) return false;
  if (material.depthWrite === false) return false;
  if (material.blending !== THREE.NormalBlending) return false;
  return true;
}

function geometrySignature(geometry: THREE.BufferGeometry): string | null {
  if (geometry.morphAttributes && Object.keys(geometry.morphAttributes).length > 0) return null;
  const attributes = geometry.attributes;
  if (!attributes.position) return null;
  const keys = Object.keys(attributes).sort();
  return keys
    .map((key) => `${key}:${attributes[key].itemSize}:${attributes[key].normalized ? 1 : 0}`)
    .join(',');
}

function isExcluded(mesh: THREE.Mesh, exclude: Set<THREE.Object3D> | undefined): boolean {
  let node: THREE.Object3D | null = mesh;
  while (node) {
    if (node.userData.noBake === true) return true;
    if (exclude && exclude.has(node)) return true;
    node = node.parent;
  }
  return false;
}

/**
 * 对 root 下的静态 Mesh 做按材质合批。返回合并前后的 Mesh 数量统计。
 * 该函数是幂等的：重复调用不会继续减少（第一次之后桶内只剩 1 个 Mesh）。
 */
export function bakeStaticGroup(root: THREE.Group, options: BakeOptions = {}): BakeStats {
  const { directOnly = false, exclude, minBucket = 2 } = options;
  root.updateMatrixWorld(true);
  const rootInverse = new THREE.Matrix4().copy(root.matrixWorld).invert();

  const sources: THREE.Mesh[] = [];
  const isPlainMesh = (node: THREE.Object3D): node is THREE.Mesh => {
    const mesh = node as THREE.Mesh;
    return Boolean(mesh.isMesh) && !(mesh as THREE.InstancedMesh).isInstancedMesh && !(mesh as THREE.SkinnedMesh).isSkinnedMesh;
  };
  const collect = (node: THREE.Object3D): void => {
    if (node !== root && (exclude?.has(node) || node.userData.noBake === true)) return;
    if (isPlainMesh(node) && node.children.length === 0) {
      if (!exclude?.has(node) && node.userData.noBake !== true) sources.push(node);
    }
    for (const child of node.children) collect(child);
  };
  if (directOnly) {
    for (const child of root.children) {
      if (exclude?.has(child) || child.userData.noBake === true) continue;
      if (isPlainMesh(child) && child.children.length === 0) sources.push(child);
    }
  } else {
    collect(root);
  }

  const buckets = new Map<string, BakeBucket>();
  const usedMeshes = new Set<THREE.Mesh>();
  for (const source of sources) {
    if (Array.isArray(source.material) || source.renderOrder !== 0) continue;
    if (isExcluded(source, exclude)) continue;
    const material = source.material as THREE.Material;
    if (!isBakeableMaterial(material)) continue;
    const relative = new THREE.Matrix4().copy(rootInverse).multiply(source.matrixWorld);
    if (relative.determinant() < 0) continue; // 负缩放会翻转法线，跳过以保证光照正确
    const signature = geometrySignature(source.geometry);
    if (signature === null) continue;
    const key = `${material.uuid}|${source.castShadow ? 1 : 0}|${source.receiveShadow ? 1 : 0}|${signature}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material,
        castShadow: source.castShadow,
        receiveShadow: source.receiveShadow,
        signature,
        geometries: [],
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    const geometry = source.geometry.index ? source.geometry.toNonIndexed() : source.geometry.clone();
    geometry.applyMatrix4(relative);
    // mergeGeometries 要求每个几何体的属性集合完全一致；克隆后补齐 null 清理
    for (const name of Object.keys(geometry.attributes)) {
      if (!(name in source.geometry.attributes)) geometry.deleteAttribute(name);
    }
    bucket.geometries.push(geometry);
    bucket.meshes.push(source);
  }

  let mergedBuckets = 0;
  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < minBucket) {
      for (const geometry of bucket.geometries) geometry.dispose();
      continue;
    }
    const merged = mergeGeometries(bucket.geometries, false);
    for (const geometry of bucket.geometries) geometry.dispose();
    if (!merged) continue; // 合并失败（属性不一致等）时保留原 Mesh，不影响画面
    merged.computeBoundingSphere();
    merged.computeBoundingBox();
    for (const source of bucket.meshes) {
      source.parent?.remove(source);
      usedMeshes.add(source);
    }
    const baked = new THREE.Mesh(merged, bucket.material);
    baked.name = `${root.name || 'group'}-batch-${mergedBuckets}`;
    baked.castShadow = bucket.castShadow;
    baked.receiveShadow = bucket.receiveShadow;
    baked.matrixAutoUpdate = false;
    baked.updateMatrix();
    root.add(baked);
    mergedBuckets += 1;
  }

  return {
    inputMeshes: sources.length,
    outputMeshes: sources.length - [...usedMeshes].length + mergedBuckets,
    mergedBuckets,
  };
}