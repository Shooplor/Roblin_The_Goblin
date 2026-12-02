// Objects that don't move aren't recomputed.
//
// three.js rebuilds every object's matrix from its position, rotation and
// scale on every frame, and then its world matrix, whether or not anything
// changed. With ~1,700 objects on the visible floors, almost all of them
// standing still, that was ~1.5 ms a frame and - worse - about 19 MB of
// short-lived numbers a second, so the browser stopped to collect garbage
// about twice a second: a small freeze at a regular interval.
//
// Here each object remembers the ten numbers its matrix was last built from
// and only rebuilds when one of them differs (or its parent moved). The result
// is the same matrix three.js would have made; nothing else changes.
// (Written against three@0.160.0's Object3D.updateMatrixWorld.)
import * as THREE from 'three';

// (V0.0.0.77: a copy drawn by its crowd - crowdHeld, src/render/crowd.js - is skipped in the scene's own pass each frame,
// even when its parent moved: the crowd works its parts out itself, only for those near the camera's view. Any other
// call - an object's own updateMatrixWorld(true) - still goes through it.)
let scenePass = false;
export function installStaticMatrices() {
  THREE.Scene.prototype.updateMatrixWorld = function (force) { scenePass = true; try { THREE.Object3D.prototype.updateMatrixWorld.call(this, force); } finally { scenePass = false; } };
  THREE.Object3D.prototype.updateMatrixWorld = function (force) {
    if (this.matrixAutoUpdate) {
      const p = this.position, q = this.quaternion, s = this.scale;
      let c = this._trs;
      if (c === undefined) c = this._trs = new Float64Array(10).fill(NaN);
      if (c[0] !== p.x || c[1] !== p.y || c[2] !== p.z
        || c[3] !== q._x || c[4] !== q._y || c[5] !== q._z || c[6] !== q._w
        || c[7] !== s.x || c[8] !== s.y || c[9] !== s.z) {
        c[0] = p.x; c[1] = p.y; c[2] = p.z;
        c[3] = q._x; c[4] = q._y; c[5] = q._z; c[6] = q._w;
        c[7] = s.x; c[8] = s.y; c[9] = s.z;
        this.updateMatrix(); // (sets matrixWorldNeedsUpdate)
      }
    }
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.parent === null) this.matrixWorld.copy(this.matrix);
      else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      this.matrixWorldNeedsUpdate = false;
      force = true;
    }
    const children = this.children;
    for (let i = 0, l = children.length; i < l; i++) {
      const child = children[i];
      if (scenePass && child.crowdHeld) continue;
      if (child.matrixWorldAutoUpdate === true || force === true) child.updateMatrixWorld(force);
    }
  };
}
