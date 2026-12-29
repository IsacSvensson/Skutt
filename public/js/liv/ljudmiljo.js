/* Ljudet i bakgrunden: vind, regn, syrsor, publik långt bort och små läten då och då. Så tyst att det märks mest när det försvinner.
   Ingen melodi. En låt som går om och om igen blir fort tjatig. */
import { damp, mix } from '../util.js';
import { env } from '../world.js';
import { weather } from '../grafik/vader.js';
import { sound } from '../sound.js';
import { night } from './himlen.js';

/* Två brus: ett mörkt och ett ljust, var och ett [frekvens i Hz, hur smalt, styrka]. swell = hur mycket det går i vågor. */
const BEDS = {
  vinter: { deep: [360, 0.7, 0.075], air: [1500, 1.6, 0.013], swell: 0.55 }, djungel: { deep: [300, 0.5, 0.04], air: [6400, 2.5, 0.022], swell: 0.25 }, godis: { deep: [260, 0.6, 0.045], air: [5200, 1, 0.005], swell: 0.5 },
  spel: { deep: [170, 0.8, 0.08], air: [2400, 1, 0.005], swell: 0.35 }, musik: { deep: [270, 0.8, 0.07], air: [1050, 1, 0.022], swell: 0.5 },
  // Vågorna rullar in och drar sig tillbaka
  skate: { deep: [420, 0.5, 0.07], air: [2600, 0.6, 0.026], swell: 0.85 }, sandvind: { deep: [420, 0.6, 0.09], air: [4400, 0.8, 0.035], swell: 0.6 },
  // Vinden viner i kala träd
  halloween: { deep: [250, 1.4, 0.13], air: [820, 7, 0.05], swell: 0.9 }, tjocka: { deep: [150, 1, 0.16], air: [620, 9, 0.05], swell: 0.9 },
  // Vädret låter mer än platsen
  snoby: { deep: [430, 0.7, 0.14], air: [1100, 3, 0.055], swell: 0.6 }, snostorm: { deep: [430, 0.7, 0.18], air: [1200, 4, 0.08], swell: 0.5 }, lovvind: { deep: [420, 0.6, 0.09], air: [5200, 0.8, 0.03], swell: 0.6 },
  regn: { deep: [800, 0.4, 0.03], air: [4600, 0.5, 0.04], swell: 0.15 }, skur: { deep: [800, 0.4, 0.035], air: [4600, 0.5, 0.05], swell: 0.15 }, strosselregn: { deep: [260, 0.6, 0.045], air: [6800, 1.2, 0.022], swell: 0.2 }, aska: { deep: [110, 0.8, 0.12], air: [1800, 1, 0.004], swell: 0.5 },
};
const R = Math.random, any = list => list[Math.floor(R() * list.length)], soft = (f, o) => sound.tone(f, { type: 'sine', room: 0.7, ...o });
/* Små läten, var och ett i en egen riktning. Svagare än allt som hör till spelet. */
const CALLS = {
  mes: pan => [0, 0.17, 0.34, 0.51].forEach((at, i) => soft(i % 2 ? 3300 : 4100, { len: 0.12, vol: 0.036, at, pan })),
  uggla: () => [[0, 0.3], [0.62, 0.16], [0.84, 0.5]].forEach(([at, len]) => sound.vocal('u', 372, { to: 345, len, vol: 0.055, at, room: 1 })),
  vissla: pan => { const f = mix(1300, 1900, R()); soft(f, { to: f * 1.5, len: 0.2, vol: 0.04, pan }); soft(f * 1.5, { to: f * 1.1, len: 0.26, vol: 0.04, at: 0.23, pan }); },
  drill: pan => { const f = mix(2300, 3000, R()); for (let i = 0; i < 8; i++) soft(f * (1 + 0.012 * i), { len: 0.05, vol: 0.036, at: i * 0.075, pan }); },
  tukan: () => [0, 0.2, 0.4].forEach(at => sound.vocal('o', 540, { to: 420, len: 0.13, vol: 0.04, rough: 0.8, at, room: 0.9 })),
  groda: () => [0, 0.26].forEach(at => sound.vocal('u', 176, { to: 150, len: 0.17, vol: 0.06, rough: 1, at, room: 0.8 })),
  syrsa: pan => { for (let b = 0; b < 3; b++) for (let i = 0; i < 4; i++) soft(4350, { len: 0.045, vol: 0.026, at: b * 0.42 + i * 0.06, pan, room: 0.3 }); },
  speldosa: pan => { const s = [0, 2, 4, 7, 9, 12]; for (let i = 0, n = 1 + Math.floor(R() * 3); i < n; i++) soft(1046.5 * 2 ** (any(s) / 12), { len: 1.1, vol: 0.02, at: i * 0.28, pan }); },
  bubbla: pan => soft(mix(300, 420, R()), { to: 980, len: 0.08, vol: 0.075, pan }),
  pip: pan => { const s = any([[0, 7, 12], [12, 7], [0, 4, 7, 12], [7, 12]]); s.forEach((n, i) => sound.tone(659 * 2 ** (n / 12), { type: 'square', len: 0.06, vol: 0.018, at: i * 0.085, pan, room: 0.6 })); },
  jubel: () => { for (let i = 0; i < 6; i++) sound.vocal(any(['a', 'e', 'o']), mix(210, 420, R()), { to: mix(260, 460, R()), len: mix(0.9, 1.7, R()), vol: 0.013, at: R() * 0.35, room: 1 }); },
  ljudprov: () => [0, 0.5].forEach(at => { sound.tone(96, { to: 48, len: 0.2, vol: 0.09, type: 'sine', at, room: 0.9 }); }),
  strang: pan => { const f = any([110, 146.8, 196, 246.9]); sound.tone(f, { len: 1.4, vol: 0.034, pan, room: 0.8 }); sound.tone(f * 2.003, { len: 0.9, vol: 0.015, type: 'sine', pan, room: 0.8 }); },
  mas: pan => { const f = mix(1050, 1250, R()); [0, 0.26, 0.46, 0.64].slice(0, 2 + Math.floor(R() * 3)).forEach((at, i) => { soft(f * 1.25, { to: f * 0.8, len: i ? 0.17 : 0.3, vol: 0.03, type: 'triangle', at, pan, room: 0.9 }); }); },
  glassbil: pan => { const s = any([[0, 4, 7, 12], [7, 4, 7, 0], [12, 7, 9, 7]]); s.forEach((n, i) => soft(1046.5 * 2 ** (n / 12), { len: 0.5, vol: 0.015, at: i * 0.21, pan, room: 1 })); },
  /* Någon annan åker bräda längre bort: hjulen över två fogar, och ett litet hopp */
  hjul: pan => { [0, 0.09, 0.5, 0.59].forEach(at => sound.tone(210, { to: 120, len: 0.05, vol: 0.05, at, pan, room: 0.8 })); sound.noise(0.5, 0.05, 900, { room: 0.8 }); },
  /* En varg långt bort, en grind som gnisslar, någon som viskar, steg som släpar, ett hjärta och ett skratt i mörkret */
  varg: () => { sound.vocal('u', 255, { to: 510, len: 0.7, vol: 0.05, room: 1 }); sound.vocal('u', 510, { to: 465, len: 1.5, vol: 0.06, at: 0.62, room: 1 }); sound.vocal('u', 465, { to: 290, len: 0.9, vol: 0.04, at: 2, room: 1 }); },
  gnissel: pan => { let f = mix(520, 700, R()); for (let i = 0; i < 9; i++) { const g = f * mix(0.96, 1.13, R()); sound.tone(f, { to: g, len: 0.11, vol: 0.014, type: 'sawtooth', at: i * 0.1 + R() * 0.02, pan, room: 0.8 }); f = g; } },
  viskning: () => { for (let i = 0, n = 5 + Math.floor(R() * 4), at = 0; i < n; i++) { const len = mix(0.09, 0.24, R()); sound.noise(len, 0.075, any([1500, 2300, 3400]), { type: 'bandpass', at, room: 0.7 }); at += len + mix(0.02, 0.1, R()); } },
  slap: pan => [0, 0.95, 1.9].forEach((at, i) => { const near = 1 - i * 0.2; sound.tone(82, { to: 48, len: 0.12, vol: 0.1 * near, type: 'sine', at, pan, room: 0.6 }); sound.noise(0.5, 0.05 * near, 620, { at: at + 0.26, room: 0.5 }); }),
  hjarta: () => [0, 0.27, 1, 1.27, 2, 2.27].forEach((at, i) => sound.tone(i % 2 ? 52 : 60, { to: 34, len: 0.17, vol: i % 2 ? 0.13 : 0.18, type: 'sine', at })),
  skratt: () => [0, 0.21, 0.41, 0.6, 0.78].forEach((at, i) => sound.vocal('a', 128 - i * 7, { to: 104 - i * 7, len: 0.15, vol: 0.05, rough: 1, at, room: 1 })),
  droppe: pan => { const f = mix(1500, 2900, R()); soft(f, { to: f * 0.7, len: 0.035, vol: 0.036, pan, room: 0.3 }); },
};
const WHO = { vinter: { day: ['mes'], night: ['uggla'] }, djungel: { day: ['vissla', 'drill', 'tukan'], night: ['syrsa', 'syrsa', 'groda', 'uggla'] }, godis: { day: ['speldosa', 'bubbla'], night: ['speldosa'] }, spel: { day: ['pip'], night: ['pip'] }, musik: { day: ['jubel', 'strang', 'ljudprov'], night: ['jubel', 'jubel', 'strang'] }, skate: { day: ['mas', 'mas', 'glassbil', 'hjul'], night: ['syrsa', 'hjul', 'mas'] }, halloween: { day: ['gnissel', 'viskning', 'slap', 'hjarta', 'skratt'], night: ['varg', 'varg', 'uggla', 'gnissel', 'viskning', 'slap', 'skratt'] } };
const WET = ['regn', 'skur'];

let master = null, layers = null, level = 0, wait = 3, drop = 0, clock = 0, beat = 0;
function begin() {
  const c = sound.ctx, rate = c.sampleRate, hiss = c.createBuffer(1, rate * 6, rate), d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;     // längre än det vanliga bruset, så att örat inte hör att det går runt
  master = c.createGain(); master.gain.value = 0; master.connect(sound.out);
  layers = ['deep', 'air'].map((name, i) => { const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = hiss; src.loop = true; src.playbackRate.value = i ? 1 : 0.87; f.type = 'bandpass'; g.gain.value = 0; src.connect(f).connect(g).connect(master); src.start(0, R() * 5); return { name, f, g }; });
}
/* much = hur mycket som ska höras, 0 till 1. Körs en gång per bild och ändrar bara ljudet fyra gånger i sekunden. */
export function moveAmbience(dt, much) {
  if (!sound.ctx) return; const want = sound.on ? much : 0; if (!master) { if (!want) return; begin(); }
  clock += dt; level += (want - level) * damp(want > level ? 0.8 : 5, dt); if ((beat -= dt) > 0) return; beat = 0.25;
  const bed = BEDS[weather.name] ?? BEDS[env.name], t = sound.ctx.currentTime; master.gain.setTargetAtTime(level < 0.01 ? 0 : level, t, 0.12);
  layers.forEach(({ name, f, g }, i) => { const [hz, q, vol] = bed[name], wave = 1 - bed.swell * (0.5 + 0.5 * Math.sin(clock * (0.55 + i * 0.23)) * Math.sin(clock * 0.31 + i)); f.frequency.setTargetAtTime(hz * (1 + 0.18 * bed.swell * Math.sin(clock * 0.43 + i)), t, 0.5); f.Q.setTargetAtTime(q, t, 0.5); g.gain.setTargetAtTime(vol * wave, t, 0.5); });
  if (level < 0.7) return; const pan = R() * 1.6 - 0.8, wet = WET.includes(weather.name);
  if (wet && (drop -= 0.25) <= 0) { drop = R() * 0.6; CALLS.droppe(pan); }
  if ((wait -= 0.25) <= 0) { wait = mix(3.5, 9, R()); if (!wet || env.name === 'musik') CALLS[any(WHO[env.name][night() ? 'night' : 'day'])](pan); }
}
/* Fliken kan gömmas utan att en enda bild till ritas, så tystnaden får inte vänta på nästa bild */
document.addEventListener('visibilitychange', () => { if (document.hidden && master) { level = 0; master.gain.setTargetAtTime(0, sound.ctx.currentTime, 0.05); } });
