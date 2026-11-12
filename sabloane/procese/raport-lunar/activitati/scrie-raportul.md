---
id: scrie-raportul
titlu: "Scrierea raportului lunar"
rol: {{rol}}
fel_de_lucru: autonom
intrare: "cazul lunii, deschis de ceas"
rezultat: "raportul în folderul cazului și rezumatul lui pe un rând"
unelte_permise: [raport-lunar]
citeste_din_afara: false
---

## Pași

1. Scrie raportul cu programul
2. Închide taskul cu rezumatul

## Procedura

Raportul îl scrie programul, fără model; tu doar îl pornești. Nu scrii nimic în raport și nu schimbi nimic în loc.

1. Rulează `node "<program>/raport.js" lunar --caz <id-ul cazului>` (calea programului și id-ul cazului sunt în contextul rulării). Comanda scrie `raport-lunar.md` în folderul cazului și îți dă rezumatul pe un rând.
2. Închide taskul cu „reușită” și cu rezumatul primit, întocmai. Dacă comanda dă o eroare, închide cu „eșuată” și cu eroarea.
