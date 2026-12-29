/* Träningens egna mått ur kamerabilden. PoseReader i reader.js flyttar sitt normalläge när någon är låg länge, och då går det inte att mäta ett knäböj.
   Här ligger normalläget fast och följer bara långsamt med medan man går på stället. H är höger sida och V vänster, och x är spegelvänt, som på skärmen. */
import { CONFIG } from '../config.js';
import { clamp, mix } from '../util.js';

const T = CONFIG.traning, JOINTS = { axel: [12, 11], armbage: [14, 13], hand: [16, 15], hoft: [24, 23], kna: [26, 25], ankel: [28, 27], ora: [8, 7] };

/* Normalläget från kalibreringen. body = axel till ankel i bildhöjder, ben = höft till ankel som andel av det, x = var man står */
export class Grund {
  constructor(b) { this.body = b.body; this.x = b.x * b.aspect; this.y = b.y; this.ben = clamp((b.y + b.body - b.hipY) / b.body, 0.5, 0.75); this.gap = 0.2; }
  /* Medan man går på stället: den som har tagit ett steg framåt ser större ut, och då ändras måttstocken med */
  folj(m, dt) { if (!m.feet || !m.hips) return; const k = Math.min(1, dt / T.mat.folj); this.body = mix(this.body, clamp(m.tall * this.body, this.body * 0.8, this.body * 1.25), k); this.ben = mix(this.ben, clamp(m.ben, 0.5, 0.75), k); this.gap = mix(this.gap, clamp(m.gap, 0.05, 0.4), k); }
}

/* p = MediaPipes 33 punkter. Alla mått är andelar av kroppslängden. */
export function matt(p, aspect, g) {
  const V = T.mat.syns, K = g.body, at = {}, seen = {};
  for (const n in JOINTS) JOINTS[n].forEach((i, j) => { const k = n + 'HV'[j], q = p[i]; at[k] = { x: (1 - q.x) * aspect / K, y: q.y / K }; seen[k] = q.visibility > V && q.y < 1.03 && q.y > -0.05; });
  const both = n => seen[n + 'H'] && seen[n + 'V'], mid = (n, k) => (at[n + 'H'][k] + at[n + 'V'][k]) / 2, up = (a, b) => at[b].y - at[a].y;      // up(a, b) = hur mycket högre a är än b
  const feet = both('ankel'), knees = both('kna'), hips = both('hoft'), m = { at, seen, feet, knees, hips, x: hips ? mid('hoft', 'x') : mid('axel', 'x'), y: mid('axel', 'y') };
  m.tall = feet ? mid('ankel', 'y') - m.y : 1; m.gap = feet ? Math.abs(at.ankelH.x - at.ankelV.x) : 0; m.ben = feet && hips ? (Math.max(at.ankelH.y, at.ankelV.y) - mid('hoft', 'y')) : g.ben;
  m.low = feet && hips ? 1 - m.ben / g.ben : 0;                                     // hur mycket höften har sjunkit, av benens längd
  // Vilket ben är högst? + = höger. Knät och foten säger samma sak, så tillsammans hörs steget tydligare än darret.
  m.steg = (knees ? up('knaH', 'knaV') : 0) + (feet ? T.steg.fot * up('ankelH', 'ankelV') : 0); m.legs = knees || feet;
  const w = s => (seen['hand' + s] ? up('hand' + s, 'axel' + s) : null), e = s => (seen['armbage' + s] ? up('armbage' + s, 'axel' + s) : null), most = (...l) => { const q = l.filter(v => v !== null); return q.length ? Math.max(...q) : null; };
  m.hand = most(w('H'), w('V')); m.armbage = most(e('H'), e('V'));
  // Hur mycket det ena benet går längre ut än det andra, i grader
  const out = (s, g) => (seen['ankel' + s] && seen['hoft' + s] ? Math.atan2((at['ankel' + s].x - at['hoft' + s].x) * g, up('hoft' + s, 'ankel' + s)) * 180 / Math.PI : null); const h = out('H', 1), l = out('V', -1); m.sidben = h === null || l === null ? null : Math.abs(h - l);
  m.lean = hips ? mid('axel', 'x') - mid('hoft', 'x') : 0;
  return m;
}

/* Syns hela kroppen, och får händerna plats ovanför huvudet? Svarar med vad som behöver ändras, eller en tom text. m = måtten från measure() i reader.js. */
export function plats(m) {
  if (!m.feet || !m.hips) return 'Backa lite, så att fötterna också syns.';
  return m.y - T.mat.arm * m.body < 0 ? 'Backa lite, eller vinkla upp kameran. Händerna ska få plats ovanför huvudet.' : '';
}
