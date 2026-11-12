---
id: verifica
titlu: "Verificarea de securitate"
rol: {{rol}}
fel_de_lucru: autonom
intrare: "cazul lunii, deschis de ceas"
rezultat: "verificarea în folderul cazului și rezumatul ei pe un rând"
unelte_permise: [verificare-securitate]
citeste_din_afara: false
---

## Pași

1. Rulează verificarea cu programul
2. Închide taskul cu rezumatul

## Procedura

Verificarea o face programul, fără model; tu doar o pornești. Nu repari nimic, nu schimbi setări și nu citești fișierele cu secrete: ce găsește verificarea ajunge la administrator.

1. Rulează `node "<program>/securitate.js" verifica --caz <id-ul cazului>` (calea programului și id-ul cazului sunt în contextul rulării). Comanda scrie `securitate.md` în folderul cazului și îți dă rezumatul pe un rând. Numele cheilor pot apărea, valorile niciodată.
2. Închide taskul cu „reușită” și cu rezumatul primit, întocmai, și când verificarea a găsit ceva: găsirile sunt pentru administrator. Dacă comanda dă o eroare, închide cu „eșuată” și cu eroarea.
