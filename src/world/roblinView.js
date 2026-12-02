// Roblin as drawn: the model tools/build-roblin.mjs writes (assets/models/roblin.glb; its joints and
// clips: assets/models/README.md). Reads the player's state (src/game/player.js) and his attacks'
// (src/game/combat.js); owns none.
//
// ONE skeleton, TWO halves (the designer: the legs go one way, the chest aims another, never apart):
//   - the whole figure is turned to p.legYaw, where the legs face;
//   - the LOWER joints (pelvis, hips, knees, ankles) play the gait: idle, walk, run, and the two
//     backwards ones, mixed by his speed and stepped by p.phase, so the feet keep up with the floor;
//   - the UPPER joints (spine up, the arms, the head) play the same gait's upper part - the pistol held
//     out, the free arm swinging - or, over it, a shot's kick or the machete's cut;
//   - then the spine and the chest are turned round by what the aim is off the legs (half each).
// The pistol and the machete are joints of their own (so they can fall, or leave the sheath): here they
// are carried by code - the pistol by the left wrist, the machete by the pelvis (sheathed) or by the
// right wrist (while the cut's clip has it in his hand).
import * as THREE from 'three';
import { gaitWeights } from '../game/gait.js';
import { angleDelta } from '../core/math.js';

const LOWER = new Set(['pelvis', 'hip_l', 'knee_l', 'ankle_l', 'hip_r', 'knee_r', 'ankle_r']);
const CARRIED = new Set(['root', 'gun', 'knife', 'stain', 'blood_1', 'blood_2', 'blood_3', 'blood_4', 'blood_5']);
const GAITS = ['idle', 'walk', 'run', 'walk_back', 'run_back'];
const Y = new THREE.Vector3(0, 1, 0);

// m: model('roblin') from src/render/models.js; P: CONFIG.player, W: CONFIG.weapon, M: CONFIG.melee
export function buildRoblin(m, P, W, M) {
  const V = P.view, group = new THREE.Group();
  group.name = 'player';
  const fig = m.scene;
  fig.scale.setScalar(P.scale);
  group.add(fig);
  fig.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; // (a skinned figure's box is its rest pose's: it would be culled wrongly)
    const mt = o.material;
    if (m.textured.has(mt.name)) mt.map = m.texture;
    mt.metalness = Math.min(mt.metalness, V.metal); // (no sky to mirror here: bare metal would go black)
    mt.needsUpdate = true;
  });
  const bone = (n) => fig.getObjectByName(n);
  const B = { pelvis: bone('pelvis'), spine: bone('spine'), chest: bone('chest'), wristL: bone('wrist_l'), wristR: bone('wrist_r'), gun: bone('gun'), knife: bone('knife') };

  // the clips, cut in two: each joint's tracks go to its half; the carried joints' tracks are left out
  const half = (clip, lower) => new THREE.AnimationClip(clip.name + (lower ? '_lower' : '_upper'), clip.duration,
    clip.tracks.filter((t) => { const j = t.name.split('.')[0]; return !CARRIED.has(j) && LOWER.has(j) === lower; }));
  const mixer = new THREE.AnimationMixer(fig);
  const act = (clip) => { const a = mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); return a; };

  // where the pistol lies in the left hand and the machete on the hip: as built, at rest; where the
  // machete lies in the right hand: read from the cut's clip, in the middle of the cut
  group.updateMatrixWorld(true);
  const rel = (parent, child) => new THREE.Matrix4().copy(parent.matrixWorld).invert().multiply(child.matrixWorld);
  const gunInHand = rel(B.wristL, B.gun), knifeOnHip = rel(B.pelvis, B.knife);
  const whole = mixer.clipAction(m.clips.melee);
  whole.play(); whole.time = V.cutAt * m.clips.melee.duration; mixer.update(0); group.updateMatrixWorld(true);
  const knifeInHand = rel(B.wristR, B.knife);
  whole.stop(); mixer.uncacheAction(m.clips.melee);

  const lower = {}, upper = {};
  for (const g of GAITS) { lower[g] = act(half(m.clips[g], true)); upper[g] = act(half(m.clips[g], false)); }
  const shoot = act(half(m.clips.shoot, false)), cut = act(half(m.clips.melee, false));
  const DUR = Object.fromEntries(Object.entries(m.clips).map(([k, c]) => [k, c.duration]));

  let idleT = 0, back = 0, firing = 0, cutting = 0, cutT = 0;
  const q = new THREE.Quaternion(), qp = new THREE.Quaternion(), qi = new THREE.Quaternion(), mat = new THREE.Matrix4(), inv = new THREE.Matrix4();
  // a joint turned round the upright by `a`, whatever its parents are doing (qp: its parent's turn in the figure's own space)
  // (the mixer writes a joint only when its clips' answer has changed: a frame it leaves alone still holds
  // LAST frame's turn - so each turned joint keeps what the clips gave it, and is turned from that)
  const kept = new Map();
  const turnUpright = (b, a) => {
    let k = kept.get(b); if (!k) kept.set(b, k = { clips: b.quaternion.clone(), mine: new THREE.Quaternion(9, 9, 9, 9) });
    if (!b.quaternion.equals(k.mine)) k.clips.copy(b.quaternion);
    q.setFromAxisAngle(Y, a); qi.copy(qp).invert();
    b.quaternion.copy(k.clips).premultiply(qp).premultiply(q).premultiply(qi); k.mine.copy(b.quaternion);
  };
  // a carried joint put where `by` has it (where: its place in by's own space)
  const carry = (b, by, where) => { mat.multiplyMatrices(by.matrixWorld, where); inv.copy(b.parent.matrixWorld).invert(); mat.premultiply(inv); mat.decompose(b.position, b.quaternion, b.scale); };

  return {
    group,
    // p: the player's state; c: his attacks' (or null); dt: seconds; y: how high the ground is under him
    update(p, c, dt, y = 0) {
      group.position.set(p.x, y, p.z);
      group.rotation.y = p.legYaw;
      const ease = (rate) => Math.min(1, dt * rate);
      // the gait: how much of each, forwards or backwards
      const w = gaitWeights(p.speed, P);
      back += ((p.back ? 1 : 0) - back) * ease(V.blend);
      const G = { idle: w.idle, walk: w.walk * (1 - back), run: w.run * (1 - back), walk_back: w.walk * back, run_back: w.run * back };
      idleT = (idleT + dt) % DUR.idle;
      // the attacks over it: the cut while a swing is on (the whole clip in the swing's time), a shot's kick while the gun fires
      const swinging = !!c && c.swing >= 0;
      if (swinging) cutT = Math.min(1, c.swing / M.time);
      cutting += ((swinging ? 1 : 0) - cutting) * ease(swinging ? V.cutIn : V.cutOut);
      const shot = !!c && c.wait > 0 && !swinging;
      firing += ((shot ? 1 : 0) - firing) * ease(shot ? V.shotIn : V.blend); // (in at once: the kick's top is in the shot's first frames - eased in, a single shot had almost none)
      const kc = cutting, ks = firing * (1 - kc), kg = (1 - kc) * (1 - firing);
      for (const g of GAITS) {
        const t = g === 'idle' ? idleT : p.phase * DUR[g];
        lower[g].time = t; lower[g].setEffectiveWeight(G[g]);
        upper[g].time = t; upper[g].setEffectiveWeight(G[g] * kg);
      }
      shoot.time = shot ? (1 - c.wait * W.rate) * DUR.shoot : 0; shoot.setEffectiveWeight(ks);
      cut.time = cutT * DUR.melee; cut.setEffectiveWeight(kc);
      mixer.update(0);
      // the upper body turned to the aim: half at the spine, half at the chest
      const twist = angleDelta(p.legYaw, p.yaw) / 2;
      qp.copy(B.pelvis.quaternion); turnUpright(B.spine, twist);
      qp.copy(B.pelvis.quaternion).multiply(B.spine.quaternion); turnUpright(B.chest, twist);
      // the pistol in his left hand; the machete in its sheath, or in his right hand through the cut
      group.updateMatrixWorld(true);
      carry(B.gun, B.wristL, gunInHand);
      const held = kc > 0.5 && cutT >= V.grab && cutT <= V.put;
      carry(B.knife, held ? B.wristR : B.pelvis, held ? knifeInHand : knifeOnHip);
    },
  };
}
