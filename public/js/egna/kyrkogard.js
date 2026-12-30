/* Kyrkogården: halloweenvärldens egen bana. Figuren går vilse bland gravarna med en lykta i handen. Gravarna gapar i två av filerna, händer sträcker sig upp ur jorden
   och nät hänger över vägen. Den som går rakt i en grav förlorar ett hjärta, men högst ett per besök och aldrig det sista. Spökena skrämmer man bort genom att lyfta lyktan. Längs vägen reser sig de döda, och enda vägen ut går genom gapet på en jätteskalle. */
import { CONFIG } from '../config.js';
import { calmMotion, clamp, damp, smooth } from '../util.js';
import { sound } from '../sound.js';
import { air, ball, build, env, matte, Mesh, THREE } from '../world.js';
import { coarse, fade, limb, lump, onto, rbox } from '../former.js';
import { coffin, G, ghost, hand, hash, lantern, skeleton, skull, tomb, zombie } from '../gastar.js';
import { spray } from '../grafik/partiklar.js';
import { shot } from '../grafik/tagning.js';
import { lay, many, put } from '../grafik/mangd.js';
import { popShield } from '../gavor/gavor.js';
import { ring } from '../effekter.js';
import { game, hurt, on, player, punch, shake } from '../spel/lage.js';
import { handAt } from '../avatar.js';
import { OwnTrack } from './bana.js';
import { Props } from './delar.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], EARTH = ['#5b484a', '#8a7f9a', '#453538'], MIST = ['#c9fff4', '#8fe8dc', '#ffffff'];
const WALK = shot(0, 4.9, 2.7, [0, 1.15, -7], { fov: 3, soft: 0.5, lift: 0.5 });
const glowing = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, fog: false });
/* En rund ljusfläck som tonar ut mot kanten */
function halo(r, flat) { const g = new THREE.CircleGeometry(r, 28); if (flat) g.rotateX(-P / 2); g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, ...Array(29 * 3).fill(0)], 3)); return g; }

/* ---------- Formerna byggs en gång ---------- */
let kit = null;
const mark = m => { m.userData.kyrkogard = true; return m; };
function make() {
  // En öppen grav, två meter bred, med uppgrävd jord runt om och en arm som famlar efter kanten
  const rim = Array.from({ length: 18 }, (_, i) => { const a = i / 18 * P * 2, x = Math.cos(a) * 0.98, z = Math.sin(a) * 1.55, h = hash(i); return [lump([[0, 0, 0, 0.2 + 0.08 * h], [0.16, 0.02, 0.05, 0.15]], { k: 0.1, detail: 3, rough: 0.05, freq: 7 }), i % 3 ? '#6b5558' : '#54424a', [x, 0.03 + 0.05 * h, z], [0, i, 0], I, 1.15]; });
  const pit = bony => build([[ball, '#08060c', [0, 0.015, 0], O, [0.95, 0.03, 1.5]], [ball, '#3f8a2c', [0, 0.02, -0.5], O, [0.5, 0.032, 0.6], 1.5], ...rim, ...onto(tomb(bony ? 2 : 0), [0, 0, -1.75], [-0.12, 0, bony ? 0.12 : -0.09], 1.12),
    ...(bony ? onto(skeleton({ few: true, glow: '#8dff4a' }), [0, -0.72, -0.55], [0.3, 0.1, 0], 1.05) : [...onto(hand('#b4d088'), [-0.42, 0, 0.9], [0.5, 0.3, 0.2], 1.35), ...onto(hand('#b4d088'), [0.45, -0.05, 0.6], [0.35, -0.4, -0.25], 1.2)])]);
  // Skallen som är utgången: man springer in mellan tänderna
  const B = fade('#8a7c5c', '#efe6c8', 0, 8), row = (n, w, y, r, h, down) => Array.from({ length: n }, (_, i) => { const q = i / (n - 1) * 2 - 1; return [rbox(r, h * (0.8 + 0.3 * hash(i + n)), r * 0.8, 0.09), '#f4ecd2', [q * w, y + (down ? 0.35 : -0.1) * q * q, 0.55 - 0.5 * q * q], [down ? 0.12 : -0.12, q * -0.4, 0], I, 1.12]; });
  const gate = build([...onto(skull({ jaw: 0 }).slice(0, -8), [0, 8.1, -2.2], [0.16, 0, 0], 4.6), ...[-1, 1].flatMap(a => [[limb([[a * 3.4, 7.4, -1.8], [a * 4.75, 4.6, -0.9], [a * 4.7, 1.8, -0.3], [a * 4.1, -0.3, 0.2]], [0.75, 0.62, 0.6, 0.75], 12), B], [lump([[a * 4.3, 0.1, 0.2, 0.9], [a * 5, 0, 0.6, 0.7]], { k: 0.4, detail: 5, rough: 0.1, freq: 3 }), '#54424a']]), ...row(9, 3.4, 4.6, 0.72, 1.3, true), ...row(11, 3.7, 0.18, 0.6, 0.62, false)], 'mark');
  const flame = glowing('#ffb347', 0.5), pool = glowing('#ff9a3c', 0.3), body = build([...onto(lantern('#ffd23a'), [0, -0.27, 0], O, 0.62), [limb([[-0.06, -0.14, 0], [0, 0.02, 0], [0.06, -0.14, 0]], 0.012, 5), G.iron]]);
  const dead = build(zombie({ shirt: '#6f7fa2' })), bones = build([...onto(coffin({ open: 0.9 }), [0, 0, -0.25], O, 1.05), ...onto(skeleton({ few: true }), [0, 0, 0.1], O, 1.05)]);
  return { pits: [many(pit(false), 24, { shadow: false }), many(pit(true), 24, { shadow: false })], spooks: many(build(onto(ghost({ eye: '#ff3420' }), O, O, 1.35)), 8, { shadow: false }), dead: many(coarse(dead, 0.09), 22), boxes: many(coarse(bones, 0.09), 10), gate: new Mesh(gate, matte),
    grab: mark(new Mesh(build([...onto(hand('#b4d088'), [-0.24, 0, 0.1], [0.25, 0.5, -0.3], 1.7), ...onto(hand('#b4d088'), [0.26, -0.12, -0.05], [0.15, -0.6, 0.35], 1.5)]), matte)), lamp: mark(new Mesh(body, matte)), shine: mark(new Mesh(halo(1, false), flame)), pool: mark(new Mesh(halo(2.6, true), pool)) };
}

export class Kyrkogard extends OwnTrack {
  static warm() { return (kit ??= make()); }
  props = new Props(); grab = 9; bitten = false; light = 0; beat = 0; hold = new THREE.Vector3();
  shots() { return WALK; }

  build() {
    const k = Kyrkogard.warm(), f = this.rules, pits = [[], []]; this.spooks = []; this.dead = [];
    for (const i of f.items) {
      const z = this.at(i.t);
      if (i.kind === 'grav') for (const l of [0, 1, 2]) if (l !== i.lane) pits[(l + i.n) % 2].push([CONFIG.laneX[l], 0, z - 0.4]);
      if (i.kind === 'hander') this.props.add('hander', i.t); if (i.kind === 'nat') this.props.add('spindelnat', i.t);
      if (i.kind === 'spoke') { i.spook = { n: this.spooks.length, gone: 0, x: CONFIG.laneX[1] }; this.spooks.push(i); }
    }
    pits.forEach((list, n) => lay(k.pits[n], list));
    // De döda står på rad längs vägen och reser sig när figuren kommer
    for (let n = 0, t = 1.2; t < f.length - 2; n++, t += 0.8) { const s = n % 2 ? 1 : -1; this.dead.push({ x: s * (4.5 + 1.1 * hash(n)), z: this.at(t) + hash(n + 5), s, h: hash(n + 9), up: 0, box: n % 4 === 2 }); }
    for (const m of [k.dead, k.boxes]) m.count = 0; k.spooks.count = this.spooks.length;
    k.gate.position.set(0, 0, this.at(f.gate) - 0.3); this.root.add(...k.pits, k.spooks, k.dead, k.boxes, k.gate); this.root.parent.add(k.grab, k.lamp, k.shine, k.pool); k.grab.visible = false;
    spray({ x: player.x, y: 0.4, z: 0, n: 26, shape: 'moln', color: env.dust, area: 1.2, speed: [1, 5], up: [0.5, 2], size: [0.6, 1.3], life: 1.1, gravity: 1, alpha: 0.7 });
  }

  /* Är lyktan uppe? Utan kamera lyfts den av sig själv när ett spöke är nära. */
  get raised() { const f = this.rules, g = game, i = f.next; return f.running && (g.byCamera ? g.time - Math.max(...player.handAt) < 0.35 : i?.kind === 'spoke' && i.t - f.now < 0.9); }
  hit(i) {
    if (i.kind === 'spoke') { i.spook.gone = 0.001; const x = i.spook.x; ring(x, MIST, 24, 7); spray({ x, y: 1.6, z: -0.6, n: 34, shape: ['moln', 'blink'], color: MIST, area: 0.7, speed: [2, 7], up: [1, 5], size: [0.5, 0.1], life: 0.9, gravity: -2, glow: true, alpha: 0.8 }); punch(0.4); this.light = 1.6; sound.vocal('i', 720, { to: 190, len: 0.9, vol: 0.24, rough: 0.6, room: 0.7 }); sound.noise(0.7, 0.3, 2600, { type: 'bandpass', room: 0.6 }); }
    if (i.kind === 'grav') { sound.step(); spray({ x: player.x, y: 0.1, z: -0.3, n: 8, shape: ['moln', 'prick'], color: EARTH, area: 0.4, speed: 1.5, up: [0.5, 2], size: [0.2, 0.5], life: 0.6, gravity: 5 }); }
    if (i.kind === 'gap') { sound.whoosh(); punch(0.9); shake(0.4); ring(player.x, ['#ffd23a', '#ffffff'], 30, 8); on.say('Ute!', 1300); }
  }
  miss(i) {
    this.chain = 0;
    if (i.kind === 'grav') return this.fallen();
    player.stumble = 0.6; sound.thud(); if (i.kind !== 'gap') shake(0.35);
    if (i.kind === 'hander' || i.kind === 'nat') spray({ x: player.x, y: i.kind === 'nat' ? 1.5 : 0.3, z: 0, n: 18, shape: ['moln', 'prick'], color: i.kind === 'nat' ? MIST : EARTH, area: 0.5, speed: [1, 4], up: [0.5, 2.5], size: [0.2, 0.5], life: 0.7, gravity: 4, alpha: 0.7 });
    if (i.kind === 'spoke') { i.spook.through = true; sound.vocal('o', 210, { to: 88, len: 0.9, vol: 0.28, rough: 0.8, room: 0.7 }); spray({ x: player.x, y: 1, z: 0, n: 16, shape: 'moln', color: MIST, area: 0.6, speed: 2, up: 1, size: [0.4, 0.9], life: 0.8, gravity: 0, alpha: 0.5 }); }
    if (i.kind === 'gap') { shake(0.4); }
  }
  /* Rakt ned i en grav: figuren snubblar och någon griper tag. Skölden tar smällen, precis som på banan. Svarar med 1 om det kostade ett hjärta. */
  fallen() {
    const g = game, first = !this.bitten; this.grab = 0; player.stumble = 1; shake(0.7); sound.thud(); sound.vocal('a', 150, { to: 70, len: 0.7, vol: 0.26, rough: 0.9, room: 0.6 });
    spray({ x: player.x, y: 0.1, z: 0, n: 26, shape: ['moln', 'prick'], color: EARTH, area: 0.6, speed: [1, 4], up: [1, 4], size: [0.25, 0.6], life: 0.8, gravity: 6 });
    if (!first) return 0; if (g.shield) { this.bitten = true; popShield(); return 0; }
    if (!g.mode.climb || g.hearts < 2) return 0;
    this.bitten = true; hurt(); on.say('Akta gravarna!', 1400); return 1;
  }

  carry(dt, p) {
    const f = this.rules; if (!f.on || f.over) return; const up = this.raised; this.light += ((up ? 1 : 0.3) - this.light) * damp(up ? 12 : 5, dt); p.pose = 'lykta'; p.tuck = clamp((this.light - 0.3) / 0.7, 0, 1); p.arms = 0.5; p.mood = p.duck > 0.4 ? 'fokus' : f.next?.kind === 'spoke' ? 'wow' : 'fokus';
    // Hjärtat slår fortare ju närmare utgången man är
    if (f.running && (this.beat -= dt) <= 0) { this.beat = 1.05 - 0.45 * clamp(f.now / f.length, 0, 1); sound.tone(62, { to: 40, len: 0.13, type: 'sine', vol: 0.3 }); sound.tone(55, { to: 36, len: 0.12, type: 'sine', vol: 0.2, at: 0.16 }); }
  }

  paint(dt) {
    const f = this.rules, k = kit, t = air.time.value, z0 = this.root.position.z, calm = calmMotion.matches; this.props.move(f);
    // Spökena flyger mot spelaren och söker sig till rätt fil
    for (const i of this.spooks) {
      const s = i.spook, away = f.ahead(i.t), m = k.spooks; if (s.gone) s.gone += dt; else if (away < 30 && away > 0) s.x += (player.x - s.x) * damp(3, dt);
      if (away > 5 && !s.moan && away < 22) { s.moan = true; sound.vocal('o', 260, { to: 140, len: 1.3, vol: 0.13, rough: 0.7, room: 0.8 }); }
      const g = s.gone / 0.7, near = 1 - smooth(4, 34, away), y = 0.3 + 0.16 * Math.sin(t * 2.6 + i.n) + 6 * g * g, big = s.gone ? Math.max(0.001, (1 + g) * (1 - g)) : away > 60 || away < -7 ? 0.001 : 0.8 + 0.35 * near;
      put(m, s.n, s.x + (calm ? 0 : 0.5 * Math.sin(t * 1.7 + i.n) * (1 - near)), y, this.at(i.t) - away * 0.25 - 0.7 + (s.gone ? -4 * g : 0), { rx: 0.14 * near - g, ry: s.gone ? g * 7 : 0.12 * Math.sin(t * 1.3 + i.n), rz: 0.08 * Math.sin(t * 2.1 + i.n), s: big });
    }
    k.spooks.instanceMatrix.needsUpdate = true;
    // De döda reser sig och vänder sig efter figuren
    let a = 0, b = 0;
    for (const d of this.dead) {
      const away = -(z0 + d.z); if (away > 46 || away < -5) continue; const was = d.up; d.up = Math.min(1, d.up + (away < 21 ? dt * 1.5 : 0)); const u = smooth(0, 1, d.up), turn = Math.atan2(player.x - d.x, Math.max(1.5, away)), sway = 0.12 * Math.sin(t * 2.3 + d.h * 9);
      if (!was && d.up && !d.box) spray({ x: d.x, y: 0.1, z: -away, n: 7, shape: ['moln', 'prick'], color: EARTH, area: 0.5, speed: 1.4, up: [1, 3], size: [0.25, 0.5], life: 0.7, gravity: 6 });
      if (d.box) put(k.boxes, b++, d.x * 1.1, 0, d.z, { ry: turn * 0.8, rz: 0.03 * Math.sin(t * 9) * (away < 12 ? 1 : 0), s: 1.1 }); else put(k.dead, a++, d.x - d.s * 0.7 * u * (away < 9 ? smooth(9, 2, away) : 0), -1.75 * (1 - u) - 0.05, d.z, { rx: 0.1 + 0.5 * (1 - u), ry: turn, rz: sway, s: 1.12 + 0.12 * d.h });
    }
    k.dead.count = a; k.boxes.count = b; k.dead.instanceMatrix.needsUpdate = k.boxes.instanceMatrix.needsUpdate = true; k.gate.visible = f.ahead(f.gate) > -9;
    // Händerna skjuter upp, håller kvar ett ögonblick och följer sedan med graven bakåt
    const G1 = k.grab, h = this.grab += dt; G1.visible = h < 1.1; if (G1.visible) { if (h < 0.4) G1.position.set(player.x, 0, 0.3); else G1.position.z += f.speed * dt; G1.position.y = -1.2 * (1 - smooth(0, 0.12, h)) - 1.2 * smooth(0.7, 1.1, h); G1.rotation.z = 0.12 * Math.sin(h * 30) * (1 - Math.min(1, h)); }
    // Lyktan hänger i handen och lyser upp vägen
    const on1 = f.on && !f.over, L = this.light * (1 + (calm ? 0 : 0.05 * Math.sin(t * 13) + 0.04 * Math.sin(t * 7.3))); for (const m of [k.lamp, k.shine, k.pool]) m.visible = on1; const { x, y } = this.was ?? player; this.was = { x: player.x, y: player.y }; if (!on1) return;
    handAt('R', this.hold); this.hold.x += player.x - x; this.hold.y += player.y - y;                 // figuren ritas efter banan, så handens plats är en bild gammal
    k.lamp.position.copy(this.hold); k.lamp.rotation.set(0.25 * Math.sin(t * 5.2), 0, 0.2 * Math.sin(t * 4.1)); k.shine.position.set(this.hold.x, this.hold.y - 0.17, this.hold.z + 0.12); k.shine.scale.setScalar(0.45 + 1.35 * L); k.pool.position.set(player.x, 0.035, -0.6); k.pool.scale.setScalar(0.6 + 0.9 * L);
  }
  stop() { this.props.clear(); const k = kit; if (k) { this.root.remove(...k.pits, k.spooks, k.dead, k.boxes, k.gate); for (const m of [k.grab, k.lamp, k.shine, k.pool]) m.removeFromParent(); } }
}
