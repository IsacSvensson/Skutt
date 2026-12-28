/* Färdmedel: startas med händerna på huvudet, farten ökar, krocken tar färdmedlet och farten går tillbaka. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const t = await start(), { page } = t, ev = f => page.evaluate(f), dir = process.env.BILDER, shot = n => dir && page.screenshot({ path: `${dir}/${n}.png` });
if (dir) await page.setViewportSize({ width: 1100, height: 700 });
try {
  await page.click('#gast'); await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel'); await ev(() => { P.play = true; });
  // Här prövas farten och avstånden, inte hoppen. På en långsam dator ryms ett helt hopp mellan två bilder, och en miss skulle ta färdmedlet. Därför räknas alla hopp och duckningar fram till krocken.
  const early = await ev(() => { const { hit } = skutt.CONFIG, was = hit.EARLY; hit.EARLY = 1e9; return was; });
  const load = () => ev(() => { const g = skutt.game; g.energy = 15; g.readyAt = g.time; P.power = 'aka'; }), gaps = ev(() => new Promise(r => { const seen = []; let last = null; const i = setInterval(() => { const g = skutt.game, d = g.rows.filter(x => x.done).at(-1); if (d && d !== last) { last = d; const next = g.rows.find(x => !x.done); if (next && g.ride) seen.push(+((d.z - next.z) / g.speed).toFixed(2)); } if (window.stopp) { clearInterval(i); r(seen); } }, 5); }));
  await load(); await page.waitForFunction(() => skutt.game.ride, null, { timeout: 8000 }); const v0 = await ev(() => skutt.game.speed); assert.equal(await ev(() => skutt.game.energy), 0);
  await ev(() => { skutt.game.ride.boost = 8; }); await page.waitForTimeout(14000); const mid = await ev(() => ({ ride: skutt.game.ride?.name, speed: skutt.game.speed, bas: skutt.game.mode.at(skutt.game.clock, skutt.game.curve.at(skutt.game.time)).speed, klarade: skutt.game.cleared, av: skutt.game.total })); console.log('efter 14 s', v0, mid); assert.ok(mid.ride && mid.speed > v0 + 8.5);
  // Flyga på färdmedlet: kraften ska ta slut och färdmedlet vara kvar
  await ev(() => { skutt.game.energy = 15; P.power = 'flyga'; }); await page.waitForFunction(() => skutt.game.power); await page.waitForTimeout(600); await shot('flyg-pa-fard'); await page.waitForFunction(() => !skutt.game.power, null, { timeout: 12000 }); assert.ok(await ev(() => !!skutt.game.ride));
  await ev(() => { window.stopp = true; }); const g = await gaps; console.log('sekunder mellan hindren', g.join(' ')); assert.ok(g.length > 5 && Math.min(...g) > 0.8);
  await page.evaluate(e => { skutt.CONFIG.hit.EARLY = e; }, early); const h = await ev(() => { P.play = false; P.power = null; return { hearts: skutt.game.hearts, streak: skutt.game.streak }; }); await page.waitForFunction(() => !skutt.game.ride, null, { timeout: 15000 }); assert.equal(await ev(() => skutt.game.hearts), h.hearts); await page.waitForTimeout(150); await shot('tappad');
  const next = await ev(() => -skutt.game.rows.find(r => !r.done).z / skutt.game.speed); console.log('nästa hinder efter krock, s', next); assert.ok(next > 0.8 && next < 5);
  await page.waitForTimeout(2300); const end = await ev(() => [skutt.game.speed, skutt.game.mode.at(skutt.game.clock, skutt.game.curve.at(skutt.game.time)).speed]); console.log('fart efter krock', end); assert.ok(Math.abs(end[0] - end[1]) < 0.8);
  console.log('logg', await ev(() => JSON.stringify(skutt.game.tally.rides)));
  if (dir) { await ev(() => { skutt.game.safeUntil = 1e9; }); for (const k of ['skateboard', 'hoverboard', 'kickbike', 'cykel', 'inlines']) { await page.evaluate(k => { skutt.game.ride = { name: k, boost: 2, t: 0, top: 0 }; skutt.CONFIG.hit.LATE = 99; }, k); await page.waitForTimeout(1300); await shot(k); } }
  assert.deepEqual([...new Set(t.log)], []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5)); process.exitCode = 1; await shot('fel'); } finally { await t.close(); }
