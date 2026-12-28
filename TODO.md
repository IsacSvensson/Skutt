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

## Träningspass för vuxna

Ett eget läge bredvid Fjälltoppen och Tidsrunda, inte en sjunde värld. En värld kräver kläder, boss, jägare, egen bana, djur och hinder, och inget av det ger bättre träning. Som läge går passet att köra i alla sex världar.

### Så går passet till

Man väljer längd, nivå och om det får vara hopp. Varje minut är en övning: först arbete, sedan vila. Under vilan springer figuren lugnt och man kan ta stjärnor genom att kliva åt sidan.

| Längd | Uppvärmning | Övningar | Nedvarvning |
|---|---|---|---|
| 10 minuter | 2 min | 6 övningar, 1 varv | 2 min |
| 20 minuter | 3 min | 5 övningar, 3 varv | 2 min |
| 30 minuter | 3 min | 6 övningar, 4 varv | 3 min |

| Nivå | Arbete | Vila |
|---|---|---|
| Lugn | 30 s | 30 s |
| Lagom | 40 s | 20 s |
| Hård | 45 s | 15 s |

- Passet har inga hjärtan och går inte att förlora. Man kan pausa eller hoppa över en övning när som helst.
- Världens boss är sista övningen. Varje repetition är ett kast.
- I uppvärmningen gör man varje övning två gånger. Då lär sig spelet hur djupt och högt just den personen kommer.

### Övningar

Kameran står framför en och ser en person i taget. Därför börjar vi med stående övningar.

| Övning | Så räknas den | Utan hopp |
|---|---|---|
| Knäböj | höfterna ned till det egna djupet och upp igen | samma |
| Jumping jacks | händerna över huvudet och fötterna isär samtidigt | kliv ut med ett ben i taget |
| Höga knän | knäna växelvis upp mot höfthöjd | marsch på stället |
| Skridskohopp | från sida till sida, landa på ett ben | långa kliv åt sidan |
| Sidoutfall | höfterna ned och åt sidan, växelvis | samma |
| Knä mot armbåge | knäet möter motsatt armbåge | samma |
| Axelpress, gärna med vikter eller vattenflaskor | händerna från axlarna till rakt upp | samma |
| Upphopp | knäböj som slutar med ett hopp | knäböj med tåhävning, där bara knäböjen räknas |

Armhävningar, planka och situps väntar. När man ligger ned framför en kamera på ett bord syns kroppen dåligt, och måtten i `reader.js` utgår från att man står. De kan komma som övningar på tid, utan räkning.

### Så hålls det lagom jobbigt

- Varje övning har ett mål, till exempel 18 knäböj. Målet är det man klarade förra gången, och en till när det gick bra två pass i rad.
- Passet har sin egen utveckling och påverkar aldrig svårigheten i Fjälltoppen.
- Spelet kommenterar bara det som kameran ser säkert: djup, takt och antal. Det säger *Lite djupare* men bedömer inte rygg eller knän.
- Inga kalorier. Utan puls och vikt blir siffran en gissning.
- Före första passet visas en kort text: avbryt om det gör ont, och rådfråga vården först om du är osäker på om du bör träna.

### Så ser det ut

- **Under passet:** övningens namn, tiden som är kvar, antalet och målet, stort nog att läsas från tre meter. Figuren visar rörelsen. Nästa övning visas under vilan.
- **Ljud:** rösten säger övningen, *halvvägs* och de tre sista sekunderna. Finns ingen svensk röst på datorn används signaler.
- **Efteråt:** antal per övning jämfört med förra passet, och hur många pass man har gjort den här veckan. Ingen topplista, för man tävlar mot sig själv.
- **Veckomål:** till exempel tre pass. En missad vecka tar inte bort något.
- **Utan kamera:** passet går på klocka, utan räkning.

### Så kan det byggas

- **Räkningen blir en egen läsare.** `PoseReader` går inte att använda rakt av: den som är nere i 10 sekunder antas ha flyttat sig, och då ändras normalläget. Gränsen för en duckning är dessutom högst 18 % av kroppslängden, för lite för ett knäböj. Den nya läsaren använder samma kroppspunkter men håller normalläget fast under övningen.
- **En räknare för alla övningar:** varje övning ger ett tal från 0 (utgångsläge) till 1 (hela rörelsen). En repetition är upp över en övre gräns och tillbaka under en nedre, så att darr inte räknas.
- **Superkrafterna är avstängda.** Armarna ut och händerna på huvudet förekommer i övningarna och skulle annars starta dem.
- **Kalibreringen är strängare:** fötterna måste synas, och det ska finnas plats över huvudet för uppsträckta händer. Räkna med ungefär tre meter till kameran.
- **Varje övning är en scen,** som jakten och bossen (`scener/scen.js`), med reglerna i en egen fil utan three.js.
- **Läget får en egen nyckel,** till exempel `pass-20-lagom`. Den behövs i `modeFrom` i `rules.js` och i `MODE` i `server/db.js`. Antal och mål sparas per spelare, både på servern och i `statisk/api.js`.
- **Mynt:** blir butiken av ger passet 4 mynt per minut arbete och vila, gånger andelen av målen man nådde.

### Att göra

Steg 1 avgör om resten är värt att bygga.

**1. Prova räkningen**

- [ ] Skriv räknaren och måtten för knäböj, jumping jacks och höga knän i `public/js/pass/rakna.js`, med test i Node.
- [ ] Gör en enkel provsida som visar talet och antalet live.
- [ ] Låt två vuxna göra 20 av varje framför kameran och räkna själva. Klart när spelet räknar högst en fel på 20.

**2. Ett helt pass**

- [ ] Lägg längder, nivåer och övningar i `config.js`, och reglerna för passets gång i `public/js/pass/regler.js` med test.
- [ ] Lägg till läget i menyn, `modeFrom` och `MODE`.
- [ ] Bygg scenen för en övning: klocka, antal, mål och nästa övning.
- [ ] Gör hållningar för de tre övningarna i `rorelser.js`, så att figuren kan visa dem.
- [ ] Gör den strängare kalibreringen och de två provrepetitionerna i uppvärmningen.
- [ ] Bygg vilan med stjärnor, uppvärmningen och nedvarvningen.
- [ ] Lägg in röst och signaler, paus och *Hoppa över övningen*.
- [ ] Visa säkerhetstexten före första passet.
- [ ] Stäng av superkrafterna, topplistan och svårigheten från Fjälltoppen i läget.

**3. Utveckling över tid**

- [ ] Spara antal och mål per övning i `server/db.js` och `statisk/api.js`, och utöka `test/statisk.test.js`.
- [ ] Räkna fram nästa mål och visa jämförelsen efter passet.
- [ ] Lägg till veckomål och en enkel historik.

**4. Mer variation**

- [ ] Lägg till de fem andra övningarna, en i taget. Var och en provas som i steg 1.
- [ ] Lägg till valet *Utan hopp* för alla övningar.
- [ ] Gör bossen till passets sista övning.
- [ ] Låt den som vill välja bort övningar.
- [ ] Prova golvövningar på tid.

**5. Klart att släppa**

- [ ] Gör ett webbtest där den påhittade spelaren kör ett kort pass.
- [ ] Kontrollera att allt går att läsa från tre meter, även på en liten skärm.
- [ ] Skriv om läget i `README.md` och `ARKITEKTUR.md`.

Att bestämma innan bygget:

- Om golvövningar är viktiga redan från början. Då behöver kameran stå lågt och vid sidan, och det ska provas i steg 1.
- Om två vuxna ska kunna träna ihop. Kameran följer en person i dag, så förslaget är att börja med att turas om vartannat varv.

## Klart

- Skateboardvärlden: ramper, räcken där man lutar emot, manual på ett ben och Skateparken (4.1). Att prova framför kameran: att stå på ett ben och att luta sig, med barn i olika längd.
- Egen speldynamik i alla fem världar, egna bosstrider med final, och en händelse per värld som bara är till för ögat (4.0).
