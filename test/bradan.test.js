/* Skateboarden: ett ben, lutningen, balansen, manualen och ramperna. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../public/js/config.js';
import { measure, OneLeg, PoseReader, PowerReader } from '../public/js/reader.js';
import { arc, Balance, Manual, railHeight, slope, Spots } from '../public/js/bradan/regler.js';

let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;           // samma slump varje gång
/* Kropp framför kameran. up = [vänster, höger] fot lyft, knees = samma för knäna, lean = axlarna åt höger, all i kroppslängder. hide = foten som inte syns. */
function body({ scale = 1, up = [0, 0], knees = up, lean = 0, x = 0, arms = 'ner', hide = null, feet = true, rise = 0 } = {}) {
  const H = 0.55 * scale, a = 4 / 3, r = () => (rnd() - 0.5) * 0.008 * H, p = (dx, y, v = 0.95) => ({ x: 0.5 - (x * H) / a + dx * H / a + r(), y: 0.35 + (y - rise) * H + r(), visibility: v }), l = Array.from({ length: 33 }, () => p(-lean, -0.2));
  const w = { ner: [0.2, 0.4], flyga: [0.45, 0.02], aka: [0.07, -0.27] }[arms];
  Object.assign(l, { 7: p(0.06 - lean, -0.22), 8: p(-0.06 - lean, -0.22), 11: p(0.13 - lean, 0), 12: p(-0.13 - lean, 0), 15: p(w[0] - lean, w[1]), 16: p(-w[0] - lean, w[1]), 23: p(0.08, 0.38), 24: p(-0.08, 0.38),
    25: p(0.08, 0.68 - knees[0]), 26: p(-0.08, 0.68 - knees[1]), 27: p(0.08, 1 - up[0], feet && hide !== 0 ? 0.95 : 0.1), 28: p(-0.08, 1 - up[1], feet && hide !== 1 ? 0.95 : 0.1) });
  return measure(l, a);
}
const DT = 1 / 24, right = [0, 0.16], left = [0.16, 0];

test('ett ben: räknas efter en kort stund, åt båda hållen och på alla avstånd', () => {
  for (const scale of [1, 0.75, 0.5]) for (const [pose, side] of [[{ up: right }, 1], [{ up: left }, -1], [{ up: [0, 0.3], knees: [0, 0.28] }, 1], [{ up: [0, 0.25], knees: [0, 0.01], hide: 1 }, 1], [{ up: left, feet: false }, -1]]) {
    const o = new OneLeg(); let at = null; for (let t = 0; t < 2; t += DT) if (o.add(body({ scale, ...pose }), DT) && at === null) at = t;
    assert.ok(at !== null && at > 0.3 && at < 0.7, `${scale} ${JSON.stringify(pose)}: ${at}`); assert.equal(o.side, side);
  }
});

test('ett ben: foten får nudda golvet, men inte stå kvar där', () => {
  const o = new OneLeg(), go = (pose, sec) => { let on; for (let t = 0; t < sec; t += DT) on = o.add(body(pose), DT); return on; };
  assert.ok(go({ up: right }, 1)); assert.ok(go({}, 0.35), 'en kort nudd'); assert.ok(go({ up: [0, 0.07], knees: [0, 0.045] }, 2), 'benet får sjunka när man blir trött'); assert.ok(go({ up: left }, 1), 'byta ben går bra'); assert.equal(go({}, 0.8), false);
});

test('ett ben: varken löpning, kliv, hopp eller att stå still räknas', () => {
  const never = (name, fn, sec = 12) => { const o = new OneLeg(); for (let t = 0; t < sec; t += DT) assert.equal(o.add(body(fn(t)), DT), false, `${name} vid ${t.toFixed(2)} s`); };
  never('stå still', () => ({})); never('spring', t => { const k = Math.sin(t * 9); return { up: [Math.max(0, k) * 0.2, Math.max(0, -k) * 0.2] }; }); never('långsam marsch', t => { const k = Math.sin(t * 7); return { up: [Math.max(0, k) * 0.2, Math.max(0, -k) * 0.2] }; });
  never('kliv', t => ({ up: t % 2 < 0.3 ? right : [0, 0], x: t % 4 < 2 ? 0.3 : 0 })); never('hopp', t => ({ rise: Math.max(0, 0.2 * Math.sin(t * 6)) })); never('vikten på ena benet', () => ({ up: [0, 0.03], knees: [0, 0.04] }));
});

test('manualen startar av ett ben, även med armarna ut, och händerna på huvudet gör det inte', () => {
  const go = (fn, balance = true, sec = 3) => { const r = new PowerReader(); for (let t = 0; t < sec; t += DT) { const f = r.update(body(fn(t)), DT, false, balance); if (f) return f; } return null; };
  assert.equal(go(() => ({ up: right })), 'aka'); assert.equal(go(() => ({ up: left, arms: 'flyga' })), 'aka', 'som en lindansare'); assert.equal(go(() => ({ arms: 'aka' })), null); assert.equal(go(() => ({ arms: 'flyga' })), 'flyga');
  assert.equal(go(() => ({ arms: 'aka' }), false), 'aka', 'i de andra världarna är det händerna på huvudet'); assert.equal(go(() => ({ up: right }), false), null);
  for (let i = 0; i < 20; i++) assert.equal(go(t => { const k = Math.sin(t * 9 + i); return { up: [Math.max(0, k) * 0.2, Math.max(0, -k) * 0.2] }; }), 'snoboll', 'löpning är fortfarande den stora bollen');
  assert.equal(go(() => ({}), true, 10), null);
});

test('lutningen: axlarna räknas, men inte ett kliv åt sidan eller en kamera som står snett', () => {
  const run = (fn, sec = 1) => { const r = new PoseReader(); r.setBase({ x: 0.5, y: 0.35, hipY: 0.56, body: 0.55, hips: true, feet: true, aspect: 4 / 3 }); let t = 0; for (; t < 8; t += DT) r.update(body(fn(-1)), t, DT); for (let u = 0; u < sec; u += DT, t += DT) r.update(body(fn(u)), t, DT); return r.lean; };
  assert.ok(run(t => ({ lean: t < 0 ? 0 : 0.09 })) > 1); assert.ok(run(t => ({ lean: t < 0 ? 0 : -0.09 })) < -1); assert.ok(Math.abs(run(() => ({}))) < 0.4); assert.ok(Math.abs(run(t => ({ x: t < 0 ? 0 : 0.3 }))) < 0.4, 'kliv');
  assert.ok(Math.abs(run(() => ({ lean: 0.035 }))) < 0.4, 'sned kamera'); assert.ok(run(t => ({ lean: t < 0 ? 0.035 : 0.11 })) > 0.9);
});

test('kroppslängden ändras inte av att stå på ett ben', () => {
  const r = new PoseReader(); r.setBase({ x: 0.5, y: 0.35, hipY: 0.56, body: 0.55, hips: true, feet: true, aspect: 4 / 3 }); for (let t = 0; t < 12; t += DT) r.update(body({ up: [0, 0.3] }), t, DT); assert.ok(Math.abs(r.base.body - 0.55) < 0.03, r.base.body); assert.equal(r.jumps + r.ducks, 0);
});

test('räcket: den som lutar emot ramlar aldrig, den som inte gör något hinner ändå en bra bit', () => {
  for (const hard of [0, 0.5, 1]) for (const late of [0.3, 0.6, 0.9]) {
    const b = new Balance(hard, 1); let since = 0, want = 0; for (let t = 0; t < 30; t += 0.02) { if (b.want !== want) { want = b.want; since = 0; } since += 0.02; assert.notEqual(b.update(0.02, want && since > late ? want * 1.1 : 0), 'av', `${hard} ${late} ${t}`); assert.ok(Math.abs(b.tilt) <= 1); } assert.ok(b.saves >= 8, String(b.saves));
  }
  const fall = (hard, lean) => { const b = new Balance(hard); let t = 0; while (t < 20 && b.update(0.02, lean) !== 'av') t += 0.02; return t; };
  assert.ok(fall(0, 0) > 3.3 && fall(0, 0) < 4.5, fall(0, 0)); assert.ok(fall(1, 0) > 1.8); assert.ok(fall(0, 1) < 9, 'luta åt fel håll håller inte i längden');
});

test('manualen: poängen växer, foten avslutar och ingen balans är för lång', () => {
  const run = (up, dt = 0.02) => { const m = new Manual(), said = []; let r; do { r = m.update(dt, typeof up === 'function' ? up(m.t) : up); if (r.cheer) said.push(r.cheer); } while (!r.over); return { t: m.t, why: r.over, score: m.score, said }; };
  const best = run(true), short = run(t => t < 2.5), keys = run(null); assert.ok(Math.abs(best.t - CONFIG.tricks.manual.max) < 0.1); assert.deepEqual(best.said, [1, 2, 3]); assert.equal(short.why, 'fot'); assert.ok(short.t < 2.6 && short.score > 5 && short.score < best.score / 5); assert.ok(Math.abs(keys.t - CONFIG.tricks.manual.keys) < 0.1);
});

test('ramper och räcken turas om, och höjderna hänger ihop', () => {
  const s = new Spots(rnd); let last = '', t = 0, n = 0; assert.equal(s.due(1), false); for (; t < 600; t += 0.5) if (s.due(t)) { const k = s.take(t); assert.notEqual(k, last); last = k; n++; assert.ok(s.next - t >= CONFIG.tricks.every[0]); } assert.ok(n > 30 && n < 56, String(n));
  const r = CONFIG.tricks.ramp; assert.equal(slope(-1), 0); assert.equal(slope(99), r.height); assert.ok(slope(r.length / 2) < r.height / 2, 'svänger uppåt'); assert.equal(railHeight(0), 0); assert.equal(railHeight(50), CONFIG.tricks.rail.height);
  assert.equal(arc(0, { HEIGHT: 2, from: 1 }), 1); assert.equal(arc(1, { HEIGHT: 2, from: 1 }), 0); assert.ok(arc(0.5, { HEIGHT: 2, from: 1 }) === 2.5);
});
