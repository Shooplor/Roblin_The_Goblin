// The Gem Gnawer: the first enemy (the designer's concept output/enemy-concepts/gem-gnawer-organic-v2.png,
// 2026-12-03: "much much lighter than our main character ... a bit more sharper edges so that we really
// distinguish the smoothness of our character compared to these aliens ... a nice rig").
// A burrowing bug: grown chitin plates over a glowing gem belly, two hooked digging limbs, six legs.
//   node tools/build-gnawer.mjs            a study -> tests/screens/gnawer/model/
//   node tools/build-gnawer.mjs --game     -> assets/models/ (its pictures as files beside it)
// HOW IT IS LIGHT AND SHARP: every hard part is a few flat faces, each lit as its own side (no corner
// is shared, so every edge is a crease); only the belly is a smooth, soft thing. The colour is in the
// corners (teal, worn tan at the plates' edges) times one small picture of speckles and pits; the
// belly has its own painted picture (veins, gems), which also glows.
// THE RIG: rigid parts on joints (no skin): a bug's shell does not bend. Every part is built where it
// stands, so no joint has a rest turn. Faces +Z, stands on y = 0, its left is +X.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Palette, Part, saveSoft, add, sub, mul, dot, cross, unit, len, lerp } from './lib/soft.mjs';

const GAME = process.argv.includes('--game');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = GAME ? path.join(root, 'assets', 'models') : path.join(root, 'tests', 'screens', 'gnawer', 'model');
const SCALE = 0.75; // the builder's units -> metres: about 1.4 m from hook to tail, 0.5 m high (the programmer's guess)

// ------------------------------------------------------------------ colours (sRGB 0-255)
const TEAL = [104, 166, 154], TEAL_D = [66, 122, 118], TAN = [216, 186, 142], RUST = [168, 100, 60];
const NAVY = [56, 54, 78], NAVY_D = [36, 34, 52], HORN = [46, 36, 48], BONE = [234, 216, 172], ORANGE = [204, 124, 62], EYE = [12, 10, 16];
const mix = (a, b, t) => a.map((x, k) => x + (b[k] - x) * t);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const h3 = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
function noise3(p, f) {
  const x = p[0] * f, y = p[1] * f, z = p[2] * f, ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  let s = 0;
  for (let c = 0; c < 8; c++) { const dx = c & 1, dy = (c >> 1) & 1, dz = c >> 2; s += h3(ix + dx, iy + dy, iz + dz) * (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz); }
  return s;
}

// ------------------------------------------------------------------ flat-faced parts
const TILE = 0.5; // the speckle picture repeats every 0.5 units
// a face's place in the speckle picture: laid on by its nearest axis, slid so it starts inside the first
// repeat (the picture holds one and a half repeats each way: the sampler does not wrap)
function triUv(P, n) {
  const m = n.map(Math.abs), ax = m[0] > m[1] && m[0] > m[2] ? 0 : m[1] > m[2] ? 1 : 2, [i, j] = ax === 0 ? [2, 1] : ax === 1 ? [0, 2] : [0, 1];
  const u = P.map((p) => p[i] / TILE), v = P.map((p) => p[j] / TILE), fu = Math.floor(Math.min(...u)), fv = Math.floor(Math.min(...v));
  return P.map((_, k) => [clamp((u[k] - fu) / 1.5, 0.002, 0.998), clamp((v[k] - fv) / 1.5, 0.002, 0.998) * 0.5]);
}
class Fp extends Part {
  constructor(m = 0) { super(m); this.col = []; }
  // one flat face; ref: a point inside the shape (the face looks away from it; inv: towards it)
  tri(a, b, c, ca, cb, cc, ref = null, inv = false) {
    let n = cross(sub(b, a), sub(c, a)); if (len(n) < 1e-10) return;
    const cen = mul(add(add(a, b), c), 1 / 3);
    if (ref && (dot(n, sub(cen, ref)) < 0) !== inv) { [b, c] = [c, b]; [cb, cc] = [cc, cb]; n = mul(n, -1); }
    n = unit(n);
    const j = 0.92 + 0.16 * h3(cen[0] * 40, cen[1] * 40, cen[2] * 40), uv = triUv([a, b, c], n); // each face a little lighter or darker: the facets read
    [a, b, c].forEach((p, k) => { this.idx.push(this.pos.length / 3); this.pos.push(...p); this.nrm.push(...n); this.uv.push(...uv[k]); this.col.push(...[ca, cb, cc][k].map((x) => (clamp(x * j, 0, 255) / 255) ** 2.2)); });
  }
  quad(a, b, c, d, ca, cb, cc, cd, ref, inv) { this.tri(a, b, c, ca, cb, cc, ref, inv); this.tri(a, c, d, ca, cc, cd, ref, inv); }
  copy() { const o = new Fp(this.material); for (const k of ['pos', 'nrm', 'uv', 'idx', 'col']) o[k] = [...this[k]]; return o; }
}
// a limb: a polygon swept along points; rad[k]: a radius or [along `up`, across], 0 = a point
function spindle(part, pts, rad, sides, colF, { up = [0, 1, 0], phase = 0, cap = true } = {}) {
  const n = pts.length, rings = [], C = (k) => colF(k / (n - 1), pts[k]);
  for (let k = 0; k < n; k++) {
    const t = unit(sub(pts[Math.min(n - 1, k + 1)], pts[Math.max(0, k - 1)]));
    let u = sub(up, mul(t, dot(up, t))); if (len(u) < 1e-4) u = sub([1, 0, 0], mul(t, t[0])); u = unit(u); const b = cross(t, u);
    const r = typeof rad[k] === 'number' ? [rad[k], rad[k]] : rad[k];
    rings.push(r[0] <= 0 ? null : Array.from({ length: sides }, (_, i) => { const a = phase + (i / sides) * Math.PI * 2; return add(pts[k], add(mul(u, Math.cos(a) * r[0]), mul(b, Math.sin(a) * r[1]))); }));
  }
  for (let k = 0; k < n - 1; k++) {
    const A = rings[k], B = rings[k + 1], ref = mul(add(pts[k], pts[k + 1]), 0.5), cA = C(k), cB = C(k + 1);
    for (let i = 0; i < sides; i++) {
      const i2 = (i + 1) % sides;
      if (A && B) part.quad(A[i], A[i2], B[i2], B[i], cA, cA, cB, cB, ref);
      else if (A) part.tri(A[i], A[i2], pts[k + 1], cA, cA, cB, ref);
      else if (B) part.tri(pts[k], B[i2], B[i], cA, cB, cB, ref);
    }
  }
  if (cap && rings[0]) for (let i = 0; i < sides; i++) part.tri(pts[0], rings[0][i], rings[0][(i + 1) % sides], C(0), C(0), C(0), pts[1]);
  if (cap && rings[n - 1]) for (let i = 0; i < sides; i++) part.tri(pts[n - 1], rings[n - 1][i], rings[n - 1][(i + 1) % sides], C(n - 1), C(n - 1), C(n - 1), pts[n - 2]);
  return part;
}
const cone = (part, a, b, r, sides, ca, cb = ca, up) => spindle(part, [a, b], [r, 0], sides, (t) => mix(ca, cb, t), up ? { up } : {});
// a plate with thickness: P(i, j) its outer face, inside(i, j) the point it is thick towards, t how thick
function plate(part, nu, nv, P, inside, t, colTop, colUnder) {
  const T = [], U = [], id = (i, j) => j * (nu + 1) + i;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = P(i, j); T.push(p); U.push(add(p, mul(unit(sub(inside(i, j), p)), t))); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const q = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)], ref = mul(q.reduce((s, k) => add(s, inside(k % (nu + 1), Math.floor(k / (nu + 1)))), [0, 0, 0]), 0.25);
    part.quad(...q.map((k) => T[k]), ...q.map((k) => colTop(k % (nu + 1), Math.floor(k / (nu + 1)))), ref);
    part.quad(...q.map((k) => U[k]), colUnder, colUnder, colUnder, colUnder, ref, true);
  }
  const edge = (a, b, ci, cj) => { // the rim between two neighbours on the border, looking away from the cell beside it
    const q = [id(ci, cj), id(ci + 1, cj), id(ci + 1, cj + 1), id(ci, cj + 1)], ref = mul(q.reduce((s, k) => add(add(s, T[k]), U[k]), [0, 0, 0]), 1 / 8);
    const ca = mix(colTop(a % (nu + 1), Math.floor(a / (nu + 1))), colUnder, 0.25), cb = mix(colTop(b % (nu + 1), Math.floor(b / (nu + 1))), colUnder, 0.25);
    part.quad(T[a], T[b], U[b], U[a], ca, cb, cb, ca, ref);
  };
  for (let i = 0; i < nu; i++) { edge(id(i, 0), id(i + 1, 0), i, 0); edge(id(i, nv), id(i + 1, nv), i, nv - 1); }
  for (let j = 0; j < nv; j++) { edge(id(0, j), id(0, j + 1), 0, j); edge(id(nu, j), id(nu, j + 1), nu - 1, j); }
  return part;
}

// ------------------------------------------------------------------ the body's measures
const YC = 0.33; // the height of the line the back's arch is drawn round
const line = (pts) => (z) => { if (z >= pts[0][0]) return pts[0][1]; for (let k = 1; k < pts.length; k++) if (z >= pts[k][0]) { const t = (z - pts[k][0]) / (pts[k - 1][0] - pts[k][0]); return lerp(pts[k][1], pts[k - 1][1], t * t * (3 - 2 * t)); } return pts[pts.length - 1][1]; };
const HT = line([[0.46, 0.12], [0.4, 0.15], [0.15, 0.31], [-0.12, 0.4], [-0.45, 0.31], [-0.7, 0.14], [-0.86, 0.03], [-1.1, 0.0]]); // the back's height over that line, by z
const HW = line([[0.46, 0.15], [0.4, 0.17], [0.15, 0.27], [-0.15, 0.31], [-0.45, 0.29], [-0.7, 0.19], [-0.86, 0.05], [-1.1, 0.012]]); // and its half width
const SAC = { c: [0, 0.33, -0.34], r: [0.33, 0.27, 0.4] }; // the gem belly

const joints = [], W = {};
function joint(name, parent, at) { const j = { name, parent, w: at, parts: [] }; W[name] = at; joints.push(j); return j; }
const put = (j, part) => { j.parts.push(part.shift(mul(j.w, -1))); return part; };
const mirrored = (p) => p.map((v, k) => (k === 0 ? -v : v));

joint('gnawer', null, [0, 0, 0]);
const body = joint('body', 'gnawer', [0, 0.3, 0.18]);

// the thorax: the dark body the legs grow from
{
  const p = new Fp();
  spindle(p, [[0, 0.29, 0.46], [0, 0.275, 0.3], [0, 0.275, 0.1], [0, 0.29, -0.08]], [[0.1, 0.11], [0.155, 0.165], [0.17, 0.18], [0.14, 0.15]], 7, (t, q) => mix(NAVY, NAVY_D, noise3(q, 9)), { phase: Math.PI / 7 });
  put(body, p);
}

// ------------------------------------------------------------------ the shell: five plates, each over the next
const TH = 1.1, NU = 8, NV = 3; // how far round the back a plate reaches (rad from the top), its faces across and along
function shell(j, zf, zr, { chev = 0.22, spike = 0.26, lift = 0.042, keel = 0.03, th = TH } = {}) {
  const P = (i, jn) => {
    const a = (i / NU) * 2 - 1, s = jn / NV, tooth = i === 0 || i === NU ? 0.3 : i % 2 === 0 ? 1 : 0.15, se = s + s * s * (chev * (1 - Math.abs(a)) + spike * tooth);
    const z = lerp(zf, zr, se), up = 0.014 + 0.028 * Math.sin(Math.PI * Math.min(1, se) * 0.85) + lift * se * se, t = a * th; // (each plate swells in its middle like a leaf, its hind edge a little off the next)
    return [(HW(z) + up) * Math.sin(t), YC + (HT(z) + up) * Math.cos(t) + (i === NU / 2 ? keel * (0.3 + 0.7 * s) : 0) - 0.9 * Math.max(0, -0.72 - z), z]; // (behind the belly the tail's point hooks down)
  };
  const top = (i, jn) => {
    const a = (i / NU) * 2 - 1, s = jn / NV, p = P(i, jn), tip = jn === NV && i % 2 === 0;
    const edge = Math.max(smooth(0.5, 1, s), smooth(0.7, 1, Math.abs(a)) * 0.75);
    let c = mix(mix(TEAL, TEAL_D, smooth(0.3, 0.75, noise3(p, 7))), TAN, edge * 0.9);
    if (tip) c = mix(TAN, RUST, 0.3);
    return mul(c, lerp(0.74, 1, clamp(s * 2.5))); // darker where the plate before lies over it
  };
  const p = new Fp();
  plate(p, NU, NV, P, (i, jn) => [0, YC, P(i, jn)[2]], 0.036, top, mix(NAVY_D, RUST, 0.35));
  put(j, p);
}
const shellAt = (z) => [0, YC + HT(z), z];
const abdomen = joint('abdomen', 'body', [0, 0.32, 0.04]);
shell(joint('shell_1', 'body', shellAt(0.4)), 0.42, 0.12);
shell(joint('shell_2', 'body', shellAt(0.16)), 0.17, -0.19);
shell(joint('shell_3', 'abdomen', shellAt(-0.13)), -0.12, -0.45);
shell(joint('shell_4', 'abdomen', shellAt(-0.39)), -0.38, -0.65);
shell(joint('shell_5', 'abdomen', shellAt(-0.6)), -0.59, -0.77, { chev: 0.4, spike: 0.2, lift: 0.02 });

// ------------------------------------------------------------------ the gem belly: the one soft thing
{
  const p = new Part(1), nu = 16, nv = 9, { c, r } = SAC;
  const P = (i, j) => { const ph = (j / nv) * Math.PI, t = (i / nu) * Math.PI * 2; return [c[0] + r[0] * Math.sin(ph) * Math.sin(t), c[1] + r[1] * Math.sin(ph) * Math.cos(t), c[2] + r[2] * Math.cos(ph)]; };
  p.grid(nu, nv, P, (i, j) => [0.004 + 0.992 * (i / nu), 0.504 + 0.492 * (j / nv)], { N: (i, j) => { const q = sub(P(i, j), c); return [q[0] / r[0] ** 2, q[1] / r[1] ** 2, q[2] / r[2] ** 2]; } });
  p.faceOut(0, 0, c, false);
  put(abdomen, p);
}

// ------------------------------------------------------------------ the head
const head = joint('head', 'body', [0, 0.3, 0.42]);
{
  const AX = (s) => [0, lerp(0.32, 0.18, s ** 1.3), lerp(0.4, 0.82, s)], HWd = (s) => 0.155 * (1 - s) ** 0.8 + 0.014, HH = (s) => 0.12 * (1 - s) ** 0.9 + 0.022;
  const nu = 6, nv = 3, p = new Fp();
  const P = (i, j) => {
    const a = (i / nu) * 2 - 1, s0 = j / nv, tooth = i % 2 === 0 ? 1 : 0, s = j === 0 ? -0.05 - 0.13 * tooth : s0, sc = clamp(s), A = AX(sc), t = a * 1.3;
    const back = s < 0 ? -s : 0; // the crest behind the brow: back and up
    return [HWd(sc) * (1 + back) * Math.sin(t), A[1] + (HH(sc) + back * 0.35) * Math.cos(t) + (i === nu / 2 ? 0.02 * (1 - sc) : 0), 0.4 + 0.42 * s];
  };
  const top = (i, j) => { const a = (i / nu) * 2 - 1, s = j / nv, q = P(i, j), edge = Math.max(smooth(0.6, 1, Math.abs(a)) * 0.8, j === 0 ? 0.9 : 0, smooth(0.6, 1, s) * 0.6); return mix(mix(TEAL, TEAL_D, smooth(0.3, 0.75, noise3(q, 7))), TAN, edge); };
  plate(p, nu, nv, P, (i, j) => { const A = AX(clamp(j / nv)); return [0, A[1] - 0.02, P(i, j)[2]]; }, 0.02, top, mix(NAVY_D, RUST, 0.3));
  // the dark head under the shield
  spindle(p, [[0, 0.29, 0.34], AX(0.25), AX(0.55), AX(0.85)].map((q, k) => (k ? [q[0], q[1] - 0.025, q[2]] : q)), [[0.09, 0.11], ...[0.25, 0.55, 0.85].map((q) => [HH(q) * 0.78, HWd(q) * 0.74])], 6, (t, q) => mix(NAVY, NAVY_D, noise3(q, 9)), { phase: Math.PI / 6 });
  // eyes: two dark beads a side, under the shield's rim
  for (const sx of [1, -1]) for (const [x, y, z, r] of [0.3, 0.52].map((q, k) => [HWd(q) * 0.74 - 0.004, AX(q)[1] - 0.02, AX(q)[2], k ? 0.021 : 0.026])) spindle(p, [[sx * (x - 0.02), y, z], [sx * x, y, z], [sx * (x + 0.02), y - 0.004, z + 0.004]], [0, r, 0], 5, (t) => (t > 0.9 ? [150, 110, 60] : EYE));
  // the upper fangs and a row of small teeth
  for (const sx of [1, -1]) {
    spindle(p, [[sx * 0.036, 0.2, 0.69], [sx * 0.04, 0.12, 0.75], [sx * 0.03, 0.055, 0.745]], [0.022, 0.017, 0], 4, (t) => mix(TAN, BONE, clamp(t * 2)), { up: [0, 0, 1] });
  }
  put(head, p);
}
// the mandibles: each on its own joint, they open sideways
for (const sx of [1, -1]) {
  const j = joint('jaw_' + (sx > 0 ? 'l' : 'r'), 'head', [sx * 0.07, 0.2, 0.56]), p = new Fp();
  spindle(p, [[0.07, 0.2, 0.54], [0.135, 0.15, 0.66], [0.125, 0.09, 0.79], [0.07, 0.06, 0.85]], [0.03, 0.036, 0.024, 0], 5, (t) => (t < 0.4 ? mix(NAVY, TAN, t / 0.4) : mix(TAN, BONE, (t - 0.4) / 0.6)));
  if (sx < 0) p.mirrorX();
  put(j, p);
}
// the feelers: a long pair in two joints, a short pair in one
for (const sx of [1, -1]) {
  const s = sx > 0 ? 'l' : 'r', m = (q) => (sx > 0 ? q : mirrored(q)), feel = (t) => (t < 0.55 ? NAVY : mix(NAVY, ORANGE, (t - 0.55) / 0.3));
  const a1 = joint('feeler_' + s + '_1', 'head', m([0.1, 0.31, 0.46])), a2 = joint('feeler_' + s + '_2', 'feeler_' + s + '_1', m([0.2, 0.48, 0.6])), b1 = joint('feeler2_' + s, 'head', m([0.105, 0.285, 0.43]));
  let p = new Fp(); spindle(p, [[0.1, 0.31, 0.46], [0.16, 0.42, 0.52], [0.2, 0.48, 0.6]], [0.016, 0.014, 0.012], 4, () => NAVY); if (sx < 0) p.mirrorX(); put(a1, p);
  p = new Fp(); spindle(p, [[0.2, 0.48, 0.6], [0.245, 0.51, 0.7], [0.275, 0.5, 0.8], [0.29, 0.45, 0.9]], [0.013, 0.012, 0.011, 0.008], 4, (t) => (t < 0.3 ? NAVY : mix(NAVY, ORANGE, clamp((t - 0.3) / 0.4)))); if (sx < 0) p.mirrorX(); put(a2, p);
  p = new Fp(); spindle(p, [[0.105, 0.285, 0.43], [0.2, 0.37, 0.47], [0.265, 0.385, 0.55], [0.31, 0.35, 0.65]], [0.015, 0.013, 0.011, 0.007], 4, feel); if (sx < 0) p.mirrorX(); put(b1, p);
}

// ------------------------------------------------------------------ the hooked digging limbs: shoulder, blade, hook
for (const sx of [1, -1]) {
  const s = sx > 0 ? 'l' : 'r', m = (q) => (sx > 0 ? q : mirrored(q));
  const S = [0.14, 0.27, 0.38], E = [0.43, 0.41, 0.52], Wr = [0.47, 0.2, 0.86];
  const j1 = joint('claw_' + s + '_1', 'body', m(S)), j2 = joint('claw_' + s + '_2', 'claw_' + s + '_1', m(E)), j3 = joint('claw_' + s + '_3', 'claw_' + s + '_2', m(Wr));
  let p = new Fp(); spindle(p, [S, mul(add(S, E), 0.5), E], [0.055, 0.07, 0.06], 6, (t, q) => mix(NAVY, NAVY_D, noise3(q, 9))); if (sx < 0) p.mirrorX(); put(j1, p);
  // the blade: broad and thin, armoured, three teeth along its outer edge
  p = new Fp();
  const out = unit([1, 0.35, -0.1]), along = unit(sub(Wr, E)), wide = unit(cross(along, out)); // (wide: up and back, the blade's outer edge)
  const B = (t) => add(E, mul(sub(Wr, E), t));
  spindle(p, [B(-0.08), B(0.3), B(0.7), B(1.04)], [[0.05, 0.075], [0.075, 0.16], [0.07, 0.15], [0.05, 0.075]], 6, (t, q) => mix(mix(TEAL, TEAL_D, smooth(0.3, 0.75, noise3(q, 7))), TAN, smooth(0.45, 1, t) * 0.8), { up: out });
  for (const [t, h] of [[0.2, 0.12], [0.5, 0.14], [0.8, 0.11]]) { const b0 = add(B(t), mul(wide, 0.115)); cone(p, b0, add(b0, add(mul(wide, h), mul(along, -0.07))), 0.05, 4, TAN, mix(TAN, RUST, 0.4), out); }
  { const b0 = add(B(0.98), mul(wide, -0.05)); cone(p, b0, add(b0, add(mul(along, 0.15), mul(wide, -0.07))), 0.04, 4, TAN, BONE, out); } // a thumb beside the hook
  if (sx < 0) p.mirrorX(); put(j2, p);
  // the hook: dark horn, down to the ground
  p = new Fp(); spindle(p, [[0.467, 0.23, 0.82], [0.485, 0.13, 1.0], [0.455, 0.04, 1.08], [0.38, 0.0, 1.06]], [[0.068, 0.058], [0.056, 0.046], [0.034, 0.028], 0], 5, (t) => (t < 0.25 ? mix(TAN, HORN, t / 0.25) : HORN), { up: [1, 0, 0] }); if (sx < 0) p.mirrorX(); put(j3, p);
}

// ------------------------------------------------------------------ six legs: thigh, armoured shin, pointed foot
const LEGS = [ // hip, knee, ankle, tip (its left side)
  [[0.13, 0.25, 0.27], [0.38, 0.41, 0.36], [0.47, 0.17, 0.44], [0.5, 0, 0.47]],
  [[0.15, 0.25, 0.13], [0.5, 0.44, 0.09], [0.6, 0.18, 0.07], [0.63, 0, 0.06]],
  [[0.14, 0.25, 0.0], [0.54, 0.47, -0.24], [0.6, 0.19, -0.5], [0.62, 0, -0.58]],
];
for (const sx of [1, -1]) LEGS.forEach(([H, K, A, T], n) => {
  const s = 'leg_' + (sx > 0 ? 'l' : 'r') + (n + 1), m = (q) => (sx > 0 ? q : mirrored(q));
  const j1 = joint(s + '_1', 'body', m(H)), j2 = joint(s + '_2', s + '_1', m(K)), j3 = joint(s + '_3', s + '_2', m(A));
  const at = (a, b, t) => add(a, mul(sub(b, a), t));
  let p = new Fp(); spindle(p, [H, at(H, K, 0.5), at(H, K, 1.04)], [0.045, 0.054, 0.044], 5, (t, q) => mix(NAVY, NAVY_D, noise3(q, 9))); if (sx < 0) p.mirrorX(); put(j1, p);
  p = new Fp(); const kOut = unit(sub(K, at(H, A, 0.5)));
  spindle(p, [at(K, A, -0.12), at(K, A, 0.3), at(K, A, 1.05)], [[0.062, 0.05], [0.07, 0.054], [0.038, 0.032]], 5, (t, q) => mix(mix(TEAL, TEAL_D, smooth(0.3, 0.75, noise3(q, 7))), TAN, smooth(0.4, 1, t) * 0.7), { up: kOut });
  cone(p, add(K, mul(kOut, 0.02)), add(K, add(mul(kOut, 0.13), mul(unit(sub(K, A)), 0.06))), 0.044, 4, TAN, mix(TAN, RUST, 0.4), unit(sub(A, K))); // the knee's spike
  if (sx < 0) p.mirrorX(); put(j2, p);
  p = new Fp(); spindle(p, [at(A, T, -0.08), at(A, T, 0.5), T], [0.038, 0.026, 0], 4, (t) => (t < 0.3 ? mix(TAN, HORN, t / 0.3) : HORN)); if (sx < 0) p.mirrorX(); put(j3, p);
});

// ------------------------------------------------------------------ the pictures
const S = 1024, pal = new Palette(S);
{ // top half: speckles and pits, one and a half repeats each way; it multiplies the corners' colours
  const pn = (x, y, N) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, h = (a, b) => h3(((a % N) + N) % N, ((b % N) + N) % N, N); const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return lerp(lerp(h(ix, iy), h(ix + 1, iy), sx), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), sx), sy); };
  const pits = Array.from({ length: 46 }, (_, k) => [h3(k, 1, 7), h3(k, 2, 7), 0.006 + 0.016 * h3(k, 3, 7) ** 2, h3(k, 4, 7)]);
  for (let y = 0; y < S / 2; y++) for (let x = 0; x < S; x++) {
    const tu = ((x + 0.5) / S) * 1.5 % 1, tv = ((y + 0.5) / (S / 2)) * 1.5 % 1;
    let v = 236 + 26 * (pn(tu * 5, tv * 5, 5) - 0.5) + 14 * (pn(tu * 19, tv * 19, 19) - 0.5), c = [v, v, v * 0.985];
    const bl = smooth(0.62, 0.8, pn(tu * 3 + 9, tv * 3 + 4, 3)); c = mix(c, [214, 170, 130], bl * 0.45); // worn, sandy blotches
    for (const [px, py, r, kind] of pits) { let dx = Math.abs(tu - px), dy = Math.abs(tv - py); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = Math.hypot(dx, dy) / r; if (d < 1.5) c = d < 1 ? mix(kind > 0.4 ? [176, 128, 92] : [112, 120, 118], c, d * d * 0.6) : mix([252, 250, 240], c, (d - 1) * 2); }
    if (h3(x, y, 3) > 0.985) c = mul(c, 0.8);
    pal.put(x, y, c.map((q) => Math.min(255, q)));
  }
}
{ // bottom half: the belly, unrolled (across: round it, from the top; down: front to back). Veined amber with gems glowing through
  const Hh = S / 2, gems = [[0.25, 0.45, 0.062, 0.3], [0.205, 0.66, 0.036, 1.1], [0.315, 0.27, 0.03, 2], [0.33, 0.62, 0.028, 0.7], [0.19, 0.3, 0.022, 1.7], [0.5, 0.55, 0.03, 0.4]];
  const all = [...gems, ...gems.slice(0, 5).map(([u, v, r, a]) => [1 - u, v + 0.03, r * 0.92, a + 1])];
  const pn = (x, y) => { const N = 8, ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, h = (a, b) => h3(((a % N) + N) % N, b, 5); const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return lerp(lerp(h(ix, iy), h(ix + 1, iy), sx), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), sx), sy); };
  for (let y = 0; y < Hh; y++) for (let x = 0; x < S; x++) {
    const u = (x + 0.5) / S, v = (y + 0.5) / Hh, side = Math.sin(u * Math.PI * 2) ** 2 * Math.sin(v * Math.PI) ** 0.7; // brightest on the two flanks
    let c = mix([120, 62, 26], [214, 142, 54], 0.25 + 0.75 * side);
    const w = pn(u * 8 + 0.6 * pn(u * 16, v * 9), v * 5), vein = 1 - smooth(0.0, 0.035, Math.abs(w - 0.5)), w2 = pn(u * 16 + 3, v * 11 + 7), vein2 = 1 - smooth(0.0, 0.03, Math.abs(w2 - 0.5));
    c = mix(c, [96, 40, 22], Math.max(vein * 0.75, vein2 * 0.4));
    for (const [gu, gv, r, rot] of all) {
      const dx = (u - gu) * 1.7, dy = (v - gv) * 1.0, cs = Math.cos(rot), sn = Math.sin(rot), qx = dx * cs + dy * sn, qy = (-dx * sn + dy * cs) * 0.72;
      const d = Math.max(Math.abs(qx), Math.abs(qx) * 0.5 + Math.abs(qy) * 0.866) / r; // a six-sided crystal, longer one way
      c = mix(c, [255, 206, 84], 0.75 * Math.exp(-Math.max(0, d - 1) * 2.2)); // its light in the tissue round it
      if (d < 1) c = mix([255, 244, 150], [255, 214, 70], (qx * 0.6 + qy > 0 ? 0.55 : 0) + (Math.abs(qx) > r * 0.45 ? 0.3 : 0)); // its facets
    }
    pal.put(x, Hh + y, c);
  }
}

// ------------------------------------------------------------------ write it
const materials = [
  { name: 'chitin', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.58 } },
  { name: 'belly', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.32 }, ...(GAME ? {} : { emissiveTexture: { index: 0 } }), emissiveFactor: GAME ? [0, 0, 0] : [0.62, 0.62, 0.62] }, // (in the game the pictures are files beside the model: its side gives the belly its glow)
];
const out = () => joints.map((j) => ({ name: j.name, parent: j.parent, at: j.parent ? sub(j.w, W[j.parent]) : j.w, parts: j.parts }));
const tris = saveSoft({ name: 'gnawer', script: 'build-gnawer.mjs', joints: out(), materials, palette: pal, scale: SCALE, outDir, external: GAME });
console.log(`${joints.length} joints: ${joints.map((j) => j.name).join(' ')}`);
// nothing under the floor, the feet on it
{ let lo = [Infinity, '']; for (const j of joints) for (const p of j.parts) for (let k = 1; k < p.pos.length; k += 3) { const y = (p.pos[k] + j.w[1]) * SCALE; if (y < lo[0]) lo = [y, j.name]; } console.log(`lowest point ${lo[0].toFixed(3)} m (${lo[1]}); ${tris} triangles`); }

if (!GAME) {
  // the same beast at Roblin's built size, to stand beside his model (the game draws him 1.44 times bigger)
  saveSoft({ name: 'gnawer_small', script: 'build-gnawer.mjs', joints: out(), materials, palette: pal, scale: SCALE / 1.44, outDir });
  const NUM = Number(process.env.NUM || 246), base = { bg: 0xe9e2d2, ink: '#3a2e29', stand: 0.95, offset: [0, 0, -0.04] }, red = { standColor: 0x9c4a30, bg: 0x3a2420, ink: '#f0e0c8' };
  const far = { ...base, dist: 3.4, camY: 0.5, lookY: 0.26, pitch: 0.1 }, GD = 5.5, game = { ...base, ...red, pitch: 0, fov: 26, cam: { pos: [0, 0.3 + GD * Math.SQRT1_2, GD * Math.SQRT1_2], down: 45 } };
  let n = NUM; const N = (t) => n++ + ' ' + t;
  const views = {
    g1_turn: { w: 640, h: 470, views: [[N('front'), 0, far], [N('side'), Math.PI / 2, far], [N('back'), Math.PI, far], [N('three-quarter'), -0.65, far]] },
    g2_close: { w: 640, h: 470, views: [[N('from above'), 0, { ...base, order: 'XYZ', pitch: 1.4, dist: 3.6, camY: 0.3, lookY: 0.3 }], [N('head'), -0.55, { ...base, offset: [0, 0, -0.45], dist: 1.5, camY: 0.34, lookY: 0.2, pitch: 0.08 }], [N('belly and legs'), Math.PI / 2 + 0.5, { ...base, offset: [0, 0, 0.25], dist: 1.8, camY: 0.36, lookY: 0.24, pitch: 0.06 }], [N('from below'), -0.6, { ...base, stand: 0, dist: 3.2, camY: 0.3, lookY: 0.3, pitch: -0.45 }]] },
    g3_game: { w: 640, h: 470, views: [[N('game camera'), 0.6, game], [N('game camera, from behind'), Math.PI + 0.6, game], [N('beside Roblin (the game camera)'), 0.5, { ...game, glbs: ['assets/models/roblin.glb', 'tests/screens/gnawer/model/gnawer_small.glb'], stand: 1.3, move: { gnawer: [0.75, 0, 0.15] } }], [N('its faces'), -0.65, { ...far, wire: true, bg: 0x1c1c1e, ink: '#e8e4da', stand: 0 }]] },
    turn: { w: 640, h: 470, nums: [n, n + 1], labels: ['turning', 'turning, the game camera'], more: [far, game] },
  };
  fs.writeFileSync(path.join(outDir, 'views.json'), JSON.stringify(views, null, 1));
}
