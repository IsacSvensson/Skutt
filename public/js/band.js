/* Bandet i musikvärlden. En egen indielåt som räknas fram med Web Audio: trummor, bas, orgel och två gitarrer.
   Varje del är fyra takter och räknas fram en gång, sedan läggs delarna efter varandra. Inga ljudfiler. */
import { sound } from './sound.js';
import { store } from './util.js';

export const BPM = 126;
const BEAT = 60 / BPM, BARS = 4, LONG = BARS * 4 * BEAT, TAIL = 1.4, RATE = 32000, hz = midi => 440 * 2 ** ((midi - 69) / 12);
/* Ackord i h-moll: strängarnas toner (MIDI) och basens grundton. Fis är dur, och den tonen (ais) drar tillbaka mot h. */
export const CHORD = { Bm: [[47, 54, 59, 62, 66], 35], G: [[43, 50, 55, 59, 62], 31], D: [[50, 57, 62, 66], 38], A: [[45, 52, 57, 61, 64], 33], Em: [[40, 47, 52, 55, 59, 64], 28], Fsm: [[42, 49, 54, 57, 61], 30], Fs: [[42, 49, 54, 58, 61], 30] };
/* Delarna. strum = när kompgitarren slår (åttondelar), lead = [åttondel, ton, längd i åttondelar], pad = hur stark orgeln är */
export const SONG = {
  vers: { chords: ['Bm', 'G', 'Em', 'Fsm'], strum: [0, 3, 6], drive: 0.3, pad: 1, kick: [0, 5], hat: 1, lead: [[0, 78, 3], [3, 74, 2], [5, 73, 1], [6, 71, 2], [8, 74, 3], [11, 71, 3], [14, 69, 2], [16, 79, 2], [18, 78, 1], [19, 76, 4], [24, 73, 3], [27, 76, 1], [28, 73, 2], [30, 69, 2]] },
  vers2: { chords: ['Bm', 'D', 'G', 'Em'], strum: [0, 3, 4, 6], drive: 0.35, pad: 1, kick: [0, 3, 5], hat: 1, lead: [[0, 83, 2], [2, 81, 1], [3, 78, 3], [6, 74, 2], [8, 78, 2], [10, 76, 1], [11, 74, 3], [14, 69, 2], [16, 71, 2], [18, 74, 1], [19, 79, 3], [22, 78, 2], [24, 76, 3], [27, 79, 1], [28, 78, 1], [29, 76, 3]] },
  refrang: { chords: ['Em', 'G', 'Bm', 'A'], strum: [0, 1, 2, 3, 4, 5, 6, 7], drive: 0.8, pad: 0.7, kick: [0, 2, 5], hat: 2, crash: true, shake: true, lead: [[0, 83, 3], [3, 79, 3], [6, 81, 2], [8, 83, 4], [12, 86, 2], [14, 81, 2], [16, 78, 3], [19, 83, 3], [22, 81, 2], [24, 85, 3], [27, 81, 5]] },
  refrang2: { chords: ['Em', 'G', 'Bm', 'Fs'], strum: [0, 1, 2, 3, 4, 5, 6, 7], drive: 0.8, pad: 0.7, kick: [0, 2, 5], hat: 2, crash: true, shake: true, fill: true, lead: [[0, 83, 3], [3, 86, 3], [6, 85, 2], [8, 83, 4], [12, 79, 2], [14, 81, 2], [16, 78, 2], [18, 81, 2], [20, 83, 4], [24, 82, 3], [27, 85, 1], [28, 78, 4]] },
  fart: { chords: ['Bm', 'Bm', 'G', 'Fs'], strum: [0, 1, 2, 3, 4, 5, 6, 7], palm: true, drive: 0.9, pad: 0.4, kick: [0, 1, 4, 5], hat: 2, toms: true, lead: [[0, 71, 1], [2, 71, 1], [3, 74, 2], [6, 73, 2], [8, 71, 1], [10, 71, 1], [11, 78, 2], [14, 76, 2], [16, 74, 1], [18, 74, 1], [19, 79, 2], [22, 78, 2], [24, 73, 1], [26, 73, 1], [27, 82, 2], [30, 78, 2]] },
};

/* En knäppt sträng: ett kort brus som går runt i en fördröjning och mjuknar (Karplus-Strong) */
const strings = {};
function pluck(midi, palm) {
  const key = midi + (palm ? 'p' : ''); if (strings[key]) return strings[key];
  const n = Math.floor(RATE * (palm ? 0.35 : 2.2)), out = new Float32Array(n), size = RATE / hz(midi), N = Math.floor(size - 0.5), line = new Float32Array(N), frac = size - 0.5 - N; let seed = midi * 7919, last = 0;
  for (let i = 0; i < N; i++) { seed = (seed * 16807) % 2147483647; const v = seed / 1073741823.5 - 1; line[i] = last = palm ? 0.7 * last + 0.3 * v : 0.35 * last + 0.65 * v; }
  const damp = palm ? 0.965 : 0.9965; let k = 0, all = 0; for (let i = 0; i < n; i++) { const a = line[k], b = line[(k + 1) % N], c = line[(k + 2) % N]; out[i] = a; line[k] = damp * 0.5 * ((a + b) * (1 - frac) + (b + c) * frac); k = (k + 1) % N; }
  for (const v of out.subarray(0, 4000)) all += v * v; const loud = 0.25 / Math.sqrt(all / 4000); for (let i = 0; i < n; i++) out[i] *= loud * Math.min(1, (n - i) / 800);
  return strings[key] = out;
}
/* Räknar fram en del av låten i bakgrunden */
export async function render(name) {
  const p = SONG[name], c = new OfflineAudioContext(2, Math.ceil((LONG + TAIL) * RATE), RATE), master = c.createDynamicsCompressor(); master.threshold.value = -16; master.ratio.value = 3; master.connect(c.destination);
  const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, filter = (type, f, to, q = 0.7) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const pan = (v, to) => { const s = c.createStereoPanner(); s.pan.value = v; s.connect(to); return s; };
  // Förstärkaren: distorsion och en högtalare som tar bort det vassa
  const speaker = (drive, side, vol) => { const w = c.createWaveShaper(), n = 1024, curve = new Float32Array(n), k = 1 + drive * 9; for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; curve[i] = Math.tanh(x * k) / Math.tanh(k); } w.curve = curve; w.oversample = '2x'; w.connect(filter('highpass', 130, filter('lowpass', 4200, gain(vol, pan(side, master))))); return w; };
  const buffers = new Map(), play = (data, at, vol, to, rate = 1) => { let b = buffers.get(data); if (!b) { b = c.createBuffer(1, data.length, RATE); b.copyToChannel(data, 0); buffers.set(data, b); } const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(gain(vol, to)); s.start(Math.max(0, at)); };
  const hiss = new Float32Array(RATE); for (let i = 0; i < RATE; i++) hiss[i] = Math.random() * 2 - 1;
  const noise = (at, len, vol, type, f, to = master) => { const g = c.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0008, at + len); g.connect(to); const s = c.createBufferSource(); let b = buffers.get(hiss); if (!b) { b = c.createBuffer(1, RATE, RATE); b.copyToChannel(hiss, 0); buffers.set(hiss, b); } s.buffer = b; s.connect(filter(type, f, g)); s.start(at, Math.random() * 0.4, len + 0.02); };
  const tone = (at, from, to, len, vol, type = 'sine', out = master) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + len * 0.6); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0008, at + len); o.connect(g).connect(out); o.start(at); o.stop(at + len + 0.02); };
  const rhythm = speaker(p.drive, -0.45, 0.42), lead = speaker(0.45, 0.4, 0.4), organ = filter('lowpass', 1100, gain(p.pad * 0.05, master), 0.5), low = filter('lowpass', 620, gain(0.5, master)), E = BEAT / 2;
  for (let bar = 0; bar < BARS; bar++) {
    const t = bar * 4 * BEAT, [notes, root] = CHORD[p.chords[bar]], fill = p.fill && bar === BARS - 1;
    // Orgeln ligger mjukt under, med två lätt ostämda toner per ackordton
    for (const m of notes.slice(-3)) for (const cents of [-7, 7]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = cents; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.35); g.gain.setValueAtTime(1, t + 3.7 * BEAT); g.gain.linearRampToValueAtTime(0, t + 4.4 * BEAT); o.connect(g).connect(organ); o.start(t); o.stop(t + 4.5 * BEAT); }
    for (const e of p.strum) { const up = e % 2, list = p.palm ? notes.slice(0, 3) : up ? [...notes].reverse().slice(0, 4) : notes; list.forEach((m, j) => play(pluck(m, p.palm && e % 4 !== 0), t + e * E + j * (p.palm ? 0.003 : 0.011), (up ? 0.2 : 0.3) * (e % 4 ? 0.85 : 1), rhythm)); }
    for (let e = 0; e < 8; e++) { const m = root + (e === 7 && bar < BARS - 1 ? 7 : e % 4 === 3 ? 12 : 0), at = t + e * E; tone(at, hz(m), hz(m), E * 1.05, e % 2 ? 0.34 : 0.44, 'sawtooth', low); tone(at, hz(m), hz(m), E, 0.3, 'sine', low); }
    for (const e of p.kick) { tone(t + e * E, 150, 46, 0.26, 0.85); noise(t + e * E, 0.02, 0.25, 'highpass', 2500); }
    for (const e of fill ? [2, 4, 5, 6, 6.5, 7, 7.5] : p.toms ? [2, 6, 7] : [2, 6]) { const soft = e % 1 || (fill && e > 4 && e < 7) ? 0.6 : 1; if (p.toms && e === 7) { tone(t + e * E, 190, 110, 0.24, 0.5); continue; } noise(t + e * E, 0.19, 0.5 * soft, 'bandpass', 2100); noise(t + e * E, 0.1, 0.22 * soft, 'highpass', 5200); tone(t + e * E, 230, 165, 0.12, 0.34 * soft, 'triangle'); }
    for (let e = 0; e < 8 * p.hat; e++) noise(t + e * E / p.hat, e % (2 * p.hat) === 1 ? 0.1 : 0.045, e % p.hat ? 0.05 : 0.1, 'highpass', 7600); if (p.shake) for (let e = 0; e < 16; e++) noise(t + e * E / 2, 0.05, e % 4 === 2 ? 0.12 : 0.05, 'bandpass', 9000);
    if (p.crash && bar === 0) noise(t, 1.3, 0.24, 'highpass', 4800);
  }
  for (const [e, m, len] of p.lead) { const data = pluck(m); play(data, e * E, 0.42, lead); if (len > 2) play(data, e * E + 0.012, 0.16, lead, 1.004); [0.17, 0.09, 0.045].forEach((v, k) => play(data, e * E + BEAT * 0.75 * (k + 1), v, lead)); }   // långt eko, som i en tom replokal
  return c.startRendering();
}

const ORDER = { lugnt: ['vers', 'vers2', 'refrang', 'refrang2'], fart: ['fart', 'fart'], fest: ['refrang', 'refrang2'] }, VOLUME = 0.5;
export const band = {
  on: store.get('musik') !== 'av', parts: null, loading: false, out: null, next: 0, from: 0, at: 0, mood: 'lugnt', live: [], quiet: 0,
  /* Takten just nu, i slag. Utan ljud går den efter världens egen klocka. */
  beat(t) { return this.out && sound.ctx.currentTime >= this.from ? (sound.ctx.currentTime - this.from) / BEAT : t / BEAT; },
  async load() { this.loading = true; const parts = {}; try { for (const name of Object.keys(SONG)) parts[name] = await render(name); this.parts = parts; } catch { this.on = false; } this.loading = false; },
  /* Anropas varje bild. play = bandet ska spela nu, mood = lugnt, fart (boss och jakt) eller fest (bonusbana) */
  tick(play, mood) {
    const c = sound.ctx; if (!(play && this.on && sound.on && c?.state === 'running')) return this.stop();
    if (!this.parts) { if (!this.loading) this.load(); return; }
    const now = c.currentTime; if (!this.out) { this.out = c.createGain(); this.out.gain.setValueAtTime(0.0001, now); this.out.gain.exponentialRampToValueAtTime(VOLUME, now + 0.4); this.out.connect(sound.out); this.next = this.from = now + 0.08; this.at = 0; }
    if (mood !== this.mood) { this.mood = mood; this.at = 0; }
    if (now < this.next - 0.3) return;
    if (now > this.next) this.next = this.from = now + 0.05;                  // datorn hann inte med, börja om på ett jämnt slag
    const list = ORDER[this.mood], s = c.createBufferSource(); s.buffer = this.parts[list[this.at++ % list.length]]; s.connect(this.out); s.start(this.next); this.next += LONG; s.onended = () => { this.live = this.live.filter(q => q !== s); }; this.live.push(s);
  },
  /* Sänker musiken en stund, så att rösten och signalerna hörs */
  duck(len = 0.7) { if (!this.out) return; const g = this.out.gain, now = sound.ctx.currentTime; g.cancelScheduledValues(now); g.setTargetAtTime(VOLUME * 0.4, now, 0.03); g.setTargetAtTime(VOLUME, now + len, 0.2); },
  stop() { if (!this.out) return; const g = this.out, now = sound.ctx.currentTime; g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0.0001, now, 0.08); for (const s of this.live) s.stop(now + 0.5); setTimeout(() => g.disconnect(), 700); this.live = []; this.out = null; this.mood = 'lugnt'; },
};
