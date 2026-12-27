/* 2D-läget: tv-spelets egen bana. Bilden löses upp i rutor och hela världen blir ett plattformsspel från sidan, där figuren springer åt höger.
   Hoppa över hål och taggiga figurer, slå på frågeblocken, ducka under flygödlorna och hoppa på svampen så blir figuren en jätte.
   Allt är byggt av bilder i rutor (grid) som får djup (raise), så att det ser ut som ett gammalt tv-spel i tre dimensioner. */
import { clamp, damp, mix, smooth } from '../util.js';
import { sound } from '../sound.js';
import { bild, borrow, env, build, box, matte, Mesh, worlds } from '../world.js';
import { spray } from '../grafik/partiklar.js';
import { shot } from '../grafik/tagning.js';
import { ring } from '../effekter.js';
import { cheer, on, player, punch, shake, slowDown } from '../spel/lage.js';
import { OwnTrack } from './bana.js';
import { lay, many, put, Treats } from './delar.js';

const P = Math.PI, O = [0, 0, 0], INK = '#231c3d', WHITE = '#ffffff', GRASS = '#5fd04a', FRESH = '#8cea5c', DEEP = '#2f9a45', SOIL = '#c07a45', RUST = '#a4603a', DARK = '#6e3b2c', GOLD = '#ffce2e', AMBER = '#f59a1c', RED = '#f0413c', LILAC = '#8a5cf0', NIGHT = '#5a35c0', SKY = '#4fc6ff', STONE = '#9fb0cc', SLATE = '#6f7fa3', LAVA = '#ff5a1c';
/* PIX = rutornas storlek i bilden, BIG = när bilden byts, FLIP = sekunder till bytet. WIDE = marken från mitten och ut, PIT = lavans yta, GIANT = jättens storlek,
   BUMP = så högt kan figuren hoppa innan huvudet når blocken, LATER = så många sekunder efter rörelsens tid står varje sak, så att hoppet hinner upp i luften */
const PIX = 2.4, BIG = 34, FLIP = 0.42, WIDE = 1.6, PIT = -1.75, GIANT = 2.3, BUMP = 1.35, LATER = { taggar: 0.3, block: 0.3, grop: 0.32, dyno: 0.1, fraga: -0.12, svamp: 0.34, flagga: 0.45 }, HOLE = 0.23;
/* Kameran tittar rakt in från sidan, mot en punkt ahead meter framför figuren, så att marken ligger vågrätt i bilden */
const across = (rad, h, y, ahead, fov) => shot(P / 2 + Math.atan(ahead / rad), Math.hypot(rad, ahead), h, [0, y, -ahead], { fov, soft: 0.5, near: 1, lift: 0.12, follow: 0 });
const SIDE = across(15.5, 2.9, 2.35, 3.9, -21), LARGE = across(18, 3.5, 3, 4.4, -20), GOAL = across(18, 4, 3.4, 4.6, -18), SUN = [0.62, 0.72, 0.42];

/* ---------- Bilder i rutor ---------- */
/* Varje rad: [färg, x, y, bredd, höjd] från övre vänstra hörnet. Det som kommer senare ritas över. null suddar. */
const grid = (w, h, list) => { const g = Array.from({ length: h }, () => Array(w).fill(null)); for (const [k, x, y, a = 1, b = 1] of list) for (let j = Math.max(0, y); j < Math.min(h, y + b); j++) for (let i = Math.max(0, x); i < Math.min(w, x + a); i++) g[j][i] = k; return g; };
/* Ger bilden djup: rutorna närmast kanten är tunnast. Lika rutor slås ihop. Vänster i bilden är bakåt på banan. s = rutans storlek i meter. */
function raise(g, s, deep, { at = O, lit = {}, round = true, foot = true } = {}) {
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
const hash = (i, k = 1) => { const q = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return q - Math.floor(q); };

let kit = null;
function make() {
  const extra = worlds.spel.extra, form = (parts, shade = 'ingen') => build(parts, shade);
  // Marken: gräs i rutor överst och jordblock på framsidan, med något begravt i varje bit. Åtta meter lång.
  const bone = grid(12, 5, [[WHITE, 1, 1, 10, 3], [WHITE, 0, 0, 3, 2], [WHITE, 0, 3, 3, 2], [WHITE, 9, 0, 3, 2], [WHITE, 9, 3, 3, 2], [null, 3, 1, 6], [null, 3, 3, 6]]), gem = c => grid(8, 7, [[c, 1, 0, 6, 3], [c, 0, 1, 8, 2], [c, 1, 3, 6], [c, 2, 4, 4], [c, 3, 5, 2, 2], [WHITE, 2, 1, 2]]), skull = grid(12, 9, [['#f5ecd4', 1, 0, 9, 6], ['#f5ecd4', 0, 1, 12, 4], ['#f5ecd4', 2, 6, 8, 2], [INK, 2, 2, 2, 2], [INK, 7, 2, 2, 2], [INK, 5, 5], ...[3, 5, 7].map(x => [INK, x, 7])]), tape = grid(12, 9, [['#8f97b8', 0, 0, 12, 9], [SKY, 2, 1, 8, 4], [RED, 4, 2, 3, 2], ['#5a6284', 2, 7, 8, 1]]);
  const buried = [[raise(bone, 0.11, 0.12, { at: [WIDE, -2.35, 1.7] }), raise(gem(SKY), 0.1, 0.14, { at: [WIDE, -1.9, -2.2], lit: { [SKY]: 1.5 } })], [raise(skull, 0.12, 0.14, { at: [WIDE, -2.6, -0.8] }), raise(gem('#ff63b4'), 0.09, 0.14, { at: [WIDE, -1.7, 2.6], lit: { '#ff63b4': 1.5 } })], [raise(tape, 0.11, 0.14, { at: [WIDE, -2.3, 0.4] }), raise(gem(GOLD), 0.1, 0.14, { at: [WIDE, -3.1, -2.6], lit: { [GOLD]: 1.5 } })]];
  const turf = seed => form([[box, DARK, [0, -7.2, 0], O, [WIDE * 2 - 0.1, 14, 8]], ...Array.from({ length: 8 }, (_, i) => [box, i % 2 ? GRASS : FRESH, [0, -0.17, i - 3.5], O, [WIDE * 2 + 0.1, 0.34, 1], 1.06]),
    ...Array.from({ length: 32 }, (_, i) => [box, i % 2 ? DEEP : '#3fb34a', [WIDE, -0.34 - 0.07 * Math.floor(hash(i, seed) * 4), -3.875 + i * 0.25], O, [0.14, 0.2 + 0.14 * Math.floor(hash(i, seed) * 4), 0.25]]),
    ...Array.from({ length: 104 }, (_, i) => { const x = i % 8, y = Math.floor(i / 8), k = hash(i, seed + 3); return [box, (k < 0.45 ? [SOIL, '#a9633a', '#8a4b33'] : k < 0.8 ? ['#b56f3f', '#985636', '#7b402f'] : [RUST, '#8b4a33', '#6d372b'])[y < 5 ? 0 : y < 8 ? 1 : 2], [WIDE - 0.06, -0.85 - y, x - 3.5], O, [0.1, 0.94, 0.94]]; }), ...Array.from({ length: 34 }, (_, i) => [box, i % 3 ? '#d99a5e' : '#8d4f34', [WIDE, -0.6 - Math.floor(hash(i, seed + 7) * 32) * 0.125, -3.9 + Math.floor(hash(i, seed + 5) * 62) * 0.125], O, [0.04, 0.125, 0.125 * (1 + i % 3)]]), ...buried[seed].flat()]);

  // Lavan i hålen, och klumparna som guppar i den
  const lava = form([[box, LAVA, [0, PIT - 1.6, 0], O, [WIDE * 2 - 0.2, 3, 1], 1.7], [box, GOLD, [0, PIT - 0.05, 0], O, [WIDE * 2 - 0.2, 0.12, 1], 1.95]]), glob = form([[box, '#ff9a2e', O, O, [0.34, 0.34, 0.34], 1.9], [box, '#fff0a0', [0.1, 0.06, 0.05], O, [0.18, 0.12, 0.14], 2]]);

  // Taggis: ett surt klot med taggar som tultar mot figuren. Två bilder, en för varje fot.
  const spiky = step => grid(17, 15, [...[[1, 5], [3, 2], [6, 0], [9, 0], [12, 2], [14, 5]].flatMap(([x, y], i) => [[WHITE, x + (i < 3 ? 0 : 1), y], [WHITE, x, y + 1, 2], [STONE, x, y + 2, 2, 3]]), [LILAC, 4, 4, 9, 9], [LILAC, 3, 5, 11, 7], [LILAC, 2, 7, 13, 5], [NIGHT, 3, 11, 11, 2], [NIGHT, 14, 7, 1, 4], ['#b497ff', 4, 5, 4, 1], ['#b497ff', 3, 6, 2, 1],
    [WHITE, 3, 7, 4, 4], [WHITE, 8, 7, 4, 4], [INK, 3, 8, 2, 3], [INK, 8, 8, 2, 3], [INK, 3, 6, 2, 1], [INK, 5, 7, 2, 1], [INK, 10, 6, 2, 1], [INK, 8, 7, 2, 1], [INK, 5, 12, 5, 1], [WHITE, 6, 12, 1, 1], [WHITE, 8, 12, 1, 1], [AMBER, step ? 3 : 2, 13, 4, 2], [AMBER, step ? 9 : 10, 13, 4, 2]]);
  // Klossis: ett tungt stenblock med ett ansikte som sover
  const stone = grid(16, 16, [[STONE, 0, 0, 16, 16], ['#cfdcf0', 0, 0, 16, 1], ['#cfdcf0', 0, 0, 1, 16], [SLATE, 0, 15, 16, 1], [SLATE, 15, 0, 1, 16], [SLATE, 11, 2, 3, 1], [SLATE, 12, 3, 1, 1], [SLATE, 2, 13, 2, 1], [SLATE, 13, 12, 1, 2], [INK, 2, 4, 4, 1], [INK, 5, 5, 1, 1], [INK, 9, 4, 4, 1], [INK, 9, 5, 1, 1], [WHITE, 2, 6, 4, 3], [WHITE, 9, 6, 4, 3], [INK, 2, 6, 2, 3], [INK, 9, 6, 2, 3], [INK, 4, 11, 7, 2], [WHITE, 5, 11, 1, 1], [WHITE, 7, 11, 1, 1], [WHITE, 9, 11, 1, 1], [WHITE, 6, 12, 1, 1], [WHITE, 8, 12, 1, 1]]);
  // Flygödlan i två bilder, med vingen uppe och nere. Den flyger åt vänster, mot figuren.
  const flyer = up => grid(22, 16, [['#ffb27a', 0, 7, 5, 1], [AMBER, 0, 8, 6, 1], [RED, 4, 5, 5, 5], [RED, 7, 3, 5, 2], [RED, 10, 2, 4, 1], [WHITE, 5, 5, 3, 3], [INK, 5, 6, 2, 2], [RED, 8, 7, 9, 4], ['#ffb27a', 9, 10, 7, 1], [RED, 16, 8, 3, 2], [RED, 18, 7, 3, 1], [AMBER, 14, 11, 2, 2], [AMBER, 16, 11, 1, 1],
    ...(up ? [['#b92a48', 11, 0, 7, 1], ['#b92a48', 11, 1, 6, 2], ['#b92a48', 10, 3, 6, 2], ['#b92a48', 10, 5, 5, 3], [AMBER, 13, 1, 1, 6]] : [['#b92a48', 10, 8, 6, 3], ['#b92a48', 10, 11, 7, 2], ['#b92a48', 11, 13, 7, 2], ['#b92a48', 12, 15, 6, 1], [AMBER, 13, 9, 1, 6]])]);
  // Frågeblocket, och hur det ser ut när det är använt. Till höger svampen, myntet och flaggan.
  const blockOf = (a, b, c, mark) => { const g = grid(12, 12, [[a, 0, 0, 12, 12], [b, 0, 0, 12, 1], [b, 0, 0, 1, 12], [c, 0, 11, 12, 1], [c, 11, 0, 1, 12], ...[[1, 1], [10, 1], [1, 10], [10, 10]].map(q => [c, ...q]), ...(mark ? [[c, 4, 3, 5, 1], [c, 8, 4, 1, 2], [c, 6, 6, 2, 1], [c, 6, 7, 1, 1], [c, 6, 9, 1, 1], [WHITE, 3, 2, 5, 1], [WHITE, 3, 3, 1, 1], [WHITE, 7, 3, 1, 2], [WHITE, 5, 5, 2, 1], [WHITE, 5, 6, 1, 1], [WHITE, 5, 8, 1, 1]] : [])]); return form(raise(g, 1 / 12, 1.02, { at: [0, -0.5, 0], round: false, lit: { [GOLD]: 1.35, [WHITE]: 1.8 } })); };
  const shroom = grid(17, 15, [['#fff0d8', 5, 8, 7, 7], ['#ffd9ae', 11, 9, 1, 5], [INK, 6, 10, 1, 3], [INK, 9, 10, 1, 3], ['#ff9ab4', 5, 12, 1, 1], ['#ff9ab4', 10, 12, 1, 1], [NIGHT, 1, 4, 15, 4], [LILAC, 2, 2, 13, 5], [LILAC, 4, 1, 9, 1], [LILAC, 6, 0, 5, 1], [GOLD, 3, 3, 3, 3], [GOLD, 8, 1, 3, 3], [GOLD, 12, 4, 2, 2], [WHITE, 3, 3, 1, 1], [WHITE, 8, 1, 1, 1]]);
  const coin = grid(8, 10, [[AMBER, 2, 0, 4, 10], [AMBER, 1, 1, 6, 8], [AMBER, 0, 2, 8, 6], [GOLD, 2, 1, 4, 8], [GOLD, 1, 2, 6, 6], ['#fff3b0', 2, 2, 1, 5], [AMBER, 4, 3, 1, 4]]), banner = grid(14, 9, [[RED, 0, 0, 14, 9], [null, 12, 3, 2, 3], [null, 11, 4, 1, 1], [WHITE, 5, 1, 1, 1], [WHITE, 4, 2, 3, 1], [WHITE, 2, 3, 7, 1], [WHITE, 3, 4, 5, 2], [WHITE, 3, 6, 2, 1], [WHITE, 6, 6, 2, 1]]);
  const pole = form([...raise(grid(12, 12, [[STONE, 0, 0, 12, 12], ['#cfdcf0', 0, 0, 12, 1], ['#cfdcf0', 0, 0, 1, 12], [SLATE, 0, 11, 12, 1], [SLATE, 11, 0, 1, 12]]), 1 / 12, 1, { round: false }), ...Array.from({ length: 12 }, (_, i) => [box, i % 2 ? '#e8f6ff' : SKY, [0, 1.25 + i * 0.5, 0], O, [0.17, 0.5, 0.17], 1.2]), ...raise(grid(6, 6, [[GOLD, 1, 0, 4, 6], [GOLD, 0, 1, 6, 4], [WHITE, 1, 1, 1, 2]]), 0.1, 0.6, { at: [0, 7, 0], lit: { [GOLD]: 1.7 } })]);
  // Uppe på marken: buskar, blommor och skyltar. I bakgrunden: träd, kullar och glada moln.
  const bush = grid(16, 8, [[DEEP, 1, 3, 14, 5], [DEEP, 3, 1, 5, 3], [DEEP, 9, 0, 4, 4], [DEEP, 0, 5, 16, 3], [GRASS, 2, 3, 6, 3], [GRASS, 9, 1, 4, 4], [GRASS, 4, 2, 3, 1], [FRESH, 3, 3, 3, 1], [FRESH, 10, 1, 2, 1], ['#ff63b4', 5, 5], ['#ff63b4', 12, 4], ['#ff63b4', 8, 6]]), flower = c => grid(5, 8, [[DEEP, 2, 4, 1, 4], [DEEP, 1, 6, 1, 1], [c, 1, 0, 3, 5], [c, 0, 1, 5, 3], [GOLD, 2, 2, 1, 1]]), sign = grid(12, 12, [['#8d4f34', 5, 6, 2, 6], [SOIL, 0, 0, 12, 7], ['#e8b078', 0, 0, 12, 1], [WHITE, 2, 3, 5, 1], [WHITE, 7, 1, 1, 5], [WHITE, 8, 2, 1, 3], [WHITE, 9, 3, 1, 1]]);
  const oak = (a, b, c) => grid(18, 24, [['#8d4f34', 8, 14, 3, 10], ['#6e3b2c', 10, 14, 1, 10], [a, 2, 4, 14, 10], [a, 4, 2, 10, 14], [a, 0, 6, 18, 6], [a, 6, 0, 6, 2], [b, 3, 4, 9, 7], [b, 5, 2, 7, 4], [b, 1, 7, 6, 3], [c, 4, 4, 4, 2], [c, 7, 2, 3, 1], [c, 3, 8, 2, 1], [a, 9, 8, 3, 1], [b, 12, 10, 3, 1]]), fir = grid(16, 26, [['#8d4f34', 7, 21, 2, 5], ...[0, 1, 2].flatMap(k => Array.from({ length: 8 }, (_, i) => [i > 5 ? '#1f7a4a' : '#2f9a5a', 7 - Math.min(7, Math.floor(i * 0.6) + k + (i > 5 ? 1 : 0)), k * 6 + i + (k ? 0 : 0), 2 + 2 * Math.min(7, Math.floor(i * 0.6) + k + (i > 5 ? 1 : 0)), 1])), ...[2, 8, 14].map(y => ['#6fd08a', 6, y, 2, 2])]);
  const cloud = grid(26, 11, [[WHITE, 2, 4, 22, 5], [WHITE, 5, 2, 8, 4], [WHITE, 14, 1, 6, 5], [WHITE, 7, 1, 4, 1], [WHITE, 0, 6, 26, 3], ['#cfe6ff', 1, 8, 24, 1], ['#cfe6ff', 3, 9, 19, 1], ...[9, 15].map(x => [INK, x, 4, 1, 2]), ['#ff9ab4', 7, 6, 2, 1], ['#ff9ab4', 16, 6, 2, 1], [INK, 11, 6], [INK, 12, 7, 2, 1], [INK, 14, 6]]);
  // Kullarna trappar av uppåt. De färgas efter hur långt bort de är.
  const mound = (w, h) => { const rows = Array.from({ length: h }, (_, j) => { const k = Math.sqrt(1 - ((h - j - 0.5) / h) ** 2), a = Math.max(2, Math.round(w * k / 2)); return ['#c4d4c4', Math.round(w / 2) - a, j, a * 2, 1]; }); return grid(w, h, [...rows, ...rows.slice(0, 2).map(r => ['#ffffff', ...r.slice(1)]), ...rows.slice(2, h - 3).filter((_, j) => j % 3 === 0).map(([, x, y]) => ['#e4eee0', x + 1, y, 2, 2])]); };
  const spr = (g, s, deep, o) => form(raise(g, s, deep, o));
  return { turf: [0, 1, 2].map(i => many(turf(i), 24, { shadow: false })), lava: many(lava, 8, { shadow: false }), glob: many(glob, 32, { shadow: false }), spiky: [0, 1].map(i => many(spr(spiky(i), 0.1, 1.5), 12)), stone: many(spr(stone, 0.1, 1.5, { round: false }), 12), flyer: [0, 1].map(i => many(spr(flyer(i), 0.1, 1.1, { at: [0, -0.8, 0], foot: false }), 12)),
    block: many(blockOf(GOLD, '#fff0a0', '#d9741c', true), 28), used: many(blockOf('#b98a5e', '#d9b083', '#7d5236', false), 28), shroom: new Mesh(spr(shroom, 0.095, 1.1), matte), coins: new Treats(spr(coin, 0.062, 0.16, { at: [0, -0.31, 0], lit: { [GOLD]: 1.45, '#fff3b0': 1.8, [AMBER]: 1.25 }, foot: false }), 110), loot: many(spr(coin, 0.075, 0.18, { at: [0, -0.37, 0], lit: { [GOLD]: 1.45, '#fff3b0': 1.8 }, foot: false }), 8, { shadow: false }),
    pole: new Mesh(pole, matte), banner: new Mesh(spr(banner, 0.13, 0.1, { at: [0, -0.6, -0.95], round: false, foot: false }), matte), small: [spr(bush, 0.11, 0.9), spr(flower(RED), 0.09, 0.3), spr(flower(SKY), 0.09, 0.3), spr(sign, 0.11, 0.3)].map(g => many(g, 40)),
    trees: [spr(oak('#2f9a45', '#5fd04a', '#a5f07a'), 0.2, 2), spr(oak('#d9527f', '#ff8ab4', '#ffd0e2'), 0.2, 2), spr(fir, 0.2, 1.8)].map(g => many(g, 40, { shadow: false })), back: many(form([[box, '#3fae52', [0, -0.2, 0], O, [9, 0.4, 8]], [box, '#7f4c37', [0, -3.4, 0], O, [8.8, 6, 8]], ...Array.from({ length: 16 }, (_, i) => [box, i % 2 ? '#2f8f49' : '#37a04e', [4.5, -0.42 - 0.13 * Math.floor(hash(i, 4) * 3), -3.75 + i * 0.5], O, [0.14, 0.3 + 0.26 * Math.floor(hash(i, 4) * 3), 0.5]]), ...Array.from({ length: 14 }, (_, i) => [box, i % 2 ? '#94593f' : '#6a3c2e', [4.42, -1.2 - hash(i, 8) * 2.6, -3.7 + hash(i, 9) * 7.4], O, [0.06, 0.25, 0.25 * (1 + i % 3)]])]), 34, { shadow: false }),
    hills: [mound(30, 16), mound(22, 18), mound(38, 14)].map(g => many(spr(g, 0.5, 3), 14, { colour: true, shadow: false })), far: [mound(30, 15), mound(22, 18)].map(g => many(spr(g, 1.2, 5), 12, { colour: true, shadow: false })), clouds: many(spr(cloud, 0.26, 1.6, { foot: false, lit: { [WHITE]: 1.2 } }), 26, { colour: true, shadow: false }), beasts: [extra.pig, extra.sheep].map(g => many(g, 10, { shadow: false })), castle: new Mesh(extra.castle(), matte) };
}

export class Plattform extends OwnTrack {
  static warm() { return (kit ??= make()); }
  /* flat = bilden är från sidan just nu, clock = sekunder sedan banan började, snap = kameran hoppar i stället för att glida.
     fall = figuren är på väg ned i ett hål, up = på väg upp igen, held = håller i flaggstången */
  flat = false; clock = 0; snap = 0; quick = 14; guide = false; slow = 0; grown = -9; shrunk = -9; tread = 0; arc = { HEIGHT: 2.1, TIME: 0.86 }; raised = 0;
  get locked() { return this.rules.on && !this.rules.over; }
  get leap() { return this.arc; }
  get giant() { return this.grown > this.shrunk; }
  get view() { const v = !this.flat && !this.rules.over ? null : super.view; return v && this.snap > 0 ? { ...v, soft: 0.02 } : v; }
  shots() { const f = this.rules; return f.total && f.now > f.flag - 0.9 ? GOAL : this.giant ? LARGE : SIDE; }
  speed(d) { const v = super.speed(d); return this.held ? 0 : v * (this.fall ? 0.36 : this.slow > 0 ? 0.42 : 1); }
  place(i) { return i.t + (i.big ? 0.12 : LATER[i.kind]); }

  build() {
    const k = Plattform.warm(), f = this.rules, S = f.speed, at = t => this.at(t), list = f.items, of = kind => list.filter(i => i.kind === kind), pits = of('grop').map(i => [this.place(i) - HOLE, this.place(i) + HOLE]), treats = []; player.lane = 1; this.root.visible = false; this.time = 0;
    // Marken läggs i hela bitar mellan hålen
    const solid = [-4.5, ...pits.flat(), f.length + 3], turf = [[], [], []]; let n = 0;
    for (let i = 0; i < solid.length; i += 2) { const a = at(solid[i]), b = at(solid[i + 1]), m = Math.max(1, Math.round((a - b) / 8)); for (let j = 0; j < m; j++) turf[n++ % 3].push([0, 0, a + (j + 0.5) * (b - a) / m, { s: [1, 1, (a - b) / m / 8] }]); }
    k.turf.forEach((m, i) => { lay(m, turf[i]); m.receiveShadow = true; }); lay(k.lava, pits.map(([a, b]) => [0, 0, at((a + b) / 2), { s: [1, 1, (b - a) * S + 0.1] }])); this.pits = pits; lay(k.glob, pits.flatMap(() => Array(4).fill([0, -9, 0])));
    // Hindren: things = allt som står på banan, med platsen i this.root och vad som har hänt med det
    this.things = list.map(i => ({ i, z: at(this.place(i)), gone: 0 })); this.spikys = this.things.filter(q => q.i.kind === 'taggar'); this.stones = this.things.filter(q => q.i.kind === 'block'); this.flyers = this.things.filter(q => q.i.kind === 'dyno'); this.cap = this.things.find(q => q.i.kind === 'svamp'); this.goal = this.things.find(q => q.i.kind === 'flagga');
    lay(k.stone, this.stones.map(q => [0, 0, q.z])); for (const m of k.spiky) m.count = this.spikys.length; for (const m of k.flyer) m.count = this.flyers.length;
    this.blocks = this.things.filter(q => q.i.kind === 'fraga').flatMap(q => Array.from({ length: 7 }, (_, j) => ({ z: q.z - (j - 3) * 1.04, y: BUMP + 2.42, hit: 0, q }))); k.block.count = k.used.count = this.blocks.length; k.loot.count = 8; this.loot = []; for (let i = 0; i < 8; i++) put(k.loot, i, 0, -99, 0);
    // Mynten ritar hoppen i luften. Under flygödlorna ligger de lågt.
    for (const q of this.things) { const i = q.i, t = this.place(i); if (i.kind === 'dyno' && !i.big) for (let j = 0; j < 3; j++) treats.push({ t: t + (j - 1) * 0.13, y: 0.45 }); else if (['taggar', 'block', 'grop'].includes(i.kind) && !i.big) for (let j = 0; j < 4; j++) { const u = (j + 1) / 5; treats.push({ t: t + (u - 0.5) * 0.72, y: 0.95 + 4 * 1.85 * u * (1 - u) }); } else if (i.big) for (let j = 0; j < 5; j++) treats.push({ t: t + 0.28 + j * 0.13, y: 1.1 + (j % 2) * 1.1 }); }
    k.coins.lay(this.root, treats, at); k.shroom.position.set(0, 1.55, this.cap.z); k.shroom.visible = true; k.shroom.scale.setScalar(1); k.pole.position.set(0, 0, this.goal.z); k.banner.position.set(0, 1.9, this.goal.z);
    this.scenery(k, at(-4.5), at(f.length + 3)); this.root.add(...k.turf, k.lava, k.glob, ...k.spiky, k.stone, ...k.flyer, k.block, k.used, k.shroom, k.loot, k.pole, k.banner, ...k.small, ...k.trees, k.back, ...k.hills, ...k.far, k.clouds, ...k.beasts, k.castle);
  }
  /* Allt bakom banan. a och b = var det börjar och slutar. */
  scenery(k, a, b) {
    const len = a - b, spread = (gap, fn) => Array.from({ length: Math.floor(len / gap) }, (_, i) => fn(a - (i + 0.5) * gap, i)), open = z => !this.pits.some(([p, q]) => z < this.at(p) + 1 && z > this.at(q) - 1), goal = this.goal.z;
    lay(k.back, spread(8, (z, i) => [-7.6, 0.5 + [0, 0.5, 0.5, 0, 1, 1, 0.5][i % 7], z]));
    const top = z => 0.5 + [0, 0.5, 0.5, 0, 1, 1, 0.5][Math.floor((a - z) / 8) % 7];
    k.small.forEach((m, j) => lay(m, spread([6.5, 5, 7, 24][j], (z, i) => [-1.15, 0, z + 2 * hash(i, j + 1), { s: 0.85 + 0.3 * hash(i, j + 4) }]).filter(q => open(q[2]))));
    k.trees.forEach((m, j) => lay(m, spread([9, 15, 12][j], (z, i) => { const q = z + 5 * hash(i, j + 11), s = 0.75 + 0.45 * hash(i, j + 14); return [-4.6 - 4.5 * hash(i, j + 17), top(q), q, { s }]; }).filter(q => Math.abs(q[2] - goal + 7) > 7)));
    k.hills.forEach((m, j) => lay(m, spread(26, (z, i) => [-17 - j * 1.2, -1.5, z - j * 9 + 5 * hash(i, j), { s: 0.9 + 0.35 * hash(i, j + 2), color: ['#6fd27a', '#8fdc6a', '#5fc49a'][j] }])));
    k.far.forEach((m, j) => lay(m, spread(33, (z, i) => [-38 - j * 3, -3, z - j * 16, { s: [1, 0.9 + 0.4 * hash(i, j + 5), 1], color: ['#a4c8f4', '#bdb4f4'][j] }])));
    lay(k.clouds, spread(12, (z, i) => [-13 - 13 * hash(i, 31), 8 + 6 * hash(i, 32), z, { s: 0.7 + 0.6 * hash(i, 33) }])); this.herd = k.beasts.map((m, j) => { const list = spread(34, (z, i) => [-4.2 - 1.6 * hash(i, j + 21), 0, z - j * 14, 1]).filter(q => Math.abs(q[2] - goal + 7) > 8); for (const q of list) q[1] = top(q[2]); m.count = Math.min(10, list.length); return list; });
    k.castle.position.set(-9, 1, goal - 7.5); k.castle.rotation.y = P / 2; k.castle.scale.setScalar(0.92);
  }

  /* ---------- Så går det ---------- */
  hit(i) {
    const q = this.things[i.n];
    if (i.kind === 'svamp') return this.eat(q); if (i.big) return this.smash(q); if (i.kind === 'dyno') sound.whoosh();
  }
  miss(i) {
    this.chain = 0; const p = player, q = this.things[i.n]; if (i.kind === 'svamp') { q.drop = this.clock; return; } if (i.kind === 'fraga' || i.kind === 'flagga') return;
    if (i.kind === 'grop') { q.lost = true; return; } this.sore = i; if (i.kind === 'dyno') this.bonk(p);
  }
  /* Krockar: stenen går sönder, och figuren snubblar men springer vidare */
  bonk(p) { const q = this.things[this.sore.n]; this.sore = null; p.stumble = 1; this.slow = 0.35; shake(0.35); sound.thud(); this.blip([420, 300, 210], 0.07); if (q.i.kind === 'block') this.smash(q, true); else { p.airT = 0.5; this.arc = { HEIGHT: 0.7, TIME: 0.5 }; ring(p.x, ['#ffffff', '#b497ff'], 12, 4); } }
  smash(q, sad) {
    q.gone = this.clock; const [y, colors] = q.i.kind === 'dyno' ? [2, [RED, AMBER, '#b92a48']] : q.i.kind === 'block' ? [0.9, [STONE, SLATE, '#cfdcf0']] : [0.8, [LILAC, NIGHT, WHITE]];
    spray({ x: 0, y, z: -0.6, n: 26, shape: 'ruta', color: colors, area: 0.7, speed: [3, 8], up: [2, 8], size: [0.3, 0.16], life: 0.95, gravity: 15, spin: 9 }); sound.crash?.(); sound.noise(0.18, 0.5, 420); if (!sad) { punch(0.5); shake(0.35); this.blip([330, 495, 660], 0.05); }
  }
  eat(q) { q.gone = this.clock; this.grown = this.clock; this.blip([196, 294, 392, 247, 370, 494, 311, 466, 622, 784], 0.065); punch(1); cheer(); on.say('Du är en jätte!', 1500); ring(player.x, [LILAC, GOLD, WHITE], 26, 6); }
  /* Pipljud i ett gammalt tv-spel */
  blip(list, step, vol = 0.13) { list.forEach((n, i) => sound.tone(n, { len: step * 1.5, vol, type: 'square', at: i * step })); }
  jump(p) {
    const f = this.rules; if (!f.on || f.over || !this.flat) return false; if (this.held || this.fall) return true; const now = f.now, i = f.next, near = i && i.need === 'hopp' && i.t - now < 0.8, end = near ? this.place(i) + (i.kind === 'grop' ? HOLE : 0.12) + 0.06 - now : 0;
    // Hoppet sträcks ut så att det räcker över nästa hinder, även när man hoppar tidigt
    this.arc = near && i.kind === 'flagga' ? { HEIGHT: 3.3, TIME: clamp((this.place(i) - now) * 1.75, 0.9, 1.7) } : { HEIGHT: this.giant ? 2.7 : near && i.kind === 'svamp' ? 1.8 : 2.15, TIME: clamp(end, 0.86, 1.35) };
    this.from = this.up ? p.y : 0; this.up = null; p.airT = 0; p.spin = near && Math.random() < 0.3 ? 1 : p.spin; ring(p.x, env.dust, 7, 2.4); sound.tone(this.giant ? 150 : 270, { to: this.giant ? 330 : 640, len: 0.17, type: 'square', vol: 0.12 }); return true;
  }

  carry(dt, p) {
    const f = this.rules; this.clock += dt; this.slow = Math.max(0, this.slow - dt); if (!f.on || f.over || !this.flat) return; const now = f.now, t = this.clock; p.arms = 0.12; p.pose = null; p.mood = undefined; p.tilt = 0;
    // Jätten: växer och krymper i steg, som i ett gammalt tv-spel
    if (this.giant && now > f.giant[1] && p.airT < 0) { this.shrunk = t; this.blip([622, 494, 392, 311, 247, 196], 0.06); }
    const g = this.giant ? t - this.grown : t - this.shrunk, k = this.giant ? [1.5, 1.1, 1.8, 1.4, 2.1, 1.7, GIANT] : [1.7, 2, 1.4, 1.7, 1.1, 1.4, 1]; p.size = this.grown < 0 ? 1 : k[Math.min(6, Math.floor(g / 0.085))];
    if (this.giant) { p.mood = 'skratt'; if ((this.tread -= dt) < 0 && p.airT < 0) { this.tread = 0.27; shake(0.16); sound.noise(0.09, 0.4, 150); sound.tone(85, { to: 46, len: 0.12, vol: 0.3, type: 'sine' }); ring(p.x, env.dust, 7, 3.2); } }
    // Skuttet från en räddning börjar högre upp
    if (p.airT >= 0) p.y = Math.max(0, p.y + (this.from ?? 0) * (1 - p.airT)); else this.from = 0;
    // Huvudet slår i frågeblocken
    if (p.airT >= 0 && p.airT < 0.5 && p.y >= BUMP && !this.giant) { const z = -this.root.position.z, q = this.blocks.reduce((a, b) => (Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a), { z: 1e9 }); if (Math.abs(q.z - z) < 0.75) { p.airT = 1 - p.airT; p.y = BUMP; this.knock(q); } }
    // Hålen: den som missar ramlar i lavan och skjuter upp igen med rök i baken
    const hole = this.things.find(q => q.lost && now > this.place(q.i) - HOLE + 0.03); if (hole && p.airT < 0) { hole.lost = false; this.fall = { t: 0, y: 0 }; this.blip([520, 440, 360, 280, 200], 0.06); }
    if (this.fall) { const q = this.fall; q.t += dt; q.y = -16 * q.t * q.t; p.airT = -1; p.y = q.y; p.pose = 'studs'; p.tuck = 0; p.mood = 'oj'; if (q.y < PIT + 0.1) { this.fall = null; this.up = { t: 0 }; sound.noise(0.5, 0.6, 3200); this.blip([240, 480, 720, 960], 0.05); shake(0.4); spray({ x: 0, y: PIT + 0.2, z: 0, n: 26, shape: ['ruta', 'prick'], color: [LAVA, GOLD, '#fff0a0'], area: 0.5, speed: [1, 4], up: [4, 9], size: [0.26, 0.1], life: 0.9, gravity: 14, glow: true }); } }
    if (this.up) { const q = this.up; q.t += dt; const u = Math.min(1, q.t / 1.05); p.y = mix(PIT, 0, u) + 4 * 3.3 * u * (1 - u); p.airT = -1; p.pose = 'studs'; p.tuck = 0.2 + 0.7 * Math.sin(P * u); p.mood = 'oj'; if (Math.random() < dt * 34) spray({ x: 0, y: p.y + 0.5, z: 0.3, n: 1, shape: 'moln', color: ['#4a4458', '#8f8a9c'], area: 0.12, speed: 0.6, up: [0.2, 1], size: [0.35, 0.6], life: 0.7, alpha: 0.8 }); if (u >= 1) { this.up = null; p.y = 0; p.land = 1; p.big = true; sound.land(1); ring(p.x, env.dust, 14, 4); } }
    if (this.sore && now > this.place(this.sore) - 0.1) this.bonk(p);
    // Svampen som man missade studsar ned till figuren i stället
    const c = this.cap; if (c.drop && !c.gone && t - c.drop > 0.26) this.eat(c);
    // Flaggstången: figuren glider ned och flaggan åker upp
    const goal = this.place(this.goal.i); if (!this.held && !this.done && now >= goal - 0.03) { this.held = { y: p.y, t: 0, from: p.y, good: p.y > 1 }; p.airT = -1; if (this.held.good) { slowDown(0.25, 0.5); punch(0.6); } sound.tone(1400, { to: 420, len: Math.max(0.3, p.y * 0.28), type: 'square', vol: 0.1 }); }
    if (this.held) { const q = this.held; q.t += dt; q.y += clamp(1 - q.y, -dt * 3.6, dt * 5); p.airT = -1; p.y = q.y; p.pose = 'stang'; p.mood = 'skratt'; if (q.y === 1 && q.t > 0.75) { this.held = null; this.done = t; this.arc = { HEIGHT: 0.7, TIME: 0.55 }; this.from = 1; p.airT = 0; this.blip([523, 659, 784, 1047], 0.09); this.fire = 0; cheer(); } }
  }
  /* Alla sju blocken i raden hoppar till efter varandra, och ur vart och ett far ett mynt */
  knock(b) { if (b.hit) return; sound.thud(); punch(0.25); const row = this.blocks.filter(q => q.q === b.q); row.forEach(q => { q.hit = this.clock + Math.abs(row.indexOf(q) - row.indexOf(b)) * 0.07 + 0.001; }); this.blip([988, 1319], 0.08); }

  /* ---------- Bilden ---------- */
  /* Byter mellan 3D och 2D när rutorna är som störst */
  flip(flat) { this.flat = flat; this.snap = 0.14; borrow(flat ? SUN : null); this.root.visible = flat; if (flat) this.blip([262, 330, 392, 523, 659, 784], 0.055); }
  paint(dt) {
    const f = this.rules, k = kit, p = player, now = f.now, t = (this.time += dt), clock = this.clock, z0 = this.root.position.z, L = bild.look.pixel; this.snap -= dt;
    if (f.over) { if (this.flat) { this.flip(false); this.left = 0; } this.left += dt; L.value = mix(BIG, 0, smooth(0.05, 0.6, this.left)); return; }
    if (!this.flat) { L.value = 1 + (BIG - 1) * clamp(t / FLIP, 0, 1) ** 2; if (t < FLIP) return; this.flip(true); }
    const inn = smooth(0.06, 0.6, t - FLIP), out = clamp((now - f.length) / (0.34) + 1, 0, 1); L.value = Math.max(mix(BIG, PIX, inn), mix(PIX, BIG, out * out));
    // Hindren som rör sig: två bilder var, som i ett gammalt tv-spel
    const frame = Math.floor(t * 7) % 2; this.spikys.forEach((q, i) => k.spiky.forEach((m, j) => { const walk = clamp(-(z0 + q.z) / 14, -0.2, 1) * 1.6; put(m, i, 0, q.gone || j !== frame ? -99 : 0, q.z - walk); })); this.flyers.forEach((q, i) => k.flyer.forEach((m, j) => put(m, i, 0, q.gone || j !== frame ? -99 : (q.i.big ? 2.2 : 2.02) + 0.09 * Math.sin(t * 7 + i), q.z - clamp(-(z0 + q.z) / 14, -1, 1) * 3)));
    this.stones.forEach((q, i) => { const z = z0 + q.z; put(k.stone, i, 0, q.gone ? -99 : 0, q.z, { rx: !q.i.big && z < 0 && z > -5 ? 0.03 * Math.sin(t * 40) * (1 + z / 5) : 0 }); });
    for (const m of [...k.spiky, ...k.flyer, k.stone]) m.instanceMatrix.needsUpdate = true;
    this.blocks.forEach((b, i) => { const q = b.hit ? clock - b.hit : -1, up = q > 0 && q < 0.24 ? 0.45 * Math.sin(P * q / 0.24) : 0; if (q > 0 && !b.paid) { b.paid = true; this.loot.push({ z: b.z, y: b.y + 0.8, t: 0 }); sound.star(this.loot.length % 7 * 2); } put(k.block, i, 0, q > 0 ? -99 : b.y + 0.02 * Math.sin(t * 5 + i), b.z); put(k.used, i, 0, q > 0 ? b.y + up : -99, b.z); }); k.block.instanceMatrix.needsUpdate = k.used.instanceMatrix.needsUpdate = true;
    this.loot = this.loot.filter(q => (q.t += dt) < 0.75); for (let i = 0; i < 8; i++) { const q = this.loot[i]; put(k.loot, i, 0, q ? q.y + 9 * q.t - 12 * q.t * q.t : -99, q?.z ?? 0, { ry: q ? q.t * 15 : 0 }); } k.loot.instanceMatrix.needsUpdate = true;
    this.pits.forEach(([a, b], i) => { for (let j = 0; j < 4; j++) { const q = (t * (0.5 + 0.13 * j) + j * 0.27 + i * 0.4) % 1; put(k.glob, i * 4 + j, (j % 2 ? 1 : -1) * 0.6, PIT - 0.25 + 1.1 * Math.max(0, Math.sin(P * q * 1.6)), this.at(mix(a, b, 0.2 + 0.2 * j)), { rx: t * 2 + j }); } }); k.glob.instanceMatrix.needsUpdate = true;
    k.coins.take(now, q => (this.giant ? q.y < 4.4 : Math.abs(p.y + 0.95 - q.y - 0.2) < 1.15)); k.coins.move(t);
    const c = this.cap, d = c.drop ? clamp((clock - c.drop) / 0.26, 0, 1) : 0; k.shroom.visible = !c.gone; k.shroom.position.set(0, mix(1.55 + 0.12 * Math.sin(t * 5), p.y + 0.4, d) + 1.1 * Math.sin(P * d), mix(c.z, -z0, d)); k.shroom.scale.setScalar(1 + 0.05 * Math.sin(t * 10));
    const up = this.done ? 1 : this.held ? smooth(0, 1, this.held.good ? (this.held.from - this.held.y) / Math.max(0.1, this.held.from - 1) : this.held.t / 0.75) : 0; this.raised += (up - this.raised) * damp(8, dt); k.banner.position.y = mix(1.9, 6.85, this.raised); k.banner.scale.z = 1 + 0.06 * Math.sin(t * 9);
    if (this.done && (this.fire -= dt) < 0) { this.fire = 0.28; const z = -3 - 9 * Math.random(), y = 4.5 + 3.5 * Math.random(), color = [[RED, GOLD], [SKY, WHITE], [LILAC, '#ff63b4'], [FRESH, GOLD]][Math.floor(Math.random() * 4)]; spray({ x: -3, y, z, n: 30, shape: 'ruta', color, area: 0.1, speed: [2.4, 5.6], up: [-4, 5], size: [0.34, 0.12], life: 1.1, gravity: 2.5, drag: 1.2, spin: 0 }); sound.noise(0.25, 0.3, 900); sound.tone(700 + 500 * Math.random(), { to: 200, len: 0.2, type: 'square', vol: 0.06 }); }
    // Djuren i bakgrunden skuttar
    this.herd.forEach((list, j) => { const m = k.beasts[j]; for (let i = 0; i < m.count; i++) { const [x, y, z, s] = list[i], hop = Math.max(0, Math.sin(t * 5 + i * 2)); put(m, i, x, y + 0.35 * hop, z, { ry: j ? P - 0.6 : 0.5, s }); } m.instanceMatrix.needsUpdate = true; });
  }
  stop() { bild.look.pixel.value = 0; borrow(); const k = kit; if (k) this.root.remove(...k.turf, k.lava, k.glob, ...k.spiky, k.stone, ...k.flyer, k.block, k.used, k.shroom, k.loot, k.pole, k.banner, ...k.small, ...k.trees, k.back, ...k.hills, ...k.far, k.clouds, ...k.beasts, k.castle, k.coins.mesh); }
}
