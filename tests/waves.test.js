// The waves, the enemies' bites and Roblin's health (src/game/waves.js, enemies.js, player.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWaves, stepWaves, waveOf, waveLeft, waveShare } from '../src/game/waves.js';
import { createEnemies, stepEnemies, hurtEnemy, aliveOf } from '../src/game/enemies.js';
import { createPlayer, hurtPlayer, stepHealth, harmOf } from '../src/game/player.js';
import { createRng } from '../src/core/rng.js';
import { CONFIG } from '../src/config.js';

const N = CONFIG.enemies, A = CONFIG.arena, V = CONFIG.waves, P = CONFIG.player, dt = 1 / 60;
// a fight played by the rules alone: every enemy that is out of the ground is killed at once when `kill`
function play(mode, seconds, kill = true, p = { x: 0, z: 0, dead: -1 }) {
  const E = createEnemies(N), Wv = createWaves(mode), rng = createRng(5), log = [];
  let most = 0;
  for (let t = 0; t < seconds; t += dt) {
    for (const e of stepWaves(Wv, E, dt, V)) log.push({ ...e, t });
    for (const e of stepEnemies(E, p, dt, N, A, rng)) log.push({ ...e, t });
    most = Math.max(most, aliveOf(E));
    if (kill) for (const e of E.list) hurtEnemy(e, 99, 0, 1, 0, N);
    if (Wv.state === 'won') break;
  }
  return { E, Wv, log, most };
}

test('waveOf_laterWaves_areBiggerAndQuicker', () => {
  const a = waveOf(1, V), b = waveOf(10, V);
  assert.equal(a.total, V.total[0]);
  assert.ok(b.total > a.total && b.atOnce > a.atOnce && b.every < a.every);
  assert.ok(waveOf(500, V).atOnce <= V.atOnce[2] && waveOf(500, V).every >= V.every[2], 'never past their limits');
});

test('stepWaves_firstStep_waveOneBeginsFull', () => {
  const E = createEnemies(N), Wv = createWaves('story');
  const ev = stepWaves(Wv, E, dt, V);
  assert.deepEqual(ev.map((e) => e.what), ['wave']);
  assert.equal(Wv.n, 1); assert.equal(E.left, V.total[0]);
  assert.equal(waveShare(Wv, E), 1, 'the bar is full');
});

test('wave_exactlyItsTotalCome_neverMoreAtOnce', () => {
  const { E, log, most } = play('story', 40, false);
  assert.equal(log.filter((e) => e.what === 'spawn').length, waveOf(1, V).atOnce, 'with none killed only as many as may be alive at once come');
  assert.ok(most <= waveOf(1, V).atOnce);
  assert.equal(waveLeft({ state: 'fight' }, E), V.total[0], 'and all of the wave is still left');
});

test('wave_killsDepleteTheBar_lastKillClearsIt_thenTheNextComes', () => {
  const E = createEnemies(N), Wv = createWaves('story'), rng = createRng(5), p = { x: 0, z: 0, dead: -1 };
  const seen = [], what = [];
  for (let t = 0; t < 60 && Wv.n < 2; t += dt) {
    for (const e of stepWaves(Wv, E, dt, V)) what.push(e.what);
    stepEnemies(E, p, dt, N, A, rng);
    const first = E.list.find((e) => e.dead < 0 && !e.under);
    if (first && Wv.n === 1) hurtEnemy(first, 99, 0, 1, 0, N);
    if (Wv.n === 1 && Wv.state === 'fight') seen.push(waveShare(Wv, E));
  }
  assert.ok(seen.every((s, i) => i === 0 || s <= seen[i - 1]), 'the share left only ever goes down');
  assert.equal(seen[0], 1); assert.ok(seen.at(-1) <= 1 / V.total[0] + 1e-9);
  assert.deepEqual(what, ['wave', 'cleared', 'wave']);
  assert.equal(Wv.cleared, 1);
});

test('story_waveTenCleared_isWon_andNothingMoreComes', () => {
  const { Wv, log, E } = play('story', 4000);
  assert.equal(Wv.state, 'won'); assert.equal(Wv.n, V.story); assert.equal(Wv.cleared, V.story);
  assert.equal(log.filter((e) => e.what === 'won').length, 1);
  assert.equal(log.filter((e) => e.what === 'spawn').length, Array.from({ length: V.story }, (_, i) => waveOf(i + 1, V).total).reduce((a, b) => a + b));
  assert.deepEqual(stepWaves(Wv, E, 10, V), []);
});

test('endless_goesOnPastTheStorysLastWave', () => {
  const { Wv } = play('endless', 1500);
  assert.ok(Wv.n > V.story && Wv.state !== 'won');
});

test('enemy_atThePlayer_bitesAtItsBlow_thenRests', () => {
  const E = createEnemies(N), rng = createRng(1), p = { x: 0, z: 0, dead: -1 }, AT = N.attack;
  E.next = 1e9;
  E.list.push({ id: 0, x: N.radius + N.stop, z: 0, yaw: 0, hp: 3, flash: 0, vx: 0, vz: 0, dead: -1, phase: 0, rise: 0, under: false, atk: -1, wait: 0 });
  const bites = [];
  for (let t = 0; t < AT.time * 2 + AT.rest * 2 + 0.2; t += dt) { for (const e of stepEnemies(E, p, dt, N, A, rng)) if (e.what === 'bite') bites.push(t); }
  assert.equal(bites.length, 2, 'two strikes in that time, a rest between');
  assert.ok(Math.abs(bites[0] - AT.hitAt) < 0.05, 'the blow lands at its moment in the clip');
  assert.ok(Math.abs(bites[1] - bites[0] - (AT.time + AT.rest)) < 0.05);
});

test('enemy_knockedAwayMidStrike_misses_andNeverBitesTheDead', () => {
  const mk = () => ({ id: 0, x: N.radius + N.stop, z: 0, yaw: 0, hp: 3, flash: 0, vx: 0, vz: 0, dead: -1, phase: 0, rise: 0, under: false, atk: -1, wait: 0 });
  let E = createEnemies(N); E.next = 1e9; E.list.push(mk());
  const p = { x: 0, z: 0, dead: -1 }, rng = createRng(1);
  let n = 0;
  stepEnemies(E, p, dt, N, A, rng); E.list[0].x = 6; // (thrown out of reach as it strikes)
  for (let t = 0; t < N.attack.time; t += dt) n += stepEnemies(E, p, dt, N, A, rng).filter((e) => e.what === 'bite').length;
  assert.equal(n, 0);
  E = createEnemies(N); E.next = 1e9; E.list.push(mk());
  for (let t = 0; t < 3; t += dt) n += stepEnemies(E, { x: 0, z: 0, dead: 0.1 }, dt, N, A, rng).filter((e) => e.what === 'bite').length;
  assert.equal(n, 0);
});

test('hurtPlayer_blows_takeHealth_safeForAMoment_theLastKills', () => {
  const p = createPlayer(P);
  assert.equal(p.hp, P.hp); assert.equal(harmOf(p, P), 0);
  assert.equal(hurtPlayer(p, 1, P), 'hurt');
  assert.equal(hurtPlayer(p, 1, P), null, 'safe right after a blow');
  stepHealth(p, P.safe + 0.01);
  assert.equal(hurtPlayer(p, 1, P), 'hurt');
  assert.ok(Math.abs(harmOf(p, P) - 2 / P.hp) < 1e-9);
  stepHealth(p, 1);
  assert.equal(hurtPlayer(p, 999, P), 'dead'); assert.equal(p.hp, 0); assert.equal(harmOf(p, P), 1);
  stepHealth(p, 0.5); assert.equal(p.dead, 0.5);
  assert.equal(hurtPlayer(p, 1, P), null, 'the dead are not hurt again');
});

test('swarm_fewHoles_eachGivesManyBugs_outOfItsOwnMouth', () => {
  const E = createEnemies(N), Wv = createWaves('story'), rng = createRng(5), spawns = [];
  for (let t = 0; t < 60 && Wv.cleared < 1; t += dt) {
    stepWaves(Wv, E, dt, V);
    for (const e of stepEnemies(E, { x: 0, z: 0, dead: -1 }, dt, N, A, rng)) if (e.what === 'spawn') spawns.push(e);
    for (const e of E.list) if (!e.under && e.rise <= 0) hurtEnemy(e, 99, 0, 1, 0, N);
  }
  const w = waveOf(1, V);
  assert.equal(spawns.length, w.total, 'the whole wave came');
  assert.equal(E.holes.length, Math.ceil(w.total / w.swarm), 'one hole a swarm, no more');
  for (const s of spawns) {
    const near = Math.min(...E.holes.map((h) => Math.hypot(s.e.x - h.x, s.e.z - h.z)));
    assert.ok(near <= N.burst.hole + 1e-9, 'each comes out of a hole');
  }
});
