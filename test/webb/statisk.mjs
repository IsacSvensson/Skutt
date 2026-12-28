/* Den statiska versionen, som på GitHub Pages: ligger i en undermapp, ingen server svarar på anrop, allt sparas i webbläsaren. Bygger dist/ på nytt i en egen mapp. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { build } from '../../scripts/statisk.mjs';
import { start, mode, newPlayer, hands } from './lib.mjs';
const dir = await mkdtemp(join(tmpdir(), 'sno-')), { out } = await build(join(dir, 'dist')), BASE = '/web-terminal/', missing = [], kinds = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const site = createServer(async (req, res) => { const path = new URL(req.url, 'http://x').pathname, file = path.startsWith(BASE) && join(out, path.slice(BASE.length) || 'index.html'), body = file && await readFile(file).catch(() => null); if (!body) { missing.push(`${req.method} ${path}`); res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': kinds[extname(file)] ?? 'application/octet-stream' }); res.end(body); });
await new Promise(r => site.listen(0, r)); const t = await start({ url: `http://localhost:${site.address().port}${BASE}`, w: 1000, h: 700 }), { page } = t, shots = process.env.BILDER, shot = n => shots && page.screenshot({ path: `${shots}/${n}.png` });
try {
  await page.waitForSelector('#nySpelare'); assert.equal(await page.locator('text=För föräldrar').count(), 0); await newPlayer(page, 'Räven');
  await page.evaluate(() => { P.play = true; skutt.CONFIG.boss.every = 99; });
  await page.click('#startKamera'); await mode(page, 'kalibrering'); await hands(page, 'räknar'); await mode(page, 'spel', 40000); assert.equal(await page.evaluate(() => skutt.game.curve.searching), true);
  await page.waitForFunction(() => skutt.game.cleared >= 3 && skutt.game.time > skutt.CONFIG.adaptive.short, null, { timeout: 120000 });      // en kortare runda räknas inte för en ny spelare
  await page.evaluate(() => { P.play = false; }); await mode(page, 'slut', 90000); await page.waitForSelector('#placering:not([hidden])');
  assert.match(await page.textContent('#slutTid'), /^\d+:\d\d$/); assert.match(await page.textContent('#placering'), /Plats 1/); await shot('statisk-slut'); const skill = await page.evaluate(() => skutt.who.skill); console.log('svårigheten efter första rundan', skill, await page.textContent('#slutTid')); assert.equal(skill.rounds, 1);
  // Allt finns kvar när sidan öppnas igen, och nästa runda utgår från det
  await page.evaluate(() => { localStorage.setItem('snospurten.prov', 'med'); localStorage.setItem('snospurten.spelare', 'gammal'); }); const kept = await page.evaluate(() => localStorage.getItem('skutt.spelare'));
  await page.reload(); await page.waitForSelector('#nySpelare'); assert.deepEqual(await page.evaluate(() => ['skutt.prov', 'skutt.spelare', 'snospurten.prov'].map(k => localStorage.getItem(k))), ['med', kept, null], 'det gamla namnets inställningar följer med, men skriver inte över nya'); await page.click('#spelare button:has-text("Räven")'); await mode(page, 'meny'); assert.deepEqual(await page.evaluate(() => skutt.who.skill), skill); assert.ok(await page.evaluate(() => skutt.who.limits.jump > 0));
  await page.click('#visaLista'); await page.waitForSelector('#lista li'); assert.match(await page.textContent('#lista'), /Räven/); await page.click('#listTillbaka');
  await page.click('#startTangent'); await mode(page, 'spel'); assert.equal(await page.evaluate(() => skutt.game.curve.top), skill.top); await page.keyboard.press('Escape'); await page.click('#pausMeny'); await mode(page, 'meny'); assert.deepEqual(await page.evaluate(() => skutt.who.skill), skill, 'utan kamera ändras inget');
  // Kroppsspårningen på riktigt: modellen laddas ur mappen och får köras trots den stränga regeln för sidan
  const real = await page.evaluate(async () => { const S = skutt, before = S.tracker.landmarker; S.tracker.landmarker = null; const src = document.querySelector('script[type=module]').src; await (await import(new URL('tracker.js', src))).loadTracker(() => {}); const ok = !!S.tracker.landmarker && S.tracker.landmarker !== before; S.tracker.landmarker.close(); S.tracker.landmarker = before; return [ok, S.tracker.delegate]; }); console.log('kroppsspårningen', real); assert.ok(real[0]);
  // Ta bort spelaren
  await page.click('#andra'); await mode(page, 'ny'); await shot('statisk-omkladning'); await page.click('#taBort'); await page.waitForSelector('#bortDialog[open]'); await shot('statisk-tabort'); await page.click('#bortNej'); await page.click('#taBort'); await page.click('#bortJa'); await mode(page, 'vem'); await page.waitForSelector('#nySpelare'); assert.equal(await page.locator('#spelare button').count(), 1);
  assert.deepEqual(missing, []); assert.deepEqual(t.outside, [], 'anrop utanför mappen'); assert.deepEqual(t.log.filter(l => !/Graph successfully started/.test(l)), []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, missing, t.log.slice(-5)); process.exitCode = 1; await shot('fel'); } finally { await t.close(); site.close(); site.closeAllConnections(); await rm(dir, { recursive: true }); }
