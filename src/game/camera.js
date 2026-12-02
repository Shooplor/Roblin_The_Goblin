// The camera: looking down at 45 degrees (the designer, 2026-12-02: "a 45 degrees camera twin stick
// shooter"), standing still over the whole map (the designer, 2026-12-02: frameMap). It can also follow
// the player softly (followCamera: C.still false). No DOM, no three.js: pure numbers, tested
// (tests/camera.test.js); main.js puts them on the three.js camera.
//   cam: { x, z } - the point on the floor it looks at; d - its distance from that point (m)
//   C: CONFIG.camera { yaw, pitch, still, around, headroom, distance, follow }
import { DEG, damp } from '../core/math.js';

export function createCamera(C, at = [0, 0]) {
  return { x: at[0], z: at[1], d: C.distance, kx: 0, kz: 0 };
}

// A jolt: the picture thrown m metres along the floor direction [dx, dz] at once (a shot's kick - the
// designer, V0.0.0.6), coming back in settleCamera. cam.kx, kz: how far off it is now; jolts add up, but
// never further than C.kickMost. It moves only where the camera stands, not the point it follows.
export function kickCamera(cam, dx, dz, m, C) {
  let kx = (cam.kx ?? 0) + dx * m, kz = (cam.kz ?? 0) + dz * m;
  const far = Math.hypot(kx, kz);
  if (far > C.kickMost) { kx *= C.kickMost / far; kz *= C.kickMost / far; }
  cam.kx = kx; cam.kz = kz;
}
export function settleCamera(cam, C, dt) {
  const k = 1 - damp(C.kickStop, dt);
  cam.kx = (cam.kx ?? 0) * k; cam.kz = (cam.kz ?? 0) * k;
}

// Where the eye is and what it looks at: { eye: [x, y, z], target: [x, y, z] }.
// yaw 0 looks along -z (up the screen is -z); yaw 45 looks across the floor's corner.
export function cameraPose(cam, C) {
  const yaw = C.yaw * DEG, pitch = C.pitch * DEG;
  const back = Math.cos(pitch) * cam.d, up = Math.sin(pitch) * cam.d;
  // (the eye stands behind the target: opposite the way the camera looks along the floor)
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), x = cam.x + (cam.kx ?? 0), z = cam.z + (cam.kz ?? 0); // (with a jolt, if one is on)
  return { eye: [x - fx * back, up, z - fz * back], target: [x, 0, z] };
}

// The screen's directions on the floor, for moving and aiming along the picture: up the screen and
// right on it (unit vectors [x, z]) - so W always goes up the picture, whatever the yaw.
export function screenAxes(C) {
  const yaw = C.yaw * DEG;
  return { up: [-Math.sin(yaw), -Math.cos(yaw)], right: [Math.cos(yaw), -Math.sin(yaw)] };
}

// Where a point of the world [x, y, z] falls on the picture: [right, up], each -1..1 inside it (and
// Infinity for a point behind the eye). fov: the lens, degrees top to bottom; aspect: width / height.
export function onPicture(cam, C, fov, aspect, p) {
  const { eye } = cameraPose(cam, C), yaw = C.yaw * DEG, pitch = C.pitch * DEG;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
  const depth = v[0] * fx * cp - v[1] * sp + v[2] * fz * cp;
  if (depth < 1e-3) return [Infinity, Infinity];
  const t = Math.tan((fov * DEG) / 2);
  return [(v[0] * Math.cos(yaw) - v[2] * Math.sin(yaw)) / (depth * t * aspect), (v[0] * fx * sp + v[1] * cp + v[2] * fz * sp) / (depth * t)];
}

// The camera that STANDS STILL over the whole map (the designer, 2026-12-02): the nearest it can stand
// with all of the map in the picture, whatever the window's shape. size: [x, z] metres of the map (its
// middle at 0, 0); C.around: metres round the map kept in the picture too; C.headroom: how tall a thing
// standing on the far edge may be and still show whole (m). Returns a cam { x, z, d }: it looks a little
// off the map's middle, because the near half of the map is drawn bigger than the far half.
export function frameMap(C, size, fov, aspect) {
  const hx = size[0] / 2 + C.around, hz = size[1] / 2 + C.around, pts = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const y of [0, C.headroom]) pts.push([a * hx, y, b * hz]);
  const { up } = screenAxes(C), reach = Math.hypot(hx, hz);
  // from d metres, looking s metres up the picture from the middle: how far the map reaches down, up and sideways
  const span = (d, s) => {
    const cam = { x: up[0] * s, z: up[1] * s, d };
    let lo = Infinity, hi = -Infinity, wide = 0;
    for (const p of pts) { const [x, y] = onPicture(cam, C, fov, aspect, p); lo = Math.min(lo, y); hi = Math.max(hi, y); wide = Math.max(wide, Math.abs(x)); }
    return { lo, hi, wide };
  };
  // (halving: the s that leaves as much room above the map as below it)
  const level = (d) => {
    let a = -reach, b = reach;
    for (let i = 0; i < 32; i++) { const s = (a + b) / 2, { lo, hi } = span(d, s); if (lo + hi > 0) a = s; else b = s; }
    return (a + b) / 2;
  };
  // (halving again: the nearest d from which it all fits)
  let near = 1, far = reach * 40;
  for (let i = 0; i < 40; i++) {
    const d = (near + far) / 2, { lo, hi, wide } = span(d, level(d));
    if (lo >= -1 && hi <= 1 && wide <= 1) far = d; else near = d;
  }
  const s = level(far);
  return { x: up[0] * s, z: up[1] * s, d: far };
}

// The camera moved a step towards the point it should look at, eased (C.follow: how quickly), dt in
// seconds; its distance eased to C.distance the same way.
export function followCamera(cam, at, C, dt) {
  const k = damp(C.follow, dt);
  cam.x += (at[0] - cam.x) * k; cam.z += (at[1] - cam.z) * k; cam.d += (C.distance - cam.d) * k;
  return cam;
}
