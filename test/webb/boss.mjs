/* Bossen: kommer på rätt nivå, kastar hinder, blir trött, får tillbaka av löpning på stället och går att välja bort.
   MILJO=djungel väljer värld. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const t = await start(), { page } = t, ev = (f, a) => page.evaluate(f, a), dir = process.env.BILDER, miljo = process.env.MILJO ?? 'vinter', shot = n => dir && page.screenshot({ path: `${dir}/${miljo}-${n}.png` });
if (dir) await page.setViewportSize({ width: 1100, height: 700 });
try {
  await page.click('#gast'); await page.click(`label:has(> [value=${miljo}])`); assert.ok(await page.isChecked('#bossar')); await shot('meny');
  await ev(() => { snospurten.CONFIG.boss.every = 2; snospurten.CONFIG.climb.levelTime = 9; P.play = true; });
  await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel');
  const state = s => page.waitForFunction(s => snospurten.game.boss?.state === s, s, { timeout: 45000 });
  await state('in'); assert.equal(await ev(() => snospurten.game.level), 2); assert.ok(await page.isVisible('#boss')); assert.ok(await page.isHidden('#niva')); await page.waitForTimeout(1500); await shot('kommer');
  await ev(() => { window.clock = snospurten.game.clock; }); await state('kast'); await page.waitForFunction(() => snospurten.game.rows.some(r => !r.done && r.thrown > 0.3)); await shot('kastar'); await page.waitForTimeout(900); await shot('hinder');
  await state('trott'); await page.waitForFunction(() => snospurten.game.boss.hits > 2 && snospurten.nextCue()?.cue === 'spring', null, { timeout: 12000, polling: 30 }); await shot('trott');
  await state('ut'); const f = await ev(() => ({ won: snospurten.game.boss.won, hits: snospurten.game.boss.hits, round: snospurten.game.boss.round, hearts: snospurten.game.hearts, same: snospurten.game.clock === clock })); console.log('efter kampen', f); assert.ok(f.won && f.hits === 18 && f.round <= 5 && f.same);
  await page.waitForTimeout(900); await shot('besegrad'); await page.waitForFunction(() => !snospurten.game.boss); assert.ok(await page.isHidden('#boss')); assert.ok(await ev(() => snospurten.powerReady())); console.log('superkraften är laddad, logg', await ev(() => JSON.stringify(snospurten.game.tally.bosses)));
  // Utan bossar
  await page.keyboard.press('Escape'); await page.click('#pausMeny'); await mode(page, 'meny'); for (const r of ['#bossRad', '#egenRad', '#jaktRad', '#bonusRad']) await page.click(r); await ev(() => { snospurten.CONFIG.boss.every = 1; snospurten.CONFIG.climb.levelTime = 3; }); await page.click('#startTangent'); await page.waitForFunction(() => snospurten.game.level >= 3, null, { timeout: 20000 }); assert.equal(await ev(() => snospurten.game.tally.bosses.length + (snospurten.game.boss ? 1 : 0)), 0); console.log('bossen går att välja bort');
  await page.reload(); await page.click('#gast'); assert.ok(!(await page.isChecked('#bossar'))); console.log('valet är sparat');
  assert.deepEqual(t.outside, []); assert.deepEqual([...new Set(t.log)], []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5)); process.exitCode = 1; await shot('fel'); } finally { await t.close(); }
