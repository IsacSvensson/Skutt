/* Kroppsspårningen sköts av en egen tråd. Med den riktiga modellen: tråden startar, och sidan klarar sig även utan den.
   Med en långsam låtsasmodell och ett grafikkort som aldrig är flaskhalsen: spelet flyter och bilden behåller högsta nivån. Kräver posemodellen. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
async function visit(name, prepare, play) {
  const t = await start({ body: false, args }), { page } = t;
  try {
    await prepare(page); await page.reload(); await page.waitForSelector('#gast:not([hidden])'); await page.click('#gast'); await page.click('#startKamera'); await mode(page, 'kalibrering', 60000);
    await page.waitForFunction(() => skutt.tracker.fps > 0, null, { timeout: 30000 }); await play(page); assert.deepEqual(t.outside, []);
  } catch (e) { console.log('FEL', name, e.message, t.log.slice(-5)); process.exitCode = 1; } finally { await t.close(); }
}
const state = page => page.evaluate(() => { const { thread, delegate, cost } = skutt.tracker; return { thread, delegate, cost: Math.round(cost) }; });

const card = () => { const G = WebGL2RenderingContext.prototype, get = G.getParameter; G.getParameter = function (p) { return p === 37446 ? 'Vanligt grafikkort' : get.call(this, p); }; };
await visit('egen tråd', page => page.addInitScript(card), async page => {
  const s = await state(page); console.log('riktig modell', JSON.stringify(s)); assert.equal(s.thread, true);
  // Tråden stannar mitt i: ett meddelande i menyn, och sedan går det att starta igen
  await page.evaluate(() => { skutt.tracker.landmarker.answer = { error: 'påhittat fel' }; }); await mode(page, 'meny'); assert.match(await page.textContent('#menyFel'), /stannade/);
  await page.click('#startKamera'); await mode(page, 'kalibrering', 60000); assert.equal((await state(page)).thread, true); console.log('går att starta igen');
});
await visit('utan tråd', async page => { await page.addInitScript(card); await page.addInitScript(() => { window.Worker = class { constructor() { throw new Error('inga trådar här'); } }; }); }, async page => { const s = await state(page); console.log('utan tråd', JSON.stringify(s)); assert.equal(s.thread, false); });

/* 45 ms per bild, som på en vanlig bärbar dator */
const SLOW = `export async function startPose(u, w, m, order) { const pt = (x, y) => ({ x, y, z: 0, visibility: 0.95 });
  return { delegate: order[0], landmarker: { close() {}, detectForVideo() { const t = performance.now(); while (performance.now() - t < 45); const l = Array.from({ length: 33 }, () => pt(0.5, 0.25));
    for (const [i, x, y] of [[11, 0.06, 0.35], [12, -0.06, 0.35], [13, 0.08, 0.45], [14, -0.08, 0.45], [15, 0.08, 0.53], [16, -0.08, 0.53], [23, 0.04, 0.56], [24, -0.04, 0.56], [25, 0.04, 0.73], [26, -0.04, 0.73], [27, 0.04, 0.9], [28, -0.04, 0.9]]) l[i] = pt(0.5 + x, y); return { landmarks: [l], worldLandmarks: [l] }; } } }; }`;
await visit('långsam modell', async page => {
  await page.route('**/js/kropp.js', r => r.fulfill({ contentType: 'text/javascript', body: SLOW }));
  await page.addInitScript(card); await page.addInitScript(() => { const G = WebGL2RenderingContext.prototype; for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[n] = () => {}; });
}, async page => {
  await page.click('#kalibrera'); await mode(page, 'spel'); const r = await page.evaluate(() => new Promise(ok => { skutt.game.safeUntil = 1e9; const t0 = performance.now(); let n = 0; const f = now => { n++; if (now - t0 < 14000) requestAnimationFrame(f); else ok({ fps: Math.round(n / (now - t0) * 1000), nivå: skutt.kvalitet.now.name, läge: skutt.ui.mode, väntar: skutt.game.waiting }); }; requestAnimationFrame(f); }));
  const s = await state(page); console.log('långsam modell', JSON.stringify({ ...s, ...r })); assert.ok(s.cost > 35); assert.ok(r.fps > 45, `${r.fps} bilder/s`); assert.equal(r.nivå, 'hög'); assert.equal(r.väntar, false); assert.equal(r.läge, 'spel');
});

/* Grafikkortet är snabbt och processorn långsam: båda provas, den snabba väljs, och nästa gång startas bara den */
const pair = (gpu, cpu) => SLOW.replace('performance.now() - t < 45', `performance.now() - t < (order[0] === 'GPU' ? ${gpu} : ${cpu})`).replace('{ const pt', `{ if (order.includes('GPU') && ${gpu} < 0) { if (order.length < 2) throw new Error('inget grafikkort här'); order = ['CPU']; } const pt`);
const light = () => { const G = WebGL2RenderingContext.prototype; for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[n] = () => {}; }, saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('skutt.sparning')));
/* more = extra kontroller efter valet. Svarar den true ska båda provas igen nästa gång. */
async function contest(name, [gpu, cpu], want, both, more) {
  await visit(name, async page => { await page.route('**/js/kropp.js', r => r.fulfill({ contentType: 'text/javascript', body: pair(gpu, cpu) })); await page.addInitScript(card); await page.addInitScript(light); }, async page => {
    await page.waitForFunction(() => !skutt.tracker.trial, null, { timeout: 30000 }); const s = await state(page), c = await saved(page); console.log(name, JSON.stringify({ ...s, ...c })); assert.equal(s.delegate, want); assert.equal(c.val, want); assert.equal(Object.keys(c.ms).length, both ? 2 : 0);
    await page.waitForTimeout(2500); assert.equal(await page.evaluate(() => skutt.ui.mode), 'kalibrering', 'spårningen fortsätter efter valet'); const fps = await page.evaluate(() => skutt.tracker.fps); console.log('  spårning', fps.toFixed(1), 'per sekund'); const again = !!await more?.(page, fps);
    await page.reload(); await page.waitForSelector('#gast:not([hidden])'); await page.click('#gast'); await page.click('#startKamera'); await mode(page, 'kalibrering', 60000); await page.waitForFunction(() => skutt.tracker.fps > 0); assert.equal(await page.evaluate(() => !!skutt.tracker.trial), again, 'provas bara igen när valet har glömts');
    await page.waitForFunction(() => !skutt.tracker.trial, null, { timeout: 30000 }); assert.equal((await state(page)).delegate, want); assert.equal((await saved(page)).val, want);
  });
}
await contest('grafikkortet snabbast', [30, 120], 'GPU', true, (page, fps) => { assert.ok(fps > 12, 'snabbare än på processorn'); });
await contest('processorn snabbast', [120, 30], 'CPU', true, async page => {
  // Går det långsamt länge glöms valet, och båda provas när kameran startas nästa gång
  await page.evaluate(() => { skutt.tracker.tried = { CPU: 5, GPU: 6 }; }); await page.waitForFunction(() => localStorage.getItem('skutt.sparning') === null, null, { timeout: 20000 }); return true;
});
await contest('grafikkortet går inte att använda', [-1, 30], 'CPU', false);
if (!process.exitCode) console.log('KLART');
