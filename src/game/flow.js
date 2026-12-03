// Top-level game flow as an explicit state machine.
//
// States and allowed transitions (the hub and its ways in and out as in Gaia's Stand; still to add:
// a death, a run's end):
//   loading -> ready                 (models and shaders are prepared; the splash)
//   ready   -> hub                   (ENTER SHIP on the splash: the one save opened or begun; the fly-in before it: src/game/enter.js)
//   hub     -> playing               (the teleport at the ship's door, once she has travelled)
//   hub     -> paused -> hub         (Esc in the ship: Settings, Quit to menu)
//   playing -> paused
//   paused  -> playing
//   playing / paused -> hub          (the run given up or over: back to the hub)
//   playing / paused -> ready        (Quit: back to the splash)
//
// The hub is ROBLIN'S SHIP, walked through (the designer, 2026-12-03). What the ship is doing while the flow is in
// 'hub' is a state machine of its own, listed with its allowed ways in src/game/ship.js:
//   walk, upgrades (the repair table), sleep (the hammock), toWindow / planets / modes / fromWindow (the chair:
//   the travel), tvOff (the door: the teleport - then the flow goes to 'playing').
// A RUN, inside 'playing' (src/main.js: `intro`, `waves`, `ending`):
//   arrival -> fight   (begun at the door: the picture comes back on, the beam brings him down - only then can he
//                       be moved and does wave 1 come; the tests' battles begin in the fight)
//   fight   -> cards -> fight  (a wave is survived and more come: the crate with three upgrade cards, the fight
//                       standing still until one is chosen - src/game/draft.js lists its own states)
//   fight   -> dying   (his health is gone: the camera goes in on him, his death plays)
//   fight   -> won     (Story only: wave 10 is over)
//   dying / won -> the flow goes to 'hub' (the picture off, then the ship, the XP earned shown rising)
// The waves themselves are a state machine of their own: src/game/waves.js (rest <-> fight, -> won).

export const TRANSITIONS = {
  loading: ['ready'],
  ready: ['hub'],
  hub: ['ready', 'playing', 'paused'],
  playing: ['paused', 'ready', 'hub'],
  paused: ['playing', 'ready', 'hub'],
};

export function createFlow(initial = 'loading') {
  const listeners = [];
  const flow = {
    state: initial,
    previous: null,
    can(to) {
      return (TRANSITIONS[flow.state] || []).includes(to);
    },
    go(to) {
      if (!flow.can(to)) throw new Error(`Illegal transition ${flow.state} -> ${to}`);
      flow.previous = flow.state;
      flow.state = to;
      for (const l of listeners) l(to, flow.previous);
    },
    onChange(fn) {
      listeners.push(fn);
    },
  };
  return flow;
}
