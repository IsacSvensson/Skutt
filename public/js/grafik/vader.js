/* Vädret: det som svävar i luften i varje värld, och oväder som drar in och drar bort.
   Varje sort är en lista med inställningar som glider över i varandra, så att en snöstorm växer fram i stället för att slås på. */
import { Color } from './bygg.js';
import { damp } from '../util.js';
import { scene } from './ritare.js';
import { air } from './yta.js';
import { makeWeather, spriteOf } from './partiklar.js';

/* shape = två former som blandas, color = två färger, size = meter, amount = hur stor del av lådan som används (0 till 1),
   fall = meter per sekund, swing = hur mycket det vajar, wind = sidvind, back = mot betraktaren, streak = utdraget, glow = lyser själv,
   many = 1 när alla regnbågens färger ska vara med, wet = hur blöt vägen är, veil = hur mycket dimman kryper närmare */
const BASE = { shape: ['prick', 'prick'], color: ['#ffffff', '#ffffff'], size: 0.08, amount: 0.3, fall: 1.2, swing: 0.5, wind: 0, back: 0, streak: 0, glow: 0, alpha: 0.9, many: 0, wet: 0, veil: 0, sway: 1 };
export const WEATHER = {
  vinter: { shape: ['prick', 'flinga'], size: 0.075, amount: 0.5, fall: 1.5, swing: 0.6, wind: 0.3 },
  snostorm: { shape: ['prick', 'prick'], size: 0.085, amount: 1, fall: 5, swing: 0.5, wind: -15, back: 7, streak: 2.2, alpha: 0.95, veil: 0.7, sway: 3.6 },
  djungel: { shape: ['prick', 'lov'], color: ['#fff6b0', '#a8d860'], size: 0.075, amount: 0.16, fall: 0.35, swing: 1.3 },
  eldflugor: { shape: ['prick', 'prick'], color: ['#f4ff9a', '#9affc0'], size: 0.085, amount: 0.2, fall: 0, swing: 1.6, glow: 1 },
  guldstoft: { shape: ['prick', 'blink'], color: ['#ffe27a', '#fff6cc'], size: 0.085, amount: 0.24, fall: 0.4, swing: 1.2, glow: 0.9 },
  godis: { shape: ['prick', 'strossel'], color: ['#ffffff', '#ff9ac6'], size: 0.075, amount: 0.24, fall: 0.5, swing: 1.1 },
  sockersno: { shape: ['prick', 'blink'], color: ['#ffffff', '#d8b8ff'], size: 0.08, amount: 0.34, fall: 0.7, swing: 1, glow: 0.45 },
  spel: { shape: ['ruta', 'ruta'], color: ['#9ff0ff', '#fff2a0'], size: 0.045, amount: 0.16, fall: -0.4, swing: 0.8, glow: 0.7 },
  aska: { shape: ['ruta', 'gnista'], color: ['#ffb04a', '#ff6a3a'], size: 0.055, amount: 0.34, fall: -1.4, swing: 1, wind: 1.2, glow: 1 },
  regn: { shape: ['gnista', 'gnista'], color: ['#cfe4f6', '#a8cdee'], size: 0.06, amount: 0.85, fall: 17, swing: 0, wind: -2, back: 2, streak: 5, alpha: 0.75, wet: 0.85, veil: 0.2, sway: 1.8 },
  musik: { shape: ['prick', 'not'], color: ['#ffdf9a', '#ff9ac0'], size: 0.075, amount: 0.15, fall: -0.25, swing: 1.1, glow: 0.7 },
  skate: { shape: ['prick', 'blink'], color: ['#fff6d8', '#ffffff'], size: 0.06, amount: 0.14, fall: 0.2, swing: 1, wind: -1.2, glow: 0.5 },
  strandgnistor: { shape: ['prick', 'blink'], color: ['#ff9cdc', '#8cf0f4'], size: 0.08, amount: 0.2, fall: -0.3, swing: 1.2, glow: 1 },
  halloween: { shape: ['prick', 'lov'], color: ['#c8d4ff', '#a86a4a'], size: 0.075, amount: 0.2, fall: 0.5, swing: 1.3, wind: -1.6 },
  glod: { shape: ['prick', 'gnista'], color: ['#ff9a3a', '#ff4a1e'], size: 0.06, amount: 0.26, fall: -1, swing: 1.2, wind: 0.8, glow: 1 },
  irrbloss: { shape: ['prick', 'prick'], color: ['#8dff4a', '#d8ffb0'], size: 0.1, amount: 0.14, fall: -0.1, swing: 1.7, glow: 1, veil: 0.35 },
  haxgnistor: { shape: ['prick', 'blink'], color: ['#d070ff', '#8dff4a'], size: 0.08, amount: 0.22, fall: -0.4, swing: 1.4, glow: 1 },
  // Väder som drar förbi en stund (se liv/himlen.js)
  snoby: { shape: ['prick', 'flinga'], size: 0.115, amount: 1, fall: 3, swing: 0.8, wind: -7, back: 4, streak: 0.4, alpha: 1, veil: 0.75, sway: 3 },
  skur: { shape: ['gnista', 'gnista'], color: ['#ffffff', '#cdeaff'], size: 0.06, amount: 0.9, fall: 16, swing: 0, wind: -1, back: 2, streak: 5, alpha: 0.85, wet: 0.9, veil: 0.25, sway: 2 },
  lovvind: { shape: ['lov', 'lov'], color: ['#a6dc4e', '#ffc23e'], size: 0.17, amount: 0.62, fall: 1.1, swing: 1.7, wind: -8, back: 5, sway: 3.4 },
  strosselregn: { shape: ['strossel', 'strossel'], size: 0.16, amount: 0.72, fall: 4.6, swing: 0.25, many: 1, sway: 1.4 },
  pixelregn: { shape: ['ruta', 'ruta'], size: 0.12, amount: 0.62, fall: 5, swing: 0, glow: 0.35, many: 1, sway: 1.3 },
  konfettiregn: { shape: ['konfetti', 'konfetti'], size: 0.14, amount: 0.72, fall: 1.9, swing: 1.3, glow: 0.5, many: 1, sway: 1.4 },
  sandvind: { shape: ['prick', 'prick'], color: ['#ffe9bc', '#ffffff'], size: 0.075, amount: 0.8, fall: 0.5, swing: 0.5, wind: -13, back: 5, streak: 1.3, alpha: 0.75, veil: 0.15, sway: 3.6 },
  fladdermoss: { shape: ['fladdermus', 'fladdermus'], color: ['#1b1226', '#4a2f5e'], size: 0.24, amount: 0.34, fall: -0.4, swing: 1.9, wind: -9, back: 7, alpha: 1, sway: 3 },
  tjocka: { shape: ['moln', 'moln'], color: ['#b9c4d8', '#8a94b0'], size: 0.62, amount: 0.3, fall: 0.1, swing: 0.8, wind: -3, back: 1.5, alpha: 0.22, veil: 1, sway: 1.6 },
  uppehall: { shape: ['prick', 'prick'], color: ['#fff6c8', '#ffffff'], size: 0.06, amount: 0.12, fall: 0.2, swing: 1, glow: 0.8 },
  stjarnfall: { shape: ['blink', 'blink'], color: ['#ffffff', '#ffe9a8'], size: 0.085, amount: 0.22, fall: 0.5, swing: 0.8, glow: 1 },
  scengnistor: { shape: ['blink', 'konfetti'], color: ['#ffe39a', '#8cf0ff'], size: 0.085, amount: 0.3, fall: 0.7, swing: 1, glow: 0.7 },
};
const THEME = { djungelnatt: 'eldflugor', guldstaden: 'guldstoft', lakritsnatt: 'sockersno', lavahimmel: 'aska', ovader: 'regn', regnkvall: 'regn', scenljus: 'scengnistor', neonstrand: 'strandgnistor', rodmane: 'glod', spokdimma: 'irrbloss', haxnatt: 'haxgnistor' };

const w = makeWeather(1100); scene.add(w.mesh); const now = { ...BASE }, NUMBERS = ['size', 'amount', 'fall', 'swing', 'wind', 'back', 'streak', 'glow', 'alpha', 'many', 'wet', 'veil', 'sway'];
let base = 'vinter', extra = null, shown = null;
/* name = vädret just nu, own = det som hör till temat */
export const weather = { get name() { return extra ?? base; }, get own() { return base; }, get gust() { return now.sway; }, get wind() { return now.wind; }, get wet() { return now.wet; } };
/* Vädret som hör till världen och temat */
export function weatherFor(world, theme) { base = THEME[theme] ?? world; }
/* Oväder som drar in. null = tillbaka till det vanliga. */
export function setWeather(name) { extra = name; }
/* Extra vind i träden, till exempel när den stora bollen rullar förbi */
let push = 0; export const gustBy = v => { push = v; };
const full = Object.fromEntries(Object.entries(WEATHER).map(([k, v]) => { const f = { ...BASE, ...v }; f.tone = f.color.map(x => new Color(x)); return [k, f]; }));      // färdiga inställningar, så att inget skapas varje bild
export function moveWeather(dt, jump = false) {
  const name = weather.name, want = full[name], k = jump ? 1 : damp(1.4, dt), u = w.u;
  for (const n of NUMBERS) now[n] += (want[n] - now[n]) * k;
  u.uColor.value.lerp(want.tone[0], k); u.uColor2.value.lerp(want.tone[1], k);
  if (shown !== name && (jump || shown === null || now.amount > want.amount * 0.6)) { shown = name; u.uSprite.value.set(spriteOf(want.shape[0]), spriteOf(want.shape[1])); }
  u.uSize.value = now.size; u.uAmount.value = now.amount; u.uSwing.value = now.swing; u.uStreak.value = now.streak < 0.15 ? 0 : now.streak; u.uGlow.value = now.glow; u.uAlpha.value = now.alpha; u.uMany.value = now.many;
  w.move(dt, now); scene.fog.near = 34 - 16 * now.veil; scene.fog.far = 122 - 34 * now.veil; air.wind.value += (now.sway + push - air.wind.value) * damp(2, dt);
}
