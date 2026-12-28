/* Vägvalet: två portaler växer upp, och man väljer vad som ska hända genom att ställa sig till vänster eller höger.
   Med en enda sak i listan är det i stället en hemlig port, som man springer rakt in i. */
import { CONFIG } from '../config.js';
import { calmMotion, clamp } from '../util.js';
import { Crossing } from '../rules.js';
import { sound } from '../sound.js';
import { bild, env } from '../world.js';
import { ring } from '../effekter.js';
import { drawPortals, hidePortals, portalColor, showPortals } from '../portal.js';
import { game, player, punch, steady } from '../spel/lage.js';
import { clearAhead } from '../spel/hinder.js';
import { Scene } from './scen.js';

/* Vad det som väntar heter */
export const sceneName = what => (what === 'jakt' ? 'Jakten' : CONFIG.miljo[env.name][what === 'egen' ? 'own' : 'bonus']);
export class Crossroads extends Scene {
  look = 'val'; z = -999;
  constructor(level, choices) { super('val', level, new Crossing(choices.length)); this.choices = choices; }
  get secret() { return this.choices.length < 2; }
  /* Sekunder kvar till portarna */
  get eta() { return -this.z / Math.max(1, game.speed); }
  get locked() { return this.rules.closed; }
  cue() {
    const f = this.rules, c = CONFIG.paths; if (this.secret || f.state !== 'in' || f.closed) return null;
    return { id: this, cue: 'valj', text: 'Välj väg!', quiet: true, lane: player.lane === 1 ? null : player.lane, left: clamp(this.eta / c.time, 0, 1), now: this.eta < 1.4 };
  }

  begin() { clearAhead(1, 9); }
  step(dt, dist, clear) {
    const g = game, f = this.rules, c = CONFIG.paths; if (f.state === 'in') this.z += dist;
    const now = f.update(dt, f.state === 'vanta' ? clear : this.z > -0.5, player.lane, this.eta);
    if (now === 'in') { this.z = -steady() * (this.secret ? c.secret : c.time); showPortals(this.choices, this.z, this.secret); sound.paths(this.secret ? null : this.choices.map(sceneName)); this.tell('in'); }
    if (now === 'valt') { if (!this.secret) sound.choose(f.pick); this.tell('valt'); }
    if (now === 'slut') { const color = portalColor(this.secret ? 'hemlig' : this.choices[f.pick]); this.next = this.choices[f.pick]; if (!this.secret) g.events.chose(this.next); if (!calmMotion.matches) bild.flash(color, 0.9, 0.55); punch(1); ring(player.x, [color, '#ffffff'], 30, 8); sound.warp(); }
    return now;
  }
  /* Den sista biten dras figuren in i porten, även från mittfilen */
  carry(dt, p) { const f = this.rules; if (!f.closed) return; const to = this.secret ? 0 : f.pick ? 2.15 : -2.15; p.x += (to - p.x) * Math.min(1, dt * 9); }
  draw(dt) { if (this.rules.state === 'in') drawPortals(dt, this.z, this.secret ? null : this.rules.pick); }
  hide() { hidePortals(); }
  // Nivå, vad man fick välja mellan och vad man valde
  log() { const f = this.rules; return f.pick === null ? null : ['paths', [this.level, this.choices, f.pick]]; }
}
