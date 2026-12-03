// A sandstorm as drawn (its rules: src/game/storm.js). Two things, both made at boot and always drawn
// (in the calm they are see-through: never hidden, so nothing is compiled when the first storm comes):
//   the HAZE - a flat sheet over the whole picture, painted by its shader with banks of blown sand that
//     roll with the wind, long wisps and thin wind lines (the "2D wind"). It is fixed to the WORLD, not
//     to the screen: walking does not drag it along. This is what hides the fight, partly.
//   the GRAINS - thousands of grains of sand, each a short streak along its flight, in a box that goes
//     with the camera. They fly among the things of the world: a rock or Roblin hides those behind it.
// All the motion is worked out on the graphics card from the storm's clock: nothing is moved here.
import * as THREE from 'three';

const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s / 0.9375; }
`;
// how strong the storm is at one place: it comes from where the wind comes from, and leaves that way first
// (along: 0 on the side the wind comes from .. 1 on the side it blows to; front: [1, -1] going, [0, 1] coming)
const LOCAL = `
uniform float k, spread; uniform vec2 front;
float localK(float along) { return clamp(k * (1.0 + spread) - spread * (front.x + front.y * clamp(along, 0.0, 1.0)), 0.0, 1.0); }
`;

const HAZE_VERT = `
varying vec2 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HAZE_FRAG = `
uniform float time, speed, gust, reach, wisps, lines, bright, most;
uniform vec2 wind, center, haze;
uniform vec3 pale, dark;
varying vec2 vW;
${NOISE}${LOCAL}
void main() {
  vec2 across = vec2(wind.y, -wind.x);
  float u = dot(vW, wind), v = dot(vW, across);
  float kl = localK(dot(vW - center, wind) / reach * 0.5 + 0.5);
  // the banks: big clouds of sand going with the wind
  float d = u - time * speed * 0.55; // (slower than the wind: heavy clouds)
  float banks = smoothstep(0.3, 0.68, fbm(vec2(d * 0.055, v * 0.12)));
  // the wisps: long and thin, faster than the banks (nearer the eye)
  float d2 = u - time * speed * 1.3;
  float w = smoothstep(0.3, 0.62, noise(vec2(d2 * 0.11, v * 1.5)) * noise(vec2(d2 * 0.27 + 7.0, v * 4.2)));
  // the wind lines: hair-thin streaks
  float l = pow(noise(vec2(d2 * 0.42 + 3.0, v * 13.0)), 6.0) * noise(vec2(d2 * 0.06, v * 0.7));
  float a = (mix(haze.x, haze.y, banks) * gust + w * wisps * (0.4 + 0.6 * banks) + l * lines * 4.0) * kl;
  vec3 c = mix(dark, pale, clamp(banks * 0.4 + w * 0.45 + l * 1.5, 0.0, 1.0)) * bright;
  gl_FragColor = vec4(c, min(a, most * kl));
}`;

const GRAIN_VERT = `
attribute vec4 corner; // x: 0 its head, 1 its tail; y: which side (-1, 1); z, w: two numbers of its own (0..1)
uniform float time, speed, streak, tall, box, flutter;
uniform vec2 wind, center, res, width;
uniform vec3 pale, dark;
varying vec4 vC;
${LOCAL}
void main() {
  float mine = corner.z, mine2 = corner.w;
  float sp = speed * (0.55 + 0.9 * mine);
  // where it is: fixed to the world and flying with the wind, wrapped into the box round the camera
  vec2 rel = mod(position.xz * box + wind * time * sp - center + box * 0.5, box) - box * 0.5;
  float y = position.y * position.y * tall - 0.2 + sin(time * (2.0 + mine2 * 3.0) + mine * 40.0) * flutter;
  vec3 head = vec3(center.x + rel.x, y, center.y + rel.y);
  vec3 tail = head - vec3(wind.x, 0.0, wind.y) * sp * streak;
  vec4 a = projectionMatrix * viewMatrix * vec4(head, 1.0), b = projectionMatrix * viewMatrix * vec4(tail, 1.0);
  vec2 along = (a.xy / a.w - b.xy / b.w) * res;
  vec2 dir = along / max(length(along), 0.001), side = vec2(-dir.y, dir.x);
  vec4 p = mix(a, b, corner.x);
  p.xy += side * corner.y * mix(width.x, width.y, mine2 * mine2) / res * p.w;
  gl_Position = p;
  // (more grains as the storm grows, each coming in softly; its tail fades out)
  float kl = localK(dot(rel, wind) / box + 0.5);
  float there = smoothstep(mine2 * 0.85, mine2 * 0.85 + 0.15, kl);
  vC = vec4(mix(dark, pale, fract(mine * 7.31)), there * (0.55 + 0.45 * fract(mine * 3.7)) * (1.0 - corner.x));
}`;
const GRAIN_FRAG = `
varying vec4 vC;
void main() { gl_FragColor = vC; }`;

// S: CONFIG.storm
export function buildStorm(S) {
  const group = new THREE.Group();
  group.name = 'storm';
  const shared = { time: { value: 0 }, k: { value: 0 }, wind: { value: new THREE.Vector2(0, 1) }, center: { value: new THREE.Vector2() }, front: { value: new THREE.Vector2(0, 1) },
    speed: { value: S.speed }, spread: { value: S.spread } };
  // ---- the haze
  const REACH = 60; // (metres the sheet goes each way from the camera's point: well past the picture)
  const hazeGeo = new THREE.PlaneGeometry(REACH * 2, REACH * 2); hazeGeo.rotateX(-Math.PI / 2);
  const hazeMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, gust: { value: 1 }, reach: { value: S.box / 2 }, haze: { value: new THREE.Vector2(S.haze[0], S.haze[1]) }, wisps: { value: S.wisps }, lines: { value: S.lines }, bright: { value: S.bright }, most: { value: S.most },
      pale: { value: new THREE.Color(S.colors.pale) }, dark: { value: new THREE.Color(S.colors.dark) } },
    vertexShader: HAZE_VERT, fragmentShader: HAZE_FRAG, transparent: true, depthTest: false, depthWrite: false,
  });
  const haze = new THREE.Mesh(hazeGeo, hazeMat);
  haze.name = 'stormHaze'; haze.frustumCulled = false; haze.renderOrder = 20; // (over everything: it is the air between the eye and the fight)
  haze.position.y = S.height;
  // ---- the grains: four corners each (a streak from its head to its tail), all one draw
  const n = S.grains, pos = new Float32Array(n * 12), corner = new Float32Array(n * 16), index = new Uint32Array(n * 6);
  let seed = 1234567; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296); // (the same grains every time)
  for (let i = 0; i < n; i++) {
    const x = rnd(), y = rnd(), z = rnd(), a = rnd(), b = rnd();
    for (let c = 0; c < 4; c++) {
      pos.set([x, y, z], (i * 4 + c) * 3);
      corner.set([c >> 1, c & 1 ? 1 : -1, a, b], (i * 4 + c) * 4);
    }
    index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
  }
  const grainGeo = new THREE.BufferGeometry();
  grainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  grainGeo.setAttribute('corner', new THREE.BufferAttribute(corner, 4));
  grainGeo.setIndex(new THREE.BufferAttribute(index, 1));
  const grainMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, streak: { value: S.streak }, tall: { value: S.tall }, box: { value: S.box }, flutter: { value: S.flutter }, res: { value: new THREE.Vector2(1280, 720) }, width: { value: new THREE.Vector2(S.width[0], S.width[1]) },
      pale: { value: new THREE.Color(S.colors.grain).multiplyScalar(S.bright) }, dark: { value: new THREE.Color(S.colors.grainDark).multiplyScalar(S.bright) } },
    vertexShader: GRAIN_VERT, fragmentShader: GRAIN_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const grains = new THREE.Mesh(grainGeo, grainMat);
  grains.name = 'stormGrains'; grains.frustumCulled = false; grains.renderOrder = 21;
  group.add(haze, grains);
  let held = -1; // (stop-motion: the step of the storm's clock now shown)

  return {
    group,
    // the picture's size in page pixels (the grains' widths are in pixels)
    setSize(w, h) { grainMat.uniforms.res.value.set(w, h); },
    // s: the storm (src/game/storm.js); x, z: the point the camera looks at; gust: gustOf() now;
    // stop: stop-motion - the sand is moved only S.stop.fps times a second and held between, like Roblin
    // (its strength and gusts step with it; where the sheet lies still goes with the camera, smoothly)
    update(s, x, z, gust = 1, stop = false) {
      const step = stop ? Math.floor(s.t * S.stop.fps + 1e-6) : -1;
      if (stop && step === held) { shared.center.value.set(x, z); haze.position.x = x; haze.position.z = z; return; }
      held = step;
      shared.time.value = stop ? step / S.stop.fps : s.t; shared.k.value = s.k;
      shared.wind.value.set(Math.sin(s.dir), Math.cos(s.dir));
      shared.center.value.set(x, z);
      if (s.phase === 'falling') shared.front.value.set(1, -1); else shared.front.value.set(0, 1);
      hazeMat.uniforms.gust.value = gust;
      haze.position.x = x; haze.position.z = z;
    },
    // (the tests: the clock the sand is drawn at)
    get time() { return shared.time.value; },
    // how strong the storm is as drawn (0..1; held with the sand): the sun dims by this
    get k() { return shared.k.value; },
    dispose() { hazeGeo.dispose(); hazeMat.dispose(); grainGeo.dispose(); grainMat.dispose(); },
  };
}
