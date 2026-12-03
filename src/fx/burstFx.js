// The enemies' way in, as drawn (the designer, 2026-12-03: "Enemies should burst out of the ground leaving holes
// behind them, make a nicely animated 3D burst with a realistic-looking deep hole leaving a crater-like shape on
// the ground. Don't make the holes too big, the enemies will be small bug-like creatures"):
//   - the PIT: a shaft going down into the dark. The ground is one mesh and is never cut: the shaft is drawn
//     right after the ground and only where it lies BEHIND it (a depth test turned round), and of it only what
//     is seen through the hole's ragged mouth (worked out dot by dot from the eye). What is drawn later - he,
//     the enemies, the rocks - is tested against the ground as ever, so it stands in front of the hole rightly;
//   - the RIM: a ring of earth thrown up round the mouth, dark and damp inside, the ground's own dry colour
//     outside - a small crater;
//   - the CLODS: lumps of earth thrown out as it breaks open; they fly, land and stay lying;
//   - the DUST: flat 2D puffs, a few pictures one after another (stop-motion, like the rest).
// One draw for each of the four, all made at boot; what is not there is shrunk to nothing. View only: it reads
// the holes (src/game/enemies.js: E.holes, each with its age) and owns no rule - the same hole always looks
// the same (its dice are its number).
import * as THREE from 'three';
import { rockGeometry } from '../world/props.js';

const CELL = 96, CELLS = 4;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const n2 = (x, y, seed) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), h = (a, b) => hash(a * 17.13 + b * 91.7 + seed * 33.1);
  return (h(i, j) * (1 - ux) + h(i + 1, j) * ux) * (1 - uy) + (h(i, j + 1) * (1 - ux) + h(i + 1, j + 1) * ux) * uy; };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// the dust's sheet: CELLS puffs in a row - a lumpy cloud, thinner and more broken from one to the next
function dustSheet() {
  const W = CELL * CELLS, data = new Uint8Array(W * CELL * 4);
  for (let k = 0; k < CELLS; k++) for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) {
    const x = ((i + 0.5) / CELL) * 2 - 1, y = ((j + 0.5) / CELL) * 2 - 1, r = Math.hypot(x, y), a = Math.atan2(y, x);
    const R = 0.62 + 0.2 * (n2(a * 1.9 + 9, k, 3) - 0.5) + 0.14 * Math.sin(a * 5 + k * 2);
    const body = ss(R, R * 0.45, r), holes = ss(0.3 + 0.12 * k, 0.75, n2(x * 3.2 + k * 5, y * 3.2, 7 + k));
    const al = body * (1 - holes * (0.35 + 0.2 * k)) * ss(1, 0.85, r), o = (j * W + k * CELL + i) * 4;
    data[o] = Math.round(255 * (0.55 + 0.45 * n2(x * 4, y * 4 + k, 11))); data[o + 3] = Math.round(255 * Math.min(1, Math.max(0, al)));
  }
  const t = new THREE.DataTexture(data, W, CELL, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

// the ring of thrown-up earth, in metres: from inside the mouth out to B.rim[0], B.rim[1] high at its crest
function rimGeometry(B, C) {
  const NA = 30, prof = [[0.86, -0.75], [1.04, 0.28], [1.36, 1], [1.82, 0.42], [B.rim[0] / B.hole, -0.3]]; // [radius in mouth radii, height in crests]
  const NR = prof.length, pos = [], col = [], uv = [], idx = [];
  const lip = new THREE.Color(C.lip), earth = new THREE.Color(C.earth), dry = new THREE.Color(C.dry), c = new THREE.Color();
  for (let a = 0; a < NA; a++) {
    const an = (a / NA) * Math.PI * 2, lump = 0.6 + 0.8 * n2(a * 0.55, 2, 5) * (0.7 + 0.6 * n2(a * 1.7, 9, 6)), wide = 0.9 + 0.3 * n2(a * 0.4, 4, 8); // (uneven all round: thrown, not turned on a wheel)
    for (let r = 0; r < NR; r++) {
      const reach = r < 2 ? 1 : wide, rad = prof[r][0] * B.hole * reach, y = prof[r][1] * B.rim[1] * (prof[r][1] > 0 ? lump : 1);
      pos.push(Math.cos(an) * rad, y, Math.sin(an) * rad);
      const k = r / (NR - 1), shade = 0.8 + 0.4 * n2(a * 0.9 + r * 3, r, 12);
      c.copy(lip).lerp(earth, ss(0, 0.3, k)).lerp(dry, ss(0.25, 0.75, k)).multiplyScalar(shade);
      col.push(c.r, c.g, c.b); uv.push(Math.cos(an) * rad * 1.6, Math.sin(an) * rad * 1.6);
    }
  }
  for (let a = 0; a < NA; a++) for (let r = 0; r < NR - 1; r++) {
    const p = a * NR + r, q = ((a + 1) % NA) * NR + r;
    idx.push(p, q, p + 1, q, q + 1, p + 1); // (their faces up)
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// N: CONFIG.enemies (its burst: N.burst); high(x, z): how high the ground is there; grain: the rocks' fine grain
// (a texture), sun: [x, y, z] where the main light stands
export function buildBurstFx(N, high, grain, sun = [0, 1, 1]) {
  const B = N.burst, C = B.colours, K = B.clods, D = B.dust, MAXH = B.holes + 12, group = new THREE.Group();
  group.name = 'bursts';
  const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
  const many = (geo, mat, n, name) => { const m = new THREE.InstancedMesh(geo, mat, n); m.name = name; m.frustumCulled = false; for (let i = 0; i < n; i++) m.setMatrixAt(i, NONE); return m; };

  // ---- the pit (its own space: the mouth 1 across its half at y = 0, the shaft 1 deep)
  const shaft = new THREE.LatheGeometry([[1.25, 0], [1.02, -0.18], [0.8, -0.55], [0.5, -0.88], [0, -1]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
  const sl = Math.hypot(sun[0], sun[2]) || 1;
  const pitMat = new THREE.ShaderMaterial({
    uniforms: { lip: { value: new THREE.Color(C.lip) }, deep: { value: new THREE.Color(C.deep) }, sun: { value: new THREE.Vector2(sun[0] / sl, sun[2] / sl) } },
    vertexShader: `varying vec3 vL; varying vec3 vEye; varying vec2 vTurn;
      void main() { mat4 m = modelMatrix * instanceMatrix; vL = position; vEye = (inverse(m) * vec4(cameraPosition, 1.0)).xyz;
        vTurn = normalize(vec2(instanceMatrix[0][0], instanceMatrix[0][2])); gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.0); }`,
    // (only what the eye sees through the mouth: where the line from the eye to this dot crosses the ground's level)
    fragmentShader: `uniform vec3 lip; uniform vec3 deep; uniform vec2 sun; varying vec3 vL; varying vec3 vEye; varying vec2 vTurn;
      void main() { vec3 d = vL - vEye; if (d.y > -0.0001) discard;
        vec2 g = vEye.xz + d.xz * (-vEye.y / d.y); float a = atan(g.y, g.x);
        float R = 1.0 + 0.05 * sin(a * 3.0 + 1.7) + 0.035 * sin(a * 7.0 + 0.4) + 0.02 * sin(a * 13.0);
        if (length(g) > R) discard;
        float down = clamp(-vL.y, 0.0, 1.0), wa = atan(vL.z, vL.x);
        float streak = 0.72 + 0.28 * sin(wa * 9.0 + vL.y * 11.0) * sin(wa * 4.0 - vL.y * 5.0);
        // (the wall that looks at the sun catches a little light near the mouth; the hole's own turn undone)
        vec2 n = normalize(vL.xz + 0.0001); vec2 w = vec2(n.x * vTurn.x - n.y * vTurn.y, n.x * vTurn.y + n.y * vTurn.x);
        float lit = max(0.0, -dot(w, sun)) * smoothstep(0.45, 0.0, down);
        vec3 c = mix(lip * streak * (1.0 + 1.1 * lit), deep, smoothstep(0.02, 0.7, down));
        gl_FragColor = vec4(c, 1.0); }`,
    side: THREE.DoubleSide, depthFunc: THREE.GreaterEqualDepth, depthWrite: false,
  });
  const pits = many(shaft, pitMat, MAXH, 'burstPits');
  pits.renderOrder = -1; // (right after the ground, which main.js draws first of all: renderOrder -2)

  // ---- the rim and the clods: earth, lit like the rocks
  const earthMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, map: grain });
  const rims = many(rimGeometry(B, C), earthMat, MAXH, 'burstRims');
  const clods = many(rockGeometry(91, 1), earthMat, MAXH * K.n, 'burstClods');
  const clodColour = new THREE.Color(C.earth).lerp(new THREE.Color(C.dry), 0.25), tint = new THREE.Color();
  for (let i = 0; i < MAXH * K.n; i++) clods.setColorAt(i, tint.copy(clodColour).multiplyScalar(0.75 + 0.5 * hash(i * 3.7)));
  for (let i = 0; i < MAXH; i++) rims.setColorAt(i, tint.set(0xffffff));

  // ---- the dust: flat pictures turned to the eye
  const DMAX = 8 * D.n, dgeo = new THREE.PlaneGeometry(1, 1);
  const aFx = new THREE.InstancedBufferAttribute(new Float32Array(DMAX * 2), 2);
  aFx.setUsage(THREE.DynamicDrawUsage); dgeo.setAttribute('aFx', aFx);
  const sheet = dustSheet(), dustTint = new THREE.Color(D.tint);
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: sheet }, cells: { value: CELLS }, inset: { value: 1 / CELL }, tint: { value: dustTint } },
    vertexShader: `attribute vec2 aFx; uniform float cells; uniform float inset; varying vec2 vUv; varying float vA;
      void main() { vUv = vec2((aFx.x + inset + uv.x * (1.0 - 2.0 * inset)) / cells, uv.y); vA = aFx.y; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 tint; varying vec2 vUv; varying float vA;
      void main() { vec4 t = texture2D(map, vUv); float a = t.a * vA; gl_FragColor = vec4(tint * (0.7 + 0.5 * t.r) * a, a); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const dust = many(dgeo, dustMat, DMAX, 'burstDust');
  dust.renderOrder = 4;
  group.add(pits, rims, clods, dust);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Ys = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let seen = 0, puffs = 0, since = 1, posed = 0;
  return {
    group, sheet, pits, rims, clods, dust,
    get state() { return { holes: seen, dust: puffs, posed }; }, // (the tests)
    // E: the enemies (their holes); camera: the game's; dt: seconds; stop: in stop-motion (posed fps times a second)?; fps
    update(E, camera, dt, stop = false, fps = 12) {
      since += dt;
      if (stop && posed > 0 && since < 1 / fps) return;
      since = 0; posed++;
      camera.getWorldDirection(Z).negate(); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X);
      let h = 0, d = 0;
      for (const o of E.holes) {
        if (h >= MAXH) break;
        const age = stop ? Math.floor(o.age * fps + 1e-6) / fps : o.age, y = high(o.x, o.z), yaw = hash(o.id * 7.1) * Math.PI * 2;
        // it breaks open (a little too far, then settles); a hole that fills up shrinks away
        const t = Math.min(1, age / B.open), open = t * (1 + 0.35 * Math.sin(t * Math.PI)) * (o.out >= 0 ? Math.max(0, 1 - o.out / B.close) : 1);
        const heave = 1 + 0.5 * Math.sin(Math.min(1, age / (B.open * 2.2)) * Math.PI); // (the earth heaves up as it comes through)
        q.setFromAxisAngle(UP, yaw);
        pits.setMatrixAt(h, m4.compose(v.set(o.x, y + 0.015, o.z), q, sc.set(B.hole * open, B.pit * Math.min(1, open), B.hole * open)));
        rims.setMatrixAt(h, m4.compose(v.set(o.x, y - 0.02, o.z), q, sc.set(open, open * heave, open)));
        // the clods: thrown out, then lying where they fell
        for (let j = 0; j < K.n; j++) {
          const s = o.id * 13.7 + j * 5.3, an = yaw + (j / K.n) * Math.PI * 2 + (hash(s) - 0.5) * 0.7, far = lerp(K.far[0], K.far[1], hash(s + 1)), size = lerp(K.size[0], K.size[1], hash(s + 2) ** 1.6);
          const up = lerp(K.up[0], K.up[1], hash(s + 3)), fly = (2 * up) / K.fall, u = Math.min(1, age / fly), tt = u * fly;
          const lx = o.x + Math.cos(an) * far * u, lz = o.z + Math.sin(an) * far * u, air = up * tt - 0.5 * K.fall * tt * tt;
          const spin = (1 - u) * (4 + 6 * hash(s + 4));
          q.setFromEuler(e.set(hash(s + 5) * 6 + spin * 2, hash(s + 6) * 6 + spin, hash(s + 7) * 6 - spin));
          const k = size * Math.min(1, age / 0.05) * (o.out >= 0 ? Math.max(0, 1 - o.out / B.close) : 1);
          clods.setMatrixAt(h * K.n + j, m4.compose(v.set(lx, (u < 1 ? y + 0.1 : high(lx, lz)) + Math.max(0, air) + size * 0.28, lz), q, sc.set(k, k * 0.8, k)));
        }
        // the dust: puffs that swell, drift outwards and thin
        if (age < D.life) for (let j = 0; j < D.n && d < DMAX; j++) {
          const s = o.id * 3.1 + j * 9.7, u = age / D.life, an = (j / D.n) * Math.PI * 2 + hash(s) * 2, out = (0.15 + 0.75 * u) * (0.5 + 0.6 * hash(s + 1)), size = D.size * (0.45 + 0.75 * u) * (0.7 + 0.5 * hash(s + 2));
          v.set(o.x + Math.cos(an) * out, y + 0.2 + (0.35 + 0.9 * hash(s + 3)) * u, o.z + Math.sin(an) * out);
          m4.makeBasis(sc.copy(X).multiplyScalar(size), Ys.copy(Y).multiplyScalar(size), Z).setPosition(v);
          dust.setMatrixAt(d, m4);
          aFx.setXY(d, (Math.floor(age * fps) + j) % CELLS, D.alpha * (1 - u) ** 1.2);
          d++;
        }
        h++;
      }
      seen = h; puffs = d;
      for (let i = h; i < MAXH; i++) { pits.setMatrixAt(i, NONE); rims.setMatrixAt(i, NONE); for (let j = 0; j < K.n; j++) clods.setMatrixAt(i * K.n + j, NONE); }
      for (let i = d; i < DMAX; i++) dust.setMatrixAt(i, NONE);
      pits.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = clods.instanceMatrix.needsUpdate = dust.instanceMatrix.needsUpdate = aFx.needsUpdate = true;
    },
  };
}
