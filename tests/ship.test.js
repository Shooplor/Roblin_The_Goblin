// Roblin's ship (src/game/ship.js): what the room is doing and the ways between, where he can walk, how high
// the floor is, which spot he is near. And the enemies' way in (src/game/enemies.js): out of the ground,
// leaving holes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHIP_STATES, SHIP_WAYS, createShip, shipDo, stepShip, mayTravel, spotOpen, spotNear, lidsAt, keepOffWalls, shipHeight } from '../src/game/ship.js';
import { createEnemies, stepEnemies, spawnEnemy, burstSpot, hurtEnemy, hittable } from '../src/game/enemies.js';
import { createCombat, stepCombat } from '../src/game/combat.js';
import { createPlayer } from '../src/game/player.js';
import { createGround } from '../src/game/ground.js';
import { createRng } from '../src/core/rng.js';
import { TRANSITIONS } from '../src/game/flow.js';
import { CONFIG } from '../src/config.js';

const H = CONFIG.hub, T = H.travel, Z = H.sleep, V = CONFIG.teleport, N = CONFIG.enemies, B = N.burst, A = CONFIG.arena;
const run = (S, s, dt = 1 / 60) => { const all = []; for (let t = 0; t < s - 1e-9; t += dt) all.push(...stepShip(S, dt, T, Z, V)); return all.map((e) => e.what); };

test('ship_states_everyWayLeadsToAStateThatIsListed', () => {
  assert.deepEqual(Object.keys(SHIP_WAYS).sort(), [...SHIP_STATES].sort());
  for (const to of Object.values(SHIP_WAYS).flat()) assert.ok(SHIP_STATES.includes(to), to);
  assert.ok(TRANSITIONS.hub.includes('paused') && TRANSITIONS.paused.includes('hub'), 'the ship can be paused and gone back to');
});

test('ship_bench_EOpensTheUpgrades_EOrBackPutsThemAway', () => {
  const S = createShip();
  assert.ok(shipDo(S, 'use', 'bench')); assert.equal(S.state, 'upgrades');
  assert.ok(shipDo(S, 'use', 'bench')); assert.equal(S.state, 'walk');
  shipDo(S, 'use', 'bench');
  assert.ok(shipDo(S, 'back')); assert.equal(S.state, 'walk');
  assert.equal(shipDo(S, 'back'), false, 'nothing to go back out of while he walks');
});

test('ship_use_awayFromEverySpot_doesNothing', () => {
  const S = createShip();
  assert.equal(shipDo(S, 'use', null), false);
  assert.equal(S.state, 'walk');
});

test('ship_hammock_theEyelidsCloseItIsDarkTheyOpen_thenHeWalksAgain', () => {
  const S = createShip();
  shipDo(S, 'use', 'hammock');
  assert.equal(S.state, 'sleep');
  assert.equal(shipDo(S, 'use', 'bench'), false, 'asleep: nothing works');
  const seen = run(S, Z.close + Z.dark + Z.open + 0.1);
  assert.deepEqual(seen, ['asleep', 'awake']);
  assert.equal(S.state, 'walk');
});

test('lidsAt_openAtFirst_shutThroughTheDark_openAtTheEnd_neverJumping', () => {
  assert.equal(lidsAt(0, Z), 0);
  assert.equal(lidsAt(Z.close + Z.dark / 2, Z), 1);
  assert.ok(lidsAt(Z.close + Z.dark + Z.open, Z) < 1e-9);
  let last = 0;
  for (let t = 0; t <= Z.close + Z.dark + Z.open; t += 1 / 120) { const k = lidsAt(t, Z); assert.ok(k >= 0 && k <= 1); assert.ok(Math.abs(k - last) < 0.05, `a jump at ${t.toFixed(2)} s`); last = k; }
});

test('ship_chair_cameraIn_planet_mode_cameraBack_lightTravel_arrival', () => {
  const S = createShip();
  shipDo(S, 'use', 'chair');
  assert.equal(S.state, 'toWindow');
  assert.equal(shipDo(S, 'planet'), false, 'no planet can be picked before the camera is there');
  assert.deepEqual(run(S, T.in + 0.05), ['atWindow']);
  assert.equal(S.state, 'planets'); assert.equal(S.zoom, 1);
  assert.ok(shipDo(S, 'planet')); assert.equal(S.state, 'modes');
  assert.ok(shipDo(S, 'back')); assert.equal(S.state, 'planets'); // (the modes' Back)
  shipDo(S, 'planet');
  assert.ok(shipDo(S, 'mode', 'endless'));
  assert.equal(S.state, 'fromWindow'); assert.equal(S.mode, 'endless'); assert.equal(S.warp, 0); assert.equal(S.arrived, false);
  const seen = run(S, T.warp + 0.1);
  assert.deepEqual(seen, ['back', 'arrived']);
  assert.equal(S.state, 'walk'); assert.equal(S.zoom, 0); assert.ok(S.arrived);
});

test('ship_planets_oneAtATime_turnedWithAandD_onlyAnOpenOneCanBePicked', () => {
  const S = createShip();
  shipDo(S, 'use', 'chair');
  assert.equal(shipDo(S, 'turn', [1, 4]), false, 'not before the camera is there');
  run(S, T.in + 0.05);
  assert.equal(S.planet, 0);
  assert.equal(shipDo(S, 'turn', [-1, 4]), false, 'no further than the first');
  assert.ok(shipDo(S, 'turn', [1, 4])); assert.equal(S.planet, 1);
  assert.equal(shipDo(S, 'planet', false), false, 'one that cannot be travelled to is not picked');
  assert.equal(S.state, 'planets');
  shipDo(S, 'turn', [1, 4]); shipDo(S, 'turn', [1, 4]);
  assert.equal(S.planet, 3);
  assert.equal(shipDo(S, 'turn', [1, 4]), false, 'no further than the last');
  shipDo(S, 'back'); run(S, T.out + 0.05);
  shipDo(S, 'use', 'chair');
  assert.equal(S.planet, 0, 'the chair again: the first planet again');
});

test('ship_modes_turnedWithAandD_theStoryFirst_noFurtherThanTheEnds', () => {
  const S = createShip();
  shipDo(S, 'use', 'chair'); run(S, T.in + 0.05);
  shipDo(S, 'planet');
  assert.equal(S.state, 'modes'); assert.equal(S.modeAt, 0);
  assert.equal(shipDo(S, 'turn', [-1, 2]), false, 'no further than the first');
  assert.ok(shipDo(S, 'turn', [1, 2])); assert.equal(S.modeAt, 1); assert.equal(S.planet, 0, 'the planet stays');
  assert.equal(shipDo(S, 'turn', [1, 2]), false, 'no further than the last');
  shipDo(S, 'back'); shipDo(S, 'planet');
  assert.equal(S.modeAt, 0, 'back to the planets and in again: the Story again');
});

test('ship_planets_backWithNothingPicked_theCameraGoesBack_andSheHasNotTravelled', () => {
  const S = createShip();
  shipDo(S, 'use', 'chair'); run(S, T.in + 0.05);
  assert.ok(shipDo(S, 'back'));
  run(S, T.out + 0.05);
  assert.equal(S.state, 'walk'); assert.equal(S.warp, -1); assert.equal(S.arrived, false);
});

test('ship_door_worksOnlyOnceSheHasArrived_thenTheScreenGoesDark_once', () => {
  const S = createShip();
  assert.equal(spotOpen(S, 'door'), false);
  assert.equal(shipDo(S, 'use', 'door'), false);
  shipDo(S, 'use', 'chair'); run(S, T.in + 0.05); shipDo(S, 'planet'); shipDo(S, 'mode', 'story');
  assert.equal(spotOpen(S, 'chair'), false, 'in light-travel the chair does not work');
  assert.equal(shipDo(S, 'use', 'door'), false, 'nor the door: she is not there yet');
  run(S, T.warp + 0.1);
  assert.ok(spotOpen(S, 'door') && spotOpen(S, 'chair'));
  assert.ok(shipDo(S, 'use', 'door')); assert.equal(S.state, 'tvOff');
  assert.deepEqual(run(S, V.off + V.dark - 0.05), []);
  assert.deepEqual(run(S, 0.5), ['dark'], 'the battle is asked for once, when it is dark');
  assert.equal(shipDo(S, 'use', 'bench'), false);
});

test('keepOffWalls_walkingIntoAWall_isStoppedAtIt_andSlidesAlong', () => {
  const walls = [[-5, 0, 5, 0, 0.3]], o = { x: 1, z: 0.4 };
  assert.ok(keepOffWalls(o, 0.3, walls));
  assert.ok(Math.abs(o.z - 0.6) < 1e-9 && o.x === 1);
  const free = { x: 1, z: 2 };
  assert.equal(keepOffWalls(free, 0.3, walls), false);
  const post = { x: 0.1, z: 0 };
  keepOffWalls(post, 0.3, [[0, 0, 0, 0, 0.4]]);
  assert.ok(Math.abs(Math.hypot(post.x, post.z) - 0.7) < 1e-9, 'a post: pushed straight out of it');
});

test('theRoom_fromHisPlace_noWalkLeavesTheHull_whateverTheWay', () => {
  const W = H.walk, rng = createRng(5);
  for (let n = 0; n < 40; n++) {
    const o = { x: H.stand[0], z: H.stand[1] }, a = rng.range(0, Math.PI * 2);
    for (let i = 0; i < 600; i++) { o.x += Math.cos(a) * W.speed / 60; o.z += Math.sin(a) * W.speed / 60; keepOffWalls(o, W.radius, W.walls); }
    assert.ok(Math.abs(o.x) < 7.6 && o.z < 4.8 && o.z > -7, `out of the ship at ${o.x.toFixed(2)}, ${o.z.toFixed(2)}`);
  }
});

test('theRoom_everySpotCanBeReached_andHisPlaceIsFree', () => {
  const W = H.walk, at = { x: H.stand[0], z: H.stand[1] };
  assert.equal(keepOffWalls({ ...at }, W.radius, W.walls), false, 'he does not start inside a wall');
  // (a flood over the floor from where he stands, in steps of 0.1 m: every spot has a free point within its reach)
  const key = (x, z) => Math.round(x * 10) + ',' + Math.round(z * 10), seen = new Set([key(at.x, at.z)]), queue = [[at.x, at.z]], free = [];
  while (queue.length) {
    const [x, z] = queue.pop(); free.push([x, z]);
    for (const [dx, dz] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) {
      const nx = x + dx, nz = z + dz, k = key(nx, nz);
      if (seen.has(k) || Math.abs(nx) > 9 || Math.abs(nz) > 9) continue;
      seen.add(k);
      if (!keepOffWalls({ x: nx, z: nz }, W.radius, W.walls, 1)) queue.push([nx, nz]);
    }
  }
  for (const [id, s] of Object.entries(H.spots)) assert.ok(free.some(([x, z]) => Math.hypot(x - s.at[0], z - s.at[1]) <= s.near - 0.15), `${id} cannot be reached`);
});

test('shipHeight_bareFloorIsZero_theDeckIsUpTheSteps', () => {
  const S = H.walk.steps;
  assert.equal(shipHeight(-6.5, 2.5, S), 0);
  const low = shipHeight(0, -2.6, S), mid = shipHeight(0, -3.15, S), deck = shipHeight(0, -4.2, S);
  assert.ok(low > 0.1 && mid > low && deck > mid, `${low} ${mid} ${deck}`);
});

test('spotNear_theNearestWithinItsReach_closedOnesNotCounted', () => {
  const S = createShip(), open = (id) => spotOpen(S, id);
  assert.equal(spotNear({ x: H.stand[0], z: H.stand[1] }, H.spots, open), null);
  assert.equal(spotNear({ x: H.spots.bench.at[0], z: H.spots.bench.at[1] + 1 }, H.spots, open), 'bench');
  const door = { x: H.spots.door.at[0], z: H.spots.door.at[1] - 0.5 };
  assert.equal(spotNear(door, H.spots, open), null, 'the door before she has travelled');
  S.arrived = true;
  assert.equal(spotNear(door, H.spots, open), 'door');
});

// ---------------------------------------------------------------- out of the ground
test('burst_enemiesComeOutOfTheGround_neverNearHim_neverUnderARock_onTheMap', () => {
  const G = createGround(A), rng = createRng(3), E = createEnemies(N);
  for (let n = 0; n < 300; n++) {
    const p = { x: rng.range(-12, 12), z: rng.range(-12, 12) }, [x, z] = burstSpot(E, p, N, A, rng, G.solids);
    assert.ok(Math.hypot(x - p.x, z - p.z) >= B.clear, 'too near him');
    assert.ok(Math.abs(x) <= A.size[0] / 2 - B.edge + 1e-9 && Math.abs(z) <= A.size[1] / 2 - B.edge + 1e-9, 'off the map');
    assert.ok(G.solids.every((s) => Math.hypot(x - s.x, z - s.z) >= s.r + N.radius), 'under a rock');
  }
});

test('burst_eachLeavesAHole_thatStays_andClimbsOutBeforeItWalks', () => {
  const E = createEnemies(N), rng = createRng(N.seed), p = createPlayer(CONFIG.player);
  const e = spawnEnemy(E, N, A, rng, p);
  assert.equal(E.holes.length, 1); assert.equal(E.holes[0].x, e.x); assert.equal(E.holes[0].out, -1);
  assert.ok(e.under && e.rise === B.time && !hittable(e));
  E.next = 99;
  const at = [e.x, e.z];
  for (let t = 0; t < B.time - 0.02; t += 1 / 60) stepEnemies(E, p, 1 / 60, N, A, rng);
  assert.deepEqual([e.x, e.z], at, 'it does not walk while it climbs');
  assert.ok(!e.under && hittable(e), 'out of the ground far enough to be hit');
  for (let t = 0; t < 2; t += 1 / 60) stepEnemies(E, p, 1 / 60, N, A, rng);
  assert.ok(Math.hypot(e.x - p.x, e.z - p.z) < Math.hypot(at[0] - p.x, at[1] - p.z) - 1, 'then it goes at him');
  for (let t = 0; t < 30; t += 1 / 10) { E.next = 99; stepEnemies(E, p, 1 / 10, N, A, rng); }
  assert.equal(E.holes.length, 1); assert.equal(E.holes[0].out, -1, 'the hole stays');
});

test('burst_stillUnderTheGround_noShotAndNoCutCanHurtIt', () => {
  const E = createEnemies(N), rng = createRng(1), p = createPlayer(CONFIG.player);
  const e = spawnEnemy(E, N, A, rng, p);
  assert.equal(hurtEnemy(e, 99, 1, 0, 0, N), null);
  e.x = p.x; e.z = p.z + 1.2; p.yaw = p.legYaw = 0; // (right before him, in the cut's arc and the gun's line)
  const c = createCombat();
  for (let t = 0; t < 0.25; t += 1 / 60) stepCombat(c, p, E.list, true, t === 0, 1 / 60, CONFIG.weapon, CONFIG.melee, N, []);
  assert.equal(e.hp, N.hp);
});

test('burst_moreHolesThanMayStay_theOldestFillsUpAndIsGone', () => {
  const E = createEnemies(N), rng = createRng(2), p = { x: 0, z: 0 };
  for (let i = 0; i < B.holes + 3; i++) spawnEnemy(E, N, A, rng, p);
  assert.equal(E.holes.filter((h) => h.out < 0).length, B.holes);
  E.next = 99;
  for (let t = 0; t < B.close + 0.2; t += 1 / 30) stepEnemies(E, p, 1 / 30, { ...N, speed: 0 }, A, rng);
  assert.equal(E.holes.length, B.holes);
});

test('settings_EAtTheEngine_theyAreUpAndBackPutsThemAway', () => {
  const S = createShip();
  assert.ok(shipDo(S, 'use', 'engine'));
  assert.equal(S.state, 'settings');
  assert.equal(shipDo(S, 'use', 'engine'), false, 'E does nothing more while they are up');
  assert.ok(shipDo(S, 'back'));
  assert.equal(S.state, 'walk');
});

test('ship_afterTheFirstTravel_sheStaysOverHerPlanet_theChairSaysNo_untilItIsWon', () => {
  // the first travel: to planet 0; she is over it from then on
  const S = createShip();
  assert.ok(mayTravel(S), 'never travelled: she may');
  shipDo(S, 'use', 'chair'); run(S, T.in + 0.05); shipDo(S, 'planet'); shipDo(S, 'mode', 'story');
  run(S, T.warp + 0.1);
  assert.ok(S.arrived); assert.equal(S.over, 0);
  assert.equal(mayTravel(S), false);
  assert.equal(shipDo(S, 'use', 'chair'), false, 'E at the chair: no (he says so)');
  assert.equal(S.state, 'walk');
  assert.ok(shipDo(S, 'use', 'door'), 'the door still works');
  // he comes back to the ship (a death): she has not moved, the door works at once, the chair still says no
  const B2 = createShip(0, 'story', false);
  assert.ok(B2.arrived && B2.over === 0 && B2.mode === 'story' && spotOpen(B2, 'door'));
  assert.equal(shipDo(B2, 'use', 'chair'), false);
  // planet 0 won: she may travel on - to planet 1
  const W = createShip(0, 'story', true);
  assert.ok(shipDo(W, 'use', 'chair')); run(W, T.in + 0.05);
  assert.ok(shipDo(W, 'turn', [1, 4])); shipDo(W, 'planet'); shipDo(W, 'mode', 'story');
  assert.equal(W.free, false, 'off to a new planet: not won there');
  run(W, T.warp + 0.1);
  assert.equal(W.over, 1); assert.equal(shipDo(W, 'use', 'chair'), false);
});
