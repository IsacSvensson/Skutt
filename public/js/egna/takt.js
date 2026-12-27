/* Taktbanan: musikvärldens egen bana. Ljuset släcks, och när det tänds är gatan en scen med lysande golv och publik på båda sidor.
   Den lysande stigen är melodin i en gammal visa: varje platta är två toner, och den som står rätt spelar dem. Fraserna slutar med ett hopp
   på en trumma eller en hand mot diskokulan. Sist kommer ett trumsolo. Det enda som låter av sig självt är en lätt takt. */
import { CONFIG } from '../config.js';
import { clamp, damp, mix, smooth } from '../util.js';
import { sound } from '../sound.js';
import { air, bild, borrow, build, burst, box, camera, cyl, matte, Mesh, Group, THREE, worlds } from '../world.js';
import { rbox, spin, turned } from '../former.js';
import { handAt } from '../avatar.js';
import { amp, mirrorBall, note, notePair, vinyl } from '../musik.js';
import { starShape } from '../krafter.js';
import { makeBeam, makeMatte } from '../grafik/yta.js';
import { spray } from '../grafik/partiklar.js';
import { shot } from '../grafik/tagning.js';
import { ring } from '../effekter.js';
import { addScore, cheer, on, player, punch, shake } from '../spel/lage.js';
import { OwnTrack } from './bana.js';
import { SONGS } from './regler.js';
import { lay, many, put, roll } from '../grafik/mangd.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], INK = '#1d1a33', STEEL = '#c6cedb', GOLD = '#ffcf3f', PINK = '#ff5fa8', CYAN = '#4fd8ff', WHITE = '#fffdf6';
/* Varje ton har sin färg, som på ett klockspel för barn */
const TONE = { '-5': '#2fd0c4', 0: '#ff4a5c', 2: '#ff8f2e', 4: '#ffd23f', 5: '#7ddb4a', 7: '#2fd0c4', 9: '#9a7cff' }, LANES = ['#3f8cff', '#b06bff', PINK];
/* PIT = golvet där publiken står, LAG = sekunder som allt ljud väntar, så att varje slag kan planeras på sekunden. EQ, FANS och LIGHTS = antal ljudstaplar, publik och mobillampor. */
const PIT = -2.3, LAG = 0.05, OUT = 0.34, EQ = 2 * 46, FANS = 34, LIGHTS = 150, LONG = 84;
const FOLLOW = shot(0, 7.1, 4.5, [0, 0.55, -7.6], { fov: 5, soft: 0.45, lift: 0.2, follow: 0.3 }), SOLO = shot(-2.78, 5.1, 1.75, [0, 1.05, 0], { fov: 3, soft: 0.5, follow: 1 }), LIGHT = [-0.35, 0.86, 0.42];
const aim = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), shade = new THREE.Color(), white = new THREE.Color('#ffffff'), hash = (i, k = 1) => { const q = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return q - Math.floor(q); };

/* Golvet: mörkt glas i rutor. Rutorna tänds i takt, linjerna lyser i filens färg och en våg rullar bort från figuren på varje slag. */
function stageFloor() {
  const uniforms = { uStep: { value: 3 }, uFrom: { value: 0 }, uBeat: { value: 0 }, uHit: { value: new THREE.Vector3() }, uA: { value: new THREE.Color(LANES[0]) }, uB: { value: new THREE.Color(LANES[1]) }, uC: { value: new THREE.Color(LANES[2]) } };
  const m = makeMatte({ vertexColors: false, gloss: 0.6, paint: { key: 'scen', flat: true, uniforms, pars: 'uniform float uStep, uFrom, uBeat; uniform vec3 uHit, uA, uB, uC;', fragment: `{
    vec2 g = vec2((vFlat.x + 3.6) / 2.4, (vFlat.y - uWay - uFrom) / uStep), c = floor(g), f = fract(g); float far = max(0., -vFlat.y), soft = 1. + far * .05;
    vec3 hue = c.x < 1. ? uA : c.x < 2. ? uB : uC; float hit = c.x < 1. ? uHit.x : c.x < 2. ? uHit.y : uHit.z, inside = step(abs(vFlat.x), 3.6);
    float line = max(smoothstep(.5 - .028 * soft, .5, abs(f.x - .5)), smoothstep(.5 - .02 * soft, .5, abs(f.y - .5))), wave = pow(1. - fract(uBeat - far / (uStep * 4.)), 2.5);
    float h = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453), lit = step(.66, fract(h * 7.3 + floor(uBeat) * .37)) * wave * smoothstep(60., 20., far) * inside;
    vec3 col = mix(vec3(.05, .035, .16), hue * .42, .1 + .5 * lit); col = mix(col, hue, inside * line * (.35 + .5 * wave)); col += hue * hit * .55 * smoothstep(26., 0., far) * inside;
    diffuseColor.rgb = col; glowing = max(glowing, inside * max(line * (.12 + .4 * wave), hit * .16)); shine = .75; }` } });
  return Object.assign(m, { u: uniforms });
}

let kit = null;
function make() {
  const { fans, gate, ball: big } = worlds.musik.extra, form = p => build(p, 'ingen'), hoop = new THREE.TorusGeometry(1, 0.05, 6, 28).rotateX(P / 2);
  // Riggen upprepas var tjugofjärde meter: scenkanten med lister av ljus, en ljusport med diskokula och torn av högtalare i publiken
  const rig = new Group(), D = 24, edge = form([...[-1, 1].flatMap(s => [[rbox(0.42, 0.7, D, 0.08), '#2b2750', [s * 4.02, -0.36, 0]], [box, s < 0 ? CYAN : PINK, [s * 4.02, 0.02, 0], O, [0.2, 0.08, D], 1.9], [box, '#4b43a0', [s * 4.24, -0.36, 0], O, [0.03, 0.1, D], 1.7], ...Array.from({ length: 12 }, (_, i) => [box, INK, [s * 4.02, -1.5, -11 + i * 2], O, [0.16, 1.7, 0.16]])])]);
  const tower = (x, turn) => [0, 1, 2].map(i => [amp(3.1, 2, i % 2 ? '#c42848' : '#33305a', i % 2 ? '#ffe8c0' : '#d8c08a', 2, 1.4), [x, PIT + i * 2.02, 0], [0, turn, 0]]).flatMap(([parts, at, r]) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1)); return [[build(parts), at, r, m]]; });
  const towers = [-1, 1].flatMap(s => tower(s * 13.4, -s * 0.75)); const stacks = [];
  for (let k = -4; k <= 2; k++) {
    const e = new Mesh(edge, matte), a = new Mesh(gate(), matte), b = new Mesh(big(), matte); e.position.z = k * D; e.receiveShadow = true; a.position.set(0, PIT, k * D + 9); a.scale.set(1.08, 1.12, 1); b.position.set(0, 7.1, k * D + 9); rig.add(e, a, b); (rig.userData.balls ??= []).push(b);
    for (const [geo, at, r] of towers) { const m = new Mesh(geo, matte); m.position.set(at[0], at[1], k * D - 3); m.rotation.set(...r); m.userData.k = k; rig.add(m); stacks.push(m); }
  }
  const floor = new Mesh(new THREE.PlaneGeometry(7.7, 150, 2, 40).rotateX(-P / 2), stageFloor()); floor.position.z = -45; floor.receiveShadow = true;
  const pit = new Mesh(new THREE.PlaneGeometry(130, 190, 16, 40).rotateX(-P / 2), makeMatte({ vertexColors: false, color: '#241c4e' })); pit.position.set(0, PIT, -50);
  // Plattan, noterna, trumman i golvet och diskokulan
  const plate = form([[rbox(2.1, 0.08, 0.99, 0.03), '#cfcbe8', [0, 0.02, 0], O, I, 1.18], ...[-1, 1].map(s => [box, '#ffffff', [s * 1.06, 0.03, 0], O, [0.09, 0.1, 0.99], 1.6]), ...[-1, 1].map(s => [box, '#ffffff', [0, 0.03, s * 0.485], O, [2.2, 0.1, 0.022], 1.6])]);
  const drum = form([[cyl, '#c42848', [0, 0.14, 0], O, [1.02, 0.28, 1.02]], ...spin(10, (a, i) => [[rbox(0.12, 0.26, 0.05, 0.02), i % 2 ? GOLD : WHITE, [Math.cos(a) * 1.02, 0.14, Math.sin(a) * 1.02], [0, P / 2 - a, 0], I, 1.2]]), [hoop, STEEL, [0, 0.29, 0], O, [1.03, 1, 1.03], 1.2], [hoop, STEEL, [0, 0.03, 0], O, [1.03, 1, 1.03]], [cyl, WHITE, [0, 0.285, 0], O, [0.97, 0.03, 0.97], 1.5], [starShape[0], GOLD, [0, 0.31, 0.02], [-P / 2, 0, 0], [0.62, 0.62, 0.2], 1.9],
    ...[0, 1].flatMap(j => [-1, 1].map(s => [rbox(0.62, 0.16, 0.1, 0.04), GOLD, [s * 0.2, 1.5 + j * 0.42, 0], [0, 0, s * -0.7], I, 1.9]))]);
  const globe = form([...mirrorBall(0.6, 9), [cyl, STEEL, [0, 0.68, 0], O, [0.12, 0.16, 0.12], 1.2], [cyl, STEEL, [0, 3.7, 0], O, [0.02, 6, 0.02]]]);
  // Trummorna i solot svävar framför figuren
  const tom = c => form([[cyl, c, [0, -0.18, 0], O, [0.36, 0.34, 0.36]], ...spin(6, a => [[rbox(0.06, 0.3, 0.04, 0.015), STEEL, [Math.cos(a) * 0.37, -0.18, Math.sin(a) * 0.37], [0, P / 2 - a, 0], I, 1.15]]), [hoop, STEEL, O, O, [0.38, 0.6, 0.38], 1.2], [hoop, STEEL, [0, -0.35, 0], O, [0.38, 0.6, 0.38]], [cyl, WHITE, [0, 0.005, 0], O, [0.35, 0.02, 0.35], 1.15]]), cymbal = form([[turned([[0.55, 0], [0.5, 0.03], [0.14, 0.07], [0.1, 0.12], [0.001, 0.13]], { sides: 28 }), GOLD, O, O, I, 1.25], [turned([[0.53, -0.012], [0.001, 0.05]], { sides: 28 }), '#d99a1c']]);
  const stick = form([[turned([[0.001, 0.6], [0.05, 0.57], [0.062, 0.52], [0.05, 0.47], [0.024, 0.43], [0.036, -0.12], [0.001, -0.14]], { sides: 9 }), '#ffe2a6', O, O, I, 1.2]]), sticks = [0, 1].map(() => { const m = new Mesh(stick, matte); m.castShadow = true; return m; });
  const kitset = new Group(); kitset.add(...[['#ff4a5c', -0.62, 0.86, 0.5], ['#ffb02e', -0.24, 0.98, 0.72], ['#2fb8ff', 0.24, 0.98, 0.72], ['#9a5cff', 0.62, 0.86, 0.5]].map(([c, x, y, z]) => { const m = new Mesh(tom(c), matte); m.position.set(x, y, -z); m.rotation.x = 0.35; m.userData.y = y; m.castShadow = true; return m; }), ...[-1, 1].map(s => { const m = new Mesh(cymbal, matte); m.position.set(s * 1.15, 1.42, -0.55); m.rotation.set(0.3, 0, -s * 0.2); m.userData.y = 1.42; return m; }));
  const cone = new THREE.CylinderGeometry(0.14, 1.7, 12, 14, 1, true).translate(0, -6, 0), beams = Array.from({ length: 8 }, (_, i) => { const m = new Mesh(cone, makeBeam([CYAN, PINK, GOLD, '#b99cff'][i % 4], 0.5)); m.renderOrder = 4; return m; }), spot = new Mesh(new THREE.CylinderGeometry(0.2, 1.5, 9, 18, 1, true).translate(0, 4.5, 0), makeBeam('#fff1c8', 0.34)); spot.renderOrder = 4;
  return { rig, D, stacks, floor, pit, beams, spot, kitset, sticks, plate: many(plate, 26, { colour: true, shadow: false }), one: many(form(note('#ffffff', 1.7)), 26, { colour: true }), two: many(form(notePair('#ffffff', 1.7)), 26, { colour: true }), drum: many(drum, 12), globe: many(globe, 12, { shadow: false }),
    bars: many(form([[rbox(0.34, 1, 0.34, 0.05), '#ffffff', [0, 0.5, 0], O, I, 1.7]]), EQ, { colour: true, shadow: false }), fans: fans.map(g => many(g, FANS, { shadow: false })), lights: many(form([[box, '#ffffff', O, O, [0.09, 0.15, 0.03], 2]]), LIGHTS, { shadow: false }), discs: [['#ff4a5c', INK], [GOLD, '#c22a4a'], ['#2fd0c4', INK]].map(([a, b]) => many(form(vinyl(a, b)), 4, { shadow: false })) };
}

export class Takt extends OwnTrack {
  static warm() { return (kit ??= make()); }
  /* dark = scenen är uppbyggd, tick = nästa slag i takten, glad = hur glad publiken är, flash = ljuset i de tre filerna, beatL och beatR = armarnas slag i solot */
  quiet = true; guide = false; quick = 12; dark = false; clock = 0; tick = -4; glad = 0.3; flash = new THREE.Vector3(); hits = 0; armL = 0; armR = 0; mood = 0; last = -9;
  get view() { const f = this.rules, v = !this.dark ? null : f.over ? super.view : f.on ? (this.solo ? SOLO : FOLLOW) : null; return v && this.snap > 0 ? { ...v, soft: 0.02 } : v; }
  get solo() { const f = this.rules; return !!f.solo && f.now > f.solo[0] - 0.5; }
  get running() { return this.rules.soloing; }
  get beats() { const f = this.rules; return (f.now - (f.start ?? 0)) / (f.beat ?? 1); }
  cue() { const f = this.rules; if (f.soloing) return { id: 'solo', cue: 'spring', text: 'Trumma!', left: clamp((f.solo[1] - f.now) / (f.solo[1] - f.solo[0]), 0, 1), now: true, quiet: true }; return super.cue(); }

  build() {
    const k = Takt.warm(), f = this.rules, S = f.speed, X = CONFIG.laneX, at = t => this.at(t); this.root.visible = false; this.snap = 0; this.lit = 0;
    this.steps = f.items.map((i, n) => { const next = f.items[n + 1]?.t ?? i.t + f.beat * 2, first = Array.isArray(i.notes[0]) ? i.notes[0][0] : i.notes[0], last = Array.isArray(i.notes[1]) ? i.notes[1][0] : i.notes[1]; return { i, n, x: X[i.lane], a: at(i.t - f.beat * 0.28), b: at(next - f.beat * 0.36), color: TONE[first], hit: -9, first, last }; });
    lay(k.plate, this.steps.map(q => [q.x, 0, (q.a + q.b) / 2, { s: [1, 1, q.a - q.b], color: q.color }]));
    // Noterna svävar i midjehöjd: en för varje ton
    const ones = [], twos = []; for (const q of this.steps) { if (q.i.need !== 'fil') continue; [q.i.notes[0], q.i.notes[1]].forEach((n, j) => { const pair = Array.isArray(n), list = pair ? twos : ones; list.push({ q, t: q.i.t + j * f.beat, x: q.x, color: TONE[pair ? n[0] : n], id: list.length }); }); }
    this.ones = ones.slice(0, 26); this.twos = twos.slice(0, 26); for (const [m, list] of [[k.one, this.ones], [k.two, this.twos]]) lay(m, list.map(o => [o.x, 1.1, at(o.t), { color: o.color }]));
    this.drums = this.steps.filter(q => q.i.need === 'hopp'); this.globes = this.steps.filter(q => q.i.need === 'hand'); k.drum.count = this.drums.length; k.globe.count = this.globes.length;
    k.floor.material.u.uStep.value = S * f.beat; for (let i = 0; i < EQ; i++) put(k.bars, i, 0, -99, 0, { color: '#' + new THREE.Color().setHSL((i >> 1) / 23 % 1, 0.95, 0.62).getHexString() }); k.bars.count = EQ; k.fans.forEach(m => { m.count = FANS; }); k.lights.count = LIGHTS; k.discs.forEach(m => { m.count = 4; });
    this.stage = new Group(); this.stage.add(k.rig, k.floor, k.pit, ...k.beams, k.spot, k.kitset, ...k.sticks, k.bars, ...k.fans, k.lights, ...k.discs); this.stage.visible = false; this.root.parent.add(this.stage); this.root.add(k.plate, k.one, k.two, k.drum, k.globe); k.kitset.visible = false; this.struck = [k.kitset.children[1], k.kitset.children[2]];
  }
  glimmer() { spray({ x: player.x, y: 0.2, z: 0.1, n: 9, shape: ['not', 'stjarna'], color: [WHITE, GOLD, this.tint ?? PINK], area: 0.95, speed: [0.6, 1.8], up: [2.4, 4.4], size: [0.34, 0.1], life: 0.75, gravity: 5, spin: 3 }); }

  /* ---------- Musiken ---------- */
  /* Spelar en ton, eller två snabba, om at sekunder */
  play(n, at, pan) { const beat = this.rules.beat; if (n === null) return; (Array.isArray(n) ? n : [n]).forEach((q, j, list) => sound.bell(q, { at: at + j * beat / 2, len: list.length > 1 ? 0.7 : 1.25, pan })); }
  /* Takten: fyra slag med trumpinnarna, sedan bastrumma, handklapp och cymbal. Varje slag planeras en stund i förväg så att det alltid kommer rätt. */
  rhythm() {
    const f = this.rules; for (; f.start + this.tick * f.beat < f.now + 0.12; this.tick++) {
      const n = this.tick, at = Math.max(0, f.start + n * f.beat - f.now + LAG), end = (f.solo[1] - f.start) / f.beat; if (n > end + 0.5) continue;
      if (n < 0) { sound.tone(2100, { at, len: 0.05, vol: 0.2, type: 'square' }); continue; }
      const step = f.items[n >> 1]; n % 2 ? sound.clap(at) : sound.kick(at); sound.hat(at + f.beat / 2); if (!(n % 2) && step) sound.bass(SONGS[f.song].bass[step.n], at, f.beat * 1.7); if (n % 2 === 0) punch(0.1);
    }
  }
  hit(i) {
    const f = this.rules, q = this.steps[i.n], pan = (i.lane - 1) * 0.35, at = Math.max(0, i.t - f.now + LAG); q.hit = this.clock; this.glad = 1; this.tint = q.color; this.flash.setComponent(player.lane, 1);
    this.play(i.notes[0], at, pan); this.play(i.notes[1], at + f.beat, pan);
    if (i.need === 'hopp') { sound.tom(0, at); sound.tom(1, at); punch(0.7); shake(0.15); ring(player.x, [GOLD, WHITE, PINK], 24, 7); this.wave = 1; }
    if (i.need === 'hand') { sound.crashCymbal(at); punch(0.4); this.shine(player.x, 2.6); this.wave = 1; }
  }
  miss(i) { this.chain = 0; this.glad *= 0.4; this.steps[i.n].lost = true; }
  /* Diskokulan kastar ljus åt alla håll */
  shine(x, y) { spray({ x, y, z: 0, n: 34, shape: ['blink', 'prick'], color: [CYAN, PINK, GOLD, '#b99cff', WHITE], area: 0.5, speed: [2, 8], up: [-3, 6], size: [0.3, 0.05], life: 0.9, gravity: 2, drag: 1, spin: 5, glow: true }); }
  /* Ett slag i solot: trummorna turas om, och armarna med dem */
  run() {
    if (!this.rules.drum()) return false; const n = this.hits++, k = [0, 1, 2, 3, 1, 2, 4, 5][n % 8], right = n % 2; right ? (this.armR = 1) : (this.armL = 1); this.glad = 1; addScore(1); const m = kit.kitset.children[k]; m.userData.hit = this.clock; this.struck[right] = m;
    k > 3 ? sound.crashCymbal() : sound.tom(k); punch(0.12); spray({ x: player.x + m.position.x, y: m.userData.y + 0.1, z: m.position.z, n: 9, shape: ['stjarna', 'not'], color: [GOLD, PINK, CYAN, WHITE], area: 0.25, speed: [0.8, 3], up: [2.5, 5], size: [0.3, 0.1], life: 0.8, gravity: 7, spin: 4 }); this.tell('steg'); return true;
  }

  carry(dt, p) {
    const f = this.rules; this.clock += dt; if (!f.on || f.over || !f.start) return; p.arms = 0.15; p.pose = null; p.mood = undefined; this.rhythm();
    if (!this.solo) return; if (!this.began && f.soloing) { this.began = true; on.say('Trumsolo!', 1500); this.tell('spring'); } if (!f.soloing && this.began && !this.ended) { this.ended = true; this.finale(); }
    this.armL += (0 - this.armL) * damp(13, dt); this.armR += (0 - this.armR) * damp(13, dt); p.pose = 'trumma'; p.tuck = this.armL; p.swing = this.armR; p.arms = 0.35; p.mood = 'skratt';
  }
  /* Slutackordet och fyrverkeriet */
  finale() { [0, 4, 7, 12].forEach((n, j) => sound.bell(n, { at: j * 0.03, len: 2.2, vol: 0.2, pan: j * 0.3 - 0.45 })); sound.kick(); sound.crashCymbal(); sound.bass(0, 0, 1.6); punch(1); shake(0.3); cheer(); this.glad = this.wave = 1; for (const s of [-1, 1]) burst(player.x + s * 2.4, 0.4, -0.6, 40, [GOLD, PINK, CYAN, WHITE], 9); }

  /* ---------- Bilden ---------- */
  light(up) { this.dark = up; this.snap = 0.14; borrow(up ? LIGHT : null); this.root.visible = this.stage.visible = up; }
  paint(dt) {
    const f = this.rules, k = kit, p = player, t = this.time = (this.time ?? 0) + dt; this.snap -= dt;
    if (!this.dark) { bild.dim(1 - smooth(0, OUT, t)); if (t < OUT) return; this.light(true); this.lit = t; }
    const since = t - this.lit; if (since < 0.5) bild.dim(smooth(0.12, 0.5, since)); if (f.over && f.t > CONFIG.egen.outro - OUT) bild.dim(1 - smooth(CONFIG.egen.outro - OUT, CONFIG.egen.outro - 0.05, f.t));
    const z0 = this.root.position.z, bt = f.over ? (this.free = (this.free ?? this.beats) + dt / f.beat) : this.beats, frac = bt - Math.floor(bt), env = Math.exp(-3.2 * frac), show = f.over || this.solo, back = show ? 52 : 11, u = k.floor.material.u; this.glad += ((show ? 1 : 0.35) - this.glad) * damp(0.8, dt); this.wave = Math.max(0, (this.wave ?? 0) - dt * 1.3);
    this.flash.multiplyScalar(Math.exp(-4 * dt)); u.uBeat.value = bt; u.uHit.value.copy(this.flash); u.uFrom.value = z0 - air.way.value + this.at(f.start ?? 0); k.rig.position.z = roll(z0, k.D, k.D); k.floor.position.z = show ? 15 : -45; k.pit.position.z = show ? 0 : -50;
    // Plattorna sjunker ned och blixtrar till när de spelas. De som missades slocknar.
    this.steps.forEach((q, i) => { const s = this.clock - q.hit, on1 = s < 9 ? Math.exp(-5 * s) : 0, z = (q.a + q.b) / 2; if (z0 + z > 24 && !show) return; put(k.plate, i, q.x, 0.02 - (s < 9 ? 0.05 * (1 - on1) : 0), z, { s: [1 + 0.06 * on1, 1 + 2 * on1, q.a - q.b], color: '#' + shade.set(q.color).lerp(white, on1 * 0.22).multiplyScalar(q.lost ? 0.22 : s < 9 ? 0.72 + 0.28 * on1 : 0.82 + 0.18 * env).getHexString() }); }); k.plate.instanceMatrix.needsUpdate = true;
    for (const [m, list] of [[k.one, this.ones], [k.two, this.twos]]) { list.forEach((o, i) => { const past = f.now - o.t, got = o.q.i.hit === true && past > -0.06; if (past > 1.2) { if (!o.off) put(m, i, 0, -99, 0); o.off = true; return; } put(m, i, o.x, got ? 1.7 + 1.9 * (1 - (1 - Math.min(1, past * 1.6)) ** 2) : 1.12 + 0.1 * Math.sin(t * 4 + o.t * 3), got ? -z0 - 0.35 : this.at(o.t), { ry: 0.5 * Math.sin(t * 2.4 + i) + (got ? past * 9 : 0), s: got ? Math.max(0.001, 0.85 * Math.min(1, 2.2 - past * 3)) : o.q.lost ? Math.max(0.001, 0.9 - Math.max(0, past) * 1.5) : 1 + 0.12 * env }); }); m.instanceMatrix.needsUpdate = true; }
    // Trumman i golvet och diskokulan glider till filen där figuren är
    const slide = q => { const left = q.i.t - f.now; if (left > 0 && left < 0.9) q.x += (p.x - q.x) * damp(9, dt); return this.clock - q.hit; };
    this.drums.forEach((q, i) => { const s = slide(q), b = s < 9 ? -0.5 * Math.sin(s * 26) * Math.exp(-s * 5) : 0.06 * env; put(k.drum, i, q.x, 0.05, this.at(q.i.t), { s: [1 + 0.1 * env, 1 + b, 1 + 0.1 * env] }); }); k.drum.instanceMatrix.needsUpdate = true;
    this.globes.forEach((q, i) => { const s = slide(q), swing = s < 9 ? 0.5 * Math.sin(s * 7) * Math.exp(-s * 1.4) : 0; put(k.globe, i, q.x, 2.95, this.at(q.i.t), { ry: t * (s < 2 ? 12 : 1.4), rz: swing, s: 1 + 0.08 * env }); }); k.globe.instanceMatrix.needsUpdate = true;
    // Ljudstaplarna, publiken och mobillamporna ligger på rullband
    const tick = Math.floor(bt); for (let i = 0; i < EQ; i++) { const n = i >> 1, z = roll(z0 - n * 1.6, 73.6, back), high = 0.18 + (0.35 + 1.25 * hash(n % 12 + tick * 3.1, 2)) * env * (0.55 + 0.6 * this.glad); put(k.bars, i, i % 2 ? 4.5 : -4.5, -0.1, z, { s: [1, high, 1] }); } k.bars.instanceMatrix.needsUpdate = true;
    k.fans.forEach((m, j) => { for (let i = 0; i < FANS; i++) { const id = i * 5 + j, row = id % 7, side = id % 2 ? 1 : -1, z = roll(z0 - id * LONG / (FANS * 5) * 3.03, LONG, back), jump = Math.abs(Math.sin(P * (bt + (row % 2) * 0.5))) ** 1.5 * (0.16 + 0.75 * this.glad) + this.wave * Math.max(0, Math.sin(t * 9 - Math.abs(z) * 0.4)) * 0.6; put(m, i, side * (5.6 + row * 1.12 + 0.35 * hash(id, 3)), PIT + 0.1 + row * 0.16 + jump, z, { ry: (side > 0 ? -1.25 : 1.25) + 0.3 * Math.sin(t * 2 + id), rz: 0.1 * Math.sin(P * bt + id), s: 1.02 + 0.25 * hash(id, 5) }); } m.instanceMatrix.needsUpdate = true; });
    for (let i = 0; i < LIGHTS; i++) { const side = i % 2 ? 1 : -1, x = side * (14.5 + 26 * hash(i, 7)); put(k.lights, i, x + 0.3 * Math.sin(P * bt * 0.5 + i), PIT + 1.6 + 1.6 * hash(i, 8) + Math.abs(x) * 0.04 + 0.12 * Math.sin(P * bt + i), roll(z0 - i * 0.61, 90, back), { rz: 0.4 * Math.sin(P * bt * 0.5 + i * 0.3) }); } k.lights.instanceMatrix.needsUpdate = true;
    k.discs.forEach((m, j) => { for (let i = 0; i < 4; i++) { const id = i * 3 + j, side = id % 2 ? 1 : -1; put(m, i, side * (9 + 7 * hash(id, 12)), 6.5 + 6 * hash(id, 13) + 0.4 * Math.sin(t + id), roll(z0 * 0.8 - id * 8, 96, back + 6), { rx: -0.25, ry: side * -0.5 + 0.3 * Math.sin(t * 0.7 + id), rz: t * 1.6, s: 1.5 + 1.3 * hash(id, 14) }); } m.instanceMatrix.needsUpdate = true; });
    for (const m of k.stacks) { const q = 1 + 0.045 * env * (0.6 + this.glad); m.scale.set(q, q, q); } for (const b of k.rig.userData.balls) { b.rotation.y = t * 0.8; b.scale.setScalar(show ? 1 : Math.max(0.001, smooth(-9, -15, b.position.z + k.rig.position.z - camera.position.z))); }
    // Strålkastarna sveper i takt, och en följer figuren
    k.beams.forEach((m, i) => { const s = i % 2 ? 1 : -1, z = roll(z0 - (i >> 1) * 24 + 9, 96, back > 20 ? 40 : 6); m.position.set(s * 4.4, 8.4, z); m.rotation.set(0.45 * Math.sin(P * bt * 0.25 + i * 1.9) - 0.15, 0, s * (0.15 + 0.6 * Math.sin(P * bt * 0.25 + i * 0.8))); m.material.uniforms.uOpacity.value = 0.22 + 0.3 * env * this.glad; });
    k.spot.position.set(p.x, 0, 0); k.spot.material.uniforms.uOpacity.value = show ? 0.5 : 0.26;
    // Trummorna i solot
    const set = k.kitset; set.visible = this.solo && !f.over; if (set.visible) { set.position.set(p.x, 0.04 * Math.sin(t * 3), 0); const inn = smooth(0, 0.45, f.now - f.solo[0] + 0.5); for (const m of set.children) { const s = this.clock - (m.userData.hit ?? -9), b = Math.exp(-7 * s); m.position.y = mix(m.userData.y - 2, m.userData.y, inn) - 0.1 * b * Math.cos(s * 30); m.scale.setScalar(inn * (1 + 0.16 * b)); } }
    // Trumpinnarna pekar mot trumman som handen slår på
    k.sticks.forEach((m, i) => { m.visible = set.visible; if (!set.visible) return; const low = i ? this.armR : this.armL, to = this.struck[i].position; handAt(i ? 'R' : 'L', m.position); aim.set(p.x + to.x, to.y + 0.1, to.z).sub(m.position).normalize(); aim.y += 1.5 * (1 - low); m.quaternion.setFromUnitVectors(UP, aim.normalize()); });
    if (show && (this.fire = (this.fire ?? 0) - dt) < 0 && (this.ended || f.over)) { this.fire = 0.24; spray({ x: -9 + 18 * Math.random(), y: 5 + 3.5 * Math.random(), z: 8 + 9 * Math.random(), n: 30, shape: ['prick', 'blink'], color: [[GOLD, WHITE], [PINK, '#ffd0e6'], [CYAN, WHITE], ['#b99cff', PINK]][Math.floor(Math.random() * 4)], area: 0.1, speed: [2, 6], up: [-4, 5], size: [0.34, 0.06], life: 1.1, gravity: 2.4, drag: 1.3, glow: true }); }
  }
  stop() { if (this.dark) this.light(false); this.stage?.removeFromParent(); if (kit) this.root.remove(kit.plate, kit.one, kit.two, kit.drum, kit.globe); }
}
