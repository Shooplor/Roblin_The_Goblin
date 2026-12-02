// The LOOK over the finished picture, and a TRYOUT of ten mixes of it for the designer to choose from.
//
// The designer chose SCORCHED from the first ten looks (2026-12-02, V0.0.0.16: "lets start with 7 - This will
// be our starting point"): the air shimmers with heat, more further off (up the picture); the light bleached
// and orange, the shadows teal, a glare from the sun's corner. It is the game's look now (look 0). Then:
// "try adding a very light toon shader to this, and something else with pencil, but very subtle ... 10 more
// choices which will be a mix of 7 with something completely new". So V goes through ten mixes, each
// Scorched PLUS one thing (Shift+V: back; after the last comes Scorched alone). Their names:
// CONFIG.render.looks.names. The nine other first looks are gone.
//
// ONE pass and ONE shader for all of them (the look is a number given to it), always drawn, so going from
// one to the next never makes a shader (no hitch). It works on the final picture (after the bloom and the
// tone mapping), so everything drawn is in it; the menus are HTML on top and stay as they are.
// (look -1: the picture handed on untouched - the tests', to compare.)
//
// Sizes inside are in pixels of a picture 720 high (u: one such pixel), so a look is the same on any screen.
// What flickers (grain, the exposure of 9) changes CONFIG.render.looks.fps times a second: stop-motion, like
// Roblin. Every number in the mixes is the programmer's first guess: they are to be chosen, then tuned.
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const LooksShader = {
  uniforms: {
    tDiffuse: { value: null },
    res: { value: new THREE.Vector2(1, 1) }, // the picture's size in its own pixels
    time: { value: 0 },                      // seconds
    fps: { value: 12 },                      // how often what flickers changes
    look: { value: 0 },                      // 0: Scorched alone; 1..10: Scorched and one more thing; -1: nothing
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform vec2 res;
    uniform float time, fps;
    uniform int look;
    varying vec2 vUv;

    vec2 heat; // (the heat's shimmer: how far this dot of the picture is pushed aside, for every reading of it)
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p) { return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.1 + 3.7) + 0.15 * vnoise(p * 4.3 + 9.1); }
    float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
    vec3 tex(vec2 uv) { return texture2D(tDiffuse, clamp(uv + heat, 0.0, 1.0)).rgb; }
    vec3 sat(vec3 c, float k) { return mix(vec3(lum(c)), c, k); }
    vec3 contrast(vec3 c, float k) { return (c - 0.5) * k + 0.5; }
    // darker towards the corners (k: how much at the very corner)
    float vig(vec2 uv, float k) { vec2 d = uv - 0.5; return 1.0 - k * 2.0 * dot(d, d); }
    // how strong an edge is here (brightness against its neighbours w pixels off)
    float edge(vec2 uv, float w) {
      vec2 p = w / res;
      float a = lum(tex(uv + p * vec2(-1.0, 1.0))), b = lum(tex(uv + p * vec2(0.0, 1.0))), c = lum(tex(uv + p * vec2(1.0, 1.0)));
      float d = lum(tex(uv + p * vec2(-1.0, 0.0))), f = lum(tex(uv + p * vec2(1.0, 0.0)));
      float g = lum(tex(uv + p * vec2(-1.0, -1.0))), h = lum(tex(uv + p * vec2(0.0, -1.0))), i = lum(tex(uv + p * vec2(1.0, -1.0)));
      return length(vec2((c + 2.0 * f + i) - (a + 2.0 * d + g), (a + 2.0 * b + c) - (g + 2.0 * h + i)));
    }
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
    // a light TOON shade (k: how much): the shading gathered into soft steps, a thin dark line round shapes
    vec3 toon(vec3 c, vec2 uv, float u, float k) {
      float l = lum(c), q = l * 5.0, qs = (floor(q) + smoothstep(0.3, 0.7, fract(q))) / 5.0;
      c *= mix(1.0, qs / max(l, 0.02), 0.42 * k);
      float e = smoothstep(0.16, 0.5, edge(uv, 1.1 * u));
      return mix(c, c * vec3(0.3, 0.16, 0.14), e * 0.6 * k);
    }
    // a little PENCIL (k: how much): graphite lines in the shade, crossing where it is darkest, a wavering
    // drawn line round shapes, the paper's tooth
    vec3 pencil(vec3 c, vec2 uv, vec2 px, float u, float k) {
      float l = smoothstep(0.05, 0.6, lum(c));
      float wob = 2.0 * vnoise(px / 28.0);
      float s1 = 0.5 + 0.5 * sin((px.x + px.y) * 0.85 + wob), s2 = 0.5 + 0.5 * sin((px.x - px.y) * 0.85 - wob);
      float h = max(smoothstep(0.0, 0.3, (0.55 - l) * 2.0 - s1), smoothstep(0.0, 0.3, (0.3 - l) * 3.2 - s2));
      vec2 wav = (vec2(vnoise(px / 9.0), vnoise(px / 9.0 + 40.0)) - 0.5) * 2.4 * u / res;
      float e = smoothstep(0.14, 0.45, edge(uv + wav, 1.0 * u));
      float tooth = 0.7 + 0.6 * vnoise(px / 1.3);
      vec3 lead = c * 0.35 + vec3(0.05, 0.05, 0.07);
      c = mix(c, lead, clamp(h * 0.3 + e * 0.5, 0.0, 1.0) * tooth * k);
      return c * (1.0 - 0.05 * k * (vnoise(px / 1.6 + 7.0) - 0.5) * 2.0);
    }

    void main() {
      vec2 uv = vUv;
      heat = vec2(0.0);
      if (look < 0) { gl_FragColor = vec4(tex(uv), 1.0); return; }
      float u = res.y / 720.0;            // one pixel of a picture 720 high
      vec2 px = vUv * res / u;            // where this is, in those pixels
      float tick = floor(time * fps);     // the stop-motion clock
      // ---- SCORCHED, under every look: the air shimmers, more further off (up the picture)
      float far = 0.35 + 0.65 * uv.y;
      heat = (vec2(vnoise(vec2(px.x / 22.0, px.y / 9.0 - time * 5.0)), vnoise(vec2(px.x / 18.0 + 9.0, px.y / 11.0 - time * 4.0))) - 0.5) * far * 2.6 * u / res;
      vec3 c = tex(uv);
      float dark = 0.4; // (how dark the corners get)

      if (look == 1) {
        // ---- 1 + LIGHT TOON
        c = toon(scorch(c), uv, u, 1.0);
      } else if (look == 2) {
        // ---- 2 + PENCIL
        c = pencil(scorch(c), uv, px, u, 1.0);
      } else if (look == 3) {
        // ---- 3 + TOON AND PENCIL, each a little less
        c = pencil(toon(scorch(c), uv, u, 0.8), uv, px, u, 0.8);
      } else if (look == 4) {
        // ---- 4 + WATERCOLOUR: the colours run a little into each other, the paint gathers darker at the
        // edges of shapes, grains in the washes, the paper shows in the lights
        vec2 run = (vec2(fbm(px / 14.0), fbm(px / 14.0 + 20.0)) - 0.5) * 5.0 * u / res;
        c = scorch(disc(uv + run, 1.7 * u));
        float l = lum(c);
        c *= 1.0 - 0.3 * smoothstep(0.08, 0.4, edge(uv + run, 2.0 * u));
        c *= 0.9 + 0.2 * fbm(px / 5.0);
        c = mix(c, vec3(0.99, 0.94, 0.84), 0.16 * smoothstep(0.35, 0.9, l));
        c *= 0.97 + 0.06 * vnoise(px / 1.4);
      } else if (look == 5) {
        // ---- 5 + FILM: grain, a red glow round what is bright (halation), the frame weaving a hair
        vec2 weave = (vec2(hash(vec2(tick, 1.0)), hash(vec2(tick, 2.0))) - 0.5) * 0.9 * u / res;
        c = scorch(tex(uv + weave));
        vec3 glow = max(scorch(disc(uv + weave, 11.0 * u)) - 0.55, 0.0);
        c += lum(glow) * vec3(1.3, 0.35, 0.12);
        float l = lum(c);
        c += (hash(floor(px / 1.3) + tick * 17.0) - 0.5) * 0.11 * (1.0 - 0.6 * l);
        c = contrast(c, 1.05); dark = 0.6;
      } else if (look == 6) {
        // ---- 6 + SUN SHAFTS AND DUST: beams of light from the sun's corner, slowly turning, and motes of
        // dust that drift and catch the light
        c = scorch(c);
        vec2 d = (uv - vec2(-0.05, 1.05)) * vec2(res.x / res.y, 1.0);
        float a = atan(d.y, d.x), r = length(d);
        float beams = smoothstep(0.45, 0.8, fbm(vec2(a * 9.0 + time * 0.03, 1.0))) * (1.0 - smoothstep(0.2, 1.6, r));
        c += vec3(1.0, 0.74, 0.42) * beams * 0.3;
        vec2 g = (px + vec2(time * 9.0, -time * 4.0)) / 34.0, cell = floor(g);
        vec2 at = cell + 0.15 + 0.7 * vec2(hash(cell), hash(cell + 9.0));
        float mote = (1.0 - smoothstep(0.0, 0.07, length(g - at))) * step(0.6, hash(cell + 3.0));
        mote *= 0.5 + 0.5 * sin(time * 2.0 + hash(cell + 5.0) * 6.28);
        c += vec3(1.0, 0.85, 0.6) * mote * (0.4 + 0.6 * beams);
      } else if (look == 7) {
        // ---- 7 + SUN-BLIND: the light spills softly out of everything bright, as on eyes narrowed in the sun
        c = scorch(c);
        vec3 glow = max(scorch(disc(uv, 16.0 * u)) - 0.3, 0.0) + max(scorch(disc(uv, 6.0 * u)) - 0.4, 0.0);
        c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - clamp(glow * 0.55, 0.0, 1.0));
        c = mix(c, vec3(1.0, 0.86, 0.66), 0.05);
      } else if (look == 8) {
        // ---- 8 + COLOUR INK: lines round shapes in a darker ink of the shape's own colour (never black),
        // and printed dots only where there is shade
        c = scorch(c);
        float l = lum(c), e = smoothstep(0.16, 0.5, edge(uv, 1.2 * u));
        c = mix(c, sat(c, 1.7) * 0.32, e * 0.75);
        float an = 0.6; mat2 rot = mat2(cos(an), -sin(an), sin(an), cos(an));
        vec2 g = rot * px / 4.5;
        float rad = sqrt(1.0 - smoothstep(0.02, 0.36, l)) * 0.55;
        c = mix(c, sat(c, 1.5) * 0.45, (1.0 - smoothstep(rad - 0.1, rad + 0.1, length(fract(g) - 0.5))) * 0.55);
      } else if (look == 9) {
        // ---- 9 + TABLETOP: a stop-motion film of miniatures - only a band across the middle is sharp, the
        // light of each picture a hair different from the last
        c = scorch(disc(uv, smoothstep(0.12, 0.5, abs(uv.y - 0.47)) * 5.5 * u));
        c = sat(c, 1.18) * (1.0 + (hash(vec2(tick, 4.0)) - 0.5) * 0.05);
        dark = 0.6;
      } else if (look == 10) {
        // ---- 10 + CHISELLED: every bump and edge cut sharper, lit from the sun's side as if carved
        vec3 soft = disc(uv, 3.2 * u);
        vec2 sun = normalize(vec2(-1.0, 1.0)) * 1.6 * u / res;
        float relief = lum(tex(uv + sun)) - lum(tex(uv - sun));
        c = scorch(c + (c - soft) * 1.1 + relief * 0.9);
      } else {
        c = scorch(c); // ---- 0 SCORCHED alone
      }
      // ---- SCORCHED, over every look: a glare from the sun's corner, the corners of the picture darker
      c += vec3(1.0, 0.72, 0.4) * 0.3 * pow(max(0.0, 1.0 - length((uv - vec2(0.0, 1.0)) * vec2(0.8, 1.0))), 2.5);
      c *= vig(uv, dark);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

// names: CONFIG.render.looks.names (the first is Scorched alone); fps: how often what flickers changes
export function createLooksPass({ names, fps, on = 0 }) {
  const pass = new ShaderPass(LooksShader);
  pass.uniforms.fps.value = fps;
  const count = names.length;
  pass.setSize = (w, h) => pass.uniforms.res.value.set(w, h);
  // which look is on: 0 Scorched alone, 1..count-1 a mix (-1: nothing, the tests')
  pass.look = () => pass.uniforms.look.value;
  pass.setLook = (n) => { pass.uniforms.look.value = n < 0 ? -1 : Math.round(n) % count; return pass.look(); };
  pass.step = (by = 1) => pass.setLook((Math.max(0, pass.look()) + by + count) % count);
  pass.setLook(on);
  return pass;
}
