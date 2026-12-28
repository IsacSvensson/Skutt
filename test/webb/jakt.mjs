/* Jakten: kommer på nivå 2, kameran vänder sig, man springer på stället, och den som står still förlorar ett hjärta. MILJO=, JAGARE= och BILDER= går att välja. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const t = await start(), { page } = t, miljo = process.env.MILJO ?? 'vinter', want = process.env.JAGARE, dir = process.env.BILDER, ev = (f, a) => page.evaluate(f, a), shot = n => dir && page.screenshot({ path: `${dir}/jakt-${want ?? miljo}-${n}.png` });
if (dir) await page.setViewportSize({ width: 1100, height: 700 });
const state = (s, ms = 25000) => page.waitForFunction(s => (skutt.game.chase?.state ?? 'ingen') === s, s, { timeout: ms });
const near = () => ev(() => { const g = skutt.game; g.hearts = 2; g.safeUntil = 1e9; g.clock = 29.5; });
try {
  await page.click('#gast'); await page.click(`label:has(> [value=${miljo}])`); assert.ok(await ev(() => document.getElementById('jakter').checked));
  await ev(() => { skutt.CONFIG.events.after = skutt.CONFIG.events.first = [0.2, 0.2]; });
  if (want) await ev(async k => { const { CONFIG } = await import('/js/config.js'); for (const m of Object.values(CONFIG.miljo)) m.chase = [k]; }, want);
  await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel'); await ev(() => { P.play = true; });
  await ev(() => { skutt.game.events.at = l => [2, 4].includes(l) ? 'jakt' : null; });   // ordningen är annars slumpad
  // Första jakten: spelaren springer och kommer undan
  await near(); await state('in'); assert.equal(await ev(() => skutt.game.level), 2); const clock = await ev(() => skutt.game.clock);
  assert.ok(await page.isVisible('#boss')); assert.ok(!await page.isVisible('#niva')); const title = await page.textContent('#boss span'); console.log('jägare', title); assert.ok(title.trim(), 'jägaren har ett namn');
  await page.waitForTimeout(2300); await shot('kommer'); await state('spring'); await page.waitForTimeout(700); assert.ok(await page.isVisible('#signal')); assert.equal(await page.textContent('#signal span'), 'Spring på stället!');
  await page.waitForTimeout(2300); await shot('springer'); await page.waitForTimeout(5000); await shot('fore');
  await state('ut'); const f = await ev(() => { const { steps, lead, won } = skutt.game.chase; return { steps, lead, won }; }); console.log('sprang', JSON.stringify(f)); assert.ok(f.won && f.steps >= 8);
  await page.waitForTimeout(900); await shot('undan'); await state('ingen');
  assert.equal(await ev(() => skutt.game.hearts), 3); assert.ok(Math.abs(await ev(() => skutt.game.clock) - clock) < 0.6, 'klockan stod still'); assert.ok(await page.isVisible('#niva'));
  const total = await ev(() => { skutt.game.safeUntil = 0; return skutt.game.total; }); await page.waitForTimeout(500); assert.ok(await ev(() => skutt.game.rows.length > 0));
  await page.waitForFunction(n => skutt.game.total >= n + 2, total, { timeout: 15000 }); await shot('efter'); console.log('spelet fortsätter', await ev(() => [skutt.game.cleared, skutt.game.total]));
  // Andra jakten: spelaren står still, blir tagen, förlorar ett hjärta och springer vidare
  await ev(() => { P.lazy = true; const g = skutt.game; g.safeUntil = 1e9; g.clock = 89.5; g.hearts = 2; g.heartCount = -99; }); await state('spring', 30000); assert.equal(await ev(() => skutt.game.level), 4); await page.waitForFunction(() => skutt.game.chase.still > 0.3, null, { timeout: 15000 }); await shot('nara');
  await state('ut'); assert.deepEqual(await ev(() => [skutt.game.chase.won, skutt.game.chase.caught, skutt.game.hearts]), [false, true, 1]); assert.match(await page.textContent('#stort'), /tog dig!/); await shot('tagen'); await state('ingen'); const log = await ev(() => skutt.game.tally.chases); console.log('logg', JSON.stringify(log)); assert.equal(log.length, 2);
  assert.deepEqual(log.map(l => l[5]), [0, 1]); assert.equal(await ev(() => localStorage.getItem('skutt.jakt.' + skutt.who.id)), null); assert.equal(await ev(() => skutt.game.heat), 0);
  // Avstängda jakter kommer inte
  await page.keyboard.press('Escape'); await page.click('#pausMeny'); await mode(page, 'meny'); for (const r of ['#egenRad', '#jaktRad', '#bonusRad']) await page.click(r); await page.click('#startTangent'); await mode(page, 'spel'); await ev(() => { skutt.game.safeUntil = 1e9; skutt.game.clock = 37; }); await page.waitForTimeout(2500); assert.equal(await ev(() => skutt.game.chase ?? skutt.game.bonus ?? skutt.game.eventDue), null);
  assert.deepEqual(t.outside, []); assert.deepEqual([...new Set(t.log)], []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5)); process.exitCode = 1; await shot('fel'); } finally { await t.close(); }
