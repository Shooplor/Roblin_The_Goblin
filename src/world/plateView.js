// THE HUB'S PLATE IN THE PICTURE (the designer, 2026-12-03: "the other things ... like to interact with settings or
// with upgrades, they are below the shaders ... do the same for this one. But the wacky animation part should be
// very, very subtle"). The plate of src/ui/hub.js - the level on a yellow square over the name's black strip, the
// XP strip, the skill points - painted into three canvases (one a row) and hung as three sprites before the room's
// camera, at the plate's place on the page: drawn in the room's scene, so the look's film, scanlines, colours apart
// and dark edges lie over it like over the prompts. Each row rocks and rides a hair by itself, posed `fps` times a
// second (the held clock: in stop-motion with everything else). Made at boot, drawn behind the loading cover;
// a change of the numbers paints its canvas again (no new texture, no shader).
// The HTML plate stays the truth (its numbers, the XP show's steps): this draws what it shows.
import * as THREE from 'three';

const NONE = 1e-5;
const FONT = '"Goblin One", "Black Ops One", Georgia, serif';
// the goblin's head (--gob in src/styles.css), in a 32 x 26 box
const GOB = new Path2D('M16 2.5C12.5 2.5 9.8 4.6 9 7.8L0.5 3.5L7.4 14C8.4 17.6 11.6 20.6 14.4 23.2L16 25L17.6 23.2C20.4 20.6 23.6 17.6 24.6 14L31.5 3.5L23 7.8C22.2 4.6 19.5 2.5 16 2.5ZM10 11.2L14.8 13L14.2 15.6C12.2 15.6 10.4 14 10 11.2ZM22 11.2L17.2 13L17.8 15.6C19.8 15.6 21.6 14 22 11.2Z');
const YEL = '#f6e52e', INK = '#0b0a08', BLK = '#070707', XPBG = '#2b2922';

// The three rows, in the page's units (--u: 2000 x 1125), first as src/styles.css lays them out, then (the designer,
// 2026-12-03: 'make the xp bar in the drawn area so that it does not overlap with the level 1 rectangle') the XP strip
// beside the level's square, under the name, and the points under them: x, y - the row's
// middle from the hub's column's top left; w, h - its canvas (with room round it for the turn: what is drawn begins
// M units in from its left edge, and must end M short of its right one - the points' square was cut in half at 420).
const M = 20, XW = 440, XH = 46, XB = 6; // (the XP strip: long, tall, its black edge)
const ROWS = {
  who: { x: 12 - M + 400, y: 16 + 62, w: 800, h: 170 },
  xp: { x: 12 + 134 + XW / 2, y: 16 + 112, w: XW + 2 * M, h: 90 },
  pts: { x: 12 + 8 - M + 300, y: 16 + 124 + 26 + 32, w: 600, h: 100 },
};

// a quad cut by hand: pts as shares of (w, h) round (x, y)
function cut(c, x, y, w, h, pts, fill) {
  c.fillStyle = fill; c.beginPath();
  pts.forEach(([a, b], i) => (i ? c.lineTo(x + a * w, y + b * h) : c.moveTo(x + a * w, y + b * h)));
  c.closePath(); c.fill();
}
const spaced = (c, s) => { if ('letterSpacing' in c) c.letterSpacing = s; };

// A sprite hung before the camera so that it lies on the page with its middle at (px, py) and is wPx x hPx big
// (pixels of a page pageW x pageH): put on the ray through that point just past the near plane - a sprite of a fixed
// size on the page is as big at any depth - its size measured on the camera's own projection. (Also the upgrades'
// box: src/world/upgradesView.js.)
const ray = new THREE.Vector3(), fwd = new THREE.Vector3();
export function hangOnPage(sp, cam, px, py, wPx, hPx, pageW, pageH) {
  cam.updateMatrixWorld();
  fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
  ray.set((px / pageW) * 2 - 1, 1 - (py / pageH) * 2, 0.5).unproject(cam).sub(cam.position).normalize();
  sp.position.copy(cam.position).addScaledVector(ray, (cam.near * 2) / ray.dot(fwd));
  const sy = ((hPx / pageH) * 2) / cam.projectionMatrix.elements[5];
  sp.scale.set(sy * (wPx / hPx), sy, 1);
}

// P: CONFIG.hub.plate; cam: the room's camera; group: where it hangs (the ship's added parts)
export function buildPlate(group, cam, P) {
  const S = P.px; // canvas pixels a page unit
  const rows = {};
  for (const [id, R] of Object.entries(ROWS)) {
    const cv = document.createElement('canvas'); cv.width = Math.round(R.w * S); cv.height = Math.round(R.h * S);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, sizeAttenuation: false }));
    sp.name = 'plate_' + id; sp.renderOrder = id === 'xp' ? 31 : 30; // (the XP strip over the name's strip's lower edge) sp.frustumCulled = false; sp.scale.setScalar(NONE);
    group.add(sp);
    rows[id] = { R, cv, c: cv.getContext('2d'), tex, sp };
  }

  // ---- painting (in page units: the canvas is scaled by S)
  let v = { level: 1, xp: 0, need: 100, points: 0 }, key = '';
  const paint = () => {
    // the first row: the name's black strip, the level's yellow square over its start; the whole row turned -2deg
    { const { c, cv, R } = rows.who; c.setTransform(S, 0, 0, S, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
      c.translate(R.w / 2, R.h / 2); c.rotate(-2 * Math.PI / 180); c.translate(M - R.w / 2, -62);
      c.font = '400 60px ' + FONT; spaced(c, '3px'); c.textBaseline = 'middle';
      const nw = 46 + c.measureText('ROBLIN').width + 44, nx = 124 - 18, nh = 104;
      cut(c, nx, 62 - nh / 2, nw, nh, [[0, 0.03], [1, 0.09], [0.99, 0.9], [0.01, 1]], BLK);
      c.fillStyle = '#fff'; c.fillText('ROBLIN', nx + 46, 62 + 2);
      c.save(); c.translate(62, 62); c.rotate(-6 * Math.PI / 180);
      cut(c, -62, -62, 124, 124, [[0.03, 0.06], [0.97, 0.01], [1, 0.95], [0.05, 0.99]], YEL);
      c.fillStyle = INK; c.textAlign = 'center';
      c.font = '400 19px ' + FONT; spaced(c, '1px'); c.fillText('LEVEL', 0, -36);
      c.font = '400 70px ' + FONT; spaced(c, '0px'); c.fillText(String(v.level), 0, 14);
      c.restore(); }
    // the XP: a black-edged strip filling with yellow, its words white on the black, black on the yellow; +1.2deg
    { const { c, cv, R } = rows.xp; c.setTransform(S, 0, 0, S, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
      c.translate(R.w / 2, R.h / 2); c.rotate(1.2 * Math.PI / 180); c.translate(-XW / 2, -XH / 2);
      const shape = [[0, 0.07], [1, 0], [0.99, 1], [0.01, 0.91]];
      cut(c, 0, 0, XW, XH, shape, BLK);
      cut(c, XB, XB, XW - 2 * XB, XH - 2 * XB, shape, XPBG);
      const words = `${Math.floor(v.xp)} / ${v.need} XP`, k = Math.min(1, Math.max(0, v.xp / v.need));
      c.font = '400 21px ' + FONT; spaced(c, '1.3px'); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#fff'; c.fillText(words, XW / 2, XH / 2 + 1);
      if (k > 0) {
        const L = XW - 2 * XB; c.save(); c.beginPath(); c.moveTo(XB, XB); c.lineTo(XB + L * k, XB); c.lineTo(XB + L * k - 7, XH - XB); c.lineTo(XB, XH - XB); c.closePath(); c.clip();
        c.fillStyle = YEL; c.fillRect(XB, XB, L, XH - 2 * XB); c.fillStyle = INK; c.fillText(words, XW / 2, XH / 2 + 1); c.restore();
      } }
    // the skill points: the goblin's head and the words on a black strip, the number on a yellow square; -1.5deg
    { const { c, cv, R } = rows.pts; c.setTransform(S, 0, 0, S, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
      c.translate(R.w / 2, R.h / 2); c.rotate(-1.5 * Math.PI / 180); c.translate(M - R.w / 2, -32);
      c.font = '400 25px ' + FONT; spaced(c, '1.25px'); c.textBaseline = 'middle';
      const sw = 18 + 46 + 14 + c.measureText('SKILL POINTS').width + 40, sh = 57;
      cut(c, 0, 32 - sh / 2, sw, sh, [[0, 0.04], [1, 0.1], [0.99, 0.88], [0.01, 1]], BLK);
      c.save(); c.translate(18, 32 - 18.5); c.scale(46 / 32, 37 / 26); c.fillStyle = YEL;
      if (v.points) { c.shadowColor = 'rgba(246,229,46,0.7)'; c.shadowBlur = 6 * S; }
      c.fill(GOB, 'evenodd'); c.restore();
      c.fillStyle = '#fff'; c.fillText('SKILL POINTS', 18 + 46 + 14, 33);
      c.save(); c.translate(sw - 20 + 32, 32); c.rotate(5 * Math.PI / 180);
      cut(c, -32, -32, 64, 64, [[0.04, 0], [1, 0.04], [0.95, 0.97], [0, 1]], YEL);
      c.font = '400 38px ' + FONT; spaced(c, '0px'); c.textAlign = 'center'; c.fillStyle = INK; c.fillText(String(v.points), 0, 3);
      c.restore(); }
    for (const r of Object.values(rows)) r.tex.needsUpdate = true;
  };
  paint();
  document.fonts?.load?.('400 60px "Goblin One"').then(paint).catch(() => {});

  let t = 0, pop = 0;
  return {
    sprites: Object.values(rows).map((r) => r.sp),
    get state() { return { key, shown: rows.who.sp.scale.y > 0.001 }; },
    // a level gained: its square hops (the HTML plate's pop)
    pop() { pop = P.pop.time; },
    // on: shown; nums: { level, xp, need, points } as the HTML plate shows them; w, h: the page; stop: in poses
    // sx, sy: px the whole picture is shifted by (the light-travel's shake): it goes with it
    update(on, nums, dt, w, h, stop, sx = 0, sy = 0) {
      // (painted even while it is away: it comes back already right)
      const k = `${nums.level}|${Math.floor(nums.xp)}|${nums.need}|${nums.points}`;
      if (k !== key) { key = k; v = nums; paint(); }
      if (!on) { for (const r of Object.values(rows)) r.sp.scale.setScalar(NONE); return; }
      t += dt; pop = Math.max(0, pop - dt);
      const th = stop ? Math.floor(t * P.fps) / P.fps : t, TAU = Math.PI * 2;
      const u = Math.min(w / 2000, h / 1125); // (the page's unit, as --u)
      let i = 0;
      for (const [id, r] of Object.entries(rows)) {
        const R = r.R, ph = i++ * 2.1;
        // WACKY, a hair: each row rides and rocks by itself (the points' square more while there is one to spend)
        const bob = P.bob * Math.sin(th * TAU * P.speed + ph), rock = P.tilt * Math.sin(th * TAU * P.speed * 1.37 + ph + 1.3)
          + (id === 'pts' && nums.points ? P.rockPts * Math.sin(th * TAU * 0.6) : 0);
        const popK = id === 'who' && pop > 0 ? 1 + P.pop.size * Math.sin((1 - pop / P.pop.time) * Math.PI) : 1;
        const px = P.at[0] * u + R.x * u + sx, py = P.at[1] * u + (R.y + bob) * u + sy;
        hangOnPage(r.sp, cam, px, py, R.w * u * popK, R.h * u * popK, w, h);
        r.sp.material.rotation = rock;
      }
    },
  };
}
