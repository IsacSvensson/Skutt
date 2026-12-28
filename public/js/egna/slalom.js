/* Slalombacken: vinterns egen bana. Figuren åker störtlopp på skidor genom portarna, duckar under girlangerna och flyger till slut från hoppbacken,
   över en ravin och förbi en hejande pingvinpublik. */
import { CONFIG } from '../config.js';
import { clamp, damp, mix, smooth } from '../util.js';
import { sound } from '../sound.js';
import { air, burst, env, kinds, build, blank, box, ball, matte, Mesh, THREE } from '../world.js';
import { fade, limb, lump, rbox } from '../former.js';
import { starShape } from '../krafter.js';
import { spray } from '../grafik/partiklar.js';
import { shot } from '../grafik/tagning.js';
import { ring } from '../effekter.js';
import { on, player, punch, shake, slowDown } from '../spel/lage.js';
import { OwnTrack } from './bana.js';
import { lay, many, put } from '../grafik/mangd.js';
import { Crowd, Props, Ravine } from './delar.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], SNOW = '#f7fbff', RAMP = { long: 13, high: 2.3 }, STEEP = 0.0024, FLAT = 0.0005;
const DOWNHILL = shot(0, 6, 2.75, [0, 0.95, -7], { fov: 7, soft: 0.5, lift: 0.5 }), FLIGHT = shot(-2.45, 5.9, 3, [0, 0.95, 0], { fov: 8, soft: 0.42, lift: 0.9, follow: 1 });
/* Hoppbackens höjd, k = 0 vid foten och 1 på kanten */
const slope = k => RAMP.high * clamp(k, 0, 1) ** 1.9;

/* ---------- Formerna byggs en gång ---------- */
let kit = null;
const gate = (color, dark) => build([
  ...[-1, 1].flatMap(s => [[limb([[s * 1.16, -0.2, 0], [s * 1.16, 1.4, 0], [s * 1.18, 2.75, 0]], [0.06, 0.055, 0.05], 8), '#ffffff'], ...[0.35, 1.05, 1.75].map(y => [new THREE.CylinderGeometry(0.066, 0.066, 0.3, 8), color, [s * 1.165, y, 0]]),
    [rbox(0.62, 1.15, 0.05, 0.025), fade(dark, color, 0.5, 1.6), [s * 1.52, 1.2, 0], [0, s * -0.25, 0]], [rbox(0.62, 0.16, 0.065, 0.02), '#ffffff', [s * 1.52, 1.2, 0], [0, s * -0.25, 0]],
    [lump([[0, 0, 0, 0.34], [0.26, -0.05, 0.14, 0.24], [-0.24, -0.05, -0.1, 0.25]], { detail: 2 }), SNOW, [s * 1.16, 0, 0], O, [1, 0.6, 1]]]),
  [rbox(2.7, 0.62, 0.1, 0.05), blank(color, 0.3), [0, 2.52, 0], O, I, 1.08], [rbox(2.78, 0.09, 0.13, 0.03), '#ffffff', [0, 2.86, 0]], [rbox(2.78, 0.09, 0.13, 0.03), '#ffffff', [0, 2.2, 0]],
  [starShape[0], '#ffd23f', [0, 2.53, 0.08], O, [0.3, 0.3, 0.3], 1.25], ...[-1, 1].flatMap(s => [0.55, 0.9].map(x => [rbox(0.1, 0.34, 0.03, 0.02), '#ffffff', [s * x, 2.52, 0.07], [0, 0, s * -0.5]]))], 'mark');
function make() {
  const n = 14, w = 3.8, pos = [], idx = [];            // hoppbacken: en krökt ramp med isväggar på sidorna och kanten
  for (let i = 0; i <= n; i++) { const k = i / n, z = RAMP.long * (1 - k), y = slope(k); for (const x of [-w, w]) pos.push(x, y, z); }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const deck = new THREE.BufferGeometry(); deck.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); deck.setIndex(idx); deck.computeVertexNormals();
  const strip = (x, wide, color, glow = 1, lift = 0.012) => Array.from({ length: n }, (_, i) => { const a = i / n, b = (i + 1) / n, y0 = slope(a), y1 = slope(b), z = RAMP.long / n; return [box, color, [x, (y0 + y1) / 2 + lift, RAMP.long * (1 - (a + b) / 2)], [Math.atan2(y1 - y0, z), 0, 0], [wide, 0.03, Math.hypot(z, y1 - y0) + 0.02], glow]; });
  const cheek = s => Array.from({ length: n }, (_, i) => { const k = (i + 0.5) / n, h = slope(k) + 0.25; return [rbox(0.42, h, RAMP.long / n + 0.04, 0.05), fade(['#5fb2de', '#79c3e8', '#6bbae2'][i % 3], '#d8f4ff', 0, 2.4), [s * (w + 0.12), h / 2 - 0.05, RAMP.long * (1 - k)], O, I, 1.04]; });
  const arrow = z => { const k = 1 - z / RAMP.long, up = Math.atan2(slope(k + 0.03) - slope(k), 0.03 * RAMP.long); return [-1, 1].flatMap(s => [-2.4, 0, 2.4].map(x => [box, '#ff5a3c', [x + s * 0.36, slope(k) + 0.06, z + 0.02], [up, s * 0.85, 0], [0.98, 0.03, 0.26], 1.2])); };
  const ramp = build([[deck, SNOW], ...strip(-w + 0.25, 0.3, '#e8334a'), ...strip(w - 0.25, 0.3, '#e8334a'), ...cheek(-1), ...cheek(1), ...arrow(9.2), ...arrow(6.4), ...arrow(3.6),
    [rbox(2 * w + 0.6, RAMP.high + 0.1, 0.5, 0.06), fade('#4a9fd4', '#d8f4ff', 0, RAMP.high), [0, RAMP.high / 2 - 0.1, -0.2]], [rbox(2 * w + 0.7, 0.16, 0.36, 0.06), blank('#ffd23f', 0.4), [0, RAMP.high + 0.02, -0.05], O, I, 1.15],
    // Portalen vid kanten: flaggor och en rad glödlampor
    ...[-1, 1].flatMap(s => [[limb([[s * 4.35, -0.2, 0.2], [s * 4.35, 3, 0.2], [s * 4.3, 6.2, 0.2]], [0.15, 0.12, 0.09], 9), '#e8334a'], ...[0.8, 2.4, 4].map(y => [new THREE.CylinderGeometry(0.145, 0.145, 0.7, 9), '#ffffff', [s * 4.34, y, 0.2]]), [ball, '#ffd23f', [s * 4.3, 6.3, 0.2], O, [0.2, 0.2, 0.2], 1.6],
      ...[0, 1, 2].map(i => [new THREE.ConeGeometry(0.42, 1.3, 3), ['#ffd23f', '#2f7fe0', '#ffffff'][i], [s * (4.95 + i * 0.05), 5.6 - i * 1.15, 0.2], [0, 0, s * -P / 2], [1, 1, 0.1], 1.1])]),
    ...Array.from({ length: 11 }, (_, i) => { const x = -4 + i * 0.8, y = 6.15 - 0.55 * (1 - (x / 4.3) ** 2); return [ball, ['#ff5a5f', '#ffd166', '#5fd0a5', '#6fc3ff', '#ff9ecb'][i % 5], [x, y, 0.2], O, [0.12, 0.15, 0.12], 1.9]; })], 'mark');
  // Ravinen: blå ispelare med snödrivor på kanten
  const soft = [lump([[-0.8, 0.05, 0, 0.5], [0, 0.12, 0.08, 0.6], [0.8, 0.03, -0.05, 0.52]], { k: 0.5, detail: 5 }), lump([[-0.8, 0.1, 0.06, 0.56], [0.05, 0.02, -0.06, 0.5], [0.85, 0.1, 0.05, 0.55]], { k: 0.5, detail: 5 })];
  const drift = (count, at) => Array.from({ length: count }, (_, i) => { const [x, y, z, rx, ry] = at(i); return [soft[i % 2], SNOW, [x, y, z], [rx, ry, 0], [1.12, 0.6, 1]]; });
  const pillar = (x, z, w2, d, top, i) => [rbox(w2, 9, d, 0.16), fade(['#123f6e', '#184b7e', '#0f3862'][i % 3], ['#8fd4f4', '#a9e2fa', '#7cc8ee'][i % 3], -6.5, top), [x, top - 4.5, z], [0, (i % 3 - 1) * 0.12, 0], I, 1.03];
  const side = build([...Array.from({ length: 6 }, (_, i) => pillar(-0.42 - (i * 7 % 3) * 0.15, -3.4 + i * 1.36, 1.5, 1.5, 0.02 + (i * 5 % 3) * 0.12, i)), ...drift(4, i => [-0.4 - (i % 2) * 0.18, 0, -3 + i * 2, 0, P / 2])], 'ingen');
  const rim = z => drift(7, i => [-6 + i * 2, 0, z + (i % 2) * 0.12, 0, 0]);
  const end = build([...Array.from({ length: 11 }, (_, i) => pillar(-6.8 + i * 1.36, -0.42 - (i * 7 % 3) * 0.15, 1.5, 1.5, 0 + (i * 5 % 3) * 0.07, i)), ...rim(-0.45)], 'ingen');
  return { red: many(gate('#f0334f', '#b3132f'), 12), blue: many(gate('#2f86f0', '#1450a8'), 12), ramp: new Mesh(ramp, matte), ravine: new Ravine({ side, end }), floor: new Mesh(build([[new THREE.PlaneGeometry(14, 1, 1, 14).rotateX(-P / 2), '#0b2f58']], 'ingen'), matte), crowd: new Crowd(kinds.pingvin.geo, 40) };
}

export class Slalom extends OwnTrack {
  static warm() { return (kit ??= make()); }
  props = new Props(); flight = null; dust = 0; glad = 0;
  shots() { return this.flight || this.landed ? FLIGHT : DOWNHILL; }
  get rush() { return this.rules.running && !this.landed && !this.flight ? 0.4 : 0; }

  build() {
    const k = Slalom.warm(), f = this.rules, S = f.speed, gates = { red: [], blue: [] }, people = [], side = n => (n % 2 ? 1 : -1); let n = 0;
    for (const i of f.items) {
      if (i.kind === 'port') { const to = n++ % 2 ? gates.blue : gates.red; i.at = [to, to.length]; to.push([CONFIG.laneX[i.lane], 0, this.at(i.t)]); }
      if (i.kind === 'girlang') this.props.add('sign', i.t);
    }
    lay(k.red, gates.red); lay(k.blue, gates.blue); this.gates = gates;
    // Publiken: små klungor vid var tredje port, och en hel läktare vid hoppet
    f.items.filter(i => i.kind === 'port' && i.n % 3 === 1).forEach((i, j) => { for (let q = 0; q < 3; q++) people.push([side(j) * (5.1 + q % 2 * 0.7), 0.55, this.at(i.t) - 1.6 + q * 1.5, side(j) > 0 ? P * 0.62 : -P * 0.62, 0.4 + q % 2 * 0.07]); });
    const over = this.at(f.jump) - 21; for (let j = 0; j < 22; j++) { const s = side(j), row = Math.floor(j / 2); people.push([s * (5 + row % 2 * 0.95), 0.5, over - row * 2.1, s > 0 ? P * 0.6 : -P * 0.6, 0.42 + (row * 7 % 3) * 0.05]); }
    k.crowd.lay(people); k.ramp.position.z = this.at(f.jump);
    // Ravinen är alltid kortare än det kortaste hoppet
    const from = f.jump + 0.3 / S, to = f.jump + 17 / S; this.open(from, to); k.ravine.lay(this.root, this.at(from), this.at(to), 6.4); k.floor.position.set(0, -8, (this.at(from) + this.at(to)) / 2); k.floor.scale.z = 17;
    k.ramp.visible = true; this.root.add(k.red, k.blue, k.ramp, k.floor, k.crowd.mesh);
    burst(player.x, 0.3, 0, 40, env.dust, 7);
  }

  hit(i) {
    const p = player; this.glad = 1; i.shake = 0;
    if (i.kind === 'port') { sound.gate(this.chain); ring(p.x, i.at[0] === this.gates.red ? ['#ff5a72', '#ffffff'] : ['#5aa8ff', '#ffffff'], 16, 5); punch(0.18); }
    if (i.kind === 'backe') this.start(true);
  }
  miss(i) { if (i.kind === 'backe') this.start(false); else { this.chain = 0; sound.step(); } }
  jump() { return !!this.flight || this.near; }                            // på hoppbacken gör scenen hoppet
  get near() { const d = this.rules.ahead(this.rules.jump); return this.rules.running && d < RAMP.long; }

  /* Kanten: den som hoppar i rätt ögonblick flyger längre */
  start(good) { if (this.flight || this.landed) { if (good && this.flight && !this.flight.good) Object.assign(this.flight, { good: true, more: 0 }); return; } this.flight = { t: 0, time: 1.75, high: 2.6, good, more: 0, from: this.rules.now }; sound.jump(); sound.whoosh(); punch(1); this.glad = 1; }
  carry(dt, p) {
    const f = this.rules, on1 = f.on && !f.over; p.gear = on1 ? 'skidor' : null; if (!on1) return; p.pose = 'skidor'; p.arms = 0.45; p.tilt = 0; p.mood = p.duck > 0.4 ? 'fokus' : 'skratt';
    if (!f.running) return;
    const d = f.ahead(f.jump), a = this.flight;
    if (!a && !this.landed && d < RAMP.long && d > 0) { const k = 1 - d / RAMP.long; p.airT = -1; p.y = slope(k); p.tilt = -Math.atan2(slope(k + 0.02) - slope(k), 0.02 * RAMP.long); p.mood = 'wow'; }
    if (!a && !this.landed && d <= 0) this.start(false);                     // alla får flyga
    if (!this.flight) return;
    const q = this.flight; q.t += dt; if (q.good) q.more += (1 - q.more) * damp(5, dt); const time = q.time + 0.85 * q.more, u = q.t / time; p.airT = -1;
    if (u >= 1) { this.land(p, q); return; }
    p.y = RAMP.high * (1 - u) + 4 * (q.high + 3 * q.more) * u * (1 - u); p.pose = 'skidhopp'; p.arms = 0.6; p.tilt = mix(0.1, 0.78, smooth(0, 0.22, u)) * (1 - 0.75 * smooth(0.8, 1, u)); p.mood = u < 0.5 ? 'wow' : 'skratt';
    if (!q.slow && u > 0.24) { q.slow = true; slowDown(q.good ? 1.5 : 0.7, 0.42); }
  }
  land(p, q) {
    this.flight = null; this.landed = true; p.y = 0; p.land = 1; p.big = true; const far = Math.round(this.rules.speed * (this.rules.now - q.from)); this.far = far; sound.land(1); shake(0.55); this.glad = 1;
    burst(p.x, 0.2, 0, 60, env.dust, 9); ring(p.x, env.dust, 34, 8); on.say(`${far} meter!`, 1700);
  }

  paint(dt) {
    const f = this.rules, k = kit, p = player, t = air.time.value, bend = air.bend.value; this.props.move(f); k.ravine.move(this.root.position.z);
    bend.y += ((f.over ? FLAT : this.flight || this.landed ? 0.0011 : STEEP) - bend.y) * damp(1.6, dt);
    this.glad = Math.max(0.12, this.glad - dt * 0.5); k.crowd.move(t, this.landed || this.flight ? 1 : this.glad, this.root.position.z); k.ramp.visible = f.ahead(f.jump) > -12;
    // Porten svajar när man åker igenom den
    for (const i of f.items) if (i.shake !== undefined && i.at && i.shake < 1.6) { i.shake += dt; const m = i.at[0] === this.gates.red ? k.red : k.blue, q = i.shake; put(m, i.at[1], CONFIG.laneX[i.lane], 0, this.at(i.t), { rx: -0.5 * Math.exp(-3.2 * q) * Math.sin(q * 15) }); m.instanceMatrix.needsUpdate = true; }
    // Snön yr om skidorna, mest i svängarna
    if (f.over || p.y > 0.3 || !f.on || (this.dust -= dt) > 0) return; this.dust = 0.03; const turn = clamp(Math.abs(p.vx) / 9, 0, 1), way = Math.sign(p.vx);
    spray({ x: p.x - way * 0.15, y: 0.06, z: 0.35, n: 2 + Math.round(5 * turn), shape: ['moln', 'prick', 'flinga'], color: env.dust, size: [0.09 + 0.1 * turn, 0.26 + 0.34 * turn], area: 0.2, speed: [0.3, 1], up: [0.6, 1.4 + 2.6 * turn], dir: [-way * 3.2 * turn, 0, 2.2], life: 0.55, gravity: 5, drag: 1, spin: 2, alpha: 0.9 });
  }
  stop() { this.props.clear(); air.bend.value.y = FLAT; if (kit) { kit.ravine.clear(); this.root.remove(kit.red, kit.blue, kit.ramp, kit.floor, kit.crowd.mesh); } }
}
