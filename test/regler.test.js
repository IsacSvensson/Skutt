import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../public/js/config.js';
import { eased, measure, PoseReader, Settle, PowerReader, RunMeter, StandStill, Practice } from '../public/js/reader.js';
import { ATTACKS, attacks, Fight } from '../public/js/boss/regler.js';
import { modeFrom, Planner, Still, Chase, Bonus, Events, bonusPlan, fall, freeLane, introduced, withRide, rideBoost } from '../public/js/rules.js';
import { Recorder } from '../public/js/recorder.js';

/* En påhittad kropp. up = hur högt kroppen är (i kroppslängder), down = hur djup duckningen är */
function person({ scale = 1, x = 0, up = 0, down = 0, arms = false, noise = 0 } = {}) {
  const H = 0.55 * scale, top = 0.35, a = 4 / 3, r = () => (Math.random() - 0.5) * 2 * noise * H;
  const p = (dx, y) => ({ x: 0.5 - (x - dx) * H / a * 1 + r(), y: top + (y - up) * H + r(), z: 0, visibility: 0.95 });
  const l = Array.from({ length: 33 }, () => p(0, -0.2 + down)), sh = down, hip = 0.38 + down * 0.75, foot = 1;
  Object.assign(l, { 7: p(0.06, -0.22 + sh), 8: p(-0.06, -0.22 + sh), 11: p(0.13, sh), 12: p(-0.13, sh), 15: p(0.2, (arms ? -0.5 : 0.4) + sh), 16: p(-0.2, (arms ? -0.5 : 0.4) + sh),
    23: p(0.08, hip), 24: p(-0.08, hip), 27: p(0.08, foot), 28: p(-0.08, foot) });
  return measure(l, a);
}
const FPS = 30;
function calibrated(scale, limits) {
  const s = new StandStill(); let base; for (let i = 0; i < 200 && !base; i++) base = s.add(person({ scale, noise: 0.003 }), 1 / FPS).base;
  const r = new PoseReader(); r.setBase(base); if (limits) r.setLimits(limits); return r;
}
/* Kör en rörelse över tid och samlar händelser. fn(t) ger kroppens läge. */
function run(r, seconds, fn, scale) {
  const out = { jumps: [], ducks: 0, lanes: [] }; let wasDuck = false;
  for (let i = 0; i < seconds * FPS; i++) { const t = i / FPS, e = r.update(person({ scale, noise: 0.003, ...fn(t) }), 10 + t, 1 / FPS);
    if (e.jumped) out.jumps.push(t); if (e.ducking && !wasDuck) out.ducks++; wasDuck = e.ducking; if (e.laneChanged) out.lanes.push(e.lane); }
  return out;
}
// Riktigt hopp: svikt, luftfärd som en kastbana, svikt vid landningen
const hop = (peak, start = 0.5) => t => { const u = t - start, T = 2 * Math.sqrt(2 * peak / CONFIG.pose.GRAVITY);
  if (u > 0 && u < 0.2) return { down: 0.09 * Math.sin(u / 0.2 * Math.PI) }; if (u >= 0.2 && u < 0.2 + T) { const k = (u - 0.2) / T; return { up: peak * 4 * k * (1 - k) }; }
  if (u >= 0.2 + T && u < 0.45 + T) return { down: 0.14 * Math.sin((u - 0.2 - T) / 0.25 * Math.PI) }; return {}; };

for (const [who, scale] of [['vuxen', 1], ['barn', 0.55]]) {
  test(`${who}: hopp ger precis ett hopp och ingen duckning, även med svikt`, () => {
    for (let i = 0; i < 40; i++) { const o = run(calibrated(scale), 2, hop(0.2), scale); assert.equal(o.jumps.length, 1); assert.equal(o.ducks, 0); }
  });
  test(`${who}: duckning och snabb resning ger inget hopp`, () => {
    for (let i = 0; i < 40; i++) { const o = run(calibrated(scale), 2, t => ({ down: t < 0.4 ? 0 : t < 0.6 ? (t - 0.4) * 1.5 : t < 1 ? 0.3 : Math.max(0, 0.3 - (t - 1) * 2.2) }), scale); assert.equal(o.ducks, 1); assert.equal(o.jumps.length, 0); }
  });
  test(`${who}: steg i sidled byter fil en gång, ett litet steg gör det inte`, () => {
    assert.deepEqual(run(calibrated(scale), 2, t => ({ x: Math.min(0, -(t - 0.5) * 1.2) < -0.38 ? -0.38 : Math.min(0, -(t - 0.5) * 1.2) }), scale).lanes, [0]);
    assert.deepEqual(run(calibrated(scale), 2, () => ({ x: 0.12 }), scale).lanes, []);
  });
  test(`${who}: att lyfta armarna eller ställa sig på tå är inget hopp`, () => {
    assert.equal(run(calibrated(scale), 2, t => ({ arms: t > 0.5 }), scale).jumps.length, 0);
    assert.equal(run(calibrated(scale), 2, t => ({ up: t > 0.5 ? Math.min(0.06, (t - 0.5) * 0.3) : 0 }), scale).jumps.length, 0);
  });
}
test('hoppet känns igen tidigare än när gränsen passeras', () => {
  const at = g => { let s = 0; for (let i = 0; i < 60; i++) { const r = calibrated(1); s += run(r, 2, hop(0.2, 0.5 + i / 60 / FPS)).jumps[0] - i / 60 / FPS; } return s / 60; };
  const fast = at(); const keep = CONFIG.pose.EARLY_SPEED; CONFIG.pose.EARLY_SPEED = 99; const slow = at(); CONFIG.pose.EARLY_SPEED = keep;
  console.log(`   tidigare igenkänning: ${Math.round((slow - fast) * 1000)} ms`); assert.ok(slow - fast > 0.025);
});
test('övningen sätter gränser som barnet klarar', () => {
  const r = calibrated(0.55), p = new Practice(r.base); let t = 0, done; const feed = (sec, fn) => { for (let i = 0; i < sec * FPS && !done; i++, t += 1 / FPS) done = p.add(person({ scale: 0.55, noise: 0.003, ...fn(i / FPS) }), 1 / FPS).done; };
  feed(1.6, hop(0.11)); feed(1.6, hop(0.10)); feed(1.5, u => ({ down: u < 0.8 ? Math.min(0.24, u) : Math.max(0, 0.24 - (u - 0.8)) })); feed(1.2, u => ({ x: Math.max(-0.3, -u) })); feed(1.5, u => ({ x: Math.min(0.32, -0.3 + u) })); feed(1.5, u => ({ x: Math.max(0, 0.32 - u) }));
  assert.ok(done, 'övningen blev inte klar, steg ' + p.step); const l = p.limits();
  assert.ok(l.jump < 0.07 && l.jump >= 0.05, `hopp ${l.jump}`); assert.ok(l.duck > 0.09 && l.duck < 0.16); assert.ok(l.lane < 0.2);
  const low = calibrated(0.55, l), std = calibrated(0.55);
  assert.equal(run(low, 2, hop(0.10), 0.55).jumps.length, 1); assert.equal(run(std, 2, hop(0.05), 0.55).jumps.length, 0);
});
test('övningen fastnar aldrig', () => { const r = calibrated(1), p = new Practice(r.base); let n = 0; while (!p.add(person(), 0.1).done) if (n++ > 2000) assert.fail(); assert.deepEqual(p.limits(), CONFIG.pose.limits); });

test('Fjälltoppen blir svårare men aldrig omöjlig', () => {
  const m = modeFrom('fjall'); let last = m.at(0); assert.equal(last.level, 1);
  for (let t = 0; t < 1800; t += 30) { const d = m.at(t); assert.ok(d.speed >= last.speed && d.gap <= last.gap && d.cue <= last.cue); assert.ok(d.gap >= 1.2 && d.speed <= 20 && d.cue >= 1 && d.cue <= d.gap && (!d.combo || d.comboGap >= 1)); last = d; }
  assert.equal(m.at(59).combo, 0); assert.ok(m.at(61).combo > 0);
});
test('banan är alltid möjlig att klara', () => {
  for (const key of ['fjall', 'tid-90-snabbt']) { const m = modeFrom(key), p = new Planner(); let lane = 1, a, b;
    for (let i = 0; i < 20000; i++) { const forced = p.force, r = p.next(m.at(i / 20)), free = [0, 1, 2].filter(l => !r.blocked.includes(l));
      assert.ok(free.length >= 1 && new Set(r.blocked).size === r.blocked.length); assert.ok(free.some(l => Math.abs(l - lane) <= 1)); if (r.type === 'block') lane = p.lane;
      if (!forced) assert.ok(!(r.type === a && a === b)); b = a; a = r.type; } }
});
test('loggen förklarar varför ett hinder missades', () => {
  const lim = CONFIG.pose.limits, make = (type, fn, ok = false, blocked = []) => { const r = new Recorder(lim); for (let i = 0; i < 90; i++) { const t = i / FPS, s = fn(t - 1.5); r.sample(t, s.rise ?? 0, s.offset ?? 0, s.lane ?? 1); } r.judged({ type, kind: 'log', level: 1, blocked }, ok, 1.5, 12); return r.finish()[0]; };
  const bump = (at, h) => t => ({ rise: Math.abs(t - at) < 0.2 ? h * (1 - Math.abs(t - at) / 0.2) : 0 });
  assert.equal(make('low', bump(-0.1, 0.07)).why, 'lag'); assert.equal(make('low', bump(0.3, 0.2)).why, 'sen'); assert.equal(make('low', bump(-0.8, 0.2)).why, 'tidig'); assert.equal(make('low', () => ({})).why, 'ingen');
  assert.equal(make('high', bump(0.3, -0.25)).why, 'sen'); assert.equal(make('block', () => ({}), false, [1]).why, 'ingen'); assert.equal(make('block', t => ({ lane: t > 0.2 ? 2 : 1 }), false, [1]).why, 'sen');
  const good = make('low', bump(-0.1, 0.2), true); assert.equal(good.why, null); assert.equal(good.curve, null); assert.ok(Math.abs(good.actionMs + 100) < 40);
  assert.ok(JSON.stringify(make('low', bump(0.3, 0.2)).curve).length < 1200);
});

test('precis när hindret är framme räcker en lite mindre rörelse, men inte annars', () => {
  const limits = { jump: 0.08, duck: 0.18, lane: 0.25 }, go = (ease, fn) => { const r = calibrated(0.55, limits); r.ease = ease; return run(r, 1.4, fn, 0.55); };
  const small = t => ({ up: t > 0.5 && t < 0.9 ? Math.min(0.074, (t - 0.5) * 0.6) : 0 }), dip = depth => t => ({ down: t > 0.5 && t < 1 ? Math.min(depth, (t - 0.5) * 1.5) : 0 });
  const low = { type: 'low', kind: 'log' }, high = { type: 'high', kind: 'skylt' }, palm = { type: 'high', kind: 'palmsvep' };
  assert.equal(go(null, small).jumps.length, 0); assert.equal(go(high, small).jumps.length, 0); assert.equal(go(low, small).jumps.length, 1);
  assert.equal(go(null, dip(0.13)).ducks, 0); assert.equal(go(high, dip(0.13)).ducks, 0); assert.equal(go(high, dip(0.165)).ducks, 1); assert.equal(go(palm, dip(0.13)).ducks, 1);
  for (const ease of [low, high, palm]) { const o = go(ease, () => ({})); assert.equal(o.jumps.length + o.ducks, 0, 'att stå still räknas aldrig'); }
  for (let i = 0; i < 20; i++) { const r = calibrated(0.55, limits); r.ease = low; const o = run(r, 2, hop(0.2), 0.55); assert.equal(o.jumps.length, 1); assert.equal(o.ducks, 0); }
  assert.equal(eased({ duck: 0.09 }, 'high', 'palmsvep'), 0.08); assert.equal(eased({ duck: 0.07 }, 'high', 'palmsvep'), 0.07);
});

/* Samma slumptal varje gång. Annars slår gränserna fel av ren otur någon gång på tusentals körningar. */
const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;
test('banan drar inte åt något håll', () => {
  for (const [i, key] of ['fjall', 'tid-90-lagom', 'tid-90-snabbt'].entries()) { const m = modeFrom(key), p = new Planner(seeded(97 + i)), n = [0, 0, 0]; let lane = 1, total = 0;
    for (let i = 0; i < 30000; i++) { const r = p.next(m.at(i % 400)); if (r.type === 'block') { if (r.blocked.includes(lane)) lane = freeLane(r.blocked, lane, r.prefer); n[lane]++; total++; } if (r.star && !r.star.side) lane = r.star.lane; }
    const share = n.map(v => v / total); console.log(`   ${key}: vänster ${Math.round(share[0] * 100)} %, höger ${Math.round(share[2] * 100)} %`); assert.ok(Math.abs(share[0] - share[2]) < 0.03); assert.ok(share[2] > 0.2); }
});
test('nästa hinder går att klara i ett steg, med eller utan stjärnorna', () => {
  for (const key of ['fjall', 'tid-90-lugnt']) { const m = modeFrom(key), p = new Planner(); let stars = 0, hands = 0;
    for (let i = 0; i < 20000; i++) { const from = [...p.maybe], r = p.next(m.at(i % 500)); const free = [0, 1, 2].filter(l => !r.blocked.includes(l)); for (const l of from) assert.ok(free.some(f => Math.abs(f - l) <= 1), `${from} ${r.blocked}`);
      if (r.star) { r.star.side ? hands++ : stars++; if (r.star.side) assert.ok(r.gapAfter >= 2); assert.equal(p.force, null); } } assert.ok(stars > 1000 && hands > 200); }
});
/* Kropp med armar och knän */
function figure({ scale = 1, arms = 'ner', knee = 0, up = 0, down = 0, lift = 0.2, legs = true, swing = 0 } = {}) {
  const H = 0.55 * scale, a = 4 / 3, r = () => (Math.random() - 0.5) * 0.008 * H, p = (dx, y) => ({ x: 0.5 + dx * H / a + r(), y: 0.35 + (y - up) * H + r(), visibility: 0.95 }), d = down, l = Array.from({ length: 33 }, () => p(0, -0.2 + d));
  const w = { ner: [0.2, 0.4], flyga: [0.45, 0.02], aka: [0.07, -0.27], uppe: [0.18, -0.45], vh: null }[arms], hip = 0.38 + d * 0.75;
  Object.assign(l, { 7: p(0.06, -0.22 + d), 8: p(-0.06, -0.22 + d), 11: p(0.13, d), 12: p(-0.13, d), 15: w ? p(w[0], w[1] + d) : p(0.2, -0.4), 16: w ? p(-w[0], w[1] + d) : p(-0.2, 0.4), 23: p(0.08, hip), 24: p(-0.08, hip), 25: p(0.08, 0.68 + d * 0.3 - (knee < 0 ? lift : 0)), 26: p(-0.08, 0.68 + d * 0.3 - (knee > 0 ? lift : 0)), 27: p(0.08, 1), 28: p(-0.08, 1) });
  if (!legs) for (const i of [25, 26, 27, 28]) l[i].visibility = 0.1; if (swing) { l[15].y -= swing * H; l[16].y += swing * H; }
  return measure(l, a);
}
for (const scale of [1, 0.5]) test(`superkrafter känns igen, kroppsstorlek ${scale}`, () => {
  const go = (fn, sec = 2) => { const r = new PowerReader(); for (let t = 0; t < sec; t += 1 / 30) { const f = r.update(figure({ scale, ...fn(t) }), 1 / 30); if (f) return f; } return null; };
  assert.equal(go(() => ({ arms: 'flyga' })), 'flyga'); assert.equal(go(() => ({ arms: 'aka' })), 'aka'); assert.equal(go(t => ({ knee: Math.sin(t * 9) > 0.2 ? 1 : Math.sin(t * 9) < -0.2 ? -1 : 0 })), 'snoboll');
  assert.equal(go(() => ({})), null); assert.equal(go(() => ({ arms: 'uppe' })), null); assert.equal(go(() => ({ arms: 'vh' })), null); assert.equal(go(t => ({ down: t < 1 ? 0.3 : 0 })), null); assert.equal(go(t => ({ up: Math.max(0, 0.2 * Math.sin(t * 6)) })), null);
  assert.equal(go(t => ({ arms: t % 0.8 < 0.4 ? 'flyga' : 'ner' })), null, 'kort svep med armarna'); assert.deepEqual(figure({ scale, arms: 'vh' }).hands, [true, false]); assert.deepEqual(figure({ scale }).hands, [false, false]);
});

test('färdmedel: farten ökar snabbare än vanligt men banan går alltid att klara', () => {
  const m = modeFrom('fjall'), c = CONFIG.ride;
  assert.ok(c.accel > 4 * CONFIG.climb.speed.step / CONFIG.climb.levelTime);
  for (const t of [0, 100, 600]) { const base = m.at(t); let b = 0, last = base.speed; for (let s = 0; s < 200; s++) { b = rideBoost(b, base.speed, 1); const d = withRide(base, b); assert.ok(d.speed >= last && d.speed <= c.maxSpeed + 1e-9); assert.ok(d.gap >= c.minGap - 1e-9 && d.gap <= base.gap); assert.ok(!base.combo || d.comboGap >= c.minCombo - 1e-9); last = d.speed; } assert.equal(last, c.maxSpeed); }
  assert.equal(withRide(m.at(50), 0).speed, m.at(50).speed);
});

test('superkrafter: små steg, dolda knän och otydliga bilder räcker, men inte vanliga rörelser', () => {
  const go = (fn, sec = 3) => { const r = new PowerReader(); let n = 0; for (let t = 0; t < sec; t += 1 / 20) { const f = r.update(figure({ scale: 0.6, ...fn(t, n++) }), 1 / 20); if (f) return f; } return null; }, run = t => (Math.sin(t * 9) > 0 ? 1 : -1);
  assert.equal(go(t => ({ knee: run(t), lift: 0.07 })), 'snoboll', 'låga knän');
  assert.equal(go(t => ({ legs: false, swing: 0.1 * run(t) })), 'snoboll', 'armarna pendlar när knäna inte syns');
  for (const arms of ['flyga', 'aka']) assert.equal(go((t, n) => ({ arms: n % 5 === 4 ? 'ner' : arms })), arms, 'var femte bild otydlig');
  assert.equal(go(t => ({ knee: t < 0.3 ? 1 : t < 0.6 ? -1 : 0, lift: 0.1 })), null, 'ett kliv åt sidan');
  assert.equal(go(() => ({ legs: false })), null); let sway = 0; for (let i = 0; i < 60; i++) if (go(t => ({ knee: Math.sin(t * 3) > 0 ? 1 : -1, lift: 0.015 }), 8)) sway++; assert.ok(sway <= 12, `stå och gunga: ${sway} av 60`);   // omkring 6 % slår igenom, för bumlingen ska vara lätt
  const r = new PowerReader(); for (let i = 0; i < 400; i++) r.update(figure({}), 1 / 30); const s = r.summary(null); assert.equal(s.used, null); assert.equal(s.legs, 1); assert.ok(JSON.stringify(s).length < 3000);
});

test('bumlingen: små lyft, bara ena benet eller trummande händer räcker vid elva bilder i sekunden', () => {
  const go = (fn, sec = 8) => { const r = new PowerReader(); for (let t = 0; t < sec; t += 1 / 11) { const f = r.update(figure({ scale: 0.6, ...fn(t) }), 1 / 11); if (f) return { f, t }; } return null; };
  for (let i = 0; i < 30; i++) {
    const p = i / 5, wave = (t, w) => Math.sin(t * w + p) > 0;
    const small = go(t => ({ knee: wave(t, 9) ? 1 : -1, lift: 0.03 })), one = go(t => ({ knee: wave(t, 8) ? 1 : 0, lift: 0.05 })), drum = go(t => ({ swing: wave(t, 9) ? 0.09 : 0 })), noLegs = go(t => ({ legs: false, swing: wave(t, 9) ? 0.09 : -0.02 }));
    for (const [what, r] of Object.entries({ small, one, drum, noLegs })) { assert.equal(r?.f, 'snoboll', what); assert.ok(r.t < 4.5, `${what} ${r.t}`); }
  }
  // Det man gör i spelet är inte löpning
  assert.equal(go(t => ({ up: t % 2 < 0.5 ? 0.2 * Math.sin(t % 2 / 0.5 * Math.PI) : 0 })), null, 'hopp'); assert.equal(go(t => ({ down: t % 2.4 < 0.8 ? 0.3 : 0 })), null, 'duckningar');
  assert.equal(go(t => ({ arms: t % 2.5 < 0.35 ? 'uppe' : 'ner' })), null, 'händer upp efter stjärnor'); assert.equal(go(() => ({}), 30), null, 'stå still');
  // Den som joggar när kraften blir klar hinner ändå välja att flyga
  const pick = go(t => (t < 0.8 ? { knee: wave2(t), lift: 0.03 } : { arms: 'flyga' })); assert.equal(pick.f, 'flyga');
});
test('darr i kroppspunkterna startar aldrig bumlingen', () => {
  let seed = 7; const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };                         // samma slump varje gång
  const g = () => { let s = 0; for (let i = 0; i < 6; i++) s += rnd(); return (s - 3) / 0.707; };                 // dubbelt så mycket darr som i loggarna
  for (const fps of [11, 28]) { let n = 0; const p = new PowerReader(); for (let t = 0; t < 1200; t += 1 / fps) if (p.update({ legs: true, feet: true, armsSeen: true, arms: null, knee: 0, raw: { knee: g() * 0.01, foot: g() * 0.015, wrist: 0 }, wrists: [[0.2, 0.6 + g() * 0.02], [-0.2, 0.6 + g() * 0.02]] }, 1 / fps)) { n++; p.reset(); } assert.ok(n <= 3, `${n} på 20 minuter`); }
});
const wave2 = t => (Math.sin(t * 9) > 0 ? 1 : -1);
test('dubbelhindret och tunneln ger alltid tid nog', () => {
  const m = modeFrom('fjall'), p = new Planner(); let last = null, mixes = 0, tunnels = 0;
  for (let i = 0; i < 30000; i++) {
    const from = [...p.maybe], r = p.next(m.at(i % 900));
    if (r.then) { mixes++; assert.equal(r.blocked.length, 2); assert.ok(last.gapAfter >= CONFIG.mixGap); const free = [0, 1, 2].find(l => !r.blocked.includes(l)); assert.ok(from.every(l => Math.abs(l - free) <= 1)); if (!r.star) assert.equal(p.lane, free); }
    if (r.hold) { tunnels++; assert.equal(r.type, 'high'); assert.ok(r.gapAfter >= CONFIG.climb.gap.limit + r.hold - 1e-9); }
    last = r;
  }
  assert.ok(mixes > 500 && tunnels > 500); for (let i = 0; i < 3000; i++) { const r = new Planner().next(m.at(10)); assert.ok(!r.then && !r.hold); }
});
test('bossen: ett hjärta per omgång, en final, och alla kommer vidare', () => {
  // Alla matcher får samma slump, så att det bara är spelaren som skiljer dem åt
  const c = CONFIG.boss, play = (level, perSec, body = {}, world = 'vinter') => { let r = 7; const f = new Fight(level, world, () => (r = r * 16807 % 2147483647) / 2147483647), d = modeFrom('fjall').at((level - 1) * CONFIG.climb.levelTime); let t = 0, owed = 0, rows = 0, clear = 0, e; const states = [];
    while (t < 300) { t += 0.05; if (f.state === 'kast' && f.left > 0 && t > clear) { clear = t + f.gap(f.launch(), d); rows++; } e = f.update(0.05, t > clear, body); if (e) states.push(e); if (f.tired) { owed += perSec * 0.05; while (owed >= 1) { owed--; f.hit(); } } if (e === 'slut') break; } return { f, t, rows, states }; };
  const eager = { hand: 0, hop: 0 }, strong = play(5, 4, eager); assert.ok(strong.f.won && strong.f.round === c.bars && strong.f.hits === c.bars * c.hits); assert.equal(strong.rows, c.bars * c.attacks); assert.ok(strong.t < 50, String(strong.t));
  assert.deepEqual(strong.states, ['kast', 'trott', 'kast', 'trott', 'kast', 'trott', 'final', 'kasta', 'flyger', 'ut', 'slut']);
  const shy = play(5, 4); assert.ok(shy.f.won, 'bollen flyger även om man står still'); assert.ok(shy.t < strong.t + 5);
  const slow = play(5, 0.9, eager); assert.ok(slow.f.won, 'fem rörelser på fem sekunder räcker'); const none = play(5, 0); assert.equal(none.f.won, false); assert.equal(none.f.round, c.maxRounds); assert.ok(!none.states.includes('final')); assert.equal(none.states.at(-1), 'slut');
  assert.equal(play(10, 4).rows, c.bars * (c.attacks + c.moreAttacks)); for (const w of Object.keys(ATTACKS)) { const p = play(60, 4, eager, w); assert.ok(p.rows <= c.bars * c.maxAttacks && p.t < 62, w + ' ' + p.t); } const f = new Fight(5); assert.equal(f.hit(), false, 'bara när den är trött');
  // Löpningen ger ungefär en träff per steg
  const r = new RunMeter(); let hits = 0; for (let t = 0; t < c.window; t += 1 / 11) if (r.add(figure({ scale: 0.6, knee: wave2(t), lift: 0.05 }), 1 / 11)) hits++; assert.ok(hits >= c.hits, String(hits));
});

test('bossarnas anfall: egna för varje boss, alltid en fri fil ett steg bort, och lagom tid emellan', () => {
  const c = CONFIG.boss, seen = {}, m = modeFrom('fjall');
  for (const w of Object.keys(CONFIG.miljo)) {
    const all = new Set(); assert.ok(ATTACKS[w], w); assert.deepEqual([...new Set(Object.values(ATTACKS[w]).map(a => a.type))].sort(), ['block', 'high', 'low'], w + ' använder alla tre rörelserna');
    for (const k of Object.keys(ATTACKS[w])) { assert.match(k, /^[a-zA-Z]{1,20}$/, 'servern tar emot namnet'); assert.ok(!seen[k], k + ' finns bara hos en boss'); seen[k] = w; }
    for (let n = 0; n < 400; n++) for (const phase of [0, 1, 2]) {
      const f = new Fight(5 + 5 * (n % 6), w), d = m.at((f.level - 1) * CONFIG.climb.levelTime); f.hp = f.full - phase * c.hits; assert.equal(f.phase, phase); f.lane = n % 3; f.go('kast'); assert.equal(f.left, f.attacks); let low = 0;
      while (f.left) { const at = f.lane, a = f.launch(), gap = f.gap(a, d); all.add(a.kind); low = a.type === 'low' ? low + 1 : 0; assert.ok(low <= 6);
        if (a.type === 'block') { assert.ok(a.blocked.length === a.wide && [0, 1, 2].some(l => !a.blocked.includes(l) && Math.abs(l - at) <= 1), `${w} ${at} ${a.blocked}`); assert.ok(!a.blocked.includes(f.lane)); } else assert.deepEqual(a.blocked, []);
        assert.ok(gap >= (a.tight ? c.tight : c.minGap) && gap >= 1.15 && gap <= 3.4, String(gap)); if (a.type === 'block' || f.plan[0]?.type === 'block') assert.ok(gap >= c.tightLane); if (a.roll) assert.ok(gap >= 3); }
    }
    assert.deepEqual([...all].sort(), Object.keys(ATTACKS[w]).sort(), 'alla anfall används');
    assert.ok(attacks(w, 0, 3).some(a => a.type === 'low') || attacks(w, 0, 6).some(a => a.type === 'low'));
  }
});

test('jakten: en rörelse i sekunden räcker, den som står still blir tagen', () => {
  const c = CONFIG.chase, play = perSec => { const f = new Chase(2, 'lavin'); let t = 0, owed = 0, e; const states = []; assert.equal(f.step(), false, 'bara när man ska springa'); assert.equal(f.update(1, false), null, 'väntar på de sista hindren');
    while (t < 60) { t += 0.05; e = f.update(0.05, true); if (e) states.push(e); if (f.running) { owed += perSec * 0.05; while (owed >= 1) { owed--; f.step(); } assert.ok(f.lead >= 0 && f.lead <= 1); } if (e === 'slut') break; } return { f, t, states }; };
  for (const [rate, won] of [[4, true], [1, true], [0.8, true], [0.3, false], [0, false]]) { const p = play(rate); assert.equal(p.f.won, won, String(rate)); assert.equal(p.f.caught, rate === 0, 'tagen: ' + rate); assert.deepEqual(p.states, ['in', 'spring', 'ut', 'slut']); assert.ok(p.t < 20); }
  // Med högsta hettan och bara en räknad rörelse i sekunden kan man förlora, men aldrig bli tagen
  { const f = new Chase(2, 'sten', c.heat.max); let owed = 0; while (f.update(0.05, true) !== 'slut') if (f.running && (owed += 0.05) >= 1) { owed = 0; f.step(); } assert.deepEqual([f.won, f.caught], [false, false]); }
  // Hettan söker sig till en nivå som passar farten: raska barn får det spännande, lugna får det lätt
  const settle = perSec => { let heat = 0; const leads = []; for (let i = 0; i < 14; i++) { const f = new Chase(2, 'sten', heat); let owed = 0; while (f.update(0.05, true) !== 'slut') if (f.running) { owed += perSec * 0.05; while (owed >= 1) { owed--; f.step(); } } heat = f.nextHeat; leads.push(f.lead); assert.ok(heat >= 0 && heat <= c.heat.max); } return { heat, lead: leads.at(-1), wins: leads.filter(l => l >= c.safe).length }; };
  const slow = settle(1), fast = settle(3.3); assert.ok(slow.heat <= 1 && slow.wins >= 10, JSON.stringify(slow)); assert.ok(fast.heat >= 3 && fast.lead < 0.75 && fast.wins >= 12, JSON.stringify(fast));
  for (const [n, m] of Object.entries(CONFIG.miljo)) { assert.ok(m.chase.length >= 2, n); for (const k of m.chase) assert.ok(c.names[k], k); }
});

test('normalläget rättas när barnet har flyttat sig efter kalibreringen', () => {
  const run = (off, plan) => { const r = new PoseReader(); r.setBase({ x: 0.5, y: 0.35, hipY: 0.55, body: 0.6, hips: true, feet: true, aspect: 4 / 3 }); const out = []; let t = 0;
    for (const [sec, fn] of plan) for (let s = 0; s < sec; s += 1 / 14, t += 1 / 14) { const h = off + fn(s); const m = { x: 0.5, y: 0.35 - h * 0.6, hipY: 0.55 - h * 0.6, body: 0.6, hips: true, feet: true, aspect: 4 / 3 }; const x = r.update(m, t, 1 / 14); out.push({ t, ...x }); } return { r, out }; };
  const still = () => 0, hop = s => Math.max(0, 0.2 * Math.sin(s * 7)), n = o => o.filter(x => x.jumped).length;
  for (const off of [-0.14, 0.16, -0.2, 0.285]) { const { r, out } = run(off, [[2.5, still], [0.45, hop], [0.6, still]]); assert.ok(Math.abs(r.rise) < 0.03, `${off}: ${r.rise}`); assert.equal(n(out.filter(x => x.t > 2.4)), 1, 'hoppet räknas'); assert.equal(r.rebased, 1); }
  const deep = run(0, [[2, still], [2.5, () => -0.4], [0.5, still]]); assert.ok(deep.out.filter(x => x.t > 2.3 && x.t < 4.4).every(x => x.ducking), 'djup duckning hålls'); assert.equal(deep.r.rebased, 0); assert.equal(n(deep.out), 0);
});

test('händelserna: alltid en på nivå 2, aldrig på bossnivån, aldrig samma tre gånger i rad', () => {
  const both = ['jakt', 'bonus'], seen = new Set(), firsts = { jakt: 0, bonus: 0 }; let calm = 0, all = 0;
  for (let i = 0; i < 2000; i++) {
    const e = new Events(both, true, 'jakt'), l = Array.from({ length: 24 }, (_, k) => e.at(k + 1)); assert.equal(l[0], null); assert.ok(l[1]); firsts[l[1]]++; seen.add(l.slice(1, 4).join());
    for (const k of [5, 10, 15, 20]) assert.equal(l[k - 1], null); assert.ok(l[2] || l[3], 'minst en till före bossen');
    const real = l.filter((_, k) => k > 0 && (k + 1) % 5); real.forEach((w, k) => { all++; if (!w) calm++; assert.ok(!(w && w === real[k - 1] && w === real[k - 2])); assert.ok(!(w === null && real[k - 1] === null)); });
  }
  assert.ok(seen.size >= 8, String(seen.size)); assert.ok(firsts.bonus > firsts.jakt && firsts.jakt > 400, JSON.stringify(firsts)); assert.ok(calm / all > 0.15 && calm / all < 0.35, String(calm / all));
  const one = new Events(['jakt'], false), o = Array.from({ length: 12 }, (_, k) => one.at(k + 1)); assert.ok(o[1] === 'jakt' && o.filter(Boolean).length >= 5 && !o.includes('bonus')); assert.ok(new Events([]).at(2) === null);
});

test('bonusbanan: går alltid att samla, och alla får skatten på slutet', () => {
  const c = CONFIG.bonus;
  for (let i = 0; i < 1000; i++) {
    const lane = i % 3, p = bonusPlan(lane, i % 2 === 0); assert.equal(p.groups[0].lane, lane); assert.ok(p.length > 11 && p.length < 18, String(p.length)); let at = lane, end = -9;
    for (const g of p.groups) { assert.ok(Math.abs(g.lane - at) <= 1 && g.lane >= 0 && g.lane <= 2); assert.ok(g.t - end >= c.turn - 1e-9 || end < 0); at = g.lane; end = g.items.at(-1).t; }
    const t = p.groups.map(g => g.type); assert.equal(t.at(-1), 'skatt'); assert.equal(t.filter(x => x === 'hopp').length, 2); assert.equal(t.filter(x => x === 'hand').length, 2);
    assert.equal(p.groups.flatMap(g => g.items).filter(x => x.kind === 'hjarta').length, i % 2 === 0 ? 1 : 0);
  }
  const b = new Bonus(2), said = []; assert.equal(b.update(1, false), null); let t = 0; for (; t < 40; t += 0.05) { const e = b.update(0.05, true); if (e) said.push(e); if (e === 'in') b.fill(bonusPlan(1, true)); if (e === 'slut') break; }
  assert.deepEqual(said, ['in', 'samla', 'ut', 'slut']); assert.ok(t < 23); b.items.filter(x => x.free).forEach(x => b.take(x)); assert.equal(b.got, 14); assert.ok(b.share > 0.2 && b.share < 0.5);
  for (const [n, m] of Object.entries(CONFIG.miljo)) assert.ok(m.bonus && m.themes.includes(m.glow), n);
});

test('den som sitter hukad länge flyttar inte normalläget', () => {
  // Fötterna står kvar: kroppen blir kortare i bild, ryggen nästan lika lång
  const sit = h => { const d = Math.max(0, -h), y = 0.35 - Math.max(0, h) * 0.5 + d * 0.5; return { x: 0.5, y, hipY: y + 0.18 * (1 - 0.3 * d), body: 0.5 * (1 - d), hips: true, feet: true, aspect: 4 / 3 }; };
  for (const long of [3, 5, 7]) for (const deep of [-0.45, -0.65]) {
    const r = new PoseReader(); r.setBase(sit(0)); r.setLimits({ jump: 0.09, duck: 0.18 }); let t = 0; const run = (sec, f) => { const out = []; for (let s = 0; s < sec; s += 1 / 12, t += 1 / 12) out.push(r.update(sit(f(s)), t, 1 / 12)); return out; };
    run(2, () => 0); assert.ok(run(long, () => deep).slice(2).every(x => x.ducking), `${long} s`); const up = run(1, () => 0); assert.ok(!up.some(x => x.jumped), 'att resa sig är inget hopp'); assert.ok(Math.abs(r.rise) < 0.05, String(r.rise));
    assert.equal(run(0.6, s => 0.25 * Math.sin(s / 0.6 * Math.PI)).filter(x => x.jumped).length, 1); assert.deepEqual(r.moved, { nara: 0, lagt: 0, hogt: 0 });
  }
  // Är normalläget ändå för lågt rättas det på drygt en sekund
  const r = new PoseReader(); r.setBase({ ...sit(-0.6) }); let t = 0; for (; t < 1.6; t += 1 / 12) r.update(sit(0), t, 1 / 12); assert.ok(Math.abs(r.rise) < 0.06, String(r.rise));
});

/* Ett barn framför kameran. s är hur nära det står (1 = som vid kalibreringen). Kameran sitter högre än axlarna, så axlarna hamnar lägre i bild närmare. */
const child = (s, h = 0, x = 0.5) => { const body = 0.42 * s, y = 0.2 + 0.2 * s - h * body, feet = 0.2 + 0.2 * s + body < 1; return { x, y, hipY: y + body * 0.4, body, hips: y + body * 0.4 < 1.02, feet, aspect: 4 / 3 }; };
const playChild = (r, sec, near, move, t0 = 0) => { const out = []; for (let s = 0; s < sec; s += 1 / 12) out.push({ t: s, close: false, ...r.update(child(near(s), move(s)), t0 + s, 1 / 12), close: r.close }); return out; };
test('barnet går närmare skärmen och rör sig hela tiden, men hopp och duckningar räknas ändå', () => {
  for (const to of [1.3, 1.6, 2]) {
    const r = new PoseReader(), b = child(1); r.setBase(b);
    const hop = s => Math.max(0, 0.2 * Math.sin(((s % 2.4) - 0.2) * 7)) * (s % 2.4 < 0.65 && s % 2.4 > 0.2 ? 1 : 0), near = s => 1 + (to - 1) * Math.min(1, s / 1.5);
    const out = playChild(r, 24, near, hop), late = out.filter(x => x.t > 8);
    assert.ok(late.filter(x => x.jumped).length >= 5, `${to}: ${late.filter(x => x.jumped).length} hopp`); assert.ok(late.filter(x => x.ducking).length < late.length * 0.1, `${to}: duckar hela tiden`);
    const duck = playChild(r, 3, () => to, s => (s > 1 && s < 1.7 ? -0.35 : 0), 24); assert.ok(duck.some(x => x.ducking) && !duck.at(-1).ducking, `${to}: duckningen räknas`);
  }
});
test('för nära skärmen märks, men inte på rätt plats', () => {
  const r = new PoseReader(); r.setBase(child(1)); assert.ok(!playChild(r, 6, () => 1, () => 0).some(x => x.close)); assert.ok(playChild(r, 6, () => 2, () => 0, 6).at(-1).close);
  assert.ok(!playChild(r, 4, () => 1, () => 0, 12).at(-1).close, 'tyst igen när barnet har backat');
});
test('3-2-1 mäter om normalläget när någon har flyttat sig eller bytt plats', () => {
  const fill = f => { const s = new Settle(); for (let t = 0; t < 3; t += 1 / 12) s.add(f(t), t); return s.base(); };
  assert.ok(Math.abs(fill(() => child(1.5)).y - child(1.5).y) < 1e-9); assert.equal(fill(t => child(1, 0.2 * Math.sin(t * 9))), null, 'hoppar runt'); assert.equal(fill(() => child(1, 0, 0.9)), null, 'för långt åt sidan'); assert.equal(new Settle().base(), null);
});
test('3-2-1 godtar aldrig en feltolkad kropp, och hoppen räknas efteråt', () => {
  const wrong = { ...child(1), y: 0.5, hipY: 0.43, body: -0.175, feet: false }, s = new Settle(); for (let t = 0; t < 3; t += 1 / 8) s.add(wrong, t); assert.equal(s.base(), null, 'höfterna ovanför axlarna');
  const tiny = new Settle(); for (let t = 0; t < 3; t += 1 / 8) tiny.add({ ...child(1), body: 0.05 }, t); assert.equal(tiny.base(), null, 'orimligt liten');
  // Feltolkade bilder mitt i spelet får inte heller göra kroppslängden negativ
  const r = new PoseReader(); r.setBase(child(1)); let t = 0; for (; t < 20; t += 1 / 8) { r.update(t % 5 < 2.5 ? wrong : child(1.3), t, 1 / 8); assert.ok(r.base.body > 0.1 && r.base.body < 3, `${t}: ${r.base.body}`); }
  playChild(r, 12, () => 1, () => 0, t); r.zero(); playChild(r, 4, () => 1, s => (s % 2 < 0.5 ? 0.25 * Math.sin(s % 2 / 0.5 * Math.PI) : 0), t + 12); assert.equal(r.jumps, 2);
});
/* Långsam spårning. fn(sekunder) = kroppens läge, start = när rörelsen börjar, seen = så känns den igen. Svarar med sekunder i genomsnitt från att den börjar, null om någon missas. */
test('feltolkade bilder mitt i rundan krymper aldrig kroppen, och hoppen räknas efteråt', () => {
  const at = o => ({ x: 0.5, y: 0.3, hipY: 0.54, hips: true, feet: false, aspect: 4 / 3, body: 0.6, ...o });
  for (const bad of [{ y: 0.1, hipY: 0.12, body: 0.05 }, { y: 0.75, hipY: 0.77, body: 0.05 }, { y: 0.75, hipY: 0.7, body: -0.12 }]) {
    const r = new PoseReader(); let t = 0; r.setBase(at()); r.setLimits({ jump: 0.08, duck: 0.18, lane: 0.26 });
    const play = (sec, o) => { for (const end = t + sec; t < end; t += 1 / 8) r.update(at(o), t, 1 / 8); };
    for (let i = 0; i < 4; i++) { play(4); play(12, bad); assert.ok(r.base.body > 0.55, `kroppen blev ${r.base.body}`); }
    play(3); const before = r.jumps; play(0.3, { y: 0.21, hipY: 0.45 }); play(0.5); assert.equal(r.jumps, before + 1);
  }
});

const slowly = (fps, fn, start, seen, n = 200) => { let sum = 0; for (let i = 0; i < n; i++) { const r = calibrated(1); r.setLimits({ jump: 0.08, duck: 0.18, lane: 0.15 }); let at = null; for (let t = i / n / fps; t < start + 2 && at === null; t += 1 / fps) if (seen(r.update(person({ noise: 0.003, ...fn(t) }), 10 + t, 1 / fps)) && t > start) at = t; if (at === null) return null; sum += at - start; } return sum / n; };
test('långsam spårning: rörelserna känns igen på första möjliga bild', () => {
  const at = f => [slowly(f, hop(0.2, 0.8), 1, e => e.jumped), slowly(f, t => ({ down: t < 1 ? 0 : Math.min(0.3, t - 1) }), 1, e => e.ducking), slowly(f, t => ({ x: t < 1 ? 0 : Math.min(0.38, 0.95 * (t - 1)) }), 1, e => e.lane === 2)], [jump, duck, step] = at(7.5);
  assert.ok(jump < 0.105, `hopp ${jump}`); assert.ok(duck < 0.27, `duckning ${duck}`); assert.ok(step < 0.19, `kliv ${step}`);
});
test('långsam spårning: varken gungningar, svikt eller resning blir något annat än de är', () => {
  for (const fps of [5, 6, 7.5, 9.5]) for (let i = 0; i < 40; i++) {
    const go = (fn, limits) => { const r = calibrated(1); r.setLimits({ jump: 0.08, duck: 0.18, lane: 0.15, ...limits }); let lanes = 0; for (let t = i / 40 / fps; t < 6; t += 1 / fps) lanes += r.update(person({ noise: 0.003, ...fn(t) }), 10 + t, 1 / fps).laneChanged; return { r, lanes }; };
    assert.equal(go(t => ({ x: 0.1 * Math.sin(t * 5) })).lanes, 0, `${fps}: gungar`); assert.equal(go(t => ({ x: t > 1 ? Math.min(0.1, (t - 1) * 0.3) : 0 })).lanes, 0, `${fps}: ett litet steg`);
    const h = go(hop(0.2, 2), { duck: 0.09 }).r; assert.equal(h.ducks, 0, `${fps}: svikten före hoppet`); assert.equal(h.jumps, 1);
    const u = go(t => ({ down: t < 1 ? 0 : t < 1.2 ? (t - 1) * 1.5 : t < 1.8 ? 0.3 : Math.max(0, 0.3 - (t - 1.8) * 2.2) })).r; assert.equal(u.jumps, 0, `${fps}: resning`); assert.equal(u.ducks, 1);
    assert.equal(go(t => ({ x: t < 1 ? 0 : t < 1.4 ? (t - 1) * 0.95 : t < 3 ? 0.38 : t < 3.4 ? 0.38 - (t - 3) * 0.95 : 0 })).lanes, 2, `${fps}: ut och tillbaka till mitten`);
  }
});
test('långsam spårning: klivet förutses aldrig bort från pilen, och aldrig med täta bilder', () => {
  const go = (fps, want) => { const r = calibrated(1); r.setLimits({ jump: 0.08, duck: 0.18, lane: 0.15 }); for (let i = 0; i < 60; i++) { r.want = null; for (let t = i / 60 / fps; t < 3; t += 1 / fps) { r.want = t > 1 ? want : null; r.update(person({ noise: 0.003, x: t < 1 ? 0 : t < 1.4 ? (t - 1) * 0.95 : t < 2 ? 0.38 : 0 }), 10 + i * 4 + t, 1 / fps); } } return r.earlySteps; };
  assert.ok(go(7.5, null) > 0); assert.ok(go(7.5, 2) > 0); assert.equal(go(7.5, 0), 0, 'pilen visar åt andra hållet'); assert.equal(go(7.5, 1), 0, 'pilen säger stå kvar'); assert.equal(go(20, 2), 0);
});
test('loggens räknare överlever en ommätning mitt i rundan, men räknar inget medan den står still', () => {
  const r = calibrated(1); run(r, 2, hop(0.2), 1); assert.equal(r.jumps, 1); r.setBase(r.base, r.home); assert.equal(r.jumps, 1, 'efter 3-2-1');
  r.idle = true; const o = run(r, 2, hop(0.2), 1); assert.equal(o.jumps.length, 1, 'rörelsen känns igen'); assert.equal(r.jumps, 1, 'men räknas inte'); r.idle = false; r.zero(); assert.deepEqual([r.jumps, r.ducks, r.rebased, r.moved], [0, 0, 0, { nara: 0, lagt: 0, hogt: 0 }]);
});
test('den längsta tunneln flyttar inte normalläget', () => {
  const r = new PoseReader(); r.setBase(child(1)); playChild(r, 2, () => 1, () => 0); const y = r.base.y, held = playChild(r, 2.4, () => 1, s => -0.4 - 0.03 * Math.sin(s * 9), 2); assert.ok(held.slice(3).every(x => x.ducking)); assert.ok(Math.abs(r.base.y - y) < 0.01);
});
test('gamla, för höga gränser sänks', () => { const r = new PoseReader(); r.setLimits({ jump: 0.135, duck: 0.22, lane: 0.178 }); assert.deepEqual(r.limits, { jump: 0.08, duck: 0.18, lane: 0.178 }); });
test('fallande hinder: skuggan syns i god tid och saken ligger still innan den når figuren', () => {
  const c = CONFIG.falling;
  for (const cue of [2.4, c.cueMin]) for (const order of [0, 1]) {
    assert.equal(fall(cue + c.early + 0.01, cue, order).shadow, 0); assert.ok(fall(cue, cue, order).shadow > 0.1, 'skuggan syns när signalen kommer'); assert.ok(!fall(cue, cue, order).falling);
    let last = 0, high = c.height; for (let eta = 3.5; eta > 0; eta -= 0.02) { const f = fall(eta, cue, order); assert.ok(f.shadow >= last && f.y <= high + 1e-9); last = f.shadow; high = f.y; }
    const near = fall(c.landMin - 0.01, cue, order); assert.ok(near.down && near.shadow === 1 && near.y === 0); const land = Math.max(c.landMin, cue * c.land) + order * c.apart; assert.ok(cue + c.early - land >= 1, 'minst en sekund från skugga till nedslag');
  }
});
test('hindren introduceras lite i taget', () => {
  const kinds = { a: {}, b: {}, c: {}, d: {}, rull: { roll: true }, dike: { flat: true }, valv: { tunnel: true }, glid: { move: 'glid' }, upp: { move: 'upp' }, ner: { move: 'faller' } }, on = level => introduced(Object.keys(kinds), kinds, level).join(' ');
  assert.equal(on(1), 'a b'); assert.equal(on(2), 'a b c rull valv'); assert.equal(on(3), 'a b c rull valv ner'); assert.equal(on(4), 'a b c d rull dike valv glid ner'); assert.equal(on(5), Object.keys(kinds).join(' ')); assert.equal(on(Infinity), on(5));
});
test('ett vanligt kliv från en yttre fil stannar i mitten', () => {
  const go = (...stops) => t => ({ x: stops.reduce((x, [at, to], i) => { const from = i ? stops[i - 1][1] : 0, k = Math.min(1, Math.max(0, (t - at) / 0.5)); return k > 0 ? from + (to - from) * k : x; }, 0) });
  for (const side of [-1, 1]) {
    const out = side < 0 ? 0 : 2, lanes = (seconds, ...stops) => run(calibrated(1, { lane: 0.12 }), seconds, go(...stops), 1).lanes;
    assert.deepEqual(lanes(3.1, [0.5, side * 0.21], [2, -side * 0.21]), [out, 1], 'förbi mitten med ett vanligt kliv'); assert.deepEqual(lanes(5, [0.5, side * 0.21], [2, -side * 0.21]), [out, 1, 2 - out], 'den som står kvar byter till slut');
    assert.deepEqual(lanes(3.4, [0.5, side * 0.21], [1.5, 0], [2.6, -side * 0.21]), [out, 1, 2 - out], 'stannar i mitten och kliver vidare direkt');
    assert.deepEqual(lanes(3.1, [0.5, side * 0.3], [2, -side * 0.45]), [out, 1, 2 - out], 'ett riktigt långt kliv'); assert.deepEqual(lanes(2, [0.5, side * 0.21]), [out], 'från mitten räcker ett kort kliv');
  }
});
test('pilen hjälper till när ett kliv hamnar mitt på gränsen', () => {
  const lanes = (want, from, to) => { const r = calibrated(1, { lane: 0.15 }); r.reset(); const seen = []; for (let i = 0; i < 2.4 * FPS; i++) { const t = i / FPS, k = Math.min(1, Math.max(0, (t - 1.4) / 0.4)); r.want = t > 1.2 ? want : null; const e = r.update(person({ x: from + (to - from) * k, noise: 0.002 }), 10 + t, 1 / FPS); if (seen.at(-1) !== e.lane) seen.push(e.lane); } return seen; };
  assert.deepEqual(lanes(1, -0.4, -0.15), [1, 0, 1].slice(lanes(1, -0.4, -0.15)[0] === 0 ? 1 : 0), 'in mot mitten'); assert.equal(lanes(null, -0.4, -0.15).at(-1), 0, 'utan pil händer inget');
  assert.equal(lanes(0, 0.1, -0.15).at(-1), 0, 'ut åt sidan'); assert.equal(lanes(0, -0.15, -0.15).at(-1), 1, 'den som står still flyttas inte');
  assert.equal(lanes(2, -0.25, 0.25).at(-1), 2, 'förbi mitten när pilen pekar dit'); assert.equal(lanes(1, -0.25, 0.25).at(-1), 1, 'men inte annars');
});

/* ---------- Barn gör inte som man tänkt sig ---------- */
test('ett syskon ställer sig framför och går igen: spelarens eget läge gäller direkt', () => {
  const me = { x: 0.5, y: 0.35, hipY: 0.55, hips: true, feet: true, aspect: 4 / 3, body: 0.5 }, big = { ...me, y: 0.2, hipY: 0.56, body: 0.9, feet: false }, F = 8.5;
  for (const sec of [3, 6, 12]) {
    const r = new PoseReader(); r.setLimits({ jump: 0.08, duck: 0.18, lane: 0.15 }); r.setBase({ ...me }); let t = 0;
    const play = (time, m) => { for (const end = t + time; t < end; t += 1 / F) r.update(m, t, 1 / F); };
    play(5, me); play(sec, big); assert.ok(r.base.body > 0.7, 'syskonet har tagit över'); play(0.8, me);
    assert.ok(Math.abs(r.base.body - 0.5) < 0.02 && Math.abs(r.rise) < 0.02, `efter ${sec} s: kropp ${r.base.body}, höjd ${r.rise}`); assert.equal(r.returned, 1);
    const n = r.jumps; play(0.3, { ...me, y: 0.27, hipY: 0.47 }); assert.equal(r.jumps, n + 1, 'nästa hopp räknas');
  }
});
test('den som går närmare och duckar länge hamnar inte i sitt gamla läge', () => {
  const at = (s, d = 0) => { const body = 0.42 * s, y = 0.2 + 0.2 * s + d * body; return { x: 0.5, y, hipY: y + body * 0.4, body: body * (1 - d), hips: true, feet: true, aspect: 4 / 3 }; };
  const r = new PoseReader(); r.setBase(at(1)); let t = 0; const play = (time, m) => { let ducked = false; for (const end = t + time; t < end; t += 1 / 8.5) ducked = r.update(m, t, 1 / 8.5).ducking || ducked; return ducked; };
  play(2, at(1)); play(6, at(1.4)); assert.ok(r.base.body > 0.55); for (const d of [0.2, 0.3, 0.4]) { assert.ok(play(1.2, at(1.4, d)), `duckningen ${d} räknas`); play(1.5, at(1.4)); } assert.equal(r.returned, 0);
});
test('är du kvar: frågar bara den som missar utan att röra sig, och ger tillbaka hjärtana', () => {
  const s = new Still(), c = CONFIG.still; assert.equal(s.miss(5, 1), null, 'utan kamera vet vi inget');
  s.see(1, 1, 0); assert.equal(s.miss(3, 1), null, 'en miss räcker inte'); assert.equal(s.miss(c.seconds - 1, 1), null, 'för kort tid'); s.see(1.02, 0.99, 8); assert.equal(s.miss(9, 0), 2); assert.equal(s.miss(10, 1), null, 'börjar om efter frågan');
  for (const [x, y, busy] of [[1.2, 1, false], [1, 0.9, false], [1, 1, true]]) { const q = new Still(); q.see(1, 1, 0); q.miss(5, 1); q.see(x, y, 6, busy); assert.equal(q.miss(12, 1), null, 'den som försöker får fortsätta'); }
});
