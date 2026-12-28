/* Låtarna i träningen räknas ut ur ett frö i stället för att spelas in: tonart, ackord, bas, trummor och en liten melodi. Varje låt är 32 takter.
   Samma ackord och trummor kommer aldrig tillbaka inom fyra låtar, så att 30 minuter inte låter likadant hela tiden. Bara noter, inget ljud, så allt går att prova i Node. */
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* Ackordens grundtoner i halvtoner från tonarten. m = moll */
const FOLJDER = [[0, 7, 9, 5], [9, 5, 0, 7], [0, 9, 5, 7], [0, 5, 9, 7], [5, 7, 9, 0], [0, 4, 5, 7], [9, 7, 5, 7], [0, 5, 2, 7]], MOLL = [2, 4, 9];
/* En takt är 16 sextondelar. Bas: 1 = grundton, 2 = oktav upp, 3 = kvint. */
const BAS = ['1...1...1...1...', '1..1..1.1..1..1.', '1...2...1...2...', '1.1.2.1.1.1.2.1.', '1..13...1..1.3..', '1.....1.1...3...'];
const TRUMMOR = [
  { bas: 'x...x...x...x...', klapp: '....x.......x...', hat: '..x...x...x...x.' }, { bas: 'x...x...x...x.x.', klapp: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' }, { bas: 'x.....x.x.......', klapp: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
  { bas: 'x...x...x...x...', klapp: '....x..x....x...', hat: '..xx..xx..xx..xx' }, { bas: 'x..x..x.x...x...', klapp: '....x.......x..x', hat: '..x...x...x...x.' }, { bas: 'x...x...x...x...', klapp: '............x...', hat: 'x..xx..xx..xx.x.' } ];
const RYTM = ['x..x..x.x.......', 'x...x.x...x.....', '..x...x...x.x...', 'x.x...x.x...x...', 'x.....x.....x.x.', '....x.x.x.....x.'], SKALA = [0, 2, 4, 7, 9, 12, 14, 16];
export const TAKTER = 32, STEG = 16;

/* Låt nummer n i ett pass med ett visst frö. before = de senaste låtarna. */
export function lat(seed, before = []) {
  const r = dice(seed), pick = (list, key) => { const used = before.slice(-3).map(l => l.val[key]), free = list.map((_, i) => i).filter(i => !used.includes(i)); return free[Math.floor(r() * free.length)]; };
  const val = { ton: pick([-5, -3, -2, 0, 2, 3, 5], 'ton'), ackord: pick(FOLJDER, 'ackord'), bas: pick(BAS, 'bas'), trum: pick(TRUMMOR, 'trum'), rytm: pick(RYTM, 'rytm'), klang: pick([0, 1, 2, 3], 'klang') };
  // Melodin går stegvis i en femtonsskala: två takter som upprepas, med ett annat slut varannan gång
  const line = end => { let at = 2 + Math.floor(r() * 3); return [RYTM[val.rytm], RYTM[(val.rytm + 1 + end) % RYTM.length]].map(bar => [...bar].map(c => { if (c !== 'x') return null; at = Math.max(0, Math.min(SKALA.length - 1, at + Math.floor(r() * 5) - 2)); return SKALA[at]; })); };
  const a = line(0), b = line(1), c = line(2);
  return { seed, val, ton: [-5, -3, -2, 0, 2, 3, 5][val.ton], ackord: FOLJDER[val.ackord], bas: BAS[val.bas], trum: TRUMMOR[val.trum], klang: val.klang, delar: { a, b, c } };
}
/* Det som låter på en sextondel. step räknas från låtens början. kraft: 1 = marsch, 2 = rörelse, då kommer klapp och melodi också. */
export function noter(l, step, kraft = 2) {
  const bar = Math.floor(step / STEG), i = step % STEG, out = [], root = l.ackord[bar % 4], minor = MOLL.includes(root), t = l.trum, part = Math.floor(bar / 8), quiet = part === 2 && bar % 8 < 4;      // mitt i låten vilar trummorna i fyra takter
  if (t.bas[i] === 'x' && !quiet) out.push({ vad: 'kick', vol: i ? 0.8 : 1 }); if (t.hat[i] === 'x') out.push({ vad: 'hat', vol: i % 4 === 2 ? 1 : 0.6 });
  if (quiet && i % 4 === 0) out.push({ vad: 'kick', vol: 0.5 });                         // takten ska alltid gå att höra
  const b = l.bas[i]; if (b !== '.') out.push({ vad: 'bas', n: l.ton + root - 12 + (b === '2' ? 12 : b === '3' ? 7 : 0), len: 1.6 });
  if (i === 0) for (const n of [0, minor ? 3 : 4, 7]) out.push({ vad: 'ackord', n: l.ton + (root + n) % 12, len: 15 });
  if (kraft > 1) { if (t.klapp[i] === 'x') out.push({ vad: 'klapp', vol: 1 }); const lines = [l.delar.a, l.delar.b, l.delar.a, l.delar.c][part], m = lines[bar % 2]?.[i]; if (m !== null && m !== undefined && !(bar % 8 > 5 && part === 0)) out.push({ vad: 'melodi', n: l.ton + m + (part === 3 ? 12 : 0), len: 3 }); if (bar % 8 === 7 && i >= 12) out.push({ vad: 'klapp', vol: 0.4 + (i - 12) * 0.15 }); }
  return out;
}
