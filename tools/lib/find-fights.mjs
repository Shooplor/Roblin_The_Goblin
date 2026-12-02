// Shared visible-face PS1 overlap audit, used by the map and model review.
export function findFights({ views, cellPerMetre, near, minCells, snapPx }) {
  const { scene, THREE } = window.__game;
  scene.updateMatrixWorld(true);
  const E = views.map((v) => new THREE.Vector3(...v.eye)), Q = views.map((v) => new THREE.Quaternion(...v.quat));
  const inOffice = new Set(); // (things that move with the camera - none here; Enabled 072 had its office)
  const tris = [], meshes = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), to = new THREE.Vector3();
  scene.traverseVisible((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.geometry?.isInstancedBufferGeometry) return; // (moving figures - skinned, or a crowd's one draw of many, src/render/crowd.js - are not judged: their shape as stored isn't where they are drawn)
    const g = o.geometry, pos = g.attributes.position;
    if (!pos) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material], idx = g.index, count = idx ? idx.count : pos.count;
    const groups = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count, materialIndex: 0 }];
    const mi = meshes.length;
    meshes.push(o);
    for (const gr of groups) {
      const m = mats[gr.materialIndex ?? 0];
      if (!m || !m.visible || m.depthTest === false || m.colorWrite === false) continue;
      const end = Math.min(count, gr.start + gr.count);
      for (let i = gr.start; i + 2 < end; i += 3) {
        a.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(o.matrixWorld);
        b.fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(o.matrixWorld);
        c.fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(o.matrixWorld);
        const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)), a2 = n.length();
        if (a2 < 1e-10) continue;
        n.divideScalar(a2);
        const mid = new THREE.Vector3().add(a).add(b).add(c).divideScalar(3);
        // how far apart it needs another face to be, at the worst view it is seen from
        // (per view it is seen from: how far apart another face must be, how slanted it is, how far off)
        let need = 0, z = Infinity;
        const own = inOffice.has(o), at = []; // (own: moves with the camera - seen only from the first view's place)
        E.forEach((eye, e) => {
          if (own && e > 0) return;
          const d = to.subVectors(eye, mid).length(), cos = n.dot(to) / d;
          const seen = m.side === THREE.DoubleSide ? Math.abs(cos) > 1e-3 : m.side === THREE.BackSide ? cos < -1e-3 : cos > 1e-3;
          if (!seen) return;
          const sin = Math.sqrt(1 - cos * cos); // (a corner snapped half a cell sideways leaves its plane by at most half a cell times this)
          const ne = d * cellPerMetre * sin + (4 * d * d) / (near * 16777216);
          at[e] = { need: ne, cos: Math.abs(cos), d };
          need = Math.max(need, ne);
          z = Math.min(z, d);
        });
        if (z === Infinity) continue; // (never seen: its back to every view)
        const p = [a.clone(), b.clone(), c.clone()], pad = Math.min(need, 0.3);
        const lo = [0, 1, 2].map((k) => Math.min(p[0].getComponent(k), p[1].getComponent(k), p[2].getComponent(k)) - pad);
        const hi = [0, 1, 2].map((k) => Math.max(p[0].getComponent(k), p[1].getComponent(k), p[2].getComponent(k)) + pad);
        tris.push({ p, n, mid, area: a2 / 2, mesh: mi, m, need, z, at, lo, hi, own, seen: false });
      }
    }
  });
  // Which faces the camera really sees: every face drawn in a colour of its own, from each view. A
  // face hidden behind others, or never in the picture, cannot flicker. (Faces that let light through don't hide
  // what is behind them: they count as seen.)
  {
    const pos = [[], []], col = [[], []];
    const solid = (t) => !(t.m.transparent && t.m.opacity < 0.99) && t.m.depthWrite !== false;
    tris.forEach((t, i) => {
      if (!solid(t)) { t.seen = true; return; }
      const id = i + 1, rgb = [((id >> 16) & 255) / 255, ((id >> 8) & 255) / 255, (id & 255) / 255];
      const P = pos[+t.own], C = col[+t.own];
      const put = (order) => { for (const k of order) { P.push(t.p[k].x, t.p[k].y, t.p[k].z); C.push(...rgb); } };
      if (t.m.side === THREE.BackSide) put([0, 2, 1]); else put([0, 1, 2]);
      if (t.m.side === THREE.DoubleSide) put([0, 2, 1]);
    });
    const ids = new THREE.Scene(), mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
    const parts = [0, 1].map((k) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos[k], 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col[k], 3));
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      ids.add(m);
      return m;
    });
    const { renderer, camera } = window.__game, cam = camera.clone();
    const h = 540, w = Math.round(h * camera.aspect), rt = new THREE.WebGLRenderTarget(w, h), px = new Uint8Array(w * h * 4);
    const clear = renderer.getClearColor(new THREE.Color()), clearA = renderer.getClearAlpha(), was = renderer.getRenderTarget();
    renderer.setClearColor(0x000000, 1);
    for (let e = 0; e < E.length; e++) {
      {
        cam.position.copy(E[e]);
        cam.quaternion.copy(Q[e]);
        cam.updateMatrixWorld(true);
        renderer.setRenderTarget(rt);
        renderer.render(ids, cam);
        renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
        for (let i = 0; i < px.length; i += 4) { const id = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]; if (id) tris[id - 1].seen = true; }
      }
    }
    renderer.setRenderTarget(was);
    renderer.setClearColor(clear, clearA);
    rt.dispose(); mat.dispose(); parts.forEach((m) => m.geometry.dispose());
  }
  // (2D: a triangle clipped by another, and the area left)
  const clip = (poly, s, e) => {
    const out = [], ex = e[0] - s[0], ey = e[1] - s[1], side = (q) => ex * (q[1] - s[1]) - ey * (q[0] - s[0]);
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    return out;
  };
  const area2 = (poly) => { let s = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
  const overlap = (A, B) => {
    const u = new THREE.Vector3().subVectors(A.p[1], A.p[0]).normalize(), v = new THREE.Vector3().crossVectors(A.n, u);
    const flat = (P) => { const t = P.map((q) => [q.dot(u), q.dot(v)]); return area2(t) < 0 ? t.reverse() : t; };
    let poly = flat(A.p);
    const cb = flat(B.p);
    for (let i = 0; i < 3 && poly.length; i++) poly = clip(poly, cb[i], cb[(i + 1) % 3]);
    if (poly.length < 3) return [0, 0];
    let per = 0;
    for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; per += Math.hypot(q[0] - p[0], q[1] - p[1]); }
    const ar = Math.abs(area2(poly));
    return [ar, (2 * ar) / per]; // (its area, and about how wide it is: a strip's width)
  };
  // (a polygon offset of the right sign settles it: the face behind pushed back, or the one in front forward)
  // (as many pixels' worth of its slope as a snap cell spans, at least: the bias outdoes the snapping)
  const bias = (q) => (q.m.polygonOffset ? q.m.polygonOffsetFactor : 0), biased = (front, back) => bias(back) - bias(front) >= snapPx;
  tris.sort((p, q) => p.lo[0] - q.lo[0]);
  const fights = new Map();
  for (let i = 0; i < tris.length; i++) {
    const A = tris[i];
    for (let j = i + 1; j < tris.length && tris[j].lo[0] <= A.hi[0]; j++) {
      const B = tris[j];
      if (!A.seen && !B.seen) continue; // (neither in sight)
      if (B.lo[1] > A.hi[1] || B.hi[1] < A.lo[1] || B.lo[2] > A.hi[2] || B.hi[2] < A.lo[2]) continue;
      const dot = A.n.dot(B.n);
      if (Math.abs(dot) < 0.9995) continue;
      if (dot < 0 && A.m.side !== THREE.DoubleSide && B.m.side !== THREE.DoubleSide) continue; // (back to back: one is never drawn where the other is)
      const off = A.n.dot(to.subVectors(B.mid, A.mid)), gap = Math.abs(off), need = Math.max(A.need, B.need);
      if (gap >= need) continue;
      const [area, wide] = overlap(A, B);
      if (area < 1e-6) continue;
      if (A.m === B.m && !A.m.map && !A.m.vertexColors) continue; // (one plain colour: a fight between them cannot be seen)
      // (glass that leaves no depth behind is drawn over whatever it is in front of: two such never
      // fight, and one fights a solid face only as much as it can be seen)
      const clear = (q) => q.m.depthWrite === false || (q.m.transparent && q.m.opacity < 0.99);
      if (clear(A) && clear(B)) continue;
      const seenAs = clear(A) ? A.m.opacity : clear(B) ? B.m.opacity : 1;

      // how much of it can fight, in snap cells on the picture, at the worst view: the overlap as seen
      // (slanted, far off), less as the gap comes near what is needed (the snapping moves the corners
      // most; inside a face it moves less, and only the part where it moves more than the gap fights)
      let cells = 0, z = Infinity;
      for (let e = 0; e < E.length; e++) {
        const a1 = A.at[e], b1 = B.at[e];
        if (!a1 && !b1) continue;
        const q = a1 || b1, ne = Math.max(a1?.need ?? 0, b1?.need ?? 0), cell = q.d * cellPerMetre;
        if (gap >= ne) continue;
        if (wide < 0.5 * cell) continue; // (a strip narrower than half a snap cell: the snapping moves it more than it is wide, a fight in it cannot be seen)
        const c = (area * q.cos) / (cell * cell) * (1 - gap / ne) ** 2;
        if (c > cells) { cells = c; z = q.d; }
      }
      cells *= seenAs;
      if (cells <= 0) continue;
      const [front, back] = off > 0 === dot > 0 ? [B, A] : [A, B];
      if (biased(front, back)) continue;
      const key = Math.min(A.mesh, B.mesh) + ':' + Math.max(A.mesh, B.mesh);
      const f = fights.get(key) || { a: A.mesh, b: B.mesh, area: 0, cells: 0, gap, need, z, at: A.mid.clone(), n: A.n.clone(), la: meshes[A.mesh].worldToLocal(A.mid.clone()), lb: meshes[B.mesh].worldToLocal(B.mid.clone()) };
      f.area += area;
      f.cells += cells;
      if (cells > (f.top || 0)) { f.top = cells; f.gapTop = gap; f.at = A.mid.clone(); f.n = A.n.clone(); f.la = meshes[A.mesh].worldToLocal(A.mid.clone()); f.lb = meshes[B.mesh].worldToLocal(B.mid.clone()); } // (the worst pair of faces in it, for the report)
      if (gap < f.gap) f.gap = gap;
      fights.set(key, f);
    }
  }
  // what each mesh is, so that it can be found in the code
  const say = (o) => {
    const g = o.geometry, P = g.parameters, m = Array.isArray(o.material) ? o.material[0] : o.material;
    const size = P ? Object.entries(P).filter(([, v]) => typeof v === 'number').map(([k, v]) => k[0] + '=' + +v.toFixed(3)).join(' ') : (g.boundingBox || (g.computeBoundingBox(), g.boundingBox)).getSize(new THREE.Vector3()).toArray().map((v) => +v.toFixed(3)).join('x');
    const names = []; for (let q = o; q && q !== scene; q = q.parent) if (q.name) names.push(q.name);
    const where = 'world ' + o.getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)).join(',');
    return `${g.type} ${size} ${m.map ? 'textured' : '#' + m.color?.getHexString()}${m.side === THREE.DoubleSide ? ' 2-sided' : ''} ${names.join('<') || '-'} @ ${where}`;
  };
  return { faces: tris.length, fights: [...fights.values()].filter((f) => f.cells >= minCells).sort((p, q) => q.cells - p.cells).map((f) => ({ a: say(meshes[f.a]), b: say(meshes[f.b]), gap: +f.gap.toFixed(4), need: +f.need.toFixed(4), z: +f.z.toFixed(2), cm2: +(f.area * 1e4).toFixed(1), cells: +f.cells.toFixed(1), at: f.at.toArray().map((v) => +v.toFixed(2)), gapTop: f.gapTop, n: f.n.toArray().map((v) => +v.toFixed(2)), la: f.la.toArray().map((v) => +v.toFixed(3)), lb: f.lb.toArray().map((v) => +v.toFixed(3)) })) };
}

