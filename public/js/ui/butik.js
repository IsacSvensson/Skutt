/* Butiken: titta, prova, köpa och välja vad man sparar till. Figuren provar saken direkt, även den man inte har råd med.
   Reglerna och priserna finns i butik/regler.js och config.js. Servern gör alla köp, här visas bara vad den svarade. */
import { CONFIG } from '../config.js';
import { $, calmMotion } from '../util.js';
import { api, TEXT } from '../api.js';
import { sound } from '../sound.js';
import { env, makeMatte, Mesh, build } from '../world.js';
import { snapshot, toCanvas } from '../grafik/foto.js';
import { arVan, hinder, KORT, sparmal, VAROR } from '../butik/regler.js';
import { capeShape, crown, neckScarf, partyHat, rocketPack, shades } from '../butik/former.js';
import { catEars, garland, petCrown, pirateHat, shell, trailShapes, wingShape, wizardHat } from '../butik/klader.js';
import { jacketParts } from '../karaktar.js';
import { FORDON } from '../fordon.js';
import { tryRide } from '../krafter.js';
import { boardParts } from '../bradan/foremal.js';
import { act, dress } from '../avatar.js';
import { icon, setPal } from '../samling.js';
import { confetti } from '../effekter.js';
import { player, resetRound } from '../game.js';
import { choice, setMode, show, symbol, ui } from './skarm.js';
import { people, save, showFace } from './spelare.js';

const el = (tag, cls = '', ...inside) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...inside); return e; };
const coins = n => el('b', 'mynt', symbol('mynt'), String(n)), guest = who => who.id === null;

/* ---------- Bilderna ---------- */
const P = Math.PI, THINGS = {      // [delar, vridning runt, lutning mot kameran]
  krona: [crown, 0.3, 0.25], mantel: [capeShape, -0.45, 0], raketrygg: [rocketPack, -0.4, 0.05], palhalsduk: [neckScarf, P - 0.4, 0.25], palhatt: [partyHat, 0.3, 0.05], palglas: [shades, P - 0.4, 0.1],
  bmx: [FORDON.bmx, P + 0.95, 0.08], raketbrada: [FORDON.raketbrada, P + 0.75, 0.75], guldcykel: [FORDON.guldcykel, P + 0.95, 0.08], moln: [FORDON.moln, P + 0.8, 0.15], flygmatta: [FORDON.flygmatta, P + 0.7, 0.85], ufo: [FORDON.ufo, P + 0.5, 0.35],
  trollhatt: [wizardHat, 0.3, 0.12], pirathatt: [pirateHat, 0.25, 0.1], kattoron: [catEars, 0.25, 0.05], vingar: [wingShape, 0.25, 0], skal: [shell, -0.45, 0.05], palkrans: [garland, 0.2, 0.5], palkrona: [petCrown, 0.3, 0.25], jacka: [() => jacketParts('guld'), P - 0.35, 0.05], ...Object.fromEntries(Object.entries(trailShapes).map(([id, parts]) => [id, [parts, 0, 0]])), ...Object.fromEntries(Object.keys(VAROR.monster.val).map(mal => [mal, [() => boardParts({ mal }), 0.55, 1.05]])),
}, SIGNS = { niva: 'berg', laddad: 'stjarna', fard: 'aka', snurra: 'snurra', robot: 'robot', disko: 'disko' }, shots = {};
function picture(id) {
  if (SIGNS[id]) return el('span', 'kortbild', symbol(SIGNS[id]), ...(id === 'niva' ? [el('b', '', String(CONFIG.butik.niva))] : [])); if (arVan(id)) return icon(id);
  const key = id === 'monster' ? 'eld' : id; return toCanvas(shots[key] ??= (() => { const [parts, turn, tilt] = THINGS[key], m = new Mesh(build(parts(), 'form', 0.2), makeMatte()); m.rotation.set(tilt, turn, 0); const img = snapshot(m, 176); m.geometry.dispose(); m.material.dispose(); return img; })(), 'bild');
}

/* ---------- Saldot ---------- */
export function showCoins() { const { who } = people; $('butikMynt').textContent = $('butikSaldo').lastElementChild.textContent = who.mynt; show('butikMynt', !guest(who)); show('butikSaldo', !guest(who)); showCards(); }
/* Det som servern svarade blir spelarens nya pung */
function wallet(who, { mynt, ager, pa, mal, pal }) { Object.assign(who, { mynt, ager, pa, mal, ...(pal !== undefined && { pal }) }); if (who === people.who) showCoins(); }
/* Rundan eller passet är sparat och betalt */
export function paid(who, receipt) { if (!receipt) return; who.mynt = receipt.saldo; if (who === people.who) showCoins(); }

/* ---------- Startkorten: väljs i menyn, betalas när rundan börjar och gäller bara den ---------- */
const chosen = new Map(), cards = who => { if (!chosen.has(who.id)) chosen.set(who.id, new Set()); return chosen.get(who.id); }, price = list => list.reduce((s, id) => s + VAROR[id].pris, 0);
/* Färdmedlet finns inte i skateboardvärlden, för där åker man redan */
const usable = id => id !== 'fard' || env.name !== 'skate';
function canPick(who, id) { const list = [...cards(who)]; return !guest(who) && usable(id) && who.mynt >= price(list.includes(id) ? list : [...list, id]); }
function pickCard(who, id, on) { cards(who)[on ? 'add' : 'delete'](id); sound.step(); showCards(); }
export function showCards() {
  const { who } = people, mine = cards(who); while (price([...mine]) > who.mynt) mine.delete([...mine].at(-1));
  show('kortRad', !guest(who) && choice('lage') === 'fjall' && who.mynt >= Math.min(...KORT.map(id => VAROR[id].pris)));      // räcker mynten inte till något kort syns de bara i butiken
  for (const id of KORT) { const box = $('kort-' + id); box.checked = mine.has(id) && usable(id); box.disabled = !canPick(who, id); box.closest('label').title = !usable(id) ? 'Finns inte i skateboardvärlden' : box.disabled ? hinder(id, who) ?? 'Mynten räcker inte till fler kort' : VAROR[id].om; }
}
$('kortval').append(...KORT.map(id => { const box = el('input'); Object.assign(box, { type: 'checkbox', id: 'kort-' + id }); box.setAttribute('aria-label', `${VAROR[id].namn}, ${VAROR[id].pris} mynt`); box.onchange = () => pickCard(people.who, id, box.checked); return el('label', 'bricka', box, el('span', '', el('i', '', symbol(SIGNS[id]), coins(VAROR[id].pris)), VAROR[id].kort)); }));
/* När rundan börjar. Svarar med korten som gäller. Köpet går till servern i bakgrunden. Kommer det inte fram får man tillbaka mynten, men behåller korten i rundan. */
export function playCards(climb) {
  const { who } = people, list = climb && !guest(who) ? [...cards(who)].filter(usable) : [], sum = price(list); if (!list.length || sum > who.mynt) return {};
  chosen.delete(who.id); who.mynt -= sum; showCoins();
  api('POST', 'butik/' + who.id, { varor: list }).then(p => wallet(who, p), e => { who.mynt += sum; showCoins(); console.warn('Startkorten betalades inte:', e.message); });
  return Object.fromEntries(list.map(id => [id, true]));
}

/* ---------- Provhytten ---------- */
let picked = null, look = null, from = 'meny', busy = false;
/* Saken på figuren eller följeslagaren, tillsammans med det man redan har på sig */
function tryOn() {
  const { who } = people, v = VAROR[picked], value = !v ? null : v.val ? look : picked, pa = { ...who.pa, ...(v?.plats && v.plats !== 'van' && { [v.plats]: value }) };
  dress({ ...who, pa }); ui.vy = v?.vy ?? 'fram'; ui.akdon = v?.plats === 'akdon' ? picked : null; setPal(arVan(picked) ? picked : who.pal ?? (v?.sort === 'van' ? 'rav' : null), pa);      // den som inte har en följeslagare får se saken på räven
}
/* Allt tillbaka som det var */
function undress() { const { who } = people; dress(who); setPal(who.pal, who.pa); ui.akdon = null; tryRide(null); showFace(); }

const wearing = (who, id) => { const v = VAROR[id]; return arVan(id) ? who.pal === id : v.val ? Object.hasOwn(v.val, who.pa[v.plats] ?? '') : who.pa[v.plats] === id; };
function choose(id) { picked = id; const v = VAROR[id]; if (v.val) look = people.who.pa[v.plats] ?? Object.keys(v.val)[0]; tryOn(); act({ bak: 'tuta', van: 'peka', brada: 'peka' }[ui.vy] ?? 'jubel'); sound.step(); fill(); $('hyllor').querySelector(`[data-vara=${id}]`).scrollIntoView({ block: 'nearest' }); }

/* ---------- Hyllorna ---------- */
function tag(who, id) { const v = VAROR[id]; if (v.sort === 'kort') return cards(who).has(id) ? el('b', 'min', 'Vald') : coins(v.pris); return !who.ager.includes(id) ? coins(v.pris) : el('b', 'min', wearing(who, id) ? 'På' : 'Din'); }
function fill() {
  const { who } = people, B = CONFIG.butik;
  for (const b of $('hyllor').querySelectorAll('button')) { const id = b.dataset.vara; b.setAttribute('aria-pressed', id === picked); b.lastElementChild.replaceWith(tag(who, id)); b.classList.toggle('mal', who.mal === id); }
  const v = VAROR[picked]; if (!v) return; const mine = who.ager.includes(picked), card = v.sort === 'kort', no = mine ? null : hinder(picked, who), goal = who.mal === picked, on = card ? cards(who).has(picked) : mine && wearing(who, picked);
  $('varaNamn').textContent = v.namn; show('varaPris', !mine); $('varaPris').replaceChildren(coins(v.pris)); $('varaOm').textContent = v.om; show('varaVal', !!v.val);
  $('varaVal').replaceChildren(...Object.entries(v.val ?? {}).map(([k, name]) => { const box = el('input'); Object.assign(box, { type: 'radio', name: 'utseende', value: k, checked: k === look }); box.onchange = () => { look = k; tryOn(); sound.step(); if (mine) wear(true); }; return el('label', '', box, el('span', '', name)); }));
  const why = guest(who) ? 'Som gäst kan du titta och prova. Skapa en spelare om du vill tjäna mynt.' : card ? (!usable(picked) || (!on && !canPick(who, picked)) ? (usable(picked) ? no ?? 'Mynten räcker inte till fler kort.' : '') : 'Betalas när nästa runda i Fjälltoppen börjar.') : no; $('varaVarfor').textContent = why ?? ''; show('varaVarfor', !!why);
  const buy = $('varaKop'), save = $('varaSpara'); show('varaKop', !guest(who)); buy.disabled = busy || (card ? !on && !canPick(who, picked) : !!no);
  const AKA = !['klader', 'van'].includes(v.sort); buy.lastElementChild.textContent = card ? (on ? 'Ta bort kortet' : 'Välj till nästa runda') : !mine ? 'Köp' : arVan(picked) ? (on ? 'Stanna hemma' : 'Följ med!') : on ? (AKA ? 'Använd inte' : 'Ta av') : AKA ? 'Använd' : 'Ta på'; buy.classList.toggle('av', on);
  show('varaSpara', !guest(who) && !mine && !card && who.mynt < v.pris); save.setAttribute('aria-pressed', goal); save.textContent = goal ? 'Du sparar till den' : 'Spara till den'; show('varaFot', true); $('hyllor').style.setProperty('--fot', $('varaFot').offsetHeight + 'px');
}
function shelves() {
  $('hyllor').replaceChildren(...Object.entries(CONFIG.butik.hyllor).map(([sort, name]) => el('section', '', el('h3', '', name), el('div', '', ...Object.keys(VAROR).filter(id => VAROR[id].sort === sort).map(id => {
    const v = VAROR[id], b = el('button', 'vara', picture(id), el('span', '', v.kort ?? v.namn), el('i')); b.dataset.vara = id; b.onclick = () => choose(id); return b;
  })))));
  // Genvägarna till hyllorna längre ned
  $('hyllval').replaceChildren(...Object.entries(CONFIG.butik.genvag).map(([sort, name]) => { const b = el('button', '', name); b.onclick = () => { sound.step(); $('hyllor').scrollTo({ top: $('hyllor').children[Object.keys(CONFIG.butik.hyllor).indexOf(sort)].offsetTop - $('hyllor').offsetTop, behavior: calmMotion.matches ? 'auto' : 'smooth' }); }; return b; }));
}
function open(where) {
  from = where; picked = null; resetRound({ auto: true, demo: true }); setMode('butik'); show('varaFot', false); show('butikFel', false); if (!$('hyllor').childElementCount) shelves(); tryOn(); showCoins(); fill();
  const { who } = people, first = who.mal ?? (guest(who) || !who.ager.length ? 'mantel' : null); $('hyllor').scrollTop = 0; if (first) { picked = first; tryOn(); fill(); }
}
export function closeShop() { undress(); resetRound({ auto: true }); setMode(from); showCoins(); }

/* ---------- Köpa, ta på och spara till ---------- */
function wear(on) {
  const { who } = people, v = VAROR[picked]; if (arVan(picked)) { who.pal = on ? picked : null; save(who, { pal: who.pal }); }
  else { who.pa = { ...who.pa }; if (on) who.pa[v.plats] = v.val ? look : picked; else delete who.pa[v.plats]; save(who, { pa: who.pa }); }
  on ? tryOn() : undress(); fill();
}
$('varaKop').onclick = async () => {
  const { who } = people, id = picked, v = VAROR[id]; show('butikFel', false);
  if (v.sort === 'kort') { pickCard(who, id, !cards(who).has(id)); return fill(); } if (who.ager.includes(id)) { sound.step(); return wear(!wearing(who, id)); }
  busy = true; fill();
  try { wallet(who, await api('POST', 'butik/' + who.id, { varor: [id] })); if (v.val && look !== who.pa[v.plats]) { who.pa = { ...who.pa, [v.plats]: look }; save(who, { pa: who.pa }); } if (ui.mode === 'butik' && picked === id) { tryOn(); act('jubel'); confetti(player.x, 40); sound.win(); } }
  catch (e) { $('butikFel').textContent = e.status ? e.message : TEXT.retry; show('butikFel', true); }
  busy = false; if (ui.mode === 'butik') fill();
};
$('varaSpara').onclick = () => { const { who } = people; who.mal = who.mal === picked ? null : picked; save(who, { mal: who.mal }); sound.star(4); fill(); };

/* ---------- Mynten på resultatskärmen: en rad för varje sak som gav mynt, och hur långt det är kvar till sparmålet ---------- */
export function showReceipt(who, receipt, countUp) {
  show('slutMynt', !!receipt); if (!receipt) return; const goal = sparmal(who, receipt.summa);
  $('slutMyntRader').replaceChildren(...receipt.rader.map(([text, n]) => el('li', '', text, el('b', '', '+' + n)))); countUp($('slutMyntSumma'), receipt.summa); $('slutMyntSaldo').textContent = `Du har ${receipt.saldo}`;
  show('slutMal', !!goal); if (goal) { $('slutMal').lastElementChild.textContent = goal.text; $('slutMal').querySelector('i').style.width = goal.del * 100 + '%'; $('slutMal').classList.toggle('klart', goal.klart); }
}
$('visaButik').onclick = () => open('meny'); $('slutButik').onclick = () => open('slut'); $('butikTillbaka').onclick = closeShop;
document.querySelectorAll('input[name=lage]').forEach(r => r.addEventListener('change', showCards));
