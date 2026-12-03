// THE WAVE'S BAR IN THE PICTURE (the designer, 2026-12-03: "It should just be a simple bar that says Wave 1 in one row
// and that should be written to the inner part of the bar and the bar should empty as the enemies get killed and it
// should move very slightly and move a bit more on each enemy defeat"; and, for all of the game's UI: not drawn over
// everything, but under the game's look and in its stop-motion). One crooked black strip at the top centre, full of
// yellow that empties from the right with every kill, WAVE N written across it (black on the yellow, white on the
// black where it has emptied); a piece just lost stands white a moment. It is painted into a canvas and hung as a
// sprite before the battle's camera, so the look's film, scanlines, colours apart, dark edges and broken screen lie
// over it. It rides a hair, posed 12 times a second; every kill knocks it (down, aside, turned) and it settles; a new
// wave pops it in.
// The rules of the bar - how much is left, the lost piece, the kicks - stay src/ui/waveBar.js's (its HTML unseen):
// this draws what it holds.
import * as THREE from 'three';
import { hangOnPage } from './plateView.js';

const NONE = 1e-5;
const FONT = '"Goblin One", "Black Ops One", Georgia, serif';
const YEL = '#f6e52e', INK = '#0b0a08', BLK = '#070707', DARK = '#2b2922';

// scene, cam: the battle's; bar: the WaveBar (src/ui/waveBar.js); V: CONFIG.wave.view
export function buildWaveBar(scene, cam, bar, V) {
  const S = V.px, PAD = 24, W = V.w + 2 * PAD, H = V.h + 2 * PAD;
  const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
  const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, sizeAttenuation: false }));
  sp.name = 'waveBar'; sp.renderOrder = 40; sp.frustumCulled = false; sp.scale.setScalar(NONE);
  scene.add(sp);
  bar.root.style.opacity = '0'; // (its HTML keeps the rules and the tests' measures, unseen)

  const strip = [[0, 0.1], [0.4, 0.02], [1, 0], [0.995, 0.92], [0.55, 1], [0.004, 0.94]]; // (cut by hand)
  const trace = (x, y, w, h) => { c.beginPath(); strip.forEach(([a, b], i) => (i ? c.lineTo(x + a * w, y + b * h) : c.moveTo(x + a * w, y + b * h))); c.closePath(); };
  let key = '', painted = 0;
  const paint = (left, ghost, words) => {
    c.setTransform(S, 0, 0, S, 0, 0); c.clearRect(0, 0, W, H);
    c.translate(PAD, PAD);
    const B = V.edge, iw = V.w - 2 * B, ih = V.h - 2 * B;
    c.fillStyle = BLK; trace(0, 0, V.w, V.h); c.fill();
    c.save(); trace(B, B, iw, ih); c.clip();
    c.fillStyle = DARK; c.fillRect(B, B, iw, ih);
    // the words, white over the dark, then black over the yellow (written twice, the yellow's edge cutting them)
    c.font = `400 ${V.text}px ${FONT}`; if ('letterSpacing' in c) c.letterSpacing = '2px'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#fff'; c.fillText(words, V.w / 2, V.h / 2 + 2);
    // (the yellow up to what is left, the white piece past it; the words black over both - white on white was lost)
    const cutTo = (k) => { const x1 = B + iw * k; c.beginPath(); c.moveTo(B, B); c.lineTo(x1 + 5, B); c.lineTo(x1 - 5, B + ih); c.lineTo(B, B + ih); c.closePath(); };
    const lit = Math.max(left, ghost);
    if (lit > 0) {
      cutTo(lit); c.clip();
      c.fillStyle = '#fff'; c.fillRect(B, B, iw, ih);
      if (left > 0) { c.save(); cutTo(left); c.clip(); c.fillStyle = YEL; c.fillRect(B, B, iw, ih); c.restore(); }
      c.fillStyle = INK; c.fillText(words, V.w / 2, V.h / 2 + 2);
    }
    c.restore();
    tex.needsUpdate = true; painted++;
  };
  document.fonts?.load?.(`400 ${V.text}px "Goblin One"`).then(() => { key = ''; }).catch(() => {});

  let t = 0, knock = 0, side = 1, kicks = 0, n = -1, pop = 0, poseT = 1;
  return {
    sprite: sp,
    get state() { return { shown: sp.scale.y > 0.001, painted }; },
    // on: shown (a fight, the cards not up); dt: the fight's seconds; w, h: the page; stop: in poses. Called after the
    // camera is placed for the frame, so the bar stands where it should on this frame's picture.
    update(on, dt, w, h, stop) {
      const st = bar.state;
      if (!on || !st.on) { sp.scale.setScalar(NONE); return; }
      t += dt; knock = Math.max(0, knock - dt); pop = Math.max(0, pop - dt);
      if (st.n !== n) { n = st.n; pop = V.pop.time; kicks = st.kicks; }
      if (st.kicks !== kicks) { kicks = st.kicks; knock = V.knock.time; side = -side; } // (a kill: knocked, the other way each time)
      // the poses: read and painted at most V.fps times a second
      poseT += dt;
      if (!stop || poseT >= 1 / V.fps || !key) {
        poseT = 0;
        const left = Math.max(0, st.share), ghost = bar.ghost > 0 ? bar.ghost : 0, words = st.words || `WAVE ${st.n}`;
        const k = `${left.toFixed(4)}|${ghost.toFixed(4)}|${words}`;
        if (k !== key) { key = k; paint(left, ghost, words); }
      }
      const th = stop ? Math.floor(t * V.fps) / V.fps : t, TAU = Math.PI * 2;
      const kn = stop ? Math.ceil(knock * V.fps) / V.fps : knock, kk = (kn / V.knock.time) ** 2; // (hard at once, settling)
      const pk = pop > 0 ? 1 + V.pop.size * Math.max(0, (stop ? Math.ceil(pop * V.fps) / V.fps : pop) / V.pop.time) : 1;
      const u = Math.min(w / 2000, h / 1125);
      const x = w / 2 + side * V.knock.x * kk * u, y = (V.top + V.h / 2) * u + (V.bob * Math.sin(th * TAU * V.speed) + V.knock.y * kk) * u;
      hangOnPage(sp, cam, x, y, W * u * pk, H * u * pk, w, h);
      sp.material.rotation = V.tilt * Math.sin(th * TAU * V.speed * 1.37 + 1.3) + side * V.knock.turn * kk;
    },
  };
}
