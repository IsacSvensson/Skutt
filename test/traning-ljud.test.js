/* Träningens låtar: de går i takt, varierar och håller sig inom tonarten. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lat, noter, STEG, TAKTER } from '../public/js/traning/latar.js';

test('30 minuters musik: ingen låt liknar de tre före, och samma frö ger samma låt', () => {
  let last = []; for (let i = 0; i < 40; i++) { const l = lat(77 + i * 7919, last); assert.deepEqual(lat(77 + i * 7919, last), l); for (const b of last.slice(-3)) for (const k of ['ackord', 'trum', 'bas']) assert.notEqual(b.val[k], l.val[k], `låt ${i}: ${k}`); last = [...last, l].slice(-4); }
});
test('taktens första slag hörs alltid, och tonerna ligger i skalan', () => {
  const SCALE = [0, 2, 4, 5, 7, 9, 11]; for (let i = 0; i < 25; i++) { const l = lat(i * 31 + 5); for (let s = 0; s < STEG * TAKTER; s++) for (const kraft of [1, 2]) { const all = noter(l, s, kraft); if (s % STEG === 0) assert.ok(all.some(n => n.vad === 'kick'), `låt ${i}, steg ${s}`); if (kraft < 2) assert.ok(!all.some(n => ['klapp', 'melodi'].includes(n.vad))); for (const n of all) { if (n.vad === 'ackord' || n.vad === 'melodi') assert.ok(SCALE.includes(((n.n - l.ton) % 12 + 12) % 12), `${n.vad} ${n.n - l.ton}`); if (n.n !== undefined) assert.ok(n.n > -30 && n.n < 40); } } }
});
