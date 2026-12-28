/* Skateboardvärlden med kameran: ramper med trick, räcken där man lutar emot, och manualen på ett ben. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const t = await start(), { page } = t, ev = (f, a) => page.evaluate(f, a), dir = process.env.BILDER, shot = n => dir && page.screenshot({ path: `${dir}/skate-${n}.png` });
if (dir) await page.setViewportSize({ width: 1100, height: 700 });
const tricks = () => ev(() => { const c = snospurten.CONFIG.tricks; c.every = [2, 3]; snospurten.game.spots.next = snospurten.game.time; });
try {
  await page.click('#gast'); await page.click('label:has(> [value=skate])'); await page.waitForTimeout(600); assert.match(await page.textContent('#fardText'), /ett ben/); for (const r of ['#bossRad', '#egenRad', '#jaktRad', '#bonusRad']) await page.click(r); await shot('meny');
  await page.reload(); await page.click('#gast'); assert.equal(await ev(() => snospurten.env.name), 'skate'); console.log('valet är sparat');
  await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel');
  await ev(() => { P.play = P.tricks = true; window.said = new Set(); window.saves = 0; const g = snospurten.game; g.safeUntil = 1e9; const look = () => { requestAnimationFrame(look); g.hearts = 3; if (snospurten.reader.ease) window.easy = true; said.add(document.querySelector('#stort').textContent); const s = snospurten.game.grind?.balance.saves ?? 0; if (s > saves) window.saves = s; }; look(); });
  await tricks(); await page.waitForFunction(() => snospurten.game.grind, null, { timeout: 60000 }); await page.waitForTimeout(700); await shot('racke'); console.log('på räcket');
  await page.waitForFunction(() => window.saves >= 1, null, { timeout: 60000 }); console.log('lutade emot och rätade upp figuren');
  await page.waitForFunction(() => [...said].some(s => /^(Kickflip|Indy|Ett helt varv)/.test(s)), null, { timeout: 60000 }); await shot('trick'); console.log('trick från rampen', await ev(() => [...said].join(' | ')));
  const log = await ev(() => snospurten.game.tally.tricks); console.log('loggen', JSON.stringify(log)); assert.ok(log.some(r => r[1] === 'racke' && r.length === 6 && r[3] > 0 && r[4] >= 1 && r[5] > 0.6)); assert.ok(log.some(r => r[1] === 'ramp' && r[2] === 'trick')); assert.ok(await ev(() => window.easy), 'gränserna blir snällare när ett hinder är framme');
  // Manualen startar med ett ben och slutar när foten sätts ned
  await ev(() => { P.tricks = false; const g = snospurten.game; g.spots.next = 1e9; for (const s of g.tricks) if (s !== g.grind?.s) s.gone = true; }); await page.waitForFunction(() => !snospurten.game.grind && snospurten.player.airT < 0, null, { timeout: 40000 });
  await ev(() => { const g = snospurten.game; g.energy = 15; g.readyAt = g.time; P.power = 'manual'; }); await page.waitForFunction(() => snospurten.game.ride?.manual, null, { timeout: 12000 }); await page.waitForTimeout(2500); await shot('manual');
  const long = await ev(() => ({ t: snospurten.game.ride?.manual.t, hearts: snospurten.game.hearts })); console.log('manual', JSON.stringify(long)); assert.ok(long.t > 1.5, 'manualen håller i sig så länge benet är uppe');
  await ev(() => { P.play = false; P.power = null; P.leg = false; }); await page.waitForFunction(() => !snospurten.game.ride, null, { timeout: 4000 }); await ev(() => { P.play = true; }); console.log('foten ned avslutar', await ev(() => JSON.stringify(snospurten.game.tally.rides)));
  // Att springa på stället, hoppa och kliva får aldrig läsas som ett ben eller en lutning
  await ev(() => { P.play = false; P.pose = 'snoboll'; window.wrong = 0; window.vakt = setInterval(() => { if (snospurten.player.legOn) window.wrong++; }, 10); }); await page.waitForTimeout(2500); await ev(() => { P.pose = null; P.do('jump'); }); await page.waitForTimeout(1300); await ev(() => { P.goal = 0.38; }); await page.waitForTimeout(1200); assert.equal(await ev(() => wrong), 0, 'andra rörelser är inte ett ben');
  assert.deepEqual(t.outside, []); assert.deepEqual([...new Set(t.log)], []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5)); process.exitCode = 1; await shot('fel'); } finally { await t.close(); }
