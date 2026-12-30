/* Spelet som app: inget hamnar under kamerahålet eller systemets streck, och notisen om en ny version syns bara när inget pågår. BILDER=mapp sparar bilder. */
import assert from 'node:assert/strict';
import { start, mode, newPlayer } from './lib.mjs';
const dir = process.env.BILDER;
/* Synliga delar som sticker ut i kanten som telefonen tar */
const under = (page, e) => page.evaluate(e => [...document.querySelectorAll('.panel:not([hidden]) .inre,#nyVersion,#poangruta,#hjartan,#energi,#knappar button,#mitten>*,#pip,#kraft,#passVad,#passKnappar,#passTidRad')].filter(el => { if (!el.checkVisibility({ visibilityProperty: true })) return false; const r = el.getBoundingClientRect(); return r.width && r.height && (r.left < e.left - 0.5 || r.top < e.top - 0.5 || r.right > innerWidth - e.right + 0.5 || r.bottom > innerHeight - e.bottom + 0.5); }).map(el => el.id || el.closest('.panel')?.dataset.panel), e);
const crash = page => page.evaluate(() => { const a = document.getElementById('nyVersion').getBoundingClientRect(); return [...document.querySelectorAll('.panel:not([hidden]) .inre,.panel:not([hidden]) h1,#ljud')].filter(el => { const b = el.getBoundingClientRect(); return b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }).map(el => el.id || el.className || el.tagName); });

async function edges(w, h, e) {
  const t = await start({ w, h }), { page } = t, name = `${w}x${h}`, shot = n => dir && page.screenshot({ path: `${dir}/app-${name}-${n}.png` }), ok = async n => { await page.waitForTimeout(450); await shot(n); assert.deepEqual(await under(page, e), [], `${n} i ${name}`); };
  try {
    await page.route('**/api/health', r => r.fulfill({ json: { ok: true, version: '99.0.0' } })); const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: e }); await page.waitForSelector('#nyVersion:not([hidden])', { timeout: 15000 });
    assert.equal(await page.evaluate(() => { const d = document.createElement('div'); d.style.paddingLeft = 'env(safe-area-inset-left)'; document.body.append(d); const p = parseFloat(getComputedStyle(d).paddingLeft); d.remove(); return p; }), e.left, 'kanten är påslagen'); await ok('vem'); assert.deepEqual(await crash(page), [], 'notisen täcker inget');
    await newPlayer(page, 'Hålet'); await ok('meny'); assert.deepEqual(await crash(page), [], 'notisen täcker inget i menyn'); await page.click('#visaButik'); await ok('butik'); assert.ok(!(await page.isVisible('#nyVersion'))); await page.click('#butikTillbaka'); await mode(page, 'meny');
    await page.evaluate(() => { P.play = true; }); await page.click('#startKamera'); await mode(page, 'kalibrering'); await ok('kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel', 90000); await page.evaluate(() => { const g = skutt.game; g.safeUntil = 1e9; g.energy = 15; g.readyAt = g.time; }); await page.waitForSelector('#kraft:not([hidden])'); await ok('spel'); assert.ok(!(await page.isVisible('#nyVersion')), 'aldrig under en runda');
    const mid = await page.evaluate(() => { const r = document.getElementById('mitten').getBoundingClientRect(); return (r.left + r.right) / 2 / innerWidth; }); assert.ok(Math.abs(mid - 0.5) < 0.01, 'signalerna står mitt över figuren'); await page.keyboard.press('Escape'); await mode(page, 'paus'); await ok('paus'); assert.ok(!(await page.isVisible('#nyVersion')), 'inte i pausen heller');
    assert.deepEqual([...new Set(t.log)], []); console.log('kanterna', name);
  } catch (err) { await shot('fel'); throw err; } finally { await t.close(); }
}
async function notice() {
  const t = await start({ w: 700, h: 420 }), { page } = t, ev = (f, a) => page.evaluate(f, a); let asked = 0, version = null;
  try {
    await page.route('**/api/health', async r => { asked++; if (version) return r.fulfill({ json: { ok: true, version } }); await r.continue(); });
    const now = () => ev(async () => { skutt.CONFIG.uppdatering.varje = 0; document.dispatchEvent(new Event('visibilitychange')); await new Promise(r => setTimeout(r, 400)); return !document.getElementById('nyVersion').hidden; });
    await page.click('#gast'); await mode(page, 'meny'); assert.equal(await now(), false, 'samma version: tyst'); assert.ok(asked > 0); version = '99.0.0';
    // Under rundan frågar spelet inte ens
    await ev(() => document.querySelector('#startTangent').click()); await mode(page, 'spel', 30000); const n = asked; assert.equal(await now(), false); assert.equal(asked, n, 'ingen fråga under en runda'); await page.keyboard.press('Escape'); await mode(page, 'paus'); assert.equal(await now(), false); assert.equal(asked, n);
    await page.click('#pausMeny'); await mode(page, 'meny'); assert.equal(await now(), true, 'tillbaka i menyn syns den'); assert.ok(await page.isVisible('#uppdatera'));
    await ev(() => { window.gammal = true; }); await page.click('#uppdatera'); await page.waitForFunction(() => !window.gammal && window.skutt && !document.body.dataset.byter, null, { timeout: 20000 }); assert.equal(await now(), false, 'den som just har tryckt får inte frågan direkt igen');
    version = '99.0.1'; assert.equal(await now(), true, 'men en ännu nyare version syns'); assert.deepEqual([...new Set(t.log)], []); console.log('notisen');
  } finally { await t.close(); }
}
const PARTS = { sta: () => edges(390, 844, { top: 59, right: 0, bottom: 34, left: 0 }), ligg: () => edges(844, 390, { top: 0, right: 59, bottom: 21, left: 59 }), ena: () => edges(915, 412, { top: 0, right: 0, bottom: 0, left: 48 }), notis: notice };
for (const p of process.env.DEL ? [process.env.DEL] : Object.keys(PARTS)) await PARTS[p]();
console.log('KLART');
