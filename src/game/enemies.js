// The enemies: STAND-INS for the prototype (the designer, 2026-12-02: "enemies come out of all sides").
// They BURST OUT OF THE GROUND (the designer, 2026-12-03: "Enemies should burst out of the ground leaving holes
// behind them") anywhere on the map - never close to Roblin, never under a rock - and leave a hole that stays.
// Then they go at the player, keep out of each other and stop when they reach him - and BITE him (the designer,
// 2026-12-03: "Enemies should damage us with their attacks"): one that has reached him strikes (N.attack: its
// 'attack' clip's time, the blow at hitAt s of it), and if he is still within reach as the blow lands it hurts
// him - a 'bite'. Knocked out of reach, or he gone, the blow misses. Then it waits N.attack.rest s.
// HOW MANY COME is the wave's (./waves.js sets E.left, E.max, E.every); without them they come for ever.
// Pure and tested (tests/enemies.test.js): no DOM, no three.js; a seeded RNG.
//   E: { list: [e], next (s until the next comes), id, holes: [h], left (how many are still to come: the wave's;
//        undefined: no end), max / every (how many at once and s between two: the wave's; undefined: N's) }
//   e also: atk (s into its strike, or -1), wait (s until it may strike again)
//   e: { id, x, z, yaw, hp, flash (s left of its hit flash), vx, vz (a knock, dying away), dead (s since
//        it died, or -1: alive), phase (its walk), rise (s still to go of its climb out of the ground: it
//        stands where its hole is), under (still under the ground: nothing can hit it) }
//   nests: the swarms still coming out of a hole - { hole (h), left (how many still to come), t (s until the next) }
//   h: { id, x, z, age (s since it broke open), out (s since it began to fill up, or -1: it stays) }
//   N: CONFIG.enemies, A: CONFIG.arena
import { damp, angleDelta } from '../core/math.js';
import { keepOff, steerRound } from './ground.js';

export function createEnemies(N) {
  return { list: [], next: N.first, id: 0, holes: [], hid: 0, nests: [] };
}

// can it be hit: alive, and no longer under the ground
export const hittable = (e) => e.dead < 0 && !e.under;

// Where the next one breaks out: [x, z] anywhere on the map - B.edge m in from its edge, at least B.clear m from
// the player (p), clear of what stands on the ground, and (while there is room) B.apart m from the holes there are.
export function burstSpot(E, p, N, A, rng, solids = []) {
  const B = N.burst, hx = A.size[0] / 2 - B.edge, hz = A.size[1] / 2 - B.edge;
  let last = null;
  for (let n = 0; n < 40; n++) {
    const x = rng.range(-hx, hx), z = rng.range(-hz, hz);
    if (Math.hypot(x - p.x, z - p.z) < B.clear) continue;
    if (solids.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + N.radius + 0.4)) continue;
    last = [x, z];
    if (n < 25 && E.holes.some((h) => Math.hypot(x - h.x, z - h.z) < B.apart)) continue;
    return last;
  }
  // (nowhere fits - the player is huge or the map is full: the map's corner furthest from him)
  return last || [p.x > 0 ? -hx : hx, p.z > 0 ? -hz : hz];
}

// One more: it breaks out of the ground (its hole is left there) and takes N.burst.time s to climb out.
// from: a hole already open (a swarm's, N.swarm): it comes out of that one, a little off its middle, and once out
// it spills away from the hole (N.swarm.spill m/s, dying away as a knock does); no new hole is made.
export function spawnEnemy(E, N, A, rng, p = { x: 0, z: 0 }, solids = [], from = null) {
  const B = N.burst;
  let x, z, vx = 0, vz = 0;
  if (from) {
    const a = rng.range(0, Math.PI * 2), r = rng.range(0.15, 1) * B.hole * (N.swarm?.mouth ?? 0.8), out = N.swarm?.spill ?? 0;
    x = from.x + Math.cos(a) * r; z = from.z + Math.sin(a) * r; vx = Math.cos(a) * out; vz = Math.sin(a) * out;
  } else [x, z] = burstSpot(E, p, N, A, rng, solids);
  const e = { id: E.id++, x, z, yaw: Math.atan2(p.x - x, p.z - z), hp: N.hp, flash: 0, vx, vz, dead: -1, phase: rng.next(), rise: B.time, under: true, atk: -1, wait: 0 };
  E.list.push(e);
  if (from) return e;
  E.holes.push({ id: E.hid++, x, z, age: 0, out: -1 });
  // (more holes than may stay: the oldest that still stays begins to fill up)
  const stay = E.holes.filter((h) => h.out < 0);
  if (stay.length > B.holes) stay[0].out = 0;
  return e;
}

// Where a dead one's belly is once it lies on its back: { x, z } (N.pop.off: [to its right, ahead] m, as it faces)
export function bellyOf(e, N) {
  const [r, f] = N.pop.off, c = Math.cos(e.yaw), s = Math.sin(e.yaw);
  return { x: e.x + r * c + f * s, z: e.z - r * s + f * c };
}

// A step of dt seconds. solids: what stands on the ground (./ground.js): they go round it. Returns what
// happened: [{ what: 'spawn', e } | { what: 'pop', e, x, z } (a dead one's belly bursts, there) | { what: 'bite', e, dmg }
// (its blow landed on the player)].
// p: the player { x, z, dead (s since he died, or -1 / undefined: alive) }.
export const aliveOf = (E) => E.list.reduce((n, e) => n + (e.dead < 0 ? 1 : 0), 0);
export function stepEnemies(E, p, dt, N, A, rng, solids = []) {
  const events = [], AT = N.attack, pAlive = !(p.dead >= 0);
  // THE SWARMS (the designer, 2026-12-03: "make much less holes but from those holes a lot of enemies should emerge
  // like a swarm of bugs"): every E.every s a hole breaks open and the first comes out of it; the rest of its swarm
  // (E.swarm, or N.swarm.size: how many a hole gives) follow out of the same hole, one every N.swarm.gap s - never
  // more alive at once than E.max. A swarm's members are the wave's (E.left counts them down as they come out).
  E.next -= dt;
  E.nests ??= [];
  let alive = aliveOf(E);
  const most = E.max ?? N.max, SW = N.swarm;
  if (E.next <= 0) {
    E.next = E.every ?? N.every;
    const free = (E.left ?? Infinity) - E.nests.reduce((n, s) => n + s.left, 0);
    if (alive < most && free > 0) {
      if (E.left != null) E.left--;
      events.push({ what: 'spawn', e: spawnEnemy(E, N, A, rng, p, solids), hole: true }); alive++;
      const n = SW ? Math.min(free, E.swarm ?? SW.size) : 1;
      if (n > 1) E.nests.push({ hole: E.holes[E.holes.length - 1], left: n - 1, t: SW.gap });
    }
  }
  for (const s of E.nests) {
    s.t -= dt;
    if (s.t > 0 || alive >= most) continue;
    s.t = SW.gap * rng.range(0.5, 1.5); s.left--;
    if (E.left != null) E.left--;
    events.push({ what: 'spawn', e: spawnEnemy(E, N, A, rng, p, solids, s.hole) }); alive++;
  }
  if (E.nests.some((s) => s.left <= 0)) E.nests = E.nests.filter((s) => s.left > 0);
  // the holes: each a little older; one that fills up is gone when it is full
  for (const h of E.holes) { h.age += dt; if (h.out >= 0) h.out += dt; }
  if (E.holes.some((h) => h.out >= N.burst.close)) E.holes = E.holes.filter((h) => h.out < N.burst.close);
  for (const e of E.list) {
    e.flash = Math.max(0, e.flash - dt);
    // (dead: N.pop.at s on, on its back, its belly bursts - where the belly then is, is told)
    if (e.dead >= 0) { const was = e.dead; e.dead += dt; if (was < N.pop.at && e.dead >= N.pop.at) events.push({ what: 'pop', e, ...bellyOf(e, N) }); continue; }
    // (still climbing out of its hole: it does not go anywhere yet)
    if (e.rise > 0) { e.rise = Math.max(0, e.rise - dt); e.under = e.rise > N.burst.time - N.burst.safe; if (e.rise > 0) continue; }
    // at the player, stopping when it touches him
    const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz), reach = N.radius + N.stop;
    // its strike: it stands through it; the blow lands at AT.hitAt - on him, if he is still there
    const striking = AT && e.atk >= 0;
    if (striking) {
      const was = e.atk; e.atk += dt;
      if (was < AT.hitAt && e.atk >= AT.hitAt && pAlive && d <= reach + AT.reach) events.push({ what: 'bite', e, dmg: AT.damage });
      if (e.atk >= AT.time) { e.atk = -1; e.wait = AT.rest; }
    } else if (AT) {
      e.wait = Math.max(0, (e.wait ?? 0) - dt);
      if (pAlive && d <= reach + AT.near && e.wait <= 0 && N.speed > 0) e.atk = 0; // (a held one - the tests' - does not strike)
    }
    if (d > 1e-6) {
      e.yaw += angleDelta(e.yaw, Math.atan2(dx, dz)) * damp(N.turn, dt);
      if (d > reach && !striking) { const s = Math.min(N.speed * dt, d - reach), [ux, uz] = steerRound(e.x, e.z, dx / d, dz / d, N.radius, N.skirt ?? 0, solids); e.x += ux * s; e.z += uz * s; e.phase = (e.phase + dt * N.steps) % 1; }
    }
    // a knock from a blow, dying away
    e.x += e.vx * dt; e.z += e.vz * dt;
    const k = Math.exp(-N.knockStop * dt); e.vx *= k; e.vz *= k;
  }
  // they keep out of each other (pushed apart, half each) and out of the player (all of it theirs);
  // a few rounds, so a crowd pressing in from every side settles instead of squeezing together
  const L = E.list.filter((e) => e.dead < 0 && !(e.rise > 0));
  for (let round = 0; round < N.rounds; round++) for (let i = 0; i < L.length; i++) {
    const a = L[i];
    for (let j = i + 1; j < L.length; j++) {
      const b = L[j];
      let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      const need = 2 * N.radius;
      if (d >= need) continue;
      if (d < 1e-6) { dx = 1; dz = 0; d = 1; }
      const push = (need - d) / 2;
      a.x -= (dx / d) * push; a.z -= (dz / d) * push; b.x += (dx / d) * push; b.z += (dz / d) * push;
    }
    let dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz);
    const need = N.radius + N.stop * 0.5;
    if (d < need) { if (d < 1e-6) { dx = 1; dz = 0; d = 1; } a.x = p.x + (dx / d) * need; a.z = p.z + (dz / d) * need; }
    keepOff(a, N.radius, solids); // (and out of the rocks, whatever pushed it there)
  }
  // (the dead are gone once their fall is over)
  E.list = E.list.filter((e) => e.dead < N.fall);
  return events;
}

// Hurt by dmg, knocked along [kx, kz] (a unit direction) at `knock` m/s. Returns 'hit' or 'kill'
// (null: it was dead already).
export function hurtEnemy(e, dmg, kx, kz, knock, N) {
  if (!hittable(e)) return null;
  e.hp -= dmg;
  e.flash = N.flash;
  e.vx += kx * knock; e.vz += kz * knock;
  if (e.hp > 0) return 'hit';
  e.dead = 0;
  return 'kill';
}
