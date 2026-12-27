/* Lianerna: djungelns egen bana. En bred flod har spolat bort stigen. Figuren griper tag i en lian med handen uppe, svingar sig över vattnet och
   släpper med ett hopp som blir en volt. Den som missar en lian landar på en flodhäst, som studsar hen vidare. */
import { clamp, damp, mix, smooth } from '../util.js';
import { sound } from '../sound.js';
import { air, burst, env, build, blank, ball, Mesh, THREE, V3, worlds } from '../world.js';
import { blade, dusted, fade, limb, lump, rbox, spin, turned } from '../former.js';
import { spray } from '../grafik/partiklar.js';
import { shot } from '../grafik/tagning.js';
import { makeWater, waterShape } from '../grafik/vatten.js';
import { handAt } from '../avatar.js';
import { ring } from '../effekter.js';
import { player, punch, shake, slowDown } from '../spel/lage.js';
import { OwnTrack } from './bana.js';
import { lay, many, put } from '../grafik/mangd.js';
import { Ravine, Treats } from './delar.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], STONE = '#b3ab8d', DARK = '#857e64', LIGHT = '#d2c9a6', MOSS = '#6ea63f', LEAF = '#3f9440', FRESH = '#6cb84a', VINE = '#4a8a35', GOLD = '#f7c23c', INK = '#2c2a22', RED = '#c8442f', TEAL = '#2fa79b';
/* LONG = lianens längd ned till händerna, HANDS = händernas höjd när fötterna är i marknivå, RIVER = vattenytan, BACK = flodhästens rygg när den kommer upp,
   PRESS = så många sekunder trycks den ned, och SINK = så djupt */
const LONG = 11, HANDS = 1, RIVER = -3.2, BACK = -2.3, PRESS = 0.2, SINK = 0.42, FRUIT = [0.16, 0.33, 0.5, 0.67, 0.84], ARC = [0.28, 0.52, 0.76];
const FOLLOW = shot(0.8, 6.9, 2.35, [0, 0.6, -3.1], { fov: 5, soft: 0.5, lift: 0.72 });
const tilted = new THREE.Euler(0, 0, 0, 'YXZ'), down = V3(0, -1, 0), a3 = V3(), b3 = V3(), to = V3(), size = V3(), way = new THREE.Quaternion(), m4 = new THREE.Matrix4();

/* ---------- Formerna byggs en gång ---------- */
let kit = null;
const mossy = (c, from = 0.55) => dusted(c, MOSS, from, from + 0.2);
function make() {
  const leaf = blade(0.42, 0.11, { segs: 3, lift: 0.3, bend: 0.9 }), big = blade(1.3, 0.3, { segs: 5, lift: 0.7, bend: 2, fold: 0.25 }), dot = new THREE.IcosahedronGeometry(1, 1);
  const sprig = (x, y, z, turn, s = 1, color = LEAF, tip = 0) => [leaf, color, [x, y, z], [0, turn, tip], [s, s, s]];
  // Lianen hänger från origo. Längst ned delar den sig i två öglor av guld, en för varje hand.
  const fork = -LONG + 1.05, rope = Array.from({ length: 9 }, (_, i) => [0.07 * Math.sin(i * 1.9) * (i < 8 ? 1 : 0), fork * i / 8, 0.07 * Math.cos(i * 1.4) * (i < 8 ? 1 : 0)]);
  const vine = build([[limb(rope, 0.075, 7), fade('#7cae45', '#4a7d33', fork, 0)], ...Array.from({ length: 17 }, (_, i) => sprig(0, fork * (i + 0.6) / 17, 0, i * 2.4, 1.1 + 0.3 * (i % 3), i % 3 ? LEAF : FRESH, 0.3)),
    [lump([[0, 0, 0, 0.13], [0.03, 0.1, 0, 0.1]], { detail: 2 }), '#7a5536', [0, fork, 0]], ...spin(5, a => [[leaf, FRESH, [0, fork, 0], [0, a, 0.5], [1.5, 1.5, 1.5]]]),
    ...[-1, 1].flatMap(s => [[limb([[0, fork, 0], [s * 0.34, fork - 0.34, 0], [s * 0.47, -LONG + 0.28, 0], [s * 0.47, -LONG + 0.12, 0]], [0.055, 0.05, 0.045, 0.045], 7), '#6fa040'], sprig(s * 0.4, fork - 0.45, 0, s > 0 ? 0 : P, 1, FRESH, 0.2),
      [new THREE.TorusGeometry(0.135, 0.042, 8, 18), GOLD, [s * 0.47, -LONG, 0], [0, P / 2, 0], I, 1.55]])], 'ingen');

  // Trädet står på stranden och sträcker en gren ut över floden. Grenen sitter i origo, så att den passar varje lian.
  const crown = (balls, low, high, detail = 6) => { const ys = balls.map(b => b[1]); return [lump(balls, { k: 0.4, detail, rough: 0.14, freq: 2 }), fade(low, high, Math.min(...ys) - 1.4, Math.max(...ys) + 1.3)]; }, top = 10.4;
  const tree = build([[limb([[8.6, -1.6 - top, 0], [8.1, 1.4 - top, 0.1], [8.4, 4.6 - top, -0.15], [7.9, 7.6 - top, 0], [6.4, 9.6 - top, 0]], [1.5, 0.9, 0.78, 0.72, 0.62], 11), fade('#5a3e29', '#9c6f47', -top, -1)],
    [limb([[6.6, -0.95, 0], [4.4, 0.15, 0.1], [1.8, 0.42, 0], [0, 0.3, 0], [-2, 0.72, 0], [-3.7, 1.5, 0]], [0.62, 0.47, 0.42, 0.36, 0.27, 0.12], 9), fade('#85603c', '#b08553', -0.6, 1)], [limb([[7.9, -2.6, 0], [9, 0.6, 0.4], [10.6, 2.4, 0.6]], [0.5, 0.34, 0.16], 8), '#85603c'],
    ...[[6.7, 1.1], [6.6, -1.2], [7.6, 1.9], [9.9, 1.4], [9.6, -1.7]].map(([x, z]) => [limb([[8.35, 1.7 - top, z * 0.25], [(8.3 + x) / 2, 0.75 - top, z * 0.6], [x, -0.35 - top, z], [x - 0.2, -1.4 - top, z * 1.05]], [0.26, 0.27, 0.19, 0.1], 7), '#7b5838']),
    crown([[8.3, 3.2, 0, 2.5], [6, 2.6, 0.8, 1.7], [10.4, 2.5, -0.5, 1.9], [8.2, 2.6, -2.1, 1.7], [8.9, 2.4, 2, 1.7]], '#2b7a3c', '#86c84f', 8), crown([[-3.6, 1.9, 0, 1.25], [-4.9, 1.6, 0.4, 0.95], [-2.4, 1.9, -0.5, 0.95]], '#2f7d3a', '#8fd055', 5), crown([[2.4, 1.3, 0.1, 0.85], [1.5, 1.35, -0.4, 0.62], [3.4, 1.3, 0.3, 0.7]], '#2f7d3a', '#86c84f', 5),
    ...[[4.9, -0.2], [3.1, 0.1], [-1.5, 0.2], [-2.9, 0.7], [5.8, -0.7]].flatMap(([x, y], i) => [[limb([[x, y, 0.2], [x + 0.1, y - 1.2 - i % 3 * 0.5, 0.25], [x, y - 2.2 - i % 3 * 0.8, 0.2]], [0.045, 0.04, 0.025], 5), VINE], ...[0.6, 1.2, 1.8].map((d, j) => sprig(x + 0.05, y - d - i % 3 * 0.25, 0.22, j * 2.2 + i, 1.2, j % 2 ? FRESH : LEAF))]),
    ...[-1.1, 1.2, 4, -2.6].flatMap((x, i) => spin(3, a => [[leaf, i % 2 ? FRESH : LEAF, [x, 0.62 + (x < 0 ? 0.2 : 0), 0], [0, a + i, 0.4], [1.7, 1.7, 1.7]]]))], 'form');

  // Tempelplattformen mellan svingarna: slitna stenplattor på pelare, med facklor och mossa. Nio meter lång, och överkanten i marknivå.
  const slab = (x, z, w, d, i) => [rbox(w - 0.05, 0.36, d - 0.05, 0.08), [STONE, LIGHT, '#c3ba99', '#a59d80'][(i * 7) % 4], [x, -0.18 + (i * 5 % 3) * 0.012, z], [0, 0, 0]];
  const pier = build([...Array.from({ length: 5 }, (_, r) => [-1, 0, 1].map(c => slab(c * 1.52, -3.6 + r * 1.8, 1.52, 1.8, r * 3 + c + 1))).flat(), [rbox(4.25, 0.85, 8.6, 0.12), fade('#5f5a46', DARK, -1.1, -0.4), [0, -0.72, 0]], [rbox(4.75, 0.24, 9.1, 0.08), mossy(STONE, 0.4), [0, -0.46, 0]],
    ...[-3.6, 0, 3.6].flatMap((z, i) => [-1, 1].flatMap(s => [[turned([[0.7, -4], [0.62, -3.2], [0.56, -1.3], [0.68, -1.05]], { sides: 12, lobes: 6 }), fade('#5c6b45', '#a79f82', -3.4, -1.6), [s * 1.45, 0, z]], [turned([[0.86, -3.45], [0.9, -3.3], [0.78, -3.1]], { sides: 12 }), '#7fae55', [s * 1.45, 0, z]]])),
    ...[-1, 1].flatMap(s => [...[-3.4, -1.1, 1.6, 3.3].map((z, i) => [lump([[0, 0, 0, 0.3], [0.05, -0.02, 0.4, 0.24], [0, 0.02, -0.38, 0.22]], { detail: 2, k: 0.2 }), i % 2 ? MOSS : '#5b9440', [s * 2.3, -0.12, z], O, [0.8, 0.55, 1.1]]), ...[-2.4, 0.4, 2.6].flatMap((z, i) => [[limb([[s * 2.36, -0.15, z], [s * 2.48, -0.9, z + 0.05], [s * 2.42, -1.7 - i * 0.3, z]], [0.05, 0.045, 0.02], 5), VINE], ...[0.4, 0.8, 1.2, 1.6].map((d, j) => sprig(s * 2.44, -d, z, j * 2.3 + i, 1, j % 2 ? FRESH : LEAF))]),
      ...[-4.05, 4.05].flatMap(z => [[rbox(0.52, 0.75, 0.52, 0.09), DARK, [s * 2.05, 0.3, z]], [rbox(0.62, 0.14, 0.62, 0.05), TEAL, [s * 2.05, 0.7, z]], [turned([[0.12, 0.76], [0.27, 0.92], [0.29, 1], [0.2, 1.02]], { sides: 10 }), GOLD, [s * 2.05, 0, z]], [lump([[0, 1.14, 0, 0.17], [0.03, 1.36, 0, 0.11], [0, 1.54, 0, 0.05]], { k: 0.12, detail: 2 }), '#ff8a2a', [s * 2.05, 0, z], O, I, 2.2], [ball, '#ffe27a', [s * 2.05, 1.12, z], O, [0.1, 0.14, 0.1], 2.4]])])], 'form');

  // Flodens strand: jord med stenar, rötter och blad som hänger över kanten. Sidan vetter åt höger och är åtta meter.
  const soil = (len, list) => list.map(([p, y, r], i) => [p, y, r, i]), rocks = [[-3.4, -2.9, 0.75], [-1.9, -3.2, 0.95], [-0.2, -2.8, 0.7], [1.4, -3.2, 1], [3, -2.9, 0.8], [-2.6, -1.5, 0.5], [0.7, -1.6, 0.55], [2.3, -1.2, 0.42], [-0.9, -0.8, 0.36], [3.6, -1.5, 0.45]];
  const lumpOf = (r, i) => lump([[0, 0, 0, r], [r * 0.7, -r * 0.2, 0.1, r * 0.62], [-r * 0.6, 0.05, -0.05, r * 0.66]], { detail: r > 0.6 ? 3 : 2, k: r * 0.4, rough: 0.05, freq: 5 });
  const bankOf = (put, len) => [...soil(len, rocks).map(([p, y, r, i]) => [lumpOf(r, i), i % 3 === 2 ? fade('#6d5334', '#94733f', y - r, y + r) : dusted(['#8f8a74', '#7d7761'][i % 2], y < -2.4 ? '#7fae55' : MOSS, 0.35, 0.65), ...put(p, y, 0.1)]),
    ...[-3.2, -1.2, 0.9, 2.9].map((p, i) => { const q = put(p, 0, 0.3); return [limb([[-0.2, 0.05, 0], [0.18, -0.5, 0.1], [0.05, -1.3, 0.3 * (i % 2 ? 1 : -1)], [0.22, -2.4, 0.1], [0.1, -3.3, 0]], [0.13, 0.11, 0.09, 0.07, 0.05], 6), '#7b5838', q[0], q[1]]; }),
    ...[-3.5, -2.1, -0.7, 0.7, 2.1, 3.5].map((p, i) => [lump([[0, 0, 0, 0.42], [0.1, -0.04, 0.55, 0.34], [-0.05, 0.02, -0.5, 0.36]], { detail: 2, k: 0.3 }), ['#6ea63f', '#5d9a45', '#7fb84a'][i % 3], ...put(p, -0.06, 0.02), [0.95, 0.62, 1.15]]),
    ...[-3, -1.6, 0.1, 1.5, 3.1].flatMap((p, i) => { const q = put(p, 0.02, 0.24); return [-0.7, 0, 0.7].map((t, j) => [big, fade(i % 2 ? LEAF : '#4aa845', '#a5d75c', -0.8, 0.5), q[0], [0, (q[1][1] ?? 0) + t + 0.2 * Math.sin(i), -0.25], [0.6 + 0.12 * j, 0.7, 0.75]]); })];
  const side = build([[rbox(0.8, 5.2, 8.3, 0.1), fade('#4a3521', '#94703f', -3.6, -0.2), [-0.42, -2.55, 0]], ...bankOf((p, y, out) => [[out - 0.12, y, p], O], 8)], 'ingen');
  const end = build([[rbox(13.8, 5.2, 0.8, 0.1), fade('#4a3521', '#94703f', -3.6, -0.2), [0, -2.55, -0.42]], ...[-4.3, 4.3].flatMap(c => bankOf((p, y, out) => [[c + p, y, out - 0.12], [0, -P / 2, 0]], 8)),
    ...Array.from({ length: 5 }, (_, i) => [rbox(1.46, 0.5, 0.72, 0.1), i % 2 ? STONE : LIGHT, [-3 + i * 1.5, -0.22, -0.18], [0, (i % 3 - 1) * 0.04, 0]]), ...[-2, 0.1, 2].map((x, i) => [rbox(1.9, 0.9, 0.5, 0.1), i % 2 ? DARK : '#9a9276', [x, -0.95 - (i % 2) * 0.15, 0]])], 'ingen');

  // Flodhästen: origo är överst på ryggen, och den tittar mot figuren som kommer springande
  const hide = fade('#7c6f94', '#b5a6cc', -1.4, 0.1), hippo = build([[lump([[0, -0.95, -0.2, 0.98], [0, -0.95, -1, 0.85], [0, -0.92, 0.55, 0.85], [0.35, -1.05, 0, 0.75], [-0.35, -1.05, 0, 0.75]], { k: 0.5, detail: 6 }), blank(hide, 0.4)],
    [lump([[0, -0.36, 1.35, 0.5], [0, -0.6, 1.95, 0.46], [0.28, -0.58, 2.1, 0.32], [-0.28, -0.58, 2.1, 0.32], [0, -0.7, 0.9, 0.55]], { k: 0.32, detail: 6 }), blank(fade('#8b7ca6', '#c3b4d8', -1, 0.1), 0.4)], [limb([-0.34, -0.2, 0, 0.2, 0.34].map(x => [x, -0.78 + x * x * 0.9, 2.38 - x * x * 0.9]), 0.035, 6), '#5c4b75'],
    ...[-1, 1].flatMap(s => [[ball, '#fffdf2', [s * 0.25, 0.04, 1.46], O, [0.15, 0.17, 0.12], 1.1], [ball, INK, [s * 0.24, 0.05, 1.555], O, [0.08, 0.1, 0.05]], [ball, '#ffffff', [s * 0.215, 0.1, 1.6], O, [0.028, 0.03, 0.02], 1.25], [ball, '#9d8db8', [s * 0.25, 0.14, 1.4], [0.5, 0, 0], [0.17, 0.1, 0.13]], [ball, '#a899c0', [s * 0.42, 0.1, 1.05], [0, 0, s * -0.5], [0.13, 0.18, 0.08]], [ball, '#f3b6c6', [s * 0.43, 0.1, 1.11], [0, 0, s * -0.5], [0.08, 0.12, 0.05]],
      [ball, '#6d5f86', [s * 0.2, -0.36, 2.36], [0.4, 0, 0], [0.07, 0.09, 0.05]], [ball, '#f3a8bd', [s * 0.45, -0.52, 1.75], O, [0.12, 0.09, 0.1], 1.05], [rbox(0.09, 0.15, 0.06, 0.02), '#fffdf2', [s * 0.13, -0.86, 2.34]]]), ...spin(6, a => [[ball, '#c3b4d8', [Math.cos(a) * 0.35, -0.03 - 0.03 * (a % 2), -0.35 + Math.sin(a) * 0.35], O, [0.11, 0.025, 0.09]]])], 'ingen');

  // Krokodilen: käkarna gapar från origo och framåt (+z). Överkäken är en egen del, så att den kan klappa ihop.
  const tooth = new THREE.ConeGeometry(0.05, 0.17, 5), rowOf = (y, flip) => [-1, 1].flatMap(s => [0.42, 0.62, 0.82, 1.02, 1.2].map((z, i) => [tooth, '#fffdf2', [s * (0.245 - z * 0.05), y, z], [flip ? P : 0, 0, 0], I, 1.1]));
  const scale = fade('#2f6f33', '#74b34a', -0.3, 0.45), low = build([[lump([[0, -0.1, 0.2, 0.28], [0, -0.1, 0.5, 0.25], [0, -0.1, 0.8, 0.23], [0, -0.1, 1.12, 0.21]], { k: 0.5, detail: 5 }), blank(fade('#d9e29a', '#6fae48', -0.3, 0), 0.35), O, O, [1, 0.62, 1]], [lump([[0, 0.02, 0.35, 0.2], [0, 0.02, 0.75, 0.16], [0, 0.02, 1.1, 0.13]], { k: 0.2, detail: 4 }), '#f08fa0', O, O, [1, 0.35, 1]], ...rowOf(0.09, false),
    [lump([[0, -0.05, -0.1, 0.33], [0, -0.1, -0.7, 0.42], [0, -0.12, -1.4, 0.46], [0, -0.1, -2, 0.36]], { k: 0.4, detail: 5 }), blank(scale, 0.35)], ...[-0.35, -0.7, -1.05, -1.4, -1.75].flatMap((z, i) => [-1, 1].map(s => [new THREE.ConeGeometry(0.07, 0.18, 4), '#2f6b2f', [s * 0.12, 0.3 + (i % 2) * 0.02, z]]))], 'ingen');
  const high = build([[lump([[0, 0.12, 0.12, 0.31], [0, 0.09, 0.5, 0.24], [0, 0.08, 0.82, 0.21], [0, 0.09, 1.16, 0.21], [0.09, 0.15, 1.25, 0.1], [-0.09, 0.15, 1.25, 0.1]], { k: 0.42, detail: 5 }), blank(scale, 0.35), O, O, [1, 0.72, 1]], ...rowOf(-0.05, true), ...[-1, 1].flatMap(s => [[ball, '#8cc450', [s * 0.18, 0.33, 0.1], O, [0.16, 0.17, 0.16]], [ball, '#fff3a0', [s * 0.24, 0.38, 0.17], O, [0.12, 0.13, 0.1], 1.1], [ball, INK, [s * 0.3, 0.39, 0.23], [0, s * 0.6, 0], [0.04, 0.085, 0.04]], [ball, '#2f6b2f', [s * 0.08, 0.26, 1.27], O, [0.035, 0.03, 0.03]]])], 'ingen');

  // Frukten som ligger som en båge längs svingen
  const fruit = build([...[-1, 0, 1].map(i => [limb([[0, 0.17, 0], [i * 0.1 + 0.02, 0.06, 0.1], [i * 0.15 + 0.02, -0.08, 0.13], [i * 0.17 + 0.02, -0.2, 0.07]], [0.03, 0.07, 0.072, 0.02], 7), GOLD, O, [0, i * 0.35, 0], [1.25, 1.25, 1.25], 1.45]), [ball, '#7a5536', [0, 0.23, 0], O, [0.045, 0.07, 0.045]]], 'ingen');
  const monkey = worlds.djungel.extra.monkey;
  return { vine: many(vine, 10), tree: many(tree, 10, { shadow: false }), pier: many(pier, 7), ravine: new Ravine({ side, end, max: 22 }), water: new Mesh(waterShape(12.9, 150), makeWater({ deep: '#1b8a97', light: '#55c6bd', foam: '#eafff0', flow: 1.7, bank: 6.3 })),
    hippo: many(hippo, 10), low: many(low, 10, { shadow: false }), high: many(high, 10, { shadow: false }), fruit: new Treats(fruit), monkey: many(monkey, 20, { shadow: false }) };
}

/* Så rör sig kroppen: höjden över marknivån när lianen är z meter från sitt mitt, med svingens halva längd h */
const bow = (z, h) => Math.sqrt(LONG * LONG - h * h) - Math.sqrt(LONG * LONG - z * z);

export class Lianer extends OwnTrack {
  static warm() { return (kit ??= make()); }
  /* phase: mark = springer på en plattform, lian = håller i lian nummer n, flyg = efter släppet, fall = missade, studs = på väg upp från flodhästen */
  phase = 'mark'; n = 0; quick = 9; guide = false; reach = HANDS; sway = 0; splash = 0; y = 0;
  get locked() { return this.rules.on && !this.rules.over; }
  get rush() { return this.phase === 'lian' ? 0.32 * smooth(0.1, 0.5, Math.min(this.u, 1 - this.u) * 2) : 0; }
  shots() { return FOLLOW; }
  /* Pendeln går fortast längst ned och nästan stannar i topparna, så att det känns när det är dags att släppa */
  speed(d) { const v = super.speed(d), u = clamp(this.u ?? 0, 0, 1); return this.phase === 'lian' ? v * (0.62 + 1.15 * Math.sqrt(u * (1 - u))) : v; }
  /* Så långt in i svingen, 0 till 1 */
  get u() { const s = this.rules.swings?.[this.n]; return s ? (this.rules.now - s[0]) / (s[1] - s[0]) : 0; }
  held(n) { return this.rules.items.find(i => i.kind === 'grepp' && i.vine === n)?.hit === true; }

  build() {
    const k = Lianer.warm(), f = this.rules, S = f.speed, first = f.floors[0][1], last = f.floors.at(-1)[0], len = (last - first) * S; player.lane = 1;
    this.half = (f.swings[0][1] - f.swings[0][0]) * S / 2; this.top = HANDS + Math.sqrt(LONG * LONG - this.half * this.half);
    this.vines = f.swings.map(([a, b, s]) => ({ a, b, z: this.at((a + b) / 2), side: s, free: 0 })); const fruits = []; this.beasts = f.swings.map(([a, b]) => ({ t: mix(a, b, 0.42), up: 0, hit: -9 })); this.crocs = f.swings.map(([a, b], i) => ({ t: mix(a, b, 0.7), x: i % 2 ? 2.4 : 2.8, snapped: false }));
    lay(k.vine, this.vines.map(v => [0, this.top, v.z])); lay(k.tree, this.vines.map(v => [0, this.top, v.z, { ry: v.side > 0 ? 0 : P, s: [1, 1, 1] }]));
    lay(k.pier, f.floors.slice(1, -1).map(([a, b]) => [0, 0, this.at((a + b) / 2), { s: [1, 1, (b - a) * S / 9] }]));
    for (const [n, [a, b]] of f.swings.entries()) for (const u of FRUIT) fruits.push({ t: mix(a, b, u), y: bow((u - 0.5) * 2 * this.half, this.half) + 0.62, vine: n });
    for (const i of f.items) if (i.kind === 'slapp') for (const u of ARC) fruits.push({ t: i.t + u * f.fly, y: 4 * 1.7 * u * (1 - u) + 0.62, vine: -1 });
    k.fruit.lay(this.root, fruits, t => this.at(t));
    lay(k.hippo, this.beasts.map(b => [0, -9, this.at(b.t)])); lay(k.low, this.crocs.map(c => [c.x, -9, this.at(c.t)])); lay(k.high, this.crocs.map(c => [c.x, -9, this.at(c.t)]));
    this.apes = this.vines.flatMap(v => [[v.side * 3.1, this.top - 0.35, v.z], [v.side * -2, this.top + 0.25, v.z]]); lay(k.monkey, this.apes.map(q => [...q, { ry: q[0] > 0 ? -0.5 : 0.5, s: 1.2 }]));
    this.open(first, last); k.ravine.lay(this.root, this.at(first), this.at(last), 6.4); k.water.position.set(0, RIVER, (this.at(first) + this.at(last)) / 2); k.water.scale.z = (len + 0.6) / 150; k.water.receiveShadow = true;
    this.root.add(k.vine, k.tree, k.pier, k.water, k.hippo, k.low, k.high, k.monkey); burst(player.x, 0.3, 0, 30, env.dust, 6);
  }

  /* ---------- Så går det ---------- */
  hit(i) {
    if (i.kind === 'slapp') { if (this.fly && !this.fly.good) this.volt(); this.good2 = true; return; }
    if (this.phase === 'fall' && i.vine === this.n) this.grab(); sound.whoosh();
  }
  miss(i) {
    this.chain = 0; if (i.kind !== 'grepp') return;
    const f = this.rules, more = f.items.some(q => q.kind === 'grepp' && q.vine === i.vine + 1 && Math.abs(q.t - f.swings[i.vine][1]) < 0.01); if (!more) f.skip(f.items.find(q => q.kind === 'slapp' && q.vine === i.vine));
  }
  jump() { const f = this.rules; return f.on && !f.over && (this.phase !== 'mark' || (f.swings[this.n]?.[0] ?? 99) - f.now < 0.95); }
  go(phase, more) { this.phase = phase; this.from = { t: this.rules.now, y: this.y, ...more }; }
  grab() { const p = player; this.go('lian'); this.lateBy = this.y; sound.toss(); punch(0.35); burst(p.x, p.y + 1.4, 0, 12, ['#6fa545', '#a5d75c', '#ffd166'], 3.5); }
  /* Släppet: med ett hopp i rätt ögonblick blir det en volt */
  leave() { this.go('flyg', { y: 0 }); const f = this.rules; this.fly = { t: 0, to: f.now + f.fly, good: false, high: 1.25 }; if (this.good2) this.volt(); this.good2 = false; sound.jump(); }
  volt() { Object.assign(this.fly, { good: true, high: 1.75, since: this.rules.now }); sound.whoosh(); punch(0.8); slowDown(0.45, 0.5); burst(player.x, player.y + 1, 0, 26, ['#ffd166', '#ffffff', '#fff3c4'], 6); }
  /* Tiden då nästa plattform eller nästa lian börjar */
  get goal() { const f = this.rules, [, b] = f.swings[this.n], next = f.swings[this.n + 1]; return next && Math.abs(next[0] - b) < 0.01 ? { t: b, vine: true } : { t: b + f.fly, vine: false }; }

  carry(dt, p) {
    const f = this.rules; if (!f.on || f.over) return; const now = f.now, s = f.swings[this.n]; p.arms = 0; p.pose = null; p.tilt = 0; p.mood = undefined;
    // Vad händer härnäst?
    if (this.phase === 'mark' && s && now >= s[0]) { this.y = 0; this.held(this.n) ? this.grab() : this.go('fall'); }
    if (this.phase === 'lian' && now >= s[1]) { if (this.goal.vine) { this.vines[this.n].free = now; this.n++; this.y = 0; this.held(this.n) ? this.grab() : this.go('fall'); } else { this.vines[this.n].free = now; this.leave(); } }
    if (this.phase === 'fall') {
      const t = now - this.from.t, a = 2 * (this.from.y - BACK) / (0.42 * (s[1] - s[0])) ** 2; this.y = this.from.y - 0.5 * a * t * t; p.mood = 'oj'; p.pose = 'studs'; p.tuck = 0.1;
      if (this.y <= BACK) { this.y = BACK; this.boing(p); }
    }
    if (this.phase === 'studs') {
      const g = this.goal, t = now - this.from.t, u = clamp((t - PRESS) / (g.t - this.from.t - PRESS), 0, 1), high = g.vine ? 1.5 : 2.6; this.y = t < PRESS ? BACK - SINK * Math.sin(P * t / PRESS) : mix(BACK, 0, u) + 4 * high * u * (1 - u); p.pose = 'studs'; p.tuck = Math.sin(P * u); p.mood = u < 0.6 ? 'wow' : 'skratt';
      if (u >= 1) { this.n++; if (g.vine) { this.y = 0; this.held(this.n) ? this.grab() : this.go('fall'); } else this.land(p); }
    }
    if (this.phase === 'flyg') {
      const q = this.fly, u = clamp(1 - (q.to - now) / f.fly, 0, 1); this.y = 4 * q.high * u * (1 - u); p.pose = 'studs'; p.tuck = q.good ? 1 - smooth(0.7, 1, u) : 0.25; p.mood = q.good ? 'skratt' : 'wow';
      if (q.good) p.tilt = -P * 2 * smooth(0, 1, clamp((now - q.since) / Math.max(0.3, q.to - q.since - 0.06), 0, 1));
      if (u >= 1) { this.n++; this.land(p); }
    }
    if (this.phase === 'lian') {
      const u = clamp((now - f.swings[this.n][0]) / (f.swings[this.n][1] - f.swings[this.n][0]), 0, 1), z = (u - 0.5) * 2 * this.half, late = 1 - clamp((now - this.from.t) / 0.22, 0, 1); this.y = bow(z, this.half) * (1 - late) + (this.lateBy ?? 0) * late;
      p.pose = 'lian'; p.swing = clamp((u - 0.5) * 2.1, -1, 1); p.mood = u < 0.25 ? 'glad' : u < 0.7 ? 'wow' : 'skratt'; p.airT = -1;
    }
    if (this.phase !== 'mark') { p.airT = -1; p.y = this.y + (this.phase === 'lian' ? HANDS - this.reach : 0); }
    // Frukten på vägen plockas av den som svingar sig
    kit.fruit.take(now, q => (q.vine >= 0 ? this.phase === 'lian' && this.n === q.vine : this.phase === 'flyg'));
  }
  land(p) { this.go('mark'); this.y = p.y = 0; p.land = 1; p.big = true; sound.land(1); shake(0.3); ring(p.x, env.dust, 22, 5); burst(p.x, 0.2, 0, 22, env.dust, 6); }
  /* Flodhästen fångar upp */
  boing(p) {
    this.beasts[this.n].hit = this.rules.now; this.go('studs'); sound.thud(); sound.tone(170, { to: 620, len: 0.32, type: 'sine', vol: 0.3 }); punch(0.6); shake(0.25); this.water(0, 0, 46, 5.5); ring(p.x, ['#ffffff', '#c9f2ec'], 1, 1);
  }
  /* Plask: droppar och ringar på vattnet, vid sidan x och z meter framför */
  water(x, z, n, power) {
    spray({ x, y: RIVER + 0.15, z, n, shape: ['droppe', 'prick'], color: ['#ffffff', '#c9f2ec', '#8fe0dc'], area: 0.5, speed: [power * 0.2, power * 0.55], up: [power * 0.5, power * 1.25], size: [0.16, 0.07], life: 0.9, gravity: 12, drag: 0.4, alpha: 0.95 });
    if (n > 5) kit.water.material.ripple(x, z, clamp(power / 5, 0.4, 1.2));
  }

  /* ---------- Bilden ---------- */
  paint(dt) {
    const f = this.rules, k = kit, now = f.now, p = player, time = air.time.value, rz = this.root.position.z; k.ravine.move(rz); FOLLOW.ang = 0.8 + 0.2 * this.sway; FOLLOW.fov = 5 + 4 * (this.rush / 0.32);
    this.sway += ((this.phase === 'lian' ? clamp((this.u - 0.5) * 2, -1, 1) : 0) - this.sway) * damp(2.4, dt);
    // Händerna där de är nu
    const hang = this.phase === 'lian'; if (hang || this.warmHands) { handAt('L', a3); handAt('R', b3); to.addVectors(a3, b3).multiplyScalar(0.5); this.reach += (clamp(to.y - p.y, 0.7, 1.4) - this.reach) * damp(20, dt); } this.warmHands = hang;
    this.vines.forEach((v, i) => {
      const u = (now - v.a) / (v.b - v.a), z = rz + v.z; if (z > 16) return; a3.set(0, this.top, v.z);
      if (hang && i === this.n) b3.set(to.x, to.y, to.z - rz);
      else { const swing = u < 0 ? Math.cos(P * u) : v.free ? -Math.cos(P * (now - v.free) / (v.b - v.a)) * Math.exp(-(now - v.free) * 0.5) : Math.cos(P * u) * Math.exp(-Math.max(0, u - 1) * 0.5), at = this.half * swing; b3.set(0.12 * Math.sin(time * 1.3 + i), this.top - Math.sqrt(LONG * LONG - at * at), v.z + at); }
      to.subVectors(b3, a3); const len = to.length(); way.setFromUnitVectors(down, to.divideScalar(len)); k.vine.setMatrixAt(i, m4.compose(a3, way, size.set(1, len / LONG, 1)));
      if (hang && i === this.n) to.set(b3.x, b3.y, b3.z + rz);
    });
    k.vine.instanceMatrix.needsUpdate = true;
    // Flodhästarna kikar upp ur vattnet. Den som behövs reser sig.
    this.beasts.forEach((b, i) => {
      const z = this.at(b.t), need = (this.phase === 'fall' && this.n === i) || now - b.hit < 0.7; b.up += ((need ? 1 : 0) - b.up) * damp(need ? 11 : 3, dt);
      const q = now - b.hit, press = q < PRESS ? Math.sin(P * q / PRESS) : -Math.sin((q - PRESS) * 15) * Math.exp(-(q - PRESS) * 5) * 0.6, s = 1 + 0.22 * press; put(k.hippo, i, 0, mix(RIVER - 0.02 + 0.07 * Math.sin(time * 1.6 + i * 2), BACK, b.up) - SINK * press, z, { rx: 0.06 * Math.sin(time * 1.1 + i), rz: 0.05 * Math.sin(time * 1.4 + i * 3), s: [s, 2 - s, s] });
    });
    k.hippo.instanceMatrix.needsUpdate = true;
    // Krokodilerna hoppar upp och nafsar i luften bredvid
    this.crocs.forEach((c, i) => {
      const q = now - c.t, z = this.at(c.t), seen = hang || this.phase === 'studs' ? 1 : 0, leap = Math.max(0, 1 - (q / 0.55) ** 2), up = (c.show = q < -0.55 ? seen : c.show) ? leap : 0, bite = smooth(-0.12, 0.02, q); if (up && !c.wet) { c.wet = true; this.water(c.x, z + rz, 22, 4); }
      if (up && !c.snapped && q > 0) { c.snapped = true; sound.tone(230, { to: 90, len: 0.09, type: 'square', vol: 0.16 }); sound.step(); }
      const y = RIVER - 0.35 + 0.12 * Math.sin(time * 1.7 + i) + up * 1.25, tip = -0.1 - 0.85 * up, open = up ? 0.85 * (1 - bite) : 0.06; a3.set(c.x, y, z); size.setScalar(1.35);   // syns från sidan, med nosen mot figuren
      k.low.setMatrixAt(i, m4.compose(a3, way.setFromEuler(tilted.set(tip + open * 0.25, -1.1, 0)), size)); k.high.setMatrixAt(i, m4.compose(a3, way.setFromEuler(tilted.set(tip - open * 0.75, -1.1, 0)), size));
    });
    k.low.instanceMatrix.needsUpdate = k.high.instanceMatrix.needsUpdate = true;
    // Frukten snurrar, och aporna i grenarna gungar och tittar på
    k.fruit.move(time);
    this.apes.forEach(([x, y, z], i) => put(k.monkey, i, x, y, z, { ry: x > 0 ? -0.5 : 0.5, rz: 0.4 * Math.sin(time * 2 + i * 1.7), s: 1.2 })); k.monkey.instanceMatrix.needsUpdate = true;
    // Stänk i förgrunden när man är nära vattnet
    if (hang && p.y < -1.2 && (this.splash -= dt) < 0) { this.splash = 0.07; this.water(0.3 * Math.sin(time * 9), 0.3, 3, 2.2); }
  }
  stop() { if (kit) { kit.ravine.clear(); this.root.remove(kit.vine, kit.tree, kit.pier, kit.water, kit.hippo, kit.low, kit.high, kit.fruit.mesh, kit.monkey); } }
}
