/* Knyter ihop allt: läser in gränssnittet och driver spelloopen. */
import { watchVersion } from './ui/uppdatering.js';
import { CONFIG } from './config.js';
import { clamp, smooth, store } from './util.js';
import { tracker, reader, track, crowded, pace } from './tracker.js';
import { env, kvalitet, bild, moveWorld, setWeather } from './world.js';
import { draw } from './grafik/ritare.js';
import { confetti, updateEffects } from './effekter.js';
import { restLife, updateLife } from './liv/liv.js';
import { moveAmbience } from './liv/ljudmiljo.js';
import { updatePal } from './samling.js';
import { tryRide } from './krafter.js';
import { dance, updateAvatar } from './avatar.js';
import { arriving, player, game, jump, setLane, step, show, nextCue, powerReady, usePower, runStep } from './game.js';
import { bigText, showError, ui } from './ui/skarm.js';
import { people, showPlayers } from './ui/spelare.js';
import { chooseMiljo, goMenu } from './ui/meny.js';
import { calibration, oneLeg, powers, runner } from './ui/kalibrering.js';
import { countDown, countIn, round, running } from './ui/runda.js';
import { updateHud } from './ui/hud.js';
import './ui/samling.js';
import './ui/butik.js';
import './ui/topplista.js';
import './ui/styrning.js';
import { tryTrail } from './spar.js';
import { updateCamera, view } from './kamera.js';
import { sound } from './sound.js';
import { hideBoard, restBoard, wheelSound } from './bradan/brada.js';
import { dropScene } from './scener/scener.js';
import { prepare, prepared } from './forbered.js';
import { traning } from './traning/lage.js';
import './traning/ui.js';

/* I omklädningsrummet, på resultatskärmen och före starten av en ny runda står banan still men lever, och figuren visar upp sig framför kameran.
   I omklädningsrummet vänder hen sig runt då och då, så att även ryggsäcken syns. */
const RESTING = { x: 0, y: 0, vx: 0, air: 0, duck: 0, stumble: 0, cadence: 5, auto: true, idle: true, turn: 0, gesture: undefined }; let party = 0;
/* I butiken vänds den sida fram där saken syns: ryggen för manteln, och ett varv runt för åkdonen */
const turnFor = (vy, t) => (vy === 'spar' ? Math.PI - 0.5 : vy === 'bak' ? Math.PI + 0.55 * Math.sin(t * 0.8) : vy === 'akdon' ? 0.9 + t * 0.45 : 0.35 * Math.sin(t * 0.7));
function rest(dt, t) {
  const done = ui.mode === 'slut', shop = ui.mode === 'butik'; moveWorld(0, dt); updateEffects(dt, game, player, 0, null); restLife(dt, !done ? 0.2 : round.record ? 1 : 0.6); updatePal(dt, player, game, done || (shop && ui.vy === 'van') ? 'vila' : 'dold', 0.3 + (shop ? 0.45 * Math.sin(t * 0.8) : 0));
  RESTING.x = player.x; RESTING.turn = shop ? turnFor(ui.vy, t) : done ? 0.32 : 0.35 * Math.sin(t * 0.7) + Math.PI * 2 * smooth(0, 1, clamp((t % 14 - 9) / 4, 0, 1)); RESTING.ride = shop ? ui.akdon : null; RESTING.gesture = RESTING.ride ? null : done && t < 2.6 ? 'jubel' : done && t < 14 && dance ? dance : shop && ui.vy === 'dans' ? dance : shop && ui.vy === 'spar' ? 'jogga' : undefined; updateAvatar(dt, RESTING); ui.akdon ? hideBoard() : restBoard(RESTING, shop && ui.vy === 'brada'); tryTrail(dt, player.x, shop && ui.vy === 'spar'); if (shop) tryRide(ui.akdon, RESTING, t);
  if (done && (party -= dt) < 0) { party = t < 3 ? 0.35 : round.record ? 0.9 : 4; confetti(player.x, t < 3 ? 22 : 9); }
}

/* Det som hör till världen byggs i förväg när den har valts, men aldrig mitt i en runda eller en övning */
let built = '';
function buildAhead() { if (env.name === built) return; built = env.name; prepare(() => (ui.mode !== 'spel' || round.counting > 0) && ui.mode !== 'pass' && !calibration.practice).catch(e => console.error(e)); }

/* ---------- Spelloopen ---------- */
const REST = 0.03, HOLD = 0.25; let undrawn = 0, sinceDraw = 0;   // när spårningen inte hinner med: bilden räknas som så här långsam, och ritningen väntar högst så här många sekunder
const STEP = 0.02;                       // simuleringen räknas i små steg, så att den blir likadan på en långsam dator
const loop = { held: false, tick };      // held = någon annan driver spelet framåt med tick(), till exempel när skärmbilder tas
let last = performance.now();
function frame(now) { requestAnimationFrame(frame); const dt = clamp((now - last) / 1000, 0.001, 0.25); last = now; if (!loop.held) tick(dt, now); }
/* För rundan framåt: först reglerna i små steg, sedan allt som syns */
function advance(dt, playing) {
  for (let n = Math.ceil(dt / STEP), i = 0; i < n && running(); i++) step(dt / n);
  const dist = game.dist; show(dt); updateEffects(dt, game, player, dist, playing && round.counting <= 0 ? nextCue() : null); updateLife(dt, game, player, dist); updatePal(dt, player, game);
}
/* En bild: läs av spelaren, för spelet framåt, uppdatera gränssnittet och rita */
function tick(real, now = performance.now(), visible = true) {
  const playing = ui.mode === 'spel', still = ui.mode === 'paus' || game.waiting;
  reader.ease = playing ? arriving() : null;       // precis när hindret är framme räcker en lite mindre rörelse
  reader.want = playing && round.counting <= 0 ? nextCue()?.lane ?? null : null;   // hjälper tolkningen när ett kliv hamnar mitt på gränsen
  reader.idle = !(playing && running());           // loggen räknar bara rörelser som görs medan rundan går
  try { track(performance.now()); } catch (e) { console.error(e); if (traning.on) traning.blind(); else { goMenu(); showError('menyFel', 'Kroppsspårningen stannade. Starta kameran igen.'); } }
  // Vänta om spelaren har gått ur bild
  const lost = playing && game.byCamera && performance.now() - tracker.seenAt > CONFIG.pose.LOST_AFTER * 1000;
  if (lost !== game.waiting) { game.waiting = lost; bigText(lost ? 'Kliv in i bild' : '', true); if (!lost && playing) countIn(); }
  if (playing && !lost && round.counting > 0) countDown(real);
  if (playing && running()) { round.frames++; round.playTime += real; }
  if (game.slowLeft > 0 && (game.slowLeft -= real) <= 0) game.pace = 1;
  const dt = real * game.pace;
  if (traning.on) traning.tick(real);      // träningen har en egen klocka och egna regler, se traning/pass.js
  else if (running()) { try { advance(dt, playing); } catch (e) { console.error(e); if (!dropScene()) throw e; } }
  // Mitt i en runda står allt stilla under 3-2-1, precis som det var när spelaren klev ur bild eller pausade
  else if (!still && !(playing && game.time > 0)) rest(real, (now - ui.since) / 1000);
  if (ui.mode === 'spel') updateHud(); moveAmbience(real, traning.on ? traning.ljud : playing && !lost ? (game.scene ? 0.45 : 1) : 0); sound.roll(...(playing && !lost ? wheelSound() : [0, 300]));
  updateCamera(real); undrawn += dt; sinceDraw += real;
  const early = !loop.held && sinceDraw < pace.gap - 0.004;      // 0,004 = marginal, för skärmens bilder kommer inte på millisekunden
  if (!visible) undrawn = sinceDraw = 0; else if (!early && !(crowded.waiting && undrawn < HOLD)) { draw(undrawn); undrawn = sinceDraw = 0; if (playing && running()) round.drawn++; }
  if (!loop.held) {
    const calm = !['spel', 'pass'].includes(ui.mode); if (!tracker.trial) kvalitet.frame(crowded.slow || pace.gap ? Math.max(real, REST) : real, calm);
    if (!calm && kvalitet.level === 0) pace.add(Math.min(real, 0.1), crowded.slow, tracker.cost); buildAhead();
  }
}

chooseMiljo(store.get('miljo') ?? 'vinter');
requestAnimationFrame(frame); watchVersion();
showPlayers().finally(() => requestAnimationFrame(() => requestAnimationFrame(() => { delete document.body.dataset.byter; })));      // banan tonas fram när allt är på plats

// Handtag för felsökning och tester, till exempel skutt.reader.rise i konsolen
window.skutt = { env, loop, prepared, kvalitet, bild, setWeather, CONFIG, game, player, reader, tracker, calibration, ui, view, step, jump, setLane, nextCue, powers, runner, oneLeg, usePower, powerReady, hitBoss: runStep, runStep, traning, get counting() { return round.counting; }, get who() { return people.who; } };
