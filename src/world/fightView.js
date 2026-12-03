// The fight as drawn - STAND-INS made in code: the enemies (a body and a head each; the holes they break out of: src/fx/burstFx.js). (The gun's shot, its flash and where
// it lands: src/fx/shotFx.js; the cut's crescent of wind: src/fx/slashFx.js.) Everything is made at boot and reused (nothing made during play: no garbage, no shader
// compiled): each kind is ONE draw, its unused copies shrunk to nothing.
import * as THREE from 'three';

const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();

function many(geo, mat, n, name) {
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.name = name;
  mesh.frustumCulled = false; // (its copies are all over the map)
  for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, NONE); mesh.setColorAt(i, col.set(0xffffff)); }
  return mesh;
}

// N: CONFIG.enemies, W: CONFIG.weapon, M: CONFIG.melee; high(x, z): how high the ground is there (it is
// uneven: everything is drawn that much higher)
export function buildFight(N, W, M, high = () => 0) {
  const group = new THREE.Group(), B = N.burst;
  group.name = 'fight';
  // ---- the enemies: a squat body and a head, facing where they go
  const bodyGeo = new THREE.CapsuleGeometry(N.radius * 0.8, 0.6, 3, 10); bodyGeo.translate(0, 0.7, 0);
  const headGeo = new THREE.SphereGeometry(0.26, 10, 8); headGeo.translate(0, 1.42, 0.12);
  const bodies = many(bodyGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), N.max + 8, 'enemies');
  const heads = many(headGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), N.max + 8, 'enemyHeads');
  const cBody = new THREE.Color(N.colors.body), cHead = new THREE.Color(N.colors.head), cFlash = new THREE.Color(N.colors.flash);
  group.add(bodies, heads);

  return {
    group,
    // E: the enemies, c: the player's attacks, p: the player; dt seconds
    update(E, c, p, dt) {
      let i = 0;
      for (const e of E.list) {
        if (i >= bodies.count) break;
        // (alive: a bob as it walks; dying: it sinks and shrinks away)
        const k = e.dead >= 0 ? Math.max(0, 1 - e.dead / N.fall) : 1, bob = e.dead >= 0 ? 0 : Math.abs(Math.sin(e.phase * Math.PI * 2)) * 0.07;
        q.setFromAxisAngle(up, e.yaw);
        // (breaking out of the ground: up from deep in its hole, thin enough to come through it, with a hop at the top)
        const u = e.rise > 0 ? Math.max(0, (B.time - e.rise - B.open) / (B.time - B.open)) : 1 /* (the ground breaks open first: B.open s) */, out = 1 - (1 - u) ** 3, lift = e.rise > 0 ? -B.deep * (1 - out) + B.hop * Math.sin(Math.PI * u) * u : 0, thin = 0.55 + 0.45 * u * u;
        m4.compose(v.set(e.x, high(e.x, e.z) + bob + lift, e.z), q, sc.set((1 + (1 - k) * 0.5) * thin, k, (1 + (1 - k) * 0.5) * thin));
        bodies.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
        const f = e.flash > 0 ? 1 : 0;
        bodies.setColorAt(i, col.copy(cBody).lerp(cFlash, f)); heads.setColorAt(i, col.copy(cHead).lerp(cFlash, f));
        i++;
      }
      for (; i < bodies.count; i++) { bodies.setMatrixAt(i, NONE); heads.setMatrixAt(i, NONE); }
      bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
      bodies.instanceColor.needsUpdate = heads.instanceColor.needsUpdate = true;
    },
    get state() { return {}; }, // (the tests)
  };
}
