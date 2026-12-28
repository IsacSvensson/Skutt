/* Reglerna för frågebubblorna och vägskälen. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../public/js/config.js';
import { Gifts } from '../public/js/gavor/regler.js';
import { Crossing, Events } from '../public/js/rules.js';

const c = CONFIG.gifts, all = Object.keys(c.share);

test('bubblorna kommer lagom ofta, och snart igen om man missar en', () => {
  for (let i = 0; i < 200; i++) {
    const g = new Gifts(); assert.ok(!g.due(c.first - 0.1) && g.due(c.first)); g.placed(100); assert.ok(!g.due(100 + c.every[0] - 0.01) && g.due(100 + c.every[1]));
    g.missed(100); assert.ok(!g.due(100 + c.again[0] - 0.01) && g.due(100 + c.again[1])); assert.ok(c.again[1] < c.every[0]);
  }
});
test('samma sak kommer aldrig två gånger i rad, och allt kommer med', () => {
  const g = new Gifts(), n = Object.fromEntries(all.map(k => [k, 0])); let last = null;
  for (let i = 0; i < 4000; i++) { const k = g.open(); assert.notEqual(k, last); n[k]++; last = k; }
  for (const k of all) assert.ok(n[k] > 150, `${k}: ${n[k]}`); assert.ok(n.jatte > n.port && n.magnet > n.port);
});
test('bara det som går just nu ligger i bubblan', () => {
  const g = new Gifts(); for (let i = 0; i < 300; i++) assert.ok(!['jatte', 'port'].includes(g.open({ jatte: false, port: false })));
  for (let i = 0; i < 5; i++) assert.equal(g.open(Object.fromEntries(all.map(k => [k, k === 'skold']))), 'skold');       // hellre samma igen än något som inte går
});

/* Går mot portarna. lanes = fil vid varje tiondels sekund. */
const walk = (n, lanes, random = () => 0.9) => {
  const x = new Crossing(n, random), seen = []; assert.equal(x.update(0.1, false, 1, 99), null); assert.equal(x.update(0.1, true, 1, 99), 'in');
  lanes.forEach((lane, i) => { const now = x.update(0.1, i === lanes.length - 1, lane, (lanes.length - 1 - i) * 0.1); if (now) seen.push([i, now, x.pick]); }); return { x, seen };
};
test('i vägskälet väljer man med fötterna och kan ändra sig tills portarna är nära', () => {
  const { x, seen } = walk(2, [1, 1, 0, 0, 2, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]); assert.deepEqual(seen, [[2, 'valt', 0], [4, 'valt', 1], [7, 'valt', null], [9, 'valt', 0], [16, 'slut', 0]]); assert.ok(x.closed);
  const near = Math.round(CONFIG.paths.close * 10); assert.equal(walk(2, [...Array(10).fill(2), ...Array(near - 1).fill(0)]).x.pick, 1, 'valet är gjort när portarna är nära');
});
test('den som står i mitten får en av portarna, och den hemliga porten har bara en väg', () => {
  assert.equal(walk(2, Array(20).fill(1), () => 0.1).x.pick, 0); assert.equal(walk(2, Array(20).fill(1), () => 0.9).x.pick, 1);
  for (const lane of [0, 1, 2]) assert.equal(walk(1, Array(20).fill(lane)).x.pick, 0);
});
test('vägskälen kommer ibland, mellan två olika saker och aldrig före en boss', () => {
  const kinds = ['egen', 'jakt', 'bonus']; let some = 0, total = 0;
  for (let i = 0; i < 400; i++) {
    const e = new Events(kinds); for (let level = 1; level <= 20; level++) {
      const what = e.at(level); if (e.other) assert.ok(what && e.other !== what && kinds.includes(e.other) && level >= CONFIG.paths.from && level % CONFIG.boss.every); if (what && level >= CONFIG.paths.from) { total++; if (e.other) some++; }
    }
  }
  assert.ok(Math.abs(some / total - CONFIG.paths.share) < 0.05, `${some / total}`);
  const one = new Events(['jakt']); for (let level = 1; level <= 20; level++) { one.at(level); assert.equal(one.other, null); }
});
test('det man valde räknas när nästa sak väljs', () => {
  const e = new Events(['egen', 'jakt', 'bonus'], false, '', () => 0.99); e.at(2); e.chose('bonus'); assert.equal(e.past.at(-1), 'bonus');
});
