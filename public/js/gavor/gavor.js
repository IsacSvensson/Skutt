/* Frågebubblorna i spelet: vad som händer när en bubbla spricker. Reglerna finns i regler.js, modellerna i foremal.js och jätten i jatte.js.
   Jätten är en superkraft som de andra (game.power), så hindren och scenerna behandlar den likadant. Magneten och skölden verkar medan man springer som vanligt. */
import { CONFIG } from '../config.js';
import { damp } from '../util.js';
import { sound } from '../sound.js';
import { ring } from '../effekter.js';
import { takeStar } from '../krafter.js';
import { air, scene } from '../world.js';
import { spray } from '../grafik/partiklar.js';
import { addScore, cheer, game, heal, on, player, punch } from '../spel/lage.js';
import { film, makeMagnet, makeQuestion } from './foremal.js';
import { becomeGiant, drawGiant, moveGiant, resetGiant } from './jatte.js';

const RAINBOW = ['#ff6b8b', '#ffd23f', '#7ee08a', '#6cc7ff', '#c79bff', '#ffffff'];
const pieces = (y, area, shape) => spray({ x: player.x, y, z: 0, n: 32, shape, color: RAINBOW, area, speed: [2.5, 6], up: 1.4, size: [0.22, 0.05], life: 0.8, gravity: 5.5, drag: 1.3, glow: true, still: true });

/* Det finns bara en bubbla på vägen åt gången */
let bubble = null, magnet = null, shield = null, magnetSize = 0, shieldSize = 0, side = 1;
const makeShield = () => { const m = film({ wobble: 1.5 }); m.visible = false; scene.add(m); return m; };
export function takeGift() { bubble ??= makeQuestion(); bubble.visible = true; return bubble; }
/* Bygger allt i förväg och svarar med det som ska synas */
export function warmGifts() { if (!bubble) { bubble = makeQuestion(); bubble.visible = false; } if (!magnet) { magnet = makeMagnet(); magnet.visible = false; } return [bubble, magnet, shield ??= makeShield()]; }

/* Vad som går just nu. Jätten ryms inte på en skateboard, och den hemliga porten leder till bonusbanan. */
const possible = g => ({ jatte: !g.power && !g.ride && !g.scene, magnet: !g.magnet && !g.scene, skold: !g.shield, hjarta: g.hearts < g.mode.hearts, port: !g.scene && g.level > 1 && !g.eventDue && !g.bossDue && g.events.kinds.includes('bonus') });
const START = {
  jatte() { becomeGiant(); on.power('jatte'); },
  magnet(g) { g.magnet = { name: 'magnet', t: 0, time: CONFIG.gifts.magnet.time }; rain(g); },
  skold(g) { g.shield = true; },
  hjarta() { heal(); spray({ x: player.x, y: 1.6, z: 0, n: 14, shape: 'hjarta', color: ['#ff4b66', '#ff8fa4', '#ffffff'], area: 0.7, speed: 1.6, up: 2.6, size: [0.34, 0.2], life: 1.1, gravity: 1.5, drag: 1, still: true }); },
  port(g) { g.eventDue = { choices: ['bonus'], level: g.level, from: -1 }; },
};
export function openGift() {
  const g = game, what = g.gifts.open(possible(g)) ?? 'inget'; g.tally.gifts.push([g.level, what]); pieces(1.25, 0.8, ['droppe', 'blink', 'stjarna']); ring(player.x, RAINBOW, 24, 6);
  START[what]?.(g); punch(0.8); cheer(); addScore(CONFIG.gifts.points); sound.gift(what); on.gift(what);   // mitt i en scen, med sköld och alla hjärtan, finns inget att ge. Då blir det bara poäng.
}
/* Stjärnor faller ned över alla filer, där inget står i vägen */
function rain(g) {
  const { stars, time } = CONFIG.gifts.magnet, near = 15, far = Math.min(g.speed * time, 98);
  for (let i = 0; i < stars; i++) {
    const z = -near - (far - near) * i / stars; if (g.rows.some(r => !r.done && z < r.z + 3.2 && z > r.z - r.length - 3.2)) continue;
    const mesh = takeStar(false); mesh.scale.setScalar(1.6); g.stars.push({ lane: [1, 0, 2, 1, 2, 0][i % 6], side: 0, find: null, extra: true, mesh, z, done: false, n: i % 4 + 1, wait: i * 0.04 });
  }
  g.stars.sort((a, b) => b.z - a.z);
}
/* Skölden tar smällen i stället för spelaren */
export function popShield() { game.shield = false; shieldSize = 0; shield.visible = false; sound.pop(); pieces(player.y + 1, 1, ['droppe', 'bubbla', 'blink']); }

export function moveGifts(dt, dist) { moveGiant(dt, dist); const m = game.magnet; if (m && (m.t += dt) >= m.time) game.magnet = null; }
export const resetGifts = resetGiant;

/* En gång per bild */
let spark = 0;
export function drawGifts(dt) {
  const g = game, p = player, t = air.time.value, wear = g.magnet && !g.scene, blink = (spark -= dt) < 0; if (blink) spark = 0.07;
  if (bubble?.visible) {
    const { x, y, z } = bubble.position, { mark, skin, stars } = bubble.userData; mark.rotation.y = 0.55 * Math.sin(t * 2.3); mark.rotation.z = 0.09 * Math.sin(t * 3.1); skin.rotation.y = t * 0.5; stars.rotation.y = t * 1.7;
    if (blink && z > -50 && z < 0) spray({ x, y, z, n: 1, shape: 'blink', color: RAINBOW, area: 1.1, speed: 0.5, up: 0.5, size: [0.22, 0.02], life: 0.8, gravity: -0.4, glow: true });
  }
  // Magneten svävar bredvid figuren, på den sida där det finns plats, och stjärnorna lämnar ett spår efter sig
  magnetSize += ((wear && g.magnet.time - g.magnet.t > 0.3 ? 1 : 0) - magnetSize) * damp(9, dt); if (wear) magnet ??= makeMagnet();
  if (magnet) { side += ((p.x < -1.2 ? -1 : 1) - side) * damp(6, dt); magnet.visible = magnetSize > 0.02; magnet.scale.setScalar(magnetSize * (0.98 + 0.07 * Math.sin(t * 9))); magnet.position.set(p.x + side * 1.02, p.y + 1.5 + 0.08 * Math.sin(t * 4), -0.15); magnet.rotation.set(0, 0.25 * Math.sin(t * 5) + side * 0.2, side * -0.16); }
  if (blink) for (const s of g.stars) if (s.pull > 0 && !s.done) spray({ x: s.mesh.position.x, y: s.mesh.position.y, z: s.mesh.position.z, n: 2, shape: 'blink', color: ['#ffe28a', '#ffffff'], area: 0.15, speed: 0.4, size: [0.24, 0.03], life: 0.4, glow: true, still: true });
  shieldSize += ((g.shield ? 1 : 0) - shieldSize) * damp(7, dt); if (g.shield) shield ??= makeShield();
  if (shield) { shield.visible = g.shield && !g.scene?.view; const s = shieldSize * 1.22 * p.grow, low = 1 - 0.32 * p.duck; shield.scale.set(s, s * low, s); shield.position.set(p.x, p.y + 1.02 * p.grow * low, 0); shield.rotation.y = t * 0.5; }
  drawGiant();
}
