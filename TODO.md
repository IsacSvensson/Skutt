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

Hur det ska planeras och byggas står i `OVERLAMNING.md`.

För en vuxen som är van vid Grow with Jo och Yoga with Adriene. Det ska kännas som att följa med på ett pass, inte som en tävling. Man väljer själv om det ska vara pulshöjande, riktigt ansträngande eller lugnt. Läget ska fungera från noll, för den som börjar om efter ett långt uppehåll. Allt är stående, och inget pass har hopp från början.

Det blir ett eget läge bredvid Fjälltoppen och Tidsrunda, inte en sjunde värld. De sex världarna blir platser att gå igenom. Vi gör egna pass och kopierar inga av deras.

### Tre sorters pass

| | Promenaden | Kraftpasset | Lugna stunden |
|---|---|---|---|
| Känns som | pulshöjande: man kan prata men inte sjunga | ansträngande: man orkar bara korta meningar | mjukt och vilsamt |
| Längd | 10, 20 eller 30 minuter | 10 eller 20 minuter | 5, 10 eller 15 minuter |
| Grunden | marsch på stället, med en ny rörelse varje minut | styrka i omgångar, med marsch som vila | en stående yogaställning i taget, i några lugna andetag |
| Kameran | räknar steg | räknar repetitioner | ser om man är i ställningen, men bedömer den aldrig |
| Banan | figuren går genom världen i samma takt | figuren arbetar sig uppför ett berg | figuren står still på en vacker plats |
| Ljud | musik med tydlig takt | tyngre musik i samma stil | tyst musik och lugn röst |

Efter en promenad eller ett kraftpass får man frågan om man vill avsluta med en lugn stund.

### Vägskäl under passet

Med några minuters mellanrum delar sig vägen i tre, och man väljer genom att kliva:

| Fil | Väg | Promenaden | Kraftpasset |
|---|---|---|---|
| Vänster | Lugnare | långsammare takt och mindre rörelser | mer marsch och lättare varianter |
| Mitten | Lagom | fortsätter som nu | fortsätter som nu |
| Höger | Mer | snabbare takt och större rörelser | mer styrka och tyngre varianter |

- **Den som bara går rakt fram** får det som det är. Inget händer av misstag.
- **När:** två gånger på 10 minuter, fyra på 20 och sex på 30. Det kommer alltid under marschen, och aldrig i början eller slutet.
- **Ett steg i taget.** Musiken byter takt mjukt. Är man redan på högsta eller lägsta nivån visas bara de vägar som finns.
- **Landskapet visar valet:** vänster går längs vattnet, mitten rakt fram och höger uppför backen. Alla vägar är lika fina och ger lika många mynt.
- **Nivån i menyn är bara starten.** Vägvalen ändrar den under passet.
- **Lugna stunden** har inga vägskäl.

### Avstämning och historik

Efter nedvarvningen kommer en enda fråga: *Hur kändes passet?* Man svarar som i vägskälet, genom att kliva: lätt till vänster, lagom i mitten, tungt till höger. Det går också att trycka på skärmen eller hoppa över frågan.

Svaret och vägvalen bygger nästa förslag tillsammans:

| Kändes | Valde mest *Mer* | Blandat eller rakt fram | Valde mest *Lugnare* |
|---|---|---|---|
| Lätt | ett steg tyngre | ett steg tyngre | samma, en gång till |
| Lagom | börja på nivån man slutade på | nästa pass i tabellen | börja på nivån man slutade på |
| Tungt | samma, en gång till | ett steg lättare | ett steg lättare |

- **Svaret väger tyngst.** Kändes det tungt blir nästa pass aldrig svårare, vad man än valde på vägen.
- **Förslaget förklaras kort,** till exempel *Förra passet kändes lätt, så i dag går vi 20 minuter*.
- **Historiken** visar varje pass med datum, sort, minuter, steg eller repetitioner, vägval och hur det kändes. En enkel kurva visar minuter per vecka. Luckor markeras inte.
- **Man kan ändra ett svar** eller ta bort ett pass i historiken.

### Från noll

Resan är 30 pass i egen takt, fem i varje värld. Den har både promenader och kraftpass från början och blir stegvis tyngre. Med tre pass i veckan tar den ungefär tio veckor.

| Värld | Promenad | Kraftpass |
|---|---|---|
| 1 | 10 min, lagom tempo | 10 min, lätt |
| 2 | 20 min, lagom tempo | 10 min, lätt |
| 3 | 20 min, lagom tempo | 10 min, lagom |
| 4 | 20 min, raskt tempo | 10 min, lagom |
| 5 | 20 min, raskt tempo | 20 min, lagom |
| 6 | 30 min, raskt tempo | 20 min, hård |

- **Man väljer var man börjar.** Den som redan är igång kan gå direkt till värld 3 eller 5.
- **Tabellen är grunden.** Avstämningen avgör om nästa pass följer den, blir lättare eller tyngre.
- **En sak i taget blir svårare:** längden, tempot eller styrkan, aldrig flera på en gång i samma sorts pass.
- **Vila:** spelet föreslår en dag mellan två kraftpass, och en promenad eller lugn stund däremellan.
- **Efter ett uppehåll** föreslår spelet ett kortare pass, utan att nämna hur länge sedan det var. Datum spelar ingen roll, och man förlorar aldrig sin plats.
- **Bara förslag.** Alla pass går att välja direkt i menyn.

### Promenaden

- **Början och slutet:** de två första och två sista minuterna är lugn marsch och mjuka armrörelser.
- **Mitten:** en minut rörelse, sedan en halv minut marsch. Man stannar aldrig helt. Ingen rörelse kommer två gånger förrän alla har varit med.
- **Tempo:** lugnt, lagom eller raskt. Börja med 100, 115 och 130 steg i minuten och justera efter provet.
- **Rörelser:** marsch, kliv åt sidan, hälspark, knälyft, knä mot motsatt hand, benlyft åt sidan, grunda knäböj, slag framåt och armar upp. De görs medan man går, eller mellan stegen.
- **Det som visas:** steg, tid och nästa rörelse. Fötterna räknas även när armarna gör något annat.
- **Världen svarar:** när man håller takten tänds lyktor, djuren går med och landskapet blir färggladare. Inget händer om man tappar takten.

### Kraftpasset

- **Början och slutet** är lugn marsch, som i promenaden.
- **Mitten:** styrka och sedan marsch, en minut tillsammans. Lätt är 30 och 30 sekunder, lagom 40 och 20, hård 45 och 15. Man väljer själv hur många repetitioner man hinner.
- **Rörelser:** knäböj, sidoutfall, axelpress med vattenflaskor eller vikter, höftfällning, balans på ett ben, knä mot motsatt hand och armhävning mot en vägg. De två rörelser som kameran inte ser säkert, höftfällningen och vägghävningen, går på tid.
- **Varje rörelse har en lättare variant,** som figuren också visar. Den räknas lika mycket.
- **Antalet jämförs bara med en själv,** och bara om man vill se det.

### Hopp

Hopp är avstängt från början och slås på med ett val i menyn. Då byts några rörelser mot tyngre, till exempel upphopp och jumping jacks. Första gången visas en kort text: vänta med hopp om du får ont, läcker urin eller känner tyngd i underlivet när du tränar, och prata då med en fysioterapeut eller barnmorska. Spelet frågar inte om besvär och sparar inget om dem.

### Lugna stunden

- **Ställningar som kameran kan se:** sträckning uppåt, sidosträckning, krigare II, trädet, stolen och gudinnan. De två balanserna finns nästan redan: att stå på ett ben (`OneLeg`) och att luta sig (`lean`).
- **Framåtfällning** får vara med utan att kameran tittar, för då syns inte axlarna säkert.
- **Andningen** visas som en mjuk ring som växer och krymper långsamt.
- **Tonen:** förslag i stället för order, till exempel *Böj knäna om det känns bättre*. Varje ställning har en lättare variant, och trädet får ha tårna i golvet.
- **Ingen räkning, inga rätt och fel.** Är man i ställningen ljusnar himlen lite.
- **Golvyoga ingår inte.** På mattan syns kroppen dåligt, och man ser inte skärmen. Där är en riktig lärare på video bättre.

### Hållning

- Ingen kan förlora, och det finns ingen topplista. Man kan pausa, hoppa över eller sluta när som helst, och tiden räknas ändå.
- Inga kalorier. Utan puls och vikt blir siffran en gissning. Steg och minuter går att mäta.
- Spelet säger inget om hur kroppen ser ut och bedömer inte rygg eller knän.
- Före första passet visas en kort text: avbryt om det gör ont eller om du blir yr, och rådfråga vården först om du är osäker på om du bör träna. Knappen *Avsluta lugnt* finns alltid och går direkt till nedvarvningen.
- Vägvalen, svaren och historiken visas bara under den egna spelaren och följer inte med i loggen från föräldrasidan. Spelet har ingen inloggning, så den som väljer spelaren kan ändå se dem.
- På GitHub Pages ligger historiken bara i webbläsaren och försvinner om webbplatsdata rensas. Därför behövs en knapp för att spara den som fil och läsa in den igen.
- Menyn och färgerna är lugnare än i barnens lägen. Inga skakningar, blixtar eller stora utrop.

### Så kan det byggas

- **Stegräknaren** kan bygga på `RunMeter` i `reader.js`, men bara med knän och fötter. I dag räknas också händerna, och de rör sig för sig själva här.
- **Ställningarna och styrkan får en egen läsare.** `PoseReader` antar att den som är låg i 10 sekunder har flyttat sig, och ändrar då normalläget. Här ska det ligga fast. Gränsen för en duckning är dessutom högst 18 % av kroppslängden, för lite för ett knäböj.
- **Repetitionerna:** varje rörelse ger ett tal från 0 (utgångsläge) till 1 (så långt som just den personen kommer). En repetition är upp över en gräns och tillbaka under en lägre, så att darr inte räknas.
- **Vägskälen** kan bygga på `Crossing` i `rules.js`, scenen i `scener/vagval.js` och portarna i `portal.js`. I dag finns bara två portar, och den som står i mitten får en av dem på måfå. Här behövs tre, där mitten är ett eget val.
- **Superkrafterna är avstängda.** Marsch, armarna ut och händerna på huvudet skulle annars starta dem.
- **Kalibreringen är strängare:** fötterna måste synas, och det ska finnas plats för händerna över huvudet. Räkna med ungefär tre meter till kameran.
- **Musiken görs i koden,** som i Taktbanan. Där finns redan trummor och bas som följer en takt. Ett pass på 30 minuter behöver betydligt mer variation än den banan har.
- **Rösten är datorns egen.** Den räcker för *Nu knälyft*, men låter troligen för stel för yoga. Alternativet är att spela in en egen röst, och då får spelet sina första ljudfiler.
- **Passet är en scen** (`scener/scen.js`) med reglerna i en egen fil utan three.js.
- **Läget får egna nycklar,** till exempel `promenad-20-lagom`, `kraft-10-latt` och `lugn-10`. De behövs i `modeFrom` i `rules.js` och i `MODE` i `server/db.js`. Varje pass sparas med sort, minuter, steg eller repetitioner, vägval, slutnivå och svaret, och platsen i Resan sparas per spelare. Det görs på servern och i `statisk/api.js`.
- **Svårigheten i Fjälltoppen** påverkas aldrig av passen.
- **Mynt:** blir butiken av ger ett pass 4 mynt per minut, som Fjälltoppen.

### Att göra

Steg 1 avgör om resten är värt att bygga.

**1. Prova det osäkra**

- [ ] Skriv stegräknaren för knän och fötter, med test i Node.
- [ ] Gör en enkel provsida med stegräknare, takt och tre rörelser: marsch, kliv åt sidan och knälyft.
- [ ] Gå 200 steg i lugnt och 200 i lagom tempo, och räkna själv. Klart när spelet är högst 10 steg fel båda gångerna. Prova också raskt tempo.
- [ ] Lyssna på datorns röst med några instruktioner, och bestäm om den duger.
- [ ] Bestäm om fem minuter på provsidan var roligt nog att göra igen.

**2. Första promenaden**

- [ ] Lägg längder, tempon och rörelser i `config.js`, och reglerna för passets gång i en egen fil med test.
- [ ] Lägg till läget i menyn, `modeFrom` och `MODE`.
- [ ] Gör gång och de första rörelserna i `rorelser.js`, så att figuren visar dem i takt.
- [ ] Bygg scenen: figuren går genom världen, med steg, tid och nästa rörelse på skärmen.
- [ ] Gör musik som håller i 10 minuter, i tre tempon.
- [ ] Gör den strängare kalibreringen, paus, *Hoppa över* och säkerhetstexten.
- [ ] Stäng av superkrafter, hinder, topplista och svårighet i läget.
- [ ] Bygg vägskälet med tre vägar, med test, och låt takten och musiken följa valet.
- [ ] Bygg *Avsluta lugnt*, avstämningen, och visa steg och minuter efteråt.
- [ ] Spara passen från början i `server/db.js` och `statisk/api.js`, så att historiken blir hel, och utöka `test/statisk.test.js`.

**3. Kraftpasset**

- [ ] Skriv räknaren för repetitioner, med test. Prova knäböj först: högst en fel på 10.
- [ ] Lägg till de andra rörelserna, en i taget, med en lättare variant av varje.
- [ ] Bygg passet på 10 minuter i nivån lätt, och sedan lagom, hård och 20 minuter.
- [ ] Låt vägskälen byta mellan lätt, lagom och hård.
- [ ] Lägg till valet för hopp, med texten före.

**4. Hela promenaden**

- [ ] Lägg till resten av rörelserna och passen på 20 och 30 minuter.
- [ ] Mer musik, så att 30 minuter inte blir enformigt.
- [ ] Låt världen svara på takten.
- [ ] Gör historiken, med kurvan för minuter per vecka.
- [ ] Gör det möjligt att spara historiken som fil och läsa in den igen.

**5. Resan**

- [ ] Skriv reglerna för nästa förslag i en egen fil, med test för alla nio rutorna i tabellen och för uppehåll.
- [ ] Planera de 30 passen efter tabellen.
- [ ] Gör en karta där man ser hur långt man har kommit.

**6. Lugna stunden**

- [ ] Skriv läsaren för ställningar, med test.
- [ ] Gör andningsringen och en lugn plats i två världar.
- [ ] Skriv texterna till ett pass på 5 minuter, och prova det.
- [ ] Lägg till 10 och 15 minuter, och frågan efter de andra passen.

**7. Klart att släppa**

- [ ] Gör ett webbtest där den påhittade spelaren går en kort promenad.
- [ ] Kontrollera att allt går att läsa från tre meter.
- [ ] Skriv om läget i `README.md` och `ARKITEKTUR.md`.

Att bestämma innan bygget:

- Ska yogan ha datorns röst, en inspelad röst eller bara text och andningsring?

## Klart

- Skateboardvärlden: ramper, räcken där man lutar emot, manual på ett ben och Skateparken (4.1). Att prova framför kameran: att stå på ett ben och att luta sig, med barn i olika längd.
- Egen speldynamik i alla fem världar, egna bosstrider med final, och en händelse per värld som bara är till för ögat (4.0).
