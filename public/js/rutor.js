/* Bilder i rutor, som i gamla tv-spel, som får djup och blir saker i världen. Används i tv-spelets bana och av Vulkanosaurien. */
import { BoxGeometry } from '../vendor/three/three.module.js';

const O = [0, 0, 0], box = new BoxGeometry(1, 1, 1);
/* Varje rad: [färg, x, y, bredd, höjd] från övre vänstra hörnet. Det som kommer senare ritas över. null suddar. */
export const grid = (w, h, list) => { const g = Array.from({ length: h }, () => Array(w).fill(null)); for (const [k, x, y, a = 1, b = 1] of list) for (let j = Math.max(0, y); j < Math.min(h, y + b); j++) for (let i = Math.max(0, x); i < Math.min(w, x + a); i++) g[j][i] = k; return g; };
/* Ger bilden djup: rutorna närmast kanten är tunnast. Lika rutor slås ihop. Vänster i bilden är bakåt på banan. s = rutans storlek i meter. */
export function raise(g, s, deep, { at = O, lit = {}, round = true, foot = true } = {}) {
  const h = g.length, w = g[0].length, has = (i, j) => !!g[j]?.[i], edge = (i, j) => { for (let r = 1; r < 3; r++) for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (!has(i + a, j + b) && !(foot && j + b >= h)) return r; return 3; };
  const key = g.map((row, j) => row.map((k, i) => (k ? k + (round ? edge(i, j) : 3) : null))), out = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = key[j][i]; if (!k) continue; let a = 1, b = 1; while (i + a < w && key[j][i + a] === k) a++;
    grow: for (; j + b < h; b++) for (let q = i; q < i + a; q++) if (key[j + b][q] !== k) break grow;
    for (let y = j; y < j + b; y++) key[y].fill(null, i, i + a); const c = k.slice(0, -1);
    out.push([box, c, [at[0], at[1] + (h - j - b / 2) * s, at[2] - (i + a / 2 - w / 2) * s], O, [deep * [0.55, 0.8, 1][k.at(-1) - 1], b * s, a * s], lit[c] ?? 1.06]);
  }
  return out;
}
