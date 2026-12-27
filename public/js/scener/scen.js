/* En scen tar över banan en stund: bossen, jakten, bonusbanan och världens egen bana. Spelet känner bara till det här gränssnittet.
   En ny scen är en ny klass i en egen fil, som läggs till i listan i scener.js. Reglerna räknas ut i rules.js, så att de kan testas utan webbläsare. */
import { CONFIG } from '../config.js';
import { on } from '../spel/lage.js';

export class Scene {
  /* key = scenens namn. rules = reglerna, med state, t och update(dt, fri bana) som svarar med ett nytt läge eller 'slut'. */
  constructor(key, level, rules) { Object.assign(this, { key, level, rules }); }

  /* ---------- Banan ---------- */
  throws = false;                              // scenen kastar in vanliga hinder på banan
  get rows() { return false; }                 // ska ett nytt hinder ut just nu?
  get reach() { return CONFIG.viewDistance; }  // så långt bort sätts hindren ut
  row(rules) { return rules; }                 // ändrar reglerna för nästa hinder
  placed() {}                                  // hindret är utsatt
  get wait() { return 4; }                     // så många sekunder bort hålls nästa vanliga hinder så länge scenen pågår
  get rest() { return 3; }                     // så många sekunder efter scenen kommer nästa hinder

  /* ---------- Figuren ---------- */
  get locked() { return false; }               // filbyten räknas inte
  get running() { return false; }              // löpning på stället räknas, och run() anropas för varje rörelse
  run() { return false; }
  speed(d) { return d.speed; }
  quick = null;                                // hur snabbt farten följer med, per sekund. null = som i löpningen.
  jump() { return false; }                     // true = scenen gör något eget av hoppet
  get leap() { return CONFIG.jump; }           // hoppets höjd och längd
  carry() {}                                   // flyttar figuren efter att dess vanliga rörelse har räknats: carry(dt, player)
  /* Vad spelaren ska göra just nu: null = inget, undefined = den vanliga signalen för hindren */
  cue() { return undefined; }

  /* ---------- Gränssnittet ---------- */
  look = 'boss';                               // hur mätaren och signalen ser ut: boss, jakt, bonus eller egen
  label = '';                                  // mätarens namn för skärmläsare
  get title() { return ''; }
  get bar() { return 0; }                      // mätaren, 0 till 1
  get front() { return false; }                // kameran visar figuren framifrån
  get view() { return null; }                  // egen kameravinkel, se grafik/tagning.js

  /* ---------- Gången ---------- */
  begin() {}
  /* Räknar ett steg. clear = banan är fri från vanliga hinder. Svarar med det nya läget när det ändras. */
  step(dt, dist, clear) { return this.rules.update(dt, clear); }
  /* Ritar en bild */
  draw() {}
  /* Rensar bilden */
  hide() {}
  /* Raden i loggen: [lista i tally, värden] */
  log() { return null; }
  tell(what) { on.scene(what, this); }
}
