/* Banans regler: hur svårt det är vid varje tidpunkt och vilka hinder som kommer. Testas i Node. */
import { CONFIG } from './config.js';

/* Ett värde som ökar eller minskar per nivå och stannar vid sin gräns */
export const ramp = ({ start, step, limit }, level) => (step > 0 ? Math.min : Math.max)(limit, start + step * (level - 1));

/* Läget beskrivs av en nyckel, till exempel "fjall" eller "tid-90-lagom" */
export function modeFrom(key) {
  if (key === 'fjall') {
    const c = CONFIG.climb;
    return { key, climb: true, hearts: c.hearts, seconds: Infinity, name: 'Fjälltoppen',
      at(t) {
        const level = Math.floor(Math.max(0, t) / c.levelTime) + 1;
        return { level, speed: ramp(c.speed, level), gap: ramp(c.gap, level), cue: ramp(c.cue, level), twoLanes: ramp(c.twoLanes, level),
          combo: level < c.comboFrom ? 0 : ramp(c.combo, level - c.comboFrom + 2), comboGap: ramp(c.comboGap, level),
          hold: level < c.holdFrom ? 0 : ramp(c.hold, level - c.holdFrom + 1), mix: level < c.mixFrom ? 0 : ramp(c.mix, level - c.mixFrom + 1) };
      } };
  }
  const [, seconds, tempo] = /^tid-(\d+)-(\w+)$/.exec(key), { speed, gap } = CONFIG.tempo[tempo];
  const same = { level: 1, speed, gap, cue: 2.1, twoLanes: 0.5, combo: 0, comboGap: 0, hold: 0.15, mix: 0 };
  return { key, climb: false, hearts: 0, seconds: +seconds, name: `Tidsrunda, ${seconds} s, ${tempo}`, at: () => same };
}

/* Väljer hinder. Aldrig samma typ tre gånger i rad, och en fri fil ligger alltid
   högst ett steg från där spelaren väntas stå. */
export class Planner {
  constructor(random = Math.random) { this.random = random; this.history = []; this.maybe = [1]; this.lane = 1; this.force = null; }
  pick(list) { return list[Math.floor(this.random() * list.length)]; }

  /* Stjärnor efter hindret: tre i en fil, eller en högt upp som tas med handen. Bara när det finns tid. */
  addStar(row) {
    const c = CONFIG.stars, gap = row.gapAfter, here = this.lane;
    if (this.random() > c.chance) return;
    if (gap >= c.handFrom && this.random() < c.handShare) { row.star = { lane: here, side: this.random() < 0.5 ? -1 : 1 }; return; }
    const lane = gap >= c.moveFrom ? this.pick([0, 1, 2].filter(l => Math.abs(l - here) === 1 && this.maybe.every(m => Math.abs(l - m) <= 1))) : here;
    row.star = { lane, side: 0 };
    // maybe = filer där spelaren kan stå, beroende på om stjärnorna togs. Nästa hinder ska gå att klara från alla.
    this.lane = lane; this.maybe = [...new Set([...this.maybe, lane])];
  }

  /* Två filer är spärrade, och i den tredje ska man hoppa eller ducka */
  addMix(row) {
    const free = [0, 1, 2].filter(l => this.maybe.every(m => Math.abs(l - m) <= 1)), move = free.filter(l => l !== this.lane), lane = this.pick(move.length && this.random() < 0.8 ? move : free);
    row.blocked = [0, 1, 2].filter(l => l !== lane); row.then = this.random() < 0.5 ? 'low' : 'high'; this.lane = lane; this.maybe = [lane];
  }

  /* Ett hinder som bossen har bestämt. Planeraren håller bara reda på var spelaren hamnar. */
  own(row, d) {
    this.force = null; this.history = []; const free = row.free ?? this.lane; this.lane = free; this.maybe = [free];
    return { prefer: free === 0 ? 0 : 2, star: null, level: d.level, cue: d.cue, ...row };
  }

  next(d, simple = false) {
    const h = this.history, forced = this.force; this.force = null;
    const type = forced === 'mix' ? 'block' : forced ?? this.pick(simple ? ['low', 'high'] : ['low', 'high', 'block', 'block'].filter(t => !(h.at(-1) === t && h.at(-2) === t)));
    h.push(type); if (h.length > 4) h.shift();
    const row = { type, blocked: [], prefer: this.random() < 0.5 ? 0 : 2, star: null, gapAfter: d.gap, level: d.level, cue: d.cue };
    if (forced === 'mix') this.addMix(row);
    else if (type === 'block') {
      const here = this.lane, reach = f => this.maybe.every(l => Math.abs(f - l) <= 1), other = l => [0, 1, 2].filter(x => x !== l);
      row.blocked.push(this.random() < 0.85 ? here : this.pick(other(here)));
      if (this.random() < d.twoLanes) {
        const extra = [0, 1, 2].filter(l => !row.blocked.includes(l) && [0, 1, 2].some(f => f !== l && !row.blocked.includes(f) && reach(f)));
        if (extra.length) row.blocked.push(this.pick(extra));
      }
      this.lane = freeLane(row.blocked, here, row.prefer, this.maybe.find(l => l !== here)); this.maybe = [this.lane];
    } else if (!forced && this.random() < d.combo) {  // hoppa och ducka direkt efter varandra
      this.force = type === 'low' ? 'high' : 'low';
      row.gapAfter = d.comboGap;
    } else if (type === 'high' && !forced && !simple && this.random() < d.hold) { row.hold = CONFIG.tunnel.hold; row.gapAfter += row.hold; }
    // Dubbelhindret bestäms ett hinder i förväg, så att det alltid finns tid att både kliva och hoppa
    if (!simple && !this.force && this.random() < d.mix && !(h.at(-1) === 'block' && h.at(-2) === 'block')) { this.force = 'mix'; row.gapAfter = Math.max(row.gapAfter, CONFIG.mixGap); }
    if (!simple && !this.force) this.addStar(row);
    return row;
  }
}

/* Vilken sort ett hinder hör till, och vilka i listan som har kommit på en viss nivå. Listan innehåller hinder av samma typ. */
export const groupOf = k => (k.tunnel ? 'tunnel' : k.roll ? 'rullar' : k.flat ? 'dike' : k.move ?? 'vanlig');
export function introduced(list, kinds, level) {
  const c = CONFIG.intro; let n = 0;
  return list.filter(id => { const s = groupOf(kinds[id]); return (s === 'vanlig' ? 2 * Math.max(0, ++n - c.start) : c[s]) <= level; });
}

/* Ett fallande hinder. eta = sekunder tills det når figuren, cue = så länge i förväg signalen visas, order = 0 eller 1 när två faller samtidigt.
   shadow växer från 0 till 1, y är höjden över banan och since är tiden sedan det landade (negativ före). */
export function fall(eta, cue, order = 0) {
  const c = CONFIG.falling, land = Math.max(c.landMin, cue * c.land) + order * c.apart, start = cue + c.early, t = Math.min(1, Math.max(0, (land + c.time - eta) / c.time));
  return { shadow: Math.min(1, Math.max(0, (start - eta) / (start - land))), y: c.height * (1 - t * t), falling: t > 0, down: eta <= land, since: land - eta };
}

/* Den fria fil som ligger närmast. Är båda sidorna lika nära avgör prefer (0 = vänster, 2 = höger),
   som slumpas per hinder. Annars skulle banan alltid dra åt samma håll. */
export function freeLane(blocked, lane, prefer = 0, also = lane) {
  const cost = l => Math.abs(l - lane) + Math.abs(l - also) + (l === prefer ? 0 : 0.1);
  return [0, 1, 2].filter(l => !blocked.includes(l)).sort((a, b) => cost(a) - cost(b))[0];
}

/* Extra fart på ett färdmedel. Den växer med tiden, men den totala farten stannar vid maxSpeed. */
export const rideBoost = (boost, base, seconds) => Math.max(0, Math.min(CONFIG.ride.maxSpeed - base, boost + CONFIG.ride.accel * seconds));
/* Svårigheten med extra fart: samma avstånd mellan hindren, alltså kortare tid, ner till minsta tillåtna */
export function withRide(d, boost) {
  if (boost <= 0) return d;
  const c = CONFIG.ride, speed = d.speed + boost, k = d.speed / speed;
  return { ...d, speed, gap: Math.max(Math.min(d.gap, c.minGap), d.gap * k), comboGap: Math.max(Math.min(d.comboGap, c.minCombo), d.comboGap * k) };
}

/* Bossens eget anfall: några hinder i en bestämd takt. vagor = bara hopp, is = den fria filen flyttar sig ett steg i taget,
   studs = hoppa och ducka varannan gång, meteorer = faller där spelaren står, riff = samma tre rörelser om och om igen. */
const RIFFS = [['low', 'low', 'high'], ['low', 'high', 'low'], ['high', 'low', 'low'], ['high', 'low', 'high']];
export class BossMove {
  constructor(world, rank = 1, random = Math.random) {
    const m = CONFIG.bossMoves[world]; this.name = m.move; this.text = m.text; this.rank = rank; this.i = 0; this.gap = Math.max(m.min, m.gap - m.quicker * (rank - 1));
    this.riff = RIFFS[Math.floor(random() * RIFFS.length)]; this.flip = random() < 0.5 ? 0 : 1; this.way = this.flip ? 1 : -1; this.random = random;
    if (this.name === 'riff') this.text = this.riff.map((t, i) => (t === 'low' ? 'hopp' : 'duck')).join(', ').replace(/^./, c => c.toUpperCase()) + '!';
  }
  /* lane = filen där spelaren väntas stå. Den fria filen ligger alltid högst ett steg därifrån. */
  next(lane) {
    const i = this.i++, row = { type: 'low', blocked: [], gapAfter: this.gap }, only = free => [0, 1, 2].filter(l => l !== free);
    if (this.name === 'vagor') row.kind = 'jordvag';
    if (this.name === 'studs') { row.type = (i + this.flip) % 2 ? 'high' : 'low'; row.kind = row.type === 'low' ? 'studslag' : 'studshog'; }
    if (this.name === 'riff') { row.type = this.riff[i % 3]; row.kind = row.type === 'low' ? 'ljudlag' : 'ljudhog'; }
    if (this.name === 'is') { if (lane + this.way < 0 || lane + this.way > 2) this.way *= -1; row.free = lane + this.way; Object.assign(row, { type: 'block', kind: 'isfil', blocked: only(row.free) }); }
    if (this.name === 'meteorer') {
      const near = [0, 1, 2].filter(l => Math.abs(l - lane) === 1); row.free = near[Math.floor(this.random() * near.length)];
      Object.assign(row, { type: 'block', kind: 'meteorit', falls: true, blocked: this.rank > 1 && i % 2 ? only(row.free) : [lane] });
    }
    return row;
  }
}


/* Bosskampen: bossen kastar några hinder, blir trött, får tillbaka och börjar om. Vet inget om bilden eller ljudet.
   state: in = den kommer, kast = den kastar, trott = nu kastar man tillbaka, ut = den ger upp */
export class Fight {
  constructor(level) {
    const c = CONFIG.boss; this.level = level; this.rank = Math.max(1, Math.round(level / c.every));
    this.full = this.hp = c.bars * c.hits; this.state = 'in'; this.t = 0; this.time = 0; this.round = 0; this.hits = 0; this.won = null; this.left = 0; this.plain = 0; this.thrown = 0; this.move = null; this.final = false;
  }
  get attacks() { const c = CONFIG.boss; return Math.min(c.maxAttacks, c.attacks + c.moreAttacks * (this.rank - 1)); }
  // Så många delar har det egna anfallet. I finalen är det längre.
  get own() { const c = CONFIG.boss; return this.final ? Math.min(c.maxLast, c.ownLast + c.moreLast * (this.rank - 1)) : c.own; }
  // Sant när nästa hinder hör till det egna anfallet
  get special() { return this.state === 'kast' && this.left > 0 && this.thrown >= this.plain; }
  /* Räknar av ett anfall. Svarar med hindret om det är bossens eget, annars null. */
  take(world, lane, random) { const own = this.special; this.left--; this.thrown++; if (!own) return null; this.first = !this.move; return (this.move ??= new BossMove(world, this.rank, random)).next(lane); }
  get tired() { return this.state === 'trott'; }
  go(state) { this.state = state; this.t = 0; if (state === 'kast') { this.round++; this.final = this.hp <= CONFIG.boss.hits; this.plain = this.final ? 0 : this.attacks; this.left = this.plain + this.own; this.thrown = 0; this.move = null; } if (state === 'trott') this.floor = Math.max(0, this.hp - CONFIG.boss.hits); return state; }
  // En träff. Högst hits träffar per omgång, så att det blir flera vändor.
  hit() { if (!this.tired || this.hp <= this.floor) return false; this.hp--; this.hits++; return true; }
  /* clear = inga kastade hinder är kvar. Svarar med det nya läget när det ändras, 'slut' när allt är över. */
  update(dt, clear) {
    const c = CONFIG.boss; this.t += dt; this.time += dt;
    if (this.state === 'in' && this.t >= c.intro) return this.go('kast');
    if (this.state === 'kast' && this.left <= 0 && clear) return this.go('trott');
    if (this.state === 'trott' && (this.t >= c.window || (this.hp <= this.floor && this.t > 1))) {
      if (this.hp > 0 && this.round < c.maxRounds) return this.go('kast');
      this.won = this.hp <= 0; return this.go('ut');
    }
    return this.state === 'ut' && this.t >= c.outro ? 'slut' : null;
  }
}

/* Jakten: spelaren springer på stället för att hålla försprånget lead (0 = precis bakom, 1 = långt efter).
   state: vanta = de sista hindren passerar, in = jägaren kommer, spring = nu springer man, ut = jägaren ger upp */
export class Chase {
  constructor(level, kind, heat = 0) { Object.assign(this, { level, kind, heat, state: 'vanta', t: 0, time: 0, lead: CONFIG.chase.start, steps: 0, won: null }); }
  get running() { return this.state === 'spring'; }
  get turned() { return this.state !== 'vanta'; }      // kameran visar figuren framifrån
  get rushing() { const r = CONFIG.chase.rush; return this.running && this.heat > 0 && r.at.some(a => this.t >= a && this.t < a + r.time); }
  get nextHeat() { const h = CONFIG.chase.heat; return this.won === null ? this.heat : !this.won ? Math.max(0, this.heat - 1) : this.lead > h.easy ? Math.min(h.max, this.heat + 1) : this.heat; }
  go(state) { this.state = state; this.t = 0; return state; }
  step() { if (!this.running) return false; this.steps++; this.lead += CONFIG.chase.push * (1 - this.lead); return true; }
  /* clear = banan är fri. Svarar med det nya läget när det ändras, 'slut' när allt är över. */
  update(dt, clear) {
    const c = CONFIG.chase; this.t += dt; if (this.turned) this.time += dt;
    if (this.state === 'vanta') return clear ? this.go('in') : null;
    if (this.state === 'in' && this.t >= c.intro) return this.go('spring');
    if (this.running) { this.lead = Math.max(0, this.lead - (c.drag + c.heat.step * this.heat) * (this.rushing ? c.rush.times : 1) * dt); if (this.t >= c.run) { this.won = this.lead >= c.safe; return this.go('ut'); } }
    return this.state === 'ut' && this.t >= c.outro ? 'slut' : null;
  }
}

/* Bestämmer vad som händer på varje nivå mellan bossarna, så att två rundor inte blir likadana.
   kinds = det som är valt i menyn, last = det som kom först i förra rundan */
export class Events {
  constructor(kinds, bosses = true, last = '', random = Math.random) { Object.assign(this, { kinds, bosses, last, random, past: [] }); }
  at(level) {
    const c = CONFIG.events, p = this.past, first = level <= c.from; if (level < c.from || !this.kinds.length || (this.bosses && level % CONFIG.boss.every === 0)) return null;
    const same = p.at(-1) && p.at(-1) === p.at(-2) ? p.at(-1) : null, before = p.findLast(Boolean) ?? this.last, list = this.kinds.filter(k => k !== same), others = list.filter(k => k !== before);
    let what = null;
    if (list.length && (first || p.at(-1) === null || this.random() >= c.calm)) { const from = others.length && (others.length === list.length || this.random() < c.other) ? others : list.filter(k => k === before); what = from[Math.floor(this.random() * from.length)]; }
    p.push(what); return what;
  }
}

/* Bonusbanans innehåll: grupper av saker, t = sekunder från början. Man behöver aldrig kliva mer än en fil i taget.
   rad = stå i filen, hopp = hoppa, hand = sträck upp en hand, skatt = kommer till alla */
export function bonusPlan(lane, heart = false, random = Math.random) {
  const c = CONFIG.bonus, groups = []; let t = 0.4, here = lane;
  const add = (type, n, rest) => { groups.push({ type, lane: here, t, items: Array.from({ length: n }, (_, i) => ({ kind: type, n: i, t: t + i * c.step, lane: here, side: type === 'hand' ? (i % 2 ? 1 : -1) : 0, y: type === 'hopp' ? 1.9 + 0.55 * Math.sin((i + 0.5) / n * Math.PI) : type === 'hand' ? 2.5 : 1.05 })) }); t += (n - 1) * c.step + rest; };
  const move = () => { const l = [0, 1, 2].filter(x => Math.abs(x - here) === 1); here = l[Math.floor(random() * l.length)]; }, mix = list => { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  add('rad', 5, c.rest);
  for (const what of [...mix(['kliv', 'hopp', 'hand']), ...mix(['vag', 'hopp', 'hand'])]) {
    if (what === 'kliv') { move(); add('rad', 5, c.rest); } else if (what === 'vag') { move(); add('rad', 3, c.turn); move(); add('rad', 3, c.rest); } else add(what, what === 'hopp' ? 4 : 4, c.rest);
  }
  const gift = { type: 'skatt', lane: here, t, items: [] }; for (let i = 0; i < 5; i++) for (const l of [0, 1, 2]) gift.items.push({ kind: heart && i === 2 && l === 1 ? 'hjarta' : 'rad', free: true, n: i * 3 + l, t: t + i * c.step, lane: l, side: 0, y: 1.05 }); groups.push(gift);
  return { groups, length: t + 5 * c.step + 0.4 };
}

/* Bonusbanan: state vanta = de sista hindren passerar, in = porten syns, samla = nu samlar man, ut = resultatet visas */
export class Bonus {
  constructor(level) { Object.assign(this, { level, state: 'vanta', t: 0, got: 0, total: 0, items: [], groups: [], length: 0, kinds: { rad: [0, 0], hopp: [0, 0], hand: [0, 0] } }); }
  get running() { return this.state === 'samla'; }
  get share() { return this.total ? this.got / this.total : 0; }
  go(state) { this.state = state; this.t = 0; return state; }
  fill(plan) { this.length = plan.length; this.groups = plan.groups; this.items = plan.groups.flatMap((q, g) => q.items.map(i => Object.assign(i, { g }))); this.total = this.items.filter(i => i.kind !== 'hjarta').length; for (const i of this.items) if (!i.free) this.kinds[i.kind][1]++; }
  take(item) { item.taken = 0; if (item.kind === 'hjarta') return; this.got++; if (!item.free) this.kinds[item.kind][0]++; }
  update(dt, clear) {
    const c = CONFIG.bonus; this.t += dt;
    if (this.state === 'vanta') return clear ? this.go('in') : null;
    if (this.state === 'in' && this.t >= c.intro) return this.go('samla');
    if (this.running && this.t >= this.length) return this.go('ut');
    return this.state === 'ut' && this.t >= c.outro ? 'slut' : null;
  }
}
