// The grid for "who is near?" (src/game/grid.js, V0.0.0.77): a search over what it gives chooses exactly as a search over
// the whole list - the nearest, and the first of the list on a tie - whatever is where, wide things too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { nearGrid, near } from '../src/game/grid.js';

test('grid_nearestInRange_sameAsTheWholeList', () => {
  const rng = createRng(5);
  for (let trial = 0; trial < 200; trial++) {
    const items = Array.from({ length: 80 }, () => ({ x: rng.range(-30, 30), z: rng.range(-30, 30), r: rng.next() < 0.05 ? rng.range(3, 7) : rng.range(0.3, 2) }));
    items.push({ ...items[3] }); // (a tie: the same place as one before it)
    const G = nearGrid(items, 4), x = rng.range(-30, 30), z = rng.range(-30, 30), range = rng.range(2, 25);
    const pick = (list) => { let best = range, at = -1; for (const i of list) { const o = items[i], d = Math.hypot(o.x - x, o.z - z) - o.r; if (d < best) { best = d; at = i; } } return at; };
    assert.equal(pick(near(G, x, z, range)), pick(items.map((_, i) => i)));
  }
});

test('grid_keep_leavesOthersOut_inOrder', () => {
  const items = [{ x: 0, z: 0 }, { x: 1, z: 0, off: true }, { x: 0.5, z: 0.5 }, { x: 100, z: 100 }];
  const G = nearGrid(items, 4, (o) => !o.off);
  assert.deepEqual([...near(G, 0, 0, 2)], [0, 2]);
});

test('grid_nearestRingByRing_sameAsTheWholeList', async () => {
  const { nearest } = await import('../src/game/grid.js');
  const rng = createRng(9);
  for (let trial = 0; trial < 400; trial++) {
    const items = Array.from({ length: 1 + Math.floor(rng.next() * 120) }, () => ({ x: rng.range(-30, 30), z: rng.range(-30, 30), r: rng.next() < 0.05 ? rng.range(3, 7) : rng.range(0.3, 2) }));
    if (trial % 3 === 0) items.push({ ...items[0] }); // (a tie)
    const G = nearGrid(items, 5), x = rng.range(-35, 35), z = rng.range(-35, 35), range = rng.range(1, 40);
    const dist = (i) => Math.hypot(items[i].x - x, items[i].z - z) - items[i].r;
    let best = range, at = -1;
    items.forEach((_, i) => { const d = dist(i); if (d < best) { best = d; at = i; } });
    assert.equal(nearest(G, x, z, range, dist), at, `trial ${trial}`);
  }
});
