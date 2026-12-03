// Space, as drawn behind Roblin's ship on the splash (the designer, 2026-12-03: "the background of space and the
// ship floating there"): a sky that is everywhere round the camera - deep blue-violet, a band of nebula clouds
// with dark lanes, still stars of three sizes - and, if asked for, the red planet low in the picture.
// All of it is painted on the graphics card (no picture files). THE STARS TRAVEL (the designer, 2026-12-03: "some
// stars traveling in the background, so that we can make the splash screen alive"): the whole sky turns slowly
// round one axis, each of the three sizes of star at its own speed - the big near ones fastest, the clouds
// slowest - so they slide past each other as if the ship were drifting. (The passing wreckage is its own step.)
// A STUDY for now: used by tools/splash-study.html. Its numbers come in as S (see SPACE there); they go to
// CONFIG.splash.space when it goes into the game.
import * as THREE from 'three';

const NOISE = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vnoise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec3(7.1, 3.3, 5.7); a *= 0.5; } return s; }
`;

// S: { deep, high (the sky's two colours), nebulaA, nebulaB, dust (the clouds' colours), band [x, y, z] (the
//      nebula's band lies across this direction), nebula (how strong), stars (how bright), twinkle, drift: { axis [x, y, z], nebula, stars [small, smaller,
//      big] (rad a second each turns round the axis) } - none: all stands still,
//      planet: null | { at [x, y, z], radius, dark, mid, light (its ground), air (its rim), spin } , sun [x, y, z] }
export function buildSpace(S) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: {
      uTime: { value: 0 }, uDeep: { value: new THREE.Color(S.deep) }, uHigh: { value: new THREE.Color(S.high) },
      uNebA: { value: new THREE.Color(S.nebulaA) }, uNebB: { value: new THREE.Color(S.nebulaB) }, uDust: { value: new THREE.Color(S.dust) },
      uBand: { value: new THREE.Vector3(...S.band).normalize() }, uNebula: { value: S.nebula }, uStars: { value: S.stars }, uTwinkle: { value: S.twinkle },
      uAxis: { value: new THREE.Vector3(...(S.drift?.axis || [0, 1, 0])).normalize() }, uTurn: { value: new THREE.Vector4(0, 0, 0, 0) }, // (uTurn: how far the clouds and the three sizes of star have turned, rad)
    },
    // (the sky goes with the camera: only the way one looks counts)
    vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uTime, uNebula, uStars, uTwinkle; uniform vec3 uDeep, uHigh, uNebA, uNebB, uDust, uBand, uAxis; uniform vec4 uTurn;
      vec3 turn(vec3 v, float a) { float c = cos(a), s = sin(a); return v * c + cross(uAxis, v) * s + uAxis * dot(uAxis, v) * (1.0 - c); }
      ${NOISE}
      // one star in every cell of a grid laid through the sky, n cells to the sky's radius; most cells stay dark
      vec3 stars(vec3 d, float n, float seed) {
        vec3 p = d * n, c = floor(p);
        vec3 o = 0.2 + 0.6 * vec3(hash(c + seed), hash(c + seed + 11.0), hash(c + seed + 23.0));
        float h = hash(c + seed + 37.0), r = length(p - c - o);
        float tw = 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * (1.5 + 4.0 * h) + h * 40.0));
        float s = smoothstep(0.04 + 0.08 * h * h, 0.0, r) * (0.35 + 0.65 * h) * tw;
        return s * mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.82, 0.62), hash(c + seed + 51.0));
      }
      void main() {
        vec3 d0 = normalize(vDir), d = turn(d0, uTurn.x);
        vec3 col = mix(uDeep, uHigh, smoothstep(-0.7, 0.8, d0.y));
        float band = exp(-pow(dot(d, uBand) * 2.2, 2.0));
        vec3 q = d * 2.2; q += 0.6 * vec3(fbm(q + 3.0), fbm(q + 11.0), fbm(q + 19.0));
        float n1 = fbm(q * 1.3), n2 = fbm(q * 2.1 + 5.0);
        col += uNebA * smoothstep(0.40, 0.78, n1) * (0.3 + 0.7 * band) * uNebula;
        col += uNebB * smoothstep(0.46, 0.85, n2) * band * uNebula * 0.8;
        col += uDust * smoothstep(0.5, 0.9, fbm(q * 0.8 + 9.0)) * (1.0 - band) * 0.3 * uNebula;
        col *= 1.0 - 0.55 * smoothstep(0.5, 0.78, fbm(q * 3.1 + 2.0)) * band; // the dark lanes
        vec3 s = stars(turn(d0, uTurn.y), 120.0, 1.0) + 0.7 * stars(turn(d0, uTurn.z), 210.0, 7.0) + 1.3 * stars(turn(d0, uTurn.w), 52.0, 13.0);
        col += s * uStars * (1.0 + 1.5 * band);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10;

  let planet = null;
  if (S.planet) {
    const P = S.planet;
    planet = new THREE.Mesh(new THREE.SphereGeometry(P.radius, 96, 64), new THREE.ShaderMaterial({
      uniforms: { uSun: { value: new THREE.Vector3(...S.sun).normalize() }, uDark: { value: new THREE.Color(P.dark) }, uMid: { value: new THREE.Color(P.mid) }, uLight: { value: new THREE.Color(P.light) }, uAir: { value: new THREE.Color(P.air) } },
      vertexShader: /* glsl */ `varying vec3 vN, vP, vW; void main() { vP = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vN, vP, vW; uniform vec3 uSun, uDark, uMid, uLight, uAir;
        ${NOISE}
        void main() {
          vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
          vec3 p = vP * 3.0; p += 0.5 * vec3(fbm(p + 2.0), fbm(p + 9.0), fbm(p + 17.0));
          float land = fbm(p * 1.6), fine = fbm(p * 7.0 + 4.0);
          vec3 g = mix(uDark, uMid, smoothstep(0.3, 0.6, land)); g = mix(g, uLight, smoothstep(0.55, 0.8, land) * 0.7);
          g *= 0.75 + 0.5 * fine;
          g *= 1.0 - 0.45 * smoothstep(0.62, 0.7, fbm(p * 11.0 + 30.0)); // craters and scars, far too small to count
          float lit = smoothstep(-0.12, 0.5, dot(n, uSun));
          float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
          vec3 col = g * (0.012 + 1.0 * lit) + uAir * rim * (0.08 + 1.3 * lit);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    planet.position.set(...P.at); planet.rotation.set(0.3, 0, 0.2); planet.renderOrder = -9;
  }

  const D = S.drift, turned = sky.material.uniforms.uTurn.value;
  return {
    sky, planet,
    get drift() { return turned.w; }, // (the tests: how far the big stars have travelled, rad)
    // t: seconds (the stars' twinkle, the planet's slow turn)
    update(t) { sky.material.uniforms.uTime.value = t; if (D) turned.set(D.nebula * t, D.stars[0] * t, D.stars[1] * t, D.stars[2] * t); if (planet) planet.rotation.y = t * S.planet.spin; },
    dispose() { sky.geometry.dispose(); sky.material.dispose(); if (planet) { planet.geometry.dispose(); planet.material.dispose(); } },
  };
}
