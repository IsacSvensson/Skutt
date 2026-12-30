/* Skärmarna: vilken panel som visas, och den stora texten mitt i bild. */
import { $ } from '../util.js';
import { game } from '../spel/lage.js';

export const ui = { mode: 'vem', since: 0, vy: 'fram', akdon: null };                  // vy och akdon = det som visas upp i butiken. mode: vem, ny, meny, topplista, samling, butik, laddar, kalibrering, spel, paus eller slut. Träningen har också traning, trygg, pass, passpaus, passfraga och passklart
export const show = (id, visible) => { const el = $(id); if (el.hidden === !!visible) el.hidden = !visible; };
export const showError = (id, text) => { $(id).textContent = text; show(id, !!text); };
/* En ikon ur bladet med symboler i index.html */
export const symbol = (name, cls = 'ikon') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 48 48'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<use href="#i-${name}"/>`; return s; };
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

/* Gränssnittet är ritat för 1280 × 720 och växer med skärmen, så att allt går att läsa på två meters håll även på en stor tv */
const fitUi = () => document.documentElement.style.setProperty('--z', Math.min(2.6, Math.max(1, Math.min(innerWidth / 1280, innerHeight / 720))).toFixed(3));
addEventListener('resize', fitUi); fitUi();

let timer;
export function bigText(text, words = false) { clearTimeout(timer); const el = $('stort'); el.textContent = text; el.hidden = !text; el.classList.toggle('text', words); }
export function flashText(text, ms = 1100) { bigText(text, true); timer = setTimeout(() => bigText(''), ms); }
