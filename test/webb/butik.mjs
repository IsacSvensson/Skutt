/* Butiken: provhytten, sparmålet, köp och kläder. Sedan ryms allt på en smal telefon, och en gäst får titta men inte köpa. Mynten och startkorten provas i mynt.mjs. BILDER=mapp sparar bilder. */
import assert from 'node:assert/strict';
import { mode, newPlayer, start } from './lib.mjs';

const t = await start(process.env.BILDER ? { w: 1000, h: 700 } : {}), { page, db } = t, ev = (fn, a) => page.evaluate(fn, a), shots = process.env.BILDER, shot = n => shots && page.screenshot({ path: `${shots}/butik-${n}.png` });
const text = id => page.textContent('#' + id), pung = () => { const { mynt, ager, pa, mal, pal } = db.profiles()[0]; return { mynt, ager, pa, mal, pal }; }, rich = n => db.raw.prepare("UPDATE profiles SET butik = json_set(butik, '$.mynt', ?)").run(n);
const again = async () => { await page.reload(); await page.click('#spelare button:not(#nySpelare)'); await mode(page, 'meny'); };
const see = (what, arg) => page.waitForFunction(what, arg, { timeout: 8000 });

await newPlayer(page, 'Mynta');
// Provhytten: figuren får på sig manteln utan att den är köpt, och den går att spara till
await page.click('#visaButik'); await mode(page, 'butik'); await page.click('[data-vara=raketrygg]'); assert.match(await text('varaVarfor'), /saknas 200 mynt/); assert.ok(await page.isDisabled('#varaKop'));
await page.click('#varaSpara'); await see(() => document.querySelector('[data-vara=raketrygg]').classList.contains('mal')); await shot('spara');
await page.click('[data-vara=bmx]'); assert.equal(await ev(() => skutt.ui.akdon), 'bmx'); await page.waitForTimeout(400); await shot('bmx');
await page.click('[data-vara=palhatt]'); assert.match(await text('varaVarfor'), /följeslagare/); assert.ok(await ev(async () => (await import('/js/samling.js')).palOnTrack().visible), 'räven provar');
await page.click('#butikTillbaka'); await mode(page, 'meny'); assert.ok(await ev(async () => !(await import('/js/samling.js')).palOnTrack()), 'räven var bara till låns'); assert.deepEqual(pung(), { mynt: 50, ager: [], pa: {}, mal: 'raketrygg', pal: null });

// Köp: mynten dras av servern och saken tas på. Sedan av och på igen.
rich(1800); await again(); await page.click('#visaButik'); await page.click('[data-vara=raketrygg]'); await page.click('#varaKop'); await see(() => skutt.who.ager.includes('raketrygg')); assert.deepEqual(pung(), { mynt: 1550, ager: ['raketrygg'], pa: { rygg: 'raketrygg' }, mal: null, pal: null });
await page.click('#varaKop:has-text("Ta av")'); await see(() => !skutt.who.pa.rygg); await page.click('#varaKop:has-text("Ta på")'); await page.waitForTimeout(300); assert.equal(pung().pa.rygg, 'raketrygg');
await page.click('[data-vara=monster]'); await page.check('input[name=monster][value=rymd]', { force: true }); await page.click('#varaKop'); await see(() => skutt.who.pa.brada === 'rymd'); await page.check('input[name=monster][value=blixt]', { force: true }); await page.waitForTimeout(300); assert.equal(pung().pa.brada, 'blixt'); await shot('monster');
await page.click('[data-vara=bmx]'); await page.click('#varaKop'); await see(() => skutt.who.pa.akdon === 'bmx'); await page.click('[data-vara=drake]'); await page.click('#varaKop'); await see(() => skutt.who.pal === 'drake'); await page.waitForTimeout(900); await shot('drake');
await page.click('[data-vara=palhatt]'); assert.equal(await text('varaVarfor'), 'Det saknas 20 mynt.'); assert.deepEqual([pung().mynt, pung().pal], [100, 'drake']); await page.click('#butikTillbaka');

// Allt ryms på en smal telefon, på höjden och på bredden
for (const [w, h] of [[320, 568], [390, 844], [844, 390], [1280, 720]]) {
  await page.setViewportSize({ width: w, height: h }); await page.click('#visaButik'); await page.click('[data-vara=guldcykel]'); await page.waitForTimeout(500); await shot(w);
  const box = await ev(() => { const r = q => document.querySelector(q).getBoundingClientRect(), p = document.querySelector('#butikPanel .inre'), k = r('#varaKop'), i = r('#butikPanel .inre'); return { wide: p.scrollWidth - p.clientWidth, over: k.bottom - i.bottom, shelf: r('#hyllor').height, right: i.right - innerWidth }; });
  assert.ok(box.wide <= 0 && box.over <= 0 && box.right <= 0 && box.shelf > 90, `${w} × ${h}: ${JSON.stringify(box)}`); await page.click('#butikTillbaka');
  const menu = await ev(() => { const p = document.querySelector('#menyPanel .inre'); return p.scrollWidth - p.clientWidth; }); assert.ok(menu <= 0, `menyn ${w}: ${menu}`);
}
// En gäst kan titta och prova men inte köpa
await page.click('#byt'); await page.click('#gast'); await mode(page, 'meny'); assert.ok(!(await page.isVisible('#kortRad')) && !(await page.isVisible('#butikMynt'))); await page.click('#visaButik'); await page.click('[data-vara=krona]'); assert.match(await text('varaVarfor'), /gäst/); assert.ok(!(await page.isVisible('#varaKop')) && !(await page.isVisible('#varaSpara')));

const bad = t.log.filter(l => !/ERR_FAILED|Startkorten betalades inte/.test(l)); assert.deepEqual(bad, []); assert.deepEqual(t.outside, []); await t.close(); console.log('ok: butiken');
