---
id: consolidare
titlu: "Consolidarea memoriei"
rol: {{rol}}
fel_de_lucru: autonom
intrare: "ce s-a scris în memoria locului de la ultima consolidare"
rezultat: "notele noi puse unde privesc, starea scurtată și nota consolidării"
unelte_permise: [citire-fisiere, scriere-fisiere]
citeste_din_afara: false
---

## Pași

1. Află ce e nou de la ultima consolidare
2. Citește ce s-a strâns, conversațiile întâi
3. Scrie fiecare lucru nou într-un singur loc, cu data, sursa și proveniența
4. Leagă notele și deciziile noi de cele pe care le înlocuiesc
5. Rescrie `memorie/stare.md`, fără să pierzi firele active
6. Scrie nota consolidării
7. Rulează verificarea până e curată
8. Strânge caietele trecute de margine
9. Spune ce ai mutat, ce note ai scris și cât are starea

## Procedura

Activitatea strânge ce s-a învățat de la ultima consolidare, îl pune unde privește și scurtează `memorie/stare.md`. Se lucrează autonom, fără om de față: nu trimiți nimic în afară și nu ceri confirmări. Ce nu e clar rămâne task pentru titularul rolului.

1. Rulează `node "<program>/consolidare.js" ce-e-nou` (calea programului e în contextul sesiunii). Primești data ultimei consolidări și fișierele de memorie schimbate de atunci.
2. Citește-le, conversațiile întâi. Caută ce s-a hotărât, ce a corectat omul și ce s-a aflat verificând în surse. Ce e deja scris undeva nu se mai scrie.
3. Fiecare lucru nou îl scrii într-un singur loc, după ce privește: regula locului, pentru toți, în `reguli.md` (doar ce omul a spus ca regulă); meseria, în caietul rolului; ce e propriu unui proces sau unui proiect, în `standard.md` al lui (`operational/procese/<proces>/`, `crestere/proiecte/<proiect>/`); restul, în `cunoastere/`. Fiecare notă are pe un rând data, sursa (calea conversației sau a documentului) și proveniența: spus de om, verificat în sursă sau dedus de model. Reperele notelor vechi nu se șterg. Modelul (procese, activități, proiecte, fișe) nu-l schimbi: ce ar trebui schimbat scrii ca observație, cu `node "<program>/jurnal.js" adauga`.
4. Când o notă nouă înlocuiește una veche, o rescrii pe cea veche și adaugi la sfârșitul rândului „înlocuiește: <ce scria înainte, pe scurt>”. O hotărâre nouă merge și în `memorie/decizii/`, ca istorie; dacă înlocuiește o decizie veche, scrii în frontmatter-ul celei vechi `inlocuita_de: <fișierul celei noi>`.
5. Rescrie `memorie/stare.md`, cel mult 3.000 de caractere. Sub „## Fire active” rămâne fiecare fir care încă e în lucru, pe un rând, cu legătura lui și cu același început îngroșat (`**…**`). Un fir încheiat pleacă în nota consolidării. „Decizii în așteptare” rămân toate. În frontmatter pui `consolidat: <data de azi>`.
6. Scrie `memorie/sesiuni/<data de azi>-consolidare.md`: firele scoase din stare, fiecare cu începutul lui îngroșat și de ce a ieșit (încheiat, mutat într-un task sau într-un proiect), notele noi și ce au înlocuit.
7. Rulează `node "<program>/consolidare.js" verifica`. Dacă arată legături rupte, le repari. Dacă arată fire pierdute, le pui la loc în stare sau, dacă s-au încheiat, în nota consolidării, și rulezi din nou. Taskul se încheie doar când verificarea e curată.
8. Un caiet despre care `rol.js <id>` spune că a trecut de margine îl strângi: unești dublurile, păstrezi reperele fiecărei note, iar ce scoți muți în `roluri/<id>/caiet/istoric/`.
9. Spune în câteva rânduri ce ai mutat, ce note ai scris și câte caractere are acum starea.
