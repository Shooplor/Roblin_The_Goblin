// Keyboard + mouse + controller -> abstract actions. All key bindings live in BINDINGS so controls can be
// remapped in one place. (The controls are a FIRST GUESS until the designer sets them: docs/concept.md.)
//
// Twin stick: one hand moves (W A S D / the arrows / the left stick), the other aims (the mouse on the
// picture / the right stick). The mouse is a pointer and is never captured. Read where a button went
// down / came up from downAt / upAt, taken from the event itself (a fast drag once started late when
// read at frame time).
//
// Controllers (a PS5 DualSense, or any the browser knows): read each frame in poll(). Their buttons are
// the codes 'Pad' + the button's number in the browser's standard layout (DualSense: 0 X, 1 O, 2 square,
// 3 triangle, 4 L1, 5 R1, 6 L2, 7 R2, 9 Options, 12-15 the arrows).
import { stickPush } from '../game/gait.js';

export const BINDINGS = {
  // moving the player, along the screen's own directions (up always goes up the picture)
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  // the gun, HELD: the left mouse button, or R2. The melee swing, PRESSED: the right mouse button,
  // Space, or R1 (FIRST GUESSES)
  fire: ['Mouse0', 'Pad7'],
  melee: ['Mouse2', 'Space', 'Pad5'],
  pause: ['Escape', 'KeyP', 'Pad9'], // (Options)
  padPlay: ['Pad0', 'Pad9', 'KeyE'], // X or Options on the start panel: into the ship (E too: it is on ENTER SHIP's sign)
  // in the ship: E / Square works the spot he stands at; Esc / O goes back out of what is open; the planet is
  // picked with the mouse, or X / Square (the designer, 2026-12-03: Square is the controller's E)
  use: ['KeyE', 'Pad2'],
  back: ['Escape', 'KeyQ', 'Pad1'], // (Q: the red Q on the ship's boxes)
  pick: ['Mouse0', 'Pad0', 'Pad2', 'Enter'],
  // the planets, one at a time: the last / the next (the designer, 2026-12-03: "A and D prompts"; the controller's arrows)
  prev: ['KeyA', 'ArrowLeft', 'Pad14'], next: ['KeyD', 'ArrowRight', 'Pad15'],
  toggleUi: ['KeyU'], // the UI off and on (for pictures)
  stopMotion: ['KeyT'], // Roblin's model in stop-motion or smooth (CONFIG.player.view.stop)

};

export class Input {
  constructor(element) {
    this.el = element;
    this.down = new Set();
    this.pressed = new Set();  // went down this frame
    this.released = new Set(); // went up this frame
    // where the cursor is on the picture: x -1 (left edge) .. 1 (right), y -1 (bottom) .. 1 (top);
    // px, py: the same in page pixels; inside: false while it is off the page; moved: it moved this frame
    this.cursor = { x: 0, y: 0, px: 0, py: 0, inside: false, moved: false };
    this.wheel = 0; // wheel notches this frame (positive = towards you / zoom out)
    this.downAt = {};
    this.upAt = {};
    this.pads = []; // the controllers plugged in, in the order they came
    this.padDown = new Set(); // the pad buttons held last frame
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      this.down.add(e.code);
      this.pressed.add(e.code);
    });
    window.addEventListener('keyup', (e) => { this.down.delete(e.code); });
    window.addEventListener('blur', () => { this.down.clear(); this.cursor.inside = false; });
    // a press anywhere on the page - but not on the menus' own buttons and sliders (clicks were lost to
    // them on an earlier game)
    window.addEventListener('pointerdown', (e) => {
      if (e.target instanceof Element && e.target.closest('.modal, button, input, label, select')) return;
      this.moveCursor(e);
      const code = 'Mouse' + e.button;
      this.downAt[code] = { x: e.clientX, y: e.clientY };
      this.down.add(code);
      this.pressed.add(code);
    });
    window.addEventListener('pointerup', (e) => { const code = 'Mouse' + e.button; this.upAt[code] = { x: e.clientX, y: e.clientY }; if (this.down.delete(code)) this.released.add(code); });
    window.addEventListener('pointercancel', () => { if (this.down.delete('Mouse0')) this.released.add('Mouse0'); });
    element.addEventListener('contextmenu', (e) => e.preventDefault()); // (no browser menu on a right click)
    element.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
    element.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel += Math.sign(e.deltaY); }, { passive: false });
    document.addEventListener('pointermove', (e) => this.moveCursor(e));
    document.addEventListener('mouseleave', () => { this.cursor.inside = false; });
  }

  moveCursor(e) {
    const r = this.el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.cursor.px = e.clientX;
    this.cursor.py = e.clientY;
    this.cursor.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.cursor.y = 1 - ((e.clientY - r.top) / r.height) * 2;
    this.cursor.inside = Math.abs(this.cursor.x) <= 1 && Math.abs(this.cursor.y) <= 1;
    this.cursor.moved = true;
  }

  // The controllers, read once a frame before the game looks at them: their buttons go in with the keys
  poll() {
    const all = typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()].filter((g) => g && g.connected) : [];
    this.pads = all.sort((a, b) => a.index - b.index);
    const now = new Set();
    for (const g of this.pads) g.buttons.forEach((b, i) => { if (b.pressed) now.add('Pad' + i); });
    for (const c of now) if (!this.padDown.has(c)) { this.down.add(c); this.pressed.add(c); }
    for (const c of this.padDown) if (!now.has(c)) { this.down.delete(c); this.released.add(c); }
    this.padDown = now;
  }

  // Where the player is pushing: [x, y], -1..1 (right, up the screen), its length the push 0..1.
  // The keys and the controller's arrows are a full push; the left stick is as far as the thumb goes,
  // less its dead zone. Whichever pushes further wins.
  stick(dead) {
    let x = this.axis('left', 'right'), y = this.axis('down', 'up');
    const g = this.pads[0];
    if (g) {
      const b = (n) => (g.buttons[n]?.pressed ? 1 : 0);
      const ax = g.axes[0] || 0, ay = -(g.axes[1] || 0), push = stickPush(ax, ay, dead), m = Math.hypot(ax, ay);
      const dx = b(15) - b(14), dy = b(12) - b(13);
      if (dx || dy) { x = dx; y = dy; }
      else if (push > Math.min(1, Math.hypot(x, y))) { x = (ax / m) * push; y = (ay / m) * push; }
    }
    return [x, y];
  }

  // Where the right stick aims: [x, y] (right, up the screen), a unit direction - or null while it
  // rests inside its dead zone (the aim then stays where it was)
  aimStick(dead) {
    const g = this.pads[0];
    if (!g) return null;
    const ax = g.axes[2] || 0, ay = -(g.axes[3] || 0), m = Math.hypot(ax, ay);
    return m > dead ? [ax / m, ay / m] : null;
  }

  is(action) { return BINDINGS[action].some((c) => this.down.has(c)); }
  was(action) { return BINDINGS[action].some((c) => this.pressed.has(c)); }
  ended(action) { return BINDINGS[action].some((c) => this.released.has(c)); }
  // -1, 0 or 1 from a pair of actions
  axis(neg, pos) { return (this.is(pos) ? 1 : 0) - (this.is(neg) ? 1 : 0); }

  endFrame() {
    this.pressed.clear();
    this.released.clear();
    this.wheel = 0;
    this.cursor.moved = false;
  }
}
