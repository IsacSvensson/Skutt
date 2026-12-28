/* Figurernas hållningar: inga leder böjs åt fel håll, inget rycker till och alla gester finns. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { POSES, TRAITS, cycle, float } from '../public/js/rorelser.js';

const PARTS = { leg: 4, arm: 4, body: 7 };
/* Lägen som figuren kan vara i: står, duckar, svingar, kryper ihop, hoppar på tre sätt åt två håll. Trumstockarna går bara från 0 till 1. */
const STATES = [{}, { duck: 1, vx: 9 }, { duck: 0.4, vx: -9 }, { swing: 1, tuck: 0 }, { swing: -1, tuck: 1 }, { hop: 0, hopSide: 1 }, { hop: 1 }, { hop: 2, hopSide: -1 }];
function angles(name, part, c) { const o = new Array(PARTS[part]).fill(0); POSES[name][part](o, c); return o; }
function each(fn) {
  for (const name in POSES) for (const part in POSES[name]) for (const p of STATES) if (name !== 'trumma' || !(p.swing < 0)) for (const s of part === 'body' ? [0] : [-1, 1]) fn(name, part, p, s);
}

test('alla hållningar ger rimliga vinklar, och knän och armbågar böjs bara åt rätt håll', () => {
  each((name, part, p, s) => {
    for (let i = 0; i < 40; i++) {
      const c = { s, f: i / 40, g: i / 40, t: i * 0.137, k: i / 40, p }, o = angles(name, part, c), where = `${name}.${part} vid ${c.f}: ${o.map(x => x.toFixed(2))}`;
      assert.ok(o.every(Number.isFinite), where);
      if (part !== 'body') assert.ok(o[1] >= -0.02 && o[1] < 2.6, 'leden böjs fel, ' + where);
      if (part === 'leg') assert.ok(Math.abs(o[0]) < 1.8 && Math.abs(o[3]) < 1.7, where);
      if (part === 'arm') assert.ok(o[0] > -1.6 && o[0] < 3.2, where);
      if (part === 'body') assert.ok(Math.abs(o[0]) < 1.25 && Math.abs(o[1]) < 0.5 && o[6] > -0.2 && o[6] < 0.3, where);
    }
  });
});

test('inget rycker till mellan två bilder, inte heller när steget börjar om', () => {
  const STEP = 1 / 60, CADENCE = 1.6;                      // steg per sekund när figuren springer som fortast
  each((name, part, p, s) => {
    let last = null;
    for (let t = 0; t < 3; t += STEP) {
      const f = (t * CADENCE) % 1, o = angles(name, part, { s, f, g: f, t, k: Math.min(1, t / 3), p });
      if (last) o.forEach((x, i) => assert.ok(Math.abs(x - last[i]) < 0.42, `${name}.${part}[${i}] hoppar från ${last[i].toFixed(2)} till ${x.toFixed(2)} vid ${t.toFixed(2)} s`)); last = o;
    }
  });
});

test('slingan går genom sina punkter och sitter ihop i skarven', () => {
  const f = cycle([[0, 1], [0.25, 3], [0.5, 2], [0.75, -1]], 256);
  for (const [t, v] of [[0, 1], [0.25, 3], [0.5, 2], [0.75, -1], [1, 1], [-0.25, -1], [2.5, 2]]) assert.ok(Math.abs(f(t) - v) < 0.02, `${t}: ${f(t)}`);
  assert.ok(Math.abs(f(0.9999) - f(0)) < 0.01); for (let i = 0; i < 50; i++) assert.ok(float(i / 50) >= 0 && float(i / 50) <= 1);
});

test('alla gester som personligheterna använder finns', () => {
  for (const [name, t] of Object.entries(TRAITS)) { assert.ok(t.gestures.length >= 3, name); for (const g of t.gestures) assert.ok(POSES[g] && t.moods[g], `${name}: ${g}`); }
});
