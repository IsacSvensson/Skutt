/* Jakten på skärmen: lavinen, den rullande stenen, karamellfloden, dinosaurien och tornadon som kommer bakifrån.
   Reglerna finns i Chase i rules.js. Jägaren står bakom figuren (+z) och rör sig mot kameran (−z). */
import { clamp, damp, mix, pick, smooth, calmMotion } from './util.js';
import { CONFIG } from './config.js';
import { env, THREE, Mesh, Group, scene, build, matte, burst } from './world.js';
import { lump, limb, rbox, turned, swirl, swirlBall, striped, fade, spin, curve, onto } from './former.js';
import { drum, amp, vinyl, bus, busWheel } from './musik.js';
import { cone, wheel } from './skate.js';
import { spiderBody, spiderLeg } from './gastar.js';
import { boardParts } from './bradan/foremal.js';
import { many } from './grafik/mangd.js';
import { ring } from './effekter.js';
import { sound } from './sound.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], ball = new THREE.SphereGeometry(1, 18, 12), cyl = new THREE.CylinderGeometry(1, 1, 1, 20), rnd = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v); };
const add = (to, parts, shade = 'form') => { const m = new Mesh(build(parts, shade), matte); m.castShadow = true; to.add(m); return m; };

/* En hög våg tvärs över hela dalen. Lagren gungar, klumpar rullar över krönet och saker virvlar med. */
function wave({ layers, lumps, low, high, things }) {
  const root = new Group(), rows = layers.map(l => add(root, l)), n = 46, geo = build([[lumps, fade(low, high, -0.8, 0.7)]], 'form'), im = many(geo, n, { shadow: false }), o = new THREE.Object3D();
  im.count = n; root.add(im);
  const loose = Array.from({ length: 10 }, (_, i) => { const m = add(root, things[i % things.length]); m.userData = { x: (i - 4.5) * 2.5 + rnd(i) * 1.6, a: i * 2.4, s: 0.85 + rnd(i, 3) * 0.4 }; return m; });
  return { root, near: 6.4, far: 19, dust: 15, draw(t, dt, sink) {
    rows.forEach((m, i) => { m.position.set(Math.sin(t * 1.9 + i * 2) * 0.7, Math.sin(t * 3.4 + i * 1.7) * 0.32 * (1 - sink), 0); });
    for (let i = 0; i < n; i++) {   // toppen rör sig framåt och framsidan nedåt
      const a = (t * (1.5 + rnd(i, 2) * 0.8) + rnd(i) * 9) * (1 - sink * 0.3), s = 0.75 + rnd(i, 4) * 0.95; o.position.set((i / n - 0.5) * 36 + Math.sin(t + i) * 0.4, 2.5 + 2.7 * Math.cos(a), 0.9 - 2.5 * Math.sin(a)); o.rotation.set(-a * 2, i, 0); o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    for (const m of loose) { const u = m.userData, a = t * 1.35 + u.a; m.position.set(u.x, 3.1 + 3.3 * Math.cos(a), 0.6 - 3.1 * Math.sin(a)); m.rotation.set(-a * 1.7, u.a + t * 0.6, a * 0.7); m.scale.setScalar(u.s); }
    root.scale.set(1, 1 - 0.86 * sink, 1 + 0.5 * sink);
  } };
}
const heap = (n, y, z, r, color, k = 0) => Array.from({ length: n }, (_, i) => { const s = r * (0.82 + rnd(i, y) * 0.42); return [ball, color, [(i / (n - 1) - 0.5) * 40 + rnd(i, 7 + k), y + (rnd(i, 5 + k) - 0.5) * r * 0.7, z + (rnd(i, 9) - 0.5) * 0.8], O, [s * 1.15, s, s]]; });

/* En jätte som rullar mitt på banan, med några små som studsar bredvid. Den går i bitar på slutet. */
const R = 3.1;
const bumpy = (r, high, f) => { const g = new THREE.SphereGeometry(r, 40, 28), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = 1 + high / r * (Math.sin(x * f + 1) * Math.sin(y * f + 2) + Math.sin(z * f + 4) * Math.sin(x * f * 0.6 - y)); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; };
function roller(parts, little, bits) {
  const root = new Group(), big = new Group(); root.add(big); add(big, parts, 'ingen');
  const small = [[-4.6, 1, 0.9], [4.4, 2.2, 1.1], [-3.4, -2.4, 0.6], [3.6, -2, 0.65]].map(([x, z, r], i) => { const m = add(root, little[i % 2], 'ingen'); m.scale.setScalar(r); m.userData = { x, z, r }; return m; });
  return { root, near: 5.6, far: 17, dust: 7, draw(t, dt, sink, v) {
    big.rotation.x -= dt * v / R * (1 - sink); big.position.set(Math.sin(t * 1.2) * 0.7, R + Math.abs(Math.sin(t * 5)) * 0.16 * (1 - sink), 0); root.rotation.z = Math.sin(t * 1.2) * 0.03;
    small.forEach((m, i) => { const u = m.userData; m.position.set(u.x + Math.sin(t * 2 + i) * 0.3, u.r + Math.abs(Math.sin(t * (6 + i) + i)) * 0.7 * (1 - sink), u.z); m.rotation.x -= dt * v / u.r * 0.7 * (1 - sink); });
  }, end(z) { big.visible = false; for (let i = 0; i < 4; i++) burst((i - 1.5) * 1.6, 1.5 + i, z - 1, 34, bits, 12); sound.smash(); }, start() { big.visible = true; } };
}
/* Saker från skidbacken som följer med i lavinen och snöbollen */
const FIR = () => [[turned([[0.12, 0], [0.12, 0.5]], { sides: 7 }), '#7a5236'], ...[0, 1, 2].map(i => [turned([[0.85 - i * 0.2, 0], [0.4 - i * 0.1, 0.45], [0.001, 0.95]], { sides: 9 }), i % 2 ? '#2f7d5b' : '#246a4c', [0, 0.4 + i * 0.5, 0]])];
const SKI = () => [[rbox(0.2, 2.2, 0.07, 0.03), '#d62839', [-0.2, 0, 0], [0, 0, 0.12]], [rbox(0.2, 2.2, 0.07, 0.03), '#ffb627', [0.2, 0, 0.1], [0, 0, -0.12]]], SLED = () => [[rbox(0.9, 0.14, 1.5, 0.06), '#d62839', [0, 0.25, 0]], ...[-0.38, 0.38].map(x => [limb([[x, 0, 0.8], [x, 0, -0.6], [x, 0.25, -0.95]], 0.05, 6), '#6b4a30'])];
const MAN = () => [[ball, '#ffffff', [0, 0, 0], O, [0.62, 0.62, 0.62]], [turned([[0.12, 0], [0.001, 0.6]], { sides: 7 }), '#ff8a2e', [0, 0, -0.55], [-P / 2, 0, 0]], ...[-0.22, 0.22].map(x => [ball, '#1b2f45', [x, 0.18, -0.55], O, [0.08, 0.08, 0.06]]), [turned([[0.62, 0], [0.62, 0.06], [0.4, 0.07], [0.38, 0.55], [0.001, 0.56]], { sides: 14 }), '#22303c', [0, 0.45, 0]]];

const CHASERS = {
  lavin() {
    const SNOW = fade('#8fb8da', '#ffffff', 0, 6);
    return wave({ layers: [heap(17, 5, 2.6, 2.1, SNOW), heap(19, 3.2, 1.2, 1.9, SNOW, 1), heap(21, 1.1, -0.2, 1.55, SNOW, 2)], lumps: new THREE.IcosahedronGeometry(1, 2), low: '#9cc3e2', high: '#ffffff', things: [FIR(), SKI(), FIR(), MAN(), SLED()] });
  },
  karamell() {
    const SYRUP = fade('#a9540f', '#ffbf5e', 0, 6), roll = (y, z, r, k) => [limb(Array.from({ length: 30 }, (_, i) => [(i / 29 - 0.5) * 42, y + 0.32 * Math.sin(i * 1.1 + k), z + 0.35 * Math.sin(i * 0.8 + k * 2)]), Array.from({ length: 30 }, (_, i) => r * (1 + 0.13 * Math.sin(i * 1.7 + k))), 14), SYRUP, O, O, I, 1.06];
    const lolly = [[swirlBall(0.75, { flat: 0.4, n: 10, twist: 0.35, pairs: 4, sides: 20 }), striped('#ff5f9a', '#ffffff'), [0, 0.8, 0]], [limb([[0, 0.2, 0], [0, -1.2, 0]], 0.07, 7), '#ffffff']], candy = k => [[ball, k, O, O, [0.62, 0.5, 0.5], 1.05], ...[-1, 1].map(a => [turned([[0.05, 0], [0.42, 0.5], [0.36, 0.52]], { sides: 10, lobes: 5 }), k, [a * 0.55, 0, 0], [0, 0, -a * P / 2], I, 1.1])];
    const bear = [[lump([[0, 0, 0, 0.55], [0, 0.75, 0, 0.42], [-0.32, 1.1, 0, 0.17], [0.32, 1.1, 0, 0.17], [-0.5, 0.15, -0.15, 0.2], [0.5, 0.15, -0.15, 0.2], [-0.28, -0.5, -0.15, 0.24], [0.28, -0.5, -0.15, 0.24]], { k: 0.25, detail: 5 }), fade('#e01f49', '#ff8a9c', -0.6, 1.2), O, O, I, 1.08]];
    return wave({ layers: [[roll(4.9, 2.2, 1.75, 0)], [roll(3.2, 1.1, 1.9, 1)], [roll(1.1, 0, 1.5, 2)]], lumps: new THREE.IcosahedronGeometry(0.8, 2), low: '#b8651b', high: '#ffd68a', things: [lolly, candy('#7fd36b'), bear, candy('#5fb8f0'), candy('#c08cff')] });
  },
  sten() {
    return roller([[bumpy(R - 0.06, 0.1, 1.9), '#a99c80'], [new THREE.TorusGeometry(R - 0.08, 0.2, 8, 40), '#d9ab45', O, [0, P / 2, 0], I, 1.1],
      ...[0, 1, 2, 3, 4, 5].flatMap(i => { const a = i / 6 * 2 * P, s = i % 2 ? 1.35 : -1.35; return [[lump([[0, 0, 0, 0.6], [0.45, 0.1, 0.2, 0.4], [-0.3, 0.25, 0.3, 0.4]], { detail: 4 }), i % 2 ? '#6ea63f' : '#558a38', [s * 1.1, Math.cos(a) * 2.45, Math.sin(a) * 2.45]], [new THREE.TorusGeometry(0.55, 0.12, 7, 20), '#6f6450', [-s, Math.cos(a) * 2.66, Math.sin(a) * 2.66], [P / 2 - a, 0, 0]], [ball, '#6f6450', [-s, Math.cos(a) * 2.72, Math.sin(a) * 2.72], O, [0.2, 0.2, 0.2]]]; })],
    [0, 1].map(i => [[lump([[0, 0, 0, 0.9], [0.4, 0.3, 0.2, 0.5], [-0.4, -0.2, 0.3, 0.5]], { k: 0.3, detail: 5, rough: 0.08 }), i ? '#8f866c' : '#b7ad90']]), ['#a99c80', '#8f866c', '#d9ab45', '#6ea63f']);
  },
  /* En jättesnöboll som har rullat över en skidort: skidor, pulka, gran och en snögubbe sticker ut */
  boll() {
    const out = (parts, a, x) => onto(parts, [x, Math.cos(a) * 2.7, Math.sin(a) * 2.7], [a, 0, 0]);
    return roller([[bumpy(R - 0.04, 0.07, 2.6), '#f2f8ff', O, O, I, 1.02],
      ...out(SKI(), 0.2, -0.8), ...out(FIR(), 1.5, 0.9), ...out(SKI(), 2.6, 1.3), ...out(MAN(), 3.5, -0.4), ...out(FIR(), 4.5, -1.4), ...out(SLED(), 5.4, 0.7)],
    [0, 1].map(() => [[lump([[0, 0, 0, 0.92], [0.4, 0.3, 0.2, 0.5], [-0.4, -0.2, 0.3, 0.5]], { k: 0.3, detail: 5 }), '#e3eefa']]), ['#ffffff', '#dceaf8', '#d62839', '#2f7d5b']);
  },
  /* En jättekaramell med ränder, strössel och små karameller runt omkring */
  godisboll() {
    const TINT = ['#ffd84f', '#6fcdf2', '#7fd36b', '#ffffff', '#b497ff'];
    return roller([[swirlBall(R, { n: 20, twist: 0.17, pairs: 5, sides: 40 }), striped('#ff4f93', '#fff4fa'), O, [0, P / 2, 0], I, 1.03], ...Array.from({ length: 34 }, (_, i) => { const x = (rnd(i) - 0.5) * 4.6, a = i * 2.4, r = Math.sqrt(R * R - x * x); return [ball, TINT[i % 5], [x, Math.cos(a) * r, Math.sin(a) * r], O, [0.24, 0.24, 0.24], 1.08]; })],
    [0, 1].map(i => [[swirlBall(1, { n: 12, twist: 0.2, pairs: 4, sides: 20 }), striped(i ? '#6fcdf2' : '#ffb84f', '#ffffff'), O, [0, P / 2, 0]]]), ['#ff4f93', '#ffffff', ...TINT]);
  },
  dino() {
    const root = new Group(), hips = new Group(), SKIN = fade('#2f9a4a', '#a4e562', 1, 5.4), BELLY = '#ffe9a8', SPIKE = '#ff8a2e', WHITE = '#ffffff', INK = '#1b2f45'; root.add(hips);
    const tooth = (x, y, z, up) => [turned([[0.12, 0], [0.001, 0.34]], { sides: 6 }), WHITE, [x, y, z], [up ? 0 : P, 0, 0], I, 1.1];
    add(hips, [[lump([[0, 3.1, 0.3, 1.25], [0, 3.5, -0.7, 1.05], [0, 4.2, -1.3, 0.75], [0, 3, 1.4, 0.95]], { k: 0.7, detail: 9 }), SKIN], [ball, BELLY, [0, 2.95, -0.45], [0.5, 0, 0], [0.92, 1.2, 0.9]], [limb(curve([[0, 3.1, 1.6], [0.1, 3.3, 3], [0.3, 3.8, 4.3], [0.2, 4.6, 5.3]], 9), [0.85, 0.78, 0.68, 0.58, 0.48, 0.38, 0.28, 0.2, 0.12, 0.04], 12), SKIN], ...[[4.95, -0.9], [4.6, 0.2], [4.35, 1.2], [4.2, 2.3], [4.35, 3.3]].map(([y, z], i) => [turned([[0.3, 0], [0.001, 0.75]], { sides: 6 }), SPIKE, [0, y - 0.25, z], [0.25, 0, 0], [1, 1 - i * 0.12, 1]])]);
    const head = new Group(), jaw = new Group(); head.position.set(0, 4.7, -1.6); hips.add(head); head.add(jaw); jaw.position.set(0, -0.25, -0.1);
    add(head, [[lump([[0, 0.35, 0, 0.85], [0, 0.25, -0.9, 0.66], [0, 0.2, -1.6, 0.52], [-0.45, 0.8, -0.35, 0.34], [0.45, 0.8, -0.35, 0.34]], { k: 0.45, detail: 9 }), fade('#3aa64e', '#a4e562', -0.4, 1.1)], ...[-1, 1].flatMap(a => [[ball, WHITE, [a * 0.44, 0.88, -0.66], O, [0.27, 0.3, 0.16], 1.08], [ball, INK, [a * 0.4, 0.84, -0.8], O, [0.12, 0.16, 0.07]], [limb([[a * 0.16, 1.02, -0.86], [a * 0.44, 1.2, -0.82], [a * 0.74, 1.26, -0.68]], [0.07, 0.1, 0.05], 6), '#1f6b38'], [ball, '#1f6b38', [a * 0.2, 0.5, -2], O, [0.08, 0.07, 0.05]]]), ...[-0.42, -0.21, 0, 0.21, 0.42].map(x => tooth(x, -0.1, -1.85 + x * x * 1.6, false)), [turned([[0.24, 0], [0.001, 0.6]], { sides: 6 }), SPIKE, [0, 1.05, 0.1], [0.3, 0, 0]]]);
    add(jaw, [[lump([[0, -0.1, -0.5, 0.5], [0, -0.12, -1.2, 0.42]], { k: 0.4, detail: 6 }), '#7fcf55'], [ball, '#7a1f3a', [0, 0.16, -0.9], O, [0.42, 0.14, 0.72]], [ball, '#ff7f92', [0, 0.26, -1.05], O, [0.24, 0.08, 0.5]], ...[-0.3, 0, 0.3].map(x => tooth(x, 0.12, -1.5 + x * x * 1.6, true))]);
    const leg = [[lump([[0, 0, 0, 0.85], [0, -0.8, -0.25, 0.62], [0, -1.6, 0.15, 0.42], [0, -2.2, -0.1, 0.42], [0, -2.45, -0.5, 0.36]], { k: 0.45, detail: 7 }), fade('#2a8a43', '#5fc452', -2.6, 0.4)], ...[-0.28, 0, 0.28].map(x => [ball, WHITE, [x, -2.6, -0.88], O, [0.11, 0.11, 0.2]])], arm = [[limb([[0, 0, 0], [0, -0.45, -0.25], [0, -0.55, -0.7]], [0.24, 0.2, 0.15], 9), '#5fc452'], ...[-0.09, 0.09].map(x => [ball, WHITE, [x, -0.55, -0.88], O, [0.06, 0.06, 0.13]])];
    const joint = (at, parts) => { const g = new Group(); g.position.set(...at); hips.add(g); add(g, parts); return g; }, legs = [-1, 1].map(a => joint([a * 1.05, 2.85, 0.5], leg)), arms = [-1, 1].map(a => joint([a * 0.85, 3.75, -1.35], arm));
    return { root, near: 7, far: 19, dust: 3, draw(t, dt, sink, v) {
      const run = t * 7.5, k = 1 - sink; legs.forEach((l, i) => { l.rotation.x = Math.sin(run + i * P) * 0.85 * k; }); arms.forEach((a, i) => { a.rotation.x = Math.sin(run * 2 + i) * 0.35; });
      hips.position.y = Math.abs(Math.sin(run)) * 0.35 * k - 1.6 * smooth(0.2, 0.7, sink); hips.rotation.set(0.07 * Math.sin(run * 2) * k - 0.42 * smooth(0.1, 0.7, sink), 0, 0.07 * Math.sin(run) * k); head.rotation.set(0.14 * Math.sin(run * 2 + 1) * k, 0.2 * Math.sin(t * 1.4) + sink * 0.3 * Math.sin(t * 6), 0); jaw.rotation.x = -0.28 - 0.26 * Math.sin(t * 4.2) * k;
      root.position.x = Math.sin(t * 0.9) * 0.9 * k;
    } };
  },
  /* En jättelik bastrumma som rullar, med virveltrummor och skivor som studsar bredvid */
  trumma() {
    return roller(onto(drum('#d4213d', '#f2b32c', 1.55), O, O, R / 0.97), [drum('#1fa5a0', '#f2b32c'), onto(vinyl('#ff6f9c'), O, [0, P / 2, 0])], ['#d4213d', '#f2b32c', '#f7ecd4', '#c6cedb']);
  },
  /* Turnébussen som blir ivrig: den studsar på hjulen och blinkar med lyktorna */
  buss() {
    const root = new Group(), body = new Group(); root.rotation.y = P; root.add(body); add(body, [...bus(true), ...onto(amp(1.5, 1.1), [-0.4, 4.3, 1.6], [0, 0.2, 0.05]), ...onto(drum('#1fa5a0', '#f2b32c', 1.2), [0.55, 4.8, 0.2], [0, 0.4, 0], 0.55)]);
    const wheels = [-1, 1].flatMap(a => [2.35, -2.3].map(z => { const m = add(root, busWheel()); m.position.set(a * 1.12, 0.52, z); return m; }));
    return { root, near: 8.6, far: 20, dust: 3.4, draw(t, dt, sink, v) {
      const k = 1 - sink; wheels.forEach(w => { w.rotation.x += dt * v / 0.52 * k * 0.5; }); body.position.y = 0.1 + 0.2 * Math.abs(Math.sin(t * 8.3)) * k - 0.25 * smooth(0.2, 0.6, sink);
      body.rotation.set(0.05 * Math.sin(t * 8.3) * k + 0.1 * smooth(0, 0.3, sink) * (1 - smooth(0.4, 0.8, sink)), 0, 0.05 * Math.sin(t * 4.15) * k + 0.09 * smooth(0.5, 1, sink)); root.position.x = Math.sin(t * 1.1) * 1.1 * k; root.rotation.y = P + 0.09 * Math.cos(t * 1.1) * k;
    } };
  },
  /* Superbulldoggen på sin egen jättebräda: öron och tunga fladdrar, och den sparkar ifrån med ett bakben */
  bulldogg() {
    const root = new Group(), tip = new Group(), dog = new Group(), FUR = fade('#c98a56', '#f0c08a', 1.2, 4.4), CREAM = '#fff2dc', INK = '#2e2547', S = 4.6, top = 0.215 * S; root.add(tip); tip.add(dog); dog.position.y = top;
    add(tip, onto(boardParts({ art: ['#7a56e8', '#ff5fa2', '#ffc62e'], wheels: '#1fb8bd' }), O, O, S));
    add(dog, [[lump([[0, 1.75, 0.9, 0.95], [0, 1.95, 0, 1.1], [0, 1.95, -0.8, 1.15], [0, 1.4, -0.9, 0.85]], { k: 0.5, detail: 9 }), FUR], [lump([[0, 1.55, -1.35, 0.85], [0, 1.2, -0.8, 0.75]], { k: 0.4, detail: 7 }), CREAM], [limb([[0, 2.3, 1.7], [0, 2.7, 1.9], [0.1, 2.9, 1.75]], [0.2, 0.15, 0.06], 7), '#c98a56'], [new THREE.TorusGeometry(0.92, 0.17, 10, 30), '#ff4d5e', [0, 2.35, -1.05], [0.62, 0, 0]], ...spin(9, a => [[turned([[0.11, 0], [0.001, 0.3]], { sides: 6 }), '#e8eef6', [Math.cos(a) * 1.05, 2.35 - Math.sin(a) * 0.6, -1.05 - Math.sin(a) * 0.86], [-Math.sin(a) * 1.57, 0, Math.cos(a) * -1.4], I, 1.1]])]);
    const head = new Group(), jaw = new Group(); head.position.set(0, 2.95, -1.35); dog.add(head); head.add(jaw); jaw.position.set(0, -0.32, -0.25);
    add(head, [[lump([[0, 0.3, 0, 1.0], [-0.55, 0.05, -0.35, 0.62], [0.55, 0.05, -0.35, 0.62], [0, 0.25, -0.6, 0.6]], { k: 0.35, detail: 9 }), fade('#d99a62', '#f4c894', -0.5, 1.2)], [lump([[-0.4, -0.12, -0.92, 0.46], [0.4, -0.12, -0.92, 0.46], [0, 0.08, -0.95, 0.36]], { k: 0.2, detail: 7 }), CREAM], [lump([[-0.12, 0.3, -1.3, 0.16], [0.12, 0.3, -1.3, 0.16]], { k: 0.12, detail: 5 }), { a: INK, gloss: 0.8 }], ...[-1, 1].flatMap(a => [[ball, CREAM, [a * 0.48, 0.55, -0.72], O, [0.38, 0.4, 0.2]], [ball, '#ffffff', [a * 0.44, 0.55, -0.82], O, [0.25, 0.28, 0.16], 1.1], [ball, INK, [a * 0.4, 0.52, -0.96], O, [0.13, 0.16, 0.06]], [ball, '#ffffff', [a * 0.4 - 0.05, 0.6, -1.01], O, [0.045, 0.045, 0.03], 1.5], [limb([[a * 0.2, 0.86, -0.92], [a * 0.5, 0.97, -0.88], [a * 0.78, 0.9, -0.7]], [0.07, 0.11, 0.05], 6), '#8a5230'], ...[0, 1].map(i => [ball, '#8a5230', [a * (0.42 + i * 0.17), -0.06 - i * 0.12, -1.33 + i * 0.09], O, [0.035, 0.035, 0.03]])]),
      // Hjälmen
      [turned([[1.02, 0.42], [1.03, 0.6], [0.9, 1], [0.55, 1.27], [0.001, 1.36]], { sides: 28 }), { a: '#ff6a4d', gloss: 0.6 }, [0, 0.02, 0.05], [0.12, 0, 0]], ...[-0.4, 0, 0.4].map(x => [limb([[x, 1.02, -0.85 + Math.abs(x) * 0.2], [x, 1.34 - Math.abs(x) * 0.3, 0], [x, 1.02, 0.8]], 0.075, 6), '#fffaf2'])]);
    add(jaw, [[lump([[-0.3, -0.12, -0.72, 0.34], [0.3, -0.12, -0.72, 0.34], [0, -0.16, -0.6, 0.4]], { k: 0.2, detail: 6 }), '#f4c894'], [ball, '#7a1f3a', [0, 0.06, -0.72], O, [0.42, 0.12, 0.36]], ...[-0.34, 0.34].map(x => [turned([[0.11, 0], [0.001, 0.36]], { sides: 7 }), '#ffffff', [x, 0.04, -0.98], O, I, 1.1])]);
    const pivot = (to, at, parts) => { const g = new Group(); g.position.set(...at); to.add(g); add(g, parts); return g; }, tongue = pivot(jaw, [0.12, 0.08, -0.98], [[lump([[0, 0, 0, 0.2], [0.03, 0.02, 0.42, 0.21], [0.05, 0, 0.85, 0.22]], { k: 0.2, detail: 6 }), '#ff7f98', O, O, [1.1, 0.34, 1]]]), ears = [-1, 1].map(a => pivot(head, [a * 0.86, 0.5, 0.05], [[lump([[0, 0, 0, 0.24], [a * 0.3, 0.08, 0.1, 0.24], [a * 0.55, -0.08, 0.22, 0.16]], { k: 0.2, detail: 5 }), '#a8693c', O, O, [1, 0.6, 1]]]));
    const leg = [[lump([[0, 0, 0, 0.44], [0, -0.7, 0, 0.32], [0, -1.05, -0.1, 0.36]], { k: 0.3, detail: 6 }), fade('#fff2dc', '#e0a76e', -1, -0.4)], ...[-0.16, 0, 0.16].map(x => [ball, INK, [x, -1.24, -0.42], O, [0.05, 0.07, 0.06]])], legs = [[-0.72, 1.32, -1.2], [0.72, 1.32, -1.2], [-0.72, 1.32, 1.15], [0.72, 1.32, 1.15]].map(at => pivot(dog, at, leg));
    return { root, near: 7.4, far: 19, dust: 2.6, draw(t, dt, sink) {
      const k = 1 - sink, kick = (t * 0.8) % 1, push = kick < 0.55 ? Math.sin(kick / 0.55 * P) * k : 0, fall = smooth(0.1, 0.75, sink); legs.forEach((l, i) => { l.rotation.set(i < 2 ? -0.18 + 0.05 * Math.sin(t * 5) : 0.16, 0, 0); l.position.x = [-0.72, 0.72, -0.72, 0.72][i]; });
      const l = legs[3]; l.position.x = 0.72 + 1.3 * push; l.rotation.x = 1.1 * push * Math.cos(kick / 0.55 * P); l.scale.y = 1 + 0.55 * push; l.rotation.z = 0.25 * push;
      dog.rotation.set(0.05 * Math.sin(t * 5) + 0.12 * push, 0, 0.05 * Math.sin(t * 2.2)); dog.position.y = top + 0.08 * Math.sin(t * 5); head.rotation.set(0.1 * Math.sin(t * 5 + 1) + 0.35 * fall, 0.22 * Math.sin(t * 1.3), 0.08 * Math.sin(t * 2.6)); jaw.rotation.x = 0.16 + 0.12 * Math.sin(t * 8) * k; ears.forEach((e, i) => { e.rotation.z = (i ? 1 : -1) * (0.3 + 0.35 * Math.sin(t * 13 + i)) * k - (i ? 1 : -1) * 0.5 * fall; }); tongue.rotation.set(-0.2 + 0.35 * Math.sin(t * 12) * k, 0.7 + 0.35 * Math.sin(t * 9) * k, 0); tongue.scale.z = 1.25;
      tip.rotation.set(0, 0.1 * Math.cos(t * 1.1) * k, 0.09 * Math.sin(t * 1.1) * k); root.position.x = Math.sin(t * 1.1) * 1.3 * k;
    } };
  },
  /* Sopmaskinen vill sopa upp allt: runda borstar som snurrar, en bred mun som slukar, och en keps av trafikkoner */
  sopmaskin() {
    const root = new Group(), body = new Group(), SEA = '#1fb8bd', INK = '#2e2547', SUN = '#ffc62e', WHITE = '#fffaf2', lack = (a, gloss = 0.5) => ({ a, gloss }); root.add(body);
    add(body, [[rbox(3.7, 1.9, 5, 0.4), lack(SUN), [0, 1.75, 0.9]], [rbox(3.5, 1.9, 2.3, 0.45), lack(SUN), [0, 3.1, -0.5]], [rbox(3.74, 0.35, 5.04, 0.1), lack(SEA), [0, 1.35, 0.9]], [rbox(3.1, 1.3, 0.2, 0.2), { a: '#8fe3ee', gloss: 0.9 }, [0, 3.2, -1.62]], ...[-1, 1].flatMap(a => [[ball, '#ffffff', [a * 0.72, 3.2, -1.72], O, [0.52, 0.56, 0.12], 1.15], [ball, INK, [a * 0.62, 3.12, -1.82], O, [0.25, 0.3, 0.07]], [ball, '#ffffff', [a * 0.62 - 0.1, 3.28, -1.88], O, [0.08, 0.08, 0.04], 1.6], [limb([[a * 0.2, 3.76, -1.76], [a * 0.75, 3.98, -1.76], [a * 1.3, 3.92, -1.7]], [0.09, 0.15, 0.07], 7), INK], [limb([[a * 1.75, 2.7, -1.3], [a * 2.3, 2.9, -1.5]], 0.07, 6), INK], [rbox(0.16, 0.75, 0.5, 0.07), lack(SEA), [a * 2.35, 3, -1.55]], [rbox(0.62, 0.38, 0.14, 0.1), '#fff3c0', [a * 1.35, 2.15, -1.62], O, I, 1.9]]),
      // Munnen är en bred borste med tänder
      [rbox(3.5, 1, 0.5, 0.3), INK, [0, 1.05, -1.75]], ...Array.from({ length: 7 }, (_, i) => [rbox(0.34, 0.34, 0.14, 0.05), WHITE, [-1.2 + i * 0.4, 1.4, -2.02], O, I, 1.1]), [rbox(3.7, 0.2, 0.7, 0.08), lack('#ff6a4d'), [0, 1.62, -1.78]],
      ...[-1.1, 0, 1.1].flatMap((x, i) => onto(cone(), [x, 3.98, -0.4 + (i % 2) * 0.35], [0, i, (i - 1) * -0.12], 1.05)), [cyl, INK, [0, 4.0, 0.85], O, [0.3, 0.12, 0.3]], ...Array.from({ length: 5 }, (_, i) => [rbox(0.44, 1.4, 0.06, 0.02), i % 2 ? WHITE : '#ff6a4d', [-1.4 + i * 0.7, 1.75, 3.43], [0, 0, 0.5]])]);
    const lamp = add(root, [[ball, '#ff8a2e', O, O, [0.28, 0.36, 0.28], 1.9]], 'ingen'), brush = [[cyl, SEA, [0, 0.32, 0], O, [0.5, 0.16, 0.5]], ...spin(20, (a, i) => [[limb([[Math.cos(a) * 0.4, 0.28, Math.sin(a) * 0.4], [Math.cos(a) * 0.95, 0.12, Math.sin(a) * 0.95], [Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25]], [0.09, 0.1, 0.05], 5), i % 2 ? '#ff5fa2' : '#7a56e8']])], brushes = [-1, 1].map(a => { const m = add(root, brush); m.position.set(a * 1.9, 0, -2.2); return m; });
    const wheels = [-1, 1].flatMap(a => [-0.5, 2.5].map(z => { const m = add(root, onto(wheel('#4a4262', '#ffc62e', 0.6), O, O, 0.72)); m.position.set(a * 1.75, 0.72, z); return m; }));
    return { root, near: 7.8, far: 19, dust: 3.6, draw(t, dt, sink, v) {
      const k = 1 - sink; brushes.forEach((b, i) => { b.rotation.y += dt * 9 * k * (i ? 1 : -1); b.position.y = 0.05 * Math.sin(t * 20 + i) * k; }); wheels.forEach(w => { w.rotation.x -= dt * v / 0.72 * k * 0.5; });
      body.position.y = 0.09 * Math.abs(Math.sin(t * 9)) * k - 0.3 * smooth(0.2, 0.7, sink); body.rotation.set(-0.05 * Math.sin(t * 4.5) * k + 0.1 * smooth(0.3, 1, sink), 0, 0.05 * Math.sin(t * 5.1) * k + 0.1 * smooth(0.5, 1, sink)); body.scale.set(1 + 0.02 * Math.sin(t * 9) * k, 1 - 0.02 * Math.sin(t * 9) * k, 1);
      lamp.position.set(0, body.position.y + 4.2, 0.85); lamp.scale.setScalar(1 + 0.16 * Math.sin(t * 9) * k); root.position.x = Math.sin(t * 1.05) * 1.1 * k; root.rotation.y = 0.08 * Math.cos(t * 1.05) * k;
    } };
  },
  tornado() {
    const root = new Group(), funnel = add(root, [[swirl(Array.from({ length: 24 }, (_, i) => [0.45 * Math.sin(i * 0.5), i * 0.45, 0.4 * Math.cos(i * 0.45)]), Array.from({ length: 24 }, (_, i) => 0.5 + 2.9 * (i / 23) ** 1.5 + 0.15 * Math.sin(i * 1.9)), { sides: 28, pairs: 4, twist: 0.3 }), striped('#767fa6', '#dfe5f8')], [lump(spin(9, a => [[Math.cos(a) * 2.6, 10.4, Math.sin(a) * 2.6, 1.5]]).concat([[0, 10.8, 0, 2.2]]), { k: 0.8, detail: 8 }), fade('#6b7398', '#e6eafa', 9.4, 12)]], 'ingen');
    const foot = add(root, [[lump(spin(8, a => [[Math.cos(a) * 1.3, 0.15, Math.sin(a) * 1.3, 0.65]]), { k: 0.4, detail: 5 }), fade('#a89a7c', '#ddd2b4', 0, 0.9)]]);
    const block = (k, w) => [[rbox(w, 0.7, 0.9, 0.06), k], ...Array.from({ length: Math.round(w / 0.5) }, (_, i) => [turned([[0.16, 0], [0.16, 0.14], [0.001, 0.15]], { sides: 10 }), k, [(i + 0.5) * 0.5 - w / 2, 0.35, 0]])], set = k => [[rbox(1.5, 1.15, 0.9, 0.16), k], [rbox(1.1, 0.82, 0.12, 0.08), '#2a2d42', [-0.1, 0, -0.42]], [rbox(0.94, 0.66, 0.06, 0.05), '#5ff0ff', [-0.1, 0, -0.48], O, I, 1.4], ...[-1, 1].map(a => [limb([[0, 0.5, 0], [a * 0.45, 1.25, 0]], 0.035, 5), '#c9ced8'])];
    const cow = [[rbox(1.3, 0.8, 0.7, 0.05), '#ffffff'], [rbox(0.55, 0.55, 0.55, 0.05), '#ffffff', [0.8, 0.35, 0]], [rbox(0.2, 0.3, 0.6, 0.04), '#ffb3c4', [1.05, 0.22, 0]], [rbox(0.45, 0.4, 0.74, 0.04), '#33303c', [-0.25, 0.1, 0]], ...[[-0.45, -0.22], [-0.45, 0.22], [0.45, -0.22], [0.45, 0.22]].map(([x, z]) => [rbox(0.2, 0.6, 0.2, 0.03), '#33303c', [x, -0.65, z]])];
    const loose = [cow, block('#e8413c', 1.5), set('#ff8a2e'), block('#ffd24a', 2), block('#2f7fe0', 1), set('#1f9f93'), block('#35b558', 1.5)].map((q, i) => { const m = add(root, q); m.userData = { a: i * 0.9, y: 1.8 + i * 1.15, r: 2.3 + i * 0.32, w: 2.9 - i * 0.16 }; return m; });
    return { root, near: 5.6, far: 17, dust: 3.5, draw(t, dt, sink) {
      funnel.rotation.y = -t * 5.5; foot.rotation.y = -t * 3; root.position.x = Math.sin(t * 1.1) * 1.7 * (1 - sink); root.rotation.z = 0.06 * Math.sin(t * 1.7);
      for (const m of loose) { const u = m.userData, a = u.a - t * u.w; m.position.set(Math.cos(a) * u.r * (1 + sink * 1.4), Math.max(0.5, u.y * (1 - sink * sink) + 0.4 * Math.sin(t * 2 + u.a)), Math.sin(a) * u.r * (1 + sink * 1.4)); m.rotation.set(t * 1.3 + u.a, -a, t * 0.8); }
      const k = 1 - 0.97 * smooth(0.15, 0.95, sink); funnel.scale.set(k, mix(1, k, 0.5), k); foot.scale.setScalar(k);
    } };
  },
  /* Jättespindeln: varje ben rör sig för sig, käkarna klipper och ögonen lyser i mörkret */
  jattespindel() {
    const root = new Group(), body = new Group(), S = 3.5, HIGH = 0.78; root.add(body); add(body, onto(spiderBody({ high: HIGH }), O, [0, P, 0], S));
    const legs = [-1, 1].flatMap(a => [0, 1, 2, 3].map(i => { const m = add(root, onto(spiderLeg(a, i, HIGH, 0.92), O, [0, P, 0], S)); m.userData = { a, i }; return m; }));
    // Kokonger som den släpar på
    const bags = [-1, 1].map(a => { const g = new Group(); g.position.set(a * 1.3, 4.2, 2.6); body.add(g); add(g, [[limb([[0, 0, 0], [a * 0.3, -1.1, 0.3]], 0.05, 5), '#dfe6f2'], [lump([[a * 0.3, -1.6, 0.3, 0.55], [a * 0.3, -2.2, 0.3, 0.48], [a * 0.3, -1.1, 0.3, 0.34]], { k: 0.3, detail: 6, rough: 0.04, freq: 5 }), '#cfd6e2']]); return g; });
    return { root, near: 7.6, far: 19, dust: 4, draw(t, dt, sink) {
      const k = 1 - sink, run = t * 11, fall = smooth(0.1, 0.8, sink); legs.forEach(m => { const { a, i } = m.userData, q = run + (i % 2 ? P : 0) + (a > 0 ? P : 0), up = Math.max(0, Math.sin(q)) * k; m.rotation.set(0, 0.24 * Math.cos(q) * k * a, a * (0.16 * up - 0.3 * fall)); m.position.set(0, 0.5 * up - 0.4 * fall, 0); });
      body.position.y = 0.16 * Math.sin(run * 2) * k - 1.5 * fall; body.rotation.set(0.16 * Math.sin(t * 2.3) * k - 0.06, 0.1 * Math.sin(t * 1.7) * k, 0.06 * Math.sin(run) * k); bags.forEach((b, i) => { b.rotation.set(0.3 * Math.sin(run + i), 0, 0.3 * Math.sin(run * 0.5 + i * 2)); });
      root.position.x = Math.sin(t * 1.15) * 1.3 * k; root.rotation.y = 0.12 * Math.cos(t * 1.15) * k;
    } };
  },
  /* En dinosaurie som har legat i jorden sedan länge. Bara benen är kvar, och en grön glöd innanför revbenen. */
  skelettdino() {
    const root = new Group(), hips = new Group(), BONE = fade('#a3946a', '#efe6c8', 1, 5), W = '#efe6c8', PIT = '#0d0912', GLOW = '#8dff4a'; root.add(hips);
    const spine = curve([[0, 4.5, -1.7], [0, 4.25, -0.7], [0, 3.7, 0.4], [0, 3.3, 1.5], [0.1, 3.5, 2.9], [0.25, 4.1, 4.2], [0.2, 4.9, 5.2]], 18);
    add(hips, [...spine.flatMap(([x, y, z], i) => { const r = i < 9 ? 0.32 : 0.32 - (i - 8) * 0.026; return [[lump([[x, y, z, r], [x - r * 0.9, y + 0.04, z, r * 0.5], [x + r * 0.9, y + 0.04, z, r * 0.5]], { k: 0.12, detail: 3 }), BONE], [turned([[r * 0.42, 0], [0.001, r * 2.5]], { sides: 5 }), W, [x, y + r * 0.6, z], [0.35, 0, 0]]]; }), [limb(spine, 0.14, 6), BONE],
      ...[-0.95, -0.45, 0.05, 0.55, 1.05].flatMap((z, i) => { const y = 4.2 - (z + 0.9) * 0.45, w = [0.95, 1.2, 1.28, 1.15, 0.85][i]; return [-1, 1].map(a => [limb(curve([[a * 0.15, y, z], [a * w, y - 0.3, z + 0.05], [a * w * 0.95, y - 1.25, z - 0.1], [a * 0.18, y - 1.75, z - 0.25]], 8), [0.13, 0.13, 0.125, 0.12, 0.11, 0.1, 0.09, 0.075, 0.05], 7), BONE]); }), [ball, GLOW, [0, 3.2, -0.05], O, [0.42, 0.5, 0.5], 1.7], [lump([[-0.6, 3, 1.35, 0.42], [0.6, 3, 1.35, 0.42], [0, 3.2, 1.4, 0.4]], { k: 0.25, detail: 5 }), BONE]]);
    const head = new Group(), jaw = new Group(), fang = (x, y, z, up, l = 0.42) => [turned([[0.11, 0], [0.001, l]], { sides: 6 }), '#fff8e0', [x, y, z], [up ? 0 : P, 0, 0], I, 1.12]; head.position.set(0, 4.75, -1.9); hips.add(head); head.add(jaw); jaw.position.set(0, -0.2, 0);
    add(head, [[lump([[0, 0.4, 0, 0.72], [0, 0.3, -0.8, 0.56], [0, 0.18, -1.7, 0.44], [0, 0.12, -2.2, 0.32], [-0.5, 0.2, -0.1, 0.32], [0.5, 0.2, -0.1, 0.32]], { k: 0.3, detail: 8, rough: 0.02, freq: 4 }), fade('#a3946a', '#efe6c8', -0.3, 0.9)], ...[-1, 1].flatMap(a => [[ball, PIT, [a * 0.44, 0.5, -0.62], [0, a * 0.5, a * -0.3], [0.27, 0.3, 0.24]], [ball, GLOW, [a * 0.5, 0.46, -0.76], O, [0.12, 0.12, 0.1], 2.1], [limb([[a * 0.12, 0.72, -0.98], [a * 0.42, 0.94, -0.74], [a * 0.72, 0.84, -0.4]], [0.07, 0.13, 0.06], 6), W], [ball, PIT, [a * 0.38, 0.3, -1.4], O, [0.12, 0.2, 0.3]], [ball, PIT, [a * 0.14, 0.32, -2.38], [0, 0, a * 0.3], [0.07, 0.13, 0.1]], ...[-2.3, -1.95, -1.6, -1.25, -0.9].map((z, i) => fang(a * (0.2 + 0.07 * i), -0.02, z, false, 0.46 - 0.05 * (i % 2 * 2))) ])]);
    add(jaw, [...[-1, 1].map(a => [limb([[a * 0.52, 0, 0], [a * 0.44, -0.3, -1], [a * 0.12, -0.28, -2.15]], [0.15, 0.17, 0.13], 8), BONE]), [limb([[-0.14, -0.28, -2.1], [0.14, -0.28, -2.1]], 0.14, 7), BONE], ...[-1, 1].flatMap(a => [-2.1, -1.75, -1.4, -1.05].map((z, i) => fang(a * (0.14 + 0.1 * i), -0.2, z, true, 0.34)))]);
    const knob = (p, r) => [ball, W, p, O, [r, r, r]], leg = [knob([0, 0, 0], 0.3), [limb([[0, 0, 0], [0, -0.6, -0.25], [0, -1.15, -0.35]], [0.2, 0.13, 0.19], 8), W], knob([0, -1.2, -0.35], 0.24), ...[-0.1, 0.1].map(x => [limb([[x, -1.2, -0.35], [x, -2.2, 0.2]], [0.1, 0.08], 7), W]), knob([0, -2.25, 0.2], 0.19), [limb([[0, -2.25, 0.2], [0, -2.6, -0.1]], [0.13, 0.12], 7), W], ...[-0.32, 0, 0.32].flatMap(x => [[limb([[0, -2.6, -0.1], [x, -2.62, -0.62]], [0.12, 0.09], 6), W], [limb([[x, -2.62, -0.6], [x * 1.1, -2.72, -0.95]], [0.09, 0.005], 5), PIT]])], arm = [[limb([[0, 0, 0], [0, -0.5, -0.1], [0, -0.55, -0.6]], [0.11, 0.07, 0.07], 7), W], ...[-0.09, 0.09].map(x => [limb([[x * 0.4, -0.55, -0.58], [x, -0.75, -0.82]], [0.06, 0.005], 5), PIT])];
    const joint = (at, parts) => { const g = new Group(); g.position.set(...at); hips.add(g); add(g, parts); return g; }, legs = [-1, 1].map(a => joint([a * 0.95, 2.85, 1.1], leg)), arms = [-1, 1].map(a => joint([a * 0.75, 3.35, -1.1], arm));
    return { root, near: 7.2, far: 19, dust: 3, draw(t, dt, sink) {
      const run = t * 7.8, k = 1 - sink, fall = smooth(0.15, 0.75, sink); legs.forEach((l, i) => { l.rotation.x = Math.sin(run + i * P) * 0.85 * k; }); arms.forEach((a, i) => { a.rotation.x = Math.sin(run * 2 + i) * 0.4; });
      hips.position.y = Math.abs(Math.sin(run)) * 0.35 * k - 2.1 * fall; hips.rotation.set(0.07 * Math.sin(run * 2) * k - 0.3 * fall, 0, 0.08 * Math.sin(run) * k + 0.5 * fall); head.rotation.set(0.14 * Math.sin(run * 2 + 1) * k + 0.5 * fall, 0.25 * Math.sin(t * 1.4) * k, 0.1 * Math.sin(t * 2.1)); jaw.rotation.x = -0.3 - 0.28 * Math.sin(t * 5.2) * k; root.position.x = Math.sin(t * 0.9) * 0.9 * k;
    }, end(z) { for (let i = 0; i < 3; i++) burst((i - 1) * 1.5, 1 + i, z - 1, 26, ['#efe6c8', '#a3946a', '#8dff4a'], 10); sound.smash(); } };
  },
};

const made = {}; let shown = null, z = 60, clock = 0, sink = 0, puff = 0, rumble = 0, ended = false;
/* Bygger en jägare i förväg och svarar med det som ska synas */
export function warmChaser(kind) { if (!made[kind]) { made[kind] = CHASERS[kind](); made[kind].root.visible = false; scene.add(made[kind].root); } return made[kind].root; }
export function hideChase() { if (shown) shown.root.visible = false; shown = null; }
/* Jägaren kommer bakifrån, håller avståndet som försprånget anger och ger till sist upp och blir efter */
export function drawChase(dt, game) {
  const f = game.chase, on = f?.turned;
  if (on && !shown) { warmChaser(f.kind); shown = made[f.kind]; shown.root.visible = true; shown.start?.(); z = 58; clock = 0; sink = 0; ended = false; }
  const c = shown; if (!c) return;
  clock += dt; const over = !on || f.state === 'ut', calm = calmMotion.matches;
  if (!over) z += (mix(c.near, c.far, f.lead) - z) * damp(f.state === 'in' ? 1.9 : 1.6, dt);
  else { z += game.speed * dt * smooth(0, 0.5, sink); sink = Math.min(1, sink + dt / 1.5); if (!ended && sink > 0.18) { ended = true; c.end?.(z); if (!c.end) { burst(0, 0.5, z - 2, 40, env.dust, 9); sound.land(1); } } if (z > 66 || (sink >= 1 && !on && z > 45)) return hideChase(); }
  c.root.position.z = z; c.draw(clock, dt, sink, game.speed);
  if (over) return;
  if ((puff -= dt) < 0) { puff = 0.07; burst((Math.random() - 0.5) * c.dust, 0.3, z - 3, 2, env.dust, 5); }
  if ((rumble -= dt) < 0) { rumble = 0.62; sound.rumble(1 - clamp((z - 5) / 30, 0, 0.85)); }
  if (!calm) game.shake = Math.max(game.shake, 0.5 * clamp(1 - (z - c.near) / 9, 0, 1));
}
export const chaseBurst = x => { ring(x, env.dust, 5, 2.4); };
export const chaseKind = () => { const list = CONFIG.miljo[env.name].chase, k = pick(list.length > 1 ? list.filter(n => n !== last) : list); last = k; return k; }; let last = '';
