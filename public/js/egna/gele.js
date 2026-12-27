/* Geléhoppet: godislandets egen bana. Vägen har blivit en flod av apelsinläsk, och figuren studsar av sig själv på gelékupoler.
   Spelaren kliver till nästa gelé medan figuren är i luften. På guldgelén ska man hoppa, och då blir det ett jättehopp.
   Den som landar bredvid plaskar i läsken och skjuts upp igen av skummet. */
import { CONFIG } from '../config.js';
import { clamp, damp, mix, smooth } from '../util.js';
import { sound } from '../sound.js';
import { air, burst, env, build, blank, ball, matte, Mesh, THREE, worlds } from '../world.js';
import { curve, fade, limb, lump, rbox, spin, striped, swirl, turned } from '../former.js';
import { starShape } from '../krafter.js';
import { spray } from '../grafik/partiklar.js';
import { shot } from '../grafik/tagning.js';
import { makeWater, waterShape } from '../grafik/vatten.js';
import { ring } from '../effekter.js';
import { cheer, player, punch, shake, slowDown } from '../spel/lage.js';
import { OwnTrack } from './bana.js';
import { lay, many, put } from '../grafik/mangd.js';
import { Crowd, Ravine, Treats } from './delar.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], WHITE = '#fffafc', CREAM = '#fff4e4', PINK = '#ff7fb0', TOAST = '#e3a35c', INK = '#4a2418', RED = '#ee3355';
/* SODA = läskens yta, PRESS = så många sekunder är figuren nere i gelén, SINK = så djupt, BELOW = så djupt man plaskar i läsken */
const SODA = -1.25, PRESS = 0.17, SINK = 0.5, BELOW = -1.75, COLORS = ['#ff4468', '#35c25e', '#38a4f2', '#a565f2', '#ff63b4'];
const FOLLOW = shot(0, 6.9, 4.3, [0, 0.35, -6.5], { fov: 6, soft: 0.42, lift: 0.4 }), HIGH = shot(0, 8.2, 3.2, [0, -0.7, -5.2], { fov: 15, soft: 0.5, lift: 0.8 });

let kit = null;
function make() {
  const dot = new THREE.IcosahedronGeometry(1, 1), nub = new THREE.IcosahedronGeometry(1, 0), MIX = [PINK, '#6fcdf2', '#ffd84f', '#b497ff', '#7fe0c0'];
  // Gelékupolen står i läsken med origo vid ytan, så att den kan tryckas ihop nedåt. Ansiktet vetter mot figuren.
  const top = -SODA, shape = turned([[0.98, -0.5], [1.14, -0.15, 0.035], [1.17, 0.25, 0.045], [1.08, 0.66, 0.045], [0.86, top - 0.27, 0.03], [0.5, top - 0.06], [0.001, top]], { sides: 32, lobes: 8 });
  const sugar = Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, k = (i % 7) / 7, y = 0.1 + k * 0.92, r = 1.17 - 0.42 * k ** 2.6; return [nub, '#ffffff', [Math.cos(a) * r, y, Math.sin(a) * r], [i, i, 0], [0.032, 0.032, 0.032], 1.2]; });
  const face = (z, wide = 1) => [...[-1, 1].flatMap(s => [[ball, INK, [s * 0.27, 0.72, z], [-0.35, 0, 0], [0.1, 0.15, 0.06]], [dot, '#ffffff', [s * 0.27 + 0.03, 0.78, z + 0.05], O, [0.035, 0.04, 0.025], 1.25], [ball, '#ff9ab4', [s * 0.5, 0.56, z - 0.1], [-0.3, s * 0.5, 0], [0.1, 0.06, 0.04], 1.1]]), [limb([-1, -0.5, 0, 0.5, 1].map(q => [q * 0.16 * wide, 0.5 + q * q * 0.09, z + 0.05 - q * q * 0.02]), 0.03, 6), INK]];
  const dome = build([[shape, blank(fade('#c9b9c4', '#ffffff', -0.2, 1.1), 0.85), O, O, I, 1.06], [turned([[0.62, 0], [0.55, 0.035], [0.42, 0.03]], { sides: 24 }), '#ffffff', [0, top - 0.09, 0], O, I, 1.25], ...sugar, ...face(1.02)], 'ingen');
  const gold = build([[shape, blank(fade('#f29a10', '#ffe36a', -0.2, 1.1), 1), O, O, I, 1.42], ...sugar, ...face(1.02, 1.4), [starShape[0], '#ffffff', [0, 1.0, 0.86], [-0.75, 0, 0], [0.24, 0.24, 0.24], 1.8],
    ...[0, 1].flatMap(j => [-1, 1].map(s => [rbox(0.62, 0.16, 0.1, 0.04), '#ffffff', [s * 0.2, 2.35 + j * 0.42, 0], [0, 0, s * -0.7], I, 1.9]))], 'ingen');

  // Strandkanten är en tårtbit i genomskärning, med glasyr som rinner över
  const wall = len => { const n = Math.round(len / 1.15); return [[rbox(0.7, 0.62, len, 0.06), '#f3c07c', [-0.36, -0.52, 0]], [rbox(0.66, 0.17, len, 0.05), RED, [-0.33, -0.86, 0]], [rbox(0.7, 0.6, len, 0.06), '#e6a960', [-0.36, -1.2, 0]], [rbox(0.66, 0.16, len, 0.05), CREAM, [-0.33, -1.52, 0]], [rbox(0.7, 1.2, len, 0.06), '#8a5033', [-0.36, -2.1, 0]],
    ...Array.from({ length: n }, (_, i) => { const z = -len / 2 + (i + 0.5) * len / n; return [[lump([[0, 0, -0.3, 0.33], [0.05, 0.03, 0.1, 0.36], [0, 0, 0.42, 0.32]], { detail: 2, k: 0.3 }), WHITE, [-0.24, -0.1, z], O, [1.1, 0.62, 1.12]], [ball, WHITE, [0.06, -0.26 - (i * 7 % 4) * 0.07, z + 0.12], O, [0.12, 0.24 + (i * 7 % 4) * 0.07, 0.17]], [ball, WHITE, [0.05, -0.2 - (i * 5 % 3) * 0.05, z - 0.3], O, [0.1, 0.2 + (i * 5 % 3) * 0.05, 0.14]]]; }).flat(),
    ...Array.from({ length: Math.round(len * 2.2) }, (_, i) => [nub, MIX[i % 5], [-0.42 + (i * 37 % 100) / 100 * 0.42, 0.11, -len / 2 + (i + 0.5) / 2.2], [i * 1.3, i, i * 2.1], [0.035, 0.1, 0.035]]), ...Array.from({ length: Math.round(len * 0.8) }, (_, i) => [dot, '#c98a45', [0.005, -0.42 - (i * 13 % 10) * 0.09, -len / 2 + (i + 0.4) / 0.8], O, [0.02, 0.05, 0.07]])]; };
  const side = build(wall(8.2), 'ingen'), end = (() => { const q = new THREE.Matrix4().makeRotationY(-P / 2); return build([...wall(13.6).map(([g, c, p = O, r = O, s = I, ...more]) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1)).premultiply(q), at = new THREE.Vector3(), turn = new THREE.Quaternion(), e = new THREE.Euler(); m.decompose(at, turn, new THREE.Vector3()); e.setFromQuaternion(turn); return [g, c, at.toArray(), [e.x, e.y, e.z], s, ...more]; }),
    ...Array.from({ length: 5 }, (_, i) => [rbox(1.46, 0.36, 0.8, 0.12), i % 2 ? TOAST : '#d6924a', [-3 + i * 1.5, -0.14, -0.12]])], 'ingen'); })();

  // Det som flyter omkring utanför hoppbanan: munkar, apelsinskivor och jättesugrör
  const buoy = (glaze, at) => { const g = new THREE.TorusGeometry(0.62, 0.27, 10, 24).rotateX(-P / 2), up = new THREE.TorusGeometry(0.62, 0.285, 10, 24).rotateX(-P / 2).translate(0, 0.03, 0), q = up.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), low = 0.05 + 0.045 * Math.sin(a * 5); if (q.getY(i) < low) { const l = Math.hypot(q.getX(i), q.getZ(i)), k = 0.62 + (l - 0.62) * 0.8; q.setXYZ(i, q.getX(i) / l * k, low - 0.06, q.getZ(i) / l * k); } } up.computeVertexNormals(); return [[g, TOAST, at], [up, blank(glaze, 0.7), at], ...spin(16, (a, i) => { const l = 0.62 + (i % 3 - 1) * 0.13; return [[nub, MIX[(i + 2) % 5], [at[0] + Math.cos(a) * l, at[1] + 0.3, at[2] + Math.sin(a) * l], [P / 2, i, i * 2], [0.03, 0.085, 0.03]]]; })]; };
  const donut = build(buoy('#ffffff', O), 'ingen');
  const slice = build([[turned([[1.02, -0.1], [1.08, 0], [1.02, 0.1], [0.94, 0.11]], { sides: 32 }), '#ff8a1f'], [turned([[0.95, 0.1], [0.9, 0.12], [0.001, 0.12]], { sides: 32 }), '#fff0c9'], ...spin(8, a => [[turned([[0.36, 0], [0.33, 0.03], [0.001, 0.035]], { sides: 3 }), blank('#ffa630', 0.8), [Math.cos(a) * 0.5, 0.12, Math.sin(a) * 0.5], [0, -a, 0], [1.02, 1, 0.72], 1.12]])], 'ingen');
  const straw = build([[swirl(curve([[0, -1.5, 0], [0, 1.6, 0], [0, 3.1, 0], [0.3, 3.75, 0], [1.15, 4.3, 0]], 26), 0.2, { sides: 12, pairs: 3, twist: 0.4 }), striped(RED, WHITE)], ...[2.75, 2.95, 3.15].map(y => [new THREE.TorusGeometry(0.205, 0.04, 6, 14).rotateX(P / 2), WHITE, [0, y, 0]])], 'ingen');
  // Skummet som skjuter upp den som har plaskat: origo är överst, där figuren sitter
  const foam = build([[lump([[0, -0.35, 0, 0.62], [0.55, -0.45, 0.15, 0.42], [-0.52, -0.42, -0.1, 0.44], [0.1, -0.42, -0.55, 0.42], [-0.1, -0.45, 0.55, 0.42]], { k: 0.25, detail: 6 }), WHITE, O, O, I, 1.1], [turned([[0.9, -7], [0.62, -4.4], [0.44, -2], [0.42, -0.9], [0.55, -0.4]], { sides: 18 }), fade('#ffb64d', '#fff3df', -4, -0.6), O, O, I, 1.08], ...spin(9, (a, i) => [[ball, i % 2 ? '#ffffff' : '#ffe2b0', [Math.cos(a) * 0.5, -0.9 - (i % 4) * 0.5, Math.sin(a) * 0.5], O, [0.17, 0.2, 0.17], 1.1]])], 'ingen');
  // En studsande pil visar vilken gelé som står på tur
  const arrow = build([...[-1, 1].map(s => [rbox(0.62, 0.24, 0.16, 0.06), '#ffffff', [s * 0.21, 0, -0.03], [0, 0, s * 0.72], [1.1, 1.35, 1]]), ...[-1, 1].map(s => [rbox(0.58, 0.18, 0.2, 0.05), '#18b35b', [s * 0.2, 0, 0], [0, 0, s * 0.72], I, 1.28])], 'ingen');
  const treat = build([[starShape[0], '#ffe06a', O, O, [0.2, 0.2, 0.2], 1.6], [starShape[0], '#fff6d0', [0, 0, 0.005], O, [0.12, 0.12, 0.22], 1.8]], 'ingen'), { bears } = worlds.godis.extra;
  return { dome: many(dome, 20, { colour: true }), gold: many(gold, 6), ravine: new Ravine({ side, end, max: 24 }), water: new Mesh(waterShape(12.9, 170), makeWater({ deep: '#ef6a16', light: '#ffae3a', foam: '#fffaf0', flow: 1.3, bank: 6.3, fizz: 0.9 })),
    donut: many(donut, 16, { colour: true, shadow: false }), slice: many(slice, 12, { shadow: false }), straw: many(straw, 12, { shadow: false }), foam: new Mesh(foam, matte), arrow: new Mesh(arrow, matte), treats: new Treats(treat), crowd: [0, 2].map(i => new Crowd(bears[i], 16, 0.28)) };
}

export class Gele extends OwnTrack {
  static warm() { return (kit ??= make()); }
  /* phase: mark = på vägen, studs = i luften mellan två geléer, skum = på väg upp ur läsken */
  phase = 'mark'; n = 0; boost = 0; quick = 6; guide = false; glad = 0;
  shots() { return this.rules.items.length && this.big ? HIGH : FOLLOW; }
  get rush() { return this.big && this.good2 ? 0.25 : 0; }
  get big() { const h = this.rules.hops?.[this.n]; return this.phase === 'studs' && !!h && h[2] > 4; }
  /* Den som inte hoppade på guldgelén tar sig över på en lägre och snabbare studs */
  speed(d) { const v = super.speed(d); return this.big && !this.good2 && this.rules.now - this.rules.hops[this.n][0] > 0.3 ? v * 1.45 : v; }

  build() {
    const k = Gele.warm(), f = this.rules, S = f.speed, X = CONFIG.laneX, at = t => this.at(t), start = f.hops[0][0], from = start + 0.1, to = f.end - 0.12, len = (to - from) * S, treats = [];
    this.pads = f.items.map((i, n) => ({ i, x: X[i.lane], t: i.t, hit: -9, gold: i.kind === 'guld', n, color: COLORS[(n * 2 + i.lane) % 5] })); this.plain = this.pads.filter(q => !q.gold); this.golds = this.pads.filter(q => q.gold);
    lay(k.dome, this.plain.map(q => [q.x, SODA, at(q.t), { color: q.color }])); lay(k.gold, this.golds.map(q => [q.x, SODA, at(q.t)]));
    // Karamellerna ligger i en båge från en gelé till nästa, och visar vart man ska
    f.hops.forEach(([a, b, high], n) => { const x0 = n ? this.pads[n - 1].x : X[player.lane], x1 = this.pads[n]?.x ?? x0, many2 = high > 4 ? 6 : 3; for (let j = 0; j < many2; j++) { const u = (j + 1) / (many2 + 1); treats.push({ t: mix(a, b, u), x: mix(x0, x1, smooth(0.1, 0.8, u)), y: 4 * (high > 4 ? 6.6 : high) * u * (1 - u) + 0.45, high: high > 4 }); } });
    k.treats.lay(this.root, treats, at);
    this.floats = Array.from({ length: Math.ceil(len / 9) }, (_, i) => { const s = i % 2 ? 1 : -1; return { kind: ['donut', 'slice', 'donut', 'straw'][i % 4], x: s * (4.75 + (i * 7 % 3) * 0.3), z: at(from) - 5 - i * 9, i }; });
    for (const name of ['donut', 'slice', 'straw']) { const list = this.floats.filter(q => q.kind === name); list.forEach((q, n) => { q.n = n; }); lay(k[name], list.map((q, n) => [q.x, SODA, q.z, name === 'donut' ? { color: COLORS[n % 5] } : undefined])); }
    k.crowd.forEach((c, j) => c.lay(Array.from({ length: Math.min(16, Math.floor(len / 12)) }, (_, i) => { const s = (i + j) % 2 ? 1 : -1; return [s * (7.3 + (i % 3) * 0.5), 0.35, at(from) - 4 - i * 12 - j * 2.2, s * -P * 0.62, 0.5 + (i % 3) * 0.08]; })));
    this.open(from, to); k.ravine.lay(this.root, at(from), at(to), 6.4); k.water.position.set(0, SODA, (at(from) + at(to)) / 2); k.water.scale.z = (len + 0.6) / 170; k.water.receiveShadow = true; k.foam.visible = false;
    this.root.add(k.dome, k.gold, k.water, k.donut, k.slice, k.straw, k.foam, k.arrow, ...k.crowd.map(c => c.mesh)); burst(player.x, 0.3, 0, 30, env.dust, 6);
  }

  /* ---------- Så går det ---------- */
  hit(i) {
    this.glad = 1; const q = this.pads[i.n]; if (i.kind === 'guld') { this.good2 = true; if (this.phase === 'studs' && this.n === i.n + 1) this.launch(); return; }
    ring(player.x, [q.color, '#ffffff'], 10, 3.6);
  }
  miss(i) { this.chain = 0; if (i.kind !== 'guld') this.plask = i.n; }
  jump() { const f = this.rules; return f.on && !f.over && (this.phase !== 'mark' || this.n > 0 || f.hops[0][0] - f.now < 0.95); }
  /* Ett jättehopp från guldgelén */
  launch() { if (this.up) return; this.up = true; sound.whoosh(); sound.tone(260, { to: 1560, len: 0.6, type: 'sine', vol: 0.24 }); punch(1); shake(0.2); cheer(); ring(player.x, ['#ffd166', '#ffffff'], 24, 7); burst(player.x, 0.4, 0, 34, ['#ffd166', '#ffffff', '#ff8791'], 8); }
  boing(q, p) {
    q.hit = this.rules.now; const up = 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, this.chain ?? 0)] / 12); sound.tone(165 * up, { to: 440 * up, len: 0.24, type: 'sine', vol: 0.32 }); sound.noise(0.1, 0.25, 700); punch(0.22);
    spray({ x: q.x, y: 0.1, z: 0, n: 12, shape: ['prick', 'bubbla'], color: [q.gold ? '#ffd23f' : q.color, '#ffffff'], area: 0.7, speed: [1, 2.6], up: [1.5, 3.4], size: [0.13, 0.05], life: 0.7, gravity: 8, alpha: 0.95 });
  }
  carry(dt, p) {
    const f = this.rules; if (!f.on || f.over) return; const now = f.now, hop = f.hops[this.n]; p.arms = 0.55; p.pose = null; p.tilt = 0; p.mood = undefined;
    if (this.phase === 'mark') { if (this.n === 0 && now >= f.hops[0][0]) { this.phase = 'studs'; this.from = now; sound.jump(); ring(p.x, env.dust, 12, 3); } else return; }
    // Framme: nästa gelé, läsken eller vägen
    if (this.phase === 'studs' && now >= hop[1]) {
      this.n++; this.up = false; if (this.n >= f.hops.length) { this.phase = 'mark'; p.y = 0; p.land = 1; p.big = true; p.airT = -1; sound.land(1); shake(0.3); ring(p.x, env.dust, 26, 6); burst(p.x, 0.2, 0, 26, env.dust, 6); return; }
      const q = this.pads[this.n - 1]; this.from = hop[1]; this.boost = 0; this.trick = Math.floor(Math.random() * 3); if (!q.gold) this.good2 = false;
      if (q.gold || Math.abs(p.x - q.x) < CONFIG.egen.reach + 0.25) { this.boing(q, p); if (q.gold && this.good2) this.launch(); }
    }
    if (this.phase === 'studs' && this.plask === this.n - 1) { this.plask = null; this.phase = 'skum'; this.sunk = now; this.fromY = p.y; sound.noise(0.45, 0.8, 1300); sound.tone(420, { to: 90, len: 0.3, type: 'sine', vol: 0.24 }); this.splash(p.x, 0, 44, 5); }
    const [a, b, high] = f.hops[this.n], big = high > 4; p.airT = -1;
    if (this.phase === 'studs') {
      const t = now - a, first = this.n === 0, press = first ? 0 : PRESS, u = clamp((t - press) / (b - a - press), 0, 1); if (big) this.boost += ((this.good2 ? 1 : 0) - this.boost) * damp(7, dt);
      const top = big ? mix(2.7, 6.6, this.boost) : high; p.y = t < press ? -SINK * Math.sin(P * t / press) : 4 * top * u * (1 - u); p.pose = 'studs'; p.mood = u < 0.3 ? 'skratt' : u < 0.7 ? 'wow' : 'glad';
      p.tuck = this.trick === 1 ? 0.12 : Math.sin(P * u) ** 1.5; if (big && this.good2) { p.tilt = P * 4 * smooth(0.08, 0.88, u); p.tuck = Math.sin(P * u) ** 0.5; if (u > 0.3 && !this.slow) { this.slow = true; slowDown(0.8, 0.5); } } else { this.slow = false; if (this.trick === 2 && u > 0.12 && u < 0.2 && !p.spin && !first) p.spin = 1; }
      return;
    }
    // Nere i läsken, och sedan upp med skummet till nästa gelé
    const t = now - this.sunk, down = 0.2, wait = 0.42; p.pose = 'studs'; p.tuck = 0.3;
    if (t < down) { p.y = mix(this.fromY, BELOW, smooth(0, 1, t / down)); p.mood = 'oj'; return; }
    if (t < wait) { p.y = BELOW + 0.08 * Math.sin(t * 30); p.mood = 'oj'; return; }
    if (!this.fizz) { this.fizz = true; sound.noise(0.8, 0.7, 2800); sound.tone(180, { to: 900, len: 0.5, type: 'sine', vol: 0.22 }); this.splash(p.x, 0, 40, 7); shake(0.2); }
    const u = clamp((now - this.sunk - wait) / (b - this.sunk - wait), 0, 1); p.y = mix(BELOW, 0, u) + 4 * 2.5 * u * (1 - u); p.mood = u < 0.5 ? 'wow' : 'skratt'; p.tuck = 0.2 + 0.6 * Math.sin(P * u);
    if (u >= 1) { this.phase = 'studs'; this.fizz = false; }
  }
  splash(x, z, n, power) {
    spray({ x, y: SODA + 0.15, z, n, shape: ['droppe', 'bubbla', 'prick'], color: ['#fff6e6', '#ffce7a', '#ff9a33'], area: 0.55, speed: [power * 0.2, power * 0.55], up: [power * 0.6, power * 1.3], size: [0.18, 0.08], life: 0.95, gravity: 12, drag: 0.4, alpha: 0.95 }); kit.water.material.ripple(x, z, clamp(power / 5, 0.5, 1.3));
  }

  /* ---------- Bilden ---------- */
  paint(dt) {
    const f = this.rules, k = kit, now = f.now, p = player, time = air.time.value, z0 = this.root.position.z; k.ravine.move(z0); k.treats.take(now, q => Math.abs(p.x - q.x) < 1.15 && this.phase === 'studs' && (!q.high || this.good2)); k.treats.move(time);
    this.glad = Math.max(0.15, this.glad - dt * 0.6); k.crowd.forEach(c => c.move(time, this.big && this.good2 ? 1 : this.glad, z0));
    // Kupolerna trycks ihop under figuren och dallrar efteråt. Guldgelén glider till filen där figuren är.
    const wobble = (m, list) => { list.forEach((q, i) => {
      const t = now - q.hit, press = t < PRESS ? Math.sin(P * t / PRESS) * SINK / -SODA : -Math.sin((t - PRESS) * 17) * Math.exp(-(t - PRESS) * 3.4) * 0.3, idle = 0.022 * Math.sin(time * 3.4 + q.n * 1.7), flat = press + idle; if (z0 + this.at(q.t) > 14) return;
      if (q.gold && q.t - now < 0.8 && q.t - now > 0) q.x += (p.x - q.x) * damp(9, dt);
      put(m, i, q.x, SODA, this.at(q.t), { rz: 0.05 * Math.sin(time * 2.1 + q.n), s: [1 + flat * 0.62, 1 - flat, 1 + flat * 0.62] });
    }); m.instanceMatrix.needsUpdate = true; };
    wobble(k.dome, this.plain); wobble(k.gold, this.golds);
    const goal = this.pads.find(q => q.t > now); k.arrow.visible = !!goal && !goal.gold && !f.over; if (k.arrow.visible) k.arrow.scale.setScalar(1.35), k.arrow.position.set(goal.x, 1.15 + 0.22 * Math.abs(Math.sin(time * 5)), this.at(goal.t));
    for (const q of this.floats) { const y = SODA + (q.kind === 'straw' ? 0 : 0.05 + 0.07 * Math.sin(time * 1.4 + q.i * 2)); put(k[q.kind], q.n, q.x, y, q.z, q.kind === 'straw' ? { ry: q.x > 0 ? P : 0, rz: (q.x > 0 ? 1 : -1) * 0.1 } : { rx: 0.1 * Math.sin(time * 1.1 + q.i), rz: 0.1 * Math.cos(time * 1.3 + q.i), ry: q.i + time * 0.2 }); }
    k.donut.instanceMatrix.needsUpdate = k.slice.instanceMatrix.needsUpdate = k.straw.instanceMatrix.needsUpdate = true;
    // Skumpelaren bär figuren halva vägen och faller sedan ihop
    const lift = this.phase === 'skum' && this.fizz, m = k.foam; if (lift) { this.foamY = Math.max(this.foamY ?? BELOW, p.y); if (p.y < this.foamY - 0.05) this.falling = true; } this.foamAt = (this.falling || !lift ? (this.foamAt ?? BELOW) + (BELOW - 1.2 - (this.foamAt ?? BELOW)) * damp(3.4, dt) : p.y + 0.1);
    if (!lift) { this.falling = false; this.foamY = BELOW; } m.visible = this.foamAt > BELOW - 0.6 && this.foamAt < 20; if (m.visible) { if (lift && !this.falling) this.foamX = p.x; m.position.set(this.foamX ?? 0, this.foamAt, -z0); const s = 1 + 0.06 * Math.sin(time * 23); m.scale.set(s, 1, 2 - s); m.rotation.y = time * 5; }
    if (lift && Math.random() < dt * 40) spray({ x: p.x, y: p.y, z: 0, n: 3, shape: ['bubbla', 'droppe'], color: ['#ffffff', '#ffe2b0'], area: 0.5, speed: [0.5, 2], up: [0, 2], size: [0.2, 0.06], life: 0.8, gravity: 9, alpha: 0.95 });
  }
  stop() { if (kit) { kit.ravine.clear(); this.root.remove(kit.dome, kit.gold, kit.water, kit.donut, kit.slice, kit.straw, kit.foam, kit.arrow, kit.treats.mesh, ...kit.crowd.map(c => c.mesh)); } }
}
