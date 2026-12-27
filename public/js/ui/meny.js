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

export function leaveCamera() { calibration.stop(); game.byCamera = false; closeCamera(); reader.base = null; keepAwake(false); }
export function goMenu() { leaveCamera(); showError('menyFel', ''); show('ovaIgen', !!people.who.limits); setMode('meny'); resetRound({ auto: true }); }
document.querySelectorAll('input[name=lage]').forEach(r => { r.onchange = () => { show('tidVal', choice('lage') === 'tid'); show('extraRad', choice('lage') === 'fjall'); }; });

/* Miljön sparas på datorn och gäller alla spelare */
export function chooseMiljo(name) {
  setMiljo(name); document.body.dataset.varld = env.name; $('energi').querySelector('use').setAttribute('href', env.name === 'musik' ? '#i-not' : '#i-stjarna'); $('bollNamn').textContent = env.ball; dress(people.who); showFace(); showTurns(); resetRound({ auto: true });
  document.querySelector(`input[name=miljo][value=${env.name}]`).checked = true;
}
document.querySelectorAll('input[name=miljo]').forEach(r => { r.onchange = () => { store.set('miljo', r.value); chooseMiljo(r.value); }; });

/* Valen av bossar, äventyr, jakter och bonusbanor sparas också på datorn */
for (const id of ['egen', 'bonus', 'jakter', 'bossar']) { $(id).checked = store.get(id) !== 'av'; $(id).onchange = () => store.set(id, $(id).checked ? 'på' : 'av'); }

/* Ljudet och rösten */
export function toggleSound() { sound.on = !sound.on; store.set('ljud', sound.on ? 'på' : 'av'); showSound(); }
function showSound() { const b = $('ljud'); b.setAttribute('aria-pressed', sound.on); b.setAttribute('aria-label', sound.on ? 'Ljud på' : 'Ljud av'); $('ljudVag').setAttribute('d', sound.on ? 'M33 17c4 4 4 10 0 14M39 11c8 7 8 19 0 26' : 'M33 18l12 12M45 18L33 30'); }
$('ljud').onclick = () => { sound.unlock(); toggleSound(); }; showSound();
$('rost').checked = voice.on; $('rost').onchange = () => { voice.on = $('rost').checked; store.set('rost', voice.on ? 'på' : 'av'); };
const findVoice = () => show('rostRad', !!voice.find()); findVoice(); globalThis.speechSynthesis?.addEventListener?.('voiceschanged', findVoice);
