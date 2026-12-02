// Skinned, sculpted characters (Roblin, 2026-12-02): the higher-polygon standard. Where
// tools/lib/soft.mjs hangs rigid parts on joints, here the body is ONE continuous surface whose
// corners follow up to four joints each (glTF skinning), so a neck, a waist, a shoulder bend like
// flesh and cloth, not like a toy's ball joints.
// - shapes are distance fields (s* below) melted together with smin, meshed by sculptBand;
// - clipPart cuts a mesh along any field (a neckline, a torn hem, what a shirt hides);
// - every corner is painted (colour per corner: blotches, dirt, wear, soft shade in the creases);
// - saveSkinned writes the .glb: joints, weights, materials, baked clips.
// Units are the builder's (centimetres for Roblin); `scale` turns them into metres.
import fs from 'node:fs';
import path from 'node:path';
import { Part, add, sub, mul, dot, cross, len, unit } from './soft.mjs';

export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
// eased 0..1 as x goes a -> b (a > b: falling)
export const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ------------------------------------------------------------------ noise (for paint and ragged edges)
const hash3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
    L(L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v), w);
}
export const fbm3 = (p, f = 1, oct = 3, seed = 0) => { let s = 0, a = 0.5, t = 0, x = p[0] * f + seed * 17.3, y = p[1] * f + seed * 5.1, z = p[2] * f - seed * 9.7; for (let o = 0; o < oct; o++) { s += a * noise3(x, y, z); t += a; x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s / t; };

// ------------------------------------------------------------------ distance fields (each returns f(p), < 0 inside)
const T3 = (M) => (M ? [[M[0][0], M[1][0], M[2][0]], [M[0][1], M[1][1], M[2][1]], [M[0][2], M[1][2], M[2][2]]] : null); // world -> local
export const sSphere = (c, r) => (p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r;
// an ellipsoid (radii r, turned by M: its columns are the local axes)
export const sEll = (c, r, M = null) => {
  const T = T3(M), m = Math.min(r[0], r[1], r[2]);
  return (p) => {
    let x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
    if (T) { const a = T[0][0] * x + T[0][1] * y + T[0][2] * z, b = T[1][0] * x + T[1][1] * y + T[1][2] * z, d = T[2][0] * x + T[2][1] * y + T[2][2] * z; x = a; y = b; z = d; }
    const a = x / r[0], b = y / r[1], d = z / r[2], k0 = Math.hypot(a, b, d);
    if (k0 < 1e-6) return -m;
    return (k0 * (k0 - 1)) / Math.hypot(a / r[0], b / r[1], d / r[2]);
  };
};
// a capsule a-b whose radius goes ra -> rb
export const sCap = (a, b, ra, rb = ra) => {
  const ab = sub(b, a), L2 = dot(ab, ab) || 1;
  return (p) => {
    const x = p[0] - a[0], y = p[1] - a[1], z = p[2] - a[2];
    let t = (x * ab[0] + y * ab[1] + z * ab[2]) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(x - ab[0] * t, y - ab[1] * t, z - ab[2] * t) - (ra + (rb - ra) * t);
  };
};
// a box with rounded edges (half sizes, edge radius, turned by M)
export const sBox = (c, half, rad, M = null) => {
  const T = T3(M);
  return (p) => {
    let x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
    if (T) { const a = T[0][0] * x + T[0][1] * y + T[0][2] * z, b = T[1][0] * x + T[1][1] * y + T[1][2] * z, d = T[2][0] * x + T[2][1] * y + T[2][2] * z; x = a; y = b; z = d; }
    const qx = Math.abs(x) - (half[0] - rad), qy = Math.abs(y) - (half[1] - rad), qz = Math.abs(z) - (half[2] - rad);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - rad;
  };
};
// a point pulled onto the surface f = 0
export function snap(f, p, it = 8) {
  let q = [...p];
  for (let k = 0; k < it; k++) { const g = grad(f, q), d = f(q); q = sub(q, mul(g, d)); }
  return q;
}
export function grad(f, p, h = 0.15) {
  return unit([f([p[0] + h, p[1], p[2]]) - f([p[0] - h, p[1], p[2]]), f([p[0], p[1] + h, p[2]]) - f([p[0], p[1] - h, p[2]]), f([p[0], p[1], p[2] + h]) - f([p[0], p[1], p[2] - h])]);
}

// ------------------------------------------------------------------ meshing a field
// "Surface nets", as soft.mjs's sculpt, but only worked out near the surface: the box is cut into
// blocks, and a block whose middle is further from the surface than its own size is filled with one
// value. slack: how far the field may overstate a distance (bent or scaled shapes do).
export function sculptBand(part, f, lo, hi, cell, col, { block = 4, slack = 1.8 } = {}) {
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / cell) + 1), n0 = n[0], n1 = n[1], n2 = n[2], sxy = n0 * n1;
  const val = new Float32Array(n0 * n1 * n2), p = [0, 0, 0];
  const R = Math.sqrt(3) * 0.5 * block * cell * slack;
  for (let bk = 0; bk < n2; bk += block) for (let bj = 0; bj < n1; bj += block) for (let bi = 0; bi < n0; bi += block) {
    const i1 = Math.min(n0, bi + block), j1 = Math.min(n1, bj + block), k1 = Math.min(n2, bk + block);
    p[0] = lo[0] + (bi + (block - 1) / 2) * cell; p[1] = lo[1] + (bj + (block - 1) / 2) * cell; p[2] = lo[2] + (bk + (block - 1) / 2) * cell;
    const v = f(p), far = Math.abs(v) > R;
    for (let k = bk; k < k1; k++) for (let j = bj; j < j1; j++) for (let i = bi; i < i1; i++) {
      if (far) { val[k * sxy + j * n0 + i] = v; continue; }
      p[0] = lo[0] + i * cell; p[1] = lo[1] + j * cell; p[2] = lo[2] + k * cell;
      val[k * sxy + j * n0 + i] = f(p);
    }
  }
  const cellV = new Int32Array(val.length).fill(-1), base = part.count, nr = [];
  const off = [0, 1, n0, n0 + 1, sxy, sxy + 1, sxy + n0, sxy + n0 + 1];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const h = cell * 0.3;
  for (let k = 0; k < n2 - 1; k++) for (let j = 0; j < n1 - 1; j++) for (let i = 0; i < n0 - 1; i++) {
    const o = k * sxy + j * n0 + i;
    let m8 = 0; for (let q = 0; q < 8; q++) if (val[o + off[q]] < 0) m8 |= 1 << q;
    if (m8 === 0 || m8 === 255) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (const [a, b] of E) {
      const va = val[o + off[a]], vb = val[o + off[b]]; if ((va < 0) === (vb < 0)) continue;
      const t = va / (va - vb);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++;
    }
    const x = lo[0] + (i + sx / m) * cell, y = lo[1] + (j + sy / m) * cell, z = lo[2] + (k + sz / m) * cell;
    const g = unit([f([x + h, y, z]) - f([x - h, y, z]), f([x, y + h, z]) - f([x, y - h, z]), f([x, y, z + h]) - f([x, y, z - h])]);
    cellV[o] = base + nr.length; nr.push(g);
    part.pos.push(x, y, z); part.nrm.push(g[0], g[1], g[2]); part.uv.push(col[0], col[1]);
  }
  const P = part.pos;
  const tri = (a, b, c) => {
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx; if (fx * fx + fy * fy + fz * fz < 1e-18) return;
    const A = nr[a - base], B = nr[b - base], C = nr[c - base];
    if (fx * (A[0] + B[0] + C[0]) + fy * (A[1] + B[1] + C[1]) + fz * (A[2] + B[2] + C[2]) < 0) part.idx.push(a, c, b); else part.idx.push(a, b, c);
  };
  const st = [1, n0, sxy];
  for (let k = 0; k < n2; k++) for (let j = 0; j < n1; j++) for (let i = 0; i < n0; i++) {
    const o = k * sxy + j * n0 + i, pi = [i, j, k];
    for (let d = 0; d < 3; d++) {
      if (pi[d] + 1 >= n[d]) continue;
      if ((val[o] < 0) === (val[o + st[d]] < 0)) continue;
      const u = (d + 1) % 3, v = (d + 2) % 3;
      if (pi[u] < 1 || pi[v] < 1 || pi[u] >= n[u] - 1 || pi[v] >= n[v] - 1) continue;
      const a = cellV[o], b = cellV[o - st[u]], c = cellV[o - st[u] - st[v]], e = cellV[o - st[v]];
      if (a < 0 || b < 0 || c < 0 || e < 0) continue;
      tri(a, b, c); tri(a, c, e);
    }
  }
  return part;
}

// keep the part of a mesh where g(p) >= 0: faces crossing g = 0 are cut along it (the cut is found
// on each edge by halving, so the new edge is smooth whatever the mesh)
export function clipPart(part, g, refine = 6) {
  const nv = part.count, gv = new Float32Array(nv), P = (i) => [part.pos[i * 3], part.pos[i * 3 + 1], part.pos[i * 3 + 2]];
  for (let i = 0; i < nv; i++) gv[i] = g(P(i));
  const o = { pos: [], nrm: [], uv: [], idx: [] }, map = new Int32Array(nv).fill(-1), cuts = new Map();
  const keep = (i) => { if (map[i] < 0) { map[i] = o.pos.length / 3; o.pos.push(...P(i)); o.nrm.push(part.nrm[i * 3], part.nrm[i * 3 + 1], part.nrm[i * 3 + 2]); o.uv.push(part.uv[i * 2], part.uv[i * 2 + 1]); } return map[i]; };
  const cut = (a, b) => { // a is kept, b is not
    const key = a + '_' + b; let v = cuts.get(key); if (v !== undefined) return v;
    const pa = P(a), pb = P(b); let lo = 0, hi = 1;
    for (let r = 0; r < refine; r++) { const m = (lo + hi) / 2; if (g([pa[0] + (pb[0] - pa[0]) * m, pa[1] + (pb[1] - pa[1]) * m, pa[2] + (pb[2] - pa[2]) * m]) >= 0) lo = m; else hi = m; }
    const t = (lo + hi) / 2; v = o.pos.length / 3;
    o.pos.push(pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t, pa[2] + (pb[2] - pa[2]) * t);
    o.nrm.push(...unit([0, 1, 2].map((q) => part.nrm[a * 3 + q] + (part.nrm[b * 3 + q] - part.nrm[a * 3 + q]) * t)));
    o.uv.push(part.uv[a * 2], part.uv[a * 2 + 1]);
    cuts.set(key, v); return v;
  };
  for (let t = 0; t < part.idx.length; t += 3) {
    let v = [part.idx[t], part.idx[t + 1], part.idx[t + 2]];
    const inn = v.map((i) => gv[i] >= 0), c = inn[0] + inn[1] + inn[2];
    if (c === 0) continue;
    if (c === 3) { o.idx.push(keep(v[0]), keep(v[1]), keep(v[2])); continue; }
    if (c === 1) { while (!(gv[v[0]] >= 0)) v = [v[1], v[2], v[0]]; o.idx.push(keep(v[0]), cut(v[0], v[1]), cut(v[0], v[2])); continue; }
    while (gv[v[2]] >= 0) v = [v[1], v[2], v[0]]; // v[2] is the one outside
    const a = keep(v[0]), b = keep(v[1]), bc = cut(v[1], v[2]), ac = cut(v[0], v[2]);
    o.idx.push(a, b, bc, a, bc, ac);
  }
  part.pos = o.pos; part.nrm = o.nrm; part.uv = o.uv; part.idx = o.idx;
  return part;
}

// the open edges of a mesh as loops of points (with the surface's normals), evenly spaced `step` apart
export function edgeLoops(part, step) {
  const und = new Map(), key = (a, b) => (a < b ? a + '_' + b : b + '_' + a);
  for (let t = 0; t < part.idx.length; t += 3) for (let q = 0; q < 3; q++) { const k = key(part.idx[t + q], part.idx[t + (q + 1) % 3]); und.set(k, (und.get(k) || 0) + 1); }
  const next = new Map();
  for (let t = 0; t < part.idx.length; t += 3) for (let q = 0; q < 3; q++) { const a = part.idx[t + q], b = part.idx[t + (q + 1) % 3]; if (und.get(key(a, b)) === 1) next.set(a, b); }
  const P = (i) => [part.pos[i * 3], part.pos[i * 3 + 1], part.pos[i * 3 + 2]], N = (i) => [part.nrm[i * 3], part.nrm[i * 3 + 1], part.nrm[i * 3 + 2]];
  const loops = [], seen = new Set();
  for (const s of next.keys()) {
    if (seen.has(s)) continue;
    const ids = []; let c = s;
    while (c !== undefined && !seen.has(c)) { seen.add(c); ids.push(c); c = next.get(c); }
    if (c !== s || ids.length < 6) continue;
    // evenly spaced along the loop
    const pts = ids.map(P), nrm = ids.map(N), d = [0];
    for (let k = 1; k <= pts.length; k++) d.push(d[k - 1] + len(sub(pts[k % pts.length], pts[k - 1])));
    const total = d[pts.length], m = Math.max(8, Math.round(total / step)), out = { pts: [], nrm: [], length: total };
    let q = 0;
    for (let k = 0; k < m; k++) {
      const t = (k / m) * total; while (d[q + 1] < t) q++;
      const u = (t - d[q]) / (d[q + 1] - d[q] || 1), a = q % pts.length, b = (q + 1) % pts.length;
      out.pts.push([0, 1, 2].map((c2) => pts[a][c2] + (pts[b][c2] - pts[a][c2]) * u)); out.nrm.push(unit([0, 1, 2].map((c2) => nrm[a][c2] + (nrm[b][c2] - nrm[a][c2]) * u)));
    }
    // a little smoothing: the cut's corners are not exactly even
    for (let it = 0; it < 2; it++) out.pts = out.pts.map((p2, k) => { const a = out.pts[(k + m - 1) % m], b = out.pts[(k + 1) % m]; return [0, 1, 2].map((c2) => p2[c2] * 0.5 + (a[c2] + b[c2]) * 0.25); });
    loops.push(out);
  }
  return loops;
}

// soft shade in creases, from a field F of everything solid: how much of the way out along the
// normal is blocked (1 = open, lower = tucked in)
export function creaseShade(F, p, n, steps = [0.5, 1.2, 2.4, 4, 6.5]) {
  let occ = 0, w = 1, tot = 0;
  for (const h of steps) { const d = F([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]); occ += w * clamp01((h - d) / h); tot += w; w *= 0.72; }
  return 1 - occ / tot;
}

// ------------------------------------------------------------------ quaternions (for poses), [x, y, z, w]
export const qId = [0, 0, 0, 1];
export const qAxis = (axis, a) => { const u = unit(axis), s = Math.sin(a / 2); return [u[0] * s, u[1] * s, u[2] * s, Math.cos(a / 2)]; };
export const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qInv = (q) => [-q[0], -q[1], -q[2], q[3]];
export const qRot = (q, v) => { const u = [q[0], q[1], q[2]], t = mul(cross(u, v), 2); return add(add(v, mul(t, q[3])), cross(u, t)); };
// from a 3x3 rotation whose COLUMNS are x, y, z
export function qFromBasis(x, y, z) {
  const m00 = x[0], m10 = x[1], m20 = x[2], m01 = y[0], m11 = y[1], m21 = y[2], m02 = z[0], m12 = z[1], m22 = z[2], tr = m00 + m11 + m22;
  let q;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; }
  else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; q = [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; q = [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; }
  else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; q = [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s]; }
  const l = Math.hypot(...q); return q.map((c) => c / l);
}

// A skeleton to pose: joints [{ name, parent, at (world, bind) }], every joint's rest turn is none
// (the bind pose is modelled as it stands). A pose: { joint: quaternion (its own turn) }, plus
// `move`: { joint: [x, y, z] } added to its place. world(pose) -> { joint: { p, q } }.
export class Skeleton {
  constructor(joints) { this.joints = joints; this.by = Object.fromEntries(joints.map((j) => [j.name, j])); }
  world(pose, move = {}) {
    const W = {};
    for (const j of this.joints) {
      const q = pose[j.name] || qId, m = move[j.name] || [0, 0, 0];
      if (!j.parent) { W[j.name] = { p: add(j.at, m), q }; continue; }
      const Pw = W[j.parent];
      W[j.name] = { p: add(Pw.p, qRot(Pw.q, add(sub(j.at, this.by[j.parent].at), m))), q: qMul(Pw.q, q) };
    }
    return W;
  }
  // two-bone reach: turn `upper` and `lower` so that `end` (a child of lower) lands on `target`,
  // the bend pointing towards `pole` (a direction). Writes pose[upper], pose[lower]; returns false
  // when the target is out of reach (the limb then points straight at it)
  reach(pose, move, upper, lower, end, target, pole) {
    const B = this.by, a0 = sub(B[lower].at, B[upper].at), b0 = sub(B[end].at, B[lower].at), a = len(a0), b = len(b0);
    const W = this.world(pose, move), H = W[upper].p, Qp = W[B[upper].parent].q;
    const d = sub(target, H), want = len(d), dist = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, want)), nd = unit(d);
    let pl = sub(pole, mul(nd, dot(pole, nd))); if (len(pl) < 1e-6) pl = [0, 0, 1]; pl = unit(pl);
    const cos = (a * a + dist * dist - b * b) / (2 * a * dist), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    const K = add(H, add(mul(nd, a * cos), mul(pl, a * sin))), T = add(H, mul(nd, dist));
    const frame = (x, other) => { const X = unit(x), n = unit(cross(X, other)); return [X, cross(n, X), n]; };
    const n0 = cross(a0, b0), F0a = frame(a0, b0), F0b = (() => { const X = unit(b0), n = unit(n0); return [X, cross(n, X), n]; })();
    const n1 = unit(cross(sub(K, H), sub(T, K))), F1a = (() => { const X = unit(sub(K, H)); return [X, cross(n1, X), n1]; })(), F1b = (() => { const X = unit(sub(T, K)); return [X, cross(n1, X), n1]; })();
    const rotOf = (F0, F1) => qMul(qFromBasis(...F1), qInv(qFromBasis(...F0)));
    const Qa = rotOf(F0a, F1a), Qb = rotOf(F0b, F1b);
    pose[upper] = qMul(qInv(Qp), Qa); pose[lower] = qMul(qInv(Qa), Qb);
    return want <= a + b;
  }
  // give `joint` the world turn q (whatever its parents do)
  face(pose, move, joint, q) { const W = this.world(pose, move); pose[joint] = qMul(qInv(W[this.by[joint].parent].q), q); }
}

// ------------------------------------------------------------------ writing the .glb
// joints: [{ name, parent, at: [x, y, z] in the world (bind pose) }]
// surfaces: [{ part, mat, weights(p) -> [[joint, w], ...], paint(p, n, base) -> [r, g, b] 0..255 }]
//   (base: the first texture coordinate the shapes were given - a colour's number)
// materials: [{ name, gltf: { ...glTF material }, cloth: true - wrapped in the repeating cloth picture }]
// clips: [{ name, duration, fps, loop, pose(t) -> { turn: { joint: quaternion }, move: { joint: [x, y, z] }, size: { joint: its scale } } }]
// a joint with `size` (in joints) is that big when no clip says otherwise: 0.001 keeps what hangs on it out of sight
export function saveSkinned({ name, script, joints, surfaces, materials, scale, outDir, clips = [], clothPng = null, clothDensity = 30 }) {
  const jIndex = Object.fromEntries(joints.map((j, i) => [j.name, i]));
  const acc = materials.map(() => ({ pos: [], nrm: [], col: [], jn: [], jw: [], uv: [], idx: [] }));
  const counts = {};
  for (const s of surfaces) {
    const mi = materials.findIndex((m) => m.name === s.mat); if (mi < 0) throw new Error('no material ' + s.mat);
    const A = acc[mi], cloth = !!materials[mi].cloth, p = s.part, nv = p.count, col = new Float32Array(nv * 3), jn = new Uint8Array(nv * 4), jw = new Float32Array(nv * 4);
    for (let i = 0; i < nv; i++) {
      const P = [p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]], N = [p.nrm[i * 3], p.nrm[i * 3 + 1], p.nrm[i * 3 + 2]];
      const rgb = s.paint(P, N, p.uv[i * 2]);
      for (let c = 0; c < 3; c++) col[i * 3 + c] = (Math.max(0, Math.min(255, rgb[c])) / 255) ** 2.2; // (glTF corner colours are linear)
      let w = s.weights(P).filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const tot = w.reduce((t, x) => t + x[1], 0); if (!w.length || !(tot > 0)) throw new Error('a corner with no joint on ' + s.mat);
      w.forEach(([j, x], k) => { if (jIndex[j] === undefined) throw new Error('no joint ' + j); jn[i * 4 + k] = jIndex[j]; jw[i * 4 + k] = x / tot; });
    }
    const push = (i) => { A.pos.push(p.pos[i * 3] * scale, p.pos[i * 3 + 1] * scale, p.pos[i * 3 + 2] * scale); A.nrm.push(p.nrm[i * 3], p.nrm[i * 3 + 1], p.nrm[i * 3 + 2]); A.col.push(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]); for (let k = 0; k < 4; k++) { A.jn.push(jn[i * 4 + k]); A.jw.push(jw[i * 4 + k]); } return A.pos.length / 3 - 1; };
    if (!cloth) { const base = A.pos.length / 3; for (let i = 0; i < nv; i++) push(i); for (const i of p.idx) A.idx.push(base + i); }
    else {
      // the cloth picture is laid on by each face's nearest axis: a corner is stored once per axis it is used with
      const seen = new Map();
      for (let t = 0; t < p.idx.length; t += 3) {
        const v = [p.idx[t], p.idx[t + 1], p.idx[t + 2]], P = v.map((i) => [p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]]);
        const fn = cross(sub(P[1], P[0]), sub(P[2], P[0])).map(Math.abs), ax = fn[0] > fn[1] && fn[0] > fn[2] ? 0 : fn[1] > fn[2] ? 1 : 2;
        for (let q = 0; q < 3; q++) {
          const k = v[q] * 3 + ax; let ni = seen.get(k);
          if (ni === undefined) { ni = push(v[q]); seen.set(k, ni); const m = mul(P[q], scale * clothDensity); A.uv.push(...(ax === 0 ? [m[2], m[1]] : ax === 1 ? [m[0], m[2]] : [m[0], m[1]])); }
          A.idx.push(ni);
        }
      }
    }
    counts[s.name || s.mat] = (counts[s.name || s.mat] || 0) + p.idx.length / 3;
  }
  const chunks = []; let offset = 0; const views = [], accessors = [];
  const addView = (buf, target) => { const pad = (4 - (buf.length % 4)) % 4; views.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, ...(target ? { target } : {}) }); chunks.push(buf, Buffer.alloc(pad)); offset += buf.length + pad; return views.length - 1; };
  const f32 = (a) => Buffer.from(new Float32Array(a).buffer);
  const accF = (arr, type, n, target, extra = {}) => { accessors.push({ bufferView: addView(f32(arr), target), componentType: 5126, count: arr.length / n, type, ...extra }); return accessors.length - 1; };
  // nodes: the joints, then one skinned mesh per material
  const nodes = joints.map((j) => ({ name: j.name, translation: (j.parent ? sub(j.at, joints[jIndex[j.parent]].at) : j.at).map((v) => v * scale), ...(j.size !== undefined ? { scale: [j.size, j.size, j.size] } : {}) }));
  for (const j of joints) if (j.parent) (nodes[jIndex[j.parent]].children ||= []).push(jIndex[j.name]);
  const ibm = joints.flatMap((j) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -j.at[0] * scale, -j.at[1] * scale, -j.at[2] * scale, 1]);
  const skins = [{ name, joints: joints.map((_, i) => i), skeleton: 0, inverseBindMatrices: accF(ibm, 'MAT4', 16) }];
  const meshes = [], roots = joints.map((j, i) => (j.parent ? -1 : i)).filter((i) => i >= 0);
  let tris = 0, vertsAll = 0;
  materials.forEach((m, mi) => {
    const A = acc[mi]; if (!A.idx.length) return;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < A.pos.length; k++) { const c = k % 3; if (A.pos[k] < min[c]) min[c] = A.pos[k]; if (A.pos[k] > max[c]) max[c] = A.pos[k]; }
    const attributes = { POSITION: accF(A.pos, 'VEC3', 3, 34962, { min, max }), NORMAL: accF(A.nrm, 'VEC3', 3, 34962), COLOR_0: accF(A.col, 'VEC3', 3, 34962), WEIGHTS_0: accF(A.jw, 'VEC4', 4, 34962) };
    accessors.push({ bufferView: addView(Buffer.from(new Uint8Array(A.jn).buffer), 34962), componentType: 5121, count: A.jn.length / 4, type: 'VEC4' }); attributes.JOINTS_0 = accessors.length - 1;
    if (m.cloth) attributes.TEXCOORD_0 = accF(A.uv, 'VEC2', 2, 34962);
    accessors.push({ bufferView: addView(Buffer.from(new Uint32Array(A.idx).buffer), 34963), componentType: 5125, count: A.idx.length, type: 'SCALAR' });
    meshes.push({ name: name + '_' + m.name, primitives: [{ attributes, indices: accessors.length - 1, material: mi, mode: 4 }] });
    nodes.push({ name: name + '_' + m.name, mesh: meshes.length - 1, skin: 0 }); roots.push(nodes.length - 1);
    tris += A.idx.length / 3; vertsAll += A.pos.length / 3;
  });
  const animations = clips.map((clip) => {
    const n = Math.max(1, Math.round(clip.duration * (clip.fps || 30))), times = Array.from({ length: n + 1 }, (_, k) => (k / n) * clip.duration);
    const poses = times.map((t) => clip.pose(clip.loop && t === clip.duration ? 0 : t)), samplers = [], channels = [];
    accessors.push({ bufferView: addView(f32(times)), componentType: 5126, count: times.length, type: 'SCALAR', min: [0], max: [clip.duration] }); const input = accessors.length - 1;
    const turned = new Set(poses.flatMap((p) => Object.keys(p.turn || {}))), moved = new Set(poses.flatMap((p) => Object.keys(p.move || {})));
    for (const jn of turned) {
      let last = null; const v = poses.flatMap((p) => { let q = (p.turn || {})[jn] || qId; if (last && q[0] * last[0] + q[1] * last[1] + q[2] * last[2] + q[3] * last[3] < 0) q = q.map((c) => -c); last = q; return q; });
      channels.push({ sampler: samplers.length, target: { node: jIndex[jn], path: 'rotation' } }); samplers.push({ input, output: accF(v, 'VEC4', 4), interpolation: 'LINEAR' });
    }
    for (const jn of moved) {
      const j = joints[jIndex[jn]], rest = j.parent ? sub(j.at, joints[jIndex[j.parent]].at) : j.at;
      const v = poses.flatMap((p) => add(rest, (p.move || {})[jn] || [0, 0, 0]).map((c) => c * scale));
      channels.push({ sampler: samplers.length, target: { node: jIndex[jn], path: 'translation' } }); samplers.push({ input, output: accF(v, 'VEC3', 3), interpolation: 'LINEAR' });
    }
    for (const jn of new Set(poses.flatMap((p) => Object.keys(p.size || {})))) {
      const v = poses.flatMap((p) => { const k = Math.max(0.001, (p.size || {})[jn] ?? joints[jIndex[jn]].size ?? 1); return [k, k, k]; });
      channels.push({ sampler: samplers.length, target: { node: jIndex[jn], path: 'scale' } }); samplers.push({ input, output: accF(v, 'VEC3', 3), interpolation: 'LINEAR' });
    }
    return { name: clip.name, samplers, channels };
  });
  const json = {
    asset: { version: '2.0', generator: 'tools/' + script }, scene: 0, scenes: [{ name, nodes: roots }], nodes, meshes, skins,
    materials: materials.map((m) => ({ name: m.name, ...m.gltf, pbrMetallicRoughness: { ...(m.gltf.pbrMetallicRoughness || {}), ...(m.cloth && clothPng ? { baseColorTexture: { index: 0 } } : {}) } })),
    ...(animations.length ? { animations } : {}),
    ...(clothPng ? { textures: [{ sampler: 0, source: 0 }], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], images: [{ name: name + '_cloth', bufferView: addView(clothPng), mimeType: 'image/png' }] } : {}),
    accessors, bufferViews: views, buffers: [{ byteLength: offset }],
  };
  let jb = Buffer.from(JSON.stringify(json)); jb = Buffer.concat([jb, Buffer.alloc((4 - (jb.length % 4)) % 4, 0x20)]);
  const bin = Buffer.concat(chunks), header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jb.length + 8 + bin.length, 8);
  const ch = (type, data) => { const h = Buffer.alloc(8); h.writeUInt32LE(data.length, 0); h.writeUInt32LE(type, 4); return Buffer.concat([h, data]); };
  const glb = Buffer.concat([header, ch(0x4e4f534a, jb), ch(0x004e4942, bin)]);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, name + '.glb'), glb);
  if (clothPng) fs.writeFileSync(path.join(outDir, name + '_cloth.png'), clothPng);
  console.log(Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', '));
  console.log(`${name}.glb: ${tris} triangles, ${vertsAll} corners, ${joints.length} joints, ${(glb.length / 1048576).toFixed(2)} MB -> ${outDir}`);
  return { tris, bytes: glb.length };
}

export { Part };
