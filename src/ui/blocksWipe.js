// The screen transition (the designer, 2026-11-28: "01 Blocks", of thirteen mocked up -
// tools/transition-mock.html): going into a battle and coming back to the HQ, the screen darkens and
// breaks into blocks as the popups' veil does, black squares sweep over it from the top left corner, the
// words say what is happening ("DEPLOYING"), and the squares sweep away again from the same corner,
// the new screen sharpening out of blocks. The switch happens under the black: the screen behind it is
// only uncovered once it has been drawn a few frames (nothing half-built is seen). Numbers:
// CONFIG.look.wipe. A 2D canvas over everything but the cursor; it holds the mouse while it is up.
import { CONFIG } from '../config.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (t, a, b) => clamp((t - a) / (b - a));
const easeIn = (x) => x * x * x, easeOut = (x) => 1 - (1 - x) ** 3;

export class BlocksWipe {
  constructor() {
    this.cv = document.createElement('canvas');
    this.cv.id = 'wipe';
    this.cv.hidden = true;
    document.getElementById('game').append(this.cv);
    this.cx = this.cv.getContext('2d');
    this.state = 'off'; // off -> close -> hold -> open -> off
  }
  get on() { return this.state !== 'off'; }
  // Starts it: `swap()` runs once the screen is black; `text` / `sub` are the words on the black.
  run(swap, text, sub = '') {
    if (this.on) return false;
    const W = CONFIG.look.wipe;
    this.swap = swap; this.text = text; this.sub = sub;
    this.state = 'close'; this.t = 0; this.frames = 0;
    // each square's place in the sweep: its diagonal and a little chance (a seeded pattern, the same each time)
    let a = 7 >>> 0;
    this.rand = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    this.jit = Array.from({ length: 4096 }, this.rand);
    this.cv.hidden = false;
    this.W = W;
    return true;
  }
  // Each frame: what the world and the menus behind should be in - blocks of `block` px (0: sharp), darkened by `dim`
  update(dt) {
    if (!this.on) return { block: 0, dim: 0 };
    const W = this.W;
    this.t += dt;
    let out = { block: 0, dim: 0 };
    if (this.state === 'close') {
      const v = easeIn(span(this.t, 0, W.pixel));
      out = { block: 1 + v * (W.block - 1), dim: v * W.dim };
      this.draw(span(this.t, W.sweepAt, W.close), true);
      if (this.t >= W.close) {
        this.state = 'hold'; this.t = 0; this.frames = 0;
        try { this.swap?.(); } catch (e) { console.error(e); }
        this.swap = null;
      }
    } else if (this.state === 'hold') {
      this.frames++;
      out = { block: W.block, dim: W.dim };
      this.draw(1, true);
      // (the new screen drawn a few frames under the black before it is uncovered: anything made at the
      // swap - shaders, a model's first draw - is done in the dark)
      if (this.t >= W.hold && this.frames >= W.frames) { this.state = 'open'; this.t = 0; }
    } else {
      const v = easeOut(span(this.t, W.sweepAt * 0.25, W.open));
      out = { block: 1 + (1 - v) * (W.block - 1), dim: (1 - v) * W.dim };
      this.draw(span(this.t, 0, W.open - W.sweepAt * 0.2), false);
      if (this.t >= W.open) { this.state = 'off'; this.cv.hidden = true; out = { block: 0, dim: 0 }; }
    }
    return out;
  }
  // The squares: p 0..1 across the sweep, each popping in (closing) or shrinking out (opening) from its middle;
  // the words on the black between.
  draw(p, closing) {
    const cv = this.cv, cx = this.cx, r = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(window.innerWidth * r), h = Math.round(window.innerHeight * r);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    cx.clearRect(0, 0, w, h);
    const tile = Math.ceil(w / this.W.across), cols = Math.ceil(w / tile), rows = Math.ceil(h / tile), pop = this.W.pop;
    cx.fillStyle = this.W.ink;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const d = (x + y) / Math.max(1, cols + rows - 2) * (1 - pop - this.W.jitter) + this.jit[(y * cols + x) % 4096] * this.W.jitter;
      let s = clamp((p - d) / pop);
      s = closing ? easeOut(s) : 1 - easeIn(s);
      if (s <= 0) continue;
      const k = Math.ceil(tile * s) + 1;
      cx.fillRect(Math.floor(x * tile + (tile - k) / 2), Math.floor(y * tile + (tile - k) / 2), k, k);
    }
    // the words, faded in on the black and out before it opens
    const W = this.W;
    const a = this.state === 'close' ? span(this.t, W.close - W.words, W.close) : this.state === 'hold' ? 1 : 1 - span(this.t, 0, W.words);
    if (a > 0 && this.text) {
      const u = Math.min(w / 1920, h / 1080);
      cx.save(); cx.globalAlpha = a; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.font = `${Math.round(W.size * u)}px "Black Ops One"`; cx.fillStyle = W.colour; cx.fillText(this.text, w / 2, h / 2 - W.size * u * 0.2);
      if (this.sub) { cx.font = `${Math.round(W.sub * u)}px "Jersey 10"`; cx.fillStyle = W.subColour; cx.fillText(this.sub, w / 2, h / 2 + W.size * u * 0.75); }
      cx.restore();
    }
  }
}
