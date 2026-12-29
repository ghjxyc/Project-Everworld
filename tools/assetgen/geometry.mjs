/**
 * Small procedural geometry kit for original GLB assets (no dependencies).
 * All coordinates are in meters, +Y up, +Z forward. Generators return indexed
 * primitives { positions:number[], indices:number[] }; helpers convert to
 * triangle soup with per-vertex normals for merging by material.
 */

export function computeNormals(positions, indices) {
  const normals = new Array(positions.length).fill(0);
  const add = (a, b, c) => {
    const ax = positions[a * 3], ay = positions[a * 3 + 1], az = positions[a * 3 + 2];
    const bx = positions[b * 3], by = positions[b * 3 + 1], bz = positions[b * 3 + 2];
    const cx = positions[c * 3], cy = positions[c * 3 + 1], cz = positions[c * 3 + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    normals[a * 3] += nx; normals[a * 3 + 1] += ny; normals[a * 3 + 2] += nz;
    normals[b * 3] += nx; normals[b * 3 + 1] += ny; normals[b * 3 + 2] += nz;
    normals[c * 3] += nx; normals[c * 3 + 1] += ny; normals[c * 3 + 2] += nz;
  };
  for (let i = 0; i < indices.length; i += 3) add(indices[i], indices[i + 1], indices[i + 2]);
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= len; normals[i + 1] /= len; normals[i + 2] /= len;
  }
  return normals;
}

/** Converts indexed primitive to triangle soup with normals. */
export function toSoup(prim, color = null, shade = null) {
  const { positions, indices } = prim;
  const normals = prim.normals ?? computeNormals(positions, indices);
  const outPos = [];
  const outNorm = [];
  const outColor = [];
  for (const idx of indices) {
    outPos.push(positions[idx * 3], positions[idx * 3 + 1], positions[idx * 3 + 2]);
    outNorm.push(normals[idx * 3], normals[idx * 3 + 1], normals[idx * 3 + 2]);
    if (color) {
      const s = shade ? shade(positions[idx * 3], positions[idx * 3 + 1], positions[idx * 3 + 2], normals[idx * 3], normals[idx * 3 + 1], normals[idx * 3 + 2]) : 1;
      outColor.push(color[0] * s, color[1] * s, color[2] * s);
    }
  }
  return { positions: outPos, normals: outNorm, colors: outColor };
}

export function ellipsoid(center, radii, seg = 12, rings = 8, vStart = 0, vEnd = Math.PI) {
  const [cx, cy, cz] = center;
  const [rx, ry, rz] = radii;
  const positions = [];
  const indices = [];
  for (let j = 0; j <= rings; j += 1) {
    const v = vStart + ((vEnd - vStart) * j) / rings;
    const sv = Math.sin(v), cv = Math.cos(v);
    for (let i = 0; i <= seg; i += 1) {
      const u = (i / seg) * Math.PI * 2;
      positions.push(cx + Math.sin(u) * sv * rx, cy + cv * ry, cz + Math.cos(u) * sv * rz);
    }
  }
  const row = seg + 1;
  for (let j = 0; j < rings; j += 1) {
    for (let i = 0; i < seg; i += 1) {
      const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  return { positions, indices };
}

/** Surface of revolution around Y. profile: [{ y, r, rz? }] (rx = r, rz default r). */
export function latheY(profile, seg = 12) {
  const positions = [];
  const indices = [];
  const rings = [];
  for (const p of profile) {
    if (p.r <= 1e-5) {
      rings.push({ pole: true, idx: positions.length / 3 });
      positions.push(0, p.y, 0);
    } else {
      const start = positions.length / 3;
      const rz = p.rz ?? p.r;
      for (let i = 0; i < seg; i += 1) {
        const a = (i / seg) * Math.PI * 2;
        positions.push(Math.sin(a) * p.r, p.y, Math.cos(a) * rz);
      }
      rings.push({ pole: false, start });
    }
  }
  for (let r = 0; r < rings.length - 1; r += 1) {
    const A = rings[r], B = rings[r + 1];
    if (A.pole && B.pole) continue;
    if (A.pole) {
      for (let i = 0; i < seg; i += 1) indices.push(A.idx, B.start + ((i + 1) % seg), B.start + i);
    } else if (B.pole) {
      for (let i = 0; i < seg; i += 1) indices.push(A.start + i, A.start + ((i + 1) % seg), B.idx);
    } else {
      for (let i = 0; i < seg; i += 1) {
        const a = A.start + i, b = A.start + ((i + 1) % seg), c = B.start + i, d = B.start + ((i + 1) % seg);
        indices.push(a, b, c, b, d, c);
      }
    }
  }
  return { positions, indices };
}

/** Tube along polyline points with per-point radius (rx,rz optional). */
export function tube(points, radii, seg = 10, caps = true) {
  const positions = [];
  const indices = [];
  const rows = [];
  for (let p = 0; p < points.length; p += 1) {
    const cur = points[p];
    const prev = points[Math.max(0, p - 1)];
    const next = points[Math.min(points.length - 1, p + 1)];
    let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    // Frame: side = up × tangent (fallback X), up2 = tangent × side
    let sx = tz, sy = 0, sz = -tx;
    if (Math.hypot(sx, sy, sz) < 1e-4) { sx = 1; sy = 0; sz = 0; }
    const sl = Math.hypot(sx, sy, sz); sx /= sl; sz /= sl;
    const ux = ty * sz - tz * sy, uy = tz * sx - tx * sz, uz = tx * sy - ty * sx;
    const rr = Array.isArray(radii[p]) ? radii[p] : [radii[p], radii[p]];
    const start = positions.length / 3;
    for (let i = 0; i < seg; i += 1) {
      const a = (i / seg) * Math.PI * 2;
      const c = Math.cos(a) * rr[0], s = Math.sin(a) * rr[1];
      positions.push(cur[0] + sx * c + ux * s, cur[1] + sy * c + uy * s, cur[2] + sz * c + uz * s);
    }
    rows.push(start);
  }
  for (let p = 0; p < rows.length - 1; p += 1) {
    for (let i = 0; i < seg; i += 1) {
      const a = rows[p] + i, b = rows[p] + ((i + 1) % seg);
      const c = rows[p + 1] + i, d = rows[p + 1] + ((i + 1) % seg);
      indices.push(a, c, b, b, c, d);
    }
  }
  if (caps) {
    const capRing = (rowStart, pt, flip) => {
      const centerIdx = positions.length / 3;
      positions.push(pt[0], pt[1], pt[2]);
      for (let i = 0; i < seg; i += 1) {
        const a = rowStart + i, b = rowStart + ((i + 1) % seg);
        if (flip) indices.push(centerIdx, a, b); else indices.push(centerIdx, b, a);
      }
    };
    capRing(rows[0], points[0], false);
    capRing(rows[rows.length - 1], points[points.length - 1], true);
  }
  return { positions, indices };
}

/** Curved double-sided sheet (cape) along vertical rows: [{y, z, width, bow?}] (x=0 center). */
export function ribbon(rows, cols = 4) {
  const positions = [];
  const indices = [];
  for (const row of rows) {
    for (let c = 0; c <= cols; c += 1) {
      const t = c / cols - 0.5;
      const x = t * row.width;
      const bow = row.bow ?? 0;
      const z = row.z - (1 - Math.pow(t * 2, 2)) * bow;
      positions.push(x, row.y, z);
    }
  }
  const stride = cols + 1;
  for (let r = 0; r < rows.length - 1; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const a = r * stride + c, b = a + 1, d = a + stride, e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }
  return { positions, indices };
}

/** Axis-aligned box with hard normals (triangle soup, 36 verts). */
export function boxSoup(center, size, color = null) {
  const [cx, cy, cz] = center;
  const [hx, hy, hz] = [size[0] / 2, size[1] / 2, size[2] / 2];
  const faces = [
    { n: [1, 0, 0], v: [[hx, -hy, -hz], [hx, -hy, hz], [hx, hy, hz], [hx, hy, -hz]] },
    { n: [-1, 0, 0], v: [[-hx, -hy, hz], [-hx, -hy, -hz], [-hx, hy, -hz], [-hx, hy, hz]] },
    { n: [0, 1, 0], v: [[-hx, hy, -hz], [hx, hy, -hz], [hx, hy, hz], [-hx, hy, hz]] },
    { n: [0, -1, 0], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, -hy, -hz], [-hx, -hy, -hz]] },
    { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
  ];
  const positions = [], normals = [], colors = [];
  for (const f of faces) {
    for (const idx of [0, 1, 2, 0, 2, 3]) {
      const p = f.v[idx];
      positions.push(cx + p[0], cy + p[1], cz + p[2]);
      normals.push(f.n[0], f.n[1], f.n[2]);
      if (color) colors.push(color[0], color[1], color[2]);
    }
  }
  return { positions, normals, colors };
}

export function rotatePoints(prim, rx = 0, ry = 0, rz = 0, origin = [0, 0, 0], offset = [0, 0, 0]) {
  const [ox, oy, oz] = origin;
  const [dx, dy, dz] = offset;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  for (let i = 0; i < prim.positions.length; i += 3) {
    let x = prim.positions[i] - ox, y = prim.positions[i + 1] - oy, z = prim.positions[i + 2] - oz;
    // X rotation
    let y1 = y * cx - z * sx, z1 = y * sx + z * cx;
    // Y rotation
    let x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy;
    // Z rotation
    let x3 = x2 * cz - y1 * sz, y3 = x2 * sz + y1 * cz;
    prim.positions[i] = x3 + ox + dx;
    prim.positions[i + 1] = y3 + oy + dy;
    prim.positions[i + 2] = z2 + oz + dz;
  }
  if (prim.normals) delete prim.normals;
  return prim;
}

export function translatePrim(prim, dx, dy, dz) {
  for (let i = 0; i < prim.positions.length; i += 3) {
    prim.positions[i] += dx;
    prim.positions[i + 1] += dy;
    prim.positions[i + 2] += dz;
  }
  return prim;
}

/** Torus around Y axis centered at (cx, cy, cz). */
export function torusY(center, radius, tubeR, seg = 18, tubeSeg = 6) {
  const [cx, cy, cz] = center;
  const positions = [];
  const indices = [];
  for (let i = 0; i <= seg; i += 1) {
    const u = (i / seg) * Math.PI * 2;
    const cu = Math.cos(u), su = Math.sin(u);
    for (let j = 0; j <= tubeSeg; j += 1) {
      const v = (j / tubeSeg) * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      const r = radius + tubeR * cv;
      positions.push(cx + cu * r, cy + tubeR * sv, cz + su * r);
    }
  }
  const row = tubeSeg + 1;
  for (let i = 0; i < seg; i += 1) {
    for (let j = 0; j < tubeSeg; j += 1) {
      const a = i * row + j, b = (i + 1) * row + j, c = a + 1, d = b + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  return { positions, indices };
}