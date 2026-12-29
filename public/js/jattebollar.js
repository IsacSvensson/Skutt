/* Den stora bollen ser olika ut i varje värld: snöboll, stenbumling, karamell, meteor eller diskokula. Den används av superkraften och i bosskampens final.
   Alla är ungefär en meter i radie och gjorda för att rulla, så de får ingen fast skugga undertill. */
import { THREE, build, ball } from './grafik/bygg.js';
import { clamp } from './util.js';
import { blade, limb, lump, onto, spin, striped, swirlBall, turned } from './former.js';
import { meteorParts } from './tvspel.js';
import { mirrorBall } from './musik.js';
import { treads, wheel } from './skate.js';
import { pumpkin } from './gastar.js';

const { sin, cos, hypot, sqrt } = Math, UP = new THREE.Vector3(0, 1, 0);
/* n punkter jämnt utspridda över en kula med radien r */
const spread = (n, r) => Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996, q = sqrt(1 - y * y); return [cos(a) * q * r, y * r, sin(a) * q * r]; });
/* Ger groparna en egen färg: b längst in (radien near) och a längst ut (far) */
function dented(geo, near, far, a, b, gloss) {
  const p = geo.attributes.position, t = new Float32Array(p.count); for (let i = 0; i < p.count; i++) t[i] = clamp((far - hypot(p.getX(i), p.getY(i), p.getZ(i))) / (far - near), 0, 1);
  geo.setAttribute('rand', new THREE.BufferAttribute(t, 1)); return [geo, { a, b, rand: true, gloss }];
}
/* Sätter fast något på ytan så att det pekar rakt ut. dir = åt vilket håll, r = hur långt ut. */
function stick(parts, dir, r, scale = 1) { const d = new THREE.Vector3(...dir).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)); return onto(parts, d.multiplyScalar(r).toArray(), [e.x, e.y, e.z], scale); }

const twig = [[limb([[0, 0, 0], [0.05, 0.22, 0.02], [0.02, 0.5, -0.03]], [0.042, 0.032, 0.012], 6), '#6b4a34'], [limb([[0.04, 0.2, 0.02], [0.17, 0.34, 0.05], [0.2, 0.46, 0.04]], [0.024, 0.018, 0.008], 5), '#6b4a34'], [limb([[0.03, 0.3, 0], [-0.09, 0.42, -0.04]], [0.02, 0.008], 5), '#6b4a34']];
const parts = {
  // Allt möjligt har fastnat i snöbollen på vägen
  vinter: () => [dented(lump([[0, 0, 0, 0.9], ...spread(20, 0.72).map((p, i) => [...p, 0.29 + 0.05 * (i % 3)])], { k: 0.2, detail: 10 }), 0.93, 1.06, '#ffffff', '#7fb6ea', 0.12), ...stick(twig, [0.9, 0.5, 0.3], 0.94), ...stick(twig, [-0.6, -0.3, -0.8], 0.94, 0.85), ...stick(twig, [-0.2, 0.9, 0.5], 0.95, 0.7),
    ...stick([[turned([[0.09, 0], [0.065, 0.2], [0.001, 0.44]], { sides: 9 }), '#ff8a2e']], [-0.5, 0.35, 0.8], 0.95), ...stick([[lump([[0, 0.12, 0, 0.13], [0, 0.27, 0, 0.12], [0.13, 0.17, 0, 0.06]], { k: 0.08, detail: 4 }), '#d62839'], [turned([[0.12, 0], [0.13, 0.05], [0.1, 0.09]], { sides: 12 }), '#ffffff']], [0.35, -0.7, 0.6], 0.95)],
  // En urgammal sten med mossa, och en lian som har snurrat in sig
  djungel: () => {
    const vine = (rot, off) => { const at = a => { const r = 1.06 + 0.02 * sin(a * 5 + off); return [r * cos(a), 0.14 * sin(a * 3 + off), r * sin(a)]; }; return onto([[limb(Array.from({ length: 41 }, (_, i) => at(i / 40 * Math.PI * 2)), 0.045, 6), '#4a8a34'], ...spin(9, (a, i) => { const [x, y, z] = at(a); return [[blade(0.28, 0.17, { segs: 3, lift: 0.5, bend: 0.8, fold: 0.2 }), i % 2 ? '#8fd04c' : '#5fae3a', [x, y, z], [0, -a + (i % 2 ? 0.7 : 2.3), 0]]]; })], [0, 0, 0], rot); };
    return [dented(lump([[0, 0, 0, 0.9], ...spread(13, 0.7).map((p, i) => [...p, 0.3 + 0.05 * (i % 3)])], { k: 0.16, rough: 0.04, freq: 6, detail: 10 }), 0.9, 1.06, '#cfc3a2', '#7a6f56', 0.05), ...spread(7, 1).flatMap((p, i) => stick([[lump([[0, 0, 0, 0.2], [0.2, -0.02, 0.05, 0.15], [-0.14, -0.02, 0.13, 0.14]], { k: 0.1, detail: 4 }), i % 2 ? '#6ea63f' : '#8cc04a', [0, 0, 0], [0, i, 0], [1, 0.42, 1]]], p, 0.98)), ...vine([0.5, 0, 0.35], 0), ...vine([-0.6, 0, 1.3], 2)];
  },
  godis: () => [[swirlBall(1, { n: 20, twist: 0.13, pairs: 5, sides: 40 }), striped('#ff5f9a', '#fffafc'), [0, 0, 0], [0, Math.PI / 2, 0]], ...[-1, 1].map(s => [ball, '#ffd84f', [s * 0.95, 0, 0], [0, 0, 0], [0.12, 0.3, 0.3]])],
  spel: () => meteorParts(9),
  musik: () => mirrorBall(1, 11),
  // Ett skateboardhjul med mönster runt om, så att det syns att det rullar
  skate: () => [...wheel('#ffc62e', '#fffaf2', 1.15), ...treads('#ff6a4d', 1.15, 8)],
  // Pumpan har ett ansikte på båda sidor, så att det alltid tittar fram när den rullar
  halloween: () => [...pumpkin({ mood: 1 }), ...onto(pumpkin().slice(2), [0, 0, 0], [0, Math.PI, 0])],
};
const made = {};
export const ballGeo = name => (made[name] ??= build(parts[name](), 'ingen'));
