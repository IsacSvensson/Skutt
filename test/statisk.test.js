import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openDatabase } from '../server/db.js';
import { createApp } from '../server/server.js';
import { build } from '../scripts/statisk.mjs';

const kept = new Map(); let full = false;
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => kept.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error('QuotaExceededError'); kept.set(k, String(v)); }, removeItem: k => kept.delete(k) } });
const dir = mkdtempSync(join(tmpdir(), 'sno-')), { out, js } = await build(join(dir, 'dist'), { vendor: false }), load = f => import(pathToFileURL(join(js, f)).href);
const { api: local, saveRound } = await load('api.js'), html = readFileSync(join(out, 'index.html'), 'utf8');
const db = openDatabase(':memory:'), app = createApp(db); await new Promise(r => app.listen(0, r)); const base = `http://localhost:${app.address().port}/api/`;
test.after(() => { app.close(); app.closeAllConnections(); rmSync(dir, { recursive: true }); });
const remote = async (method, path, body) => { const r = await fetch(base + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) }), data = await r.json(); if (!r.ok) throw Object.assign(new Error(data.error), { status: r.status }); return data; };
const look = { jacket: '#d62839', hat: '#2f7fb5' }, round = (profileId, score, extra = {}) => ({ id: randomUUID(), profileId, startedAt: Date.now(), mode: 'fjall', input: 'kamera', score, cleared: 1, total: 2, streak: 1, level: 2, seconds: 40, finished: true, obstacles: [], ...extra });

test('webbläsaren svarar precis som servern', async () => {
  const both = async (...call) => { const [a, b] = await Promise.all([remote, local].map(f => f(...call).catch(e => ({ status: e.status, message: e.message })))); assert.deepEqual(b, a, call.slice(0, 2).join(' ')); return structuredClone(a); };
  assert.deepEqual(await both('GET', 'profiles'), []);
  const a = await both('POST', 'profiles', { name: '  Räven ', ...look }), b = await both('POST', 'profiles', { name: 'Ugglan 🦉', ...look, hair: 'flator', foot: 'goofy' }); assert.equal(a.name, 'Räven');
  for (const name of ['', '   ', 'x'.repeat(15), 'räven']) assert.ok((await both('POST', 'profiles', { name, ...look })).status >= 400);
  await both('PATCH', 'profiles/' + a.id, { limits: { jump: 0.06, duck: 0.12, lane: 0.2 } }); await both('PATCH', 'profiles/' + a.id, { skill: { top: 6.25, rounds: 3 } }); await both('PATCH', 'profiles/' + a.id, { found: ['vante', 'mugg'], pal: 'rav' });
  await both('PATCH', 'profiles/' + a.id, { medals: { vinter: 'guld' } }); await both('PATCH', 'profiles/' + b.id, { name: 'Räven' }); await both('PATCH', 'profiles/' + b.id, { name: 'ugglan', hair: 'kort' }); await both('PATCH', 'profiles/99', { name: 'Ingen' });
  for (const r of [round(a.id, 100), round(b.id, 250), round(a.id, 180), round(a.id, 9999, { input: 'tangent' }), round(a.id, 8888, { finished: false }), round(b.id, 700, { startedAt: Date.now() - 9 * 864e5 }), round(b.id, 70, { mode: 'tid-90-lagom' }), round(b.id, 0), round(99, 5)]) await both('POST', 'rounds', r);
  for (const mode of ['fjall', 'tid-90-lagom', 'tid-60-lugnt']) for (const scope of ['alla', 'vecka']) await both('GET', `toplist?mode=${mode}&scope=${scope}`);
  await both('GET', 'profiles'); await both('DELETE', 'profiles/' + b.id); await both('DELETE', 'profiles/' + b.id); assert.deepEqual((await both('GET', 'toplist?mode=fjall&scope=alla')).map(r => r.score), [180, 100]);
});
test('träningspassen fungerar likadant i webbläsaren som på servern', async () => {
  const both = async (...call) => { const [a, b] = await Promise.all([remote, local].map(f => f(...call).catch(e => ({ status: e.status, message: e.message })))); assert.deepEqual(b, a, call.slice(0, 2).join(' ')); return structuredClone(a); };
  const p = (await both('GET', 'profiles'))[0];
  const pass = (more = {}) => ({ id: randomUUID(), profileId: p.id, startedAt: Date.now() - Math.floor(Math.random() * 1e6), plan: 'kraft-10-latt', seconds: 600.04, steps: 400, reps: 40, moves: [{ id: 'knaboj', v: -1, s: 30, n: 9 }], levelFrom: 0, levelTo: 0, paths: [0, 0], felt: null, finished: true, journey: 1, input: 'kamera', okant: 'x', ...more });
  const one = pass(), two = pass({ plan: 'lugn-15', felt: 'latt', finished: false }), path = 'training/' + p.id; await both('GET', path); for (const x of [one, two, one, pass({ plan: 'x' }), pass({ paths: [5] }), pass({ profileId: 99 })]) await both('POST', 'passes', x); assert.equal((await both('GET', path)).passes.length, 2);
  await both('PATCH', 'passes/' + one.id, { felt: 'tungt' }); await both('PATCH', 'passes/' + one.id, { felt: 'nej' }); await both('PATCH', 'passes/' + randomUUID(), { felt: 'latt' }); await both('PATCH', path, { hopp: 'studs' }); await both('PATCH', path, { hopp: 'x' }); await both('PATCH', path, { start: 10, rost: false }); await both('GET', path);
  const file = { app: 'skutt', format: 1, settings: { musik: 0 }, passes: [one, pass(), pass()].map(({ profileId, ...x }) => x) }; assert.deepEqual(await both('POST', path, file), { added: 2, skipped: 1 }); await both('POST', path, { app: 'x' }); await both('GET', path); await both('DELETE', 'passes/' + two.id); await both('DELETE', 'passes/' + two.id); assert.equal((await both('GET', path)).passes.length, 3);
  await both('DELETE', 'profiles/' + p.id); await both('GET', path); assert.equal([...kept.keys()].filter(k => /skutt\.(pass|traning)\./.test(k)).length, 0);
});
test('mynten och butiken fungerar likadant i webbläsaren som på servern', async () => {
  kept.clear(); db.raw.exec('DELETE FROM profiles');
  const both = async (...call) => { const [a, b] = await Promise.all([remote, local].map(f => f(...call).catch(e => ({ status: e.status, message: e.message })))); assert.deepEqual(b, a, call.slice(0, 2).join(' ')); return structuredClone(a); };
  const p = await both('POST', 'profiles', { name: 'Spargrisen', ...look, mynt: 1e6, ager: ['drake'] }); assert.deepEqual([p.mynt, p.ager], [50, []]); const at = 'profiles/' + p.id, buy = (...varor) => both('POST', 'butik/' + p.id, { varor });
  const long = round(p.id, 500, { seconds: 7200, cleared: 2, bragder: { boss: 50, guld: 20 }, level: 14, startniva: 10 }), got = await both('POST', 'rounds', long); assert.equal(got.mynt.saldo, 50 + 480 + 400 + 100);
  assert.equal((await both('POST', 'rounds', long)).repeated, true); assert.equal((await both('POST', 'rounds', round(p.id, 5, { input: 'tangent' }))).mynt.summa, 0); await both('POST', 'rounds', round(p.id, 5, { finished: false, seconds: 60 })); assert.equal((await both('POST', 'rounds', round(p.id, 5, { bragder: { boss: -1 } }))).status, 400);
  await both('PATCH', at, { mal: 'raketrygg' }); await both('PATCH', at, { mal: 'niva' }); await both('PATCH', at, { pa: { huvud: 'krona' } }); await both('PATCH', at, { pal: 'drake' }); assert.equal((await buy('palhatt')).status, 409); await both('PATCH', at, { pal: 'robothund' }); await buy(); await buy('x'); await both('POST', 'butik/99', { varor: ['krona'] });
  const rich = await buy('raketrygg'); assert.deepEqual([rich.mynt, rich.mal, rich.pa], [784, null, { rygg: 'raketrygg' }]); await buy('raketrygg'); assert.equal((await buy('niva', 'laddad')).mynt, 704); assert.equal((await buy('drake')).status, 409); await both('PATCH', at, { found: ['vante', 'skridsko', 'mugg', 'snoglob', 'bjallra'] }); await buy('palhatt', 'krona');
  await both('PATCH', at, { pa: { huvud: 'krona', rygg: null } }); await both('PATCH', at, { pa: { rygg: 'mantel' } }); await both('PATCH', at, { mynt: 1e6, ager: ['drake'] }); assert.equal((await both('GET', 'profiles')).find(x => x.id === p.id).mynt, 434); for (let i = 0; i < 4; i++) await both('POST', 'rounds', round(p.id, 1, { seconds: 7200 })); const all = await buy('drake'); assert.equal(all.pal, 'drake');
  await both('PATCH', at, { pal: null }); await both('PATCH', at, { pal: 'drake' }); assert.deepEqual((await both('GET', 'toplist?mode=fjall&scope=alla')).map(r => [r.startniva, r.pa]).find(r => r[0]), [10, { huvud: 'krona' }]);
  for (let i = 0; i < 2; i++) await both('POST', 'rounds', round(p.id, 1, { seconds: 7200 })); assert.equal((await buy('robothund', 'jacka')).pal, 'robothund'); await both('PATCH', at, { pa: { jacka: 'neon' } }); await both('PATCH', at, { pa: { jacka: 'eld' } }); await both('DELETE', at);
});
test('bara det som behövs sparas, och listan växer inte för evigt', async () => {
  const p = await local('POST', 'profiles', { name: 'Flitig', ...look }), first = round(p.id, 1e6, { meta: { hemligt: 1 } }); await local('POST', 'rounds', first); for (let i = 0; i < 1300; i++) await local('POST', 'rounds', round(p.id, i % 500));
  const text = kept.get('skutt.rundor'); assert.ok(JSON.parse(text).length <= 1000); assert.doesNotMatch(text, /obstacles|meta|seconds/); assert.equal((await local('GET', 'toplist?mode=fjall&scope=alla'))[0].id, first.id, 'rekordet finns kvar');
  const { Recorder, roundLog } = await load('recorder.js'), r = new Recorder({}); r.sample(1, 0, 0, 1); r.judged({}, true, 1, 8); r.tick(2); assert.deepEqual(Object.keys(r), []); assert.deepEqual(roundLog(), {});
});
test('full eller avstängd lagring märks', async () => { full = true; const warn = console.warn; console.warn = () => {}; try { await assert.rejects(local('POST', 'profiles', { name: 'Ny', ...look }), e => !e.status); assert.equal(await saveRound(round(1, 5)), null); } finally { full = false; console.warn = warn; } });
test('bygget: ingen föräldrasida, inga adresser från roten och samma skydd som på servern', async () => {
  const files = readdirSync(out, { recursive: true }); assert.ok(!files.some(f => /foralder/.test(f)), 'föräldrasidan'); assert.doesNotMatch(html, /foralder|föräldrar/i); assert.match(html, /Content-Security-Policy" content="default-src 'self'/); assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('<link'));
  for (const f of files.filter(f => /\.(js|css|html)$/.test(f))) { const text = readFileSync(join(out, f), 'utf8'); assert.doesNotMatch(text, /(from |import\(|url\(|href=|src=)['"]?\/(?!\/)/, f); assert.doesNotMatch(text, /fetch\(['"`]\/?api/, f); }
  for (const [, link] of html.matchAll(/(?:src|href)="([\w./-]+)"/g)) assert.ok(existsSync(join(out, link)), link);
  // Spelet frågar efter version.json för att kunna säga till om en ny version
  const { publishedVersion } = await load('api.js'), { CONFIG } = await load('config.js'), real = globalThis.fetch; globalThis.fetch = async (f, o) => { assert.equal(o.cache, 'no-store'); return new Response(readFileSync(join(out, f))); }; try { assert.equal(await publishedVersion(), CONFIG.version); } finally { globalThis.fetch = real; }
  const again = await build(join(dir, 'igen'), { vendor: false }); assert.equal(again.js.split('js-')[1], js.split('js-')[1], 'samma kod ger samma mapp');
});
