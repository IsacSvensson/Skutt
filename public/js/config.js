/* Alla värden som är tänkta att justeras. Tider i sekunder, avstånd i meter. */
const vendor = file => new URL('../vendor/' + file, import.meta.url).href;      // räknas från den här filen, så att spelet kan ligga i en undermapp
export const CONFIG = {
  version: '5.4.0',
  laneX: [-2.4, 0, 2.4],               // banans tre filer: Vänster, Mitten, Höger
  viewDistance: 105,                   // så långt fram ställs hindren ut
  points: 10,

  // Tidsrundan: jämnt tempo. gap = sekunder mellan hindren
  tempo: { lugnt: { speed: 9, gap: 3.0 }, lagom: { speed: 12, gap: 2.3 }, snabbt: { speed: 15, gap: 1.8 } },

  /* Fjälltoppen: svårare och svårare. start = värdet vid svårighet 1, step = ändringen för varje steg. Värdet stannar vid limit, och åt det lätta hållet vid easy (annars vid start).
     Nivån som syns ökar var levelTime sekund för alla. Hur svårt det är bestäms av adaptive. */
  climb: {
    levelTime: 30, hearts: 3,
    heartEvery: { start: 6, step: 0.3, limit: 10, easy: 3 },  // så många klarade i rad ger ett hjärta tillbaka
    guard: { start: 1.8, step: -1, limit: 1.8, easy: 9 },     // så många sekunder är man skyddad efter en krock. Längre för de minsta, så att två missar i rad inte kostar två hjärtan
    speed: { start: 8, step: 0.9, limit: 20, easy: 6 },
    gap: { start: 3.3, step: -0.22, limit: 1.2, easy: 4.5 },  // aldrig tätare, så att man hinner landa
    cue: { start: 2.4, step: -0.13, limit: 1, easy: 3 },      // så länge i förväg visas signalen
    twoLanes: { start: 0.1, step: 0.12, limit: 0.85 }, // andel blockader som täcker två filer
    comboFrom: 3, combo: { start: 0, step: 0.1, limit: 0.4 }, comboGap: { start: 1.6, step: -0.06, limit: 1, easy: 1.9 },
    holdFrom: 2, hold: { start: 0.12, step: 0.04, limit: 0.32 },  // andel av duckhindren som är tunnlar
    mixFrom: 5, mix: { start: 0.06, step: 0.025, limit: 0.35, easy: 0 },    // kliv åt sidan och hoppa eller ducka i samma hinder
  },

  /* Svårigheten i Fjälltoppen anpassas efter spelarens tidigare rundor, så att hjärtana räcker ungefär goal sekunder för alla (se svarighet.js).
     rise = så många steg svårare det blir från starten till målet, after = steg per minut efter målet. Då kommer inga nya hjärtan heller.
     ease = steg lättare när bara ett hjärta är kvar, slide = så många steg i sekunden får svårigheten ändras. weight = så mycket den senaste rundan betyder,
     jump = längsta ändringen som räknas från en enda runda, range = lägsta och högsta värdet för en spelare.
     Tar hjärtana slut inom short sekunder var spelaren nog inte redo, eller busade. Det säger nästan inget, så då blir nästa runda bara nudge steg lättare.
     search = första rundan, som letar upp en lagom nivå: clear för varje klarat hinder och miss för varje missat. margin läggs till efteråt, enough = sekunder som räcker även om man slutar i förtid. */
  adaptive: { goal: 900, rise: 8, after: 1.5, ease: 2, slide: 0.8, weight: 0.3, jump: 3, range: [-6, 24], short: 45, nudge: 0.3,
    search: { start: -2, perMinute: 0.3, clear: 0.08, miss: 1.2, margin: 1, enough: 240 } },

  // Tunneln: så många sekunder man ska hålla sig nere. Dubbelhindret får minst mixGap sekunder på sig.
  tunnel: { hold: 0.9, arches: 4 }, mixGap: 2.1,

  /* Fallande hinder: share = andel av blockaderna som faller från himlen. Skuggan syns early sekunder före signalen och växer tills saken
     landar. Den landar land av signalens tid innan den når figuren, men minst landMin sekunder. Faller två landar de apart sekunder isär. */
  falling: { share: 0.35, cueMin: 2, early: 0.5, land: 0.42, landMin: 0.75, apart: 0.16, time: 0.6, height: 15 },

  /* Hindren i Fjälltoppen kommer lite i taget. Siffran är nivån där sorten börjar. Från början finns bara start vanliga hinder av varje typ,
     och sedan kommer ett till på nivå 2, 4, 6 och så vidare. tva = nivån där två saker kan falla samtidigt. Tidsrundan har alla hinder direkt. */
  intro: { start: 2, rullar: 2, tunnel: 2, faller: 3, glid: 4, dike: 4, upp: 5, tva: 6 },

  /* Bossen kommer var femte nivå i Fjälltoppen, om det är valt i menyn. Nivåns klocka står still under tiden.
     Den gör attacks anfall, blir yr i window sekunder och då kastar man tillbaka genom att röra sig på stället. hits träffar tar ett av de tre
     hjärtana, och för varje hjärta kommer nya anfall. Efter maxRounds omgångar springer den sin väg, så alla kommer vidare.
     Sekunder mellan anfallen: minGap är det tätaste, pace gör nivåns avstånd lite kortare, tight och tightLane gäller anfall som kommer i takt.
     Finalen: händerna uppe laddar bollen på charge sekunder, annars tar det slow sekunder. Den kastas med ett hopp, eller av sig själv efter patience.
     ahead = så många sekunder framför figuren står bossen, near = meter dit när den är yr. */
  boss: { every: 5, bars: 3, hits: 6, attacks: 3, moreAttacks: 1, maxAttacks: 6, window: 5, maxRounds: 5, minGap: 1.7, pace: 0.88, tight: 1.3, tightLane: 1.5, rollGap: 3.2, intro: 3.1, outro: 3.6, leave: 2.4, charge: 1.1, slow: 3.4, patience: 1.9, flight: 0.6, ahead: 1.75, near: 9.5, points: 100, hitPoints: 3 },

  /* Händelserna mellan bossarna: jakter och bonusbanor i slumpad ordning. Den första kommer alltid på nivå 2.
     calm = hur ofta en nivå är utan händelse, other = hur ofta det blir den andra sorten än sist.
     Händelsen börjar någonstans mellan after[0] och after[1] av nivån. Den första kommer tidigt (first), så att även den som får korta rundor hinner vara med. */
  events: { from: 2, calm: 0.3, other: 0.65, first: [0.02, 0.12], after: [0.15, 0.6] },
  /* Vägskälet: från nivån from får man ofta (share) välja mellan två saker. Portarna står time sekunder bort, och close sekunder innan man är framme är valet gjort.
     secret = samma sak för den hemliga porten i en frågebubbla. */
  paths: { from: 3, share: 0.55, time: 4.6, close: 0.6, secret: 2.6 },

  /* Bonusbanan: inga hinder, bara saker att samla. rest = sekunder mellan två grupper, step = mellan två saker i en grupp.
     Det som är i luften tas med ett hopp (jump = hur sent det räknas) eller en uppsträckt hand. På slutet kommer en skatt som alla får.
     share = så stor del som ger en laddad superkraft, annars blir det energy stjärnor. */
  bonus: { intro: 2, outro: 2.2, rest: 0.95, turn: 0.75, step: 0.17, jump: 0.45, points: 2, extraPoints: 4, share: 0.6, energy: 4 },

  /* Världens egen bana: slalom i vintern, lianer i djungeln, gelé i godislandet, plattformar i tv-spelet och en låt i musikvärlden.
     Ingen kan förlora, och nivåns klocka står still under tiden. speed = meter per sekund, gap = sekunder mellan två rörelser, count = antal.
     Första värdet gäller när händelserna börjar, det andra rise nivåer senare. early och late = så mycket för tidigt eller för sent en rörelse får komma.
     cue = så länge i förväg signalen visas. share = så stor del som ger en laddad superkraft, annars blir det energy stjärnor. */
  egen: { intro: 2.4, outro: 3, rise: 12, early: 0.45, late: 0.35, reach: 1.1, cue: 1.5, points: 5, medal: { guld: 100, silver: 25, brons: 10 }, share: 0.6, energy: 4,
    vinter: { speed: [14, 19], gap: [1.8, 1.4], count: [8, 12] }, djungel: { speed: [8, 10], gap: [1.6, 1.35], count: [4, 6] }, godis: { speed: [8, 10], gap: [1.4, 1.15], count: [11, 15] },
    spel: { speed: [7.5, 9.5], gap: [1.6, 1.25], count: [11, 15] }, musik: { speed: [11, 13], gap: [1.24, 1.08] }, skate: { speed: [11, 14], gap: [1.6, 1.25], count: [4, 6] }, halloween: { speed: [8, 10], gap: [1.6, 1.25], count: [10, 14] } },

  /* Livet runt banan, bara för ögat: flockar som sitter på vägen och lyfter när någon kommer, och skådespel i världen.
     first = sekunder till det första i rundan, every = sekunder mellan dem. Tiden går bara när inget annat pågår. */
  liv: { flock: { first: 7, every: [13, 24] }, show: { first: 17, every: [30, 48] }, weather: { first: 32, every: [40, 65] } },

  /* Mynten och butiken, se butik/regler.js. start = mynt som alla börjar med. tjana = vad en runda ger: minut = per spelad minut i Fjälltoppen, tid = per minut i tidsrundan gånger andelen klarade hinder,
     pass = per minut i ett träningspass med kamera, bonus = för mer än halva bonusbanan. Bara rundor med kamera ger mynt. En kvart i Fjälltoppen ska ge ungefär 100.
     niva = nivån som startkortet börjar på. Varorna: sort = hyllan i butiken, plats = var saken sitter (en sak åt gången på varje plats), val = utseenden som ingår i priset, vy = hur figuren vänder sig i butiken. */
  /* Frågan om det finns en ny version, i sekunder: efter = första gången, varje = tätast mellan frågorna, igen = så länge är den tyst om en version som någon just har försökt hämta */
  uppdatering: { efter: 4, varje: 1200, igen: 600 },
  butik: { start: 50, niva: 10, tjana: { minut: 4, tid: 4, pass: 4, boss: 8, medalj: { guld: 5, silver: 3, brons: 2 }, undan: 2, bonus: 2, fynd: 5 },
    hyllor: { kort: 'Startkort, gäller en runda', klader: 'Kläder', spar: 'Spår efter fötterna', dans: 'Segerdanser', van: 'Till följeslagaren', akdon: 'Åkdon', drom: 'Drömsaker' }, genvag: { klader: 'Kläder', spar: 'Spår', dans: 'Danser', van: 'Följeslagare', akdon: 'Åkdon', drom: 'Drömsaker' },
    varor: {
      niva: { sort: 'kort', namn: 'Börja på nivå 10', kort: 'Nivå 10', pris: 40, om: 'Alla sorters hinder kommer direkt. Du börjar ändå på noll poäng.' },
      laddad: { sort: 'kort', namn: 'Laddad superkraft', kort: 'Superkraft', pris: 40, om: 'Superkraften är redo redan när rundan börjar.' },
      fard: { sort: 'kort', namn: 'Färdmedel från start', kort: 'Färdmedel', pris: 40, om: 'Du åker från första sekunden. Finns inte i skateboardvärlden, för där åker du redan.' },
      mantel: { sort: 'klader', namn: 'Manteln', pris: 200, plats: 'rygg', vy: 'bak', om: 'Fladdrar bakom dig när du springer.' },
      raketrygg: { sort: 'klader', namn: 'Raketryggsäcken', pris: 250, plats: 'rygg', vy: 'bak', om: 'Två raketer på ryggen. Eldarna växer när du hoppar.' },
      krona: { sort: 'klader', namn: 'Kronan', pris: 150, plats: 'huvud', vy: 'fram', om: 'Av guld, med röda och blå stenar.' },
      trollhatt: { sort: 'klader', namn: 'Trollkarlshatten', pris: 180, plats: 'huvud', vy: 'fram', om: 'Hög och böjd, med guldstjärnor runt om.' },
      pirathatt: { sort: 'klader', namn: 'Pirathatten', pris: 170, plats: 'huvud', vy: 'fram', om: 'Med dödskalle, guldkant och en stor fjäder.' },
      kattoron: { sort: 'klader', namn: 'Kattöronen', pris: 150, plats: 'huvud', vy: 'fram', om: 'Två mjuka öron med rosa insida.' },
      vingar: { sort: 'klader', namn: 'Fjärilsvingarna', pris: 240, plats: 'rygg', vy: 'bak', om: 'Slår långsamt när du springer och snabbt när du hoppar.' },
      skal: { sort: 'klader', namn: 'Sköldpaddsskalet', pris: 180, plats: 'rygg', vy: 'bak', om: 'Du blir världens snabbaste sköldpadda.' },
      jacka: { sort: 'klader', namn: 'Glansjackan', pris: 220, plats: 'jacka', vy: 'fram', val: { guld: 'Guld', silver: 'Silver', neon: 'Neon' }, om: 'Blänker i solen. Välj mellan tre färger och byt när du vill.' },
      sparstjarnor: { sort: 'spar', namn: 'Stjärnspåret', pris: 120, plats: 'spar', vy: 'spar', om: 'Stjärnor virvlar upp vid varje steg.' },
      sparblommor: { sort: 'spar', namn: 'Blomsterspåret', pris: 140, plats: 'spar', vy: 'spar', om: 'Det växer blommor där du har sprungit.' },
      spareld: { sort: 'spar', namn: 'Eldspåret', pris: 180, plats: 'spar', vy: 'spar', om: 'Du är så snabb att marken brinner.' },
      sparregnbage: { sort: 'spar', namn: 'Regnbågen', pris: 200, plats: 'spar', vy: 'spar', om: 'En regnbåge följer efter dig hela vägen.' },
      snurra: { sort: 'dans', namn: 'Piruetten', pris: 150, plats: 'dans', vy: 'dans', om: 'Snurra på tå med armarna i luften. Figuren dansar när rundan är slut.' },
      robot: { sort: 'dans', namn: 'Robotdansen', pris: 150, plats: 'dans', vy: 'dans', om: 'Stela armar och hackiga rörelser. Figuren dansar när rundan är slut.' },
      disko: { sort: 'dans', namn: 'Diskodansen', pris: 180, plats: 'dans', vy: 'dans', om: 'Peka upp, peka ned, skaka på höfterna. Figuren dansar när rundan är slut.' },
      palhalsduk: { sort: 'van', namn: 'Halsduken', pris: 100, plats: 'vanhals', vy: 'van', om: 'En varm och randig halsduk till din följeslagare.' },
      palhatt: { sort: 'van', namn: 'Partyhatten', pris: 120, plats: 'vanhatt', vy: 'van', om: 'Med prickar och en boll i toppen.' },
      palglas: { sort: 'van', namn: 'Solglasögonen', pris: 150, plats: 'vanglas', vy: 'van', om: 'Din följeslagare blir den coolaste på banan.' },
      palkrans: { sort: 'van', namn: 'Blomsterkransen', pris: 110, plats: 'vanhals', vy: 'van', om: 'Stora blommor i alla färger runt halsen.' },
      palkrona: { sort: 'van', namn: 'Den lilla kronan', pris: 150, plats: 'vanhatt', vy: 'van', om: 'Nu är din följeslagare kung på banan.' },
      monster: { sort: 'akdon', namn: 'Eget mönster på skateboarden', pris: 300, plats: 'brada', vy: 'brada', val: { eld: 'Eld', rymd: 'Rymd', blixt: 'Blixt', haj: 'Haj', blom: 'Blom' }, om: 'Syns hela tiden i skateboardvärlden. Välj mellan fem mönster och byt när du vill.' },
      bmx: { sort: 'akdon', namn: 'BMX-cykeln', pris: 350, plats: 'akdon', vy: 'akdon', om: 'Kommer när du använder superkraften Färdmedel.' },
      raketbrada: { sort: 'akdon', namn: 'Raketbrädan', pris: 450, plats: 'akdon', vy: 'akdon', om: 'Svävar på eld. Kommer när du använder superkraften Färdmedel.' },
      moln: { sort: 'akdon', namn: 'Molnet', pris: 380, plats: 'akdon', vy: 'akdon', om: 'Ett mjukt litet moln att åka på. Kommer när du använder superkraften Färdmedel.' },
      flygmatta: { sort: 'akdon', namn: 'Flygande mattan', pris: 420, plats: 'akdon', vy: 'akdon', om: 'Med mönster och guldtofsar. Kommer när du använder superkraften Färdmedel.' },
      guldcykel: { sort: 'drom', namn: 'Guldcykeln', pris: 800, plats: 'akdon', vy: 'akdon', om: 'Hela cykeln är av guld. Kommer när du använder superkraften Färdmedel.' },
      drake: { sort: 'drom', namn: 'Draken', pris: 800, plats: 'van', vy: 'van', om: 'En egen drake som följer med på banan.' },
      ufo: { sort: 'drom', namn: 'Det flygande tefatet', pris: 800, plats: 'akdon', vy: 'akdon', om: 'Med lampor som lyser runt kanten. Kommer när du använder superkraften Färdmedel.' },
      robothund: { sort: 'drom', namn: 'Robothunden', pris: 800, plats: 'van', vy: 'van', om: 'En blank robothund som följer med på banan.' },
    } },

  /* Frågebubblorna: de svävar i en fil mellan hindren, och ingen vet vad som är i dem.
     first = sekunder till den första i rundan, every = sekunder mellan dem, again = om man missade den, cue = så länge i förväg pilen visas. share = hur ofta varje sak kommer.
     jatte = man växer till size och trampar sönder allt i time sekunder. Var apart:e meter kommer något extra att trampa på, och ett hopp skakar sönder det som är närmare än quake meter. magnet = alla stjärnor inom reach meter flyger till en,
     och det regnar stars extra. skold = tål en krock. port = en hemlig väg till bonusbanan. */
  gifts: { first: 14, every: [26, 42], again: [9, 15], cue: 1.8, points: 10, share: { jatte: 3, magnet: 3, skold: 2.5, hjarta: 2, port: 1 }, jatte: { time: 6, size: 3.4, quake: 18, near: 12, apart: 4, points: 5, leap: { HEIGHT: 3.4, TIME: 0.95 } }, magnet: { time: 9, reach: 18, pull: 0.5, stars: 24 } },

  /* Jakten: något kommer bakifrån. Banan är fri och man springer på stället i run sekunder.
     Varje rörelse ger försprång (push), och jägaren tar in hela tiden (drag). I loggen ger spelarna ungefär en rörelse i sekunden,
     och det räcker precis för att komma undan (safe). Står man still är jägaren ikapp efter sex sekunder. Rör man sig då inte på caught sekunder blir man tagen, och det kostar ett hjärta.
     Varje rörelse räddar en, så den som försöker blir aldrig tagen även om kameran missar några steg. Nivåns klocka står still under tiden.
     För variationens skull turas jägarna om.
     Varje spelare har sin egen hetta (heat): den ökar när man kommer undan lätt och minskar när det var nära. Från hetta 1 spurtar jägaren två gånger (rush). */
  chase: { heat: { step: 0.04, max: 5, easy: 0.72 }, rush: { at: [3.5, 8], time: 1.8, times: 2.6 }, intro: 2.6, run: 14, outro: 2.2, push: 0.2, drag: 0.075, start: 0.45, safe: 0.45, caught: 1.5, points: 50, stepPoints: 2, energy: 3,
    names: { lavin: 'Lavinen', boll: 'Jättesnöbollen', sten: 'Jättestenen', karamell: 'Karamellfloden', godisboll: 'Jättekaramellen', dino: 'Dinosaurien', tornado: 'Tornadon', buss: 'Turnébussen', trumma: 'Jättetrumman', bulldogg: 'Superbulldoggen', sopmaskin: 'Sopmaskinen', jattespindel: 'Jättespindeln', skelettdino: 'Skelettdinosaurien' } },

  // Miljöerna följer samma regler. themes = himlar som byts varannan nivå i Fjälltoppen, start = himlen i menyn och tidsrundan
  miljo: {
    vinter: { themes: ['dag', 'skymning', 'natt', 'norrsken'], start: 'skymning', dust: ['#ffffff', '#d9ecf8', '#a9cbe4'], ball: 'Jättesnöboll', boss: 'Frostjätten', chase: ['lavin', 'boll'], bonus: 'Stjärnregnet', own: 'Slalombacken', glow: 'norrsken' },
    djungel: { themes: ['djungel', 'solnedgang', 'djungelnatt', 'guldstaden'], start: 'djungel', dust: ['#c9b98d', '#8f8a70', '#6fa545'], ball: 'Jättebumling', boss: 'Gorillakungen', chase: ['sten', 'dino'], bonus: 'Skattkammaren', own: 'Lianerna', glow: 'guldstaden' },
    godis: { themes: ['sockerhimmel', 'persika', 'lakritsnatt', 'regnbage'], start: 'sockerhimmel', dust: ['#ffffff', '#ffb3d1', '#ffe08a', '#9be4f5'], ball: 'Jättekaramell', boss: 'Geléjätten', chase: ['karamell', 'godisboll'], bonus: 'Godisregnet', own: 'Geléhoppet', glow: 'regnbage' },
    spel: { themes: ['pixelhimmel', 'lavahimmel', 'neonnatt', 'ovader'], start: 'pixelhimmel', dust: ['#ffffff', '#ffd24a', '#ff8a2e', '#8f7a88'], ball: 'Jättemeteor', boss: 'Vulkanosaurien', chase: ['dino', 'tornado'], bonus: 'Myntregnet', own: '2D-läget', glow: 'neonnatt' },
    musik: { themes: ['blatimmen', 'regnkvall', 'dimma', 'scenljus'], start: 'blatimmen', dust: ['#ffffff', '#f2b32c', '#ff6f9c', '#b9b2a4'], ball: 'Jättediskokula', boss: 'Rockjätten', chase: ['buss', 'trumma'], bonus: 'Notregnet', own: 'Taktbanan', glow: 'scenljus' },
    skate: { themes: ['strand', 'flamingokvall', 'strandnatt', 'neonstrand'], start: 'strand', dust: ['#ffffff', '#ffd9a0', '#ff8f6b', '#7fdfe0'], ball: 'Jättehjul', boss: 'Betongtrollet', chase: ['bulldogg', 'sopmaskin'], bonus: 'Hjulregnet', own: 'Skateparken', glow: 'neonstrand' },
    halloween: { themes: ['fullmane', 'rodmane', 'spokdimma', 'haxnatt'], start: 'fullmane', dust: ['#8a7f9a', '#5b484a', '#ff8a24', '#b9b2c8'], ball: 'Jättepumpa', boss: 'Pumpakungen', chase: ['jattespindel', 'skelettdino'], bonus: 'Pumparegnet', own: 'Kyrkogården', glow: 'haxnatt' },
  },

  // Stjärnor laddar superkraften. De ligger mellan hindren när det finns tid att ta dem.
  stars: { chance: 0.7, moveFrom: 2.2, handFrom: 2.0, handShare: 0.35, points: 2, handPoints: 10, handEnergy: 3, full: 9, handTime: 1.2 },
  /* Samlingen: fem saker i varje värld ligger då och då i en fil mellan hindren. Den som har hittat alla fem får världens följeslagare.
     first = sekunder till den första i rundan, every = sekunder mellan dem, again = om man missade den, cue = så länge i förväg pilen visas. */
  finds: { first: 20, every: [60, 100], again: [10, 18], cue: 1.8, points: 25, worlds: {
    vinter: { pal: 'rav', palName: 'Räven', things: { vante: 'Vanten', skridsko: 'Skridskon', mugg: 'Chokladmuggen', snoglob: 'Snögloben', bjallra: 'Bjällran' } },
    djungel: { pal: 'apa', palName: 'Apan', things: { mask: 'Guldmasken', kompass: 'Kompassen', karta: 'Skattkartan', adelsten: 'Ädelstenen', guldbanan: 'Guldbananen' } },
    godis: { pal: 'enhorning', palName: 'Enhörningen', things: { muffin: 'Muffinsen', glass: 'Glassen', munk: 'Munken', klubba: 'Klubban', pepparkaka: 'Pepparkaksgubben' } },
    spel: { pal: 'dino', palName: 'Dinosaurien', things: { kassett: 'Spelkassetten', pixelsvard: 'Pixelsvärdet', pixelhjarta: 'Pixelhjärtat', dinoagg: 'Dinosaurieägget', kontroll: 'Handkontrollen' } },
    musik: { pal: 'igelkott', palName: 'Punkigelkotten', things: { horlurar: 'Hörlurarna', skiva: 'Skivan', trumpet: 'Trumpeten', maracas: 'Maracasen', mikrofon: 'Mikrofonen' } },
    skate: { pal: 'flamingo', palName: 'Flamingon', things: { keps: 'Kepsen', sko: 'Gympaskon', bandspelare: 'Bergsprängaren', solglasogon: 'Solglasögonen', sprayburk: 'Sprayburken' } },
    halloween: { pal: 'demondino', palName: 'Demondinosaurien', things: { haxhatt: 'Häxhatten', pumpalykta: 'Pumpalyktan', dodskalle: 'Dödskallen', trolldryck: 'Trolldrycken', kvast: 'Kvasten' } },
  } },
  // Superkrafter. time = sekunder, hold = så länge ställningen ska hållas
  // knee, foot, wrist = så mycket högre det ena benet (eller handen) ska vara för att räknas som ett steg, i kroppslängder
  // run = löpning på stället: rörelser upp och ned i knän, fötter och händer räknas, även små och på bara ena sidan.
  // Först krävs quick vändningar inom window sekunder, så att man hinner välja en annan kraft. Efter easyAfter sekunder räcker easy.
  // Banan är fri i calm sekunder när kraften är redo, och igen var calmEvery sekund tills den används
  powers: { hold: 0.45, steps: 4, stepWindow: 2.6, knee: 0.045, foot: 0.07, wrist: 0.12, run: { knee: 0.025, foot: 0.045, wrist: 0.06, smooth: 0.2, window: 3, quick: 6, easy: 4, easyAfter: 3 }, calm: 4.5, calmEvery: 12, flyga: { time: 5 }, snoboll: { time: 5 }, aka: {} },
  // Färdmedel: farten ökar hela tiden tills man kör in i ett hinder. accel = m/s varje sekund, vanligt är 0,03.
  // Hindren kommer tätare, men aldrig tätare än minGap och minCombo sekunder, så att det går att hinna landa.
  ride: { kinds: ['skateboard', 'hoverboard', 'kickbike', 'cykel', 'inlines'], accel: 0.5, maxSpeed: 50, minGap: 1.0, minCombo: 0.85 },
  /* Balansen i skateboardvärlden. Mått är andelar av kroppslängden.
     Ett ben: foot och knee = så mycket högre den ena foten eller det ena knät ska vara, keep = så stor del av det som räcker när balansen har börjat, hold = sekunder innan den räknas,
     grace = så länge foten får nudda golvet. seen och hidden = hur väl en fot syns när den räknas som synlig eller dold.
     lean = så mycket axlarna ska luta utanför höfterna. */
  balance: { foot: 0.085, knee: 0.065, keep: 0.6, hold: 0.45, grace: 0.55, seen: 0.35, hidden: 0.2, lean: 0.06, shift: 0.16 },
  /* Skateboarden: ramper och räcken kommer mellan hindren, och manualen (stå på ett ben) är världens färdmedel.
     first = sekunder till den första i rundan, every = sekunder mellan dem, cue = så länge i förväg pilen visas, room = sekunder från hindret före till rampen, after = sekunder fri bana efteråt.
     ramp: length, height och wide i meter. Kanten kastar upp figuren height meter till på time sekunder. Ett hopp på kanten (inom sharp sekunder) ger ett trick och ett högre hopp.
     rail: length i sekunder, [på nivå 1, tio nivåer senare]. push = sekunder tills man ramlar av om man inte lutar emot, back = sekunder att räta upp sig, rest = paus mellan lutningarna.
     manual: max = längsta tiden, keys = tiden utan kamera, tick = sekunder mellan poängen, points = första poängen, sedan ett mer varje sekund. */
  tricks: { first: 6, every: [11, 19], cue: 2, room: 1.1, after: 1.3, reach: 0.95,
    ramp: { length: 3.4, height: 1.05, wide: 2.15, up: 1.75, time: 1.2, trick: 2.5, trickTime: 1.4, sharp: 0.32, points: 5, trickPoints: 15 },
    rail: { length: [3.4, 5], height: 0.62, wedge: 1.5, push: [2.6, 1.7], back: 0.55, rest: [0.75, 0.45], points: 2, tick: 0.4, save: 10, done: 20 },
    manual: { max: 12, keys: 5, tick: 0.5, points: 2, cheer: [3, 6, 9] } },
  /* Har barnet tröttnat? Efter misses missar i rad, och minst seconds sekunder utan att kroppen har rört sig, pausar spelet och frågar. height och side = så stor rörelse räknas, i kroppslängder. */
  still: { misses: 2, seconds: 6, height: 0.05, side: 0.12 },
  countIn: 3,                          // nedräkning efter paus, omkalibrering och "Kliv in i bild"

  // Rörelsetolkning. Alla mått är andelar av kroppslängden (axel till ankel).
  pose: {
    limits: { jump: 0.09, duck: 0.15, lane: 0.25 }, // används tills barnet har gjort övningen
    HIP_SHARE: 0.33,      // höfterna måste upp minst så stor del av hoppgränsen (lyfta armar är inget hopp)
    JUMP_END: 0.55, DUCK_END: 0.67, LANE_DEAD: 0.16, // var rörelsen räknas som avslutad, del av gränsen
    GRAVITY: 8.5,         // fallrörelse i kroppslängder/s², för att förutse hoppets höjd
    EARLY_SPEED: 0.8,     // minsta fart uppåt för att känna igen ett hopp i förväg
    REST_AFTER: 1.2, REST_RANGE: 0.035, REST_MAX: 0.25, REST_UP: 0.6, // står barnet stilla så länge på en ny höjd blir den det nya normalläget
    LOST_BASE: 4, LOST_SHARE: 0.75, GROWN: 1.18, BACK_GROWN: 1.1, // så många sekunder, och så stor del av dem, på fel höjd betyder att barnet har flyttat sig. Så mycket större kropp och längre rygg i bild betyder närmare.
    LOST_LOW: 10, LOST_HIGH: 1.2, HIGH_MIN: 0.2, // utan längre rygg är det troligen en huksittning, så då väntar vi längre. Svävar gör ingen.
    DUCK_FAST: 1.4,       // en duckning så här mycket djupare än gränsen räknas direkt, utan att vänta på nästa bild
    /* När det går mer än SLOW sekunder mellan kamerabilderna finns det inte tid att vänta på en till: en bild räcker för en duckning som är minst DUCK_ONE djup (svikten före ett hopp är grundare), och ett kliv förutses.
       Den som är på väg ut från mitten med minst STEP_SPEED kroppslängder/s, och redan har kommit STEP_FROM av vägen till filgränsen, räknas som STEP_LEAD sekunder längre fram. Med tätare bilder behövs det inte, och då skulle gungningar kunna räknas som kliv. */
    SLOW: 0.1, DUCK_ONE: 0.15, STEP_SPEED: 0.7, STEP_FROM: 0.5, STEP_LEAD: 0.1, STEP_REGRET: 0.6,
    TOO_CLOSE: 1.35, CLOSE_FOR: 1.5, CLOSE_EVERY: 8, // så mycket större i bild än vid kalibreringen räknas som för nära. Spelet säger till först när barnet missar något, och inte för ofta
    /* Ställer sig någon framför spelaren flyttas normalläget till den personen. Det gamla läget sparas i MEMO sekunder. Syns någon där igen i MEMO_FOR sekunder gäller det direkt.
       MEMO_BACK = så mycket måste rygglängden i bild skilja mellan de två, MEMO_NEAR = så nära det gamla läget, i kroppslängder. */
    MEMO: 20, MEMO_FOR: 0.4, MEMO_BACK: 0.1, MEMO_NEAR: 0.06,
    PASS_TIME: 1.3, PASS_FAR: 2, PASS_REST: 0.4, WANT_MOVE: 0.1, // den som kliver från en yttre fil stannar i mitten. Så lång tid och så många gånger längre bort krävs för att hamna i den andra yttre filen, om man inte först har stått PASS_REST sekunder i mitten. Pilen på skärmen hjälper till: mitt på gränsen räknas ett kliv på WANT_MOVE åt rätt håll.
    LANE_MAX: 0.20,       // filgränsen ligger aldrig längre från mitten än så (andel av bildbredden)
    TORSO_TO_BODY: 2.5,   // kroppslängd ≈ bål × 2,5 när fötterna inte syns
    MIN_VISIBILITY: 0.5, LOST_AFTER: 0.9,
  },
  calibration: { SECONDS: 3, SAMPLE_LAST: 1.0, MAX_WOBBLE: 0.035, MIN_BODY: 0.22 },   // MIN_BODY = minsta kroppslängden i bild. Mindre än så är för långt bort, eller en feltolkad bild.
  // Övningen: gränsen sätts till en andel av vad barnet visar, inom rimliga värden
  practice: { SHARE: 0.55, TIMEOUT: 14, jump: [0.05, 0.08], duck: [0.09, 0.18], lane: [0.15, 0.30] },

  /* Träningen för vuxna, se TRANING.md. Alla mått är andelar av kroppslängden, axel till ankel. Gränserna är utgångsvärden som inte är provade framför en riktig kamera.
     mat: syns = hur säker en led måste vara, folj = sekunder för normalläget att följa med medan man går.
     steg: on och off = så mycket högre det ena benet ska vara, fot = hur mycket foten räknas mot knät, gap = skillnaden i fotavstånd när man kliver åt sidan, rest och share = kortaste tiden mellan två steg, i sekunder och som andel av takten.
     reps: range = [utgångsläget, så långt som räcker från början] för varje mått, up och down = gränserna däremellan, rest = kortaste tiden mellan två, learn = hur fort gränsen följer den som når längre.
     val: edge = så långt åt sidan är ett val, dead = så mycket mindre räcker för att stå kvar, before = sekunder som bestämmer var mitten är. */
  traning: {
    mat: { syns: 0.45, folj: 12, arm: 0.4 },
    steg: { on: 0.032, off: 0.013, fot: 0.6, smooth: 0.045, window: 3, rest: 0.2, share: 0.5, gap: 0.08 },
    /* glapp = så länge kroppen får vara borta ur bild innan en påbörjad repetition avbryts, och stegräknaren börjar om */
    reps: { up: 0.6, down: 0.3, rest: 0.5, learn: 0.3, smooth: 0.07, glapp: 0.5, boj: { range: [0, 0.12] }, utfall: { range: [0, 0.12], gap: 0.45 }, armar: { range: [-0.24, 0.03] }, armbage: { range: [-0.15, 0] }, sidben: { range: [3, 14] }, kna: { range: [0, 0.14] } },
    val: { edge: 0.22, dead: 0.04, before: 2, still: 1.2, ror: 0.07 },
    /* paus: borta = sekunder ur bild innan passet pausas, blind = samma sak i rörelser som kameran ser dåligt, hold = så länge man står kvar för [avsluta lugnt, fortsätt, hoppa över], in = nedräkningen.
       fraga: hold = [lätt, lagom, tungt], wait = tid att läsa, slut = då hoppas frågan över. minst = kortare pass än så är ett felklick och sparas inte, kort = kortare än så ställs ingen fråga. varme = sekunder tills världen är som gladast, takt = så nära takten räknas som med. */
    paus: { borta: 2, blind: 8, hold: [2, 3, 2], in: 3 }, fraga: { hold: [2, 4, 2], wait: 4, slut: 30 }, minst: 10, kort: 60, varme: { full: 240, takt: 0.12 },
    /* tempo = steg i minuten i promenadens tre nivåer. kraft: arbete = sekunder av varje minut, i varje nivå. */
    tempo: [100, 115, 125], kraft: { bpm: 100, arbete: [30, 40, 45] },
    /* gang: start och varm = takten i uppvärmningens två halvor, glid = sekunder före passet då takten går mot nivån, glidning = slag i minuten per sekund,
       mjukt = sekunder som en rörelse visas i den lättare varianten, visa och snart = sekunder före bytet som nästa rörelse syns och sägs, redskap = samma sak när bandet ska fram.
       vagval: varsel = sekunder innan man kan välja, stang = då är det för sent, hold = så länge man står kvar för att välja, efter = sekunder tills kameran vänder tillbaka. */
    gang: { start: 90, varm: 100, glid: 10, glidning: 2, mjukt: 8, visa: 10, snart: 8, redskap: 15, vagval: { varsel: 6, stang: 20, hold: 1.5, efter: 2.5 } },
    /* musik: volym = i lägena tyst, svag och vanlig, rost = så mycket av den som är kvar medan rösten talar */
    musik: { volym: [0, 0.35, 0.8], rost: 0.35 },
    /* hopp: from = tidigast så många sekunder in i passet, len = sekunder åt gången, most = gånger per pass */
    hopp: { from: 300, len: 20, most: 2 },
    /* Ett andetag i den lugna stunden, och i nedvarvningen. med = när kameran räknar någon som med i ställningen. */
    yoga: { in: 4, ut: 6, ned: [3, 5], med: { upp: 0.3, famn: 0.75, lut: 0.06, bred: 0.42, lag: 0.05, kna: 0.08 } },
  },

  hit: { EARLY: 0.4, LATE: 0.18 },     // tidsmarginal runt hindret, väger upp kamerans fördröjning
  // Precis när ett hinder är framme räcker en lite mindre rörelse. TIME = sekunder innan, near = del av den vanliga gränsen, kinds = hinder som är snällare än så.
  ease: { TIME: 0.55, near: 0.85, kinds: { palmsvep: 0.6 }, duckMin: 0.08 },
  jump: { HEIGHT: 1.55, TIME: 0.78 },
  move: { lane: 18, duck: 24 },        // hur fort figuren glider till den nya filen och ned i en duckning. 90 % är klart efter 2,3 delat med värdet, i sekunder
  mediapipe: { bundle: vendor('mediapipe/vision_bundle.mjs'), loader: vendor('mediapipe/vision_wasm_module_internal.js'),
    wasm: vendor('mediapipe/vision_wasm_module_internal.wasm'), model: vendor('mediapipe/pose_landmarker_lite.task') },
};
