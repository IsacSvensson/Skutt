/* Fyrverkeriet: raketer stiger bakom scenen och slår ut i takt med musiken, som bollar, ringar, hjärtan och stjärnor.
   firework() används också när något stort ska firas, till exempel en vunnen boss. Aldrig fler än två smällar i sekunden, och inget blinkar över hela bilden. */
import { air, Group } from '../world.js';
import { spray } from '../grafik/partiklar.js';
import { sound } from '../sound.js';
import { smooth } from '../util.js';

const P = Math.PI, R = Math.random, COLORS = [['#ff5f8f', '#ffc0d4'], ['#ffd04a', '#fff3c0'], ['#5fdcff', '#d6f6ff'], ['#b98cff', '#e9d8ff'], ['#7dff9a', '#e0ffd8'], ['#ff8a4a', '#ffe08a']];
/* Riktningar mot betraktaren, ungefär en enhet långa. n = antal gnistor. */
const FORMS = {
  boll: [54, () => { const a = R() * P * 2, q = R() * 2 - 1, r = Math.sqrt(1 - q * q); return [Math.cos(a) * r, q, Math.sin(a) * r]; }],
  ring: [40, i => { const a = i / 40 * P * 2; return [Math.cos(a), Math.sin(a) * 0.92, 0.25 * Math.sin(a)]; }],
  hjarta: [44, i => { const a = i / 44 * P * 2; return [Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 15, 0]; }],
  stjarna: [50, i => { const k = i / 50 * 10, j = Math.floor(k), u = k - j, c = n => { const a = n * P / 5 + P / 2, r = n % 2 ? 0.46 : 1.1; return [Math.cos(a) * r, Math.sin(a) * r]; }, [ax, ay] = c(j), [bx, by] = c(j + 1); return [ax + (bx - ax) * u, ay + (by - ay) * u, 0]; }],
};
export function firework(x, y, z, { form = 'boll', colors = COLORS[Math.floor(R() * COLORS.length)], size = 6, loud = true } = {}) {
  const [n, way] = FORMS[form], v = size * 1.7, common = { x, y, z, n: 1, area: 0, speed: 0, gravity: 1.7, drag: 1.7, glow: true, still: true };
  for (let i = 0; i < n; i++) { const [dx, dy, dz] = way(i); spray({ ...common, shape: i % 3 ? 'prick' : 'blink', color: colors[i % 4 ? 0 : 1], dir: [dx * v, dy * v + 0.8, dz * v], size: [size * 0.1, size * 0.045], life: 1.8 }); }
  if (form !== 'boll') for (let i = 0; i < 12; i++) { const [dx, dy, dz] = FORMS.boll[1](i); spray({ ...common, shape: 'blink', color: colors[1], dir: [dx * v * 0.45, dy * v * 0.45, dz * v * 0.45], size: [size * 0.09, size * 0.03], life: 1.3 }); }
  spray({ ...common, shape: 'prick', color: colors[1], size: [size * 0.5, size * 0.12], life: 0.22, gravity: 0 }); if (loud) sound.firework(0.8 + R() * 0.5);
}
/* Raketens spår på väg upp */
const trail = (x, y, z, color) => spray({ x, y, z, n: 1, shape: 'prick', color, area: 0.1, speed: 0.4, up: -1.5, size: [0.55, 0.1], life: 0.6, gravity: 1, glow: true, still: true });

const RISE = 0.8, SHOW = ['boll', 'ring', 'boll', 'hjarta', 'boll', 'stjarna', 'ring', 'hjarta', 'boll', 'boll', 'ring', 'boll', 'stjarna'];
export const fyrverkeri = { time: 13, make() {
  const root = new Group(); let list = [], n = 0, next = 0;
  return { root, start() { list = []; n = 0; next = 0; }, play(t, dt, { loud }) {
    if (!dt) return; const beat = air.time.value * 2.1;
    // Varannan taktslag, och på varje i slutet. Raketen skickas iväg så att den smäller på slaget.
    if (n < SHOW.length && beat >= next) { const hit = Math.ceil(beat + RISE * 2.1), side = n % 2 ? 1 : -1; list.push({ at: hit / 2.1, x: side * (10 + R() * 11), y: 11.5 + R() * 2.5, z: -38 - R() * 6, form: SHOW[n], colors: COLORS[n % COLORS.length] }); n++; next = hit - RISE * 2.1 + (n > 8 ? 1 : 2) - 0.5; }
    list = list.filter(r => { const u = 1 - (r.at - air.time.value) / RISE; if (u >= 1) { firework(r.x, r.y, r.z, { ...r, loud, size: 6.6 }); return false; } if (u > 0) trail(r.x + (1 - u) * 1.5 * Math.sign(r.x), 1 + (r.y - 1) * smooth(0, 1.15, u) * 1.06, r.z, r.colors[1]); return true; });
  } };
} };
