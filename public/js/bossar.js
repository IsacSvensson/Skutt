/* De tre bossarnas former. Alla är byggda av samma delar, så att de rör sig på samma sätt i boss.js:
   kropp och huvud, två armar och två ben. Armen och benet hänger rakt ned från sitt fäste. Bossen tittar mot spelaren (+z). */
import * as THREE from '/vendor/three/three.module.js';
import { lump, limb, rbox, turned, spin, fade, swirl, striped, swirlBall, curve, blade } from './former.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], INK = '#1b2f45', WHITE = '#ffffff';
export const JOINTS = { head: [0, 4.5, 0.35], arm: [1.75, 4.05, 0.1], leg: [0.85, 1.75, 0] };   // fästpunkter i meter

const ball = new THREE.SphereGeometry(1, 20, 14), dot = new THREE.IcosahedronGeometry(1, 1);
/* Stora vänliga ögon. Bryggan mellan arg och yr är två olika ögonpar som byts. */
const eyes = (y, z, d, r, iris) => [-1, 1].flatMap(a => [[ball, WHITE, [a * d, y, z], O, [r, r * 1.15, r * 0.5], 1.05], [ball, iris, [a * (d - r * 0.16), y - r * 0.1, z + r * 0.3], O, [r * 0.55, r * 0.62, r * 0.3], 1.1], [ball, INK, [a * (d - r * 0.18), y - r * 0.1, z + r * 0.47], O, [r * 0.32, r * 0.38, r * 0.2]], [dot, WHITE, [a * (d - r * 0.18) + r * 0.14, y + r * 0.16, z + r * 0.62], O, [r * 0.13, r * 0.13, r * 0.08], 1.4]]);
const dizzy = (y, z, d, r) => [-1, 1].flatMap(a => [[ball, WHITE, [a * d, y, z], O, [r, r * 1.15, r * 0.5], 1.05], [limb(Array.from({ length: 22 }, (_, i) => { const q = i * 0.72, s = r * 0.78 * (1 - i / 23); return [a * d + Math.cos(q) * s, y + Math.sin(q) * s, z + r * 0.52]; }), r * 0.085, 5), INK]]);
const brows = (y, z, d, w, color) => [-1, 1].map(a => [limb([[a * (d - w), y - 0.02, z], [a * d, y + 0.07, z + 0.05], [a * (d + w), y + 0.13, z - 0.05]], [0.08, 0.12, 0.06], 7), color]);
const grin = (y, z, w, color = '#4a1220') => [limb([-1, -0.6, 0, 0.6, 1].map(q => [q * w, y + q * q * w * 0.4, z - Math.abs(q) * 0.08]), [0.05, 0.13, 0.16, 0.13, 0.05], 8), color];

/* Snöjätten: tjock vit päls, blått ansikte, horn och halsduk */
function yeti() {
  const FUR = fade('#7fb2da', '#eaf5fd', 0.8, 4.6), SKIN = fade('#5d9fd0', '#8cc6ea', -0.6, 1), tuft = (x, y, z, s, tilt = 0) => [turned([[0.24 * s, 0], [0.16 * s, -0.22 * s], [0.001, -0.5 * s]].reverse(), { sides: 7 }), '#e6f3fc', [x, y, z], [0.25, 0, tilt]];
  return {
    body: [[lump([[0, 2.6, 0, 1.5], [0, 3.7, 0, 1.35], [0, 1.9, 0.1, 1.3], [1.15, 3.9, 0, 0.75], [-1.15, 3.9, 0, 0.75], [0, 4.4, 0, 0.8]], { k: 0.5, detail: 9, rough: 0.06, freq: 5 }), FUR], [ball, '#d9edf9', [0, 2.6, 0.9], O, [1.05, 1.25, 0.75]],
      ...spin(11, (a, i) => (Math.sin(a) > -0.3 ? [tuft(Math.cos(a) * 1.45, 2.1 + (i % 2) * 0.3, Math.sin(a) * 1.4, 1.2, -Math.cos(a) * 0.3)] : [])), ...[-1.2, -0.6, 0, 0.6, 1.2].map((x, i) => tuft(x, 3.5 + (i % 2) * 0.15, 1.22 - Math.abs(x) * 0.25, 1.1, -x * 0.2)),
      [new THREE.TorusGeometry(0.95, 0.24, 10, 26), '#d62839', [0, 4.35, 0.1], [P / 2 - 0.12, 0, 0], [1, 1, 1.1]], [rbox(0.5, 1.3, 0.2, 0.08), '#d62839', [0.6, 3.65, 1.25], [-0.12, 0, 0.12]], ...[0, 1, 2].map(i => [rbox(0.1, 0.24, 0.16, 0.03), WHITE, [0.55 + i * 0.13, 2.98, 1.3], [-0.12, 0, 0.12]])],
    head: [[lump([[0, 0.85, 0, 1.05], [0, 1.4, -0.1, 0.8], [0.75, 0.5, 0, 0.5], [-0.75, 0.5, 0, 0.5], [0, 0.35, 0.1, 0.7]], { k: 0.35, detail: 9, rough: 0.05, freq: 6 }), fade('#a9cfeb', '#f4faff', 0, 1.7)], [lump([[-0.35, 1, 0.75, 0.42], [0.35, 1, 0.75, 0.42], [0, 0.5, 0.82, 0.55]], { k: 0.2, detail: 6 }), SKIN], [ball, '#3f7fb5', [0, 0.82, 1.38], O, [0.24, 0.17, 0.16]],
      ...[-1, 1].flatMap(a => [[limb([[a * 0.75, 1.6, 0], [a * 1.25, 1.95, 0.1], [a * 1.4, 2.5, 0.2]], [0.26, 0.2, 0.04], 10), fade('#c99b62', '#fff0d0', 1.5, 2.4)], [ball, WHITE, [a * 0.28, 0.27, 1.32], O, [0.1, 0.17, 0.08], 1.1]]), ...[-0.35, 0, 0.35].map((x, i) => tuft(x, 2.35 - Math.abs(x) * 0.3, 0.1, 1.2, x + P))],
    eyes: [...eyes(1.12, 1.05, 0.38, 0.3, '#2f9be0'), ...brows(1.55, 1.12, 0.4, 0.3, '#dcecf8'), grin(0.36, 1.36, 0.42)], dizzy: [...dizzy(1.12, 1.05, 0.38, 0.32), [ball, '#4a1220', [0, 0.36, 1.3], O, [0.24, 0.2, 0.12]]],
    arm: [[lump([[0, 0, 0, 0.62], [0.08, -0.8, 0, 0.55], [0.1, -1.6, 0.1, 0.58], [0.08, -2.2, 0.2, 0.62]], { k: 0.4, detail: 7, rough: 0.05, freq: 6 }), fade('#7fb2da', '#eaf5fd', -2.6, 0.2)], ...[-0.3, 0, 0.3].map(x => [ball, '#6fb0dc', [0.08 + x, -2.65, 0.42], O, [0.17, 0.26, 0.2]]), tuft(0.1, -1.2, 0.5, 1.2), tuft(-0.2, -1.7, 0.5, 1), tuft(0.4, -1.8, 0.5, 1)],
    leg: [[lump([[0, 0, 0, 0.7], [0, -0.8, 0, 0.6], [0, -1.35, 0.2, 0.55]], { k: 0.35, detail: 6 }), fade('#6fa6d2', '#b9d8ee', -1.7, 0.2)], ...[-0.35, 0, 0.35].map(x => [ball, '#6fb0dc', [x, -1.6, 0.75], O, [0.2, 0.15, 0.26]])],
  };
}

/* Gorillakungen: stor, brun och stolt, med guldkrona och halsband av blad */
function gorilla() {
  const FUR = fade('#3d2a22', '#7a5440', 0.6, 4.6), SKIN = '#c99a78', GOLD = '#ffc63a', leaf = (a, r, y) => [blade(0.75, 0.2, { segs: 4, lift: -0.4, bend: 0.7, fold: 0.15 }), Math.round(a * 5) % 2 ? '#4fa53f' : '#8fcf4a', [Math.cos(a) * r, y, Math.sin(a) * r], [0, -a, 0]];
  return {
    body: [[lump([[0, 2.4, 0, 1.35], [0, 3.6, 0, 1.5], [0, 1.85, 0.1, 1.2], [1.3, 3.95, 0, 0.8], [-1.3, 3.95, 0, 0.8], [0, 4.4, -0.1, 0.85]], { k: 0.5, detail: 9, rough: 0.05, freq: 5 }), FUR], [lump([[-0.4, 3.45, 0.78, 0.8], [0.4, 3.45, 0.78, 0.8], [0, 2.5, 0.72, 0.9]], { k: 0.6, detail: 7 }), fade('#b58564', '#dbb08b', 1.8, 4)],
      ...spin(16, a => [leaf(a, 1.05, 4.42)]), ...spin(9, (a, i) => (Math.sin(a) > -0.2 ? [[ball, ['#e5533f', GOLD, '#2fa7a0'][i % 3], [Math.cos(a) * 1.18, 4.3, Math.sin(a) * 1.15], O, [0.16, 0.16, 0.16], 1.1]] : []))],
    head: [[lump([[0, 0.85, 0, 0.95], [0, 1.5, -0.15, 0.72], [0, 0.4, 0.2, 0.7]], { k: 0.35, detail: 8, rough: 0.04, freq: 6 }), fade('#4a3329', '#7a5440', 0, 1.8)], [lump([[-0.34, 1.05, 0.66, 0.42], [0.34, 1.05, 0.66, 0.42], [-0.25, 0.42, 0.85, 0.5], [0.25, 0.42, 0.85, 0.5]], { k: 0.2, detail: 7 }), SKIN], ...[-1, 1].flatMap(a => [[ball, '#5e4032', [a * 1, 0.95, 0], O, [0.24, 0.32, 0.16]], [ball, SKIN, [a * 1.03, 0.95, 0.1], O, [0.14, 0.2, 0.1]], [ball, '#5a3527', [a * 0.13, 0.72, 1.3], O, [0.09, 0.07, 0.07]]]),
      [turned([[0.62, 0], [0.68, 0.06], [0.68, 0.32], [0.6, 0.34]], { sides: 20 }), GOLD, [0, 1.95, -0.1], [-0.08, 0, 0], I, 1.15], ...spin(6, (a, i) => [[turned([[0.17, 0], [0.1, 0.28], [0.001, 0.55]], { sides: 6 }), GOLD, [Math.cos(a) * 0.6, 2.22, Math.sin(a) * 0.6 - 0.1], O, I, 1.15], [ball, ['#e5533f', '#2fa7a0'][i % 2], [Math.cos(a + 0.52) * 0.68, 2.12, Math.sin(a + 0.52) * 0.68 - 0.1], O, [0.1, 0.1, 0.1], 1.2]])],
    eyes: [...eyes(1.18, 0.98, 0.34, 0.27, '#a5641e'), ...brows(1.56, 1.05, 0.36, 0.3, '#33221b'), grin(0.34, 1.33, 0.45), ...[-0.2, 0.2].map(x => [rbox(0.16, 0.13, 0.08, 0.03), WHITE, [x, 0.42, 1.42], O, I, 1.1])], dizzy: [...dizzy(1.18, 0.98, 0.34, 0.29), [ball, '#4a1220', [0, 0.34, 1.32], O, [0.22, 0.2, 0.12]]],
    arm: [[lump([[0, 0, 0, 0.68], [0.12, -0.9, 0, 0.56], [0.14, -1.7, 0.1, 0.62]], { k: 0.4, detail: 7, rough: 0.05, freq: 6 }), fade('#3d2a22', '#7a5440', -2.4, 0.3)], [turned([[0.6, -0.12], [0.66, 0], [0.6, 0.12]], { sides: 18 }), GOLD, [0.14, -1.85, 0.12], O, I, 1.15], [lump([[0.1, -2.35, 0.22, 0.55], [0.3, -2.6, 0.35, 0.3], [-0.12, -2.6, 0.35, 0.3]], { k: 0.2, detail: 6 }), '#5a4035'], ...[-0.25, 0.05, 0.35].map(x => [ball, '#6d4e40', [0.08 + x, -2.72, 0.55], O, [0.16, 0.2, 0.18]])],
    leg: [[lump([[0, 0, 0, 0.7], [0, -0.75, 0, 0.56], [0, -1.35, 0.15, 0.5]], { k: 0.35, detail: 6 }), fade('#3d2a22', '#6b4938', -1.6, 0.2)], [lump([[0, -1.55, 0.35, 0.35], [0, -1.58, 0.7, 0.28]], { k: 0.2, detail: 5 }), '#5a4035'], ...[-0.28, 0, 0.28].map(x => [ball, '#6d4e40', [x, -1.62, 0.95], O, [0.13, 0.12, 0.18]])],
  };
}

/* Geléjätten: en gigantisk hallongelé med godis i magen, glasstrut på huvudet och marsmallowtänder */
function jelly() {
  const GEL = fade('#a51f78', '#ff74b8', 0.6, 5), MIX = ['#ffd84f', '#58c9f2', '#5fd39a', '#ff9a3d', '#b497ff'], cream = (x, y, z, s) => [turned([[0.3, 0, 0.12], [0.34, 0.1, 0.14], [0.22, 0.3, 0.1], [0.001, 0.48]], { sides: 18, lobes: 6, twist: 0.4 }), '#fff3f8', [x, y, z], O, [s, s, s]];
  return {
    body: [[lump([[0, 2.4, 0, 1.6], [0, 3.6, 0, 1.4], [0, 1.8, 0.1, 1.45], [1.1, 3.95, 0, 0.72], [-1.1, 3.95, 0, 0.72], [0, 4.4, 0, 0.85]], { k: 0.55, detail: 9 }), GEL, O, O, I, 1.05], [ball, '#ffa3d0', [0, 2.6, 0.95], O, [1.15, 1.35, 0.9], 1.05],
      ...[[-0.5, 3.1], [0.45, 3.3], [0, 2.5], [-0.6, 2.1], [0.62, 2.35], [0.1, 1.8]].map(([x, y], i) => [i % 2 ? swirlBall(0.24, { n: 8, sides: 14, flat: 0.5 }) : ball, i % 2 ? striped(MIX[i % 5], WHITE) : MIX[i % 5], [x, y, 0.95 + 0.92 * Math.sqrt(1 - (x / 1.15) ** 2 - ((y - 2.6) / 1.35) ** 2)], O, i % 2 ? I : [0.2, 0.2, 0.14], 1.1]),
      ...spin(12, (a, i) => [cream(Math.cos(a) * 1, 4.2 + (i % 2) * 0.06, Math.sin(a) * 1, 1.05)])],
    head: [[lump([[0, 0.9, 0, 1.12], [0, 0.45, 0.1, 0.9], [0, 1.4, -0.05, 0.8]], { k: 0.35, detail: 9 }), fade('#d63a92', '#ff9ccb', 0, 1.9), O, O, I, 1.05], ...[-1, 1].flatMap(a => [[swirl(curve([[a * 0.85, 1.45, 0], [a * 1.4, 1.75, 0.05], [a * 1.5, 2.35, 0.1]], 12), 0.17, { sides: 14, pairs: 2, twist: 0.5 }), striped('#e01f49', WHITE)], [ball, '#ff5fa5', [a * 0.72, 0.62, 0.78], O, [0.22, 0.15, 0.1]]]),
      [turned([[0.75, 0, 0.08], [0.82, 0.12, 0.1], [0.62, 0.42, 0.06], [0.45, 0.6]], { sides: 24, lobes: 8, droop: 0.6 }), '#fff3f8', [0, 1.75, -0.05]], [turned([[0.001, 1.35], [0.52, 0], [0.56, 0], [0.56, 0.08]].reverse(), { sides: 16 }), fade('#d8954a', '#f4c582', 1.7, 3.4), [0.08, 2.2, -0.05], [0, 0, -0.12]], ...[0, 1, 2, 3, 4].map(i => [dot, MIX[i], [Math.cos(i * 1.3) * 0.72, 2.02 + (i % 2) * 0.1, Math.sin(i * 1.3) * 0.7], O, [0.1, 0.1, 0.1], 1.1])],
    eyes: [...eyes(1.15, 0.98, 0.4, 0.31, '#7a3fd0'), ...brows(1.62, 1, 0.42, 0.3, '#8f1a63'), grin(0.45, 1.06, 0.5), ...[-0.3, 0, 0.3].map(x => [rbox(0.24, 0.2, 0.12, 0.06), WHITE, [x, 0.56 + x * x * 0.4, 1.16], O, I, 1.1])], dizzy: [...dizzy(1.15, 0.98, 0.4, 0.33), [ball, '#4a1220', [0, 0.45, 1.05], O, [0.26, 0.22, 0.12]]],
    arm: [[lump([[0, 0, 0, 0.62], [0.1, -0.85, 0, 0.5], [0.1, -1.7, 0.1, 0.58], [0.08, -2.25, 0.2, 0.7]], { k: 0.4, detail: 7 }), fade('#b32784', '#ff74b8', -2.8, 0.2), O, O, I, 1.05], ...[-0.35, 0, 0.35].map((x, i) => [ball, MIX[i], [0.08 + x, -2.72, 0.6], O, [0.17, 0.17, 0.17], 1.1])],
    leg: [[lump([[0, 0, 0, 0.75], [0, -0.75, 0, 0.62], [0, -1.35, 0.2, 0.6]], { k: 0.4, detail: 6 }), fade('#93186a', '#e64a9e', -1.7, 0.2), O, O, I, 1.05], cream(0, -1.35, 0.85, 0.7)],
  };
}
export const BOSSES = { vinter: yeti, djungel: gorilla, godis: jelly };
