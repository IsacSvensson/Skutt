/* Likvagnen: två skeletthästar i sken drar en svart vagn bredvid vägen, med en kista på taket och en kusk som vrider på huvudet och stirrar.
   Växterna dyker undan där den kör (air.path). */
import { air, build, Group, groundAt, matte, Mesh, THREE } from '../world.js';
import { curve, fade, limb, lump, onto, rbox, spin, turned } from '../former.js';
import { many } from '../grafik/mangd.js';
import { spray } from '../grafik/partiklar.js';
import { G, coffin, glare, lantern, skull } from '../gastar.js';
import { sound } from '../sound.js';
import { clamp, smooth } from '../util.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], ball = new THREE.SphereGeometry(1, 14, 9), sides = fn => [-1, 1].flatMap(fn), BONE = fade(G.old, G.bone, 0.9, 1.9), BLACK = { a: '#2c2436', gloss: 0.6 };
const HIPS = [[0.17, 1.12, 0.62], [-0.17, 1.12, 0.62], [0.17, 1.12, -0.55], [-0.17, 1.12, -0.55]];

/* Hästarna och kusken tittar mot -z, åt samma håll som figuren springer */
const horse = () => { const back = curve([[0, 1.5, 0.75], [0, 1.44, 0.1], [0, 1.52, -0.5], [0, 1.95, -0.95], [0, 2.3, -1.15]], 13); return [[limb(back, 0.06, 6), BONE], ...back.map(([x, y, z]) => [lump([[x, y, z, 0.1], [x, y + 0.1, z + 0.02, 0.05]], { k: 0.05, detail: 2 }), BONE]), ...[-0.45, -0.25, -0.05, 0.15, 0.35].flatMap((z, i) => sides(a => [[limb(curve([[0, 1.46, z], [a * 0.27, 1.38, z + 0.03], [a * 0.27, 1.08, z], [a * 0.05, 0.94 + i * 0.02, z - 0.04]], 6), 0.034, 5), BONE]])), [lump([[-0.15, 1.2, 0.62, 0.13], [0.15, 1.2, 0.62, 0.13], [0, 1.35, 0.68, 0.12]], { k: 0.1, detail: 4 }), BONE], [lump([[-0.15, 1.18, -0.55, 0.11], [0.15, 1.18, -0.55, 0.11], [0, 1.05, -0.58, 0.1]], { k: 0.1, detail: 4 }), BONE],
  [lump([[0, 2.36, -1.22, 0.17], [0, 2.2, -1.46, 0.125], [0, 2.02, -1.7, 0.1]], { k: 0.12, detail: 6 }), BONE], [limb([[0, 2.16, -1.2], [0, 1.93, -1.45], [0, 1.86, -1.64]], [0.05, 0.06, 0.05], 6), BONE], ...Array.from({ length: 5 }, (_, i) => [rbox(0.1, 0.06, 0.03, 0.01), '#fff8e0', [0, 1.96 + i * 0.025, -1.68 + i * 0.05], [0.6, 0, 0], I, 1.1]), ...sides(a => [[ball, G.pit, [a * 0.11, 2.36, -1.34], O, [0.065, 0.075, 0.075]], [ball, '#ff4a1e', [a * 0.135, 2.35, -1.37], O, [0.034, 0.034, 0.034], 2.1], [ball, G.pit, [a * 0.05, 2.03, -1.78], O, [0.025, 0.045, 0.03]], [limb([[a * 0.08, 2.48, -1.14], [a * 0.12, 2.68, -1.1]], [0.05, 0.005], 5), BONE]]), ...Array.from({ length: 8 }, (_, i) => { const y = 1.6 + i * 0.11, z = -0.55 - i * 0.075; return [limb([[0, y, z], [0, y + 0.18, z + 0.2], [0.04 * (i % 2 ? 1 : -1), y + 0.02, z + 0.5]], [0.05, 0.04, 0.004], 5), '#5a4468']; }), ...[-0.06, 0, 0.06].map(x => [limb(curve([[0, 1.48, 0.78], [x, 1.42, 1.1], [x * 2, 1.05, 1.42]], 5), [0.05, 0.05, 0.045, 0.035, 0.02, 0.004], 5), '#5a4468']), [turned([[0.3, -0.05], [0.33, 0], [0.3, 0.05]], { sides: 14 }), '#7a1226', [0, 1.36, -0.68], [-1.1, 0, 0]]]; };
const wagon = () => [[rbox(1.9, 1.5, 3.1, 0.12), BLACK, [0, 1.75, 0]], [rbox(2.2, 0.16, 3.4, 0.06), BLACK, [0, 2.58, 0]], [rbox(2, 0.18, 3.2, 0.06), '#7a1226', [0, 1, 0]], ...sides(a => [...[-0.75, 0.75].flatMap(z => [[rbox(0.05, 1, 1.1, 0.02), '#a45cff', [a * 0.95, 1.85, z], O, I, 1.5], ...[-0.3, 0, 0.3].map(q => [limb([[a * 0.99, 1.36, z + q], [a * 0.99, 2.34, z + q]], 0.03, 5), G.iron])]), ...onto(lantern(), [a * 1.12, 2.1, -1.75], O, 1), ...[-1.5, 1.5].map(z => [limb([[a * 1, 2.6, z], [a * 1, 2.95, z], [a * 1.02, 3.2, z]], [0.1, 0.05, 0.005], 6), '#c9a24a']), [limb(curve([[a * 0.98, 2.62, -1.6], [a * 0.98, 2.78, 0], [a * 0.98, 2.62, 1.6]], 6), 0.045, 5), '#c9a24a']]),
  ...onto(coffin({ open: 0 }), [0, 2.86, 1.12], [-P / 2, 0, 0], 1), ...onto(skull({ few: true, glow: '#8dff4a' }), [0, 1.85, 1.62], O, 0.36), [rbox(1.5, 0.5, 0.7, 0.08), BLACK, [0, 1.45, -1.85]]];
const driver = () => [[lump([[0, 0.15, 0, 0.36], [0, 0.55, 0, 0.3], [0, 0.85, 0.03, 0.22]], { k: 0.2, detail: 6 }), '#33283f'], ...sides(a => [[limb([[a * 0.25, 0.68, 0], [a * 0.38, 0.4, -0.25], [a * 0.22, 0.42, -0.6]], [0.13, 0.12, 0.1], 7), '#33283f'], [ball, G.bone, [a * 0.22, 0.42, -0.66], O, [0.07, 0.07, 0.09]]])];
const hood = () => [[lump([[0, 0.12, 0.06, 0.28], [0, 0.3, 0.12, 0.2], [0, -0.08, 0.04, 0.24]], { k: 0.15, detail: 6 }), '#33283f'], [ball, G.pit, [0, 0.07, -0.14], O, [0.2, 0.23, 0.12]], ...onto(glare(0, 0, 0.09, 0.07, '#ffd23a', 0.45), [0, 0.1, -0.25], [0, P, 0])];

export const likvagn = { time: 10, make() {
  const root = new Group(), one = (parts, to) => { const m = new Mesh(build(parts, 'form'), matte); m.castShadow = true; to.add(m); return m; }, cart = new Group(), man = new Group(), head = new Group(); root.add(cart); one(wagon(), cart); cart.add(man); man.position.set(0, 1.72, -1.75); one(driver(), man); man.add(head); head.position.set(0, 1.08, 0); one(hood(), head);
  const wheels = many(build([[new THREE.TorusGeometry(0.62, 0.07, 7, 24), '#5b4468', O, [0, P / 2, 0]], ...spin(8, a => [[limb([[0, 0, 0], [0, Math.sin(a) * 0.6, Math.cos(a) * 0.6]], 0.035, 5), G.bone]]), [ball, '#c9a24a', O, O, [0.12, 0.13, 0.13]]], 'form'), 4, { shadow: false }), body = many(build(horse(), 'form'), 2, { shadow: false });
  const leg = many(build([[limb([[0, 0, 0], [0.01, -0.5, 0.06]], [0.06, 0.05], 6), G.bone], [ball, G.bone, [0.01, -0.52, 0.06], O, [0.075, 0.075, 0.075]], [limb([[0.01, -0.52, 0.06], [0, -0.95, -0.03]], [0.05, 0.045], 6), G.bone], [turned([[0.1, 0], [0.07, 0.14]], { sides: 9 }), '#3a3040', [0, -1.09, -0.05]]], 'form'), 8, { shadow: false }); wheels.count = 4; body.count = 2; leg.count = 8; root.add(wheels, body, leg);
  const o = new THREE.Object3D(), M = new THREE.Matrix4(), L = new THREE.Matrix4(); let X = 8, side = 1, dust = 0, hoof = -1, laughed = false;
  return { root, start(s) { side = s; X = 8.2 * s; hoof = -1; laughed = false; }, stop() { air.path.value.set(0, 0, 0, 0); }, play(t, dt, { loud, speed }) {
    // Bakifrån, i kapp, bredvid en stund och sedan rakt in i mörkret
    const z = 17 - 29 * smooth(0, 2.8, t) - 0.9 * t - 9 * Math.max(0, t - 6.6) ** 2, run = t * 12, y = groundAt(X, z), near = clamp(1 - Math.abs(z + 6) / 34, 0, 1);
    cart.position.set(X, y + 0.06 * Math.abs(Math.sin(run)), z + 2); cart.rotation.set(0.02 * Math.sin(run), 0, 0.035 * Math.sin(run * 0.5));
    [[-1, -1.2], [1, -1.2], [-1, 1.2], [1, 1.2]].forEach(([a, w], i) => { o.position.set(X + a * 1.08, y + 0.66, z + 2 + w); o.rotation.set(-t * (speed + 9) / 0.66 * 0.5, 0, 0); o.scale.setScalar(1); o.updateMatrix(); wheels.setMatrixAt(i, o.matrix); });
    for (let i = 0; i < 2; i++) { const beat = run + i * 0.6; o.position.set(X + (i ? 0.62 : -0.62), groundAt(X, z - 2.6) + 0.14 * Math.sin(beat), z - 2.6); o.rotation.set(0.07 * Math.cos(beat), 0, 0); o.updateMatrix(); M.copy(o.matrix); body.setMatrixAt(i, M); HIPS.forEach(([x, h, d], k) => { const front = k > 1, q = beat + (front ? 1.9 : 0) + (k % 2) * 0.4; L.makeRotationX(0.8 * Math.sin(q) + (front ? -0.2 : 0.15)); L.setPosition(x, h, d); leg.setMatrixAt(i * 4 + k, L.premultiply(M)); }); }
    for (const m of [wheels, body, leg]) m.instanceMatrix.needsUpdate = true;
    // Kusken vrider huvudet mot spelaren, längre än man borde kunna
    const stare = smooth(2.6, 3.8, t) * (1 - smooth(6.6, 7.4, t)); head.rotation.y = side * (2.1 * stare) + 0.1 * Math.sin(t * 3); head.rotation.z = -side * 0.22 * stare; man.rotation.x = 0.06 * Math.sin(run);
    air.path.value.set(X - 2, X + 2, z - 5, z + 5);
    if (dt && (dust -= dt) < 0) { dust = 0.05; if (z < 6 && z > -55) spray({ x: X, y: y + 0.2, z: z + 3.6, n: 1, shape: 'moln', color: ['#8a7f9a', '#5b5068'], area: 0.9, speed: 0.6, up: 0.7, size: [0.2, 0.7], life: 0.9, gravity: 0.2, alpha: 0.6 }); }
    const n = Math.floor(run / P * 2); if (loud && n !== hoof && near > 0.05) { hoof = n; sound.tone(n % 3 ? 230 : 180, { to: 95, len: 0.05, vol: 0.11 * near, type: 'triangle', pan: side * 0.4, room: 0.4 }); if (n % 8 === 0) sound.noise(0.3, 0.06 * near, 500, { room: 0.4 }); }
    if (loud && !laughed && t > 3.4) { laughed = true; [0, 0.2, 0.39, 0.57, 0.74].forEach((at, i) => sound.vocal('a', 118 - i * 6, { to: 94 - i * 6, len: 0.15, vol: 0.13, rough: 1, at, room: 0.8 })); }
  } };
} };
