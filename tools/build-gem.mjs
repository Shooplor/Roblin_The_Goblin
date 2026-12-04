// The gem: what a Gem Gnawer drops when it dies (the designer, 2026-12-03: "a collectible 3D gem ... It
// should glow and it should be an un-perfect form so you can create 5 variants that will randomly drop").
// The crystals seen through the Gnawer's belly in its concept (art-reference/enemy-concepts/
// gem-gnawer-organic-v2.png; yellow there, GREEN here: yellow was lost on the red planet), out of the belly: raw, broken, never the same twice.
//   node tools/build-gem.mjs            a study -> tests/screens/gem/model/
//   node tools/build-gem.mjs --game     -> assets/models/gem.glb (the five as parts gem_a .. gem_e, each on its own middle)
// HOW: every variant is one or more crystals, each the hull of a few points (a leaning column of five or
// six uneven sides, a tip off its middle, a broken foot, a corner knocked off), so every face is flat and
// every edge sharp, like the Gnawer's shell. THE GLOW is painted, not lit: one strip of colour from deep
// green to a pale, almost white green; each corner picks its place on it by how near the crystal's heart it is, and each
// face's middle is brighter than its corners, so a face reads as a window onto the light inside.
// Seeded: the same five every build. Each stands on y = 0 over its own middle.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Palette, Part, saveSoft, add, sub, mul, dot, cross, unit, len } from './lib/soft.mjs';
import { mulberry32 } from './lib/lowpoly.mjs';

const GAME = process.argv.includes('--game');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = GAME ? path.join(root, 'assets', 'models') : path.join(root, 'tests', 'screens', 'gem', 'model');
const SIZE = 1.3; // the numbers below -> metres: the five come to about 0.3-0.47 m high (the programmer's guess)
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ------------------------------------------------------------------ the strip of light
// (GREEN - the designer, 2026-12-03: amber "is too the same as with the environment of the planet")
const RAMP = [[0, [4, 84, 40]], [0.25, [10, 150, 62]], [0.5, [32, 222, 96]], [0.78, [130, 255, 150]], [1, [226, 255, 226]]];
const ramp = (u) => { for (let k = 1; k < RAMP.length; k++) if (u <= RAMP[k][0]) { const [a, ca] = RAMP[k - 1], [b, cb] = RAMP[k], t = (u - a) / (b - a); return ca.map((x, c) => x + (cb[c] - x) * t); } return RAMP[RAMP.length - 1][1]; };
const pal = new Palette(256).decal('glow', 0, 0, 256, 32, (u) => ramp(u));
const lightUv = (b) => pal.decalUv('glow', clamp(b, 0.02, 0.98), 0.5);

// ------------------------------------------------------------------ a hull's flat faces
// every plane through three of the points with all the others on one side is a face; the points lying
// in it, sorted round its middle, are its outline
function hullFaces(pts) {
  const faces = new Map(), E = 1e-5;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) for (let k = j + 1; k < pts.length; k++) {
    let n = cross(sub(pts[j], pts[i]), sub(pts[k], pts[i])); if (len(n) < 1e-9) continue; n = unit(n);
    const d = pts.map((p) => dot(n, sub(p, pts[i])));
    if (d.some((x) => x > E)) { if (d.some((x) => x < -E)) continue; n = mul(n, -1); }
    const on = d.map((x, m) => (Math.abs(x) <= E ? m : -1)).filter((m) => m >= 0), key = on.join(',');
    if (faces.has(key)) continue;
    const c = mul(on.reduce((s, m) => add(s, pts[m]), [0, 0, 0]), 1 / on.length), u = unit(sub(pts[on[0]], c)), w = cross(n, u);
    on.sort((a, b) => Math.atan2(dot(sub(pts[a], c), w), dot(sub(pts[a], c), u)) - Math.atan2(dot(sub(pts[b], c), w), dot(sub(pts[b], c), u)));
    faces.set(key, { n, ids: on, c });
  }
  return [...faces.values()];
}

// ------------------------------------------------------------------ one crystal
// foot: where it grows from; axis: the way it points; long, r: its length and thickness; sides; flat:
// squashed across (1 = round); tip, toe: how long its point and its broken foot are (of `long`); off: how far
// the tip sits off the middle (of r); waist: the foot's ring against the top's; chip: knock a corner off
function crystal(rnd, { foot = [0, 0, 0], axis = [0, 1, 0], long, r, sides = 6, flat = 0.8, tip = 0.3, toe = 0.16, off = 0.5, waist = 0.72, chip = true, ridge = false }) {
  const a = unit(axis); let u = cross(a, [0.3, 0.2, 1]); u = unit(u); const w = cross(a, u), turn = rnd() * 6.28;
  const ring = Array.from({ length: sides }, (_, i) => { const g = turn + ((i + (rnd() - 0.5) * 0.5) / sides) * Math.PI * 2, q = r * (0.82 + rnd() * 0.36); return add(mul(u, Math.cos(g) * q), mul(w, Math.sin(g) * q * flat)); });
  const at = (t, side = [0, 0, 0]) => add(add(foot, mul(a, t * long)), side);
  const lean = add(mul(u, (rnd() - 0.5) * r * 0.5), mul(w, (rnd() - 0.5) * r * 0.5)); // the top ring slid aside: the column leans in itself
  const lo = ring.map((p) => at(toe, mul(p, waist))), hi = ring.map((p) => at(1 - tip, add(p, lean)));
  const pts = [...lo];
  // a corner of the top knocked off: its point gives way to three, a little along each edge that met there (all still in the old faces' planes)
  const ci = chip ? Math.floor(rnd() * sides) : -1;
  hi.forEach((p, i) => { if (i !== ci) { pts.push(p); return; } const k = 0.3 + rnd() * 0.2; for (const q of [hi[(i + 1) % sides], hi[(i + sides - 1) % sides], lo[i]]) pts.push(add(p, mul(sub(q, p), q === lo[i] ? k * 0.7 : k))); });
  const g = rnd() * 6.28, side = add(lean, add(mul(u, Math.cos(g) * r * off), mul(w, Math.sin(g) * r * off * flat)));
  if (ridge) { const e = mul(unit(sub(ring[1], ring[0])), r * 0.42); pts.push(at(1, add(side, e)), at(0.93, sub(side, e))); } // a chisel's edge for a tip: it broke off
  else pts.push(at(1, side));
  const g2 = rnd() * 6.28; pts.push(at(0, add(mul(u, Math.cos(g2) * r * 0.3), mul(w, Math.sin(g2) * r * 0.3))), at(toe * 0.35, add(mul(u, -Math.cos(g2) * r * 0.45), mul(w, -Math.sin(g2) * r * 0.4)))); // the foot: broken out of the belly, two uneven points
  return pts;
}
// a lump of ore: points on a squashed ball, its underside broken off flat
function lump(rnd, { c, r, n = 13 }) {
  const pts = [];
  for (let k = 0; k < n; k++) { const y = 1 - (2 * (k + 0.5)) / n, q = Math.sqrt(1 - y * y), g = k * 2.4 + rnd() * 0.7, s = 0.8 + rnd() * 0.4; pts.push(add(c, [Math.cos(g) * q * r[0] * s, Math.max(y * r[1] * s, -r[1] * 0.55), Math.sin(g) * q * r[2] * s])); }
  return pts;
}

// ------------------------------------------------------------------ the five
const VARIANTS = [
  { name: 'gem_a', tag: 'A stub', make: (r) => [crystal(r, { long: 0.26, r: 0.085, axis: [0.1, 1, 0.05], sides: 6, off: 0.6, tip: 0.34 })] },
  { name: 'gem_b', tag: 'B shard', make: (r) => [crystal(r, { long: 0.36, r: 0.05, axis: [-0.16, 1, 0.08], sides: 5, flat: 0.7, tip: 0.26, toe: 0.2, off: 0.7 })] },
  { name: 'gem_c', tag: 'C twin', make: (r) => [crystal(r, { long: 0.3, r: 0.064, axis: [-0.12, 1, 0], sides: 6, tip: 0.3 }), crystal(r, { foot: [0.012, 0.03, 0.01], long: 0.2, r: 0.044, axis: [0.62, 1, 0.2], sides: 5, tip: 0.34, chip: false })] },
  { name: 'gem_d', tag: 'D cluster', make: (r) => [crystal(r, { long: 0.28, r: 0.052, axis: [0.05, 1, -0.1], sides: 6, tip: 0.28 }), crystal(r, { foot: [-0.01, 0.02, 0.015], long: 0.2, r: 0.042, axis: [-0.48, 1, 0.3], sides: 5, tip: 0.36, chip: false }), crystal(r, { foot: [0.015, 0.02, 0], long: 0.155, r: 0.04, axis: [0.5, 0.8, 0.55], sides: 5, tip: 0.4, chip: false, ridge: true })] },
  { name: 'gem_e', tag: 'E broken', make: (r) => [lump(r, { c: [0, 0.075, 0], r: [0.1, 0.085, 0.082] }), crystal(r, { foot: [0.02, 0.07, 0], long: 0.2, r: 0.046, axis: [0.35, 1, -0.2], sides: 5, tip: 0.3, toe: 0.3, ridge: true })] },
];

function build(v, k) {
  const rnd = mulberry32(7001 + k * 131), part = new Part(0); let faces = 0;
  const hulls = v.make(rnd).map((pts) => pts.map((p) => mul(p, SIZE)));
  // stand it on y = 0 over its own middle
  const all = hulls.flat(), lowY = Math.min(...all.map((p) => p[1])), mid = [0, 2].map((c) => (Math.min(...all.map((p) => p[c])) + Math.max(...all.map((p) => p[c]))) / 2);
  for (const pts of hulls) {
    for (const p of pts) { p[0] -= mid[0]; p[1] -= lowY; p[2] -= mid[1]; }
    const heart = mul(pts.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / pts.length), ds = pts.map((p) => len(sub(p, heart))), d0 = Math.min(...ds), d1 = Math.max(...ds);
    const glow = (p) => 0.1 + 0.42 * (1 - clamp((len(sub(p, heart)) - d0) / (d1 - d0 || 1))) ** 1.3; // the points far from the heart are the deep orange
    for (const f of hullFaces(pts)) {
      faces++;
      const j = 0.8 + 0.4 * rnd(), ring = f.ids.map((m) => pts[m]), b = ring.map((p) => glow(p) * j), bc = Math.min(1, (b.reduce((s, x) => s + x, 0) / b.length) * j + 0.3 + 0.15 * rnd());
      // a fan from the face's middle, which is the brightest
      for (let q = 0; q < ring.length; q++) {
        const q2 = (q + 1) % ring.length, P = [f.c, ring[q], ring[q2]], B = [bc, b[q], b[q2]];
        if (dot(cross(sub(P[1], P[0]), sub(P[2], P[0])), f.n) < 0) { [P[1], P[2]] = [P[2], P[1]]; [B[1], B[2]] = [B[2], B[1]]; }
        P.forEach((p, m) => { part.idx.push(part.pos.length / 3); part.pos.push(...p); part.nrm.push(...f.n); part.uv.push(...lightUv(B[m])); });
      }
    }
  }
  const size = [0, 1, 2].map((c) => Math.max(...all.map((p) => p[c])) - Math.min(...all.map((p) => p[c])));
  console.log(`${v.name} (${v.tag}): ${faces} faces, ${part.tris} triangles, ${size.map((x) => x.toFixed(2)).join(' x ')} m`);
  return part;
}
const parts = VARIANTS.map(build);

// ------------------------------------------------------------------ write it
// (in the game the picture is a file beside the model and its side gives the glow, as with the Gnawer's belly)
const materials = [{ name: 'gem', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.34 }, ...(GAME ? {} : { emissiveTexture: { index: 0 } }), emissiveFactor: GAME ? [0, 0, 0] : [1, 1, 1].map((x) => x * Number(process.env.GLOW || 0.8)) }];
const save = (name, joints, scale = 1) => saveSoft({ name, script: 'build-gem.mjs', joints, materials, palette: pal, scale, outDir, external: GAME });
if (GAME) save('gem', VARIANTS.map((v, k) => ({ name: v.name, parent: null, at: [0, 0, 0], parts: [parts[k]] })));
else {
  const GAP = 0.5, row = VARIANTS.map((v, k) => ({ name: v.name, parent: null, at: [(k - 2) * GAP, 0, 0], parts: [parts[k]] }));
  save('gem', row);
  save('gem_small', row, 1 / 1.44); // at Roblin's built size, to stand beside his model (the game draws him 1.44 times bigger)
  VARIANTS.forEach((v, k) => save(v.name, [{ name: v.name, parent: null, at: [0, 0, 0], parts: [parts[k]] }]));
  // the study's pictures (tools/render-study.mjs gem 1)
  const NUM = Number(process.env.NUM || 269); let n = NUM; const N = (t) => n++ + ' ' + t;
  const one = (v) => ({ glbs: [`tests/screens/gem/model/${v.name}.glb`] }), HOVER = [0, 0.07, 0];
  const bloom = { strength: 0.55, radius: 0.5, threshold: 0.72 };
  const light = { bg: 0xe9e2d2, ink: '#3a2e29', stand: 0.2, offset: HOVER, dist: 1.5, camY: 0.34, lookY: 0.26, pitch: 0.08 };
  const dark = { ...light, bg: 0x1a1210, ink: '#f0e0c8', standColor: 0x3a2a26, studio: 0.45, bloom };
  const GD = 2.0, red = { standColor: 0x9c4a30, bg: 0x3a2420, ink: '#f0e0c8' }, near = { ...red, stand: 0.3, offset: HOVER, pitch: 0, fov: 26, studio: 0.5, bloom, cam: { pos: [0, 0.22 + GD * Math.SQRT1_2, GD * Math.SQRT1_2], down: 45 } };
  const GF = 5.5, game = { ...red, stand: 1.4, pitch: 0, fov: 26, studio: 0.7, bloom, cam: { pos: [0, 0.3 + GF * Math.SQRT1_2, GF * Math.SQRT1_2], down: 45 } };
  const views = {
    g1_light: { w: 300, h: 400, views: VARIANTS.map((v) => [N(v.tag), 0.5, { ...light, ...one(v) }]) },
    g2_dark: { w: 300, h: 400, views: VARIANTS.map((v) => [N(v.tag + ', glowing'), -0.7, { ...dark, ...one(v) }]) },
    g3_game: { w: 520, h: 420, views: [[N('all five, the game camera, close'), 0, { ...near, stand: 1.3, offset: [0, 0.07, 0.15], cam: { pos: [0, 0.2 + 4.6 * Math.SQRT1_2, 4.6 * Math.SQRT1_2], down: 45 } }], [N('beside Roblin (the game camera)'), 0.4, { ...game, glbs: ['assets/models/roblin.glb', 'tests/screens/gem/model/gem_small.glb'], move: Object.fromEntries(VARIANTS.map((v, k) => [v.name, [(k - 2) * 0.42, 0.05, 0.75 - Math.abs(k - 2) * 0.12]])) }], [N('their faces'), 0.3, { ...light, stand: 0, wire: true, bg: 0x1c1c1e, ink: '#e8e4da', dist: 5.6, camY: 0.5, lookY: 0.2 }]] },
    turn: { w: 260, h: 360, nums: [n, n + 1], labels: ['turning', 'turning, the game camera'], more: [dark, near], row: VARIANTS.map((v) => ({ tag: v.tag, ...one(v) })) },
  };
  fs.writeFileSync(path.join(outDir, 'views.json'), JSON.stringify(views, null, 1));
}
