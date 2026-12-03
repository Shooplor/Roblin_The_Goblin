// ROBLIN'S BLOOD ON THE SCREEN (the designer, 2026-12-03: "some blue blood stains on it the more the character
// gets hurt"). One picture the size of the screen's shape, see-through where there is none; each blow paints more
// stains into it - bigger and nearer the middle the worse he is hurt - and the look's pass lays it over the game
// (src/render/looks.js: on the glass, under the screen's lines). Painted on a 2D canvas: a ragged blot, darker at
// its rim, a wet light on it, drops flung out of it, a run or two down the glass. Made at boot, never in play; a
// blow only paints into it. Its own seeded dice (the same stains every run).
//   B: CONFIG.blood
import * as THREE from 'three';
import { createRng } from '../core/rng.js';

const css = (hex, a = 1) => `rgba(${(hex >> 16) & 255}, ${(hex >> 8) & 255}, ${hex & 255}, ${a})`;

export function buildScreenBlood(B) {
  const canvas = document.createElement('canvas');
  canvas.width = B.size[0]; canvas.height = B.size[1];
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter;
  let rng = createRng(B.seed), stains = 0;

  // a ragged closed shape round (x, y): n points, each r times a number from `rag`
  const blot = (x, y, r, n, rag, sx = 1, sy = 1, turn = 0) => {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = turn + (i / n) * Math.PI * 2, k = r * rng.range(rag[0], rag[1]); pts.push([x + Math.cos(a) * k * sx, y + Math.sin(a) * k * sy]); }
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const p = pts[i % n], q = pts[(i + 1) % n], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      if (i === 0) g.moveTo(mx, my); else g.quadraticCurveTo(p[0], p[1], mx, my);
    }
    g.closePath();
  };
  // one stain: its blot, its drops, its runs. r: its size (pixels of the picture)
  const stain = (x, y, r) => {
    const body = g.createRadialGradient(x - r * 0.2, y - r * 0.25, r * 0.1, x, y, r * 1.25);
    body.addColorStop(0, css(B.colours.light, 0.92)); body.addColorStop(0.45, css(B.colours.blood, 0.94)); body.addColorStop(1, css(B.colours.dark, 0.97));
    // the runs down the glass, under the blot
    for (let i = rng.int(B.runs[0], B.runs[1]); i > 0; i--) {
      const rx = x + rng.range(-0.6, 0.6) * r, w = r * rng.range(0.07, 0.16), len = r * rng.range(0.8, 3.2);
      g.fillStyle = css(B.colours.blood, 0.9);
      g.beginPath(); g.moveTo(rx - w, y); g.lineTo(rx - w * 0.6, y + len); g.arc(rx, y + len, w * 1.15, Math.PI, 0, true); g.lineTo(rx + w, y); g.closePath(); g.fill();
      g.fillStyle = css(B.colours.light, 0.5);
      g.beginPath(); g.arc(rx - w * 0.3, y + len - w * 0.2, w * 0.4, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = body;
    blot(x, y, r, 16, [0.62, 1.12], rng.range(0.85, 1.25), rng.range(0.8, 1.1), rng.range(0, 6.3)); g.fill();
    g.lineWidth = Math.max(1, r * 0.05); g.strokeStyle = css(B.colours.dark, 0.9); g.stroke();
    // the drops flung out of it: long along the way they flew
    for (let i = rng.int(B.drops[0], B.drops[1]); i > 0; i--) {
      const a = rng.range(0, Math.PI * 2), far = r * rng.range(1.15, 2.9), s = r * rng.range(0.05, 0.2) * (1.6 - far / (r * 3.2));
      g.save(); g.translate(x + Math.cos(a) * far, y + Math.sin(a) * far); g.rotate(a);
      g.fillStyle = css(B.colours.blood, 0.92);
      g.beginPath(); g.ellipse(0, 0, s * rng.range(1.2, 2.6), s, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    // the wet light on it
    g.fillStyle = css(B.colours.shine, 0.55);
    g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.32, r * 0.24, r * 0.11, -0.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = css(B.colours.shine, 0.35);
    g.beginPath(); g.ellipse(x + r * 0.22, y - r * 0.05, r * 0.08, r * 0.05, 0.4, 0, Math.PI * 2); g.fill();
    stains++;
  };

  return {
    texture, canvas,
    get state() { return { stains }; }, // (the tests)
    // a blow: more blood. k: how hurt he is now (0 .. 1)
    splat(k) {
      const n = Math.round(B.perHit[0] + (B.perHit[1] - B.perHit[0]) * k);
      for (let i = 0; i < n; i++) {
        // out by the edges while he is nearly whole, further in the worse it gets
        const a = rng.range(0, Math.PI * 2), out = rng.range(Math.max(B.inMost, B.from - (B.from - B.inMost) * k), 1);
        const x = W / 2 + Math.cos(a) * out * W * 0.56, y = H / 2 + Math.sin(a) * out * H * 0.56;
        stain(Math.min(W, Math.max(0, x)), Math.min(H, Math.max(0, y)), H * rng.range(B.radius[0], B.radius[1]) * (0.6 + 0.9 * k));
      }
      texture.needsUpdate = true;
    },
    // the glass wiped clean (a new run)
    clear() { if (!stains) return; g.clearRect(0, 0, W, H); stains = 0; rng = createRng(B.seed); texture.needsUpdate = true; },
  };
}
