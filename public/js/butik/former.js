/* Formerna på det som säljs i butiken: kronan, manteln, raketryggsäcken, följeslagarens saker, draken och mönstren på skateboarden. Åkdonen finns i fordon.js.
   Varje del är [geometri, färg, plats, vridning, storlek, glöd]. Framåt är −z, som för figuren. */
import { ball, blank, box, cyl, THREE } from '../grafik/bygg.js';
import { blade, curve, fade, limb, lump, onto, rbox, spin, turned } from '../former.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], two = fn => [-1, 1].flatMap(fn), ring = (R, r, n = 28, m = 9) => new THREE.TorusGeometry(R, r, m, n);
export const GOLD = { a: '#ffb81f', gloss: 0.85 }, PALE = { a: '#ffe07a', gloss: 0.8 }, CRIMSON = '#c4122f', CREAM = '#fff4dc', INK = '#1d1a26';
const gem = (color, at, s = 1) => [new THREE.OctahedronGeometry(1, 0), { a: color, gloss: 0.95 }, at, O, [0.034 * s, 0.042 * s, 0.026 * s], 1.35];

/* ---------- På figuren ---------- */
/* Kronan. Origo är mitt i den nedre kanten. */
export const crown = () => { const R = 0.3, n = 7; return [
  [turned([[R - 0.012, 0], [R + 0.012, 0], [R + 0.02, 0.05], [R + 0.014, 0.1], [R - 0.01, 0.1]], { sides: 36 }), GOLD, O, O, I, 1.08], ...[0.004, 0.1].map(y => [ring(R + 0.012, 0.017, 40, 7).rotateX(P / 2), PALE, [0, y, 0], O, I, 1.1]),
  [turned([[R - 0.03, 0.02], [R - 0.05, 0.17], [0.12, 0.25], [0.001, 0.26]], { sides: 24 }), '#a3122b'],
  ...spin(n, (a, i) => { const x = Math.sin(a), z = -Math.cos(a); return [[new THREE.ConeGeometry(0.075, 0.21, 4).scale(1, 1, 0.34), GOLD, [x * (R + 0.02), 0.19, z * (R + 0.02)], [0, -a, 0], I, 1.08], [ball, PALE, [x * (R + 0.03), 0.31, z * (R + 0.03)], O, [0.03, 0.03, 0.03], 1.2], gem(i % 2 ? '#2f8df0' : '#ff2f4e', [x * (R + 0.03), 0.055, z * (R + 0.03)], i ? 0.85 : 1.25)]; }),
]; };
/* Kragen som håller manteln, på bålen. Tyget är ett eget, se Cape i tyg.js. */
export const collar = () => [[ring(0.15, 0.05, 26, 9).rotateX(P / 2), CRIMSON, [0, 0.41, 0.015], [-0.18, 0, 0], [1.08, 1, 1]], [ring(0.172, 0.015, 30, 6).rotateX(P / 2), GOLD, [0, 0.375, 0.012], [-0.18, 0, 0], [1.08, 1, 1], 1.1],
  ...two(s => [[ball, GOLD, [s * 0.075, 0.375, -0.158], O, [0.034, 0.034, 0.018], 1.15]]), [limb([[-0.07, 0.37, -0.172], [0, 0.345, -0.186], [0.07, 0.37, -0.172]], 0.011, 6), PALE, O, O, I, 1.1]];
/* Manteln som en stel form, bara till bilden i butiken */
export const capeShape = () => { const rows = Array.from({ length: 9 }, (_, i) => { const t = i / 8, w = 0.17 + 0.25 * t; return Array.from({ length: 13 }, (_, j) => { const x = j / 6 - 1; return [x * w, 0.42 - t * 0.95, 0.16 + 0.16 * t - 0.11 * x * x + 0.025 * Math.sin(x * 9) * t]; }); });
  const cloth = (from, to, flip, back = 0) => { const pos = [], idx = [], list = rows.slice(from, to + 1); list.forEach(r => r.forEach(([x, y, z]) => pos.push(x, y, z - back))); for (let i = 0; i + 1 < list.length; i++) for (let j = 0; j < 12; j++) { const a = i * 13 + j, b = a + 13; idx.push(...(flip ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  return [[cloth(0, 7, true), CRIMSON], [cloth(7, 8, true), GOLD, O, O, I, 1.08], [cloth(0, 8, false, 0.012), '#f2a52c'], ...collar()]; };
/* Raketryggsäcken. Origo är mitt i den, som för den vanliga ryggsäcken. */
const ROCKET = [-0.115, 0.115];
export const rocketPack = () => [[rbox(0.2, 0.3, 0.09, 0.03), { a: '#3b4458', gloss: 0.4 }, [0, -0.01, -0.005]], [rbox(0.13, 0.11, 0.05, 0.02), { a: '#dfe6ee', gloss: 0.6 }, [0, 0.05, 0.06]], [cyl, { a: INK, gloss: 0.8 }, [0, 0.06, 0.088], [P / 2, 0, 0], [0.034, 0.01, 0.034]], [box, '#ff3a2a', [0.008, 0.068, 0.096], [0, 0, -0.7], [0.006, 0.034, 0.006], 1.5], ...[0, 1, 2].map(i => [ball, ['#4dff7a', '#ffd23a', '#ff4a3a'][i], [-0.03 + i * 0.03, -0.055, 0.045], O, [0.011, 0.011, 0.008], 1.7]),
  ...ROCKET.flatMap(x => [[turned([[0.058, -0.2], [0.082, -0.13], [0.09, 0], [0.085, 0.12], [0.074, 0.17]], { sides: 22 }), { a: '#f7f9fc', gloss: 0.6 }, [x, 0, 0.03]], [turned([[0.075, 0.168], [0.062, 0.24], [0.036, 0.3], [0.001, 0.335]], { sides: 22 }), { a: '#e2304a', gloss: 0.65 }, [x, 0, 0.03]], [ring(0.086, 0.012, 26, 6).rotateX(P / 2), GOLD, [x, 0.085, 0.03], O, I, 1.08], [ring(0.083, 0.012, 26, 6).rotateX(P / 2), GOLD, [x, -0.12, 0.03], O, I, 1.08],
    [turned([[0.05, -0.19], [0.072, -0.262], [0.062, -0.262], [0.04, -0.2]], { sides: 20 }), { a: '#5b6577', gloss: 0.8 }, [x, 0, 0.03]], [ball, '#ffb02e', [x, -0.235, 0.03], O, [0.045, 0.02, 0.045], 1.9],
    [new THREE.SphereGeometry(1, 14, 10), { a: '#59c8f5', gloss: 0.95 }, [x, 0.03, 0.105], O, [0.034, 0.034, 0.018], 1.2], [ring(0.035, 0.009, 18, 6), GOLD, [x, 0.03, 0.112], O, I, 1.1], ...[[Math.sign(x), 0], [0, 1]].map(([dx, dz]) => [new THREE.CylinderGeometry(0.02, 0.075, 0.15, 4, 1).scale(1, 1, 0.16), { a: '#e2304a', gloss: 0.5 }, [x + dx * 0.095, -0.17, 0.03 + dz * 0.09], [0, dx ? 0 : P / 2, 0]])])];
/* Elden ur raketerna. Origo är vid munstyckena, så att den går att dra ut. */
export const FLAME_Y = -0.25;
export const rocketFlames = () => ROCKET.flatMap(x => [[turned([[0.048, 0], [0.062, -0.06], [0.04, -0.17], [0.001, -0.3]], { sides: 12, lobes: 5 }), '#ff6a1e', [x, 0, 0.03], O, I, 1.9], [turned([[0.03, 0], [0.036, -0.04], [0.02, -0.11], [0.001, -0.19]], { sides: 10 }), '#ffe27a', [x, 0, 0.03], O, [1, 1, 1.9], 2.4]]);

/* ---------- Till följeslagaren ---------- */
/* Partyhatten. Origo är mitt i den nedre kanten. */
export const partyHat = () => [[turned([[0.145, 0], [0.15, 0.006], [0.1, 0.16], [0.05, 0.3], [0.001, 0.41]], { sides: 26 }), { a: '#7a56e8', gloss: 0.35 }], ...[0.0, 0.135, 0.27].map((y, i) => [ring(0.15 - i * 0.046, 0.013 - i * 0.002, 26, 6).rotateX(P / 2), ['#ffc62e', '#ff5fa2', '#ffc62e'][i], [0, y, 0], O, I, 1.1]),
  ...Array.from({ length: 12 }, (_, i) => { const a = i * 2.4, k = 0.13 + (i * 5 % 12) / 12 * 0.6, r = 0.15 * (1 - k) + 0.004; return [ball, ['#ffffff', '#5ff0d0', '#ffe07a'][i % 3], [Math.cos(a) * r, 0.41 * k, Math.sin(a) * r], O, [0.018, 0.018, 0.018], 1.15]; }), [new THREE.IcosahedronGeometry(1, 1), '#ff5fa2', [0, 0.42, 0], O, [0.055, 0.055, 0.055], 1.1], ...spin(7, (a, i) => [[limb([[0, 0.43, 0], [Math.cos(a) * 0.07, 0.5, Math.sin(a) * 0.07], [Math.cos(a) * 0.12, 0.47, Math.sin(a) * 0.12]], [0.012, 0.012, 0.004], 4), ['#ffc62e', '#5ff0d0', '#ff5fa2'][i % 3], O, O, I, 1.1]])];
/* Solglasögonen. Glasen sitter 0,1 meter från mitten och skalas efter djurets ögon. */
export const shades = () => [...two(s => [[rbox(0.158, 0.112, 0.03, 0.045), { a: '#ff5fa2', gloss: 0.6 }, [s * 0.1, 0, 0], [0, s * -0.22, s * 0.06], I, 1.05], [rbox(0.128, 0.084, 0.03, 0.036), { a: '#15131f', gloss: 1 }, [s * 0.1, 0, -0.008], [0, s * -0.22, s * 0.06]], [box, '#cfe8ff', [s * 0.1 - 0.03, 0.014, -0.026], [0, s * -0.22, -0.6], [0.012, 0.05, 0.003], 1.3], [limb([[s * 0.172, 0.012, 0.012], [s * 0.21, 0.012, 0.12], [s * 0.2, 0, 0.22]], 0.013, 6), { a: '#ff5fa2', gloss: 0.6 }]]), [limb([[-0.035, 0.012, -0.004], [0, 0.026, -0.012], [0.035, 0.012, -0.004]], 0.012, 6), { a: '#ff5fa2', gloss: 0.6 }]];
/* Halsduken runt halsen, med en ände som hänger ned. Ringens radie är 0,2 meter. */
export const neckScarf = () => { const RED = '#e2304a'; return [...Array.from({ length: 16 }, (_, i) => { const a = i / 16 * P * 2; return [new THREE.TorusGeometry(0.2, 0.052, 9, 4, P / 8 + 0.02), i % 2 ? CREAM : RED, O, [P / 2, 0, a]]; }),
  ...[0, 1, 2, 3].map(i => [rbox(0.1, 0.075, 0.034, 0.014), i % 2 ? CREAM : RED, [0.09 + i * 0.006, -0.05 - i * 0.07, -0.205 - i * 0.004], [0.1, 0, 0.08]]), ...[-0.03, -0.01, 0.01, 0.03].map(x => [box, RED, [0.115 + x, -0.32, -0.222], [0.1, 0, 0.08], [0.012, 0.05, 0.012]]), [ball, RED, [0.085, 0, -0.205], O, [0.06, 0.055, 0.045]]]; };

/* ---------- Draken: som djuren i samling.js, men med vingar som slår ---------- */
const SKIN = { ...fade('#12806f', '#45d8b0', 0.3, 1.05), gloss: 0.35 }, BELLY = '#ffe39a', SPIKE = '#ff9a2e';
const wingSheet = s => { const rows = [[0, 0.02, 0], [0.24, 0.3, 0.05], [0.56, 0.42, 0.12]], tips = [[0.02, -0.12, 0.26], [0.26, -0.02, 0.36], [0.46, 0.08, 0.38], [0.72, 0.2, 0.3]], pos = [], tri = (a, b, c) => { for (const p of s > 0 ? [a, b, c, a, c, b] : [a, c, b, a, b, c]) pos.push(s * p[0], p[1], p[2]); };
  tri(rows[0], tips[0], rows[1]); tri(rows[1], tips[0], tips[1]); tri(rows[1], tips[1], rows[2]); tri(rows[2], tips[1], tips[2]); tri(rows[2], tips[2], tips[3]); const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.computeVertexNormals(); return [out, rows, tips]; };
const wing = s => { const [sheet, rows, tips] = wingSheet(s), at = p => [s * p[0], p[1], p[2]]; return [[sheet, fade('#ff7a2e', '#ffcf5a', -0.1, 0.42), O, O, I, 1.08], [limb([at(rows[0]), at(rows[1]), at(rows[2]), at(tips[3])], [0.036, 0.03, 0.022, 0.006], 7), '#1a9c86'], ...[0, 1, 2].map(i => [limb([at(rows[i ? i === 1 ? 1 : 2 : 0]), at(tips[i])], [0.018, 0.005], 5), '#1a9c86']), [new THREE.ConeGeometry(0.02, 0.07, 6), CREAM, at([0.24, 0.34, 0.03])]]; };
export const dragon = {
  at: [[-0.13, 0.3, -0.16], [0.13, 0.3, -0.16], [0.14, 0.3, 0.24], [-0.14, 0.3, 0.24]],
  leg: () => [[limb([[0, 0.05, 0], [0, -0.1, 0.02], [0, -0.23, -0.01]], [0.095, 0.075, 0.06], 8), '#1fa08a'], [lump([[0, -0.25, -0.01, 0.065], [0, -0.265, -0.07, 0.055]], { k: 0.06, detail: 4 }), '#1fa08a'], ...[-0.035, 0, 0.035].map(x => [new THREE.ConeGeometry(0.016, 0.05, 5), CREAM, [x, -0.28, -0.13], [-P / 2, 0, 0]])],
  body: () => [[lump([[0, 0.45, 0.24, 0.2], [0, 0.46, 0.04, 0.215], [0, 0.5, -0.16, 0.18], [0, 0.66, -0.26, 0.125], [0, 0.82, -0.3, 0.115]], { k: 0.17, detail: 8 }), SKIN], [lump([[0, 0.38, 0.1, 0.175], [0, 0.4, -0.12, 0.165], [0, 0.56, -0.29, 0.1], [0, 0.72, -0.34, 0.08]], { k: 0.14, detail: 7 }), BELLY],
    [lump([[0, 0.99, -0.32, 0.18], [0, 0.95, -0.48, 0.125], [0, 0.92, -0.6, 0.1], [0.09, 1.04, -0.4, 0.08], [-0.09, 1.04, -0.4, 0.08]], { k: 0.12, detail: 8 }), SKIN], [lump([[0, 0.86, -0.46, 0.1], [0, 0.855, -0.57, 0.082]], { k: 0.09, detail: 6 }), BELLY], [limb([[-0.1, 0.885, -0.5], [-0.07, 0.875, -0.655], [0, 0.88, -0.7], [0.07, 0.875, -0.655], [0.1, 0.885, -0.5]], 0.011, 6), '#0c5a4e'],
    ...two(s => [[ball, '#ffffff', [s * 0.115, 1.055, -0.475], [0, s * -0.55, 0], [0.056, 0.066, 0.036], 1.05], [ball, '#e0641a', [s * 0.123, 1.053, -0.5], [0, s * -0.55, 0], [0.036, 0.046, 0.022], 1.15], [ball, INK, [s * 0.126, 1.052, -0.513], [0, s * -0.55, 0], [0.018, 0.034, 0.014]], [ball, '#ffffff', [s * 0.112, 1.073, -0.522], O, [0.011, 0.011, 0.008], 1.4], [ball, '#0c5a4e', [s * 0.04, 0.965, -0.695], O, [0.015, 0.012, 0.01]],
      [limb(curve([[s * 0.09, 1.12, -0.26], [s * 0.14, 1.22, -0.18], [s * 0.15, 1.32, -0.06]], 7), [0.044, 0.04, 0.035, 0.03, 0.024, 0.017, 0.01, 0.003], 9), CREAM, O, O, I, 1.08], [blade(0.17, 0.09, { segs: 3, lift: 0.4, bend: 0.5 }), '#ff9a4a', [s * 0.15, 1.02, -0.28], [0.3, s * 1.9, 0]], [new THREE.ConeGeometry(0.012, 0.035, 5), '#ffffff', [s * 0.05, 0.865, -0.66], [P, 0, 0], I, 1.1]]),
    ...[[1.18, -0.24, 0.06], [1.05, -0.13, 0.075], [0.88, -0.13, 0.08], [0.74, -0.06, 0.085], [0.69, 0.08, 0.09], [0.66, 0.24, 0.085]].map(([y, z, r], i) => [new THREE.ConeGeometry(r, r * 1.9, 4), SPIKE, [0, y, z], [[0.7, 1, 1.1, 0.5, 0.1, 0.3][i], 0, 0], [0.34, 1, 1], 1.12])],
  wings: [[[-0.12, 0.62, -0.02], () => wing(-1)], [[0.12, 0.62, -0.02], () => wing(1)]],
  tail: [[0, 0.45, 0.36], () => [[limb(curve([[0, 0, 0], [0, -0.06, 0.17], [0, -0.07, 0.35], [0, 0.04, 0.53], [0, 0.18, 0.62]], 8), [0.165, 0.14, 0.115, 0.094, 0.076, 0.06, 0.045, 0.034, 0.024], 10), '#1fa08a'], [new THREE.ConeGeometry(0.1, 0.18, 4), SPIKE, [0, 0.27, 0.655], [0.4, 0, 0], [1, 1, 0.35], 1.15], ...[[0.12, 0.08], [0.06, 0.24], [0.05, 0.4]].map(([y, z], i) => [new THREE.ConeGeometry(0.075 - i * 0.012, 0.14 - i * 0.02, 4), SPIKE, [0, y, z], [0.6, 0, 0], [0.34, 1, 1], 1.12])]],
  hatt: [[0, 1.13, -0.36], [-0.12, 0, 0.12], 0.72], glas: [[0, 1.055, -0.535], [0.06, 0, 0], 1.12], hals: [[0, 0.72, -0.28], [-0.5, 0, 0], 0.7],
};

/* ---------- Mönstren på skateboarden ----------
   deck(x, z, lift) ger höjden på däcket. Varje figur läggs både på ovansidan och på undersidan. */
const outline = pts => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
const star = (x, z, r, turn = 0, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = i * P / n + turn, q = i % 2 ? r * 0.42 : r; return [x + Math.sin(a) * q, z + Math.cos(a) * q]; });
const disc = (x, z, r, n = 20, sx = 1, sz = 1, turn = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * P * 2, u = Math.cos(a) * r * sx, v = Math.sin(a) * r * sz; return [x + u * Math.cos(turn) - v * Math.sin(turn), z + u * Math.sin(turn) + v * Math.cos(turn)]; });
/* Eldtungor från nosen (−z) och bakåt */
const flames = (k, w) => { const tips = [[-1, 0.05], [-0.62, -0.2], [-0.3, 0.3], [0.04, -0.12], [0.36, 0.38], [0.66, -0.16], [1, 0.12]], nose = -0.6, out = [[-w, nose + 0.2]]; tips.forEach(([x, z], i) => { out.push([x * w, nose + 0.2 + (z + 0.42) * k]); if (tips[i + 1]) out.push([(x + tips[i + 1][0]) / 2 * w, nose + 0.24 + 0.12 * k]); }); out.push([w, nose + 0.2], [w * 0.8, nose + 0.08], [w * 0.4, nose + 0.01], [-w * 0.4, nose + 0.01], [-w * 0.8, nose + 0.08]); return out; };
const bolt = (x, z, s, m = 1) => [[-0.05, -0.34], [0.09, -0.34], [0.03, -0.09], [0.115, -0.09], [-0.045, 0.36], [0.0, 0.05], [-0.1, 0.05]].map(([a, b]) => [x + a * s * m, z + b * s]);
export const PATTERNS = {
  eld: { grip: '#19151f', under: '#19151f', edge: '#ff7a1e', wheels: '#ff4a1e', art: [[flames(1.05, 0.158), '#e8291c'], [flames(0.8, 0.142), '#ff8a1e'], [flames(0.52, 0.118), '#ffd83a']] },
  rymd: { grip: '#231a5c', under: '#231a5c', edge: '#8f6bff', wheels: '#5ff0ff', art: [[disc(-0.02, -0.02, 0.105), '#ff7ab8'], [disc(-0.045, -0.05, 0.05), '#ffb0d6'], [disc(-0.02, -0.02, 0.165, 28, 1, 0.24, 0.5), '#ffd45a'], [disc(-0.02, -0.035, 0.1, 20, 1, 0.55, 0.5), '#ff7ab8'], [disc(0.07, 0.34, 0.05), '#5ff0ff'], ...[[-0.09, 0.32, 0.034], [0.09, -0.29, 0.042], [-0.08, -0.34, 0.03], [0.03, 0.46, 0.028], [0.12, 0.13, 0.026], [-0.12, 0.18, 0.022], [-0.01, -0.46, 0.036], [-0.03, 0.24, 0.018]].map(([x, z, r], i) => [star(x, z, r, i), i % 3 ? '#ffffff' : '#ffe98a'])] },
  blixt: { grip: '#1fb8bd', under: '#1fb8bd', edge: '#ffffff', wheels: '#ffe03a', art: [[bolt(0, 0.015, 1.28), '#ffffff'], [bolt(0, 0, 1.12), '#ffe03a'], [bolt(-0.09, 0.42, 0.34, -1), '#ffffff'], [bolt(0.1, -0.4, 0.34, -1), '#ffffff'], [disc(-0.1, -0.22, 0.02, 10), '#ffe03a'], [disc(0.1, 0.24, 0.02, 10), '#ffe03a']] },
};
/* y(z) = däckets höjd. Figurerna ligger i lager, tunt ovanpå varandra. */
export const decals = (name, y) => PATTERNS[name].art.flatMap(([pts, color], i) => [1, -1].map(side => {
  const g = new THREE.ShapeGeometry(outline(pts)), p = g.attributes.position, idx = Array.from(g.index.array); for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getY(k); p.setXYZ(k, x, y(z) + (side > 0 ? 0.004 + i * 0.0025 : -0.054 - i * 0.0025), z); }
  const up = () => { g.computeVertexNormals(); return g.attributes.normal.getY(0) * side > 0; }; if (!up()) { for (let k = 0; k < idx.length; k += 3) [idx[k], idx[k + 1]] = [idx[k + 1], idx[k]]; g.setIndex(idx); up(); } return [g, blank(color, 0.4), O, O, I, 1.08];
}));
