// ROBLIN'S BLOOD ON THE SCREEN (the designer, 2026-12-03: "some blue blood stains on it the more the character
// gets hurt"). One picture the size of the screen's shape, see-through where there is none; each blow paints more
// stains into it - bigger and nearer the middle the worse he is hurt - and the look's pass lays it over the game
// (src/render/looks.js: on the glass, under the screen's lines, never solid: B.see). Painted on a 2D canvas: a splat
// with spikes and drops flung out of it, thin in its middle and darker at its edges, a run or two down the glass
// (redrawn 2026-12-03, the designer: "not transparent at all ... how these splatters look like is also not good"). Made at boot, never in play; a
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

  // a ragged closed shape round (x, y) on c: n points, each r times a number from `rag`
  const blot = (c, x, y, r, n, rag, sx = 1, sy = 1, turn = 0, was = null) => {
    const pts = was || [];
    if (!was) for (let i = 0; i < n; i++) { const a = turn + (i / n) * Math.PI * 2, k = r * rng.range(rag[0], rag[1]); pts.push([x + Math.cos(a) * k * sx, y + Math.sin(a) * k * sy]); }
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const p = pts[i % n], q = pts[(i + 1) % n], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      if (i === 0) c.moveTo(mx, my); else c.quadraticCurveTo(p[0], p[1], mx, my);
    }
    c.closePath();
    return pts;
  };
  // a spike flung out of the splat: a sliver tapering from the body out to `len`, a drop at its end
  const spike = (c, x, y, a, w, len) => {
    const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca, bend = rng.range(-0.18, 0.18);
    c.beginPath();
    c.moveTo(x + px * w, y + py * w);
    c.quadraticCurveTo(x + ca * len * 0.55 + px * w * (0.35 + bend), y + sa * len * 0.55 + py * w * (0.35 + bend), x + ca * len, y + sa * len);
    c.quadraticCurveTo(x + ca * len * 0.55 - px * w * (0.35 - bend), y + sa * len * 0.55 - py * w * (0.35 - bend), x - px * w, y - py * w);
    c.closePath(); c.fill();
    const d = w * rng.range(0.35, 0.7);
    c.beginPath(); c.ellipse(x + ca * (len + d * 0.6), y + sa * (len + d * 0.6), d * 1.3, d, a, 0, Math.PI * 2); c.fill();
  };
  // ONE SPLAT, as blood thrown at glass looks: a ragged body with spikes and a line of drops flung out of it, a
  // run or two down; thin (see-through) in its middle and darker where it gathers at its edges, a wet light on it.
  // Drawn whole on a sheet of its own, then laid on the glass. r: its size (pixels of the picture)
  const sheet = document.createElement('canvas'), sg = sheet.getContext('2d');
  const stain = (x, y, r) => {
    const S = Math.ceil(r * 8), o = S / 2;
    sheet.width = sheet.height = S; sg.clearRect(0, 0, S, S);
    // its shape, solid
    sg.fillStyle = css(B.colours.blood, 1);
    const turn = rng.range(0, 6.3), sx = rng.range(0.85, 1.2), sy = rng.range(0.8, 1.1);
    const edge = blot(sg, o, o, r, 18, [0.55, 1.05], sx, sy, turn); sg.fill();
    for (let i = rng.int(1, 3); i > 0; i--) { const an = rng.range(0, Math.PI * 2), d = r * rng.range(0.6, 1.0); blot(sg, o + Math.cos(an) * d, o + Math.sin(an) * d, r * rng.range(0.25, 0.45), 10, [0.7, 1.1]); sg.fill(); }
    // the spikes: thrown mostly one way (the way the blood flew at the glass) - long and many on that side, a few
    // stubby ones round the rest; uneven in width and length
    const way = rng.range(0, Math.PI * 2);
    for (let i = 0, n = rng.int(B.spikes[0], B.spikes[1]); i < n; i++) {
      const ahead = i < n * 0.65, an = ahead ? way + rng.range(-1.0, 1.0) : rng.range(0, Math.PI * 2);
      const lean = Math.cos(an - way), len = r * (ahead ? rng.range(1.1, 1.4 + 1.3 * Math.max(0, lean)) : rng.range(0.95, 1.3));
      spike(sg, o, o, an, r * rng.range(0.06, 0.2) * (ahead ? 1 : 1.3), len);
      // drops flung on along the spike's way, smaller the further
      for (let j = rng.int(0, 3), far = len * 1.25; j > 0 && far < o * 0.95; j--, far *= rng.range(1.15, 1.4)) {
        const d = r * rng.range(0.03, 0.09) * (len / far), aa = an + rng.range(-0.08, 0.08);
        sg.beginPath(); sg.ellipse(o + Math.cos(aa) * far, o + Math.sin(aa) * far, d * 1.4, d, aa, 0, Math.PI * 2); sg.fill();
      }
    }
    // the runs down the glass, each ending in a bead
    for (let i = rng.int(B.runs[0], B.runs[1]); i > 0; i--) {
      const rx = o + rng.range(-0.5, 0.5) * r, w = r * rng.range(0.05, 0.11), len = r * rng.range(0.9, 2.6);
      sg.beginPath(); sg.moveTo(rx - w, o); sg.lineTo(rx - w * 0.55, o + len); sg.arc(rx, o + len, w * 1.2, Math.PI, 0, true); sg.lineTo(rx + w, o); sg.closePath(); sg.fill();
    }
    // the fine mist round it
    for (let i = rng.int(B.drops[0], B.drops[1]); i > 0; i--) {
      const an = rng.range(0, Math.PI * 2), far = r * rng.range(1.1, 3.4), d = r * rng.range(0.015, 0.05);
      sg.beginPath(); sg.arc(o + Math.cos(an) * far, o + Math.sin(an) * far, d, 0, Math.PI * 2); sg.fill();
    }
    // darker where it gathers: everything darkens towards its outside
    sg.globalCompositeOperation = 'source-atop';
    const dk = sg.createRadialGradient(o, o, r * 0.3, o, o, r * 2.4);
    dk.addColorStop(0, css(B.colours.blood, 0)); dk.addColorStop(0.45, css(B.colours.dark, 0.55)); dk.addColorStop(1, css(B.colours.dark, 0.9));
    sg.fillStyle = dk; sg.fillRect(0, 0, S, S);
    // the body's rim: a dark line where the blood stands thickest
    sg.globalCompositeOperation = 'source-over';
    blot(sg, o, o, r, 18, null, 1, 1, 0, edge);
    sg.lineWidth = Math.max(1.2, r * 0.07); sg.strokeStyle = css(B.colours.dark, 0.75); sg.stroke();
    // thin in the middle: the glass shows through
    sg.globalCompositeOperation = 'destination-out';
    const th = sg.createRadialGradient(o - r * 0.1, o - r * 0.1, 0, o, o, r * 0.95);
    th.addColorStop(0, `rgba(0,0,0,${B.thin})`); th.addColorStop(0.7, `rgba(0,0,0,${B.thin * 0.6})`); th.addColorStop(1, 'rgba(0,0,0,0)');
    sg.fillStyle = th; sg.fillRect(0, 0, S, S);
    // the wet light on it
    sg.globalCompositeOperation = 'source-over';
    sg.fillStyle = css(B.colours.shine, 0.45);
    sg.beginPath(); sg.ellipse(o - r * 0.32, o - r * 0.36, r * 0.26, r * 0.07, -0.7, 0, Math.PI * 2); sg.fill();
    sg.fillStyle = css(B.colours.light, 0.35);
    sg.beginPath(); sg.ellipse(o + r * 0.25, o + r * 0.12, r * 0.07, r * 0.04, 0.4, 0, Math.PI * 2); sg.fill();
    g.drawImage(sheet, x - o, y - o);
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
