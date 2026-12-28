/* Godiståget: ett lok av polkagris och pepparkaka kör i kapp med barnet. Rälsen skjuter upp ur marken framför loket och sjunker undan bakom.
   I vagnarna står gelébjörnar och hoppar, och ur skorstenen kommer sockervadd. */
import { air, ball, build, Group, matte, Mesh, THREE, worlds } from '../world.js';
import { limb, rbox, swirl, swirlBall, striped, curve, turned } from '../former.js';
import { lay, many, put } from '../grafik/mangd.js';
import { spray } from '../grafik/partiklar.js';
import { sound } from '../sound.js';
import { clamp, smooth } from '../util.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], RED = '#ee3355', PINK = '#ff7fb0', SKY = '#5cc4ee', LEMON = '#ffd84f', MINT = '#6fdcb8', LILAC = '#b497ff', CHOC = '#6a3b25', MILK = '#9a5c38', GINGER = '#c57b3c', TOAST = '#e8ad68', WHITE = '#fffafc', INK = '#3b2a3a';
const PIECE = 2.2, HIGH = 0.72, sides = fn => [-1, 1].flatMap(fn);

export const tag = { time: 11.5, make() {
  const { bears, sweets: { cherry, jimmy } } = worlds.godis.extra, root = new Group(), kit = (parts, n, look) => { const m = many(build(parts, 'form', 0.35), n, look); root.add(m); return m; };
  const icing = (w, d, y, z) => [[limb([[-w, y, z - d], [w, y, z - d]], 0.07, 6), WHITE], [limb([[-w, y, z + d], [w, y, z + d]], 0.07, 6), WHITE], ...sides(s => [[limb([[s * w, y, z - d], [s * w, y, z + d]], 0.07, 6), WHITE], ...[-0.7, -0.35, 0, 0.35, 0.7].map((k, i) => [ball, WHITE, [s * w, y - 0.09 - (i % 2) * 0.07, z + k * d], O, [0.08, 0.13 + (i % 2) * 0.06, 0.1]])])];
  /* Loket. Fronten pekar mot -z och rälsens överkant ligger på y = 0. */
  const engine = [[rbox(1.5, 0.3, 4.3, 0.1), CHOC, [0, 0.72, 0]], [swirl(curve([[0, 1.55, -1.95], [0, 1.55, 0.55]], 20), 0.74, { sides: 24, pairs: 4, twist: 0.2 }), striped(RED, WHITE)], [swirlBall(0.76, { flat: 0.3, n: 10, twist: 0.32, pairs: 4, sides: 24 }), striped(PINK, WHITE), [0, 1.55, -1.98]], [turned([[0.8, -0.1], [0.86, 0], [0.8, 0.1]], { sides: 24 }), LEMON, [0, 1.55, -1.72], [P / 2, 0, 0]], [turned([[0.8, -0.1], [0.86, 0], [0.8, 0.1]], { sides: 24 }), LEMON, [0, 1.55, 0.35], [P / 2, 0, 0]],
    [turned([[0.24, 0], [0.32, 0.1], [0.3, 0.2]], { sides: 14 }), LEMON, [0, 1.55, -2.12], [-P / 2, 0, 0]], [ball, '#fff2b0', [0, 1.55, -2.3], O, [0.24, 0.24, 0.12], 2],
    [turned([[0.17, 0], [0.4, 0.78], [0.46, 0.8], [0.46, 0.92], [0.36, 0.94]], { sides: 16 }), TOAST, [0, 2.2, -1.35]], ...[0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * P * 2; return [limb([[Math.cos(a) * 0.19, 2.24, -1.35 + Math.sin(a) * 0.19], [Math.cos(a + 0.7) * 0.41, 2.98, -1.35 + Math.sin(a + 0.7) * 0.41]], 0.02, 4), MILK]; }), [turned([[0.36, 0], [0.38, 0.12], [0.26, 0.34], [0.001, 0.42]], { sides: 16 }), MINT, [0, 2.2, -0.35]], ...cherry(0, 2.68, -0.35, 0.13),
    // Hytten är en pepparkaka med glasyr
    [rbox(1.62, 1.75, 1.4, 0.1), GINGER, [0, 1.75, 1.3]], ...sides(s => [[rbox(0.05, 0.62, 0.72, 0.02), '#ffe9a0', [s * 0.81, 2.05, 1.3], O, I, 1.7], [limb([[s * 0.83, 1.72, 0.92], [s * 0.83, 2.38, 0.92], [s * 0.83, 2.38, 1.68], [s * 0.83, 1.72, 1.68], [s * 0.83, 1.72, 0.92]], 0.035, 5), WHITE], [limb([[s * 0.82, 1.2, 0.65], [s * 0.82, 1.3, 1.0], [s * 0.82, 1.2, 1.35], [s * 0.82, 1.3, 1.7], [s * 0.82, 1.2, 1.95]], 0.03, 5), WHITE], [rbox(0.4, 0.4, 0.05, 0.02), '#ffe9a0', [s * 0.36, 2.1, 0.6], O, I, 1.7]]), [rbox(1.95, 0.2, 1.75, 0.09), WHITE, [0, 2.72, 1.3]], ...icing(0.95, 0.85, 2.66, 1.3), ...cherry(0, 2.98, 1.3, 0.17), ...Array.from({ length: 12 }, (_, i) => jimmy(((i * 7) % 12 / 11 - 0.5) * 1.6, 2.83, 1.3 + ((i * 5) % 12 / 11 - 0.5) * 1.4, i, 1)),
    ...[-0.6, -0.3, 0, 0.3, 0.6].map((x, i) => [swirl(curve([[x, 0.72, -2.1], [x * 1.25, 0.12, -2.72]], 8), 0.07, { sides: 8, pairs: 2, twist: 0.5 }), striped([RED, SKY, LEMON, SKY, RED][i], WHITE)]), ...sides(s => [[limb([[s * 0.86, 0.5, -1.5], [s * 0.86, 0.5, 0.2]], 0.06, 6), LEMON]])];
  /* Vagnar: en öppen korg med glasyr och godis på flaket */
  const wagon = (color, k) => [[rbox(1.45, 0.24, 3, 0.08), CHOC, [0, 0.66, 0]], [rbox(1.7, 0.92, 2.9, 0.2), color, [0, 1.2, 0]], ...sides(s => [-0.95, -0.32, 0.32, 0.95].map((z, i) => [ball, i % 2 ? WHITE : [RED, PINK, LILAC][k], [s * 0.86, 1.18, z], O, [0.05, 0.17, 0.17], 1.08])), ...icing(0.84, 1.44, 1.66, 0), ...Array.from({ length: 13 }, (_, i) => [ball, [RED, LEMON, SKY, PINK, MINT, LILAC][(i + k) % 6], [((i * 5) % 13 / 12 - 0.5) * 1.35, 1.62 + (i % 3) * 0.06, ((i * 8) % 13 / 12 - 0.5) * 2.5], O, [0.21, 0.21, 0.21], 1.08]), [limb([[0, 0.66, -1.5], [0, 0.6, -1.85], [0, 0.66, -2.15]], 0.07, 6), INK]];
  const cars = [engine, wagon(SKY, 0), wagon(LEMON, 1), wagon(MINT, 2)].map(parts => { const m = new Mesh(build(parts, 'form', 0.35), matte); m.castShadow = true; root.add(m); return m; }), AT = [0, 4.35, 7.9, 11.45];
  const wheel = kit([[swirlBall(0.46, { flat: 0.26, n: 8, twist: 0.4, pairs: 3, sides: 18 }), striped(PINK, WHITE), O, [0, P / 2, 0]], [new THREE.TorusGeometry(0.45, 0.05, 6, 18), LILAC, O, [0, P / 2, 0]], [ball, LEMON, O, O, [0.2, 0.1, 0.1]]], 18, { shadow: false }), axles = AT.flatMap((at, i) => (i ? [-0.95, 0.95] : [-1.5, -0.2, 1.3]).flatMap(z => [[-0.72, at + z], [0.72, at + z]]));
  const crew = bears.map(geo => { const m = many(geo, 2, { shadow: false }); root.add(m); return m; }), SEATS = [[0, 1, -0.75], [1, 1, 0.65], [2, 2, -0.6], [3, 2, 0.75], [1, 3, -0.7], [0, 3, 0.7]];
  const rail = kit([...sides(s => [[rbox(0.12, 0.13, PIECE + 0.02, 0.04), INK, [s * 0.72, -0.06, 0]], [swirl(curve([[s * 0.72, -0.2, 0], [s * 0.72, -1.7, 0]], 9), 0.11, { sides: 9, pairs: 2, twist: 0.45 }), striped(RED, WHITE)]]), ...[-0.55, 0.55].map(z => [rbox(2, 0.13, 0.5, 0.05), TOAST, [0, -0.18, z]]), ...[-0.55, 0.55].flatMap(z => [-0.35, 0, 0.35].map(x => [ball, MILK, [x, -0.12, z], O, [0.05, 0.03, 0.05]]))], 24);
  let X = 8.2, way = 0, wait = 0, tooted = 0;
  return { root, start(side) { X = 8.2 * side; way = 0; tooted = 0; }, stop() { air.path.value.set(0, 0, 0, 0); }, play(t, dt, { loud, dist, speed }) {
    way += dist; const lead = 13 - 23 * smooth(0, 2.4, t) - 1.1 * t - 10 * Math.max(0, t - 6.9) ** 2, chuff = t * (2.6 + speed * 0.16), rolled = (way - lead) / 0.46, tail = lead + AT[3] + 1.5;
    cars.forEach((m, i) => { const beat = chuff * P * 2 - i * 1.1; m.position.set(X, HIGH + 0.035 * Math.abs(Math.sin(beat)), lead + AT[i]); m.rotation.set(0.012 * Math.sin(beat), 0, 0.02 * Math.sin(beat * 0.5)); });
    lay(wheel, axles.map(([x, z]) => [X + x, HIGH + 0.42, lead + z, { rx: -rolled }]));
    const seats = [0, 0, 0, 0]; SEATS.forEach(([k, car, z], i) => { const hop = Math.abs(Math.sin(t * 4.6 + i * 1.9)); put(crew[k], seats[k]++, X + (i % 2 ? 0.25 : -0.25), HIGH + 1.28 + hop * 0.34, lead + AT[car] + z, { ry: Math.atan2(-X, 7 - lead - AT[car]) + 0.25 * Math.sin(t * 3 + i), rz: 0.16 * Math.sin(t * 4.6 + i * 1.9), s: [0.46, 0.46 * (0.88 + 0.2 * hop), 0.46] }); }); crew.forEach((m, k) => { m.count = seats[k]; m.instanceMatrix.needsUpdate = true; });
    // Rälsen: en bit i taget, som ligger still på marken medan världen åker förbi
    const list = []; for (let k = Math.ceil((way - tail - 7) / PIECE), z; (z = way - k * PIECE) > lead - 17; k++) { const up = smooth(lead - 17, lead - 7, z) * smooth(tail + 7, tail + 2, z), high = up * (1 + 0.5 * Math.sin(up * P)); list.push([X, HIGH - 2.4 * (1 - high), z, { s: [1, 1, 1] }]); } lay(rail, list);
    air.path.value.set(X - 2, X + 2, lead - 18, tail + 8);
    if (dt && (wait -= dt) < 0) { wait = 0.13; spray({ x: X, y: HIGH + 3.3, z: lead - 1.35, n: 1, shape: 'moln', color: ['#ffc2de', '#ffd9ea', '#c4ecff', '#e2d2ff'], area: 0.1, speed: 0.25, up: [2, 2.8], size: [0.5, 1.9], life: 2.1, gravity: 0.6, drag: 0.7, spin: 0.8, alpha: 0.92 }); if (loud) sound.puff(0.7 * clamp(1 - Math.abs(lead + 4) / 40, 0, 1)); }
    if (loud && tooted < 2 && t > [1.9, 6.7][tooted]) { tooted++; sound.toot(); }
  } };
} };
