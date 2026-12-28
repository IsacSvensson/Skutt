/* Väljer vad som ska räkna fram kroppen: grafikkortet eller processorn. Vilket som är snabbast skiljer mycket mellan datorer, så båda provas
   på spelaren framför kameran medan spelet ritar. Valet sparas och provas bara om när något har ändrats. Vet inget om webbläsaren, så det testas i Node. */
import { median } from './util.js';

export const TRIAL = { warm: 3, count: 12, seen: 0.7, dry: 40, check: 4, close: 1.15, smooth: 1 / 25 };
/* warm = så många svar räknas inte efter ett byte, count = så många mäts, seen = så stor andel måste ha sett spelaren, dry = byt om ingen har synts på så många svar,
   check = så många svar när den förra får visa att spelaren står kvar, close = så lite skillnad räknas som lika, smooth = sekunder per bild som räknas som flyt */
export class Trial {
  constructor(names) { this.names = names; this.i = 0; this.reset(); }
  reset() { this.got = []; this.checking = false; this.fresh(); }
  fresh() { this.n = 0; this.missed = 0; this.list = []; this.hits = 0; }
  get use() { return this.names[this.i]; }
  next() { this.i = 1 - this.i; this.fresh(); }
  /* Ett svar: syntes spelaren, hur många ms tog det och hur många sekunder tog varje bild i spelet. Svarar med { val, ms } när allt är klart, annars null. */
  add({ seen, ms, frame }) {
    const T = TRIAL; if (++this.n <= T.warm) return null;
    if (this.checking) {                                                       // den andra såg ingen. Står spelaren kvar?
      this.hits += seen; if (this.n < T.warm + T.check) return null;
      return this.hits >= T.check - 1 ? this.done(this.use) : (this.reset(), null);
    }
    if (!this.got.length && !seen) { if (++this.missed >= T.dry) this.next(); return null; }     // ingen framför kameran än
    this.missed = 0; this.list.push({ seen, ms, frame }); if (this.list.length < T.count) return null;
    const l = this.list.filter(x => x.seen);
    if (l.length < T.count * T.seen) { if (this.got.length) { this.next(); this.checking = true; } else this.fresh(); return null; }
    this.got.push({ name: this.use, ms: median(l.map(x => x.ms)), frame: median(l.map(x => x.frame)) });
    if (this.got.length < this.names.length) { this.next(); return null; }
    return this.done(choose(this.got));
  }
  done(val) { return { val, ms: Object.fromEntries(this.got.map(g => [g.name, Math.round(g.ms)])) }; }
}
/* Den snabbaste, om spelet ändå flyter. Är de ungefär lika snabba avgör bilden. */
export function choose(got) {
  const ok = got.filter(g => g.frame <= TRIAL.smooth), l = [...(ok.length ? ok : got)].sort((a, b) => a.ms - b.ms), [a, b] = l;
  return b && b.ms <= a.ms * TRIAL.close && b.frame < a.frame ? b.name : a.name;
}

/* Har det blivit så långsamt att den andra troligen är bättre? ms = tiderna från provet, cost = tiden nu */
export const doubtful = (ms, val, cost) => { const other = Object.keys(ms).find(k => k !== val); return !!other && cost > Math.max(ms[val] * 1.4, ms[other] * 1.15); };
/* Så många ms får spårningen ta innan bilden ska förenklas. Rörelserna är viktigare än bilden. */
export const patience = (ms, val) => Math.min(90, Math.max(60, (ms?.[val] ?? 90) * 1.4));
