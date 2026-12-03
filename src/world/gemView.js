// The gems as drawn (the designer, 2026-12-03: "a collectible 3D gem ... It should glow ... 5 variants that will
// randomly drop as loot flying with a light path from dead enemies"; the five shapes approved as a study:
// tools/build-gem.mjs, assets/models/README.md). The rules are src/game/loot.js; this only reads them.
//   - each of the five shapes is ONE instanced draw (its copies: the gems of that shape), its painted picture
//     also its own light; unused copies are not drawn;
//   - THE LIGHT PATH: while a gem flies, a ribbon of light lies along the arc it has just flown, thin and faint
//     at its far end; it runs into the gem and is gone a moment after the landing;
//   - a lying gem hovers and turns slowly over a soft light on the ground; one coming to Roblin lifts to his
//     chest and shrinks; taken, it leaves a quick flash;
//   - THE BELLY BURSTING (the designer, 2026-12-03: "their bellies burst when they die and then from there the gem
//     pops out"; the belly itself: src/world/gnawerView.js): a flash, a ragged splash, drops of light thrown out.
// The ribbon, the lights and the splash are flat 2D pictures, three cells of one sheet painted in code,
// all ONE instanced draw of light (it covers more than it adds: added to the red ground, green would turn yellow). Everything is made at boot: nothing in play, no shader in play.
// Posed in stop-motion with the rest of the game (the T key): where a gem that comes to him is, is not held.
import * as THREE from 'three';
import { gemAt } from '../game/loot.js';

const CELL = 64, COLS = 3, FX = 1280;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// the sheet: cell 0 a round soft light, cell 1 a streak (soft across, whole along: the ribbon's pieces join),
// cell 2 a ragged splash with spikes thrown out of it (the belly bursting)
const n1p = (x, K, seed) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), w = (k) => hash((((k % K) + K) % K) + seed * 57.3); return w(i) * (1 - u) + w(i + 1) * u; };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function paintSheet() {
  const W = CELL * COLS, data = new Uint8Array(W * CELL * 4);
  for (let j = 0; j < CELL; j++) for (let i = 0; i < W; i++) {
    const x = (((i % CELL) + 0.5) / CELL) * 2 - 1, z = ((j + 0.5) / CELL) * 2 - 1, o = (j * W + i) * 4;
    const r = Math.hypot(x, z), a01 = (Math.atan2(x, z) + Math.PI) / (Math.PI * 2), R = 0.3 + 0.62 * n1p(a01 * 13, 13, 3) ** 2.2;
    const a = i < CELL ? Math.exp(-(x * x + z * z) * 4.2) * Math.max(0, 1 - r) : i < CELL * 2 ? Math.exp(-x * x * 9) * Math.max(0, 1 - Math.abs(x)) : ss(R, R * 0.55, r) * ss(1, 0.9, r);
    data[o] = Math.round(255 * a * a); data[o + 3] = Math.round(255 * a);
  }
  const t = new THREE.DataTexture(data, W, CELL, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

// model: the loaded 'gem' (its parts gem_a ..: one per shape); G: CONFIG.loot (G.view: how they are drawn);
// high(x, z): the ground's height there
export function buildGems(model, G, high = () => 0) {
  const V = G.view, T = V.trail, U = V.under, B = V.burst;
  const shapes = [];
  model.scene.traverse((o) => { if (o.isMesh && /^gem_/.test(o.name)) shapes.push(o); });
  shapes.sort((a, b) => (a.name < b.name ? -1 : 1));
  if (shapes.length < G.kinds) return null;
  const group = new THREE.Group();
  group.name = 'gems';
  const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
  // (lit like everything else, and its picture is its own light on top: the faces read, and it glows in the dark of a storm)
  const material = new THREE.MeshStandardMaterial({ color: new THREE.Color().setScalar(V.lit), map: model.texture, emissiveMap: model.texture, emissive: 0xffffff, emissiveIntensity: V.glow, roughness: V.rough, metalness: 0 });
  const kinds = shapes.slice(0, G.kinds).map((o) => {
    // (turned about its own middle, not its foot: a copy of the shape, moved down by half its height)
    const geo = o.geometry.clone(); geo.computeBoundingBox();
    const mid = (geo.boundingBox.max.y + geo.boundingBox.min.y) / 2; geo.translate(0, -mid, 0);
    const mesh = new THREE.InstancedMesh(geo, material, G.most);
    mesh.name = o.name; mesh.frustumCulled = false; mesh.userData.shadowSet = true; // (a light casts no shadow)
    mesh.setMatrixAt(0, NONE); mesh.count = 1;
    group.add(mesh);
    return { mesh, mid, n: 0 };
  });

  // ---- the flat pictures: the ribbon, the light on the ground, the flash
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(Math.PI / 2); // (flat: x across, z along)
  const aFx = new THREE.InstancedBufferAttribute(new Float32Array(FX * 3), 3);
  aFx.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aFx', aFx);
  const sheet = paintSheet();
  const fxMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: sheet }, tint: { value: new THREE.Color(V.tint) }, bright: { value: V.bright }, cover: { value: V.cover } },
    vertexShader: `attribute vec3 aFx; varying vec2 vUv; varying vec2 vFx;
      void main() { vUv = vec2((aFx.x + 0.02 + uv.x * 0.96) / 3.0, uv.y); vFx = aFx.yz;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 tint; uniform float bright; uniform float cover; varying vec2 vUv; varying vec2 vFx;
      // (it mostly COVERS what is behind it and only partly adds to it: green light purely added to the red ground is yellow)
      void main() { vec4 t = texture2D(map, vUv); float a = t.a * vFx.x; gl_FragColor = vec4(mix(tint, vec3(0.55, 1.0, 0.7), t.r * vFx.y * 0.6) * bright * a, a * cover); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const fx = new THREE.InstancedMesh(geo, fxMat, FX);
  fx.name = 'gemFx'; fx.frustumCulled = false; fx.renderOrder = 5;
  fx.setMatrixAt(0, NONE); fx.count = 1;
  group.add(fx);

  let clock = 0, n = 0, trails = 0, drawn = 0;
  const pops = Array.from({ length: 24 }, () => ({ left: 0 })); let nextPop = 0;
  // the bellies bursting: each a flash, a ragged splash, its light on the ground and drops of light thrown out
  const bursts = Array.from({ length: 24 }, () => ({ age: 99, drops: Array.from({ length: B.drops }, () => ({})) })); let nextBurst = 0, burstN = 0;
  const rnd = (a, b) => a + Math.random() * (b - a); // (how the drops fly is only seen: the view's own dice)
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), cam = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), a3 = new THREE.Vector3(), b3 = new THREE.Vector3(), sc = new THREE.Vector3(), c3 = new THREE.Vector3(), f4 = new THREE.Matrix4(), ax = new THREE.Vector3();
  // one flat picture. how: 'along' (from a to b, turned to the camera), 'flat' (on the ground at a), 'face' (at a, facing the camera)
  const put = (how, a, b, wide, cell, alpha, hot) => {
    if (n >= FX || alpha <= 0.004) return;
    if (how === 'along') { Z.subVectors(b, a); const len = Z.length(); if (len < 1e-4) return; Z.divideScalar(len); Y.copy(cam).addScaledVector(Z, -cam.dot(Z)).normalize(); X.crossVectors(Y, Z).normalize().multiplyScalar(wide); Z.multiplyScalar(len); c3.addVectors(a, b).multiplyScalar(0.5); }
    else { if (how === 'flat') { Y.copy(UP); Z.set(0, 0, 1); X.set(1, 0, 0); } else { Y.copy(cam); X.crossVectors(UP, Y).normalize(); Z.crossVectors(X, Y); } X.multiplyScalar(wide); Z.multiplyScalar(wide); c3.copy(a); }
    f4.makeBasis(X, Y, Z).setPosition(c3);
    fx.setMatrixAt(n, f4); aFx.setXYZ(n, cell, alpha, hot); n++;
  };
  const arc = (g, t, out) => { const [x, z, h] = gemAt(g, t, G); return out.set(x, high(x, z) + h + V.hover, z); };

  return {
    group, sheet,
    // what happened (stepLoot's events): a gem taken leaves a flash where it was
    on(e) {
      if (e.what === 'pop') { // (a belly bursts at e.x, e.z)
        const b = bursts[nextBurst]; nextBurst = (nextBurst + 1) % bursts.length; burstN++;
        b.age = 0; b.x = e.x; b.z = e.z; b.y = high(e.x, e.z) + B.up; b.turn = Math.random() * 6.28;
        for (const d of b.drops) { const a = Math.random() * 6.28, s = rnd(B.speed[0], B.speed[1]); d.vx = Math.sin(a) * s; d.vz = Math.cos(a) * s; d.vy = rnd(B.rise[0], B.rise[1]); d.size = rnd(B.size[0], B.size[1]); d.last = rnd(B.last[0], B.last[1]); }
        return;
      }
      if (e.what !== 'take') return; const p = pops[nextPop]; nextPop = (nextPop + 1) % pops.length; p.left = p.life = V.pop.life; p.x = e.g.x; p.z = e.g.z; p.y = high(e.g.x, e.g.z) + V.chest; },
    // L: the loot; p: the player; dt: seconds; camera: the game's; stop: in stop-motion, at fps poses a second
    update(L, p, dt, camera, stop = true, fps = 12) {
      clock += dt;
      const hold = (t) => (stop ? Math.floor(t * fps + 1e-4) / fps : t), now = hold(clock);
      camera.getWorldDirection(cam).negate();
      for (const k of kinds) k.n = 0;
      n = 0; trails = 0;
      for (const g of L.list) {
        const k = kinds[g.kind]; if (!k || k.n >= G.most) continue;
        const t = hold(g.t), r = hash(g.id * 3.7), seed = hash(g.id * 9.1 + 4);
        let size = V.scale, y;
        if (t < G.fly) {
          // in the air: tumbling, growing out of the body
          arc(g, t, v); y = v.y;
          ax.set(Math.cos(r * 6.28), 0.4, Math.sin(r * 6.28)).normalize(); q.setFromAxisAngle(ax, t * V.tumble + seed * 6.28);
          size *= Math.min(1, 0.45 + (t / G.fly) * 1.4);
        } else {
          const since = t - G.fly, near = g.pull > 0 ? Math.min(1, Math.hypot(p.x - g.x, p.z - g.z) / G.reach) : 1;
          y = high(g.x, g.z) + V.hover + V.bob * Math.sin((now / V.bobTime + r) * 6.28) + (1 - near) * (V.chest - V.hover);
          v.set(g.x, y, g.z);
          q.setFromAxisAngle(UP, now * V.spin + r * 6.28); q.multiply(q2.setFromAxisAngle(ax.set(1, 0, 0), (seed - 0.5) * V.tilt));
          if (since < V.land) size *= 1 + V.pulse * Math.sin((since / V.land) * Math.PI); // (it lands with a throb)
          size *= 0.4 + 0.6 * near; // (smaller as it reaches him)
          if (g.pull <= 0) { const beat = 0.85 + 0.15 * Math.sin((now / V.bobTime + seed) * 6.28); put('flat', a3.set(g.x, high(g.x, g.z) + U.lift, g.z), null, U.size, 0, U.alpha * beat * Math.min(1, since / V.land), 0); }
        }
        v.y += k.mid * size;
        m4.compose(v, q, sc.setScalar(size));
        k.mesh.setMatrixAt(k.n++, m4);
        // the light path: the stretch of its arc flown in the last T.len s, in T.segs pieces, each thinner and fainter
        if (t < G.fly + T.len) {
          const step = T.len / T.segs;
          for (let i = 0; i < T.segs; i++) {
            const ta = Math.min(G.fly, t - i * step), tb = Math.max(0, t - (i + 1) * step); if (ta <= tb) continue;
            const f = 1 - i / T.segs; arc(g, ta, a3); arc(g, tb, b3); a3.y += k.mid * V.scale; b3.y += k.mid * V.scale;
            put('along', a3, b3, T.wide * (0.35 + 0.65 * f), 1, T.alpha * f * f, T.hot * f); trails++;
          }
        }
      }
      for (const o of pops) {
        if (o.left <= 0) continue;
        o.left -= dt; if (o.left <= 0) continue;
        const u = hold(o.life - o.left) / o.life;
        put('face', a3.set(o.x, o.y, o.z), null, V.pop.size * (0.5 + u), 0, (1 - u) * V.pop.alpha, 1);
      }
      for (const b of bursts) {
        if (b.age > B.last[1]) continue;
        b.age += dt; const t = hold(b.age);
        if (t < B.life) { const u = t / B.life;
          put('face', a3.set(b.x, b.y, b.z), null, B.flash * (0.45 + 0.55 * u), 0, (1 - u) ** 1.5, 1);
          put('face', a3, null, B.ring * (0.4 + 0.75 * u), 2, 1 - u * u, 0.25);
          put('flat', a3.set(b.x, b.y - B.up + U.lift, b.z), null, B.ground, 0, 0.6 * (1 - u), 0); }
        for (const d of b.drops) { if (t >= d.last) continue;
          const y = Math.max(b.y - B.up + 0.04, b.y + d.vy * t - 0.5 * B.fall * t * t), u = t / d.last;
          put('face', a3.set(b.x + d.vx * t, y, b.z + d.vz * t), null, d.size * (1 - 0.5 * u), 0, 1 - u * u, 0.6); }
      }
      drawn = 0;
      for (const k of kinds) { if (k.n === 0) k.mesh.setMatrixAt(0, NONE); k.mesh.count = Math.max(1, k.n); k.mesh.instanceMatrix.needsUpdate = true; drawn += k.n; }
      if (n === 0) fx.setMatrixAt(0, NONE);
      fx.count = Math.max(1, n); fx.instanceMatrix.needsUpdate = true; aFx.needsUpdate = true;
    },
    get state() { return { gems: drawn, kinds: kinds.map((k) => k.n), trails, pictures: n, bursts: burstN }; }, // (the tests)
  };
}
