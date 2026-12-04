// The scrap card crate: the box the upgrade cards come out of after a wave (the designer, 2026-12-03, with
// art-reference/card-concepts/scrap-card-crate-v2-emblem.png and its notes: "these cards should come out of some box
// which is 3D modeled in the same setting").
//   node tools/build-crate.mjs            a study -> tests/screens/crate/model/
//   node tools/build-crate.mjs --game     -> assets/models/crate.glb + crate_texture.png
// SIZED ROUND THE REAL CARD (tools/build-card.mjs: 1 wide, 1.4 high), as the notes ask, not round the concept's
// little scale picture: three cards stand upright in its rack, their backs to the front, and the lid shuts over
// them. It stands on y = 0 over its middle, its front to +z.
// PARTS: crate (the root) > crate_body (shell, feet, handles, patch plate, rack, the hinges' barrels),
// crate_lid (its joint is the hinges' axis at the back: turn it about X by -LID_OPEN and it stands open behind
// the cards' way out), crate_latch (its joint is its pin under the rim: turn it about X by LATCH_OPEN and it
// hangs down, clear of the lid), crate_light (the amber lamp on the lid's catch: material `glow`), slot_0 .. slot_2
// (empty: where the three cards stand in the rack, their backs to the front - hang a card model on each; the clip
// `release` moves them).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Palette, Part, saveSoft, blob, capsule, tubeAlong } from './lib/soft.mjs';
import { vnoise } from './lib/lowpoly.mjs';
import { clamp, sstep, mix, steel, inGob } from './lib/scrap.mjs';

const GAME = process.argv.includes('--game');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = GAME ? path.join(root, 'assets', 'models') : path.join(root, 'tests', 'screens', 'crate', 'model');

// ------------------------------------------------------------------ the measures (in card widths)
const HW = 1.1, HD = 0.8, R = 0.16;        // half its width, half its depth, its corners' roundness (seen from above)
const FOOT = 0.1, RIM = 1.15, SEAM = 0.012; // the body: from its feet's height to its rim; the gap under the lid
const TOP = 1.75, WALL = 0.09, FLOOR = 0.2; // the lid's top; how thick the walls are; the padded floor inside
const CEIL = 1.66;                          // the lid's inside (a card standing on the rack ends at RACK + 1.4)
const RACK = 0.22, SLOTS = [-0.24, 0, 0.24]; // where a card's foot stands, and the three cards' places front to back
const TRIM = 0.035;                         // how far the reinforcing bands stand out
const LID_AT = [0, RIM + SEAM / 2, -(HD + 0.05)], LID_OPEN = 1.92; // the hinges' axis; 110 degrees
const LATCH_AT = [0, 0.97, HD + 0.07], LATCH_OPEN = 2.95;
const YMAX = 1.8;

// the outline seen from above, and the way along it (for the walls' picture)
const K = 6, PER = [];
[[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], c) => { for (let k = 0; k <= K; k++) { const a = (c + k / K) * (Math.PI / 2); PER.push({ c: [sx * (HW - R), sy * (HD - R)], d: [Math.cos(a), Math.sin(a)] }); } });
const NP = PER.length;
const at = (i, inset, y) => { const q = PER[i % NP]; return [q.c[0] + q.d[0] * (R - inset), y, -(q.c[1] + q.d[1] * (R - inset))]; }; // (the outline's own "up" is the crate's back)
const ALONG = [0]; for (let i = 1; i <= NP; i++) { const a = at(i - 1, 0, 0), b = at(i, 0, 0); ALONG.push(ALONG[i - 1] + Math.hypot(b[0] - a[0], b[2] - a[2])); }
const PERIM = ALONG[NP], CORNERS = [0, 1, 2, 3].map((c) => (ALONG[c * (K + 1)] + ALONG[c * (K + 1) + K]) / 2);
const FRONT0 = ALONG[2 * (K + 1) + K]; // where the front's flat side begins (its left end); x there is -(HW - R)

// ------------------------------------------------------------------ the painted picture
const BANDS = [[FOOT + 0.06, 0.33], [1.0, RIM], [RIM + SEAM, 1.32], [1.6, TOP]]; // the reinforcing bands' heights
function paintWall(u, v) {
  const s = u * PERIM, y = v * YMAX;
  const inBand = BANDS.some(([a, b]) => y >= a && y <= b), dBand = Math.min(...BANDS.flatMap(([a, b]) => [Math.abs(y - a), Math.abs(y - b)]));
  const dc = Math.min(...CORNERS.map((c) => Math.min(Math.abs(s - c), PERIM - Math.abs(s - c)))), plate = dc < 0.27 && (y < 0.62 || y > RIM + SEAM), dPlate = Math.min(Math.abs(dc - 0.27), y < 0.62 ? Math.abs(y - 0.62) : 9);
  let c = steel(s, y, Math.min(dBand, dPlate) * 0.3, inBand || plate ? 0.34 : -0.04);
  if (inBand || plate) c = c.map((k) => k * 0.86); // the bands and corner plates: darker, rustier steel
  if (!inBand && !plate) c = c.map((k) => k * (0.72 + 0.28 * sstep(0, 0.03, Math.min(dBand, dPlate)))); // a painted shadow under what stands out
  const xf = s - FRONT0 - (HW - R); // on the front: x
  if (s > FRONT0 && Math.abs(xf - 0.6) < 0.27 && y > 0.42 && y < 0.56 && ((((xf + y * 0.8) * 9) % 1) + 1) % 1 < 0.52) c = mix([214, 150, 42], c, sstep(0.55, 0.8, vnoise(s * 40, y * 40) * 0.75 + vnoise(s * 140, y * 140) * 0.35));
  return c;
}
const LIDW = HW + TRIM, LIDD = HD + TRIM; // the lid's picture lies over it from above, its bands included
const sdTop = (x, z) => { const qx = Math.abs(x) - (HW - R), qz = Math.abs(z) - (HD - R); return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - R; };
function paintLid(u, v) {
  const x = (u * 2 - 1) * LIDW, z = (v * 2 - 1) * LIDD, d = -sdTop(x, z), frame = 0.16;
  const gusset = Math.abs(x) - (HW - 0.52) + Math.abs(z) - (HD - 0.52) - 0.52, corner = gusset > 0; // a three-cornered plate in each corner
  if (d < frame || corner) return steel(x + 3, z, Math.min(Math.abs(d - frame), Math.abs(gusset)) * 0.3, 0.34).map((k) => k * 0.86);
  const n1 = vnoise(x * 7, z * 7 + 9), n2 = vnoise(x * 46, z * 46), n3 = vnoise(x * 150, z * 150);
  let c = mix([46, 41, 40], [60, 53, 50], n1).map((k) => k - 8 * n3);
  c = mix([20, 16, 16], c, sstep(0, 0.03, Math.min(d - frame, -gusset)));
  const worn = sstep(0.72, 0.9, n2 * 0.75 + n3 * 0.35);
  if (inGob(16 + x * 32, 13 + (z + 0.14) * 32)) c = mix(mix([226, 206, 166], [200, 178, 138], n1), c, worn * 0.85); // the head, a card's width wide, its crown to the back
  if (z > 0.4 && z < 0.5 && Math.abs(x) < 0.46 && ((((x + z * 0.75) * 9) % 1) + 1) % 1 < 0.52) c = mix([214, 150, 42], c, worn);
  return c;
}
const paintPlate = (u, v) => { const n = vnoise(u * 6, v * 4), f = vnoise(u * 40, v * 30), e = Math.min(u, v, 1 - u, 1 - v); return mix(mix([168, 146, 128], [132, 112, 98], n * 0.6 + f * 0.4), [124, 70, 42], (1 - sstep(0, 0.12, e)) * 0.7 * f + (vnoise(u * 90, v * 8) > 0.82 ? -0.12 : 0)); };

const pal = new Palette(2048)
  .colour('pad', [38, 34, 34]).colour('padHi', [72, 64, 60]).colour('rim', [112, 70, 48]).colour('brass', [150, 112, 82]).colour('brassDk', [100, 72, 54]).colour('foot', [66, 48, 42]).colour('rivet', [142, 98, 68]).colour('dark', [24, 20, 20]).colour('under', [52, 44, 42])
  .decal('wall', 0, 300, 1900, 460, paintWall).decal('lid', 0, 800, 580, 430, paintLid).decal('plate', 600, 800, 220, 130, paintPlate);
const wallUv = (i, p) => pal.decalUv('wall', clamp(ALONG[i] / PERIM, 0.001, 0.999), clamp(p[1] / YMAX, 0.001, 0.999));
const lidUv = (p) => pal.decalUv('lid', clamp((p[0] / LIDW + 1) / 2, 0.002, 0.998), clamp((p[2] / LIDD + 1) / 2, 0.002, 0.998));

// ------------------------------------------------------------------ the shapes
// a band all the way round: profile [[inset from the outline, height]], going up the outside (its faces look out);
// its two ends meet at a seam of their own, so the walls' picture is not smeared across it
const band = (part, prof, uv) => part.grid(NP, prof.length - 1, (i, j) => at(i, prof[j][0], prof[j][1]), (i, j, p) => uv(i, p));
const fan = (part, inset, y, uv, up) => part.grid(NP, 1, (i, j) => (j ? at(i, inset, y) : [0, y, 0]), (i, j, p) => uv(i, p), { closedU: true, N: () => [0, up ? 1 : -1, 0], flip: up });
const box = (part, c, half, col, more = {}) => blob(part, c, half, col, { e: 0.3, ey: 0.3, nu: 12, nv: 6, ...more });
const rivet = (part, p, r = 0.034) => blob(part, p, [r, r, r], pal.uv('rivet'), { nu: 8, nv: 4 });
const cell = (name) => () => pal.uv(name);

const body = new Part(0);
fan(body, 0.06, FOOT, cell('under'), false);
band(body, [[0.06, FOOT], [0, FOOT + 0.06], [-TRIM, FOOT + 0.08], [-TRIM, 0.3], [0, 0.33], [0, 1.0], [-TRIM, 1.02], [-TRIM, RIM - 0.02], [-TRIM + 0.015, RIM]], wallUv);
band(body, [[-TRIM + 0.015, RIM], [WALL - 0.02, RIM]], cell('rim')); // (the rims' flat tops: one colour - the walls' picture has no room for them)
band(body, [[WALL - 0.02, RIM], [WALL, RIM - 0.02], [WALL, FLOOR]], cell('pad'));
fan(body, WALL, FLOOR, cell('pad'), true);
for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(body, [sx * 0.8, 0.07, sz * 0.52], [0.2, 0.08, 0.18], pal.uv('foot'));
// the rack: a pad either side of the cards, low bars between them (a card stands in each gap, on RACK)
for (const sx of [-1, 1]) box(body, [sx * 0.79, 0.6, 0], [0.22, 0.42, HD - WALL - 0.02], pal.uv('padHi'), { e: 0.25 });
box(body, [0, FLOOR, 0], [0.6, RACK - FLOOR, HD - WALL - 0.02], pal.uv('padHi'), { e: 0.2 });
for (const z of [-0.36, -0.12, 0.12, 0.36]) box(body, [0, RACK + 0.07, z], [0.58, 0.09, 0.05], pal.uv('pad'), { e: 0.35 });
// the handles: a rounded frame on each side, dark inside
for (const sx of [-1, 1]) {
  const pts = [], ups = [], hw = 0.27, hh = 0.11, r = 0.08;
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([a, b], c) => { for (let k = 0; k < 4; k++) { const g = (c + k / 3) * (Math.PI / 2); pts.push([sx * (HW + 0.02), 0.7 + b * (hh - r) + Math.sin(g) * r, a * (hw - r) + Math.cos(g) * r]); ups.push([sx, 0, 0]); } });
  tubeAlong(body, pts, ups, [0.04, 0.04], pal.uv('brass'), { nu: 8, closed: true });
  box(body, [sx * HW, 0.7, 0], [0.03, hh, hw], pal.uv('dark'));
}
// the patch plate on the front, riveted
box(body, [-0.62, 0.62, HD + 0.008], [0.27, 0.16, 0.02], null, { e: 0.2, uv: (i, j, p) => pal.decalUv('plate', clamp(p[0] / 0.54 + 0.5, 0.03, 0.97), clamp(0.5 - p[1] / 0.32, 0.03, 0.97)) });
for (const [x, y] of [[-0.84, 0.74], [-0.4, 0.74], [-0.84, 0.5], [-0.4, 0.5]]) rivet(body, [x, y, HD + 0.026], 0.022);
// rivets on the corner plates, front and back
for (const sz of [-1, 1]) for (const sx of [-1, 1]) for (const y of [0.2, 0.5, 1.08]) rivet(body, [sx * (HW - R - 0.02), y, sz * (HD + (y < 0.33 || y > 1 ? TRIM : 0) - 0.006)]);
// the hinges' barrels and their leaves on the body; the latch's pin
for (const sx of [-1, 1]) {
  capsule(body, [sx * 0.38, LID_AT[1], LID_AT[2]], [sx * 0.62, LID_AT[1], LID_AT[2]], 0.045, pal.uv('brass'), { nu: 10, nv: 6 });
  box(body, [sx * 0.5, 1.07, -(HD + TRIM + 0.01)], [0.11, 0.075, 0.02], pal.uv('brassDk'));
}
capsule(body, [-0.19, LATCH_AT[1], LATCH_AT[2]], [0.19, LATCH_AT[1], LATCH_AT[2]], 0.04, pal.uv('brassDk'), { nu: 10, nv: 6 });

const lid = new Part(0);
fan(lid, WALL, CEIL, cell('pad'), false);
band(lid, [[WALL, CEIL], [WALL, RIM + SEAM + 0.02], [WALL - 0.02, RIM + SEAM]], cell('pad'));
band(lid, [[WALL - 0.02, RIM + SEAM], [-TRIM + 0.015, RIM + SEAM]], cell('rim'));
band(lid, [[-TRIM + 0.015, RIM + SEAM], [-TRIM, RIM + SEAM + 0.02], [-TRIM, 1.3], [0, 1.32], [0, 1.6], [-TRIM, 1.62], [-TRIM, 1.7]], wallUv);
band(lid, [[-TRIM, 1.7], [0.03, TOP], [0.14, TOP], [0.16, TOP - 0.015]], (i, p) => lidUv(p));
fan(lid, 0.16, TOP - 0.015, (i, p) => lidUv(p), true);
for (const x of [-0.64, 0, 0.64]) box(lid, [x, CEIL, 0], [0.28, 0.03, HD - WALL - 0.08], pal.uv('padHi'), { e: 0.4 }); // three cushions in the lid
for (const sx of [-1, 1]) for (const sz of [-1, 1]) rivet(lid, [sx * (HW - 0.13), TOP - 0.004, sz * (HD - 0.13)], 0.04);
for (const sz of [-1, 1]) for (const sx of [-1, 1]) rivet(lid, [sx * (HW - R - 0.02), 1.24, sz * (HD + TRIM - 0.006)]);
for (const sx of [-1, 1]) box(lid, [sx * 0.5, 1.25, -(HD + TRIM + 0.01)], [0.11, 0.075, 0.02], pal.uv('brassDk'));
box(lid, [0, 1.36, HD + TRIM + 0.02], [0.2, 0.09, 0.055], pal.uv('brass')); // the catch the latch closes under
const light = new Part(1);
box(light, [0, 1.385, HD + TRIM + 0.066], [0.1, 0.026, 0.02], [0.5, 0.5]);
// the latch: a flap up from its pin to under the catch
const latch = new Part(0);
box(latch, [0, LATCH_AT[1] + 0.15, LATCH_AT[2] + 0.005], [0.15, 0.143, 0.022], null, { e: 0.25, uv: (i, j, p) => pal.decalUv('plate', clamp(p[0] / 0.3 + 0.5, 0.05, 0.95), clamp(0.5 - p[1] / 0.29, 0.05, 0.95)) });
for (const sx of [-1, 1]) rivet(latch, [sx * 0.09, LATCH_AT[1] + 0.21, LATCH_AT[2] + 0.024], 0.022);
for (const [p, o] of [[lid, LID_AT], [light, LID_AT], [latch, LATCH_AT]]) p.shift(o.map((k) => -k));

// ------------------------------------------------------------------ how it moves (the shape approved 2026-12-03; every number the programmer's)
// release - the notes' order: the latch folds down, the lid swings back and stays behind the cards' way, the three
// cards rise out of the rack one after another, then fan out into a row in front, turning over to their faces.
// The cards turn together (always side by side, never through each other). The game holds it at its 12 poses a second.
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, over = (t, k = 1.2) => { t = clamp(t); return 1 + (k + 1) * (t - 1) ** 3 + k * (t - 1) ** 2; };
const REL = { latch: 0.22, lid: [0.18, 0.42], rise: [0.44, 0.07, 0.4, 1.75], fan: [0.95, 0.55], row: { x: 1.3, y: 3.2, z: 0.75 }, turns: 3, takes: 1.75 };
const release = (t) => {
  const f = ease((t - REL.fan[0]) / REL.fan[1]), since = t - REL.fan[0] - REL.fan[1], settle = since > 0 ? 0.05 * Math.sin(since * 22) * Math.exp(-since * 9) : 0;
  const hop = t > 0.5 && t < 0.72 ? Math.sin(((t - 0.5) / 0.22) * Math.PI) : 0, squash = t < 0.2 ? Math.sin((t / 0.2) * Math.PI) : 0;
  const pose = { crate: { p: [0, 0.04 * hop, 0], s: [1 + 0.02 * squash, 1 - 0.04 * squash + 0.03 * hop, 1 + 0.02 * squash] }, crate_latch: { r: [LATCH_OPEN * over(t / REL.latch, 0.8), 0, 0] }, crate_lid: { r: [-LID_OPEN * over((t - REL.lid[0]) / REL.lid[1]), 0, 0] } };
  SLOTS.forEach((z, k) => {
    const u = ease((t - REL.rise[0] - REL.rise[1] * k) / REL.rise[2]), y0 = RACK + 0.7;
    pose['slot_' + k] = { p: [(k - 1) * REL.row.x * f, REL.rise[3] * u + (REL.row.y - y0 - REL.rise[3]) * f + 0.25 * Math.sin(f * Math.PI) + settle, (REL.row.z - z) * f], r: [0, -Math.PI * REL.turns * f, 0] };
  });
  return pose;
};
const CLIPS = [{ name: 'release', duration: REL.takes, fps: 30, pose: release }];

// ------------------------------------------------------------------ write it
const materials = [
  { name: 'crate', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0.1, roughnessFactor: 0.64 } },
  { name: 'glow', pbrMetallicRoughness: { baseColorFactor: [0.95, 0.55, 0.1, 1], metallicFactor: 0, roughnessFactor: 1 }, emissiveFactor: [1, 0.5, 0.06] },
];
const tris = saveSoft({ name: 'crate', script: 'build-crate.mjs', materials, palette: pal, scale: 1, outDir, external: GAME, joints: [
  { name: 'crate', parent: null, at: [0, 0, 0], parts: [] }, { name: 'crate_body', parent: 'crate', at: [0, 0, 0], parts: [body] },
  { name: 'crate_lid', parent: 'crate', at: LID_AT, parts: [lid] }, { name: 'crate_light', parent: 'crate_lid', at: [0, 0, 0], parts: [light] },
  { name: 'crate_latch', parent: 'crate', at: LATCH_AT, parts: [latch] },
  ...SLOTS.map((z, k) => ({ name: 'slot_' + k, parent: 'crate', at: [0, RACK + 0.7, z], rot: [0, Math.PI, 0], parts: [] }))], clips: CLIPS });

// (for the game the painted picture is shrunk to a 1280 px JPEG beside the model: the single-file build has little room left)
if (GAME) { const png = path.join(outDir, 'crate_texture.png'); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-vf', 'scale=1280:1280:flags=area', '-q:v', '3', path.join(outDir, 'crate_texture.jpg')]); fs.rmSync(png); }

// ------------------------------------------------------------------ the study's views (with the real card: build it first)
if (!GAME) {
  const NUM = Number(process.env.NUM || 316); let n = NUM; const N = (t) => n++ + ' ' + t;
  const CARD = 'tests/screens/card/model/card.glb', cardTex = { print: 'tests/screens/card/model/print_chitin_guard.png', art: 'tests/screens/card/model/art_chitin_guard.png' };
  const card = (at, rot = [0, Math.PI, 0], to = 'crate') => ({ glb: CARD, node: 'card', to, at, rot, hide: ['card_glow', 'card_check'] });
  const open = { crate_lid: [-LID_OPEN, 0, 0], crate_latch: [LATCH_OPEN, 0, 0] };
  const stored = SLOTS.map((z, k) => card([0, 0, 0], [0, 0, 0], 'slot_' + k));
  const out = [card([-0.8, 2.75, 0.05], [0, Math.PI, -0.3]), card([0, 3.0, 0], [0, Math.PI, 0]), card([0.8, 2.75, 0.05], [0, Math.PI, 0.3])];
  const base = { stand: 2.1, dist: 9.5, camY: 2.6, lookY: 0.85, pitch: 0, tex: cardTex };
  const flat = { ...base, stand: 0, camY: 0.9, lookY: 0.9, dist: 9 };
  const views = {
    k1_views: { w: 560, h: 520, views: [[N('closed'), -0.6, base], [N('open, three cards in the rack'), -0.6, { ...base, rot: open, attach: stored }], [N('the cards out'), -0.6, { ...base, rot: open, attach: out, dist: 13.5, camY: 3.4, lookY: 1.7 }]] },
    k2_sides: { w: 420, h: 400, views: [[N('front'), 0, flat], [N('side'), Math.PI / 2, flat], [N('back'), Math.PI, flat], [N('top'), 0, { ...flat, pitch: Math.PI / 2, order: 'XYZ', camY: 0, lookY: 0 }]] },
    k3_close: { w: 560, h: 520, views: [[N('inside: the rack'), -0.35, { ...base, rot: open, dist: 7, camY: 4.2, lookY: 0.9 }], [N('a card beside it (shut, it holds three)'), 0, { ...flat, dist: 10, attach: [card([2, 0.7, 0], [0, 0, 0])], lookX: 0.5, offset: [0, 0, 0] }], [N('the hinges, from behind'), Math.PI - 0.5, { ...base, stand: 0, dist: 7.5, camY: 2.4, lookY: 0.75 }], [N('its faces'), -0.6, { ...base, rot: open, wire: true, bg: 0x1c1c1e, ink: '#e8e4da', stand: 0 }]] },
    turn: { w: 480, h: 480, nums: [n], labels: ['turning'], more: [base], row: [{ tag: 'closed' }, { tag: 'open', rot: open, attach: stored }] },
  };
  // the clip's GIFs: node tools/render-study.mjs crate 1 --clips (front, side, from above in front)
  const D = 13;
  fs.writeFileSync(path.join(outDir, 'clips.json'), JSON.stringify([{ num: Number(process.env.CLIPNUM || 328), name: 'release', duration: REL.takes, loop: false, slow: 3, more: { tex: cardTex, attach: stored, stand: 2.1, dist: 15, camY: 2.4, lookY: 2.0, pitch: 0 }, third: { cam: { pos: [0, 2.0 + D * Math.SQRT1_2, D * Math.SQRT1_2], down: 45 } } }], null, 1));
  fs.writeFileSync(path.join(outDir, 'views.json'), JSON.stringify(views, null, 1));
  console.log(`${tris} triangles; pictures ${NUM}-${n}: SHOTS=${Object.keys(views).filter((k) => k !== 'turn').join(',')} node tools/render-study.mjs crate 1 --gif`);
}
