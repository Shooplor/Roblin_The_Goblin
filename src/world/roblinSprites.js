// A TRYOUT (the designer, 2026-12-02): Roblin drawn as 2D pictures rendered from his 3D model, the way
// the first Diablo drew its figures - a fixed number of facings (CONFIG.player.sprites.dirs: 12), a few
// pictures per move (stop-motion), nothing in between. The pictures are made by tools/bake-sprites.mjs
// (assets/sprites/*.png; where each lies: roblinSprites.data.js, written by the same tool).
//
// He still aims one way and walks another, so he is TWO pictures, as assets/models/README.md foresaw:
//   - the LEGS (pelvis down), facing where the legs face, showing the gait's picture for his step;
//   - the UPPER BODY over them, facing where he aims: the same gait's upper part, or a shot's kick, or
//     the machete's cut (its own, bigger pictures).
// The machete is in the legs' pictures while it is in its sheath (the sheath is on the hip) and in the
// upper body's while it is in his hand: so the legs come with it and without it.
//
// Each picture stands on a card that is upright where he stands (so rocks and enemies cover him, and he
// them, as a standing thing) and, below his feet, runs out along the ground towards the camera (so a foot
// or a hand nearer the camera is not cut off by the ground). Seen by the game's camera the card shows the
// picture as it was rendered. Reads the player's and his attacks' state; owns none.
import * as THREE from 'three';
import { gaitWeights } from '../game/gait.js';
import { angleDelta, DEG } from '../core/math.js';

export const GAITS = ['idle', 'walk', 'run', 'walk_back', 'run_back'];

// Where each picture is on its sheet (the baker and the game must agree: both ask here). S: CONFIG.player.sprites
export function layout(S) {
  const F = S.frames, gaits = F.idle + 4 * F.gait, body = gaits + F.shoot;
  const gaitAt = (gi, f) => (gi ? F.idle + (gi - 1) * F.gait : 0) + f; // (gi: its place in GAITS)
  return {
    gaits, gaitAt,
    count: { legs: 2 * S.dirs * gaits, body: S.dirs * body, cut: S.dirs * F.melee },
    legs: (knife, dir, gi, f) => ((knife ? 0 : 1) * S.dirs + dir) * gaits + gaitAt(gi, f),
    body: (dir, gi, f) => dir * body + gaitAt(gi, f),
    shot: (dir, k) => dir * body + gaits + k,
    cut: (dir, k) => dir * F.melee + k,
    // the moments the kick's and the cut's pictures are taken at (0..1 through the clip)
    shotAt: (k) => (k + 0.35) / F.shoot,
    cutAt: (k) => (k + 0.5) / F.melee,
  };
}

const artUrl = (p) => (typeof window !== 'undefined' && window.__ART__?.[p]) || p;

// The sheets as textures: { legs, body, cut }, or null (a sheet missing: the model is drawn instead)
export async function loadRoblinSprites(D, S) {
  try {
    const out = {};
    for (const [k, sh] of Object.entries(D.sheets)) {
      const t = await new THREE.TextureLoader().loadAsync(artUrl(sh.file));
      // (its colours are stored times how solid each dot is and read back in the card's shader - softEdges:
      // smoothing between a dot of him and an empty one must not darken his edge)
      t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true;
      t.generateMipmaps = false;
      // (smaller than rendered - a small window - always smoothed: dropped dots crawl. Bigger: hard dots, or smoothed)
      t.minFilter = THREE.LinearFilter; t.magFilter = S.smooth ? THREE.LinearFilter : THREE.NearestFilter;
      out[k] = t;
    }
    return out;
  } catch (err) { console.warn('Roblin\'s pictures not loaded (the model is drawn):', err?.message || err); return null; }
}

// The card's material reads the picture itself: colour divided by solidness, then from the screen's colours to light
function softEdges(mat) {
  const engine = mat.onBeforeCompile; // (the engine's own patch, src/render/ps1.js: kept)
  mat.onBeforeCompile = function (sh, r) {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      vec4 pic = texture2D( map, vMapUv );
      pic.rgb /= max( pic.a, 0.001 );
      pic.rgb = mix( pic.rgb / 12.92, pow( ( pic.rgb + 0.055 ) / 1.055, vec3( 2.4 ) ), step( 0.04045, pic.rgb ) );
      diffuseColor *= pic;`);
    engine.call(this, sh, r);
  };
  mat.customProgramCacheKey = () => 'roblinSprite';
  return mat;
}

// D: the baked data (roblinSprites.data.js); tex: loadRoblinSprites(); P: CONFIG.player, W: CONFIG.weapon,
// M: CONFIG.melee, CAM: CONFIG.camera
export function buildRoblinSprites(D, tex, P, W, M, CAM) {
  const S = P.sprites, L = layout(S), F = S.frames, V = P.view;
  const group = new THREE.Group();
  group.name = 'playerSprites';
  group.rotation.y = CAM.yaw * DEG; // (the card's own x: right on the picture; its z: along the ground towards the camera)
  const pitch = CAM.pitch * DEG, cosP = Math.cos(pitch), sinP = Math.sin(pitch);
  const card = (key) => {
    const sh = D.sheets[key], uR = sh.cw / D.px - sh.uL, vB = sh.ch / D.px - sh.vT;
    const len = vB / (sinP - S.slope * cosP); // (how far the lower part runs out, to show vB of the picture)
    const pos = [], uv = new Float32Array(12);
    for (const [y, z] of [[sh.vT / cosP, 0], [0, 0], [len * S.slope, len]]) pos.push(-sh.uL, y, z, uR, y, z);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]);
    const mat = softEdges(new THREE.MeshBasicMaterial({ map: tex[key], alphaTest: S.cut }));
    mat.color.setScalar(1 / S.light); // (rendered darker, so its bright spots kept their shape: bake-sprites)
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'roblin_sprite_' + key;
    mesh.frustumCulled = false;
    group.add(mesh);
    let shown = -1;
    // the picture number i of the sheet
    const show = (i) => {
      if (i === shown) return; shown = i;
      const x0 = (i % sh.cols) * sh.cw, y0 = Math.floor(i / sh.cols) * sh.ch;
      const u0 = x0 / sh.w, u1 = (x0 + sh.cw) / sh.w, rows = [y0, y0 + sh.vT * D.px, y0 + sh.ch];
      rows.forEach((y, r) => { const v = 1 - y / sh.h; uv.set([u0, v, u1, v], r * 4); });
      g.attributes.uv.needsUpdate = true;
    };
    show(0);
    return { mesh, show, get shown() { return shown; } };
  };
  const legs = card('legs'), body = card('body'), cut = card('cut');

  // the facing a yaw falls on (0..dirs-1; 0 = facing +z), not leaving the one it had until well past the line between two
  const step = (Math.PI * 2) / S.dirs;
  const facing = (yaw, had) => {
    if (had >= 0 && Math.abs(angleDelta(had * step, yaw)) < step / 2 + S.stick * DEG) return had;
    return ((Math.round(yaw / step) % S.dirs) + S.dirs) % S.dirs;
  };
  let dirL = -1, dirU = -1, idleT = 0, on = true;
  const state = { on: true, dirL: 0, dirU: 0, gait: 'idle', frame: 0, upper: 'gait', k: 0 };

  return {
    group, state,
    show(yes) { on = yes; state.on = yes; group.scale.setScalar(yes ? 1 : 0); }, // (shrunk to nothing, never hidden: no shader made in play)
    // p: the player's state; c: his attacks' (or null); dt: seconds; y: how high the ground is under him
    update(p, c, dt, y = 0) {
      group.position.set(p.x, y, p.z);
      // the legs' picture: which gait (the one he shows most of), which step of it
      const w = gaitWeights(p.speed, P);
      const gi = w.idle >= w.walk && w.idle >= w.run ? 0 : (w.walk >= w.run ? 1 : 2) + (p.back ? 2 : 0);
      idleT = (idleT + dt) % D.idle;
      const f = gi === 0 ? Math.floor((idleT / D.idle) * F.idle) % F.idle : Math.floor(p.phase * F.gait) % F.gait;
      // where each half faces: the upper body never more than two facings off the legs
      dirL = facing(p.legYaw, dirL); dirU = facing(p.yaw, dirU);
      let off = ((dirU - dirL + S.dirs + S.dirs / 2) % S.dirs) - S.dirs / 2;
      off = Math.max(-2, Math.min(2, off));
      const dU = (dirL + off + S.dirs) % S.dirs;
      // the upper body: the cut while a swing is on, a shot's kick while the gun fires, else the gait's
      const swinging = !!c && c.swing >= 0, shot = !!c && c.wait > 0 && !swinging;
      let held = false, from; // (from: where the pelvis was in the picture the upper body was rendered over)
      if (swinging) {
        const k = Math.min(F.melee - 1, Math.floor((c.swing / M.time) * F.melee)), t = L.cutAt(k);
        held = t >= V.grab && t <= V.put;
        cut.show(L.cut(dU, k)); from = D.pelvis[dU][0];
        state.upper = 'cut'; state.k = k;
      } else if (shot) {
        const k = Math.min(F.shoot - 1, Math.max(0, Math.floor((1 - c.wait * W.rate) * F.shoot)));
        body.show(L.shot(dU, k)); from = D.pelvis[dU][0];
        state.upper = 'shot'; state.k = k;
      } else {
        body.show(L.body(dU, gi, f)); from = D.pelvis[dU][L.gaitAt(gi, f)];
        state.upper = 'gait'; state.k = f;
      }
      legs.show(L.legs(!held, dirL, gi, f));
      // the upper body sits on the pelvis of the legs' picture (it bobs and sways with the step)
      const at = D.pelvis[dirL][L.gaitAt(gi, f)], du = at[0] - from[0], dv = at[1] - from[1];
      const top = swinging ? cut : body, other = swinging ? body : cut;
      top.mesh.position.set(du, dv / cosP + S.over * sinP, S.over * cosP); // (S.over nearer the camera, straight along its line of sight)
      top.mesh.scale.setScalar(1); other.mesh.scale.setScalar(0);
      state.dirL = dirL; state.dirU = dU; state.gait = GAITS[gi]; state.frame = f;
    },
  };
}
