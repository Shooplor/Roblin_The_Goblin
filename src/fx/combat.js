// What a fight looks like for a moment: tracer lines from the guns, muzzle flashes, sparks, ichor,
// bone chips, dust, smoke. Pooled (nothing is made during play: no garbage, no shader compiled), and
// every effect runs to its end. The particles' randomness is only for looks (not game logic).
//
// Added 2026-11-22 (the designer: muzzle flashes, light, glowing shots "too fast for the eye", a
// dramatic tank shot and blast, marks on the ground):
// - bolts: a glowing streak - a white core in a coloured glow - flying from the muzzle to where the
//   shot lands in the time the battle gives it, then shrinking into the hit;
// - flashes: a star of light at the muzzle for a frame or two, turned at random;
// - lights: a few point lights (made at boot, dark until used: a new light would recompile every
//   shader) lit for a moment where a gun fires or a shell bursts;
// - the shell's blast: a fireball, a shockwave ring on the ground, dirt and sparks thrown up, a
//   column of smoke; decals (./decals.js) for the marks it leaves; the camera shakes (main.js).
import * as THREE from 'three';
import { Particles } from './particles.js';
import { Decals } from './decals.js';
import { pixelTexture } from './textures.js';

// a bolt's glow across its width (v), bright in the middle, gone at the edges
function boltTexture() {
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  c.width = 8; c.height = 32;
  const g = ctx.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, 'rgba(255,255,255,0.35)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(0.65, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 8, 32);
  return new THREE.CanvasTexture(c);
}
// a muzzle flash: a hot middle and six sharp spikes of different lengths
function flashTexture() {
  const S = 64, c = document.createElement('canvas'), ctx = c.getContext('2d');
  c.width = c.height = S;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,230,160,0.9)'); g.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  const spikes = [30, 22, 28, 18, 26, 20];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = i % 2 ? 9 : spikes[i / 2]; ctx.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class CombatFx {
  constructor(maxTracers = 96) {
    this.group = new THREE.Group();
    this.group.name = 'fx';
    // glowing things (flashes, sparks, fire) add up; dust and smoke don't
    this.glow = new Particles(1500);
    this.dust = new Particles(1500, { blending: THREE.NormalBlending });
    this.pix = new Particles(600, { blending: THREE.NormalBlending, map: pixelTexture() }); // (hard square pixels: the flame turret's sparks)
    this.group.add(this.glow.points, this.dust.points, this.pix.points);
    // tracers: line segments that fade (additive: fading to black is fading out)
    this.max = maxTracers;
    this.pos = new Float32Array(maxTracers * 6);
    this.col = new Float32Array(maxTracers * 6);
    this.life = new Float32Array(maxTracers);
    this.maxLife = new Float32Array(maxTracers);
    this.base = new Float32Array(maxTracers * 3);
    this.next = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.lines.frustumCulled = false;
    this.group.add(this.lines);

    // ---- bolts: two camera-facing ribbons each (glow, core), additive
    this.maxBolts = 64;
    this.bolts = Array.from({ length: this.maxBolts }, () => ({ live: false }));
    this.nextBolt = 0;
    this.bPos = new Float32Array(this.maxBolts * 8 * 3);
    this.bCol = new Float32Array(this.maxBolts * 8 * 3);
    const bUv = new Float32Array(this.maxBolts * 8 * 2), bIdx = new Uint16Array(this.maxBolts * 12);
    for (let i = 0; i < this.maxBolts * 2; i++) { bUv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8); bIdx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(this.bPos, 3).setUsage(THREE.DynamicDrawUsage));
    bGeo.setAttribute('color', new THREE.BufferAttribute(this.bCol, 3).setUsage(THREE.DynamicDrawUsage));
    bGeo.setAttribute('uv', new THREE.BufferAttribute(bUv, 2));
    bGeo.setIndex(new THREE.BufferAttribute(bIdx, 1));
    this.boltMesh = new THREE.Mesh(bGeo, new THREE.MeshBasicMaterial({ map: boltTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    this.boltMesh.frustumCulled = false;
    this.boltMesh.renderOrder = 5;
    this.group.add(this.boltMesh);

    // ---- muzzle flashes: sprites, each its own material (its own fade)
    const ft = flashTexture();
    this.flashes = Array.from({ length: 24 }, () => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      sp.visible = false; sp.renderOrder = 6;
      this.group.add(sp);
      return { sp, life: 0, max: 1, size: 1 };
    });
    this.nextFlash = 0;

    // ---- lights: a few, made at boot, dark till used
    this.lights = Array.from({ length: 4 }, () => {
      const l = new THREE.PointLight(0xffc070, 0, 8, 2);
      this.group.add(l);
      return { l, life: 0, max: 1, peak: 0 };
    });
    this.nextLight = 0;

    // ---- shockwaves: a ring on the ground that races out and fades
    this.rings = Array.from({ length: 4 }, () => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.45, 1, 32, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.visible = false; m.position.y = 0.12;
      this.group.add(m);
      return { m, life: 0, max: 1, r: 1 };
    });
    this.nextRing = 0;

    this.decals = new Decals();
    this.group.add(this.decals.mesh);
    this.shake = 0; // (how hard the camera shakes now, 0..1: main.js)
  }

  // a glowing shot from a to b (Vector3s), arriving in `time` s: { glow, core: [r, g, b], width, length (m) }
  bolt(a, b, time, { glow = [1, 0.75, 0.3], core = [1, 1, 0.9], width = 0.16, length = 2.6 } = {}) {
    const B = this.bolts[this.nextBolt];
    this.nextBolt = (this.nextBolt + 1) % this.maxBolts;
    Object.assign(B, { live: true, a: a.clone(), b: b.clone(), t: 0, time: Math.max(0.02, time), after: 0.07, glow, core, width, length });
  }
  // a flash at p, `size` m across, for `life` s
  flash(p, size = 0.9, life = 0.05, color = [1, 1, 1]) {
    const f = this.flashes[this.nextFlash];
    this.nextFlash = (this.nextFlash + 1) % this.flashes.length;
    f.sp.position.copy(p);
    f.sp.material.rotation = Math.random() * Math.PI * 2;
    f.sp.material.color.setRGB(color[0], color[1], color[2]);
    Object.assign(f, { life, max: life, size: size * (0.8 + Math.random() * 0.4) });
    f.sp.visible = true;
  }
  // light at p for `life` s, `intensity` at its peak, reaching `distance` m
  light(p, color, intensity, life, distance) {
    const L = this.lights[this.nextLight];
    this.nextLight = (this.nextLight + 1) % this.lights.length;
    L.l.position.copy(p); L.l.color.set(color); L.l.distance = distance;
    Object.assign(L, { life, max: life, peak: intensity });
  }
  // a tank shell bursts at p, its blast `r` m round
  explode(p, r, dust, smoke) {
    this.flash(p.clone().setY(1.2), r * 2.6, 0.18, [1, 0.8, 0.55]);
    this.flash(p.clone().setY(2.2), r * 1.8, 0.3, [1, 0.5, 0.2]);
    this.light(p.clone().setY(1.5), 0xff8a3a, 260, 0.45, r * 6);
    this.glow.burst(p, { count: 90, speed: 8 * r / 3, color: [1, 0.58, 0.18], size: 4.2, life: 0.55, gravity: -2.5, drag: 4, up: 4 }); // the fireball
    this.glow.burst(p.clone().setY(2), { count: 30, speed: 3, color: [1, 0.4, 0.12], size: 3.4, life: 0.7, gravity: -4, drag: 3, up: 3 }); // its top, rolling up
    this.glow.burst(p, { count: 24, speed: 4, color: [1, 0.9, 0.55], size: 1.4, life: 0.2, gravity: 0, drag: 6, up: 1 });
    this.glow.burst(p, { count: 30, speed: 16, color: [1, 0.75, 0.35], size: 0.25, life: 0.5, gravity: 14, drag: 0.8, up: 6 }); // sparks
    this.dust.burst(p, { count: 50, speed: 11, color: [0.32, 0.27, 0.2], size: 0.55, life: 1.3, gravity: 16, drag: 0.5, up: 10 }); // dirt thrown up
    this.dust.burst(p, { count: 26, speed: 5, color: dust, size: 2.6, life: 1.8, gravity: -0.4, drag: 2.2, up: 1.4, alpha: 0.8 });
    this.dust.burst(p.clone().setY(1.5), { count: 34, speed: 1.8, color: smoke, size: 4.2, life: 4.5, gravity: -1.4, drag: 1.1, up: 2.6, alpha: 0.7 }); // the smoke column
    this.dust.burst(p.clone().setY(0.6), { count: 16, speed: 3.5, color: smoke.map((c) => c * 1.3), size: 3.6, life: 7, gravity: -0.15, drag: 1.6, up: 0.4, alpha: 0.45 }); // smoke lying round it a while
    const R = this.rings[this.nextRing];
    this.nextRing = (this.nextRing + 1) % this.rings.length;
    R.m.position.set(p.x, 0.12, p.z); R.m.visible = true;
    Object.assign(R, { life: 0.38, max: 0.38, r: r * 2.6 });
    this.decals.add('scorch', p.x, p.z, r * 1.9, r * 1.9, Math.random() * 6.3, [0.07, 0.06, 0.05], 0.9, 60);
    this.shake = Math.max(this.shake, 1);
  }

  setViewportHeight(h) { this.glow.setViewportHeight(h); this.dust.setViewportHeight(h); this.pix.setViewportHeight(h); }

  // a tracer from a to b ({x, y, z}), colour hex, for `time` s
  tracer(a, b, color, time) {
    const i = this.next;
    this.next = (this.next + 1) % this.max;
    this.pos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
    const c = new THREE.Color(color);
    this.base.set([c.r, c.g, c.b], i * 3);
    this.life[i] = this.maxLife[i] = time;
  }

  muzzle(p, big = false) {
    this.glow.burst(p, { count: big ? 10 : 3, speed: big ? 3 : 1.2, color: [1, 0.85, 0.45], size: big ? 1.1 : 0.45, life: big ? 0.16 : 0.07, gravity: 0, drag: 6 });
    if (big) this.dust.burst(p, { count: 6, speed: 1.2, color: [0.3, 0.29, 0.27], size: 1.4, life: 0.9, gravity: -0.6, drag: 2, alpha: 0.6 });
  }
  // a bullet strikes a creature: sparks off the bone, a little ichor
  hit(p, ichor, spark) {
    this.glow.burst(p, { count: 3, speed: 3, color: spark, size: 0.3, life: 0.12, gravity: 4, drag: 3 });
    this.dust.burst(p, { count: 2, speed: 2, color: ichor, size: 0.35, life: 0.35, gravity: 8, drag: 2, up: 1.5 });
  }
  // a tank shell lands: fire, then smoke and dust that hang a moment
  blast(p, r, dust, smoke) {
    this.glow.burst(p, { count: 18, speed: 5 * r / 2.5, color: [1, 0.62, 0.22], size: 1.2, life: 0.25, gravity: 1, drag: 4, up: 2 });
    this.dust.burst(p, { count: 14, speed: 3, color: dust, size: 1.8, life: 1.2, gravity: -0.3, drag: 2.5, up: 1, alpha: 0.75 });
    this.dust.burst(p, { count: 8, speed: 1.5, color: smoke, size: 2.2, life: 1.8, gravity: -0.8, drag: 1.5, up: 1.5, alpha: 0.6 });
  }
  // a creature dies: bone chips and ichor spray
  gore(p, ichor, bone) {
    this.dust.burst(p, { count: 16, speed: 4, color: ichor, size: 0.5, life: 0.7, gravity: 10, drag: 1.5, up: 3 });
    this.dust.burst(p, { count: 8, speed: 3.5, color: bone, size: 0.4, life: 0.9, gravity: 12, drag: 1, up: 4 });
  }
  // a bite on a soldier, a building, the HQ
  bite(p, color) { this.dust.burst(p, { count: 6, speed: 2.5, color, size: 0.4, life: 0.4, gravity: 9, drag: 2, up: 2 }); }
  // dust kicked up (a building dropped into place, going up, a unit falling)
  puff(p, dust, n = 10, size = 1.2) { this.dust.burst(p, { count: n, speed: 2.2, color: dust, size, life: 1.0, gravity: -0.2, drag: 2.5, up: 0.6, alpha: 0.7 }); }
  // something big destroyed: fire, smoke, debris
  wreck(p, dust, smoke) {
    this.glow.burst(p, { count: 24, speed: 6, color: [1, 0.55, 0.2], size: 1.4, life: 0.35, gravity: 1, drag: 3, up: 3 });
    this.dust.burst(p, { count: 24, speed: 4, color: dust, size: 2, life: 1.6, gravity: -0.4, drag: 2, up: 2, alpha: 0.8 });
    this.dust.burst(p, { count: 12, speed: 2, color: smoke, size: 2.6, life: 2.4, gravity: -1, drag: 1.2, up: 2, alpha: 0.6 });
  }
  // a wisp of smoke (a wreck smouldering)
  wisp(p, smoke) { this.dust.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * 0.4, 1.2, (Math.random() - 0.5) * 0.4, smoke[0], smoke[1], smoke[2], 0.45, 1.6, 1.8, -0.2, 0.5); }

  update(dt, camera) {
    this.glow.update(dt);
    this.dust.update(dt);
    this.pix.update(dt);
    this.decals.update(dt);
    this.shake = Math.max(0, this.shake - dt * 3);
    for (const f of this.flashes) {
      if (!f.sp.visible) continue;
      f.life -= dt;
      if (f.life <= 0) { f.sp.visible = false; continue; }
      const k = f.life / f.max;
      f.sp.scale.setScalar(f.size * (0.7 + 0.3 * k));
      f.sp.material.opacity = k;
    }
    for (const L of this.lights) {
      if (L.life <= 0) { L.l.intensity = 0; continue; }
      L.life -= dt;
      const k = Math.max(0, L.life / L.max);
      L.l.intensity = L.peak * k * k;
    }
    for (const R of this.rings) {
      if (!R.m.visible) continue;
      R.life -= dt;
      if (R.life <= 0) { R.m.visible = false; continue; }
      const k = 1 - R.life / R.max;
      R.m.scale.setScalar(0.4 + R.r * (1 - (1 - k) * (1 - k)));
      R.m.material.opacity = (1 - k) * (1 - k) * 0.55;
    }
    this.updateBolts(dt, camera);
    for (let i = 0; i < this.max; i++) {
      const k = this.life[i] > 0 ? this.life[i] / this.maxLife[i] : 0;
      if (this.life[i] > 0) this.life[i] -= dt;
      for (let e = 0; e < 2; e++) for (let j = 0; j < 3; j++) this.col[i * 6 + e * 3 + j] = this.base[i * 3 + j] * k * (e ? 1 : 0.35);
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
    this.lines.geometry.attributes.color.needsUpdate = true;
  }

  // each bolt: its head flies from a to b; its tail follows `length` behind; once there, the tail
  // catches up with the head and it is gone (a streak too fast for the eye, then the hit)
  updateBolts(dt, camera) {
    const eye = camera ? camera.position : new THREE.Vector3(0, 30, 30), d = new THREE.Vector3(), side = new THREE.Vector3(), to = new THREE.Vector3();
    const head = new THREE.Vector3(), tail = new THREE.Vector3();
    for (let i = 0; i < this.maxBolts; i++) {
      const B = this.bolts[i];
      let alive = B.live;
      if (alive) {
        B.t += dt;
        const dist = B.a.distanceTo(B.b), k = Math.min(1, B.t / B.time);
        d.subVectors(B.b, B.a).normalize();
        head.copy(B.a).addScaledVector(d, dist * k);
        const back = B.t > B.time ? Math.min(B.length, dist) * Math.max(0, 1 - (B.t - B.time) / B.after) : Math.min(B.length, dist * k);
        tail.copy(head).addScaledVector(d, -back);
        if (B.t > B.time + B.after) { B.live = false; alive = false; }
        side.crossVectors(d, to.subVectors(eye, head)).normalize();
      }
      for (const [layer, w, col] of [[0, B.width * 3, B.glow], [1, B.width, B.core]]) {
        const o = (i * 2 + layer) * 12;
        if (!alive) { this.bPos.fill(0, o, o + 12); continue; }
        const hw = w / 2;
        this.bPos.set([tail.x - side.x * hw, tail.y - side.y * hw, tail.z - side.z * hw, head.x - side.x * hw, head.y - side.y * hw, head.z - side.z * hw, head.x + side.x * hw, head.y + side.y * hw, head.z + side.z * hw, tail.x + side.x * hw, tail.y + side.y * hw, tail.z + side.z * hw], o);
        for (let v = 0; v < 4; v++) this.bCol.set(v === 0 || v === 3 ? col.map((c) => c * 0.35) : col, o + v * 3);
      }
    }
    this.boltMesh.geometry.attributes.position.needsUpdate = true;
    this.boltMesh.geometry.attributes.color.needsUpdate = true;
  }
  // everything new shown once, for the shaders to be compiled behind the loading screen
  warm(p) {
    this.bolt(p, p.clone().setX(p.x + 1), 0.05);
    this.flash(p); this.light(p, 0xffffff, 0.001, 0.05, 1);
    this.decals.add('splat', p.x, p.z, 1, 1, 0, [1, 1, 1], 0.01, 0.1);
    const R = this.rings[0]; R.m.visible = true; Object.assign(R, { life: 0.05, max: 0.05, r: 1 });
  }
  // a new game: the marks and shots go
  clear() { this.decals.clear(); for (const B of this.bolts) B.live = false; }

  dispose() {
    this.decals.dispose(); this.boltMesh.geometry.dispose(); this.boltMesh.material.map.dispose(); this.boltMesh.material.dispose();
    for (const f of this.flashes) f.sp.material.dispose();
    this.flashes[0].sp.material.map.dispose();
    for (const R of this.rings) { R.m.geometry.dispose(); R.m.material.dispose(); }
    this.glow.points.geometry.dispose(); this.glow.mat.dispose();
    this.dust.points.geometry.dispose(); this.dust.mat.dispose();
    this.pix.points.geometry.dispose(); this.pix.mat.uniforms.map.value.dispose(); this.pix.mat.dispose();
    this.lines.geometry.dispose(); this.lines.material.dispose();
  }
}
