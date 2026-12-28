# Överlämning: träningsläget

Till sessionen som planerar och bygger träningsläget för vuxna. Inget av läget är byggt än. Vad det ska vara står i `TODO.md` under *Träningsläge för vuxna*. Här står hur arbetet ska gå till, vad som är oklart och var koden sätter gränser.

Ta bort filen när `TRANING.md` har tagit över.

## Uppdraget

1. **Läs** det här, avsnittet i `TODO.md` och `ARKITEKTUR.md`.
2. **Låt rollerna granska** skissen, en underagent per roll, samtidigt. De läser bara och ändrar inget.
3. **Skriv planen** i `TRANING.md`: rollernas beslut, alla pass minut för minut, texterna och byggstegen. Skriv om *Träningsläge för vuxna* i `TODO.md` till en kort hänvisning dit.
4. **Bygg direkt efter planen,** utan att vänta på godkännande. Visa en kort sammanfattning och fortsätt. Fråga bara om något som inte går att ändra efteråt.

`TODO.md` säger att steg 1 avgör om resten ska byggas. Det gäller inte längre: bygg vidare, men skriv tydligt vad som inte är provat framför en riktig kamera.

## Redan bestämt

- Tre sorters pass: pulshöjande promenad, ansträngande kraftpass och lugn stund. Allt är stående.
- Vägskäl under passet: lugnare, lagom eller mer. Mitten ändrar ingenting.
- En fråga efter passet om hur det kändes. Svaret och vägvalen bygger nästa förslag och sparas i en historik.
- Kraftpass finns med från början. Hopp är avstängt tills man slår på det.
- Ingen förlust, topplista, kaloriräkning eller bedömning av kroppen.
- Barnens lägen och deras svårighet får inte ändras.

## Rollerna

Rollerna är AI-granskningar, inte legitimerad vårdpersonal. Skriv aldrig i spelet eller dokumenten att en PT eller fysioterapeut har godkänt något. Varje roll ska svara med **beslut**, **ändringar i skissen** och **risker**, och säga vad den är osäker på. Fakta om hälsa ska ha en källa som rollen själv har öppnat.

Går rollerna emot varandra gäller den här ordningen: fysioterapeuten om säkerhet, PT:n om passens innehåll, speldesignern om upplevelsen och utvecklaren om hur det byggs.

### Fysioterapeut, med inriktning på bäckenhälsa

Utgå från någon som börjar om efter ett långt uppehåll, till exempel efter en graviditet.

- Är det rimligt med kraftpass från första veckan, och är tabellen i *Från noll* lagom brant?
- Vilka rörelser ska bort, bytas eller komma senare? Gå igenom knäböj, sidoutfall, axelpress, höftfällning och knä mot motsatt hand. Vad gäller vid delade magmuskler?
- Vilka tecken betyder *avbryt nu* och vilka betyder *ta det lugnare och fråga vården*?
- Vad ska krävas innan hopp föreslås, och räcker texten i *Hopp*?
- Skriv färdigt säkerhetstexten och hopptexten, högst 40 ord var.

### PT

- Skriv alla pass minut för minut: promenad 10, 20 och 30 minuter och kraft 10 och 20 minuter, i varje nivå.
- Ge varje rörelse en lättare och en tyngre variant, och en instruktion på högst sex ord.
- Bestäm ordningen, så att samma muskler inte arbetar två gånger i rad.
- Kontrollera tempona 100, 115 och 130 steg i minuten, och tiderna 30/30, 40/20 och 45/15.
- Bestäm trappan i luckorna nedan, och hur Resans 30 pass fördelas.

### Yogalärare

- Skriv den lugna stunden på 5, 10 och 15 minuter: ställningar, antal andetag, övergångar och texter.
- Skriv nedvarvningen som avslutar de andra passen.
- Tonen är inbjudande. Inga löften om vad yogan gör med kroppen.

### Speldesigner

- Vad gör att man vill komma tillbaka, utan skuld, sviter eller tjat?
- Hur visas nästa rörelse så att den går att följa från tre meter? Hur syns vägskälen i tid?
- Räcker variationen i 30 minuter?
- Rita menyn, passet, avstämningen, historiken och Resan i ord, skärm för skärm.

### Utvecklare och testare

- Kontrollera att planen håller mot koden och listan *Fällor i koden*.
- Bestäm filer, dataformat och tester för varje byggsteg.

## Luckor att bestämma i planen

Förslagen är utgångspunkter. Rollerna får ändra dem.

| Lucka | Förslag |
|---|---|
| Vad är *ett steg* tyngre eller lättare? Längd, tempo och Resans tabell är blandade. | En trappa per sort. Promenad: 10 lugnt, 10 lagom, 20 lagom, 20 raskt, 30 lagom, 30 raskt. Kraft: 10 lätt, 10 lagom, 20 lagom, 20 hård. Ett steg är ett trappsteg, och Resan läser från samma trappor. |
| Fem pass per värld, men inte vilka. | Promenad, kraft, promenad, kraft och ett valfritt, där lugn stund föreslås. |
| Ett kraftpass på 10 minuter har bara sex arbetsminuter men sju rörelser och två vägskäl. | Välj fem eller sex rörelser per pass och växla mellan passen. |
| Ett vägskäl tar ungefär 5 sekunder och ska synas i förväg. Vilan i nivån hård är 15 sekunder. | Lägg en längre marsch på 30 sekunder där vägskälen kommer. |
| Sidokliv och sidoutfall flyttar kroppen i sidled, precis som ett vägval. | Läs bara filen när ett vägskäl eller avstämningen är öppen. Annars är figuren kvar i mitten. |
| Mitten betyder *lagom* i avstämningen, även för den som bara står kvar eller går därifrån. | Man ska stå still i filen ungefär två sekunder för att svara. Den som lämnar bilden har hoppat över frågan. |
| Vad är ett uppehåll? | 14 dagar. Då föreslås ett trappsteg lättare. |
| Hur ska yogan låta? | Text och andningsring, och datorns röst bara för namnet på nästa ställning. En inspelad röst kan läggas till senare. Fråga ägaren i slutet, inte före bygget. |

## Fällor i koden

- **Passen sparas inte av sig själva.** `report()` i `ui/runda.js` hoppar över rundor utan hinder. Använd inte tabellen `rounds`, som också matar topplistan och föräldrasidan. Gör en egen tabell, till exempel `passes`, med egna anrop och samma svar i `statisk/api.js`. Då behöver `MODE` i `server/db.js` inte ändras, trots att det står så i `TODO.md`.
- **En runda startar när båda händerna är uppe** (`updateHandsUp` i `ui/kalibrering.js`). Efter ett pass sträcker man sig, så det får inte starta ett nytt.
- **Normalläget flyttas.** `PoseReader` räknar om det när någon är låg i 10 sekunder (`LOST_LOW`), och mellan två rörelser. Styrka och yoga behöver en egen läsare med fast normalläge.
- **Duckgränsen är högst 18 %** av kroppslängden. Det räcker inte för att mäta ett knäböj.
- **`RunMeter` räknar händerna.** Stegräknaren ska bara använda knän och fötter.
- **`Crossing` i `rules.js` har två portar,** och mitten väljer på måfå. Barnens vägskäl ska fungera som förut, så gör en egen klass för tre vägar.
- **Superkrafter, hinder, hjärtan, bossar, frågebubblor och fynd** ska vara av. Armarna rakt ut och händerna på huvudet startar annars krafter.
- **Turordningen** (`nextPlayer`) byter spelare efter en runda. Det ska inte ske här.
- **`three.js` får inte behövas av reglerna,** för då går de inte att testa i Node.
- **`musik.js` och `egna/takt.js`** har trummor och bas i takt. Planera ljudet mot ljudklockan som där, inte mot bilden. Ljudet kan väcka andra i huset, så volym och tyst läge behövs.
- **Säkerhetsskyddet** (`server/csp.js`) tillåter bara filer från den egna adressen. Inga externa ljud, typsnitt eller tjänster.

## Byggordning

Checka in och pusha efter varje steg. Efter varje steg ska spelet gå att spela och alla tester vara gröna.

1. **Mätningen:** stegräknare, repetitioner och trevägsval som rena regler med tester.
2. **Första promenaden, 10 minuter:** meny, säkerhetstext, kalibrering, figuren visar rörelserna, musik, vägskäl, *Avsluta lugnt*, avstämning och sparning. Det här är den första versionen som är värd att prova på riktigt.
3. **Kraftpasset, 10 minuter.**
4. **Längre pass och historiken,** med export och import på den statiska versionen.
5. **Resan** och nästa förslag.
6. **Lugna stunden.**
7. **Hopp,** `README.md`, `ARKITEKTUR.md` och versionsnummer.

## Kontroll

- `npm test`. 114 av 114 var gröna när det här skrevs, på version 4.3.0. Projektet kräver Node 24. Molnet hade Node 22, och testerna gick igenom även där.
- Webbtesterna behöver `npm run vendor` först. De fungerar i molnet men är långsamma: `test/webb/gavor.mjs` tog två och en halv minut. Spola fram med `skutt.loop` i stället för att vänta ut ett helt pass.
- Den påhittade spelaren i `test/webb/lib.mjs` kan hoppa, ducka, kliva och luta sig. Den behöver lära sig gå, göra knäböj och lyfta armarna.
- Kör också ett par av barnens webbtester, till exempel `fjall.mjs`, `gavor.mjs` och `ovrigt.mjs`, och `statisk.mjs`.
- Ta skärmbilder av varje ny skärm och titta på dem i den storlek de syns från tre meter.

**Det här kan bara en människa prova, framför kameran:**

- 200 steg i varje tempo: högst 10 fel.
- 10 knäböj: högst ett fel. Sedan resten av rörelserna.
- Att vägskälen och avstämningen svarar rätt och aldrig av misstag.
- Att armarna får plats i bild på tre meters håll.
- Om tempona, musiken och rösten känns bra.

Lägg alla gränser i `config.js`, så att de går att justera efter provet. Avsluta med en kort provlista till ägaren.

## Regler för arbetet

- **Repot är öppet.** Skriv inget om någon verklig person eller dennes hälsa i filer, commits eller testdata.
- **`main` publiceras direkt** på GitHub Pages. Arbeta på en egen gren och fråga innan något slås samman.
- Skriv på svenska, i samma stil som resten av repot.
- Kopiera inte pass, namn eller texter från någon träningskanal.

## Källor att börja med

De är bara lästa som utdrag i sökresultat. Fysioterapeuten ska öppna dem.

- [1177 om att röra på sig efter förlossningen](https://www.1177.se/barn--gravid/forlossning/efter-forlossningen/att-trana-och-rora-pa-sig-efter-forlossningen/): börja lugnt och öka stegvis. Smärta och tyngdkänsla är tecken på att dra ned. Bäckenbotten kan behöva upp till ett år.
- [Riktlinje om löpning efter förlossning, Goom, Donnelly och Brockwell 2019](https://athleticsni.org/download/files/Returning_to_running_postnatal_guideline_for_medical_health_and_fitness_professionals_managing_this_population.05.pdf): bygger på prov av hur kroppen klarar belastning, och rekommenderar en bedömning av bäckenbotten före träning med hopp och löpning.
