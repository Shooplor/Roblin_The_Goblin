// The .glb models (assets/models, see the README there), loaded once at
// boot from CONFIG.models. Until one has loaded - or if it fails - the code
// that uses it keeps its code-built stand-in, so the game never depends on them.
//
// The texture comes from the PNG next to the model (through the art table, so
// the single-file build carries it as a data URL) rather than the image
// embedded in the .glb: the loader would turn that into a blob: URL, which a
// sandboxed page may not be allowed to load. The model's geometry is shared
// by everything using it (userData.shared: never dispose it with one copy).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG } from '../config.js';

const loaded = {};
const artUrl = (p) => (typeof window !== 'undefined' && window.__ART__?.[p]) || p;

// The model once loaded: { scene, texture, textures: { name: texture } (extra
// ones, e.g. a glow map), textured: Set of material names that had
// the colour texture, size: Vector3 at rest, clips: { name: AnimationClip }, shared
// by every copy, each copy playing them with its own AnimationMixer }, or null.
export const model = (name) => loaded[name] || null;

async function bytesOf(url) {
  if (url.startsWith('data:')) {
    const bin = atob(url.slice(url.indexOf(',') + 1));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    // (the single-file build gzips its models - tools/build-artifact.mjs, V0.0.0.75; unpacked here with no fetch,
    // which the artifact's page forbids for data: URLs)
    if (url.startsWith('data:application/gzip')) return new Response(new Blob([out]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return out.buffer;
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.arrayBuffer();
}

// Rewrite a .glb without its images/textures (the JSON chunk only; the binary
// chunk stays as it is). Returns the new buffer and the names of the materials
// that used a colour texture.
function withoutImages(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a .glb');
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
  const textured = new Set();
  for (const m of json.materials || []) {
    if (m.pbrMetallicRoughness?.baseColorTexture) textured.add(m.name || '');
    if (m.pbrMetallicRoughness) delete m.pbrMetallicRoughness.baseColorTexture;
    delete m.emissiveTexture; delete m.normalTexture; delete m.occlusionTexture;
  }
  delete json.images; delete json.textures; delete json.samplers;
  const text = new TextEncoder().encode(JSON.stringify(json));
  const pad = (4 - (text.length % 4)) % 4;
  const jsonBytes = new Uint8Array(text.length + pad).fill(0x20);
  jsonBytes.set(text);
  const rest = new Uint8Array(buf, 20 + jsonLen);
  const out = new Uint8Array(12 + 8 + jsonBytes.length + rest.length);
  const o = new DataView(out.buffer);
  o.setUint32(0, 0x46546c67, true); o.setUint32(4, 2, true); o.setUint32(8, out.length, true);
  o.setUint32(12, jsonBytes.length, true); o.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20);
  out.set(rest, 20 + jsonBytes.length);
  return { buffer: out.buffer, textured };
}

export async function loadModels() {
  await Promise.all(Object.entries(CONFIG.models || {}).map(async ([name, M]) => {
    try {
      const { buffer, textured } = withoutImages(await bytesOf(artUrl(M.glb)));
      const gltf = await new GLTFLoader().parseAsync(buffer, '');
      const tex = async (p) => {
        const t = await new THREE.TextureLoader().loadAsync(artUrl(p));
        t.flipY = false; // (glTF texture coordinates)
        t.wrapS = THREE.RepeatWrapping; // (a tank's tread is textured round and round: its u runs past 1)
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      };
      const texture = await tex(M.texture);
      const textures = {};
      for (const [k, p] of Object.entries(M.textures || {})) textures[k] = await tex(p);
      gltf.scene.traverse((o) => { if (o.isMesh) o.geometry.userData.shared = true; });
      // its size as built, at rest (m): where health bars go, how deep a building starts in the ground
      const size = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());
      const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
      loaded[name] = { scene: gltf.scene, texture, textures, textured, size, clips };
    } catch (err) {
      console.warn(`model ${name} not loaded (the code-built one is used):`, err?.message || err);
    }
  }));
}
