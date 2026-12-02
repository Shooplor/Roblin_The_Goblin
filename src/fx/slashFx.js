// The machete's cut as drawn in the air and on the ground, three flat 2D pictures: the dust where he launches
// from, the wind's lines along his way, and (below) a crescent of wind where the blade went (the designer,
// 2026-12-02: "a 2D semi circular effect of the wind where he hit should be visible"). Five pictures of
// one sheet painted in code at boot: the crescent half drawn behind the blade, whole, then thinning,
// breaking into lines and drifting outward. It lies level in front of him at the blade's height, from
// his right round to his left (the way the cut goes).
// One mesh each, made at boot, never hidden (shrunk to nothing: what is hidden at boot is compiled when first
// shown - a hitch). Which picture shows depends only on the time since the swing began, so it is the same
// every time and holds still between the stop-motion's poses; it stays where it was cut. View only: it owns no rule.
import * as THREE from 'three';

const CELL = 256, COLS = 4, ROWS = 3;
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
// the dust kicked up where he launches from (the designer, 2026-12-02: "the moment where he jumps from. On that
// location, we should see a little bit of dust"): puffs lying on the ground, thrown wider behind him than ahead,
// spreading and thinning over four pictures
const PUFFS = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2 + (hash(i + 3) - 0.5) * 0.5, far: 0.75 + 0.5 * hash(i + 40), r: 0.2 + 0.12 * hash(i + 80) }));
const DUST = [{ out: 0.3, grow: 1, strength: 0.95, broken: 0 }, { out: 0.48, grow: 1.15, strength: 0.8, broken: 0.25 }, { out: 0.62, grow: 1.1, strength: 0.55, broken: 0.55 }, { out: 0.74, grow: 0.95, strength: 0.3, broken: 0.8 }];
function paintDust(x, z, k) {
  const S = DUST[k]; let al = 0, top = 0;
  for (const p of PUFFS) {
    const back = 0.55 + 0.45 * (1 - Math.cos(p.a)) / 2, d = S.out * p.far * back; // (a: 0 = ahead of him; behind, the puffs go further)
    const r = p.r * S.grow, q = Math.hypot(x - Math.sin(p.a) * d, z - Math.cos(p.a) * d) / r;
    if (q < 1) { al = Math.max(al, ss(1, 0.6, q)); top = Math.max(top, ss(0.75, 0.1, q)); }
  }
  al *= 1 - S.broken * ss(0.35, 0.65, n2(x * 7, z * 7, 51 + k));
  return [al * S.strength, top * 0.12];
}
// the wind along the way he is launched ("in the direction in which he plunges, we should see a little bit 2D
// wind effect"): thin lines lying along it, sharp at the front, running out behind; three pictures - whole,
// thinner and further on, then only their ends
const LINES = Array.from({ length: 7 }, (_, i) => ({ x: -0.8 + (1.6 * i) / 6 + (hash(i + 5) - 0.5) * 0.12, from: -0.95 + 0.5 * hash(i + 15), to: 0.25 + 0.65 * hash(i + 25), th: 0.022 + 0.022 * hash(i + 35) }));
const RUSH = [{ cut: 0, on: 0, thin: 1, strength: 1 }, { cut: 0.45, on: 0.12, thin: 0.75, strength: 0.75 }, { cut: 0.8, on: 0.2, thin: 0.5, strength: 0.4 }];
function paintRush(x, z, k) {
  const S = RUSH[k]; let al = 0;
  for (const L of LINES) {
    const to = Math.min(0.97, L.to + S.on), from = L.from + (to - L.from) * S.cut, th = L.th * S.thin * (0.4 + 0.6 * ss(from, to, z)); // (thickest at its front)
    al = Math.max(al, ss(th, th * 0.3, Math.abs(x - L.x)) * ss(from, from + 0.2, z) * ss(to, to - 0.05, z));
  }
  return [al * S.strength, al];
}
// the sheet's cells: [first, how many]
const CELLS = { cut: [0, 5], dust: [5, 4], rush: [9, 3] }, PAINT = { cut: paint, dust: paintDust, rush: paintRush };
function paintSheet() {
  const W = CELL * COLS, H = CELL * ROWS, data = new Uint8Array(W * H * 4);
  for (const [kind, [first, n]] of Object.entries(CELLS)) for (let k = 0; k < n; k++) {
    const cx = ((first + k) % COLS) * CELL, cy = Math.floor((first + k) / COLS) * CELL;
    for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) {
      const [al, hot] = PAINT[kind](((i + 0.5) / CELL) * 2 - 1, ((j + 0.5) / CELL) * 2 - 1, k), o = ((cy + j) * W + cx + i) * 4;
      data[o] = Math.round(255 * Math.min(1, Math.max(0, hot))); data[o + 3] = Math.round(255 * Math.min(1, Math.max(0, al)));
    }
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

// M: CONFIG.melee (its looks: M.fx)
export function buildSlashFx(M) {
  const F = M.fx, sheet = paintSheet();
  const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(Math.PI / 2); // (flat: x across, z ahead; the picture's top is +z)
  const group = new THREE.Group(); group.name = 'slashFx';
  // one flat picture of the sheet: its own cell, strength and colour (the same shader for all three)
  const piece = (name, tint, add) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: sheet }, grid: { value: new THREE.Vector2(COLS, ROWS) }, inset: { value: 1 / CELL }, cell: { value: 0 }, alpha: { value: 0 }, add: { value: add }, tint: { value: new THREE.Color(tint) } },
      vertexShader: `uniform vec2 grid; uniform float inset; uniform float cell; varying vec2 vUv;
        void main() { vec2 c = vec2(mod(cell, grid.x), floor(cell / grid.x)); vUv = (c + inset + uv * (1.0 - 2.0 * inset)) / grid;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D map; uniform float alpha; uniform float add; uniform vec3 tint; varying vec2 vUv;
        void main() { vec4 t = texture2D(map, vUv); float a = t.a * alpha; vec3 col = mix(tint, vec3(1.0), t.r);
          gl_FragColor = vec4(col * a, a * (1.0 - add)); }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name; mesh.frustumCulled = false; mesh.renderOrder = 5;
    mesh.scale.setScalar(0); // (never hidden: see above)
    group.add(mesh);
    return { mesh, mat, showing: -1 };
  };
  // each: the picture, its cells, when it begins (s into the swing), how solid, and where it is laid as it begins
  // (wide, long: half its size, m; ahead: m in front of where he stands; up: m above the ground)
  const D = F.dust, R = F.rush;
  const parts = {
    dust: { ...piece('slashDust', D.tint, 0), cells: CELLS.dust, at: D.at, alpha: D.alpha, wide: D.size, long: D.size, ahead: D.ahead, up: D.lift },
    rush: { ...piece('slashRush', F.tint, F.add), cells: CELLS.rush, at: R.at, alpha: R.alpha, wide: R.wide, long: R.long, ahead: R.ahead, up: R.height },
    cut: { ...piece('slashCut', F.tint, F.add), cells: CELLS.cut, at: F.from * M.time, alpha: F.alpha, wide: F.size, long: F.size, ahead: F.ahead, up: F.height },
  };
  return {
    mesh: group, sheet,
    // k: how far the swing has got (0 .. 1, and on past 1 after it has ended: the time since it began, in
    // swings - the pictures outlive a quick swing), or -1: no swing; x, y, z: where he stands (y: the ground
    // under him); yaw: the way he aims
    set(k, x = 0, y = 0, z = 0, yaw = 0) {
      for (const p of Object.values(parts)) {
        const f = k < 0 || k * M.time < p.at ? -1 : Math.floor((k * M.time - p.at) / F.every + 1e-6);
        const was = p.showing; p.showing = f >= 0 && f < p.cells[1] ? f : -1;
        if (p.showing < 0) { p.mesh.scale.setScalar(0); p.mat.uniforms.alpha.value = 0; continue; }
        p.mat.uniforms.cell.value = p.cells[0] + p.showing; p.mat.uniforms.alpha.value = p.alpha;
        if (was >= 0 && p.showing >= was) continue; // (it stays where it began: he goes on out of it)
        p.mesh.scale.set(p.wide, 1, p.long);
        p.mesh.position.set(x + Math.sin(yaw) * p.ahead, y + p.up, z + Math.cos(yaw) * p.ahead);
        p.mesh.rotation.y = yaw;
      }
    },
    get state() { return { frame: parts.cut.showing, at: parts.cut.mesh.position.toArray(), dust: parts.dust.showing, dustAt: parts.dust.mesh.position.toArray(), rush: parts.rush.showing }; }, // (the tests)
  };
}
