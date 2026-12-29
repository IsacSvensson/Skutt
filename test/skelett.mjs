/* En påhittad kropp för träningens tester: figurens egna hållningar görs om till MediaPipes 33 punkter, med darr, missade leder och en egen storlek på rörelserna.
   Den rör sig alltså som figuren visar. Hur säkert en riktig kropp räknas måste provas framför kameran. */
import { hallning, blanda, led, leder, nolla, rorelse, stallning } from '../public/js/traning/hallningar.js';

/* Slump med frö, så att testerna blir likadana varje gång */
export const slump = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const POINTS = { axel: [12, 11], armbage: [14, 13], hand: [16, 15], hoft: [24, 23], kna: [26, 25], ankel: [28, 27] };
export const ASPECT = 640 / 480;
/* storlek = kroppslängden i bildhöjder, omfang = hur stora rörelserna är, brus = darr i bildhöjder, x = var man står, sett som i en spegel */
export function kropp({ storlek = 0.55, omfang = 1, brus = 0.0025, random = Math.random, x = 0, hojd = 0.9 } = {}) {
  const o = hallning(), rest = hallning(), r = leder(), still = leder(), noise = () => (random() + random() + random() - 1.5) * 2 * brus, me = { x, omfang };
  led(rest, still); const scale = storlek / (still.at.axelH.y - (still.at.ankelH.y + still.at.ankelV.y) / 2);
  function points() {
    nolla(rest); blanda(rest, o, me.omfang); led(rest, r); const p = Array.from({ length: 33 }, () => null), put = (i, q) => { p[i] = { x: 0.5 - (-q.x * scale + me.x * storlek) / ASPECT + noise(), y: hojd - q.y * scale + noise(), z: 0, visibility: 0.95 }; };
    for (const n in POINTS) POINTS[n].forEach((i, j) => put(i, r.at[n + 'HV'[j]]));
    const mid = { x: (r.at.axelH.x + r.at.axelV.x) / 2 + r.torso.x * 0.2, y: (r.at.axelH.y + r.at.axelV.y) / 2 + r.torso.y * 0.2 }; for (let i = 0; i < 33; i++) if (!p[i]) put(i, { x: mid.x + ([7].includes(i) ? 0.06 : [8].includes(i) ? -0.06 : 0), y: mid.y });
    return p;
  }
  return Object.assign(me, { gor(...a) { rorelse(o, ...a); return points(); }, star(...a) { stallning(o, ...a); return points(); }, still() { nolla(o); return points(); } });
}
