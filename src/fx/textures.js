// Placeholder textures drawn on canvases at runtime. Every texture here is a
// stand-in for human-made art and can be swapped for a PNG later.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';

const cache = new Map();

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

// Soft round sprite for particles / glows.
// a hard square: pixel particles (sparks of fire as the PlayStation drew them - the designer, 2026-11-26)
export function pixelTexture() {
  return cached('pixel', () => {
    const c = canvas(2, 2), ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 2, 2);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}
export function glowTexture() {
  return cached('glow', () => {
    const s = 64, c = canvas(s, s), ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// Burn mark left where a round hits: charred centre, soot streaks thrown
// outwards (alpha), and a separate glow map for the cooling embers.
export function scorchTexture(kind = 'char') {
  return cached('scorch' + kind, () => {
    const w = 128, h = 128, c = canvas(w, h), ctx = c.getContext('2d');
    const rng = createRng(kind === 'char' ? 611 : 612);
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    if (kind === 'char') {
      for (let i = 0; i < 18; i++) {
        const a = rng.range(0, Math.PI * 2), len = rng.range(18, 58);
        ctx.strokeStyle = `rgba(8,7,6,${rng.range(0.25, 0.6)})`;
        ctx.lineWidth = rng.range(1.5, 4);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); ctx.stroke();
      }
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
      g.addColorStop(0, 'rgba(5,4,4,0.95)'); g.addColorStop(0.5, 'rgba(14,12,10,0.8)'); g.addColorStop(1, 'rgba(20,18,16,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.9)';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(cx + rng.range(-6, 6), cy + rng.range(-6, 6), rng.range(3, 7), 0, Math.PI * 2); ctx.fill(); }
    } else {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 26);
      g.addColorStop(0, 'rgba(255,220,180,1)'); g.addColorStop(0.3, 'rgba(255,80,40,0.9)'); g.addColorStop(1, 'rgba(120,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,90,40,0.9)';
      for (let i = 0; i < 10; i++) { const a = rng.range(0, 6.28), d = rng.range(10, 30); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rng.range(1, 2.5), 0, 6.28); ctx.fill(); }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// Grey test-room texture: one tile with a darker line round it and a
// little grain, 32 px, unsmoothed (PS1). `tone` 0..1 = dark..light.
export function gridTexture(tone = 0.5) {
  return cached('grid' + tone, () => {
    const s = 32, c = canvas(s, s), ctx = c.getContext('2d');
    const rng = createRng(40 + Math.round(tone * 100));
    const v = Math.round(60 + tone * 110);
    ctx.fillStyle = `rgb(${v},${v},${Math.round(v * 0.97)})`;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      const d = Math.round(rng.range(-14, 14));
      ctx.fillStyle = `rgb(${v + d},${v + d},${Math.round((v + d) * 0.97)})`;
      ctx.fillRect(rng.int(0, s - 1), rng.int(0, s - 1), 1, 1);
    }
    ctx.fillStyle = `rgb(${Math.round(v * 0.62)},${Math.round(v * 0.62)},${Math.round(v * 0.6)})`;
    ctx.fillRect(0, 0, s, 1);
    ctx.fillRect(0, 0, 1, s);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestMipmapLinearFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}
