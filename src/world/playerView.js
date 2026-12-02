// The player as drawn: a STAND-IN figure of blocks, made in code, until the designer's character is
// built by script (tools/build-*.mjs -> assets/models). About 1.8 m tall. Its legs and arms swing as
// it walks; it breathes a little standing. Reads the player's state (src/game/player.js); owns none.
import * as THREE from 'three';

const mat = (c) => new THREE.MeshLambertMaterial({ color: c });

function block(w, h, d, m, x, y, z) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  return b;
}

// coat: the colour of its clothes (CONFIG.player.coat)
export function buildPlayer(coat = 0x4a4436) {
  const root = new THREE.Group();
  root.name = 'player';
  const cloth = mat(coat), dark = mat(0x26231d), skin = mat(0xc69a74), metal = mat(0x77766f);
  const body = new THREE.Group();
  root.add(body);
  body.add(block(0.46, 0.62, 0.28, cloth, 0, 1.2, 0));       // the chest
  body.add(block(0.4, 0.17, 0.26, dark, 0, 0.795, 0));       // the belt and hips (under the chest, not in it: their fronts 1 cm apart flickered)
  body.add(block(0.26, 0.28, 0.26, skin, 0, 1.68, 0));       // the head
  body.add(block(0.3, 0.1, 0.3, metal, 0, 1.86, 0));         // a cap of iron
  body.add(block(0.08, 0.05, 0.02, mat(0x14120f), 0, 1.7, 0.135)); // the eyes' shadow: where it faces
  // limbs hang from their joints, so they swing from the hip and the shoulder
  const limb = (x, y, w, h, m) => { const j = new THREE.Group(); j.position.set(x, y, 0); const b = block(w, h, w, m, 0, -h / 2, 0); j.add(b); body.add(j); return j; };
  const legs = [limb(-0.11, 0.74, 0.16, 0.74, dark), limb(0.11, 0.74, 0.16, 0.74, dark)];
  const arms = [limb(-0.31, 1.48, 0.13, 0.6, cloth), limb(0.31, 1.48, 0.13, 0.6, cloth)];
  let phase = 0, swing = 0;
  return {
    group: root,
    // p: the player's state; dt: s since its pose was last taken, or null: hold it (stop motion)
    update(p, dt) {
      root.position.set(p.x, 0, p.z);
      root.rotation.y = p.yaw;
      if (dt === null) return;
      swing += ((p.moving ? 1 : 0) - swing) * Math.min(1, dt * 10);
      phase += dt * (p.moving ? p.speed * 2.2 : 1.6);
      const s = Math.sin(phase) * 0.6 * swing;
      legs[0].rotation.x = s; legs[1].rotation.x = -s;
      arms[0].rotation.x = -s * 0.8; arms[1].rotation.x = s * 0.8;
      // (a little bob as it walks, a little breath standing)
      body.position.y = Math.abs(Math.cos(phase)) * 0.05 * swing + Math.sin(phase) * 0.006 * (1 - swing);
    },
  };
}
