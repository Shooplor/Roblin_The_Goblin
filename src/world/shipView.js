// What the walkable ship adds to the hub's room (the designer, 2026-12-03), all made at boot and drawn once
// behind the loading cover - nothing is made, shown for the first time or lit anew while the game runs (what is
// not wanted is shrunk to nothing or see-through):
//   - the PROMPT of the spot he is near ("E - TRAVEL"): a picture hung in the room over the thing, in the game's
//     own pixel letters; with a controller its key is a square;
//   - the STEAM over his coffee: flat 2D pictures, one after another;
//   - the PLANETS before the cockpit's window (the travel's choice): four balls, three of them grey;
//   - the WINDOW's sheet: the light-travel, and the planet she arrives over;
//   - the DOOR'S LIGHT: a green lamp in a cage on the lock's post, and its light on the room.
// View only: src/main.js tells it what the room is doing (src/game/ship.js).
import * as THREE from 'three';
import { drawText, textWidth } from '../core/pixelfont.js';

const NONE = 1e-5; // (shrunk to nothing: still drawn, so nothing is ever compiled or sent to the card in play)
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- the prompts' sheet: a row for each spot, twice (the keyboard's E, the controller's square)
function promptSheet(spots, P) {
  const ids = Object.keys(spots), S = 4, ROW = 56, W = 704, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = W; c.height = ROW * ids.length * 2;
  const wide = {};
  ids.forEach((id, i) => [0, 1].forEach((pad) => {
    const y = (i * 2 + pad) * ROW, words = '- ' + spots[id].label, w = 16 + 40 + 14 + textWidth(words, S) + 20;
    wide[id] = w;
    x.fillStyle = P.back; x.fillRect(0, y + 4, w, ROW - 8);
    x.fillStyle = P.edge; x.fillRect(0, y + 4, w, 3); x.fillRect(0, y + ROW - 7, w, 3); x.fillRect(0, y + 4, 3, ROW - 8); x.fillRect(w - 3, y + 4, 3, ROW - 8);
    // the key: a lit cap with its letter cut out dark (the controller's: a square drawn on it)
    x.fillStyle = P.ink; x.fillRect(14, y + 10, 40, ROW - 20);
    if (pad) { x.fillStyle = '#14110c'; x.fillRect(24, y + 18, 20, 20); x.fillStyle = P.ink; x.fillRect(28, y + 22, 12, 12); }
    else drawText(x, 'E', 24, y + 14, '#14110c', S);
    drawText(x, words, 16 + 40 + 14, y + 14, P.ink, S);
  }));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  return { t, ids, wide, W, ROW, rows: ids.length * 2 };
}

// ---- the steam's sheet: `n` pictures in a row, wisps that wander up and thin out (white, see-through)
function steamSheet(n) {
  const CW = 64, CH = 96, data = new Uint8Array(CW * n * CH * 4);
  for (let k = 0; k < n; k++) for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
    const u = (i + 0.5) / CW - 0.5, v = (j + 0.5) / CH; // (v: 0 at the cup, 1 at the top - the sheet's rows run upwards)
    let a = 0;
    for (let w = 0; w < 3; w++) {
      const ph = k / n * Math.PI * 2 + w * 2.1, cx = (w - 1) * 0.11 + 0.1 * Math.sin(v * 5.5 + ph) * (0.3 + v) + 0.05 * Math.sin(v * 13 - ph * 2);
      const wd = 0.035 + 0.07 * v, puff = 0.55 + 0.45 * Math.sin(v * 9 - ph * 1.5 + w);
      a += Math.exp(-(((u - cx) / wd) ** 2)) * puff * ss(0, 0.12, v) * ss(1, 0.45 + 0.12 * w, v);
    }
    const o = (j * CW * n + k * CW + i) * 4;
    data[o] = data[o + 1] = data[o + 2] = 255; data[o + 3] = Math.round(255 * Math.min(1, a * 0.75));
  }
  const t = new THREE.DataTexture(data, CW * n, CH, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

// ---- a planet's picture: bands and blotches of its three colours, wrapped round a ball
function planetTexture(seed, [land, dark, pale]) {
  const W = 256, H = 128, data = new Uint8Array(W * H * 4), a = new THREE.Color(land), b = new THREE.Color(dark), p = new THREE.Color(pale), c = new THREE.Color();
  const n2 = (x, y, per) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), h = (q, r) => hash((((q % per) + per) % per) * 17.13 + r * 91.7 + seed * 33.1);
    return (h(i, j) * (1 - ux) + h(i + 1, j) * ux) * (1 - uy) + (h(i, j + 1) * (1 - ux) + h(i + 1, j + 1) * ux) * uy; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = i / W, v = j / H, n = 0.55 * n2(u * 6, v * 5, 6) + 0.3 * n2(u * 14, v * 11, 14) + 0.15 * n2(u * 30, v * 24, 30);
    const band = 0.5 + 0.5 * Math.sin(v * 16 + 5 * n2(u * 4, v * 3, 4));
    c.copy(a).lerp(b, ss(0.42, 0.7, n) * 0.9).lerp(p, ss(0.5, 0.2, n) * 0.55 * band).lerp(p, ss(0.82, 1, Math.abs(v - 0.5) * 2) * 0.8); // (pale caps)
    const o = (j * W + i) * 4;
    data[o] = Math.round(c.r * 255); data[o + 1] = Math.round(c.g * 255); data[o + 2] = Math.round(c.b * 255); data[o + 3] = 255;
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

// hub: the room (src/world/hubView.js); H: CONFIG.hub
export function buildShip(hub, H) {
  const group = new THREE.Group();
  group.name = 'ship';
  hub.group.add(group);
  const cam = hub.camera;

  // ---------------------------------------------------------------- the prompt
  const PS = promptSheet(H.spots, H.prompt);
  const prompt = new THREE.Sprite(new THREE.SpriteMaterial({ map: PS.t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, sizeAttenuation: false }));
  prompt.name = 'prompt'; prompt.renderOrder = 20; prompt.center.set(0.5, 0);
  prompt.scale.setScalar(NONE);
  group.add(prompt);
  let pId = null, pShown = null, pK = 0, pUsed = 0, pT = 0;

  // ---------------------------------------------------------------- the steam
  const SF = H.cup.steam;
  const steamMap = steamSheet(SF.frames);
  steamMap.repeat.set(1 / SF.frames, 1);
  const steam = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamMap, color: SF.tint, transparent: true, depthWrite: false, opacity: SF.alpha }));
  steam.name = 'steam'; steam.center.set(0.5, 0); steam.scale.set(SF.wide, SF.tall, 1); steam.renderOrder = 6;
  group.add(steam);
  let steamT = 0;

  // ---------------------------------------------------------------- the planets
  const TP = H.travel.planets, planets = [], ballGeo = new THREE.SphereGeometry(1, 32, 20);
  TP.colours.forEach((cols, i) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: planetTexture(i + 3, cols) }, turn: { value: 0 }, grey: { value: i ? TP.grey : 0 }, lit: { value: 1 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN; void main() { vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // (its own light, painted: a sun up and to the left, a thin bright rim of air)
      fragmentShader: `uniform sampler2D map; uniform float turn; uniform float grey; uniform float lit; varying vec2 vUv; varying vec3 vN;
        void main() { vec3 c = texture2D(map, vec2(vUv.x + turn, vUv.y)).rgb; float g = dot(c, vec3(0.3, 0.55, 0.15));
          c = mix(c, vec3(g) * 0.5, grey); float l = 0.12 + 0.95 * max(0.0, dot(vN, normalize(vec3(-0.55, 0.55, 0.65))));
          float rim = pow(1.0 - max(0.0, vN.z), 3.0) * (1.0 - grey) * 0.6;
          gl_FragColor = vec4((c * l + rim * vec3(1.0, 0.75, 0.6)) * lit, 1.0); }`,
    });
    const m = new THREE.Mesh(ballGeo, mat);
    m.name = 'planet' + i; m.frustumCulled = false; m.rotation.z = 0.25 - i * 0.15;
    m.position.set(TP.show[0] + i * TP.slide, TP.show[1], TP.show[2]);
    m.scale.setScalar(NONE);
    group.add(m);
    planets.push({ m, mat, k: 0, hot: 0, shake: 0 });
  });
  // (a ring round the one that can be picked)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf0a832).multiplyScalar(1.6) }));
  ring.name = 'planetRing'; ring.frustumCulled = false; ring.scale.setScalar(NONE);
  ring.position.copy(planets[0].m.position);
  group.add(ring);
  let turn = 0, selK = 0; // (selK: which planet is shown, sliding from one to the next)

  // ---------------------------------------------------------------- the window's sheet: light-travel, then the planet
  const TW = H.travel.window;
  const sheetMat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, warp: { value: 0 }, there: { value: 0 }, land: { value: new THREE.Color(TP.colours[0][0]) }, dark: { value: new THREE.Color(TP.colours[0][1]) }, pale: { value: new THREE.Color(TP.colours[0][2]) } },
    vertexShader: 'varying vec2 vP; void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float time; uniform float warp; uniform float there; uniform vec3 land; uniform vec3 dark; uniform vec3 pale; varying vec2 vP;
      float h1(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = h1(i.x + i.y * 57.0), b = h1(i.x + 1.0 + i.y * 57.0), c = h1(i.x + (i.y + 1.0) * 57.0), d = h1(i.x + 1.0 + (i.y + 1.0) * 57.0); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
      void main() {
        vec2 p = vec2(vP.x * 1.79, vP.y); float r = length(p), a = atan(p.y, p.x);
        // the light-travel: stars drawn out into lines that rush from the middle, a white heart
        float cell = floor((a + 3.14159) * 22.0), seed = h1(cell), s = fract(r * (0.5 + seed) - time * (1.4 + 2.2 * seed) + seed * 9.0);
        float mid = abs(fract((a + 3.14159) * 22.0) - 0.5), line = smoothstep(0.5, 0.05 + 0.3 * seed, mid) * step(0.45, seed);
        float streak = line * smoothstep(0.0, 0.5, s) * smoothstep(1.0, 0.75, s) * smoothstep(0.05, 0.5, r);
        vec3 tunnel = mix(vec3(0.02, 0.03, 0.12), vec3(0.1, 0.16, 0.5), smoothstep(1.6, 0.0, r));
        vec3 w = tunnel + mix(vec3(0.35, 0.55, 1.2), vec3(0.9, 1.0, 1.3), seed) * streak * 1.1 + vec3(0.7, 0.85, 1.3) * exp(-r * r * 14.0) * (0.8 + 0.2 * sin(time * 31.0));
        // the planet she has come to: its rim filling the window's lower half
        vec2 q = p - vec2(0.35, -1.75); float d = length(q) - 1.72, in0 = smoothstep(0.012, -0.012, d);
        float n = 0.6 * n2(q * 3.0 + 7.0) + 0.4 * n2(q * 8.0 + 2.0), sun = clamp(0.3 + 0.9 * dot(normalize(vec3(q, sqrt(max(0.0, 2.96 - dot(q, q))))), normalize(vec3(-0.5, 0.6, 0.6))), 0.05, 1.2);
        vec3 body = mix(mix(land, dark, smoothstep(0.4, 0.7, n)), pale, smoothstep(0.55, 0.25, n) * 0.5) * sun * 1.15;
        body += vec3(1.0, 0.55, 0.4) * smoothstep(-0.14, 0.0, d) * 0.5;
        float air = smoothstep(0.22, 0.0, d) * (1.0 - in0) * 0.4;
        vec3 planet = mix(vec3(1.0, 0.6, 0.45), body, in0); float pa = there * max(in0, air);
        gl_FragColor = vec4(mix(planet, w, warp), mix(pa, 1.0, warp));
      }`,
    transparent: true, depthWrite: false,
  });
  const sheet = new THREE.Mesh(new THREE.CircleGeometry(1, 48), sheetMat);
  sheet.name = 'windowSheet'; sheet.position.set(...TW.at); sheet.scale.set(TW.half[0], TW.half[1], 1); sheet.renderOrder = 2;
  group.add(sheet);

  // ---------------------------------------------------------------- the door's light
  const SG = H.signal, green = new THREE.Color(SG.colour), lampGroup = new THREE.Group();
  lampGroup.name = 'door_signal'; lampGroup.position.set(...SG.at);
  const metal = new THREE.MeshStandardMaterial({ color: 0x2c2a2c, roughness: 0.6, metalness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x143a1c, roughness: 0.25, metalness: 0, emissive: green, emissiveIntensity: SG.glow[1] });
  const foot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.13, 0.035], [0.1, 0.06], [0.095, 0.09], [0, 0.09]].map(([r, y]) => new THREE.Vector2(r, y)), 20), metal);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), glass);
  dome.position.y = 0.105; dome.scale.set(1, 1.25, 1);
  lampGroup.add(foot, dome);
  for (const a of [0, Math.PI / 2]) { const bar = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.011, 6, 20, Math.PI), metal); bar.position.y = 0.085; bar.rotation.y = a; bar.scale.y = 1.3; lampGroup.add(bar); } // the cage over it
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 24), metal); band.rotation.x = Math.PI / 2; band.position.y = 0.09; lampGroup.add(band);
  group.add(lampGroup);
  const signal = new THREE.PointLight(SG.colour, 0, SG.reach, 2);
  signal.name = 'door_signal_light'; signal.position.set(SG.at[0], SG.at[1] + 0.25, SG.at[2] - 0.15);
  group.add(signal);
  let lit = false;

  const v = new THREE.Vector3(), right = new THREE.Vector3();
  const toPage = (w, h) => [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
  return {
    group, prompt, steam, sheet, signal, planets: planets.map((p) => p.m),
    get state() { return { prompt: pShown, promptK: pK, signal: lit, warp: sheetMat.uniforms.warp.value, there: sheetMat.uniforms.there.value, planets: planets.map((p) => p.k), sel: selK, hot: planets.findIndex((p) => p.hot > 0.5), steam: steam.scale.x > 0.01 }; },
    // the prompt was used (E): it flashes
    used() { pUsed = H.prompt.used; },
    // a greyed-out planet was clicked: it shakes its head
    deny(i) { if (planets[i]) planets[i].shake = 0.35; },
    // where a planet is on the page and how big: [x, y, r] px (w, h: the page's size)
    planetOnPage(i, w, h) {
      const p = planets[i].m;
      v.copy(p.position).project(cam); const [x, y] = toPage(w, h);
      right.setFromMatrixColumn(cam.matrixWorld, 0);
      v.copy(p.position).addScaledVector(right, p.scale.x).project(cam); const [x2] = toPage(w, h);
      return [x, y, Math.abs(x2 - x)];
    },
    // S: what the room is doing { near (spot id or null), pad (a controller is used), picking (the planets are
    // up), sel (which planet is shown), hot (the planet under the cursor, or -1), warp (0..1 how strong the light-travel is), there (0..1 the
    // planet shown), arrived (the door's light flashes), cupAt (a Vector3: the cup's mouth, or null), time (s,
    // the room's clock), stop (in stop-motion: the clock the pictures go by is stepped) }; dt: seconds
    update(S, dt) {
      const P = H.prompt;
      // the prompt: it comes up over the spot he is near, rides a little, flashes when used
      pT += dt; pUsed = Math.max(0, pUsed - dt);
      if (S.near && S.near !== pId) { pId = S.near; pK = 0; }
      pK = Math.min(1, Math.max(0, pK + (S.near ? dt : -dt) / P.pop));
      pShown = pK > 0 ? pId : null;
      if (pShown) {
        const sp = H.spots[pId], i = PS.ids.indexOf(pId) * 2 + (S.pad ? 1 : 0), w = PS.wide[pId];
        PS.t.repeat.set(w / PS.W, 1 / PS.rows); PS.t.offset.set(0, 1 - (i + 1) / PS.rows);
        const pop = pK < 1 ? 1 + 0.25 * Math.sin(pK * Math.PI) : 1, k = (pK < 1 ? ss(0, 1, pK) : 1) * pop * (1 + 0.3 * (pUsed / P.used)), tall = P.tall * 2 * Math.tan((cam.fov * Math.PI) / 360); // (as tall on the screen wherever it hangs)
        prompt.scale.set((tall * w) / PS.ROW * k, tall * k, 1);
        prompt.position.set(sp.sign[0], sp.sign[1] + P.bob * Math.sin(pT * P.speed * Math.PI * 2), sp.sign[2]);
        prompt.material.color.setScalar(1 + 1.2 * (pUsed / P.used));
      } else prompt.scale.setScalar(NONE);
      // the steam over the cup: the next picture SF.fps times a second
      steamT += dt;
      if (S.cupAt) { steam.position.copy(S.cupAt); steam.position.y += SF.lift; steam.scale.set(SF.wide, SF.tall, 1); steamMap.offset.x = (Math.floor(steamT * SF.fps) % SF.frames) / SF.frames; }
      else steam.scale.setScalar(NONE);
      // the planets: they come up as the camera reaches the window; the one under the cursor grows
      turn = (turn + dt * TP.spin) % 1;
      const sel = S.sel ?? 0, step = dt / TP.turn;
      selK = S.picking ? (Math.abs(sel - selK) <= step ? sel : selK + Math.sign(sel - selK) * step) : sel;
      planets.forEach((p, i) => {
        p.k = Math.min(1, Math.max(0, p.k + (S.picking ? dt : -dt) / 0.25));
        p.hot += ((S.hot === i ? 1 : 0) - p.hot) * Math.min(1, dt * 14);
        p.shake = Math.max(0, p.shake - dt);
        // (one at a time: the shown one stands at its place, the others are off to its sides, shrunk to nothing)
        const d = i - selK, k = ss(0, 1, p.k) * Math.max(0, 1 - Math.abs(d) * 1.15) * (1 + (TP.hover - 1) * p.hot);
        p.m.position.x = TP.show[0] + d * TP.slide;
        p.m.scale.setScalar(Math.max(NONE, TP.radius * k));
        p.m.rotation.y = Math.sin(p.shake * 40) * p.shake * 1.4; // (a locked one shakes its head)
        p.mat.uniforms.turn.value = turn + i * 0.37;
        p.mat.uniforms.lit.value = i === 0 ? 1.15 + 0.5 * p.hot : 0.8;
      });
      const rk = planets[0].m.scale.x * (1.2 + 0.03 * Math.sin(S.time * 5));
      ring.scale.setScalar(Math.max(NONE, rk)); ring.position.copy(planets[0].m.position); ring.quaternion.copy(cam.quaternion);
      // the window
      sheetMat.uniforms.time.value = S.time; sheetMat.uniforms.warp.value = S.warp; sheetMat.uniforms.there.value = S.there;
      // the door's light: on and off, on and off
      lit = !!S.arrived && (S.time % SG.blink) < SG.blink / 2;
      glass.emissiveIntensity = lit ? SG.glow[0] : SG.glow[1];
      signal.intensity = lit ? SG.lamp : 0;
    },
  };
}
