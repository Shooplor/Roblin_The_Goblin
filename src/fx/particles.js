// Pooled additive particle system (sparks, trails, embers, blood mist).
import * as THREE from 'three';
import { glowTexture } from './textures.js';

const VERT = `
attribute float size;
attribute vec4 tint;
varying vec4 vTint;
uniform float scale;
void main() {
  vTint = tint;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * scale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
uniform sampler2D map;
varying vec4 vTint;
void main() {
  vec4 t = texture2D(map, gl_PointCoord);
  gl_FragColor = vec4(vTint.rgb * t.rgb, t.a * vTint.a);
}`;

export class Particles {
  constructor(max = 4000, { blending = THREE.AdditiveBlending, map = glowTexture() } = {}) { // (map: what each is drawn with - a soft glow, or a hard square)
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.tint = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.baseSize = new Float32Array(max);
    this.baseAlpha = new Float32Array(max);
    this.grow = new Float32Array(max); // (0: it shrinks as it dies, as all did; > 0: it swells to 1 + grow times its size - a flame, smoke)
    this.cursor = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('tint', new THREE.BufferAttribute(this.tint, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, scale: { value: 400 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.geo = geo;
  }

  setViewportHeight(h) {
    this.mat.uniforms.scale.value = h * 0.5;
  }

  spawn(x, y, z, vx, vy, vz, r, g, b, a, size, life, gravity = 0, drag = 0, grow = 0) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.tint[i * 4] = r; this.tint[i * 4 + 1] = g; this.tint[i * 4 + 2] = b; this.tint[i * 4 + 3] = a;
    this.baseAlpha[i] = a;
    this.baseSize[i] = size;
    this.size[i] = size;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.grav[i] = gravity;
    this.drag[i] = drag;
    this.grow[i] = grow;
  }

  // Burst helper: count particles from a point in random directions.
  burst(p, { count = 12, speed = 4, color = [1, 0.4, 0.1], size = 0.15, life = 0.5, gravity = 6, drag = 2, up = 0, spread = 1, alpha = 1 }) {
    const n = Math.max(1, Math.round(count * Particles.share)); // (potato mode: fewer)
    for (let k = 0; k < n; k++) {
      let dx = Math.random() * 2 - 1, dy = Math.random() * 2 - 1, dz = Math.random() * 2 - 1;
      const l = Math.hypot(dx, dy, dz) || 1;
      const s = speed * (0.4 + Math.random() * 0.6);
      dx = (dx / l) * s * spread; dy = (dy / l) * s * spread + up; dz = (dz / l) * s * spread;
      this.spawn(p.x, p.y, p.z, dx, dy, dz, color[0], color[1], color[2], alpha, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.6), gravity, drag);
    }
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) {
        if (this.tint[i * 4 + 3] !== 0) this.tint[i * 4 + 3] = 0;
        continue;
      }
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.maxLife[i]);
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i * 3] *= d;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.grav[i] * dt;
      this.vel[i * 3 + 2] *= d;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.tint[i * 4 + 3] = this.baseAlpha[i] * k;
      this.size[i] = this.baseSize[i] * (this.grow[i] > 0 ? 1 + this.grow[i] * (1 - k) : 0.4 + 0.6 * k);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.tint.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
  }
}

// Dust motes drifting slowly through the air around the camera.
Particles.share = 1; // (the share of each burst that is made: CONFIG.potato.particles in potato mode)

export class Drifters {
  constructor(count, radius) {
    this.count = count;
    this.radius = radius;
    this.p = new Particles(count, { blending: THREE.NormalBlending });
    this.vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) this.reset(i, 0, true);
  }

  reset(i, centerY, anywhere) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * this.radius;
    const y = centerY + (anywhere ? (Math.random() * 2 - 1) * 24 : (Math.random() < 0.5 ? -24 : 24));
    const g = 0.6 + Math.random() * 0.25;
    this.p.cursor = i;
    this.p.spawn(Math.cos(a) * r, y, Math.sin(a) * r, 0, 0, 0, g, g * 0.97, g * 0.9, 0.35, 0.025 + Math.random() * 0.045, 1e9);
    this.vel[i * 3] = (Math.random() - 0.5) * 0.12;
    this.vel[i * 3 + 1] = (Math.random() - 0.5) * 0.1;
    this.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
  }

  update(dt, centerY, time) {
    const pos = this.p.pos;
    for (let i = 0; i < this.count; i++) {
      pos[i * 3] += (this.vel[i * 3] + Math.sin(time * 0.3 + i) * 0.05) * dt;
      pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += (this.vel[i * 3 + 2] + Math.cos(time * 0.27 + i * 1.3) * 0.05) * dt;
      if (Math.abs(pos[i * 3 + 1] - centerY) > 25) this.reset(i, centerY, false);
      this.p.tint[i * 4 + 3] = 0.22 + 0.18 * Math.sin(time * 0.8 + i);
    }
    this.p.geo.attributes.position.needsUpdate = true;
    this.p.geo.attributes.tint.needsUpdate = true;
  }
}
