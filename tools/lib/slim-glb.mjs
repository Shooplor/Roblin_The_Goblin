// A .glb made smaller for the single-file build (2026-11-26: the build was at 15.35 of its 16 MB),
// looking and moving the same. Used by tools/build-artifact.mjs; checked by tools/slim-check.mjs.
// The models in assets/ stay as their builders write them: only the copy in the build is slimmed.
//
//   - a key lying on the line between its neighbours (within `tol`) is dropped - the motion between
//     the keys left is the same to a fraction of a millimetre / a twentieth of a degree;
//   - normals stored in 4 bytes instead of 12 (KHR_mesh_quantization, which three's loader reads);
//   - painted colours and skin weights in a byte each (2026-12-04: Roblin's, the ship's and the hub's colours
//     were 2 MB of the build);
//   - the times of tracks that are the same are stored once; the JSON written without padding.
import * as THREE from 'three';

const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export function parseGlb(buf) {
  const u8 = new Uint8Array(buf.buffer ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf);
  const dv = new DataView(u8.buffer);
  const jl = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + jl)));
  const bo = 20 + jl, bl = dv.getUint32(bo, true);
  return { json, bin: u8.subarray(bo + 8, bo + 8 + bl) };
}
// an accessor's values as a typed array (tightly packed: no strides in these models' data)
export function read({ json, bin }, i) {
  const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = a.count * SIZE[a.type], T = COMP[a.componentType];
  if (v.byteStride && v.byteStride !== T.BYTES_PER_ELEMENT * SIZE[a.type]) {
    // (strided: e.g. the slimmed normals, 3 bytes in every 4)
    const out = new T(n), base = bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0), s = SIZE[a.type];
    for (let k = 0; k < a.count; k++) { const row = new T(bin.buffer.slice(base + k * v.byteStride, base + k * v.byteStride + s * T.BYTES_PER_ELEMENT)); out.set(row, k * s); }
    return out;
  }
  const off = bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0);
  return new T(bin.buffer.slice(off, off + n * T.BYTES_PER_ELEMENT));
}

// the value a track holds at time t (three's own interpolants: exactly as the game plays it)
export function trackOf(path, times, values) {
  const T = path === 'rotation' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
  return new T('x.' + (path === 'translation' ? 'position' : path === 'rotation' ? 'quaternion' : 'scale'), times, values);
}
export const restOf = (node, path) => (path === 'rotation' ? node.rotation || [0, 0, 0, 1] : path === 'scale' ? node.scale || [1, 1, 1] : node.translation || [0, 0, 0]);

// keys kept: greedy - each segment as long as every key inside it lies within tol of the line (or arc)
function reduce(path, times, values, tol) {
  const s = path === 'rotation' ? 4 : 3, n = times.length;
  if (n <= 2) return { times, values };
  const keep = [0];
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qi = new THREE.Quaternion();
  const off = (a, b, i) => { // how far key i is from the a..b segment at its time
    const t = (times[i] - times[a]) / (times[b] - times[a]);
    if (s === 4) {
      qa.fromArray(values, a * 4); qb.fromArray(values, b * 4); qi.copy(qa).slerp(qb, t);
      let d = 0; for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(qi.toArray()[c] - values[i * 4 + c])); return d;
    }
    let d = 0; for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(values[a * 3 + c] + (values[b * 3 + c] - values[a * 3 + c]) * t - values[i * 3 + c])); return d;
  };
  let a = 0;
  while (a < n - 1) {
    let b = a + 1;
    while (b + 1 < n) { let ok = true; for (let i = a + 1; i <= b; i++) if (off(a, b + 1, i) > tol) { ok = false; break; } if (!ok) break; b++; }
    keep.push(b); a = b;
  }
  const nt = new Float32Array(keep.length), nv = new Float32Array(keep.length * s);
  keep.forEach((k, j) => { nt[j] = times[k]; for (let c = 0; c < s; c++) nv[j * s + c] = values[k * s + c]; });
  return { times: nt, values: nv };
}

export function slimGlb(buf, opts = {}) {
  const tol = opts.tol ?? { translation: 0.0004, rotation: 0.0004, scale: 0.0004 };
  const g = parseGlb(buf), { json } = g;
  const views = []; // the new binary: [Uint8Array, target] in order
  const accessors = [];
  const addView = (arr, target, stride) => { views.push({ arr: new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), target, stride }); return views.length - 1; };
  const addAcc = (arr, componentType, type, extra = {}, target, stride) => {
    accessors.push({ bufferView: addView(arr, target, stride), componentType, count: arr.length / SIZE[type], type, ...extra });
    return accessors.length - 1;
  };
  const stats = { keysBefore: 0, keysAfter: 0 };

  // ---- the meshes: positions, uvs and indices as they are; normals in 4 bytes
  const meshAcc = new Map(); // old accessor -> new
  const copyAcc = (i, target) => {
    if (meshAcc.has(i)) return meshAcc.get(i);
    const a = json.accessors[i], arr = read(g, i), extra = {};
    if (a.min) extra.min = a.min; if (a.max) extra.max = a.max; if (a.normalized) extra.normalized = true;
    const n = addAcc(arr, a.componentType, a.type, extra, target);
    meshAcc.set(i, n); return n;
  };
  let quantized = false;
  for (const m of json.meshes || []) for (const p of m.primitives) {
    for (const [k, i] of Object.entries(p.attributes)) {
      if (k === 'NORMAL' && opts.normals !== false && json.accessors[i].componentType === 5126) {
        if (meshAcc.has(i)) { p.attributes[k] = meshAcc.get(i); continue; }
        const f = read(g, i), cnt = f.length / 3, q = new Int8Array(cnt * 4);
        for (let v = 0; v < cnt; v++) for (let c = 0; c < 3; c++) q[v * 4 + c] = Math.max(-127, Math.min(127, Math.round(f[v * 3 + c] * 127)));
        accessors.push({ bufferView: addView(q, 34962, 4), componentType: 5120, normalized: true, count: cnt, type: 'VEC3' });
        meshAcc.set(i, accessors.length - 1); p.attributes[k] = accessors.length - 1; quantized = true;
      } else if (k === 'COLOR_0' && opts.colors !== false && json.accessors[i].componentType === 5126) {
        // (painted colours in a byte each, as a screen shows them: core glTF, no extension - 2026-12-04, the build
        // at 15.4 of 16 MB; 3 colours padded to 4 bytes, a vertex attribute's stride must be a multiple of 4)
        if (meshAcc.has(i)) { p.attributes[k] = meshAcc.get(i); continue; }
        const f = read(g, i), s = SIZE[json.accessors[i].type], cnt = f.length / s, q = new Uint8Array(cnt * 4);
        for (let v = 0; v < cnt; v++) for (let c = 0; c < s; c++) q[v * 4 + c] = Math.round(Math.max(0, Math.min(1, f[v * s + c])) * 255);
        accessors.push({ bufferView: addView(q, 34962, s === 3 ? 4 : undefined), componentType: 5121, normalized: true, count: cnt, type: json.accessors[i].type });
        meshAcc.set(i, accessors.length - 1); p.attributes[k] = accessors.length - 1;
      } else if (k === 'WEIGHTS_0' && opts.weights !== false && json.accessors[i].componentType === 5126) {
        // (skin weights in a byte each, still adding up to exactly 1: core glTF)
        if (meshAcc.has(i)) { p.attributes[k] = meshAcc.get(i); continue; }
        const f = read(g, i), cnt = f.length / 4, q = new Uint8Array(cnt * 4);
        for (let v = 0; v < cnt; v++) {
          let sum = 0, big = 0;
          for (let c = 0; c < 4; c++) { q[v * 4 + c] = Math.round(Math.max(0, f[v * 4 + c]) * 255); sum += q[v * 4 + c]; if (q[v * 4 + c] > q[v * 4 + big]) big = c; }
          q[v * 4 + big] += 255 - sum; // (the rounding's rest onto the heaviest joint)
        }
        accessors.push({ bufferView: addView(q, 34962), componentType: 5121, normalized: true, count: cnt, type: 'VEC4' });
        meshAcc.set(i, accessors.length - 1); p.attributes[k] = accessors.length - 1;
      } else p.attributes[k] = copyAcc(i, 34962);
    }
    if (p.indices != null) {
      // (indices: as small a type as their largest value allows)
      const ix = read(g, p.indices), big = ix.reduce((x, y) => Math.max(x, y), 0);
      if (!meshAcc.has(p.indices)) { const arr = big < 65536 ? Uint16Array.from(ix) : Uint32Array.from(ix); meshAcc.set(p.indices, addAcc(arr, big < 65536 ? 5123 : 5125, 'SCALAR', {}, 34963)); }
      p.indices = meshAcc.get(p.indices);
    }
  }

  // ---- the skins: each one's bind matrices as they are (Roblin, V0.0.0.5: left pointing at the OLD list of
  // accessors, his skin was bound to some other numbers and he was drawn as a burst of spikes)
  for (const sk of json.skins || []) if (sk.inverseBindMatrices != null) sk.inverseBindMatrices = copyAcc(sk.inverseBindMatrices);

  // ---- the clips
  const anims = json.animations || [];
  const tracks = anims.map((A) => A.channels.map((ch) => {
    const S = A.samplers[ch.sampler];
    return { ch, S, times: read(g, S.input), values: read(g, S.output), path: ch.target.path };
  }));
  const timeAcc = new Map(); // the same times stored once
  const timesOf = (t) => {
    const k = Array.from(t, (x) => x.toFixed(5)).join(',');
    if (!timeAcc.has(k)) timeAcc.set(k, addAcc(Float32Array.from(t), 5126, 'SCALAR', { min: [t[0]], max: [t[t.length - 1]] }));
    return timeAcc.get(k);
  };
  json.animations = anims.map((A, ai) => {
    const channels = [], samplers = [];
    for (const T of tracks[ai]) {
      stats.keysBefore += T.times.length;
      const r = T.S.interpolation === 'LINEAR' && opts.reduce !== false ? reduce(T.path, T.times, T.values, tol[T.path] ?? 0.0004) : { times: T.times, values: T.values };
      stats.keysAfter += r.times.length;
      samplers.push({ input: timesOf(r.times), output: addAcc(Float32Array.from(r.values), 5126, T.path === 'rotation' ? 'VEC4' : 'VEC3'), interpolation: T.S.interpolation });
      channels.push({ sampler: samplers.length - 1, target: T.ch.target });
    }
    return { ...A, channels, samplers };
  });

  // ---- write it out: every view 4-byte aligned
  let len = 0; const placed = views.map((v) => { const o = len; len += Math.ceil(v.arr.byteLength / 4) * 4; return o; });
  const bin = new Uint8Array(len);
  views.forEach((v, i) => bin.set(v.arr, placed[i]));
  json.bufferViews = views.map((v, i) => ({ buffer: 0, byteOffset: placed[i], byteLength: v.arr.byteLength, ...(v.target ? { target: v.target } : {}), ...(v.stride ? { byteStride: v.stride } : {}) }));
  json.accessors = accessors;
  json.buffers = [{ byteLength: len }];
  if (quantized) { json.extensionsUsed = [...new Set([...(json.extensionsUsed || []), 'KHR_mesh_quantization'])]; json.extensionsRequired = [...new Set([...(json.extensionsRequired || []), 'KHR_mesh_quantization'])]; }
  // (the images go too: the game takes each model's texture from the PNG beside it - src/render/models.js)
  delete json.images; delete json.textures; delete json.samplers;
  for (const m of json.materials || []) { if (m.pbrMetallicRoughness) delete m.pbrMetallicRoughness.baseColorTexture; delete m.emissiveTexture; delete m.normalTexture; delete m.occlusionTexture; }
  const text = new TextEncoder().encode(JSON.stringify(json)), jl = Math.ceil(text.length / 4) * 4;
  const out = new Uint8Array(12 + 8 + jl + 8 + len), o = new DataView(out.buffer);
  o.setUint32(0, 0x46546c67, true); o.setUint32(4, 2, true); o.setUint32(8, out.length, true);
  o.setUint32(12, jl, true); o.setUint32(16, 0x4e4f534a, true); out.fill(0x20, 20, 20 + jl); out.set(text, 20);
  o.setUint32(20 + jl, len, true); o.setUint32(24 + jl, 0x004e4942, true); out.set(bin, 28 + jl);
  return { glb: Buffer.from(out), stats };
}
