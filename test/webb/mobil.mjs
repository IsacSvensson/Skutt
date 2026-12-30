/* Telefon: inget spiller över sin ruta, tangentbordet trycker inte ihop panelen, och under spelet är banan fri under rutan med nästa rörelse. BILDER= ger skärmbilder. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const dir = process.env.BILDER;
/* Text som är bredare än sin ruta, eller sticker ut utanför panelen. Genvägarna i butiken är en rad som man drar i sidled. */
const spills = page => page.evaluate(() => {
  const panel = document.querySelector('.panel:not([hidden]) .inre'), box = panel.getBoundingClientRect(), out = [];
  if (panel.scrollWidth > panel.clientWidth + 1) out.push('panelen går att dra i sidled');
  for (const el of panel.querySelectorAll('button,.seg span,.varldar span,.lagen strong,.bricka span,h2,legend,dt,dd')) {
    if (!el.offsetParent || el.closest('#hyllval')) continue; const r = document.createRange(); r.selectNodeContents(el); const t = r.getBoundingClientRect(), own = el.getBoundingClientRect();
    if (t.width && (t.left < own.left - 1 || t.right > own.right + 1 || own.right > box.right + 1 || own.left < box.left - 1)) out.push(el.textContent.trim().slice(0, 30));
  } return out;
});
const hits = (page, a, list) => page.evaluate(([a, list]) => { const r = s => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; }, p = r(a); return p && list.filter(s => { const q = r(s); return q && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1; }); }, [a, list]);
const HUD = ['#niva', '#poang', '#hjartan', '#energi', '#svit', '#knappar', '#pip'];
async function phone(w, h) {
  const t = await start({ w, h }), { page } = t, ev = (f, a) => page.evaluate(f, a), shot = n => dir && page.screenshot({ path: `${dir}/mobil-${w}-${n}.png` }), fits = async n => { await page.waitForTimeout(500); await shot(n); assert.deepEqual(await spills(page), [], `${n} i ${w} × ${h}`); };
  try {
    await page.waitForSelector('#nySpelare'); await fits('vem'); await page.click('#nySpelare'); await mode(page, 'ny'); await fits('ny');
    // Tangentbordet gör ytan låg. Panelen ska behålla bredden, och namnet ska synas.
    await page.setViewportSize({ width: w, height: Math.round(h * 0.54) }); await fits('tangentbord'); const name = await page.locator('#nyNamn').boundingBox(), room = await page.locator('#nyPanel').boundingBox(); assert.ok(room.width > w - 30 && name.y > 0 && name.y + name.height < h * 0.54, 'namnet syns ovanför tangentbordet'); await page.setViewportSize({ width: w, height: h });
    await page.fill('#nyNamn', 'Kalle'); await page.click('#nySpara'); await mode(page, 'meny');
    for (const m of ['djungel', 'godis', 'spel', 'musik', 'skate', 'halloween', 'vinter']) { await page.click(`label:has(> [value=${m}])`); await fits(`meny-${m}`); }
    const go = await page.locator('#startKamera').boundingBox(); assert.ok(go.y + go.height < h, 'startknappen syns utan att man bläddrar'); await ev(() => document.querySelector('[value=tid]').click()); await fits('tidsrunda'); await ev(() => document.querySelector('[value=fjall]').click());
    for (const [open, close] of [['#visaSamling', '#samlingTillbaka'], ['#visaLista', '#listTillbaka'], ['#visaButik', '#butikTillbaka']]) { await page.click(open); await fits(open.slice(1)); await page.click(close); await mode(page, 'meny'); }
    // Träningen: panelerna och texterna under ett pass
    await page.click('#visaTraning'); await mode(page, 'traning'); await fits('traning'); await page.click('#visaResan'); await mode(page, 'resan'); await fits('resan'); await page.click('#resanTillbaka'); await ev(() => document.querySelector('[name=trSort][value=kraft]').click()); await page.click('#trBand'); await fits('kraftval'); await page.click('#trKamera'); await page.click('#forslagStart'); await mode(page, 'trygg'); await fits('trygg'); await page.click('#tryggOk'); await mode(page, 'pass'); await page.waitForTimeout(500); await shot('pass');
    assert.deepEqual(await hits(page, '#passVad', ['#passKnappar', '#knappar', '#passTidRad']), []); assert.deepEqual(await hits(page, '#passKnappar', ['#knappar']), []); const line = await page.locator('#passKnappar').boundingBox(); assert.ok(line.x >= 0, 'knapparna får plats'); await ev(() => { skutt.loop.held = true; for (let i = 0; i < 188 * 20; i++) skutt.loop.tick(1 / 20, performance.now(), false); }); assert.deepEqual(await hits(page, '#passVagar', ['#passVad', '#passKnappar', '#passTidRad']), [], 'vägvalet krockar med något'); await shot('vagskal');
    await page.keyboard.press('Escape'); await mode(page, 'passpaus'); await fits('passpaus'); await page.click('#passTungt'); await fits('tungt'); await page.click('#passStanna'); await mode(page, 'passfraga'); await fits('passfraga'); await page.click('[data-felt=lagom]'); await mode(page, 'passklart'); await fits('passklart'); await page.click('#klartKlar'); await mode(page, 'traning'); await page.click('#visaDinaPass'); await mode(page, 'historik'); await fits('historik'); await page.click('#histTillbaka'); await ev(() => document.querySelector('[name=trSort][value=kraft]').click()); await page.click('#trBand'); await page.click('#trStart'); await mode(page, 'band'); await fits('band'); await page.click('#bandTillbaka'); await mode(page, 'traning'); await page.click('#trTillbaka'); await mode(page, 'meny'); await ev(() => { skutt.loop.held = false; });
    // Under spelet
    await page.click('#byt'); await page.click('#gast'); await ev(() => { document.querySelector('#startKamera').click(); }); await mode(page, 'kalibrering'); await fits('kalibrering'); await ev(() => document.querySelector('#kalibrera').click()); await mode(page, 'spel', 30000);
    await ev(() => { P.play = true; const g = skutt.game; g.safeUntil = 1e9; g.score = 12345; g.streak = 12; }); await page.waitForFunction(() => { const r = skutt.game.rows.find(r => !r.done); return !document.querySelector('#signal').hidden && +document.querySelector('#poang').textContent >= 12345 && r && -r.z / skutt.game.speed < 1.6; }, null, { timeout: 30000 }); await shot('spel');
    for (const part of ['#signal div', '#signal span']) assert.deepEqual(await hits(page, part, HUD), [], `${part} krockar med något`); const s = await page.locator('#signal').boundingBox(); console.log(w, 'rutan slutar vid', Math.round((s.y + s.height) / h * 100), '% av höjden'); assert.ok(s.y + s.height < h * 0.37, 'hindren syns under rutan');
    assert.deepEqual(await hits(page, '#poang', ['#knappar']), []); assert.deepEqual(await hits(page, '#hjartan', ['#pip', '#niva']), []);
    await ev(() => { const g = skutt.game; g.energy = 15; g.readyAt = g.time; }); await page.waitForSelector('#kraft:not([hidden])'); await shot('kraft'); assert.deepEqual(await hits(page, '#kraft', ['#pip', '#signal', '#niva']), []);
    await ev(() => { P.play = false; const g = skutt.game; g.safeUntil = 0; g.hearts = 1; }); await mode(page, 'slut', 60000); await fits('slut');
    assert.deepEqual([...new Set(t.log)], []);
  } catch (e) { await shot('fel'); throw new Error(`${w} × ${h}: ${e.message}`); } finally { await t.close(); }
}
/* Liggande telefon: rutan ryms ovanför hindren */
async function lying(w, h) {
  const t = await start({ w, h }), { page } = t, ev = f => page.evaluate(f);
  try {
    await page.waitForSelector('#gast:not([hidden])'); await page.click('#gast'); await ev(() => document.querySelector('#startKamera').click()); await mode(page, 'kalibrering'); await ev(() => document.querySelector('#kalibrera').click()); await mode(page, 'spel', 30000); await ev(() => { P.play = true; const g = skutt.game; g.safeUntil = 1e9; });
    await page.waitForFunction(() => { const r = skutt.game.rows.find(r => !r.done); return !document.querySelector('#signal').hidden && r && -r.z / skutt.game.speed < 1.6; }, null, { timeout: 30000 }); if (dir) await page.screenshot({ path: `${dir}/mobil-ligg-spel.png` });
    assert.deepEqual(await hits(page, '#signal div', HUD), [], 'rutan krockar med något');      // texten under cirkeln visas inte här const s = await page.locator('#signal').boundingBox(); console.log(w, 'rutan slutar vid', Math.round((s.y + s.height) / h * 100), '% av höjden'); assert.ok(s.y + s.height < h * 0.33, 'hindren syns under rutan'); assert.deepEqual(await hits(page, '#niva', ['#poangruta']), []); assert.deepEqual(await hits(page, '#hjartan', ['#pip']), []);
  } catch (e) { throw new Error(`${w} × ${h}: ${e.message}`); } finally { await t.close(); }
}
// STORLEK=320x568 kör bara den storleken
const only = process.env.STORLEK?.split('x').map(Number);
try { if (only) await phone(...only); else { await phone(360, 640); await phone(412, 780); await phone(320, 568); await lying(740, 330); } console.log('KLART'); } catch (e) { console.log('FEL', e.message); process.exitCode = 1; }
