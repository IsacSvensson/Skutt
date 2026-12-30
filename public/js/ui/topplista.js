/* Topplistan, en lista per spelläge. */
import { $ } from '../util.js';
import { api, TEXT } from '../api.js';
import { portrait } from '../karaktar.js';
import { modeFrom } from '../rules.js';
import { choice, chosenMode, setMode, show } from './skarm.js';
import { round } from './runda.js';

for (const key of ['fjall', ...[60, 90, 180].flatMap(s => ['lugnt', 'lagom', 'snabbt'].map(t => `tid-${s}-${t}`))]) $('listLage').add(new Option(modeFrom(key).name, key));
let from = 'meny', asked = 0;
function open(where) { from = where; $('listLage').value = where === 'slut' ? round.key : chosenMode(); setMode('topplista'); fill(); }
async function fill() {
  const id = ++asked, say = text => { $('listText').textContent = text; show('listText', true); }; let rows = [];
  $('lista').replaceChildren(); show('listText', false);
  try { rows = await api('GET', `toplist?mode=${$('listLage').value}&scope=${choice('scope')}`); if (id !== asked) return; if (!rows.length) say('Ingen har spelat med kamera här ännu. Bli först!'); }
  catch { if (id !== asked) return; say(TEXT.retry); }
  $('lista').replaceChildren(...rows.map((r, i) => {
    const li = document.createElement('li'), name = document.createElement('span'), small = document.createElement('small'), score = document.createElement('b');
    li.classList.toggle('nyss', r.id === round.newest);
    small.textContent = (r.level > 1 ? `Nivå ${r.level}${r.startniva ? ` (från ${r.startniva})` : ''}, ` : '') + new Date(r.startedAt).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' });
    name.append(r.name, small); score.textContent = r.score; li.append(String(i + 1), portrait(r), name, score); return li;
  }));
}
$('visaLista').onclick = () => open('meny'); $('slutLista').onclick = () => open('slut');
$('listTillbaka').onclick = () => setMode(from);
$('listLage').onchange = fill; document.querySelectorAll('input[name=scope]').forEach(r => { r.onchange = fill; });
