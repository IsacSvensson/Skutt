/* Halloweenvärlden med kameran: valet i menyn, lyktan som skrämmer bort spöken på kyrkogården, graven som kostar högst ett hjärta, och demondinosaurien som följer med den som har hittat allt. BILDER= sparar bilder. */
import assert from 'node:assert/strict';
import { start, mode } from './lib.mjs';
const t = await start(), { page } = t, ev = (f, a) => page.evaluate(f, a), dir = process.env.BILDER, shot = n => dir && page.screenshot({ path: `${dir}/halloween-${n}.png` });
if (dir) await page.setViewportSize({ width: 1100, height: 700 });
const spook = done => page.waitForFunction(done => { const g = skutt.game, f = g.track, i = f?.items?.filter(q => q.kind === 'spoke' && q.hit !== undefined); return i && i.length > done; }, done, { timeout: 45000, polling: 30 });
try {
  await page.click('#gast'); await page.click('label:has(> [value=halloween])'); await page.waitForTimeout(900); await shot('meny'); await page.reload(); await page.click('#gast'); assert.equal(await ev(() => skutt.env.name), 'halloween'); assert.ok(await ev(() => skutt.env.themes.length === 4)); console.log('valet är sparat');
  // Bilden till menyn finns
  assert.equal(await ev(async () => (await fetch('/bild/halloween.webp')).status), 200);
  await page.click('#startKamera'); await mode(page, 'kalibrering'); await page.click('#kalibrera'); await mode(page, 'spel');
  await ev(async () => { (await import('/js/samling.js')).setPal('demondino'); const g = skutt.game; g.safeUntil = 1e9; g.events.at = () => null; g.eventDue = { what: 'egen', level: 2, from: 0 }; P.play = true; P.lazy = false; }); await page.waitForFunction(() => skutt.game.track?.state === 'kor', null, { timeout: 30000 });
  // Handen uppe: spöket löses upp. Handen nere: det flyger rakt igenom, men inget går förlorat.
  await spook(0); const first = await ev(() => { const i = skutt.game.track.items.find(q => q.kind === 'spoke'); return { hit: i.hit, gone: i.spook.gone > 0 }; }); await shot('spoke'); assert.deepEqual(first, { hit: true, gone: true }); console.log('lyktan skrämde bort spöket');
  // En grav kostar ett hjärta, men bara den första. Figuren ställs i fel fil, för kroppen rör sig inte i det här testet.
  const graves = n => page.waitForFunction(n => { const i = skutt.game.track.items.find(q => q.kind === 'grav' && q.hit === undefined); if (i) { const w = (i.lane + 1) % 3; skutt.player.lane = w; skutt.player.x = skutt.CONFIG.laneX[w]; } return skutt.game.track.items.filter(q => q.kind === 'grav' && q.hit === false).length >= n; }, n, { timeout: 30000, polling: 16 });
  const from = await ev(() => { P.play = false; P.up = false; P.hand = 0; skutt.game.still.miss = () => null; skutt.game.hearts = 3; return skutt.game.track.items.filter(q => q.kind === 'grav' && q.hit === false).length; }); await graves(from + 1); await shot('grav'); assert.equal(await ev(() => skutt.game.hearts), 2, 'den första graven kostar ett hjärta');
  await graves(from + 2); assert.equal(await ev(() => skutt.game.hearts), 2, 'den andra kostar inget'); console.log('graven kostade ett hjärta, men bara en gång');
  const hearts = await ev(() => { P.play = false; P.up = false; P.hand = 0; return skutt.game.hearts; }); await spook(1); const second = await ev(() => { const i = skutt.game.track.items.filter(q => q.kind === 'spoke')[1]; return { hit: i.hit, through: !!i.spook.through, hearts: skutt.game.hearts }; }); assert.deepEqual(second, { hit: false, through: true, hearts }); console.log('utan lyktan flög det igenom');
  assert.ok(await ev(async () => (await import('/js/samling.js')).palOnTrack().visible)); await shot('demondino');
  await ev(() => { delete skutt.game.still.miss; P.play = true; }); await page.waitForFunction(() => !skutt.game.track, null, { timeout: 60000 }); await page.waitForTimeout(500);
  assert.equal(await ev(async () => { const { scene } = await import('/js/world.js'); let n = 0; scene.traverse(o => { if (o.userData.kyrkogard) n++; }); return n; }), 0, 'lyktan är borta efter banan');
  assert.deepEqual(t.outside, []); assert.deepEqual([...new Set(t.log)], []); console.log('KLART');
} catch (e) { console.log('FEL', e.message, t.log.slice(-5)); process.exitCode = 1; await shot('fel'); } finally { await t.close(); }
