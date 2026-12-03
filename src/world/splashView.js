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

  // ---- HER LIGHTS (SP.lights): what glows, the cockpit lit from inside, the lamp over the window, the engines' fire.
  // All made now; nothing is added later.
  const G = SP.lights;
  // her lamps, screens and lit slots (the builder's 'plain' material: its glowing colours) shine by themselves
  const shine = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(G.glow) });
  shine.name = 'glow';
  ship.traverse((o) => { if (o.isMesh && o.material.name === 'plain') o.material = shine; });
  const point = (P) => { const p = new THREE.PointLight(P.colour, P.intensity, P.reach, 2); p.position.set(...P.at); ship.add(p); return p; };
  point(G.cockpit); point(G.nose);
  // the engines: a disc of fire in each one's hollow, a plume trailing behind it (flat pictures, added to the
  // light that is there: they bloom), and one light between them on her stern
  const E = G.engines, fires = [];
  const grad = (stops, w, h, radial) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), g = radial ? x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2) : x.createLinearGradient(0, 0, 0, h);
    for (const [at, col] of stops) g.addColorStop(at, col);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const hex = (n, a) => { const c = new THREE.Color(n); return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`; };
  const discTex = grad([[0, hex(E.core, 1)], [0.35, hex(E.colour, 1)], [0.8, hex(E.colour, 0.55)], [1, hex(E.colour, 0)]], 128, 128, true);
  const plumeTex = grad([[0, hex(E.core, 0.9)], [0.1, hex(E.colour, 0.8)], [0.5, hex(E.colour, 0.4)], [1, hex(E.colour, 0)]], 8, 128, false);
  const fireMat = (map) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color().setScalar(E.bright), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const discMat = fireMat(discTex), plumeMat = fireMat(plumeTex);
  // (the plume: an open cone, wide at the nozzle and closing behind; its picture runs along its length)
  const haloTex = grad([[0, hex(E.colour, 0.5)], [0.25, hex(E.colour, 0.22)], [0.6, hex(E.colour, 0.06)], [1, hex(E.colour, 0)]], 128, 128, true); // (soft: no edge to it)
  const haloMat = new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color().setScalar(E.bright * 0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const plumeGeo = new THREE.CylinderGeometry(E.radius * 0.82, E.radius * 0.18, E.plume, 20, 1, true);
  plumeGeo.rotateX(Math.PI / 2); plumeGeo.translate(0, 0, -E.plume / 2);
  const discGeo = new THREE.CircleGeometry(E.radius, 28);
  for (const at of E.at) {
    const g = new THREE.Group(); g.position.set(...at);
    const d = new THREE.Mesh(discGeo, discMat); d.rotation.y = Math.PI; // (it faces astern)
    const pl = new THREE.Mesh(plumeGeo, plumeMat);
    d.frustumCulled = pl.frustumCulled = false; d.renderOrder = pl.renderOrder = 5;
    // (and a soft halo round the nozzle, always facing the viewer: the fire's glow is seen past the barrel from ahead too)
    const halo = new THREE.Sprite(haloMat); halo.scale.setScalar(E.halo); halo.position.z = -0.8; halo.renderOrder = 5;
    g.add(d, pl, halo); ship.add(g); fires.push(g);
  }
  const stern = new THREE.PointLight(E.light[0], E.light[1], E.light[2], 2);
  stern.position.set(0, E.at[0][1], E.at[0][2] - 1.5); ship.add(stern);
  // (the fire wavers in poses, E.flickerFps of them a second: a cheap dice by the pose's number)
  const dice = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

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
  const state = { e: 0, left: dist, lights: 3, fires: fires.length, glow: G.glow };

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
      const pose = Math.floor(t * E.flickerFps), k = 1 - E.flicker * dice(pose);
      fires.forEach((g, i) => { const q = 1 - E.flicker * dice(pose + 31 * (i + 1)); g.scale.set(1, 1, 0.8 + 0.2 * q * k + 0.2 * q); });
      discMat.color.setScalar(E.bright * k); plumeMat.color.setScalar(E.bright * k); haloMat.color.setScalar(E.bright * 0.5 * k); stern.intensity = E.light[1] * k;
      state.e = f.e; state.left = (1 - f.e) * dist;
    },
  };
}
