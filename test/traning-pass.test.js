/* Passen: längder, ordning, vägskäl och gången från start till slut. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { planera, las, nyckel, namn, varianter, SORTER } from '../public/js/traning/plan.js';
import { RORELSER } from '../public/js/traning/rorelselista.js';
import { STALLNINGAR, LUGNA, andning, rader } from '../public/js/traning/stallningar.js';
import { veckor } from '../public/js/traning/format.js';
import { Gang } from '../public/js/traning/gang.js';

const KEYS = Object.entries(SORTER).flatMap(([sort, s]) => s.minuter.flatMap(m => (s.nivaer ?? [0]).map((_, i) => nyckel(sort, m, i))));
const every = fn => { for (const key of KEYS) for (let n = 0; n < varianter(las(key)); n++) for (const hopp of ['av', 'studs', 'hopp']) for (const vagg of [false, true]) fn(planera(key, { n, hopp, vagg }), `${key} ${n} ${hopp}`, hopp); };
/* Spelar ett helt pass. pick = vad man väljer i varje vägskäl. */
function play(key, { pick = null, opts, cap, dt = 1 / 20, at = {} } = {}) {
  const g = new Gang(planera(key, opts), { cap }), log = []; let guard = 0; while (!g.done && guard++ < 1e6) { for (const e of g.update(dt)) log.push({ t: g.t, bpm: g.bpm, ...e }); if (g.openVal && pick !== null) g.pick(pick); for (const t in at) if (g.t >= +t) { at[t](g); delete at[t]; } } return { g, log };
}

test('nycklarna går fram och tillbaka, och okända pass finns inte', () => {
  for (const key of KEYS) { const p = las(key); assert.equal(nyckel(p.sort, p.minuter, p.niva), key); } for (const bad of ['', 'promenad-15-lugnt', 'kraft-30-latt', 'lugn-10-lagom', 'promenad-10', 'fjall', 'promenad-10-lugnt-x', 'constructor-10', null]) assert.equal(las(bad), null, String(bad)); assert.equal(namn('kraft-20-hard'), 'Kraft, 20 minuter, hård'); assert.equal(namn('lugn-5'), 'Lugn stund, 5 minuter');
});
test('alla pass är exakt så långa som de heter, utan glapp', () => every((p, name) => {
  let at = 0; for (const d of p.delar) { assert.equal(d.at, at, name); at += d.len; } assert.equal(at, p.minuter * 60, name); assert.equal(p.total, at);
}));
test('vägskälen är så många som planen säger, ligger alltid i en marsch och aldrig de sista tre minuterna', () => {
  const MANY = { 'promenad-10': 2, 'promenad-20': 4, 'promenad-30': 6, 'kraft-10': 2, 'kraft-20': 4, 'lugn-5': 0, 'lugn-10': 0, 'lugn-15': 0 };
  every((p, name) => { const at = p.delar.filter(d => d.val !== undefined); assert.equal(at.length, MANY[`${p.sort}-${p.minuter}`], name); for (const d of at) { assert.ok(d.len - d.val === 30, name); assert.ok(d.at + d.val + 30 <= p.total - 120 && d.at > 120, name); if (d.work) assert.equal(d.work, 30); } });
  for (const key of ['promenad-10-lugnt', 'promenad-30-lagom', 'kraft-20-latt']) for (const e of play(key).log.filter(e => e.type === 'varsel')) assert.ok(play(key).g.total - e.t >= 180 - 60, key);
});
test('samma muskler arbetar aldrig två gånger i rad, och i kraft aldrig benen två minuter efter varandra', () => {
  for (const key of KEYS) for (let n = 0; n < varianter(las(key)); n++) for (const vagg of [false, true]) { const p = planera(key, { n, vagg }), moves = p.delar.filter(d => d.work).map(d => RORELSER[d.id]); moves.forEach((m, i) => { const next = moves[i + 1]; if (!next) return; assert.ok(!m.grupp.some(g => next.grupp.includes(g)), `${key} ${n}: ${m.name} och ${next.name}`); if (p.sort === 'kraft') assert.ok(!(m.ben && next.ben), `${key} ${n}: ${m.name}, ${next.name}`); }); }
});
test('bandet är bara med när man har valt det, ersätter Dra ner och sägs till 15 sekunder före', () => {
  every((p, name) => assert.ok(!p.delar.some(d => RORELSER[d.id]?.redskap), name));
  for (const key of KEYS) for (let n = 0; n < varianter(las(key)); n++) { const utan = planera(key, { n }).delar, med = planera(key, { n, band: true }).delar; assert.deepEqual(med.map(d => (d.id === 'bandisar' ? 'dragned' : d.id)), utan.map(d => d.id)); assert.equal(med.some(d => d.id === 'bandisar'), las(key).sort === 'kraft', key); }
  assert.deepEqual(RORELSER.bandisar.grupp, RORELSER.dragned.grupp); const { log } = play('kraft-20-hard', { opts: { n: 1, band: true } }), start = log.filter(e => e.type === 'byt' && e.to.id === 'bandisar'), said = log.filter(e => e.type === 'snart' && e.next.id === 'bandisar'); assert.equal(start.length, 2); start.forEach((e, i) => { assert.ok(Math.abs(e.t - said[i].t - 15) < 0.2); assert.ok(e.from.rest); });
});
test('inget pass har hopp från början, och med hopp är de få, sena och aldrig i rad', () => every((p, name, hopp) => {
  const jumps = p.delar.filter(d => d.hopp); if (hopp !== 'hopp') return assert.equal(jumps.length + p.delar.filter(d => RORELSER[d.id]?.hopp).length, 0, name);
  assert.ok(jumps.length <= 2, name); for (const d of jumps) assert.ok(d.at >= 300 && RORELSER[d.hopp].hopp, name); const moves = p.delar.filter(d => d.work); jumps.forEach(d => assert.ok(!moves[moves.indexOf(d) + 1]?.hopp, name));
}));
test('hopp visas bara från nivån lagom, 20 sekunder åt gången', () => {
  const count = key => { const { g, log } = play(key, { opts: { hopp: 'hopp' } }); let on = null, times = []; for (const e of log.filter(e => e.type === 'byt')) { if (e.to.jump) on = e.t; else if (on !== null) { times.push(e.t - on); on = null; } } return times; };
  assert.deepEqual(count('promenad-20-lugnt'), []); const t = count('promenad-20-lagom'); assert.ok(t.length >= 1 && t.length <= 2, String(t)); for (const s of t) assert.ok(Math.abs(s - 20) < 0.2);
});

test('ett pass utan val går som det är, i rätt takt', () => {
  const { g, log } = play('promenad-10-lagom'); assert.equal(g.level, 1); assert.deepEqual(g.paths, [0, 0]); assert.equal(g.ended, 'klar'); assert.ok(Math.abs(g.t - 600) < 0.1);
  assert.ok(Math.abs(log.find(e => e.type === 'fas' && e.fas === 'pass').bpm - 115) < 1); assert.equal(log.filter(e => e.type === 'oppna').length, 2); assert.ok(log.filter(e => e.type === 'valt').every(e => e.still)); assert.equal(g.moves.length, 4); for (const m of g.moves) assert.ok(Math.abs(m.s - 60) < 0.2);
});
test('vägvalet ändrar ett steg och gäller från nästa rörelse, men passet blir lika långt', () => {
  const { g, log } = play('promenad-10-lugnt', { pick: 1 }); assert.deepEqual(g.paths, [1, 1]); assert.equal(g.level, 2); assert.ok(Math.abs(g.t - 600) < 0.1); assert.deepEqual(g.moves.map(m => m.v), [-1, 0, 0, 1]); assert.ok(Math.max(...log.map(e => e.bpm)) <= 125.01);
  const less = play('kraft-10-lagom', { pick: -1 }).g; assert.deepEqual([less.level, less.paths], [0, [-1, 0]]); assert.ok(Math.abs(less.moves[0].s - 40) < 0.2 && Math.abs(less.moves[2].s - 30) < 0.2, JSON.stringify(less.moves)); assert.equal(play('kraft-10-latt', { pick: 1, cap: 1 }).g.level, 1, 'de första passen höjs högst en nivå');
});
test('takten ändras mjukt under hela passet', () => { const g = new Gang(planera('promenad-20-lugnt')); let was = g.bpm; while (!g.done) { g.update(0.05); if (g.openVal) g.pick(1); if (was && g.bpm) assert.ok(Math.abs(g.bpm - was) <= 0.11, `${was} till ${g.bpm} vid ${g.t}`); was = g.bpm; } });
test('nästa rörelse sägs åtta sekunder i förväg och varje rörelse börjar i den lättare varianten', () => {
  const { log } = play('kraft-10-hard'), next = log.filter(e => e.type === 'snart'), change = log.filter(e => e.type === 'byt' && !e.to.rest && e.t > 100 && e.t < 480 && e.from.rest); for (const e of change) { assert.equal(e.to.v, -1); assert.ok(next.some(s => Math.abs(e.t - s.t - 8) < 0.2 && s.next.id === e.to.id), e.to.id); } assert.equal(change.length, 5);
});
test('hoppa över ger marsch, och avsluta lugnt går direkt till nedvarvningen på två minuter', () => {
  const { g } = play('promenad-10-lagom', { at: { 130: g => { assert.equal(g.skip().id, 'sidokliv'); assert.equal(g.skip() === null || g.what().rest, true); } } }); assert.equal(g.skipped, 1); assert.ok(g.moves[0].s < 11); assert.ok(Math.abs(g.t - 600) < 0.1);
  const calm = play('kraft-20-lagom', { at: { 300: g => { assert.ok(g.calm()); assert.equal(g.calm(), false); } } }); assert.equal(calm.g.ended, 'lugnt'); assert.ok(Math.abs(calm.g.t - 420) < 0.2, String(calm.g.t));
});
test('lättare i pausen sänker till lägsta nivån och stänger vägskälet, men passet blir lika långt', () => {
  const { g } = play('promenad-20-lagom', { pick: 1, at: { 400: g => g.lighten() } }); assert.equal(g.t >= 1200, true); const h = new Gang(planera('promenad-10-raskt')); while (!h.openVal) h.update(0.05); h.lighten(); assert.equal(h.level, 0); assert.equal(h.openVal, false); assert.equal(h.vagval, null); while (!h.done) h.update(0.05); assert.equal(h.level, 0);
});
test('minuterna per vecka: nyast sist, och tomma veckor pekas inte ut', () => {
  const at = (y, m, d) => new Date(y, m - 1, d, 18).getTime(), p = (startedAt, seconds) => ({ startedAt, seconds }), w = veckor([p(at(2026, 3, 29), 600), p(at(2026, 3, 23), 300), p(at(2026, 3, 1), 65)]); assert.deepEqual(w.map(x => x.min), [1, 15]); assert.equal(new Date(w[1].start).getDate(), 23); assert.deepEqual(veckor([]), []);
  assert.equal(veckor(Array.from({ length: 20 }, (_, i) => p(at(2026, 6, 1) - i * 7 * 864e5, 600))).length, 8);
});
test('den lugna stunden: antal andetag, höger före vänster och hoppa över', () => {
  for (const min of [5, 10, 15]) for (const [id] of LUGNA[min]) assert.ok(STALLNINGAR[id], id); const p = planera('lugn-10'), pair = p.delar.filter(d => d.yoga === 'krigare'); assert.deepEqual(pair.map(d => d.g), [1, -1]);
  const { g } = play('lugn-5', { at: { 20: g => g.skip() } }); assert.ok(Math.abs(g.t - 290) < 0.3, String(g.t)); const calm = play('lugn-15', { at: { 200: g => g.calm() } }).g; assert.ok(Math.abs(calm.t - 250) < 0.3, String(calm.t));
});
test('texterna i den lugna stunden är korta och får sida, och lättare finns alltid', () => {
  for (const [id, s] of Object.entries(STALLNINGAR)) { assert.equal(s.rows.length, 3, id); assert.ok(s.easy, id); for (const t of [...s.rows, s.easy, s.more ?? '']) assert.ok(t.length <= 58, t); }
  for (const min of [5, 10, 15]) { const { delar } = planera('lugn-' + min); delar.forEach((d, i) => { for (let n = 0; n < d.len / 10; n++) { const r = rader(d, n, i === 0, i === delar.length - 1, min); assert.ok(r.row && !/[{}]|undefined/.test(r.row + r.easy), JSON.stringify(r)); } }); }
  assert.match(rader({ yoga: 'krigare', g: -1, len: 50, breath: [4, 6], lead: 1 }, 1, false, false, 10).row, /vänster/); assert.match(rader({ yoga: 'brostet', g: 0, len: 50, breath: [4, 6], lead: 1 }, 4.5, false, true, 10).row, /Tack/);
});
test('andningen är mjuk hela vägen', () => { let was = andning(0, [4, 6]); for (let t = 0; t < 30; t += 0.05) { const k = andning(t, [4, 6]); assert.ok(k >= 0 && k <= 1 && Math.abs(k - was) < 0.03); was = k; } assert.equal(andning(4, [4, 6]).toFixed(3), '1.000'); });
