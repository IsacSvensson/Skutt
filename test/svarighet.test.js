import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../public/js/config.js';
import { modeFrom, Planner } from '../public/js/rules.js';
import { Curve, learn } from '../public/js/svarighet.js';

const A = CONFIG.adaptive, C = CONFIG.climb, seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647, clampS = v => Math.min(1, Math.max(0, v));
const at = (list, share) => [...list].sort((x, y) => x - y)[Math.floor(share * list.length)];

/* Hur krävande ett hinder är, räknat baklänges ur det som spelaren faktiskt möter. Då syns det om någon ramp har tagit slut. */
const demand = (d, gap) => 1 + ((d.speed - C.speed.start) / C.speed.step + (Math.min(d.gap, gap) - C.gap.start) / C.gap.step + (d.cue - C.cue.start) / C.cue.step) / 3;
/* En påhittad spelare: vid svårigheten limit missas hälften, steep = hur tvärt det går, slips = missar som alltid händer. Löpning och scener är utan risk, precis som i spelet. */
function play(p, skill, R) {
  const mode = modeFrom('fjall'), curve = new Curve(skill), plan = new Planner(R); let t = 0, clock = 0, hearts = mode.hearts, row = 0, safe = 0, scene = 45, gift = 60 + R() * 200, was = null;
  const heal = () => { if (hearts < mode.hearts && t < A.goal) hearts++; }, wait = s => { for (let u = 0; u < s; u += 0.1) curve.update(0.1, t + u, hearts); t += s; };
  while (t < 3600) {
    if (t > scene) { wait(20 + R() * 15); scene = t + 35 + R() * 40; if (R() < 0.35) heal(); continue; }
    if (t > gift) { heal(); gift = t + 120 + R() * 160; }
    const d = mode.at(clock, curve.at(t)), r = plan.next(d), hard = demand(d, was ?? d.gap) + (r.then ? 1 : 0), miss = p.slips + (1 - p.slips) * clampS(1 / (1 + Math.exp((p.limit - hard) / p.steep)));
    was = r.gapAfter; const ok = R() >= miss; curve.judged(ok); if (ok) { if (++row >= d.heartEvery) { row = 0; heal(); } } else { row = 0; if (t > safe) { safe = t + d.guard; if (--hearts <= 0) break; } }
    wait(r.gapAfter); clock += r.gapAfter;
  }
  return { t, skill: learn(skill, curve, t, hearts <= 0) };
}
const PLAYERS = { 'litet barn': { limit: 0, steep: 1.5, slips: 0.03 }, barn: { limit: 4, steep: 1.5, slips: 0.03 }, 'stort barn': { limit: 9, steep: 2, slips: 0.02 }, vuxen: { limit: 13, steep: 2, slips: 0.01 } };

test('alla spelar ungefär 15 minuter, från små barn till vuxna', () => {
  const R = seeded(11);
  for (const [name, p] of Object.entries(PLAYERS)) {
    const rounds = Array.from({ length: 10 }, () => []);
    for (let n = 0; n < 150; n++) { let skill = null; for (const list of rounds) { const r = play({ ...p, limit: p.limit + R() - 0.5 }, skill, R); skill = r.skill; list.push(r.t / 60); } }
    const show = l => [0.1, 0.5, 0.9].map(q => at(l, q).toFixed(0)).join('/'); console.log(`   ${name}: minuter i runda 1, 2, 3 och 10 (de flesta mellan första och sista talet): ${[0, 1, 2, 9].map(i => show(rounds[i])).join('  ')}`);
    for (const l of rounds.slice(2)) { assert.ok(Math.abs(at(l, 0.5) - 15) <= 2, `${name}: ${show(l)}`); assert.ok(at(l, 0.1) >= (p.limit ? 9 : 3) && at(l, 0.9) <= 20, `${name}: ${show(l)}`); }
  }
});
test('den som blir bättre får det svårare, och tvärtom', () => {
  const R = seeded(5), last = (from, to) => { let skill = null, tops = []; for (let i = 0; i < 40; i++) { skill = play({ ...PLAYERS.barn, limit: i < 20 ? from : to }, skill, R).skill; tops.push(skill.top); } return [at(tops.slice(12, 20), 0.5), at(tops.slice(32), 0.5)]; };
  const [a, b] = last(3, 8); assert.ok(b > a + 3, `${a} ${b}`); const [c, d] = last(8, 3); assert.ok(d < c - 3, `${c} ${d}`);
});

test('kurvan når spelarens gräns vid målet och blir sedan snabbt svårare', () => {
  const c = new Curve({ top: 6, rounds: 4 }); assert.equal(c.at(0), 6 - A.rise); assert.equal(c.at(A.goal), 6); assert.equal(c.at(A.goal + 120), 6 + 2 * A.after);
  for (let t = 0; t < 1500; t += 10) assert.ok(c.at(t + 10) > c.at(t));
});
test('ett ensamt hjärta ger ett andrum som smyger sig på, men inte i slutspurten', () => {
  const c = new Curve({ top: 6, rounds: 4 }); let last = c.at(300); for (let i = 0; i < 100; i++) { c.update(0.05, 300, 1); assert.ok(Math.abs(c.at(300) - last) <= A.slide * 0.05 + 1e-9); last = c.at(300); }
  assert.ok(Math.abs(c.at(300) - (c.plan(300) - A.ease)) < 1e-9); for (let i = 0; i < 100; i++) c.update(0.05, 300, 2); assert.ok(Math.abs(c.at(300) - c.plan(300)) < 1e-9);
  for (let i = 0; i < 100; i++) c.update(0.05, A.goal + 1, 1); assert.ok(Math.abs(c.at(A.goal + 1) - c.plan(A.goal + 1)) < 1e-9);
});
test('bara den första rundan letar', () => { const a = new Curve(), b = new Curve({ top: 3, rounds: 1 }), was = [a.plan(60), b.plan(60)]; a.judged(false); b.judged(false); assert.ok(a.plan(60) < was[0]); assert.equal(b.plan(60), was[1]); });
test('den som slutar i förtid blir aldrig nedflyttad', () => {
  const old = { top: 6, rounds: 4 }; assert.equal(learn(old, new Curve(old), 200, false), old); assert.ok(learn(old, new Curve(old), A.goal + 200, false).top > 6);
  assert.ok(learn(old, new Curve(old), 200, true).top < 6); assert.equal(learn(null, new Curve(), 60, false), null, 'för kort för att säga något'); assert.equal(learn(null, new Curve(), 60, true).rounds, 1);
});
test('en enda konstig runda ändrar bara lite, och talet håller sig inom gränserna', () => {
  const old = { top: 6, rounds: 9 }; assert.ok(Math.abs(learn(old, new Curve(old), 5, true).top - 6) <= A.jump * A.weight + 0.01); let low = { top: A.range[0], rounds: 9 }; for (let i = 0; i < 9; i++) low = learn(low, new Curve(low), 1, true); assert.equal(low.top, A.range[0]);
});
test('banan går alltid att klara, hur lätt eller svår den än är', () => {
  const m = modeFrom('fjall'), R = seeded(3);
  for (const hard of [-20, A.range[0] - A.rise, 0, 1, 12, 24, 60]) { const p = new Planner(R); let lane = 1;
    for (let i = 0; i < 4000; i++) { const d = m.at(i % 1200, hard), r = p.next(d), free = [0, 1, 2].filter(l => !r.blocked.includes(l)); assert.ok(d.speed >= 5 && d.speed <= 20 && d.gap >= 1.2 && d.gap <= 5 && d.cue >= 1 && d.cue <= 3.5 && r.gapAfter >= 1, JSON.stringify(d));
      for (const k of ['twoLanes', 'combo', 'hold', 'mix']) assert.ok(d[k] >= 0 && d[k] <= 0.85); assert.ok(free.some(l => Math.abs(l - lane) <= 1)); if (r.type === 'block') lane = p.lane; if (r.star && !r.star.side) lane = r.star.lane; } }
});
test('nivån som syns är densamma för alla', () => { const m = modeFrom('fjall'); for (const t of [0, 29, 31, 400]) assert.equal(m.at(t, -5).level, m.at(t, 20).level); });
