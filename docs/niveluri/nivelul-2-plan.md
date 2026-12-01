---
id: founderos-v2-nivelul-2-plan
date: 2026-12-01
status: working
scope: os/founderos
---

# Nivelul 2, gata de dat unui client: imaginea întreagă

Ce înseamnă nivelul 2 e hotărât în [specificație](../specificatie.md), §22: organizația, cu Sistemul Operațional ca model, Sistemul de Creștere, Jurnalul Operațional cu sesiunea de Jurnal, rolurile, agentul Yobi și memoria organizației. Fără cazuri și fără agenți de rol: aceștia vin la nivelul 3. Documentul acesta spune ce lipsește ca nivelul 2 să fie „gata de dat unui client” (§22: patru piese, trei probe) și cum se probează. Proba adevărată e cerută de Liviu pe 1 dec.: întâi el, apoi Mădălina, pentru că lucrează amândoi în aceleași organizații.

## 1. Ce e deja și ce lipsește

| Partea | Ce e deja | Ce lipsește |
|---|---|---|
| Locul organizației | `loc-nou.js --fel organizatie`, cu macroprocesele, sistemele goale, repo Git și omul în `membri.yaml` | Agentul Yobi pus de la început; proiectul implementării (S55) |
| Mai mulți oameni | `membri.yaml`, sincronizarea Git la pornirea și la sfârșitul sesiunii, somnul organizației pe calculatorul administratorului agenților (cu discuțiile colegilor aduse din depozit), „Țin de <organizație>” | Intrarea unui coleg fără pași de Git; depozitul pe GitHub-ul adevărat, probat cu doi oameni |
| Aplicația founderOS | Cele patru capitole, „Activitatea mea”, diagrama procesului, „Schimbă vorbind”, pagina organizației și a memoriei ei | Vederea sesiunii de Jurnal (S62); strategia cu elementele ei și grupele „Fără …” (S55, S64); Rolurile refăcute (S68); pagina agentului Yobi (S67); asistentul în organizație; nivelul arătat (S66) |
| Jurnalul și responsabilii | Responsabilul cu urcarea, „de discutat”, sesiunea de Jurnal din chat (până pe 1 dec., „ședința”), cu urma ei | Vederea sesiunii de Jurnal în aplicație (numele nou e în program din 1 dec., raportul 110) |
| Agentul Yobi | Ciorna metodei ([metoda-yobi.md](../metoda-yobi.md)), cu 15 locuri `[de completat]` de la Mădălina | Pachetul agentului Yobi (`sistem-organizational`) întreg |
| Cele patru piese din §22 | Doar la nivelul 1 | Pagina dinaintea vizitei, ghidul adminului, comanda, verificarea |

## 2. Drumul, în patru scenarii

**A. Fondatorul face organizația** (Liviu, pe calculatorul lui; la un client, fondatorul, cu adminul lângă el). Nivelul 1 e complet pe calculator. În PowerShell:

```
node C:\founderos\program\instaleaza.js organizatie --nume "<Numele organizației>"
```

Comanda ia omul din locul personal (id-ul, numele), deci nu le mai cere. Face locul în `C:\founderos\organizatii\<id>`, cu el responsabil, admin și administrator al agenților. Pune agentul Yobi, pornit, cu titularul fondatorul și onboardingul de făcut, și somnul locului. Arată apoi lista nivelului 2, cu „Ce faci acum”. A doua rulare nu strică nimic.

Apoi, în aplicația Claude, un environment cu folderul organizației și propoziția de pe ecran, care îl cheamă pe agentul Yobi la onboarding. Agentul Yobi duce restul: promisiunea de valoare și fluxul de valoare (cum aduceți clienți, cum vindeți, cum executați), strategia (măcar titlul), proiectul implementării sub ea, colegii adăugați în `membri.yaml`, copia pe GitHub (depozitul privat gol, legat ca la nivelul 1, cu `instaleaza.js organizatie copie <adresa>`) și primul proces (S56).

**B. Colegul intră** (Mădălina, pe calculatorul ei). Fondatorul a pus-o în membri (prin agentul Yobi) și i-a dat acces la depozit pe GitHub. Ea are nivelul 1 complet. În PowerShell:

```
node C:\founderos\program\instaleaza.js intra <adresa depozitului>
```

Comanda clonează organizația în `C:\founderos\organizatii\<id>` și verifică trei lucruri, fiecare cu „ce faci acum” când nu merge:
- că omul din locul ei personal e în `membri.yaml`;
- că numele ei din Git se potrivește cu acel om (altfel semnăturile și taskurile ei poartă alt nume, ghidul de azi, pasul 9);
- că organizația are administratorul agenților pe alt calculator, deci ceasul ei nu rulează lucrul autonom al organizației.

Apoi deschide organizația în aplicația Claude, iar asistentul ei o însoțește acolo.

**C. Lucrul zilnic în doi.** Fiecare deschide aceeași organizație pe calculatorul lui. Sincronizarea aduce și trimite la fiecare sesiune. O observație pusă de Mădălina ajunge la responsabilul ei (S63) și apare în „Activitatea mea” a lui Liviu, cu numele organizației lângă ea (S57). Somnul organizației rulează noaptea pe calculatorul lui Liviu, cu discuțiile amândurora. Sesiunea de Jurnal o ține responsabilul organizației, din chat sau din aplicație (S62).

**D. Mai multe organizații comune.** Fiecare organizație e un depozit separat. Pentru fiecare se repetă A (o dată, de fondator) și B (o dată, de fiecare coleg). Pe Pagina omului, „Organizațiile mele” le arată pe toate, fiecare cu nivelul ei (S66).

## 3. Verificarea nivelului 2

Aceeași funcție ca la nivelul 1 (`nucleu/instalare.js`, `NIVELURI[2]`), pe fiecare organizație de pe calculator, arătată în trei locuri:
- `instaleaza.js stare`, care dă întâi nivelul 1, apoi câte o listă pe organizație;
- placa „Instalarea” din aplicația organizației;
- agentul Yobi, în onboarding.

Pașii sunt ai omului de la calculator: la fondator, toți; la coleg, cei marcați „și colegul”.

| Pasul | Urma |
|---|---|
| Nivelul 1, complet pe acest calculator (și colegul) | disc |
| Locul organizației, cu tine în membri (și colegul) | disc |
| Organizația deschisă în aplicația Claude (și colegul) | o sesiune pornită în loc |
| Numele tău din Git, același cu cel din membri (și colegul) | disc |
| Agentul Yobi pornit, cu onboardingul început | disc |
| Strategia și proiectul implementării | disc |
| Copia organizației pe GitHub, cu ultimul commit acolo (fără „dacă vrei” când sunt mai mulți membri) | disc |
| Fiecare coleg a lucrat aici: „<Nume>, ultimul commit pe <data>”; un coleg fără commit rămâne pas deschis | disc (autorii din Git) |
| Primul proces scris cu agentul Yobi și păstrat | disc |
| Somnul organizației a rulat o dată, pe calculatorul administratorului agenților | disc |

Nivelul 2 e „complet” pe o organizație când toți pașii ei sunt bifați. Sesiunea de Jurnal nu e pas: e lucrul obișnuit al organizației, nu instalare.

## 4. Agentul Yobi

Pachetul agentului Yobi, `sistem-organizational` 0.1 (până pe 1 dec. numit `metoda`), se face după rețeta `pachet-nou`, adusă la zi (T2), din ce e sigur:
- metodologia 1.3;
- [diagrama procesului](../diagrama-procesului.md);
- părțile întregi din `metoda-yobi.md`.

Din cele 15 locuri `[de completat]`, cartea Mădălinei („Jocul Antreprenorial”, 1 dec.) răspunde la nouă ([analiza](../jocul-antreprenorial-si-founderos.md) §7). Celelalte rămân întrebări în caietul lui, iar agentul Yobi le spune cinstit („aici nu știu încă felul vostru”) când ajunge la ele. Proba cu Liviu și Mădălina e și locul în care le completează Mădălina: ea e autoarea metodei. Răspunsurile ei intră în pachet ca 0.2, iar fără 0.2 nivelul 2 nu se dă unui client plătitor. Asta schimbă hotărârea din `metoda-yobi.md` („pachetul nu se face până când locurile goale nu sunt completate”). Din 1 dec., agentul Yobi e „agentul modelului”: ține și obiectele organizației (analiza, §9).

## 5. Ce se construiește, în ordine

Pornită pe 1 dec., după metodologia 1.4 (scrisă în aceeași zi). Fiecare tranșă are raportul ei în `lucru/rapoarte/`.

| Tranșa | Ce | Raportul | Starea |
|---|---|---|---|
| T1 | Numele din 1.4 în program: „sesiunea de Jurnal”, „diagrama procesului”, „agentul sistemului organizațional”, cu citirea numelor vechi | 110 | gata, în `main` și în instalarea lui Liviu (1 dec.; contractul 1.18, aplicația 2.21.0, Zona de lucru 1.10.0; 86 de fișiere). Id-ul tehnic al rolului e încă `metoda`; devine `sistem-organizational` la pachetul lui (T7) |
| T2 | Rețeta de făcut agenți, adusă la zi (rețeta 3): ce lipsește față de memoria agenților și față de lista lui Liviu (studiu, cărți, memorie, onboarding, rutine din datele onboardingului) | 111; 113 (programul); 117 (atelierul) | gata (1 dec.): programul în `main` și în instalare (frecvențele noi, `niciodata` cu `motiv`, frecvența a organizației, `doar_daca`, piesa `verificari`, `[de aflat: …]`); rețeta 3 în atelier, pe drumul `schimbarea-retetei` (cazul închis; observația o închide Liviu); `ssm-su` 3.2.0 și `retrospective` 0.3.0 publicate. De confirmat de Liviu: pragurile SSM și cine are ultimul cuvânt (raportul 117) |
| T3 | Comanda și verificarea: `instaleaza.js organizatie`, copia, `intra`, `NIVELURI[2]`, `stare` pe organizații | 112 | gata, în `main` (1 dec.; 879 de teste, proba pe doi oameni inventați cu un depozit `file://`). Rămase: lista nivelului 2 în aplicația organizației (cere machetă, T5), proiectul implementării pus ca ciornă, ghidurile (T8) |
| T4 | Obiectele organizației și promisiunea de valoare, în model: formatul, verificarea, contractul (mai jos) | 114 | gata, în `main` și în instalare (1 dec.; contractul 1.19, `model.js obiecte|obiect|promisiune`, șase goluri noi la „De lămurit”, S134–S136); paginile vin cu T5 |
| T5 | Machetele paginilor noi, pentru Liviu: obiectele, promisiunea, sesiunea de Jurnal, lista nivelului 2, pagina agentului Yobi | 115 | gata; alese de Liviu pe 1 dec. („Da, mergi pe ele”, pe recomandările arhitectului, mai jos) |
| T6a | Paginile din machete: promisiunea, obiectele, diagrama cu obiectele, sesiunea de Jurnal, lista nivelului 2, pagina agentului Yobi | 118 | în lucru (1 dec.) |
| T6b | Restul de la nivelul 2: strategia și grupele „Fără …”, Rolurile refăcute, asistentul în organizație, nivelul arătat; îndreptările pe T6a (sesiunea de Jurnal a responsabilului, „agentul Yobi” peste tot) | 120 | gata pe ramura `nivelul-2-restul` (1 dec.): contractul 1.21, aplicația 2.23.0, Zona de lucru 1.12.0; probat pe fictiv (Luciana și Sergiu, „Tipografia Delta”) |
| T7 | Pachetul agentului Yobi (`sistem-organizational`), după rețeta 3, în atelier: cunoașterea din metodologia 1.4 și din carte, onboardingul (promisiunea, fluxul de valoare, primul proces), procesele periodice (o dată pe săptămână și înaintea sesiunii de Jurnal), mandatul de mai jos; versiunea publicată vine cu programul | 119 | gata pe ramura `agentul-yobi` (1 dec.): 0.1.4 publicat în atelier și copiat în program; probat pe fictiv, cu și fără model; de confirmat de Liviu alegerile din raport |

**Machetele alese** (Liviu, 1 dec., pe recomandările arhitectului): promisiunea, **B** (câte o fișă pe profil de client); obiectele, **A** (lista pe rânduri); diagrama, **A** (obiectul și starea scrise pe săgeată; „✓ predare” sau „?” pe hotarul dintre benzi); sesiunea de Jurnal, **A** (observațiile câte una); lista nivelului 2, **A** (placa „Instalarea”, ca pe Pagina omului); agentul Yobi, **B** (fiecare lucru găsit lângă propunerea lui). Obiectele n-au rând în meniu (se deschid din Sistemul Operațional); în sesiunea de Jurnal, agentul Yobi propune o ieșire, cu motivul ei; promisiunea apare și pe prima pagină a organizației, într-un rând mic sub nume.

**Mandatul agentului Yobi** (Liviu, 1 dec.: „este bun”, apoi „Da, mergi pe ele” pe lista întreagă):
- **cu omul, în chat:** onboardingul organizației (promisiunea de valoare, fluxul de valoare cu cele trei întrebări, harta macroproceselor, strategia și proiectul implementării, colegii, copia pe GitHub); scrierea proceselor (traseul principal, verb și obiect, obiectele și predările, deciziile cu criterii, întrebările, punctele slabe ca observații); obiectele organizației; schimbarea unui proces (o conduce la nivelul 2, verifică forma de la nivelul 3); drumul până la o strategie; rolurile (fișa, titularii); sesiunea de Jurnal (o pregătește și propune o ieșire la fiecare observație); „Ești aici” pentru omul nou; observațiile despre founderOS; caietul lui;
- **singur** (excepție de la „nimic singur până la nivelul 5”, ca somnul: întreținerea frameworkului, nu munca organizației): verificarea din când în când (ontologia, Jurnalul, memoria, principiile; o dată pe săptămână, cu `doar_daca`) și pregătirea fiecărei sesiuni de Jurnal; din ele iese doar ce scrie: observații, propuneri, întrebări pentru responsabil;
- **doar cu acordul omului:** orice schimbare a modelului (procese, activități, obiecte, promisiunea, strategia, fișele rolurilor) și taskurile pentru oameni, pregătite „propuse”, păstrate de om cu un clic;
- **niciodată:** regulamentul, drepturile, membrii, mandatele altor agenți; cazurile și meseria organizației; nimic trimis în afara organizației; programul.
| T8 | Ghidurile nivelului 2 (înainte, adminul, varianta de email) și proba pe doi oameni inventați, cu un depozit `file://` între ei (scenariile A–D, S55–S57, S62–S64, S66–S68) | — | la urmă |

**Rețeta 3, hotărârile arhitectului** (Liviu, 1 dec.: „dacă rețeta simți nevoia să o actualizezi cu lucruri noi, să-mi spui și să o faci”; raportul 111):
- **în rețetă:** `putere` la fiecare carte; „are dreptate cartea” doar la `obliga`; cartea altcuiva scrisă pe limba noastră, cu trimitere; forma semnelor din program; memoria lăsată programului (fără „notez în caiet”, fără `memorie:` în fișă); „de la școală” în locul lui „pe de rost” pentru cunoașterea pachetului; piesa nouă `verificari` („ce verific aici și când”, umplută la onboarding, citită de rutină); **rutinele** (îndreptat de Liviu, 1 dec.): pachetul vine cu rutine generale, gata făcute, cu o frecvență obișnuită; la onboarding, agentul le potrivește organizației din ce a aflat, după regulile meseriei: schimbă frecvența (la SSM, o firmă sub 10 angajați poate merge semestrial, una de peste 250 lunar), oprește ce nu se aplică, adaugă rutine noi, fiecare cu motivul ei; o rutină oprită are frecvența **„niciodată”** (propunerea lui Liviu, 1 dec.), un singur mecanism în locul unui „pornit/oprit” separat: rutina rămâne în model, cu motivul, și se repornește schimbându-i frecvența; potrivirea continuă și după onboarding (firma trece de un prag, agentul o vede și schimbă rutina); cine are ultimul cuvânt, agentul singur sau omul cu un gest pe lucrul pregătit, se hotărăște în fiecare pachet; nimic din asta nu e un pas obligatoriu pentru om; la probă, o noapte de somn și costul unei rulări;
- **în program** (raportul 113, după T1): piesa `verificari`; cadența procesului trecută la alegerile locului; declanșatorul pe timp cu `doar_daca` (rutina pornește modelul doar când programul are ce arăta, ca frâna ceasului); un marcaj publicabil pentru golurile spuse cinstit, `[de aflat: …]`; avertismente în `pachet.js verifica`;
- **`ssm-su` 3.2.0**: `putere: obliga` pe cele 27 de cărți, semnele în forma programului, „Ce verific și când”, verificarea lunară pornită la onboarding;
- **pachetul agentului Yobi**: id-ul `sistem-organizational`; metodologia ca bibliotecă, cu `putere: sfatuieste` (nimic nu e obligatoriu, principiul 13) și verificată la fiecare versiune nouă, nu la o dată; `cunoastere/schema.md` doar trimis, nu copiat; făcut după rețetă în atelier, iar versiunea publicată vine cu programul, ca `loc-nou.js` să-l pună în orice organizație fără rețea; sesiunea de Jurnal devine un proces periodic al organizației, cu prima activitate „pregătirea”, a agentului Yobi. Ce face agentul Yobi singur se hotărăște la T7, cu Liviu.

Ordinea ține cont de fișierele comune: T1 atinge modelul, contractul și paginile, deci T4 vine după el; T3 stă în comanda de instalare și poate merge alături.

### Formatul obiectelor și al promisiunii (pentru T4)

Doar adăugiri; un proces scris azi rămâne valid.

- **Obiectul**: `operational/obiecte/<id>.md`, cu antet: `id`, `titlu`, `alte_nume` (listă), `stari` (listă de `{ id, titlu, criteriu }`), `unde` (text: sistemul de lucru, un dosar), `repere` (listă de căi din loc); în corp, ce înseamnă. Responsabilul nu se scrie: e al procesului care face obiectul, socotit de program.
- **Activitatea**: `intrare` și `rezultat` primesc, pe lângă textul de azi, forma `{ obiect, stare }` (sau o listă de astfel de forme). La `rezultat`, `criteriu_predare`, când rezultatul trece la alt rol. Textul liber rămâne citit ca până acum.
- **Decizia**: `criteriu`, opțional.
- **Promisiunea de valoare**: `promisiune.md`, în rădăcina locului de organizație, cu antet: `promisiunea`, `responsabil`, `revizuire`, `profiluri` (listă de `{ cui, nevoia, produsul, unicitatea, beneficiul }`).
- **Verificarea modelului** (fără model, ca azi; golurile merg la „De lămurit”, nu opresc nimic): obiect numit de o activitate și nescris; obiect pe care nu-l face nicio activitate; stare necunoscută; rezultat predat altui rol fără criteriu de predare; două obiecte cu același nume sau cu un nume comun în `alte_nume`.
- **Contractul**: lista obiectelor și promisiunea în modelul organizației, intrarea și rezultatul structurate; o zecimală nouă.

## 6. Probele lui Liviu

1. **Liviu, fondator.** Face prima organizație comună (scenariul A) și lucrează în ea câteva zile.
2. **Mădălina, colegă.** Intră în aceeași organizație de pe calculatorul ei (scenariul B). Lucrează în ea, completează cu agentul Yobi locurile metodei, iar o observație a ei trebuie să ajungă la Liviu.

Bifa „Trecut de Liviu” la nivelul 2 se pune după a doua. Ce n-a fost limpede se notează ca la nivelul 1: numărul pasului și ce scria pe ecran.

## 7. Hotărârile arhitectului (de confirmat sau de schimbat)

1. Omul, fondator sau coleg, se ia din locul personal de pe calculator; comanda nu-l mai întreabă.
2. Copia pe GitHub e obligatorie la o organizație cu mai mulți membri, fiindcă fără ea colegul nu are de unde intra.
3. Depozitul organizației stă, deocamdată, pe contul GitHub al fondatorului. Organizația GitHub a firmei rămâne în propunerea din 24 nov.
4. „Colegul a lucrat aici” se vede din autorii commiturilor, fără un fișier nou.
5. Agentul Yobi 0.1 se face acum, din carte și din metodologie, cu golurile rămase la vedere; 0.2 vine cu răspunsurile Mădălinei (punctul 4).
6. Sesiunea de Jurnal nu e pas de instalare.
