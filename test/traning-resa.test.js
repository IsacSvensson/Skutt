/* Resan och nästa förslag */
import test from 'node:test';
import assert from 'node:assert/strict';
import { forslag, hoppNu, ner, nummer, platsFor, redoForHopp, redoForVikter, resan, RESAN, tak, TRAPPA, tyngd, upp } from '../public/js/traning/resa.js';
import { las, nyckel, SORTER } from '../public/js/traning/plan.js';

const DAG = 864e5, NOW = new Date(2027, 2, 10, 18).getTime();
const gjort = (key, ago, more = {}) => { const p = las(key); return { id: key + ago, plan: key, kind: p.sort, minutes: p.minuter, seconds: p.minuter * 60, startedAt: NOW - ago * DAG, felt: 'lagom', paths: [0, 0], levelFrom: p.niva, levelTo: p.niva, moves: [], finished: true, ...more }; };
const nasta = (list, start) => forslag(list, { start, now: NOW });

test('trapporna: ett steg i taget, och passen utanför hittar tillbaka', () => {
  assert.equal(upp('promenad-10-lagom'), 'promenad-20-lugnt'); assert.equal(ner('promenad-10-lugnt'), 'promenad-10-lugnt'); assert.equal(upp('kraft-20-hard'), 'kraft-20-hard'); assert.equal(upp('promenad-10-raskt'), 'promenad-20-lagom'); assert.equal(ner('kraft-10-hard'), 'kraft-10-lagom');
  for (const sort of ['promenad', 'kraft']) for (const min of SORTER[sort].minuter) for (const niva of [0, 1, 2]) { const key = nyckel(sort, min, niva); assert.ok(tyngd(upp(key)) >= tyngd(key) && tyngd(ner(key)) <= tyngd(key), key); }
});
test('Resan har 30 pass, blir bara tyngre ett steg i taget och aldrig två gånger i rad', () => {
  assert.equal(RESAN.length, 30); const last = {}; let raised = false; for (const key of RESAN) { const { sort } = las(key); if (sort === 'lugn') continue; const d = last[sort] ? tyngd(key) - tyngd(last[sort]) : 0; assert.ok(d >= 0 && d <= 1, key); assert.ok(!(d && raised), key); raised = d > 0; last[sort] = key; }
});
test('alla pass fyller en plats, men bara om halva är gjord', () => {
  const list = [gjort('promenad-20-raskt', 1), gjort('kraft-10-latt', 3, { seconds: 200 }), gjort('promenad-10-lugnt', 5)]; assert.deepEqual([...resan(list).klar.keys()], [0, 2]); assert.equal(resan(list).nasta, 1);
  assert.equal(platsFor('promenad', list, 0), 4, 'den valfria platsen'); assert.equal(platsFor('lugn', [], 0), 4); assert.equal(platsFor('promenad', [], 10), 10); assert.equal(resan([], 20).nasta, 20);
  const all = RESAN.map((key, i) => gjort(key, 100 - i)).reverse(); assert.equal(resan(all).nasta, null); assert.equal(resan(all).klar.size, 30); assert.ok(nasta(all.slice(0, 5)).key);
});
test('första förslaget följer var man börjar', () => { assert.equal(nasta([]).key, 'promenad-10-lugnt'); assert.equal(nasta([], 10).key, 'promenad-20-lagom'); assert.equal(nasta([], 20).key, 'promenad-20-raskt'); });
test('svaret på frågan styr nästa pass av samma sort', () => {
  // Kraft är redan gjort i går, så nästa blir en promenad
  const after = more => nasta([gjort('kraft-10-latt', 1), gjort('promenad-10-lagom', 2, more), gjort('promenad-10-lagom', 4)]).key;
  assert.equal(after({ felt: 'latt' }), 'promenad-20-lugnt'); assert.equal(after({ felt: 'latt', paths: [-1, -1], levelTo: 0 }), 'promenad-10-lagom'); assert.equal(after({ felt: 'lagom', paths: [1, 0], levelTo: 2 }), 'promenad-10-raskt'); assert.equal(after({ felt: 'lagom', paths: [-1, 0], levelTo: 0 }), 'promenad-10-lugnt');
  assert.equal(after({ felt: 'tungt' }), 'promenad-10-lugnt'); assert.equal(after({ felt: 'tungt', paths: [1, 0], levelTo: 2 }), 'promenad-10-lagom'); assert.equal(nasta([gjort('kraft-10-latt', 1), ...[2, 4].map(d => gjort('promenad-20-lugnt', d, { felt: 'tungt', paths: [1], levelTo: 1 }))]).key, 'promenad-10-lagom', 'två tunga i rad');
});
test('kraft högst två gånger i veckan med en dag emellan, och en mjuk start efter ett uppehåll', () => {
  assert.equal(las(nasta([gjort('promenad-10-lugnt', 0), gjort('kraft-10-latt', 1)]).key).sort, 'promenad'); assert.equal(nasta([gjort('promenad-10-lugnt', 1)]).key, 'kraft-10-latt');
  const two = [gjort('promenad-10-lugnt', 1), gjort('kraft-10-latt', 3), gjort('promenad-10-lagom', 4), gjort('kraft-10-latt', 5)]; assert.notEqual(las(nasta(two).key).sort, 'kraft');
  const long = nasta([gjort('promenad-20-lagom', 20, { felt: 'latt' }), gjort('promenad-20-lagom', 22)]); assert.ok(['kraft-10-latt', 'promenad-20-lugnt'].includes(long.key)); assert.equal(hoppNu('hopp', [gjort('kraft-10-latt', 15)], NOW), 'studs'); assert.equal(hoppNu('hopp', [gjort('kraft-10-latt', 13)], NOW), 'hopp');
});
/* Två hundra påhittade personer följer förslagen i 60 pass var */
test('förslagen höjer aldrig mer än ett steg, aldrig två gånger i rad och aldrig efter ett tungt pass', () => {
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let who = 0; who < 200; who++) {
    let list = [], day = 0, raised = false; const start = [0, 10, 20][who % 3], mood = rnd();
    for (let i = 0; i < 60; i++) {
      day += rnd() < 0.05 ? 16 : 1 + Math.floor(rnd() * 3); const now = NOW + day * DAG, s = forslag(list, { start, now }), p = las(s.key); assert.ok(p, s.key);
      if (p.sort !== 'lugn') { const last = list.find(q => q.kind === p.sort), d = last ? tyngd(s.key) - tyngd(last.plan) : 0; assert.ok(d <= 1, `${last?.plan} till ${s.key}`); if (d > 0) { assert.ok(!raised, `två höjningar i rad: ${s.key}`); assert.notEqual(last.felt, 'tungt'); } raised = d > 0; if (p.sort === 'kraft') assert.ok(list.filter(q => q.kind === 'kraft' && now - q.startedAt < 6.9 * DAG).length < 2); }
      const paths = [0, 0].map(() => Math.floor(rnd() * 3) - 1), felt = rnd() < mood ? 'latt' : ['lagom', 'tungt', null][Math.floor(rnd() * 3)]; list = [{ ...gjort(s.key, 0), startedAt: now, paths, felt, levelTo: Math.max(0, Math.min(2, p.niva + paths[0] + paths[1])) }, ...list];
    }
  }
});
test('ett påbörjat pass syns i listan men höjer inget, och ett tungt gör nästa lättare', () => {
  const kort = (key, ago, more) => gjort(key, ago, { seconds: 40, finished: false, felt: null, paths: [], ...more }), full = [gjort('promenad-20-lagom', 3), gjort('kraft-10-latt', 5)], f = l => forslag(l, { now: NOW });
  assert.equal(forslag([kort('promenad-30-raskt', 0)], { now: NOW }).varfor, 'forsta'); for (const p of [kort('promenad-30-raskt', 0), kort('promenad-20-lagom', 0, { seconds: 300, felt: 'latt' }), kort('kraft-20-hard', 0)]) { assert.deepEqual(f([p, ...full]), f(full)); assert.equal(resan([p, ...full]).klar.size, 2); assert.equal(nummer(p.plan, [p]), 0); assert.equal(tak(p.kind, [p, p, p]), 1); }
  const t = f([gjort('promenad-20-lagom', 1, { seconds: 300, felt: 'tungt' }), gjort('kraft-10-latt', 0), gjort('kraft-10-latt', 3), ...full]); assert.equal(t.key, 'promenad-20-lugnt'); assert.equal(hoppNu('hopp', [kort('promenad-10-lugnt', 0), gjort('promenad-10-lugnt', 20)], NOW), 'studs');
});
test('tak, nummer, hopp och vikter', () => {
  const list = [gjort('promenad-10-lugnt', 1), gjort('kraft-10-latt', 2), gjort('kraft-10-lagom', 4)]; assert.deepEqual([tak('promenad', list), tak('kraft', list)], [1, 2]); assert.deepEqual([nummer('promenad-10-raskt', list), nummer('kraft-10-latt', list), nummer('kraft-20-latt', list)], [1, 2, 0]); assert.ok(redoForVikter(list)); assert.ok(!redoForVikter(list.slice(0, 2)));
  assert.ok(!redoForHopp(list)); const many = Array.from({ length: 8 }, (_, i) => gjort('kraft-10-lagom', i * 3, { moves: i < 2 ? [{ id: 'studs' }] : [] })); assert.ok(redoForHopp(many)); assert.ok(TRAPPA.kraft.length);
});
