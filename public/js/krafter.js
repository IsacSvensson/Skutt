/* Hur stjärnorna och superkrafterna ser ut. */
import { damp } from './util.js';
import { twirl } from './avatar.js';
import { env, THREE, Mesh, Group, scene, build, matte, makeMatte, burst } from './world.js';
import { ballGeo } from './jattebollar.js';
import { onto } from './former.js';
import { note, notePair } from './musik.js';
import { FORDON } from './fordon.js';
import { CONFIG } from './config.js';

const shape = new THREE.Shape();
for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.46 : 1; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 2 }); starGeo.center();
const gold = makeMatte({ vertexColors: false, color: '#ffb01c', emissive: '#7a4200', gloss: 0.85, glow: 0.35 }), halo = new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.75 });
const ringGeo = new THREE.TorusGeometry(0.62, 0.045, 8, 28), pool = { true: [], false: [] };

export const starShape = [starGeo, gold], shiny = makeMatte({ color: '#ffb01c', emissive: '#8a4a00', gloss: 0.85, glow: 0.5 });   // noterna lyser i mörkret

/* I musikvärlden samlar man noter i stället för stjärnor. Den stora är två noter med en balk emellan. */
const noteGeo = big => (noteGeo[big] ??= build(big ? onto(notePair('#ffffff'), [0, 0, 0], [0, 0, 0], 1.7) : onto(note('#ffffff'), [0, 0, 0], [0, 0, 0], 2.7), 'ingen'));
export const pickGeo = (name, big = false) => (name === 'musik' ? noteGeo(big) : starGeo);

/* big = stjärnan som tas med handen. Den har en ring runt sig. */
export function takeStar(big) {
  let g = pool[big].pop();
  if (!g) { g = new Group(); const m = new Mesh(starGeo, gold); m.scale.setScalar(big ? 0.38 : 0.24); g.add(m); if (big) g.add(new Mesh(ringGeo, halo)); g.userData.big = big; scene.add(g); }
  g.children[0].geometry = pickGeo(env.name, big); g.children[0].material = env.name === 'musik' ? shiny : gold; g.visible = true; g.scale.setScalar(1); return g;
}
export const giveStar = g => { g.visible = false; if (!g.userData.find) pool[g.userData.big].push(g); };

export const BALL_Z = -3.4;
/* Den stora bollen byggs första gången den behövs */
const balls = {};
const bigBall = name => (balls[name] ??= (() => { const m = new Mesh(ballGeo(name), matte); m.castShadow = true; m.visible = false; scene.add(m); return m; })());

/* ---------- Färdmedel ---------- */
const HOVER = new Set(['hoverboard', 'raketbrada', 'moln', 'flygmatta', 'ufo']), vehicles = {}; let shown = null, size = 0, tumble = null;
const vehicle = name => (vehicles[name] ??= (() => { const m = new Mesh(build(FORDON[name](), 'mark', 0.2), matte); m.castShadow = true; m.visible = false; scene.add(m); return m; })());
/* Bygger den stora bollen och färdmedlen i förväg */
export const warmPowers = name => [bigBall(name), ...CONFIG.ride.kinds.filter(k => FORDON[k]).map(vehicle)];
function drawRide(dt, game, player) {
  const name = game.ride?.name ?? null;
  if (name !== shown) {
    if (tumble) { tumble.mesh.visible = false; tumble = null; }
    if (shown && FORDON[shown]) game.auto ? (vehicle(shown).visible = false) : (tumble = { mesh: vehicle(shown), t: 0, side: Math.random() < 0.5 ? -1 : 1 }); // färdmedlet studsar iväg
    shown = name; size = 0;
  }
  if (name && FORDON[name]) {
    const m = vehicle(name); size += (1 - size) * damp(10, dt); m.visible = true; m.scale.setScalar(Math.max(0.01, size));
    m.position.set(player.x, player.y + (HOVER.has(name) ? 0.03 * Math.sin(game.time * 5) : 0), 0); m.rotation.set(player.airT >= 0 ? 0.25 * Math.cos(Math.PI * player.airT) : 0, twirl(player.spin), Math.max(-0.3, Math.min(0.3, -player.vx * 0.045)));
  }
  // Hoverboarden lämnar ett ljusspår, inlines slår gnistor och hjulen river upp snö eller damm
  if (name && !game.auto && player.y < 0.1 && (dust -= dt) < 0) { dust = 0.07; name === 'hoverboard' ? burst(player.x, 0.25, 0.6, 1, ['#5ff0ff', '#b9ecff'], 0.7) : name === 'raketbrada' ? burst(player.x + (Math.random() < 0.5 ? -0.2 : 0.2), 0.3, 0.95, 2, ['#ffd23a', '#ff8a1e', '#ff4a1e'], 1.1) : GLITTER[name] ? burst(player.x, 0.1, 0.75, 2, GLITTER[name], 1.6) : name === 'inlines' ? burst(player.x + (Math.random() - 0.5) * 0.4, 0.05, 0.3, 1, ['#ffd166', '#ffb627'], 2.2) : burst(player.x, 0.05, 0.7, 1, env.dust, 1.8); }
  if (tumble) { const q = tumble; q.t += dt; q.mesh.position.set(q.mesh.position.x + q.side * 4 * dt, Math.max(0, 6 * q.t - 8 * q.t * q.t), q.t * 3); q.mesh.rotation.x += dt * 7; q.mesh.rotation.z += dt * 5 * q.side; if (q.t > 0.9) { q.mesh.visible = false; tumble = null; } }
}
/* Gnistorna efter några av åkdonen från butiken */
const GLITTER = { guldcykel: ['#ffd166', '#fff3c4', '#ffb01c'], flygmatta: ['#ffd166', '#ff7fc0', '#7fe3ff'], ufo: ['#5ff0ff', '#8dff5a', '#c9f6ff'], moln: ['#ffffff', '#d6ecff'] };
/* I butiken provar figuren ett åkdon på stället. p = det som figuren ritas efter, name = åkdonet eller null. */
export function tryRide(name, p, t) { for (const n in vehicles) if (n !== name) vehicles[n].visible = false; if (!name) return; const m = vehicle(name); m.visible = true; m.scale.setScalar(1); m.position.set(p.x, HOVER.has(name) ? 0.03 * Math.sin(t * 5) : 0, 0); m.rotation.set(0, p.turn, 0); }
let ballSize = 0, dust = 0, trail = 0;

export function drawPowers(dt, game, player) {
  const name = game.power?.name;
  ballSize += ((name === 'snoboll' ? 1.05 + 0.75 * Math.min(1, game.power.t / game.power.time) : 0) - ballSize) * damp(6, dt);   // växer medan den rullar
  for (const n in balls) balls[n].visible = false;
  if (ballSize > 0.05) { const b = bigBall(env.name); b.visible = true; b.scale.setScalar(ballSize); b.position.set(player.x, ballSize, BALL_Z); b.rotation.x -= dt * game.speed / 1.4; }
  drawRide(dt, game, player);
  if (name === 'flyga' && (trail -= dt) < 0) { trail = 0.07; burst(player.x, player.y + 0.6, 0.6, 2, ['#ffd166', '#ffffff', '#ff8791'], 1.6); }
}
