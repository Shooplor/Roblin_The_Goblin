// A figure of rigid parts BAKED INTO ONE OBJECT, drawn many times in ONE draw (the designer, 2026-12-03, on the
// Gem Gnawer: "baked as one object also since we can have TONS of these on screen at one time").
// The model's file keeps its 40 parts on their joints and its clips (assets/models/README.md); here, once at boot:
//   - every part's corners go into ONE mesh, each corner knowing which part it is of (`part`);
//   - every clip is played through once and each part's place and turn at each pose written into a row of a
//     small table (a float texture: 3 texels a part, one row a pose);
//   - every copy on screen is an instance of that one mesh: where it stands (its matrix) and four numbers of its
//     own (`inst`: which row of the table it is posed by, how white its hit flash is, how much its belly glows, how big
//     its belly is - swollen before it bursts, torn after).
// The graphics card poses each corner from the table. So a horde costs ONE draw (and one more for its shadow),
// no mixers, no joints, nothing per part on the processor - only a matrix and four numbers a copy.
// The poses are held, not blended: the game shows them in stop-motion anyway (12 a second).
// Nothing is made in play: the copies not in use are shrunk to nothing, never hidden (no shader made later).
import * as THREE from 'three';

const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
const GET = ['getX', 'getY', 'getZ', 'getW'];

// model: { scene, clips, texture } (src/render/models.js); most: copies at once; fps: poses a second the clips are
// baked at; loops: names of the clips that go round; glowOf(material) -> 1 if it glows by itself (its picture is
// also its light); glow: how strongly; soft: how rough the glowing parts are; flash: the hit flash's colour.
// Returns { mesh, clips: { name: { from, n, duration, loop } }, frame(name, t), set(i, matrix, row, flash, glow), end(n), parts, faces }
export function bakeHorde(model, { most = 256, fps = 24, loops = [], glowOf = () => 0, glow = 0.6, soft = 0.32, rough = 0.58, flash = 0xffffff } = {}) {
  const scene = model.scene;
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
  if (!meshes.length) return null;

  // ---- one mesh
  let nv = 0, ni = 0;
  for (const m of meshes) { const G = m.geometry; nv += G.attributes.position.count; ni += G.index ? G.index.count : G.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), part = new Float32Array(nv), lit = new Float32Array(nv);
  const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let o = 0, oi = 0;
  meshes.forEach((m, k) => {
    const G = m.geometry, A = G.attributes, n = A.position.count, c = m.material.color, g = glowOf(m.material);
    // (read through getX..: in the single-file build the lists are packed, and these unpack them)
    const put = (to, a, size) => { if (a) for (let i = 0; i < n; i++) for (let q = 0; q < size; q++) to[(o + i) * size + q] = a[GET[q]](i); };
    put(pos, A.position, 3); put(nor, A.normal, 3); put(uv, A.uv, 2);
    for (let i = 0; i < n; i++) {
      col[(o + i) * 3] = (A.color ? A.color.getX(i) : 1) * c.r; col[(o + i) * 3 + 1] = (A.color ? A.color.getY(i) : 1) * c.g; col[(o + i) * 3 + 2] = (A.color ? A.color.getZ(i) : 1) * c.b;
      part[o + i] = k; lit[o + i] = g;
    }
    const faces = G.index ? G.index.count : n;
    if (G.index) for (let i = 0; i < faces; i++) index[oi + i] = G.index.getX(i) + o; else for (let i = 0; i < n; i++) index[oi + i] = i + o;
    o += n; oi += faces;
  });
  // the glowing part's middle and top, as built (it swells about there and hangs torn from there: `inst.w`)
  const heart = new THREE.Vector3();
  { let n = 0, top = -Infinity; for (let i = 0; i < nv; i++) if (lit[i] > 0.5) { heart.x += pos[i * 3]; heart.z += pos[i * 3 + 2]; top = Math.max(top, pos[i * 3 + 1]); n++; } if (n) { heart.x /= n; heart.z /= n; heart.y = top; } }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('part', new THREE.BufferAttribute(part, 1));
  geo.setAttribute('lit', new THREE.BufferAttribute(lit, 1));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  const inst = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  inst.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('inst', inst);

  // ---- the table of poses: every clip played through once
  const mixer = new THREE.AnimationMixer(scene), clips = {};
  let rows = 0;
  for (const [name, clip] of Object.entries(model.clips || {})) {
    const loop = loops.includes(name), n = Math.max(2, Math.round(clip.duration * fps) + (loop ? 0 : 1));
    clips[name] = { from: rows, n, duration: clip.duration, loop };
    rows += n;
  }
  const P = meshes.length, table = new Float32Array(P * 3 * 4 * Math.max(1, rows));
  for (const [name, clip] of Object.entries(model.clips || {})) {
    const C = clips[name], act = mixer.clipAction(clip);
    act.setLoop(THREE.LoopOnce); act.clampWhenFinished = true; act.play();
    for (let f = 0; f < C.n; f++) {
      mixer.setTime(Math.min(clip.duration - 1e-5, C.loop ? (f / C.n) * clip.duration : (f / (C.n - 1)) * clip.duration));
      scene.updateMatrixWorld(true);
      meshes.forEach((m, k) => {
        const e = m.matrixWorld.elements, at = ((C.from + f) * P + k) * 12;
        // (three rows of the part's matrix, a texel each)
        for (let r = 0; r < 3; r++) { table[at + r * 4] = e[r]; table[at + r * 4 + 1] = e[4 + r]; table[at + r * 4 + 2] = e[8 + r]; table[at + r * 4 + 3] = e[12 + r]; }
      });
    }
    act.stop(); mixer.uncacheAction(clip);
  }
  const poses = new THREE.DataTexture(table, P * 3, Math.max(1, rows), THREE.RGBAFormat, THREE.FloatType);
  poses.minFilter = poses.magFilter = THREE.NearestFilter; poses.generateMipmaps = false; poses.needsUpdate = true;

  // ---- one material; the same posing for the picture and for the shadow
  const U = { hordeHeart: { value: heart }, hordePoses: { value: poses }, hordeGlow: { value: glow }, hordeFlash: { value: new THREE.Color(flash) }, hordeSoft: { value: soft } };
  const posed = (sh, full) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float part;
attribute vec4 inst;
attribute float lit;
uniform vec3 hordeHeart;
${full ? 'varying vec3 vHorde;' : ''}
uniform highp sampler2D hordePoses;
mat4 hordePart() {
  int x = int(part + 0.5) * 3, y = int(inst.x + 0.5);
  vec4 a = texelFetch(hordePoses, ivec2(x, y), 0), b = texelFetch(hordePoses, ivec2(x + 1, y), 0), c = texelFetch(hordePoses, ivec2(x + 2, y), 0);
  return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
}`)
      // (the glowing part by inst.w: over 1 swollen that much, under 1 torn - hanging flat from its top, that much of its depth left)
      .replace('#include <begin_vertex>', 'vec3 hordeAt = position;\nif (lit > 0.5) hordeAt = hordeHeart + (hordeAt - hordeHeart) * (inst.w >= 1.0 ? vec3(inst.w) : vec3(0.82 + 0.18 * inst.w, inst.w, 0.82 + 0.18 * inst.w));\nvec3 transformed = (hordePart() * vec4(hordeAt, 1.0)).xyz;');
    if (full) {
      sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = mat3(hordePart()) * normal;\nvHorde = vec3(lit * inst.z, inst.y, lit);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vHorde;\nuniform float hordeGlow;\nuniform float hordeSoft;\nuniform vec3 hordeFlash;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
roughnessFactor = mix(roughnessFactor, hordeSoft, vHorde.z);
totalEmissiveRadiance += diffuseColor.rgb * (vHorde.x * hordeGlow) + hordeFlash * (vHorde.y * 0.35);
diffuseColor.rgb = mix(diffuseColor.rgb, hordeFlash, vHorde.y);`);
    }
  };
  const material = new THREE.MeshStandardMaterial({ map: model.texture || null, vertexColors: true, roughness: rough, metalness: 0 });
  material.onBeforeCompile = (sh) => posed(sh, true);
  material.customProgramCacheKey = () => 'horde';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => posed(sh, false);
  depth.customProgramCacheKey = () => 'horde-depth';

  const mesh = new THREE.InstancedMesh(geo, material, most);
  mesh.customDepthMaterial = depth;
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.frustumCulled = false; // (its copies are all over the map)
  for (let i = 0; i < most; i++) mesh.setMatrixAt(i, NONE);
  mesh.count = 1; // (only the copies in use are sent to the graphics card; never none, so its shader is made at boot)

  return {
    mesh, clips, poses, parts: P, faces: ni / 3, most,
    // the table's row for clip `name` at t seconds (a clip that goes round: t is taken round; one that does not stays on its last pose)
    frame(name, t) {
      const C = clips[name]; if (!C) return 0;
      if (C.loop) { const k = (((t / C.duration) % 1) + 1) % 1; return C.from + Math.min(C.n - 1, Math.floor(k * C.n)); }
      return C.from + Math.max(0, Math.min(C.n - 1, Math.round((t / C.duration) * (C.n - 1))));
    },
    // copy i: where it stands, the row it is posed by, its flash (0..1), its glow (0..1), its glowing part's size (1 as built; over 1 swollen; under 1 torn)
    set(i, matrix, row, fl = 0, gl = 1, big = 1) { mesh.setMatrixAt(i, matrix); inst.array[i * 4] = row; inst.array[i * 4 + 1] = fl; inst.array[i * 4 + 2] = gl; inst.array[i * 4 + 3] = big; },
    // n copies were set this frame: the rest are put away
    end(n) { if (n === 0) mesh.setMatrixAt(0, NONE); mesh.count = Math.max(1, Math.min(most, n)); mesh.instanceMatrix.needsUpdate = true; inst.needsUpdate = true; },
    dispose() { geo.dispose(); material.dispose(); depth.dispose(); poses.dispose(); },
  };
}
