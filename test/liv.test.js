/* Reglerna för livet runt banan: när något händer och var det får plats. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Director, openStretch } from '../public/js/liv/regler.js';
import { CONFIG } from '../public/js/config.js';

/* Låter tiden gå och svarar med [sekund, vad] för allt som började. Var sak pågår en stund, precis som i spelet. */
const play = (seconds, { calm = () => true, long = { show: 11, flock: 6, weather: 12 }, random = Math.random } = {}) => {
  const d = new Director(random), on = { show: 0, flock: 0, weather: 0 }, seen = [], dt = 0.05;
  for (let t = 0; t < seconds; t += dt) { for (const k in on) on[k] = Math.max(0, on[k] - dt); const what = d.update(dt, { calm: calm(t), show: on.show > 0, flock: on.flock > 0, weather: on.weather > 0 }); if (what) { seen.push([t, what, { ...on }]); on[what] = long[what]; } }
  return seen;
};

test('allt slags liv hinner visa sig under den första minuten', () => {
  for (let i = 0; i < 30; i++) assert.deepEqual(new Set(play(60).map(s => s[1])), new Set(['flock', 'show', 'weather']));
});
test('ett skådespel får vägen för sig självt', () => {
  for (const [, what, on] of play(3600)) { if (what === 'show') assert.ok(!on.weather && !on.flock); if (what === 'weather') assert.ok(!on.show); if (what === 'flock') assert.ok(!on.show && !on.flock); }
});
test('inget nytt börjar när spelaren har annat att tänka på', () => {
  assert.equal(play(600, { calm: () => false }).length, 0);
  assert.ok(play(600, { calm: t => t % 60 < 30 }).every(([t]) => t % 60 < 30.1));
});
test('pauserna mellan samma sak blir varken för korta eller för långa', () => {
  const seen = play(3600); for (const what of ['show', 'flock', 'weather']) { const at = seen.filter(s => s[1] === what).map(s => s[0]); for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= CONFIG.liv[what].every[0] && at[i] - at[i - 1] < 120, `${what} ${at[i] - at[i - 1]}`); }      // längst blir pausen när allt annat hinner komma emellan, ungefär 113 sekunder
});
test('samma skådespel kommer aldrig två gånger i rad när det finns fler', () => {
  const d = new Director(); let last = null; for (let i = 0; i < 200; i++) { const s = d.choose(['a', 'b', 'c']); assert.notEqual(s, last); last = s; }
  assert.equal(d.choose(['a']), 'a'); assert.equal(d.choose(['a']), 'a'); assert.equal(d.choose([]), null);
});
test('flocken landar mitt i det längsta fria stycket', () => {
  assert.equal(openStretch([], 40, 90, 15), 65);
  assert.equal(openStretch([{ z: -50 }], 40, 90, 15), 70);
  assert.equal(openStretch([{ z: -50, length: 10 }, { z: -85 }], 40, 90, 15), 72.5);
  assert.equal(openStretch([{ z: -50 }, { z: -62 }, { z: -74 }, { z: -86 }], 40, 90, 15), null);
  assert.equal(openStretch([{ z: -10 }, { z: -200 }], 40, 90, 15), 65);          // hinder utanför spelar ingen roll
});
