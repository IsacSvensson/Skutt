/* Vad ett pass består av: längderna, nivåerna och vilken rörelse som kommer när. Bara listor, ingen klocka. Hur det går till står i TRANING.md.
   Ett pass blir en lista av delar: at och len i sekunder, id = rörelsen, fas = varm, pass eller ned.
   work = så länge man arbetar innan det blir marsch: ett tal, eller 'niva' när nivån bestämmer. val = vägskälet börjar här, i sekunder från delens början. */
import { CONFIG } from '../config.js';
import { RORELSER } from './rorelselista.js';
import { lugnaDelar, nedvarvning } from './stallningar.js';

export const SORTER = {
  promenad: { name: 'Promenad', how: 'Höjer pulsen', feel: 'Du kan prata men inte sjunga', minuter: [10, 20, 30], nivaer: ['lugnt', 'lagom', 'raskt'] },
  kraft: { name: 'Kraft', how: 'Ansträngande', feel: 'Du orkar bara korta meningar', minuter: [10, 20], nivaer: ['latt', 'lagom', 'hard'] },
  lugn: { name: 'Lugn stund', how: 'Mjukt och stilla', feel: 'Långsamma rörelser och andetag', minuter: [5, 10, 15], nivaer: null },
};
export const NIVAER = { lugnt: 'Lugnt', lagom: 'Lagom', raskt: 'Raskt', latt: 'Lätt', hard: 'Hård' };
export const nyckel = (sort, minuter, niva = 0) => (SORTER[sort].nivaer ? `${sort}-${minuter}-${SORTER[sort].nivaer[niva]}` : `${sort}-${minuter}`);
/* Nyckeln tillbaka till sort, minuter och nivå, eller null om passet inte finns */
export function las(key) {
  const [sort, min, name, more] = String(key).split('-'), s = Object.hasOwn(SORTER, sort) ? SORTER[sort] : null, minuter = +min; if (!s || !s.minuter.includes(minuter) || String(minuter) !== min || more !== undefined) return null;
  const niva = s.nivaer ? s.nivaer.indexOf(name) : 0; return niva < 0 || (!s.nivaer && name !== undefined) ? null : { key, sort, minuter, niva };
}
/* Till exempel Promenad, 20 minuter, lagom */
export const namn = key => { const p = las(key), s = SORTER[p.sort]; return `${s.name}, ${p.minuter} minuter${s.nivaer ? ', ' + NIVAER[s.nivaer[p.niva]].toLowerCase() : ''}`; };

/* ---------- Promenaden ---------- */
const ALL = ['sidokliv', 'slag', 'vsteg', 'knalyft', 'armarupp', 'halspark', 'stjarna', 'kors', 'sidolyft', 'minisquat'], TURNED = [...ALL.slice(5), ...ALL.slice(0, 5)];
const PROMENAD = { 10: { varm: 120, vagval: [1, 3], pass: [['sidokliv', 'knalyft', 'slag', 'minisquat'], ['halspark', 'armarupp', 'vsteg', 'kors'], ['sidolyft', 'knalyft', 'halspark', 'stjarna']] },
  20: { varm: 150, vagval: [2, 4, 6, 8], pass: [ALL, TURNED] }, 30: { varm: 180, vagval: [3, 5, 7, 9, 11, 13], pass: [ALL, TURNED].map(l => [...l, ...l.slice(0, 6)]) } };
/* ---------- Kraftpasset. V = minuten har ett vägskäl, och | är en minuts marsch mellan två omgångar ---------- */
const KRAFT = {
  10: { varm: 120, pass: ['knaboj axelpressV sidoutfall dragnedV hoftfallning korsk', 'ettben axelpressV hoftfallning dragnedV knaboj tahavning'] },
  20: { varm: 180, pass: ['knaboj axelpressV sidoutfall korsk | ettben dragnedV hoftfallning tahavning | knaboj axelpress sidoutfall korsk', 'ettben dragnedV hoftfallning tahavning | knaboj axelpressV sidoutfall korsk | ettben dragned hoftfallning tahavning'] },
};
const VARM = { promenad: { 120: ['marsch', 'axelrull', 'sidotapp', 'marsch'], 150: ['marsch', 'axelrull', 'sidotapp', 'knalyft', 'marsch'], 180: ['marsch', 'axelrull', 'sidotapp', 'knalyft', 'armarupp', 'marsch'] },
  kraft: { 120: ['marsch', 'axelrull', 'sidotapp', 'minisquat'], 180: ['marsch', 'axelrull', 'sidotapp', 'knalyft', 'hoftcirkel', 'minisquat'] } };
/* Så många olika pass det finns av en sort och längd */
export const varianter = ({ sort, minuter }) => (sort === 'lugn' ? 1 : { promenad: PROMENAD, kraft: KRAFT }[sort][minuter].pass.length);

/* n = hur många sådana pass man har gjort förut, så att det blir olika varje gång. vagg = det finns en fri vägg. band = gummibandet är framme i dag. hopp = av, studs eller hopp. */
export function planera(key, { n = 0, vagg = false, band = false, hopp = 'av' } = {}) {
  const p = las(key), { sort, minuter } = p, total = minuter * 60, bygg = delar => ({ ...p, total, delar }); if (sort === 'lugn') return bygg(lugnaDelar(minuter));
  const what = { promenad: PROMENAD, kraft: KRAFT }[sort][minuter], pick = what.pass[n % what.pass.length], delar = []; let at = 0; const add = (len, more) => { delar.push({ at, len, ...more }); at += len; };
  VARM[sort][what.varm].forEach(id => add(30, { fas: 'varm', id, easy: true }));
  if (sort === 'promenad') pick.forEach((id, i) => { add(60, { fas: 'pass', id, work: 60 }); add(30, { fas: 'pass', id: 'marsch', ...(what.vagval.includes(i + 1) && { val: 0 }) }); });
  else pick.split(' ').forEach(w => { if (w === '|') return add(60, { fas: 'pass', id: 'marsch', val: 30, vila: true }); const val = w.endsWith('V'), id = val ? w.slice(0, -1) : w; add(60, { fas: 'pass', id: vagg && id === 'tahavning' ? 'vaggpress' : band && id === 'dragned' ? 'bandisar' : id, work: val ? 30 : 'niva', ...(val && { val: 30 }) }); });
  if (hopp !== 'av') delar.forEach(d => { if (d.fas === 'pass' && d.id === (sort === 'kraft' ? 'tahavning' : 'knalyft')) d.id = 'studs'; });
  if (hopp === 'hopp') jumps(delar, what.varm, total);
  delar.push(...nedvarvning(at, what.varm - 120)); return bygg(delar);
}
/* Hoppen: högst två gånger, aldrig i rad, aldrig de första fem minuterna och bara i andra halvan av passet. Vanliga rörelsen är kvar runt om. */
export const HOPP = { stjarna: 'hoppstjarna', knalyft: 'hoppsasteg', studs: 'smahopp', knaboj: 'upphopp', tahavning: 'smahopp' };
function jumps(delar, varm, total) {
  const J = CONFIG.traning.hopp, half = varm + (total - 2 * varm) / 2, moves = delar.filter(d => d.fas === 'pass' && d.work), late = moves.filter(d => d.at >= Math.max(J.from, half) && HOPP[d.id]); let left = J.most, last = -9;
  for (const d of late) { const i = moves.indexOf(d); if (left && i - last > 1) { d.hopp = HOPP[d.id]; left--; last = i; } }
}
/* Det som räknas i en rörelse: steg, repetitioner eller bara tid */
export const raknas = id => (RORELSER[id]?.mat === 'steg' ? 'steg' : RORELSER[id]?.mat ? 'reps' : 'tid');
