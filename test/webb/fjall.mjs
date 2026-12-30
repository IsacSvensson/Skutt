/* Hela vägen: ny spelare, övning, Fjälltoppen till hög nivå, miss tills hjärtana är slut, topplista och logg. */
import assert from 'node:assert/strict';
import { start, mode, newPlayer, hands } from './lib.mjs';
const t = await start({ url: process.env.URL }), { page } = t;
try {
  await page.waitForSelector('#nySpelare'); await newPlayer(page, 'Räven');
  await page.evaluate(() => { P.jump = 0.12; P.play = true; skutt.CONFIG.climb.levelTime = 7; skutt.CONFIG.boss.every = 99; });  // ett barn som hoppar lågt, snabba nivåer
  await page.click('#startKamera'); await mode(page, 'kalibrering'); await hands(page, 'räknar'); await mode(page, 'spel', 40000);
  const limits = await page.evaluate(() => skutt.who.limits); console.log('gränser efter övningen', limits); assert.ok(limits.jump < 0.09 && limits.duck > 0.12 && limits.duck < 0.2 && limits.lane < 0.25);
  await page.waitForFunction(() => skutt.game.level >= 6 || document.body.dataset.lage === 'slut', null, { timeout: 200000 });
  const mid = await page.evaluate(() => ({ level: skutt.game.level, cleared: skutt.game.cleared, total: skutt.game.total, hearts: skutt.game.hearts, jumps: skutt.reader.jumps, early: skutt.reader.earlyJumps, fel: skutt.reader.falseStarts, fps: Math.round(skutt.tracker.fps) })); console.log('mitt i', mid);
  assert.ok(mid.level >= 6 && mid.total - mid.cleared <= Math.max(1, mid.total * 0.1), 'spelaren klarade inte banan');
  // Med så här korta nivåer kommer bonusbanorna tätt, och varje bana ger tillbaka ett hjärta. Då kan rundan pågå hur länge som helst, så från och med nu kommer bara hinder.
  // Barnet gungar från sida till sida och missar allt. Den som rör sig för lite får frågan om hen är kvar, och då stannar rundan. Det provas i kvar.mjs och är avstängt här.
  await page.evaluate(() => { skutt.game.events.at = () => null; skutt.game.still.miss = () => null; P.play = false; let n = 0; setInterval(() => { P.goal = n++ % 2 ? 0.1 : -0.1; }, 700); }); await mode(page, 'slut', 240000); await page.waitForSelector('#placering:not([hidden])'); console.log(await page.textContent('#slutRubrik'), '|', await page.textContent('#placering'));
  await page.click('#slutLista'); await page.waitForSelector('#lista li.nyss'); console.log('listan:', await page.textContent('#lista'));
  const id = await page.evaluate(() => skutt.who.id), s = await page.evaluate(id => fetch(`/api/stats/${id}`).then(r => r.json()), id); assert.equal(s.rounds.length, 1); assert.ok(s.why.length); const { chases, bonuses, tracks } = s.rounds[0].meta; console.log('händelser', JSON.stringify([chases, bonuses, tracks])); assert.ok(chases.length + bonuses.length + tracks.length >= 2 && chases.every(c => c[2] || c[0] >= 6) && bonuses.every(b => b[1] > 0) && tracks[0][0] === 2 && tracks[0][1] > 5, 'jakter, bonusbanor och världens egen bana loggas');   // från nivå 6 står spelaren still console.log('orsaker', s.why.map(w => `${w.type} ${w.why} ${w.n}`).join(', '), '| meta', JSON.stringify(s.rounds[0].meta));
  if (t.db) { const size = t.db.raw.prepare("SELECT sum(length(coalesce(curve,'')) + 60) s FROM obstacles").get().s; console.log('loggens storlek', Math.round(size / 1024 * 10) / 10, 'kB'); assert.ok(size < 30000); }
  await page.click('#listTillbaka'); await hands(page, 'spel'); assert.equal(await page.evaluate(() => skutt.game.hearts), 3); console.log('händer upp startade ny runda');
  assert.deepEqual(t.outside, [], 'anrop utanför servern'); assert.deepEqual([...new Set(t.log)], []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5)); process.exitCode = 1; } finally { await t.close(); }
