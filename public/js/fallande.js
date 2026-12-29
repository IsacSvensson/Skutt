/* Sakerna som faller från himlen, två i varje värld. De landar i en fil och ligger sedan kvar som ett vanligt hinder.
   Var och när de faller bestäms av fall() i rules.js, och skuggan ritas i effekter.js. */
import * as THREE from '../vendor/three/three.module.js';
import { lump, limb, blade, rbox, turned, spin, dusted, fade, eyes, onto, curve } from './former.js';
import { meteorParts } from './tvspel.js';
import { mirrorBall, amp } from './musik.js';
import { cone } from './skate.js';
import { coffin, skeleton, spiderBody, spiderLeg } from './gastar.js';

const O = [0, 0, 0], I = [1, 1, 1], P = Math.PI, INK = '#22212e', WHITE = '#ffffff';
const ball = new THREE.SphereGeometry(1, 16, 11), dot = new THREE.IcosahedronGeometry(1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 18);
/* Förvånade ögon och en rund mun: sakerna blir lika överraskade som barnen */
const gape = (y, z, d, r, lip = '#5a1a2a') => [...eyes(y, z, d, r), [ball, lip, [0, y - r * 2.3, z + r * 0.3], O, [r * 0.62, r * 0.85, r * 0.4]]];
/* Bitar som sprätt upp runt nedslaget */
const crumbs = (colors, r = 0.98, s = 0.17) => spin(9, (a, i) => [[lump([[0, 0, 0, s * (0.8 + 0.5 * Math.abs(Math.sin(i * 2.3)))], [s * 0.7, -0.02, 0.03, s * 0.6]], { detail: 2, k: 0.05 }), colors[i % colors.length], [Math.cos(a) * r, s * 0.35, Math.sin(a) * r * 0.85]]]);

const PARTS = {
  vinter: {
    snoklump: () => [[lump([[0, 1.02, 0, 0.98], [0.62, 0.62, 0.1, 0.52], [-0.64, 0.7, 0, 0.5], [0.48, 1.62, -0.1, 0.46], [-0.42, 1.68, 0, 0.42], [0, 0.4, 0.4, 0.55]], { k: 0.14, detail: 8, rough: 0.05, freq: 4 }), fade('#7fb2e0', '#ffffff', 0, 1.6)], ...gape(1.32, 0.95, 0.3, 0.19, '#2c4a72'), ...crumbs(['#ffffff', '#cfe4f5']),
      ...[[0.78, 1.75, 0.7], [-0.72, 1.85, 2.4], [0.05, 2.0, 1.5]].flatMap(([x, y, a]) => [[limb([[x, y - 0.15, 0], [x + Math.cos(a) * 0.45, y + 0.35, 0.05]], [0.06, 0.03], 6), '#6a4a34'], ...[0.15, 0.4, 0.65, 0.9].flatMap(q => [-1, 1].map(s => [blade(0.36, 0.05, { segs: 3, lift: 0.5, bend: 0.5 }), q > 0.5 ? '#3f9a5a' : '#2c7a4a', [x + Math.cos(a) * 0.45 * q, y - 0.1 + 0.45 * q, 0.05], [0, 0, a + s * 0.8]]))])],
    // Istappen har landat med spetsen nedåt
    istapp: () => [[turned([[0.02, -0.1], [0.24, 0.5, 0.05], [0.42, 1.1, 0.07], [0.6, 1.8, 0.07], [0.72, 2.35, 0.06], [0.62, 2.6], [0.001, 2.7]], { sides: 18, lobes: 5, twist: 0.35 }), fade('#3f8fd8', '#e4f7ff', 0, 2.6), O, O, I, 1.1], ...[[0.52, 0.12, 0.34], [-0.5, 0.2, -0.3], [0.1, 0.42, 0.1]].map(([x, z, t]) => [turned([[0.02, 0.9], [0.13, 1.5], [0.24, 2.2], [0.2, 2.45], [0.001, 2.5]], { sides: 9 }), fade('#5aa6e6', '#f0fbff', 0.9, 2.4), [x, 0, z], [0, 0, -t * 0.35], I, 1.12],
      ), [lump([[0, 2.62, 0, 0.62], [0.42, 2.52, 0.12, 0.42], [-0.44, 2.54, 0.05, 0.42]], { k: 0.3, detail: 6 }), '#ffffff'], ...gape(1.95, 0.6, 0.24, 0.16, '#1f4f86'), ...crumbs(['#bfe4ff', '#ffffff', '#7fc0f0'], 0.72, 0.24)],
  },
  djungel: {
    // De tre groparna på en kokosnöt är redan ett ansikte
    kokosnot: () => [[lump([[0, 1.02, 0, 0.98], [0, 1.4, 0, 0.72], [0, 0.72, 0, 0.8]], { k: 0.4, detail: 8, rough: 0.03, freq: 12 }), fade('#5a3420', '#a8754a', 0, 2.1)], ...spin(16, (a, i) => [[limb([0.35, 0.8, 1.25, 1.7].map((y, j) => { const r = [0.86, 1.02, 0.98, 0.7][j]; return [Math.cos(a + 0.06 * Math.sin(j * 2 + i)) * r, y, Math.sin(a + 0.06 * Math.sin(j * 2 + i)) * r]; }), [0.012, 0.028, 0.026, 0.01], 4), i % 2 ? '#c79a68' : '#7a4c2c']]),
      ...[-1, 1].flatMap(a => [[ball, '#2b150c', [a * 0.32, 1.38, 0.86], O, [0.2, 0.24, 0.14]], [ball, WHITE, [a * 0.32, 1.4, 0.93], O, [0.14, 0.17, 0.09], 1.1], [dot, INK, [a * 0.3, 1.38, 1], O, [0.075, 0.095, 0.05]]]), [ball, '#2b150c', [0, 0.92, 0.95], O, [0.17, 0.23, 0.12]], ...spin(5, a => [[blade(0.75, 0.2, { segs: 4, lift: 0.7, bend: 1.2, fold: 0.2 }), '#4fa53f', [0, 2.02, 0], [0, a, 0]]]), ...crumbs(['#fff6e2', '#8a5a34'])],
    klippblock: () => [[lump([[0, 0.98, 0, 0.95], [0.58, 0.62, 0.1, 0.62], [-0.6, 0.7, 0, 0.6], [0.45, 1.62, -0.05, 0.55], [-0.4, 1.78, 0, 0.5], [0, 0.35, 0.3, 0.7]], { k: 0.07, detail: 7, rough: 0.1, freq: 3 }), dusted('#a49a8a', '#6fae45', 0.6, 0.85)], ...gape(1.32, 0.9, 0.28, 0.17, '#4a4238'), ...[[-0.95, 1.5, 0.4, 0.5], [0.95, 1.5, 0.35, 2.4]].map(([x, y, z, a]) => [limb([[x, y, z], [x * 1.08, y - 0.4, z + 0.12], [x * 1.02, y - 0.85, z + 0.2]], [0.05, 0.045, 0.02], 6), '#4f9a41']), ...crumbs(['#8a8276', '#b8b0a0', '#6fae45'], 1, 0.2)],
  },
  godis: {
    // En inslagen kola på högkant, med papperet uppfläkt i båda ändarna
    jattekola: () => { const body = [[rbox(1.35, 1.2, 1.15, 0.3), '#ff9a3c'], ...[-0.42, 0, 0.42].map(x => [rbox(0.2, 1.24, 1.19, 0.08), '#e8446e', [x, 0, 0]]), ...[-1, 1].map(s => [turned([[0.2, 0], [0.24, 0.12, 0.1], [0.62, 0.55, 0.16], [0.66, 0.6, 0.18], [0.3, 0.3, 0.1], [0.001, 0.2]], { sides: 24, lobes: 8 }), s > 0 ? '#ffd166' : '#ffb84f', [s * 0.62, 0, 0], [0, 0, -s * P / 2], I, 1.08])]; return [...onto(body, [0, 1.12, 0], [0, 0, 0.62], 1.02), ...gape(1.26, 0.6, 0.27, 0.17), ...crumbs(['#ffd166', '#ff8fb4', '#fff1d0'])]; },
    gelehallon: () => [[lump([[0, 0.62, 0, 0.78], [0, 1.15, 0, 0.8], [0, 1.6, 0, 0.6]], { k: 0.3, detail: 5 }), '#d81f5c'], ...[[0.36, 0.86, 9], [0.78, 1, 10], [1.2, 0.95, 10], [1.6, 0.72, 8], [1.92, 0.4, 5]].flatMap(([y, r, n], j) => spin(n, (a, i) => [[dot, fade('#e02a68', '#ff86ac', 0.2, 2.2), [Math.cos(a + j * 0.35) * r * 0.86, y, Math.sin(a + j * 0.35) * r * 0.86], O, [0.3, 0.27, 0.3], (i + j) % 3 ? 1.05 : 1.2]])), ...spin(6, a => [[blade(0.62, 0.2, { segs: 4, lift: 0.55, bend: 0.9, fold: 0.2 }), '#4fc46a', [0, 2.12, 0], [0, a, 0], I, 1.05]]), ...gape(1.36, 0.98, 0.3, 0.18), ...crumbs(['#ffffff', '#ff9abf'], 1.02, 0.12)],
  },
  spel: {
    byggkloss: () => { const brick = (k, w = 1.7) => [[rbox(w, 0.86, 1.25, 0.07), k], ...[-1, 1].flatMap(a => [-1, 1].map(b => [cyl, k, [a * w * 0.25, 0.5, b * 0.31], O, [0.24, 0.2, 0.24], 1.1])), ...[-1, 1].flatMap(a => [-1, 1].map(b => [cyl, WHITE, [a * w * 0.25, 0.605, b * 0.31], O, [0.15, 0.01, 0.15], 0.92]))]; return [...onto(brick('#e23b3b'), [0, 0.42, 0]), ...onto(brick('#2f7fe0'), [0.08, 1.31, 0], [0, 0.22, 0]), ...onto(brick('#ffc52e', 1.2), [-0.1, 2.18, 0], [0, -0.3, 0.06]), ...onto(gape(0, 0, 0.32, 0.18), [0.1, 1.42, 0.66], [0, 0.22, 0]), ...crumbs(['#e23b3b', '#ffc52e', '#2f7fe0', '#3fbf5a'], 1.05, 0.13)]; },
    meteorit: () => [...onto(meteorParts(5), [0, 1.02, 0], [0.4, 0.6, 0.2], 1.02), ...spin(11, (a, i) => [[lump([[0, 0, 0, 0.3], [0.2, -0.05, 0.05, 0.22]], { detail: 3, k: 0.1, rough: 0.06, freq: 8 }), i % 2 ? '#6a5464' : '#8a7080', [Math.cos(a) * 1, 0.02, Math.sin(a) * 0.95], [0, a, 0]]]), ...spin(7, (a, i) => [[turned([[0.17, 0], [0.13, 0.25], [0.001, 0.62 + 0.2 * (i % 2)]], { sides: 7 }), i % 2 ? '#ffc52e' : '#ff6a1e', [Math.cos(a) * 0.62, 1.72 - 0.1 * (i % 3), Math.sin(a) * 0.5 - 0.1], [0, 0, -Math.cos(a) * 0.5], I, 1.8]]), ...gape(1.25, 0.95, 0.3, 0.18, '#ff8a2e')],
  },
  musik: {
    hogtalarlada: () => [...onto(amp(1.75, 2.2, '#33313f', '#cdb489', 1, 1), [0.06, 0.02, 0], [0, 0, 0.1]), ...onto(gape(0, 0, 0.32, 0.19), [-0.12, 1.78, 0.55], [0, 0, 0.1]), ...[-0.5, 0.5].map(x => [limb([[x, 2.3, 0], [x + 0.1, 2.62, 0.1], [x + 0.36, 2.5, 0.2]], [0.045, 0.045, 0.03], 6), '#c6cedb']), ...crumbs(['#f2b32c', '#54516a', '#cdb489'])],
    diskokula: () => [...onto(mirrorBall(1.02, 7), [0, 1.02, 0], [0.2, 0.4, 0.15]), [cyl, '#c6cedb', [-0.16, 2.06, 0.18], [0.2, 0, 0.15], [0.22, 0.18, 0.22], 1.1], [limb([[-0.18, 2.12, 0.2], [-0.1, 2.5, 0.1], [0.25, 2.55, 0], [0.4, 2.3, 0.1]], 0.035, 6), INK], ...gape(1.25, 0.98, 0.3, 0.18, '#3a2f6a'), ...crumbs(['#f4f7ff', '#ffd9ec', '#a9ecf2', '#ffe9b0'], 1.02, 0.12)],
  },
  skate: {
    jattekon: () => [...onto(cone(), [0, 0, 0], [0, 0.2, 0.05], 2.2), ...gape(1.24, 0.42, 0.24, 0.17, '#7a1e10'), ...crumbs(['#ff7a2e', WHITE, '#b3abc4'], 1.05, 0.14)],
    basketboll: () => [[ball, { a: '#ff8a34', gloss: 0.25 }, [0, 1.02, 0], O, [1.02, 1.02, 1.02]], ...[[0, 0.3, 0], [P / 2, 0, 0], [0, P / 2 + 0.3, 0]].map(r => [new THREE.TorusGeometry(1.015, 0.035, 6, 40), '#5a2a1c', [0, 1.02, 0], r]), ...gape(1.3, 0.94, 0.3, 0.19, '#5a2a1c'), ...crumbs(['#b3abc4', '#cfc4b8', '#ff8a34'], 1.02, 0.15)],
  },
  halloween: {
    // Kistan har landat på högkant, och locket gick upp
    kista: () => [...onto(coffin({ open: 0.8 }), [-0.08, 0, -0.1], [0, 0.06, 0], 1.0), ...onto(skeleton({ few: true, reach: 0.8, glow: '#8dff4a' }), [-0.06, 0.03, 0.12], O, 0.98), ...crumbs(['#5b484a', '#80593f', '#453538'], 0.86, 0.2)],
    // Spindeln har firat ned sig och reser sig på bakbenen
    spindelfall: () => [...onto(spiderBody({ high: 0 }), [0, 1.12, -0.05], [-0.42, 0, 0], 1.25), ...[-1, 1].flatMap(a => [0, 1, 2, 3].flatMap(i => onto(i < 1 ? [[limb(curve([[a * 0.22, 0, 0.2], [a * 0.72, 0.55, 0.42], [a * 0.8, 0.95, 0.66], [a * 0.5, 0.75, 0.98]], 8), [0.1, 0.1, 0.095, 0.09, 0.08, 0.07, 0.055, 0.035, 0.008], 6), '#6a5078']] : spiderLeg(a, i, 0.82, 0.68), [0, i < 1 ? 1.12 : 0.05, 0], O, 1.12))), [limb([[0, 1.5, -0.6], [0.05, 4.4, -0.7]], 0.022, 4), '#dfe6f2', O, O, I, 1.2], ...crumbs(['#5b484a', '#dfe6f2', '#453538'], 0.95, 0.18)],
  },
};
export const fallersFor = (name, build) => Object.fromEntries(Object.entries(PARTS[name]).map(([id, parts]) => [id, { type: 'block', move: 'faller', alive: true, geo: build(parts()) }]));
