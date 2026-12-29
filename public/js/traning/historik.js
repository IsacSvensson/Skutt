/* Dina pass: listan, minuter per vecka, och att spara listan som fil och läsa in den igen. */
import { $ } from '../util.js';
import { api, TEXT } from '../api.js';
import { people } from '../ui/spelare.js';
import { show } from '../ui/skarm.js';
import { franFil, gjort, tillFil, veckor } from './format.js';
import { SORTER } from './plan.js';

export const ORD = { latt: 'Lätt', lagom: 'Lagom', tungt: 'Tungt' };
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const dag = t => new Date(t).toLocaleDateString('sv', { day: 'numeric', month: 'long' }), minuter = p => (p.seconds < 60 ? 'under 1 min' : `${Math.round(p.seconds / 60)} min`);
/* 12 mars · Promenad · 10 min · 1 040 steg · Lagom */
export const rad = p => [dag(p.startedAt), SORTER[p.kind].name, minuter(p), gjort(p) ? null : 'Påbörjat', p.steps ? `${p.steps.toLocaleString('sv')} steg` : null, ORD[p.felt]].filter(Boolean);
/* data = { settings, passes }. Ändringar görs direkt i listan och skickas sedan. */
let data = null, changed = () => {};
const say = t => { $('histText').textContent = t; show('histText', !!t); };
const guest = () => people.who.id === null;
export function visaHistorik(d, onChange) {
  data = d; changed = onChange; const { passes } = d, weeks = veckor(passes), most = Math.max(...weeks.map(w => w.min)); say(passes.length ? '' : 'Här samlas dina pass.');
  show('histVeckor', weeks.length > 1); $('histVeckor').replaceChildren(...weeks.map(w => { const c = el('div'), bar = el('i'); bar.style.height = Math.max(6, 78 * w.min / most) + 'px'; c.append(el('b', w.min + ' min'), bar, el('span', new Date(w.start).toLocaleDateString('sv', { day: 'numeric', month: 'numeric' }))); c.title = `Veckan från ${dag(w.start)}: ${w.min} minuter`; return c; }));
  $('histLista').replaceChildren(...passes.map(row)); $('histVar').textContent = guest() ? 'Som gäst sparas inget. Passen försvinner när du stänger sidan.' : TEXT.where; $('histSpara').disabled = !passes.length;
}
function row(p) {
  const li = el('li'), [when, kind, ...more] = rad(p), open = el('button', 'Ändra', 'lank'), box = el('div', '', 'gor'); box.hidden = true; open.setAttribute('aria-expanded', 'false'); open.onclick = () => { box.hidden = !box.hidden; open.setAttribute('aria-expanded', !box.hidden); };
  li.append(el('b', `${when} · ${kind}`), open, el('small', more.join(' · ')), box); const gone = el('button', 'Ta bort passet', 'lank');
  if (p.kind !== 'lugn') { const pick = el('select'); pick.setAttribute('aria-label', 'Hur passet kändes'); pick.append(new Option('Inget svar', '', false, !p.felt), ...Object.entries(ORD).map(([k, t]) => new Option('Kändes ' + t.toLowerCase(), k, false, p.felt === k))); pick.onchange = () => update(p, pick.value || null); box.append(pick); }
  let sure = false; gone.onclick = async () => { if (!sure) { sure = true; gone.textContent = 'Tryck igen för att ta bort'; return; } if (!guest() && !await tried(() => api('DELETE', 'passes/' + p.id))) return; data.passes.splice(data.passes.indexOf(p), 1); changed(); visaHistorik(data, changed); }; box.append(gone); return li;
}
async function tried(fn) { try { await fn(); return true; } catch (e) { say(e.status ? e.message : TEXT.retry); return false; } }
async function update(p, felt) { if (!guest() && !await tried(() => api('PATCH', 'passes/' + p.id, { felt }))) return; p.felt = felt; changed(); visaHistorik(data, changed); }

$('histSpara').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(tillFil(data.settings, data.passes), null, 1)], { type: 'application/json' })); a.download = `skutt-traning-${new Date().toLocaleDateString('sv')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
$('histLas').onclick = () => $('histFil').click();
$('histFil').onchange = async () => {
  const f = $('histFil').files[0]; $('histFil').value = ''; if (!f) return; let file; try { if (f.size > 4e6) throw new Error(); file = JSON.parse(await f.text()); franFil(file); } catch { return say('Det där är ingen fil med pass från Skutt.'); }
  let res; if (guest()) { const { settings, passes } = franFil(file), had = new Set(data.passes.map(p => p.id)), fresh = passes.filter(p => !had.has(p.id)); data.passes = [...data.passes, ...fresh].sort((a, b) => b.startedAt - a.startedAt); if (settings) data.settings = settings; res = { added: fresh.length }; }
  else if (!await tried(async () => { res = await api('POST', 'training/' + people.who.id, file); Object.assign(data, await api('GET', 'training/' + people.who.id)); })) return;
  changed(); visaHistorik(data, changed); say(res.added === 1 ? 'Ett nytt pass lades till.' : res.added ? `${res.added} nya pass lades till.` : 'Alla pass i filen fanns redan.');
};
