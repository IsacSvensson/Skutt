/* Bosskampen: varje boss har egna anfall som blir svårare i tre faser. Mellan omgångarna är den yr, då springer spelaren på stället och kastar tillbaka.
   När det sista hjärtat är borta laddar spelaren den stora bollen med händerna uppe och avslutar med ett hopp.
   Reglerna ligger i boss/regler.js, anfallens utseende i boss/anfall.js och bossens kropp i boss/figur.js. */
import { CONFIG } from '../config.js';
import { clamp, damp } from '../util.js';
import { sound } from '../sound.js';
import { env, bild, setWeather } from '../world.js';
import { shot } from '../grafik/tagning.js';
import { confetti, ring } from '../effekter.js';
import { freeLane } from '../rules.js';
import { Fight } from '../boss/regler.js';
import { prepareAttacks } from '../boss/anfall.js';
import { bossAt, bossDistance, drawBoss, drawFinal, finalHit, throwAtBoss } from '../boss/figur.js';
import { addEnergy, addScore, cheer, game, heal, on, player, punch, shake, slowDown } from '../spel/lage.js';
import { clearAhead } from '../spel/hinder.js';
import { Scene } from './scen.js';

/* Kameran: lågt och uppåt när bossen kommer, högre upp när man ska se anfallen, och nära när den är yr */
const VIEWS = {
  in: shot(0.24, 7.2, 1.7, [0, 4, -14], { soft: 0.5, follow: 0.3 }), kast: shot(0, 6.9, 3.8, [0, 2.05, -7.4], { soft: 0.42, follow: 0.34, lift: 0.07 }), trott: shot(0.4, 6.7, 2.1, [0.6, 3.5, -7], { soft: 0.42, follow: 0.9, near: 3.5 }),
  ladda: shot(0.6, 7.7, 1.8, [0.95, 3.1, -4], { soft: 0.6, follow: 1, near: 3.5 }), flyger: shot(0.42, 7.2, 2.2, [0.6, 3.4, -8], { soft: 0.3, fov: -4, follow: 1, near: 3.5 }), ut: shot(0.34, 7.9, 2.5, [0.5, 2.1, -7], { soft: 0.55, follow: 1, near: 3.5 }),
};
const SOON = 0.55;   // så många sekunder före anfallet väljer bossen fil
const SPOT = -1.2;   // hit springer figuren när filen inte spelar någon roll, så att både den och bossen syns bra

export class BossFight extends Scene {
  throws = true; look = 'boss'; label = 'Bossens ork';
  constructor(level) { super('boss', level, Object.assign(new Fight(level, env.name), { threw: -9, reach: 20, mood: null, home: 0 })); prepareAttacks(env.name); this.seen = game.total; this.ok = game.cleared; }
  get title() { return CONFIG.miljo[env.name].boss; }
  get bar() { return this.rules.hp / this.rules.full; }
  get view() { const f = this.rules; return f.state === 'final' ? (f.step === 'flyger' ? VIEWS.flyger : VIEWS.ladda) : f.state === 'ut' && !f.won ? VIEWS.kast : VIEWS[f.state]; }

  /* ---------- Banan ---------- */
  get rows() { const f = this.rules; return f.state === 'kast' && f.left > 0; }
  get reach() { return bossDistance(game.speed); }
  // Nästa anfall väntar hos bossen tills det är dags. Efter ett förlorat hjärta blir den rasande först.
  get wait() { const f = this.rules; return this.rows ? null : f.state === 'final' || f.state === 'ut' ? 9 : this.reach / game.speed + (f.round ? 1.5 : 0.8); }
  get rest() { return 2.6; }
  speed(d) { const f = this.rules; return f.state === 'trott' ? d.speed * 0.72 : f.state === 'final' ? (f.step === 'flyger' ? 2.5 : 5) : f.state === 'ut' && f.won ? 0 : d.speed; }
  get quick() { return this.rules.state === 'ut' ? 5 : null; }
  /* Filen som spelaren kommer att stå i när hindren som redan är på väg har passerat */
  lane() { return game.rows.reduce((l, r) => (!r.done && r.type === 'block' && r.blocked.includes(l) ? freeLane(r.blocked, l, r.prefer) : l), player.lane); }
  aim() { const f = this.rules; if (f.plan[0].blocked) return; f.lane = this.lane(); f.aim(); }
  launch(d) {
    const f = this.rules, a = (this.aim(), f.launch()); a.gapAfter = f.gap(a, d); f.threw = game.time; if (a.roll) f.home = game.time + this.reach / game.speed + 0.9;
    return a;
  }

  /* ---------- Spelaren ---------- */
  get running() { return this.rules.tired; }
  run() {
    if (!this.rules.hit()) return false;
    throwAtBoss(player.x, player.y); sound.star(this.rules.hits % 6 * 2); addScore(CONFIG.boss.hitPoints); this.tell('steg'); return true;
  }
  cue() {
    const f = this.rules, c = CONFIG.boss; if (f.tired) return { id: f.round, cue: 'spring', left: clamp(1 - f.t / c.window, 0, 1), now: true };
    if (f.state === 'ut') return null; if (f.state !== 'final') return undefined;
    return f.step === 'ladda' ? { id: 'ladda', cue: 'upp', text: 'Upp med händerna!', left: 1 - f.charge, now: true } : f.step === 'kasta' ? { id: 'kasta', cue: 'hoppa', text: 'Hoppa och kasta!', left: clamp(1 - f.s / c.patience, 0, 1), now: true } : null;
  }
  carry(dt, p) {
    const f = this.rules, end = f.state === 'final'; if (f.tired || end || (f.state === 'ut' && f.won)) { const from = (this.x ??= p.x); this.x += (SPOT - from) * damp(6, dt); p.x = this.x; p.vx = dt ? (this.x - from) / dt : 0; } else this.x = null;
    p.pose = !end ? null : f.step === 'flyger' ? 'slunga' : f.charge > 0.02 ? 'bar' : null; p.tuck = f.charge; p.mood = end ? (f.step === 'flyger' ? 'wow' : 'fokus') : undefined;
    p.look = f.state === 'in' || end || (f.state === 'ut' && f.won) ? bossAt() : null; const glad = f.state === 'ut' && f.won && f.t > 0.7; p.still = glad; p.gesture = glad ? 'jubel' : undefined;
  }

  /* ---------- Gången ---------- */
  begin() { clearAhead(1, 3); sound.boss(); on.say(this.title + '!'); this.tell('in'); }
  step(dt, dist, clear) {
    const f = this.rules, g = game, name = this.title; f.reach = this.reach;
    if (this.rows && (-g.nextZ - f.reach) / g.speed < SOON) this.aim();
    // Bossen skrattar när spelaren krockar, och blir sur ibland när spelaren klarar sig
    if (g.total !== this.seen) { const ok = g.cleared > this.ok; this.seen = g.total; this.ok = g.cleared; if (!ok || Math.random() < 0.4) f.mood = { what: ok ? 'grr' : 'skratt', at: f.time, new: true }; }
    const now = f.update(dt, clear && g.time > f.home, { hand: g.byCamera ? g.time - Math.max(...player.handAt) : 0, hop: g.time - player.lastHop });
    if (now === 'trott') { sound.dizzy(); this.tell('spring'); }
    if (now === 'kast' && f.round > 1) this.tell('nu');
    if (now === 'final') { sound.ready(); this.tell('nu'); }
    if (f.step === 'ladda' && f.state === 'final') this.hum();
    if (now === 'kasta') { sound.streak(); punch(0.4); }
    if (now === 'flyger') { sound.whoosh(); sound.toss(); slowDown(0.32, 0.4); }
    if (now === 'ut') {
      if (f.won) { finalHit(); addScore(CONFIG.boss.points * f.rank); heal(); shake(1); punch(1); slowDown(0.16, 0.05); ring(player.x, ['#ffd166', '#ffffff'], 26, 7); sound.smash(); sound.thud(); sound.win(); } else sound.lost();
      cheer(); on.say(f.won ? `${name} är besegrad!` : `${name} sprang sin väg!`, 2200); this.tell('ut');
    }
    if (now === 'slut' && f.won) addEnergy(CONFIG.stars.full);
    return now;
  }
  /* En ton som stiger medan bollen växer */
  hum() { const n = Math.floor(this.rules.charge * 8); if (n > (this.hums ?? 0)) { this.hums = n; sound.tone(262 * 2 ** (n / 6), { len: 0.16, vol: 0.2 }); sound.tone(131 * 2 ** (n / 6), { len: 0.2, vol: 0.18, type: 'sine' }); } }
  draw(dt) {
    drawBoss(dt, game); drawFinal(dt, game); const f = this.rules, frost = env.name === 'vinter' && f.state === 'kast' && f.last?.kind === 'isvind' ? clamp(1 - Math.abs(game.time - f.threw - 1.7) / 0.7, 0, 1) : 0; bild.look.frost.value += (0.85 * frost - bild.look.frost.value) * Math.min(1, dt * 7);
    if (f.won && f.state === 'ut' && f.t > 0.9 && Math.random() < dt * 7) confetti(player.x, 5);
  }
  hide() { drawBoss(0, { boss: null }); setWeather(null); bild.look.frost.value = 0; }
  // Nivå, vunnen, träffar, omgångar och sekunder
  log() { const f = this.rules; return ['bosses', [f.level, f.won, f.hits, f.round, +f.time.toFixed(1)]]; }
}
