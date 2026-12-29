/* Räknar steg på stället med bara knän och fötter. Händerna gör något annat i träningen, så RunMeter i reader.js går inte att använda. */
import { CONFIG } from '../config.js';
import { median } from '../util.js';

const S = CONFIG.traning.steg;
export class Steg {
  constructor() { this.count = 0; this.clear(); }
  clear() { this.t = 0; this.past = []; this.v = 0; this.up = 0; this.at = -9; this.wide = false; this.gaps = []; this.seen = 0; this.borta = 0; }
  /* Benen syns inte. Efter ett längre glapp börjar mätningen om, så att det gamla läget inte blir ett steg. */
  lost(dt) { this.t += dt; if ((this.borta += dt) > CONFIG.traning.reps.glapp) this.clear(); }
  /* bredd = kliv åt sidan räknas också på hur långt isär fötterna är. Svarar true när ett steg togs. */
  add(m, dt, { bpm = 115, bredd = false } = {}) {
    if (!m?.legs) { this.lost(dt); return false; } this.borta = 0; this.t += dt; const { t } = this, gap = Math.max(S.rest, S.share * 60 / bpm); let step = false;
    this.past.push({ t, v: m.steg }); while (this.past.length > 2 && t - this.past[0].t > S.window) this.past.shift();
    // Den som står lite snett har alltid ena foten högre i bild. Mitten av de senaste sekunderna är därför noll.
    const zero = median(this.past.map(p => p.v)); this.v += (m.steg - this.v) * (1 - Math.exp(-dt / S.smooth)); const v = this.v - zero, side = Math.sign(v), a = Math.abs(v);
    if (this.up && (side !== this.up || a < S.off)) this.up = 0;
    if (!this.up && a > S.on) { this.up = side; step = true; }
    if (bredd && m.feet) {
      this.gaps.push({ t, v: m.gap }); while (this.gaps.length > 2 && t - this.gaps[0].t > S.window) this.gaps.shift();
      const q = this.gaps.map(p => p.v), lo = Math.min(...q), hi = Math.max(...q); if (hi - lo > S.gap) { const k = (m.gap - lo) / (hi - lo); if (this.wide ? k < 0.35 : k > 0.65) { this.wide = !this.wide; step = true; } }
    }
    if (!step || t - this.at < gap) return false;
    this.at = t; this.count++; return true;
  }
}
