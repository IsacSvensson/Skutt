/* De nya hindren: tunneln, dubbelhindret, dikena och de som rör sig. MILJO=djungel väljer värld. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const t = await start(), { page } = t, ev = (f, a) => page.evaluate(f, a), dir = process.env.BILDER, miljo = process.env.MILJO ?? 'vinter', shot = n => dir && page.screenshot({ path: `${dir}/${miljo}-${n}.png` });
if (dir) await page.setViewportSize({ width: 1100, height: 700 });
try {
  await page.click('#gast'); await page.click(`label:has(> [value=${miljo}])`); await page.click('#bossRad'); await ev(() => { P.play = true; const c = snospurten.CONFIG; c.viewDistance = 45; Object.keys(c.intro).forEach(k => { c.intro[k] = 1; }); c.intro.start = 99; c.falling.share = 0; });
  await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel');
  // Hinder som glider eller skjuter upp ska vara färdiga i sin fil när signalen visas
  const still = await ev(async () => { const { kinds } = await import('/js/world.js'), rest = Object.values(kinds).filter(k => k.type === 'block' && (!k.move || k.move === 'faller')); rest.forEach(k => { k.type = 'vila'; }); return new Promise(ok => { const CONFIG = snospurten.CONFIG, seen = {}, bad = []; snospurten.game.safeUntil = 1e9; const p = snospurten.game.planner, own = p.pick; p.pick = list => (list.includes('block') ? 'block' : own.call(p, list));
    const id = setInterval(() => { for (const r of snospurten.game.rows) if (!r.done && r.type === 'block') { const eta = -r.z / snospurten.game.speed, there = r.items.every((o, i) => Math.abs(o.position.x - CONFIG.laneX[r.blocked[i]]) < 0.05 && o.scale.y > 0.97); if (eta > r.cue + 0.6 && !there) seen[r.kind] = 1; if (eta < r.cue - 0.1 && !there) bad.push(r.kind); } if (Object.keys(seen).length > 1) { clearInterval(id); p.pick = own; rest.forEach(k => { k.type = 'block'; }); ok({ seen: Object.keys(seen), bad }); } }, 30); }); });
  console.log('rör sig', still); assert.deepEqual(still.bad, []);
  // Bara tunnlar, sedan bara dubbelhinder. Spelaren följer signalerna.
  const only = async (name, set) => { await ev(set); await page.waitForFunction(() => snospurten.game.rows.filter(r => !r.done)[0]?.[window.want], null, { timeout: 30000 }); const a = await ev(() => { snospurten.game.hearts = 3; return { cleared: snospurten.game.cleared, total: snospurten.game.total }; });
    await page.waitForFunction(() => { const r = snospurten.game.rows.find(r => !r.done); return r?.[window.want] && r.z > -snospurten.game.speed * 0.9; }, null, { timeout: 20000 }); await shot(name); await page.waitForFunction(n => snospurten.game.total >= n, a.total + 4, { timeout: 40000 }); const b = await ev(() => ({ cleared: snospurten.game.cleared, total: snospurten.game.total })); console.log(name, `${b.cleared - a.cleared} av ${b.total - a.total}`); assert.ok(b.cleared - a.cleared >= b.total - a.total - 1); };
  await only('tunnel', () => { window.want = 'hold'; const c = snospurten.CONFIG; c.boss.every = 99; snospurten.game.energy = 0; c.stars.chance = 0; c.climb.holdFrom = 1; c.climb.hold = { start: 1, step: 0, limit: 1 }; c.climb.combo = { start: 0, step: 0, limit: 0 }; c.climb.levelTime = 1e6; const p = snospurten.game.planner; p.pick = list => (list.includes('high') ? 'high' : list[Math.floor(Math.random() * list.length)]); });
  await only('dubbel', () => { window.want = 'then'; const c = snospurten.CONFIG; c.climb.hold = { start: 0, step: 0, limit: 0 }; c.climb.mixFrom = 1; c.climb.mix = { start: 1, step: 0, limit: 1 }; });
  assert.deepEqual(t.outside, []); assert.deepEqual(t.log, []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5)); process.exitCode = 1; await shot('fel'); } finally { await t.close(); }
