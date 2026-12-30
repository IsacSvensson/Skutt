/* Samlingen: allt som har hittats på banan, och följeslagarna. */
import { CONFIG } from '../config.js';
import { $ } from '../util.js';
import { icon, setPal } from '../samling.js';
import { setMode } from './skarm.js';
import { people, save } from './spelare.js';

let from = 'meny';
function open(where) { from = where; setMode('samling'); fill(); }
function fill() {
  const { who } = people, worlds = Object.entries(CONFIG.finds.worlds), total = worlds.flatMap(([, w]) => Object.keys(w.things)).filter(id => who.found.includes(id)).length;
  $('samlingText').textContent = `${total} av ${worlds.flatMap(([, w]) => Object.keys(w.things)).length} hittade. Fem i en värld ger en följeslagare.` + (who.id === null ? ' Som gäst sparas inget.' : '');
  $('samling').replaceChildren(...worlds.map(([name, w]) => {
    const row = document.createElement('div'), title = document.createElement('strong'), n = Object.keys(w.things).filter(id => who.found.includes(id)).length, all = n === Object.keys(w.things).length;
    title.textContent = document.querySelector(`input[name=miljo][value=${name}]`).nextElementSibling.textContent; const count = document.createElement('small'); count.textContent = `${n} av 5`; title.append(count);
    const things = Object.entries(w.things).map(([id, label]) => { const known = who.found.includes(id), d = document.createElement('div'); d.className = 'sak'; d.title = known ? label : 'Inte hittad än'; d.setAttribute('role', 'img'); d.setAttribute('aria-label', d.title); d.append(icon(id, known)); return d; });
    const b = document.createElement('button'), on = who.pal === w.pal; b.className = 'van'; b.disabled = !all; b.setAttribute('aria-pressed', on); b.dataset.pal = w.pal; b.append(icon(w.pal, all), all ? (on ? 'Följer med' : w.palName) : 'Hemlig'); b.setAttribute('aria-label', all ? `${w.palName}, ${on ? 'följer med' : 'välj som följeslagare'}` : 'Hemlig följeslagare');
    b.onclick = () => { who.pal = on ? null : w.pal; setPal(who.pal, who.pa); save(who, { pal: who.pal }); fill(); };
    row.append(title, ...things, b); return row;
  }));
}
$('visaSamling').onclick = () => open('meny'); $('samlingTillbaka').onclick = () => setMode(from);
