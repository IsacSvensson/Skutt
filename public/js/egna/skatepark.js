/* Skateparken: skateboardvärldens egen bana. Ramper att flyga från, räcken att glida på med brädan på tvären, lådor att rulla på bakhjulen över,
   och till sist en jätteramp över poolen, med hela flamingogänget på läktaren. */
import { CONFIG } from '../config.js';
import { clamp, damp, mix, pick, smooth } from '../util.js';
import { sound } from '../sound.js';
import { air, burst, env, build, blank, box, ball, cyl, Group, matte, Mesh, THREE } from '../world.js';
import { fade, limb, onto, rbox, spin } from '../former.js';
import { boombox, cone, flamingo } from '../skate.js';
import { giveProp, setRail, takeProp } from '../bradan/brada.js';
import { PARK, rampParts, sheet } from '../bradan/foremal.js';
import { slope } from '../bradan/regler.js';
import { spray } from '../grafik/partiklar.js';
import { shot } from '../grafik/tagning.js';
import { ring } from '../effekter.js';
import { cheer, game, on, player, punch, shake, slowDown } from '../spel/lage.js';
import { OwnTrack } from './bana.js';
import { lay, many } from '../grafik/mangd.js';
import { Crowd, Ravine } from './delar.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], C = PARK, T = CONFIG.tricks, MEGA = { long: 11, high: 2.7, wide: 7.7 }, PAD = { high: 0.34, wedge: 1.3 }, POOL = 17, FLAT = 0.0005;
const PARKVIEW = shot(0, 6.6, 2.9, [0, 0.95, -6], { fov: 5, soft: 0.5, lift: 0.5 }), SIDEVIEW = shot(0.62, 6, 1.9, [0, 1.15, -2.2], { fov: 3, soft: 0.6, lift: 0.7 }), FLIGHT = shot(-2.45, 6.1, 2.8, [0, 1.05, 0], { fov: 8, soft: 0.42, lift: 0.9, follow: 1 });
const mega = at => MEGA.high * clamp(at / MEGA.long, 0, 1) ** 1.8, NAMES = { kickflip: 'Kickflip!', snurr: 'Ett helt varv!', grabb: 'Indy!' };

/* ---------- Formerna byggs en gång ---------- */
let kit = null;
/* Kanten runt parken: en quarterpipe med målad vägg, räcke av stål och plats för publik. Vetter mot +x och är åtta meter lång. */
function quarter(colors, pic) {
  const n = 9, R = 2.1, arc = i => { const a = i / n * P * 0.47; return [-Math.sin(a) * R, (1 - Math.cos(a)) * R]; }, face = sheet(Array.from({ length: n + 1 }, (_, i) => { const [x, y] = arc(i); return [[x, y + 0.01, 4], [x, y + 0.01, -4]]; }).map(q => q.reverse())), [x1, y1] = arc(n);
  const dabs = pic === 0 ? [0, 1, 2].flatMap(i => [[ball, colors[2], [-1.86, 1.05, -2.6 + i * 2.6], [0, 0, 0.5], [0.07, 0.5, 0.62], 1.1], ...[-1, 1].map(s => [ball, C.ink, [-1.76, 1.2, -2.6 + i * 2.6 + s * 0.2], [0, 0, 0.5], [0.05, 0.1, 0.07]])]) : [0, 1, 2, 3].map(i => [rbox(0.06, 0.5, 1.5, 0.03), colors[i % 3], [-1.8, 1.0, -3 + i * 2], [0.7, 0, 0.55], I, 1.1]);
  return build([[face, { ...fade('#d9cfe0', colors[0], 0.2, 1.5), gloss: 0.3 }], ...dabs, [cyl, blank(C.steel, 0.9), [x1, y1 + 0.02, 0], [P / 2, 0, 0], [0.06, 8, 0.06]], [rbox(1.7, y1, 8, 0.05), fade(colors[1], '#fffaf2', -0.4, 2.6), [x1 - 0.88, y1 / 2 - 0.03, 0]], [rbox(1.7, 0.1, 8, 0.03), C.ply, [x1 - 0.88, y1, 0]],
    ...[-3.9, -1.3, 1.3, 3.9].map(z => [limb([[x1 - 1.62, y1, z], [x1 - 1.62, y1 + 0.85, z]], 0.045, 6), C.coral]), [cyl, C.coral, [x1 - 1.62, y1 + 0.85, 0], [P / 2, 0, 0], [0.05, 8, 0.05]]], 'form');
}
/* Porten som visar vilken fil nästa sak ligger i: två koner och en pil på marken */
const gate = color => build([...[-1, 1].flatMap(s => [...onto(cone(color), [s * 1.02, 0, 0], [0, s, 0], 0.95), [ball, C.sun, [s * 1.02, 1.0, 0], O, [0.1, 0.1, 0.1], 1.7]]), ...[0, 1].flatMap(i => [-1, 1].map(s => [box, color, [s * 0.29, 0.03, -0.9 + i * 0.75], [0, s * 0.85, 0], [0.85, 0.02, 0.24], 1.25]))], 'mark');
/* Lådan för manual: kil, mitt och kil. Mitten dras ut till rätt längd. */
function pad() {
  const w = 1.0, { high: h, wedge: L } = PAD, sides = k => [[sheet([[[-w, 0, 0], [w, 0, 0]], [[-w, h, -L * k], [w, h, -L * k]]].map(q => (k > 0 ? q.reverse() : q))), blank(C.sea, 0.3)]];
  const cheek = k => [-1, 1].map(s => { const g = new THREE.BufferGeometry(), p = [[s * w, 0, 0], [s * w, h, -L * k], [s * w, 0, -L * k]]; g.setAttribute('position', new THREE.Float32BufferAttribute((s * k > 0 ? p : [...p].reverse()).flat(), 3)); g.setIndex([0, 2, 1]); g.computeVertexNormals(); return [g, C.grape]; });
  return { up: build([...sides(1), ...cheek(1)], 'ingen'), down: build([...sides(-1), ...cheek(-1)], 'ingen'),
    mid: build([[box, fade(C.grape, '#a98cff', 0, h), [0, h / 2, -0.5], O, [w * 2, h, 1]], [box, blank(C.ply, 0.3), [0, h + 0.004, -0.5], O, [w * 2, 0.02, 1]], [box, blank(C.pink, 0.4), [0, h + 0.012, -0.5], O, [0.18, 0.02, 1], 1.2], ...[-1, 1].map(s => [box, blank(C.steel, 0.9), [s * w, h, -0.5], O, [0.07, 0.07, 1]])], 'ingen') };
}
function make() {
  const W = MEGA.wide / 2, post = s => [[limb([[s * 4.6, -0.2, 0.2], [s * 4.6, 6.4, 0.2]], [0.2, 0.16], 10), C.grape], ...[0.9, 2.3, 3.7, 5.1].map((y, i) => [cyl, [C.sun, C.coral, C.sea, C.pink][i], [s * 4.6, y, 0.2], O, [0.225, 0.55, 0.225], 1.08])];
  const big = build([...rampParts({ length: MEGA.long, wide: MEGA.wide }, mega, [C.coral, C.sea, C.sun]), ...[-1, 1].flatMap(s => onto([...post(s), ...onto(boombox(s > 0 ? C.coral : C.sea, true), [s * 4.6, 6.35, 0.2], O, 0.95)], [0, 0, -MEGA.long])),
    [rbox(8.2, 1.15, 0.24, 0.12), blank(C.ink, 0.4), [0, 7.2, -MEGA.long + 0.2]], ...['#ff6a4d', '#ffc62e', '#1fb8bd', '#ff5fa2', '#7a56e8'].map((k, i) => [rbox(1.1, 0.7, 0.1, 0.1), k, [-2.9 + i * 1.45, 7.2, -MEGA.long + 0.36], [0, 0, i % 2 ? 0.06 : -0.06], I, 1.4]),
    ...Array.from({ length: 13 }, (_, i) => [ball, [C.sun, '#ff8fc4', '#5fe0d8'][i % 3], [-4.2 + i * 0.7, 6.5 - 0.12 * Math.cos(i * P), -MEGA.long + 0.38], O, [0.11, 0.13, 0.11], 1.9])], 'form', 0.2);
  // Poolen: kakel, stege och en målad kant
  const tile = (x, y, z, w, d, i) => [rbox(w, 1.16, d, 0.05), { a: ['#4fd0dc', '#7fe4e6', '#35bccb'][(i * 7) % 3], gloss: 0.8 }, [x, y, z]], rows = [0, 1, 2, 3];
  const side = build([...rows.flatMap(r => Array.from({ length: 5 }, (_, i) => tile(-0.5, -0.75 - r * 1.2, -3.2 + i * 1.6, 1, 1.56, i + r))), [rbox(1.5, 0.3, 8, 0.1), '#fffaf2', [-0.72, 0.02, 0]], ...[-3, -1, 1, 3].map((z, i) => [rbox(1.52, 0.31, 1, 0.1), i % 2 ? C.coral : C.sun, [-0.72, 0.02, z]])], 'ingen');
  const end = build([...rows.flatMap(r => Array.from({ length: 9 }, (_, i) => tile(-6.4 + i * 1.6, -0.75 - r * 1.2, -0.5, 1.56, 1, i + r))), [rbox(14, 0.3, 1.5, 0.1), '#fffaf2', [0, 0.02, -0.72]]], 'ingen');
  const water = [[new THREE.PlaneGeometry(13, 1, 1, 12).rotateX(-P / 2), { a: '#1fa9d8', gloss: 0.95 }]], float = [...[C.pink, C.sun, C.coral].flatMap((k, i) => onto([[new THREE.TorusGeometry(0.75, 0.3, 10, 26).rotateX(P / 2), { a: k, gloss: 0.6 }], ...spin(4, a => [[new THREE.TorusGeometry(0.75, 0.305, 8, 5, 0.42).rotateX(P / 2).rotateY(a), '#ffffff']])], [[-3.6, 0.15, 3.4], [3.4, 0.15, -0.8], [-2.6, 0.15, -4.8]][i])), ...onto(flamingo({ cool: true }), [-3.6, -0.55, 3.4], [0, P * 0.8, 0], 1), ...onto(flamingo({}), [3.4, -0.55, -0.8], [0, -P * 0.7, 0], 1)];
  const p = pad(), padOf = () => { const g = new Group(), [a, b, c] = [p.up, p.mid, p.down].map(q => { const m = new Mesh(q, matte); m.castShadow = m.receiveShadow = true; g.add(m); return m; }); g.userData = { b, c }; g.visible = false; return g; };
  return { walls: [many(quarter([C.sea, C.grape, C.sun], 0), 16), many(quarter([C.coral, C.sea, C.pink], 1), 16)], gates: many(gate(C.coral), 10), big: new Mesh(big, matte), ravine: new Ravine({ side, end }), water: new Mesh(build(water, 'ingen'), matte), float: new Mesh(build(float, 'form'), matte), pads: Array.from({ length: 3 }, padOf), crowd: new Crowd(build(flamingo({ cool: true }), 'form'), 34, 0.13) };
}

export class Skatepark extends OwnTrack {
  static warm() { return (kit ??= make()); }
  used = []; flight = null; leaned = [-9, -9]; stood = -9; glad = 0; grit = 0;
  shots() { return (this.flight?.big || this.landed) ? FLIGHT : this.on ? SIDEVIEW : PARKVIEW; }
  get rush() { return this.rules.running && !this.landed && !this.flight ? 0.35 : 0; }
  /* Räcket eller lådan som figuren är på just nu */
  spot(list) { const now = this.rules.now; return list?.find(q => now > q[0] && now < q[1]); }
  get on() { const f = this.rules; return f.running ? this.spot(f.rails) ?? this.spot(f.pads) : undefined; }
  get slides() { return this.locked; }                                      // lutningen flyttar inte figuren i sidled
  get locked() { const f = this.rules; return f.running && !!(this.on || this.flight || f.ramps.some(([t]) => f.now > t - 0.4 && f.now < t + 0.2) || f.now > f.jump - 0.6); }
  lean(way) { if (!game.byCamera && way) this.leaned[way < 0 ? 0 : 1] = game.time; }

  build() {
    const k = Skatepark.warm(), f = this.rules, S = f.speed, walls = [[], []], people = [], use = (kind, lane, z) => { const m = takeProp(kind); m.position.set(CONFIG.laneX[lane], 0, z); this.root.add(m); this.used.push([kind, m]); return m; };
    for (const [t, lane] of f.ramps) use('ramp', lane, this.at(t) + T.ramp.length);
    for (const [a, b, lane] of f.rails) setRail(use('rail', lane, this.at(a)), (b - a) * S);
    f.pads.forEach(([a, b, lane], i) => { const m = k.pads[i], long = (b - a) * S - PAD.wedge * 2; m.position.set(CONFIG.laneX[lane], 0, this.at(a)); m.children[0].position.z = 0; m.userData.b.position.z = -PAD.wedge; m.userData.b.scale.z = long; m.userData.c.position.z = -PAD.wedge * 2 - long; m.visible = true; this.root.add(m); });
    lay(k.gates, f.items.filter(i => i.kind === 'led').map(i => [CONFIG.laneX[i.lane], 0, this.at(i.t)]));
    // Quarterpipes på båda sidor, med luckor så att stranden syns, och publik på däcken
    const from = f.jump + 0.3 / S, to = from + POOL / S, last = this.at(f.jump) + MEGA.long + 5; let n = 0;
    for (let z = this.at(0.3); z > last; z -= 8.2, n++) for (const s of [-1, 1]) { if ((n + (s > 0 ? 2 : 0)) % 4 === 3) continue; walls[(n + (s > 0)) % 2].push([s * 4.75, 0, z, { ry: s > 0 ? P : 0 }]); if ((n + (s > 0)) % 3 === 0) for (let q = 0; q < 2; q++) people.push([s * 7.6, 1.93, z - 1.4 + q * 2.6, s * -P / 2, 0.72 + q * 0.12]); }
    for (let j = 0; j < 14; j++) { const s = j % 2 ? 1 : -1, row = Math.floor(j / 2); people.push([s * (7.4 + row % 2 * 0.9), 0.1, this.at(from) - 1 - row * 2.6, s * -P / 2, 0.8 + (row * 7 % 3) * 0.08]); }
    k.walls.forEach((m, i) => lay(m, walls[i])); k.crowd.lay(people); k.big.position.z = this.at(f.jump) + MEGA.long;
    this.open(from, to); k.ravine.lay(this.root, this.at(from), this.at(to), 6.4); const mid = (this.at(from) + this.at(to)) / 2; k.water.position.set(0, -1.5, mid); k.water.scale.z = POOL; k.float.position.set(0, -1.45, mid);
    this.root.add(...k.walls, k.gates, k.big, k.water, k.float, k.crowd.mesh); burst(player.x, 0.3, 0, 40, env.dust, 7);
  }

  /* Sekunder sedan spelaren lutade sig åt vänster och höger, och sedan hen stod på ett ben. Utan kamera räknas benet alltid som uppe. */
  moves() { const p = player, now = game.time; if (game.byCamera) { if (p.lean < -0.85) this.leaned[0] = now; if (p.lean > 0.85) this.leaned[1] = now; if (p.legOn) this.stood = now; } else this.stood = now; return { ...super.moves(), luta: this.leaned.map(t => now - t), ben: now - this.stood }; }
  hit(i) {
    this.glad = 1; const p = player;
    if (i.kind === 'led') { sound.gate(this.chain); punch(0.15); ring(p.x, [C.sun, '#ffffff'], 12, 4); }
    if (i.need === 'hopp') this.start(true, i.kind === 'jatteramp');
    if (i.kind === 'racke') { sound.trick(); punch(0.3); burst(p.x, p.y + 1.1, 0, 14, ['#ffd166', '#ffffff'], 4); }
    if (i.kind === 'manual') { sound.trick(); punch(0.25); ring(p.x, [C.pink, '#ffffff'], 14, 4); }
  }
  miss(i) { if (i.kind === 'jatteramp') this.start(false, true); else { this.chain = 0; if (i.need !== 'hopp') sound.step(); } }
  jump() { const f = this.rules; return !!this.flight || !!this.on || f.ramps?.some(([t]) => f.now > t - T.ramp.length / f.speed - 0.35 && f.now < t + 0.3) || (f.running && f.now > f.jump - MEGA.long / f.speed); }

  /* Över kanten. Den som hoppar i rätt ögonblick flyger högre och gör ett trick. */
  start(good, big = false) {
    const p = player, q = this.flight; if (big && this.landed) return;
    if (q && q.big === big) { if (good && !q.good) this.better(q); return; }
    this.flight = { t: 0, big, good: false, from: this.rules.now, base: big ? MEGA.high : T.ramp.height, time: big ? 1.85 : 1, high: big ? 2.7 : 0.8, more: 0, trick: big ? 'grabb' : 'luft' }; if (good) this.better(this.flight); sound.ollie(1); if (big) { sound.whoosh(); punch(1); } this.glad = 1; ring(p.x, env.dust, 14, 4);
  }
  better(q) { q.good = true; q.trick = q.big ? 'snurr' : pick(['kickflip', 'snurr', 'grabb'].filter(n => n !== this.did)); this.did = q.trick; if (q.trick === 'snurr') player.spin = 1; if (!q.big) on.say(NAMES[q.trick], 1000); sound.trick(); punch(0.6); }
  carry(dt, p) {
    const f = this.rules; Object.assign(p, { board: undefined, soar: undefined, rise: 0, swing: 0, mood: undefined }); if (!f.on || f.over || !f.running) return;
    const now = f.now, S = f.speed, big = f.ahead(f.jump), over = f.ramps.find(([t]) => now > t - T.ramp.length / S && now < t), rail = this.spot(f.rails), pad = this.spot(f.pads);
    // Alla får åka på sakerna. Den som står i fel fil dras dit.
    const go = over ?? rail ?? pad, soon = [...f.ramps.map(([t, l]) => [t - T.ramp.length / S, l]), ...f.rails.map(([t, , l]) => [t, l]), ...f.pads.map(([t, , l]) => [t, l])].find(([t]) => t > now && t - now < 0.3); if (go) p.lane = go.at(-1); else if (soon) p.lane = soon[1];
    const rises = (h, at) => { p.airT = -1; p.y = h(at); p.rise = Math.atan2(h(at + 0.3) - h(at - 0.3), 0.6); };
    if (this.flight) return this.fly(dt, p);
    if (over) { rises(slope, T.ramp.length - f.ahead(over[0])); p.mood = 'wow'; }
    for (const [t] of f.ramps) if (now >= t && now < t + 0.2 && this.last !== t) { this.last = t; this.start(false); return; }
    if (!this.landed && big < MEGA.long && big > 0) { rises(mega, MEGA.long - big); p.mood = 'wow'; } else if (!this.landed && big <= 0) return this.start(false, true);
    if (this.was !== (rail ?? pad)) { if (rail) sound.clack(); if (this.was && !rail && !pad) { if (f.rails.includes(this.was)) on.say('Boardslide!', 900); sound.land(0.5); cheer(); } this.was = rail ?? pad; }
    const next = f.items.find(i => i.hit === undefined && now < i.t + 0.4 && i.t - now < 1.2);
    if (rail) { p.airT = -1; p.y = T.rail.height * smooth(rail[0], rail[0] + T.rail.wedge / S, now) * (1 - smooth(rail[1] - 0.12, rail[1], now)); p.board = 'grind'; const want = next?.need === 'luta' ? -next.way * smooth(1.2, 0.1, next.t - now) * 0.75 : 0; this.tip = mix(this.tip ?? 0, want, damp(want ? 7 : 11, dt)); p.swing = this.tip; p.mood = Math.abs(this.tip) > 0.4 ? 'wow' : 'fokus'; }
    if (pad) { const at = (now - pad[0]) * S, long = (pad[1] - pad[0]) * S; p.airT = -1; p.y = PAD.high * smooth(0, PAD.wedge, at) * (1 - smooth(long - PAD.wedge, long, at)); if (game.time - this.stood < 0.5 && at > PAD.wedge * 0.7) { p.board = 'manual'; p.mood = 'skratt'; } }
  }
  fly(dt, p) {
    const q = this.flight; q.t += dt; q.more += ((q.good ? 1 : 0) - q.more) * damp(6, dt); const time = q.time + (q.big ? 0.7 : 0.18) * q.more, u = q.t / time; p.airT = -1;
    if (u >= 1) { this.flight = null; p.y = 0; p.land = 1; p.lastAir = game.time; if (!q.big) { sound.land(0.6); return burst(p.x, 0.1, 0, 12, env.dust, 3); }
      this.landed = true; p.big = true; const far = Math.round(this.rules.speed * (this.rules.now - q.from)); sound.land(1); shake(0.5); burst(p.x, 0.2, 0, 60, env.dust, 9); ring(p.x, env.dust, 34, 8); on.say(`${far} meter!`, 1700); return; }
    p.y = q.base * (1 - u) + 4 * (q.high + (q.big ? 2.4 : 0.75) * q.more) * u * (1 - u); p.soar = u; p.board = q.big && u > 0.55 ? 'grabb' : q.trick; p.mood = u < 0.5 ? 'wow' : 'skratt';
    if (q.big && !q.slow && u > 0.26) { q.slow = true; slowDown(q.good ? 1.4 : 0.7, 0.42); }
  }

  paint(dt) {
    const f = this.rules, k = kit, p = player, t = air.time.value; k.ravine.move(this.root.position.z);
    this.glad = Math.max(0.15, this.glad - dt * 0.4); k.crowd.move(t, this.landed || this.flight?.big ? 1 : this.glad, this.root.position.z); k.big.visible = f.ahead(f.jump) > -12; k.float.position.y = -1.45 + 0.07 * Math.sin(t * 1.7); k.float.rotation.z = 0.02 * Math.sin(t * 1.2);
    if (p.board === 'manual' && (this.grit -= dt) < 0) { this.grit = 0.06; spray({ x: p.x, y: p.y + 0.08, z: 0.5, n: 1, shape: 'moln', color: env.dust, size: [0.08, 0.3], area: 0.1, speed: 0.5, up: 0.6, dir: [0, 0, 2], life: 0.4, gravity: 0, alpha: 0.7 }); }
  }
  stop() { air.bend.value.y = FLAT; this.used.forEach(([kind, m]) => giveProp(kind, m)); this.used = []; if (kit) { kit.ravine.clear(); this.root.remove(...kit.walls, kit.gates, kit.big, kit.water, kit.float, kit.crowd.mesh, ...kit.pads); kit.pads.forEach(m => { m.visible = false; }); } }
}
