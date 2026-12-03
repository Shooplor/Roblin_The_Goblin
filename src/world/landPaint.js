// THE PAINTED GROUND (the designer, 2026-12-03: "can't we just have one big static 2D render of the 3D scenery").
// The ground was 139,000 triangles and the pebbles and loose bones on it another 126,000, those drawn twice a frame
// (the picture and the sun's shadow) - for things that never move and are a few pixels big. Here, once at boot:
//   1. the ground and the small flat things on it (A.paint.kinds) are put into a scene of their own, under copies
//      of the game's lights, and drawn from STRAIGHT ABOVE into one picture - lit, with their own shadows;
//   2. the picture is laid on a coarser ground (the same heights: src/game/ground.js), and the things painted into
//      it are thrown away. Past the picture's edge the old ground goes on (coarse there anyway), on the same corners.
// The painted ground is an ordinary lit surface whose corners all look straight up, and the picture is divided by the
// light such a surface gets: so it shows exactly what was painted, and still takes the shadows of what is real (him,
// the enemies, the rocks) and dims with the sun in a sandstorm - the stock shader, nothing of our own.
// What stands up (rocks, stones, skulls, rib cages) stays real: he walks behind it.
// No file: the land is made by code from a seed, so its picture is too.
import * as THREE from 'three';
import { landGeometry, gridLines } from './arena.js';

// the light a surface looking straight up gets from these lights (what the stock lit shaders add up)
function lightFromAbove(lights) {
  const sum = new THREE.Color(0, 0, 0), d = new THREE.Vector3();
  for (const l of lights) {
    if (l.isHemisphereLight || l.isAmbientLight) sum.r += l.color.r * l.intensity, sum.g += l.color.g * l.intensity, sum.b += l.color.b * l.intensity;
    else if (l.isDirectionalLight) { const k = Math.max(0, d.copy(l.position).sub(l.target.position).normalize().y) * l.intensity; sum.r += l.color.r * k; sum.g += l.color.g * k; sum.b += l.color.b * k; }
  }
  return sum;
}

// renderer; arena: what buildArena returned (its group, floor, dust material, count); A: CONFIG.arena; G: the ground;
// lights: the game's own [hemisphere, sun, fill] as they are at boot; SH: the sun's shadow settings (CONFIG.render.shadows).
// Returns { size, half, brightest (0..255: 255 = the picture could not hold it), faces: [painted ground, far ground] }.
export function paintLand(renderer, arena, A, G, lights, SH) {
  const P = A.paint, half = Math.max(A.size[0], A.size[1]) / 2 + A.scatter.reach + P.reach;
  const size = Math.min(P.size, renderer.capabilities.maxTextureSize);
  const painted = arena.group.children.filter((o) => P.kinds.some((k) => o.name.startsWith(k)));

  // ---- 1. the picture
  const scene = new THREE.Scene(), mine = [];
  let sun = null;
  for (const l of lights) {
    const c = l.clone();
    c.intensity = l.intensity / P.room; // (darker by `room`, so that what is brighter than white still fits; given back below)
    if (l.isDirectionalLight) {
      c.position.copy(l.position).sub(l.target.position).normalize().multiplyScalar(90); c.target.position.set(0, 0, 0); scene.add(c.target);
      c.castShadow = false;
      if (l.castShadow && !sun) {
        sun = c; c.castShadow = true;
        c.shadow.map = null; // (the copy's own shadow, set up anew)
        const s = Math.min(P.shadow, renderer.capabilities.maxTextureSize), r = half * 1.45;
        c.shadow.mapSize.set(s, s);
        Object.assign(c.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 200 });
        c.shadow.camera.updateProjectionMatrix();
        c.shadow.bias = SH.bias; c.shadow.normalBias = SH.normalBias; c.shadow.radius = SH.soft ? SH.radius : 1;
      }
    }
    scene.add(c); mine.push(c);
  }
  const was = painted.map((o) => [o, o.castShadow, o.receiveShadow]);
  // (their shadows through a depth material of the painting's own: the renderer's shared one would keep the shader made
  // here, under these lights, and make the game's anew in the middle of play - a hitch)
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  for (const o of painted) { o.castShadow = true; o.receiveShadow = true; o.customDepthMaterial = depth; scene.add(o); }
  arena.floor.receiveShadow = true; scene.add(arena.floor);
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, 1, 200);
  camera.position.set(0, 100, 0); camera.up.set(0, 0, -1); camera.lookAt(0, 0, 0); // (right: +x; up the picture: -z)
  const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace, depthBuffer: true });
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, camera);
  // (taken off the graphics card and given back as a plain picture: the target, its depth and the shadows' picture are freed)
  const bytes = new Uint8Array(size * size * 4);
  renderer.readRenderTargetPixels(target, 0, 0, size, size, bytes);
  renderer.setRenderTarget(before);
  let brightest = 0;
  for (let i = 0; i < bytes.length; i += 64) brightest = Math.max(brightest, bytes[i], bytes[i + 1], bytes[i + 2]); // (every 16th pixel: enough to see it overflow)
  // the ground's colour drained by P.grey (the designer, 2026-12-03: "desaturate the color of the background image please
  // so that I can see them better" - the gems): every pixel moved towards its own grey
  if (P.grey > 0) for (let i = 0; i < bytes.length; i += 4) { const y = 0.3 * bytes[i] + 0.59 * bytes[i + 1] + 0.11 * bytes[i + 2]; for (let c = 0; c < 3; c++) bytes[i + c] += (y - bytes[i + c]) * P.grey; }
  target.dispose();
  if (sun) { sun.shadow.dispose(); }
  depth.dispose();
  for (const c of mine) c.dispose?.();
  const picture = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.generateMipmaps = true; picture.minFilter = THREE.LinearMipmapLinearFilter; picture.magFilter = THREE.LinearFilter;
  picture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  picture.needsUpdate = true;
  picture.onUpdate = () => { picture.image.data = null; picture.onUpdate = null; }; // (on the graphics card now: 64 MB of memory given back)

  // ---- 2. the ground it lies on: one grid of corners, its faces split in two - inside the picture, and beyond
  for (const [o] of was) { scene.remove(o); o.geometry.dispose(); o.dispose?.(); }
  scene.remove(arena.floor); arena.floor.geometry.dispose(); arena.group.remove(arena.floor);
  const n = Math.round((2 * half) / P.cell), inner = Array.from({ length: n + 1 }, (_, i) => -half + (2 * half * i) / n);
  const outer = gridLines(Math.max(A.size[0], A.size[1]) / 2 + A.ground, half, P.cell * 4).filter((v) => Math.abs(v) > half + 1e-6);
  const xs = [...outer.filter((v) => v < 0), ...inner, ...outer.filter((v) => v > 0)], zs = xs;
  const far = landGeometry(A, G, arena.sun, xs, zs), nx = xs.length, nz = zs.length;
  const inIdx = [], outIdx = [], src = far.index.array, eps = 1e-6;
  for (let j = 0, q = 0; j < nz - 1; j++) for (let k = 0; k < nx - 1; k++, q += 6) {
    const inside = xs[k] >= -half - eps && xs[k + 1] <= half + eps && zs[j] >= -half - eps && zs[j + 1] <= half + eps;
    for (let i = 0; i < 6; i++) (inside ? inIdx : outIdx).push(src[q + i]);
  }
  far.setIndex(outIdx);
  // (the ground past the picture drained the same, so no seam shows where the picture ends)
  const col = far.attributes.color;
  if (col && P.grey > 0) for (let i = 0; i < col.count; i++) { const r = col.getX(i), g = col.getY(i), b = col.getZ(i), y = 0.3 * r + 0.59 * g + 0.11 * b; col.setXYZ(i, r + (y - r) * P.grey, g + (y - g) * P.grey, b + (y - b) * P.grey); }
  const near = new THREE.BufferGeometry(), pos = far.attributes.position, uv = new Float32Array(pos.count * 2), up = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { uv[i * 2] = (pos.getX(i) + half) / (2 * half); uv[i * 2 + 1] = (half - pos.getZ(i)) / (2 * half); up[i * 3 + 1] = 1; }
  near.setAttribute('position', pos);
  near.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  near.setAttribute('normal', new THREE.BufferAttribute(up, 3));
  near.setIndex(inIdx);
  // (shown as painted: the picture times `room`, divided by the light a flat ground gets - the stock shader's "/ pi" undone)
  const E = lightFromAbove(lights);
  const paint = new THREE.MeshLambertMaterial({ map: picture });
  paint.color.setRGB((P.room * Math.PI) / E.r, (P.room * Math.PI) / E.g, (P.room * Math.PI) / E.b);
  const ground = new THREE.Mesh(near, paint), beyond = new THREE.Mesh(far, arena.dust);
  ground.name = 'ground'; beyond.name = 'groundFar';
  arena.group.add(ground, beyond);
  arena.floor = ground;
  return { size, half, brightest, faces: [inIdx.length / 3, outIdx.length / 3] };
}
