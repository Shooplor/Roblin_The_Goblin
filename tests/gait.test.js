// Walking and running (src/game/gait.js): the stick's push to a speed, the speed to the body's gait.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { stickPush, wantedSpeed, gaitWeights, gaitRate, stepGait } from '../src/game/gait.js';

const P = CONFIG.player, near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

test('stickPush_nothingInTheDeadZone_thenFromNothingToFull', () => {
  assert.equal(stickPush(0.1, 0.05, 0.15), 0);
  assert.ok(stickPush(0.16, 0, 0.15) < 0.02, 'just past it: barely');
  assert.equal(stickPush(1, 0, 0.15), 1);
  assert.equal(stickPush(0.9, 0.9, 0.15), 1, 'a corner of the stick is no more than full');
});

test('wantedSpeed_walksOnALightPush_runsOnAFullOne_smoothBetween', () => {
  assert.equal(wantedSpeed(0, P), 0);
  assert.equal(wantedSpeed(0.2, P), P.walk);
  assert.equal(wantedSpeed(P.walkUpTo, P), P.walk);
  assert.equal(wantedSpeed(1, P), P.speed);
  let before = 0;
  for (let k = 0; k <= 100; k++) { const v = wantedSpeed(k / 100, P); assert.ok(v >= before - 1e-9, 'never slower for more push'); before = v; }
});

test('gaitWeights_addUpToOne_standWalkRunAtTheirSpeeds', () => {
  for (let v = 0; v <= P.speed + 1; v += 0.1) { const w = gaitWeights(v, P); assert.ok(near(w.idle + w.walk + w.run, 1), v.toFixed(1)); }
  assert.deepEqual(gaitWeights(0, P), { idle: 1, walk: 0, run: 0 });
  assert.ok(near(gaitWeights(P.walk, P).walk, 1), 'the walk at walking speed');
  assert.ok(near(gaitWeights(P.speed, P).run, 1), 'the run at running speed');
  const mid = gaitWeights((P.walk + P.speed) / 2, P);
  assert.ok(mid.walk > 0.2 && mid.run > 0.2, 'between: both');
});

test('gaitRate_theFeetKeepUpWithTheFloor', () => {
  assert.ok(near(gaitRate(P.walk, P) * P.stride.walk, P.walk), 'walking');
  assert.ok(near(gaitRate(P.speed, P) * P.stride.run, P.speed), 'running');
  assert.equal(gaitRate(0, P), 0);
});

test('stepGait_easesTheSpeed_andAFootLandsTwiceACycle', () => {
  const p = { speed: 0, phase: 0 };
  stepGait(p, P.speed, 1 / 60, P);
  assert.ok(p.speed > 0 && p.speed < P.speed * 0.5, 'no snap to a run');
  let lands = 0;
  for (let t = 0; t < 1; t += 1 / 60) stepGait(p, P.speed, 1 / 60, P);
  assert.ok(near(p.speed, P.speed, 0.01), 'up to speed in a second');
  for (let t = 0; t < 2; t += 1 / 60) if (stepGait(p, P.speed, 1 / 60, P)) lands++;
  const want = 2 * 2 * gaitRate(P.speed, P);
  assert.ok(Math.abs(lands - want) <= 1, lands + ' steps in 2 s, ' + want.toFixed(1) + ' wanted');
  for (let t = 0; t < 0.5; t += 1 / 60) stepGait(p, 0, 1 / 60, P);
  assert.equal(p.speed, 0, 'let go: stops');
  assert.equal(stepGait(p, 0, 1 / 60, P), false, 'standing: no steps');
});
