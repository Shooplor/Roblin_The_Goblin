// The enemies as drawn: GEM GNAWERS (the designer's concept and approvals, 2026-12-03; the model and its clips:
// tools/build-gnawer.mjs, assets/models/README.md). All of them are ONE object and one draw: src/render/horde.js.
// The rules (src/game/enemies.js) are untouched and know nothing of this; each enemy's state picks its clip:
//   climbing out of the ground (e.rise)  -> 'emerge', by how long it has been coming
//   dead (e.dead)                        -> 'death': thrown onto its back, ITS BELLY SWELLS AND BURSTS (the designer,
//                                           2026-12-03: "their bellies burst when they die and then from there the
//                                           gem pops out"; when: N.pop.at, the rules'), then it hangs torn and dark,
//                                           and the body sinks into the ground at the end
//   standing at Roblin                   -> 'attack' now and then (A PICTURE ONLY: nothing hurts him yet)
//   otherwise                            -> 'walk', by its own step (e.phase)
// Posed in stop-motion with the rest of the game (V.fps poses a second, the T key); where it stands is not held.
// If its model did not load, the stand-ins of src/world/fightView.js are drawn instead (src/main.js).
import * as THREE from 'three';
import { bakeHorde } from '../render/horde.js';

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

// model: the loaded 'gnawer'; N: CONFIG.enemies (N.view: how they are drawn); high(x, z): the ground's height there
export function buildGnawers(model, N, high = () => 0) {
  const V = N.view, B = N.burst, PO = N.pop;
  const horde = bakeHorde(model, { most: V.most, fps: V.bake, loops: ['walk'], glowOf: (m) => (m.name === 'belly' ? 1 : 0), glow: V.glow, flash: N.colors.flash });
  if (!horde) return null;
  const group = new THREE.Group();
  group.name = 'fight';
  horde.mesh.name = 'gnawers';
  group.add(horde.mesh);
  const C = horde.clips, reach = N.radius + N.stop + V.strike.near;
  let clock = 0, drawn = 0;

  return {
    group, horde,
    // E: the enemies, c: the player's attacks (not used), p: the player; dt seconds; stop: in stop-motion, at fps poses a second
    update(E, c, p, dt, stop = true, fps = 12) {
      clock += dt;
      const hold = (t) => (stop ? Math.floor(t * fps + 1e-4) / fps : t);
      let i = 0;
      for (const e of E.list) {
        if (i >= horde.most) break;
        let row, y = 0, k = 1, glow = 1, belly = 1;
        if (e.dead >= 0) {
          row = horde.frame('death', hold(e.dead));
          const dead = hold(e.dead); // (its light going out and its sinking are posed with it)
          // (its belly swells and burns brighter, then bursts: torn and dark from then on)
          const u = Math.max(0, 1 - (PO.at - dead) / V.pop.swell);
          if (dead < PO.at) { belly = 1 + (V.pop.big - 1) * u * u; glow = 1 + V.pop.hot * u * u; } else { belly = V.pop.torn; glow = V.corpse.glow; }
          const s = Math.max(0, (dead - (N.fall - V.corpse.sink)) / V.corpse.sink); // (the last of its time: into the ground)
          y = -V.corpse.deep * s * s; k = 1 - 0.25 * s;
        } else if (e.rise > 0) row = horde.frame('emerge', hold((B.time - e.rise) * (C.emerge.duration / B.time)));
        else {
          const t = (hold(clock) + e.id * 0.41) % (C.attack.duration + V.strike.rest);
          row = Math.hypot(p.x - e.x, p.z - e.z) <= reach && t < C.attack.duration ? horde.frame('attack', t) : horde.frame('walk', hold(e.phase / N.steps) * N.steps * C.walk.duration);
        }
        q.setFromAxisAngle(up, e.yaw);
        m4.compose(v.set(e.x, high(e.x, e.z) + y, e.z), q, sc.setScalar(V.scale * k));
        horde.set(i++, m4, row, e.flash > 0 ? 1 : 0, glow, belly);
      }
      horde.end(i); drawn = i;
    },
    get state() { return { gnawers: drawn, gnawerFaces: horde.faces, gnawerParts: horde.parts }; }, // (the tests)
  };
}
