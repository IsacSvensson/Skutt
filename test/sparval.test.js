import test from 'node:test';
import assert from 'node:assert/strict';
import { PACE, Pace, TRIAL, Trial, choose, doubtful, patience } from '../public/js/sparval.js';

/* Kör ett prov. world = { GPU: [ms, sekunder per bild], CPU: … }, sees(namn, n) = syns spelaren i svar nummer n */
function run(world, sees = () => true, names = ['GPU', 'CPU'], most = 600) {
  const t = new Trial(names); for (let n = 0; n < most; n++) { const u = t.use, [ms, frame] = world[u], res = t.add({ seen: sees(u, n), ms, frame }); if (res) return { ...res, n: n + 1 }; } return null;
}
const EVEN = { GPU: [45, 0.017], CPU: [126, 0.017] };

test('spårvalet: den snabbaste väljs, åt båda hållen', () => {
  assert.deepEqual(run(EVEN), { val: 'GPU', ms: { GPU: 45, CPU: 126 }, n: 2 * (TRIAL.warm + TRIAL.count) });
  assert.equal(run({ GPU: [130, 0.02], CPU: [40, 0.02] }).val, 'CPU'); assert.equal(run(EVEN, undefined, ['CPU', 'GPU']).val, 'GPU', 'ordningen spelar ingen roll');
});
test('spårvalet: bilden får inte hacka, men hackar den ändå gäller rörelserna', () => {
  assert.equal(run({ GPU: [45, 0.07], CPU: [80, 0.02] }).val, 'CPU'); assert.equal(run({ GPU: [45, 0.07], CPU: [80, 0.06] }).val, 'GPU');
  assert.equal(choose([{ name: 'GPU', ms: 45, frame: 0.03 }, { name: 'CPU', ms: 48, frame: 0.017 }]), 'CPU', 'lika snabba, då avgör bilden');
});
test('spårvalet: enstaka hack och de första svaren räknas inte', () => {
  const t = new Trial(['GPU', 'CPU']); let res = null, n = 0; while (!res) { const g = t.use === 'GPU', first = t.n < TRIAL.warm; res = t.add({ seen: true, ms: first ? 900 : g ? (n++ % 6 ? 45 : 400) : 126, frame: 0.017 }); } assert.deepEqual(res, { val: 'GPU', ms: { GPU: 45, CPU: 126 } });
});
test('spårvalet: ett grafikkort som inte ser spelaren väljs aldrig, i vilken ordning det än provas', () => {
  for (const names of [['GPU', 'CPU'], ['CPU', 'GPU']]) { const r = run(EVEN, u => u === 'CPU', names); assert.equal(r?.val, 'CPU', names.join()); assert.ok(r.n < 200); }
});
test('spårvalet: väntar tills någon står framför kameran, och börjar om när spelaren går ur bild', () => {
  assert.equal(run(EVEN, () => false), null); assert.equal(run(EVEN, (u, n) => n > 70).val, 'GPU');
  assert.equal(run(EVEN, (u, n) => n < 15 || n > 60).val, 'GPU', 'borta när processorn skulle provas'); assert.equal(run({ GPU: [126, 0.017], CPU: [45, 0.017] }, (u, n) => n < 15 || n > 60).val, 'CPU');
});
test('spårvalet: tvivlar bara när den andra troligen är bättre', () => {
  const ms = { GPU: 45, CPU: 126 }; assert.ok(!doubtful(ms, 'GPU', 60) && !doubtful(ms, 'GPU', 120) && doubtful(ms, 'GPU', 160)); assert.ok(!doubtful({ GPU: 100, CPU: 90 }, 'CPU', 110) && doubtful({ GPU: 100, CPU: 90 }, 'CPU', 130)); assert.ok(!doubtful({}, 'CPU', 999));
  assert.deepEqual([patience(null, 'GPU'), patience({}, 'CPU'), patience(ms, 'GPU'), patience(ms, 'CPU'), patience({ GPU: 20 }, 'GPU')].map(Math.round), [90, 90, 63, 90, 60]);
});

/* Spela sec sekunder. cost(gap) = ms per kamerabild när det går gap sekunder mellan bilderna */
function paced(cost, sec = 60, limit = 90, p = new Pace()) { for (let t = 0; t < sec; t += 1 / 60) { const c = cost(p.gap, t); p.add(1 / 60, c > limit, c); } return p; }
test('ritningen: saktas ned bara när spårningen är långsam, och bara så långt som behövs', () => {
  assert.equal(paced(() => 60).gap, 0); assert.equal(paced((g, t) => (t % 6 < 4 ? 130 : 60)).gap, 0, 'korta svackor räknas inte');
  const one = paced(g => (g ? 70 : 125)); assert.equal(one.gap, PACE.steps[1]); assert.deepEqual(one.log, [[30, 125, 70, 1]]);
  assert.equal(paced(g => [125, 100, 75][PACE.steps.indexOf(g)]).gap, PACE.steps[2]);
});
test('ritningen: 30 bilder i sekunden gäller så länge det är långsamt, men 20 bara om det hjälper', () => {
  const p = paced(() => 125, 200); assert.equal(p.gap, PACE.steps[1]); assert.deepEqual(p.log, [[30, 125, 125, 1], [20, 125, 125, 0]]);
  const half = paced(g => (g ? 100 : 125), 200); assert.equal(half.gap, PACE.steps[1], 'det första steget hjälpte, men inte det andra'); assert.deepEqual(half.log.map(l => l[3]), [1, 0]);
  paced(() => 40, PACE.calm - 2, 90, p); assert.equal(p.gap, PACE.steps[1], 'en kort stund räcker inte'); paced(() => 40, PACE.calm + 2, 90, p); assert.equal(p.gap, 0, 'snabb igen, så då ritas allt');
  paced(() => 125, 30, 90, p); assert.equal(p.gap, PACE.steps[1], 'långsam en gång till'); paced(() => 40, PACE.calm * 2, 90, p); assert.equal(p.gap, PACE.steps[1], 'pendlar inte fram och tillbaka');
  p.reset(); assert.deepEqual([p.gap, p.done, p.log], [0, false, []]);
});
