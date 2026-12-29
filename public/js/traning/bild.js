/* Det man ser under ett pass: figuren som visar rörelsen, kameran och världen runt omkring.
   Figuren står vänd mot den som tränar, som i en spegel. I vägskälen svänger kameran runt bakom ryggen, så att man ser vägen man väljer. */
import { CONFIG } from '../config.js';
import { damp, mix, smooth } from '../util.js';
import { air, camera, env, moveWorld, scene, setTheme, updateTheme } from '../world.js';
import { shot } from '../grafik/tagning.js';
import { player, resetRound } from '../game.js';
import { handAt, updateAvatar } from '../avatar.js';
import { build, cyl, matte, Mesh, V3 } from '../grafik/bygg.js';
import { hideBoard } from '../bradan/brada.js';
import { ring, updateEffects } from '../effekter.js';
import { clearLife, updateLife } from '../liv/liv.js';
import { updatePal } from '../samling.js';
import { traning } from './lage.js';
import { blanda, hallning, led, leder, rorelse, stallning } from './hallningar.js';
import { andning, STALLNINGAR } from './stallningar.js';
import { RORELSER } from './rorelselista.js';

const FRAM = shot(-2.92, 3.5, 1.5, [0, 1.02, 0], { soft: 0.9 }), SIDA = shot(-2.3, 3.6, 1.45, [0, 1, 0], { soft: 0.9 }), VAG = shot(0, 5.4, 3.1, [0, 1.15, -6], { soft: 0.9, follow: 0.5 }), KLART = shot(-2.75, 4.8, 1.5, [0, 1.1, 0], { soft: 0.6 });
/* Himlar som inte passar: oväder och regn blir stökigt i en halvtimme */
const STOKIGA = ['ovader', 'regnkvall'];
const himlar = () => env.themes.filter(t => !STOKIGA.includes(t));

/* Djuren, spåren och effekterna läser läget ur en runda. Det här är en tom runda utan hinder. */
const bana = { auto: false, lugnt: true, rows: [], stars: [], tricks: [], nextZ: -92, speed: 0, streak: 0, scene: null, power: null, ride: null, grind: null, bossDue: 0, planner: null };
const nu = hallning(), mal = hallning(), forra = hallning(), pose = leder();
const figur = { x: 0, y: 0, vx: 0, air: 0, duck: 0, stumble: 0, cadence: 5, auto: true, idle: false, turn: 0, gesture: null, mood: 'glad', look: null, stand: pose };
let vad = '', k = 1, over = 0.5, glad = 0, himmel = 0;

export function begin() {
  resetRound({ auto: true, demo: true }); clearLife(); bana.planner = {}; vad = ''; k = 1; glad = 0; himmel = 0; player.x = 0; Object.assign(figur, { x: 0, y: 0, vx: 0, idle: false }); nyHimmel(0);
}
/* Gummibandet mellan händerna. Det blir smalare när det dras ut. */
let band = null; const fran = V3(), till = V3(), UPP = V3(0, 1, 0);
function visaBand(on) {
  if (!on) { if (band) band.visible = false; return; } if (!band) { band = new Mesh(build([[cyl, '#ffb21a']], 'form', 0.3), matte); band.castShadow = true; scene.add(band); }
  handAt('L', fran); handAt('R', till); const long = fran.distanceTo(till), w = 0.034 - 0.012 * Math.min(1, long); band.visible = true; band.position.copy(fran).lerp(till, 0.5); band.scale.set(w, long + 0.08, w * 0.6); band.quaternion.setFromUnitVectors(UPP, till.sub(fran).normalize());
}
export function end() { visaBand(false); traning.view = null; player.x = player.vx = 0; clearLife(); resetRound({ auto: true }); }
/* Himlen byts i vägskälen */
export function nyHimmel(step = 1) { const list = himlar(); himmel = (himmel + step) % list.length; setTheme(step ? list[himmel] : env.start); if (!step) himmel = Math.max(0, list.indexOf(env.start)); }
export const valt = side => ring(side * 1.9, ['#ffd166', '#ffffff'], 20, 5);

/* En bild. g = passets gång, dt = tid, varme = 0 till 1, still = passet är pausat eller slut */
export function visa(g, dt, { varme = 0, still = false, klart = false } = {}) {
  const now = g.now, back = !!g.vagval && !still, side = back ? g.vagval.val?.side ?? g.vagval.val?.pick ?? 0 : 0, yoga = !!now.yoga;
  // Hållningen: från den förra till den nya, mjukt. Långsammare i den lugna stunden.
  if (klart) stallning(mal, 'sta', 0, andning(performance.now() / 1000, [3, 4]), 0); else if (yoga) { const breath = g.del.breath, all = breath[0] + breath[1]; stallning(mal, now.id, now.g, andning(g.into, breath), g.into / all, 0); } else rorelse(mal, now.id, g.beat - g.moveBeat, now.v, now.per, now.half);
  const key = klart ? 'klart' : `${now.id}${now.g ?? ''}${now.v}${now.half}`, same = key.slice(0, -2) === vad.slice(0, -2); if (key !== vad) { blanda(forra, nu, 1); k = vad ? 0 : 1; over = yoga ? (g.sort === 'lugn' ? 3 : 2) : same ? 1.4 : 0.6; vad = key; }
  k = Math.min(1, k + dt / over); blanda(nu, forra, 1); blanda(nu, mal, smooth(0, 1, k)); led(nu, pose);
  // Figuren går dit man har ställt sig i vägskälet
  const x = figur.x, to = side * 1.9; figur.x = mix(x, to, damp(3.2, dt)); figur.vx = Math.max(-3, Math.min(3, (figur.x - x) / dt)); figur.y = pose.air; figur.cadence = Math.PI * 2 * (g.bpm || 30) / 120; figur.look = back ? null : camera.position;
  figur.mood = klart ? 'skratt' : yoga ? 'glad' : g.now.fas === 'pass' && !g.now.rest && g.sort === 'kraft' ? 'fokus' : 'glad';
  Object.assign(player, { x: figur.x, vx: figur.vx, y: figur.y });
  // Vägen rör sig när man går, i takt med musiken
  const speed = still || klart || yoga ? 0 : 2 * (g.bpm || 0) / 110; bana.speed += (speed - bana.speed) * damp(1.6, dt); const dist = bana.speed < 0.02 ? 0 : bana.speed * dt; moveWorld(dist, dt); updateTheme(dt);
  hideBoard(); updateAvatar(dt, figur); visaBand(now.id === 'bandisar' && !klart); updateEffects(dt, bana, player, dist, null); updateLife(dt, bana, player, dist); updatePal(dt, player, bana, dist ? undefined : 'vila');
  glad += ((klart ? 1 : 0.1 + 0.9 * varme) - glad) * damp(1.5, dt); air.cheer.value = glad;
  const turned = yoga ? STALLNINGAR[now.id].vinkel : RORELSER[now.id]?.sida; traning.view = klart ? KLART : back ? VAG : turned ? SIDA : FRAM; traning.ljud = still ? 0.2 : yoga ? 0.7 : 0.35;
}
