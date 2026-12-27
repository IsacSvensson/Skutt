/* Tar menyns världsbilder ur spelet självt och sparar dem i public/bild. Kör om skriptet när en värld har fått nytt utseende:
     node scripts/varldsbilder.mjs [vinter djungel godis spel musik]
   Kräver Playwright och en webbläsare. De behövs bara här, inte för att köra spelet. */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { openDatabase } from '../server/db.js';
import { createApp } from '../server/server.js';

const { chromium } = createRequire(import.meta.url)('playwright'), out = new URL('../public/bild/', import.meta.url), SIZE = 192;
const WORLDS = { vinter: 0, djungel: 0, godis: 0, spel: 1, musik: 2 };              // tema per värld, det som visar den bäst
const app = createApp(openDatabase(':memory:')); await new Promise(r => app.listen(0, r)); await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const queue = Object.entries(WORLDS).filter(([w]) => process.argv.length < 3 || process.argv.includes(w));
async function take([world, theme]) {
  const page = await (await browser.newContext({ viewport: { width: 640, height: 640 } })).newPage();
  await page.addInitScript(w => { localStorage.setItem('snospurten.miljo', w); localStorage.setItem('snospurten.ljud', 'av'); }, world);
  await page.goto(`http://localhost:${app.address().port}`); await page.waitForFunction(() => window.snospurten && !document.getElementById('gast').hidden);
  const data = await page.evaluate(async ([theme, size]) => {
    const S = snospurten, { setTheme, camera } = await import('/js/world.js'), { draw } = await import('/js/grafik/ritare.js'), { updateAvatar } = await import('/js/avatar.js'), { updateTheme } = await import('/js/world.js');
    S.loop.held = true; S.kvalitet.locked = true; S.kvalitet.set(3); S.game.demo = true; for (const r of S.game.rows) for (const o of r.items) o.visible = false;
    for (let i = 0; i < 90; i++) S.loop.tick(1 / 30, performance.now(), false); setTheme(S.env.themes[theme]); updateTheme(30, 1);
    for (let i = 0; i < 20; i++) updateAvatar(1 / 30, { x: 0, y: 0.75, vx: 0, air: 1, airT: 0.5, duck: 0, stumble: 0, cadence: 9, auto: true, hop: 2, mood: 'wow' });
    camera.clearViewOffset(); camera.aspect = 1; camera.fov = 42; camera.position.set(-0.9, 1.5, -5.4); camera.up.set(0, 1, 0); camera.lookAt(0.1, 1.62, 0); camera.updateProjectionMatrix(); draw(0); draw(0);
    const from = document.getElementById('scen'), c = document.createElement('canvas'); c.width = c.height = size; const k = c.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(from, 0, 0, size, size); return c.toDataURL('image/webp', 0.86);
  }, [theme, SIZE]);
  const bytes = Buffer.from(data.split(',')[1], 'base64'); await writeFile(new URL(world + '.webp', out), bytes); console.log(world, bytes.length, 'byte'); await page.close();
}
await Promise.all([0, 1].map(async () => { while (queue.length) await take(queue.shift()); }));       // två åt gången, så att datorn hinner med
await browser.close(); app.close(); app.closeAllConnections();
