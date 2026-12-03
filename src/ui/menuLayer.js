// THE MENUS IN THE PICTURE (the designer, 2026-12-03: "The settings popup should be made in our wacky style plus
// something that can be used with controller as well"; "Return the save slots in the game right before the camera
// zooms in to the ship ... a simple horizontal wacky rectangular window with three slot cards there and the ability
// to choose a slot, to delete an existing slot with right click"; and the standing rule that every piece of UI lies
// under the game's look). ONE page-sized canvas, painted in poses (CONFIG.ui.layer.fps a second) only while a menu is
// up, laid over the picture by a pass of its own right before the look's - so the film, the scanlines, the colours
// apart and the dark edges lie over it (not the bloom: the yellow would glow, nor the tone mapping: it keeps its colours).
// THE HTML STAYS, UNSEEN (opacity 0): it takes the mouse - the hover, the click, the slider's drag, the right click -
// and lays the menus out; this reads where each part of it is and what state it is in, and paints that in the wacky
// yellow: crooked black sheets on yellow ones, a yellow tab with the menu's name, cut-paper buttons, the red Q.
// MENU KEYS (and a controller): up / down (W S, the arrows, the controller's arrows, a flick of the left stick) go from
// row to row; left / right (A D ...) turn a slider or the full screen's switch, or go from card to card; E / Enter / X /
// Square work the one in focus; Q / the circle go back (NOT Esc: it would drop the designer out of the whole screen);
// on the slots Triangle / Delete deletes the one in focus (asked twice, as the right click).
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const D = Math.PI / 180, TAU = Math.PI * 2;
const FONT = '"Goblin One", "Black Ops One", Georgia, serif';
const YEL = '#f6e52e', INK = '#0b0a08', BLK = '#070707', WHITE = '#f7f3e8', RED = '#e0352b';
const $ = (id) => document.getElementById(id);
const shown = (e) => !!e && !e.hidden && e.offsetParent !== null;

// ---------------------------------------------------------------- drawing helpers (page px)
const poly = (c, x, y, w, h, pts) => { c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(x + a * w, y + b * h) : c.moveTo(x + a * w, y + b * h))); c.closePath(); };
const spaced = (c, s) => { if ('letterSpacing' in c) c.letterSpacing = s; };
const turned = (c, x, y, w, h, deg, s = 1) => { c.translate(x + w / 2, y + h / 2); c.rotate(deg * D); c.scale(s, s); c.translate(-w / 2, -h / 2); };
const CUTS = [
  [[0.03, 0.02], [0.98, 0], [1, 0.97], [0, 1]], [[0, 0], [1, 0.03], [0.97, 1], [0.02, 0.96]],
  [[0.02, 0.03], [1, 0], [0.98, 0.98], [0, 0.95]], [[0, 0.02], [0.96, 0], [1, 1], [0.04, 0.97]], [[0.04, 0], [1, 0.04], [0.96, 0.96], [0, 1]],
];
// text that fits: as big as `size`, smaller if it would be wider than maxW
function fit(c, text, size, maxW, sp = 0.04) {
  let s = size;
  for (let k = 0; k < 8; k++) { c.font = `400 ${s}px ${FONT}`; spaced(c, `${s * sp}px`); if (c.measureText(text).width <= maxW) break; s *= 0.9; }
  return s;
}
function words(c, text, x, y, size, col, align = 'left', maxW = 1e9, sp = 0.04) {
  fit(c, text, size, maxW, sp); c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(text, x, y);
}
// the big sheet: a crooked black one on a yellow one, a little off it
function sheet(c, r, rock, u) {
  c.save(); turned(c, r.x, r.y, r.w, r.h, 0.6 + rock);
  c.save(); c.translate(7 * u * 2, 8 * u * 2); turned(c, 0, 0, r.w, r.h, 0.8); c.fillStyle = YEL; poly(c, 0, 0, r.w, r.h, [[0.01, 0.06], [0.4, 0.01], [0.99, 0.03], [1, 0.95], [0.52, 1], [0, 0.95]]); c.fill(); c.restore();
  c.fillStyle = BLK; poly(c, 0, 0, r.w, r.h, [[0, 0.04], [0.38, 0], [1, 0.03], [0.985, 0.96], [0.55, 1], [0.015, 0.94]]); c.fill();
  c.restore();
}
// the menu's name on a yellow tab, askew
function tab(c, x, y, text, size, rock) {
  c.font = `400 ${size}px ${FONT}`; spaced(c, `${size * 0.05}px`);
  const w = c.measureText(text).width + size * 1.1, h = size * 1.55;
  c.save(); turned(c, x, y, w, h, -3 + rock); c.fillStyle = YEL; poly(c, 0, 0, w, h, [[0, 0.06], [1, 0], [0.98, 0.94], [0.02, 1]]); c.fill();
  c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + size * 0.05); c.restore();
}
// the red Q that closes (turns the other way and grows when it is under the cursor or in focus)
function redQ(c, r, hot, rock) {
  c.save(); turned(c, r.x, r.y, r.w, r.h, (hot ? -5 : 6) + rock, hot ? 1.18 : 1);
  c.fillStyle = hot ? '#ff4033' : RED; poly(c, 0, 0, r.w, r.h, [[0.04, 0], [1, 0.05], [0.95, 1], [0, 0.94]]); c.fill();
  if (hot) { c.strokeStyle = '#fff'; c.lineWidth = Math.max(2, r.w * 0.06); c.stroke(); }
  c.fillStyle = '#fff'; c.font = `400 ${r.h * 0.62}px ${FONT}`; spaced(c, '0px'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Q', r.w / 2, r.h / 2 + r.h * 0.04); c.restore();
}
// a cut-paper button: its colour, its words in ink; in focus it grows a little, turns the other way, edged in white
function paper(c, r, text, hot, i, rock, fill = YEL, ink = INK, size = r.h * 0.46) {
  const cut = CUTS[i % 5];
  c.save(); turned(c, r.x, r.y, r.w, r.h, (hot ? -2.2 : (i % 2 ? 1.1 : -0.9)) + rock, hot ? 1.07 : 1);
  if (hot) { c.strokeStyle = '#fff'; c.lineWidth = Math.max(3, r.h * 0.09); c.lineJoin = 'miter'; poly(c, 0, 0, r.w, r.h, cut); c.stroke(); }
  c.fillStyle = fill; poly(c, 0, 0, r.w, r.h, cut); c.fill();
  words(c, text, r.w / 2, r.h / 2 + size * 0.06, size, ink, 'center', r.w * 0.9);
  c.restore();
}
const rel = (e, o) => { const b = e.getBoundingClientRect(); return { x: b.left - (o?.x || 0), y: b.top - (o?.y || 0), w: b.width, h: b.height }; };

// ---------------------------------------------------------------- THE PAUSE MENU AND THE SETTINGS (#pause in index.html)
function pauseMenu() {
  const root = $('pause');
  root.classList.add('painted');
  const nav = { i: -1, list: [] };
  const items = () => {
    if (shown($('settingsPanel'))) return [...$('settingsPanel').querySelectorAll('.srow')];
    if (shown($('pauseMain'))) return [...$('pauseMain').querySelectorAll('.mbtn')].filter((b) => !b.hidden);
    return [];
  };
  root.addEventListener('pointerover', (e) => { const t = e.target.closest?.('.mbtn, .srow, #btnSettingsBack'); if (!t) return; const L = items(); nav.i = L.indexOf(t); nav.q = t.id === 'btnSettingsBack'; });
  root.addEventListener('pointerleave', () => { nav.q = false; });
  let was = '';
  return {
    nav,
    get on() { if (root.hidden) was = ''; return !root.hidden; }, // (put away: the next time it comes up, it starts on its first row)
    items,
    // what it shows now
    read() {
      if (root.hidden) return null;
      const L = items(), which = shown($('settingsPanel')) ? 'settings' : shown($('pauseMain')) ? 'pause' : '';
      if (which !== was) { was = which; nav.i = 0; nav.q = false; } // (a menu comes up with its first row in focus: a controller starts there)
      nav.list = L;
      if (nav.i >= L.length) nav.i = L.length - 1;
      if (which === 'pause') {
        const P = $('pauseMain'), h2 = P.querySelector('h2');
        return { which, box: rel(P), title: h2.textContent.toUpperCase(), titleR: rel(h2), note: P.querySelector('.version')?.textContent || '',
          btns: L.map((b, i) => ({ r: rel(b), text: b.textContent.toUpperCase(), hot: i === nav.i, sure: b.classList.contains('sure') })) };
      }
      if (which === 'settings') {
        const S = $('settingsPanel');
        return { which, box: rel(S), title: 'SETTINGS', titleR: rel(S.querySelector('h2')), q: { ...rel($('btnSettingsBack')), hot: !!nav.q },
          heads: [...S.querySelectorAll('h3')].map((h) => ({ r: rel(h), text: h.textContent })),
          rows: L.map((row, i) => {
            const inp = row.querySelector('input'), lab = row.querySelector('.lab'), out = row.querySelector('output');
            const range = inp.type === 'range';
            return { hot: i === nav.i, lab: lab.firstChild.textContent.trim(), labR: rel(lab), note: row.querySelector('.note')?.textContent || '',
              kind: range ? 'range' : 'switch', ctl: rel(range ? inp : row.querySelector('.sw')), v: range ? (inp.value - inp.min) / (inp.max - inp.min) : inp.checked ? 1 : 0, out: out?.textContent || '', outR: out && rel(out) };
          }) };
      }
      return { which: '' };
    },
    paint(c, B, pose, u, W, H) {
      c.fillStyle = 'rgba(0, 0, 0, 0.5)'; c.fillRect(0, 0, W, H); // (the veil: the game behind it dimmed)
      if (!B.which) return;
      const rock = (k) => 0.35 * Math.sin(pose * 0.9 + k * 1.7);
      const pad = 34 * u, box = { x: B.box.x - pad, y: B.box.y - pad * 0.6, w: B.box.w + pad * 2, h: B.box.h + pad * 1.3 };
      sheet(c, box, rock(0) * 0.4, u);
      tab(c, box.x + 26 * u, box.y - 34 * u, B.title, 46 * u, rock(1));
      if (B.which === 'pause') {
        B.btns.forEach((b, i) => paper(c, b.r, b.text, b.hot, i, rock(i + 2), b.sure ? RED : YEL, b.sure ? '#fff' : INK, b.r.h * 0.42));
        if (B.note) words(c, B.note, box.x + box.w / 2, box.y + box.h - 22 * u, 16 * u, '#8f8a7c', 'center');
        return;
      }
      for (const h of B.heads) { words(c, h.text, h.r.x, h.r.y + h.r.h / 2, h.r.h * 0.62, YEL, 'left', h.r.w, 0.12); c.fillStyle = YEL; c.save(); turned(c, h.r.x, h.r.y + h.r.h - 3 * u, h.r.w, 3 * u, -0.4); c.fillRect(0, 0, h.r.w, 3 * u); c.restore(); }
      B.rows.forEach((r, i) => {
        const k = rock(i + 3);
        // its name: white, yellow in focus - and a yellow wedge before it
        words(c, r.lab, r.labR.x + (r.hot ? 18 * u : 0), r.labR.y + r.labR.h / 2, 26 * u, r.hot ? YEL : '#fff', 'left', r.labR.w);
        if (r.hot) { c.fillStyle = YEL; c.beginPath(); c.moveTo(r.labR.x - 4 * u, r.labR.y + r.labR.h / 2 - 9 * u); c.lineTo(r.labR.x + 10 * u, r.labR.y + r.labR.h / 2); c.lineTo(r.labR.x - 4 * u, r.labR.y + r.labR.h / 2 + 9 * u); c.fill(); }
        if (r.note) words(c, r.note, r.labR.x, r.labR.y + r.labR.h / 2 + 22 * u, 15 * u, '#9b968a', 'left', r.labR.w);
        const s = r.ctl;
        if (r.kind === 'range') {
          // a crooked strip filling with yellow, a white block on it where it is set
          const sh = 20 * u, sy = s.y + s.h / 2 - sh / 2;
          c.save(); turned(c, s.x, sy, s.w, sh, k * 0.6 - 0.5);
          c.fillStyle = '#2b2a25'; poly(c, 0, 0, s.w, sh, [[0, 0.1], [1, 0], [0.995, 1], [0.005, 0.88]]); c.fill();
          c.fillStyle = YEL; poly(c, 0, 0, Math.max(4 * u, s.w * r.v), sh, [[0, 0.1], [1, 0.06], [1, 0.95], [0.005, 0.88]]); c.fill();
          const hw = 16 * u, hh = 40 * u, hx = s.w * r.v - hw / 2;
          c.save(); turned(c, hx, sh / 2 - hh / 2, hw, hh, r.hot ? -6 : 3, r.hot ? 1.15 : 1);
          c.fillStyle = r.hot ? '#fff' : WHITE; poly(c, 0, 0, hw, hh, CUTS[i % 5]); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5 * u; c.stroke(); c.restore();
          c.restore();
          if (r.outR) words(c, r.out, r.outR.x + r.outR.w, r.outR.y + r.outR.h / 2, 24 * u, YEL, 'right');
        } else {
          // the switch: OFF and ON on two cut-paper tabs, the one that is set in yellow
          const tw = s.w / 2, th = s.h;
          ['OFF', 'ON'].forEach((t, j) => {
            const set = (j === 1) === (r.v > 0.5);
            paper(c, { x: s.x + j * (tw + 6 * u), y: s.y, w: tw, h: th }, t, r.hot && set, j + i, k * 0.5, set ? YEL : '#2b2a25', set ? INK : '#8f8a7c', th * 0.55);
          });
        }
      });
      redQ(c, B.q, B.q.hot, rock(9));
    },
    // the keys of a menu that is up (the pause menu, the settings): true if one was used
    keys(K) {
      if (root.hidden) return false;
      const L = items(), settings = shown($('settingsPanel'));
      if (K.back) { (settings ? $('btnSettingsBack') : $('btnResume')).click(); return true; }
      if (K.dy) { nav.i = nav.i < 0 ? 0 : (nav.i + K.dy + L.length) % L.length; K.sound('hover'); return true; }
      const row = L[nav.i];
      if (!row) { if (K.dx || K.go) { nav.i = 0; return true; } return false; }
      if (settings) {
        const inp = row.querySelector('input');
        if (inp.type === 'range' && K.dx) { const v = Math.min(+inp.max, Math.max(+inp.min, +inp.value + K.dx * +inp.step)); if (v !== +inp.value) { inp.value = v; inp.dispatchEvent(new Event('input')); K.sound('ui'); } else K.sound('deny'); return true; }
        if (inp.type === 'checkbox' && (K.dx || K.go)) { inp.checked = !inp.checked; inp.dispatchEvent(new Event('change')); K.sound('ui'); return true; }
        return false;
      }
      if (K.go) { row.click(); return true; }
      return false;
    },
  };
}

// ---------------------------------------------------------------- THE SAVE SLOTS (src/ui/splash.js: .sp-panel.slotwin)
const images = new Map();
const imageOf = (src) => { if (!src) return null; let im = images.get(src); if (!im) { im = new Image(); im.src = src; images.set(src, im); } return im.complete && im.naturalWidth ? im : null; };
function slotsMenu(splash) {
  const nav = { i: -1 };
  return {
    nav,
    get on() { return splash.what === 'slots' && !splash.root.hidden && !splash.panel.hidden; },
    read() {
      if (!this.on) return null;
      const P = splash.panel, cards = [...P.querySelectorAll('.slot')];
      if (nav.i >= cards.length) nav.i = cards.length - 1;
      const pad = splash.byPad?.();
      return { box: rel(P), title: P.querySelector('h2')?.textContent || '', q: { ...rel(P.querySelector('.slotq')), hot: splash.qHot },
        hint: pad ? 'TRIANGLE: delete a slot' : 'Right click a slot to delete it',
        cards: cards.map((e, i) => ({ r: rel(e), i, full: e.classList.contains('full'), hot: i === nav.i, doom: e.classList.contains('doom'), pad,
          level: e.dataset.level || '', date: e.dataset.date || '', thumb: e.dataset.thumb || '', last: e.classList.contains('last') })) };
    },
    paint(c, B, pose, u) {
      const rock = (k) => 0.35 * Math.sin(pose * 0.9 + k * 1.7);
      const pad = 30 * u, box = { x: B.box.x - pad, y: B.box.y - pad * 0.4, w: B.box.w + pad * 2, h: B.box.h + pad * 1.2 };
      sheet(c, box, rock(0) * 0.4, u);
      tab(c, box.x + 30 * u, box.y - 36 * u, B.title, 44 * u, rock(1));
      redQ(c, B.q, B.q.hot, rock(2));
      const any = B.cards.some((k) => k.hot);
      for (const k of [...B.cards].sort((a, b) => a.hot - b.hot)) slotCard(c, k, any && !k.hot, rock(k.i + 3), u);
      words(c, B.hint, box.x + box.w / 2, box.y + box.h - 24 * u, 17 * u, '#a39e90', 'center');
    },
    keys(K) {
      if (!this.on) return false;
      const cards = [...splash.panel.querySelectorAll('.slot')];
      if (K.back) { splash.panel.querySelector('.slotq').click(); return true; }
      if (K.dx) { const was = nav.i; nav.i = nav.i < 0 ? 0 : Math.min(cards.length - 1, Math.max(0, nav.i + K.dx)); splash.undoom?.(); K.sound(nav.i !== was ? 'hover' : 'deny'); return true; }
      const card = cards[nav.i];
      if (!card) { if (K.go || K.del) { nav.i = 0; return true; } return false; }
      if (K.go) { card.click(); return true; }
      if (K.del) { card.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); return true; }
      return false;
    },
  };
}
// one slot's card: a sheet of cut paper - white with SLOT n, its picture, the level and the date when it holds a save;
// grey and EMPTY when not (START HERE in focus); red, DELETE?, once a delete is asked for
function slotCard(c, k, dim, rock, u) {
  const r = k.r, cut = CUTS[k.i % 5], hot = k.hot;
  c.save(); turned(c, r.x, r.y - (hot ? 12 * u : 0), r.w, r.h, (hot ? -2.5 : [-2, 1.6, -1][k.i % 3]) + rock, hot ? 1.1 : 1);
  if (hot) { c.strokeStyle = '#fff'; c.lineWidth = 7 * u; c.lineJoin = 'miter'; poly(c, 0, 0, r.w, r.h, cut); c.stroke(); }
  c.fillStyle = k.doom ? RED : k.full ? WHITE : hot ? YEL : '#5f5b50'; poly(c, 0, 0, r.w, r.h, cut); c.fill();
  const ink = k.doom ? '#fff' : INK;
  if (k.doom) {
    words(c, 'DELETE?', r.w / 2, r.h * 0.42, r.h * 0.2, '#fff', 'center', r.w * 0.86);
    words(c, k.pad ? 'TRIANGLE again: delete' : 'Right click again: delete', r.w / 2, r.h * 0.64, r.h * 0.075, '#fff', 'center', r.w * 0.88);
    words(c, 'anything else: keep it', r.w / 2, r.h * 0.76, r.h * 0.065, '#ffd9d4', 'center', r.w * 0.88);
  } else if (k.full) {
    words(c, `SLOT ${k.i + 1}`, 18 * u, 30 * u, r.h * 0.12, ink, 'left', r.w * 0.6);
    // its picture: where he stood when it was last saved, in a crooked frame
    const fx = 14 * u, fy = 54 * u, fw = r.w - 28 * u, fh = r.h * 0.46;
    c.save(); poly(c, fx, fy, fw, fh, [[0, 0.03], [1, 0], [0.98, 1], [0.02, 0.96]]); c.clip();
    c.fillStyle = '#2a2822'; c.fillRect(fx, fy, fw, fh);
    const im = imageOf(k.thumb);
    if (im) { const s = Math.max(fw / im.naturalWidth, fh / im.naturalHeight); c.drawImage(im, fx + fw / 2 - (im.naturalWidth * s) / 2, fy + fh / 2 - (im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s); }
    else { c.fillStyle = '#38352c'; for (let s = -fh; s < fw + fh; s += 14 * u) { c.beginPath(); c.moveTo(fx + s, fy); c.lineTo(fx + s + 7 * u, fy); c.lineTo(fx + s + 7 * u + fh, fy + fh); c.lineTo(fx + s + fh, fy + fh); c.closePath(); c.fill(); } }
    c.restore();
    words(c, `LEVEL ${k.level}`, 18 * u, fy + fh + r.h * 0.11, r.h * 0.1, ink, 'left', r.w * 0.9);
    words(c, k.date, 18 * u, fy + fh + r.h * 0.22, r.h * 0.065, '#4a463c', 'left', r.w * 0.9);
    if (k.last) { c.save(); turned(c, r.w - 160 * u, r.h - 22 * u, 150 * u, 30 * u, -4); c.fillStyle = BLK; poly(c, 0, 0, 150 * u, 30 * u, [[0.03, 0], [1, 0.08], [0.96, 1], [0, 0.9]]); c.fill(); words(c, 'LAST PLAYED', 75 * u, 16 * u, 15 * u, YEL, 'center'); c.restore(); }
  } else {
    words(c, `SLOT ${k.i + 1}`, 18 * u, 30 * u, r.h * 0.12, hot ? INK : '#2b2a25', 'left', r.w * 0.6);
    words(c, hot ? 'START HERE' : 'EMPTY', r.w / 2, r.h * 0.56, r.h * 0.15, hot ? INK : '#2b2a25', 'center', r.w * 0.86);
  }
  if (dim) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(0,0,0,0.38)'; c.fillRect(-20, -20, r.w + 40, r.h + 40); }
  c.restore();
}

// ---------------------------------------------------------------- the layer
// L: CONFIG.ui.layer { fps, most (the canvas's pixels a page pixel, at most) }
export function createMenuLayer(L) {
  const cv = document.createElement('canvas'), c = cv.getContext('2d');
  cv.width = cv.height = 2;
  const tex = new THREE.CanvasTexture(cv);
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const pass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, ui: { value: tex } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; uniform sampler2D ui; varying vec2 vUv; void main() { vec4 b = texture2D(tDiffuse, vUv); vec4 u = texture2D(ui, vUv); gl_FragColor = vec4(mix(b.rgb, u.rgb, u.a), b.a); }',
  });
  pass.uniforms.ui.value = tex; // (ShaderPass copies its uniforms - and with them the texture: given it back, the one painted)
  const menus = [];
  let t = 0, poseT = 1, key = '', painted = 0, blank = true;
  // the keys a menu understands this frame, from the input (src/input/input.js); flicks of the left stick once each
  let flick = [0, 0];
  const keysOf = (input, sound) => {
    const p = input.pressed, g = input.pads[0], ax = g ? [g.axes[0] || 0, g.axes[1] || 0] : [0, 0];
    const f = ax.map((a) => (Math.abs(a) > 0.6 ? Math.sign(a) : 0)), sx = f[0] !== flick[0] ? f[0] : 0, sy = f[1] !== flick[1] ? f[1] : 0;
    flick = f;
    const any = (...codes) => codes.some((k) => p.has(k));
    return { sound,
      dy: (any('KeyS', 'ArrowDown', 'Pad13') ? 1 : 0) - (any('KeyW', 'ArrowUp', 'Pad12') ? 1 : 0) || sy,
      dx: (any('KeyD', 'ArrowRight', 'Pad15') ? 1 : 0) - (any('KeyA', 'ArrowLeft', 'Pad14') ? 1 : 0) || sx,
      go: any('KeyE', 'Enter', 'NumpadEnter', 'Pad0', 'Pad2'), back: any('KeyQ', 'Pad1'), del: any('Delete', 'Pad3') };
  };
  const USED = ['KeyS', 'ArrowDown', 'Pad13', 'KeyW', 'ArrowUp', 'Pad12', 'KeyD', 'ArrowRight', 'Pad15', 'KeyA', 'ArrowLeft', 'Pad14', 'KeyE', 'Enter', 'NumpadEnter', 'Pad0', 'Pad2', 'KeyQ', 'Pad1', 'Delete', 'Pad3'];
  return {
    pass, canvas: cv,
    get state() { return { painted, key, up: menus.filter((m) => m.on).length }; }, // (the tests)
    // the menus it paints: the pause menu and the settings (#pause), the save slots (the splash's)
    watch(which, ...args) { const m = which === 'pause' ? pauseMenu(...args) : slotsMenu(...args); menus.push(m); return m; },
    // A menu that is up takes the menu keys: true if one was used (and the keys it used are taken from the input, so
    // nothing behind it sees them). sound(name): a click's sound
    keys(input, sound) {
      const K = keysOf(input, sound);
      if (!(K.dx || K.dy || K.go || K.back || K.del)) return false;
      for (const m of menus) if (m.on && m.keys(K)) { for (const k of USED) input.pressed.delete(k); return true; }
      return false;
    },
    // dt: s; stop: in poses; w, h: the page
    update(dt, stop, w, h) {
      t += dt; poseT += dt;
      const up = menus.filter((m) => m.on);
      if (!up.length) { if (!blank) { c.clearRect(0, 0, cv.width, cv.height); tex.needsUpdate = true; blank = true; key = ''; } return; }
      const S = Math.min(window.devicePixelRatio || 1, L.most), W = Math.round(w * S), H = Math.round(h * S);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; key = ''; tex.dispose(); }
      const pose = stop ? Math.floor(t * L.fps) : t * L.fps;
      if (stop && poseT < 1 / L.fps && key) return;
      poseT = 0;
      const states = up.map((m) => m.read()), k = JSON.stringify(states) + '|' + pose;
      if (k === key) return;
      key = k;
      const u = Math.min(w / 2000, h / 1125);
      c.setTransform(S, 0, 0, S, 0, 0); c.clearRect(0, 0, w, h);
      up.forEach((m, i) => { if (states[i]) { c.save(); m.paint(c, states[i], pose, u, w, h); c.restore(); } });
      tex.needsUpdate = true; painted++; blank = false;
    },
  };
}
