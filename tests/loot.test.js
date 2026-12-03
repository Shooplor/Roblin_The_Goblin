// The loot's rules (src/game/loot.js): a dying enemy's gem is thrown, lands, lies, comes to Roblin and is his.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { createLoot, dropGem, stepLoot, gemAt } from '../src/game/loot.js';
import { createRng } from '../src/core/rng.js';

const G = CONFIG.loot, A = CONFIG.arena, far = { x: 99, z: 99 };
const run = (L, p, s, dt = 1 / 60) => { const ev = []; for (let t = 0; t < s - 1e-9; t += dt) ev.push(...stepLoot(L, p, dt, G)); return ev; };

test('a gem flies in an arc from the body, lands in range and lies there', () => {
  const L = createLoot(), g = dropGem(L, 2, 3, G, A, createRng(1));
  assert.equal(g.x, 2); assert.equal(g.h, G.from);
  const d = Math.hypot(g.x1 - 2, g.z1 - 3);
  assert.ok(d >= G.throw[0] - 1e-9 && d <= G.throw[1] + 1e-9);
  assert.ok(gemAt(g, G.fly / 2, G)[2] > G.high, 'high in the middle of its flight');
  const ev = run(L, far, G.fly + 0.1);
  assert.deepEqual(ev.map((e) => e.what), ['land']);
  assert.equal(g.h, 0); assert.equal(g.x, g.x1); assert.equal(g.pull, 0);
  assert.equal(run(L, far, 5).length, 0, 'it stays where it lies');
  assert.equal(L.list.length, 1);
});

test('the same dice throw the same gems; every shape comes up', () => {
  const throwAll = (seed) => { const L = createLoot(), r = createRng(seed); for (let i = 0; i < 60; i++) dropGem(L, 0, 0, G, A, r); return L.list.map((g) => [g.kind, g.x1, g.z1]); };
  assert.deepEqual(throwAll(5), throwAll(5));
  assert.equal(new Set(throwAll(5).map((g) => g[0])).size, G.kinds);
});

test('it lands inside the map and off the rocks', () => {
  const L = createLoot(), r = createRng(3), hx = A.size[0] / 2, rock = { x: hx - 3, z: 0, r: 1.5 };
  for (let i = 0; i < 80; i++) dropGem(L, hx - 1.2 - (i % 3), (i % 5) - 2, G, A, r, [rock]);
  for (const g of L.list) { assert.ok(Math.abs(g.x1) <= hx && Math.abs(g.z1) <= A.size[1] / 2); assert.ok(Math.hypot(g.x1 - rock.x, g.z1 - rock.z) >= rock.r + G.radius - 1e-6); }
});

test('it is not his while it flies; near him it comes and is taken, once', () => {
  const L = createLoot(), g = dropGem(L, 0, 0, G, A, createRng(2)), p = { x: g.x1, z: g.z1 };
  assert.equal(run(L, p, G.fly * 0.9).length, 0, 'in the air above him: not taken');
  const ev = run(L, p, 0.3);
  assert.deepEqual(ev.map((e) => e.what), ['land', 'take']);
  assert.equal(L.got, 1); assert.equal(L.list.length, 0);
});

test('a gem just out of reach lies; one step nearer and it flies to him', () => {
  const L = createLoot(), g = dropGem(L, 0, 0, G, A, createRng(4));
  run(L, far, G.fly + 0.05);
  const p = { x: g.x1 + G.reach + 0.05, z: g.z1 };
  assert.equal(run(L, p, 1).length, 0); assert.equal(g.pull, 0);
  p.x -= 0.1;
  const ev = run(L, p, 1.5);
  assert.deepEqual(ev.map((e) => e.what), ['take']);
});

test('no more than G.most lie: the oldest goes', () => {
  const L = createLoot(), r = createRng(6);
  for (let i = 0; i < G.most + 7; i++) dropGem(L, 0, 0, G, A, r);
  assert.equal(L.list.length, G.most); assert.equal(L.list[0].id, 7);
});

// (the enemies' side of it: src/game/enemies.js)
import { createEnemies, stepEnemies, hurtEnemy, bellyOf } from '../src/game/enemies.js';
test('a dead enemy\'s belly bursts once, N.pop.at s after it died, where its belly lies', () => {
  const N = { ...CONFIG.enemies, first: 999 }, E = createEnemies(N), rng = createRng(1), p = { x: 0, z: 0 };
  const e = { id: 0, x: 5, z: 2, yaw: 1.1, hp: 1, flash: 0, vx: 0, vz: 0, dead: -1, phase: 0, rise: 0, under: false };
  E.list.push(e);
  assert.equal(hurtEnemy(e, 5, 1, 0, 0, N), 'kill');
  const at = bellyOf(e, N), pops = [];
  for (let t = 0; t < N.fall + 0.5; t += 1 / 60) for (const ev of stepEnemies(E, p, 1 / 60, N, A, rng)) if (ev.what === 'pop') pops.push({ ...ev, t });
  assert.equal(pops.length, 1);
  assert.ok(Math.abs(pops[0].t - N.pop.at) < 2 / 60);
  assert.equal(pops[0].x, at.x); assert.equal(pops[0].z, at.z);
  assert.ok(Math.abs(Math.hypot(at.x - 5, at.z - 2) - Math.hypot(...N.pop.off)) < 1e-9);
});
