// The shapes that lie and stand on the map, made in code at boot (seeded): rocks from pebbles to
// boulders, and the bones of old battles. Rounded and smooth shaded like the figures, each painted in
// its corners' colours (dust settled on top, darker underneath, stains), with a fine grain picture over
// it. Laid out by src/world/arena.js; every kind is drawn in one go (an InstancedMesh).
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js';
import { noise, fbm } from '../game/ground.js';

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// a fine grain for rock and bone: speckles, pits with a lit lower lip, hairline cracks (grey: the colour
// comes from the thing)
export function grainTexture(seed, S = 256) {
  const c = document.createElement('canvas'), ctx = c.getContext('2d'), rng = createRng(seed);
  c.width = c.height = S;
  ctx.fillStyle = '#d6d6d6'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) {
    const x = rng.range(0, S), y = rng.range(0, S), r = rng.range(6, 22), g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rng.chance(0.5) ? 'rgba(110,110,110,0.28)' : 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(160,160,160,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let i = 0; i < S * S * 0.09; i++) { const v = Math.round(rng.range(110, 250)); ctx.fillStyle = `rgba(${v},${v},${v},0.45)`; ctx.fillRect(rng.int(0, S - 1), rng.int(0, S - 1), 1, 1); }
  for (let i = 0; i < 70; i++) { const x = rng.int(2, S - 4), y = rng.int(2, S - 4), w = rng.int(1, 3); ctx.fillStyle = 'rgba(60,60,60,0.6)'; ctx.fillRect(x, y, w, 1); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x, y + 1, w, 1); }
  ctx.strokeStyle = 'rgba(70,70,70,0.45)'; ctx.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    let x = rng.range(0, S), y = rng.range(0, S), a = rng.range(0, Math.PI * 2);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 7; k++) { a += rng.range(-0.7, 0.7); x += Math.cos(a) * rng.range(4, 10); y += Math.sin(a) * rng.range(4, 10); ctx.lineTo(x, y); }
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// A rock, 1 m across before it is sized: a block with flat sides and sharp edges, some corners broken
// off (the designer, 2026-12-02: "more blocky with sharper edges, now they're too smooth"). detail: how
// fine (1: a pebble's 80 faces, 3: a boulder's 1280). Painted: dust on what faces up, dark underneath and in the dips.
export function rockGeometry(seed, detail) {
  const rng = createRng(seed);
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4); // (one corner where faces meet: smooth, and it cannot split open)
  // (the six sides of a leaning, lopsided block, then a few corners broken off)
  const planes = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([x, y, z]) => {
    const foot = y < 0, tilt = foot ? 0.1 : 0.3; // (the foot nearly level: it sits)
    const n = new THREE.Vector3(x + rng.range(-tilt, tilt), y + rng.range(-tilt, tilt), z + rng.range(-tilt, tilt)).normalize();
    return { n, d: foot ? rng.range(0.5, 0.6) : rng.range(0.5, 0.78) };
  });
  for (let i = 0; i < 5; i++) {
    const n = new THREE.Vector3(rng.range(-1, 1), rng.range(-0.3, 1), rng.range(-1, 1)).normalize();
    planes.push({ n, d: rng.range(0.7, 0.92) });
  }
  const pos = g.attributes.position, v = new THREE.Vector3(), dip = new Float32Array(pos.count), nor = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const a = fbm(v.x * 1.3 + v.y * 0.9, v.z * 1.3 - v.y * 0.7, seed, 2), b = fbm(v.x * 4 - v.y * 2.1, v.z * 4 + v.y * 1.7, seed + 9, 2);
    // out along its ray to the first flat side it meets (never past the ball it began as: the room a
    // rock keeps round itself on the map is measured for that size)
    let t = 1, face = null;
    for (const p of planes) { const along = v.dot(p.n); if (along > 1e-3 && p.d / along < t) { t = p.d / along; face = p; } }
    // (each corner lit as its own side is: flat faces, and a narrow bevel one face wide where two meet)
    const n = face ? face.n : v;
    nor[i * 3] = n.x; nor[i * 3 + 1] = n.y; nor[i * 3 + 2] = n.z;
    t *= 1 + 0.045 * a + 0.02 * b; // (a little unevenness: stone, not a cut gem)
    dip[i] = a * 0.7 + b * 0.3;
    pos.setXYZ(i, v.x * t * 0.5, v.y * t * 0.5, v.z * t * 0.5);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const col = new Float32Array(pos.count * 3), uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), up = nor[i * 3 + 1];
    const dust = smooth(0.15, 0.85, up) * (0.75 + 0.5 * noise(x * 5 + 3, z * 5, seed + 4)), low = 0.62 + 0.38 * smooth(-0.3, 0.1, y);
    const band = 0.1 * Math.sin((y + 0.25 * dip[i]) * 34); // (layers in the stone)
    const shade = (1 + 0.38 * dip[i] + band + 0.16 * (noise(x * 23 + y * 11, z * 23 - y * 7, seed) - 0.5)) * low;
    // (dust: paler and a little yellower, the ground's own colour settling on it)
    col[i * 3] = shade * (1 + dust * 1.5); col[i * 3 + 1] = shade * (1 + dust * 1.35); col[i * 3 + 2] = shade * (1 + dust * 1.1);
    uv[i * 2] = (x + 0.6 * z) * 2.4; uv[i * 2 + 1] = (y + 0.6 * z) * 2.4; // (a slanted lay: no face gets the picture edge on)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// ------------------------------------------------------------------ bones
// (sizes in metres, for a figure of Roblin's size: he is drawn 1.8 m tall with a big head)
const at = (g, x, y, z) => g.translate(x, y, z);
const ball = (r, sx = 1, sy = 1, sz = 1, w = 12, h = 8) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz);
const rod = (r, len) => new THREE.CapsuleGeometry(r, len, 3, 8);

// the parts as one shape, painted: bone, mottled, rust-stained in patches; `dark`: [x, y, z, r] spots
// painted near black (eye sockets); `sunk`: below this height it goes dark (it stood in the ground)
function bone(parts, seed, { dark = [], sunk = -1e6 } = {}) {
  const g = mergeGeometries(parts.map((p) => (p.index ? p : mergeVertices(p))));
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let s = 0.86 + 0.24 * (noise(x * 31 + y * 13, z * 31 - y * 17, seed) - 0.5);
    const stain = smooth(0.5, 0.8, noise(x * 6 + y * 3 + 4, z * 6 - y * 2, seed + 3)) * 0.55 + smooth(sunk + 0.1, sunk, y) * 0.5;
    for (const d of dark) if (Math.hypot(x - d[0], y - d[1], z - d[2]) < d[3]) s *= 0.16;
    // (a stain: darker and redder - the planet's dust got into it)
    col[i * 3] = s * (1 - stain * 0.3); col[i * 3 + 1] = s * (1 - stain * 0.52); col[i * 3 + 2] = s * (1 - stain * 0.62);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// a long bone lying along x: a shaft, two knuckles at each end
export function longBone(seed) {
  const shaft = rod(0.04, 0.5).rotateZ(Math.PI / 2), parts = [shaft];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(at(ball(0.062, 1.15, 0.95, 1), sx * 0.28, 0, sz * 0.034));
  return bone(parts, seed);
}
// one rib lying flat: a bent bar
export function ribPiece(seed) {
  return bone([new THREE.TorusGeometry(0.3, 0.026, 7, 18, 2.0).rotateX(-Math.PI / 2), at(ball(0.04), 0.3, 0, 0)], seed);
}
// a skull looking along +z: the brain case, the face under it, teeth; its sockets pressed in and dark
export function skull(seed) {
  const parts = [ball(0.17, 0.95, 0.9, 1.1, 22, 16), at(ball(0.115, 0.95, 0.8, 1, 16, 12), 0, -0.075, 0.125)];
  for (let i = 0; i < 5; i++) parts.push(at(ball(0.02, 1, 1.3, 1, 6, 5), (i - 2) * 0.026, -0.165, 0.2 - Math.abs(i - 2) * 0.012));
  const g = mergeGeometries(parts), pos = g.attributes.position, holes = [[-0.068, -0.01, 0.16, 0.058], [0.068, -0.01, 0.16, 0.058], [0, -0.085, 0.235, 0.034]];
  for (let i = 0; i < pos.count; i++) for (const h of holes) {
    const d = Math.hypot(pos.getX(i) - h[0], pos.getY(i) - h[1], pos.getZ(i) - h[2]);
    if (d < h[3]) pos.setZ(i, pos.getZ(i) - 0.045 * (1 - d / h[3]));
  }
  g.computeVertexNormals();
  return bone([g], seed, { dark: holes.map((h) => [h[0], h[1], h[2] - 0.02, h[3] * 0.95]) });
}
// one piece of a backbone at z, `k` times life size: a body, a spike up, a nub each side
const vertebra = (z, k, y = 0) => [at(ball(0.05 * k, 1.1, 1, 0.8), 0, y, z), at(new THREE.ConeGeometry(0.022 * k, 0.09 * k, 6), 0, y + 0.075 * k, z), at(ball(0.024 * k), 0.06 * k, y, z), at(ball(0.024 * k), -0.06 * k, y, z)];
// a length of backbone lying along z
export function spinePiece(seed) {
  const parts = [];
  for (let i = 0; i < 5; i++) parts.push(...vertebra((i - 2) * 0.105, 1, -0.012 * (i - 2) ** 2));
  return bone(parts, seed);
}
// A rib cage lying on its back along z, its backbone on the floor (y 0) and its ribs standing up from it
// and curving in, open on top; some ribs broken short. radii: each pair's half width (m); gap: metres
// from pair to pair; tube: a rib's thickness; k: the backbone's size (times life).
export function ribCage(seed, radii, gap, tube, k) {
  const rng = createRng(seed), parts = [], n = radii.length;
  for (let i = 0; i < n; i++) {
    const z = (i - (n - 1) / 2) * gap, R = radii[i];
    parts.push(...vertebra(z, k), ...vertebra(z + gap / 2, k));
    for (const side of [1, -1]) {
      const arc = rng.chance(0.3) ? rng.range(0.9, 1.6) : rng.range(2.25, 2.5); // (from the backbone up and over)
      const rib = new THREE.TorusGeometry(R, tube, 7, 20, arc).rotateZ(side > 0 ? -Math.PI / 2 : -Math.PI / 2 - arc);
      parts.push(at(rib, 0, R, z));
      const end = side > 0 ? -Math.PI / 2 + arc : -Math.PI / 2 - arc; // (a rounded tip where it ends)
      parts.push(at(ball(tube * 1.15, 1, 1, 1, 8, 6), Math.cos(end) * R, R + Math.sin(end) * R, z));
    }
  }
  return bone(parts, seed, { sunk: radii[0] * 0.3 });
}
// a forearm and hand standing up out of the ground (y 0 is where the ground is to be), fingers curled
export function armPiece(seed) {
  const parts = [at(rod(0.028, 0.5), -0.032, 0.18, 0), at(rod(0.024, 0.5), 0.034, 0.18, 0.01), at(ball(0.05, 1.3, 0.8, 0.9), 0, 0.47, 0), at(ball(0.07, 1, 1.1, 0.45), 0, 0.56, 0.005)];
  for (let i = 0; i < 4; i++) parts.push(at(rod(0.017, 0.1).rotateX(0.7 + i * 0.12), (i - 1.5) * 0.034, 0.67, 0.045 + i * 0.006));
  parts.push(at(rod(0.018, 0.08).rotateZ(-1.0), 0.095, 0.56, 0.02));
  return bone(parts, seed, { sunk: 0.02 });
}
