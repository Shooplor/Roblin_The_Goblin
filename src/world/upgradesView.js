// THE UPGRADES' BOX IN THE PICTURE (the designer, 2026-12-03: "This is drawn on top of everything and the stop
// motion and crt and shader effects do not apply on it ... fix it"). The box of src/ui/hub.js - the crooked black
// sheet on a yellow one, UPGRADES on its yellow tab, the red Q, the cards of cut paper with their goblin heads,
// OWNED, the note - and the card's box under it, painted into canvases and hung as two sprites before the room's
// camera where the HTML lies: the look's film, scanlines, colours apart and dark edges lie over them, and they are
// posed 12 times a second like everything else (riding and rocking a hair).
// THE HTML STAYS, UNSEEN (opacity 0): it takes the mouse - the hover, the click, the Q - and lays the box out; this
// reads where each part of it is and what state it is in (under the cursor, owned, to buy, just bought) and paints
// that. Its sizes and colours are src/styles.css's (.hub-sec.ups, .hub-tip): change one, change the other.
// Made at boot, drawn behind the loading cover; painted again only when what it shows has changed.
import * as THREE from 'three';
import { hangOnPage } from './plateView.js';

const NONE = 1e-5, D = Math.PI / 180;
const FONT = '"Goblin One", "Black Ops One", Georgia, serif';
const GOB = new Path2D('M16 2.5C12.5 2.5 9.8 4.6 9 7.8L0.5 3.5L7.4 14C8.4 17.6 11.6 20.6 14.4 23.2L16 25L17.6 23.2C20.4 20.6 23.6 17.6 24.6 14L31.5 3.5L23 7.8C22.2 4.6 19.5 2.5 16 2.5ZM10 11.2L14.8 13L14.2 15.6C12.2 15.6 10.4 14 10 11.2ZM22 11.2L17.2 13L17.8 15.6C19.8 15.6 21.6 14 22 11.2Z');
const YEL = '#f6e52e', INK = '#0b0a08', BLK = '#070707';
// each card's own tilt, drop and cut (.skill:nth-child(5n + k) in src/styles.css)
const CARDS = [
  { r: -2.5, y: 0, cp: [[0.03, 0.02], [0.98, 0], [1, 0.97], [0, 1]] },
  { r: 1.8, y: 4, cp: [[0, 0], [1, 0.03], [0.97, 1], [0.02, 0.96]] },
  { r: -1, y: -2, cp: [[0.02, 0.03], [1, 0], [0.98, 0.98], [0, 0.95]] },
  { r: 2.6, y: 3, cp: [[0, 0.02], [0.96, 0], [1, 1], [0.04, 0.97]] },
  { r: -2, y: -1, cp: [[0.04, 0], [1, 0.04], [0.96, 0.96], [0, 1]] },
];
const BOX = { w: 820, h: 480, pad: 70 };  // the box's canvas, page units (the box itself lies `pad` in from its top left)
const TIP = { w: 400, h: 300, pad: 30 };   // the card's box under it

const poly = (c, x, y, w, h, pts) => { c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(x + a * w, y + b * h) : c.moveTo(x + a * w, y + b * h))); c.closePath(); };
const spaced = (c, s) => { if ('letterSpacing' in c) c.letterSpacing = s; };
// turned by `deg` round the middle of (x, y, w, h), as a CSS transform does
const turned = (c, x, y, w, h, deg, s = 1) => { c.translate(x + w / 2, y + h / 2); c.rotate(deg * D); c.scale(s, s); c.translate(-w / 2, -h / 2); };

function canvasTex(w, h, S) {
  const cv = document.createElement('canvas'); cv.width = Math.round(w * S); cv.height = Math.round(h * S);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4;
  return { cv, c: cv.getContext('2d'), tex };
}

// hub: the Hub (src/ui/hub.js); group, cam: where it hangs and the room's camera; P: CONFIG.hub.upgradesBox
export function buildUpgradesBox(hub, group, cam, P) {
  const S = P.px, box = canvasTex(BOX.w, BOX.h, S), tip = canvasTex(TIP.w, TIP.h, S);
  const sprite = (map, name, order) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, sizeAttenuation: false }));
    sp.name = name; sp.renderOrder = order; sp.frustumCulled = false; sp.scale.setScalar(NONE); group.add(sp); return sp; };
  const boxSp = sprite(box.tex, 'upgrades_box', 32), tipSp = sprite(tip.tex, 'upgrades_tip', 33);
  let key = '', tipKey = '', t = 0, shown = false, painted = 0;
  // what is under the cursor: followed from the pointer's own events (the ones that bring up the card's box) - in the
  // single-file build :hover was seen to stay false over a card whose box was up
  let under = null;
  hub.ups.addEventListener('pointerover', (e) => { under = e.target.closest?.('.skill, .ups-back') || null; });
  hub.ups.addEventListener('pointerleave', () => { under = null; });

  // ---- what the HTML shows now, in page units (u: pixels a unit)
  const read = (u, now) => {
    const U = hub.ups, at = (e) => ({ x: e.offsetLeft / u, y: e.offsetTop / u, w: e.offsetWidth / u, h: e.offsetHeight / u });
    const hot = (e) => e === under || e.matches(':focus-visible');
    const cards = [...U.querySelectorAll('.skill')].map((e, i) => {
      const cost = e.querySelector('.cost'), fl = hub.flashed?.id === e.id ? (now - hub.flashed.at) / 1000 : 9;
      return { ...at(e), i, st: e.classList.contains('owned') ? 'owned' : e.classList.contains('can') ? 'can' : 'off', hot: hot(e),
        tag: e.querySelector('.tag')?.textContent || '', n: cost ? cost.children.length : 0, own: !!e.querySelector('.own'),
        flash: fl < 0.5 ? Math.floor(fl / 0.125) : -1 };
    });
    const h3 = U.querySelector('h3'), note = U.querySelector('.note'), q = U.querySelector('.ups-back');
    return { w: U.offsetWidth / u, h: U.offsetHeight / u, cards, anyHot: cards.some((c) => c.hot),
      h3: h3 && { ...at(h3), text: h3.textContent }, note: note && { ...at(note), text: note.textContent }, q: q && { ...at(q), hot: hot(q) },
      ping: Math.floor((now / 1000 % 0.8) / 0.1) }; // (the goblin heads to buy swell and come back: 8 poses in 0.8 s)
  };

  // ---- the box
  const paintBox = (B) => {
    const { c, cv } = box; c.setTransform(S, 0, 0, S, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    c.translate(BOX.pad, BOX.pad);
    c.save(); turned(c, 0, 0, B.w, B.h, 0.7); // (.hub-sec.ups: rotate(0.7deg))
    // the yellow sheet behind, the black one over it
    c.save(); c.translate(6, 7); turned(c, 0, 0, B.w, B.h, 0.8); c.fillStyle = YEL; poly(c, 0, 0, B.w, B.h, [[0.01, 0.06], [0.4, 0.01], [0.99, 0.03], [1, 0.95], [0.52, 1], [0, 0.95]]); c.fill(); c.restore();
    c.fillStyle = BLK; poly(c, 0, 0, B.w, B.h, [[0, 0.05], [0.38, 0], [1, 0.04], [0.985, 0.95], [0.55, 1], [0.015, 0.93]]); c.fill();
    // the cards: the one under the cursor last (over its neighbours), grown, lifted, edged in white; the others dimmed
    const order = [...B.cards].sort((a, b) => a.hot - b.hot);
    for (const k of order) card(c, k, B.anyHot && !k.hot, B.ping);
    // the note
    if (B.note) { c.font = '400 11px ' + FONT; spaced(c, '0.33px'); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(B.note.text, B.note.x, B.note.y + B.note.h / 2); }
    // UPGRADES on its yellow tab
    if (B.h3) { const H = B.h3; c.save(); turned(c, H.x, H.y, H.w, H.h, -3); c.fillStyle = YEL; poly(c, 0, 0, H.w, H.h, [[0, 0.04], [1, 0], [0.98, 0.94], [0.02, 1]]); c.fill();
      c.fillStyle = INK; c.font = '400 28px ' + FONT; spaced(c, '1.1px'); c.textBaseline = 'middle'; c.fillText(H.text, 18, H.h / 2 + 1); c.restore(); }
    // the red Q (it turns the other way and grows under the cursor)
    if (B.q) { const Q = B.q; c.save(); turned(c, Q.x, Q.y, Q.w, Q.h, Q.hot ? -4 : 6, Q.hot ? 1.15 : 1);
      c.fillStyle = Q.hot ? '#ff4033' : '#e0352b'; poly(c, 0, 0, Q.w, Q.h, [[0.04, 0], [1, 0.05], [0.95, 1], [0, 0.94]]); c.fill();
      c.fillStyle = '#fff'; c.font = '400 26px ' + FONT; spaced(c, '0px'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Q', Q.w / 2, Q.h / 2 + 1); c.restore(); }
    c.restore();
    box.tex.needsUpdate = true; painted++;
  };
  // one card (.hub-sec.ups .skill): a sheet of cut paper, a striped empty picture, what it gives; its price on a black
  // tab at its corner, or OWNED slapped across it
  const card = (c, k, dim, ping) => {
    const K = CARDS[k.i % 5], w = k.w, h = k.h;
    c.save();
    if (k.hot) turned(c, k.x, k.y - 13, w, h, K.r - 5, 1.24); else turned(c, k.x, k.y + K.y, w, h, K.r);
    const sheet = () => poly(c, 0, 0, w, h, K.cp);
    if (k.hot) { c.strokeStyle = '#fff'; c.lineWidth = 6 / 1.24; c.lineJoin = 'miter'; sheet(); c.stroke(); }
    const flash = k.flash >= 0 && k.flash < 2; // (just bought: it flashes amber - .skill.flash)
    c.fillStyle = flash ? '#f0a832' : k.st === 'owned' ? YEL : k.st === 'can' ? '#f7f3e8' : '#6d685b'; sheet(); c.fill();
    // the picture: an empty striped frame until the designer paints the upgrades' pictures
    c.save(); poly(c, 6, 6, w - 12, 58, [[0, 0.03], [1, 0], [0.98, 1], [0.02, 0.96]]); c.clip();
    c.fillStyle = '#2a2822'; c.fillRect(6, 6, w - 12, 58); c.fillStyle = '#38352c';
    for (let s = -70; s < w + 70; s += 14) { c.beginPath(); c.moveTo(s, 6); c.lineTo(s + 7, 6); c.lineTo(s + 7 + 58, 64); c.lineTo(s + 58, 64); c.closePath(); c.fill(); }
    c.restore();
    c.fillStyle = k.st === 'off' ? '#1d1b15' : INK; c.font = '400 11px ' + FONT; spaced(c, '0.11px'); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(k.tag, w / 2, 6 + 58 + 7 + 6);
    // the price: goblin heads on a black tab over the top right corner
    if (k.n) { const bw = 10 + k.n * 18 + (k.n - 1) * 3, bh = 22;
      c.save(); turned(c, w + 7 - bw, -8, bw, bh, 6); c.fillStyle = BLK; poly(c, 0, 0, bw, bh, [[0.03, 0], [1, 0.08], [0.96, 1], [0, 0.9]]); c.fill();
      const swell = k.st === 'can' ? 1 + 0.3 * (1 - Math.abs(ping - 4) / 4) : 1;
      for (let g = 0; g < k.n; g++) { c.save(); c.globalAlpha = k.st === 'off' ? 0.45 : 1; c.translate(5 + g * 21 + 9, 4 + 7); c.scale(swell * 18 / 32, swell * 14 / 26); c.translate(-16, -13); c.fillStyle = YEL; c.fill(GOB, 'evenodd'); c.restore(); }
      c.restore(); }
    if (k.own) { c.save(); turned(c, -4, 24, w + 8, 22, -9); c.fillStyle = BLK; poly(c, 0, 0, w + 8, 22, [[0, 0.08], [1, 0], [0.99, 0.92], [0.01, 1]]); c.fill();
      c.fillStyle = YEL; c.font = '400 11px ' + FONT; spaced(c, '0.55px'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('OWNED', (w + 8) / 2, 12); c.restore(); }
    if (dim) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(0,0,0,0.38)'; c.fillRect(-20, -20, w + 40, h + 40); } // (the others dim: brightness 0.62)
    c.restore();
  };

  // ---- the card's box under the box (.hub-tip): its name in yellow, its words in white (what it needs in grey), its price
  const wrap = (c, parts, maxW) => { // parts: [[text, colour]] -> lines of [[text, colour, x]]
    const lines = [[]]; let x = 0;
    for (const [text, col] of parts) for (const word of text.split(/(\s+)/)) {
      if (!word) continue;
      const ww = c.measureText(word).width;
      if (/^\s+$/.test(word)) { if (x) x += ww; continue; }
      if (x && x + ww > maxW) { lines.push([]); x = 0; }
      lines[lines.length - 1].push([word, col, x]); x += ww;
    }
    return lines;
  };
  const paintTip = (T) => {
    const { c, cv } = tip; c.setTransform(S, 0, 0, S, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    if (!T) { tip.tex.needsUpdate = true; return 0; }
    c.translate(TIP.pad, TIP.pad);
    c.font = '400 13px ' + FONT; spaced(c, '0.26px');
    const lines = wrap(c, T.tx, 330 - 40), h = 13 + 21 * 1.2 + 8 + lines.length * 13 * 1.3 + 9 + 13 * 1.2 + 16;
    c.save(); turned(c, 0, 0, 330, h, -1.4); c.fillStyle = BLK; poly(c, 0, 0, 330, h, [[0, 0.05], [1, 0], [0.985, 1], [0.015, 0.93]]); c.fill();
    c.textBaseline = 'middle'; c.textAlign = 'left';
    c.fillStyle = YEL; c.font = '400 21px ' + FONT; spaced(c, '0.84px'); c.fillText(T.nm, 20, 13 + 21 * 0.6);
    c.font = '400 13px ' + FONT; spaced(c, '0.26px');
    let y = 13 + 21 * 1.2 + 8 + 13 * 0.65;
    for (const line of lines) { for (const [word, col, x] of line) { c.fillStyle = col; c.fillText(word, 20 + x, y); } y += 13 * 1.3; }
    y += 9 - 13 * 0.65 + 13 * 0.6; c.font = '400 13px ' + FONT; spaced(c, '0.52px'); c.fillStyle = T.ftCol; c.fillText(T.ft, 20, y);
    c.restore();
    tip.tex.needsUpdate = true; painted++;
    return h;
  };
  const readTip = () => {
    const E = hub.tip; if (E.hidden || !hub.upgradesOn) return null;
    const tx = [...(E.querySelector('.tx')?.childNodes || [])].map((n) => [n.textContent, n.nodeName === 'I' ? '#b9b4a4' : '#fff']);
    const b = E.querySelector('.ft b');
    return { nm: E.querySelector('.nm')?.textContent || '', tx, ft: E.querySelector('.ft')?.textContent || '', ftCol: b?.classList.contains('ok') ? '#a6e070' : b?.classList.contains('no') ? '#e0603c' : YEL,
      x: parseFloat(E.style.left) || 0, y: parseFloat(E.style.top) || 0 };
  };

  let tipH = 0, poseT = 1, tipAt = null;
  // (the font comes from the net: painted again once it is here)
  document.fonts?.load?.('400 28px "Goblin One"').then(() => { key = tipKey = ''; }).catch(() => {});
  return {
    sprites: [boxSp, tipSp],
    get state() { return { shown, painted, key }; },
    // on: the box is up; w, h: the page; stop: in poses
    update(on, dt, w, h, stop) {
      shown = on;
      // (the HTML is there to be worked, not seen: it stays unseen while this is drawn)
      hub.ups.style.opacity = '0'; hub.tip.style.opacity = '0';
      if (!on) { boxSp.scale.setScalar(NONE); tipSp.scale.setScalar(NONE); key = ''; tipKey = ''; return; }
      t += dt;
      const u = Math.min(w / 2000, h / 1125), now = performance.now();
      // the poses: what it shows is read and painted P.fps times a second at most, and only when it changed
      const th = stop ? Math.floor(t * P.fps) / P.fps : t;
      poseT += dt;
      if (!stop || poseT >= 1 / P.fps || !key) {
        poseT = 0;
        const B = read(u, now), k = JSON.stringify(B);
        if (k !== key) { key = k; paintBox(B); }
        const T = readTip(), tk = JSON.stringify(T);
        if (tk !== tipKey) { tipKey = tk; tipH = paintTip(T); tipAt = T; }
      }
      const T = tipAt;
      // where: the HTML box's own place on the page (before its tilt, which is painted), riding a hair
      const side = hub.side.getBoundingClientRect(), root = hub.root.getBoundingClientRect(), TAU = Math.PI * 2;
      const bob = P.bob * Math.sin(th * TAU * P.speed), rock = P.tilt * Math.sin(th * TAU * P.speed * 1.37 + 1.3);
      const bx = side.left + hub.ups.offsetLeft - BOX.pad * u + (BOX.w * u) / 2, by = side.top + hub.ups.offsetTop - BOX.pad * u + (BOX.h * u) / 2 + bob * u;
      hangOnPage(boxSp, cam, bx, by, BOX.w * u, BOX.h * u, w, h); boxSp.material.rotation = rock;
      if (T && tipH) {
        const tb = Math.sin(th * TAU * P.speed + 2.1) * P.bob;
        hangOnPage(tipSp, cam, root.left + T.x - TIP.pad * u + (TIP.w * u) / 2, root.top + T.y - TIP.pad * u + (TIP.h * u) / 2 + tb * u, TIP.w * u, TIP.h * u, w, h);
        tipSp.material.rotation = P.tilt * Math.sin(th * TAU * P.speed * 1.37 + 3.4);
      } else tipSp.scale.setScalar(NONE);
    },
  };
}
