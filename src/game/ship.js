// Roblin's ship as the rules know it (the designer, 2026-12-03: "we should be able to move our goblin through
// his ship and interact on E with the environment"): where he can walk in the hub's room, how high the floor is
// under him, which spot he is near, and what the room is doing - an explicit state machine. Pure and tested
// (tests/ship.test.js): no DOM, no three.js. The drawn side: src/world/hubView.js; the glue: src/main.js.
//
// The room's states and the allowed ways between them (S.state; S.t: seconds in it):
//   walk       -> upgrades (E at the repair table) / sleep (E at the hammock) / toWindow (E at the chair)
//              -> settings (E at the engine)
//              -> tvOff (E at the door, once the ship has arrived)
//   upgrades   -> walk                   (E, Esc or its Back)
//   settings   -> walk                   (Esc or its Back)
//   sleep      -> walk                   (by itself: the eyelids close, it is dark, they open)
//   toWindow   -> planets                (by itself: the camera has gone in to the window)
//   planets    -> modes (the planet picked) / fromWindow (Esc: nothing picked)
//                 (one planet is shown at a time: S.planet, turned to the next and the last with A / D)
//   modes      -> planets (Back) / fromWindow (a mode picked: the light-travel begins)
//   fromWindow -> walk                   (by itself: the camera is back)
//   tvOff      -> (the battle: src/main.js starts it when the screen is dark; the room is left)
// Beside the state: S.warp (s of light-travel so far, -1: none), S.arrived (the ship is over the planet: the
// door's light flashes and the door works), S.mode (the mode picked for the battle), S.zoom (0 the room's own
// view .. 1 at the window), S.over (the planet she is over, -1: none yet; S.to: the one she is travelling to),
// S.free (she may travel on: the planet she is over is won - the designer, 2026-12-03: after the first travel
// "the character should say 'Naah, I'm already where the money is.'"; "After wave 10 on planet 1 we will make him
// be able to travel to planet 2").
//   T: CONFIG.hub.travel { in, out (s the camera takes), warp (s of light-travel) }, Z: CONFIG.hub.sleep
//   { close, dark, open (s) }, V: CONFIG.teleport { off, dark (s) }

export const SHIP_STATES = ['walk', 'upgrades', 'settings', 'sleep', 'toWindow', 'planets', 'modes', 'fromWindow', 'tvOff'];
export const SHIP_WAYS = {
  walk: ['upgrades', 'settings', 'sleep', 'toWindow', 'tvOff'],
  upgrades: ['walk'],
  settings: ['walk'],
  sleep: ['walk'],
  toWindow: ['planets'],
  planets: ['modes', 'fromWindow'],
  modes: ['planets', 'fromWindow'],
  fromWindow: ['walk'],
  tvOff: [],
};

// over: the planet she is already over (kept in the save: he comes back to a ship that has not moved), -1 none;
// mode: the mode picked there; free: whether she may travel on from it
export function createShip(over = -1, mode = null, free = false) {
  return { state: 'walk', t: 0, warp: -1, arrived: over >= 0, mode: over >= 0 ? mode : null, zoom: 0, swapped: false, planet: 0, modeAt: 0, over, to: -1, free };
}

// May she travel now? Not yet over a planet - or over one whose wave 10 is won
export const mayTravel = (S) => !S.arrived || S.free;

function go(S, to) {
  if (!SHIP_WAYS[S.state].includes(to)) return false;
  S.state = to; S.t = 0;
  return true;
}

// The player did something. what: 'use' (E, with the spot he is near: 'chair' | 'hammock' | 'bench' | 'door' | 'engine'),
// 'back' (Esc, a Back button), 'turn' (A / D at the planets, with [which way: -1 | 1, how many planets there
// are]: the next or the last one is shown; no further than the ends - at the modes the same, the mode in focus: modeAt), 'planet' (the planet shown was picked -
// with false: it cannot be travelled to), 'mode' (with the mode). Returns true when it changed anything (false: not possible now - the caller plays the deny sound).
export function shipDo(S, what, arg = null) {
  if (what === 'use') {
    if (S.state === 'upgrades') return go(S, 'walk'); // (E again puts the upgrades away)
    if (S.state !== 'walk') return false;
    if (arg === 'bench') return go(S, 'upgrades');
    if (arg === 'engine') return go(S, 'settings');
    if (arg === 'hammock') return go(S, 'sleep');
    if (arg === 'chair') return spotOpen(S, 'chair') && mayTravel(S) && go(S, 'toWindow') && ((S.planet = 0), true); // (false where she may not: he says so - src/main.js)
    if (arg === 'door') return S.arrived && go(S, 'tvOff') && ((S.swapped = false), true);
    return false;
  }
  if (what === 'back') {
    if (S.state === 'upgrades' || S.state === 'settings') return go(S, 'walk');
    if (S.state === 'planets') return go(S, 'fromWindow');
    if (S.state === 'modes') return go(S, 'planets');
    return false;
  }
  if (what === 'turn') {
    const at = S.state === 'modes' ? 'modeAt' : 'planet', to = S[at] + arg[0];
    if ((S.state !== 'planets' && S.state !== 'modes') || to < 0 || to >= arg[1]) return false;
    S[at] = to;
    return true;
  }
  if (what === 'planet') return S.state === 'planets' && arg !== false && go(S, 'modes') && ((S.modeAt = 0), true); // (the modes: the Story in focus)
  if (what === 'mode') {
    if (S.state !== 'modes' || !go(S, 'fromWindow')) return false;
    S.mode = arg; S.warp = 0; S.arrived = false; S.to = S.planet; S.free = false; // (off she goes: the window shows the light-travel)
    return true;
  }
  return false;
}

// which spots work now: the door only once the ship has arrived; the chair not while she is in light-travel
export const spotOpen = (S, id) => (id === 'door' ? S.arrived : id === 'chair' ? !(S.warp >= 0 && !S.arrived) : true);

const ease = (t) => t * t * (3 - 2 * t);

// A step of dt seconds. Returns what happened: [{ what: 'atWindow' | 'back' | 'arrived' | 'asleep' | 'awake' |
// 'dark' }] ('dark': the screen has gone dark at the door - the battle is to be started now).
export function stepShip(S, dt, T, Z, V) {
  const events = [];
  S.t += dt;
  if (S.warp >= 0 && !S.arrived) {
    S.warp += dt;
    if (S.warp >= T.warp) { S.arrived = true; S.over = S.to; events.push({ what: 'arrived' }); }
  }
  if (S.state === 'toWindow') { S.zoom = ease(Math.min(1, S.t / T.in)); if (S.t >= T.in) { go(S, 'planets'); events.push({ what: 'atWindow' }); } }
  else if (S.state === 'planets' || S.state === 'modes') S.zoom = 1;
  else if (S.state === 'fromWindow') { S.zoom = 1 - ease(Math.min(1, S.t / T.out)); if (S.t >= T.out) { go(S, 'walk'); events.push({ what: 'back' }); } }
  else S.zoom = 0;
  if (S.state === 'sleep') {
    const before = S.t - dt;
    if (before < Z.close && S.t >= Z.close) events.push({ what: 'asleep' });
    if (S.t >= Z.close + Z.dark + Z.open) { go(S, 'walk'); events.push({ what: 'awake' }); }
  }
  if (S.state === 'tvOff' && !S.swapped && S.t >= V.off + V.dark) { S.swapped = true; events.push({ what: 'dark' }); }
  return events;
}

// How far the eyelids are shut, 0 (open) .. 1 (shut), t seconds into the sleep: they droop, come up a little
// (he fights it), then close; dark; then they open in two goes.
export function lidsAt(t, Z) {
  if (t < 0) return 0;
  if (t < Z.close) {
    const u = t / Z.close;
    if (u < 0.35) return 0.55 * ease(u / 0.35);
    if (u < 0.55) return 0.55 - 0.25 * ease((u - 0.35) / 0.2);
    return 0.3 + 0.7 * ease((u - 0.55) / 0.45);
  }
  if (t < Z.close + Z.dark) return 1;
  const u = Math.min(1, (t - Z.close - Z.dark) / Z.open);
  if (u < 0.3) return 1 - 0.45 * ease(u / 0.3);
  if (u < 0.5) return 0.55 + 0.2 * ease((u - 0.3) / 0.2);
  return 0.75 * (1 - ease((u - 0.5) / 0.5));
}

// ---------------------------------------------------------------- where he can walk
// Something round (o: { x, z }, `radius` m) kept out of the room's walls. walls: [[ax, az, bx, bz, r]] - each a
// line on the floor from a to b, r metres thick each way (a post or a crate: a == b). Pushed straight out of
// each, a few rounds (a corner between two walls). Returns true when it was moved.
export function keepOffWalls(o, radius, walls, rounds = 3) {
  let moved = false;
  for (let n = 0; n < rounds; n++) {
    let hit = false;
    for (const [ax, az, bx, bz, r] of walls) {
      const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
      const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((o.x - ax) * vx + (o.z - az) * vz) / l2)) : 0;
      const cx = ax + vx * t, cz = az + vz * t;
      let dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz);
      const need = r + radius;
      if (d >= need) continue;
      if (d < 1e-6) { dx = -vz; dz = vx; d = Math.hypot(dx, dz) || 1; if (d === 1 && !dx && !dz) dx = 1; } // (dead on the line: out to one side, always the same)
      o.x = cx + (dx / d) * need; o.z = cz + (dz / d) * need;
      hit = moved = true;
    }
    if (!hit) break;
  }
  return moved;
}

// How high the floor is at (x, z). steps: [[x, z, hx, hz, yaw, y]] - flat boxes lying on the floor (the plates,
// the steps up to the cockpit, its deck): the highest of those he stands on; 0 on the bare floor.
export function shipHeight(x, z, steps) {
  let y = 0;
  for (const [sx, sz, hx, hz, yaw, top] of steps) {
    if (top <= y) continue;
    const dx = x - sx, dz = z - sz, c = Math.cos(yaw), s = Math.sin(yaw);
    const lx = dx * c - dz * s, lz = dx * s + dz * c; // (into the box's own directions)
    if (Math.abs(lx) <= hx && Math.abs(lz) <= hz) y = top;
  }
  return y;
}

// The spot he is near: the id of the nearest of `spots` ({ id: { at: [x, z], near (m) } }) within its own
// reach that works now (open(id)), or null.
export function spotNear(p, spots, open = () => true) {
  let best = null, bd = Infinity;
  for (const [id, s] of Object.entries(spots)) {
    if (!open(id)) continue;
    const d = Math.hypot(p.x - s.at[0], p.z - s.at[1]);
    if (d <= s.near && d < bd) { bd = d; best = id; }
  }
  return best;
}
