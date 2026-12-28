/* Hindren som faller från himlen: skuggan syns i god tid, saken landar i rätt fil långt före figuren, och signalen går att följa.
   MILJO=djungel väljer värld och BILDER=mapp sparar bilder. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const t = await start(), { page } = t, ev = (f, a) => page.evaluate(f, a), dir = process.env.BILDER, miljo = process.env.MILJO ?? 'vinter', shot = n => dir && page.screenshot({ path: `${dir}/${miljo}-${n}.png` });
// Fryser spelet precis när villkoret blir sant, så att bilden visar rätt ögonblick
const freeze = async (f, n) => { await page.waitForFunction(f, null, { timeout: 60000, polling: 'raf' }); if (!dir) return; await ev(() => { window.raf ??= requestAnimationFrame; window.kept = []; window.requestAnimationFrame = f => kept.push(f); }); await page.waitForTimeout(150); await shot(n); await ev(() => { window.requestAnimationFrame = raf; kept.forEach(f => raf(f)); }); };
if (dir) await page.setViewportSize({ width: 1100, height: 700 });
try {
  await page.click('#gast'); await page.click(`label:has(> [value=${miljo}])`); for (const r of ['#bossRad', '#egenRad', '#jaktRad', '#bonusRad']) await page.click(r);
  await ev(() => { P.play = true; const c = snospurten.CONFIG; c.viewDistance = 45; c.tricks.first = 1e9; c.falling.share = 1; Object.assign(c.intro, { faller: 1, tva: 1 }); c.stars.chance = 0; c.climb.levelTime = 1e6; c.climb.gap = { start: 2.1, step: 0, limit: 2.1 }; c.climb.twoLanes = { start: 0.6, step: 0, limit: 0.6 }; });
  await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel');
  await ev(async () => {
    const { spots } = await import('/js/effekter.js'), { CONFIG, game: g } = snospurten, w = window.fall = { rows: 0, two: 0, kinds: {}, bad: [], shade: 9, still: 9 }, p = g.planner, own = p.pick; p.pick = list => (list.includes('block') ? 'block' : own.call(p, list));
    const look = () => { requestAnimationFrame(look); g.hearts = 3; g.rows.forEach((r, i) => { if (r.falls && g.rows[i - 1]?.falls) w.bad.push('två fallande i rad'); }); for (const r of g.rows) if (r.falls && !r.done) {
      const eta = -r.z / g.speed; w.kinds[r.kind] = 1;
      r.items.forEach((o, i) => {
        const x = CONFIG.laneX[r.blocked[i]], s = spots.find(q => q.dark.visible && q.ring.visible && Math.abs(q.dark.position.x - x) < 0.01 && Math.abs(q.dark.position.z - r.z) < 0.6), up = o.visible && o.position.y > 0.01, seen = r.seen ??= {};
        if (s && seen[i] == null) seen[i] = eta;
        if (up && seen[i] == null) w.bad.push('faller utan skugga ' + r.kind);
        if (Math.abs(o.position.x - x) > 0.01) w.bad.push('fel fil ' + r.kind);
        if (!up && o.visible) { r.down ??= {}; r.down[i] ??= eta; }
        if (eta < 0.6 && (!o.visible || up)) w.bad.push('har inte landat ' + r.kind);
      });
      if (eta < 0.3 && !r.counted) { r.counted = true; w.rows++; if (r.items.length > 1) w.two++; w.shade = Math.min(w.shade, ...Object.values(r.seen ?? { 0: 0 })); w.still = Math.min(w.still, ...Object.values(r.down ?? { 0: 0 })); }
    } }; look();
  });
  const when = f => page.waitForFunction(f, null, { timeout: 60000, polling: 'raf' });
  await freeze(() => { const g = snospurten.game, r = g.rows.find(r => !r.done && r.falls); return r && -r.z / g.speed < r.cue - 0.25 && !r.items.some(o => o.visible); }, 'skugga');
  await freeze(() => snospurten.game.rows.find(r => !r.done && r.falls)?.items.some(o => o.visible && o.position.y > 1 && o.position.y < 7), 'faller');
  await freeze(() => snospurten.game.rows.find(r => !r.done && r.falls)?.items.every(o => o.userData.hit), 'landat');
  await when(() => window.fall.rows >= 8 && window.fall.two > 0 && Object.keys(window.fall.kinds).length > 1);
  const r = await ev(() => ({ ...window.fall, cleared: snospurten.game.cleared, total: snospurten.game.total })); console.log(JSON.stringify(r));
  assert.deepEqual(r.bad, []); assert.equal(Object.keys(r.kinds).length, 2); assert.ok(r.shade > 1.8, 'skuggan syns för sent'); assert.ok(r.still > 0.6, 'landar för sent'); assert.ok(r.cleared >= r.total - 2, `${r.cleared} av ${r.total}`);
  await page.keyboard.press('Escape'); await page.click('#pausMeny'); await page.waitForTimeout(300); assert.equal(await ev(async () => (await import('/js/effekter.js')).spots.filter(s => s.dark.visible).length), 0, 'inga skuggor kvar i menyn');
  assert.deepEqual(t.outside, []); assert.deepEqual([...new Set(t.log)], []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5), JSON.stringify(await ev(() => window.fall).catch(() => null))); process.exitCode = 1; await shot('fel'); } finally { await t.close(); }
