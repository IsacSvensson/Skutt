/* Bonusbanan: inga hinder, bara mönster av saker att samla genom att kliva, hoppa och sträcka upp handen. */
import { CONFIG } from '../config.js';
import { clamp } from '../util.js';
import { Bonus, bonusPlan } from '../rules.js';
import { sound } from '../sound.js';
import { burst, env, setTheme, themeFor } from '../world.js';
import { ring } from '../effekter.js';
import { drawBonus, hideBonus, showBonus } from '../bonus.js';
import { addEnergy, addScore, cheer, game, heal, on, player, steady } from '../spel/lage.js';
import { clearAhead } from '../spel/hinder.js';
import { Scene } from './scen.js';

const GOLD = ['#ffd166', '#fff3c4', '#ffffff'];
export class BonusTrack extends Scene {
  look = 'bonus'; label = 'Samlat';
  constructor(level) { super('bonus', level, new Bonus(level)); }
  get title() { const name = CONFIG.miljo[env.name].bonus; return this.rules.got ? `${name}: ${this.rules.got}` : name; }
  get bar() { return this.rules.share; }
  /* Signalen visar vad som krävs för nästa grupp */
  cue() {
    const f = this.rules; if (!f.running && f.state !== 'in') return undefined;
    const q = f.groups.find(q => q.items.at(-1).z < 0 && q.type !== 'skatt'); if (!q) return null; q.z = q.items[0].z;
    const eta = -q.z / game.speed, left = clamp(eta / 1.6, 0, 1), now = eta < 0.5; if (eta > 1.6) return null;
    if (q.type === 'hopp') return { id: q, cue: 'hoppa', left, now }; if (q.type === 'hand') return { id: q, cue: 'upp', left, now };
    return { id: q, lane: q.lane, left, now: now && q.lane !== player.lane, cue: q.lane === player.lane ? 'bra' : q.lane < player.lane ? 'vanster' : 'hoger' };
  }

  begin() { clearAhead(1, 9); }
  step(dt, dist, clear) {
    const g = game, p = player, f = this.rules, c = CONFIG.bonus, now = super.step(dt, dist, clear);
    if (now === 'in') {
      f.fill(bonusPlan(p.lane, g.hearts < g.mode.hearts)); const speed = steady(); for (const i of f.items) { i.z = -speed * (c.intro + i.t); i.x = CONFIG.laneX[i.lane] + i.side * 0.65; }
      showBonus(speed, c.intro); setTheme(CONFIG.miljo[env.name].glow); sound.bonus(); on.say(CONFIG.miljo[env.name].bonus + '!', 1900); this.tell('in');
    }
    for (const i of f.items) {
      i.z += dist; if (i.taken !== undefined || i.gone || i.z < (i.free ? -g.speed * 0.22 : -0.3)) continue;
      const high = i.kind === 'hopp' || i.kind === 'hand', near = Math.abs(p.x - CONFIG.laneX[i.lane]) < (high ? 2.7 : 1.1);   // det i luften nås även från filen bredvid
      const move = i.kind === 'hopp' ? g.time - p.lastAir < c.jump : i.kind === 'hand' ? !g.byCamera || g.time - Math.max(...p.handAt) < CONFIG.stars.handTime : true;
      if (i.free || (near && move)) {
        f.take(i); if (i.kind === 'hjarta') { heal(); sound.heart(); } else { addScore(high ? c.extraPoints : c.points); sound.star([0, 2, 4, 7, 9, 12, 14, 16][f.got % 8]); }
        burst(p.x, high ? 2.2 : 1.1, 0, high ? 7 : 4, GOLD, 3.5); this.tell('nu');
      } else if (i.z > g.speed * (high ? 0.3 : 0.15)) i.gone = true;
    }
    if (now === 'ut') { setTheme(themeFor(g.level)); sound.win(); cheer(); ring(p.x, ['#ffd166', '#ffffff', '#ff8791'], 26, 6); on.say(f.got === f.total ? 'Du tog alla!' : `Du tog ${f.got} av ${f.total}!`, 2100); this.tell('ut'); }
    if (now === 'slut') addEnergy(f.share >= c.share ? CONFIG.stars.full : c.energy);
    return now;
  }
  draw(dt, dist) { drawBonus(dt, game, player, dist); }
  hide() { hideBonus(); }
  // Nivå, tagna, totalt och hur många av varje sort
  log() { const f = this.rules; return f.total ? ['bonuses', [f.level, f.got, f.total, f.kinds]] : null; }
}
