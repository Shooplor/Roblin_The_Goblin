// The sandstorms' rules (src/game/storm.js): when one blows, how strongly, from where.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { createStorm, stepStorm, gustOf, callStorm, STORM_NEXT } from '../src/game/storm.js';
import { createRng } from '../src/core/rng.js';

const S = CONFIG.storm;
const run = (seconds, dt = 1 / 60) => {
  const rng = createRng(S.seed), s = createStorm(S, rng), log = [];
  for (let t = 0; t < seconds; t += dt) { const was = s.phase, ev = stepStorm(s, dt, S, rng); log.push({ t, k: s.k, phase: s.phase, was, ev, dir: s.dir }); }
  return { s, log };
};

test('calm at first, then storms come and go, one phase after the other', () => {
  const { s, log } = run(400);
  assert.equal(log[0].k, 0);
  assert.ok(log.findIndex((l) => l.ev === 'storm') * (1 / 60) >= S.first[0] - 0.1, 'no storm before its time');
  assert.ok(s.n >= 4, 'several storms in 400 s: ' + s.n);
  for (const l of log) if (l.phase !== l.was) assert.equal(l.phase, STORM_NEXT[l.was]);
  assert.equal(log.filter((l) => l.ev === 'storm').length, s.n);
});

test('its strength never jumps, and is 0 in the calm and 1 at its height', () => {
  const { log } = run(300);
  for (let i = 1; i < log.length; i++) {
    assert.ok(log[i].k >= 0 && log[i].k <= 1);
    assert.ok(Math.abs(log[i].k - log[i - 1].k) < 0.02, 'a jump at ' + log[i].t);
    if (log[i].phase === 'calm') assert.equal(log[i].k, 0);
    if (log[i].phase === 'full') assert.equal(log[i].k, 1);
  }
});

test('the wind turns only while nothing blows', () => {
  const { log } = run(300);
  for (let i = 1; i < log.length; i++) if (log[i].dir !== log[i - 1].dir) assert.ok(log[i - 1].k === 0);
});

test('the same storms every run, whatever the frame rate asks of it', () => {
  const a = run(200), b = run(200);
  assert.deepEqual(a.s, b.s);
  const slow = run(200, 0.1); // (long frames: the same number of storms, give or take the one in the air)
  assert.ok(Math.abs(slow.s.n - a.s.n) <= 1);
});

test('a storm can be called and sent away', () => {
  const rng = createRng(1), s = createStorm(S, rng);
  callStorm(s, true);
  assert.equal(stepStorm(s, 0.01, S, rng), 'storm');
  assert.equal(s.phase, 'rising');
  callStorm(s, false);
  stepStorm(s, 0.01, S, rng);
  assert.equal(s.phase, 'falling');
  for (let i = 0; i < 100 * (S.fall + 1); i++) stepStorm(s, 0.01, S, rng);
  assert.equal(s.phase, 'calm'); assert.equal(s.k, 0);
});

test('gusts stay round 1', () => {
  for (let t = 0; t < 60; t += 0.13) { const g = gustOf(t, S); assert.ok(g >= 1 - S.gust - 1e-9 && g <= 1 + S.gust + 1e-9); }
});
