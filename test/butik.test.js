/* Mynten och butiken: vad en runda ger, köp, kläder och sparmål. Att servern och den statiska versionen svarar lika kontrolleras i statisk.test.js. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CONFIG } from '../public/js/config.js';
import { andra, arVan, betala, bragder, farFolja, hinder, KORT, kop, pung, rader, sparmal, VAROR } from '../public/js/butik/regler.js';
import { openDatabase } from '../server/db.js';

const sum = rows => rows.reduce((s, r) => s + r[1], 0), B = CONFIG.butik, vinter = Object.keys(CONFIG.finds.worlds.vinter.things), look = { jacket: '#d62839', hat: '#2f7fb5' };
const runda = (more = {}) => ({ mode: 'fjall', input: 'kamera', seconds: 900, cleared: 200, total: 260, ...more });
const tally = { bosses: [[5, true, 18, 3, 40], [10, false, 9, 5, 60], [15, true, 18, 3, 44]], tracks: [[2, 9, 10], [6, 7, 10], [12, 1, 10], [14, 0, 10]], chases: [[4, 'lavin', true, 20, 0.8, 0, false], [8, 'boll', false, 3, 0, 0, true]], bonuses: [[7, 30, 50, {}], [11, 25, 50, {}]], finds: [[3, 'vante']] };

test('en kvart i Fjälltoppen ger ungefär 100 mynt, och bragderna räknas ur spelets logg', () => {
  const b = bragder(tally); assert.deepEqual(b, { boss: 2, guld: 1, silver: 1, brons: 1, undan: 1, bonus: 1, fynd: 1 });
  const rows = rader(runda({ bragder: { boss: 3, guld: 1, silver: 1, brons: 1, undan: 3, bonus: 2, fynd: 0 } })); assert.deepEqual(rows[0], ['15 minuter', 60]); assert.deepEqual(rows[1], ['3 besegrade bossar', 24]); assert.ok(sum(rows) >= 95 && sum(rows) <= 115, String(sum(rows)));
  assert.equal(sum(rader(runda({ bragder: b }))), 60 + 16 + 5 + 3 + 2 + 2 + 2 + 5); assert.deepEqual(bragder({}), { boss: 0, guld: 0, silver: 0, brons: 0, undan: 0, bonus: 0, fynd: 0 });
});
test('tidsrundan ger mynt för andelen klarade hinder, och en runda utan kamera ger inget', () => {
  assert.equal(sum(rader(runda({ mode: 'tid-180-lagom', seconds: 180, cleared: 50, total: 100 }))), 6); assert.deepEqual(rader(runda({ mode: 'tid-60-lugnt', seconds: 60, cleared: 0, total: 20 })), []); assert.deepEqual(rader(runda({ mode: 'tid-60-lugnt', seconds: 5, cleared: 0, total: 0 })), []);
  assert.deepEqual(rader(runda({ input: 'tangent', bragder: { boss: 3 } })), []); assert.equal(sum(rader(runda())), 60, 'en runda från en äldre version saknar bragder');
  for (const b of [{ boss: -1 }, { boss: 1.5 }, { boss: 1e6 }, { guld: '9' }, [], 'x']) assert.throws(() => rader(runda({ bragder: b })), e => e.status === 400);
});
test('alla varor har pris, hylla och text, och hyllan stämmer med priset i planen', () => {
  const range = { kort: [40, 40], van: [100, 150], klader: [150, 250], spar: [120, 200], dans: [150, 180], akdon: [300, 450], drom: [800, 800] };
  for (const [id, v] of Object.entries(VAROR)) { assert.ok(B.hyllor[v.sort] && v.namn && v.om, id); assert.ok(v.pris >= range[v.sort][0] && v.pris <= range[v.sort][1], id); assert.equal(!!v.plats, v.sort !== 'kort', id); }
  assert.deepEqual(KORT, ['niva', 'laddad', 'fard']); assert.deepEqual(Object.keys(B.genvag), Object.keys(B.hyllor).slice(1), 'en genväg till varje hylla utom den första');
});
test('köp: priset dras, saken tas på, och det går aldrig att hamna på minus', () => {
  const p = kop({ mynt: 260, mal: 'raketrygg' }, ['raketrygg']); assert.deepEqual(p, { mynt: 10, ager: ['raketrygg'], pa: { rygg: 'raketrygg' }, mal: null });
  assert.throws(() => kop(p, ['raketrygg']), e => e.status === 409 && /redan/.test(e.message)); assert.throws(() => kop(p, ['krona']), e => e.status === 409 && /140 mynt/.test(e.message)); for (const bad of [['finnsinte'], [], 'krona', ['constructor'], null, ['krona', 'krona']]) assert.throws(() => kop({ mynt: 9999 }, bad), e => e.status === 400);
  const k = kop({ mynt: 100 }, ['niva', 'laddad']); assert.deepEqual([k.mynt, k.ager], [20, []]); assert.throws(() => kop({ mynt: 100 }, ['niva', 'laddad', 'fard']), e => e.status === 409); assert.equal(kop({ mynt: 80 }, ['niva', 'laddad']).mynt, 0);
  const two = kop({ mynt: 500 }, ['mantel', 'raketrygg']); assert.deepEqual(two.pa, { rygg: 'raketrygg' }, 'en sak på varje plats');
});
test('följeslagarens saker kräver en följeslagare', () => {
  assert.throws(() => kop({ mynt: 500 }, ['palhatt'], ['vante']), e => e.status === 409); assert.equal(kop({ mynt: 500 }, ['palhatt'], vinter).pa.vanhatt, 'palhatt'); assert.equal(kop({ mynt: 1000 }, ['drake', 'palhatt']).pa.vanhatt, 'palhatt', 'draken räknas också'); assert.equal(hinder('palhatt', { mynt: 500, ager: [], found: vinter }), null);
});
test('de köpta följeslagarna får bara ägaren ta med, och utseendet väljs bland dem som ingår', () => {
  assert.ok(arVan('drake') && arVan('robothund') && !arVan('palhatt') && !arVan('rav') && !arVan(undefined)); assert.ok(farFolja('rav', { ager: [] }) && farFolja(null, { ager: [] }) && farFolja('robothund', { ager: ['robothund'] })); assert.ok(!farFolja('robothund', { ager: ['drake'] }));
  const p = kop({ mynt: 2000 }, ['jacka', 'robothund', 'spareld', 'robot', 'palkrans']); assert.deepEqual([p.mynt, p.pa], [2000 - 220 - 800 - 180 - 150 - 110, { jacka: 'guld', spar: 'spareld', dans: 'robot', vanhals: 'palkrans' }]);
  assert.equal(andra(p, { pa: { jacka: 'neon' } }).pa.jacka, 'neon'); for (const pa of [{ jacka: 'eld' }, { jacka: 'jacka' }, { dans: 'disko' }, { van: 'robothund' }]) assert.throws(() => andra(p, { pa }), e => e.status === 400, JSON.stringify(pa));
});
test('kläder och sparmål: bara det man äger går att ha på sig', () => {
  const p = pung({ mynt: 5, ager: ['krona', 'monster'] }); assert.deepEqual(andra(p, { pa: { huvud: 'krona', brada: 'rymd' } }).pa, { huvud: 'krona', brada: 'rymd' }); assert.deepEqual(andra(p, { pa: { huvud: null } }).pa, {});
  for (const pa of [{ rygg: 'mantel' }, { huvud: 'monster' }, { brada: 'monster' }, { brada: 'constructor' }, { hej: 'krona' }, [], 5]) assert.throws(() => andra(p, { pa }), e => e.status === 400, JSON.stringify(pa));
  assert.equal(andra(p, { mal: 'bmx' }).mal, 'bmx'); assert.equal(andra(p, { mal: null }).mal, null); for (const mal of ['krona', 'niva', 'x', 5]) assert.throws(() => andra(p, { mal }), e => e.status === 400); assert.equal(andra(p, { mynt: 1e6 }).mynt, 5, 'saldot går inte att skicka');
});
test('sparmålet berättar hur långt det är kvar', () => {
  assert.equal(sparmal({ mynt: 142, mal: 'raketrygg' }, 110).text, 'Raketryggsäcken: 142 av 250, ungefär en runda till'); assert.match(sparmal({ mynt: 20, mal: 'raketrygg' }, 100).text, /ungefär 3 rundor till$/); assert.equal(sparmal({ mynt: 20, mal: 'raketrygg' }).text, 'Raketryggsäcken: 20 av 250'); assert.equal(sparmal({ mynt: 20, mal: 'drake' }, 5).text, 'Draken: 20 av 800', 'ingen gissning när det är långt kvar');
  assert.deepEqual(sparmal({ mynt: 300, mal: 'krona' }), { klart: true, del: 1, text: 'Nu räcker mynten till kronan!' }); assert.equal(sparmal({ mynt: 300, mal: null }), null); assert.deepEqual(betala(null, [['x', 7]])[1], { rader: [['x', 7]], summa: 7, saldo: B.start + 7 });
});
test('servern betalar en runda en gång, och en databas från en äldre version får startsumman', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mynt-')); let d = openDatabase(dir); const old = d.addProfile({ name: 'Gammal', ...look }); d.close();
  const raw = new DatabaseSync(join(dir, 'snospurten.sqlite')); raw.exec('ALTER TABLE profiles DROP COLUMN butik'); raw.close(); d = openDatabase(dir); assert.equal(d.profiles()[0].mynt, B.start);
  const r = { id: randomUUID(), profileId: old.id, startedAt: Date.now(), score: 10, streak: 1, level: 12, finished: true, obstacles: [], startniva: 10, meta: { mynt: 1e6 }, ...runda({ bragder: { boss: 1 } }) }, first = d.addRound(r); assert.deepEqual(first.mynt, { rader: [['15 minuter', 60], ['1 besegrad boss', 8]], summa: 68, saldo: 118 });
  assert.equal(d.addRound(r).mynt, undefined); assert.equal(d.profiles()[0].mynt, 118); const { meta } = d.stats(old.id, 1).rounds[0]; assert.deepEqual([meta.startniva, meta.mynt], [10, 68]); assert.equal(d.toplist('fjall', 'alla')[0].startniva, 10);
  assert.throws(() => d.addRound({ ...r, id: randomUUID(), bragder: { boss: 1e9 } }), e => e.status === 400); assert.throws(() => d.buy(old.id, { varor: ['krona'] }), e => e.status === 409); assert.equal(d.profiles()[0].mynt, 118);
  assert.equal(d.buy(old.id, { varor: ['niva'] }).mynt, 78); assert.throws(() => d.changeProfile(old.id, { pal: 'drake' }), e => e.status === 400); d.close(); d = openDatabase(dir); assert.equal(d.profiles()[0].mynt, 78); d.close(); rmSync(dir, { recursive: true });
});
