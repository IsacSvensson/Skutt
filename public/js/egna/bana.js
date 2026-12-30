/* Världens egen bana: en stund då spelet fungerar på ett annat sätt, olika i varje värld. Reglerna ligger i regler.js.
   Den här klassen sköter det som är lika för alla: signalerna, poängen, medaljen och marken som allt är fäst vid.
   Varje värld ärver den i en egen fil och lägger till sitt utseende (build, draw), figurens rörelse (carry) och kameran (view). */
import { CONFIG } from '../config.js';
import { clamp } from '../util.js';
import { sound } from '../sound.js';
import { air, burst, env, Group, scene } from '../world.js';
import { shot } from '../grafik/tagning.js';
import { confetti, ring } from '../effekter.js';
import { addEnergy, addScore, cheer, difficulty, game, stillMissing, on, player, punch } from '../spel/lage.js';
import { clearAhead } from '../spel/hinder.js';
import { Scene } from '../scener/scen.js';
import { Track } from './regler.js';

const GOLD = ['#ffd166', '#fff3c4', '#fffbe6'], SAY = { guld: 'Guldmedalj!', silver: 'Silvermedalj!', brons: 'Bronsmedalj!' };
const PRIZE = shot(-2.72, 4.5, 1.35, [0, 1.02, 0], { soft: 0.5, follow: 1 });

export class OwnTrack extends Scene {
  look = 'egen'; label = 'Klarat';
  constructor(level) { super('egen', level, new Track(level, env.name, difficulty().hard)); this.root = new Group(); this.root.visible = false; scene.add(this.root); }

  /* ---------- Det som varje värld gör på sitt sätt ---------- */
  build() {}                                   // ställer ut allt på banan, i this.root
  hit() {}                                     // ett moment klarades
  miss() {}                                    // ett moment missades. Svarar med 1 om det kostade ett hjärta
  shots() { return null; }                     // kameran medan banan pågår
  stop() {}                                    // rensar det som build ställde ut

  /* ---------- Platser ---------- */
  /* Platsen i this.root för en tid på banan. Hela gruppen flyttas med marken, så det som står stilla behöver aldrig räknas om. */
  at(t) { return -t * this.rules.speed; }
  /* Öppnar marken mellan två tider. wide = halva bredden. */
  open(from, to, wide = 6.4, x = -wide) { this.gap = [x, wide, from, to]; }

  /* ---------- Gränssnittet ---------- */
  get title() { return CONFIG.miljo[env.name].own; }
  get bar() { return this.rules.share; }
  get view() { return this.rules.over ? PRIZE : this.rules.on ? this.shots() : null; }
  cue() {
    const f = this.rules; if (!f.on) return undefined; const i = f.next; if (!i || f.over) return null;
    const eta = i.t - f.now, c = CONFIG.egen; if (eta > (i.cue ?? c.cue)) return null;
    i.z = -f.ahead(i.t); const left = clamp(eta / (i.cue ?? c.cue), 0, 1), now = eta < 0.5, base = { id: i, left, now, quiet: this.quiet, guide: this.guide };
    if (i.need !== 'fil') return { ...base, cue: { hopp: 'hoppa', ducka: 'ducka', hand: 'upp', ben: 'ettben', luta: i.way < 0 ? 'lutaV' : 'lutaH' }[i.need], text: i.text };
    return { ...base, lane: i.lane, now: now && i.lane !== player.lane, cue: i.lane === player.lane ? 'bra' : i.lane < player.lane ? 'vanster' : 'hoger' };
  }
  guide = true;                                // gröna pilar på marken visar filen
  quiet = false;                               // inga signalljud, för banor där de skulle störa musiken

  /* ---------- Gången ---------- */
  begin() { clearAhead(1, 9); }
  speed(d) { const f = this.rules; return f.over ? 0 : f.on ? f.speed : d.speed; }
  step(dt, dist, clear) {
    const f = this.rules, p = player, now = f.update(dt, clear, dist);
    if (now === 'in') { f.fill(p.lane); this.build(); this.root.visible = true; sound.own(); on.say(this.title + '!', 1900); this.tell('in'); }
    if (f.on) this.root.position.z = f.now * f.speed;
    for (const i of f.judge(this.moves())) if (i.hit) { this.good(i); this.hit(i); } else stillMissing(this.miss(i) === 1 ? 1 : 0);
    if (now === 'ut') this.prize();
    if (now === 'slut') addEnergy(f.share >= CONFIG.egen.share ? CONFIG.stars.full : CONFIG.egen.energy);
    return now;
  }
  /* Sekunder sedan spelarens senaste rörelser. Utan kamera räknas handen alltid som uppe. */
  moves() { const g = game, p = player; return { x: p.x, hop: g.time - p.lastHop, duck: g.time - p.lastDuck, hand: g.byCamera ? g.time - Math.max(...p.handAt) : 0 }; }
  good(i) { this.chain = (this.chain ?? 0) + 1; const n = i.points ?? CONFIG.egen.points; addScore(n); on.nice(n, i.perfect); if (!this.quiet) sound.star([0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, this.chain - 1)]); this.glimmer(); this.tell('nu'); }
  glimmer() { burst(player.x, player.y + 1.1, 0, 12, GOLD, 4); }
  prize() {
    const f = this.rules, p = player; Object.assign(p, { pose: null, gear: null, tilt: 0, size: 1, still: true, gesture: 'jubel', medal: f.medal, mood: undefined, airT: -1, x: p.x });
    const n = CONFIG.egen.medal[f.medal]; addScore(n); on.nice(n); sound.medal(f.medal); punch(0.6); cheer(); confetti(p.x, 40); ring(p.x, ['#ffd166', '#ffffff', '#ff8791'], 26, 6); on.say(SAY[f.medal], 2300); on.medal(env.name, f.medal); this.tell('ut');
  }
  draw(dt) {
    const f = this.rules, G = air.gap.value; if (!f.on) return;
    if (this.gap) { const [x0, x1, a, b] = this.gap; G.set(x0, x1, -f.ahead(b), -f.ahead(a)); }
    if (f.over && Math.random() < dt * 9) confetti(player.x, 5);
    this.paint(dt);
  }
  paint() {}
  hide() { air.gap.value.set(0, 0, 0, 0); this.stop(); this.root.removeFromParent(); }
  // Nivå, klarade och totalt
  log() { const f = this.rules; return f.total && f.on ? ['tracks', [f.level, f.got, f.total]] : null; }
}
