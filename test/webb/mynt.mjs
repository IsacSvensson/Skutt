/* Mynten: vad en runda gav och hur långt det är kvar till sparmålet, startkorten och de köpta åkdonen i en runda. BILDER=mapp sparar bilder. */
import assert from 'node:assert/strict';
import { mode, newPlayer, start } from './lib.mjs';

const t = await start(process.env.BILDER ? { w: 1000, h: 700 } : {}), { page, db } = t, ev = (fn, a) => page.evaluate(fn, a), shots = process.env.BILDER, shot = n => shots && page.screenshot({ path: `${shots}/butik-${n}.png` });
const text = id => page.textContent('#' + id), pung = () => { const { mynt, ager, pa, mal, pal } = db.profiles()[0]; return { mynt, ager, pa, mal, pal }; }, rich = n => db.raw.prepare("UPDATE profiles SET butik = json_set(butik, '$.mynt', ?)").run(n);
const again = async () => { await page.reload(); await page.click('#spelare button:not(#nySpelare)'); await mode(page, 'meny'); };
const see = (what, arg) => page.waitForFunction(what, arg, { timeout: 8000 });
/* Avslutar rundan på en gång, som om den hade spelats framför kameran */
const finish = tally => ev(tally => { const g = skutt.game; g.byCamera = true; skutt.reader.base ??= { x: 0.5, y: 0.5, body: 0.4, hip: 0.5, shoulder: 0.3 }; Object.assign(g, { time: 600, clock: g.clock + 1, cleared: 80, total: 100, score: 900, hearts: 0 }); Object.assign(g.tally, tally); skutt.step(0.01); }, tally);

// En ny spelare har startsumman, och ett kort räcker den till
await newPlayer(page, 'Mynta'); assert.equal(await text('butikMynt'), '50'); assert.ok(await page.isVisible('#kortRad'));
await page.check('#kort-niva', { force: true }); assert.ok(await page.isDisabled('#kort-laddad'), 'två kort kostar mer än 50');

await ev(async () => { const { who } = (await import('/js/ui/spelare.js')).people, { save } = await import('/js/ui/spelare.js'); who.mal = 'raketrygg'; await save(who, { mal: who.mal }); });
// Startkortet betalas när rundan börjar. Rundan börjar på nivå 10 med noll poäng, utan boss på nivån och utan att varje hinder presenteras som nytt.
await page.click('#startTangent'); await mode(page, 'spel'); assert.deepEqual(await ev(() => { const g = skutt.game; return [g.level, g.score, g.hearts, g.bossDue, g.met.has('glid'), g.time < 5]; }), [10, 0, 3, 0, true, true]);
await see(() => skutt.who.mynt === 10); assert.equal(pung().mynt, 10);
// Resultatet: 10 minuter, en boss och en guldmedalj
await finish({ bosses: [[15, 1, 20, 2]], tracks: [['vinter', 45, 50]] }); await mode(page, 'slut'); await page.waitForSelector('#slutMynt:not([hidden])'); await see(() => document.getElementById('slutMyntSumma').textContent === '53');
assert.deepEqual(await ev(() => [...document.querySelectorAll('#slutMyntRader li')].map(l => l.textContent)), ['10 minuter+40', '1 besegrad boss+8', '1 guldmedalj+5']); assert.equal(await text('slutMyntSaldo'), 'Du har 63'); assert.match(await page.textContent('#slutMal small'), /Raketryggsäcken: 63 av 250, ungefär 4 rundor till/); await shot('resultat');
assert.equal(pung().mynt, 63); assert.equal(db.toplist('fjall', 'alla')[0].startniva, 10);
// Segerdansen kommer efter jublet
assert.equal(await ev(async () => { const s = await import('/js/ui/spelare.js'); s.setPlayer(Object.assign(s.people.who, { pa: { dans: 'snurra' } })); return (await import('/js/avatar.js')).dance; }), 'snurra'); await page.waitForTimeout(300); await shot('dans');
await page.click('#slutLista'); await see(() => /från 10/.test(document.getElementById('lista').textContent)); await page.click('#listTillbaka');
await page.click('#slutButik'); await mode(page, 'butik'); await page.click('#butikTillbaka'); await mode(page, 'slut'); await page.click('#slutMeny'); await mode(page, 'meny'); assert.ok(!(await page.isChecked('#kort-niva')), 'kortet gäller en runda');

// Köpta åkdon och draken
const { id } = db.profiles()[0]; rich(2000); db.buy(id, { varor: ['bmx', 'drake'] });
// Superkraft och färdmedel från start: det köpta åkdonet kommer, och draken springer med
rich(500); await again(); await page.check('#kort-fard', { force: true }); await page.check('#kort-laddad', { force: true }); await page.click('#startTangent'); await mode(page, 'spel');
assert.deepEqual(await ev(async () => [skutt.game.ride?.name, skutt.powerReady(), (await import('/js/samling.js')).palOnTrack().visible]), ['bmx', true, true]); await see(() => skutt.who.mynt === 420); assert.equal(pung().mynt, 420); await shot('runda');
// Ett färdmedel som man laddar för är också det köpta
assert.equal(await ev(() => { const g = skutt.game; g.ride = null; g.energy = skutt.CONFIG.stars.full; skutt.usePower('aka'); return g.ride.name; }), 'bmx');
await page.keyboard.press('Escape'); await page.click('#pausMeny'); await mode(page, 'meny'); await page.waitForTimeout(300); assert.equal(pung().mynt, 420, 'utan kamera blir det inga mynt');

// Svarar servern inte får man tillbaka mynten, men behåller kortet i rundan
await page.route('**/api/butik/*', r => r.abort()); await page.check('#kort-niva', { force: true }); await page.click('#startTangent'); await mode(page, 'spel'); await see(() => skutt.who.mynt === 420); assert.equal(await ev(() => skutt.game.level), 10); assert.equal(pung().mynt, 420); await page.unroute('**/api/butik/*');
await page.keyboard.press('Escape'); await page.click('#pausMeny'); await mode(page, 'meny');
// I tidsrundan och skateboardvärlden finns korten som inte passar inte att välja
await page.check('input[name=lage][value=tid]', { force: true }); assert.ok(!(await page.isVisible('#kortRad'))); await page.check('input[name=lage][value=fjall]', { force: true });
await page.check('input[name=miljo][value=skate]', { force: true }); await see(() => skutt.env.name === 'skate'); assert.ok(await page.isDisabled('#kort-fard'));

const bad = t.log.filter(l => !/ERR_FAILED|Startkorten betalades inte/.test(l)); assert.deepEqual(bad, []); assert.deepEqual(t.outside, []); await t.close(); console.log('ok: mynten och startkorten');
