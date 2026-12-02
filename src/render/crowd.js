// Every copy of a model drawn in ONE draw (the designer, 2026-11-28: "while playtesting let's make sure the game runs
// buttery smooth" - a field packed with ~460 figures ran at 20 fps, held up by the processor: each figure was a draw of
// its own, twice with the sun's shadows, each sending its own bones - src/render/oneDraw.js - and its ~30 parts were
// worked out and walked through by three.js three times a frame though none is drawn itself).
//
// Nothing about a figure changes: its parts are still moved by its clips and by code, hidden, coloured and flashed
// through its own material, exactly as before. What changes is how it reaches the screen. Each copy has a row of a
// shared texture (its slot): a 4 x 4 matrix per part - where the part is in the copy, from its place at rest - then its
// colour, its glow and the copy's own place in the world. Every frame, after the scene's positions are worked out and
// before anything is drawn (fill, from the scene's onBeforeRender), the rows of the copies shown near the camera's view
// are written, and the model is drawn once for all of them. A part hidden is written as nothing (its corners at one
// point), as before.
//
// A copy's pose (its parts in it) and its place (the copy in the world) are written apart: in a crowded field (thin > 0)
// each pose is written every second (or third) frame, the copies taking turns, while every copy's place is written
// every frame - a figure moves smoothly; only its limbs step at 30 (20) a second. Its clips step likewise
// (thinStep, read by src/world/forcesView.js tick).
//
// The copies' own materials are not drawn; they hold what the game sets on them (color, emissive), read here.
// Not for a copy that is see-through (fading by opacity) or gives one part a material of its own: those stay as before.
import * as THREE from 'three';
import { mergedOf } from './oneDraw.js';

const crowds = new Map(); // (a model's scene -> its crowd)
let parent = null; // (where the crowds' meshes go: a group of the scene, never moved)
let frameNo = 0, thin = 0, shownLast = 0;

// the group the crowds are drawn in (its world must stay where it is)
export function crowdParent(group) { parent = group; for (const c of crowds.values()) if (!c.mesh.parent) parent.add(c.mesh); }
// how thinly poses are refreshed: 0 every frame, 1 every second frame, 2 every third (src/main.js: the governor)
export function setCrowdThin(k) { thin = Math.max(0, Math.min(2, k | 0)); }
export const crowdThin = () => thin;
// the clips' step in a crowded field (s; 0: every frame) - in step with the poses
export const thinStep = () => (thin ? (thin + 1) / 60 : 0);
// how many copies were drawn last frame, every crowd together
export const crowdShown = () => shownLast;

const VERT_HEAD = `uniform highp sampler2D crowdTex;
uniform int crowdN;
attribute vec4 skinIndex;
attribute float crowdSlot;
#ifdef CROWD_TINT
flat varying vec3 vCrowdTint;
flat varying vec3 vCrowdEmi;
#endif
mat4 crowdAt(int x, int y) {
  return mat4(texelFetch(crowdTex, ivec2(x, y), 0), texelFetch(crowdTex, ivec2(x + 1, y), 0), texelFetch(crowdTex, ivec2(x + 2, y), 0), texelFetch(crowdTex, ivec2(x + 3, y), 0));
}
`;
// (the copy's place times the part's matrix; the normal and the position through it; the colour and glow once a copy)
function patchVertex(src, tint) {
  return (tint ? '#define CROWD_TINT\n' : '') + VERT_HEAD + src
    .replace('#include <skinbase_vertex>', `int crowdY = int(crowdSlot);
  mat4 crowdM = crowdAt(crowdN * 4 + 2, crowdY) * crowdAt(int(skinIndex.x) * 4, crowdY);
#ifdef CROWD_TINT
  vCrowdTint = texelFetch(crowdTex, ivec2(crowdN * 4, crowdY), 0).rgb;
  vCrowdEmi = texelFetch(crowdTex, ivec2(crowdN * 4 + 1, crowdY), 0).rgb;
#endif`)
    .replace('#include <skinnormal_vertex>', 'objectNormal = mat3(crowdM) * objectNormal;')
    .replace('#include <skinning_vertex>', 'transformed = (crowdM * vec4(transformed, 1.0)).xyz;');
}

function makeCrowd(scene, map) {
  const { geometry: merged, count } = mergedOf(scene);
  // (each part at rest, in the model's own space: what its matrix in the copy is measured from)
  scene.updateMatrixWorld(true);
  const inv = scene.matrixWorld.clone().invert(), rest = [];
  scene.traverse((q) => { if (q.isMesh) rest.push(new THREE.Matrix4().multiplyMatrices(inv, q.matrixWorld).invert()); });
  const geo = new THREE.InstancedBufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'skinIndex']) geo.setAttribute(k, merged.attributes[k]);
  geo.setIndex(merged.index);
  geo.instanceCount = 0;
  geo.userData.shared = true;
  const U = { tex: { value: null }, n: { value: count } };
  const proto = THREE.Material.prototype;
  const mat = new THREE.MeshLambertMaterial({ map });
  mat.onBeforeCompile = (s) => {
    s.uniforms.crowdTex = U.tex; s.uniforms.crowdN = U.n;
    s.vertexShader = patchVertex(s.vertexShader, true);
    s.fragmentShader = 'flat varying vec3 vCrowdTint;\nflat varying vec3 vCrowdEmi;\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= vCrowdTint;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vCrowdEmi;');
    proto.onBeforeCompile.call(mat, s); // (then the PS1 look's own patch, as on every material: src/render/ps1.js)
  };
  mat.customProgramCacheKey = () => 'crowd' + proto.customProgramCacheKey.call(mat);
  // (the sun's shadow: drawn from the same rows)
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => { s.uniforms.crowdTex = U.tex; s.uniforms.crowdN = U.n; s.vertexShader = patchVertex(s.vertexShader, false); };
  depth.customProgramCacheKey = () => 'crowdDepth';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'crowd'; mesh.frustumCulled = false; mesh.customDepthMaterial = depth;
  mesh.matrixAutoUpdate = false;
  if (parent) parent.add(mesh);
  const c = { count, w: count * 4 + 6, rest, geo, mat, depth, mesh, U, cap: 0, data: null, slots: null, members: new Set(), free: [], next: 0 };
  room(c, 64);
  return c;
}
// room for n slots: a bigger texture and slot list, the rows written so far kept (the same uniform: no shader made anew)
function room(c, n) {
  if (n <= c.cap) return;
  const cap = Math.max(n, c.cap * 2), data = new Float32Array(c.w * cap * 4);
  if (c.data) data.set(c.data);
  const t = new THREE.DataTexture(data, c.w, cap, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  c.U.tex.value?.dispose();
  c.U.tex.value = t; c.data = data; c.cap = cap;
  c.slots = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
  c.slots.setUsage(THREE.DynamicDrawUsage);
  c.geo.setAttribute('crowdSlot', c.slots);
  c.geo._maxInstanceCount = cap; // (three.js reads it from the first instanced list only and keeps it: grown, told again)
}

// Draw copy `copy` (a fresh clone of model `scene`) through its model's crowd; mat: the copy's own material, whose
// colour and glow are read each frame. Returns false when it can't be (not the same model).
export function joinCrowd(copy, scene, mat) {
  if (!crowds.has(scene)) crowds.set(scene, makeCrowd(scene, mat.map));
  const c = crowds.get(scene), bones = [];
  copy.traverse((q) => { if (q.isMesh) bones.push(q); });
  if (bones.length !== c.count) return false;
  for (const b of bones) b.layers.disableAll(); // (the parts themselves are not drawn: still moved, hidden, asked where they are)
  const slot = c.free.length ? c.free.pop() : c.next++;
  room(c, c.next);
  const m = { root: copy, bones, mat, shown: copy.visible, slot, posed: -1 };
  // The copy and its parts are kept out of three.js's own passes: to three it is hidden (so it isn't walked through to
  // be drawn) and the scene's pass leaves it be (crowdHeld: src/render/staticMatrices.js). What the game sets as its
  // `visible` is kept here; fill works out its place every frame, its parts when it is shown near the view. (A part's
  // place asked for between frames - getWorldPosition - is worked out then, from the copy's place, a frame old.)
  Object.defineProperty(copy, 'visible', { configurable: true, get: () => false, set: (v) => { m.shown = v; } });
  copy.matrixWorldAutoUpdate = false; copy.crowdHeld = true;
  c.members.add(m);
  mat.addEventListener('dispose', () => { if (c.members.delete(m)) c.free.push(m.slot); }); // (the copy put away)
  return true;
}

// is it in a scene and shown (it and all over it)?
function shownIn(o) {
  for (let q = o; q; q = q.parent) { if (!q.visible) return false; if (q.isScene) return true; }
  return false;
}
const M = new THREE.Matrix4(), W = new THREE.Matrix4(), I = new THREE.Matrix4(), frustum = new THREE.Frustum(), sphere = new THREE.Sphere(), PV = new THREE.Matrix4();
export const CROWD_REACH = 9; // (m round a copy's middle that may be in the picture - a part thrown in a death, its shadow)
// a copy's pose: each part's matrix in the copy (the copy's place held at nothing while its parts are worked out, then
// put back - a part's place asked for later is worked out again from the copy's real place)
function pose(c, m, row) {
  const r = m.root, d = c.data;
  W.copy(r.matrixWorld); r.matrixWorld.identity();
  for (const ch of r.children) ch.updateMatrixWorld(true);
  r.matrixWorld.copy(W);
  let loose = false;
  for (let b = 0; b < c.count; b++) {
    const bone = m.bones[b];
    let shown = true, q = bone;
    for (; q && q !== r; q = q.parent) if (!q.visible) { shown = false; break; }
    if (shown && !q) { // (a part taken out of the copy - a creature torn apart: its pieces fly on their own)
      loose = true;
      for (q = bone; q; q = q.parent) if (!q.visible && q !== r) { shown = false; break; }
      if (shown) { bone.updateWorldMatrix(true, false); M.multiplyMatrices(I.copy(W).invert(), bone.matrixWorld).multiply(c.rest[b]); d.set(M.elements, row + b * 16); continue; }
    }
    if (shown) { M.multiplyMatrices(bone.matrixWorld, c.rest[b]); d.set(M.elements, row + b * 16); }
    else d.fill(0, row + b * 16, row + b * 16 + 16);
  }
  return loose;
}
// every crowd's rows (called once a frame after the scene has worked its own positions out - the copies' parents among
// them - and before the sun's shadows are drawn: the scene's onBeforeRender)
export function fillCrowds(camera) {
  frameNo++;
  if (camera) frustum.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let all = 0;
  for (const c of crowds.values()) {
    const d = c.data, sl = c.slots.array;
    let i = 0;
    for (const m of c.members) {
      // (the copy's own place, always: a part's place asked for between frames is worked out from it)
      const r = m.root;
      if (!r.parent) continue;
      if (r.matrixAutoUpdate) r.updateMatrix();
      r.matrixWorld.multiplyMatrices(r.parent.matrixWorld, r.matrix);
      if (!m.shown || !shownIn(r.parent)) { m.posed = -1; continue; }
      if (camera && !frustum.intersectsSphere(sphere.set(sphere.center.setFromMatrixPosition(r.matrixWorld), CROWD_REACH * Math.max(1, r.scale.x)))) { m.posed = -1; continue; }
      const row = m.slot * c.w * 4;
      // its pose: every frame, or in turns when the field is crowded (a copy just come into view, or one torn apart: now)
      if (m.posed !== frameNo - 1 || m.loose || !thin || (frameNo + m.slot) % (thin + 1) === 0) m.loose = pose(c, m, row);
      m.posed = frameNo;
      const t = row + c.count * 16, col = m.mat.color, em = m.mat.emissive;
      d[t] = col.r; d[t + 1] = col.g; d[t + 2] = col.b; d[t + 3] = 1;
      d[t + 4] = em.r; d[t + 5] = em.g; d[t + 6] = em.b; d[t + 7] = 1;
      d.set(r.matrixWorld.elements, t + 8);
      sl[i++] = m.slot;
    }
    c.geo.instanceCount = i;
    c.mesh.visible = i > 0;
    if (i) { c.U.tex.value.needsUpdate = true; c.slots.needsUpdate = true; }
    all += i;
  }
  shownLast = all;
}
// (the tests: how many copies each crowd drew last)
export const crowdCounts = () => [...crowds.values()].map((c) => c.geo.instanceCount);
