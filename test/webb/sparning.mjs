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
  await page.click('#kalibrera'); await mode(page, 'spel'); const r = await page.evaluate(() => new Promise(ok => { skutt.game.safeUntil = 1e9; skutt.game.still.miss = () => null; const t0 = performance.now(); let n = 0; const f = now => { n++; if (now - t0 < 14000) requestAnimationFrame(f); else ok({ fps: Math.round(n / (now - t0) * 1000), nivå: skutt.kvalitet.now.name, läge: skutt.ui.mode, väntar: skutt.game.waiting }); }; requestAnimationFrame(f); }));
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

/* Processorn ser ingen under provet. Då används grafikkortet, men båda provas igen, högst tre gånger. */
await visit('osäkert prov', async page => {
  await page.route('**/js/kropp.js', r => r.fulfill({ contentType: 'text/javascript', body: pair(30, 30).replace('return { landmarks: [l]', "if (order[0] === 'CPU') return { landmarks: [], worldLandmarks: [] }; return { landmarks: [l]") })); await page.addInitScript(card); await page.addInitScript(light);
}, async page => {
  for (let n = 1; n <= 3; n++) {
    await page.waitForFunction(() => skutt.tracker.tried && !skutt.tracker.trial, null, { timeout: 30000 }); const c = await saved(page); console.log('osäkert prov', JSON.stringify(c)); assert.equal(c.val, 'GPU'); assert.equal(c.osaker, n);
    if (n === 1) { await page.click('#kalTillbaka'); await mode(page, 'meny'); } else { await page.reload(); await page.waitForSelector('#gast:not([hidden])'); await page.click('#gast'); }
    await page.click('#startKamera'); await mode(page, 'kalibrering', 60000); await page.waitForFunction(() => skutt.tracker.fps > 0); assert.equal(await page.evaluate(() => !!skutt.tracker.trial), n < 3, `efter ${n} prov`);
  }
});

/* Spårningen är långsam så länge spelet ritar ofta. Då ritas det glesare, och det blir kvar för att det hjälper. */
const SHARED = SLOW.replace('performance.now() - t < 45', 'performance.now() - t < (self.glest ? 40 : 130)').replace('export async', "new BroadcastChannel('prov').onmessage = e => { self.glest = e.data; }; export async");
await visit('glesare ritning', async page => {
  await page.route('**/js/kropp.js', r => r.fulfill({ contentType: 'text/javascript', body: SHARED })); await page.addInitScript(card); await page.addInitScript(light);
  await page.addInitScript(() => { const ch = new BroadcastChannel('prov'); setInterval(async () => { if (!window.skutt) return; skutt.kvalitet.set(0); const { pace } = await import('/js/tracker.js'); window.takt = pace; ch.postMessage(pace.gap > 0); }, 100); });
}, async page => {
  await page.waitForFunction(() => !skutt.tracker.trial, null, { timeout: 30000 }); await page.click('#kalibrera'); await mode(page, 'spel'); await page.evaluate(() => { skutt.game.safeUntil = 1e9; skutt.game.still.miss = () => null; });
  await page.waitForFunction(() => takt.log.length > 0, null, { timeout: 40000 }); const r = await page.evaluate(async () => { const { round } = await import('/js/ui/runda.js'), a = round.drawn, b = round.frames, t = performance.now(); await new Promise(ok => setTimeout(ok, 4000)); const s = (performance.now() - t) / 1000; return { ritas: (round.drawn - a) / s, varv: (round.frames - b) / s, steg: takt.log, läge: skutt.ui.mode }; });
  console.log('glesare ritning', JSON.stringify(r)); assert.equal(r.steg[0][3], 1); assert.ok(r.ritas > 20 && r.ritas < 34, `${r.ritas} bilder/s`); assert.ok(r.varv > r.ritas * 1.4, 'reglerna räknas lika ofta som förut'); assert.equal(r.läge, 'spel');
});
if (!process.exitCode) console.log('KLART');
