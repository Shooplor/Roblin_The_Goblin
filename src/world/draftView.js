// THE UPGRADE CARDS AFTER A WAVE, AS DRAWN (the designer, 2026-12-03: "these cards should come out of some box
// which is 3D modeled in the same setting"; the rules: src/game/draft.js). The scrap crate comes up, its latch
// falls, its lid swings back, three cards rise out of it and fan into a row (the crate's own 'release' clip: the
// cards hang on its slot_0..2); the card under the cursor lifts and its edge lights ('focus', then 'hover'); the
// chosen one is punched and gets its tick ('choose'), the others tip back and fall away ('drop').
//
// A scene of its own with its own camera and lights, drawn OVER the battle's picture by a pass of its own right
// after the world's (so the bloom, the look's film, scanlines and dark edges lie over it too); a dark sheet before
// its camera dims the battle behind. Everything is made at boot and drawn once behind the loading cover: nothing
// is made, and no shader compiled, when the first crate comes. In stop-motion with the rest (the clips and the
// cards' riding are posed on the held clock); the camera and the dimming are smooth, as every camera and fade.
//
// A CARD'S FACE: its illustration is a picture file (CONFIG.models.card.textures: replace the file, or name
// another); its title, words, category and tag are painted here into one canvas a card, from CONFIG.draft.cards.
import * as THREE from 'three';
import { Pass } from 'three/addons/postprocessing/Pass.js';

const NONE = 1e-4, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const over = (t) => { t = clamp(t); return 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; }; // (past its end and back)

// the card's measures (tools/build-card.mjs: the print's picture lies over the whole front, 1000 x 1400 units)
const HW = 0.5, HH = 0.7, ART = { y0: -0.35, y1: 0.31 };
const BADGE = { c: [0, 0.555], w: 0.5, h: 0.1, cut: 0.03 }, TAG = { c: [0, -0.57], w: 0.4, h: 0.08, cut: 0.025 };
const HEAD = '"Black Ops One", Impact, sans-serif', BODY = '700 62px "Trebuchet MS", Verdana, sans-serif';
// a category's sign, drawn in a box of 32 x 36: a round, a shield, two chevrons
const ICON = {
  weapon: (c) => { c.fill(new Path2D('M4 10h14a8 8 0 0 1 0 16H4z')); c.fillRect(0, 12, 2.5, 3); c.fillRect(0, 21, 2.5, 3); },
  defense: (c) => c.fill(new Path2D('M14 2 26 6v10c0 8-5 14-12 17C7 30 2 24 2 16V6z')),
  ability: (c) => c.fill(new Path2D('M2 4h7l8 14-8 14H2l8-14zM15 4h7l8 14-8 14h-7l8-14z')),
};
const dark = (hex, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('');

// one card's printed face, painted into c (a canvas of V.print px; drawn in the builder's 1000 x 1400 units)
function paintPrint(c, K, V) {
  const s = V.print[0] / 1000, col = V.cats[K.cat] || '#d98a1e', py = (y) => (HH - y) * 1000;
  c.setTransform(s, 0, 0, s, 0, 0);
  let g = c.createLinearGradient(0, 0, 0, 1400); g.addColorStop(0, '#2e2a29'); g.addColorStop(1, '#262221');
  c.fillStyle = g; c.fillRect(0, 0, 1000, 1400);
  c.textBaseline = 'middle'; c.textAlign = 'left';
  // a tab with cut corners (the badge, the tag): its plate in the category's colour
  const tab = (b) => {
    const x = (b.c[0] - b.w / 2 + HW) * 1000, y = py(b.c[1] + b.h / 2), w = b.w * 1000, h = b.h * 1000, k = b.cut * 1000;
    g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, col); g.addColorStop(1, dark(col, 0.22));
    c.fillStyle = g; c.beginPath();
    c.moveTo(x + k, y); c.lineTo(x + w - k, y); c.lineTo(x + w, y + k); c.lineTo(x + w, y + h - k); c.lineTo(x + w - k, y + h); c.lineTo(x + k, y + h); c.lineTo(x, y + h - k); c.lineTo(x, y + k);
    c.closePath(); c.fill();
    return [x + w / 2, y + h / 2];
  };
  const words = (text, x, y, fill, drop) => { if (drop) { c.fillStyle = `rgba(0,0,0,${drop[1]})`; c.fillText(text, x, y + drop[0]); } c.fillStyle = fill; c.fillText(text, x, y); };
  const spaced = (em) => { if ('letterSpacing' in c) c.letterSpacing = em; };
  // the category: its sign and its word
  let [mx, my] = tab(BADGE);
  c.font = `50px ${HEAD}`; spaced('3px');
  const word = K.cat.toUpperCase(), ww = c.measureText(word).width, x0 = mx - (54 + 22 + ww) / 2;
  c.save(); c.translate(x0, my - 30); c.scale(54 / 32, 60 / 36); c.fillStyle = '#f4ead2'; ICON[K.cat]?.(c); c.restore();
  words(word, x0 + 76, my + 2, '#f0e4c8', [4, 0.45]);
  // the title, a line under it
  const tTop = py(0.49), tBot = py(ART.y1);
  c.font = `${K.title.length > 9 ? 96 : 112}px ${HEAD}`; spaced('2px'); c.textAlign = 'center';
  words(K.title, 500, (tTop + tBot) / 2 + 4, '#f0e4c8', [6, 0.6]);
  c.fillStyle = 'rgba(240,228,200,0.22)'; c.fillRect(0, tBot - 3, 1000, 3);
  // (the illustration's window is a hole in the print: black behind it)
  c.fillStyle = '#000'; c.fillRect(0, tBot, 1000, py(ART.y0) - tBot);
  // what it does
  const bTop = py(ART.y0), bBot = py(TAG.c[1] + TAG.h / 2), lines = K.text, lh = 76;
  c.fillStyle = 'rgba(240,228,200,0.22)'; c.fillRect(0, bTop, 1000, 3);
  c.font = BODY; spaced('0px');
  lines.forEach((l, i) => words(l, 500, (bTop + bBot) / 2 + (i - (lines.length - 1) / 2) * lh + 2, '#f0e4c8'));
  // PASSIVE / ACTIVE
  [mx, my] = tab(TAG);
  c.font = `44px ${HEAD}`; spaced('3px');
  words(K.tag, mx, my + 2, '#221a16');
}

// A pass that draws one more scene over what the world's pass drew, with a depth of its own
class OverPass extends Pass {
  constructor(scene, camera, behind) { super(); this.scene = scene; this.camera = camera; this.behind = behind; this.needsSwap = false; }
  render(renderer, writeBuffer, readBuffer) {
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    renderer.render(this.behind, this.camera); // (the dark sheet first: a see-through thing in the scene itself would be drawn after the crate, over it)
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = auto;
  }
}

// mCard, mCrate: the two models (src/render/models.js); C: CONFIG.draft
export function buildDraft(mCard, mCrate, C) {
  const V = C.view, T = C.time, L = V.lights;
  const scene = new THREE.Scene(); // (no background: the battle's picture stays behind it)
  const camera = new THREE.PerspectiveCamera(V.fov, 1, 0.5, 80);
  scene.add(camera);
  scene.add(new THREE.HemisphereLight(L.sky, L.ground, L.hemi));
  for (const [colour, power, from] of [L.key, L.rim]) { const d = new THREE.DirectionalLight(colour, power); d.position.set(...from); scene.add(d); }
  // the dark sheet over the battle, in a scene of its own drawn before this one: behind all of it
  const behind = new THREE.Scene();
  const dim = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x0a0605, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  dim.scale.setScalar(400); dim.frustumCulled = false;
  dim.onBeforeRender = (r, sc, cam) => { dim.position.copy(cam.position); dim.quaternion.copy(cam.quaternion); dim.translateZ(-5); dim.updateMatrixWorld(); };
  behind.add(dim);

  // ---- the crate (the one copy of its model) and its clip
  const crate = mCrate.scene; crate.name = 'crate';
  crate.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; if (o.material.name === 'crate') { o.material.map = mCrate.texture; o.material.needsUpdate = true; } } });
  scene.add(crate);
  const crateMixer = new THREE.AnimationMixer(crate), release = crateMixer.clipAction(mCrate.clips.release);
  release.setLoop(THREE.LoopOnce); release.clampWhenFinished = true; release.play();
  const relDur = mCrate.clips.release.duration;

  // ---- the cards: three copies of the model, each on a slot of the crate, each with its own printed face
  const cards = C.offer.map((_, i) => {
    const root = mCard.scene.clone(true), hold = new THREE.Group();
    hold.name = 'card_hold_' + i;
    const cv = document.createElement('canvas'); cv.width = V.print[0]; cv.height = V.print[1];
    const tex = new THREE.CanvasTexture(cv);
    tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mats = {};
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      const n = o.material.name;
      if (n === 'card') { o.material.map = mCard.texture; o.material.needsUpdate = true; }
      else if (n === 'print' || n === 'art') { o.material = mats[n] ||= o.material.clone(); if (n === 'print') o.material.map = tex; }
    });
    hold.add(root);
    crate.getObjectByName('slot_' + i).add(hold);
    const mixer = new THREE.AnimationMixer(root), acts = {};
    for (const [name, clip] of Object.entries(mCard.clips)) { const a = mixer.clipAction(clip); a.setLoop(name === 'hover' ? THREE.LoopRepeat : THREE.LoopOnce); a.clampWhenFinished = true; acts[name] = a; }
    return { root, hold, cv, ctx: cv.getContext('2d'), tex, art: mats.art, mixer, acts, now: null, lift: 0, id: null };
  });
  const DUR = Object.fromEntries(Object.entries(mCard.clips).map(([n, c]) => [n, c.duration]));
  // a card posed: clip `name` at t s
  const poseCard = (k, name, t) => {
    if (k.now !== name) { if (k.now) k.acts[k.now].stop(); k.acts[name].play(); k.now = name; }
    k.acts[name].time = name === 'hover' ? t % DUR.hover : clamp(t, 0, DUR[name] - 1e-3);
    k.mixer.update(0);
  };
  // which cards these are: their faces painted, their illustrations put in (again once the letters have loaded)
  let shownIds = '';
  const dress = (ids, force) => {
    if (!force && ids.join() === shownIds) return;
    shownIds = ids.join();
    cards.forEach((k, i) => {
      const K = C.cards[ids[i]]; if (!K) return;
      k.id = ids[i];
      paintPrint(k.ctx, K, V); k.tex.needsUpdate = true;
      k.art.map = mCard.textures[K.art] || null; // (the same kind of material with any of them: no new shader)
    });
  };
  dress(C.offer, true);
  for (const k of cards) k.art.needsUpdate = true;
  Promise.all([document.fonts?.load?.(`96px "Black Ops One"`)]).then(() => dress(shownIds.split(','), true)).catch(() => {});

  // ---- the camera: from the crate to the row of cards
  let w = 1, h = 1;
  const at = new THREE.Vector3(), eye = new THREE.Vector3();
  const place = (k) => {
    const A = V.crate, B = V.row, mix = (a, b) => a + (b - a) * k, tan = Math.tan((V.fov * Math.PI) / 360);
    const d = Math.max(mix(A.tall, B.tall), mix(A.wide, B.wide) / (w / h)) / (2 * tan), p = mix(A.pitch, B.pitch);
    at.set(mix(A.at[0], B.at[0]), mix(A.at[1], B.at[1]), mix(A.at[2], B.at[2]));
    eye.set(at.x, at.y + Math.sin(p) * d, at.z + Math.cos(p) * d);
    camera.aspect = w / h; camera.position.copy(eye); camera.lookAt(at);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  };
  place(0);

  // ---- the burst of light as the crate explodes open: a flare over its mouth and a sheet over the whole picture
  const O = V.open, F = V.flash, bumpsEnd = O.bumps * O.each;
  const fcv = document.createElement('canvas'); fcv.width = fcv.height = 256;
  { const c = fcv.getContext('2d'); c.translate(128, 128);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,240,200,0.85)'); g.addColorStop(0.5, 'rgba(255,190,90,0.28)'); g.addColorStop(1, 'rgba(255,160,60,0)');
    c.fillStyle = g; c.fillRect(-128, -128, 256, 256);
    // (rays, cut ragged: a drawn burst, not a soft lamp)
    c.fillStyle = 'rgba(255,250,225,0.5)';
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + (i % 3) * 0.13, w = 0.05 + (i % 4) * 0.022, r = 78 + ((i * 37) % 48); c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - w) * r, Math.sin(a - w) * r); c.lineTo(Math.cos(a) * (r + 10), Math.sin(a) * (r + 10)); c.lineTo(Math.cos(a + w) * r, Math.sin(a + w) * r); c.closePath(); c.fill(); } }
  const flareTex = new THREE.CanvasTexture(fcv); flareTex.colorSpace = THREE.SRGBColorSpace;
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, color: F.colour, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
  flare.position.set(0, 1.5, 0.3); flare.scale.setScalar(NONE); flare.renderOrder = 20; flare.frustumCulled = false;
  scene.add(flare);
  const sheet = new THREE.Mesh(dim.geometry, new THREE.MeshBasicMaterial({ color: F.colour, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  sheet.position.z = -1; sheet.scale.setScalar(40); sheet.renderOrder = 21; sheet.frustumCulled = false;
  camera.add(sheet);

  // ---- the heading over the cards, painted once: Goblin One in the wave bar's yellow, a black edge and drop
  const TT = V.title, tcv = document.createElement('canvas'); tcv.width = TT.px[0]; tcv.height = TT.px[1];
  const titleTex = new THREE.CanvasTexture(tcv); titleTex.colorSpace = THREE.SRGBColorSpace; titleTex.anisotropy = 4;
  const paintTitle = () => {
    const c = tcv.getContext('2d'), W = TT.px[0], Hh = TT.px[1], face = '"Goblin One", "Black Ops One", Georgia, serif';
    let size = Hh * 0.6;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, Hh); c.textAlign = 'center'; c.textBaseline = 'middle';
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    c.font = `400 ${size}px ${face}`; size *= Math.min(1, (W * 0.9) / c.measureText(TT.text).width); c.font = `400 ${size}px ${face}`; // (whatever the letters: it fits its strip)
    c.lineJoin = 'round'; c.lineWidth = size * 0.2; c.strokeStyle = '#0b0a08';
    c.strokeText(TT.text, W / 2, Hh / 2 + size * 0.1); c.strokeText(TT.text, W / 2, Hh / 2);
    c.fillStyle = TT.colour; c.fillText(TT.text, W / 2, Hh / 2);
    titleTex.needsUpdate = true;
  };
  paintTitle();
  document.fonts?.load?.('96px "Goblin One"').then(paintTitle).catch(() => {});
  const title = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: titleTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
  title.position.set(...TT.at); title.renderOrder = 15; title.frustumCulled = false; title.scale.setScalar(NONE);
  scene.add(title);

  const pass = new OverPass(scene, camera, behind);
  const state = { on: false, crate: 0, clips: [], dim: 0, cam: 0, flash: 0, knock: 0, title: false };
  const v = new THREE.Vector3(), q = new THREE.Vector3();
  let lastState = 'none';

  const api = {
    scene, behind, camera, pass, crate, cards, state,
    textures: [mCard.texture, mCrate.texture, flareTex, titleTex, ...Object.values(mCard.textures), ...cards.map((k) => k.tex)],
    setSize(nw, nh) { w = nw; h = nh; place(state.cam); },
    // card i's place in the picture: [x, y, half its width, half its height] (-1..1, as the cursor's), where it
    // hangs in the row (not where its lifting has it)
    onPage(i) {
      scene.updateMatrixWorld();
      cards[i].hold.parent.getWorldPosition(v);
      q.copy(v).project(camera);
      const cx = q.x, cy = q.y;
      q.set(v.x + HW, v.y + HH, v.z).project(camera);
      return [cx, cy, Math.abs(q.x - cx), Math.abs(q.y - cy)];
    },
    // the card under a point of the picture (-1: none)
    hitAt(x, y) {
      for (let i = 0; i < cards.length; i++) { const r = api.onPage(i); if (Math.abs(x - r[0]) <= r[2] && Math.abs(y - r[1]) <= r[3]) return i; }
      return -1;
    },
    // One frame. D: the draft (src/game/draft.js); dt: s; fps: poses a second (0: smooth - stop-motion off)
    update(D, dt, fps) {
      const on = D.state !== 'none';
      pass.enabled = on; state.on = on;
      if (!on) { lastState = 'none'; state.dim = dim.material.opacity = 0; return; }
      if (lastState === 'none') { dress(D.cards); for (const k of cards) k.lift = 0; }
      lastState = D.state;
      const hd = (t) => (fps ? Math.floor(t * fps + 1e-4) / fps : t), t = hd(D.t);
      const opening = D.state === 'opening', away = D.state === 'away', picked = D.state === 'picked';
      // the crate: it comes up from below, opens, stands; at the end it sinks away
      const sink = opening ? 1 - over(t / T.come) : away ? ease(t / T.away) ** 2 : 0;
      crate.position.y = -V.from * sink;
      // the opening: something knocks from inside - each knock swells the crate, throws it askew, makes it hop and
      // cracks the lid - harder each time; then it bursts: the lid is back at once and the cards are thrown out
      const o = opening ? t - T.come : 1e3; // (s into the opening)
      let knock = 0, side = 1, hard = 0, clipT = relDur - 1e-3;
      if (o < 0) clipT = 0;
      else if (o < bumpsEnd) {
        const i = Math.floor(o / O.each), u = (o - i * O.each) / O.each;
        knock = Math.sin(Math.min(1, u * 1.6) * Math.PI) * (1 - u * 0.5); side = i % 2 ? -1 : 1; hard = 0.55 + 0.45 * (i / Math.max(1, O.bumps - 1));
        clipT = Math.min(0.17, o * 1.4) + O.crack * knock * hard; // (the latch falls with the first knock)
      } else if (opening) clipT = Math.min(relDur - 1e-3, O.clipFrom + ((o - bumpsEnd) / O.pop) * (relDur - O.clipFrom));
      const b = knock * hard;
      crate.scale.set(1 + O.bulge[0] * b, 1 + O.bulge[1] * b * (side > 0 ? 1 : -0.5), 1 + O.bulge[0] * b * 0.7);
      crate.rotation.set(0, O.tilt * b * side * 0.6, O.tilt * b * side);
      crate.position.y += O.hop * b; crate.position.x = 0.07 * b * side;
      release.time = clipT;
      crateMixer.update(0);
      // the burst of light, from the last knock's end
      const fl = opening ? (o - bumpsEnd) / F.time : away || !opening ? (D.state === 'choose' ? (t + T.release - bumpsEnd) / F.time : 2) : 2;
      const lit = fl >= 0 && fl < 1;
      flare.scale.setScalar(lit ? F.size * (0.35 + 0.65 * Math.min(1, fl * 4)) * (1 - fl * 0.5) : NONE);
      flare.material.opacity = lit ? 1 - fl * fl : 0; flare.material.rotation = Math.floor(fl * 5) * 0.4;
      sheet.material.opacity = lit ? F.sheet * Math.max(0, 1 - fl * 2.6) : 0;
      state.flash = lit ? 1 - fl : 0; state.knock = b;
      // the heading: it lands as the cards do, then rocks and rides; it goes with them
      const ta = opening ? o - bumpsEnd - O.pop * 0.5 : 1e3, tk = picked ? 1 - ease((t - 0.2) / 0.3) : away ? 0 : over(ta / TT.pop);
      const tw = (hd(D.t) / TT.rock[2]) * TAU;
      title.scale.set(Math.max(NONE, TT.tall * (TT.px[0] / TT.px[1]) * tk), Math.max(NONE, TT.tall * tk), 1);
      title.position.y = TT.at[1] + TT.rock[1] * Math.sin(tw * 1.3); title.rotation.z = -0.02 + TT.rock[0] * Math.sin(tw);
      state.title = ta >= 0 && tk > 0.5;
      state.crate = release.time;
      // the cards
      cards.forEach((k, i) => {
        const H = k.hold;
        H.position.set(0, 0, 0); H.rotation.set(0, 0, 0); H.scale.setScalar(1);
        if (opening) { k.lift = 0; poseCard(k, 'focus', 0); }
        else if (D.state === 'choose') {
          k.lift = D.focus === i ? k.lift + dt : Math.max(0, Math.min(k.lift, DUR.focus) - dt * V.back);
          const l = hd(k.lift);
          if (l <= DUR.focus) poseCard(k, 'focus', l); else poseCard(k, 'hover', l - DUR.focus);
          // (a card nobody points at rides and rocks a little, each on its own beat)
          const idle = 1 - clamp(k.lift / DUR.focus), a = (hd(D.t) / V.bob[2]) * TAU + i * 2.1;
          H.position.y = V.bob[0] * Math.sin(a) * idle; H.rotation.z = V.bob[1] * Math.sin(a * 0.7 + i * 1.3) * idle;
        } else if (i === D.picked) {
          poseCard(k, 'choose', picked ? t : DUR.choose);
          if (away) { const u = ease(t / T.away); H.position.y = V.from * sink + 0.5 * u; H.scale.setScalar(Math.max(NONE, 1 - u)); } // (it does not sink with the crate: it goes up and is gone)
        } else {
          poseCard(k, 'drop', picked ? t : DUR.drop);
          const f = picked ? t : T.picked;
          H.position.y = -0.5 * V.fall * f * f; // (it falls on, out of the picture)
          if (away) H.scale.setScalar(NONE);
        }
      });
      state.clips = cards.map((k) => k.now);
      // the dark behind, and the camera going from the crate up to the row (both smooth)
      state.dim = dim.material.opacity = V.dim * (opening ? clamp(D.t / T.come) : away ? 1 - clamp(D.t / T.away) : 1);
      state.cam = opening ? ease((D.t - T.come - V.move[0]) / (V.move[1] - V.move[0])) : 1;
      if (!opening) { crate.scale.setScalar(1); crate.rotation.set(0, 0, 0); crate.position.x = 0; }
      place(state.cam);
    },
  };
  return api;
}
