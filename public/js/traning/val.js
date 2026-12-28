/* Val med kroppen: vänster, mitten eller höger, genom att stå kvar en stund. Används i vägskälen, i pausen och i frågan efter passet.
   Bara när ett val är öppet läses det var man står, så ett kliv åt sidan i passet väljer aldrig något. */
import { CONFIG } from '../config.js';
import { median } from '../util.js';

const V = CONFIG.traning.val;
/* Var man brukar stå: mitten av de senaste sekunderna. Följs hela tiden, även när inget val är öppet. */
export class Plats {
  constructor() { this.past = []; this.t = 0; }
  add(x, dt) { this.t += dt; if (x === null) return; this.past.push({ t: this.t, x }); while (this.past.length > 2 && this.t - this.past[0].t > V.before) this.past.shift(); }
  get x() { return this.past.length ? median(this.past.map(p => p.x)) : null; }
}
/* hold = sekunder som krävs för [vänster, mitten, höger]. null = den vägen går inte att välja så. wait = sekunder innan något läses.
   side = var man står nu (−1, 0, 1 eller null), k = hur fylld ringen är, pick = det som är valt */
export class Val {
  constructor({ hold, wait = 0, from = null }) { Object.assign(this, { hold, wait, from, side: null, held: 0, pick: null, t: 0 }); }
  add(x, dt) {
    this.t += dt; if (this.pick !== null) return false; if (x === null) { this.side = null; this.held = 0; return false; } this.from ??= x; if (this.t < this.wait) return false;
    const off = x - this.from, was = this.side, edge = V.edge - (was ? V.dead : 0); this.side = Math.abs(off) > edge ? Math.sign(off) : 0; if (this.side !== was) this.held = 0; else this.held += dt;
    const need = this.need; if (need === null || this.held < need) return false; this.pick = this.side; return true;
  }
  choose(side) { if (this.pick !== null || this.hold[side + 1] === undefined) return false; this.side = this.pick = side; return true; }
  get need() { return this.side === null ? null : this.hold[this.side + 1] ?? null; }
  get k() { return this.pick !== null ? 1 : this.need ? Math.min(1, this.held / this.need) : 0; }
}
