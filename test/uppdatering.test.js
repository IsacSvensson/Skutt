/* Notisen om en ny version, och filen som gör att spelet går att installera som app. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONFIG } from '../public/js/config.js';

const PUBLIC = new URL('../public/', import.meta.url), read = f => readFileSync(new URL(f, PUBLIC));

test('versionen är densamma i spelet och på servern, annars säger notisen till hela tiden', () => {
  const file = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url))); assert.equal(CONFIG.version, file('package.json').version); assert.equal(CONFIG.version, file('package-lock.json').version); assert.equal(CONFIG.version, file('package-lock.json').packages[''].version);
});
test('appen: ikonerna finns i rätt storlek, och alla adresser fungerar i en undermapp', () => {
  const app = JSON.parse(read('skutt.webmanifest')), html = read('index.html').toString(); assert.equal(app.start_url, './'); assert.equal(app.scope, './'); assert.equal(app.display, 'fullscreen'); assert.match(html, /<link rel="manifest" href="skutt\.webmanifest">/); assert.match(html, /viewport-fit=cover/);
  const size = f => { const png = read(f); assert.equal(png.toString('latin1', 1, 4), 'PNG', f); return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`; };
  for (const i of app.icons) { assert.ok(!i.src.startsWith('/')); assert.equal(size(i.src), i.sizes); } for (const need of ['192x192', '512x512']) assert.ok(app.icons.some(i => i.sizes === need && !i.purpose)); assert.ok(app.icons.some(i => i.purpose === 'maskable')); assert.equal(size('ikon/apple-180.png'), '180x180');
});
