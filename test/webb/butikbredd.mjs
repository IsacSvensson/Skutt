/* Butiken och menyn på telefon och dator: allt ryms, och en gäst får titta men inte köpa. BILDER=mapp sparar bilder. */
import assert from 'node:assert/strict';
import { mode, newPlayer, start } from './lib.mjs';

const t = await start(process.env.BILDER ? { w: 1000, h: 700 } : {}), { page, db } = t, ev = (fn, a) => page.evaluate(fn, a), shots = process.env.BILDER, shot = n => shots && page.screenshot({ path: `${shots}/butik-${n}.png` });
const text = id => page.textContent('#' + id), pung = () => { const { mynt, ager, pa, mal, pal } = db.profiles()[0]; return { mynt, ager, pa, mal, pal }; }, rich = n => db.raw.prepare("UPDATE profiles SET butik = json_set(butik, '$.mynt', ?)").run(n);
const again = async () => { await page.reload(); await page.click('#spelare button:not(#nySpelare)'); await mode(page, 'meny'); };
const see = (what, arg) => page.waitForFunction(what, arg, { timeout: 8000 });

await newPlayer(page, 'Mynta');
// Allt ryms på en smal telefon, på höjden och på bredden
for (const [w, h] of [[320, 568], [390, 844], [844, 390], [1280, 720]]) {
  await page.setViewportSize({ width: w, height: h }); await page.click('#visaButik'); await page.click('[data-vara=monster]'); const fel = await ev(() => [...document.querySelectorAll('#varaVal span, .vara span, .vara .mynt')].filter(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width > e.parentElement.getBoundingClientRect().width + 1; }).map(e => e.textContent)); assert.deepEqual(fel, [], `text som inte ryms i ${w}`); await shot('val-' + w); await page.click('[data-vara=guldcykel]'); await page.waitForTimeout(500); await shot(w);
  const box = await ev(() => { const r = q => document.querySelector(q).getBoundingClientRect(), p = document.querySelector('#butikPanel .inre'), k = r('#varaKop'), i = r('#butikPanel .inre'); return { wide: p.scrollWidth - p.clientWidth, over: k.bottom - i.bottom, shelf: r('#hyllor').height, right: i.right - innerWidth }; });
  assert.ok(box.wide <= 0 && box.over <= 0 && box.right <= 0 && box.shelf > 90, `${w} × ${h}: ${JSON.stringify(box)}`); await page.click('#butikTillbaka');
  const menu = await ev(() => { const p = document.querySelector('#menyPanel .inre'); return p.scrollWidth - p.clientWidth; }); assert.ok(menu <= 0, `menyn ${w}: ${menu}`);
}
// En gäst kan titta och prova men inte köpa
await page.click('#byt'); await page.click('#gast'); await mode(page, 'meny'); assert.ok(!(await page.isVisible('#kortRad')) && !(await page.isVisible('#butikMynt'))); await page.click('#visaButik'); await page.click('[data-vara=krona]'); assert.match(await text('varaVarfor'), /gäst/); assert.ok(!(await page.isVisible('#varaKop')) && !(await page.isVisible('#varaSpara')));

const bad = t.log.filter(l => !/ERR_FAILED|Startkorten betalades inte/.test(l)); assert.deepEqual(bad, []); assert.deepEqual(t.outside, []); await t.close(); console.log('ok: butiken i alla bredder');
