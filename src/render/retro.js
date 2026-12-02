// The PS1 screen filter, on the final image (after tone mapping), so everything
// drawn is filtered; the HUD is HTML on top and stays crisp.
// On by default (CONFIG.render.ps1.on).
//
//   - CONFIG.render.ps1.lines lines, 15-bit colour with ordered dithering, scanlines
//   - chromatic aberration: red and blue split apart by whole low-res pixels,
//     a little everywhere and more towards the edges (a cheap TV lens)
//   - `blur` (cinematics: waking up, dying) drops the resolution further, so
//     blurry eyes look like a PS1 FMV instead of a smooth modern blur
//   - `glitch` (0..1, low health): in bursts, rows of the picture tear
//     sideways, the colours split further apart and noise lines flicker
//     through, like a signal breaking up (main.js sets it from your health)
//   - `fade` (0..1): to black through the dither pattern (Enabled 072 used it between districts;
//     here it could go to a mission change, or a dithered fog of war could borrow it)
//   - a short draw distance (thicker fog) and vertex snapping are set in
//     main.js / ps1.js
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { CONFIG } from '../config.js';

const P = CONFIG.render.ps1;

const RetroShader = {
  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: new THREE.Vector2(1, 1) },
    lines: { value: P.lines },
    scanlines: { value: P.scanlines ?? 0.34 },
    blur: { value: 0 },
    glitch: { value: 0 },
    fade: { value: 0 },
    time: { value: 0 },
    aberration: { value: new THREE.Vector2(P.aberration.center, P.aberration.edge) },
    // (the other looks: CONFIG.render.looks)
    bits: { value: 31 },
    curve: { value: 0 },
    vignette: { value: 0.3 },
    mono: { value: 0 },
    sepia: { value: 0 },
    grain: { value: 0 },
    // (the cinematic looks, CONFIG.render.looks: a colour grade, haze, light shafts, rain)
    gSat: { value: 1 }, gContrast: { value: 1 }, gGamma: { value: 1 },
    gLift: { value: new THREE.Vector3(0, 0, 0) }, gGain: { value: new THREE.Vector3(1, 1, 1) },
    gShadow: { value: new THREE.Vector3(1, 1, 1) }, gHigh: { value: new THREE.Vector3(1, 1, 1) }, keepRed: { value: 0 },
    hazeColor: { value: new THREE.Vector3(0.5, 0.5, 0.5) }, haze: { value: 0 },
    // (the world behind a popup, pixelated: blocks of mosaic px - the splash's popups, 2026-11-24)
    mosaic: { value: 0 },
    // (the Story won, world/victory.js: the world dimmed `dim` (0..1), and a picture drawn in front of it -
    // tFront, shown `front` (0 / 1) - that stays sharp while the world behind is in blocks)
    dim: { value: 0 }, front: { value: 0 }, tFront: { value: null },
    block: { value: 1 }, edgeFog: { value: 0 }, edgeFogColor: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform vec2 resolution;
    uniform float lines;
    uniform float scanlines;
    uniform float blur;
    uniform float glitch;
    uniform float fade;
    uniform float time;
    uniform float mosaic;
    uniform float dim;
    uniform float front;
    uniform sampler2D tFront;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    uniform vec2 aberration;
    uniform float bits;
    uniform float curve;
    uniform float vignette;
    uniform float mono;
    uniform float sepia;
    uniform float grain;
    uniform float gSat, gContrast, gGamma, keepRed, haze, block, edgeFog;
    uniform vec3 gLift, gGain, gShadow, gHigh, hazeColor, edgeFogColor;
    varying vec2 vUv;

    float bayer4(vec2 p) {
      int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0));
      int i = x + y * 4;
      float m[16] = float[](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
      return (m[i] + 0.5) / 16.0;
    }
    vec3 lowres(vec2 uv, vec2 res) { return texture2D(tDiffuse, (floor(uv * res) + 0.5) / res).rgb; }
    float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p) { return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.1 + 3.7) + 0.15 * vnoise(p * 4.3 + 9.1); }
    void main() {
      // a CRT's bulge: the picture curved, black past its edges
      vec2 U = vUv;
      if (curve > 0.0) {
        vec2 cc = U * 2.0 - 1.0;
        cc *= 1.0 + curve * vec2(cc.y * cc.y, cc.x * cc.x);
        U = cc * 0.5 + 0.5;
        if (U.x < 0.0 || U.x > 1.0 || U.y < 0.0 || U.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
      }
      float aspect = resolution.x / resolution.y;
      vec2 res = vec2(floor(lines * aspect), lines);
      if (mosaic > 1.0) res = floor(resolution / mosaic);
      // blurry eyes: fewer, bigger pixels
      vec2 bres = floor(res / (1.0 + blur));
      // chromatic aberration in low-res pixels: a base split plus more at the edges
      vec2 d = U - 0.5;
      vec2 uv = U;
      float g = 0.0;
      if (glitch > 0.0) {
        // bursts: the signal breaks up a few times a second, harder near death
        float tick = floor(time * 14.0);
        float burst = step(1.0 - (0.15 + 0.4 * glitch), hash(vec2(floor(time * 3.0), 7.0)));
        g = glitch * (0.2 + 0.8 * burst);
        // (the middle of the screen, where you aim, tears much less)
        float rim = smoothstep(0.12, 0.42, max(abs(d.x), abs(d.y)));
        // rows tear sideways in bands
        float band = floor(U.y * (8.0 + 22.0 * hash(vec2(tick, 3.0))));
        float h = hash(vec2(band, tick));
        if (h < g * 0.4) uv.x += (hash(vec2(band, tick + 1.0)) - 0.5) * 0.06 * g * (0.25 + 0.75 * rim);
        // the whole picture jolts now and then
        uv.y += (hash(vec2(tick, 11.0)) < g * 0.06 ? (hash(vec2(tick, 5.0)) - 0.5) * 0.015 : 0.0);
      }
      vec2 off = (vec2(aberration.x + g * 2.5 * (0.5 + hash(vec2(floor(time * 14.0), 2.0))), 0.0) + d * 2.0 * aberration.y * (1.0 + blur * 0.5)) / res;
      vec3 c = vec3(lowres(uv + off, bres).r, lowres(uv, bres).g, lowres(uv - off, bres).b);
      if (g > 0.0) {
        // noise lines and dropped blocks, only out at the edges (the middle,
        // where you aim, stays readable)
        float edge = smoothstep(0.36, 0.48, max(abs(d.x), abs(d.y) * 0.8));
        float row = floor(U.y * res.y);
        float tk = floor(time * 14.0);
        if (hash(vec2(row, tk)) < g * 0.012 * edge) c = vec3(hash(vec2(row + floor(U.x * res.x / 6.0), tk)));
        vec2 blk = floor(U * vec2(24.0, 14.0));
        if (hash(blk + tk) < g * 0.012 * edge) c = c.gbr * 1.3;
      }
      vec2 px = floor(vUv * res); // (the dither and the scanlines on the screen itself, not bent with a CRT's bulge: they beat into rings)
      // ---- the cinematic looks (the designer, 2026-11-23, after films and shader packs: something to
      // look at for hours - soft, atmospheric, readable). All of them off in the PS1 look.
      vec2 A = vec2(aspect, 1.0);
      // (no cloud shadows: the designer, 2026-11-25, "they look bad")
      vec3 c0 = c;
      // the grade: gamma, lift (the shadows' colour) and gain (the lights'), contrast, saturation -
      // the reds kept (keepRed) where the rest goes grey - and a tint from the shadows to the lights
      c = pow(max(c, 0.0), vec3(gGamma));
      c = c * gGain + gLift * (1.0 - c);
      c = (c - 0.5) * gContrast + 0.5;
      float lg = lum(c);
      vec3 grey = mix(vec3(lg), c, gSat);
      float red = keepRed * smoothstep(0.06, 0.25, c0.r - max(c0.g, c0.b) * 0.9);
      c = mix(grey, mix(vec3(lg), c, 1.4), red);
      c *= mix(gShadow, gHigh, smoothstep(0.0, 0.85, lg));
      // haze, thicker towards the top of the picture (further off: the camera looks down the field)
      c = mix(c, hazeColor, haze * (0.35 + 0.65 * smoothstep(0.1, 1.0, U.y)));
      // the edges of the picture lost in fog, in blocks (the eye goes to the middle, where the fight is)
      vec2 bk = (floor(vUv * res / block) + 0.5) * block / res - 0.5;
      float edge = smoothstep(0.42, 0.78, length(bk * vec2(aspect * 0.62, 1.0)));
      c = mix(c, edgeFogColor, edgeFog * floor(edge * 8.0) / 8.0);
      // night vision: green, brighter, grainy; an old film: brown and faded
      float luma = dot(c, vec3(0.3, 0.59, 0.11));
      if (mono > 0.0) c = mix(c, vec3(0.1, 1.0, 0.25) * pow(clamp(luma * 1.45, 0.0, 1.0), 1.1) + vec3(0.0, 0.04, 0.0), mono);
      if (sepia > 0.0) c = mix(c, vec3(luma * 1.07 + 0.03, luma * 0.92 + 0.02, luma * 0.72) * 1.05, sepia);
      if (grain > 0.0) c += (hash(px + fract(time * 13.0) * 97.0) - 0.5) * grain;
      // bits: shades per channel (31: the PS1's 5 bits) with ordered dithering
      c = floor(c * bits + (bayer4(px) - 0.5) + 0.5) / bits;
      // fade (0..1). In two movements, both through the dither:
      // first the colours sink - fewer and fewer shades, darker - then the picture goes out in
      // blocks of three pixels, in the dither's pattern roughened by noise, the top first.
      if (fade > 0.0) {
        float dim = clamp(fade * 1.7, 0.0, 1.0);
        float shades = mix(31.0, 2.0, dim * dim);
        c = floor(c * shades + bayer4(px)) / shades * (1.0 - 0.6 * dim);
        vec2 blk = floor(px / 3.0);
        float th = 0.5 * bayer4(blk) + 0.28 * hash(blk) + 0.22 * (1.0 - U.y);
        if (th < fade * 1.3 - 0.14) c = vec3(0.0);
      }
      // scanlines and a slight darkening towards the corners
      float row = fract(vUv.y * res.y);
      c *= row < 0.72 ? 1.0 : 1.0 - scanlines;
      // the vignette, in blocks of (block) pixels and dithered into steps (1: smooth)
      vec2 vb = block > 1.0 ? (floor(vUv * res / block) + 0.5) * block / res - 0.5 : d;
      float vg = vignette * dot(vb, vb);
      if (block > 1.0) vg = floor(vg * 10.0) / 10.0;
      c *= 1.0 - vg;
      c *= 1.0 - dim;
      // the picture in front (see-through where it is empty, its light
      // added on): in the look's own pixels, dither and scanlines, whatever blocks the world is in
      if (front > 0.0) {
        vec2 res0 = vec2(floor(lines * aspect), lines), p0 = floor(vUv * res0);
        vec4 f = texture2D(tFront, (p0 + 0.5) / res0);
        f.rgb = pow(clamp(f.rgb, 0.0, 1.0), vec3(1.0 / 2.2)); // (linear, as it was drawn, to the screen's colours)
        vec3 fc = floor(f.rgb * bits + (bayer4(p0) - 0.5) + 0.5) / bits;
        fc *= fract(vUv.y * res0.y) < 0.72 ? 1.0 : 1.0 - scanlines;
        c = c * (1.0 - f.a) + fc;
      }
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

export function createRetroPass() {
  const pass = new ShaderPass(RetroShader);
  pass.setSize = (w, h) => pass.uniforms.resolution.value.set(w, h);
  return pass;
}
