/* Alla scener, och när de börjar och slutar. */
import { cruise, freeBody, game, player } from '../spel/lage.js';
import { clearAhead } from '../spel/hinder.js';
import { env } from '../world.js';
import { BossFight } from './bosskamp.js';
import { Hunt } from './jakten.js';
import { BonusTrack } from './bonusbanan.js';
import { Slalom } from '../egna/slalom.js';

const SCENES = { boss: BossFight, jakt: Hunt, bonus: BonusTrack }, OWN = { vinter: Slalom };   // OWN = världarnas egna banor
/* Finns det en egen bana i den här världen? */
export const hasOwn = name => name in OWN;

export function startScene(what, level) { endScene(); game.scene = new (what === 'egen' ? OWN[env.name] : SCENES[what])(level); game.scene.begin(); }
export function moveScene(dt, dist) {
  const g = game, s = g.scene; if (!s) return;
  if (s.wait !== null) g.nextZ = Math.min(g.nextZ, -g.speed * s.wait);                  // hindren väntar tills scenen är över
  if (s.step(dt, dist, !g.rows.some(r => !r.done || (!s.throws && r.z < 2))) === 'slut') { endScene(); clearAhead(0, s.rest, cruise()); }
}
/* Avslutar scenen, även mitt i. Det som hände skrivs i loggen. */
export function endScene() {
  const s = game.scene; if (!s) return; const row = s.log(); if (row) game.tally?.[row[0]].push(row[1]);
  game.scene = null; Object.assign(player, freeBody()); s.hide(); s.tell('slut');
}
