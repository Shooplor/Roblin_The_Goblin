// What happens to the WHOLE picture (the designer, 2026-12-03), over the game and under the menus:
//   tv(k)     - "a sudden 2D effect of old TV turning off and then again old TV turning on": the picture falls
//               to a bright line, the line to a dot, the dot goes out (k: 0 the picture whole .. 1 dark);
//   lids(k)   - "a first person eye-lids closing effect that turns the whole screen black" (k: 0 open .. 1 shut);
//   flash()   - a flash of colour over everything (the teleport's green);
//   wave()    - "in the top center written WAVE 1".
// DOM and CSS only (src/styles.css: .fx-*, .wave). src/main.js drives tv and lids from the game's own clock, so
// they stand still under a pause and step with the tests' film clock.
const el = (cls, into) => { const e = document.createElement('div'); e.className = cls; into.append(e); return e; };
const ease = (t) => t * t * (3 - 2 * t);

export class ScreenFx {
  // canvas: the game's picture; hud: the box over the game the wave's words go in; W: CONFIG.wave
  constructor(canvas, hud, W) {
    this.canvas = canvas;
    const game = canvas.parentElement;
    this.line = el('fx-tvline', game);
    this.eye = el('fx-lids', game);
    this.glow = el('fx-flash', game);
    this.words = el('wave', hud);
    this.words.style.setProperty('--pop', W.pop + 's');
    this.k = 0; this.lid = 0; this.f = 0; this.fade = 1; this.fps = 0; this.age = 0; // (fps: the flash dies in so many poses a second; 0: smoothly)
  }
  get state() { return { tv: this.k, lids: this.lid, flash: this.f, wave: this.words.textContent }; } // (the tests)
  tv(k) {
    k = Math.min(1, Math.max(0, k));
    if (k === this.k) return;
    this.k = k;
    const c = this.canvas.style, l = this.line.style;
    if (k <= 0) { c.transform = ''; c.filter = ''; l.opacity = 0; return; }
    // 0 .. 0.55: squashed flat; 0.55 .. 0.9: the line drawn in to a dot; then the dot dies
    const a = ease(Math.min(1, k / 0.55)), b = ease(Math.min(1, Math.max(0, (k - 0.55) / 0.35))), d = Math.min(1, Math.max(0, (k - 0.9) / 0.1));
    const sy = 1 - a * 0.994, sx = 1 - b * 0.985;
    c.transform = k >= 1 ? 'scale(0)' : `scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    c.filter = `brightness(${(1 + a * 2.5).toFixed(2)})`;
    l.opacity = (a > 0.6 ? (1 - d) * Math.min(1, (a - 0.6) / 0.3) : 0).toFixed(3);
    l.transform = `translate(-50%, -50%) scaleX(${Math.max(0.006, sx).toFixed(4)})`;
  }
  lids(k) {
    k = Math.min(1, Math.max(0, k));
    if (k === this.lid) return;
    this.lid = k;
    // what is left open is an eye's shape - widest in the middle, shut at its corners - with soft, dark lashes
    // round it; it narrows to a slit and shuts
    const s = this.eye.style;
    if (k <= 0) { s.opacity = 0; return; }
    s.opacity = 1;
    s.background = k >= 1 ? '#000' : `radial-gradient(ellipse ${(95 - 25 * k).toFixed(1)}% ${(92 * (1 - k)).toFixed(2)}% at 50% 50%, rgba(0,0,0,0) 52%, rgba(0,0,0,${Math.min(1, k * 5).toFixed(3)}) 100%)`;
  }
  // colour: a number (0xrrggbb); a: how strong (0..1); it dies away in `fade` s
  flash(colour, a, fade = 0.45) { this.glow.style.background = '#' + colour.toString(16).padStart(6, '0'); this.f = a; this.fade = fade; this.max = a; this.age = 0; this.glow.style.opacity = a; }
  wave(text) { const w = this.words; w.textContent = text || ''; w.classList.remove('pop'); if (text) { void w.offsetWidth; w.classList.add('pop'); } }
  update(dt) {
    if (this.f <= 0) return;
    this.age += dt;
    this.f = Math.max(0, this.f - (dt * this.max) / this.fade);
    const t = this.fps ? Math.floor(this.age * this.fps + 1e-4) / this.fps : this.age; // (shown as it was at its last pose)
    this.glow.style.opacity = (this.f <= 0 ? 0 : Math.max(0, this.max * (1 - t / this.fade))).toFixed(3);
  }
}
