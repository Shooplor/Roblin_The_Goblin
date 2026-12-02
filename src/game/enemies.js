// The enemies: STAND-INS for the prototype (the designer, 2026-12-02: "enemies come out of all sides").
// They walk in from the map's edges at the player, keep out of each other and stop when they reach him.
// They do NOT hurt him yet: health, dying and the waves are not designed (docs/concept.md). Pure and
// tested (tests/enemies.test.js): no DOM, no three.js; a seeded RNG.
//   E: { list: [e], next (s until the next comes), id }
//   e: { id, x, z, yaw, hp, flash (s left of its hit flash), vx, vz (a knock, dying away), dead (s since
//        it died, or -1: alive), phase (its walk) }
//   N: CONFIG.enemies, A: CONFIG.arena
import { damp, angleDelta } from '../core/math.js';
import { keepOff, steerRound } from './ground.js';

export function createEnemies(N) {
  return { list: [], next: N.first, id: 0 };
}

// One more, on the map's edge: a random side, a random place along it
export function spawnEnemy(E, N, A, rng) {
  const hx = A.size[0] / 2 + N.outside, hz = A.size[1] / 2 + N.outside, side = rng.int(0, 3), t = rng.range(-1, 1);
  const [x, z] = side === 0 ? [t * hx, -hz] : side === 1 ? [t * hx, hz] : side === 2 ? [-hx, t * hz] : [hx, t * hz];
  const e = { id: E.id++, x, z, yaw: 0, hp: N.hp, flash: 0, vx: 0, vz: 0, dead: -1, phase: rng.next() };
  E.list.push(e);
  return e;
}

// A step of dt seconds. solids: what stands on the ground (./ground.js): they go round it. Returns what
// happened: [{ what: 'spawn', e }].
export function stepEnemies(E, p, dt, N, A, rng, solids = []) {
  const events = [];
  E.next -= dt;
  const alive = E.list.reduce((n, e) => n + (e.dead < 0 ? 1 : 0), 0);
  if (E.next <= 0) {
    E.next = N.every;
    if (alive < N.max) events.push({ what: 'spawn', e: spawnEnemy(E, N, A, rng) });
  }
  for (const e of E.list) {
    e.flash = Math.max(0, e.flash - dt);
    if (e.dead >= 0) { e.dead += dt; continue; }
    // at the player, stopping when it touches him
    const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz), reach = N.radius + N.stop;
    if (d > 1e-6) {
      e.yaw += angleDelta(e.yaw, Math.atan2(dx, dz)) * damp(N.turn, dt);
      if (d > reach) { const s = Math.min(N.speed * dt, d - reach), [ux, uz] = steerRound(e.x, e.z, dx / d, dz / d, N.radius, N.skirt ?? 0, solids); e.x += ux * s; e.z += uz * s; e.phase = (e.phase + dt * N.steps) % 1; }
    }
    // a knock from a blow, dying away
    e.x += e.vx * dt; e.z += e.vz * dt;
    const k = Math.exp(-N.knockStop * dt); e.vx *= k; e.vz *= k;
  }
  // they keep out of each other (pushed apart, half each) and out of the player (all of it theirs);
  // a few rounds, so a crowd pressing in from every side settles instead of squeezing together
  const L = E.list.filter((e) => e.dead < 0);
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
  if (e.dead >= 0) return null;
  e.hp -= dmg;
  e.flash = N.flash;
  e.vx += kx * knock; e.vz += kz * knock;
  if (e.hp > 0) return 'hit';
  e.dead = 0;
  return 'kill';
}
