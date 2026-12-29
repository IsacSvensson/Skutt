/* Dikena tvärs över banan, ett i varje värld: vaken, floden, chokladfloden, lavasprickan, lerpölen, poolen och slemträsket.
   Gropen är en platt ruta som ser djup ut (makeTrench i grafik/vatten.js). I varje dike bor någon som följer spelaren med blicken och hoppar med.
   Den håller till mellan två filer, så att ingen springer in i den. Den närmaste kanten är låg, så att man ser ned i gropen på långt håll. */
import * as THREE from '../vendor/three/three.module.js';
import { clamp, smooth } from './util.js';
import { lump, limb, blade, rbox, turned, spin, fade, dusted, eyes, beady, onto, curve, swirlBall, striped } from './former.js';
import { makeTrench, trenchShape } from './grafik/vatten.js';
import { spray } from './grafik/partiklar.js';
import { sound } from './sound.js';
import { femur, hand, skull, zombie } from './gastar.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], INK = '#22212e', WHITE = '#ffffff', HOME = 1.2, EDGE = 1.42;
const ball = new THREE.SphereGeometry(1, 16, 11), bead = new THREE.SphereGeometry(1, 10, 7), cyl = new THREE.CylinderGeometry(1, 1, 1, 14);
const both = fn => [-1, 1].flatMap(fn), hash = i => { const q = Math.sin(i * 91.7 + 13.1) * 43758.5; return q - Math.floor(q); };
/* Stenar, is eller grädde längs båda kanterna. fn(x, z, nummer, höjd) svarar med delarna. */
const banks = (n, fn) => [-EDGE, EDGE].flatMap((z, j) => Array.from({ length: n }, (_, i) => fn(-3.66 + 7.32 * i / (n - 1), z, i + j * n, j ? 0.5 : 1)).flat());

/* Hur gästen vrider sig för att se spelaren */
const facing = (q, x, z = 0) => clamp(Math.atan2(q.x - x, Math.max(1.4, 1.2 - q.z - z)), -0.8, 0.8);
/* Spelarens höjd just nu, om diket är nära. Gästerna hoppar lika högt. */
const along = q => (q.eta < 2.2 ? q.up : 0);

const DITCHES = {
  vinter: {
    // En säl som bollar. När spelaren hoppar kastar den upp bollen.
    isvak: {
      water: { deep: '#083a6b', light: '#1f74b4', foam: '#e4f7ff', wall: '#2f97d4', lip: '#eefaff', depth: 0.22, flow: 0.16, cells: 1.25, lines: 0.42, froth: 0.6 }, splash: ['#eafaff', '#8fd3f2', '#ffffff'],
      bank: () => banks(9, (x, z, i, low) => [[turned([[0.44, 0], [0.5, 0.1], [0.42, 0.24], [0.001, 0.25]], { sides: 5 }), { ...fade('#9fdcf6', '#f2fbff', 0, 0.24), gloss: 0.6 }, [x, -0.03, z], [(hash(i) - 0.5) * 0.35, i * 1.3, (hash(i + 40) - 0.5) * 0.4], [0.9 + hash(i + 7) * 0.4, low * (0.8 + hash(i + 3) * 0.9), 0.62]],
        ...(i % 2 ? [[lump([[0, 0, 0, 0.26], [0.26, -0.03, 0.04, 0.2]], { detail: 3, k: 0.12 }), WHITE, [x + 0.42, 0.02, z * 1.05], O, [1.2, low * 0.8, 0.9]]] : [])]),
      drift: () => [[-2.7, 0.3, 0.5], [0.1, -0.25, 0.42], [2.75, 0.45, 0.46]].flatMap(([x, z, r], i) => [[turned([[r, -0.02], [r * 1.06, 0.06], [r * 0.92, 0.11], [0.001, 0.11]], { sides: 6 }), { ...fade('#a8e0f7', WHITE, 0, 0.1), gloss: 0.5 }, [x, 0, z], [0, i, 0]]]),
      guest: [() => [[lump([[0, -0.15, -0.06, 0.37], [0, 0.2, -0.02, 0.35], [0, 0.56, 0.05, 0.32]], { k: 0.28, detail: 6 }), { ...fade('#5b7288', '#a7bccd', -0.1, 0.85), gloss: 0.55 }], [lump([[0, 0.02, 0.17, 0.26], [0, 0.3, 0.19, 0.2]], { k: 0.2, detail: 5 }), '#dfe9f0'], [lump([[-0.1, 0.48, 0.33, 0.125], [0.1, 0.48, 0.33, 0.125]], { k: 0.08, detail: 4 }), '#f3f8fb'],
        [bead, INK, [0, 0.58, 0.44], O, [0.07, 0.05, 0.05]], ...beady(0.7, 0.29, 0.15, 0.075), ...both(a => [[lump([[a * 0.36, 0.1, 0.16, 0.13], [a * 0.54, 0.04, 0.3, 0.11]], { k: 0.12, detail: 4 }), '#5b7288', O, O, [1, 0.6, 1]], ...[0, 1].map(k => [limb([[a * 0.17, 0.5 - k * 0.05, 0.42], [a * 0.38, 0.54 - k * 0.1, 0.4]], [0.012, 0.006], 4), INK])])],
      () => [[swirlBall(0.25, { pairs: 3, sides: 18, n: 8, twist: 0 }), striped('#e8344e', WHITE)]]],
      live([seal, toy], q, x) { const y = 0.05 * Math.sin(q.t * 2.1), a = facing(q, x), up = along(q); seal.position.set(x, y, 0.05); seal.rotation.set(-0.16 - 0.14 * Math.min(1, up), a, 0.07 * Math.sin(q.t * 1.6)); toy.position.set(x + Math.sin(a) * 0.32, y + 0.98 + 0.03 * Math.sin(q.t * 5) + up * 1.15, 0.05 + Math.cos(a) * 0.3); toy.rotation.set(q.t * 1.4, 0.4, up * 2); },
      size: 0.46,
    },
  },
  djungel: {
    // En krokodil som gapar och nafsar efter fötterna
    flod: {
      water: { deep: '#0f7486', light: '#3cc0bd', foam: '#effff8', wall: '#7d5a34', lip: '#6f9c38', depth: 0.2, flow: 0.7, cells: 1.5, lines: 0.75 }, splash: ['#effff8', '#7fdcd6', '#3cc0bd'],
      bank: () => banks(10, (x, z, i, low) => [[lump([[0, 0, 0, 0.27 + 0.09 * hash(i)], [0.24, -0.03, 0.05, 0.2]], { detail: 3, k: 0.1, rough: 0.03, freq: 8 }), i % 3 ? dusted('#b9ab8a', '#7fae48', 0.55, 0.85) : '#6fa53e', [x, 0, z + (hash(i + 9) - 0.5) * 0.12], [0, i, 0], [1.15, low * 0.85, 0.85]],
        ...(low === 1 && i % 2 ? spin(4, a => [[blade(0.75, 0.07, { segs: 3, lift: 1.2, bend: 0.7 }), fade('#3f8f36', '#9ad457', 0, 0.7), [x + 0.38, 0.02, z - 0.1], [0, a + i, 0]]]) : [])]),
      drift: () => [[-2.75, 0.45, 0.42], [2.8, 0.1, 0.46], [0.05, -0.4, 0.34]].flatMap(([x, z, r], i) => [[turned([[r, 0], [r * 1.05, 0.035], [0.001, 0.045]], { sides: 14 }), i % 2 ? '#4f9f3e' : '#69b848', [x, 0, z]], ...(i === 1 ? [] : spin(7, a => [[blade(0.24, 0.085, { segs: 3, lift: 0.75, bend: 0.5 }), '#ff9cc0', [x + 0.05, 0.05, z], [0, a, 0], I, 1.05]])), ...(i === 1 ? [] : [[bead, '#ffd84f', [x + 0.05, 0.13, z], O, [0.07, 0.06, 0.07], 1.1]])]),
      guest: [() => [[lump([[0, 0, -0.72, 0.29], [0, 0.04, -0.34, 0.35], [0, 0.02, 0.02, 0.31]], { k: 0.22, detail: 6 }), { ...fade('#2c7434', '#6bb843', 0, 0.42), gloss: 0.4 }], [lump([[0, 0, 0.16, 0.26], [0, -0.01, 0.52, 0.22], [0, 0, 0.84, 0.18]], { k: 0.16, detail: 5 }), '#a6dc70', O, O, [1, 0.5, 1]], [lump([[0, 0.1, 0.22, 0.15], [0, 0.1, 0.62, 0.13]], { k: 0.2, detail: 4 }), '#ff7d92', O, O, [1, 0.7, 1]],
        ...both(a => [0, 1, 2, 3].map(i => [turned([[0.045, 0], [0.001, 0.12]], { sides: 5 }), WHITE, [a * (0.19 - i * 0.012), 0.09, 0.34 + i * 0.17], [0, 0, a * 0.12]])), ...both(a => [0, 1, 2, 3].map(i => [turned([[0.075, 0], [0.001, 0.15]], { sides: 5 }), '#235f2b', [a * 0.11, 0.33 - i * 0.025, -0.2 - i * 0.2], [-0.35, 0, a * -0.2]]))],
      () => [[lump([[0, 0.12, 0.02, 0.29], [0, 0.08, 0.42, 0.22], [0, 0.07, 0.78, 0.19]], { k: 0.16, detail: 6 }), { ...fade('#3c8f3a', '#8ad352', 0, 0.42), gloss: 0.4 }], [rbox(0.3, 0.05, 0.76, 0.02), '#c4405c', [0, 0, 0.46]], ...both(a => [[ball, '#6bb843', [a * 0.17, 0.36, 0.03], O, [0.155, 0.165, 0.155]], [bead, '#6bb843', [a * 0.08, 0.24, 0.84], O, [0.07, 0.06, 0.07]], [bead, INK, [a * 0.08, 0.28, 0.87], O, [0.028, 0.02, 0.028]], ...[0, 1, 2, 3, 4].map(i => [turned([[0.042, 0], [0.001, 0.12]], { sides: 5 }), WHITE, [a * (0.2 - i * 0.012), 0.02, 0.3 + i * 0.145], [P, 0, 0]])]), ...eyes(0.4, 0.13, 0.17, 0.115)]],
      live([body, jaw], q, x, u) {
        const a = facing(q, x), open = q.eta > 0.1 ? smooth(1.7, 0.45, q.eta) : smooth(-0.03, 0.1, q.eta), up = 0.2 * Math.max(0, 1 - Math.abs(q.eta - 0.04) / 0.22), y = 0.04 * Math.sin(q.t * 1.8) + up;
        if (q.eta > 1) u.snapped = false; else if (q.eta < 0.05 && !u.snapped) { u.snapped = true; if (!q.quiet && Math.abs(q.x - x) < 2) sound.snap(); }
        body.position.set(x, y, -0.1); body.rotation.set(-up * 0.9, a, 0); jaw.position.set(x + Math.sin(a) * -0.05, y + 0.15, -0.15); jaw.rotation.set(-up * 0.9 - open * 0.85 - 0.04, a, 0, 'YXZ'); body.rotation.order = 'YXZ';
      },
      size: 0.5,
    },
  },
  godis: {
    // En badanka av skumgodis
    chokladflod: {
      water: { deep: '#451a08', light: '#7c3a17', foam: '#c4834a', wall: '#d08d4c', lip: '#fff4e4', depth: 0.22, flow: 0.28, lines: 0, froth: 0.6, swirl: 1, layers: 3, gloss: 0.3 }, splash: ['#6b3418', '#96502a', '#d9a06a'],
      bank: () => [...[-EDGE, EDGE].map((z, j) => [lump(Array.from({ length: 15 }, (_, i) => [-3.72 + i * 0.53, 0, z + 0.06 * Math.sin(i * 2 + j), 0.21 + 0.05 * Math.sin(i * 1.7 + j)]), { k: 0.2, detail: 8 }), WHITE, O, O, [1, j ? 0.6 : 1.15, 1]]), ...[-EDGE, EDGE].flatMap((z, j) => Array.from({ length: 9 }, (_, i) => [bead, ['#ff6fa3', '#ffd84f', '#7fd8f5', '#8be08f', '#c79bff'][(i + j) % 5], [-3.3 + i * 0.82, j ? 0.12 : 0.23, z], O, [0.1, 0.085, 0.1], 1.1]))],
      drift: () => [[-2.7, 0.35, '#ffb3cf'], [0.05, -0.3, '#fffaf4'], [2.75, 0.3, '#c9efff'], [-0.35, 0.55, '#fffaf4']].map(([x, z, k], i) => [turned([[0.25, -0.02], [0.31, 0.04], [0.31, 0.24], [0.23, 0.31], [0.001, 0.32]], { sides: 14 }), k, [x, 0, z], [0.14 * (i % 2 ? 1 : -1), 0, 0.12]]),
      guest: [() => [[lump([[0, 0.12, -0.06, 0.37], [0, 0.14, 0.18, 0.33], [0, 0.32, -0.42, 0.13]], { k: 0.3, detail: 6 }), { a: '#ffd53d', gloss: 0.55 }], [lump([[0, 0.66, 0.2, 0.3], [0, 0.4, 0.14, 0.2]], { k: 0.2, detail: 6 }), { a: '#ffdf5e', gloss: 0.55 }], [lump([[-0.07, 0.6, 0.48, 0.075], [0.07, 0.6, 0.48, 0.075], [0, 0.59, 0.56, 0.07]], { k: 0.08, detail: 4 }), { a: '#ff8a3c', gloss: 0.5 }], ...beady(0.75, 0.42, 0.13, 0.06), ...both(a => [[bead, '#ff9fae', [a * 0.2, 0.62, 0.42], O, [0.06, 0.04, 0.03]], [lump([[a * 0.34, 0.24, 0, 0.15], [a * 0.36, 0.3, -0.22, 0.1]], { k: 0.12, detail: 4 }), '#ffc41f'], [lump([[a * 0.13, 0.97, 0.14, 0.09], [a * 0.05, 0.96, 0.14, 0.05]], { k: 0.05, detail: 3 }), '#ff5f9e']])]],
      live([duck], q, x) { const up = along(q); duck.position.set(x, 0.04 * Math.sin(q.t * 2) + up * 0.55, 0.05); duck.rotation.set(-0.25 * Math.min(1, up), facing(q, x), (0.09 + 0.2 * Math.min(1, up)) * Math.sin(q.t * (up > 0.05 ? 17 : 2.4))); },
      size: 0.44,
    },
  },
  spel: {
    // En lavaklump av rutor som skuttar lika högt som spelaren
    lavaspricka: {
      water: { deep: '#f2480f', light: '#ff9d1c', foam: '#fff3a6', wall: '#5b2620', lip: '#463b4d', crust: '#8a2412', heat: 0.85, depth: 0.24, flow: 0.14, cells: 1.1, froth: 0.8, pixel: 9, gloss: 0.2 }, splash: ['#ffc52e', '#ff6a1e', '#fff3a6'],
      bank: () => banks(11, (x, z, i, low) => { const s = 0.34 + 0.26 * hash(i), t = low * (0.16 + 0.26 * hash(i + 5)); return [[rbox(s * 1.35, t * 2, 0.36 + 0.14 * hash(i + 8), 0.03), ['#54475c', '#6a5a70', '#443a4c'][i % 3], [x, t * 0.55, z]], ...(i % 3 === 1 ? [[rbox(0.16, 0.16, 0.16, 0.02), '#ff8a1e', [x + 0.3, t * 1.2, z + 0.12], O, I, 1.7]] : [])]; }),
      drift: () => [[-2.75, 0.3, 0.8, 0.5], [0.05, 0.35, 0.6, 0.4], [2.8, -0.1, 0.7, 0.55]].flatMap(([x, z, w, d]) => [[rbox(w, 0.16, d, 0.03), '#4b3f52', [x, 0.03, z]], [rbox(w * 0.5, 0.05, d * 0.4, 0.02), '#6a5a70', [x - 0.06, 0.12, z]]]),
      guest: [() => [[rbox(0.7, 0.6, 0.6, 0.05), '#ff7a1a', [0, 0.26, 0], O, I, 1.5], [rbox(0.54, 0.3, 0.05, 0.02), '#ffb52e', [0, 0.1, 0.3], O, I, 1.6], ...both(a => [[rbox(0.18, 0.24, 0.06, 0.02), WHITE, [a * 0.16, 0.34, 0.31], O, I, 1.2], [rbox(0.09, 0.14, 0.05, 0.01), INK, [a * 0.13, 0.32, 0.35]]]), [rbox(0.24, 0.1, 0.05, 0.02), '#7a1a10', [0, 0.1, 0.33]], ...[[-0.22, 0.6, 0.2], [0.02, 0.66, 0.26], [0.23, 0.6, 0.18], [0.05, 0.86, 0.15], [-0.18, 0.76, 0.12]].map(([x, y, s], i) => [rbox(s, s, s, 0.02), i % 2 ? '#ffd23f' : '#ff9d1c', [x, y, -0.03], O, I, 1.8])]],
      live([blob], q, x, u) { const up = along(q); blob.position.set(x, (up > 0.02 ? 0 : 0.09 * Math.sin(q.t * 3)) + up * 1.1, 0.05); blob.rotation.set(0, facing(q, x), up * 0.3 * q.side); blob.scale.set(1 - 0.1 * Math.min(1, up), 1 + 0.16 * Math.min(1, up), 1); u.drip = (u.drip ?? 0) + q.dt; if (up > 0.15 && u.drip > 0.04) { u.drip = 0; spray({ x, y: up * 1.1, z: q.z, n: 1, shape: 'ruta', color: ['#ffd23f', '#ff8a1e'], area: 0.25, speed: 0.8, up: [-0.5, 0.5], size: [0.13, 0.03], life: 0.5, gravity: 6, glow: true }); } },
      size: 0.46,
    },
  },
  musik: {
    // En groda med hörlurar på en LP-skiva som snurrar
    lerpol: {
      water: { deep: '#1a2f66', light: '#3f78b4', foam: '#dcf3ff', wall: '#6b4a30', lip: '#b08a5e', depth: 0.14, flow: 0.06, cells: 1.2, lines: 0.3, froth: 0.5, neon: 0.85, gloss: 0.5 }, splash: ['#8a6440', '#7fb4e0', '#dcf3ff'],
      bank: () => [...banks(10, (x, z, i, low) => [[lump([[0, 0, 0, 0.29 + 0.08 * hash(i)], [0.26, -0.03, 0.06, 0.22]], { detail: 3, k: 0.12, rough: 0.05, freq: 7 }), i % 3 ? { a: '#9a7248', gloss: 0.5 } : { a: '#b58c5c', gloss: 0.5 }, [x, -0.02, z + (hash(i + 4) - 0.5) * 0.14], O, [1.15, low * 0.7, 0.9]], ...(low === 1 && i % 3 === 1 ? spin(5, a => [[blade(0.42, 0.045, { segs: 3, lift: 1.25, bend: 0.8 }), fade('#3f7a58', '#8fc47a', 0, 0.4), [x + 0.36, 0.02, z - 0.08], [0, a + i, 0]]]) : [])]),
        // En stövel som någon har tappat
        ...onto([[turned([[0.17, 0.12], [0.16, 0.4], [0.19, 0.72], [0.21, 0.74], [0.17, 0.72], [0.001, 0.66]], { sides: 12 }), { a: '#f7bf2c', gloss: 0.5 }], [lump([[0, 0.1, 0, 0.18], [0, 0.09, 0.2, 0.16], [0, 0.1, 0.34, 0.13]], { k: 0.12, detail: 4 }), { a: '#f7bf2c', gloss: 0.5 }], [rbox(0.32, 0.06, 0.62, 0.03), '#3a3140', [0, -0.03, 0.15]]], [3.1, 0.3, -EDGE + 0.05], [0.5, 0.7, 0.5])],
      drift: () => [[-2.8, 0.3, '#ff5f8f'], [2.75, 0.4, '#f7bf2c']].flatMap(([x, z, k]) => [[cyl, { a: INK, gloss: 0.8 }, [x, 0.03, z], [0.08, 0, 0.1], [0.36, 0.035, 0.36]], [cyl, k, [x, 0.05, z], [0.08, 0, 0.1], [0.13, 0.035, 0.13]]]),
      guest: [() => [[lump([[0, 0.24, -0.02, 0.27], [0, 0.42, 0.03, 0.24]], { k: 0.2, detail: 6 }), { ...fade('#3c9448', '#7fcf55', 0, 0.7), gloss: 0.45 }], [lump([[0, 0.3, 0.12, 0.2]], { detail: 4 }), '#e9f6b4'], [lump([[0, 0.68, 0.07, 0.3], [-0.17, 0.9, 0.06, 0.14], [0.17, 0.9, 0.06, 0.14]], { k: 0.12, detail: 6 }), { ...fade('#55ab4a', '#96dc62', 0.4, 1), gloss: 0.45 }], ...eyes(0.94, 0.15, 0.17, 0.11), [limb([[-0.21, 0.66, 0.31], [-0.1, 0.6, 0.36], [0, 0.585, 0.375], [0.1, 0.6, 0.36], [0.21, 0.66, 0.31]], [0.012, 0.022, 0.025, 0.022, 0.012], 5), '#1d5228'],
        ...both(a => [[lump([[a * 0.27, 0.16, 0, 0.17], [a * 0.36, 0.06, 0.22, 0.1], [a * 0.4, 0.05, 0.36, 0.07]], { k: 0.12, detail: 4 }), '#4fa548'], [limb([[a * 0.2, 0.42, 0.12], [a * 0.26, 0.24, 0.26], [a * 0.18, 0.08, 0.34]], [0.07, 0.055, 0.06], 7), '#5fb54e'], [cyl, { a: '#ff4f86', gloss: 0.6 }, [a * 0.33, 0.7, 0.06], [0, 0, P / 2], [0.13, 0.09, 0.13]], [cyl, INK, [a * 0.28, 0.7, 0.06], [0, 0, P / 2], [0.12, 0.05, 0.12]]]), [limb(curve([[-0.34, 0.74, 0.05], [-0.26, 1.02, -0.02], [0, 1.13, -0.05], [0.26, 1.02, -0.02], [0.34, 0.74, 0.05]], 12), 0.035, 7), { a: '#ff4f86', gloss: 0.6 }]],
      () => [[cyl, { a: INK, gloss: 0.9 }, [0, 0.03, 0], O, [0.66, 0.05, 0.66]], ...[0.58, 0.46, 0.34].map(r => [turned([[r, 0], [r + 0.02, 0.006], [r + 0.04, 0]], { sides: 28 }), '#4a4860', [0, 0.056, 0]]), [cyl, '#7fe0ea', [0, 0.04, 0], O, [0.22, 0.05, 0.22]], [rbox(0.3, 0.012, 0.05, 0.005), WHITE, [0, 0.068, 0.12]]]],
      live([frog, disc], q, x) { const up = along(q), beat = Math.abs(Math.sin(q.t * P * 1.9)), y = 0.03 * Math.sin(q.t * 1.5), squash = up > 0.03 ? 1.08 : 1 - 0.07 * beat; frog.position.set(x, y + 0.07 + up * 0.85, 0.02); frog.rotation.set(up > 0.03 ? -0.2 : 0.1 * beat, facing(q, x), 0); frog.scale.set(2 - squash, squash, 2 - squash); disc.position.set(x, y, 0.02); disc.rotation.y = q.t * 1.2; },
      size: 0.66,
    },
  },
  skate: {
    // En badanka med solglasögon som surfar i en skatepool
    pool: {
      water: { deep: '#0f86c4', light: '#4fd4ea', foam: '#ffffff', wall: '#e8f6fa', lip: '#ff8f6b', depth: 0.24, flow: 0.1, cells: 1.4, lines: 0.85, froth: 0.4 }, splash: ['#ffffff', '#8fe6f4', '#3cc0dc'],
      // Kaklad kant, i stycken som sitter lite löst
      bank: () => [...banks(12, (x, z, i, low) => [[rbox(0.6, 0.2, 0.36, 0.07), { a: i % 2 ? '#fffaf2' : ['#ff6a4d', '#1fb8bd'][(i >> 1) % 2], gloss: 0.5 }, [x, 0.05 * low, z], [0, 0, (hash(i) - 0.5) * 0.05]]]), ...both(a => [[limb([[a * 3.2, 0.02, -EDGE - 0.05], [a * 3.2, 0.72, -EDGE - 0.02], [a * 3.2, 0.78, -EDGE + 0.26], [a * 3.2, 0.1, -EDGE + 0.4]], 0.04, 7), { a: '#d5dde6', gloss: 0.9 }], [limb([[a * 2.8, 0.02, -EDGE - 0.05], [a * 2.8, 0.72, -EDGE - 0.02], [a * 2.8, 0.78, -EDGE + 0.26], [a * 2.8, 0.1, -EDGE + 0.4]], 0.04, 7), { a: '#d5dde6', gloss: 0.9 }]])],
      drift: () => [[new THREE.TorusGeometry(0.34, 0.13, 10, 24), { a: '#ff5fa2', gloss: 0.6 }, [-2.75, 0.06, 0.3], [P / 2, 0, 0]], ...[0, 1, 2, 3].map(i => [ball, WHITE, [-2.75 + 0.34 * Math.cos(i * P / 2), 0.09, 0.3 + 0.34 * Math.sin(i * P / 2)], O, [0.1, 0.14, 0.1]]), [ball, { a: '#ffc62e', gloss: 0.6 }, [2.75, 0.2, 0.3], O, [0.3, 0.3, 0.3]], ...[[0, 0.3], [1.05, 0], [2.1, 0.4]].map(([a, b]) => [new THREE.TorusGeometry(0.29, 0.03, 6, 22), WHITE, [2.75, 0.2, 0.3], [a, b, 0]])],
      guest: [() => [[lump([[0, 0.22, -0.06, 0.36], [0, 0.24, -0.34, 0.24], [0, 0.26, 0.16, 0.28]], { k: 0.2, detail: 6 }), { ...fade('#ffb01e', '#ffdf4a', -0.1, 0.6), gloss: 0.55 }], [turned([[0.1, 0], [0.001, 0.22]], { sides: 8 }), '#ffc92e', [0, 0.38, -0.5], [-0.7, 0, 0]], [lump([[0, 0.72, 0.14, 0.27], [0, 0.62, 0.12, 0.24]], { k: 0.12, detail: 6 }), { ...fade('#ffc02a', '#ffe45c', 0.4, 1), gloss: 0.55 }], [lump([[0, 0.68, 0.42, 0.1], [0, 0.67, 0.52, 0.07]], { k: 0.08, detail: 4 }), '#ff6a2e', O, O, [1.35, 1, 1]],
        ...both(a => [[lump([[a * 0.3, 0.3, -0.04, 0.14], [a * 0.33, 0.32, -0.24, 0.1]], { k: 0.12, detail: 4 }), '#ffb01e'], [rbox(0.21, 0.15, 0.06, 0.05), { a: INK, gloss: 0.95 }, [a * 0.125, 0.8, 0.37], [0, a * 0.24, 0]], [rbox(0.06, 0.03, 0.02, 0.008), WHITE, [a * 0.125 - 0.04, 0.835, 0.4 + 0.012], [0, a * 0.24, 0.3], I, 1.4]]), [rbox(0.1, 0.03, 0.05, 0.01), INK, [0, 0.82, 0.4]]],
      () => [[lump([[0, 0, -0.5, 0.24], [0, 0, 0, 0.36], [0, 0.02, 0.5, 0.24], [0, 0.1, 0.78, 0.1]], { k: 0.3, detail: 6 }), { a: '#ff6a4d', gloss: 0.6 }, O, O, [1.1, 0.2, 1]], [rbox(0.1, 0.03, 1.2, 0.01), WHITE, [0, 0.07, 0]]]],
      live([duck, board], q, x) { const up = along(q), rock = 0.05 * Math.sin(q.t * 2.2), y = 0.04 + 0.03 * Math.sin(q.t * 1.7), a = facing(q, x); board.position.set(x, y + 0.03, 0.05); board.rotation.set(rock - 0.2 * Math.min(1, up), a, rock * 1.4); duck.position.set(x, y + 0.02 + up * 0.8, 0.05); duck.rotation.set(-0.22 * Math.min(1, up), a, 0.12 * Math.sin(q.t * 2.6) + (up > 0.05 ? 0.25 * Math.sin(q.t * 15) : 0)); },
      size: 0.52,
    },
  },
  halloween: {
    // En zombie som sträcker sig upp ur slemmet, och en hand som letar efter något att ta tag i
    slemtrask: {
      water: { deep: '#1d6b1c', light: '#7bea34', foam: '#e4ff9a', wall: '#3a2a38', lip: '#5a4a58', depth: 0.2, flow: 0.12, cells: 1.2, lines: 0.5, froth: 0.8, neon: 0.7, gloss: 0.5 }, splash: ['#8dff4a', '#c8ff7a', '#3aa52a'],
      bank: () => banks(10, (x, z, i, low) => [[lump([[0, 0, 0, 0.27 + 0.08 * hash(i)], [0.24, -0.03, 0.06, 0.2]], { detail: 3, k: 0.08, rough: 0.07, freq: 6 }), i % 3 ? '#77738c' : '#9a98ae', [x, -0.02, z + (hash(i + 4) - 0.5) * 0.14], [0, i, 0], [1.15, low * 0.8, 0.9]], ...(i % 4 === 1 ? onto(skull({ few: true }), [x + 0.36, 0.12 * low, z], [-0.1, (hash(i) - 0.5) * 1.2, 0.2], 0.2) : i % 4 === 3 ? onto(femur(), [x + 0.3, 0.14 * low, z + 0.05], [0, hash(i) * 3, 0.3], 0.5) : [])]),
      drift: () => [[-2.8, 0.3, 0.3], [2.7, 0.45, 0.24], [0.05, 0.5, 0.2], [-2.2, -0.4, 0.14], [2.1, -0.3, 0.17]].map(([x, z, r]) => [ball, { a: '#b8ff5e', gloss: 0.9 }, [x, 0.02, z], O, [r, r * 0.75, r], 1.6]),
      guest: [() => onto(zombie({ rise: true, shirt: '#5a6a4a', reach: 0.8 }), O, O, 0.86), () => onto(hand('#a8d070'), O, O, 1.1)],
      live([dead, paw], q, x) { const up = along(q), a = facing(q, x), y = 0.05 * Math.sin(q.t * 1.7); dead.position.set(x, y - 0.12 + 0.3 * Math.min(1, up), 0.02); dead.rotation.set(-0.12 * Math.min(1, up), a, 0.1 * Math.sin(q.t * 1.3)); paw.position.set(-x * 0.85, y - 0.1 + 0.25 * up, 0.15); paw.rotation.set(0.2 * Math.sin(q.t * 2.3), a * 0.6 + 0.4 * Math.sin(q.t * 0.9), 0.3 * Math.sin(q.t * 1.9)); },
      size: 0.5,
    },
  },
};

const SHAPE = trenchShape();
/* Dikena som hör till en värld, i samma form som världens andra hinder.
   live flyttar gästen, en gång per bild: eta = sekunder tills diket når figuren (under 0 när det har passerat), z = var det är, x och up = var figuren är, side = sidan gästen håller till på, quiet = inga ljud. */
export const ditchesFor = (name, build) => Object.fromEntries(Object.entries(DITCHES[name]).map(([id, d]) => {
  const geo = build(d.bank()), drift = build(d.drift()), guest = d.guest.map(g => build(g()));
  return [id, { type: 'low', flat: true, geo, splash: d.splash,
    make(own) {
      const solid = (g, shadow) => { const m = new THREE.Mesh(g, own); m.castShadow = shadow; return m; }, pool = new THREE.Mesh(SHAPE, makeTrench(d.water)); pool.receiveShadow = true;
      return [solid(geo, true), pool, solid(drift, false), ...guest.map(g => solid(g, true))];
    },
    live(o, q) {
      const x = q.side * HOME, pool = o.children[1], rafts = o.children[2], who = o.userData.who ??= o.children.slice(3); pool.material.userData.who.set(x, 0.05, d.size, along(q) > 0.05 ? 0.4 : 0.85);
      rafts.rotation.z = 0.03 * Math.sin(q.t * 1.7); rafts.position.x = 0.12 * Math.sin(q.t * 0.6); d.live(who, q, x, o.userData);
    } }];
}));
