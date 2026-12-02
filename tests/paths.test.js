// The paths (src/game/paths.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGrid, findPath } from '../src/game/paths.js';

// The designer's freeze (V0.0.0.23): a tank ordered about a crowded field late in a game froze it for
// minutes - each search went over the same cells millions of times (Float32 costs rounding up). Each
// search now goes over each cell at most once.
test('findPath_crowdedField_neverGoesOverACellTwice', async () => {
  const { pathStats } = await import('../src/game/paths.js');
  const F = { x0: -23, x1: 23, z0: -27, z1: 23 }, obs = [[0, -2, 6.6]];
  for (let x = -18; x <= 18; x += 4.3) for (let z = -22; z <= 18; z += 4.1) if (Math.hypot(x, z + 2) > 9) obs.push([x, z, 1.6 + ((x * 7 + z * 3) % 5 + 5) % 5 * 0.15]);
  const G = makeGrid(F, obs, 0.5), n = G.nx * G.nz;
  let seed = 3;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let k = 0; k < 60; k++) {
    const a = [F.x0 + 2 + rnd() * 42, F.z0 + 2 + rnd() * 46], b = [F.x0 + 2 + rnd() * 42, F.z0 + 2 + rnd() * 46], r = k % 2 ? 3.1 : 1.2;
    pathStats.cells = 0;
    const t0 = performance.now();
    findPath(G, a, b, r);
    assert.ok(pathStats.cells <= n, `cells ${pathStats.cells} of ${n}`);
    assert.ok(performance.now() - t0 < 250, 'quick');
  }
});
