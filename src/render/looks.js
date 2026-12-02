// The LOOKS: ten shader effects over the finished picture, a TRYOUT for the designer to choose from
// (2026-12-02: "add 10 different shader effects that would fit our game on the V keyboard key so that I can
// toggle through all of them ... the best will get mixed up together"). V goes to the next, Shift+V back;
// 0 is the picture as it was. Their names: CONFIG.render.looks.names.
//
// ONE pass and ONE shader for all of them (the look is a number given to it), always drawn - with look 0 it
// hands the picture on untouched - so going from one look to the next never makes a shader (no hitch).
// It works on the final picture (after the bloom and the tone mapping), so everything drawn is in it; the
// menus are HTML on top and stay as they are.
//
// Sizes inside are in pixels of a picture 720 high (u: one such pixel), so a look is the same on any screen.
// What flickers (grain, scratches) changes CONFIG.render.looks.fps times a second: stop-motion, like Roblin.
// Every number in the shader is the programmer's first guess: the looks are to be chosen, then tuned and mixed.
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const LooksShader = {
  uniforms: {
    tDiffuse: { value: null },
    res: { value: new THREE.Vector2(1, 1) }, // the picture's size in its own pixels
    time: { value: 0 },                      // seconds
    fps: { value: 12 },                      // how often what flickers changes
    look: { value: 0 },                      // 0: none; 1..10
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

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p) { return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.1 + 3.7) + 0.15 * vnoise(p * 4.3 + 9.1); }
    float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
    vec3 tex(vec2 uv) { return texture2D(tDiffuse, clamp(uv, 0.0, 1.0)).rgb; }
    vec3 sat(vec3 c, float k) { return mix(vec3(lum(c)), c, k); }
    vec3 contrast(vec3 c, float k) { return (c - 0.5) * k + 0.5; }
    // how green a colour is (0..1): Roblin's skin and his plasma - what some looks keep in colour
    float green(vec3 c) { return smoothstep(0.03, 0.16, c.g - max(c.r, c.b)); }
    // darker towards the corners (k: how much at the very corner)
    float vig(vec2 uv, float k) { vec2 d = uv - 0.5; return 1.0 - k * 2.0 * dot(d, d); }
    float bayer4(vec2 p) {
      int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0));
      float m[16] = float[](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
      return (m[x + y * 4] + 0.5) / 16.0;
    }
    // how strong an edge is here (brightness against its neighbours w pixels off)
    float edge(vec2 uv, float w) {
      vec2 p = w / res;
      float a = lum(tex(uv + p * vec2(-1.0, 1.0))), b = lum(tex(uv + p * vec2(0.0, 1.0))), c = lum(tex(uv + p * vec2(1.0, 1.0)));
      float d = lum(tex(uv + p * vec2(-1.0, 0.0))), f = lum(tex(uv + p * vec2(1.0, 0.0)));
      float g = lum(tex(uv + p * vec2(-1.0, -1.0))), h = lum(tex(uv + p * vec2(0.0, -1.0))), i = lum(tex(uv + p * vec2(1.0, -1.0)));
      return length(vec2((c + 2.0 * f + i) - (a + 2.0 * d + g), (a + 2.0 * b + c) - (g + 2.0 * h + i)));
    }

    void main() {
      vec2 uv = vUv;
      float u = res.y / 720.0;            // one pixel of a picture 720 high
      vec2 px = vUv * res / u;            // where this is, in those pixels
      float tick = floor(time * fps);     // the stop-motion clock
      vec3 c = tex(uv);

      if (look == 1) {
        // ---- 1 GRIMDARK: the colour drained but for the greens (him, his plasma), hard contrast, cold
        // shadows, heavy dark corners, coarse grain
        float keep = green(c);
        c = contrast(c, 1.28) - 0.03;
        c = mix(sat(c, 0.38), sat(c, 1.25), keep);
        float l = lum(c);
        c *= mix(vec3(0.82, 0.93, 1.08), vec3(1.08, 1.0, 0.9), smoothstep(0.0, 0.7, l));
        c += (hash(floor(px / 1.5) + tick * 17.0) - 0.5) * 0.09;
        c *= vig(uv, 0.75);
      } else if (look == 2) {
        // ---- 2 OLD PC GAME: big pixels and few colours, dithered, as on a 1996 screen
        vec2 grid = floor(vec2(res.x / res.y, 1.0) * 270.0), cell = floor(vUv * grid);
        c = tex((cell + 0.5) / grid);
        c = contrast(pow(max(c, 0.0), vec3(1.12)), 1.12);
        c = floor(c * 5.0 + bayer4(cell)) / 5.0;
        c *= vig(uv, 0.3);
      } else if (look == 3) {
        // ---- 3 DIRTY LENS: seen through scratched, dusty glass - colours split at the edges, smudges and
        // specks that catch the light, scratches that come and go, a yellowed tint
        vec2 d = uv - 0.5;
        vec2 off = d * dot(d, d) * 0.035;
        c = vec3(tex(uv + off).r, c.g, tex(uv - off).b);
        float l = lum(c);
        float smudge = smoothstep(0.52, 0.8, fbm(px / 150.0 + 4.0));
        float speck = smoothstep(0.86, 0.93, vnoise(px / 7.0 + 30.0)) * smoothstep(0.45, 0.7, fbm(px / 90.0));
        c = mix(c, c * 0.72 + vec3(0.16, 0.12, 0.08) * (0.4 + l), smudge * 0.55);
        c = mix(c, c * 0.45 + vec3(0.3, 0.24, 0.17) * l, speck * 0.8);
        // (scratches: thin, nearly upright lines, a new handful each step)
        for (int i = 0; i < 3; i++) {
          float fi = float(i), x0 = hash(vec2(tick, fi)), lean = (hash(vec2(fi, tick)) - 0.5) * 0.08;
          float on = step(0.55, hash(vec2(tick + 3.0, fi * 7.0)));
          float line = 1.0 - smoothstep(0.0, 0.0013, abs(uv.x - x0 - lean * uv.y));
          c += on * line * 0.22 * step(hash(vec2(floor(uv.y * 14.0), tick + fi)), 0.6);
        }
        c *= vec3(1.06, 1.0, 0.86);
        c += (hash(px + tick * 31.0) - 0.5) * 0.07;
        c *= vig(uv, 0.95) * (0.93 + 0.07 * fbm(px / 260.0 + 11.0));
      } else if (look == 4) {
        // ---- 4 INK AND COLOUR: a comic - black lines round every shape, the shading in a few flat steps
        float l = lum(c), q = (floor(l * 5.0) + 0.6) / 5.0;
        c = sat(c * q / max(l, 0.02), 1.3);
        float e = smoothstep(0.22, 0.5, edge(uv, 1.3 * u));
        c = mix(c, vec3(0.05, 0.03, 0.04), e);
      } else if (look == 5) {
        // ---- 5 PULP PRINT: cheap colour printing - flat inks on yellowed paper, the shade made of black dots
        float a = 0.6, size = 6.0;
        mat2 rot = mat2(cos(a), -sin(a), sin(a), cos(a));
        vec2 g = rot * px / size, cell = floor(g) + 0.5;
        vec3 cc = tex((transpose(rot) * cell * size) * u / res);
        float l = lum(cc);
        vec3 flatc = sat(cc / max(max(cc.r, max(cc.g, cc.b)), 0.05), 0.9);
        vec3 paper = vec3(0.93, 0.87, 0.74);
        vec3 inked = paper * mix(vec3(1.0), flatc, 0.8) * (0.72 + 0.28 * smoothstep(0.1, 0.6, l));
        float r = sqrt(1.0 - smoothstep(0.03, 0.52, l)) * 0.66; // (the darker, the bigger the dot)
        float dotk = 1.0 - smoothstep(r - 0.08, r + 0.08, length(g - cell));
        c = mix(inked, vec3(0.1, 0.07, 0.07), dotk);
        c *= 0.95 + 0.05 * vnoise(px / 2.0);
      } else if (look == 6) {
        // ---- 6 OIL PAINT: every patch takes the colour of its calmest side, so shapes become brush dabs
        // with clean edges (a Kuwahara filter), a canvas weave over it
        vec3 best = c; float least = 1e9;
        for (int k = 0; k < 4; k++) {
          vec2 dir = vec2(k == 0 || k == 3 ? -1.0 : 1.0, k < 2 ? -1.0 : 1.0);
          vec3 m = vec3(0.0), s = vec3(0.0);
          for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
            vec3 v = tex(uv + dir * vec2(float(i), float(j)) * 1.6 * u / res);
            m += v; s += v * v;
          }
          m /= 16.0; s = abs(s / 16.0 - m * m);
          float var = s.r + s.g + s.b;
          if (var < least) { least = var; best = m; }
        }
        c = sat(contrast(best, 1.08), 1.3);
        c *= 0.94 + 0.06 * sin(px.x * 2.1) * sin(px.y * 2.1) + 0.04 * (vnoise(px / 3.0) - 0.5);
      } else if (look == 7) {
        // ---- 7 SCORCHED: the air shimmers with heat, more further off (up the picture); the light bleached
        // and orange, the shadows teal, a glare from the sun's corner
        float far = 0.35 + 0.65 * uv.y;
        vec2 w = vec2(vnoise(vec2(px.x / 22.0, px.y / 9.0 - time * 5.0)), vnoise(vec2(px.x / 18.0 + 9.0, px.y / 11.0 - time * 4.0))) - 0.5;
        c = tex(uv + w * far * 2.6 * u / res);
        float l = lum(c);
        c = mix(c * vec3(0.8, 1.0, 1.05), c * vec3(1.2, 1.02, 0.74), smoothstep(0.05, 0.6, l));
        c += smoothstep(0.55, 1.0, l) * vec3(0.3, 0.2, 0.08);
        c = contrast(c, 1.1);
        c += vec3(1.0, 0.72, 0.4) * 0.3 * pow(max(0.0, 1.0 - length((uv - vec2(0.0, 1.0)) * vec2(0.8, 1.0))), 2.5);
        c *= vig(uv, 0.4);
      } else if (look == 8) {
        // ---- 8 BATTLEFIELD MONITOR: watched on an old tube screen - bulged glass, lines, colours bleeding
        // sideways, a bar rolling down, rows that tear now and then
        vec2 cc = uv * 2.0 - 1.0;
        cc *= 1.0 + 0.07 * vec2(cc.y * cc.y, cc.x * cc.x);
        vec2 U = cc * 0.5 + 0.5;
        if (U.x < 0.0 || U.x > 1.0 || U.y < 0.0 || U.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
        float band = floor(U.y * 40.0);
        U.x += step(0.93, hash(vec2(band, tick))) * (hash(vec2(tick, band)) - 0.5) * 0.02;
        float b = 2.2 * u / res.x;
        c = vec3(tex(U + vec2(b, 0.0)).r, (tex(U).g + tex(U - vec2(b * 0.5, 0.0)).g) * 0.5, tex(U - vec2(b, 0.0)).b);
        c = sat(c, 0.8) * vec3(0.9, 1.06, 0.92) * 1.12;
        c *= 0.8 + 0.2 * sin(U.y * 720.0 / 3.0 * 6.2832);                 // (240 lines)
        c *= 1.0 + 0.1 * smoothstep(0.9, 1.0, sin((U.y + time * 0.13) * 6.2832)); // (the rolling bar)
        c += (hash(floor(px / 2.0) + tick * 13.0) - 0.5) * 0.08;
        c *= vig(U, 1.1);
      } else if (look == 9) {
        // ---- 9 TABLETOP: a photograph of miniatures on a gaming table - only a band across the middle is
        // sharp, above and below it blurs; the paint bright
        float blur = smoothstep(0.1, 0.5, abs(uv.y - 0.47)) * 7.0 * u;
        vec3 sum = c; float n = 1.0;
        for (int i = 0; i < 20; i++) {
          float fi = float(i) + 0.5, r = sqrt(fi / 20.0), a = fi * 2.39996;
          sum += tex(uv + vec2(cos(a), sin(a)) * r * blur / res); n += 1.0;
        }
        c = sum / n;
        c = sat(contrast(c, 1.14), 1.45);
        c *= vig(uv, 0.35);
      } else if (look == 10) {
        // ---- 10 ENGRAVING: an old book's plate - rust ink on parchment, the shade drawn in lines that cross
        // where it is darkest; the greens (him, his plasma) keep their colour, as if tinted by hand
        float l = smoothstep(0.06, 0.62, lum(c)), keep = green(c);
        vec3 paper = vec3(0.86, 0.77, 0.6) * (0.94 + 0.06 * fbm(px / 40.0)), ink = vec3(0.2, 0.07, 0.05);
        float s1 = 0.5 + 0.5 * sin((px.x + px.y) * 0.75 + 1.5 * vnoise(px / 30.0));
        float s2 = 0.5 + 0.5 * sin((px.x - px.y) * 0.75);
        float s3 = 0.5 + 0.5 * sin(px.y * 1.5);
        float k = 0.0;
        k = max(k, smoothstep(0.0, 0.25, (0.72 - l) * 1.7 - s1));
        k = max(k, smoothstep(0.0, 0.25, (0.42 - l) * 2.8 - s2));
        k = max(k, smoothstep(0.0, 0.25, (0.2 - l) * 5.0 - s3));
        k = max(k, smoothstep(0.25, 0.55, edge(uv, 1.2 * u)));
        vec3 base = mix(paper, sat(c, 1.4) * 1.5 + 0.08, keep);
        c = mix(base, ink, k * (1.0 - 0.6 * keep));
        c *= vig(uv, 0.4);
      }
      gl_FragColor = vec4(look == 0 ? c : clamp(c, 0.0, 1.0), 1.0);
    }`,
};

// names: CONFIG.render.looks.names (the first is "none"); fps: how often what flickers changes
export function createLooksPass({ names, fps, on = 0 }) {
  const pass = new ShaderPass(LooksShader);
  pass.uniforms.fps.value = fps;
  const count = names.length;
  pass.setSize = (w, h) => pass.uniforms.res.value.set(w, h);
  // which look is on: 0 none, 1..count-1
  pass.look = () => pass.uniforms.look.value;
  pass.setLook = (n) => { pass.uniforms.look.value = ((Math.round(n) % count) + count) % count; return pass.look(); };
  pass.step = (by = 1) => pass.setLook(pass.look() + by);
  pass.setLook(on);
  return pass;
}
