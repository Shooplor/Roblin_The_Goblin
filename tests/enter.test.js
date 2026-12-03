// The splash's fly-in (src/game/enter.js): the flight, the black at the window, the slow opening.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flyAt } from '../src/game/enter.js';
import { CONFIG } from '../src/config.js';

const Z = CONFIG.splash.enter, D = 120;

test('before the press nothing has moved', () => {
  assert.deepEqual(flyAt(null, Z, D), { e: 0, look: 0, menu: 1, dark: 0, music: 0, inside: false, over: false });
});

test('the camera only ever goes forward, and arrives', () => {
  let last = -1;
  for (let z = 0; z <= Z.time + 0.001; z += Z.time / 200) { const f = flyAt(z, Z, D); assert.ok(f.e >= last, `back at ${z}`); last = f.e; }
  assert.equal(flyAt(Z.time, Z, D).e, 1);
});

test('the title and the button are gone early in the flight', () => {
  assert.equal(flyAt(Z.menuOut, Z, D).menu, 0);
  assert.ok(Z.menuOut < Z.time / 2);
});

test('it is light on the way, and black before the camera is through the window', () => {
  const at = (left) => { for (let z = 0; z <= Z.time; z += 0.002) { const f = flyAt(z, Z, D); if ((1 - f.e) * D <= left) return f; } return flyAt(Z.time, Z, D); };
  assert.equal(at(Z.darkFrom + 5).dark, 0, 'still light well before the window');
  assert.ok(at(Z.darkBy).dark > 0.99, 'black at the pane');
  assert.equal(flyAt(Z.time, Z, D).dark, 1);
});

test('the inside is put up under the black, never in the light', () => {
  for (let z = 0; z < Z.time + Z.hold + Z.open + 1; z += 0.01) { const f = flyAt(z, Z, D); if (!f.inside) assert.ok(z < Z.time); else if (z <= Z.time + Z.hold) assert.equal(f.dark, 1); }
});

test('the black lifts gradually, not at once (the designer, 2026-12-03)', () => {
  const o0 = Z.time + Z.hold;
  assert.ok(Z.open >= 0.8, 'the opening takes its time');
  let last = 1;
  for (let k = 1; k <= 20; k++) { const d = flyAt(o0 + (Z.open * k) / 20, Z, D).dark; assert.ok(d <= last && last - d < 0.2, `a jump at step ${k}`); last = d; }
  assert.equal(last, 0);
  assert.equal(flyAt(o0 + Z.open, Z, D).over, true);
  assert.equal(flyAt(o0 + Z.open - 0.05, Z, D).over, false);
});

test('the music comes nearer with the ship', () => {
  assert.equal(flyAt(0, Z, D).music, 0);
  assert.equal(flyAt(Z.time, Z, D).music, 1);
});
