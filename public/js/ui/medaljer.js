/* Medaljerna från världarnas egna banor. Den bästa från varje värld följer med spelaren och visas på världens bild i menyn. */
import { symbol } from './skarm.js';

const RANKS = [null, 'brons', 'silver', 'guld'];
/* Är medaljen a finare än b? Ingen medalj är alltid sämst. */
export const better = (a, b) => RANKS.indexOf(a ?? null) > RANKS.indexOf(b ?? null);
export const medalIcon = rank => symbol('medalj', 'medalj ' + rank);
export function showMedals({ medals }) {
  document.querySelectorAll('input[name=miljo]').forEach(r => { r.parentElement.querySelector('.medalj')?.remove(); if (medals[r.value]) r.parentElement.append(medalIcon(medals[r.value])); });
}
