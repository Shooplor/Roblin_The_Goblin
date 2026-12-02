// Finding the way round what is in it (the designer, 2026-11-22: units got stuck behind a turret
// going up and didn't know how to go round it). Pure logic, deterministic.
//
// A grid over the field, CONFIG.units.path.cell m a cell; each cell knows its clearance: how far its
// middle is from the nearest obstacle's edge (circles [x, z, r]: the HQ, buildings, rocks) or the
// field's edge. Something of radius r fits in a cell whose clearance is at least r - so a tank (2.6 m)
// can't squeeze through a gap a soldier can.
// - findPath: a unit's way to a point (A* over the cells it fits in, then pulled straight: only the
//   corners it must turn at are kept);
// - flowField / flowDir: for the swarm, every cell's way to one goal (the HQ) at once.

// (edge: m a unit may reach past the field's edge - its clearance there counts that much more)
export function makeGrid(F, obstacles, cell, edge = 0) {
  const nx = Math.ceil((F.x1 - F.x0) / cell), nz = Math.ceil((F.z1 - F.z0) / cell), clear = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = F.x0 + (i + 0.5) * cell, z = F.z0 + (j + 0.5) * cell;
    let c = Math.min(x - F.x0, F.x1 - x, z - F.z0, F.z1 - z) + edge;
    for (const [ox, oz, r] of obstacles) c = Math.min(c, Math.hypot(x - ox, z - oz) - r);
    clear[j * nx + i] = c;
  }
  return { x0: F.x0, z0: F.z0, cell, nx, nz, clear };
}
const idx = (G, i, j) => j * G.nx + i;
const cellOf = (G, x, z) => [Math.max(0, Math.min(G.nx - 1, Math.floor((x - G.x0) / G.cell))), Math.max(0, Math.min(G.nz - 1, Math.floor((z - G.z0) / G.cell)))];
const mid = (G, i, j) => [G.x0 + (i + 0.5) * G.cell, G.z0 + (j + 0.5) * G.cell];
export const clearAt = (G, x, z) => { const [i, j] = cellOf(G, x, z); return G.clear[idx(G, i, j)]; };

// can something of radius r go straight from a to b? (sampled every half cell)
export function lineClear(G, a, b, r) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / (G.cell * 0.5)));
  for (let k = 1; k <= n; k++) { const t = k / n; if (clearAt(G, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) < r) return false; }
  return true;
}

// a small binary heap of [priority, value]
class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(p, v) { const a = this.a; a.push([p, v]); let i = a.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (a[q][0] <= a[i][0]) break; [a[q], a[i]] = [a[i], a[q]]; i = q; } }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
    return top[1];
  }
}
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

// the cell nearest (i, j) that something of radius r fits in (a goal inside an obstacle)
function nearestFree(G, i0, j0, r) {
  if (G.clear[idx(G, i0, j0)] >= r) return [i0, j0];
  for (let ring = 1; ring < Math.max(G.nx, G.nz); ring++) {
    let best = null, bd = Infinity;
    for (let j = j0 - ring; j <= j0 + ring; j++) for (let i = i0 - ring; i <= i0 + ring; i++) {
      if (i < 0 || j < 0 || i >= G.nx || j >= G.nz || (Math.abs(i - i0) !== ring && Math.abs(j - j0) !== ring)) continue;
      const d = Math.hypot(i - i0, j - j0);
      if (G.clear[idx(G, i, j)] >= r && d < bd) { bd = d; best = [i, j]; }
    }
    if (best) return best;
  }
  return null;
}

// The way from a to b for something of radius r: the points to walk to, in order, ending at b (or
// the nearest point to it that it fits at); [] if it is already there, null if there is no way.
// (how many searches and how long they took: the tests read it)
export const pathStats = { calls: 0, ms: 0, worst: 0, cells: 0 };
export function findPath(G, a, b, r) {
  const t0 = performance.now(), out = findPathIn(G, a, b, r), ms = performance.now() - t0;
  pathStats.calls++; pathStats.ms += ms; pathStats.worst = Math.max(pathStats.worst, ms);
  return out;
}
function findPathIn(G, a, b, r) {
  const [si, sj] = cellOf(G, a[0], a[1]);
  const goal = nearestFree(G, ...cellOf(G, b[0], b[1]), r);
  if (!goal) return null;
  const gi = idx(G, goal[0], goal[1]), n = G.nx * G.nz;
  // (V0.0.0.23, the designer's freeze: the costs were Float32 - a cost rounded up a hair made every
  // equal way look better each time it was found, so cells were queued again and again: a tank's search
  // over a crowded field ran for minutes. Full precision now, each cell expanded once (closed), and a
  // cap on the cells it may visit - no search can hang the game again)
  const cost = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), closed = new Uint8Array(n), open = new Heap();
  let visits = 0;
  const start = idx(G, si, sj);
  cost[start] = 0;
  open.push(0, start);
  // (the start may be a little inside an obstacle's reach - pushed against it: let it out)
  while (open.size) {
    const c = open.pop();
    if (closed[c]) continue;
    closed[c] = 1;
    pathStats.cells++;
    if (c === gi || ++visits > n) break;
    const ci = c % G.nx, cj = (c / G.nx) | 0;
    for (const [di, dj, w] of STEPS) {
      const i = ci + di, j = cj + dj;
      if (i < 0 || j < 0 || i >= G.nx || j >= G.nz) continue;
      const k = idx(G, i, j);
      if (G.clear[k] < r && G.clear[k] < G.clear[c]) continue; // (blocked - unless it is the way out of where it is stuck)
      if (di && dj && (G.clear[idx(G, ci + di, cj)] < r || G.clear[idx(G, ci, cj + dj)] < r)) continue; // (no cutting a corner)
      const nc = cost[c] + w;
      if (nc >= cost[k]) continue;
      cost[k] = nc; from[k] = c;
      open.push(nc + Math.hypot(i - goal[0], j - goal[1]), k);
    }
  }
  if (from[gi] === -1 && gi !== start) return null;
  // back from the goal, then pulled straight: keep a corner only where the line round it is blocked
  const cells = [];
  for (let c = gi; c !== -1 && c !== start; c = from[c]) cells.push(c);
  cells.reverse();
  const end = G.clear[idx(G, ...cellOf(G, b[0], b[1]))] >= r ? [b[0], b[1]] : mid(G, goal[0], goal[1]);
  const pts = [...cells.slice(0, -1).map((c) => mid(G, c % G.nx, (c / G.nx) | 0)), end];
  const out = [];
  let at = [a[0], a[1]];
  for (let k = 0; k < pts.length; k++) {
    // the furthest point still in straight reach from where it is now
    let far = k;
    while (far + 1 < pts.length && lineClear(G, at, pts[far + 1], r)) far++;
    out.push(pts[far]);
    at = pts[far];
    k = far;
  }
  return out;
}

// Every cell's distance (along the way) to the goal - the cells within `reach` of (gx, gz) - for
// something of radius r (Dijkstra, 8 ways). Cells it can't be in get the distance of the way out.
export function flowField(G, gx, gz, reach, r) {
  const n = G.nx * G.nz, dist = new Float64Array(n).fill(Infinity), done = new Uint8Array(n), open = new Heap(); // (full precision, each cell once: findPath's freeze)
  for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) {
    const [x, z] = mid(G, i, j);
    if (Math.hypot(x - gx, z - gz) <= reach) { dist[idx(G, i, j)] = 0; open.push(0, idx(G, i, j)); }
  }
  while (open.size) {
    const c = open.pop(), ci = c % G.nx, cj = (c / G.nx) | 0;
    if (done[c]) continue;
    done[c] = 1;
    for (const [di, dj, w] of STEPS) {
      const i = ci + di, j = cj + dj;
      if (i < 0 || j < 0 || i >= G.nx || j >= G.nz) continue;
      const k = idx(G, i, j);
      if (G.clear[c] < r && dist[c] > 0) continue; // (nothing comes through a cell it can't be in)
      if (di && dj && (G.clear[idx(G, ci + di, cj)] < r || G.clear[idx(G, ci, cj + dj)] < r)) continue;
      const nd = dist[c] + w;
      if (nd < dist[k]) { dist[k] = nd; open.push(nd, k); }
    }
  }
  return { G, dist };
}
// which way to go from (x, z) along a flow field: towards the neighbouring cell nearest the goal
// (a unit vector [dx, dz]), or null at the goal / where it leads nowhere
export function flowDir(field, x, z) {
  const { G, dist } = field, [ci, cj] = cellOf(G, x, z), here = dist[idx(G, ci, cj)];
  let best = here, bi = 0, bj = 0;
  for (const [di, dj, w] of STEPS) {
    const i = ci + di, j = cj + dj;
    if (i < 0 || j < 0 || i >= G.nx || j >= G.nz) continue;
    const d = dist[idx(G, i, j)] + (w - 1) * 0.01;
    if (d < best) { best = d; bi = di; bj = dj; }
  }
  if (!bi && !bj) return null;
  const l = Math.hypot(bi, bj);
  return [bi / l, bj / l];
}
