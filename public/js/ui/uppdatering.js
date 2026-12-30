/* Säger till när en nyare version av spelet har publicerats. En installerad app har ingen omladdningsknapp och kan ligga öppen i veckor.
   Raden syns bara när inget pågår: där man väljer spelare och i menyn. Under en runda, ett pass eller en kalibrering ställs inte ens frågan, och sidan laddas aldrig om av sig själv. */
import { CONFIG } from '../config.js';
import { publishedVersion } from '../api.js';
import { $, store } from '../util.js';
import { show, ui } from './skarm.js';

export const LUGNT = ['vem', 'meny'];
/* Ska spelaren få veta? tried = det förra försöket, "version tid". Hinner sidan inte bli ny direkt efter en publicering får den som just har tryckt vara i fred en stund. */
export function tellAbout(found, tried, now = Date.now(), mine = CONFIG.version) {
  if (typeof found !== 'string' || !found || found === mine) return false;
  const [version, at] = (tried ?? '').split(' '); return !(version === found && now - at < CONFIG.uppdatering.igen * 1000);
}
let asked = -Infinity, found = null;
async function look() {
  const now = performance.now(); if (document.hidden || !LUGNT.includes(ui.mode) || now - asked < CONFIG.uppdatering.varje * 1000) return; asked = now;
  try { found = await publishedVersion(); } catch { return; }              // inget nät: frågan ställs igen nästa gång
  show('nyVersion', tellAbout(found, store.get('uppdaterat')));
}
export function watchVersion() {
  setTimeout(look, CONFIG.uppdatering.efter * 1000); setInterval(look, 30e3); document.addEventListener('visibilitychange', look);
  $('uppdatera').onclick = () => { store.set('uppdaterat', `${found} ${Date.now()}`); location.reload(); };
}
