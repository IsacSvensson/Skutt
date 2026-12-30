/* Skateboardvärldens eget sätt att spela: figuren åker bräda hela tiden, ramper kastar upp den i luften, på räcken lutar man emot för att hålla balansen,
   och den som står på ett ben rullar på bakhjulen. Reglerna räknas i regler.js och modellerna ligger i foremal.js. */
import { CONFIG } from '../config.js';
import { clamp, damp, mix, pick, smooth } from '../util.js';
import { hardness } from '../egna/regler.js';
import { sound } from '../sound.js';
import { build, burst, env, Group, matte, Mesh, scene } from '../world.js';
import { twirl, way, monster } from '../avatar.js';
import { poof, ring } from '../effekter.js';
import { lay, many } from '../grafik/mangd.js';
import { spray } from '../grafik/partiklar.js';
import { takeStar } from '../krafter.js';
import { addScore, cheer, difficulty, game, on, player, punch, shake } from '../spel/lage.js';
import { clearAhead } from '../spel/hinder.js';
import { boardParts, DECK, railGeos, rampParts } from './foremal.js';
import { arc, Balance, Manual, railHeight, slope, Spots } from './regler.js';

/* Åker figuren skateboard i den här världen? */
export const skating = () => env.name === 'skate';
const GOLD = ['#ffd166', '#fff3c4', '#ffffff'], SPARK = ['#fff3c4', '#ffd166', '#ff9d4d'], C = CONFIG.tricks, TRICKS = ['kickflip', 'snurr', 'grabb'], SAY = { kickflip: 'Kickflip!', snurr: 'Ett helt varv!', grabb: 'Indy!' };
const busy = () => !!(game.scene || game.power || game.ride);

/* ---------- Ramper och räcken på banan ---------- */
export function resetTricks() { for (const s of game.tricks ?? []) hide(s); Object.assign(game, { tricks: [], spots: skating() ? new Spots() : null, grind: null }); Object.assign(player, { lift: 0, leap: null, lean: 0, leanKey: 0, leanAt: -9, leg: 0, legOn: false }); }
/* Ska det komma en ramp eller ett räcke i stället för nästa hinder? */
export const trickDue = time => !!game.spots && !busy() && !game.demo && game.spots.due(time) && !game.tricks.some(s => s.z < 0);
/* Lägger ut det i en fil nära spelaren. z = platsen där hindret skulle ha stått. Svarar med hur många meter det tar i anspråk. */
export function addTrick(z, time, speed) {
  const g = game, kind = g.spots.take(time), lane = g.auto ? player.lane : pick([0, 1, 2].filter(l => Math.abs(l - g.planner.lane) <= 1)), room = C.room * speed, hard = g.mode.climb ? hardness(difficulty().hard) : 0.3, s = { kind, lane, z: z - room, done: false, on: false, hard };
  s.length = kind === 'ramp' ? C.ramp.length : Math.round(mix(...C.rail.length, hard) * speed); show(s); g.tricks.push(s); Object.assign(g.planner, { lane, maybe: [lane], force: null });
  const star = (at, up) => { g.stars.push({ lane, side: 0, up, mesh: takeStar(false), z: s.z - at, done: false, n: 0 }); g.tally.starsTotal++; };
  if (kind === 'ramp') { const air = g.auto ? 0 : C.ramp.time * speed; s.room = s.length + air + C.after * speed; if (air) [0.18, 0.34, 0.5, 0.66, 0.82].forEach(k => star(s.length + air * k, arc(k, { HEIGHT: C.ramp.up, from: C.ramp.height }) + 0.95)); return room + s.room; }
  s.room = s.length + C.after * speed;  if (!g.auto) for (let at = C.rail.wedge + speed * 0.4; at < s.length - 1; at += speed * 0.55) star(at, C.rail.height + 1.05); return room + s.room;
}
const under = s => !s.gone && Math.abs(player.x - CONFIG.laneX[s.lane]) < C.reach && player.fly < 0.2;
/* Kastar upp figuren. from = höjden den lämnar. */
function launch(HEIGHT, TIME, from, trick = null) { Object.assign(player, { leap: { HEIGHT, TIME, from, trick }, airT: 0, lift: 0 }); }
function trickNow() { const p = player, name = pick(TRICKS.filter(t => t !== lastTrick)); lastTrick = name; if (name === 'snurr') p.spin = 1; addScore(C.ramp.trickPoints); on.say(SAY[name], 1100); sound.trick(); punch(0.8); burst(p.x, p.y + 1, 0, 26, GOLD, 5); return name; }
let flight = null, lastTrick = '', tick = 0, gritty = 0;

/* En rad i loggen per ramp och räcke: [nivå, 'ramp', 'trick' | 'flog' | 'forbi']
   eller [nivå, 'racke', 'klar' | 'av' | 'forbi' | 'avbrutet', sekunder, gånger man rätade upp sig, största lutningen åt rätt håll (1 = gränsen)] */
const note = (kind, how, ...more) => { const row = [game.level, kind, how, ...more], list = game.tally.tricks; if (list.length < 300) list.push(row); return row; };
const passed = s => { if (!s.gone && !busy()) note(s.kind === 'ramp' ? 'ramp' : 'racke', 'forbi'); };

/* Ett steg: höjden under figuren, balansen på räcket och manualen */
export function moveTricks(dt, dist) {
  const g = game, p = player; if (!g.spots) return; let ground = 0;
  for (const s of g.tricks) {
    s.z += dist; const at = s.z, on0 = at >= 0 && at <= s.length && under(s);
    if (busy() && at < 0 && !s.gone) { s.gone = true; if (at > -70) poof(CONFIG.laneX[s.lane], at); hide(s); continue; }
    if (s.kind === 'ramp') {
      if (on0) { s.on = true; ground = slope(at); if (p.airT >= 0 && p.y <= ground) p.airT = -1; }
      else if (s.on && !s.done && at > s.length) { s.done = true; if (!under(s)) { passed(s); continue; } fly(); }
      if (!s.done && !s.on && at > s.length) { s.done = true; passed(s); } continue;
    }
    if (on0 && !s.done && !g.grind && at < s.length - 1.5 && p.y <= railHeight(at) + 0.5) { g.grind = { s, balance: new Balance(s.hard, Math.random() < 0.5 ? -1 : 1), from: p.x, t: 0, row: note('racke', 'avbrutet', 0, 0, 0) }; p.airT = -1; p.leap = null; sound.clack(); }
    if (g.grind?.s === s) ground = railHeight(at);
    if (at > s.length && !s.done) { s.done = true; if (g.grind?.s !== s) passed(s); }
  }
  if (g.grind) grind(dt); if (g.ride?.manual) manual(dt);
  p.lift = ground > p.lift ? Math.min(ground, p.lift + 14 * dt) : Math.max(ground, p.lift - 9 * dt); while (g.tricks[0] && (g.tricks[0].gone && !g.tricks[0].sink || g.tricks[0].z - g.tricks[0].length > 14)) hide(g.tricks.shift());
}
/* Över rampens kant. Den som just har hoppat får ett trick. */
function fly() {
  const g = game, p = player, c = C.ramp, trick = !g.auto && g.time - p.lastHop < c.sharp; ring(p.x, env.dust, 14, 4);
  if (g.auto) { p.lift = 0; return launch(0.9, 0.85, c.height); } addScore(c.points); on.nice(c.points); sound.ollie(1); shake(0.25);
  p.lift = 0; flight = note('ramp', trick ? 'trick' : 'flog'); launch(trick ? c.trick : c.up, trick ? c.trickTime : c.time, Math.max(c.height, p.y), trick ? trickNow() : null);
}
/* Hoppet på brädan. Svarar med true när det är ett trick på en ramp som redan har kastat upp figuren. */
export function hopOnBoard() {
  const p = player, l = p.leap; if (!l || p.airT < 0) return false;
  if (!l.trick && l.TIME === C.ramp.time && p.airT < C.ramp.sharp / l.TIME && !game.auto && !game.scene) { const y = arc(p.airT, l); l.trick = trickNow(); if (flight) flight[2] = 'trick'; l.HEIGHT = C.ramp.trick; const was = l.TIME; l.TIME = C.ramp.trickTime; p.airT *= was / l.TIME; for (let i = 0; i < 8; i++) l.from += y - arc(p.airT, l); }     // höjden är densamma just nu, men bågen blir högre
  return true;
}
/* Hur mycket spelaren lutar just nu: axlarna framför kameran, eller en pil på tangentbordet */
const leaning = b => (game.auto ? b.want : clamp(player.lean, -2, 2) + (game.time - player.leanAt < 0.5 ? player.leanKey * 1.2 : 0));
export function nudge(way) { if (!game.byCamera && way) Object.assign(player, { leanKey: Math.sign(way), leanAt: game.time }); }
function grind(dt) {
  const g = game, p = player, q = g.grind, { s, balance: b } = q, x = CONFIG.laneX[s.lane]; q.t += dt; p.lane = s.lane; p.lastHop = -9;
  const lean = leaning(b), row = q.row; if (b.want) row[5] = Math.max(row[5], +(lean * b.want).toFixed(2)); const said = b.update(dt, lean); row[3] = +q.t.toFixed(1); row[4] = b.saves; if (g.auto) { if (s.z > s.length - 0.2) { g.grind = null; launch(0.35, 0.45, C.rail.height); } return; }
  if ((tick += dt) > C.rail.tick) { tick = 0; addScore(C.rail.points); sound.gate(2 + Math.min(5, b.saves)); }
  if (said === 'rak') { addScore(C.rail.save); on.nice(C.rail.save); burst(p.x, p.y + 1.2, 0, 14, GOLD, 4); }
  if (said === 'av') { row[2] = 'av'; s.done = s.sink = true; g.grind = null; launch(0.3, 0.4, p.lift); on.say('Hoppsan!', 900); sound.hurt(); return; }
  if (s.z > s.length - 0.2) { row[2] = 'klar'; s.done = true; g.grind = null; launch(0.7, 0.6, C.rail.height); addScore(C.rail.done); on.nice(C.rail.done, true); on.say('Boardslide!', 1200); sound.trick(); cheer(); ring(x, GOLD, 22, 5); }
}

/* ---------- Manualen ---------- */
export function startManual() { const g = game; g.ride = { name: 'manual', boost: 0, t: 0, top: g.speed, manual: new Manual() }; clearAhead(0.1, 3, { keep: true }); starAt = 0; }
let starAt = 0;
function manual(dt) {
  const g = game, p = player, r = g.ride, out = r.manual.update(dt, g.byCamera ? p.legOn : null); g.nextZ = Math.min(g.nextZ, -g.speed * 2.6);
  if (out.points) { addScore(out.points); sound.gate(1 + Math.floor(r.manual.t)); }
  if (out.cheer) { on.say(['Snyggt!', 'Vilken balans!', 'Som en flamingo!'][out.cheer - 1], 1200); punch(0.6); burst(p.x, 1.2, 0, 24, GOLD, 5); ring(p.x, GOLD, 18, 5); }
  if ((starAt -= dt) < 0) { starAt = 0.32; g.stars.push({ lane: p.lane, side: 0, light: true, mesh: takeStar(false), z: -g.speed * 1.7, done: false, n: Math.floor(r.t / 0.32) % 5 }); g.tally.starsTotal++; }
  if (!out.over) return; g.ride = null; g.tally.rides.push(['manual', +r.manual.t.toFixed(1), +r.top.toFixed(1)]); for (const s of g.stars) if (s.light && s.z < -2) { s.done = true; s.mesh.visible = false; }
  if (out.over === 'max' && g.byCamera) { cheer(); on.say('Världsklass!', 1600); sound.streak(); } on.ride(null, r); on.score();
}

/* ---------- Signalerna ---------- */
/* Vad spelaren ska göra just nu, eller undefined när ingen ramp och inget räcke är på gång. eta = sekunder till nästa hinder. */
export function trickCue(eta) {
  const g = game, p = player, q = g.grind; if (!g.spots) return undefined;
  if (q) { const b = q.balance, w = b.want; return w ? { id: (b.ids ??= {})[b.saves] ??= {}, cue: w < 0 ? 'lutaV' : 'lutaH', left: clamp(1 - Math.abs(b.tilt), 0, 1), now: Math.abs(b.tilt) > 0.35 } : { id: q, cue: 'bra', text: 'Håll balansen!', left: 1, quiet: true }; }
  if (g.ride?.manual) return { id: g.ride, cue: 'ettben', text: 'Håll balansen!', left: clamp(1 - g.ride.manual.t / g.ride.manual.limit, 0, 1), quiet: true };
  const s = g.tricks.find(s => !s.done && !s.gone && s.z < (s.kind === 'ramp' ? s.length : 0)); if (!s) return undefined; const to = -s.z / g.speed; if (to > C.cue || to > eta) return undefined;
  if (s.lane !== p.lane) return to > 0 ? { id: s, lane: s.lane, cue: s.lane < p.lane ? 'vanster' : 'hoger', text: s.kind === 'ramp' ? 'Ta rampen!' : 'Ta räcket!', left: clamp(to / C.cue, 0, 1), now: to < 0.6 } : undefined;
  if (s.kind === 'rail') return { id: s, lane: s.lane, cue: 'bra', text: 'Upp på räcket!', left: clamp(to / C.cue, 0, 1) };
  const lip = (s.length - s.z) / g.speed; return { id: s.hop ??= {}, lane: s.lane, cue: 'hoppa', text: 'Hoppa på kanten!', left: clamp(lip / C.cue, 0, 1), now: lip < 0.35 };
}

/* ---------- Modellerna ---------- */
let geo = null, board = null; const pool = { ramp: [], rail: [] };
const make = { ramp: () => { const m = new Mesh(geo.ramp, matte); m.castShadow = m.receiveShadow = true; return m; }, rail: () => { const g = new Group(), kil = new Mesh(geo.kil, matte), ror = new Mesh(geo.ror, matte), slut = new Mesh(geo.slut, matte), posts = many(geo.stolpe, 40, { shadow: true }); kil.castShadow = ror.castShadow = true; g.add(kil, ror, slut, posts); return g; } };
function kit() { return geo ??= { ramp: build(rampParts(), 'form', 0.2), ...railGeos() }; }
/* Ett räcke av rätt längd, till löpningen och till världens egen bana */
export function setRail(g, length) { const [, ror, slut, posts] = g.children, long = length - C.rail.wedge * 0.6, n = Math.min(40, Math.max(2, Math.round(long / 2.6))); ror.position.z = -C.rail.wedge * 0.6; ror.scale.z = long; slut.position.z = -length; lay(posts, Array.from({ length: n }, (_, i) => [0, 0, -C.rail.wedge - 0.4 - i / (n - 1) * (length - C.rail.wedge - 0.7)])); return g; }
export const takeProp = kind => { kit(); const m = pool[kind].pop() ?? make[kind](); m.visible = true; m.position.set(0, 0, 0); return m; };
export const giveProp = (kind, m) => { m.removeFromParent(); m.visible = false; pool[kind].push(m); };
function show(s) { s.mesh = takeProp(s.kind); scene.add(s.mesh); if (s.kind === 'rail') setRail(s.mesh, s.length); s.mesh.position.set(CONFIG.laneX[s.lane], 0, s.z); }
function hide(s) { if (s.mesh) giveProp(s.kind, s.mesh); s.mesh = null; }
export const warmBoard = () => { if (!skating()) return []; const list = [makeBoard(), takeProp('ramp'), setRail(takeProp('rail'), 20)]; giveProp('ramp', list[1]); giveProp('rail', list[2]); return list; };
const boards = {}, boardGeo = mal => (boards[mal] ??= build(boardParts({ mal }), 'form', 0.3));
function makeBoard() { if (board) board.geometry = boardGeo(monster); else { board = new Mesh(boardGeo(monster), matte); board.castShadow = true; board.visible = false; board.rotation.order = 'YXZ'; scene.add(board); } return board; }

/* Så ligger brädan under fötterna. turn = vridning, nose = nosen upp, roll = runt längden, up = hur mycket figuren är ovanför den. */
const now = { lift: 0, turn: 0, nose: 0, roll: 0, up: 0, push: 0, kick: 0, rest: 2.2, size: 0 };
/* Det som figuren behöver veta om brädan. Fylls i en gång per bild och läses av avatar.js. */
export const stance = { way: 1, nose: 0, pivot: 0, steer: 0, dip: 0, lift: 0, ride: undefined, pose: null, arms: undefined, tilt: 0, roll: 0, up: 0, push: 0, kick: 0, swing: 0, leg: 1, mood: undefined };
/* Vad figuren gör på brädan just nu: ett trick, manual, räcke eller inget särskilt */
const act = () => player.board ?? (game.ride?.manual ? 'manual' : game.grind ? 'grind' : player.airT >= 0 ? player.leap?.trick ?? 'luft' : null);
export function moveBoard(dt) {
  const g = game, p = player, s = stance; s.way = way; if (!skating()) { if (board) board.visible = false; s.ride = undefined; s.pose = null; s.up = s.push = s.tilt = s.roll = 0; return s; }
  const what = act(), tilt = p.board === 'grind' ? p.swing : g.grind?.balance.tilt ?? 0, still = p.still, m = makeBoard(), k = damp(13, dt), flown = p.soar ?? p.airT, air = Math.max(0, flown), go = (key, to, q = k) => { now[key] += (to - now[key]) * q; };
  // Sparken: en fot trycker ifrån då och då, och hela tiden när det är bråttom
  const rush = g.scene?.running && g.scene.key === 'jakt', may = !what && !still && !p.duck && p.fly < 0.1 && p.lift < 0.02 && p.y < 0.05 && g.speed > 1; if ((now.rest -= dt) < 0 || rush) { if (may && now.push < 0.05 && !now.kick) now.kick = 0.001; now.rest = 2.4 + Math.random() * 2.2; }
  if (now.kick) { now.kick += dt * (rush ? 2.1 : 1.45); if (now.kick > (rush ? 1e9 : 1) || !may) now.kick = 0; } go('push', now.kick && may ? (rush ? 1 : Math.sin(Math.PI * Math.min(1, now.kick)) ** 0.5) : 0, damp(16, dt));
  go('turn', what === 'grind' ? s.way * Math.PI / 2 : 0, damp(16, dt)); go('lift', what === 'manual' && (g.ride?.t ?? 0) > C.manual.cheer[0] ? 1 : 0, damp(5, dt)); go('nose', what === 'manual' ? 0.3 + 0.035 * Math.sin(g.time * 7) : p.lift > 0.05 && !g.grind ? Math.atan2(slope(at() + 0.3) - slope(at() - 0.3), 0.6) : p.rise ? p.rise : flown >= 0 ? 0.55 * (1 - smooth(0.05, 0.45, air)) - 0.1 * Math.sin(Math.PI * smooth(0.45, 0.95, air)) : 0, damp(p.lift > 0.05 || p.rise ? 30 : 16, dt)); go('up', what === 'kickflip' ? 0.24 * Math.sin(Math.PI * clamp(air / 0.75, 0, 1)) : 0);
  now.roll = what === 'kickflip' ? s.way * Math.PI * 2 * smooth(0.12, 0.62, air) : 0; go('size', p.fly > 0.25 ? 0 : 1, damp(9, dt)); const big = p.size * p.grow * Math.max(0.01, now.size), pivot = now.nose > 0 && what === 'manual' ? DECK.axle : 0;
  m.visible = now.size > 0.03; m.scale.setScalar(big);
  const grinding = Math.abs(now.turn) / (Math.PI / 2), steer = clamp(-p.vx * 0.05, -0.4, 0.4) * (1 - grinding), dip = -0.07 * grinding, lean = 0.34 * tilt * s.way;
  if (still) { m.position.set(p.x + 0.62 * p.size, 0.03, 0.12); m.rotation.set(Math.PI / 2 - 0.13, 0.5, 0); m.position.y = 0.66 * big; }   // brädan står på högkant bredvid
  else { m.position.set(p.x + 0.16 * Math.sin(now.roll) * big, p.y + 0.16 * (1 - Math.cos(now.roll)) * big + Math.sin(now.nose) * pivot * big + dip * big, pivot * big * (1 - Math.cos(now.nose))); m.rotation.set(now.nose + lean * grinding, now.turn + twirl(p.spin) + steer, now.roll + clamp(-p.vx * 0.03, -0.2, 0.2) * (1 - grinding)); }
  // Gnistor från räcket och damm från hjulen
  if (what === 'grind' && (gritty -= dt) < 0 && !g.auto) { gritty = 0.05; spray({ x: p.x + (Math.random() - 0.5) * 0.6, y: p.y + 0.05, z: 0.1, n: 2, shape: 'gnista', color: SPARK, size: [0.06, 0.02], area: 0.1, speed: [0.5, 1.6], up: [0.4, 1.6], dir: [0, 0, 4], life: 0.4, gravity: 7, glow: true, stretch: 2 }); if (Math.random() < 0.5) sound.grind(); }
  else if (now.push > 0.5 && now.kick % 1 > 0.1 && now.kick % 1 < 0.4 && (gritty -= dt) < 0) { gritty = 0.06; burst(p.x + 0.3 * s.way, 0.05, 0.4, 1, env.dust, 1.4); }
  Object.assign(s, { ride: still || now.size < 0.4 ? undefined : 'rulla', pose: p.pose ?? (still || now.size < 0.4 ? null : what === 'manual' || what === 'grind' || what === 'grabb' ? what : what ? 'ollie' : null), arms: what === 'manual' || what === 'grind' ? 1 : p.arms, tilt: 0, nose: now.nose, pivot, steer: steer + now.turn, dip, lift: now.lift, roll: what === 'grind' ? -0.34 * tilt : 0, up: still ? 0 : now.up, push: now.push, kick: now.kick % 1, swing: what === 'grind' ? tilt : p.swing, leg: p.leg || 1, mood: what === 'manual' ? 'fokus' : what === 'grind' ? (Math.abs(tilt) > 0.4 ? 'wow' : 'fokus') : what && what !== 'luft' ? 'skratt' : undefined });
  return s;
}
const at = () => game.tricks.find(s => s.kind === 'ramp' && s.on && !s.done)?.z ?? 0;
/* Brädan i omklädningsrummet och på resultatskärmen, där figuren går runt för egen maskin */
export function restBoard(p, always = false) { if (!skating() && !always) { if (board) board.visible = false; return; } const m = makeBoard(); m.visible = true; m.scale.setScalar(1); m.position.set(p.x - 0.62 * Math.cos(p.turn) - 0.1, 0.66, 0.62 * Math.sin(p.turn)); m.rotation.set(Math.PI / 2 - 0.13, p.turn, 0); }
/* I träningen står figuren på marken, och brädan är undanlagd */
export const hideBoard = () => { if (board) board.visible = false; };
/* Rampernas och räckenas platser, en gång per bild. Ett räcke som figuren har ramlat av sjunker ned i marken. */
export function drawTricks(dt) { for (const s of game.tricks) if (s.mesh) { s.down = s.sink ? Math.min(1, (s.down ?? 0) + dt * 4) : 0; s.mesh.position.set(CONFIG.laneX[s.lane], -s.down * 0.9, s.z); } }
/* Hjulens ljud: [styrka 0 till 1, tonhöjd i Hz] */
export const wheelSound = () => (!skating() || player.airT >= 0 || player.still || player.fly > 0.2 || game.speed < 0.5 ? [0, 300] : [game.grind ? 0 : 0.35 + 0.65 * clamp(game.speed / 20, 0, 1), 260 + game.speed * 16]);
