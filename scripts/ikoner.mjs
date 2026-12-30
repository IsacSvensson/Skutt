/* Ritar appens ikoner i public/ikon/ från ikon.svg. Behöver bara köras när ikonen ändras, och kräver Playwright, som webbtesterna. */
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PUBLIC = new URL('../public/', import.meta.url), svg = await readFile(new URL('ikon.svg', PUBLIC), 'utf8');
const whole = svg.replace(' rx="12"', '');       // telefonen klipper själv hörnen på de hela ikonerna
const zoomed = whole.replace('viewBox="0 0 48 48"', 'viewBox="-6 -6 60 60"').replace('<rect width="48" height="48"', '<rect x="-6" y="-6" width="60" height="60"');   // Android får klippa bort allt utanför en cirkel på 80 %
const browser = await chromium.launch(), page = await browser.newPage(); await mkdir(new URL('ikon/', PUBLIC), { recursive: true });
for (const [name, size, art] of [['192', 192, svg], ['512', 512, svg], ['hel-512', 512, zoomed], ['apple-180', 180, whole]]) {
  await page.setViewportSize({ width: size, height: size }); await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${art}`);
  await page.screenshot({ path: new URL(`ikon/${name}.png`, PUBLIC).pathname, omitBackground: true });
}
await browser.close();
