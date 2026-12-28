/* Hindren introduceras lite i taget: spelar sex snabba nivåer och ser vilka sorter som kommer på vilken nivå. MILJO=djungel väljer värld. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const t = await start(), { page } = t, ev = (f, a) => page.evaluate(f, a), miljo = process.env.MILJO ?? 'vinter';
try {
  await page.click('#gast'); await page.click(`label:has(> [value=${miljo}])`); for (const r of ['#bossRad', '#egenRad', '#jaktRad', '#bonusRad']) await page.click(r);
  await ev(async () => { P.play = true; const c = snospurten.CONFIG; c.viewDistance = 40; c.stars.chance = 0; c.climb.levelTime = 9; for (const k of ['gap', 'cue']) c.climb[k] = { start: 1.8, step: 0, limit: 1.8 };
    const { groupOf } = await import('/js/rules.js'), { kinds } = await import('/js/world.js'), w = window.nytt = { first: {}, bad: [], news: [], level1: {} }, g = snospurten.game;
    const look = () => { requestAnimationFrame(look); if (g.auto) return; g.hearts = 3; for (const r of g.rows) { if (r.noted) continue; r.noted = true; for (const id of [r.kind, r.thenKind]) { if (!id) continue; const s = groupOf(kinds[id]); w.first[s] ??= r.level; if ((c.intro[s] ?? 1) > r.level) w.bad.push(`${id} på nivå ${r.level}`); if (r.level === 1) (w.level1[kinds[id].type] ??= {})[id] = 1; if (r.falls && r.items.length > 1 && r.level < c.intro.tva) w.bad.push('två föll på nivå ' + r.level); } }
      const text = document.querySelector('#rakna, #stort, #siffra')?.textContent; if (text && w.news.at(-1) !== text) w.news.push(text); }; look(); });
  await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel');
  await page.waitForFunction(() => snospurten.game.level > 6, null, { timeout: 120000 }); const r = await ev(() => nytt); console.log(JSON.stringify(r)); const { intro } = await ev(() => snospurten.CONFIG);
  assert.deepEqual(r.bad, []); for (const l of Object.values(r.level1)) assert.ok(Object.keys(l).length <= intro.start);
  for (const s of ['rullar', 'tunnel', 'faller', 'glid', 'dike', 'upp']) assert.ok(r.first[s] <= intro[s] + (s === 'tunnel' ? 3 : 1),   // tunneln väntar på ett ensamt högt hinder, och här ryms bara fyra, fem hinder per nivå
      `${s} kom först på nivå ${r.first[s]}`);
  assert.deepEqual([...new Set(t.log)], []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5), JSON.stringify(await ev(() => window.nytt).catch(() => null))); process.exitCode = 1; } finally { await t.close(); }
