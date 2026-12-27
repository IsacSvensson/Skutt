/* Spelets gång: figurens fysik, hinder, poäng, hjärtan och nivåer. Ritar inget gränssnitt självt. */
import { CONFIG } from './config.js';
import { clamp, damp, mix, pick, smooth, calmMotion } from './util.js';
import { fall, groupOf, introduced, modeFrom, Planner, Fight, Chase, Bonus, Events, bonusPlan, freeLane, withRide, rideBoost } from './rules.js';
import { Recorder } from './recorder.js';
import { sound } from './sound.js';
import { env, burst, moveWorld, setTheme, updateTheme, kinds, byType, takeObstacle, giveBack, setFade } from './world.js';
import { updateAvatar } from './avatar.js';
import { ring, shatter } from './effekter.js';
import { bossAttacks, finalBlow } from './boss.js';
import { takeFind } from './samling.js';
import { takeStar, giveStar, drawPowers, BALL_Z } from './krafter.js';
import { drawChase, hideChase, chaseBurst, chaseKind } from './jakt.js';
import { drawBonus, hideBonus, showBonus } from './bonus.js';
import { drawBoss, throwAtBoss, bossDistance, bossAt } from './boss.js';

export const player = { lane: 1, x: 0, vx: 0, airT: -1, y: 0, duck: 0, duckKey: false, duckCam: false, duckUntil: 0, stumble: 0, lastAir: -9, lastDuck: -9, fly: 0, land: 0, spin: 0, handAt: [-9, -9] };
export const game = { mode: null, planner: null, recorder: null, auto: true, byCamera: false, rows: [], time: 0, left: 0, speed: 12, nextZ: 0, level: 1,
  score: 0, streak: 0, best: 0, cleared: 0, total: 0, hearts: 0, heartCount: 0, safeUntil: 0, waiting: false, shake: 0, demo: false, stars: [], energy: 0, power: null, ride: null, tally: null, clock: 0, bosses: false, boss: null, bossDue: 0, events: new Events([]), eventDue: null, chase: null, heat: 0, bonus: null, met: new Set(), finds: [], findAt: 0 };
// Kopplas till gränssnittet i main.js
export const on = { score() {}, clear() {}, crash() {}, level() {}, heart() {}, end() {}, star() {}, ready() {}, power() {}, ride() {}, boss() {}, chase() {}, bonus() {}, news() {}, find() {} };

export function jump() { if (player.airT < 0 && game.power?.name !== 'flyga') { player.airT = 0; if (!game.auto) sound.jump(); } }
export function setLane(l) { if (game.chase?.turned) return; l = clamp(l, 0, 2); if (l !== player.lane) { player.lane = l; if (!game.auto) sound.step(); } }

let lastFirst = '';   // så att nästa runda gärna börjar med något annat
/* auto = figuren springer själv bakom menyn */
export function resetRound({ key = 'tid-90-lagom', auto = false, demo = false, lane = 1, limits = CONFIG.pose.limits, bosses = false, events = [], heat = 0, finds = [] } = {}) {
  const g = game;
  g.rows.forEach(r => r.items.forEach(giveBack));
  g.stars.forEach(s => giveStar(s.mesh));
  const mode = modeFrom(key), d = mode.at(0);
  const used = mode.climb && !auto ? events : [];
  Object.assign(g, { mode, auto, planner: new Planner(), recorder: auto ? null : new Recorder(limits), rows: [], time: 0, left: mode.seconds, speed: d.speed, nextZ: -d.speed * 3.4, level: 1,
    score: 0, streak: 0, best: 0, cleared: 0, total: 0, hearts: mode.hearts, heartCount: 0, safeUntil: 0, waiting: false, shake: 0, demo, stars: [], energy: 0, power: null, ride: null, tally: { stars: 0, starsTotal: 0, hands: 0, handsTotal: 0, flyga: 0, snoboll: 0, aka: 0, waits: [], rides: [], tries: [], handMiss: [], bosses: [], chases: [], bonuses: [], finds: [] }, readyAt: 0, calmAt: 0, clock: 0, bosses: bosses && mode.climb && !auto, boss: null, bossDue: 0, events: new Events(used, bosses, lastFirst), eventDue: null, chase: null, heat, bonus: null, met: new Set(), finds: [...finds], findAt: CONFIG.finds.first }); hideChase(); hideBonus();
  Object.assign(player, { lane, airT: -1, duckKey: false, duckCam: false, duckUntil: 0, stumble: 0, lastAir: -9, lastDuck: -9, fly: 0, land: 0, spin: 0, handAt: [-9, -9] });
  g.planner.lane = lane; g.planner.maybe = [lane];
  setTheme(mode.climb && !auto ? env.themes[0] : env.start);
  on.score();
}

function addRow() {
  const g = game, z = g.nextZ, eta = -z / g.speed, base = g.mode.at(g.clock + (g.boss ? 0 : eta)), d = g.boss ? bossRules(base) : g.ride ? withRide(base, rideBoost(g.ride.boost, base.speed, eta)) : base;           // svårigheten när hindret når fram
  // Hindren kommer lite i taget i Fjälltoppen. En ny sort väljs direkt första gången. met = sorterna som har kommit i den här rundan.
  const climb = g.mode.climb && !g.auto, level = climb ? d.level : Infinity, blocks = introduced(byType('block'), kinds, level).filter(k => !g.boss || !kinds[k].move);
  const isNew = k => climb && groupOf(kinds[k]) !== 'vanlig' && !g.met.has(groupOf(kinds[k])), choose = list => { const l = list.filter(isNew); return pick(l.length ? l : list); };
  const fallers = blocks.filter(k => kinds[k].move === 'faller'), drop = !g.boss && !g.ride && !g.rows.at(-1)?.falls && fallers.length > 0 && (isNew(fallers[0]) || Math.random() < CONFIG.falling.share), rules = { ...d, ...(drop && level < CONFIG.intro.tva && { twoLanes: 0 }), ...(climb && d.hold > 0 && level >= CONFIG.intro.tunnel && !g.met.has('tunnel') && { hold: 1 }) };
  // Väntar en ny sort så blir nästa hinder av rätt typ, men aldrig samma typ två gånger i rad. Tunneln sköts av hold.
  if (climb && !g.boss && !g.planner.force) { const wait = ['block', 'low'].filter(q => q !== g.planner.history.at(-1) && introduced(byType(q), kinds, level).some(isNew)); if (wait.length) g.planner.force = pick(wait); }
  // Bossen kastar vanliga hinder och gör sedan sitt eget anfall
  if (g.boss && g.rows.every(r => r.done)) { g.planner.lane = player.lane; g.planner.maybe = [player.lane]; }
  const own = g.boss?.take(env.name, g.planner.lane), row = Object.assign(own ? g.planner.own(own, d) : g.planner.next(rules, g.auto), { z, items: [], done: false });
  if (g.boss) { row.star = null; g.boss.threw = g.time; if (own) { row.own = own.kind; row.rise = 0; bossAttacks(g.boss, row); if (g.boss.first) on.boss('drag', g.boss); } else { row.thrown = 0; sound.toss(); } }
  // Tunneln är flera valv efter varandra. Dubbelhindret är ett block i två filer med något att hoppa över eller ducka under i den tredje.
  const n = row.hold && d.speed < 26 ? CONFIG.tunnel.arches : 1; if (n === 1 && row.hold) { row.gapAfter -= row.hold; row.hold = 0; }
  row.length = row.hold ? row.hold * d.speed : 0;
  const put = (kind, x, back = 0) => { const o = takeObstacle(kind); Object.assign(o.userData, { x, back, order: row.items.length, fell: false, hit: false }); o.position.set(x, 0, z - back); row.items.push(o); if (kinds[kind].flat) row.flat = true; }, of = type => { const all = byType(type).filter(k => (g.boss || row.then ? !kinds[k].flat && !kinds[k].move && !kinds[k].roll : true) && !!kinds[k].tunnel === !!row.hold), here = introduced(all, kinds, level); return choose(here.length ? here : all); };
  // En del av blockaderna faller från himlen, men aldrig två i rad, på färdmedel, under bosskampen eller i dubbelhinder
  row.falls = own ? !!own.falls : row.type === 'block' && !row.then && drop; row.kind = own ? own.kind : row.type === 'block' && !row.then ? choose(row.falls ? fallers : blocks.filter(k => kinds[k].move !== 'faller')) : of(row.type);
  if (!own && isNew(row.kind)) g.met.add(row.news = groupOf(kinds[row.kind]));
  if (row.falls) row.cue = Math.max(row.cue, CONFIG.falling.cueMin);
  if (row.type === 'block') row.blocked.forEach(l => put(row.kind, CONFIG.laneX[l], row.then ? -0.5 : 0)); else for (let i = 0; i < n; i++) put(row.kind, 0, row.length * i / Math.max(1, n - 1));
  if (row.then) put(row.thenKind = of(row.then), 0, 0.5);
  if (row.flat) row.cue *= 1.25;                                               // diken syns sent, så signalen kommer tidigare
  row.side = row.prefer ? 1 : -1; placeRow(row, 0);
  g.rows.push(row);
  // Då och då ligger en sak till samlingen mitt bland stjärnorna. Bara en i taget.
  const find = row.star && !row.star.side && !g.auto && g.finds.length && g.time + eta > g.findAt && !g.stars.some(s => s.find) ? pick(g.finds) : null;
  if (find) g.findAt = g.time + eta + mix(...CONFIG.finds.every, Math.random());
  if (row.star) for (const i of row.star.side || find ? [0] : [-1, 0, 1]) {
    const it = i === 0 && find, s = { ...row.star, find: it || null, mesh: it ? takeFind(it) : takeStar(!!row.star.side), z: z - d.speed * (row.gapAfter * 0.45 + i * 0.13), done: false, n: i + 1 };
    g.stars.push(s); if (!it) g.tally[s.side ? 'handsTotal' : 'starsTotal']++;
  }
  g.nextZ -= d.speed * row.gapAfter;
}

/* Ställer hindrets delar på plats. De flesta står stilla, men några glider mellan filerna, skjuter upp ur marken eller faller från himlen.
   De som glider eller skjuter upp är alltid färdiga i rätt fil när signalen visas. Bossens hinder kommer farande genom luften. */
function placeRow(r, dt) {
  const g = game, eta = -r.z / g.speed, early = eta - r.cue;
  if (r.thrown < 1) r.thrown = Math.min(1, r.thrown + dt / 0.5); if (r.rise < 1) r.rise = Math.min(1, r.rise + dt / 0.45);
  for (const o of r.items) {
    const k = kinds[o.userData.kind], z = r.z - o.userData.back; let x = o.userData.x, y = 0, s = 1, up = 1, wide = 1;
    if (r.thrown < 1) { const t = r.thrown, from = bossAt(); x = mix(from.x, x, t); y = from.y * (1 - t) + 9 * t * (1 - t); s = 0.25 + 0.75 * t; }
    else if (k.rise) { up = r.rise * (1 + 0.3 * Math.sin(r.rise * Math.PI)); if (!r.blocked.length) wide = 0.3 + 0.7 * r.rise; if (k.dust && !r.done && Math.random() < dt * 22) burst((Math.random() - 0.5) * 6.6, 0.4, z + 0.5, 2, env.dust, 3.5); }   // bossens vågor växer ut från bossen, isen växer upp ur marken
    else if (k.bounce) {   // studsar i takt, så att det är nere eller uppe just när det når figuren
      const q = Math.PI * eta / 0.85, h = 1.5 * (k.bounce === 'low' ? Math.abs(Math.sin(q)) : Math.abs(Math.cos(q)) ** 0.6); y = h * Math.min(1, r.rise * 2); up = 0.72 + 0.28 * Math.min(1, h / 0.45); wide = 1.1 - 0.1 * Math.min(1, h / 0.45); s = 0.4 + 0.6 * r.rise;
    }
    else if (k.move === 'glid' && early > 0) x = clamp(x + r.side * Math.sin(early * 2.6) * Math.min(1, early * 1.5) * (r.blocked.length > 1 ? 0.7 : 2.4), -3.1, 3.1);
    else if (k.move === 'upp') { up = clamp(1 - (early - 0.05) / 0.35, 0, 1); up = up * (1 + 0.35 * Math.sin(up * Math.PI)); if (up > 0 && !r.popped && !g.auto) { r.popped = true; r.items.forEach(q => burst(q.position.x, 0.1, z, 10, env.dust, 5)); } }
    else if (k.move === 'faller') {
      const f = fall(eta, r.cue, o.userData.order); y = f.down ? 0 : f.y; if (!r.done) o.visible = f.falling;
      const left = f.down ? 0 : 1 - f.y / CONFIG.falling.height, turn = f.down ? 0 : (1 - left) * 1.5; o.rotation.set(turn, 0, turn * 0.5 * r.side);
      if (f.down) { const b = 0.3 * Math.exp(-7 * f.since) * Math.cos(20 * f.since); up = 1 - b; wide = 1 + b * 0.6; }        // trycks ihop och studsar till
      if (!g.auto && !r.done) { if (f.falling && !o.userData.fell) { o.userData.fell = true; sound.fall(CONFIG.falling.time); } if (f.down && !o.userData.hit) { o.userData.hit = true; landed(x, z); } }
    }
    if (k.move === 'glid') o.rotation.z = early > 0 ? 0.09 * Math.sin(early * 9) : o.rotation.z * 0.9;
    o.position.set(x, y, z); o.scale.set(s * wide, s * Math.max(0.02, up), s * wide);
    o.userData.far(-z - 24); if (k.type === 'high' && z > 0.2 && o.visible) setFade(o, 1 - smooth(0.2, 2.6, z));
    if (k.whirl) o.children.forEach(m => { m.rotation.y -= dt * k.whirl; });
    if (k.roll) o.children.forEach(m => { m.rotation.x += dt * (g.speed * 0.25 + 4); });
  }
}

/* Något har landat framför figuren: en duns, en krans av damm och en liten skakning */
function landed(x, z) {
  sound.thud(); game.shake = Math.max(game.shake, 0.4);
  for (let i = 0; i < 16; i++) burst(x, 0, z, 1, env.dust, 5, i / 16 * Math.PI * 2);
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
  if (g.boss.hp <= 0) finalBlow(player.x, player.y); else throwAtBoss(player.x, player.y); sound.star(g.boss.hits % 6 * 2); g.score += CONFIG.boss.hitPoints; on.score(); on.boss('hit', g.boss); return true;
}
function moveBoss(dt) {
  const g = game, b = g.boss, c = CONFIG.boss; if (!b) return;
  // Nästa hinder ligger och väntar hos bossen tills det är dags att kasta
  if (b.state !== 'kast' || b.left <= 0) g.nextZ = Math.min(g.nextZ, -bossDistance(g.speed) - g.speed * 0.9);
  const now = b.update(dt, !g.rows.some(r => !r.done));
  if (now === 'trott') { sound.dizzy(); on.boss('trott', b); }
  if (now === 'kast' && b.round > 1) { on.boss(b.final ? 'final' : 'kast', b); if (b.final) sound.boss(); }
  if (now === 'ut') {
    if (b.won) { g.score += c.points * b.rank; if (g.hearts < g.mode.hearts) { g.hearts++; on.heart(); } g.energy = CONFIG.stars.full; g.shake = 0.8; sound.win(); } else sound.lost();
    player.spin = calmMotion.matches ? 0 : 1; on.boss(b.won ? 'vinst' : 'flykt', b); on.score();
  }
  if (now === 'slut') { bossDone(); g.nextZ = -g.speed * 2.6; if (g.energy >= CONFIG.stars.full) { g.readyAt = g.time; g.calmAt = 0; sound.ready(); on.ready(); } }
}
// Skrivs i loggen: nivå, vunnen, träffar, omgångar och sekunder
export function bossDone() { const g = game, b = g.boss; if (!b) return; g.tally.bosses.push([b.level, b.won, b.hits, b.round, +b.time.toFixed(1)]); g.boss = null; on.boss('slut', b); }

/* ---------- Jakten ---------- */
function startChase() { const g = game; g.chase = new Chase(g.eventDue.level, chaseKind(), g.heat); g.eventDue = null; clearAhead(1, 9); }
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

/* ---------- Bonusbanan ---------- */
const levelTheme = level => env.themes[Math.floor((level - 1) / 2) % env.themes.length];
function startBonus() { const g = game; g.bonus = new Bonus(g.eventDue.level); g.eventDue = null; clearAhead(1, 9); }
function moveBonus(dt, dist) {
  const g = game, p = player, f = g.bonus, c = CONFIG.bonus; if (!f) return;
  g.nextZ = Math.min(g.nextZ, -g.speed * 3);
  const now = f.update(dt, !g.rows.some(r => !r.done || r.z < 1));
  if (now === 'in') {
    f.fill(bonusPlan(p.lane, g.hearts < g.mode.hearts)); for (const i of f.items) { i.z = -g.speed * (c.intro + i.t); i.x = CONFIG.laneX[i.lane] + i.side * 0.65; }
    showBonus(g.speed, c.intro); setTheme(CONFIG.miljo[env.name].glow); sound.bonus(); on.bonus('in', f);
  }
  for (const i of f.items) {
    i.z += dist; if (i.taken !== undefined || i.gone || i.z < (i.free ? -g.speed * 0.22 : -0.3)) continue;
    const high = i.kind === 'hopp' || i.kind === 'hand', near = Math.abs(p.x - CONFIG.laneX[i.lane]) < (high ? 2.7 : 1.1);   // det i luften nås även från filen bredvid
    const move = i.kind === 'hopp' ? g.time - p.lastAir < c.jump : i.kind === 'hand' ? !g.byCamera || g.time - Math.max(...p.handAt) < CONFIG.stars.handTime : true;
    if (i.free || (near && move)) {
      f.take(i); if (i.kind === 'hjarta') { if (g.hearts < g.mode.hearts) { g.hearts++; on.heart(); } sound.heart(); } else { g.score += high ? c.extraPoints : c.points; sound.star([0, 2, 4, 7, 9, 12, 14, 16][f.got % 8]); }
      burst(p.x, high ? 2.2 : 1.1, 0, high ? 7 : 4, ['#ffd166', '#fff3c4', '#ffffff'], 3.5); on.score(); on.bonus('tog', f);
    } else if (i.z > g.speed * (high ? 0.3 : 0.15)) i.gone = true;
  }
  if (now === 'ut') { sound.win(); p.spin = calmMotion.matches ? 0 : 1; ring(p.x, ['#ffd166', '#ffffff', '#ff8791'], 26, 6); setTheme(levelTheme(g.level)); on.bonus('klar', f); }
  if (now === 'slut') { const full = CONFIG.stars.full, was = g.energy; g.energy = f.share >= c.share ? full : Math.min(full, was + c.energy); bonusDone(); clearAhead(0, 3); if (g.energy >= full) { g.readyAt = g.time; g.calmAt = 0; sound.ready(); on.ready(); } on.score(); }
}
// Skrivs i loggen: nivå, tagna, totalt och hur många av varje sort
export function bonusDone() { const g = game, f = g.bonus; if (!f) return; if (f.total) g.tally.bonuses.push([f.level, f.got, f.total, f.kinds]); g.bonus = null; on.bonus('slut', f); }

/* Stjärnor tas genom att stå i rätt fil, eller med handen uppsträckt på rätt sida */
function moveStars(dist) {
  const g = game, p = player;
  for (const s of g.stars) {
    s.z += dist;
    const x = CONFIG.laneX[s.lane] + s.side * 0.75; s.mesh.position.set(x, (s.side ? 2.45 : s.find ? 1.2 : 1.05) + p.fly * 3.4, s.z); s.mesh.rotation.y += dist * (s.find ? 0.14 : 0.25);
    if (s.done || s.z < -0.3) continue;
    const inLane = Math.abs(p.x - CONFIG.laneX[s.lane]) < 1.1, hand = !g.byCamera || g.time - Math.max(...p.handAt) < CONFIG.stars.handTime;   // vilken hand som helst duger
    if (inLane && s.find) {
      s.done = true; s.mesh.visible = false; g.finds = g.finds.filter(f => f !== s.find); g.tally.finds.push([g.level, s.find]); g.score += CONFIG.finds.points;
      sound.find(); burst(x, 1.2, 0, 34, ['#ffd166', '#ffffff', '#ff8791', '#7fd8f0'], 6); ring(x, ['#ffd166', '#ffffff'], 24, 6); if (!calmMotion.matches) p.spin = 1; on.find(s.find); on.score();
    } else if (inLane && (!s.side || hand)) {
      s.done = true; s.mesh.visible = false; g.tally[s.side ? 'hands' : 'stars']++;
      const c = CONFIG.stars; g.score += s.side ? c.handPoints : c.points; sound.star(s.side ? 7 : s.n * 2); burst(x, s.mesh.position.y, 0, s.side ? 16 : 6, ['#ffd166', '#fff3c4'], 3);
      if (!g.power && g.energy < c.full) { g.energy = Math.min(c.full, g.energy + (s.side ? c.handEnergy : 1)); if (g.energy >= c.full) { g.readyAt = g.time; g.calmAt = 0; sound.ready(); on.ready(); } }
      on.star(s); on.score();
    } else if (s.z > g.speed * 0.15) { s.done = true; if (s.find) { s.mesh.visible = false; g.findAt = g.time + mix(...CONFIG.finds.again, Math.random()); } if (s.side && g.byCamera && g.tally.handMiss.length < 20) g.tally.handMiss.push([inLane ? 1 : 0, +Math.min(9, g.time - Math.max(...p.handAt)).toFixed(1)]); }                    // passerad
  }
  while (g.stars[0]?.z > 8) giveStar(g.stars.shift().mesh);
}

/* ---------- Superkrafter ---------- */
export const powerReady = () => !game.auto && !game.power && !game.boss && !game.chase && !game.bonus && game.energy >= CONFIG.stars.full;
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
  g.rows.filter(ahead).forEach(x => { x.items.forEach(giveBack); if (x.news) g.met.delete(x.news); }); g.rows = g.rows.filter(x => !ahead(x));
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
  g.time += dt; if (!g.boss && !g.chase && !g.bonus) g.clock += dt;                                  // nivån står still under bosskampen, jakten och bonusbanan
  const d = moveRide(dt, g.mode.at(g.clock)), want = g.chase?.turned ? d.speed * (0.85 + 0.6 * g.chase.lead) : d.speed; g.speed += (want - g.speed) * damp(g.speed > want ? 3 : 1.5, dt);
  if (d.level !== g.level) { g.level = d.level; if (!g.auto) { setTheme(levelTheme(d.level)); sound.level(); on.level(d.level); if (g.bosses && d.level % CONFIG.boss.every === 0) g.bossDue = d.level; const what = g.events.at(d.level), e = CONFIG.events; if (what) { if (d.level === e.from) lastFirst = what; g.eventDue = { what, level: d.level, from: mix(...(d.level === e.from ? e.first : e.after), Math.random()) }; } } }
  if (g.bossDue && !g.power && !g.ride && !g.chase && !g.bonus) startBoss();                          // väntar tills superkraften eller färdmedlet är slut
  if (g.eventDue && !g.power && !g.ride && !g.boss && !g.bossDue && !g.chase && !g.bonus && (g.clock / CONFIG.climb.levelTime) % 1 > g.eventDue.from) g.eventDue.what === 'jakt' ? startChase() : startBonus();
  const dist = g.speed * dt;
  moveWorld(dist, dt); updateTheme(dt);

  for (const r of g.rows) {
    r.z += dist; placeRow(r, dt);
    if (r.news && !g.power && -r.z / g.speed < r.cue + 0.9) { on.news(r.news); r.news = null; }       // berättar om en ny sort strax innan signalen
  }
  g.nextZ += dist; moveBoss(dt); moveChase(dt); moveBonus(dt, dist);
  // Fri bana medan barnet gör superkraftens rörelse
  if (powerReady() && g.byCamera && g.time >= g.calmAt) { g.calmAt = g.time + CONFIG.powers.calmEvery; clearAhead(1.2, CONFIG.powers.calm); }
  moveStars(dist);
  while (!g.demo && !g.chase && !g.bonus && g.nextZ > -(g.boss ? bossDistance(g.speed) : CONFIG.viewDistance) && !(g.boss && (g.boss.state !== 'kast' || g.boss.left <= 0)) && (g.auto || -g.nextZ / g.speed < g.left - 0.6)) addRow(); // inget hinder efter att tiden är slut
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
  drawPowers(dt, g, p); drawBoss(dt, g); drawChase(dt, g); drawBonus(dt, g, p, dist);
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
  if (game.bonus?.running || game.bonus?.state === 'in') return bonusCue(game.bonus);
  const r = game.rows.find(r => !r.done), eta = r ? -r.z / game.speed : 99;
  const s = game.byCamera && game.stars.find(s => !s.done && s.side), se = s ? -s.z / game.speed : 99;
  if (s && se < 1.3 && se < eta) return { id: s, cue: s.side < 0 ? 'handV' : 'handH', left: clamp(se / 1.3, 0, 1), now: se < 0.5 };
  // Pilen visar vägen till en sak i samlingen, om den ligger före nästa hinder
  const f = !game.power && game.stars.find(s => !s.done && s.find), fe = f ? -f.z / game.speed : 99;
  if (f && fe < CONFIG.finds.cue && fe < eta) return { id: f, lane: f.lane, find: f.find, left: clamp(fe / CONFIG.finds.cue, 0, 1), now: fe < 0.5 && f.lane !== player.lane, cue: f.lane === player.lane ? 'bra' : f.lane < player.lane ? 'vanster' : 'hoger' };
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
/* På bonusbanan visar signalen vad som krävs för nästa grupp */
function bonusCue(f) {
  const q = f.groups.find(q => q.items.at(-1).z < 0 && q.type !== 'skatt'); if (!q) return null; q.z = q.items[0].z;
  const eta = -q.z / game.speed, left = clamp(eta / 1.6, 0, 1), now = eta < 0.5; if (eta > 1.6) return null;
  if (q.type === 'hopp') return { id: q, cue: 'hoppa', left, now }; if (q.type === 'hand') return { id: q, cue: 'upp', left, now };
  return { id: q, lane: q.lane, left, now: now && q.lane !== player.lane, cue: q.lane === player.lane ? 'bra' : q.lane < player.lane ? 'vanster' : 'hoger' };
}
