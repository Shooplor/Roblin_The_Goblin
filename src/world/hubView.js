// The hub's room as drawn: Roblin's home in the wreck (the designer's concept, "Home among the scrap"), the
// model tools/build-hub.mjs writes (assets/models/hub.glb, its parts by name: assets/models/README.md).
// It is a scene of its own, with its own camera, lamps and dim light: the battle's shaders never meet the
// room's nine lamps, and no light is ever added while the game runs. src/main.js draws this scene instead of
// the map while the hub's screen is up, and stands Roblin in it.
//
// The model brings no pictures: each material gets its own here, by its name -
//   the first (cloth, paint on walls): its corners' colours over a repeating weave;
//   plain: its corners' colours only;
//   metal: its corners' colours over a repeating scratched grain, which also says how rough each spot is;
//   decal: the painted pictures (stripes, drawings, screens, the window, the rug) and what GLOWS - a second
//          picture, black where nothing shines.
import * as THREE from 'three';
import { HUB_LIGHTS } from './hubLights.data.js';

// m: model('hub') from src/render/models.js; H: CONFIG.hub
export function buildHub(m, H) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(H.background);
  const camera = new THREE.PerspectiveCamera(H.camera.fov, 1, H.camera.near, H.camera.far);
  scene.add(camera);

  // ---- the pictures (src/render/models.js loads them as colour that repeats sideways: set right here, before
  // they are first drawn)
  const T = m.textures, sheet = m.texture;
  for (const t of [T.cloth, T.metal, T.rough]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; }
  T.rough.colorSpace = THREE.NoColorSpace; // (numbers, not colour: how rough - green - and how metallic - blue)
  for (const t of [sheet, T.glow]) {
    // (a sheet of small pictures and colours: no smaller copies of it, or neighbours bleed into each other far off)
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  }

  const room = m.scene, group = new THREE.Group();
  group.name = 'hub';
  group.add(room);
  scene.add(group);
  const seen = new Set();
  room.traverse((o) => {
    if (!o.isMesh || seen.has(o.material)) return;
    const mt = o.material;
    seen.add(mt);
    if (mt.name === 'decal') {
      mt.map = sheet;
      mt.emissiveMap = T.glow; mt.emissive.setRGB(1, 1, 1); mt.emissiveIntensity = H.glow;
      // (pictures lie on their surfaces: kept in front of them, so the two never flicker)
      mt.polygonOffset = true; mt.polygonOffsetFactor = -4; mt.polygonOffsetUnits = -4;
    } else if (mt.name === 'metal') {
      mt.map = T.metal; mt.roughnessMap = T.rough; mt.metalnessMap = T.rough;
      mt.roughness = 1; mt.metalness = H.metal; // (nothing to mirror in here but the lamps: bare metal would go black)
    } else if (mt.name !== 'plain') mt.map = T.cloth;
    mt.needsUpdate = true;
  });

  // ---- the light: a dim one from everywhere and one from the front (so the dark corners still read), then
  // the room's own lamps - all made now, none ever added later
  scene.add(new THREE.HemisphereLight(H.ambient.sky, H.ambient.ground, H.ambient.intensity));
  const key = new THREE.DirectionalLight(H.key.color, H.key.intensity);
  key.position.set(...H.key.from);
  scene.add(key);
  const lamps = [];
  for (const L of HUB_LIGHTS) {
    const p = new THREE.PointLight(L.color, L.intensity * H.lamps, L.distance, 2);
    p.name = L.name;
    p.position.set(...L.at);
    if (L.shadow && H.shadow.on) {
      p.castShadow = true;
      p.shadow.mapSize.set(H.shadow.size, H.shadow.size);
      p.shadow.bias = H.shadow.bias; p.shadow.normalBias = H.shadow.normalBias; p.shadow.radius = H.shadow.radius;
      p.shadow.camera.near = 0.1; p.shadow.camera.far = L.distance;
      // (the room stands still and he moves in poses: the shadows are drawn again only H.shadow.fps times a second)
      p.shadow.autoUpdate = false; p.shadow.needsUpdate = true;
    }
    group.add(p);
    lamps.push(p);
  }

  // ---- how high the floor is where he stands (its plates are not all level)
  scene.updateMatrixWorld(true);
  const floor = room.getObjectByName('floor'), ray = new THREE.Raycaster(new THREE.Vector3(H.stand[0], 5, H.stand[1]), new THREE.Vector3(0, -1, 0));
  const under = floor ? ray.intersectObject(floor, true)[0] : null;
  const floorY = under ? under.point.y : 0;

  let w = 1, h = 1, slid = false, since = 1, zoom = 0, draws = 0;
  const shake = [0, 0, 0];
  // the camera looks at the room as in the concept; a window narrower than the concept's picture steps back, so
  // the room's whole width stays in it. shift: the picture slid sideways (a part of the window's width), so
  // the room stands clear of the upgrades' column
  // zoom (0..1): how far it has gone in to the cockpit's window (H.travel.camera: the travel's choice of a planet)
  function place() {
    const C = H.camera, Z = H.travel.camera, k = zoom, mix = (a, b) => a + (b - a) * k, narrow = Math.max(1, C.aspect / (w / h));
    const a = (mix(C.pitch, Z.pitch) * Math.PI) / 180, d = mix(C.distance, Z.distance) * narrow, t = [0, 1, 2].map((i) => mix(C.target[i], Z.target[i]));
    camera.aspect = w / h;
    camera.position.set(t[0], t[1] + Math.sin(a) * d, t[2] + Math.cos(a) * d);
    camera.lookAt(...t);
    // (the light-travel shakes the picture: the camera moved sideways and up by shares of the picture's height, and rolled)
    if (shake[0] || shake[1] || shake[2]) { const tall = 2 * d * Math.tan((camera.fov * Math.PI) / 360); camera.translateX(shake[0] * tall); camera.translateY(shake[1] * tall); camera.rotateZ(shake[2]); }
    if ((C.shift || C.drop) && k < 1) camera.setViewOffset(w, h, -w * C.shift * (1 - k), -h * C.drop * (1 - k), w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    slid = !!C.shift;
  }
  return {
    scene, camera, group, room, lamps, floorY,
    part: (name) => room.getObjectByName(name),
    get slid() { return slid; },
    get shadowDraws() { return draws; }, // (how often the lamps' shadows were drawn again: the tests')
    setSize(nw, nh) { w = nw; h = nh; place(); },
    // the camera gone in to the window by k (0 the room's own view .. 1 at the window)
    zoom(k) { if (k === zoom) return; zoom = k; place(); },
    // the whole picture shaken: x, y - shares of the picture's height, roll - rad (0, 0, 0: still)
    shake(x, y, roll) { if (x === shake[0] && y === shake[1] && roll === shake[2]) return; shake[0] = x; shake[1] = y; shake[2] = roll; place(); },
    // every frame the room is shown: dt s on; moved: he is somewhere else than in the last frame. He walks
    // smoothly (only his pose is held), so while he walks the shadows are drawn every frame: with old ones he
    // stood half in the shadow of where he had just been, and it flickered on him (the designer, 2026-12-03)
    update(dt, moved = false) {
      since += dt;
      if (!moved && since < 1 / H.shadow.fps) return;
      since = 0; draws++;
      for (const p of lamps) if (p.castShadow) p.shadow.needsUpdate = true;
    },
  };
}
