/* Musiken i passet. Noterna kommer från latar.js och planeras en kvarts sekund framåt mot ljudklockan, så att takten är jämn även när bilden hackar.
   Passets gång (gang.js) håller reda på var i takten vi är. Här räknas det om till när varje not ska låta. */
import { CONFIG } from '../config.js';
import { damp } from '../util.js';
import { sound, voice } from '../sound.js';
import { lat, noter, STEG, TAKTER } from './latar.js';

const M = CONFIG.traning.musik, AHEAD = 0.25, hz = n => 261.63 * 2 ** (n / 12), KLANG = ['triangle', 'sine', 'square', 'triangle'];
export const musik = {
  bus: null, extra: null, vol: 2, seed: 0, song: null, songs: [], next: 0, first: 0, lag: null, clock: 0, level: 0, breath: -1, quiet: false,
  begin(vol) { Object.assign(this, { vol, songs: [], song: null, next: 0, first: 0, lag: null, clock: 0, level: 0, breath: -1, seed: Math.floor(Math.random() * 1e9) }); if (sound.ctx && !this.bus) { this.bus = sound.ctx.createGain(); this.bus.gain.value = 0; this.bus.connect(sound.out); this.extra = sound.ctx.createGain(); this.extra.connect(sound.out); } if (this.extra) this.extra.gain.value = M.volym[vol] ? 0.4 + 0.6 * M.volym[vol] : 0; },
  /* Tystnar mjukt, till exempel i pausen */
  still(yes) { this.quiet = yes; if (yes) { this.lag = null; if (this.bus) this.bus.gain.setTargetAtTime(0, sound.ctx.currentTime, 0.08); this.level = 0; } },
  end() { this.still(true); this.song = null; },
  /* g = passets gång, dt = tid sedan förra bilden */
  tick(g, dt) {
    const c = sound.ctx; if (!c || !this.bus || this.quiet) return; this.clock += dt;
    // Rösten går före musiken
    const talks = !!globalThis.speechSynthesis?.speaking, want = M.volym[this.vol] * (talks ? M.rost : 1); this.level += (want - this.level) * damp(talks ? 9 : 2.5, dt); this.bus.gain.setTargetAtTime(sound.on ? this.level : 0, c.currentTime, 0.03);
    // lag = skillnaden mellan ljudklockan och passets klocka. Den jämnas ut, för bilderna kommer lite olika tätt.
    const off = c.currentTime - this.clock; this.lag = this.lag === null || Math.abs(off - this.lag) > 0.08 ? off : this.lag + (off - this.lag) * 0.04; if (!this.vol) return;
    if (!g.bpm) return this.air(g); const beat = 60 / g.bpm, now = this.lag + this.clock, step = g.beat * 4; if (this.next < step - 1 || this.next > step + 8) this.next = Math.ceil(step);
    for (; (this.next - step) * beat / 4 < AHEAD; this.next++) this.play(this.next, now + (this.next - step) * beat / 4 - c.currentTime, beat / 4, g);
  },
  play(step, at, len, g) {
    if (!this.song || step - this.first >= STEG * TAKTER) { this.first = Math.floor(step / STEG) * STEG; this.song = lat(this.seed + this.songs.length * 7919, this.songs); this.songs = [...this.songs, this.song].slice(-4); }
    const ned = g.fas === 'ned', out = this.bus, o = { at: Math.max(0, at), out };
    for (const n of noter(this.song, step - this.first, g.now?.rest || g.fas !== 'pass' ? 1 : 2)) {
      const f = n.n === undefined ? 0 : hz(n.n), vol = ned ? 0.6 : 1;
      if (n.vad === 'kick') { sound.tone(135, { ...o, to: 44, len: 0.17, vol: 0.5 * n.vol * vol, type: 'sine' }); sound.noise(0.02, 0.1 * vol, 2500, o); } else if (n.vad === 'hat') { if (!ned) sound.noise(0.045, 0.055 * n.vol, 7800, { ...o, type: 'highpass' }); } else if (n.vad === 'klapp') sound.noise(0.13, 0.26 * n.vol, 1700, { ...o, type: 'bandpass' });
      else if (n.vad === 'bas') { sound.tone(f / 2, { ...o, len: len * n.len, vol: 0.2 * vol }); sound.tone(f / 4, { ...o, len: len * n.len, vol: 0.14 * vol, type: 'sine' }); }
      else if (n.vad === 'ackord') sound.tone(f, { ...o, len: len * n.len, vol: 0.05, rise: len * 2, type: this.song.klang === 2 ? 'triangle' : 'sine' });
      else sound.tone(f * 2, { ...o, len: len * n.len, vol: this.song.klang === 2 ? 0.035 : 0.1, type: KLANG[this.song.klang], pan: this.song.klang % 2 ? 0.25 : -0.25 });
    }
  },
  /* När inget går i takt följer ljudet andetagen: ett mjukt ackord in och ett ut */
  air(g) {
    const d = g.del; if (!d?.breath) return; const [inn, ut] = d.breath, t = g.into, n = Math.floor(t / (inn + ut)), half = t % (inn + ut) >= inn ? 1 : 0, key = g.i * 1000 + n * 2 + half; if (key === this.breath) return; this.breath = key;
    const root = [0, 5, -3, 2][(g.i + n) % 4], len = (half ? ut : inn) + 1.5; for (const k of half ? [0, 7, 14] : [0, 4, 9]) sound.tone(hz(root + k - 5), { len, vol: 0.055, rise: len * 0.4, type: 'sine', out: this.bus, pan: (k - 7) / 20 });
  },
  /* Tre toner i takten före ett byte. Den sista är högst. */
  ton(n) { if (this.extra) sound.tone([1175, 880, 880][n - 1], { len: 0.16, vol: 0.13, type: 'sine', out: this.extra }); },
  plinga(list, step = 0.12) { if (this.extra) list.forEach((n, i) => sound.tone(hz(n), { at: i * step, len: 0.7, vol: 0.12, type: 'sine', out: this.extra, room: 0.2 })); },
};
/* Rösten säger bara det som behövs: nästa rörelse och vägskälet. Lugnare i den lugna stunden. */
export const saga = (text, on, calm = false) => { if (on && sound.on && musik.vol) voice.say(text, { rate: calm ? 0.9 : 1.05, own: true }); };
