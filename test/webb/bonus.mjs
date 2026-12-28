/* Bonusbanan: inga hinder, stjärnor och annat att samla med kliv, hopp och händer, och en skatt på slutet. MILJO= och BILDER= går att välja. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const t = await start(), { page } = t, miljo = process.env.MILJO ?? 'vinter', dir = process.env.BILDER, ev = (f, a) => page.evaluate(f, a), shot = n => dir && page.screenshot({ path: `${dir}/bonus-${miljo}-${n}.png` });
if (dir) await page.setViewportSize({ width: 1100, height: 700 });
const state = (s, ms = 25000) => page.waitForFunction(s => (snospurten.game.bonus?.state ?? 'ingen') === s, s, { timeout: ms });
try {
  await page.click('#gast'); await page.click(`label:has(> [value=${miljo}])`); assert.ok(await page.isChecked('#bonus')); await ev(() => { snospurten.CONFIG.events.after = snospurten.CONFIG.events.first = [0.1, 0.1]; });
  await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel'); await ev(() => { P.play = true; const g = snospurten.game; g.events.at = l => [2, 3].includes(l) ? 'bonus' : null; g.hearts = 2; g.safeUntil = 1e9; g.clock = 29.5; });
  await state('in'); const clock = await ev(() => snospurten.game.clock); assert.ok(await page.isVisible('#boss')); console.log('bana', await page.textContent('#boss span')); await page.waitForTimeout(1500); await shot('kommer');
  await state('samla'); assert.equal(await ev(() => snospurten.game.rows.filter(r => !r.done).length), 0); await page.waitForTimeout(1200); await shot('samlar');
  // Hand och hopp kommer i slumpad ordning, så båda väntas in samtidigt
  await Promise.all([page.waitForFunction(() => { const c = snospurten.nextCue(); return c?.cue === 'upp' && c.left < 0.4 && document.querySelector('#signal span').textContent === 'Upp med handen!'; }, null, { polling: 30, timeout: 16000 }).then(() => shot('hand')), page.waitForFunction(() => { const c = snospurten.nextCue(); return c?.cue === 'hoppa' && c.left < 0.5; }, null, { polling: 30, timeout: 16000 }).then(() => shot('hopp'))]);
  await page.waitForFunction(() => { const b = snospurten.game.bonus, i = b.items.find(i => i.free); return i && -i.z < 9; }, null, { polling: 30, timeout: 16000 }); await shot('skatt');
  await state('ut'); const f = await ev(() => { const { got, total, kinds } = snospurten.game.bonus; return { got, total, kinds }; }); console.log('samlade', JSON.stringify(f)); assert.ok(f.got / f.total > 0.6 && f.kinds.hopp[0] > 0 && f.kinds.hand[0] > 0); assert.equal(await ev(() => snospurten.game.hearts), 3);
  await page.waitForTimeout(700); await shot('klar'); await state('ingen'); assert.ok(await ev(() => snospurten.powerReady())); assert.ok(Math.abs(await ev(() => snospurten.game.clock) - clock) < 0.6, 'klockan stod still'); assert.ok(await page.isVisible('#niva'));
  // Den som står still får ändå skatten på slutet och förlorar inget
  await ev(() => { P.lazy = true; const g = snospurten.game; g.energy = 0; g.safeUntil = 1e9; g.clock = 63; }); await state('samla'); await state('ut'); const s = await ev(() => [snospurten.game.bonus.got, snospurten.game.hearts]); console.log('stod still', s); assert.ok(s[0] >= 15 && s[1] === 3); await state('ingen');
  await ev(() => { P.lazy = false; }); const total = await ev(() => { snospurten.game.safeUntil = 0; return snospurten.game.total; }); await page.waitForFunction(n => snospurten.game.total >= n + 2, total, { timeout: 25000 }); console.log('spelet fortsätter, logg', await ev(() => JSON.stringify(snospurten.game.tally.bonuses)));
  await page.keyboard.press('Escape'); await page.click('#pausMeny'); await mode(page, 'meny'); await shot('meny'); await page.click('#bonusRad'); await page.reload(); await page.click('#gast'); assert.ok(!(await page.isChecked('#bonus'))); console.log('valet är sparat');
  assert.deepEqual(t.outside, []); assert.deepEqual([...new Set(t.log)], []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5)); process.exitCode = 1; await shot('fel'); } finally { await t.close(); }
