/* Barnet tröttnar mitt i rundan men står kvar i bild: spelet pausar och frågar om någon är kvar, hjärtana kommer tillbaka, och svårigheten sänks inte.
   Händerna över huvudet fortsätter rundan. */
import assert from 'node:assert/strict';
import { start, mode, hands, newPlayer } from './lib.mjs';
const t = await start(), { page } = t, ev = (f, a) => page.evaluate(f, a);
try {
  await page.waitForSelector('#gast:not([hidden])'); await newPlayer(page, 'Trött'); await ev(() => { P.play = true; }); await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel', 90000);
  await ev(() => { const g = skutt.game; g.events.at = () => null; g.bosses = false; g.shield = false; window.lagst = 9; setInterval(() => { lagst = Math.min(lagst, g.hearts); }, 20); });
  await page.waitForFunction(() => skutt.game.cleared >= 3, null, { timeout: 60000 }); assert.equal(await ev(() => document.body.dataset.lage), 'spel', 'den som spelar blir inte avbruten'); const skill = await ev(() => JSON.stringify(skutt.who.skill)), hearts = await ev(() => skutt.game.hearts);
  await ev(() => { P.play = false; P.up = false; P.hand = 0; P.pose = null; P.goal = 0; }); await mode(page, 'paus', 60000);
  const s = await ev(() => ({ text: document.querySelector('#pausText').textContent, hearts: skutt.game.hearts, lagst })); console.log('pausen', JSON.stringify({ ...s, hearts, skill })); assert.match(s.text, /Är du kvar/); assert.ok(s.lagst < hearts, 'missarna kostade först hjärtan'); assert.ok(s.hearts >= hearts, 'men de kom tillbaka');
  await hands(page, 'spel'); await page.waitForFunction(() => skutt.counting === 0, null, { timeout: 9000 }); await ev(() => { P.play = true; }); const n = await ev(() => skutt.game.cleared); await page.waitForFunction(n => skutt.game.cleared >= n + 2, n, { timeout: 40000 }); console.log('rundan fortsatte');
  // Går barnet härifrån på riktigt avslutar någon rundan från pausen, och då är nästa runda lika svår
  await ev(() => { P.play = false; P.up = false; P.hand = 0; P.goal = 0; }); await mode(page, 'paus', 60000); await page.click('#pausMeny'); await mode(page, 'meny'); await page.waitForTimeout(800);
  assert.equal(await ev(() => JSON.stringify(skutt.who.skill)), skill); const id = await ev(() => skutt.who.id), stats = await ev(id => fetch(`/api/stats/${id}`).then(r => r.json()), id); assert.equal(stats.rounds[0].kvar ?? stats.rounds[0].meta?.kvar, 2, 'loggen räknar frågorna');
  assert.deepEqual(t.log.filter(l => l.startsWith('FEL')), []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5)); process.exitCode = 1; } finally { await t.close(); }
