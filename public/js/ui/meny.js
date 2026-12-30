/* Menyn: spelläge, värld och inställningar. */
import { $, store } from '../util.js';
import { sound, voice } from '../sound.js';
import { closeCamera, reader } from '../tracker.js';
import { env, setMiljo } from '../world.js';
import { dress } from '../avatar.js';
import { game, resetRound } from '../game.js';
import { choice, setMode, show, showError } from './skarm.js';
import { people, showFace, showTurns } from './spelare.js';
import { calibration, keepAwake } from './kalibrering.js';
import { traning } from '../traning/lage.js';
import { showCards } from './butik.js';

export function leaveCamera() { calibration.stop(); game.byCamera = false; closeCamera(); reader.base = null; keepAwake(false); }
export function goMenu() { traning.stop(); leaveCamera(); showError('menyFel', ''); show('ovaIgen', !!people.who.limits); setMode('meny'); resetRound({ auto: true }); }
document.querySelectorAll('input[name=lage]').forEach(r => { r.onchange = () => { show('tidVal', choice('lage') === 'tid'); show('extraRad', choice('lage') === 'fjall'); }; });

/* Kortet för den tredje superkraften. På skateboard byts färdmedlet mot en manual. */
function rideCard() {
  const manual = env.name === 'skate', el = $('fardText'), b = document.createElement('b'); b.textContent = manual ? 'Manual' : 'Färdmedel'; el.replaceChildren(b, manual ? 'Stå på ett ben, som en flamingo' : 'Händerna på huvudet, som en hjälm');
  el.parentElement.querySelector('use').setAttribute('href', manual ? '#i-ettben' : '#i-aka');
}
/* Miljön sparas på datorn och gäller alla spelare */
export function chooseMiljo(name) {
  setMiljo(name); document.body.dataset.varld = env.name; $('energi').querySelector('use').setAttribute('href', env.name === 'musik' ? '#i-not' : '#i-stjarna'); $('bollNamn').textContent = env.ball; rideCard(); dress(people.who); showFace(); showTurns(); showCards(); resetRound({ auto: true });
  document.querySelector(`input[name=miljo][value=${env.name}]`).checked = true;
}
/* Bytet tonas. Webbläsaren sköter toningen själv, så att den flyter på medan den nya världen byggs.
   Trycker någon på något annat under tiden görs bytet klart först, så att en runda aldrig börjar i fel värld. */
let wanted = null;
function finishChange() {
  if (!wanted) return; const name = wanted; wanted = null; chooseMiljo(name);
  requestAnimationFrame(() => requestAnimationFrame(() => { if (!wanted) delete document.body.dataset.byter; }));
}
document.querySelectorAll('input[name=miljo]').forEach(r => { r.onchange = () => {
  store.set('miljo', wanted = r.value); Object.assign(document.body.dataset, { varld: r.value, byter: '' }); setTimeout(() => { if (wanted === r.value) finishChange(); }, 170);
}; });
addEventListener('click', e => { if (!e.target.closest?.('.varldar')) finishChange(); }, true);

/* Valen av bossar, äventyr, jakter och bonusbanor sparas också på datorn */
for (const id of ['egen', 'bonus', 'jakter', 'bossar']) { $(id).checked = store.get(id) !== 'av'; $(id).onchange = () => store.set(id, $(id).checked ? 'på' : 'av'); }

/* Ljudet och rösten */
export function toggleSound() { sound.on = !sound.on; store.set('ljud', sound.on ? 'på' : 'av'); showSound(); }
function showSound() { const b = $('ljud'); b.setAttribute('aria-pressed', sound.on); b.setAttribute('aria-label', sound.on ? 'Ljud på' : 'Ljud av'); $('ljudVag').setAttribute('d', sound.on ? 'M33 17c4 4 4 10 0 14M39 11c8 7 8 19 0 26' : 'M33 18l12 12M45 18L33 30'); }
$('ljud').onclick = () => { sound.unlock(); toggleSound(); }; showSound();
$('rost').checked = voice.on; $('rost').onchange = () => { voice.on = $('rost').checked; store.set('rost', voice.on ? 'på' : 'av'); };
const findVoice = () => show('rostRad', !!voice.find()); findVoice(); globalThis.speechSynthesis?.addEventListener?.('voiceschanged', findVoice);
