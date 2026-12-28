/* Det som händer mitt i något annat: ur bild i en egen bana, en frågebubbla när en scen börjar och ett kliv medan den hemliga porten är låst. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const miljo = process.env.MILJO ?? 'djungel', dir = process.env.BILDER, t = await start({ w: 640, h: 400, gifts: true }), { page } = t, ev = (f, a) => page.evaluate(f, a), until = (f, a) => page.waitForFunction(f, a, { timeout: 60000, polling: 10 });
try {
  await page.waitForSelector('#gast:not([hidden])'); await page.click('#gast'); await page.click(`label:has(> [value=${miljo}])`); await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel');
  await ev(async () => { P.play = true; const S = snospurten, g = S.game; S.CONFIG.climb.levelTime = 1e6; g.gifts.next = g.findAt = g.safeUntil = 1e9; g.events.at = () => null; const { handAt } = await import('/js/avatar.js'), { Vector3 } = await import('/vendor/three/three.module.js'), v = new Vector3(); window.look = () => { const r = [S.player.y]; for (const s of ['L', 'R']) { handAt(s, v); r.push(v.x, v.y, v.z); } return r; }; });

  // Ur bild i luften, och tillbaka: figuren ska vara kvar i samma ställning tills 3-2-1 är slut
  await ev(() => { snospurten.game.eventDue = { what: 'egen', level: 4, from: -1 }; }); await until(() => snospurten.game.track?.got >= 1 && snospurten.player.y > 0.4);
  await ev(() => { snospurten.tracker.seenAt = -1e9; P.on = false; }); await until(() => snospurten.game.waiting); const before = await ev(() => look()); if (dir) await page.screenshot({ path: `${dir}/avbrott-${miljo}-vantar.png` });
  await ev(() => { P.on = true; }); await until(() => !snospurten.game.waiting && snospurten.counting > 0 && snospurten.counting < 1.5); const during = await ev(() => look()); if (dir) await page.screenshot({ path: `${dir}/avbrott-${miljo}-nedrakning.png` });
  assert.ok(before[0] > 0.2, `i luften: ${before[0]}`); before.forEach((v, i) => assert.ok(Math.abs(v - during[i]) < 0.02, `figuren rörde sig: ${before} → ${during}`)); console.log('figuren väntar i luften på höjden', before[0].toFixed(2));
  await until(() => !snospurten.game.scene);

  // En bubbla är nästan framme när bonusbanan börjar, och det finns inget att ge
  await ev(() => { snospurten.game.gifts.next = 0; }); await until(() => { const g = snospurten.game, s = g.stars.find(s => s.gift && !s.done); return s && s.z > -g.speed * 0.8 && s.lane === snospurten.player.lane; });
  await ev(() => { const g = snospurten.game; g.gifts.next = 1e9; g.shield = true; g.hearts = g.mode.hearts; window.gifts = g.tally.gifts.length; g.eventDue = { what: 'bonus', level: g.level, from: -1 }; }); await until(() => snospurten.game.tally.gifts.length > gifts); await page.waitForTimeout(500);
  assert.equal(await ev(() => snospurten.game.scene?.key), 'bonus'); assert.equal(await ev(() => snospurten.game.tally.gifts.at(-1)[1]), 'inget'); console.log('bonusbanan fortsätter efter bubblan'); await until(() => !snospurten.game.scene);

  // Ett kliv medan den hemliga porten är låst
  await ev(() => { P.play = false; P.goal = 0; }); await until(() => snospurten.player.lane === 1); await ev(() => { const g = snospurten.game; g.eventDue = { choices: ['bonus'], level: g.level, from: -1 }; });
  await until(() => snospurten.game.scene?.locked); await ev(() => { P.x = P.goal = 0.38; }); await until(() => snospurten.game.bonus && snospurten.reader.lane === 2); await page.waitForTimeout(200); assert.deepEqual(await ev(() => [snospurten.reader.lane, snospurten.player.lane]), [2, 2]); console.log('figuren följer med efter porten');
  assert.deepEqual(t.log, []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-4)); process.exitCode = 1; } finally { await t.close(); }
