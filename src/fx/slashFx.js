// The machete's cut as drawn in the air: a flat 2D crescent of wind where the blade went (the designer,
// 2026-12-02: "a 2D semi circular effect of the wind where he hit should be visible"). Five pictures of
// one sheet painted in code at boot: the crescent half drawn behind the blade, whole, then thinning,
// breaking into lines and drifting outward. It lies level in front of him at the blade's height, from
// his right round to his left (the way the cut goes).
// ONE mesh made at boot, never hidden (shrunk to nothing: what is hidden at boot is compiled when first
// shown - a hitch). Which picture shows depends only on how far the swing has got, so it is the same
// every time and holds still between the stop-motion's poses; it stays where it was cut. View only: it owns no rule.
import * as THREE from 'three';

const CELL = 256, COLS = 3, ROWS = 2, FRAMES = 5;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const n2 = (x, y, seed) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), h = (a, b) => hash(a * 17.13 + b * 91.7 + seed * 33.1);
  return (h(i, j) * (1 - ux) + h(i + 1, j) * ux) * (1 - uy) + (h(i, j + 1) * (1 - ux) + h(i + 1, j + 1) * ux) * uy; };
const ss = (a, b, x) => { if (a === b) return 0; const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// each picture: where the crescent begins and how far its head has got (angles from straight ahead, + to
// his right), its radius and thickness (of the picture's half), how heavy its head is, how strong, how broken
const SHAPE = [
  { tail: 1.5, head: 0.25, R: 0.5, w: 0.13, fat: 1.9, strength: 1, broken: 0 },
  { tail: 1.5, head: -1.5, R: 0.55, w: 0.15, fat: 1.25, strength: 1, broken: 0.05 },
  { tail: 1.4, head: -1.52, R: 0.63, w: 0.13, fat: 1.3, strength: 0.8, broken: 0.4 },
  { tail: 1.25, head: -1.54, R: 0.71, w: 0.1, fat: 1.4, strength: 0.55, broken: 0.7 },
  { tail: 1.0, head: -1.56, R: 0.79, w: 0.07, fat: 1.5, strength: 0.32, broken: 0.9 },
];
// (x across, z ahead: -1 .. 1; k: which picture) -> [how solid, how white]
function paint(x, z, k) {
  const S = SHAPE[k], r = Math.hypot(x, z), a = Math.atan2(-x, z), u = (S.tail - a) / (S.tail - S.head);
  if (u <= 0 || u >= 1) return [0, 0];
  const prof = Math.sin(Math.PI * u ** S.fat) ** 1.05; // (a point at each end, the thickest part towards the head)
  const w = S.w * prof * (0.8 + 0.4 * n2(a * 5, k, 3)); if (w < 0.003) return [0, 0];
  const d = (r - S.R - 0.02 * (n2(a * 3, k, 7) - 0.5)) / w; if (d > 1 || d < -1) return [0, 0];
  // a crisp outer edge (the wind's front), a long feathered inner one
  let al = ss(1, 0.8, d) * ss(-1, 0.1, d);
  // the wind's lines, round with the crescent; then gaps along it as it breaks up
  const lines = ss(0.36, 0.6, n2(r * 46, a * 0.9, 11 + k));
  al *= 1 - (0.62 + 0.38 * S.broken) * (1 - lines) * ss(0.97, 0.55, d);
  al *= 1 - S.broken * ss(0.38, 0.62, n2(a * 4.5, r * 5, 21 + k));
  al *= ss(0, 0.12, u) * ss(1, 0.94, u);
  return [al * S.strength, ss(0.55, 0.95, d) * ss(1, 0.88, d) * (1 - 0.5 * S.broken)];
}
function paintSheet() {
  const W = CELL * COLS, H = CELL * ROWS, data = new Uint8Array(W * H * 4);
  for (let k = 0; k < FRAMES; k++) {
    const cx = (k % COLS) * CELL, cy = Math.floor(k / COLS) * CELL;
    for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) {
      const [al, hot] = paint(((i + 0.5) / CELL) * 2 - 1, ((j + 0.5) / CELL) * 2 - 1, k), o = ((cy + j) * W + cx + i) * 4;
      data[o] = Math.round(255 * Math.min(1, Math.max(0, hot))); data[o + 3] = Math.round(255 * Math.min(1, Math.max(0, al)));
    }
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

// M: CONFIG.melee (its looks: M.fx)
export function buildSlashFx(M) {
  const F = M.fx;
  const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(Math.PI / 2); // (flat: x across, z ahead; the picture's top is +z)
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: paintSheet() }, grid: { value: new THREE.Vector2(COLS, ROWS) }, inset: { value: 1 / CELL }, cell: { value: 0 }, alpha: { value: 0 }, add: { value: F.add }, tint: { value: new THREE.Color(F.tint) } },
    vertexShader: `uniform vec2 grid; uniform float inset; uniform float cell; varying vec2 vUv;
      void main() { vec2 c = vec2(mod(cell, grid.x), floor(cell / grid.x)); vUv = (c + inset + uv * (1.0 - 2.0 * inset)) / grid;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float alpha; uniform float add; uniform vec3 tint; varying vec2 vUv;
      void main() { vec4 t = texture2D(map, vUv); float a = t.a * alpha; vec3 col = mix(tint, vec3(1.0), t.r);
        gl_FragColor = vec4(col * a, a * (1.0 - add)); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'slashFx'; mesh.frustumCulled = false; mesh.renderOrder = 5;
  mesh.scale.setScalar(0);
  let showing = -1;
  return {
    mesh, sheet: mat.uniforms.map.value,
    // k: how far the swing has got (0 .. 1), or -1: no swing; x, y, z: where he stands (y: the ground
    // under him); yaw: the way he aims
    set(k, x = 0, y = 0, z = 0, yaw = 0) {
      const f = k < F.from ? -1 : Math.floor((k - F.from) / F.step);
      const was = showing; showing = f >= 0 && f < FRAMES ? f : -1;
      if (showing < 0) { mesh.scale.setScalar(0); mat.uniforms.alpha.value = 0; return; }
      mat.uniforms.cell.value = showing; mat.uniforms.alpha.value = F.alpha;
      if (was >= 0 && showing >= was) return; // (it stays in the air where it was cut: he may walk on out of it)
      mesh.scale.setScalar(F.size);
      mesh.position.set(x + Math.sin(yaw) * F.ahead, y + F.height, z + Math.cos(yaw) * F.ahead);
      mesh.rotation.y = yaw;
    },
    get state() { return { frame: showing, at: mesh.position.toArray() }; }, // (the tests)
  };
}
