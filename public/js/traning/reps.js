/* Räknar repetitioner. Varje rörelse ger ett tal från 0 (utgångsläget) till 1 (så långt som just den personen brukar komma).
   En repetition är upp över en gräns och ned under en lägre, så att darr inte räknas. Gränserna är låga med flit: en liten rörelse är lika bra. */
import { CONFIG } from '../config.js';
import { clamp, mix } from '../util.js';

const R = CONFIG.traning.reps;
/* Råvärdet för varje mått i rorelselista.js. null = syns inte just nu */
const RAW = {
  boj: m => (m.feet && m.hips ? m.low : null),
  utfall: m => (m.feet && m.hips ? Math.min(m.gap / R.utfall.gap, 1) * m.low : null),
  armar: m => m.hand, armbage: m => m.armbage, sidben: m => m.sidben, kna: m => (m.legs ? m.steg : null),
};
export class Reps {
  constructor(mat) { this.mat = mat; const [lo, hi] = R[mat].range; Object.assign(this, { lo, start: hi, hi, count: 0, on: false, peak: 0, t: 0, at: -9, k: 0, seen: 0, v: null, side: 1, borta: 0, vanta: false }); }
  /* Svarar true när en repetition blev klar. Knäna har var sin riktning, så när det andra lyfts är det första nere. */
  add(m, dt) {
    this.t += dt; const raw = RAW[this.mat](m); if (raw === null) { this.t -= dt; this.lost(dt); return false; } this.borta = 0; this.seen += dt; this.v = this.v === null ? raw : mix(this.v, raw, 1 - Math.exp(-dt / R.smooth));
    const v = this.mat === 'kna' ? Math.abs(this.v) : this.v, side = this.mat === 'kna' ? Math.sign(this.v) : 1, k = this.k = clamp((v - this.lo) / (this.hi - this.lo), -1, 2);
    if (this.vanta) { if (k > R.down && side === (this.side ||= side)) return false; this.vanta = false; }
    if (this.on && side === this.side) this.peak = Math.max(this.peak, v);
    if (!this.on && k > R.up) { this.on = true; this.peak = v; this.side = side; return false; }
    if (this.on && (k < R.down || side !== this.side)) { this.on = false; this.hi = Math.max(this.start, mix(this.hi, this.peak, R.learn)); if (this.t - this.at < R.rest) return false; this.at = this.t; this.count++; return true; }
    return false;
  }
  /* Kroppen syns inte. Ett ögonblick gör inget, men efter ett längre glapp vet ingen vad som hände, så repetitionen räknas inte. */
  lost(dt) { this.t += dt; if ((this.borta += dt) > R.glapp) this.avbryt(); }
  /* Börjar om från utgångsläget. Den som kommer tillbaka mitt i en rörelse får först res sig. Det som redan är räknat är kvar. */
  avbryt() { this.on = false; this.v = null; this.peak = 0; this.k = 0; this.side = 0; this.vanta = true; }
}
