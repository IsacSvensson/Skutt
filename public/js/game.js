/* Spelets gång: figurens fysik, hinder, poäng, hjärtan och nivåer. Ritar inget gränssnitt självt. */
import { CONFIG } from './config.js';
import { clamp, damp, mix, pick, smooth, calmMotion } from './util.js';
import { modeFrom, Planner, Fight, Chase, chaseAt, freeLane, withRide, rideBoost } from './rules.js';
import { Recorder } from './recorder.js';
import { sound } from './sound.js';
import { env, burst, moveWorld, setTheme, updateTheme, kinds, byType, takeObstacle, giveBack, setFade } from './world.js';
import { updateAvatar } from './avatar.js';
import { ring, shatter } from './effekter.js';
import { takeStar, giveStar, drawPowers, BALL_Z } from './krafter.js';
import { drawChase, hideChase, chaseBurst, chaseKind } from './jakt.js';
import { drawBoss, throwAtBoss, bossDistance, bossAt } from './boss.js';

export const player = { lane: 1, x: 0, vx: 0, airT: -1, y: 0, duck: 0, duckKey: false, duckCam: false, duckUntil: 0, stumble: 0, lastAir: -9, lastDuck: -9, fly: 0, land: 0, spin: 0, handAt: [-9, -9] };
export const game = { mode: null, planner: null, recorder: null, auto: true, byCamera: false, rows: [], time: 0, left: 0, speed: 12, nextZ: 0, level: 1,
  score: 0, streak: 0, best: 0, cleared: 0, total: 0, hearts: 0, heartCount: 0, safeUntil: 0, waiting: false, shake: 0, demo: false, stars: [], energy: 0, power: null, ride: null, tally: null, clock: 0, bosses: false, boss: null, bossDue: 0, chases: false, chase: null, chaseDue: 0, chaseFrom: 0, heat: 0 };
// Kopplas till gränssnittet i main.js
export const on = { score() {}, clear() {}, crash() {}, level() {}, heart() {}, end() {}, star() {}, ready() {}, power() {}, ride() {}, boss() {}, chase() {} };

export function jump() { if (player.airT < 0 && game.power?.name !== 'flyga') { player.airT = 0; if (!game.auto) sound.jump(); } }
export function setLane(l) { if (game.chase?.turned) return; l = clamp(l, 0, 2); if (l !== player.lane) { player.lane = l; if (!game.auto) sound.step(); } }

/* auto = figuren springer själv bakom menyn */
export function resetRound({ key = 'tid-90-lagom', auto = false, demo = false, lane = 1, limits = CONFIG.pose.limits, bosses = false, chases = false, heat = 0 } = {}) {
  const g = game;
  g.rows.forEach(r => r.items.forEach(giveBack));
  g.stars.forEach(s => giveStar(s.mesh));
  const mode = modeFrom(key), d = mode.at(0);
  Object.assign(g, { mode, auto, planner: new Planner(), recorder: auto ? null : new Recorder(limits), rows: [], time: 0, left: mode.seconds, speed: d.speed, nextZ: -d.speed * 3.4, level: 1,
    score: 0, streak: 0, best: 0, cleared: 0, total: 0, hearts: mode.hearts, heartCount: 0, safeUntil: 0, waiting: false, shake: 0, demo, stars: [], energy: 0, power: null, ride: null, tally: { stars: 0, starsTotal: 0, hands: 0, handsTotal: 0, flyga: 0, snoboll: 0, aka: 0, waits: [], rides: [], tries: [], handMiss: [], bosses: [], chases: [] }, readyAt: 0, calmAt: 0, clock: 0, bosses: bosses && mode.climb && !auto, boss: null, bossDue: 0, chases: chases && mode.climb && !auto, chase: null, chaseDue: 0, heat }); hideChase();
  Object.assign(player, { lane, airT: -1, duckKey: false, duckCam: false, duckUntil: 0, stumble: 0, lastAir: -9, lastDuck: -9, fly: 0, land: 0, spin: 0, handAt: [-9, -9] });
  g.planner.lane = lane; g.planner.maybe = [lane];
  setTheme(mode.climb && !auto ? env.themes[0] : env.start);
  on.score();
}

function addRow() {
  const g = game, z = g.nextZ, eta = -z / g.speed, base = g.mode.at(g.clock + (g.boss ? 0 : eta)), d = g.boss ? bossRules(base) : g.ride ? withRide(base, rideBoost(g.ride.boost, base.speed, eta)) : base;           // svårigheten när hindret når fram
  const row = Object.assign(g.planner.next(d, g.auto), { z, items: [], done: false });
  if (g.boss) { row.star = null; row.thrown = 0; g.boss.left--; g.boss.threw = g.time; sound.toss(); }
  // Tunneln är flera valv efter varandra. Dubbelhindret är ett block i två filer med något att hoppa över eller ducka under i den tredje.
  const n = row.hold && d.speed < 26 ? CONFIG.tunnel.arches : 1; if (n === 1 && row.hold) { row.gapAfter -= row.hold; row.hold = 0; }
  row.length = row.hold ? row.hold * d.speed : 0;
  const put = (kind, x, back = 0) => { const o = takeObstacle(kind); Object.assign(o.userData, { x, back }); o.position.set(x, 0, z - back); row.items.push(o); if (kinds[kind].flat) row.flat = true; }, of = type => pick(byType(type).filter(k => (g.boss || row.then ? !kinds[k].flat && !kinds[k].move && !kinds[k].roll : true) && !!kinds[k].tunnel === !!row.hold));
  row.kind = of(row.type);
  if (row.type === 'block') row.blocked.forEach(l => put(row.kind, CONFIG.laneX[l], row.then ? -0.5 : 0)); else for (let i = 0; i < n; i++) put(row.kind, 0, row.length * i / Math.max(1, n - 1));
  if (row.then) put(row.thenKind = of(row.then), 0, 0.5);
  if (row.flat) row.cue *= 1.25;                                               // diken syns sent, så signalen kommer tidigare
  row.side = row.prefer ? 1 : -1; placeRow(row, 0);
  g.rows.push(row);
  if (row.star) for (const i of row.star.side ? [0] : [-1, 0, 1]) {
    const s = { ...row.star, mesh: takeStar(!!row.star.side), z: z - d.speed * (row.gapAfter * 0.45 + i * 0.13), done: false, n: i + 1 };
    g.stars.push(s); g.tally[s.side ? 'handsTotal' : 'starsTotal']++;
  }
  g.nextZ -= d.speed * row.gapAfter;
}

/* Ställer hindrets delar på plats. De flesta står stilla, men några glider mellan filerna eller skjuter upp ur marken.
   De är alltid färdiga i rätt fil när signalen visas. Bossens hinder kommer farande genom luften. */
function placeRow(r, dt) {
  const g = game, eta = -r.z / g.speed, early = eta - r.cue;
  if (r.thrown < 1) r.thrown = Math.min(1, r.thrown + dt / 0.5);
  for (const o of r.items) {
    const k = kinds[o.userData.kind], z = r.z - o.userData.back; let x = o.userData.x, y = 0, s = 1, up = 1;
    if (r.thrown < 1) { const t = r.thrown, from = bossAt(); x = mix(from.x, x, t); y = from.y * (1 - t) + 9 * t * (1 - t); s = 0.25 + 0.75 * t; }
    else if (k.move === 'glid' && early > 0) x = clamp(x + r.side * Math.sin(early * 2.6) * Math.min(1, early * 1.5) * (r.blocked.length > 1 ? 0.7 : 2.4), -3.1, 3.1);
    else if (k.move === 'upp') { up = clamp(1 - (early - 0.05) / 0.35, 0, 1); up = up * (1 + 0.35 * Math.sin(up * Math.PI)); if (up > 0 && !r.popped && !g.auto) { r.popped = true; r.items.forEach(q => burst(q.position.x, 0.1, z, 10, env.dust, 5)); } }
    if (k.move === 'glid') o.rotation.z = early > 0 ? 0.09 * Math.sin(early * 9) : o.rotation.z * 0.9;
    o.position.set(x, y, z); o.scale.set(s, s * Math.max(0.02, up), s);
    o.userData.far(-z - 24); if (k.type === 'high' && z > 0.2 && o.visible) setFade(o, 1 - smooth(0.2, 2.6, z));
    if (k.whirl) o.children.forEach(m => { m.rotation.y -= dt * k.whirl; });
    if (k.roll) o.children.forEach(m => { m.rotation.x += dt * (g.speed * 0.25 + 4); });
  }
}

/* ---------- Bossen ---------- */
const bossRules = d => ({ ...d, gap: Math.max(d.gap, CONFIG.boss.minGap), combo: 0, hold: 0, mix: 0 });
function startBoss() {
  const g = game; g.boss = new Fight(g.bossDue); g.bossDue = 0; Object.assign(g.boss, { threw: -9, hurt: -9 });
  clearAhead(1, 3); sound.boss(); on.boss('in', g.boss);
}
/* Spelaren rör sig på stället när bossen är trött: varje rörelse är ett kast */
export function hitBoss() {
  const g = game; if (!g.boss?.hit()) return false;
  throwAtBoss(player.x, player.y); sound.star(g.boss.hits % 6 * 2); g.score += CONFIG.boss.hitPoints; on.score(); on.boss('hit', g.boss); return true;
}
function moveBoss(dt) {
  const g = game, b = g.boss, c = CONFIG.boss; if (!b) return;
  // Nästa hinder ligger och väntar hos bossen tills det är dags att kasta
  if (b.state !== 'kast' || b.left <= 0) g.nextZ = Math.min(g.nextZ, -bossDistance(g.speed) - g.speed * 0.9);
  const now = b.update(dt, !g.rows.some(r => !r.done));
  if (now === 'trott') { sound.dizzy(); on.boss('trott', b); }
  if (now === 'kast' && b.round > 1) on.boss('kast', b);
  if (now === 'ut') {
    if (b.won) { g.score += c.points * b.rank; if (g.hearts < g.mode.hearts) { g.hearts++; on.heart(); } g.energy = CONFIG.stars.full; g.shake = 0.8; sound.win(); } else sound.lost();
    player.spin = calmMotion.matches ? 0 : 1; on.boss(b.won ? 'vinst' : 'flykt', b); on.score();
  }
  if (now === 'slut') { bossDone(); g.nextZ = -g.speed * 2.6; if (g.energy >= CONFIG.stars.full) { g.readyAt = g.time; g.calmAt = 0; sound.ready(); on.ready(); } }
}
// Skrivs i loggen: nivå, vunnen, träffar, omgångar och sekunder
export function bossDone() { const g = game, b = g.boss; if (!b) return; g.tally.bosses.push([b.level, b.won, b.hits, b.round, +b.time.toFixed(1)]); g.boss = null; on.boss('slut', b); }

/* ---------- Jakten ---------- */
function startChase() { const g = game; g.chase = new Chase(g.chaseDue, chaseKind(), g.heat); g.chaseDue = 0; clearAhead(1, 9); }
/* Spelaren springer på stället: varje rörelse ger försprång */
export function runStep() {
  const g = game; if (!g.chase?.step()) return false;
  g.score += CONFIG.chase.stepPoints; sound.step(); chaseBurst(player.x); on.score(); on.chase('steg', g.chase); return true;
}
function moveChase(dt) {
  const g = game, f = g.chase, c = CONFIG.chase; if (!f) return;
  g.nextZ = Math.min(g.nextZ, -g.speed * 4);                                 // hindren väntar tills kameran har vänt tillbaka
  const before = f.rushing, now = f.update(dt, !g.rows.some(r => !r.done || r.z < 3));
  if (now === 'in') { player.lane = 1; sound.boss(); on.chase('in', f); }
  if (now === 'spring') on.chase('spring', f);
  if (now === 'ut') {
    if (f.won) { g.score += c.points; if (g.hearts < g.mode.hearts) { g.hearts++; on.heart(); } sound.win(); } else sound.level();
    player.spin = calmMotion.matches ? 0 : 1; on.chase(f.won ? 'vinst' : 'nara', f); on.score();
  }
  if (f.rushing && !before) { sound.rush(); on.chase('rusar', f); }
  if (f.running) on.chase('nu', f);
  if (now === 'slut') { chaseDone(); clearAhead(0, 4); const full = CONFIG.stars.full; if (g.energy < full) { g.energy = Math.min(full, g.energy + c.energy); if (g.energy >= full) { g.readyAt = g.time; g.calmAt = 0; sound.ready(); on.ready(); } on.score(); } }
}
// Skrivs i loggen: nivå, jägare, om man kom undan, rörelser, försprånget på slutet och hettan
export function chaseDone() { const g = game, f = g.chase; if (!f) return; g.tally.chases.push([f.level, f.kind, f.won, f.steps, +f.lead.toFixed(2), f.heat]); g.heat = f.nextHeat; g.chase = null; on.chase('slut', f); }

/* Stjärnor tas genom att stå i rätt fil, eller med handen uppsträckt på rätt sida */
function moveStars(dist) {
  const g = game, p = player;
  for (const s of g.stars) {
    s.z += dist;
    const x = CONFIG.laneX[s.lane] + s.side * 0.75; s.mesh.position.set(x, (s.side ? 2.45 : 1.05) + p.fly * 3.4, s.z); s.mesh.rotation.y += dist * 0.25;
    if (s.done || s.z < -0.3) continue;
    const inLane = Math.abs(p.x - CONFIG.laneX[s.lane]) < 1.1, hand = !g.byCamera || g.time - Math.max(...p.handAt) < CONFIG.stars.handTime;   // vilken hand som helst duger
    if (inLane && (!s.side || hand)) {
      s.done = true; s.mesh.visible = false; g.tally[s.side ? 'hands' : 'stars']++;
      const c = CONFIG.stars; g.score += s.side ? c.handPoints : c.points; sound.star(s.side ? 7 : s.n * 2); burst(x, s.mesh.position.y, 0, s.side ? 16 : 6, ['#ffd166', '#fff3c4'], 3);
      if (!g.power && g.energy < c.full) { g.energy = Math.min(c.full, g.energy + (s.side ? c.handEnergy : 1)); if (g.energy >= c.full) { g.readyAt = g.time; g.calmAt = 0; sound.ready(); on.ready(); } }
      on.star(s); on.score();
    } else if (s.z > g.speed * 0.15) { s.done = true; if (s.side && g.byCamera && g.tally.handMiss.length < 20) g.tally.handMiss.push([inLane ? 1 : 0, +Math.min(9, g.time - Math.max(...p.handAt)).toFixed(1)]); }                    // passerad
  }
  while (g.stars[0]?.z > 8) giveStar(g.stars.shift().mesh);
}

/* ---------- Superkrafter ---------- */
export const powerReady = () => !game.auto && !game.power && !game.boss && !game.chase && game.energy >= CONFIG.stars.full;
export function usePower(name) {
  const g = game; if (!powerReady() || (name === 'aka' && g.ride)) return false;
  g.energy = 0; if (name !== 'aka') g.power = { name, t: 0, time: CONFIG.powers[name].time }; g.tally[name]++; g.tally.waits.push(+(g.time - g.readyAt).toFixed(1));
  if (name === 'flyga') player.airT = -1;
  if (name === 'aka') { g.ride = { name: pick(CONFIG.ride.kinds.filter(k => k !== lastRide)), boost: 0, t: 0, top: g.speed }; lastRide = g.ride.name; }
  clearAhead(1.2, 2.2);                                                      // efter den fria banan ska det hända något igen
  sound.power(); burst(player.x, 1, 0, 40, ['#ffd166', '#ffffff', '#8fd0ff'], 7); name === 'aka' ? on.ride(g.ride.name) : on.power(name); on.score();
  return true;
}
/* Tar bort hinder och stjärnor längre bort än from sekunder. Nästa hinder kommer om next sekunder. */
function clearAhead(from, next) {
  const g = game, ahead = x => !x.done && x.z < -g.speed * from;
  g.rows.filter(ahead).forEach(x => x.items.forEach(giveBack)); g.rows = g.rows.filter(x => !ahead(x));
  g.stars.filter(ahead).forEach(x => giveStar(x.mesh)); g.stars = g.stars.filter(x => !ahead(x));
  Object.assign(g.planner, { lane: player.lane, maybe: [player.lane], force: null }); g.nextZ = -g.speed * next;
}

/* Färdmedel: åks tills man kör in i ett hinder. Farten ökar hela tiden och går sedan tillbaka till den vanliga. */
let lastRide = '';
function moveRide(dt, base) {
  const r = game.ride; if (!r) return base;
  r.t += dt; r.boost = rideBoost(r.boost, base.speed, dt); r.top = Math.max(r.top, game.speed);
  return withRide(base, r.boost);
}
function endRide() {
  const g = game, r = g.ride; g.ride = null;
  clearAhead(0.06, Math.max(24, g.speed) / g.speed);   // hindren framför var utplacerade för den höga farten
  game.tally.rides.push([r.name, +r.t.toFixed(1), +r.top.toFixed(1)]); on.ride(null);
}

function runPower(dt) {
  const g = game, w = g.power; if (!w) return;
  w.t += dt;
  for (const r of g.rows) if (!r.done && r.z >= (w.name === 'snoboll' ? BALL_Z : 0)) {
    r.done = true; g.total++;                                          // räknas som klarat men loggas inte som en rörelse
    if (w.name === 'snoboll') { g.shake = Math.max(g.shake, 0.45); for (const o of r.items) { o.visible = false; shatter(o, 16, 8, 6); burst(o.position.x || player.x, 1, r.z, 26, env.dust, 8); } sound.smash(); }
    cleared();
  }
  if (w.t < w.time) return;
  // Kraften tar slut först när det finns tid att hinna med nästa hinder
  const r = g.rows.find(r => !r.done), eta = r ? -r.z / g.speed : 99;
  if (eta > Math.min(2, withRide(g.mode.at(g.clock), g.ride?.boost ?? 0).gap * 0.8)) { if (w.name === 'snoboll') { burst(player.x, 1.4, BALL_Z, 90, [...env.dust, '#ffd166'], 11); ring(player.x, env.dust, 30, 8); g.shake = Math.max(g.shake, 0.6); sound.smash(); } g.power = null; on.power(null); }
}

/* Avgör om spelaren klarade hindret, med tidsmarginal före och efter */
function judge(row) {
  const g = game, passed = row.z / g.speed, { EARLY, LATE } = CONFIG.hit;      // sekunder sedan hindret nådde figuren
  const free = !row.blocked.includes(player.lane), act = type => (type === 'low' ? g.time - player.lastAir <= EARLY + passed : g.time - player.lastDuck <= EARLY + passed);
  let ok = row.type === 'block' ? free && (!row.then || act(row.then)) : row.inside || act(row.type);
  if (!ok && passed < LATE) return;                                           // ge spelaren en liten chans till
  if (ok && row.hold) {                                                       // i tunneln ska man hålla sig nere hela vägen
    row.inside = true; row.up = g.time - player.lastDuck > EARLY; ok = !row.up;
    if (ok && row.z < row.length) return;
  }
  row.done = true;
  if (g.auto) return;
  if (!ok && g.ride) {                                                        // färdmedlet tar smällen, sviten och hjärtat är kvar
    g.total++; g.recorder.judged(asLogged(row, free), ok, g.time - passed, g.speed); g.safeUntil = g.time + 1.8; g.shake = 0.7; player.stumble = 0.7;
    row.items.forEach(o => { o.visible = false; shatter(o, 14, 7); }); burst(player.x, 0.8, 0, 50, [...env.dust, '#ffd166'], 8); endRide(); sound.lost(); on.score(); return;
  }
  g.total++;
  g.recorder.judged(asLogged(row, free), ok, g.time - passed, g.speed);
  ok ? cleared() : crashed(row);
}
// Dubbelhindret loggas som den del som avgjorde
const asLogged = (row, free) => (row.then && free ? { ...row, type: row.then, kind: row.thenKind } : row);
function cleared() {
  const g = game;
  g.cleared++; g.streak++; g.best = Math.max(g.best, g.streak);
  const points = CONFIG.points * (g.streak >= 10 ? 3 : g.streak >= 5 ? 2 : 1); // svit ger mer
  g.score += points;
  if (g.streak % 5 === 0 && !g.power && !calmMotion.matches) { player.spin = 1; ring(player.x, ['#ffd166', '#ffffff', '#ff8791'], 22, 5); }   // en segersnurr var femte i rad
  sound.score(g.streak); burst(player.x, 0.4, 0.2, 14, ['#ffffff', '#bfe0f5', '#ffd166'], 5);
  on.clear(points);
  if (g.mode.climb && ++g.heartCount >= CONFIG.climb.heartEvery) {
    g.heartCount = 0;
    if (g.hearts < g.mode.hearts) { g.hearts++; sound.heart(); on.heart(); }
  }
  on.score();
}
function crashed(row) {
  const g = game;
  g.streak = 0; g.heartCount = 0; player.stumble = 1; g.shake = 1;
  sound.crash(); burst(player.x, row.type === 'high' ? 1.6 : 0.6, 0, 46, env.dust, 8);
  // Hindret går sönder i ett moln av snö eller damm i stället för att glida genom figuren
  const hit = row.blocked.includes(player.lane);
  row.items.filter(o => { const k = kinds[o.userData.kind]; return !k.flat && (k.type !== 'block' || (hit && Math.abs(o.userData.x - CONFIG.laneX[player.lane]) < 0.1)) && !(hit && k.type !== 'block'); }).forEach(o => { o.visible = false; shatter(o, 16, 6); });
  // Direkt efter en krock är man skyddad en stund, så att en miss aldrig kostar två hjärtan
  if (g.mode.climb && g.time > g.safeUntil) { g.hearts--; g.safeUntil = g.time + 1.8; }
  on.crash(); on.score();
}

/* Ett steg i simuleringen */
export function step(dt) {
  const g = game, p = player;
  g.time += dt; if (!g.boss && !g.chase) g.clock += dt;                                  // nivån står still under bosskampen och jakten
  const d = moveRide(dt, g.mode.at(g.clock)), want = g.chase?.turned ? d.speed * (0.85 + 0.6 * g.chase.lead) : d.speed; g.speed += (want - g.speed) * damp(g.speed > want ? 3 : 1.5, dt);
  if (d.level !== g.level) { g.level = d.level; if (!g.auto) { const t = env.themes; setTheme(t[Math.floor((d.level - 1) / 2) % t.length]); sound.level(); on.level(d.level); if (g.bosses && d.level % CONFIG.boss.every === 0) g.bossDue = d.level; if (g.chases && chaseAt(d.level)) { g.chaseDue = d.level; g.chaseFrom = mix(...(d.level === CONFIG.chase.levels[0] ? CONFIG.chase.first : CONFIG.chase.after), Math.random()); } } }
  if (g.bossDue && !g.power && !g.ride && !g.chase) startBoss();                          // väntar tills superkraften eller färdmedlet är slut
  if (g.chaseDue && !g.power && !g.ride && !g.boss && !g.bossDue && !g.chase && (g.clock / CONFIG.climb.levelTime) % 1 > g.chaseFrom) startChase();
  const dist = g.speed * dt;
  moveWorld(dist, dt); updateTheme(dt);

  for (const r of g.rows) {
    r.z += dist; placeRow(r, dt);
  }
  g.nextZ += dist; moveBoss(dt); moveChase(dt);
  // Fri bana medan barnet gör superkraftens rörelse
  if (powerReady() && g.byCamera && g.time >= g.calmAt) { g.calmAt = g.time + CONFIG.powers.calmEvery; clearAhead(1.2, CONFIG.powers.calm); }
  moveStars(dist);
  while (!g.demo && !g.chase && g.nextZ > -(g.boss ? bossDistance(g.speed) : CONFIG.viewDistance) && !(g.boss && (g.boss.state !== 'kast' || g.boss.left <= 0)) && (g.auto || -g.nextZ / g.speed < g.left - 0.6)) addRow(); // inget hinder efter att tiden är slut
  if (g.auto) autopilot();

  // Figurens fysik
  if (p.airT >= 0) { p.airT += dt / CONFIG.jump.TIME; p.lastAir = g.time; if (p.airT >= 1) { p.airT = -1; p.land = 1; ring(p.x, env.dust, 14, 3.4); if (!g.auto) sound.land(); } }
  p.fly += ((g.power?.name === 'flyga' ? 1 : 0) - p.fly) * damp(5, dt); if (p.fly < 0.002) p.fly = 0;
  if (p.fly > 0.25) p.high = true; else if (p.high && p.fly < 0.12) { p.high = false; p.land = 1; if (!g.auto) { g.shake = Math.max(g.shake, 0.5); ring(p.x, env.dust, 34, 7); burst(p.x, 0.2, 0, 30, [...env.dust, '#ffd166'], 7); sound.land(1); } }   // landar efter flygturen
  p.land = Math.max(0, p.land - dt * 4.5); p.spin = Math.max(0, p.spin - dt * 1.7);
  p.y = (p.airT >= 0 ? 4 * CONFIG.jump.HEIGHT * p.airT * (1 - p.airT) : 0) + p.fly * 3.9;
  const ducking = (p.duckKey || p.duckCam || g.time < p.duckUntil) && p.airT < 0 && p.fly < 0.3; if (ducking) p.lastDuck = g.time;
  p.duck += ((ducking ? 1 : 0) - p.duck) * damp(16, dt);
  const before = p.x; p.x += (CONFIG.laneX[p.lane] - p.x) * damp(11, dt); p.vx = (p.x - before) / dt;
  p.stumble = Math.max(0, p.stumble - dt * 1.5); g.shake = Math.max(0, g.shake - dt * 2.6);

  runPower(dt);
  for (const r of g.rows) if (!r.done && r.z >= 0) judge(r);
  drawPowers(dt, g, p); drawBoss(dt, g); drawChase(dt, g);
  g.recorder?.tick(g.time);
  const cut = g.auto ? 5 : 13;
  while (g.rows[0] && g.rows[0].z - g.rows[0].length > cut) g.rows.shift().items.forEach(giveBack);

  updateAvatar(dt, { x: p.x, y: p.y, vx: p.vx, air: p.airT >= 0 ? Math.sin(Math.PI * p.airT) : 0, duck: p.duck, stumble: p.stumble, fly: p.fly, land: p.land, spin: p.spin, ride: g.ride?.name, cadence: 6.5 + g.speed * 0.42, auto: g.auto || !g.byCamera });

  if (!g.auto) { g.left -= dt; if (g.left <= 0 || (g.mode.climb && g.hearts <= 0)) on.end(); }
}
function autopilot() {
  const r = game.rows.find(r => !r.done); if (!r) return;
  const eta = -r.z / game.speed;
  if (r.type === 'low' && eta < 0.36) jump();
  if (r.type === 'high' && eta < 0.3) player.duckUntil = game.time + 0.45;
}

/* Vad spelaren ska göra härnäst: { cue, left } där left går från 1 till 0, eller null */
export function nextCue() {
  if (game.chase?.running) return { id: game.chase, cue: 'jakt', left: clamp(1 - game.chase.t / CONFIG.chase.run, 0, 1), now: true };
  const r = game.rows.find(r => !r.done), eta = r ? -r.z / game.speed : 99;
  const s = game.byCamera && game.stars.find(s => !s.done && s.side), se = s ? -s.z / game.speed : 99;
  if (s && se < 1.3 && se < eta) return { id: s, cue: s.side < 0 ? 'handV' : 'handH', left: clamp(se / 1.3, 0, 1), now: se < 0.5 };
  if (game.boss?.tired) return { id: game.boss.round, cue: 'spring', left: clamp(1 - game.boss.t / CONFIG.boss.window, 0, 1), now: true };
  if (game.power) return null;                 // kraften sköter hindren
  if (!r || eta > r.cue) return null;
  const lane = r.type === 'block' ? (r.blocked.includes(player.lane) ? freeLane(r.blocked, player.lane, r.prefer) : player.lane) : null;
  let cue = r.type === 'low' ? 'hoppa' : r.type === 'high' ? 'ducka' : 'bra';
  if (r.type === 'block' && r.blocked.includes(player.lane)) cue = lane < player.lane ? 'vanster' : 'hoger';
  if (cue === 'bra' && r.then) return { id: (r.act ??= {}), cue: r.then === 'low' ? 'hoppa' : 'ducka', left: clamp(eta / r.cue, 0, 1), now: eta < 0.55 };
  if (r.hold) cue = 'nere';
  return { id: r, cue, lane, left: clamp(eta / r.cue, 0, 1), now: eta < 0.55 && cue !== 'bra' };
}
