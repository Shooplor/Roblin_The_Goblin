// The map: a STAND-IN made in code for the one static map on a desolate red planet (the designer,
// 2026-12-02: "Mars-looking stones, rocks, debris of previous battles" round its edges, which stop the
// player going further). Red ground and a belt of rocks round the edge, from CONFIG.arena. Nothing here
// is art: the real ground, rocks and wreckage are still to be designed (ART_DIRECTION.md).
import * as THREE from 'three';
import { createRng } from '../core/rng.js';

// the ground's picture: dusty, speckled, a few darker patches and small stones (seeded; it repeats)
function dustTexture(seed) {
  const S = 128, c = document.createElement('canvas'), ctx = c.getContext('2d'), rng = createRng(seed);
  c.width = c.height = S;
  ctx.fillStyle = '#d9d9d9'; ctx.fillRect(0, 0, S, S);
  // (soft patches, drawn again wrapped round the edges so the tiles join)
  for (let i = 0; i < 26; i++) {
    const x = rng.range(0, S), y = rng.range(0, S), r = rng.range(8, 26), dark = rng.chance(0.6), g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, dark ? 'rgba(120,120,120,0.35)' : 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(160,160,160,0)');
    ctx.fillStyle = g;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { ctx.setTransform(1, 0, 0, 1, x + ox, y + oy); ctx.fillRect(-r, -r, 2 * r, 2 * r); }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 900; i++) { const v = Math.round(rng.range(120, 245)); ctx.fillStyle = `rgba(${v},${v},${v},0.5)`; ctx.fillRect(rng.int(0, S - 1), rng.int(0, S - 1), 1, 1); }
  for (let i = 0; i < 40; i++) { const x = rng.int(2, S - 3), y = rng.int(2, S - 3); ctx.fillStyle = 'rgba(70,70,70,0.7)'; ctx.fillRect(x, y, 2, 1); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(x, y - 1, 2, 1); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// a rock: a ball of few faces, its corners pushed in and out (seeded), flat faces
function rockGeometry(rng) {
  const g = new THREE.IcosahedronGeometry(0.5, 1), pos = g.attributes.position, moved = new Map();
  for (let i = 0; i < pos.count; i++) {
    // (the same corner appears in several faces: each copy moved the same way, or the rock would split open)
    const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((n) => n.toFixed(4)).join(',');
    if (!moved.has(key)) moved.set(key, rng.range(0.72, 1.18));
    const k = moved.get(key);
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

export function buildArena(A) {
  const group = new THREE.Group();
  group.name = 'arena';
  const [sx, sz] = A.size, R = A.rocks, rng = createRng(R.seed);
  // the ground, well past the edge (named 'ground': it takes shadows, casts none)
  const gx = sx + 2 * A.ground, gz = sz + 2 * A.ground, tex = dustTexture(R.seed + 1);
  tex.repeat.set(gx / A.tile, gz / A.tile);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(gx, gz), new THREE.MeshLambertMaterial({ color: A.colors.floor, map: tex }));
  floor.rotation.x = -Math.PI / 2;
  floor.name = 'ground';
  group.add(floor);
  // the belt of rocks round the edge: one draw, each rock its own size, turn and shade. The first row
  // stands shoulder to shoulder right on the edge (no way through), the rest scattered behind it.
  const rocks = new THREE.InstancedMesh(rockGeometry(rng), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), R.n);
  rocks.name = 'rocks';
  rocks.frustumCulled = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), light = new THREE.Color(A.colors.rock), dark = new THREE.Color(A.colors.rockDark);
  const edge = 2 * (sx + sz), row = Math.round(R.n * 0.55);
  // a point on the edge, t metres round it, pushed `out` metres outwards
  const onEdge = (t, out) => {
    t = ((t % edge) + edge) % edge;
    if (t < sx) return [t - sx / 2, -sz / 2 - out];
    if (t < sx + sz) return [sx / 2 + out, t - sx - sz / 2];
    if (t < 2 * sx + sz) return [sx / 2 - (t - sx - sz), sz / 2 + out];
    return [-sx / 2 - out, sz / 2 - (t - 2 * sx - sz)];
  };
  for (let i = 0; i < R.n; i++) {
    const first = i < row, s = rng.range(R.size[0], R.size[1]) * (first ? 1 : rng.range(0.5, 1.3));
    const [x, z] = first ? onEdge((i / row) * edge + rng.range(-0.5, 0.5), rng.range(0.6, 1.6) + s * 0.25) : onEdge(rng.range(0, edge), rng.range(2, R.band) + s * 0.3);
    const h = s * rng.range(0.55, 1.1);
    e.set(rng.range(-0.4, 0.4), rng.range(0, Math.PI * 2), rng.range(-0.4, 0.4));
    m.compose(new THREE.Vector3(x, h * 0.18, z), q.setFromEuler(e), new THREE.Vector3(s * rng.range(0.85, 1.3), h, s * rng.range(0.85, 1.3)));
    rocks.setMatrixAt(i, m);
    rocks.setColorAt(i, c.copy(dark).lerp(light, rng.next()));
  }
  group.add(rocks);
  return { group };
}
