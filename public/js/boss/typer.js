/* Bossarnas personligheter: hur var och en kommer, springer, tar sats, skrattar och förlorar.
   Varje funktion skriver en hållning i p (se figur.js) utifrån läget c. Lederna sitter på fjädrar, så här står bara vart kroppen är på väg.
     intro = entrén, run = mellan anfallen, tell = satsen till varje anfall, rage = efter ett förlorat hjärta, daze = yr, laugh och grumble = när spelaren krockar eller klarar sig,
     fear = när den stora bollen växer, beaten = efter fullträffen, voice = rösten.
   Inget blinkar fler än tre gånger i sekunden, så att det är tryggt för alla ögon. */
import { clamp, mix, smooth } from '../util.js';
import { sound } from '../sound.js';
import { burst, env, setWeather } from '../world.js';
import { spray } from '../grafik/partiklar.js';
import { confetti, ring } from '../effekter.js';
import { headAt } from '../avatar.js';
import { punch, shake } from '../spel/lage.js';

const P = Math.PI, { sin, cos, abs, max, min } = Math;
const set = (a, x, y = 0, z = 0, w = 0) => { a[0] = x; a[1] = y; a[2] = z; a[3] = w; };
/* Båda armarna lika: framåt, utåt, armbågens böjning, underarmen inåt */
const arms = (p, x, y, z, w) => { set(p.L, x, y, z, w); set(p.R, x, y, z, w); };
const legs = (p, x, y) => { set(p.legL, x, y); set(p.legR, x, y); };
const face = (p, gap, brow, lid = 1) => { p.gap = gap; p.brow = brow; p.lid = lid; };
/* Ett hopp som landar när s = 0. long = sekunder i luften. */
const leap = (s, long, high) => { const k = clamp(1 + s / long, 0, 1); return s < 0 ? 4 * high * k * (1 - k) : 0; };
/* Håller för öronen */
const cover = p => { p.L[0] = p.R[0] = 1.9; p.L[1] = p.R[1] = 0.95; p.L[2] = p.R[2] = 2; p.L[3] = p.R[3] = 0.75; };
/* Marken skakar, dammet yr och en ring sprider sig dit bossen slog */
const slam = (c, k = 0.55, colors = env.dust) => { shake(k); ring(c.at.x, colors, 26, 9, c.at.z + 1.6); burst(c.at.x, 0.3, c.at.z + 1.8, 26, colors, 9); };
const side = c => (c.aim > c.at.x + 0.2 ? ['R', 'L', 1] : c.aim < c.at.x - 0.2 ? ['L', 'R', -1] : c.a?.prefer ? ['R', 'L', 1] : ['L', 'R', -1]);

const SNOW = ['#ffffff', '#dcecf8'], CANDY = ['#ff5fa8', '#ffe04f', '#58d68a', '#4fc0f5', '#a987ff'], FIRE = ['#ff9420', '#ff3b1f', '#ffe45a'], COLD = ['#59c8ff', '#2f5dff', '#ffffff'];

export const TYPES = {
  /* ---------- Frostjätten: sömnig, tung och förkyld ---------- */
  vinter: {
    size: 1.4, stiff: 0.8,
    voice: {
      vral(at = 0) { sound.vocal('o', 118, { to: 74, len: 1, vol: 0.42, rough: 0.7, at }); sound.noise(0.9, 0.3, 700, { at }); }, skratt() { [0, 0.2, 0.4, 0.6].forEach((q, i) => sound.vocal('o', 150 - i * 9, { to: 118, len: 0.16, vol: 0.4, at: q })); },
      aj() { sound.vocal('u', 175, { to: 130, len: 0.16, vol: 0.28 }); }, gasp() { sound.vocal('a', 190, { to: 92, len: 1, vol: 0.28 }); },
      nysning(at = 0) { [0, 0.24, 0.5].forEach((q, i) => sound.vocal('a', 190 + i * 45, { to: 250 + i * 60, len: 0.18, vol: 0.26, at: at + q })); sound.noise(0.5, 0.6, 3800, { at: at + 0.82, type: 'bandpass', room: 0.4 }); sound.vocal('i', 330, { to: 120, len: 0.3, vol: 0.24, at: at + 0.82 }); },
    },
    /* Rullar ned från himlen som en snöboll, gäspar, får syn på spelaren och ryter */
    intro(p, c) {
      const t = c.t, out = 1.2;
      if (t < out) { const f = min(1, t / 0.62), r = 2.9, j = t > 0.62 ? smooth(0.62, out, t) : 0; p.show = false; c.ball(0.16 * j * sin(t * 42), r + 24 * (1 - f * f) + 0.5 * abs(sin(min(1, max(0, t - 0.62) / 0.3) * P)), c.at.z, r * (1 + 0.05 * j * sin(t * 50)), t < 0.62 ? t * 9 : 5.6); if (c.hit(0.62)) { slam(c, 0.9); sound.thud(); sound.land(1); } return; }
      if (c.hit(out)) { for (let i = 0; i < 4; i++) burst(c.at.x, 1 + i * 1.4, c.at.z + 1, 30, SNOW, 11); shake(0.5); sound.smash(); c.b.squash = 0.4; }
      const q = t - out;
      if (q < 0.85) { const k = smooth(0.05, 0.4, q); arms(p, 2.75 * k, 0.75, 0.9 - 0.5 * k); set(p.waist, -0.22 * k, 0, 0.08 * sin(q * 9)); set(p.head, -0.42 * k, 0, 0.12); face(p, 0.95 * k, 0.7, 0.02); if (c.hit(out + 0.1)) this.voice.gasp(); }
      else if (q < 1.1) { arms(p, 0.3, 0.45, 0.5); set(p.head, 0.1); face(p, 0.12, 1, 1.2); }
      else { roar(p, c, q - 1.1); if (c.hit(out + 1.12)) { this.voice.vral(); shake(0.6); } if (c.dt && q < 1.75) c.breathe({ n: 2, shape: ['flinga', 'moln'], color: SNOW, speed: 1.5, dir: [0, -1.4, 13], size: [0.3, 1], life: 0.9, gravity: 0, alpha: 0.8, spin: 3 }); }
    },
    run(p, c) { const a = c.time * 7.2, s = sin(a); set(p.waist, 0.12, 0.13 * s, 0.13 * s); set(p.head, -0.05, 0.4 * c.gaze, -0.12 * s); set(p.L, 0.4 * s, 0.42 + 0.14 * s, 0.45); set(p.R, -0.4 * s, 0.42 - 0.14 * s, 0.45); set(p.legL, -0.5 * s, 0.1); set(p.legR, 0.5 * s, 0.1); p.y = 0.2 * abs(s); face(p, 0, -0.55, 0.78); },
    tell: {
      snovall(p, c) { const s = c.s; p.y = leap(s, 0.6, 1.7); if (s < -0.1) { arms(p, 2.7, 0.6, 0.5); set(p.waist, -0.2); legs(p, 0.8, 0.2); face(p, 0.6, 0.4); } else { p.snap = 2.6; arms(p, 0.8, 0.8, 0.3); set(p.waist, 0.5); legs(p, 0, 0.32); p.squash = 0.3 * (1 - smooth(0, 0.35, s)); face(p, 0.2, -1); } if (c.bang(0)) { slam(c); sound.land(1); sound.noise(0.7, 0.45, 500); } },
      isvind(p, c) { const s = c.s; if (s < -0.06) { const k = smooth(-0.75, -0.15, s); p.puff = k; arms(p, -0.5, 0.8, 0.7); set(p.waist, -0.34 * k); set(p.head, -0.4 * k); face(p, 0.34, 0.5); if (c.bang(-0.7)) sound.noise(0.5, 0.3, 900, { type: 'bandpass' }); } else { p.snap = 2; arms(p, -0.7, 0.55, 0.2); set(p.waist, 0.42); set(p.head, 0.12, 0.35 * sin(s * 14)); face(p, 0.85, -1, 0.7); if (c.dt) c.breathe({ n: 3, shape: ['flinga', 'moln', 'moln'], color: ['#ffffff', '#c8ecff'], speed: 1.6, dir: [0, -5, 15], size: [0.3, 1.3], life: 0.7, gravity: 0, alpha: 0.75, spin: 3 }); } if (c.bang(-0.05)) { sound.noise(0.95, 0.7, 1500, { type: 'bandpass', room: 0.3 }); sound.tone(700, { to: 260, len: 0.8, type: 'sine', vol: 0.1 }); } },
      isvag(p, c) { const s = c.s, [n, o, q] = side(c), both = c.a.wide > 1; if (s < -0.08) { set(p[n], 3, 0.25, 0.2); set(p[o], both ? 3 : -0.2, 0.35, both ? 0.2 : 0.9); set(p.waist, -0.15, both ? 0 : -q * 0.4, -q * 0.1); face(p, 0.3, -0.5); } else { p.snap = 2.8; set(p[n], 0.7, both ? 0.35 : -0.05, 0.05); set(p[o], both ? 0.7 : 0.2, both ? 0.35 : 0.7, both ? 0.05 : 0.6); set(p.waist, 0.62, both ? 0 : q * 0.3); set(p.head, -0.2); face(p, 0.5, -1); } if (c.bang(0)) { shake(0.4); burst(c.aim, 0.2, c.at.z + 2, 24, SNOW, 7); for (let i = 0; i < 5; i++) sound.noise(0.07, 0.4, 4200 - i * 420, { at: i * 0.07, type: 'highpass' }); sound.tone(1900, { to: 700, len: 0.5, type: 'sine', vol: 0.12, room: 0.5 }); } },
      istapp(p, c) { const s = c.s, k = sin(s * 42); arms(p, 2.9, 0.42 + 0.07 * k, 0.3); set(p.waist, -0.24); set(p.head, -0.5, 0, 0.04 * k); p.y = 0.12 * abs(k); face(p, 1, -0.8); if (c.bang(-0.6)) TYPES.vinter.voice.vral(); if (c.bang(-0.25)) shake(0.45); if (c.dt && Math.random() < 0.5) spray({ x: c.at.x, y: 13, z: c.at.z + 3, n: 1, shape: 'flinga', color: SNOW, area: 6, speed: 0.5, up: -9, size: [0.4, 0.3], life: 0.9, gravity: 5, spin: 4 }); },
    },
    /* A … a … ATJO! */
    rage(p, c) { const t = c.t, n = floorTo(t, 0.24, 3), go = t > 0.82; if (!go) { set(p.waist, -0.1 - 0.12 * n); set(p.head, -0.18 - 0.2 * n); arms(p, 0.4 + 0.3 * n, 0.5, 1.4, 0.6); face(p, 0.35 + 0.2 * n, 0.9, 0.12); } else { p.snap = 3; set(p.waist, 0.6); set(p.head, 0.4); arms(p, -0.6, 0.9, 0.2); face(p, 1, -0.4, 0.03); p.squash = 0.12; } if (c.hit(0.02)) this.voice.nysning(); if (c.hit(0.84)) { shake(0.7); punch(0.3); if (c.phase > 1) setWeather('snostorm'); c.breathe({ n: 60, shape: ['flinga', 'moln', 'moln'], color: SNOW, speed: [1, 5], dir: [0, -3, 15], size: [0.4, 1.7], life: 0.9, gravity: 1, alpha: 0.85, spin: 3 }); } },
    laugh(p, c) { chuckle(p, c, 15); if (c.f.mood.new) { c.f.mood.new = false; this.voice.skratt(); } }, grumble(p, c) { this.run(p, c); set(p.head, 0.1, 0.35 * sin(c.time * 13)); face(p, 0, -1); },
    /* Nyser sönder sig själv, och ut ur snömolnet kliver en liten snögubbe som vinkar */
    beaten(p, c) {
      const t = c.t; if (t < 0.35) return knock(p, t); if (c.hit(0.36)) this.voice.nysning(); const q = t - 0.35;
      if (q < 0.84) { const n = floorTo(q, 0.24, 3); set(p.waist, -0.12 - 0.13 * n); set(p.head, -0.2 - 0.2 * n); arms(p, 0.8 + 0.4 * n, 0.5, 1.2, 0.5); face(p, 0.5 + 0.2 * n, 1, 0.1); p.puff = 0.5 + 0.4 * n; p.stretch = 1 + 0.03 * n; return; }
      p.show = false; if (c.hit(1.2)) { for (let i = 0; i < 6; i++) burst(c.at.x, 0.8 + i * 1.3, c.at.z + 0.6, 36, [...SNOW, '#ffffff'], 13); shake(0.9); sound.smash(); } friend(c, t - 1.2);
    },
  },

  /* ---------- Gorillakungen: stolt, högljudd och skrytsam ---------- */
  djungel: {
    size: 1.38, stiff: 1.05,
    voice: {
      vral(at = 0) { ['u', 'u', 'a', 'a'].forEach((m, i) => sound.vocal(m, [205, 225, 320, 345][i], { to: [180, 200, 250, 260][i], len: 0.17, vol: 0.4, rough: 0.35, at: at + i * 0.2 })); }, skratt() { [0, 0.15, 0.3, 0.45, 0.6].forEach((q, i) => sound.vocal('a', 330 - i * 14, { to: 270, len: 0.12, vol: 0.38, at: q })); },
      aj() { sound.vocal('u', 300, { to: 200, len: 0.14, vol: 0.28 }); }, trum(at = 0, n = 6) { for (let i = 0; i < n; i++) sound.tom(i % 2, at + i * 0.13); },
    },
    /* Landar som en superhjälte, reser sig och slår sig för bröstet */
    intro(p, c) {
      const t = c.t, f = min(1, t / 0.55); p.y = 26 * (1 - f * f); if (t < 0.55) { arms(p, 2.4, 0.9, 0.3); legs(p, 0.3, 0.2); face(p, 0.8, -0.6); return; }
      if (c.hit(0.55)) { slam(c, 1); sound.thud(); sound.land(1); c.b.squash = 0.45; spray({ x: 0, y: 11, z: c.at.z + 3, n: 40, shape: 'lov', color: ['#6cc24a', '#a6dd5a', '#3f9a3c'], area: 7, speed: 1, up: -1, size: [0.34, 0.3], life: 2.6, gravity: 1.6, drag: 1, spin: 5 }); }
      if (t < 1.05) { p.snap = 1.8; set(p.waist, 0.85); set(p.head, 0.35); set(p.R, 0.75, 0.05, 0.1); set(p.L, -1.2, 0.7, 0.3); set(p.legL, 1.1, 0.1); set(p.legR, -0.5, 0.35); face(p, 0, -1); }
      else if (t < 2.35) { const q = t - 1.05; chest(p, c, q); if (c.hit(1.15)) { this.voice.vral(); this.voice.vral(0.85); this.voice.trum(0.02, 9); } }
      else { set(p.R, 1.55, -0.12, 0.05); set(p.L, 0.1, 0.55, 1.6, 0.7); set(p.waist, 0.16, -0.25); set(p.head, 0.05, 0.2, 0.1); face(p, 0.5, -1); }
    },
    run(p, c) { const a = c.time * 9.5, s = sin(a); set(p.waist, 0.34 + 0.05 * cos(a * 2), 0.1 * s, 0.07 * s); set(p.head, -0.3, 0.4 * c.gaze, 0.05 * s); set(p.L, 0.5 + 0.5 * s, 0.5, 0.35, 0.1); set(p.R, 0.5 - 0.5 * s, 0.5, 0.35, 0.1); set(p.legL, -0.62 * s, 0.14); set(p.legR, 0.62 * s, 0.14); p.y = 0.3 * abs(s); face(p, 0, -0.7); },
    tell: {
      markslag(p, c) { const s = c.s; p.y = leap(s, 0.55, 2); if (s < -0.1) { arms(p, 3, -0.08, 0.5, 0.2); set(p.waist, -0.28); set(p.head, -0.1); legs(p, 0.7, 0.2); face(p, 0.8, -0.7); } else { p.snap = 3; arms(p, 1, -0.1, 0, 0.1); set(p.waist, 0.82); set(p.head, -0.5); legs(p, -0.1, 0.36); p.squash = 0.24 * (1 - smooth(0, 0.35, s)); face(p, 0.35, -1); } if (c.bang(0)) { slam(c, 0.6); sound.tom(0); sound.thud(); } if (c.bang(-0.5)) sound.vocal('u', 180, { to: 260, len: 0.3, vol: 0.3 }); },
      palmsvep(p, c) { const s = c.s; if (s < -0.1) { set(p.waist, -0.05, -1, -0.12); set(p.L, 1.45, -0.2, 0.5, 0.2); set(p.R, 1.3, 0.9, 0.3); set(p.head, 0, 0.8); face(p, 0.2, -1); } else { p.snap = 2.4; set(p.waist, 0.16, 0.95, 0.14); set(p.L, 1.5, 0.95, 0.1); set(p.R, 1.4, -0.35, 0.4, 0.2); set(p.head, 0, -0.6); face(p, 0.9, -1); } if (c.bang(-0.12)) { sound.whoosh(); sound.vocal('a', 260, { to: 170, len: 0.35, vol: 0.4, rough: 0.5 }); } },
      kokosboll(p, c) { const s = c.s, [n, o, q] = side(c); if (s < -0.12) { set(p[n], -1.3, 0.35, 0.1); set(p[o], 0.9, 0.4, 0.4); if (c.a.wide > 1) set(p[o], -1.3, 0.35, 0.1); set(p.waist, 0.3, c.a.wide > 1 ? 0 : -q * 0.45); face(p, 0, -0.8); } else { p.snap = 2.4; set(p[n], 1.9, 0.05, 0.1); set(p[o], c.a.wide > 1 ? 1.9 : -0.5, 0.2, 0.2); set(p.waist, 0.62, c.a.wide > 1 ? 0 : q * 0.3); set(p.head, -0.3); face(p, 0.7, -0.6); } if (c.bang(0)) { sound.toss(); sound.thud(); sound.vocal('u', 230, { to: 300, len: 0.2, vol: 0.34 }); } },
    },
    rage(p, c) { chest(p, c, c.t); if (c.hit(0.05)) { this.voice.vral(); this.voice.trum(0.02, 7); } if (c.hit(0.5)) { shake(0.4); spray({ x: 0, y: 12, z: c.at.z + 6, n: 24, shape: 'lov', color: ['#6cc24a', '#a6dd5a'], area: 8, speed: 1, up: -1, size: [0.34, 0.3], life: 2.4, gravity: 1.8, drag: 1, spin: 5 }); } },
    /* Kronan glider ned över ögonen */
    daze(p, c) { set(p.loose, -0.62, 0.34, 0.12 * sin(c.time * 2.6), 0.18); },
    laugh(p, c) { const k = abs(sin(c.time * 13)); set(p.waist, -0.12, 0, 0.05 * sin(c.time * 13)); arms(p, 1.3, 0.75 - 0.75 * k, 0.6, 0.5 * k); face(p, 0.85, 0.5, 0.45); p.y = 0.2 * k; if (c.f.mood.new) { c.f.mood.new = false; this.voice.skratt(); } }, grumble(p, c) { this.run(p, c); p.y = 0.5 * abs(sin(c.time * 13)); arms(p, 0.3, 0.4, 1.3, 0.2); face(p, 0.45, -1); if (c.f.mood.new) { c.f.mood.new = false; sound.vocal('u', 210, { to: 170, len: 0.2, vol: 0.26, rough: 0.5 }); } },
    /* Ramlar baklänges. Kronan flyger genom luften och landar på spelarens huvud, och kungen applåderar. */
    beaten(p, c) {
      const t = c.t, b = c.b, k = b.trophy;
      if (c.hit(0.02) || (t > 0 && b.loose.visible && t < 0.3)) { b.loose.visible = false; k.visible = true; k.userData.from = [c.at.x, c.at.y + 9.2, c.at.z]; }
      if (k.visible) { const u = clamp(t / 1.55, 0, 1), to = headAt(c.mouth, k.quaternion), f = k.userData.from, e = u * u * (3 - 2 * u); k.position.set(mix(f[0], to.x, e), mix(f[1], to.y, e) + 8 * u * (1 - u), mix(f[2], to.z, e)); k.scale.setScalar(mix(1.38, 0.6, e)); if (u < 1) k.rotation.set(u * P * 6, u * 5, 0); if (c.hit(1.55)) { sound.find(); punch(0.5); spray({ x: to.x, y: to.y + 0.3, z: to.z, n: 14, shape: ['stjarna', 'blink'], color: ['#ffce2e', '#ffb300', '#ffe08a'], area: 0.2, speed: [1.5, 4], up: [0.5, 2.5], size: [0.26, 0.1], life: 0.8, gravity: 3, spin: 4 }); } }
      if (t < 0.3) return knock(p, t); const q = t - 0.3, fall = min(1, q / 0.35);
      if (t < 2.5) { p.snap = 1.6; p.y = -1.5 * p.stretch * fall * fall + 1.2 * sin(fall * P); set(p.waist, -0.16 * fall); legs(p, 1.45 * fall, 0.4); arms(p, 0.5, 0.6, 0.5); face(p, 0.6, 1, 1.2); if (c.hit(0.65)) { slam(c, 0.8); sound.thud(); c.b.squash = 0.34; } if (t > 1.6) { const clap = abs(sin(t * 11)); arms(p, 1.35, 0.6 - 0.62 * clap, 0.7, 0.55 * clap); face(p, 0.7, 0.6, 0.5); if (c.hit(1.65)) this.voice.skratt(); } return; }
      const u = t - 2.5, up = u > 0.2; p.y = -1.5 + 38 * max(0, u - 0.2) ** 1.5; p.squash = up ? -0.2 : 0.22; set(p.R, up ? 2.9 : 0.9, 0.2, 0.1); set(p.L, 0.4, 0.4, 0.4); legs(p, up ? 0.4 : 1.45, up ? 0.1 : 0.4); face(p, 0.6, 0.6); if (c.hit(2.7)) { burst(c.at.x, 0.4, c.at.z, 30, env.dust, 9); sound.whoosh(); } if (u > 0.95) p.show = false;
    },
  },

  /* ---------- Geléjätten: fnissig, studsig och krymper för varje hjärta ---------- */
  godis: {
    size: 1.5, stiff: 0.62, shrink: 0.17,
    voice: {
      vral(at = 0) { sound.vocal('a', 300, { to: 520, len: 0.4, vol: 0.28, at }); sound.tone(180, { to: 90, len: 0.5, vol: 0.2, type: 'sine', at: at + 0.35 }); }, skratt(k = 1) { [0, 0.11, 0.22, 0.33, 0.44, 0.55].forEach((q, i) => sound.vocal('i', (620 - i * 38) * k, { to: 500 * k, len: 0.085, vol: 0.55, at: q })); },
      aj() { sound.vocal('i', 640, { to: 430, len: 0.13, vol: 0.6 }); }, boing(k = 1, at = 0) { sound.tone(130 * k, { to: 330 * k, len: 0.2, type: 'sine', vol: 0.36, at }); sound.tone(330 * k, { to: 200 * k, len: 0.18, type: 'sine', vol: 0.2, at: at + 0.18 }); },
    },
    size0(c) { return 1 - this.shrink * c.phase; },
    /* En liten klick studsar in och växer för varje studs */
    intro(p, c) {
      const t = c.t, B = [0, 0.42, 0.88, 1.38, 1.95], G = [0.24, 0.24, 0.46, 0.74, 1], i = B.findLastIndex(x => t >= x), last = i === 4, k = last ? 1 : (t - B[i]) / (B[i + 1] - B[i]);
      p.stretch = last ? 1 : G[i]; p.y = last ? 0 : i === 0 ? 20 * (1 - k * k) : 4 * [0, 2.4, 3.4, 4.6][i] * k * (1 - k); p.squash = last ? 0 : -0.16 * sin(k * P); arms(p, 1.2 + sin(t * 9), 0.9, 0.3); legs(p, 0.4, 0.2); face(p, 0.6, 0.8);
      for (let j = 1; j < 5; j++) if (c.hit(B[j])) { c.b.squash = 0.5; c.b.sv = 3; this.voice.boing(1.9 - j * 0.3); shake(0.15 * j); burst(c.at.x, 0.3, c.at.z + 1, 8 + j * 6, [...env.dust, ...CANDY], 4 + j * 1.5); }
      if (last) { const q = t - 1.95; arms(p, 0.9, 0.9, 1.7, 0.5); set(p.waist, 0.05, 0, 0.12 * sin(q * 16)); set(p.head, 0.05, 0, 0.16 * sin(q * 16 + 1)); face(p, 0.75, 0.7, 0.5); if (c.hit(2.2)) { this.voice.skratt(); } }
    },
    run(p, c) { const a = c.time * (5 + c.phase * 0.9), h = abs(sin(a)), v = h < 0.32 ? 1 - h / 0.32 : 0; p.stretch = this.size0(c); p.y = (0.75 + 0.3 * c.phase) * h; p.squash = 0.26 * v - 0.13 * (1 - v) * h; set(p.waist, 0.08, 0, 0.1 * sin(a)); set(p.head, 0, 0.4 * c.gaze, -0.1 * sin(a)); arms(p, 0.5 + 0.9 * h, 0.7 + 0.4 * h, 0.5); legs(p, 0.2 * h, 0.12); face(p, 0.2, -0.2); },
    tell: {
      gelevag(p, c) { const s = c.s; p.stretch = TYPES.godis.size0(c); p.y = leap(s, 0.66, 3); if (s < -0.05) { p.squash = -0.2; arms(p, 2.4, 1.1, 0.2); legs(p, 0.3, 0.5); face(p, 0.7, 0.6); } else { p.snap = 2; p.squash = 0.52 * (1 - smooth(0.05, 0.4, s)); set(p.waist, 0.2); arms(p, 0.7, 1.4, 0.2); legs(p, 0.6, 0.5); face(p, 0.2, -0.7, 0.5); } if (c.bang(0)) { slam(c, 0.5, [...env.dust, ...CANDY]); TYPES.godis.voice.boing(0.7); sound.noise(0.25, 0.5, 700); } },
      surband(p, c) { const s = c.s; p.stretch = TYPES.godis.size0(c); p.turn = P * 2 * smooth(-0.62, 0.02, s); arms(p, 1.4, 1.35, 0.05); p.squash = -0.08; p.y = 0.5 * sin(clamp((s + 0.62) / 0.6, 0, 1) * P); face(p, 0.8, 0.3); if (s >= 0) { arms(p, 1.5, 0.6, 0); face(p, 0.9, -0.5); } if (c.bang(-0.5)) { sound.tone(320, { to: 980, len: 0.5, type: 'sine', vol: 0.2 }); sound.noise(0.5, 0.35, 2600, { type: 'bandpass' }); } if (c.bang(0)) sound.tone(980, { to: 420, len: 0.4, vol: 0.16 }); },
      minigele(p, c) { const s = c.s; p.stretch = TYPES.godis.size0(c); if (s < -0.06) { p.squash = 0.1 + 0.1 * sin(s * 38); p.puff = smooth(-0.7, -0.1, s); set(p.waist, -0.25); set(p.head, -0.2); arms(p, 0.7, 0.5, 1.8, 0.9); face(p, 0, 0.4, 0.3); } else { p.snap = 2; set(p.waist, 0.4); set(p.head, 0.05); arms(p, -0.5, 0.9, 0.3); p.squash = -0.1; face(p, 1, 0.2); } if (c.bang(-0.02)) { TYPES.godis.voice.boing(1.8); if (c.a.wide > 1) TYPES.godis.voice.boing(2.2, 0.1); c.breathe({ n: 14, shape: ['droppe', 'strossel'], color: CANDY, speed: [1, 4], dir: [0, 0, 5], size: [0.2, 0.1], life: 0.7, gravity: 8, spin: 6 }); } },
    },
    rage(p, c) { const t = c.t, k = smooth(0, 0.35, t), was = 1 - this.shrink * max(0, c.phase - 1); p.stretch = mix(was, this.size0(c), smooth(0.25, 0.6, t)); p.squash = 0.3 * sin(t * 16) * (1 - smooth(0.4, 1.1, t)); arms(p, 1 + k, 1, 0.4); set(p.head, -0.1, 0, 0.2 * sin(t * 14)); face(p, 0.8, 1, 1.2); if (c.hit(0.25)) { sound.tone(700, { to: 210, len: 0.45, type: 'sine', vol: 0.24 }); burst(c.at.x, 4, c.at.z + 1.5, 30, CANDY, 9); } if (c.hit(0.65)) this.voice.skratt(1 + 0.18 * c.phase); },
    daze(p, c) { p.stretch = this.size0(c); p.squash = 0.12 * sin(c.time * 7); },
    laugh(p, c) { chuckle(p, c, 20); p.stretch = this.size0(c); p.squash = 0.1 * sin(c.time * 24); if (c.f.mood.new) { c.f.mood.new = false; this.voice.skratt(1 + 0.18 * c.phase); } }, grumble(p, c) { this.run(p, c); p.puff = 0.5; face(p, 0, -1); }, fear(p, c) { p.stretch = this.size0(c); p.squash = 0.06 * sin(c.time * 30); },
    /* Luften går ur den: far omkring som en ballong och landar som en liten, fnissande geléklick */
    beaten(p, c) {
      const t = c.t, from = 1 - this.shrink * 2; p.stretch = from; if (t < 0.4) return knock(p, t); const u = clamp((t - 0.4) / 1.5, 0, 1);
      if (u < 1) { const a = u * P * 5, r = 3.6 * sin(u * P); p.stretch = mix(from, 0.2, smooth(0, 1, u)); p.x = r * sin(a); p.y = 1.5 + 3.6 * sin(u * P) + 1.4 * sin(a * 1.3); p.z = r * 0.7 * cos(a) - r * 0.7; p.roll = a * 1.6; p.turn = 0.8 * sin(a); arms(p, 1.5, 1.2, 0.2); legs(p, 0.5, 0.4); face(p, 0.7, 1, 1.2); if (c.hit(0.42)) { sound.tone(880, { to: 150, len: 1.5, type: 'sawtooth', vol: 0.1 }); sound.noise(1.5, 0.4, 1500, { type: 'bandpass' }); } if (c.dt) spray({ x: c.at.x, y: c.at.y + 1, z: c.at.z, n: 2, shape: ['droppe', 'strossel', 'blink'], color: CANDY, speed: 1.6, size: [0.26, 0.08], life: 0.8, gravity: 4, spin: 5 }); return; }
      const q = t - 1.9, h = abs(sin(q * 7.5)), v = h < 0.3 ? 1 - h / 0.3 : 0; p.stretch = 0.2; p.x = 0; p.z = 7.2 * smooth(0, 0.7, q); p.y = 0.9 * h; p.squash = 0.3 * v; arms(p, 2.4, 0.8, 0.3); face(p, 0.8, 0.8, 0.6); if (c.hit(1.92)) { this.voice.boing(2.6); } if (c.hit(2.3)) this.voice.skratt(1.7);
    },
  },

  /* ---------- Vulkanosaurien: högljudd slutboss från ett tv-spel ---------- */
  spel: {
    size: 1.36, stiff: 1.15,
    voice: {
      vral(at = 0) { sound.vocal('a', 150, { to: 58, len: 1.05, vol: 0.5, rough: 0.9, at }); sound.tone(110, { to: 41, len: 0.9, type: 'square', vol: 0.13, at }); }, skratt() { [0, 0.13, 0.26, 0.39, 0.52].forEach((q, i) => sound.tone([330, 294, 262, 247, 220][i], { len: 0.1, type: 'square', vol: 0.36, at: q })); },
      aj() { sound.tone(520, { to: 260, len: 0.17, type: 'square', vol: 0.42 }); }, eld() { sound.noise(0.8, 0.7, 900, { room: 0.2 }); sound.tone(70, { to: 130, len: 0.7, type: 'sawtooth', vol: 0.14 }); },
    },
    /* Marken skakar, och så hoppar den upp ur ett hål av lava */
    intro(p, c) {
      const t = c.t; if (t < 0.85) { p.show = false; if (c.hit(0.02)) sound.rumble(1); if (c.dt && Math.random() < 0.7) { shake(0.32); spray({ x: c.at.x, y: 0.2, z: c.at.z, n: 2, shape: ['ruta', 'ruta', 'moln'], color: [...FIRE, '#6a5464'], area: 1.6, speed: 0.6, up: [4, 9], size: [0.42, 0.12], life: 0.9, gravity: 12 }); } return; }
      const f = clamp((t - 0.85) / 0.75, 0, 1); p.y = f < 1 ? mix(-9, 0, f) + 4 * 5.4 * f * (1 - f) : 0; if (c.hit(0.86)) { sound.whoosh(); spray({ x: c.at.x, y: 0.4, z: c.at.z, n: 46, shape: ['ruta', 'ruta', 'moln'], color: [...FIRE, '#6a5464'], area: 1.4, speed: [1, 5], up: [6, 13], size: [0.5, 0.15], life: 1.2, gravity: 15, spin: 4 }); }
      if (f < 1) { arms(p, 2.6, 0.8, 0.3); legs(p, 0.7, 0.2); face(p, 0.8, -1); return; } if (c.hit(1.6)) { slam(c, 1); sound.thud(); sound.land(1); c.b.squash = 0.42; }
      if (t < 1.9) { arms(p, 0.5, 0.9, 0.5); legs(p, 0, 0.3); set(p.waist, 0.4); face(p, 0, -1); } else { roar(p, c, t - 1.9); if (c.hit(1.92)) { this.voice.vral(); shake(0.7); } erupt(p, c, 0.8); }
    },
    run(p, c) { const a = c.time * 8.6, s = sin(a); set(p.waist, 0.2 + 0.05 * cos(a * 2), 0.2 * s, 0.05 * s); set(p.head, -0.12 + 0.1 * cos(a * 2), 0.4 * c.gaze - 0.12 * s); set(p.L, 0.75 + 0.2 * s, 0.25, 1.5, 0.15); set(p.R, 0.75 - 0.2 * s, 0.25, 1.5, 0.15); set(p.legL, -0.66 * s, 0.1); set(p.legR, 0.66 * s, 0.1); p.y = 0.22 * abs(s); face(p, 0.12, -0.8); erupt(p, c, 0.05 + 0.12 * c.phase); },
    tell: {
      eldvag(p, c) { fire(p, c, 0.42, FIRE, -7); }, eldsvep(p, c) { fire(p, c, 0.02, COLD, -1.5); if (c.s >= -0.05) p.head[1] = 0.55 * sin(c.s * 13); },
      meteorit(p, c) { const s = c.s, k = sin(s * 40); arms(p, 1.9, 0.9, 1.2, -0.2); set(p.waist, -0.3, 0, 0.03 * k); set(p.head, -0.6); p.y = 0.12 * abs(k); face(p, 1, -1); if (c.bang(-0.6)) TYPES.spel.voice.vral(); if (c.bang(-0.4)) { shake(0.5); sound.rumble(0.8); } erupt(p, c, 1); },
      /* Rullar ihop sig, spinner loss och kommer tillbaka från himlen när den har rullat förbi */
      sauriboll(p, c) { const s = c.s; if (s < 0) { const k = smooth(-0.75, -0.3, s); p.snap = 1.6; set(p.waist, 1.15 * k); set(p.head, 0.9 * k); arms(p, 1.1, 0.1, 2.1, 0.6); legs(p, 1.2 * k, 0.1); p.flip = s > -0.42 ? (s + 0.42) ** 2 * 70 : 0; p.y = 0.8 * k; p.stretch = 1 - 0.3 * smooth(-0.3, 0, s); face(p, 0, -1, 0.5); if (c.bang(-0.42)) { sound.tone(120, { to: 720, len: 0.42, type: 'sawtooth', vol: 0.12 }); sound.noise(0.45, 0.4, 1800); } if (c.dt) spray({ x: c.at.x, y: 0.2, z: c.at.z - 1, n: 1, shape: ['ruta', 'moln'], color: [...FIRE, '#cbb8a0'], area: 0.8, speed: 1, up: [1, 4], size: [0.3, 0.2], life: 0.6, gravity: 4 }); } else p.show = false; if (c.bang(0)) { sound.whoosh(); shake(0.4); } },
    },
    /* Faller ned igen. t = sekunder tills den står på marken. */
    back(p, c, t) { const k = clamp(1 - t / 0.55, 0, 1); p.show = t < 0.55; p.y = 24 * (1 - k * k); arms(p, 2.4, 1, 0.3); legs(p, 0.4, 0.3); face(p, 0.8, -1); },
    rage(p, c) { roar(p, c, c.t); erupt(p, c, 0.6 + 0.3 * c.phase); if (c.hit(0.04)) { this.voice.vral(); shake(0.6); if (c.phase > 1) setWeather('aska'); } },
    daze(p, c) { if (c.dt && Math.random() < 0.12) erupt(p, c, 1); },
    laugh(p, c) { chuckle(p, c, 17); if (c.f.mood.new) { c.f.mood.new = false; this.voice.skratt(); } }, grumble(p, c) { this.run(p, c); set(p.head, -0.05, 0.3 * sin(c.time * 14)); face(p, 0.5, -1); erupt(p, c, 0.5); },
    /* Klassikern: hoppar upp, slår runt och faller rakt ned genom banan, medan mynten sprutar */
    beaten(p, c) {
      const t = c.t; if (t < 0.85) { knock(p, t); set(p.waist, -0.1, 0.1 * sin(t * 22)); face(p, 0.8, 1, 1.25); p.x = 0.12 * sin(t * 40); if (c.hit(0.06) || c.hit(0.34) || c.hit(0.62)) { burst(c.at.x + (Math.random() - 0.5) * 3, 2 + Math.random() * 5, c.at.z + 1.8, 26, [...FIRE, '#ffffff'], 9); sound.noise(0.3, 0.7, 800); sound.tone(200, { to: 60, len: 0.25, type: 'square', vol: 0.14 }); c.b.lit = 1; } return; }
      const q = t - 0.85, x = q / 1.15; p.y = 15 * q - 17 * q * q; p.flip = 0; p.roll = P * smooth(0.08, 0.5, x); arms(p, 2.2, 1, 0.3); legs(p, 0.6 * sin(t * 18), 0.3); face(p, 0.9, 1, 1.25); if (p.y < -13) p.show = false;
      if (c.hit(0.86)) { [494, 659].forEach((f, i) => sound.tone(f, { at: i * 0.09, len: i ? 0.5 : 0.09, type: 'square', vol: 0.12 })); [784, 740, 698, 659, 622, 587, 554, 523].forEach((f, i) => sound.tone(f, { at: 0.5 + i * 0.07, len: 0.08, type: 'square', vol: 0.1 })); }
      if (c.hit(1.75)) { shake(0.8); sound.thud(); } if (t > 1.5 && t < 2.7 && c.dt) { spray({ x: c.at.x, y: 0.4, z: c.at.z + 1, n: 2, shape: ['ruta', 'stjarna'], color: ['#ffce2e', '#ffe98a', '#f59a1c'], area: 0.8, speed: [0.5, 2.5], up: [8, 14], size: [0.42, 0.3], life: 1.3, gravity: 15, spin: 4 }); if (Math.random() < 0.18) sound.tone(1319, { len: 0.12, type: 'square', vol: 0.05 }); }
    },
  },

  /* ---------- Betongtrollet: nyvaknat, surt och mycket känsligt för oväsen. Innerst inne vill det bara åka själv ---------- */
  skate: {
    size: 1.42, stiff: 0.85,
    voice: {
      vral(at = 0) { sound.vocal('o', 104, { to: 62, len: 1.05, vol: 0.44, rough: 1, at }); sound.noise(1, 0.4, 420, { at }); for (let i = 0; i < 5; i++) sound.noise(0.05, 0.3, 1500 - i * 160, { at: at + 0.1 + i * 0.13 }); }, skratt() { [0, 0.2, 0.4, 0.6].forEach((q, i) => sound.vocal('o', 132 - i * 7, { to: 104, len: 0.17, vol: 0.4, rough: 0.6, at: q })); },
      aj() { sound.vocal('o', 150, { to: 104, len: 0.18, vol: 0.3, rough: 0.5 }); sound.noise(0.08, 0.3, 1200); }, brum() { sound.vocal('u', 98, { to: 84, len: 0.5, vol: 0.32, rough: 0.9 }); }, jippi() { sound.vocal('i', 210, { to: 420, len: 0.5, vol: 0.32 }); sound.vocal('i', 420, { to: 300, len: 0.3, vol: 0.28, at: 0.5 }); },
      skaka(n = 4) { for (let i = 0; i < n; i++) sound.tone(i % 2 ? 900 : 1150, { len: 0.03, type: 'square', vol: 0.06, at: i * 0.11 }); },
    },
    /* Bryter sig upp genom asfalten, håller för öronen och ryter åt oväsendet */
    intro(p, c) {
      const t = c.t, up = smooth(0.25, 1.05, t); p.y = -9.5 * (1 - up) + 0.5 * sin(up * P); if (t < 0.3) p.show = false;
      for (const q of [0.12, 0.42, 0.74]) if (c.hit(q)) { slam(c, 0.45 + q * 0.4, ['#b3abc4', '#8d84a0', '#e6dfea']); sound.quake(); }
      if (c.dt && t < 1.1) spray({ x: c.at.x, y: 0.2, z: c.at.z + 1.4, n: 3, shape: ['moln', 'ruta'], color: ['#b3abc4', '#8d84a0', '#e6dfea'], area: 1.8, speed: [1, 4], up: [2, 6], size: [0.5, 0.9], life: 0.8, gravity: 11, alpha: 0.9, spin: 5 });
      if (t < 1.15) { arms(p, 2.8, 0.4, 0.2); set(p.waist, -0.1); face(p, 0.2, -0.7, 0.4); return; }
      if (t < 2.05) { const k = sin(t * 15); cover(p); set(p.waist, 0.12, 0, 0.05 * k); set(p.head, 0.18, 0.16 * k, 0.05 * k); face(p, 0.1, -1, 0.06); if (c.hit(1.2)) this.voice.brum(); return; }
      roar(p, c, t - 2.05); if (c.hit(2.07)) { this.voice.vral(); shake(0.7); }
    },
    run(p, c) { const a = c.time * 6.8, s = sin(a); set(p.waist, 0.2, 0.16 * s, 0.12 * s); set(p.head, -0.12, 0.4 * c.gaze, -0.1 * s); set(p.L, 0.55 * s, 0.4, 0.6); set(p.R, -0.55 * s, 0.4, 0.6); set(p.legL, -0.6 * s, 0.14); set(p.legR, 0.6 * s, 0.14); p.y = 0.22 * abs(s); face(p, 0, -0.85, 0.72); },
    tell: {
      /* Lyfter ena foten högt och stampar så att asfalten reser sig */
      asfaltvag(p, c) { const s = c.s; if (s < -0.09) { const k = smooth(-0.7, -0.25, s); set(p.legR, 1.35 * k, 0.12); set(p.legL, 0, 0.12); set(p.waist, -0.24 * k, 0.1, -0.16 * k); arms(p, 0.7 * k, 0.9, 0.5); p.y = 0.3 * k; face(p, 0.4, -0.5); } else { p.snap = 3; set(p.legR, 0.1, 0.24); set(p.legL, -0.05, 0.24); set(p.waist, 0.42); arms(p, 0.1, 0.6, 0.6); p.squash = 0.24 * (1 - smooth(0, 0.35, s)); face(p, 0.3, -1); } if (c.bang(0)) { slam(c, 0.65, ['#b3abc4', '#8d84a0', '#e6dfea']); sound.quake(); } if (c.bang(-0.5)) TYPES.skate.voice.brum(); },
      /* Skakar sprayburken och sprejar en regnbåge i huvudhöjd */
      fargsvep(p, c) { const s = c.s; if (s < -0.1) { const k = sin(c.time * 26); set(p.R, 2.2 + 0.28 * k, 0.4, 0.9); set(p.L, 0.2, 0.7, 1.4); set(p.waist, -0.05, -0.55); set(p.head, 0, 0.35); face(p, 0.1, 0.1, 0.7); if (c.bang(-0.68)) TYPES.skate.voice.skaka(5); } else { p.snap = 2.4; const k = smooth(0, 0.4, s); set(p.R, 1.55, 0.7 - 1.1 * k, 0.1); set(p.L, -0.4, 0.6, 0.6); set(p.waist, 0.12, 0.75 - 1.3 * k); set(p.head, 0, -0.4 + 0.7 * k); face(p, 0.6, -0.5); if (c.dt && s < 0.4) spray({ x: c.at.x + 2.6 - 5.2 * k, y: 4.6, z: c.at.z + 2.6, n: 4, shape: ['moln', 'droppe'], color: ['#ff6a4d', '#ffc62e', '#1fb8bd', '#7a56e8', '#ff5fa2'], area: 0.4, speed: [0.5, 2], dir: [0, -4, 13], size: [0.3, 1], life: 0.7, gravity: 1, alpha: 0.85 }); } if (c.bang(-0.04)) sound.noise(0.75, 0.55, 5200, { type: 'highpass', room: 0.2 }); },
      /* Rullar i väg ett jättehjul, som ett bowlingklot */
      jattehjul(p, c) { const s = c.s, [n, o, q] = side(c), both = c.a.wide > 1; if (s < -0.1) { set(p[n], -1.25, 0.3, 0.1); set(p[o], both ? -1.25 : 0.8, 0.35, both ? 0.1 : 0.5); set(p.waist, 0.28, both ? 0 : -q * 0.5); face(p, 0.1, -0.9); } else { p.snap = 2.5; set(p[n], 1.8, 0.05, 0.1); set(p[o], both ? 1.8 : -0.5, 0.25, 0.2); set(p.waist, 0.66, both ? 0 : q * 0.35); set(p.head, -0.35); face(p, 0.6, -0.6); } if (c.bang(0)) { sound.toss(); sound.thud(); sound.noise(0.6, 0.35, 700); } },
      /* Vrålar mot himlen så att konerna ramlar ned */
      jattekon(p, c) { const s = c.s, k = sin(s * 42); arms(p, 2.8, 0.5 + 0.07 * k, 0.4); set(p.waist, -0.24); set(p.head, -0.45, 0, 0.04 * k); face(p, 1, -0.9); if (c.bang(-0.6)) TYPES.skate.voice.vral(); if (c.bang(-0.25)) shake(0.45); },
    },
    /* Stampar av ilska med händerna för öronen */
    rage(p, c) { const t = c.t, k = t * 9.5, s = sin(k); cover(p); set(p.legL, max(0, s) * 0.95, 0.12); set(p.legR, max(0, -s) * 0.95, 0.12); set(p.waist, 0.16, 0, 0.12 * s); set(p.head, 0.1, 0.25 * s); face(p, 0.9, -1, 0.1); if (c.hit(0.02)) this.voice.vral(); for (const q of [0.33, 0.66, 0.99]) if (c.hit(q)) slam(c, 0.35, ['#b3abc4', '#e6dfea']); },
    /* Kepsen glider ned över ögonen */
    daze(p, c) { set(p.loose, -0.46, 0.3, 0.14 * sin(c.time * 2.4), 0.1); },
    laugh(p, c) { chuckle(p, c, 13); if (c.f.mood.new) { c.f.mood.new = false; this.voice.skratt(); } }, grumble(p, c) { this.run(p, c); cover(p); set(p.head, 0.12, 0.3 * sin(c.time * 11)); face(p, 0, -1, 0.3); if (c.f.mood.new) { c.f.mood.new = false; this.voice.brum(); } },
    /* En jättebräda rullar in. Trollet tittar på den, kliver upp, och upptäcker att det är världens roligaste. */
    beaten(p, c) {
      const t = c.t, F = c.b.friend, on = 1.75, high = 0.215 * 5.4; F.visible = true; F.rotation.set(0, P / 2, 0); F.scale.setScalar(1); if (t < 0.45) { knock(p, t); F.visible = false; return; }
      const roll = smooth(0.45, 1.15, t); if (c.hit(0.5)) sound.noise(0.7, 0.4, 900); if (c.hit(1.15)) sound.clack();
      if (t < on) { F.position.set(mix(-20, c.b.side, roll), 0, c.at.z); const k = clamp((t - 1.35) / (on - 1.35), 0, 1); p.y = k > 0 ? high * k + 3 * 4 * k * (1 - k) * 0.6 : 0; set(p.waist, k > 0 ? -0.05 : 0.3); set(p.head, k > 0 ? 0 : 0.4, t < 1.1 ? -0.5 : 0); arms(p, k > 0 ? 1.6 : 0.2, 0.6, 0.6); legs(p, k > 0 ? 0.9 : 0, 0.2); face(p, k > 0 ? 0.6 : 0.12, 0.9, 1.15); return; }
      const q = t - on, go = smooth(0.5, 1, q), sway = sin(q * 9) * (1 - 0.5 * go), x = 0.9 * sin(q * 4.2) * (1 - go) + 24 * max(0, q - 0.55) ** 2; if (c.hit(on + 0.01)) { sound.land(1); shake(0.5); c.b.squash = 0.3; } if (c.hit(on + 0.2)) { this.voice.jippi(); confetti(c.at.x, 40, c.at.z); } if (c.hit(on + 0.75)) this.voice.skratt();
      p.x = x; p.y = high; p.turn = 0.12; set(p.legL, 0.25, 0.5); set(p.legR, -0.25, 0.5); set(p.waist, 0.12, 0, 0.16 * sway); arms(p, 0.4, 1.45, 0.25); p.L[1] += 0.3 * sway; p.R[1] -= 0.3 * sway; set(p.head, 0, 0.3 + 0.75 * go, -0.1 * sway); face(p, 0.8, 0.7, 0.6); F.position.set(c.b.side + p.x, 0, c.at.z); F.rotation.z = 0.03 * sway;
      if (c.dt && Math.random() < 0.4) spray({ x: c.at.x - 2, y: 0.2, z: c.at.z, n: 1, shape: 'moln', color: env.dust, area: 0.5, speed: 1, up: 1, size: [0.3, 0.8], life: 0.6, gravity: 1, alpha: 0.7 }); if (q > 1.65) { p.show = false; F.visible = false; }
    },
  },

  /* ---------- Rockjätten: cool, i takt och lite för högljudd ---------- */
  musik: {
    size: 1.4, stiff: 1.1,
    voice: {
      vral(at = 0) { sound.chord([82.4, 123.5, 164.8, 246.9], { len: 1.2, vol: 0.17, at }); sound.vocal('e', 260, { to: 330, len: 0.6, vol: 0.32, rough: 0.5, at: at + 0.05 }); }, skratt() { [0, 0.16, 0.32, 0.48].forEach((q, i) => sound.vocal('e', 230 - i * 10, { to: 190, len: 0.13, vol: 0.34, at: q })); },
      aj() { sound.chord([185, 196], { len: 0.17, vol: 0.27 }); }, ackord(k = 1, len = 0.7, at = 0) { sound.chord([110 * k, 164.8 * k, 220 * k], { len, vol: 0.18, at }); },
    },
    /* Glider in på knä och slår an ett ackord med hela armen */
    intro(p, c) {
      const t = c.t, k = clamp(t / 0.85, 0, 1), slide = 1 - (1 - k) ** 3; p.x = 17 * (1 - slide);
      if (t < 1.15) { p.y = -1.5 * p.stretch; p.roll = -0.12 * (1 - slide); legs(p, -1.35, 0.3); set(p.waist, -0.34); set(p.head, -0.25); arms(p, 1.6, 1.1, 0.3); face(p, 0.9, 0.3, 0.4); if (c.dt && k < 1) spray({ x: c.at.x + 1, y: 0.15, z: c.at.z + 0.8, n: 3, shape: ['gnista', 'blink'], color: ['#ffe39a', '#ffb03a', '#ffffff'], area: 0.9, speed: 1.5, up: [1, 4], dir: [5, 0, 0], size: [0.3, 0.06], life: 0.5, gravity: 7, glow: true }); if (c.hit(0.02)) { sound.noise(0.8, 0.5, 2600, { type: 'bandpass' }); sound.tone(660, { to: 110, len: 0.8, type: 'sawtooth', vol: 0.1 }); } return; }
      const q = t - 1.15; windmill(p, smooth(0.1, 0.72, q)); set(p.waist, q < 0.72 ? -0.15 : 0.3, 0.2); face(p, q < 0.7 ? 0.2 : 0.9, q < 0.7 ? -0.3 : -0.8); legs(p, 0, 0.3);
      if (c.hit(1.15 + 0.62)) { this.voice.vral(); sound.crashCymbal(); shake(0.8); punch(0.4); ring(c.at.x, ['#ff5fa8', '#ffe14a', '#4fd8ff'], 40, 12, c.at.z + 1); spray({ x: c.at.x, y: 4, z: c.at.z + 1.6, n: 26, shape: ['not', 'blink'], color: ['#ff5fa8', '#ffe14a', '#4fd8ff'], speed: [2, 7], size: [0.5, 0.2], life: 1, gravity: 2, spin: 3 }); }
      if (q > 1.15) { set(p.R, 1.5, 0, 0.05); set(p.L, 0.1, 0.55, 1.6, 0.7); set(p.head, 0.05, -0.15, -0.1); face(p, 0, -0.6, 0.75); }
    },
    run(p, c) { const a = c.time * 7.25, s = sin(a), nod = sin(a * 2); set(p.waist, 0.1 + 0.06 * nod, 0.22 * s, 0.1 * s); set(p.head, 0.12 + 0.24 * nod, 0.3 * c.gaze); set(p.L, 0.9 + 0.35 * nod, 0.4, 1.1, 0.2); set(p.R, 0.9 - 0.35 * nod, 0.4, 1.1, 0.2); set(p.legL, -0.5 * s, 0.16); set(p.legR, 0.5 * s, 0.16); p.y = 0.16 * abs(s); set(p.loose, 0, 0.05 * nod, 0, 0.07 * max(0, nod)); face(p, 0, -0.4, 0.8); },
    tell: {
      basvag(p, c) { const s = c.s; if (s < -0.06) { const k = smooth(-0.6, -0.1, s); set(p.waist, -0.32 * k); arms(p, -0.4, 1.1, 0.5); set(p.loose, 0, -0.25 * k, 0, -0.1 * k); set(p.head, 0.2); face(p, 0.1, -0.7); legs(p, 0, 0.3); } else { const k = Math.exp(-7 * s) * cos(s * 34); p.snap = 2.4; set(p.waist, 0.22); set(p.loose, 0, 0.75 * k, 0, 0.3 * abs(k)); arms(p, -0.7, 1.2, 0.2); set(p.head, -0.25); legs(p, 0, 0.34); face(p, 0.75, -0.9); p.y = 0.2 * abs(k); } if (c.bang(0)) { shake(0.5); sound.tone(98, { to: 46, len: 0.55, type: 'sine', vol: 0.6 }); sound.tone(98, { to: 49, len: 0.4, vol: 0.26 }); sound.kick(); ring(c.at.x, ['#ff5fa8', '#ffb03a'], 30, 11, c.at.z + 1.8); } },
      diskantvag(p, c) { const s = c.s; windmill(p, smooth(-0.6, 0.02, s)); set(p.waist, s < 0 ? -0.2 : 0.26, 0.15); set(p.head, s < 0 ? -0.2 : 0.35, 0, 0.15); face(p, s < 0 ? 0.2 : 0.8, 0.2, s < 0 ? 1 : 0.25); if (c.bang(0)) { shake(0.3); sound.tone(1568, { to: 2093, len: 0.4, type: 'sawtooth', vol: 0.09, room: 0.4 }); sound.tone(1175, { to: 1568, len: 0.4, vol: 0.12, room: 0.4 }); sound.hat(0, 0.12); spray({ x: c.at.x, y: 4.6, z: c.at.z + 1.8, n: 16, shape: ['blink', 'gnista'], color: ['#7fe6ff', '#ffffff'], speed: [2, 6], size: [0.4, 0.08], life: 0.5, gravity: 0, glow: true }); } },
      skiva(p, c) { const s = c.s, [n, o, q] = side(c); if (s < -0.1) { set(p.waist, 0.1, -q * 0.95); set(p[n], 1.35, -0.55, 1.1, 0.4); set(p[o], 0.2, 0.5, 0.9); set(p.head, 0, q * 0.7); face(p, 0.1, -0.8, 0.7); } else { p.snap = 2.4; set(p.waist, 0.15, q * 0.6); set(p[n], 1.45, 0.85, 0.05); set(p[o], -0.3, 0.6, 0.6); set(p.head, 0, -q * 0.3); face(p, 0.6, -0.4); } if (c.bang(-0.04)) { sound.toss(); [0, 0.05, 0.1].forEach((at, i) => sound.noise(0.05, 0.4, 1200 + i * 900, { at, type: 'bandpass' })); } },
    },
    rage(p, c) { const t = c.t; windmill(p, smooth(0.05, 0.55, t)); set(p.head, 0.4 * sin(t * 26)); set(p.waist, 0.15 + 0.12 * sin(t * 26)); set(p.loose, 0, 0.2 * sin(t * 26), 0, 0.12); face(p, 0.9, -1); if (c.hit(0.5)) { this.voice.vral(); sound.crashCymbal(); shake(0.6); ring(c.at.x, ['#ff5fa8', '#ffe14a', '#4fd8ff'], 34, 11, c.at.z + 1); if (c.phase > 1) setWeather('scengnistor'); } },
    /* Högtalaren hänger ut på sin fjäder */
    daze(p, c) { set(p.loose, -0.5 + 0.1 * sin(c.time * 5), 0.75 + 0.2 * sin(c.time * 3.4), 0.3 * sin(c.time * 2.7), 0); if (c.dt && Math.random() < 0.1) spray({ x: c.at.x, y: 3.6, z: c.at.z + 1.6, n: 3, shape: 'gnista', color: ['#ffe39a', '#7fe6ff'], speed: [1, 4], size: [0.3, 0.05], life: 0.4, gravity: 6, glow: true }); },
    laugh(p, c) { this.run(p, c); set(p.R, 2.2, 0.3, 0.9); set(p.waist, -0.1, 0.1, 0.08 * sin(c.time * 14)); face(p, 0.7, 0.2, 0.5); if (c.f.mood.new) { c.f.mood.new = false; this.voice.skratt(); } }, grumble(p, c) { this.run(p, c); set(p.head, 0.15, 0.3 * sin(c.time * 12)); face(p, 0, -1, 0.7); },
    /* Ett sista ackord, en djup bugning, och så glider den ut ur strålkastarljuset */
    beaten(p, c) {
      const t = c.t; if (t < 0.45) return knock(p, t);
      if (t < 1.15) { windmill(p, smooth(0.45, 0.95, t)); face(p, 0.8, 0.8); legs(p, 0, 0.3); set(p.waist, t < 0.95 ? -0.2 : 0.2); set(p.loose, -0.3, 0.5, 0.2, 0); if (c.hit(0.93)) { sound.chord([82.4, 123.5, 164.8, 207.7, 329.6], { len: 2.2, vol: 0.17 }); sound.crashCymbal(); shake(0.7); confetti(c.at.x, 40, c.at.z); ring(c.at.x, ['#ff5fa8', '#ffe14a', '#4fd8ff'], 44, 13, c.at.z + 1); } return; }
      if (t < 2.35) { const k = smooth(1.15, 1.5, t) * (1 - smooth(2, 2.3, t)); set(p.waist, 1.05 * k); set(p.head, 0.35 * k); set(p.R, 0.9 * k, 0.1, 1.7, 0.9); set(p.L, 0.2, 1.3 * k + 0.3, 0.2); face(p, 0.1, 0.6, 1 - 0.95 * k); if (c.dt && Math.random() < 0.3) confetti(c.at.x, 3, c.at.z); return; }
      const q = t - 2.35, k = q * q; p.x = -26 * k; p.y = -1.5; legs(p, -1.35, 0.3); set(p.waist, -0.3, -0.5); set(p.R, 2.7, 0.3, 0.4); set(p.L, 0.6, 0.9, 0.3); face(p, 0.9, 0.5, 0.5); if (c.hit(2.4)) { this.voice.ackord(1.5, 0.9); sound.noise(0.8, 0.4, 2600, { type: 'bandpass' }); } if (c.dt) spray({ x: c.at.x, y: 0.15, z: c.at.z + 0.8, n: 2, shape: 'gnista', color: ['#ffe39a', '#ffb03a'], area: 0.8, speed: 1.5, up: [1, 4], size: [0.3, 0.06], life: 0.5, gravity: 7, glow: true }); if (q > 1.1) p.show = false;
    },
  },
  /* ---------- Pumpakungen: tyst, stel och med blicken fäst på spelaren hela tiden ---------- */
  halloween: {
    size: 1.4, stiff: 0.8,
    voice: {
      vral(at = 0) { sound.vocal('a', 92, { to: 48, len: 1.25, vol: 0.46, rough: 1, at }); sound.vocal('o', 138, { to: 61, len: 1.1, vol: 0.22, rough: 1, at: at + 0.04 }); sound.noise(1.2, 0.35, 320, { at }); },
      skratt() { [0, 0.17, 0.33, 0.48, 0.62, 0.75].forEach((q, i) => sound.vocal('a', 126 - i * 8, { to: 96 - i * 6, len: 0.14, vol: 0.4, rough: 0.9, at: q, room: 0.5 })); },
      aj() { sound.vocal('a', 158, { to: 88, len: 0.22, vol: 0.32, rough: 0.9 }); sound.noise(0.06, 0.3, 900); }, vas(at = 0) { sound.noise(0.8, 0.34, 3600, { at, type: 'bandpass', room: 0.5 }); sound.vocal('i', 118, { to: 74, len: 0.7, vol: 0.12, rough: 1, at }); },
      knak(n = 5) { for (let i = 0; i < n; i++) sound.noise(0.03, 0.34, 1300 + 500 * (i % 3), { at: i * 0.09 + 0.03 * (i % 2) }); },
    },
    /* En pumpa rullar in på vägen och stannar. Marken skakar, och så reser sig resten av kungen under den. */
    intro(p, c) {
      const t = c.t, stop = 0.75, up = smooth(1.05, 1.95, t), top = 5.35 * 1.4; p.y = -10 * (1 - up) + 0.4 * sin(up * P); p.show = t > 1.05;
      if (t < 2) { const r = 1.86, k = min(1, t / stop), y = max(r, p.show ? p.y + top : r) + (t > stop && t < 1.05 ? 0.1 * abs(sin(t * 40)) : 0); c.ball(16 * (1 - k) ** 2, y, c.at.z + 0.1, r, 0); if (c.hit(0.08)) sound.noise(0.6, 0.4, 420); if (c.hit(stop)) this.voice.vas(); }
      for (const q of [1.05, 1.3, 1.55]) if (c.hit(q)) { slam(c, 0.5, ['#5b484a', '#8a7f9a', '#453538']); sound.quake(); this.voice.knak(4); }
      if (c.dt && t > 1 && t < 1.9) spray({ x: c.at.x, y: 0.2, z: c.at.z + 1.4, n: 2, shape: ['moln', 'prick'], color: ['#5b484a', '#8a7f9a', '#453538'], area: 1.8, speed: [1, 4], up: [2, 6], size: [0.45, 0.8], life: 0.8, gravity: 11, alpha: 0.9, spin: 5 });
      if (t < 2) { arms(p, 2.9, 0.5, 0.3); set(p.waist, -0.05); face(p, 0.1, -1, 0.1); return; }
      const q = t - 2; if (q < 0.55) { const k = smooth(0, 0.4, q); arms(p, 0.4, 0.3 + 0.2 * k, 0.5); set(p.head, 0.35 - 0.5 * k, 0, 0.42 * k); set(p.waist, 0.12); face(p, 0, -1, 0.1 + 0.9 * k); if (c.hit(2.05)) this.voice.knak(6); return; }
      roar(p, c, q - 0.55); if (c.hit(2.57)) { this.voice.vral(); shake(0.7); }
    },
    /* Går som en docka i trådar, med händerna framför sig och huvudet på sned */
    run(p, c) { const a = c.time * 5.6, s = sin(a); set(p.waist, 0.24, 0.12 * s, 0.09 * s); set(p.head, -0.14, 0.45 * c.gaze, 0.2 * sin(c.time * 1.3)); set(p.L, 1.15 + 0.2 * s, 0.32, 0.55, 0.12); set(p.R, 1.0 - 0.2 * s, 0.32, 0.7, 0.12); set(p.legL, -0.62 * s, 0.1); set(p.legR, 0.62 * s, 0.1); p.y = 0.16 * abs(s); face(p, 0, -0.9, 0.95); },
    tell: {
      /* Kallar på de döda: händerna trycks mot marken och slits sedan upp */
      dodshander(p, c) { const s = c.s, H = TYPES.halloween.voice; if (s < -0.08) { const k = smooth(-0.75, -0.3, s); arms(p, 0.35, 0.55, 0.15); set(p.waist, 0.62 * k); set(p.head, -0.5 * k); p.squash = 0.12 * k; face(p, 0.1, -1); } else { p.snap = 2.8; const j = 0.04 * sin(c.time * 40); arms(p, 2.5, 0.75 + j, 0.5); set(p.waist, -0.22); set(p.head, -0.1, 0, j); p.y = 0.25 * (1 - smooth(0, 0.4, s)); face(p, 0.9, -1); } if (c.bang(-0.55)) H.knak(4); if (c.bang(0)) { slam(c, 0.55, ['#5b484a', '#8dff4a', '#453538']); H.vral(); } },
      /* Drar efter andan, och så väller fladdermöss ut ur munnen */
      fladdersvarm(p, c) { const s = c.s; if (s < -0.06) { const k = smooth(-0.75, -0.2, s); arms(p, -0.3 * k, 0.5 + 0.9 * k, 0.4); set(p.waist, -0.34 * k); set(p.head, -0.36 * k); p.puff = 0.8 * k; face(p, 0.35 * k, -0.3); } else { p.snap = 2.6; arms(p, -0.6, 1.35, 0.2); set(p.waist, 0.42); set(p.head, 0.05, 0, 0.05 * sin(c.time * 34)); face(p, 1, -1); if (c.dt && s < 0.45) c.breathe({ n: 2, shape: 'fladdermus', color: ['#1b1226', '#3a2450', '#5a3a6e'], area: 0.6, speed: [1, 4], dir: [0, -3, 15], size: [0.5, 1], life: 0.65, gravity: 0, spin: 3 }); } if (c.bang(-0.7)) TYPES.halloween.voice.vas(); if (c.bang(-0.03)) { TYPES.halloween.voice.vral(); sound.flutter('halloween'); } },
      /* Rullar i väg en pumpa med vrål i ansiktet */
      rullpumpa(p, c) { const s = c.s, [n, o, q] = side(c), both = c.a.wide > 1; if (s < -0.1) { set(p[n], -1.2, 0.35, 0.15); set(p[o], both ? -1.2 : 1, 0.35, both ? 0.15 : 0.6); set(p.waist, 0.22, both ? 0 : -q * 0.55); set(p.head, 0, 0, q * 0.3); face(p, 0.1, -1); } else { p.snap = 2.5; set(p[n], 1.9, 0.05, 0.1); set(p[o], both ? 1.9 : -0.5, 0.25, 0.2); set(p.waist, 0.66, both ? 0 : q * 0.35); set(p.head, -0.4, 0, -q * 0.3); face(p, 0.8, -0.8); } if (c.bang(0)) { sound.toss(); sound.thud(); TYPES.halloween.voice.vas(); } },
      /* Pekar mot himlen med alla fingrar, och där uppe öppnar sig något */
      kista(p, c) { const s = c.s, k = sin(s * 42); arms(p, 2.8, 0.55 + 0.07 * k, 0.3); set(p.waist, -0.26); set(p.head, -0.45, 0, 0.05 * k); face(p, 1, -1); if (c.bang(-0.6)) TYPES.halloween.voice.vral(); if (c.bang(-0.25)) shake(0.45); },
    },
    /* Vrider huvudet ett helt varv och elden slår ut genom ögonen */
    rage(p, c) { const t = c.t, k = smooth(0.1, 0.75, t); arms(p, -0.5, 1.2, 0.5); set(p.waist, 0.3); p.snap = 1.6; set(p.head, 0.05, k < 1 ? 6.28 * k * (t < 0.8 ? 1 : 0) : 0, 0.1 * sin(t * 30)); face(p, 0.9, -1); if (t > 0.78) c.b.now.head[1] = 0; if (c.hit(0.05)) this.voice.knak(7); if (c.hit(0.7)) { this.voice.vral(); slam(c, 0.5, ['#ff8a24', '#ffd23a', '#5b484a']); } if (c.dt && t > 0.7) c.breathe({ n: 1, shape: ['gnista', 'prick'], color: ['#ff8a24', '#ffd23a', '#ff4a1e'], area: 0.6, speed: 2, up: [2, 5], size: [0.4, 0.1], life: 0.6, gravity: -2, glow: true }); },
    /* Huvudet hänger på sned och kronan har glidit ned */
    daze(p, c) { set(p.loose, -0.1, 0.12, 0.35 + 0.1 * sin(c.time * 2.4)); },
    laugh(p, c) { chuckle(p, c, 12); set(p.head, -0.15, 0.4 * c.gaze, 0.35 * sin(c.time * 6)); face(p, 0.85, -1, 1); if (c.f.mood.new) { c.f.mood.new = false; this.voice.skratt(); } }, grumble(p, c) { this.run(p, c); set(p.head, 0.2, 0.2 * sin(c.time * 7), 0.3); face(p, 0, -1, 0.7); if (c.f.mood.new) { c.f.mood.new = false; this.voice.vas(); } },
    /* Kroppen dras ned i jorden igen med armarna i luften. Kvar står huvudet, får ben och kilar i väg. */
    beaten(p, c) {
      const t = c.t, F = c.b.friend; F.visible = false; if (t < 0.45) return knock(p, t);
      const q = t - 0.45, down = smooth(0.1, 1.15, q); p.y = -11 * down; p.x = 0.15 * sin(t * 38) * (1 - down); arms(p, 2.7 + 0.25 * sin(t * 17), 0.6, 0.4); set(p.waist, -0.1, 0.25 * sin(t * 9)); set(p.head, -0.3, 0.3 * sin(t * 11)); face(p, 1, 0.8, 1.2); p.show = q < 1.15;
      if (c.hit(0.5)) this.voice.vral(); for (const k of [0.6, 0.9, 1.2]) if (c.hit(k)) { slam(c, 0.45, ['#5b484a', '#8a7f9a', '#8dff4a']); sound.quake(); }
      if (q < 0.7) return; const u = q - 0.7, run = max(0, u - 0.75), way = c.at.x > 0 ? -1 : 1, shiver = u < 0.75 ? 0.12 * sin(u * 34) : 0; F.visible = u < 2; F.scale.setScalar(1.5 * smooth(0, 0.18, u)); F.position.set(c.at.x - p.x + way * 30 * run * run, 0.12 * abs(sin(u * 22)) + 1.2 * sin(clamp(u / 0.35, 0, 1) * P), c.at.z + 3.6 + 3 * run); F.rotation.set(0, way * 1.35 * smooth(0.55, 0.85, u), shiver);
      if (c.hit(1.16)) { sound.land(1); confetti(c.at.x, 40, c.at.z); } if (c.hit(1.5)) this.voice.aj(); if (run > 0 && c.dt && Math.random() < 0.5) spray({ x: F.position.x, y: 0.2, z: F.position.z, n: 1, shape: 'moln', color: env.dust, area: 0.5, speed: 1, up: 1, size: [0.3, 0.7], life: 0.6, gravity: 1, alpha: 0.7 });
    },
  },
};

/* ---------- Rörelser som flera delar ---------- */
const floorTo = (t, step, n) => min(n, Math.floor(t / step + 1));
/* Vrål: hela kroppen lutar sig fram med armarna bakåt och munnen på vid gavel */
function roar(p, c, t) { const k = smooth(0, 0.18, t) * (1 - smooth(0.85, 1.1, t)), j = sin(t * 46) * 0.03 * k; arms(p, -0.65 * k, 0.4 + 0.75 * k, 0.6); set(p.waist, 0.42 * k, 0, j); set(p.head, -0.14 * k, j * 2); legs(p, 0, 0.12 + 0.2 * k); face(p, k, -1); p.x += j; }
/* Slår sig för bröstet med en näve i taget */
function chest(p, c, t) { const a = t * 24, l = sin(a) > 0; p.snap = 2.2; set(p.L, 0.95 + (l ? 0.25 : -0.1), 0.7, 2.1, l ? 1.15 : 0.35); set(p.R, 0.95 + (l ? -0.1 : 0.25), 0.7, 2.1, l ? 0.35 : 1.15); set(p.waist, -0.18, 0.08 * sin(a), 0); set(p.head, -0.3, 0, 0.08 * sin(a / 2)); legs(p, 0, 0.24); face(p, 0.95, -0.9, 0.8); }
/* Skrockar så att magen hoppar */
function chuckle(p, c, speed) { const k = abs(sin(c.time * speed)); arms(p, 0.75, 0.45, 1.75, 0.7); set(p.waist, -0.12 + 0.06 * k); set(p.head, -0.2 + 0.1 * k); p.y = 0.16 * k; face(p, 0.75, 0.5, 0.3); }
/* Kastas bakåt av fullträffen */
function knock(p, t) { const k = 1 - smooth(0.05, 0.6, t); p.snap = 2; p.z = -1.2 * smooth(0, 0.3, t); p.y = 0.9 * sin(clamp(t / 0.35, 0, 1) * P); set(p.waist, -0.5 * k); set(p.head, -0.35 * k); arms(p, 1.7, 1.1, 0.4); legs(p, 0.4 * k, 0.3); face(p, 0.9, 1, 1.25); }
/* Armen går ett helt varv, som när en gitarrist slår an ett ackord */
function windmill(p, k) { p.snap = 2.6; set(p.R, -0.5 + k * (P * 2 + 0.9), 0.35, 0.1); set(p.L, 0.9, 0.2, 1.4, 0.5); if (k >= 1) set(p.R, P * 2 + 0.4, 0.2, 0.15); }
/* Sprutar eld ur gapet. down = hur mycket huvudet böjs, fall = strålens lutning. */
function fire(p, c, down, colors, fall) { const s = c.s; if (s < -0.06) { const k = smooth(-0.7, -0.12, s); p.puff = k; set(p.waist, -0.26 * k); set(p.head, -0.4 * k); arms(p, 0.3, 0.6, 1.6, 0.1); face(p, 0.25, -0.5); if (c.bang(-0.6)) sound.noise(0.5, 0.3, 700, { type: 'bandpass' }); } else { p.snap = 2.2; set(p.waist, 0.34); set(p.head, down); arms(p, -0.3, 0.7, 1.2); face(p, 1, -1); if (c.dt) for (const glow of [false, true]) c.breathe({ n: glow ? 1 : 4, shape: 'ruta', color: colors, speed: 1.4, dir: [0, fall, 14], size: [0.36, 0.8], life: 0.5, gravity: 0, glow, alpha: glow ? 0.35 : 0.9, spin: 3 }); } if (c.bang(-0.05)) TYPES.spel.voice.eld(); }
/* Vulkanen på ryggen sprutar. k = hur mycket. */
function erupt(p, c, k) { if (!c.dt || Math.random() > k) return; const s = c.b.big; spray({ x: c.at.x + 1.8 * s, y: c.at.y + 6 * s, z: c.at.z - 1.7 * s, n: 1 + Math.round(2 * k), shape: ['ruta', 'ruta', 'moln'], color: [...FIRE, '#7a6470'], area: 0.35, speed: [0.5, 2], up: [4, 5 + 6 * k], size: [0.4, 0.12], life: 1.1, gravity: 9 }); }
/* Den lilla kompisen som finns kvar när jätten är borta */
function friend(c, t) { const m = c.b.friend; const k = clamp(t / 0.3, 0, 1), h = abs(sin(t * 6.5)); m.visible = t > 0; m.position.set(c.at.x, 0.35 * h * (t > 0.35 ? 1 : 0), c.at.z + 4.5); m.scale.setScalar(2 * k * (1 + 0.35 * sin(k * P))); m.rotation.set(0, 0.25 * sin(t * 3), 0.13 * sin(t * 13)); if (t > 0.35 && !c.b.done) { c.b.done = true; [784, 988, 1175].forEach((f, i) => sound.tone(f, { at: i * 0.08, len: 0.16, type: 'sine', vol: 0.16 })); } }
