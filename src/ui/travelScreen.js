// THE TRAVEL SCREEN at the cockpit's window (the designer with the UI session, 2026-12-03, its mockup
// tests/screens/travel-screen/travel-screen-mockup.html; "build the travel screen within the game"): the wacky
// yellow made digital - pixel corners, a green grid, scanlines - PROJECTED ON THE WINDOW, and now and then THE
// SIGNAL DROPS (it flickers, slips sideways under static, comes back). One planet at a time: a small pixel picture
// of it turning on the left, a ring and a marker round it, its name, a box with what is known (Located / No data)
// and E - Travel or E - Scan; A and D (and the pips between them) to the last and the next; a red Q in the upper
// right closes it (Esc does not: it drops the designer out of the whole screen). Scanning tells "Error 064 - Scanner
// malfunctioning" (and Roblin says so: src/main.js). Every key shown is a button for the mouse too.
// SINCE V0.0.0.58 (the designer, on pictures 330-334, "Approved make it in the game"; the mockup
// tests/screens/travel-screen/travel-screen-oval-mockup.html): it FILLS THE GLASS TO ITS EXACT EDGES - the whole
// page, cut to the glass as the camera sees it (place(): src/main.js projects src/ui/travelGlass.data.js) - with
// A THICK BLUE EDGE along it, and now and then ITS PICTURE JUMPS SIDEWAYS (the glass and its edge stay). What is on it
// is laid out on the mockup's picture (1000 x 563 units, the traced glass at half) and scaled onto the glass.
// SINCE V0.0.0.60 THE MODES ARE ON IT TOO (the designer: "do this in the same style as the travel screen since this
// is also part of the same screen"): a planet picked, its page swaps (the signal stutters) for two cards of cut
// paper made digital - STORY and ENDLESS, crooked, riding and rocking, pixel goblin skulls for how hard, a pixel
// padlock on Endless until the Story is won; A and D (or the cursor) bring one forward, E or a click takes it, the
// red Q goes back to the planets (showModes()).
// DOM only (src/styles.css: .tscr); its moving parts are posed 12 times a second (update(dt)), like everything.
import { GLASS } from './travelGlass.data.js';
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const UNIT = 0.5; // (the layout's units: the traced glass's picture at half)
const SIZE = 56; // (the planet's picture, in its own pixels)
const DITHER = [[0, 0.5], [0.75, 0.25]];
const hash = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
const between = ([a, b]) => a + Math.random() * (b - a);
function noise2(x, y) { // (value noise that wraps round the planet every 8)
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash(((a % 8) + 8) % 8, b);
  return (h(xi, yi) * (1 - fx) + h(xi + 1, yi) * fx) * (1 - fy) + (h(xi, yi + 1) * (1 - fx) + h(xi + 1, yi + 1) * fx) * fy;
}
// the box round a list of points: [x0, y0, x1, y1]
const boxOf = (pts) => pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
// PIXEL PICTURES of the screen (one character a pixel; '.' nothing): a GOBLIN'S SKULL - long ears, slanted eyes,
// teeth (the skill point's goblin head as bone: the programmer's) - and the padlock. Half of each is written, the
// other half is its mirror
const mirror = (rows) => rows.map((r) => r + [...r.slice(0, -1)].reverse().join(''));
const SKULL = mirror(['#....####', '##..#####', '.########', '..#######', '...######', '...#oo###', '...##ooo#', '...######', '....##o##', '.....####', '.....#.#.']);
const LOCK = mirror(['..####', '.##...', '.#....', '.#....', '######', '######', '#####k', '####kk', '#####k', '######']);
// a pixel picture as a canvas, one pixel a pixel (shown blown up, pixelated): col - { '#': its colour, top: the
// top row's, o / k: the holes' }, with a dark edge all round
function pixPic(rows, col) {
  const w = rows[0].length, h = rows.length, c = document.createElement('canvas');
  c.width = w + 2; c.height = h + 2;
  const g = c.getContext('2d'), on = (i, j) => (rows[j]?.[i] ?? '.') !== '.';
  g.fillStyle = '#050a07';
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) g.fillRect(i + 1, j + 1, 1, 1);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const ch = rows[j][i]; if (ch === '.') continue;
    g.fillStyle = ch === '#' ? (j === 0 || !on(i, j - 1) ? col.top : col['#']) : col.o; g.fillRect(i + 1, j + 1, 1, 1);
  }
  return c;
}
const SKULLS = { lit: { '#': '#ffd21f', top: '#fff3a0', o: '#0b0b0b' }, off: { '#': '#1f5a43', top: '#2c7a5c', o: '#08221a' } };
const PADLOCK = { '#': '#9a9a8c', top: '#d8d8c8', o: '#0b0b0b' };

const LAID = GLASS.map(([x, y]) => [x * UNIT, y * UNIT]), LAID_BOX = boxOf(LAID); // (the glass in the layout's units)

export class TravelScreen {
  // into: the hub's own box; list: CONFIG.hub.travel.planets.list ({ name, text, at, pix }); K:
  // CONFIG.hub.travel.screen; h: { onPrev(), onNext(), onGo(), onQuit(), onHover() }
  // h also: onFocus(i) (the cursor over a mode's card), onPick(i) (one taken: a click on it, or E - the one in focus)
  constructor(into, list, K, h) {
    this.list = list; this.K = K; this.i = -1; this.pad = null; this.open = false; this.page = ''; this.modesAt = '';
    this.mode = 'off'; // 'off' | 'on' | 'opening' | 'closing' | 'drop' (the signal is dropping)
    this.seq = null; this.n = 0; this.poseT = 0; this.turn = 0; this.next = K.drop.first; this.errT = 0; this.signal = 87;
    this.jolts = null; this.joltIn = K.jolt.first; this.shift = 0; this.placed = ''; this.map = { s: 1, x: 0, y: 0 };
    const root = (this.root = el('div', 'tscr')); root.hidden = true;
    // fade: what the signal's drops dim (the tint, the picture, the blue edge); stage: the layout's 1000 x 563 units
    // laid onto the glass; inner: what jumps and slips sideways in it
    const fade = (this.fade = el('div', 'tfade')), stage = (this.stage = el('div', 'tstage')), inner = (this.inner = el('div', 'tin'));
    const btn = (cls, html, fn, id) => { const b = el('button', cls, html); b.type = 'button'; b.id = id; b.addEventListener('click', (e) => { e.currentTarget.blur(); fn(); }); b.addEventListener('pointerenter', () => h.onHover?.()); return b; };
    inner.append(el('div', 'tgrid'));
    this.head = el('span');
    const head = el('div', 'thead px'); head.append(this.head, el('span', 'blink', '_'));
    inner.append(head);
    this.quit = btn('tkey tq px', '<b>Q</b><i>○</i>', () => h.onQuit(), 'travelQuit');
    this.sig = el('div', 'tsig', 'SIGNAL 87%');
    const pl = el('div', 'tpl');
    this.ring = el('div', 'tring'); this.canvas = el('canvas', 'tball'); this.canvas.width = this.canvas.height = SIZE;
    this.mark = el('div', 'tmark');
    pl.append(this.ring, this.canvas, this.mark);
    this.lead = el('div', 'tlead', '<svg viewBox="0 0 1000 563"><polyline points="381,282 415,282 440,233 466,233"/></svg>');
    const right = el('div', 'tright');
    this.name = el('div', 'tname');
    this.box = el('div', 'tbox');
    this.bh1 = el('span'); this.bh2 = el('span', 'co');
    const bh = el('div', 'tbh'); bh.append(this.bh1, this.bh2);
    this.lore = el('div', 'tlore');
    this.box.append(bh, this.lore);
    this.go = btn('tgo', '<span class="k1 px"><b>E</b><i>□</i></span><span class="k2 px"></span>', () => h.onGo(), 'planetGo');
    this.goTxt = this.go.querySelector('.k2');
    right.append(this.name, this.box, this.go);
    const nav = el('div', 'tnav');
    this.prev = btn('tkey px', '<b>A</b><i>◀</i>', () => h.onPrev(), 'planetPrev');
    this.pips = el('div', 'tpips', list.map(() => '<i></i>').join(''));
    this.nextB = btn('tkey px', '<b>D</b><i>▶</i>', () => h.onNext(), 'planetNext');
    nav.append(this.prev, this.pips, this.nextB);
    this.err = el('div', 'terr px', '<div class="ex">!</div><div><div class="e1">Error 064</div><div class="e2">Scanner malfunctioning</div></div>');
    this.err.hidden = true;
    // (the planets' page, and the modes' page)
    this.pgPlan = el('div', 'tpg plan'); this.pgPlan.append(pl, this.lead, right, nav, this.err);
    this.pgModes = el('div', 'tpg modes');
    this.cards = K.modes.list.map((M, n) => {
      const b = el('button', 'mcard'); b.type = 'button'; b.id = 'mode-' + M.id; b.dataset.mode = M.id;
      const s = el('div', 'mc-s'), inn = el('div', 'mc-in px'), pic = el('div', 'mc-pic px'), sk = el('div', 'mc-sk'), tx = el('div', 'mc-tx');
      pic.append(Object.assign(pixPic(LOCK, PADLOCK), { className: 'mc-lock' }));
      for (let k = 0; k < 3; k++) { const c = el('i', k < M.skulls ? 'lit' : ''); c.append(pixPic(SKULL, SKULLS.lit), pixPic(SKULL, SKULLS.off)); sk.append(c); }
      inn.append(pic, sk, tx);
      s.append(el('div', 'mc-hd', M.name), inn);
      b.append(el('div', 'mc-back'), s);
      // (the cursor over it brings it forward - once it has moved from where it stood as the page came up: a cursor left
      // on E - Travel, where Endless comes up, takes nothing; the browser's own moves after a change do not count)
      b.addEventListener('pointermove', (e) => {
        if (this.page !== 'modes') return;
        if (this.stood && Math.hypot(e.clientX - this.stood[0], e.clientY - this.stood[1]) < 4) return;
        this.stood = null; h.onFocus?.(n);
      });
      b.addEventListener('click', (e) => { e.currentTarget.blur(); h.onPick?.(n); });
      return { b, tx, M };
    });
    const mnav = el('div', 'tnav mnav');
    this.mPrev = btn('tkey px', '<b>A</b><i>◀</i>', () => h.onPrev(), 'modePrev');
    this.mPips = el('div', 'tpips', this.cards.map(() => '<i></i>').join(''));
    this.mNext = btn('tkey px', '<b>D</b><i>▶</i>', () => h.onNext(), 'modeNext');
    mnav.append(this.mPrev, this.mPips, this.mNext);
    this.mGo = btn('tgo mgo', '<span class="k1 px"><b>E</b><i>□</i></span><span class="k2 px"></span>', () => h.onPick?.(), 'modeGo');
    this.mGoTxt = this.mGo.querySelector('.k2');
    this.pgModes.append(...this.cards.map((c) => c.b), mnav, this.mGo);
    inner.append(this.quit, this.sig, this.pgPlan, this.pgModes);
    stage.append(inner);
    this.rim = el('canvas', 'trim');
    fade.append(el('div', 'ttint'), stage, this.rim, el('div', 'tlines'));
    this.stat = el('canvas', 'tstatic'); this.stat.width = 96; this.stat.height = 54;
    root.append(fade, this.stat);
    into.append(root);
    this.g = this.canvas.getContext('2d'); this.sg = this.stat.getContext('2d');
    this.cursor = [-1e4, -1e4]; this.stood = null;
    window.addEventListener('pointermove', (e) => { this.cursor = [e.clientX, e.clientY]; }, true);
  }
  get on() { return this.mode !== 'off'; }
  get state() { return { on: this.on, mode: this.mode, page: this.page, i: this.i, open: this.open, err: !this.err.hidden, signal: this.mode === 'drop' ? null : this.signal, pad: !!this.pad, shift: this.shift, scale: this.map.s }; } // (the tests)
  // where it lies: glass - the traced glass's points as the camera sees them now (page px, in GLASS's order), on a
  // page w x h. The screen is the whole page cut to them; the layout is scaled onto them (its glass on theirs)
  place(glass, w, h) {
    const key = `${w}x${h}:` + glass.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    if (key === this.placed) return;
    this.placed = key;
    const r = this.root.style;
    r.width = `${w}px`; r.height = `${h}px`;
    r.clipPath = `polygon(${glass.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;
    // (the layout's glass onto the page's: as large as it fits, centred on it - the same both ways unless the
    // window is narrower than the room's picture and its camera has stepped back)
    const B = boxOf(glass), L = LAID_BOX, s = Math.min((B[2] - B[0]) / (L[2] - L[0]), (B[3] - B[1]) / (L[3] - L[1]));
    this.map = { s, x: (B[0] + B[2]) / 2 - ((L[0] + L[2]) / 2) * s, y: (B[1] + B[3]) / 2 - ((L[1] + L[3]) / 2) * s };
    this.stage.style.transform = `translate(${this.map.x.toFixed(2)}px, ${this.map.y.toFixed(2)}px) scale(${s.toFixed(5)})`;
    this.edge(glass, w, h);
  }
  // a point of the layout (units) on the page (px)
  toPage(x, y) { const m = this.map; return [m.x + x * m.s, m.y + y * m.s]; }
  // the blue edge, drawn on the glass's own edge (half of each stroke falls outside it, cut away with the rest)
  edge(glass, w, h) {
    const E = this.K.edge, k = (window.devicePixelRatio || 1), c = this.rim, s = this.map.s * k;
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    const g = c.getContext('2d');
    g.lineJoin = 'round';
    const stroke = ([wd, col, blur]) => {
      g.save(); g.strokeStyle = col; g.lineWidth = wd * s; g.shadowColor = col; g.shadowBlur = (blur || 0) * s;
      g.beginPath(); glass.forEach(([x, y], n) => (n ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k))); g.closePath(); g.stroke(); g.restore();
    };
    stroke(E.glow); stroke(E.band); stroke(E.line);
  }
  // planet i is shown; pad: a controller is in his hands (its signs on the keys); open: a course can be set for it
  show(i, pad, open) {
    this.up(pad, 'plan');
    if (i === this.i && open === this.open) return;
    this.i = i; this.open = open; this.hideErr();
    this.head.textContent = 'NAV-COM // DESTINATION';
    const P = this.list[i], N = this.list.length;
    this.root.classList.toggle('no', !open);
    this.name.textContent = P.name;
    this.lore.textContent = P.text || this.K.nothing;
    this.bh1.textContent = P.at ? 'Located' : 'No data'; this.bh2.textContent = P.at || 'X -- · Y --';
    this.root.classList.toggle('found', !!P.at);
    this.goTxt.textContent = open ? 'Travel' : 'Scan';
    this.prev.classList.toggle('off', i === 0); this.nextB.classList.toggle('off', i === N - 1);
    [...this.pips.children].forEach((p, k) => p.classList.toggle('on', k === i));
    this.draw();
  }
  // up, on page ('plan' | 'modes'): it opens if it is off; a page swapped while it is on makes the signal stutter
  up(pad, page) {
    if (pad !== this.pad) { this.pad = pad; this.root.classList.toggle('pad', !!pad); }
    if (this.mode === 'off') { this.root.hidden = false; this.run(this.K.seq.open, 'opening'); this.next = this.K.drop.first; this.joltIn = this.K.jolt.first; }
    else if (page !== this.page && this.page && this.mode !== 'closing') this.run(this.K.seq.short, 'drop');
    if (page === this.page) return;
    this.page = page; this.root.dataset.page = page; this.hideErr(); this.stood = [...this.cursor];
    this.i = -1; this.modesAt = ''; // (whichever page comes, it is filled anew)
  }
  // THE MODES: at - the card in focus; open - can each be taken (Endless: once the Story is won); planet - its name
  showModes(at, pad, open, planet) {
    this.up(pad, 'modes');
    const key = `${at}|${open.join()}|${planet}`;
    if (key === this.modesAt) return;
    this.modesAt = key;
    this.head.textContent = `NAV-COM // ${planet} // MODE`;
    this.cards.forEach(({ b, tx, M }, n) => {
      b.classList.toggle('on', n === at); b.classList.toggle('locked', !open[n]);
      tx.innerHTML = open[n] ? M.text : `<p class="lk">${M.locked}</p>`;
    });
    this.mPrev.classList.toggle('off', at === 0); this.mNext.classList.toggle('off', at === this.cards.length - 1);
    [...this.mPips.children].forEach((p, k) => p.classList.toggle('on', k === at));
    this.mGo.classList.toggle('locked', !open[at]); this.mGoTxt.textContent = open[at] ? 'Choose' : 'Locked';
  }
  // gone at once (the ship is left); close(): the signal goes, then it is gone
  hide() { this.root.hidden = true; this.mode = 'off'; this.i = -1; this.page = ''; this.modesAt = ''; this.hideErr(); this.stat.style.opacity = 0; this.jolts = null; this.slide(0); }
  close() { if (this.mode === 'off' || this.mode === 'closing') return; this.hideErr(); this.run(this.K.seq.close, 'closing'); }
  // a key was used: it presses in (which: 'prev' | 'next' | 'go' | 'quit' | 'card': the mode in focus); no: it could not be done - it shakes
  press(which, no = false) {
    const M = this.page === 'modes', b = { prev: M ? this.mPrev : this.prev, next: M ? this.mNext : this.nextB, go: M ? this.mGo : this.go, quit: this.quit, card: M && this.cards.find((c) => c.b.classList.contains('on'))?.b }[which]; if (!b) return;
    b.classList.remove('hit', 'no'); void b.offsetWidth; b.classList.add(no ? 'no' : 'hit');
  }
  // E on a planet that cannot be travelled to: the scanner fails (and the signal stutters)
  scan() {
    this.err.hidden = false; this.err.classList.remove('in'); void this.err.offsetWidth; this.err.classList.add('in');
    this.errT = this.K.error; if (this.mode === 'on') this.run(this.K.seq.short, 'drop');
  }
  hideErr() { this.err.hidden = true; this.errT = 0; }
  // the picture in it put x units sideways (the glass and the blue edge stay)
  slide(x) { this.shift = x; this.inner.style.transform = x ? `translateX(${x}px)` : ''; }
  // the signal: one look a pose (opacity of the screen, 0..1) - while it runs the screen slips and is under static
  run(seq, mode) { this.seq = seq; this.n = 0; this.mode = mode; this.jolts = null; if (mode !== 'closing') this.sig.textContent = 'SIGNAL --'; this.root.classList.add('lost'); }
  // dt: seconds. Posed fps times a second (the planet turning, the signal's drops, the jolts); fps 0: every frame
  update(dt, fps = 12) {
    if (this.mode === 'off') return;
    if (this.errT > 0 && (this.errT -= dt) <= 0) this.hideErr();
    this.poseT += dt;
    if (fps && this.poseT < 1 / fps - 1e-6) return;
    const step = this.poseT; this.poseT = 0;
    this.turn += step * this.K.spin; this.draw();
    if (this.seq) {
      if (this.n < this.seq.length) {
        const o = this.seq[this.n++];
        this.fade.style.opacity = o; this.slide(Math.round((Math.random() - 0.5) * this.K.slip));
        this.noiseNow(); this.stat.style.opacity = o < 1 ? 0.25 + (1 - o) * 0.35 : 0;
        return;
      }
      this.seq = null; this.slide(0); this.stat.style.opacity = 0; this.root.classList.remove('lost');
      if (this.mode === 'closing') { this.hide(); return; }
      this.fade.style.opacity = 1; this.mode = 'on';
      this.signal = Math.round(this.K.signal[0] + Math.random() * (this.K.signal[1] - this.K.signal[0])); this.sig.textContent = `SIGNAL ${this.signal}%`;
      this.next = between(this.K.drop.every);
      return;
    }
    // now and then its picture jumps sideways, a pose at a time, and settles (the glass and its edge stay)
    if (this.jolts) { this.slide(this.jolts.shift()); if (!this.jolts.length) this.jolts = null; }
    else if ((this.joltIn -= step) <= 0) {
      const J = this.K.jolt, a = between(J.size) * (Math.random() < 0.5 ? -1 : 1);
      this.jolts = (Math.random() < J.back ? [a, -a * 0.6, a * 0.3, 0] : [a, a * 0.4, 0]).map(Math.round);
      this.slide(this.jolts.shift()); this.joltIn = between(J.every);
    }
    // now and then the signal drops: mostly a short stutter, sometimes it is gone for a moment
    if ((this.next -= step) <= 0) this.run(Math.random() < this.K.drop.long ? this.K.seq.long : this.K.seq.short, 'drop');
  }
  noiseNow() {
    const im = this.sg.createImageData(96, 54), d = im.data;
    for (let n = 0; n < d.length; n += 4) { const v = Math.random(); d[n] = v * 160; d[n + 1] = v * 255; d[n + 2] = v * 190; d[n + 3] = Math.random() < 0.45 ? 255 * v : 0; }
    this.sg.putImageData(im, 0, 0);
  }
  // the planet, in four colours and a dither, lit from the upper left, turning (its own surface from its number)
  draw() {
    const P = this.list[this.i]; if (!P) return;
    const c = P.pix, g = this.g, i = this.i;
    g.clearRect(0, 0, SIZE, SIZE);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const nx = ((x + 0.5) / SIZE) * 2 - 1, ny = ((y + 0.5) / SIZE) * 2 - 1, rr = nx * nx + ny * ny;
      if (rr > 1) continue;
      const nz = Math.sqrt(1 - rr), lon = (Math.atan2(nx, nz) / Math.PI) * 4 + this.turn + i * 3, lat = ny * 3 + 3 + i * 5;
      const v = noise2(lon, lat) * 0.6 + noise2(lon * 2, lat * 2 + 9) * 0.4, li = Math.max(0, -nx * 0.55 - ny * 0.5 + nz * 0.67);
      const s = li * (0.55 + v * 0.7) + (DITHER[y & 1][x & 1] - 0.4) * 0.16;
      g.fillStyle = c[s < 0.22 ? 0 : s < 0.48 ? 1 : s < 0.78 ? 2 : 3]; g.fillRect(x, y, 1, 1);
    }
  }
}
