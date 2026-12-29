/* Den lugna stunden: ställningarna med texter och antal andetag, vad kameran tittar efter, och nedvarvningen som avslutar alla andra pass.
   Tonen: bjud in i stället för att ge order. Lättare är lika bra. Beskriv rörelsen, inte kroppen. Lova inget och bedöm inget.
   {sida} byts mot höger eller vänster. sidor = ställningen görs åt båda hållen, höger först. */
import { CONFIG } from '../config.js';

const Y = CONFIG.traning.yoga;
export const STALLNINGAR = {
  sta: { name: 'Stå skönt', rows: ['Låt fötterna hitta en plats som känns bra.', 'Knäna får vara mjuka.', 'Armarna får bara hänga.'], easy: 'Luta dig mot en vägg eller stol.' },
  axelcirklar: { name: 'Mjuka axlar', rows: ['Lägg gärna fingrarna på axlarna.', 'Rita långsamma cirklar med armbågarna.', 'Gör dem så stora eller små du vill.'], easy: 'Låt armarna hänga och rulla bara axlarna.' },
  famnen: { name: 'Öppna famnen', rows: ['Öppna armarna när du andas in.', 'Ge dig själv en kram när du andas ut.', 'Växla gärna vilken arm som är överst.'], easy: 'Håll armarna lägre.' },
  vagga: { name: 'Vagga', rows: ['Låt vikten vandra från fot till fot.', 'Mjuka knän, som i en liten båt.', 'Kanske vill armarna hänga med.'], easy: 'Gör rörelsen mindre.' },
  strackning: { name: 'Sträck uppåt', rows: ['Låt armarna sväva uppåt när du andas in.', 'Mjuka upp axlarna när du andas ut.', 'Fötterna får vara tunga mot golvet.'], easy: 'Stanna med händerna i axelhöjd.' },
  sidostrackning: { name: 'Sidosträckning', sidor: true, rows: ['En hand på höften, den andra armen uppåt.', 'Luta dig lite åt {sida}, bara så långt det känns skönt.', 'Andas in i den långa sidan.'], easy: 'Låt båda händerna vila på höfterna.', more: 'Luta en aning längre när du andas ut.' },
  krigare: { name: 'Krigare II', sidor: true, rows: ['Kliv brett och vrid ut {sida} fot.', 'Böj {sida} knä lite, och låt armarna sväva ut.', 'Blicken får vara kvar framåt.'], easy: 'Kliv smalare, böj mindre, händerna på höfterna.', more: 'Böj knät lite mer när du andas ut.' },
  gudinnan: { name: 'Gudinnan', rows: ['Kliv brett med tårna lite utåt.', 'Sjunk en liten bit, knäna mot tårna.', 'Händerna uppåt, som om du bar himlen.'], easy: 'Stå smalare och sjunk mindre, händerna mot bröstet.', more: 'Sjunk lite till när du andas ut.' },
  stolen: { name: 'Stolen', rows: ['Fötterna under höfterna, som framför en stol.', 'Sätt dig en liten bit bakåt i luften.', 'Armarna får sväva framåt.'], easy: 'Vila händerna på låren och sjunk mindre.', more: 'Sitt lite lägre när du andas ut.', vinkel: true },
  tradet: { name: 'Trädet', sidor: true, rows: ['Lägg vikten på ena foten.', 'Vänd ut {sida} knä, tårna kvar i golvet.', 'Vila blicken på en punkt som är still.'], easy: 'Håll en hand mot en vägg eller stol.', more: 'Lyft foten till vaden, aldrig mot knät.', stod: true },
  halv_fallning: { name: 'Halv fällning', rows: ['Händerna på låren, mjuka knän.', 'Bli lång i ryggen när du andas in.', 'Runda ryggen mjukt när du andas ut.'], easy: 'Stå nästan upprätt, eller ta stöd av en stol.', vinkel: true },
  brostet: { name: 'Händer mot bröstet', rows: ['Kom upp i lugn och ro.', 'Händerna mot bröstet, eller där de trivs.', 'Blunda gärna, om du står stadigt.'], easy: 'Låt armarna hänga.' },
};
export const ANDRA = 'Samma sak åt andra hållet, i din takt.', INLEDNING = ['Välkommen. Här finns inget att hinna med.', 'Ringen är ett förslag. Andas i din egen takt.', 'Hoppa över eller gör mindre när du vill.'], STOL = 'Ha gärna en stol eller vägg nära.', TACK = 'Tack för den här stunden.';

/* Passen: ställning och antal andetag, per sida där det finns två */
export const LUGNA = {
  5: [['sta', 3], ['axelcirklar', 3], ['strackning', 3], ['sidostrackning', 2], ['gudinnan', 3], ['vagga', 3], ['brostet', 4]],
  10: [['sta', 3], ['axelcirklar', 3], ['famnen', 3], ['strackning', 3], ['sidostrackning', 3], ['krigare', 4], ['vagga', 3], ['gudinnan', 3], ['tradet', 4], ['halv_fallning', 3], ['brostet', 4]],
  15: [['sta', 4], ['axelcirklar', 4], ['famnen', 4], ['vagga', 4], ['strackning', 3], ['sidostrackning', 3], ['stolen', 3], ['halv_fallning', 3], ['krigare', 4], ['gudinnan', 4], ['vagga', 3], ['tradet', 4], ['strackning', 3], ['sidostrackning', 3], ['famnen', 4], ['brostet', 4]],
};
/* Ett lugnt pass som en lista av delar. Varje ställning utom den första börjar med ett andetag för att hitta dit, och det gör andra sidan också. */
export function lugnaDelar(minuter) {
  const out = [], breath = Y.in + Y.ut; let at = 0;
  LUGNA[minuter].forEach(([id, n], i) => { for (const g of STALLNINGAR[id].sidor ? [1, -1] : [0]) { const lead = i || g < 0 ? 1 : 0, len = (n + lead) * breath; out.push({ at, len, fas: 'lugn', yoga: id, g, breath: [Y.in, Y.ut], lead }); at += len; } });
  return out;
}
/* Texten just nu. n = andetag i ställningen. Första delen av passet hälsar välkommen, den sista tackar. */
export function rader(del, n, first, last, minuter) {
  const s = STALLNINGAR[del.yoga], side = t => t.replace('{sida}', del.g < 0 ? 'vänster' : 'höger'), i = Math.max(0, Math.min(2, Math.floor(n) - (del.lead ?? 0)));
  if (first) return { name: s.name, row: INLEDNING[i], easy: minuter >= 15 && i === 2 ? STOL : s.easy };
  if (last && n >= del.len / (del.breath[0] + del.breath[1]) - 1) return { name: s.name, row: TACK, easy: '' };
  return { name: s.name, row: del.g < 0 && n < 1 ? ANDRA : side(s.rows[i]), easy: i === 2 && s.more ? side(s.more) : s.easy, more: i === 2 && !!s.more };
}

/* Nedvarvningen på två minuter. extra = sekunder som läggs till före, i de längre passen. early = någon valde Avsluta lugnt. */
export function nedvarvning(at, extra = 0, early = false) {
  const out = [], add = (len, more) => { out.push({ at, len, fas: 'ned', ...more }); at += len; }, breath = Y.ned;
  if (extra >= 30) add(30, { id: 'marsch', bpm: 90, text: 'Nu går vi lugnare en stund.' }); if (extra >= 60) add(30, { id: 'axelrull', bpm: 90, text: 'Rulla axlarna, stort eller smått.' });
  add(20, { id: 'marsch', bpm: 80, text: early ? 'Vi avslutar lugnt. Gå på stället en stund.' : 'Nu går vi lugnare. Andas precis som du vill.' }); add(20, { id: 'marsch', bpm: 60, text: 'Mindre och mindre steg. Skaka gärna loss armarna.' });
  for (const [yoga, g, text] of [['vagga', 0, 'Låt stegen bli en mjuk gungning.'], ['famnen', 0, 'Öppna armarna, och ge dig själv en kram.'], ['sidostrackning', 1, 'Sträck dig lite åt höger.'], ['sidostrackning', -1, 'Och lite åt vänster.'], ['brostet', 0, 'Stå still en stund. Tack för i dag.']]) add(16, { yoga, g, text, breath });
  return out;
}

/* Hur långt andetaget har kommit: 0 = ute, 1 = inne. Kurvan står aldrig helt still. */
export function andning(t, [inn, ut]) { const u = ((t % (inn + ut)) + inn + ut) % (inn + ut); return u < inn ? 0.5 - 0.5 * Math.cos(Math.PI * u / inn) : 0.5 + 0.5 * Math.cos(Math.PI * (u - inn) / ut); }

/* Är man med i ställningen? m = måtten i matt.js. Svarar null för det som kameran inte kan se. Bara himlen får veta svaret. */
const c = Y.med, AR = {
  strackning: m => m.hand !== null && Math.min(m.at.axelH.y - m.at.handH.y, m.at.axelV.y - m.at.handV.y) > c.upp,
  famnen: m => m.seen.handH && m.seen.handV && m.at.handH.x - m.at.handV.x > c.famn,
  sidostrackning: (m, g) => m.lean * g > c.lut, krigare: m => m.feet && m.gap > c.bred, gudinnan: m => m.feet && m.gap > c.bred * 0.9 && m.low > c.lag * 0.6, stolen: m => m.feet && m.low > c.lag && m.gap < 0.35,
  tradet: (m, g) => { const s = g < 0 ? 'V' : 'H'; return m.knees && (m.at['kna' + s].x - m.at['hoft' + s].x) * (g < 0 ? -1 : 1) > c.kna; },
};
export const med = (id, m, g) => (AR[id] ? !!AR[id](m, g || 1) : null);
