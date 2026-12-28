/* Släden på himlen: fyra renar drar en släde i en båge över vägen, med ett spår av stjärnor. Han som sitter i vänder sig om och vinkar. */
import { build, ball, matte, Mesh, Group, THREE } from '../world.js';
import { fade, limb, lump, rbox, spin, turned } from '../former.js';
import { many } from '../grafik/mangd.js';
import { spray } from '../grafik/partiklar.js';
import { sound } from '../sound.js';
import { smooth } from '../util.js';
import { flyAlong } from './vag.js';

const P = Math.PI, O = [0, 0, 0], RED = '#d8262e', GOLD = '#ffc53d', WHITE = '#fffaf2', SKIN = '#f3bd98', INK = '#1b2230', sides = fn => [-1, 1].flatMap(fn);
const HIPS = [[0.2, 0.86, 0.44], [-0.2, 0.86, 0.44], [0.2, 0.86, -0.42], [-0.2, 0.86, -0.42]];

export const slade = { time: 8.4, make() {
  const root = new Group(), one = (parts, to) => { const m = new Mesh(build(parts, 'form'), matte); to.add(m); return m; };
  const sled = new Group(), man = new Group(), arm = new Group(); root.add(sled); sled.add(man); man.position.z = 0.02; man.add(arm); arm.position.set(0.34, 0.52, 0);
  one([[lump([[0, 0.55, 0.5, 0.5], [0, 0.5, -0.3, 0.46], [0, 0.62, -0.95, 0.3], [0, 1, 0.95, 0.34], [0, 1.3, 1.1, 0.2]], { k: 0.4, detail: 8 }), RED, O, O, [1.3, 1, 1]],
    ...sides(s => [[limb([[s * 0.55, 0.92, 0.75], [s * 0.6, 0.78, 0.2], [s * 0.56, 0.74, -0.5], [s * 0.36, 0.95, -1.1]], 0.05, 7), GOLD, O, O, [1, 1, 1], 1.15], [limb([[s * 0.5, -0.02, 1.15], [s * 0.5, -0.06, -0.8], [s * 0.5, 0.1, -1.35], [s * 0.5, 0.48, -1.62], [s * 0.5, 0.66, -1.42], [s * 0.5, 0.56, -1.28]], 0.055, 7), GOLD, O, O, [1, 1, 1], 1.15], ...[0.6, -0.5].map(z => [limb([[s * 0.5, -0.02, z], [s * 0.42, 0.4, z]], 0.045, 6), GOLD])]),
    // Säcken med paket
    [lump([[-0.1, 0.95, 0.85, 0.46], [-0.18, 1.22, 0.92, 0.3], [0.2, 1, 0.72, 0.3]], { k: 0.3, detail: 6 }), '#8a6239'], [rbox(0.34, 0.34, 0.34, 0.04), '#3b9be0', [-0.32, 1.5, 0.86], [0.3, 0.5, 0.2]], [rbox(0.36, 0.36, 0.08, 0.02), '#ffffff', [-0.32, 1.5, 0.86], [0.3, 0.5, 0.2]], [rbox(0.28, 0.28, 0.28, 0.04), '#58c56a', [0.08, 1.4, 0.98], [-0.2, 0.3, 0.4]], [rbox(0.3, 0.3, 0.07, 0.02), RED, [0.08, 1.4, 0.98], [-0.2, 0.3, 0.4]]], sled);
  // Han i släden, med ansiktet åt samma håll som figuren springer. Han vrids i play.
  one([[lump([[0, 0.12, 0, 0.42], [0, 0.45, 0, 0.32]], { k: 0.25, detail: 6 }), RED], [turned([[0.44, -0.05], [0.46, 0.03], [0.42, 0.08]], { sides: 16 }), INK, [0, 0.12, 0]], [rbox(0.16, 0.13, 0.06, 0.02), GOLD, [0, 0.13, -0.43], O, [1, 1, 1], 1.15], [turned([[0.24, -0.04], [0.28, 0.02], [0.2, 0.07]], { sides: 14 }), WHITE, [0, 0.68, 0]],
    [ball, SKIN, [0, 0.92, 0], O, [0.25, 0.25, 0.24]], [lump([[0, 0.78, -0.14, 0.2], [-0.15, 0.86, -0.1, 0.13], [0.15, 0.86, -0.1, 0.13], [0, 0.62, -0.17, 0.14]], { k: 0.15, detail: 5 }), WHITE], [ball, '#f0967c', [0, 0.95, -0.25], O, [0.055, 0.05, 0.05]], ...sides(s => [[ball, INK, [s * 0.09, 1, -0.22], O, [0.03, 0.04, 0.02]], [ball, WHITE, [s * 0.1, 1.07, -0.215], [0, 0, s * -0.3], [0.06, 0.022, 0.03]]]),
    [turned([[0.27, 0], [0.29, 0.06], [0.26, 0.11]], { sides: 16 }), WHITE, [0, 1.05, 0]], [limb([[0, 1.1, 0], [0, 1.32, 0.03], [0.1, 1.46, 0.14], [0.26, 1.4, 0.24]], [0.25, 0.18, 0.1, 0.05], 12), RED], [ball, WHITE, [0.29, 1.36, 0.27], O, [0.085, 0.085, 0.085]], [limb([[-0.32, 0.5, 0], [-0.5, 0.26, -0.2], [-0.32, 0.2, -0.46]], [0.13, 0.11, 0.09], 8), RED], [ball, '#3c7a4a', [-0.29, 0.2, -0.52], O, [0.1, 0.1, 0.1]]], man);
  one([[limb([[0, 0, 0], [0.24, 0.26, 0], [0.26, 0.62, 0]], [0.13, 0.11, 0.09], 8), RED], [turned([[0.09, 0], [0.12, 0.04], [0.09, 0.09]], { sides: 10 }), WHITE, [0.26, 0.58, 0]], [ball, '#3c7a4a', [0.27, 0.76, 0], O, [0.11, 0.13, 0.09]]], arm);
  const body = build([[lump([[0, 1.05, 0.4, 0.34], [0, 1.02, 0, 0.33], [0, 1.08, -0.4, 0.36], [0, 1.42, -0.66, 0.2], [0, 1.72, -0.82, 0.215], [0, 1.66, -1.08, 0.15]], { k: 0.3, detail: 6 }), fade('#f1e4d2', '#9c6a44', 0.74, 1.12)], [ball, '#3a2a22', [0, 1.68, -1.23], O, [0.07, 0.06, 0.06]], [ball, '#ffffff', [0, 1.2, 0.74], O, [0.09, 0.12, 0.1]],
    ...sides(a => [[limb([[a * 0.08, 1.88, -0.78], [a * 0.32, 2.22, -0.6], [a * 0.42, 2.62, -0.72]], [0.05, 0.04, 0.015], 6), '#ecd9b8'], [limb([[a * 0.28, 2.15, -0.63], [a * 0.36, 2.36, -0.9]], [0.034, 0.012], 5), '#ecd9b8'], [limb([[a * 0.36, 2.38, -0.65], [a * 0.56, 2.52, -0.5]], [0.03, 0.01], 5), '#ecd9b8'], [ball, '#8a5b3a', [a * 0.24, 1.82, -0.72], [0, 0, a * 0.5], [0.13, 0.05, 0.06]], [ball, INK, [a * 0.17, 1.76, -0.94], O, [0.035, 0.05, 0.04]], [ball, '#ffffff', [a * 0.19, 1.785, -0.965], O, [0.014, 0.016, 0.014], 1.3]]),
    [turned([[0.25, -0.05], [0.28, 0], [0.25, 0.05]], { sides: 12 }), RED, [0, 1.36, -0.62], [-0.55, 0, 0]], ...spin(5, a => [[ball, GOLD, [Math.sin(a) * 0.28, 1.36 + Math.cos(a) * 0.14, -0.62 - Math.cos(a) * 0.24], O, [0.055, 0.055, 0.055], 1.2]]), [turned([[0.37, -0.06], [0.39, 0], [0.37, 0.06]], { sides: 14 }), RED, [0, 1.04, 0.08], [P / 2, 0, 0]]], 'form');
  const leg = build([[limb([[0, 0.06, 0], [0.01, -0.36, 0.05], [0, -0.82, -0.02]], [0.13, 0.075, 0.06], 7), fade('#4a3426', '#9a6844', -0.72, -0.5)]], 'form'), rope = build([[new THREE.CylinderGeometry(0.02, 0.02, 1, 5).rotateX(P / 2), GOLD, O, O, [1, 1, 1], 1.1]], 'ingen');
  const deer = many(body, 4, { shadow: false }), legs = many(leg, 16, { shadow: false }), ropes = many(rope, 2, { shadow: false }), nose = one([[ball, '#ff2a20', O, O, [0.1, 0.1, 0.1], 2.1]], root); root.add(deer, legs, ropes); deer.count = 4; legs.count = 16; ropes.count = 2;
  const way = flyAlong([[-15, 7, 16], [-8.2, 4.8, 0], [-7, 4.3, -12], [-6.6, 5, -23], [-1, 9, -35], [13, 14.5, -48], [36, 24, -72], [70, 38, -108]], 1.4), M = new THREE.Matrix4(), L = new THREE.Matrix4(), o = new THREE.Object3D(), a = new THREE.Vector3(), b = new THREE.Vector3(), face = new THREE.Vector3(); let wait = 0, rung = -1;
  return { root, play(t, dt, { loud }) {
    const u = (24 * (1 - Math.exp(-1.4 * t)) + 2.4 * t + 7.2 * Math.max(0, t - 4.4) ** 2) / 160, gallop = t * 11;   // i kapp, bredvid en stund, och sedan i väg över himlen
    way(u, sled); sled.position.y += 0.12 * Math.sin(t * 3.1); sled.rotation.z += 0.05 * Math.sin(t * 2.3);
    for (let i = 0; i < 4; i++) {
      way(u + 0.036 + (i >> 1) * 0.026, o, (i % 2 ? 1 : -1) * 0.85); const beat = gallop + (i >> 1) * 0.9 + (i % 2) * 0.35; o.position.y += 0.16 * Math.sin(beat); o.rotation.x += 0.1 * Math.cos(beat); o.updateMatrix(); M.copy(o.matrix); deer.setMatrixAt(i, M); if (i === 2) nose.position.set(0, 1.68, -1.27).applyMatrix4(M);
      HIPS.forEach(([x, y, z], k) => { const front = k > 1, q = beat + (front ? 1.9 : 0) + (k % 2) * 0.35; L.makeRotationX(0.75 * Math.sin(q) + (front ? -0.35 : 0.25)); L.setPosition(x, y, z); legs.setMatrixAt(i * 4 + k, L.premultiply(M)); });
    }
    // Tömmarna från släden till det första paret
    sled.updateMatrixWorld(); for (const s of [0, 1]) { a.set(s ? 0.3 : -0.3, 0.7, -1.2).applyMatrix4(sled.matrixWorld); deer.getMatrixAt(2 + s, M); b.set(0, 1.1, -0.2).applyMatrix4(M); o.position.copy(a).add(b).multiplyScalar(0.5); o.scale.set(1, 1, a.distanceTo(b)); o.lookAt(b); o.updateMatrix(); ropes.setMatrixAt(s, o.matrix); o.scale.setScalar(1); }
    for (const m of [deer, legs, ropes]) m.instanceMatrix.needsUpdate = true;
    // Han vänder sig mot kameran och vinkar
    face.set(0, 3.7, 6.4); sled.worldToLocal(face); const turn = Math.atan2(-(face.x - man.position.x), -(face.z - man.position.z)); man.rotation.y = turn * 0.92; arm.rotation.z = 0.3 + 0.42 * Math.sin(t * 7); man.position.y = 1.12 + 0.03 * Math.abs(Math.sin(t * 6));
    wait -= dt; if (dt && wait < 0) { wait = 0.035; const w = sled.position; spray({ x: w.x, y: w.y + 0.2, z: w.z + 1, n: 1, shape: ['blink', 'stjarna', 'prick'], color: ['#ffd66a', '#fff0c0', '#ffc02e', '#8fdcff'], area: 0.8, speed: [0.1, 0.8], size: [0.24, 0.05], life: 1.9, gravity: 0.7, drag: 0.6, spin: 2, glow: true, still: true }); }
    // Bjällrorna klingar i takt med steget
    const n = Math.floor(gallop / P); if (loud && n !== rung && t < 6.6) { rung = n; const pan = Math.max(-0.8, Math.min(0.8, sled.position.x / 20)), vol = 0.055 * smooth(6.6, 3, t); for (const f of [2093, 2637, 3322]) sound.tone(f * (1 + 0.01 * (n % 2)), { len: 0.16, vol, type: 'sine', pan, room: 0.5 }); if (n === 9) [0, 0.26, 0.52].forEach(at => sound.vocal('o', 165, { to: 130, len: 0.2, vol: 0.13, at, room: 0.7 })); }
  } };
} };
