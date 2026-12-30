/* En runda från start till resultat: nedräkning, paus, logg och slutskärm. */
import { CONFIG } from '../config.js';
import { $, calmMotion, store, tenths } from '../util.js';
import { sound, voice } from '../sound.js';
import { saveRound, TEXT } from '../api.js';
import { bragder } from '../butik/regler.js';
import { learn } from '../svarighet.js';
import { roundLog } from '../recorder.js';
import { icon } from '../samling.js';
import { Settle } from '../reader.js';
import { pace, reader, tracker } from '../tracker.js';
import { env, kvalitet } from '../world.js';
import { player, game, on, endScene, powerReady, resetRound } from '../game.js';
import { bigText, chosenMode, flashText, setMode, show, ui } from './skarm.js';
import { newMedal, nextPlayer, people, save, setPlayer, worldOf } from './spelare.js';
import { better, medalIcon } from './medaljer.js';
import { goMenu } from './meny.js';
import { calibration, endTry, powers } from './kalibrering.js';
import { sweepIn } from '../kamera.js';
import { paid, playCards, showReceipt } from './butik.js';

/* counting = sekunder kvar av 3-2-1. newest = den senaste rundans nummer i topplistan. */
export const round = { key: 'fjall', counting: 0, startedAt: 0, frames: 0, drawn: 0, playTime: 0, tooClose: 0, away: 0, newest: null, record: false };
export const running = () => (ui.mode === 'spel' && !game.waiting && round.counting <= 0) || (game.auto && !['paus', 'ny', 'slut', 'butik'].includes(ui.mode));

/* ---------- 3-2-1 innan spelet fortsätter efter paus, omkalibrering eller när spelaren kommer tillbaka i bild ---------- */
let shown = 0, settle = new Settle();
export function syncBody() { if (!game.byCamera) return; if (!game.scene?.locked) player.lane = reader.lane; player.duckCam = reader.ducking; }
/* Medan nedräkningen går mäts normalläget om */
export function settleBody(m) { if (round.counting > 0) settle.add(m, performance.now() / 1000); syncBody(); }
export function countIn() { round.counting = CONFIG.countIn; shown = 0; settle = new Settle(); game.still.reset(); player.duckKey = false; syncBody(); }
export function countDown(dt) {
  const n = Math.ceil(round.counting); if (n !== shown) { shown = n; bigText(String(n)); sound.tick(); }
  round.counting -= dt; if (round.counting > 0) return;
  round.counting = 0; const b = game.byCamera && settle.base(); if (b) reader.setBase(b, reader.home); syncBody(); flashText('Kör!'); sound.go();
}

/* ---------- Start, paus och slut ---------- */
export function startRound(again = false) {
  const { who } = people; Object.assign(round, { key: chosenMode(), world: env.name, startedAt: Date.now(), frames: 0, drawn: 0, playTime: 0, newest: null, counting: 0, record: false }); powers.reset();
  if (game.byCamera) { reader.setBase(reader.base, reader.home); reader.zero(); round.tooClose = round.away = 0; }
  const kort = playCards(round.key === 'fjall');
  resetRound({ key: round.key, kort, akdon: who.pa.akdon ?? null, lane: game.byCamera ? reader.lane : 1, limits: reader.limits, skill: who.skill, bosses: $('bossar').checked, heat: +store.get('jakt.' + who.id) || 0,
    events: [$('egen').checked && 'egen', $('jakter').checked && 'jakt', $('bonus').checked && 'bonus'].filter(Boolean), start: who.medals[env.name] ? null : 'egen',   // världens egen bana kommer först tills man har en medalj där
    finds: Object.keys(CONFIG.finds.worlds[env.name].things).filter(id => !who.found.includes(id)) });
  on.level(game.level, true); on.score(); setMode('spel'); sweepIn(); wonMedal = null;
  if (again && game.byCamera) countIn(); else { flashText('Kör!'); sound.go(); }   // en ny runda börjar med 3-2-1, då mäts normalläget om
}
export function playAgain() {
  const next = nextPlayer(); if (!next) return startRound(true);
  setPlayer(next); reader.setLimits(next.limits ?? {});
  calibration.open(!next.limits); calibration.start(); $('kalRubrik').textContent = `${next.name}s tur!`;
}
export function pause(text = 'Spelet väntar på dig.') { if (ui.mode !== 'spel') return; $('pausText').textContent = text; setMode('paus'); }
export function resume() { if (ui.mode === 'paus') { setMode('spel'); countIn(); } }

/* Barnet har slutat röra sig och missar allt. Hjärtana som gick åt är redan tillbaka, och den som väljer Till menyn får inte lättare rundor för det. */
on.away = () => { round.away++; pause('Är du kvar? Håll upp båda händerna över huvudet när du vill fortsätta.'); voice.say('Är du kvar?'); };

/* Nästa runda blir lagom svår för just den här spelaren. Utan kamera är spelet ett annat, så då ändras inget. */
function adapt() {
  const g = game, { who } = people; if (!g.curve || !g.byCamera) return;
  const next = learn(who.skill, g.curve, g.time, g.hearts <= 0); if (next && next !== who.skill) { who.skill = next; save(who, { skill: next }); }
}
/* Packar ihop rundan och sparar den */
function report(finished) {
  const g = game, { who } = people; endScene(); adapt();
  if (who.id === null || !g.total) return Promise.resolve(null);
  if (g.byCamera && powerReady() && powers.t > 1) endTry(null);   // redo, men aldrig använd
  const id = round.newest = crypto.randomUUID();
  return saveRound({ id, profileId: who.id, startedAt: round.startedAt, mode: g.mode.key, input: g.byCamera ? 'kamera' : 'tangent', score: g.score, cleared: g.cleared, total: g.total, streak: g.best, level: g.level, ...(g.from > 1 && { startniva: g.from }), bragder: bragder(g.tally),
    seconds: tenths(g.time), finished, ...roundLog(g, reader, tracker, { ...round, quality: kvalitet.now.name, pace: pace.log }) }).then(res => { paid(who, res?.mynt); return res; });
}
/* 754 sekunder blir 12:34 */
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
/* Poängen räknas upp på resultatskärmen */
function countUp(el, to) {
  const start = performance.now(), tick = now => { const k = calmMotion.matches ? 1 : Math.min(1, Math.max(0, now - start) / 900); el.textContent = Math.round(to * (1 - (1 - k) ** 3)); if (k < 1 && ui.mode === 'slut') requestAnimationFrame(tick); else el.textContent = to; }; tick(start);
}
/* Medaljen från världens egen bana. Den bästa i rundan visas i resultatet. */
let wonMedal = null;
on.medal = (world, rank) => { newMedal(world, rank); if (better(rank, wonMedal)) wonMedal = rank; };
on.end = async () => {
  const g = game, saved = report(true), climb = g.mode.climb, score = g.score;
  $('slutTid').textContent = clock(g.time); show('slutTidRad', climb);
  $('slutKlarade').textContent = `${g.cleared} av ${g.total}`; $('slutSvit').textContent = g.best;
  $('slutTredjeNamn').textContent = climb ? 'Nivå' : 'Sekunder'; $('slutTredje').textContent = climb ? g.level : g.mode.seconds;
  $('slutRubrik').textContent = g.cleared === g.total && g.total ? 'Helt felfritt!' : climb ? `Du nådde nivå ${g.level}!` : 'Bra skuttat!';
  const next = nextPlayer(); $('igen').lastElementChild.textContent = next ? `Nästa: ${next.name}` : 'Spela igen'; $('slutTips').textContent = next ? `${next.name}: håll upp båda händerna över huvudet när du står på plats.` : 'Håll upp båda händerna över huvudet för att spela igen.';
  $('slutFynd').lastElementChild.replaceChildren(...g.tally.finds.map(([, id]) => { const f = document.createElement('figure'), name = document.createElement('figcaption'); name.textContent = worldOf(id).things[id]; f.append(icon(id), name); return f; })); show('slutFynd', g.tally.finds.length > 0);
  show('slutMedalj', !!wonMedal); if (wonMedal) { $('slutMedalj').lastElementChild.textContent = CONFIG.miljo[env.name].own; $('slutMedalj').firstElementChild.replaceWith(medalIcon(wonMedal)); }
  show('slutTips', g.byCamera); show('placering', false); showReceipt(people.who, null);
  setMode('slut'); countUp($('slutPoang'), score); sound.end(); resetRound({ auto: true });      // figuren firar bakom resultatet
  const id = round.newest, res = await saved;
  if (id !== round.newest || ui.mode !== 'slut' || people.who.id === null) return;
  $('placering').textContent = !res ? TEXT.round : !res.counts ? 'Rundor utan kamera räknas inte på topplistan.'
    : res.record && res.before !== null ? `Nytt personligt rekord! Plats ${res.place} på listan.` : `Plats ${res.place} på listan.`;
  showReceipt(people.who, res?.mynt?.summa ? res.mynt : null, countUp); show('placering', true); if (res?.record && res.before !== null) { round.record = true; ui.since = performance.now(); sound.streak(); }   // firandet börjar om
};
// Fjälltoppen räknas även när man slutar i förtid. En avbruten tidsrunda loggas men räknas inte.
$('pausMeny').onclick = () => { if (ui.mode === 'paus' && !game.auto) report(game.mode.climb); goMenu(); };
$('startTangent').onclick = () => { sound.unlock(); game.byCamera = false; startRound(); };
$('slutMeny').onclick = () => goMenu();
$('pausknapp').onclick = () => pause(); $('fortsatt').onclick = resume; $('igen').onclick = playAgain;
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('scen').addEventListener('webglcontextlost', () => pause('Bilden kommer strax tillbaka.'));      // grafikkortet kan släppa taget, till exempel när datorn har sovit. three.js bygger upp allt igen.
