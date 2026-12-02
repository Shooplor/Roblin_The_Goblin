// Marks on the ground (the designer, 2026-11-22): blood where a soldier fell, ichor where a creature
// burst, a shell's scorch, the tank's track marks. One mesh of `max` flat quads just over the ground
// (a ring: the oldest makes way for a new one), each turned, sized, tinted; it can spread out when it
// comes (a pool of blood) and fades at the end of its life. Pooled: nothing is made during play, one
// draw. Looks only: the randomness here is not game logic.
import * as THREE from 'three';
import { ps1Overlay } from '../render/ps1.js';

const KINDS = ['splat', 'drops', 'scorch', 'tread', 'crack']; // (cells of the texture, left to right)
// Cracks in the concrete are the designer's own (2026-11-25: assets/textures/decals/ground-crack-0N.png,
// "randomize their appearance"): nine painted in colour on clear, packed 3 x 3 into one texture
// (assets/textures/ground_cracks.png) and drawn by a layer of their own - each crack one of them at random
const CRACKS = { file: 'assets/textures/ground_cracks.png', cols: 3, rows: 3 };
const artUrl = (p) => (typeof window !== 'undefined' && window.__ART__?.[p]) || p;
const Y = 0.025, FADE = 4; // (m over the ground; s it fades out at the end)

// the marks' texture, pixel art drawn once: white shapes on clear (tinted per mark)
function decalTexture() {
  const S = 64, c = document.createElement('canvas'), ctx = c.getContext('2d');
  c.width = S * KINDS.length; c.height = S;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const blob = (cx, cy, r, a) => { ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); };
  // a splat: a body with lobes and thrown drops
  blob(32, 32, 15, 1);
  for (let i = 0; i < 9; i++) { const a = rnd() * Math.PI * 2, d = 10 + rnd() * 8; blob(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 4 + rnd() * 6, 1); }
  for (let i = 0; i < 14; i++) { const a = rnd() * Math.PI * 2, d = 20 + rnd() * 10; blob(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 1 + rnd() * 2.5, 1); }
  // drops: a spatter of small ones
  for (let i = 0; i < 22; i++) { const a = rnd() * Math.PI * 2, d = rnd() * 26; blob(S + 32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 1 + rnd() * 4, 1); }
  // a scorch: dark in the middle, ragged rays out, soft at the edge
  for (let r = 30; r > 2; r -= 2) blob(2 * S + 32, 32, r, 0.08 + (1 - r / 30) * 0.12);
  for (let i = 0; i < 16; i++) { const a = rnd() * Math.PI * 2; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2 + rnd() * 3; ctx.beginPath(); ctx.moveTo(2 * S + 32, 32); ctx.lineTo(2 * S + 32 + Math.cos(a) * (18 + rnd() * 12), 32 + Math.sin(a) * (18 + rnd() * 12)); ctx.stroke(); }
  // a track mark: the cleats' bars across, a little broken
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(3 * S + 5, 0, 54, S); // (the ground pressed down under the track)
  for (let y = 2; y < S; y += 8) { ctx.fillStyle = `rgba(255,255,255,${0.75 + rnd() * 0.25})`; ctx.fillRect(3 * S + 6 + rnd() * 3, y, 50 - rnd() * 6, 4); }
  // cracks: jagged lines out from the middle, forking (the ground about to burst)
  ctx.strokeStyle = 'rgba(255,255,255,1)'; ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    let x = 4 * S + 32, y = 32, a = (i / 9) * Math.PI * 2 + rnd() * 0.4;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) { a += rnd() * 0.8 - 0.4; x += Math.cos(a) * 6; y += Math.sin(a) * 6; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Decals {
  // max marks; grid: a layer of painted marks instead ({ file, cols, rows }: each mark a cell at random, untinted)
  constructor(max = 900, grid = null) {
    this.max = max; this.grid = grid;
    this.pos = new Float32Array(max * 12);
    this.uv = new Float32Array(max * 8);
    this.col = new Float32Array(max * 16);
    const idx = new Uint16Array(max * 6);
    for (let i = 0; i < max; i++) idx.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2], i * 6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    // (not over the mouth of a hole: world/holes.js marks it in the stencil buffer)
    let map;
    if (grid) { map = new THREE.TextureLoader().load(artUrl(grid.file)); map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.NearestFilter; map.minFilter = THREE.LinearFilter; map.generateMipmaps = false; }
    else map = decalTexture();
    this.mat = ps1Overlay(new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp }));
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.name = 'decals';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    // each mark: where, its size and turn, how it grows, its colour, its age
    this.d = Array.from({ length: max }, () => ({ live: false }));
    this.next = 0;
    this.geo = geo;
    // (the cracks: a layer of their own, drawn just after these)
    if (!grid) { this.cracks = new Decals(160, CRACKS); this.cracks.mesh.renderOrder = 1; this.cracks.mesh.name = 'cracks'; this.mesh.add(this.cracks.mesh); }
  }
  // a mark of `kind` at (x, z): w x l m (l along `angle`, rad about Y), tint [r, g, b] 0..1, alpha;
  // it lives `life` s; grow: s it takes to spread from a third of its size to all of it
  add(kind, x, z, w, l, angle, tint, alpha = 1, life = 40, grow = 0) {
    // (a crack: one of the designer's painted ones, in its own colours)
    if (kind === 'crack' && this.cracks) { const v = 0.62 + Math.random() * 0.14; /* (a little darker than painted: they read too pale on the grey ground) */ this.cracks.add(Math.floor(Math.random() * CRACKS.cols * CRACKS.rows), x, z, w, l, angle, [v, v, v], Math.max(alpha, 0.95), life, grow); return; }
    const i = this.next;
    this.next = (this.next + 1) % this.max;
    Object.assign(this.d[i], { live: true, x, z, w, l, angle, tint, alpha, life, grow, age: 0, cell: this.grid ? kind : KINDS.indexOf(kind) });
    const c = this.d[i].cell;
    if (this.grid) { const G = this.grid, cx = c % G.cols, cy = Math.floor(c / G.cols), u0 = cx / G.cols, u1 = (cx + 1) / G.cols, v1 = 1 - cy / G.rows, v0 = 1 - (cy + 1) / G.rows; this.uv.set([u0, v1, u1, v1, u1, v0, u0, v0], i * 8); }
    else { const u0 = c / KINDS.length, u1 = (c + 1) / KINDS.length; this.uv.set([u0, 1, u1, 1, u1, 0, u0, 0], i * 8); }
    this.place(i, grow ? 0.3 : 1);
    this.paint(i, 1);
    this.geo.attributes.uv.needsUpdate = true;
  }
  place(i, k) {
    const d = this.d[i], c = Math.cos(d.angle), s = Math.sin(d.angle), hw = (d.w * k) / 2, hl = (d.l * k) / 2;
    // corners: across (x) and along (z) the mark, turned by angle
    const at = (a, b) => [d.x + a * c + b * s, Y, d.z - a * s + b * c];
    this.pos.set([...at(-hw, -hl), ...at(hw, -hl), ...at(hw, hl), ...at(-hw, hl)], i * 12);
    this.geo.attributes.position.needsUpdate = true;
  }
  paint(i, k) {
    const d = this.d[i], a = d.alpha * k;
    for (let v = 0; v < 4; v++) this.col.set([d.tint[0], d.tint[1], d.tint[2], a], i * 16 + v * 4);
    this.geo.attributes.color.needsUpdate = true;
  }
  update(dt) {
    this.cracks?.update(dt);
    for (let i = 0; i < this.max; i++) {
      const d = this.d[i];
      if (!d.live) continue;
      d.age += dt;
      if (d.grow && d.age <= d.grow + dt) { const k = Math.min(1, d.age / d.grow); this.place(i, 0.3 + 0.7 * (1 - (1 - k) * (1 - k))); }
      if (d.age > d.life - FADE) this.paint(i, Math.max(0, (d.life - d.age) / FADE));
      if (d.age >= d.life) { d.live = false; this.paint(i, 0); }
    }
  }
  clear() { this.cracks?.clear(); for (let i = 0; i < this.max; i++) if (this.d[i].live) { this.d[i].live = false; this.paint(i, 0); } }
  dispose() { this.cracks?.dispose(); this.geo.dispose(); this.mat.map.dispose(); this.mat.dispose(); }
}
