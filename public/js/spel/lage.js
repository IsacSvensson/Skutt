/* Läget just nu: figuren, rundan och kopplingen till gränssnittet.
   Alla delar av spelet läser och ändrar här, så de behöver inte känna till varandra. Inget ritas härifrån. */
import { CONFIG } from '../config.js';
import { Events, Still } from '../rules.js';
import { sound } from '../sound.js';
import { calmMotion } from '../util.js';

/* Det som scener kan ändra på figuren. freeBody() ställer tillbaka allt.
   pose = egen hållning (se rorelser.js), swing och tuck = hur långt den har kommit, arms = hur mycket barnets egna armar följer med i den, mood = min,
   look = en punkt att titta på, gear = utrustning, medal = guld, silver eller brons runt halsen, size = förstoring, tilt = lutning framåt, turn = vridning, board = vad brädan gör i skateboardvärlden, soar = hur långt ett hopp som scenen sköter har kommit (0 till 1), rise = underlagets lutning uppåt, still = står still, gesture = gest när hen står still */
export const freeBody = () => ({ pose: null, swing: 0, tuck: 0, arms: 0.15, mood: undefined, look: null, gear: null, medal: null, size: 1, tilt: 0, turn: 0, still: false, gesture: undefined, board: undefined, soar: undefined, rise: 0 });
export const player = { lane: 1, x: 0, vx: 0, airT: -1, y: 0, duck: 0, duckKey: false, duckCam: false, duckUntil: 0, stumble: 0, lastAir: -9, lastDuck: -9, lastHop: -9, fly: 0, land: 0, spin: 0, handAt: [-9, -9],
  big: false, grow: 1, lift: 0, leap: null, lean: 0, leanKey: 0, leanAt: -9, leg: 0, legOn: false, ...freeBody() };
// grow = hur stor jätten är just nu, 1 = som vanligt. lift = underlagets höjd, leap = ett eget hopp från en ramp. lean = lutningen, + = höger. leg = benet som är lyft, legOn = står på ett ben. Se bradan/.
export const game = { mode: null, planner: null, recorder: null, auto: true, byCamera: false, rows: [], time: 0, left: 0, speed: 12, nextZ: 0, level: 1, from: 1, dist: 0,                          // from = nivån rundan började på
  score: 0, streak: 0, best: 0, cleared: 0, total: 0, hearts: 0, heartCount: 0, safeUntil: 0, waiting: false, shake: 0, punch: 0, demo: false, stars: [], energy: 0, power: null, ride: null, akdon: null, tally: null, clock: 0,
  curve: null, sprint: false,                                  // spelarens egen svårighet i Fjälltoppen, se svarighet.js. sprint = målet är passerat
  bosses: false, bossDue: 0, events: new Events([]), eventDue: null, heat: 0, met: new Set(), finds: [], findAt: 0, pace: 1, slowLeft: 0,
  tricks: [], spots: null, grind: null,                        // ramperna och räckena i skateboardvärlden, se bradan/
  still: new Still(),                                          // har spelaren tröttnat och slutat röra sig?
  gifts: null, magnet: null, shield: false,                    // frågebubblorna och det som var i dem, se gavor/
  scene: null,                                                 // det som har tagit över banan just nu, se scener/scen.js
  get boss() { return this.scene?.key === 'boss' ? this.scene.rules : null; }, get chase() { return this.scene?.key === 'jakt' ? this.scene.rules : null; }, get bonus() { return this.scene?.key === 'bonus' ? this.scene.rules : null; }, get track() { return this.scene?.key === 'egen' ? this.scene.rules : null; } };
/* Kopplas till gränssnittet i ui/hud.js och ui/runda.js. say = stor text en kort stund. scene = något har hänt i scenen. */
export const on = { score() {}, clear() {}, crash() {}, level() {}, heart() {}, end() {}, star() {}, ready() {}, power() {}, ride() {}, scene() {}, say() {}, news() {}, find() {}, medal() {}, nice() {}, gift() {}, away() {} };

/* Svårigheten just nu, eller om ahead sekunder. Nivån står still under en scen, men kurvan för spelaren räknas i hela speltiden. */
export const difficulty = (ahead = 0) => game.mode.at(game.clock + ahead, game.curve?.at(game.time + ahead));
/* Den vanliga farten på den här nivån, utan färdmedel. Scener som ställer ut saker räknar med den, för efter ett färdmedel är game.speed hög en stund till. */
export const steady = () => difficulty().speed;
/* Farten som hinder sätts ut för. Efter en scen kan figuren stå stilla, men springer snart i vanlig fart igen. */
export const cruise = () => Math.max(game.speed, steady());
export function addScore(points) { game.score += points; on.score(); }
/* Superkraften laddas. Svarar inte förrän den är full, då säger gränssnittet till. */
export function addEnergy(n) {
  const g = game, full = CONFIG.stars.full; if (g.energy >= full) return;
  g.energy = Math.min(full, g.energy + n); if (g.energy >= full) { g.readyAt = g.time; g.calmAt = 0; sound.ready(); on.ready(); } on.score();
}
/* Ett hjärta tillbaka, om något saknas. I slutspurten kommer inga fler. */
export const canHeal = () => game.hearts < game.mode.hearts && !(game.curve && game.time >= CONFIG.adaptive.goal);
export function heal() { if (!canHeal()) return false; game.hearts++; on.heart(); on.score(); return true; }
/* Ett hjärta mindre, när en scen har vunnit över spelaren. Efteråt är man skyddad en stund, precis som efter en krock. */
export function hurt() { const g = game; g.streak = 0; g.heartCount = 0; player.stumble = 1; g.shake = 1; if (g.mode.climb) { g.hearts--; g.safeUntil = g.time + difficulty().guard; } on.crash(); on.score(); }
/* En miss, och hur många hjärtan den kostade. Har spelaren slutat röra sig får hen tillbaka dem, och gränssnittet frågar om någon är kvar. */
export function stillMissing(lost = 0) { const g = game, back = g.byCamera && !g.auto ? g.still.miss(g.time, lost) : null; if (back === null) return; g.hearts = Math.min(g.mode.hearts || g.hearts, g.hearts + back); on.score(); on.away(); }
export function cheer() { if (!calmMotion.matches) player.spin = 1; }
export const shake = v => { game.shake = Math.max(game.shake, v); };
/* Bilden rycker framåt ett ögonblick, när något stort händer */
export const punch = (v = 1) => { game.punch = Math.max(game.punch, v); };
/* Tiden går långsammare en kort stund, så att en krock eller en fullträff hinner kännas. pace 0.05 = nästan stilla. */
export function slowDown(seconds, pace = 0.05) { if (!game.auto && !calmMotion.matches) { game.pace = pace; game.slowLeft = seconds; } }
