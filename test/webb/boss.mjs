/* Bossen: kommer på rätt nivå, anfaller på sitt eget sätt, blir trött, får tillbaka av löpning på stället, besegras med den stora bollen och går att välja bort.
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
  await ev(() => { window.clock = snospurten.game.clock; }); await state('kast'); await page.waitForFunction(() => snospurten.game.rows.some(r => !r.done && r.from + r.z > 6 && r.items.every(o => o.visible))); await shot('kastar');
  assert.ok(await ev(async w => { const { ATTACKS } = await import('/js/boss/regler.js'); return snospurten.game.rows.every(r => r.done || ATTACKS[w][r.kind]); }, miljo), 'bossen har egna anfall'); await page.waitForTimeout(900); await shot('hinder');
  await state('trott'); await page.waitForFunction(() => snospurten.game.boss.hits > 2 && snospurten.nextCue()?.cue === 'spring', null, { timeout: 12000, polling: 30 }); await shot('trott');
  // Finalen: händerna upp laddar bollen snabbt, och ett hopp slungar i väg den
  await page.waitForFunction(() => snospurten.game.boss.step === 'ladda' && snospurten.game.boss.charge > 0.5, null, { timeout: 60000, polling: 16 }); assert.equal(await ev(() => snospurten.nextCue()?.cue), 'upp'); assert.ok(await ev(() => snospurten.game.boss.s < 2.4), 'händerna laddar fortare'); await shot('laddar');
  await page.waitForFunction(() => snospurten.game.boss.step === 'flyger', null, { timeout: 8000, polling: 16 }); assert.ok(await ev(() => snospurten.game.time - snospurten.player.lastHop < 1), 'hoppet kastar'); await shot('flyger');
  await state('ut'); const f = await ev(() => ({ won: snospurten.game.boss.won, hits: snospurten.game.boss.hits, round: snospurten.game.boss.round, hearts: snospurten.game.hearts, same: snospurten.game.clock === clock })); console.log('efter kampen', f); assert.ok(f.won && f.hits === 18 && f.round <= 5 && f.same);
  await page.waitForTimeout(900); await shot('besegrad'); await page.waitForFunction(() => !snospurten.game.boss); assert.ok(await page.isHidden('#boss')); assert.ok(await ev(() => snospurten.powerReady())); console.log('superkraften är laddad, logg', await ev(() => JSON.stringify(snospurten.game.tally.bosses)));
  // Utan bossar
  await page.keyboard.press('Escape'); await page.click('#pausMeny'); await mode(page, 'meny'); for (const r of ['#bossRad', '#egenRad', '#jaktRad', '#bonusRad']) await page.click(r); await ev(() => { snospurten.CONFIG.boss.every = 1; snospurten.CONFIG.climb.levelTime = 3; }); await page.click('#startTangent'); await page.waitForFunction(() => snospurten.game.level >= 3, null, { timeout: 20000 }); assert.equal(await ev(() => snospurten.game.tally.bosses.length + (snospurten.game.boss ? 1 : 0)), 0); console.log('bossen går att välja bort');
  await page.reload(); await page.click('#gast'); assert.ok(!(await page.isChecked('#bossar'))); console.log('valet är sparat');
  assert.deepEqual(t.outside, []); assert.deepEqual([...new Set(t.log)], []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5)); process.exitCode = 1; await shot('fel'); } finally { await t.close(); }
