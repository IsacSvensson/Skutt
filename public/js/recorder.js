/* Loggar en runda: ett resultat per hinder, och hur kroppen rörde sig runt varje miss.
   Inga bilder och inga kroppspunkter sparas, bara höjd och sidläge. Testas i Node.
   Den statiska versionen loggar inget och har en egen, tom variant i statisk/recorder.js. */
import { CONFIG } from './config.js';
import { tenths } from './util.js';
import { eased } from './reader.js';

const BEFORE = 1.2, AFTER = 0.5;

export class Recorder {
  constructor(limits) { this.limits = limits; this.samples = []; this.waiting = []; this.obstacles = []; }

  // Varje tolkad videobild: tid i spelet, höjd över normalläget, sidläge och fil
  sample(t, rise, offset, lane) {
    this.samples.push({ t, rise, offset, lane });
    while (this.samples[0].t < t - 4) this.samples.shift();
  }
  judged(row, ok, passT, speed) { this.waiting.push({ row, ok, passT, speed }); }

  // Hindret skrivs ned en halv sekund senare, så att även sena rörelser kommer med
  tick(t, all = false) {
    while (this.waiting.length && (all || t > this.waiting[0].passT + AFTER)) this.obstacles.push(this.describe(this.waiting.shift()));
  }

  describe({ row, ok, passT, speed }) {
    const o = { at: +Math.max(0, passT).toFixed(2), type: row.type, kind: row.kind, speed: +speed.toFixed(1), level: row.level, ok, why: null, actionMs: null, peak: null, need: null, curve: null };
    const s = this.samples.filter(p => p.t >= passT - BEFORE && p.t <= passT + AFTER);
    if (s.length < 4) return o;                                    // tangentbord, eller spelaren var ur bild
    if (row.type === 'block') {
      o.lanes = row.blocked.join('');                              // spärrade filer, sparas för missarna
      o.need = this.limits.lane;
      const start = s[0].lane, move = s.find(p => p.lane !== start), late = s.find(p => p.t > passT && !row.blocked.includes(p.lane));
      if (move) o.actionMs = Math.round((move.t - passT) * 1000);
      o.peak = +Math.max(...s.map(p => Math.abs(p.offset - s[0].offset))).toFixed(3);
      if (!ok) o.why = late ? 'sen' : move ? 'fil' : 'ingen';
    } else {
      const sign = row.type === 'low' ? 1 : -1, need = +eased(this.limits, row.type, row.kind).toFixed(3);
      const best = s.reduce((a, p) => (p.rise * sign > a.rise * sign ? p : a));
      o.need = need; o.peak = +(best.rise * sign).toFixed(3); o.actionMs = Math.round((best.t - passT) * 1000);
      if (o.peak < need * 0.35) { o.actionMs = null; if (!ok) o.why = 'ingen'; }
      else if (!ok) o.why = row.up ? 'tidig' : o.peak < need ? 'lag' : best.t > passT ? 'sen' : 'tidig';
    }
    if (!ok) o.curve = s.map(p => [Math.round((p.t - passT) * 1000), Math.round(p.rise * 1000), Math.round(p.offset * 1000), p.lane]);
    return o;
  }
  finish() { this.tick(0, true); return this.obstacles; }
}

/* Det som bara loggen behöver när rundan är slut: hindren, och mätvärden om datorn, kameran och svårigheten. round = se ui/runda.js.
   renderFps = varv i spelloopen, drawFps = bilder som verkligen ritades, earlySteps = kliv som förutsågs, falseSteps = de av dem som togs tillbaka direkt, tillbaka = gånger då normalläget gick tillbaka när någon som stod framför hade gått, kvar = gånger då spelet frågade om någon var kvar, ritning = steg som har provats för att ge spårningen mer tid: [bilder/s, ms före, ms efter, 1 om det hjälpte]. */
export function roundLog(g, r, tracker, round) {
  const list = g.recorder.finish();
  return { obstacles: list, meta: { version: CONFIG.version, renderFps: round.playTime ? tenths(round.frames / round.playTime) : null, drawFps: round.playTime ? tenths(round.drawn / round.playTime) : null, screen: `${innerWidth}x${innerHeight}`, miljo: round.world, grafik: round.quality, ...g.tally, filer: list.flatMap((o, n) => (o.ok || !o.lanes ? [] : [[n, o.lanes]])),
    ...(g.curve && { svarighet: [g.curve.top, +g.curve.plan(g.time).toFixed(2)] }),
    ...(g.byCamera && { trackFps: tenths(tracker.fps), trackMs: tenths(tracker.cost), delegate: tracker.delegate, thread: tracker.thread, sparval: tracker.tried, ritning: round.pace, limits: r.limits, body: +r.base.body.toFixed(3), jumps: r.jumps, earlyJumps: r.earlyJumps, falseStarts: r.falseStarts, earlySteps: r.earlySteps, falseSteps: r.falseSteps, ducks: r.ducks, rebased: r.rebased, moved: r.moved, tillbaka: r.returned, tooClose: round.tooClose, kvar: round.away }) } };
}
