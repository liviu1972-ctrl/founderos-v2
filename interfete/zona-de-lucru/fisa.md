# Zona de lucru

Aplicația sistemului de lucru de bază (§13): a oamenilor care lucrează cazurile proceselor care nu au alt sistem de lucru. Vine cu programul, ca interfața de bază, dar se pornește doar unde e nevoie de ea: `node interfata.js instaleaza zona-de-lucru --loc <org>` scrie `zona_de_lucru: zona-de-lucru` în `loc.yaml`, iar serverul contractului o dă la `/zona/`. E din aceeași suită cu aplicația founderOS (raportul 35a): aceeași ramă și aceleași piese; doar numele („Zona de lucru”, sub organizație) și culoarea (indigo, nu verde) sunt altele, ca omul să știe unde e.

## Ce face

- Rama founderOS: meniul în stânga, mereu vizibil (la telefon, o bară sus), cu „Taskurile mele” și „Procesele”; organizația sus; căutarea în ce arată Zona (taskurile din cazuri, cazurile, procesele ei); omul jos, cu setările lui (recitirea, chatul) și asistentul lui personal. Sus, sub organizație, comutatorul dintre founderOS și Zona de lucru, același în amândouă; de pe un proces sau un caz duce la același proces. Cine lucrează doar în Zona de lucru (`aplicatie: zona-de-lucru` în `membri.yaml`, contractul 1.7) nu vede comutatorul și nici „Vezi în founderOS”.
- „Taskurile mele”: taskurile deschise ale omului din cazuri, întâi termenul cel mai apropiat, și câte au ceilalți. La un rol cu mai mulți titulari, „Ale rolului tău, la colegi”, cu „Îl iau eu”.
- Cine face, cu omul întâi („Andreea, Cristina, cu asistentul Uhura (asistentul rolului Manager de cont)”); felul de lucru („manual”, „cu asistentul”, „singur”); felul elementului (task, caz, proces, subproces), mic și gri, lângă titlu; subprocesul cu numele lui, nu cu id-ul. Ajutorul pe task: „Lucrează cu asistentul Uhura (asistentul rolului Manager de cont)”; pe un task fără rol, „Lucrează cu Janice Rand (asistentul tău personal)”, dacă omul are unul. Același buton ca în founderOS.
- Taskul: pașii din model ca checklist, „Cum se face” (procedura activității), ce vine de la pasul dinainte, „Gata” cu rezultat (și ramura care se aplică, dacă o alege omul; la o decizie, ieșirile ca butoane), comentariile și fișierele cazului. Ajutorul asistentului rolului: sesiunea rolului pe task, cu răspunsul, costul și comanda de continuat în chat.
- Procesele care se lucrează aici, cu cazurile lor deschise și încheiate; deschiderea unui caz; cum merge procesul și drumul cazului, ca „Listă” sau „Diagramă” (alegerea omului, aceeași ca în founderOS). Diagrama e a founderOS, doar de citit: la caz, cu locul lui („aici e cazul”), ce s-a făcut și drumul parcurs; clic pe o cutie, pașii și procedura; „?” pe golurile modelului, doar arătate. Schimbarea modelului rămâne în founderOS („Vezi în founderOS”).
- „Scrie o observație”, de pe task, cu procesul și activitatea completate: ajunge în Jurnalul Operațional din founderOS.
- La „conflict” arată ce a scris omul și ce e acum; recitește locul la 30 de secunde, fără să deseneze peste ce scrie omul; merge pe lățimea unui telefon.
- Afișarea (1.7.0, contractul 1.10): tema, mărimea textului și rândurile, din „Setările tale”, aceleași ca în founderOS și în celelalte locuri de pe calculator; pe un ecran scund, capul paginii și meniul se strâng (`data-scund`).

## Ce nu face

- Nu schimbă modelul și nu arată proiectele, strategiile sau Jurnalul: acelea sunt ale aplicației founderOS. Modelul procesului îl arată doar de citit (lista activităților și diagrama), fără „Schimbă vorbind” și fără propuneri. Scrie doar prin operațiile pe task, caz și `observatie.adauga` (`pachet.js verifica` o cere); în afara lor, doar alegerea omului „Listă” sau „Diagramă” (`/server/setari`), ca în founderOS.
- Rămâne săracă, cu voie: caz, task, checklist, comentariu, fișiere. Fără fișe de clienți, sume, pipeline sau câmpuri proprii (§21).
- Nu ține date și nu scrie fișiere: după fiecare scriere recitește instantaneul.

## Ce ține în pagină

Fără pas de compilare și fără nimic adus din afară la deschidere (§18). Aceleași piese ca aplicația founderOS, copiate întocmai, cu licența lor în `licente/`:

| Ce | Unde | Sursa și versiunea | Licența | Cât cântărește |
|---|---|---|---|---|
| Fontul Inter, variabil (grosimile 100–900), literele latine și cele românești (ș, ț, ă, â, î) | `pagina/fonturi/inter-latin.woff2`, `inter-latin-ext.woff2` | Inter, versiunea fontului v20, din `@fontsource-variable/inter` 5.3.0 (fișierele `inter-latin-wght-normal` și `inter-latin-ext-wght-normal`), autor Rasmus Andersson | SIL Open Font License 1.1 (`licente/inter-OFL-1.1.txt`) | 48 KB + 85 KB |
| Iconițele: 67 din setul Lucide, aceleași ca în founderOS | `pagina/iconite.js` | `lucide-react` 1.49.0 (formele SVG din `dist/esm/icons`), scoase cu un script, fără bibliotecă | ISC (`licente/lucide-ISC.txt`) | 12 KB |

**Piesele comune ale suitei** (raportul 35a): `pagina/comun.css`, `comun.js`, `diagrama.js`, `diagrama-vedere.js`, `logica.js`, `iconite.js`, fonturile și `licente/` sunt copia întocmai a celor din interfața de bază, care e sursa. Nu se schimbă aici: se schimbă în `interfete/baza/` și se aduc cu `node interfata.js comune`. `teste/comune.test.js` cere copia întocmai (deci și `pachet.js verifica`); o Zonă făcută după rețetă, în afara programului, are copiile ei și testul o sare. Ale Zonei sunt doar `index.html`, `app.js` și `stil.css`.

Culoarea ei e indigo, ca să nu se confunde cu verdele aplicației founderOS; felul „cu asistentul” rămâne verde, ca în toată suita. Urmează regula afișării din contractul 1.10 (tema aleasă de om sau ca aparatul, măsurile în `rem`, spațiile cu `--k-rand`) și `prefers-reduced-motion`.

## Limitele cunoscute

- Un fișier nou al cazului nu se urcă din pagină: contractul nu are o operație pentru asta. Fișierele le pune în folderul cazului asistentul sau sesiunea din chat; pagina le arată.
- Taskurile trimise în sistemul de lucru de bază (`trimis`) sunt tranșa B: când vor exista, vor apărea aici ca orice task.
- Bagheta nu e aici: în Zona de lucru nu se rescrie descrierea unui task.
