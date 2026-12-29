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

Promenader, kraftpass och lugna stunder i samma världar. Planen, vad som är byggt och vad som ska provas står i `TRANING.md`.

## Klart

- Skateboardvärlden: ramper, räcken där man lutar emot, manual på ett ben och Skateparken (4.1). Att prova framför kameran: att stå på ett ben och att luta sig, med barn i olika längd.
- Egen speldynamik i alla fem världar, egna bosstrider med final, och en händelse per värld som bara är till för ögat (4.0).
