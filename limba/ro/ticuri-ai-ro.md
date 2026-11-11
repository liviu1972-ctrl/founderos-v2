# Ticurile AI în română

Catalogul expresiilor și tiparelor care dau de gol un text scris de un model de limbaj în română. Multe vin din engleză, prin traducere implicită; altele sunt umplutură care sună „corect” și nu spune nimic. Îl folosește procedura de umanizare ([umanizare.md](umanizare.md)); partea detectabilă automat o citește `limba.js` (codul RO10).

- Un tic nu e o greșeală de gramatică. E un semn că textul a fost generat și necitit. Unul singur nu contează; trei într-un paragraf, da.
- Expresiile greșite sunt scrise ca `cod`, ca să nu fie semnalate chiar aici.
- Catalogul e al nostru, construit din observarea textelor generate; se completează când Auditul sau proprietarul găsesc un tic nou.

## 1. Deschideri și închideri de chatbot

| Cod | Tic | Ce faci |
|---|---|---|
| T01 | `Desigur!`, `Absolut!`, `Cu siguranță!` la începutul răspunsului | Începe direct cu răspunsul. |
| T02 | `Întrebare excelentă!`, `Ce întrebare bună!` | Taie. |
| T03 | `Sper că te ajută.`, `Sper că aceste informații îți sunt utile.` | Taie. |
| T04 | `Nu ezita să mă întrebi.`, `Dacă mai ai întrebări, sunt aici.` | Taie sau pune o întrebare concretă. |
| T05 | `În concluzie,` sau `Pe scurt,` urmat de repetarea textului | Taie rezumatul, dacă textul e scurt; altfel, o concluzie nouă. |
| T06 | `Hai să explorăm`, `Să aruncăm o privire`, `Să ne scufundăm în` | Spune direct ce urmează. |
| T07 | `Iată câteva`, `Iată de ce`, `Iată cum` la început de paragraf | Începe cu informația. |
| T08 | `Ca model de limbaj`, `Ca asistent AI` | Taie. |

## 2. Umplutură și emfază goală

| Cod | Tic | Ce faci |
|---|---|---|
| T10 | `Este important de menționat că`, `Merită menționat că`, `Trebuie subliniat faptul că` | Spune lucrul direct; dacă e important, se vede. |
| T11 | `joacă un rol crucial`, `joacă un rol esențial`, `joacă un rol vital` | Spune ce face concret: „decide”, „blochează”, „ține evidența”. |
| T12 | `în lumea de astăzi`, `în era digitală`, `în peisajul actual` | Taie sau dă data și contextul real. |
| T13 | `o adevărată călătorie`, `tapiserie`, `peisaj` (metaforic), `ecosistem` (fără sens tehnic) | Cuvântul propriu. |
| T14 | `a debloca potențialul`, `a naviga prin complexitățile`, `de ultimă generație`, `revoluționar` | Ce anume se schimbă și cu cât. |
| T15 | `Mai mult decât atât,`, `Mai mult,` la început de frază, repetat | „Și” sau nimic; ordinea ideilor face legătura. |
| T16 | `Să recapitulăm` | Taie; un text scurt nu are nevoie de recapitulare. |

## 3. Calcuri și construcții grele

| Cod | Tic | Ce faci |
|---|---|---|
| T20 | `acest lucru` repetat în loc de pronume | „asta”, „aceasta” sau reformulează: „Testul pică. Asta înseamnă…” |
| T21 | `datorită faptului că`, `având în vedere faptul că`, `în ciuda faptului că` | „pentru că”, „fiindcă”, „deși”. |
| T22 | `în ceea ce privește`, repetat | „la”, „despre”, „pentru”. |
| T23 | `oferă posibilitatea de a` | „permite”, „poți”. |
| T24 | `în vederea`, `cu scopul de a` | „pentru”, „ca să”. |
| T25 | `a face uz de` | „a folosi”. |
| T26 | `luând în considerare`, `ținând cont de` la începutul frazei | Subordonată: „Dacă ținem cont de…” sau frază nouă. |
| T27 | pasivul cu `de către`: `a fost aprobat de către coordonator` | Activ: „Coordonatorul a aprobat.” |
| T28 | `la nivel de` (`la nivel de echipă`) | „în echipă”, „pentru echipă”. |
| T29 | linia lungă englezească `—` lipită de cuvinte | Linia de pauză „–” cu spații, virgulă sau două-puncte. |
| T30 | `poate fi observat că`, `poate fi văzut că` | „se vede că” |

## 4. Tipare de structură (le vede doar cititorul)

Nu se pot detecta cu o listă de expresii; le caută `humanize-ro` și Auditul.

- **T40, triadele:** trei adjective sau trei exemple, din reflex („clar, concis și eficient”). Păstrează unul, cel adevărat.
- **T41, „nu doar…, ci și…”** folosit ca efect, de mai multe ori pe pagină.
- **T42, paralelismul mecanic:** fiecare paragraf începe la fel sau are aceeași lungime și același ritm.
- **T43, listele peste tot:** trei puncte cu câte un titlu îngroșat, unde o frază ar fi fost de ajuns.
- **T44, îngroșarea excesivă:** jumătate din text în **aldine**; emfaza nu mai spune nimic.
- **T45, prudența în exces:** `este posibil ca`, `s-ar putea să`, `în anumite cazuri` puse din reflex, nu pentru o incertitudine reală.
- **T46, registrul amestecat:** „tu” și „dumneavoastră” în același text; sau ton de reclamă într-un document tehnic.
- **T47, titlurile englezești:** fiecare cuvânt cu majusculă (`Cum Funcționează Memoria`).
- **T48, emoji decorative** în titluri sau la începutul listelor, în texte profesionale.
- **T49, anunțul în locul faptei:** „Voi explica acum cum…”, „În continuare vom vedea…”. Explică direct.
- **T50, concluzia morală:** ultimul paragraf spune ce „ar trebui să reținem”, fără să adauge ceva.
- **T51, conectorii în serie:** frază după frază începe cu `Așadar`, `Prin urmare`, `Astfel`, `De asemenea`. Legătura o face ordinea ideilor.

## 5. Exemplu

<!-- lang-check-ro: off -->
Înainte:

> Desigur! Este important de menționat că memoria joacă un rol crucial în lumea de astăzi. Acest lucru oferă posibilitatea de a lua decizii mai bune, datorită faptului că informațiile sunt păstrate. Sper că te ajută!
<!-- lang-check-ro: on -->

După:

> Memoria păstrează deciziile, ca să nu le luăm de la capăt. Fiecare decizie are data, motivul și ce ar invalida-o.

## Tiparele detectabile automat

Blocul de mai jos e citit de `limba.js`. Un rând: `cod | expresie | sugestie`. Comparația ignoră majusculele și diacriticele și cere cuvinte întregi. Un semn fără litere (T29) se semnalează doar lipit de un cuvânt: `a—b`, nu `Titlu — 12:16`. Se adaugă doar expresii fără alt sens legitim frecvent.

```lang-check-ro-ticuri
# Deschideri și închideri
T01 | Desigur! | începe direct cu răspunsul
T01 | Absolut! | începe direct cu răspunsul
T02 | întrebare excelentă | taie
T02 | ce întrebare bună | taie
T03 | sper că te ajută | taie
T03 | sper că aceste informații | taie
T04 | nu ezita să | taie sau pune o întrebare concretă
T06 | hai să explorăm | spune direct ce urmează
T06 | să aruncăm o privire | spune direct ce urmează
T06 | să ne scufundăm | spune direct ce urmează
T07 | iată câteva | începe cu informația
T08 | ca model de limbaj | taie
T08 | ca asistent AI | taie
# Umplutură
T10 | este important de menționat | spune lucrul direct
T10 | merită menționat | spune lucrul direct
T10 | trebuie subliniat faptul | spune lucrul direct
T11 | un rol crucial | spune ce face concret
T11 | un rol esențial | spune ce face concret
T11 | un rol vital | spune ce face concret
T12 | în lumea de astăzi | taie sau dă contextul real
T12 | în era digitală | taie sau dă contextul real
T12 | în peisajul actual | taie sau dă contextul real
T13 | o adevărată călătorie | cuvântul propriu
T14 | debloca potențialul | ce anume se schimbă
T14 | deblocarea potențialului | ce anume se schimbă
T14 | de ultimă generație | ce anume e nou
T15 | mai mult decât atât | „și” sau nimic
T16 | să recapitulăm | taie
# Calcuri și construcții grele
T20 | acest lucru | „asta”, „aceasta” sau reformulează
T21 | datorită faptului că | pentru că
T21 | având în vedere faptul că | fiindcă
T21 | în ciuda faptului că | deși
T22 | în ceea ce privește | la, despre, pentru
T23 | oferă posibilitatea | permite
T24 | cu scopul de a | pentru a, ca să
T25 | face uz de | folosește
T26 | luând în considerare | reformulează cu o subordonată
T27 | de către | construcție activă
T29 | — | linia de pauză „–” cu spații
T30 | poate fi observat | se vede că
T30 | poate fi văzut | se vede că
```
