// Roblin's ship from outside (the designer's concept, 2026-12-03:
// art-reference/environment-concepts/roblin-ship-exterior-v1.png, "Home among the scrap / ship exterior"): a fat,
// blunt hull of thick plates, a wide cockpit window in its nose, two engines and the boarding door with its
// ramp at the back, four legs, pipes, a pod and strapped cargo on its sides. It is seen only on the splash:
// the camera will fly in through the cockpit's window, so the window is real glass with the cockpit behind it.
// PHASE 3: PAINTED DETAIL AND WEAR (the colours were approved 2026-12-03: "Yes, textures next"): hazard stripes
// painted in code and laid on, wear over every colour (rust through the paint, soot by the engines, grime under
// the belly, streaks down the sides), a scratched grain on the metal and a weave on the cloth - the hub room's way.
// PHASE 2: FLAT COLOURS read from the concept (the shapes were approved 2026-12-03: "Colors first, then textures"),
// in two materials, matte and a low metal. Painted detail (hazard stripes, rust, wear), lights and the space round
// it come after.
// Usage: node tools/build-ship.mjs           a study -> tests/screens/ship/model/ (with a grey figure of
//                                            Roblin's height beside the ramp, for scale)
//        node tools/build-ship.mjs --game    -> assets/models/
// Then: NUM=203 SHOTS=20_concept,21_rear,22_sides,23_sides,24_above,25_close,26_close,27_window node tools/render-study.mjs ship 1 --gif
// Measures are the game's metres: x to the ship's left (the viewer's right, seen from the front), y up,
// z to the nose. Every thing is its own named part; the ramp and the legs hang on their own hinges.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Palette, Part, blob, lathe, tubeAlong, ring, capsule, saveSoft, add, sub, mul, dot, cross, unit, len, lerp, mv, mm, basis, rotX, rotY, rotZ } from './lib/soft.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME = process.argv.includes('--game');
const outDir = GAME ? path.join(root, 'assets', 'models') : path.join(root, 'tests', 'screens', 'ship', 'model');

// ------------------------------------------------------------------ the colours
const pal = new Palette(1024); // (its lower half holds the painted pictures)
// the concept's colours: blue-grey paint and rust on the hull's plates, brown steel ribs with pale sheets riveted on,
// yellow for what is striped or handled, olive for his kit, amber for every lamp, teal screens (all the programmer's
// reading of the picture; the same family as the hub's room)
const COLOURS = {
  base: [78, 82, 98], blue: [94, 106, 128], blueDark: [74, 84, 106], rust: [136, 88, 60], rustDark: [100, 64, 50], frame: [140, 110, 88], pale: [184, 168, 146],
  darkMetal: [58, 54, 56], steel: [124, 116, 110], steelDark: [92, 86, 84], gun: [82, 84, 92], red: [146, 62, 48], copper: [156, 88, 56], yellow: [216, 160, 44],
  olive: [116, 122, 64], tan: [152, 114, 80], engine: [112, 78, 62], leather: [128, 64, 46], canvas: [204, 190, 160], cabin: [40, 40, 52], amber: [248, 172, 58], teal: [64, 204, 192], figure: [226, 221, 210],
};
for (const [k, rgb] of Object.entries(COLOURS)) pal.colour(k, rgb);
const C = Object.fromEntries(Object.keys(pal.cells).map((k) => [k, pal.uv(k)]));
// the shapes ask for a ROLE (the bare hull, a plate, a rib, what is dark, what is pale ...): which colour each is
Object.assign(C, { hull: C.base, plate: C.blue, plate2: C.rust, rib: C.frame, dark: C.darkMetal, light: C.pale, prop: C.steel, pipe: C.gun, cloth: C.canvas, inside: C.cabin });
const GLASS = 1; // (the material of the window's pane)
// which colours are metal (the rest is matte: cloth, leather, the cabin's walls, what glows)
const METALS = new Set(['base', 'blue', 'blueDark', 'rust', 'rustDark', 'frame', 'pale', 'darkMetal', 'steel', 'steelDark', 'gun', 'red', 'copper', 'yellow', 'olive', 'tan', 'engine']);
const METAL = new Set(['base', 'blue', 'blueDark', 'rust', 'rustDark', 'frame', 'pale', 'darkMetal', 'steel', 'steelDark', 'gun', 'red', 'copper', 'yellow', 'olive', 'tan', 'engine'].map((k) => C[k].join()));
function split(p) { // one part into its matte faces and its metal faces
  const out = [new Part(0), new Part(1)], seen = [new Map(), new Map()];
  for (let t = 0; t < p.idx.length; t += 3) {
    const m = METAL.has(p.uv[p.idx[t] * 2] + ',' + p.uv[p.idx[t] * 2 + 1]) ? 1 : 0, q = out[m];
    for (let k = 0; k < 3; k++) { const i = p.idx[t + k]; let n = seen[m].get(i); if (n === undefined) { n = q.pos.length / 3; seen[m].set(i, n); q.pos.push(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]); q.nrm.push(p.nrm[i * 3], p.nrm[i * 3 + 1], p.nrm[i * 3 + 2]); q.uv.push(p.uv[i * 2], p.uv[i * 2 + 1]); } q.idx.push(n); }
  }
  return out;
}

// ------------------------------------------------------------------ noise
const hash = (x, y, z = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
const sm = (t) => t * t * (3 - 2 * t), step = (a, b, x) => sm(Math.max(0, Math.min(1, (x - a) / (b - a))));
function vn3(x, y, z) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = sm(x - ix), fy = sm(y - iy), fz = sm(z - iz); let v = 0; for (let k = 0; k < 8; k++) { const a = k & 1, b = (k >> 1) & 1, c = k >> 2; v += hash(ix + a, iy + b, iz + c) * (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (c ? fz : 1 - fz); } return v; }
const fbm = (p, fq) => 0.58 * vn3(p[0] * fq, p[1] * fq, p[2] * fq) + 0.28 * vn3(p[0] * fq * 2.1 + 5, p[1] * fq * 2.1, p[2] * fq * 2.1) + 0.14 * vn3(p[0] * fq * 4.3, p[1] * fq * 4.3 + 9, p[2] * fq * 4.3);
const vnP = (x, y, per) => { const ix = Math.floor(x), iy = Math.floor(y), fx = sm(x - ix), fy = sm(y - iy), h = (a, b) => hash(((ix + a) % per + per) % per, ((iy + b) % per + per) % per, per); return h(0, 0) * (1 - fx) * (1 - fy) + h(1, 0) * fx * (1 - fy) + h(0, 1) * (1 - fx) * fy + h(1, 1) * fx * fy; }; // (repeats every `per`)
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ------------------------------------------------------------------ the painted pictures (in the palette's lower half)
// hazard stripes, chipped: 2 m x 2 m of them, and a long band of the same stripes, 8 m x 1 m (the chin's)
const stripes = (x, y, u, v) => { const band = Math.floor((x + y) * 4) % 2, c = band ? COLOURS.yellow : [50, 44, 42], n = vnP(u * 22, v * 22, 22), n2 = vnP(u * 60, v * 60, 60), n3 = vnP(u * 7 + 3, v * 7, 7); return mix3(mix3(mix3(c, [124, 80, 54], step(0.6, 0.8, n3) * 0.75), [112, 78, 56], step(0.66, 0.84, n) * 0.8), [40, 34, 32], step(0.7, 0.9, n2) * 0.5); };
pal.decal('hazard', 0, 512, 256, 256, (u, v) => stripes(u * 2, v * 2, u, v));
pal.decal('hazardLong', 0, 800, 1024, 128, (u, v) => stripes(u * 8, v, u * 4, v * 0.5));
const PICS = { hazard: [2, 2], hazardLong: [8, 1] }; // how many metres each picture is

// ------------------------------------------------------------------ the grain (two repeating pictures) and the wear
function tile(paint) { const cv = new Palette(256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) cv.put(x, y, paint(x, y)); return cv; }
// metal: speckles, scratches, dull blotches; its roughness (green) and how metallic it is (blue)
const marks = (() => { const m = new Float32Array(256 * 256), put = (x, y, v) => { m[((y & 255) << 8) | (x & 255)] += v; }; let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let k = 0; k < 1100; k++) { const x = Math.floor(rnd() * 256), y = Math.floor(rnd() * 256), v = -30 - rnd() * 60; put(x, y, v); if (rnd() > 0.5) put(x + 1, y, v * 0.7); if (rnd() > 0.6) put(x, y + 1, v * 0.7); }
  for (let k = 0; k < 46; k++) { let x = rnd() * 256, y = rnd() * 256; const a = rnd() * Math.PI * 2, L = 14 + rnd() * 60, v = rnd() > 0.35 ? 20 : -26; for (let q = 0; q < L; q++) { put(Math.round(x), Math.round(y), v); x += Math.cos(a); y += Math.sin(a); } }
  for (let k = 0; k < 16; k++) { const x = rnd() * 256, y = rnd() * 256, r = 4 + rnd() * 9; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const d = Math.hypot(dx, dy) / r; if (d < 1) put(Math.round(x + dx), Math.round(y + dy), -18 * (1 - d * d)); } }
  return (x, y) => m[(y << 8) | x]; })();
const metalTile = tile((x, y) => { const v = 226 + (vnP(x / 32, y / 32, 8) - 0.5) * 34 + (vnP(x / 6, y / 6, 43) - 0.5) * 12 + marks(x, y); return [v, v * 0.985, v * 0.96]; });
const roughTile = tile((x, y) => [0, 128 + (vnP(x / 32, y / 32 + 3, 8) - 0.5) * 80 - marks(x, y) * 0.6, 96]);
// cloth, paper, wood, leather: a weave and a few specks
const clothTile = tile((x, y) => { const v = 236 + (((x & 3) < 2) !== ((y & 3) < 2) ? 7 : -7) + (vnP(x / 20, y / 20, 13) - 0.5) * 26 + Math.min(0, marks(x, y)) * 0.35; return [v, v, v * 0.98]; });
// wear, colour by colour (corner by corner): rust through the paint, darker rust and bright specks on rust, soot
// by the engines, grime under the belly, streaks down the sides
const NAME = Object.fromEntries(Object.entries(COLOURS).map(([k, c]) => [c.join(), k]));
const PAINTED = new Set(['blue', 'blueDark', 'yellow', 'olive', 'red', 'pale', 'tan', 'steel', 'steelDark', 'gun', 'frame', 'copper', 'base']), RUSTY = new Set(['rust', 'rustDark', 'engine']), SOFT = new Set(['canvas', 'leather']), GLOW = new Set(['amber', 'teal', 'cabin', 'figure']);
function wear(jn, p, n, rgb) {
  const k = NAME[rgb.join()]; if (!k || GLOW.has(k)) return rgb;
  const a = fbm(p, 0.7), b = fbm([p[0] + 31, p[1] + 7, p[2] - 13], 2.4), st = fbm([p[0] * 3.2 + 9, p[1] * 0.35, p[2] * 3.2 - 4], 1); let c = rgb;
  const inside = jn === 'cockpit';
  if (PAINTED.has(k)) { const heavy = k === 'blue' || k === 'blueDark' || k === 'base' ? 0.9 : k === 'frame' || k === 'pale' ? 0.4 : 0.6; c = mix3(c, [122, 74, 48], Math.min(0.85, heavy * (step(0.5, 0.66, a) * 0.7 + step(0.56, 0.72, b) * 0.45))); c = mix3(c, [150, 96, 60], step(0.62, 0.8, b) * 0.35 * heavy); }
  else if (RUSTY.has(k)) c = mix3(mix3(c, [70, 46, 38], step(0.42, 0.66, a) * 0.6), [168, 100, 56], step(0.55, 0.75, b) * 0.5);
  else if (SOFT.has(k)) c = mix3(c, [120, 98, 74], step(0.45, 0.75, b) * 0.45);
  if (!inside && !SOFT.has(k)) {
    c = mix3(c, [96, 60, 42], step(0.56, 0.74, st) * 0.4 * (1 - Math.abs(n[1]))); // streaks, on what stands upright
    c = mix3(c, [40, 32, 30], (1 - step(HY - 2.6, HY - 0.9, p[1])) * 0.45); // the belly's grime
    c = mix3(c, [34, 30, 30], (1 - step(-8.6, -5.6, p[2])) * (0.2 + 0.35 * a)); // the engines' soot
  }
  const j = 0.92 + 0.16 * b; return c.map((x) => Math.max(0, Math.min(255, x * j)));
}

// ------------------------------------------------------------------ the hull's shape
// A fat egg lying along z: half as long as L, half as wide as W, HT high over its middle and HB deep under
// it (a flatter belly), its middle HY over the ground (it stands on its legs). E: how square it is seen from
// the front; EZF, EZR: how blunt the nose and the tail are.
const L = 7, W = 4.5, HT = 3.6, HB = 2.9, HY = 4.6, E = 0.8, EZF = 0.85, EZR = 0.62, PI = Math.PI;
const sp = (x, e) => Math.sign(x) * Math.abs(x) ** e;
const ezOf = (z) => (z >= 0 ? EZF : EZR), hOf = (y) => (y >= 0 ? HT : HB);
// by angles: a round the ship's length (0 the top, + to +x), ph from the tail (-PI/2) to the nose (PI/2)
function S(a, ph) { const ez = ph >= 0 ? EZF : EZR, cp = sp(Math.cos(ph), ez), ca = Math.cos(a); return [W * cp * sp(Math.sin(a), E), HY + (ca >= 0 ? HT : HB) * cp * sp(ca, E), L * sp(Math.sin(ph), ez)]; }
const phOf = (z) => Math.asin(sp(Math.max(-1, Math.min(1, z / L)), 1 / ezOf(z)));
const SZ = (a, z) => S(a, phOf(z)); // (by angle and place along the ship)
// 0 on the hull, less inside, more outside (y: over the hull's middle)
const rho2 = (x, y) => Math.abs(x / W) ** (2 / E) + Math.abs(y / hOf(y)) ** (2 / E);
const F = (p) => rho2(p[0], p[1] - HY) ** (E / ezOf(p[2])) + Math.abs(p[2] / L) ** (2 / ezOf(p[2])) - 1;
const nrm = (p) => { const h = 2e-3, g = [0, 1, 2].map((k) => { const a = [...p], b = [...p]; a[k] += h; b[k] -= h; return F(a) - F(b); }); return unit(g); };
const lift = (p, d, N = nrm) => add(p, mul(N(p), d));
// the point of the hull seen at (x, y) from the front / from behind; at (y, z) from the side s; over / under (x, z)
const front = (x, y) => [x, HY + y, L * Math.max(0, 1 - rho2(x, y) ** (E / EZF)) ** (EZF / 2)];
const back = (x, y) => [x, HY + y, -L * Math.max(0, 1 - rho2(x, y) ** (E / EZR)) ** (EZR / 2)];
const rAt = (z) => Math.max(0, 1 - Math.abs(z / L) ** (2 / ezOf(z))) ** (ezOf(z) / E);
const side = (s, y, z) => [s * W * Math.max(0, rAt(z) - Math.abs(y / hOf(y)) ** (2 / E)) ** (E / 2), HY + y, z];
const sx = (y, z, out = 0, s = 1) => add(side(s, y, z), [out * s, 0, 0]); // (a point `out` metres off the hull's side, level)
const top = (x, z, s = 1) => [x, HY + s * (s > 0 ? HT : HB) * Math.max(0, rAt(z) - Math.abs(x / W) ** (2 / E)) ** (E / 2), z];

// the cockpit's window, as seen from the front: its outline (k: a little bigger or smaller) and what is in it
const WIN = { y: 0.8, a: 3.5, b: 1.55, ea: 0.55, eb: 0.7 };
const winXY = (t, k = 1) => [WIN.a * k * sp(Math.cos(t), WIN.ea), WIN.y + WIN.b * k * sp(Math.sin(t), WIN.eb)];
const inWin = (x, y, k = 1) => Math.abs(x / (WIN.a * k)) ** (2 / WIN.ea) + Math.abs((y - WIN.y) / (WIN.b * k)) ** (2 / WIN.eb) < 1;

// ------------------------------------------------------------------ shape helpers (each closed shape faces out)
const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], UP = [0, 1, 0];
const mean = (pts) => mul(pts.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / pts.length);
// make the faces added since (fv, fi) look towards `ref` (the inside of a room)
function faceIn(p, fv, fi, ref) { p.faceOut(fv, fi, ref, true); for (let k = fi; k < p.idx.length; k += 3) { const t = p.idx[k + 1]; p.idx[k + 1] = p.idx[k + 2]; p.idx[k + 2] = t; } for (let k = fv * 3; k < p.nrm.length; k++) p.nrm[k] = -p.nrm[k]; }
function box(p, c, half, col = C.prop, { e = 0.22, yaw = 0, M = null, nu = 16, nv = 8 } = {}) { const fv = p.count, fi = p.idx.length; blob(p, c, half, col, { e, ey: e, nu, nv, M: M || (yaw ? rotY(yaw) : null) }); p.faceOut(fv, fi, c); }
function ball(p, c, r, col = C.prop, { nu = 12, nv = 8, sq = [1, 1, 1], M = null } = {}) { const fv = p.count, fi = p.idx.length; blob(p, c, [r * sq[0], r * sq[1], r * sq[2]], col, { nu, nv, M }); p.faceOut(fv, fi, c); }
// a cylinder standing on c (its axis: M's Y), radius r (r2 at the top), height h, edges bevelled
function cyl(p, c, r, h, col = C.prop, { M = null, nu = 16, r2 = r, b = Math.min(r, r2, h) * 0.2 } = {}) { const fv = p.count, fi = p.idx.length; lathe(p, c, [[0, 0], [r - b, 0], [r, b], [r2, h - b], [r2 - b, h], [0, h]], col, { nu, M }); p.faceOut(fv, fi, add(c, mv(M || I3, [0, h / 2, 0]))); }
function torus(p, c, R, a, col = C.prop, { M = null, b = a, nu = 20, nt = 8 } = {}) { const fv = p.count, fi = p.idx.length; ring(p, c, R, a, b, col, { nu, nt, M }); p.faceOut(fv, fi, add(c, mv(M || I3, [R, 0, 0]))); }
// a smooth line through points (Catmull-Rom), `per` pieces between each pair
function smooth(ctrl, per = 6) {
  const n = ctrl.length, at = (i) => ctrl[Math.max(0, Math.min(n - 1, i))], out = [];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < per; k++) { const t = k / per, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); }
  out.push(ctrl[n - 1]); return out;
}
// a pipe through points, radius r, with collars every `collar` points (0: none)
function pipe(p, ctrl, r, col = C.pipe, { per = 6, nu = 10, caps = true, collar = 0, raw = false } = {}) {
  const pts = raw ? ctrl : smooth(ctrl, per), ups = []; let u = null;
  for (let k = 0; k < pts.length; k++) { const t = unit(sub(pts[Math.min(pts.length - 1, k + 1)], pts[Math.max(0, k - 1)])), ref = u || (Math.abs(t[1]) < 0.9 ? UP : [1, 0, 0]); u = unit(sub(ref, mul(t, dot(ref, t)))); ups.push(u); }
  const fv = p.count, fi = p.idx.length;
  tubeAlong(p, pts, ups, [r, r], col, { nu }); p.faceOut(fv, fi, mean(pts));
  if (caps) { ball(p, pts[0], r * 1.02, col, { nu: 10, nv: 6 }); ball(p, pts[pts.length - 1], r * 1.02, col, { nu: 10, nv: 6 }); }
  if (collar) for (let k = collar; k < pts.length - 2; k += collar) { const t = unit(sub(pts[k + 1], pts[k - 1])), x = ups[k]; torus(p, pts[k], r * 1.05, r * 0.42, C.rib, { M: basis(x, t, cross(x, t)), nu: 12, nt: 6, b: r * 0.7 }); }
}
// a beam from a to b: a box w wide and d deep with soft edges
function beam(p, a, b, w, d, col = C.prop, e = 0.3) { const y = unit(sub(b, a)), ref = Math.abs(y[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], x = unit(cross(y, ref)), z = cross(x, y); box(p, mul(add(a, b), 0.5), [w, len(sub(b, a)) / 2 + d * 0.3, d], col, { M: basis(x, y, z), e }); }
// a cloth (both faces drawn) hanging from the line a - b, `drop` long, standing `out` off what it hangs on
function rag(p, a, b, drop, out, seed = 1) {
  const P = (u, v) => { const ragged = 0.7 + 0.3 * Math.sin(u * 11 + seed * 2.3) * Math.sin(u * 23 + seed), w = Math.sin(u * 8 + seed) * 0.5 + 0.5; return add(add(a, mul(sub(b, a), u)), add([0, -drop * v * ragged - 0.12 * Math.sin(u * PI) * v, 0], mul(out, 0.03 + (0.1 + 0.14 * w) * v * (1 - 0.4 * v)))); };
  p.grid(10, 8, (i, j) => P(i / 10, j / 8), () => C.cloth); p.grid(10, 8, (i, j) => add(P(i / 10, j / 8), mul(out, -0.02)), () => C.cloth, { flip: true });
}
// a cloth lying over the hull's curve (both faces drawn): Q(u, v) the hull under it (v: down its length), l off it
function drape(p, Q, l, seed = 1) {
  const P = (u, v, d) => lift(Q(u, v * (0.72 + 0.28 * Math.sin(u * 11 + seed * 2.3) * Math.sin(u * 23 + seed))), l + d + 0.05 * Math.sin(u * 8 + seed) * v);
  p.grid(10, 10, (i, j) => P(i / 10, j / 10, 0), () => C.cloth); p.grid(10, 10, (i, j) => P(i / 10, j / 10, -0.02), () => C.cloth, { flip: true });
}
// a crate: a chunky box with a lid line, feet and two straps
function crate(p, c, half, col = C.prop, yaw = 0) {
  const M = rotY(yaw), at = (l) => add(c, mv(M, l));
  box(p, c, half, col, { M });
  box(p, at([0, half[1] * 0.45, 0]), [half[0] * 1.03, half[1] * 0.07, half[2] * 1.03], C.dark, { M });
  for (const s of [-0.45, 0.45]) box(p, at([0, 0, half[2] * s]), [half[0] * 1.06, half[1] * 1.05, half[2] * 0.11], C.leather, { M });
  for (const s of [-0.45, 0.45]) box(p, at([half[0] * 1.07, half[1] * 0.1, half[2] * s]), [half[0] * 0.05, half[1] * 0.14, half[2] * 0.16], C.light, { M, nu: 12, nv: 6 }); // the buckles
}
// the frame of something standing on the hull at pt: out 'y' - its Y is the hull's way out and its Z looks to the nose
function mount(pt, N = nrm) { const n = N(pt), f0 = Math.abs(n[2]) < 0.95 ? [0, 0, 1] : [0, 1, 0], f = unit(sub(f0, mul(n, dot(f0, n)))); return basis(cross(n, f), n, f); }
// A PLATE lying on the hull: Q(u, v) (0..1 each way) gives the hull's point under it; the plate stands t proud of
// it and its edges go down INTO the hull (sink), so nothing lies in one plane with the hull.
function plate(p, Q, t, col = C.plate, { bev = 0.06, sink = 0.1, nu = 8, nv = 8, N = nrm, inside = null, pic = null } = {}) { // (pic: a painted picture laid over it at its true size)
  const wu = len(sub(Q(1, 0.5), Q(0, 0.5))), wv = len(sub(Q(0.5, 1), Q(0.5, 0)));
  const steps = (n, w) => { const b = Math.min(0.3, bev / Math.max(w, 1e-3)), out = [0]; for (let k = 0; k <= n - 2; k++) out.push(b + (1 - 2 * b) * (k / (n - 2))); out.push(1); return out; };
  const fu = steps(nu, wu), fv = steps(nv, wv), v0 = p.count, i0 = p.idx.length;
  p.grid(nu, nv, (i, j) => lift(Q(fu[i], fv[j]), i === 0 || j === 0 || i === nu || j === nv ? -sink : t, N), pic ? (i, j) => pal.decalUv(pic, Math.min(0.985, 0.012 + (fu[i] * wu) / PICS[pic][0]), Math.min(0.97, 0.03 + (fv[j] * wv) / PICS[pic][1])) : () => col);
  p.faceOut(v0, i0, inside || lift(Q(0.5, 0.5), -1.5, N));
}
// a painted picture stuck on a flat face: centre, width, height, facing M's +z, at its true size
function sticker(p, name, c, w, h, M = I3) {
  const fv = p.count, fi = p.idx.length, U = [0.02, Math.min(0.98, 0.02 + w / PICS[name][0])], V = [0.03, Math.min(0.97, 0.03 + h / PICS[name][1])];
  p.grid(1, 1, (i, j) => add(c, mv(M, [(i - 0.5) * w, (0.5 - j) * h, 0])), (i, j) => pal.decalUv(name, lerp(U[0], U[1], i), lerp(V[0], V[1], j)));
  p.faceOut(fv, fi, sub(c, mv(M, [0, 0, 1])));
}
// a bolt's head on the hull (or on a plate t proud of it)
function bolt(p, pt, t = 0, r = 0.07, col = C.light, N = nrm) { const c = lift(pt, t, N); ball(p, c, r, col, { nu: 8, nv: 4, sq: [1, 0.6, 1], M: mount(pt, N) }); }
const corners = (p, Q, t, r = 0.07, m = 0.12) => { for (const u of [m, 1 - m]) for (const v of [m, 1 - m]) bolt(p, Q(u, v), t, r); };
// a lamp in its housing looking along M's Z: housing half sizes, a lens and a cage of `bars` bars over it
function lamp(p, c, half, M = I3, bars = 3) {
  const at = (l) => add(c, mv(M, l));
  box(p, c, half, C.dark, { M, e: 0.3 });
  box(p, at([0, 0, half[2] * 0.75]), [half[0] * 0.78, half[1] * 0.7, half[2] * 0.4], C.amber, { M, e: 0.35 });
  for (let k = 0; k < bars; k++) box(p, at([half[0] * 0.78 * (bars > 1 ? (k / (bars - 1)) * 1.3 - 0.65 : 0), 0, half[2] * 1.12]), [half[0] * 0.05, half[1] * 0.78, half[2] * 0.1], C.dark, { M, nu: 8, nv: 4 });
}
// a vent: a frame with slats, lying on M's Y
function vent(p, c, half, M = I3, slats = 3) { const at = (l) => add(c, mv(M, l)); box(p, c, half, C.dark, { M, e: 0.3 }); for (let k = 0; k < slats; k++) box(p, at([0, half[1] * 0.9, half[2] * ((k + 0.5) / slats * 1.5 - 0.75)]), [half[0] * 0.78, half[1] * 0.5, half[2] * 0.14], C.rib, { M, nu: 10, nv: 4 }); }

// ------------------------------------------------------------------ the parts
const joints = [{ name: 'ship', parent: null, at: [0, 0, 0], parts: [] }];
function G(name, build, { at = [0, 0, 0], rot = null, parent = 'ship' } = {}) { const p = new Part(0), g = new Part(GLASS); build(p, g); if (at.some((v) => v)) { p.shift(mul(at, -1)); g.shift(mul(at, -1)); } joints.push({ name, parent, at, ...(rot ? { rot } : {}), parts: [p, g] }); }
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// ---- the hull itself, with the window cut out of it
G('hull', (p) => {
  const nu = 120, nv = 84;
  p.grid(nu, nv, (i, j) => S((i / nu) * PI * 2, -PI / 2 + (j / nv) * PI), () => C.hull, { closedU: true });
  p.faceOut(0, 0, [0, HY, 0]);
  // (the hole: every face wholly inside the window's outline goes; the frame hides its jagged edge)
  const keep = []; for (let k = 0; k < p.idx.length; k += 3) { const t = [0, 1, 2].map((q) => p.pos.slice(p.idx[k + q] * 3, p.idx[k + q] * 3 + 3)); const m = mean(t); if (!(m[2] > 0 && inWin(m[0], m[1] - HY, 0.97))) keep.push(p.idx[k], p.idx[k + 1], p.idx[k + 2]); }
  p.idx = keep;
});

// ---- its skin of plates: bays between the ribs, each a ring of plates of their own width and thickness
const RIBS = [[3.3, 4.1], [-0.5, 0.3], [-3.9, -3.1]];
G('plates', (p) => {
  const gap = 0.05;
  const ring = (z0, z1, n, byPh = false, skip = null) => {
    let a = rnd() * 0.6; const widths = Array.from({ length: n }, () => 0.7 + rnd() * 0.6), sum = widths.reduce((s, w) => s + w, 0);
    for (const w of widths) {
      const a0 = a, a1 = a + (w / sum) * PI * 2; a = a1;
      const mid = byPh ? S((a0 + a1) / 2, (z0 + z1) / 2) : SZ((a0 + a1) / 2, (z0 + z1) / 2), R = Math.max(0.6, Math.hypot(mid[0], mid[1] - HY)), g = gap / R;
      const Q = byPh ? (u, v) => S(lerp(a0 + g, a1 - g, u), lerp(z0, z1, v)) : (u, v) => SZ(lerp(a0 + g, a1 - g, u), lerp(z0 + gap, z1 - gap, v));
      if (skip) { let hit = false; for (let i = 0; i <= 6 && !hit; i++) for (let j = 0; j <= 6; j++) if (skip(Q(i / 6, j / 6))) { hit = true; break; } if (hit) continue; }
      const t = 0.04 + rnd() * 0.1, col = [C.blue, C.blueDark, C.rust, C.blue, C.rustDark, C.rust, C.blue][Math.floor(rnd() * 7)];
      plate(p, Q, t, col, { nu: Math.max(5, Math.round((a1 - a0) * 13)), nv: 8 });
      if (rnd() > 0.55) corners(p, Q, t, 0.05, 0.1);
    }
  };
  ring(0.3, 1.8, 11); ring(1.8, 3.3, 10); ring(-1.8, -0.5, 11); ring(-3.1, -1.8, 10); ring(-5.0, -3.9, 10); ring(-6.0, -5.0, 9);
  const nearWin = (q) => q[2] > 0 && inWin(q[0], q[1] - HY, 1.14), nearDoor = (q) => q[2] < 0 && Math.abs(q[0]) < 1.7 && q[1] - HY > -2.5 && q[1] - HY < 1.7;
  ring(phOf(4.1) + 0.01, 1.0, 10, true, nearWin); ring(1.0, 1.28, 8, true, nearWin); // the nose, round the window
  ring(-1.18, phOf(-6.0) - 0.01, 9, true, nearDoor); ring(-1.42, -1.18, 7, true, nearDoor); // the tail, round the door
});

// ---- the ribs: thick hoops round the whole hull, bolted
G('ribs', (p) => {
  for (const [z0, z1] of RIBS) {
    const Q = (u, v) => SZ(lerp(-PI, PI, u), lerp(z0, z1, v));
    plate(p, Q, 0.24, C.rib, { nu: 84, nv: 4, bev: 0.09 });
    for (let k = 0; k < 26; k++) for (const v of [0.25, 0.75]) bolt(p, Q((k + 0.5) / 26, v), 0.24, 0.065);
  }
  { const Q = (u, v) => SZ(lerp(-1.72, -1.27, u), lerp(-2.95, -2.0, v)); plate(p, Q, 0.22, C.yellow, { pic: 'hazard' }); corners(p, Q, 0.22); } // a striped sheet on the far side
  // pale patches riveted over the plates (the concept's lighter sheets)
  for (const [a0, a1, z0, z1] of [[-0.85, -0.38, 0.7, 2.9], [0.38, 0.9, 1.0, 2.8], [-0.7, 0.05, -2.7, -1.0], [-1.75, -1.25, 0.9, 2.4], [-2.2, -1.75, -2.4, -1.0], [1.15, 1.5, 4.25, 4.95]]) { const Q = (u, v) => SZ(lerp(a0, a1, u), lerp(z0, z1, v)); plate(p, Q, 0.2, C.light); corners(p, Q, 0.2); }
});

// ---- the window: its frame, its pane and the cockpit behind it
G('window_frame', (p) => {
  const n = 72, pts = [], ups = [];
  for (let k = 0; k < n; k++) { const q = front(...winXY((k / n) * PI * 2, 0.94)); pts.push(lift(q, 0.04)); ups.push(nrm(q)); }
  const fv = p.count, fi = p.idx.length;
  tubeAlong(p, pts, ups, [0.26, 0.44], C.rib, { nu: 12, closed: true }); p.faceOut(fv, fi, [0, HY + WIN.y, 4]);
  for (let k = 0; k < 18; k++) bolt(p, front(...winXY(((k + 0.5) / 18) * PI * 2, 1.0)), 0.27, 0.075);
  // the heavy brackets that hold the frame (the concept's pale blocks on it)
  for (const t of [0.42, PI - 0.42, PI + 0.5, -0.5]) { const q = front(...winXY(t, 0.97)); box(p, lift(q, 0.2), [0.34, 0.16, 0.5], C.light, { M: mount(q), e: 0.3 }); }
});
G('window', (p, g) => {
  g.grid(40, 8, (i, j) => { const [x, y] = winXY((i / 40) * PI * 2, 0.93 * (1 - j / 8)); return lift(front(x, y), -0.02); }, () => C.light, { closedU: true });
  g.faceOut(0, 0, [0, HY + WIN.y, 3]);
});
G('cockpit', (p) => {
  // the room behind the pane: a tunnel going back from the window's outline, seen from inside
  const ZB = 3.5, n = 48, fv = p.count, fi = p.idx.length;
  p.grid(n, 3, (i, j) => { const [x, y] = winXY((i / n) * PI * 2, j === 3 ? 0 : 0.99), q = lift(front(x, y), -0.14); return j === 0 ? q : j === 1 ? [x, HY + y, ZB + 0.6] : [j === 3 ? 0 : x * 0.9, HY + (j === 3 ? WIN.y : WIN.y + (y - WIN.y) * 0.9), ZB]; }, () => C.inside, { closedU: true });
  faceIn(p, fv, fi, [0, HY + WIN.y, 4.6]);
  const fl = HY + WIN.y - WIN.b + 0.22; // the deck's top
  box(p, [0, fl - 0.12, 4.6], [2.7, 0.12, 1.05], C.dark, { e: 0.2 });
  // the pilot's chair, looking out
  box(p, [0, fl + 0.3, 4.55], [0.42, 0.14, 0.42], C.leather, { e: 0.4 }); box(p, [0, fl + 0.85, 4.2], [0.42, 0.62, 0.13], C.leather, { e: 0.4 }); box(p, [0, fl + 1.52, 4.18], [0.26, 0.17, 0.12], C.leather, { e: 0.5 });
  for (const s of [-1, 1]) box(p, [0.5 * s, fl + 0.5, 4.5], [0.08, 0.07, 0.36], C.dark, { e: 0.4 }); cyl(p, [0, fl, 4.55], 0.12, 0.2, C.dark);
  // the board under the window, a stick, and the screens on the back wall and at the sides
  box(p, [0, fl + 0.32, 5.5], [1.7, 0.3, 0.3], C.steel, { e: 0.3 }); cyl(p, [0.0, fl + 0.55, 5.3], 0.04, 0.35, C.dark, { M: rotX(-0.4), nu: 8 }); ball(p, [0, fl + 0.88, 5.16], 0.08, C.red);
  for (const [x, y, w, h] of [[-1.5, 1.25, 0.5, 0.34], [-0.75, 1.5, 0.34, 0.26], [1.2, 1.3, 0.55, 0.36], [1.95, 0.9, 0.3, 0.24], [-2.15, 0.85, 0.3, 0.22]]) { box(p, [x, fl + y, ZB + 0.12], [w, h, 0.12], C.dark, { e: 0.3 }); box(p, [x, fl + y, ZB + 0.22], [w * 0.8, h * 0.75, 0.05], x > 1.5 || x < -2 ? C.amber : C.teal, { e: 0.3 }); }
  for (const s of [-1, 1]) { box(p, [2.2 * s, fl + 0.55, 4.4], [0.3, 0.45, 0.4], C.steel, { e: 0.3, yaw: -0.5 * s }); box(p, [2.05 * s, fl + 0.72, 4.52], [0.2, 0.18, 0.3], s > 0 ? C.amber : C.teal, { e: 0.3, yaw: -0.5 * s }); }
});

// ---- the nose: the lamp over the window, the striped chin, the patch, the headlights, the grille, the lip
G('nose', (p) => {
  lamp(p, add(front(0, 2.95), [0, 0.0, 0.2]), [0.62, 0.3, 0.42]);
  const chin = (u, v) => front(lerp(-2.9, 2.9, u), lerp(-1.8, -1.08, v)); plate(p, chin, 0.15, C.yellow, { nu: 16, nv: 4, pic: 'hazardLong' });
  const patch = (u, v) => front(lerp(0.55, 2.05, u), lerp(-2.15, -1.4, v)); plate(p, patch, 0.3, C.pale, { nu: 6, nv: 4 }); corners(p, patch, 0.3, 0.07, 0.14);
  const lip = (u, v) => front(lerp(-3.6, 3.6, u), lerp(-2.42, -2.05, v)); plate(p, lip, 0.2, C.rib, { nu: 20, nv: 4 });
  for (const s of [-1, 1]) { const q = front(3.55 * s, -1.5), n = nrm(q), f = unit([n[0], 0, n[2]]), M = basis(cross(UP, f), UP, f); lamp(p, add(q, mul(f, 0.02)), [0.4, 0.36, 0.34], M, 1); }
  // the grille under the nose: three slots in a heavy housing
  const g = add(front(0, -2.5), [0, 0.02, 0.1]); box(p, g, [1.25, 0.36, 0.55], C.dark, { e: 0.3 }); box(p, add(g, [0, -0.36, -0.05]), [1.7, 0.13, 0.5], C.rib, { e: 0.3 });
  for (const x of [-0.32, 0, 0.32]) box(p, add(g, [x, 0.02, 0.52]), [0.085, 0.22, 0.07], C.amber, { e: 0.4, nu: 8, nv: 4 });
});

// ---- the roof: the hatch, the aerial with its beacon, the lamp box
G('roof', (p) => {
  { const q = top(0, 2.0), M = mount(q); cyl(p, lift(q, -0.1), 0.98, 0.36, C.rib, { M, nu: 24 }); cyl(p, lift(q, 0.2), 0.72, 0.2, C.rust, { M, nu: 24 }); for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2; ball(p, add(lift(q, 0.26), mv(M, [Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85])), 0.06, C.light, { nu: 8, nv: 4 }); } pipe(p, [[-0.3, 0, 0], [-0.3, 0.16, 0], [0.3, 0.16, 0], [0.3, 0, 0]].map((l) => add(lift(q, 0.38), mv(M, l))), 0.045, C.dark, { per: 4, nu: 8 }); }
  { const q = top(0.1, 0.15), c = lift(q, -0.05); box(p, add(c, [0, 0.12, 0]), [0.26, 0.17, 0.26], C.dark, { e: 0.3 }); cyl(p, add(c, [0, 0.2, 0]), 0.075, 1.15, C.pipe, { nu: 10 }); cyl(p, add(c, [0, 0.7, 0]), 0.11, 0.1, C.rib, { nu: 10 }); cyl(p, add(c, [0, 1.33, 0]), 0.15, 0.08, C.dark, { nu: 12 }); cyl(p, add(c, [0, 1.4, 0]), 0.12, 0.24, C.amber, { nu: 12, b: 0.04 }); cyl(p, add(c, [0, 1.62, 0]), 0.15, 0.07, C.dark, { nu: 12 }); }
  { const q = SZ(0.5, -2.3), M = mm(mount(q), rotY(0.5)); lamp(p, lift(q, 0.26), [0.62, 0.36, 0.5], M, 3); }
  { const q = SZ(-0.95, -1.7), M = mount(q); vent(p, lift(q, 0.02), [0.5, 0.14, 0.6], M, 4); }
});

// ---- the pipes over the roof and down the sides
const H = (a, z, l) => lift(SZ(a, z), l);
G('pipes', (p) => {
  pipe(p, [H(0.55, -2.0, 0.1), H(0.62, -1.3, 0.34), H(0.7, -0.2, 0.52), H(0.8, 0.9, 0.36), H(1.15, 1.4, 0.36), H(1.55, 1.55, 0.36), H(1.95, 1.6, 0.2), H(2.2, 1.6, -0.1)], 0.21, C.red, { collar: 9 });
  pipe(p, [H(0.75, -2.0, 0.05), H(0.84, -1.2, 0.25), H(0.92, -0.2, 0.42), H(1.02, 0.6, 0.25), H(1.3, 1.0, 0.25), H(1.7, 1.12, 0.25), H(2.1, 1.15, 0.0)], 0.12, C.pipe, { collar: 10 });
  // the far side: one from the roof down to the engine
  pipe(p, [H(-0.45, -3.3, 0.05), H(-0.8, -3.0, 0.32), H(-1.3, -2.7, 0.32), H(-1.7, -2.75, 0.32), H(-1.95, -3.4, 0.5), H(-1.9, -4.4, 0.4), H(-1.8, -5.0, -0.1)], 0.18, C.copper, { collar: 9 });
  // low on the pod's side, back to the engine
  pipe(p, [sx(-1.0, -2.6, 0.1), sx(-1.3, -3.1, 0.55), sx(-1.75, -3.7, 0.5), sx(-1.2, -4.3, 0.45), [4.3, HY - 0.9, -5.0]], 0.17, C.copper, { collar: 8 });
  pipe(p, [sx(0.6, -2.7, 0), sx(0.7, -3.3, 0.35), sx(0.5, -4.3, 0.3), [4.0, HY + 0.4, -5.0]], 0.1, C.dark, { collar: 0 });
});

// ---- the pod on the +x side: a bulge with its hoop, a lit slot, a vent, a striped sheet
const POD = add(side(1, -0.3, -1.2), [-0.35, 0, 0]);
G('pod', (p) => {
  box(p, POD, [1.2, 1.55, 1.75], C.rust, { e: 0.5, nu: 24, nv: 14 });
  const n = 30, pts = [], ups = [];
  for (let k = 0; k <= n; k++) { const f = -0.25 + (k / n) * (PI + 0.5), r = [0, 1.66 * sp(Math.sin(f), 0.55), 1.86 * sp(Math.cos(f), 0.55)]; pts.push(add(POD, add(r, [0.5, 0, 0]))); ups.push(unit([0, r[1] / 1.66, r[2] / 1.86])); }
  { const fv = p.count, fi = p.idx.length; tubeAlong(p, pts, ups, [0.2, 0.5], C.rib, { nu: 12 }); p.faceOut(fv, fi, add(POD, [0.5, 0, 0])); }
  for (let k = 2; k < n - 1; k += 3) ball(p, add(pts[k], add(mul(ups[k], 0.2), [0.2, 0, 0])), 0.065, C.light, { nu: 8, nv: 4 });
  const X = POD[0] + 1.2;
  box(p, [X - 0.02, POD[1] - 0.05, POD[2] + 0.75], [0.1, 0.62, 0.42], C.dark, { e: 0.35 }); for (const z of [-0.2, 0, 0.2]) box(p, [X + 0.06, POD[1] - 0.05, POD[2] + 0.75 + z], [0.06, 0.4, 0.06], C.amber, { e: 0.4, nu: 8, nv: 4 }); // the lit slot
  box(p, [X - 0.03, POD[1] - 0.2, POD[2] - 0.7], [0.08, 0.95, 0.6], C.yellow, { e: 0.25 }); sticker(p, 'hazard', [X + 0.058, POD[1] - 0.2, POD[2] - 0.7], 1.0, 1.7, rotY(PI / 2)); // the striped sheet
  vent(p, [POD[0] + 0.55, POD[1] + 1.5, POD[2] + 0.2], [0.42, 0.1, 0.5], rotZ(-0.25), 3);
  box(p, [X - 0.05, POD[1] + 0.95, POD[2] + 0.7], [0.1, 0.2, 0.3], C.rib, { e: 0.3 });
});

// ---- the cargo strapped to the +x side: a shelf, a rail, two crates
G('cargo', (p) => {
  const yb = HY - 1.62;
  const X = side(1, -1.1, 2.1)[0] + 0.28; // (the crates' middle: pressed a little into the hull)
  box(p, [X, yb - 0.08, 2.1], [0.75, 0.09, 1.5], C.dark, { e: 0.25 });
  pipe(p, [sx(-1.5, 3.95, -0.3), [X + 0.55, yb + 0.12, 3.6], [X + 0.8, yb + 0.12, 2.6], [X + 0.8, yb + 0.12, 1.4], [X + 0.7, yb + 0.12, 0.7], [X + 0.1, yb + 0.1, 0.3]], 0.11, C.pipe, { collar: 7 });
  for (const z of [3.3, 2.1, 0.95]) beam(p, [X + 0.75, yb + 0.1, z], [X - 0.1, yb - 0.6, z], 0.07, 0.07, C.pipe);
  crate(p, [X, yb + 0.52, 2.78], [0.58, 0.52, 0.6], C.olive, 0.06);
  crate(p, [X + 0.07, yb + 0.56, 1.42], [0.62, 0.56, 0.64], C.yellow, -0.03);
  // the far side's one crate, low by the engine, on its own bracket
  const XF = -(side(1, -1.2, -1.9)[0] + 0.25);
  box(p, [XF, HY - 1.75, -1.9], [0.6, 0.08, 0.75], C.dark, { e: 0.25 }); crate(p, [XF - 0.02, HY - 1.2, -1.9], [0.52, 0.48, 0.6], C.olive, 0.04);
  for (const z of [-2.4, -1.4]) beam(p, [XF - 0.5, HY - 1.75, z], [XF + 0.5, HY - 2.4, z], 0.07, 0.07, C.pipe);
});

// ---- the rags
G('rags', (p) => {
  drape(p, (u, v) => SZ(-(0.55 + 0.9 * v), lerp(4.55, 3.85, u)), 0.31, 1); // over the frame's corner and the first rib, as in the concept
  { const X = side(1, -1.1, 2.1)[0] + 0.28 + 0.92; rag(p, [X, HY - 1.5, 1.6], [X, HY - 1.5, 0.85], 1.05, [1, 0, 0], 2); }
  rag(p, sx(-1.25, -3.05, 0.72), sx(-1.6, -3.55, 0.7), 0.9, [1, 0, 0], 3);
  { const X = -(side(1, -1.2, -1.9)[0] + 0.25) - 0.56; rag(p, [X, HY - 0.72, -1.5], [X, HY - 0.72, -2.3], 0.8, [-1, 0, 0], 4); }
  drape(p, (u, v) => SZ(-(1.0 + 0.6 * v), lerp(0.3, -0.5, u)), 0.3, 5);
});

// ---- the engines: fat ringed barrels, hollow at the back, on heavy mounts
for (const s of [-1, 1]) G(s > 0 ? 'engine_l' : 'engine_r', (p) => {
  const c = [3.55 * s, HY - 0.35, -4.0], M = rotX(-PI / 2), LEN = 5.2, prof = [[0, 0], [1.3, 0]];
  const rings = [[1.5, 0.7], [1.74, 0.85], [1.56, 0.5], [1.76, 1.0], [1.58, 0.55], [1.72, 0.8], [1.5, 0.5]]; let y = 0.05;
  for (const [r, l] of rings) { prof.push([r - 0.06, y], [r, y + 0.06], [r, y + l - 0.06], [r - 0.06, y + l]); y += l; }
  prof.push([1.42, LEN], [1.2, LEN], [1.0, LEN - 1.0], [0.55, LEN - 1.7], [0, LEN - 1.8]);
  { const fv = p.count, fi = p.idx.length; lathe(p, c, prof, C.engine, { nu: 32, M }); p.faceOut(fv, fi, add(c, [0, 0, -2])); }
  ring2(p, add(c, [0, 0, -LEN + 0.02]), 1.32, 0.13, C.rib, M);
  // patches on the barrel, bolted
  const N = (q) => unit([q[0] - c[0], q[1] - c[1], 0]), on = (a, z) => [c[0] + Math.sin(a) * 1.7 * s, c[1] + Math.cos(a) * 1.7, c[2] - z];
  for (const [a0, a1, z0, z1, col] of [[0.1, 0.95, 1.75, 2.9, C.olive], [1.3, 2.0, 0.9, 1.9, C.rib], [-0.7, -0.1, 3.2, 4.3, C.rib]]) { const Q = (u, v) => on(lerp(a0, a1, u), lerp(z0, z1, v)); plate(p, Q, 0.16, col, { N, inside: c, sink: 0.25 }); for (const u of [0.14, 0.86]) for (const v of [0.14, 0.86]) bolt(p, Q(u, v), 0.16, 0.07, C.light, N); }
  // the mounts into the hull
  box(p, [2.55 * s, HY - 0.3, -4.9], [1.0, 0.8, 0.85], C.dark, { e: 0.3 }); box(p, [2.3 * s, HY + 0.2, -6.0], [0.9, 0.55, 0.6], C.dark, { e: 0.3 });
  box(p, [3.1 * s, HY + 1.0, -4.6], [0.5, 0.35, 0.7], C.rib, { e: 0.3 });
});
function ring2(p, c, R, a, col, M) { torus(p, c, R, a, col, { M, nu: 32, nt: 8 }); }

// ---- the door at the back: a housing, an arched frame, the leaf, a lamp over it
const DZ = -6.95, SILL = HY - 2.0;
G('door', (p) => {
  box(p, [0, HY - 0.55, -6.3], [1.5, 1.6, 0.55], C.rustDark, { e: 0.3 });
  const n = 30, pts = [], ups = [];
  for (let k = 0; k <= n; k++) { const f = (k / n) * PI; pts.push([1.4 * sp(Math.cos(f), 0.5), SILL + 3.2 * sp(Math.sin(f), 0.5), DZ]); ups.push([0, 0, 1]); }
  { const fv = p.count, fi = p.idx.length; tubeAlong(p, pts, ups, [0.42, 0.26], C.rib, { nu: 12 }); p.faceOut(fv, fi, [0, HY - 0.4, DZ]); }
  for (let k = 2; k < n - 1; k += 3) ball(p, add(pts[k], [0, 0, -0.42]), 0.065, C.light, { nu: 8, nv: 4 });
  box(p, [0, HY - 0.5, DZ + 0.05], [1.2, 1.55, 0.14], C.tan, { e: 0.2 }); // the leaf
  box(p, [0, HY + 0.1, DZ - 0.1], [0.48, 0.2, 0.06], C.amber, { e: 0.35 }); // its window
  box(p, [0, HY - 1.25, DZ - 0.09], [0.95, 0.55, 0.05], C.yellow, { e: 0.2 }); // its striped sheet
  box(p, [0.88, HY - 0.35, DZ - 0.1], [0.12, 0.22, 0.06], C.dark, { e: 0.3 }); for (const y of [-0.08, 0.08]) ball(p, [0.88, HY - 0.35 + y, DZ - 0.16], 0.04, C.amber, { nu: 8, nv: 4 }); // the lock's buttons
  lamp(p, [0, SILL + 3.55, DZ + 0.1], [0.42, 0.24, 0.4], rotY(PI), 2);
  box(p, [0, SILL - 0.14, DZ - 0.05], [1.7, 0.14, 0.6], C.dark, { e: 0.3 }); // the sill
});

// ---- the ramp, on its hinge at the sill. CLOSED (the designer, 2026-12-03: "the back ramp should be closed because
// we will be seeing the ship floating in space"): it stands up over the door, as long as the door is high, its
// underside out; its handrails are only on the open one (--ramp-down: let down to the ground, as in the concept)
const CLOSED = !process.argv.includes('--ramp-down');
const HINGE = [0, SILL, DZ - 0.55], RUN = 5.0, RAMP = CLOSED ? 3.4 : Math.hypot(RUN, SILL), TILT = CLOSED ? PI / 2 - 0.02 : -Math.atan2(SILL, RUN);
G('ramp', (p) => {
  const a = p.count;
  box(p, [0, -0.1, -RAMP / 2], [1.18, 0.1, RAMP / 2 + 0.05], C.steel, { e: 0.15 });
  for (const s of [-1, 1]) box(p, [1.18 * s, -0.02, -RAMP / 2], [0.1, 0.17, RAMP / 2 + 0.05], C.rib, { e: 0.3 });
  for (let k = 0; k < (CLOSED ? 6 : 9); k++) box(p, [0, 0.01, -0.55 - k * 0.46], [1.05, 0.045, 0.08], C.dark, { e: 0.4, nu: 8, nv: 4 });
  box(p, [0, -0.05, -RAMP + 0.2], [1.2, 0.12, 0.26], C.yellow, { e: 0.3 });
  if (CLOSED) { // what is seen of it now: its underside - two beams, a riveted sheet, the latch at its top, the hinge's knuckles
    for (const s of [-1, 1]) box(p, [0.62 * s, -0.22, -RAMP / 2], [0.1, 0.08, RAMP / 2 - 0.25], C.rib, { e: 0.3 });
    box(p, [0, -0.21, -RAMP * 0.52], [0.42, 0.05, 0.75], C.yellow, { e: 0.25 }); sticker(p, 'hazard', [0, -0.268, -RAMP * 0.52], 0.7, 1.3, rotX(PI / 2)); for (const x of [-0.37, 0.37]) for (const z of [-0.68, 0.68]) ball(p, [x, -0.27, -RAMP * 0.52 + z], 0.05, C.light, { nu: 8, nv: 4 });
    box(p, [0, -0.2, -RAMP + 0.22], [0.3, 0.1, 0.16], C.dark, { e: 0.3 });
    for (const x of [-0.8, 0, 0.8]) cyl(p, [x - 0.2, -0.1, 0.02], 0.15, 0.4, C.dark, { M: rotZ(-PI / 2), nu: 12 });
  } else for (const s of [-1, 1]) pipe(p, [[1.2 * s, 0, -0.25], [1.2 * s, 0.85, -0.3], [1.2 * s, 1.0, -0.6], [1.2 * s, 1.0, -1.35], [1.2 * s, 0.85, -1.65], [1.2 * s, 0, -1.7]], 0.085, C.light, { per: 5, nu: 10 });
  p.place(a, rotX(TILT), HINGE);
}, { at: HINGE });

// ---- the four legs, each on its hinge at the hull. FOLDED (the designer, 2026-12-03: "Fold the legs" - the ship
// floats in space): each lies flat along the belly, pointing to the ship's middle, its pad's sole out, over a dark
// well plate (--legs-down: standing on them, as in the concept)
const FOLDED = !process.argv.includes('--legs-down');
for (const [name, s, z] of [['leg_fl', 1, 3.6], ['leg_fr', -1, 3.6], ['leg_bl', 1, -3.5], ['leg_br', -1, -3.5]]) {
  const hip = lift(SZ(2.5 * s, z), -0.15);
  if (FOLDED) { G(name, (p) => {
    const d = z > 0 ? -1 : 1, A = 2.74 * s, knee = H(A, z + d * 1.25, 0.34), ankle = H(A, z + d * 2.15, 0.32), ft = SZ(A, z + d * 2.75);
    const well = (u, v) => SZ(A + lerp(-0.2, 0.2, u), z + d * lerp(0.3, 3.6, v)); plate(p, well, 0.08, C.dark, { nu: 6, nv: 10 });
    box(p, hip, [0.62, 0.5, 0.66], C.dark, { e: 0.3 });
    beam(p, hip, knee, 0.3, 0.3, C.steel, 0.3);
    { const M = mount(knee); box(p, knee, [0.44, 0.36, 0.48], C.rib, { e: 0.35, M }); cyl(p, add(knee, mv(M, [-0.56, 0, 0])), 0.2, 1.12, C.dark, { M: mm(M, rotZ(-PI / 2)), nu: 12 }); }
    beam(p, knee, ankle, 0.24, 0.26, C.steelDark, 0.3);
    { const M = mm(mount(ft), rotX(PI)), c = lift(ft, 0.52); box(p, lift(ft, 0.3), [0.5, 0.2, 0.6], C.steel, { e: 0.35, M }); const fv = p.count, fi = p.idx.length; lathe(p, c, [[0, 0], [0.92, 0], [0.98, 0.06], [0.72, 0.36], [0.6, 0.4], [0, 0.4]], C.rib, { nu: 4, zs: 1.12, M: mm(M, rotY(PI / 4)) }); p.faceOut(fv, fi, lift(ft, 0.32)); }
    for (const v of [0.45, 0.75]) { const q = SZ(A, z + d * lerp(0.3, 3.6, v) - d * 0.2), M = mount(q); box(p, lift(q, 0.3), [0.5, 0.36, 0.09], C.dark, { e: 0.3, M }); } // the clamps that hold it up
  }, { at: hip }); continue; }
  G(name, (p) => {
    const knee = [hip[0] + 0.75 * s, 1.35, z + 0.1], ankle = [knee[0] + 0.1 * s, 0.5, z];
    box(p, hip, [0.62, 0.5, 0.66], C.dark, { e: 0.3 });
    beam(p, hip, knee, 0.3, 0.36, C.steel, 0.3);
    box(p, knee, [0.44, 0.4, 0.5], C.rib, { e: 0.35 }); cyl(p, add(knee, [0, 0, -0.56]), 0.2, 1.12, C.dark, { M: rotX(PI / 2), nu: 12 });
    beam(p, knee, ankle, 0.24, 0.28, C.steelDark, 0.3);
    box(p, [ankle[0], 0.52, z], [0.52, 0.2, 0.62], C.steel, { e: 0.35 });
    { const fv = p.count, fi = p.idx.length; lathe(p, [ankle[0], 0, z], [[0, 0], [0.92, 0], [0.98, 0.06], [0.72, 0.36], [0.6, 0.4], [0, 0.4]], C.rib, { nu: 4, zs: 1.12, M: rotY(PI / 4) }); p.faceOut(fv, fi, [ankle[0], 0.2, z]); }
  }, { at: hip });
}

// ---- for scale, the study only: a grey figure as tall as Roblin (1.8 m) at the ramp's foot
if (!GAME) G('figure', (p) => { const x = 2.3, z = HINGE[2] - 3; { const fv = p.count, fi = p.idx.length; capsule(p, [x, 0.3, z], [x, 1.2, z], 0.3, C.figure, { nu: 14 }); p.faceOut(fv, fi, [x, 0.75, z]); } ball(p, [x, 1.5, z], 0.3, C.figure); });

// ------------------------------------------------------------------ write it
const materials = [
  { name: 'matte', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.95 } }, // (saveSoft adds: plain - what will glow; metal - with its grain, kept low; decal - the pictures)
  { name: 'glass', alphaMode: 'BLEND', doubleSided: false, pbrMetallicRoughness: { baseColorFactor: [0.16, 0.24, 0.46, 0.5], metallicFactor: 0, roughnessFactor: 0.2 } }, // the concept's dark blue pane, the cockpit seen through it
];
for (const j of joints) j.parts = j.parts.filter((q) => q.idx.length);
const GRAIN = 0.8; // how many times the grain repeats in a metre
const KEYS = Object.keys(COLOURS), isIn = (set) => (u, v) => { const k = KEYS.find((q) => C[q][0] === u && C[q][1] === v); return set.has(k); };
saveSoft({ name: 'ship', script: 'build-ship.mjs', joints, materials, palette: pal, scale: 1, outDir, detail: { png: clothTile.png(), metalColor: metalTile.png(), metalRough: roughTile.png(), density: GRAIN, tint: wear, cloth: (u, v) => !isIn(GLOW)(u, v), metal: isIn(METALS) }, external: GAME });

// the study's pictures (tools/render-study.mjs reads them): a ship is far bigger than a figure, so it brings its own views
if (!GAME) {
  const lit = { stand: 0, bg: 0xe9e2d2, ink: '#3a2e29', order: 'XYZ', env: 0.5 };
  const far = (more) => ({ ...lit, dist: 46, camY: 4, lookY: 4, pitch: 0.16, ...more });
  const at = (x, y, z, more) => ({ ...lit, offset: [-x, 0, -z], camY: y, lookY: y, pitch: 0.12, dist: 16, ...more });
  const views = {
    '20_concept': { w: 1400, h: 900, views: [['1 as in the concept: front and left side', -0.72, far({ dist: 36, pitch: 0.26, offset: [0, 0, 1] })]] },
    '21_rear': { w: 1400, h: 900, views: [['2 the rear, the ramp closed', PI - 0.62, far({ dist: 40, pitch: 0.3, offset: [0, 0, 3.5] })]] },
    '22_sides': { w: 900, h: 600, views: [['3 front', 0, far({ dist: 34, pitch: 0.05 })], ['4 back', PI, far({ dist: 34, pitch: 0.05 })]] },
    '23_sides': { w: 900, h: 600, views: [['5 left side (pod, cargo)', -PI / 2, far({ dist: 44, pitch: 0.03, offset: [0, 0, 3] })], ['6 right side', PI / 2, far({ dist: 44, pitch: 0.03, offset: [0, 0, 3] })]] },
    '24_above': { w: 900, h: 700, views: [['7 from above', 0, far({ pitch: 1.35, dist: 50, offset: [0, 0, 3] })], ['8 from below: the folded legs', -0.5, far({ pitch: -0.4, dist: 38 })]] },
    '25_close': { w: 800, h: 640, views: [['9 the window and the cockpit', -0.25, at(0, 4.9, 6, { dist: 15, pitch: 0.1 })], ['10 the nose', 0.45, at(0, 3.4, 6, { dist: 17, pitch: 0.05 })], ['11 pod and cargo', -1.15, at(4.2, 3.7, 0.5, { dist: 15 })]] },
    '26_close': { w: 800, h: 640, views: [['12 the roof', -0.6, at(0, 7, 0, { dist: 17, pitch: 0.6, order: 'XYZ' })], ['13 an engine', PI - 1.0, at(3.5, 4, -6.5, { dist: 15, pitch: 0.2 })], ['14 the ramp closed over the door', PI + 0.3, at(0, 3, -8.5, { dist: 17, pitch: 0.2 })]] },
    '27_window': { w: 1000, h: 700, views: [['15 flying in: at the window', 0, at(0, 5.1, 6.6, { dist: 9, pitch: 0.04 })], ['16 a folded front leg', -0.9, at(2.6, 2.2, 2.2, { dist: 12, pitch: -0.3 })]] },
    turn: { w: 900, h: 640, nums: [17, 18], more: [far({ dist: 42, pitch: 0.2, offset: [0, 0, 3] }), far({ dist: 46, pitch: 0.7, offset: [0, 0, 3] })], labels: ['turning', 'turning, from above'] },
  };
  fs.writeFileSync(path.join(outDir, 'views.json'), JSON.stringify(views, null, 1));
}
