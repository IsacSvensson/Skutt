/* Kameran startas, spelaren mäts in och övar rörelserna. Här landar också allt som kameran ser medan man spelar. */
import { CONFIG } from '../config.js';
import { $, clamp, store } from '../util.js';
import { api } from '../api.js';
import { sound, voice } from '../sound.js';
import { StandStill, Practice, PRACTICE_STEPS, PowerReader, RunMeter, OneLeg } from '../reader.js';
import { noGpu } from '../grafik/ritare.js';
import { reader, on as camera, loadTracker, openCamera, closeCamera, listCameras, currentCamera } from '../tracker.js';
import { setAvatarPose } from '../avatar.js';
import { player, game, jump, setLane, resetRound, powerReady, usePower, runStep } from '../game.js';
import { skating } from '../bradan/brada.js';
import { bigText, flashText, setMode, show, showError, ui } from './skarm.js';
import { people } from './spelare.js';
import { goMenu } from './meny.js';
import { countIn, round, settleBody, startRound } from './runda.js';
import { traning } from '../traning/lage.js';
import { plats } from '../traning/matt.js';

export const powers = new PowerReader(), runner = new RunMeter(), oneLeg = new OneLeg();   // runner = löpningen på stället, i jakten och när bossen är yr

let redo = false;
let startId = 0; // gör att Avbryt under laddningen verkligen avbryter
/* then = det som ska hända efter kalibreringen i stället för att en runda börjar. strict = hela kroppen ska synas. */
export async function startWithCamera({ then = null, strict = false } = {}) {
  const id = ++startId, say = t => { $('laddText').textContent = t; }; let cameraOk = false;
  showError('menyFel', ''); setMode('laddar'); say('Väntar på att du godkänner kameran …'); $('laddStapel').style.width = '0';
  try {
    const model = loadTracker(f => { $('laddStapel').style.width = f * 100 + '%'; if (cameraOk) say(f < 1 ? `Laddar kroppsspårningen, ${Math.round(f * 100)} %` : 'Startar kroppsspårningen …'); }, !noGpu);
    model.catch(() => {}); // felet hanteras nedan
    await openCamera(); cameraOk = true;
    say('Laddar kroppsspårningen …'); await model;
    if (id !== startId) return closeCamera();
    const { who } = people; game.byCamera = true; keepAwake(true); showCameras(); reader.setLimits(who.limits ?? {});
    calibration.open(!strict && (redo || (!who.limits && who.id !== null)), { then, strict }); redo = false;
  } catch (e) {
    if (id !== startId) return;
    console.warn(e); goMenu();
    showError('menyFel', cameraOk ? 'Kroppsspårningen gick inte att ladda. Försök igen.' : e.message);
  }
}
$('startKamera').onclick = () => { sound.unlock(); redo = false; startWithCamera(); };
$('ovaIgen').onclick = () => { sound.unlock(); redo = true; startWithCamera(); };
$('laddAvbryt').onclick = () => { startId++; goMenu(); };

/* Hindrar skärmen från att släckas medan kameran är igång */
let wake = null, wantWake = false;
export async function keepAwake(yes) {
  wantWake = yes;
  try { if (!yes) { const w = wake; wake = null; await w?.release(); } else if (!wake || wake.released) { const w = await navigator.wakeLock?.request('screen'); if (wantWake) wake = w; else await w?.release(); } } catch { /* stöds inte, eller batterisparläge */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && wantWake) keepAwake(true); });

async function showCameras() {
  const list = await listCameras(), now = currentCamera(); show('kameraRad', list.length > 1);
  $('kameraVal').replaceChildren(...list.map((d, i) => new Option(d.label || `Kamera ${i + 1}`, d.deviceId, false, d.deviceId === now)));
}
$('kameraVal').onchange = async () => {
  store.set('kameraId', $('kameraVal').value); reader.base = null; calibration.stop(); calibration.view(); closeCamera();
  try { await openCamera(); keepAwake(true); showCameras(); } catch (e) { goMenu(); showError('menyFel', e.message); }
};

const TIPS = $('kalTips').textContent;
const TASKS = { hoppa: ['hoppa', 'Hoppa högt!'], hoppa2: ['hoppa', 'Ett hopp till!'], ducka: ['ducka', 'Ducka djupt och res dig igen!'], vanster: ['vanster', 'Ta ett steg åt vänster och stanna'],
  hoger: ['hoger', 'Ta ett steg åt höger och stanna'], mitten: ['mitten', 'Gå tillbaka till mitten'] };
/* Två delar: först står man still i tre sekunder, sedan kommer övningen om den behövs */
export const calibration = {
  running: false, practice: null, wants: false, resume: false, then: null, strict: false, still: new StandStill(), shown: 0,
  open(wants, { resume = false, then = null, strict = false } = {}) { this.stop(); Object.assign(this, { wants, resume, then, strict }); this.view(); setMode('kalibrering'); this.say('Letar efter dig …'); },
  view() {
    const p = this.practice;
    $('kalRubrik').textContent = p ? 'Visa vad du kan!' : this.strict ? 'Ställ dig så att hela du syns' : 'Ställ dig framför kameran';
    $('kalTips').textContent = this.strict ? 'Räkna med ungefär tre meter till kameran, med plats för händerna ovanför huvudet. Ha skor eller bara fötter, inte strumpor. Plocka undan på golvet, ställ en stadig stol inom räckhåll och ha gärna vatten nära.' : TIPS;
    $('kalPanel').classList.toggle('ovar', !!p); document.body.classList.toggle('ovar', !!p); $('kalIkon').toggleAttribute('hidden', !p); if (p) show('kameraRad', false);
    show('kalibrera', !p); show('hoppaOver', !!p); show('ovStapel', !!p); show('kalTips', !p);
  },
  start() { this.running = true; this.shown = 0; this.still.restart(); $('kalibrera').disabled = true; },
  stop() { this.running = false; this.practice = null; $('kalibrera').disabled = false; bigText(''); },
  say(text) { if ($('kalStatus').textContent !== text) $('kalStatus').textContent = text; },
  seen(m, dt) {
    if (this.practice) return this.train(m, dt);
    const cramped = this.strict ? plats(m) : ''; if (cramped) { this.say(cramped); this.shown = 0; if (this.running) { this.still.restart(); bigText(''); } return; }
    const r = this.running ? this.still.add(m, dt) : new StandStill().add(m, 0);
    if (r.problem) { this.say(r.problem); this.shown = 0; if (this.running) bigText(''); return; }
    if (!this.running) return this.say('Vi ser dig! Tryck på Jag är redo och stå rakt och stilla.');
    if (r.wobble) { this.shown = 0; return this.say('Du rörde dig lite. Vi räknar ned igen.'); }
    if (r.count) { if (r.count !== this.shown) { this.shown = r.count; bigText(String(r.count)); sound.tick(); this.say('Stå rakt och stilla …'); } return; }
    reader.setBase(r.base); sound.go();
    if (!this.wants) return this.done();
    this.stop(); this.practice = new Practice(reader.base); this.view(); resetRound({ auto: true, demo: true }); this.task();
  },
  task() { const [icon, text] = TASKS[this.practice.step]; this.say(text); $('kalIkon').firstElementChild.setAttribute('href', '#i-' + icon); this.demoAt = 0; voice.say(text); $('ovStapel').firstElementChild.style.width = this.practice.i / PRACTICE_STEPS.length * 100 + '%'; },
  train(m, dt) {
    if ((this.demoAt -= dt) < 0) { this.demoAt = 2.2; this.demo(); }
    const r = this.practice.add(m, dt);
    if (!r.stepped) return;
    if (r.ok) { sound.score(this.practice.i); flashText('Bra!'); }
    if (!r.done) return this.task();
    const { who } = people; who.limits = this.practice.limits(); reader.setLimits(who.limits); saveLimits(who); this.done();
  },
  // Figuren visar rörelsen om och om igen
  demo() {
    const s = this.practice.step;
    if (s.startsWith('hoppa')) jump(); else if (s === 'ducka') player.duckUntil = game.time + 0.9; else player.lane = { vanster: 0, hoger: 2, mitten: 1 }[s];
  },
  done() { const { resume, then } = this; this.stop(); this.view(); if (then) return then(); if (!resume) return startRound(); setMode('spel'); countIn(); },
  lost() { if (this.practice) return this.say('Kliv in i bild, så fortsätter vi.'); this.say('Letar efter dig … Ställ dig så att hela ' + (this.strict ? 'kroppen' : 'överkroppen') + ' syns.'); if (this.running) { this.shown = 0; this.still.restart(); bigText(''); } },
};
async function saveLimits(p) { if (p.id !== null) try { await api('PATCH', 'profiles/' + p.id, { limits: p.limits }); } catch (e) { console.warn('Gränserna sparades inte:', e.message); } }
$('kalibrera').onclick = () => { sound.unlock(); calibration.start(); };
$('hoppaOver').onclick = () => calibration.done();
$('kalTillbaka').onclick = () => goMenu();
export function recalibrate() { calibration.open(false, { resume: true }); calibration.start(); }
$('kalibreraOm').onclick = $('pausKalibrera').onclick = recalibrate;

/* ---------- Det kameran ser ---------- */
/* Loggar ett försök till superkraft. used = kraften, eller null om den aldrig användes. */
export function endTry(used) { if (game.tally.tries.length < 8) game.tally.tries.push(powers.summary(used)); powers.reset(); }
let toldAt = 0, known = 0;       // known = missarna som inte berodde på att barnet stod för nära
camera.seen = (m, dt, move, world) => {
  if (ui.mode === 'kalibrering') calibration.seen(m, dt); else if (traning.on) return traning.seen(dt);
  if (move && ui.mode === 'spel' && game.byCamera) { if (round.counting > 0 || game.waiting) settleBody(m); else play(m, dt, move); }
  setAvatarPose(world); updateHandsUp(m.handsUp, dt);
};
function play(m, dt, move) {
  m.hands.forEach((up, i) => { if (up) player.handAt[i] = game.time; });
  if (game.scene?.running && runner.add(m, dt)) runStep();
  if (powerReady()) { const name = powers.update(m, dt, move.laneChanged || move.ducking, skating()); if (name && usePower(name)) endTry(name); else if (name) { powers.held = 0; powers.steps = []; } }
  const misses = game.total - game.cleared; if (!reader.close || misses < known) known = misses;
  if (misses > known && performance.now() - toldAt > CONFIG.pose.CLOSE_EVERY * 1000) { toldAt = performance.now(); known = misses; round.tooClose++; flashText('Backa lite!'); voice.say('Backa lite'); }
  game.still.see(m.x * m.aspect / reader.home, m.y / reader.home, game.time, !!m.knee || m.hands.some(Boolean));
  if (move.jumped) jump();
  const held = !!(game.grind || game.scene?.slides); if (skating()) balance(m, dt, held); if (move.laneChanged || (slid && !held)) setLane(move.lane); slid = held;       // efter räcket står figuren där barnet står
  player.duckCam = move.ducking;
  game.recorder?.sample(game.time, reader.rise, reader.offset, move.lane);
}
/* Balansen i skateboardvärlden: vilket ben som är lyft, och hur mycket barnet lutar. Den som tar ett steg åt sidan i stället för att luta sig får det också räknat, en stund. */
let slid = false, shift = 0;
function balance(m, dt, sliding) {
  const p = player; p.legOn = oneLeg.add(m, dt); if (oneLeg.side) p.leg = oneLeg.side; if (!sliding) shift = reader.offset; else shift += (reader.offset - shift) * dt * 0.9;
  const step = (reader.offset - shift) / CONFIG.balance.shift; p.lean = Math.abs(step) > Math.abs(reader.lean) ? step : reader.lean;
}
camera.lost = dt => { if (ui.mode === 'kalibrering') calibration.lost(); else if (traning.on) return traning.lost(dt); updateHandsUp(false, dt); };
camera.unplugged = () => { if (traning.on) return traning.blind(); if (['spel', 'paus', 'kalibrering'].includes(ui.mode)) { goMenu(); showError('menyFel', 'Kameran kopplades ifrån. Anslut den och starta igen.'); } };

/* Båda händerna över huvudet i en sekund "trycker" på den röda knappen, så att man slipper gå fram till datorn */
let handsHeld = 0, handsBlocked = false;
function updateHandsUp(up, dt) {
  const btn = { kalibrering: calibration.practice ? null : $('kalibrera'), slut: $('igen'), paus: $('fortsatt') }[ui.mode];
  if (!up) handsBlocked = false;
  handsHeld = btn && up && !btn.disabled && !handsBlocked && performance.now() - ui.since > 1200 ? handsHeld + dt : 0;
  btn?.style.setProperty('--hold', clamp(handsHeld, 0, 1).toFixed(2));
  if (handsHeld >= 1) { handsHeld = 0; handsBlocked = true; btn.style.setProperty('--hold', 0); btn.click(); }
}
