// The camera (src/game/camera.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCamera, cameraPose, screenAxes, followCamera, onPicture, frameMap, kickCamera, settleCamera } from '../src/game/camera.js';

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

// ---- the camera that stands still over the whole map
const S = { yaw: 45, pitch: 45, around: 1.5, headroom: 2.4 }, FOV = 40;
const corners = (size, C) => { const out = []; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const y of [0, C.headroom]) out.push([a * (size[0] / 2 + C.around), y, b * (size[1] / 2 + C.around)]); return out; };

test('onPicture_whatItLooksAt_isInTheMiddle', () => {
  const cam = createCamera(C, [3, -2]);
  const [x, y] = onPicture(cam, C, FOV, 16 / 9, [3, 0, -2]);
  assert.ok(near(x, 0) && near(y, 0));
  const { up, right } = screenAxes(C);
  assert.ok(onPicture(cam, C, FOV, 16 / 9, [3 + up[0], 0, -2 + up[1]])[1] > 0, 'a step up the screen is higher on the picture');
  assert.ok(onPicture(cam, C, FOV, 16 / 9, [3 + right[0], 0, -2 + right[1]])[0] > 0, 'a step right is further right');
  assert.ok(onPicture(cam, C, FOV, 16 / 9, [3, 2, -2])[1] > 0, 'higher up is higher on the picture');
});

test('frameMap_anyWindow_theWholeMapInThePicture', () => {
  for (const aspect of [16 / 9, 21 / 9, 1, 9 / 16]) for (const size of [[32, 32], [44, 44], [50, 24]]) for (const yaw of [45, 0, 20]) {
    const K = { ...S, yaw }, cam = frameMap(K, size, FOV, aspect);
    for (const p of corners(size, K)) {
      const [x, y] = onPicture(cam, K, FOV, aspect, p);
      assert.ok(Math.abs(x) <= 1 + 1e-6 && Math.abs(y) <= 1 + 1e-6, `${size} at ${aspect.toFixed(2)}, yaw ${yaw}: a corner at ${x.toFixed(3)}, ${y.toFixed(3)}`);
    }
  }
});

test('frameMap_asNearAsItCan_theMapTouchesAnEdge', () => {
  for (const aspect of [16 / 9, 1, 9 / 16]) {
    const cam = frameMap(S, [32, 32], FOV, aspect);
    let most = 0;
    for (const p of corners([32, 32], S)) { const [x, y] = onPicture(cam, S, FOV, aspect, p); most = Math.max(most, Math.abs(x), Math.abs(y)); }
    assert.ok(most > 0.995, `at ${aspect.toFixed(2)} the map fills the picture (${most.toFixed(4)})`);
  }
});

test('frameMap_aBiggerMap_standsFurtherOff', () => {
  assert.ok(frameMap(S, [44, 44], FOV, 16 / 9).d > frameMap(S, [32, 32], FOV, 16 / 9).d);
});

test('kickCamera_aJolt_movesThePictureAndComesBack', () => {
  const K = { ...C, kick: 0.14, kickMost: 0.3, kickStop: 16 }, cam = createCamera(K, [3, 4]);
  const before = cameraPose(cam, K);
  kickCamera(cam, 1, 0, K.kick, K);
  const p = cameraPose(cam, K);
  assert.ok(near(p.target[0] - before.target[0], 0.14) && near(p.eye[0] - before.eye[0], 0.14), 'eye and target go together');
  assert.ok(cam.x === 3 && cam.z === 4, 'the point it follows is not moved');
  for (let i = 0; i < 60; i++) settleCamera(cam, K, 1 / 60);
  assert.ok(Math.hypot(cam.kx, cam.kz) < 1e-4, 'back within a second');
});

test('kickCamera_manyJolts_neverPastTheMost', () => {
  const K = { ...C, kick: 0.14, kickMost: 0.3, kickStop: 16 }, cam = createCamera(K);
  for (let i = 0; i < 20; i++) kickCamera(cam, 0, 1, K.kick, K);
  assert.ok(near(Math.hypot(cam.kx, cam.kz), 0.3));
});

// ---- the camera stops at the edge rocks (heldAt)
import { heldAt, pictureOnFloor, seenPast, inOutline } from '../src/game/camera.js';
import { CONFIG } from '../src/config.js';
{
  const K = CONFIG.camera, fov = CONFIG.render.fov, size = CONFIG.arena.size, half = size[0] / 2;
  const corners = (at, aspect) => { const c = heldAt(at, K, fov, aspect, size); return pictureOnFloor(K, K.distance, fov, aspect).map((p) => [p[0] + c[0], p[1] + c[1]]); };

  test('heldAt_inTheMiddle_looksAtHim', () => {
    assert.deepEqual(heldAt([0, 0], K, fov, 16 / 9, size), [0, 0]);
    assert.deepEqual(heldAt([1.5, -1], K, fov, 16 / 9, size), [1.5, -1]);
  });

  test('heldAt_atAnEdgesMiddle_thePictureEndsAtTheRocks', () => {
    // (at the two lower edges exactly E.show past the edge; at the two upper ones a little more, so that he and
    // the wave's bar over him both fit - still in the rocks)
    for (const [at, most] of [[[half - 0.5, 0], K.edge.show], [[0, half - 0.5], K.edge.show], [[-half + 0.5, 0], CONFIG.arena.rocks.band + 1], [[0, -half + 0.5], CONFIG.arena.rocks.band + 1]]) {
      const far = Math.max(...corners(at, 16 / 9).flat().map(Math.abs));
      assert.ok(far <= half + most + 1e-6, 'no corner of the picture past the belt: ' + far.toFixed(2));
    }
  });

  test('heldAt_walkingOnToTheEdge_theCameraStopsBeforeHeDoes', () => {
    const a = heldAt([half - 6, 0], K, fov, 16 / 9, size), b = heldAt([half - 0.5, 0], K, fov, 16 / 9, size);
    assert.ok(Math.abs(b[0] - a[0]) < 5.5 - 1, 'he went 5.5 m, the camera much less');
    assert.ok(b[0] < half - 0.5 - 4, 'and it stands well short of him');
  });

  test('heldAt_everywhere_heStaysInThePicture_andItNeverJumps', () => {
    for (const aspect of [4 / 3, 16 / 9, 2.4]) {
      let last = null;
      for (let x = -half; x <= half; x += 0.5) for (let z = -half; z <= half; z += 0.5) {
        const q = corners([x, z], aspect);
        assert.ok(inOutline(x, z, q, -1), `he is in the picture with room round him at ${x}, ${z} (${aspect.toFixed(2)})`);
      }
      for (let x = -half; x <= half; x += 0.1) { const c = heldAt([x, half - 0.2], K, fov, aspect, size); if (last) assert.ok(Math.hypot(c[0] - last[0], c[1] - last[1]) < 0.25); last = c; }
    }
  });

  test('seenPast_coversWhatTheCornersShow_butNotTheWholeWorld', () => {
    const S = seenPast(K, fov, K.edge.widest, size), past = CONFIG.arena.rocks.past;
    let far = 0;
    for (const q of S) for (const p of q) far = Math.max(far, Math.abs(p[0]), Math.abs(p[1]));
    assert.ok(far > half + K.edge.show, 'in the corners the picture goes on past the belt');
    assert.ok(far <= half + past, `and the rocks behind the belt reach that far (${(far - half).toFixed(1)} m past the edge)`);
  });
}
