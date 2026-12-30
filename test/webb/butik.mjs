/* Butiken: provhytten med alla varor, sparmålet, köp och kläder. Bredderna provas i butikbredd.mjs. Mynten och startkorten provas i mynt.mjs. BILDER=mapp sparar bilder. */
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
// Alla varor går att prova utan fel, och figuren har på sig just det man valde
for (const [id, plats, value] of await ev(() => Object.entries(skutt.CONFIG.butik.varor).filter(([, v]) => v.plats && v.plats !== 'van').map(([id, v]) => [id, v.plats, v.val ? Object.keys(v.val)[0] : id]))) {
  await ev(id => document.querySelector(`[data-vara=${id}]`).click(), id); await page.waitForTimeout(60); const on = await ev(async () => { const a = await import('/js/avatar.js'); return { spar: a.trail, dans: a.dance, brada: a.monster, akdon: skutt.ui.akdon }; }); if (plats in on) assert.equal(on[plats], value, id);
}
await page.click('#hyllval button:has-text("Drömsaker")'); await see(() => { const h = document.getElementById('hyllor'), r = document.querySelector('[data-vara=ufo]').getBoundingClientRect(); return r.top < h.getBoundingClientRect().bottom; }); await page.click('[data-vara=robothund]'); assert.equal(await ev(async () => (await import('/js/samling.js')).palOnTrack().userData.id), 'robothund');
await page.click('[data-vara=palhatt]'); assert.match(await text('varaVarfor'), /följeslagare/); assert.ok(await ev(async () => (await import('/js/samling.js')).palOnTrack().visible), 'räven provar');
await page.click('#butikTillbaka'); await mode(page, 'meny'); assert.ok(await ev(async () => !(await import('/js/samling.js')).palOnTrack()), 'räven var bara till låns'); assert.deepEqual(pung(), { mynt: 50, ager: [], pa: {}, mal: 'raketrygg', pal: null });

// Köp: mynten dras av servern och saken tas på. Sedan av och på igen.
rich(1800); await again(); await page.click('#visaButik'); await page.click('[data-vara=raketrygg]'); await page.click('#varaKop'); await see(() => skutt.who.ager.includes('raketrygg')); assert.deepEqual(pung(), { mynt: 1550, ager: ['raketrygg'], pa: { rygg: 'raketrygg' }, mal: null, pal: null });
await page.click('#varaKop:has-text("Ta av")'); await see(() => !skutt.who.pa.rygg); await page.click('#varaKop:has-text("Ta på")'); await page.waitForTimeout(300); assert.equal(pung().pa.rygg, 'raketrygg');
await page.click('[data-vara=monster]'); await page.check('input[name=utseende][value=rymd]', { force: true }); await page.click('#varaKop'); await see(() => skutt.who.pa.brada === 'rymd'); await page.check('input[name=utseende][value=blixt]', { force: true }); await page.waitForTimeout(300); assert.equal(pung().pa.brada, 'blixt'); await shot('monster');
await page.click('[data-vara=bmx]'); await page.click('#varaKop'); await see(() => skutt.who.pa.akdon === 'bmx'); await page.click('[data-vara=drake]'); await page.click('#varaKop'); await see(() => skutt.who.pal === 'drake'); await page.waitForTimeout(900); await shot('drake');
await page.click('[data-vara=palhatt]'); assert.equal(await text('varaVarfor'), 'Det saknas 20 mynt.'); assert.deepEqual([pung().mynt, pung().pal], [100, 'drake']); await page.click('#butikTillbaka');

const bad = t.log.filter(l => !/ERR_FAILED|Startkorten betalades inte/.test(l)); assert.deepEqual(bad, []); assert.deepEqual(t.outside, []); await t.close(); console.log('ok: butiken');
