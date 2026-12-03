// The player's attacks (src/game/combat.js), the enemies (src/game/enemies.js) and the two halves of
// his body (legsFor in src/game/player.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCombat, stepCombat, shotMeets, inSwing, muzzleOf } from '../src/game/combat.js';
import { createEnemies, stepEnemies, hurtEnemy } from '../src/game/enemies.js';
import { createPlayer, movePlayer, legsFor, yawAlong } from '../src/game/player.js';
import { screenAxes } from '../src/game/camera.js';
import { createRng } from '../src/core/rng.js';
import { angleDelta, DEG } from '../src/core/math.js';
import { CONFIG } from '../src/config.js';

const P = CONFIG.player, W = CONFIG.weapon, M = CONFIG.melee, N = CONFIG.enemies, A = CONFIG.arena;
const foe = (x, z, hp = N.hp) => ({ id: 0, x, z, yaw: 0, hp, flash: 0, vx: 0, vz: 0, dead: -1, phase: 0 });
// the fight run for s seconds; returns every event
const fight = (c, p, list, fire, melee, s, dt = 1 / 60) => { const ev = []; let first = true; for (let t = 0; t < s - 1e-9; t += dt) { ev.push(...stepCombat(c, p, list, fire, melee && first, dt, W, M, N)); first = false; } return ev; };
const count = (ev, what) => ev.filter((e) => e.what === what).length;

test('gun_buttonHeld_firesAtItsRateWithoutPressingAgain', () => {
  const c = createCombat(), p = createPlayer(P, [0, 0]);
  const n = count(fight(c, p, [], true, false, 2), 'shot');
  assert.ok(Math.abs(n - W.rate * 2) <= 1, `${n} shots in 2 s at ${W.rate} a second`);
});

test('gun_buttonNotHeld_noShots', () => {
  const c = createCombat(), p = createPlayer(P, [0, 0]);
  assert.equal(count(fight(c, p, [], false, false, 1), 'shot'), 0);
});

test('gun_shotsFlyWhereHeFaces_andEndAtTheirRange', () => {
  const c = createCombat(), p = createPlayer(P, [0, 0]);
  p.yaw = Math.PI / 2; // (facing +x)
  stepCombat(c, p, [], true, false, 1 / 60, W, M, N);
  assert.ok(c.shots[0].dx > 0.999 && Math.abs(c.shots[0].dz) < 1e-9);
  const ev = fight(c, p, [], false, false, W.range / W.speed + 0.2);
  assert.equal(count(ev, 'spent'), 1);
  assert.equal(c.shots.length, 0);
  assert.ok(Math.abs(ev.find((e) => e.what === 'spent').x - (W.muzzle + W.range)) < 1);
});

test('gun_shotsLeaveThePistolsMouth_aheadAndToHisLeft', () => {
  const p = createPlayer(P, [2, 3]);
  p.yaw = 0; // (facing +z: his left is +x)
  let [x, z] = muzzleOf(p, W);
  assert.ok(Math.abs(x - (2 + W.side)) < 1e-9 && Math.abs(z - (3 + W.muzzle)) < 1e-9);
  p.yaw = Math.PI / 2; // (facing +x: his left is -z)
  [x, z] = muzzleOf(p, W);
  assert.ok(Math.abs(x - (2 + W.muzzle)) < 1e-9 && Math.abs(z - (3 - W.side)) < 1e-9);
});

test('gun_enemyInTheWay_isHurtAndDiesAfterItsHealth', () => {
  const c = createCombat(), p = createPlayer(P, [0, 0]), e = foe(0, 8);
  const ev = fight(c, p, [e], true, false, 2);
  assert.equal(count(ev, 'hit'), Math.ceil(N.hp / W.damage) - 1);
  assert.equal(count(ev, 'kill'), 1);
  assert.ok(e.dead >= 0);
});

test('gun_fastShot_doesNotPassThroughAnEnemyBetweenFrames', () => {
  const c = createCombat(), p = createPlayer(P, [0, 0]), e = foe(0, 6, 99);
  const ev = fight(c, p, [e], true, false, 0.5, 1 / 20); // (a slow frame: a shot flies nearly 2 m in it)
  assert.ok(count(ev, 'hit') >= 1);
});

test('gun_enemyBeside_isMissed', () => {
  const c = createCombat(), p = createPlayer(P, [0, 0]), e = foe(3, 8);
  assert.equal(count(fight(c, p, [e], true, false, 1), 'hit'), 0);
});

test('shotMeets_circleBehindTheShot_misses', () => {
  assert.equal(shotMeets(0, 0, 0, 1, 1, 0, -3, 0.5), -1);
  assert.ok(Math.abs(shotMeets(0, 0, 0, 1, 5, 0, 3, 0.5) - 2.5) < 1e-9);
});

test('melee_pressWithNobodyNear_swingsAllTheSame', () => {
  const c = createCombat(), p = createPlayer(P, [0, 0]);
  const ev = fight(c, p, [], false, true, 1); // (longer than the swing lasts)
  assert.equal(count(ev, 'swing'), 1);
  assert.equal(ev.find((e) => e.what === 'strike').n, 0);
  assert.equal(c.swing, -1, 'and it ends');
});

test('melee_enemiesInTheArc_allStruckOnce_thoseBehindNot', () => {
  const c = createCombat(), p = createPlayer(P, [0, 0]);
  const L = M.lunge.dist; // (the cut launches him forward first: they stand round where he lands)
  const front = foe(0, L + 1.5, 99), side = foe(1.2, L + 1.2, 99), behind = foe(0, L - 1.5, 99), far = foe(0, L + M.range + N.radius + 0.5, 99);
  const ev = fight(c, p, [front, side, behind, far], false, true, 0.5);
  assert.equal(ev.find((e) => e.what === 'strike').n, 2);
  assert.equal(front.hp, 99 - M.damage); assert.equal(side.hp, 99 - M.damage);
  assert.equal(behind.hp, 99); assert.equal(far.hp, 99);
  assert.ok(front.vz > 0, 'struck away from him');
});

test('melee_launchesHimForward_theWayHeAimed_whateverTheFramesLength', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
    const c = createCombat(), p = createPlayer(P, [1, 2]); p.yaw = 0.7;
    let at = null;
    for (const e of fight(c, p, [], false, true, 1, dt)) if (e.what === 'strike') at = 1;
    assert.ok(at, 'the blow came');
    assert.ok(Math.abs(p.x - (1 + Math.sin(0.7) * M.lunge.dist)) < 1e-6 && Math.abs(p.z - (2 + Math.cos(0.7) * M.lunge.dist)) < 1e-6, 'M.lunge.dist metres along his aim');
  }
  // he has arrived by the time the blow lands, and turning during it does not turn the launch
  const c = createCombat(), p = createPlayer(P, [0, 0]);
  stepCombat(c, p, [], false, true, 1 / 60, W, M, N); p.yaw = 2;
  while (!c.struck) stepCombat(c, p, [], false, false, 1 / 60, W, M, N);
  assert.ok(Math.abs(p.z - M.lunge.dist) < 1e-6 && Math.abs(p.x) < 1e-6);
});

test('melee_takesOverFromTheGun_whileItLasts', () => {
  const c = createCombat(), p = createPlayer(P, [0, 0]);
  const ev = fight(c, p, [], true, true, M.time - 0.02);
  assert.ok(count(ev, 'shot') <= 1, 'no shots during the swing (one may leave in the frame it starts)');
  assert.ok(count(fight(c, p, [], true, false, 0.5), 'shot') >= 2, 'and the gun goes on after it');
});

test('melee_pressedAgainDuringASwing_doesNotStartAnother', () => {
  const c = createCombat(), p = createPlayer(P, [0, 0]);
  let n = 0;
  for (let i = 0; i < 10; i++) n += count(stepCombat(c, p, [], false, true, 1 / 60, W, M, N), 'swing');
  assert.equal(n, 1);
});

test('inSwing_edgeOfTheArc', () => {
  const p = createPlayer(P, [0, 0]), a = (M.arc / 2 - 3) * DEG, b = (M.arc / 2 + 25) * DEG;
  assert.ok(inSwing(p, foe(Math.sin(a) * 1.8, Math.cos(a) * 1.8), M, N));
  assert.ok(!inSwing(p, foe(Math.sin(b) * 1.8, Math.cos(b) * 1.8), M, N));
});

test('enemies_comeUpOnEverySideOfHim_goTowardsThePlayer_andStopAtHim', () => {
  const E = createEnemies(N), p = createPlayer(P, [0, 0]), rng = createRng(3), sides = new Set();
  for (let t = 0; t < 60; t += 1 / 30) for (const ev of stepEnemies(E, p, 1 / 30, N, A, rng)) { const e = ev.e; sides.add(Math.abs(e.x) > Math.abs(e.z) ? (e.x > 0 ? 'e' : 'w') : e.z > 0 ? 's' : 'n'); }
  assert.equal(sides.size, 4, 'from all four sides');
  assert.ok(E.list.length <= N.max);
  const near = E.list.filter((e) => Math.hypot(e.x, e.z) < 6).length;
  assert.ok(near >= 5, 'they gathered round him');
  for (const e of E.list) assert.ok(Math.hypot(e.x, e.z) >= N.radius + N.stop * 0.5 - 1e-6, 'none stands in him');
});

test('enemies_neverStandInEachOther', () => {
  const E = createEnemies(N), p = createPlayer(P, [0, 0]), rng = createRng(5);
  for (let t = 0; t < 40; t += 1 / 30) stepEnemies(E, p, 1 / 30, N, A, rng);
  let closest = 99;
  for (let i = 0; i < E.list.length; i++) for (let j = i + 1; j < E.list.length; j++) closest = Math.min(closest, Math.hypot(E.list[i].x - E.list[j].x, E.list[i].z - E.list[j].z));
  assert.ok(closest > 2 * N.radius * 0.8, `closest two ${closest.toFixed(2)} m apart`);
});

test('enemies_sameSeed_sameGame', () => {
  const run = () => { const E = createEnemies(N), p = createPlayer(P, [0, 0]), rng = createRng(9); for (let t = 0; t < 10; t += 1 / 30) stepEnemies(E, p, 1 / 30, N, A, rng); return E.list.map((e) => [e.x, e.z]); };
  assert.deepEqual(run(), run());
});

test('enemies_killed_fallAndAreGone_andAnotherComes', () => {
  const E = createEnemies(N), p = createPlayer(P, [0, 0]), rng = createRng(1);
  for (let t = 0; t < 3; t += 1 / 30) stepEnemies(E, p, 1 / 30, N, A, rng);
  const e = E.list[0], n = E.list.length;
  assert.equal(hurtEnemy(e, 99, 0, 1, 0, N), 'kill');
  assert.equal(hurtEnemy(e, 99, 0, 1, 0, N), null, 'the dead are not killed again');
  for (let t = 0; t < N.fall + 0.1; t += 1 / 30) stepEnemies(E, p, 1 / 30, N, A, rng);
  assert.ok(!E.list.includes(e));
  assert.ok(E.list.length >= n - 1);
});

// ---- the two halves of the body
const axes = screenAxes({ yaw: 0 }), twist = P.twist * DEG;
test('legsFor_goingWhereHeAims_legsUnderTheChest', () => {
  const L = legsFor(0.3, 0.3, twist);
  assert.ok(Math.abs(L.yaw - 0.3) < 1e-9 && !L.back);
});
test('legsFor_goingAwayFromTheAim_walksBackwards_legsStillUnderTheChest', () => {
  const L = legsFor(0, Math.PI, twist);
  assert.ok(L.back);
  assert.ok(Math.abs(angleDelta(0, L.yaw)) < 1e-9, 'the legs face where he aims, stepping back');
});
test('legsFor_anyDirection_neverTwistedPastTheLimit', () => {
  for (let go = -Math.PI; go < Math.PI; go += 0.1) for (const was of [false, true]) {
    const L = legsFor(0.4, go, twist, was);
    assert.ok(Math.abs(angleDelta(0.4, L.yaw)) <= twist + 1e-9);
  }
});
test('legsFor_atTheQuarterTurn_doesNotFlipToAndFro', () => {
  const just = Math.PI / 2 + 3 * DEG;
  assert.equal(legsFor(0, just, twist, false).back, false);
  assert.equal(legsFor(0, just, twist, true).back, true);
});
test('movePlayer_strafingAndBackingWhileAiming_halvesStayTogether', () => {
  const p = createPlayer(P, [0, 0]);
  let worst = 0;
  // (aiming one way while the stick goes round a full circle)
  for (let i = 0; i < 600; i++) {
    const a = (i / 600) * Math.PI * 2;
    movePlayer(p, Math.cos(a), Math.sin(a), yawAlong(1, 0), 1 / 60, P, { size: [200, 200] }, axes);
    worst = Math.max(worst, Math.abs(angleDelta(p.yaw, p.legYaw)));
  }
  assert.ok(worst <= twist + 1e-9, `the legs were at most ${(worst / DEG).toFixed(1)} degrees off the chest`);
});
test('movePlayer_standing_legsComeBackUnderTheChest', () => {
  const p = createPlayer(P, [0, 0]);
  for (let i = 0; i < 60; i++) movePlayer(p, 1, 0, yawAlong(0, 1), 1 / 60, P, A, axes);
  assert.ok(Math.abs(angleDelta(p.yaw, p.legYaw)) > 0.3, 'going sideways: the legs are turned');
  for (let i = 0; i < 90; i++) movePlayer(p, 0, 0, yawAlong(0, 1), 1 / 60, P, A, axes);
  assert.ok(Math.abs(angleDelta(p.yaw, p.legYaw)) < 0.02);
});
