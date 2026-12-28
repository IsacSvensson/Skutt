/* En runda från start till resultat: nedräkning, paus, logg och slutskärm. */
import { CONFIG } from '../config.js';
import { $, calmMotion, store } from '../util.js';
import { sound } from '../sound.js';
import { saveRound } from '../api.js';
import { icon } from '../samling.js';
import { Settle } from '../reader.js';
import { reader, tracker } from '../tracker.js';
import { env, kvalitet } from '../world.js';
import { player, game, on, endScene, powerReady, resetRound } from '../game.js';
import { bigText, chosenMode, flashText, setMode, show, ui } from './skarm.js';
import { newMedal, nextPlayer, people, setPlayer, worldOf } from './spelare.js';
import { better, medalIcon } from './medaljer.js';
import { goMenu } from './meny.js';
import { calibration, endTry, powers } from './kalibrering.js';
import { sweepIn } from '../kamera.js';

/* counting = sekunder kvar av 3-2-1. newest = den senaste rundans nummer i topplistan. */
export const round = { key: 'fjall', counting: 0, startedAt: 0, frames: 0, playTime: 0, tooClose: 0, newest: null, record: false };
export const running = () => (ui.mode === 'spel' && !game.waiting && round.counting <= 0) || (game.auto && !['paus', 'ny', 'slut'].includes(ui.mode));

/* ---------- 3-2-1 innan spelet fortsätter efter paus, omkalibrering eller när spelaren kommer tillbaka i bild ---------- */
let shown = 0, settle = new Settle();
export function syncBody() { if (!game.byCamera) return; if (!game.scene?.locked) player.lane = reader.lane; player.duckCam = reader.ducking; }
/* Medan nedräkningen går mäts normalläget om */
export function settleBody(m) { if (round.counting > 0) settle.add(m, performance.now() / 1000); syncBody(); }
export function countIn() { round.counting = CONFIG.countIn; shown = 0; settle = new Settle(); player.duckKey = false; syncBody(); }
export function countDown(dt) {
  const n = Math.ceil(round.counting); if (n !== shown) { shown = n; bigText(String(n)); sound.tick(); }
  round.counting -= dt; if (round.counting > 0) return;
  round.counting = 0; const b = game.byCamera && settle.base(); if (b) reader.setBase(b, reader.home); syncBody(); flashText('Kör!'); sound.go();
}

/* ---------- Start, paus och slut ---------- */
export function startRound(again = false) {
  const { who } = people; Object.assign(round, { key: chosenMode(), startedAt: Date.now(), frames: 0, playTime: 0, newest: null, counting: 0, record: false }); powers.reset();
  if (game.byCamera) { reader.setBase(reader.base, reader.home); round.tooClose = 0; }
  resetRound({ key: round.key, lane: game.byCamera ? reader.lane : 1, limits: reader.limits, bosses: $('bossar').checked, heat: +store.get('jakt.' + who.id) || 0,
    events: [$('egen').checked && 'egen', $('jakter').checked && 'jakt', $('bonus').checked && 'bonus'].filter(Boolean), start: who.medals[env.name] ? null : 'egen',   // världens egen bana kommer först tills man har en medalj där
    finds: Object.keys(CONFIG.finds.worlds[env.name].things).filter(id => !who.found.includes(id)) });
  on.level(1, true); on.score(); setMode('spel'); sweepIn(); wonMedal = null;
  if (again && game.byCamera) countIn(); else { flashText('Kör!'); sound.go(); }   // en ny runda börjar med 3-2-1, då mäts normalläget om
}
export function playAgain() {
  const next = nextPlayer(); if (!next) return startRound(true);
  setPlayer(next); reader.setLimits(next.limits ?? {});
  calibration.open(!next.limits); calibration.start(); $('kalRubrik').textContent = `${next.name}s tur!`;
}
export function pause(text = 'Spelet väntar på dig.') { if (ui.mode !== 'spel') return; $('pausText').textContent = text; setMode('paus'); }
export function resume() { if (ui.mode === 'paus') { setMode('spel'); countIn(); } }

/* Packar ihop rundan och skickar den till servern */
function report(finished) {
  const g = game, r = reader, { who } = people; endScene();
  if (who.id === null || !g.total) return Promise.resolve(null);
  if (g.byCamera && powerReady() && powers.t > 1) endTry(null);   // redo, men aldrig använd
  const list = g.recorder.finish(), id = round.newest = crypto.randomUUID(), round1 = v => Math.round(v * 10) / 10;
  return saveRound({ id, profileId: who.id, startedAt: round.startedAt, mode: g.mode.key, input: g.byCamera ? 'kamera' : 'tangent', score: g.score, cleared: g.cleared, total: g.total, streak: g.best, level: g.level,
    seconds: round1(g.time), finished, obstacles: list,
    meta: { version: CONFIG.version, renderFps: round.playTime ? round1(round.frames / round.playTime) : null, screen: `${innerWidth}x${innerHeight}`, miljo: env.name, grafik: kvalitet.now.name, ...g.tally, filer: list.flatMap((o, n) => (o.ok || !o.lanes ? [] : [[n, o.lanes]])),
      ...(g.byCamera && { trackFps: round1(tracker.fps), trackMs: round1(tracker.cost), delegate: tracker.delegate, thread: tracker.thread, limits: r.limits, body: +r.base.body.toFixed(3), jumps: r.jumps, earlyJumps: r.earlyJumps, falseStarts: r.falseStarts, ducks: r.ducks, rebased: r.rebased, moved: r.moved, tooClose: round.tooClose }) } });
}
/* Poängen räknas upp på resultatskärmen */
function countUp(el, to) {
  const start = performance.now(), tick = now => { const k = calmMotion.matches ? 1 : Math.min(1, Math.max(0, now - start) / 900); el.textContent = Math.round(to * (1 - (1 - k) ** 3)); if (k < 1 && ui.mode === 'slut') requestAnimationFrame(tick); else el.textContent = to; }; tick(start);
}
/* Medaljen från världens egen bana. Den bästa i rundan visas i resultatet. */
let wonMedal = null;
on.medal = (world, rank) => { newMedal(world, rank); if (better(rank, wonMedal)) wonMedal = rank; };
on.end = async () => {
  const g = game, saved = report(true), climb = g.mode.climb, score = g.score;
  $('slutKlarade').textContent = `${g.cleared} av ${g.total}`; $('slutSvit').textContent = g.best;
  $('slutTredjeNamn').textContent = climb ? 'Nivå' : 'Sekunder'; $('slutTredje').textContent = climb ? g.level : g.mode.seconds;
  $('slutRubrik').textContent = g.cleared === g.total && g.total ? 'Helt felfritt!' : climb ? `Du nådde nivå ${g.level}!` : 'Bra spurtat!';
  const next = nextPlayer(); $('igen').lastElementChild.textContent = next ? `Nästa: ${next.name}` : 'Spela igen'; $('slutTips').textContent = next ? `${next.name}: håll upp båda händerna över huvudet när du står på plats.` : 'Håll upp båda händerna över huvudet för att spela igen.';
  $('slutFynd').lastElementChild.replaceChildren(...g.tally.finds.map(([, id]) => { const f = document.createElement('figure'), name = document.createElement('figcaption'); name.textContent = worldOf(id).things[id]; f.append(icon(id), name); return f; })); show('slutFynd', g.tally.finds.length > 0);
  show('slutMedalj', !!wonMedal); if (wonMedal) { $('slutMedalj').lastElementChild.textContent = CONFIG.miljo[env.name].own; $('slutMedalj').firstElementChild.replaceWith(medalIcon(wonMedal)); }
  show('slutTips', g.byCamera); show('placering', false);
  setMode('slut'); countUp($('slutPoang'), score); sound.end(); resetRound({ auto: true });      // figuren firar bakom resultatet
  const id = round.newest, res = await saved;
  if (id !== round.newest || ui.mode !== 'slut' || people.who.id === null) return;
  $('placering').textContent = !res ? 'Servern svarar inte. Rundan sparas så fort den är tillbaka.' : !res.counts ? 'Rundor utan kamera räknas inte på topplistan.'
    : res.record && res.before !== null ? `Nytt personligt rekord! Plats ${res.place} på listan.` : `Plats ${res.place} på listan.`;
  show('placering', true); if (res?.record && res.before !== null) { round.record = true; ui.since = performance.now(); sound.streak(); }   // firandet börjar om
};
// Fjälltoppen räknas även när man slutar i förtid. En avbruten tidsrunda loggas men räknas inte.
$('pausMeny').onclick = () => { if (ui.mode === 'paus' && !game.auto) report(game.mode.climb); goMenu(); };
$('startTangent').onclick = () => { sound.unlock(); game.byCamera = false; startRound(); };
$('slutMeny').onclick = () => goMenu();
$('pausknapp').onclick = () => pause(); $('fortsatt').onclick = resume; $('igen').onclick = playAgain;
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('scen').addEventListener('webglcontextlost', () => pause('Bilden kommer strax tillbaka.'));      // grafikkortet kan släppa taget, till exempel när datorn har sovit. three.js bygger upp allt igen.
