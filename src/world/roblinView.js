// Roblin as drawn: the model tools/build-roblin.mjs writes (assets/models/roblin.glb; its joints and
// clips: assets/models/README.md). Reads the player's state (src/game/player.js) and his attacks'
// (src/game/combat.js); owns none.
//
// ONE skeleton, TWO halves (the designer: the legs go one way, the chest aims another, never apart):
//   - the whole figure is turned to p.legYaw, where the legs face;
//   - the LOWER joints (pelvis, hips, knees, ankles) play the gait: idle, walk, run, and the two
//     backwards ones, mixed by his speed and stepped by p.phase, so the feet keep up with the floor;
//   - the UPPER joints (spine up, the arms, the head) play the same gait's upper part - the pistol held
//     out, the free arm swinging - or, over it, a shot's kick or the machete's cut (the cut takes the legs as
//     well: he plunges forward onto his front foot; its clip also grows and bends the blade, joints knife_1..3);
//   - then the spine and the chest are turned round by what the aim is off the legs (half each);
//   - A BLOW TAKEN (p.hurt) plays his 'hit' flinch over the upper body; HIS DEATH (p.dead) plays 'death' over ALL
//     of him - to his knees, on his face, the pistol falling out of his hand, his blue blood spat and its stain
//     spreading (those joints' own tracks are used here, and only here) - and holds its last pose.
// The pistol and the machete are joints of their own (so they can fall, or leave the sheath): here they
// are carried by code - the pistol by the left wrist, the machete by the pelvis (sheathed) or by the
// right wrist (while the cut's clip has it in his hand).
// IN HIS SHIP he holds a cup of coffee in place of the pistol (the designer, 2026-12-03): holding('cup') puts
// the pistol away and a cup in his left fist; the left arm is then bent by code (shoulder and elbow turned so
// the wrist comes to a point in front of his belly) and the cup is kept upright whatever the hand does.
import * as THREE from 'three';
import { gaitWeights } from '../game/gait.js';
import { angleDelta } from '../core/math.js';
import { bakeSkin } from '../render/oneSkin.js';

const LOWER = new Set(['pelvis', 'hip_l', 'knee_l', 'ankle_l', 'hip_r', 'knee_r', 'ankle_r']);
const CARRIED = new Set(['root', 'gun', 'knife', 'stain', 'blood_1', 'blood_2', 'blood_3', 'blood_4', 'blood_5']);
const GAITS = ['idle', 'walk', 'run', 'walk_back', 'run_back'];
const Y = new THREE.Vector3(0, 1, 0);

// The cup: an enamel mug with its handle and the coffee in it, made in code (K: CONFIG.hub.cup; metres as drawn)
function buildCup(K) {
  const R = K.radius, T = K.tall, cup = new THREE.Group();
  cup.name = 'cup';
  const enamel = new THREE.MeshStandardMaterial({ color: K.colour, roughness: 0.5, metalness: 0.05 }), dark = new THREE.MeshStandardMaterial({ color: K.rim, roughness: 0.6, metalness: 0.2 });
  const wall = [[0, 0], [R * 0.8, 0], [R * 0.9, T * 0.06], [R, T * 0.5], [R, T], [R * 0.88, T], [R * 0.86, T * 0.2], [0, T * 0.2]].map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(wall, 24), enamel);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.94, R * 0.08, 8, 24), dark); rim.rotation.x = Math.PI / 2; rim.position.y = T;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(T * 0.3, R * 0.13, 8, 16, Math.PI * 1.15), enamel); handle.position.set(R * 0.97, T * 0.5, 0); handle.rotation.z = -Math.PI * 0.575;
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(R * 0.89, 24), new THREE.MeshStandardMaterial({ color: K.coffee, roughness: 0.15, metalness: 0 })); coffee.rotation.x = -Math.PI / 2; coffee.position.y = T * 0.84;
  cup.add(body, rim, handle, coffee);
  return cup;
}

// m: model('roblin') from src/render/models.js; P: CONFIG.player, W: CONFIG.weapon, M: CONFIG.melee; K: CONFIG.hub.cup
export function buildRoblin(m, P, W, M, K = null) {
  const V = P.view, group = new THREE.Group();
  group.name = 'player';
  const fig = m.scene;
  fig.scale.setScalar(P.scale);
  group.add(fig);
  // his twelve meshes (one per material) baked into ONE object with one material: one draw for him and one for
  // each shadow, in place of twelve and twelve (src/render/oneSkin.js). The pistol's are put last: hidden while he
  // holds the cup. (no sky to mirror here: bare metal would go black - V.metal is the most metallic he gets)
  const GUN = ['roblin_gun', 'roblin_gungrip', 'roblin_guncell'];
  const baked = bakeSkin(fig, { texture: m.texture, textured: m.textured, metalMost: V.metal, last: GUN, shadowCell: V.shadowCell ?? 0 });
  if (!baked) throw new Error('roblin: nothing to bake');
  let glowWas = 0; // (the teleport lights him green)
  const bone = (n) => fig.getObjectByName(n);
  const B = { pelvis: bone('pelvis'), spine: bone('spine'), chest: bone('chest'), wristL: bone('wrist_l'), wristR: bone('wrist_r'), gun: bone('gun'), knife: bone('knife'), shoulderL: bone('shoulder_l'), elbowL: bone('elbow_l'), gripL: bone('grip_l') };
  // the cup (there only while the pistol is put away)
  const cup = K ? buildCup(K) : null;
  if (cup) { cup.visible = false; group.add(cup); }
  let has = 'gun';

  // the clips, cut in two: each joint's tracks go to its half; the carried joints' tracks are left out
  const half = (clip, lower) => new THREE.AnimationClip(clip.name + (lower ? '_lower' : '_upper'), clip.duration,
    clip.tracks.filter((t) => { const j = t.name.split('.')[0]; return !CARRIED.has(j) && LOWER.has(j) === lower; }));
  const mixer = new THREE.AnimationMixer(fig);
  const act = (clip) => { const a = mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); return a; };

  // where the pistol lies in the left hand and the machete on the hip: as built, at rest; where the
  // machete lies in the right hand: read from the cut's clip, in the middle of the cut
  group.updateMatrixWorld(true);
  const rel = (parent, child) => new THREE.Matrix4().copy(parent.matrixWorld).invert().multiply(child.matrixWorld);
  // (the pistol is drawn V.gunScale times as big as built - the designer, 2026-12-03: "now it is too small" - grown
  // from its grip, which stays in his fist; its mouth goes with it: muzzle() below)
  const gunInHand = rel(B.wristL, B.gun).scale(new THREE.Vector3(V.gunScale ?? 1, V.gunScale ?? 1, V.gunScale ?? 1)), knifeOnHip = rel(B.pelvis, B.knife);
  const whole = mixer.clipAction(m.clips.melee);
  whole.play(); whole.time = V.cutAt * m.clips.melee.duration; mixer.update(0); group.updateMatrixWorld(true);
  const knifeInHand = rel(B.wristR, B.knife);
  whole.stop(); mixer.uncacheAction(m.clips.melee);
  // the pistol's mouth, in the pistol's own space: found on its mesh while he holds it out (the `shoot`
  // clip's first key: the barrel looks ahead, +z) - the middle of the corners furthest forward
  const mouth = new THREE.Vector3();
  {
    const aimed = mixer.clipAction(m.clips.shoot);
    aimed.play(); aimed.time = 0; mixer.update(0); group.updateMatrixWorld(true);
    const mesh = baked.mesh, pos = mesh.geometry.attributes.position, part = baked.parts.roblin_gun, p = new THREE.Vector3(), pts = [];
    let far = -Infinity;
    if (part) for (let i = part.from; i < part.from + part.count; i++) { mesh.applyBoneTransform(i, p.fromBufferAttribute(pos, i)); p.applyMatrix4(mesh.matrixWorld); pts.push(p.clone()); far = Math.max(far, p.z); }
    const front = pts.filter((v) => v.z > far - V.mouthDeep * P.scale);
    for (const v of front) mouth.add(v);
    if (front.length) mouth.divideScalar(front.length).applyMatrix4(new THREE.Matrix4().copy(B.gun.matrixWorld).invert());
    aimed.stop(); mixer.uncacheAction(m.clips.shoot);
  }

  const lower = {}, upper = {};
  for (const g of GAITS) { lower[g] = act(half(m.clips[g], true)); upper[g] = act(half(m.clips[g], false)); }
  const shoot = act(half(m.clips.shoot, false)), cut = act(half(m.clips.melee, false)), cutLegs = act(half(m.clips.melee, true)); // (the cut takes the legs too: its plunge forward, while the rules launch him)
  // the flinch (upper body) and the death (the whole clip: the pistol's fall and the blood are in it; the machete stays on his hip)
  const flinch = m.clips.hit ? act(half(m.clips.hit, false)) : null;
  const die = m.clips.death ? act(new THREE.AnimationClip('death_all', m.clips.death.duration, m.clips.death.tracks.filter((t) => { const j = t.name.split('.')[0]; return j !== 'root' && j !== 'knife'; }))) : null;
  let hitK = 0, dying = 0, lastHurt = -1, wasDead = false;
  const DUR = Object.fromEntries(Object.entries(m.clips).map(([k, c]) => [k, c.duration]));

  let idleT = 0, back = 0, firing = 0, cutting = 0, cutT = 0;
  // the stop-motion (V.stop): his pose is set only so many times a second and held between, like a puppet
  // moved by hand and photographed. Where he stands is NOT held (he would stutter over the floor); a shot
  // and a cut are posed in the frame they begin, never a held frame late.
  let since = 0, posed = false, lastWait = 0, wasSwinging = false, poses = 0, stop = V.stop.on;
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
  // the left arm bent so its wrist comes to `to` (a point in the world), the elbow towards `pole`: the shoulder
  // turned, then the elbow (two joints, solved outright). The joints are turned from where they are, so it holds
  // whether or not the clips wrote them this frame.
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3(), want = new THREE.Vector3(), dirA = new THREE.Vector3(), dirB = new THREE.Vector3(), side = new THREE.Vector3(), qw = new THREE.Quaternion(), qpw = new THREE.Quaternion(), qd = new THREE.Quaternion();
  const swing = (b, from, to) => { // the joint turned (in the world) so that `from` comes to lie along `to`
    qd.setFromUnitVectors(dirA.copy(from).normalize(), dirB.copy(to).normalize());
    b.getWorldQuaternion(qw); b.parent.getWorldQuaternion(qpw);
    b.quaternion.copy(qpw.invert()).multiply(qd).multiply(qw);
    b.updateMatrixWorld(true);
  };
  const bendArm = (to, pole) => {
    B.shoulderL.getWorldPosition(pa); B.elbowL.getWorldPosition(pb); B.wristL.getWorldPosition(pc);
    const l1 = pa.distanceTo(pb), l2 = pb.distanceTo(pc);
    want.copy(to).sub(pa);
    const d = Math.min(Math.max(want.length(), Math.abs(l1 - l2) + 1e-3), (l1 + l2) * 0.999);
    want.normalize();
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    side.copy(pole).addScaledVector(want, -pole.dot(want)).normalize();
    const elbow = side.multiplyScalar(off).addScaledVector(want, along).add(pa), wrist = want.multiplyScalar(d).add(pa);
    swing(B.shoulderL, pb.sub(pa), pc.copy(elbow).sub(pa));
    B.elbowL.getWorldPosition(pb); B.wristL.getWorldPosition(pc);
    swing(B.elbowL, pc.sub(pb), wrist.sub(pb));
  };
  const left = new THREE.Vector3(), ahead = new THREE.Vector3(), hand = new THREE.Vector3(), aim3 = new THREE.Vector3();
  const off3 = (out, [l, u, a]) => out.addScaledVector(left, l).addScaledVector(Y, u).addScaledVector(ahead, a);
  // a carried joint put where `by` has it (where: its place in by's own space)
  const carry = (b, by, where) => { mat.multiplyMatrices(by.matrixWorld, where); inv.copy(b.parent.matrixWorld).invert(); mat.premultiply(inv); mat.decompose(b.position, b.quaternion, b.scale); };

  return {
    group,
    // where the pistol's mouth is now, in the world (after update): into `out`
    muzzle(out) { return out.copy(mouth).applyMatrix4(B.gun.matrixWorld); },
    get poses() { return poses; }, faces: baked.faces, // (the tests: how many times he was posed anew)
    // what is in his left hand: 'gun' (the fight) or 'cup' (his ship); asked without a word: which?
    holding(what) { if (what && what !== has && cup) { has = what; cup.visible = has === 'cup'; baked.hide(has === 'cup'); posed = false; } return has; },
    // where the cup's mouth is now, in the world (after update): into `out` - the steam rises from there
    cupTop(out) { cup.getWorldPosition(out); out.y += K.tall; return out; },
    // the teleport's beam bringing him: drawn `wide` and `tall` times his size, lit from inside by `glow`
    // (0..1) of `colour` (a THREE.Color). (1, 1, 0): as he is.
    beam(wide, tall, glow, colour) {
      group.scale.set(wide, tall, wide);
      if (glow === glowWas) return;
      glowWas = glow;
      baked.beam(colour, glow);
    },
    // the stop-motion on or off while playing (T); asked without a word: is it on?
    stopMotion(on) { if (on !== undefined) stop = !!on; return stop; },
    // p: the player's state; c: his attacks' (or null); dt: seconds; y: how high the ground is under him
    update(p, c, dt, y = 0) {
      group.position.set(p.x, y, p.z);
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
      // a blow taken: the flinch, in at once and out as its clip ends; his death: over everything
      const hurting = !!flinch && p.hurt >= 0 && p.hurt < DUR.hit && !(p.dead >= 0), dead = !!die && p.dead >= 0;
      hitK += ((hurting ? 1 : 0) - hitK) * ease(hurting ? V.hitIn : V.blend);
      dying = dead ? Math.min(1, dying + dt * V.dieIn) : 0;
      const kd = dying, kc = cutting * (1 - kd), kh = hitK * (1 - kc) * (1 - kd), ks = firing * (1 - kc) * (1 - kh) * (1 - kd), kg = (1 - kc) * (1 - firing) * (1 - kh) * (1 - kd);
      // stop-motion: is he posed anew in this frame? If not he is held as he was, only carried along
      const began = (!!c && c.wait > lastWait) || (swinging && !wasSwinging) || (p.hurt >= 0 && (lastHurt < 0 || p.hurt < lastHurt)) || (dead && !wasDead);
      lastWait = c ? c.wait : 0; wasSwinging = swinging; lastHurt = p.hurt ?? -1; wasDead = dead;
      since += dt;
      if (stop && posed && !began && since < 1 / V.stop.fps) { group.updateMatrixWorld(true); return; }
      since = began ? 0 : since % (1 / V.stop.fps); posed = true; poses++;
      group.rotation.y = p.legYaw;
      for (const g of GAITS) {
        const t = g === 'idle' ? idleT : p.phase * DUR[g];
        lower[g].time = t; lower[g].setEffectiveWeight(G[g] * (1 - kc) * (1 - kd));
        upper[g].time = t; upper[g].setEffectiveWeight(G[g] * kg);
      }
      shoot.time = shot ? (1 - c.wait * W.rate) * DUR.shoot : 0; shoot.setEffectiveWeight(ks);
      cut.time = cutLegs.time = cutT * DUR.melee; cut.setEffectiveWeight(kc); cutLegs.setEffectiveWeight(kc);
      if (flinch) { flinch.time = hurting ? p.hurt : 0; flinch.setEffectiveWeight(kh); }
      if (die) { die.time = dead ? Math.min(p.dead, DUR.death - 1e-3) : 0; die.setEffectiveWeight(kd); }
      mixer.update(0);
      // the upper body turned to the aim: half at the spine, half at the chest (not as he dies: he falls as the clip has it)
      const twist = (angleDelta(p.legYaw, p.yaw) / 2) * (1 - kd);
      qp.copy(B.pelvis.quaternion); turnUpright(B.spine, twist);
      qp.copy(B.pelvis.quaternion).multiply(B.spine.quaternion); turnUpright(B.chest, twist);
      // the pistol in his left hand; the machete in its sheath, or in his right hand through the cut
      group.updateMatrixWorld(true);
      if (has === 'cup') {
        // the cup: the arm bent to hold it before his belly, the cup itself upright beside his fist
        left.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw)); ahead.set(Math.sin(p.yaw), 0, Math.cos(p.yaw));
        B.shoulderL.getWorldPosition(hand); off3(hand, K.hold);
        bendArm(hand, off3(aim3.set(0, 0, 0), K.elbow));
        B.gripL.getWorldPosition(hand); off3(hand, K.inHand);
        cup.position.copy(group.worldToLocal(hand)); cup.rotation.y = p.yaw - group.rotation.y;
        cup.updateMatrixWorld(true);
      }
      // (dying, the pistol goes by the clip - out of his hand, onto the ground - at the size it is drawn in the fight)
      if (kd > 0.5) B.gun.scale.setScalar(V.gunScale ?? 1); else carry(B.gun, B.wristL, gunInHand);
      const held = kc > 0.5 && cutT >= V.grab && cutT <= V.put;
      carry(B.knife, held ? B.wristR : B.pelvis, held ? knifeInHand : knifeOnHip);
      B.gun.updateMatrixWorld(true); // (so muzzle() reads where the pistol is this frame)
    },
  };
}
