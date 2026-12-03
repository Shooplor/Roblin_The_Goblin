// The planet shown at the cockpit's window (the designer, 2026-12-03: "one planet at a time ... A and D prompts
// to select other planets ... on the right the name of the planet with a larger header font and a few sentences
// with a body text"). The planet itself turns in the room, on the left (src/world/shipView.js); this is its
// words on the right and the keys under it: A and D (the controller: its arrows) go to the last and the next,
// E (Square) travels - or it says LOCKED. Every key shown is also a button for the mouse. DOM only
// (src/styles.css: .pcard, .pnav); src/main.js says which planet and whose hands.
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
// a key's cap: its letter for the keyboard, a drawn sign for the controller (.g)
const cap = (letter, sign) => `<span class="key"><b>${letter}</b><i class="g ${sign}"></i></span>`;

export class PlanetCard {
  // into: the hub's own box; list: CONFIG.hub.travel.planets.list; h: { onPrev(), onNext(), onGo(), onHover() }
  constructor(into, list, h) {
    this.list = list; this.i = -1; this.pad = null;
    this.root = el('div', 'planets'); this.root.hidden = true;
    this.card = el('div', 'pcard');
    this.nav = el('div', 'pnav');
    const btn = (cls, html, fn, id) => { const b = el('button', cls, html); b.type = 'button'; b.id = id; b.addEventListener('click', (e) => { e.currentTarget.blur(); fn(); }); b.addEventListener('pointerenter', () => h.onHover?.()); return b; };
    this.prev = btn('pkey', cap('A', 'left'), () => h.onPrev(), 'planetPrev');
    this.count = el('span', 'cnt');
    this.next = btn('pkey', cap('D', 'right'), () => h.onNext(), 'planetNext');
    this.nav.append(this.prev, this.count, this.next);
    this.name = el('h2', 'nm'); this.text = el('p', 'tx');
    this.go = btn('pgo', cap('E', 'square') + '<span>TRAVEL</span>', () => h.onGo(), 'planetGo');
    this.lock = el('div', 'plock', 'LOCKED');
    this.card.append(this.name, this.text, this.go, this.lock);
    this.root.append(this.nav, this.card);
    into.append(this.root);
  }
  get on() { return !this.root.hidden; }
  // planet i is shown; pad: a controller is in his hands (the keys' signs are its own)
  // open: whether a course can be set for it (as the list says, unless the game knows better: a won planet opens the next)
  show(i, pad, open = this.list[i].open) {
    if (pad !== this.pad) { this.pad = pad; this.root.classList.toggle('pad', !!pad); }
    if (i === this.i && this.on) return;
    const P = { ...this.list[i], open }, first = this.i < 0 || !this.on;
    this.i = i; this.root.hidden = false;
    this.name.textContent = P.name; this.text.textContent = P.text;
    this.go.hidden = !P.open; this.lock.hidden = !!P.open;
    this.card.classList.toggle('locked', !P.open);
    this.count.textContent = `${i + 1} / ${this.list.length}`;
    this.prev.classList.toggle('off', i === 0); this.next.classList.toggle('off', i === this.list.length - 1);
    // (the words come in anew with each planet)
    this.card.classList.remove('in'); void this.card.offsetWidth; this.card.classList.add('in');
    if (first) { this.nav.classList.remove('in'); void this.nav.offsetWidth; this.nav.classList.add('in'); }
  }
  hide() { if (!this.on) return; this.root.hidden = true; this.i = -1; }
  // a key was used: its cap presses in (which: 'prev' | 'next' | 'go'); no: it could not be done - it shakes
  press(which, no = false) {
    const b = this[which]; if (!b) return;
    const c = no ? 'no' : 'hit';
    b.classList.remove('hit', 'no'); void b.offsetWidth; b.classList.add(c);
  }
}
