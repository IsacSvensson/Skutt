/* Passets gång: vilken rörelse det är just nu, i vilken variant och takt, och vad som ska sägas. Utan three.js och utan ljud, så att ett helt pass går att spela i ett test.
   update(dt) för klockan framåt och svarar med det som hände: { type, … }. Allt annat läses direkt: now, bpm, beat, vagval, left. */
import { CONFIG } from '../config.js';
import { clamp } from '../util.js';
import { RORELSER } from './rorelselista.js';
import { STALLNINGAR, nedvarvning } from './stallningar.js';
import { Val } from './val.js';

const C = CONFIG.traning.gang, TEMPO = CONFIG.traning.tempo, KRAFT = CONFIG.traning.kraft;
export class Gang {
  /* cap = så många nivåer över starten vägvalen får höja. De första passen av varje sort är den lägre. */
  constructor(plan, { cap = 2 } = {}) {
    Object.assign(this, { plan, delar: plan.delar, sort: plan.sort, level: plan.niva, from: plan.niva, top: plan.sort === 'lugn' ? 0 : Math.min(2, plan.niva + cap), total: plan.total, t: 0, i: -1, beat: 0, bpm: C.start, paths: [], vagval: null, done: false, ended: null, skipped: 0, moves: [], now: null, said: new Set() });
    this.bpm = this.goal(this.delar[0], 0); this.enter(0);
  }
  get del() { return this.delar[this.i]; } get into() { return this.t - this.del.at; } get left() { return Math.max(0, this.total - this.t); }
  /* Uppvärmningen är hela början, nedvarvningen hela slutet */
  get fas() { return this.del.fas; }
  /* Takten vi är på väg mot */
  goal(d, t) {
    if (d.fas === 'lugn' || d.yoga) return 0; if (d.bpm) return d.bpm; const tempo = this.sort === 'kraft' ? KRAFT.bpm : TEMPO[this.level];
    if (d.fas !== 'varm') return tempo; const end = this.delar.findIndex(q => q.fas !== 'varm'), len = this.delar[end].at; return t > len - C.glid ? tempo : t < len / 2 ? C.start : C.varm;
  }
  enter(i) {
    this.i = i; const d = this.del; Object.assign(this, { slotLevel: this.level, marsch: false, moveAt: this.t, moveBeat: Math.ceil(this.beat - 0.01), work: d.work === 'niva' ? KRAFT.arbete[this.level] : d.work ?? d.len, said: new Set() });
    this.now = this.what();
    if (d.fas === 'pass' && d.work) this.moves.push({ id: d.id, v: this.level - 1, s: 0, n: 0, mat: RORELSER[d.id].mat });
  }
  /* Det man gör just nu. v = variant (−1 lättare, 0 vanlig, 1 tyngre), per = slag per rörelse, half = andra halvan, då man byter ben. */
  what() {
    const d = this.del, t = this.into; if (d.yoga) return { id: d.yoga, yoga: true, g: d.g, v: 0, name: STALLNINGAR[d.yoga].name, fas: d.fas, half: 0, per: 0 };
    const rest = this.marsch || t >= this.work, jump = d.hopp && !rest && this.slotLevel > 0 && t >= this.work - CONFIG.traning.hopp.len ? d.hopp : null, id = rest ? 'marsch' : jump ?? d.id, m = RORELSER[id];
    const soft = !rest && d.work && t < (this.sort === 'kraft' ? 2 * m.slag[0] * 60 / this.bpm : C.mjukt), v = d.easy || soft ? -1 : d.fas === 'ned' || id === 'marsch' ? 0 : jump ? 0 : this.slotLevel - 1;
    return { id, v, per: m.slag[v + 1], half: m.halva && t >= this.work / 2 ? 1 : 0, name: m.name, fas: d.fas, rest: id === 'marsch', jump: !!jump, soft };
  }
  /* Nästa rörelse och hur många sekunder dit det är. Marschen däremellan räknas inte, för den kan man. */
  get next() {
    if (!this.now) return null; for (let i = this.i + 1; i < this.delar.length; i++) { const d = this.delar[i]; if (d.fas === 'ned' && this.del.fas !== 'ned') return { id: null, name: 'Nedvarvning', left: d.at - this.t }; if (d.yoga) return { id: d.yoga, yoga: true, g: d.g, name: STALLNINGAR[d.yoga].name + (d.g < 0 ? ', andra sidan' : ''), left: d.at - this.t }; if (d.id !== 'marsch') return { id: d.id, name: RORELSER[d.id].name, how: RORELSER[d.id].how, left: d.at - this.t }; }
    return null;
  }
  update(dt) {
    const out = [], say = (type, more) => out.push({ type, ...more }); if (this.done) return out; if (this.t === 0) say('fas', { fas: this.fas });
    // Takten glider mjukt, aldrig mer än några slag i sekunden
    const goal = this.goal(this.del, this.t); this.bpm = goal ? this.bpm + clamp(goal - this.bpm, -C.glidning * dt, C.glidning * dt) : 0; this.beat += this.bpm * dt / 60; this.t += dt;
    const m = this.moves.at(-1); if (this.del.fas === 'pass' && this.del.work && this.now && !this.now.rest) m.s += dt;
    while (!this.done && this.into >= this.del.len) {
      if (this.vagval) this.close(say); const fas = this.fas, before = this.now; if (this.i + 1 >= this.delar.length) { this.done = true; this.ended ??= 'klar'; this.t = Math.min(this.t, this.total); say('slut'); return out; }
      const t = this.t; this.enter(this.i + 1); if (!this.bpm && this.goal(this.del, t)) this.bpm = this.goal(this.del, t); if (this.fas !== fas) say('fas', { fas: this.fas }); say('byt', { from: before, to: this.now });
    }
    const was = this.now, now = this.now = this.what(); if (now.id !== was.id || now.half !== was.half) { this.moveAt = this.t; this.moveBeat = now.half !== was.half && now.id === was.id ? this.moveBeat : Math.ceil(this.beat - 0.01); say(now.half !== was.half && now.id === was.id ? 'halva' : 'byt', { from: was, to: now, text: RORELSER[now.id]?.halva }); }
    this.warn(say); this.choose(dt, say); return out;
  }
  /* Det som sägs i förväg: vad som kommer, och tre toner i takten före bytet */
  warn(say) {
    const n = this.next, early = RORELSER[n?.id]?.redskap ? C.redskap : C.snart; if (!n) return; const once = (key, yes, more) => { if (yes && !this.said.has(key)) { this.said.add(key); say(key, more); } };
    if (n.id && !n.yoga && this.fas !== 'ned') { once('snart', n.left <= early && n.left > 1, { next: n }); for (const k of [3, 2, 1]) once('ton' + k, n.left <= k * 60 / (this.bpm || 100) && n.left > (k - 1) * 60 / (this.bpm || 100), { n: k }); }
  }
  /* ---------- Vägskälet ---------- */
  get openVal() { return !!this.vagval?.open; }
  choose(dt, say) {
    const d = this.del, W = C.vagval, q = d.val === undefined ? -1 : this.into - d.val; if (q < 0) return;
    if (!this.vagval && q < W.stang && !this.said.has('vagval')) { this.said.add('vagval'); this.vagval = { open: false, val: null, sides: [this.level > 0, true, this.level < this.top], t: 0 }; say('varsel'); }
    const v = this.vagval; if (!v) return; v.t = q;
    if (!v.open && !v.val && q >= W.varsel) { v.open = true; v.val = new Val({ hold: [v.sides[0] ? W.hold : null, null, v.sides[2] ? W.hold : null], from: this.place ?? null }); say('oppna', { sides: v.sides }); }
    if (v.open && (q >= W.stang || v.val.pick !== null)) this.close(say); if (v.val && !v.open && (q >= W.stang || this.t - v.closedAt >= W.efter)) { this.vagval = null; say('vagslut'); }
  }
  /* Var man står, från kameran. Läses bara medan ett vägskäl är öppet. */
  stand(x, dt) { const v = this.vagval; if (v?.open) v.val.add(x, dt); }
  pick(side) { const v = this.vagval; if (!v?.open || !v.sides[side + 1]) return false; return v.val.choose(side); }
  close(say) {
    const v = this.vagval, side = v.val?.pick ?? 0; if (v.open || v.val) { if (v.open) { v.open = false; v.closedAt = this.t; this.paths.push(side); this.level = clamp(this.level + side, 0, this.top); say('valt', { side, level: this.level, still: v.val.pick === null }); } } else this.vagval = null;
  }
  /* ---------- Hoppa över och sluta ---------- */
  /* Resten av rörelsen blir marsch, eller nästa ställning i en lugn stund. Svarar med vad som hoppades över. */
  skip() {
    const d = this.del, was = this.now; if (this.done || this.fas === 'ned') return null;
    if (this.sort === 'lugn') { const rest = d.len - this.into; if (this.i + 1 >= this.delar.length) return null; d.len = this.into; for (const q of this.delar.slice(this.i + 1)) q.at -= rest; this.total -= rest; this.skipped++; return was; }
    if (was.rest || this.marsch) return null; this.marsch = true; this.skipped++; return was;
  }
  /* Lättaste varianterna resten av passet */
  lighten() { this.level = this.slotLevel = this.top = 0; this.vagval = null; if (this.now) this.now = this.what(); }
  /* Avsluta lugnt: direkt till nedvarvningen. I en lugn stund till den sista ställningen. */
  calm() {
    if (this.done || this.fas === 'ned' || this.ended) return false; this.ended = 'lugnt'; this.vagval = null; this.del.len = Math.max(0.001, this.into);
    const last = this.delar.at(-1), rest = this.sort === 'lugn' ? (this.i === this.delar.length - 1 ? [] : [{ ...last, at: this.t }]) : nedvarvning(this.t, 0, true); if (!rest.length) return false;
    this.delar = [...this.delar.slice(0, this.i + 1), ...rest]; this.total = this.t + rest.reduce((s, d) => s + d.len, 0); return true;
  }
}
