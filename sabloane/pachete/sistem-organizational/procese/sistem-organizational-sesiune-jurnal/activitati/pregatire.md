---
id: pregatire
titlu: "Pregătirea sesiunii de Jurnal"
rol: sistem-organizational
fel_de_lucru: autonom
intrare: "observațiile de discutat ale organizației (punctul de plecare al rulării)"
rezultat: "o ieșire propusă, cu motivul ei, la fiecare observație de discutat și pagina pregătirii, pentru responsabilul organizației"
criteriu_predare: "fiecare observație de discutat are o ieșire propusă sau o întrebare spusă"
unelte_permise: [citire-fisiere]
citeste_din_afara: false
---

## Pași

1. Strânge observațiile de discutat ale organizației
2. Citește procesul în care a apărut fiecare
3. Leagă observațiile care spun același lucru
4. Propune la fiecare o ieșire, cu motivul ei
5. Scrie pagina pregătirii

## Procedura

Fără om de față. Nu închizi și nu hotărăști nicio observație: propui; hotărăște responsabilul, în sesiunea de Jurnal. Lucrezi după [sesiunea de Jurnal și strategia](../../../../roluri/sistem-organizational/cunoastere/sesiunea-de-jurnal-si-strategia.md).

### 1. Observațiile de discutat

Sunt în punctul de plecare al rulării; lista întreagă, cu `node <program>/jurnal.js sesiune-jurnal de-discutat organizatie`.

### 2. Procesul fiecăreia

Analiza pornește de la proces, nu de la om: ce informații au fost, ce criterii s-au folosit, unde s-a îndepărtat rezultatul de ce se aștepta. Citești procesul, activitatea și, dacă e, cazul de care ține observația.

### 3. Ce se leagă

Observațiile despre același proces sau aceeași predare se discută o dată, împreună: o problemă care se repetă e de sistem.

### 4. Ieșirea propusă

La fiecare: clarificare (un task sau schimbarea modelului, cu ce anume s-ar schimba) sau explorare (un proiect, cu obiectivul lui), ori o lămurire, când nu e destul de explicată. O scrii la **fiecare** observație de discutat, cu comanda pregătirii: `node <program>/jurnal.js pregateste <id> '{\"gasit\": [\"<ce ai văzut în proces, câte un rând>\"], \"ce\": {\"lamurire\": \"<ce s-ar lămuri>\", \"task\": \"<ce s-ar face>\", \"proiect\": \"<ce s-ar explora>\", \"model\": \"<ce s-ar schimba în model>\"}, \"propune\": \"lamurire|task|proiect|model\", \"motiv\": \"<de ce, într-un rând>\", \"task\": {\"titlu\": \"<taskul, la ieșirea task>\", \"responsabil\": \"om:<id>\"}, \"proiect\": {\"titlu\": \"<numele proiectului>\", \"strategie\": \"<id-ul strategiei>\"}, \"de\": \"rol:sistem-organizational\"}'` (cel mult 8 rânduri la `gasit`; `task` doar când propui un task; `proiect` când ieșirea „proiect” e una bună: numele scurt și strategia sub care ar sta, una din `crestere/strategii/`, sau fără `strategie` când nu se leagă de niciuna). La „Hotărăște” cu „Un proiect”, programul face din ele proiectul propus, în Sistemul de Creștere; la „Schimbarea modelului”, taskul responsabilului „Schimbă cu asistentul de sistem: …”. În sesiunea de Jurnal din aplicație, omul vede la fiecare observație ce ai găsit, ce s-ar întâmpla la fiecare ieșire și pe care o propui; o pregătire nouă o înlocuiește pe cea veche. Una pe care n-o poți pregăti (nu înțelegi problema) o pregătești tot, cu `propune: lamurire` și motivul. Presupunerile pentru strategie (oportunitățile de discutat) le pui la urmă și propui doar dacă se leagă de o strategie existentă sau cer una nouă.

### 5. Pagina pregătirii

`operational/cazuri/<an>/<id-ul cazului>/sistem-organizational-sesiune-jurnal.md`, cu:

- `## De hotărât`: câte un rând pe observație (sau pe grup legat), în ordinea propusă (întâi ce se repetă și ce oprește lucrul), cu ieșirea propusă lângă ea;
- `## Cine ar trebui să vină`: oamenii implicați în procesele observațiilor;
- `## Întrebări pentru responsabil`: ce nu poți judeca singur.

Rezultatul taskului e un rând: „<n> observații de discutat, <k> pregătite; vin: <oamenii>.”; ceasul îl scrie în rândul rulării din `memorie/rulari/`. Taskul următor, sesiunea, ajunge la titularul rolului meu, responsabilul organizației.
