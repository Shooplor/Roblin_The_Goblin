// The player (src/game/player.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, movePlayer, arenaLimits, yawTo, yawAlong, onFloor } from '../src/game/player.js';
import { screenAxes } from '../src/game/camera.js';
import { CONFIG } from '../src/config.js';

const P = CONFIG.player, A = { size: [20, 20] };
const axes = screenAxes({ yaw: 0 }); // (up the screen = -z, right = +x)
const run = (p, ix, iy, aim, s, dt = 1 / 60) => { let steps = 0; for (let t = 0; t < s; t += dt) if (movePlayer(p, ix, iy, aim, dt, P, A, axes)) steps++; return steps; };

test('movePlayer_up_goesUpTheScreen', () => {
  const p = createPlayer(P, [0, 0]);
  run(p, 0, 1, null, 1);
  assert.ok(p.z < -2 && Math.abs(p.x) < 1e-9);
});

test('movePlayer_fullPush_reachesTheRunSpeed', () => {
  const p = createPlayer(P, [0, 0]);
  run(p, 1, 0, null, 1.5);
  assert.ok(Math.abs(p.speed - P.speed) < 0.01);
});

test('movePlayer_diagonalKeys_noFasterThanStraight', () => {
  const a = createPlayer(P, [0, 0]), b = createPlayer(P, [0, 0]);
  run(a, 1, 0, null, 1); run(b, 1, 1, null, 1);
  assert.ok(Math.abs(Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)) < 1e-6);
});

test('movePlayer_intoTheRim_staysOnTheFloor', () => {
  const p = createPlayer(P, [0, 0]);
  run(p, 1, 1, null, 10);
  const [lx, lz] = arenaLimits(A, P.radius);
  assert.ok(Math.abs(p.x - lx) < 1e-9 && Math.abs(p.z + lz) < 1e-9);
});

test('movePlayer_noAim_turnsToWhereItGoes', () => {
  const p = createPlayer(P, [0, 0]);
  run(p, 1, 0, null, 1);
  assert.ok(Math.abs(p.yaw - yawAlong(1, 0)) < 0.01);
});

test('movePlayer_aim_facesTheAimWhileGoingAnotherWay', () => {
  const p = createPlayer(P, [0, 0]), aim = yawAlong(0, 1); // (aims down the screen, +z)
  run(p, 1, 0, aim, 1);
  assert.ok(p.x > 2, 'it went right');
  assert.ok(Math.abs(p.yaw - aim) < 0.01, 'facing where it aims, not where it goes');
});

test('movePlayer_aimStandingStill_turnsOnTheSpot', () => {
  const p = createPlayer(P, [0, 0]);
  run(p, 0, 0, yawAlong(1, 0), 1);
  assert.equal(p.x, 0); assert.equal(p.z, 0);
  assert.ok(Math.abs(p.yaw - Math.PI / 2) < 0.01);
});

test('movePlayer_letGo_slowsToAStop', () => {
  const p = createPlayer(P, [0, 0]);
  run(p, 0, 1, null, 1); run(p, 0, 0, null, 1);
  assert.equal(p.speed, 0); assert.equal(p.moving, false);
});

test('movePlayer_running_feetLand', () => {
  const p = createPlayer(P, [-8, 0]);
  assert.ok(run(p, 1, 0, null, 2) >= 3);
});

test('yawTo_pointOnThePlayer_null', () => {
  const p = createPlayer(P, [1, 1]);
  assert.equal(yawTo(p, 1, 1), null);
  assert.ok(Math.abs(yawTo(p, 1, 5) - 0) < 1e-9, 'a point on +z: yaw 0');
});

test('onFloor_camera45_upTheScreenIsDiagonalOnTheFloor', () => {
  const [x, z] = onFloor(0, 1, screenAxes({ yaw: 45 }));
  assert.ok(x < 0 && z < 0 && Math.abs(Math.abs(x) - Math.abs(z)) < 1e-9);
});
