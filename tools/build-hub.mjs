// The hub: Roblin's home in the wreck (the designer's concept, 2026-12-02:
// art-reference/environment-concepts/roblin-ship-interior-v1.png, "Home among the scrap"): one room - a
// workbench on the left, the cockpit at the back, the engine in its alcove, a hammock and a locker on
// the right, a camp stove, the door and the crates at the front.
// PHASE 3: PAINTED DETAIL AND WEAR (the shapes and the colours were approved 2026-12-02). Pictures painted in
// code and stuck on (hazard stripes, the drawings, the screens, the window's sky, the rug); wear laid over
// every colour (rust through the paint, grime towards the floor, stains) and a scratched, speckled grain on
// the metal and a weave on the cloth; boot prints, puddles and floor marks as flat shapes. PHASE 4 (2026-12-02): THE LIGHTS AND GLOWS. What
// glows (screens, lamps, vents, buttons, the window) is drawn from pictures that have a second, glowing
// picture (hub_glow.png: black where nothing shines); the room's lamps are a list (hub_lights.json: where,
// what colour, how strong, how far) that whoever shows the room turns into lights.
// Usage: node tools/build-hub.mjs           a study -> tests/screens/hub/model/ (built at Roblin's
//                                           built size, so his model stands in it for scale)
//        node tools/build-hub.mjs --game    -> assets/models/ (in the game's metres; its pictures as files beside it,
//                                           its lamps into src/world/hubLights.data.js)
// Then: NUM=112 node tools/render-study.mjs hub 1 --gif
// Measures are the game's metres (Roblin stands 1.8 m): x right, y up, z towards the camera.
// Every thing is its own named part (the game will find the workbench, the chair ... by name).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Palette, Part, blob, lathe, tubeAlong, ring, saveSoft, add, sub, mul, dot, cross, unit, lerp, mv, mm, rotX, rotY, rotZ } from './lib/soft.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME = process.argv.includes('--game');
const ROBLIN = 1.44; // CONFIG.player.scale: he is built 1.25 m and drawn this much bigger
const SCALE = GAME ? 1 : 1 / ROBLIN;
const outDir = GAME ? path.join(root, 'assets', 'models') : path.join(root, 'tests', 'screens', 'hub', 'model');

// ------------------------------------------------------------------ the clay
const pal = new Palette(1024); // (its lower half holds the painted pictures)
// the concept's colours: rust and blue-grey paint on the hull, pale bulkheads, yellow for what is handled, olive
// for his kit, teal screens, amber lamps (all the programmer's reading of the picture)
const COLOURS = {
  base: [56, 46, 44], floor: [100, 86, 76], plate: [78, 70, 66], rust: [124, 84, 60], rustDark: [84, 56, 44], rail: [100, 102, 110], bulk: [150, 132, 112],
  steel: [124, 120, 116], steelBlue: [104, 112, 128], paleSteel: [168, 160, 146], darkMetal: [60, 56, 58], lightMetal: [176, 172, 164], copper: [158, 84, 54],
  yellow: [216, 160, 44], red: [154, 62, 48], redDark: [108, 46, 40], blue: [84, 106, 136], olive: [116, 122, 64], oliveDark: [76, 84, 46],
  oliveCloth: [128, 132, 72], tan: [162, 134, 98], board: [98, 78, 62], paper: [218, 202, 164], cloth: [204, 190, 160], leather: [130, 62, 44], rug: [180, 118, 104],
  stain: [52, 42, 38], teal: [64, 204, 192], amber: [248, 172, 58], night: [44, 52, 104],
};
for (const [k, rgb] of Object.entries(COLOURS)) pal.colour(k, rgb);
const C0 = Object.fromEntries(Object.keys(pal.cells).map((k) => [k, pal.uv(k)])), C = { ...C0 };
// what glows is not a plain colour but a small picture of that colour (in the lower half, with the other pictures):
// pictures can shine (hub_glow.png), and no wear is laid on them
const SHINE = ['teal', 'amber'], shineAt = (i) => [660 + i * 44, 660];
SHINE.forEach((k, i) => { pal.decal('shine_' + k, ...shineAt(i), 32, 32, () => COLOURS[k]); C0[k] = C[k] = pal.decalUv('shine_' + k, 0.5, 0.5); });
// the shapes below ask for a ROLE (the main colour of the thing, its dark parts, its light parts ...); each
// thing says which colours its roles are (THEMES), and names a colour outright where a part differs
const ROLES = { hull: 'rust', prop: 'steel', dark: 'darkMetal', light: 'lightMetal', glass: 'night' };
const THEMES = {
  floor: { dark: 'plate', hull: 'lightMetal' }, hull: { dark: 'rustDark' }, cockpit: { hull: 'bulk', dark: 'plate' }, chair: { prop: 'leather', light: 'paper' },
  cable_drum: { prop: 'redDark', light: 'copper' }, wall_lamp: { light: 'amber' }, engine: { hull: 'bulk' }, hammock: { hull: 'bulk', prop: 'oliveCloth', light: 'cloth' },
  locker: { prop: 'olive', dark: 'oliveDark', light: 'paper' }, camp: { light: 'cloth' }, door: { hull: 'bulk', prop: 'paleSteel', light: 'amber' }, crates: { light: 'cloth' }, scrap_bin: { prop: 'yellow', dark: 'board' },
};
// which colours are metal (the rest is matte)
const METALS = new Set(['floor', 'plate', 'rust', 'rustDark', 'rail', 'bulk', 'steel', 'steelBlue', 'paleSteel', 'darkMetal', 'lightMetal', 'copper', 'yellow', 'red', 'redDark', 'blue', 'olive', 'oliveDark']);

// ------------------------------------------------------------------ noise
const hash = (x, y, z = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
const sm = (t) => t * t * (3 - 2 * t), step = (a, b, x) => sm(Math.max(0, Math.min(1, (x - a) / (b - a))));
function vn3(x, y, z) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = sm(x - ix), fy = sm(y - iy), fz = sm(z - iz); let v = 0; for (let k = 0; k < 8; k++) { const a = k & 1, b = (k >> 1) & 1, c = k >> 2; v += hash(ix + a, iy + b, iz + c) * (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (c ? fz : 1 - fz); } return v; }
const fbm = (p, fq) => 0.58 * vn3(p[0] * fq, p[1] * fq, p[2] * fq) + 0.28 * vn3(p[0] * fq * 2.1 + 5, p[1] * fq * 2.1, p[2] * fq * 2.1) + 0.14 * vn3(p[0] * fq * 4.3, p[1] * fq * 4.3 + 9, p[2] * fq * 4.3);
const vnP = (x, y, per) => { const ix = Math.floor(x), iy = Math.floor(y), fx = sm(x - ix), fy = sm(y - iy), h = (a, b) => hash(((ix + a) % per + per) % per, ((iy + b) % per + per) % per, per); return h(0, 0) * (1 - fx) * (1 - fy) + h(1, 0) * fx * (1 - fy) + h(0, 1) * (1 - fx) * fy + h(1, 1) * fx * fy; }; // (repeats every `per`)
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ------------------------------------------------------------------ the painted pictures (in the palette's lower half)
const segD = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
const polyD = (x, y, pts) => Math.min(...pts.map((q, i) => segD(x, y, q[0], q[1], pts[(i + 1) % pts.length][0], pts[(i + 1) % pts.length][1])));
const inkOn = (d, w) => 1 - step(w * 0.5, w * 1.5, d);
// hazard stripes, chipped: 2 m x 2 m of them
pal.decal('hazard', 0, 512, 256, 256, (u, v) => { const band = Math.floor((u + v) * 8) % 2, c = band ? COLOURS.yellow : [50, 44, 42], n = vnP(u * 22, v * 22, 22), n2 = vnP(u * 60, v * 60, 60); return mix3(mix3(c, [112, 78, 56], step(0.7, 0.84, n) * 0.8), [40, 34, 32], step(0.7, 0.9, n2) * 0.5); });
// the drawings: the gun, a gear, a plan (blue ink on old paper)
const drawing = (kind) => (u, v) => {
  const x = u * 1.25, y = v, paper = mix3(COLOURS.paper, [176, 150, 112], vnP(u * 5, v * 5, 5) * 0.5 + step(0.42, 0.5, Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5))) * 0.35), w = 0.011; let d = 9;
  if (kind === 0) { d = Math.min(polyD(x, y, [[0.3, 0.34], [0.86, 0.34], [0.86, 0.52], [0.3, 0.52]]), polyD(x, y, [[0.86, 0.38], [1.1, 0.38], [1.1, 0.47], [0.86, 0.47]]), polyD(x, y, [[0.36, 0.52], [0.29, 0.8], [0.45, 0.8], [0.5, 0.52]]), Math.abs(Math.hypot(x - 0.63, y - 0.43) - 0.055), segD(x, y, 0.3, 0.2, 1.1, 0.2), segD(x, y, 0.3, 0.16, 0.3, 0.24), segD(x, y, 1.1, 0.16, 1.1, 0.24), segD(x, y, 0.56, 0.6, 0.66, 0.6), segD(x, y, 0.56, 0.52, 0.56, 0.6)); }
  if (kind === 1) { const a = Math.atan2(y - 0.5, x - 0.625), r = Math.hypot(x - 0.625, y - 0.5); d = Math.min(Math.abs(r - (0.27 + 0.045 * Math.sign(Math.sin(a * 9)))), Math.abs(r - 0.1), Math.abs(r - 0.19) + (Math.sin(a * 6) > 0 ? 0 : 9), segD(x, y, 0.2, 0.5, 1.05, 0.5) + 0.004, segD(x, y, 0.625, 0.08, 0.625, 0.92) + 0.004); }
  if (kind === 2) { d = Math.min(polyD(x, y, [[0.15, 0.14], [0.7, 0.14], [0.7, 0.6], [0.15, 0.6]]), polyD(x, y, [[0.26, 0.24], [0.48, 0.24], [0.48, 0.5], [0.26, 0.5]]), Math.abs(Math.hypot(x - 0.59, y - 0.37) - 0.07), segD(x, y, 0.7, 0.3, 1.08, 0.3), segD(x, y, 1.08, 0.3, 1.08, 0.6)); for (let k = 0; k < 4; k++) d = Math.min(d, segD(x, y, 0.15, 0.7 + k * 0.06, 0.4 + 0.6 * hash(k, 3), 0.7 + k * 0.06) + 0.003); }
  const grid = Math.min(Math.abs(((x * 8) % 1) - 0.5), Math.abs(((y * 8) % 1) - 0.5)) > 0.47 ? 0.16 : 0;
  return mix3(mix3(paper, [70, 96, 140], grid), [48, 70, 122], inkOn(d, w) * 0.9);
};
pal.decal('draw_gun', 256, 512, 160, 128, drawing(0)).decal('draw_gear', 416, 512, 160, 128, drawing(1)).decal('draw_plan', 576, 512, 160, 128, drawing(2));
// the screens: a sight, rows of writing (teal), rows of writing (amber)
const screen = (kind, col) => (u, v) => {
  let on = 0; const x = (u - 0.5) * 1.33, y = v - 0.5;
  if (kind === 0) on = Math.max(inkOn(Math.abs(Math.hypot(x, y) - 0.17), 0.018), inkOn(Math.abs(Math.hypot(x, y) - 0.33), 0.014), inkOn(Math.min(Math.abs(x), Math.abs(y)), 0.012) * (Math.hypot(x, y) < 0.42 ? 1 : 0), inkOn(Math.hypot(x - 0.12, y + 0.09), 0.035));
  else { const row = Math.floor(v * 7), fr = v * 7 - row; if (row > 0 && row < 6 && fr > 0.3 && fr < 0.7 && u > 0.1 && u < 0.2 + 0.68 * hash(row, kind * 7 + 1) && hash(Math.floor(u * 22), row, kind) > 0.22) on = 1; }
  const scan = 0.82 + 0.18 * Math.sin(v * 96 * Math.PI) ** 2, edge = 1 - step(0.34, 0.5, Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5))) * 0.6;
  return mix3(mix3([8, 14, 16], col, 0.3 * edge), mix3(col, [255, 255, 255], 0.35), on).map((c) => c * scan);
};
pal.decal('scr_sight', 256, 640, 128, 96, screen(0, COLOURS.teal)).decal('scr_text', 384, 640, 128, 96, screen(1, COLOURS.teal)).decal('scr_amber', 512, 640, 128, 96, screen(2, COLOURS.amber));
// the rug's stripes, frayed
pal.decal('rug', 736, 512, 256, 128, (u, v) => { const band = Math.floor(v * 7 + 0.12 * vnP(u * 30, v * 4, 30)) % 2, n = vnP(u * 40, v * 20, 40); return mix3(band ? [222, 204, 174] : [176, 98, 88], [120, 96, 80], step(0.6, 0.9, n) * 0.5 + step(0.44, 0.5, Math.abs(u - 0.5)) * 0.3); });
// the window: the night, stars, the red planet's rim and a small moon
const windowSky = (u, v) => {
  const x = u * 2, y = v; let c = mix3([14, 18, 52], [74, 56, 122], v * v);
  c = mix3(c, [90, 70, 150], 0.35 * vnP(x * 3, y * 3 + 4, 6) * step(0.3, 0.9, vnP(x * 1.5 + 2, y * 1.5, 3)));
  const cx = Math.floor(x * 26), cy = Math.floor(y * 26), h = hash(cx, cy, 5); if (h > 0.72) { const d = Math.hypot(x * 26 - cx - 0.2 - 0.6 * hash(cx, cy, 6), y * 26 - cy - 0.2 - 0.6 * hash(cx, cy, 7)); c = mix3(c, [255, 250, 230], (1 - step(0.06, 0.1 + 0.25 * (h - 0.72) / 0.28, d))); }
  const dm = Math.hypot(x - 0.52, y - 0.3); if (dm < 0.07) c = mix3([150, 140, 170], [70, 62, 100], step(-0.05, 0.07, (x - 0.52) + (y - 0.3)));
  const dp = Math.hypot(x - 1.5, y - 1.42) - 0.78; if (dp < 0.02) { const band = 0.5 + 0.5 * Math.sin(y * 34 + 3 * vnP(x * 4, y * 4, 8)); const body = mix3(mix3([178, 104, 110], [128, 78, 112], band), [60, 40, 80], step(-0.5, 0.35, (x - 1.5) * 0.9 + (y - 1.42) * 0.4 + 0.3)); c = mix3(c, mix3(body, [240, 190, 170], step(-0.035, 0, dp) * 0.7), 1 - step(0, 0.02, dp)); } else c = mix3(c, [200, 130, 150], 0.35 * (1 - step(0.02, 0.2, dp)));
  return c;
};
pal.decal('window', 0, 768, 512, 256, windowSky);
// the glowing picture: the same sheet, black but for what shines
const glow = new Palette(1024); glow.fill(0, 0, 1024, 1024, [0, 0, 0]);
glow.decal('a', 256, 640, 128, 96, screen(0, COLOURS.teal)).decal('b', 384, 640, 128, 96, screen(1, COLOURS.teal)).decal('c', 512, 640, 128, 96, screen(2, COLOURS.amber)).decal('w', 0, 768, 512, 256, (u, v) => windowSky(u, v).map((c) => c * 0.6));
SHINE.forEach((k, i) => glow.fill(shineAt(i)[0] - 3, shineAt(i)[1] - 3, 38, 38, COLOURS[k]));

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
// wear, colour by colour (corner by corner): rust through paint, darker rust on rust, stains on the floor and
// the cloth, grime that thickens towards the floor
const NAME = Object.fromEntries(Object.entries(COLOURS).map(([k, c]) => [c.join(), k]));
const PAINTED = new Set(['rail', 'steelBlue', 'paleSteel', 'yellow', 'olive', 'oliveDark', 'blue', 'red', 'redDark', 'bulk', 'steel', 'lightMetal', 'copper']), SOFT = new Set(['oliveCloth', 'tan', 'board', 'paper', 'cloth', 'leather', 'rug']), GLOW = new Set(['teal', 'amber', 'night']);
function wear(jn, p, n, rgb) {
  const k = NAME[rgb.join()]; if (!k || GLOW.has(k)) return rgb;
  const a = fbm(p, 0.85), b = fbm([p[0] + 31, p[1] + 7, p[2] - 13], 2.6); let c = rgb;
  if (PAINTED.has(k)) c = mix3(c, [116, 70, 46], Math.min(0.8, step(0.5, 0.68, a) * 0.6 + step(0.56, 0.72, b) * 0.4));
  else if (k === 'rust' || k === 'rustDark') c = mix3(mix3(c, [70, 46, 38], step(0.42, 0.66, a) * 0.6), [164, 98, 56], step(0.55, 0.75, b) * 0.5);
  else if (k === 'floor' || k === 'plate') c = mix3(mix3(c, [62, 50, 44], step(0.48, 0.7, a) * 0.5), [150, 126, 104], step(0.6, 0.8, b) * 0.3);
  else if (SOFT.has(k)) c = mix3(c, [120, 98, 74], step(0.5, 0.75, b) * 0.4);
  if (jn !== 'floor' && jn !== 'base' && jn !== 'marks') c = mix3(c, [46, 36, 32], (1 - step(0.02, 0.75, p[1])) * 0.4); // the grime
  const j = 0.93 + 0.14 * b; return c.map((x) => Math.max(0, Math.min(255, x * j)));
}

// ------------------------------------------------------------------ shape helpers (each closed shape faces out)
const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], UP = [0, 1, 0], PI = Math.PI;
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mean = (pts) => mul(pts.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / pts.length);
// a box with soft edges: centre, half sizes
function box(p, c, half, col = C.prop, { e = 0.22, yaw = 0, M = null, nu = 16, nv = 8 } = {}) {
  const fv = p.count, fi = p.idx.length;
  blob(p, c, half, col, { e, ey: e, nu, nv, M: M || (yaw ? rotY(yaw) : null) });
  p.faceOut(fv, fi, c);
}
function ball(p, c, r, col = C.prop, { nu = 12, nv = 8, sq = [1, 1, 1] } = {}) { const fv = p.count, fi = p.idx.length; blob(p, c, [r * sq[0], r * sq[1], r * sq[2]], col, { nu, nv }); p.faceOut(fv, fi, c); }
// a cylinder standing on c (its axis: M's Y), radius r (r2 at the top), height h, edges bevelled
function cyl(p, c, r, h, col = C.prop, { M = null, nu = 16, r2 = r, b = Math.min(r, r2, h) * 0.2 } = {}) {
  const fv = p.count, fi = p.idx.length;
  lathe(p, c, [[0, 0], [r - b, 0], [r, b], [r2, h - b], [r2 - b, h], [0, h]], col, { nu, M });
  p.faceOut(fv, fi, add(c, mv(M || I3, [0, h / 2, 0])));
}
// an open pot / bucket / pan standing on c: radius r0 at the foot, r1 at the mouth, wall t
function cup(p, c, r0, r1, h, col = C.prop, { t = 0.035, nu = 16, M = null } = {}) {
  const fv = p.count, fi = p.idx.length;
  lathe(p, c, [[0, 0], [r0, 0], [r1, h], [r1 - t, h], [r0 - t, t], [0, t]], col, { nu, M });
  p.faceOut(fv, fi, add(c, mv(M || I3, [0, -h, 0]))); // (a point under it: its mouth is hollow)
}
function torus(p, c, R, a, col = C.prop, { M = null, b = a, zs = 1, nu = 20, nt = 8 } = {}) { const fv = p.count, fi = p.idx.length; ring(p, c, R, a, b, col, { nu, nt, zs, M }); p.faceOut(fv, fi, add(c, mv(M || I3, [R, 0, 0]))); }
// a smooth line through points (Catmull-Rom), `per` pieces between each pair
function smooth(ctrl, per = 6, closed = false) {
  const n = ctrl.length, at = (i) => (closed ? ctrl[((i % n) + n) % n] : ctrl[Math.max(0, Math.min(n - 1, i))]), out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < per; k++) {
    const t = k / per, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)));
  }
  if (!closed) out.push(ctrl[n - 1]);
  return out;
}
// a pipe through points, radius r (sec: [a, b] for a flat one); its section is carried along without twisting
function pipe(p, ctrl, r, col = C.prop, { per = 6, nu = 10, caps = true, raw = false, sec = null } = {}) {
  const pts = raw ? ctrl : smooth(ctrl, per), ups = []; let u = null;
  for (let k = 0; k < pts.length; k++) {
    const t = unit(sub(pts[Math.min(pts.length - 1, k + 1)], pts[Math.max(0, k - 1)]));
    const ref = u || (Math.abs(t[1]) < 0.9 ? UP : [1, 0, 0]);
    u = unit(sub(ref, mul(t, dot(ref, t)))); ups.push(u);
  }
  const fv = p.count, fi = p.idx.length;
  tubeAlong(p, pts, ups, sec || [r, r], col, { nu });
  p.faceOut(fv, fi, mean(pts));
  if (caps) { ball(p, pts[0], r * 1.02, col, { nu: 10, nv: 6 }); ball(p, pts[pts.length - 1], r * 1.02, col, { nu: 10, nv: 6 }); }
}
// an arch from foot a to foot b (on the floor), `top` high: a fat frame, deep `d` and thick `w`; sq: how square its shoulders are
function arch(p, a, b, top, d, w, col = C.hull, { n = 28, sq = 0.55 } = {}) {
  const mid = mul(add(a, b), 0.5), half = sub(a, mid), nrm = unit(cross(unit(sub(b, a)), UP)), pts = [], ups = [];
  const sp = (x) => Math.sign(x) * Math.abs(x) ** sq;
  for (let k = 0; k <= n; k++) { const f = (k / n) * PI; pts.push(add(add(mid, mul(half, sp(Math.cos(f)))), [0, top * sp(Math.sin(f)), 0])); ups.push(nrm); }
  const fv = p.count, fi = p.idx.length;
  tubeAlong(p, pts, ups, [d, w], col, { nu: 14 });
  p.faceOut(fv, fi, add(mid, [0, top * 0.5, 0]));
  box(p, add(a, [0, 0.12, 0]), [w * 1.25, 0.14, d * 1.15], col); box(p, add(b, [0, 0.12, 0]), [w * 1.25, 0.14, d * 1.15], col); // its feet
}
// a wall along a line on the floor ([x, z] points), h(i) high, `thick` half-thick: a tall rounded slab
function wall(p, line, h, thick, col = C.hull, closed = false) {
  const n = line.length, pts = line.map((q, i) => [q[0], h(i) / 2 - 0.1, q[1]]), fv = p.count, fi = p.idx.length;
  tubeAlong(p, pts, pts.map(() => UP), (t) => [h(Math.round(t * (n - 1))) / 2 + 0.1, thick], col, { nu: 12, closed });
  p.faceOut(fv, fi, mean(pts));
}
// a sheet (cloth) from P(u, v): both faces drawn
function sheet(p, nu, nv, P, col) { p.grid(nu, nv, (i, j) => P(i / nu, j / nv), () => col); p.grid(nu, nv, (i, j) => add(P(i / nu, j / nv), [0, -0.012, 0]), () => col, { flip: true }); }
// a crate: a box with a lid line and two straps (the chunky boxes of the concept)
function crate(p, c, half, { yaw = 0, straps = true, col = C.prop } = {}) {
  const M = rotY(yaw), at = (l) => add(c, mv(M, l));
  box(p, c, half, col, { M });
  box(p, at([0, half[1] * 0.45, 0]), [half[0] * 1.03, half[1] * 0.07, half[2] * 1.03], C.dark, { M });
  if (straps) for (const s of [-0.5, 0.5]) box(p, at([half[0] * s, 0, 0]), [half[0] * 0.1, half[1] * 1.04, half[2] * 1.05], C.board, { M });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(p, at([half[0] * 0.86 * sx, -half[1] * 0.75, half[2] * 0.86 * sz]), [half[0] * 0.17, half[1] * 0.27, half[2] * 0.17], C.dark, { M, nu: 12, nv: 6 });
}
// a mug with its handle
function mug(p, c, yaw = 0) { cup(p, c, 0.085, 0.1, 0.2, C.paper, { t: 0.02, nu: 12 }); torus(p, add(c, mv(rotY(yaw), [0.12, 0.1, 0])), 0.06, 0.02, C.paper, { M: mm(rotY(yaw), rotX(PI / 2)), nu: 12, nt: 6 }); }
// a painted picture stuck on a flat face: centre, width, height, facing M's +z (u, v: the part of the picture, default all)
function sticker(p, name, c, w, h, M = I3, { u = [0.015, 0.985], v = [0.015, 0.985] } = {}) { // (never the picture's very edge: its neighbour would bleed in, and saveSoft tells a picture from a colour by where it lies)
  const fv = p.count, fi = p.idx.length;
  p.grid(1, 1, (i, j) => add(c, mv(M, [(i - 0.5) * w, (0.5 - j) * h, 0])), (i, j) => pal.decalUv(name, lerp(u[0], u[1], i), lerp(v[0], v[1], j)));
  p.faceOut(fv, fi, sub(c, mv(M, [0, 0, 1])));
}
const hazard = (p, c, w, h, M) => sticker(p, 'hazard', c, w, h, M, { u: [0.02, 0.02 + w / 2], v: [0.02, 0.02 + h / 2] }); // (the stripes keep one size everywhere: the picture is 2 m of them)
const FLAT = rotX(-PI / 2); // (a sticker lying on a floor: its face up)
// a screen in its housing: centre, half sizes, facing its local +z
function monitor(p, c, half, yaw, tilt = 0, screen = C.teal, pic = 'scr_text') {
  const M = mm(rotY(yaw), rotX(tilt)), at = (l) => add(c, mv(M, l));
  box(p, c, half, C.tan, { M, e: 0.3 });
  box(p, at([0, 0, half[2] * 0.92]), [half[0] * 0.78, half[1] * 0.72, half[2] * 0.14], screen, { M, e: 0.3 });
  sticker(p, pic, at([0, 0, half[2] * 1.06 + 0.012]), half[0] * 1.3, half[1] * 1.18, M);
  for (const s of [-1, 1]) box(p, at([half[0] * 0.95 * s, half[1] * 0.2, 0]), [half[0] * 0.1, half[1] * 0.3, half[2] * 0.6], C.dark, { M, nu: 12, nv: 6 });
}

// ------------------------------------------------------------------ the room's outline and its parts
const joints = [{ name: 'hub', parent: null, at: [0, 0, 0], parts: [] }];
function G(name, at, yaw, build) { for (const [r, c] of Object.entries({ ...ROLES, ...(THEMES[name] || {}) })) C[r] = C0[c]; const p = new Part(0); build(p); p.place(0, rotY(yaw), at); joints.push({ name, parent: 'hub', at: [0, 0, 0], parts: [p] }); }

// the hull's line on the floor, from the front round by the right, the back and the left
const RIM = smooth([[0, 4.7], [3.0, 4.6], [5.6, 3.7], [6.9, 1.6], [7.1, -0.8], [6.7, -3.0], [6.1, -5.0], [4.6, -6.0], [2.6, -6.4], [1.2, -6.9], [-1.2, -6.9], [-2.7, -6.3], [-3.2, -4.9], [-5.2, -4.6], [-6.9, -3.4], [-7.4, -1.0], [-7.0, 1.6], [-5.4, 3.7], [-2.8, 4.6]], 6, true);
const MID = [0, -0.8], NR = RIM.length;
const rimT = (i) => { const a = RIM[(i - 1 + NR) % NR], b = RIM[(i + 1) % NR], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const rimOut = (i) => { const t = rimT(i), n = [t[1], -t[0]], q = RIM[i]; return (q[0] - MID[0]) * n[0] + (q[1] - MID[1]) * n[1] > 0 ? n : [-n[0], -n[1]]; };
// how high the hull stands: tall at the back, low at the front (a room cut open towards the camera), and low under the window
const DOOR_X = -2.75, gate = (i) => (RIM[i][1] > 3 ? ss(0.75, 1.25, Math.abs(RIM[i][0] - DOOR_X)) : 1); // (the hull stops for the door)
const hullH = (i) => { const [x, z] = RIM[i], h = lerp(0.5, 3.1, ss(3.2, -2.2, z)); return Math.max(0.04, gate(i) * (z < -5.6 ? lerp(1.55, h, ss(1.7, 2.5, Math.abs(x))) : h)); };
const railS = (i) => Math.max(0.03, gate(i) * lerp(0.62, 1, ss(0.5, 2.4, hullH(i)))); // (the rail is slimmer where the hull is low)

G('base', [0, 0, 0], 0, (p) => { // the slab the whole home stands on (wider at the front: the ramp, the crates and the scrap stand on it)
  const edge = RIM.map((q, i) => { const n = rimOut(i), d = 0.6 + 1.45 * ss(1.5, 4.2, q[1]); return [q[0] + n[0] * d, q[1] + n[1] * d]; });
  const rows = [(i) => [MID[0], -0.05, MID[1]], (i) => [edge[i][0], -0.05, edge[i][1]], (i) => [edge[i][0] + rimOut(i)[0] * 0.12, -0.2, edge[i][1] + rimOut(i)[1] * 0.12], (i) => [edge[i][0], -0.7, edge[i][1]]];
  const fv = p.count, fi = p.idx.length;
  p.grid(NR, 3, (i, j) => rows[j](i % NR), () => C0.base, { closedU: true });
  p.faceOut(fv, fi, [0, -0.5, 0]);
});
const PLATES = [[-1.5, 0.5, 1.2, 0.9, 0.1], [1.3, 1.5, 1.0, 0.8, -0.2], [0.2, -1.3, 1.3, 0.7, 0.05], [-3.4, 1.8, 0.9, 0.9, 0.3], [2.3, -1.9, 0.8, 0.6, -0.1], [-0.6, 3.1, 1.1, 0.7, 0], [2.4, 3.5, 0.9, 0.55, 0.15], [-4.9, -0.7, 0.9, 0.8, -0.15], [4.6, -2.4, 0.7, 0.5, 0.2]];
// how high a thing laid on the floor lies there: on a plate or on the bare floor
const floorY = (x, z) => (PLATES.some(([px, pz, hx, hz, yaw]) => { const d = mv(rotY(-yaw), [x - px, 0, z - pz]); return Math.abs(d[0]) < hx + 0.1 && Math.abs(d[2]) < hz + 0.1; }) ? 0.05 : 0.006);
G('floor', [0, 0, 0], 0, (p) => {
  const fv = p.count, fi = p.idx.length;
  p.grid(NR, 16, (i, j) => [lerp(MID[0], RIM[i % NR][0], j / 16), 0, lerp(MID[1], RIM[i % NR][1], j / 16)], () => C0.floor, { closedU: true, N: () => UP });
  p.faceOut(fv, fi, [0, -5, 0], false);
  // the plates laid over it
  for (const [x, z, hx, hz, yaw] of PLATES) {
    box(p, [x, 0.012, z], [hx, 0.03, hz], C.dark, { yaw, e: 0.12, nu: 16, nv: 4 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) ball(p, add([x, 0.04, z], mv(rotY(yaw), [(hx - 0.14) * sx, 0, (hz - 0.14) * sz])), 0.045, C.hull, { nu: 8, nv: 4, sq: [1, 0.5, 1] }); // its bolts
  }
});
G('marks', [0, 0, 0], 0, (p) => { // what the floor has seen: boot prints, puddles of oil, a worn yellow line
  const flat = (x, z, rx, rz, yaw, col) => { [[0, 0, 1], [rx * 0.55, rz * 0.35, 0.6], [-rx * 0.45, rz * 0.5, 0.5], [rx * 0.2, -rz * 0.6, 0.45]].forEach(([dx, dz, k], i) => ball(p, [x + dx, floorY(x, z), z + dz], 1, col, { nu: 20, nv: 4, sq: [rx * k, 0.006 + i * 0.005, rz * k] })); }; // (each round its own thickness: two tops in one plane would flicker) // (a puddle: a few rounds run together)
  const print = (x, z, yaw, col) => { const M = rotY(yaw), y = floorY(x, z), fv = p.count; ball(p, [0, 0, 0.06], 1, col, { nu: 12, nv: 4, sq: [0.1, 0.008, 0.15] }); ball(p, [0, 0, -0.16], 1, col, { nu: 10, nv: 4, sq: [0.075, 0.008, 0.07] }); p.place(fv, M, [x, y, z]); };
  // two walks: from the door to the middle, and from the cockpit's steps to the hammock
  for (const [line, col] of [[smooth([[-2.6, 3.6], [-1.9, 2.4], [-0.6, 1.3], [0.4, 0.2], [0.3, -1.4]], 8), C.board], [smooth([[0.5, -1.9], [1.6, -0.9], [2.4, 0.6], [2.9, 1.9]], 8), C.rustDark]]) {
    let left = 1, gone = 0;
    for (let i = 1; i < line.length; i++) { const d = [line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]], l = Math.hypot(d[0], d[1]); gone += l; if (gone < 0.5) continue; gone = 0; left = -left; const yaw = Math.atan2(d[0], d[1]); print(line[i][0] + (d[1] / l) * 0.17 * left, line[i][1] - (d[0] / l) * 0.17 * left, yaw + 0.12 * left, col); }
  }
  for (const [x, z, rx, rz] of [[4.3, -3.3, 0.6, 0.4], [3.7, -3.0, 0.3, 0.22], [-3.2, -1.4, 0.5, 0.36], [-5.6, 0.4, 0.42, 0.3], [1.1, 3.0, 0.38, 0.5], [-0.9, -0.4, 0.3, 0.2], [3.4, 2.6, 0.34, 0.26]]) flat(x, z, rx * 0.8, rz * 0.8, 0, C0.stain);
  for (let k = 0; k < 6; k++) { const x = 1.75 + k * 0.19, z = -1.0 + k * 0.68; if (k === 3) continue; const fv = p.count; box(p, [0, 0, 0], [0.065, 0.012, 0.24], C.yellow, { e: 0.3, nu: 12, nv: 4 }); p.place(fv, rotY(0.27), [x, floorY(x, z) + 0.004, z]); } // a line of worn paint, one piece gone
});
G('hull', [0, 0, 0], 0, (p) => {
  wall(p, RIM, hullH, 0.3, C.hull, true);
  // the fat rail along its top, and the clamps over it
  const top = RIM.map((q, i) => [q[0], hullH(i), q[1]]), fv = p.count, fi = p.idx.length;
  tubeAlong(p, top, top.map(() => UP), (t) => { const k = railS(Math.round(t * (NR - 1)) % NR); return [0.3 * k, 0.44 * k]; }, C.rail, { nu: 12, closed: true });
  p.faceOut(fv, fi, [0, 1, -0.8]);
  for (let i = 3; i < NR; i += 6) { const t = rimT(i), n = rimOut(i), k = railS(i); if (gate(i) < 1) continue; box(p, top[i], [0.42 * k, 0.37 * k, 0.52 * k], i % 12 === 3 ? C.paleSteel : i % 18 === 9 ? C.rust : C.steelBlue, { M: [[t[0], 0, n[0]], [0, 1, 0], [t[1], 0, n[1]]], e: 0.3 }); }
  // posts up the inside of the tall part
  for (let i = 0; i < NR; i += 6) { const h = hullH(i), n = rimOut(i); if (h < 2.2) continue; pipe(p, [[RIM[i][0] - n[0] * 0.3, 0, RIM[i][1] - n[1] * 0.3], [RIM[i][0] - n[0] * 0.3, h - 0.2, RIM[i][1] - n[1] * 0.3]], 0.12, C.dark, { raw: true, nu: 8, caps: false }); }
});
// cables slung along the inside of the left wall (over the workbench)
G('cables', [0, 0, 0], 0, (p) => {
  for (const [y0, sag, r, ph] of [[2.55, 0.14, 0.07, 0], [2.3, 0.2, 0.055, 1.3], [2.05, 0.1, 0.05, 2.4]]) {
    const pts = [];
    for (let i = 74; i <= 98; i++) { const n = rimOut(i), h = hullH(i); pts.push([RIM[i][0] - n[0] * 0.36, Math.min(y0, h - 0.5) - sag * Math.abs(Math.sin((i - 74) * 0.55 + ph)), RIM[i][1] - n[1] * 0.36]); }
    pipe(p, pts, r, r > 0.06 ? C.copper : r > 0.052 ? C.darkMetal : C.red, { raw: true, nu: 8 });
  }
});

// ------------------------------------------------------------------ the cockpit (the back, in the middle)
G('cockpit', [0, 0, 0], 0, (p) => {
  box(p, [0, 0.25, -5.0], [2.3, 0.25, 1.6], C.dark, { e: 0.25 }); // the raised deck
  box(p, [0, 0.17, -3.15], [1.05, 0.17, 0.32], C.dark); box(p, [0, 0.085, -2.6], [1.05, 0.085, 0.32], C.dark); // two steps
  hazard(p, [0, 0.183, -2.37], 1.8, 0.11, FLAT); hazard(p, [0, 0.353, -2.92], 1.8, 0.11, FLAT); hazard(p, [0, 0.513, -3.52], 1.8, 0.11, FLAT); // their edges
  for (const s of [-1, 1]) { // the hand rails beside the steps, and a crate by each
    pipe(p, [[1.3 * s, 0, -2.35], [1.3 * s, 0.95, -2.42], [1.3 * s, 1.38, -3.0], [1.3 * s, 1.42, -3.62], [1.3 * s, 0.45, -3.72]], 0.075, C.yellow);
    ball(p, [1.3 * s, 0.03, -2.35], 0.13, C.dark, { sq: [1, 0.4, 1] });
  }
  crate(p, [-1.95, 0.3, -2.85], [0.4, 0.3, 0.36], { yaw: 0.1, col: C.tan }); crate(p, [2.0, 0.32, -2.8], [0.42, 0.32, 0.38], { yaw: -0.15, col: C.olive });
  // the ribs: two posts that lean in and meet over the window
  pipe(p, [[-2.85, 0, -4.15], [-2.85, 2.3, -4.35], [-2.3, 3.5, -5.3], [-1.1, 4.0, -6.3], [0, 4.1, -6.75], [1.1, 4.0, -6.3], [2.3, 3.5, -5.3], [2.85, 2.3, -4.35], [2.85, 0, -4.15]], 0.28, C.hull, { nu: 14, per: 7, caps: false });
  for (const s of [-1, 1]) { box(p, [2.85 * s, 0.2, -4.15], [0.5, 0.22, 0.5], C.hull, { e: 0.3 }); box(p, [2.84 * s, 1.5, -4.22], [0.42, 0.2, 0.42], C.steelBlue, { e: 0.3 }); }
  box(p, [0, 4.1, -6.72], [0.5, 0.42, 0.42], C.paleSteel, { e: 0.3 });
  // the window: a frame, and the glass behind it
  torus(p, [0, 2.85, -6.52], 2.1, 0.24, C.hull, { M: rotX(PI / 2), zs: 0.6, nu: 32 });
  { const fv = p.count, fi = p.idx.length; blob(p, [0, 2.85, -6.72], [2.15, 1.3, 0.22], C.glass, { nu: 28, nv: 12, uv: (i, j, q) => pal.decalUv('window', Math.max(0.01, Math.min(0.99, 0.5 + q[0] / 4.3)), Math.max(0.01, Math.min(0.99, 0.5 - q[1] / 2.6))) }); p.faceOut(fv, fi, [0, 2.85, -6.72]); }
  // the desk round the chair: under the window and down both sides, its top sloped
  box(p, [0, 0.98, -6.02], [1.8, 0.48, 0.42], C.prop); box(p, [-1.78, 0.98, -5.15], [0.42, 0.48, 0.9], C.prop); box(p, [1.78, 0.98, -5.15], [0.42, 0.48, 0.9], C.prop);
  const T = rotX(0.3), on = (l) => add([0, 1.5, -5.92], mv(T, l));
  box(p, [0, 1.5, -5.92], [1.45, 0.06, 0.33], C.dark, { M: T });
  for (let k = 0; k < 7; k++) cyl(p, on([-1.2 + k * 0.4, 0.05, 0.08]), 0.07, 0.06, k % 3 === 1 ? C.red : C.amber, { M: T, nu: 10 });
  for (let k = 0; k < 4; k++) box(p, on([-0.75 + k * 0.5, 0.07, -0.16]), [0.16, 0.035, 0.07], C.teal, { M: T, nu: 12, nv: 6 });
  pipe(p, [[1.15, 1.46, -5.55], [1.1, 1.95, -5.45]], 0.035, C.dark, { raw: true, nu: 8 }); ball(p, [1.1, 1.97, -5.45], 0.09, C.red); cyl(p, [1.15, 1.44, -5.55], 0.12, 0.06, C.dark, { nu: 12 }); // the stick
  // screens: one on each side of the desk, two hung from the ribs
  cyl(p, [-1.8, 1.44, -5.45], 0.1, 0.14, C.dark, { nu: 10 }); monitor(p, [-1.8, 1.8, -5.45], [0.36, 0.27, 0.22], 0.55, -0.12);
  cyl(p, [1.8, 1.44, -5.3], 0.1, 0.14, C.dark, { nu: 10 }); monitor(p, [1.8, 1.78, -5.3], [0.36, 0.27, 0.22], -0.55, -0.12);
  monitor(p, [-1.7, 3.0, -5.75], [0.5, 0.4, 0.3], 0.4, 0.25, C.teal, 'scr_sight'); pipe(p, [[-1.75, 3.35, -5.8], [-1.95, 3.7, -5.75]], 0.07, C.dark, { raw: true, nu: 8 });
  monitor(p, [1.75, 2.85, -5.7], [0.38, 0.3, 0.25], -0.4, 0.25, C.amber, 'scr_amber'); pipe(p, [[1.8, 3.1, -5.75], [2.0, 3.65, -5.7]], 0.07, C.dark, { raw: true, nu: 8 });
  mug(p, [1.85, 1.45, -4.55], 0.6);
});
G('chair', [0, 0.5, -4.7], 0.3, (p) => { // the pilot's seat: its back to the room, turned a little
  cyl(p, [0, 0, 0], 0.44, 0.1, C.dark); cyl(p, [0, 0.08, 0], 0.14, 0.36, C.dark, { nu: 12 }); cyl(p, [0, 0.36, 0], 0.26, 0.1, C.dark, { nu: 12 });
  box(p, [0, 0.58, 0], [0.5, 0.14, 0.48], C.prop, { e: 0.4 });
  box(p, [0, 1.2, 0.44], [0.47, 0.58, 0.14], C.prop, { e: 0.4, M: rotX(0.1) });
  box(p, [0, 1.84, 0.52], [0.3, 0.17, 0.13], C.prop, { e: 0.5, M: rotX(0.1) });
  for (const s of [-1, 1]) { box(p, [0.55 * s, 0.98, 0.0], [0.09, 0.07, 0.36], C.prop, { e: 0.4 }); box(p, [0.55 * s, 0.82, 0.22], [0.06, 0.14, 0.07], C.dark, { nu: 12, nv: 6 }); }
  box(p, [0.1, 1.3, 0.585], [0.17, 0.05, 0.02], C.light, { M: rotZ(0.5), nu: 12, nv: 6 }); box(p, [0.1, 1.3, 0.59], [0.17, 0.05, 0.02], C.light, { M: rotZ(-0.5), nu: 12, nv: 6 }); // the tape that mends it
});

// ------------------------------------------------------------------ the workbench (the left)
G('workbench', [-4.5, 0, -3.05], 0.22, (p) => {
  box(p, [0, 0.95, 0], [1.78, 0.09, 0.72], C.tan, { e: 0.18 }); // the top
  box(p, [-1.15, 0.44, 0], [0.52, 0.44, 0.6], C.prop); // drawers under its left end
  for (const y of [0.63, 0.27]) { box(p, [-1.15, y, 0.6], [0.43, 0.15, 0.04], C.blue, { e: 0.3 }); box(p, [-1.15, y, 0.66], [0.16, 0.03, 0.035], C.light, { nu: 12, nv: 6 }); }
  box(p, [1.55, 0.44, 0], [0.13, 0.44, 0.6], C.tan); box(p, [0.25, 0.3, 0.05], [1.0, 0.045, 0.5], C.dark); // a leg and a low shelf
  box(p, [0, 1.85, -0.85], [2.05, 1.0, 0.08], C.board, { e: 0.12 }); // the board behind it
  // the drawings pinned up
  for (const [x, y, hx, hy, roll, pic] of [[-1.45, 1.75, 0.3, 0.38, 0.06, 'draw_plan'], [-0.55, 2.15, 0.52, 0.38, -0.04, 'draw_gun'], [0.42, 1.72, 0.26, 0.26, 0.09, 'draw_gear'], [-1.3, 2.5, 0.22, 0.16, -0.1, null]]) { box(p, [x, y, -0.765], [hx, hy, 0.012], C.paper, { M: rotZ(roll), e: 0.1, nu: 12, nv: 4 }); if (pic) sticker(p, pic, [x, y, -0.74], hx * 1.86, hy * 1.86, rotZ(roll), pic === 'draw_plan' ? { u: [0.08, 0.6], v: [0.05, 0.95] } : pic === 'draw_gear' ? { u: [0.14, 0.86], v: [0.05, 0.95] } : {}); }
  // a shelf with jars and a toolbox, two spanners hung under it
  box(p, [1.1, 2.2, -0.56], [0.72, 0.045, 0.24], C.tan); for (const x of [0.55, 1.65]) box(p, [x, 2.05, -0.66], [0.05, 0.13, 0.12], C.dark, { nu: 12, nv: 6 });
  for (const x of [0.58, 0.82]) { cyl(p, [x, 2.24, -0.52], 0.09, 0.26, C.yellow, { nu: 12 }); cyl(p, [x, 2.5, -0.52], 0.07, 0.05, C.dark, { nu: 12 }); }
  box(p, [1.35, 2.42, -0.56], [0.3, 0.17, 0.2], C.red, { e: 0.3 }); box(p, [1.35, 2.62, -0.56], [0.12, 0.03, 0.05], C.dark, { nu: 12, nv: 6 });
  for (const [x, roll] of [[0.95, 0.1], [1.3, -0.12]]) { const M = rotZ(roll), at = (l) => add([x, 1.52, -0.745], mv(M, l)); box(p, [x, 1.52, -0.745], [0.04, 0.26, 0.022], C.light, { M, nu: 12, nv: 6 }); torus(p, at([0, 0.3, 0]), 0.075, 0.032, C.light, { M: rotX(PI / 2), nu: 12, nt: 6 }); torus(p, at([0, -0.3, 0]), 0.06, 0.03, C.light, { M: rotX(PI / 2), nu: 12, nt: 6 }); }
  // the lamp on its two arms
  cyl(p, [-1.3, 1.03, -0.3], 0.16, 0.07, C.dark, { nu: 12 });
  pipe(p, [[-1.3, 1.08, -0.3], [-1.5, 1.62, -0.36]], 0.045, C.dark, { raw: true, nu: 8 }); ball(p, [-1.5, 1.62, -0.36], 0.085, C.prop);
  pipe(p, [[-1.5, 1.62, -0.36], [-1.0, 2.02, -0.22]], 0.045, C.dark, { raw: true, nu: 8 }); ball(p, [-1.0, 2.02, -0.22], 0.085, C.prop);
  { const M = rotZ(-0.75), c = [-0.78, 1.72, -0.18], fv = p.count, fi = p.idx.length; lathe(p, c, [[0, 0.3], [0.12, 0.28], [0.33, 0], [0.29, 0], [0.09, 0.24], [0, 0.25]], C.darkMetal, { nu: 16, M }); p.faceOut(fv, fi, add(c, mv(M, [0, 0.27, 0]))); ball(p, add(c, mv(M, [0, 0.08, 0])), 0.1, C.amber); }
  // on the top: three cells, the gun in its rest, a vice, a box with a screen, small parts, a rag over the edge
  for (const [x, z] of [[-0.82, -0.2], [-0.6, -0.3], [-0.7, 0.02]]) { cyl(p, [x, 1.03, z], 0.095, 0.27, C.yellow, { nu: 12 }); cyl(p, [x, 1.29, z], 0.05, 0.05, C.dark, { nu: 10 }); }
  box(p, [0.12, 1.12, -0.05], [0.13, 0.09, 0.15], C.dark); box(p, [0.0, 1.3, -0.05], [0.38, 0.115, 0.09], C.yellow, { e: 0.35 });
  cyl(p, [0.36, 1.33, -0.05], 0.065, 0.3, C.dark, { M: rotZ(-PI / 2), nu: 12 }); box(p, [-0.28, 1.14, -0.05], [0.07, 0.13, 0.055], C.dark, { M: rotZ(-0.25), nu: 12, nv: 6 }); box(p, [0.02, 1.43, -0.05], [0.2, 0.035, 0.05], C.light, { nu: 12, nv: 6 });
  box(p, [0.85, 1.1, 0.2], [0.2, 0.08, 0.15], C.dark); box(p, [0.74, 1.24, 0.2], [0.05, 0.11, 0.14], C.prop); box(p, [0.94, 1.24, 0.2], [0.05, 0.11, 0.14], C.prop); pipe(p, [[1.0, 1.24, 0.2], [1.22, 1.24, 0.2]], 0.025, C.light, { raw: true, nu: 8 });
  box(p, [1.42, 1.34, -0.3], [0.28, 0.31, 0.3], C.tan, { e: 0.3 }); box(p, [1.4, 1.42, 0.0], [0.19, 0.13, 0.03], C.teal, { e: 0.3, nu: 12, nv: 6 });
  torus(p, [-0.3, 1.06, 0.42], 0.07, 0.03, C.light, { nu: 12, nt: 6 }); box(p, [-1.05, 1.06, 0.4], [0.15, 0.025, 0.11], C.light, { nu: 12, nv: 6 }); cyl(p, [0.35, 1.03, 0.4], 0.1, 0.07, C.dark, { nu: 12 });
  ball(p, [0.95, 1.05, 0.55], 0.26, C.cloth, { sq: [1, 0.12, 0.75] }); box(p, [0.95, 0.76, 0.735], [0.22, 0.3, 0.03], C.cloth, { e: 0.6, nu: 14, nv: 8 });
  // beside it: a low chest of drawers, a bucket; under the wall a cable drum and a heap of rags
  box(p, [2.2, 0.42, 0.5], [0.4, 0.42, 0.4], C.red); for (const y of [0.6, 0.26]) { box(p, [2.2, y, 0.89], [0.33, 0.14, 0.04], C.redDark, { e: 0.3 }); box(p, [2.2, y, 0.94], [0.12, 0.028, 0.03], C.light, { nu: 12, nv: 6 }); }
  cup(p, [0.95, 0, 1.35], 0.19, 0.26, 0.4, C.prop); torus(p, [0.95, 0.33, 1.35], 0.27, 0.018, C.dark, { M: rotX(1.1), nu: 16, nt: 6 });
});
G('cable_drum', [-6.05, 0, -1.15], 0.5, (p) => {
  const X = rotZ(-PI / 2); // (its axis along x)
  for (const x of [-0.36, 0.28]) cyl(p, [x, 0.55, 0], 0.55, 0.08, C.prop, { M: X, nu: 20 });
  cyl(p, [-0.3, 0.55, 0], 0.3, 0.6, C.dark, { M: X }); for (const x of [-0.18, -0.06, 0.06, 0.18]) torus(p, [x, 0.55, 0], 0.33, 0.065, C.light, { M: X, nu: 18, nt: 6 });
  box(p, [0, 0.1, 0], [0.3, 0.1, 0.42], C.dark);
  ball(p, [0.3, 0.1, 1.2], 0.36, C.cloth, { sq: [1, 0.3, 0.8] }); ball(p, [0.5, 0.18, 1.05], 0.22, C.cloth, { sq: [1, 0.45, 0.9] }); // the rags
});
G('wall_lamp', [-6.42, 2.45, -2.85], 1.0, (p) => { // the caged lamp over the bench
  box(p, [0, 0.02, -0.12], [0.2, 0.26, 0.09], C.dark); ball(p, [0, 0, 0.08], 0.17, C.light, { sq: [1, 1.25, 1] });
  for (const y of [-0.1, 0.06]) torus(p, [0, y, 0.08], 0.185, 0.022, C.dark, { nu: 14, nt: 6 }); torus(p, [0, 0, 0.08], 0.21, 0.022, C.dark, { M: rotZ(PI / 2), nu: 14, nt: 6 });
});

// ------------------------------------------------------------------ the engine in its alcove (the back, right)
G('engine', [0, 0, 0], 0, (p) => {
  const X = rotZ(-PI / 2);
  arch(p, [3.0, 0, -3.5], [6.5, 0, -2.95], 2.9, 0.32, 0.26);
  box(p, [4.75, 2.93, -3.22], [0.42, 0.32, 0.42], C.steelBlue, { yaw: -0.15, e: 0.3 }); // the clamp on the arch
  cyl(p, [3.5, 1.6, -4.75], 0.88, 2.25, C.bulk, { M: X, nu: 24 }); // the drum
  for (const x of [3.85, 4.6, 5.35]) torus(p, [x, 1.6, -4.75], 0.89, 0.09, C.dark, { M: X, nu: 24, nt: 6 });
  cyl(p, [5.7, 1.6, -4.75], 0.5, 0.3, C.dark, { M: X }); cyl(p, [3.25, 1.6, -4.75], 0.55, 0.3, C.dark, { M: X });
  for (const x of [3.9, 5.3]) box(p, [x, 0.42, -4.75], [0.17, 0.42, 0.75], C.dark); // its cradle
  box(p, [4.95, 1.2, -3.92], [0.44, 0.4, 0.3], C.prop, { e: 0.3 }); for (const k of [-1, 0, 1]) box(p, [4.95 + k * 0.24, 1.2, -3.63], [0.07, 0.26, 0.03], C.amber, { e: 0.4, nu: 12, nv: 6 }); // the glowing vent
  pipe(p, [[3.8, 2.35, -4.6], [3.5, 2.95, -4.85], [3.45, 3.05, -5.7]], 0.14, C.copper); pipe(p, [[4.5, 2.4, -4.9], [4.4, 2.95, -5.25], [4.8, 2.95, -5.8]], 0.12, C.rustDark);
  pipe(p, [[5.4, 2.4, -4.8], [5.6, 2.8, -5.0], [5.9, 2.7, -5.2]], 0.1, C.copper);
  pipe(p, [[3.75, 1.2, -4.05], [3.5, 1.05, -3.8], [3.48, 0.6, -3.75], [3.48, 0, -3.75]], 0.11, C.copper); torus(p, [3.48, 0.5, -3.75], 0.12, 0.04, C.light, { nu: 12, nt: 6 });
  pipe(p, [[4.2, 1.05, -4.1], [4.2, 1.0, -3.75], [4.2, 0.8, -3.62]], 0.07, C.dark); // the spout that drips ...
  cup(p, [4.2, 0, -3.5], 0.3, 0.42, 0.13, C.darkMetal, { t: 0.03 }); // ... into the pan
  ball(p, [3.45, 2.55, -5.35], 0.17, C.amber);
  // the hatch that stands open
  const H = rotY(1.25), hc = [6.38, 1.32, -2.2];
  box(p, hc, [0.74, 1.12, 0.1], C.paleSteel, { M: H, e: 0.3 }); box(p, add(hc, mv(H, [0, 0, -0.08])), [0.56, 0.92, 0.05], C.yellow, { M: H, e: 0.3 }); hazard(p, add(hc, mv(H, [0, 0, -0.143])), 0.98, 1.7, mm(H, rotY(PI)));
  for (const y of [0.55, 2.05]) cyl(p, [6.6, y, -2.92], 0.09, 0.3, C.dark, { nu: 10 });
});

// ------------------------------------------------------------------ the hammock corner (the right)
const HA = [3.62, 1.5, -0.3], HB = [6.55, 1.95, -0.85], hDir = unit(sub(HB, HA)), hSide = unit(cross(UP, hDir)); // (hSide: towards the camera)
const ham = (u, v) => { const w = 0.1 + 0.68 * Math.sin(PI * u) ** 0.7, c = add(add(HA, mul(sub(HB, HA), u)), [0, -0.75 * 4 * u * (1 - u), 0]); return add(add(c, mul(hSide, v * w)), [0, v * v * 0.5 * Math.sin(PI * u), 0]); };
G('hammock', [0, 0, 0], 0, (p) => {
  const line = smooth([[3.1, 1.35], [3.15, 0.2], [3.7, -0.85], [5.1, -1.5], [6.85, -1.45]], 6), hh = (i) => lerp(0.7, 1.6, ss(0, line.length - 1, i));
  wall(p, line, hh, 0.14, C.hull); pipe(p, line.map((q, i) => [q[0], hh(i), q[1]]), 0.18, C.hull, { raw: true, nu: 12 }); // the low wall round it
  box(p, [3.1, 0.4, 1.4], [0.28, 0.42, 0.28], C.hull, { e: 0.3 }); box(p, [3.56, 0.9, -0.42], [0.17, 0.92, 0.17], C.hull, { e: 0.3 }); // its end post, and the post the hammock hangs from
  sheet(p, 22, 8, (u, v) => ham(0.04 + u * 0.92, v * 2 - 1), C.prop);
  for (const [e, u] of [[HA, 0.04], [HB, 0.96]]) { pipe(p, [ham(u, 0), e], 0.03, C.dark, { raw: true, nu: 8 }); torus(p, e, 0.09, 0.03, C.lightMetal, { M: rotX(PI / 2), nu: 12, nt: 6 }); }
  { const c = ham(0.73, 0), fv = p.count, fi = p.idx.length; blob(p, add(c, [0, 0.13, 0]), [0.4, 0.14, 0.27], C.light, { e: 0.6, ey: 0.8, nu: 16, nv: 8, M: rotY(-0.19) }); p.faceOut(fv, fi, add(c, [0, 0.13, 0])); } // the pillow
  // the blanket: over the middle and down the near side
  sheet(p, 12, 12, (u, v) => { const uu = 0.3 + u * 0.27; if (v < 0.6) return add(ham(uu, lerp(-0.7, 1, v / 0.6)), [0, 0.035, 0]); const d = (v - 0.6) / 0.4; return add(ham(uu, 1), add(mul(hSide, 0.05 + 0.05 * Math.sin(u * 9) * d), [0, 0.035 - d * (0.5 + 0.12 * Math.sin(u * 5 + 1)), 0])); }, C.light);
});
G('locker', [6.12, 0, 0.9], -0.5, (p) => {
  box(p, [0, 1.15, 0], [0.5, 1.15, 0.42], C.prop, { e: 0.2 }); box(p, [0, 1.17, 0.41], [0.41, 1.02, 0.03], C.dark, { e: 0.15 });
  for (let k = 0; k < 4; k++) box(p, [0, 1.95 - k * 0.11, 0.445], [0.24, 0.028, 0.02], C.darkMetal, { nu: 12, nv: 6 });
  box(p, [0.3, 1.15, 0.46], [0.035, 0.12, 0.035], C.lightMetal, { nu: 12, nv: 6 });
  box(p, [-0.12, 1.35, 0.445], [0.13, 0.15, 0.01], C.light, { M: rotZ(0.1), nu: 12, nv: 4 }); box(p, [0.08, 0.85, 0.445], [0.1, 0.1, 0.01], C.light, { M: rotZ(-0.15), nu: 12, nv: 4 }); // notes stuck on
  crate(p, [0, 2.46, 0], [0.33, 0.16, 0.27], { straps: false, col: C.tan });
});
G('camp', [0, 0, 0], 0, (p) => { // a crate by the hammock, the rug, the stove with its pot, a crate as a table, a crate with a tin
  crate(p, [3.8, 0.3, 1.55], [0.46, 0.3, 0.4], { yaw: 0.2, col: C.tan });
  box(p, [4.5, 0.018, 1.95], [1.0, 0.03, 0.6], C.rug, { yaw: 0.12, e: 0.12, nu: 16, nv: 4 }); sticker(p, 'rug', [4.5, 0.06, 1.95], 1.84, 1.06, mm(rotY(0.12), FLAT));
  cyl(p, [5.0, 0, 2.95], 0.3, 0.46, C.prop, { r2: 0.27 }); cyl(p, [5.0, 0.44, 2.95], 0.34, 0.07, C.dark); for (const a of [-0.7, 0, 0.7]) box(p, add([5.0, 0.22, 2.95], mv(rotY(a), [0, 0, 0.28])), [0.045, 0.11, 0.03], C.amber, { M: rotY(a), e: 0.4, nu: 12, nv: 6 });
  cup(p, [5.0, 0.51, 2.95], 0.23, 0.26, 0.24, C.lightMetal, { t: 0.03 }); for (const s of [-1, 1]) box(p, [5.0 + 0.3 * s, 0.7, 2.95], [0.06, 0.025, 0.05], C.dark, { nu: 12, nv: 6 });
  crate(p, [5.72, 0.32, 2.05], [0.42, 0.32, 0.4], { yaw: -0.35, straps: false, col: C.olive }); ball(p, [5.72, 0.65, 2.05], 0.46, C.light, { sq: [1, 0.07, 0.9] }); box(p, add([5.72, 0.42, 2.05], mv(rotY(-0.35), [-0.1, 0, 0.415])), [0.3, 0.24, 0.02], C.light, { yaw: -0.35, e: 0.6, nu: 14, nv: 8 });
  mug(p, [5.74, 0.67, 2.07], 2.2);
  crate(p, [3.9, 0.3, 3.45], [0.45, 0.3, 0.42], { yaw: 0.25, col: C.olive }); cup(p, [3.9, 0.6, 3.45], 0.12, 0.12, 0.22, C.lightMetal, { t: 0.015, nu: 12 }); cyl(p, [4.0, 0.84, 3.5], 0.115, 0.015, C.lightMetal, { M: rotZ(-1.1), nu: 12, b: 0.004 });
});

// ------------------------------------------------------------------ the door, the crates and the scrap (the front)
G('door', [-2.75, 0, 4.72], 0, (p) => {
  arch(p, [-1.05, 0, 0], [1.05, 0, 0], 2.5, 0.4, 0.3);
  box(p, [0, 1.08, 0], [0.84, 1.1, 0.15], C.prop, { e: 0.3 }); box(p, [0, 1.6, 0.14], [0.33, 0.12, 0.04], C.light, { e: 0.5 }); box(p, [0, 0.62, 0.13], [0.62, 0.32, 0.04], C.yellow, { e: 0.2 }); hazard(p, [0, 0.62, 0.183], 1.12, 0.54, I3);
  box(p, [0, 2.55, 0.3], [0.3, 0.14, 0.2], C.dark, { e: 0.4 }); ball(p, [0, 2.5, 0.42], 0.17, C.light, { sq: [1.3, 0.7, 1] }); // the lamp over it
  box(p, [1.5, 0.75, 0.05], [0.24, 0.75, 0.26], C.hull, { e: 0.3 }); box(p, [1.5, 1.1, 0.3], [0.13, 0.2, 0.03], C.steel, { e: 0.3 }); box(p, [1.5, 1.2, 0.33], [0.08, 0.05, 0.015], C.light, { nu: 12, nv: 6 }); box(p, [1.5, 1.03, 0.33], [0.06, 0.06, 0.015], C.light, { nu: 12, nv: 6 }); // the lock's post
  box(p, [0, 0.0, 1.0], [0.98, 0.07, 0.72], C.plate, { e: 0.15 }); hazard(p, [0, 0.083, 1.6], 1.7, 0.1, FLAT); for (let k = 0; k < 5; k++) box(p, [0, 0.07, 0.5 + k * 0.25], [0.8, 0.02, 0.05], C.steel, { nu: 12, nv: 4 }); // the ramp and its treads
  for (const s of [-1, 1]) pipe(p, [[1.32 * s, -0.05, 0.55], [1.32 * s, 0.78, 0.6], [1.32 * s, 0.78, 1.2], [1.32 * s, -0.05, 1.25]], 0.1, C.yellow, { per: 8 }); // the two hoops
});
G('crates', [0, 0, 0], 0, (p) => {
  crate(p, [-5.0, 0.45, 5.05], [0.78, 0.5, 0.52], { yaw: 0.12, col: C.steelBlue }); crate(p, [-5.02, 1.25, 5.03], [0.6, 0.3, 0.44], { yaw: -0.08, col: C.olive });
  ball(p, [-4.8, 0.99, 5.3], 0.4, C.light, { sq: [1, 0.07, 0.6] }); box(p, add([-4.8, 0.7, 5.05], mv(rotY(0.12), [0, 0, 0.535])), [0.27, 0.3, 0.02], C.light, { yaw: 0.12, e: 0.6, nu: 14, nv: 8 }); // a cloth over the lower one
  crate(p, [-1.0, 0.24, 6.0], [0.4, 0.28, 0.33], { yaw: -0.1, straps: false, col: C.olive });
});
G('scrap_bin', [0.55, -0.04, 5.65], 0.08, (p) => {
  box(p, [0, 0.07, 0], [0.82, 0.07, 0.56], C.prop);
  for (const s of [-1, 1]) { box(p, [0, 0.42, 0.5 * s], [0.86, 0.38, 0.075], C.prop, { e: 0.25 }); box(p, [0.79 * s, 0.42, 0], [0.075, 0.38, 0.54], C.prop, { e: 0.25 }); }
  for (const x of [-0.4, 0.4]) box(p, [x, 0.42, 0.56], [0.09, 0.4, 0.035], C.dark, { nu: 12, nv: 6 }); box(p, [0, 0.5, 0.6], [0.1, 0.08, 0.03], C.light, { nu: 12, nv: 6 });
  // what is thrown in it
  torus(p, [-0.3, 0.72, 0.05], 0.24, 0.1, C.darkMetal, { M: rotX(1.1), nu: 16 }); torus(p, [0.28, 0.78, -0.08], 0.2, 0.09, C.light, { M: mm(rotY(0.8), rotX(0.9)), nu: 16 });
  cyl(p, [0.0, 0.55, 0.2], 0.16, 0.3, C.steel, { M: rotZ(0.9), nu: 12 }); box(p, [0.45, 0.62, 0.22], [0.16, 0.12, 0.13], C.rustDark, { M: rotZ(0.4) }); box(p, [-0.5, 0.6, -0.25], [0.14, 0.14, 0.1], C.light, { M: rotX(0.5) });
  pipe(p, [[-0.1, 0.6, -0.3], [0.1, 0.95, -0.25], [0.5, 1.0, -0.3]], 0.05, C.copper);
});

// ------------------------------------------------------------------ write it
const materials = [{ name: 'matte', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.95 } }]; // (saveSoft adds: plain - the colours that will glow; metal - with its grain, kept low: there is no sky to mirror; decal - the pictures)
// ------------------------------------------------------------------ the room's lamps
// where each lamp's light comes from (game metres), its colour, how strong (candela) and how far it reaches (m).
// Every number is the programmer's first guess. shadow: this lamp casts shadows (five of the nine: each costs six
// more drawings of the room, so the small fill lights do without).
const from = (at, yaw, local) => add(at, mv(rotY(yaw), local));
const LIGHTS = [
  { name: 'bench_lamp', at: from([-4.5, 0, -3.05], 0.22, [-0.6, 1.5, 0.05]), color: 0xffb060, intensity: 7, distance: 6, shadow: true },
  { name: 'wall_lamp', at: [-6.0, 2.4, -2.5], color: 0xffa040, intensity: 9, distance: 7 },
  { name: 'door_lamp', at: [-2.75, 2.45, 5.5], color: 0xffa848, intensity: 12, distance: 6, shadow: true },
  { name: 'engine_vent', at: [4.95, 1.2, -3.3], color: 0xff7a28, intensity: 10, distance: 5.5, shadow: true },
  { name: 'engine_lamp', at: [3.7, 2.5, -5.0], color: 0xffa040, intensity: 10, distance: 5 },
  { name: 'stove', at: [5.0, 0.35, 3.3], color: 0xff6a20, intensity: 5, distance: 3.5, shadow: true },
  { name: 'screens', at: [0, 2.3, -5.0], color: 0x48e0d0, intensity: 12, distance: 6 },
  { name: 'window', at: [0, 3.0, -5.9], color: 0x7868d8, intensity: 12, distance: 8 },
  { name: 'room', at: [0.5, 4.2, 0.5], color: 0xffd8b0, intensity: 38, distance: 14, shadow: true }, // one soft lamp high over the middle, so the floor and he are seen
];
const GRAIN = 0.8; // how many times the grain repeats in a metre
const isIn = (set) => (u, v) => { const k = Object.keys(C0).find((q) => C0[q][0] === u && C0[q][1] === v); return set.has(k); };
saveSoft({ name: 'hub', script: 'build-hub.mjs', joints, materials, palette: pal, scale: SCALE, outDir, detail: { png: clothTile.png(), metalColor: metalTile.png(), metalRough: roughTile.png(), density: GRAIN / SCALE, tint: wear, cloth: (u, v) => !isIn(GLOW)(u, v), metal: isIn(METALS) }, external: GAME });
// the glowing picture goes into the model after it is written: the pictures' material shines with it
{ fs.writeFileSync(path.join(outDir, 'hub_glow.png'), glow.png()); if (!GAME) fs.writeFileSync(path.join(outDir, 'hub_lights.json'), JSON.stringify(LIGHTS, null, 1)); }
// (the game takes every picture from the files beside the model and gives the materials theirs by name:
// src/world/hubView.js; its lamps are written as a module the game reads)
if (GAME) fs.writeFileSync(path.join(root, 'src', 'world', 'hubLights.data.js'), ["// Written by tools/build-hub.mjs --game: the lamps of the hub's room (game metres; at: where the light comes from,", '// intensity in candela, distance: how far it reaches, shadow: it casts shadows). Change them in the builder.', 'export const HUB_LIGHTS = ' + JSON.stringify(LIGHTS, null, 1) + ';', ''].join(String.fromCharCode(10)));
else {
  const file = path.join(outDir, 'hub.glb'), g = fs.readFileSync(file), jl = g.readUInt32LE(12), json = JSON.parse(g.subarray(20, 20 + jl).toString('utf8')), bin = g.subarray(20 + jl);
  json.images.push({ name: 'hub_glow', uri: 'hub_glow.png' }); json.textures.push({ sampler: 0, source: json.images.length - 1 });
  const m = json.materials.find((q) => q.name === 'decal'); m.emissiveTexture = { index: json.textures.length - 1 }; m.emissiveFactor = [1, 1, 1]; m.extensions = { KHR_materials_emissive_strength: { emissiveStrength: 2.2 } }; json.extensionsUsed = ['KHR_materials_emissive_strength'];
  let jb = Buffer.from(JSON.stringify(json)); jb = Buffer.concat([jb, Buffer.alloc((4 - (jb.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(20); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + jb.length + bin.length, 8); head.writeUInt32LE(jb.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  fs.writeFileSync(file, Buffer.concat([head, jb, bin])); }

// the study's pictures (tools/render-study.mjs reads them): the room is far wider than a figure, so it brings its own views
if (!GAME) {
  const K = SCALE, glbs = ['tests/screens/hub/model/hub.glb', 'assets/models/roblin.glb'];
  // the study shows it as it is meant to be seen: the studio's lights almost out, the room's own lamps on, a little bloom
  const lit = { studio: 0.2, sky: 0x8088b8, ground: 0x30242a, keyColor: 0xb8c0ff, env: 0.25, exposure: 1.15, bg: 0x0d0b10, ink: '#e8e0cc', bloom: { strength: 0.45, radius: 0.6, threshold: 0.82 }, shadows: true, lights: LIGHTS.map((L) => ({ at: mul(L.at, K), color: L.color, intensity: L.intensity * K * K, distance: L.distance * K, shadow: !!L.shadow })) };
  const room = { glbs, stand: 0, order: 'XYZ', camY: 1.0, lookY: 1.0, offset: [0, 0, 0.3 * K], ...lit };
  const at = (x, z, more) => ({ ...lit, glbs, stand: 0, order: 'XYZ', offset: [-x * K, 0, -z * K], pitch: 0.5, dist: 9, camY: 1.0, lookY: 1.0, ...more });
  const views = {
    '10_whole': { w: 1400, h: 950, views: [['1 the whole home, as in the concept', 0, { ...room, pitch: 0.58, dist: 21 }]] },
    '11_cameras': { w: 1000, h: 800, views: [['2 the game camera (45 degrees)', 0, { ...room, pitch: Math.PI / 4, dist: 25 }], ['3 from above', 0, { ...room, pitch: 1.45, dist: 27 }]] },
    '12_left_back': { w: 700, h: 640, views: [['4 the workbench', -0.2, at(-4.4, -2.6, {})], ['5 the cockpit', 0, at(0, -4.8, { dist: 10, lookY: 1.4, camY: 1.4 })], ['6 the engine', 0.25, at(4.6, -3.8, { lookY: 1.2, camY: 1.2 })]] },
    '13_right_front': { w: 700, h: 640, views: [['7 the hammock and the locker', 0.25, at(4.9, 0.2, { pitch: 0.62 })], ['8 the stove corner', 0.1, at(4.8, 2.6, { dist: 8, pitch: 0.7 })], ['9 the door, the crates, the scrap', 0, at(-2.2, 5.2, { dist: 10, pitch: 0.4 })]] },
    turn: { w: 900, h: 700, nums: [10, 11], more: [{ ...room, pitch: 0.5, dist: 24 }, { ...room, pitch: Math.PI / 4, dist: 26 }], labels: ['turning', 'turning, the game camera'] },
  };
  fs.writeFileSync(path.join(outDir, 'views.json'), JSON.stringify(views, null, 1));
}
