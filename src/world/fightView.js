// The fight as drawn - all STAND-INS made in code: the enemies (a body and a head each), the shots
// (glowing streaks), the gun's muzzle flash, the melee swing's arc and the little bursts where shots
// land. Everything is made at boot and reused (nothing made during play: no garbage, no shader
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
const glow = (c, opacity = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

// N: CONFIG.enemies, W: CONFIG.weapon, M: CONFIG.melee; high(x, z): how high the ground is there (it is
// uneven: everything is drawn that much higher)
export function buildFight(N, W, M, high = () => 0) {
  const group = new THREE.Group();
  group.name = 'fight';
  // ---- the enemies: a squat body and a head, facing where they go
  const bodyGeo = new THREE.CapsuleGeometry(N.radius * 0.8, 0.6, 3, 10); bodyGeo.translate(0, 0.7, 0);
  const headGeo = new THREE.SphereGeometry(0.26, 10, 8); headGeo.translate(0, 1.42, 0.12);
  const bodies = many(bodyGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), N.max + 8, 'enemies');
  const heads = many(headGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), N.max + 8, 'enemyHeads');
  const cBody = new THREE.Color(N.colors.body), cHead = new THREE.Color(N.colors.head), cFlash = new THREE.Color(N.colors.flash);
  // ---- the shots: a streak along the way each flies
  const shotGeo = new THREE.BoxGeometry(W.width, W.width, W.length); shotGeo.translate(0, 0, -W.length / 2);
  const SHOTS = Math.ceil(W.rate * (W.range / W.speed)) + 6;
  const shots = many(shotGeo, glow(W.color), SHOTS, 'shots');
  // ---- the muzzle flash: a small star at the gun for a moment
  const flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), glow(W.color));
  flash.name = 'muzzleFlash'; flash.scale.setScalar(0);
  // ---- where a shot lands: a little burst, a few at once
  const BURSTS = 12, burstGeo = new THREE.OctahedronGeometry(0.22);
  const bursts = many(burstGeo, glow(W.color, 0.9), BURSTS, 'bursts'), burst = Array.from({ length: BURSTS }, () => ({ t: 1, x: 0, z: 0, big: 1 }));
  let nextBurst = 0;
  // ---- the melee swing: a flat arc in front of him, sweeping across and fading
  const arc = (M.arc * Math.PI) / 180;
  const sweepGeo = new THREE.RingGeometry(M.range * 0.45, M.range, 24, 1, Math.PI / 2 - arc / 2, arc); sweepGeo.rotateX(Math.PI / 2); // (laid flat, opening towards +z: the way he faces at yaw 0)
  const sweepMat = glow(M.color, 0);
  sweepMat.side = THREE.DoubleSide;
  const sweep = new THREE.Mesh(sweepGeo, sweepMat);
  sweep.name = 'sweep';
  sweep.scale.setScalar(0); // (never hidden: what is hidden at boot is compiled only when first shown - a hitch)
  group.add(bodies, heads, shots, flash, bursts, sweep);
  let flashLeft = 0;

  return {
    group,
    // what happened this frame (stepCombat's events): where the effects start
    on(e) {
      if (e.what === 'shot') { flashLeft = W.flash; flash.position.set(e.x, high(e.x, e.z) + W.height, e.z); flash.rotation.set(Math.random() * 3, Math.random() * 3, 0); }
      else if (e.what === 'hit' || e.what === 'kill' || e.what === 'spent') { const b = burst[nextBurst]; nextBurst = (nextBurst + 1) % BURSTS; b.t = 0; b.x = e.x; b.z = e.z; b.big = e.what === 'kill' ? 2.2 : e.what === 'spent' ? 0.6 : 1; }
    },
    // E: the enemies, c: the player's attacks, p: the player; dt seconds
    update(E, c, p, dt) {
      let i = 0;
      for (const e of E.list) {
        if (i >= bodies.count) break;
        // (alive: a bob as it walks; dying: it sinks and shrinks away)
        const k = e.dead >= 0 ? Math.max(0, 1 - e.dead / N.fall) : 1, bob = e.dead >= 0 ? 0 : Math.abs(Math.sin(e.phase * Math.PI * 2)) * 0.07;
        q.setFromAxisAngle(up, e.yaw);
        m4.compose(v.set(e.x, high(e.x, e.z) + bob, e.z), q, sc.set(1 + (1 - k) * 0.5, k, 1 + (1 - k) * 0.5));
        bodies.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
        const f = e.flash > 0 ? 1 : 0;
        bodies.setColorAt(i, col.copy(cBody).lerp(cFlash, f)); heads.setColorAt(i, col.copy(cHead).lerp(cFlash, f));
        i++;
      }
      for (; i < bodies.count; i++) { bodies.setMatrixAt(i, NONE); heads.setMatrixAt(i, NONE); }
      bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
      bodies.instanceColor.needsUpdate = heads.instanceColor.needsUpdate = true;
      i = 0;
      for (const s of c.shots) {
        if (i >= SHOTS) break;
        q.setFromAxisAngle(up, Math.atan2(s.dx, s.dz));
        shots.setMatrixAt(i++, m4.compose(v.set(s.x, high(s.x, s.z) + W.height, s.z), q, sc.set(1, 1, 1)));
      }
      for (; i < SHOTS; i++) shots.setMatrixAt(i, NONE);
      shots.instanceMatrix.needsUpdate = true;
      flashLeft = Math.max(0, flashLeft - dt);
      flash.scale.setScalar(flashLeft > 0 ? 1 : 0);
      for (let b = 0; b < BURSTS; b++) {
        const B = burst[b];
        B.t = Math.min(1, B.t + dt / 0.14);
        const s = B.t >= 1 ? 0 : (0.4 + B.t * 1.6) * B.big * (1 - B.t * 0.5);
        bursts.setMatrixAt(b, s ? m4.compose(v.set(B.x, high(B.x, B.z) + W.height, B.z), q.identity(), sc.set(s, s, s)) : NONE);
      }
      bursts.instanceMatrix.needsUpdate = true;
      // the swing's arc: across in front of him while the swing lasts, brightest as the blow lands
      const k = c.swing >= 0 ? Math.min(1, c.swing / M.time) : -1;
      sweepMat.opacity = k < 0 ? 0 : 0.75 * Math.sin(Math.PI * Math.min(1, k * 1.15));
      sweep.scale.setScalar(k >= 0 ? 1 : 0);
      if (k >= 0) { sweep.position.set(p.x, high(p.x, p.z) + 1.0, p.z); sweep.rotation.y = p.yaw + (0.5 - k) * 0.9; }
    },
    // (the tests: how many of each are showing)
    get state() { return { flash: flashLeft > 0, sweep: sweep.scale.x > 0, bursts: burst.filter((b) => b.t < 1).length }; },
  };
}
