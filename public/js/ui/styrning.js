/* Tangentbord och svep, för den som spelar utan kamera. Pilar eller WASD, mellanslag = hoppa, 1-3 = superkrafter, P/Esc = paus, C = kalibrera, M = ljud */
import { CONFIG } from '../config.js';
import { $ } from '../util.js';
import { sound } from '../sound.js';
import { player, game, jump, setLane, runStep, usePower } from '../game.js';
import { ui } from './skarm.js';
import { traning } from '../traning/lage.js';
import { toggleSound } from './meny.js';
import { recalibrate } from './kalibrering.js';
import { pause, resume, round } from './runda.js';

const POWER_KEYS = { 1: 'flyga', 2: 'snoboll', 3: 'aka' };
const left = () => setLane(player.lane - 1), right = () => setLane(player.lane + 1), down = () => { player.duckKey = true; };
const KEYS = { arrowleft: left, a: left, arrowright: right, d: right, arrowup: jump, w: jump, ' ': jump, arrowdown: down, s: down };
/* Utan kamera är varje tryck också en uppsträckt hand och ett steg på stället */
export const pressed = () => { player.handAt[0] = game.time; runStep(); };

addEventListener('keydown', e => {
  sound.unlock();
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input[type=text],select')) return;
  const k = e.key.toLowerCase();
  if (k === 'm') return toggleSound();
  if (traning.on) return traning.key(k, e);
  if (k === 'escape' || k === 'p') return ui.mode === 'spel' ? pause() : resume();
  if (ui.mode !== 'spel') return;
  if (k === 'c' && game.byCamera) return recalibrate();
  if (round.counting > 0 && !['arrowleft', 'a', 'arrowright', 'd'].includes(k)) return;
  if (POWER_KEYS[k]) return usePower(POWER_KEYS[k]);
  if (KEYS[k]) { e.preventDefault(); if (!e.repeat) { KEYS[k](); pressed(); } }
});
addEventListener('keyup', e => { if (['arrowdown', 's'].includes(e.key.toLowerCase())) player.duckKey = false; });
addEventListener('blur', () => { player.duckKey = false; });

const playing = () => ui.mode === 'spel' && round.counting <= 0;
let swipe = null;
$('scen').addEventListener('pointerdown', e => { sound.unlock(); swipe = { x: e.clientX, y: e.clientY }; if (playing() && !game.waiting) pressed(); });
$('scen').addEventListener('pointermove', e => {
  if (!swipe || !playing()) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 34) return;
  if (Math.abs(dx) > Math.abs(dy)) setLane(player.lane + Math.sign(dx)); else if (dy < 0) jump(); else player.duckUntil = game.time + 0.75 + CONFIG.tunnel.hold;
  swipe = null;
});
addEventListener('pointerup', () => { swipe = null; });
