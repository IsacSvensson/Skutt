/* Hållningar: så rör sig figurernas ben, armar och bål. Rena beräkningar utan grafik, så att de kan testas och delas.
   En hållning har tre delar som var för sig skriver vinklar (radianer) i en lista:
     leg(o, c): [lår framåt, knäets böjning, ben utåt, fotens lutning (− = tån ned)]
     arm(o, c): [överarm framåt, armbågens böjning, arm utåt, underarm utåt]
     body(o, c): [lutning framåt, lutning i sidled, axlarnas vridning, nick (+ = nedåt), huvudets vridning, huvudet på sned, extra höjd i meter]
   c = { s: sida (−1 vänster, 1 höger), f: var i steget benet är (0 till 1, 0 = foten slår i), g: samma för figuren, t: sekunder, p: figurens läge } */
import { clamp, mix, smooth } from './util.js';

const PI = Math.PI, sin = Math.sin, cos = Math.cos, TAU = PI * 2;
const set = (o, a, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0) => { o[0] = a; o[1] = b; o[2] = c; o[3] = d; if (o.length > 4) { o[4] = e; o[5] = f; o[6] = g; } };
/* En mjuk slinga genom punkterna [tid 0 till 1, värde], uppslagen i en färdig tabell */
export function cycle(points, n = 64) {
  const list = points.length, table = new Float32Array(n + 1);
  const at = i => { const k = ((i % list) + list) % list; return [points[k][0] + Math.floor(i / list), points[k][1]]; };
  for (let j = 0; j <= n; j++) {
    const t = j / n % 1; let i = -1; while (at(i + 1)[0] <= t) i++;
    const [t0, v0] = at(i - 1), [t1, v1] = at(i), [t2, v2] = at(i + 1), [t3, v3] = at(i + 2), k = (t - t1) / (t2 - t1), m1 = (v2 - v0) / (t2 - t0) * (t2 - t1), m2 = (v3 - v1) / (t3 - t1) * (t2 - t1), k2 = k * k, k3 = k2 * k;
    table[j] = (2 * k3 - 3 * k2 + 1) * v1 + (k3 - 2 * k2 + k) * m1 + (3 * k2 - 2 * k3) * v2 + (k3 - k2) * m2;
  }
  return f => { const x = (f - Math.floor(f)) * n, i = Math.floor(x); return table[i] + (table[i + 1] - table[i]) * (x - i); };
}

/* Löpsteget: foten slår i vid 0, trycker ifrån vid 0.38 och svingar fram böjd */
const THIGH = cycle([[0, 0.6], [0.1, 0.4], [0.2, 0.1], [0.3, -0.26], [0.38, -0.52], [0.48, -0.42], [0.6, 0.12], [0.72, 0.74], [0.84, 1.04], [0.93, 0.88]]);
const KNEE = cycle([[0, 0.28], [0.1, 0.55], [0.2, 0.55], [0.3, 0.32], [0.38, 0.34], [0.48, 1.05], [0.6, 1.8], [0.72, 1.72], [0.84, 0.95], [0.93, 0.42]]);
const FOOT = cycle([[0, 0.3], [0.08, 0.04], [0.2, 0], [0.29, -0.3], [0.38, -0.95], [0.5, -1.35], [0.64, -1], [0.8, -0.1], [0.92, 0.35]]);
const wave = (f, k = 1) => sin(f * TAU * k);
/* Svävet mellan stegen, när ingen fot är i marken */
export const float = f => { const k = (f * 2) % 1, d = Math.abs(k - 0.88); return Math.max(0, cos(Math.min(1, Math.min(d, 1 - d) / 0.2) * PI / 2)); };

/* Från −1 till 1 och tillbaka med ett ryck, och stilla däremellan */
const jerk = (x, part = 0.42) => { const n = Math.floor(x), k = smooth(0, part, x - n) * 2 - 1; return n % 2 ? k : -k; };

export const POSES = {
  spring: {
    leg: (o, c) => set(o, THIGH(c.f), KNEE(c.f), 0.04, FOOT(c.f)),
    arm: (o, c) => { const a = THIGH(c.f + 0.03); set(o, -1.08 * (a - 0.14), 1.5 + 0.4 * (0.3 - a), 0.36 + 0.14 * Math.max(0, a), 0.16 * Math.max(0, a) - 0.3 * Math.max(0, 0.4 - a)); },
    body: (o, c) => set(o, 0.15 + 0.03 * wave(c.g, 2), -0.06 * wave(c.g + 0.06), -0.22 * wave(c.g + 0.25), 0.05 + 0.05 * wave(c.g + 0.1, 2), 0.04 * wave(c.g + 0.25), 0.06 * wave(c.g + 0.06), 0.055 * float(c.g)),
  },
  /* Tre hopp att välja på: häcksprång, hopkrupen och stjärna */
  hoppa: {
    leg: (o, c) => { const lead = c.s === (c.p.hopSide ?? -1), k = c.p.hop ?? 0; if (k === 1) set(o, 1.35, 1.95, 0.16, -0.5); else if (k === 2) set(o, 0.3, 0.55, 0.62, -0.6); else lead ? set(o, 1.32, 0.62, 0.08, 0.25) : set(o, -0.62, 1.15, 0.1, -1.2); },
    arm: (o, c) => { const lead = c.s === (c.p.hopSide ?? -1), k = c.p.hop ?? 0; if (k === 1) set(o, 2.2, 0.5, 0.7, 0.3); else if (k === 2) set(o, 2.5, 0.15, 1.5, 1.2); else lead ? set(o, 0.2, 1.1, 0.75, 0.3) : set(o, 2.75, 0.2, 0.35, 0.1); },
    body: (o, c) => set(o, c.p.hop === 1 ? 0.22 : 0.02, 0, c.p.hop ? 0 : 0.28 * (c.p.hopSide ?? -1), -0.16, 0, 0, 0),
  },
  /* På väg ned: benen söker marken och armarna håller balansen */
  falla: { leg: (o, c) => set(o, c.s < 0 ? 0.62 : 0.3, 0.55, 0.12, 0.05), arm: (o, c) => set(o, 0.5, 0.7, 1.35, 0.9 + 0.3 * sin(c.t * 19)), body: o => set(o, 0.12, 0, 0, 0.18) },
  ducka: {
    leg: (o, c) => set(o, 1.32 + 0.24 * wave(c.f), 2.08 + 0.12 * wave(c.f), 0.16, -0.12 + 0.2 * wave(c.f)),
    arm: (o, c) => set(o, 0.62 - 0.35 * wave(c.f), 1.35, 0.5, 0.1), body: (o, c) => set(o, 0.78, 0, 0.12 * wave(c.g), -0.5),
  },
  flyga: { leg: (o, c) => set(o, -0.2 + 0.07 * sin(c.t * 5 + c.s), 0.2, 0.1, -1.2), arm: (o, c) => set(o, 0.2, 0, 5, 5 + sin(c.t * 9) * 0.6), body: (o, c) => set(o, 0.9, 0, 0, -0.7) },
  /* Står still och andas. Vikten flyttas långsamt mellan benen. */
  vila: {
    leg: (o, c) => { const w = sin(c.t * 0.55); set(o, 0.05 + 0.05 * Math.max(0, w * c.s), 0.08 + 0.12 * Math.max(0, w * c.s), 0.13 - 0.07 * w * c.s, 0); },
    arm: (o, c) => set(o, 0.08 + 0.04 * sin(c.t * 1.9), 0.32 + 0.05 * sin(c.t * 1.9), 0.36 + 0.05 * sin(c.t * 1.9), 0.18),
    body: (o, c) => { const w = sin(c.t * 0.55); set(o, 0.02 * sin(c.t * 1.9), 0.05 * w, 0.05 * w, 0.02 * sin(c.t * 1.9 - 0.6), 0.16 * sin(c.t * 0.41), -0.07 * w, 0.008 * sin(c.t * 1.9)); },
  },
  /* Gester när figuren står still. k = hur långt gesten har kommit, 0 till 1. */
  vinka: { arm: (o, c) => (c.s > 0 ? set(o, 2.6, 0.35, 1.1, 0.35 + 0.95 * sin(c.t * 11)) : set(o, 0.1, 0.3, 0.42, 0.2)), body: (o, c) => set(o, -0.03, -0.09, 0, 0, 0, 0.17, 0) },
  stracka: { leg: (o, c) => set(o, 0, 0, 0.12, -0.5 * smooth(0.2, 0.5, c.k)), arm: (o, c) => set(o, 3.0, 0.12, 0.3, -0.25), body: (o, c) => set(o, -0.14, 0.13 * sin(c.k * TAU), 0, -0.3, 0, 0, 0) },
  jubel: { leg: (o, c) => { const h = Math.abs(sin(c.t * 7)); set(o, 0.35 * h, 0.7 * h, 0.14, -0.7 * h); }, arm: (o, c) => set(o, 2.7, 0.38 + 0.36 * sin(c.t * 14), 0.85, 0.25), body: (o, c) => set(o, -0.05, 0.06 * sin(c.t * 7), 0, -0.14, 0, 0.08 * sin(c.t * 7), 0.11 * Math.abs(sin(c.t * 7))) },
  dansa: {
    leg: (o, c) => { const b = Math.abs(sin(c.t * 5.2)), k = Math.max(0, sin(c.t * 5.2) * c.s); set(o, 0.2 + 0.5 * k, 0.4 + 0.9 * k + 0.18 * b, 0.2, -0.5 * k); },
    arm: (o, c) => { const k = sin(c.t * 5.2 + (c.s > 0 ? 0 : PI)); set(o, 1.2 + 0.7 * k, 1.5, 0.75, 0.5 * k * c.s); },
    body: (o, c) => set(o, 0.05, 0.17 * sin(c.t * 5.2), 0.34 * sin(c.t * 5.2), 0.09 * sin(c.t * 10.4), 0, -0.2 * sin(c.t * 5.2), 0),
  },
  /* Segerdanserna från butiken. Snurren i piruetten sköts av avatar.js. */
  snurra: { leg: (o, c) => (c.s < 0 ? set(o, 0.02, 0.05, 0.03, -0.62) : set(o, 0.85, 1.75, 0.42, -1.1)), arm: (o, c) => set(o, 2.72, 0.62, 0.55 + 0.04 * sin(c.t * 5), -0.28), body: (o, c) => set(o, -0.05, 0.03 * sin(c.t * 4), 0, -0.12, 0, 0, 0) },
  /* Armarna i rät vinkel, en upp och en ned, och de byter plats med ett ryck. Huvudet vrids för sig. */
  robot: {
    leg: (o, c) => { const k = Math.max(0, jerk(c.t * 1.9) * c.s); set(o, 0.55 * k, 1.0 * k, 0.14, -0.45 * k); }, arm: (o, c) => { const k = 0.5 + 0.5 * jerk(c.t * 1.9) * c.s; set(o, 0.6 * k, 2.5 * k, 5, 0.1); },
    body: (o, c) => { const v = jerk(c.t * 1.9); set(o, 0, 0.1 * v, 0.26 * v, 0, 0.6 * jerk(c.t * 1.9 / 2 + 0.25), 0, 0); },
  },
  /* Ena handen i sidan, den andra pekar upp mot taket och ned mot golvet. Armarna byts efter fyra slag. */
  disko: {
    leg: (o, c) => { const b = Math.abs(sin(c.t * 4.6)), k = Math.max(0, sin(c.t * 4.6) * c.s); set(o, 0.12 + 0.3 * k, 0.24 + 0.55 * k + 0.14 * b, 0.26, -0.35 * k); },
    arm: (o, c) => { const w = 0.5 - 0.5 * jerk(c.t * 4.6 / PI / 4, 0.14) * c.s, k = smooth(-0.6, 0.6, sin(c.t * 4.6)); set(o, mix(0.3, mix(0.75, 2.65, k), w), mix(1.7, 0.08, w), mix(0.85, mix(-0.75, 1.15, k), w), mix(-0.85, mix(-0.8, 1.1, k), w)); },
    body: (o, c) => { const w = sin(c.t * 4.6); set(o, 0, 0.16 * w, 0.2 * w, -0.08 + 0.07 * sin(c.t * 9.2), 0, -0.15 * w, 0); },
  },
  peka: { arm: (o, c) => (c.s > 0 ? set(o, 1.45, 0.06, -0.25, -0.25) : set(o, -0.15, 2.0, 0.95, -0.9)), body: (o, c) => set(o, -0.06, 0.05, 0.22, 0, -0.1, 0.1, 0) },
  tuta: { arm: (o, c) => set(o, 0.5, 1.55 + 0.1 * sin(c.t * 6), 0.7, -0.75), leg: (o, c) => set(o, 0.02, 0.05, 0.2, 0), body: (o, c) => set(o, -0.04, 0.04 * sin(c.t * 3), 0, 0.06 * sin(c.t * 6), 0.2 * sin(c.t * 1.4), 0.1, 0) },   // händerna i sidan
  pusta: { leg: (o, c) => set(o, 0.42, 0.75, 0.16, 0), arm: (o, c) => set(o, 0.55, 0.2, 0.16, 0.08), body: (o, c) => set(o, 0.62 + 0.05 * sin(c.t * 6), 0, 0, -0.35 + 0.05 * sin(c.t * 6 - 0.8), 0, 0, 0) },
  jogga: { leg: (o, c) => { const k = Math.max(0, sin(c.t * 11 + (c.s > 0 ? 0 : PI))); set(o, 0.95 * k, 1.5 * k, 0.06, -0.7 * k); }, arm: (o, c) => set(o, 0.75 * sin(c.t * 11 + (c.s > 0 ? PI : 0)), 1.5, 0.22, -0.2), body: (o, c) => set(o, 0.06, 0, 0.12 * sin(c.t * 11), 0, 0, 0, 0.03 * Math.abs(sin(c.t * 11))) },
  /* Färdmedel */
  /* Brädor. Figuren står i sidled (se bradan/stans.js), så här betyder framåt "åt tårna till" och utåt "längs brädan". Benen räknas ut så att fötterna står på däcket.
     way = 1 regular eller −1 goofy, push = hur mycket foten sparkar, kick = var i sparken den är. */
  rulla: {
    arm: (o, c) => { const k = c.p.push ?? 0, f = c.p.kick ?? 0, w = c.p.way ?? 1, front = c.s === -w, b = 0.05 * sin(c.t * 2.3 + c.s); set(o, mix(front ? 0.3 : 0.18, 0.3 + 0.7 * (front ? -1 : 1) * cos(f * TAU), k) + b, mix(front ? 0.55 : 0.75, 0.8, k), mix(front ? 0.7 : 0.62, 0.42, k), mix(front ? 0.55 : 0.4, 0.2, k)); },
    body: (o, c) => { const k = c.p.push ?? 0, w = c.p.way ?? 1; set(o, 0.2 + 0.26 * k, -0.06 * w * (1 - k) + 0.02 * sin(c.t * 1.7), -0.34 * w * (1 - k), 0.02 - 0.12 * k, 0, 0, 0); },
  },
  /* Djupt nere över brädan, med magen mot knäna och främre armen framåt */
  hukad: { arm: (o, c) => { const front = c.s === -(c.p.way ?? 1); return front ? set(o, 0.75, 0.3, 0.95, 0.9) : set(o, 0.2, 0.7, 0.9, 0.6); }, body: (o, c) => { const w = c.p.way ?? 1; set(o, 0.78, -0.3 * w, -0.3 * w, -0.3, 0, 0, 0); } },
  /* På bakhjulen: vikten över tailen, armarna ut längs brädan som en lindansare */
  manual: {
    arm: (o, c) => set(o, 0.16 + 0.16 * sin(c.t * 4.1 + c.s), 0.16, 2.6 + 0.6 * c.s * sin(c.t * 2.9), 2.5 + 0.8 * c.s * sin(c.t * 2.9)), body: (o, c) => { const w = c.p.way ?? 1; set(o, 0.12, 0.1 * w + 0.07 * sin(c.t * 2.9), -0.2 * w, 0.02, 0, -0.08 * sin(c.t * 2.9), 0); },
  },
  /* På räcket: brädan ligger tvärs över röret, lågt, bredbent och med armarna ut. swing = åt vilket håll figuren är på väg att ramla, −1 till 1. */
  grind: {
    arm: (o, c) => { const v = c.p.swing ?? 0, k = Math.abs(v); set(o, 0.2 + 0.9 * k * sin(c.t * 13 + c.s * 1.4), 0.2, 2.4 - 1.2 * v * c.s, 2.2 - 1.4 * v * c.s); },
    body: (o, c) => { const v = c.p.swing ?? 0; set(o, 0.26, 0.3 * v, 0, -0.1, 0, -0.32 * v, 0); },
  },
  /* I luften: knäna uppe och armarna ut, och en Indy där bakre handen tar i brädans kant mellan fötterna */
  ollie: { arm: (o, c) => { const front = c.s === -(c.p.way ?? 1); set(o, front ? 0.55 : 0.4, 0.35, front ? 1.7 : 1.35, (front ? 1.5 : 1.1) + 0.2 * sin(c.t * 9)); }, body: (o, c) => { const w = c.p.way ?? 1; set(o, 0.34, -0.05 * w, -0.24 * w, -0.1, 0, 0, 0); } },
  grabb: { arm: (o, c) => (c.s === (c.p.way ?? 1) ? set(o, 0.62, 0.02, -0.12, -0.1) : set(o, 1.6, 0.25, 1.9, 1.7)), body: (o, c) => { const w = c.p.way ?? 1; set(o, 0.95, 0.06 * w, 0.1 * w, -0.5, 0, 0, 0); } },
  kickbike: { leg: (o, c) => (c.s < 0 ? set(o, 0.2, 0.35, 0, 0) : set(o, 0.1 + 0.65 * wave(c.f), 0.3 + 0.35 * Math.max(0, wave(c.f)), 0.12, -0.2 + 0.4 * wave(c.f))), arm: o => set(o, 1.08, 0.42, 0.02, 0), body: (o, c) => set(o, 0.22, 0, 0, -0.08) },
  cykel: { leg: (o, c) => set(o, 1.0 + 0.36 * wave(c.f), 1.12 + 0.36 * cos(c.f * TAU), 0.04, -0.15), arm: o => set(o, 1.08, 0.42, 0.02, 0), body: (o, c) => set(o, 0.42, 0.04 * wave(c.g), 0, -0.28) },
  inlines: { leg: (o, c) => { const w = wave(c.f), k = Math.max(0, w); set(o, 0.45 - 0.55 * k, 0.75 - 0.4 * k, 0.12 + 0.35 * k, 0); }, arm: (o, c) => set(o, 0.6 * wave(c.f), 0.5, 0.75, 0.3), body: (o, c) => set(o, 0.42, 0.08 * wave(c.g), 0.2 * wave(c.g), -0.24) },
  // Högerhanden håller lyktan framför kroppen och lyfter den högt när tuck går mot 1
  lykta: { arm: (o, c) => { const k = c.p.tuck ?? 0; c.s > 0 ? set(o, mix(0.95, 2.75, k), mix(0.35, 0.22, k), mix(0.75, 0.2, k), 0) : set(o, 0.35 + 0.35 * wave(c.f), 0.45, 1.15, 0.7); }, body: (o, c) => set(o, 0.1, 0.12 * sin(c.t * 1.9), 0, -0.05) },
  /* Störtlopp: lågt och hopsjunket, med stavarna bakåt */
  skidor: {
    leg: (o, c) => { const k = c.p.duck ?? 0; set(o, 0.95 + 0.62 * k, 1.45 + 0.85 * k + 0.08 * sin(c.t * 13), 0.1 + 0.05 * c.s * clamp((c.p.vx ?? 0) * 0.1, -1, 1), 0); },
    arm: (o, c) => { const k = c.p.duck ?? 0; set(o, -0.25 + 0.75 * k, 1.35 + 0.5 * k, 0.5 - 0.35 * k, 0.1 - 0.3 * k); }, body: (o, c) => { const k = c.p.duck ?? 0; set(o, 0.72 + 0.42 * k, 0, 0, -0.42 - 0.4 * k); },
  },
  /* Backhoppet: rak kropp som ligger på luften, med skidorna i ett V och armarna längs sidorna */
  skidhopp: { leg: (o, c) => set(o, 0.12, 0.1, 0.16, 1.15 + 0.05 * sin(c.t * 17)), arm: (o, c) => set(o, -0.2, 0.08, 0.42 + 0.06 * sin(c.t * 15 + c.s), 0.3), body: (o, c) => set(o, 0.12, 0, 0, -0.62) },
  /* Hänger i en gungande lian med en ögla i varje hand. swing = −1 bakåt, 1 framåt. Benen sparkar fart. */
  lian: {
    leg: (o, c) => { const v = c.p.swing ?? 0; set(o, 0.3 + 0.85 * v + 0.14 * c.s, 0.5 - 0.3 * v, 0.12, -0.7); }, arm: (o, c) => set(o, 2.78 - 0.2 * (c.p.swing ?? 0), 0.12, 0.8, 0.62),
    body: (o, c) => { const v = c.p.swing ?? 0; set(o, -0.42 * v, 0.05 * sin(c.t * 3), 0, 0.3 * v, 0, 0.05 * sin(c.t * 3), 0); },
  },
  /* Studsmatta: utsträckt på väg upp, hopkrupen i toppen */
  studs: { leg: (o, c) => { const k = c.p.tuck ?? 0; set(o, mix(0.05, 1.3, k), mix(0.1, 1.9, k), 0.22, -0.8); }, arm: (o, c) => { const k = c.p.tuck ?? 0; set(o, mix(2.7, 0.9, k), mix(0.2, 1.1, k), mix(0.8, 1.5, k), 0.6); }, body: (o, c) => set(o, 0.1 * (c.p.tuck ?? 0), 0, 0, -0.1) },
  /* Trumsolo: tuck = vänster slag, swing = höger slag, från 0 (uppe) till 1 (nere) */
  trumma: { leg: (o, c) => set(o, 0.12 + 0.1 * Math.max(0, sin(c.t * 10 + c.s)), 0.35, 0.3, 0.1), arm: (o, c) => { const k = (c.s < 0 ? c.p.tuck : c.p.swing) ?? 0; set(o, mix(2.1, 0.95, k), mix(0.9, 0.75, k), 0.5, 0.1); }, body: (o, c) => set(o, 0.12, 0.08 * sin(c.t * 5), 0, 0.16 * sin(c.t * 10), 0, 0.12 * sin(c.t * 5)) },
  /* Bär något stort ovanför huvudet. tuck = hur tungt det är. */
  bar: { arm: (o, c) => { const k = c.p.tuck ?? 0; set(o, 3.02 + 0.04 * k * sin(c.t * 23 + c.s), 0.16 + 0.2 * k, 0.5 + 0.12 * k, 0.24); }, body: (o, c) => { const k = c.p.tuck ?? 0; set(o, -0.1 * k, 0.1 * k * sin(c.t * 4.2), 0, -0.24, 0, 0, -0.05 * k); } },
  /* Har just slungat i väg det med hela kroppen */
  slunga: { arm: (o, c) => set(o, 1.25, 0.1, 0.12, -0.1), body: (o, c) => set(o, 0.62, 0, 0, -0.55) },
  /* Glider ned för en stång med armar och ben runt den */
  stang: { leg: (o, c) => set(o, 1.05 + 0.12 * c.s, 1.5, 0.3, -0.3), arm: (o, c) => set(o, 1.95 + 0.35 * c.s, 0.35, -0.06, -0.12), body: (o, c) => set(o, -0.12, 0, 0, 0.25, 0, 0.1 * sin(c.t * 5)) },
};

/* Personligheten följer frisyren: vilka gester figuren gärna gör, och hur minen är när den väntar */
export const TRAITS = {
  kort: { mood: 'glad', gestures: ['jogga', 'stracka', 'vinka', 'peka'], moods: { jogga: 'fokus', stracka: 'trott', vinka: 'glad', peka: 'bus' } },
  lockar: { mood: 'nojd', gestures: ['dansa', 'vinka', 'jubel', 'tuta'], moods: { dansa: 'sjunger', vinka: 'skratt', jubel: 'skratt', tuta: 'stolt' } },
  flator: { mood: 'bus', gestures: ['jubel', 'peka', 'dansa', 'vinka'], moods: { jubel: 'wow', peka: 'bus', dansa: 'skratt', vinka: 'glad' } },
  hastsvans: { mood: 'stolt', gestures: ['tuta', 'peka', 'stracka', 'vinka'], moods: { tuta: 'stolt', peka: 'bus', stracka: 'nojd', vinka: 'glad' } },
};
export { mix };
