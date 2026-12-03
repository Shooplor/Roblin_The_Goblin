// Roblin coming down to the planet (the designer, 2026-12-03: "a 3D + 2D green effect of Roblin teleporting to
// the surface"). In 3D: a beam of green light standing on the ground where he lands, rings rising up it. In 2D
// (flat pictures): a ragged flare on the ground under him and sparks drifting up. He himself grows out of the
// beam, glowing green (src/main.js sizes and tints his figure with `body()`); the green flash over the whole
// picture is src/ui/screenFx.js.
// All of it is made at boot and shrunk to nothing until it is wanted: nothing made, lit or compiled in play.
// Its pictures move in stop-motion (T.fps poses a second), like everything else. View only.
import * as THREE from 'three';

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// a picture painted dot by dot: paint(u, v) -> how solid (0..1); white, see-through
function picture(w, h, paint) {
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = (j * w + i) * 4; data[o] = data[o + 1] = data[o + 2] = 255; data[o + 3] = Math.round(255 * Math.min(1, Math.max(0, paint((i + 0.5) / w, (j + 0.5) / h)))); }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

// T: CONFIG.teleport
export function buildTeleportFx(T) {
  const group = new THREE.Group();
  group.name = 'teleport';
  const colour = new THREE.Color(T.colour).multiplyScalar(T.bright), NONE = 1e-5;
  // (laid OVER the picture, not added to it: added, its green went yellow and white in the planet's orange light)
  const glow = (map, more = {}) => new THREE.MeshBasicMaterial({ map, color: colour, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...more });

  // ---- the beam: a tube of light, streaked along its length, fading towards the sky; a thin bright core in it
  const streaks = picture(64, 128, (u, v) => { const k = Math.floor(u * 16), s = 0.35 + 0.65 * hash(k * 3.1), gap = hash(k * 7.7 + Math.floor(v * (3 + 5 * hash(k)))) > 0.25 ? 1 : 0.35; return s * gap * ss(1, 0.25, v) * (0.6 + 0.4 * ss(0, 0.06, v)); });
  streaks.wrapS = THREE.RepeatWrapping;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0), glow(streaks));
  const core = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0), glow(picture(4, 64, (u, v) => ss(1, 0.1, v)), { color: new THREE.Color(0xd8ffe0), blending: THREE.AdditiveBlending }));
  beam.name = 'teleportBeam'; core.name = 'teleportCore';
  // ---- the rings that rise up it
  const rings = Array.from({ length: T.rings }, (_, i) => { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 6, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, depthWrite: false })); r.name = 'teleportRing' + i; return r; });
  // ---- the flare on the ground (2D): a ragged ring with spikes, a soft heart
  const flare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glow(picture(128, 128, (u, v) => {
    const x = u * 2 - 1, y = v * 2 - 1, r = Math.hypot(x, y), a = (Math.atan2(y, x) + Math.PI) / (Math.PI * 2), i = Math.floor(a * 24), f = a * 24 - i, w = hash(i) * (1 - f) + hash((i + 1) % 24) * f;
    const R = 0.5 + 0.42 * w ** 3; return Math.max(ss(R, R * 0.82, r) * ss(0.22, 0.4, r), 0.7 * Math.exp(-r * r * 14)) * ss(1, 0.9, r);
  })));
  flare.name = 'teleportFlare'; flare.renderOrder = 3;
  // ---- the sparks (2D): small soft dots, one draw, turned to the eye
  const dot = picture(32, 32, (u, v) => Math.exp(-((u - 0.5) ** 2 + (v - 0.5) ** 2) * 22));
  const sparks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glow(dot), T.sparks);
  sparks.name = 'teleportSparks'; sparks.frustumCulled = false; sparks.renderOrder = 6;
  for (const m of [beam, core, flare, ...rings]) { m.frustumCulled = false; m.scale.setScalar(NONE); }
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < T.sparks; i++) sparks.setMatrixAt(i, none);
  group.add(beam, core, flare, ...rings, sparks);

  const m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  let on = false, last = -1;
  return {
    group, textures: [streaks, dot, flare.material.map, core.material.map],
    get state() { return { on, t: last }; },
    // How he himself is drawn t seconds after the beam struck: { wide, tall (times his size), glow (0..1 green) } -
    // he grows out of the beam, thin and tall at first, and the green leaves him last. Before it: nothing of him.
    body(t) {
      if (t < 0) return { wide: 0, tall: 0, glow: 1 };
      const k = Math.min(1, t / T.land), e = 1 - (1 - k) ** 3;
      return { wide: 0.12 + 0.88 * e, tall: 1 + 0.9 * (1 - e) + (k >= 1 ? 0 : 0.06 * Math.sin(k * Math.PI * 3)), glow: 1 - ss(T.land * 0.4, T.glow, t) };
    },
    // t: seconds since the beam struck (stepped to the stop-motion's poses here; < 0 or long past: nothing);
    // (x, y, z): where he lands; camera: the game's
    update(t, x, y, z, camera) {
      const end = T.glow + 0.5;
      if (t < 0 || t > end) { if (on) { for (const m of [beam, core, flare, ...rings]) m.scale.setScalar(NONE); for (let i = 0; i < T.sparks; i++) sparks.setMatrixAt(i, none); sparks.instanceMatrix.needsUpdate = true; on = false; } last = t; return; }
      on = true;
      const q = Math.floor(t * T.fps) / T.fps; last = q;
      const B = T.beam, strike = ss(0, 0.1, q), fade = 1 - ss(T.land * 0.7, T.glow, q), flick = 0.82 + 0.18 * hash(Math.floor(q * T.fps) * 1.7);
      // the beam: it stands at once, fat, then thins away
      const wide = B.radius * (0.35 + 0.65 * strike) * (0.25 + 0.75 * fade);
      beam.position.set(x, y, z); beam.scale.set(wide, B.tall, wide); beam.material.opacity = 0.9 * fade * flick; beam.rotation.y = q * 2.3;
      streaks.offset.y = -q * 1.6;
      core.position.set(x, y, z); core.scale.set(wide * 0.3, B.tall, wide * 0.3); core.material.opacity = 0.3 * fade * flick;
      // the rings: one after another, up from the ground, widening as they thin out
      rings.forEach((r, i) => {
        const u = (q - 0.08 - i * 0.16) / 0.55;
        if (u <= 0 || u >= 1) { r.scale.setScalar(NONE); return; }
        r.position.set(x, y + 0.15 + u * 2.6, z); r.scale.setScalar(B.radius * (1.15 + 0.5 * u)); r.material.opacity = (1 - u) ** 1.5;
      });
      // the flare on the ground: it bursts wide and dies
      { const u = Math.min(1, q / 0.55); flare.position.set(x, y + 0.06, z); flare.scale.setScalar(Math.max(NONE, 4.2 * (0.35 + 0.65 * ss(0, 0.5, u)))); flare.material.opacity = (1 - u) ** 1.3; flare.rotation.y = Math.floor(q * T.fps) * 0.9; }
      // the sparks: up and outwards, each on its own way
      camera.getWorldDirection(Z).negate(); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X);
      for (let i = 0; i < T.sparks; i++) {
        const born = 0.04 + 0.45 * hash(i * 2.3), life = 0.45 + 0.5 * hash(i * 5.1), u = (q - born) / life;
        if (u <= 0 || u >= 1) { sparks.setMatrixAt(i, none); continue; }
        const an = hash(i * 9.7) * Math.PI * 2, rad = B.radius * (0.4 + 0.9 * hash(i * 4.9)) * (0.6 + 0.8 * u), size = (0.07 + 0.11 * hash(i * 6.3)) * (1 - u * 0.7);
        v.set(x + Math.cos(an) * rad, y + 0.1 + (0.6 + 2.4 * hash(i * 7.9)) * u, z + Math.sin(an) * rad);
        sparks.setMatrixAt(i, m4.makeBasis(X, Y, Z).scale(new THREE.Vector3(size, size, size)).setPosition(v));
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
  };
}
