// The sandstorms (the designer, 2026-12-02: "sandstorms that are coming like in waves, which partially
// affect visibility ... more there for flavor"). Only WHEN one blows, how strongly and from where: pure
// numbers, no DOM, no three.js (drawn by src/world/stormView.js). A storm changes no rule of the fight.
//   s: { phase, left: seconds of this phase still to go, k: how strong it is now (0 calm .. 1 full),
//        dir: the way the wind blows over the floor (radians; it blows along [sin dir, cos dir]),
//        t: seconds played (the views' clock), n: storms so far }
//   S: CONFIG.storm
// The states and the only way through them:  calm -> rising -> full -> falling -> calm
export const STORM_NEXT = { calm: 'rising', rising: 'full', full: 'falling', falling: 'calm' };

const ease = (x) => x * x * (3 - 2 * x);

export function createStorm(S, rng) {
  return { phase: 'calm', left: rng.range(S.first[0], S.first[1]), k: 0, dir: 0, t: 0, n: 0 };
}

// dt seconds on. Returns 'storm' as one begins, 'calm' as one is over, else null.
export function stepStorm(s, dt, S, rng) {
  s.t += dt; s.left -= dt;
  let ev = null;
  while (s.left <= 0) { // (what a phase ran over is taken off the next)
    s.phase = STORM_NEXT[s.phase];
    if (s.phase === 'rising') { s.dir = rng.range(0, Math.PI * 2); s.n++; s.left += S.rise; ev = 'storm'; } // (the wind turns only while nothing blows)
    else if (s.phase === 'full') s.left += rng.range(S.full[0], S.full[1]);
    else if (s.phase === 'falling') s.left += S.fall;
    else { s.left += rng.range(S.calm[0], S.calm[1]); ev = 'calm'; }
  }
  s.k = s.phase === 'calm' ? 0 : s.phase === 'full' ? 1 : s.phase === 'rising' ? ease(1 - s.left / S.rise) : ease(s.left / S.fall);
  return ev;
}

// The gusts: the wind a little stronger and weaker, round 1 (S.gust each way), by the storm's clock.
export function gustOf(t, S) {
  return 1 + S.gust * (0.6 * Math.sin(t * 0.9) + 0.4 * Math.sin(t * 2.3 + 1.7));
}

// (the tests, and a later "a storm with this wave": one begins now / the one blowing dies down now)
export function callStorm(s, on) {
  if (on && s.phase === 'calm') s.left = 0;
  else if (!on && (s.phase === 'rising' || s.phase === 'full')) { s.phase = 'full'; s.left = 0; }
}
