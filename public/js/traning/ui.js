/* Panelerna runt träningen: välj pass, säkerheten, frågan efteråt, resultatet och Resan. Själva passet ligger i pass.js. */
import { paid } from '../ui/butik.js';
import { CONFIG } from '../config.js';
import { $ } from '../util.js';
import { api, savePass, TEXT } from '../api.js';
import { sound, voice } from '../sound.js';
import { setMode, show, showError, symbol, ui } from '../ui/skarm.js';
import { startWithCamera } from '../ui/kalibrering.js';
import { people } from '../ui/spelare.js';
import { goMenu, leaveCamera } from '../ui/meny.js';
import { reader, tracker } from '../tracker.js';
import { game } from '../game.js';
import { traning } from './lage.js';
import { las, namn, NIVAER, nyckel, SORTER } from './plan.js';
import { gjort, STANDARD } from './format.js';
import { Fraga } from './val.js';
import { forslag, hoppNu, nummer, platsFor, redoForHopp, redoForVikter, resan, RESAN, tak, VARFOR, VARLDAR } from './resa.js';
import { on, pass, startPass } from './pass.js';
import { ORD, visaHistorik } from './historik.js';

const T = CONFIG.traning, IKON = { promenad: 'ga', kraft: 'kraft', lugn: 'lugn' }, VARLD = { vinter: 'Vinter', djungel: 'Djungel', godis: 'Godis', spel: 'TV-spel', musik: 'Musik', skate: 'Skate' };
let data = { settings: { ...STANDARD }, passes: [] }, owner, nasta = null, camera = true, band = false;
const val = { sort: 'promenad', min: 10, niva: 0 };

/* ---------- Välj pass ---------- */
/* Hämtar valen och passen. En gäst har dem bara så länge sidan är öppen. */
async function hamta() {
  const { who } = people; if (owner !== who.id) { owner = who.id; data = { settings: { ...STANDARD }, passes: [] }; } if (who.id === null) return;
  try { const d = await api('GET', 'training/' + who.id); if (owner === who.id) data = d; } catch (e) { showError('trFel', e.status ? e.message : TEXT.retry); }
}
async function spara(change) { Object.assign(data.settings, change); const { who } = people; if (who.id !== null) try { await api('PATCH', 'training/' + who.id, change); } catch (e) { console.warn('Valet sparades inte:', e.message); } }
/* Bandet väljs inför varje pass och är aldrig på av sig självt, så att man hinner ta fram det */
const bandet = on => { band = on; for (const id of ['trBand', 'forslagBand']) $(id).checked = on; };
export async function oppna() { bandet(false); showError('trFel', ''); await hamta(); visaVal(); setMode('traning'); }
function visaVal() {
  const { settings: s, passes } = data; nasta = forslag(passes, { start: s.start ?? 0 }); show('borja', !passes.some(gjort) && s.start === null); $('forslagNamn').textContent = namn(nasta.key); $('forslagVarfor').textContent = VARFOR[nasta.varfor]; show('forslagBandRad', las(nasta.key).sort === 'kraft');
  for (const [name, v] of [['trMusik', s.musik], ['trHopp', s.hopp]]) document.querySelector(`input[name=${name}][value="${v}"]`).checked = true; $('trRost').checked = s.rost; $('trRakna').checked = s.rakna; $('trVagg').checked = s.vagg; $('trKamera').checked = camera; show('trRostRad', !!voice.find()); hoppText(s.hopp); omValet();
}
/* Hopp slås på först när man själv säger att den mjuka studsen har känts bra. Svaret sparas inte, bara valet. */
function hoppText(v) { show('trHoppText', v !== 'av'); show('trHoppRad', v === 'hopp'); $('trHoppRedo').checked = data.settings.hopp === 'hopp'; }
const seg = (box, name, list, on, pick) => box.replaceChildren(...list.map(([v, t]) => { const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span'); Object.assign(i, { type: 'radio', name, value: v, checked: v === on }); i.onchange = () => pick(v); s.textContent = t; l.append(i, s); return l; }));
function omValet() {
  const s = SORTER[val.sort], { passes } = data; if (!s.minuter.includes(val.min)) val.min = val.min > 20 ? s.minuter.at(-1) : s.minuter.includes(10) ? 10 : s.minuter[0]; document.querySelector(`input[name=trSort][value=${val.sort}]`).checked = true;
  seg($('trMinuter'), 'trMin', s.minuter.map(m => [m, String(m)]), val.min, m => { val.min = m; omValet(); }); show('trNivaRad', !!s.nivaer); if (s.nivaer) seg($('trNivaer'), 'trNiva', s.nivaer.map((n, i) => [i, NIVAER[n]]), val.niva, n => { val.niva = n; omValet(); });
  show('trBandRad', val.sort === 'kraft'); $('trOm').textContent = `${s.feel}.` + (val.sort === 'lugn' ? ' Barfota eller skor, inte strumpor på halt golv.' : val.sort === 'kraft' && redoForVikter(passes) ? ' Har du två vattenflaskor kan du hålla i dem i dag.' : s.nivaer ? ' Du kan ändra nivån på vägen.' : '') + (data.settings.hopp === 'studs' && redoForHopp(passes) ? ' Du kan prova hopp nu, om du vill.' : '');
}
document.querySelectorAll('input[name=trSort]').forEach(r => { r.onchange = () => { val.sort = r.value; omValet(); }; });
document.querySelectorAll('input[name=trMusik]').forEach(r => { r.onchange = () => spara({ musik: +r.value }); });
document.querySelectorAll('input[name=trHopp]').forEach(r => { r.onchange = () => { if (r.value !== 'hopp') spara({ hopp: r.value }); else if (data.settings.hopp !== 'hopp') spara({ hopp: 'studs' }); hoppText(r.value); omValet(); }; });
$('trHoppRedo').onchange = () => { spara({ hopp: $('trHoppRedo').checked ? 'hopp' : 'studs' }); omValet(); };
for (const [id, key] of [['trRost', 'rost'], ['trRakna', 'rakna'], ['trVagg', 'vagg']]) $(id).onchange = () => spara({ [key]: $(id).checked });
for (const id of ['trBand', 'forslagBand']) $(id).onchange = () => bandet($(id).checked);
$('trKamera').onchange = () => { camera = $('trKamera').checked; };
$('borja').querySelectorAll('[data-start]').forEach(b => { b.onclick = () => { spara({ start: +b.dataset.start }); visaVal(); }; });

/* ---------- Starta ---------- */
let wanted = null;
function starta(key) { sound.unlock(); wanted = key; if (!data.settings.trygg) { $('tryggOk').lastChild.textContent = 'Jag förstår'; return setMode('trygg'); } vidare(); }
/* Med band kommer en sida till, där man tar fram och kontrollerar det innan passet börjar */
function vidare() { if (band && las(wanted).sort === 'kraft') return setMode('band'); iGang(); }
function iGang() {
  const key = wanted, { settings, passes } = data, p = las(key), med = band && p.sort === 'kraft', go = () => startPass(key, { settings: { ...settings, band: med, hopp: hoppNu(settings.hopp, passes) }, n: nummer(key, passes), cap: tak(p.sort, passes), journey: platsFor(p.sort, passes, settings.start) });
  if (!camera) { game.byCamera = false; return go(); } if (tracker.stream && reader.base) return go(); startWithCamera({ then: go, strict: true });
}
$('forslagStart').onclick = () => starta(nasta.key); $('trStart').onclick = () => starta(nyckel(val.sort, val.min, val.niva));
$('trSakert').onclick = () => { wanted = null; $('tryggOk').lastChild.textContent = 'Klar'; setMode('trygg'); };
$('tryggOk').onclick = () => { if (!wanted) return setMode('traning'); spara({ trygg: true }); vidare(); }; $('tryggTillbaka').onclick = () => setMode('traning');
$('bandOk').onclick = iGang; $('bandUtan').onclick = () => { bandet(false); iGang(); }; $('bandTillbaka').onclick = () => setMode('traning');
$('visaTraning').onclick = () => { sound.unlock(); oppna(); }; $('trTillbaka').onclick = () => goMenu();

/* ---------- Efter passet ---------- */
const FELT = ['latt', 'lagom', 'tungt'];
on.slut = () => {
  const p = pass.saved; if (pass.short) return lamna(); data.passes = [p, ...data.passes]; if (p.seconds < T.kort) { traning.stop(); leaveCamera(); bandet(false); visaVal(); return setMode('traning'); } if (pass.gang.sort === 'lugn') return klart(); fraga(true);
};
/* timed = frågan försvinner av sig själv, för den som bara går därifrån har hoppat över den */
let asked = 0;
function fraga(timed) {
  setMode('passfraga'); const mine = ++asked; if (timed) setTimeout(() => { if (mine === asked && ui.mode === 'passfraga') svara(null); }, T.fraga.slut * 1000);
  pass.fraga = pass.camera ? Object.assign(new Fraga({ hold: T.fraga.hold, wait: T.fraga.wait }), { x: null, dt: 0, on: side => svara(FELT[side + 1]) }) : null;
}
async function svara(felt) {
  asked++; pass.fraga = null; const p = pass.saved, was = p.felt; if (felt) p.felt = felt; klart(); if (!felt || felt === was || people.who.id === null) return;
  // Svaret läggs till när passet är sparat. Ligger passet i kön byts det ut där.
  if (await pass.sent) try { await api('PATCH', 'passes/' + p.id, { felt }); } catch (e) { console.warn('Svaret sparades inte:', e.message); } else pass.sent = savePass(p);
}
const VAG = { '-1': 'Lugnare', 0: 'Rakt fram', 1: 'Mer' };
function klart() {
  const p = pass.saved, s = data.settings, tal = [['Minuter', Math.max(1, Math.round(p.seconds / 60))], ...(p.steps ? [['Steg', p.steps.toLocaleString('sv')]] : []), ...(p.reps && s.rakna ? [['Repetitioner', p.reps]] : [])];
  $('klartTal').replaceChildren(...tal.map(([n, v]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = n; b.textContent = v; d.append(a, b); return d; })); $('klartTal').style.gridTemplateColumns = `repeat(${tal.length},1fr)`;
  $('klartRubrik').textContent = p.kind === 'lugn' ? 'Tack för den här stunden' : 'Klart!'; show('klartVag', p.paths.length > 0); $('klartVag').querySelector('ol').replaceChildren(...p.paths.map(v => { const li = document.createElement('li'); li.textContent = VAG[v]; return li; }));
  show('klartKandes', p.kind !== 'lugn'); const change = document.createElement('button'); change.className = 'lank'; change.textContent = p.felt ? 'Ändra' : 'Svara på hur det kändes'; change.onclick = () => fraga(false); $('klartKandes').replaceChildren(...(p.felt ? [`Kändes ${ORD[p.felt].toLowerCase()}. `] : []), change);
  const f = forslag(data.passes, { start: s.start ?? 0 }), b = document.createElement('b'); b.textContent = namn(f.key); $('klartNasta').replaceChildren('Nästa gång: ', b); show('klartNasta', true); show('klartLugn', p.kind !== 'lugn'); show('klartSparat', false); setMode('passklart');
  pass.sent?.then(ok => { if (pass.saved !== p || people.who.id === null || ok) { if (ok?.mynt?.summa && pass.saved === p && people.who.id !== null) { paid(people.who, ok.mynt); $('klartSparat').textContent = `+${ok.mynt.summa} mynt. Du har ${ok.mynt.saldo}.`; show('klartSparat', true); } return; } $('klartSparat').textContent = TEXT.pass; show('klartSparat', true); });
}
/* Tillbaka till Välj pass, med kameran avstängd */
function lamna() { traning.stop(); leaveCamera(); oppna(); }
$('fragaHoppa').onclick = () => svara(null); document.querySelectorAll('[data-felt]').forEach(b => { b.onclick = () => svara(b.dataset.felt); });
$('klartKlar').onclick = lamna;
/* En lugn stund direkt efteråt. Kameran är redan igång, och normalläget är det samma. */
$('klartLugn').onclick = () => startPass('lugn-5', { settings: data.settings, journey: platsFor('lugn', data.passes, data.settings.start), fortsatt: true });

/* ---------- Historiken och Resan ---------- */
$('visaDinaPass').onclick = () => { visaHistorik(data, () => {}); setMode('historik'); }; $('histTillbaka').onclick = $('resanTillbaka').onclick = () => { visaVal(); setMode('traning'); };
$('visaResan').onclick = () => { visaResan(); setMode('resan'); };
function visaResan() {
  const { settings: s, passes } = data, r = resan(passes, s.start ?? 0); document.querySelector(`input[name=trBorjade][value="${s.start ?? 0}"]`).checked = true;
  $('resanKarta').replaceChildren(...VARLDAR.map((w, i) => {
    const row = document.createElement('div'), name = document.createElement('strong'); name.textContent = VARLD[w]; row.append(name);
    for (let n = i * 5; n < i * 5 + 5; n++) { const done = r.klar.get(n), key = done?.plan ?? RESAN[n], p = las(key), b = document.createElement('button'); b.append(symbol(done ? 'bra' : IKON[p.sort]), `${p.minuter} ${SORTER[p.sort].nivaer ? NIVAER[SORTER[p.sort].nivaer[p.niva]].toLowerCase() : 'lugn'}`); b.classList.toggle('klar', !!done); b.classList.toggle('nu', n === r.nasta); b.classList.toggle('fore', n < r.from); b.setAttribute('aria-label', `${namn(key)}${done ? ', gjort' : n === r.nasta ? ', nästa' : ''}`); b.title = namn(key); b.onclick = () => { Object.assign(val, { sort: p.sort, min: p.minuter, niva: p.niva }); visaVal(); setMode('traning'); }; row.append(b); } return row;
  }));
}
document.querySelectorAll('input[name=trBorjade]').forEach(r => { r.onchange = () => { spara({ start: +r.value }); visaResan(); }; });
