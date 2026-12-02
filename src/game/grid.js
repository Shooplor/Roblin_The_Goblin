// A grid over the field for "who is near?" (the designer, 2026-11-28: smooth with the field packed - each creature
// looked at every unit and building, and every gun at every creature: ~300 x ~250 a step, a third of a packed frame).
// Things are put in square cells of `cell` m; near(x, z, r) gives the index of every one whose cell meets the square
// round (x, z) - in their order in the list, so a search over them chooses exactly as a search over the whole list did
// (the same one on a tie: the first). A thing wider than `big` m (the worm, a big rock) is always given, so the
// cells stay small. Pure: no DOM, no three.js. Made anew each step (cheap: one pass).
const KEY = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);

// items: a list of things with x, z (and r); keep(item, i): whether it goes in (the rest are left out)
export function nearGrid(items, cell = 4, keep = null, big = 3) {
  const cells = new Map(), bigs = [];
  let maxR = 0;
  for (let i = 0; i < items.length; i++) {
    const o = items[i], r = o.r || 0;
    if (keep && !keep(o, i)) continue;
    if (r > big) { bigs.push(i); continue; }
    const k = KEY(Math.floor(o.x / cell), Math.floor(o.z / cell));
    let list = cells.get(k);
    if (!list) cells.set(k, (list = []));
    list.push(i);
    if (r > maxR) maxR = r;
  }
  return { cells, cell, maxR, bigs, out: [] };
}

// the indices of the things whose middle may be within r m (plus their own size) of (x, z), lowest first. The list it
// gives is the grid's own, reused: read it before asking the same grid again.
export function near(G, x, z, r) {
  const c = G.cell, R = r + G.maxR, x0 = Math.floor((x - R) / c), x1 = Math.floor((x + R) / c), z0 = Math.floor((z - R) / c), z1 = Math.floor((z + R) / c), out = G.out;
  out.length = 0;
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const list = G.cells.get(KEY(cx, cz));
    if (list) for (let i = 0; i < list.length; i++) out.push(list[i]);
  }
  for (let i = 0; i < G.bigs.length; i++) out.push(G.bigs[i]);
  if (out.length > 1) out.sort((a, b) => a - b);
  return out;
}

// The nearest thing within `range` of (x, z) by dist(i) - its distance, never less than its middle's distance less
// G.maxR (for a wide one: any) - searched outward ring by ring of cells, stopping once no cell further out can hold a
// nearer one: what a search over the whole list in order would pick (on a tie, the first in the list). -1: none.
export function nearest(G, x, z, range, dist) {
  const c = G.cell, cx = Math.floor(x / c), cz = Math.floor(z / c);
  let best = range, at = -1;
  const look = (i) => { const d = dist(i); if (d < best || (d === best && at >= 0 && i < at)) { best = d; at = i; } };
  for (let i = 0; i < G.bigs.length; i++) look(G.bigs[i]);
  for (let k = 0; ; k++) {
    // (anything in ring k is at least (k - 1) cells away from the point, less its own size)
    if ((k - 1) * c - G.maxR > best) break;
    if (k > 0 && (k - 1) * c - G.maxR > range) break;
    for (let dx = -k; dx <= k; dx++) for (let dz = -k; dz <= k; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== k) continue;
      const list = G.cells.get(KEY(cx + dx, cz + dz));
      if (list) for (let j = 0; j < list.length; j++) look(list[j]);
    }
    if (G.cells.size === 0 || k > 4096) break;
  }
  return at;
}
