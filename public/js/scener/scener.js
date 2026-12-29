/* Alla scener, och när de börjar och slutar. */
import { cruise, freeBody, game, player } from '../spel/lage.js';
import { clearAhead } from '../spel/hinder.js';
import { env } from '../world.js';
import { BossFight } from './bosskamp.js';
import { Hunt } from './jakten.js';
import { BonusTrack } from './bonusbanan.js';
import { Crossroads } from './vagval.js';
import { Slalom } from '../egna/slalom.js';
import { Lianer } from '../egna/lianer.js';
import { Gele } from '../egna/gele.js';
import { Plattform } from '../egna/plattform.js';
import { Skatepark } from '../egna/skatepark.js';
import { Kyrkogard } from '../egna/kyrkogard.js';
import { Takt } from '../egna/takt.js';

const SCENES = { boss: BossFight, jakt: Hunt, bonus: BonusTrack, val: Crossroads }, OWN = { vinter: Slalom, djungel: Lianer, godis: Gele, spel: Plattform, musik: Takt, skate: Skatepark, halloween: Kyrkogard };   // OWN = världarnas egna banor
/* Bygger världens egen bana i förväg */
export const warmTrack = name => OWN[name].warm();

/* more = det scenen behöver veta, till exempel vad man får välja mellan i vägskälet */
export function startScene(what, level, ...more) { endScene(); game.scene = new (what === 'egen' ? OWN[env.name] : SCENES[what])(level, ...more); game.scene.begin(); }
export function moveScene(dt, dist) {
  const g = game, s = g.scene; if (!s) return;
  if (s.wait !== null) g.nextZ = Math.min(g.nextZ, -g.speed * s.wait);                  // hindren väntar tills scenen är över
  if (s.step(dt, dist, !g.rows.some(r => !r.done || (!s.throws && r.z < 2))) === 'slut') { if (s.next) startScene(s.next, s.level); else { endScene(); clearAhead(0, s.rest, { speed: cruise() }); } }
}
/* Avslutar scenen, även mitt i. Det som hände skrivs i loggen. */
export function endScene() {
  const s = game.scene; if (!s) return; const row = s.log(); if (row) game.tally?.[row[0]].push(row[1]);
  game.scene = null; Object.assign(player, freeBody()); s.hide(); s.tell('slut');
}
/* Nödutgången: går något sönder i en scen avslutas den, och löpningen fortsätter. Ett programfel ska aldrig stoppa barnets runda. */
export function dropScene() {
  const s = game.scene; if (!s) return false;
  try { endScene(); } catch (e) { console.error(e); game.scene = null; Object.assign(player, freeBody()); }
  clearAhead(0, 2, { speed: cruise() }); return true;
}
