/* Livet runt banan: flocken på vägen, skådespelen vid sidan om, vädret som drar förbi, och djuren som hejar när det går bra.
   Allt är bara för ögat. Det påverkar aldrig reglerna, och inget nytt börjar när spelaren har annat att tänka på (se regler.js).

   Ett skådespel är { time, make() }, och make svarar med { root, start?(side), play(t, dt, how), stop?() }. Det byggs första gången det visas.
   side = 1 eller -1, den sida av vägen det ska vara på. Det tar slut efter time sekunder, eller när play svarar true.
   how: loud = ljud är på, dist = så långt banan flyttades, speed = farten, player och game = läget. */
import { clamp, damp } from '../util.js';
import { air, env, scene } from '../world.js';
import { flockHere, hideFlock, landFlock, moveFlock } from './flock.js';
import { clearSky, endWeather, moveSky, passing, startWeather } from './himlen.js';
import { Director } from './regler.js';
import { elefanter } from './elefanter.js';
import { flamingogang } from './flamingogang.js';
import { fyrverkeri } from './fyrverkeri.js';
import { klossbygge } from './klossbygge.js';
import { likvagn } from './likvagn.js';
import { slade } from './slade.js';
import { tag } from './tag.js';

const SHOWS = { vinter: { slade }, djungel: { elefanter }, godis: { tag }, spel: { klossbygge }, musik: { fyrverkeri }, skate: { flamingogang }, halloween: { likvagn } }, made = {};
let director = new Director(), round = null, act = null, joy = 0, spin = 0, world = '';

/* Bygger världens skådespel i förväg och svarar med det som ska synas */
export const warmShows = world => Object.keys(SHOWS[world]).map(name => { if (!made[name]) { made[name] = SHOWS[world][name].make(); made[name].root.visible = false; scene.add(made[name].root); } return made[name].root; });
/* Börjar ett skådespel. Svarar false om det inte finns något i den här världen. */
export function startShow(name = director.choose(Object.keys(SHOWS[env.name]))) {
  const show = SHOWS[env.name][name]; if (!show) return false;
  endShow(); warmShows(env.name); const m = made[name]; m.root.visible = true; m.start?.(Math.random() < 0.5 ? -1 : 1); act = { name, m, t: 0, time: show.time }; return true;
}
export function endShow() { if (!act) return; act.m.stop?.(); act.m.root.visible = false; act = null; }

const cheer = (want, dt) => { air.cheer.value += (want - air.cheer.value) * damp(5, dt); };
/* Körs en gång per bild medan rundan pågår, efter att banan har flyttats */
export function updateLife(dt, game, player, dist) {
  if (round !== game.planner || world !== env.name) { round = game.planner; world = env.name; director = new Director(); clearLife(); }   // ny runda eller ny värld
  // Djuren hejar: lite mer för varje hinder i rad, och allra mest när något extra bra händer
  if (player.spin > spin) joy = 1; spin = player.spin; joy = Math.max(0, joy - dt / 2.6);
  cheer(game.auto ? 0.22 : clamp(Math.max(joy * 1.6, game.streak / 22, game.scene ? 0.35 : 0), 0, 1), dt);

  const calm = !game.auto && !game.scene && !game.power && !game.ride && !game.grind && !game.bossDue, next = director.update(dt, { calm, show: !!act, flock: flockHere(), weather: !!passing() });
  if (next === 'show') { if (!game.lugnt || env.name !== 'musik') startShow(); } else if (next === 'weather') { if (!game.lugnt) startWeather(); } else if (next === 'flock' && !landFlock(game)) director.flock = 1.5;       // trångt just nu, försök snart igen
  if (game.scene) endWeather(); moveSky(dt, { calm, loud: !game.auto });
  moveFlock(dt, dist, game, player, !!game.scene || !!game.power);
  if (act) { act.t += dt; if (act.t >= act.time || act.m.play(act.t, dt, { loud: !game.auto, dist, speed: game.speed, player, game })) endShow(); }
}
/* Mellan rundorna är vägen tom. På resultatskärmen hejar djuren, mest när det blev rekord. */
export function restLife(dt, joyful) { cheer(joyful, dt); if (act || flockHere() || passing()) clearLife(); }
export function clearLife() { endShow(); hideFlock(); clearSky(); }
