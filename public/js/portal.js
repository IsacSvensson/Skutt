/* Portalerna på vägen: en ring i världens egen stil, en virvel i färg efter vad som väntar, och en sak i mitten som visar vad det är.
   Används av vägskälet och den hemliga porten, se scener/vagval.js. */
import { damp } from './util.js';
import { air, ball, build, env, Group, makeMatte, matte, Mesh, scene, THREE, worlds } from './world.js';
import { blade, curve, fade, limb, lump, onto, rbox, spin, turned } from './former.js';
import { BEND, makeEdge } from './grafik/yta.js';
import { spray } from './grafik/partiklar.js';
import { snapshot } from './grafik/foto.js';
import { ballGeo } from './jattebollar.js';
import { prizeParts } from './bonus.js';
import { findGeo } from './samling.js';
import { starShape } from './krafter.js';
import { amp, drum } from './musik.js';
import { cone, wheel } from './skate.js';
import { femur, hand, pumpkin, skull, tomb } from './gastar.js';
import { boardParts } from './bradan/foremal.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], R = 1.62, GOLD = '#ffc52e', RED = '#e8334a', path = Array.from({ length: 41 }, (_, i) => [Math.cos(i / 20 * P) * R, Math.sin(i / 20 * P) * R, 0]), cyl = new THREE.CylinderGeometry(1, 1, 1, 20);

/* ---------- Ringen ---------- */
const RINGS = {
  vinter: () => [[limb(path, path.map((_, i) => 0.2 + 0.05 * Math.sin(i * 1.7)), 10), fade('#79c2ee', '#f2fbff', -1.7, 1.7), O, O, I, 1.08], ...spin(11, (a, i) => [[turned([[0.13, 0], [0.16, 0.3], [0.001, 0.5 + 0.22 * (i % 3)]], { sides: 6 }), fade('#8fd0f4', '#ffffff', 0, 0.7), [Math.cos(a) * R, Math.sin(a) * R, 0], [0, 0, a - P / 2], I, 1.12]]), [starShape[0], GOLD, [0, R + 0.42, 0.1], O, [0.42, 0.42, 0.42], 1.3]],
  djungel: () => [...spin(17, (a, i) => [[rbox(0.6, 0.44, 0.52, 0.1), i % 3 ? '#cdbf95' : '#b3a378', [Math.cos(a) * R, Math.sin(a) * R, 0], [0, 0, a + P / 2 + 0.05 * Math.sin(i * 5)]]]), ...[0.25, 0.75, 1.25, 1.75].map(a => [cyl, GOLD, [Math.cos(a * P) * R, Math.sin(a * P) * R, 0.26], [P / 2, 0, 0], [0.17, 0.12, 0.17], 1.15]),
    ...[-0.5, -0.2, 0.12, 0.42].map((a, i) => [blade(0.85, 0.34, { segs: 4, lift: 0.5, bend: 0.8 }), i % 2 ? '#3f9a3c' : '#5cb848', [Math.sin(a) * R, Math.cos(a) * R + 0.16, 0.12], [0.5, a * 3, 0]]), [lump([[-0.3, 0, 0, 0.24], [0.1, 0.05, 0.05, 0.28], [0.42, 0, 0, 0.2]], { k: 0.2, detail: 4 }), '#6fa83e', [-1.2, -R + 0.35, 0.1]]],
  godis: () => [[new THREE.TorusGeometry(R, 0.32, 12, 52), '#dd9a4c'], [new THREE.TorusGeometry(R, 0.325, 12, 52), '#ff78ae', [0, 0, 0.075], O, [1, 1, 0.92]], ...spin(30, (a, i) => { const r = R + 0.17 * Math.sin(i * 2.4); return [[limb([[-0.07, 0, 0], [0.07, 0, 0]], 0.034, 6), ['#ffe04a', '#5ac8e0', '#ffffff', '#8a5ad0'][i % 4], [Math.cos(a) * r, Math.sin(a) * r, 0.36 - 0.55 * (r - R) ** 2], [0, 0, i * 1.7], I, 1.15]]; })],
  spel: () => Array.from({ length: 121 }, (_, i) => [i % 11 - 5, Math.floor(i / 11) - 5]).filter(([x, y]) => Math.abs(Math.hypot(x, y) * 0.42 - R - 0.06) < 0.22).map(([x, y]) => [rbox(0.41, 0.41, 0.46, 0.04), x === 0 || y === 0 ? GOLD : (x + y) % 2 ? '#7b4fd6' : '#ff8a2e', [x * 0.42, y * 0.42, 0], O, I, x === 0 || y === 0 ? 1.15 : 1.02]),
  musik: () => [[new THREE.TorusGeometry(R, 0.22, 12, 48), '#33313f'], ...spin(20, (a, i) => [[ball, [GOLD, '#ff6f9c', '#7fe6ff'][i % 3], [Math.cos(a) * R, Math.sin(a) * R, 0.2], O, [0.115, 0.115, 0.09], 1.9]]), ...[-1, 1].flatMap(s => onto(amp(0.95, 0.8), [s * 1.55, -R - 0.28, 0], [0, s * -0.2, 0]))],
  skate: () => [[new THREE.TorusGeometry(R, 0.3, 14, 52), { a: '#ff6a4d', gloss: 0.5 }], [new THREE.TorusGeometry(R, 0.305, 14, 52), '#fffaf2', [0, 0, 0.06], O, [1, 1, 0.5]], ...spin(12, (a, i) => onto(wheel(['#ffc62e', '#1fb8bd', '#7a56e8', '#ff5fa2'][i % 4], '#fffaf2', 1), [Math.cos(a) * R, Math.sin(a) * R, 0.24], [0, P / 2, 0], 0.24)), ...[-1, 1].flatMap(s => onto(cone(), [s * 1.75, -R - 0.34, 0.1], [0, s, 0], 1.05))],
  halloween: () => [[limb(path, path.map((_, i) => 0.17 + 0.05 * Math.sin(i * 2.3)), 9), fade('#2b222b', '#6a5868', -1.7, 1.7)], ...spin(12, (a, i) => onto(femur(), [Math.cos(a) * R, Math.sin(a) * R, 0.17], [0, 0, a + (i % 2 ? 0.35 : -0.35)], 0.82)), ...onto(skull({ few: true }), [0, R + 0.32, 0.16], O, 0.5), ...[-1, 1].flatMap(s => [...onto(pumpkin({ few: true }), [s * 1.55, -R - 0.02, 0.2], [0, s * -0.3, 0], 0.42), [limb(curve([[s * 0.32, R + 0.58, 0.05], [s * 0.7, R + 0.8, 0], [s * 0.78, R + 1.25, 0]], 6), [0.13, 0.12, 0.1, 0.085, 0.06, 0.035, 0.006], 8), '#5b4468']])],
};

/* ---------- Saken i mitten, ungefär 1,6 meter stor ---------- */
const ski = s => onto([[rbox(0.23, 1.5, 0.07, 0.03), RED], [limb([[0, 0.74, 0], [0, 0.94, 0.05], [0, 1.05, 0.17]], [0.1, 0.09, 0.05], 6), '#ffffff', O, O, [1.05, 1, 0.5]], [rbox(0.23, 0.2, 0.08, 0.02), '#ffffff', [0, 0.34, 0]], [rbox(0.19, 0.42, 0.14, 0.04), '#27314d', [0, -0.12, 0.05]]], [0, -0.1, s * 0.05], [0, 0, s * 0.62]);
const OWN = {
  vinter: () => [...ski(-1), ...ski(1)],
  djungel: () => [[limb(curve([[-0.55, 1, 0], [-0.4, 0.45, 0.05], [0.12, 0.1, 0.02], [0.1, -0.4, 0], [-0.1, -0.75, 0]], 24), 0.075, 8), '#4c9a34'], [lump([[-0.1, -0.82, 0, 0.17]], { k: 0.1, detail: 4 }), '#6bbd45'], ...[[-0.45, 0.6, 1], [0.02, 0.2, -1], [0.14, -0.18, 1]].map(([x, y, s]) => [blade(0.6, 0.3, { segs: 4, lift: 0.2, bend: 0.6 }), '#7ed04f', [x, y, 0], [0.9, s * P / 2, 0]])],
  godis: () => [[turned([[0.001, -0.62], [0.74, -0.62, 0.1], [0.78, -0.45, 0.12], [0.6, 0.2, 0.12], [0.42, 0.42, 0.06], [0.001, 0.48]], { sides: 48, lobes: 8 }), fade('#1fae58', '#8ff08a', -0.6, 0.5), O, O, I, 1.12], [lump([[0, 0.5, 0, 0.24], [0.02, 0.7, 0, 0.13]], { k: 0.12, detail: 5 }), '#ffffff'], [ball, RED, [0.02, 0.9, 0], O, [0.14, 0.14, 0.14], 1.1], ...[-1, 1].flatMap(s => [[ball, '#22212e', [s * 0.2, -0.08, 0.63], O, [0.09, 0.13, 0.05]], [ball, '#ffffff', [s * 0.2 - 0.03, -0.03, 0.68], O, [0.03, 0.04, 0.02], 1.3]]), [limb([[-0.14, -0.27, 0.68], [0, -0.33, 0.7], [0.14, -0.27, 0.68]], 0.025, 6), '#22212e']],
  musik: () => [...onto(drum('#d4213d', '#f2b32c', 1.1), [0, -0.1, 0], [0, 0, P / 2], 0.72), ...[-1, 1].flatMap(s => [[limb([[s * 0.95, 0.85, 0.2], [s * 0.12, 0.42, 0.1]], 0.05, 7), '#e6b878'], [ball, '#fff4dc', [s * 0.1, 0.42, 0.1], O, [0.1, 0.09, 0.09]]])],
  // Brädan på väg upp ur en ramp
  skate: () => [...onto(boardParts({ wheels: '#1fb8bd' }), [0.06, 0.24, 0], [P / 2 - 0.2, 0.2, -0.62], 1.25), [limb([[-0.95, -0.95, 0], [-0.2, -0.85, 0], [0.45, -0.5, 0], [0.8, 0, 0]], [0.12, 0.13, 0.13, 0.13], 8), { a: '#ff6a4d', gloss: 0.5 }]],
  halloween: () => [...onto(tomb(0), [0, -0.85, 0], O, 1.25), ...onto(hand(), [0.62, -0.88, 0.2], [0, -0.3, -0.25], 0.75)],
};
/* what = scenens namn, se scener.js */
const geos = {}, geoOf = (key, make) => (geos[key] ??= make());
const thingGeo = (what, name) => geoOf(what + name, () => (what === 'jakt' ? ballGeo(name) : what === 'bonus' ? build(prizeParts(name), 'ingen', 0.7) : name === 'spel' ? findGeo('kontroll') : build(OWN[name](), 'form', 0.6)));
const SIZE = { jakt: 0.72, bonus: 1.35, egen: { vinter: 0.95, djungel: 1, godis: 1, spel: 1.7, musik: 1, skate: 0.95, halloween: 1 } }, COLORS = { bonus: ['#c2410c', '#ffb52e', '#fff6cf'], jakt: ['#a30d3a', '#ff6a2e', '#ffeec0'], egen: ['#0b48c4', '#24c8f5', '#eaffff'], hemlig: ['#4a16c8', '#ff5fd0', '#fff0ff'] }, edge = makeEdge();
export const portalColor = what => COLORS[what][1];
function makeThing(what, name, material) { const g = new Group(), s = SIZE[what]; g.add(new Mesh(thingGeo(what, name), material)); if (what === 'egen' && name === 'djungel') { const m = new Mesh(worlds.djungel.extra.monkey, material); m.position.set(0.32, -0.42, 0.18); m.rotation.y = -0.5; m.scale.setScalar(0.95); g.add(m); } g.scale.setScalar(s[name] ?? s); return g; }
const cards = {};
/* En liten bild av vad som väntar, till korten i HUD:en */
export const portalImage = what => (cards[what + env.name] ??= (() => { const t = makeThing(what, env.name, makeMatte({ gloss: 0.4 })); t.rotation.set(0.1, -0.3, 0); return snapshot(t, 220); })());

/* ---------- Virveln ---------- */
const plate = new THREE.CircleGeometry(R - 0.06, 48);
const makeSwirl = what => new THREE.ShaderMaterial({ uniforms: { uBend: air.bend, uTime: air.time, uA: { value: new THREE.Color(COLORS[what][0]) }, uB: { value: new THREE.Color(COLORS[what][1]) }, uC: { value: new THREE.Color(COLORS[what][2]) } },
  vertexShader: `uniform vec2 uBend; varying vec2 vAt; void main() { vAt = position.xy / ${(R - 0.06).toFixed(2)}; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); ${BEND} gl_Position = projectionMatrix * mvPosition; }`,
  fragmentShader: `uniform float uTime; uniform vec3 uA, uB, uC; varying vec2 vAt;
    void main() { float r = length(vAt), a = atan(vAt.y, vAt.x), turn = a * 3. + 7. * log(r + .12) + uTime * 5., wide = smoothstep(-.25, .75, sin(turn)), thin = smoothstep(.72, 1., sin(turn * 1. + 1.1 + .6 * sin(a * 2. + uTime))), core = smoothstep(.5, 0., r), rim = smoothstep(.72, 1., r);
      vec3 c = mix(uA, uB, wide * (1. - .35 * r)); c = mix(c, uC, clamp(thin * .8 * (1. - core) + rim * .35, 0., 1.)); c = mix(c, uA * .55, core * .8); gl_FragColor = vec4(c, .16 + .3 * thin * (1. - core) + .35 * rim);
      #include <colorspace_fragment>
    }` });
const swirls = {}, made = {}; let shown = [];

/* Ställer upp portalerna. list = scenernas namn från vänster till höger. secret = en enda stor port som leder till något hemligt. */
export function showPortals(list, z, secret = false) {
  hidePortals();
  shown = list.map((what, i) => {
    const key = env.name + i, p = made[key] ??= (() => { const root = new Group(), ring = new Mesh(geoOf('ring' + env.name, () => build(RINGS[env.name](), 'form', 0.35)), matte), hole = new Mesh(plate); ring.castShadow = true; hole.position.z = -0.02; root.add(ring, hole); scene.add(root); return { root, ring, hole, things: {} }; })();
    for (const k in p.things) p.things[k].visible = false; const thing = p.things[what] ??= (() => { const t = makeThing(what, env.name, matte); for (const m of [...t.children]) { m.castShadow = true; const rim = new Mesh(m.geometry, edge); rim.position.copy(m.position); rim.quaternion.copy(m.quaternion); rim.scale.copy(m.scale); t.add(rim); } p.root.add(t); return t; })(); thing.visible = true;
    p.hole.material = swirls[secret ? 'hemlig' : what] ??= makeSwirl(secret ? 'hemlig' : what); p.root.visible = true;
    return Object.assign(p, { what: secret ? 'hemlig' : what, thing, full: (secret ? 1.42 : 1.06), x: list.length > 1 ? (i ? 2.15 : -2.15) : 0, t: -0.12 * i, size: 0, near: 1 });
  });
  drawPortals(0, z, null);
}
export function hidePortals() { for (const p of shown) p.root.visible = false; shown = []; }

/* Bygger världens portaler och korten till dem i förväg, och svarar med det som ska synas */
export function warmPortals() { const roots = new Set(); for (const list of [['bonus', 'jakt'], ['jakt', 'egen'], ['egen', 'bonus']]) { showPortals(list, 60); for (const p of shown) roots.add(p.root); } hidePortals(); return [...roots]; }

/* pick = den port man är på väg mot, eller null */
let spark = 0;
export function drawPortals(dt, z, pick) {
  const time = air.time.value, blink = (spark -= dt) < 0; if (blink) spark = 0.045;
  shown.forEach((p, i) => {
    p.t += dt; const up = Math.min(1, Math.max(0, p.t / 0.55)), grow = up < 1 ? up * (1 + 0.9 * Math.sin(up * P) * (1 - up)) : 1; p.near += ((pick === null ? 1 : pick === i ? 1.09 : 0.86) - p.near) * damp(9, dt);
    const s = Math.max(0.001, grow * p.near * p.full), y = 1.9 * p.full; p.root.position.set(p.x, y * Math.min(1, 0.4 + 0.6 * grow), z); p.root.scale.setScalar(s); p.root.rotation.z = 0.6 * (1 - up);
    p.thing.position.set(0, 0.06 * Math.sin(time * 3 + i), 0.5); p.thing.rotation.y = 0.45 * Math.sin(time * 1.7 + i * 2);
    if (blink && up === 1 && z < -3) { const a = Math.random() * P * 2, r = R * s; spray({ x: p.x + Math.cos(a) * r, y: y + Math.sin(a) * r, z: z + 0.3, n: 1, shape: ['blink', 'stjarna'], color: COLORS[p.what], area: 0.1, speed: 0.2, dir: [-Math.cos(a) * 2.2, -Math.sin(a) * 2.2, 0.6], size: [0.3, 0.05], life: 0.65, gravity: 0, glow: true }); }
  });
}
