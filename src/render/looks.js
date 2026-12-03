// The LOOK over the finished picture: SCORCHED, on FILM.
//
// The designer chose SCORCHED from ten first looks (2026-12-02, V0.0.0.16: "lets start with 7 - This will be our
// starting point"): the air shimmers with heat, more further off (up the picture); the light bleached and orange,
// the shadows teal, a glare from the sun's corner. Then, from ten mixes of it (V0.0.0.17): "the film one is going
// great with our scorched one maybe tone the film down a bit. Also some vignette effect in the edges of the screen
// with some chromatic abberation maybe?" (and 2026-12-03: "some old CRT scanlines ... but not too strong") So over Scorched: FILM (grain, a red glow round what is bright, the
// frame weaving a hair), the EDGES of the picture darker, and the colours coming apart towards the edges (red
// pushed outwards, blue inwards; none in the middle, where the fight is). The nine other mixes are gone.
//
// One pass, always drawn, on the final picture (after the bloom and the tone mapping), so everything drawn is in
// it; the menus are HTML on top and stay as they are. (look -1: the picture handed on untouched - the tests', to
// compare.)
//
// Sizes inside are in pixels of a picture 720 high (u: one such pixel), so the look is the same on any screen.
// The grain and the weave change CONFIG.render.looks.fps times a second: stop-motion, like Roblin. How much of
// each: CONFIG.render.looks.
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const LooksShader = {
  uniforms: {
    tDiffuse: { value: null },
    res: { value: new THREE.Vector2(1, 1) }, // the picture's size in its own pixels
    time: { value: 0 },                      // seconds
    fps: { value: 12 },                      // how often the grain and the weave change
    held: { value: 1 },                      // 1: the heat's shimmer moves in those poses too (stop-motion); 0: smoothly
    look: { value: 0 },                      // 0: the look; -1: nothing
    film: { value: new THREE.Vector3(0.06, 0.6, 0.5) }, // grain, the red glow, the weave (pixels)
    rim: { value: new THREE.Vector3(0.8, 0.25, 9) },     // how dark the corners, from how far out, the colours apart at the corner (pixels)
    crt: { value: new THREE.Vector2(3, 0.2) },          // an old screen's lines: one every so many pixels (of 720), how dark
    outdoors: { value: 1 },                  // 1: under the sun (the air shimmers, the sun glares); 0: indoors (the hub's room)
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform vec2 res;
    uniform float time, fps, outdoors, held;
    uniform int look;
    uniform vec3 film, rim;
    uniform vec2 crt;
    varying vec2 vUv;

    vec2 heat; // (the heat's shimmer: how far this dot of the picture is pushed aside, for every reading of it)
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
    vec3 tex(vec2 uv) { return texture2D(tDiffuse, clamp(uv + heat, 0.0, 1.0)).rgb; }
    vec3 contrast(vec3 c, float k) { return (c - 0.5) * k + 0.5; }
    // the picture blurred over a disc r pixels wide (16 readings)
    vec3 disc(vec2 uv, float r) {
      vec3 s = vec3(0.0);
      for (int i = 0; i < 16; i++) { float fi = float(i) + 0.5, a = fi * 2.39996; s += tex(uv + vec2(cos(a), sin(a)) * sqrt(fi / 16.0) * r / res); }
      return s / 16.0;
    }
    // SCORCHED's colours: the lights orange and bleached, the shadows teal
    vec3 scorch(vec3 c) {
      float l = lum(c);
      c = mix(c * vec3(0.8, 1.0, 1.05), c * vec3(1.2, 1.02, 0.74), smoothstep(0.05, 0.6, l));
      c += smoothstep(0.55, 1.0, l) * vec3(0.3, 0.2, 0.08);
      return contrast(c, 1.1);
    }

    void main() {
      vec2 uv = vUv;
      heat = vec2(0.0);
      if (look < 0) { gl_FragColor = vec4(tex(uv), 1.0); return; }
      float u = res.y / 720.0;            // one pixel of a picture 720 high
      vec2 px = vUv * res / u;            // where this is, in those pixels
      float tick = floor(time * fps);     // the stop-motion clock
      // ---- SCORCHED: the air shimmers, more further off (up the picture)
      float far = 0.35 + 0.65 * uv.y;
      float ht = mix(time, tick / fps, held); // (the shimmer's clock: stepped with everything else)
      heat = (vec2(vnoise(vec2(px.x / 22.0, px.y / 9.0 - ht * 5.0)), vnoise(vec2(px.x / 18.0 + 9.0, px.y / 11.0 - ht * 4.0))) - 0.5) * far * 2.6 * u / res * outdoors;
      // ---- how far out this is: 0 in the middle, 1 at the very corner
      vec2 d = uv - 0.5;
      float r = length(d) / 0.7071;
      // ---- FILM: the frame weaving a hair
      uv += (vec2(hash(vec2(tick, 1.0)), hash(vec2(tick, 2.0))) - 0.5) * film.z * u / res;
      // ---- THE EDGES: the colours come apart, red outwards and blue inwards, more the further out
      vec2 apart = d / max(length(d), 0.0001) * r * r * rim.z * u / res;
      vec3 c = scorch(vec3(tex(uv - apart).r, tex(uv).g, tex(uv + apart).b));
      // ---- FILM: a red glow round what is bright (halation), then the grain (less of it in the lights)
      vec3 glow = max(scorch(disc(uv, 11.0 * u)) - 0.55, 0.0);
      c += lum(glow) * vec3(1.3, 0.35, 0.12) * film.y;
      c += (hash(floor(px / 1.3) + tick * 17.0) - 0.5) * film.x * (1.0 - 0.6 * lum(c));
      c = contrast(c, 1.03);
      // ---- SCORCHED: a glare from the sun's corner
      c += outdoors * vec3(1.0, 0.72, 0.4) * 0.3 * pow(max(0.0, 1.0 - length((vUv - vec2(0.0, 1.0)) * vec2(0.8, 1.0))), 2.5);
      // ---- AN OLD SCREEN'S LINES: a dark line across every few rows, on the screen's own pixels (a whole number
      // of them a line, so no ripples), a little weaker over what is bright; the picture lifted to make up for it
      float every = max(2.0, floor(crt.x * u + 0.5));
      float line = 0.5 - 0.5 * cos(gl_FragCoord.y / every * 6.2832);
      c *= (1.0 + crt.y * 0.45) * (1.0 - crt.y * line * (1.0 - 0.4 * lum(clamp(c, 0.0, 1.0))));
      // ---- THE EDGES: darker, from rim.y of the way out to the corner
      c *= 1.0 - rim.x * smoothstep(rim.y, 1.0, r);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

// CONFIG.render.looks: fps, film { grain, glow, weave }, edge { dark, from, apart }, lines { every, dark }
export function createLooksPass({ fps, film, edge, lines }) {
  const pass = new ShaderPass(LooksShader);
  pass.uniforms.fps.value = fps;
  pass.uniforms.film.value.set(film.grain, film.glow, film.weave);
  pass.uniforms.rim.value.set(edge.dark, edge.from, edge.apart);
  pass.uniforms.crt.value.set(lines.every, lines.dark);
  pass.setSize = (w, h) => pass.uniforms.res.value.set(w, h);
  // 0: the look; -1: nothing (the tests', to compare)
  pass.look = () => pass.uniforms.look.value;
  // (the hub's room is indoors: no shimmering air, no sun in the corner - the same shader, a number given to it)
  pass.setOutdoors = (k) => { pass.uniforms.outdoors.value = k; };
  // (stop-motion on or off: the T key's switch)
  pass.setHeld = (on) => { pass.uniforms.held.value = on ? 1 : 0; };
  pass.setLook = (n) => { pass.uniforms.look.value = n < 0 ? -1 : 0; return pass.look(); };
  return pass;
}
