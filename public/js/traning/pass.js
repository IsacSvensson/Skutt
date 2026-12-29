/* Ett pass från start till slut: klockan, det kameran ser, texterna på skärmen, pausen och det som sparas.
   Panelerna runt passet ligger i ui.js, reglerna i gang.js och figuren i bild.js. */
import { CONFIG } from '../config.js';
import { $, clamp } from '../util.js';
import { savePass } from '../api.js';
import { sound } from '../sound.js';
import { reader, tracker } from '../tracker.js';
import { game } from '../game.js';
import { sweepIn } from '../kamera.js';
import { bigText, setMode, show, ui } from '../ui/skarm.js';
import { calibration, keepAwake, recalibrate } from '../ui/kalibrering.js';
import { people } from '../ui/spelare.js';
import { traning } from './lage.js';
import { planera, raknas } from './plan.js';
import { Gang } from './gang.js';
import { Grund, matt } from './matt.js';
import { Steg } from './steg.js';
import { Reps } from './reps.js';
import { Fraga, Plats } from './val.js';
import { RORELSER } from './rorelselista.js';
import { andning, med, rader, STALLNINGAR, TACK } from './stallningar.js';
import { musik, saga } from './musik.js';
import { begin, end, nyHimmel, valt, visa } from './bild.js';

const T = CONFIG.traning, C = T.gang;
/* Det som pågår. on.slut kopplas till ui.js, som visar frågan och resultatet. */
export const pass = { gang: null, key: '', settings: null, startedAt: 0, steps: 0, reps: 0, varme: 0, camera: false, saved: null, plats: null, count: 0, fraga: null };
export const on = { slut() {}, paus() {} };
let grund = null, steg = null, reps = null, borta = 0, takt = [], raknat = '';

/* fortsatt = en lugn stund direkt efter ett annat pass. Då är kameran redan igång och normalläget känt. */
export function startPass(key, { settings, n = 0, cap = 2, journey = null, fortsatt = false }) {
  const camera = fortsatt ? pass.camera : game.byCamera && !!reader.base; Object.assign(pass, { key, settings, journey, gang: new Gang(planera(key, { n, vagg: settings.vagg, band: settings.band, hopp: settings.hopp }), { cap }), startedAt: Date.now(), steps: 0, reps: 0, varme: 0, camera, saved: null, plats: new Plats(), count: 0, fraga: null });
  // Barnens normalläge flyttar sig när någon är låg länge. Träningen har ett eget, som ligger fast.
  if (!fortsatt) grund = camera ? new Grund(reader.base) : null; reader.base = null; steg = new Steg(); reps = null; borta = 0; takt = []; raknat = '';
  traning.on = true; begin(); musik.begin(settings.musik); musik.still(false); keepAwake(true); setMode('pass'); hud(); sweepIn();
}
/* Lämnar läget helt. Ett pass som pågår sparas först. */
traning.stop = () => { if (!traning.on) return; if (pass.gang && !pass.saved) spara(); traning.on = false; pass.gang = null; musik.end(); globalThis.speechSynthesis?.cancel(); bigText(''); end(); };

/* ---------- En bild ---------- */
traning.tick = dt => {
  const g = pass.gang, mode = ui.mode, live = mode === 'pass' && pass.count <= 0;
  if (mode === 'pass') {
    if (pass.count > 0) { const n = Math.ceil(pass.count); if (n !== pass.told) { pass.told = n; bigText(String(n)); sound.tick(); } if ((pass.count -= dt) <= 0) { bigText(''); musik.still(false); } }
    else { watch(dt); if (ui.mode === 'pass') { for (const e of g.update(dt)) happened(e, g); if (!g.done) { musik.tick(g, dt); hud(); } warm(dt, g); } }
  }
  const over = ['passfraga', 'passklart'].includes(ui.mode); visa(g, dt, { varme: pass.varme, still: !live, klart: over });
  if (pass.fraga) ask();
};
/* Den som går ur bild får paus, men inte under rörelser där kameran lätt tappar bort en */
function watch(dt) {
  if (!pass.camera) return; const now = pass.gang.now, limit = now.yoga || RORELSER[now.id]?.blind ? T.paus.blind : T.paus.borta; borta = performance.now() - tracker.seenAt > 400 ? borta + dt : 0; if (borta > limit) pausa('Du är ur bild. Ta den tid du behöver.');
}
/* Världen blir gradvis gladare när takten hålls. Den blir aldrig dystrare igen. Utan kamera går det av sig självt. */
function warm(dt, g) {
  const w = T.varme; let ok = !pass.camera; if (pass.camera && raknas(g.now.id) === 'steg' && g.bpm) { takt = takt.filter(t => g.t - t < 10); ok = Math.abs(takt.length * 6 - g.bpm) < g.bpm * w.takt; } else if (pass.camera) ok = g.now.yoga ? pass.med !== false : true;
  if (ok) pass.varme = clamp(pass.varme + dt / w.full, 0, 1);
}

/* ---------- Det kameran ser ---------- */
traning.seen = dt => {
  const lm = tracker.landmarks; if (!lm || !pass.camera || !pass.gang) return; const g = pass.gang, m = matt(lm, tracker.aspect, grund);
  if (pass.fraga) { pass.fraga.x = m.x; pass.fraga.dt = dt; } if (ui.mode !== 'pass' || pass.count > 0) return;
  pass.plats.add(g.openVal ? null : m.x, dt); g.place = pass.plats.x; g.stand(m.x, dt); const now = g.now, move = RORELSER[now.id]; if (now.yoga) { pass.med = med(now.id, m, now.g); return; }
  if (now.rest) grund.folj(m, dt); if (now.fas === 'pass' && !now.rest && raknat !== g.i + now.id) { raknat = g.i + now.id; reps = move.mat && move.mat !== 'steg' ? new Reps(move.mat) : null; }
  if (move.mat === 'steg' && steg.add(m, dt, { bpm: g.bpm, bredd: !!move.bredd })) { pass.steps++; takt.push(g.t); if (now.fas === 'pass' && !now.rest) g.moves.at(-1).n++; }
  if (reps && now.fas === 'pass' && !now.rest && move.mat !== 'steg' && reps.add(m, dt)) { pass.reps++; g.moves.at(-1).n++; }
};
traning.lost = dt => { steg?.lost(dt); reps?.lost(dt); if (pass.fraga) { pass.fraga.x = null; pass.fraga.dt = dt; } };
/* Kameran slutade fungera. Passet går vidare utan den, för klockan och figuren behöver den inte. */
traning.blind = () => { pass.camera = false; game.byCamera = false; if (ui.mode === 'kalibrering') { calibration.stop(); setMode('pass'); } pausa('Kameran stannade. Du kan fortsätta utan den.'); };

/* ---------- Det som händer ---------- */
function happened(e, g) {
  const say = (t, calm) => saga(t, pass.settings.rost, calm), lugn = g.sort === 'lugn';
  if (e.type === 'fas' && e.fas === 'varm') say('Vi värmer upp'); if (e.type === 'fas' && e.fas === 'ned') { musik.plinga([12, 7, 4], 0.25); say('Nu varvar vi ned', true); }
  if (e.type === 'snart') say(`Snart: ${e.next.name}` + (RORELSER[e.next.id]?.stod ? '. Ha en stol nära.' : RORELSER[e.next.id]?.redskap ? '. Ta fram det nu.' : '')); if (e.type.startsWith('ton')) musik.ton(e.n);
  if (e.type === 'byt' && e.to.yoga) { musik.plinga([12]); if (lugn) say(e.from?.id === e.to.id ? 'Andra sidan' : e.to.name, true); } if (e.type === 'halva') { musik.plinga([7, 12]); say(e.text); }
  if (e.type === 'varsel') { musik.plinga([0, 4, 7]); say((RORELSER[g.del.id]?.redskap ? 'Lägg ifrån dig bandet. ' : '') + 'Vägen delar sig snart'); } if (e.type === 'oppna') say('Kliv till din väg');
  if (e.type === 'valt') { musik.plinga(e.side > 0 ? [7, 12] : e.side < 0 ? [7, 4] : [7]); valt(e.side); nyHimmel(); }
  if (e.type === 'slut') { if (lugn) say(TACK, true); musik.plinga([0, 4, 7, 12], 0.16); avsluta(); }
}
/* Passet är slut, på ett eller annat sätt. Det sparas direkt, och svaret på frågan läggs till efteråt. */
export function avsluta() { spara(); musik.still(true); bigText(''); pass.fraga = null; on.slut(); }
export function spara() {
  const g = pass.gang, { who } = people; if (pass.saved) return; const camera = pass.camera || pass.steps + pass.reps > 0;
  pass.saved = { id: crypto.randomUUID(), profileId: who.id, startedAt: pass.startedAt, plan: pass.key, kind: g.sort, minutes: g.plan.minuter, seconds: Math.round(g.t * 10) / 10, steps: camera && g.sort !== 'lugn' ? pass.steps : null, reps: camera && pass.reps ? pass.reps : null, moves: g.moves.filter(m => m.s >= 1).map(m => ({ id: m.id, v: clamp(m.v, -1, 1), s: Math.round(m.s * 10) / 10, n: camera && m.mat ? m.n : null })),
    levelFrom: g.from, levelTo: g.level, paths: g.paths, felt: null, finished: g.ended === 'klar', journey: pass.journey, input: camera ? 'kamera' : 'tangent' };
  pass.short = g.t < T.minst; pass.sent = pass.short || who.id === null ? Promise.resolve(null) : savePass(pass.saved);
}

/* ---------- Paus ---------- */
export function pausa(text = 'Ta den tid du behöver.') {
  if (ui.mode !== 'pass' || pass.gang.done) return; $('passPausText').textContent = text; steg?.clear(); reps?.avbryt(); bigText(''); musik.still(true); globalThis.speechSynthesis?.cancel(); setMode('passpaus'); show('passKalibrera', pass.camera); show('passTungtText', false);
  pass.fraga = pass.camera ? Object.assign(new Fraga({ hold: T.paus.hold, wait: 0.6 }), { x: null, dt: 0, on: side => [lugnt, fortsatt, hoppa][side + 1]() }) : null; on.paus();
}
export function fortsatt() { if (ui.mode !== 'passpaus') return; pass.fraga = null; borta = 0; setMode('pass'); hud(); pass.count = T.paus.in; pass.told = 0; pass.plats = new Plats(); }
export function lugnt() { const g = pass.gang; g.calm(); fortsatt(); }
export function hoppa() { const was = pass.gang.skip(); if (ui.mode === 'passpaus') fortsatt(); else if (was) musik.plinga([4, 9]); hud(); }
export const stanna = () => { pass.gang.ended ??= 'stannade'; avsluta(); };
/* Lättare rörelser resten av passet, för den som tycker att det känns tungt. Ingen fråga om varför. */
export function lattare() { pass.gang.lighten(); fortsatt(); }
export const matOm = () => { pass.fraga = null; recalibrate(); calibration.strict = true; calibration.view(); calibration.then = () => { grund = new Grund(reader.base); reader.base = null; setMode('passpaus'); fortsatt(); }; };
/* En fråga som man svarar på genom att ställa sig till vänster, i mitten eller till höger */
function ask() {
  const f = pass.fraga; if (f.dt) { const picked = f.add(f.x, f.dt); f.dt = 0; if (picked) { pass.fraga = null; sound.go(); return f.on(f.pick); } }
  document.querySelectorAll('.panel:not([hidden]) [data-svar]').forEach(b => { const mine = +b.dataset.svar === f.side; b.classList.toggle('vald', mine); b.style.setProperty('--hold', mine ? f.k.toFixed(2) : 0); });
}

/* ---------- Texten på skärmen ---------- */
const text = (id, t) => { const el = $(id); if (el.textContent !== t) el.textContent = t; };
const VAGAR = { promenad: ['Mjukare takt', 'Samma takt', 'Raskare takt'], kraft: ['Mer marsch', 'Lika mycket', 'Mer styrka'] };
const TIPS = ['Sluta medan du orkar två till.', 'Andas ut när det är tungt.', 'Skaka loss och hämta andan.'];
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const vagNamn = v => (!v.val ? 'Vägskäl snart' : v.open ? 'Välj väg' : v.val.pick < 0 ? 'Lugnare väg' : v.val.pick > 0 ? 'Mer på gång' : 'Vi fortsätter som nu');
export function hud() {
  const g = pass.gang, now = g.now, d = g.del, move = RORELSER[now.id], lugn = g.sort === 'lugn', box = $('passHud'); box.classList.toggle('lugn', lugn); box.classList.toggle('tyst', !pass.settings.musik || !sound.on);
  let how = move?.how ?? '', easy = move?.easy ?? ''; if (g.sort === 'kraft' && now.rest && now.fas === 'pass') { how = RORELSER[d.id]?.redskap ? 'Lägg ifrån dig bandet.' : TIPS[g.i % TIPS.length]; easy = ''; } if (lugn) { const all = d.breath[0] + d.breath[1], r = rader(d, g.into / all, g.i === 0, g.i === g.delar.length - 1, g.plan.minuter); how = r.row; easy = r.easy; box.classList.toggle('mer', !!r.more); } else if (d.text) { how = d.text; easy = ''; } else if (now.v < 0 && now.fas === 'pass' && !now.soft) { how = move.easy; easy = ''; } else if (now.v > 0) how = move.hard;
  if (g.vagval) { how = ''; easy = ''; } text('passNamn', g.vagval ? vagNamn(g.vagval) : now.name + (now.half ? `, ${move.halva.toLowerCase()}` : now.g < 0 ? ', andra sidan' : '')); text('passHur', how); text('passLatt', easy); show('passLattRad', !!easy); text('passLattOrd', lugn && box.classList.contains('mer') ? 'Mer:' : 'Lättare:');
  text('passFas', { varm: 'Vi värmer upp', ned: 'Vi varvar ned', pass: now.rest && !g.vagval ? 'Hämta andan' : '', lugn: '' }[now.fas]);
  const next = g.next, near = next && !g.vagval && next.left <= (lugn ? 8 : RORELSER[next.id]?.redskap ? C.redskap : C.visa) && !(now.fas === 'ned' && !next.name); show('passSedan', !!near); if (near) { text('passSedanNamn', next.name); const m = (next.yoga ? STALLNINGAR : RORELSER)[next.id], tip = m?.redskap ? 'Ta fram bandet nu.' : m?.stod ? 'Ha en stol nära. Stöd är lika bra.' : ''; text('passSedanTips', tip); show('passSedanTips', !!tip); }
  text('passTid', clock(Math.ceil(g.left))); show('passTidRad', !lugn); text('passSteg', pass.camera ? `${pass.steps.toLocaleString('sv')} steg` : ''); const m = g.moves.at(-1), count = pass.settings.rakna && pass.camera && now.fas === 'pass' && !now.rest && raknas(now.id) === 'reps' ? m.n : null; text('passAntal', count === null ? '' : String(count));
  $('passRad').style.transform = `scaleX(${(g.t / g.total).toFixed(4)})`; if (g.bpm) $('passPuls').style.setProperty('--slag', (1 - g.beat % 1).toFixed(2));
  show('passAndas', !!d.breath); if (d.breath) { const k = andning(g.into, d.breath); $('passAndas').style.setProperty('--k', k.toFixed(3)); text('passAndasOrd', g.into % (d.breath[0] + d.breath[1]) < d.breath[0] ? 'in' : 'ut'); }
  const v = g.vagval, cards = $('passVagar'); show('passVagar', !!v); if (v) { const open = !!v.val, side = v.val?.pick ?? v.val?.side ?? null; cards.classList.toggle('oppen', open); [...cards.children].forEach((c, i) => { c.style.visibility = v.sides[i] ? '' : 'hidden'; c.lastElementChild.textContent = VAGAR[g.sort][i]; const mine = open && side === i - 1; c.classList.toggle('vald', mine); c.style.setProperty('--hold', mine ? (v.open && i !== 1 ? v.val.k : 1).toFixed(2) : 0); }); text('passKliv', !open ? 'Gör dig redo att välja' : v.open ? 'Kliv till din väg' : v.val.pick ? 'Kliv tillbaka till mitten' : ''); } show('passKliv', !!v);
}

/* ---------- Tangenter och avbrott ---------- */
traning.key = (k, e) => {
  if (ui.mode === 'passpaus' && ['escape', 'p'].includes(k)) return fortsatt(); if (ui.mode !== 'pass') return;
  const g = pass.gang; if ([' ', 'escape', 'p'].includes(k)) { e.preventDefault(); return pausa(); }
  if (g.openVal) { const side = { arrowleft: -1, arrowdown: 0, arrowup: 0, arrowright: 1 }[k]; if (side !== undefined) { e.preventDefault(); g.pick(side); } return; } if (k === 'arrowright') { e.preventDefault(); hoppa(); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden && traning.on) pausa(); });
$('scen').addEventListener('webglcontextlost', () => { if (traning.on) pausa('Bilden kommer strax tillbaka.'); });
$('passPausa').onclick = () => pausa(); $('passHoppa').onclick = () => hoppa(); $('passFortsatt').onclick = fortsatt; $('passHoppaOver').onclick = hoppa; $('passLugnt').onclick = lugnt; $('passStanna').onclick = stanna; $('passKalibrera').onclick = matOm; $('passLattare').onclick = lattare; $('passTungt').onclick = () => { show('passTungtText', true); pass.fraga = null; };
[...$('passVagar').children].forEach((c, i) => { c.onclick = () => pass.gang?.pick(i - 1); });
