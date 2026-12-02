// Top-level game flow as an explicit state machine.
//
// States and allowed transitions (the starter's; add this game's own - a title screen, a death
// screen, a run's end - to the table and this list):
//   loading -> ready                 (models and shaders are prepared; the start panel)
//   ready   -> playing               (the start panel's click: the browser lets sound play after it)
//   playing -> paused
//   paused  -> playing
//   playing / paused -> ready        (back to the start panel)

export const TRANSITIONS = {
  loading: ['ready'],
  ready: ['playing'],
  playing: ['paused', 'ready'],
  paused: ['playing', 'ready'],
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
