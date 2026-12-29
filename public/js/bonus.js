/* Bonusbanorna på skärmen: stjärnregn, skattkammare, godisregn, myntregn och så vidare. Reglerna finns i Bonus i rules.js.
   Allt som ska samlas faller ned från himlen, och portar växer upp längs banan. */
import { mix, smooth, calmMotion } from './util.js';
import { env, THREE, Mesh, Group, scene, build, matte } from './world.js';
import { lump, limb, rbox, turned, swirlBall, striped, fade, spin, curve, onto } from './former.js';
import { many } from './grafik/mangd.js';
import { starShape } from './krafter.js';
import { amp, drum, guitar, note, plectrum, vinyl } from './musik.js';
import { boombox, cone, wheel } from './skate.js';
import { bat, pumpkin, skull } from './gastar.js';
import { boardParts } from './bradan/foremal.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], ball = new THREE.SphereGeometry(1, 16, 10), disc = new THREE.CylinderGeometry(1, 1, 1, 22), gem = new THREE.OctahedronGeometry(1, 0), box = new THREE.BoxGeometry(1, 1, 1), star = starShape[0];
const GOLD = '#ffc52e', LIGHT = '#ffe88a', rnd = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v); };
const coin = (p = O, r = O, s = 1) => { const q = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(s, s, s)), at = (g, c, pos, rot, sc, glow) => [g.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...sc))).applyMatrix4(q), c, O, O, I, glow];
  return [at(disc, GOLD, O, [P / 2, 0, 0], [0.4, 0.12, 0.4], 1.12), at(disc, LIGHT, O, [P / 2, 0, 0], [0.29, 0.15, 0.29], 1.15), at(star, GOLD, O, O, [0.17, 0.17, 0.42], 1.1)]; };
const heart = [[lump([[-0.24, 0.16, 0, 0.3], [0.24, 0.16, 0, 0.3], [0, -0.12, 0, 0.26], [0, -0.36, 0, 0.12]], { k: 0.22, detail: 8 }), '#ff3b52', O, O, [1.5, 1.5, 1.1], 1.2], [ball, '#ffd0d6', [-0.42, 0.42, 0.34], O, [0.12, 0.09, 0.05], 1.2]];
/* Högar vid sidan av banan */
const pile = (n, make) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, r = 0.95 * Math.sqrt(i / n); return make([Math.cos(a) * r, 0.12 + 0.75 * (1 - r) * rnd(i, 2) + 0.35 * (1 - r), Math.sin(a) * r], [rnd(i) * 3, rnd(i, 3) * 6, rnd(i, 4) * 3], i); }).flat();
const ARC = curve([[-4.7, 0, 0], [-4.3, 3.2, 0], [-2.4, 5.6, 0], [0, 6.3, 0], [2.4, 5.6, 0], [4.3, 3.2, 0], [4.7, 0, 0]], 40), on = t => ARC[Math.round(t * 40)];

/* En platt figur av punkter, med rundad kant */
const flat = points => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }).translate(0, 0, -0.06);

/* item = det vanliga, extra = det man hoppar efter eller tar med handen, gate = porten, heap = högen bredvid */
const LOOK = {
  vinter: { tint: ['#ffffff'], extra: ['#8fe3ff', '#c9b8ff', '#ffffff'],
    item: () => [[star, GOLD, O, O, [0.44, 0.44, 0.44], 1.9]],
    big: () => [...[0, 1, 2].flatMap(i => [[rbox(0.1, 1.1, 0.1, 0.04), '#ffffff', O, [0, 0, i * P / 3], I, 1.15], ...[-1, 1].flatMap(s => [-1, 1].map(t => [rbox(0.07, 0.26, 0.08, 0.03), '#ffffff', [-Math.sin(i * P / 3) * 0.36 * s + Math.cos(i * P / 3) * 0.09 * t, Math.cos(i * P / 3) * 0.36 * s + Math.sin(i * P / 3) * 0.09 * t, 0], [0, 0, i * P / 3 - t * s * 0.9], I, 1.15]))]), [gem, '#ffffff', O, O, [0.2, 0.2, 0.14], 1.2]],
    gate: () => [[limb(ARC, ARC.map((_, i) => 0.24 + 0.05 * Math.sin(i * 1.7)), 10), fade('#7cc4ee', '#e9f8ff', 0, 6), O, O, I, 1.08], [star, GOLD, [0, 6.75, 0], O, [0.85, 0.85, 0.85], 1.25], ...[0.12, 0.22, 0.32, 0.42, 0.58, 0.68, 0.78, 0.88].map((t, i) => [star, i % 2 ? '#fff3c4' : GOLD, [on(t)[0] * 0.93, on(t)[1] * 0.93, 0.28], [0, 0, i], [0.24, 0.24, 0.24], 1.25])],
    heap: () => [...[[0, 0, 1.5, 0], [0.5, 0.2, 1, -0.35], [-0.5, 0.1, 1.15, 0.35], [0.1, 0.5, 0.8, 0.1], [-0.2, -0.5, 0.7, -0.15]].map(([x, z, h, r]) => [turned([[0.24, 0], [0.3, 0.6], [0.001, 1.1]], { sides: 6 }), fade('#6fbbe8', '#eafaff', 0, 1.3), [x, 0, z], [0, 0, r], [1, h, 1], 1.1]), ...[[0.9, 0.3, 0.3], [-0.85, 0.25, 0.4]].map(p => [star, GOLD, p, [0, 0.4, 0.3], [0.28, 0.28, 0.28], 1.2])] },
  djungel: { tint: ['#ffffff'], extra: ['#ff4b5f', '#3fd98a', '#4aa8ff', '#c77dff'],
    item: () => coin(),
    big: () => [[gem, '#ffffff', O, O, [0.42, 0.55, 0.42], 1.15], [gem, '#ffffff', O, [0, P / 4, 0], [0.42, 0.4, 0.42], 1.05]],
    gate: () => [...[-1, 1].flatMap(s => [[turned([[0.75, 0], [0.75, 0.35], [0.5, 0.45], [0.46, 4.3], [0.72, 4.5], [0.72, 4.8]], { sides: 12 }), fade('#8f7a52', '#e3d3a4', 0, 4.8), [s * 4.6, 0, 0]], ...[0.9, 2.3, 3.8].map(y => [disc, GOLD, [s * 4.6, y, 0], O, [0.56, 0.2, 0.56], 1.12]), [gem, s > 0 ? '#ff4b5f' : '#3fd98a', [s * 4.6, 3, 0.5], O, [0.24, 0.32, 0.18], 1.3]]),
      [rbox(11, 0.75, 1.1, 0.1), '#d8c796', [0, 5.15, 0]], [rbox(9.4, 0.5, 0.9, 0.08), GOLD, [0, 5.75, 0], O, I, 1.08], [disc, GOLD, [0, 5.75, 0.5], [P / 2, 0, 0], [0.95, 0.2, 0.95], 1.15], [ball, LIGHT, [0, 5.75, 0.6], O, [0.5, 0.5, 0.18], 1.2], ...spin(10, a => [[turned([[0.14, 0], [0.001, 0.42]], { sides: 5 }), GOLD, [Math.cos(a) * 0.95, 5.75 + Math.sin(a) * 0.95, 0.5], [0, 0, a - P / 2], I, 1.15]])],
    heap: () => [...pile(24, (p, r) => coin(p, r, 0.62)), [rbox(1.15, 0.62, 0.75, 0.08), '#8a5a2c', [0, 0.55, -0.35]], [rbox(1.2, 0.12, 0.8, 0.04), GOLD, [0, 0.6, -0.35], O, I, 1.1], [rbox(1.15, 0.7, 0.18, 0.08), '#9c6833', [0, 1.1, -0.78], [-0.35, 0, 0]], [gem, '#ff4b5f', [0.35, 0.98, -0.2], [0.4, 0, 0.3], [0.2, 0.26, 0.2], 1.25], [gem, '#4aa8ff', [-0.3, 1, -0.3], [0, 0.4, 0.5], [0.2, 0.26, 0.2], 1.25]] },
  godis: { tint: ['#ff6fa5', '#ffd23f', '#6fd0ff', '#8be36b', '#c79bff'], extra: ['#ffffff'],
    item: () => [[ball, '#ffffff', O, O, [0.3, 0.25, 0.25], 1.12], ...[-1, 1].map(s => [turned([[0.05, 0], [0.24, 0.28], [0.2, 0.3]], { sides: 10, lobes: 5 }), '#ffffff', [s * 0.27, 0, 0], [0, 0, -s * P / 2], I, 1.15]), ...[-0.1, 0.1].map(x => [disc, '#ffffff', [x, 0, 0], [0, 0, P / 2], [0.262, 0.05, 0.262], 1.5])],
    big: () => [[swirlBall(0.5, { flat: 0.4, n: 10, twist: 0.35, pairs: 4, sides: 18 }), striped('#ff4f93', '#ffffff'), O, O, I, 1.1], [limb([[0, -0.4, 0], [0, -1.1, 0]], 0.05, 7), '#ffffff']],
    gate: () => [...['#ff6b7f', '#ffb347', '#ffe45e', '#7fdc7a', '#6cc5ff', '#b99cff'].map((c, i) => [new THREE.TorusGeometry(5.6 - i * 0.26, 0.15, 8, 40, P), c, [0, 0.4, 0], O, [1, 1.12, 1], 1.1]), ...[-1, 1].map(s => [lump([[0, 0.4, 0, 0.8], [0.7, 0.3, 0.1, 0.6], [-0.7, 0.3, 0, 0.6], [0.1, 0.9, 0, 0.55]], { k: 0.4, detail: 6 }), fade('#ffd3e6', '#ffffff', 0, 1.3), [s * 4.95, 0, 0], O, I, 1.08])],
    heap: () => pile(16, (p, r, i) => [[ball, ['#ff6fa5', '#ffd23f', '#6fd0ff', '#8be36b', '#c79bff'][i % 5], p, r, [0.27, 0.22, 0.22], 1.1], ...(i % 3 ? [] : [[limb([[0, 0, 0], [0, 0.8, 0]], 0.04, 6), '#ffffff', p, [0.2, 0, 0.3]], [swirlBall(0.32, { flat: 0.4, n: 8, twist: 0.35, pairs: 3, sides: 14 }), striped('#ff4f93', '#ffffff'), [p[0] - 0.24, p[1] + 0.85, p[2] + 0.1]]])]) },
  spel: { tint: ['#ffffff'], extra: ['#5ff0ff', '#ff7ad1', '#9dff6b'],
    item: () => [[box, GOLD, O, O, [0.42, 0.78, 0.16], 1.12], [box, GOLD, O, O, [0.62, 0.56, 0.16], 1.12], [box, LIGHT, O, O, [0.3, 0.5, 0.2], 1.2], [box, '#e09a12', O, O, [0.1, 0.36, 0.22], 1.1]],
    big: () => [[0, 0.45, 0.2], [0, 0.27, 0.6], [0, 0.05, 0.98], [0, -0.17, 0.6], [0, -0.38, 0.22]].map(([x, y, w], i) => [box, '#ffffff', [x, y, 0], O, [w, 0.21, 0.24], 1.05 + 0.08 * (i === 1)]),
    gate: () => [...[-1, 1].flatMap(s => Array.from({ length: 6 }, (_, i) => [rbox(0.96, 0.96, 0.96, 0.06), ['#7b4fd6', '#5a35b0'][i % 2], [s * 4.7, 0.5 + i, 0]])), ...Array.from({ length: 9 }, (_, i) => [rbox(0.98, 0.98, 0.98, 0.06), i % 2 ? '#ff8a2e' : GOLD, [i - 4, 6.1, 0], O, I, 1.08]), ...[0, 2, 4, 6, 8].map(i => [star, '#ffffff', [i - 4, 6.1, 0.5], O, [0.27, 0.27, 0.2], 1.25]), ...[-1, 1].flatMap(s => [0, 1, 2].map(i => [box, '#5ff0ff', [s * 4.7, 1 + i * 2, 0.5], O, [0.5, 0.14, 0.06], 1.5]))],
    heap: () => [...[[0, 0, 5], [0.62, 0.25, 3], [-0.6, 0.15, 4], [0.1, 0.65, 2]].flatMap(([x, z, n]) => Array.from({ length: n }, (_, i) => [disc, i % 2 ? GOLD : LIGHT, [x + 0.04 * Math.sin(i * 3), 0.1 + i * 0.2, z], O, [0.3, 0.18, 0.3], 1.12])), [rbox(0.7, 0.7, 0.7, 0.05), '#7b4fd6', [-0.2, 0.36, -0.75], [0, 0.4, 0]], [star, '#ffffff', [-0.07, 0.38, -0.4], [0, 0.4, 0], [0.2, 0.2, 0.16], 1.25]] },
  musik: { tint: ['#ffc52e', '#ffffff', '#ff8fb4', '#7fe6ff'], extra: ['#ff4b6a', '#3fd0c0', '#ffc52e', '#a98cff'],
    item: () => onto(note('#ffffff', 1.7), O, O, 0.84), big: () => plectrum('#ffffff'),
    gate: () => [...[-1, 1].flatMap(s => [...[0, 1, 2, 3].flatMap(i => onto(amp(1.7, 1.35, i % 2 ? '#d4213d' : '#33313f', i % 2 ? '#f7ecd4' : '#cdb489'), [s * 4.8, i * 1.35, 0])), ...onto(guitar(s > 0 ? '#1fa5a0' : '#ff7a2e'), [s * 3.75, 6.2, 0.45], [0, 0, s * 0.95], 1.05)]), [rbox(11.4, 0.5, 0.7, 0.12), '#33313f', [0, 5.65, 0]], ...Array.from({ length: 13 }, (_, i) => [ball, ['#ffc52e', '#ff6f9c', '#7fe6ff'][i % 3], [-5.1 + i * 0.85, 5.62, 0.42], O, [0.15, 0.15, 0.1], 1.8]), ...onto(vinyl('#d4213d'), [0, 6.7, 0.1], O, 0.95)],
    heap: () => [...onto(amp(1.3, 1.05), [0, 0, -0.5]), ...onto(drum('#d4213d', '#f2b32c', 1), [0.1, 1.55, -0.5], [0, 0.3, P / 2], 0.46), ...[['#ff6f9c', -0.75, 0.35], ['#1fa5a0', 0.2, 0.55], ['#ffc52e', 0.95, 0.2]].flatMap(([k, x, z]) => onto(vinyl(k), [x, 0.44, z], [-0.35, -x * 0.4, 0], 0.5))] },
  skate: { tint: ['#ff6a4d', '#ffc62e', '#1fb8bd', '#a98cff', '#ff7ab8'], extra: ['#ffc62e', '#ff6a4d', '#5fe0d8', '#ff8fc4'],
    item: () => onto(wheel('#ffffff', '#fffaf2', 1.1, true), O, [0, P / 2 - 0.35, 0], 0.4),
    // En blixt, som ett klistermärke
    big: () => [[flat([[0.1, 0.62], [-0.42, -0.08], [-0.02, -0.08], [-0.14, -0.62], [0.42, 0.12], [0.04, 0.12]]), '#ffffff', O, O, I, 1.2]],
    gate: () => [...[-1, 1].flatMap(s => [...onto(wheel(s > 0 ? '#ff6a4d' : '#1fb8bd', '#ffffff', 1.2), [s * 4.8, 0.95, 0], [0, 0, P / 2], 0.95).slice(0, 2), ...[0, 1, 2, 3].flatMap(i => onto(wheel(['#ffc62e', '#ff5fa2', '#1fb8bd', '#7a56e8'][(i + (s > 0 ? 2 : 0)) % 4], '#ffffff', 1.3, true), [s * 4.8, 0.62 + i * 1.22, 0], [0, 0, P / 2], 0.9)), ...onto(cone(), [s * 4.8, 5.3, 0], O, 1.5)]), ...onto(boardParts({ art: ['#ff6a4d', '#ffc62e', '#1fb8bd'], wheels: '#ff5fa2' }), [0, 6.1, 0], [-P / 2 - 0.12, P / 2, 0], 5.6), ...Array.from({ length: 11 }, (_, i) => [ball, ['#ffc62e', '#ff7ab8', '#5fe0d8'][i % 3], [-4 + i * 0.8, 4.95 - 0.35 * Math.cos((i - 5) / 5 * P / 2), 0.5], O, [0.15, 0.17, 0.15], 1.8])],
    heap: () => [...onto(boombox('#7a56e8'), [0, 0, -0.55], [0, 0.15, 0], 0.72), ...pile(13, (p, r, i) => onto(wheel(['#ff6a4d', '#ffc62e', '#1fb8bd', '#7a56e8', '#ff5fa2'][i % 5], '#ffffff', 1.1, true), [p[0] * 1.2, p[1] + 0.1, p[2] + 0.35], r, 0.3)), ...onto(cone(), [0.95, 0, 0.35], [0, 0.4, 0.1], 0.85)] },
  halloween: { tint: ['#ffffff'], extra: ['#8dff4a', '#c79bff', '#ff8a4a', '#ffffff'],
    item: () => onto(pumpkin({ few: true, skin: ['#d2500f', '#ff9a30'] }), O, O, 0.36),
    big: () => onto(skull({ few: true, glow: '#ffffff' }), O, O, 0.46),
    gate: () => [[limb(ARC, ARC.map((_, i) => 0.3 + 0.07 * Math.sin(i * 1.9)), 9), fade('#33282f', '#75627a', 0, 6)], ...[0.06, 0.16, 0.27, 0.38, 0.62, 0.73, 0.84, 0.94].flatMap((t, i) => { const [x, y] = on(t), out = i < 4 ? -1 : 1; return [[limb(curve([[x, y, 0], [x + out * 0.6, y + 0.45, 0.2], [x + out * 0.75, y + 1.15, 0.05]], 5), [0.16, 0.13, 0.1, 0.075, 0.05, 0.008], 6), '#6a5868'], ...onto(i % 2 ? skull({ few: true, glow: '#8dff4a' }) : pumpkin({ few: true, mood: i % 4 ? 1 : 0 }), [x * 0.94, y * 0.96, 0.4], [0, -x * 0.08, 0], 0.4)]; }), ...onto(bat({ up: 0.25 }), [0, 6.9, 0.1], O, 2.2)],
    heap: () => [...[[0, 0.5, -0.1, 0.62, 0], [-0.85, 0.34, 0.3, 0.42, 1], [0.85, 0.38, 0.2, 0.47, 0], [0.1, 1.3, -0.15, 0.42, 1], [0.35, 0.24, 0.75, 0.3, 0]].flatMap(([x, y, z, r, mood]) => onto(pumpkin({ few: true, mood }), [x, y, z], [0, x * 0.4, 0.06 * x], r)), ...onto(skull({ few: true }), [-0.4, 0.22, 0.8], [0, -0.3, 0.15], 0.24)] },
};

/* Det som visar bonusbanan i ett vägskäl */
export const prizeParts = name => (name === 'djungel' ? coin(O, O, 1.3) : name === 'godis' ? LOOK.godis.big() : LOOK[name].item().map(([g, c, ...rest]) => [g, name === 'musik' || (name === 'skate' && c.a === '#ffffff') ? GOLD : c, ...rest]));

const MAX = 90, RAIN = 60, GATES = 5, APART = 17, made = {}, o = new THREE.Object3D(), paint = new THREE.Color();
function make(name) {
  const L = LOOK[name], root = new Group(), lots = (parts, n) => { const m = many(build(parts, 'ingen'), n, { shadow: false }); m.count = n; root.add(m); return m; }, one = (parts, to = root) => { const m = new Mesh(build(parts, 'ingen'), matte); m.castShadow = true; to.add(m); return m; };
  const gate = build(L.gate(), 'mark'), heap = build(L.heap(), 'mark');
  const gates = Array.from({ length: GATES }, () => { const g = new Group(), a = new Mesh(gate, matte), side = [-1, 1].map(s => { const h = new Mesh(heap, matte); h.position.set(s * 5, 0, APART / 2); h.rotation.y = s * -0.5; h.scale.setScalar(1.25); g.add(h); return h; }); a.castShadow = true; g.add(a); root.add(g); return { g, a, side }; });
  const rain = lots(L.item(), RAIN); for (let i = 0; i < RAIN; i++) rain.setColorAt(i, paint.set(L.tint[i % L.tint.length]));
  scene.add(root); return { root, L, gates, rain, item: lots(L.item(), MAX), big: lots(L.big(), 30), heart: one(heart), drops: Array.from({ length: RAIN }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (4.6 + rnd(i) * 11), y: rnd(i, 2) * 15, z: -52 * rnd(i, 3) })) };
}
let shown = null, clock = 0;
/* Bygger världens bonusbana i förväg och svarar med det som ska synas */
export function warmBonus(name) { if (!made[name]) { made[name] = make(name); made[name].root.visible = false; } return made[name].root; }
export function hideBonus() { if (shown) shown.root.visible = false; shown = null; }
/* speed och wait anger hur långt bort den första porten står */
export function showBonus(speed, wait) {
  hideBonus(); warmBonus(env.name); shown = made[env.name]; shown.root.visible = true; clock = 0;
  shown.gates.forEach((q, i) => { q.g.position.z = -speed * wait - 6 - i * APART; q.g.visible = true; });
}
export function drawBonus(dt, game, player, dist) {
  const w = shown, f = game.bonus; if (!w) return; clock += dt; const over = !f || f.state === 'ut', { L } = w;
  let left = 0;
  for (const q of w.gates) {
    q.g.position.z += dist; if (q.g.position.z > 9 && !over) q.g.position.z -= GATES * APART;
    const up = smooth(74, 52, -q.g.position.z); q.g.visible = q.g.position.z < 9 && up > 0.01; q.g.scale.set(1, Math.max(0.01, up), 1); if (q.g.visible) left++;
    q.side.forEach(h => { h.visible = q.g.position.z + h.position.z < 7; });
  }
  // Regnet vid sidan av banan
  const rain = calmMotion.matches ? 0 : over ? 0 : RAIN; w.rain.count = rain;
  for (let i = 0; i < rain; i++) { const d = w.drops[i]; d.y -= dt * (3.4 + (i % 5) * 0.5); d.z += dist; if (d.y < 0) d.y += 15; if (d.z > 5) d.z -= 57; o.position.set(d.x, d.y, d.z); o.rotation.set(clock * 1.5 + i, clock * 2 + i, i); o.scale.setScalar(0.8); o.updateMatrix(); w.rain.setMatrixAt(i, o.matrix); }
  w.rain.instanceMatrix.needsUpdate = true;
  // Det som ska samlas
  let a = 0, b = 0; w.heart.visible = false;
  for (const it of f?.items ?? []) {
    if (it.z > 4 || (it.taken !== undefined && it.taken >= 1)) continue; const eta = -it.z / game.speed; if (eta > 4.2) continue;
    const fall = smooth(2.4, 4.2, eta), t = it.taken === undefined ? 0 : it.taken = Math.min(1, it.taken + dt / 0.22), s = (1 - 0.85 * t) * smooth(4.2, 3.7, eta);
    o.position.set(mix(it.x, player.x, t), mix(it.y + fall * fall * 15, player.y + 1.7, t), mix(it.z, 0, t)); o.rotation.set(0, clock * 3 + it.n * 0.35, 0); if (it.kind === 'hjarta') o.rotation.y = Math.sin(clock * 3) * 0.6;
    o.scale.setScalar(Math.max(0.001, s * (it.kind === 'hjarta' ? 1 + 0.08 * Math.sin(clock * 8) : 1)));
    if (it.kind === 'hjarta') { w.heart.visible = true; w.heart.position.copy(o.position); w.heart.rotation.copy(o.rotation); w.heart.scale.copy(o.scale); continue; }
    o.updateMatrix(); const big = it.kind !== 'rad' && b < 30, m = big ? w.big : w.item, i = big ? b++ : a++; if (i >= MAX) continue; m.setMatrixAt(i, o.matrix); const list = big ? L.extra : L.tint; m.setColorAt(i, paint.set(list[(big ? it.g : it.n) % list.length]));
  }
  w.item.count = a; w.big.count = b; for (const m of [w.item, w.big]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  if (!f && !left) hideBonus();
}
