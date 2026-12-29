/* Hur figuren står i varje träningsrörelse och yogaställning. Utan three.js, så att allt går att prova i Node.
   Allt beskrivs som i en spegel: + är åt höger på skärmen och för den som tränar, och H är höger sida. Först i led() byts det till figurens egna sidor.
   Därför finns speglingen på ett enda ställe.
   En hållning är bara tal, så två hållningar går att blanda rakt av. Fötterna har fasta platser på marken och benen böjs så att de når. */
import { clamp, mix, smooth } from '../util.js';
import { bend } from '../bradan/stans.js';

export const LANGD = { uarm: 0.235, farm: 0.215, thigh: 0.265, shin: 0.265, torso: 0.44, shoulder: 0.2, hip: 0.1, foot: 0.107 };   // samma som LEN i karaktar.js, lås med test
const PI = Math.PI, sin = Math.sin, cos = Math.cos, L = LANGD, REACH = (L.thigh + L.shin) * 0.996, STAND = REACH + L.foot - 0.006;

/* Talen i en hållning. hx, hy, hz = höftens plats (hz framåt), lean = bålen åt sidan, tilt = framåt, twist = axlarnas vridning, air = hopp.
   För varje sida: x, y, z = fotens plats, tip = foten böjd (− = hälen upp), yaw = tårna utåt, knee = knät utåt, a = armens vinkel framåt, b = armbågen, c och d = över- och underarm utåt */
const SIDE = ['x', 'y', 'z', 'tip', 'yaw', 'knee', 'a', 'b', 'c', 'd'], TRUNK = ['hx', 'hy', 'hz', 'lean', 'tilt', 'twist', 'air', 'nod'];
const side = s => ({ x: s * 0.11, y: 0, z: 0, tip: 0, yaw: 0.14, knee: 0.2, a: 0.05, b: 0.25, c: 0.24, d: 0.16 });
export const hallning = () => ({ hx: 0, hy: STAND, hz: 0, lean: 0, tilt: 0.03, twist: 0, air: 0, nod: 0, H: side(1), V: side(-1) });
const REST = hallning();
export function nolla(o) { for (const k of TRUNK) o[k] = REST[k]; Object.assign(o.H, REST.H); Object.assign(o.V, REST.V); return o; }
export function blanda(o, to, k) { for (const n of TRUNK) o[n] = mix(o[n], to[n], k); for (const s of ['H', 'V']) for (const n of SIDE) o[s][n] = mix(o[s][n], to[s][n], k); return o; }

/* ---------- Byggstenar ---------- */
const frac = v => v - Math.floor(v), hump = v => sin(PI * clamp(v, 0, 1)), sgn = s => (s === 'H' ? 1 : -1), other = s => (s === 'H' ? 'V' : 'H');
const arm = (o, s, a, b, c, d, k = 1) => { const q = o[s]; q.a = mix(q.a, a, k); q.b = mix(q.b, b, k); q.c = mix(q.c, c, k); q.d = mix(q.d, d, k); };
const both = (o, ...v) => { arm(o, 'H', ...v); arm(o, 'V', ...v); };
const UP = [2.9, 0.15, 1.05, 0.62], LEVEL = [1.57, 0.02, 7, 7], GUARD = [0.35, 2.1, 0.3, -0.35], RACK = [0.3, 2.55, 0.9, 0.25], FRONT = [1.45, 0.12, 0.12, -0.05], CHEST = [0.62, 1.75, 0.35, -0.75];
/* Ned och upp igen, med stopp längst ner. down och up = slutet på de båda delarna, som andel av varvet */
const dip = (u, down, hold, up) => { const t = frac(u); return t < down ? smooth(0, down, t) : t < hold ? 1 : 1 - smooth(hold, up, t); };
/* Går på stället: en fot i taget, ett steg per slag. Motsatt arm går fram. */
function walk(o, b, high, swing = 0.5, back = 0) {
  const now = Math.floor(b) % 2 ? 'V' : 'H', k = hump(frac(b)), q = o[now]; q.y = high * k; q.z = -back * k; q.tip = -0.35 * k - back * 1.6 * k; o.hy -= 0.014 * (1 - k); o.hx -= sgn(now) * 0.018 * k;
  if (swing) { const w = sin(PI * b); arm(o, 'H', -swing * w, 0.95 + 0.25 * swing, 0.22, 0.04); arm(o, 'V', swing * w, 0.95 + 0.25 * swing, 0.22, 0.04); }
}
/* Flyttar en fot under slaget n i varvet, med ett litet lyft på vägen. Svarar med hur långt den har kommit. */
function move(q, u, n, lift = 0.05) { const t = u - n, k = smooth(0.02, 0.62, t); if (t > 0 && t < 0.64) { q.y = lift * hump((t - 0.02) / 0.6); q.tip = -0.2 * hump(t / 0.64); } return k; }
const pickv = (v, ...list) => list[v + 1];

/* ---------- Rörelserna ----------
   b = slag i musiken sedan rörelsen började, v = −1 lättare, 0 vanlig, 1 tyngre, per = slag per rörelse, half = 1 efter halva tiden */
const MOVES = {
  marsch: (o, b, v) => walk(o, b, pickv(v, 0.09, 0.12, 0.15), pickv(v, 0.35, 0.5, 0.65)),
  knalyft: (o, b, v) => walk(o, b, pickv(v, 0.17, 0.26, 0.32), pickv(v, 0.5, 0.7, 0.85)),
  halspark(o, b, v) { walk(o, b, pickv(v, 0.13, 0.23, 0.25), 0, pickv(v, 0.13, 0.22, 0.23)); const k = v > 0 ? hump(frac(b)) : 0.35 + 0.3 * hump(frac(b)); both(o, mix(0.75, v > 0 ? -0.7 : 0.35, k), 1.35, 0.28, 0.05); },
  slag(o, b, v) { walk(o, b, 0.07, 0); both(o, ...GUARD); const s = Math.floor(b) % 2 ? 'V' : 'H', k = smooth(0, 0.48, frac(b)) * (1 - smooth(0.52, 1, frac(b))); arm(o, s, ...(v < 0 ? [0.95, 0.15, 1.8, 1.8] : [1.5, 0.05, 2.8, 2.8]), k); o.twist = -sgn(s) * k * pickv(v, 0, 0.12, 0.38); },
  sidokliv(o, b, v) {
    const u = frac(b / 4) * 4, w = pickv(v, 0.2, 0.32, 0.42), h = move(o.H, u, 0) - move(o.H, u, 3), l = move(o.V, u, 1) - move(o.V, u, 2); o.H.x += w * (h - 0.5); o.V.x += w * (l - 0.5); o.hx = (o.H.x + o.V.x) / 2; const open = Math.abs(h - l);
    o.hy -= pickv(v, 0.01, 0.02, 0.075) * open + 0.012; both(o, 0.35, 1.5 - 0.5 * open, 0.3 + 0.5 * open, 0.1 + 0.5 * open);
  },
  vsteg(o, b, v) {
    const u = frac(b / 4) * 4, w = pickv(v, 0.1, 0.17, 0.25), f = pickv(v, 0.12, 0.2, 0.25), h = move(o.H, u, 0) - move(o.H, u, 2), l = move(o.V, u, 1) - move(o.V, u, 3); o.H.x += w * h; o.V.x -= w * l; o.H.z = f * h; o.V.z = f * l; o.hz = f * (h + l) / 2; o.hx = w * (h - l) * 0.35;
    o.hy -= pickv(v, 0.01, 0.02, 0.07) * (h + l) / 2; arm(o, 'H', mix(0.3, 1.2, h), 1.2, 0.3 + 0.4 * h, 0.2); arm(o, 'V', mix(0.3, 1.2, l), 1.2, 0.3 + 0.4 * l, 0.2);
  },
  armarupp(o, b, v) { walk(o, b, v > 0 ? 0.25 : 0.12, 0); const k = 0.5 - 0.5 * cos(PI * b / 2); both(o, ...RACK); both(o, ...(v < 0 ? [1.5, 0.15, 1.1, 1] : UP), k); },
  stjarna(o, b, v) {
    const s = Math.floor(b / 2) % 2 ? 'V' : 'H', u = frac(b / 2) * 2, k = move(o[s], u, 0) - move(o[s], u, 1), g = sgn(s); o[s].x += g * pickv(v, 0.17, 0.24, 0.32) * k; o.hx = g * 0.06 * k; o.hy -= pickv(v, 0.01, 0.02, 0.05) * k;
    both(o, 0.1, 0.3, 0.3, 0.2); both(o, ...(v < 0 ? LEVEL : UP), k);
  },
  kors(o, b, v) { cross(o, Math.floor(b) % 2 ? 'V' : 'H', hump(frac(b)), v); },
  korsk(o, b, v, per) { const u = b / per, t = frac(u), k = v > 0 ? smooth(0, 0.25, t) * (1 - smooth(0.72, 0.98, t)) : hump(t); cross(o, Math.floor(u) % 2 ? 'V' : 'H', k, v); },
  sidolyft(o, b, v) { const s = Math.floor(b / 2) % 2 ? 'V' : 'H', g = sgn(s), k = hump(frac(b / 2)); o[s].x += g * pickv(v, 0.16, 0.24, 0.31) * k; o[s].y = pickv(v, 0.004, 0.1, 0.16) * k; o[s].yaw = 0.05; if (v < 0) o[s].tip = -0.3 * k; o.hx = -g * 0.055 * k; o.lean = -g * 0.03 * k; both(o, 0.35, 1.5, 0.55, -0.5); },
  minisquat(o, b, v) { const u = frac(b / 8) * 8; if (u < 4) walk(o, u, 0.11, 0.45); else squat(o, pickv(v, 0.07, 0.11, 0.16), hump((u - 4) / 4)); },
  knaboj(o, b, v, per) { squat(o, pickv(v, 0.12, 0.2, 0.235), v > 0 ? dip(b / per, 0.25, 0.5, 0.78) : dip(b / per, 0.45, 0.5, 0.95)); },
  sidoutfall(o, b, v) { const s = Math.floor(b / 4) % 2 ? 'V' : 'H', g = sgn(s), u = frac(b / 4) * 4, k = move(o[s], u, 0) - move(o[s], u, 2.4), low = smooth(0.2, 1.4, u) * (1 - smooth(1.9, 2.9, u)), w = pickv(v, 0.26, 0.36, 0.44); o[s].x += g * w * k; o[s].yaw = 0.3 * k + 0.14; o.hx = g * w * 0.72 * low; o.hy -= pickv(v, 0.09, 0.14, 0.19) * low; o.hz = -0.07 * low; o.tilt += 0.28 * low; both(o, ...CHEST); },
  axelpress(o, b, v, per) { both(o, ...RACK); const u = b / per, t = frac(u), k = v > 0 ? smooth(0, 0.3, t) * (1 - smooth(0.42, 0.95, t)) : hump(t); if (v < 0) arm(o, Math.floor(u) % 2 ? 'V' : 'H', ...UP, k); else both(o, ...UP, k); o.hy -= 0.006; },
  dragned(o, b, v, per) { const t = frac(b / per), k = v > 0 ? dip(t, 0.28, 0.6, 0.95) : hump(t); both(o, ...(v < 0 ? [1.5, 1.3, 2.4, 0.7] : [2.9, 0.12, 0.75, 0.6])); both(o, -0.15, 2.95, 0.55, 0.45, k); },
  // Bandet är spänt redan från början. Smalare grepp ger mer motstånd, så det är där den tyngre varianten börjar.
  bandisar(o, b, v, per) { const t = frac(b / per), k = v > 0 ? dip(t, 0.3, 0.6, 0.97) : hump(t), w = Math.tan(mix(pickv(v, 0.42, 0.26, 0.16), pickv(v, 0.85, 1.16, 1.2), k)); both(o, 1.42, 0.12, w, w); o.hy -= 0.008; },
  hoftfallning(o, b, v, per) { const k = v > 0 ? dip(b / per, 0.5, 0.56, 0.92) : hump(b / per % 1); o.hz = -0.15 * k; o.hy -= 0.035 * k + 0.008; o.tilt = mix(0.03, pickv(v, 0.62, 0.95, 1.1), k); both(o, v < 0 ? 0.5 : 0.1 + 0.12 * k, v < 0 ? 0.35 : 0.12, 0.16, 0.1); o.nod = 0.3 * k; },
  ettben(o, b, v, per, half) { const s = half ? 'V' : 'H', g = sgn(s), q = o[s], sway = 0.008 * sin(b * 0.9); if (v < 0) { q.tip = -0.75; q.z = -0.02; q.x = g * 0.09; } else { q.y = 0.15; q.z = 0.03; q.x = g * 0.1; q.tip = -0.3; } o.hx = -g * 0.075 + sway; o.hy -= 0.006; o.lean = sway; if (v > 0) both(o, ...CHEST); else both(o, 0.25, 0.35, 0.95, 0.8); },
  tahavning(o, b, v, per) { toes(o, pickv(v, 0.3, 0.62, 0.7), v > 0 ? smooth(0, 0.25, frac(b / per)) * (1 - smooth(0.6, 0.98, frac(b / per))) : hump(frac(b / per))); both(o, 0.3, 1.35, 0.5, -0.45); },
  studs(o, b, v) { toes(o, pickv(v, 0.26, 0.4, 0.52), hump(frac(b))); o.hy -= 0.02; both(o, 0.25, 1.5, 0.28, 0.05); },
  vaggpress(o, b, v, per) { const k = v > 0 ? dip(b / per, 0.45, 0.5, 0.95) : hump(frac(b / per)), back = pickv(v, 0.2, 0.27, 0.33); for (const s of ['H', 'V']) Object.assign(o[s], { z: -back, tip: -0.2 }); o.hz = -back * 0.35 + 0.05 * k; o.tilt = 0.3 + 0.22 * k; both(o, mix(1.5, 0.75, k), mix(0.06, 1.15, k), mix(0.1, 0.42, k), mix(0, -0.1, k)); },
  axelrull(o, b, v) { const f = PI * b / 2, r = pickv(v, 0.6, 1, 1.25); step(o, b, 0.03); both(o, 1.15 - 0.55 * r * cos(f), 1.95, 1.2 + 0.4 * r * sin(f), -1.1); },
  sidotapp(o, b, v) { const s = Math.floor(b) % 2 ? 'V' : 'H', g = sgn(s), k = hump(frac(b)); o[s].x += g * pickv(v, 0.09, 0.15, 0.2) * k; o[s].tip = -0.3 * k; o.hx = -g * 0.04 * k; o.hy -= 0.02; both(o, 0.3, 1.25, 0.35, 0.05); },
  hoftcirkel(o, b, v) { const f = PI * b / 4, r = pickv(v, 0.6, 1, 1.2); wide(o, 0.17); o.hx = 0.075 * r * cos(f); o.hz = 0.055 * r * sin(f); o.lean = -0.09 * r * cos(f); o.tilt = 0.03 - 0.07 * r * sin(f); o.hy -= 0.03; hips(o); },
  // Hopp. Den lättare varianten är samma rörelse med fötterna i golvet.
  hoppstjarna(o, b, v) { if (v < 0) return MOVES.stjarna(o, b, 0); const t = frac(b / 2), k = 0.5 - 0.5 * cos(2 * PI * t); wide(o, 0.11 + 0.2 * k); both(o, 0.1, 0.3, 0.3, 0.2); both(o, ...UP, k); jump(o, frac(t * 2), v > 0 ? 0.1 : 0.06); },
  hoppsasteg(o, b, v) { if (v < 0) return MOVES.knalyft(o, b, 0); const s = Math.floor(b / 2) % 2 ? 'V' : 'H', t = frac(b / 2), k = hump(t); o[s].y = (v > 0 ? 0.3 : 0.24) * k; o[s].tip = -0.35 * k; const w = sin(PI * b / 2); arm(o, 'H', -0.7 * w, 1.2, 0.25, 0.05); arm(o, 'V', 0.7 * w, 1.2, 0.25, 0.05); jump(o, clamp(t * 2 - 0.3, 0, 1), v > 0 ? 0.09 : 0.06); },
  upphopp(o, b, v) { const u = frac(b / 8) * 8; if (v < 0) return squat(o, 0.17, hump(u / 4 % 1)); squat(o, 0.17, u < 2.6 ? smooth(0, 2, u) * (1 - smooth(2, 2.6, u)) : u < 5 ? 0.75 * hump((u - 3.3) / 1.7) : 0); if (u > 2.4 && u < 3.4) { jump(o, u - 2.4, v > 0 ? 0.2 : 0.14); both(o, 0.6, 0.4, 0.4, 0.3); } },
  smahopp(o, b, v) { if (v < 0) return MOVES.studs(o, b, 0); both(o, 0.25, 1.5, 0.28, 0.05); jump(o, frac(b), v > 0 ? 0.075 : 0.05); },
};
MOVES.gunga = (o, b) => YOGA.vagga(o, 0, 1, frac(b / 8));
function cross(o, s, k, v) { const g = sgn(s), q = o[s], a = other(s); q.y = pickv(v, 0.17, 0.25, 0.3) * k; q.x -= g * 0.06 * k; q.z = 0.05 * k; q.knee = 0.2 - 0.75 * k; q.tip = -0.3 * k; o.hx = -g * 0.03 * k; both(o, 0.6, 1.75, 0.42, 0); arm(o, a, v > 0 ? 0.55 : 0.72, v > 0 ? 1.9 : 0.2, v > 0 ? -0.35 : -0.35, v > 0 ? -0.5 : -0.75, k); arm(o, s, -0.2, 1.2, 0.35, 0.1, k); o.twist = g * 0.22 * k; }
function squat(o, deep, k) { wide(o, 0.15); for (const s of ['H', 'V']) Object.assign(o[s], { yaw: 0.28, knee: 0.45 }); o.hy -= deep * k; o.hz = -deep * 0.6 * k; o.tilt = 0.03 + deep * 2 * k; both(o, 0.3, 0.7, 0.24, 0.02); both(o, ...FRONT, k); o.nod = deep * 0.8 * k; }
function toes(o, tip, k) { for (const s of ['H', 'V']) o[s].tip = -tip * k; o.hy += 0.17 * sin(tip * k) - L.foot * (1 - cos(tip * k)); }
function jump(o, t, high) { const up = clamp(t, 0, 1); o.air = Math.max(o.air, high * 4 * up * (1 - up)); const near = 1 - Math.min(1, up * (1 - up) * 8); o.hy -= 0.045 * near; for (const s of ['H', 'V']) if (!o[s].y) o[s].tip = -0.55 * (1 - near); }
const wide = (o, x) => { o.H.x = x; o.V.x = -x; }, hips = (o, s) => { for (const n of s ? [s] : ['H', 'V']) arm(o, n, -0.25, 1.05, 1.05, -1.15); };
function step(o, b, high) { const s = Math.floor(b / 2) % 2 ? 'V' : 'H', k = hump(frac(b / 2)); o[s].y = high * k; o[s].tip = -0.3 * k; o.hx -= sgn(s) * 0.012 * k; }

/* ---------- Den lugna stunden ----------
   g = sidan: 1 höger, −1 vänster, 0 ingen. k = hur mycket av inandningen: 0 ute, 1 inne. t = andetag sedan ställningen började, e = −1 för den lättare varianten */
export const YOGA = {
  sta(o, g, k) { o.hy -= 0.004 * (1 - k); both(o, 0.05, 0.12, 0.24, 0.18); },
  axelcirklar(o, g, k, t, e) { const f = 2 * PI * t; if (e < 0) return both(o, 0.05 + 0.1 * cos(f), 0.15, 0.24 + 0.04 * sin(f), 0.18); both(o, 1.2 - 0.5 * cos(f), 1.95, 1.4 + 0.5 * sin(f), -1.2); },
  famnen(o, g, k, t, e) { const low = e < 0 ? 0.55 : 0; both(o, 1.3 - low, 0.55, 0.12, -1.35); both(o, 1.5 - low, 0.1, 4.5, 4.5, k); o.H.b += 0.12 * (1 - k); },
  vagga(o, g, k, t, e) { const w = sin(2 * PI * t), r = e < 0 ? 0.6 : 1; wide(o, 0.21); o.hx = 0.095 * w * r; o.hy -= 0.045 + 0.02 * Math.abs(w); o.lean = -0.05 * w * r; both(o, 0.15, 0.3, 0.45, 0.35); o.H.c += 0.25 * w * r; o.V.c -= 0.25 * w * r; },
  strackning(o, g, k, t, e) { both(o, ...(e < 0 ? [1.5, 0.1, 2.4, 2.4] : UP), 0.55 + 0.45 * k); o.hy += 0.002 * k; },
  sidostrackning(o, g, k, t, e) { const s = g >= 0 ? 'V' : 'H', near = other(s); wide(o, 0.15); o.lean = g * (e < 0 ? 0.13 : 0.24 + 0.04 * (1 - k)); o.hx = -g * 0.045; o.hy -= 0.012; hips(o, near); if (e < 0) hips(o, s); else arm(o, s, 2.9, 0.2, 0.95, 0.3); },
  krigare(o, g, k, t, e) { const s = g >= 0 ? 'H' : 'V', far = other(s), w = e < 0 ? 0.25 : 0.33; wide(o, w); Object.assign(o[s], { yaw: 1.25, knee: 1.5 }); Object.assign(o[far], { yaw: 0.25, knee: 0.4 }); o.hy -= (e < 0 ? 0.05 : 0.1) + 0.012 * (1 - k); o.hx = g * (e < 0 ? 0.05 : 0.1); if (e < 0) hips(o); else both(o, ...LEVEL); },
  gudinnan(o, g, k, t, e) { wide(o, e < 0 ? 0.24 : 0.31); for (const s of ['H', 'V']) Object.assign(o[s], { yaw: 0.8, knee: 1.5 }); o.hy -= (e < 0 ? 0.07 : 0.135) + 0.015 * (1 - k); if (e < 0) namaste(o); else both(o, 1.75, 1.35, 6, 0.35); },
  stolen(o, g, k, t, e) { const d = e < 0 ? 0.09 : 0.15 + 0.012 * (1 - k); wide(o, 0.11); o.hy -= d; o.hz = -d * 0.8; o.tilt = e < 0 ? 0.35 : 0.42; if (e < 0) both(o, 0.55, 0.4, 0.14, 0.02); else both(o, 1.75, 0.1, 0.14, 0.08); o.nod = 0.15; },
  tradet(o, g, k, t, e) { const s = g >= 0 ? 'H' : 'V', q = o[s]; Object.assign(q, { x: g * 0.07, z: 0.02, yaw: 1.1, knee: 1.9, tip: -0.75 }); if (e > 0) { q.y = 0.14; q.tip = -0.5; q.x = -g * 0.02; } o.hx = -g * 0.06; o.hy -= 0.008; namaste(o); if (e < 0) arm(o, s, 0.6, 0.6, 1.6, 1.6); },
  halv_fallning(o, g, k, t, e) { o.hy -= 0.05; o.hz = -0.11; wide(o, 0.14); o.tilt = e < 0 ? 0.35 : mix(0.95, 0.72, k); both(o, 0.38, 0.1, 0.12, 0.06); o.nod = mix(0.5, 0, k); },
  brostet(o, g, k, t, e) { o.hy -= 0.004 * (1 - k); if (e < 0) both(o, 0.05, 0.12, 0.24, 0.18); else namaste(o); },
};
const namaste = o => both(o, 0.5, 1.72, 0.42, -1.15);

/* Hållningen i en rörelse just nu */
export function rorelse(o, id, b, v = 0, per = 1, half = 0) { nolla(o); MOVES[id](o, Math.max(0, b), v, per, half); return o; }
/* Hållningen i en ställning. t = andetag sedan den började, k = andningen */
export function stallning(o, id, g, k, t, e = 0) { nolla(o); YOGA[id](o, g, k, t, e); return o; }

/* ---------- Från tal till leder ----------
   Svarar med riktningar i figurens egna sidor. Figuren står vänd mot den som tränar, så höger på skärmen är figurens vänstra sida.
   out.at = ledernas platser, som testerna gör en låtsaskropp av. */
const vec = () => ({ x: 0, y: 0, z: 0 }), set = (v, x, y, z, unit) => { const n = unit ? Math.hypot(x, y, z) || 1 : 1; v.x = x / n; v.y = y / n; v.z = z / n; return v; };
export const leder = () => ({ dirs: Object.fromEntries(['uarm', 'farm', 'thigh', 'shin'].flatMap(n => [n + 'L', n + 'R']).map(n => [n, vec()])), torso: vec(), shoulders: vec(), hip: vec(), foot: { L: 0, R: 0 }, toe: { L: 0, R: 0 }, down: { L: true, R: true }, air: 0, nod: 0, at: {} });
const ankle = vec(), joint = vec(), out3 = vec(), heel = q => q.y + L.foot * cos(q.tip) + 0.17 * Math.max(0, sin(-q.tip)) + 0.07 * Math.max(0, sin(q.tip));
export function led(o, r) {
  // Höften får aldrig vara högre än att benen når ner
  let hy = o.hy; for (const s of ['H', 'V']) { const q = o[s], dx = q.x - o.hx - sgn(s) * L.hip, dz = q.z - o.hz; if (q.y < 0.03) hy = Math.min(hy, heel(q) + Math.sqrt(Math.max(0.02, REACH * REACH - dx * dx - dz * dz))); }
  set(r.hip, -o.hx, hy, -o.hz); set(r.torso, -o.lean, cos(o.tilt), -sin(o.tilt), true); set(r.shoulders, cos(o.twist), 0, sin(o.twist), true); r.air = o.air; r.nod = o.nod;
  for (const s of ['H', 'V']) {
    const n = s === 'H' ? 'L' : 'R', w = s === 'H' ? -1 : 1, q = o[s];                          // w = figurens sida: vänster är minus
    set(ankle, -q.x, heel(q), -q.z); set(joint, r.hip.x + w * L.hip, hy, r.hip.z); bend(r.dirs['thigh' + n], r.dirs['shin' + n], joint, ankle, set(out3, w * q.knee, 0.1, -1), L.thigh, L.shin);
    set(r.dirs['uarm' + n], w * q.c, -cos(q.a), -sin(q.a), true); set(r.dirs['farm' + n], w * q.d, -cos(q.a + q.b), -sin(q.a + q.b), true); r.foot[n] = q.tip; r.toe[n] = -w * q.yaw; r.down[n] = q.y < 0.02 && o.air < 0.01;
    const a = r.at, up = L.torso - 0.08, sh = a['axel' + s] ??= vec(), el = a['armbage' + s] ??= vec(), ha = a['hand' + s] ??= vec(), hi = a['hoft' + s] ??= vec(), kn = a['kna' + s] ??= vec(), an = a['ankel' + s] ??= vec(), add = (to, from, d, len) => set(to, from.x + d.x * len, from.y + d.y * len, from.z + d.z * len);
    set(sh, r.hip.x + r.torso.x * up + r.shoulders.x * w * L.shoulder, hy + r.torso.y * up + o.air, r.hip.z + r.torso.z * up + r.shoulders.z * w * L.shoulder); add(el, sh, r.dirs['uarm' + n], L.uarm); add(ha, el, r.dirs['farm' + n], L.farm);
    set(hi, joint.x, hy + o.air, joint.z); add(kn, hi, r.dirs['thigh' + n], L.thigh); add(an, kn, r.dirs['shin' + n], L.shin);
  }
  return r;
}
