# Skutt

Ett rörelsespel i 3D för hemmabruk. Barnen hoppar, duckar och kliver i sidled framför webbkameran, och figuren på banan gör likadant.

- **Fjälltoppen:** tre hjärtan och en ny nivå var 30:e sekund. Flera klarade hinder i rad ger ett hjärta tillbaka.
- **Lagom svårt för alla:** svårigheten i Fjälltoppen ställs in efter varje spelares tidigare rundor, så att hjärtana räcker ungefär 15 minuter för både små barn och vuxna.
- **Sju världar som spelas på var sitt sätt:** vinter, djungel, godis, TV-spel, musik, skateboard och halloween. Var och en har en egen bana med egna rörelser, en egen boss, egna hinder, eget väder och egna djur.
- **Bossar:** var femte nivå i Fjälltoppen kommer världens boss, med egna anfall och en final.
- **Jakter:** något kommer bakifrån, till exempel en lavin eller en dinosaurie. Spring på stället för att komma undan.
- **Bonusbanor:** inga hinder, bara stjärnor, skatter, godis eller mynt att samla med kliv, hopp och uppsträckta händer.
- **Vägskäl och frågebubblor:** välj själv vad som ska hända genom att kliva till en av två portar, och ta bubblorna för att se vad som finns i dem.
- **Stjärnor och superkrafter:** stjärnorna laddar superkraften, som startas med en rörelse.
- **Tidsrunda:** jämnt tempo i 60, 90 eller 180 sekunder. Ingen kan förlora.
- Varje barn har en egen spelare med färger, topplisteplaceringar och gränser som passar just dess hopp.
- Föräldrasidan på `/foralder` visar statistik och låter dig ändra gränserna.

Kamerabilden tolkas i webbläsaren på datorn ni spelar på. Bilder skickas eller sparas aldrig.

Till och med version 4.1 hette spelet Snöspurten. På hemservern heter mappen, databasen och certifikatet så fortfarande, så att en uppdatering inte rör det ni har sparat.

Spelet kan köras på två sätt:

| | GitHub Pages | Egen server hemma |
|---|---|---|
| Kräver | inget, bara en webbläsare | en dator med Docker och ett eget certifikat |
| Spelare, svårighet, medaljer och topplista | sparas i webbläsaren, en uppsättning per dator | sparas på servern och delas av alla datorer hemma |
| Logg och föräldrasida | finns inte | varje hinder loggas, statistik på `/foralder` |

## GitHub Pages

Varje ändring i `main` testas, byggs och publiceras av `.github/workflows/pages.yml`. Första gången: välj **GitHub Actions** under *Settings → Pages → Source* i repot. Spelet ligger på **https://isacsvensson.github.io/Skutt/**. Skriv stort S, med litet s hittas inte sidan.

- Allt ni sparar ligger i webbläsaren på den dator ni spelar på. Det försvinner om ni rensar webbplatsdata, och följer inte med till en annan dator eller webbläsare.
- Adressen är öppen för alla, men ingen annan kan se era spelare eller poäng.
- En spelare tas bort i omklädningsrummet, längst ned under *Ändra figur*.

Bygg själv med `npm ci && npm run vendor && npm run static`. Mappen `dist/` går att lägga på vilken webbplats med HTTPS som helst.

## Skutt som app

Spelet går att lägga på hemskärmen. Då får det en egen ikon och öppnas i helskärm, utan adressfält.

- **Android och dator:** öppna spelet i Chrome och välj *Installera app* eller *Lägg till på startskärmen* i menyn.
- **iPhone och iPad:** öppna spelet i Safari, tryck på dela-knappen och välj *Lägg till på hemskärmen*. Versionen på GitHub Pages sparar i webbläsaren, och på iPhone och iPad har appen en egen lagring. Spelare som ni har skapat i Safari syns därför inte i appen. Med en egen server delas de som vanligt.

När en ny version har publicerats står det i menyn, med en knapp som laddar den. Det syns aldrig under en runda eller ett träningspass, och inget laddas om av sig självt. Appen behöver nät för att starta.

## Egen server: installera med Docker

En liten dator eller virtuell maskin räcker (2 kärnor, 2 GB). Kroppsspårning och grafik körs på datorn ni spelar på. Containern använde cirka 20 MB minne i test och är begränsad till 256 MB. Bygget behöver internet, men sedan klarar sig spelet utan.

Byt `<användare>` och `<serverns-ip>` mot era egna i kommandona nedan.

**1. Kopiera koden.** På er egen dator, i en klon av repot:

```powershell
git fetch origin
git archive --format=zip -o snospurten.zip origin/main
scp snospurten.zip "<användare>@<serverns-ip>:/tmp/"
```

**2. Packa upp och ställ in.** På servern:

```bash
sudo install -d -o "$USER" -g "$(id -gn)" /opt/snospurten
cd /opt/snospurten
unzip -o /tmp/snospurten.zip
mkdir -p data                        # måste ägas av uid 1000
cp -n .env.example .env && chmod 600 .env
nano .env                            # fyll i serverns namn och IP-adress
sudo ss -ltnp '( sport = :443 or sport = :80 )'
```

Visar sista kommandot att något redan lyssnar, byt `HTTPS_PORT` och `HTTP_PORT` i `.env`, till exempel till 8443 och 8080.

**3. Skapa certifikatet och starta.**

```bash
bash skapa-certifikat.sh
docker compose up -d --build
docker compose ps                    # ska visa "healthy" efter en halv minut
```

**4. Installera rotcertifikatet** en gång på varje dator ni spelar på. Webbläsare släpper bara fram kameran på sidor med betrodd HTTPS. I PowerShell på Windows:

```powershell
scp "<användare>@<serverns-ip>:/opt/snospurten/secrets/ca/snospurten-rot.crt" .
Import-Certificate -FilePath .\snospurten-rot.crt -CertStoreLocation Cert:\CurrentUser\Root
```

Svara Ja på frågan och starta om webbläsaren. Certifikatet gäller bara för namnet och IP-adressen i `.env`, så det kan inte användas för andra webbplatser.

**5. Spela.** Öppna `https://` följt av serverns IP-adress eller, om namnet går att slå upp hemma, namnet i `.env`.

Spelet har ingen inloggning. Alla i hemnätet kan spela, öppna föräldrasidan och ta bort spelare. Öppna det därför inte mot internet.

## Drift

| Vad | Hur |
|---|---|
| Uppdatera | Steg 1, `unzip -o` och `docker compose up -d --build`. `data/`, `secrets/` och `.env` ligger inte i zipfilen och lämnas orörda. |
| Loggar | `docker compose logs -f` |
| Övervakning | Lägg checkens adress i `HC_PING_URL`. Period 5 minuter, grace 10 minuter. Den larmar även om databaskopian misslyckas eller certifikatet snart går ut. |
| Säkerhetskopia | En databaskopia per dag i `data/backup/`, de sju senaste sparas. Kopiera gärna mappen till en annan dator också. |
| Förnya certifikatet | `bash skapa-certifikat.sh` inom 820 dagar. Det nya börjar gälla inom en timme. Datorerna behöver inte göras om. |

Återställa en kopia:

```bash
docker compose down
cp data/backup/snospurten-ÅÅÅÅ-MM-DD.sqlite data/snospurten.sqlite
docker compose up -d
```

**Caddy senare:** ta bort `TLS_CERT` och `TLS_KEY` i `docker-compose.yml`, så svarar spelet med vanlig HTTP på port 8080 i containern. Låt Caddy sköta HTTPS framför.

## Spela

1. Välj spelare, läge och *Starta med kamera*. Godkänn kameran.
2. Ställ dig cirka två meter bort, så att du syns från huvudet till knäna.
3. Tryck på *Jag är redo*, eller håll upp båda händerna över huvudet i en sekund. Stå still i tre sekunder.
4. Första gången kommer en övning med två hopp, en duckning och steg åt sidorna. Den ställer in gränserna.

**Stjärnor.** Små stjärnor tas genom att stå i rätt fil. De stora sitter högt och tas genom att sträcka upp en hand i rätt fil. När mätaren är full visas *Superkraft!* och barnet väljer genom att göra rörelsen:

| Superkraft | Rörelse | Vad händer |
|---|---|---|
| Flyg | Armarna rakt ut i en knapp halv sekund | Figuren flyger över hindren i minst 5 sekunder |
| Jättesnöboll | Spring på stället, eller trumma med händerna i midjehöjd, i ett par sekunder | En snöboll krossar hindren i minst 5 sekunder. I djungeln är det en stenbumling, i godisvärlden en karamell, i TV-spelsvärlden en meteor, i musikvärlden en diskokula, i skateboardvärlden ett jättehjul och i halloweenvärlden en jättepumpa. Små lyft räcker, även om bara ena benet syns. |
| Färdmedel | Händerna på huvudet i cirka en halv sekund, som en hjälm | Skateboard, hoverboard, kickbike, cykel eller inlines. Farten ökar hela tiden tills man kör in i ett hinder. Då försvinner färdmedlet i stället för ett hjärta, och farten går tillbaka till den vanliga. |
| Manual (bara i skateboardvärlden, i stället för färdmedel) | Stå på ett ben | Figuren rullar på bakhjulen och får poäng så länge benet är uppe, i högst 12 sekunder. Banan framför är fri under tiden. |

När superkraften är redo är banan fri i några sekunder, så att barnet hinner göra rörelsen. Det upprepas var tolfte sekund tills kraften används.

**Hinder.** Låga hinder hoppar man över, höga duckar man under och blockader kliver man förbi. Några hinder glider mellan filerna eller skjuter upp ur marken, men de är alltid på plats när signalen visas. Andra faller från himlen: en skugga med röd ring visar filen i god tid, och saken landar en bra bit framför figuren. I Fjälltoppen kommer hindren lite i taget: rullande hinder och tunnlar från nivå 2, fallande från nivå 3, diken och glidande från nivå 4, uppskjutande från nivå 5 och två fallande samtidigt från nivå 6. Nivåerna ändras i `intro` i `config.js`. Tidsrundan har alla hinder direkt. Från nivå 2 kommer tunnlar där man ska hålla sig nere i knappt en sekund. Från nivå 5 kommer dubbelhinder: kliv till den fria filen och hoppa eller ducka där. I varje dike bor någon som hoppar med figuren: en säl, en krokodil, en badanka, en lavaklump, en groda eller en zombie.

**Frågebubblor.** Då och då svävar en gyllene bubbla över en av filerna. Kliv dit, så spricker den:

| I bubblan | Vad händer |
|---|---|
| Jätten | Figuren växer i sex sekunder och trampar sönder allt på vägen. Varje hopp skakar sönder det som är nära. |
| Magneten | Det regnar stjärnor, och alla dras till figuren |
| Skölden | Tar nästa smäll i stället för ett hjärta |
| Hjärtat | Ger tillbaka ett hjärta. Kommer bara när ett saknas. |
| Den hemliga porten | Leder rakt in i en bonusbana |

**Samlingen.** I varje värld finns fem saker att hitta, 35 totalt. De ligger då och då i en fil, med en gul ljuspelare och en pil som visar vägen. Missar man en kommer den tillbaka. Den som har hittat alla fem i en värld får världens följeslagare: räven, apan, enhörningen, dinosaurien, punkigelkotten, flamingon eller den svarta demondinosaurien med horn. Den springer bredvid och hjälper inte till med hindren. Under **Samlingen** i menyn ser man vad som är hittat och väljer vem som ska följa med. Allt sparas per spelare på servern, men inte för gäster.

**Mynt och butik.** Rundor framför kameran ger mynt, och för dem köper man saker i *Butiken* i menyn. Varje spelare har sina egna mynt och börjar med 50. En runda på 15 minuter ska ge ungefär 100. Det är uträknat, inte mätt.

| Vad | Mynt |
|---|---|
| Varje minut i Fjälltoppen eller i ett träningspass | 4 |
| Varje minut i en tidsrunda | 4 × andelen klarade hinder |
| Besegrad boss | 8 |
| Medalj på världens egen bana | guld 5, silver 3, brons 2 |
| Undan i en jakt, eller mer än hälften på en bonusbana | 2 |
| Ny sak i samlingen | 5 |

Resultatet visar en rad för varje sak som gav mynt. Välj *Spara till den* i butiken, så visar resultatet också hur långt det är kvar. Figuren provar allt direkt, även det man inte har råd med.

- **Startkort (40)** gäller en runda i Fjälltoppen: börja på nivå 10, laddad superkraft eller färdmedel från start. De väljs i menyn och betalas när rundan börjar. Den som börjar på nivå 10 har ändå noll poäng och sin egen svårighet, och första bossen kommer på nivå 15. Topplistan och föräldrasidan visar var rundan började.
- **Kläder (150–250):** krona, trollkarlshatt, pirathatt, kattöron, mantel, raketryggsäck, fjärilsvingar, sköldpaddsskal och en glansjacka i tre färger.
- **Spår efter fötterna (120–200):** stjärnor, blommor, eld eller en regnbåge.
- **Segerdanser (150–180):** piruetten, robotdansen och diskodansen. Figuren dansar på resultatskärmen och ibland i menyn.
- **Till följeslagaren (100–150):** halsduk, blomsterkrans, partyhatt, en liten krona och solglasögon. Man behöver ha en följeslagare först.
- **Åkdon (300–450):** eget mönster på skateboarden (fem att välja på), BMX, raketbräda, ett moln och en flygande matta. Åkdonet kommer i stället för ett slumpat när man använder superkraften Färdmedel.
- **Drömsaker (800):** en guldcykel, ett flygande tefat, och en drake eller en robothund som följer med.

Inget kostar riktiga pengar, inget är slumpat och ingenting försvinner. Inget man köper ger fler hjärtan. Gäster kan prova men inte köpa. Priserna ändras i `butik` i `public/js/config.js`.

**Bossar.** Världens boss kommer på nivå 5, 10, 15 och så vidare, och varje boss slåss på sitt eget sätt. Frostjätten fryser filer och fäller istappar. Gorillakungen slår i marken, och man hoppar i takt. Geléjätten skickar små geléer som studsar. Vulkanosaurien sprutar eld och rullar ihop sig. Rockjätten spelar bas, som man hoppar över, och diskant, som man duckar under. Betongtrollet slår upp vågor i asfalten, sprutar färg och kastar jättehjul. Pumpakungen kallar upp händer ur jorden, släpper ut fladdermöss ur munnen och låter kistor falla. Efter varje omgång blir bossen yr i fem sekunder. Då springer man på stället eller trummar med händerna, och varje rörelse är ett kast. Kampen har tre faser som blir svårare. I finalen håller man händerna uppe så att den stora bollen laddas, och ett hopp slungar i väg den. En besegrad boss ger poäng, ett hjärta om något saknas och en laddad superkraft. Efter fem omgångar springer bossen sin väg, så alla kommer vidare. Nivåns klocka står still under kampen. Pågår en superkraft eller ett färdmedel väntar bossen tills det är slut. Kryssa ur *Bossar* i menyn för att spela utan.

**Världens egen bana.** I varje värld finns en bana som bara finns där. Den ger brons (10 poäng), silver (25) eller guld (100, lika mycket som en besegrad boss). Den bästa medaljen följer med spelaren och syns på världens bild i menyn. Kryssa ur *Äventyr* i menyn för att spela utan.

| Värld | Bana | Vad man gör |
|---|---|---|
| Vinter | Slalombacken | Åker skidor genom portarna, duckar under girlangerna och flyger från hoppbacken |
| Djungel | Lianerna | Griper en lian med handen uppe, svingar sig över floden och släpper med ett hopp |
| Godis | Geléhoppet | Studsar av sig själv på geléer i en flod av läsk och styr i luften till nästa |
| TV-spel | 2D-läget | Allt blir ett plattformsspel från sidan, med gropar, monster och frågetecken |
| Musik | Taktbanan | Kliver till plattorna i takt, så att man spelar en låt, och avslutar med ett trumsolo |
| Skateboard | Skateparken | Hoppar från ramper, lutar emot på räcken, gör manual på ett ben och flyger över poolen från jätterampen |
| Halloween | Kyrkogården | Kliver förbi öppna gravar, hoppar över händer och lyfter lyktan med handen för att skrämma bort spöken. Den som går rakt i en grav förlorar ett hjärta, men högst ett per besök och aldrig det sista. Vägen ut går genom gapet på en jätteskalle |

**Slumpad ordning.** Mellan bossarna kommer egna banor, jakter och bonusbanor i slumpad ordning. Den första kommer alltid på nivå 2, samma sak kommer aldrig tre gånger i rad och ibland är en nivå utan händelse. Från nivå 3 blir det ofta ett vägskäl: två portar växer upp, bilder visar vad som väntar bakom dem, och man väljer genom att ställa sig till vänster eller höger. Den som står kvar i mitten får en av dem. Nivåns klocka står still under tiden.

**Bonusbanor.** Stjärnregnet, Skattkammaren, Godisregnet, Myntregnet, Notregnet, Hjulregnet eller Pumparegnet pågår i ungefär 15 sekunder. Signalen visar om man ska kliva, hoppa eller sträcka upp en hand. På slutet kommer en skatt som alla får, med ett hjärta om något saknas. Den som tar mer än hälften får en laddad superkraft. Kryssa ur *Bonus* i menyn för att spela utan.

**Jakter.** I en jakt vänder sig kameran och visar vad som kommer bakifrån. Banan är fri i 14 sekunder, och man springer på stället eller trummar med händerna för att öka försprånget. Första gången räcker ungefär en rörelse i sekunden. Den som kommer undan lätt får en snabbare jägare nästa gång, och den som inte hinner undan får en långsammare. Det sparas för varje spelare på datorn. Den som kommer undan får 50 poäng och ett hjärta om något saknas. Den som står still blir tagen efter ungefär sju sekunder och förlorar ett hjärta, men varje rörelse räddar en. Nivåns klocka står still. Jägarna turas om och kommer vid olika tidpunkter: lavinen och jättesnöbollen i vintern, jättestenen och dinosaurien i djungeln, karamellfloden och jättekaramellen i godisvärlden, dinosaurien och tornadon i TV-spelsvärlden, turnébussen och jättetrumman i musikvärlden, Superbulldoggen och Sopmaskinen i skateboardvärlden samt Jättespindeln och Skelettdinosaurien i halloweenvärlden. Kryssa ur *Jakter* i menyn för att spela utan.

**Livet runt banan.** Djuren hejar när det går bra. Fåglar sitter på vägen och lyfter när någon kommer. Då och då händer något stort bredvid banan: en släde på himlen, en elefantparad, ett godiståg, klossar som bygger en robot eller ett fyrverkeri. Snöstormar, monsunregn och konfetti drar förbi. Inget av det påverkar hindren.

**Musikvärlden.** Här samlar man noter i stället för stjärnor. Världen är en engelsk stad på kvällen, i regn, dis och scenljus, med radhus, skivaffär, lerig festival, replokal och arena. Högtalare och publik rör sig i takt. Skyltar, instrument och figurer är egna, och inga riktiga band finns med.

**Halloweenvärlden.** Den här världen är otäck på riktigt och passar inte den som är mörkrädd. Vägen går genom en kyrkogård i månljus, med zombier som kliver upp ur gravarna, spöken, vampyrer, skelett, jättespindlar och ett slott med ögon som lyser. Ljuden är viskningar, steg som släpar och en varg långt bort. Det finns inget blod och inga vapen. Världen kommer aldrig av sig själv, den måste väljas i menyn.

**Skateboardvärlden.** Här åker figuren skateboard hela banan, vid en strand full av flamingor.

- **Ramper** kastar upp figuren av sig själv. Den som hoppar precis på kanten gör ett trick: kickflip, Indy eller ett helt varv.
- **Räcken** glider man på. Figuren tippar åt ena hållet, och man lutar överkroppen åt det andra. Ramlar man av händer inget farligt.
- **Manual** gör man genom att stå på ett ben när superkraften är redo.
- **Fot fram på bräda** väljs i omklädningsrummet: vänster (regular) eller höger (goofy). Det gäller också skateboard och hoverboard i de andra världarna.

**Svårigheten.** Första rundan i Fjälltoppen letar upp en lagom nivå. Sedan börjar varje runda lätt och når spelarens egen gräns efter ungefär 15 minuter. Tog hjärtana slut tidigare blir nästa runda lättare, och tog de slut senare blir den svårare. När 15 minuter har gått kommer *Slutspurt!*: det blir snabbt svårare och inga nya hjärtan kommer. Räkna med att det skiljer flera minuter mellan rundorna. Speltiden visas i resultatet. Rundor utan kamera påverkar inte svårigheten, och tidsrundan har alltid det tempo ni väljer. Målet och hur fort svårigheten ändras ställs in i `adaptive` i `public/js/config.js`.

**Träning för vuxna.** Under *Träning* i menyn finns pass som inte är en runda: inga hinder, hjärtan eller poäng. Figuren visar rörelserna, speglat, och man gör som den.

- **Promenad** på 10, 20 eller 30 minuter höjer pulsen med steg på stället. **Kraft** på 10 eller 20 minuter är mer ansträngande och ger grundläggande styrka och uthållighet, men är inget komplett styrkeprogram. Den som har ett gummiband kryssar i det inför passet och får då en dragövning med motstånd. **Lugn stund** på 5, 10 eller 15 minuter är mjuk och stillsam.
- **Ställ dig ungefär tre meter bort.** Hela kroppen ska synas, även fötterna och händerna ovanför huvudet.
- **Vägskälen** ändrar passet på vägen: ett steg åt vänster ger lugnare, ett steg åt höger ger mer. Den som står kvar fortsätter som förut.
- **Paus** kommer av sig själv när man går ur bild. Stå still i mitten för att fortsätta, eller välj med knapparna. Man kan alltid hoppa över en rörelse eller avsluta lugnt.
- **Resan** är 30 pass i egen takt, och varje gång finns ett förslag. Alla pass går att välja direkt.
- **Dina pass** sparas per spelare. De syns inte på föräldrasidan, men spelet har ingen inloggning, så den som väljer spelaren kan se dem. Listan går att spara som fil.
- **Hopp** är avstängt från början. Det går att träna utan kamera, men då räknas inga steg.

Planen bakom passen, och vad som inte är provat framför en riktig kamera, står i `TRANING.md`.

**Turas om.** Välj flera spelare i menyn. Efter varje runda håller nästa barn upp händerna, och kameran ställs in på nytt av sig själv.

**Ljud.** Varje rörelse har ett eget ljud. Finns en svensk röst installerad på datorn läses rörelserna också upp. Röster som skickar text till internet används inte.

Tangenter: pilar eller WASD, mellanslag hoppar, 1–3 startar superkrafterna, vilken rörelsetangent som helst kastar på en trött boss eller springer i jakten, Esc pausar, C kalibrerar om och M styr ljudet. Rundor utan kamera sparas men räknas inte på topplistan.

| Problem | Prova |
|---|---|
| Kameran släpps inte fram | Adressen ska börja med `https://` och sidan ska inte visa någon certifikatvarning. Se steg 4. |
| Hopp och kliv registreras sent | Spelet provar första gången om grafikkortet eller processorn följer kroppen snabbast, medan spelaren står framför kameran. Stäng andra program och låt datorn sitta i laddaren. Rensas webbplatsens data provas båda igen. |
| Barnet går för nära skärmen | Spelet följer med, och säger "Backa lite!" om barnet börjar missa. En tejpbit eller matta på golvet hjälper. |
| Hopp missas | Föräldrasidan visar om de är för små eller för sena. Sänk gränsen eller gör om övningen. |
| Spelet reagerar sent | Mer ljus i rummet, och stäng andra tunga program. Bilder per sekund syns under kamerabilden. Under 10 är långsamt. Finns det en snabbare dator hemma, spela på den. |
| "Är du kvar?" | Spelet har pausat för att barnet missade flera hinder utan att röra sig. Hjärtana som gick åt är tillbaka. Håll upp båda händerna för att fortsätta. |
| "Kliv in i bild" | Backa, eller vinkla kameran så att hela överkroppen syns. |

## Förbättra spelet med loggen

Spelar flera barn samtidigt på olika datorer behöver de varsin spelare. Annars blandas rundorna ihop, och svårigheten passar ingen av dem.

Föräldrasidan har en knapp som laddar ned loggen: varje runda, varje hinder och hur kroppen rörde sig runt missarna. För varje försök att starta en superkraft sparas också hur mycket ben och händer rörde sig och om de syntes i bild. Smeknamn och bilder är inte med. Lägg inte filen i git.

## Utveckling

Planerade idéer står i `TODO.md`.

Kräver Node 24.

```bash
npm ci && npm run vendor             # hämtar bibliotek och posemodell till public/vendor
npm start                            # http://localhost:8080, kameran fungerar på localhost
npm test                             # regler, svårighet, rörelsetolkning, server och den statiska versionen
node test/webb/statisk.mjs           # den statiska versionen, som på GitHub Pages
node test/webb/fjall.mjs             # hela spelet i webbläsare, kräver Playwright
node test/webb/mobil.mjs             # stående telefon i tre storlekar
node test/webb/ovrigt.mjs
node test/webb/kraft.mjs
node test/webb/fard.mjs
node test/webb/djungel.mjs
node test/webb/godis.mjs
node test/webb/spel.mjs
node test/webb/musik.mjs
node test/webb/skate.mjs              # ramper, räcken och manual
node test/webb/halloween.mjs          # lyktan mot spökena och demondinosaurien
node test/webb/nara.mjs
node test/webb/kvar.mjs               # barnet tröttnar mitt i rundan
node test/webb/kamera.mjs
node test/webb/sparning.mjs           # kroppsspårningen i en egen tråd, och valet mellan grafikkort och processor
node test/webb/avbrott.mjs            # ur bild mitt i en bana, MILJO= byter värld
node test/webb/boss.mjs               # MILJO= byter värld
node test/webb/hinder.mjs
node test/webb/fall.mjs
node test/webb/nytt.mjs
node test/webb/samling.mjs
node test/webb/mynt.mjs               # mynten i resultatet, sparmålet och startkorten
node test/webb/butik.mjs              # prova, köpa och ta på sig
node test/webb/butikbredd.mjs         # butiken på telefon och dator, och som gäst
node test/webb/app.mjs                # kamerahål och kanter på telefon, och notisen om en ny version
node test/webb/bonus.mjs              # MILJO= byter värld
node test/webb/jakt.mjs               # MILJO= och JAGARE=dino, tornado med flera
node test/webb/egen.mjs               # MILJO= byter värld
node test/webb/pass.mjs               # träningen, från menyn till ett sparat pass
node test/webb/gavor.mjs              # frågebubblorna och vägskälen, MILJO= byter värld
```

Hur koden är uppbyggd, vad som finns var och hur man lägger till något nytt står i `ARKITEKTUR.md`. Alla värden som är tänkta att justeras finns i `public/js/config.js`.

`@mediapipe/tasks-vision` är låst till 0.10.35, eftersom version 1.0 och senare skickar användningsdata till Google.
