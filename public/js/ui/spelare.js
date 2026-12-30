/* Spelarna: vem som spelar, omklädningsrummet, vems tur det är och det som sparas på servern. */
import { CONFIG } from '../config.js';
import { $, store } from '../util.js';
import { api, dropPasses, sendQueue, TEXT } from '../api.js';
import { sound } from '../sound.js';
import { plus } from '../figur.js';
import { portrait, LOOK } from '../karaktar.js';
import { setPal } from '../samling.js';
import { act, dress } from '../avatar.js';
import { game, on, resetRound } from '../game.js';
import { choice, flashText, setMode, show, showError } from './skarm.js';
import { goMenu, leaveCamera } from './meny.js';
import { better, showMedals } from './medaljer.js';
import { showCoins } from './butik.js';

const GUEST = { id: null, name: 'Gäst', ...LOOK, limits: null, skill: null, found: [], pal: null, medals: {}, mynt: 0, ager: [], pa: {}, mal: null };
export const people = { who: GUEST, list: [] };

export async function showPlayers() {
  setMode('vem'); showError('vemFel', '');
  let list = [];
  try { list = people.list = await api('GET', 'profiles'); sendQueue().then(async n => { if (n) refresh(await api('GET', 'profiles')); }).catch(() => {}); }
  catch { showError('vemFel', TEXT.players); }
  const buttons = list.map(p => { const b = document.createElement('button'); b.append(portrait(p), p.name); b.onclick = () => choosePlayer(p); return b; });
  const add = document.createElement('button'); add.id = 'nySpelare'; add.append(plus(), 'Ny spelare');
  add.onclick = () => openDresser(null);
  if ($('vemFel').hidden) buttons.push(add);
  $('spelare').replaceChildren(...buttons);
  show('gast', true);                    // först nu fungerar knappen
}
/* Rundor som låg i kön har just gett mynt */
function refresh(list) { for (const p of list) { const old = people.list.find(x => x.id === p.id); if (old) old.mynt = p.mynt; } showCoins(); }
function choosePlayer(p) {
  if (p.id !== null && !people.list.some(x => x.id === p.id)) people.list = [...people.list, p];
  setPlayer(p); showTurns(); goMenu();
}
export function setPlayer(p) {
  people.who = p; dress(p); loadSaved(p); setPal(p.pal, p.pa); store.set('spelare', p.id === null ? null : String(p.id));
  $('menyNamn').textContent = p.id === null ? 'Hej!' : `Hej ${p.name}!`; showFace(); showMedals(p); showCoins(); show('andra', p.id !== null);
}
export const showFace = () => $('menyFigur').replaceChildren(portrait(people.who));

/* ---------- Fynden och medaljerna sparas på servern. Svarar den inte ligger de kvar på datorn och skickas nästa gång spelaren väljs. ---------- */
export const worldOf = id => Object.values(CONFIG.finds.worlds).find(w => id in w.things);
function loadSaved(p) {
  p.found ??= []; p.pal ??= null; p.medals ??= {}; if (p.id === null) return;
  let unsent = {}; try { unsent = JSON.parse(store.get('medalj.' + p.id)) ?? {}; } catch { /* inget som väntar */ }
  const found = (store.get('fynd.' + p.id) ?? '').split(',').filter(id => id && !p.found.includes(id)), medals = Object.entries(unsent).filter(([world, rank]) => better(rank, p.medals[world]));
  if (found.length) { p.found.push(...found); save(p, { found: p.found }); } if (medals.length) { Object.assign(p.medals, Object.fromEntries(medals)); save(p, { medals: p.medals }); }
}
/* Fynd och medaljer skickas alltid i sin helhet. Servern lägger ihop dem med det den har, så ett anrop som inte kom fram gör ingen skada. */
export async function save(p, body) {
  const { id } = p; if (id === null) return; if (body.found) store.set('fynd.' + id, body.found.join()); if (body.medals) store.set('medalj.' + id, JSON.stringify(body.medals));
  try { await api('PATCH', 'profiles/' + id, body); if (body.found) store.set('fynd.' + id, ''); if (body.medals) store.set('medalj.' + id, ''); } catch (e) { console.warn('Samlingen sparades inte:', e.message); }
}
/* Sparar medaljen om den är finare än den spelaren har i världen */
export function newMedal(world, rank) { const { who } = people; if (!better(rank, who.medals[world])) return; who.medals[world] = rank; showMedals(who); save(who, { medals: who.medals }); }
on.find = id => {
  const { who } = people, w = worldOf(id); if (!who.found.includes(id)) who.found.push(id); const n = Object.keys(w.things).filter(x => who.found.includes(x)).length, all = n === Object.keys(w.things).length;
  if (all) { who.pal = w.pal; setPal(w.pal, who.pa); sound.win(); }
  flashText(all ? `${w.palName} följer med!` : `${w.things[id]}! ${n} av 5`, all ? 2600 : 1700); save(who, { found: who.found, ...(all && { pal: w.pal }) });
};

/* ---------- Turas om: de valda spelarna spelar en runda var, utan att kameran stängs ---------- */
let turns = new Set();
export function showTurns() {
  const { who, list } = people; if (!turns.has(who.id)) turns = new Set([who.id]);
  show('turas', who.id !== null && list.length > 1);
  $('turval').replaceChildren(...list.map(p => {
    const l = document.createElement('label'), box = document.createElement('input'); box.type = 'checkbox'; box.checked = turns.has(p.id); box.disabled = p.id === who.id;
    box.onchange = () => { box.checked ? turns.add(p.id) : turns.delete(p.id); }; l.append(box, portrait(p), p.name); return l;
  }));
}
export function nextPlayer() {
  const { who } = people, list = people.list.filter(p => turns.has(p.id)), i = list.findIndex(p => p.id === who.id);
  return game.byCamera && who.id !== null && list.length > 1 ? list[(i + 1) % list.length] : null;
}

/* ---------- Omklädningsrummet: en ny spelare, eller nytt utseende för den som redan finns ---------- */
let dressing = null;
const LOOKS = ['jacket', 'hat', 'hair', 'hairColor', 'skin', 'foot'], chosenLook = () => Object.fromEntries(LOOKS.map(k => [k, choice(k)])), preview = () => dress({ ...chosenLook(), pa: { ...dressing?.pa, huvud: null } });      // utan kronan, så att mössan syns
/* Figuren blir glad åt nya kläder */
const REACT = ['jubel', 'peka', 'tuta', 'vinka']; let react = 0;
function openDresser(p) {
  dressing = p; $('nyNamn').value = p?.name ?? ''; show('taBort', !!p); $('nyRubrik').textContent = p ? 'Ändra figur' : 'Ny spelare'; showError('nyFel', '');
  const look = { ...LOOK, ...p }; for (const k of LOOKS) { const all = [...document.querySelectorAll(`input[name=${k}]`)]; (all.find(r => r.value === look[k]) ?? all[0]).checked = true; }
  resetRound({ auto: true, demo: true }); setMode('ny'); preview(); if (!p && matchMedia('(pointer: fine)').matches) $('nyNamn').focus();      // på en telefon skulle tangentbordet täcka figuren direkt
}
$('andra').onclick = () => openDresser(people.who);
$('nyPanel').addEventListener('change', e => { preview(); if (LOOKS.includes(e.target.name)) act(REACT[react++ % REACT.length]); });
$('nyPanel').onsubmit = async e => {
  e.preventDefault();
  const body = { name: $('nyNamn').value, ...chosenLook() }, old = dressing;
  try { const p = await api(old ? 'PATCH' : 'POST', old ? 'profiles/' + old.id : 'profiles', body); people.list = people.list.map(x => (x.id === p.id ? p : x)); choosePlayer(p); }
  catch (err) { showError('nyFel', err.status ? err.message : TEXT.retry); }
};
/* Ta bort spelaren, efter en fråga */
$('taBort').onclick = () => { $('bortText').textContent = `Ta bort ${dressing.name} och alla poäng, medaljer, fynd och träningspass? Det går inte att ångra.`; $('bortDialog').showModal(); };
$('bortNej').onclick = () => $('bortDialog').close();
$('bortJa').onclick = async () => {
  const { id } = dressing; $('bortDialog').close();
  try { await api('DELETE', 'profiles/' + id); } catch (err) { return showError('nyFel', err.status ? err.message : TEXT.retry); }
  for (const key of ['fynd.', 'medalj.', 'jakt.']) store.set(key + id, null); dropPasses(id); setPlayer(GUEST); resetRound({ auto: true }); showPlayers();
};
$('nyAvbryt').onclick = () => { dress(people.who); if (dressing) goMenu(); else { resetRound({ auto: true }); showPlayers(); } };
$('gast').onclick = () => { GUEST.skill = null; choosePlayer(GUEST); };      // en gäst kan vara vem som helst, så svårigheten börjar om
$('byt').onclick = () => { leaveCamera(); showPlayers(); };
