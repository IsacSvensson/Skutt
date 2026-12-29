/* Det som händer mitt i något annat: ur bild i en egen bana, en frågebubbla när en scen börjar och ett kliv medan den hemliga porten är låst. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const miljo = process.env.MILJO ?? 'djungel', dir = process.env.BILDER, t = await start({ w: 640, h: 400, gifts: true }), { page } = t, ev = (f, a) => page.evaluate(f, a), until = (f, a) => page.waitForFunction(f, a, { timeout: 60000, polling: 10 });
try {
  await page.waitForSelector('#gast:not([hidden])'); await page.click('#gast'); await page.click(`label:has(> [value=${miljo}])`); await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel');
  await ev(async () => { P.play = true; const S = skutt, g = S.game; S.CONFIG.climb.levelTime = 1e6; g.gifts.next = g.findAt = g.safeUntil = 1e9; g.events.at = () => null; if (g.spots) g.spots.next = 1e9; const { handAt } = await import('/js/avatar.js'), { Vector3 } = await import('/vendor/three/three.module.js'), v = new Vector3(); window.look = () => { const r = [S.player.y]; for (const s of ['L', 'R']) { handAt(s, v); r.push(v.x, v.y, v.z); } return r; }; });

  // Ur bild i luften, och tillbaka: figuren ska vara kvar i samma ställning tills 3-2-1 är slut
  await ev(() => { skutt.game.eventDue = { what: 'egen', level: 4, from: -1 }; }); await until(() => { const S = skutt; if (['vinter', 'musik'].includes(S.env.name) && S.game.track?.got >= 1) S.jump(); if (!(S.game.track?.got >= 1 && S.player.y > 0.4)) return false; S.tracker.seenAt = -1e9; P.on = false; return true; });
  await until(() => skutt.game.waiting); const before = await ev(() => look()); if (dir) await page.screenshot({ path: `${dir}/avbrott-${miljo}-vantar.png` });
  await ev(() => { P.play = false; P.x = P.goal = 0; P.on = true; }); await until(() => !skutt.game.waiting && skutt.counting > 0 && skutt.counting < 1.5); const during = await ev(() => look()); if (dir) await page.screenshot({ path: `${dir}/avbrott-${miljo}-nedrakning.png` });
  assert.ok(before[0] > 0.2, `i luften: ${before[0]}`); before.forEach((v, i) => assert.ok(Math.abs(v - during[i]) < 0.02, `figuren rörde sig: ${before} → ${during}`)); console.log('figuren väntar i luften på höjden', before[0].toFixed(2));
  await until(() => skutt.counting <= 0); await ev(() => { P.play = true; }); await until(() => !skutt.game.scene);

  // En bubbla är nästan framme när bonusbanan börjar, och det finns inget att ge
  // Kraften töms, för är den laddad rensas banan var tolfte sekund och på låg fart hinner bubblan inte fram däremellan
  await ev(() => { skutt.game.gifts.next = 0; }); await until(() => { skutt.game.energy = 0; const g = skutt.game, s = g.stars.find(s => s.gift && !s.done); if (!s) g.gifts.next = 0; if (!s || s.z < -g.speed * 0.8) return false; s.lane = skutt.player.lane; return true; });
  await ev(() => { const g = skutt.game; g.gifts.next = 1e9; g.shield = true; g.hearts = g.mode.hearts; window.gifts = g.tally.gifts.length; g.eventDue = { what: 'bonus', level: g.level, from: -1 }; }); await until(() => skutt.game.tally.gifts.length > gifts); await page.waitForTimeout(500);
  assert.equal(await ev(() => skutt.game.scene?.key), 'bonus'); assert.equal(await ev(() => skutt.game.tally.gifts.at(-1)[1]), 'inget'); console.log('bonusbanan fortsätter efter bubblan'); await until(() => !skutt.game.scene);

  // Ett kliv medan den hemliga porten är låst. Hjärtana tar aldrig slut, för här spelar ingen.
  await ev(() => { P.play = false; P.goal = 0; setInterval(() => { skutt.game.hearts = 3; }, 50); }); await until(() => skutt.player.lane === 1); await ev(() => { const g = skutt.game; g.eventDue = { choices: ['bonus'], level: g.level, from: -1 }; });
  await until(() => skutt.game.scene?.locked); await ev(() => { P.x = P.goal = 0.38; }); await until(() => skutt.game.bonus && skutt.reader.lane === 2); await page.waitForTimeout(200); assert.deepEqual(await ev(() => [skutt.reader.lane, skutt.player.lane]), [2, 2]); console.log('figuren följer med efter porten');
  assert.deepEqual(t.log, []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-4), JSON.stringify(await ev(() => { const S = skutt, g = S.game; return { scen: g.scene?.key, läge: g.scene?.rules?.state, tid: +g.time.toFixed(1), väntar: g.waiting, räknar: S.counting, ui: S.ui.mode, fil: [S.reader.lane, S.player.lane], bubblor: g.tally?.gifts, kvar: g.stars.filter(s => s.gift).map(s => [s.lane, Math.round(s.z)]), räcke: !!g.grind, trick: g.tricks.length, kropp: [P.x, P.goal, P.on, P.play], mitt: S.reader.base?.x, avstånd: S.reader.offset, spårar: S.tracker.fps }; }))); process.exitCode = 1; } finally { await t.close(); }
