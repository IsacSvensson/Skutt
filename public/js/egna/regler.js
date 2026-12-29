/* Reglerna för världarnas egna banor. En bana är en lista med moment som kommer mot figuren, och varje moment har en tid och en rörelse:
     fil = stå i rätt fil, hopp = hoppa, ducka = ducka, hand = upp med handen, luta = luta sig åt way, ben = stå på ett ben.
   Ingen kan förlora: den som missar ett moment får bara inga poäng för det. Filen vet inget om bilden eller ljudet, så allt testas i Node. */
import { CONFIG } from '../config.js';
import { clamp, mix } from '../util.js';
import { Stages } from '../rules.js';

/* Hur svår banan är: 0 vid svårigheten där händelserna börjar, 1 när den är som svårast */
export const hardness = hard => clamp((hard - CONFIG.events.from) / CONFIG.egen.rise, 0, 1);

/* Går mellan filerna, ett steg i taget. Står aldrig kvar två gånger i rad. */
function walker(lane, random) {
  let here = lane, still = false;
  return () => { still = !still && random() < 0.22; if (!still) { const l = [0, 1, 2].filter(x => Math.abs(x - here) === 1); here = l[Math.floor(random() * l.length)]; } return here; };
}

/* Låtarna i musikvärlden: gamla visor som alla får använda. Varje par är en rörelse och två toner, räknat i halvtoner från grundtonen. null = paus.
   Ett par i ett par är två snabba toner. bass = grundtonen under varje par. */
export const SONGS = {
  stjarna: { name: 'Blinka lilla stjärna', notes: [[0, 0], [7, 7], [9, 9], [7, null], [5, 5], [4, 4], [2, 2], [0, null], [7, 7], [5, 5], [4, 4], [2, null], [0, 0], [7, 7], [9, 9], [7, null], [5, 5], [4, 4], [2, 2], [0, null]], bass: [0, 0, 5, 0, 5, 0, -5, 0, 0, 5, 0, -5, 0, 0, 5, 0, 5, 0, -5, 0] },
  jakob: { name: 'Broder Jakob', notes: [[0, 2], [4, 0], [0, 2], [4, 0], [4, 5], [7, null], [4, 5], [7, null], [[7, 9], [7, 5]], [4, 0], [[7, 9], [7, 5]], [4, 0], [0, -5], [0, null], [0, -5], [0, null]], bass: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -5, 0, -5, 0] },
  gladje: { name: 'Till glädjen', notes: [[4, 4], [5, 7], [7, 5], [4, 2], [0, 0], [2, 4], [4, 2], [2, null], [4, 4], [5, 7], [7, 5], [4, 2], [0, 0], [2, 4], [2, 0], [0, null]], bass: [0, 0, 0, -5, 0, 0, 0, -5, 0, 0, 0, -5, 0, 0, -5, 0] },
};

/* Varje plan svarar med { items, length } och det som scenografin behöver veta. k = svårighet 0 till 1, gap = sekunder mellan momenten, count = antal. */
export const PLANS = {
  /* Slalom: kliv genom portarna, ducka under målgirlangerna och hoppa på hoppbackens kant */
  vinter({ gap, count, lane, random }) {
    const items = [], next = walker(lane, random); let t = 1.4;
    for (let i = 0; i < count; i++, t += gap) items.push(i % 4 === 3 ? { t, need: 'ducka', kind: 'girlang' } : { t, need: 'fil', kind: 'port', lane: next() });
    t += 1.2; items.push({ t, need: 'hopp', kind: 'backe', early: 0.5, late: 0.25, points: 10 });
    return { items, jump: t, fly: 2.5, length: t + 5 };
  },

  /* Lianer: sträck upp handen för att gripa tag, hoppa för att släppa. Varannan gång hänger två lianer efter varandra.
     swings = [när man tar tag, när man släpper], floors = plattformarna däremellan */
  djungel({ gap, count, random }) {
    const items = [], swings = [], floors = [], fly = 0.75, run = 0.95; let t = 1.5, from = -9;
    for (let i = 0; i < count; i++) {
      floors.push([from, t]); const two = i % 2 === 1;
      for (let n = 0; n < (two ? 2 : 1); n++, t += gap) { items.push({ t, need: 'hand', kind: 'grepp', early: n ? 0.6 : 1, late: 0.3, vine: swings.length, points: 4 }); swings.push([t, t + gap, random() < 0.5 ? -1 : 1]); }
      items.push({ t, need: 'hopp', kind: 'slapp', vine: swings.length - 1, points: 6 }); t += fly; from = t - 0.08; t += run;
    }
    floors.push([from, 99]); return { items, swings, floors, fly, length: t + 0.4 };
  },

  /* Geléhoppet: figuren studsar själv, spelaren kliver till nästa gelé. På guldgelén hoppar man och studsar jättehögt.
     hops = [landning, nästa landning, höjd] */
  godis({ gap, count, lane, random }) {
    const items = [], hops = [], next = walker(lane, random); let t = 1.6, here = lane; hops.push([t - gap, t, 1.6]);
    for (let i = 0; i < count; i++) {
      const gold = i % 4 === 3, long = gold ? gap * 1.9 : gap; if (!gold) here = next();
      items.push(gold ? { t, need: 'hopp', kind: 'guld', lane: here, early: 0.4, late: 0.3, points: 8 } : { t, need: 'fil', kind: 'gele', lane: here, late: 0.06, reach: 1.35 });
      hops.push([t, t + long, gold ? 5.4 : 2.1]); t += long;
    }
    return { items, hops, length: t + 0.9, end: t };
  },

  /* 2D-läget: hoppa över och ducka under, som i ett gammalt tv-spel. Svampen gör figuren till en jätte som krossar allt en stund. */
  spel({ gap, count, random }) {
    const items = [], from = Math.floor(count * 0.45); let t = 1.8, last = [], coin = 0;
    for (let i = 0; i < count; i++, t += gap) {
      if (i === from) { items.push({ t, need: 'hopp', kind: 'svamp', early: 0.75, late: 0.12, points: 8 }); last = ['hopp']; continue; }
      if (i > from && i <= from + 3) { items.push({ t, need: 'fri', kind: ['taggar', 'dyno', 'block'][i - from - 1], big: true, points: 3 }); if (i === from + 3) t += 0.5; last = []; continue; }
      const kinds = ['taggar', 'grop', 'dyno', 'fraga', 'block'].filter(q => { const need = q === 'dyno' ? 'ducka' : 'hopp'; return !(last.at(-1) === need && last.at(-2) === need) && !(q === 'fraga' && coin >= 2); }), kind = kinds[Math.floor(random() * kinds.length)], need = kind === 'dyno' ? 'ducka' : 'hopp';
      if (kind === 'fraga') coin++; items.push({ t, need, kind, early: need === 'hopp' ? 0.7 : 0.45, late: need === 'hopp' ? 0.12 : 0.3 }); last.push(need);
    }
    t += 0.7; items.push({ t, need: 'hopp', kind: 'flagga', early: 0.6, late: 0.3, points: 10 });
    return { items, giant: [items[from].t + 0.35, items[from + 3].t + 0.45], flag: t, length: t + 3.2 };
  },

  /* Taktbanan: spelaren gör melodin. Låga toner ligger till vänster och höga till höger, men man kliver aldrig mer än en fil i taget.
     Varje fras slutar med ett hopp eller en hand i luften. solo = trumma fritt på slutet. */
  musik({ gap, lane, random }) {
    const names = Object.keys(SONGS), song = names[Math.floor(random() * names.length)], { notes } = SONGS[song], items = [], start = 1.6; let here = lane, hop = random() < 0.5;
    notes.forEach((pair, i) => {
      const t = start + i * gap, long = pair[1] === null, tone = Array.isArray(pair[0]) ? pair[0][0] : pair[0], want = tone <= 2 ? 0 : tone <= 5 ? 1 : 2;
      if (long) { hop = !hop; return items.push({ t, need: hop ? 'hopp' : 'hand', kind: 'ton', lane: here, notes: pair, early: 0.45, late: 0.3, points: 6 }); }
      here += Math.sign(want - here); items.push({ t, need: 'fil', kind: 'ton', lane: here, notes: pair, late: 0.25 });
    });
    const from = start + notes.length * gap; return { items, song, beat: gap / 2, start, solo: [from, from + 4.2], length: from + 4.6 };
  },

  /* Skateparken: en ramp, ett räcke och en låda för manual, om och om igen, och sist en jätteramp över poolen.
     Före varje sak byter man fil. ramps = [kanten, fil], rails och pads = [början, slutet, fil] */
  skate({ gap, count, lane, random }) {
    const items = [], ramps = [], rails = [], pads = [], next = walker(lane, random), first = random() < 0.5; let t = 1.6, way = random() < 0.5 ? -1 : 1;
    for (let i = 0; i < count; i++) {
      const here = next(), kind = ['ramp', first ? 'racke' : 'manual', first ? 'manual' : 'racke'][i % 3]; items.push({ t, need: 'fil', kind: 'led', lane: here, late: 0.1 }); t += gap;
      if (kind === 'ramp') { items.push({ t, need: 'hopp', kind, lane: here, early: 0.5, late: 0.25, points: 8 }); ramps.push([t, here]); t += 1.75; continue; }
      const from = t - 0.3, rail = kind === 'racke'; t += rail ? 0.95 : 0.8; for (let n = 0; n < 2; n++, t += rail ? 1.45 : 1.3) { items.push(rail ? { t, need: 'luta', kind, lane: here, way, early: 0.9, late: 0.4, cue: 1.2, points: 6 } : { t, need: 'ben', kind, lane: here, early: 0.35, late: 0.5, cue: n ? 1.25 : 1.9, points: 6 }); way = -way; }
      const to = t - (rail ? 0.85 : 0.75); (rail ? rails : pads).push([from, to, here]); t = to + 0.65;
    }
    t += 1; items.push({ t, need: 'hopp', kind: 'jatteramp', early: 0.5, late: 0.25, points: 10 });
    return { items, ramps, rails, pads, jump: t, length: t + 4.6 };
  },

  /* Kyrkogården: varannan gång gapar gravar i två av filerna, däremellan händer, nät och spöken. Spökena skräms bort med lyktan, alltså med handen uppe.
     Sist hoppar man ut genom gapet på jätteskallen. */
  halloween({ gap, count, lane, random }) {
    const items = [], next = walker(lane, random), scares = [{ need: 'hand', kind: 'spoke', early: 1, late: 0.35, cue: 2, points: 6 }, { need: 'hopp', kind: 'hander' }, { need: 'ducka', kind: 'nat' }]; let t = 1.7, n = 0;
    for (let i = 0; i < count; i++, t += gap) items.push(i % 2 ? { t, ...scares[n++ % 3] } : { t, need: 'fil', kind: 'grav', lane: next(), late: 0.1 });
    t += 0.8; items.push({ t, need: 'hopp', kind: 'gap', early: 0.6, late: 0.3, points: 10 });
    return { items, gate: t, length: t + 1.6 };
  },
};

/* Hopp och duckningar som görs på sekunden när får en egen belöning. Handen räknas inte, den får gärna vara uppe i god tid. */
const PERFECT = 0.13, AGO = { hopp: 'hop', ducka: 'duck' };

/* Så avgörs om en rörelse räknas. since = sekunder sedan momentet skulle göras. hop, duck och hand i läget är sekunder sedan rörelsen. */
const early = (i, since, ago, c) => since - ago >= -(i.early ?? c.early);
const MOVES = {
  fil: (i, p, since, c) => Math.abs(p.x - CONFIG.laneX[i.lane]) < (i.reach ?? c.reach),
  hopp: (i, p, since, c) => early(i, since, p.hop, c),
  ducka: (i, p, since, c) => early(i, since, p.duck, c),
  hand: (i, p, since, c) => early(i, since, p.hand, c),
  luta: (i, p, since, c) => early(i, since, p.luta[i.way < 0 ? 0 : 1], c),
  ben: (i, p, since, c) => early(i, since, p.ben, c),
  fri: () => true,
};
export const MEDALS = [[0.85, 'guld'], [0.6, 'silver'], [0, 'brons']];

/* En egen bana från början till slut. state: vanta = de sista hindren passerar, in = banan börjar, kor = nu gäller det, ut = medaljen delas ut.
   now = sekunder sedan startlinjen. Det räknas i meter, så att allt på banan följer marken även när farten ändras. */
export class Track extends Stages {
  constructor(level, world, hard = level) {
    super(); const k = hardness(hard), c = CONFIG.egen[world];
    Object.assign(this, { level, world, k, speed: mix(...c.speed, k), now: -CONFIG.egen.intro, got: 0, total: 0, items: [], length: 0, beats: 0, first: 0 });
  }
  get on() { return this.state !== 'vanta'; }
  get running() { return this.state === 'kor'; }
  get over() { return this.state === 'ut'; }
  get share() { return this.total ? this.got / this.total : 0; }
  get medal() { return MEDALS.find(([from]) => this.share >= from)[1]; }
  /* Nästa moment som spelaren ska göra något åt */
  get next() { return this.items.find(i => i.hit === undefined && i.need !== 'fri') ?? null; }
  get soloing() { return this.running && !!this.solo && this.now >= this.solo[0] && this.now < this.solo[1]; }
  /* Lägger ut banan med början i filen där spelaren står */
  fill(lane, random = Math.random) {
    const c = CONFIG.egen[this.world], plan = PLANS[this.world]({ k: this.k, gap: mix(...c.gap, this.k), count: Math.round(mix(...(c.count ?? [0, 0]), this.k)), lane, random });
    Object.assign(this, plan, { total: plan.items.length }); this.items.forEach((i, n) => { i.n = n; });
  }
  /* Meter kvar till en viss tid på banan */
  ahead(t) { return (t - this.now) * this.speed; }
  /* clear = banan är fri, dist = meter sedan förra steget. Svarar med det nya läget när det ändras, 'slut' när allt är över. */
  update(dt, clear, dist) {
    this.t += dt; if (this.state === 'vanta') return clear ? this.go('in') : null;
    this.now += dist / this.speed;
    if (this.state === 'in' && this.now >= 0) return this.go('kor');
    if (this.running && this.now >= this.length) return this.go('ut');
    return this.over && this.t >= CONFIG.egen.outro ? 'slut' : null;
  }
  /* Svarar med momenten som just har avgjorts. p = { x, hop, duck, hand } och för skateparken luta: [vänster, höger] och ben, i sekunder sedan rörelsen. Ett moment avgörs när det når figuren, även om rörelsen kom lite tidigare. */
  judge(p) {
    const c = CONFIG.egen, done = []; if (!this.running) return done;
    for (let n = this.first; n < this.items.length; n++) {
      const i = this.items[n], since = this.now - i.t; if (i.hit !== undefined) { if (n === this.first) this.first++; continue; }
      if (since < 0) break;
      if (MOVES[i.need](i, p, since, c)) { i.hit = true; i.perfect = i.need in AGO && Math.abs(since - p[AGO[i.need]]) < PERFECT; this.got++; done.push(i); } else if (since > (i.late ?? c.late)) { i.hit = false; done.push(i); }
    }
    return done;
  }
  /* Ett moment som inte längre går att göra, till exempel att släppa en lian man aldrig fick tag i. Det räknas inte åt något håll. */
  skip(item) { if (item && item.hit === undefined) { item.hit = false; item.skipped = true; this.total--; } }
  /* Ett slag under trumsolot */
  drum() { if (!this.soloing) return false; this.beats++; return true; }
}
