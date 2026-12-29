/* Barnet går närmare skärmen mitt i rundan: hopp och duckningar ska räknas ändå, och spelet ska be det backa först när det missar något.
   Nästa runda börjar med 3-2-1, då normalläget mäts om. */
import assert from 'node:assert/strict';
import { start, mode, hands } from './lib.mjs';
const t = await start(), { page } = t, ev = (f, a) => page.evaluate(f, a);
const near = (scale, low, x = 0) => ev(([s, l]) => { let n = 0; const from = [P.scale, P.low], id = setInterval(() => { const k = Math.min(1, ++n / 40); P.scale = from[0] + (s - from[0]) * k; P.low = from[1] + (l - from[1]) * k; if (k === 1) clearInterval(id); }, 30); }, [scale, low]);
const count = () => ev(() => [skutt.game.cleared, skutt.game.total]);
try {
  await page.waitForSelector('#gast:not([hidden])'); await page.click('#gast'); await ev(() => { skutt.CONFIG.boss.every = 99; window.texter = []; const el = document.querySelector('#stort'); new MutationObserver(() => el.textContent && texter.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); });
  await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel'); await ev(() => { P.play = true; window.liv = setInterval(() => { skutt.game.hearts = 3; skutt.game.clock = 20; }, 100); });
  await near(1.1, 0.12); await page.waitForTimeout(5000); const a = await count(); await page.waitForTimeout(22000); const b = await count(), ok = b[0] - a[0], all = b[1] - a[1];
  const r = await ev(() => ({ rise: skutt.reader.rise, body: skutt.reader.base.body, home: skutt.reader.home, rebased: skutt.reader.rebased, texter })); console.log(`nära skärmen: klarade ${ok} av ${all}`, JSON.stringify({ ...r, texter: [...new Set(r.texter)] }));
  assert.ok(all >= 5 && ok / all >= 0.8, 'hindren går att klara nära skärmen');
  const told = () => ev(() => texter.filter(x => /Backa lite/.test(x)).length); if (ok === all && b[0] === b[1]) assert.equal(await told(), 0, 'inget tjat så länge det går bra');
  await ev(() => { P.play = false; P.goal = 0; texter.length = 0; }); await page.waitForFunction(() => texter.some(x => /Backa lite/.test(x)), null, { timeout: 40000 }); console.log('en miss nära skärmen: Backa lite'); await ev(() => { P.play = true; });
  // Någon annan tar över och trycker på Spela igen
  await ev(() => { clearInterval(liv); skutt.game.hearts = 0; P.play = false; P.goal = 0; }); await mode(page, 'slut', 15000); await near(0.7, 0.2); await page.waitForTimeout(1500); await hands(page, 'spel');
  assert.ok(await ev(() => skutt.counting > 0), '3-2-1 före nästa runda'); await page.waitForFunction(() => skutt.counting === 0, null, { timeout: 9000 }); const rise = await ev(() => skutt.reader.rise); console.log('höjd efter 3-2-1', rise.toFixed(3)); assert.ok(Math.abs(rise) < 0.06);
  assert.deepEqual(t.log.filter(l => l.startsWith('FEL')), []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5)); process.exitCode = 1; } finally { await t.close(); }
