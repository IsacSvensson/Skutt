# Så är spelet byggt

För den som ska ändra i koden. Hur man spelar och installerar står i `README.md`.

## Grunden

- Vanliga ES-moduler direkt i webbläsaren, inget byggsteg. `npm run vendor` kopierar three.js, MediaPipe och typsnitten till `public/vendor`, så att spelet klarar sig helt utan internet.
- Kamerabilden tolkas i webbläsaren och lämnar aldrig datorn. Inga anrop går någon annanstans än till den egna servern, och webbtesterna kontrollerar det.
- Alla modeller, bilder och ljud räknas fram i koden. Det finns inga modell- eller ljudfiler.
- Reglerna är skilda från bilden. `rules.js`, `reader.js` och alla filer som heter `regler.js` vet inget om three.js eller ljudet och testas i Node.
- Alla värden som är tänkta att justeras finns i `config.js`, med tider i sekunder och avstånd i meter.

## En bild i taget

`main.js` driver allt i `tick()`:

1. `track()` läser av kameran. `reader.js` gör om kroppspunkterna till hopp, duckning och fil.
2. `step(dt)` i `game.js` räknar framåt i små steg utan att rita: fart, hinder, scen, figur, omdöme och poäng.
3. `show(dt)` ställer allt på plats, en gång per bild.
4. Effekter, djurliv, följeslagare, HUD, bakgrundsljud och kamera uppdateras.
5. `draw(dt)` i `grafik/ritare.js` ritar.

Reglerna och skärmen pratar med varandra genom `on` i `spel/lage.js`. Spelet anropar till exempel `on.heart()`, och `ui/hud.js` bestämmer hur det syns.

## Var saker finns

| Mapp eller fil | Innehåll |
|---|---|
| `game.js`, `spel/` | Rundans gång, läget just nu och hindren |
| `rules.js` | Svårighetskurvan, vilka hinder som kommer, jakten, bonusbanan, vägskälen och vad som händer på varje nivå |
| `svarighet.js` | Spelarens egen svårighet i Fjälltoppen: kurvan under rundan och vad den lär sig av den |
| `api.js`, `recorder.js` | Det som sparas och loggas. Den statiska versionen har egna varianter i `statisk/`. |
| `tracker.js`, `reader.js`, `recorder.js` | Kameran, rörelsetolkningen och loggen |
| `kroppstrad.js`, `kropp.js` | MediaPipe i en egen tråd, så att spelet kan rita medan kamerabilden tolkas. Går tråden inte att starta sköter sidan det själv. |
| `sparval.js` | Provar grafikkortet mot processorn på spelaren framför kameran och väljer det som är snabbast utan att bilden hackar. Ser den ena ingen provas båda igen nästa gång kameran startas, högst tre gånger. Här bestäms också hur ofta spelet ritar (`Pace`) |
| `scener/` | Det som tar över banan en stund: boss, jakt, bonusbana och vägskäl |
| `egna/` | Världarnas egna banor: Slalombacken, Lianerna, Geléhoppet, 2D-läget, Taktbanan, Skateparken och Kyrkogården |
| `bradan/` | Skateboarden: reglerna för ramper, räcken och manual, brädan och hur figuren står på den |
| `boss/` | Bossarnas regler, anfall, former och personligheter |
| `gavor/` | Frågebubblorna: jätten, magneten, skölden, hjärtat och den hemliga porten |
| `traning/` | Träningen för vuxna: ett eget läge vid sidan av rundorna. Filerna beskrivs i `TRANING.md`. |
| `butik/` | Mynten och butiken: `regler.js` vet vad en runda ger och om ett köp går, `former.js` och `klader.js` hur sakerna ser ut. Panelen ligger i `ui/butik.js` |
| `fordon.js` | Färdmedlens former, både de vanliga och de köpta |
| `portal.js` | Portarna i vägskälen |
| `liv/` | Allt som bara är till för ögat och örat: djur, skådespel, väder som drar förbi och bakgrundsljud |
| `vinter.js`, `djungel.js`, `godis.js`, `tvspel.js`, `musik.js`, `skate.js`, `halloween.js` | De sju världarna: hinder, landmärken och växter |
| `gastar.js` | Halloweenvärldens figurer: skelett, zombier, spöken, vampyrer, spindlar, gravstenar och pumpor. De används av världen, bossen, jägarna, banan och samlingen |
| `diken.js`, `fallande.js` | Dikena man hoppar över och den som bor där, och sakerna som faller från himlen. En uppsättning för varje värld. |
| `world.js`, `teman.js`, `himmel.js`, `mark.js`, `bana.js` | Banan, byte av värld, de 24 temana, himlarna och marken |
| `former.js`, `grafik/bygg.js` | Grundformerna, och hur de slås ihop till en modell med färg, skuggor och blankhet i varje hörn |
| `grafik/` | Ytor, bildkedja, himmel, väder, vatten, partiklar, kvalitet och fotostudion |
| `karaktar.js`, `ansikte.js`, `rorelser.js`, `avatar.js`, `tyg.js` | Figurerna: utseende, min, hållningar, rörelser och tyg |
| `kamera.js`, `grafik/tagning.js` | Kameraregin. Varje läge är en tagning som beskrivs från figuren. Kameran svänger runt på den sida där vägen är bred, och håller sig innanför vägkanten. |
| `effekter.js`, `spar.js`, `krafter.js`, `samling.js` | Skärvor, damm, spår, superkrafter, färdmedel, fynd och följeslagare |
| `forbered.js` | Bygger det som annars hade byggts mitt i spelet |
| `ui/` | Menyer, spelare, kalibrering, runda, HUD, resultat och tangentbord |

## Två versioner av samma spel

`npm start` kör spelet med servern i `server/`. `npm run static` gör en version utan server i `dist/`: `scripts/statisk.mjs` kopierar `public/`, byter ut `js/api.js` och `js/recorder.js` mot filerna med samma namn i `statisk/` och tar bort föräldrasidan. Resten av koden vet inte vilken version den är.

- Notisen om en ny version ligger i `ui/uppdatering.js`. Servern svarar på `api/health`, och den statiska versionen läser `version.json` som bygget skriver. Notisen jämför versionsnumret, så det måste höjas vid varje publicering.
- Kanterna som kamerahål och systemets streck tar finns i `--kv`, `--kh`, `--ku` och `--kn` i `spel.css`. `--vw`, `--vh` och `--dvh` är redan minskade med dem. Använd dem i stället för `vw` och `vh`, så hamnar inget under kanten. Appens ikoner ritas från `ikon.svg` med `scripts/ikoner.mjs`.
- En ny sak som sparas läggs till både i `server/db.js` och i `statisk/api.js`. `test/statisk.test.js` skickar samma anrop till båda och jämför svaren.
- Alla sökvägar är relativa, eftersom GitHub Pages lägger spelet i en undermapp.
- `js` och `css` får ett nytt mappnamn i `dist/` när innehållet ändras, så att webbläsaren aldrig blandar gamla och nya filer.
- Servern skickar skyddet i `server/csp.js` som ett huvud, och bygget lägger det i sidan. Tråden för kroppsspårningen omfattas inte av det som står i sidan, så håll `@mediapipe/tasks-vision` låst till versionen utan användningsdata.

## Mynten

- `butik/regler.js` används av spelet, `server/db.js` och `statisk/api.js`. Webbläsaren berättar vad som hände i rundan, och servern räknar mynten när rundan sparas. Saldot skickas aldrig från webbläsaren.
- Varje runda och pass betalas en gång per nummer, så en runda som skickas om från kön ger inget extra.
- Köp går till `POST /api/butik/:id`. Priset kontrolleras och mynten dras i samma steg.
- En ny vara läggs till i `varor` i `config.js`, med en form i `butik/klader.js` eller `fordon.js` och en bild i `THINGS` i `ui/butik.js`. `plats` säger var den sitter: hattar står i `HATS` och ryggar i `PACKS` i `karaktar.js`, spår i `TRAILS` i `spar.js`, danser i `rorelser.js`, åkdon i `RIDES` i `avatar.js` och djurens saker i `THINGS` i `samling.js`. Ett nytt djur i `samling.js` behöver platser för hatt, glasögon och halsduk.

## Nivå och svårighet

Nivån är tiden: en ny var 30:e sekund, lika för alla. Den styr himlar, bossar, händelser och när nya sorters hinder dyker upp. Svårigheten (`hard`) är en egen skala för fart, avstånd, signaltid, kombinationer och hur lätt man får tillbaka hjärtan. Fråga alltid efter den med `difficulty()` i `spel/lage.js`. Ramperna i `CONFIG.climb` översätter den till värden, med en gräns åt varje håll.

## Scener

Bossen, jakten, bonusbanan, vägskälet och de egna banorna är scener. Spelet känner bara till gränssnittet i `scener/scen.js`: om vanliga hinder får komma, vad signalen visar, hur kameran står, när det är slut och vilken scen som tar vid. En ny scen är en ny klass i en egen fil och en rad i `scener/scener.js`. Reglerna för scenen ärver från `Stages` i `rules.js`, som håller reda på vilket läge den är i.

Går något sönder i en scen avslutas den och löpningen fortsätter (`dropScene`). Felet skrivs i konsolen, så webbtesterna hittar det.

En egen bana ärver från `OwnTrack` i `egna/bana.js`. Reglerna är en lista med moment i `egna/regler.js`, med en tid och en rörelse var. Loggen, medaljen, signalerna och poängen följer med.

## Träningen

Träningen är ett läge i gränssnittet (`ui.mode` är `pass`), inte en scen i en runda. `main.js` anropar `traning.tick()` från `traning/lage.js`, som inte har några egna beroenden, och resten kopplar in sig där. Världen, figuren och kameran är spelets egna.

- `PoseReader` används bara vid kalibreringen. Den flyttar sitt normalläge när någon är låg länge, så träningen mäter mot ett eget i `traning/matt.js`.
- Hållningarna i `traning/hallningar.js` skrivs som de syns på skärmen: H är höger i bild. Bara `led()` vet att det är figurens vänstra sida.
- `game.lugnt` stänger av oväder och fyrverkerier.

## Rörelser som får användas

Kameran ger hopp, duckning, tre filer, en uppsträckt hand och löpning på stället. I skateboardvärlden läses också två till: att stå på ett ben (`OneLeg` i `reader.js`) och att luta överkroppen (`reader.lean`). Lutningen räknas som axlarnas läge i förhållande till höfterna, så ett kliv åt sidan ger ingen lutning. På ett räcke är filen låst, och då räknas ett kliv åt sidan också som att luta sig. Superkrafternas rörelser, armarna rakt ut och händerna på huvudet, läses bara av när kraften är laddad och ingen scen pågår. En ny mekanik ska bygga på det som finns och aldrig gå att förväxla med något annat som kan göras samtidigt.

## Grafiken

- **En modell är ett ritanrop.** `build()` slår ihop alla delar och bakar in skuggning. Många likadana saker läggs i en `InstancedMesh` med `scatter()` eller `many()`.
- **Kopior har egna material.** `scatter()` och `many()` sköter det, och ger alla kopior en färg. Delar kopior och vanliga modeller material måste three.js leta upp rätt program på nytt varje gång det växlar, flera gånger per bild.
- **Alla ytor kommer från `makeMatte()`** i `grafik/yta.js`. Där finns skuggkanten, blänket, glittret, vinden och vägens krökning. En egen shader måste ha med `BEND`, annars ligger den fel mot marken.
- **Glöd är en mask, inte en ljusstyrka.** Bildens fjärde kanal säger hur mycket varje punkt glöder. Därför lyser lyktor och neon men aldrig snön.
- **Hela bilden ändras på ett ställe,** `bild.look` i `grafik/bild.js`: färgton per tema, värmedaller, fartlinjer, frost, rutor och mörker.
- **Partiklar** skrivs en gång och räknas sedan av grafikkortet, i två ritanrop oavsett antal. Använd `spray()`.
- **Kvaliteten anpassar sig.** `grafik/kvalitet.js` sänker upplösning, skuggor och glöd när datorn inte hinner med, och höjer bara igen i menyn. Spelet startar på lägsta nivån när det saknas ett riktigt grafikkort.
- **Rörelserna går före bilden.** Är spårningen för långsam fast bilden är på lägsta nivån ritar spelet 30 bilder i sekunden, och sedan 20. Det första steget gäller så länge spårningen är långsam, och det andra blir kvar bara om spårningen blir minst 15 procent snabbare. Reglerna räknas lika ofta som förut. Loggen visar i `ritning` vad som provades och i `drawFps` hur många bilder som ritades.
- **Långsam spårning har egna regler.** Går det mer än `pose.SLOW` sekunder mellan kamerabilderna räcker en bild för en duckning, och ett kliv ut från mitten förutses. Loggen räknar förutsedda kliv i `earlySteps` och de som togs tillbaka i `falseSteps`. Blir de många, höj `STEP_SPEED`.
- **Normalläget tål feltolkade bilder.** Är kroppen kortare än `calibration.MIN_BODY` flyttas inte normalläget, varken i 3-2-1 eller mitt i rundan. Annars krymper kroppslängden, och då känns inga rörelser igen.
- **Någon ställer sig framför.** Då flyttas normalläget till den personen. Det gamla ligger kvar i `reader.before` i `pose.MEMO` sekunder och gäller direkt när spelaren syns där igen. Rygglängden skiljer det från en duckning. Loggen räknar i `tillbaka`.
- **Barnet tröttnar.** `Still` i `rules.js` märker när spelaren missar flera gånger utan att röra sig. Då får hen tillbaka hjärtana, och spelet pausar med "Är du kvar?", så att svårigheten inte sänks. Loggen räknar i `kvar`. Nya sorters missar ska gå genom `stillMissing()` i `spel/lage.js`.
- **Sektioner långt bort ritas med grövre former** (`detailOf`), och omgivningen är fem sektioner som flyttas fram i stället för att byggas nya.

## Minne och hack

- Inget skapas per bild i onödan. Hinder, stjärnor, partiklar och skärvor återanvänds ur förråd.
- Det tunga byggs en gång och sparas. `forbered.js` gör det i menyn när datorn har tid över, och låter grafikkortet rita varje sak en gång på en pytteliten yta. Första gången en ny sorts yta ritas måste den nämligen översättas till kortets eget språk, och då hackar bilden. En ny scen eller effekt som bygger något stort ska ha en `warm`-funktion och en rad där.
- Grafikkortet kan släppa taget, till exempel när datorn har sovit. Då pausar rundan, och three.js bygger upp allt igen. Lägg därför aldrig något som bara finns på grafikkortet och inte kan räknas fram på nytt.

## Trygghet för barnen

- Inget stort på skärmen får blinka fler än tre gånger i sekunden. Portarnas ljussken är en enda mjuk toning och visas inte alls när datorn är inställd på mindre rörelse.
- Signaler ska gå att läsa från två meter och visas i god tid. Marginalerna finns i `cue` och `hit` i `config.js`.
- Ingen kan förlora i en bonusbana, en egen bana eller ett vägskäl. Kyrkogården får ta ett hjärta, för en öppen grav som inte gör något känns konstig, men högst ett per besök och aldrig det sista. I en jakt förlorar man ett hjärta bara om man står still.

## Lägga till något nytt

| Vad | Hur |
|---|---|
| Ett hinder | En rad i världens `kinds`: `type` (low, high eller block), `geo` och eventuellt `move`, `roll` eller `flat`. `alive: true` på ett hinder med ansikte gör att det andas och tittar på spelaren. Rör sig delarna var för sig behövs `make` och `live`, som i `diken.js`. |
| En sak i frågebubblan | Ett namn med vikt i `CONFIG.gifts.share`, en rad i `START` och `possible` i `gavor/gavor.js`, och en text i `ui/hud.js` |
| Ett skådespel | En fil i `liv/` med `{ time, make() }` och en rad i `SHOWS` i `liv/liv.js` |
| Ett bossanfall | En rad i `ATTACKS` i `boss/regler.js` och en form i `boss/anfall.js` |
| En värld | En fil som de andra världarna, en rad i `ENV` i `world.js`, fyra teman i `teman.js` och en rad i `CONFIG.miljo`. Sedan behövs också kläder, boss, jägare, egen bana, dike, fallande saker, flock och skådespel. |

Efter ändringar i en världs utseende: `node scripts/varldsbilder.mjs vinter` gör om bilden i menyn. Det kräver Playwright.

## Tester

- `npm test` kör reglerna, rörelsetolkningen och servern på några sekunder.
- `test/webb/` spelar hela spelet i en webbläsare, med en påhittad spelare vars kroppspunkter går genom samma kedja som kamerans. Alla webbtester kontrollerar att inget anrop går ut från datorn och att konsolen är tyst.
- `skutt` i webbläsarens konsol ger läget just nu, till exempel `skutt.reader.rise`. Med `skutt.loop.held = true` går det att stega fram med `skutt.loop.tick(1 / 60)`.
