/* Spelets gång: rundan, figurens fysik, omdömet, poängen och nivåerna.
   step() räknar ett litet steg och ritar inget. show() ritar läget en gång per bild. Hindren ligger i spel/hinder.js och scenerna i scener/. */
import { CONFIG } from './config.js';
import { clamp, damp, mix, pick } from './util.js';
import { modeFrom, Planner, Events, freeLane, withRide, rideBoost } from './rules.js';
import { Curve } from './svarighet.js';
import { Recorder } from './recorder.js';
import { sound } from './sound.js';
import { env, burst, moveWorld, setTheme, themeFor, updateTheme, kinds, giveBack } from './world.js';
import { updateAvatar } from './avatar.js';
import { plask, ring, shatter } from './effekter.js';
import { giveStar, drawPowers, BALL_Z } from './krafter.js';
import { Gifts } from './gavor/regler.js';
import { drawGifts, moveGifts, openGift, popShield, resetGifts } from './gavor/gavor.js';
import { isGiant, quake } from './gavor/jatte.js';
import { player, game, on, addEnergy, cheer, cruise, difficulty, freeBody, heal, punch, shake, slowDown, stillMissing } from './spel/lage.js';
import { addRow, clearAhead, missed, placeRow } from './spel/hinder.js';
import { endScene, moveScene, startScene } from './scener/scener.js';
import { addTrick, drawTricks, hopOnBoard, moveBoard, moveTricks, nudge, resetTricks, skating, startManual, trickCue, trickDue } from './bradan/brada.js';
import { arc } from './bradan/regler.js';

export { player, game, on, endScene, startScene };

export function jump() {
  const g = game, p = player; if (hopOnBoard() || p.airT >= 0 || g.power?.name === 'flyga') return;
  p.lastHop = g.time; if (g.scene?.jump(p) || g.grind || p.lift > 0.02) return;        // på rampen kommer hoppet av sig själv vid kanten
  p.airT = 0; ring(p.x, env.dust, 5, 1.8); if (!g.auto) sound.jump();
}
export function setLane(l) { if (game.grind) return nudge(l - player.lane); if (game.scene?.locked) return game.scene.lean?.(l - player.lane); l = clamp(l, 0, 2); if (l !== player.lane) { player.lane = l; if (!game.auto) sound.step(); } }
/* En rörelse när man springer på stället. Räknas bara när scenen frågar efter det. */
export const runStep = () => !!game.scene?.running && game.scene.run();

let lastFirst = '';   // så att nästa runda gärna börjar med något annat
/* auto = figuren springer själv bakom menyn. kort = startkorten från butiken, akdon = det köpta åkdonet som kommer i stället för ett slumpat. */
export function resetRound({ key = 'tid-90-lagom', auto = false, demo = false, kort = {}, akdon = null, lane = 1, limits = CONFIG.pose.limits, bosses = false, events = [], start = null, heat = 0, skill = null, finds = [] } = {}) {
  const g = game; endScene();
  g.rows.forEach(r => r.items.forEach(giveBack));
  g.stars.forEach(s => giveStar(s.mesh));
  const mode = modeFrom(key), curve = mode.climb && !auto ? new Curve(skill) : null, level = kort.niva ? CONFIG.butik.niva : 1, clock = (level - 1) * CONFIG.climb.levelTime, d = mode.at(clock, curve?.at(0)), used = mode.climb && !auto ? events : [];
  Object.assign(g, { mode, auto, curve, sprint: false, planner: new Planner(), recorder: auto ? null : new Recorder(limits), rows: [], time: 0, left: mode.seconds, speed: d.speed, nextZ: -d.speed * 3.4, level, from: level, dist: 0,
    score: 0, streak: 0, best: 0, cleared: 0, total: 0, hearts: mode.hearts, heartCount: 0, safeUntil: 0, waiting: false, shake: 0, punch: 0, demo, stars: [], energy: kort.laddad ? CONFIG.stars.full : 0, power: null, ride: null, akdon,
    tally: { stars: 0, starsTotal: 0, hands: 0, handsTotal: 0, flyga: 0, snoboll: 0, aka: 0, waits: [], rides: [], tries: [], handMiss: [], bosses: [], chases: [], bonuses: [], tracks: [], finds: [], gifts: [], tricks: [], paths: [] },
    readyAt: 0, calmAt: 0, clock, bosses: bosses && mode.climb && !auto, bossDue: 0, events: new Events(used, bosses, lastFirst, Math.random, start), eventDue: null, heat, met: new Set(level > 1 ? Object.keys(CONFIG.intro).filter(k => CONFIG.intro[k] <= level) : []), finds: [...finds], findAt: CONFIG.finds.first, pace: 1, slowLeft: 0, gifts: new Gifts(), magnet: null, shield: false }); g.still.reset(); resetGifts();
  Object.assign(player, { lane, airT: -1, duckKey: false, duckCam: false, duckUntil: 0, stumble: 0, lastAir: -9, lastDuck: -9, lastHop: -9, fly: 0, land: 0, spin: 0, handAt: [-9, -9], big: false }, freeBody());
  g.planner.lane = lane; g.planner.maybe = [lane]; resetTricks();
  setTheme(level > 1 ? themeFor(level) : mode.climb && !auto ? env.themes[0] : env.start); if (kort.fard) { g.ride = newRide(); on.ride(g.ride.name); }
  on.score();
}

/* Stjärnor tas genom att stå i rätt fil, eller med handen uppsträckt på rätt sida. Magneten drar dem till sig från alla filer. */
function moveStars(dist, dt) {
  const g = game, p = player, c = CONFIG.gifts.magnet, wide = p.grow > 1.5 ? 9 : 1.1, raised = Math.max(p.handAt[0], p.handAt[1]); let opened = false;     // jätten når över hela vägen
  for (const s of g.stars) {
    s.z += dist; if (!s.gift && !s.find && !s.done && (s.pull || (g.magnet && s.z > -c.reach))) s.pull = Math.min(1, (s.pull ?? 0) + dt / c.pull); if (s.extra) s.wait -= dt;
    const k = (s.pull ?? 0) ** 2, fall = s.extra ? clamp(1 + s.wait / 0.7, 0, 1) ** 2 * 15 : 0, x = CONFIG.laneX[s.lane] + s.side * 0.75, y = (s.up ?? (s.side ? 2.45 : s.find ? 1.2 : s.gift ? 1.3 + 0.12 * Math.sin(g.time * 2.6) : 1.05)) + p.fly * 3.4 + fall;
    s.mesh.position.set(mix(x, p.x, k), mix(y, p.y + 1.2 * p.grow, k), mix(s.z, 0, k)); if (!s.gift) { s.turn = (s.turn ?? s.n * 0.6) + dist * (s.find ? 0.14 : 0.25); s.mesh.rotation.y = s.turn - 0.42 * Math.sin(s.turn * 2); }   // vänder snabbt när kanten är mot kameran
    if (s.done || (s.z < -0.3 && s.pull !== 1)) continue;
    const inLane = s.pull === 1 || (Math.abs(p.x - CONFIG.laneX[s.lane]) < wide && (!s.up || Math.abs(p.y + 1 - s.up) < 1.4)), hand = s.pull === 1 || p.grow > 1.5 || !g.byCamera || g.time - raised < CONFIG.stars.handTime;   // vilken hand som helst duger
    if (inLane && s.gift) { s.done = opened = true; s.mesh.visible = false; }
    else if (inLane && s.find) {
      s.done = true; s.mesh.visible = false; g.finds = g.finds.filter(f => f !== s.find); g.tally.finds.push([g.level, s.find]); g.score += CONFIG.finds.points;
      sound.find(); burst(x, 1.2, 0, 34, ['#ffd166', '#ffffff', '#ff8791', '#7fd8f0'], 6); ring(x, ['#ffd166', '#ffffff'], 24, 6); cheer(); on.find(s.find); on.score();
    } else if (inLane && (!s.side || hand)) {
      s.done = true; s.mesh.visible = false; if (!s.extra) g.tally[s.side ? 'hands' : 'stars']++;
      const c = CONFIG.stars; g.score += s.side ? c.handPoints : c.points; sound.star(s.side ? 7 : s.n * 2); burst(s.pull ? p.x : x, s.mesh.position.y, 0, s.side ? 16 : 6, ['#ffd166', '#fff3c4'], 3);
      if (!g.power && !s.light) addEnergy(s.side ? c.handEnergy : 1);
      on.star(s); on.score();
    } else if (s.z > g.speed * 0.15) { s.done = true; missed(s); if (s.find) s.mesh.visible = false; if (s.side && g.byCamera && g.tally.handMiss.length < 20) g.tally.handMiss.push([inLane ? 1 : 0, +Math.min(9, g.time - raised).toFixed(1)]); }                    // passerad
  }
  while (g.stars[0]?.z > 8) giveStar(g.stars.shift().mesh);
  if (opened) openGift();
}

/* ---------- Superkrafter ---------- */
export const powerReady = () => !game.auto && !game.power && !game.scene && !game.grind && game.energy >= CONFIG.stars.full;
export function usePower(name) {
  const g = game; if (!powerReady() || (name === 'aka' && g.ride)) return false;
  g.energy = 0; if (name !== 'aka') g.power = { name, t: 0, time: CONFIG.powers[name].time }; g.tally[name]++; g.tally.waits.push(+(g.time - g.readyAt).toFixed(1));
  if (name === 'flyga') player.airT = -1;
  if (name === 'aka' && skating()) startManual();
  else if (name === 'aka') g.ride = newRide();
  if (!g.ride?.manual) clearAhead(1.2, 2.2, { speed: cruise(), keep: true });                                 // efter den fria banan ska det hända något igen
  punch(1); sound.power(); burst(player.x, 1, 0, 40, ['#ffd166', '#ffffff', '#8fd0ff'], 7); name === 'aka' ? on.ride(g.ride.name) : on.power(name); on.score();
  return true;
}
/* Färdmedel: åks tills man kör in i ett hinder. Farten ökar hela tiden och går sedan tillbaka till den vanliga. */
let lastRide = '';
const newRide = () => ({ name: lastRide = game.akdon ?? pick(CONFIG.ride.kinds.filter(k => k !== lastRide)), boost: 0, t: 0, top: game.speed });
function moveRide(dt, base) {
  const r = game.ride; if (!r) return base;
  r.t += dt; r.boost = rideBoost(r.boost, base.speed, dt); r.top = Math.max(r.top, game.speed);
  return withRide(base, r.boost);
}
function endRide() {
  const g = game, r = g.ride; g.ride = null;
  clearAhead(0.06, Math.max(24, g.speed) / g.speed, { keep: true });   // hindren framför var utplacerade för den höga farten
  game.tally.rides.push([r.name, +r.t.toFixed(1), +r.top.toFixed(1)]); on.ride(null, r);
}

function runPower(dt) {
  const g = game, w = g.power; if (!w) return;
  w.t += dt;
  // Bollen och jätten når hindren innan figuren gör det. När jätten landar efter ett hopp skakar allt i närheten sönder.
  const giant = isGiant(), heavy = giant || w.name === 'snoboll', from = giant ? (player.land > 1 - dt * 5 ? -quake() : -2.6) : w.name === 'snoboll' ? BALL_Z : 0;
  for (const r of g.rows) if (!r.done && r.z >= from) {
    r.done = true; g.total++;                                          // räknas som klarat men loggas inte som en rörelse
    if (heavy) shake(0.45);
    if (heavy && r.flat) { sound.splash(); plask(player.x, r.z, kinds[r.kind].splash, 1.6); }              // ett dike går inte att krossa, men det stänker
    else if (heavy) { for (const o of r.items) { o.visible = false; shatter(o, 16, 8, 6, giant ? 2.1 : 1); burst(o.position.x || player.x, 1, r.z, 26, env.dust, 8); } sound.smash(); }
    cleared();
  }
  if (w.t < w.time) return;
  // Kraften tar slut först när det finns tid att hinna med nästa hinder
  const r = g.rows.find(r => !r.done), eta = r ? -r.z / g.speed : 99;
  if (eta > Math.min(2, withRide(difficulty(), g.ride?.boost ?? 0).gap * 0.8)) { if (w.name === 'snoboll') { burst(player.x, 1.4, BALL_Z, 90, [...env.dust, '#ffd166'], 11); ring(player.x, env.dust, 30, 8); shake(0.6); sound.smash(); } g.power = null; on.power(null); }
}

/* Hoppet eller duckningen som ska göras precis nu: { type, kind }, annars null */
export function arriving() {
  const g = game, r = g.rows.find(r => !r.done && (r.type !== 'block' || r.then) && -r.z / g.speed < CONFIG.ease.TIME);
  return r ? (r.type === 'block' ? { type: r.then, kind: r.thenKind } : { type: r.type, kind: r.kind }) : null;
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
  if (!ok && (g.ride || g.shield)) {                                          // färdmedlet eller skölden tar smällen, sviten och hjärtat är kvar
    g.total++; g.recorder.judged(asLogged(row, free), ok, g.time - passed, g.speed); g.safeUntil = Math.max(g.safeUntil, g.time + 1.8); g.shake = 0.7; player.stumble = 0.7;
    row.items.forEach(o => { o.visible = false; shatter(o, 14, 7); }); burst(player.x, 0.8, 0, 50, [...env.dust, '#ffd166'], 8); slowDown(0.09, 0.05); if (g.ride) { endRide(); sound.lost(); } else popShield(); on.score(); return;
  }
  g.total++;
  g.recorder.judged(asLogged(row, free), ok, g.time - passed, g.speed);
  g.curve?.judged(ok); ok ? cleared() : crashed(row);
}
// Dubbelhindret loggas som den del som avgjorde
const asLogged = (row, free) => (row.then && free ? { ...row, type: row.then, kind: row.thenKind } : row);
function cleared() {
  const g = game;
  g.cleared++; g.streak++; g.best = Math.max(g.best, g.streak);
  const points = CONFIG.points * (g.streak >= 10 ? 3 : g.streak >= 5 ? 2 : 1); // svit ger mer
  g.score += points;
  if (g.streak % 5 === 0 && !g.power) { punch(0.5); cheer(); ring(player.x, ['#ffd166', '#ffffff', '#ff8791'], 22, 5); }   // en segersnurr var femte i rad
  sound.score(g.streak); burst(player.x, 0.4, 0.2, 14, ['#ffffff', '#bfe0f5', '#ffd166'], 5);
  on.clear(points);
  if (g.mode.climb && ++g.heartCount >= difficulty().heartEvery) {
    g.heartCount = 0; if (heal()) sound.heart();
  }
  on.score();
}
function crashed(row) {
  const g = game;
  g.streak = 0; g.heartCount = 0; player.stumble = 1; g.shake = 1; slowDown(0.12, 0.03);
  const wet = kinds[row.kind]?.splash; if (wet) { sound.splash(); plask(player.x, 0.2, wet); } else { sound.crash(); burst(player.x, row.type === 'high' ? 1.6 : 0.6, 0, 46, env.dust, 8); }
  // Hindret går sönder i ett moln av snö eller damm i stället för att glida genom figuren
  const hit = row.blocked.includes(player.lane);
  row.items.filter(o => { const k = kinds[o.userData.kind]; return !k.flat && (k.type !== 'block' || (hit && Math.abs(o.userData.x - CONFIG.laneX[player.lane]) < 0.1)) && !(hit && k.type !== 'block'); }).forEach(o => { o.visible = false; shatter(o, 16, 6); });
  // Direkt efter en krock är man skyddad en stund, så att en miss aldrig kostar två hjärtan
  const lost = g.mode.climb && g.time > g.safeUntil ? 1 : 0; if (lost) { g.hearts--; g.safeUntil = g.time + difficulty().guard; }
  on.crash(); on.score(); stillMissing(lost);
}

/* En ny nivå: nytt ljus, och kanske en boss eller något annat som väntar */
function newLevel(level) {
  const g = game, e = CONFIG.events; g.level = level; if (g.auto) return;
  setTheme(themeFor(level)); sound.level(); on.level(level);
  if (g.bosses && level % CONFIG.boss.every === 0) g.bossDue = level;
  const what = g.events.at(level); if (!what) return;
  if (level === e.from) lastFirst = what; g.eventDue = { what, choices: g.events.other ? [what, g.events.other].sort(() => Math.random() - 0.5) : null, level, from: mix(...(level === e.from ? e.first : e.after), Math.random()) };
}
/* Scenen som står på tur börjar när superkraften eller färdmedlet är slut */
function startWaiting() {
  const g = game; if (g.scene || g.power || g.ride || g.grind) return;
  if (g.bossDue) { const level = g.bossDue; g.bossDue = 0; startScene('boss', level); }
  else if (g.eventDue && (g.clock / CONFIG.climb.levelTime) % 1 > g.eventDue.from) { const { what, choices, level } = g.eventDue; g.eventDue = null; choices ? startScene('val', level, choices) : startScene(what, level); }
}

/* Ett steg i simuleringen */
export function step(dt) {
  const g = game;
  g.time += dt; g.curve?.update(dt, g.time, g.hearts); if (!g.scene) g.clock += dt;                                 // nivån står still medan en scen pågår
  const d = moveRide(dt, difficulty()), want = g.scene ? g.scene.speed(d) : d.speed; g.speed += (want - g.speed) * damp(g.scene?.quick ?? (g.speed > want ? 3 : 1.5), dt);
  if (d.level !== g.level) newLevel(d.level);
  startWaiting();
  if (g.curve && !g.sprint && !g.scene && g.time >= CONFIG.adaptive.goal) { g.sprint = true; on.say('Slutspurt!', 1800); }
  const dist = g.speed * dt; g.dist += dist; g.nextZ += dist;
  for (const r of g.rows) {
    r.z += dist; if (r.news && !g.power && -r.z / g.speed < r.cue + 0.9) { on.news(r.news); r.news = null; }       // berättar om en ny sort strax innan signalen
  }
  moveScene(dt, dist); moveTricks(dt, dist);
  // Fri bana medan barnet gör superkraftens rörelse
  if (powerReady() && g.byCamera && g.time >= g.calmAt) { g.calmAt = g.time + CONFIG.powers.calmEvery; clearAhead(1.2, CONFIG.powers.calm, { speed: cruise(), keep: true }); }   // efter en vunnen boss står figuren still, så avståndet räknas på den vanliga farten
  moveStars(dist, dt);
  while (!g.demo && (!g.scene || g.scene.rows) && g.nextZ > -(g.scene?.reach ?? CONFIG.viewDistance) && (g.auto || -g.nextZ / g.speed < g.left - 0.6)) { const eta = -g.nextZ / g.speed; trickDue(g.time + eta) ? g.nextZ -= addTrick(g.nextZ, g.time + eta, d.speed) : addRow(); }   // inget hinder efter att tiden är slut
  if (g.auto) autopilot();
  movePlayer(dt); g.scene?.carry(dt, player); runPower(dt); moveGifts(dt, dist);
  for (const r of g.rows) if (!r.done && r.z >= 0) judge(r);
  g.recorder?.tick(g.time);
  const cut = g.auto ? 5 : 13;
  while (g.rows[0] && g.rows[0].z - g.rows[0].length > cut) g.rows.shift().items.forEach(giveBack);
  if (!g.auto) { g.left -= dt; if (g.left <= 0 || (g.mode.climb && g.hearts <= 0)) on.end(); }
}

/* Figurens fysik: hopp, flykt, duckning och filbyte */
function movePlayer(dt) {
  const g = game, p = player, { HEIGHT, TIME, from = 0 } = p.leap ?? g.scene?.leap ?? (isGiant() ? CONFIG.gifts.jatte.leap : CONFIG.jump);
  if (p.airT >= 0) { p.airT += dt / TIME; p.lastAir = g.time; if (p.airT >= 1) { p.airT = -1; p.leap = null; p.land = 1; p.big = false; ring(p.x, env.dust, 14, 3.4); if (!g.auto) sound.land(); } }
  p.fly += ((g.power?.name === 'flyga' ? 1 : 0) - p.fly) * damp(5, dt); if (p.fly < 0.002) p.fly = 0;
  if (p.fly > 0.25) p.high = true; else if (p.high && p.fly < 0.12) { p.high = false; p.land = 1; p.big = true; if (!g.auto) { shake(0.5); ring(p.x, env.dust, 34, 7); burst(p.x, 0.2, 0, 30, [...env.dust, '#ffd166'], 7); sound.land(1); } }   // landar efter flygturen
  p.land = Math.max(0, p.land - dt * 4.5); p.spin = Math.max(0, p.spin - dt * 1.7);
  p.y = Math.max(p.lift, p.airT >= 0 ? arc(p.airT, { HEIGHT, from }) : 0) + p.fly * 3.9;
  const ducking = (p.duckKey || p.duckCam || g.time < p.duckUntil) && p.airT < 0 && p.fly < 0.3; if (ducking) p.lastDuck = g.time;
  p.duck += ((ducking ? 1 : 0) - p.duck) * damp(CONFIG.move.duck, dt);
  const before = p.x; p.x += (CONFIG.laneX[p.lane] - p.x) * damp(CONFIG.move.lane, dt); p.vx = (p.x - before) / dt;
  p.stumble = Math.max(0, p.stumble - dt * 1.5); g.shake = Math.max(0, g.shake - dt * 2.6);
}

const figure = {};
/* Ritar läget: en gång per bild, hur många steg som än har räknats sedan sist */
export function show(dt) {
  const g = game, p = player, dist = g.dist; g.dist = 0;
  moveWorld(dist, dt); updateTheme(dt);
  for (const r of g.rows) placeRow(r, dt);
  drawPowers(dt, g, p); drawGifts(dt); drawTricks(dt); g.scene?.draw(dt, dist);
  const b = moveBoard(dt), board = skating();                      // brädan ligger under fötterna i skateboardvärlden
  updateAvatar(dt, Object.assign(figure, { x: p.x, y: p.y + b.up, vx: p.vx, air: Math.sin(Math.PI * Math.max(0, p.soar ?? p.airT)), airT: p.soar ?? p.airT, duck: p.duck, stumble: p.stumble, fly: p.fly, spin: p.spin, ride: board ? b.ride : g.ride?.name, cadence: (6.5 + g.speed * 0.42) / (1 + (p.grow - 1) * 0.42), auto: g.auto || !g.byCamera, big: p.big, pose: board ? b.pose : p.pose, swing: board ? b.swing : p.swing, tuck: p.tuck, arms: board ? b.arms : p.arms, push: b.push, kick: b.kick, way: b.way, nose: board ? b.nose : p.airT >= 0 ? 0.25 * Math.cos(Math.PI * p.airT) : 0, pivot: board ? b.pivot : 0, steer: board ? b.steer : undefined, dip: board ? b.dip : 0, lift: board ? b.lift : 0, roll: b.roll, mood: p.mood ?? b.mood ?? (p.grow > 1.5 ? 'bus' : undefined), look: p.look, gear: p.gear, medal: p.medal, size: p.size * p.grow, tilt: p.tilt + b.tilt, turn: p.turn, idle: p.still, gesture: p.gesture }));
}
function autopilot() {
  const r = game.rows.find(r => !r.done); if (!r) return;
  const eta = -r.z / game.speed;
  if (r.type === 'low' && eta < 0.36) jump();
  if (r.type === 'high' && eta < 0.3) player.duckUntil = game.time + 0.45;
}

/* Vad spelaren ska göra härnäst: { cue, left } där left går från 1 till 0, eller null */
export function nextCue() {
  const own = game.scene?.cue(); if (own !== undefined) return own;
  const r = game.rows.find(r => !r.done), eta = r ? -r.z / game.speed : 99, trick = trickCue(eta); if (trick) return trick;
  const s = game.byCamera && game.stars.find(s => !s.done && s.side), se = s ? -s.z / game.speed : 99;
  if (s && se < 1.3 && se < eta) return { id: s, cue: s.side < 0 ? 'handV' : 'handH', left: clamp(se / 1.3, 0, 1), now: se < 0.5 };
  // Pilen visar vägen till en sak i samlingen eller en frågebubbla, om den ligger före nästa hinder
  const f = !game.power && game.stars.find(s => !s.done && (s.find || s.gift)), fe = f ? -f.z / game.speed : 99;
  if (f && fe < CONFIG.finds.cue && fe < eta) return { id: f, lane: f.lane, find: f.find, gift: f.gift, text: f.gift ? 'Ta bubblan!' : undefined, left: clamp(fe / CONFIG.finds.cue, 0, 1), now: fe < 0.5 && f.lane !== player.lane, cue: f.lane === player.lane ? 'bra' : f.lane < player.lane ? 'vanster' : 'hoger' };
  const w = game.power; if (isGiant() && w.t > 1.1 && player.airT < 0) return { id: w, cue: 'hoppa', left: clamp(1 - w.t / w.time, 0, 1), now: w.t % 0.8 < 0.4 };   // jättens hopp skakar sönder allt
  if (w) return null;                          // kraften sköter hindren
  if (!r || eta > r.cue) return null;
  const lane = r.type === 'block' ? (r.blocked.includes(player.lane) ? freeLane(r.blocked, player.lane, r.prefer) : player.lane) : null;
  let cue = r.type === 'low' ? 'hoppa' : r.type === 'high' ? 'ducka' : 'bra';
  if (r.type === 'block' && r.blocked.includes(player.lane)) cue = lane < player.lane ? 'vanster' : 'hoger';
  if (cue === 'bra' && r.then) return { id: (r.act ??= {}), cue: r.then === 'low' ? 'hoppa' : 'ducka', left: clamp(eta / r.cue, 0, 1), now: eta < 0.55 };
  if (r.hold) cue = 'nere';
  return { id: r, cue, lane, left: clamp(eta / r.cue, 0, 1), now: eta < 0.55 && cue !== 'bra' };
}
