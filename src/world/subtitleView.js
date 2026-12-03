// WHAT ROBLIN SAYS, IN THE PICTURE (the designer, 2026-12-03: "This subtitle text ... is drawn on top of everything
// so the shader effects and the stop motion stuff does not affect it. Please fix it"). The subtitle of
// src/ui/subtitle.js - white Goblin One on the prompts' black strip - painted into one canvas and hung as a sprite
// just before the room's camera, at the subtitle's place on the page: drawn in the room's scene, so the look's film,
// scanlines, colours apart and dark edges lie over it as over the prompts and the plate. It comes in with a pop and
// rocks and rides as the HTML one did, posed on the held clock (12 a second, the T switch with everything else).
// Made at boot (drawn behind the loading cover); a new line paints the same canvas again (no new texture, no shader).
// The HTML subtitle stays the truth (its words, its clock, where it hangs): this draws what it says.
import * as THREE from 'three';

const NONE = 1e-5;
const FONT = '"Goblin One", "Black Ops One", Georgia, serif';

// V: CONFIG.hub.lines.view; cam: the room's camera; group: where it hangs (the ship's added parts)
export function buildSubtitle(group, cam, V) {
  const S = V.px, W = V.room[0], H = V.room[1]; // (canvas pixels a page unit; the canvas in page units)
  const cv = document.createElement('canvas'); cv.width = Math.round(W * S); cv.height = Math.round(H * S);
  const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, sizeAttenuation: false }));
  sp.name = 'subtitle'; sp.renderOrder = 31; sp.frustumCulled = false; sp.scale.setScalar(NONE);
  group.add(sp);

  // ---- painting: the strip's lower middle sits on the canvas's middle, `box` units under its top
  const [padT, padX, padB] = V.pad, box = padT + V.size + padB;
  let said = null;
  const paint = (text) => {
    c.setTransform(S, 0, 0, S, 0, 0); c.clearRect(0, 0, W, H);
    c.font = `400 ${V.size}px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left';
    if ('letterSpacing' in c) c.letterSpacing = (V.size * 0.05).toFixed(2) + 'px';
    const w = Math.min(W, c.measureText(text).width + padX * 2), x = (W - w) / 2, y = H / 2 - box / 2;
    // (cut by hand as .subt b's clip-path: 0 4%, 100% 10%, 99% 88%, 1% 100%)
    c.fillStyle = '#070707'; c.beginPath();
    c.moveTo(x, y + 0.04 * box); c.lineTo(x + w, y + 0.1 * box); c.lineTo(x + 0.99 * w, y + 0.88 * box); c.lineTo(x + 0.01 * w, y + box);
    c.closePath(); c.fill();
    c.fillStyle = '#fff'; c.fillText(text, x + padX, y + padT + V.size / 2 + 1);
    tex.needsUpdate = true;
  };
  paint('');
  document.fonts?.load?.(`400 ${V.size}px "Goblin One"`).then(() => { if (said != null) paint(said); }).catch(() => {});
  sp.center.set(0.5, 0.5 - box / 2 / H); // (it hangs, and turns, from the strip's lower middle)

  // a pose of the pop-in at age a: its keyframes [s, scale, deg] taken in poses
  const popAt = (a) => {
    const K = V.pop;
    if (a >= K[K.length - 1][0]) return [1, 0];
    let i = 0; while (a >= K[i + 1][0]) i++;
    const f = (a - K[i][0]) / (K[i + 1][0] - K[i][0]);
    return [K[i][1] + (K[i + 1][1] - K[i][1]) * f, K[i][2] + (K[i + 1][2] - K[i][2]) * f];
  };
  const a = new THREE.Vector3(), fwd = new THREE.Vector3();
  let t = 0, shown = false;
  return {
    sprite: sp,
    get state() { return { shown, text: said }; },
    // on: shown; text: its words; x, y: the page's pixel its lower middle sits on; age: s since it was said;
    // w, h: the page; fps: its poses a second (0: smooth - stop-motion off)
    update(on, text, x, y, age, dt, w, h, fps) {
      shown = !!(on && text);
      if (!shown) { sp.scale.setScalar(NONE); return; }
      if (text !== said) { said = text; paint(text); }
      t += dt;
      const step = (s) => (fps ? Math.floor(s * fps + 1e-4) / fps : s), th = step(t), TAU = Math.PI * 2;
      const u = Math.min(w / 2000, h / 1125); // (the page's unit, as --u)
      // it rocks and rides (as wbRock: -2.5..-0.5 deg, 3..-4 units), and pops in as it is said
      const ph = Math.cos(th * TAU / V.rock.time);
      const [k, popDeg] = popAt(step(age));
      const deg = V.rock.deg[0] + (V.rock.deg[1] - V.rock.deg[0]) * (0.5 - 0.5 * ph) + popDeg;
      const ride = V.rock.ride[0] + (V.rock.ride[1] - V.rock.ride[0]) * (0.5 - 0.5 * ph);
      cam.updateMatrixWorld();
      fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
      a.set((x / w) * 2 - 1, 1 - ((y + ride * u) / h) * 2, 0.5).unproject(cam).sub(cam.position).normalize();
      sp.position.copy(cam.position).addScaledVector(a, (cam.near * 2) / a.dot(fwd)); // (just past the near plane: before everything)
      const sy = ((H * u / h) * 2) / cam.projectionMatrix.elements[5]; // (H page units of the picture's height)
      sp.scale.set(sy * (W / H) * k, sy * k, 1);
      sp.material.rotation = -deg * Math.PI / 180; // (CSS turns clockwise, a sprite anticlockwise)
    },
  };
}
