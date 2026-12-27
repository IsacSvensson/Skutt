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
  // Bossens eget anfall: vilka delar som kom, om de klarades och att finalen syns
  await ev(() => { window.own = { kinds: {}, n: 0, ok: 0, texts: [], final: false, bar: false }; const S = snospurten, look = () => { requestAnimationFrame(look); const g = S.game, s = document.querySelector('#stort').textContent; if (!g.boss) return; own.final ||= g.boss.final; own.bar ||= document.querySelector('#bossOrk').classList.contains('final'); if (own.texts.at(-1) !== s) own.texts.push(s); for (const r of g.rows) if (r.own && r.done && !r.seen) { r.seen = true; own.n++; own.kinds[r.own] = (own.kinds[r.own] ?? 0) + 1; if (g.streak > 0) own.ok++; } }; look(); });
  await ev(() => { window.clock = snospurten.game.clock; }); await state('kast'); await page.waitForFunction(() => snospurten.game.rows.some(r => !r.done && r.thrown > 0.3)); await shot('kastar'); await page.waitForTimeout(900); await shot('hinder');
  const near = (a, b) => page.waitForFunction(([a, b]) => { const g = snospurten.game, r = g.rows.find(r => !r.done && r.own); return r && -r.z / g.speed < a && -r.z / g.speed > b; }, [a, b], { timeout: 30000, polling: 'raf' });
  if (dir) { await near(1.95, 1.4); await shot('eget1'); await near(0.7, 0.25); await shot('eget2'); }
  await state('trott'); await page.waitForFunction(() => snospurten.game.boss.hits > 2 && snospurten.nextCue()?.cue === 'spring', null, { timeout: 12000, polling: 30 }); await shot('trott');
  if (dir) { await page.waitForFunction(() => snospurten.game.boss?.final && snospurten.game.rows.some(r => r.own && !r.done), null, { timeout: 45000, polling: 'raf' }); await page.waitForTimeout(700); await shot('final'); await page.waitForFunction(() => snospurten.game.boss?.hp <= 0, null, { timeout: 45000, polling: 'raf' }); await page.waitForTimeout(260); await shot('sista'); }
  await state('ut'); const f = await ev(() => ({ won: snospurten.game.boss.won, hits: snospurten.game.boss.hits, round: snospurten.game.boss.round, hearts: snospurten.game.hearts, same: snospurten.game.clock === clock })); console.log('efter kampen', f); assert.ok(f.won && f.hits === 18 && f.round <= 5 && f.same);
  const o = await ev(() => own); console.log('eget anfall', JSON.stringify(o)); assert.ok(o.n >= 10 && o.ok >= o.n - 2, 'anfallet går att klara'); assert.ok(o.final && o.bar && o.texts.some(s => s.startsWith('Final!')));
  await page.waitForTimeout(900); await shot('besegrad'); await page.waitForFunction(() => !snospurten.game.boss); assert.ok(await page.isHidden('#boss')); assert.ok(await ev(() => snospurten.powerReady())); console.log('superkraften är laddad, logg', await ev(() => JSON.stringify(snospurten.game.tally.bosses)));
  // Utan bossar
  await page.keyboard.press('Escape'); await page.click('#pausMeny'); await mode(page, 'meny'); await page.click('#bossRad'); await page.click('#jaktRad'); await page.click('#bonusRad'); await ev(() => { snospurten.CONFIG.boss.every = 1; snospurten.CONFIG.climb.levelTime = 3; }); await page.click('#startTangent'); await page.waitForFunction(() => snospurten.game.level >= 3, null, { timeout: 20000 }); assert.equal(await ev(() => snospurten.game.tally.bosses.length + (snospurten.game.boss ? 1 : 0)), 0); console.log('bossen går att välja bort');
  await page.reload(); await page.click('#gast'); assert.ok(!(await page.isChecked('#bossar'))); console.log('valet är sparat');
  assert.deepEqual(t.outside, []); assert.deepEqual(t.log, []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5)); process.exitCode = 1; await shot('fel'); } finally { await t.close(); }
