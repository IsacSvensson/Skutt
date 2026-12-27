/* Medaljerna från världarnas egna banor. Den bästa från varje värld sparas på datorn, en omgång per spelare, och visas på världens bild i menyn.
   Gäster behåller sina så länge sidan är öppen. */
import { store } from '../util.js';
import { symbol } from './skarm.js';

export const RANKS = [null, 'brons', 'silver', 'guld'];
let guest = {};
const read = who => { if (who.id === null) return guest; try { return JSON.parse(store.get('medalj.' + who.id)) ?? {}; } catch { return {}; } };
export const medalOf = (who, world) => read(who)[world] ?? null;
export const medalIcon = rank => symbol('medalj', 'medalj ' + rank);

/* Sparar medaljen om den är bättre än den spelaren har */
export function newMedal(who, world, rank) {
  const mine = read(who); if (RANKS.indexOf(rank) <= RANKS.indexOf(mine[world] ?? null)) return;
  mine[world] = rank; if (who.id === null) guest = mine; else store.set('medalj.' + who.id, JSON.stringify(mine)); showMedals(who);
}
export function showMedals(who) {
  const mine = read(who); document.querySelectorAll('input[name=miljo]').forEach(r => { r.parentElement.querySelector('.medalj')?.remove(); if (mine[r.value]) r.parentElement.append(medalIcon(mine[r.value])); });
}
