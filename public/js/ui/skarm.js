/* Skärmarna: vilken panel som visas, och den stora texten mitt i bild. */
import { $ } from '../util.js';
import { game } from '../spel/lage.js';

export const ui = { mode: 'vem', since: 0 };                  // vem, ny, meny, topplista, samling, laddar, kalibrering, spel, paus eller slut
export const show = (id, visible) => { const el = $(id); if (el.hidden === !!visible) el.hidden = !visible; };
export const showError = (id, text) => { $(id).textContent = text; show(id, !!text); };
export const choice = name => document.querySelector(`input[name=${name}]:checked`).value;
export const chosenMode = () => (choice('lage') === 'fjall' ? 'fjall' : `tid-${choice('tid')}-${choice('tempo')}`);

export function setMode(mode) {
  ui.mode = mode; ui.since = performance.now(); document.body.dataset.lage = mode;
  document.querySelectorAll('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== mode; });
  // Kamerabilden är stor under kalibreringen och liten i hörnet annars
  if (mode === 'kalibrering') $('kalPlats').append($('kamera'), $('stort')); else { $('pip').prepend($('kamera')); document.body.append($('stort')); }
  $('kalibreraOm').hidden = $('pausKalibrera').hidden = !game.byCamera;
  document.activeElement?.blur(); bigText('');
}

let timer;
export function bigText(text, words = false) { clearTimeout(timer); const el = $('stort'); el.textContent = text; el.hidden = !text; el.classList.toggle('text', words); }
export function flashText(text, ms = 1100) { bigText(text, true); timer = setTimeout(() => bigText(''), ms); }
