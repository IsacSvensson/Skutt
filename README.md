# Snöspurten

Ett rörelsespel i 3D för hemmabruk. Barnen hoppar, duckar och kliver i sidled framför webbkameran, och figuren på banan gör likadant.

- **Fjälltoppen:** tre hjärtan och en ny, svårare nivå var 30:e sekund. Tio klarade hinder i rad ger ett hjärta tillbaka.
- **Bossar:** var femte nivå i Fjälltoppen kommer en boss, om det är valt i menyn.
- **Jakter:** redan på nivå 2 kommer något bakifrån, till exempel en lavin eller en dinosaurie. Spring på stället för att komma undan.
- **Bonusbanor:** inga hinder, bara stjärnor, skatter, godis eller mynt att samla med kliv, hopp och uppsträckta händer.
- **Fem miljöer:** vinter, djungel med tempelruiner och lianer, en godisvärld med pepparkakshus och chokladfall, en TV-spelsvärld med klossar, dinosaurier, vulkaner och jättelika tv-apparater, eller en mörk musikvärld med brittisk indierock. Väljs i menyn. Reglerna och topplistorna är gemensamma.
- **Stjärnor och superkrafter:** stjärnorna laddar superkraften, som startas med en rörelse.
- **Tidsrunda:** jämnt tempo i 60, 90 eller 180 sekunder. Ingen kan förlora.
- Varje barn har en egen spelare med färger, topplisteplaceringar och gränser som passar just dess hopp.
- Föräldrasidan på `/foralder` visar statistik och låter dig ändra gränserna.

Kamerabilden tolkas i webbläsaren på datorn ni spelar på. Bilder skickas eller sparas aldrig. Servern sparar smeknamn, poäng och mätvärden om rörelserna.

## Installera på Docker-VM:en

VM:en räcker som den är (2 kärnor, 2 GB). Kroppsspårning och grafik körs på datorn ni spelar på. Containern använde cirka 20 MB minne i test och är begränsad till 256 MB. Bygget behöver internet, men sedan klarar sig spelet utan.

**1. Kopiera koden.** På laptopen, i en klon av repot:

```powershell
git fetch origin
git archive --format=zip -o snospurten.zip origin/main
scp snospurten.zip isac@192.168.50.12:/tmp/
```

**2. Packa upp och ställ in.** På VM:en:

```bash
sudo install -d -o isac -g isac /opt/apps/snospurten
cd /opt/apps/snospurten
unzip -o /tmp/snospurten.zip
mkdir -p data                        # måste ägas av uid 1000
cp -n .env.example .env && chmod 600 .env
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
scp isac@192.168.50.12:/opt/apps/snospurten/secrets/ca/snospurten-rot.crt .
Import-Certificate -FilePath .\snospurten-rot.crt -CertStoreLocation Cert:\CurrentUser\Root
```

Svara Ja på frågan och starta om webbläsaren. Certifikatet gäller bara för namnet och IP-adressen i `.env`, så det kan inte användas för andra webbplatser.

**5. Spela.** Öppna <https://192.168.50.12> eller, om namnet går att slå upp hemma, <https://docker.home.arpa>.

Spelet har ingen inloggning. Alla i hemnätet kan spela, öppna föräldrasidan och ta bort spelare. Öppna det därför inte mot internet.

## Drift

| Vad | Hur |
|---|---|
| Uppdatera | Steg 1, `unzip -o` och `docker compose up -d --build`. `data/`, `secrets/` och `.env` ligger inte i zipfilen och lämnas orörda. |
| Loggar | `docker compose logs -f` |
| Övervakning | Lägg checkens adress i `HC_PING_URL`. Period 5 minuter, grace 10 minuter. Den larmar även om databaskopian misslyckas eller certifikatet snart går ut. |
| Säkerhetskopia | En databaskopia per dag i `data/backup/`, de sju senaste sparas. Mappen följer med i Proxmox-backupen. |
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
| Jättesnöboll | Spring på stället, eller trumma med händerna i midjehöjd, i ett par sekunder | En snöboll krossar hindren i minst 5 sekunder. I djungeln är det en stenbumling, i godisvärlden en karamell, i TV-spelsvärlden en meteor och i musikvärlden en diskokula. Små lyft räcker, även om bara ena benet syns. |
| Färdmedel | Händerna på huvudet i cirka en halv sekund, som en hjälm | Skateboard, hoverboard, kickbike, cykel eller inlines. Farten ökar hela tiden tills man kör in i ett hinder. Då försvinner färdmedlet i stället för ett hjärta, och farten går tillbaka till den vanliga. |

När superkraften är redo är banan fri i några sekunder, så att barnet hinner göra rörelsen. Det upprepas var tolfte sekund tills kraften används.

**Hinder.** Låga hinder hoppar man över, höga duckar man under och blockader kliver man förbi. Några hinder glider mellan filerna eller skjuter upp ur marken, men de är alltid på plats när signalen visas. Andra faller från himlen: en skugga med röd ring visar filen i god tid, och saken landar en bra bit framför figuren. I Fjälltoppen kommer hindren lite i taget: rullande hinder och tunnlar från nivå 2, fallande från nivå 3, diken och glidande från nivå 4, uppskjutande från nivå 5 och två fallande samtidigt från nivå 6. Nivåerna ändras i `intro` i `config.js`. Tidsrundan har alla hinder direkt. Från nivå 2 kommer tunnlar där man ska hålla sig nere i knappt en sekund. Från nivå 5 kommer dubbelhinder: kliv till den fria filen och hoppa eller ducka där.

**Samlingen.** I varje värld finns fem saker att hitta, 25 totalt. De ligger då och då i en fil, med en gul ljuspelare och en pil som visar vägen. Missar man en kommer den tillbaka. Den som har hittat alla fem i en värld får världens följeslagare: räven, apan, enhörningen, dinosaurien eller punkigelkotten. Den springer bredvid och hjälper inte till med hindren. Under **Samlingen** i menyn ser man vad som är hittat och väljer vem som ska följa med. Allt sparas per spelare på servern, men inte för gäster.

**Bossar.** Frostjätten, Gorillakungen, Geléjätten, Vulkanosaurien eller Rockjätten kommer på nivå 5, 10, 15 och så vidare. Bossen kastar något hinder, gör sitt eget anfall och blir sedan trött i fem sekunder. Då springer man på stället eller trummar med händerna, och varje rörelse är ett kast mot bossen. Nivåns klocka står still under kampen. En besegrad boss ger poäng, ett hjärta om något saknas och en laddad superkraft. Efter fem omgångar springer bossen sin väg, så alla kommer vidare. Pågår en superkraft eller ett färdmedel väntar bossen tills det är slut. Kryssa ur *Bossar* i menyn för att spela utan.

| Boss | Eget anfall | Vad man gör |
|---|---|---|
| Gorillakungen | Slår i marken så att jordvågor rullar fram | Hoppar i takt |
| Frostjätten | Fryser två filer åt gången | Kliver ett steg i taget, som i slalom |
| Geléjätten | Skickar studsande geléklot | Hoppar och duckar varannan gång |
| Vulkanosaurien | Får utbrott så att meteorer regnar | Kliver bort från skuggan |
| Rockjätten | Trummar ett riff med ljudvågor | Gör samma tre rörelser om och om igen |

När bossen har en stapel kvar börjar finalen. Då kommer bara det egna anfallet, och det är längre. Det sista kastet är världens stora boll. Takten blir lite högre för varje ny boss i samma runda. Den ställs in under `bossMoves` i `public/js/config.js`.

**Slumpad ordning.** Mellan bossarna kommer jakter och bonusbanor i slumpad ordning. Den första kommer alltid på nivå 2, samma sak kommer aldrig tre gånger i rad och ibland är en nivå utan händelse. Nivåns klocka står still under tiden.

**Bonusbanor.** Stjärnregnet, Skattkammaren, Godisregnet, Myntregnet eller Notregnet pågår i ungefär 15 sekunder. Signalen visar om man ska kliva, hoppa eller sträcka upp en hand. På slutet kommer en skatt som alla får, med ett hjärta om något saknas. Den som tar mer än hälften får en laddad superkraft. Kryssa ur *Bonus* i menyn för att spela utan.

**Jakter.** I en jakt vänder sig kameran och visar vad som kommer bakifrån. Banan är fri i 14 sekunder, och man springer på stället eller trummar med händerna för att öka försprånget. Första gången räcker ungefär en rörelse i sekunden. Den som kommer undan lätt får en snabbare jägare nästa gång, och den som inte hinner undan får en långsammare. Det sparas för varje spelare på datorn. Den som kommer undan får 50 poäng och ett hjärta om något saknas. Ingen kan förlora, och nivåns klocka står still. Jägarna turas om och kommer vid olika tidpunkter: lavinen och jättesnöbollen i vintern, jättestenen och dinosaurien i djungeln, karamellfloden och jättekaramellen i godisvärlden, dinosaurien och tornadon i TV-spelsvärlden samt turnébussen och jättetrumman i musikvärlden. Kryssa ur *Jakter* i menyn för att spela utan.

**Musikvärlden.** Här samlar man noter i stället för stjärnor. Världen är en engelsk stad på kvällen, i regn, dis och scenljus, med radhus, skivaffär, lerig festival, replokal och arena. Högtalare och publik rör sig i takt. Skyltar, instrument och figurer är egna, och inga riktiga band finns med.

**Turas om.** Välj flera spelare i menyn. Efter varje runda håller nästa barn upp händerna, och kameran ställs in på nytt av sig själv.

**Ljud.** Varje rörelse har ett eget ljud. Finns en svensk röst installerad på datorn läses rörelserna också upp. Röster som skickar text till internet används inte.

Tangenter: pilar eller WASD, mellanslag hoppar, 1–3 startar superkrafterna, vilken rörelsetangent som helst kastar på en trött boss eller springer i jakten, Esc pausar, C kalibrerar om och M styr ljudet. Rundor utan kamera sparas men räknas inte på topplistan.

| Problem | Prova |
|---|---|
| Kameran släpps inte fram | Adressen ska börja med `https://` och sidan ska inte visa någon certifikatvarning. Se steg 4. |
| Barnet går för nära skärmen | Spelet följer med och säger "Backa lite!". En tejpbit eller matta på golvet hjälper. |
| Hopp missas | Föräldrasidan visar om de är för små eller för sena. Sänk gränsen eller gör om övningen. |
| Spelet reagerar sent | Mer ljus i rummet, och stäng andra tunga program. Bilder per sekund syns under kamerabilden. |
| "Kliv in i bild" | Backa, eller vinkla kameran så att hela överkroppen syns. |

## Förbättra spelet med loggen

Föräldrasidan har en knapp som laddar ned loggen: varje runda, varje hinder och hur kroppen rörde sig runt missarna. För varje försök att starta en superkraft sparas också hur mycket ben och händer rörde sig och om de syntes i bild. Smeknamn och bilder är inte med. Lägg inte filen i git.

## Utveckling

Planerade idéer står i `TODO.md`.

Kräver Node 24.

```bash
npm ci && npm run vendor             # hämtar bibliotek och posemodell till public/vendor
npm start                            # http://localhost:8080, kameran fungerar på localhost
npm test                             # regler, rörelsetolkning och server
node test/webb/fjall.mjs             # hela spelet i webbläsare, kräver Playwright
node test/webb/ovrigt.mjs
node test/webb/kraft.mjs
node test/webb/fard.mjs
node test/webb/djungel.mjs
node test/webb/godis.mjs
node test/webb/spel.mjs
node test/webb/musik.mjs
node test/webb/nara.mjs
node test/webb/kamera.mjs
node test/webb/boss.mjs               # MILJO=djungel, godis eller spel byter miljö
node test/webb/hinder.mjs
node test/webb/fall.mjs
node test/webb/nytt.mjs
node test/webb/samling.mjs
node test/webb/bonus.mjs              # MILJO= byter miljö
node test/webb/jakt.mjs               # MILJO= och JAGARE=dino, tornado med flera
```

| Fil | Innehåll |
|---|---|
| `public/js/config.js` | Alla värden som är tänkta att justeras |
| `public/js/reader.js` | Rörelsetolkning, kalibrering och övning |
| `public/js/rules.js`, `game.js` | Svårighetskurva, hinder, bosskampens gång, poäng och hjärtan |
| `public/js/boss.js`, `bossar.js` | Hur bossarna rör sig och ser ut |
| `public/js/bonus.js` | Hur bonusbanorna ser ut |
| `public/js/jakt.js` | Jägarna: hur de byggs och rör sig |
| `public/js/recorder.js` | Loggen per hinder |
| `public/js/vinter.js`, `djungel.js`, `godis.js`, `tvspel.js`, `musik.js` | De fem miljöerna: hinder, landmärken, djur och växter |
| `public/js/fallande.js` | Sakerna som faller från himlen, två per värld |
| `public/js/bossdrag.js` | Hindren i bossarnas egna anfall |
| `public/js/samling.js` | De 25 sakerna, följeslagarna och deras bilder i menyn |
| `public/js/former.js` | Mjuka grundformer som miljöerna och figurerna byggs av |
| `public/js/mark.js`, `bana.js`, `himmel.js` | Terrängen, banans yta och himlarna |
| `public/js/karaktar.js`, `avatar.js` | Figurerna: utseende, ansiktsuttryck och porträtt, samt hur de rör sig |
| `public/js/effekter.js` | Norrsken, fåglar, rök, moln, skärvor och pilarna på marken |
| `public/js/world.js`, `krafter.js` | 3D-världen, stjärnor, superkrafter och färdmedel |
| `server/` | Webbserver, API och SQLite |

`@mediapipe/tasks-vision` är låst till 0.10.35, eftersom version 1.0 och senare skickar användningsdata till Google.
