/* Bygger den statiska versionen i dist/, för GitHub Pages eller vilken vanlig webbplats som helst. Kör "npm run vendor" först.
   Samma spel, men utan server, loggning och föräldrasida: två filer byts mot varianterna i statisk/. */
import { cp, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CSP } from '../server/csp.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), PUBLIC = join(ROOT, 'public');
const LEFT_OUT = ['foralder.html', 'css/foralder.css', 'js/foralder.js'].map(f => join(PUBLIC, ...f.split('/')));

/* Byter ut en text som ska finnas exakt en gång, så att en ändring i sidan aldrig gör bygget fel i tysthet */
function swap(html, from, to) { if (html.split(from).length !== 2) throw new Error(`index.html: hittade inte ${from} exakt en gång.`); return html.replace(from, () => to); }

/* vendor = false hoppar över biblioteken, för testerna. Svarar med var koden hamnade. */
export async function build(out = join(ROOT, 'dist'), { vendor = true } = {}) {
  await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
  await cp(PUBLIC, out, { recursive: true, filter: f => !LEFT_OUT.includes(f) && (vendor || !(f + sep).startsWith(join(PUBLIC, 'vendor') + sep)) });
  for (const f of await readdir(join(ROOT, 'statisk'))) await cp(join(ROOT, 'statisk', f), join(out, 'js', f));
  // GitHub Pages låter webbläsaren spara filer en stund. Koden får ett nytt mappnamn när den ändras, så att gammalt och nytt aldrig blandas.
  let html = await readFile(join(out, 'index.html'), 'utf8'); const names = {};
  for (const dir of ['js', 'css']) {
    const sum = createHash('sha256'), files = (await readdir(join(out, dir), { recursive: true, withFileTypes: true })).filter(e => e.isFile()).map(e => join(e.parentPath, e.name)).sort();
    for (const f of files) sum.update(f.slice(out.length).replaceAll(sep, '/')).update(await readFile(f));
    names[dir] = `${dir}-${sum.digest('hex').slice(0, 10)}`; await rename(join(out, dir), join(out, names[dir]));
  }
  html = swap(html, 'href="css/spel.css"', `href="${names.css}/spel.css"`); html = swap(html, 'src="js/boot.js"', `src="${names.js}/boot.js"`);
  html = swap(html, '<a class="lank" href="foralder">För föräldrar</a>', '');
  html = swap(html, '<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`);      // servern skickar annars detta som ett huvud
  await writeFile(join(out, 'index.html'), html);
  await writeFile(join(out, 'version.json'), JSON.stringify({ version: JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8')).version }) + '\n');      // spelet frågar efter den för att kunna säga till om en ny version
  return { out, js: join(out, names.js) };
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) { const { out } = await build(); console.log(`Den statiska versionen ligger i ${out}`); }
