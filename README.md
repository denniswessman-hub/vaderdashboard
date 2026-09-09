# Väderdashboard – troligaste prognos

Samlar SMHI, Yr (MET Norway) och ECMWF på en sida och räknar fram en sammanvägd
**troligaste prognos** med lika vikt mellan källorna.

Sidan är helt statisk: den hämtar alla tre källorna direkt från webbläsaren och
behöver ingen server. Det gör att den kan ligga på GitHub Pages.

## Innehåll

| Fil | Roll |
|---|---|
| `index.html`, `styles.css` | Sidan och dess utseende |
| `sources.js` | Hämtar och normaliserar SMHI, Yr och ECMWF |
| `app.js` | Sammanvägning, diagram och rendering |
| `PUBLICERA.md` | Steg för steg: publicera på GitHub Pages |
| `manifest.json`, `icon-*.png` | Gör att sidan kan läggas till på hemskärmen som en app |
| `serve.mjs` | Liten statisk server för lokal körning (Node 18+) |
| `test-ui.mjs` | Renderingstest i headless Chromium mot stubbade API-svar, inklusive fyra telefonformat |

## Köra lokalt

```bash
node serve.mjs   # http://localhost:8788
```

Positionering kräver `https` eller `localhost`, så öppna via servern i stället
för att dubbelklicka på `index.html`.

## På mobilen

Sidan är byggd mobilen först: träffytor på minst 44 px, säkra zoner för lurar
med hack, och 16 px i sökfältet så att iOS inte zoomar in vid fokus. I
diagrammet fyller kortets bredd och läses av genom att dra fingret längs ytan –
svaret hamnar i rutan ovanför, inte under fingret. Lodrätt svep rullar sidan som
vanligt. Uppdateringsknappen i topplisten hämtar färska siffror förbi cachen. Kommer du
tillbaka till en flik som legat i bakgrunden mer än ett kvart hämtas nya
prognoser automatiskt.

Under diagrammet ligger en svepbar timrad – klockslag, symbol, temperatur,
nederbörd och en vindpil per timme. Pilen pekar dit vinden blåser. Tryck på en
timme så flyttas diagrammets markör dit, och tvärtom.

Topplisten är en enda rad: platsknappen till vänster säger vilken ort du tittar
på och fäller ut sök och positionering, favoriterna ligger som en rad chips
under. Timtabellen öppnas i en helskärmsvy i stället för att trängas i ett kort –
samma sida, samma data, men hela skärmen. På smal skärm döljs källkolumnerna så
att tabellen ryms utan sidled-rullning; knappen **Källor** fäller in dem igen.

Lägg till den på hemskärmen – **Dela → Lägg till på hemskärmen** i Safari,
**⋮ → Lägg till på startskärmen** i Chrome – så startar den utan adressfält och
med egen ikon.

## Källorna

| Källa | API | Villkor |
|---|---|---|
| SMHI | `opendata-download-metfcst.smhi.se` – **SNOW1g v1** | Fri, CC BY 4.0. Ersatte PMP3g v2 den 31 mars 2026. |
| Yr | `api.met.no/weatherapi/locationforecast/2.0` | Fri, NLOD/CC BY 4.0. |
| ECMWF | `api.open-meteo.com` – modell `ecmwf_ifs025` | Fri för icke-kommersiellt bruk, CC BY 4.0. |

### Skalning och cache

Sidan har ingen server, så varje besökares webbläsare anropar de tre källorna
själv. Det betyder att belastningen sprids över användarnas egna IP-adresser i
stället för att samlas på en – men också att ingen cache delas mellan besökare.

Varje källa och plats cachas 15 minuter i `localStorage`, koordinater från
platssökningen i 30 dagar eftersom de inte ändras. En första sidladdning kostar
tre anrop, ett per källa. En flik som står öppen en timme kostar tre till, för
den automatiska uppdateringen var tionde minut träffar cachen varannan gång.
Ett återbesök inom kvarten kostar noll.

Gränserna som gäller: Open-Meteo tillåter 10 000 anrop per dygn på det fria
API:et, och MET Norway 20 anrop per sekund per applikation. MET skriver
uttryckligen att webbläsare inte bör anropa dem direkt utan en cachande proxy
när trafiken växer. Vid några tusen besök om dagen är det gott om marginal, men
växer det bör `_worker.js` från repots historia (commit `cc5d778`) tas tillbaka
som Cloudflare Worker: då hämtas varje ort en gång per kvart åt alla besökare,
och anropen får en korrekt User-Agent mot MET.

Platssökning sker mot Open-Meteos geokodning, omvänd geokodning mot
BigDataCloud. Träfflistan visar vad slags plats varje träff är – tätort,
kommun, flygplats, sjö – utifrån GeoNames-koden, och hur många som bor där.
Utan det ser två helt olika platser likadana ut: "Sollefteå" tätort och
"Solleftea" flygfält ligger nästan tre mil isär. Dubbletter på samma punkt,
oftast en stavning utan svenska tecken, sorteras bort. Alla svar cachas 15 minuter per plats i webbläsaren så att
källorna inte belastas i onödan.

### Om Klart.se

Klart.se har inget publikt API och tillåter inte anrop från andra webbplatser,
så deras data går inte att hämta från en statisk sida. ECMWF fyller den tredje
platsen i stället – en oberoende modell, vilket är själva poängen med
sammanvägningen. Vill du ha med Klart krävs en serverdel som hämtar åt sidan,
till exempel en Cloudflare Worker.

## Så räknas "troligaste prognos" fram

Alla källor interpoleras till ett gemensamt timrutnät. Per timme gäller:

- **Temperatur, vind, luftfuktighet, molnighet** – medelvärde. Spridningen
  mellan högsta och lägsta källa ritas som ett band i diagrammet.
- **Vindriktning** – cirkulärt medelvärde, så att 350° och 10° blir 0° och
  inte 180°.
- **Nederbörd** – medelvärde av intensiteten. Regnrisken är medelvärdet av
  källornas egna sannolikheter, och faller tillbaka på hur många av dem som
  tror på nederbörd alls om sannolikheter saknas.
- **Vädersymbol** – majoritetsval. Är alla tre oense väljs medianen på en
  allvarlighetsskala, alltså mellanalternativet snarare än ytterligheterna.
- **Enighet** – 40 % symbolsamstämmighet, 35 % temperaturspridning, 25 %
  nederbörd ja/nej. Låg siffra betyder att prognosen är osäker, inte fel.

Dygnsvärdena i 10-dygnslistan aggregeras per källa först och vägs samman sedan,
så att en källa som slutar tidigare inte drar med sig hela dygnet. Ett dygn med
färre än sex timmar kvar faller ur listan – sent på kvällen börjar den alltså på
imorgon. Etiketterna **Idag** och **Imorgon** sätts därför utifrån datumet, inte
utifrån vilken rad som råkar ligga först.

## Sol och måne

Under mätvärdena i hjältekortet står solens upp- och nedgång, dagslängden och
hur mycket den ändrats mot igår, samt månens fas med en ritad månskiva,
dagar till nästa full- eller nymåne och månens upp- och nedgång. Tiderna
kommer från MET Norways `sunrise/3.0` (samma leverantör som Yr, ett anrop per
ort och dygn, cachat ett dygn). Svarar det inte räknas sol och månfas lokalt i
webbläsaren: solhöjden minut för minut över dygnet ger uppgång, nedgång och
dagslängd inom ett par minuter, och månfasen räknas från en känd nymåne och
den synodiska månaden. Dagslängdens förändring och soltiderna i den utfällda
dygnsraden i 10-dygnslistan använder alltid den lokala beräkningen.

Norr om polcirkeln finns dygn utan upp- eller nedgång; då står det
**Midnattssol** eller **Polarnatt** i stället för ett streck.

## Feedback

Sidfoten har en knapp som öppnar ett färdigt mejl med ort, tidsspann, källor och
webbläsare ifyllt. Adressen sätts ihop av delar i `app.js` (`FEEDBACK_TO`) först
vid klick, så att den inte ligger läsbar i källkoden för skräppostrobotar.

## Detaljer som är lätta att missa

- SMHI och Open-Meteo anger nederbörd för tiden **före** varje tidsstämpel,
  Yr för tiden **efter**. `sources.js` flyttar de två förstnämnda ett steg så
  att alla tre pekar framåt.
- SMHI anger molnighet i oktas (0–8), inte procent.
- Prognoserna glesnar med tiden: SMHI går från en till tre timmar efter ett
  dygn, Yr till sex timmar efter två. Varje punkt bär därför hur många timmar
  den täcker, annars blir dygnssummorna för nederbörd fel.
- Klockslag i svensk tid hämtas med `hourCycle: 'h23'`, inte `hour12: false` –
  det senare ger "24" vid midnatt i vissa webbläsare, och då hittas varken
  dygnsgränsen i diagrammet eller dagnamnet i timraden.
- Mobilwebbläsare skickar `resize` varje gång adressfältet fälls in vid
  rullning. Diagrammet ritas därför bara om när kortets bredd faktiskt ändrats.
- Byter man ort medan en hämtning pågår kastas det gamla svaret när det kommer,
  så att en orts siffror aldrig visas under en annan orts namn. Samma sak för
  platssökningen: bara den senaste sökningen får rita träfflistan.
