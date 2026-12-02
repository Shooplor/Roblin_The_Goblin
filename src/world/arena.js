// The test floor: a STAND-IN place to walk on until the game has places of its own (the hub, an arena:
// docs/concept.md). A tiled floor and a low rim, made in code from CONFIG.arena. Nothing here is art.
import * as THREE from 'three';
import { gridTexture } from '../fx/textures.js';

export function buildArena(A) {
  const group = new THREE.Group();
  group.name = 'arena';
  const [sx, sz] = A.size, W = A.wall;
  // the floor: one tile of the texture every A.tile metres (named 'ground': it takes shadows, casts none)
  const tex = gridTexture(0.55).clone();
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(sx / A.tile, sz / A.tile);
  tex.needsUpdate = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), new THREE.MeshLambertMaterial({ color: A.colors.floor, map: tex }));
  floor.rotation.x = -Math.PI / 2;
  floor.name = 'ground';
  group.add(floor);
  // the rim: four walls just outside the floor, their feet well under it; the pair along x runs over
  // the corners, the pair along z fits exactly between them (no two faces share a plane and overlap)
  const wall = new THREE.MeshLambertMaterial({ color: A.colors.wall });
  const box = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, W.height + 0.5, d), wall); m.position.set(x, W.height / 2 - 0.25, z); m.name = 'rim'; group.add(m); };
  box(sx + 2 * W.thick, W.thick, 0, -(sz + W.thick) / 2);
  box(sx + 2 * W.thick, W.thick, 0, (sz + W.thick) / 2);
  box(W.thick, sz, -(sx + W.thick) / 2, 0);
  box(W.thick, sz, (sx + W.thick) / 2, 0);
  return { group };
}
