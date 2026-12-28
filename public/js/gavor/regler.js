/* Reglerna för frågebubblorna: när nästa kommer och vad som är i den. Filen vet inget om bilden eller ljudet, så allt testas i Node. */
import { CONFIG } from '../config.js';
import { mix } from '../util.js';

export class Gifts {
  constructor(random = Math.random) { Object.assign(this, { random, next: CONFIG.gifts.first, last: null }); }
  /* Får en bubbla läggas ut som når spelaren vid tiden time? */
  due(time) { return time >= this.next; }
  /* Bubblan är utlagd, så det dröjer till nästa. Den som missar den får en ny chans snart. */
  placed(time) { this.next = time + mix(...CONFIG.gifts.every, this.random()); }
  missed(time) { this.next = time + mix(...CONFIG.gifts.again, this.random()); }
  /* Vad som är i bubblan. can = { namn: går det just nu? }. Aldrig samma två gånger i rad om det finns något annat. */
  open(can = {}) {
    const share = CONFIG.gifts.share, all = Object.keys(share).filter(k => can[k] !== false), list = all.length > 1 ? all.filter(k => k !== this.last) : all;
    let left = this.random() * list.reduce((sum, k) => sum + share[k], 0); return this.last = list.find(k => (left -= share[k]) < 0) ?? list.at(-1);
  }
}
