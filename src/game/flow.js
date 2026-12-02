// Top-level game flow as an explicit state machine.
//
// States and allowed transitions (the hub and its ways in and out as in Gaia's Stand; still to add:
// a death, a run's end):
//   loading -> ready                 (models and shaders are prepared; the splash)
//   ready   -> hub                   (a save slot opened or begun: Roblin's hub)
//   hub     -> ready / playing       (Back to the splash / New Battle and a mode picked)
//   playing -> paused
//   paused  -> playing
//   playing / paused -> hub          (the run given up or over: back to the hub)
//   playing / paused -> ready        (Quit: back to the splash)

export const TRANSITIONS = {
  loading: ['ready'],
  ready: ['hub'],
  hub: ['ready', 'playing'],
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
