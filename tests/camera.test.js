// The camera (src/game/camera.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCamera, cameraPose, screenAxes, followCamera } from '../src/game/camera.js';

const C = { yaw: 45, pitch: 45, distance: 20, follow: 5 };
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;

test('cameraPose_45Degrees_eyeAsHighAsItIsFarBack', () => {
  const { eye, target } = cameraPose(createCamera(C, [3, -2]), C);
  assert.deepEqual(target, [3, 0, -2]);
  const back = Math.hypot(eye[0] - 3, eye[2] + 2);
  assert.ok(near(back, eye[1]), 'at 45 degrees down the eye is as high as it is far back');
  assert.ok(near(Math.hypot(back, eye[1]), C.distance), 'and C.distance from what it looks at');
});

test('cameraPose_yawZero_looksAlongMinusZ', () => {
  const { eye } = cameraPose(createCamera(C), { ...C, yaw: 0 });
  assert.ok(near(eye[0], 0) && eye[2] > 0, 'the eye stands on +z, looking towards -z');
});

test('screenAxes_anyYaw_unitAndSquareToEachOther', () => {
  for (const yaw of [0, 30, 45, 90, 200]) {
    const { up, right } = screenAxes({ ...C, yaw });
    assert.ok(near(Math.hypot(...up), 1) && near(Math.hypot(...right), 1));
    assert.ok(near(up[0] * right[0] + up[1] * right[1], 0));
  }
});

test('screenAxes_up_pointsAwayFromTheEye', () => {
  const cam = createCamera(C), { eye } = cameraPose(cam, C), { up } = screenAxes(C);
  // (a step up the screen goes further from the eye along the floor)
  assert.ok(Math.hypot(up[0] - eye[0], up[1] - eye[2]) > Math.hypot(eye[0], eye[2]));
});

test('followCamera_overTime_reachesThePlayerWithoutOvershoot', () => {
  const cam = createCamera(C, [0, 0]);
  let lastGap = 10;
  for (let i = 0; i < 300; i++) {
    followCamera(cam, [10, 0], C, 1 / 60);
    const gap = 10 - cam.x;
    assert.ok(gap >= 0 && gap <= lastGap, 'it only ever comes closer');
    lastGap = gap;
  }
  assert.ok(lastGap < 0.01);
});

test('followCamera_frameRate_sameResultAtAnyStep', () => {
  const a = createCamera(C, [0, 0]), b = createCamera(C, [0, 0]);
  for (let i = 0; i < 30; i++) followCamera(a, [4, 2], C, 1 / 30);
  for (let i = 0; i < 120; i++) followCamera(b, [4, 2], C, 1 / 120);
  assert.ok(near(a.x, b.x, 1e-6) && near(a.z, b.z, 1e-6));
});
