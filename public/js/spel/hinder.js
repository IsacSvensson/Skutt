/* Hindren på banan: nästa hinder väljs, ställs ut, rör sig och tas bort. Reglerna för vad som får komma finns i rules.js. */
import { CONFIG } from '../config.js';
import { clamp, mix, pick, smooth } from '../util.js';
import { fall, groupOf, introduced, rideBoost, withRide } from '../rules.js';
import { sound } from '../sound.js';
import { air, env, burst, byType, giveBack, kinds, setFade, takeObstacle } from '../world.js';
import { poof, ring } from '../effekter.js';
import { takeFind } from '../samling.js';
import { giveStar, takeStar } from '../krafter.js';
import { takeGift } from '../gavor/gavor.js';
import { cruise, game, player, shake } from './lage.js';

export function addRow() {
  const g = game, scene = g.scene, z = g.nextZ; if (scene?.throws) return addAttack(scene);
  const eta = -z / cruise(), base = g.mode.at(g.clock + eta), d = g.ride ? withRide(base, rideBoost(g.ride.boost, base.speed, eta)) : base;             // svårigheten när hindret når fram
  // Hindren kommer lite i taget i Fjälltoppen. En ny sort väljs direkt första gången. met = sorterna som har kommit i den här rundan.
  const climb = g.mode.climb && !g.auto, level = climb ? d.level : Infinity, blocks = introduced(byType('block'), kinds, level);
  const isNew = k => climb && groupOf(kinds[k]) !== 'vanlig' && !g.met.has(groupOf(kinds[k])), choose = list => { const l = list.filter(isNew); return pick(l.length ? l : list); };
  const fallers = blocks.filter(k => kinds[k].move === 'faller'), drop = !g.ride && !g.rows.at(-1)?.falls && fallers.length > 0 && (isNew(fallers[0]) || Math.random() < CONFIG.falling.share), rules = { ...d, ...(drop && level < CONFIG.intro.tva && { twoLanes: 0 }), ...(climb && d.hold > 0 && level >= CONFIG.intro.tunnel && !g.met.has('tunnel') && { hold: 1 }) };
  // Väntar en ny sort så blir nästa hinder av rätt typ, men aldrig samma typ två gånger i rad. Tunneln sköts av hold.
  if (climb && !g.planner.force) { const wait = ['block', 'low'].filter(q => q !== g.planner.history.at(-1) && introduced(byType(q), kinds, level).some(isNew)); if (wait.length) g.planner.force = pick(wait); }
  if (g.auto) g.planner.force = 'low';                                         // i menyn bara det man hoppar över, portarna skulle skymma figuren
  const row = Object.assign(g.planner.next(rules, g.auto), { z, items: [], done: false });
  // Tunneln är flera valv efter varandra. Dubbelhindret är ett block i två filer med något att hoppa över eller ducka under i den tredje.
  const n = row.hold && d.speed < 26 ? CONFIG.tunnel.arches : 1; if (n === 1 && row.hold) { row.gapAfter -= row.hold; row.hold = 0; }
  row.length = row.hold ? row.hold * d.speed : 0;
  const put = (kind, x, back = 0) => { const o = takeObstacle(kind); Object.assign(o.userData, { x, back, order: row.items.length, fell: false, hit: false }); o.position.set(x, 0, z - back); row.items.push(o); if (kinds[kind].flat) row.flat = true; }, of = type => { const all = byType(type).filter(k => (row.then ? !kinds[k].flat && !kinds[k].move && !kinds[k].roll : true) && !!kinds[k].tunnel === !!row.hold), here = introduced(all, kinds, level); return choose(here.length ? here : all); };
  // En del av blockaderna faller från himlen, men aldrig två i rad, på färdmedel eller i dubbelhinder
  row.falls = row.type === 'block' && !row.then && drop; row.kind = row.type === 'block' && !row.then ? choose(row.falls ? fallers : blocks.filter(k => kinds[k].move !== 'faller')) : of(row.type);
  if (isNew(row.kind)) g.met.add(row.news = groupOf(kinds[row.kind]));
  if (row.falls) row.cue = Math.max(row.cue, CONFIG.falling.cueMin);
  if (row.type === 'block') row.blocked.forEach(l => put(row.kind, CONFIG.laneX[l], row.then ? -0.5 : 0)); else for (let i = 0; i < n; i++) put(row.kind, 0, row.length * i / Math.max(1, n - 1));
  if (row.then) put(row.thenKind = of(row.then), 0, 0.5);
  if (row.flat) row.cue *= 1.25;                                               // diken syns sent, så signalen kommer tidigare
  row.side = row.prefer ? 1 : -1; placeRow(row, 0);
  g.rows.push(row);
  // Då och då ligger en sak till samlingen mitt bland stjärnorna. Bara en i taget.
  const find = row.star && !row.star.side && !g.auto && g.finds.length && g.time + eta > g.findAt && !g.stars.some(s => s.find || s.gift) ? pick(g.finds) : null;
  if (find) g.findAt = g.time + eta + mix(...CONFIG.finds.every, Math.random());
  // Och ibland svävar en frågebubbla där i stället
  const gift = !find && row.star && !row.star.side && !g.auto && g.gifts.due(g.time + eta) && !g.stars.some(s => s.find || s.gift); if (gift) g.gifts.placed(g.time + eta);
  if (row.star) for (const i of row.star.side || find || gift ? [0] : [-1, 0, 1]) {
    const it = i === 0 && find, s = { ...row.star, find: it || null, gift, mesh: gift ? takeGift() : it ? takeFind(it) : takeStar(!!row.star.side), z: z - d.speed * (row.gapAfter * 0.45 + i * 0.13), done: false, n: i + 1 };
    g.stars.push(s); if (!it && !gift) g.tally[s.side ? 'handsTotal' : 'starsTotal']++;
  }
  g.nextZ -= d.speed * row.gapAfter;
}

/* Bossens anfall ligger på banan som vanliga hinder, men bossen bestämmer vilka de blir och de rör sig på sina egna sätt (play i boss/anfall.js) */
function addAttack(scene) {
  const g = game, d = g.mode.at(g.clock), z = g.nextZ, a = scene.launch(d), falls = kinds[a.kind].move === 'faller';
  const row = { ...a, z, items: [], done: false, star: null, falls, level: d.level, cue: falls ? Math.max(d.cue, CONFIG.falling.cueMin) : d.cue, length: 0, side: a.prefer ? 1 : -1, from: -z, full: -z / g.speed };
  for (const x of a.type === 'block' ? a.blocked.map(l => CONFIG.laneX[l]) : [0]) { const o = takeObstacle(a.kind); Object.assign(o.userData, { x, back: 0, order: row.items.length, fell: false, hit: false }); o.position.set(x, 0, z); row.items.push(o); }
  placeRow(row, 0); g.rows.push(row); g.nextZ -= g.speed * a.gapAfter;
}

/* Ställer hindrets delar på plats, en gång per bild. De flesta står stilla, men några glider mellan filerna, skjuter upp ur marken eller faller från himlen.
   De som glider eller skjuter upp är alltid färdiga i rätt fil när signalen visas. */
export function placeRow(r, dt) {
  const g = game, eta = -r.z / g.speed, early = eta - r.cue;
  for (const o of r.items) {
    const k = kinds[o.userData.kind], z = r.z - o.userData.back; let x = o.userData.x, y = 0, up = 1, wide = 1;
    if (k.play) { k.play(o, r, dt); continue; }
    if (k.move === 'glid' && early > 0) x = clamp(x + r.side * Math.sin(early * 2.6) * Math.min(1, early * 1.5) * (r.blocked.length > 1 ? 0.7 : 2.4), -3.1, 3.1);
    else if (k.move === 'upp') { up = clamp(1 - (early - 0.05) / 0.35, 0, 1); up = up * (1 + 0.35 * Math.sin(up * Math.PI)); if (up > 0 && !r.popped && !g.auto) { r.popped = true; r.items.forEach(q => burst(q.position.x, 0.1, z, 10, env.dust, 5)); } }
    else if (k.move === 'faller') {
      const f = fall(eta, r.cue, o.userData.order); y = f.down ? 0 : f.y; if (!r.done) o.visible = f.falling;
      const left = f.down ? 0 : 1 - f.y / CONFIG.falling.height, turn = f.down ? 0 : (1 - left) * 1.5; o.rotation.set(turn, 0, turn * 0.5 * r.side);
      if (f.down) { const b = 0.3 * Math.exp(-7 * f.since) * Math.cos(20 * f.since); up = 1 - b; wide = 1 + b * 0.6; }        // trycks ihop och studsar till
      if (!g.auto && !r.done) { if (f.falling && !o.userData.fell) { o.userData.fell = true; sound.fall(CONFIG.falling.time); } if (f.down && !o.userData.hit) { o.userData.hit = true; landed(x, z); } }
    }
    if (k.move === 'glid') o.rotation.z = early > 0 ? 0.09 * Math.sin(early * 9) : o.rotation.z * 0.9;
    o.position.set(x, y, z); o.scale.set(wide, Math.max(0.02, up), wide);
    if (k.alive) notice(o, x, y ? -99 : z);
    if (k.live) { near.eta = eta; near.z = z; near.dt = dt; near.side = r.side; near.x = player.x; near.up = player.y; near.t = air.time.value; near.quiet = g.auto; k.live(o, near); }
    o.userData.far(-z - 24); if (k.type === 'high' && z > 0.2 && o.visible) setFade(o, 1 - smooth(0.2, 2.6, z));
    if (k.whirl) o.children.forEach(m => { m.rotation.y -= dt * k.whirl; });
    if (k.roll) o.children.forEach(m => { m.rotation.x += dt * (g.speed * 0.25 + 4); });
  }
}
const near = { eta: 0, z: 0, dt: 0, side: 1, x: 0, up: 0, t: 0, quiet: false };   // det som gästerna i dikena behöver veta (se diken.js)
/* Hindren med ansikte andas, vänder sig mot spelaren och hoppar till när hen smiter förbi. Hoppet rör bara modellen, så hindrets plats är alltid den rätta. */
function notice(o, x, z) {
  const beat = Math.sin(air.time.value * 3.4 + x * 2), pass = clamp((z + 2.2) / 3, 0, 1);
  o.rotation.y = smooth(-22, -9, z) * clamp(Math.atan2(player.x - x, Math.max(1.6, 1.6 - z)), -0.7, 0.7);
  o.scale.x *= 1 + 0.018 * beat; o.scale.z *= 1 + 0.018 * beat; o.scale.y *= 1 - 0.022 * beat; o.children[0].position.y = 0.24 * Math.sin(pass * Math.PI);
}
/* Något har landat framför figuren: en duns, en krans av damm och en liten skakning */
function landed(x, z) { sound.thud(); shake(0.4); ring(x, env.dust, 16, 5, z); }

/* En bubbla eller en sak till samlingen som ingen hann ta kommer snart igen */
export function missed(s) { const g = game; if (s.gift) g.gifts.missed(g.time); if (s.find) g.findAt = g.time + mix(...CONFIG.finds.again, Math.random()); }

/* Tar bort hindren längre bort än from sekunder. Nästa hinder kommer om next sekunder, räknat i speed. De som syns bra försvinner i ett moln.
   keep = stjärnorna, bubblorna och sakerna fram till nästa hinder ligger kvar, för de går ju att ta ändå */
export function clearAhead(from, next, { speed = game.speed, keep = false } = {}) {
  const g = game, ahead = x => !x.done && x.z < -g.speed * from;
  for (const x of g.rows.filter(ahead)) {
    if (x.z > -60 && !g.demo) for (const o of x.items) if (o.visible) for (const at of x.type === 'block' ? [o.position.x] : [-2.4, 0, 2.4]) poof(at, x.z);
    x.items.forEach(giveBack); if (x.news) g.met.delete(x.news);
  }
  g.rows = g.rows.filter(x => !ahead(x));
  const free = keep ? (next - 0.6) * speed : 0; for (const x of g.stars.filter(x => ahead(x) && -x.z >= free)) { x.gone = true; missed(x); giveStar(x.mesh); } g.stars = g.stars.filter(x => !x.gone);
  Object.assign(g.planner, { lane: player.lane, maybe: [player.lane], force: null }); g.nextZ = -speed * next;
  const t = !g.scene && !g.power && !g.ride && g.tricks.findLast(t => !t.done && !t.gone); if (t) g.nextZ = Math.min(g.nextZ, t.z - t.room);      // inget hinder mitt i ett räcke
}
