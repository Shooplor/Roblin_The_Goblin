// The autosave's sign (the designer, 2026-12-03: "some autosave 3D floppy disc turning in the lower right part of
// the screen every time the game autosaves and that is when we're in the hub"): a small 3D floppy disc, made in
// code, that pops up in the lower right corner, turns and goes. It has a little canvas and renderer of its own
// (smooth edges, its own light, over every scene alike), drawn only while it shows; it is drawn once at boot, so
// its first show makes nothing. F: CONFIG.floppy.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

function disc(F) {
  const g = new THREE.Group(), C = F.colours;
  const mat = (c, rough = 0.7, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
  // the body: a square with one corner cut, a little taller than wide
  const w = 0.5, h = 0.52, cut = 0.09, s = new THREE.Shape();
  s.moveTo(-w, -h); s.lineTo(w, -h); s.lineTo(w, h - cut); s.lineTo(w - cut, h); s.lineTo(-w, h); s.closePath();
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }), mat(C.body));
  body.position.z = -0.025;
  const box = (x, y, z, sx, sy, sz, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); g.add(b); return b; };
  g.add(body);
  const steel = mat(C.steel, 0.35, 0.8), dark = mat(C.dark, 0.9), label = mat(C.label, 0.9), ink = mat(C.ink, 0.9);
  // the metal shutter at the top (it goes through the disc: seen from both sides), the slot in it
  box(-0.06, 0.33, 0, 0.5, 0.36, 0.1, steel);
  box(0.04, 0.33, 0, 0.11, 0.25, 0.11, dark);
  // the label on the front, with a few lines of writing; the hub of the disc on the back
  box(0, -0.18, 0.04, 0.78, 0.56, 0.012, label);
  for (let k = 0; k < 3; k++) box(-0.04 * k, -0.06 - 0.13 * k, 0.047, 0.6 - 0.08 * k, 0.03, 0.006, ink);
  box(0, -0.455, 0.047, 0.78, 0.045, 0.006, mat(C.stripe, 0.9));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 24), steel);
  hub.rotation.x = Math.PI / 2; hub.position.set(0, -0.08, -0.04); g.add(hub);
  box(0, -0.08, -0.052, 0.05, 0.05, 0.01, dark);
  // the two small holes at the bottom corners
  box(-0.41, -0.43, 0, 0.06, 0.06, 0.1, dark); box(0.41, -0.43, 0, 0.06, 0.06, 0.1, dark);
  return g;
}

export class Floppy {
  constructor(parent, F) {
    this.F = F; this.t = -1; this.shows = 0; this.pose = -1;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'floppy'; this.canvas.hidden = true;
    parent.append(this.canvas);
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); // (its picture is kept between its poses)
      this.renderer.setPixelRatio(1); this.renderer.setSize(F.pixels, F.pixels, false);
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    } catch { this.renderer = null; return; } // (no second picture allowed here: the game saves without its sign)
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
    this.camera.position.set(0, 0, 3.6);
    this.scene.add(new THREE.HemisphereLight(0xcfd8ff, 0x402820, 1.3));
    const key = new THREE.DirectionalLight(0xfff2e0, 2.6); key.position.set(0.6, 0.9, 1); this.scene.add(key);
    const rim = new THREE.DirectionalLight(F.colours.rim, 1.6); rim.position.set(-0.8, 0.2, -0.9); this.scene.add(rim);
    this.disc = disc(F);
    this.scene.add(this.disc);
    this.set(0.5); this.renderer.render(this.scene, this.camera); // (drawn once now: nothing is made when it first shows)
  }
  get on() { return this.t >= 0; }
  get state() { return { on: this.on, shows: this.shows, t: this.t, turn: this.disc?.rotation.y ?? 0 }; }
  // the game has just saved: it pops up and turns (again from the start if it was still turning)
  show() { if (!this.renderer) return; this.t = 0; this.pose = -1; this.shows++; this.canvas.hidden = false; }
  // u: 0..1 of its show - it pops up, turns, shrinks away
  set(u) {
    const F = this.F, k = ease(u / F.pop) * ease((1 - u) / F.pop);
    this.disc.scale.setScalar(Math.max(0.0001, k));
    this.disc.rotation.set(F.tilt, F.turns * TAU * u + F.from, 0);
    this.disc.position.y = 0.06 * Math.sin(u * TAU * 2);
  }
  update(dt) {
    if (this.t < 0) return;
    this.t += dt;
    if (this.t >= this.F.time) { this.t = -1; this.canvas.hidden = true; return; }
    // (in poses, as everything else in the game moves: F.fps of them a second)
    const pose = Math.floor(this.t * this.F.fps);
    if (pose === this.pose) return;
    this.pose = pose;
    this.set(pose / this.F.fps / this.F.time);
    this.renderer.render(this.scene, this.camera);
  }
}
