/* Kvalitetsstyrningen och temana. Allt annat i grafiken kontrolleras i webbläsaren (test/webb). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Kvalitet, LEVELS } from '../public/js/grafik/kvalitet.js';
import { THEMES } from '../public/js/teman.js';
import { CONFIG } from '../public/js/config.js';

const TOP = LEVELS.length - 1, run = (k, fps, seconds, calm) => { for (let t = 0; t < seconds; t += 1 / fps) k.frame(1 / fps, calm); };

test('kvaliteten ligger kvar när datorn hinner med', () => { const k = new Kvalitet(); run(k, 60, 60, false); assert.equal(k.level, TOP); });
test('kvaliteten sänks inom några sekunder på en långsam dator, men aldrig under noll', () => {
  const k = new Kvalitet(); run(k, 30, 4, false); assert.ok(k.level < TOP); run(k, 12, 60, false); assert.equal(k.level, 0);
});
test('kvaliteten höjs bara i lugna lägen, aldrig mitt i spelet', () => {
  const k = new Kvalitet({ level: 0 }); run(k, 60, 60, false); assert.equal(k.level, 0); run(k, 60, 60, true); assert.equal(k.level, TOP);
});
test('en nivå som misslyckas provas allt mer sällan', () => {
  const k = new Kvalitet({ level: 2, max: 3 }); let tries = 0; const change = k.set.bind(k); k.set = l => { if (l > k.level) tries++; change(l); };
  for (let t = 0; t < 1800;) { const dt = k.level === 3 ? 1 / 25 : 1 / 60; k.frame(dt, true); t += dt; }
  assert.ok(tries >= 2 && tries <= 5, `${tries} försök på en halvtimme`);
});
test('en gömd flik räknas inte som en långsam dator', () => { const k = new Kvalitet(); for (let i = 0; i < 50; i++) { k.frame(30, false); run(k, 60, 1, false); } assert.equal(k.level, TOP); });
test('enstaka stopp sänker inte kvaliteten, men det gör många långsamma bilder', () => {
  const mixed = every => { const k = new Kvalitet(); for (let i = 0; i < 1200; i++) k.frame(i % every === 0 ? 0.18 : 1 / 60, false); return k.level; };
  assert.equal(mixed(16), TOP); assert.ok(mixed(4) < TOP);
});
test('en låst nivå rörs inte', () => { const k = new Kvalitet(); k.locked = true; run(k, 8, 30, false); assert.equal(k.level, TOP); });

test('alla världar har teman med kompletta ljus och himlar', () => {
  const hex = /^#[0-9a-f]{6}$/;
  for (const [name, m] of Object.entries(CONFIG.miljo)) for (const id of [...m.themes, m.start, m.glow]) {
    const t = THEMES[id], at = `${name}/${id}`; assert.ok(t, at);
    assert.equal(t.sky.length, 5, at); assert.equal(t.ridge.length, 2, at); assert.equal(t.from.length, 3, at); assert.ok(t.from[1] > 0.2, `${at}: solen står för lågt`);
    for (const c of [...t.sky, ...t.ridge, t.sun[0], t.fill[0], t.fill[1], t.mist]) assert.match(c, hex, at);
    for (const v of [t.stars, t.sun[1], t.fill[2], t.haze, t.grade.sat, t.grade.contrast, t.grade.vignette]) assert.ok(Number.isFinite(v), at);
    for (const v of [t.grade.gain, t.grade.lift, t.grade.edge]) assert.equal(v.length, 3, at);
  }
  assert.equal(new Set(Object.values(CONFIG.miljo).flatMap(m => m.themes)).size, Object.keys(THEMES).length, 'varje tema används i en värld');
});
