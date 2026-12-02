// The player as drawn: a STAND-IN figure of blocks, made in code, until the designer's character is
// built by script (tools/build-*.mjs -> assets/models). About 1.8 m tall. Reads the player's state
// (src/game/player.js) and his attacks' (src/game/combat.js); owns none.
//
// Built the way the real model must be (assets/models/README.md): TWO HALVES on one root -
//   'lower' (hips, legs) turned to p.legYaw, walking forwards or backwards (p.back);
//   'upper' (chest, head, arms, the gun) turned to p.yaw, the aim.
// The game keeps them within CONFIG.player.twist of each other, so the waist is never wrung round.
import * as THREE from 'three';

const mat = (c) => new THREE.MeshLambertMaterial({ color: c });

function block(w, h, d, m, x, y, z) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  return b;
}

// coat: the colour of its clothes (CONFIG.player.coat); M: CONFIG.melee (the swing's length)
export function buildPlayer(coat = 0x4a4436, M = { time: 0.3 }, W = { rate: 6 }) {
  const root = new THREE.Group();
  root.name = 'player';
  const cloth = mat(coat), dark = mat(0x26231d), skin = mat(0x7fae5a), metal = mat(0x77766f);
  const lower = new THREE.Group(), upper = new THREE.Group();
  lower.name = 'lower'; upper.name = 'upper';
  root.add(lower, upper);
  lower.add(block(0.4, 0.17, 0.26, dark, 0, 0.795, 0));       // the belt and hips
  upper.add(block(0.46, 0.62, 0.28, cloth, 0, 1.2, 0));       // the chest
  upper.add(block(0.26, 0.28, 0.26, skin, 0, 1.68, 0));       // the head
  upper.add(block(0.3, 0.1, 0.3, metal, 0, 1.86, 0));         // a cap of iron
  upper.add(block(0.08, 0.05, 0.02, mat(0x14120f), 0, 1.7, 0.135)); // the eyes' shadow: where it faces
  // limbs hang from their joints, so they swing from the hip and the shoulder
  const limb = (to, x, y, w, h, m) => { const j = new THREE.Group(); j.position.set(x, y, 0); j.add(block(w, h, w, m, 0, -h / 2, 0)); to.add(j); return j; };
  const legs = [limb(lower, -0.11, 0.74, 0.16, 0.74, dark), limb(lower, 0.11, 0.74, 0.16, 0.74, dark)];
  const arms = [limb(upper, -0.31, 1.48, 0.13, 0.6, cloth), limb(upper, 0.31, 1.48, 0.13, 0.6, cloth)];
  // the gun: held out in front in the right hand's place (its arm reaches to it); the left arm swings the blade
  const gun = new THREE.Group();
  gun.add(block(0.1, 0.14, 0.62, metal, 0, 0, 0.3), block(0.07, 0.2, 0.1, dark, 0, -0.14, 0.1));
  gun.position.set(0.26, 1.2, 0.18);
  upper.add(gun);
  const blade = block(0.05, 0.12, 0.9, metal, 0, -0.62, 0.42); // (in the left hand, pointing forward)
  arms[0].add(blade);
  let phase = 0, swing = 0;
  return {
    group: root,
    // p: the player's state; c: his attacks' (or null); dt: seconds
    update(p, c, dt, y = 0) {
      root.position.set(p.x, y, p.z);
      lower.rotation.y = p.legYaw;
      upper.rotation.y = p.yaw;
      swing += ((p.moving ? 1 : 0) - swing) * Math.min(1, dt * 10);
      phase += dt * (p.moving ? p.speed * 2.2 : 1.6) * (p.back ? -1 : 1); // (walking backwards: the same steps the other way round)
      const s = Math.sin(phase) * 0.6 * swing;
      legs[0].rotation.x = s; legs[1].rotation.x = -s;
      // (a little bob as it walks, a little breath standing)
      const bob = Math.abs(Math.cos(phase)) * 0.05 * swing + Math.sin(phase) * 0.006 * (1 - swing);
      lower.position.y = bob; upper.position.y = bob;
      // the right arm holds the gun out; a kick back as a shot leaves (c.wait: the time to the next, full just after one)
      const kick = c ? Math.min(1, c.wait * W.rate) : 0;
      arms[1].rotation.x = -1.35;
      gun.position.z = 0.18 - kick * 0.12;
      // the left arm: swings with the walk, and through the blow in a melee swing (round the body,
      // from his left to his right)
      const k = c && c.swing >= 0 ? Math.min(1, c.swing / M.time) : -1;
      if (k >= 0) { arms[0].rotation.set(-1.5, 0, 0); arms[0].rotation.y = 1.5 - k * 3; upper.rotation.y = p.yaw - (0.5 - k) * 0.7; }
      else { arms[0].rotation.set(-s * 0.8, 0, 0); }
    },
  };
}
