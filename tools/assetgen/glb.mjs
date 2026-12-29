/**
 * Project Everworld — zero-dependency glTF 2.0 binary (.glb) writer.
 * Used by tools/assetgen/build-assets.mjs to author original 3D assets
 * in-repo (no external models, no third-party licenses).
 *
 * Coordinate convention: +Y up, +Z front/forward, meters.
 * Interleaving: none (tightly packed bufferViews).
 */

const COMPONENT_TYPE = {
  Uint8: 5121,
  Uint16: 5123,
  Uint32: 5125,
  Float32: 5126,
};

const TYPE_COUNTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export function srgbToLinear(hex) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16) / 255;
  const g = parseInt(value.slice(2, 4), 16) / 255;
  const b = parseInt(value.slice(4, 6), 16) / 255;
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return [lin(r), lin(g), lin(b)];
}

export class GlbBuilder {
  constructor(meta = {}) {
    this.meta = {
      version: '2.0',
      generator: 'Project Everworld original procedural asset generator (tools/assetgen)',
      copyright: 'Original work created for Project Everworld, 2026. All rights reserved by the project author.',
      ...meta,
    };
    this.nodes = [];
    this.meshes = [];
    this.materials = [];
    this.accessors = [];
    this.bufferViews = [];
    this.chunks = [];
    this.byteLength = 0;
    this.skins = [];
    this.animations = [];
    this.sceneNodes = [];
  }

  addMaterial(def) {
    const pbr = {
      baseColorFactor: [...(def.baseColor ?? [0.8, 0.8, 0.8]), def.alpha ?? 1],
      metallicFactor: def.metallic ?? 0,
      roughnessFactor: def.roughness ?? 0.8,
    };
    const material = {
      name: def.name,
      pbrMetallicRoughness: pbr,
      doubleSided: Boolean(def.doubleSided),
    };
    if (def.emissive) {
      material.emissiveFactor = def.emissive;
      if (def.emissiveStrength && def.emissiveStrength !== 1) {
        material.extensions = {
          KHR_materials_emissive_strength: { emissiveStrength: def.emissiveStrength },
        };
      }
    }
    this.materials.push(material);
    return this.materials.length - 1;
  }

  _addBufferView(typedArray, target) {
    const bytes = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const pad = (4 - (this.byteLength % 4)) % 4;
    if (pad > 0) {
      this.chunks.push(Buffer.alloc(pad));
      this.byteLength += pad;
    }
    const view = {
      buffer: 0,
      byteOffset: this.byteLength,
      byteLength: bytes.byteLength,
    };
    if (target) view.target = target;
    this.bufferViews.push(view);
    this.chunks.push(bytes);
    this.byteLength += bytes.byteLength;
    return this.bufferViews.length - 1;
  }

  addAccessor(typedArray, type, componentType, options = {}) {
    const count = options.count ?? typedArray.length / TYPE_COUNTS[type];
    const bufferView = this._addBufferView(typedArray, options.target);
    const accessor = {
      bufferView,
      componentType: COMPONENT_TYPE[componentType],
      count,
      type,
    };
    if (componentType !== 'Float32') accessor.normalized = false;
    if (options.min) accessor.min = options.min;
    if (options.max) accessor.max = options.max;
    this.accessors.push(accessor);
    return this.accessors.length - 1;
  }

  /**
   * Adds a mesh from primitives:
   * { positions: Float32Array, normals?: Float32Array, colors?: Float32Array,
   *   joints?: Uint16Array, weights?: Float32Array, indices: Uint16Array|Uint32Array,
   *   material: number }
   */
  addMesh(name, primitives) {
    const gltfPrimitives = primitives.map((prim) => {
      const attributes = {
        POSITION: this._addVec3Accessor(prim.positions, true, 34962),
      };
      if (prim.normals) attributes.NORMAL = this._addVec3Accessor(prim.normals, false, 34962);
      if (prim.colors) attributes.COLOR_0 = this._addColorAccessor(prim.colors);
      if (prim.joints) {
        attributes.JOINTS_0 = this.addAccessor(prim.joints, 'VEC4', 'Uint16', { target: 34962 });
      }
      if (prim.weights) {
        attributes.WEIGHTS_0 = this.addAccessor(prim.weights, 'VEC4', 'Float32', { target: 34962 });
      }
      const gltfPrimitive = {
        attributes,
        material: prim.material,
        mode: 4,
      };
      if (prim.indices) {
        const indexArray = prim.indices;
        gltfPrimitive.indices = this.addAccessor(
          indexArray,
          'SCALAR',
          indexArray instanceof Uint32Array ? 'Uint32' : 'Uint16',
          { target: 34963 },
        );
      }
      return gltfPrimitive;
    });
    this.meshes.push({ name, primitives: gltfPrimitives });
    return this.meshes.length - 1;
  }

  _addVec3Accessor(values, withBounds, target) {
    const options = { target };
    if (withBounds) {
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < values.length; i += 3) {
        for (let k = 0; k < 3; k += 1) {
          if (values[i + k] < min[k]) min[k] = values[i + k];
          if (values[i + k] > max[k]) max[k] = values[i + k];
        }
      }
      options.min = min.map((v) => Math.round(v * 1e6) / 1e6);
      options.max = max.map((v) => Math.round(v * 1e6) / 1e6);
    }
    return this.addAccessor(values, 'VEC3', 'Float32', options);
  }

  _addVec4Accessor(values, target) {
    return this.addAccessor(values, 'VEC4', 'Float32', { target });
  }

  /**
   * COLOR_0 must be VEC4 (RGBA) per glTF 2.0; mesh builders supply tightly
   * packed RGB triples, so expand to RGBA with alpha=1. (Emitting VEC3 data as
   * VEC4 misaligns every vertex color and produces black/purple artifacts.)
   */
  _addColorAccessor(colors) {
    const vertexCount = Math.floor(colors.length / 3);
    const rgba = new Float32Array(vertexCount * 4);
    for (let i = 0; i < vertexCount; i += 1) {
      rgba[i * 4] = colors[i * 3];
      rgba[i * 4 + 1] = colors[i * 3 + 1];
      rgba[i * 4 + 2] = colors[i * 3 + 2];
      rgba[i * 4 + 3] = 1;
    }
    return this.addAccessor(rgba, 'VEC4', 'Float32', { target: 34962 });
  }

  addNode(def) {
    const node = { name: def.name };
    if (def.mesh !== undefined) node.mesh = def.mesh;
    if (def.skin !== undefined) node.skin = def.skin;
    if (def.translation) node.translation = def.translation;
    if (def.rotation) node.rotation = def.rotation;
    if (def.scale) node.scale = def.scale;
    if (def.children && def.children.length) node.children = def.children;
    this.nodes.push(node);
    return this.nodes.length - 1;
  }

  addSkin(def) {
    const ibm = new Float32Array(def.joints.length * 16);
    def.inverseBindMatrices.forEach((m, i) => ibm.set(m, i * 16));
    const accessor = this.addAccessor(ibm, 'MAT4', 'Float32');
    this.skins.push({
      name: def.name ?? 'Armature',
      joints: def.joints,
      inverseBindMatrices: accessor,
      skeleton: def.skeleton ?? def.joints[0],
    });
    return this.skins.length - 1;
  }

  /**
   * channels: [{ node, path: 'rotation'|'translation'|'scale', times: number[], values: number[] }]
   */
  addAnimation(name, channels) {
    const samplers = [];
    const gltfChannels = [];
    for (const ch of channels) {
      const times = new Float32Array(ch.times);
      const minT = Math.min(...ch.times);
      const maxT = Math.max(...ch.times);
      const input = this.addAccessor(times, 'SCALAR', 'Float32', { min: [minT], max: [maxT] });
      const type = ch.path === 'rotation' ? 'VEC4' : 'VEC3';
      const output = this.addAccessor(new Float32Array(ch.values), type, 'Float32');
      samplers.push({ input, output, interpolation: 'LINEAR' });
      gltfChannels.push({ sampler: samplers.length - 1, target: { node: ch.node, path: ch.path } });
    }
    this.animations.push({ name, samplers, channels: gltfChannels });
  }

  setSceneNodes(nodes) {
    this.sceneNodes = nodes;
  }

  build() {
    const json = {
      asset: this.meta,
      scene: 0,
      scenes: [{ name: 'Scene', nodes: this.sceneNodes }],
      nodes: this.nodes,
      meshes: this.meshes,
      materials: this.materials,
      accessors: this.accessors,
      bufferViews: this.bufferViews,
      buffers: [{ byteLength: this.byteLength }],
    };
    if (this.extensionsUsed?.length) json.extensionsUsed = this.extensionsUsed;
    if (this.skins.length) json.skins = this.skins;
    if (this.animations.length) json.animations = this.animations;

    let jsonBuffer = Buffer.from(JSON.stringify(json), 'utf8');
    const jsonPad = (4 - (jsonBuffer.length % 4)) % 4;
    if (jsonPad > 0) jsonBuffer = Buffer.concat([jsonBuffer, Buffer.alloc(jsonPad, 0x20)]);
    let binBuffer = Buffer.concat(this.chunks);
    const binPad = (4 - (binBuffer.length % 4)) % 4;
    if (binPad > 0) binBuffer = Buffer.concat([binBuffer, Buffer.alloc(binPad)]);

    const totalLength = 12 + 8 + jsonBuffer.length + 8 + binBuffer.length;
    const header = Buffer.alloc(12);
    header.writeUInt32LE(0x46546c67, 0); // glTF
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(totalLength, 8);
    const jsonHeader = Buffer.alloc(8);
    jsonHeader.writeUInt32LE(jsonBuffer.length, 0);
    jsonHeader.writeUInt32LE(0x4e4f534a, 4); // JSON
    const binHeader = Buffer.alloc(8);
    binHeader.writeUInt32LE(binBuffer.length, 0);
    binHeader.writeUInt32LE(0x004e4942, 4); // BIN
    return Buffer.concat([header, jsonHeader, jsonBuffer, binHeader, binBuffer]);
  }
}

/** Ensures KHR_materials_emissive_strength is declared when a material uses it. */
export function finalizeExtensions(builder) {
  const used = new Set(builder.extensionsUsed ?? []);
  for (const material of builder.materials) {
    if (material.extensions?.KHR_materials_emissive_strength) used.add('KHR_materials_emissive_strength');
  }
  if (used.size) builder.extensionsUsed = [...used];
  return builder;
}