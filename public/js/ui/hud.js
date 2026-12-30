/* Det som syns ovanpå banan medan man spelar: poäng, hjärtan, signalen, mätare och korta texter. */
import { CONFIG } from '../config.js';
import { $, clamp, calmMotion, store } from '../util.js';
import { sound } from '../sound.js';
import { env, V3, camera } from '../world.js';
import { player, game, on, nextCue, powerReady } from '../game.js';
import { flashText, show, symbol, ui } from './skarm.js';
import { people, worldOf } from './spelare.js';
import { powers, runner } from './kalibrering.js';
import { round, syncBody } from './runda.js';
import { portalColor, portalImage } from '../portal.js';
import { sceneName } from '../scener/vagval.js';
import { toCanvas } from '../grafik/foto.js';

const pop = id => { if (!calmMotion.matches) $(id).animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); };
/* En liten text som svävar upp från figuren */
export function floatText(text, cls = '') {
  const at = V3(player.x, player.y + 2.3 * player.size * player.grow + (player.airT >= 0 && player.airT < 0.4 ? 0.8 : 0), 0).project(camera), b = document.createElement('b');
  b.textContent = text; b.className = cls;
  const half = text.length * 0.27 + 'em'; b.style.left = `clamp(${half}, ${(at.x + 1) * 50}%, 100% - ${half})`; b.style.top = (1 - at.y) * 50 + '%';   // hela ordet får plats även när figuren är nära kanten
  b.addEventListener('animationend', () => b.remove()); $('fx').append(b);
}

/* Stjärnan flyger från figuren till mätaren, som hoppar till när den kommer fram */
function flyStar(side) {
  const icon = $('energi').firstElementChild; if (calmMotion.matches || ui.mode !== 'spel') return;
  const at = V3(player.x + side * 0.9, player.y + (side ? 2 : 1.2), 0).project(camera), x = (at.x + 1) * innerWidth / 2, y = (1 - at.y) * innerHeight / 2, to = icon.getBoundingClientRect(), tx = to.left + to.width / 2, ty = to.top + to.height / 2;
  const s = icon.cloneNode(true), move = (a, b, k) => `translate(${a}px,${b}px) scale(${k})`; $('fx').append(s);
  s.animate([{ transform: move(x, y, 0.6) }, { transform: move(x + (tx - x) * 0.3, Math.min(y, ty) - 40 + (y - ty) * 0.35, 1.35), offset: 0.4 }, { transform: move(tx, ty, 0.8) }], { duration: 480, easing: 'cubic-bezier(.45,.05,.7,.9)' }).onfinish = () => { s.remove(); icon.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.45) rotate(14deg)' }, { transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' }); };
}

/* ---------- Händelser i spelet ---------- */
on.say = flashText;
on.score = () => {
  const g = game;
  $('poang').textContent = g.score;
  $('svit').dataset.x = g.streak >= 10 ? 3 : g.streak >= 5 ? 2 : 1;
  $('svit').textContent = g.streak >= 2 ? `${g.streak} i rad${g.streak >= 10 ? ', ×3' : g.streak >= 5 ? ', ×2' : ''}` : '';
  $('energi').querySelector('i').style.width = g.energy / CONFIG.stars.full * 100 + '%'; $('energi').classList.toggle('full', g.energy >= CONFIG.stars.full);
  [...$('hjartan').children].forEach((s, i) => s.classList.toggle('tom', i >= g.hearts)); $('hjartan').setAttribute('aria-label', `${g.hearts} hjärtan kvar`);
};
on.clear = points => { floatText('+' + points); const n = game.streak; if (n % 5 === 0) { sound.streak(); flashText(n === 5 ? 'Dubbla poäng!' : n === 10 ? 'Tredubbla poäng!' : `${n} i rad!`); } pop('poang'); if (n >= 2) pop('svit'); };
on.crash = () => { floatText('Oj!', 'krock'); if (calmMotion.matches) return; $('hjartan').animate([0, -9, 8, -6, 4, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 380 }); $('blixt').animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' }); };
on.heart = () => floatText('Ett hjärta!');
on.nice = (points, perfect) => { floatText(perfect ? 'Perfekt!' : '+' + points, 'stjarna'); pop('poang'); };
on.star = s => { flyStar(s.side); if (s.side) floatText('+' + CONFIG.stars.handPoints, 'stjarna'); };
/* first = rundan börjar, då byggs allt upp på nytt */
on.level = (level, first) => {
  $('nivaText').textContent = 'Nivå ' + level; if (!first) { pop('nivaText'); return flashText('Nivå ' + level); }
  $('hjartan').replaceChildren(...Array.from({ length: game.mode.hearts }, () => symbol('hjarta', '')));
  showScene(null); show('hjartan', game.mode.climb); show('tid', !game.mode.climb);
};
const NEWS = { rullar: 'Nu rullar det!', tunnel: 'En tunnel!', faller: 'Akta skuggan!', glid: 'Nu rör de sig!', dike: 'Akta hålet!', upp: 'Upp ur marken!' };
on.news = sort => flashText(NEWS[sort]);

/* ---------- Scener: bossen, jakten, bonusbanan och världens egen bana delar mätare ---------- */
const LOOKS = { boss: 'medBoss', jakt: 'medJakt', bonus: 'medBonus', egen: 'medEgen' };
function showScene(s) {
  for (const c of new Set(Object.values(LOOKS))) document.body.classList.toggle(c, !!s && LOOKS[s.look] === c);
  show('boss', !!s); show('niva', !s && game.mode.climb); if (s) $('bossOrk').setAttribute('aria-label', s.label);
}
/* Vägskälet har två kort i stället för en mätare */
function showPaths(what, s) {
  const el = $('vagval'); if (what === 'slut') { show('vagval', false); return syncBody(); } if (s.secret) return;   // ett kliv medan porten var låst räknas nu
  if (what === 'in') { el.replaceChildren(...s.choices.map(k => { const d = document.createElement('div'), b = document.createElement('b'); d.style.setProperty('--f', portalColor(k)); b.textContent = sceneName(k); d.append(toCanvas(portalImage(k)), b); return d; })); show('vagval', true); }
  const pick = s.rules.pick; el.classList.toggle('har', pick !== null); [...el.children].forEach((d, i) => d.classList.toggle('vald', i === pick));
}
on.scene = (what, s) => {
  if (s.look === 'val') return showPaths(what, s);
  if (what === 'slut') { showScene(null); if (s.rules.nextHeat !== undefined && people.who.id !== null) store.set('jakt.' + people.who.id, String(s.rules.nextHeat)); return syncBody(); }   // nästa jakt blir lagom svår för just den här spelaren
  if (what === 'in') showScene(s); if (what === 'spring') runner.reset(); if (what === 'steg' && s.look === 'boss') pop('bossOrk');
  const name = $('boss').firstElementChild; if (name.textContent !== s.title) name.textContent = s.title;
  $('boss').querySelector('i').style.transform = `scaleX(${clamp(s.bar, 0, 1).toFixed(3)})`;
};

/* ---------- Superkrafter och färdmedel ---------- */
const POWERS = { flyga: 'Flyg!', get snoboll() { return env.ball + '!'; }, jatte: 'Jätte!', magnet: 'Magnet!' }, GIFTS = { magnet: 'Stjärnmagnet!', skold: 'Sköld!', hjarta: 'Ett hjärta!', port: 'Hemlig port!' }, RIDE_NAMES = { skateboard: 'Skateboard', hoverboard: 'Hoverboard', kickbike: 'Kickbike', cykel: 'Cykel', inlines: 'Inlines', bmx: 'BMX', raketbrada: 'Raketbräda', guldcykel: 'Guldcykel', moln: 'Molnet', flygmatta: 'Flygmattan', ufo: 'Tefatet', manual: 'Manual' };
on.ready = () => { powers.reset(); flashText('Superkraft!'); };
on.power = name => { if (name) flashText(POWERS[name]); };
on.gift = what => { if (GIFTS[what]) flashText(GIFTS[what]); };
/* r = det som just tog slut. En manual slutar aldrig med en krock, bara med foten i marken. */
on.ride = (name, r) => { if (r?.manual) floatText(`Balans i ${seconds(r.manual.t)}!`, 'stjarna'); else if (name) { flashText(RIDE_NAMES[name] + '!'); $('fard').firstElementChild.textContent = RIDE_NAMES[name]; } else floatText('Hoppsan!', 'krock'); };
const seconds = t => t.toFixed(1).replace('.', ',') + ' s';
function updatePower() {
  const ready = powerReady() && !game.waiting, w = game.power ?? (game.scene ? null : game.magnet), ride = game.ride; show('kraft', ready); show('aktiv', !!w);
  if (ready) { const p = powers.progress; document.querySelectorAll('[data-kraft]').forEach(d => d.style.setProperty('--hold', p?.name === d.dataset.kraft ? p.value.toFixed(2) : 0)); }
  if ($('fard').hidden === !!ride) { show('fard', !!ride); document.querySelector('[data-kraft=aka]').hidden = !!ride; }
  if (ride) { const kmh = ride.manual ? seconds(ride.manual.t) : Math.round(game.speed * 3.6) + ' km/h', b = $('fard').lastElementChild; if (b.textContent !== kmh) b.textContent = kmh; }
  if (w) { const name = POWERS[w.name].replace('!', ''), b = $('aktiv').firstElementChild; if (b.textContent !== name) b.textContent = name; $('aktiv').querySelector('i').style.transform = `scaleX(${clamp(1 - w.t / w.time, 0, 1)})`; }
}

/* ---------- Signalen: vad spelaren ska göra härnäst ---------- */
const CUES = { hoppa: 'Hoppa', ducka: 'Ducka', vanster: 'Kliv åt vänster', hoger: 'Kliv åt höger', bra: 'Stå kvar', handV: 'Ta stjärnan!', handH: 'Ta stjärnan!', nere: 'Ducka länge', spring: 'Spring och kasta!', jakt: 'Spring på stället!', upp: 'Upp med handen!', lutaV: 'Luta åt vänster!', lutaH: 'Luta åt höger!', ettben: 'Stå på ett ben!' };
const ICONS = { jakt: 'snoboll', upp: 'handH' };
let shown = '', soundFor = null;
function updateCue() {
  const c = game.waiting ? null : nextCue(), el = $('signal'); show('signal', !!c); if (!c) return;
  if (c.id !== soundFor && round.counting <= 0) { soundFor = c.id; if (!c.quiet) sound.cue(c.cue, c.text); }   // en gång per hinder
  const key = c.cue + (c.find ?? '') + (c.text ?? ''); if (key !== shown) { shown = key; el.dataset.cue = c.cue; el.querySelector('use').setAttribute('href', '#i-' + (ICONS[c.cue] ?? c.cue)); el.querySelector('span').textContent = c.text ?? (c.find ? `Ta ${worldOf(c.find).things[c.find].toLowerCase()}!` : env.name === 'musik' && c.cue.startsWith('hand') ? 'Ta noten!' : CUES[c.cue]); }
  el.style.setProperty('--kvar', c.left.toFixed(3)); el.classList.toggle('nu', c.now);
}

/* En gång per bild medan man spelar */
export function updateHud() {
  updateCue(); updatePower();
  if (game.mode.climb) $('nivaRad').style.transform = `scaleX(${(game.clock / CONFIG.climb.levelTime % 1).toFixed(3)})`; else $('tid').firstElementChild.style.transform = `scaleX(${clamp(game.left / game.mode.seconds, 0, 1)})`;
}
