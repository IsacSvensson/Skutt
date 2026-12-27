/* Vädret: det som svävar i luften i varje värld, och oväder som drar in och drar bort.
   Varje sort är en lista med inställningar som glider över i varandra, så att en snöstorm växer fram i stället för att slås på. */
import { Color } from './bygg.js';
import { damp } from '../util.js';
import { scene } from './ritare.js';
import { air } from './yta.js';
import { makeWeather, spriteOf } from './partiklar.js';

/* shape = två former som blandas, color = två färger, size = meter, amount = hur stor del av lådan som används (0 till 1),
   fall = meter per sekund, swing = hur mycket det vajar, wind = sidvind, back = mot betraktaren, streak = utdraget, glow = lyser själv */
const BASE = { shape: ['prick', 'prick'], color: ['#ffffff', '#ffffff'], size: 0.08, amount: 0.3, fall: 1.2, swing: 0.5, wind: 0, back: 0, streak: 0, glow: 0, alpha: 0.9, sway: 1 };
export const WEATHER = {
  vinter: { shape: ['prick', 'flinga'], size: 0.075, amount: 0.5, fall: 1.5, swing: 0.6, wind: 0.3 },
  snostorm: { shape: ['prick', 'prick'], size: 0.085, amount: 1, fall: 5, swing: 0.5, wind: -15, back: 7, streak: 2.2, alpha: 0.95, sway: 3.6 },
  djungel: { shape: ['prick', 'lov'], color: ['#fff6b0', '#a8d860'], size: 0.075, amount: 0.16, fall: 0.35, swing: 1.3 },
  eldflugor: { shape: ['prick', 'prick'], color: ['#f4ff9a', '#9affc0'], size: 0.085, amount: 0.2, fall: 0, swing: 1.6, glow: 1 },
  guldstoft: { shape: ['prick', 'blink'], color: ['#ffe27a', '#fff6cc'], size: 0.085, amount: 0.24, fall: 0.4, swing: 1.2, glow: 0.9 },
  godis: { shape: ['prick', 'strossel'], color: ['#ffffff', '#ff9ac6'], size: 0.075, amount: 0.24, fall: 0.5, swing: 1.1 },
  sockersno: { shape: ['prick', 'blink'], color: ['#ffffff', '#d8b8ff'], size: 0.08, amount: 0.34, fall: 0.7, swing: 1, glow: 0.45 },
  spel: { shape: ['ruta', 'ruta'], color: ['#9ff0ff', '#fff2a0'], size: 0.045, amount: 0.16, fall: -0.4, swing: 0.8, glow: 0.7 },
  aska: { shape: ['ruta', 'gnista'], color: ['#ffb04a', '#ff6a3a'], size: 0.055, amount: 0.34, fall: -1.4, swing: 1, wind: 1.2, glow: 1 },
  regn: { shape: ['gnista', 'gnista'], color: ['#cfe4f6', '#a8cdee'], size: 0.055, amount: 0.75, fall: 17, swing: 0, wind: -2, back: 2, streak: 5, alpha: 0.55, sway: 1.8 },
  musik: { shape: ['prick', 'not'], color: ['#ffdf9a', '#ff9ac0'], size: 0.075, amount: 0.15, fall: -0.25, swing: 1.1, glow: 0.7 },
  scengnistor: { shape: ['blink', 'konfetti'], color: ['#ffe39a', '#8cf0ff'], size: 0.085, amount: 0.3, fall: 0.7, swing: 1, glow: 0.7 },
};
const THEME = { djungelnatt: 'eldflugor', guldstaden: 'guldstoft', lakritsnatt: 'sockersno', lavahimmel: 'aska', ovader: 'regn', regnkvall: 'regn', scenljus: 'scengnistor' };

const w = makeWeather(1100); scene.add(w.mesh); const now = { ...BASE }, NUMBERS = ['size', 'amount', 'fall', 'swing', 'wind', 'back', 'streak', 'glow', 'alpha', 'sway'], c = new Color();
let base = 'vinter', extra = null, shown = null;
export const weather = { get name() { return extra ?? base; }, get gust() { return now.sway; }, get wind() { return now.wind; } };
/* Vädret som hör till världen och temat */
export function weatherFor(world, theme) { base = THEME[theme] ?? world; }
/* Oväder som drar in. null = tillbaka till det vanliga. */
export function setWeather(name) { extra = name; }
/* Extra vind i träden, till exempel när den stora bollen rullar förbi */
let push = 0; export const gustBy = v => { push = v; };
export function moveWeather(dt, jump = false) {
  const name = weather.name, want = { ...BASE, ...WEATHER[name] }, k = jump ? 1 : damp(1.4, dt), u = w.u;
  for (const n of NUMBERS) now[n] += (want[n] - now[n]) * k;
  u.uColor.value.lerp(c.set(want.color[0]), k); u.uColor2.value.lerp(c.set(want.color[1]), k);
  if (shown !== name && (jump || shown === null || now.amount > want.amount * 0.6)) { shown = name; u.uSprite.value.set(spriteOf(want.shape[0]), spriteOf(want.shape[1])); }
  u.uSize.value = now.size; u.uAmount.value = now.amount; u.uSwing.value = now.swing; u.uStreak.value = now.streak < 0.15 ? 0 : now.streak; u.uGlow.value = now.glow; u.uAlpha.value = now.alpha;
  w.move(dt, now); air.wind.value += (now.sway + push - air.wind.value) * damp(2, dt);
}
