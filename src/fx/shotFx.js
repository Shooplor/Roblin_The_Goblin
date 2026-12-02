// The gun's shot as drawn: flat 2D pictures (the designer, 2026-12-02: "2D effect of like a muzzle shot
// effect, and then the bullet itself ... some particle effects where it travels"; of three looks shown as
// GIFs 101-106 they chose look 1, the PLASMA BOLT):
//   - the flash at the pistol's mouth: a white-hot star with a green tongue forward and two side spits;
//   - the bolt: a drop with a round nose and a ragged tail, and its faint glow sliding along the ground;
//   - behind it a thin line that fades, sparks at the mouth;
//   - where it lands: a ragged ring, sparks, a glow on the ground (bigger on a kill, small when it only
//     ran out of range).
// Every picture is a cell of ONE sheet painted in code at boot, and everything is ONE instanced draw made
// at boot (nothing made in play, no shader compiled in play): its unused copies are shrunk to nothing.
// STOP-MOTION (the designer, 2026-12-02: "apply the stop motion effect also on the plasma bullet and muzzle
// flash"): all of it - the flash, the bolt, its trail, the sparks, where it lands - is moved and its pictures
// changed only CONFIG.weapon.fx.stop.fps times a second and held between, like Roblin's model; a shot is
// posed in the frame it leaves (with his kick), never a held frame late. With it off: the pictures change
// CONFIG.weapon.fx.fps times a second and where they are moves smoothly.
// View only: it reads the shots (src/game/combat.js) and owns no rule; its dice are its own.
import * as THREE from 'three';

const CELL = 96, COLS = 4, ROWS = 3, MAX = 320;
// the cells of the sheet: [first, how many]. NOSE: where along the drop's picture (-1 tail .. 1 nose) the
// shot really is; MOUTH: where along the flash's picture the pistol's mouth is
const C = { tongue: [0, 4], drop: [4, 3], glow: [7, 1], splash: [8, 3], streak: [11, 1] }, NOSE = 0.6, MOUTH = -0.55;

// ---- the sheet, painted dot by dot (no canvas: a canvas loses the faint edges)
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const n1p = (x, K, seed) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), w = (k) => hash((((k % K) + K) % K) + seed * 57.3); return w(i) * (1 - u) + w(i + 1) * u; };
const n2 = (x, y, seed) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), h = (a, b) => hash(a * 17.13 + b * 91.7 + seed * 33.1);
  return (h(i, j) * (1 - ux) + h(i + 1, j) * ux) * (1 - uy) + (h(i, j + 1) * (1 - ux) + h(i + 1, j + 1) * ux) * uy; };
const ss = (a, b, x) => { if (a === b) return 0; const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; // (nothing wide: nothing there)
const turnOff = (a, c) => Math.atan2(Math.sin(a - c), Math.cos(a - c));
// each kind: (x across, z along: -1 .. 1, +z the way it flies; k: which of its kind) -> [how solid, how hot]
const PAINT = {
  tongue: (x, z, k) => { // a ragged star round the mouth: a long lobe forward, two short ones to the sides
    const pz = z - MOUTH, rad = Math.hypot(x, pz) / 1.5, ang = Math.atan2(x, pz), a01 = (ang + Math.PI) / (Math.PI * 2);
    let R = 0.17;
    for (const [c, w, h] of [[0, 0.2, 0.72], [1.05, 0.15, 0.3], [-1.05, 0.15, 0.3], [2.5, 0.3, 0.08], [-2.5, 0.3, 0.08]]) R += h * Math.exp(-((turnOff(ang, c) / w) ** 2));
    R *= 0.6 + 0.68 * n1p(a01 * 16, 16, 10 + k) * (0.6 + 0.8 * n1p(a01 * 5, 5, 19 + k));
    return [ss(R, R * 0.45, rad), ss(R * 0.7, R * 0.1, rad)];
  },
  drop: (x, z, k) => { // a round nose, a tail running out thin and ragged
    const t = (z + 1) / 1.6, w = z > NOSE ? 0.34 * Math.sqrt(Math.max(0, 1 - ((z - NOSE) / 0.36) ** 2)) : 0.34 * Math.max(0, t) ** 1.25 * (0.75 + 0.5 * n2(z * 3.2, k, 30 + k));
    if (w <= 0.004) return [0, 0];
    const ax = Math.abs(x + (z < 0.4 ? (n2(z * 2.4, 3, 40 + k) - 0.5) * 0.1 : 0));
    return [ss(w, w * 0.35, ax) * (0.2 + 0.8 * ss(-1, 0.3, z)), ss(w * 0.55, 0, ax) * ss(-0.6, 0.5, z)];
  },
  glow: (x, z) => { const g = Math.exp(-(x * x + z * z) * 4.2); return [g, g * g]; },
  splash: (x, z, k) => { // a ragged ring with spikes thrown out of it
    const r = Math.hypot(x, z), a01 = (Math.atan2(x, z) + Math.PI) / (Math.PI * 2), spike = n1p(a01 * 11, 11, 80 + k) ** 3, R = 0.42 + 0.5 * spike, ring = ss(R, R * 0.8, r) * ss(0.16, 0.3, r + 0.1 * n1p(a01 * 7, 7, 90 + k));
    return [Math.max(ring, ss(0.3, 0.05, r) * 0.6), ss(R * 0.8, R * 0.4, r) * ss(0.1, 0.3, r)];
  },
  streak: (x, z) => { const g = Math.exp(-(x * x) * 14) * ss(-1, -0.2, z) * ss(1, 0.5, z); return [g, g * g]; },
};
function paintSheet() {
  const W = CELL * COLS, H = CELL * ROWS, data = new Uint8Array(W * H * 4);
  for (const [kind, [first, n]] of Object.entries(C)) for (let k = 0; k < n; k++) {
    const cx = ((first + k) % COLS) * CELL, cy = Math.floor((first + k) / COLS) * CELL;
    for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) {
      const x = ((i + 0.5) / CELL) * 2 - 1, z = ((j + 0.5) / CELL) * 2 - 1;
      const [a, h] = PAINT[kind](x, z, k), edge = ss(1, 0.86, Math.max(Math.abs(x), Math.abs(z))), o = ((cy + j) * W + cx + i) * 4;
      data[o] = Math.round(255 * Math.min(1, Math.max(0, h))); data[o + 3] = Math.round(255 * Math.min(1, Math.max(0, a * edge)));
    }
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

// W: CONFIG.weapon (its looks: W.fx); high(x, z): how high the ground is there
export function buildShotFx(W, high = () => 0) {
  const F = W.fx;
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(Math.PI / 2); // (flat: x across, z along; its picture's top is +z)
  const aFx = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), aTint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  aFx.setUsage(THREE.DynamicDrawUsage); aTint.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aFx', aFx); geo.setAttribute('aTint', aTint);
  const sheet = paintSheet();
  // (each copy: which cell, how solid, how much it ADDS light rather than covers, how white-hot its middle is)
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: sheet }, grid: { value: new THREE.Vector2(COLS, ROWS) }, inset: { value: 1 / CELL }, bright: { value: F.bright } }, // (inset: a dot in from each cell's edge - the next cell must not bleed in)
    vertexShader: `attribute vec4 aFx; attribute vec3 aTint; uniform vec2 grid; uniform float inset; varying vec2 vUv; varying vec3 vFx; varying vec3 vTint;
      void main() { vec2 cell = vec2(mod(aFx.x, grid.x), floor(aFx.x / grid.x)); vUv = (cell + inset + uv * (1.0 - 2.0 * inset)) / grid; vFx = aFx.yzw; vTint = aTint;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float bright; varying vec2 vUv; varying vec3 vFx; varying vec3 vTint;
      void main() { vec4 t = texture2D(map, vUv); float a = t.a * vFx.x; vec3 col = mix(vTint, vec3(1.0), t.r * vFx.z) * mix(1.0, bright, vFx.y);
        gl_FragColor = vec4(col * a, a * (1.0 - vFx.y)); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.name = 'shotFx'; mesh.frustumCulled = false; mesh.renderOrder = 5;
  const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX; i++) mesh.setMatrixAt(i, NONE);

  let time = 0, n = 0, next = 0, ids = 1, seen = 0, flashLeft = 0, since = 0, owed = 0, poses = 0;
  const waiting = []; // (this frame's events: placed in update, once the pistol's mouth is known)
  const parts = Array.from({ length: 240 }, () => ({ left: 0 })), flashAt = new THREE.Vector3();
  // each shot is DRAWN from the pistol's mouth as it was when it left (his step bobs the pistol, his
  // pictures face one of twelve ways: the mouth is not exactly where the rules have it) and comes onto its
  // true line over its first W.merge metres. Per shot: how far off it started, and how far its trail has got
  const meta = new WeakMap();
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), cam = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), col = new THREE.Color(), v = new THREE.Vector3(), d3 = new THREE.Vector3();
  // one picture into the draw. how: 'along' (lying along d, turned to the camera), 'flat' (on the ground), 'face' (facing the camera)
  const put = (how, p, d, wide, len, cell, alpha, hot, tint) => {
    if (n >= MAX || alpha <= 0.003) return;
    if (how === 'face') { Y.copy(cam); X.crossVectors(UP, Y).normalize(); Z.crossVectors(X, Y); }
    else { Z.copy(d).normalize(); if (how === 'flat') Y.copy(UP); else Y.copy(cam).addScaledVector(Z, -cam.dot(Z)).normalize(); X.crossVectors(Y, Z).normalize(); }
    m4.makeBasis(X.multiplyScalar(wide), Y, Z.multiplyScalar(len)).setPosition(p);
    mesh.setMatrixAt(n, m4);
    aFx.setXYZW(n, cell, alpha, 1, hot); col.set(tint); aTint.setXYZ(n, col.r, col.g, col.b);
    n++;
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = ([first, count], seed) => first + (Math.floor(hash(seed) * count) % count);
  // a thing that lives for a moment: o = { how, cells, x, y, z, dx, dz (which way it lies), vx, vy, vz, fall, life, wide, len, grow, alpha, hold, hot, tint, flick }
  const spawn = (o) => { const p = parts[next]; next = (next + 1) % parts.length; Object.assign(p, { vx: 0, vy: 0, vz: 0, dx: 0, dz: 1, fall: 0, grow: 0, hold: 0, hot: 1, seed: Math.random() * 99, flick: false }, o); p.left = p.life; };
  const sparks = (count, x, y, z, yaw, spread, speed) => {
    for (let i = 0; i < count; i++) {
      const a = yaw + rnd(-spread, spread), s = rnd(0.35, 1) * speed;
      spawn({ how: 'face', cells: C.glow, x, y, z, vx: Math.sin(a) * s, vy: rnd(0.3, F.sparks.up), vz: Math.cos(a) * s, fall: F.sparks.fall, life: rnd(0.4, 1) * F.sparks.life, wide: F.sparks.size, len: F.sparks.size, alpha: 1, tint: F.sparkTint });
    }
  };

  return {
    mesh, sheet,
    // what happened this frame (stepCombat's events)
    on(e) { if (e.what === 'shot' || e.what === 'hit' || e.what === 'kill' || e.what === 'spent') waiting.push(e); },
    // c: the player's attacks; dt: seconds; mouth: where the pistol's mouth is drawn now (a Vector3 in the
    // world), or null (then: where the rules have it); camera: the game's; stop: in stop-motion?
    update(c, real, mouth, camera, stop = false) {
      time += real; flashLeft = Math.max(0, flashLeft - real); since += real; owed += real;
      // stop-motion: is it posed anew in this frame? If not, everything is held as it was drawn (what landed
      // meanwhile waits for the next pose); a shot leaving is always posed at once
      const began = waiting.some((e) => e.what === 'shot'), every = 1 / F.stop.fps;
      if (stop && poses > 0 && !began && since < every) return;
      since = began ? 0 : since % every; poses++;
      const dt = owed; owed = 0; n = 0; // (the time gone since the last pose, all at once)
      const step = stop ? poses : Math.floor(time * F.fps); // (which picture of its kind shows: the next at each pose)
      camera.getWorldDirection(cam).negate();
      for (const e of waiting) {
        if (e.what === 'shot') {
          const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw), x = mouth ? mouth.x : e.x, z = mouth ? mouth.z : e.z, y = mouth ? mouth.y : high(e.x, e.z) + W.height, S = F.flash;
          const ahead = -MOUTH * S.size * 0.5; // (the picture has the mouth near its tail end: it is laid that much ahead)
          flashAt.set(x, y, z); flashLeft = S.life;
          spawn({ how: 'along', cells: C.tongue, flick: true, x: x + dx * ahead, y, z: z + dz * ahead, dx, dz, life: S.life, wide: S.size, len: S.size, alpha: 1, hold: 1, tint: F.tint });
          spawn({ how: 'flat', cells: C.glow, x: x + dx * 0.3, y: high(x, z) + F.lift, z: z + dz * 0.3, dx, dz, life: S.life * 1.4, wide: S.ground, len: S.ground, alpha: S.groundAlpha, hot: 0, tint: F.tint }); // (its light on the ground)
          sparks(F.sparks.shot, x, y, z, e.yaw, 0.45, F.sparks.speed);
        } else {
          const y = high(e.x, e.z) + W.height, H = F.hit, big = e.what === 'kill' ? H.kill : e.what === 'spent' && !e.rock ? H.spent : 1;
          spawn({ how: 'face', cells: C.splash, flick: true, x: e.x, y, z: e.z, life: H.life * (big > 1 ? 1.3 : 1), wide: H.size * big * 0.6, len: H.size * big * 0.6, grow: 0.9, alpha: 1, tint: F.tint });
          spawn({ how: 'flat', cells: C.glow, x: e.x, y: high(e.x, e.z) + F.lift, z: e.z, life: H.life * 1.3, wide: H.ground * big, len: H.ground * big, alpha: H.groundAlpha, hot: 0, tint: F.tint });
          sparks(Math.round(F.sparks.hit * big), e.x, y, e.z, 0, Math.PI, F.sparks.speed * 0.6);
        }
      }
      waiting.length = 0;
      // the shots in the air: the bolt, its glow on the ground, and the line it leaves behind
      for (const s of c.shots) {
        const flown = W.range - s.left, B = F.bolt, T = F.trail;
        let m = meta.get(s);
        if (!m) { // (new this frame: where it left by the rules, and how far from there the mouth is drawn)
          const x0 = s.x - s.dx * flown, z0 = s.z - s.dz * flown;
          meta.set(s, m = { id: ids++, left: 0, x: mouth ? mouth.x - x0 : 0, y: mouth ? mouth.y - (high(x0, z0) + W.height) : 0, z: mouth ? mouth.z - z0 : 0 });
        }
        const t = Math.min(1, flown / W.merge), k = 1 - t * t * (3 - 2 * t);
        v.set(s.x + m.x * k, high(s.x, s.z) + W.height + m.y * k, s.z + m.z * k);
        d3.set(s.dx, 0, s.dz);
        while (m.left + T.every <= flown) { // (left where the shot was then, not where it is now)
          m.left += T.every; const back = flown - m.left;
          spawn({ how: 'along', cells: C.streak, x: v.x - s.dx * back, y: v.y, z: v.z - s.dz * back, dx: s.dx, dz: s.dz, life: T.life, wide: T.wide, len: T.len, alpha: T.alpha, hot: 0.5, tint: F.tint });
        }
        const len = B.len * Math.min(1, flown / (B.len * 0.5 * (1 + NOSE))), back = NOSE * len * 0.5; // (no longer than the way flown: nothing reaches back behind the pistol)
        v.x -= s.dx * back; v.z -= s.dz * back;
        put('along', v, d3, B.wide, len, pick(C.drop, m.id * 7.31 + step), 1, 1, F.tint);
        v.x += s.dx * back; v.z += s.dz * back; v.y = high(v.x, v.z) + F.lift;
        put('flat', v, d3, F.under.size, F.under.size * 1.5, C.glow[0], F.under.alpha, 0, F.tint);
      }
      // the things that live for a moment
      for (const p of parts) {
        if (p.left <= 0) continue;
        p.left -= dt; if (p.left <= 0) continue;
        p.vy -= p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const t = 1 - p.left / p.life, g = 1 + p.grow * t, a = p.alpha * (p.hold ? 1 - t * 0.4 : (1 - t) ** 1.3); // (hold: bright to its end, then gone - a flash)
        put(p.how, v.set(p.x, p.y, p.z), d3.set(p.dx, 0, p.dz), p.wide * g, p.len * g, pick(p.cells, p.seed + (p.flick ? step : 0)), a, p.hot, p.tint);
      }
      seen = n;
      for (let i = n; i < mesh.count; i++) mesh.setMatrixAt(i, NONE);
      mesh.instanceMatrix.needsUpdate = aFx.needsUpdate = aTint.needsUpdate = true;
    },
    // (the tests: is the flash showing and where was it put; how many pictures are drawn)
    get state() { return { flash: flashLeft > 0, flashAt: flashAt.toArray(), drawn: seen, posed: poses }; },
  };
}
