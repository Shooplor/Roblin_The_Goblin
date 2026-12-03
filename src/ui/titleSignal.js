// The splash's name as a picture coming in over a bad line (the designer, 2026-12-03: "animated like written
// through static and like loosing signal from time to time and with some glitches, but not too much"):
//   - it is WRITTEN in from left to right, first line then second, static running ahead of the letters and
//     settling into them;
//   - then it stands, a faint static alive inside its letters;
//   - now and then a GLITCH (a band or two of it jumps sideways for a few poses, its colours apart) or the SIGNAL
//     GOES (it dims and flickers, fills with static, and is written in again, quickly).
// It moves in poses (T.fps a second), as everything in the game does. DOM and CSS only: this sets CSS variables
// on the title each pose; .sp-title in src/styles.css draws them. On the wall clock (a menu's, not the game's).
// T: CONFIG.splash.title.
//
// The title's make (built by line()): each line is  <span> <b class="tx">TEXT</b> <i class="st" data-text> <i
// class="gl" data-text> </span> - the letters, the static inside them, the band that jumps.

export function line(cls, text) {
  const s = document.createElement('span'); s.className = cls;
  const tx = document.createElement('b'); tx.className = 'tx'; tx.textContent = text;
  const st = document.createElement('i'); st.className = 'st'; st.dataset.text = text; st.setAttribute('aria-hidden', 'true');
  const gl = document.createElement('i'); gl.className = 'gl'; gl.dataset.text = text; gl.setAttribute('aria-hidden', 'true');
  s.append(tx, st, gl);
  return s;
}

// a square of grey static as a picture (for the letters' insides)
function noise(n = 96) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d'), d = x.createImageData(n, n);
  let seed = 12345;
  for (let i = 0; i < d.data.length; i += 4) { seed = (seed * 1664525 + 1013904223) >>> 0; const v = 60 + ((seed >>> 16) & 0xff) * 0.76; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0);
  return c.toDataURL();
}

export class TitleSignal {
  // title: the <h1>; lines: its two spans (made by line()); shown(): is the title on the screen now
  constructor(title, lines, T, shown) {
    this.el = title; this.lines = lines; this.T = T; this.shown = shown;
    this.seed = 20261203; this.pose = -1; this.t = 0; this.last = 0;
    this.state = { phase: 'intro', glitches: 0, losses: 0, writes: 0, poses: 0 };
    title.style.setProperty('--noise', `url(${noise()})`);
    this.write();
    const tick = (now) => { requestAnimationFrame(tick); const dt = Math.min(0.1, (now - (this.last || now)) / 1000); this.last = now; if (this.shown()) this.update(dt); };
    requestAnimationFrame(tick);
  }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  between([a, b]) { return a + (b - a) * this.rnd(); }
  // it is written in from the start (the splash has just come up)
  write(quick = false) {
    this.ev = { what: 'write', t: 0, time: quick ? this.T.rewrite : this.T.intro };
    this.state.phase = quick ? 'rewrite' : 'intro'; this.state.writes++;
    this.next = this.between(this.T.every);
    this.draw();
  }
  update(dt) {
    this.t += dt;
    const pose = Math.floor(this.t * this.T.fps);
    if (pose === this.pose) return;
    const step = (pose - this.pose) / this.T.fps; this.pose = pose; this.state.poses++;
    const T = this.T;
    if (this.ev) {
      this.ev.t += step;
      if (this.ev.t >= this.ev.time) { const was = this.ev.what; this.ev = null; this.state.phase = 'steady'; if (was === 'loss') { this.write(true); return; } }
    } else {
      this.next -= step;
      if (this.next <= 0) {
        const loss = this.rnd() < T.loss.share;
        this.ev = { what: loss ? 'loss' : 'glitch', t: 0, time: Math.round(this.between(loss ? T.loss.poses : T.glitch.poses)) / T.fps };
        this.state.phase = this.ev.what; this.state[loss ? 'losses' : 'glitches']++;
        this.next = this.between(T.every);
      }
    }
    this.draw();
  }
  // this pose's picture: the variables .sp-title reads
  draw() {
    const T = this.T, ev = this.ev, S = this.el.style, set = (k, v) => S.setProperty(k, v);
    let stat = T.static * (0.6 + 0.8 * this.rnd()), sig = 1, jx = 0;
    const hid = [0, 0], band = [null, null];
    if (ev?.what === 'write') {
      // the first line over the first 60 % of the time, the second over the last 55 %; static runs ahead
      const u = ev.t / ev.time;
      hid[0] = 100 * (1 - Math.min(1, u / 0.6)); hid[1] = 100 * (1 - Math.min(1, Math.max(0, (u - 0.45) / 0.55)));
      stat = Math.max(stat, T.writing * (1 - u * u));
      sig = 0.75 + 0.25 * this.rnd();
    } else if (ev?.what === 'glitch') {
      // a band of one line (now and then of both) jumps sideways, its colours apart
      const both = this.rnd() < 0.3, which = this.rnd() < 0.5 ? 0 : 1;
      for (const k of [0, 1]) if (both || k === which) { const a = 10 + 55 * this.rnd(); band[k] = [a, a + 14 + 22 * this.rnd(), (this.rnd() < 0.5 ? -1 : 1) * T.glitch.shift * (0.4 + 0.6 * this.rnd())]; }
      jx = (this.rnd() - 0.5) * T.glitch.shift * 0.25; stat = T.static * 2.5;
    } else if (ev?.what === 'loss') {
      // the signal goes: it dims and flickers and fills with static, worse towards the end
      const u = ev.t / ev.time;
      sig = T.loss.dim[0] + (T.loss.dim[1] - T.loss.dim[0]) * this.rnd() * (1 - 0.6 * u);
      stat = T.loss.static * (0.6 + 0.4 * this.rnd());
      jx = (this.rnd() - 0.5) * T.glitch.shift * 0.5;
      if (this.rnd() < 0.4) { const k = this.rnd() < 0.5 ? 0 : 1, a = 80 * this.rnd(); band[k] = [a, a + 12, (this.rnd() - 0.5) * 2 * T.glitch.shift]; }
    }
    set('--sig', sig.toFixed(3)); set('--jx', jx.toFixed(2));
    set('--nx', Math.floor(this.rnd() * 96) + 'px'); set('--ny', Math.floor(this.rnd() * 96) + 'px');
    this.lines.forEach((l, k) => {
      const L = l.style;
      L.setProperty('--hid', hid[k].toFixed(1) + '%');
      L.setProperty('--hidS', Math.max(0, hid[k] - T.lead).toFixed(1) + '%'); // (the static is `lead` % ahead of the letters)
      L.setProperty('--static', (hid[k] >= 100 ? 0 : stat).toFixed(3));
      const b = band[k];
      L.setProperty('--gon', b ? '1' : '0');
      if (b) { L.setProperty('--g0', b[0].toFixed(1) + '%'); L.setProperty('--g1', (100 - b[1]).toFixed(1) + '%'); L.setProperty('--gx', b[2].toFixed(2)); }
    });
    this.state.sig = sig; this.state.static = stat; this.state.hid = hid.slice(); this.state.band = band.some(Boolean);
  }
}
