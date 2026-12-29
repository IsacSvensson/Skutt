/* Resan: 30 pass i egen takt, och vilket pass som föreslås nästa gång. Bara regler. Tabellerna förklaras i TRANING.md.
   Allt räknas ut ur listan med gjorda pass, så ett borttaget pass eller en inläst fil ger alltid rätt svar. */
import { gjort } from './format.js';
import { las, nyckel } from './plan.js';

/* Trapporna: ett steg åt höger är ett steg tyngre. UTANFOR = pass som inte ligger på trappan: [ett steg lättare, ett steg tyngre] */
export const TRAPPA = { promenad: ['promenad-10-lugnt', 'promenad-10-lagom', 'promenad-20-lugnt', 'promenad-20-lagom', 'promenad-20-raskt', 'promenad-30-lagom', 'promenad-30-raskt'], kraft: ['kraft-10-latt', 'kraft-10-lagom', 'kraft-20-latt', 'kraft-20-lagom', 'kraft-20-hard'] };
const UTANFOR = { 'promenad-10-raskt': ['promenad-10-lagom', 'promenad-20-lagom'], 'promenad-30-lugnt': ['promenad-20-lagom', 'promenad-30-lagom'], 'kraft-10-hard': ['kraft-10-lagom', 'kraft-20-latt'] };
const listFor = key => TRAPPA[las(key).sort];
const steg = (key, d) => { if (UTANFOR[key]) return UTANFOR[key][d > 0 ? 1 : 0]; const l = listFor(key); return l[Math.max(0, Math.min(l.length - 1, l.indexOf(key) + d))]; };
export const upp = key => steg(key, 1), ner = key => steg(key, -1);
/* Hur tungt ett pass är, för att jämföra två av samma sort */
export const tyngd = key => (UTANFOR[key] ? (tyngd(UTANFOR[key][0]) + tyngd(UTANFOR[key][1])) / 2 : listFor(key).indexOf(key));

const P = (min, niva) => nyckel('promenad', min, niva), K = (min, niva) => nyckel('kraft', min, niva), L = min => nyckel('lugn', min);
/* Fem pass i varje värld: promenad, kraft, promenad, kraft och ett valfritt */
export const VARLDAR = ['vinter', 'djungel', 'godis', 'spel', 'musik', 'skate'];
export const RESAN = [P(10, 0), K(10, 0), P(10, 1), K(10, 0), L(5), P(20, 0), K(10, 0), P(20, 0), K(10, 0), L(5), P(20, 1), K(10, 0), P(20, 1), K(10, 1), L(10),
  P(20, 1), K(10, 1), P(20, 2), K(10, 1), L(10), P(20, 2), K(20, 0), P(20, 2), K(20, 0), L(15), P(30, 1), K(20, 0), P(30, 1), K(20, 1), L(15)];
export const varldFor = i => VARLDAR[Math.floor(i / 5)];
const sortFor = i => las(RESAN[i]).sort, FREE = 4;

/* Vilka platser som är fyllda. Alla pass räknas om minst halva är gjord. passes = nyast först. */
export function resan(passes, start = 0) {
  const klar = new Map(), from = start ?? 0, open = i => i >= from && !klar.has(i), nasta = () => { for (let i = from; i < 30; i++) if (open(i)) return i; return null; };
  for (const p of [...passes].reverse()) { if (!gjort(p)) continue; const i = plats(p.kind, open, nasta()); if (i !== null) klar.set(i, p); }
  return { klar, from, nasta: nasta(), open };
}
/* Platsen ett pass fyller: samma sort i världen man är i, annars den valfria, annars nästa */
function plats(sort, open, next) { if (next === null) return null; const w = Math.floor(next / 5) * 5; for (let i = w; i < w + FREE; i++) if (open(i) && sortFor(i) === sort) return i; return open(w + FREE) ? w + FREE : next; }
export const platsFor = (sort, passes, start) => { const r = resan(passes, start); return plats(sort, r.open, r.nasta); };

/* ---------- Nästa förslag ---------- */
const DAG = 864e5, dagar = (a, b) => Math.round((new Date(a).setHours(0, 0, 0, 0) - new Date(b).setHours(0, 0, 0, 0)) / DAG);
const summa = p => Math.sign(p.paths.reduce((a, b) => a + b, 0));
export const VARFOR = { forsta: 'Ett bra pass att börja med.', resan: 'Nästa pass i Resan.', upp: 'Förra passet kändes lätt, så här är ett steg till.', samma: 'Samma som sist, en gång till.', ner: 'Lite lättare än sist.', slut: 'Nivån du slutade på sist.', mellan: 'En promenad mellan kraftpassen.', mjuk: 'En mjuk start.', lugn: 'En stund för andetagen.' };
/* Svarar med { key, varfor }. passes = nyast först, start = platsen i Resan där man började.
   Ett påbörjat pass höjer aldrig något. Kändes det tungt får det ändå göra nästa lättare. */
export function forslag(passes, { start = 0, now = Date.now() } = {}) {
  const r = resan(passes, start), done = passes.filter(p => gjort(p) || p.felt === 'tungt'), work = done.filter(p => p.kind !== 'lugn'), last = done[0], slot = r.nasta; if (!last) return { key: RESAN[slot ?? 0], varfor: 'forsta' };
  const away = dagar(now, last.startedAt) >= 14; let sort = slot === null ? (work[0]?.kind === 'promenad' ? 'kraft' : 'promenad') : sortFor(slot), changed = false;
  if (sort === 'lugn' && last.kind === 'lugn') sort = 'promenad'; if (sort === 'lugn' && !away) return { key: RESAN[slot], varfor: 'lugn' }; if (sort === 'lugn') sort = 'promenad';
  // Kraft högst två gånger i veckan, med minst en dag emellan
  if (sort === 'kraft') { const k = passes.filter(p => p.kind === 'kraft' && p.seconds >= 60); if (k.filter(p => dagar(now, p.startedAt) < 7).length >= 2 || (k[0] && dagar(now, k[0].startedAt) < 2)) { sort = 'promenad'; changed = true; } }
  let next = null; for (let i = slot ?? 30; i < 30; i++) if (r.open(i) && sortFor(i) === sort) { next = RESAN[i]; break; }
  const same = work.filter(p => p.kind === sort), p = same[0]; next ??= p?.plan ?? TRAPPA[sort][0]; if (!p) return { key: next, varfor: changed ? 'mellan' : 'resan' };
  if (away) return { key: ner(p.plan), varfor: 'mjuk' };
  const way = summa(p), end = nyckel(sort, p.minutes, p.levelTo); let key = next, why = 'resan';
  if (p.felt === 'latt') [key, why] = way < 0 ? [p.plan, 'samma'] : [upp(p.plan), 'upp'];
  else if (p.felt === 'lagom' && way) [key, why] = [end, 'slut'];
  else if (p.felt === 'tungt') [key, why] = way > 0 && same[1]?.felt !== 'tungt' ? [p.plan, 'samma'] : [ner(p.plan), 'ner'];
  // Aldrig mer än ett steg tyngre, och aldrig två höjningar i rad
  if (tyngd(key) > tyngd(p.plan)) { const before = work.slice(1).find(q => q.kind === work[0].kind), raised = before && tyngd(work[0].plan) > tyngd(before.plan); if (raised) [key, why] = [p.plan, 'samma']; else if (tyngd(key) > tyngd(upp(p.plan))) key = upp(p.plan); }
  if (key === p.plan && why !== 'slut') why = why === 'resan' ? 'resan' : 'samma'; return { key, varfor: changed ? 'mellan' : why };
}
/* De två första passen av varje sort går det bara att höja en nivå */
export const tak = (sort, passes) => (passes.filter(p => p.kind === sort && gjort(p)).length < 2 ? 1 : 2);
/* Vilket av de olika passen det blir */
export const nummer = (key, passes) => { const { sort, minuter } = las(key); return passes.filter(p => p.kind === sort && p.minutes === minuter && gjort(p)).length; };
/* Hopp föreslås först när kroppen har vant sig. Efter två veckors uppehåll blir hopp mjuk studs igen. */
export const redoForHopp = all => { const passes = all.filter(gjort); return passes.length >= 8 && passes.filter(p => p.kind === 'kraft' && p.levelTo >= 1).length >= 4 && passes.filter(p => p.moves.some(m => m.id === 'studs')).length >= 2; };
export const hoppNu = (hopp, passes, now = Date.now()) => { const last = passes.find(gjort); return hopp === 'hopp' && last && dagar(now, last.startedAt) >= 14 ? 'studs' : hopp; };
/* Vikter föreslås efter två kraftpass i rad som kändes lätta eller lagom */
export const redoForVikter = passes => { const k = passes.filter(p => p.kind === 'kraft' && gjort(p)).slice(0, 2); return k.length === 2 && k.every(p => p.felt === 'latt' || p.felt === 'lagom'); };
