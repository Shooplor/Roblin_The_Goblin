// THE UPGRADE CARDS AFTER A WAVE (the designer, 2026-12-03: "the upgrade cards that will come on the screen after
// every wave ... these cards should come out of some box"; "Yes, placeholders"): a crate opens, three cards come
// out of it, one is chosen, and what it gives lasts for this run. Pure and tested (tests/draft.test.js): no DOM,
// no three.js. WHICH CARDS THERE ARE AND WHAT THEY DO ARE PLACEHOLDERS (the concept's three): CONFIG.draft.
//
// States and the ways between them:
//   none    -> opening   (openDraft: a wave is survived and more come - the fight stands still from here)
//   opening -> choose    (the crate has opened and the cards are in their row - 'ready')
//   choose  -> picked    (draftDo 'pick': the card in focus, or the one named)
//   picked  -> away      (the chosen one has had its moment; everything goes)
//   away    -> none      ('done': the fight goes on)
//
//   D: { state, t (s in this state), cards: [id] (as offered, left to right), focus (which is pointed at, -1:
//        none), picked (-1: none yet), taken: { id: how many times this run } }
//   C: CONFIG.draft

export function createDraft() {
  return { state: 'none', t: 0, cards: [], focus: -1, picked: -1, taken: {} };
}

// the offer: every card of C.offer, in its order (placeholders: the same three every time)
export function openDraft(D, C) {
  if (D.state !== 'none') return false;
  D.state = 'opening'; D.t = 0; D.cards = [...C.offer]; D.focus = -1; D.picked = -1;
  return true;
}

// What the player does while the cards wait: 'point' at card i (-1: at none - the mouse), 'turn' to the last
// (-1) or the next (1) one (the keys, the controller; from none: the middle one), 'pick' (card i, or the one in
// focus). Returns true if it did something.
export function draftDo(D, what, arg) {
  if (D.state !== 'choose') return false;
  const n = D.cards.length;
  if (what === 'point') {
    if (arg === D.focus || arg < -1 || arg >= n) return false;
    D.focus = arg;
    return true;
  }
  if (what === 'turn') {
    const to = D.focus < 0 ? Math.floor(n / 2) : D.focus + arg;
    if (to < 0 || to >= n) return false;
    D.focus = to;
    return true;
  }
  if (what === 'pick') {
    const i = arg ?? D.focus;
    if (!(i >= 0 && i < n)) return false;
    D.picked = D.focus = i; D.state = 'picked'; D.t = 0;
    D.taken[D.cards[i]] = (D.taken[D.cards[i]] || 0) + 1;
    return true;
  }
  return false;
}

// how long the opening takes: the crate comes, opens, the cards fly into their row
export const openTime = (C) => C.time.come + C.time.release;

// A step of dt seconds. Returns what happened: [{ what: 'ready' } | { what: 'away' } | { what: 'done', id }].
export function stepDraft(D, dt, C) {
  const events = [];
  if (D.state === 'none' || D.state === 'choose') return events;
  D.t += dt;
  if (D.state === 'opening' && D.t >= openTime(C)) { D.state = 'choose'; D.t = 0; events.push({ what: 'ready' }); }
  else if (D.state === 'picked' && D.t >= C.time.picked) { D.state = 'away'; D.t = 0; events.push({ what: 'away' }); }
  else if (D.state === 'away' && D.t >= C.time.away) { D.state = 'none'; D.t = 0; events.push({ what: 'done', id: D.cards[D.picked] }); }
  return events;
}

// What the cards taken this run add up to: { gun: his shots' damage times (1 + gun) - each card of it adds;
// hurt: a blow on him times this - each card of it takes its share off what is left }
export function draftMods(taken, C) {
  const m = { gun: 0, hurt: 1 };
  for (const [id, n] of Object.entries(taken || {})) {
    const k = C.cards[id]?.mods;
    if (!k) continue;
    if (k.gun) m.gun += k.gun * n;
    if (k.guard) m.hurt *= (1 - k.guard) ** n;
  }
  return m;
}
