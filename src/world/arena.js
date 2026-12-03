// The map as drawn: the one static map on a desolate red planet (the designer, 2026-12-02: "Mars-looking
// stones, rocks, debris of previous battles" round its edges, which stop the player going further).
// Made in code from CONFIG.arena, seeded - the same every time:
// - the ground: UNEVEN (src/game/ground.js: rolls, bumps, craters), coloured corner by corner so no two
//   places look alike (pale dust, dark patches, scorched bowls), a fine grain laid over it;
// - rocks of every size: pebbles and stones lying about, the larger rocks that stand in the way, and the
//   belt of rocks round the edge;
// - the remains of old battles: bones, skulls, rib cages, half in the ground.
// (The designer, 2026-12-02: "make the ground uneven ... random rocks here and there, small pebbles and
// larger rocks, some holes and some remains of bones or dead body parts that are in the ground".)
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { fbm, noise } from '../game/ground.js';
import { inOutline } from '../game/camera.js';
import { grainTexture, rockGeometry, longBone, ribPiece, skull, spinePiece, ribCage, armPiece } from './props.js';

// the ground's fine grain: sand and grit, nothing big enough to be seen coming round again (the patches
// and stones the eye would catch are real: the colours of the mesh, the pebbles on it)
function dustTexture(seed) {
  const S = 512, c = document.createElement('canvas'), ctx = c.getContext('2d'), rng = createRng(seed);
  c.width = c.height = S;
  ctx.fillStyle = '#d8d8d8'; ctx.fillRect(0, 0, S, S);
  // (soft mottles, drawn again wrapped round the edges so the tiles join)
  for (let i = 0; i < 260; i++) {
    const x = rng.range(0, S), y = rng.range(0, S), r = rng.range(5, 16), g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rng.chance(0.55) ? 'rgba(125,125,125,0.2)' : 'rgba(255,255,255,0.2)'); g.addColorStop(1, 'rgba(160,160,160,0)');
    ctx.fillStyle = g;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { ctx.setTransform(1, 0, 0, 1, x + ox, y + oy); ctx.fillRect(-r, -r, 2 * r, 2 * r); }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < S * S * 0.07; i++) { const v = Math.round(rng.range(125, 248)); ctx.fillStyle = `rgba(${v},${v},${v},0.5)`; ctx.fillRect(rng.int(0, S - 1), rng.int(0, S - 1), 1, 1); }
  // (grit: a dark grain with a lit edge under it)
  for (let i = 0; i < 520; i++) { const x = rng.int(1, S - 3), y = rng.int(1, S - 3); ctx.fillStyle = 'rgba(75,75,75,0.55)'; ctx.fillRect(x, y, 2, 1); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(x, y + 1, 2, 1); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// where the ground's mesh has its lines: `cell` metres apart out to `fine` metres from the middle (where
// the craters must hold their shape), then wider and wider out to `half`
export function gridLines(half, fine, cell) {
  const out = [];
  let x = 0, step = cell;
  while (x < half) { out.push(x); if (x >= fine) step = Math.min(step * 1.35, 5); x += step; }
  out.push(half);
  return [...out.slice(1).reverse().map((v) => -v), ...out];
}

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// The ground's shape and colours on the grid of lines xs, zs (metres): its corners at the ground's heights, coloured
// corner by corner; uv: the dust's grain, going round every A.tile metres.
export function landGeometry(A, G, sun, xs, zs) {
  const L = A.land, C = A.colors, col = (hex) => new THREE.Color(hex);
  {
    const nx = xs.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), colors = new Float32Array(nx * nz * 3);
    const sl = Math.hypot(sun[0], sun[2]) || 1, sunX = sun[0] / sl, sunZ = sun[2] / sl, D = L.cell;
    const base = col(C.floor), pale = col(C.floorPale), dark = col(C.floorDark), scorch = col(C.scorch), c = new THREE.Color();
    for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) {
      const x = xs[k], z = zs[j], h = G.heightAt(x, z);
      pos[i * 3] = x; pos[i * 3 + 1] = h; pos[i * 3 + 2] = z;
      uv[i * 2] = x / A.tile; uv[i * 2 + 1] = z / A.tile;
      // its colour here: wide drifts of pale dust and of darker, redder ground, mottled finer and finer
      const drift = fbm(x / 12, z / 12, L.seed + 100, 3), patch = fbm(x / 3.3, z / 3.3, L.seed + 200, 3), fine = fbm(x / 0.8, z / 0.8, L.seed + 300, 2);
      c.copy(base).lerp(pale, smooth(0.05, 0.6, drift + patch * 0.35)).lerp(dark, smooth(0.1, 0.65, -drift * 0.8 + patch * 0.5) * 0.8);
      let light = 1 + 0.1 * patch + 0.07 * fine + 0.35 * h; // (the dips a little darker, the rises paler)
      // the relief painted stronger than the light alone shows it (the slopes are gentle, the camera high):
      // what leans to the sun paler, what leans away darker - so a hole reads as a hole
      const lean = -((G.heightAt(x + D, z) - G.heightAt(x - D, z)) * sunX + (G.heightAt(x, z + D) - G.heightAt(x, z - D)) * sunZ) / (2 * D);
      light *= 1 + Math.max(-L.relief[1], Math.min(L.relief[2], lean * L.relief[0]));
      // the craters: scorched in the bowl, pale dust thrown out on the ring and beyond
      for (const k of G.craters) {
        const t = Math.hypot(x - k.x, z - k.z) / k.r;
        if (t > 2.2) continue;
        const big = Math.min(1, k.r / 1.2);
        c.lerp(scorch, smooth(0.9, 0.3, t) * (0.42 + 0.2 * fine) * big * big);
        light += 0.14 * Math.exp(-(((t - 1.12) / 0.22) ** 2)) * big;
      }
      // (a soft shade round the foot of what stands on it)
      for (const s of G.solids) { const t = Math.hypot(x - s.x, z - s.z) / s.r; if (t < 1.7) light *= 1 - 0.3 * smooth(1.7, 0.8, t); }
      colors[i * 3] = c.r * light; colors[i * 3 + 1] = c.g * light; colors[i * 3 + 2] = c.b * light;
    }
    const index = new Uint32Array((nx - 1) * (nz - 1) * 6);
    for (let j = 0, n = 0; j < nz - 1; j++) for (let k = 0; k < nx - 1; k++) {
      const a = j * nx + k, b = a + 1, d = a + nx, e = d + 1;
      index[n++] = a; index[n++] = d; index[n++] = b; index[n++] = b; index[n++] = d; index[n++] = e;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.computeVertexNormals();
    return g;
  }
}

// A: CONFIG.arena; G: the ground (createGround in src/game/ground.js)
// sun: [x, y, z] where the main light stands (CONFIG.render.sun.from)
// seen: the outlines on the floor of everything the picture can ever show (src/game/camera.js: seenPast) - where
// that reaches past the belt of rocks, more rocks stand
export function buildArena(A, G, sun = [0, 1, 1], seen = []) {
  const group = new THREE.Group();
  group.name = 'arena';
  const [sx, sz] = A.size, R = A.rocks, L = A.land, S = A.scatter, C = A.colors, rng = createRng(R.seed);
  const col = (hex) => new THREE.Color(hex);

  // ---------------------------------------------------------------- the ground (named 'ground': it takes shadows, casts none)
  // (to be painted - A.paint, src/world/landPaint.js - it is fine as far out as the painting reaches)
  const fineTo = A.paint?.on ? Math.max(sx, sz) / 2 + S.reach + A.paint.reach : 0;
  const dust = new THREE.MeshLambertMaterial({ color: 0xffffff, map: dustTexture(R.seed + 1), vertexColors: true });
  const floor = new THREE.Mesh(landGeometry(A, G, sun, gridLines(sx / 2 + A.ground, Math.max(sx / 2 + L.fine, fineTo), L.cell), gridLines(sz / 2 + A.ground, Math.max(sz / 2 + L.fine, fineTo), L.cell)), dust);
  floor.name = 'ground';
  group.add(floor);

  // ---------------------------------------------------------------- what lies and stands on it
  // every kind is one draw: its copies are collected here, then made in one go
  const kinds = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const put = (kind, x, y, z, rx, ry, rz, w, h, d, color) => {
    if (!kinds.has(kind)) kinds.set(kind, []);
    kinds.get(kind).push({ m: m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), new THREE.Vector3(w, h, d)).clone(), color });
  };
  const rockLight = col(C.rock), rockDark = col(C.rockDark), dusty = col(C.floor);
  const rockColor = (k = rng.next(), dust = 0) => rockDark.clone().lerp(rockLight, k).lerp(dusty, 0.12 + dust);
  const inSolid = (x, z, room = 0) => G.solids.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + room);
  const BIG = 3, MID = 2, SMALL = 3; // (how many different shapes of each size)

  // the belt of rocks round the edge. The first row stands shoulder to shoulder right on the edge (no
  // way through), the rest scattered behind it.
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
    put('rock' + (i % BIG), x, G.heightAt(x, z) + h * 0.14, z, rng.range(-0.4, 0.4), rng.range(0, Math.PI * 2), rng.range(-0.4, 0.4), s * rng.range(0.85, 1.3), h, s * rng.range(0.85, 1.3), rockColor());
  }
  // BEHIND THE BELT, wherever the picture can still look (the designer, 2026-12-03: "I do not want to show that
  // there is more after the rocks" - in the map's corners the camera has to go on, so the rocks do): as thickly
  // as the belt's own back rows, out to R.past metres past the edge
  let behind = 0;
  if (seen.length && R.past > R.band) {
    const brng = createRng(R.seed + 77), per = (R.n - row) / (edge * (R.band - 2)); // (rocks a square metre in the belt's back rows)
    const tries = Math.round(per * R.thick * ((sx + 2 * R.past) * (sz + 2 * R.past) - (sx + 2 * R.band) * (sz + 2 * R.band)));
    for (let i = 0; i < tries; i++) {
      const x = brng.range(-sx / 2 - R.past, sx / 2 + R.past), z = brng.range(-sz / 2 - R.past, sz / 2 + R.past);
      const s = brng.range(R.size[0], R.size[1]) * brng.range(0.6, 1.3), h = s * brng.range(0.55, 1.1), turn = [brng.range(-0.4, 0.4), brng.range(0, Math.PI * 2), brng.range(-0.4, 0.4)], wide = [brng.range(0.85, 1.3), brng.range(0.85, 1.3)], k = brng.next();
      // (not among the belt's front rows; among its back rows too - they are thin, and its four corner squares have none)
      if (Math.abs(x) < sx / 2 + R.front && Math.abs(z) < sz / 2 + R.front) continue;
      if (!seen.some((q) => inOutline(x, z, q, s))) continue; // (never in the picture: no rock needed)
      put('rock' + (i % BIG), x, G.heightAt(x, z) + h * 0.14, z, turn[0], turn[1], turn[2], s * wide[0], h, s * wide[1], rockColor(k));
      behind++;
    }
  }
  // the larger rocks on the map itself: each fills its circle (src/game/ground.js), taller than a shot flies
  const srng = createRng(S.seed);
  for (const s of G.solids) {
    if (s.kind !== 'rock') continue;
    const w = s.r * 2.25, h = Math.max(S.rockTall, w * srng.range(0.8, 1.25));
    put('rock' + (s.id % BIG), s.x, G.heightAt(s.x, s.z) + h * 0.2, s.z, srng.range(-0.2, 0.2), s.yaw, srng.range(-0.2, 0.2), w, h, w * srng.range(0.9, 1.1), rockColor(srng.next()));
  }
  // stones: low and half in the ground, here and there; pebbles: everywhere, thicker round the stones,
  // the rocks and the craters' rings
  const hx = sx / 2 + S.reach, hz = sz / 2 + S.reach, near = [];
  for (let i = 0; i < S.stones; i++) {
    const x = srng.range(-hx, hx), z = srng.range(-hz, hz), w = srng.range(S.stone[0], S.stone[1]);
    if (inSolid(x, z, w * 0.5)) continue;
    const h = w * srng.range(0.45, 0.7);
    put('stone' + (i % MID), x, G.heightAt(x, z) - h * 0.12, z, srng.range(-0.25, 0.25), srng.range(0, Math.PI * 2), srng.range(-0.25, 0.25), w, h, w * srng.range(0.7, 1.1), rockColor(srng.next(), srng.range(0, 0.35)));
    near.push([x, z, w * 0.9]);
  }
  for (const s of G.solids) near.push([s.x, s.z, s.r + 0.25]);
  for (const k of G.craters) if (k.r > 1) near.push([k.x, k.z, k.r * 1.1]);
  for (let i = 0; i < S.pebbles; i++) {
    let x, z;
    if (srng.chance(S.gather) && near.length) { const n = srng.pick(near), a = srng.range(0, Math.PI * 2), d = n[2] + Math.abs(srng.range(-1, 1) + srng.range(-1, 1)) * 0.45; x = n[0] + Math.cos(a) * d; z = n[1] + Math.sin(a) * d; }
    else { x = srng.range(-hx, hx); z = srng.range(-hz, hz); }
    if (inSolid(x, z, -0.1)) continue;
    const w = srng.range(S.pebble[0], S.pebble[1]) * (srng.chance(0.15) ? 1.5 : 1), h = w * srng.range(0.5, 0.85);
    put('pebble' + (i % SMALL), x, G.heightAt(x, z) + h * 0.12, z, srng.range(-0.5, 0.5), srng.range(0, Math.PI * 2), srng.range(-0.5, 0.5), w, h, w * srng.range(0.7, 1.2), rockColor(srng.next(), srng.range(0, 0.5)));
  }

  // ---- the remains. A thing lying on the ground is tipped the way the ground slopes under it.
  const boneLight = col(C.bone), boneDark = col(C.boneDark);
  const boneColor = () => boneLight.clone().lerp(boneDark, srng.range(0, 0.45));
  const tip = (x, z, d = 0.25) => [Math.atan2(G.heightAt(x, z + d) - G.heightAt(x, z - d), 2 * d) * -1, Math.atan2(G.heightAt(x + d, z) - G.heightAt(x - d, z), 2 * d)];
  // lying: (kind, x, z, yaw, how deep it lies, a little extra tilt, its size)
  const lay = (kind, x, z, yaw, deep, tilt, size = 1) => {
    if (inSolid(x, z, 0.15)) return;
    const [tx, tz] = tip(x, z), c = Math.cos(yaw), s = Math.sin(yaw);
    // (the slope, turned into the thing's own directions - near enough for slopes this gentle)
    put(kind, x, G.heightAt(x, z) - deep, z, tx * c - tz * s + srng.range(-tilt, tilt), yaw, tz * c + tx * s + srng.range(-tilt, tilt), size, size, size, boneColor());
  };
  // the great rib cages (they stand in the way: G.solids), their backbones under the ground
  for (const s of G.solids) if (s.kind === 'ribs' && s.first) put('bigRibs', s.cx, G.heightAt(s.cx, s.cz) - S.bigRibsDeep, s.cz, srng.range(-0.06, 0.06), s.yaw, srng.range(-0.08, 0.08), 1, 1, 1, boneColor());
  // the fallen: each a few of a body's bones lying where it fell
  const free = (r) => { for (let n = 0; n < 60; n++) { const x = srng.range(-sx / 2 + 1, sx / 2 - 1), z = srng.range(-sz / 2 + 1, sz / 2 - 1); if (Math.hypot(x, z) > S.clear && !inSolid(x, z, r)) return [x, z]; } return null; };
  const about = (x, z, d) => { const a = srng.range(0, Math.PI * 2), r = srng.range(0.25, d); return [x + Math.cos(a) * r, z + Math.sin(a) * r, srng.range(0, Math.PI * 2)]; };
  for (let i = 0; i < S.fallen; i++) {
    const p = free(1.2); if (!p) continue;
    const yaw = srng.range(0, Math.PI * 2);
    if (i % 2 === 0) lay('cage', p[0], p[1], yaw, S.cageDeep, 0.08); else lay('spine', p[0], p[1], yaw, 0.02, 0.1);
    if (srng.chance(0.75)) { const d = 0.55 + srng.range(0, 0.25); lay('skull', p[0] + Math.sin(yaw) * d, p[1] + Math.cos(yaw) * d, yaw + srng.range(-1.2, 1.2), srng.range(0.03, 0.09), 0.5); }
    for (let k = srng.int(2, 4); k > 0; k--) { const b = about(p[0], p[1], 1.2); lay('bone', b[0], b[1], b[2], srng.range(0.0, 0.03), 0.12); }
    for (let k = srng.int(0, 2); k > 0; k--) { const b = about(p[0], p[1], 1.0); lay('rib', b[0], b[1], b[2], srng.range(-0.005, 0.01), 0.3); }
  }
  // loose ones, anywhere
  for (let i = 0; i < S.bones; i++) { const p = free(0.4); if (p) lay(i % 3 ? 'bone' : 'rib', p[0], p[1], srng.range(0, Math.PI * 2), srng.range(0.0, 0.03), 0.15); }
  for (let i = 0; i < S.skulls; i++) { const p = free(0.4); if (p) lay('skull', p[0], p[1], srng.range(0, Math.PI * 2), srng.range(0.04, 0.1), 0.6); }
  // at the foot of some of the larger rocks: an arm out of the ground, a skull against the stone (inside
  // the room the rock keeps round itself: nobody walks through them)
  const rocksIn = G.solids.filter((s) => s.kind === 'rock');
  for (let i = 0; i < Math.min(S.arms, rocksIn.length); i++) {
    const s = rocksIn[(i * 2) % rocksIn.length], a = srng.range(0, Math.PI * 2), d = s.r + 0.2, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
    put('arm', x, G.heightAt(x, z) - 0.06, z, srng.range(0.25, 0.6), srng.range(0, Math.PI * 2), srng.range(-0.3, 0.3), 1, 1, 1, boneColor());
    const a2 = a + srng.range(1.1, 1.7), x2 = s.x + Math.cos(a2) * (d + 0.02), z2 = s.z + Math.sin(a2) * (d + 0.02);
    put('skull', x2, G.heightAt(x2, z2) + 0.07, z2, srng.range(-0.5, 0.1), Math.atan2(x2 - s.x, z2 - s.z) + srng.range(-0.5, 0.5), srng.range(-0.3, 0.3), 1, 1, 1, boneColor());
  }

  // ---- the shapes and their pictures, then one draw for each kind
  const grain = grainTexture(R.seed + 2);
  const stone = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, map: grain });
  const boneMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, map: grain });
  const shapes = { bone: () => longBone(31), rib: () => ribPiece(32), skull: () => skull(33), spine: () => spinePiece(34), arm: () => armPiece(35),
    cage: () => ribCage(36, [0.17, 0.21, 0.22, 0.2, 0.16], 0.1, 0.022, 1),
    bigRibs: () => ribCage(37, S.bigRibs.map((v) => v * L.ribs.radius), L.ribs.length / (S.bigRibs.length + 0.5), 0.055, 2.3) };
  for (let i = 0; i < BIG; i++) shapes['rock' + i] = () => rockGeometry(R.seed + 60 + i, 3);
  for (let i = 0; i < MID; i++) shapes['stone' + i] = () => rockGeometry(R.seed + 70 + i, 2);
  for (let i = 0; i < SMALL; i++) shapes['pebble' + i] = () => rockGeometry(R.seed + 80 + i, 1);
  const count = {};
  for (const [kind, list] of kinds) {
    const rocky = /^(rock|stone|pebble)/.test(kind), mesh = new THREE.InstancedMesh(shapes[kind](), rocky ? stone : boneMat, list.length);
    mesh.name = kind;
    mesh.frustumCulled = false; // (its copies are all over the map)
    list.forEach((o, i) => { mesh.setMatrixAt(i, o.m); mesh.setColorAt(i, o.color); });
    group.add(mesh);
    count[kind] = list.length;
  }
  return { group, count, floor, dust, sun, behind }; // (behind: how many rocks stand behind the belt)
}
