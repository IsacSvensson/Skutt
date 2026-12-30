/* Rörelsetolkning: gör om kroppspunkter till hopp, duckning och fil.
   Filen använder ingen webbläsarfunktion, så den kan testas direkt i Node. */
import { CONFIG } from './config.js';
import { clamp, median } from './util.js';

/* Räknar om MediaPipes 33 punkter till de mått spelet behöver.
   y och body är andelar av bildens höjd. x är spegelvänt, så att ett steg åt
   vänster i rummet också är ett steg åt vänster på skärmen.
   lean = hur mycket axlarna är utanför höfterna. + = lutar åt höger. Den som kliver åt sidan flyttar båda, så då är den oförändrad. */
export function measure(p, aspect) {
  const V = CONFIG.pose.MIN_VISIBILITY, mid = (a, b, k) => (p[a][k] + p[b][k]) / 2;
  const y = mid(11, 12, 'y'), hipY = mid(23, 24, 'y'), ankleY = mid(27, 28, 'y');
  const hips = Math.min(p[23].visibility, p[24].visibility) > V && hipY < 1.02;
  const feet = Math.min(p[27].visibility, p[28].visibility) > V && ankleY < 1.0;
  return {
    x: 1 - mid(11, 12, 'x'), y, hipY, hips, feet, aspect,
    body: feet ? ankleY - y : (hipY - y) * CONFIG.pose.TORSO_TO_BODY,
    lean: hips ? (mid(23, 24, 'x') - mid(11, 12, 'x')) * aspect / ((hipY - y) * CONFIG.pose.TORSO_TO_BODY) : 0,
    ...gestures(p, aspect, feet ? ankleY - y : (hipY - y) * CONFIG.pose.TORSO_TO_BODY, V),
    handsUp: p[15].visibility > V && p[16].visibility > V && Math.max(p[15].y, p[16].y) < Math.min(p[7].y, p[8].y),
  };
}

/* Ställningar för stjärnor och superkrafter. Avstånd är andelar av kroppslängden.
   hands = [vänster, höger] hand uppsträckt, arms = 'flyga' | 'aka' | null, knee = -1 vänster, 1 höger, 0 inget
   leg = hur säkert det är att barnet står på ett ben: under -1 är vänster ben lyft, över 1 höger */
function gestures(p, aspect, body, V) {
  const seen = (...i) => i.every(n => p[n].visibility > V), dx = (a, b) => (p[a].x - p[b].x) * aspect / body, dy = (a, b) => (p[a].y - p[b].y) / body;
  const hands = [[15, 11], [16, 12]].map(([w, s]) => p[w].visibility > 0.3 && p[s].visibility > V && dy(w, s) < -0.08);
  let arms = null; const LOW = 0.3;                                    // händer framför huvudet syns sämre, så kravet är lägre
  const armsSeen = Math.min(p[15].visibility, p[16].visibility) > LOW;
  const ear = { x: (p[7].x + p[8].x) / 2, y: (p[7].y + p[8].y) / 2 }, wrists = [15, 16].map(w => [(p[w].x - ear.x) * aspect / body, (p[w].y - ear.y) / body]);
  if (armsSeen) {
    // Vänster arm pekar åt höger i kamerabilden, som inte är spegelvänd
    if (Math.abs(dy(15, 11)) < 0.19 && Math.abs(dy(16, 12)) < 0.19 && dx(15, 11) > 0.18 && dx(16, 12) < -0.18) arms = 'flyga';
    else if (wrists.every(([x, y]) => Math.abs(x) < 0.23 && y < 0.09 && y > -0.2)) arms = 'aka';
  }
  /* Steg på stället: vilket ben är högst just nu? Skillnaden mellan benen räcker, knäna behöver inte upp i höfthöjd.
     Syns inte benen räknas armarna, som pendlar när man springer. */
  const c = CONFIG.powers, legs = seen(25, 26), feet = seen(27, 28), diff = (a, b) => (p[a].y - p[b].y) / body;   // + = höger högst
  const raw = { knee: legs ? diff(25, 26) : 0, foot: feet ? diff(27, 28) : 0, wrist: armsSeen ? diff(15, 16) : 0 };
  const step = legs ? [raw.knee / c.knee, raw.foot / c.foot].reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a)) : raw.wrist / c.wrist;
  const knee = Math.abs(step) > 1 ? Math.sign(step) : 0;
  return { hands, arms, knee, legs, armsSeen, raw, wrists, leg: oneLeg(p, raw, legs) };
}

/* Ett ben i luften. Foten säger mest. Den som håller foten bakom det andra benet, som en flamingo, döljer den, och då räknas det som ett lyft ben. Syns inga fötter får knäna avgöra. */
function oneLeg(p, raw, legs) {
  const b = CONFIG.balance, [l, r] = [27, 28].map(i => (p[i].y < 1 ? p[i].visibility : 0)), V = CONFIG.pose.MIN_VISIBILITY;
  if (Math.min(l, r) > b.seen) { const lift = (p[27].y - p[28].y) / Math.max(0.05, Math.max(p[27].y, p[28].y) - (p[11].y + p[12].y) / 2); return Math.abs(raw.knee / b.knee) > Math.abs(lift / b.foot) ? raw.knee / b.knee : lift / b.foot; }
  if (legs && Math.max(l, r) > V && Math.min(l, r) < b.hidden) return l < r ? -1.2 : 1.2;
  return legs ? raw.knee / b.knee : 0;
}

/* Balansen på ett ben. Benet ska vara lyft en stund på samma sida innan det räknas, så att varken löpning eller ett kliv blir en balans.
   Sedan är gränsen lägre, och foten får nudda golvet en kort stund. on = står på ett ben, side = vilket ben som är lyft (−1 vänster, 1 höger). */
export class OneLeg {
  constructor() { this.reset(); }
  reset() { this.side = 0; this.held = 0; this.down = 0; this.on = false; }
  add(m, dt) {
    const b = CONFIG.balance, v = m.leg ?? 0, side = Math.abs(v) >= (this.on ? b.keep : 1) ? Math.sign(v) : 0;
    if (side && (side === this.side || this.on)) { this.side = side; this.held += dt; this.down = 0; } else if (side) { this.side = side; this.held = dt; this.down = 0; }
    else { this.down += dt; if (!this.on) this.held = Math.max(0, this.held - dt * 3); if (this.down > b.grace) this.reset(); }
    if (this.held >= b.hold) this.on = true; return this.on;
  }
}

/* Räknar hur många gånger ett mått vänder, alltså går minst min upp och sedan ned igen eller tvärtom.
   Måttet jämnas ut över smooth sekunder, för punkterna darrar även när man står still. */
class Turns {
  constructor() { this.clear(); }
  clear() { this.ref = null; this.way = 0; this.at = []; this.past = []; }
  add(raw, min, t) {
    this.past = this.past.filter(p => t - p.t < CONFIG.powers.run.smooth); this.past.push({ t, raw }); const v = this.past.reduce((s, p) => s + p.raw, 0) / this.past.length;
    if (this.ref === null) { this.ref = v; return false; }
    const d = v - this.ref;
    if (this.way ? d * this.way > 0 : Math.abs(d) < min) { if (this.way) this.ref = v; return false; }
    if (Math.abs(d) < min) return false;
    this.way = Math.sign(d); this.ref = v; this.at.push(t); return true;
  }
  within(from) { this.at = this.at.filter(t => t >= from); return this.at.length; }
}
/* Löpning på stället. Ett lyft med bara ena benet räcker, liksom att trumma med händerna i midjehöjd.
   Händer som är på väg upp mot en annan ställning räknas inte. */
export class RunMeter {
  constructor() { this.reset(); }
  reset() { this.t = 0; this.last = -9; this.knee = new Turns(); this.foot = new Turns(); this.hands = [new Turns(), new Turns()]; }
  clear() { for (const k of [this.knee, this.foot, ...this.hands]) k.clear(); }
  // Svarar true när kroppen har vänt, högst en gång per 0,12 sekunder
  add(m, dt) {
    const c = CONFIG.powers.run; this.t += dt; let turned = false;
    if (m.legs) turned = this.knee.add(m.raw.knee, c.knee, this.t) || turned;
    if (m.feet) turned = this.foot.add(m.raw.foot, c.foot, this.t) || turned;
    this.up = m.armsSeen && Math.min(...m.wrists.map(w => w[1])) < 0.24;
    if (this.up) this.hands.forEach(h => h.clear()); else if (m.armsSeen) this.hands.forEach((h, i) => { turned = h.add(m.wrists[i][1], c.wrist, this.t) || turned; });
    if (!turned || this.t - this.last < 0.12) return false;
    this.last = this.t; return true;
  }
  get score() {
    const from = this.t - CONFIG.powers.run.window, legs = Math.max(this.knee.within(from), this.foot.within(from)), arms = Math.max(...this.hands.map(h => h.within(from)));
    return Math.max(legs + arms / 2, arms * 0.8);
  }
}

/* Känner igen superkrafternas ställningar: 'flyga' och 'aka' hålls en stund, 'snoboll' är att springa på stället.
   I skateboardvärlden är 'aka' att stå på ett ben i stället för händerna på huvudet.
   Samlar också mått från försöket till loggen, så att gränserna kan justeras. Inga bilder sparas. */
export class PowerReader {
  constructor() { this.run = new RunMeter(); this.leg = new OneLeg(); this.reset(); }
  reset() { this.run.reset(); this.leg.reset(); this.score = 0; this.arms = null; this.held = 0; this.side = 0; this.steps = []; this.t = 0; this.legs = 1; this.log = { frames: 0, legs: 0, arms: 0, steps: 0, knee: 0, foot: 0, wrist: 0, run: 0, flyga: 0, aka: 0, curve: [] }; }
  get progress() { const c = CONFIG.powers; return this.held > 0.05 ? { name: this.arms, value: Math.min(1, this.held / c.hold) } : this.score >= 1 ? { name: 'snoboll', value: Math.min(1, Math.max(this.score / this.need, this.steps.length / c.steps)) } : null; }
  get need() { const c = CONFIG.powers.run; return this.t < c.easyAfter ? c.quick : c.easy; }
  // other = kroppen gör något annat just nu, ett kliv åt sidan eller en duckning. Då räknas det inte som löpning.
  // balance = 'aka' är att stå på ett ben. Armarna får vara ute som hos en lindansare, så benet går före flygningen.
  update(m, dt, other = false, balance = false) {
    const c = CONFIG.powers; this.t += dt; let arms = m.arms;
    if (balance) { const was = this.leg.side; this.leg.add(m, dt); if (this.arms === 'aka' && this.leg.side !== was) this.held = 0; arms = Math.abs(m.leg) >= 1 ? 'aka' : arms === 'aka' ? null : arms; }
    // Enstaka otydliga bilder drar bara ned mätaren lite i stället för att nollställa den
    if (arms && (arms === this.arms || this.held <= 0 || (balance && arms === 'aka'))) { this.held = this.arms === arms ? this.held + dt : 0; this.arms = arms; } else this.held = Math.max(0, this.held - dt * 2);
    this.steps = this.steps.filter(t => this.t - t < c.stepWindow);
    if (m.knee && m.knee !== this.side) { this.side = m.knee; this.steps.push(this.t); }  // bara vartannat ben räknas
    if (other || (balance && this.arms === 'aka' && this.held > 0.25)) this.run.clear(); else this.run.add(m, dt);
    this.score = this.run.score;
    this.legs += ((m.legs ? 1 : 0) - this.legs) * Math.min(1, dt * 3);
    this.note(m);
    return this.held >= c.hold ? this.arms : this.steps.length >= c.steps || (!this.run.up && this.score >= this.need) ? 'snoboll' : null;
  }
  note(m) {
    const l = this.log; l.frames++; l.legs += m.legs ? 1 : 0; l.arms += m.armsSeen ? 1 : 0; l.steps = Math.max(l.steps, this.steps.length); l.run = Math.max(l.run, this.score);
    for (const k of ['knee', 'foot', 'wrist']) l[k] = Math.max(l[k], Math.abs(m.raw[k]));
    if (this.arms) l[this.arms] = Math.max(l[this.arms], this.held);
    if (l.curve.length < 60 && this.t >= l.curve.length / 6) l.curve.push([this.t, m.raw.knee, m.raw.foot, ...m.wrists.flat()].map(v => Math.round(v * 100)));
  }
  /* Ett försök: sekunder, vilken kraft det blev, andel bilder där ben och händer syntes, störst rörelse och en gles kurva */
  summary(used) {
    const l = this.log, r = v => +v.toFixed(3), n = Math.max(1, l.frames);
    return { sec: r(this.t), used, fps: r(l.frames / Math.max(0.1, this.t)), legs: r(l.legs / n), arms: r(l.arms / n), steps: l.steps, run: r(l.run), knee: r(l.knee), foot: r(l.foot), wrist: r(l.wrist), flyga: r(l.flyga), aka: r(l.aka), curve: l.curve };
  }
}

/* Gränsen för ett hopp eller en duckning precis när hindret är framme, se CONFIG.ease. limits = spelarens egna gränser. */
export function eased(limits, type, kind) {
  const { near, kinds, duckMin } = CONFIG.ease, own = type === 'low' ? limits.jump : limits.duck, to = own * (kinds[kind] ?? near);
  return type === 'low' ? to : Math.min(own, Math.max(to, duckMin));      // en liten duckning får inte bli så liten att vanligt gungande räknas
}

export class PoseReader {
  constructor() { this.base = null; this.limits = { ...CONFIG.pose.limits }; this.idle = false; this.reset(); this.zero(); }
  /* Räknarna till loggen börjar om när en runda börjar, men inte när normalläget mäts om mitt i den. idle = rundan står still, och då räknas inget. */
  zero() { Object.assign(this, { jumps: 0, earlyJumps: 0, falseStarts: 0, earlySteps: 0, falseSteps: 0, ducks: 0, rebased: 0, returned: 0, moved: { nara: 0, lagt: 0, hogt: 0 } }); }
  reset() {
    Object.assign(this, { lane: 1, jumping: false, ducking: false, duckFrames: 0, landedAt: -9, side: 1, sideAt: -9, mid: 0, guessedAt: -9, want: null, trail: [], before: null, backFor: 0, rise: 0, hipRise: 0, offset: 0,
      ease: null, past: [], wide: [], closeFor: 0, close: false, restY: null, restSince: 0, resting: false, early: false, upright: 0, lean: 0, peak: 0 });
  }
  // home är storleken i bild vid kalibreringen. Den ligger kvar, så att spelet märker om barnet kommer närmare.
  setBase(b, home = b.body) { this.base = { ...b }; this.home = home; this.reset(); }
  setLimits(l) { const all = { ...CONFIG.pose.limits, ...l }, p = CONFIG.practice; this.limits = { ...all, jump: Math.min(all.jump, p.jump[1]), duck: Math.min(all.duck, p.duck[1]), lane: Math.max(all.lane, p.lane[0]) }; }   // äldre gränser rättas: för höga hopp och duckningar, för smal mittfil

  // Normalläget har flyttats, så det som pågick räknas inte längre
  settled() { this.wide = []; this.past = []; this.jumping = this.ducking = false; this.duckFrames = 0; this.restY = null; this.backFor = 0; }
  // Sparar normalläget innan det flyttas, så att det går att ta tillbaka. Flyttas det flera gånger i rad gäller det första.
  remember(t) { const b = this.base, o = this.before, c = CONFIG.pose; if (!o || t - o.t > c.MEMO || (Math.abs((o.hipY - o.y) / (b.hipY - b.y) - 1) < c.MEMO_BACK && Math.abs(o.body / b.body - 1) < 0.15)) this.before = { ...b, t }; }

  // Avståndet från mitten till filgränsen, i kroppslängder. Gränsen ska alltid synas i bild.
  get edge() { return Math.min(this.limits.lane, CONFIG.pose.LANE_MAX * this.base.aspect / this.base.body); }

  update(m, t, dt) {
    const c = CONFIG.pose, b = this.base, one = this.idle ? 0 : 1, { jump, duck } = this.limits, was = { lane: this.lane, jumping: this.jumping, ducking: this.ducking }, slow = dt > c.SLOW;
    const hop = this.ease?.type === 'low' ? eased(this.limits, 'low', this.ease.kind) : jump, dip = this.ease?.type === 'high' ? eased(this.limits, 'high', this.ease.kind) : duck;   // gränserna just nu
    this.rise = (b.y - m.y) / b.body;                                   // + = högre än normalt, − = lägre
    this.hipRise = m.hips && b.hips ? (b.hipY - m.hipY) / b.body : this.rise;
    this.offset = (m.x - b.x) * m.aspect / b.body;                      // + = åt höger

    // Lutningen räknas från hur barnet brukar stå. Kameran kan luta lite, och få står helt rakt.
    const tip = m.lean ?? 0; if (Math.abs(tip - this.upright) < CONFIG.balance.lean * 0.8) this.upright += (tip - this.upright) * dt / 5; if (m.hips) this.lean += ((tip - this.upright) / CONFIG.balance.lean - this.lean) * Math.min(1, dt * 14);

    // Farten uppåt, mätt över de senaste två bilderna, eller bara den senaste när det är långt mellan dem
    this.past = this.past.filter(p => t - p.t < 0.4);
    const older = this.past.at(-2), ref = older && t - older.t < 0.2 ? older : this.past.at(-1), v = ref && t - ref.t < 0.3 ? (this.rise - ref.rise) / (t - ref.t) : 0;
    const lowest = Math.min(0, ...this.past.map(p => p.rise));
    this.past.push({ t, rise: this.rise });

    /* HOPP, på två sätt:
       1. Axlarna har passerat gränsen och höfterna är med upp.
       2. Tidigt: kroppen är på väg upp så fort att den kommer att passera gränsen.
          Höjden förutses som i ett kast: h + v² / 2g. Det sparar några hundradelar.
          Efter en djup duckning används bara det första, så att man kan resa sig snabbt. */
    if (!this.jumping) {
      const reached = this.rise > hop && this.hipRise > hop * c.HIP_SHARE;
      const early = lowest > -duck && v > c.EARLY_SPEED && this.rise > Math.max(0.03, hop * 0.3) && this.hipRise > 0.02
        && this.rise + v * v / (2 * c.GRAVITY) > hop * 1.15;
      if (reached || early) { this.jumping = true; this.early = !reached; this.peak = 0; this.jumps += one; if (!reached) this.earlyJumps += one; }
    } else if (this.rise < hop * c.JUMP_END && !(this.early && v > 0)) {
      if (this.peak < hop * 0.8) this.falseStarts += one;                   // förutsägelsen stämde inte, loggas
      this.jumping = false; this.landedAt = t;
    }
    if (this.jumping) this.peak = Math.max(this.peak, this.rise);

    // DUCKNING: under gränsen i två bilder i rad, eller en när det är långt mellan dem. Svikten precis efter ett hopp räknas inte, och ska man hoppa nu kan det vara svikten före.
    if (this.rise < -dip && !this.jumping && t - this.landedAt > 0.25) this.duckFrames++;
    else if (this.rise > -dip * c.DUCK_END) { this.duckFrames = 0; this.ducking = false; }
    if ((this.duckFrames >= 2 || (this.duckFrames && ((slow && this.rise < -c.DUCK_ONE && this.ease?.type !== 'low') || this.rise < -dip * c.DUCK_FAST))) && !this.ducking) { this.ducking = true; this.ducks += one; }

    // FIL: en dödzon runt gränsen hindrar att filen fladdrar
    const e = this.edge, h = e * c.LANE_DEAD, o = this.offset;
    // Ett vanligt kliv är längre än mittfilen är bred. side = den yttre filen spelaren nyss stod i. Därifrån stannar klivet i mitten, om det inte är riktigt långt.
    // want = filen som pilen på skärmen visar. Ligger den på andra sidan ska man förbi mitten, och då gäller den vanliga gränsen.
    const want = this.want, far = side => (e + h) * (this.side === side && want !== 2 - side && t - this.sideAt < c.PASS_TIME ? c.PASS_FAR : 1);
    // Vid långsam spårning förutses klivet, men bara utåt från mitten och aldrig åt ett annat håll än pilen
    const before = this.trail.at(-1), way = Math.sign(o), speed = slow && before ? (o - before.o) / Math.max(0.03, t - before.t) * way : 0;
    const guess = speed > c.STEP_SPEED && this.lane === 1 && this.side === 1 && Math.abs(o) > e * c.STEP_FROM && (want === null || (want - 1) * way > 0) ? o + way * speed * c.STEP_LEAD : o;
    if (guess < -far(2)) this.lane = 0; else if (guess > far(0)) this.lane = 2; else if (Math.abs(o) < e - h || (this.lane === 0 && o > 0) || (this.lane === 2 && o < 0)) this.lane = 1;
    // Mitt på gränsen avgör pilen, men bara om spelaren verkligen har klivit åt det hållet den senaste sekunden
    this.trail.push({ t, o }); while (this.trail[0].t < t - 1) this.trail.shift();
    if (want !== null && want !== this.lane) {
      const moved = o - this.trail[0].o, s = want === 1 ? (this.lane === 2 ? -1 : 1) : want - 1;
      if (moved * s > c.WANT_MOVE && (want === 1 ? Math.abs(o) < e + h : o * s > e - h)) this.lane = want;
    }
    if (this.lane !== 1 && was.lane === 1 && Math.abs(o) <= e + h && guess !== o) { this.earlySteps += one; this.guessedAt = t; } else if (this.lane === 1 && was.lane !== 1 && t - this.guessedAt < c.STEP_REGRET) this.falseSteps += one;
    if (this.lane !== 1) { this.side = this.lane; this.sideAt = t; }
    this.mid = Math.abs(o) < e - h ? this.mid + dt : 0; if (this.mid > c.PASS_REST) this.side = 1;

    // Är kroppen orimligt kort har bilden tolkats fel, och då flyttas normalläget inte. Annars krymper det, och sedan går inga rörelser att känna igen.
    const sane = !m.hips || m.body >= CONFIG.calibration.MIN_BODY;
    // Syns spelaren på sin gamla plats igen, i samma storlek, har den som stod framför gått. Då gäller det gamla normalläget direkt. Rygglängden skiljer det från en duckning.
    const o0 = this.before, near = (a, z) => Math.abs(a - z) < c.MEMO_NEAR * o0.body;
    this.backFor = o0 && sane && m.hips && t - o0.t < c.MEMO && Math.abs((o0.hipY - o0.y) / (b.hipY - b.y) - 1) > c.MEMO_BACK && near(m.y, o0.y) && near(m.hipY, o0.hipY) && Math.abs(m.body / o0.body - 1) < 0.15 ? this.backFor + dt : 0;
    if (this.backFor > c.MEMO_FOR) { const { t: _, ...old } = o0; Object.assign(b, old); this.before = null; this.returned += one; this.settled(); }
    // Följ långsamt med om barnet glider framåt eller bakåt medan det står normalt
    if (sane && !this.jumping && !this.ducking && Math.abs(this.rise) < Math.min(0.05, jump * 0.45) && Math.abs(v) < 0.3) {
      b.y += (m.y - b.y) * dt / 4;
      if (m.hips) b.hipY += (m.hipY - b.hipY) * dt / 4;
      if (m.feet === b.feet && !(Math.abs(m.leg) > 0.6) && Math.abs(m.body / b.body - 1) < 0.2) b.body += (m.body - b.body) * dt / 8;
    }
    /* Har barnet flyttat sig efter kalibreringen står det stilla på fel höjd. Då räknas varken hopp eller duckningar rätt,
       så normalläget flyttas dit. En djup duckning som hålls kvar ligger utanför REST_MAX.
       Uppåt är gränsen högre, för ingen kan sväva stilla i luften. Kroppslängden följer med om barnet gått närmare eller längre bort. */
    if (!sane) this.restY = null;
    else if (this.restY === null || Math.abs(m.y - this.restY) > c.REST_RANGE * b.body) { this.restY = m.y; this.restSince = t; this.resting = false; }
    else if (t - this.restSince > c.REST_AFTER && this.rise > -c.REST_MAX && this.rise < c.REST_UP && (this.resting || Math.abs(this.rise) > 0.045)) {
      if (!this.resting) { this.resting = true; this.rebased += one; this.remember(t); }
      const k = Math.min(1, dt / 0.25); b.y += (m.y - b.y) * k; if (m.hips) b.hipY += (m.hipY - b.hipY) * k;
      if (m.hips && m.body > b.body * 0.6 && m.body < b.body * 1.7) { b.body += (m.body - b.body) * k; b.feet = m.feet; }
    }
    /* Barn går gärna närmare skärmen medan de spelar. Då ser de ut att ducka hela tiden, och fötterna kan hamna utanför bilden.
       Ryggens längd i bild (axlar till höfter) skiljer det från en lång huksittning: den växer när man kommer närmare, men inte när man hukar sig.
       - närmare: kroppen är större i två sekunder, eller för låg i LOST_BASE sekunder med längre rygg
       - lågt: för låg hela tiden i LOST_LOW sekunder utan att ryggen har växt. Ingen tunnel är i närheten av så lång.
       - högt: ingen kan sväva, så över normalläget i LOST_HIGH sekunder betyder att normalläget är för lågt
       Medianen blir nytt normalläge. */
    if (sane) this.wide.push({ t, rise: this.rise, y: m.y, hipY: m.hipY, body: m.body, hips: m.hips }); while (this.wide.length && t - this.wide[0].t > c.LOST_LOW) this.wide.shift();
    const out = duck * c.DUCK_END, last = s => { const l = this.wide.filter(p => t - p.t <= s); return l.length > 6 && t - l[0].t > s * 0.88 ? l : null; }, share = (l, f) => l.filter(f).length / l.length;
    const back = b.hipY - b.y, longer = l => l.every(p => p.hips) && (!b.hips || median(l.map(p => p.hipY - p.y)) > back * c.BACK_GROWN), low = p => p.rise < -out;
    const two = last(c.LOST_BASE / 2), four = last(c.LOST_BASE), all = last(c.LOST_LOW), up = last(c.LOST_HIGH); let why = '', l = null;
    if (two && longer(two) && median(two.map(p => p.body)) > b.body * c.GROWN) { why = 'nara'; l = two; }
    else if (four && share(four, low) > c.LOST_SHARE && longer(four.filter(low))) { why = 'nara'; l = four; }
    else if (all && share(all, low) > 0.95) { why = 'lagt'; l = all.filter(low); }
    else if (up && up.every(p => p.rise > Math.max(out, c.HIGH_MIN))) { why = 'hogt'; l = up; }
    else if (four && share(four, p => p.rise > out) > c.LOST_SHARE) { why = 'hogt'; l = four; }
    if (l) {
      this.remember(t); const of = k => median(l.map(p => p[k])); b.y = of('y');
      if (share(l, p => p.hips) > 0.5) { b.hipY = of('hipY'); b.body = Math.max(CONFIG.calibration.MIN_BODY, clamp(of('body'), b.body * 0.4, b.body * 2.5)); b.feet = m.feet; }
      this.rebased += one; this.moved[why] += one; this.settled();
    }
    // För nära: höfterna syns inte, eller så är kroppen mycket större i bild än vid kalibreringen och fötterna är utanför
    this.closeFor = !m.hips || (!m.feet && m.body > this.home * c.TOO_CLOSE) ? this.closeFor + dt : 0; this.close = this.closeFor > c.CLOSE_FOR;
    return { jumped: this.jumping && !was.jumping, laneChanged: this.lane !== was.lane, lane: this.lane, ducking: this.ducking };
  }
}

/* Mäter normalpositionen: spelaren står still i tre sekunder, sista sekunden räknas. */
export class StandStill {
  constructor() { this.restart(); }
  restart() { this.left = CONFIG.calibration.SECONDS; this.samples = []; }
  // Svarar med { problem }, { count }, { wobble: true } eller { base }
  add(m, dt) {
    const problem = !m.hips ? 'Backa lite, så att höfter och knän också syns.' : m.y < 0.08 ? 'Backa lite, ditt huvud är utanför bilden.'
      : m.body < CONFIG.calibration.MIN_BODY ? 'Kom lite närmare kameran.' : m.x < 0.3 || m.x > 0.7 ? 'Ställ dig mitt i bilden.' : '';
    if (problem) { this.restart(); return { problem }; }
    if (this.left <= CONFIG.calibration.SAMPLE_LAST) this.samples.push(m);
    const count = Math.max(1, Math.ceil(this.left)); this.left -= dt;
    if (this.left > 0 || this.samples.length < 5) return { count };
    const of = k => median(this.samples.map(s => s[k]));
    const base = { x: of('x'), y: of('y'), hipY: of('hipY'), body: of('body'), hips: true, feet: m.feet, aspect: m.aspect };
    if (Math.max(...this.samples.map(s => Math.abs(s.y - base.y))) / base.body > CONFIG.calibration.MAX_WOBBLE) { this.restart(); return { wobble: true }; }
    return { base };
  }
}

/* Under 3-2-1 står spelaren still. Då mäts normalläget om, så att det stämmer även om någon har flyttat sig eller bytt plats. */
export class Settle {
  constructor() { this.list = []; }
  add(m, t) { this.list.push({ m, t }); while (t - this.list[0].t > 1.2) this.list.shift(); }
  // Det nya läget, eller null om spelaren rörde sig, stod för långt åt sidan eller tolkades fel. Hamnar höfterna ovanför axlarna blir kroppslängden negativ, och med den går inga rörelser att känna igen.
  base() {
    const s = this.list.map(p => p.m); if (s.length < 5 || !s.every(m => m.hips)) return null;
    const of = k => median(s.map(m => m[k])), b = { x: of('x'), y: of('y'), hipY: of('hipY'), body: of('body'), hips: true, feet: s.at(-1).feet, aspect: s[0].aspect };
    return b.body >= CONFIG.calibration.MIN_BODY && b.x > 0.25 && b.x < 0.75 && Math.max(...s.map(m => Math.abs(m.y - b.y))) / b.body < 0.05 ? b : null;
  }
}

/* Övningen: barnet hoppar, duckar och kliver åt sidan. Gränserna sätts efter vad det visar. */
export const PRACTICE_STEPS = ['hoppa', 'hoppa2', 'ducka', 'vanster', 'hoger', 'mitten'];
export class Practice {
  constructor(base) { this.base = base; this.i = 0; this.found = { jump: [], duck: [], lane: [] }; this.next(); }
  get step() { return PRACTICE_STEPS[this.i]; }
  next() { this.peak = 0; this.held = 0; this.waited = 0; this.calm = 0; }
  // Svarar med { done: true } när hela övningen är klar, { stepped: true, ok } när ett steg är klart
  add(m, dt) {
    const b = this.base, rise = (b.y - m.y) / b.body, hip = (b.hipY - m.hipY) / b.body, off = (m.x - b.x) * m.aspect / b.body;
    this.waited += dt;
    let ok = false;
    // Vänta tills kroppen är stilla igen, annars räknas svikten efter ett hopp som en duckning
    if (this.calm < 0.25 && this.waited < CONFIG.practice.TIMEOUT) { this.calm = Math.abs(rise) < 0.04 ? this.calm + dt : 0; return {}; }
    const peak = (v, min) => { this.peak = Math.max(this.peak, v); return this.peak > min && v < this.peak * 0.4; }; // upp och tillbaka igen
    switch (this.step) {
      case 'hoppa': case 'hoppa2': ok = peak(Math.min(rise, hip * 1.6), 0.045); if (ok) this.found.jump.push(this.peak); break;
      case 'ducka': ok = peak(-rise, 0.09); if (ok) this.found.duck.push(this.peak); break;
      case 'vanster': case 'hoger': {
        const d = this.step === 'vanster' ? -off : off;
        this.peak = Math.max(this.peak, d); this.held = d > 0.13 ? this.held + dt : 0;
        ok = this.held > 0.5; if (ok) this.found.lane.push(this.peak); break;
      }
      case 'mitten': this.held = Math.abs(off) < 0.1 ? this.held + dt : 0; ok = this.held > 0.4; break;
    }
    if (!ok && this.waited < CONFIG.practice.TIMEOUT) return {};
    this.i++; this.next();
    return this.i >= PRACTICE_STEPS.length ? { stepped: true, ok, done: true } : { stepped: true, ok };
  }
  // Minsta uppmätta värdet räknas, så att gränsen är nåbar även när barnet blir trött
  limits() {
    const c = CONFIG.practice, d = CONFIG.pose.limits, of = k => (this.found[k].length ? +clamp(Math.min(...this.found[k]) * c.SHARE, ...c[k]).toFixed(3) : d[k]);
    return { jump: of('jump'), duck: of('duck'), lane: of('lane') };
  }
}
