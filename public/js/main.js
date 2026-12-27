/* Gränssnittet: menyer, kalibrering, tangentbord och spelloopen som knyter ihop allt. */
import { CONFIG } from './config.js';
import { $, clamp, mix, damp, smooth, store, calmMotion } from './util.js';
import { sound, voice } from './sound.js';
import { api, saveRound, sendQueue } from './api.js';
import { plus } from './figur.js';
import { portrait, LOOK } from './karaktar.js';
import { modeFrom } from './rules.js';
import { StandStill, Settle, PowerReader, RunMeter, Practice, PRACTICE_STEPS } from './reader.js';
import { tracker, reader, on as camera_, loadTracker, openCamera, closeCamera, track, listCameras, currentCamera } from './tracker.js';
import { env, setMiljo, V3, renderer, scene, camera, sun } from './world.js';
import { updateEffects } from './effekter.js';
import { icon, setPal, updatePal } from './samling.js';
import { dress, setAvatarPose, updateAvatar } from './avatar.js';
import { player, game, on, jump, setLane, resetRound, step, nextCue, powerReady, usePower, hitBoss, bossDone, runStep, chaseDone, bonusDone } from './game.js';

const ui = { mode: 'vem', since: 0 };
const GUEST = { id: null, name: 'Gäst', ...LOOK, limits: null, found: [], pal: null };
let who = GUEST, players = [];
const powers = new PowerReader(), runner = new RunMeter();   // runner = löpningen när bossen är trött
const choice = name => document.querySelector(`input[name=${name}]:checked`).value;
const chosenMode = () => (choice('lage') === 'fjall' ? 'fjall' : `tid-${choice('tid')}-${choice('tempo')}`);
const show = (id, visible) => { $(id).hidden = !visible; };
const showError = (id, text) => { $(id).textContent = text; show(id, !!text); };

function setMode(mode) {
  ui.mode = mode; ui.since = performance.now();
  document.body.dataset.lage = mode;
  document.querySelectorAll('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== mode; });
  // Kamerabilden är stor under kalibreringen och liten i hörnet annars
  if (mode === 'kalibrering') $('kalPlats').append($('kamera'), $('stort')); else { $('pip').prepend($('kamera')); document.body.append($('stort')); }
  $('kalibreraOm').hidden = $('pausKalibrera').hidden = !game.byCamera;
  document.activeElement?.blur();
  bigText('');
}

/* ---------- Spelare ---------- */
async function showPlayers() {
  setMode('vem'); showError('vemFel', '');
  let list = [];
  try { list = players = await api('GET', 'profiles'); sendQueue(); }
  catch { showError('vemFel', 'Servern svarar inte, så poäng kan inte sparas just nu. Det går att spela som gäst.'); }
  const buttons = list.map(p => { const b = document.createElement('button'); b.append(portrait(p), p.name); b.onclick = () => choosePlayer(p); return b; });
  const add = document.createElement('button'); add.id = 'nySpelare'; add.append(plus(), 'Ny spelare');
  add.onclick = () => openDresser(null);
  if ($('vemFel').hidden) buttons.push(add);
  $('spelare').replaceChildren(...buttons);
  show('gast', true);                    // först nu fungerar knappen
}
function choosePlayer(p) {
  if (p.id !== null && !players.some(x => x.id === p.id)) players = [...players, p];
  setPlayer(p); showTurns(); goMenu();
}
function setPlayer(p) {
  who = p; dress(p); loadSaved(p); setPal(p.pal); store.set('spelare', p.id === null ? null : String(p.id));
  $('menyNamn').textContent = p.id === null ? 'Hej!' : `Hej ${p.name}!`; $('menyFigur').replaceChildren(portrait(p)); show('andra', p.id !== null);
}

/* Samlingen sparas på servern. Svarar den inte ligger fynden kvar på datorn och skickas nästa gång spelaren väljs. */
const worldOf = id => Object.values(CONFIG.finds.worlds).find(w => id in w.things), hasAll = (p, w) => Object.keys(w.things).every(id => p.found.includes(id));
function loadSaved(p) {
  p.found ??= []; p.pal ??= null; if (p.id === null) return;
  const extra = (store.get('fynd.' + p.id) ?? '').split(',').filter(id => id && !p.found.includes(id)); if (extra.length) { p.found.push(...extra); save(p, { found: extra }); }
}
async function save(p, body) {
  if (p.id === null) return; if (body.found) store.set('fynd.' + p.id, p.found.join());
  try { await api('PATCH', 'profiles/' + p.id, body); if (body.found) store.set('fynd.' + p.id, ''); } catch (e) { console.warn('Samlingen sparades inte:', e.message); }
}
on.find = id => {
  const w = worldOf(id); if (!who.found.includes(id)) who.found.push(id); const n = Object.keys(w.things).filter(x => who.found.includes(x)).length, all = n === Object.keys(w.things).length;
  if (all) { who.pal = w.pal; setPal(w.pal); sound.win(); }
  flashText(all ? `${w.palName} följer med!` : `${w.things[id]}! ${n} av 5`, all ? 2600 : 1700); save(who, { found: [id], ...(all && { pal: w.pal }) });
};
let samlingFrom = 'meny';
function openSamling(from) { samlingFrom = from; setMode('samling'); fillSamling(); }
function fillSamling() {
  const worlds = Object.entries(CONFIG.finds.worlds), total = worlds.flatMap(([, w]) => Object.keys(w.things)).filter(id => who.found.includes(id)).length;
  $('samlingText').textContent = `${total} av 25 hittade. Hitta alla fem i en värld, så får du en följeslagare.` + (who.id === null ? ' Som gäst sparas inget.' : '');
  $('samling').replaceChildren(...worlds.map(([name, w]) => {
    const row = document.createElement('div'), title = document.createElement('strong'), all = hasAll(who, w), n = Object.keys(w.things).filter(id => who.found.includes(id)).length;
    title.textContent = document.querySelector(`input[name=miljo][value=${name}]`).nextElementSibling.textContent; const count = document.createElement('small'); count.textContent = `${n} av 5`; title.append(count);
    const things = Object.entries(w.things).map(([id, label]) => { const known = who.found.includes(id), d = document.createElement('div'); d.className = 'sak'; d.title = known ? label : 'Inte hittad än'; d.setAttribute('role', 'img'); d.setAttribute('aria-label', d.title); d.append(icon(id, known)); return d; });
    const b = document.createElement('button'), on = who.pal === w.pal; b.className = 'van'; b.disabled = !all; b.setAttribute('aria-pressed', on); b.dataset.pal = w.pal; b.append(icon(w.pal, all), all ? (on ? 'Följer med' : w.palName) : 'Hemlig'); b.setAttribute('aria-label', all ? `${w.palName}, ${on ? 'följer med' : 'välj som följeslagare'}` : 'Hemlig följeslagare');
    b.onclick = () => { who.pal = on ? null : w.pal; setPal(who.pal); save(who, { pal: who.pal }); fillSamling(); };
    row.append(title, ...things, b); return row;
  }));
}
$('visaSamling').onclick = () => openSamling('meny'); $('samlingTillbaka').onclick = () => setMode(samlingFrom);

/* Turas om: de valda spelarna spelar en runda var, utan att kameran stängs */
let turns = new Set();
function showTurns() {
  if (!turns.has(who.id)) turns = new Set([who.id]);
  show('turas', who.id !== null && players.length > 1);
  $('turval').replaceChildren(...players.map(p => {
    const l = document.createElement('label'), box = document.createElement('input'); box.type = 'checkbox'; box.checked = turns.has(p.id); box.disabled = p.id === who.id;
    box.onchange = () => { box.checked ? turns.add(p.id) : turns.delete(p.id); }; l.append(box, portrait(p), p.name); return l;
  }));
}
function nextPlayer() {
  const list = players.filter(p => turns.has(p.id)), i = list.findIndex(p => p.id === who.id);
  return game.byCamera && who.id !== null && list.length > 1 ? list[(i + 1) % list.length] : null;
}
function playAgain() {
  const next = nextPlayer(); if (!next) return startRound(true);
  setPlayer(next); reader.setLimits(next.limits ?? {});
  calibration.open(!next.limits); calibration.start(); $('kalRubrik').textContent = `${next.name}s tur!`;
}
/* Omklädningsrummet: en ny spelare, eller nytt utseende för den som redan finns */
let dressing = null;
const LOOKS = ['jacket', 'hat', 'hair', 'hairColor', 'skin'], chosenLook = () => Object.fromEntries(LOOKS.map(k => [k, choice(k)])), preview = () => dress(chosenLook());
function openDresser(p) {
  dressing = p; $('nyNamn').value = p?.name ?? ''; $('nyRubrik').textContent = p ? 'Ändra figur' : 'Ny spelare'; showError('nyFel', '');
  const look = { ...LOOK, ...p }; for (const k of LOOKS) { const all = [...document.querySelectorAll(`input[name=${k}]`)]; (all.find(r => r.value === look[k]) ?? all[0]).checked = true; }
  resetRound({ auto: true, demo: true }); setMode('ny'); preview(); if (!p) $('nyNamn').focus();
}
$('andra').onclick = () => openDresser(who);
$('nyPanel').addEventListener('change', preview);
$('nyPanel').onsubmit = async e => {
  e.preventDefault();
  const body = { name: $('nyNamn').value, ...chosenLook() }, old = dressing;
  try { const p = await api(old ? 'PATCH' : 'POST', old ? 'profiles/' + old.id : 'profiles', body); players = players.map(x => (x.id === p.id ? p : x)); choosePlayer(p); }
  catch (err) { showError('nyFel', err.status ? err.message : 'Servern svarar inte. Försök igen.'); }
};
$('nyAvbryt').onclick = () => { dress(who); if (dressing) goMenu(); else { resetRound({ auto: true }); showPlayers(); } };
$('gast').onclick = () => choosePlayer(GUEST);
$('byt').onclick = () => { leaveCamera(); showPlayers(); };

/* ---------- Meny och topplista ---------- */
function leaveCamera() { calibration.stop(); game.byCamera = false; closeCamera(); reader.base = null; keepAwake(false); }
function goMenu() { leaveCamera(); showError('menyFel', ''); show('ovaIgen', !!who.limits); setMode('meny'); resetRound({ auto: true }); }
document.querySelectorAll('input[name=lage]').forEach(r => { r.onchange = () => { show('tidVal', choice('lage') === 'tid'); show('extraRad', choice('lage') === 'fjall'); }; });

for (const key of ['fjall', ...[60, 90, 180].flatMap(s => ['lugnt', 'lagom', 'snabbt'].map(t => `tid-${s}-${t}`))]) $('listLage').add(new Option(modeFrom(key).name, key));
let listFrom = 'meny', newest = null, listId = 0;
function openList(from) { listFrom = from; $('listLage').value = from === 'slut' ? lastKey : chosenMode(); setMode('topplista'); fillList(); }
async function fillList() {
  const id = ++listId; let rows = [];
  $('lista').replaceChildren(); show('listText', false);
  try { rows = await api('GET', `toplist?mode=${$('listLage').value}&scope=${choice('scope')}`); if (id !== listId) return; if (!rows.length) { $('listText').textContent = 'Ingen har spelat med kamera här ännu. Bli först!'; show('listText', true); } }
  catch { if (id !== listId) return; $('listText').textContent = 'Servern svarar inte. Försök igen om en stund.'; show('listText', true); }
  $('lista').replaceChildren(...rows.map((r, i) => {
    const li = document.createElement('li'), name = document.createElement('span'), small = document.createElement('small'), score = document.createElement('b');
    li.classList.toggle('nyss', r.id === newest);
    small.textContent = (r.level > 1 ? `Nivå ${r.level}, ` : '') + new Date(r.startedAt).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' });
    name.append(r.name, small); score.textContent = r.score; li.append(String(i + 1), portrait(r), name, score); return li;
  }));
}
$('visaLista').onclick = () => openList('meny'); $('slutLista').onclick = () => openList('slut');
$('listTillbaka').onclick = () => setMode(listFrom);
$('listLage').onchange = fillList; document.querySelectorAll('input[name=scope]').forEach(r => { r.onchange = fillList; });

/* ---------- Kamera, kalibrering och övning ---------- */
let redo = false;
let startId = 0; // gör att Avbryt under laddningen verkligen avbryter
async function startWithCamera() {
  const id = ++startId, say = t => { $('laddText').textContent = t; }; let cameraOk = false;
  showError('menyFel', ''); setMode('laddar'); say('Väntar på att du godkänner kameran …'); $('laddStapel').style.width = '0';
  try {
    const model = loadTracker(f => { $('laddStapel').style.width = f * 100 + '%'; if (cameraOk) say(f < 1 ? `Laddar kroppsspårningen, ${Math.round(f * 100)} %` : 'Startar kroppsspårningen …'); });
    model.catch(() => {}); // felet hanteras nedan
    await openCamera(); cameraOk = true;
    say('Laddar kroppsspårningen …'); await model;
    if (id !== startId) return closeCamera();
    game.byCamera = true; keepAwake(true); showCameras(); reader.setLimits(who.limits ?? {});
    calibration.open(redo || (!who.limits && who.id !== null)); redo = false;
  } catch (e) {
    if (id !== startId) return;
    console.warn(e); goMenu();
    showError('menyFel', cameraOk ? 'Kroppsspårningen gick inte att ladda. Försök igen.' : e.message);
  }
}

/* Hindrar skärmen från att släckas medan kameran är igång */
let wake = null, wantWake = false;
async function keepAwake(yes) {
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

const TASKS = { hoppa: ['hoppa', 'Hoppa högt!'], hoppa2: ['hoppa', 'Ett hopp till!'], ducka: ['ducka', 'Ducka djupt och res dig igen!'], vanster: ['vanster', 'Ta ett steg åt vänster och stanna'],
  hoger: ['hoger', 'Ta ett steg åt höger och stanna'], mitten: ['mitten', 'Gå tillbaka till mitten'] };
/* Två delar: först står man still i tre sekunder, sedan kommer övningen om den behövs */
const calibration = {
  running: false, practice: null, wants: false, resume: false, still: new StandStill(), shown: 0,
  open(wants, resume = false) { this.stop(); Object.assign(this, { wants, resume }); this.view(); setMode('kalibrering'); this.say('Letar efter dig …'); },
  view() {
    const p = this.practice;
    $('kalRubrik').textContent = p ? 'Visa vad du kan!' : 'Ställ dig framför kameran';
    $('kalPanel').classList.toggle('ovar', !!p); document.body.classList.toggle('ovar', !!p); $('kalIkon').toggleAttribute('hidden', !p); if (p) show('kameraRad', false);
    show('kalibrera', !p); show('hoppaOver', !!p); show('ovStapel', !!p); show('kalTips', !p);
  },
  start() { this.running = true; this.shown = 0; this.still.restart(); $('kalibrera').disabled = true; },
  stop() { this.running = false; this.practice = null; $('kalibrera').disabled = false; bigText(''); },
  say(text) { if ($('kalStatus').textContent !== text) $('kalStatus').textContent = text; },
  seen(m, dt) {
    if (this.practice) return this.train(m, dt);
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
    who.limits = this.practice.limits(); reader.setLimits(who.limits); saveLimits(who); this.done();
  },
  // Figuren visar rörelsen om och om igen
  demo() {
    const s = this.practice.step;
    if (s.startsWith('hoppa')) jump(); else if (s === 'ducka') player.duckUntil = game.time + 0.9; else player.lane = { vanster: 0, hoger: 2, mitten: 1 }[s];
  },
  done() { const { resume } = this; this.stop(); this.view(); if (!resume) return startRound(); setMode('spel'); countIn(); },
  lost() { if (this.practice) return this.say('Kliv in i bild, så fortsätter vi.'); this.say('Letar efter dig … Ställ dig så att hela överkroppen syns.'); if (this.running) { this.shown = 0; this.still.restart(); bigText(''); } },
};
async function saveLimits(p) { if (p.id !== null) try { await api('PATCH', 'profiles/' + p.id, { limits: p.limits }); } catch (e) { console.warn('Gränserna sparades inte:', e.message); } }

const endTry = used => { if (game.tally.tries.length < 8) game.tally.tries.push(powers.summary(used)); powers.reset(); };
camera_.seen = (m, dt, move, world) => {
  if (ui.mode === 'kalibrering') calibration.seen(m, dt);
  if (move && ui.mode === 'spel' && game.byCamera && (counting > 0 || game.waiting)) { if (counting > 0) settle.add(m, performance.now() / 1000); syncBody(); }
  else if (move && ui.mode === 'spel' && game.byCamera) {
    m.hands.forEach((up, i) => { if (up) player.handAt[i] = game.time; });
    if ((game.boss?.tired || game.chase?.running) && runner.add(m, dt)) { hitBoss(); runStep(); }
    if (powerReady()) { const name = powers.update(m, dt, move.laneChanged || move.ducking); if (name && usePower(name)) endTry(name); else if (name) { powers.held = 0; powers.steps = []; } }
    if (reader.close && performance.now() - toldAt > CONFIG.pose.CLOSE_EVERY * 1000) { toldAt = performance.now(); tooClose++; flashText('Backa lite!'); voice.say('Backa lite'); }
    if (move.jumped) jump();
    if (move.laneChanged) setLane(move.lane);
    player.duckCam = move.ducking;
    game.recorder?.sample(game.time, reader.rise, reader.offset, move.lane);
  }
  setAvatarPose(world); updateHandsUp(m.handsUp, dt);
};
camera_.lost = dt => { if (ui.mode === 'kalibrering') calibration.lost(); updateHandsUp(false, dt); };
camera_.unplugged = () => { if (['spel', 'paus', 'kalibrering'].includes(ui.mode)) { goMenu(); showError('menyFel', 'Kameran kopplades ifrån. Anslut den och starta igen.'); } };

/* Båda händerna över huvudet i en sekund "trycker" på den röda knappen, så att man slipper gå fram till datorn */
let handsHeld = 0, handsBlocked = false;
function updateHandsUp(up, dt) {
  const btn = { kalibrering: calibration.practice ? null : $('kalibrera'), slut: $('igen'), paus: $('fortsatt') }[ui.mode];
  if (!up) handsBlocked = false;
  handsHeld = btn && up && !btn.disabled && !handsBlocked && performance.now() - ui.since > 1200 ? handsHeld + dt : 0;
  btn?.style.setProperty('--hold', clamp(handsHeld, 0, 1).toFixed(2));
  if (handsHeld >= 1) { handsHeld = 0; handsBlocked = true; btn.style.setProperty('--hold', 0); btn.click(); }
}

/* ---------- Runda ---------- */
/* 3-2-1 innan spelet fortsätter efter paus, omkalibrering eller när spelaren kommer tillbaka i bild */
let counting = 0, countShown = 0, settle = new Settle(), toldAt = 0, tooClose = 0;
function syncBody() { if (game.byCamera) { if (!game.chase?.turned) player.lane = reader.lane; player.duckCam = reader.ducking; } }
function countIn() { counting = CONFIG.countIn; countShown = 0; settle = new Settle(); player.duckKey = false; syncBody(); }
function countDown(dt) {
  const n = Math.ceil(counting); if (n !== countShown) { countShown = n; bigText(String(n)); sound.tick(); }
  counting -= dt; if (counting > 0) return;
  counting = 0; const b = game.byCamera && settle.base(); if (b) reader.setBase(b, reader.home); syncBody(); flashText('Kör!'); sound.go();
}

let lastKey = 'fjall', startedAt = 0, frames = 0, playTime = 0;
function startRound(again = false) {
  lastKey = chosenMode(); startedAt = Date.now(); frames = playTime = 0; newest = null; counting = 0; powers.reset();
  if (game.byCamera) { const b = reader.base; reader.setBase(b, reader.home); tooClose = 0; }
  resetRound({ key: lastKey, lane: game.byCamera ? reader.lane : 1, limits: reader.limits, bosses: $('bossar').checked, events: [$('jakter').checked && 'jakt', $('bonus').checked && 'bonus'].filter(Boolean), heat: +store.get('jakt.' + who.id) || 0,
    finds: Object.keys(CONFIG.finds.worlds[env.name].things).filter(id => !who.found.includes(id)) });
  $('hjartan').replaceChildren(...Array.from({ length: game.mode.hearts }, () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 48 48'); s.innerHTML = '<use href="#i-hjarta"/>'; return s; }));
  document.body.classList.remove('medBoss', 'medJakt', 'medBonus'); show('boss', false); show('hjartan', game.mode.climb); show('niva', game.mode.climb); show('tid', !game.mode.climb); $('nivaText').textContent = 'Nivå 1';
  on.score(); setMode('spel');
  if (again && game.byCamera) countIn(); else { flashText('Kör!'); sound.go(); }   // en ny runda börjar med 3-2-1, då mäts normalläget om
}
function pause(text = 'Spelet väntar på dig.') { if (ui.mode !== 'spel') return; $('pausText').textContent = text; setMode('paus'); }
function resume() { if (ui.mode === 'paus') { setMode('spel'); countIn(); } }

/* Packar ihop rundan och skickar den till servern */
function report(finished) {
  const g = game, r = reader; bossDone(); chaseDone(); bonusDone();
  if (who.id === null || !g.total) return Promise.resolve(null);
  if (g.byCamera && powerReady() && powers.t > 1) endTry(null);   // redo, men aldrig använd
  const list = g.recorder.finish(), id = newest = crypto.randomUUID(), round1 = v => Math.round(v * 10) / 10;
  return saveRound({ id, profileId: who.id, startedAt, mode: g.mode.key, input: g.byCamera ? 'kamera' : 'tangent', score: g.score, cleared: g.cleared, total: g.total, streak: g.best, level: g.level,
    seconds: round1(g.time), finished, obstacles: list,
    meta: { version: CONFIG.version, renderFps: playTime ? round1(frames / playTime) : null, screen: `${innerWidth}x${innerHeight}`, miljo: env.name, ...g.tally, filer: list.flatMap((o, n) => (o.ok || !o.lanes ? [] : [[n, o.lanes]])),
      ...(g.byCamera && { trackFps: round1(tracker.fps), trackMs: round1(tracker.cost), delegate: tracker.delegate, limits: r.limits, body: +r.base.body.toFixed(3), jumps: r.jumps, earlyJumps: r.earlyJumps, falseStarts: r.falseStarts, ducks: r.ducks, rebased: r.rebased, moved: r.moved, tooClose }) } });
}
async function endRound() {
  const g = game, saved = report(true), climb = g.mode.climb;
  $('slutPoang').textContent = g.score; $('slutKlarade').textContent = `${g.cleared} av ${g.total}`; $('slutSvit').textContent = g.best;
  $('slutTredjeNamn').textContent = climb ? 'Nivå' : 'Sekunder'; $('slutTredje').textContent = climb ? g.level : g.mode.seconds;
  $('slutRubrik').textContent = g.cleared === g.total && g.total ? 'Helt felfritt!' : climb ? `Du nådde nivå ${g.level}!` : 'Bra spurtat!';
  const next = nextPlayer(); $('igen').textContent = next ? `Nästa: ${next.name}` : 'Spela igen'; $('slutTips').textContent = next ? `${next.name}: håll upp båda händerna över huvudet när du står på plats.` : 'Håll upp båda händerna över huvudet för att spela igen.';
  $('slutFynd').lastElementChild.replaceChildren(...g.tally.finds.map(([, id]) => { const f = document.createElement('figure'), name = document.createElement('figcaption'); name.textContent = worldOf(id).things[id]; f.append(icon(id), name); return f; })); show('slutFynd', g.tally.finds.length > 0);
  show('slutTips', g.byCamera); show('placering', false);
  setMode('slut'); sound.end(); resetRound({ auto: true });      // banan rullar vidare bakom resultatet
  const id = newest, res = await saved;
  if (id !== newest || ui.mode !== 'slut' || who.id === null) return;
  $('placering').textContent = !res ? 'Servern svarar inte. Rundan sparas så fort den är tillbaka.' : !res.counts ? 'Rundor utan kamera räknas inte på topplistan.'
    : res.record && res.before !== null ? `Nytt personligt rekord! Plats ${res.place} på listan.` : `Plats ${res.place} på listan.`;
  show('placering', true); if (res?.record && res.before !== null) sound.streak();
}
// Fjälltoppen räknas även när man slutar i förtid. En avbruten tidsrunda loggas men räknas inte.
function quit() { if (ui.mode === 'paus' && !game.auto) report(game.mode.climb); goMenu(); }

on.end = endRound;
on.clear = points => { floatText('+' + points); const n = game.streak; if (n % 5 === 0) { sound.streak(); flashText(n === 5 ? 'Dubbla poäng!' : n === 10 ? 'Tredubbla poäng!' : `${n} i rad!`); } pop('poang'); if (n >= 2) pop('svit'); };
const pop = id => { if (!calmMotion.matches) $(id).animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); };
on.crash = () => { floatText('Oj!', 'krock'); if (!calmMotion.matches) $('blixt').animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' }); };
on.level = level => { $('nivaText').textContent = 'Nivå ' + level; pop('nivaText'); flashText('Nivå ' + level); };
const POWERS = { flyga: 'Flyg!', get snoboll() { return env.ball + '!'; } }, RIDE_NAMES = { skateboard: 'Skateboard', hoverboard: 'Hoverboard', kickbike: 'Kickbike', cykel: 'Cykel', inlines: 'Inlines' };
const NEWS = { rullar: 'Nu rullar det!', tunnel: 'En tunnel!', faller: 'Akta skuggan!', glid: 'Nu rör de sig!', dike: 'Akta hålet!', upp: 'Upp ur marken!' };
on.news = sort => flashText(NEWS[sort]);
on.star = s => { if (s.side) floatText('+' + CONFIG.stars.handPoints, 'stjarna'); };
on.ready = () => { powers.reset(); flashText('Superkraft!'); };
on.boss = (what, b) => {
  const name = CONFIG.miljo[env.name].boss, bar = $('boss').querySelector('i');
  if (what === 'in') { $('boss').firstElementChild.textContent = name; flashText(name + '!'); }
  if (what === 'trott') runner.reset();
  if (what === 'hit') pop('bossOrk');
  if (what === 'drag') flashText((b.final ? 'Final! ' : '') + b.move.text, b.final ? 2000 : 1600);
  $('bossOrk').classList.toggle('final', what !== 'slut' && b.final && b.hp > 0);
  if (what === 'vinst') flashText(`${name} är besegrad!`, 2200); if (what === 'flykt') flashText(`${name} sprang sin väg!`, 2200);
  bar.style.transform = `scaleX(${b.hp / b.full})`; document.body.classList.toggle('medBoss', what !== 'slut'); show('boss', what !== 'slut'); show('niva', what === 'slut' && game.mode.climb);
};
on.chase = (what, f) => {
  const name = CONFIG.chase.names[f.kind], busy = what !== 'slut', bar = $('boss').querySelector('i');
  if (what === 'in') { $('boss').firstElementChild.textContent = name; $('bossOrk').setAttribute('aria-label', 'Försprång'); flashText(name + ' kommer!', 1900); }
  if (what === 'spring') { runner.reset(); flashText('Spring!'); }
  if (what === 'rusar') flashText('Fortare!');
  if (what === 'slut' && who.id !== null) store.set('jakt.' + who.id, String(f.nextHeat));   // nästa jakt blir lagom svår för just den här spelaren
  if (what === 'vinst') flashText('Du kom undan!', 2000); if (what === 'nara') flashText('Puh, det var nära!', 2000);
  bar.style.transform = `scaleX(${f.lead.toFixed(3)})`; if (what === 'nu' || what === 'steg' || what === 'rusar') return;
  document.body.classList.toggle('medBoss', busy); document.body.classList.toggle('medJakt', busy); show('boss', busy); show('niva', !busy && game.mode.climb);
  if (!busy) { $('bossOrk').setAttribute('aria-label', 'Bossens ork'); syncBody(); }
};
on.bonus = (what, f) => {
  const name = CONFIG.miljo[env.name].bonus, busy = what !== 'slut';
  $('boss').firstElementChild.textContent = f.got ? `${name}: ${f.got}` : name; $('boss').querySelector('i').style.transform = `scaleX(${f.share.toFixed(3)})`; if (what === 'tog') return;
  if (what === 'in') { $('bossOrk').setAttribute('aria-label', 'Samlat'); flashText(name + '!', 1900); }
  if (what === 'klar') flashText(f.got === f.total ? 'Du tog alla!' : `Du tog ${f.got} av ${f.total}!`, 2100);
  document.body.classList.toggle('medBonus', busy); show('boss', busy); show('niva', !busy && game.mode.climb); if (!busy) $('bossOrk').setAttribute('aria-label', 'Bossens ork');
};
on.power = name => { if (name) { flashText(POWERS[name]); $('aktiv').firstElementChild.textContent = POWERS[name].replace('!', ''); } };
on.ride = name => { if (name) { flashText(RIDE_NAMES[name] + '!'); $('fard').firstElementChild.textContent = RIDE_NAMES[name]; } else floatText('Hoppsan!', 'krock'); };
function updatePower() {
  const ready = powerReady() && !game.waiting, w = game.power; if ($('kraft').hidden === ready) show('kraft', ready); if ($('aktiv').hidden === !!w) show('aktiv', !!w);
  if (ready) { const p = powers.progress; document.querySelectorAll('[data-kraft]').forEach(d => d.style.setProperty('--hold', p?.name === d.dataset.kraft ? p.value.toFixed(2) : 0)); }
  const ride = game.ride; if ($('fard').hidden === !!ride) { show('fard', !!ride); document.querySelector('[data-kraft=aka]').hidden = !!ride; }
  if (ride) { const kmh = Math.round(game.speed * 3.6) + ' km/h', b = $('fard').lastElementChild; if (b.textContent !== kmh) b.textContent = kmh; }
  if (w) $('aktiv').querySelector('i').style.transform = `scaleX(${clamp(1 - w.t / w.time, 0, 1)})`;
}
on.heart = () => floatText('Ett hjärta!');
on.score = () => {
  const g = game;
  $('poang').textContent = g.score;
  $('svit').dataset.x = g.streak >= 10 ? 3 : g.streak >= 5 ? 2 : 1;
  $('svit').textContent = g.streak >= 2 ? `${g.streak} i rad${g.streak >= 10 ? ', ×3' : g.streak >= 5 ? ', ×2' : ''}` : '';
  $('energi').querySelector('i').style.width = g.energy / CONFIG.stars.full * 100 + '%'; $('energi').classList.toggle('full', g.energy >= CONFIG.stars.full);
  [...$('hjartan').children].forEach((s, i) => s.classList.toggle('tom', i >= g.hearts)); $('hjartan').setAttribute('aria-label', `${g.hearts} hjärtan kvar`);
};

/* ---------- Feedback på skärmen ---------- */
const CUES = { hoppa: 'Hoppa', ducka: 'Ducka', vanster: 'Kliv åt vänster', hoger: 'Kliv åt höger', bra: 'Stå kvar', handV: 'Ta stjärnan!', handH: 'Ta stjärnan!', nere: 'Ducka länge', spring: 'Spring och kasta!', jakt: 'Spring på stället!', upp: 'Upp med handen!' };
let cueShown = '', cueFor = null;
function updateCue() {
  const c = game.waiting ? null : nextCue(), el = $('signal');
  if (el.hidden === !!c) el.hidden = !c;
  if (!c) return;
  if (c.id !== cueFor && counting <= 0) { cueFor = c.id; sound.cue(c.cue); }   // en gång per hinder
  if (c.cue + (c.find ?? '') !== cueShown) { cueShown = c.cue + (c.find ?? ''); el.dataset.cue = c.cue; el.querySelector('use').setAttribute('href', '#i-' + ({ jakt: 'snoboll', upp: 'handH' }[c.cue] ?? c.cue)); el.querySelector('span').textContent = c.find ? `Ta ${worldOf(c.find).things[c.find].toLowerCase()}!` : env.name === 'musik' && c.cue.startsWith('hand') ? 'Ta noten!' : CUES[c.cue]; }
  el.style.setProperty('--kvar', c.left.toFixed(3)); el.classList.toggle('nu', c.now);
}
function floatText(text, cls = '') {
  const at = V3(player.x, player.y + 2.3, 0).project(camera), b = document.createElement('b');
  b.textContent = text; b.className = cls;
  b.style.left = (at.x + 1) * 50 + '%'; b.style.top = (1 - at.y) * 50 + '%';
  b.addEventListener('animationend', () => b.remove()); $('fx').append(b);
}
let bigTimer;
function bigText(text, words = false) { clearTimeout(bigTimer); const el = $('stort'); el.textContent = text; el.hidden = !text; el.classList.toggle('text', words); }
function flashText(text, ms = 1100) { bigText(text, true); bigTimer = setTimeout(() => bigText(''), ms); }

/* ---------- Knappar, tangentbord och svep ---------- */
$('startKamera').onclick = () => { sound.unlock(); redo = false; startWithCamera(); };
$('startTangent').onclick = () => { sound.unlock(); game.byCamera = false; startRound(); };
$('ovaIgen').onclick = () => { sound.unlock(); redo = true; startWithCamera(); };
$('laddAvbryt').onclick = () => { startId++; goMenu(); };
$('kalibrera').onclick = () => { sound.unlock(); calibration.start(); };
$('hoppaOver').onclick = () => calibration.done();
$('kalTillbaka').onclick = $('slutMeny').onclick = goMenu;
$('pausMeny').onclick = quit;
const recalibrate = () => { calibration.open(false, true); calibration.start(); };
$('kalibreraOm').onclick = $('pausKalibrera').onclick = recalibrate;
$('pausknapp').onclick = () => pause(); $('fortsatt').onclick = resume; $('igen').onclick = playAgain;
function toggleSound() { sound.on = !sound.on; store.set('ljud', sound.on ? 'på' : 'av'); showSound(); }
function showSound() { const b = $('ljud'); b.setAttribute('aria-pressed', sound.on); b.setAttribute('aria-label', sound.on ? 'Ljud på' : 'Ljud av'); $('ljudVag').setAttribute('d', sound.on ? 'M33 17c4 4 4 10 0 14M39 11c8 7 8 19 0 26' : 'M33 18l12 12M45 18L33 30'); }
$('ljud').onclick = () => { sound.unlock(); toggleSound(); }; showSound();
$('rost').checked = voice.on; $('rost').onchange = () => { voice.on = $('rost').checked; store.set('rost', voice.on ? 'på' : 'av'); };
const findVoice = () => show('rostRad', !!voice.find()); findVoice(); globalThis.speechSynthesis?.addEventListener?.('voiceschanged', findVoice);

/* Pilar eller WASD, mellanslag = hoppa, P/Esc = paus, C = kalibrera, M = ljud */
addEventListener('keydown', e => {
  sound.unlock();
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input[type=text],select')) return;
  const k = e.key.toLowerCase();
  if (k === 'm') return toggleSound();
  if (k === 'escape' || k === 'p') return ui.mode === 'spel' ? pause() : resume();
  if (ui.mode !== 'spel') return;
  if (k === 'c' && game.byCamera) return recalibrate();
  if (counting > 0 && !['arrowleft', 'a', 'arrowright', 'd'].includes(k)) return;
  const left = () => setLane(player.lane - 1), right = () => setLane(player.lane + 1), down = () => { player.duckKey = true; };
  const act = { arrowleft: left, a: left, arrowright: right, d: right, arrowup: jump, w: jump, ' ': jump, arrowdown: down, s: down }[k];
  if (act) { e.preventDefault(); if (!e.repeat) { act(); hitBoss(); runStep(); } }        // när bossen är trött är varje tryck ett kast, i jakten ett steg
});
// 1, 2 och 3 startar superkrafterna när man spelar utan kamera
addEventListener('keydown', e => { const name = { 1: 'flyga', 2: 'snoboll', 3: 'aka' }[e.key]; if (name && ui.mode === 'spel' && counting <= 0) usePower(name); });
addEventListener('keyup', e => { if (['arrowdown', 's'].includes(e.key.toLowerCase())) player.duckKey = false; });
addEventListener('blur', () => { player.duckKey = false; });
let swipe = null;
$('scen').addEventListener('pointerdown', e => { sound.unlock(); swipe = { x: e.clientX, y: e.clientY }; if (ui.mode === 'spel' && counting <= 0 && !game.waiting) { hitBoss(); runStep(); } });
$('scen').addEventListener('pointermove', e => {
  if (!swipe || ui.mode !== 'spel' || counting > 0) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 34) return;
  if (Math.abs(dx) > Math.abs(dy)) setLane(player.lane + Math.sign(dx)); else if (dy < 0) jump(); else player.duckUntil = game.time + 0.75 + CONFIG.tunnel.hold;
  swipe = null;
});
addEventListener('pointerup', () => { swipe = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* ---------- Kameran i 3D-världen ---------- */
const view = { pos: V3(-5.4, 1.9, -5.2), look: V3(0, 1.15, 0), sx: 0, sy: 0, ratio: Math.min(devicePixelRatio || 1, 1.75), w: 0, h: 0 }, aim = V3();
let fovExtra = 0, turn = 0;
function updateCamera(dt) {
  const w = innerWidth, h = innerHeight, narrow = w <= 760, playing = ui.mode === 'spel' || ui.mode === 'paus' || (ui.mode === 'kalibrering' && calibration.resume), demo = ui.mode === 'kalibrering' && !!calibration.practice, dresser = ui.mode === 'ny';
  if (w !== view.w || h !== view.h) { view.w = w; view.h = h; renderer.setPixelRatio(view.ratio); renderer.setSize(w, h, false); }
  // I jakten svänger kameran runt figuren och visar vad som kommer bakifrån
  turn = clamp(turn + (playing && game.chase?.turned ? 1 : -1) * dt / (calmMotion.matches ? 0.01 : 1.1), 0, 1); const swing = smooth(0, 1, turn), side = Math.PI * swing;
  sun.position.z += (((playing && swing < 0.5) || demo ? 5 : -6) - sun.position.z) * damp(3, dt);   // i menyn lyser solen på ansiktet, i spelet på ryggen
  const aspect = w / h, k = damp(mix(3.2, 14, Math.min(1, turn * 4)), dt), far = clamp(1.15 / aspect, 1, 1.7);   // i stående format backar kameran så att alla filer får plats
  view.pos.lerp(playing ? aim.set(player.x * 0.32 * (1 - swing) - Math.sin(side) * 5 - 1.1 * swing, mix(3.7 * mix(1, far, 0.6), 2.5 * mix(1, far, 0.3), swing), Math.cos(side) * mix(6.4, 7, swing) * far) : demo ? aim.set(0, 2.9, 6.8) : dresser ? aim.set(0, 1.35, narrow ? -6.4 : -4.3) : aim.set(-5.4, 1.9, -5.2), k);
  view.look.lerp(playing ? aim.set(player.x * 0.32 * (1 - swing), mix(1.15, 2.2, swing), -7 * Math.cos(side)) : demo ? aim.set(0, 1.4, 0) : dresser ? aim.set(0, 0.98, 0) : aim.set(0, 1.15, 0), k);
  // Skjuter bilden åt sidan så att panelen inte täcker figuren
  view.sx += ((playing || narrow ? 0 : 0.19) - view.sx) * k; view.sy += ((playing || !narrow ? 0 : 0.27) - view.sy) * k;
  camera.position.copy(view.pos); camera.position.y += player.fly * 2.2 - (calmMotion.matches ? 0 : 0.14 * player.land);   // följer med upp när figuren flyger
  if (game.shake > 0 && !calmMotion.matches) { const a = game.shake ** 2 * 0.22; camera.position.x += (Math.random() - 0.5) * a * 2; camera.position.y += (Math.random() - 0.5) * a * 2; }
  camera.lookAt(view.look.x, view.look.y + player.fly * 1.6, view.look.z); camera.aspect = aspect; camera.fov = (aspect < 1 ? 66 : 55) + fovExtra; fovExtra += ((calmMotion.matches ? 0 : Math.min(10, game.ride?.boost ?? 0)) - fovExtra) * k;   // vidare bild ger fartkänsla
  camera.setViewOffset(w, h, -view.sx * w, view.sy * h, w, h);   // uppdaterar även projektionen
}
/* Sänker upplösningen, och till sist skuggorna, om datorn inte hinner med */
const perf = { sum: 0, n: 0 };
function adaptQuality(dt) {
  if (dt > 0.2) return;
  perf.sum += dt; if (++perf.n < 90) return;
  const avg = perf.sum / perf.n; perf.sum = perf.n = 0;
  if (avg < 0.026) return;
  if (view.ratio > 0.8) { view.ratio *= 0.8; view.w = 0; } else if (sun.castShadow) sun.castShadow = false;
}

/* ---------- Spelloopen ---------- */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0.001, 0.25); last = now;
  reader.want = ui.mode === 'spel' && counting <= 0 ? nextCue()?.lane ?? null : null;   // hjälper tolkningen när ett kliv hamnar mitt på gränsen
  try { track(performance.now()); } catch (e) { console.error(e); goMenu(); showError('menyFel', 'Kroppsspårningen stannade. Starta kameran igen.'); }
  // Vänta om spelaren har gått ur bild
  const lost = ui.mode === 'spel' && game.byCamera && performance.now() - tracker.seenAt > CONFIG.pose.LOST_AFTER * 1000;
  if (lost !== game.waiting) { game.waiting = lost; bigText(lost ? 'Kliv in i bild' : '', true); if (!lost && ui.mode === 'spel') countIn(); }
  if (ui.mode === 'spel' && !lost && counting > 0) countDown(dt);
  const running = () => (ui.mode === 'spel' && !game.waiting && counting <= 0) || (game.auto && ui.mode !== 'paus' && ui.mode !== 'ny');
  if (ui.mode === 'spel' && running()) { frames++; playTime += dt; }
  if (running()) for (let n = Math.ceil(dt / 0.02), i = 0; i < n && running(); i++) step(dt / n);
  if (ui.mode !== 'paus' && !game.waiting) updatePal(dt, player, game, ui.mode === 'ny');
  // I omklädningsrummet står figuren framför kameran, vinkar och vänder sig långsamt, så att även ryggsäcken syns
  if (ui.mode === 'ny') { const t = (now - ui.since) / 1000; updateAvatar(dt, { x: 0, y: 0, vx: 0, air: 0, duck: 0, stumble: 0, cadence: 5, auto: true, idle: true, turn: 0.35 * Math.sin(t * 0.7) + Math.PI * 2 * smooth(0, 1, clamp((t % 12 - 7) / 4, 0, 1)) }); }
  if (ui.mode !== 'paus' && !game.waiting) updateEffects(dt, game, player, running() ? game.speed * dt : 0, ui.mode === 'spel' && counting <= 0 ? nextCue() : null);
  if (ui.mode === 'spel') { updateCue(); updatePower(); if (game.mode.climb) $('nivaRad').style.transform = `scaleX(${(game.clock / CONFIG.climb.levelTime % 1).toFixed(3)})`; else $('tid').firstElementChild.style.transform = `scaleX(${clamp(game.left / game.mode.seconds, 0, 1)})`; }
  updateCamera(dt); renderer.render(scene, camera); adaptQuality(dt);
}
/* Valet av bossar, jakter och bonusbanor sparas också på datorn */
$('bonus').checked = store.get('bonus') !== 'av'; $('bonus').onchange = () => store.set('bonus', $('bonus').checked ? 'på' : 'av');
$('jakter').checked = store.get('jakter') !== 'av'; $('jakter').onchange = () => store.set('jakter', $('jakter').checked ? 'på' : 'av');
$('bossar').checked = store.get('bossar') !== 'av'; $('bossar').onchange = () => store.set('bossar', $('bossar').checked ? 'på' : 'av');
/* Miljön sparas på datorn och gäller alla spelare */
function chooseMiljo(name) {
  setMiljo(name); $('energi').querySelector('use').setAttribute('href', env.name === 'musik' ? '#i-not' : '#i-stjarna'); $('bollNamn').textContent = env.ball; dress(who); $('menyFigur').replaceChildren(portrait(who)); showTurns(); resetRound({ auto: true });
  document.querySelector(`input[name=miljo][value=${env.name}]`).checked = true;
}
document.querySelectorAll('input[name=miljo]').forEach(r => { r.onchange = () => { store.set('miljo', r.value); chooseMiljo(r.value); }; });
chooseMiljo(store.get('miljo') ?? 'vinter');
showPlayers();
requestAnimationFrame(frame);

// Handtag för felsökning och tester, till exempel snospurten.reader.rise i konsolen
window.snospurten = { env, CONFIG, game, player, reader, tracker, calibration, ui, view, step, jump, setLane, nextCue, powers, runner, usePower, powerReady, hitBoss, runStep, get counting() { return counting; }, get who() { return who; } };
