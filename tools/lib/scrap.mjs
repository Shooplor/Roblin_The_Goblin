// What Roblin's scrap things share (the upgrade card, the crate it comes out of): the painted steel and the
// goblin's head, for the builders' painted pictures.
import { vnoise } from './lowpoly.mjs';

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a.map((x, k) => x + (b[k] - x) * t);

// painted steel: blue-grey, rusting from its edges, a few scratches (the art direction: wear on the perimeter only)
// (bias: more rust everywhere - a reinforcing band, a corner plate)
export function steel(x, y, edge, bias = 0) {
  const n1 = vnoise(x * 9 + 3, y * 9), n2 = vnoise(x * 38 + 7, y * 38), n3 = vnoise(x * 130, y * 130);
  let c = mix([88, 108, 130], [112, 134, 156], n1).map((v) => v - 14 * n3);
  const r = sstep(0, 0.2, (1 - sstep(0, 0.014, edge)) * 0.55 + n2 * 0.62 + n1 * 0.22 - 0.74 + bias);
  if (vnoise((x + y) * 170, (x - y) * 7) > 0.8) c = c.map((v) => v + 20);
  return mix(c, mix([190, 100, 44], [108, 56, 34], n3 * 0.6 + n2 * 0.4), r);
}

// the goblin's head: the game's own (the skill point's: --gob in src/styles.css), its outline and its two eyes
const bez = (a, b, c, d, n = 8) => Array.from({ length: n }, (_, k) => { const t = (k + 1) / n, s = 1 - t; return [0, 1].map((q) => s * s * s * a[q] + 3 * s * s * t * b[q] + 3 * s * t * t * c[q] + t * t * t * d[q]); });
const GOB = [
  [[16, 2.5], ...bez([16, 2.5], [12.5, 2.5], [9.8, 4.6], [9, 7.8]), [0.5, 3.5], [7.4, 14], ...bez([7.4, 14], [8.4, 17.6], [11.6, 20.6], [14.4, 23.2]), [16, 25], [17.6, 23.2], ...bez([17.6, 23.2], [20.4, 20.6], [23.6, 17.6], [24.6, 14]), [31.5, 3.5], [23, 7.8], ...bez([23, 7.8], [22.2, 4.6], [19.5, 2.5], [16, 2.5])],
  [[10, 11.2], [14.8, 13], [14.2, 15.6], ...bez([14.2, 15.6], [12.2, 15.6], [10.4, 14], [10, 11.2])],
  [[22, 11.2], [17.2, 13], [17.8, 15.6], ...bez([17.8, 15.6], [19.8, 15.6], [21.6, 14], [22, 11.2])],
];
const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
export const inGob = (gx, gy) => GOB.reduce((s, P) => s !== inPoly(P, gx, gy), false);
