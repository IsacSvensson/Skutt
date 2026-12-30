import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../public/js/config.js';
import { hardness, MEDALS, PLANS, SONGS, Track } from '../public/js/egna/regler.js';
import { Events } from '../public/js/rules.js';

const WORLDS = Object.keys(PLANS), LEVELS = [2, 8, 14, 40], STEP = 1 / 60;
/* Kör en bana med en spelare. act(track, item, eta) svarar med true när rörelsen ska göras. */
function play(track, act, { lane = 1, dt = STEP } = {}) {
  const said = [], did = { hop: 99, duck: 99, hand: 99, ben: 99, V: 99, H: 99 }, seen = new Set(); let x = CONFIG.laneX[lane], t = 0;
  for (; t < 80; t += dt) {
    for (const k in did) did[k] += dt; const now = track.update(dt, true, track.on && !track.over ? track.speed * dt : 0); if (now) said.push(now); if (now === 'in') track.fill(lane); if (now === 'slut') break;
    const i = track.running ? track.next : null; if (i && !seen.has(i) && act(track, i, i.t - track.now)) { seen.add(i); if (i.need === 'fil') x = CONFIG.laneX[i.lane]; else did[{ hopp: 'hop', ducka: 'duck', hand: 'hand', ben: 'ben', luta: i.way < 0 ? 'V' : 'H' }[i.need]] = 0; }
    track.judge({ x, ...did, luta: [did.V, did.H] });
  }
  return { said, t };
}

test('egna banor: varje värld har en, och ett namn och regler för den', () => {
  for (const [name, m] of Object.entries(CONFIG.miljo)) { assert.ok(PLANS[name] && CONFIG.egen[name], name); assert.ok(m.own.length > 3 && m.own.length < 18, m.own); }
  assert.equal(WORLDS.length, Object.keys(CONFIG.miljo).length); assert.equal(hardness(2), 0); assert.equal(hardness(99), 1); assert.ok(hardness(8) > 0.3 && hardness(8) < 0.7);
});

test('egna banor: lagom långa, i rätt ordning och aldrig mer än en fil i taget', () => {
  const seen = {};
  for (const world of WORLDS) for (const level of LEVELS) for (let n = 0; n < 150; n++) {
    const t = new Track(level, world), lane = n % 3; t.fill(lane); let at = lane, last = -9; assert.equal(t.total, t.items.length); assert.ok(t.total >= 8, `${world} ${t.total}`); assert.ok(t.length > 14 && t.length < 34, `${world} ${level}: ${t.length}`);
    for (const i of t.items) {
      assert.ok(i.t > last, world); if (i.need !== 'fri' && last > 0) assert.ok(i.t - last > (i.kind === 'slapp' ? 0.9 : 1), `${world} ${level}: ${i.t - last}`); last = i.t; (seen[world] ??= new Set()).add(i.kind);
      if (i.lane !== undefined) { assert.ok(Math.abs(i.lane - at) <= 1 && i.lane >= 0 && i.lane <= 2, world); at = i.lane; }
    }
    assert.ok(t.items[0].t > 1.2, 'tid att förstå vad som händer'); assert.ok(t.length - last > 0.3);
  }
  assert.deepEqual(Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, v.size])), { vinter: 3, djungel: 2, godis: 2, spel: 7, musik: 1, skate: 5, halloween: 5 });
});

test('egna banor: den som gör allt i tid får guld, den som inte gör något får ändå brons', () => {
  for (const world of WORLDS) for (const level of LEVELS) for (const late of [-0.3, 0, 0.2]) {
    const good = new Track(level, world), a = play(good, (t, i, eta) => (i.need === 'fil' ? eta < 0.5 : eta <= -Math.min(late, (i.late ?? 0.3) - 0.03)));
    assert.deepEqual(a.said, ['in', 'kor', 'ut', 'slut']); assert.equal(good.got, good.total, `${world} ${level} ${late}: ${good.items.filter(i => !i.hit).map(i => i.kind)}`); assert.equal(good.medal, 'guld'); assert.ok(a.t < 42, `${world}: ${a.t}`);
    const lazy = new Track(level, world), b = play(lazy, () => false); assert.deepEqual(b.said, ['in', 'kor', 'ut', 'slut']); assert.ok(lazy.share < 0.6, `${world}: ${lazy.share}`); assert.equal(lazy.medal, 'brons'); assert.ok(lazy.items.every(i => i.hit !== undefined || i.need === 'fri'));
  }
});

test('egna banor: på sekunden är perfekt, för tidigt räknas inte', () => {
  const run = eta0 => { const t = new Track(2, 'vinter'); play(t, (t, i, eta) => i.need === 'fil' || eta <= eta0); return t.items.find(i => i.kind === 'backe'); };
  assert.ok(run(0).hit && run(0).perfect); assert.ok(run(0.3).hit && !run(0.3).perfect); assert.equal(run(0.9).hit, false);
  // Det som inte längre går att göra räknas inte åt något håll
  const t = new Track(2, 'djungel'); t.fill(1); const n = t.total; t.skip(t.items[1]); t.skip(t.items[1]); assert.equal(t.total, n - 1); assert.equal(t.next, t.items[0]);
  assert.deepEqual(MEDALS.map(m => m[1]), ['guld', 'silver', 'brons']); assert.equal(MEDALS.at(-1)[0], 0);
  const { guld, silver, brons } = CONFIG.egen.medal; assert.ok(guld >= 3 * silver && silver > brons && guld === CONFIG.boss.points, 'guld är värt lika mycket som en vunnen boss');
});

test('taktbanan: låtarna går ihop med stegen, och trumsolot kommer sist', () => {
  for (const s of Object.values(SONGS)) { assert.equal(s.bass.length, s.notes.length, 'en baston under varje par'); assert.ok(s.notes.at(-1)[1] === null, 'visan slutar på en lång ton'); }
  for (const s of Object.values(SONGS)) assert.ok(s.notes.length >= 16 && s.notes.length <= 24 && s.notes.every(p => p.length === 2), s.name);
  const t = new Track(6, 'musik'); let beats = 0; t.fill(1); assert.equal(t.drum(), false); t.go('kor'); t.now = t.solo[0] + 0.1; while (beats < 5) { assert.ok(t.drum()); beats++; } t.now = t.solo[1] + 0.1; assert.equal(t.drum(), false); assert.equal(t.beats, 5);
  t.items.forEach((i, n) => assert.ok(Math.abs(i.t - (t.start + n * t.beat * 2)) < 1e-9)); assert.ok(t.items.at(-1).t < t.solo[0]);
});

test('en ny värld börjar med sin egen bana', () => {
  const all = ['egen', 'jakt', 'bonus']; let first = 0;
  for (let i = 0; i < 300; i++) { const e = new Events(all, true, 'egen', Math.random, 'egen'), l = Array.from({ length: 24 }, (_, k) => e.at(k + 1)); assert.equal(l[1], 'egen'); const real = l.filter(Boolean); assert.ok(real.length > 7); for (let k = 0; k + 4 <= real.length; k++) assert.equal(new Set(real.slice(k, k + 4)).size, 3, 'alla sorter kommer tätt'); const f = new Events(all, true, 'egen'); f.at(1); if (f.at(2) === 'egen') first++; }
  assert.ok(first < 150, 'annars kommer gärna något annat än sist: ' + first); const off = new Events(['jakt'], true, '', Math.random, 'egen'); off.at(1); assert.equal(off.at(2), 'jakt');
});
