// The player on the floor, the twin stick way: moved along the screen's directions with one hand,
// turned to where it aims with the other (the mouse on the floor, or the right stick). With no aim it
// turns to where it goes. Kept inside the floor's rim. Pure and tested (tests/player.test.js): no DOM,
// no three.js.
//   p: { x, z, yaw, moving, speed, phase, dir }  (yaw: the way it faces, radians; 0 = facing +z;
//   speed, phase: its gait, ./gait.js; dir: [x, z] the way it last went, kept while it slows to a stop)
//   P: CONFIG.player, A: CONFIG.arena, axes: screenAxes() from ./camera.js
import { damp, angleDelta, clamp } from '../core/math.js';
import { wantedSpeed, stepGait } from './gait.js';

// start: [x, z] on the floor
export function createPlayer(P, start = P.start) {
  return { x: start[0], z: start[1], yaw: 0, moving: false, speed: 0, phase: 0, dir: [0, 1] };
}

// How far from the floor's middle the player can go (half the floor less its own size)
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
  // (turned towards where it aims - or, with no aim, where it goes - eased)
  const want = aim ?? (p.moving ? yawAlong(p.dir[0], p.dir[1]) : null);
  if (want !== null) p.yaw += angleDelta(p.yaw, want) * damp(P.turn, dt);
  return p.moving && landed;
}
