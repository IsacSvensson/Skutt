/* Brädan, rampen och räcket. Alla formas efter samma mått som reglerna räknar med, så att figuren alltid står på ytan. */
import { CONFIG } from '../config.js';
import { mix } from '../util.js';
import { ball, blank, build, cyl, THREE } from '../grafik/bygg.js';
import { fade, limb, rbox, turned } from '../former.js';
import { railHeight, slope } from './regler.js';
import { decals, PATTERNS } from '../butik/former.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1];
export const PARK = { coral: '#ff6a4d', sun: '#ffc62e', sea: '#1fb8bd', grape: '#7a56e8', pink: '#ff5fa2', ply: '#eec58d', edge: '#c98f52', steel: '#d5dde6', ink: '#2e2547', white: '#fffaf2', stone: '#cfc4b8', dark: '#a89a92' };
const C = PARK;

/* En yta av rader med punkter. Varje rad har lika många punkter, och trianglarna delar hörn så att ytan blir mjuk. sharp = varje triangel får en egen riktning. */
export function sheet(rows, { sharp = false } = {}) {
  const n = rows[0].length, idx = [], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j, b = a + n; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  g.setIndex(idx); const out = sharp ? g.toNonIndexed() : g; out.computeVertexNormals(); return out;
}
/* En ramp från z = 0 till z = −length. high(meter från början) är höjden. Svarar med ovansidan, sidorna och framsidan var för sig, så att de kan få olika färger. */
export function wedge(high, length, wide, n = 12) {
  const at = Array.from({ length: n + 1 }, (_, i) => i / n * length), w = wide / 2, side = s => sheet(at.map(d => (s > 0 ? [[w, 0, -d], [w, high(d), -d]] : [[-w, high(d), -d], [-w, 0, -d]])));
  const top = (from, to, lift = 0) => sheet(at.map(d => [[to * w, high(d) + lift, -d], [from * w, high(d) + lift, -d]]));
  return { top, left: side(-1), right: side(1), back: sheet([[[-w, 0, -length], [w, 0, -length]], [[-w, high(length), -length], [w, high(length), -length]]]) };
}

/* ---------- Brädan ---------- */
export const DECK = { y: 0.215, long: 1.26, wide: 0.35, axle: 0.37 };
/* Nosen och tailen böjer sig uppåt utanför skruvarna */
export const kick = z => 1.05 * Math.max(0, Math.abs(z) - 0.39) ** 1.35;
function deckRow(z, lift, grow = 0) { const L = DECK.long / 2, W = DECK.wide / 2, over = Math.max(0, Math.abs(z) - (L - W * 1.1)) / (W * 1.1), w = W * Math.sqrt(Math.max(0, 1 - over * over)) + grow, y = DECK.y + kick(z) + lift; return [[-w, y, z], [w, y, z]]; }
const along = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(mix(DECK.long / 2, -DECK.long / 2, 0.5 - 0.5 * Math.cos(i / n * P))));
/* mal = ett mönster från butiken, över hela däcket på båda sidor */
export function boardParts({ mal = null, grip = '#3a3154', art = [C.coral, C.sun, C.sea], wheels = C.sun } = {}) {
  const own = mal && PATTERNS[mal], edge = own ? own.edge : C.edge; if (own) { grip = own.grip; wheels = own.wheels; }
  const top = sheet(along(22, z => deckRow(z, 0).reverse())), under = sheet(along(22, z => deckRow(z, -0.05))), rim = [0, 1].map(k => sheet(along(22, z => { const a = deckRow(z, 0)[k], b = deckRow(z, -0.05)[k]; return k ? [a, b] : [b, a]; })));
  const band = (from, to, color) => [sheet(Array.from({ length: 7 }, (_, i) => deckRow(mix(from, to, i / 6), -0.053, -0.015))), blank(color, 0.5)];
  return [[top, blank(grip, 0.05)], [under, blank(own ? own.under : art[0], 0.45)], ...rim.map(g => [g, blank(edge, 0.2)]), ...(own ? decals(mal, z => DECK.y + kick(z)) : [band(0.42, 0.2, art[1]), band(0.14, -0.14, C.white), band(-0.2, -0.42, art[2])]),
    // Åtta skruvar genom däcket
    ...[-1, 1].flatMap(s => [-1, 1].flatMap(z => [-1, 1].map(x => [cyl, blank(C.steel, 0.6), [x * 0.045, DECK.y + 0.003, s * DECK.axle + z * 0.055], O, [0.011, 0.006, 0.011]]))),
    ...[-1, 1].flatMap(s => [[rbox(0.16, 0.06, 0.2, 0.02), blank(C.steel, 0.7), [0, 0.135, s * DECK.axle]], [cyl, blank(C.steel, 0.8), [0, 0.09, s * DECK.axle], [0, 0, P / 2], [0.026, 0.34, 0.026]],
      ...[-1, 1].flatMap(x => [[turned([[0.05, -0.05], [0.088, -0.035], [0.09, 0.03], [0.055, 0.05]], { sides: 14 }), blank(wheels, 0.5), [x * 0.148, 0.09, s * DECK.axle], [0, 0, P / 2]], [cyl, blank(C.white, 0.5), [x * 0.199, 0.09, s * DECK.axle], [0, 0, P / 2], [0.036, 0.012, 0.036]]])])];
}

/* ---------- Rampen ---------- */
/* Pilarna på ytan pekar uppåt, så att det syns på långt håll att det är något man ska åka på */
export function rampParts({ length, wide } = CONFIG.tricks.ramp, high = slope, colors = [C.sea, C.coral, C.sun]) {
  const { top, left, right, back } = wedge(high, length, wide), w = wide / 2, y = high(length), arrow = d => sheet([0, 1, 2, 3, 4].map(i => { const k = i / 4 * 2 - 1, z = d + 0.34 * (1 - Math.abs(k)); return [[k * w * 0.62, high(z - 0.3) + 0.022, -(z - 0.3)], [k * w * 0.62, high(z) + 0.022, -z]].reverse(); }).reverse());
  return [[top(-1, 1), blank(C.ply, 0.25)], [top(-1, -0.84, 0.012), blank(colors[0], 0.35)], [top(0.84, 1, 0.012), blank(colors[0], 0.35)], ...[0.24, 0.48, 0.72].map((k, i) => [arrow(length * k), blank(colors[1], 0.3), O, O, I, i === 2 ? 1.25 : 1.12]),
    [left, fade(colors[0], colors[2], 0, y)], [right, fade(colors[0], colors[2], 0, y)], [back, fade('#8a5f3a', C.ply, 0, y)], [cyl, blank(C.steel, 0.9), [0, y - 0.02, -length], [0, 0, P / 2], [0.05, wide + 0.06, 0.05]],
    ...[-1, 1].flatMap(s => [...[0.55, 0.8].map((k, i) => [ball, colors[(i + (s > 0)) % 2 + 1], [s * (w + 0.005), high(length * k) * 0.5, -length * k], O, [0.03, 0.13 + i * 0.05, 0.13 + i * 0.05], 1.1]), [limb([[s * w, 0.02, -0.02], [s * w, 0.02, -length]], 0.035, 6), colors[1]]])];
}

/* ---------- Räcket ---------- */
/* Räcket är delat i en kil, ett rör som dras ut i längden och stolpar. Röret har många leder, så att det följer vägens böjning. */
export function railGeos() {
  const { height: H, wedge: L } = CONFIG.tricks.rail, lip = wedge(d => railHeight(d) - 0.05, L, 1.5, 9);
  return {
    kil: build([[lip.top(-1, 1), blank(C.ply, 0.25)], [lip.top(-1, -0.8, 0.012), blank(C.pink, 0.3)], [lip.top(0.8, 1, 0.012), blank(C.pink, 0.3)], [lip.left, fade(C.grape, C.pink, 0, H)], [lip.right, fade(C.grape, C.pink, 0, H)], [lip.back, C.grape]], 'form'),
    ror: build([...[-1, 1].map(s => [limb(Array.from({ length: 25 }, (_, i) => [s * 0.17, H - 0.05, -i / 24]), 0.055, 7), blank(C.sun, 0.85), O, O, I, 1.12]), [limb(Array.from({ length: 25 }, (_, i) => [0, H - 0.09, -i / 24]), 0.05, 6), blank(C.grape, 0.4)]], 'ingen'),
    stolpe: build([[limb([[0, 0, 0], [0, H - 0.08, 0]], 0.05, 7), blank(C.grape, 0.4)], [cyl, blank(C.grape, 0.4), [0, H - 0.09, 0], [0, 0, P / 2], [0.045, 0.36, 0.045]], [turned([[0.17, 0], [0.16, 0.05], [0.06, 0.07]], { sides: 10 }), C.ink]], 'form'),
    slut: build([...[-1, 1].map(s => [ball, blank(C.coral, 0.6), [s * 0.17, H - 0.05, 0], O, [0.1, 0.1, 0.1], 1.1]), [cyl, blank(C.coral, 0.6), [0, H - 0.05, 0], [0, 0, P / 2], [0.055, 0.34, 0.055]]], 'form'),
  };
}
