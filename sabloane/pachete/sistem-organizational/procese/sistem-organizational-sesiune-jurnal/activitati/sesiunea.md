---
id: sesiunea
titlu: "Sesiunea de Jurnal"
rol: sistem-organizational
fel_de_lucru: asistat
intrare: "pagina pregătirii: observațiile de discutat, fiecare cu ieșirea propusă"
rezultat: "fiecare observație de discutat hotărâtă sau lăsată pentru sesiunea de Jurnal următoare, cu urma sesiunii în memoria organizației"
---

## Pași

1. Citește pagina pregătirii din folderul cazului
2. Cheamă oamenii implicați
3. Începe sesiunea de Jurnal
4. Hotărăște la fiecare observație, pe rând
5. Încheie sesiunea de Jurnal

## Procedura

O ține responsabilul organizației, titularul rolului meu, cu asistentul de sistem lângă el: în aplicație, la „Sesiunea de Jurnal” din Jurnalul Operațional, unde fiecare observație vine cu pregătirea ei (ce a găsit asistentul, ce s-ar întâmpla la fiecare ieșire, pe care o propune), sau în chat, cu comenzile de mai jos. Hotărăște omul.

### 1. Pagina pregătirii

`sistem-organizational-sesiune-jurnal.md`, în folderul cazului: ce e de hotărât, în ce ordine, cine ar trebui să vină.

### 2. Oamenii

Oamenii implicați în procesele observațiilor vin în aceeași discuție: fiecare spune ce a văzut din locul lui.

### 3. Începutul

`node <program>/jurnal.js sesiune-jurnal incepe organizatie '{\"au_fost\": [\"<om>\"]}'`.

### 4. Hotărârile

La fiecare observație, una din cele patru ieșiri (o lămurire, un task, un proiect, schimbarea modelului) sau „rămâne de discutat”: `jurnal.js sesiune-jurnal hotaraste <sesiune> <id> '{…}'`. Schimbarea modelului o pregătește asistentul de sistem după sesiunea de Jurnal, ca propunere, iar responsabilul o păstrează.

### 5. Încheierea

`jurnal.js sesiune-jurnal incheie <sesiune>`: urma rămâne în memoria organizației, iar fiecare om care a scris o observație vede ce s-a hotărât.
