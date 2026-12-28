# Att göra längre fram

Idéer som inte är byggda. Målet är variation, så att barnen inte tröttnar.

## Lås banor

Man måste klara banan innan för att få tillgång till nästa.

Att bestämma innan bygget:

- Vad som räknas som att klara en bana, till exempel att nå en viss nivå, vinna över bossen eller ta en medalj på världens egen bana. Gränsen måste fungera för alla i familjen.
- Ordningen på banorna.
- Vad som händer med spelare som redan har spelat alla banor, och om en förälder kan låsa upp.

## Mynt och butik

Man tjänar mynt under rundorna och köper saker för dem. Varje spelare har sina egna. Gäster kan titta i butiken men inte spara.

### Så tjänar man

En runda i Fjälltoppen på 15 minuter ska ge ungefär 100 mynt. Mynten följer speltid och bragder, inte poäng. Annars får vuxna mycket mer än små barn, som har längre mellan hindren.

| Vad | Mynt |
|---|---|
| Varje spelad minut i Fjälltoppen | 4 |
| Besegrad boss | 8 |
| Medalj på världens egen bana | guld 5, silver 3, brons 2 |
| Undan i en jakt, eller mer än hälften på en bonusbana | 2 |
| Ny sak i samlingen | 5 |
| Tidsrunda, per minut | 4 × andelen klarade hinder, så att det inte lönar sig att stå still |
| Runda utan kamera | 0 |

Räkneexempel: 15 minuter (60), tre bossar (24), tre medaljer (cirka 10) och några jakter och bonusbanor (cirka 10) blir drygt 100. Det är uträknat, inte mätt. Jämför med riktiga rundor i loggen innan priserna bestäms.

### Varor

| Sort | Första sakerna | Pris | Rundor |
|---|---|---|---|
| Startkort, gäller en runda | Börja på nivå 10. Laddad superkraft. Färdmedel från start. | 40 | knappt en halv |
| Till följeslagaren | Halsduk, partyhatt, solglasögon | 100–150 | 1–2 |
| Kläder | Krona, mantel, raketryggsäck | 150–250 | 2–3 |
| Åkdon | Eget mönster på skateboarden, BMX, raketbräda | 300–450 | 3–5 |
| Drömsaker | Guldcykel, en drake som följeslagare | 800 | 8 |

- Kameran är bakom figuren, så det som sitter på ryggen syns mest. Därför är manteln och ryggsäcken bättre köp än glasögon på figuren.
- Ett köpt åkdon kommer när man använder superkraften Färdmedel, i stället för ett slumpat. Mönstret på skateboarden syns hela tiden i skateboardvärlden.
- Följeslagarens saker går att köpa först när man har en följeslagare.
- Senare: segerdanser, spår efter fötterna och fler färger.

### Så ser det ut

- **Resultatet:** mynten räknas upp, med en rad för varje sak som gav mynt.
- **Sparmål:** man väljer en sak att spara till. Resultatet visar en stapel, till exempel *Raketryggsäcken: 142 av 250, ungefär en runda till*.
- **Butiken:** en knapp i menyn bredvid *Samlingen*. Figuren provar saken direkt, även den man inte har råd med.
- **Startkort:** väljs i menyn och betalas när rundan börjar. Kortet gäller en runda och väljs sedan bort av sig självt.

### Regler

- Aldrig riktiga pengar, slumpade lådor eller erbjudanden som går ut. Man kan aldrig förlora mynt eller saker.
- Inget som säljs får göra att hjärtana räcker märkbart längre, till exempel ett extra hjärta. Svårigheten ställs in efter hur länge de räcker, så nästa runda skulle bara bli svårare.
- Den som börjar på nivå 10 börjar ändå på noll poäng och med sin egen svårighet. Det som ändras är att alla sorters hinder kommer direkt. Bossen på nivå 10 hoppas över, så den första kommer på nivå 15.
- Startnivån sparas med rundan, så att *Högsta nivå* på föräldrasidan inte blir missvisande.

### Så kan det byggas

- **Regler och varor** i en egen fil, `public/js/butik/regler.js`, utan three.js: vad en runda ger, varulistan och om ett köp går. Den används av spelet, servern och den statiska versionen, och testas i Node. Värdena läggs i `config.js`.
- **Mynten räknas av servern.** De läggs till när rundan sparas, en gång per rundnummer, så att en runda som skickas om från kön inte betalas två gånger. Köp är ett eget anrop som kontrollerar priset och drar mynten i samma steg. Saldot skickas aldrig från webbläsaren, för då kan två datorer skriva över varandra. Samma sak behövs i `statisk/api.js`.
- **Startnivån:** `resetRound` i `game.js` får en startnivå som ställer `clock` och `level`. Svårigheten räknas på speltiden och påverkas inte.
- **Utseendet:** kläder i `karaktar.js` (`dress`), åkdon i `krafter.js` (`models`), mönster genom `boardParts` i `bradan/foremal.js` och följeslagaren i `samling.js` (`makePal`), där varje djur behöver en egen plats för hatt och glasögon. Bilderna i butiken görs med `snapshot`, som i samlingen.
- **Ordning:** först mynt, resultat och sparmål. Sedan butiken med startkort, kläder, åkdon och följeslagarens saker.

Att bestämma innan bygget:

- Vad de som redan har spelat länge ska börja med. Förslag: alla får 50 mynt första gången, så att man snart kan prova butiken.
- Om en förälder ska kunna ge mynt på föräldrasidan. Den finns bara på den egna servern.

## Träningsläge för vuxna

För en vuxen som är van vid Grow with Jo och Yoga with Adriene. Det ska kännas som att följa med på ett pass, inte som intervaller med mål och poäng. Rörelserna är stående och skonsamma, utan hopp, och ingen utrustning behövs.

Det blir ett eget läge bredvid Fjälltoppen och Tidsrunda, inte en sjunde värld. De sex världarna blir platser att gå igenom. Vi gör egna pass och kopierar inga av deras.

### Två sorters pass

| | Promenaden | Lugna stunden |
|---|---|---|
| Som | inomhuspromenad till musik | mjuk stående yoga |
| Längd | 10, 20 eller 30 minuter | 5, 10 eller 15 minuter |
| Grunden | marsch på stället hela tiden, med en ny rörelse varje minut | en ställning i taget, hållen i några lugna andetag |
| Kameran | räknar steg | ser om man är i ställningen, men bedömer den aldrig |
| Banan | figuren går genom världen i samma takt | figuren står still på en vacker plats, till exempel under norrskenet |
| Ljud | musik med tydlig takt | tyst musik och lugn röst |

Efter en promenad får man frågan om man vill avsluta med en lugn stund.

### Promenaden

- **Början och slutet:** de två första och två sista minuterna är lugn marsch och mjuka armrörelser.
- **Mitten:** en minut rörelse, sedan en halv minut marsch. Man stannar aldrig helt. Ingen rörelse kommer två gånger förrän alla har varit med.
- **Tempo:** lugnt, lagom eller raskt. Börja med 100, 115 och 130 steg i minuten och justera efter provet.
- **Rörelser:** marsch, kliv åt sidan, hälspark, knälyft, knä mot motsatt hand, benlyft åt sidan, grunda knäböj, slag framåt och armar upp. De görs medan man går, eller mellan stegen.
- **Det som visas:** steg, tid och nästa rörelse. Fötterna räknas även när armarna gör något annat.
- **Världen svarar:** när man håller takten tänds lyktor, djuren går med och landskapet blir färggladare. Inget händer om man tappar takten.
- **Extra svårt för den som vill:** ett val i menyn lägger till hopp och djupare knäböj.

### Lugna stunden

- **Ställningar som kameran kan se:** sträckning uppåt, sidosträckning, krigare II, trädet, stolen och gudinnan. De två balanserna finns nästan redan: att stå på ett ben (`OneLeg`) och att luta sig (`lean`).
- **Framåtfällning** får vara med utan att kameran tittar, för då syns inte axlarna säkert.
- **Andningen** visas som en mjuk ring som växer och krymper långsamt.
- **Tonen:** förslag i stället för order, till exempel *Böj knäna om det känns bättre*. Varje ställning har en lättare variant, och trädet får ha tårna i golvet.
- **Ingen räkning, inga rätt och fel.** Är man i ställningen ljusnar himlen lite.
- **Golvyoga ingår inte.** På mattan syns kroppen dåligt, och man ser inte skärmen. Där är en riktig lärare på video bättre.

### Resan

Trettio pass i egen takt, fem i varje värld. Varje pass har ett ord för dagen och är antingen en promenad, en lugn stund eller båda. Man går vidare när man har gjort ett pass, inte när datumet ändras, så en missad dag spelar ingen roll. Alla pass går också att välja fritt.

### Hållning

- Ingen kan förlora, och det finns ingen topplista. Man kan pausa, hoppa över eller sluta när som helst, och tiden räknas ändå.
- Inga kalorier. Utan puls och vikt blir siffran en gissning. Steg och minuter går att mäta.
- Spelet säger inget om hur kroppen ser ut och bedömer inte rygg eller knän.
- Före första passet visas en kort text: avbryt om det gör ont, och rådfråga vården först om du är osäker på om du bör träna.
- Menyn och färgerna är lugnare än i barnens lägen. Inga skakningar, blixtar eller stora utrop.

### Så kan det byggas

- **Stegräknaren** kan bygga på `RunMeter` i `reader.js`, men bara med knän och fötter. I dag räknas också händerna, och de rör sig för sig själva här.
- **Ställningarna får en egen läsare.** `PoseReader` antar att den som är låg i 10 sekunder har flyttat sig, och ändrar då normalläget. Under en hållen ställning ska det ligga fast.
- **Superkrafterna är avstängda.** Marsch, armarna ut och händerna på huvudet skulle annars starta dem.
- **Kalibreringen är strängare:** fötterna måste synas, och det ska finnas plats för händerna över huvudet. Räkna med ungefär tre meter till kameran.
- **Musiken görs i koden,** som i Taktbanan. Där finns redan trummor och bas som följer en takt. Ett pass på 30 minuter behöver betydligt mer variation än den banan har.
- **Rösten är datorns egen.** Den räcker för *Nu knälyft*, men låter troligen för stel för yoga. Alternativet är att spela in en egen röst, och då får spelet sina första ljudfiler.
- **Passet är en scen** (`scener/scen.js`) med reglerna i en egen fil utan three.js.
- **Läget får egna nycklar,** till exempel `promenad-20-lagom` och `lugn-10`. De behövs i `modeFrom` i `rules.js` och i `MODE` i `server/db.js`. Steg, minuter och platsen i Resan sparas per spelare, på servern och i `statisk/api.js`.
- **Svårigheten i Fjälltoppen** påverkas aldrig av passen.
- **Mynt:** blir butiken av ger ett pass 4 mynt per minut, som Fjälltoppen.

### Att göra

Steg 1 avgör om resten är värt att bygga.

**1. Prova det osäkra**

- [ ] Skriv stegräknaren för knän och fötter, med test i Node.
- [ ] Gör en enkel provsida med stegräknare, takt och tre rörelser: marsch, kliv åt sidan och knälyft.
- [ ] Låt personen gå 200 steg och räkna själv. Klart när spelet är högst 10 steg fel i alla tre tempon.
- [ ] Låt personen lyssna på datorns röst med några yogainstruktioner, och bestäm om den duger.
- [ ] Fråga om fem minuter på provsidan kändes roligt nog att göra igen.

**2. Första promenaden**

- [ ] Lägg längder, tempon och rörelser i `config.js`, och reglerna för passets gång i en egen fil med test.
- [ ] Lägg till läget i menyn, `modeFrom` och `MODE`.
- [ ] Gör gång och de första rörelserna i `rorelser.js`, så att figuren visar dem i takt.
- [ ] Bygg scenen: figuren går genom världen, med steg, tid och nästa rörelse på skärmen.
- [ ] Gör musik som håller i 10 minuter, i tre tempon.
- [ ] Gör den strängare kalibreringen, paus, *Hoppa över* och säkerhetstexten.
- [ ] Stäng av superkrafter, hinder, topplista och svårighet i läget.
- [ ] Visa steg och minuter efteråt.

**3. Hela promenaden**

- [ ] Lägg till resten av rörelserna och passen på 20 och 30 minuter.
- [ ] Mer musik, så att 30 minuter inte blir enformigt.
- [ ] Låt världen svara på takten.
- [ ] Spara steg och minuter per spelare i `server/db.js` och `statisk/api.js`, och utöka `test/statisk.test.js`.

**4. Lugna stunden**

- [ ] Skriv läsaren för ställningar, med test.
- [ ] Gör andningsringen och en lugn plats i två världar.
- [ ] Skriv texterna till ett pass på 5 minuter, och låt personen prova det.
- [ ] Lägg till 10 och 15 minuter, och frågan efter promenaden.

**5. Resan**

- [ ] Planera de 30 passen och orden för dagen.
- [ ] Gör en karta där man ser hur långt man har kommit.

**6. Klart att släppa**

- [ ] Gör ett webbtest där den påhittade spelaren går en kort promenad.
- [ ] Kontrollera att allt går att läsa från tre meter.
- [ ] Skriv om läget i `README.md` och `ARKITEKTUR.md`.

Att bestämma innan bygget:

- Vilken sort används mest i dag? Planen börjar med promenaden, för där tillför kameran mest.
- Ska yogan ha datorns röst, en inspelad röst eller bara text och andningsring?

## Klart

- Skateboardvärlden: ramper, räcken där man lutar emot, manual på ett ben och Skateparken (4.1). Att prova framför kameran: att stå på ett ben och att luta sig, med barn i olika längd.
- Egen speldynamik i alla fem världar, egna bosstrider med final, och en händelse per värld som bara är till för ögat (4.0).
