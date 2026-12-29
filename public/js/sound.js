import { store } from './util.js';

/* Bruset tonar ut längs den här kurvan */
const FADE = Float32Array.from({ length: 24 }, (_, i) => (1 - i / 23) ** 2);

/* Allt ljud skapas med Web Audio API. Inga ljudfiler. */
export const sound = {
  ctx: null, out: null, room: null, hiss: null, on: store.get('ljud') !== 'av',
  // Webbläsaren tillåter ljud först efter ett klick eller en tangent
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = this.ctx = new AC(), rate = c.sampleRate, limit = c.createDynamicsCompressor(), wet = c.createGain(), tail = c.createBuffer(2, Math.round(rate * 1.1), rate);
      // En kompressor sist gör att många ljud på en gång inte spricker
      limit.threshold.value = -15; limit.knee.value = 16; limit.ratio.value = 5; limit.attack.value = 0.004; limit.release.value = 0.2;
      this.out = c.createGain(); this.out.gain.value = 0.55; this.out.connect(limit).connect(c.destination);
      // Rummet är en kort efterklang av brus som blir mörkare och tystare, olika i vänster och höger öra
      for (const side of [0, 1]) { const d = tail.getChannelData(side); let low = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; low += (Math.random() * 2 - 1 - low) * (0.55 - 0.45 * k); d[i] = low * (1 - k) ** 3.2; } }
      this.room = c.createConvolver(); this.room.buffer = tail; wet.gain.value = 0.8; this.room.connect(wet).connect(this.out);
      // Två sekunder brus som alla brusljud lånar en bit av
      this.hiss = c.createBuffer(1, rate * 2, rate); const d = this.hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  },
  // En ton som startar på from Hz och glider till to Hz. at = sekunder tills den låter, pan = −1 vänster till 1 höger, room = efterklang, rise = sekunder tills den är som starkast, out = en egen volym
  tone(from, { to = from, len = 0.15, vol = 0.3, type = 'triangle', at = 0, pan = 0, room = 0, rise = 0.012, out = this.out } = {}) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime + at, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    const p = this.ctx.createStereoPanner(); p.pan.value = pan; osc.connect(g).connect(p).connect(out); if (room) this.echo(p, room);
    osc.start(t); osc.stop(t + len + 0.03);
  },
  // Filtrerat brus, låter som snö som yr. type = 'highpass' ger cymbaler, 'bandpass' handklapp.
  noise(len, vol, freq, { at = 0, type = 'lowpass', room = 0, out = this.out } = {}) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime + at, src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.hiss; src.loop = true; f.type = type; f.frequency.value = freq; g.gain.setValueCurveAtTime(FADE.map(v => v * vol), t, len);
    src.connect(f).connect(g).connect(out); if (room) this.echo(g, room);
    src.start(t, Math.random() * 1.9); src.stop(t + len + 0.02);
  },
  /* En röst: en sågtand genom två filter som formar munnen till a, o, u, e eller i. rough = hur mycket den morrar, 0 till 1. */
  vocal(mouth, from, { to = from, len = 0.4, vol = 0.3, rough = 0, at = 0, room = 0.3 } = {}) {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + at, osc = c.createOscillator(), growl = c.createGain(), g = c.createGain(), [one, two] = { a: [720, 1150], o: [430, 780], u: [300, 640], e: [480, 1850], i: [290, 2250] }[mouth];
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(from, t); osc.frequency.exponentialRampToValueAtTime(to, t + len); growl.gain.value = 1 - rough / 2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, len * 0.25)); g.gain.setValueAtTime(vol, t + len * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    for (const [f, q, v] of [[one, 4, 2], [two, 7, 1.3]]) { const b = c.createBiquadFilter(), w = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; w.gain.value = v; osc.connect(b).connect(w).connect(growl); }
    if (rough) { const l = c.createOscillator(), d = c.createGain(); l.frequency.value = 23 + Math.random() * 9; d.gain.value = rough / 2; l.connect(d).connect(growl.gain); l.start(t); l.stop(t + len); }
    growl.connect(g).connect(this.out); this.echo(g, room); osc.start(t); osc.stop(t + len + 0.03);
  },
  /* Ett ackord på elgitarr: sågtänder som pressas ihop så att de sprakar */
  chord(list, { len = 0.8, vol = 0.16, at = 0 } = {}) {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + at, press = c.createWaveShaper(), low = c.createBiquadFilter(), g = c.createGain(); press.curve = Float32Array.from({ length: 256 }, (_, i) => Math.tanh((i / 127.5 - 1) * 4)); low.type = 'lowpass'; low.frequency.setValueAtTime(3200, t); low.frequency.exponentialRampToValueAtTime(900, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(vol * 0.45, t + len * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    for (const f of list) for (const off of [-4, 4]) { const o = c.createOscillator(), w = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = off; w.gain.value = 0.7 / list.length; o.connect(w).connect(press); o.start(t); o.stop(t + len + 0.03); }
    press.connect(low).connect(g).connect(this.out); this.echo(g, 0.35);
  },
  echo(node, much) { const g = this.ctx.createGain(); g.gain.value = much; node.connect(g).connect(this.room); },
  /* Instrumenten i Taktbanan. n = halvtoner från C, at = sekunder tills det låter */
  bell(n, { at = 0, len = 1.2, vol = 0.24, pan = 0 } = {}) { const f = 523.25 * 2 ** (n / 12); this.tone(f, { at, len, vol, type: 'sine', pan, room: 0.5 }); this.tone(f / 2, { at, len: len * 0.75, vol: vol * 0.55, pan, room: 0.3 }); this.tone(f * 4, { at, len: 0.16, vol: vol * 0.16, type: 'sine', pan, room: 0.5 }); },
  bass(n, at, len) { const f = 130.81 * 2 ** (n / 12); this.tone(f, { at, len, vol: 0.2 }); this.tone(f / 2, { at, len, vol: 0.16, type: 'sine' }); },
  kick(at = 0, vol = 0.5) { this.tone(135, { to: 44, at, len: 0.17, vol, type: 'sine' }); this.noise(0.02, 0.14, 2500, { at }); },
  hat(at = 0, vol = 0.07) { this.noise(0.05, vol, 7500, { at, type: 'highpass' }); },
  clap(at = 0, vol = 0.34) { this.noise(0.13, vol, 1700, { at, type: 'bandpass', room: 0.35 }); },
  tom(k, at = 0) { const f = [98, 131, 165, 208][k % 4]; this.tone(f * 1.6, { to: f, at, len: 0.26, vol: 0.42, type: 'sine', pan: (k % 4 - 1.5) * 0.4, room: 0.25 }); this.noise(0.05, 0.22, 1900, { at }); },
  crashCymbal(at = 0) { this.noise(1.1, 0.26, 5200, { at, type: 'highpass', room: 0.4 }); },
  // Poängljudet klättrar i en pentatonisk skala när sviten växer
  score(streak) { const s = [0, 2, 4, 7, 9, 12, 14, 16, 19], f = 523 * 2 ** (s[Math.min(streak - 1, 8)] / 12);
    this.tone(f, { len: 0.12 }); this.tone(f * 1.5, { len: 0.22, at: 0.07 }); },
  streak() { [659, 784, 988, 1319].forEach((f, i) => this.tone(f, { at: 0.1 + i * 0.07, len: 0.2, vol: 0.22 })); },
  crash() { this.noise(0.45, 0.9, 900); this.tone(190, { to: 55, len: 0.35, type: 'sawtooth', vol: 0.22 }); },
  heart() { [784, 1175].forEach((f, i) => this.tone(f, { at: i * 0.1, len: 0.25, vol: 0.26 })); },
  level() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, { at: i * 0.09, len: 0.24, vol: 0.24 })); },
  // Ett eget ljud per rörelse: uppåt = hoppa, nedåt = ducka, från sidan = kliv åt det hållet
  cue(name, text) {
    if (name === 'hoppa') { this.tone(440, { len: 0.1, vol: 0.2 }); this.tone(660, { to: 990, len: 0.18, vol: 0.24, at: 0.1 }); }
    if (name === 'ducka') { this.tone(520, { len: 0.1, vol: 0.2 }); this.tone(390, { to: 200, len: 0.22, vol: 0.28, at: 0.1 }); }
    if (name === 'vanster' || name === 'hoger') { const pan = name === 'vanster' ? -1 : 1; this.tone(587, { len: 0.09, vol: 0.3, pan }); this.tone(587, { len: 0.12, vol: 0.3, pan, at: 0.14 }); }
    if (name === 'handV' || name === 'handH' || name === 'upp') this.tone(1319, { len: 0.2, vol: 0.18, type: 'sine', pan: name === 'handV' ? -0.8 : name === 'handH' ? 0.8 : 0 });
    if (name === 'lutaV' || name === 'lutaH') { const pan = name === 'lutaV' ? -0.9 : 0.9; this.tone(494, { to: 740, len: 0.22, vol: 0.26, type: 'sine', pan }); this.tone(740, { len: 0.1, vol: 0.2, type: 'sine', pan, at: 0.22 }); }
    if (name === 'ettben') [587, 740, 880].forEach((f, i) => this.tone(f, { at: i * 0.09, len: 0.16, vol: 0.2, type: 'sine' }));
    if (name === 'nere') { this.tone(520, { len: 0.1, vol: 0.2 }); this.tone(390, { to: 160, len: 0.55, vol: 0.28, at: 0.1 }); }
    if (name === 'spring' || name === 'jakt') [523, 659, 523, 659].forEach((f, i) => this.tone(f, { at: i * 0.08, len: 0.08, vol: 0.22 }));
    voice.say(text ?? { hoppa: 'Hoppa!', ducka: 'Ducka!', nere: 'Ducka länge!', spring: 'Spring!', jakt: 'Spring!', lutaV: 'Luta vänster!', lutaH: 'Luta höger!', ettben: 'Stå på ett ben!', upp: 'Upp med handen!', vanster: 'Vänster!', hoger: 'Höger!' }[name]);
  },
  /* Brädan: smällen mot asfalten i ett hopp, landningen på räcket, skrapet längs det, och glädjen efter ett trick */
  ollie(k = 1) { this.tone(230, { to: 95, len: 0.06, type: 'square', vol: 0.1 * k }); this.noise(0.05, 0.42 * k, 2100, { type: 'bandpass' }); this.noise(0.28, 0.16 * k, 1300, { at: 0.05 }); },
  clack() { this.tone(880, { to: 610, len: 0.09, type: 'square', vol: 0.07, room: 0.3 }); this.tone(1980, { len: 0.22, type: 'sine', vol: 0.08, room: 0.4 }); this.noise(0.06, 0.4, 2800, { type: 'bandpass' }); },
  grind() { this.noise(0.13, 0.15, 3000 + Math.random() * 900, { type: 'bandpass' }); this.tone(1180 + Math.random() * 160, { len: 0.1, type: 'sawtooth', vol: 0.014 }); },
  trick() { [659, 831, 988, 1319].forEach((f, i) => this.tone(f, { at: i * 0.06, len: 0.18, vol: 0.2 })); this.noise(0.3, 0.2, 3400, { at: 0.05 }); },
  /* Hjulen mot marken, hela tiden. Svagt brus som följer farten. much = 0 till 1, hz = tonhöjd. */
  roll(much, hz) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    if (!this.wheels) { if (!much) return; const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = this.hiss; src.loop = true; f.type = 'bandpass'; f.Q.value = 1.1; g.gain.value = 0; src.connect(f).connect(g).connect(this.out); src.start(); this.wheels = { f, g, v: 0 }; }
    const w = this.wheels, v = this.on ? much * 0.075 : 0; if (Math.abs(v - w.v) < 0.002 && v) return; if (v === w.v) return; w.v = v; w.g.gain.setTargetAtTime(v, t, 0.06); w.f.frequency.setTargetAtTime(hz, t, 0.1);
  },
  star(n) { this.tone(1047 * 2 ** (n / 12), { len: 0.1, vol: 0.16, type: 'sine' }); },
  find() { [659, 784, 988, 1319, 1568].forEach((f, i) => this.tone(f, { at: i * 0.07, len: 0.35, vol: 0.24 })); },
  ready() { [523, 784, 1047, 1568].forEach((f, i) => this.tone(f, { at: i * 0.08, len: 0.3, vol: 0.22 })); voice.say('Superkraft!'); },
  power() { this.tone(262, { to: 1047, len: 0.5, vol: 0.28 }); this.noise(0.5, 0.4, 3000); },
  lost() { this.noise(0.4, 0.6, 1800); this.tone(520, { to: 130, len: 0.4, vol: 0.26 }); this.tone(330, { to: 90, len: 0.3, vol: 0.2, at: 0.12 }); },
  /* Bubblan spricker, och sedan låter det som det som var i den */
  pop() { this.tone(420, { to: 1500, len: 0.09, type: 'sine', vol: 0.24 }); this.noise(0.09, 0.3, 4200, { at: 0.02 }); },
  /* Jätten trampar på något. Tonen stiger för varje sak. */
  crunch(k) { this.noise(0.16, 0.42, 900 + 60 * Math.min(k, 12)); this.tone(92, { to: 50, len: 0.14, type: 'square', vol: 0.07 }); this.tone(523 * 2 ** ([0, 2, 4, 7, 9][k % 5] / 12 + Math.min(2, Math.floor(k / 5))), { len: 0.16, vol: 0.16, at: 0.03 }); },
  quake() { this.noise(0.75, 0.85, 260); this.tone(78, { to: 28, len: 0.7, type: 'sine', vol: 0.5 }); this.noise(0.5, 0.3, 1100, { at: 0.06 }); },
  gift(what) {
    this.pop(); ({ jatte: () => { this.tone(62, { to: 186, len: 0.75, type: 'sawtooth', vol: 0.13, at: 0.08 }); [131, 196, 262, 392].forEach((f, i) => this.tone(f, { at: 0.1 + i * 0.11, len: 0.35, vol: 0.2 })); this.noise(0.6, 0.5, 240, { at: 0.5 }); },
      magnet: () => { for (let i = 0; i < 4; i++) this.tone(330 + i * 110, { to: 660 + i * 160, len: 0.16, type: 'sine', vol: 0.18, at: 0.08 + i * 0.13 }); }, skold: () => [523, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, { len: 0.5, vol: 0.12, type: 'sine', at: 0.06 + i * 0.05, room: 0.6 })),
      hjarta: () => this.heart(), port: () => [392, 466, 587, 740, 932].forEach((f, i) => this.tone(f, { len: 1.1, vol: 0.11, type: 'sine', at: 0.08 + i * 0.09, room: 0.7 })) })[what]?.();
    voice.say({ jatte: 'Jätte!', magnet: 'Stjärnmagnet!', skold: 'Sköld!', hjarta: 'Ett hjärta!', port: 'Hemlig port!' }[what]);
  },
  jump() { this.tone(330, { to: 620, len: 0.16, type: 'sine', vol: 0.16 }); },
  land(big = 0) { this.noise(big ? 0.4 : 0.12, big ? 0.8 : 0.28, big ? 900 : 700); this.tone(big ? 150 : 170, { to: 60, len: big ? 0.3 : 0.1, type: 'sine', vol: big ? 0.35 : 0.2 }); },
  smash() { this.noise(0.3, 0.7, 1300); this.tone(140, { to: 45, len: 0.28, type: 'square', vol: 0.14 }); this.tone(880, { to: 1320, len: 0.12, vol: 0.12, at: 0.06 }); },
  // Någon trampar i ett dike: först ett plask, sedan två bubblor
  splash() { this.noise(0.5, 0.56, 1500, { room: 0.25 }); this.noise(0.2, 0.25, 3600, { at: 0.03, type: 'highpass' }); this.tone(330, { to: 90, len: 0.24, vol: 0.17 }); [[0.2, 210, 560], [0.31, 290, 760]].forEach(([at, from, to]) => this.tone(from, { to, at, len: 0.13, type: 'sine', vol: 0.14 })); },
  // Krokodilens käkar slår ihop
  snap() { this.noise(0.05, 0.6, 2300, { type: 'bandpass' }); this.tone(260, { to: 95, len: 0.07, type: 'square', vol: 0.09 }); },
  toss() { this.tone(300, { to: 700, len: 0.2, type: 'sine', vol: 0.18 }); this.noise(0.18, 0.25, 1600); },
  fall(len) { this.tone(1250, { to: 300, len, type: 'sine', vol: 0.13 }); },
  thud() { this.noise(0.28, 0.65, 520); this.tone(125, { to: 42, len: 0.26, type: 'sine', vol: 0.38 }); },
  boss() { [98, 98, 131, 87].forEach((f, i) => this.tone(f, { at: i * 0.22, len: 0.3, type: 'sawtooth', vol: 0.2 })); this.noise(0.7, 0.5, 400); },
  rumble(k) { this.noise(0.75, 0.25 + 0.6 * k, 170 + 120 * k); },
  /* Portarna växer upp. names = vad man får välja mellan, null = den hemliga porten. */
  paths(names) { [262, 330, 392, 523, 659, 784].forEach((f, i) => this.tone(f, { at: i * 0.06, len: 0.9, vol: 0.12, type: 'sine', room: 0.6 })); if (names) voice.say(`Välj väg! ${names[0]} eller ${names[1].toLowerCase()}?`); },
  choose(pick) { if (pick !== null) this.tone(pick ? 784 : 659, { len: 0.16, vol: 0.36, pan: pick ? 0.7 : -0.7 }); },
  warp() { this.tone(180, { to: 1400, len: 0.55, type: 'sine', vol: 0.3, room: 0.6 }); this.noise(0.6, 0.5, 2600, { room: 0.5 }); [784, 1175, 1568].forEach((f, i) => this.tone(f, { at: 0.2 + i * 0.06, len: 0.6, vol: 0.12, type: 'sine', room: 0.7 })); },
  bonus() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, { at: i * 0.09, len: 0.3, vol: 0.24 })); voice.say('Bonusbana!'); },
  gate(n) { const s = [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, (n ?? 1) - 1)], f = 784 * 2 ** (s / 12); this.tone(f, { len: 0.3, vol: 0.2, type: 'sine' }); this.tone(f * 2.76, { len: 0.12, vol: 0.05, type: 'sine' }); this.noise(0.14, 0.3, 3600); },
  whoosh() { this.noise(0.9, 0.7, 1400); this.tone(180, { to: 620, len: 0.8, type: 'sine', vol: 0.16 }); },
  own() { [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, { at: i * 0.1, len: 0.32, vol: 0.24 })); this.tone(1319, { at: 0.55, len: 0.6, vol: 0.2 }); },
  medal(rank) { const n = { guld: 0, silver: -2, brons: -5 }[rank]; [[0, 0], [0, 0.14], [0, 0.28], [4, 0.42], [7, 0.62], [12, 0.82]].forEach(([k, at]) => { const f = 523 * 2 ** ((k + n) / 12); this.tone(f, { at, len: at > 0.8 ? 0.9 : 0.26, vol: 0.24 }); this.tone(f * 0.75, { at, len: at > 0.8 ? 0.9 : 0.22, vol: 0.14 }); }); this.noise(0.9, 0.4, 2800); },
  rush() { this.tone(110, { to: 220, len: 0.5, type: 'sawtooth', vol: 0.2 }); this.noise(0.6, 0.6, 500); voice.say('Fortare!'); },
  hurt() { this.noise(0.12, 0.45, 1800); this.tone(420, { to: 180, len: 0.14, type: 'square', vol: 0.12 }); },
  dizzy() { [880, 740, 880, 740].forEach((f, i) => this.tone(f, { at: i * 0.11, len: 0.12, type: 'sine', vol: 0.2 })); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, { at: i * 0.11, len: 0.28, vol: 0.28 })); this.noise(0.8, 0.5, 2600); },
  /* En flock lyfter: fladdrande vingar och några läten som hör till världen */
  flutter(world) {
    for (let i = 0; i < 9; i++) this.noise(0.05, 0.22 * (1 - i / 11), 1500 - i * 80, { at: i * 0.055, type: 'bandpass', room: 0.2 });
    ({ vinter: () => [0.05, 0.22, 0.31].forEach(at => this.tone(2300, { to: 1850, len: 0.1, vol: 0.06, type: 'sine', at, room: 0.4 })), djungel: () => [0.04, 0.3].forEach((at, i) => this.vocal('a', 940 + i * 90, { to: 700, len: 0.15, vol: 0.1, rough: 0.7, at })),
      godis: () => [1568, 1976, 2349, 2637].forEach((f, i) => this.tone(f, { len: 0.22, vol: 0.055, type: 'sine', at: 0.04 + i * 0.06, room: 0.5 })), spel: () => [880, 1175, 1568].forEach((f, i) => this.tone(f, { len: 0.06, vol: 0.045, type: 'square', at: 0.04 + i * 0.07 })), musik: () => [0.05, 0.36].forEach(at => this.vocal('u', 330, { to: 270, len: 0.26, vol: 0.06, rough: 0.6, at })), skate: () => [0.04, 0.2, 0.34].forEach(at => this.tone(1480, { to: 960, len: 0.16, vol: 0.05, at, room: 0.5 })), halloween: () => [0.03, 0.12, 0.19, 0.31, 0.38].forEach((at, i) => this.tone(4200 + 500 * (i % 3), { to: 3300, len: 0.05, vol: 0.045, type: 'sine', at, room: 0.5 })) })[world]?.();
  },
  /* Tunga steg bredvid vägen, near = 0 till 1. Och elefantens trumpetstöt. */
  stomp(near) { if (near > 0.05) { this.tone(74, { to: 42, len: 0.16, vol: 0.3 * near, type: 'sine' }); this.noise(0.08, 0.16 * near, 320); } },
  /* Ånglokets pust och visselpipa */
  puff(near) { if (near > 0.05) this.noise(0.11, 0.36 * near, 900, { type: 'bandpass' }); },
  toot() { [[0, 0.16], [0.24, 0.5]].forEach(([at, len]) => [698, 880, 1047].forEach((f, i) => this.tone(f, { to: f * 0.985, len, vol: 0.075 - i * 0.011, type: 'triangle', at, room: 0.5 }))); },
  /* Klossbygget: en kloss på plats (k = 0 nederst, 1 överst), allt klart, och raketen som lyfter. Och en fyrverkeripjäs långt bort, k = tonhöjd. */
  block(k) { this.tone(420 + 620 * k, { len: 0.05, vol: 0.09, type: 'square' }); this.noise(0.03, 0.14, 2600); },
  built() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, { len: i === 3 ? 0.4 : 0.09, vol: 0.075, type: 'square', at: i * 0.09, room: 0.4 })); },
  launch() { this.noise(2.6, 0.3, 520, { room: 0.5 }); this.tone(52, { to: 210, len: 2.4, vol: 0.13, type: 'sawtooth', room: 0.4 }); },
  firework(k = 1) { this.tone(105 * k, { to: 42, len: 0.34, vol: 0.32, type: 'sine', room: 0.7 }); this.noise(0.25, 0.2, 700, { room: 0.8 }); for (let i = 0; i < 9; i++) this.noise(0.02, 0.08 * (1 - i / 11), 4200, { at: 0.22 + i * 0.075 + Math.random() * 0.05, type: 'highpass', room: 0.5 }); },
  elephant() { [[430, 690, 0.32, 0], [690, 520, 0.62, 0.3]].forEach(([from, to, len, at]) => { this.tone(from, { to, len, vol: 0.075, type: 'sawtooth', at, room: 0.5 }); this.vocal('a', from * 0.5, { to: to * 0.5, len, vol: 0.2, rough: 0.9, at, room: 0.5 }); }); },
  /* Stjärnfall, och åska långt bort. near = 0 till 1. */
  twinkle(k) { const f = 1568 * 2 ** (Math.floor(k * 5) * 2 / 12); [1, 0.75, 0.5].forEach((m, i) => this.tone(f * m, { len: 0.5, vol: 0.03, type: 'sine', at: i * 0.07, room: 0.8 })); },
  thunder(near) { this.noise(2.8, 0.3 + 0.2 * near, 130 + 90 * near, { room: 0.6 }); this.noise(1.1, 0.16 + 0.16 * near, 260 + 240 * near, { at: 0.12, room: 0.5 }); this.tone(58, { to: 31, len: 1.7, vol: 0.09, type: 'sine', at: 0.05 }); },
  step() { this.noise(0.09, 0.22, 2400); },
  tick() { this.tone(660, { len: 0.12, type: 'square', vol: 0.1 }); },
  go() { this.tone(988, { len: 0.4, type: 'square', vol: 0.12 }); },
  end() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, { at: i * 0.13, len: 0.35, vol: 0.28 })); },
};

/* Läser upp nästa rörelse. Bara svenska röster som finns på datorn används. Webbläsarens
   nätröster skickar texten till en server, så de hoppas över. */
export const voice = {
  on: store.get('rost') !== 'av',
  find() { return globalThis.speechSynthesis?.getVoices().find(v => v.localService && /^sv/i.test(v.lang)); },
  /* rate = hur fort, own = läget har ett eget val för rösten och frågar inte menyns */
  say(text, { rate = 1.25, own = false } = {}) {
    const v = text && (own || this.on) && sound.on ? this.find() : null; if (!v) return;
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = rate; speechSynthesis.speak(u);
  },
};
