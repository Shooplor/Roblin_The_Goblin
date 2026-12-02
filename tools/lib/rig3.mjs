// Rigged PS1 models built by script (the v3 set, tools/build-models-v3.mjs): a tree of rigid
// parts (glTF nodes, no skinning: hard joints keep the blocky PS1 look) and clips baked from pose
// functions at 30 frames a second.
//
// What makes the v3 rigs move better than v2's:
// - limbs are solved to where they must reach (two-bone IK): hands stay on the weapon in every
//   clip, feet stay planted on the ground while the body moves over them (no sliding, no hovering);
// - a clip only holds the parts it moves (`owns`): the game plays fire / attack over idle / walk,
//   so a soldier shooting on the move keeps walking with his legs;
// - death clips end lying on the ground (`ground`): nothing sinks into it or floats over it.
//
// Geometry is made in each joint's own frame (its origin is the joint; +Z forward, Y up, metres).
// A limb segment hangs down its local -Y from its joint (that is what the IK aims).
import * as THREE from 'three';
import { Mesh, createTexture, mulberry32, loft, ringLoop, sweep, taperBox, prism, place, saveModel, fitBox, quadGrid, quat, mix } from './lowpoly.mjs';

export const smooth = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
export const lerp = (a, b, k) => a + (b - a) * k;
export const lerp3 = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
// keyframes [[t, value], ...] (value: number or array), eased between: the value at t
export function keys(list, t) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) {
    if (t <= list[i][0]) {
      const [t0, a] = list[i - 1], [t1, b] = list[i], k = smooth(t0, t1, t);
      return Array.isArray(a) ? lerp3(a, b, k) : lerp(a, b, k);
    }
  }
  return list.at(-1)[1];
}

// ------------------------------------------------------------------ the texture
// 256 px, cut into named regions by a simple shelf packer; each region painted by its own function
export class Atlas {
  constructor(seed, size = 256) { this.rnd = mulberry32(seed); this.tex = createTexture(size, this.rnd); this.size = size; this.r = {}; this.x = 0; this.y = 0; this.row = 0; }
  add(name, w, h, paint) {
    if (this.x + w > this.size) { this.x = 0; this.y += this.row; this.row = 0; }
    if (this.y + h > this.size) throw new Error(`atlas full at ${name}`);
    const r = (this.r[name] = { x: this.x, y: this.y, w, h });
    this.x += w; this.row = Math.max(this.row, h);
    if (paint) paint(this.tex.pen(r), r, this.rnd);
    return r;
  }
}
// a painted surface: base colour, mottling, square paint chips, grain, a lit top edge and a dark
// bottom one (the sheets' worn-metal and cloth look at PS1 texel size)
export function surface(p, rnd, c, { mottle = 14, chips = 40, grain = 0.05, edges = true, dark = 0.66, light = 1.2, shade = 0.18 } = {}) {
  const D = c.map((x) => x * dark), Lc = c.map((x) => Math.min(250, x * light));
  p.fill(c);
  for (let j = 0; j < mottle; j++) p.blotch(rnd() * p.w, rnd() * p.h, 2 + rnd() * Math.min(p.w, p.h) * 0.14, j % 2 ? D : Lc, 0.22);
  for (let j = 0; j < chips; j++) { const x = Math.floor(rnd() * p.w / 2) * 2, y = Math.floor(rnd() * p.h / 2) * 2; p.rect(x, y, 1 + Math.floor(rnd() * 3), 1 + Math.floor(rnd() * 3), j % 3 ? D : Lc, 0.3 + rnd() * 0.3); }
  if (shade) p.shade((x, y) => 1 + shade / 2 - (y / p.h) * shade);
  if (grain) p.grain(grain);
  if (edges) { p.line(0, 0, p.w - 1, 0, Lc, 0.55); p.line(0, p.h - 1, p.w - 1, p.h - 1, D, 0.6); }
}

// ------------------------------------------------------------------ the rig
export class Rig {
  // maxEdge: faces with longer edges are split (affine textures bend on big ones): 1.25 m close up,
  // more for buildings seen from far off
  // floor: false - parts may go under the ground (a burrowing worm: the ground hides them in the game)
  constructor(name, { atlas, out, kind, script, maxEdge = 1.25, floor = true }) {
    Object.assign(this, { name, atlas, out, kind, script, maxEdge, floor });
    this.joints = []; this.meshes = [];
    this.joint('root', null, [0, 0, 0], { mesh: false });
  }
  get R() { return this.atlas.r; }
  // a joint: parent's name, its place in the parent's frame, a rest turn (Euler XYZ, rad)
  joint(name, parent, at, { mesh = true, rot = null } = {}) {
    const j = { name, parent, at, rot, mesh: mesh ? new Mesh(name) : null };
    this.joints.push(j);
    if (j.mesh) this.meshes.push(j.mesh);
    return j;
  }
  // a shape added to joint j by fn(mesh, regions), then turned and moved as `put` says
  // ({ at, yaw, pitch, roll }: pitch about X, then yaw about Y)
  shape(j, fn, put) { const from = j.mesh.tris.length; fn(j.mesh, this.R); if (put) place(j.mesh, from, put); return j; }
  // a box [x0, y0, z0] - [x1, y1, z1], its top pulled in by tx / tz (a chamfer); faces: other regions per face
  box(j, reg, lo, hi, { tx = 0, tz = 0, faces = {}, skip = [], put } = {}) {
    const F = Object.fromEntries(Object.entries(faces).map(([k, v]) => [k, this.R[v]]));
    return this.shape(j, (m) => taperBox(m, this.R[reg], lo[0], hi[0], lo[1], hi[1], lo[2], hi[2], tx, tz, F, skip), put);
  }
  // an angular loft up Y through sections [y, halfX, halfZ, cz = 0, cx = 0], `sides` corners round,
  // each face projected flat from region `reg` (faces: other regions by the way a face points)
  form(j, reg, sections, sides = 8, { faces = {}, caps = true, put, phase } = {}) {
    const r = this.R[reg];
    const x0 = Math.min(...sections.map((s) => (s[4] || 0) - s[1])), x1 = Math.max(...sections.map((s) => (s[4] || 0) + s[1]));
    const z0 = Math.min(...sections.map((s) => (s[3] || 0) - s[2])), z1 = Math.max(...sections.map((s) => (s[3] || 0) + s[2]));
    const y0 = Math.min(...sections.map((s) => s[0])), y1 = Math.max(...sections.map((s) => s[0]));
    const uvOf = fitBox(r, x0, x1, y0, y1, z0, z1, Object.fromEntries(Object.entries(faces).map(([k, v]) => [k, this.R[v]])));
    const k = sides === 4 ? Math.SQRT2 : 1;
    return this.shape(j, (m) => {
      const loops = sections.map(([y, x, z, cz = 0, cx = 0]) => ringLoop([cx, y, cz], [0, 1, 0], [0, 0, 1], x * k, z * k, sides, phase ?? (sides === 6 ? 0 : Math.PI / sides)));
      loft(m, loops, sections.map((_, i) => i / (sections.length - 1)), r, { sg: 0, uvOf, ...(caps ? { capA: {}, capB: {} } : {}) });
    }, put);
  }
  // a loft through any loops of points (each the same length), projected flat from `reg`
  // convex: every face turned to look away from the middle (for a closed rounded shape whose loops
  // are uneven: the loft's own vote turned a few faces inside out on the Burrower's shell)
  skin(j, reg, loops, { faces = {}, capA = true, capB = true, put, convex = false } = {}) {
    // (the texture's box takes in the end points too: a pointed end past it showed unpainted texture)
    const pts = [...loops.flat(), ...[capA, capB].filter((c) => c && c.p).map((c) => c.p)], b = [0, 1, 2].map((i) => [Math.min(...pts.map((p) => p[i])), Math.max(...pts.map((p) => p[i]))]);
    const uvOf = fitBox(this.R[reg], b[0][0], b[0][1], b[1][0], b[1][1], b[2][0], b[2][1], Object.fromEntries(Object.entries(faces).map(([k, v]) => [k, this.R[v]])));
    return this.shape(j, (m) => {
      const from = m.tris.length;
      loft(m, loops, loops.map((_, i) => i / (loops.length - 1)), this.R[reg], { sg: 0, uvOf, ...(capA ? { capA: capA === true ? {} : capA } : {}), ...(capB ? { capB: capB === true ? {} : capB } : {}) });
      if (convex) {
        const c = [0, 1, 2].map((i) => (b[i][0] + b[i][1]) / 2);
        for (let i = from; i < m.tris.length; i++) {
          const [p, q, s] = m.tris[i].v.map((v) => v.p), n = [0, 1, 2].map((k) => ((q[(k + 1) % 3] - p[(k + 1) % 3]) * (s[(k + 2) % 3] - p[(k + 2) % 3]) - (q[(k + 2) % 3] - p[(k + 2) % 3]) * (s[(k + 1) % 3] - p[(k + 1) % 3])));
          const mid = [0, 1, 2].map((k) => (p[k] + q[k] + s[k]) / 3 - c[k]);
          if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0) m.tris[i].v = [m.tris[i].v[0], m.tris[i].v[2], m.tris[i].v[1]];
        }
      }
    }, put);
  }
  // a limb through points with radii (`ry`: a second radius, flattening it), n sides
  limb(j, reg, points, radii, n = 6, { ry, up, put, tip } = {}) {
    // (its rings need an `up` across the limb: one along Z with up = Z came out flat - no barrels)
    if (!up) { const d = points.at(-1).map((x, i) => x - points[0][i]); up = Math.abs(d[2]) > Math.max(Math.abs(d[0]), Math.abs(d[1])) ? [0, 1, 0] : [0, 0, 1]; }
    const P = tip ? [...points, tip] : points, Rr = tip ? [...radii, 0] : radii;
    const r = this.R[reg], lo = [0, 1, 2].map((k) => Math.min(...P.map((p, i) => p[k] - Rr[i]))), hi = [0, 1, 2].map((k) => Math.max(...P.map((p, i) => p[k] + Rr[i])));
    return this.shape(j, (m) => sweep(m, points.map((p, i) => ({ p, rx: radii[i], ry: ry ? ry[i] : radii[i], v: i / (points.length - 1) })), n, r, { sg: 0, up, uvOf: fitBox(r, lo[0], hi[0], lo[1], hi[1], lo[2], hi[2]), capA: {}, capB: tip ? { p: tip } : {} }), put);
  }
  // an upright n-sided prism / frustum
  prism(j, reg, n, y0, y1, r0, r1, { cx = 0, cz = 0, phase = 0, rz0, rz1, top = true, bottom = true, topReg, put } = {}) {
    const r = this.R[reg], t = this.R[topReg || reg], mid = (q) => [q.x + q.w / 2, q.y + q.h / 2];
    return this.shape(j, (m) => prism(m, n, y0, y1, r0, r1, r, { cx, cz, phase, rz0, rz1, top: top ? { uv: mid(t) } : null, bottom: bottom ? { uv: mid(r) } : null }), put);
  }
  // a flat panel cut into small faces (affine textures bend on big ones)
  panel(j, reg, p00, p10, p11, p01, nu, nv, ref, put) { return this.shape(j, (m) => quadGrid(m, p00, p10, p11, p01, nu, nv, this.R[reg], ref), put); }

  // ---------------------------------------------------------------- baking the clips
  // clips: [{ name, dur, pose(o, t, api), owns: [joint names] (default all), ground(t): 0..1 (how
  // far the lowest point is pulled down onto the floor), loop }]. Returns the triangle count.
  write(clips) {
    const rig = this;
    // long edges split (outline and texture unchanged): affine textures stay put close up
    for (const mesh of rig.meshes) {
      const split = (tri) => {
        const e = tri.v.map((v, i) => Math.hypot(...v.p.map((x, k) => x - tri.v[(i + 1) % 3].p[k]))), long = Math.max(...e), s = (e[0] + e[1] + e[2]) / 2, area = Math.sqrt(Math.max(0, s * (s - e[0]) * (s - e[1]) * (s - e[2])));
        if (long <= rig.maxEdge || area / (long * long) < 0.045) return [tri];
        const i = e.indexOf(long), a = tri.v[i], b = tri.v[(i + 1) % 3], c = tri.v[(i + 2) % 3], m = { p: a.p.map((x, k) => (x + b.p[k]) / 2), uv: a.uv.map((x, k) => (x + b.uv[k]) / 2) };
        return [...split({ v: [a, m, c], sg: tri.sg }), ...split({ v: [m, b, c], sg: tri.sg })];
      };
      mesh.tris = mesh.tris.flatMap(split);
    }
    const restQ = (j) => (j.rot ? quat(...j.rot) : [0, 0, 0, 1]);
    const build = (node) => { const emit = (j) => node(j.name, j.at, rig.joints.filter((c) => c.parent === j.name).map(emit), j.mesh ? j.name : null, j.rot ? { rotation: restQ(j) } : undefined); return emit(rig.joints[0]); };
    const { objects, scene, points } = rig.skeleton();
    const api = makeApi(objects);
    const animations = () => clips.map((clip) => {
      const steps = Math.max(2, Math.ceil(clip.dur * 30)), times = Array.from({ length: steps + 1 }, (_, i) => (i * clip.dur) / steps);
      const owned = new Set(clip.owns || rig.joints.map((j) => j.name));
      const data = Object.fromEntries(rig.joints.map((j) => [j.name, { translation: [], rotation: [], scale: [] }]));
      for (const t of times) {
        rig.rest(objects);
        clip.pose(objects, clip.loop === false || t < clip.dur ? t : 0, api); // (a loop's last frame is its first)
        // nothing goes under the floor; `ground` pulls the lowest point down onto it
        const low = rig.floor ? rig.lowest(objects, scene, points) : 0, k = rig.floor && clip.ground ? clip.ground(t) : 0;
        if (low < 0 || k > 0) { objects.root.position.y -= low < 0 ? low : low * k; }
        for (const j of rig.joints) { const o = objects[j.name], d = data[j.name]; d.translation.push(...o.position.toArray()); d.rotation.push(...o.quaternion.toArray()); d.scale.push(...o.scale.toArray()); }
      }
      const tracks = [];
      for (const j of rig.joints) {
        if (!owned.has(j.name)) continue;
        const rest = { translation: j.at, rotation: restQ(j), scale: [1, 1, 1] };
        for (const [path, values] of Object.entries(data[j.name])) {
          const n = path === 'rotation' ? 4 : 3, first = values.slice(0, n);
          const moves = values.some((v, i) => Math.abs(v - first[i % n]) > 1e-6);
          const off = first.some((v, i) => Math.abs(v - rest[path][i]) > 1e-6);
          if (moves) tracks.push({ node: j.name, path, times, values });
          else if (off) tracks.push({ node: j.name, path, times: [0, clip.dur], values: [...first, ...first] }); // (held away from rest: two keys)
        }
      }
      return { name: clip.name, tracks };
    });
    return saveModel({ name: rig.name, script: rig.script, tex: rig.atlas.tex, meshes: rig.meshes, build, animations, outDir: rig.out, externalTexture: true, kind: rig.kind });
  }
  // the joints as Three.js objects (for posing), and each mesh's corners (for the floor)
  skeleton() {
    const objects = {}, scene = new THREE.Group(), points = {};
    for (const j of this.joints) {
      const o = (objects[j.name] = new THREE.Object3D());
      o.name = j.name;
      (j.parent ? objects[j.parent] : scene).add(o);
      if (j.mesh) points[j.name] = [...new Set(j.mesh.tris.flatMap((t) => t.v.map((v) => v.p.join(','))))].map((s) => new THREE.Vector3(...s.split(',').map(Number)));
    }
    this.rest(objects);
    return { objects, scene, points };
  }
  rest(objects) {
    for (const j of this.joints) { const o = objects[j.name]; o.position.fromArray(j.at); if (j.rot) o.rotation.set(...j.rot); else o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); }
  }
  lowest(objects, scene, points) {
    scene.updateMatrixWorld(true);
    let low = Infinity;
    const v = new THREE.Vector3();
    for (const [n, pts] of Object.entries(points)) { const m = objects[n].matrixWorld; for (const p of pts) low = Math.min(low, v.copy(p).applyMatrix4(m).y); }
    return low;
  }
}

// ------------------------------------------------------------------ posing helpers
function makeApi(o) {
  const V3 = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(...a));
  const root = o.root.parent;
  const update = () => root.updateMatrixWorld(true);
  const world = (name, local = [0, 0, 0]) => { update(); return o[name].localToWorld(V3(local)); };
  // turn obj so that it has world rotation q
  const setWorldQuat = (obj, q) => { update(); const pq = obj.parent.getWorldQuaternion(new THREE.Quaternion()); obj.quaternion.copy(pq.invert().multiply(q)); };
  // put obj at world position p and rotation q
  const setWorld = (obj, p, q) => { update(); obj.position.copy(obj.parent.worldToLocal(V3(p))); if (q) setWorldQuat(obj, q); };
  // turn a segment hanging down its -Y so it points along world `dir`, its +Z towards `pole`
  const aim = (obj, dir, pole) => {
    const y = V3(dir).normalize().negate();
    const z = V3(pole).sub(y.clone().multiplyScalar(V3(pole).dot(y)));
    if (z.lengthSq() < 1e-8) z.set(0, 0, 1).sub(y.clone().multiplyScalar(y.z));
    z.normalize();
    const x = new THREE.Vector3().crossVectors(y, z);
    setWorldQuat(obj, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)));
  };
  // two-bone IK: `upper` (hip / shoulder) and `lower` (knee / elbow, a child of upper straight down
  // its -Y) reach so that the end of lower (`len` down it) is at world `target`; the bend points
  // towards world direction `pole`
  const ik = (upper, lower, len, target, pole) => {
    update();
    const S = o[upper].getWorldPosition(new THREE.Vector3()), T = V3(target), a = o[lower].position.length(), b = len;
    const d = T.clone().sub(S), dist = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, d.length()));
    const n = d.normalize(), P = V3(pole); P.sub(n.clone().multiplyScalar(P.dot(n))).normalize();
    const cos = (a * a + dist * dist - b * b) / (2 * a * dist), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    const E = S.clone().add(n.clone().multiplyScalar(a * cos)).add(P.clone().multiplyScalar(a * sin)), End = S.clone().add(n.clone().multiplyScalar(dist));
    aim(o[upper], E.clone().sub(S), P);
    aim(o[lower], End.clone().sub(E), P);
    return { elbow: E, end: End };
  };
  const qEuler = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
  return { o, V3, update, world, setWorldQuat, setWorld, aim, ik, qEuler };
}

export { mix, quat, THREE };
