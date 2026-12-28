/* Reglerna för skateboarden: när ramper och räcken kommer, hur höjden följer dem, och balansen på räcket och bakhjulen.
   Filen vet inget om bilden eller ljudet, så allt testas i Node. */
import { CONFIG } from '../config.js';
import { clamp, mix, smooth } from '../util.js';

/* Turas om mellan ramper och räcken, så att barnet hinner sakna båda */
export class Spots {
  constructor(random = Math.random) { Object.assign(this, { random, next: CONFIG.tricks.first, last: random() < 0.5 ? 'ramp' : 'rail' }); }
  due(time) { return time >= this.next; }
  /* Svarar med vad som ska byggas så att det når figuren vid tiden time */
  take(time) { this.next = time + mix(...CONFIG.tricks.every, this.random()); return this.last = this.last === 'ramp' ? 'rail' : 'ramp'; }
}

/* Rampens höjd i meter. at = meter från rampens början. Den svänger uppåt, så att kanten kastar i väg figuren. */
export const slope = at => { const r = CONFIG.tricks.ramp, k = clamp(at / r.length, 0, 1); return r.height * k ** 1.55; };
/* Räckets höjd: en liten kil leder upp, sedan är det rakt */
export const railHeight = at => CONFIG.tricks.rail.height * smooth(0, CONFIG.tricks.rail.wedge, at);
/* Höjden i ett hopp som börjar på from meter. k = 0 till 1. */
export const arc = (k, { HEIGHT, from = 0 }) => from * (1 - k) + 4 * HEIGHT * k * (1 - k);

/* Balansen på ett räcke. Figuren tippar åt side, och spelaren lutar sig åt andra hållet tills den är rak igen. Tiden mellan lutningarna är lugn.
   tilt = −1 till 1, där 1 är att ramla av åt höger. want = hållet spelaren ska luta åt just nu, 0 = inget. */
export class Balance {
  constructor(hard = 0, side = 1) { const r = CONFIG.tricks.rail; Object.assign(this, { push: mix(...r.push, hard), rest: mix(...r.rest, hard), side, tilt: 0, calm: mix(...r.rest, hard), saves: 0, fell: false }); }
  get want() { return this.calm > 0 ? 0 : -this.side; }
  /* lean = hur mycket spelaren lutar, 1 = gränsen. Svarar med 'rak' när figuren har rätats upp och 'av' när den ramlar. */
  update(dt, lean) {
    if (this.fell) return null;
    if (this.calm > 0) { this.calm -= dt; this.tilt *= Math.max(0, 1 - dt * 6); return null; }
    const against = -lean * this.side;
    if (against > 0.6) { this.tilt -= this.side * dt / CONFIG.tricks.rail.back * Math.min(1.4, against); if (this.tilt * this.side > 0) return null; this.tilt = 0; this.saves++; this.side = -this.side; this.calm = this.rest; return 'rak'; }
    this.tilt += this.side * dt / this.push * (0.45 + 1.1 * Math.abs(this.tilt)); if (Math.abs(this.tilt) < 1) return null;
    this.tilt = this.side; this.fell = true; return 'av';
  }
}

/* Manualen: står barnet på ett ben rullar figuren på bakhjulen. up = står på ett ben just nu (null = spelar utan kamera).
   Svarar med { points } varje gång poängen tickar, { cheer: n } vid varje gräns och { over: 'fot' | 'max' } när den är slut. */
export class Manual {
  constructor() { this.t = 0; this.next = CONFIG.tricks.manual.tick; this.cheers = 0; this.score = 0; }
  get limit() { return CONFIG.tricks.manual.max; }
  update(dt, up) {
    const c = CONFIG.tricks.manual, out = {}; this.t += dt;
    if (this.t >= this.next) { this.next += c.tick; out.points = c.points + Math.floor(this.t); this.score += out.points; }
    if (this.cheers < c.cheer.length && this.t >= c.cheer[this.cheers]) out.cheer = ++this.cheers;
    if (this.t >= (up === null ? c.keys : c.max)) out.over = 'max'; else if (up === false && this.t > 0.6) out.over = 'fot';
    return out;
  }
}
