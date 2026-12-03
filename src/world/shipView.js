// What the walkable ship adds to the hub's room (the designer, 2026-12-03), all made at boot and drawn once
// behind the loading cover - nothing is made, shown for the first time or lit anew while the game runs (what is
// not wanted is shrunk to nothing or see-through):
//   - the PROMPT of the spot he is near: the designer's yellow square with the key on it and a black strip with the
//     words, hung in the room over the thing, rocking and riding up and down; with a controller its key is a square;
//   - the STEAM over his coffee: flat 2D pictures, one after another;
//   - the PLANETS before the cockpit's window (the travel's choice): four balls, three of them grey;
//   - the WINDOW's sheet: the light-travel, and the planet she arrives over;
//   - the DOOR'S LIGHT: a green lamp in a cage on the lock's post, and its light on the room.
// View only: src/main.js tells it what the room is doing (src/game/ship.js).
import * as THREE from 'three';

const NONE = 1e-5; // (shrunk to nothing: still drawn, so nothing is ever compiled or sent to the card in play)
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- the prompts' sheets (the designer's own design, 2026-12-03: a yellow square of cut paper with the key on it
// in black, and a black strip with the words in white - Goblin One, all a little askew). keys: two squares side
// by side (the keyboard's E, the controller's square); bands: a strip for each spot. Drawn again by draw() once
// the letters' font has come (until then: the browser's stand-in letters).
const FONT = '"Goblin One", "Black Ops One", Georgia, serif';
function promptSheets(spots, P) {
  const ids = Object.keys(spots), CELL = 256, ROW = 128, W = 1024;
  const kc = document.createElement('canvas'), bc = document.createElement('canvas'), k = kc.getContext('2d'), x = bc.getContext('2d');
  kc.width = CELL * 2; kc.height = CELL; bc.width = W; bc.height = ROW * ids.length;
  const wide = {};
  const quad = (c, pts, fill) => { c.fillStyle = fill; c.beginPath(); pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); c.fill(); };
  const draw = () => {
    k.clearRect(0, 0, kc.width, kc.height); x.clearRect(0, 0, bc.width, bc.height);
    [0, 1].forEach((pad) => {
      k.save(); k.translate(CELL * (pad + 0.5), CELL / 2); k.rotate(-0.13);
      quad(k, [[-97, -90], [93, -98], [99, 91], [-92, 97]], P.key); // (cut by hand: no two sides alike)
      k.rotate(-0.03); k.fillStyle = P.ink;
      if (pad) { k.fillRect(-52, -52, 104, 104); k.fillStyle = P.key; k.fillRect(-30, -30, 60, 60); }
      else {
        k.font = '400 150px ' + FONT; k.textAlign = 'left'; k.textBaseline = 'alphabetic';
        const m = k.measureText('E'); // (set by what the letter really covers: dead in the middle of the square)
        k.fillText('E', -(m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2 + m.actualBoundingBoxLeft, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
      }
      k.restore();
    });
    ids.forEach((id, i) => {
      x.save(); x.translate(0, ROW * (i + 0.5));
      x.font = '400 54px ' + FONT; x.textAlign = 'left'; x.textBaseline = 'middle';
      if ('letterSpacing' in x) x.letterSpacing = '3px';
      const w = Math.min(W, Math.ceil(84 + x.measureText(spots[id].label).width + 44));
      wide[id] = w;
      quad(x, [[0, -50], [w, -44], [w - 7, 43], [5, 52]], P.band); // (a strip, a little narrower at its far end)
      x.fillStyle = P.words; x.fillText(spots[id].label, 84, 2);
      x.restore();
    });
  };
  draw();
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; return t; };
  const keys = tex(kc), bands = tex(bc);
  keys.repeat.set(0.5, 1);
  // (the font comes from the net: if it was not there yet, the sheets are drawn again when it is)
  document.fonts?.load?.('400 54px "Goblin One"').then(() => { draw(); keys.needsUpdate = bands.needsUpdate = true; }).catch(() => {});
  return { keys, bands, ids, wide, W, ROW, CELL };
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
  const PS = promptSheets(H.spots, H.prompt);
  const sign = (map, name, order) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, sizeAttenuation: false }));
    sp.name = name; sp.renderOrder = order; sp.frustumCulled = false; sp.scale.setScalar(NONE); group.add(sp); return sp; };
  const strip = sign(PS.bands, 'promptBand', 20), prompt = sign(PS.keys, 'prompt', 21); // (the strip behind, the key's square over its end)
  let pId = null, pShown = null, pK = 0, pUsed = 0, pT = 0;
  // a sprite set so that its middle is (x, y) sheet pixels from the point it hangs at (y up), w x h pixels big,
  // turned by rot (rad, anticlockwise); one: what one sheet pixel is in the sprite's own measure
  const put = (sp, x, y, w, h, rot, one) => {
    const c = Math.cos(rot), sn = Math.sin(rot);
    sp.center.set(0.5 - (c * x + sn * y) / w, 0.5 - (-sn * x + c * y) / h); // (a sprite turns round its hanging point: its middle is brought back)
    sp.scale.set(w * one, h * one, 1); sp.material.rotation = rot;
  };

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
  let lit = false, poseT = 0, posed = 0; // (poseT: s since the room's added parts were last posed; posed: how often - the tests')

  const v = new THREE.Vector3(), right = new THREE.Vector3();
  const toPage = (w, h) => [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
  return {
    group, prompt, strip, steam, sheet, signal, planets: planets.map((p) => p.m),
    get state() { return { prompt: pShown, promptK: pK, signal: lit, warp: sheetMat.uniforms.warp.value, there: sheetMat.uniforms.there.value, planets: planets.map((p) => p.k), sel: selK, posed, hot: planets.findIndex((p) => p.hot > 0.5), steam: steam.scale.x > 0.01 }; },
    // the prompt was used (E): it flashes
    used() { pUsed = H.prompt.used; },
    // a greyed-out planet was clicked: it shakes its head
    deny(i) { if (planets[i]) planets[i].shake = 0.35; },
    // planet i can (or cannot) be travelled to: in its colours, or grey (a number given to its shader: none is made)
    opened(i, yes) { if (planets[i]) planets[i].mat.uniforms.grey.value = yes ? 0 : TP.grey; },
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
    // the room's clock), stop (in stop-motion: posed only fps times a second), fps }; dt: seconds
    update(S, dt) {
      const P = H.prompt;
      // the steam over the cup: the next picture SF.fps times a second; it goes with his hand every frame (his place is not held)
      steamT += dt;
      if (S.cupAt) { steam.position.copy(S.cupAt); steam.position.y += SF.lift; steam.scale.set(SF.wide, SF.tall, 1); steamMap.offset.x = (Math.floor(steamT * SF.fps) % SF.frames) / SF.frames; }
      else steam.scale.setScalar(NONE);
      // STOP-MOTION: everything else here - the prompt's coming and flash, the planets' turning, sliding and
      // growing, the light-travel in the window, the door's lamp - is posed S.fps times a second and held between
      poseT += dt;
      if (S.stop && posed && poseT < 1 / (S.fps || 12) - 1e-6) return;
      dt = poseT; poseT = 0; posed++;
      // the prompt: it comes up over the spot he is near, rides a little, flashes when used
      pT += dt; pUsed = Math.max(0, pUsed - dt);
      if (S.near && S.near !== pId) { pId = S.near; pK = 0; }
      pK = Math.min(1, Math.max(0, pK + (S.near ? dt : -dt) / P.pop));
      pShown = pK > 0 ? pId : null;
      if (pShown) {
        const sp = H.spots[pId], w = PS.wide[pId], C = PS.CELL, TAU = Math.PI * 2;
        PS.bands.repeat.set(w / PS.W, 1 / PS.ids.length); PS.bands.offset.set(0, 1 - (PS.ids.indexOf(pId) + 1) / PS.ids.length);
        PS.keys.offset.x = S.pad ? 0.5 : 0;
        const pop = pK < 1 ? 1 + 0.25 * Math.sin(pK * Math.PI) : 1, k = (pK < 1 ? ss(0, 1, pK) : 1) * pop * (1 + 0.3 * (pUsed / P.used));
        const one = (P.tall / C) * 2 * Math.tan((cam.fov * Math.PI) / 360) * k; // (as big on the screen wherever it hangs)
        // WACKY: the whole sign rides up and down and rocks, the key's square rocks and hops by itself, the strip
        // lags behind - posed P.fps times a second like everything else here (0: smoothly)
        const t = (P.fps ? Math.floor(pT * P.fps) / P.fps : pT) * TAU * P.speed, rock = P.tilt * Math.sin(t * 1.37 + 1.3) + (1 - pK) * 0.5;
        const bob = P.bob * Math.sin(t), left = -(C * 0.73 + w) / 2, cr = Math.cos(rock), sr = Math.sin(rock);
        const at = (x, y) => [cr * x - sr * y, C / 2 + bob + sr * x + cr * y]; // (rocked round the sign's own middle, which hangs C / 2 over the point)
        const [kx, ky] = at(left + C / 2, P.hop * Math.sin(t * 2.1 + 0.4)), [bx, by] = at(left + C * 0.73 + w / 2, -8 + P.hop * 0.6 * Math.sin(t * 1.7 + 2.6));
        put(prompt, kx, ky, C, C, rock + P.keyTilt * Math.sin(t * 0.83 + 4), one);
        put(strip, bx, by, w, PS.ROW, rock + 0.045 + P.bandTilt * Math.sin(t * 1.9 + 0.7), one);
        prompt.position.set(...sp.sign); strip.position.set(...sp.sign);
        prompt.material.color.setScalar(1 + 1.2 * (pUsed / P.used)); strip.material.color.setScalar(1 + 1.2 * (pUsed / P.used));
      } else { prompt.scale.setScalar(NONE); strip.scale.setScalar(NONE); }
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
