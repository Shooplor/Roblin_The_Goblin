// The loot: GEMS dropped by dying enemies (the designer, 2026-12-03: "a collectible 3D gem that the enemies
// will drop when dying ... 5 variants that will randomly drop as loot flying with a light path from dead
// enemies"). A gem is thrown out of the body in an arc, lands a little way off and lies there; when Roblin
// comes near it flies to him and is his. What a gem is worth is NOT designed: they are only counted (L.got).
// Pure and tested (tests/loot.test.js): no DOM, no three.js; its own seeded RNG (the loot must not change
// who comes when).
//   L: { list: [g], id, got (gems taken this battle) }
//   g: { id, kind (which of the G.kinds shapes), x0, z0 (the body), x1, z1 (where it lands), x, z, h (m over
//        the ground), t (s since it was thrown), down (it has landed), pull (m/s it flies to him at; 0: it lies) }
//   G: CONFIG.loot, A: CONFIG.arena
import { keepOff } from './ground.js';

export function createLoot() {
  return { list: [], id: 0, got: 0 };
}

// Where a gem thrown `t` s ago is: [x, z, h] - straight over the ground from the body to its landing, and
// an arc over it (from the body's height G.from to lying at 0, G.high m higher in the middle)
export function gemAt(g, t, G) {
  const k = Math.max(0, Math.min(1, t / G.fly));
  return [g.x0 + (g.x1 - g.x0) * k, g.z0 + (g.z1 - g.z0) * k, G.from * (1 - k) + 4 * G.high * k * (1 - k)];
}

// A body at (x, z) throws a gem (or, by G.chance, none: null). It lands G.throw m away, any way round, inside
// the map and off what stands on the ground. More than G.most lying: the oldest is gone.
export function dropGem(L, x, z, G, A, rng, solids = []) {
  if (rng.next() >= G.chance) return null;
  const a = rng.range(0, Math.PI * 2), d = rng.range(G.throw[0], G.throw[1]), hx = A.size[0] / 2 - G.edge, hz = A.size[1] / 2 - G.edge;
  const to = { x: Math.max(-hx, Math.min(hx, x + Math.sin(a) * d)), z: Math.max(-hz, Math.min(hz, z + Math.cos(a) * d)) };
  keepOff(to, G.radius, solids);
  const g = { id: L.id++, kind: Math.floor(rng.next() * G.kinds), x0: x, z0: z, x1: to.x, z1: to.z, x, z, h: G.from, t: 0, down: false, pull: 0 };
  L.list.push(g);
  if (L.list.length > G.most) L.list.shift();
  return g;
}

// A step of dt seconds; p: the player. Returns what happened: [{ what: 'land' | 'take', g }]
export function stepLoot(L, p, dt, G) {
  const events = [];
  let gone = false;
  for (const g of L.list) {
    g.t += dt;
    if (g.t < G.fly) { [g.x, g.z, g.h] = gemAt(g, g.t, G); continue; }
    if (!g.down) { g.down = true; g.x = g.x1; g.z = g.z1; g.h = 0; events.push({ what: 'land', g }); }
    let dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz);
    // near enough: it comes to him, faster and faster, and does not let go again
    if (g.pull > 0 || d < G.reach) {
      g.pull = Math.min(G.pull.most, (g.pull || G.pull.start) + G.pull.gain * dt);
      const s = Math.min(d, g.pull * dt);
      if (d > 1e-6) { g.x += (dx / d) * s; g.z += (dz / d) * s; d -= s; }
    }
    if (d <= G.take) { g.taken = true; gone = true; L.got++; events.push({ what: 'take', g }); }
  }
  if (gone) L.list = L.list.filter((g) => !g.taken);
  return events;
}
