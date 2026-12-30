/* Mynten och butiken: vad en runda ger, om ett köp går och vad man får ha på sig. Används av spelet, servern (server/db.js) och den statiska versionen (statisk/api.js), och testas i Node.
   Saldot räknas alltid av den som sparar rundan. Webbläsaren berättar bara vad som hände och vad man vill köpa. */
import { CONFIG } from '../config.js';
import { MEDALS } from '../egna/regler.js';

const B = CONFIG.butik, T = B.tjana, WORLDS = Object.values(CONFIG.finds.worlds), MOST = 100;
export const VAROR = B.varor;
export const KORT = Object.keys(VAROR).filter(id => VAROR[id].sort === 'kort');
const stop = (status, message) => { throw Object.assign(new Error(message), { status }); }, bad = what => stop(400, `Ogiltigt värde: ${what}`);
const known = id => (typeof id === 'string' && Object.hasOwn(VAROR, id) ? VAROR[id] : null);

/* ---------- Vad en runda ger ---------- */
/* Bragderna ur spelets egen räkning (tally i game.js). Skickas med rundan. */
export function bragder({ bosses = [], tracks = [], chases = [], bonuses = [], finds = [] }) {
  const medal = Object.fromEntries(Object.keys(T.medalj).map(k => [k, 0])); for (const [, got, total] of tracks) if (got > 0) medal[MEDALS.find(([from]) => got / total >= from)[1]]++;
  return { boss: bosses.filter(b => b[1]).length, ...medal, undan: chases.filter(c => c[2]).length, bonus: bonuses.filter(([, got, total]) => got / total > 0.5).length, fynd: finds.length };
}
const LABELS = { boss: ['besegrad boss', 'besegrade bossar'], guld: ['guldmedalj', 'guldmedaljer'], silver: ['silvermedalj', 'silvermedaljer'], brons: ['bronsmedalj', 'bronsmedaljer'], undan: ['gång undan i jakten', 'gånger undan i jakten'], bonus: ['bra bonusbana', 'bra bonusbanor'], fynd: ['ny sak i samlingen', 'nya saker i samlingen'] };
const minutes = s => (s < 60 ? `${Math.round(s)} sekunder` : s < 90 ? '1 minut' : `${Math.round(s / 60)} minuter`);
/* En rad per sak som gav mynt: [text, mynt]. Rundor utan kamera ger inget. */
export function rader({ mode, input, seconds, cleared, total, bragder: b }) {
  if (input !== 'kamera') return []; const climb = mode === 'fjall', rows = [];
  if (b !== undefined && b !== null && (typeof b !== 'object' || Array.isArray(b))) bad('bragder');
  rows.push([climb ? minutes(seconds) : `${minutes(seconds)}, ${total ? Math.round(cleared / total * 100) : 0} % klarade`, Math.round(seconds / 60 * (climb ? T.minut : total ? T.tid * cleared / total : 0))]);
  for (const id in LABELS) { const n = b?.[id] ?? 0; if (!Number.isInteger(n) || n < 0 || n > MOST) bad('bragder'); if (n) rows.push([`${n} ${LABELS[id][n > 1 ? 1 : 0]}`, n * (T.medalj[id] ?? T[id])]); }
  return rows.filter(r => r[1] > 0);
}
/* Ett träningspass för vuxna ger lika mycket per minut som Fjälltoppen */
export const passrader = ({ input, seconds }) => (input === 'kamera' ? [[minutes(seconds), Math.round(seconds / 60 * T.pass)]].filter(r => r[1] > 0) : []);

/* ---------- Spelarens pung: { mynt, ager, pa, mal } ----------
   ager = köpta saker, pa = vad som är på, plats för plats, mal = saken man sparar till */
export const pung = saved => ({ mynt: B.start, ager: [], pa: {}, mal: null, ...saved });
/* Lägger mynten i pungen. Svarar med den nya pungen och kvittot som visas på resultatskärmen. */
export function betala(old, rows) { const p = pung(old), summa = rows.reduce((s, r) => s + r[1], 0); p.mynt += summa; return [p, { rader: rows, summa, saldo: p.mynt }]; }

/* Följeslagarna som köps: draken och robothunden. De andra får man i samlingen. */
export const arVan = id => known(id)?.plats === 'van';
/* Har spelaren en följeslagare att klä? found = sakerna i samlingen */
export const harVan = ({ found = [], ager = [] }) => ager.some(arVan) || WORLDS.some(w => Object.keys(w.things).every(id => found.includes(id)));
/* Varför saken inte går att köpa, eller null */
export function hinder(id, who) {
  const v = known(id); if (!v) return 'Varan finns inte.';
  if (who.ager.includes(id)) return 'Du har redan den.';
  if (v.sort === 'van' && !harVan(who)) return 'Hitta alla fem sakerna i en värld först, så får du en följeslagare.';
  return who.mynt < v.pris ? `Det saknas ${v.pris - who.mynt} mynt.` : null;
}
/* Köper allt i listan eller inget. Startkort förbrukas direkt, resten blir ens egna och tas på. */
export function kop(old, list, found = []) {
  const p = pung(old); if (!Array.isArray(list) || !list.length || list.length > 5 || new Set(list).size !== list.length) bad('varor'); p.ager = [...p.ager]; p.pa = { ...p.pa };
  for (const id of list) {
    const no = hinder(id, { ...p, found }), v = VAROR[id]; if (no) stop(known(id) ? 409 : 400, no);
    p.mynt -= v.pris; if (v.sort === 'kort') continue; p.ager.push(id); if (v.plats !== 'van') p.pa[v.plats] = v.val ? Object.keys(v.val)[0] : id; if (p.mal === id) p.mal = null;
  }
  return p;
}
/* Vad som står på en plats: varans namn, eller ett av utseendena som ingår i den */
export const varaPa = (plats, value) => Object.keys(VAROR).find(id => VAROR[id].plats === plats && (VAROR[id].val ? Object.hasOwn(VAROR[id].val, value) : id === value));
/* Byter kläder och sparmål. Bara det man äger går att ha på sig, och bara det man inte äger går att spara till. */
export function andra(old, body) {
  const p = pung(old);
  if ('pa' in body) {
    if (!body.pa || typeof body.pa !== 'object' || Array.isArray(body.pa)) bad('pa');
    p.pa = Object.fromEntries(Object.entries(body.pa).filter(([, v]) => v !== null).map(([plats, v]) => { const id = plats !== 'van' && typeof v === 'string' && varaPa(plats, v); if (!id || !p.ager.includes(id)) bad('pa'); return [plats, v]; }));
  }
  if ('mal' in body) { if (body.mal !== null && (!known(body.mal) || VAROR[body.mal].sort === 'kort' || p.ager.includes(body.mal))) bad('mal'); p.mal = body.mal; }
  return p;
}
/* En köpt följeslagare får bara den som äger den ta med sig */
export const farFolja = (pal, { ager }) => !arVan(pal) || ager.includes(pal);

/* Hur långt det är kvar till sparmålet. summa = vad den senaste rundan gav, om man just har spelat. */
export function sparmal({ mynt, mal }, summa = 0) {
  const v = known(mal); if (!v) return null; const left = v.pris - mynt, n = summa > 0 ? Math.ceil(left / summa) : 0;
  const text = left <= 0 ? `Nu räcker mynten till ${v.namn[0].toLowerCase() + v.namn.slice(1)}!` : `${v.namn}: ${mynt} av ${v.pris}` + (n > 0 && n <= 10 ? `, ungefär ${n === 1 ? 'en runda' : n + ' rundor'} till` : '');
  return { klart: left <= 0, del: Math.min(1, mynt / v.pris), text };
}
