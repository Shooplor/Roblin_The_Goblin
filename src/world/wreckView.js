// The wreckage that drifts past in the splash's foreground (the designer, 2026-12-02: "some silhouettes that are
// blurred in the foreground passing by, some destroyed satellites"): a few flat dark pictures close to the camera
// and out of focus - a dead satellite, a torn solar panel, a bent truss, chunks - each sliding slowly across the
// picture and tumbling, then coming round again. Painted in code at boot (no picture files), the nearer the more
// blurred; nothing is made while it shows. They hang where they are in space: when ENTER SHIP is pressed the camera
// flies on past them. W: CONFIG.splash.wreck.
import * as THREE from 'three';

const N = 256; // (a picture's side, px)

// ---- the silhouettes, each drawn into a square of -1..1 (x right, y down)
const KINDS = {
  // a dead satellite: its body, one whole panel, the stub of the other, a bent dish, a snapped mast
  satellite(x) {
    x.fillRect(-0.16, -0.2, 0.32, 0.4);
    x.fillRect(-0.24, -0.04, 0.08, 0.08); panel(x, -0.86, -0.17, 0.62, 0.34, 4, 2);
    x.fillRect(0.16, -0.04, 0.1, 0.08);
    x.beginPath(); x.moveTo(0.26, -0.17); x.lineTo(0.5, -0.17); x.lineTo(0.42, -0.02); x.lineTo(0.55, 0.06); x.lineTo(0.36, 0.17); x.lineTo(0.26, 0.17); x.fill(); // (the torn one)
    x.save(); x.translate(0, -0.2); x.rotate(-0.5); x.fillRect(-0.02, -0.26, 0.04, 0.26); x.beginPath(); x.ellipse(0, -0.3, 0.2, 0.07, 0, 0, Math.PI * 2); x.fill(); x.restore();
    x.save(); x.translate(0.06, 0.2); x.rotate(0.35); x.fillRect(-0.012, 0, 0.024, 0.42); x.restore();
  },
  // a torn solar panel, alone: its cells seen through, one corner gone
  panel(x) {
    x.save(); x.rotate(0.3);
    panel(x, -0.8, -0.3, 1.5, 0.6, 6, 3);
    x.globalCompositeOperation = 'destination-out';
    x.beginPath(); x.moveTo(0.3, -0.34); x.lineTo(0.74, -0.34); x.lineTo(0.74, 0.1); x.lineTo(0.52, -0.02); x.lineTo(0.44, -0.2); x.fill();
    x.restore();
  },
  // a length of lattice truss, bent in the middle
  truss(x) {
    for (const [ox, a] of [[-0.44, 0.12], [0.42, -0.2]]) {
      x.save(); x.translate(ox, 0); x.rotate(a);
      x.lineWidth = 0.035; x.strokeRect(-0.45, -0.1, 0.9, 0.2);
      x.lineWidth = 0.022; x.beginPath();
      for (let k = 0; k < 6; k++) { const a0 = -0.45 + k * 0.15; x.moveTo(a0, k % 2 ? 0.1 : -0.1); x.lineTo(a0 + 0.15, k % 2 ? -0.1 : 0.1); }
      x.stroke(); x.restore();
    }
  },
  // a chunk of hull: a ragged plate with a hole and a hanging cable
  chunk(x) {
    const p = [[-0.5, -0.2], [-0.2, -0.52], [0.25, -0.44], [0.56, -0.1], [0.34, 0.12], [0.5, 0.42], [0.05, 0.5], [-0.14, 0.26], [-0.46, 0.34]];
    x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill();
    x.lineWidth = 0.03; x.beginPath(); x.moveTo(-0.3, 0.3); x.quadraticCurveTo(-0.6, 0.6, -0.42, 0.84); x.stroke();
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.ellipse(0.08, -0.08, 0.14, 0.1, 0.4, 0, Math.PI * 2); x.fill();
  },
};
// a solar panel: a frame with cols x rows cells one can see through a little
function panel(x, px, py, w, h, cols, rows) {
  x.fillRect(px, py, w, h);
  x.save(); x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 0.45;
  const g = 0.025, cw = (w - g * (cols + 1)) / cols, ch = (h - g * (rows + 1)) / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) x.fillRect(px + g + i * (cw + g), py + g + j * (ch + g), cw, ch);
  x.restore();
}

// One silhouette as a picture: dark, a thin lighter rim on the sun's side, blurred by `blur` px
function paint(kind, W, blur) {
  const shape = document.createElement('canvas'); shape.width = shape.height = N;
  const s = shape.getContext('2d');
  s.translate(N / 2, N / 2); s.scale(N * 0.4, N * 0.4); // (room round it for the blur)
  s.fillStyle = s.strokeStyle = '#fff';
  KINDS[kind](s);
  const tint = (col) => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.drawImage(shape, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, N, N); return c; };
  const out = document.createElement('canvas'); out.width = out.height = N;
  const x = out.getContext('2d'), soft = 'filter' in x;
  // (where a browser cannot blur a drawing, it is drawn small and blown up again: soft enough)
  const put = (c, dx, dy) => { if (soft) { x.filter = `blur(${blur}px)`; x.drawImage(c, dx, dy); x.filter = 'none'; } else { const k = Math.max(8, Math.round(N / (1 + blur))), t = document.createElement('canvas'); t.width = t.height = k; t.getContext('2d').drawImage(c, 0, 0, k, k); x.drawImage(t, dx, dy, N, N); } };
  put(tint(W.rim), W.rimAt[0] * N, W.rimAt[1] * N);
  put(tint(W.dark), 0, 0);
  const t = new THREE.CanvasTexture(out);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildWreck(W) {
  const group = new THREE.Group();
  group.name = 'wreck';
  const geo = new THREE.PlaneGeometry(1, 1), pieces = [], textures = [];
  for (const P of W.pieces) {
    const map = paint(P.kind, W, P.blur);
    textures.push(map);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, opacity: W.alpha, depthWrite: false, depthTest: false, fog: false }));
    m.frustumCulled = false; m.renderOrder = 20; // (in front of everything: it is nearest)
    m.scale.setScalar(P.size * 1.25); // (the picture has room round the shape)
    group.add(m);
    pieces.push({ P, m });
  }
  const state = { count: pieces.length, x: pieces.map(() => 0) };
  return {
    group, textures, state,
    // t: seconds; camera: the splash's as it stands before the flight { pos [x, y, z], fov (degrees) }; aspect:
    // the picture's shape. Each slides across at its own depth and comes round again just outside the picture.
    update(t, cam, aspect) {
      const tan = Math.tan((cam.fov * Math.PI) / 360);
      pieces.forEach(({ P, m }, i) => {
        const d = cam.pos[2] - P.z, half = d * tan * aspect + P.size, span = 2 * half;
        const x = ((((P.from * span + P.speed * t) % span) + span) % span) - half;
        m.position.set(cam.pos[0] + x, cam.pos[1] + P.y, P.z);
        m.rotation.z = P.turn + P.spin * t;
        state.x[i] = x;
      });
    },
  };
}
