// Refill a line geometry's points in place. setFromPoints makes a new buffer
// on every call, and three.js frees a geometry's buffers on the graphics card
// only when the geometry is disposed: bolts redrawn many times a second piled
// up there for the whole session.
import * as THREE from 'three';

export function setLinePoints(geo, pts) {
  let a = geo.attributes.position;
  if (!a || a.count < pts.length) {
    if (a) geo.dispose(); // (frees the old buffer; the new one uploads on the next draw)
    a = new THREE.BufferAttribute(new Float32Array(Math.max(pts.length, 64) * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', a);
  }
  for (let i = 0; i < pts.length; i++) a.setXYZ(i, pts[i].x, pts[i].y, pts[i].z);
  a.needsUpdate = true;
  geo.setDrawRange(0, pts.length);
}
