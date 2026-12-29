/* Bossarnas anfall: hur de ser ut och rör sig. Vilka som kommer, och när, bestäms i regler.js.
   Ett anfall är ett hinder med egen rörelse, så omdömet, signalen och loggen fungerar som för alla andra hinder.
   Låga och höga anfall är en rad kopior tvärs över banan som rör sig som en våg. De andra kommer i en eller två filer.
   De släpps av bossen LATE sekunder efter att raden har lagts ut och hinner sedan ikapp, så att de rör sig fortare än marken. */
import * as THREE from '../../vendor/three/three.module.js';
import { smooth, clamp, pick } from '../util.js';
import { build, kinds, setFade } from '../world.js';
import { blank, ball } from '../grafik/bygg.js';
import { many } from '../grafik/mangd.js';
import { spray } from '../grafik/partiklar.js';
import { blade, curve, dusted, eyes, fade, limb, lump, onto, pond, rbox, spin, striped, swirl, swirlBall, turned } from '../former.js';
import { grid, raise } from '../rutor.js';
import { game } from '../spel/lage.js';
import { treads, wheel } from '../skate.js';
import { bat, hand, pumpkin } from '../gastar.js';
import { ATTACKS } from './regler.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], WHITE = '#ffffff';
export const LATE = 0.25;
const N = 13, STEP = 0.56, across = i => (i - (N - 1) / 2) * STEP, hash = i => { const q = Math.sin(i * 127.1 + 31.7) * 43758.5453; return q - Math.floor(q); };

/* ---------- Rörelsen ---------- */
/* Flyttar anfallet och svarar med { t = sekunder sedan det släpptes, eta = sekunder tills det når figuren, z, up = hur mycket det har växt fram }, eller null */
const now = { t: 0, eta: 0, z: 0, up: 0 };
function fly(o, r) {
  const eta = -r.z / game.speed, run = r.full - LATE, on = eta <= run; if (!r.done) o.visible = on; if (!on || !o.visible) return null;
  now.eta = eta; now.t = run - eta; now.z = r.z > 0 ? r.z : -r.from * eta / run; now.up = smooth(0, 0.22, now.t); o.position.set(o.userData.x, 0, now.z); o.userData.far(-now.z - 24);
  if (kinds[o.userData.kind].type === 'high' && now.z > 0.2) setFade(o, 1 - smooth(0.2, 2.2, now.z)); return now;
}
const at = new THREE.Object3D();
/* Ställer ut kopiorna i m. move(at, i, q) flyttar platshållaren at, som står i mitten av raden. */
function pose(m, n, q, move) { m.count = n; for (let i = 0; i < n; i++) { at.position.set(0, 0, 0); at.rotation.set(0, 0, 0); at.scale.setScalar(1); move(at, i, q); at.updateMatrix(); m.setMatrixAt(i, at.matrix); } m.instanceMatrix.needsUpdate = true; }
/* Skickar partiklar med jämna mellanrum, every sekunder isär */
const drip = (o, dt, every, fn) => { const u = o.userData; u.drip = Math.min(every, (u.drip ?? 0) + dt); if (u.drip >= every) { u.drip = 0; fn(); } };
const side = () => (Math.random() - 0.5) * 6.4;

/* En våg tvärs över banan: samma del N gånger */
const wave = (parts, shade, move, fx) => () => { const geo = build(parts(), shade); return {
  geo, make: own => [many(geo, N, { material: own })],
  play(o, r, dt) { const q = fly(o, r); if (!q) return; pose(o.children[0], N, q, (a, i) => { a.position.x = across(i); move(a, i, q); }); if (!r.done || q.z < 1) fx?.(q, o, dt); },
}; };
/* En sak som kommer i en fil. parts är en lista med utseenden, och varje sak får ett av dem. move(m, q, o) flyttar den. */
const thing = (parts, shade, move, fx) => () => { const geos = parts.map(p => build(p(), shade)); return {
  geo: geos[0], make: own => { const m = new THREE.Mesh(pick(geos), own); m.castShadow = true; return [m]; },
  play(o, r, dt) { const q = fly(o, r); if (!q) return; const m = o.children[0]; m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); move(m, q, o); if (!r.done || q.z < 1) fx?.(q, o, dt); },
}; };

/* ---------- Bitar som flera anfall använder ---------- */
const crystal = (x, z, h, r, tx = 0, tz = 0, glow = 1.1) => [turned([[r, 0], [r * 0.94, h * 0.72], [0.001, h]], { sides: 6 }), { ...fade('#2f7fd0', '#dcf4ff', 0, 1.9), gloss: 0.9 }, [x, 0, z], [tz, x * 3, tx], I, glow];
const MIX = ['#ffd84f', '#58c9f2', '#5fd39a', '#ff9a3d', '#b497ff', '#ff7ab4'];
/* En låga i rutor, sedd rakt framifrån */
const flame = (a, b, c, s = 0.115) => raise(grid(8, 9, [[a, 1, 4, 6, 5], [a, 0, 5, 8, 3], [a, 3, 1, 2, 3], [a, 2, 2, 1, 2], [a, 5, 3, 1, 1], [a, 4, 0, 1, 1], [b, 2, 5, 4, 4], [b, 3, 3, 2, 2], [c, 3, 6, 2, 3]]), s, 0.34, { lit: { [a]: 1.4, [b]: 1.6, [c]: 1.95 } }).map(([g, k, p, , q, l]) => [g, k, [-p[2], p[1], p[0]], O, [q[2], q[1], q[0]], l]);

/* Bandets form: [höjd, djup] på platsen x. Bitarna läggs längs kurvan, så att de hänger ihop. */
const ripple = (x, t) => [0.16 * Math.sin(t * 8.5 + x * 1.35), 0.36 * Math.sin(t * 6.5 + x * 1.05 + 1)];

/* ---------- Bossarnas anfall ---------- */
const MADE = {
  vinter: {
    // En vall av snö som bryter som en våg
    snovall: wave(() => [[lump([[0, 0.32, -0.02, 0.42], [0, 0.66, -0.08, 0.31], [0.27, 0.28, 0.12, 0.28], [-0.25, 0.3, 0.08, 0.29]], { k: 0.2, detail: 6, rough: 0.03, freq: 5 }), { ...fade('#1f66b8', '#9ccdf4', 0, 0.8), gloss: 0.4 }], [lump([[0, 0.94, 0.03, 0.2], [0.21, 0.88, 0.09, 0.16], [-0.2, 0.9, 0.07, 0.17], [0.04, 0.8, 0.27, 0.13], [-0.17, 0.72, 0.3, 0.09], [0.2, 0.7, 0.28, 0.1]], { k: 0.12, detail: 5 }), WHITE, O, O, I, 1.2]], 'mark',
      (a, i, q) => { const h = hash(i); a.position.z = 0.16 * Math.sin(i * 1.9) - 0.03 * across(i) ** 2; a.position.y = 0.07 * Math.abs(Math.sin(q.t * 12 + i * 1.4)) - 0.05; a.rotation.set(0.17 * Math.sin(q.t * 12 + i * 1.4), (h - 0.5) * 0.7, 0); const s = (0.86 + 0.3 * h) * q.up; a.scale.set(1.05, Math.max(0.02, s), 1); },
      (q, o, dt) => drip(o, dt, 0.045, () => spray({ x: side(), y: 0.8, z: q.z + 0.3, n: 1, shape: ['moln', 'moln', 'flinga'], color: ['#ffffff', '#dcecf8'], area: 0.25, speed: 0.6, up: [0.8, 2], dir: [0, 0, 2.5], size: [0.2, 0.62], life: 0.6, gravity: 2, drag: 1, alpha: 0.75, spin: 2 }))),
    // Bossens andedräkt: ett rullande moln av frost med istappar undertill
    isvind: wave(() => [[lump([[-0.2, 1.88, 0, 0.29], [0.2, 1.98, 0.04, 0.31], [0, 1.74, 0.1, 0.25], [0.02, 2.16, -0.05, 0.2]], { k: 0.16, detail: 6 }), fade('#8cc6f4', '#ffffff', 1.55, 2.2)], ...[[-0.18, 0.52, 0.1], [0.06, 0.38, 0.16], [0.24, 0.58, 0.04]].map(([x, l, z]) => [turned([[0.001, -l], [0.055, -l * 0.55], [0.1, -0.06], [0.05, 0.08]], { sides: 7 }), blank('#bfe8ff', 0.9), [x, 1.72, z], O, I, 1.18])], 'ingen',
      (a, i, q) => { const h = hash(i + 3); a.position.y = 0.09 * Math.sin(q.t * 9 + i * 0.8) + (1 - q.up) * 1.4; a.position.z = 0.22 * Math.sin(q.t * 7 + i * 1.7); a.rotation.z = 0.1 * Math.sin(q.t * 9 + i); a.scale.setScalar((0.9 + 0.22 * h) * Math.max(0.05, q.up)); },
      (q, o, dt) => drip(o, dt, 0.03, () => spray({ x: side(), y: 1.3 + Math.random() * 1, z: q.z + 0.2, n: 1, shape: ['flinga', 'moln', 'prick'], color: ['#ffffff', '#c8ecff'], area: 0.2, speed: 0.5, dir: [0, 0, 5], size: [0.16, 0.34], life: 0.55, gravity: 0, alpha: 0.8, spin: 3 }))),
    // Filen fryser hela vägen fram, och iskristaller skjuter upp ur den
    isvag: () => {
      const geo = build([crystal(0, 0, 2.15, 0.36), crystal(-0.42, 0.1, 1.6, 0.27, 0.28), crystal(0.44, 0.04, 1.75, 0.28, -0.26), crystal(-0.76, -0.05, 1.05, 0.2, 0.5), crystal(0.78, 0.12, 1.12, 0.21, -0.5), crystal(-0.2, 0.4, 1.05, 0.2, 0.1, 0.35), crystal(0.24, 0.42, 0.9, 0.18, -0.12, 0.4), crystal(0.02, -0.4, 1.5, 0.26, 0, -0.3)], 'ingen'), floor = build([[pond(1.04, 2, 0.86), blank('#a8dcff', 1), [0, 0.034, 0], O, I, 1.04, true], [pond(0.62, 5, 0.6), blank('#e6f7ff', 1), [0.2, 0.04, 0.1], O, I, 1.04, true]], 'ingen'), REACH = 15;
      return { geo, make: own => [many(geo, 4, { material: own }), many(floor, REACH, { shadow: false })],
        play(o, r, dt) {
          const q = fly(o, r); if (!q) return; const front = q.t * 62;                                                  // isen rusar fram till figuren på en halv sekund
          pose(o.children[0], 4, q, (a, i) => { const k = clamp((q.t - 0.05 - i * 0.06) / 0.2, 0, 1), s = [1, 0.52, 0.42, 0.34][i] * k * (1 + 0.45 * Math.sin(k * P)); a.position.set([0, -0.3, 0.35, -0.1][i], 0, -[0, 1.5, 2.8, 4][i]); a.rotation.y = i * 1.9; a.scale.set(s, Math.max(0.001, s), s); });
          pose(o.children[1], REACH, q, (a, i) => { const z = -3 + i * 1.62, w = q.z + z, k = w > 3.5 ? 0 : clamp((front - (z + 3)) / 3, 0, 1); a.position.set(0, i * 0.0006, z); a.rotation.y = i * 2.4 % P; a.scale.set(k || 0.001, 1, (k || 0.001) * 1.12); });
          if (!r.done) drip(o, dt, 0.05, () => spray({ x: o.userData.x + (Math.random() - 0.5) * 1.6, y: 0.2, z: q.z + 0.6, n: 1, shape: ['skarva', 'flinga'], color: ['#dff5ff', '#9fd8ff'], speed: 1.2, up: [1.5, 3], size: [0.14, 0.05], life: 0.5, gravity: 8, spin: 5 }));
        } };
    },
  },
  djungel: {
    // Marken reser sig i en våg av sten och gräs
    markslag: wave(() => [[lump([[0, 0.28, 0, 0.37], [0.08, 0.6, 0.02, 0.27], [-0.14, 0.42, 0.12, 0.27]], { k: 0.07, detail: 5, rough: 0.08, freq: 3 }), dusted('#9a8a70', '#6fb040', 0.5, 0.75)], ...[-0.16, 0.02, 0.2].map((x, j) => [blade(0.42, 0.1, { segs: 3, lift: 1.3, bend: 0.8, fold: 0.2 }), j % 2 ? '#8fd04c' : '#5fae3a', [x, 0.72 - Math.abs(x) * 0.5, 0.06], [0, j * 2.2, 0]]), [lump([[0, 0, 0, 0.13]], { detail: 2 }), '#7d705a', [0.26, 0.16, 0.34]]], 'mark',
      (a, i, q) => { const h = hash(i + 9), beat = Math.sin(q.t * 15 + i * 2.1); a.position.z = -0.045 * across(i) ** 2 + 0.1 * Math.sin(i * 2.7); a.position.y = -1 + 1.02 * q.up + 0.09 * beat; a.rotation.set(0.22 * beat, h * 6, 0.16 * Math.sin(q.t * 13 + i * 1.3)); a.scale.setScalar(0.92 + 0.28 * h); },
      (q, o, dt) => drip(o, dt, 0.04, () => spray({ x: side(), y: 0.25, z: q.z + 0.2, n: 1, shape: ['moln', 'moln', 'strossel'], color: ['#b7a47e', '#cdbd97', '#7d705a'], area: 0.25, speed: 0.8, up: [1.2, 3], dir: [0, 0, 1.5], size: [0.22, 0.55], life: 0.55, gravity: 6, alpha: 0.7, spin: 2 }))),
    // En hel palmstam som snurrar genom luften i huvudhöjd
    palmsvep: thing([() => [[limb(Array.from({ length: 17 }, (_, i) => [-3.35 + i * 0.4, 0.05 * Math.sin(i * 0.4), 0]), Array.from({ length: 17 }, (_, i) => 0.25 + (i % 2) * 0.055), 12), fade('#7a5230', '#c39a66', -0.3, 0.3)], ...Array.from({ length: 8 }, (_, i) => [turned([[0.285, -0.035], [0.32, 0], [0.285, 0.035]], { sides: 12 }), '#6b4526', [-2.95 + i * 0.8, 0.02, 0], [0, 0, P / 2]]), ...spin(9, (a, i) => [[blade(1.15, 0.34, { segs: 5, lift: 0.9, bend: 1.5, fold: 0.2, jag: 0.35 }), i % 2 ? '#3f9a3c' : '#6cc24a', [3.02, 0, 0], [a, 0, -P / 2 + 0.25]]]), ...[[0.28, 0.12], [-0.1, 0.3], [-0.2, -0.22]].map(([y, z]) => [lump([[0, 0, 0, 0.24]], { detail: 4, rough: 0.05, freq: 9 }), '#6b4526', [2.82, y * 1.1, z * 1.2]]), [swirlBall(0.27, { flat: 0.12, n: 6 }), striped('#e6c08a', '#b98a55'), [-3.38, 0, 0], [0, P / 2, 0]]]], 'ingen',
      (m, q) => { const k = smooth(0, 0.62, q.t); m.position.set((1 - k) * 0.6, 1.7 + (1 - k) * 3.4 + 0.04 * Math.sin(q.t * 9), 0); m.rotation.set(-q.t * 7.5, (1 - k) * 5.4, 0); m.rotation.order = 'YXZ'; m.scale.setScalar(0.6 + 0.4 * k); },
      (q, o, dt) => drip(o, dt, 0.06, () => spray({ x: 2.6 + Math.random(), y: 1.6 + Math.random() * 0.6, z: q.z, n: 1, shape: 'lov', color: ['#6cc24a', '#a6dd5a'], speed: 1.5, up: 1, size: [0.16, 0.12], life: 0.9, gravity: 3, drag: 1, spin: 6 }))),
    // Kokosnötter i jätteformat som rullar och studsar
    kokosboll: thing([() => [[lump([[0, 0, 0, 0.94], [0, 0.4, 0, 0.62], [0, -0.35, 0, 0.7]], { k: 0.4, detail: 8, rough: 0.03, freq: 12 }), fade('#5a3420', '#a8754a', -1, 1)], ...spin(14, (a, i) => [[limb([-0.7, -0.25, 0.25, 0.68].map((y, j) => { const s = [0.72, 1.0, 1.01, 0.72][j]; return [Math.cos(a + 0.06 * Math.sin(j * 2 + i)) * s, y, Math.sin(a + 0.06 * Math.sin(j * 2 + i)) * s]; }), [0.014, 0.03, 0.028, 0.012], 4), i % 2 ? '#c79a68' : '#7a4c2c']]), ...eyes(0.3, 0.84, 0.32, 0.25), [ball, '#2b150c', [0, -0.18, 0.94], O, [0.2, 0.26, 0.1]], [ball, '#fff6e2', [0, -0.05, 1.0], O, [0.13, 0.06, 0.05], 1.1]]], 'ingen',
      (m, q, o) => { const hop = Math.abs(Math.sin(q.eta * 5.2 + o.userData.order * 0.5)) * Math.min(1, q.eta * 1.6); m.position.y = 1 + hop * 1.25; m.rotation.x = q.eta * -7.4; const s = 1 + 0.12 * (0.4 - Math.min(0.4, hop)); m.scale.set(s, 2 - s, s); },
      (q, o, dt) => drip(o, dt, 0.09, () => spray({ x: o.userData.x, y: 0.1, z: q.z - 0.5, n: 1, shape: 'moln', color: ['#b7a47e', '#cdbd97'], area: 0.3, speed: 0.6, up: [0.4, 1], size: [0.3, 0.8], life: 0.6, gravity: 0, alpha: 0.6 }))),
  },
  godis: {
    // Gelétoppar i alla färger som dallrar fram. Raden färgas kopia för kopia.
    gelevag: () => {
      const geo = build([[lump([[0, 0.28, 0, 0.42], [0, 0.62, 0, 0.31], [0, 0.84, 0, 0.17]], { k: 0.28, detail: 6 }), { ...fade('#8f7f92', '#ffffff', 0, 0.85), gloss: 1 }], ...spin(7, (a, i) => [[ball, blank(WHITE, 0.4), [Math.cos(a) * 0.37, 0.24 + 0.13 * (i % 3), Math.sin(a) * 0.37], O, [0.045, 0.045, 0.045], 1.25]])], 'ingen');
      return { geo, make: own => { const m = many(geo, N, { material: own }), c = new THREE.Color(); for (let i = 0; i < N; i++) m.setColorAt(i, c.set(['#ff1f82', '#ff8a00', '#ffc800', '#12b84f', '#0a93ee', '#7a45ff'][i % 6])); return [m]; },
        play(o, r, dt) {
          const q = fly(o, r); if (!q) return; pose(o.children[0], N, q, (a, i) => { const k = Math.sin(q.t * 13 - Math.abs(across(i)) * 2.1), h = (1 + 0.3 * k) * q.up; a.position.set(across(i), 0, -0.04 * across(i) ** 2); a.rotation.set(0.14 * Math.cos(q.t * 13 - i), 0, 0.12 * Math.sin(q.t * 11 + i * 1.7)); a.scale.set(1.12 - 0.14 * k, Math.max(0.02, h), 1.12 - 0.14 * k); });
          if (!r.done) drip(o, dt, 0.06, () => spray({ x: side(), y: 0.7, z: q.z + 0.2, n: 1, shape: ['droppe', 'strossel'], color: MIX, area: 0.2, speed: 1, up: [1.5, 3.2], size: [0.13, 0.08], life: 0.6, gravity: 8, spin: 6 }));
        } };
    },
    // Ett regnbågsband av sur godis som böljar i huvudhöjd
    surband: wave(() => ['#ff4d6d', '#ff9f2e', '#ffe14a', '#4fd06e', '#3fa9f5'].map((k, j) => [rbox(0.6, 0.2, 0.13, 0.045), blank(k, 0.35), [0, 2.18 - j * 0.185, 0], O, I, 1.08]).concat(Array.from({ length: 12 }, (_, j) => [ball, blank(WHITE, 0.3), [(hash(j) - 0.5) * 0.54, 1.36 + hash(j + 20) * 0.88, 0.075], O, [0.022, 0.022, 0.015], 1.25])), 'ingen',
      (a, i, q) => { const x = across(i), h = STEP / 2, k = 1 - q.up, [y0, z0] = ripple(x - h, q.t), [y1, z1] = ripple(x + h, q.t); a.position.set(x * (1 - 0.7 * k), (y0 + y1) / 2 + k * 1.6, (z0 + z1) / 2); a.rotation.set(0, Math.atan2(z0 - z1, STEP), Math.atan2(y1 - y0, STEP)); a.scale.x = Math.hypot(STEP, y1 - y0, z1 - z0) / 0.57 * (1 - 0.7 * k); },
      (q, o, dt) => drip(o, dt, 0.045, () => spray({ x: side(), y: 1.35 + Math.random() * 0.8, z: q.z, n: 1, shape: ['prick', 'blink'], color: [WHITE, '#ffe9a0', '#ffc0dc'], area: 0.1, speed: 0.4, up: [-0.4, 0.4], size: [0.07, 0.03], life: 0.7, gravity: 2.5 }))),
    // Små geléer med egna ansikten som skuttar fram
    minigele: thing([['#8ee05a', '#3f9c2e', '#ffffff'], ['#ffd23f', '#e08a12', '#ff7ab4'], ['#5fd0ff', '#2478c8', '#ffe14a']].map(([hi, lo, dotted]) => () => [[lump([[0, 0.62, 0, 0.82], [0, 1.15, 0, 0.66], [0, 1.6, 0, 0.36]], { k: 0.4, detail: 8 }), { ...fade(lo, hi, 0, 1.6), gloss: 1 }, O, O, I, 1.05], ...eyes(1.18, 0.6, 0.27, 0.24), [ball, '#5a1230', [0, 0.72, 0.8], O, [0.27, 0.19, 0.08]], [ball, '#ff8fb0', [0, 0.65, 0.84], O, [0.17, 0.09, 0.05], 1.1], ...[-1, 1].map(s => [ball, '#ff8fb8', [s * 0.52, 0.86, 0.66], O, [0.13, 0.085, 0.05], 1.05]), ...[-1, 1].map(s => [limb([[s * 0.7, 0.75, 0.1], [s * 1.02, 0.95, 0.2], [s * 1.12, 1.22, 0.24]], [0.15, 0.13, 0.12], 8), { ...fade(lo, hi, 0.4, 1.3), gloss: 1 }]), ...spin(8, (a, i) => [[rbox(0.055, 0.17, 0.055, 0.025), [dotted, '#ffffff', '#ff7ab4'][i % 3], [Math.cos(a) * 0.32, 1.8 - (i % 2) * 0.07, Math.sin(a) * 0.32], [i, 0, i * 2], I, 1.1]]), [swirlBall(0.16, { n: 6, sides: 12 }), striped('#ff4d6d', WHITE), [0, 2.02, 0]]]), 'ingen',
      (m, q, o) => { const f = q.eta * 6.6 + o.userData.order * 0.9 * Math.min(1, q.eta), hop = Math.abs(Math.sin(f)), v = hop < 0.3 ? 1 - hop / 0.3 : 0; m.position.y = hop * 1.1; m.rotation.set(0.12 * Math.cos(f), 0, 0.1 * Math.sin(f * 0.5)); m.scale.set(1.05 + 0.24 * v, 1.08 - 0.34 * v, 1.05 + 0.24 * v); m.scale.multiplyScalar(0.3 + 0.7 * q.up); }),
  },
  spel: {
    // Eld i rutor, låg och orange. Den fladdrar i steg som i ett gammalt spel.
    eldvag: wave(() => flame('#ff3b1f', '#ff9420', '#ffe45a'), 'ingen',
      (a, i, q) => { const f = Math.floor(q.t * 11 + i * 1.7) % 4; a.position.z = -0.03 * across(i) ** 2; a.scale.set((i + f) % 2 ? 0.8 : -0.8, (0.78 + 0.13 * f) * q.up || 0.01, 1); },
      (q, o, dt) => drip(o, dt, 0.045, () => spray({ x: side(), y: 0.7, z: q.z, n: 1, shape: 'ruta', color: ['#ff9420', '#ff3b1f', '#ffe45a'], area: 0.2, speed: 0.4, up: [1.6, 3.2], size: [0.13, 0.04], life: 0.6, gravity: -1, glow: true }))),
    // Blå eldklot i huvudhöjd med lågor efter sig
    eldsvep: wave(() => raise(grid(9, 9, [['#2f5dff', 1, 2, 7, 6], ['#2f5dff', 2, 1, 5, 8], ['#2f5dff', 3, 0, 1, 1], ['#2f5dff', 6, 0, 1, 2], ['#59c8ff', 2, 3, 5, 4], ['#59c8ff', 3, 2, 3, 6], ['#ffffff', 3, 4, 3, 2]]), 0.095, 0.5, { foot: false, lit: { '#2f5dff': 1.42, '#59c8ff': 1.6, '#ffffff': 1.95 } }).map(([g, k, p, , s, l]) => [g, k, [-p[2], p[1] + 1.36, p[0]], O, [s[2], s[1], s[0]], l]), 'ingen',
      (a, i, q) => { const f = Math.floor(q.t * 12 + i * 2.3) % 3; a.position.y = 0.1 * Math.sin(q.t * 10 + i * 0.9) + (1 - q.up) * 1.2; a.position.x *= 0.3 + 0.7 * q.up; a.position.z = 0.25 * Math.sin(i * 1.3 + q.t * 6); a.scale.set((f % 2 ? 0.72 : -0.72), 0.94 + 0.09 * f, 0.9); },
      (q, o, dt) => drip(o, dt, 0.035, () => spray({ x: side(), y: 1.5 + Math.random() * 0.7, z: q.z - 0.3, n: 1, shape: 'ruta', color: ['#59c8ff', '#2f5dff', '#bfe9ff'], area: 0.15, speed: 0.3, up: [0.2, 1.2], size: [0.15, 0.04], life: 0.55, gravity: -0.6, glow: true }))),
    // Bossen har rullat ihop sig och kommer själv
    sauriboll: thing([() => [[lump([[0, 0, 0, 1.12], [0.3, 0, 0, 0.95], [-0.3, 0, 0, 0.95]], { k: 0.4, detail: 9 }), fade('#2a7f4c', '#7fd45c', -1.2, 1.2)], [turned([[1.02, -0.42], [1.2, -0.2], [1.235, 0], [1.2, 0.2], [1.02, 0.42]], { sides: 30 }), '#ffe9a8', O, [0, 0, P / 2]], ...spin(9, (a, i) => [[turned([[0.27, 0], [0.16, 0.36], [0.001, 0.66]], { sides: 7 }), i % 2 ? '#ffd24a' : '#ff6a1c', [0, Math.cos(a) * 1.12, Math.sin(a) * 1.12], [a, 0, 0], I, 1.45]]), ...[-1, 1].flatMap(s => [[limb(curve([[s * 0.95, 0.55, 0.3], [s * 1.18, 0.1, 0.45], [s * 1.1, -0.45, 0.2]], 6), 0.07, 6), '#ff6a1c', O, O, I, 1.7], [swirl(curve([[s * 1.05, 0.2, -0.3], [s * 1.26, 0, -0.2], [s * 1.2, -0.2, 0.1]], 6), 0.12, { sides: 8, pairs: 2 }), striped('#2a7f4c', '#4fae52')]])]], 'ingen',
      (m, q) => { m.position.y = 1.25 + 0.7 * Math.abs(Math.sin(q.eta * 4.6)) * Math.min(1, q.eta); m.rotation.x = -q.eta * 11; m.scale.setScalar(1); },
      (q, o, dt) => drip(o, dt, 0.03, () => { spray({ x: o.userData.x + (Math.random() - 0.5), y: 0.2, z: q.z - 0.9, n: 1, shape: 'ruta', color: ['#ff9420', '#ff3b1f', '#ffe45a'], speed: 1, up: [0.6, 2], size: [0.22, 0.05], life: 0.5, gravity: 1, glow: true }); if (Math.random() < 0.5) spray({ x: o.userData.x, y: 0.2, z: q.z - 1, n: 1, shape: 'moln', color: ['#cbb8a0', '#a8968a'], area: 0.5, speed: 0.6, up: [0.6, 1.4], size: [0.4, 1.1], life: 0.7, gravity: 0, alpha: 0.6 }); })),
  },
  musik: {
    // Basen: staplar av ljud som pumpar längs marken
    basvag: wave(() => [[rbox(0.44, 1, 0.32, 0.1), fade('#ff2f8e', '#ffb03a', 0.1, 1), [0, 0.5, 0], O, I, 1.55], [rbox(0.46, 0.09, 0.34, 0.04), '#fff3c8', [0, 0.98, 0], O, I, 1.9]], 'ingen',
      (a, i, q) => { const h = (0.62 + 0.42 * Math.abs(Math.sin(i * 0.85 - q.t * 9))) * q.up; a.position.z = -0.075 * across(i) ** 2 + 0.35; a.rotation.y = -across(i) * 0.12; a.scale.set(1, Math.max(0.02, h), 1); },
      (q, o, dt) => drip(o, dt, 0.09, () => spray({ x: side(), y: 0.9, z: q.z, n: 1, shape: 'not', color: ['#ffb03a', '#ff5fa8'], speed: 0.4, up: [1.4, 2.4], size: [0.24, 0.16], life: 0.7, gravity: 1, spin: 2 }))),
    // Diskanten: en taggig ton i huvudhöjd
    diskantvag: wave(() => [[rbox(0.84, 0.25, 0.25, 0.08), '#1fa8ff', O, O, I, 1.5], [rbox(0.86, 0.1, 0.27, 0.045), '#e6fbff', O, O, I, 1.95]], 'ingen',
      (a, i, q) => { const up = i % 2 ? 1 : -1, big = 0.72 + 0.22 * Math.sin(q.t * 21 + i * 0.6); a.position.y = 1.82 + (1 - q.up) * 1.4; a.position.x *= 0.2 + 0.8 * q.up; a.rotation.z = up * big; a.position.z = 0.1 * Math.sin(q.t * 13 + i); },
      (q, o, dt) => drip(o, dt, 0.04, () => spray({ x: side(), y: 1.5 + Math.random() * 0.7, z: q.z, n: 1, shape: ['blink', 'gnista'], color: ['#7fe6ff', '#ffffff', '#4fb8ff'], speed: 1.4, size: [0.24, 0.05], life: 0.4, gravity: 0, glow: true }))),
    // En vinylskiva i jätteformat, snurrande som på en skivspelare
    skiva: thing([['#ff5fa8', '#ffe14a'], ['#ffb03a', '#4fd8ff'], ['#4fd8ff', '#ff5fa8']].map(([label, rim]) => () => [[turned([[0.001, -0.09], [1.02, -0.09], [1.08, 0], [1.02, 0.09], [0.001, 0.09]], { sides: 40 }), blank('#25222f', 0.95), O, [P / 2, 0, 0]], ...[0.58, 0.7, 0.82, 0.94].map(r => [new THREE.TorusGeometry(r, 0.012, 4, 40), blank('#5a5570', 0.9), [0, 0, 0.09], O, I, 1.05]), [new THREE.TorusGeometry(1.06, 0.045, 6, 44), rim, O, O, I, 1.45], [turned([[0.001, 0], [0.46, 0], [0.48, 0.03], [0.46, 0.06], [0.001, 0.06]], { sides: 28 }), label, [0, 0, 0.07], [P / 2, 0, 0], I, 1.12], ...eyes(0.12, 0.13, 0.17, 0.13), [ball, '#4a1230', [0, -0.18, 0.13], O, [0.16, 0.13, 0.04]], ...[-1, 1].map(s => [limb([[s * 0.2, 0.62, 0.11], [s * 0.62, 0.42, 0.11], [s * 0.76, 0.06, 0.11]], [0.004, 0.05, 0.004], 4), '#8f8aa8', O, O, I, 1.15])]), 'ingen',
      (m, q, o) => { const k = q.eta * 5; m.position.y = 1.14 + 0.35 * Math.abs(Math.sin(k)) * Math.min(1, q.eta); m.rotation.set(-0.12, 0.35 * Math.sin(q.eta * 3), Math.sin(k * 1.1) * 0.9 + q.eta * 6 * (o.userData.order ? -1 : 1)); m.scale.setScalar(0.35 + 0.65 * q.up); },
      (q, o, dt) => drip(o, dt, 0.08, () => spray({ x: o.userData.x + (Math.random() - 0.5) * 1.4, y: 1 + Math.random(), z: q.z - 0.2, n: 1, shape: 'not', color: ['#ff5fa8', '#ffe14a', '#4fd8ff'], speed: 0.6, up: [0.6, 1.4], size: [0.26, 0.14], life: 0.7, gravity: 0, spin: 2 }))),
  },
  skate: {
    // Asfalten reser sig i skivor, en efter en
    asfaltvag: wave(() => [[rbox(0.55, 0.92, 0.2, 0.05), fade('#6f668a', '#cfc6dc', 0, 0.95), [0, 0.42, 0], [0.3, 0, 0]], [rbox(0.56, 0.13, 0.22, 0.04), '#ffd25a', [0, 0.82, 0.13], [0.3, 0, 0], I, 1.2], [lump([[0.12, 0.1, 0.32, 0.17], [-0.16, 0.06, 0.36, 0.13]], { k: 0.06, detail: 3, rough: 0.05, freq: 6 }), '#8d84a0']], 'mark',
      (a, i, q) => { const h = hash(i); a.position.z = 0.12 * Math.sin(i * 1.9) - 0.03 * across(i) ** 2; a.position.y = 0.1 * Math.abs(Math.sin(q.t * 11 + i * 0.9)) - 0.06; a.rotation.set(0.12 * Math.sin(q.t * 11 + i * 0.9), (h - 0.5) * 0.3, (h - 0.5) * 0.24); a.scale.set(1, Math.max(0.02, (0.84 + 0.26 * h) * q.up), 1); },
      (q, o, dt) => drip(o, dt, 0.04, () => spray({ x: side(), y: 0.3, z: q.z - 0.3, n: 1, shape: ['moln', 'ruta'], color: ['#b3abc4', '#e6dfea', '#8d84a0'], area: 0.2, speed: 0.8, up: [1, 3], size: [0.2, 0.5], life: 0.6, gravity: 6, alpha: 0.8, spin: 4 }))),
    // Ett band av våt färg i huvudhöjd, i regnbågens färger
    fargsvep: wave(() => [...['#ff6a4d', '#ffc62e', '#1fb8bd', '#7a56e8', '#ff5fa2'].map((k, i) => [rbox(0.6, 0.18, 0.3 - Math.abs(i - 2) * 0.03, 0.06), { a: k, gloss: 0.8 }, [0, 0.32 - i * 0.16, 0], O, I, 1.35]), [lump([[0.1, -0.4, 0, 0.09], [0.1, -0.54, 0, 0.07]], { k: 0.08, detail: 4 }), { a: '#ff5fa2', gloss: 0.8 }, O, O, I, 1.3]], 'ingen',
      (a, i, q) => { const [y, z] = ripple(across(i), q.t); a.position.y = 1.92 + y * 0.6 + (1 - q.up) * 1.6; a.position.z = z; a.position.x *= 0.25 + 0.75 * q.up; a.rotation.set(0, 0.25 * Math.sin(q.t * 6.5 + across(i)), 0.12 * Math.cos(q.t * 8.5 + across(i) * 1.35)); },
      (q, o, dt) => drip(o, dt, 0.04, () => spray({ x: side(), y: 1.4, z: q.z, n: 1, shape: 'droppe', color: ['#ff6a4d', '#ffc62e', '#1fb8bd', '#7a56e8', '#ff5fa2'], area: 0.1, speed: 0.4, up: [-0.4, 0.6], size: [0.14, 0.09], life: 0.6, gravity: 9 }))),
    // Ett skateboardhjul i jätteformat, med ränder runt om så att det syns att det rullar
    jattehjul: thing([['#ffc62e', '#ff6a4d'], ['#1fb8bd', '#fffaf2'], ['#ff5fa2', '#ffc62e']].map(([k, d]) => () => [...wheel(k, WHITE, 0.9), ...treads(d, 0.9)]), 'ingen',
      (m, q, o) => { m.position.y = 1.08 + 0.3 * Math.abs(Math.sin(q.eta * 5)) * Math.min(1, q.eta); m.rotation.set(-q.eta * 9, 0, 0.09 * Math.sin(q.eta * 7 + o.userData.x)); m.scale.setScalar((0.35 + 0.65 * q.up) * 1.08); },
      (q, o, dt) => drip(o, dt, 0.05, () => spray({ x: o.userData.x + (Math.random() - 0.5), y: 0.15, z: q.z - 0.8, n: 1, shape: 'moln', color: ['#ffffff', '#d9d1dc'], area: 0.3, speed: 0.6, up: [0.5, 1.4], size: [0.25, 0.7], life: 0.55, gravity: 0, alpha: 0.65 }))),
  },
  halloween: {
    // Händer som river sig upp ur jorden på rad
    dodshander: wave(() => [...onto(hand('#b4d088'), [0.06, 0, 0], [0.1, 0, 0], 1.18), [lump([[0, 0.02, 0, 0.3], [0.26, 0, 0.1, 0.2], [-0.24, 0, -0.06, 0.22]], { k: 0.08, detail: 4, rough: 0.07, freq: 6 }), '#6b5558', O, O, [1.1, 0.7, 1]]], 'mark',
      (a, i, q) => { const h = hash(i); a.position.z = 0.16 * Math.sin(i * 2.3); a.position.y = -0.9 * (1 - q.up) + 0.05 * Math.sin(q.t * 13 + i * 2); a.rotation.set(0.2 * Math.sin(q.t * 9 + i * 1.7), (h - 0.5) * 1.1, 0.2 * Math.sin(q.t * 7 + i * 2.4)); a.scale.setScalar(0.86 + 0.24 * h); },
      (q, o, dt) => drip(o, dt, 0.045, () => spray({ x: side(), y: 0.2, z: q.z - 0.2, n: 1, shape: ['moln', 'prick'], color: ['#5b484a', '#8a7f9a', '#453538'], area: 0.25, speed: 0.8, up: [1, 2.6], size: [0.16, 0.4], life: 0.6, gravity: 6, alpha: 0.85, spin: 3 }))),
    // En svärm fladdermöss i huvudhöjd
    fladdersvarm: wave(() => onto(bat({ long: 0.56, tall: 0.4, up: 0.1 }), [0, -0.08, 0], O, 1.12), 'ingen',
      (a, i, q) => { const [y, z] = ripple(across(i), q.t), f = Math.sin(q.t * 17 + i * 2.1); a.position.y = 1.96 + y * 0.6 + 0.05 * f + (1 - q.up) * 1.4; a.position.z = z + 0.2 * Math.sin(i * 2.7); a.position.x *= 0.2 + 0.8 * q.up; a.rotation.set(0.25 * f, 0.2 * Math.sin(q.t * 5 + i), 0.16 * Math.sin(q.t * 7 + i * 1.9)); a.scale.set(1, 1 + 0.22 * f, 1); },
      (q, o, dt) => drip(o, dt, 0.05, () => spray({ x: side(), y: 2, z: q.z - 0.5, n: 1, shape: 'fladdermus', color: ['#3a2450', '#5a3a6e'], area: 0.2, speed: 0.6, up: [0.2, 1.2], size: [0.3, 0.12], life: 0.6, gravity: -1, spin: 2 }))),
    // Pumpor som vrålar medan de rullar
    rullpumpa: thing([() => pumpkin({ mood: 1 }), () => [...pumpkin({ mood: 1 }), ...onto(pumpkin().slice(2), O, [0, P, 0])]], 'ingen',
      (m, q, o) => { m.position.y = 0.98 + 0.34 * Math.abs(Math.sin(q.eta * 5)) * Math.min(1, q.eta); m.rotation.set(-q.eta * 7, 0, 0.12 * Math.sin(q.eta * 7 + o.userData.x)); m.scale.setScalar(0.35 + 0.65 * q.up); },
      (q, o, dt) => drip(o, dt, 0.04, () => spray({ x: o.userData.x + (Math.random() - 0.5), y: 0.9, z: q.z - 0.8, n: 1, shape: ['gnista', 'moln'], color: ['#ff8a24', '#ffd23a', '#8a7f9a'], area: 0.3, speed: 0.6, up: [0.8, 2], size: [0.3, 0.1], life: 0.5, gravity: -1, glow: true }))),
  },
};

/* Lägger bossens anfall bland hindren, första gången de behövs. De som redan finns, till exempel istappen, är samma som på banan i övrigt. */
export function prepareAttacks(world) { for (const id of Object.keys(ATTACKS[world])) kinds[id] ??= { ...MADE[world][id](), type: ATTACKS[world][id].type, miljo: world, boss: true }; }
