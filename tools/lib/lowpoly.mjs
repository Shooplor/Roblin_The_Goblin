// Shared helpers for the model generators (tools/build-*-model*.mjs): seeded
// random numbers, a pixel painter for PS1-style textures, low-poly mesh
// builders, and a writer for .glb files. No dependencies beyond Node itself.
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

// Seeded random numbers: the same model and paint on every build.
export function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
// smooth value noise, 0..1
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

export const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

// ===================================================================== texture
// A square texture to paint on: pen(region, wrap) gives a brush for one
// region, png() the finished picture. rnd: the generator's seeded random
// numbers (so the paint is the same on every build).
export function createTexture(TS, rnd, TH = TS) { // TS wide, TH high
  const img = new Float32Array(TS * TH * 3);

  // A brush for one region, in the region's own pixel coordinates. wrap: the
  // region goes round a limb, so x wraps instead of stopping at the edge.
  function pen(r, wrap = false) {
    const at = (x, y) => {
      x = Math.floor(x); y = Math.floor(y);
      if (wrap) x = ((x % r.w) + r.w) % r.w;
      if (x < 0 || y < 0 || x >= r.w || y >= r.h) return -1;
      return ((r.y + y) * TS + r.x + x) * 3;
    };
    const P = {
      w: r.w, h: r.h,
      px(x, y, c, a = 1) { const i = at(x, y); if (i < 0) return; for (let k = 0; k < 3; k++) img[i + k] += (c[k] - img[i + k]) * a; },
      mul(x, y, k) { const i = at(x, y); if (i < 0) return; for (let j = 0; j < 3; j++) img[i + j] *= k; },
      rect(x, y, w, h, c, a = 1) { for (let yy = Math.floor(y); yy < y + h; yy++) for (let xx = Math.floor(x); xx < x + w; xx++) P.px(xx, yy, c, a); },
      fill(c) { for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) P.px(x, y, c); },
      line(x0, y0, x1, y1, c, a = 1) {
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
        for (let i = 0; i <= n; i++) P.px(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c, a);
      },
      // an irregular patch (stain, mottling)
      blotch(cx, cy, rad, c, a = 1) {
        const s = rnd() * 100;
        for (let y = Math.floor(cy - rad * 1.6); y <= cy + rad * 1.6; y++) for (let x = Math.floor(cx - rad * 1.6); x <= cx + rad * 1.6; x++) {
          const d = Math.hypot(x - cx, y - cy) / rad + (vnoise(x * 0.35 + s, y * 0.35) - 0.5) * 1.1;
          if (d < 1) P.px(x, y, c, a * Math.min(1, (1 - d) * 3));
        }
      },
      // a ragged hole in cloth: frayed pale rim, dark inside, `inside` shows through in the middle
      tear(cx, cy, rx, ry, rim, inside, hole = [21, 20, 18]) {
        const s = rnd() * 100;
        for (let y = Math.floor(cy - ry * 1.7); y <= cy + ry * 1.7; y++) for (let x = Math.floor(cx - rx * 1.7); x <= cx + rx * 1.7; x++) {
          const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (vnoise(x * 0.4 + s, y * 0.4) - 0.5) * 0.6;
          if (d < 0.5) P.px(x, y, inside(x, y));
          else if (d < 1) P.px(x, y, hole);
          else if (d < 1.3) P.px(x, y, rim, 0.55);
        }
      },
      // multiply brightness by fn(x, y): painted-in shading
      shade(fn) { for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) P.mul(x, y, fn(x, y)); },
      grain(k) { for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) P.mul(x, y, 1 + (rnd() - 0.5) * k); },
      // long wobbly strokes: creases in cloth, sinews in skin
      strokes(n, c, a, len, vertical = true) {
        for (let i = 0; i < n; i++) {
          let x = rnd() * r.w, y = rnd() * r.h;
          const l = len[0] + rnd() * (len[1] - len[0]);
          for (let k = 0; k < l; k++) {
            P.px(x, y, c, a);
            if (vertical) { y++; x += (rnd() - 0.5) * 0.9; } else { x++; y += (rnd() - 0.5) * 0.9; }
          }
        }
      },
    };
    return P;
  }

  // PS1 colour: 15 bits (5 per channel) with ordered dithering.
  function png() {
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const raw = Buffer.alloc((TS * 4 + 1) * TH);
    for (let y = 0; y < TH; y++) {
      raw[y * (TS * 4 + 1)] = 0;
      for (let x = 0; x < TS; x++) {
        const o = y * (TS * 4 + 1) + 1 + x * 4, d = (bayer[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 8;
        for (let k = 0; k < 3; k++) {
          const q = Math.max(0, Math.min(31, Math.round((img[(y * TS + x) * 3 + k] + d) / 255 * 31)));
          raw[o + k] = (q << 3) | (q >> 2);
        }
        raw[o + 3] = 255;
      }
    }
    const chunk = (type, data) => {
      const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
      const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
      const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body) >>> 0);
      return Buffer.concat([len, body, crc]);
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(TS, 0); head.writeUInt32BE(TH, 4); head[8] = 8; head[9] = 6;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  }

  return { size: TS, height: TH, img, pen, png };
}

// ==================================================================== geometry
// A vertex is { p: [x, y, z], uv: [px, py] } (uv in texture pixels). Triangles
// are turned to face away from a reference point inside the shape, so the
// builders below don't have to care about winding. sg: smoothing group
// (0 = flat-shaded facets, like hard plastic; > 0 = rounded, like a limb).
export class Mesh {
  constructor(name, material = 0) { this.name = name; this.material = material; this.tris = []; }
  tri(a, b, c, ref, sg = 0) {
    if (ref) {
      const n = cross(sub(b.p, a.p), sub(c.p, a.p));
      const m = [(a.p[0] + b.p[0] + c.p[0]) / 3 - ref[0], (a.p[1] + b.p[1] + c.p[1]) / 3 - ref[1], (a.p[2] + b.p[2] + c.p[2]) / 3 - ref[2]];
      if (dot(n, m) < 0) [b, c] = [c, b];
    }
    this.tris.push({ v: [a, b, c], sg });
  }
  quad(a, b, c, d, ref, sg = 0) { this.tri(a, b, c, ref, sg); this.tri(a, c, d, ref, sg); }
  // thin cloth: seen from both sides
  tri2(a, b, c) { this.tris.push({ v: [a, b, c], sg: 0 }, { v: [a, c, b], sg: 0 }); }
  quad2(a, b, c, d) { this.tri2(a, b, c); this.tri2(a, c, d); }
}
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const V = (x, y, z, uv) => ({ p: [x, y, z], uv });
export const flat = (r) => [r.x + r.w / 2, r.y + r.h / 2]; // one flat colour from the middle of a region

// A limb: rings of n corners stacked along Y, skin wrapped round it from a
// texture region (u = 0 at the back, the middle of the region faces front).
// ring: { y, rx, rz, cx, cz, v (0..1 down the region), jag: [dy per corner] }.
// capA / capB: { y, cx, cz, uv, ringUv } close the first / last ring to a point
// (a flat cap, a cone, a claw, or a dark "inside" set back into an open end).
// turn: the skin is turned that many corners round the limb (so a left and a
// right limb sharing one region don't show the same tear in the same place).
export function tube(mesh, rings, n, rect, { sg = 1, capA, capB, turn = 0 } = {}) {
  const rows = rings.map((r) => {
    const row = [];
    for (let i = 0; i <= n; i++) {
      const a = Math.PI + (i / n) * Math.PI * 2, j = i % n;
      row.push(V((r.cx || 0) + Math.sin(a) * r.rx, r.y + (r.jag ? r.jag[j] : 0), (r.cz || 0) + Math.cos(a) * r.rz, null));
    }
    return row;
  });
  // corner i of ring j, as the start (e = 0) or the end (e = 1) of side i
  const at = (j, i, e) => ({ p: rows[j][i + e].p, uv: [rect.x + ((((i + turn) % n) + e) / n) * rect.w, rect.y + rings[j].v * rect.h] });
  const mid = (j) => [rings[j].cx || 0, rings[j].y, rings[j].cz || 0];
  for (let j = 0; j < rings.length - 1; j++) {
    const a = mid(j), b = mid(j + 1), ref = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    for (let i = 0; i < n; i++) mesh.quad(at(j, i, 0), at(j, i, 1), at(j + 1, i, 1), at(j + 1, i, 0), ref, sg);
  }
  const cap = (c, j, next) => {
    const tip = V(c.cx ?? rings[j].cx ?? 0, c.y, c.cz ?? rings[j].cz ?? 0, c.uv);
    // a point that is surely behind the cap's faces: for a cone sticking out
    // (a claw, however far it leans) the middle of its base; for a flat cap or
    // one set back into the limb, the middle of the next ring along
    const m = mid(j), nx = mid(next), out = dot(sub(tip.p, m), sub(m, nx)) > 1e-7;
    for (let i = 0; i < n; i++) {
      const a = at(j, i, 0), b = at(j, i, 1);
      if (c.ringUv) a.uv = b.uv = c.ringUv;
      mesh.tri(a, b, tip, out ? m : nx, c.sg ?? 0);
    }
  };
  if (capA) cap(capA, 0, 1);
  if (capB) cap(capB, rings.length - 1, rings.length - 2);
  return rows;
}

// A box-like shape from 8 corners c[ix + 2*iy + 4*iz] (0 = min, 1 = max on each
// axis). faces: { nx, px, ny, py, nz, pz }, each a function p => [u, v] in
// texture pixels (a missing face is left open).
export function hexa(mesh, c, faces, sg = 0) {
  const ref = [0, 1, 2].map((k) => c.reduce((s, p) => s + p[k], 0) / 8);
  const F = { nx: [0, 2, 6, 4], px: [1, 3, 7, 5], ny: [0, 1, 5, 4], py: [2, 3, 7, 6], nz: [0, 1, 3, 2], pz: [4, 5, 7, 6] };
  for (const [name, ids] of Object.entries(F)) {
    const uv = faces[name];
    if (!uv) continue;
    const v = ids.map((i) => V(c[i][0], c[i][1], c[i][2], uv(c[i])));
    mesh.quad(v[0], v[1], v[2], v[3], ref, sg);
  }
}
export const corners = (x0, x1, y0, y1, z0, z1) => [[x0, y0, z0], [x1, y0, z0], [x0, y1, z0], [x1, y1, z0], [x0, y0, z1], [x1, y0, z1], [x0, y1, z1], [x1, y1, z1]];
// flat projection of a region onto two axes: a0..a1 along `ax` spans the region left to right, b0..b1 along `bx` top to bottom
export const proj = (r, ax, a0, a1, bx, b0, b1) => (p) => [r.x + ((p[ax] - a0) / (a1 - a0)) * r.w, r.y + ((p[bx] - b0) / (b1 - b0)) * r.h];
export const solid = (r) => () => flat(r);

// Turn a Mesh into flat arrays: normals (rounded within a smoothing group,
// faceted otherwise), shared corners merged.
export function finalize(mesh, TS, TH = TS) {
  const key = (p) => p.map((x) => Math.round(x * 1e5)).join(',');
  const acc = new Map();
  const faces = [];
  for (const t of mesh.tris) {
    const [a, b, c] = t.v;
    const n = cross(sub(b.p, a.p), sub(c.p, a.p));
    const len = Math.hypot(...n);
    if (len < 1e-10) continue; // a collapsed triangle
    faces.push({ t, n });
    if (t.sg) for (const v of t.v) { const k = t.sg + '|' + key(v.p); const s = acc.get(k) || [0, 0, 0]; s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; acc.set(k, s); }
  }
  const pos = [], nrm = [], uv = [], idx = [], seen = new Map();
  for (const { t, n } of faces) {
    for (const v of t.v) {
      let m = t.sg ? acc.get(t.sg + '|' + key(v.p)) : n;
      const l = Math.hypot(...m) || 1;
      m = [m[0] / l, m[1] / l, m[2] / l];
      const k = key(v.p) + '|' + key(v.uv) + '|' + m.map((x) => Math.round(x * 1e3)).join(',');
      let i = seen.get(k);
      if (i === undefined) { i = pos.length / 3; seen.set(k, i); pos.push(...v.p); nrm.push(...m); uv.push(v.uv[0] / TS, v.uv[1] / TH); }
      idx.push(i);
    }
  }
  return { name: mesh.name, material: mesh.material, pos, nrm, uv, idx };
}

// ========================================================================= GLB
// Writes a binary glTF. meshes: { name: finalize()d mesh }. build(node) makes
// the node tree and returns the root's index; node(name, translation,
// children = [], mesh = name, extra) adds one (mesh: the mesh's name, null for
// none; extra: more glTF node fields, e.g. { rotation: [x, y, z, w] }).
// materials / textures / samplers: glTF JSON as it is; images: [{ name, png }]
// (embedded). The textures are sampled "nearest": crisp PS1 pixels.
export function writeGlb({ generator, scene, meshes, build, materials, images, textures, samplers, extensionsUsed, animations }) {
  const chunks = [];
  let offset = 0;
  const views = [], accessors = [];
  const addView = (buf, target) => {
    const pad = (4 - (buf.length % 4)) % 4;
    views.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, ...(target ? { target } : {}) });
    chunks.push(buf, Buffer.alloc(pad));
    offset += buf.length + pad;
    return views.length - 1;
  };
  const f32 = (a) => Buffer.from(new Float32Array(a).buffer);
  const addAcc = (arr, type, n, extra = {}) => { accessors.push({ bufferView: addView(f32(arr), 34962), componentType: 5126, count: arr.length / n, type, ...extra }); return accessors.length - 1; };

  const names = Object.keys(meshes);
  const gltfMeshes = names.map((name) => {
    const m = meshes[name];
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < m.pos.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], m.pos[i + k]); max[k] = Math.max(max[k], m.pos[i + k]); }
    const POSITION = addAcc(m.pos, 'VEC3', 3, { min, max }), NORMAL = addAcc(m.nrm, 'VEC3', 3), TEXCOORD_0 = addAcc(m.uv, 'VEC2', 2);
    accessors.push({ bufferView: addView(Buffer.from(new Uint16Array(m.idx).buffer), 34963), componentType: 5123, count: m.idx.length, type: 'SCALAR' });
    return { name, primitives: [{ attributes: { POSITION, NORMAL, TEXCOORD_0 }, indices: accessors.length - 1, material: m.material, mode: 4 }] };
  });
  const gltfImages = images.map((im) => im.uri ? {name:im.name,uri:im.uri} : ({ name: im.name, bufferView: addView(im.png), mimeType: 'image/png' }));

  const nodes = [];
  const node = (name, translation, children = [], mesh = name, extra) => { nodes.push({ name, translation, ...(mesh ? { mesh: names.indexOf(mesh) } : {}), ...(children.length ? { children } : {}), ...(extra || {}) }); return nodes.length - 1; };
  const rootNode = build(node);

  // Animation samples use plain buffer views (not vertex ARRAY_BUFFER views).
  const animationAcc = (values, type, size, extra = {}) => {
    accessors.push({ bufferView: addView(f32(values)), componentType: 5126, count: values.length / size, type, ...extra });
    return accessors.length - 1;
  };
  const clips = (animations?.(nodes) || []).map((clip) => {
    const samplers = [], channels = [];
    for (const track of clip.tracks) {
      const target = nodes.findIndex((n) => n.name === track.node);
      if (target < 0) throw new Error(`Missing animation joint: ${track.node}`);
      const input = animationAcc(track.times, 'SCALAR', 1, { min: [track.times[0]], max: [track.times.at(-1)] });
      const size = track.path === 'rotation' ? 4 : 3;
      const output = animationAcc(track.values, size === 4 ? 'VEC4' : 'VEC3', size);
      channels.push({ sampler: samplers.length, target: { node: target, path: track.path } });
      samplers.push({ input, output, interpolation: 'LINEAR' });
    }
    return { name: clip.name, samplers, channels };
  });

  const json = {
    asset: { version: '2.0', generator },
    ...(extensionsUsed ? { extensionsUsed } : {}),
    scene: 0,
    scenes: [{ name: scene, nodes: [rootNode] }],
    nodes,
    ...(clips.length ? { animations: clips } : {}),
    meshes: gltfMeshes,
    materials,
    textures,
    samplers: samplers || [{ magFilter: 9728, minFilter: 9728, wrapS: 33071, wrapT: 33071 }], // nearest: crisp PS1 pixels
    images: gltfImages,
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: offset }],
  };
  let jsonBuf = Buffer.from(JSON.stringify(json));
  jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc((4 - (jsonBuf.length % 4)) % 4, 0x20)]);
  const bin = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + bin.length, 8);
  const ch = (type, data) => { const h = Buffer.alloc(8); h.writeUInt32LE(data.length, 0); h.writeUInt32LE(type, 4); return Buffer.concat([h, data]); };
  return Buffer.concat([header, ch(0x4e4f534a, jsonBuf), ch(0x004e4942, bin)]);
}

// ============================================================ free-form shapes
// (points here are plain [x, y, z]; the builders above take { p, uv } corners)
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const centroid = (pts) => mul(pts.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / pts.length);

// Picks a flat projection by the way a face points: maps = { px, nx, py, ny,
// pz, nz }, each p => [u, v] (texture pixels) for faces looking along +x, -x ...
export const boxUv = (maps) => (p, n) => {
  const a = [Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])];
  const k = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2;
  return maps[(n[k] >= 0 ? 'p' : 'n') + 'xyz'[k]](p);
};

// One flat polygon (3 or 4 points), turned to face away from `ref`; its
// texture coordinates come from uvOf(point, normal).
export function face(mesh, pts, ref, uvOf, sg = 0) {
  let n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
  if (dot(n, sub(centroid(pts), ref)) < 0) { pts = [...pts].reverse(); n = mul(n, -1); }
  const v = pts.map((p) => V(p[0], p[1], p[2], uvOf(p, n)));
  if (v.length === 3) mesh.tri(v[0], v[1], v[2], null, sg); else mesh.quad(v[0], v[1], v[2], v[3], null, sg);
}

// A box-like shape from 8 corners (see `corners`), every face textured by
// uvOf; skip: names of faces to leave open ("nx", "py" ...).
export function block(mesh, c, uvOf, skip = []) {
  const ref = centroid(c);
  const F = { nx: [0, 2, 6, 4], px: [1, 3, 7, 5], ny: [0, 1, 5, 4], py: [2, 3, 7, 6], nz: [0, 1, 3, 2], pz: [4, 5, 7, 6] };
  for (const [name, ids] of Object.entries(F)) if (!skip.includes(name)) face(mesh, ids.map((i) => c[i]), ref, uvOf);
}

// Cut a flat outline ([y, z] points) into triangles (ear clipping).
function triangulate(pts) {
  const area = pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const idx = pts.map((_, i) => i);
  if (area < 0) idx.reverse();
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const out = [];
  let guard = 0;
  while (idx.length > 3 && guard++ < 1000) {
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
      const a = pts[ia], b = pts[ib], c = pts[ic];
      if (turn(a, b, c) <= 1e-12) continue; // a dent, not an ear
      const inside = idx.some((k) => k !== ia && k !== ib && k !== ic && turn(a, b, pts[k]) > 0 && turn(b, c, pts[k]) > 0 && turn(c, a, pts[k]) > 0);
      if (inside) continue;
      out.push([ia, ib, ic]);
      idx.splice(i, 1);
      break;
    }
  }
  if (idx.length === 3) out.push(idx);
  return out;
}

// A flat outline ([y, z] points, a side view) pushed sideways from x0 to x1:
// two flat sides and a wall all round, textured by uvOf.
export function extrude(mesh, outline, x0, x1, uvOf) {
  const n = outline.length, xm = (x0 + x1) / 2;
  const area = outline.reduce((s, p, i) => { const q = outline[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  for (let i = 0; i < n; i++) {
    const a = outline[i], b = outline[(i + 1) % n];
    let ny = b[1] - a[1], nz = -(b[0] - a[0]);
    if (area < 0) { ny = -ny; nz = -nz; }
    const l = Math.hypot(ny, nz) || 1, my = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    face(mesh, [[x0, a[0], a[1]], [x1, a[0], a[1]], [x1, b[0], b[1]], [x0, b[0], b[1]]], [xm, my - (ny / l) * 1e-3, mz - (nz / l) * 1e-3], uvOf);
  }
  for (const t of triangulate(outline)) for (const x of [x0, x1]) {
    const pts = t.map((i) => [x, outline[i][0], outline[i][1]]), c = centroid(pts);
    face(mesh, pts, [xm, c[1], c[2]], uvOf);
  }
}

// n points round `c`, in the plane across `dir`: rx sideways, ry along `up`
// (as far as `up` is across `dir`). phase turns the ring.
export function ringLoop(c, dir, up, rx, ry, n, phase = 0) {
  const d = unit(dir), side = unit(cross(d, up)), u = cross(side, d);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = phase + (i / n) * Math.PI * 2;
    out.push(add(c, add(mul(side, Math.cos(a) * rx), mul(u, Math.sin(a) * ry))));
  }
  return out;
}

// Skin over a stack of loops (each the same number of points): the general
// form of `tube`. vs: v (0..1 down the region) of each loop; the skin wraps
// round from the region's left edge to its right, turned by `turn` corners -
// or, with uvOf, each face is projected flat (see boxUv). capA / capB close
// the first / last loop to a point: { p (default: the loop's middle), uv, ringUv, sg }.
export function loft(mesh, loops, vs, rect, { sg = 1, capA, capB, turn = 0, uvOf } = {}) {
  const n = loops[0].length, cen = loops.map(centroid);
  const uAt = (i, e) => rect.x + ((((i + turn) % n) + e) / n) * rect.w, vAt = (j) => rect.y + vs[j] * rect.h;
  // every face is wound the same way round; which way is "out" is put to the
  // vote, so a dent in a loop cannot turn single faces inside out
  const emit = (faces) => {
    let out = 0;
    for (const f of faces) { const p = f.map((q) => q.p), nrm = cross(sub(p[1], p[0]), sub(p[p.length - 1], p[0])); out += Math.sign(dot(nrm, sub(centroid(p), f.ref))); }
    for (let f of faces) {
      const s = f.sg;
      if (out < 0) f = [...f].reverse();
      if (uvOf) { const p = f.map((q) => q.p), nrm = unit(cross(sub(p[1], p[0]), sub(p[2], p[0]))); f = f.map((q) => ({ p: q.p, uv: uvOf(q.p, nrm) })); }
      if (f.length === 3) mesh.tri(f[0], f[1], f[2], null, s); else mesh.quad(f[0], f[1], f[2], f[3], null, s);
    }
  };
  const faces = [];
  for (let j = 0; j < loops.length - 1; j++) {
    const ref = mul(add(cen[j], cen[j + 1]), 0.5);
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const f = [{ p: loops[j][i], uv: [uAt(i, 0), vAt(j)] }, { p: loops[j][k], uv: [uAt(i, 1), vAt(j)] }, { p: loops[j + 1][k], uv: [uAt(i, 1), vAt(j + 1)] }, { p: loops[j + 1][i], uv: [uAt(i, 0), vAt(j + 1)] }];
      f.ref = ref; f.sg = sg;
      faces.push(f);
    }
  }
  emit(faces);
  const cap = (c, j, next) => {
    const tip = c.p || cen[j], out = dot(sub(tip, cen[j]), sub(cen[j], cen[next])) > 1e-9;
    const fan = [];
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const f = [{ p: loops[j][i], uv: c.ringUv || [uAt(i, 0), vAt(j)] }, { p: loops[j][k], uv: c.ringUv || [uAt(i, 1), vAt(j)] }, { p: tip, uv: c.uv }];
      f.ref = out ? cen[j] : cen[next]; f.sg = c.sg ?? 0;
      fan.push(f);
    }
    emit(fan);
  };
  if (capA) cap(capA, 0, 1);
  if (capB) cap(capB, loops.length - 1, loops.length - 2);
}

// The model standard's triangle budgets (CLAUDE.md, "3D models"): [fewest, most] for each kind of
// model. Faces that only cut a flat surface into small pieces for the PS1 filter don't count.
// (the rts* ones: PROPOSED for the RTS, seen from high above - the concept sheets' own estimates,
// 2026-11-22: infantry 150-300, tank 300-500, turrets 150-250, creature 180-280, HQ 500-800; the
// ranges here leave room for chamfers on the outline; raised 2026-11-22 for the rigged v3 set, whose
// jointed parts each need their own closed shape: infantry to 1100, the tank to 1100, turrets to 700,
// the creature to 700, the HQ (with its gates) to 1800 - still PROPOSED, for the designer to settle)
export const BUDGETS = { smallProp: [100, 400], heroProp: [800, 1500], character: [1500, 2600], creature: [180, 1600], trap: [150, 1400], room: [500, 16000], boss: [600, 3200] }; // (предлози, не договорени: од претходните игри - Enabled 072, Gaia's Stand. Средете ги со дизајнерот)
// Every build script calls this with what it made: a warning if the model is outside its budget.
export function checkBudget(name, tris, kind) {
  const [lo, hi] = BUDGETS[kind];
  if (tris < lo || tris > hi) console.warn(`WARNING ${name}: ${tris} triangles is ${tris < lo ? 'under' : 'over'} the budget for "${kind}" (${lo}-${hi})`);
  return tris >= lo && tris <= hi;
}

// A bent limb: rings strung along a path of { p, rx, ry, v } points (rx
// sideways, ry along `up`), each ring turned to split the bend; thicker
// sideways at a bend, like a knuckle.
export function sweep(mesh, path, n, rect, { up = [0, 1, 0], phase = 0, ...opts } = {}) {
  const loops = path.map((q, j) => {
    const a = unit(sub(q.p, path[Math.max(0, j - 1)].p)), b = unit(sub(path[Math.min(path.length - 1, j + 1)].p, q.p));
    const bend = j > 0 && j < path.length - 1 ? Math.min(1.3, 1 / Math.max(0.5, Math.sqrt((1 + dot(a, b)) / 2))) : 1;
    const dir = j === 0 ? b : j === path.length - 1 ? a : add(a, b);
    return ringLoop(q.p, dir, q.up || up, q.rx * bend, q.ry ?? q.rx, n, phase);
  });
  loft(mesh, loops, path.map((q) => q.v), rect, opts);
  return loops;
}

// --------------------------------------------------------------- boxes and prisms
// (first written for the rover, shared by every build script since 2026-11-22)
// A box's texturing: each face shows the whole of region r (faces: an override region per face name)
export const fitBox = (r, x0, x1, y0, y1, z0, z1, faces = {}) => {
  const R = (n) => faces[n] || r;
  return boxUv({ px: proj(R('px'), 2, z1, z0, 1, y1, y0), nx: proj(R('nx'), 2, z0, z1, 1, y1, y0), py: proj(R('py'), 0, x0, x1, 2, z0, z1), ny: proj(R('ny'), 0, x0, x1, 2, z1, z0), pz: proj(R('pz'), 0, x1, x0, 1, y1, y0), nz: proj(R('nz'), 0, x0, x1, 1, y1, y0) });
};
// A box whose top is pulled in by tx (sides) and tz (front and back): chamfered, not a plain brick.
// skip: faces to leave open (a bottom sunk into the ground: 'ny').
export function taperBox(mesh, r, x0, x1, y0, y1, z0, z1, tx = 0, tz = 0, faces = {}, skip = []) {
  const c = corners(x0, x1, y0, y1, z0, z1).map((p) => (p[1] === y1 ? [p[0] + (p[0] === x0 ? tx : -tx), p[1], p[2] + (p[2] === z0 ? tz : -tz)] : p));
  block(mesh, c, fitBox(r, x0, x1, y0, y1, z0, z1, faces), skip);
}
// An upright n-sided prism or frustum (radius r0 at y0, r1 at y1) round (cx, cz), flat-shaded: a
// hexagonal apron, a vent tower, a gun's turret ring. phase turns it (rad). rect: the region its sides
// wrap round; top / bottom: { uv } to close that end flat (a point of colour), or null to leave it open.
export function prism(mesh, n, y0, y1, r0, r1, rect, { cx = 0, cz = 0, phase = 0, top = null, bottom = null, rz0, rz1 } = {}) {
  const loops = [ringLoop([cx, y0, cz], [0, 1, 0], [0, 0, 1], r0, rz0 ?? r0, n, phase), ringLoop([cx, y1, cz], [0, 1, 0], [0, 0, 1], r1, rz1 ?? r1, n, phase)];
  loft(mesh, loops, [1, 0], rect, { sg: 0, ...(bottom ? { capA: { uv: bottom.uv, ringUv: bottom.uv } } : {}), ...(top ? { capB: { uv: top.uv, ringUv: top.uv } } : {}) });
}
// Rotate (about Y by `yaw`, then) move the corners of every triangle added to `mesh` since `from`
// (mesh.tris.length before them): build a part in its own frame, then put it in place.
export function place(mesh, from, { yaw = 0, pitch = 0, roll = 0, at = [0, 0, 0] } = {}) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const seen = new Set();
  for (let i = from; i < mesh.tris.length; i++) for (const v of mesh.tris[i].v) {
    if (seen.has(v)) continue;
    seen.add(v);
    let [x, y, z] = v.p;
    [x, y] = [x * cr - y * sr, x * sr + y * cr];      // roll about Z
    [y, z] = [y * cp - z * sp, y * sp + z * cp];      // pitch about X
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];     // yaw about Y
    v.p = [x + at[0], y + at[1], z + at[2]];
  }
}
// Triangles in a finalize()d mesh
export const triCount = (m) => m.idx.length / 3;

// A four-cornered patch (p00 -> p10 along u, p00 -> p01 along v) cut into nu x nv small quads, the
// whole of region `rect` spread over it (u left to right, v top to bottom: p00 is the region's top
// left). Turned to face away from `ref`. For big flat surfaces: the PS1 filter's affine textures
// bend badly on big triangles (CONFIG.render.maxEdge).
export function quadGrid(mesh, p00, p10, p11, p01, nu, nv, rect, ref) {
  const at = (u, v) => add(add(mul(p00, (1 - u) * (1 - v)), mul(p10, u * (1 - v))), add(mul(p11, u * v), mul(p01, (1 - u) * v)));
  const uv = (u, v) => [rect.x + u * rect.w, rect.y + v * rect.h];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const u0 = i / nu, u1 = (i + 1) / nu, v0 = j / nv, v1 = (j + 1) / nv;
    const q = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => { const p = at(u, v); return V(p[0], p[1], p[2], uv(u, v)); });
    mesh.quad(q[0], q[1], q[2], q[3], ref, 0);
  }
}
// A triangle cut into k x k small ones; uvOf(p) gives each corner's texture pixel. Turned to face
// away from `ref`.
export function triGrid(mesh, a, b, c, k, uvOf, ref) {
  const at = (i, j) => add(a, add(mul(sub(b, a), i / k), mul(sub(c, a), j / k)));
  const v = (p) => V(p[0], p[1], p[2], uvOf(p));
  for (let j = 0; j < k; j++) for (let i = 0; i < k - j; i++) {
    mesh.tri(v(at(i, j)), v(at(i + 1, j)), v(at(i, j + 1)), ref, 0);
    if (i + j + 1 < k) mesh.tri(v(at(i + 1, j)), v(at(i + 1, j + 1)), v(at(i, j + 1)), ref, 0);
  }
}
// Write a model: its meshes (Mesh objects), the texture (createTexture's), the node tree
// (build(node), as writeGlb's), to assets/models/<name>.glb + <name>_texture.png; checks the
// triangle budget for `kind` (BUDGETS) and says what was written. Returns the triangle count.
// counts: { meshName: how many nodes use it } where one mesh is used several times (wheels).
export function saveModel({ name, script, meshes, tex, build, kind, outDir, counts = {}, animations, externalTexture = false }) {
  const fin = {};
  for (const m of meshes) fin[m.name] = finalize(m, tex.size, tex.height);
  const png = tex.png();
  const glb = writeGlb({
    generator: 'tools/' + script,
    scene: name,
    meshes: fin,
    build,
    animations,
    materials: [{ name, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.9 } }],
    textures: [{ sampler: 0, source: 0 }],
    images: [{ name: name + '_texture', ...(externalTexture ? {uri:name+'_texture.png'} : {png}) }],
  });
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, name + '.glb'), glb);
  fs.writeFileSync(path.join(outDir, name + '_texture.png'), png);
  const tris = Object.values(fin).reduce((s, m) => s + triCount(m) * (counts[m.name] ?? 1), 0);
  if (kind) checkBudget(name, tris, kind);
  console.log(`${name}.glb: ${tris} triangles (${Object.values(fin).map((m) => `${m.name} ${triCount(m)}`).join(', ')}), ${(glb.length / 1024).toFixed(1)} kB`);
  return tris;
}

// The corners of a regular n-gon of radius r at height y round (cx, cz), the first at angle `phase`
// (rad, from +x towards +z)
export const ngon = (n, r, y, { cx = 0, cz = 0, phase = 0, rz } = {}) => Array.from({ length: n }, (_, i) => { const a = phase + (i / n) * Math.PI * 2; return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * (rz ?? r)]; });

// The quaternion [x, y, z, w] of a rotation given as three.js does (Euler XYZ, radians).
export function quat(x, y, z) {
  const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2), s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3];
}
