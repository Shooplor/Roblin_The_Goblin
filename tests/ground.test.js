// The land's rules (src/game/ground.js): heights, what stands on it, going round it, shots stopped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { createGround, keepOff, steerRound, craterHeight, noise, fbm } from '../src/game/ground.js';
import { createEnemies, stepEnemies } from '../src/game/enemies.js';
import { createCombat, stepCombat } from '../src/game/combat.js';
import { createPlayer } from '../src/game/player.js';
import { createRng } from '../src/core/rng.js';

const A = CONFIG.arena, L = A.land, N = CONFIG.enemies, W = CONFIG.weapon, M = CONFIG.melee, P = CONFIG.player;

test('the same land every time, from its seed', () => {
  const a = createGround(A), b = createGround(A);
  assert.deepEqual(a.solids, b.solids);
  assert.deepEqual(a.craters, b.craters);
  assert.equal(a.heightAt(3.3, -7.1), b.heightAt(3.3, -7.1));
  const other = createGround({ ...A, land: { ...L, seed: L.seed + 1 } });
  assert.notDeepEqual(a.solids, other.solids);
});

test('noise is smooth and stays in its range', () => {
  for (let i = 0; i < 200; i++) { const v = noise(i * 0.37, i * 0.91, 5); assert.ok(v >= 0 && v <= 1); const f = fbm(i * 0.37, i * 0.91, 5); assert.ok(f >= -1 && f <= 1); }
  assert.ok(Math.abs(noise(2.5, 2.5, 1) - noise(2.501, 2.5, 1)) < 0.01);
});

test('the ground is uneven, but gently: nothing steeper than a boot can stand on', () => {
  const G = createGround(A);
  let lo = Infinity, hi = -Infinity, steep = 0;
  for (let x = -16; x <= 16; x += 0.25) for (let z = -16; z <= 16; z += 0.25) {
    const h = G.heightAt(x, z);
    lo = Math.min(lo, h); hi = Math.max(hi, h);
    steep = Math.max(steep, Math.abs(G.heightAt(x + 0.25, z) - h) / 0.25, Math.abs(G.heightAt(x, z + 0.25) - h) / 0.25);
  }
  assert.ok(hi - lo > 0.3, `it has rises and dips (${lo.toFixed(2)} .. ${hi.toFixed(2)})`);
  assert.ok(hi < 0.6 && lo > -0.7, 'none of them high or deep');
  assert.ok(steep < 0.45, `no slope steeper than 0.45 (${steep.toFixed(2)})`);
});

test('a crater is a bowl with a ring round it, and nothing beyond', () => {
  const c = { r: 2, depth: 0.3, rim: 0.1 };
  assert.equal(craterHeight(c, 0), -0.3 + 0.1 * Math.exp(-((1 / 0.3) ** 2)));
  assert.ok(craterHeight(c, 2) > 0.09);
  assert.equal(craterHeight(c, 5), 0);
});

test('what stands: inside the map, clear of where he starts, room to pass between', () => {
  const G = createGround(A), hx = A.size[0] / 2, hz = A.size[1] / 2;
  assert.ok(G.solids.filter((s) => s.kind === 'rock').length >= L.rocks.n - 2);
  assert.ok(G.solids.some((s) => s.kind === 'ribs'));
  for (const s of G.solids) {
    assert.ok(Math.abs(s.x) + s.r < hx - 1 && Math.abs(s.z) + s.r < hz - 1, 'inside the map');
    assert.ok(Math.hypot(s.x - L.start[0], s.z - L.start[1]) - s.r >= L.clear - 1e-9, 'clear of the start');
    for (const o of G.solids) if (o.id !== s.id) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) - o.r - s.r > 2 * P.radius + 0.5, 'he fits between two of them');
  }
  for (const s of G.solids) assert.equal(s.shots, s.kind === 'rock');
});

test('keepOff pushes a thing out of a rock, and leaves it alone outside', () => {
  const solids = [{ x: 0, z: 0, r: 1 }];
  const o = { x: 0.5, z: 0 };
  assert.equal(keepOff(o, 0.4, solids), true);
  assert.ok(Math.abs(o.x - 1.4) < 1e-9 && o.z === 0);
  assert.equal(keepOff(o, 0.4, solids), false);
  const mid = { x: 0, z: 0 };
  keepOff(mid, 0.4, solids);
  assert.ok(Math.abs(Math.hypot(mid.x, mid.z) - 1.4) < 1e-9, 'even from its very middle');
});

test('steerRound turns a way that goes into a rock along its side', () => {
  const solids = [{ x: 0, z: 0, r: 1 }];
  // (from its left, wanting to go right through it, a little above its middle: it goes up and round)
  const [ux, uz] = steerRound(-1.5, 0.2, 1, 0, 0.5, 0.3, solids);
  assert.ok(Math.abs(Math.hypot(ux, uz) - 1) < 1e-9);
  assert.ok(Math.abs(ux * -1.5 + uz * 0.2) < 1e-9 && uz > 0, 'along the side, the nearer way round');
  assert.deepEqual(steerRound(-5, 0, 1, 0, 0.5, 0.3, solids), [1, 0]); // (far off: straight on)
  assert.deepEqual(steerRound(1.5, 0, 1, 0, 0.5, 0.3, solids), [1, 0]); // (going away from it)
  const dead = steerRound(-1.5, 0, 1, 0, 0.5, 0.3, solids);
  assert.ok(Math.abs(dead[0]) < 1e-9 && Math.abs(Math.abs(dead[1]) - 1) < 1e-9, 'dead on: one side');
});

test('an enemy with a rock dead between it and the player gets round it', () => {
  const solids = [{ x: 0, z: 0, r: 0.9, shots: true }], E = createEnemies(N), p = createPlayer(P, [0, -4]), rng = createRng(1);
  E.next = 1e9;
  const e = { id: 0, x: 0, z: 4, yaw: 0, hp: N.hp, flash: 0, vx: 0, vz: 0, dead: -1, phase: 0 };
  E.list.push(e);
  let least = Infinity;
  for (let i = 0; i < 60 * 6; i++) { stepEnemies(E, p, 1 / 60, N, A, rng, solids); least = Math.min(least, Math.hypot(e.x, e.z)); }
  assert.ok(least >= 0.9 + N.radius - 1e-6, `never inside the rock (${least.toFixed(3)})`);
  assert.ok(Math.hypot(e.x - p.x, e.z - p.z) <= N.radius + N.stop + 1e-3, 'and it reached him');
});

test('a rock stops a shot; a rib cage does not', () => {
  for (const [shots, want] of [[true, 0], [false, 1]]) {
    const c = createCombat(), p = createPlayer(P, [0, 0]);
    const foe = { id: 1, x: 0, z: 6, yaw: 0, hp: N.hp, flash: 0, vx: 0, vz: 0, dead: -1, phase: 0 };
    const solids = [{ x: 0, z: 3, r: 0.8, shots }];
    let hits = 0, spent = 0;
    for (let i = 0; i < 30; i++) for (const e of stepCombat(c, p, [foe], i === 0, false, 1 / 60, W, M, N, solids)) { if (e.what === 'hit' || e.what === 'kill') hits++; if (e.what === 'spent' && e.rock) { spent++; assert.ok(Math.abs(e.z - (3 - Math.sqrt(0.64 - W.side * W.side))) < 1e-6, 'it stops on the rock\'s near face'); } }
    assert.equal(hits, want);
    assert.equal(spent, shots ? 1 : 0);
  }
});
