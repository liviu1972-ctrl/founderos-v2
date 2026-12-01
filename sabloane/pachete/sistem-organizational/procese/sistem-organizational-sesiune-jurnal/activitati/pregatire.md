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

La fiecare: clarificare (un task sau schimbarea modelului, cu ce anume s-ar schimba) sau explorare (un proiect, cu obiectivul lui), ori o lămurire, când nu e destul de explicată. O scrii la observație: `node <program>/jurnal.js adauga-la <id> '{\"text\": \"Pregătirea sesiunii de Jurnal: <ce ai văzut în proces>\", \"recomandare\": \"<ieșirea propusă>\", \"motiv\": \"<de ce, într-un rând>\", \"de\": \"rol:sistem-organizational\"}'`; când sunt două drumuri bune, le dai ca `alegeri`. Presupunerile pentru strategie (oportunitățile de discutat) le pui la urmă și propui doar dacă se leagă de o strategie existentă sau cer una nouă.

### 5. Pagina pregătirii

`operational/cazuri/<an>/<id-ul cazului>/sistem-organizational-sesiune-jurnal.md`, cu:

- `## De hotărât`: câte un rând pe observație (sau pe grup legat), în ordinea propusă (întâi ce se repetă și ce oprește lucrul), cu ieșirea propusă lângă ea;
- `## Cine ar trebui să vină`: oamenii implicați în procesele observațiilor;
- `## Întrebări pentru responsabil`: ce nu poți judeca singur.

Rezultatul taskului e un rând: „<n> observații de discutat, <k> cu ieșire propusă; vin: <oamenii>.”. Taskul următor, sesiunea, ajunge la titularul rolului meu, responsabilul organizației.
