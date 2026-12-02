// Soft, toy-like models (the new standard, ART_DIRECTION.md: rounded edges, smooth shading, flat
// colours): every shape is a smooth parametric surface (ellipsoid, rounded box, lathe, swept tube)
// with its own smooth normals, coloured from a small palette texture (one cell per colour) and
// optional painted decals. Parts hang on joints (glTF nodes, no skinning) like tools/lib/rig3.mjs.
// Units are whatever the builder likes; `scale` in saveSoft turns them into metres.
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

// ------------------------------------------------------------------ small vector maths
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a, b, t) => a + (b - a) * t;
const spow = (x, e) => Math.sign(x) * Math.abs(x) ** e;

// rotation matrices (3x3, row-major arrays of rows) and applying them
export function rotX(a) { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }
export function rotY(a) { const c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; }
export function rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; }
export const mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
export const mv = (M, v) => M.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
// a basis whose columns are x, y, z: turns local (x, y, z) into world
export const basis = (x, y, z) => [[x[0], y[0], z[0]], [x[1], y[1], z[1]], [x[2], y[2], z[2]]];
// Euler XYZ (as three.js) to a quaternion [x, y, z, w]
export function quat(x, y, z) {
  const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2), s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3];
}

// ------------------------------------------------------------------ the palette texture
// cells of flat colour (4 x 4 grid of 32 px in the top half) and painted decals (the bottom half)
export class Palette {
  constructor(size = 256) { this.size = size; this.img = new Uint8Array(size * size * 4); this.cells = {}; this.n = 0; this.decals = {}; }
  colour(name, rgb) {
    const i = this.n++, cx = (i % 8) * 32, cy = Math.floor(i / 8) * 32;
    if (cy + 32 > this.size / 2) throw new Error('palette full');
    this.fill(cx, cy, 32, 32, rgb);
    this.cells[name] = [(cx + 16) / this.size, (cy + 16) / this.size];
    return this;
  }
  fill(x0, y0, w, h, rgb, a = 1) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.put(x, y, rgb, a); }
  put(x, y, rgb, a = 1) {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return;
    const k = (y * this.size + x) * 4;
    for (let c = 0; c < 3; c++) this.img[k + c] = Math.max(0, Math.min(255, Math.round(this.img[k + c] * (1 - a) + rgb[c] * a)));
    this.img[k + 3] = 255;
  }
  // a decal region (pixels) painted by paint(at(u, v) -> pixel setter in 0..1 coordinates)
  decal(name, x, y, w, h, paint) {
    this.decals[name] = { x, y, w, h };
    // shade(u, v) -> [rgb] or null: supersampled 4x4 so the edges are smooth
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      let acc = [0, 0, 0], n = 0;
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
        const c = paint((px + (sx + 0.5) / 4) / w, (py + (sy + 0.5) / 4) / h);
        acc = add(acc, c); n++;
      }
      this.put(x + px, y + py, mul(acc, 1 / n));
    }
    return this;
  }
  uv(name) { const c = this.cells[name]; if (!c) throw new Error('no colour ' + name); return c; }
  decalUv(name, u, v) { const d = this.decals[name]; return [(d.x + u * d.w) / this.size, (d.y + v * d.h) / this.size]; }
  png() {
    const S = this.size, raw = Buffer.alloc((S * 4 + 1) * S);
    for (let y = 0; y < S; y++) { raw[y * (S * 4 + 1)] = 0; Buffer.from(this.img.buffer, y * S * 4, S * 4).copy(raw, y * (S * 4 + 1) + 1); }
    const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
    const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
    const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const ih = Buffer.alloc(13); ih.writeUInt32BE(S, 0); ih.writeUInt32BE(S, 4); ih[8] = 8; ih[9] = 6;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  }
}

// ------------------------------------------------------------------ surfaces
// A grid surface: P(i, j) for i in 0..nu (around), j in 0..nv (along). closedU: the last column is
// the first. Normals: smooth, averaged over the grid's faces by position (poles and seams too), or
// given by N(i, j). uv(i, j, p) -> [u, v]. Every shape is its own smoothing group: hard creases
// only where two shapes meet (that is where the toy's parts meet).
export class Part {
  constructor(material = 0) { this.material = material; this.pos = []; this.nrm = []; this.uv = []; this.idx = []; }
  get tris() { return this.idx.length / 3; }
  grid(nu, nv, P, uv, { closedU = false, N = null, flip = false } = {}) {
    const base = this.pos.length / 3, cols = closedU ? nu : nu + 1, pts = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) { const p = P(i, j); pts.push(p); this.pos.push(...p); this.uv.push(...uv(i, j, p)); }
    const id = (i, j) => base + j * cols + (closedU ? i % nu : i);
    const tri = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1);
      tri.push(flip ? [a, c, b] : [a, b, c], flip ? [a, d, c] : [a, c, d]);
    }
    const P3 = (k) => this.pos.slice(k * 3, k * 3 + 3);
    const keep = tri.filter(([a, b, c]) => len(cross(sub(P3(b), P3(a)), sub(P3(c), P3(a)))) > 1e-9);
    for (const t of keep) this.idx.push(...t);
    // normals
    const n = pts.map(() => [0, 0, 0]);
    if (N) { for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) n[j * cols + i] = unit(N(i, j)); }
    else {
      const byPos = new Map(), key = (p) => p.map((x) => Math.round(x * 1000)).join(',');
      for (const [a, b, c] of keep) {
        const fn = cross(sub(P3(b), P3(a)), sub(P3(c), P3(a)));
        for (const k of [a, b, c]) { const kk = key(P3(k)); byPos.set(kk, add(byPos.get(kk) || [0, 0, 0], fn)); }
      }
      for (let k = 0; k < pts.length; k++) n[k] = unit(byPos.get(key(pts[k])) || [0, 1, 0]);
    }
    for (const v of n) this.nrm.push(...v);
    return this;
  }
  // turn and move everything added since vertex `from` (M: 3x3 with no shear, at: offset)
  place(from, M, at) {
    for (let k = from; k < this.pos.length / 3; k++) {
      const p = mv(M, this.pos.slice(k * 3, k * 3 + 3)), n = unit(mv(M, this.nrm.slice(k * 3, k * 3 + 3)));
      this.pos.splice(k * 3, 3, ...add(p, at)); this.nrm.splice(k * 3, 3, ...n);
    }
  }
  get count() { return this.pos.length / 3; }
  // make the faces added since (fromVert, fromIdx) look away from `ref` (a point inside the shape)
  faceOut(fromVert, fromIdx, ref, normals = true) {
    let s = 0;
    for (let k = fromIdx; k < this.idx.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((q) => this.pos.slice(this.idx[k + q] * 3, this.idx[k + q] * 3 + 3));
      s += dot(cross(sub(b, a), sub(c, a)), sub(mul(add(add(a, b), c), 1 / 3), ref));
    }
    if (s >= 0) return;
    for (let k = fromIdx; k < this.idx.length; k += 3) { const t = this.idx[k + 1]; this.idx[k + 1] = this.idx[k + 2]; this.idx[k + 2] = t; }
    if (normals) for (let k = fromVert * 3; k < this.nrm.length; k++) this.nrm[k] = -this.nrm[k];
  }
  shift(v) { for (let k = 0; k < this.pos.length; k += 3) { this.pos[k] += v[0]; this.pos[k + 1] += v[1]; this.pos[k + 2] += v[2]; } return this; }
  mirrorX() { for (let k = 0; k < this.pos.length; k += 3) { this.pos[k] = -this.pos[k]; this.nrm[k] = -this.nrm[k]; } for (let k = 0; k < this.idx.length; k += 3) { const t = this.idx[k + 1]; this.idx[k + 1] = this.idx[k + 2]; this.idx[k + 2] = t; } return this; }
}

// a superellipsoid: radii r [x, y, z], roundness e (1 = ellipsoid, 0.2 = a box with soft edges),
// nu around Y, nv pole to pole
export function blob(part, c, r, col, { e = 1, ey = e, nu = 24, nv = 14, M = null, uv = null } = {}) {
  const from = part.count;
  const P = (i, j) => {
    const th = (i / nu) * Math.PI * 2, ph = -Math.PI / 2 + (j / nv) * Math.PI;
    const cp = spow(Math.cos(ph), ey), sp = spow(Math.sin(ph), ey);
    return [r[0] * cp * spow(Math.sin(th), e), r[1] * sp, r[2] * cp * spow(Math.cos(th), e)];
  };
  // normals of a superellipsoid from its implicit gradient
  const N = (i, j) => {
    const p = P(i, j); if (Math.abs(j - 0) < 1e-9) return [0, -1, 0]; if (j === nv) return [0, 1, 0];
    const g = (x, rr, ee) => (2 / ee) * spow(x / rr, 2 / ee - 1) / rr;
    return [g(p[0], r[0], e), g(p[1], r[1], ey), g(p[2], r[2], e)];
  };
  part.grid(nu, nv, P, uv || (() => col), { closedU: true, N: e === 1 && ey === 1 ? (i, j) => { const p = P(i, j); return [p[0] / r[0] ** 2, p[1] / r[1] ** 2, p[2] / r[2] ** 2]; } : N });
  part.place(from, M || [[1, 0, 0], [0, 1, 0], [0, 0, 1]], c);
  return part;
}

// a lathe round the local Y axis: profile [[radius, y], ...] bottom to top; zs: depth / width
export function lathe(part, c, profile, col, { nu = 24, zs = 1, xs = 1, M = null, zOff = null } = {}) {
  const from = part.count;
  part.grid(nu, profile.length - 1, (i, j) => {
    const a = (i / nu) * Math.PI * 2, [r, y] = profile[j];
    return [Math.sin(a) * r * xs, y, Math.cos(a) * r * zs + (zOff ? zOff(y, a) : 0)];
  }, () => col, { closedU: true });
  part.place(from, M || [[1, 0, 0], [0, 1, 0], [0, 0, 1]], c);
  return part;
}

// a tube swept along a path of points, each with an "up" (the cross-section's first axis);
// section: ellipse half-sizes [along up, across]; closed: the path is a loop
export function tubeAlong(part, pts, ups, sec, col, { nu = 12, closed = false, uv = null } = {}) {
  const n = pts.length, rings = [];
  for (let k = 0; k < n; k++) {
    const prev = pts[closed ? (k - 1 + n) % n : Math.max(0, k - 1)], next = pts[closed ? (k + 1) % n : Math.min(n - 1, k + 1)];
    const t = unit(sub(next, prev)), u = unit(sub(ups[k], mul(t, dot(ups[k], t)))), b = cross(t, u);
    const s = typeof sec === 'function' ? sec(k / (n - 1)) : sec;
    rings.push({ p: pts[k], u, b, s });
  }
  const nv = closed ? n : n - 1;
  part.grid(nu, nv, (i, j) => {
    const R = rings[j % n], a = (i / nu) * Math.PI * 2;
    return add(R.p, add(mul(R.u, Math.cos(a) * R.s[0]), mul(R.b, Math.sin(a) * R.s[1])));
  }, uv || (() => col), { closedU: true });
  return part;
}

// a ring (torus) round the local Y axis at height c[1]: radius R, tube half-sizes a (out) x b (up)
export function ring(part, c, R, a, b, col, { nu = 24, nt = 8, zs = 1, M = null } = {}) {
  const prof = [];
  for (let k = 0; k <= nt; k++) { const t = -Math.PI / 2 + (k / nt) * Math.PI * 2; prof.push([R + a * Math.cos(t), b * Math.sin(t)]); }
  return lathe(part, c, prof, col, { nu, zs, M });
}

// a capsule from a to b, radius r (ra at a, rb at b)
export function capsule(part, a, b, r, col, { nu = 12, nv = 10, rb = r, squash = 1 } = {}) {
  const d = sub(b, a), L = len(d), y = unit(d);
  const ref = Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const x = unit(cross(ref, y)), z = cross(x, y);
  const prof = [];
  const half = Math.ceil(nv / 2);
  for (let k = 0; k <= half; k++) { const ph = -Math.PI / 2 + (k / half) * (Math.PI / 2); prof.push([Math.cos(ph) * r, Math.sin(ph) * r]); }
  for (let k = 0; k <= half; k++) { const ph = (k / half) * (Math.PI / 2); prof.push([Math.cos(ph) * rb, L + Math.sin(ph) * rb]); }
  prof[0][0] = 0; prof[prof.length - 1][0] = 0;
  return lathe(part, a, prof, col, { nu, zs: squash, M: basis(x, y, z) });
}

// ------------------------------------------------------------------ writing the .glb
// joints: [{ name, parent, at: [x, y, z] (in the parent's frame), rot: [x, y, z] Euler | null,
// parts: [Part] }]; materials: glTF materials (0 = the palette-textured one)
// clips: [{ name, duration (s), fps, pose(t) -> { joint: { r: [x, y, z] turn added to the rest (Euler), p: [x, y, z] move added to the rest } } }]
// baked at fps; a clip only holds the joints its pose names.
// detail: { png, density, tint } - a trial of a textured look. Every palette-coloured face then
// takes its colour from its corners (COLOR_0, with tint(joint, p, n, rgb) -> rgb to shade or dirty
// it) and is wrapped in one small repeating cloth texture laid on by the face's nearest axis, at
// `density` repeats a metre (no unwrapping needed); the painted decals keep the palette's picture.
// external: true - the pictures are written as PNG files next to the model and not put inside it (the game
// loads them itself, src/render/models.js: a picture inside a .glb becomes a blob: address, which the
// artifact's page may refuse). The materials keep their names; the game gives each its pictures.
export function saveSoft({ name, script, joints, materials, palette, scale, outDir, clips = [], detail = null, external = false }) {
  // (detail.cloth(u, v): is this palette colour cloth? The rest - rubber, skin, plastic - stays plain: its corner colours and no picture)
  // (detail.metal(u, v): is this palette colour metal? It shines: it needs something to reflect - an environment map - wherever it is shown)
  if (detail) materials = [...materials, { name: 'plain', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.7 } }, { name: 'metal', pbrMetallicRoughness: detail.metalColor ? { baseColorTexture: { index: 2 }, metallicRoughnessTexture: { index: 3 }, metallicFactor: 1, roughnessFactor: 1 } : { metallicFactor: 0.9, roughnessFactor: 0.52 } } /* (metalColor, metalRough: repeating pictures of scratched metal - its colour, and how rough (green) and how metallic (blue) each spot is) */, { name: 'decal', pbrMetallicRoughness: { baseColorTexture: { index: 1 }, metallicFactor: 0, roughnessFactor: 0.85 } }];
  const explode = (p, jn) => {
    const cloth = { pos: [], nrm: [], uv: [], col: [], idx: [], material: 0 }, plain = { pos: [], nrm: [], uv: [], col: [], idx: [], material: materials.length - 3 }, metal = { pos: [], nrm: [], uv: [], col: [], idx: [], material: materials.length - 2 }, decal = { pos: [], nrm: [], uv: [], idx: [], material: materials.length - 1 };
    const S2 = palette.size, pick = (u, v) => { const k = (Math.min(S2 - 1, Math.floor(v * S2)) * S2 + Math.min(S2 - 1, Math.floor(u * S2))) * 4; return [palette.img[k], palette.img[k + 1], palette.img[k + 2]]; };
    for (let t = 0; t < p.idx.length; t += 3) {
      const ids = [p.idx[t], p.idx[t + 1], p.idx[t + 2]], P = ids.map((i) => p.pos.slice(i * 3, i * 3 + 3)), N = ids.map((i) => p.nrm.slice(i * 3, i * 3 + 3)), U = ids.map((i) => p.uv.slice(i * 2, i * 2 + 2));
      if (U.every((u) => u[1] > 0.5)) { for (let q = 0; q < 3; q++) { decal.idx.push(decal.pos.length / 3); decal.pos.push(...P[q]); decal.nrm.push(...N[q]); decal.uv.push(...U[q]); } continue; }
      const fn = cross(sub(P[1], P[0]), sub(P[2], P[0])).map(Math.abs), ax = fn[0] > fn[1] && fn[0] > fn[2] ? 0 : fn[1] > fn[2] ? 1 : 2;
      const to = detail.metal && detail.metal(...U[0]) ? metal : !detail.cloth || detail.cloth(...U[0]) ? cloth : plain;
      for (let q = 0; q < 3; q++) {
        const cloth = to, m = mul(P[q], scale * detail.density), rgb = detail.tint ? detail.tint(jn, P[q], N[q], pick(...U[q])) : pick(...U[q]);
        cloth.idx.push(cloth.pos.length / 3); cloth.pos.push(...P[q]); cloth.nrm.push(...N[q]);
        cloth.uv.push(...(ax === 0 ? [m[2], m[1]] : ax === 1 ? [m[0], m[2]] : [m[0], m[1]]));
        cloth.col.push(...rgb.map((c) => (Math.max(0, Math.min(255, c)) / 255) ** 2.2)); // (glTF vertex colours are linear)
      }
    }
    // corners that are the same (place, normal, picture, colour) are stored once: about a third of the size
    const weld = (q) => {
      const seen = new Map(), o = { pos: [], nrm: [], uv: [], idx: [], material: q.material, ...(q.col ? { col: [] } : {}) }, key = (i) => [q.pos[i * 3], q.pos[i * 3 + 1], q.pos[i * 3 + 2], q.nrm[i * 3], q.nrm[i * 3 + 1], q.nrm[i * 3 + 2], q.uv[i * 2], q.uv[i * 2 + 1], ...(q.col ? [q.col[i * 3], q.col[i * 3 + 1], q.col[i * 3 + 2]] : [])].map((v) => Math.round(v * 2000)).join(',');
      for (const i of q.idx) { const k = key(i); let n = seen.get(k); if (n === undefined) { n = o.pos.length / 3; seen.set(k, n); o.pos.push(q.pos[i * 3], q.pos[i * 3 + 1], q.pos[i * 3 + 2]); o.nrm.push(q.nrm[i * 3], q.nrm[i * 3 + 1], q.nrm[i * 3 + 2]); o.uv.push(q.uv[i * 2], q.uv[i * 2 + 1]); if (q.col) o.col.push(q.col[i * 3], q.col[i * 3 + 1], q.col[i * 3 + 2]); } o.idx.push(n); }
      return o;
    };
    return [cloth, plain, metal, decal].filter((q) => q.idx.length).map(weld).map((q) => ({ ...q, count: q.pos.length / 3, tris: q.idx.length / 3 }));
  };
  const chunks = []; let offset = 0; const views = [], accessors = [];
  const addView = (buf, target) => { const pad = (4 - (buf.length % 4)) % 4; views.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, ...(target ? { target } : {}) }); chunks.push(buf, Buffer.alloc(pad)); offset += buf.length + pad; return views.length - 1; };
  const f32 = (a) => Buffer.from(new Float32Array(a).buffer);
  const acc = (arr, type, n, target, extra = {}) => { accessors.push({ bufferView: addView(f32(arr), target), componentType: 5126, count: arr.length / n, type, ...extra }); return accessors.length - 1; };
  const meshes = [], nodes = [];
  let tris = 0;
  const byName = {};
  for (const j of joints) {
    const node = { name: j.name, translation: j.at.map((v) => v * scale), ...(j.quat ? { rotation: j.quat } : j.rot ? { rotation: quat(...j.rot) } : {}), ...(j.scale ? { scale: j.scale } : {}) };
    const prims = [];
    for (const p of (j.parts || []).flatMap((q) => (detail && q.material === 0 && q.idx.length ? explode(q, j.name) : [q]))) {
      if (!p.idx.length) continue;
      const pos = p.pos.map((v) => v * scale);
      const min = [0, 1, 2].map((k) => Math.min(...pos.filter((_, i) => i % 3 === k))), max = [0, 1, 2].map((k) => Math.max(...pos.filter((_, i) => i % 3 === k)));
      const attributes = { POSITION: acc(pos, 'VEC3', 3, 34962, { min, max }), NORMAL: acc(p.nrm, 'VEC3', 3, 34962), TEXCOORD_0: acc(p.uv, 'VEC2', 2, 34962), ...(p.col ? { COLOR_0: acc(p.col, 'VEC3', 3, 34962) } : {}) };
      const big = p.count > 65535;
      accessors.push({ bufferView: addView(Buffer.from((big ? new Uint32Array(p.idx) : new Uint16Array(p.idx)).buffer), 34963), componentType: big ? 5125 : 5123, count: p.idx.length, type: 'SCALAR' });
      prims.push({ attributes, indices: accessors.length - 1, material: p.material, mode: 4 });
      tris += p.tris; (saveSoft.by ||= {})[j.name] = (saveSoft.by[j.name] || 0) + p.tris;
    }
    if (prims.length) { meshes.push({ name: j.name, primitives: prims }); node.mesh = meshes.length - 1; }
    byName[j.name] = nodes.length; nodes.push(node);
  }
  for (const j of joints) if (j.parent) (nodes[byName[j.parent]].children ||= []).push(byName[j.name]);
  const animations = clips.map((clip) => {
    const n = Math.round(clip.duration * (clip.fps || 30)), times = Array.from({ length: n + 1 }, (_, k) => (k / n) * clip.duration);
    const poses = times.map((t) => clip.pose(clip.loop && t === clip.duration ? 0 : t)), samplers = [], channels = [];
    const tAcc = () => { accessors.push({ bufferView: addView(f32(times)), componentType: 5126, count: times.length, type: 'SCALAR', min: [0], max: [clip.duration] }); return accessors.length - 1; };
    const input = tAcc();
    for (const jn of Object.keys(poses[0])) {
      const j = joints.find((q) => q.name === jn); if (!j) throw new Error('no joint ' + jn);
      const rest = j.rot || [0, 0, 0];
      // (q: the joint's turn outright, as a quaternion, and at: its place outright, in the parent's frame - for parts solved each frame, like a hose's links)
      if (poses[0][jn].q) {
        let last = null; const v = poses.flatMap((p) => { let q = p[jn].q; if (last && q[0] * last[0] + q[1] * last[1] + q[2] * last[2] + q[3] * last[3] < 0) q = q.map((c) => -c); last = q; return q; });
        accessors.push({ bufferView: addView(f32(v)), componentType: 5126, count: times.length, type: 'VEC4' }); channels.push({ sampler: samplers.length, target: { node: byName[jn], path: 'rotation' } }); samplers.push({ input, output: accessors.length - 1, interpolation: 'LINEAR' });
        const w = poses.flatMap((p) => p[jn].at.map((c) => c * scale)); accessors.push({ bufferView: addView(f32(w)), componentType: 5126, count: times.length, type: 'VEC3' }); channels.push({ sampler: samplers.length, target: { node: byName[jn], path: 'translation' } }); samplers.push({ input, output: accessors.length - 1, interpolation: 'LINEAR' });
        if (poses.some((p) => p[jn].s)) { const sv = poses.flatMap((p) => p[jn].s || j.scale || [1, 1, 1]); accessors.push({ bufferView: addView(f32(sv)), componentType: 5126, count: times.length, type: 'VEC3' }); channels.push({ sampler: samplers.length, target: { node: byName[jn], path: 'scale' } }); samplers.push({ input, output: accessors.length - 1, interpolation: 'LINEAR' }); } // (a part placed outright may also grow and shrink: the slam's mark)
        continue;
      }
      if (poses.some((p) => p[jn].r)) { const v = poses.flatMap((p) => { const r = p[jn].r || [0, 0, 0]; return quat(rest[0] + r[0], rest[1] + r[1], rest[2] + r[2]); }); accessors.push({ bufferView: addView(f32(v)), componentType: 5126, count: times.length, type: 'VEC4' }); channels.push({ sampler: samplers.length, target: { node: byName[jn], path: 'rotation' } }); samplers.push({ input, output: accessors.length - 1, interpolation: 'LINEAR' }); }
      if (poses.some((p) => p[jn].s)) { const v = poses.flatMap((p) => p[jn].s || j.scale || [1, 1, 1]); accessors.push({ bufferView: addView(f32(v)), componentType: 5126, count: times.length, type: 'VEC3' }); channels.push({ sampler: samplers.length, target: { node: byName[jn], path: 'scale' } }); samplers.push({ input, output: accessors.length - 1, interpolation: 'LINEAR' }); }
      if (poses.some((p) => p[jn].p)) { const v = poses.flatMap((p) => { const d = p[jn].p || [0, 0, 0]; return [0, 1, 2].map((c) => (j.at[c] + d[c]) * scale); }); accessors.push({ bufferView: addView(f32(v)), componentType: 5126, count: times.length, type: 'VEC3' }); channels.push({ sampler: samplers.length, target: { node: byName[jn], path: 'translation' } }); samplers.push({ input, output: accessors.length - 1, interpolation: 'LINEAR' }); }
    }
    return { name: clip.name, samplers, channels };
  });
  const png = palette.png();
  if (external) materials = materials.map((m) => { const p = { ...(m.pbrMetallicRoughness || {}) }; delete p.baseColorTexture; delete p.metallicRoughnessTexture; return { ...m, pbrMetallicRoughness: p }; });
  const json = {
    asset: { version: '2.0', generator: 'tools/' + script }, scene: 0,
    scenes: [{ name, nodes: joints.filter((j) => !j.parent).map((j) => byName[j.name]) }],
    nodes, meshes, materials, ...(animations.length ? { animations } : {}),
    ...(external ? {} : {
    textures: detail ? [{ sampler: 1, source: 1 }, { sampler: 0, source: 0 }, ...(detail.metalColor ? [{ sampler: 1, source: 2 }, { sampler: 1, source: 3 }] : [])] : [{ sampler: 0, source: 0 }],
    samplers: [{ magFilter: 9729, minFilter: 9729, wrapS: 33071, wrapT: 33071 }, { magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], // linear: soft, not PS1 pixels; the second repeats (the cloth)
    images: [{ name: name + '_texture', bufferView: addView(png), mimeType: 'image/png' }, ...(detail ? [{ name: name + '_cloth', bufferView: addView(detail.png), mimeType: 'image/png' }, ...(detail.metalColor ? [{ name: name + '_metal', bufferView: addView(detail.metalColor), mimeType: 'image/png' }, { name: name + '_metal_rough', bufferView: addView(detail.metalRough), mimeType: 'image/png' }] : [])] : [])],
    }),
    accessors, bufferViews: views, buffers: [{ byteLength: offset }],
  };
  let jb = Buffer.from(JSON.stringify(json)); jb = Buffer.concat([jb, Buffer.alloc((4 - (jb.length % 4)) % 4, 0x20)]);
  const bin = Buffer.concat(chunks);
  const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jb.length + 8 + bin.length, 8);
  const ch = (type, data) => { const h = Buffer.alloc(8); h.writeUInt32LE(data.length, 0); h.writeUInt32LE(type, 4); return Buffer.concat([h, data]); };
  const glb = Buffer.concat([header, ch(0x4e4f534a, jb), ch(0x004e4942, bin)]);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, name + '.glb'), glb);
  fs.writeFileSync(path.join(outDir, name + '_texture.png'), png);
  if (detail) { fs.writeFileSync(path.join(outDir, name + '_cloth.png'), detail.png); if (detail.metalColor) { fs.writeFileSync(path.join(outDir, name + '_metal.png'), detail.metalColor); fs.writeFileSync(path.join(outDir, name + '_metal_rough.png'), detail.metalRough); } }
  console.log(Object.entries(saveSoft.by).map(([k, v]) => `${k} ${v}`).join(', '));
  console.log(`${name}.glb: ${tris} triangles, ${(glb.length / 1024).toFixed(1)} kB -> ${outDir}`);
  return tris;
}

// ------------------------------------------------------------------ one piece from several shapes
// distances for sculpt(): a capsule a-b with radii ra, rb; a box with rounded edges; a soft union
export function sdCapsule(p, a, b, ra, rb = ra) { const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab))); return len(sub(p, add(a, mul(ab, t)))) - lerp(ra, rb, t); }
export function sdRoundBox(p, c, half, rad) { const q = [0, 1, 2].map((k) => Math.abs(p[k] - c[k]) - (half[k] - rad)); return len(q.map((v) => Math.max(v, 0))) + Math.min(Math.max(q[0], q[1], q[2]), 0) - rad; }
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - (h * h * k) / 4; };
// The surface f(p) = 0 (f < 0 inside) as ONE smooth mesh ("surface nets"): shapes joined with smin
// melt into each other like clay, with no seam where they meet (a hand and its fingers). lo, hi:
// the box to look in; cell: the size of a face.
export function sculpt(part, f, lo, hi, cell, col) {
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / cell) + 1), id = (i, j, k) => (k * n[1] + j) * n[0] + i;
  const pt = (i, j, k) => [lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell];
  const val = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) val[id(i, j, k)] = f(pt(i, j, k));
  const cellV = new Int32Array(val.length).fill(-1), base = part.count, nr = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => [i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)]);
    let s = [0, 0, 0], m = 0;
    for (const [a, b] of E) { const va = val[id(...c[a])], vb = val[id(...c[b])]; if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb), pa = pt(...c[a]), pb = pt(...c[b]); s = add(s, [0, 1, 2].map((q) => lerp(pa[q], pb[q], t))); m++; }
    if (!m) continue;
    const p = mul(s, 1 / m), h = cell * 0.3;
    const g = unit([f([p[0] + h, p[1], p[2]]) - f([p[0] - h, p[1], p[2]]), f([p[0], p[1] + h, p[2]]) - f([p[0], p[1] - h, p[2]]), f([p[0], p[1], p[2] + h]) - f([p[0], p[1], p[2] - h])]);
    cellV[id(i, j, k)] = base + nr.length; nr.push(g);
    part.pos.push(...p); part.nrm.push(...g); part.uv.push(...col);
  }
  const P3 = (v) => part.pos.slice(v * 3, v * 3 + 3);
  const tri = (a, b, c) => { const fn = cross(sub(P3(b), P3(a)), sub(P3(c), P3(a))); if (len(fn) < 1e-9) return; const g = add(add(nr[a - base], nr[b - base]), nr[c - base]); if (dot(fn, g) < 0) part.idx.push(a, c, b); else part.idx.push(a, b, c); };
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) for (let d = 0; d < 3; d++) {
    const p = [i, j, k], q = [i, j, k]; q[d]++;
    if (q[d] >= n[d]) continue;
    if ((val[id(...p)] < 0) === (val[id(...q)] < 0)) continue;
    const u = (d + 1) % 3, v = (d + 2) % 3;
    if (p[u] < 1 || p[v] < 1 || p[u] >= n[u] - 1 || p[v] >= n[v] - 1) continue;
    const cellAt = (du, dv) => { const c = [...p]; c[u] += du; c[v] += dv; return cellV[id(...c)]; };
    const [a, b, c, e] = [cellAt(0, 0), cellAt(-1, 0), cellAt(-1, -1), cellAt(0, -1)];
    if (a < 0 || b < 0 || c < 0 || e < 0) continue;
    tri(a, b, c); tri(a, c, e);
  }
  return part;
}
