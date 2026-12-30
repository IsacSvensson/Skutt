import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../server/db.js';
import { createApp } from '../server/server.js';

const db = openDatabase(':memory:'), app = createApp(db); await new Promise(r => app.listen(0, r)); const url = `http://localhost:${app.address().port}`;
test.after(() => { app.close(); app.closeAllConnections(); });
const call = async (method, path, body, headers = { 'content-type': 'application/json' }) => { const r = await fetch(url + path, { method, headers: body ? headers : {}, body: body && (typeof body === 'string' ? body : JSON.stringify(body)) }); return { status: r.status, headers: r.headers, data: await r.json().catch(() => null) }; };
const look = { jacket: '#d62839', hat: '#2f7fb5' };
const round = (profileId, score, extra = {}) => ({ id: randomUUID(), profileId, startedAt: Date.now(), mode: 'fjall', input: 'kamera', score, cleared: 1, total: 2, streak: 1, level: 2, seconds: 40, finished: true, meta: { trackFps: 28 },
  obstacles: [{ at: 3, type: 'low', kind: 'log', speed: 8, level: 1, ok: true, why: null, actionMs: -80, peak: 0.2, need: 0.12, curve: null }, { at: 6, type: 'low', kind: 'log', speed: 8, level: 1, ok: false, why: 'lag', actionMs: 10, peak: 0.09, need: 0.12, curve: [[0, 90, 0]] }], ...extra });

let a, b;
test('spelare kan skapas, ändras och valideras', async () => {
  a = (await call('POST', '/api/profiles', { name: '  Räven ', ...look })).data; b = (await call('POST', '/api/profiles', { name: 'Ugglan 🦉', ...look })).data;
  assert.equal(a.name, 'Räven'); assert.equal((await call('POST', '/api/profiles', { name: 'räven', ...look })).status, 409);
  for (const bad of [{ name: '', ...look }, { name: 'x'.repeat(15), ...look }, { name: 'ok', jacket: 'red;}', hat: '#000000' }]) assert.equal((await call('POST', '/api/profiles', bad)).status, 400);
  assert.deepEqual((await call('PATCH', '/api/profiles/' + a.id, { limits: { jump: 0.06, duck: 0.12, lane: 0.2 } })).data.limits, { jump: 0.06, duck: 0.12, lane: 0.2 });
  assert.equal((await call('PATCH', '/api/profiles/' + a.id, { limits: { jump: 9, duck: 0.1, lane: 0.2 } })).status, 400); assert.equal((await call('PATCH', '/api/profiles/999', { name: 'x' })).status, 404);
});
test('rundor sparas en gång, placeras och hamnar på rätt lista', async () => {
  const r = round(a.id, 100); assert.deepEqual((await call('POST', '/api/rounds', r)).data, { counts: true, place: 1, record: true, before: null, mynt: { rader: [['40 sekunder', 3]], summa: 3, saldo: 53 } });
  assert.equal((await call('POST', '/api/rounds', r)).data.repeated, true);
  const second = (await call('POST', '/api/rounds', round(b.id, 250))).data; assert.equal(second.place, 1);
  const third = (await call('POST', '/api/rounds', round(a.id, 180))).data; assert.deepEqual([third.place, third.record, third.before], [2, true, 100]);
  assert.equal((await call('POST', '/api/rounds', round(a.id, 9999, { input: 'tangent' }))).data.counts, false); await call('POST', '/api/rounds', round(a.id, 8888, { finished: false }));
  await call('POST', '/api/rounds', round(b.id, 700, { startedAt: Date.now() - 9 * 864e5 })); await call('POST', '/api/rounds', round(b.id, 70, { mode: 'tid-90-lagom' }));
  assert.deepEqual((await call('GET', '/api/toplist?mode=fjall&scope=alla')).data.map(x => x.score), [700, 250, 180, 100]);
  assert.deepEqual((await call('GET', '/api/toplist?mode=fjall&scope=vecka')).data.map(x => x.score), [250, 180, 100]); assert.equal((await call('GET', '/api/toplist?mode=x')).status, 400);
});
test('veckan börjar på måndag', () => { const sunday = new Date(2027, 0, 10, 12), monday = new Date(2027, 0, 11, 0, 1); const t = new Date(2027, 0, 10, 9).getTime(); db.raw.prepare('UPDATE rounds SET started_at = ? WHERE score = 180').run(t);
  assert.ok(db.toplist('fjall', 'vecka', sunday).some(r => r.score === 180)); assert.ok(!db.toplist('fjall', 'vecka', monday).some(r => r.score === 180)); });
test('trasiga rundor avvisas helt', async () => {
  const n = () => db.raw.prepare('SELECT count(*) n FROM rounds').get().n, before = n();
  for (const x of [{ score: -1 }, { cleared: 5 }, { mode: "fjall' OR 1" }, { profileId: 999 }, { obstacles: [{ at: 1, type: 'x' }] }, { id: 'nej' }]) assert.ok([400, 404].includes((await call('POST', '/api/rounds', round(a.id, 5, x))).status), JSON.stringify(x));
  assert.equal(n(), before); assert.equal((await call('POST', '/api/rounds', '{trasig')).status, 400); assert.equal((await call('POST', '/api/rounds', '{}', { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await call('POST', '/api/rounds', JSON.stringify({ x: 'a'.repeat(1.1e6) }))).status, 413);
});
test('statistik och export: exporten saknar smeknamn', async () => {
  const s = (await call('GET', `/api/stats/${a.id}?days=3650`)).data; assert.equal(s.hits[0].type, 'low'); assert.ok(s.why.some(w => w.why === 'lag'));
  const e = await call('GET', '/api/export'); assert.match(e.headers.get('content-disposition'), /attachment/); assert.ok(e.data.obstacles.length > 4); assert.ok(!JSON.stringify(e.data).includes('Räven'));
});
test('filer: säkerhetsregler finns och inget utanför public går att läsa', async () => {
  const r = await fetch(url + '/js/config.js'); assert.equal(r.status, 200); assert.match(r.headers.get('content-security-policy'), /default-src 'self'/); assert.equal((await fetch(url + '/js/config.js', { headers: { 'if-none-match': r.headers.get('etag') } })).status, 304);
  for (const p of ['/..%2fpackage.json', '/%2e%2e/server/db.js', '/js/..%2f..%2fpackage.json', '/js', '/%00', '/finns-inte']) assert.equal((await fetch(url + p)).status, 404, p); assert.equal((await fetch(url + '/%zz')).status, 400);
});
test('att ta bort en spelare tar bort rundorna', async () => { await call('DELETE', '/api/profiles/' + a.id); assert.equal(db.raw.prepare('SELECT count(*) n FROM rounds WHERE profile_id = ?').get(a.id).n, 0); assert.equal(db.raw.prepare('SELECT count(*) n FROM obstacles o LEFT JOIN rounds r ON r.id = o.round_id WHERE r.id IS NULL').get().n, 0); });
test('en backup per dag, sju sparas', () => { const dir = mkdtempSync(join(tmpdir(), 'spurt-')), d = openDatabase(dir); d.addProfile({ name: 'Test', ...look }); for (let i = 1; i < 12; i++) d.backup(new Date(2027, 0, i)); d.backup(new Date(2027, 0, 11)); d.close();
  const files = readdirSync(join(dir, 'backup')).sort(); assert.equal(files.length, 7); assert.equal(files.at(-1), 'snospurten-2027-01-11.sqlite'); });

test('spelarens svårighet sparas och kontrolleras', async () => {
  const a = (await call('POST', '/api/profiles', { name: 'Lagom', ...look })).data, set = skill => call('PATCH', '/api/profiles/' + a.id, { skill }); assert.equal(a.skill, null);
  assert.deepEqual((await set({ top: 6.25, rounds: 3 })).data.skill, { top: 6.25, rounds: 3 }); assert.deepEqual((await call('PATCH', '/api/profiles/' + a.id, { hair: 'kort' })).data.skill, { top: 6.25, rounds: 3 }, 'andra ändringar rör den inte');
  for (const bad of [{ top: 'x', rounds: 1 }, { top: 99, rounds: 1 }, { top: 1, rounds: 0 }, { top: 1 }, 5]) assert.equal((await set(bad)).status, 400); assert.equal((await set(null)).data.skill, null);
});
test('utseende: standardvärden, ändring, kontroll och gamla databaser', async () => {
  const p = (await call('POST', '/api/profiles', { name: 'Lon', ...look })).data; assert.deepEqual([p.hair, p.hairColor, p.skin], ['kort', '#4a2c1a', '#f0b48c']);
  const q = (await call('PATCH', '/api/profiles/' + p.id, { hair: 'flator', skin: '#70432b' })).data; assert.deepEqual([q.hair, q.hairColor, q.skin, q.jacket], ['flator', '#4a2c1a', '#70432b', look.jacket]);
  assert.equal(p.foot, 'regular'); assert.equal((await call('PATCH', '/api/profiles/' + p.id, { foot: 'goofy' })).data.foot, 'goofy'); assert.equal((await call('PATCH', '/api/profiles/' + p.id, { hair: 'kort' })).data.foot, 'goofy');
  for (const bad of [{ hair: 'x' }, { skin: 'red' }, { hairColor: 5 }, { foot: 'mitten' }]) assert.equal((await call('PATCH', '/api/profiles/' + p.id, bad)).status, 400);
  const dir = mkdtempSync(join(tmpdir(), 'sno-')), old = new DatabaseSync(join(dir, 'snospurten.sqlite'));
  old.exec("CREATE TABLE profiles (id INTEGER PRIMARY KEY, name TEXT NOT NULL, jacket TEXT NOT NULL, hat TEXT NOT NULL, limits TEXT, created_at INTEGER NOT NULL); INSERT INTO profiles VALUES (1, 'Gammal', '#111111', '#222222', NULL, 1)"); old.close();
  const d = openDatabase(dir); assert.deepEqual(d.profiles()[0], { id: 1, name: 'Gammal', jacket: '#111111', hat: '#222222', hair: 'kort', hairColor: '#4a2c1a', skin: '#f0b48c', foot: 'regular', limits: null, skill: null, found: [], pal: null, medals: {}, mynt: 50, ager: [], pa: {}, mal: null }); d.close(); rmSync(dir, { recursive: true });
});

test('samlingen läggs ihop, följer med spelaren och kontrolleras', async () => {
  const p = (await call('POST', '/api/profiles', { name: 'Samlaren', ...look })).data, patch = b => call('PATCH', '/api/profiles/' + p.id, b); assert.deepEqual([p.found, p.pal], [[], null]);
  await patch({ found: ['vante'] }); const q = (await patch({ found: ['mugg', 'vante'], pal: 'rav' })).data; assert.deepEqual([q.found, q.pal], [['vante', 'mugg'], 'rav']);
  assert.deepEqual((await patch({ limits: { jump: 0.06, duck: 0.12, lane: 0.2 } })).data.found, ['vante', 'mugg']); assert.equal((await patch({ pal: null })).data.pal, null);
  for (const bad of [{ found: 'x' }, { found: ['<b>'] }, { found: [5] }, { pal: 'A B' }, { found: Array(101).fill('a') }]) assert.equal((await patch(bad)).status, 400);
});

test('den finaste medaljen från varje värld blir kvar', async () => {
  const p = (await call('POST', '/api/profiles', { name: 'Medaljören', ...look })).data, patch = b => call('PATCH', '/api/profiles/' + p.id, b), medals = async b => (await patch({ medals: b })).data.medals; assert.deepEqual(p.medals, {});
  assert.deepEqual(await medals({ vinter: 'silver', djungel: 'brons' }), { vinter: 'silver', djungel: 'brons' }); assert.deepEqual(await medals({ vinter: 'brons', djungel: 'guld' }), { vinter: 'silver', djungel: 'guld' });
  assert.deepEqual((await patch({ found: ['vante'] })).data.medals, { vinter: 'silver', djungel: 'guld' }); assert.deepEqual((await call('GET', '/api/profiles')).data.find(x => x.id === p.id).medals, { vinter: 'silver', djungel: 'guld' });
  for (const bad of [null, 'guld', ['guld'], { vinter: 'platina' }, { 'A B': 'guld' }, { vinter: 5 }]) assert.equal((await patch({ medals: bad })).status, 400);
});

const pass = (profileId, more = {}) => ({ id: randomUUID(), profileId, startedAt: Date.now(), plan: 'promenad-10-lugnt', seconds: 600, steps: 1040, reps: 12, moves: [{ id: 'sidokliv', v: -1, s: 60, n: 100 }, { id: 'minisquat', v: 0, s: 60, n: 7 }], levelFrom: 0, levelTo: 1, paths: [0, 1], felt: null, finished: true, journey: 0, input: 'kamera', ...more });
test('träningspassen sparas för sig, kontrolleras och kan ändras och tas bort', async () => {
  const p = (await call('POST', '/api/profiles', { name: 'Vandraren', ...look })).data, get = async () => (await call('GET', '/api/training/' + p.id)).data; assert.deepEqual(await get(), { settings: { hopp: 'av', vagg: false, trygg: false, musik: 2, rost: true, rakna: false, start: null }, passes: [] });
  const a = pass(p.id), b = pass(p.id, { startedAt: Date.now() - 5e8, plan: 'lugn-5', steps: null, reps: null, moves: [], paths: [], journey: null, input: 'tangent' }); assert.deepEqual((await call('POST', '/api/passes', a)).data, { added: true, mynt: { rader: [['10 minuter', 40]], summa: 40, saldo: 90 } }); assert.deepEqual((await call('POST', '/api/passes', b)).data, { added: true, mynt: { rader: [], summa: 0, saldo: 90 } }, 'utan kamera'); assert.deepEqual((await call('POST', '/api/passes', a)).data, { added: false }, 'samma pass igen');
  const { profileId, ...saved } = a; assert.deepEqual((await get()).passes[0], { ...saved, kind: 'promenad', minutes: 10 }); assert.equal((await get()).passes[1].id, b.id);
  assert.deepEqual((await call('PATCH', '/api/passes/' + a.id, { felt: 'lagom' })).data, { felt: 'lagom' }); assert.equal((await get()).passes[0].felt, 'lagom'); assert.equal((await call('PATCH', '/api/passes/' + a.id, { felt: 'ont' })).status, 400); assert.equal((await call('PATCH', '/api/passes/' + randomUUID(), { felt: 'latt' })).status, 404);
  for (const bad of [{ plan: 'promenad-15-lugnt' }, { plan: 7 }, { id: 'x' }, { seconds: -1 }, { steps: 1.5 }, { moves: [{ id: '<b>', v: 0, s: 1, n: 1 }] }, { moves: 'x' }, { paths: [2] }, { felt: 'x' }, { journey: 30 }, { input: 'x' }, { levelTo: 3 }, { startedAt: 5 }]) assert.equal((await call('POST', '/api/passes', pass(p.id, bad))).status, 400, JSON.stringify(bad)); assert.equal((await call('POST', '/api/passes', pass(9999))).status, 404);
  assert.equal((await call('PATCH', '/api/training/' + p.id, { hopp: 'studs', musik: 1 })).data.hopp, 'studs'); assert.deepEqual((await get()).settings, { hopp: 'studs', vagg: false, trygg: false, musik: 1, rost: true, rakna: false, start: null }); for (const bad of [{ hopp: 'ja' }, { musik: 9 }, { vagg: 1 }, { start: 3 }]) assert.equal((await call('PATCH', '/api/training/' + p.id, bad)).status, 400);
  assert.deepEqual((await call('DELETE', '/api/passes/' + a.id)).data, { ok: true }); assert.equal((await get()).passes.length, 1);
  assert.equal((await call('DELETE', '/api/profiles/' + p.id)).status, 200); assert.equal(db.raw.prepare('SELECT count(*) n FROM passes WHERE profile_id = ?').get(p.id).n, 0); assert.equal((await call('GET', '/api/training/' + p.id)).status, 404);
});
test('en fil med pass går att läsa in, och föräldrasidan ser aldrig träningen', async () => {
  const p = (await call('POST', '/api/profiles', { name: 'Filen', ...look })).data, file = { app: 'skutt', format: 1, settings: { hopp: 'av', vagg: true }, passes: [pass(), pass()] }, put = b => call('POST', '/api/training/' + p.id, b);
  assert.deepEqual((await put(file)).data, { added: 2, skipped: 0 }); assert.deepEqual((await put(file)).data, { added: 0, skipped: 2 }); assert.equal((await call('GET', '/api/training/' + p.id)).data.settings.vagg, true); for (const bad of [{ ...file, app: 'annat' }, { ...file, passes: [pass(), { ...pass(), plan: 'x' }] }, {}]) assert.equal((await put(bad)).status, 400); assert.equal((await call('GET', '/api/training/' + p.id)).data.passes.length, 2, 'en trasig fil ändrar inget');
  for (const path of ['/api/export', '/api/stats/' + p.id]) assert.doesNotMatch(JSON.stringify((await call('GET', path)).data), /promenad|sidokliv|vagg|journey/, path);
});
