// The camera: looking down at 45 degrees, following the player softly (the designer, 2026-12-02: "a 45
// degrees camera twin stick shooter"). No DOM, no three.js: pure numbers, tested (tests/camera.test.js);
// main.js puts them on the three.js camera.
//   cam: { x, z } - the point on the floor it looks at; d - its distance from that point (m)
//   C: CONFIG.camera { yaw, pitch, distance, follow }
import { DEG, damp } from '../core/math.js';

export function createCamera(C, at = [0, 0]) {
  return { x: at[0], z: at[1], d: C.distance };
}

// Where the eye is and what it looks at: { eye: [x, y, z], target: [x, y, z] }.
// yaw 0 looks along -z (up the screen is -z); yaw 45 looks across the floor's corner.
export function cameraPose(cam, C) {
  const yaw = C.yaw * DEG, pitch = C.pitch * DEG;
  const back = Math.cos(pitch) * cam.d, up = Math.sin(pitch) * cam.d;
  // (the eye stands behind the target: opposite the way the camera looks along the floor)
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  return { eye: [cam.x - fx * back, up, cam.z - fz * back], target: [cam.x, 0, cam.z] };
}

// The screen's directions on the floor, for moving and aiming along the picture: up the screen and
// right on it (unit vectors [x, z]) - so W always goes up the picture, whatever the yaw.
export function screenAxes(C) {
  const yaw = C.yaw * DEG;
  return { up: [-Math.sin(yaw), -Math.cos(yaw)], right: [Math.cos(yaw), -Math.sin(yaw)] };
}

// The camera moved a step towards the point it should look at, eased (C.follow: how quickly), dt in
// seconds; its distance eased to C.distance the same way.
export function followCamera(cam, at, C, dt) {
  const k = damp(C.follow, dt);
  cam.x += (at[0] - cam.x) * k; cam.z += (at[1] - cam.z) * k; cam.d += (C.distance - cam.d) * k;
  return cam;
}
