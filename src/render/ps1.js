// PS1 geometry quirks, switched on with the PS1 screen filter:
//  - vertex snapping: every polygon corner is snapped to the PS1's low-res
//    pixel grid (it had no sub-pixel precision), so geometry shivers and
//    jitters as you move;
//  - affine textures: textures are interpolated without perspective
//    correction (as on the PS1), so they bend and swim on big polygons.
// Done by patching every mesh material's shaders (standard, basic, lambert,
// phong) when they compile. Toggling recompiles them once (a short hitch).
import * as THREE from 'three';
import { CONFIG } from '../config.js';

const state = { on: false };
const grid = { value: new THREE.Vector2(160, 120) };
const materials = new Set();

const isMeshMat = (m) => m.isMeshStandardMaterial || m.isMeshBasicMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial;

export function installPs1() {
  const proto = THREE.Material.prototype;
  proto.onBeforeCompile = function (shader) {
    if (!isMeshMat(this)) return;
    materials.add(this);
    if (!state.on || this.userData.ps1NoSnap) return;
    shader.uniforms.ps1Grid = grid;
    const affine = CONFIG.render.ps1.affine;
    shader.vertexShader = 'uniform vec2 ps1Grid;\nvarying float vPs1W;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      // snap to the low-res pixel grid (in normalised device coordinates)
      gl_Position.xy = floor(gl_Position.xy / gl_Position.w * ps1Grid + 0.5) / ps1Grid * gl_Position.w;
      vPs1W = gl_Position.w;
      ${affine ? '#ifdef USE_MAP\n      vMapUv *= vPs1W; // undone per pixel below: affine interpolation\n      #endif' : ''}`);
    if (affine) {
      shader.fragmentShader = 'varying float vPs1W;\n' + shader.fragmentShader.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('vMapUv', '( vMapUv / vPs1W )'));
    }
  };
  proto.customProgramCacheKey = function () {
    return state.on && isMeshMat(this) && !this.userData.ps1NoSnap ? 'ps1' : '';
  };
}

// Grid size follows the PS1 filter's resolution (CONFIG.render.ps1.lines); vertexSnap > 1
// makes it coarser (more wobble).
let snapLines = CONFIG.render.ps1.lines; // (the look's lines: the corners snap to its pixels)
export function setPs1Lines(n) { snapLines = n; }
export function setPs1Resolution(width, height, pixelRatio = 1) {
  const lines = snapLines / Math.max(0.25, CONFIG.render.ps1.vertexSnap);
  grid.value.set((lines * width) / height / 2, lines / 2);
  // snapping moves each corner up to half a grid cell, so two nearby parallel
  // surfaces (floor tiles and the slab just under them) can swap places by up
  // to one cell: push underlays back by that many pixels' worth of depth slope
  snapPixels = (height * pixelRatio) / snapLines; // in framebuffer pixels (what polygon offset uses)
  applyUnderlay();
}

// Surfaces that sit just under others (the slab under the floor tiles): with
// snapping on, big triangles poke through and flicker as dark patches. A depth
// bias of one snap cell (polygon offset scales with the surface's slope, the
// same way the snap error does) keeps them underneath.
const underlays = new Set();
let snapPixels = 4.5;
export function ps1Underlay(mat) {
  underlays.add(mat);
  applyUnderlay();
  return mat;
}
function applyUnderlay() {
  for (const m of underlays) {
    m.polygonOffset = state.on;
    m.polygonOffsetFactor = Math.ceil(snapPixels) + 2;
    m.polygonOffsetUnits = 4;
  }
  for (const [m, level] of overlays) {
    m.polygonOffset = state.on;
    m.polygonOffsetFactor = -(Math.ceil(snapPixels) + 2) * level;
    m.polygonOffsetUnits = -4 * level;
  }
}

// Surfaces that sit just on others - a label, a screen, a plate on a console, a lamp on a cabinet:
// pulled forwards by a snap cell's worth of depth (level times that, for one on another), so that the
// snapping cannot push the surface under them through. (tools/smoke-flicker.mjs finds the ones that
// need it.) Give it a material of the thing's own: every mesh using the material is pulled.
const overlays = new Map();
// A ring on the ground (a selection, a health, a progress ring) drawn without the PS1 snapping: thin and
// round, snapped it came apart into a broken polygon (the designer, 2026-11-23: "not a circle anymore")
export function ps1NoSnap(mat) { mat.userData.ps1NoSnap = true; return mat; }
export function ps1Overlay(mat, level = 1) {
  overlays.set(mat, level);
  applyUnderlay();
  return mat;
}

// The same for a built-up part of the world at once: every flat panel in it (a plane or a disc: a
// screen, a sign, a cabinet's face, a hole) pulled forwards a level, every small or thin unlit box (a
// lamp on a cabinet, on a panel, a lit strip) two. A material used by nothing else is pulled itself (so that code
// changing its colour still does), one shared with other things is copied. Glass is left alone.
// Returns the copies made (to be freed with the rest).
export function ps1Decals(root) {
  const want = new Map(), users = new Map();
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const m = o.material;
    users.set(m, (users.get(m) || 0) + 1);
    if (m.transparent || m.polygonOffset) return;
    const t = o.geometry.type;
    if (t === 'PlaneGeometry' || t === 'CircleGeometry') want.set(o, 1);
    else if (m.isMeshBasicMaterial && !m.map) { // (small, or thin: a lamp, a lit strip)
      o.geometry.computeBoundingBox();
      const s = o.geometry.boundingBox.getSize(new o.position.constructor()).multiply(o.scale);
      if (Math.min(s.x, s.y, s.z) < 0.15) want.set(o, 2);
    }
  });
  const byMat = new Map();
  for (const [o, level] of want) { const k = o.material; if (!byMat.has(k)) byMat.set(k, []); byMat.get(k).push([o, level]); }
  const copies = [];
  for (const [m, list] of byMat) {
    const levels = new Set(list.map(([, l]) => l));
    if (list.length === users.get(m) && levels.size === 1) { ps1Overlay(m, list[0][1]); continue; }
    const made = new Map();
    for (const [o, level] of list) {
      if (!made.has(level)) { const c = ps1Overlay(m.clone(), level); made.set(level, c); copies.push(c); }
      o.material = made.get(level);
    }
  }
  return copies;
}

export function setPs1(on) {
  if (state.on === on) return;
  state.on = on;
  for (const m of materials) m.needsUpdate = true;
  applyUnderlay();
}
