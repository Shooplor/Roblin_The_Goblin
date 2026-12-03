// The splash's picture (the designer, 2026-12-03): Roblin's ship floating far off in dark space under the game's
// name, and the flight into its cockpit window when ENTER SHIP is pressed. A scene of its own, with its own
// camera and lights (as the hub's room is: src/world/hubView.js) - made at boot and drawn once behind the loading
// cover, so nothing is made when it shows. The ship: tools/build-ship.mjs --game -> assets/models/ship.glb (its
// parts by name: assets/models/README.md); space: src/world/spaceView.js. How far the flight is and how black the
// picture: src/game/enter.js (flyAt). Every number: CONFIG.splash.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildSpace } from './spaceView.js';
import { buildWreck } from './wreckView.js';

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

  // ---- HER LIGHTS (SP.lights): what glows, the cockpit lit from inside, the lamp over the window, (no fire in the engines).
  // All made now; nothing is added later.
  const G = SP.lights;
  // her lamps, screens and lit slots (the builder's 'plain' material: its glowing colours) shine by themselves
  const shine = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(G.glow) });
  shine.name = 'glow';
  ship.traverse((o) => { if (o.isMesh && o.material.name === 'plain') o.material = shine; });
  const point = (P) => { const p = new THREE.PointLight(P.colour, P.intensity, P.reach, 2); p.position.set(...P.at); ship.add(p); return p; };
  point(G.cockpit); point(G.nose);
  // (NO fire in her engines - the designer, 2026-12-03: "the ship is not traveling anywhere it is just floating in space")

  // ---- a shooting star now and then, far behind her (SP.space.shoot): one thin streak, made now and shrunk to
  // nothing between its flights. When and where it goes is a dice by its number (the same every time).
  const SH = SP.space.shoot, dice = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
  const sc = document.createElement('canvas'); sc.width = 128; sc.height = 8;
  { const x = sc.getContext('2d'), g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.85, 'rgba(210,225,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.fillRect(0, 2, 128, 4); }
  const streakTex = new THREE.CanvasTexture(sc); streakTex.colorSpace = THREE.SRGBColorSpace;
  const streak = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0), new THREE.MeshBasicMaterial({ map: streakTex, color: new THREE.Color().setScalar(SH.bright), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  streak.frustumCulled = false; streak.scale.setScalar(0.0001); streak.position.set(0, 0, SH.depth);
  scene.add(streak);
  const flights = []; // (when each begins: its number n begins at flights[n])
  const flightAt = (t) => { while (!flights.length || flights[flights.length - 1] <= t) flights.push((flights[flights.length - 1] ?? SH.first) + SH.every[0] + (SH.every[1] - SH.every[0]) * dice(flights.length * 7.3)); let n = flights.length - 2; while (n > 0 && flights[n] > t) n--; return n; };

  // the wreckage drifting past in the foreground, blurred (src/world/wreckView.js)
  const wreck = buildWreck(SP.wreck);
  scene.add(wreck.group);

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
  const state = { e: 0, left: dist, lights: 2, glow: G.glow, shooting: -1, drift: 0 };

  return {
    scene, camera, ship, dist, state,
    setSize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); },
    // t: seconds (her slow float, the stars' twinkle); f: flyAt(...) of src/game/enter.js - where the camera is;
    // fps: stop-motion - she, the sky, the wreckage and the shooting star are posed so many times a second and
    // held between (0: smoothly). The camera's flight is held by src/main.js (f comes posed), not here.
    update(t, f, fps = 0) {
      if (fps) t = Math.floor(t * fps + 1e-4) / fps;
      float.position.y = F.rise * Math.sin((t / F.riseEvery) * TAU);
      float.rotation.set(F.nod * Math.sin((t / F.nodEvery) * TAU + 1), F.turn * Math.sin((t / F.turnEvery) * TAU + 2), F.roll * Math.sin((t / F.rollEvery) * TAU));
      where();
      camera.position.lerpVectors(P0, into, f.e);
      look.lerpVectors(L0, at, f.look);
      camera.lookAt(look);
      camera.updateMatrixWorld();
      space.update(t);
      wreck.update(t, C, camera.aspect);
      // the shooting star: flight n, u of its way; from a point high in the picture, down and across
      const n = flightAt(t), u = (t - flights[n]) / SH.time;
      if (n >= 0 && u >= 0 && u < 1) {
        const x0 = (dice(n + 0.2) * 2 - 1) * SH.spread[0], y0 = SH.spread[1] * (0.35 + 0.6 * dice(n + 0.4)), a = (dice(n + 0.6) < 0.5 ? Math.PI : 0) + (dice(n + 0.8) - 0.5) * 0.5 - 0.45 * (dice(n + 0.6) < 0.5 ? -1 : 1);
        const go = SH.travel * u, fade = Math.sin(Math.PI * u);
        streak.position.set(x0 + Math.cos(a) * go, y0 + Math.sin(a) * go, SH.depth);
        streak.rotation.z = a; streak.scale.set(SH.length * (0.3 + 0.7 * fade), SH.width, 1);
        streak.material.color.setScalar(SH.bright * fade);
        state.shooting = n;
      } else { streak.scale.setScalar(0.0001); state.shooting = -1; }
      state.drift = space.drift; state.wreck = wreck.state.x; state.e = f.e; state.left = (1 - f.e) * dist;
    },
  };
}
