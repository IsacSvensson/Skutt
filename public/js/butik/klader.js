/* Fler former till butiken: hattarna, kattöronen, fjärilsvingarna, sköldpaddsskalet, följeslagarens krans och krona, robothunden och bilderna av spåren.
   Skrivs som i former.js. Framåt är −z, och kameran är bakom figuren, så det som är roligt att se sitter på baksidan också. */
import { ball, box, cyl, THREE } from '../grafik/bygg.js';
import { curve, fade, limb, onto, rbox, spin, turned } from '../former.js';
import { crown, GOLD } from './former.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], sides = [-1, 1], ring = (R, r, n = 28, m = 8, arc = P * 2) => new THREE.TorusGeometry(R, r, m, n, arc), small = new THREE.SphereGeometry(1, 9, 7);
const PALE = { a: '#ffe07a', gloss: 0.8 }, INK = '#1d1a26', CREAM = '#fff4dc';
const outline = (n, fn) => new THREE.Shape(Array.from({ length: n }, (_, i) => new THREE.Vector2(...fn(i))));
const starShape = r => outline(10, i => { const a = i * P / 5, q = i % 2 ? r * 0.46 : r; return [Math.sin(a) * q, Math.cos(a) * q]; }), thick = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -depth / 2);
/* En yta av rader med punkter, med en egen baksida */
function cloth(rows, front, back) {
  const n = rows[0].length, make = flip => { const idx = [], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3)); for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j, b = a + n; idx.push(...(flip ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b])); } g.setIndex(idx); g.computeVertexNormals(); return g; };
  return [[make(false), front], [make(true), back]];
}

/* ---------- Hattarna. Origo är mitt i brättet. ---------- */
export const wizardHat = () => { const BLUE = { ...fade('#33209c', '#7a4ff0', 0, 0.62), gloss: 0.25 }, r = y => 0.385 - y * 0.47; return [
  [turned([[0.33, -0.01], [0.55, -0.045], [0.575, -0.03], [0.555, -0.012], [0.37, 0.05]], { sides: 40 }), BLUE], [ring(0.565, 0.014, 44, 6).rotateX(P / 2), GOLD, [0, -0.03, 0], O, I, 1.08],
  [limb(curve([[0, -0.01, 0], [0, 0.17, 0], [0, 0.35, 0.02], [0.05, 0.51, 0.07], [0.15, 0.6, 0.13], [0.26, 0.6, 0.17]], 12), [0.385, 0.35, 0.312, 0.268, 0.226, 0.184, 0.148, 0.116, 0.088, 0.066, 0.046, 0.026, 0.008], 22), BLUE],
  [turned([[0.386, 0], [0.4, 0.012], [0.372, 0.072], [0.35, 0.078]], { sides: 36 }), GOLD, O, O, I, 1.08],
  ...[[0.5, 0.17, 0.062], [1.7, 0.24, 0.045], [2.75, 0.16, 0.066], [3.7, 0.27, 0.05], [4.6, 0.15, 0.05], [5.55, 0.27, 0.045], [3.2, 0.37, 0.036]].map(([a, y, s], i) => [thick(starShape(s), 0.02), i % 3 === 1 ? '#ffffff' : '#ffd84a', [Math.sin(a) * r(y), y, Math.cos(a) * r(y) + y * 0.05], [0, a, i], I, 1.35]),
  [small, '#ffd84a', [0.27, 0.595, 0.175], O, [0.036, 0.036, 0.036], 1.4],
]; };
/* Brättet är uppvikt fram och bak och spetsigt åt sidorna. Dödskallen finns på båda sidor. */
const badge = () => [[small, CREAM, [0, 0.045, 0], O, [0.066, 0.06, 0.03], 1.1], [rbox(0.07, 0.045, 0.036, 0.012), CREAM, [0, -0.012, 0], O, I, 1.1], ...sides.flatMap(s => [[small, INK, [s * 0.026, 0.044, -0.025], O, [0.018, 0.02, 0.012]], [cyl, CREAM, [0, -0.062, 0], [0, 0, s * 1.05], [0.012, 0.2, 0.012], 1.1], ...sides.map(k => [small, CREAM, [k * 0.09, -0.062 + k * s * -0.052, 0], O, [0.02, 0.02, 0.016], 1.1])]), [small, INK, [0, 0.018, -0.028], O, [0.007, 0.01, 0.006]]];
export const pirateHat = () => { const BLACK = { a: '#2b2636', gloss: 0.35 }, N = 40, edge = (a, k) => { const w = Math.abs(Math.sin(a)), up = 0.05 + 0.24 * (1 - w ** 2.4), R = 0.37 + (0.25 * w ** 3 + 0.03) * k; return [Math.sin(a) * R, -0.01 + up * k ** 1.2, -Math.cos(a) * (R + 0.02 * k)]; };
  const rows = [0, 0.33, 0.66, 1].map(k => Array.from({ length: N + 1 }, (_, i) => edge(i / N * P * 2, k)));
  return [[turned([[0.37, -0.02], [0.375, 0.05], [0.345, 0.16], [0.26, 0.235], [0.12, 0.262], [0.001, 0.266]], { sides: 34 }), BLACK], ...cloth(rows, BLACK, { a: '#3b3349', gloss: 0.2 }), [limb(Array.from({ length: 49 }, (_, i) => edge(i / 48 * P * 2, 1)), 0.017, 6), GOLD, O, O, I, 1.08],
    ...onto(badge(), [0, 0.145, -0.425]), ...onto(badge(), [0, 0.145, 0.425], [0, P, 0]),
    ...sides.map(k => [limb(curve([[0.3, 0.12, 0.2], [0.42, 0.34, 0.2 + k * 0.02], [0.44, 0.52, 0.26 + k * 0.05], [0.34, 0.62, 0.32 + k * 0.05]], 9), [0.012, 0.035, 0.052, 0.06, 0.062, 0.058, 0.05, 0.038, 0.024, 0.006], 7), k < 0 ? '#ff3d5a' : '#ff7a4a', O, O, I, 1.1])]; };
/* Kattöronen på ett hårband. Origo är mitt i huvudet. */
export const catEars = () => { const FUR = '#3a3346'; return [[ring(0.418, 0.02, 34, 7, P), { a: '#ff5fa2', gloss: 0.5 }], ...sides.flatMap(s => { const at = [s * 0.235, 0.42, 0], lean = [0, 0, s * -0.42], ear = (r, h) => new THREE.ConeGeometry(r, h, 22).scale(1, 1, 0.42); return [[ear(0.135, 0.25), FUR, at, lean], ...sides.map(k => [ear(0.082, 0.17), '#ff8fb8', [at[0] - s * 0.004, at[1] - 0.022, k * 0.034], lean, [1, 1, 0.75], 1.1]), [small, FUR, [at[0] - s * 0.045, 0.335, 0], O, [0.1, 0.05, 0.055]]]; })]; };

/* ---------- På ryggen. Origo är mitt i ryggsäcken. ---------- */
/* En vinge, som viks runt fästet. Mönstret finns på båda sidor. s = −1 vänster, 1 höger. */
const lobes = [[[0, 0.02], [0.05, 0.3, 0.36, 0.62, 0.6, 0.5], [0.74, 0.42, 0.6, 0.06, 0.04, -0.03]], [[0, 0], [0.3, 0.02, 0.5, -0.06, 0.48, -0.24], [0.46, -0.44, 0.22, -0.5, 0.14, -0.36], [0.08, -0.26, 0.02, -0.12, 0, 0]]];
const lobe = ([from, ...rest], k, [cx, cy], s) => { const q = (x, y) => [s * (cx + (x - cx) * k), cy + (y - cy) * k], shape = new THREE.Shape(); shape.moveTo(...q(...from)); for (const c of rest) shape.bezierCurveTo(...q(c[0], c[1]), ...q(c[2], c[3]), ...q(c[4], c[5])); return shape; };
export const butterflyWing = s => { const mid = [[0.36, 0.28], [0.27, -0.2]], layer = (shape, color, d, glow = 1) => [thick(shape, d), color, O, O, I, glow], spot = (x, y, r) => new THREE.Shape().absellipse(s * x, y, r, r * 1.15, 0, P * 2); return [
  ...lobes.map((l, i) => layer(lobe(l, 1, mid[i], s), { a: '#35205c', gloss: 0.3 }, 0.014)), layer(lobe(lobes[0], 0.86, mid[0], s), { ...fade('#ff4fa0', '#ffb03a', 0, 0.55), gloss: 0.4 }, 0.022, 1.12), layer(lobe(lobes[1], 0.82, mid[1], s), { ...fade('#4fd8ff', '#a06bff', -0.45, 0), gloss: 0.4 }, 0.022, 1.12),
  layer(lobe(lobes[0], 0.44, [0.4, 0.31], s), '#ffe66b', 0.028, 1.2), layer(lobe(lobes[1], 0.4, [0.29, -0.23], s), '#c9f6ff', 0.028, 1.2), ...[[0.59, 0.43, 0.026], [0.61, 0.33, 0.022], [0.49, 0.5, 0.022], [0.44, -0.28, 0.022], [0.38, -0.38, 0.02]].map(([x, y, r]) => layer(spot(x, y, r), '#ffffff', 0.034, 1.2))]; };
export const wingBack = () => [[limb([[0, 0.17, 0.02], [0, 0, 0.035], [0, -0.2, 0.01]], [0.04, 0.05, 0.02], 10), { a: '#35205c', gloss: 0.3 }], ...[0.1, 0, -0.1].map(y => [ring(0.046, 0.01, 16, 5).rotateX(P / 2), GOLD, [0, y, 0.026], O, I, 1.1])];
/* Hela fjärilen, till bilden i butiken */
export const wingShape = () => [...sides.flatMap(s => onto(butterflyWing(s), [s * 0.03, 0, 0.03], [0, s * -0.35, 0])), ...wingBack()];
export const shell = () => { const at = (x, y, k = 1) => { const z = Math.sqrt(Math.max(0.02, 1 - (x / 0.235) ** 2 - (y / 0.28) ** 2)); return [x * k, y * k, 0.17 * z]; }, up = new THREE.Vector3(0, 1, 0), turn = p => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(p[0] / 0.055, p[1] / 0.078, p[2] / 0.029).normalize())); return [e.x, e.y, e.z]; };
  const plate = (x, y, r, color) => { const p = at(x, y); return [new THREE.CylinderGeometry(r * 0.72, r, 0.034, 6), { a: color, gloss: 0.5 }, p, turn(p)]; };
  return [[new THREE.SphereGeometry(1, 28, 20), { a: '#2f7a3c', gloss: 0.4 }, O, O, [0.235, 0.28, 0.17]], [ring(1, 0.12, 36, 8), { a: '#f2dc9a', gloss: 0.3 }, [0, 0, -0.01], O, [0.235, 0.28, 0.3]], plate(0, 0, 0.082, '#7fd05a'), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * P * 2; return plate(Math.sin(a) * 0.135, Math.cos(a) * 0.162, 0.07, i % 2 ? '#5cb84e' : '#8fdc62'); }),
    [new THREE.ConeGeometry(0.04, 0.12, 10), '#8fdc62', [0, -0.31, 0.03], [P - 0.4, 0, 0]]]; };

/* ---------- Till följeslagaren ---------- */
export const petCrown = () => onto(crown(), [0, -0.03, 0], O, 0.72);
const flower = (color, r) => [...Array.from({ length: 5 }, (_, i) => { const a = i / 5 * P * 2; return [small, color, [Math.sin(a) * r * 0.62, Math.cos(a) * r * 0.62, 0], [0, 0, -a], [r * 0.36, r * 0.5, r * 0.2], 1.1]; }), [small, '#ffd23a', [0, 0, r * 0.12], O, [r * 0.32, r * 0.32, r * 0.24], 1.25]];
const PETALS = ['#ff5fa2', '#ffffff', '#ff8a2e', '#7fd8ff', '#c68bff'];
/* Ringens radie är 0,2 meter, som halsdukens */
export const garland = () => [[ring(0.2, 0.03, 26, 7).rotateX(P / 2), '#3f9a4a'], ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * P * 2; return onto(flower(PETALS[i % 5], 0.105), [Math.sin(a) * 0.262, i % 2 ? 0.012 : -0.012, Math.cos(a) * 0.262], [0, a, 0]); }).flat()];

/* ---------- Robothunden: som djuren i samling.js ---------- */
const STEEL = { a: '#d3dded', gloss: 0.85 }, BLUE = { a: '#2f7df0', gloss: 0.7 }, DARK = { a: '#2a3044', gloss: 0.6 }, CYAN = '#5ff0ff', ROUND = [0, 0, P / 2];
export const robotDog = {
  at: [[-0.14, 0.33, -0.2], [0.14, 0.33, -0.2], [0.14, 0.33, 0.24], [-0.14, 0.33, 0.24]],
  leg: () => [[cyl, BLUE, [0, 0, 0], ROUND, [0.062, 0.08, 0.062]], [rbox(0.066, 0.18, 0.075, 0.02), STEEL, [0, -0.1, 0]], [cyl, DARK, [0, -0.19, 0], ROUND, [0.036, 0.075, 0.036]], [rbox(0.09, 0.085, 0.13, 0.03), BLUE, [0, -0.275, -0.02]]],
  body: () => [[rbox(0.32, 0.28, 0.62, 0.1), STEEL, [0, 0.47, 0.02]], [rbox(0.335, 0.075, 0.5, 0.03), BLUE, [0, 0.47, 0.02]], [rbox(0.18, 0.03, 0.34, 0.012), DARK, [0, 0.615, 0.05]], ...['#ff4a3a', '#ffd23a', '#4dff7a'].map((c, i) => [small, c, [0, 0.632, -0.05 + i * 0.1], O, [0.026, 0.016, 0.026], 1.7]),
    ...[0, 1, 2].map(i => [ring(0.082, 0.02, 18, 6).rotateX(P / 2), DARK, [0, 0.61 + i * 0.034, -0.29 - i * 0.012], [-0.3, 0, 0]]), [rbox(0.4, 0.33, 0.32, 0.09), STEEL, [0, 0.84, -0.4]], [rbox(0.33, 0.215, 0.04, 0.05), { a: '#141a2c', gloss: 1 }, [0, 0.865, -0.555]], [rbox(0.17, 0.115, 0.11, 0.04), STEEL, [0, 0.745, -0.59]], [small, DARK, [0, 0.785, -0.645], O, [0.034, 0.026, 0.022]],
    ...sides.flatMap(s => [[rbox(0.062, 0.088, 0.02, 0.022), CYAN, [s * 0.078, 0.885, -0.573], O, I, 1.9], [cyl, BLUE, [s * 0.205, 0.87, -0.39], ROUND, [0.062, 0.04, 0.062]], [rbox(0.05, 0.19, 0.1, 0.024), BLUE, [s * 0.232, 0.985, -0.39], [0.2, 0, s * -0.16]], [rbox(0.014, 0.12, 0.055, 0.007), CYAN, [s * 0.262, 0.99, -0.39], [0.2, 0, s * -0.16], I, 1.5]]),
    [limb([[-0.05, 0.722, -0.648], [0, 0.71, -0.652], [0.05, 0.722, -0.648]], 0.007, 5), DARK], [cyl, DARK, [0, 0.33, 0.02], O, [0.09, 0.02, 0.18]]],
  tail: [[0, 0.56, 0.33], () => [...[0, 1, 2, 3, 4].map(i => [ring(0.03 - i * 0.002, 0.011, 14, 5).rotateX(P / 2), DARK, [0, 0.02 + i * 0.036, 0.02 + i * 0.024], [0.5, 0, 0]]), [small, '#ff4a3a', [0, 0.225, 0.145], O, [0.045, 0.045, 0.045], 1.7]]],
  hatt: [[0, 1.0, -0.4], [-0.1, 0, 0.1], 0.8], glas: [[0, 0.885, -0.6], O, 1.02], hals: [[0, 0.64, -0.29], [-0.25, 0, 0], 0.68],
};

/* ---------- Bilderna av spåren i butiken ---------- */
export const trailShapes = {
  sparstjarnor: () => [[thick(starShape(0.3), 0.1), GOLD, [0, 0.08, 0], [0, 0, 0.15], I, 1.1], [thick(starShape(0.13), 0.06), '#ff7fc0', [0.32, 0.3, 0], [0, 0, 0.5], I, 1.15], [thick(starShape(0.11), 0.06), '#5fd0ff', [-0.32, 0.32, 0], [0, 0, -0.3], I, 1.15], [thick(starShape(0.12), 0.06), PALE, [0.28, -0.24, 0], [0, 0, -0.4], I, 1.15]],
  sparblommor: () => [...onto(flower('#ff5fa2', 0.3), [0, 0.02, 0.04]), ...onto(flower('#ffffff', 0.17), [0.36, 0.26, 0]), ...onto(flower('#c68bff', 0.17), [-0.35, 0.28, 0]), ...onto(flower('#ff8a2e', 0.15), [0.32, -0.28, 0])],
  spareld: () => [[turned([[0.17, -0.3], [0.25, -0.12], [0.2, 0.12], [0.1, 0.32], [0.001, 0.5]], { sides: 16, lobes: 5, twist: 0.6 }), '#ff5a1e', O, O, [1, 1, 0.5], 1.3], [turned([[0.12, -0.3], [0.17, -0.12], [0.12, 0.08], [0.001, 0.32]], { sides: 14 }), '#ffb52e', [0, -0.02, 0.09], O, I, 1.5], [turned([[0.07, -0.29], [0.1, -0.16], [0.001, 0.12]], { sides: 12 }), '#fff0a0', [0, -0.03, 0.2], O, I, 1.7]],
  sparregnbage: () => [...['#ff4a5a', '#ff9a2e', '#ffe03a', '#4fd06a', '#3f9cff', '#9a6bff'].map((c, i) => [ring(0.46 - i * 0.052, 0.03, 34, 8, P), c, [0, -0.16, 0], O, I, 1.12]), ...sides.flatMap(s => [[-0.08, 0, 0.1], [0.08, 0.01, 0.1], [0, 0.07, 0.11]].map(([x, y, r]) => [ball, '#ffffff', [s * 0.33 + x, -0.18 + y, 0.02], O, [r, r * 0.85, r * 0.8], 1.05]))],
};
