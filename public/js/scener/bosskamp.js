/* Bosskampen: bossen kastar hinder i omgångar. Mellan omgångarna är den yr, då springer spelaren på stället och kastar tillbaka. */
import { CONFIG } from '../config.js';
import { clamp } from '../util.js';
import { Fight } from '../rules.js';
import { sound } from '../sound.js';
import { env } from '../world.js';
import { bossAt, bossDistance, drawBoss, throwAtBoss } from '../boss.js';
import { addEnergy, addScore, cheer, game, heal, on, player, shake } from '../spel/lage.js';
import { clearAhead } from '../spel/hinder.js';
import { Scene } from './scen.js';

export class BossFight extends Scene {
  throws = true; look = 'boss'; label = 'Bossens ork';
  constructor(level) { super('boss', level, Object.assign(new Fight(level), { threw: -9 })); }
  get title() { return CONFIG.miljo[env.name].boss; }
  get bar() { return this.rules.hp / this.rules.full; }
  get rows() { const f = this.rules; return f.state === 'kast' && f.left > 0; }
  get reach() { return bossDistance(game.speed); }
  get wait() { return this.rows ? null : bossDistance(game.speed) / game.speed + 0.9; }     // nästa hinder ligger och väntar hos bossen tills det är dags att kasta
  get rest() { return 2.6; }
  row(d) { return { ...d, gap: Math.max(d.gap, CONFIG.boss.minGap), combo: 0, hold: 0, mix: 0 }; }
  placed() { this.rules.left--; this.rules.threw = game.time; sound.toss(); }
  from() { return bossAt(); }
  get running() { return this.rules.tired; }
  run() {
    if (!this.rules.hit()) return false;
    throwAtBoss(player.x, player.y); sound.star(this.rules.hits % 6 * 2); addScore(CONFIG.boss.hitPoints); this.tell('steg'); return true;
  }
  cue() { const f = this.rules; return f.tired ? { id: f.round, cue: 'spring', left: clamp(1 - f.t / CONFIG.boss.window, 0, 1), now: true } : undefined; }

  begin() { clearAhead(1, 3); sound.boss(); on.say(this.title + '!'); this.tell('in'); }
  step(dt, dist, clear) {
    const f = this.rules, now = super.step(dt, dist, clear), name = this.title;
    if (now === 'trott') { sound.dizzy(); this.tell('spring'); }
    if (now === 'kast' && f.round > 1) this.tell('nu');
    if (now === 'ut') {
      if (f.won) { addScore(CONFIG.boss.points * f.rank); heal(); shake(0.8); sound.win(); } else sound.lost();
      cheer(); on.say(f.won ? `${name} är besegrad!` : `${name} sprang sin väg!`, 2200); this.tell('ut');
    }
    if (now === 'slut' && f.won) addEnergy(CONFIG.stars.full);
    return now;
  }
  draw(dt) { drawBoss(dt, game); }
  hide() { drawBoss(0, { boss: null }); }
  // Nivå, vunnen, träffar, omgångar och sekunder
  log() { const f = this.rules; return ['bosses', [f.level, f.won, f.hits, f.round, +f.time.toFixed(1)]]; }
}
