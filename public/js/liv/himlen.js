/* Det som händer på himlen: väder som drar förbi, regnbågen efteråt, stjärnfall när det är natt, och åska när det regnar. */
import { calmMotion, mix } from '../util.js';
import { THEMES } from '../teman.js';
import { env, setWeather } from '../world.js';
import { fallingStar, lightning, rainbow } from '../grafik/kupol.js';
import { weather } from '../grafik/vader.js';
import { spray } from '../grafik/partiklar.js';
import { sound } from '../sound.js';

/* Väder som kan dra förbi i varje värld. day och night hör till himlen just nu. I ett tema där det redan regnar blir det uppehåll i stället. */
const PASSING = {
  vinter: { day: ['snoby'], night: ['snoby', 'stjarnfall'] }, djungel: { day: ['skur', 'lovvind'], night: ['lovvind', 'stjarnfall'] }, godis: { day: ['strosselregn'], night: ['strosselregn', 'stjarnfall'] },
  spel: { day: ['pixelregn'], night: ['pixelregn', 'stjarnfall'] }, musik: { day: ['konfettiregn'], night: ['konfettiregn', 'stjarnfall'] }, skate: { day: ['skur', 'sandvind'], night: ['sandvind', 'stjarnfall'] },
  halloween: { day: ['fladdermoss', 'tjocka'], night: ['fladdermoss', 'tjocka', 'stjarnfall'] },
};
const LONG = 12, ARC = 15, R = Math.random;                      // sekunder: vädret och regnbågen
let now = null, left = 0, arc = 0, star = 5, flash = 8, thunder = 0, splash = 0, last = null;

export const night = () => THEMES[env.sky].stars >= 0.5, rainy = () => weather.own === 'regn', passing = () => now;
const bow = on => rainbow(on, { block: env.name === 'spel' ? 2.2 : 0 });
/* Ett nytt väder drar in. Aldrig samma två gånger i rad om det finns fler. */
export function startWeather(name = null) {
  const list = rainy() ? ['uppehall'] : PASSING[env.name][night() ? 'night' : 'day']; name ??= list.length > 1 ? list.filter(n => n !== last)[Math.floor(R() * (list.length - 1))] : list[0];
  now = last = name; left = LONG; star = 0.6; setWeather(name); if (name === 'uppehall') { arc = ARC; bow(true); }
}
export function endWeather() { if (!now) return; if (now === 'skur') { arc = ARC; bow(true); } now = null; left = 0; setWeather(null); }
/* Klar himmel, när en ny runda börjar och när rundan är slut */
export function clearSky() { if (now) setWeather(null); now = null; left = arc = 0; star = 5; flash = 8; thunder = 0; rainbow(false, { now: true }); }

/* calm = spelaren har inget annat att tänka på. loud = ljud är på. */
export function moveSky(dt, { calm, loud }) {
  if (now && (left -= dt) <= 0) endWeather();
  if (arc > 0 && (arc -= dt) <= 0) bow(false);
  // En stjärna då och då, och många i ett stjärnfall
  if (night() && !rainy() && (star -= dt) <= 0) { const many = now === 'stjarnfall'; star = many ? mix(0.45, 1.1, R()) : mix(7, 15, R()); const way = R() < 0.5 ? -1 : 1; fallingStar(-way * mix(35, 90, R()), mix(29, 40, R()), way); if (loud && (many || R() < 0.5)) sound.twinkle(R()); }
  // Dropparna stänker på vägen
  if (weather.wet > 0.4 && (splash -= dt) <= 0) { splash = 0.045; spray({ x: mix(-5.5, 5.5, R()), y: 0.05, z: mix(-17, 3, R()), n: 2, shape: 'droppe', color: ['#ffffff', '#d4ecff'], area: 0.05, speed: 0.5, up: [1, 1.9], size: [0.055, 0.03], life: 0.28, gravity: 11, alpha: 0.85 }); }
  // En enda blixt åt gången och långt emellan, och ingen alls för den som har bett om lugna rörelser. Mullret kommer en stund efteråt.
  if (calm && rainy() && !now && (flash -= dt) <= 0) { flash = mix(9, 18, R()); thunder = mix(0.5, 1.5, R()); if (!calmMotion.matches) lightning(0.75); }
  if (thunder > 0 && (thunder -= dt) <= 0 && loud) sound.thunder(R());
}
