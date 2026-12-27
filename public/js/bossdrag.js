/* Bossarnas egna anfall: hindren som bara finns i bosskampen. Ordningen och takten bestäms av BossMove i rules.js,
   och hur bossen rör sig när den anfaller står i boss.js. own = får inte väljas som vanligt hinder. */
import * as THREE from '/vendor/three/three.module.js';
import { lump, limb, rbox, fade, blade } from './former.js';

const O = [0, 0, 0], I = [1, 1, 1], P = Math.PI, INK = '#22212e', WHITE = '#ffffff';
const ball = new THREE.SphereGeometry(1, 18, 12), dot = new THREE.IcosahedronGeometry(1, 1), across = (n, w = 3.5) => Array.from({ length: n }, (_, i) => -w + 2 * w * i / (n - 1));

/* Gorillan: en våg av jord, sten och gräs som rullar fram över hela banan */
const wave = () => [[lump(across(13).map((x, i) => [x, 0.22, -0.12 + 0.05 * Math.cos(i * 2.3), 0.5]), { k: 0.4, detail: 9, rough: 0.07, freq: 5 }), fade('#4a2e1a', '#94602f', 0, 0.75)],
  ...across(8, 3.15).map((x, i) => [limb([[x, 0.35, -0.1], [x + 0.05, 0.78 + (i % 2) * 0.1, 0.02], [x + 0.08, 0.98 + (i % 2) * 0.12, 0.3], [x + 0.08, 0.88 + (i % 2) * 0.1, 0.52]], [0.42, 0.34, 0.2, 0.03], 8), fade('#7a4c28', '#b87c44', 0.4, 1.05)]),
  ...across(10, 3.4).map((x, i) => [lump([[0, 0, 0, 0.09], [0.06, 0.03, 0, 0.06]], { detail: 1 }), i % 2 ? '#7a4c28' : '#94602f', [x, 1.05 + 0.18 * Math.abs(Math.sin(i * 2.4)), 0.25 + 0.25 * Math.sin(i)]]),
  [lump(across(13).map((x, i) => [x, 0.72 + 0.05 * Math.sin(i * 1.9), -0.2, 0.17]), { k: 0.16, detail: 9 }), fade('#5fa03a', '#a8d85a', 0.6, 0.95)],
  ...across(9, 3.3).map((x, i) => [lump([[0, 0, 0, 0.2], [0.13, 0.04, 0.05, 0.13]], { detail: 2, k: 0.05 }), i % 2 ? '#b7ad90' : '#8f866c', [x, 0.2 + (i % 3) * 0.2, 0.42], [0, i, i * 0.7]]),
  ...across(12, 3.4).map((x, i) => [blade(0.42, 0.07, { segs: 3, lift: 1, bend: 0.9 }), i % 2 ? '#7fc244' : '#5fa03a', [x, 0.84, -0.22], [0, -P / 2 + Math.sin(i * 3) * 0.6, 0]])];

/* Jätten: is som växer upp över en hel fil. Det låga täcket gör att den spärrade filen syns på långt håll. */
const ice = () => [[rbox(2.24, 0.12, 4.4, 0.05), fade('#8fd0f4', '#d8f3ff', 0, 0.1), [0, 0.05, -1.9], O, I, 1.1], ...Array.from({ length: 15 }, (_, i) => {
  const z = 0.1 - (i % 5) * 0.95 - (i % 3) * 0.13, x = (Math.floor(i / 5) - 1) * 0.72 + 0.12 * Math.sin(i * 5), h = (x === 0 ? 1.9 : 1.2) * (0.75 + 0.4 * Math.abs(Math.sin(i * 2.7))) + (Math.abs(x) < 0.3 ? 0.5 : 0);
  return [new THREE.ConeGeometry(0.34, h, 5), fade('#3f9fe0', '#f2fcff', 0, h), [x, h / 2, z], [0.12 * Math.sin(i * 3), i * 1.1, -x * 0.28], I, 1.12, true]; })];

/* Geléjätten: tre glada geléklot som studsar i takt */
const jellies = () => [['#d81f4a', '#ff7d92', -2.4], ['#2fa048', '#8ae88f', 0], ['#ee8a10', '#ffd266', 2.4]].flatMap(([k, k2, x]) => [[lump([[0, 0.5, 0, 0.5], [-0.3, 0.4, 0, 0.42], [0.3, 0.4, 0, 0.42], [0, 0.32, 0.1, 0.42]], { k: 0.3, detail: 7 }), fade(k, k2, 0.05, 0.95), [x, 0, 0], O, [1.12, 1, 1], 1.12],
  ...[-1, 1].flatMap(a => [[ball, WHITE, [x + a * 0.2, 0.62, 0.46], O, [0.14, 0.17, 0.08], 1.1], [dot, INK, [x + a * 0.19, 0.61, 0.53], O, [0.075, 0.095, 0.04]], [dot, WHITE, [x + a * 0.19 + 0.03, 0.66, 0.57], O, [0.025, 0.025, 0.02], 1.3]]), [limb([[x - 0.17, 0.4, 0.56], [x, 0.32, 0.6], [x + 0.17, 0.4, 0.56]], [0.03, 0.05, 0.03], 6), '#7a1a3a']]);

/* Rockjätten: ljudvågor som neonrör, en låg att hoppa över och en hög att ducka under */
const tube = (y, amp, k, z, wide, r = 0.085, shift = 0) => [limb(Array.from({ length: 49 }, (_, i) => { const x = -wide + 2 * wide * i / 48; return [x, y + amp * Math.sin(x * 2.6 + shift) * (0.55 + 0.45 * Math.cos(x * 0.9)), z]; }), r, 6), k, O, O, I, 1.9];
const low = () => [tube(0.42, 0.22, '#ffd23a', 0, 3.6, 0.11), tube(0.42, -0.3, '#ff7a2e', -0.14, 3.6, 0.075), tube(0.42, 0.1, '#fff2b8', 0.1, 3.6, 0.045, 1), ...across(7).map(x => [ball, '#ffd23a', [x, 0.42, 0], O, [0.13, 0.13, 0.13], 1.8])];
const high = () => [...[1.72, 2.3, 2.88].flatMap((y, i) => [tube(y, 0.2, ['#ff4f9a', '#b06aff', '#4fc8ff'][i], 0, 3.9, 0.11, i), tube(y, -0.24, ['#ffa0cc', '#d8b0ff', '#b0ecff'][i], -0.14, 3.9, 0.06, i)]),
  ...[-1, 1].flatMap(a => [[limb([[a * 4.05, 0, 0], [a * 4.05, 3.2, 0]], 0.12, 8), '#33313f'], ...[1.72, 2.3, 2.88].map((y, i) => [ball, ['#ff4f9a', '#b06aff', '#4fc8ff'][i], [a * 4.05, y, 0], O, [0.24, 0.24, 0.24], 1.8])])];

const KINDS = {
  vinter: { isfil: { type: 'block', rise: true, parts: ice } },
  djungel: { jordvag: { type: 'low', rise: true, dust: true, parts: wave } },
  godis: { studslag: { type: 'low', bounce: 'low', parts: jellies }, studshog: { type: 'high', bounce: 'high', parts: jellies } },
  spel: {},
  musik: { ljudlag: { type: 'low', rise: true, parts: low }, ljudhog: { type: 'high', rise: true, parts: high } },
};
export const bossKinds = (name, build) => Object.fromEntries(Object.entries(KINDS[name]).map(([id, { parts, ...k }]) => [id, { ...k, own: true, geo: build(parts()) }]));
