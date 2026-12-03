// THE WAVES (the designer, 2026-12-02: "Enemies come from all sides, in waves. Surviving wave 10 beats the basic
// Story mode and unlocks Endless mode"; 2026-12-03: "Waves should actually work ... a wacky progress bar which is
// full and then depletes as we kill enemies"). A wave is so many enemies; it is over when the last of them is
// dead; after a short rest the next, bigger one comes. Pure and tested (tests/waves.test.js): no DOM, no three.js.
//
// States and the ways between them:
//   rest  -> fight   (the rest is over: wave n + 1 begins - 'wave')
//   fight -> rest    (the last of the wave is dead - 'cleared')
//   fight -> won     (Story only: that was wave V.story - 'cleared', then 'won'; nothing comes after)
//
//   Wv: { mode ('story' | 'endless'), n (the wave now, 0 before the first), state, t (s of rest left),
//         total (enemies in this wave), cleared (waves survived) }
//   V: CONFIG.waves; E: the enemies (./enemies.js) - a wave sets E.left, E.max, E.every and E.next
import { aliveOf } from './enemies.js';

export function createWaves(mode = 'story') {
  return { mode, n: 0, state: 'rest', t: 0, total: 0, cleared: 0 };
}

// wave n's numbers: { total (how many come), atOnce (how many alive at once), every (s between two holes opening),
// swarm (how many come out of one hole) }
// V.total / V.atOnce: [the first wave's, more each wave, (atOnce) never more than]; V.every: [the first wave's,
// less each wave, never less than]; V.swarm: [the first wave's, more each wave, never more than]
export function waveOf(n, V) {
  return {
    total: Math.round(V.total[0] + V.total[1] * (n - 1)),
    atOnce: Math.min(V.atOnce[2], Math.round(V.atOnce[0] + V.atOnce[1] * (n - 1))),
    every: Math.max(V.every[2], V.every[0] - V.every[1] * (n - 1)),
    swarm: V.swarm ? Math.min(V.swarm[2], Math.round(V.swarm[0] + V.swarm[1] * (n - 1))) : undefined,
  };
}

// how many of this wave are still to be killed (those still to come and those alive), and that as a share of the
// wave (1: none killed yet .. 0: all) - the wave's bar
export const waveLeft = (Wv, E) => (Wv.state === 'fight' ? (E.left ?? 0) + aliveOf(E) : 0);
export const waveShare = (Wv, E) => (Wv.total > 0 ? Math.min(1, waveLeft(Wv, E) / Wv.total) : 0);

// A step of dt seconds. Returns what happened: [{ what: 'wave', n, total } | { what: 'cleared', n } | { what: 'won' }].
export function stepWaves(Wv, E, dt, V) {
  const events = [];
  if (Wv.state === 'rest') {
    Wv.t -= dt;
    if (Wv.t <= 0) {
      Wv.n++; Wv.state = 'fight';
      const w = waveOf(Wv.n, V);
      Wv.total = w.total;
      E.left = w.total; E.max = w.atOnce; E.every = w.every; E.swarm = w.swarm; E.nests = []; E.next = V.lead;
      events.push({ what: 'wave', n: Wv.n, total: w.total });
    }
  } else if (Wv.state === 'fight' && (E.left ?? 0) <= 0 && aliveOf(E) === 0) {
    Wv.cleared++;
    events.push({ what: 'cleared', n: Wv.n });
    if (Wv.mode === 'story' && Wv.n >= V.story) { Wv.state = 'won'; events.push({ what: 'won' }); }
    else { Wv.state = 'rest'; Wv.t = V.rest; }
  }
  return events;
}
