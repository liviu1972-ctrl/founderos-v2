---
id: consolidare
titlu: Consolidarea memoriei
---

# Consolidarea memoriei

Rutina strânge ce s-a învățat de la ultima consolidare, îl pune unde privește și scurtează `memorie/stare.md`. Lucrează fără om: nu trimite nimic în afară și nu cere confirmări. Ce nu e clar rămâne sarcină pentru titularul rolului.

## Pașii

1. Rulează `node "<program>/consolidare.js" ce-e-nou` (calea programului e în contextul sesiunii). Primești data ultimei consolidări și fișierele de memorie schimbate de atunci.
2. Citește-le, conversațiile întâi. Caută ce s-a hotărât, ce a corectat omul și ce s-a aflat verificând în surse. Ce e deja scris undeva nu se mai scrie.
3. Fiecare lucru nou îl scrii într-un singur loc, după ce privește: regula locului, pentru toți, în `reguli.md` (doar ce omul a spus ca regulă); meseria, în caietul rolului; un proiect, în `proiecte/<proiect>/standard.md`; restul, în `cunoastere/`. Fiecare notă are pe un rând data, sursa (calea conversației sau a documentului) și proveniența: spus de om, verificat în sursă sau dedus de model. Reperele notelor vechi nu se șterg.
4. Când o notă nouă înlocuiește una veche, o rescrii pe cea veche și adaugi la sfârșitul rândului „înlocuiește: <ce scria înainte, pe scurt>”. O hotărâre nouă merge și în `memorie/decizii/`, ca istorie; dacă înlocuiește o decizie veche, scrii în frontmatter-ul celei vechi `inlocuita_de: <fișierul celei noi>`.
5. Rescrie `memorie/stare.md`, cel mult 3.000 de caractere. Sub „## Fire active” rămâne fiecare fir care încă e în lucru, pe un rând, cu legătura lui și cu același început îngroșat (`**…**`). Un fir încheiat pleacă în jurnal. „Decizii în așteptare” rămân toate. În frontmatter pui `consolidat: <data de azi>`.
6. Scrie `memorie/jurnal/<data de azi>-consolidare.md`: firele scoase din stare, fiecare cu începutul lui îngroșat și de ce a ieșit (încheiat, mutat în lucrare), notele noi și ce au înlocuit.
7. Rulează `node "<program>/consolidare.js" verifica`. Dacă arată legături rupte, le repari. Dacă arată fire pierdute, le pui la loc în stare sau, dacă s-au încheiat, în jurnal, și rulezi din nou. Rutina se încheie doar când verificarea e curată.
8. Un caiet despre care `rol.js <id>` spune că a trecut de margine îl strângi: unești dublurile, păstrezi reperele fiecărei note, iar ce scoți muți în `roluri/<id>/caiet/istoric/`.
9. Spune în câteva rânduri ce ai mutat, ce note ai scris și câte caractere are acum starea.
