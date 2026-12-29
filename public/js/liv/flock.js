/* Flocken: små djur som sitter på vägen och lyfter när någon kommer springande, eller landar tungt i närheten. Varje värld har sina egna.
   Vingslagen görs på grafikkortet (wings i grafik/yta.js), här bestäms bara var varje djur är. */
import { CONFIG } from '../config.js';
import { clamp, damp, smooth } from '../util.js';
import { sound } from '../sound.js';
import { ball, box, build, dot, env, makeMatte, scene, THREE } from '../world.js';
import { fade, limb, lump, rbox, swirlBall, striped } from '../former.js';
import { lay, many } from '../grafik/mangd.js';
import { spray } from '../grafik/partiklar.js';
import { openStretch } from './regler.js';

const P = Math.PI, O = [0, 0, 0], N = 11, R = Math.random, cone = new THREE.ConeGeometry(1, 1, 8), BEAK = [-P / 2, 0, 0];
/* En vinge från kroppen och ut åt sidan s. Nosen pekar mot -z. */
const wing = (s, long, wide, sweep = 0.12) => { const f = new THREE.Shape(); f.moveTo(0.03 * s, -wide * 0.5); f.quadraticCurveTo(long * 0.5 * s, -wide * 0.8, long * s, sweep); f.quadraticCurveTo(long * 0.55 * s, wide * 0.5, 0.03 * s, wide * 0.5); return new THREE.ExtrudeGeometry(f, { depth: 0.02, bevelEnabled: false, curveSegments: 5 }).rotateX(P / 2); };
/* En rund fjärilsvinge */
const petal = (s, x, z, rx, rz) => new THREE.CylinderGeometry(1, 1, 0.03, 16).scale(rx, 1, rz).rotateY(s * 0.35).translate(s * x, 0, z);
const sides = fn => [-1, 1].flatMap(fn), eyes = (x, y, z, r = 0.036) => sides(s => [[ball, '#ffffff', [s * x, y, z], O, [r, r * 1.15, r], 1.2], [ball, '#10151d', [s * (x + r * 0.35), y, z - r * 0.55], O, [r * 0.62, r * 0.8, r * 0.62]]]);
const feet = (color, z = 0.02) => sides(s => [[limb([[s * 0.06, 0.12, z], [s * 0.07, 0, z]], 0.014, 5), color], [rbox(0.07, 0.02, 0.1, 0.01), color, [s * 0.07, 0.01, z - 0.03]]]);

const KINDS = {
  /* Domherrar: runda, med röd mage och svart mössa */
  vinter: { size: 1.25, parts: () => [[lump([[0, 0.23, 0.03, 0.17], [0, 0.25, -0.07, 0.155], [0, 0.2, 0.14, 0.1]], { k: 0.2, detail: 5 }), fade('#ff4a35', '#8494a8', 0.24, 0.35)], [ball, '#1d2838', [0, 0.38, -0.12], O, [0.12, 0.11, 0.12]], [cone, '#2d3a4c', [0, 0.365, -0.25], BEAK, [0.045, 0.09, 0.045]], ...eyes(0.075, 0.405, -0.19),
    [rbox(0.1, 0.025, 0.2, 0.01), '#1d2838', [0, 0.19, 0.28], [0.3, 0, 0]], [rbox(0.12, 0.04, 0.08, 0.02), '#ffffff', [0, 0.24, 0.19]], ...sides(s => [[wing(s, 0.62, 0.24), '#4f6076', [0, 0.3, 0]], [wing(s, 0.34, 0.1), '#e8eef4', [0, 0.315, 0.04]]]), ...feet('#c98a5a')] },
  /* Aror: röda med gula och blå vingar och lång stjärt */
  djungel: { size: 1.35, parts: () => [[lump([[0, 0.3, 0, 0.13], [0, 0.42, -0.05, 0.12], [0, 0.22, 0.08, 0.09]], { k: 0.2, detail: 5 }), '#ee3124'], [ball, '#ee3124', [0, 0.55, -0.09], O, [0.115, 0.115, 0.125]], [ball, '#fff3e2', [0, 0.545, -0.15], O, [0.1, 0.07, 0.07]], [limb([[0, 0.57, -0.19], [0, 0.55, -0.27], [0, 0.48, -0.27]], [0.055, 0.04, 0.008], 7), '#2c2a30'], ...eyes(0.075, 0.58, -0.17, 0.03),
    ...sides(s => [[wing(s, 0.82, 0.26, 0.2), '#2272e0', [0, 0.4, 0.03]], [wing(s, 0.52, 0.24, 0.12), '#ffc92e', [0, 0.415, 0.02]], [wing(s, 0.28, 0.2), '#ee3124', [0, 0.43, 0.01]]]), ...[-0.03, 0, 0.03].map((x, i) => [rbox(0.035, 0.02, 0.5 - i * 0.05, 0.01), i % 2 ? '#ee3124' : '#2272e0', [x, 0.12, 0.32], [0.45, 0, 0]]), ...feet('#8a7a6a')] },
  /* Karamellfjärilar: kroppen är en polkagris och vingarna glasyr */
  godis: { size: 1.3, tint: ['#ff9ec8', '#8fdcff', '#ffe07a', '#b9f08a', '#cdb0ff'], parts: () => [[swirlBall(0.1, { flat: 1, n: 8, twist: 0.35, pairs: 3, sides: 12 }), striped('#ff4f86', '#ffffff'), [0, 0.28, -0.12]], [lump([[0, 0.24, 0, 0.085], [0, 0.2, 0.14, 0.07], [0, 0.17, 0.25, 0.045]], { k: 0.12, detail: 4 }), '#ffffff'], ...eyes(0.06, 0.32, -0.2, 0.034),
    ...sides(s => [[limb([[s * 0.03, 0.36, -0.15], [s * 0.09, 0.5, -0.22], [s * 0.15, 0.52, -0.24]], 0.012, 5), '#ff4f86'], [ball, '#ffe04f', [s * 0.15, 0.52, -0.24], O, [0.032, 0.032, 0.032], 1.2], [petal(s, 0.4, -0.08, 0.32, 0.26), '#ffffff', [0, 0.27, 0], O, [1, 1, 1], 1.08], [petal(s, 0.33, 0.22, 0.23, 0.2), '#fff2dc', [0, 0.25, 0], O, [1, 1, 1], 1.08], [petal(s, 0.44, -0.08, 0.15, 0.12), '#ffd9ec', [0, 0.292, 0], O, [1, 1, 1], 1.12]])] },
  /* Klossfåglar */
  spel: { size: 1.3, tint: ['#ffffff', '#ffe9a8', '#b8ecff'], parts: () => { const b = (c, p, s, glow) => [box, c, p, O, s, glow]; return [b('#ffb52e', [0, 0.26, 0.02], [0.3, 0.28, 0.4]), b('#fff0c4', [0, 0.19, -0.02], [0.24, 0.16, 0.38]), b('#ffb52e', [0, 0.46, -0.14], [0.24, 0.22, 0.22]), b('#ff5a2e', [0, 0.43, -0.29], [0.12, 0.08, 0.12]), b('#ff5a2e', [0, 0.62, -0.12], [0.06, 0.1, 0.14]), ...sides(s => [b('#ffffff', [s * 0.115, 0.49, -0.2], [0.03, 0.08, 0.08], 1.2), b('#10151d', [s * 0.125, 0.48, -0.22], [0.03, 0.05, 0.04]), b('#f08a1e', [s * 0.32, 0.34, 0.02], [0.34, 0.05, 0.26]), b('#ffd66b', [s * 0.62, 0.34, 0.06], [0.26, 0.05, 0.18]), b('#ff5a2e', [s * 0.08, 0.06, 0], [0.05, 0.12, 0.05])]), b('#f08a1e', [0, 0.32, 0.28], [0.18, 0.06, 0.18])]; } },
  /* Stadsduvor med hörlurar */
  musik: { size: 1.3, parts: () => [[lump([[0, 0.24, 0.03, 0.15], [0, 0.28, -0.08, 0.14], [0, 0.21, 0.17, 0.09]], { k: 0.2, detail: 5 }), fade('#8f9cc0', '#b9c4e0', 0.12, 0.36)], [lump([[0, 0.35, -0.13, 0.1], [0, 0.43, -0.16, 0.095]], { k: 0.12, detail: 4 }), fade('#7a55c8', '#33b39c', 0.34, 0.44)], [ball, '#8794b8', [0, 0.49, -0.17], O, [0.1, 0.095, 0.105]], [cone, '#f0b04a', [0, 0.47, -0.29], BEAK, [0.03, 0.09, 0.03]], ...eyes(0.07, 0.515, -0.22, 0.03),
    [new THREE.TorusGeometry(0.115, 0.02, 6, 14, P), '#ff3d78', [0, 0.49, -0.16], O, [1, 1.05, 1]], ...sides(s => [[ball, '#ff3d78', [s * 0.115, 0.49, -0.16], O, [0.035, 0.055, 0.055], 1.12], [wing(s, 0.7, 0.26, 0.16), '#6f7ca4', [0, 0.32, 0]], [wing(s, 0.42, 0.24), '#c3cde6', [0, 0.335, 0]]]), [rbox(0.14, 0.02, 0.2, 0.01), '#55608a', [0, 0.18, 0.31], [0.2, 0, 0]], ...feet('#ff7d5a')] },
  /* Måsar: vita med grå vingar och svarta vingspetsar, och en av dem har alltid snott en pommes */
  skate: { size: 1.4, parts: () => [[lump([[0, 0.24, 0.02, 0.15], [0, 0.28, -0.1, 0.13], [0, 0.23, 0.18, 0.08]], { k: 0.2, detail: 5 }), '#ffffff'], [ball, '#ffffff', [0, 0.44, -0.17], O, [0.105, 0.1, 0.115]], [lump([[0, 0.34, -0.14, 0.085]], { detail: 3 }), '#ffffff'], [limb([[0, 0.43, -0.26], [0, 0.42, -0.38], [0, 0.385, -0.42]], [0.04, 0.03, 0.008], 6), '#ffb52e'], [rbox(0.2, 0.026, 0.026, 0.006), '#ffd84f', [0, 0.4, -0.37], [0, 0.2, 0], [1, 1, 1], 1.1], ...eyes(0.072, 0.47, -0.22, 0.03),
    ...sides(s => [[wing(s, 0.9, 0.2, 0.16), '#3a3f52', [0, 0.325, 0.01]], [wing(s, 0.72, 0.24, 0.12), '#a9b8cc', [0, 0.34, 0]], [wing(s, 0.3, 0.2), '#ffffff', [0, 0.355, 0]]]), [rbox(0.13, 0.02, 0.18, 0.01), '#ffffff', [0, 0.21, 0.3], [0.2, 0, 0]], ...feet('#ff9a3c')] },
  /* Fladdermöss: svarta med röda ögon och huggtänder */
  halloween: { size: 1.45, parts: () => [[lump([[0, 0.24, 0.02, 0.125], [0, 0.32, -0.08, 0.115], [0, 0.17, 0.09, 0.08]], { k: 0.12, detail: 5, rough: 0.02, freq: 12 }), '#3a2b48'], ...sides(s => [[cone, '#3a2b48', [s * 0.075, 0.46, -0.07], [0, 0, s * -0.25], [0.05, 0.2, 0.03]], [ball, '#ff3420', [s * 0.052, 0.345, -0.185], [0, 0, s * -0.45], [0.036, 0.018, 0.016], 2], [cone, '#efe6c8', [s * 0.024, 0.255, -0.19], [P, 0, 0], [0.013, 0.06, 0.013], 1.15], [wing(s, 0.86, 0.34, 0.2), '#5a3a6e', [0, 0.3, 0.02], O, [1, 1, 1], 1.08], ...[0.35, 0.62].map(q => [limb([[s * 0.06, 0.32, -0.06], [s * 0.86 * q, 0.325, 0.12]], [0.014, 0.005], 4), '#2a2036'])]), ...feet('#4a3a52')] },
};

const made = {}, blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.75, 0.75).rotateX(-P / 2), new THREE.MeshBasicMaterial({ map: dot, color: '#0c2338', transparent: true, opacity: 0.4, depthWrite: false }), N); blob.frustumCulled = false; blob.visible = false; scene.add(blob);
const birds = Array.from({ length: N }, () => ({ state: '' })); let now = null, landed = 0;
function make(name) {
  const K = KINDS[name], geo = build(K.parts(), 'form'), m = many(geo, N, { material: makeMatte({ wings: true, side: THREE.DoubleSide }), shadow: false }), wings = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); geo.setAttribute('aWing', wings);
  if (K.tint) for (let i = 0; i < N; i++) m.setColorAt(i, new THREE.Color(K.tint[i % K.tint.length])); m.visible = false; scene.add(m); return { m, wings, K };
}
/* Bygger flocken i förväg, så att spelet inte hackar till */
export const warmFlock = name => (made[name] ??= make(name)).m;

/* En ny flock landar på vägen långt fram, där det är som längst mellan hindren. Svarar false om det är för trångt. */
export function landFlock(game) {
  if (now) return false; const at = openStretch(game.rows, 42, Math.min(92, -game.nextZ), 15); if (at === null) return false;
  hideFlock(); now = warmFlock(env.name) && made[env.name]; const taken = game.stars.filter(s => !s.done && !s.side && Math.abs(-s.z - at) < 7).map(s => CONFIG.laneX[s.lane]);
  birds.forEach((b, i) => {
    let x; do x = (R() * 2 - 1) * 3.4; while (taken.some(l => Math.abs(l - x) < 0.8));                     // stjärnornas fil lämnas fri
    Object.assign(b, { state: 'sitter', x, y: 0, z: -at + (i / (N - 1) - 0.5) * 6.5 + R(), ry: R() * 6.3, turn: 0, t: -R() * 2, size: made[env.name].K.size * (0.85 + R() * 0.3), wing: 0, early: R() * 3.5, vx: 0, vy: 0, away: 0 });
  });
  now.m.visible = blob.visible = true; now.loud = !game.auto; return true;
}
export function hideFlock() { if (now) now.m.visible = blob.visible = false; now = null; }

/* scared = något skrämmer upp alla på en gång */
export function moveFlock(dt, dist, game, player, scared = false) {
  if (!now) return; const alarm = (4.5 + game.speed * 0.62) * player.grow, thump = player.land > landed; landed = player.land; let left = 0;
  const list = birds.map((b, i) => {
    b.t += dt;
    if (b.state === 'sitter') {
      b.z += dist; const far = -b.z, k = clamp(b.t / 0.24, 0, 1); b.y = b.t > 0 ? 0.16 * Math.sin(k * P) : 0; if (b.t > 0) b.ry += b.turn * dt; if (b.t > 0.24) { b.t = -0.2 - R() * 1.6; b.turn = (R() - 0.5) * 9; }   // små skutt
      if (far < alarm + b.early || (thump && far < 20) || scared) {
        if (!now.up) { now.up = true; if (now.loud) sound.flutter(env.name); }
        const s = Math.sign(b.x - player.x + (R() - 0.5) * 1.5) || 1; Object.assign(b, { state: 'flyger', t: 0, vx: s * (1.6 + R() * 4.2), vy: 4.4 + R() * 3.2, away: 1 + R() * 5 }); spray({ x: b.x, y: 0.2, z: b.z, n: 2, shape: env.name === 'spel' ? 'ruta' : 'moln', color: env.dust, area: 0.2, speed: 0.8, up: 0.5, size: [0.1, 0.3], life: 0.5, gravity: 1, alpha: 0.7 });
      }
    } else if (b.state) {
      const k = smooth(0, 0.4, b.t); b.x += b.vx * k * dt; b.y += b.vy * k * (1 - 0.4 * smooth(0.4, 2, b.t)) * dt; b.z += dist * (1 - k) - b.away * k * dt; b.wing += (1 - b.wing) * damp(20, dt);
      let d = Math.atan2(-b.vx, b.away + 5) - b.ry; d -= Math.round(d / (2 * P)) * 2 * P; b.ry += d * damp(9, dt); if (b.t > 3.4) b.state = '';
    }
    const s = b.state ? b.size * smooth(3.4, 2.5, b.state === 'flyger' ? b.t : 0) : 0, fly = b.state === 'flyger' ? smooth(0, 0.4, b.t) : 0; if (b.state) left++; now.wings.array[i] = b.wing;
    return [b.x, b.y, b.z, { ry: b.ry, rx: 0.42 * fly * smooth(2, 0.4, b.t), rz: -b.vx * 0.07 * fly, s: Math.max(0.001, s) }];
  });
  now.wings.needsUpdate = true; lay(now.m, list); lay(blob, list.map(([x, y, z, { s }]) => [x, 0.022, z, { s: Math.max(0.001, s * clamp(1 - y / 2.5, 0, 1)) }]));
  if (!left) { now.up = false; hideFlock(); }
}
export const flockHere = () => !!now;
