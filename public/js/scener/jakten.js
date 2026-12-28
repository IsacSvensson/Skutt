/* Jakten: kameran vänder sig om, något stort kommer rullande bakifrån och spelaren springer på stället för att hålla försprånget. */
import { CONFIG } from '../config.js';
import { clamp } from '../util.js';
import { Chase } from '../rules.js';
import { sound } from '../sound.js';
import { chaseBurst, chaseKind, drawChase, hideChase } from '../jakt.js';
import { addEnergy, addScore, cheer, game, heal, hurt, on, player, slowDown } from '../spel/lage.js';
import { clearAhead } from '../spel/hinder.js';
import { Scene } from './scen.js';

export class Hunt extends Scene {
  look = 'jakt'; label = 'Försprång';
  constructor(level) { super('jakt', level, new Chase(level, chaseKind(), game.heat)); }
  get title() { return CONFIG.chase.names[this.rules.kind]; }
  get bar() { return this.rules.lead; }
  get rest() { return 4; }
  get locked() { return this.rules.turned; }
  get front() { return this.rules.turned; }
  get running() { return this.rules.running; }
  run() { if (!this.rules.step()) return false; sound.step(); chaseBurst(player.x); addScore(CONFIG.chase.stepPoints); this.tell('steg'); return true; }
  speed(d) { return this.rules.turned ? d.speed * (0.85 + 0.6 * this.rules.lead) : d.speed; }
  cue() { const f = this.rules; return f.running ? { id: f, cue: 'jakt', left: clamp(1 - f.t / CONFIG.chase.run, 0, 1), now: true } : undefined; }

  begin() { clearAhead(1, 9); }
  step(dt, dist, clear) {
    const f = this.rules, c = CONFIG.chase, before = f.rushing, near = f.still > 0, now = super.step(dt, dist, clear);
    if (now === 'in') { player.lane = 1; sound.boss(); on.say(this.title + ' kommer!', 1900); this.tell('in'); }
    if (now === 'spring') { on.say('Spring!'); this.tell('spring'); }
    if (now === 'ut') {
      if (f.caught) { sound.crash(); slowDown(0.12, 0.03); hurt(); } else { if (f.won) { addScore(c.points); heal(); sound.win(); } else sound.level(); cheer(); }
      on.say(f.caught ? `${this.title} tog dig!` : f.won ? 'Du kom undan!' : 'Puh, det var nära!', 2000); this.tell('ut');
    }
    if (f.rushing && !before) { sound.rush(); on.say('Fortare!'); }
    if (f.running && f.still > 0 && !near) { sound.rush(); on.say('Spring!'); }                  // sista chansen
    if (f.running) this.tell('nu');
    if (now === 'slut') addEnergy(c.energy);
    return now;
  }
  draw(dt) { drawChase(dt, game); }
  hide() { hideChase(); }
  // Nivå, jägare, om man kom undan, rörelser, försprånget på slutet, hettan och om man blev tagen
  log() { const f = this.rules; game.heat = f.nextHeat; return ['chases', [f.level, f.kind, f.won, f.steps, +f.lead.toFixed(2), f.heat, f.caught]]; }
}
