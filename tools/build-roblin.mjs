// Roblin, the player's goblin, after the concept sheet art-reference/character-concepts/roblin-sci-fi-jeans-v2.png:
// a big head with leaf ears and a bulb of a nose, a lean hunched trunk in a torn vest, long arms and
// big hands, baggy patched jeans with knee panels and a hip module, heavy black boots.
// Usage: node tools/build-roblin.mjs [--game]   (default: the study, tests/screens/roblin/model/)
//
// Built with tools/lib/skin.mjs: sculpted from distance fields, ONE skin from the scalp to the
// fingertips, every corner following up to four joints (skinning), so the head, the neck, the waist,
// the shoulders bend like a body. Centimetres here, metres in the file. Faces +Z, stands on y = 0,
// +X is HIS left. The bind pose is an A-pose: every joint's rest turn is none.
//
// Joints: root > pelvis > spine > chest > neck > head > ear_l, ear_r
//         chest > shoulder_l > elbow_l > wrist_l > grip_l   (and _r)
//         wrist_l > fingers_l > fingertips_l, wrist_l > thumb_l > thumbtip_l   (and _r): the hand closes
//         root > stain, blood_1 .. blood_5: the blue blood he spits in `death` and the stain it leaves (out of sight in every other clip)
//         root > knife: the knife's own joint. Every clip keeps it in the sheath on his right hip (it goes with the pelvis); in
//                `melee` his right hand draws it, cuts and puts it back. Meshes roblin_knife, roblin_knifegrip; the sheath is on the pelvis.
//         root > gun: the pistol's own joint. Every clip puts it in his left hand (on grip_l); in `death` it falls.
// The pistol (the concept's "starter sidearm") lies in his LEFT hand; it is three
// meshes of its own (roblin_gun, roblin_gungrip, roblin_guncell), so the game can hide it.
//         pelvis > hip_l > knee_l > ankle_l                 (and _r)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Palette, Part, blob, tubeAlong, capsule, add, sub, mul, dot, cross, len, unit, lerp, basis, rotX } from './lib/soft.mjs';
import { sstep, smin, smax, mix3, clamp01, noise3, fbm3, sSphere, sEll, sCap, sBox, snap, grad, sculptBand, clipPart, edgeLoops, creaseShade, qId, qAxis, qMul, qInv, qRot, qFromBasis, Skeleton, saveSkinned } from './lib/skin.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const game = process.argv.includes('--game'), NAME = 'roblin';
const outDir = game ? path.join(root, 'assets', 'models') : path.join(root, 'tests', 'screens', NAME, 'model');
const S = 0.01; // centimetres -> metres
const CELL = { skin: 0.66, jeans: 1.0, boots: 0.85, shirt: 0.7 }; // the size of a face on each sculpted piece (cm)
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
const ax = (p) => [Math.abs(p[0]), p[1], p[2]]; // the body is built for his left and mirrored
const mir = (p) => [-p[0], p[1], p[2]];

// ------------------------------------------------------------------ colours (numbered: a shape carries its colour's number)
const COL = {}, RGB = [];
for (const [n, h] of Object.entries({
  skin: 0x8ea63a, skinDark: 0x5f7a2b, lid: 0x6d8430, blotch: 0x6f5f2c, nose: 0xb46c4c, earIn: 0xb9705a, lip: 0x5d7029, mouth: 0x42201a, nail: 0x3d3622,
  tooth: 0xe6d49a, hair: 0x3a3022, eye: 0xe9c23f, pupil: 0x14100c,
  shirt: 0xd2c6a4, stain: 0x8f6a44, denim: 0x2a3454, denimWorn: 0x586a8a, pad: 0x323c54, tech: 0x24283a, stitch: 0xb58a4c, dirt: 0x6a543a, fray: 0xb9a584,
  boot: 0x2b2a2b, sole: 0x1c1b1d, scuff: 0x6d6258, leather: 0x70482a, leatherDark: 0x4a2f1c, metal: 0x9a9c98, rust: 0x8a4f2a, glow: 0x4fe6d8,
})) { COL[n] = RGB.length; RGB.push([(h >> 16) & 255, (h >> 8) & 255, h & 255]); }
const C = (n) => { if (COL[n] === undefined) throw new Error('no colour ' + n); return [COL[n], 0]; };
const rgb = (n) => RGB[COL[n]];

// ------------------------------------------------------------------ the joints (bind pose, cm)
const SH = [13.5, 80, 0], EL = [27, 63.9, 0], WR = [39, 48.7, 5]; // his left shoulder, elbow, wrist
const HIP = [8.2, 50, 0], KNEE = [10.8, 30.5, 1.5], ANK = [12.8, 11, 0];
const HS = 1.12, HPIV = [0, 91, 1]; // the head is modelled at one size and worn bigger (the concept's head is a third of him): its own space <-> the world
const hR = (p) => [HPIV[0] + (p[0] - HPIV[0]) / HS, HPIV[1] + (p[1] - HPIV[1]) / HS, HPIV[2] + (p[2] - HPIV[2]) / HS], hW = (p) => [HPIV[0] + (p[0] - HPIV[0]) * HS, HPIV[1] + (p[1] - HPIV[1]) * HS, HPIV[2] + (p[2] - HPIV[2]) * HS];
const dU = unit(sub(EL, SH)), dF = unit(sub(WR, EL));
const hFz = unit(sub(Z, mul(dF, dF[2]))), hPn = cross(dF, hFz); // the hand: its width (thumb side, forward) and the way the palm faces (in, to the leg)
const EAR0 = [12, 104.5, -1], e1 = unit([0.93, 0.3, -0.22]), e2 = unit(sub(Y, mul(e1, e1[1]))), e3 = cross(e1, e2), EARL = 24; // the ear: its root, length axis, height axis, the way it faces
const GRIP = add(WR, add(mul(dF, 6.8), mul(hPn, 2.9)));
const HP = (a, f, n) => add(WR, add(mul(dF, a), add(mul(hFz, f), mul(hPn, n)))); // a point in the hand: along it, across it (thumb side +), out of the palm
const toH = (p) => { const d = sub(p, WR); return [dot(d, dF), dot(d, hFz), dot(d, hPn)]; }; // ... and back
// the knuckles: the three fingers fold as one at their roots and again at their middles; the thumb at its root and its middle
const FK0 = HP(10.2, 0, 0.2), FD1 = unit(add(dF, mul(hPn, 0.22))), FK1 = add(FK0, mul(FD1, 4.8 * 1.08));
const TK0 = HP(3.8, 4.1, 0.6), TD1 = unit(add(add(mul(hFz, 0.85), mul(dF, 0.5)), mul(hPn, 0.2))), TK1 = add(TK0, mul(TD1, 4.6)), TD2 = unit(add(add(mul(hFz, 0.45), mul(dF, 0.8)), mul(hPn, 0.45)));
const joints = [
  { name: 'root', parent: null, at: [0, 0, 0] }, { name: 'gun', parent: 'root', at: GRIP }, { name: 'knife', parent: 'root', at: [0, 0, 0] }, { name: 'knife_1', parent: 'knife', at: [0, 0, 0] }, { name: 'knife_2', parent: 'knife_1', at: [0, 0, 0] }, { name: 'knife_3', parent: 'knife_2', at: [0, 0, 0] },
  { name: 'stain', parent: 'root', at: [0, 0, 0], size: 0.001 }, ...[1, 2, 3, 4, 5].map((k) => ({ name: 'blood_' + k, parent: 'root', at: [0, 0, 0], size: 0.001 })),
  { name: 'pelvis', parent: 'root', at: [0, 52, 0] }, { name: 'spine', parent: 'pelvis', at: [0, 60, 0] }, { name: 'chest', parent: 'spine', at: [0, 69, 0.5] },
  { name: 'neck', parent: 'chest', at: [0, 84, -0.5] }, { name: 'head', parent: 'neck', at: [0, 90.5, 0.5] },
  { name: 'ear_l', parent: 'head', at: hW(add(EAR0, mul(e1, 4))) }, { name: 'ear_r', parent: 'head', at: mir(hW(add(EAR0, mul(e1, 4)))) },
  ...[['l', (p) => p], ['r', mir]].flatMap(([s, m]) => [
    { name: 'shoulder_' + s, parent: 'chest', at: m(SH) }, { name: 'elbow_' + s, parent: 'shoulder_' + s, at: m(EL) }, { name: 'wrist_' + s, parent: 'elbow_' + s, at: m(WR) }, { name: 'grip_' + s, parent: 'wrist_' + s, at: m(GRIP) },
    { name: 'fingers_' + s, parent: 'wrist_' + s, at: m(FK0) }, { name: 'fingertips_' + s, parent: 'fingers_' + s, at: m(FK1) }, { name: 'thumb_' + s, parent: 'wrist_' + s, at: m(TK0) }, { name: 'thumbtip_' + s, parent: 'thumb_' + s, at: m(TK1) },
    { name: 'hip_' + s, parent: 'pelvis', at: m(HIP) }, { name: 'knee_' + s, parent: 'hip_' + s, at: m(KNEE) }, { name: 'ankle_' + s, parent: 'knee_' + s, at: m(ANK) },
  ]),
];

// ================================================================== the skin's shapes (for x >= 0; ax() mirrors)
// trunk
const fChest = sEll([0, 74, 0.5], [11.5, 9.5, 7.6]), fBack = sEll([0, 77, -3.2], [10, 7.5, 6]), fBelly = sEll([0, 63, 1.2], [9.8, 9.5, 7.6]), fPelvis = sEll([0, 54, 0], [9.4, 7, 7]);
const fShoulder = sSphere(SH, 5), fClav = sCap([3, 84.3, -1], [12.5, 81.5, -0.5], 3.6, 3.8);
const trunkOnly = (q) => { let d = smin(fChest(q), fBack(q), 4); d = smin(d, fBelly(q), 4); d = smin(d, fPelvis(q), 4); d = smin(d, fShoulder(q), 3); return smin(d, fClav(q), 3); };
const neckF = sCap([0, 82, -1.5], [0, 93, 0.5], 4.9, 4.6);
// arm and hand
const fUpper = sCap(SH, EL, 4.4, 3.7), fBicep = sCap(add(add(SH, mul(dU, 4)), [0, 0, 0.9]), add(add(SH, mul(dU, 14)), [0, 0, 0.9]), 4.6, 4.2);
const fFore = sCap(EL, WR, 4.2, 3.1), fForeB = sCap(add(EL, mul(dF, 2)), add(EL, mul(dF, 9)), 4.6, 3.9);
const fPalm = sEll(HP(6, 0, 0.2), [2.6, 6.4, 5.4], basis(hPn, dF, hFz));
const fingerCaps = [], NAILS = [], FING = [];
for (const [f, spread, L] of [[3.75, 0.27, 1], [0, 0, 1.08], [-3.75, -0.27, 0.92]]) {
  const k0 = HP(10.2, f, 0.2), d1 = unit(add(add(dF, mul(hPn, 0.22)), mul(hFz, spread))), k1 = add(k0, mul(d1, 4.8 * L)), d2 = unit(add(add(dF, mul(hPn, 0.75)), mul(hFz, spread))), k2 = add(k1, mul(d2, 4.0 * L));
  FING.push({ k1, mid: unit(add(d1, d2)) }); fingerCaps.push(sCap(k0, k1, 1.7, 1.55), sCap(k1, k2, 1.55, 1.25)); NAILS.push(add(k2, add(mul(d2, 0.7), mul(hPn, -0.9))));
}
{ const k0 = HP(3.8, 4.1, 0.6), d1 = unit(add(add(mul(hFz, 0.85), mul(dF, 0.5)), mul(hPn, 0.2))), k1 = add(k0, mul(d1, 4.6)), d2 = unit(add(add(mul(hFz, 0.45), mul(dF, 0.8)), mul(hPn, 0.45))), k2 = add(k1, mul(d2, 3.6));
  fingerCaps.push(sCap(k0, k1, 2.1, 1.85), sCap(k1, k2, 1.85, 1.5)); NAILS.push(add(k2, add(mul(d2, 0.7), mul(hFz, 0.9)))); }
const handF = (q) => { let d = fingerCaps[0](q); for (let k = 1; k < fingerCaps.length; k++) d = Math.min(d, fingerCaps[k](q)); return smin(fPalm(q), d, 1.6); };
const armAll = (q) => smin(smin(smin(fUpper(q), fBicep(q), 2), smin(fFore(q), fForeB(q), 2), 2.2), handF(q), 2);
// head
const fCran = sEll([0, 106, 0.5], [14.5, 13, 14]), fJaw = sEll([0, 97.5, 3.5], [12.3, 10.5, 12.2]), fChin = sEll([0, 90, 9.5], [6.5, 4.5, 5]), fCheek = sSphere([7.4, 99, 10.6], 4.6);
const fBrow = sCap([2.4, 109.4, 14.3], [10.6, 111.8, 11], 2.9, 1.9), fBridge = sCap([0, 108, 13.5], [0, 103.6, 19], 2.6, 3.0);
const fNoseA = sCap([0, 103.6, 19], [0, 101.3, 24.6], 3.0, 2.1), fNoseB = sCap([0, 101.3, 24.6], [0, 99.0, 28.8], 2.1, 1.15), fBulb = (q) => Math.min(fNoseA(q), fNoseB(q)), fWing = sSphere([2.9, 100.7, 17.6], 2.2); // (fBulb: the nose's point, drooping a little)
const EYE = [6.6, 106, 10.6], EYE_R = 3.6, fSocket = sSphere([6.6, 106.1, 11.3], 4.35);
const LID_R = 3.98, lidUn = unit([-0.42, 1, 0.1]), lidLn = unit([0.1, -1, 0.12]), LID_U = 1.15, LID_L = 2.6; // the lids: caps of a ball round the eye, above / below a slanted line (the inner end lower: a scowl)
const earUV = (q) => { const d = sub(q, EAR0); return [dot(d, e1), dot(d, e2), dot(d, e3)]; };
const earShape = (u) => { const s = clamp01(u / EARL); return { s, h: 7.6 * Math.sin(Math.PI * s ** 0.6) ** 0.75 + 0.01, c: 2.5 * s * s, t: 1.75 - 0.6 * s }; };
const fEar = (q) => {
  const [u, v, w] = earUV(q), { s, h, c, t } = earShape(u), vv = Math.max(-1, Math.min(1, (v - c) / h));
  const w0 = -3.0 * (1 - vv * vv) * Math.sin(Math.PI * s ** 0.8), r = t * 0.98; // cupped: the middle pushed back, the rim forward
  const a = Math.abs(v - c) - (h - r), b = Math.abs(w - w0) - (t - r);
  return Math.max(Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r, -u - 3, u - EARL);
};
const faceBare = (q) => smin(smin(smin(fCran(q), fJaw(q), 4), fChin(q), 3), fCheek(q), 3); // the face without brow and nose
const headBase = (q) => { let d = faceBare(q); d = smin(d, fBrow(q), 3.5); d = smin(d, fBridge(q), 2); d = smin(d, fBulb(q), 1.5); return smin(d, fWing(q), 1.2); };
// the mouth: nearly closed, a little crooked (his left corner higher), a lip ridge round a thin slot (the designer: not always smiling)
const MOUTH = (() => {
  const key = [[-6.0, 93.3], [-3.1, 92.9], [0, 92.8], [3.3, 93.1], [6.6, 94.2]], pts = [];
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let k = 0; k < key.length - 1; k++) for (let j = 0; j < 4; j++) { const P = (i) => key[Math.max(0, Math.min(key.length - 1, i))]; pts.push([0, 1].map((c) => cr(P(k - 1)[c], P(k)[c], P(k + 1)[c], P(k + 2)[c], j / 4))); }
  pts.push(key.at(-1));
  return pts.map(([x, y]) => { let z = 30; while (z > 0 && faceBare(ax([x, y, z])) > 0) z -= 0.1; return [x, y, z - 0.2]; });
})();
const mouthAt = (t) => { const k = Math.min(MOUTH.length - 1.001, t * (MOUTH.length - 1)), i = Math.floor(k), u = k - i; return [0, 1, 2].map((c) => lerp(MOUTH[i][c], MOUTH[i + 1][c], u)); };
const mouthTaper = (t) => Math.sin(Math.PI * clamp01(t)) ** 0.45;
const chain = (pts, rOf, shift = [0, 0, 0]) => { const caps = pts.slice(1).map((p, k) => sCap(add(pts[k], shift), add(p, shift), rOf(k / (pts.length - 1)), rOf((k + 1) / (pts.length - 1)))); return (p) => { let d = 1e9; for (const c of caps) { const v = c(p); if (v < d) d = v; } return d; }; };
const fLips = chain(MOUTH, (t) => 1.2 + 1.15 * mouthTaper(t)), slotR = (t) => 0.25 + 0.5 * mouthTaper(t);
const fSlotA = chain(MOUTH, slotR, [0, 0, 1.7]), fSlotB = chain(MOUTH, slotR, [0, 0.1, -1.2]), fSlotC = chain(MOUTH, (t) => 0.5 + 1.3 * mouthTaper(t), [0, 0.2, -3.4]);
const mouthF = (p) => Math.min(fSlotA(p), fSlotB(p), fSlotC(p));
const headF = (p) => HS * headRaw(hR(p));
const headRaw = (p) => {
  const q = ax(p); let d = smin(headBase(q), fEar(q), 2.5);
  d = smin(d, fLips(p), 2.2);
  d = smax(d, -fSocket(q), 1.2);
  return smax(d, -mouthF(p), 1.0);
};
const skinF = (p) => { const q = ax(p); return smin(smin(smin(trunkOnly(q), neckF(q), 3.5), armAll(q), 3), headF(p), 3.5); };

// ================================================================== the jeans' shapes
const jPelvis = sEll([0, 52.5, -0.4], [10.4, 6.6, 8.2]), jSeat = sEll([4.8, 50.5, -4.2], [6.2, 6.4, 5.6]);
const jWaist = (q) => Math.max(trunkOnly(q) - 1.2, Math.abs(q[1] - 54.5) - 4.2); // the waistband hugs the body: the jeans are as wide as he is there, no wider
const jThigh = sCap([7.4, 50, 0], KNEE, 7.5, 6.9), jShin = sCap(KNEE, [12.9, 15, 0.3], 6.9, 7.9), jPad = sEll(add(KNEE, [0.3, 0.3, 6.7]), [5.4, 6, 2.8]);
const jCuff = sCap([12.6, 25, -2.4], [12.8, 15, -3.2], 8.5, 9.2); // the leg widens over the boot: its shaft is wholly inside (the designer: the boots were clipping the hems)
const jFolds = (p) => {
  const stack = 0.45 * Math.sin(p[1] * 1.1 + 5 * noise3(p[0] * 0.1, p[1] * 0.03, p[2] * 0.1)) * sstep(16, 20, p[1]) * sstep(31, 24, p[1]); // the leg sags in a few folds onto the boot
  return stack + 0.6 * (fbm3(p, 0.16, 2, 4) - 0.5);
};
const jeansF = (p) => { const q = ax(p); let d = smin(jPelvis(q), jSeat(q), 4); d = smin(d, jWaist(q), 2); d = smin(d, smin(jThigh(q), smin(jShin(q), jCuff(q), 3.5), 2.5), 3); d = smin(d, jPad(q), 1.0); return d - jFolds(p); };

// ================================================================== the boots' shapes (his left; toes a little out)
const BYAW = 0.2, BS = 1.22, bLocal = (q) => { const x = q[0] - ANK[0], z = q[2], c = Math.cos(BYAW), s = Math.sin(BYAW); return [(x * c - z * s) / BS, q[1] / BS, (x * s + z * c) / BS]; }; // the boot is modelled at one size and worn BS bigger
const bToe = sEll([0, 6.0, 8.2], [6.1, 4.9, 7.3]), bInstep = sCap([0, 6.5, -3], [0, 5.8, 7], 5.7, 5.3), bHeel = sEll([0, 6.5, -4.6], [5.6, 6.3, 5.3]), bShaft = sCap([0, 8, -2.6], [0, 15, -2.9], 5.7, 6.0);
const bUpper = (l) => smin(smin(bToe(l), bInstep(l), 2), smin(bHeel(l), bShaft(l), 2), 2);
const bSole = (l) => {
  const zc = Math.max(-4.5, Math.min(10, l[2])), r = lerp(5.9, 6.7, (zc + 4.5) / 14.5), a = Math.hypot(l[0], l[2] - zc) - r + 0.7, b = Math.abs(l[1] - 1.9) - 1.9 + 0.7;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.7;
};
const bootLocal = (l) => {
  let d = smin(bUpper(l), bSole(l), 0.5);
  d = smin(d, Math.max(Math.hypot(Math.max(bUpper(l), -9), l[2] - 5.6) - 0.5, 3.8 - l[1]), 0.4); // the toe cap's seam
  d = smax(d, -Math.max(Math.abs(l[2] - 1.4) - 1.9, l[1] - 1.25), 0.4); // the arch between heel and tread
  const zm = ((l[2] + 100.8) % 4.2) - 2.1;
  return smax(d, -Math.max(Math.abs(zm) - 0.85, l[1] - 2.3, 4.5 - Math.abs(l[0])), 0.3); // lugs cut into the sole's edge
};
const bootF = (p) => BS * bootLocal(bLocal(ax(p)));

// ================================================================== the vest
const neckHole = sEll([0, 86, 1.5], [6.3, 11, 9.5], rotX(-0.35)), armHole = sCap([15.6, 82.5, 0], [15.8, 72, 0.3], 4.9, 5.2); // straps about 4 cm wide over the shoulders
const shirtF = (p) => {
  const q = ax(p), low = sstep(72, 64, p[1]), off = 0.55 + 0.35 * sstep(58.5, 60.5, p[1]) + 0.7 * sstep(58.5, 60.5, p[1]) * Math.exp(-(((p[1] - 61.5) / 3) ** 2)); // it blouses a little over the belt it is tucked into
  const drape = 0.28 * Math.sin(Math.atan2(p[0], p[2]) * 7 + 2.5 * noise3(p[0] * 0.2, 3, p[2] * 0.2)) * low * sstep(57, 60, p[1]);
  return trunkOnly(q) - off - drape - 0.3 * low * (fbm3(p, 0.3, 2, 9) - 0.5); // smooth over the chest and the shoulders, a few soft folds lower down
};
const shirtMask = (p) => { // > 0 where there is cloth
  return Math.min(neckHole(p), armHole(ax(p)), p[1] - 55); // it ends inside the jeans
};

// everything solid, for the shade in the creases
const solidF = (p) => Math.min(skinF(p), jeansF(p), bootF(p));

// ================================================================== which joints a corner follows
const softmin = (ds, tau = 1.3) => { const m = Math.min(...ds), w = ds.map((d) => Math.exp(-(d - m) / tau)), t = w.reduce((a, b) => a + b, 0); return w.map((x) => x / t); };
const nEl = unit(add(dU, dF)), nKn = unit(add(unit(sub(KNEE, HIP)), unit(sub(ANK, KNEE)))), dShin = unit(sub(ANK, KNEE));
// the body: trunk, neck, head, arm - whichever shape the corner belongs to, blended where they meet.
// armK: how much of the arm's pull is kept (the vest's straps follow the chest more than the arm);
// off: how far outside the trunk this surface lies
// the hand's share: [wrist, fingers, fingertips, thumb, thumbtip]
const fingD = (q) => { let d = 1e9; for (let k = 0; k < 6; k++) d = Math.min(d, fingerCaps[k](q)); return d; }, thumbD = (q) => Math.min(fingerCaps[6](q), fingerCaps[7](q)), TMID = unit(add(TD1, TD2));
function handW(q) {
  const g = toH(q), isT = sstep(0.6, -0.6, thumbD(q) - fingD(q));
  const wT = isT * sstep(-1.2, 1.2, dot(sub(q, TK0), TD1) - 0.6), wTT = sstep(-1, 1, dot(sub(q, TK1), TMID));
  const F = FING[g[1] > 1.9 ? 0 : g[1] < -1.9 ? 2 : 1];
  const wF = (1 - isT) * sstep(-1.3, 1.3, g[0] - 10.2), wFT = sstep(-1.1, 1.1, dot(sub(q, F.k1), F.mid));
  return [1 - wT - wF, wF * (1 - wFT), wF * wFT, wT * (1 - wTT), wT * wTT];
}
function bodyW(p, { armK = 1, off = 0 } = {}) {
  const s = p[0] >= 0 ? 'l' : 'r', q = ax(p);
  let [gT, gN, gH, gA] = softmin([trunkOnly(q) - off, neckF(q), headF(p), armAll(q)]);
  gT += gA * (1 - armK); gA *= armK;
  const wS = sstep(55.5, 64.5, p[1]), wC = sstep(64.5, 73.5, p[1]);
  const wf = sstep(-3, 3, dot(sub(q, EL), nEl)), wh = sstep(-2, 2, dot(sub(q, WR), dF));
  const qh = ax(hR(p)), we = gH * sstep(3.5, 10, earUV(qh)[0]) * (qh[0] > 13 ? 1 : 0);
  const wW = gA * wf * wh, hw = wW > 0.004 ? handW(q) : [1, 0, 0, 0, 0];
  return [['pelvis', gT * (1 - wS)], ['spine', gT * wS * (1 - wC)], ['chest', gT * wS * wC], ['neck', gN], ['head', gH - we], ['ear_' + s, we],
    ['shoulder_' + s, gA * (1 - wf)], ['elbow_' + s, gA * wf * (1 - wh)], ['wrist_' + s, wW * hw[0]],
    ['fingers_' + s, wW * hw[1]], ['fingertips_' + s, wW * hw[2]], ['thumb_' + s, wW * hw[3]], ['thumbtip_' + s, wW * hw[4]]];
}
function legW(p) {
  const s = p[0] >= 0 ? 'l' : 'r', o = s === 'l' ? 'r' : 'l', q = ax(p);
  const wl = sstep(-2, 6, Math.min(jPelvis(q), jSeat(q)) - Math.min(jThigh(q), jShin(q))) * sstep(58, 50, p[1]); // the waistband stays with the pelvis
  const own = wl * (0.5 + 0.5 * sstep(0, 2.5, q[0])), wk = sstep(-3.5, 3.5, dot(sub(q, KNEE), nKn)), wa = sstep(-2.5, 2.5, dot(sub(q, ANK), dShin));
  return [['pelvis', 1 - wl], ['hip_' + s, own * (1 - wk)], ['knee_' + s, own * wk * (1 - wa)], ['ankle_' + s, own * wk * wa], ['hip_' + o, wl - own]];
}
const bootW = (p) => { const s = p[0] >= 0 ? 'l' : 'r', w = sstep(10.5, 17, p[1]); return [['ankle_' + s, 1 - w], ['knee_' + s, w]]; };
const only = (j) => () => [[j, 1]];

// ================================================================== paint (colour per corner, 0..255)
const lit = (c, p, n, F = solidF, deep = 0.5) => { const sh = creaseShade(F, p, n), k = (1 - deep + deep * sh) * (0.93 + 0.1 * n[1]); return [c[0] * k, c[1] * k * (0.97 + 0.03 * sh), c[2] * k * (0.94 + 0.06 * sh)]; }; // darker and a little warmer in the creases, lighter on top
const NAILS_ALL = [...NAILS, ...NAILS.map(mir)];
function paintSkin(p, n) {
  const q = ax(p);
  let c = mix3(rgb('skin'), rgb('skinDark'), sstep(0.35, 0.75, fbm3(p, 0.11, 3, 1)) * 0.75);
  c = mix3(c, rgb('blotch'), sstep(0.6, 0.68, fbm3(p, 0.2, 3, 5)) * 0.7); // the brown patches
  c = mix3(c, [c[0] * 1.12, c[1] * 1.1, c[2] * 0.95], sstep(0.55, 0.8, noise3(p[0] * 1.3, p[1] * 1.3, p[2] * 1.3)) * 0.5); // fine speckle
  if (p[1] > 86) { // the head, in its own space
    const ph = hR(p), qh = ax(ph), nose = Math.min(fBulb(qh), fWing(qh), fBridge(qh) + 1.6);
    c = mix3(c, rgb('skinDark'), sstep(2.4, -0.4, nose) * (0.2 + 0.3 * sstep(20, 28, ph[2]))); // the nose is his own green, a little deeper towards the point
    const [eu, ev] = earUV(qh), es = earShape(eu);
    if (qh[0] > 13 && eu > 2) c = mix3(c, rgb('earIn'), sstep(0.15, 0.5, dot(n, [Math.sign(p[0]) * e3[0], e3[1], e3[2]])) * sstep(1.0, 0.72, Math.abs(ev - es.c) / es.h) * sstep(2, 6, eu) * sstep(EARL, EARL - 4, eu) * 0.85);
    c = mix3(c, rgb('lip'), sstep(3.4, 2.2, fLips(ph)) * (ph[2] > 6 ? 0.6 : 0));
    c = mix3(c, rgb('mouth'), sstep(0.7, 0.1, mouthF(ph)));
  }
  for (const a of NAILS_ALL) c = mix3(c, rgb('nail'), sstep(1.0, 0.65, len(sub(p, a))));
  return lit(c, p, n, solidF, 0.55);
}
function paintShirt(p, n) {
  let c = mix3(rgb('shirt'), [186, 172, 138], sstep(0.4, 0.7, fbm3(p, 0.14, 3, 11)) * 0.7);
  c = mix3(c, rgb('stain'), sstep(0.58, 0.72, fbm3(p, 0.19, 3, 13)) * 0.6);
  c = mix3(c, rgb('dirt'), sstep(64, 56, p[1]) * 0.25); // grubbier towards the belt
  return lit(c, p, n, (x) => Math.min(solidF(x) + 0.4, shirtF(x) + 1.2), 0.45);
}
function paintJeans(p, n, base) {
  if (base === COL.stitch) return lit(rgb('stitch'), p, n, solidF, 0.3);
  const q = ax(p), pad = sstep(0.75, 0.25, jPad(q)), back = sstep(-1, -6, p[2] - KNEE[2]) * sstep(8, 2, Math.abs(p[1] - KNEE[1])) * 0.8;
  let c = mix3(rgb('denim'), [52, 62, 92], sstep(0.4, 0.7, fbm3(p, 0.13, 3, 21)));
  c = mix3(c, rgb('denimWorn'), sstep(0.5, 0.75, fbm3(p, 0.09, 2, 23)) * sstep(-2, 5, n[2] * 6 + 1) * sstep(20, 34, p[1]) * 0.75); // faded on the fronts of the thighs
  c = mix3(c, rgb('tech'), back * (1 - pad)); // the flexible charcoal fabric behind the knee
  c = mix3(c, mix3(rgb('pad'), [86, 96, 118], sstep(0.45, 0.7, fbm3(p, 0.4, 2, 25))), pad);
  c = mix3(c, rgb('fray'), sstep(0.74, 0.8, fbm3(p, 0.2, 3, 27)) * sstep(20, 28, p[1]) * sstep(54, 48, p[1]) * 0.75); // a few worn-through spots
  c = mix3(c, rgb('dirt'), (sstep(24, 13, p[1]) * 0.55 + pad * 0.25) * sstep(0.3, 0.6, fbm3(p, 0.25, 2, 29)));
  return lit(c, p, n, solidF, 0.5);
}
function paintBoot(p, n) {
  const l = bLocal(ax(p)), sole = sstep(3.9, 3.3, l[1]);
  let c = mix3(rgb('boot'), [58, 54, 52], sstep(0.4, 0.7, fbm3(p, 0.25, 3, 31)));
  c = mix3(c, rgb('scuff'), sstep(0.5, 0.8, fbm3(p, 0.35, 3, 33)) * sstep(4, 11, l[2]) * 0.45); // a scuffed toe
  c = mix3(c, rgb('sole'), sole);
  c = mix3(c, rgb('dirt'), sstep(9, 1, p[1]) * sstep(0.35, 0.65, fbm3(p, 0.3, 2, 35)) * 0.75);
  return lit(c, p, n, solidF, 0.5);
}
const paintFlat = (deep = 0.4, speck = 0.12) => (p, n, base) => { const c = RGB[base], k = 1 - speck + 2 * speck * fbm3(p, 0.7, 2, base); return lit([c[0] * k, c[1] * k, c[2] * k], p, n, solidF, deep); };
const paintMetal = (p, n, base) => { let c = mix3(RGB[base], [70, 72, 72], sstep(0.45, 0.75, fbm3(p, 0.9, 2, 41)) * 0.6); c = mix3(c, rgb('rust'), sstep(0.62, 0.72, fbm3(p, 0.6, 3, 43)) * 0.85); return lit(c, p, n, solidF, 0.3); };
const paintEye = (p, n) => { const s = Math.sign(p[0]), d = unit(sub(p, hW([s * EYE[0], EYE[1], EYE[2]]))), g = unit([-s * 0.12, -0.2, 1]), a = Math.acos(Math.min(1, dot(d, g))); let c = mix3(rgb('eye'), [205, 140, 40], sstep(0.5, 1.0, a)); c = mix3(c, rgb('pupil'), sstep(0.43, 0.37, a)); return c; };

// ================================================================== meshing
const t0 = Date.now(), tick = (m) => console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s  ' + m);
const skin = new Part(); sculptBand(skin, skinF, [-60, 26, -20], [60, 128, 37], CELL.skin, C('skin')); tick('skin sculpted: ' + skin.tris);
const jeans = new Part(); sculptBand(jeans, jeansF, [-28, 10, -16], [28, 64, 16], CELL.jeans, C('denim')); tick('jeans: ' + jeans.tris);
const boots = new Part(); sculptBand(boots, bootF, [-29, -1.6, -17], [29, 28, 26], CELL.boots, C('boot')); tick('boots: ' + boots.tris);
const shirt = new Part(); sculptBand(shirt, shirtF, [-21, 48, -17], [21, 90, 16], CELL.shirt, C('shirt')); tick('vest: ' + shirt.tris);
clipPart(shirt, shirtMask);
clipPart(jeans, (p) => p[1] - (15.6 + 1.3 * (fbm3(p, 0.7, 2, 51) - 0.5))); // a frayed hem
clipPart(skin, (p) => Math.min(Math.max(2.5 - shirtMask(p), shirtF(p) + 0.35), jeansF(p) + 0.4)); // what the vest and the jeans hide is not drawn
tick('cut: skin ' + skin.tris + ', vest ' + shirt.tris + ', jeans ' + jeans.tris);

// the vest's ribbed binding round the neck and the armholes (not the torn hem)
const binding = new Part();
for (const L of edgeLoops(shirt, 0.7)) {
  const c = mul(L.pts.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / L.pts.length);
  if (c[1] < 70 || L.length < 20) continue;
  tubeAlong(binding, L.pts, L.nrm, [0.42, 0.5], C('shirt'), { nu: 6, closed: true });
}

// seams on the jeans: thin raised stitching laid on the surface
const seams = new Part();
const seamOn = (pts, closed = false, sec = [0.15, 0.27]) => { const on = pts.map((p) => snap(jeansF, p)), nr = on.map((p) => grad(jeansF, p)); tubeAlong(seams, on.map((p, k) => add(p, mul(nr[k], 0.06))), nr, sec, C('stitch'), { nu: 5, closed }); };
const legAxis = (y) => (y > KNEE[1] ? [0, 1, 2].map((c) => lerp(KNEE[c], HIP[c], (y - KNEE[1]) / (HIP[1] - KNEE[1]))) : [0, 1, 2].map((c) => lerp(ANK[c], KNEE[c], (y - ANK[1]) / (KNEE[1] - ANK[1]))));
for (const m of [(p) => p, mir]) {
  { const pts = []; for (let y = 54; y >= 18; y -= 1.5) { const a = legAxis(Math.min(y, 50)); pts.push(m([a[0] + 11, y, a[2] - 0.5])); } seamOn(pts); } // down the outside of the leg
  { const pts = []; for (let a = -0.95; a <= 1.91; a += 0.1) pts.push(m([9.4 + 10.5 * Math.sin(a), 42.6 - 2.6 * Math.cos(a), 0.8 + 10.5 * Math.cos(a)])); seamOn(pts); } // the curved panel seam round the thigh
  { const pts = []; for (let k = 0; k < 20; k++) { const t = (k / 20) * Math.PI * 2; pts.push(m(add(KNEE, [0.3 + 5.9 * Math.cos(t), 0.3 + 6.5 * Math.sin(t), 10]))); } seamOn(pts, true); } // round the knee panel
  { const pts = []; for (let k = 0; k < 20; k++) { const t = (k / 20) * Math.PI * 2, sq = (v) => Math.sign(v) * Math.abs(v) ** 0.55; pts.push(m([5.6 + 2.9 * sq(Math.cos(t)), 49.6 + 3.1 * sq(Math.sin(t)), -14])); } seamOn(pts, true); } // a back pocket
}
{ const pts = []; for (let y = 56; y >= 49.5; y -= 1.3) pts.push([1.1 + 1.6 * sstep(53, 49.5, y) ** 2 * -1, y, 13]); seamOn(pts); } // the fly

// the belt, its loops, the buckle, the hip module
const radial = (F, y, a, r0 = 30) => { let R = r0; while (R > 0 && F([Math.sin(a) * R, y, Math.cos(a) * R]) > 0) R -= 0.4; let lo = R, hi = R + 0.4; for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (F([Math.sin(a) * mid, y, Math.cos(a) * mid]) > 0) hi = mid; else lo = mid; } return lo; };
const waistF = (p) => Math.min(jeansF(p), trunkOnly(ax(p))), BELT_Y = 56.9;
const beltAt = (a, out = 0, dy = 0) => { const R = radial(waistF, BELT_Y, a) + out; return [Math.sin(a) * R, BELT_Y + dy, Math.cos(a) * R]; };
const belt = new Part(), loops = new Part(), metal = new Part(), glow = new Part();
{ const N = 72, as = Array.from({ length: N }, (_, k) => (k / N) * Math.PI * 2);
  tubeAlong(belt, as.map((a) => beltAt(a, 0.5)), as.map((a) => [Math.sin(a), 0, Math.cos(a)]), [0.6, 1.45], C('leather'), { nu: 10, closed: true });
  for (const dy of [-1.05, 1.05]) tubeAlong(belt, as.map((a) => beltAt(a, 1.05, dy)), as.map((a) => [Math.sin(a), 0, Math.cos(a)]), [0.14, 0.16], C('leatherDark'), { nu: 4, closed: true }); // stitching along both edges
  for (const a of [0.62, -0.62, 2.25, -2.25, Math.PI]) { const r = [Math.sin(a), 0, Math.cos(a)], pts = [-2.1, -1.6, -0.6, 0.6, 1.5, 1.75].map((dy) => add(beltAt(a, 0), add(mul(r, dy < -2 || dy > 1.7 ? -0.2 : 1.25), [0, dy, 0]))); tubeAlong(loops, pts, pts.map(() => r), [0.28, 0.75], C('denim'), { nu: 6 }); } // belt loops (their tops stay under the waistband's edge)
  // the buckle: a square steel frame, a prong, on the front
  { const c = beltAt(0, 1.35), n = 20, sq = (v) => Math.sign(v) * Math.abs(v) ** 0.4, pts = Array.from({ length: n }, (_, k) => { const t = (k / n) * Math.PI * 2; return add(c, [3.0 * sq(Math.cos(t)), 2.4 * sq(Math.sin(t)), 0]); });
    tubeAlong(metal, pts, pts.map(() => Z), [0.55, 0.6], C('metal'), { nu: 8, closed: true });
    capsule(metal, add(c, [-2.6, 0, 0.25]), add(c, [0.6, 0, 0.5]), 0.36, C('metal'), { nu: 8, nv: 6 });
    blob(metal, add(c, [0, 0, -0.35]), [2.6, 1.9, 0.35], C('leatherDark'), { e: 0.5, nu: 12, nv: 6 }); }
  // the utility module on his right hip: a worn metal box hung from the belt, a small cyan status light
  { const a = -1.12, r = [Math.sin(a), 0, Math.cos(a)], t = [Math.cos(a), 0, -Math.sin(a)], M = basis(t, Y, r), c = add(beltAt(a, 0), add(mul(r, 1.9), [0, -3.4, 0])), L = (x, y, z) => add(c, add(mul(t, x), add([0, y, 0], mul(r, z))));
    blob(metal, c, [2.5, 3.0, 1.6], C('metal'), { e: 0.32, nu: 24, nv: 12, M });
    blob(metal, L(0, 0.2, 1.35), [1.9, 2.3, 0.5], C('metal'), { e: 0.35, nu: 16, nv: 6, M }); // a raised lid
    for (const [x, y] of [[-1.8, 2.3], [1.8, 2.3], [-1.8, -2.3], [1.8, -2.3]]) blob(metal, L(x, y, 1.5), [0.3, 0.3, 0.22], C('metal'), { nu: 8, nv: 5, M }); // rivets
    blob(belt, L(0, 3.2, 0.2), [1.5, 1.9, 0.7], C('leatherDark'), { e: 0.5, nu: 12, nv: 6, M }); // the strap it hangs by
    blob(glow, L(0.9, -1.2, 1.75), [0.62, 0.36, 0.22], C('glow'), { e: 0.6, nu: 10, nv: 5, M });
    blob(metal, L(0.9, -1.2, 1.55), [0.95, 0.65, 0.28], C('leatherDark'), { e: 0.5, nu: 10, nv: 5, M }); } // the light's dark surround
}

// the pistol, after the concept's "starter sidearm": a chunky steel body with a fat muzzle, a glowing cell in a
// window on each side, three vent slots, a big trigger guard, a grip bound in cloth. Built in the left hand's own
// space [along the forearm (the barrel), across the hand (up, thumb side), out of the palm], where it lies in the grip.
const GN = 4.0, shear = (g) => [g[0] + 0.18 * (6.5 - g[1]), g[1], g[2]]; // (the grip leans back towards its butt)
// After the designer's sheet art-reference/character-concepts/roblin-starter-sidearm-views-v1.png: short and chunky, a box of a body with
// bevelled edges, a dark rounded cap behind, a fat blunt muzzle, two lugs on top; on its LEFT a yellow capsule in a window and three
// slanted slits, on its RIGHT a bolted plate; a square guard, a brown trigger, cloth round the grip, the butt bare with a bolt.
const GL = GN - 3.0, GR = GN + 3.0; // its left and right faces (its left is the back of his hand's side)
const gHandle = sBox([7.6, 0.2, GN], [1.8, 7.0, 1.3], 0.7), gButt = sBox([7.6, -6.2, GN], [2.45, 1.9, 1.8], 0.7), gWrap = sBox([7.6, 0.7, GN], [2.1, 4.9, 1.6], 0.9);
const gBody = sBox([15.6, 10.25, GN], [6.2, 3.75, 3.0], 0.6), gBack = sBox([7.6, 9.9, GN], [2.8, 3.5, 2.75], 1.7), gNeck = sBox([9.2, 6.6, GN], [2.6, 1.4, 1.5], 0.6);
const gLugs = [11.7, 19.3].map((a) => sBox([a, 14.1, GN], [1.5, 0.6, 1.7], 0.3));
const gMuz = sCap([18, 10.4, GN], [30, 10.4, GN], 3.15), gBore = sCap([21.6, 10.4, GN], [30, 10.4, GN], 2.0);
const gGuardO = sBox([13.0, 4.5, GN], [3.7, 2.6, 0.8], 0.7), gGuardI = sBox([13.0, 4.75, GN], [2.75, 1.75, 3], 0.5), gTrig = sCap([11.0, 6.7, GN], [11.9, 4.6, GN], 0.6, 0.42);
const gRecess = sBox([13.7, 9.65, GL], [2.7, 1.65, 0.8], 0.35), slant = (g) => [g[0] - 0.35 * (g[1] - 9.9), g[1], g[2]];
const gVents = [17.9, 18.95, 20.0].map((a) => sBox([a, 9.9, GL], [0.27, 1.25, 0.7], 0.2));
const gPlate = sBox([15.2, 10.3, GR], [3.3, 1.65, 0.3], 0.3);
const gDiscs = [sCap([7.3, 10.1, GL + 0.1], [7.3, 10.1, GR - 0.1], 1.15), sCap([7.6, -6.2, GN - 1.95], [7.6, -6.2, GN + 1.95], 0.62)]; // the round bosses on the cap, the bolt through the butt
const gRivets = [[12.5, 11.4], [17.9, 11.4], [12.5, 9.2], [17.9, 9.2]].map(([a, u]) => sSphere([a, u, GR + 0.3], 0.34)).concat([sSphere([20.6, 12.6, GR], 0.5), sSphere([7.3, 10.1, GR + 0.2], 0.45), sSphere([7.3, 10.1, GL - 0.2], 0.45), sSphere([10.9, 12.4, GL], 0.4)]);
const gCut = (g) => { let d = gRecess(g); const h = slant(g); for (const v of gVents) d = Math.min(d, v(h)); return Math.min(d, gBore(g)); }; // < 0 in what is cut out of it
const gunL = (g) => {
  const h = shear(g);
  let d = smin(gBody(g), gBack(g), 0.5);
  for (const l of gLugs) d = smin(d, l(g), 0.2);
  d = smin(d, smax(gMuz(g), g[0] - 24.4, 0.5), 0.25);
  d = smin(d, gPlate(g), 0.12);
  d = smax(d, -gCut(g), 0.2);
  d = smin(d, smin(smin(gHandle(h), gButt(h), 0.5), gNeck(g), 0.6), 0.6);
  d = smin(d, Math.max(gGuardO(g), -gGuardI(g)), 0.3);
  d = Math.min(d, gTrig(g));
  for (const b of gDiscs) d = smin(d, b(b === gDiscs[1] ? h : g), 0.15);
  for (const b of gRivets) d = smin(d, b(g), 0.1);
  return d;
};
// the cloth: strips laid over one another, each a step proud of the one under it
const wrapBand = (g) => { const x = (g[1] + 0.38 * g[0] + 0.5 * (g[2] - GN)) / 1.55, fr = x - Math.floor(x); return 1 - fr; };
const gunF = (p) => gunL(toH(p)), wrapF = (p) => { const g = toH(p); return gWrap(shear(g)) - 0.2 * wrapBand(g); }, cellF = (p) => sCap([12.0, 9.65, GL + 0.6], [15.4, 9.65, GL + 0.6], 1.25)(toH(p));
const gun = new Part(), gunGrip = new Part(), gunCell = new Part();
{ const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const a of [3, 26]) for (const u of [-9.5, 16.5]) for (const n of [-0.5, 8.5]) { const w = HP(a, u, n); for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], w[c] - 1); hi[c] = Math.max(hi[c], w[c] + 1); } }
  sculptBand(gun, gunF, lo, hi, 0.3, C('metal')); sculptBand(gunGrip, wrapF, lo, hi, 0.32, C('fray')); sculptBand(gunCell, cellF, lo, hi, 0.3, C('eye')); tick('pistol: ' + (gun.tris + gunGrip.tris + gunCell.tris)); }
const paintGun = (p, n) => { const g = toH(p), h = shear(g);
  if (gTrig(g) < 0.12) return lit(mix3([176, 104, 46], [128, 72, 34], fbm3(p, 0.9, 2, 79)), p, n, gunF, 0.3); // the trigger: brown
  let c = mix3([158, 154, 146], [132, 128, 122], sstep(0.35, 0.65, fbm3(p, 0.45, 3, 71))); // the body: a worn warm grey
  const dark = Math.max(sstep(10.4, 9.4, g[0]), sstep(6.9, 6.2, g[1])); // the cap behind, the grip and the guard: darker
  c = mix3(c, mix3([74, 70, 68], [56, 54, 54], fbm3(p, 0.5, 2, 72)), dark);
  if (g[0] > 21.9) c = mix3(c, [124, 120, 114], 0.8); // the muzzle
  if (Math.min(gPlate(g), gLugs[0](g), gLugs[1](g)) < 0.1) c = mix3(c, [128, 124, 118], 0.6);
  const rust = sstep(0.6, 0.66, fbm3(p, 0.26, 3, 73)) * (0.8 - 0.45 * dark);
  c = mix3(c, mix3([140, 86, 50], [104, 64, 42], fbm3(p, 1.1, 2, 74)), rust); // patches of rust
  c = mix3(c, [196, 190, 178], sstep(0.72, 0.78, fbm3(p, 1.6, 2, 76)) * 0.35); // chips down to bright metal
  let bolt = Math.min(gDiscs[0](g), gDiscs[1](h)); for (const b of gRivets) bolt = Math.min(bolt, b(g)); if (bolt < 0.08) c = mix3(c, [118, 112, 104], 0.7);
  c = mix3(c, [15, 14, 14], sstep(0.12, -0.15, gCut(g))); // inside the muzzle, the slits, the capsule's window
  return lit(c, p, n, gunF, 0.32); };
const paintWrap = (p, n) => { const g = toH(p), k = 0.8 + 0.2 * sstep(0, 0.7, 1 - wrapBand(g)); let c = mix3([206, 184, 140], [160, 134, 96], sstep(0.35, 0.7, fbm3(p, 0.6, 3, 75))); c = mix3(c, rgb('dirt'), sstep(0.55, 0.75, fbm3(p, 0.4, 2, 77)) * 0.45); return [c[0] * k, c[1] * k, c[2] * k]; };
const paintCell = (p) => (Math.abs(toH(p)[0] - 13.7) > 1.15 ? [92, 88, 82] : [255, 196, 40]);

// the knife and its leather sheath, on his right hip towards the back (the designer): the handle up and leaning forward, the
// edge to the front. Its own space: [along the blade from the guard, across it (the back of the blade +), out from the hip].
const KA = -2.0, kR = [Math.sin(KA), 0, Math.cos(KA)], kBack = [-Math.cos(KA), 0, Math.sin(KA)];
const kD = unit(add(add([0, -1, 0], mul(kBack, 0.95)), mul(kR, 0.3))), kN = unit(sub(kR, mul(kD, dot(kR, kD)))), kV = cross(kD, kN), K0 = beltAt(KA, 2.5, -0.4);
const KP = (u, v, n) => add(K0, add(mul(kD, u), add(mul(kV, v), mul(kN, n)))), toK = (p) => { const e = sub(p, K0); return [dot(e, kD), dot(e, kV), dot(e, kN)]; };
const KN_AT = KP(-4.8, 0, 0); { joints.find((j) => j.name === 'knife').at = KN_AT; } // (the middle of the handle)
// the blade's own three joints, from the guard to the point (the designer, 2026-12-02: the knife "should slightly scale in size and
// bend when the attack happens ... with that cartoony style"): knife_1 at the guard (the blade grows from there, the handle
// stays the hand's size), knife_2 and knife_3 along it; the blade's corners go over from one to the next, so it bends as a curve
const BLADE_AT = [1, 11, 20]; BLADE_AT.forEach((u, k) => { joints.find((j) => j.name === 'knife_' + (k + 1)).at = KP(u, 0, 0); });
const bladeW = (p) => { const u = toK(p)[0], a = sstep(1, 3.5, u), b = sstep(7, 15, u), c = sstep(16, 24, u); return [['knife', 1 - a], ['knife_1', a * (1 - b)], ['knife_2', b * (1 - c)], ['knife_3', c]]; };
const kBlade = sBox([15.6, 0, 0], [15.4, 3.0, 0.4], 0.2), kGuard = sBox([0, 0, 0], [0.55, 3.0, 0.9], 0.3), kPommel = sSphere([-9.4, 0, 0], 1.5), kHandle = sCap([-0.8, 0, 0], [-8.6, 0, 0], 1.3, 1.4);
const kSheath = sBox([16.3, 0, 0], [16.3, 3.85, 1.2], 0.9), kTab = sBox([-1.8, 0, -1.0], [2.9, 1.6, 0.45], 0.4);
const knifeF = (p) => { const k = toK(p); return Math.min(Math.max(kBlade(k), 0.55 * (k[0] - 24) + 0.83 * k[1] - 2.2, -k[1] - 1.9 - 1.1 * sstep(2, 19, k[0])), kGuard(k), kPommel(k)); }; // (a small machete, the designer: the blade widens to a belly, its back is cut away to a point)
const knifeGripF = (p) => kHandle(toK(p)) - 0.12 * (0.5 + 0.5 * Math.sin(toK(p)[0] * 4.2)), sheathF = (p) => { const k = toK(p); return smin(kSheath(k), kTab(k), 0.5); };
const knife = new Part(), knifeGrip = new Part(), sheath = new Part();
{ const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const u of [-12, 35]) for (const v of [-5.5, 5.5]) for (const n of [-3, 3]) { const w = KP(u, v, n); for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], w[c] - 1); hi[c] = Math.max(hi[c], w[c] + 1); } }
  sculptBand(knife, knifeF, lo, hi, 0.3, C('metal')); sculptBand(knifeGrip, knifeGripF, lo, hi, 0.4, C('leatherDark')); sculptBand(sheath, sheathF, lo, hi, 0.4, C('leather')); tick('knife: ' + (knife.tris + knifeGrip.tris + sheath.tris)); }
blob(metal, KP(2.2, 0, 1.05), [0.45, 0.45, 0.3], C('metal'), { nu: 8, nv: 5, M: basis(kD, kV, kN) }); // a rivet on the sheath
const paintKnife = (p, n) => { const k = toK(p); let c = k[0] > 0.6 ? mix3([188, 192, 198], [128, 132, 138], sstep(0.4, 0.75, fbm3(p, 0.9, 2, 81))) : [118, 112, 98]; if (k[0] > 0.6) c = mix3(c, [236, 238, 240], sstep(-1.2, -2.2 - 1.0 * sstep(2, 19, k[0]), k[1])); return lit(c, p, n, knifeF, 0.25); }; // (brighter along the edge)
const paintKnifeGrip = (p, n) => { const k = toK(p), band = 0.5 + 0.5 * Math.sin(k[0] * 4.2); const c = mix3([60, 40, 26], [98, 66, 40], band); return lit(c, p, n, knifeGripF, 0.3); };
const paintSheath = (p, n) => { const k = toK(p);
  let c = mix3(rgb('leather'), rgb('leatherDark'), sstep(0.35, 0.7, fbm3(p, 0.45, 3, 83)));
  c = mix3(c, rgb('stitch'), (Math.abs(k[1]) > 1.85 && Math.abs(k[1]) < 2.25 && k[0] > 0.8 && k[2] > 0.3 && Math.sin(k[0] * 5.5) > 0 ? 0.85 : 0)); // stitching down both edges
  c = mix3(c, [22, 16, 12], sstep(0.5, 0.1, k[0]) * (k[2] > -0.5 ? 1 : 0)); // the dark mouth
  return lit(c, p, n, sheathF, 0.35); };

// the blue blood: five drops and a stain, each built at the middle of the floor on a joint of its own
const DROPS = [1, 2, 3, 4, 5].map((k) => { const part = new Part(), r = 0.95 + 0.25 * ((k * 7) % 4); blob(part, [0, 0, 0], [r, r, r * 1.35], C('glow'), { nu: 10, nv: 8 }); return part; });
const stain = new Part();
for (const [x, z, rx, rz] of [[0, 0, 9, 7], [6, 4, 5, 4], [-5, -3, 4.5, 5], [2, -6, 4, 3], [-3, 6, 3.5, 3], [13, 2, 1.6, 1.3], [-11, 6, 1.2, 1.4], [8, -10, 1.4, 1.1], [-3, 11.5, 1, 1.2], [-9, -9, 0.9, 0.8]]) blob(stain, [x, 0.1, z], [rx, 0.22, rz], C('glow'), { nu: 20, nv: 6 });
const paintBlood = (p) => mix3([44, 96, 232], [20, 44, 150], sstep(0.35, 0.7, fbm3(p, 0.35, 2, 91)));

// eyes, teeth, hair
const eyes = new Part(), bits = new Part();
const GAZE = (s) => unit([-s * 0.12, -0.2, 1]), lids = new Part();
for (const s of [1, -1]) {
  const c = [s * EYE[0], EYE[1], EYE[2]], g = GAZE(s), gx = unit(cross(Y, g));
  blob(eyes, c, [EYE_R, EYE_R, EYE_R], C('eye'), { nu: 24, nv: 24, M: basis(gx, g, cross(gx, g)) });
  for (const [n0, h] of [[lidUn, LID_U], [lidLn, LID_L]]) {
    const n = [s * n0[0], n0[1], n0[2]], cap = new Part(); blob(cap, c, [LID_R, LID_R, LID_R], C('lid'), { nu: 26, nv: 16 });
    clipPart(cap, (p) => dot(sub(p, c), n) - h);
    for (const L of edgeLoops(cap, 0.6)) tubeAlong(cap, L.pts, L.nrm, [0.34, 0.3], C('lid'), { nu: 6, closed: true }); // a rounded rim
    lids.pos.push(...cap.pos); lids.nrm.push(...cap.nrm); lids.uv.push(...cap.uv); lids.idx.push(...cap.idx.map((i) => i + lids.count - cap.count));
  }
}
{ const tooth = (t, up, w, h, lean) => { const c = mouthAt(t), tn = unit(sub(mouthAt(t + 0.03), mouthAt(t - 0.03))), nrm = unit(cross(tn, Y)), yy = unit(add(Y, mul(tn, lean))), xx = unit(cross(yy, nrm)), k = mouthTaper(t);
    blob(bits, add(c, [0, up ? -0.05 : -0.45 - 0.1 * k, up ? 1.0 : 0.5]), [w, h, 0.85], C('tooth'), { e: 0.5, nu: 12, nv: 8, M: basis(xx, yy, cross(xx, yy)) }); };
  tooth(0.23, true, 0.9, 1.0, 0.08); tooth(0.41, true, 1.1, 1.2, -0.04); tooth(0.6, true, 1.1, 1.15, 0.05); tooth(0.78, true, 0.9, 1.0, -0.06);
  tooth(0.32, false, 0.7, 0.75, -0.1); tooth(0.69, false, 0.75, 0.85, 0.12); }
{ const cc = [0, 106, 0.5], rr = [14.5, 13, 14];
  for (const [dx, dz, L, bx, bz] of [[0, -0.1, 6.5, 0.2, 0.5], [0.16, 0.05, 5.5, 0.5, 0.3], [-0.14, 0.02, 6, -0.5, 0.4], [0.07, -0.25, 7, 0.3, -0.5], [-0.08, -0.28, 6.2, -0.3, -0.6], [0.22, -0.2, 4.6, 0.6, -0.2], [-0.24, -0.14, 4.8, -0.6, 0.1], [0.02, 0.16, 4.2, 0.1, 0.7], [-0.03, -0.42, 5.4, 0.1, -0.7]]) {
    const d = unit([dx, 1, dz]), k = 1 / Math.hypot(d[0] / rr[0], d[1] / rr[1], d[2] / rr[2]), b0 = add(cc, mul(d, k - 0.6)), bend = [bx, 0, bz];
    const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => add(b0, add(mul(d, L * t), mul(bend, L * 0.45 * t * t))));
    tubeAlong(bits, pts, pts.map(() => unit(cross(d, [1, 0, 0.3]))), (t) => { const r = 0.6 * (1 - t) ** 0.8 + 0.07; return [r, r]; }, C('hair'), { nu: 6 });
  } }
for (const part of [eyes, bits, lids]) for (let k = 0; k < part.pos.length; k += 3) { const w = hW([part.pos[k], part.pos[k + 1], part.pos[k + 2]]); part.pos[k] = w[0]; part.pos[k + 1] = w[1]; part.pos[k + 2] = w[2]; }
tick('details built');

// ================================================================== the skeleton, poses, clips
const sk = new Skeleton(joints), B = sk.by;
const hinge = (u, l, e) => unit(cross(sub(B[l].at, B[u].at), sub(B[e].at, B[l].at))); // the axis a knee or an elbow bends about (+: more bent)
const ELB = { l: hinge('shoulder_l', 'elbow_l', 'wrist_l'), r: hinge('shoulder_r', 'elbow_r', 'wrist_r') };
const pulse = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin((Math.PI * (t - a)) / (b - a)) ** 2);
const wave = (t, a, b) => { if (t <= a || t >= b) return 0; const u = (t - a) / (b - a); return Math.sin(2 * Math.PI * u) * sstep(0, 0.15, u) * sstep(1, 0.85, u); };
// feet: { l: { p: ankle, q: the foot's turn }, r: ... } - the legs are solved to them, so the feet stay where they are put
const mq = (q) => [q[0], -q[1], -q[2], q[3]]; // a turn, as his other side makes it
const GRIPQ = { fingers: qAxis(hFz, -1.35), fingertips: qAxis(hFz, -1.15), thumb: qMul(qAxis(hFz, -0.6), qAxis(dF, 1.25)), thumbtip: qAxis(cross(TD1, TD2), 0.9) }; // the left hand closed on the pistol's grip
const FISTQ = { fingers: qAxis(hFz, -1.0), fingertips: qAxis(hFz, -1.0), thumb: qAxis(dF, 0.6), thumbtip: qAxis(cross(TD1, TD2), 0.5) }; // the right hand: a loose fist
const QGUN = qMul(qFromBasis(Z, Y, [-1, 0, 0]), qInv(qFromBasis(dF, hFz, hPn))); // the left hand turned so the barrel looks ahead (+Z), the sights up
// a foot put down: the ankle for a boot at (x, z) turned yaw and tipped pitch (+: toes down), its lowest point `lift` above the floor
const SOLE = []; for (let i = 0; i < boots.count; i += 2) { const p = [boots.pos[i * 3], boots.pos[i * 3 + 1], boots.pos[i * 3 + 2]]; if (p[0] > 0 && p[1] < 7) SOLE.push(sub(p, ANK)); }
const REST_LOW = Math.min(...SOLE.map((r) => r[1]));
function footAt(s, x, z, lift = 0, pitch = 0, yaw = 0) {
  const q = qMul(qAxis(Y, yaw), qAxis(X, pitch)); let low = Infinity;
  for (const r of SOLE) { const y = qRot(q, s === 'l' ? r : mir(r))[1]; if (y < low) low = y; }
  return { p: [x, ANK[1] + REST_LOW - low + lift, z], q };
}
const MISS = { n: 0 };
const sheathed = (W) => ({ p: add(W.pelvis.p, qRot(W.pelvis.q, sub(KN_AT, B.pelvis.at))), q: W.pelvis.q }); // where the knife is while it is in the sheath
function finish(turn, move, feet = {}) {
  for (const k of Object.keys(GRIPQ)) { turn[k + '_l'] ||= GRIPQ[k]; turn[k + '_r'] ||= mq(FISTQ[k]); }
  for (const s of ['l', 'r']) {
    const f = feet[s] || {}, p = f.p || B['ankle_' + s].at;
    if (!sk.reach(turn, move, 'hip_' + s, 'knee_' + s, 'ankle_' + s, p, f.pole || [s === 'l' ? 0.3 : -0.3, 0, 1])) MISS.n++; // (a foot the leg cannot reach: counted, and told with the clips' measures)
    sk.face(turn, move, 'ankle_' + s, f.q || qId);
  }
  if (!turn.gun) { const W = sk.world(turn, move); turn.gun = W.wrist_l.q; move.gun = sub(W.grip_l.p, GRIP); } // the pistol lies in his left hand
  if (!turn.knife) { const K = sheathed(sk.world(turn, move)); turn.knife = K.q; move.knife = sub(K.p, KN_AT); } // the knife stays in its sheath
  return { turn, move };
}
const split = (axis, a, parts) => parts.map((k) => qAxis(axis, a * k));
// the trunk, the head and both arms with the pistol up: yaw - the chest turned (-: his gun shoulder forward), lean - bent forward,
// gun - the pistol's hand moved from its place (cm), kick - the muzzle thrown up (rad), rArm - the free arm swung (+: back), rBend - its elbow
function upper(turn, move, { yaw = -0.3, lean = 0.22, gun = [0, 0, 0], kick = 0, rArm = 0, rBend = 0.85, nod = 0.05, roll = 0 } = {}) {
  upperTrunk(turn, move, yaw, lean, nod, roll);
  turn.shoulder_r = qMul(qAxis(X, 0.2 + rArm), qAxis(Z, -0.12)); turn.elbow_r = qAxis(ELB.r, rBend); turn.wrist_r = qAxis(mir(hFz), -0.2);
  const W = sk.world(turn, move);
  sk.reach(turn, move, 'shoulder_l', 'elbow_l', 'wrist_l', add(add(W.shoulder_l.p, AIM), gun), AIM_POLE);
  sk.face(turn, move, 'wrist_l', qMul(qAxis(X, -kick), QGUN));
}
const AIM = [-6, -3.5, 34.5], AIM_POLE = [0.7, -1, -0.2];
function upperTrunk(turn, move, yaw, lean, nod, roll = 0) { // (roll: the hips' tilt, taken back out so the shoulders stay level)
  turn.spine = qMul(qMul(qAxis(Y, yaw * 0.4), qAxis(X, lean * 0.5)), qAxis(Z, -roll * 0.5)); turn.chest = qMul(qMul(qAxis(Y, yaw * 0.6), qAxis(X, lean * 0.5)), qAxis(Z, -roll * 0.5));
  turn.neck = qMul(qAxis(Y, -yaw * 0.45), qAxis(X, -lean * 0.45));
  sk.face(turn, move, 'head', qAxis(X, nod));
}
const TAU = Math.PI * 2;
const IDLE = 2.4;
// kick: a shot's recoil (0..1); hurt: thrown back by a hit (0..1)
function idle(t, kick = 0, hurt = 0) {
  const b = Math.sin((TAU * t) / IDLE), turn = {}, move = { pelvis: [0.5, -6 + 0.45 * b - 2.5 * hurt, -1 - 4 * hurt] };
  turn.pelvis = qAxis(X, 0.08 - 0.1 * hurt);
  const e = 0.07 * Math.sin((2 * TAU * t) / IDLE); turn.ear_l = qMul(qAxis(Y, e), qAxis(Z, -0.45 * hurt - 0.32 * kick)); turn.ear_r = qMul(qAxis(Y, -e * 0.7), qAxis(Z, 0.45 * hurt + 0.32 * kick));
  // a shot (the designer, V0.0.0.5: "much more pushback ... feel every shot"): the whole upper body is thrown back - the trunk
  // from its lean to upright, the gun shoulder round and back, the pistol driven into the elbow with its muzzle up, the free arm out, the ears flat
  upper(turn, move, { yaw: -0.3 + 0.3 * hurt + 0.3 * kick, lean: 0.22 + 0.02 * b - 0.27 * kick - 0.34 * hurt, nod: 0.05 - 0.14 * kick - 0.32 * hurt, rArm: -0.3 * kick - 0.45 * hurt, rBend: 0.85 + 0.25 * kick + 0.45 * hurt,
    gun: [-2 * hurt, 0.25 * Math.cos((TAU * t) / IDLE) + 4.5 * kick - 5 * hurt, -11.5 * kick - 7 * hurt], kick: 0.6 * kick + 0.4 * hurt });
  return finish(turn, move, { l: footAt('l', 15, 7, 0, 0, 0.2), r: footAt('r', -15, -6, 0, 0, -0.3) });
}
// a gait in place (the game moves him). on: the part of a round a foot is down; the foot slides back stride x on while down
// (so it does not slip), from `front` cm ahead of the hip. Long steps: the hips turn and tip with the legs, the back foot rolls
// up onto its toes before it leaves, the front one lands on its heel.
function gait(t, T, o) {
  const ph = (t / T) % 1, turn = {}, feet = {}, sweep = o.stride * 100 * o.on, dir = o.back ? -1 : 1; // (back: going backwards - the feet slide forward, land on their toes and leave heel last)
  for (const [s, off, x] of [['l', 0, o.width], ['r', 0.5, -o.width]]) {
    const u = (ph + off) % 1;
    if (u < o.on) { const k = u / o.on; feet[s] = footAt(s, x, dir * (o.front - sweep * k), 0, o.back ? o.toeOff * (1 - sstep(0, 0.3, k)) - o.toeUp * sstep(0.6, 1, k) : -o.toeUp * (1 - sstep(0, 0.22, k)) + o.toeOff * sstep(0.55, 1, k)); }
    else {
      const v = (u - o.on) / (1 - o.on), e = v * v * (3 - 2 * v);
      const pitch = o.back ? -o.toeUp * (1 - sstep(0.15, 0.5, v)) + o.toeOff * sstep(0.45, 1, v) : o.toeOff * (1 - sstep(0.25, 0.7, v)) + o.kick * Math.sin(Math.PI * clamp01(v / 0.7)) - o.toeUp * sstep(0.6, 1, v);
      feet[s] = footAt(s, x, dir * (o.front - sweep + sweep * e), o.lift * Math.sin(Math.PI * v ** o.early), pitch);
    }
  }
  const c2 = Math.cos(2 * TAU * (ph - o.bobAt)), late = Math.cos(2 * TAU * (ph - o.bobAt - 0.12)), tw = -dir * o.twist * Math.cos(TAU * ph), roll = o.roll * Math.cos(TAU * (ph - o.on / 2));
  const move = { pelvis: [o.sway * Math.cos(TAU * (ph - o.on / 2)), -o.drop + o.bob * c2, -1] };
  turn.pelvis = qMul(qMul(qAxis(Y, tw), qAxis(X, o.pitch)), qAxis(Z, roll));
  turn.ear_l = qAxis(Z, -o.ear * late); turn.ear_r = qAxis(Z, o.ear * late); // the ears bounce a little after the body
  upper(turn, move, { yaw: -0.3 - tw * 0.85, lean: o.lean + o.leanBob * c2, roll, nod: 0.05 + o.nod * late, gun: [0, o.gunBob * late, 0], rArm: -dir * o.arm * Math.cos(TAU * ph), rBend: o.bend + o.bendSwing * Math.cos(TAU * (ph - 0.08)) });
  return finish(turn, move, feet);
}
const STRIDE = { walk: 0.78, run: 2.0, walkBack: 0.62, runBack: 1.4 }; // m gone in one round of two steps (V1 of these clips: 0.6 and 1.3 - the designer: more ground with fewer steps)
const WALK = STRIDE.walk / 1.6, RUN = STRIDE.run / 5; // the lengths of the clips, at CONFIG.player.walk and .speed
const walk = (t) => gait(t, WALK, { stride: STRIDE.walk, on: 0.58, front: 19, width: 10, lift: 5, early: 0.9, drop: 4, bob: 1.0, bobAt: 0.29, sway: 1.4, twist: 0.2, roll: 0.07, pitch: 0.08, lean: 0.2, leanBob: 0.015, nod: 0.02, ear: 0.07, arm: 0.42, bend: 0.75, bendSwing: 0.25, toeOff: 0.55, toeUp: 0.3, kick: 0.15, gunBob: 0.3 });
const run = (t) => gait(t, RUN, { stride: STRIDE.run, on: 0.22, front: 19, width: 8, lift: 13, early: 0.75, drop: 6.5, bob: -2.6, bobAt: 0.11, sway: 0.8, twist: 0.3, roll: 0.09, pitch: 0.2, lean: 0.42, leanBob: -0.03, nod: 0.03, ear: 0.16, arm: 0.85, bend: 1.25, bendSwing: 0.35, toeOff: 0.75, toeUp: 0.2, kick: 0.6, gunBob: -0.7 });
// backwards (he goes away from where he aims): shorter steps, the body upright
const WALK_B = STRIDE.walkBack / 1.6, RUN_B = STRIDE.runBack / 5;
const walkBack = (t) => gait(t, WALK_B, { back: true, stride: STRIDE.walkBack, on: 0.6, front: 18, width: 10.5, lift: 4, early: 1, drop: 5, bob: 0.8, bobAt: 0.3, sway: 1.3, twist: 0.14, roll: 0.06, pitch: 0.03, lean: 0.13, leanBob: 0.01, nod: 0.02, ear: 0.06, arm: 0.28, bend: 0.8, bendSwing: 0.15, toeOff: 0.35, toeUp: 0.22, kick: 0, gunBob: 0.25 });
const runBack = (t) => gait(t, RUN_B, { back: true, stride: STRIDE.runBack, on: 0.28, front: 19, width: 9, lift: 8, early: 1, drop: 7, bob: -1.8, bobAt: 0.14, sway: 0.8, twist: 0.2, roll: 0.08, pitch: 0.02, lean: 0.14, leanBob: -0.02, nod: 0.03, ear: 0.13, arm: 0.5, bend: 1.1, bendSwing: 0.25, toeOff: 0.5, toeUp: 0.2, kick: 0, gunBob: -0.5 });
const SHOT = 1 / 7; // (CONFIG.weapon.rate: 7 shots a second)
const SHOT_UP = 0.1167; // the part of a shot in which the kick comes up: one frame of the clip's 60 a second, so its top is a frame and not lost between two
const shoot = (t) => { const u = (t / SHOT) % 1; return idle(0, u < SHOT_UP ? u / SHOT_UP : (1 - (u - SHOT_UP) / (1 - SHOT_UP)) ** 2); };
// every joint worked in turn, to judge the rig: head, neck, waist and chest, shoulders, elbows, wrists, a squat (hips, knees, ankles), a leg lifted, the ears
const RIG = 12;
function rigTest(t) {
  const turn = {}, move = {};
  const hy = 1.15 * wave(t, 0, 1.6), hp = 0.5 * wave(t, 1.6, 2.6), hr = 0.36 * wave(t, 2.6, 3.4);
  turn.neck = qMul(qAxis(Y, hy * 0.4), qMul(qAxis(X, hp * 0.4), qAxis(Z, hr * 0.4))); turn.head = qMul(qAxis(Y, hy * 0.6), qMul(qAxis(X, hp * 0.6), qAxis(Z, hr * 0.6)));
  const ty = 0.95 * wave(t, 3.4, 5.0), tb = 0.5 * pulse(t, 5.0, 6.0), sq = pulse(t, 8.0, 9.2), lift = pulse(t, 9.2, 10.4);
  turn.spine = qMul(qAxis(Y, ty * 0.45), qAxis(X, tb * 0.5)); turn.chest = qMul(qAxis(Y, ty * 0.55), qAxis(X, tb * 0.5));
  const A = pulse(t, 6.0, 8.0), bend = 1.5 * pulse(t, 6.35, 7.65);
  turn.shoulder_l = qAxis(X, -1.35 * A); turn.shoulder_r = qAxis(Z, -0.95 * A);
  turn.elbow_l = qAxis(ELB.l, bend); turn.elbow_r = qAxis(ELB.r, bend);
  turn.wrist_l = qAxis(hFz, 0.7 * wave(t, 6.2, 7.8)); turn.wrist_r = qAxis(mir(dF), 0.9 * wave(t, 6.2, 7.8));
  move.pelvis = [-3.5 * lift, -13 * sq, -3 * sq]; turn.pelvis = qAxis(X, 0.28 * sq);
  const ear = 0.5 * wave(t, 10.4, RIG); turn.ear_l = qAxis(Y, ear); turn.ear_r = qAxis(Y, -ear);
  return finish(turn, move, { l: { p: add(ANK, [2 * lift, 17 * lift, 15 * lift]), q: qAxis(X, 0.55 * lift) } });
}
// hit: thrown back in two frames, back to the stance by the end (it starts and ends as idle does at 0)
const HIT = 0.4, hit = (t) => idle(0, 0, t < 0.07 ? sstep(0, 0.07, t) : 1 - sstep(0.07, HIT, t));

// melee: the right hand takes the knife from the sheath (held point down, the edge forward), cuts across from his right to his
// left, comes back the same way round and puts it away. The knife leads: its path is set, the hand and the arm follow it.
const KGRIP_R = mir(HP(7.2, 0, 4.0)), mdF = mir(dF), mhFz = mir(hFz); // where the handle lies in his right fist
const Q_IN_HAND = (() => { const a = mul(mhFz, -1), b = mul(mdF, -1); return qMul(qFromBasis(a, b, cross(a, b)), qInv(qFromBasis(kD, kV, cross(kD, kV)))); })(); // the knife's turn in the wrist's own space
const MELEE = 0.95, GRAB = 0.15, PUT = 0.8, CUT_FROM = 1.65, CUT_TO = -0.95; // (the cut: angles round him, from straight ahead, + to his right)
// (the designer, 2026-12-02: "Roblin should plunge a bit forward and pull his knife out ... the knife should slightly scale in size
// and bend when the attack happens to follow the movement with that cartoony style") - the PLUNGE: he sinks back a little, then
// throws himself forward onto his front foot as the knife comes out, cuts at the bottom of it and comes back; the blade grows
// through the cut and trails behind its own handle (bent back, then springing past straight when the cut stops).
const LUNGE = 25, STEP = 34, BLADE_BIG = 1.25, BLADE_BEND = 0.62; // cm the hips go forward / the front foot steps; how big the blade gets; how far it bends (rad, guard to point)
function melee(t) {
  const reach = sstep(0, GRAB, t) * (1 - sstep(PUT, MELEE, t)), out = sstep(GRAB, 0.24, t) * (1 - sstep(0.7, PUT, t)), up = sstep(0.2, 0.33, t) * (1 - sstep(0.62, 0.72, t));
  const cut = sstep(0.33, 0.46, t) - sstep(0.5, 0.64, t), phi = lp(CUT_FROM, CUT_TO, cut);
  const sink = sstep(0, 0.1, t) * (1 - sstep(0.12, 0.24, t)), lunge = sstep(0.16, 0.36, t) * (1 - sstep(0.58, 0.86, t)); // (sink: gathering himself before he goes)
  const turn = {}, move = { pelvis: [0.5, -6 - 2 * cut - 5 * lunge - 2 * sink, -1 + 5 * cut + LUNGE * lunge - 4 * sink] };
  turn.pelvis = qMul(qAxis(Y, -0.15 * up + 0.4 * cut), qAxis(X, 0.08 + 0.14 * lunge - 0.05 * sink));
  upper(turn, move, { yaw: -0.3 - 0.45 * up * (1 - cut) + 0.95 * cut, lean: 0.22 + 0.14 * cut + 0.2 * lunge - 0.08 * sink, nod: 0.05 - 0.1 * lunge, gun: [17 * up, 0.25 + 9 * up, -9 * up], kick: 0.8 * up }); // the pistol goes up out of the knife's way
  // the knife: in the sheath, pulled out along its own line, then round the cut
  let W = sk.world(turn, move); const S = sheathed(W), dw = qRot(S.q, kD);
  const C = add(W.chest.p, [-7, 9, 4]), rad = [-Math.sin(phi), 0, Math.cos(phi)], go = [Math.cos(phi), 0, Math.sin(phi)]; // (go: the way the cut travels, to his left)
  const bd = unit(add(rad, [0, -0.2, 0])), bv = unit(sub(mul(go, -1), mul(bd, dot(mul(go, -1), bd)))), qArc = qMul(qFromBasis(bd, bv, cross(bd, bv)), qInv(qFromBasis(kD, kV, cross(kD, kV))));
  const pk = lerp3(add(add(S.p, mul(dw, -21 * out)), [-11 * out * out, 0, 3 * out * out]), add(C, mul(rad, 34)), up), qk = qMix(S.q, qArc, up);
  // the hand that holds it, and the arm to that hand
  const wq = qMul(qk, qInv(Q_IN_HAND)), wp = sub(pk, qRot(wq, sub(KGRIP_R, B.wrist_r.at)));
  const r0 = W.wrist_r.p, rq0 = W.wrist_r.q, pole0 = sub(W.elbow_r.p, mul(add(W.shoulder_r.p, r0), 0.5));
  sk.reach(turn, move, 'shoulder_r', 'elbow_r', 'wrist_r', lerp3(r0, wp, reach), lerp3(pole0, lerp3([-0.7, 0.3, -1], [-1, -0.5, -0.3], up), reach));
  sk.face(turn, move, 'wrist_r', qMix(rq0, wq, reach));
  const grip = sstep(GRAB - 0.04, GRAB + 0.02, t) * (1 - sstep(PUT - 0.02, PUT + 0.05, t)), loose = sstep(0, 0.09, t) * (1 - sstep(PUT + 0.05, MELEE, t));
  const open = { fingers: qAxis(hFz, -0.3), fingertips: qAxis(hFz, -0.3), thumb: qId, thumbtip: qId };
  for (const j of Object.keys(open)) turn[j + '_r'] = mq(qMix(qMix(FISTQ[j], open[j], loose), GRIPQ[j], grip));
  if (t >= GRAB && t <= PUT) { turn.knife = qk; move.knife = sub(pk, KN_AT); }
  // the blade: bigger through the cut; bent back behind the way it goes (+), past straight as the cut stops and on the way back (-), then still
  const bend = BLADE_BEND * (pulse(t, 0.31, 0.47) - 0.45 * pulse(t, 0.455, 0.6) + 0.18 * pulse(t, 0.59, 0.69)), big = 1 + (BLADE_BIG - 1) * (sstep(0.3, 0.37, t) - sstep(0.47, 0.62, t));
  [0.25, 0.4, 0.35].forEach((k, i) => { turn['knife_' + (i + 1)] = qAxis(kN, -bend * k); });
  // the feet: the front (left) one steps out and lands on its heel as the cut begins, the back one comes up onto its toes and is dragged a little
  const stepUp = pulse(t, 0.16, 0.36), stepBack = pulse(t, 0.58, 0.86);
  const pose = finish(turn, move, { l: footAt('l', 15, 7 + STEP * lunge, 5 * stepUp + 3 * stepBack, -0.3 * stepUp, 0.2), r: footAt('r', -15, -6 + 4 * lunge, 0, 0.25 * Math.max(0, cut) + 0.45 * lunge, -0.3) });
  pose.size = { knife_1: big };
  return pose;
}

// death: the hands go to the stomach and the pistol falls out of the left one; he drops on his knees; he falls on his face
const qMix = (a, b, t) => { const sg = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((v, i) => v + (sg * b[i] - v) * t), l = Math.hypot(...q); return q.map((v) => v / l); };
const lerp3 = (a, b, t) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t), lp = (a, b, t) => a + (b - a) * t;
const QBELLY_L = qMul(qFromBasis([-1, 0, 0], Y, [0, 0, -1]), qInv(qFromBasis(dF, hFz, hPn))); // a hand laid flat on the stomach, the fingers across it (in the waist's own space)
const QBELLY_R = qMul(qFromBasis(X, Y, Z), qInv(qFromBasis(mir(dF), mir(hFz), mul(mir(hPn), -1))));
const QPRONE = qMul(qAxis(Z, 1.4), qAxis(X, 1.5)); // the head lying on its right cheek, the face towards the pistol
const GUN_REST = { p: [38, 1.7, 30], q: (() => { const b = unit([0.6, 0, 0.8]); return qMul(qFromBasis(b, cross(Y, b), Y), qInv(qFromBasis(dF, hFz, hPn))); })() }; // the pistol lying on its side, on his left
const DEATH = 2.0, LET_GO = 0.12, GUN_FALL = 0.42;
const SPIT = 0.72, DROP_FLY = 0.28, MOUTH0 = add(hW(MOUTH[MOUTH.length >> 1]), [0, 0, 1.5]); // he spits as his knees land; each drop a little after the last
const DROP_TO = [[0, 0], [5, 3], [-4, -3], [2, -5], [-2, 6]]; // where each drop lands, from the stain's middle
let letGo = null, spit = null, mouthNow = null;
function death(t, hold = false) {
  const c = sstep(0, 0.3, t), k = clamp01((t - 0.2) / 0.5) ** 2, f0 = clamp01((t - 1.05) / 0.45) ** 2.2, f = f0 - (t > 1.5 && t < 1.7 ? 0.05 * Math.sin((Math.PI * (t - 1.5)) / 0.2) : 0);
  const jolt = pulse(t, 0.68, 1.0), K = (a, b, d) => lp(lp(a, b, k), d, f);
  const turn = {}, move = { pelvis: [0.5 * (1 - k), K(-6, -25, -41), K(-1, 12, 37)] };
  turn.pelvis = qAxis(X, K(0.08, 0.2, 1.42));
  const lean = K(0.22, 0.75, 0.05) + 0.12 * jolt + 0.25 * c * (1 - k), yaw = -0.3 * (1 - c);
  turn.spine = qMul(qAxis(Y, yaw * 0.4), qAxis(X, lean * 0.5)); turn.chest = qMul(qAxis(Y, yaw * 0.6), qAxis(X, lean * 0.5));
  turn.neck = qMul(qAxis(Y, -yaw * 0.45), qAxis(X, lp(-0.1, 0.25, k) * (1 - f)));
  sk.face(turn, move, 'head', qMix(qAxis(X, 0.05 + 0.3 * c + 0.45 * k + 0.2 * jolt), QPRONE, sstep(0.25, 1, f)));
  { const Wh = sk.world(turn, move).head; mouthNow = add(Wh.p, qRot(Wh.q, sub(MOUTH0, B.head.at))); }
  turn.ear_l = qAxis(Z, -0.3 * k); turn.ear_r = qAxis(Z, 0.3 * k * (1 - f) - 1.2 * f);
  // the arms: from where the stance has them to the stomach
  turn.shoulder_r = qMul(qAxis(X, 0.2), qAxis(Z, -0.12)); turn.elbow_r = qAxis(ELB.r, 0.85); turn.wrist_r = qAxis(mir(hFz), -0.2);
  const W = sk.world(turn, move), on = (j, rest) => add(W[j].p, qRot(W[j].q, sub(rest, B[j].at)));
  const r0 = W.wrist_r.p, rq0 = W.wrist_r.q, rPole0 = sub(W.elbow_r.p, mul(add(W.shoulder_r.p, r0), 0.5));
  sk.reach(turn, move, 'shoulder_l', 'elbow_l', 'wrist_l', lerp3(add(W.shoulder_l.p, AIM), on('spine', [7, 63, 12.5]), c), lerp3(AIM_POLE, qRot(W.spine.q, [1, -0.4, -0.5]), c));
  sk.face(turn, move, 'wrist_l', qMix(QGUN, qMul(W.spine.q, QBELLY_L), c));
  sk.reach(turn, move, 'shoulder_r', 'elbow_r', 'wrist_r', lerp3(r0, on('spine', [-7, 60.5, 15.5]), c), lerp3(rPole0, qRot(W.spine.q, [-1, -0.4, -0.5]), c));
  sk.face(turn, move, 'wrist_r', qMix(rq0, qMul(W.spine.q, QBELLY_R), c));
  const open = { fingers: qAxis(hFz, -0.35), fingertips: qAxis(hFz, -0.3), thumb: qId, thumbtip: qId };
  for (const j of Object.keys(open)) { turn[j + '_l'] = qMix(GRIPQ[j], open[j], sstep(0.05, 0.3, t)); turn[j + '_r'] = mq(qMix(FISTQ[j], open[j], c)); }
  // the pistol: in the hand, then falling, one small hop, lying still
  if (!hold && t > LET_GO) {
    letGo ||= (() => { const P = death(LET_GO, true); return { p: add(GRIP, P.move.gun), q: P.turn.gun }; })();
    const u = clamp01((t - LET_GO) / GUN_FALL), tl = t - LET_GO - GUN_FALL, hop = tl > 0 && tl < 0.18 ? 3 * Math.sin((Math.PI * tl) / 0.18) : 0;
    const p = [lp(letGo.p[0], GUN_REST.p[0], u), lp(letGo.p[1], GUN_REST.p[1], u * u) + hop, lp(letGo.p[2], GUN_REST.p[2], u)];
    turn.gun = qMix(letGo.q, GUN_REST.q, sstep(0, 1, u)); move.gun = sub(p, GRIP);
  }
  // the blood: drops from the mouth to the floor, the stain spreading where they land
  const size = {};
  if (!hold && t > SPIT) {
    spit ||= DROP_TO.map((_, i) => { death(SPIT + i * 0.035, true); return mouthNow; });
    const mid = [spit[0][0] + 25, 0, spit[0][2] + 21]; // ahead and to his left: beside his face once he lies there, not under him
    DROP_TO.forEach(([dx, dz], i) => {
      const u = (t - SPIT - i * 0.035) / DROP_FLY, j = 'blood_' + (i + 1); if (u <= 0) return;
      const v = clamp01(u), to = [mid[0] + dx, 0.6, mid[2] + dz];
      move[j] = [lp(spit[i][0], to[0], v), lp(spit[i][1], to[1], v * v) + 7 * Math.sin(Math.PI * v) * (1 - v), lp(spit[i][2], to[2], v)];
      turn[j] = qAxis(X, 0.5 + 0.8 * v); size[j] = 1.5 * (u < 1 ? sstep(0, 0.12, u) : 1 - sstep(1, 1.25, u));
    });
    move.stain = mid; turn.stain = qAxis(Y, 0.4); size.stain = 1.5 * (1 - (1 - sstep(SPIT + DROP_FLY * 0.9, SPIT + DROP_FLY + 0.6, t)) ** 2);
  }
  const step = Math.sin(Math.PI * k);
  return Object.assign(finish(turn, move, {
    l: { ...footAt('l', 15, K(7, 7, 0), 0, K(0, 1.25, 2.75), 0.2 * (1 - f)), pole: lerp3(lerp3([0.3, 0, 1], [0.2, -0.3, 1], k), [0.3, -1, 0.2], f) },
    r: { ...footAt('r', -15, K(-6, 6, 0), 2 * step, K(0, 1.25, 2.75), -0.3 * (1 - f)), pole: lerp3(lerp3([-0.3, 0, 1], [-0.2, -0.3, 1], k), [-0.3, -1, 0.2], f) },
  }), { size });
}
const ST = idle(0);
const clips = [
  { name: 'stance', num: 0, duration: 0.2, fps: 10, pose: () => ST },
  { name: 'rig_test', num: 22, duration: RIG, fps: 30, pose: rigTest },
  { name: 'idle', num: 23, duration: IDLE, fps: 30, loop: true, pose: idle },
  { name: 'walk', num: 37, duration: WALK, fps: 60, loop: true, pose: walk, slow: 3 },
  { name: 'run', num: 39, duration: RUN, fps: 60, loop: true, pose: run, slow: 3 },
  { name: 'walk_back', num: 41, duration: WALK_B, fps: 60, loop: true, pose: walkBack, slow: 3 },
  { name: 'run_back', num: 43, duration: RUN_B, fps: 60, loop: true, pose: runBack, slow: 3 },
  { name: 'shoot', num: 27, duration: SHOT, fps: 60, loop: true, pose: shoot, slow: 4 },
  { name: 'melee', num: 45, duration: MELEE, fps: 60, pose: melee, slow: 3 },
  { name: 'hit', num: 33, duration: HIT, fps: 60, pose: hit, slow: 3 },
  { name: 'death', num: 35, duration: DEATH, fps: 30, pose: death, slow: 2, back: 0.25 },
];

// measured, not trusted (docs/character-modeling.md): the boots' lowest point through each clip, and the biggest turn of any joint in one frame
{ const bw = []; for (let i = 0; i < boots.count; i += 3) { const p = [boots.pos[i * 3], boots.pos[i * 3 + 1], boots.pos[i * 3 + 2]]; if (p[1] < 4) bw.push([p, bootW(p)]); }
  for (const c of clips) {
    let lo = Infinity, hi = -Infinity, snapMax = 0, prev = null; MISS.n = 0; const n = Math.round(c.duration * 30);
    for (let k = 0; k <= n; k++) {
      const { turn, move } = c.pose((k / n) * c.duration), W = sk.world(turn, move); let low = Infinity;
      for (const [p, w] of bw) { let y = 0; for (const [j, x] of w) y += x * add(W[j].p, qRot(W[j].q, sub(p, B[j].at)))[1]; if (y < low) low = y; }
      const lowL = Math.min(...bw.map(([p, w]) => w.reduce((s2, [j, x]) => s2 + x * add(W[j].p, qRot(W[j].q, sub(p, B[j].at)))[1], 0))); // the lower of the two boots
      lo = Math.min(lo, lowL); hi = Math.max(hi, lowL);
      if (prev) for (const j of Object.keys(turn)) { const a = turn[j], b = prev[j] || qId, d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]); snapMax = Math.max(snapMax, 2 * Math.acos(Math.min(1, d))); }
      if (process.env.SNAP && prev) for (const j of Object.keys(turn)) { const a = turn[j], b = prev[j] || qId, d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]), deg = (2 * Math.acos(Math.min(1, d)) * 180) / Math.PI; if (deg > 12) console.log('  ', c.name, k, j, deg.toFixed(1)); }
      prev = turn; void low;
    }
    console.log(`clip ${c.name}: the lower boot's lowest point ${lo.toFixed(2)} .. ${hi.toFixed(2)} cm; biggest joint turn in a frame ${((snapMax * 180) / Math.PI).toFixed(1)} deg${MISS.n ? '; A FOOT OUT OF REACH OF ITS LEG in ' + MISS.n + ' poses' : ''}`);
  } }

// ================================================================== the cloth picture (a small repeating weave) and the file
const cloth = new Palette(128);
for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
  const warp = 0.5 + 0.5 * Math.sin((x * Math.PI * 2) / 8), weft = 0.5 + 0.5 * Math.sin((y * Math.PI * 2) / 8), over = ((Math.floor(x / 4) + Math.floor(y / 4)) & 1) ? warp : weft;
  const v = 0.8 + 0.2 * over ** 0.7 - 0.07 * noise3((x % 128) * 0.9, (y % 128) * 0.9, 3) * (x < 120 && y < 120 ? 1 : 0.5);
  cloth.put(x, y, [255 * v, 255 * v, 255 * v]);
}
const materials = [
  { name: 'skin', gltf: { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.6 } } },
  { name: 'cloth', cloth: true, gltf: { doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.92 } } },
  { name: 'leather', gltf: { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.52 } } },
  { name: 'metal', gltf: { pbrMetallicRoughness: { metallicFactor: 0.9, roughnessFactor: 0.42 } } },
  { name: 'eye', gltf: { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.08 } } },
  { name: 'glow', gltf: { emissiveFactor: [0.25, 1, 0.92], pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.4 } } },
  { name: 'blood', gltf: { emissiveFactor: [0.01, 0.04, 0.2], pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.18 } } },
  { name: 'knife', gltf: { pbrMetallicRoughness: { metallicFactor: 0.9, roughnessFactor: 0.28 } } },
  { name: 'knifegrip', gltf: { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.7 } } },
  { name: 'gun', gltf: { pbrMetallicRoughness: { metallicFactor: 0.85, roughnessFactor: 0.5 } } },
  { name: 'gungrip', gltf: { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.92 } } },
  { name: 'guncell', gltf: { emissiveFactor: [0.55, 0.32, 0.03], pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.3 } } },
];
const vestW = (p) => bodyW(p, { armK: 0.4, off: 1.2 });
const surfaces = [
  { name: 'skin', part: skin, mat: 'skin', weights: bodyW, paint: paintSkin },
  { name: 'vest', part: shirt, mat: 'cloth', weights: vestW, paint: paintShirt },
  { name: 'vest', part: binding, mat: 'cloth', weights: vestW, paint: (p, n) => { const c = paintShirt(p, n); return [c[0] * 0.9, c[1] * 0.88, c[2] * 0.84]; } },
  { name: 'jeans', part: jeans, mat: 'cloth', weights: legW, paint: paintJeans },
  { name: 'jeans', part: seams, mat: 'cloth', weights: legW, paint: paintJeans },
  { name: 'belt', part: loops, mat: 'cloth', weights: only('pelvis'), paint: paintJeans },
  { name: 'boots', part: boots, mat: 'leather', weights: bootW, paint: paintBoot },
  { name: 'belt', part: belt, mat: 'leather', weights: only('pelvis'), paint: paintFlat(0.35, 0.14) },
  { name: 'belt', part: metal, mat: 'metal', weights: only('pelvis'), paint: paintMetal },
  { name: 'belt', part: glow, mat: 'glow', weights: only('pelvis'), paint: (p, n, b) => RGB[b] },
  { name: 'pistol', part: gun, mat: 'gun', weights: only('gun'), paint: paintGun },
  { name: 'pistol', part: gunGrip, mat: 'gungrip', weights: only('gun'), paint: paintWrap },
  { name: 'pistol', part: gunCell, mat: 'guncell', weights: only('gun'), paint: paintCell },
  { name: 'blood', part: stain, mat: 'blood', weights: only('stain'), paint: paintBlood },
  ...DROPS.map((part, k) => ({ name: 'blood', part, mat: 'blood', weights: only('blood_' + (k + 1)), paint: paintBlood })),
  { name: 'knife', part: knife, mat: 'knife', weights: bladeW, paint: paintKnife },
  { name: 'knife', part: knifeGrip, mat: 'knifegrip', weights: only('knife'), paint: paintKnifeGrip },
  { name: 'knife', part: sheath, mat: 'leather', weights: only('pelvis'), paint: paintSheath },
  { name: 'eyes', part: eyes, mat: 'eye', weights: only('head'), paint: paintEye },
  { name: 'teeth and hair', part: bits, mat: 'skin', weights: only('head'), paint: paintFlat(0.45, 0.1) },
  { name: 'lids', part: lids, mat: 'skin', weights: only('head'), paint: (p, n) => { const c = mix3(rgb('lid'), rgb('skinDark'), sstep(0.4, 0.7, fbm3(p, 0.3, 2, 61))); const k = 0.9 + 0.1 * n[1]; return [c[0] * k, c[1] * k, c[2] * k]; } },
];
let top = 0; for (let k = 1; k < skin.pos.length; k += 3) top = Math.max(top, skin.pos[k]);
console.log(`height to the top of the head ${(top * S).toFixed(2)} m`);
saveSkinned({ name: NAME, script: 'build-roblin.mjs', joints, surfaces, materials, scale: S, outDir, clips, clothPng: cloth.png(), clothDensity: 25 });
tick('saved');
if (!game) {
  fs.writeFileSync(path.join(outDir, 'clips.json'), JSON.stringify(clips.filter((c) => c.num).map(({ name, num, duration, loop, slow, back }) => ({ name, num, duration, loop: !!loop, slow: slow || 0, back: back || 0 }))));
  const SZ = 1.25, GD = SZ * 5.5, GAMECAM = { pitch: 0, fov: 26, cam: { pos: [0, SZ * 0.45 + GD * Math.SQRT1_2, GD * Math.SQRT1_2], down: 45 } }; // the game's camera, as tools/render-study.mjs has it (for a figure 1.25 m tall)
  const st = { clip: 'stance', time: 0 }, gunV = { ...st, dist: 0.6, camY: 0.6, lookY: 0.58, offset: [-0.04, 0, -0.56] }, face = { dist: 0.86, camY: 0.86, lookY: 0.83, pitch: 0.04 };
  fs.writeFileSync(path.join(outDir, 'views.json'), JSON.stringify({
    '01_turn': { w: 460, h: 520, views: [['1 front', 0, st], ['2 side', Math.PI / 2, st], ['3 back', Math.PI, st], ['4 three-quarter', -0.6, st]] },
    '07_pistol': { w: 560, h: 520, views: [['30 pistol, the plate side', Math.PI / 2, { ...gunV, dist: 0.78 }], ['31 pistol, the capsule side', -Math.PI / 2, { ...gunV, dist: 0.78 }], ['32 pistol, from the front', -0.6, { ...gunV, dist: 0.7 }], ['52 pistol, front, plate side', 0.6, { ...gunV, dist: 0.7 }], ['53 pistol, from above', Math.PI / 2, { ...gunV, dist: 0.6, camY: 1.05 }]] },
    '08_knife': { w: 560, h: 520, views: [['47 knife in its sheath', 2.0, { ...st, dist: 0.95, camY: 0.45, lookY: 0.34 }], ['48 knife, from behind', Math.PI, { ...st, dist: 1.5, camY: 0.6, lookY: 0.5 }], ['49 knife drawn', 0.7, { clip: 'melee', time: 0.33, dist: 2.5, camY: 0.7, lookY: 0.56 }], ['50 the cut', 0.2, { clip: 'melee', time: 0.43, dist: 1.9, camY: 0.7, lookY: 0.56 }], ['51 the cut, game camera', 0.5, { ...GAMECAM, clip: 'melee', time: 0.43 }]] },
    '02_tpose': { w: 560, h: 520, views: [['5 stance, front', 0, st], ['6 stance, three-quarter', -0.7, st], ['7 stance, side', 1.2, st]] },
    '03_close': { w: 560, h: 520, views: [['8 face', 0, face], ['9 face, three-quarter', -0.65, face], ['14 face, side', Math.PI / 2, face]] },
    '05_detail': { w: 560, h: 520, views: [['16 hand', 0, { dist: 0.62, camY: 0.38, lookY: 0.33, lookX: 0.34 }], ['17 vest and shoulders', 0.35, { dist: 0.95, camY: 0.62, lookY: 0.57 }], ['18 jeans', 0.4, { dist: 1.05, camY: 0.32, lookY: 0.27 }]] },
    '04_game': { w: 460, h: 520, views: [['10 game camera', 0.5, GAMECAM], ['11 game camera, back', Math.PI + 0.5, GAMECAM], ['12 from above', 0, { pitch: 1.2, dist: 3.6 }], ['13 wire, head', -0.6, { wire: true, bg: 0x1c1c1e, ink: '#e8e4da', stand: 0, dist: 0.62, camY: 0.86, lookY: 0.83 }]] },
    '06_patches': { w: 560, h: 520, views: [['19 belt and hip module', 0.95, { dist: 0.6, camY: 0.5, lookY: 0.44 }], ['20 boots', 0.6, { dist: 0.8, camY: 0.18, lookY: 0.07 }], ['21 back', Math.PI - 0.45, { dist: 1.9, camY: 0.62, lookY: 0.5 }]] },
  }));
}
