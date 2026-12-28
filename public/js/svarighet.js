/* Svårigheten i Fjälltoppen ställs in för varje spelare, så att hjärtana räcker ungefär lika länge för alla (CONFIG.adaptive.goal).
   Spelaren har ett tal, top = svårigheten där hjärtana brukar ta slut. Rundan läggs upp så att den svårigheten nås precis vid målet.
   Tog hjärtana slut tidigare blir nästa runda lättare, och tog de slut senare blir den svårare. Talet är samma skala som nivåerna i CONFIG.climb.
   Filen vet inget om bilden eller ljudet, så allt testas i Node. */
import { CONFIG } from './config.js';
import { clamp } from './util.js';

/* En rundas svårighet över tiden. skill = { top, rounds } eller null för den som är ny. Då letar rundan själv upp en lagom nivå. */
export class Curve {
  constructor(skill = null) { Object.assign(this, { top: skill?.top ?? null, found: 0, slide: 0 }); }
  get searching() { return this.top === null; }
  /* Utan lättnaden när bara ett hjärta är kvar. t = sekunder sedan rundan började. */
  plan(t) {
    const c = CONFIG.adaptive, over = Math.max(0, t - c.goal) / 60 * c.after;
    return over + (this.searching ? c.search.start + this.found + Math.min(t, c.goal) / 60 * c.search.perMinute : this.top - c.rise * (1 - Math.min(1, t / c.goal)));
  }
  at(t) { return this.plan(t) - this.found + this.slide; }
  /* Ett hinder är avgjort. Bara den som är ny påverkas under rundan. */
  judged(ok) { const s = CONFIG.adaptive.search; if (this.searching) this.found += ok ? s.clear : -s.miss; }
  /* Ändringar smyger sig på, så att farten aldrig hoppar till */
  update(dt, t, hearts) {
    const c = CONFIG.adaptive, want = this.found - (hearts === 1 && t < c.goal ? c.ease : 0), most = c.slide * dt; this.slide += clamp(want - this.slide, -most, most);
  }
}

/* Vad rundan lärde oss om spelaren. lost = hjärtana tog slut, annars slutade spelaren i förtid och då kan talet bara höjas. Svarar med det nya { top, rounds }, eller det gamla. */
export function learn(skill, curve, t, lost) {
  const c = CONFIG.adaptive, end = curve.plan(t), done = (top, rounds) => ({ top: +clamp(top, ...c.range).toFixed(2), rounds });
  if (!skill) return (lost && t >= c.short) || t >= c.search.enough ? done(end + c.search.margin, 1) : null;
  if (!lost && end <= skill.top) return skill;
  if (t < c.short) return done(skill.top - c.nudge, skill.rounds);
  return done(skill.top + clamp(end - skill.top, -c.jump, c.jump) * Math.max(c.weight, 1 / (skill.rounds + 1)), skill.rounds + 1);
}
