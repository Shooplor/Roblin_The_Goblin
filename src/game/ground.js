// The ground of the map as the rules know it: how high it is at every point (gentle rolls, bumps, the
// craters and pocks of old battles) and what STANDS on it that nothing walks through (the larger rocks,
// the great rib cages). Made once from CONFIG.arena.land with a seed: the same map every time.
// Pure and tested (tests/ground.test.js): no DOM, no three.js. The drawn side: src/world/arena.js.
//
// The game itself stays flat: positions are [x, z], and only the views lift things to heightAt(x, z).
//   G: { heightAt(x, z), solids: [s], craters: [c], seed }
//   s: { x, z, r, kind: 'rock' | 'ribs', shots (does it stop a shot), id (which thing it belongs to),
//        size, yaw (how the view draws it) }
//   c: { x, z, r, depth, rim }   a bowl r metres across its half, a low ring thrown up round it
import { createRng } from '../core/rng.js';

// ---- smooth noise from a seed (no tables, no state): 0..1 at any point
const hash = (ix, iz, seed) => {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise(x, z, seed = 0) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz, seed), b = hash(ix + 1, iz, seed), c = hash(ix, iz + 1, seed), d = hash(ix + 1, iz + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// several sizes of it laid over each other, each turned a little (no straight grain): about -1..1
export function fbm(x, z, seed = 0, octaves = 3) {
  let sum = 0, amp = 1, all = 0;
  for (let o = 0; o < octaves; o++) {
    sum += (noise(x, z, seed + o * 17) * 2 - 1) * amp; all += amp;
    const nx = x * 1.6 - z * 1.2, nz = x * 1.2 + z * 1.6; // (turned 37 degrees, twice as fine)
    x = nx + 5.3; z = nz + 1.7; amp *= 0.5;
  }
  return sum / all;
}

// a crater's own height at d metres from its middle: the bowl, and the ring round it
const RING = 0.3; // (how wide the ring is, in bowl radii)
export function craterHeight(c, d) {
  const t = d / c.r;
  if (t > 1 + 3 * RING) return 0;
  const bowl = t < 1 ? (1 - t * t) ** 2 : 0;
  return -c.depth * bowl + c.rim * Math.exp(-(((t - 1) / RING) ** 2));
}

// A: CONFIG.arena (its `land`)
export function createGround(A) {
  const L = A.land, rng = createRng(L.seed), hx = A.size[0] / 2, hz = A.size[1] / 2;
  const solids = [], craters = [];
  const far = (x, z, list, room) => list.every((o) => Math.hypot(o.x - x, o.z - z) >= o.r + room);
  const place = (r, edge, test) => {
    for (let n = 0; n < 200; n++) {
      const x = rng.range(-hx + edge, hx - edge), z = rng.range(-hz + edge, hz - edge);
      if (Math.hypot(x - L.start[0], z - L.start[1]) < L.clear + r) continue; // (room where he starts)
      if (test(x, z)) return [x, z];
    }
    return null;
  };
  let id = 0;
  // the great rib cages: long, so each is a row of circles along its spine. Shots fly between the ribs.
  for (let i = 0; i < L.ribs.n; i++) {
    const len = L.ribs.length, r = L.ribs.radius, at = place(len / 2 + r, L.edge, (x, z) => far(x, z, solids, len / 2 + r + L.gap));
    if (!at) continue;
    const yaw = rng.range(0, Math.PI), k = Math.max(2, Math.ceil(len / r));
    for (let j = 0; j < k; j++) {
      const t = (j / (k - 1) - 0.5) * (len - r);
      solids.push({ x: at[0] + Math.sin(yaw) * t, z: at[1] + Math.cos(yaw) * t, r, kind: 'ribs', shots: false, id, size: len, yaw, first: j === 0, cx: at[0], cz: at[1] });
    }
    id++;
  }
  // the larger rocks: one circle each, tall enough to stop a shot
  for (let i = 0; i < L.rocks.n; i++) {
    const r = rng.range(L.rocks.radius[0], L.rocks.radius[1]), at = place(r, L.edge, (x, z) => far(x, z, solids, r + L.gap));
    if (at) solids.push({ x: at[0], z: at[1], r, kind: 'rock', shots: true, id: id++, size: r, yaw: rng.range(0, Math.PI * 2), first: true, cx: at[0], cz: at[1] });
  }
  // the craters, clear of what stands and mostly clear of each other; then the small pocks, anywhere
  for (const [K, big] of [[L.craters, true], [L.pocks, false]]) for (let i = 0; i < K.n; i++) {
    const r = rng.range(K.radius[0], K.radius[1]);
    const at = place(big ? r : 0, big ? 1 : 0.5, (x, z) => far(x, z, solids, r * (1 + 2 * RING)) && (!big || far(x, z, craters, r * 0.9)));
    if (at) craters.push({ x: at[0], z: at[1], r, depth: r * rng.range(K.depth[0], K.depth[1]), rim: r * K.rim });
  }
  // (reach: beyond this a crater adds nothing - a quick way out of the loop)
  for (const c of craters) c.reach = c.r * (1 + 3 * RING);

  const heightAt = (x, z) => {
    let h = L.roll[0] * fbm(x / L.roll[1], z / L.roll[1], L.seed, 3) + L.bumps[0] * fbm(x / L.bumps[1], z / L.bumps[1], L.seed + 50, 2);
    for (const c of craters) {
      const dx = x - c.x, dz = z - c.z;
      if (dx > c.reach || dx < -c.reach || dz > c.reach || dz < -c.reach) continue;
      h += craterHeight(c, Math.hypot(dx, dz));
    }
    return h;
  };
  return { heightAt, solids, craters, seed: L.seed };
}

// Something round (o: { x, z }, `radius` metres) kept out of what stands on the ground: pushed straight
// out of each. Returns true when it was moved.
export function keepOff(o, radius, solids) {
  let moved = false;
  for (const s of solids) {
    let dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz);
    const need = s.r + radius;
    if (d >= need) continue;
    if (d < 1e-6) { dx = 1; dz = 0; d = 1; }
    o.x = s.x + (dx / d) * need; o.z = s.z + (dz / d) * need;
    moved = true;
  }
  return moved;
}

// The way to go ([ux, uz], a unit direction) for something `radius` wide at [x, z], turned along the
// side of whatever stands in its way (within `skirt` metres of touching it): it goes round, not into it.
export function steerRound(x, z, ux, uz, radius, skirt, solids) {
  for (const s of solids) {
    const nx = x - s.x, nz = z - s.z, nd = Math.hypot(nx, nz);
    if (nd > s.r + radius + skirt || nd < 1e-6) continue;
    const into = (ux * nx + uz * nz) / nd;
    if (into >= 0) continue; // (going away from it already)
    ux -= (into * nx) / nd; uz -= (into * nz) / nd;
    let l = Math.hypot(ux, uz);
    if (l < 0.05) { ux = -nz / nd; uz = nx / nd; l = 1; } // (dead on: one side, always the same)
    ux /= l; uz /= l;
  }
  return [ux, uz];
}
