// How the player goes: from the push of the controller's stick (or a key) to a speed, and from the
// speed to the body's gait - how much it stands, walks or runs, and where its steps are. The designer,
// 2026-12-02: a light push of the stick is a walk (slow, heavy), a full push a run; the one melts into
// the other as the thumb moves. Pure and tested (tests/gait.test.js): no DOM, no three.js.
//   P: CONFIG.player { speed (the run, m/s), walk (m/s), walkUpTo, runFrom (push 0..1),
//      accel, stop (how fast the speed is reached, and lost), stride: { walk, run } (m per two steps) }
import { lerp, smoothstep } from '../core/math.js';

// The stick's push, 0..1: nothing inside the dead zone (a stick never rests at exactly 0), then the
// rest of the way stretched to fill 0..1, so a push just past it starts from nothing
export function stickPush(x, y, dead) {
  const m = Math.min(1, Math.hypot(x, y));
  return m <= dead ? 0 : (m - dead) / (1 - dead);
}

// The speed a push asks for (m/s): a walk up to walkUpTo, a run from runFrom, smoothly between
export function wantedSpeed(push, P) {
  if (push <= 0) return 0;
  return lerp(P.walk, P.speed, smoothstep(P.walkUpTo, P.runFrom, push));
}

// How much of each clip the body shows at this speed: { idle, walk, run }, adding up to 1. Standing
// melts into the walk on the way to walking speed, the walk into the run on the way to running speed.
export function gaitWeights(speed, P) {
  const go = smoothstep(0, P.walk * 0.6, speed), run = smoothstep(P.walk, P.speed, speed);
  return { idle: 1 - go, walk: go * (1 - run), run: go * run };
}

// Steps per second, as cycles of two steps: the feet keep up with the floor (no sliding), the step's
// length between the walk's and the run's as the one melts into the other
// (back: he walks backwards - its own, shorter steps, P.strideBack, when the model has them)
export function gaitRate(speed, P, back = false) {
  const w = gaitWeights(speed, P), k = w.walk + w.run, S = (back && P.strideBack) || P.stride;
  const stride = k > 0 ? lerp(S.walk, S.run, w.run / k) : S.walk;
  return speed / stride;
}

// The player's speed eased towards what is asked (no snap from a walk to a run, or to a stop), and
// its step moved on: p.speed (m/s), p.phase (0..1 through two steps; a foot lands at 0 and 0.5).
// Returns true when a foot landed in this frame (for the footsteps).
export function stepGait(p, want, dt, P) {
  const rate = want > p.speed ? P.accel : P.stop;
  p.speed += (want - p.speed) * (1 - Math.exp(-rate * dt));
  if (want === 0 && p.speed < 0.02) p.speed = 0;
  const before = p.phase;
  p.phase = (p.phase + gaitRate(p.speed, P, p.back) * dt) % 1;
  const w = gaitWeights(p.speed, P);
  return w.idle < 0.5 && Math.floor(before * 2) !== Math.floor(p.phase * 2); // (crossed 0.5, or came round past 1)
}
