// The player on the floor, the twin stick way: moved along the screen's directions with one hand,
// turned to where it aims with the other (the mouse on the floor, or the right stick). With no aim it
// turns to where it goes. Kept inside the map. Pure and tested (tests/player.test.js): no DOM, no
// three.js.
//
// The body is TWO HALVES that must both make sense (the designer, 2026-12-02: "the legs can move and he
// can shoot, but the torso can't be separated from the body fully"):
//   p.yaw     where the upper body (chest, head, arms, the gun) faces: the aim;
//   p.legYaw  where the legs face: the way he goes - but never turned more than P.twist degrees away
//             from the upper body. When he goes the other way from where he aims, the legs don't turn
//             round under him: they walk BACKWARDS (p.back), still under the chest.
//   p: { x, z, yaw, legYaw, back, moving, speed, phase, dir }  (yaws in radians; 0 = facing +z;
//   speed, phase: its gait, ./gait.js; dir: [x, z] the way it last went, kept while it slows to a stop)
//   P: CONFIG.player, A: CONFIG.arena, axes: screenAxes() from ./camera.js
//
// HIS HEALTH (the designer, 2026-12-03: "Enemies should damage us with their attacks"): p.hp, of P.hp. A blow
// takes some (hurtPlayer); for P.safe s after one nothing can hurt him (a crowd round him does not take it all in
// one frame). At 0 he is dead: p.dead counts the seconds since. p.hurt: s since the last blow (-1: none yet) - his
// flinch is played by it.
import { damp, angleDelta, clamp, DEG } from '../core/math.js';
import { wantedSpeed, stepGait } from './gait.js';

// start: [x, z] on the floor
export function createPlayer(P, start = P.start) {
  return { x: start[0], z: start[1], yaw: 0, legYaw: 0, back: false, moving: false, speed: 0, phase: 0, dir: [0, 1], push: [0, 0], hp: P.hp ?? 1, safe: 0, hurt: -1, dead: -1 };
}

// A blow of dmg. Returns 'hurt', 'dead' (that one killed him) or null (he is dead already, or still safe from the last).
export function hurtPlayer(p, dmg, P) {
  if (p.dead >= 0 || p.safe > 0) return null;
  p.hp = Math.max(0, p.hp - dmg);
  p.safe = P.safe; p.hurt = 0;
  if (p.hp > 0) return 'hurt';
  p.dead = 0;
  return 'dead';
}
// his health's clocks, dt seconds on
export function stepHealth(p, dt) {
  p.safe = Math.max(0, p.safe - dt);
  if (p.hurt >= 0) p.hurt += dt;
  if (p.dead >= 0) p.dead += dt;
}
// how hurt he is: 0 (whole) .. 1 (dead)
export const harmOf = (p, P) => 1 - p.hp / (P.hp ?? 1);

// A shove along the floor direction [dx, dz] (a unit vector), v m/s: his gun's kick (the designer,
// V0.0.0.6: a shot pushes him back on the floor). It dies away in movePlayer (P.pushStop); shoves add up.
export function pushPlayer(p, dx, dz, v) {
  p.push[0] += dx * v; p.push[1] += dz * v;
}

// How far from the map's middle the player can go (half the map less its own size)
export function arenaLimits(A, radius) {
  return [A.size[0] / 2 - radius, A.size[1] / 2 - radius];
}
export function keepInArena(p, P, A) {
  const [lx, lz] = arenaLimits(A, P.radius);
  p.x = clamp(p.x, -lx, lx); p.z = clamp(p.z, -lz, lz);
}

// A direction on the picture ([x, y], right and up the screen) as a direction on the floor [x, z]
export const onFloor = (ix, iy, axes) => [axes.right[0] * ix + axes.up[0] * iy, axes.right[1] * ix + axes.up[1] * iy];
// The yaw that faces along a floor direction [x, z], and the one that faces a point from where p stands
// (null when the point is on the player: nowhere to face)
export const yawAlong = (dx, dz) => Math.atan2(dx, dz);
export function yawTo(p, x, z) {
  const dx = x - p.x, dz = z - p.z;
  return Math.hypot(dx, dz) < 1e-6 ? null : yawAlong(dx, dz);
}

// Where the legs should face, given where the chest faces (yaw) and the way he goes (go, a yaw):
// { yaw, back }. Going more than a quarter turn away from the aim, the legs face the OPPOSITE of where
// he goes and walk backwards (back; `was`: whether they did already - a little past the quarter turn is
// needed to change, so they don't flip to and fro at the edge). Then never more than `twist` (radians)
// off the chest: past that they step sideways.
export function legsFor(yaw, go, twist, was = false, edge = 10 * DEG) {
  const off = Math.abs(angleDelta(yaw, go)), back = off > Math.PI / 2 + (was ? -edge : edge);
  const d = angleDelta(yaw, back ? go + Math.PI : go);
  return { yaw: yaw + clamp(d, -twist, twist), back };
}

// ix, iy: the stick (or the keys), -1..1 (right, up the screen), its length the push: a light push
// walks, a full one runs (./gait.js); diagonal keys are no faster than straight. aim: the yaw it should
// face (radians), or null: it faces where it goes. Returns true when a foot landed (the footsteps).
export function movePlayer(p, ix, iy, aim, dt, P, A, axes) {
  let [dx, dz] = onFloor(ix, iy, axes);
  const len = Math.hypot(dx, dz), push = Math.min(1, Math.hypot(ix, iy));
  if (len > 1e-6) p.dir = [dx / len, dz / len];
  const landed = stepGait(p, len > 1e-6 ? wantedSpeed(push, P) : 0, dt, P);
  p.moving = p.speed > 0;
  if (p.moving) {
    [dx, dz] = p.dir;
    p.x += dx * p.speed * dt;
    p.z += dz * p.speed * dt;
    keepInArena(p, P, A);
  }
  // (a shove sliding him and dying away: the same way gone in the end whatever the frames' length)
  if (p.push[0] !== 0 || p.push[1] !== 0) {
    const k = damp(P.pushStop, dt);
    p.x += (p.push[0] * k) / P.pushStop; p.z += (p.push[1] * k) / P.pushStop;
    p.push[0] *= 1 - k; p.push[1] *= 1 - k;
    if (Math.hypot(p.push[0], p.push[1]) < 1e-3) p.push[0] = p.push[1] = 0;
    keepInArena(p, P, A);
  }
  // (the upper body turned towards where it aims - or, with no aim, where it goes - eased)
  const want = aim ?? (p.moving ? yawAlong(p.dir[0], p.dir[1]) : null);
  if (want !== null) p.yaw += angleDelta(p.yaw, want) * damp(P.turn, dt);
  // (the legs: under the chest when he stands, the way he goes - or backwards - when he moves)
  let legs = p.yaw;
  if (p.moving) { const L = legsFor(p.yaw, yawAlong(p.dir[0], p.dir[1]), P.twist * DEG, p.back); legs = L.yaw; p.back = L.back; } else p.back = false;
  p.legYaw += angleDelta(p.legYaw, legs) * damp(P.legTurn, dt);
  // (and held inside the twist whatever the easing: the halves never come apart)
  p.legYaw = p.yaw + clamp(angleDelta(p.yaw, p.legYaw), -P.twist * DEG, P.twist * DEG);
  return p.moving && landed;
}
