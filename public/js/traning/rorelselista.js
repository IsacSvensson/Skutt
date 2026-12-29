/* Alla rörelser i träningen: namnet, vad man ska göra, en lättare och en tyngre variant, och hur kameran räknar dem.
   slag = så många slag i musiken en rörelse tar: [lättare, vanlig, tyngre].
   mat = vad som räknas: 'steg' (fötter och knän), annars namnet på måttet i matt.js som ger repetitioner, eller null när rörelsen går på tid.
   grupp = musklerna som arbetar mest. Två rörelser i rad får aldrig ha samma. ben = benen bär arbetet. stod = balansen prövas, så ett stöd ska stå nära innan rörelsen börjar.
   redskap = gummibandet behövs. Det är bara med när man har valt det inför passet, och det sägs till i god tid. */
const M = (name, how, easy, hard, slag, mat, grupp, more) => ({ name, how, easy, hard, slag: [].concat(slag).length === 3 ? slag : [slag, slag, slag], mat, grupp, ...more });

export const RORELSER = {
  // Promenaden
  sidokliv: M('Kliv åt sidan', 'Kliv ut och samla ihop', 'Ta kortare kliv', 'Längre kliv, böj knäna', 2, 'steg', ['höftsida'], { bredd: true }),
  slag: M('Slag åt sidan', 'Slå ut åt sidan, växla arm', 'Slå lågt och mjukt', 'Slå längre, vrid bålen', 1, 'steg', ['axlar']),
  vsteg: M('V-steg', 'Brett, brett, smalt, smalt', 'Ta mindre steg', 'Bredare steg, böj knäna', 4, 'steg', ['höftsida']),
  knalyft: M('Knälyft', 'Lyft knäna högt i takt', 'Lyft knäna lite lägre', 'Knäna upp i höfthöjd', 1, 'steg', ['höftböjare']),
  armarupp: M('Armar upp', 'Marschera, sträck armarna uppåt', 'Stanna i axelhöjd', 'Lyft knäna samtidigt', 4, 'steg', ['axlar']),
  halspark: M('Hälspark', 'Hälen mot rumpan, växla ben', 'Lyft hälen lite', 'Dra armarna bakåt samtidigt', 1, 'steg', ['baksida lår']),
  stjarna: M('Stegstjärna', 'Kliv ut, armarna upp, växla', 'Armarna till axelhöjd', 'Längre kliv, sträck armarna', 2, 'armar', ['axlar', 'höftsida']),
  kors: M('Knä mot hand', 'Knä mot motsatt hand', 'Handen mot låret räcker', 'Armbågen mot motsatt knä', 1, 'steg', ['bål', 'höftböjare']),
  sidolyft: M('Benlyft åt sidan', 'Lyft benet åt sidan, växla', 'Peta med tån åt sidan', 'Lyft högre, håll kroppen rak', 2, 'sidben', ['höftsida']),
  minisquat: M('Små knäböj', 'Fyra steg, böj, res dig', 'Böj bara lite', 'Böj lite djupare', 8, 'boj', ['lår']),
  // Kraftpasset
  knaboj: M('Knäböj', 'Sätt dig bakåt, res dig', 'Böj bara lite', 'Stanna två slag längst ner', [4, 4, 8], 'boj', ['lår', 'säte'], { ben: true }),
  sidoutfall: M('Sidoutfall', 'Kliv brett, böj ena knät', 'Kortare kliv, böj mindre', 'Längre kliv, böj djupare', 4, 'utfall', ['lår', 'insida'], { ben: true }),
  axelpress: M('Axelpress', 'Pressa upp från axlarna', 'Utan vikt, en arm åt gången', 'Tyngre vikter, långsamt ner', 4, 'armbage', ['axlar'], { arm: true }),
  dragned: M('Dra ner', 'Armbågarna ner mot sidorna', 'Börja i axelhöjd', 'Kläm ihop i två slag', [4, 4, 6], 'armbage', ['övre rygg'], { arm: true }),
  bandisar: M('Dra isär bandet', 'Dra isär i brösthöjd, sakta ihop', 'Håll brett, dra bara lite', 'Smalare grepp, stanna två slag', [4, 4, 6], null, ['övre rygg'], { arm: true, redskap: true }),
  hoftfallning: M('Höftfällning', 'Skjut höften bakåt, rak rygg', 'Händer på låren, fäll lite', 'Håll vikter, långsamt ner', [4, 4, 8], null, ['baksida lår', 'säte'], { ben: true, blind: true, sida: true }),
  korsk: M('Knä mot hand', 'Knä mot motsatt hand, långsamt', 'Handen mot låret räcker', 'Håll knät uppe två slag', [2, 2, 4], 'kna', ['bål']),
  ettben: M('Balans på ett ben', 'Stå på ett ben, stilla', 'Håll i stolen, tårna i golvet', 'Händerna mot bröstet', 4, null, ['höftsida', 'fot'], { ben: true, halva: 'Byt ben', stod: true }),
  tahavning: M('Tåhävning', 'Upp på tå, sakta ner', 'Lyft hälarna bara lite', 'Stanna två slag högst upp', [2, 2, 4], null, ['vader']),
  vaggpress: M('Vägghävning', 'Händer på väggen, böj armarna', 'Stå närmare väggen', 'Stå längre från väggen', [4, 4, 6], null, ['bröst'], { arm: true, blind: true, sida: true }),
  // Mellan rörelserna, i uppvärmningen och i nedvarvningen
  marsch: M('Marsch', 'Gå på stället', 'Små, lugna steg', 'Pendla med armarna', 1, 'steg', []),
  axelrull: M('Mjuka axlar', 'Rulla axlarna bakåt', 'Gör cirklarna mindre', 'Gör cirklarna större', 4, null, []),
  sidotapp: M('Tåpetning', 'Peta med tån åt sidan', 'Peta närmare foten', 'Peta lite längre ut', 1, null, []),
  hoftcirkel: M('Höftcirklar', 'Rita cirklar med höften', 'Gör cirklarna mindre', 'Gör cirklarna större', 8, null, []),
  // Hopp, bara för den som har slagit på det
  studs: M('Mjuk studs', 'Snabba tåhävningar, tårna kvar', 'Lyft hälarna bara lite', 'Lite högre upp på tå', 1, null, ['vader']),
  hoppstjarna: M('Jumping jacks', 'Hoppa ut, armarna upp, ihop', 'Kliv ut i stället', 'Lite högre hopp', 2, null, ['axlar', 'vader'], { hopp: true, blind: true }),
  hoppsasteg: M('Hoppsasteg', 'Hoppsa med höga knän', 'Knälyft utan hopp', 'Lite högre knän', 2, null, ['höftböjare', 'vader'], { hopp: true, blind: true }),
  upphopp: M('Upphopp', 'Böj, hoppa, landa mjukt', 'Knäböj utan hopp', 'Lite högre hopp', 8, null, ['lår', 'säte'], { hopp: true, ben: true, blind: true }),
  smahopp: M('Små hopp', 'Små mjuka hopp på stället', 'Mjuk studs, tårna kvar', 'Lite högre hopp', 1, null, ['vader'], { hopp: true, blind: true }),
};
