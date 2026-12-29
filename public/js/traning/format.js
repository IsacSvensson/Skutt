/* Hur ett träningspass sparas. Samma kontroll används av servern (server/db.js), den statiska versionen (statisk/api.js) och när en fil läses in.
   Inget här berättar hur kroppen mår eller vem det är: bara passet, vägvalen och svaret på hur det kändes. */
import { las } from './plan.js';
import { RORELSER } from './rorelselista.js';
import { STALLNINGAR } from './stallningar.js';

export const KANSLA = ['latt', 'lagom', 'tungt'], MEST = 1000, STANDARD = { hopp: 'av', vagg: false, trygg: false, musik: 2, rost: true, rakna: false, start: null };
const stop = what => { throw Object.assign(new Error(`Ogiltigt värde: ${what}`), { status: 400 }); };
const MOVES = new Set([...Object.keys(RORELSER), ...Object.keys(STALLNINGAR)]), round1 = v => Math.round(v * 10) / 10;

/* fail kan kasta ett eget fel. Svarar med ett pass där bara kända fält är med. */
export function cleanPass(b, fail = stop, now = Date.now()) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) fail('pass');
  const num = (v, lo, hi, what) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : fail(what)), int = (v, lo, hi, what) => (Number.isInteger(num(v, lo, hi, what)) ? v : fail(what)), orNull = (v, fn) => (v === null || v === undefined ? null : fn(v)), list = (v, most, what) => (Array.isArray(v) && v.length <= most ? v : fail(what));
  const plan = typeof b.plan === 'string' ? las(b.plan) : null; if (!plan) fail('plan'); const id = typeof b.id === 'string' && /^[0-9a-f-]{36}$/i.test(b.id) ? b.id.toLowerCase() : fail('id');
  return { id, startedAt: int(b.startedAt, 1.6e12, now + 864e5, 'startedAt'), plan: plan.key, kind: plan.sort, minutes: plan.minuter, seconds: round1(num(b.seconds, 0, 7200, 'seconds')), steps: orNull(b.steps, v => int(v, 0, 20000, 'steps')), reps: orNull(b.reps, v => int(v, 0, 5000, 'reps')),
    moves: list(b.moves ?? [], 60, 'moves').map(m => { if (!m || typeof m !== 'object' || !MOVES.has(m.id)) fail('moves'); return { id: m.id, v: int(m.v, -1, 1, 'moves'), s: round1(num(m.s, 0, 900, 'moves')), n: orNull(m.n, v => int(v, 0, 2000, 'moves')) }; }),
    levelFrom: int(b.levelFrom, 0, 2, 'levelFrom'), levelTo: int(b.levelTo, 0, 2, 'levelTo'), paths: list(b.paths ?? [], 12, 'paths').map(v => int(v, -1, 1, 'paths')), felt: cleanFelt(b.felt, fail), finished: !!b.finished, journey: orNull(b.journey, v => int(v, 0, 29, 'journey')), input: ['kamera', 'tangent'].includes(b.input) ? b.input : fail('input') };
}
/* Ett pass räknas i Resan och i nästa förslag när minst halva är gjort. Kortare pass finns ändå kvar i historiken. */
export const gjort = p => p.seconds >= p.minutes * 30;
export const cleanFelt = (v, fail = stop) => (v === null || v === undefined ? null : KANSLA.includes(v) ? v : fail('felt'));
/* Valen i menyn. Det som saknas behåller sitt gamla värde. start = platsen i Resan där man valde att börja. */
export function cleanSettings(b, old = STANDARD, fail = stop) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) fail('settings'); const s = { ...STANDARD, ...old }, out = {};
  const ok = { hopp: v => ['av', 'studs', 'hopp'].includes(v), vagg: v => typeof v === 'boolean', trygg: v => typeof v === 'boolean', musik: v => [0, 1, 2].includes(v), rost: v => typeof v === 'boolean', rakna: v => typeof v === 'boolean', start: v => v === null || [0, 10, 20].includes(v) };
  for (const k in STANDARD) { out[k] = k in b ? b[k] : s[k]; if (!ok[k](out[k])) fail(k); } return out;
}
/* Filen man sparar sin historik i. Den innehåller inget namn. */
export const tillFil = (settings, passes) => ({ app: 'skutt', format: 1, exportedAt: new Date().toISOString(), settings, passes });
export function franFil(b, fail = stop) { if (!b || b.app !== 'skutt' || b.format !== 1 || !Array.isArray(b.passes) || b.passes.length > MEST) fail('filen'); return { settings: b.settings ? cleanSettings(b.settings, STANDARD, fail) : null, passes: b.passes.map(p => cleanPass(p, fail)) }; }
/* Minuterna per vecka. Bara veckor med pass är med, så ingen tom vecka pekas ut. */
export function veckor(passes, most = 8) {
  const out = new Map(); for (const p of passes) { const d = new Date(p.startedAt); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); const key = d.toDateString(); if (!out.has(key)) { if (out.size === most) break; out.set(key, { start: d.getTime(), min: 0 }); } out.get(key).min += p.seconds / 60; }
  return [...out.values()].reverse().map(w => ({ ...w, min: Math.max(1, Math.round(w.min)) }));
}
