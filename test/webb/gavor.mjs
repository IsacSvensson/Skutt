/* Frågebubblorna och vägskälen: pilen till bubblan, jätten, magneten, skölden, hjärtat och den hemliga porten, och så två portar att välja mellan.
   MILJO=djungel väljer värld, BILDER=mapp sparar bilder. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const t = await start({ gifts: true }), { page } = t, ev = (f, a) => page.evaluate(f, a), dir = process.env.BILDER, miljo = process.env.MILJO ?? 'vinter', shot = n => dir && page.screenshot({ path: `${dir}/gavor-${miljo}-${n}.png` });
if (dir) await page.setViewportSize({ width: 1100, height: 700 });
const until = (f, a, ms = 30000) => page.waitForFunction(f, a, { timeout: ms, polling: 30 });
/* Nästa bubbla har det här i sig, och kommer med nästa rad hinder. Den som missas kommer igen på en gång. */
const gift = async what => { await ev(what => { const g = snospurten.game; Object.assign(g.gifts, { open: () => what, missed() { this.next = 0; }, next: 0 }); window.before = { gifts: g.tally.gifts.length, total: g.total, time: g.time, hearts: g.hearts, energy: g.energy }; }, what); await until(() => snospurten.game.tally.gifts.length > before.gifts, null, 80000); await ev(() => { snospurten.game.gifts.next = 1e9; }); };
try {
  await page.click('#gast'); await page.click(`label:has(> [value=${miljo}])`); await ev(() => { const c = snospurten.CONFIG; c.climb.levelTime = 1e6; c.finds.first = 1e9; c.viewDistance = 45; Object.assign(c.stars, { chance: 1, handFrom: 99 }); });
  await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel');
  await ev(() => { P.play = true; const g = snospurten.game; g.events.at = () => null; g.safeUntil = 1e9; window.cues = new Set(); setInterval(() => { const s = document.querySelector('#signal'); if (!s.hidden) cues.add(s.textContent.trim()); }, 40); });

  // Jätten växer, krossar det som står i vägen och krymper igen
  await gift('jatte'); assert.equal(await ev(() => snospurten.game.power?.name), 'jatte'); await until(() => snospurten.player.grow > 2.5); assert.equal(await page.textContent('#aktiv span'), 'Jätte'); await page.waitForTimeout(700); await shot('jatte');
  assert.ok(await ev(() => cues.has('Ta bubblan!')), 'pilen visar vägen'); await until(() => !snospurten.game.power, null, 15000); const big = await ev(() => ({ plus: snospurten.game.total - before.total, hearts: snospurten.game.hearts - before.hearts })); console.log('jätten', big); assert.ok(big.plus >= 3 && big.hearts >= 0); await until(() => snospurten.player.grow < 1.02);

  // Magneten drar till sig stjärnor från alla filer
  await ev(() => { snospurten.game.energy = 0; }); await gift('magnet'); assert.ok(await ev(() => snospurten.game.magnet)); await until(() => document.querySelector('#aktiv span').textContent === 'Magnet' && !document.querySelector('#kraft').hidden); await page.waitForTimeout(1500); await shot('magnet');
  await until(() => !snospurten.game.magnet, null, 15000); console.log('magneten gav', await ev(() => snospurten.game.energy), 'i mätaren'); assert.ok(await ev(() => snospurten.game.energy >= 6));

  // Skölden tar en smäll, men bara en
  await ev(() => { snospurten.game.hearts = 3; }); await gift('skold'); assert.ok(await ev(() => snospurten.game.shield)); await page.waitForTimeout(700); await shot('skold');
  await ev(() => { P.play = false; P.goal = 0; const g = snospurten.game; g.safeUntil = 0; window.before = { hearts: g.hearts, total: g.total }; }); await until(() => !snospurten.game.shield, null, 40000); assert.equal(await ev(() => snospurten.game.hearts), await ev(() => before.hearts), 'skölden tog smällen');
  await ev(() => { snospurten.game.safeUntil = 0; }); await until(() => snospurten.game.hearts < before.hearts, null, 40000); console.log('skölden tog en smäll, och nästa kostade ett hjärta');

  // Hjärtat ger tillbaka det
  await ev(() => { P.play = true; snospurten.game.hearts = 1; snospurten.game.safeUntil = 1e9; }); await gift('hjarta'); assert.ok(await ev(() => snospurten.game.hearts >= 2)); await shot('hjarta');

  // Den hemliga porten leder till bonusbanan
  await gift('port'); await until(() => snospurten.game.scene?.look === 'val' && snospurten.game.scene.rules.state === 'in'); assert.ok(await page.isHidden('#vagval')); await page.waitForTimeout(1200); await shot('hemlig'); await until(() => snospurten.game.bonus); assert.ok(await page.isVisible('#boss')); console.log('hemlig port till', await page.textContent('#boss span'));
  await until(() => !snospurten.game.scene, null, 60000);

  // Vägskälet: två kort, och foten bestämmer
  const cross = choices => ev(choices => { P.play = false; P.goal = 0; const g = snospurten.game; g.safeUntil = 1e9; g.eventDue = { what: choices[0], choices, level: g.level, from: -1 }; }, choices);
  await cross(['bonus', 'jakt']); await until(() => snospurten.game.scene?.rules.state === 'in'); assert.ok(await page.isVisible('#vagval')); assert.equal(await page.locator('#vagval > div').count(), 2); assert.equal(await page.locator('#vagval .vald').count(), 0); assert.equal(await page.textContent('#signal span'), 'Välj väg!');
  await ev(() => { P.goal = -0.38; }); await until(() => document.querySelector('#vagval').children[0].className === 'vald'); await ev(() => { P.goal = 0.38; }); await until(() => document.querySelector('#vagval').children[1].className === 'vald'); await shot('vagval');
  await until(() => snospurten.game.chase); assert.ok(await page.isHidden('#vagval')); assert.deepEqual(await ev(() => snospurten.game.tally.paths.at(-1).slice(1)), [['bonus', 'jakt'], 1]); console.log('valde jakten med ett kliv åt höger');
  await ev(() => { P.play = true; }); await until(() => !snospurten.game.scene, null, 60000);
  // Den som står kvar i mitten kommer också fram
  await cross(['jakt', 'bonus']); await until(() => snospurten.game.scene?.rules.state === 'in'); await until(() => snospurten.game.chase || snospurten.game.bonus); console.log('mitten ledde till', await ev(() => snospurten.game.scene.key));

  // Mitt i ett vägskäl går det att pausa och gå till menyn utan att något ligger kvar
  await ev(() => { P.play = true; }); await until(() => !snospurten.game.scene, null, 60000); await cross(['bonus', 'jakt']); await until(() => snospurten.game.scene?.rules.state === 'in'); await page.keyboard.press('Escape'); await page.click('#pausMeny'); await mode(page, 'meny'); assert.ok(await page.isHidden('#vagval')); assert.ok(await ev(() => !snospurten.game.scene && !snospurten.game.magnet && !snospurten.game.shield)); await shot('meny');
  assert.deepEqual(t.outside, []); assert.deepEqual([...new Set(t.log)], []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5)); process.exitCode = 1; await shot('fel'); } finally { await t.close(); }
