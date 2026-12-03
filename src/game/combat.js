// The player's two attacks (the designer, 2026-12-02):
// - RANGED, on a button HELD: shots one after another along where he aims, no press per shot;
// - MELEE, on a button PRESS: a swing in front of him that hurts every enemy in its arc - and swings
//   all the same when nobody is near.
// A swing takes over from the gun while it lasts. Pure and tested (tests/combat.test.js): no DOM, no
// three.js.
//   c: { shots: [s], wait (s until the gun can fire again), swing (s into the melee swing, or -1),
//        struck (the swing's blow has landed), rest (s until the next swing may start),
//        lunge ([x, z]: the way the swing that is on launches him) }
//   s: { x, z, dx, dz (unit), left (m still to fly) }
//   W: CONFIG.weapon, M: CONFIG.melee, N: CONFIG.enemies; solids: what stands on the ground (./ground.js)
import { angleDelta } from '../core/math.js';
import { hurtEnemy, hittable } from './enemies.js';

export function createCombat() {
  return { shots: [], wait: 0, swing: -1, struck: false, rest: 0, lunge: [0, 1] };
}

// where a shot leaves the gun: the pistol's mouth - W.muzzle metres in front of the player, the way he
// faces, and W.side to his left (the pistol is in his left hand)
export const muzzleOf = (p, W) => {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), k = W.side || 0;
  return [p.x + s * W.muzzle + c * k, p.z + c * W.muzzle - s * k];
};

// how far along a shot's step (from [x, z] along the unit [dx, dz], len metres) it meets a circle of
// radius r at [cx, cz]: the distance, or -1 (it misses)
export function shotMeets(x, z, dx, dz, len, cx, cz, r) {
  const fx = cx - x, fz = cz - z, along = fx * dx + fz * dz, off2 = fx * fx + fz * fz - along * along;
  if (off2 > r * r) return -1;
  const back = Math.sqrt(r * r - off2), t = along - back;
  if (t > len || along + back < 0) return -1;
  return Math.max(0, t);
}

// how much of the cut's launch forward is done t seconds into the swing (0 .. 1): quick off the mark, easing to a stop
// L: { dist (m), from, to (s into the swing) }
export function lungeGone(t, L) {
  const u = Math.min(1, Math.max(0, (t - L.from) / (L.to - L.from)));
  return 1 - (1 - u) * (1 - u);
}

// is the enemy inside the swing: within M.range of the player (to its edge) and within half M.arc of
// where he faces
export function inSwing(p, e, M, N) {
  const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
  if (d - N.radius > M.range) return false;
  return d < N.radius || Math.abs(angleDelta(p.yaw, Math.atan2(dx, dz))) <= (M.arc * Math.PI) / 360;
}

// A step of dt seconds. fire: the ranged button is held; melee: the melee button went down this frame.
// Returns what happened: [{ what: 'shot', x, z, yaw } | { what: 'swing' } | { what: 'strike', n (enemies
// struck) } | { what: 'hit' | 'kill', e, x, z, by: 'shot' | 'melee' } | { what: 'spent', x, z } (a shot
// that flew its range, or met a rock: then with rock: true)].
export function stepCombat(c, p, enemies, fire, melee, dt, W, M, N, solids = []) {
  const events = [];
  c.wait = Math.max(0, c.wait - dt);
  c.rest = Math.max(0, c.rest - dt);
  // the melee swing
  if (melee && c.swing < 0 && c.rest <= 0) { c.swing = 0; c.struck = false; c.lunge = [Math.sin(p.yaw), Math.cos(p.yaw)]; events.push({ what: 'swing' }); }
  if (c.swing >= 0) {
    // the cut launches him forward (M.lunge), the way he aimed as it began: the same way gone whatever the frames' length
    const d = M.lunge ? M.lunge.dist * (lungeGone(c.swing + dt, M.lunge) - lungeGone(c.swing, M.lunge)) : 0;
    if (d > 0) { p.x += c.lunge[0] * d; p.z += c.lunge[1] * d; }
    c.swing += dt;
    if (!c.struck && c.swing >= M.hitAt) {
      c.struck = true;
      let n = 0;
      for (const e of enemies) {
        if (!hittable(e) || !inSwing(p, e, M, N)) continue;
        const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
        const what = hurtEnemy(e, M.damage, dx / d, dz / d, M.knock, N);
        if (what) { n++; events.push({ what, e, x: e.x, z: e.z, by: 'melee' }); }
      }
      events.push({ what: 'strike', n });
    }
    if (c.swing >= M.time) { c.swing = -1; c.rest = M.rest; }
  }
  // the gun: while the button is held, and no swing is on
  if (fire && c.swing < 0 && c.wait <= 0) {
    c.wait = 1 / W.rate;
    const [x, z] = muzzleOf(p, W);
    c.shots.push({ x, z, dx: Math.sin(p.yaw), dz: Math.cos(p.yaw), left: W.range });
    events.push({ what: 'shot', x, z, yaw: p.yaw });
  }
  // the shots fly: each stops at the first enemy it meets, or when it has flown its range
  for (const s of c.shots) {
    const len = Math.min(W.speed * dt, s.left);
    let best = -1, who = null;
    for (const e of enemies) {
      if (!hittable(e)) continue;
      const t = shotMeets(s.x, s.z, s.dx, s.dz, len, e.x, e.z, N.radius + W.radius);
      if (t >= 0 && (best < 0 || t < best)) { best = t; who = e; }
    }
    // (a rock nearer than any enemy stops it)
    let rock = -1;
    for (const o of solids) {
      if (!o.shots) continue;
      const t = shotMeets(s.x, s.z, s.dx, s.dz, len, o.x, o.z, o.r);
      if (t >= 0 && (best < 0 || t < best) && (rock < 0 || t < rock)) rock = t;
    }
    if (rock >= 0) {
      s.x += s.dx * rock; s.z += s.dz * rock; s.left = 0;
      events.push({ what: 'spent', x: s.x, z: s.z, rock: true });
    } else if (who) {
      s.x += s.dx * best; s.z += s.dz * best; s.left = 0;
      events.push({ what: hurtEnemy(who, W.damage, s.dx, s.dz, W.knock, N), e: who, x: s.x, z: s.z, by: 'shot' });
    } else {
      s.x += s.dx * len; s.z += s.dz * len; s.left -= len;
      if (s.left <= 0) events.push({ what: 'spent', x: s.x, z: s.z });
    }
  }
  c.shots = c.shots.filter((s) => s.left > 0);
  return events;
}
