---
id: founderos-v2-arhitectura-cazul-fara-activitati
date: 2026-12-19
status: hotarat
scope: os/founderos
---

# Cum ajung taskurile în organizație: imaginea întreagă

Cererea lui Liviu (16–19 dec.; observația `2026-12-16-taskuri-propuse-in-organizatie` din Jurnalul atelierului): oamenii vor să lucreze în organizație foarte repede, când procesele au doar nume. Taskurile propuse de asistent se păstrează azi doar în locul personal, deși multe sunt munca unei organizații, iar un proces fără activități nu poate avea cazuri.

**Liviu a confirmat alegerile de la punctul 15 și a hotărât metodologia 1.7 (19 dec.). După ce a văzut diagrama și machetele (`lucru/machete/u-*.html`), a ales varianta A și a dat cuvântul pentru construcție: „Da, A, construiește” (19 dec.).** Cu el au rămas și alegerile arhitectului de la punctul 16.

Exemplele folosesc omul de probă: Ilinca, asistenta ei Ada, organizația Atelier Nord, colega Maria, clientul Brutăria Sud.

## 1. Pe scurt

1. **Un proces fără activități poate avea cazuri.** Cazul strânge taskurile pentru un rezultat („Comanda Brutăria Sud”). Nu are ștafetă. Îl închide omul.
2. **Nimic fals nu se pune în locul activităților.** Fără activitate generică și fără o stare nouă a procesului.
3. **Cazurile strânse sunt materialul din care se scrie procesul.** Agentul Yobi o propune când s-au strâns destule.
4. **Propunerea asistentului are locul ei, iar „Păstrează” scrie taskul acolo**: în organizație, într-un caz deschis, într-un caz nou, într-un proiect sau liber.
5. **Un task personal deschis se poate muta în organizație.**
6. **Cazul are o singură casă.** Omul care nu lucrează în sistemul echipei poate lucra cazul în founderOS, „în afara sistemului”, iar responsabilul procesului află imediat.
7. **Nivelul organizației nu se schimbă.** Cazurile fără ștafetă țin de nivelul 2.

## 2. De unde pornim

Ce există azi, verificat în cod pe 19 dec. (aplicația 2.40.0, contractul 1.25):

| Lucrul | Azi |
|---|---|
| Caz pe un proces fără activități | Refuzat: „nu are activități: nu poate avea cazuri” (`cazuri.deschide`) |
| Task cu `caz`, fără `activitate` | Există. Ține cazul deschis (§8, punctul 6; `deschiseInCaz`) |
| Locul propunerii | Etichetă: `→ Personal` sau numele organizației (`unde`; §19, 147). Programul dă numele organizațiilor în textul rulării, doar pe calculator |
| „Păstrează” | Face taskul mereu în locul personal (S239) |
| Task scris din locul personal într-o organizație | Doar legat de un proiect (`POST /server/task-organizatie`) |
| Taskurile de caz în „Activitatea mea” | Nu apar, afară de procesele despre founderOS (hotărârea din 17 nov.) |
| Mutarea unui task între locuri | Nu există. Fișierul taskului nu se mută (§7) |
| Caz la un proces ținut în alt sistem de lucru | Refuzat, cu adresa sistemului (tranșa A, „știe unde”) |
| Nivelul 4 | Socotit din primul task încheiat al unei activități asistate |

**Perechea din v1.** v1 muta sarcina doar în același OS, cu fișier și id păstrate; între OS-uri se muta de mână. Nu avea propuneri cu destinație. S-a luat doar principiul „fiecare informație are un singur proprietar” (decizia din 12 oct.). Cod nu se preia: în v2 fișierul taskului nu se mută.

## 3. Filmul unei organizații

```
nimic → macroprocese → procese cu nume → proces cu cazuri → proces scris
                                          (nivelul 2)        (de aici, ștafeta)
```

- **Proces cu nume**: cutia din fluxul de valoare, pusă la onboarding de agentul Yobi.
- **Proces cu cazuri**: aceeași cutie, cu cazuri lucrate de fondatori și manageri. Nu e o stare scrisă: se vede din faptul că procesul are cazuri.
- **Proces scris**: are activități. Cazurile noi merg pe ștafetă (nivelul 4, cu Zona de lucru).

Trecerea la „proces scris” o face omul, cu agentul Yobi, din cazurile strânse (punctul 5).

## 4. Cazul fără ștafetă

Termen al programului, nu al metodologiei: **caz fără ștafetă** e cazul care nu are niciun task al unei activități. Pe ecran se spune doar „caz”.

**Când apare:**
- la un proces fără activități;
- la un proces ținut în alt sistem de lucru, când omul lucrează cazul în afara sistemului (punctul 8).

**Datele.** Aceeași formă a cazului (§7). Nicio cheie nouă pentru asta: programul vede că e fără ștafetă din taskurile lui.

**Deschiderea.** `caz.js deschide <proces>` nu mai refuză procesul fără activități, dacă stă în sistemul de lucru de bază și nu e pe pauză. Cazul se naște fără niciun task. Îl poate deschide orice membru al organizației.

**Taskurile.** Taskuri obișnuite, cu `caz` și fără `activitate`. Responsabilul e un membru al organizației. Unui om care nu e membru nu i se poate da un task aici: e semnul că procesul trebuie scris.

**Închiderea.** Programul nu închide singur un caz fără ștafetă. Când se închide ultimul lui task deschis, răspunsul spune asta, iar pagina întreabă: „A fost ultimul task. Închizi și cazul?”, cu „Închide cazul” (cere rezultatul, într-un rând) și „Mai are de lucru”. În chat, agentul pune aceeași întrebare. Omul îl poate închide sau anula oricând (`caz.js inchide`, `caz.js anuleaza`).

**Unde se vede:**
- **„Activitatea mea”** (în aplicația organizației și pe Pagina omului): taskurile omului din cazurile fără ștafetă apar ca rânduri, cu „din cazul «Comanda Brutăria Sud» · Comandă”. Regula din 17 nov. rămâne pentru cazurile cu ștafetă: acelea stau în Zona de lucru. Pe Pagina omului rândurile organizației rămân doar de citit, ca azi: un clic le deschide în aplicația organizației, deci și întrebarea „Închizi și cazul?” apare acolo.
- **Pagina procesului**: în locul rândului „Procesul nu are încă activități.”, cazurile lui: cele deschise, câte unul pe rând (titlul, câte taskuri, cine), numărul celor închise și „Caz nou”.
- **Pagina cazului** (nouă în aplicația de bază): titlul, procesul, taskurile deschise și închise, „Task nou în caz”, „Închide cazul”.
- **Fluxul de valoare**: cutia rămâne „cutie goală”, cu chenar punctat, și arată numărul cazurilor deschise.
- **Zona de lucru**, unde e instalată: nu arată cazurile fără ștafetă.

**Nivelul.** Nimic de schimbat: nivelul 4 cere un task încheiat al unei activități, iar aici nu sunt activități. „Primul proces” rămâne nebifat până se scriu activitățile.

**Când procesul primește activități.** Cazurile deschise înainte rămân fără ștafetă și se termină cum au început. Cazurile noi primesc taskul primei activități, ca azi.

## 5. Din cazuri, procesul

- `model.goluri` primește un gol „de lămurit” la proces: „12 cazuri închise și nicio activitate: procesul se poate scrie din ele”. Apare de la 5 cazuri închise.
- Golul intră în măsurătoarea `goluri-model`, deci pornește verificarea săptămânală a agentului Yobi, care îi spune responsabilului procesului.
- Pe pagina procesului, un rând liniștit: „Scrie procesul din cazuri, cu agentul Yobi”.
- Agentul Yobi primește în pachet cum se face (pachetul 0.1.15, cu metodologia 1.7): citește cazurile închise, cu taskurile lor în ordine, cine le-a făcut și cât au durat; propune traseul principal, activitățile numite cu verb și obiect, rolurile; ce nu se vede din cazuri marchează ca întrebare (`nesigur`).
- Mandatul lui nu se schimbă: citește cazurile, nu le deschide și nu le închide.

## 6. Propunerea și „Păstrează”

**Ce poartă propunerea.** Locul există deja (`unde`). Se adaugă „pentru ce”, în cuvintele asistentului:

```
- Trimite oferta · email de la Brutăria Sud · termenul e vineri · → Atelier Nord: comanda Brutăria Sud
```

În `materiale`: `unde` și `pentruCe`. Asistentul nu alege cazul: nu citește organizația (hotărârea din 10 dec. rămâne). Spune doar despre ce e vorba.

**Numele organizațiilor, și în cloud.** Azi programul le dă doar pe calculator. Le ține minte în locul personal (`setari.yaml`, `organizatii`, scris de program la pornirea sesiunii pe calculator), ca rularea din cloud să dea aceeași pagină.

**Pe placă.** Rândul propunerii arată destinația ca o pastilă: „Atelier Nord · comanda Brutăria Sud” sau „Personal”. Un clic pe ea deschide alegerea:

1. **Unde**: „Personal” sau una din organizațiile omului.
2. **Pentru ce**, doar la o organizație:
   - un caz deschis fără ștafetă (cel care seamănă cu „pentru ce” e primul; potrivire simplă pe titlu, fără model);
   - „Caz nou în procesul …”, cu titlul luat din „pentru ce”;
   - un proiect al organizației, cu livrabilul lui;
   - „Fără caz și fără proiect”.

**Ce e ales din oficiu.** Dacă un caz deschis seamănă cu „pentru ce”, el. Dacă nu, dar numele unui proces fără activități se regăsește în „pentru ce” („comanda …” și procesul „Comandă”), „caz nou” în acel proces, iar pastila o spune: „caz nou”. Altfel, „fără caz și fără proiect”. Omul vede alegerea pe pastilă înainte de „Păstrează”.

Pagina poate citi organizația fiindcă rulează pe calculator, cum face deja „Task nou”. Destinația se corectează ca titlul și ziua (`propus.schimba`, câmpul `unde`), deci rămâne în istoric și la „Nu acum”.

**„Păstrează”.** `propus.pastreaza` primește destinația. Programul:
1. verifică dacă omul e membru al organizației și dacă locul ei e pe calculator;
2. deschide cazul, dacă s-a cerut unul nou (în numele omului);
3. creează taskul prin operațiile organizației, cu omul ca responsabil, cu ziua și durata din propunere;
4. sincronizează organizația;
5. scrie alegerea pe taskul rulării, cu locul, cazul și procesul.

**Ce pleacă în organizație**: titlul, ziua, durata și „pentru ce”, ca descriere. „De unde” și „de ce” (emailul, conversația) rămân în locul personal. Pe Pagina omului, omul își vede în continuare sursa („email de la Brutăria Sud”), citită din propunerea lui.

**O singură păstrare.** Alegerea de pe taskul rulării ține locul și id-ul taskului. De acolo știe programul că propunerea e păstrată, oriunde ar fi ajuns. Cheia de creare rămâne `propus:<task>/<n>`.

**Asistentul învață.** Rândurile de alegeri din textul rulării următoare spun și unde a ajuns taskul: „păstrat în Atelier Nord, cazul «Comanda Brutăria Sud» (Comandă)”. Vin din locul personal, deci merg și în cloud.

**Când organizația nu e la îndemână** (în cloud, pe alt calculator): „Păstrează” face taskul în locul personal și ține minte destinația dorită. Pe Pagina omului, rândul lui arată „ține de Atelier Nord · Mută”.

**„Mă răzgândesc”.** În locul personal, ca azi. Într-o organizație, taskul nu se șterge: se anulează cu „Scos din propunere.”, la fel și cazul deschis odată cu el, dacă n-are alt task. Gestul stă cât taskul e neatins.

## 7. Mutarea în organizație

Gestul „Mută în organizație”, pe un task personal deschis fără `caz` (rândul din „Activitatea mea” și pagina taskului). Deschide aceeași alegere a destinației ca la punctul 6.

- În organizație se naște un task nou, cu cheia `mutat:<id-ul vechi>`, deci repetarea gestului nu face dubluri.
- Se duc: titlul, descrierea, termenul, ziua, durata și checklistul, cu bifele lui. Nu se duc comentariile, contribuțiile și istoricul.
- Taskul vechi se anulează cu „Mutat în Atelier Nord.” și ține minte unde: `mutat_in: { loc, task }` (cheie nouă, opțională, a taskului).
- Pagina serii îl spune ca mutat, nu ca anulat.
- Dacă taskul venea dintr-o propunere, mutarea se scrie și pe taskul rulării, ca asistentul să învețe.
- În chat, asistentul o face la cuvântul omului: `task.js muta <id> --in <organizatie>`.

Mutarea înapoi și cea dintre două organizații nu se fac acum.

## 8. Casa cazului

Metodologia 1.7, §5: un caz stă într-un singur loc.

**Proces ținut în alt sistem, fără legătură (de construit acum):**
- Omul poate deschide în founderOS un caz „în afara sistemului”. Pe placă, alegerea spune limpede: „Caz nou în Comandă · în afara MiniCRM”.
- Cazul ține minte: `in_afara: { sistem, raspuns, adresa, la, de }` (cheie nouă, opțională, a cazului). E fără ștafetă, chiar dacă procesul are activități în model.
- **Responsabilul procesului află imediat.** În „Activitatea mea” a lui apare o grupă calculată, „Lucrate în afara MiniCRM”, cu două gesturi pe rând: „L-am trecut în MiniCRM” (cu adresa, dacă vrea) și „Rămâne aici”. Programul nu face niciun task pentru asta.
- După răspuns, rândul dispare. Cazul arată „e și în MiniCRM ↗” sau „lucrat în afara MiniCRM”.
- Agentul Yobi numără: de la 3 cazuri în afara sistemului în 30 de zile, un gol „de lămurit” la proces. De aici, observația din Jurnal: organizația hotărăște unde stă procesul.
- Când omul are doar o bucată dintr-un caz care e deja în sistem, taskul lui e liber în organizație, cu trimiterea în descriere. Nu se deschide un caz.

**Cu legătură, asistentul care aduce sistemul echipei (etapa a doua, pe fiecare conector, la cuvântul lui Liviu):**
- Pagina dimineții citește ce are omul de făcut în sistemul echipei, cum îi citește emailul.
- Rândurile apar în „Activitatea mea” de pe Pagina omului, cu „din MiniCRM · de azi-dimineață” (hotărârea lui Liviu, 19 dec.). Vin din ultimul rezultat al rulării, ca agenda de pe placa Calendarului: pagina nu are conectorii omului. Nu se copiază nimic ca task.
- „Gata” se spune asistentului, în chat, iar el bifează în sistem, cu acordul omului.
- O comandă venită direct la om o deschide asistentul în sistem, la „da”-ul lui.
- Schimbă §21 („founderOS nu arată taskurile sistemului de lucru”) doar pentru ce are omul însuși de făcut acolo.

## 9. Două reparații mărunte

- **Sfârșitul ales, cu taskuri încă deschise.** Azi o decizie cu ieșire spre un sfârșit închide cazul pe loc, chiar dacă mai are taskuri deschise. De acum cazul ține minte sfârșitul ales și se închide la ultimul task, ca la ultima activitate.
- **Activitatea scoasă din proces, cu cazuri deschise.** Azi taskul se încheie, apoi vine o eroare. De acum încheierea trece curat: cazul rămâne deschis, răspunsul spune că activitatea nu mai e în proces, iar omul închide cazul sau pune un task. `model.js verifica` spune câte cazuri deschise stau pe o activitate scoasă.

## 10. Ce nu se face

- **Nicio activitate generică și nicio stare „pornit” a procesului.** Lipsa se ține ca lipsă (§2).
- **Niciun fel nou de utilizator.** Cazurile fără ștafetă sunt ale membrilor, adică ale fondatorilor și managerilor.
- **Rulările asistentului nu citesc organizațiile** (hotărârea din 10 dec. rămâne). Cazul îl alege omul pe placă.
- **Nicio copie a unui caz din alt sistem.**
- **Niciun task făcut de program pentru responsabilul procesului.** Doar grupa calculată.
- **Cazul fără ștafetă nu se închide singur.**
- **Placa nu oferă cazurile cu ștafetă.** Acelea se lucrează în Zona de lucru.
- **Nicio frână nouă.** Întrebarea „Închizi și cazul?” e o alegere pe pagină, nu o oprire.

## 11. Ce se schimbă în program

| Unde | Ce |
|---|---|
| `nucleu/cazuri.js` | deschiderea pe proces fără activități și „în afara sistemului”; cazul fără ștafetă nu se închide singur; sfârșitul ales așteaptă; activitatea scoasă |
| `nucleu/taskuri.js`, `task.js` | `mutat_in`; `task.js muta`; `unde` printre câmpurile de corectat ale propunerii; „Mă răzgândesc” în organizație |
| `nucleu/agentul.js` | `pentruCe` la propunere; păstrarea citită din alegere, nu din locul curent |
| `nucleu/pregatite.js` | `propus.pastreaza` cu destinație; rândurile de alegeri spun unde a ajuns taskul |
| `nucleu/contract.js`, `contract/` | „Activitatea mea” cu taskurile cazurilor fără ștafetă și grupa „în afara sistemului”; contractul 1.26; `contract/pe-scurt.md` |
| `nucleu/server-interfata.js` | scrierea în organizație fără proiect; mutarea; alegerea destinației |
| `nucleu/model.js` | cele trei goluri „de lămurit” (punctele 5, 8, 9) |
| `nucleu/activitate.js`, `setari` | sursa rândurilor din organizație; numele organizațiilor ținute minte |
| `interfete/baza/pagina/` | pastila destinației și alegerea ei; „Mută în organizație”; pagina procesului cu cazuri; pagina cazului; cutia din flux; „Închizi și cazul?” |
| `interfete/zona-de-lucru/` | nu arată cazurile fără ștafetă |
| `sabloane/procese/dimineata`, `seara` | rândul propunerii cu „pentru ce”; mutatul la seară |
| `sabloane/pachete/sistem-organizational` | 0.1.15: metodologia 1.7, „procesul din cazuri”, `schimbari.md` |
| `teste/` | câte unul pe scenariu și pe fiecare funcție care transformă date |

## 12. Ce se schimbă în specificație și în metodologie

**Metodologia 1.7** (scrisă, 19 dec.): cazul unui proces fără activități (§5, §8, §19, §20) și casa cazului (§5).

**Specificația**, la construcție: §3 (termenul „caz fără ștafetă”); §7 (Procesul, Cazul cu `in_afara`, Taskul cu `mutat_in`, taskul personal); §8 (mersul unui caz, punctele 1, 5a și 6; „Unde lucrează fiecare”; dimineața); §9 (alegerile); §13 („Activitatea mea”, placa asistentului, „Lucrul pregătit”, pagina procesului, fluxul); §17 (scenariile de mai jos); §19 (hotărârile din 19 dec.); §21; §22 (nivelul 2).

## 13. Scenariile

Numerotate de la S242, în §17.

**Cazul fără ștafetă**
- *S242. Primul caz.* Atelier Nord are procesul „Comandă”, fără activități. Ilinca deschide cazul „Comanda Brutăria Sud”. Cazul se naște fără taskuri, iar organizația rămâne la nivelul 2.
- *S243. Taskurile cazului.* Ilinca pune două taskuri în caz, unul al ei și unul al Mariei. Fiecare îl vede pe al ei în „Activitatea mea”, cu „din cazul «Comanda Brutăria Sud»”.
- *S244. Ultimul task.* Ilinca închide ultimul task deschis. Cazul rămâne deschis, iar pagina întreabă „Închizi și cazul?”. La „Închide cazul”, scrie rezultatul.
- *S245. Pagina procesului.* „Comandă” arată două cazuri deschise și trei închise, cu „Caz nou”. În flux, cutia e tot punctată și arată „2 cazuri”.
- *S246. Din cazuri, procesul.* După al cincilea caz închis, verificarea săptămânală a agentului Yobi îi spune Mariei, responsabila procesului, că procesul se poate scrie din cazuri.
- *S247. Procesul primește activități.* Maria scrie trei activități. Cazul deschis înainte rămâne cum era; cel nou primește taskul primei activități.
- *S248. Omul din afară.* Ilinca vrea să dea un task din caz unui coleg care nu e membru. Programul refuză și spune de ce.

**Propunerea și „Păstrează”**
- *S249. Păstrat într-un caz deschis.* Ada propune „Trimite oferta · → Atelier Nord: comanda Brutăria Sud”. Pe placă, pastila arată cazul deschis cu acest nume. La „Păstrează”, taskul e în Atelier Nord, în caz. (Înlocuiește S239.)
- *S250. Caz nou din placă.* Pentru „comanda Cofetăria Est” nu e niciun caz. Ilinca alege „Caz nou în Comandă”. „Păstrează” deschide cazul și pune taskul în el.
- *S251. Task liber.* Ilinca alege „Fără caz și fără proiect”. Taskul e în Atelier Nord, la „Fără proiect”.
- *S252. Destinația corectată.* Ada a pus „Personal”. Ilinca schimbă în Atelier Nord și alege „Nu acum”. A doua zi propunerea revine cu Atelier Nord.
- *S253. Ce rămâne personal.* Taskul din Atelier Nord nu are „email de la Brutăria Sud”. Pe Pagina omului, Ilinca vede sursa.
- *S254. O singură dată.* „Păstrează” apăsat de două ori face un singur task. Propunerea nu mai apare nici în personal.
- *S255. Asistentul învață.* A doua zi, textul rulării spune unde a ajuns taskul de ieri.
- *S256. Din cloud.* Ilinca păstrează de pe telefon. Taskul e în personal, cu „ține de Atelier Nord · Mută”.
- *S257. Mă răzgândesc.* Taskul păstrat în organizație, neatins, se anulează, cu tot cu cazul deschis pentru el.

**Mutarea**
- *S258. Mută în organizație.* Un task personal al Ilincăi trece în Atelier Nord, în caz. Cel vechi e anulat cu „Mutat în Atelier Nord.” și trimiterea.
- *S259. De două ori.* Gestul repetat nu face al doilea task.
- *S260. Ce nu se duce.* Comentariile rămân în personal; checklistul se duce cu bifele.

**Casa cazului**
- *S261. În afara sistemului.* „Comandă” stă în MiniCRM. Ilinca deschide cazul în founderOS, „în afara MiniCRM”. Maria îl vede imediat în „Activitatea mea”.
- *S262. L-am trecut.* Maria alege „L-am trecut în MiniCRM” și lipește adresa. Rândul dispare; cazul arată „e și în MiniCRM”.
- *S263. Se repetă.* La al treilea caz din afara sistemului în 30 de zile, verificarea agentului Yobi spune golul.
- *S264. Fără ușa deschisă din greșeală.* `caz.js deschide` pe un asemenea proces, fără cererea „în afara sistemului”, refuză ca azi și spune unde se lucrează.

**Reparațiile**
- *S265. Sfârșitul așteaptă.* O decizie duce la „client pierdut”, dar cazul mai are un task deschis. Cazul se închide la acel task, cu sfârșitul ales.
- *S266. Activitatea scoasă.* Taskul unei activități scoase se încheie fără eroare; cazul rămâne deschis, iar `model.js verifica` îl numără.

## 14. Etapele construcției

1. **Etapa întâi, dintr-o dată**: punctele 4–9, fără „asistentul care aduce sistemul echipei”. Aplicația 2.41.0, contractul 1.26, pachetul agentului Yobi 0.1.15.
2. **Etapa a doua**: asistentul care aduce sistemul echipei, pe fiecare conector de sistem de lucru. Începe cu MiniCRM, la cuvântul lui Liviu.

Proba, pe omul de probă (Ilinca, Atelier Nord), de la S242 la S266.

## 15. Ce a hotărât Liviu (16–19 dec.)

1. Proces cu cazuri, fără activitate generică: „nu venim cu lucruri false doar ca să rezolvăm o problemă”.
2. Cazurile acestea nu trec organizația la alt nivel.
3. Le lucrează doar fondatorii și managerii; niciun fel nou de utilizator.
4. Soluția e pentru toate organizațiile, cu omul care nu folosește sistemul echipei ca exemplu obișnuit.
5. Responsabilul procesului află imediat de un caz lucrat în afara sistemului.
6. Ce are omul de făcut în sistemul echipei apare ca rânduri în „Activitatea mea”.
7. Cele nouă alegeri de mai jos, confirmate; a noua, ca metodologie hotărâtă (1.7).

Alegerile confirmate: (1) cazul fără ștafetă îl închide omul, pagina întreabă la ultimul task; (2) sfârșitul ales așteaptă taskurile deschise; (3) pe placă, omul alege organizația și cazul deschis, cazul nou, proiectul sau taskul liber; (4) în organizație pleacă titlul și „pentru ce”; (5) „Mă răzgândesc” în organizație anulează, nu șterge; (6) mutarea: task nou, cel vechi anulat cu trimitere; (7) la scrierea procesului, cazurile deschise rămân cum sunt; (8) rulările citesc doar locul personal; (9) metodologia.

## 16. Alegerile arhitectului, rămase la „Da, A, construiește” (19 dec.)

1. **Pragurile**: 5 cazuri închise pentru „scrie procesul din cazuri”; 3 cazuri în afara sistemului în 30 de zile pentru gol. Numere în program, nu setări.
2. **Numele organizațiilor, ținute minte în locul personal**, ca rularea din cloud să pună și ea locul propunerii.
3. **„Pentru ce” stă după loc, pe același rând**: `→ Atelier Nord: comanda Brutăria Sud`.
4. **Păstrarea din cloud** face taskul în personal, cu „ține de … · Mută”, în loc să refuze.
5. **Placa oferă doar cazurile fără ștafetă.** Un task în plus la un caz cu ștafetă se pune din Zona de lucru.
6. **Trei chei noi, toate opționale**: `mutat_in` la task, `in_afara` și sfârșitul ales la caz.
7. **Pagina cazului e nouă în aplicația de bază.** Azi cazurile se văd doar în Zona de lucru.
8. **„L-am trecut în MiniCRM” nu închide cazul din founderOS**: rămân în el taskurile omului, cu trimiterea. Cazul nu mai e numărat ca abatere.
9. **Ce e ales din oficiu pe pastilă** (punctul 6): cazul care seamănă, apoi „caz nou” în procesul al cărui nume se regăsește, apoi „fără caz și fără proiect”.
10. **Alegerea destinației, varianta A a machetei**: o fereastră mică lângă pastilă, cu doi pași. Nu mută nimic pe pagină (la 1280×584 rămân vizibile toate cele 4 propuneri; cu varianta B, doar 2) și e aceeași piesă cu meniul „Altceva” de azi. Aleasă de Liviu pe machetă (19 dec.).
11. **Numele proceselor, în textul rulării**: lângă fiecare organizație, programul dă numele proceselor ei care primesc cazuri (ținute minte și în `setari.yaml`), iar „pentru ce” îl numește când munca ține limpede de unul; numele se prinde și în formele lui obișnuite. După proba pe viu (raportul 180).
12. **„Păstrează” din chat**: `task.js propuse`, `pastreaza <cheie> [--in <organizație> | --personal]` și `razgandeste <cheie>`; în organizație, task fără caz, iar cazul îl alege omul din pagină; un caz nou cerut de asistent e refuzat; `task.js muta --in` primește și numele. Asistentul află comenzile din fișa lui și, la oamenii care au deja locul (fișa lor nu se aduce la zi, iar pornirea nu mai are loc, §18), dintr-un rând pus de program acolo unde își deschide sertarele, doar când are propuneri nealese. După proba pe viu (raportul 180).
13. **Seara spune ce s-a păstrat azi într-o organizație**, cu locul lui, din rândurile alegerilor de azi date de program. După proba pe viu (raportul 180).

## 17. Machetele

`lucru/machete/u-index.html` le leagă pe toate trei (rapoartele 171–173):

- `u-1-drumul-unui-task.html`: diagrama, pe trei file: filmul organizației, drumul unui task propus, casa cazului.
- `u-2-pagina-omului.html`: placa asistentei cu pastila destinației, alegerea în variantele A și B, după „Păstrează”, păstrarea de pe telefon, „Activitatea mea” cu „Mută în organizație”, „Închizi și cazul?”, rândurile din MiniCRM (etapa a doua).
- `u-3-aplicatia-organizatiei.html`: fluxul cu numărul de cazuri pe cutia goală, pagina procesului cu cazuri, rândul „Scrie procesul din ele”, pagina cazului, grupa „Lucrate în afara MiniCRM” la responsabil, procesul după ce primește activități.

Întrebări rămase din machete, pentru construcție: fraza „Pornește când… Se termină cu…” lipsește la procesul fără activități; pagina cazului nu are „Lucrează cu agentul” și „Scrie o observație”; „Mută în organizație” apare la trecerea cu mouse-ul, deci pe telefon rămâne pe pagina taskului.

## Surse

- Observația `2026-12-16-taskuri-propuse-in-organizatie`, din Jurnalul atelierului.
- [Metodologia 1.7](<FounderOS_structura framework v1.7.md>), §5, §8, §19, §20.
- [Specificația](specificatie.md): §7, §8, §13, §19 (128, 147), §21, §22.
- Codul, citit pe 19 dec.: `nucleu/cazuri.js`, `agentul.js`, `pregatite.js`, `taskuri.js`, `activitate.js`, `contract.js`, `server-interfata.js`.
