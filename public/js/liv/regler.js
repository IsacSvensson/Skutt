/* Reglerna för livet runt banan: när något händer och var det får plats. Filen vet inget om bilden eller ljudet, så allt testas i Node.
   Allt här är bara till för ögat, så det väntar när spelaren har annat att tänka på. */
import { CONFIG } from '../config.js';
import { mix } from '../util.js';

/* Bestämmer när nästa flock landar på vägen, när nästa skådespel börjar och när ett nytt väder drar in */
export class Director {
  constructor(random = Math.random) { const c = CONFIG.liv; Object.assign(this, { random, flock: c.flock.first, show: c.show.first, weather: c.weather.first, last: null }); }
  /* calm = ingen scen, superkraft eller annat pågår. show, flock och weather = det som pågår redan. Svarar med det som ska börja nu, eller null.
     Ett skådespel och ett väder kommer aldrig samtidigt, så att var och ett får synas. */
  update(dt, { calm = true, show = false, flock = false, weather = false } = {}) {
    if (!calm) return null; const c = CONFIG.liv, busy = { show: show || flock || weather, weather: show || weather, flock: show || flock };
    for (const what of ['show', 'weather', 'flock']) if (!busy[what] && (this[what] -= dt) <= 0) { this[what] = mix(...c[what].every, this.random()); return what; }
    return null;
  }
  /* Väljer ett skådespel, aldrig samma två gånger i rad om det finns fler. fits = de som passar himlen just nu. */
  choose(fits) { const list = fits.length > 1 ? fits.filter(s => s !== this.last) : fits; return this.last = list[Math.floor(this.random() * list.length)] ?? null; }
}

/* Mitten av det längsta fria stycket på vägen, i meter framför spelaren, eller null om inget är så långt som room.
   rows = hindren, med z (negativt framåt) och length. near och far = var man får leta. */
export function openStretch(rows, near, far, room) {
  let best = null, from = near; const stops = rows.map(r => [-r.z, -r.z + (r.length ?? 0)]).filter(([a, b]) => b > near && a < far).sort((a, b) => a[0] - b[0]);
  for (const [a, b] of [...stops, [far, far]]) { if (a - from >= room && (!best || a - from > best.long)) best = { long: a - from, at: (a + from) / 2 }; from = Math.max(from, b); }
  return best?.at ?? null;
}
