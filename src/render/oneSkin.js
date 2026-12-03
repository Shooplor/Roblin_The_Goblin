// A skinned figure baked into ONE object (the designer, 2026-12-03: "make them like pre-baked so that it sees always
// only one object instead of many"). A character's builder writes one mesh per material (tools/lib/skin.mjs: skin,
// cloth, leather, metal, ...) - twelve for Roblin, each a draw of its own and another for every shadow. Here, once at
// boot, their corners are put into one mesh on the same skeleton with ONE material; what the materials differed in is
// carried by each corner instead:
//   surf (4 numbers): how rough, how metallic, is it wrapped in the model's picture (1 / 0), is it seen from both
//                     sides (1 / 0: a face of the others turned away is thrown out, as before);
//   glow (3 numbers): its own light.
// The joints, the clips and the code that turns joints are untouched: only what is drawn changes.
//
// A part can still be hidden: the parts named in `last` are put at the end of the list of faces, and hide(true) draws
// the list without them (Roblin's pistol while he holds his cup). parts: each old mesh's name -> its corners
// { from, count } in the one mesh (the pistol's mouth is measured on them).
//
// A LIGHT COPY FOR HIS SHADOW (shadowCell > 0; the designer, 2026-12-03: "Lighter Roblin first"): a shadow is a
// blurred outline, and every shadow drew all of his faces again. A second list of faces is made from the same
// corners: the corners that share a small cube of space (shadowCell metres, as built, at rest) and the same joint
// are taken as one, and the faces that fall to nothing are dropped - about a tenth are left. The shadows draw that
// list (onBeforeShadow / onAfterShadow), the picture the whole one. No corner is added and nothing more is drawn.
import * as THREE from 'three';

const GET = ['getX', 'getY', 'getZ', 'getW'];

// scene: the model's scene (its skinned meshes are taken out of it, the one mesh put in); texture: the model's
// picture; textured: the names of the materials wrapped in it; metalMost: no corner more metallic than this;
// last: names of meshes that hide(true) puts away.
// Returns { mesh, material, parts, hide(on), beam(colour, k) } or null when there is nothing to bake.
export function bakeSkin(scene, { texture = null, textured = new Set(), metalMost = 1, last = [], shadowCell = 0 } = {}) {
  const meshes = [];
  scene.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  if (!meshes.length) return null;
  const first = meshes[0];
  // (one skeleton, bound the same way: anything else is not one figure)
  for (const m of meshes) if (m.skeleton.bones.length !== first.skeleton.bones.length || !m.bindMatrix.equals(first.bindMatrix) || !m.matrix.equals(first.matrix) || m.parent !== first.parent) return null;
  const order = [...meshes.filter((m) => !last.includes(m.name)), ...meshes.filter((m) => last.includes(m.name))];
  let nv = 0, ni = 0;
  for (const m of order) { const G = m.geometry; nv += G.attributes.position.count; ni += G.index ? G.index.count : G.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), surf = new Float32Array(nv * 4), glow = new Float32Array(nv * 3);
  let index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const parts = {};
  let o = 0, oi = 0, shownFaces = 0;
  for (const m of order) {
    const G = m.geometry, A = G.attributes, n = A.position.count, mt = m.material;
    // (read through getX..getW: in the single-file build the lists are packed - interleaved, whole numbers - and these unpack them)
    const put = (to, a, size) => { if (a) for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) to[(o + i) * size + k] = a[GET[k]](i); };
    put(pos, A.position, 3); put(nor, A.normal, 3); put(uv, A.uv, 2); put(si, A.skinIndex, 4); put(sw, A.skinWeight, 4);
    const c = mt.color, e = mt.emissive, ei = mt.emissiveIntensity ?? 1, both = mt.side === THREE.DoubleSide ? 1 : 0, wrapped = texture && textured.has(mt.name) && A.uv ? 1 : 0;
    for (let i = 0; i < n; i++) {
      // (its painted colour times its material's own)
      col[(o + i) * 3] = (A.color ? A.color.getX(i) : 1) * c.r; col[(o + i) * 3 + 1] = (A.color ? A.color.getY(i) : 1) * c.g; col[(o + i) * 3 + 2] = (A.color ? A.color.getZ(i) : 1) * c.b;
      surf.set([mt.roughness, Math.min(mt.metalness, metalMost), wrapped, both], (o + i) * 4);
      glow.set([e.r * ei, e.g * ei, e.b * ei], (o + i) * 3);
    }
    const faces = G.index ? G.index.count : n;
    if (G.index) for (let i = 0; i < faces; i++) index[oi + i] = G.index.getX(i) + o;
    else for (let i = 0; i < n; i++) index[oi + i] = i + o;
    parts[m.name] = { from: o, count: n };
    o += n; oi += faces;
    if (!last.includes(m.name)) shownFaces = oi;
  }
  // the light copy for the shadows: its faces after the whole list's - first those always drawn, then those of `last`
  let lightAll = 0, lightShown = 0;
  if (shadowCell > 0) {
    const one = new Map(), to = new Uint32Array(nv), light = [];
    for (let i = 0; i < nv; i++) {
      let j = 0; for (let k = 1; k < 4; k++) if (sw[i * 4 + k] > sw[i * 4 + j]) j = k; // (the joint that holds it most)
      const key = si[i * 4 + j] + ':' + Math.floor(pos[i * 3] / shadowCell) + ',' + Math.floor(pos[i * 3 + 1] / shadowCell) + ',' + Math.floor(pos[i * 3 + 2] / shadowCell);
      let r = one.get(key); if (r === undefined) one.set(key, r = i);
      to[i] = r;
    }
    for (let f = 0; f < ni; f += 3) {
      if (f === shownFaces) lightShown = light.length;
      const a = to[index[f]], b = to[index[f + 1]], c = to[index[f + 2]];
      if (a !== b && b !== c && a !== c) light.push(a, b, c);
    }
    if (shownFaces === ni) lightShown = light.length;
    lightAll = light.length;
    const both = new index.constructor(ni + lightAll); both.set(index); both.set(light, ni);
    index = both;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geometry.setAttribute('surf', new THREE.BufferAttribute(surf, 4));
  geometry.setAttribute('glow', new THREE.BufferAttribute(glow, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.userData.shared = true;

  // ONE material. beam: a light from inside over the whole figure (rgb, how much 0..1): the teleport's green.
  const U = { beam: { value: new THREE.Vector4(0, 0, 0, 0) } };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, map: texture, side: THREE.DoubleSide });
  material.name = 'baked';
  const proto = THREE.Material.prototype;
  material.onBeforeCompile = (s) => {
    s.uniforms.bakedBeam = U.beam;
    s.vertexShader = 'attribute vec4 surf;\nattribute vec3 glow;\nvarying vec4 vSurf;\nvarying vec3 vGlow;\n' + s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSurf = surf; vGlow = glow;');
    s.fragmentShader = 'varying vec4 vSurf;\nvarying vec3 vGlow;\nuniform vec4 bakedBeam;\n' + s.fragmentShader
      // (a face seen from behind is drawn only where its part was two-sided)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (!gl_FrontFacing && vSurf.w < 0.5) discard;')
      // (the picture only on the parts wrapped in it)
      .replace('#include <map_fragment>', '#ifdef USE_MAP\n  diffuseColor.rgb *= mix(vec3(1.0), texture2D(map, vMapUv).rgb, vSurf.z);\n#endif')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = mix(vGlow, bakedBeam.rgb, bakedBeam.a);');
    proto.onBeforeCompile.call(material, s); // (then the patch every material gets: src/render/ps1.js)
  };
  material.customProgramCacheKey = () => 'bakedSkin' + proto.customProgramCacheKey.call(material);

  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = 'baked';
  mesh.frustumCulled = false; // (a skinned figure's box is its rest pose's: it would be culled wrongly)
  mesh.position.copy(first.position); mesh.quaternion.copy(first.quaternion); mesh.scale.copy(first.scale);
  first.parent.add(mesh);
  mesh.bind(first.skeleton, first.bindMatrix);
  for (const m of meshes) { m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); }
  // (which faces are drawn: the whole list in the picture, the light one in every shadow)
  let hidden = false;
  const whole = () => geometry.setDrawRange(0, hidden ? shownFaces : ni);
  whole();
  if (lightAll) { mesh.onBeforeShadow = () => geometry.setDrawRange(ni, hidden ? lightShown : lightAll); mesh.onAfterShadow = whole; }

  return {
    mesh, material, parts,
    // the parts named in `last` put away (true) or drawn again
    hide(on) { hidden = !!on; whole(); },
    faces: { whole: ni / 3, shadow: lightAll / 3 }, // (how many faces the picture draws, and a shadow)
    // lit from inside by `colour` (a THREE.Color), k = 0..1 (0: only its own glow)
    beam(colour, k) { U.beam.value.set(colour?.r ?? 0, colour?.g ?? 0, colour?.b ?? 0, colour ? k : 0); },
  };
}
