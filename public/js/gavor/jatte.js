/* Jätten: figuren växer, vägen fylls av saker att trampa sönder, och varje hopp skakar sönder allt som är nära.
   Hindren som redan står på vägen sköter runPower i game.js. Sakerna här är bara till för nöjet och räknas inte som hinder. */
import { CONFIG } from '../config.js';
import { pick } from '../util.js';
import { sound } from '../sound.js';
import { steps } from '../avatar.js';
import { air, burst, byType, env, giveBack, kinds, takeObstacle } from '../world.js';
import { ring, shatter, shock } from '../effekter.js';
import { addScore, game, player, shake } from '../spel/lage.js';

const toys = []; let pace = 0, combo = 0;
export const isGiant = () => game.power?.name === 'jatte';

export function becomeGiant() {
  const g = game, c = CONFIG.gifts.jatte, list = byType('block').filter(k => !kinds[k].flat && !kinds[k].move && !kinds[k].roll); g.power = { name: 'jatte', t: 0, time: c.time }; combo = 0; shake(0.5);
  for (let z = c.near, i = 0; z < g.speed * c.time * 1.05; z += c.apart, i++) {
    if (g.rows.some(r => !r.done && -z < r.z + 4 && -z > r.z - r.length - 4)) continue;                       // inte mitt i ett hinder
    const o = takeObstacle(pick(list)); o.rotation.set(0, 0, 0); o.position.set(CONFIG.laneX[[1, 0, 2, 0, 1, 2][i % 6]], -9, -z); toys.push({ o, z: -z, t: -0.35 - i * 0.07, hit: Infinity });
  }
}
/* En tryckvåg längs vägen: det som är närmast går sönder först */
const wave = reach => { for (const t of toys) if (t.z > -reach) t.hit = Math.min(t.hit, -t.z * 0.012); };
/* Jätten har landat efter ett hopp */
export function quake() { const c = CONFIG.gifts.jatte; wave(c.quake + 8); shake(1); shock(player.x, 0, c.quake + 4); shock(player.x, 0, c.quake * 0.6, '#ffd97a', 0.4); ring(player.x, [...env.dust, '#ffd166'], 40, 11); burst(player.x, 0.2, 0, 40, env.dust, 10); sound.quake(); air.cheer.value = 1; return c.quake; }

function crush(t) {
  const { o } = t; if (o.visible && o.position.y > -1) { shatter(o, 12, 9, 7, 2.1); burst(o.position.x, 1, t.z, 12, [...env.dust, '#ffd166'], 8); addScore(CONFIG.gifts.jatte.points); sound.crunch(combo++); shake(0.3); }
  giveBack(o);
}
export function moveGiant(dt, dist) {
  const p = player, on = isGiant(), want = on ? CONFIG.gifts.jatte.size : 1;
  // Figuren växer med en studs och krymper likadant
  pace += ((want - p.grow) * 95 - pace * 10) * dt; p.grow += pace * dt; if (!on && Math.abs(p.grow - 1) < 0.004 && Math.abs(pace) < 0.05) { p.grow = 1; pace = 0; }
  if (!on && toys.length) wave(200);
  for (let i = toys.length - 1; i >= 0; i--) {
    const t = toys[i]; t.z += dist; t.t += dt; t.hit -= dt; if (t.z >= -2.6 || t.hit <= 0) { crush(t); toys.splice(i, 1); continue; }
    const up = Math.min(1, Math.max(0, t.t / 0.3)), s = up * (1 + 0.5 * Math.sin(up * Math.PI)); t.o.position.set(t.o.position.x, up ? 0 : -9, t.z); t.o.scale.set(1, Math.max(0.02, s), 1); t.o.userData.far(-t.z - 24);
  }
}
/* Stegen känns i marken */
export function drawGiant() { if (player.grow > 2 && !game.auto) for (const [x] of steps) { shake(0.34); sound.stomp(1); ring(x, env.dust, 12, 5); burst(x, 0.1, 0, 6, env.dust, 4.5); } }
export function resetGiant() { for (const t of toys.splice(0)) giveBack(t.o); player.grow = 1; pace = 0; }
