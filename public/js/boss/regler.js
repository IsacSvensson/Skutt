/* Reglerna för bosskampen. Varje boss har egna anfall och tre faser som blir svårare. Filen vet inget om bilden eller ljudet, så allt testas i Node.
   state: in = den kommer, kast = den anfaller, trott = den är yr och spelaren kastar tillbaka, final = spelaren laddar den stora bollen, ut = det är över.
   Ingen kan fastna: den som inte gör något får se bossen springa sin väg, och bollen i finalen flyger till slut av sig själv. */
import { CONFIG } from '../config.js';
import { Stages, freeLane } from '../rules.js';

/* type = så klarar man anfallet: low = hoppa, high = ducka, block = kliv åt sidan. falls = kommer från himlen, med en skugga först.
   roll = bossen själv rullar genom banan, så att nästa anfall får vänta. */
export const ATTACKS = {
  vinter: { snovall: { type: 'low' }, isvind: { type: 'high' }, isvag: { type: 'block' }, istapp: { type: 'block', falls: true } },
  djungel: { markslag: { type: 'low' }, palmsvep: { type: 'high' }, kokosboll: { type: 'block' } },
  godis: { gelevag: { type: 'low' }, surband: { type: 'high' }, minigele: { type: 'block' } },
  spel: { eldvag: { type: 'low' }, eldsvep: { type: 'high' }, meteorit: { type: 'block', falls: true }, sauriboll: { type: 'block', roll: true } },
  musik: { basvag: { type: 'low' }, diskantvag: { type: 'high' }, skiva: { type: 'block' } },
  skate: { asfaltvag: { type: 'low' }, fargsvep: { type: 'high' }, jattehjul: { type: 'block' }, jattekon: { type: 'block', falls: true } },
  halloween: { dodshander: { type: 'low' }, fladdersvarm: { type: 'high' }, rullpumpa: { type: 'block' }, kista: { type: 'block', falls: true } },
};
/* Tre faser per boss, och två varianter av varje fas så att två kamper inte blir likadana. Bindestreck = tätt efter varandra, i takt.
   En tvåa efter namnet = två filer spärras. Listan börjar om när bossen har fler anfall än den är lång.
     Frostjätten blåser, fryser filer och låter istappar falla.  Gorillakungen slår i marken i takt.  Geléjätten skickar små geléer som studsar.
     Vulkanosaurien sprutar eld högt och lågt och rullar ihop sig.  Rockjätten spelar bas (hoppa) och diskant (ducka).
     Betongtrollet stampar upp asfalten, sprejar färg i huvudhöjd, rullar jättehjul och låter koner falla.
     Pumpakungen kallar upp händer ur jorden, släpper ut fladdermöss ur munnen, rullar brinnande pumpor och låter kistor falla. */
const SCRIPT = {
  vinter: [['snovall isvag isvind', 'isvag snovall isvind'], ['isvag2 snovall-isvind isvag', 'isvind isvag2 snovall-isvind'], ['istapp isvind isvag2 istapp2 snovall', 'istapp2 snovall-isvind isvag2 istapp']],
  djungel: [['markslag-markslag kokosboll', 'kokosboll markslag-markslag'], ['markslag-markslag-markslag palmsvep kokosboll2', 'palmsvep markslag-markslag-markslag kokosboll'], ['kokosboll2 markslag-markslag-markslag palmsvep', 'markslag-markslag-markslag palmsvep-markslag kokosboll2']],
  godis: [['minigele gelevag surband', 'gelevag minigele surband'], ['minigele2 surband-gelevag minigele', 'surband minigele2-minigele gelevag'], ['minigele2-minigele2 gelevag-surband minigele2', 'gelevag minigele2-minigele2-minigele2 surband']],
  spel: [['eldvag meteorit eldsvep', 'eldsvep eldvag meteorit'], ['sauriboll eldvag-eldsvep meteorit2', 'eldsvep-eldvag sauriboll meteorit'], ['meteorit2 sauriboll eldsvep-eldvag meteorit', 'sauriboll eldvag-eldsvep meteorit2 eldvag']],
  musik: [['basvag-basvag diskantvag', 'basvag-diskantvag skiva'], ['basvag-basvag-diskantvag skiva2', 'diskantvag-basvag-basvag skiva'], ['diskantvag-basvag-diskantvag-basvag skiva2', 'basvag-basvag-diskantvag skiva2-basvag']],
  skate: [['asfaltvag jattehjul fargsvep', 'jattehjul asfaltvag fargsvep'], ['fargsvep-asfaltvag jattehjul2 jattehjul', 'jattehjul2 asfaltvag-fargsvep jattehjul'], ['jattekon jattehjul2-jattehjul fargsvep-asfaltvag jattekon2', 'jattekon2 asfaltvag-fargsvep jattehjul2-jattehjul jattekon']],
  halloween: [['dodshander rullpumpa fladdersvarm', 'rullpumpa fladdersvarm dodshander'], ['rullpumpa2 dodshander-fladdersvarm rullpumpa', 'fladdersvarm rullpumpa2-rullpumpa dodshander'], ['kista2 fladdersvarm-dodshander rullpumpa2 kista', 'dodshander-dodshander-fladdersvarm kista2 rullpumpa2-rullpumpa']],
};
/* Fasens anfall som en lista: { kind, type, wide = antal filer, tight = nästa kommer tätt efter } */
export function attacks(world, phase, count, random = Math.random) {
  const choice = SCRIPT[world][phase], list = choice[Math.floor(random() * choice.length)].split(' ').flatMap(phrase => phrase.split('-').map((word, i, all) => ({ kind: word.replace('2', ''), wide: word.endsWith('2') ? 2 : 1, tight: i < all.length - 1 })));
  return Array.from({ length: count }, (_, i) => { const a = list[i % list.length]; return { ...a, ...ATTACKS[world][a.kind], tight: a.tight && i < count - 1 }; });
}

export class Fight extends Stages {
  constructor(level, world = 'vinter', random = Math.random) {
    super('in'); const c = CONFIG.boss; Object.assign(this, { level, world, random, rank: Math.max(1, Math.round(level / c.every)), full: c.bars * c.hits, hp: c.bars * c.hits, time: 0, round: 0, hits: 0, won: null, plan: [], lane: 1, step: null, s: 0, charge: 0 });
  }
  get attacks() { const c = CONFIG.boss; return Math.min(c.maxAttacks, c.attacks + c.moreAttacks * (this.rank - 1)); }
  get tired() { return this.state === 'trott'; }
  /* Hur många av bossens hjärtan som är borta: 0, 1 eller 2. Fasen bestämmer vilka anfall som kommer. */
  get phase() { const c = CONFIG.boss; return Math.min(c.bars - 1, c.bars - Math.ceil(this.hp / c.hits)); }
  /* Anfall som är kvar i omgången */
  get left() { return this.plan.length; }
  /* Väljer filer för anfallet som står på tur. Det görs när bossen tar sats, så att den siktar dit spelaren är på väg (lane). */
  aim() {
    const a = this.plan[0]; if (!a || a.blocked) return a; const r = this.random, here = this.lane; a.prefer = r() < 0.5 ? 0 : 2; a.blocked = []; if (a.type !== 'block') return a;
    // Den fria filen ligger alltid högst ett steg bort. Då och då är det rätt att stå kvar.
    const still = r() < 0.15, free = still ? here : here === 1 ? a.prefer : 1, others = [0, 1, 2].filter(l => l !== free);
    a.blocked = a.wide > 1 ? others : still ? [others[Math.floor(r() * 2)]] : [here]; return a;
  }
  /* Bossen släpper iväg anfallet */
  launch() { const a = this.aim(); this.plan.shift(); if (a.type === 'block') this.lane = freeLane(a.blocked, this.lane, a.prefer); this.last = a; return a; }
  /* Sekunder till nästa anfall. d = nivåns svårighet. I takt går det fortare, men aldrig så fort att man inte hinner landa eller kliva. */
  gap(a, d) { const c = CONFIG.boss, next = this.plan[0]; return a.roll ? c.rollGap : a.tight ? Math.max(a.type === 'block' || next?.type === 'block' ? c.tightLane : c.tight, d.comboGap) : Math.max(c.minGap, d.gap * c.pace); }

  go(state) {
    super.go(state); if (state === 'kast') { this.round++; this.plan = attacks(this.world, this.phase, this.attacks, this.random); }
    if (state === 'trott') this.floor = Math.max(0, this.hp - CONFIG.boss.hits); if (state === 'final') this.stage('ladda'); return state;
  }
  stage(step) { this.step = step; this.s = 0; return step; }
  /* En träff. Högst hits träffar per omgång, så att det blir flera vändor. */
  hit() { if (!this.tired || this.hp <= this.floor) return false; this.hp--; this.hits++; return true; }
  /* clear = inga anfall är kvar på banan, hand och hop = sekunder sedan handen var uppe och sedan spelaren hoppade.
     Svarar med det nya läget när det ändras, 'slut' när allt är över. */
  update(dt, clear, { hand = 99, hop = 99 } = {}) {
    const c = CONFIG.boss; this.t += dt; this.time += dt; this.s += dt;
    if (this.state === 'in' && this.t >= c.intro) return this.go('kast');
    if (this.state === 'kast' && this.left <= 0 && clear) return this.go('trott');
    if (this.state === 'trott' && (this.t >= c.window || (this.hp <= this.floor && this.t > 1))) {
      if (this.hp <= 0) return this.go('final');
      if (this.round < c.maxRounds) return this.go('kast'); this.won = false; return this.go('ut');
    }
    if (this.state === 'final') {
      if (this.step === 'ladda') { this.charge = Math.min(1, this.charge + dt / (hand < 0.4 ? c.charge : c.slow)); if (this.charge >= 1) return this.stage('kasta'); }
      else if (this.step === 'kasta') { if (hop < this.s || this.s >= c.patience) return this.stage('flyger'); }
      else if (this.s >= c.flight) { this.won = true; return this.go('ut'); }
    }
    return this.state === 'ut' && this.t >= (this.won ? c.outro : c.leave) ? 'slut' : null;
  }
}
