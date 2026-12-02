// One draw for a whole model (2026-11-26, "optimise before the build"): a figure built of 16-32
// parts was drawn part by part, twice (the picture and the sun's shadows) - a big battle came to
// ~4,900 draws a frame and fell to 20-50 fps. Here the parts' faces are put into ONE mesh,
// skinned rigidly: each part is a "bone" with all of its corners on it, so the parts still move
// exactly as before - the clips, the code that turns a yaw or throws a turret's head, all move the
// same named parts (assets/models/README.md); they just aren't drawn themselves any more (their
// layers are off), the one mesh is drawn in their place.
//
// What still works as before: every part's position, rotation and scale; a part hidden
// (part.visible = false hides it and what hangs from it); the copy's one material (flashes, the
// burnt dark, fading). What does not: giving one part a material of its own - a model that needs
// that (the tank's rolling tracks, the bunker's lit lamps, a hologram) is left in parts.
import * as THREE from 'three';

const merged = new WeakMap(); // (model scene -> { geometry, names }: built once per model, shared by its copies)

// the parts of `scene` (at rest) as one geometry in the scene's own space: each part's corners
// carry its index (skinIndex) with a weight of 1
export function mergedOf(scene) {
  if (merged.has(scene)) return merged.get(scene);
  scene.updateMatrixWorld(true);
  const inv = scene.matrixWorld.clone().invert(), meshes = [];
  scene.traverse((q) => { if (q.isMesh) meshes.push(q); });
  let nv = 0, ni = 0;
  for (const m of meshes) { nv += m.geometry.attributes.position.count; ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
  const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const v = new THREE.Vector3(), mat = new THREE.Matrix4(), nm = new THREE.Matrix3();
  let o = 0, oi = 0;
  meshes.forEach((m, b) => {
    const G = m.geometry, P = G.attributes.position, N = G.attributes.normal, U = G.attributes.uv;
    mat.multiplyMatrices(inv, m.matrixWorld); nm.getNormalMatrix(mat);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(mat); pos.set([v.x, v.y, v.z], (o + i) * 3);
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (o + i) * 3); }
      if (U) uv.set([U.getX(i), U.getY(i)], (o + i) * 2);
      si[(o + i) * 4] = b; sw[(o + i) * 4] = 1;
    }
    if (G.index) for (let i = 0; i < G.index.count; i++) index[oi + i] = G.index.getX(i) + o;
    else for (let i = 0; i < P.count; i++) index[oi + i] = i + o;
    o += P.count; oi += G.index ? G.index.count : P.count;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.userData.shared = true; // (never disposed with one copy)
  const out = { geometry, count: meshes.length };
  merged.set(scene, out);
  return out;
}

// copy: a fresh clone of the model's scene (its parts in the same order as the scene's); scene:
// the model's own scene; mat: the copy's material. Adds the one mesh to the copy and returns it.
export function drawInOne(copy, scene, mat) {
  const { geometry, count } = mergedOf(scene), bones = [];
  copy.traverse((q) => { if (q.isMesh) bones.push(q); });
  if (bones.length !== count) return null; // (not the same model: leave it in parts)
  const one = new THREE.SkinnedMesh(geometry, mat);
  one.name = 'oneDraw';
  one.frustumCulled = false; // (its parts fly about in a death: its bounds at rest would cut them off)
  copy.add(one);
  copy.updateMatrixWorld(true);
  const sk = new THREE.Skeleton(bones);
  one.bind(sk, one.matrixWorld);
  // a hidden part (or one under a hidden part) is drawn shrunk to nothing
  const root = copy, update = sk.update.bind(sk);
  sk.update = () => {
    update();
    for (let i = 0; i < bones.length; i++) {
      let q = bones[i], shown = true;
      while (q && q !== root) { if (!q.visible) { shown = false; break; } q = q.parent; }
      if (!shown) sk.boneMatrices.fill(0, i * 16, i * 16 + 16);
    }
  };
  // the parts themselves are no longer drawn (still there: moved, hidden, asked where they are)
  for (const b of bones) b.layers.disableAll();
  return one;
}
