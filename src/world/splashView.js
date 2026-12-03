// The splash's picture (the designer, 2026-12-03): Roblin's ship floating far off in dark space under the game's
// name, and the flight into its cockpit window when ENTER SHIP is pressed. A scene of its own, with its own
// camera and lights (as the hub's room is: src/world/hubView.js) - made at boot and drawn once behind the loading
// cover, so nothing is made when it shows. The ship: tools/build-ship.mjs --game -> assets/models/ship.glb (its
// parts by name: assets/models/README.md); space: src/world/spaceView.js. How far the flight is and how black the
// picture: src/game/enter.js (flyAt). Every number: CONFIG.splash.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildSpace } from './spaceView.js';

const TAU = Math.PI * 2;

// m: model('ship') from src/render/models.js; SP: CONFIG.splash; renderer: the game's (the metal's mirror picture
// is made with it, once)
export function buildSplash(m, SP, renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const C = SP.camera, camera = new THREE.PerspectiveCamera(C.fov, 1, C.near, C.far);
  scene.add(camera);

  const space = buildSpace({ ...SP.space, sun: SP.sun, planet: null });
  scene.add(space.sky);

  // ---- the light: the sun, the sky's dim violet from everywhere, a violet rim from behind
  const L = SP.light;
  scene.add(new THREE.HemisphereLight(L.sky[0], L.sky[1], L.sky[2]));
  const sun = new THREE.DirectionalLight(L.sun[0], L.sun[1]); sun.position.set(...SP.sun); scene.add(sun);
  const rim = new THREE.DirectionalLight(L.rim[0], L.rim[1]); rim.position.set(...L.rim[2]); scene.add(rim);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; // (the metal needs something to mirror)
  pmrem.dispose();

  // ---- the ship's pictures, by its materials' names (the hub's way: the model brings none)
  const T = m.textures, sheet = m.texture;
  for (const t of [T.cloth, T.metal, T.rough]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; }
  T.rough.colorSpace = THREE.NoColorSpace; // (numbers, not colour: how rough and how metallic)
  sheet.wrapS = sheet.wrapT = THREE.ClampToEdgeWrapping; sheet.generateMipmaps = false; sheet.minFilter = THREE.LinearFilter; sheet.needsUpdate = true;
  const ship = m.scene, seen = new Set();
  ship.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; // (one thing, always in the picture; the camera ends inside it)
    const mt = o.material;
    if (seen.has(mt)) return;
    seen.add(mt);
    if (mt.name === 'decal') { mt.map = sheet; mt.polygonOffset = true; mt.polygonOffsetFactor = -4; mt.polygonOffsetUnits = -4; }
    else if (mt.name === 'metal') { mt.map = T.metal; mt.roughnessMap = T.rough; mt.metalnessMap = T.rough; mt.roughness = 1; mt.metalness = 1; }
    else if (mt.name === 'matte') mt.map = T.cloth;
    else if (mt.name === 'glass') mt.depthWrite = false;
    mt.envMapIntensity = L.env;
    mt.needsUpdate = true;
  });

  // `float` moves, `pose` is how she lies in the picture, the model hangs in it by its middle
  const float = new THREE.Group(), pose = new THREE.Group();
  float.name = 'ship';
  scene.add(float); float.add(pose); pose.add(ship);
  pose.rotation.set(SP.ship.pitch, SP.ship.yaw, 0, 'YXZ');
  ship.position.set(-SP.ship.mid[0], -SP.ship.mid[1], -SP.ship.mid[2]);

  const P0 = new THREE.Vector3(...C.pos), L0 = new THREE.Vector3(...C.look), into = new THREE.Vector3(), at = new THREE.Vector3(), look = new THREE.Vector3();
  const F = SP.float, Z = SP.enter;
  const where = () => { float.updateWorldMatrix(true, true); ship.localToWorld(into.set(...Z.into)); ship.localToWorld(at.set(...Z.at)); };
  where();
  const dist = P0.distanceTo(into);
  const state = { e: 0, left: dist };

  return {
    scene, camera, ship, dist, state,
    setSize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); },
    // t: seconds (her slow float, the stars' twinkle); f: flyAt(...) of src/game/enter.js - where the camera is
    update(t, f) {
      float.position.y = F.rise * Math.sin((t / F.riseEvery) * TAU);
      float.rotation.set(F.nod * Math.sin((t / F.nodEvery) * TAU + 1), F.turn * Math.sin((t / F.turnEvery) * TAU + 2), F.roll * Math.sin((t / F.rollEvery) * TAU));
      where();
      camera.position.lerpVectors(P0, into, f.e);
      look.lerpVectors(L0, at, f.look);
      camera.lookAt(look);
      camera.updateMatrixWorld();
      space.update(t);
      state.e = f.e; state.left = (1 - f.e) * dist;
    },
  };
}
