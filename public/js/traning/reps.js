/* Räknar repetitioner. Varje rörelse ger ett tal från 0 (utgångsläget) till 1 (så långt som just den personen brukar komma).
   En repetition är upp över en gräns och ned under en lägre, så att darr inte räknas. Gränserna är låga med flit: en liten rörelse är lika bra. */
import { CONFIG } from '../config.js';
import { clamp, mix } from '../util.js';

const R = CONFIG.traning.reps;
/* Råvärdet för varje mått i rorelselista.js. null = syns inte just nu */
const RAW = {
  boj: m => (m.feet && m.hips ? m.low : null),
  utfall: m => (m.feet && m.hips ? Math.min(m.gap / R.utfall.gap, 1) * m.low : null),
  armar: m => m.hand, armbage: m => m.armbage, sidben: m => m.sidben, kna: m => (m.legs ? Math.abs(m.steg) : null),
};
export class Reps {
  constructor(mat) { this.mat = mat; const [lo, hi] = R[mat].range; Object.assign(this, { lo, start: hi, hi, count: 0, on: false, peak: 0, t: 0, at: -9, k: 0, seen: 0, v: null }); }
  /* Svarar true när en repetition blev klar */
  add(m, dt) {
    this.t += dt; const raw = RAW[this.mat](m); if (raw === null) return false; this.seen += dt; this.v = this.v === null ? raw : mix(this.v, raw, 1 - Math.exp(-dt / R.smooth));
    const k = this.k = clamp((this.v - this.lo) / (this.hi - this.lo), -1, 2); if (this.on) this.peak = Math.max(this.peak, this.v);
    if (!this.on && k > R.up) { this.on = true; this.peak = this.v; return false; }
    if (this.on && k < R.down) { this.on = false; this.hi = Math.max(this.start, mix(this.hi, this.peak, R.learn)); if (this.t - this.at < R.rest) return false; this.at = this.t; this.count++; return true; }
    return false;
  }
}
