/* Träningens mätning: steg, repetitioner och val, med en påhittad kropp som darrar. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { measure } from '../public/js/reader.js';
import { Grund, matt, plats } from '../public/js/traning/matt.js';
import { Steg } from '../public/js/traning/steg.js';
import { Reps } from '../public/js/traning/reps.js';
import { Fraga, Plats, Val } from '../public/js/traning/val.js';
import { RORELSER } from '../public/js/traning/rorelselista.js';
import { LANGD, hallning, led, leder, rorelse, stallning, YOGA } from '../public/js/traning/hallningar.js';
import { ASPECT, kropp, slump } from './skelett.mjs';

const grund = k => new Grund(measure(k.still(), ASPECT));
/* Går n steg i en rörelse och svarar med hur många som räknades */
function walk(id, { bpm = 115, fps = 20, n = 200, v = 0, seed = 1, ...more } = {}) {
  const random = slump(seed), k = kropp({ random, ...more }), g = grund(k), s = new Steg(), dt = 1 / fps, move = RORELSER[id];
  for (let t = 0; t < 2; t += dt) s.add(matt(k.still(), ASPECT, g), dt, { bpm, bredd: move.bredd });
  const before = s.count; for (let t = 0; t < n * 60 / bpm; t += dt) s.add(matt(k.gor(id, t * bpm / 60, v), ASPECT, g), dt, { bpm, bredd: move.bredd });
  return { steps: s.count - before, before };
}

test('200 steg i varje tempo räknas med högst 10 fel, även när kameran är långsam', () => {
  for (const bpm of [100, 115, 125]) for (const fps of [15, 20, 30]) for (const v of [-1, 0, 1]) {
    const { steps, before } = walk('marsch', { bpm, fps, v, seed: bpm + fps + v }); assert.ok(Math.abs(steps - 200) <= 10, `marsch ${v} i ${bpm} vid ${fps} bilder: ${steps}`); assert.equal(before, 0);
  }
});
test('promenadens rörelser räknas som steg, även när armarna gör något annat', () => {
  for (const id of ['sidokliv', 'slag', 'vsteg', 'knalyft', 'armarupp', 'halspark', 'kors']) for (const bpm of [100, 125]) for (const v of [-1, 0, 1]) { const { steps } = walk(id, { bpm, v, n: 60, seed: 7 }); assert.ok(Math.abs(steps - 60) <= 5, `${id} ${v} i ${bpm}: ${steps} av 60`); }
});
test('små steg räknas också, och olika långa kroppar i bild ger samma svar', () => {
  assert.ok(Math.abs(walk('marsch', { omfang: 0.7, n: 100 }).steps - 100) <= 6); for (const storlek of [0.4, 0.7]) assert.ok(Math.abs(walk('marsch', { storlek, n: 100 }).steps - 100) <= 6, `storlek ${storlek}`);
});
test('den som står still tar inga steg och gör inga repetitioner', () => {
  const random = slump(3), k = kropp({ random, brus: 0.004 }), g = grund(k), s = new Steg(), reps = ['boj', 'utfall', 'armar', 'armbage', 'sidben', 'kna'].map(n => new Reps(n));
  for (let t = 0; t < 60; t += 1 / 20) { const m = matt(k.still(), ASPECT, g); s.add(m, 1 / 20, { bpm: 100, bredd: true }); reps.forEach(r => r.add(m, 1 / 20)); }
  assert.equal(s.count, 0); assert.deepEqual(reps.map(r => r.count), reps.map(() => 0));
});

test('10 repetitioner räknas med högst ett fel i varje rörelse och variant', () => {
  for (const [id, move] of Object.entries(RORELSER)) if (move.mat && move.mat !== 'steg') for (const v of [-1, 0, 1]) for (const omfang of [0.8, 1]) for (const fps of [15, 30]) {
    const k = kropp({ random: slump(5), omfang }), g = grund(k), r = new Reps(move.mat), per = move.slag[v + 1], dt = 1 / fps;
    for (let t = 0; t < 1; t += dt) r.add(matt(k.still(), ASPECT, g), dt);
    for (let t = 0; t < 10 * per * 0.6; t += dt) r.add(matt(k.gor(id, t / 0.6, v, per), ASPECT, g), dt);
    assert.ok(Math.abs(r.count - 10) <= 1, `${id} ${v}, omfång ${omfang}, ${fps} bilder: ${r.count}`);
  }
});
test('försvinner kroppen mitt i en rörelse räknas den inte, men ett ögonblick gör inget', () => {
  // Nere i böjen, borta i s sekunder, sedan stående. dold = lederna syns inte, annars är hela kroppen borta och bara lost() anropas.
  const run = (id, down, s, dold, efter = 'still') => { const k = kropp({ random: slump(5) }), g = grund(k), move = RORELSER[id], r = new Reps(move.mat), per = move.slag[1], dt = 0.05, see = p => r.add(matt(p, ASPECT, g), dt); for (let t = 0; t < 1; t += dt) see(k.still()); for (let t = 0; t < per * 0.6 * down; t += dt) see(k.gor(id, t / 0.6, 0, per));
    for (let t = 0; t < s - 1e-9; t += dt) if (dold) r.add({ ...matt(k.still(), ASPECT, g), feet: false, hips: false, legs: false, armbage: null }, dt); else r.lost(dt); if (efter === 'nere') for (let t = per * 0.6 * down; t < per * 0.6; t += dt) see(k.gor(id, t / 0.6, 0, per)); for (let t = 0; t < 1; t += dt) see(k.still()); const first = r.count; for (let t = 0; t < 3 * per * 0.6; t += dt) see(k.gor(id, t / 0.6, 0, per)); for (let t = 0; t < 1; t += dt) see(k.still()); return [first, r.count - first]; };
  for (const [id, down] of [['knaboj', 0.5], ['axelpress', 0.3], ['korsk', 0.5]]) for (const dold of [true, false]) { for (const s of [0.1, 0.3]) assert.equal(run(id, down, s, dold)[0], 1, `${id} ${s} s`); for (const s of [1, 3, 10]) { const [first, more] = run(id, down, s, dold); assert.equal(first, 0, `${id} borta ${s} s`); assert.ok(Math.abs(more - 3) <= (id === 'korsk' ? 1 : 0), `${id} räknar vidare: ${more}`); } }
  assert.deepEqual(run('knaboj', 0.45, 2, false, 'nere'), [0, 3], 'den som kommer tillbaka nere får först resa sig');
});
test('steg: ojämna ben, små lyft och släpande sidokliv räknas, och ett glapp ger inga extra steg', () => {
  const go = (id, fn, { omfang = 1, v = 0, bpm = 100 } = {}) => { const k = kropp({ random: slump(9), omfang }), g = grund(k), s = new Steg(), dt = 0.05, bredd = !!RORELSER[id].bredd; for (let t = 0; t < 2; t += dt) s.add(matt(k.still(), ASPECT, g), dt, { bpm, bredd }); for (let t = 0; t < 6000 / bpm; t += dt) { const m = fn(matt(k.gor(id, t * bpm / 60, v), ASPECT, g), t); if (m) s.add(m, dt, { bpm, bredd }); else s.lost(dt); } return s.count; }, near = (n, to, what) => assert.ok(Math.abs(n - to) <= 5, `${what}: ${n} av ${to}`);
  for (const o of [0.3, 0.5]) near(go('marsch', m => m, { omfang: o }), 100, 'små lyft'); for (const q of [0.5, 0.2]) near(go('marsch', m => ({ ...m, steg: m.steg > 0 ? m.steg : m.steg * q })), 100, 'ojämna ben'); for (const v of [-1, 0, 1]) near(go('sidokliv', m => ({ ...m, steg: 0 }), { v }), 100, 'sidokliv utan fotlyft'); for (const bpm of [100, 125]) near(go('sidokliv', m => m, { bpm }), 100, 'sidokliv');
  near(go('marsch', (m, t) => (t % 10 < 3 ? null : m)), 70, 'borta tre sekunder av tio');
});
test('repetitionerna följer den som når långt, men en grund rörelse räcker från början', () => {
  const r = new Reps('boj'), go = low => { for (let i = 0; i < 40; i++) r.add({ feet: true, hips: true, low: low * Math.sin(Math.PI * i / 40) }, 0.05); };
  go(0.09); assert.equal(r.count, 1); for (let i = 0; i < 8; i++) go(0.4); assert.equal(r.count, 9); assert.ok(r.hi > 0.25);
});
test('normalläget ligger fast när man är låg, och följer långsamt med när man går', () => {
  const k = kropp({ random: slump(2) }), g = grund(k), body = g.body; let m; for (let t = 0; t < 30; t += 0.05) m = matt(k.star('stolen', 0, 0, 0, 0), ASPECT, g); assert.equal(g.body, body); assert.ok(m.low > 0.12, String(m.low));
  const near = kropp({ random: slump(2), storlek: 0.62 }); for (let t = 0; t < 40; t += 0.05) g.folj(matt(near.still(), ASPECT, g), 0.05); assert.ok(Math.abs(g.body - 0.62) < 0.02, String(g.body));
});

test('ett val kräver att man står kvar, och mitten är där man stod', () => {
  const p = new Plats(); for (let i = 0; i < 60; i++) p.add(1.3 + (i % 2) * 0.02, 0.05); const v = new Val({ hold: [1.5, null, 1.5], from: p.x }), run = (x, s) => { let done = false; for (let t = 0; t < s; t += 0.05) done = v.add(x, 0.05) || done; return done; };
  assert.equal(run(1.3, 10), false); assert.equal(run(1.0, 1), false); assert.equal(v.side, -1); assert.ok(v.k > 0.5); assert.equal(run(1.3, 0.5), false); assert.equal(v.k, 0); assert.equal(run(1.6, 1.7), true); assert.equal(v.pick, 1); assert.equal(run(1.0, 5), false); assert.equal(v.pick, 1);
});
test('den som går ur bild väljer ingenting, och inget läses under väntan', () => {
  const v = new Val({ hold: [2, 4, 2], wait: 4, from: 0 }); for (let t = 0; t < 3.9; t += 0.1) assert.equal(v.add(0.5, 0.1), false); assert.equal(v.side, null); v.add(0.5, 0.2); v.add(0.5, 1.5); assert.equal(v.add(null, 0.1), false); assert.equal(v.k, 0); assert.equal(v.add(0, 1), false); assert.equal(v.side, 0); assert.equal(v.add(0, 4), true); assert.equal(v.pick, 0);
});
test('en fråga läses först när man står still, och mitten blir där man står', () => {
  const f = new Fraga({ hold: [2, 4, 2], wait: 4 }), run = (x, s) => { let done = false; for (let t = 0; t < s - 1e-9; t += 0.05) done = f.add(typeof x === 'function' ? x(t) : x, 0.05) || done; return done; };
  assert.equal(run(0.8, 3.9), false); assert.equal(f.val, null, 'inget läses medan man läser'); run(t => 0.8 + t * 0.3, 3); assert.equal(f.val, null, 'den som går får ingen mitt'); run(1.7, 2); assert.ok(f.val); assert.equal(f.side, 0);
  run(1.35, 1); assert.equal(f.side, -1); assert.equal(f.pick, null); run(null, 0.1); assert.equal(f.val, null, 'ur bild börjar om'); run(1.35, 1.7); assert.equal(f.side, 0); assert.equal(run(1.7, 2.2), true); assert.equal(f.pick, 1);
});
test('kalibreringen vill ha fötterna och plats för händerna', () => {
  const m = { feet: true, hips: true, y: 0.3, body: 0.4 }; assert.equal(plats(m), ''); assert.match(plats({ ...m, feet: false }), /fötterna/); assert.match(plats({ ...m, y: 0.1 }), /ovanför huvudet/);
});
test('sidokliv flyttar sig mindre än ett val', () => {
  const k = kropp({ random: slump(1) }), g = grund(k), x0 = matt(k.still(), ASPECT, g).x; for (const id of ['sidokliv', 'marsch', 'sidolyft']) for (let b = 0; b < 8; b += 0.1) assert.ok(Math.abs(matt(k.gor(id, b, 0), ASPECT, g).x - x0) < 0.3);
});

/* ---------- Hållningarna ---------- */
const each = fn => { const o = hallning(), r = leder(); for (const [id, m] of Object.entries(RORELSER)) for (const v of [-1, 0, 1]) for (let b = 0; b < 16; b += 0.05) { rorelse(o, id, b, v, m.slag[v + 1], b > 8 ? 1 : 0); fn(`${id} ${v} vid ${b.toFixed(2)}`, led(o, r), o); } for (const id in YOGA) for (const g of [1, -1]) for (const e of [-1, 0, 1]) for (let t = 0; t < 2; t += 0.05) { stallning(o, id, g, 0.5 - 0.5 * Math.cos(t * 6.28), t, e); fn(`${id} ${g} ${e}`, led(o, r), o); } };
test('alla hållningar har hela lemmar, fötter på marken och höften över golvet', () => {
  each((name, r, o) => {
    for (const n in r.dirs) { const d = r.dirs[n], len = Math.hypot(d.x, d.y, d.z); assert.ok(Math.abs(len - 1) < 0.02, `${name}: ${n} är ${len}`); }
    assert.ok(r.hip.y > 0.3 && r.hip.y < 0.8, name); const low = Math.min(...['H', 'V'].map(s => r.at['ankel' + s].y - o.air)); assert.ok(low > 0.09 && low < 0.24, `${name}: lägsta ankeln ${low}`);
    for (const s of ['H', 'V']) assert.ok(r.at['kna' + s].y > 0.12, name + ' knä');
  });
});
test('inget rycker till mellan två bilder', () => {
  const o = hallning(), r = leder(); for (const [id, m] of Object.entries(RORELSER)) for (const v of [-1, 0, 1]) { let last = null; for (let b = 0; b < 16; b += 0.03) { led(rorelse(o, id, b, v, m.slag[v + 1], 0), r); const now = Object.fromEntries(Object.entries(r.at).map(([n, p]) => [n, { ...p }])); if (last) for (const n in now) { const d = Math.hypot(now[n].x - last[n].x, now[n].y - last[n].y, now[n].z - last[n].z); assert.ok(d < 0.13, `${id} ${v}: ${n} hoppar ${d.toFixed(3)} vid ${b.toFixed(2)}`); } last = now; } }
});
test('höger på skärmen är figurens vänstra sida, i alla ställningar med sida', () => {
  const o = hallning(), r = leder(); led(stallning(o, 'krigare', 1, 0, 0, 0), r); assert.ok(r.dirs.thighL.x < 0 && r.hip.x < 0 && r.at.knaH.x < r.at.knaV.x); led(stallning(o, 'sidostrackning', 1, 0, 0, 0), r); assert.ok(r.torso.x < -0.1 && r.dirs.uarmR.y > 0.5 && r.dirs.uarmL.y < 0); led(stallning(o, 'sidostrackning', -1, 0, 0, 0), r); assert.ok(r.torso.x > 0.1);
});
test('hållningarna använder samma längder som figuren, och texterna är korta', async () => {
  const src = await (await import('node:fs/promises')).readFile(new URL('../public/js/karaktar.js', import.meta.url), 'utf8'), len = Function(`return ${/LEN = (\{[^}]+\})/.exec(src)[1]}`)(); assert.deepEqual(LANGD, len);
  for (const [id, m] of Object.entries(RORELSER)) { assert.ok(m.name.length <= 17, id); for (const t of [m.how, m.easy, m.hard]) assert.ok(t.split(' ').length <= 6 && t.length <= 34, `${id}: ${t}`); }
});
