// The upgrade card: what comes up after a wave, three to choose from (the designer, 2026-12-03, with
// output/card-concepts/art-direction-and-prompts-v1.txt and its two pictures: "make 3D models for the cards that
// will be easily replaceable in terms of art ... the 3D model of the card remains the same").
//   node tools/build-card.mjs            a study -> tests/screens/card/model/ (the model, three stand-in cards' pictures)
//   node tools/build-card.mjs --game     -> assets/models/card.glb + card_texture.png
// ONE MODEL FOR EVERY CARD. What changes from card to card is two flat pictures, each on a material of its own:
//   material `art`   - the illustration's window (part card_art). Its picture fills it corner to corner: 4:3
//                      (ART_PX), nothing else on it. A new card = a new picture, the model untouched.
//   material `print` - everything printed: the dark face, the title, the description, the category badge's and
//                      the tag's colour, sign and word (parts card_print, card_badge, card_tag). ONE picture over
//                      the card's whole front (PRINT_PX); the game will draw it (sharp, any language), the
//                      study's are drawn here in a browser page.
// What never changes is material `card` (the painted steel, the screws, the tape, the back with the goblin's
// head and the hazard stripe: card_texture.png) and `glow` (the amber outline of a card in focus).
// Sizes are the art direction's: 1 wide, 1.4 high, about 0.03 thick. It stands in x-y, its middle at 0, its
// front to +z.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { Palette, Part, saveSoft, blob, rotX, rotZ, mm } from './lib/soft.mjs';
import { vnoise } from './lib/lowpoly.mjs';

const GAME = process.argv.includes('--game');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = GAME ? path.join(root, 'assets', 'models') : path.join(root, 'tests', 'screens', 'card', 'model');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((x, k) => x + (b[k] - x) * t);

// ------------------------------------------------------------------ the measures
const HW = 0.5, HH = 0.7, R = 0.09;       // half the width, half the height, the corners' roundness
const RIM = 0.06;                          // how wide the steel frame is
const ZB = -0.015, ZF = 0.004, ZT = 0.016; // the back, the printed face (sunk into the frame), the frame's top
const ART = { x0: -0.44, x1: 0.44, y0: -0.35, y1: 0.31 };  // the illustration's window: 0.88 x 0.66 = 4:3
const BADGE = { c: [0, 0.555], w: 0.5, h: 0.1, cut: 0.03 }; // the category's badge
const TAG = { c: [0, -0.57], w: 0.4, h: 0.08, cut: 0.025 };  // PASSIVE / ACTIVE
const PRINT_PX = [1000, 1400], ART_PX = [880, 660];
const printUv = (p) => [p[0] + 0.5, (HH - p[1]) / (2 * HH)]; // the print's picture lies over the card's whole front
const artUv = (p) => [(p[0] - ART.x0) / (ART.x1 - ART.x0), (ART.y1 - p[1]) / (ART.y1 - ART.y0)];

// ------------------------------------------------------------------ the painted picture (material `card`)
const sdCard = (x, y) => { const qx = Math.abs(x) - (HW - R), qy = Math.abs(y) - (HH - R); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - R; };
// painted steel: blue-grey, rusting from its edges, a few scratches (the art direction: wear on the perimeter only)
function steel(x, y, edge) {
  const n1 = vnoise(x * 9 + 3, y * 9), n2 = vnoise(x * 38 + 7, y * 38), n3 = vnoise(x * 130, y * 130);
  let c = mix([88, 108, 130], [112, 134, 156], n1).map((v) => v - 14 * n3);
  const r = sstep(0, 0.2, (1 - sstep(0, 0.014, edge)) * 0.55 + n2 * 0.62 + n1 * 0.22 - 0.74);
  if (vnoise((x + y) * 170, (x - y) * 7) > 0.8) c = c.map((v) => v + 20);
  return mix(c, mix([190, 100, 44], [108, 56, 34], n3 * 0.6 + n2 * 0.4), r);
}
const SCREWS = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => [sx * (HW - R + (R - RIM / 2) * Math.SQRT1_2), sy * (HH - R + (R - RIM / 2) * Math.SQRT1_2)]);
const SCREW_R = 0.016;
const FRONT_SCREWS = SCREWS.slice(1); // (the top right corner's is under the tape, as in the concept)
const shadeScrews = (c, x, y, list = SCREWS) => { for (const s of list) { const d = Math.hypot(x - s[0], y - s[1]); if (d < SCREW_R + 0.01) return mix(c, [40, 26, 20], 0.7 * (1 - sstep(SCREW_R, SCREW_R + 0.01, d))); } return c; };
function paintFront(u, v) {
  const x = u - 0.5, y = HH - v * 2 * HH, d = -sdCard(x, y);
  return shadeScrews(steel(x, y, Math.min(Math.abs(d), Math.abs(d - RIM))), x, y, FRONT_SCREWS);
}
// the goblin's head: the game's own (the skill point's: --gob in src/styles.css), its outline and its two eyes
const bez = (a, b, c, d, n = 8) => Array.from({ length: n }, (_, k) => { const t = (k + 1) / n, s = 1 - t; return [0, 1].map((q) => s * s * s * a[q] + 3 * s * s * t * b[q] + 3 * s * t * t * c[q] + t * t * t * d[q]); });
const GOB = [
  [[16, 2.5], ...bez([16, 2.5], [12.5, 2.5], [9.8, 4.6], [9, 7.8]), [0.5, 3.5], [7.4, 14], ...bez([7.4, 14], [8.4, 17.6], [11.6, 20.6], [14.4, 23.2]), [16, 25], [17.6, 23.2], ...bez([17.6, 23.2], [20.4, 20.6], [23.6, 17.6], [24.6, 14]), [31.5, 3.5], [23, 7.8], ...bez([23, 7.8], [22.2, 4.6], [19.5, 2.5], [16, 2.5])],
  [[10, 11.2], [14.8, 13], [14.2, 15.6], ...bez([14.2, 15.6], [12.2, 15.6], [10.4, 14], [10, 11.2])],
  [[22, 11.2], [17.2, 13], [17.8, 15.6], ...bez([17.8, 15.6], [19.8, 15.6], [21.6, 14], [22, 11.2])],
];
const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const inGob = (gx, gy) => GOB.reduce((s, P) => s !== inPoly(P, gx, gy), false);
const EMBLEM = { w: 0.66, y: 0.1 }; // the head's width on the back and its middle's height
function paintBack(u, v) {
  const x = u - 0.5, y = HH - v * 2 * HH, d = -sdCard(x, y); // (u runs to the right of someone looking at the back)
  const frame = 0.055;
  if (d < frame) return shadeScrews(steel(x + 5, y, Math.min(Math.abs(d), Math.abs(d - frame))), x, y);
  const n1 = vnoise(x * 7, y * 7 + 9), n2 = vnoise(x * 46, y * 46), n3 = vnoise(x * 150, y * 150);
  let c = mix([46, 41, 40], [60, 53, 50], n1).map((k) => k - 8 * n3);
  c = mix([20, 16, 16], c, sstep(frame, frame + 0.012, d)); // the panel lies a little deeper than its frame: a painted shadow
  const worn = sstep(0.74, 0.9, n2 * 0.75 + n3 * 0.35);
  const gx = 16 + (x / EMBLEM.w) * 32, gy = 13 - ((y - EMBLEM.y) / EMBLEM.w) * 32;
  if (inGob(gx, gy)) c = mix(mix([226, 206, 166], [200, 178, 138], n1), c, worn * 0.85);
  if (y > -0.51 && y < -0.42 && Math.abs(x) < 0.36 && ((((x + y * 0.75) * 11) % 1) + 1) % 1 < 0.52) c = mix([214, 150, 42], c, worn);
  return c;
}
const paintPaper = (u, v) => { const n = vnoise(u * 5, v * 3), f = vnoise(u * 30, v * 22), e = Math.min(u, v, 1 - u, 1 - v); return mix([226, 208, 170], [192, 168, 126], n * 0.6 + f * 0.25).map((k) => k * (0.82 + 0.18 * sstep(0, 0.12, e)) - (Math.abs(((u * 3.2 + v * 0.7) % 1) - 0.5) < 0.012 ? 26 : 0)); };
const segD = (p, a, b) => { const ab = [b[0] - a[0], b[1] - a[1]], t = clamp(((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2)); return Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t); };
const paintCheck = (u, v) => { const tick = Math.min(segD([u, v], [0.27, 0.52], [0.43, 0.68]), segD([u, v], [0.43, 0.68], [0.74, 0.33])); return tick < 0.07 ? [34, 26, 22] : mix([246, 176, 54], [214, 140, 36], vnoise(u * 6, v * 6)); };

const DEC = { front: [300, 0, 700, 980], back: [1010, 0, 700, 980], paper: [0, 1024, 200, 110], check: [0, 1150, 128, 128] };
const pal = new Palette(2048)
  .colour('screw', [128, 88, 60]).colour('slot', [40, 30, 26]).colour('check', [196, 124, 30])
  .decal('front', ...DEC.front, paintFront).decal('back', ...DEC.back, paintBack).decal('paper', ...DEC.paper, paintPaper).decal('check', ...DEC.check, paintCheck);
const frontUv = (p) => pal.decalUv('front', clamp(p[0] + 0.5, 0.002, 0.998), clamp((HH - p[1]) / (2 * HH), 0.002, 0.998));
const backUv = (p) => pal.decalUv('back', clamp(0.5 - p[0], 0.002, 0.998), clamp((HH - p[1]) / (2 * HH), 0.002, 0.998));

// ------------------------------------------------------------------ the shapes
// the card's outline, counter-clockwise seen from the front: four corners of K steps (the straight sides are
// the steps between one corner's last point and the next one's first)
const K = 8, PER = [];
[[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], c) => { for (let k = 0; k <= K; k++) { const a = (c + k / K) * (Math.PI / 2); PER.push({ c: [sx * (HW - R), sy * (HH - R)], d: [Math.cos(a), Math.sin(a)] }); } });
const NP = PER.length, at = (i, inset, z) => { const q = PER[i % NP]; return [q.c[0] + q.d[0] * (R - inset), q.c[1] + q.d[1] * (R - inset), z]; };
// a band all the way round: profile [[inset from the outline, z, the normal's part outwards, its part to the front]]
// from the back round the outside to the front. Without normals given, the band is one soft surface.
function band(part, prof, uv, soft = false) {
  part.grid(NP, prof.length - 1, (i, j) => at(i, prof[j][0], prof[j][1]), (i, j, p) => uv(p), { closedU: true, N: soft ? null : (i, j) => { const d = PER[i % NP].d; return [d[0] * prof[j][2], d[1] * prof[j][2], prof[j][3]]; } });
}
const flatRect = (part, x0, x1, y0, y1, z, uv) => part.grid(1, 1, (i, j) => [x0 + (x1 - x0) * i, y0 + (y1 - y0) * j, z], (i, j, p) => uv(p), { N: () => [0, 0, 1] });
// a flat badge with cut corners standing on the face: each side flat, its top edge softened
function plate(part, { c, w, h, cut }, z0, z1, bev, uv, back = false) {
  const o = [[w / 2, -h / 2 + cut], [w / 2, h / 2 - cut], [w / 2 - cut, h / 2], [-w / 2 + cut, h / 2], [-w / 2, h / 2 - cut], [-w / 2, -h / 2 + cut], [-w / 2 + cut, -h / 2], [w / 2 - cut, -h / 2]];
  const P = (q, k) => [c[0] + q[0] * k[0], c[1] + q[1] * k[1]], one = [1, 1], inn = [(w - 2 * bev) / w, (h - 2 * bev) / h];
  const top = o.map((q) => [...P(q, inn), z1]), uvIn = (i) => uv(top[i]); // the sides take the top's colour at its edge
  o.forEach((q, k) => { const k2 = (k + 1) % o.length, rows = [[one, z0], [one, z1 - bev], [inn, z1]]; part.grid(1, 2, (i, j) => [...P(i ? o[k2] : q, rows[j][0]), rows[j][1]], (i) => uvIn(i ? k2 : k)); });
  part.grid(o.length, 1, (i, j) => (j ? top[i % o.length] : [c[0], c[1], z1]), (i, j, p) => uv(p), { closedU: true, N: () => [0, 0, 1], flip: true });
  if (back) part.grid(o.length, 1, (i, j) => (j ? [...P(o[i % o.length], one), z0] : [c[0], c[1], z0]), (i) => uvIn(i % o.length), { closedU: true, N: () => [0, 0, -1] });
}

// the back shell: the flat back and its soft edge up to the side
const back = new Part(0);
back.grid(NP, 1, (i, j) => (j ? at(i, 0.008, ZB) : [0, 0, ZB]), (i, j, p) => backUv(p), { closedU: true, N: () => [0, 0, -1] });
// the frame: side, a broad bevel, the flat top, the inner wall down to the face; four screws; the tape
const frame = new Part(0);
band(frame, [[0.008, ZB, 0, -1], [0, ZB + 0.007, 1, 0], [0, ZT - 0.01, 1, 0], [0.012, ZT, 0, 1], [RIM - 0.01, ZT, 0, 1], [RIM, ZT - 0.006, -0.7, 0.7], [RIM, ZF, -1, 0]], frontUv);
FRONT_SCREWS.forEach((s, k) => {
  blob(frame, [s[0], s[1], ZT - 0.0005], [SCREW_R, SCREW_R, 0.0052], pal.uv('screw'), { nu: 14, nv: 8 });
  blob(frame, [s[0], s[1], ZT + 0.0036], [SCREW_R * 0.78, 0.0024, 0.0022], pal.uv('slot'), { e: 0.35, nu: 8, nv: 4, M: rotZ(0.5 + k * 1.9) });
});
// (the tape lies on the frame's flat top by the top right corner, its end past the card's edge, as in the concept)
blob(frame, [0.425, 0.64, ZT + 0.0012], [0.082, 0.0016, 0.036], null, { e: 0.22, nu: 20, nv: 6, M: mm(rotZ(-0.62), rotX(Math.PI / 2)), uv: (i, j, p) => pal.decalUv('paper', clamp(p[0] / 0.164 + 0.5, 0.03, 0.97), clamp(p[2] / 0.072 + 0.5, 0.05, 0.95)) });
// the printed face: above and below the illustration's window (the window is a hole in it: nothing lies on anything)
const print = new Part(1);
flatRect(print, -0.45, 0.45, ART.y1, 0.65, ZF, printUv);
flatRect(print, -0.45, 0.45, -0.65, ART.y0, ZF, printUv);
const art = new Part(2);
flatRect(art, ART.x0, ART.x1, ART.y0, ART.y1, ZF, artUv);
const badge = new Part(1), tag = new Part(1);
plate(badge, BADGE, ZF - 0.002, ZT - 0.002, 0.006, printUv);
plate(tag, TAG, ZF - 0.002, ZT - 0.004, 0.005, printUv);
// in focus: an amber tube round the card's edge (the game shows it, and lifts the card: never the glow alone)
const glow = new Part(3);
band(glow, [[0.004, ZB + 0.002], [-0.012, ZB + 0.003], [-0.024, -0.004], [-0.012, 0.005], [0.004, 0.006]], () => [0.5, 0.5], true);
// chosen: a badge with a tick at the bottom's middle, over the edge
const check = new Part(0);
const CHECK = { c: [0, -HH], w: 0.15, h: 0.15, cut: 0.045 };
plate(check, CHECK, ZB - 0.004, ZT + 0.008, 0.012, (p) => pal.decalUv('check', clamp((p[0] - CHECK.c[0]) / CHECK.w + 0.5, 0.02, 0.98), clamp(0.5 - (p[1] - CHECK.c[1]) / CHECK.h, 0.02, 0.98)), true);

// ------------------------------------------------------------------ write it
const materials = [
  { name: 'card', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0.1, roughnessFactor: 0.62 } },
  { name: 'print', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.8 } },
  { name: 'art', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.8 } },
  { name: 'glow', pbrMetallicRoughness: { baseColorFactor: [0.9, 0.5, 0.1, 1], metallicFactor: 0, roughnessFactor: 1 }, emissiveFactor: [0.85, 0.4, 0.05] },
];
const child = (name, part, at = [0, 0, 0]) => ({ name, parent: 'card', at, parts: [part] });
check.shift([0, HH, 0]); // the tick's badge grows from its own middle (its joint is there)

// ------------------------------------------------------------------ how it moves (the shape approved 2026-12-03; every number the programmer's)
// deal: it comes up from below with its back to us and turns round; focus: it lifts towards us and its edge lights;
// hover: it rocks while in focus (a loop, from focus's last pose); choose: from focus, a squeeze, a punch, the tick pops;
// drop: one not chosen tips back and falls away. The game holds them at its 12 poses a second.
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, over = (t) => { t = clamp(t); return 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; }; // (over: past its end and back)
const GONE = [0.001, 0.001, 0.001], S = (k) => [k, k, k], TAU = Math.PI * 2;
const FOCUS = { up: 0.05, near: 0.14, big: 1.07, lean: -0.03 };
const pose = (card, glowS, checkS) => ({ card, card_glow: { s: glowS }, card_check: { s: checkS } });
const CLIPS = [
  { name: 'deal', duration: 0.6, fps: 30, pose: (t) => { const k = over(t / 0.45), w = t > 0.45 ? 0.035 * Math.sin(((t - 0.45) / 0.15) * TAU) * (1 - (t - 0.45) / 0.15) : 0.12 * Math.sin((t / 0.45) * TAU) * (1 - t / 0.45); return pose({ p: [0, -1.7 * (1 - k), 0], r: [0, Math.PI * (1 - ease(t / 0.4)), w], s: S(0.75 + 0.25 * k) }, GONE, GONE); } },
  { name: 'focus', duration: 0.25, fps: 30, pose: (t) => { const u = over(t / 0.2); return pose({ p: [0, FOCUS.up * u, FOCUS.near * u], r: [0, 0, FOCUS.lean * u], s: S(1 + (FOCUS.big - 1) * u) }, t <= 0 ? GONE : S(0.975 + 0.025 * clamp(u)), GONE); } },
  { name: 'hover', duration: 1.6, fps: 30, loop: true, pose: (t) => { const a = (t / 1.6) * TAU; return pose({ p: [0, FOCUS.up + 0.02 * Math.sin(a), FOCUS.near], r: [0, 0.1 * Math.sin(a), FOCUS.lean + 0.025 * Math.sin(a + 1) - 0.025 * Math.sin(1)], s: S(FOCUS.big) }, S(1), GONE); } },
  { name: 'choose', duration: 0.5, fps: 30, pose: (t) => { const s = t < 0.1 ? FOCUS.big - 0.11 * ease(t / 0.1) : t < 0.3 ? 0.96 + 0.2 * over((t - 0.1) / 0.2) : 1.16 - 0.06 * ease((t - 0.3) / 0.2); return pose({ p: [0, FOCUS.up, FOCUS.near], r: [0, 0, FOCUS.lean * (1 - ease(t / 0.3)) + 0.05 * Math.sin(clamp((t - 0.1) / 0.25) * Math.PI)], s: S(s) }, S(1), t < 0.18 ? GONE : S(Math.max(0.001, over((t - 0.18) / 0.2)))); } },
  { name: 'drop', duration: 0.45, fps: 30, pose: (t) => { const e = (t / 0.45) ** 2; return pose({ p: [0, -1.9 * e, 0], r: [0.8 * e, 0, 0.35 * e], s: S(1 - 0.25 * e) }, GONE, GONE); } },
];
const tris = saveSoft({ name: 'card', script: 'build-card.mjs', materials, palette: pal, scale: 1, outDir, external: GAME, joints: [{ name: 'card', parent: null, at: [0, 0, 0], parts: [] }, child('card_back', back), child('card_frame', frame), child('card_print', print), child('card_art', art), child('card_badge', badge), child('card_tag', tag), child('card_glow', glow), child('card_check', check, [0, -HH, 0])], clips: CLIPS });
console.log(`the pictures a card brings: print ${PRINT_PX.join(' x ')} px over the whole front, art ${ART_PX.join(' x ')} px (4:3)`);

// ------------------------------------------------------------------ the study: three stand-in cards and the views
// (the concept's three; their words and effects are the concept's placeholders, their pictures cut out of it)
if (!GAME) {
  const AMBER = '#d98a1e', TEAL = '#1f9c96', OLIVE = '#6f8a34';
  const ICON = { weapon: '<path d="M4 10h14a8 8 0 0 1 0 16H4z"/><rect x="0" y="12" width="2.5" height="3"/><rect x="0" y="21" width="2.5" height="3"/>', defense: '<path d="M14 2 26 6v10c0 8-5 14-12 17C7 30 2 24 2 16V6z"/>', ability: '<path d="M2 4h7l8 14-8 14H2l8-14zM15 4h7l8 14-8 14h-7l8-14z"/>' };
  const CARDS = [
    { id: 'hot_shot', cat: 'weapon', col: AMBER, title: 'HOT SHOT', text: '+20% weapon damage', tag: 'PASSIVE', crop: [103, 320, 437, 328] },
    { id: 'chitin_guard', cat: 'defense', col: TEAL, title: 'CHITIN GUARD', text: 'Take 15% less damage', tag: 'PASSIVE', crop: [612, 316, 446, 334] },
    { id: 'scrap_dash', cat: 'ability', col: OLIVE, title: 'SCRAP DASH', text: 'Dash through enemies<br>Cooldown: 6s', tag: 'ACTIVE', crop: [1130, 318, 440, 330] },
  ];
  const px = (y) => Math.round((HH - y) * 1000), bx = (b) => `left:${Math.round((b.c[0] - b.w / 2 + 0.5) * 1000)}px;top:${px(b.c[1] + b.h / 2)}px;width:${Math.round(b.w * 1000)}px;height:${Math.round(b.h * 1000)}px`;
  const cutPath = (b) => { const cx = (b.cut / b.w) * 100, cy = (b.cut / b.h) * 100; return `clip-path:polygon(${cx}% 0,${100 - cx}% 0,100% ${cy}%,100% ${100 - cy}%,${100 - cx}% 100%,${cx}% 100%,0 ${100 - cy}%,0 ${cy}%)`; };
  const printHtml = (c) => `<div id="print_${c.id}" class="print">
    <div class="tab" style="${bx(BADGE)};${cutPath(BADGE)};background:linear-gradient(${c.col},color-mix(in srgb,${c.col},#000 22%));font-size:50px"><svg viewBox="0 0 32 36" width="54" height="60" fill="#f4ead2">${ICON[c.cat]}</svg>${c.cat.toUpperCase()}</div>
    <div class="title" style="top:${px(0.49)}px;height:${px(ART.y1) - px(0.49)}px;font-size:${c.title.length > 9 ? 96 : 112}px">${c.title}</div>
    <div class="hole" style="top:${px(ART.y1)}px;height:${px(ART.y0) - px(ART.y1)}px"></div>
    <div class="text" style="top:${px(ART.y0)}px;height:${px(TAG.c[1] + TAG.h / 2) - px(ART.y0)}px"><span>${c.text}</span></div>
    <div class="tab" style="${bx(TAG)};${cutPath(TAG)};background:linear-gradient(${c.col},color-mix(in srgb,${c.col},#000 22%));font-size:44px;color:#221a16;text-shadow:none">${c.tag}</div></div>`;
  const concept = fs.readFileSync(path.join(root, 'output', 'card-concepts', 'upgrade-selection-v1.png')).toString('base64');
  const html = `<link href="https://fonts.googleapis.com/css2?family=Black+Ops+One&display=swap" rel="stylesheet"><style>
    body { margin: 0; background: #000; } .print { position: relative; width: ${PRINT_PX[0]}px; height: ${PRINT_PX[1]}px; overflow: hidden; background: linear-gradient(#2e2a29, #262221); font-family: 'Black Ops One', Impact, sans-serif; color: #f0e4c8; }
    .print > div { position: absolute; left: 0; width: 100%; display: flex; align-items: center; justify-content: center; text-align: center; }
    .tab { gap: 22px; letter-spacing: 0.06em; text-shadow: 0 4px 0 rgba(0,0,0,0.45); }
    .title { letter-spacing: 0.02em; text-shadow: 0 6px 0 rgba(0,0,0,0.6); border-bottom: 3px solid rgba(240,228,200,0.22); box-sizing: border-box; white-space: nowrap; }
    .hole { background: #000; } .text { font: 700 54px/1.25 'Trebuchet MS', Verdana, sans-serif; border-top: 3px solid rgba(240,228,200,0.22); box-sizing: border-box; }
    .art { width: ${ART_PX[0]}px; height: ${ART_PX[1]}px; overflow: hidden; position: relative; } .art img { position: absolute; transform-origin: 0 0; }
  </style>${CARDS.map(printHtml).join('')}${CARDS.map((c) => `<div class="art" id="art_${c.id}"><img src="data:image/png;base64,${concept}" style="transform: scale(${ART_PX[0] / c.crop[2]}) translate(${-c.crop[0]}px, ${-c.crop[1]}px)"></div>`).join('')}`;
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ channel: 'msedge' }), page = await browser.newPage({ viewport: { width: 1000, height: 1400 } });
  await page.setContent(html, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300);
  for (const c of CARDS) for (const k of ['print', 'art']) await page.locator(`#${k}_${c.id}`).screenshot({ path: path.join(outDir, `${k}_${c.id}.png`) });
  await browser.close();

  const NUM = Number(process.env.NUM || 292); let n = NUM; const N = (t) => n++ + ' ' + t;
  const tex = (c) => ({ print: `tests/screens/card/model/print_${c.id}.png`, art: `tests/screens/card/model/art_${c.id}.png` });
  const UP = 0.8, idle = ['card_glow', 'card_check'];
  const base = { bg: 0x2a1c1a, ink: '#f0e0c8', stand: 0, offset: [0, UP, 0], camY: UP, lookY: UP, dist: 4.3, pitch: 0, tex: tex(CARDS[0]), hide: idle };
  const bloom = { strength: 0.22, radius: 0.4, threshold: 0.85 };
  const views = {
    c1_sides: { w: 400, h: 560, views: [[N('front'), 0, base], [N('back (the same for every card)'), Math.PI, base], [N('side'), Math.PI / 2, base], [N('three-quarter'), -0.6, { ...base, pitch: 0.12 }]] },
    c2_three: { w: 420, h: 580, views: CARDS.map((c) => [N('the same model: ' + c.title), 0, { ...base, dist: 4, tex: tex(c) }]) },
    c3_parts: { w: 560, h: 560, views: [
      [N('its layers apart'), -0.85, { ...base, bg: 0xe9e2d2, ink: '#3a2e29', dist: 4.7, pitch: 0.1, tex: tex(CARDS[1]), move: { card_back: [0, 0, -0.34], card_print: [0, 0, 0.3], card_art: [0, 0, 0.3], card_badge: [0, 0, 0.6], card_tag: [0, 0, 0.6] } }],
      [N('corner: tape, screw, badge'), -0.5, { ...base, dist: 1.5, camY: UP + 0.5, lookY: UP + 0.5, lookX: 0.2, pitch: 0.2 }],
      [N('its faces'), -0.6, { ...base, wire: true, hide: [], bg: 0x1c1c1e, ink: '#e8e4da', pitch: 0.12 }]] },
    c4_states: { w: 420, h: 600, views: [[N('idle'), 0, { ...base, tex: tex(CARDS[1]) }], [N('in focus: lifted, amber edge'), 0, { ...base, tex: tex(CARDS[1]), hide: ['card_check'], dist: 4, bloom }], [N('chosen: the tick'), 0, { ...base, tex: tex(CARDS[1]), hide: [], dist: 4, bloom }]] },
    turn: { w: 420, h: 560, nums: [n], labels: ['turning'], more: [{ ...base, pitch: 0.08 }] },
  };
  // the clips' GIFs: node tools/render-study.mjs card 1 --clips (front, side, from above)
  const CN = Number(process.env.CLIPNUM || 306), cm = { ...base, tex: tex(CARDS[1]), hide: [], dist: 7, bloom: undefined };
  fs.writeFileSync(path.join(outDir, 'clips.json'), JSON.stringify([['deal', 3], ['focus', 4], ['hover', 0], ['choose', 3], ['drop', 3]].map(([name, slow], k) => { const c = CLIPS.find((q) => q.name === name); return { num: CN + k * 2, name, duration: c.duration, loop: !!c.loop, ...(slow ? { slow } : {}), more: cm }; }), null, 1));
  fs.writeFileSync(path.join(outDir, 'views.json'), JSON.stringify(views, null, 1));
  console.log(`${tris} triangles; pictures ${NUM}-${n}: SHOTS=${Object.keys(views).filter((k) => k !== 'turn').join(',')} node tools/render-study.mjs card 1 --gif`);
}
