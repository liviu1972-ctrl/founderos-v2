# Contractul founderOS pentru interfețe (versiunea 1.31)

Forma datelor dintre program și orice interfață, vizuală sau nu (specificația, §13). O interfață e o variantă de afișare și de interacțiune peste acest contract: citește un instantaneu al locului și scrie doar prin lista de operații. Datele stau în fișierele locului, nu în interfață.

**1.5 (17 nov., diagrama procesului), doar adăugiri:** la `proces`, `dinAfara` (`[{ id, titlu }]`), `sfarsituri` (`[{ id, titlu, fel: rezultat | fara-rezultat, proces }]`, `proces` fiind cheia procesului la care trimite), `faze` (`[{ id, titlu, activitati }]`) și `goluri` (`[{ grav: opreste | lamurit, element, parte, intrebare }]`, calculate de program); la `subproces`, `rezultat`, `eticheta`, iar responsabilul (un rol) în `responsabil`; la `activitate`, `asteapta`, `decizie` (`{ intrebare, ia, iaDinAfara, iesiri: [{ eticheta, duce, subproces, sfarsit, proces }] }` sau null) și `pasiProcedurii` (`[{ numar, titlu, text }]`); la `caz`, `sfarsit`, `trimisIn`, `dinCaz`; la schimbări, `noi`; la `om`, `vedereProces` (`lista` sau `schema`). `task.incheie` primește `iesire` (eticheta ieșirii, cerută la o activitate cu decizie, cu reușită) și răspunde și cu `cazNou` (cazul deschis în procesul la care trimite sfârșitul sau ieșirea, sau null) și `mesaj` (unde se lucrează, când procesul acela nu e în baza, sau null).

**1.6 (17 nov., diagrama procesului, partea a doua), doar adăugiri:** golul are și `grav: nesigur` (ce a scris asistentul ghicind, cu întrebarea lui); două citiri noi, „Propunerile” și „Procesul la o dată”, mai jos. Exemplele au și `propuneri` și `procesLa`.

**1.7 (18 nov., proba cap-coadă, raportul 36a), doar adăugire:** la `om`, `aplicatie`: `founderos` (membrii founderOS, implicit) sau `zona-de-lucru` (omul are `aplicatie: zona-de-lucru` în `membri.yaml` și lucrează doar cazurile, în Zona de lucru). O interfață nu-i arată acestuia drumul spre founderOS (comutatorul, „Vezi în founderOS”).

**1.8 (19 nov., nivelul 1: Pagina omului și pagina asistentului, întâi pentru asistent; raportul 44a), doar adăugiri:** la `loc`, `nivel` (`{ numar, nume }`, nivelul de implementare socotit de program din ce există, nescris nicăieri: 1 locul personal; la o organizație, cel mai mare dintre 2–5 a cărui condiție e îndeplinită, specificația §13); la instantaneu, `instalare` (în locul personal, verificarea nivelului din `nucleu/instalare.js`: `{ nivel, complet, pasi: [{ id, titlu, stare: facut | de_facut, cum, optional, urma }] }`; altfel null); la `rol`, `unelte` (din fișă), `onboarding` (`de-facut`, `incheiat` sau null, din fișă), `onboardingPasi` (la asistentul personal din locul personal, pașii minimului din `cunoastere/profil/de-confirmat.md`, `[{ titlu, facut }]`; altfel null), `caiet` (`{ numar, note: [{ titlu, data }] }`: notele numărate și datate doar unde au titluri cu dată; altfel `numar` null și doar titlurile) și `cost` (luna în curs: `{ luna, total, faraCost, rulari: { numar, cost }, sesiuni: { numar, cost } }`, din `memorie/rulari/` și `memorie/interfata/`, fără discuțiile din chat); la `proces`, în `declansator`, `cand` (ora ca fereastră, gata scrisă: „în fiecare dimineață, între 7 și 9”), `ultimulRezultat` (la un proces cu declanșator automat: `{ la, rezultat, rezumat, text, agenda, task, propuse }`, din ultimul caz; `text` e pagina din folderul cazului, `agenda` rândurile ei care încep cu o oră, `propuse` partea „## Taskuri propuse”, fiecare cu `creare` și `pastrat`) și `urmatoareaRulare` (în locul personal, ziua din calendarul ceasului); la `task.creeaza`, `durataMin`. Adăugirile de nivel 2 din lista specificației (responsabilii, sesiunea de Jurnal, strategia cu elementele ei, biblioteca rolurilor) vin într-un contract următor (1.11).

**1.9 (20 nov., panoul de onboarding; raportul 47a), doar adăugire:** o citire nouă a serverului, `GET /server/profil`, în locul personal: modelul panoului „Ce a învățat <asistentul personal> despre tine” (`Panou`), mai jos. Instantaneul și operațiile nu se schimbă. Exemplele au și `panou`.

**1.10 (21 nov., afișarea; raportul 52a), doar adăugiri:** tema, mărimea textului și rândurile, alese de om o dată pentru tot calculatorul; citirea `GET /server/afisare` și scrierea `POST /server/afisare` (`Afisare`, `SchimbareAfisare`); foaia și scriptul pe care serverul le pune singur în fiecare pagină; regula pentru autorii de interfețe, mai jos, la „Afișarea (1.10)”, cu pragurile de lățime (`data-ingust`) și de înălțime (`data-scund`, raportul 53a). Instantaneul și operațiile nu se schimbă. Exemplele au și `afisare`.

| Fișier | Ce conține |
|---|---|
| [founderos.d.ts](founderos.d.ts) | Tipurile și operațiile. E sursa de adevăr; o interfață o importă direct. |
| [exemple.json](exemple.json) | Un instantaneu complet, fiecare operație cu intrarea și răspunsul ei și câte o eroare pe fiecare cod. Sunt făcute de program, pe exemplul de referință (Yobi). |
| [verifica.js](verifica.js) | Aceeași formă, ca date pe care programul le rulează fără compilator, și verificarea exemplelor: `node contract/verifica.js`. |
| [pe-scurt.md](pe-scurt.md) | Contractul pentru om (7 dec.): ce vede aplicația, ce poate face și ce nu, fiecare rând cu versiunea lui. Aplicația îl arată la „Contractul, pe scurt”. |

## Regulile

1. **Cheile sunt fără diacritice**, cu literă mică la început și majusculă la fiecare cuvânt următor (`felDeLucru`, `deschisLa`).
2. **Textele de afișat vin gata scrise**, în limba organizației (`loc.limba`): titlurile, numele actorilor, textul declanșatorului („lunar, în zi lucrătoare”), rândurile din istoricul unui task. Valorile închise (stări, feluri) sunt coduri; eticheta lor o alege interfața.
3. **Contractul are versiune**: `Instantaneu.contract`. O versiune mică a contractului doar adaugă, deci o interfață făcută pentru 1.x merge pe orice 1.y cu y ≥ x; una care cere altă cifră mare, sau o zecimală mai mare decât a programului, se oprește, nu ghicește (`compatibil` din `verifica.js`).
4. **Un singur fel de element**, pentru toate nivelurile. Elementele se deosebesc după `tip`, numele canonic din metodologie. Nu există coduri de nivel.
5. **Ierarhia e o trimitere**: fiecare element își numește părintele prin `parinte`. O interfață poate arăta doar procesele, doar activitățile sau tot, pe același contract.
6. **Nimic nu e obligatoriu.** Un arbore parțial e valid: proces fără macroproces, task fără caz și fără proiect, organizație fără nimic definit.
7. **Interfața nu scrie fișiere.** Scrie doar prin operațiile de mai jos, aceleași pe care le folosește sesiunea din chat prin comenzile programului (`task.js`, `caz.js`, `proiect.js`, `jurnal.js`).
8. **Versiunea elementului se verifică la scriere**: la task, proiect, livrabil și observație (din 1.1; în 1.0, doar la task). O schimbare trimite `versiune`, cea citită; dacă elementul s-a schimbat între timp, răspunsul e `conflict`, cu elementul de acum.
11. **Interfața nu știe de Git.** După o scriere reușită, operația salvează singură repo-ul locului (un commit); sincronizarea cu GitHub rămâne a hook-urilor locului.
9. **Erorile au cod.** Un câmp necunoscut sau protejat e refuzat, nu ignorat cu un succes aparent.
10. **Ce nu se poate citi nu dispare**: ajunge în `Instantaneu.erori`, cu calea fișierului.

## Elementul

```
Element { tip, cheie, id, titlu, parinte, stare, responsabil, divizie, versiune, cale, campuri }
```

- `cheie` e unică în instantaneu: `<tip>:<id>`. La subproces, activitate, etapă și livrabil, `id` e compus: `<proces sau proiect>/<nume>` (`activitate:ofertare/redactare`, `livrabil:implementare-crm/lista-campuri`).
- `parinte` e cheia unui element din același instantaneu, sau `null`.
- `stare` e a tipului (tabelul de mai jos); la tipurile fără stare e `null`.
- `responsabil` e un actor (`om:<id>`, `rol:<id>`, `asistent:<om>`) care se găsește în `Instantaneu.actori`, sau `null`.
- `divizie` e id-ul diviziei elementului, a lui sau moștenită de la procesul ori proiectul lui. Divizia e câmp, nu părinte: apariția unei divizii nu mută nimic în arbore.
- `versiune` e un număr la task, proiect, livrabil și observație, și `null` la restul.
- `cale` e fișierul elementului, relativ la loc. Organizația, subprocesul și etapa nu au fișier propriu.
- `campuri` sunt câmpurile proprii tipului, toate prezente (cu `null` unde nu e nimic).

| `tip` | Părintele | `stare` | `responsabil` | Ce are în `campuri` |
|---|---|---|---|---|
| `organizatie` | nimic | | | felul locului (`personal` sau `organizatie`), limba; din 1.19, `promisiune` și `goluri` |
| `divizie` | organizația | | responsabilul diviziei | |
| `macroproces` | organizația | | | codul (`MP01`), scopul; din 1.23, `flux` (ordinea fluxului, mai jos), sau null |
| `proces` | macroprocesul, altfel organizația (un proces despre founderOS, mereu organizația) | `activ`, `pauza`, `proba` | | rezultatul, declanșatorul (cu textul lui gata scris), gazda; din 1.4, `sistemDeLucru` (`{ id, nume, adresa }`: unde se lucrează cazurile; la baza, „Zona de lucru”, fără adresă), `grup` (`founderos` sau null) și `cazuriDeschise` (în baza, numărul lor; la alt sistem, null); din 1.8, `declansator.cand`, `ultimulRezultat` și `urmatoareaRulare` (ce face singur un asistent) |
| `subproces` | procesul | | | condiția, în cuvinte, și activitatea după care poate urma; din 1.3, `apoi`, activitatea de la care continuă ștafeta după el (o întoarcere) |
| `activitate` | subprocesul ei, altfel procesul | | rolul | rolul, felul de lucru (`manual`, `asistat`, `autonom`), intrarea, rezultatul, pașii, procedura; din 1.19, `intrari`, `rezultate` (obiectele în stările lor) și `criteriuPredare` |
| `caz` | procesul | `deschis`, `inchis`, `anulat` | | declanșatorul, cine și când l-a deschis, când s-a închis, rezultatul, subprocesele aplicate, taskurile, contextul; din 1.2, fișierele din folderul cazului (`cale`, `nume`, `marime`, și `text` la cele text de cel mult 64 KB) |
| `strategie` | organizația | din 1.15: `activa`, `pauza`, `incheiata` | din 1.15, responsabilul | descrierea; din 1.4 are versiune, fiindcă se scrie prin contract; din 1.15, direcția, „De ce”, obiectivul, măsura, ținta, orizontul și revizuirea |
| `proiect` | strategia, altfel organizația | `propus`, `activ`, `incheiat`, `oprit` | responsabilul | obiectivul, începutul, condițiile de finalizare, când s-a închis, decizia; din 1.17, termenul promis și, la unul pregătit de un asistent, `pregatit`, `din`, `revine`, `lasat`, `razgandire`, `alegeri` |
| `etapa` | proiectul | | | |
| `livrabil` | etapa lui, altfel proiectul | `de_facut`, `in_lucru`, `de_acceptat`, `acceptat`, `anulat`; din 1.17, `propus` | responsabilul | termenul, criteriile de acceptare, pașii, textul |
| `task` | cazul, sau livrabilul, sau proiectul, sau nimic | `de_facut`, `in_lucru`, `asteapta`, `de_verificat`, `incheiata`, `anulata`; din 1.17, `propus` | responsabilul | contractul taskului, întreg: legăturile (`caz`, `activitate`, `proiect`, `livrabil`), checklistul, comentariile, contribuțiile, istoricul; felul de lucru dedus |
| `observatie` | nimic | `noua`, `analizata`, `de_discutat` (24 nov., fără versiune nouă: pusă pentru sesiunea de Jurnal), `inchisa` | | cine a scris-o, felul, despre ce (cheia elementului), urmarea, textul; din 1.4 (17 nov.), `subiect` (dat la scriere; titlul elementului e subiectul, altfel începutul textului) |
| `rol` | organizația | `pornit`, `pregatit` | titularul (primul) | personajul, funcția, de ce se ocupă, titularul, dacă are asistent, mandatul (face singur, întreabă omul, nu face); din 1.2, `text`, fișa întreagă fără antet; din 1.4 (17 nov.), `titulari` (toți, în ordinea din fișă; `titular` e primul) și `pachet` (`<id>@<versiune>`, sau null la un rol scris în organizație); din 1.8, `unelte`, `onboarding`, `onboardingPasi`, `caiet` și `cost` (pagina asistentului); în 1.11 (22 nov., fără versiune nouă), `gen`: `feminin`, `masculin` sau null, din `gen:` al fișei (null: interfața îl ghicește din prenume); tot în 1.11 (22 nov., fără versiune nouă), `imagine`: fața asistentului, adresa relativă de la care pagina ia poza pusă lângă fișă (`roluri/<rol>/poza.png`, sau `.jpg`, `.jpeg`, `.webp`), `/server/poza/<rol>?v=<ștampila fișierului>`, sau null fără poză, peste 2 MB sau când nu e fișier obișnuit (interfața arată litera; `poza:` din fișă e adresa pentru Slack, alt lucru); în 1.22 (10 dec., fără versiune nouă), `gazda`: gazda asistentului, `gazda:` din fișă, sau null (organizația) |
| `obiect` (1.19) | organizația | | socotit: al procesului care îl face (primul), altfel al organizației | celelalte nume, ce înseamnă, stările (cu criteriul), unde se ține, reperele, activitățile care îl fac și îl primesc |

Câteva lămuriri:

- **Subprocesul** are titlul scris în proces (`titlu`, din 1.4, 17 nov.); fără el, titlul e id-ul. **Etapa** are titlul scris în proiect (`{ id, titlu }`, din 1.4); scrisă doar cu id-ul, titlul e id-ul.
- **Felul de lucru** se declară la activitate. La task e dedus din responsabil: `autonom` când responsabilul e un rol, altfel `om` (manual sau asistat). Nu e un câmp de ales pe ecran.
- **Taskul** își păstrează contractul (`task-v1`) întreg. Câmpurile comune (id, titlu, stare, responsabil, versiune, cale) stau o singură dată, în forma comună.
- **Observația** nu are părinte: Jurnalul Operațional nu e un nivel al ierarhiei. `despre` e cheia elementului la care se referă și poate numi un element care nu e în instantaneu (șters, sau închis de mult).
- **O trimitere care nu duce nicăieri nu se inventează.** Procesul cu un macroproces care nu există urcă la organizație; taskul unui caz care nu mai există rămâne fără părinte. Lipsa apare în `erori`.
- **Frații se afișează în ordinea din `elemente`**: activitățile în ordinea procesului (subprocesul, după activitatea lui `dupa`), etapele în ordinea proiectului, livrabilele după termen, cazurile și observațiile de la cele mai noi, taskurile în ordinea în care au apărut.

## Instantaneul

```
Instantaneu { contract, la, loc: { id, nume, fel, limba, repetitie, proba, nivel }, om: { id, nume, primaPagina }, elemente, actori, vederi, rulari, schimbari, instalare, operatiiPregatite, memorieOrganizatie, dimineata, erori }
```

- `om` e omul de la calculator. `primaPagina` (1.4): vederea primei pagini pe care a ales-o, `cerere` sau `placi`, din `personal\setari.yaml`; o scrie serverul interfeței (`POST /server/setari`), nu pagina. `agentPersonal` (1.4, 17 nov.): asistentul personal al omului, din locul lui personal (`{ rol, personaj, functie }`, cu `rol` = `personal-asistent`), sau null; o interfață îl pornește pe ce e al omului, cu sesiunea din pagină. `agentiPersonali` (1.24): toți asistenții omului porniți ai omului, asistentul personal întâi, în aceeași formă (mai jos, la 1.24). `aplicatie` (1.7): `founderos` sau `zona-de-lucru`, din rândul omului în `membri.yaml` (fără rând sau fără câmp, `founderos`).
- `schimbari` (1.4): ce s-a schimbat în Sistemul Operațional (procese, activități, macroprocese), din istoricul Git, în aceeași fereastră de zile ca elementele închise, cele mai noi întâi: `{ la, cine, cum, autonom, elemente, subiect, commit }`, ca în raportul lunar. `elemente` sunt cheile atinse; unul șters între timp poate lipsi din instantaneu.
- `loc.proba` (1.2): organizația e una de probă, inventată (`proba: true` în `loc.yaml`).
- `loc.nivel` (1.8): nivelul de implementare, `{ numar, nume }`, socotit de program (specificația §13): 1 „Asistentul personal” în locul personal; la o organizație, 2 „Organizația”, 3 „Asistenții specialiști” (un rol cu asistent, pornit, altul decât asistentul de sistem), 4 „Execuția asistată” (un caz din baza, cu un task încheiat al unei activități asistate), 5 „Execuția autonomă” (o activitate autonomă într-un proces activ). Procesele despre founderOS nu se socotesc. Nu e o setare și nu se scrie nicăieri.
- `instalare` (1.8): în locul personal, verificarea nivelului (§22), aceeași pe care o arată `instaleaza.js stare` și pe care o citește asistentul personal; doar arată, nu oprește nimic. Altfel null.
- `inlocuiri` (1.3), la task, proiect, livrabil și observație: schimbările unui om înlocuite la unirea a două calculatoare (același câmp, schimbat de doi oameni înainte să sincronizeze; a rămas varianta mai nouă): `{ id, la, camp, valoare, pentru, inlocuitDe, vazuta, text }`. `text` e gata scris pentru `pentru`. Cele nevăzute ale omului se arată la „Te așteaptă”, până la `inlocuire.vazuta`.
- `rulari` (1.2): rulările autonome ale asistenților, din `memorie/rulari/`, cele mai noi întâi, din aceeași fereastră de zile ca elementele închise: `{ la, proces, activitate, rol, rezultat, task, cost, rezumat }`. `activitate` e a taskului la ștafetă; `rol` e al activității rulate; `task` e cheia taskului rulării.
- `actori` dă numele de afișat: oamenii locului, rolurile lui și asistenții personali ai oamenilor.
- `erori` sunt fișierele care nu s-au putut citi și ce ar face programul să greșească (o activitate numită în proces care nu are fișier, un rol fără fișă), fiecare cu `cale` și `mesaj`.

**Vederile** sunt cele patru din metodologie și „taskurile mele”. Fiecare e lista cheilor rădăcinilor ei, în ordinea de afișat; de la ele se coboară prin `parinte`.

| Vedere | Rădăcinile |
|---|---|
| `operational` (Sistemul Operațional) | macroprocesele, apoi procesele fără macroproces |
| `crestere` (Sistemul de Creștere) | strategiile, apoi proiectele fără strategie |
| `jurnal` (Jurnalul Operațional) | observațiile, cele mai noi întâi |
| `roluri` (Roluri și asistenți) | rolurile pornite, apoi cele pregătite |
| `taskurileMele` | taskurile deschise de care răspunde omul de la calculator: întâi termenul cel mai apropiat, apoi prioritatea |
| `activitateaMea` (1.4) | doar ce ține de conducere, pentru omul de la calculator, în ordinea în care cer o hotărâre: observațiile de analizat (cele noi întâi; toate pentru un admin, iar pentru alt membru doar cele despre procesele și activitățile rolurilor lui și despre proiectele și livrabilele de care răspunde), livrabilele de acceptat din proiectele lui, taskurile lui din afara cazurilor (născute din observații, din livrabile, libere) și cele ale proceselor despre founderOS, livrabilele lui deschise, proiectele lui propuse sau active. Nimic din cazurile organizației |

Taskurile fără părinte ale altor oameni nu sunt în nicio vedere; se iau din `elemente`, după `tip`.

**Ce intră.** Implicit, elementele deschise și cele închise în ultimele 30 de zile (taskuri, cazuri, proiecte, livrabile, observații). Părintele unui element e mereu în instantaneu, oricât de vechi. Modelul (macroprocese, procese, activități, strategii, roluri) intră întotdeauna. Cu `--inchise <zile>` se schimbă numărul de zile; cu `--tot` intră tot, și taskurile din coș (cele cu `cos`, aduse din v1).

## Operațiile

Lista e fixă. Intrarea e un obiect JSON; `null` la un câmp opțional înseamnă „nimic”.

| Operația | Ce face | Cere | Poate primi |
|---|---|---|---|
| `task.creeaza` | Creează un task: liber, într-un caz sau într-un proiect | `titlu`, `responsabil` | `caz`, `activitate`, `proiect`, `livrabil`, `descriere`, `pasi`, `termen`, `ziLucru`, `durataMin` (1.8), `solicitant`, `continua`, `verificator`, `participanti`, `prioritate`, `fel`, `criteriu`, `creare` |
| `task.modifica` | Schimbă câmpuri; un task închis se redeschide cu o stare deschisă | `id`, `versiune` | `titlu`, `descriere`, `caz`, `activitate`, `proiect`, `livrabil`, `responsabil`, `participanti`, `solicitant`, `continua`, `inceput`, `ziLucru`, `termen`, `durataMin`, `prioritate`, `fel`, `stare`, `motiv`, `verificator`, `criteriu`, `cerinte`, `cerere`, `blocataDe`, `ordine`, `recurenta` |
| `task.pas` | Adaugă un pas în checklist; cu `pas`, îl corectează sau îl scoate | `id`, `versiune` | `text`, `executant`, `zi`, `lista`, `pas`, `sterge` |
| `task.bifeaza` | Bifează un pas sau, cu `gata: false`, îl debifează | `id`, `versiune`, `pas` | `gata` |
| `task.comenteaza` | Adaugă un comentariu | `id`, `text` | `mentiuni` |
| `task.contribuie` | Scrie o contribuție: ce a adus cineva în task | `id`, `rezumat` | `stare`, `pas`, `materiale`, `agent` |
| `task.incheie` | Încheie taskul: `reusita`, `nereusita` sau `anulata` | `id`, `versiune`, `rezultat` | `explicatie`, `subprocese`, `iesire` (1.5), `cheama` (1.30) |
| `caz.deschide` | Deschide un caz și creează taskul primei activități; 1.26: la un proces fără activități sau cu `inAfara`, fără task | `proces`, `titlu` | `context`, `inAfara` (1.26), `prin` (1.29) |
| `caz.inchide` | Închide un caz înainte de capăt, cu rezultatul lui | `id`, `rezultat` | |
| `caz.anuleaza` | Anulează un caz și taskurile lui deschise | `id`, `explicatie` | |
| `caz.inAfara` | 1.26: răspunsul responsabilului procesului la un caz lucrat în afara sistemului; doar un om | `id` | `raspuns` (`trecut`, `ramane` sau null), `adresa` |
| `proiect.creeaza` | Creează un proiect | `titlu`, `responsabil` | `id`, `strategie`, `divizie`, `stare`, `inceput`, `termen` (1.17), `conditiiFinalizare`, `etape`, `obiectiv`, `decizie` |
| `proiect.modifica` | Schimbă un proiect; închiderea cere `decizie`; 1.17: la unul pregătit, încă propus, `stare: activ` e „Pornește proiectul” | `id`, `versiune` | `titlu`, `responsabil`, `strategie`, `divizie`, `stare`, `inceput`, `termen` (1.17), `conditiiFinalizare`, `etape`, `obiectiv`, `decizie` |
| `livrabil.creeaza` | Creează un livrabil într-un proiect | `proiect`, `titlu` | `id`, `etapa`, `responsabil`, `termen`, `stare`, `criteriiAcceptare`, `pasi`, `text` |
| `livrabil.modifica` | Schimbă un livrabil | `id`, `versiune` | `titlu`, `etapa`, `responsabil`, `termen`, `stare`, `criteriiAcceptare`, `pasi`, `text` |
| `observatie.adauga` | Scrie o observație în Jurnalul Operațional | `text` | `fel`, `despre`, `subiect` |
| `observatie.analizeaza` | O observație nouă devine analizată | `id`, `versiune` | |
| `observatie.inchide` | Închide o observație cu ce a ieșit din ea | `id`, `versiune`, `urmare` | `legatura`; din 1.4, `lamurire` (textul lămuririi, păstrat în observație sub „## Lămurirea” și dat înapoi în `campuri.lamurire`) |
| `inlocuire.vazuta` | 1.3: omul înlocuit a văzut rândul; doar el îl marchează, fără versiune; răspunsul e elementul rândului | `cheie`, `id` | |
| `strategie.creeaza` | 1.4: creează o strategie | `titlu` | `id`, `descriere`; din 1.15, `responsabil`, `obiectiv`, `masura`, `tinta`, `orizont`, `revizuire`, `stare`, `directia`, `deCe` |
| `strategie.modifica` | 1.4: schimbă titlul sau descrierea unei strategii; din 1.15, și elementele ei (un text gol scoate câmpul) | `id`, `versiune` | `titlu`, `descriere`; din 1.15, aceleași ca la creare |
| `etapa.adauga` | 1.4: adaugă o etapă la sfârșitul etapelor proiectului; proiectul apare în `atinse` | `proiect`, `titlu` | `id`, `versiune` (a proiectului) |
| `etapa.modifica` | 1.4: schimbă titlul unei etape sau locul ei (`ordine`, de la 1); `id` e `<proiect>/<etapă>`, `versiune` e a proiectului | `id`, `versiune` | `titlu`, `ordine` |
| `operatie.executa`, `operatie.anuleaza` | 1.11: mai jos, la „Operațiile pregătite” | | |
| `observatie.alege` | 1.13: închide o observație care are alegeri cu una din ele (textul sau numărul); urmarea e „nimic” | `id`, `versiune`, `alegere` | |
| `dimineata.raspunde` | 1.13: închide un rând de dimineață al omului cu un cuvânt; mai jos, la „Memoria organizației” | `cheie`, `alegere` | |
| `tinde.du`, `tinde.inchide` | 1.13: „Țin de <organizație>”, din locul personal; mai jos | | `nume`, `toate`, `organizatie`, `din` |
| `propus.lasa` | 1.14: lasă fără task o propunere a unei rulări („Am făcut deja”, „Nu e cazul”) sau, fără alegere, o readuce; din 1.16, și „Nu acum”; din 1.17, și proiectul pregătit; din 1.20, „Rămâne de discutat” în sesiunea de Jurnal; mai jos | `cheie` | `alegere`; din 1.16, `motiv`, `pana`; din 1.17, `versiune` (a proiectului); din 1.20, `hotarare`, `auFost` |
| `propus.pastreaza` | 1.16: păstrează un lucru pregătit; 1.17: la proiect, „Pornește proiectul”; 1.20: în sesiunea de Jurnal, „Hotărăște”; mai jos, la „Lucrul pregătit” | `cheie` | din 1.17, `versiune`; din 1.20, `iesire`, `hotarare`, `task`, `auFost` |
| `propus.schimba` | 1.16: schimbă un lucru pregătit, pe loc sau cu bagheta; rămâne propus | `cheie`, `schimbari` | `prin`, `rand`; din 1.17, `versiune` |
| `propus.razgandeste` | 1.16: „Mă răzgândesc”: alegerea se anulează | `cheie` | din 1.17, `versiune` |
| `sesiuneJurnal.incheie` | 1.20: încheie sesiunea de Jurnal; urma nu se mai rescrie; mai jos, la „Paginile nivelului 2”; din 1.21, doar cine o ține | `id` | `note`, `auFost` |
| `observatie.deDiscutat` | 1.21: pune o observație deschisă „de discutat”, pentru sesiunea de Jurnal; mai jos | `id` | `versiune` |

- `id` e `id`-ul elementului, așa cum vine în instantaneu. La `livrabil.modifica` e deci cel compus, `<proiect>/<livrabil>`. La creare, `id` e numele nou (la livrabil, numele lui în proiect); fără el, iese din titlu.
- `task.modifica` primește doar o stare deschisă; încheierea și anularea se fac cu `task.incheie`. Explicația e obligatorie, în afară de reușită. Starea `asteapta` cere `motiv`.
- `task.comenteaza` și `task.contribuie` nu cer versiune: se adaugă, deci mai mulți pot scrie deodată.
- `creare` e cheia unei creări: aceeași cheie, reluată, întoarce același task, nu unul nou.
- La `task.incheie`, `subprocese` spune ce subprocese ale procesului se aplică de aici înainte în cazul taskului. Programul nu evaluează condiții: o spune cine închide taskul dinaintea subprocesului.

**Modelul organizației nu are operații de scriere.** Macroprocesele, procesele, subprocesele, activitățile, diviziile, rolurile și (din 1.19) obiectele și promisiunea de valoare le schimbă oamenii, cu asistentul, ca fișiere: din chat sau dintr-o sesiune a rolului pornită din aplicație, de pe proces sau activitate (§13). O interfață le arată; cine vede ceva de schimbat scrie o observație. O operație pe un asemenea tip (`proces.modifica`) primește `interzis`. Strategia și etapa au operații din 1.4. `task.trimite` (taskul trimis unui om care nu e membru) e în specificație, dar e tranșa B: nu e în 1.4.
- O deschidere de caz la un proces din alt sistem de lucru (`sistemDeLucru.id` nu e `baza`) dă `validare`, cu sistemul și adresa în mesaj: cazurile se deschid acolo.

### Răspunsul

```
{ element, atinse, sterse }
```

- `element` e elementul creat sau schimbat, în forma `Element`.
- `atinse` sunt celelalte elemente a căror formă s-a schimbat sau care au apărut: taskul următor, cazul care a înaintat, etapele unui proiect nou, taskurile anulate odată cu un caz.
- `sterse` sunt cheile elementelor care nu mai există (o etapă scoasă din proiect).

O interfață care ține un instantaneu îl aduce la zi din aceste trei, fără să-l recitească.

Două operații au ceva în plus:

- `task.incheie` întoarce și `urmator` (taskul activității următoare, sau `null`) și `cazInchis`. La un task fără caz, sau încheiat altfel decât cu reușită, sunt `null` și `false`.
- `caz.deschide` întoarce și `task`, taskul primei activități.

### Erorile

```
{ eroare: { cod, mesaj, camp, actual } }
```

| `cod` | Când |
|---|---|
| `validare` | Câmp necunoscut, valoare greșită, câmp obligatoriu lipsă, operație necunoscută |
| `conflict` | Versiunea trimisă nu mai e cea de acum; la creare, id-ul sau cheia creării sunt folosite deja |
| `interzis` | Câmp al elementului pe care operația nu-l scrie (`istoric`, `inchisLa`); operație pe modelul organizației |
| `inexistent` | Elementul numit nu există |
| `indisponibil` | Programul nu poate scrie acum: locul e blocat de altă scriere, un fișier nu se poate citi |

- `mesaj` e gata de afișat.
- `camp` e câmpul intrării la care se referă eroarea, când se știe; altfel `null`. La o operație necunoscută e `operatie`.
- `actual` vine doar la `conflict`: elementul așa cum e acum. Interfața păstrează ciorna omului și arată diferența.
- **Cheia veche** (13 dec., fără versiune nouă, ca `gazda` la 1.22): serverul unui loc se repornește singur după aducerea la zi a programului, cu o cheie nouă. O cerere cu cheia paginii lipsă sau veche primește 403, `interzis`, cu `camp: 'cheie'`. O interfață proprie face la fel ca aplicația founderOS: la 403 cu `camp: 'cheie'`, pagina se reîncarcă (o dată, dacă nu s-ar pierde nimic scris de om; altfel îi spune să reîncarce). `GET /server/sanatate` spune și `program` (semnul programului cu care a pornit serverul) și `lucreaza`, pentru pornirea sesiunii; o interfață nu le folosește.

O operație refuzată nu schimbă nimic. O singură excepție: la `task.incheie`, dacă ștafeta cazului nu poate continua (activitatea următoare lipsește din model), taskul rămâne încheiat, iar eroarea spune de ce; aceeași încheiere, reluată cu versiunea nouă, duce ștafeta la capăt.

### Cine scrie

Autorul unei scrieri se dă lângă intrare: `de` (`om:<id>`, `rol:<id>`), cu `sesiune`, `rol` și `client` (numele interfeței), opționale. La comandă stau în același JSON cu intrarea. Fără `de`, scrie omul de la calculator.

## Comanda

```
node contract.js instantaneu [--inchise <zile>] [--tot] [--loc <cale>]
node contract.js operatii
node contract.js operatie <nume> '<json>' [--loc <cale>]
node contract.js versiune
node contract.js gesturi [--tabel]
```

Răspunsul e JSON. La o eroare, forma e cea de mai sus, iar comanda iese cu codul 1. Fără `--loc`, locul e folderul curent.

## Propunerile și procesul la o dată (1.6)

Două citiri ale serverului local, pentru diagrama procesului; nu sunt operații, fiindcă nu scriu nimic.

- `GET /contract/propuneri` → `{ contract, propuneri: Propunere[] }`: propunerile omului de la calculator (schimbări ale modelului făcute de asistent din aplicație, încă nepăstrate) și cele trimise ca observație de un membru fără dreptul de a păstra, atașate observațiilor deschise. O propunere are procesul, cine a cerut-o, starea asistentului (`lucreaza`, `gata`, `eroare`), un rând cu ce s-a schimbat (`rezumat`), conversația, `elemente` (procesul, activitățile și subprocesele așa cum ar fi după), `erori` (ce n-ar merge), `schimbate` (căile din loc), `observatie` și `poatePastra` (omul de la calculator e administrator). Diferența față de modelul de acum o calculează interfața, comparând `elemente` cu instantaneul.
- `GET /contract/proces-la?proces=<id>&la=<AAAA-LL-ZZ | AAAA-LL-ZZTHH:MM>` → `ProcesLa`: procesul, activitățile și subprocesele lui așa cum erau la sfârșitul acelei zile (sau la acel minut, în ora calculatorului), din istoricul Git al locului, cu commitul de atunci. `inexistent` când procesul nu exista atunci; `validare` la o zi greșită.

Păstrarea, renunțarea și trimiterea ca observație nu sunt în contract: scriu modelul, care nu se scrie prin operații (§13); le face serverul aplicației (`/server/propunere/<id>/pastreaza`, `renunta`, `trimite`).

## Panoul de onboarding (1.9)

O citire a serverului local, doar în locul personal (în altă organizație, `inexistent`): `GET /server/profil` → `Panou`. Nu scrie nimic. Omul vorbește cu asistentul personal în chat; asistentul personal scrie profilul (`cunoastere/profil/*.md`, rânduri cu formă fixă) și cifrele, prin comenzile programului (`cunoastere/profil/cifre.yaml`); panoul le arată, deci pornește gol și se umple. Programul face modelul în `nucleu/profil.js`.

- Zonele: `minim` (cei șapte pași, cu numele de pe ecran: Sursele, Cine ești, Cum lucrezi, Prioritățile, Testul vocii, Fundația, Primul câștig; `gata`, `acum`, `nu`), `unelte` (patru: email, calendar, drive, whatsapp), `citit` (emailurile pe ani, calendarul, costul în tokeni pe surse, inventarul WhatsApp, limitele citirii), `cine` (organizațiile și proiectele omului, cu ce face în fiecare; din 1.24, Miza și Misiunea lui), `oameni` (numele cum le spune omul și rolul, organizația, categoria, emailurile, anii, „și pe WhatsApp”), `timp` (procentele pe proiecte și domenii, observațiile, promisiunile cu „cui” și „până la”), `lucru`, `voce` (cifrele măsurate, cum scrie fiecărei categorii, mostrele pe email și pe WhatsApp), `whatsapp` (grupurile cu felul lor și la ce le folosește omul, cei mai deși în doi, ce nu se citește, registrul informal măsurat), `prioritati`, `test`, `fundatie`, `castig`. O zonă fără date e null; o listă fără rânduri e goală.
- O **afirmație** are `text`, `stare` (`dedus` = de confirmat, `confirmat`, `corectat` = corectat de om, cu `vechi`, textul dinainte, de arătat tăiat, `spus` = spus de om, `respins`, `facut`), `sursa` („de unde știu”) și `la` (ziua). `stare` null: un rând fără formă, de arătat ca text simplu.
- Cifrele sunt numere (procentele, întregi de la 0 la 100); `ore` are 24 de numere, mesajele pe oră. Nimic nu are telefoane, adrese, căi de pe calculator sau texte scrise de alții; `test.texte` are textul doar cât testul vocii e pe calculator.

## Afișarea (1.10)

Trei alegeri ale omului, aceleași în toate interfețele de pe calculator (interfața de bază, Zona de lucru, orice interfață dintr-un pachet): **tema** (`aparat`, „Ca aparatul”; `zi`; `noapte`), **mărimea textului** (`mica` 88%, `normala` 100%, `mare` 112,5%, `foarte-mare` 125% din litera browserului) și **rândurile** (`dens` ×0,5, `compact` ×0,75, `aerisit` ×1, doar spațiile). Cât omul n-a ales, alege programul: pe un ecran mai îngust de 1700 de pixeli CSS (`screen.width`), „mică” și „compact”; altfel „normală” și „aerisit”; tema, ca aparatul. Fiecare alegere se ține separat; null o întoarce la program. Treptele, numele lor și numerele stau într-un singur loc, în program (`nucleu/afisare.js`), și vin în răspunsul citirii.

- **Unde se ține:** pe calculator, nu pe om și nu în Git: un fișier în folderul de stare al programului, același pentru toate locurile și pentru amândouă aplicațiile. Nu în browser: fiecare loc are alt port, deci altă origine.
- **Citirea și scrierea:** `GET /server/afisare` → `Afisare` (`alese`, `trepte`, `pornire`); `POST /server/afisare` cu `SchimbareAfisare` (doar ce se schimbă; `{ tema: null, marime: null, randuri: null }` e „ca la început”) → `Afisare`. Cu aceleași apărări ca operațiile: cheia paginii (`x-cheie`), originea, gazda. O alegere sau o valoare necunoscută: `validare`.
- **Ce pune serverul în pagină:** în `<head>`-ul oricărui `index.html` pe care îl servește, imediat după `<head>` și deci înaintea foilor interfeței: cheia (`meta founderos-cheie`), `/server/afisare.css` și `/server/afisare.js`. Foaia pune litera rădăcinii pe fiecare `data-marime`, `--k-rand` pe fiecare `data-randuri` și `color-scheme` pe `data-tema`. Scriptul (blocant, fără dependențe) pune pe `<html>`, înainte de primul desen, `data-tema` rezolvată (`zi` sau `noapte`; la „ca aparatul” urmărește aparatul), `data-marime`, `data-randuri`, `data-ingust` (pragurile 480, 640, 768, 900, 1024, 1280 peste care fereastra nu trece, socotită la litera normală: lățimea ei împărțită la mărime) și `data-scund` (la fel pe înălțime: pragul 860; gol pe un ecran înalt). Amândouă se refac la schimbarea mărimii ferestrei și a literei. Dă paginii `window.Afisare`: `stare()` (pe fiecare alegere `valoare`, `nume`, `deOm`, `program`, `trepte`; la temă și `acum`), `alege(fel, valoare)`, `inapoi()` și `laSchimbare(fn)`. Schimbarea se vede pe loc și se scrie pe calculator.

**Regula pentru autorii de interfețe** (o verifică `node interfata.js verifica` la orice pachet care cere 1.10 sau mai nou):

1. Mărimile se scriu în `rem` (16 px = 1 rem la „normală”), ca toată pagina să crească cu litera omului.
2. Spațiile (padding, gap, margini, înălțimea minimă a plăcilor și a rândurilor) se înmulțesc cu `var(--k-rand)`: `calc(.75rem * var(--k-rand))`, sau printr-o scară de spații definită o singură dată așa.
3. Culorile de noapte stau sub `:root[data-tema="noapte"]`. Fără `@media (prefers-color-scheme)`: tema o alege omul, iar „ca aparatul” o rezolvă scriptul.
4. Nicio măsură în pixeli în afară de liniile de 1–2 px (chenare, contururi), umbre și pragurile de lățime. Un prag scris cu `@media (max-width: …px)` nu urmează litera: ca să urmeze, regula se scrie cu `:where(:root[data-ingust~="900"]) …` (aceeași specificitate). Pragurile `@container` se scriu în `rem` și urmează litera.
5. **Ecranul scund.** Pe înălțime, fără `@media (max-height)`: ce se strânge pe un ecran scund (un laptop la 125% sau 150%, o fereastră lângă chat) se scrie cu `:where(:root[data-scund~="860"]) …`. Pe un ecran scund, plăcile și capetele de deasupra conținutului se fac joase și stau pe un rând (numărul și numele pe aceeași linie; restul se poate ascunde), ca de la deschidere să se vadă conținutul. Un ecran înalt nu are pragul în atribut, deci nu vede nimic din regulile acestea.
6. O măsură care stă în geometria unui desen scalat întreg (un SVG cu `viewBox`, o diagramă desenată în unitățile ei) poate rămâne în pixeli, cu semnul `px:` într-un comentariu pe același rând (`/* px: în desen */`, `// px: geometria diagramei`). Desenul însuși își ia scara din litera rădăcinii.

## Operațiile pregătite (1.11)

**1.11 (21 nov.; §10, §11, §13; §19, 73), doar adăugiri.** Un conector propriu al omului (WhatsApp azi, apoi Instagram) pregătește operații cu efect în afară; operația e a conectorului, nu a interfeței, și se aprobă la fel din chat, din Pagina omului sau de pe un card din Slack.

- **Ce citește o interfață:** în instantaneul locului personal, `operatiiPregatite` (`OperatiePregatita[]`): conectorul, id-ul, amprenta, blocul de prezentare (`prezentare`, de arătat întocmai, ca text simplu: e exact ce pleacă), când a fost pregătită și când expiră. În orice alt loc, `null`. O listă care nu se poate citi (un conector oprit) e goală, nu o eroare.
- **Ce scrie:** `operatie.executa` (`conector`, `id`, `amprenta`) și `operatie.anuleaza` (`conector`, `id`). Răspunsul are `element: null` și operația la `operatie` (`OperatieFacuta`: starea și `deja`). Doar în locul personal și doar omul de la calculator (`de` lipsă sau `om:<el>`): altfel `interzis`. O amprentă care nu mai e a operației (blocul s-a schimbat după ce a fost arătat), o operație anulată sau expirată: `conflict`, nimic trimis. A doua executare nu repetă nimic: `deja: true`.
- **De unde vin:** din funcțiile conectorului, `server/operatii-pregatite.js` (`lista`, `executa`, `anuleaza`), chemate de program fără model (`nucleu/operatii-pregatite.js`). De aceea un text străin citit de asistent nu poate schimba ce pleacă.

## Memoria asistentului (1.12)

**1.12 (24 nov.; memoria-agentilor.md §9; §13, pagina asistentului), doar adăugiri.** Omul vede ce știe un asistent; nu scrie nimic în memoria lui.

- **La rol, în instantaneu,** `memorie` (`MemorieRezumat`), sau null la un rol fără asistent și într-o propunere de model: treapta și marginile ei (din `nucleu/trepte.js`, nescrise de mână nicăieri altundeva), câte note pe de rost, câte teme și câte note în ele, câte note ale zilei așteaptă somnul, câte în istoric, ce știe despre om (profilul, în locul personal) sau despre organizație (`organizatia.md`), câte cărți (câte vechi), câte semne, câte lucruri „de reverificat”, ultimul somn al locului (`ultima`, `noptiFara`; și o rulare „nimic nou” e somn făcut), ce a adus ultima noapte asistentului și dacă locul are copie la distanță (`copie`: aceeași verificare ca la pornirea sesiunii; null fără Git). Doar numere și zile: instantaneul nu crește cu memoria.
- **Memoria întreagă, la cerere:** `GET /server/memorie?rol=<id>` → `MemorieAgent`: nopțile cu mișcări (cel mult 10, cele mai noi întâi), notele pe de rost, temele, „Despre tine” sau „Despre organizație”, cărțile cu puterea lor (`obliga`, `sfatuieste`, `descrie`, din antet), semnele și ce nu privește locul. O notă (`NotaMemorie`) are textul, proveniența, întăririle, ziua aflării și a ultimei întăriri, partea în care stă, de unde vine (titlul și ziua discuției, citite din capul fișierului conversației; fără fișier, ziua și atât; vorbele omului, unde somnul le-a găsit), drumul ei din notele somnului (`memorie/somn/<data>.md`), gata scris, și ce a înlocuit. Un pas pe care programul nu-l ține nu apare. Numele notei (`n-…`) e doar pentru verificare.
- **Istoricul, la cerere:** `GET /server/memorie?rol=<id>&istoric=1&cauta=<cuvinte>` → `IstoricMemorieAgent`: notele ieșite din față, cele ieșite mai de curând întâi, cel mult 200, cu căutarea din v1 (fără diacritice; toate cuvintele, cel mult 8, trebuie să fie în notă).
- Un rol necunoscut sau fără asistent: `inexistent`; o căutare mai lungă de 200 de caractere: `validare`. Exemplele au și `memorie` și `istoricMemorie`.

## Memoria organizației (1.13)

**1.13 (24 nov.; docs/memoria-organizatiei.md §3, §4, §6, §7, §9, §12), doar adăugiri.** Omul vede ce știe organizația; nu editează nimic din memorie. Ce cere hotărârea lui (două vorbe diferite, constatările verificării săptămânale, ce ține de o organizație în locul lui personal) se închide cu un cuvânt, prin operații.

- **În instantaneu, rezumatele.** `memorieOrganizatie` (`MemorieOrganizatieRezumat`), într-o organizație; în locul personal, null: responsabilul organizației (socotit), regulamentul (câte reguli, câte caractere, dacă trece de o pagină, ultima schimbare din Git), hotărârile (câte, câte valabile, ultima), cunoașterea (pagini, fapte, câte vechi), standardele proceselor (câte procese, câte au `standard.md`, ultima schimbare) și somnul locului (ultima noapte, câte nopți fără, ce a pus ultima noapte în memoria organizației). `dimineata` (`DimineataRezumat`): câte rânduri are omul de la calculator aici, de închis și de aflat azi și din zilele trecute; în locul personal, câte lucruri țin de organizațiile lui, nehotărâte; null când omul nu e membru.
- **La observație,** `vorbe` (`[{ om, nume, text }]`), `alegeri`, `recomandare` (una din alegeri, doar cu sprijin în memorie), `motiv`, `alegere` (de la închidere), `sesiuneJurnal` (din 1.18; în 1.13–1.17, `sedinta`) și `seOcupa` (cel mai apropiat responsabil, socotit din `despre`, cu oamenii lui; la una închisă, gol). Starea `de_discutat` (pusă pentru sesiunea de Jurnal) e a contractului din 24 nov. Interfața alege eticheta („de discutat”).
- **Memoria întreagă, la cerere:** `GET /server/memoria-organizatiei` → `MemorieOrganizatie`: nopțile (cel mult 10), cu ce a atins somnul în memoria organizației (un fapt de pe o pagină, cu nota lui; o hotărâre; o observație, și vorbele diferite; nota unei discuții); regulamentul cum e scris în `reguli.md`, întocmai (se arată cum e: nu are altă formă); hotărârile, cele mai noi întâi, cu vorbele omului și ce a schimbat; paginile cunoașterii cu proprietarul, termenul, „veche” și notele lor, fiecare notă cu omul care a spus-o (din discuție sau din sursă); standardele proceselor (câte reguli, cine răspunde, ultima schimbare). În locul personal: `inexistent`.
- **Rândurile de dimineață, la cerere:** `GET /server/dimineata` → `Dimineata`, forma lui `consolidare.js dimineata --json`, fără comenzile de chat: `deInchis` (adunate pe subiect, contrazicerile întâi), `deAflat`, `adunate` (cele din zilele trecute, un rând pe organizație), `tinDe`. Într-o organizație, doar rândurile ei și fără „Țin de”; în locul personal, și „Țin de”.
- **Ce scrie:** `observatie.alege` (`id`, `versiune`, `alegere`): ca `jurnal.js inchide <id> '{"alegere": …}'`; somnul aplică alegerea noaptea. `dimineata.raspunde` (`cheie`, `alegere`): ca `consolidare.js raspunde`, în organizația rândului, cu scrierea comisă și trimisă; doar omul (sau asistentul lui), nu asistentul unui rol (`interzis`); un rând închis deja sau care nu se mai ține: `inexistent`; o alegere care nu e a rândului: `validare`. `tinde.du` și `tinde.inchide` (`nume`, unul sau o listă, sau `toate`, cu `organizatie` și `din: noi | vechi`): ca `consolidare.js du | inchide`; doar în locul personal (altfel `interzis`, câmpul `operatie`) și doar de omul lui (altfel `interzis`, câmpul `de`); o organizație care nu e pe calculator: `indisponibil`, nimic dus pe jumătate. Răspunsul acestor trei are `element: null` și ce s-a făcut la `raspuns`, respectiv `tinDe`; observațiile atinse vin în `atinse`.
- Exemplele au și `memorieOrganizatie` și `dimineata` (Tipografia Delta, inventată, făcută prin somn cu modelul fals).

## Propunerile lăsate (1.14)

**1.14 (24 nov., hotărârea lui Liviu), doar adăugiri.** O propunere de task din ultimul rezultat al unui proces automat (`proces.campuri.ultimulRezultat.propuse`) se păstrează, ca până acum, cu `task.creeaza` și cheia `creare`, sau se lasă fără task: „Am făcut deja” sau „Nu e cazul”.

- **În instantaneu,** fiecare propunere are și `lasat`: null sau `{ alegere: facut | nu-e-cazul, la }`.
- **Ce scrie:** `propus.lasa` (`cheie`, cea din `creare`; `alegere`: `facut` sau `nu-e-cazul`; fără ea, sau cu null, alegerea se anulează și propunerea revine). Se scrie pe taskul rulării care poartă propunerile, ca eveniment `propus` în istoricul lui (cu `propus`, cheia, și `alegere`); ultimul eveniment pe o cheie hotărăște. Răspunsul e taskul rulării, iar procesul, cu rezultatul lui la zi, vine în `atinse`. O cheie care nu e în ultimul rezultat al unui proces: `inexistent`, câmpul `cheie`; o propunere păstrată deja: `validare`. Aceeași alegere, reluată, nu schimbă nimic. Rularea următoare a asistentului citește alegerile din istoricul taskurilor (rândurile „A lăsat propunerea …”).

**1.15 (29 nov., hotărârea lui Liviu), doar adăugiri.** Strategia primește elementele din metodologia 1.3, §7. În locul personal, interfața o numește „aria vieții”; în fișiere și în contract rămâne `strategie`.

- **În instantaneu,** elementul `strategie` are `stare` (`activa`, `pauza`, `incheiata`; implicit `activa`) și `responsabil`, ca proiectul; în `campuri`, `directia` și `deCe` (texte, goale când lipsesc), `obiectiv`, `masura`, `tinta`, `orizont` (AAAA-LL-ZZ) și `revizuire` (`lunar`, `trimestrial`, `semestrial`, `anual`), null când lipsesc.
- **Ce scrie:** `strategie.creeaza` și `strategie.modifica` primesc aceleași câmpuri; un text gol scoate câmpul. Direcția și „De ce” stau în corpul fișierului, ca secțiuni; descrierea e restul corpului.

## Lucrul pregătit (1.16)

**1.16 (1 dec., hotărârea lui Liviu: „toate propunerile le confirm”; raportul 105), doar adăugiri.** Ce pregătește un asistent stă propus, iar omul răspunde cu aceleași gesturi peste tot: Păstrează, corectarea pe loc, Nu acum, Nu e cazul (cu „de ce”), Am făcut deja, Bagheta, Discut în chat, Mă răzgândesc. Lista felurilor și a gesturilor e una, în program (`nucleu/pregatite.js`); în 1.16 are un fel, `task-propus` (o propunere de task a unei rulări, cheia `propus:<taskul rulării>/<n>`). O interfață 1.14 merge mai departe: `propus.lasa` e extinsă, nu înlocuită, iar `task.creeaza` cu `creare: propus:…` rămâne valid.

- **Lista:** `GET /contract/gesturi` → `GesturiContract` (`{ contract, feluri }`): pe fel, numele, unde apare, unde stau alegerile și gesturile, fiecare cu `operatie` (a contractului) sau `cale` (a serverului; `fel` spune de ce nu e operație), plus ce-i trebuie paginii (`campuri` la corectare, `pana` și `motiv`, `exemple` la baghetă). Un gest care lipsește nu are obiect la acel fel. Comanda: `node contract.js gesturi` (JSON) și `node contract.js gesturi --tabel` (tabelul din specificație, §13).
- **În instantaneu,** la o propunere de task (`TaskPropus`): valorile de acum (după corectare), `propus0` (ce scrisese asistentul, doar când s-a schimbat ceva), `schimbatPrin` (`om` sau `bagheta`), `amanat` (`{ la, pana }`, când a revenit după „Nu acum”); `lasat` primește `nu-acum`, `motiv` și `pana` (o propunere amânată în viitor are `lasat`; una care a revenit are `lasat: null` și `amanat`). `propuse` are și propunerile amânate din cazurile de dinainte ale procesului (cel mult 14 zile) care au revenit, cu cheia lor. La rezultat, `alegeri` (`AlegereGest[]`): alegerile omului pe propunerile procesului, ultimele 14 zile, cel mult 20, cele mai noi întâi, fiecare cu `text` gata scris.
- **Ce scrie:** `propus.pastreaza` (`cheie`): taskul se face din valorile de acum ale propunerii (responsabilul: omul care scrie; ziua: a propunerii, altfel azi); răspunsul e taskul rulării, cu taskul nou la `creat`. `propus.schimba` (`cheie`, `schimbari`: la o propunere de task, `[{ parte: "propunere", campuri: { titlu?, ziLucru?, durataMin? } }]`; `prin`: `om`, implicit, sau `bagheta`, cu `rand`, rândul omului): propunerea rămâne propusă. `propus.lasa` (1.14) primește `nu-acum`, cu `pana` (de azi încolo; implicit mâine), și `motiv` (cel mult 300 de caractere) la `nu-e-cazul`: aceeași alegere cu alt motiv scrie din nou, ca „de ce” să vină după gest. `propus.razgandeste` (`cheie`): o alegere se anulează; o propunere păstrată revine doar cât taskul ei n-a fost atins de nimeni (versiunea 1), iar taskul se șterge (`sterse`); altfel `validare`, cu „S-a lucrat deja la „…”; rămâne cum e.”.
- **Cine:** păstrarea, lăsarea și răzgândirea le scrie doar omul (sau asistentul lui, la vorba lui); un asistent al unui rol primește `interzis`, câmpul `de`. Schimbarea o poate scrie oricine. Un gest fără obiect la felul lucrului (de pildă „Scoate” la o propunere de task): `validare`. O cheie care nu e: `inexistent`, câmpul `cheie`; cheia se citește direct (taskul rulării → cazul → pagina → rândul), nu doar din ultimul rezultat.
- **Unde stau alegerile:** ca în 1.14, evenimente `propus` în istoricul taskului rulării, acum cu `gest` (și, după caz, `alegere`, `motiv`, `pana`, `prin`, `rand`, `schimbat`, `task`, `sters`). Evenimentele fără `alegere` (corectarea, bagheta, păstrarea) nu ating alegerea; cele din 1.14 se citesc la fel. Rularea următoare a procesului primește alegerile în textul ei, date de program.
- **Bagheta:** `POST /server/bagheta` (citire a serverului, nu operație: nu scrie nimic, în afara rândului de cost), cu `CerereBagheta`: pe text, `clar`, `pasi`, `criteriu` (ca până acum); pe un lucru pregătit, `{ cerere: "refa", fel, cheie, rand }`. Serverul citește lucrul, îl dă modelului ca JSON, cu rândul omului, amândouă ca date între delimitatori, și verifică răspunsul (aceeași formă, date reale, plafoane); un răspuns care nu trece: `indisponibil`. Răspunsul (`RaspunsBagheta`) are `propunere`, `diferente` (de arătat), `schimbari` (gata pentru `propus.schimba`, cu `prin: bagheta`) și `rezumat`. „Păstrează schimbarea” scrie; „Renunță” nu.
- **Discut în chat:** `GET /server/subiect` → `{ subiect }`; `POST /server/subiect` cu `{ fel, cheie }` → `{ subiect }` (`Subiect`: `fel`, `cheie`, `titlu`, `la`, `expira`); `POST /server/subiect/scoate` → `{ subiect: null }`. Un singur subiect: altul îl înlocuiește. Textul pentru chat îl compune serverul din datele locului; pagina trimite doar felul și cheia. Primul mesaj al omului într-o sesiune a locului (chatul, discuția din Slack sau WhatsApp) îl primește o dată; mesajul ceasului, rulările lui și sesiunile pornite din pagină nu-l iau; după două ore nu mai e. `validare`: felul n-are „Discut în chat” sau lucrul nu mai e propus; `inexistent`: cheia; `indisponibil`: locul n-are Git (subiectul stă în `.git`, al calculatorului).

## Proiectul pregătit (1.17)

**1.17 (1 dec., lucrul pregătit, tranșa 2), doar adăugiri.** Asistentul pregătește un proiect întreg, din ce i-a spus omul în chat (`proiect.js pregateste`): proiectul, livrabilele și taskurile lor, toate propuse; omul răspunde pe pagina proiectului, cu aceleași gesturi. Al doilea fel din listă, `proiect-pregatit`, cu cheia `proiect:<id>`. Un proiect propus făcut din formular (fără `pregatit`) și proiectele de dinainte rămân ca până acum: gesturile nu sunt ale lor (`validare`).

- **În instantaneu,** livrabilul și taskul au și starea `propus` (doar într-un proiect pregătit, până la pornire). Nu e o stare deschisă: o parte propusă nu intră în `taskurileMele`, în `activitateaMea` și nici la ceas; e deschisă (în instantaneu) cât proiectul ei e deschis. O parte scoasă din propunere e `anulat` (livrabilul) sau `anulata`, cu explicația „Scos din propunere.” (taskul). La proiect, în `campuri`: `termen` (termenul promis), `pregatit` (`{ de, la, din }` sau null), `din` (vorbele omului, întocmai, cel mult 1.500 de caractere), `revine` (ziua lui „Nu acum”; până atunci proiectul nu e în `activitateaMea`), `lasat` (`PropunereLasata`, la „Nu e cazul”), `razgandire` (dacă „Mă răzgândesc” mai merge) și `alegeri` (`AlegereGest[]`, cu `tinta` = cheia proiectului sau a părții).
- **Ce scrie,** cu `cheie: "proiect:<id>"` și `versiune` (a proiectului; obligatorie; altfel `validare`, iar una veche e `conflict`, cu proiectul la `actual`). `propus.pastreaza`: „Pornește proiectul”: proiectul `activ` (începutul, azi, dacă era în viitor), fiecare parte propusă `de_facut` (în `atinse`), cele scoase rămân anulate; `creat` e null. `propus.schimba`: `schimbari` cu `{ parte: <cheia proiectului, a unui livrabil sau a unui task>, campuri }` (la proiect `titlu`, `obiectiv`, `conditiiFinalizare`, `responsabil`, `termen`; la livrabil și task `titlu`, `responsabil`, `termen`), `{ scoate: <cheie> }` și `{ punelaloc: <cheie> }` (un livrabil cu taskurile lui, sau un task), iar din baghetă și `{ adauga: { tip, titlu, responsabil?, termen?, livrabil?, taskuri? } }`; proiectul rămâne propus. `propus.lasa`: `nu-acum` (cu `pana`) sau `nu-e-cazul` (cu `motiv`: proiectul e `oprit`, cu decizia „Nu e cazul: …”); `facut` nu are obiect aici. `propus.razgandeste`: după „Nu e cazul” sau „Nu acum”, iar propus; după pornire, totul iar propus doar cât fiecare parte pornită are versiunea de la pornire și nu s-a născut nimic nou în proiect, altfel `validare`, „S-a lucrat deja la „…”; rămâne cum e.”.
- **Cine:** pornirea, lăsarea și răzgândirea, doar omul (sau asistentul lui); un asistent al unui rol primește `interzis`. Corectarea și bagheta, oricine. `livrabil.modifica` și `task.modifica` corectează o parte propusă, dar nu-i schimbă starea (`validare`); `task.incheie` pe un task propus: `validare`.
- **Unde stau alegerile:** în antetul proiectului (`alegeri`, cel mult 100, cele vechi ies), cu `gest`, `tinta`, `titlu` și, după caz, `camp`, `vechi`, `nou`, `rand`, `schimbari`, `motiv`, `pana`, `inapoi`. Asistentul care pregătește alt proiect le primește în sertarele lui („Ce a ales omul la ce ai pregătit”).
- **Bagheta** pe proiect: `{ cerere: "refa", fel: "proiect-pregatit", cheie, rand }`; modelul primește proiectul cu părțile încă propuse (livrabilele cu taskurile lor, în `parti`); răspunsul trece prin aceleași reguli (aceleași chei, părțile existente nu se mută, oamenii doar din listă sau din propunere, date reale, cel mult 12 livrabile și 40 de taskuri). `diferente` numesc părțile cu cheile lor; o parte nouă are `tip`, `titlu`, `responsabil`, `termen`, `in`.
- **Chatul:** `proiect.js creeaza` fără `stare` face acum un proiect propus, pregătit de cine scrie; `stare: activ`, doar când omul o spune sau când regulile locului (`reguli.md`) spun că acolo proiectele pornesc direct (hotărârea lui Liviu, 1 dec.).

## Numele din metodologia 1.4 (1.18)

**1.18 (1 dec., hotărârea lui Liviu: numele din metodologia 1.4).** Două nume tehnice urmează numele canonice noi; altceva nu se schimbă.

- **La observație,** `sesiuneJurnal` (sesiunea de Jurnal Operațional în care s-a hotărât, id-ul urmei ei) ia locul lui `sedinta`, cu aceeași valoare. Programul citește mai departe urmele și observațiile scrise cu numele vechi.
- **La om,** `vedereProces` e `lista` sau `diagrama` (diagrama procesului), în locul lui `schema`. Alegerea scrisă de om înainte (`vedere_proces: schema` în `personal\setari.yaml`) se citește ca `diagrama`.
- E o redenumire, nu o adăugire: o interfață făcută pentru 1.17 care citește `sedinta` sau `schema` nu le mai găsește (arată lista în loc de diagramă). Cele două interfețe ale programului cer 1.18.

## Obiectele organizației și promisiunea de valoare (1.19)

**1.19 (1 dec., metodologia 1.4, §3 și §3a), doar adăugiri.** Ontologia organizației în instantaneu: procesele (ce se face), rolurile (cine) și acum obiectele (asupra a ce se lucrează). Nu are operații de scriere: obiectele și promisiunea sunt model, deci le scriu oamenii, cu asistentul, ca fișiere (`operational/obiecte/<id>.md`, `promisiune.md`); o interfață le arată.

- **Tipul `obiect`**, la organizație, fără stare și fără versiune: `alteNume`, `text` (ce înseamnă), `stari` (`[{ id, titlu, criteriu }]`), `unde`, `repere` (căi din loc), `fac` și `primesc` (`[{ activitate, stare }]`: cheia activității și starea cu care iese sau intră). `responsabil` e socotit, nescris: al procesului care îl face (primul, în ordinea proceselor), cu urcarea obișnuită, altfel al organizației.
- **La activitate,** `intrari` și `rezultate` (`[{ obiect, cheie, stare, text }]`: id-ul obiectului, cheia lui când e scris, altfel null, starea și textul gata scris, „Ofertă (ciornă)”) și `criteriuPredare` (text sau null). `intrare` și `rezultat` rămân text: la o activitate care numește obiecte, textul lor e întâi, apoi textul liber. **La decizie,** `criteriu`.
- **La organizație,** `promisiune` (`{ promisiunea, responsabil, revizuire, profiluri: [{ cui, nevoia, produsul, unicitatea, beneficiul }], text, cale }`, sau null în locul personal și când lipsește; `responsabil` e cel scris, altfel responsabilul organizației) și `goluri`, ca la proces: un obiect pe care nu-l face nicio activitate, două obiecte cu un nume comun, organizația fără promisiune (un singur rând).
- **Golurile procesului** au în plus, tot „de lămurit”: un obiect numit și nescris, o stare pe care obiectul n-o are (amândouă cu `parte: obiect`) și un rezultat predat altui rol (activitatea următoare e a altui rol) fără criteriu de predare. Nimic din ele nu oprește lucrul.
- Interfețele de azi cer 1.18 și merg pe 1.19 fără schimbare; paginile obiectelor și ale promisiunii vin după machete.

## Paginile nivelului 2 (1.20)

**1.20 (1 dec., paginile nivelului 2, raportul 118; machetele alese de Liviu), doar adăugiri.** Sesiunea de Jurnal se ține și din aplicație, cu pregătirea asistentului de sistem, pe mecanismul lucrului pregătit (1.16), fără un mecanism nou.

- **La observație,** `pregatire` (`PregatireSesiune`, sau null): ce a găsit asistentul de sistem (`gasit`, câte un rând), ce s-ar întâmpla în model la fiecare din cele patru ieșiri (`ce`: `lamurire`, `task`, `proiect`, `model`, doar cele spuse), ieșirea propusă (`propune`, sau null) cu `motiv`, și taskul pregătit pentru ieșirea „task” (`task`). O scrie asistentul, din chat sau din procesul lui periodic: `node jurnal.js pregateste <id> '<json>'`; una nouă o înlocuiește pe cea veche. Nu hotărăște nimic.
- **Al treilea fel de lucru pregătit,** `iesire-propusa`, cu cheia `iesire:<id-ul observației>` („Ieșirea propusă de asistentul de sistem”, în lista din `GET /contract/gesturi` și în tabelul din specificație, §13). `propus.pastreaza` e „Hotărăște”: primește `iesire` (una din cele patru; nedată, cea propusă; fără una propusă, `validare`), `hotarare` (ce s-a hotărât, în cuvinte; nedată, textul pregătirii), `task` (`{ titlu?, responsabil? }`, doar cu ieșirea „task”) și `auFost` (cine a venit). Hotărârea se scrie în sesiunea de Jurnal deschisă a organizației sau într-una nouă, începută de omul care hotărăște; observația se închide cu urmarea ieșirii (`nimic`, cu lămurirea; `task`, cu taskul făcut acum, la `creat`; `proiect`; `ajustare`) și ține minte sesiunea (`sesiuneJurnal`). `propus.lasa` cu `nu-acum` e „Rămâne de discutat” (cu `hotarare` și `auFost`; `pana` nu contează: rămâne până la sesiunea următoare). `propus.razgandeste` ia hotărârea înapoi cât sesiunea e deschisă: rândul pleacă din urmă, observația redevine de discutat, iar taskul făcut la „Hotărăște” se șterge doar cât n-a fost atins (altfel `validare`). Răspunsul e observația. Hotărăște doar omul (sau asistentul lui): un asistent primește `interzis`. `iesire`, `hotarare`, `task` și `auFost` la alt fel: `validare`.
- **Operația `sesiuneJurnal.incheie`** (`id`; `note`, `auFost`): urma sesiunii de Jurnal nu se mai rescrie; răspunsul are `sesiuneJurnal` (`SesiuneJurnal`). O scrie un om; un asistent primește `interzis`.
- **Citirea serverului** `GET /contract/sesiuni-jurnal` → `SesiuniJurnal` (`{ contract, deschisa, trecute }`), doar într-o organizație: sesiunea de Jurnal deschisă a organizației și cele încheiate, cele mai noi întâi (cel mult 12), fiecare cu rândurile ei (`RandSesiune`: titlul observației, ieșirea în numele aplicației, urmarea, legătura, hotărârea în cuvinte).
- **Într-o organizație, `instalare`** e verificarea nivelului 2 pentru omul de la calculator (aceeași funcție ca `instaleaza.js stare`, `NIVELURI[2]`), cu `rol`: `fondator` (toți pașii) sau `coleg` (doar ai lui); null când organizația nu are locul personal alături. La nivelul 1, `rol` e null.
- Numele operațiilor au acum și forma `tipDinDouaCuvinte.verb` (`sesiuneJurnal.incheie`); serverul le primește la `POST /contract/operatie/<nume>`.
- O interfață care cere 1.18 sau 1.19 merge pe 1.20 fără schimbare. Aplicația founderOS 2.22.0 cere 1.20.

## Restul nivelului 2 (1.21)

**1.21 (1 dec., restul nivelului 2, raportul 120), doar adăugiri.** Sesiunea de Jurnal e a responsabilului (metodologia 1.4, §9: „un responsabil, cu echipa lui, hotărăște”); Rolurile pe roluri și pe oameni, pagina omului în organizație și asistentul personal care vine cu omul.

- **Cine ține sesiunea de Jurnal.** `GET /contract/sesiuni-jurnal` are în plus `tin`: oamenii care țin sesiunea de Jurnal a organizației (`om:<id>`; responsabilul organizației, cel scris în `loc.yaml` sau cel socotit). Doar ei hotărăsc („Hotărăște”, „Rămâne de discutat”: `propus.pastreaza`, `propus.lasa` la `iesire:<observație>`), schimbă (`propus.razgandeste`) și încheie (`sesiuneJurnal.incheie`); altcineva primește `interzis`, cu cine o ține. În chat, `jurnal.js sesiune-jurnal` are aceeași regulă, pe zona sesiunii: o ține responsabilul zonei sau unul de deasupra lui.
- **Operația `observatie.deDiscutat`** (`id`; `versiune`): o observație deschisă trece la „de discutat”, pentru sesiunea de Jurnal; o pune orice om al locului (un asistent primește `interzis`); una închisă: `validare`; una pusă deja rămâne cum e.
- **`responsabil`** e scris acum și la organizație (cel din `loc.yaml`; cel socotit, când lipsește, e la `memorieOrganizatie.responsabil`), la macroproces și la proces (`om:<id>` sau `rol:<id>`, sau null): pagina omului în organizație spune de ce răspunde fiecare, iar pagina rolului, procesele de care răspunde rolul.
- **La `om.agentPersonal`, `imagine`**: fața asistentului personal (`/server/poza/personal-asistent?v=…`), sau null; serverul unei organizații o ia din locul personal al omului, ca asistentul personal să se vadă și acolo, jos în meniu (§19, 63).
- **La rol, `modelRulare`** (`ModelRulare`, sau null la un rol fără asistent; hotărârea lui Liviu, 1 dec.: „la fiecare agent modelul”): pe ce model rulează singur asistentul (`model`, aliasul platformei; `nume`, pentru om: „Sonnet”, „Opus”, „Haiku”) și de unde vine alegerea (`din`: `fisa`, rândul `model:` din fișa asistentului; `organizatie`, `model` sau `modele.ieftin` din loc.yaml; `program`, „cel ieftin” al programului). E aceeași funcție ca a ceasului (`ceas.modelulRularii`), fără modelul unui proces anume. Pagina îl arată, fără control de schimbat: modelul se schimbă spunându-i asistentului sau în fișă.
- O interfață care cere 1.18–1.20 merge pe 1.21 fără schimbare. Aplicația founderOS 2.23.0 cere 1.21.

## Reparațiile după proba nivelului 2 (1.22)

**1.22 (1 dec., proba 122, raportul 123), doar adăugiri.** Ieșirile sesiunii de Jurnal fac acum ce spun (S62).

- **„Hotărăște” cu ieșirea „proiect”** (`propus.pastreaza` la `iesire:<observație>`) face un proiect pregătit, propus, în Sistemul de Creștere: al celui care ține sesiunea (`responsabil`), cu `pregatit.din`: `sesiune-jurnal`, `pregatit.de`: cine a pregătit observația (asistentul de sistem; fără pregătire, omul), `pregatit.sesiune`: sesiunea de Jurnal, obiectivul din hotărâre și textul observației la `din`. Titlul e numele dintre ghilimele din hotărâre („…”), altfel `pregatire.proiect.titlu`, altfel hotărârea scurtă; strategia e `pregatire.proiect.strategie`, altfel niciuna („deocamdată fără”, S64). Omul îl pornește pe pagina lui, cu „Pornește proiectul” (`proiect-pregatit`). Proiectul e la `creat` și în `legatura` observației.
- **Cu ieșirea „model”**, un task al celui care ține sesiunea, „Schimbă cu asistentul de sistem: <hotărârea>”, de făcut (un task propus nu se vede singur: `propus` e doar în proiectul pregătit), la `creat` și în `legatura` observației (urmarea `ajustare`).
- **`propus.razgandeste`** ia înapoi și acestea: taskul se șterge cât n-a fost atins, proiectul cât e cum l-a făcut sesiunea (propus, versiunea 1, fără livrabile și taskuri); altfel `validare`.
- **La pregătire, `proiect`** (`{ titlu, strategie }`, sau null): `jurnal.js pregateste <id> '{ …, "proiect": { "titlu": "…", "strategie": "<id>" } }'`; o strategie care nu există: `validare`.
- **La observație, `semnatura`**: numele asistentului personal care a scris-o („Tudor”), sau null. Asistentul personal altui membru nu are fișa pe acest calculator; după semnătura lui, actorul `asistent:<om>` primește numele lui și aici.
- **`sesiuneJurnal.incheie` cu `auFost`** scrie lista întreagă, cum o arată pagina la „Au venit” (cu cine o ține și cine o încheie); fără `auFost`, rămâne cine a venit până atunci.
- **La rol, `gazda`** (10 dec., fără versiune nouă, ca `gen` și `imagine` la 1.11; hotărârea lui Liviu): gazda asistentului, rândul `gazda: <id om>` din fișă, sau null (organizația, adică administratorul agenților; mereu null la un rol fără asistent și în locul personal). Pe calculatorul ei, cu conectorii ei, rulează ce cere calculator din activitățile asistentului; restul, pe ceasul organizației (specificația, §8; revizuită în aceeași zi). Pagina rolului o spune doar când e scrisă: „ce cere calculator rulează la <om>”.
- O interfață care cere 1.18–1.21 merge pe 1.22 fără schimbare. Aplicația founderOS 2.24.0 cere 1.22.

## Fluxul de valoare (1.23)

**1.23 (13 dec., hotărârea lui Liviu pe macheta s; raportul 162), doar adăugiri.** Omul scrie ordinea proceselor unui macroproces în fișierul lui, `procese: [<id>, …]`; programul o verifică după obiectele din activități (`nucleu/flux.js`) și dă interfeței rezultatul. Interfața nu deduce nimic.

- **La macroproces, `flux`** (`FluxDeValoare`, sau null fără listă): `procese`, cheile proceselor din listă, în ordinea ei (doar cele care există; unul al altui macroproces e desenat la locul scris, cu nepotrivire); `deoparte`, procesele macroprocesului care nu sunt în listă.
- **`predari`** (`PredareFlux`: `de`, `la`, `obiect`, `titlu`): între doi vecini din listă, doar când rezultatul ultimei activități principale a primului e chiar intrarea primei activități a următorului (același obiect, în aceeași stare). `titlu` e numele obiectului, de pus pe săgeată; `obiect.text` e starea, pentru detaliu.
- **`nepotriviri`** (`NepotrivireFlux`: `proces`, `fel`, `text`): `paralel` (procesul pornește din ce predă altul, mai devreme în listă), `ordine` (din ce predă unul de după el), `nu-se-leaga`, `nepreluat` (rezultatul nu-l ia niciun proces), `trimitere-inapoi` (un caz trimis spre un proces de dinainte), `lipsa-din-lista`, `alt-macroproces`, `de-doua-ori`, `necunoscut` (`proces` null). După o cutie goală sau un proces fără obiecte la intrare nu se semnalează nimic. Sunt „de lămurit” (`model.js verifica`); doar un id care nu e proces e problemă.
- O interfață care cere 1.18–1.22 merge pe 1.23 fără schimbare. Aplicația founderOS 2.37.0 cere 1.23.

## Miza, Misiunea și asistenții omului (1.24)

**1.24 (14 dec., coach-ul și obiectivele omului; `docs/arhitectura-coach-obiective.md`, punctele 6, 9 și 11), doar adăugiri.**

- **La panou (`GET /server/profil`), în `cine`, `miza` și `misiunea`** (`Afirmatie`, sau null): rândurile „Miza: …” și „Misiunea: …” din secțiunea „## Miza și Misiunea” a lui `cunoastere/profil/profil.md`, cu textul de după etichetă și starea din adnotare (de obicei `spus` sau `corectat`). Mai multe rânduri cu aceeași etichetă: ultimul nerespins. Un rând fără etichetă, în secțiune, e o afirmație simplă, la `cine.afirmatii`. Un profil fără secțiune dă null la amândouă; `cine` nu mai e null cât una din ele există.
- **La `om`, `agentiPersonali`** (`AgentPersonal[]`): toți asistenții omului porniți ai omului, din locul lui personal, cu forma lui `agentPersonal`: asistentul personal întâi (același obiect ca `agentPersonal`), apoi ceilalți `personal-…` cu asistent și personaj (de pildă coach-ul), în ordinea id-urilor. Listă goală fără loc personal. O interfață pornește cu oricare sesiunea din pagină (`POST /server/sesiune` cu `rol`), iar programul pune numele asistentului în fața primului mesaj, ca discuția să ajungă în memoria lui (§7). Placa asistentului personal și pașii onboardingului rămân ale asistentului personal; `agentPersonal` nu se schimbă.
- O interfață care cere 1.18–1.23 merge pe 1.24 fără schimbare. Aplicația founderOS 2.39.0 cere 1.24.

## Locul propunerii de task (1.25)

**1.25 (17 dec., hotărârea lui Liviu: rutinele asistentului personal ca ale lui; §19, 147), doar adăugiri.**

- **La o propunere de task (`TaskPropus`), `unde`** (text, sau null): locul muncii, cum l-a scris asistentul la capătul rândului din „## Taskuri propuse” (`… · → Yobi Manufacturing`) sau în `materiale` (`unde`): „Personal” sau numele unei organizații a omului. E o etichetă de arătat lângă propunere: „Păstrează” face taskul tot în locul personal. Fără ea, null.
- O interfață care cere 1.18–1.24 merge pe 1.25 fără schimbare. Aplicația founderOS 2.40.0 cere 1.25.

## Cazul fără activități (1.26)

**1.26 (19 dec., `docs/arhitectura-cazul-fara-activitati.md`, punctele 4, 8 și 9), doar adăugiri.**

- **Cazul unui proces fără activități.** `caz.deschide` nu mai refuză un proces fără activități (activ, nu pe pauză): cazul se naște fără task (`task` null). Taskurile i le pune omul, cu `task.creeaza` și `caz`. Un astfel de caz nu se închide singur. Taskul unui caz se dă doar unui membru al organizației (altfel `validare`).
- **La `caz`, `faraStafeta`** (boolean, socotit): niciun task al cazului nu e al unei activități. Pe ecran se spune doar „caz”. Un caz deschis înainte ca procesul să primească activități rămâne fără ștafetă; cazurile noi primesc taskul primei activități. Zona de lucru nu le arată; taskurile omului din ele intră în `vederi.activitateaMea`.
- **La `task.incheie`, `ultimulTask` și `caz`**: când se închide (încheiat sau anulat) ultimul task deschis al unui caz fără ștafetă, `ultimulTask: true` și `caz`, elementul cazului, ca pagina să întrebe „Închizi și cazul?”. Altfel `false` și null.
- **La `caz`, `sfarsitAles`** (`{ id, rezultat, trimite }`, sau null): la o decizie care duce la un sfârșit sau în alt proces cât cazul mai are alte taskuri deschise, cazul nu se închide; sfârșitul ales se ține aici și îl închide ultimul task închis. `task.incheie` răspunde cu `mesaj`.
- **O activitate scoasă din proces** nu mai dă eroare la închiderea taskului ei: cazul rămâne deschis, iar `mesaj` spune „Activitatea „X” nu mai e în procesul „p”: cazul rămâne deschis. Închide-l sau pune un task.” La fel când lipsește fișierul activității următoare.
- **Cazul lucrat în afara sistemului.** `caz.deschide` cu `inAfara: true`, la un proces ținut în alt sistem de lucru: cazul se deschide aici, fără task (chiar dacă procesul are activități), cu `inAfara` (`{ sistem, nume, raspuns, adresa, la, de }`). Fără `inAfara`, refuzul de până acum. La un proces din baza, `inAfara` dă `validare`.
- **`caz.inAfara`** (`{ id, raspuns, adresa }`): răspunsul responsabilului procesului, doar un om: `trecut` (cu adresa cazului din sistem, dacă o dă) sau `ramane`; null anulează. Cazul nu se închide.
- **`vederi.inAfara`**: cazurile deschise lucrate în afara sistemului, fără răspuns, ale proceselor de care răspunde omul (responsabilul procesului sau titularii rolului lui; fără el, urcarea obișnuită). Aceleași rânduri vin, la fiecare loc, în `in_afara` din `GET /server/activitate`. Programul nu face niciun task pentru ele.
- **La `proces`, `cazuri`** (`{ deschise, inchise }`): cazurile procesului din founderOS, din toate, și cele închise demult (fără cele anulate).
- **Golurile procesului** (`goluri`, „de lămurit”) spun și: „<N> cazuri închise și nicio activitate: procesul se poate scrie din ele.” (de la 5), „<N> cazuri lucrate în afara <sistem> în ultimele 30 de zile: de hotărât unde stă procesul.” (de la 3, fără cele trecute) și „<N> cazuri deschise stau pe o activitate care nu mai e în proces.”
- O interfață care cere 1.18–1.25 merge pe 1.26 fără schimbare. Aplicația founderOS 2.41.0 cere 1.26.

## Numele la care vine un asistent (1.31)

**1.31 (30 dec., „asistentul de sistem” și personajele; `docs/specificatie.md`, §7 și §19, 167), doar o adăugire.**

- **La `rol`, `raspundeLa`** (listă, poate fi goală): celelalte nume la care vine asistentul, din `raspunde_la` al fișei („ObiWan”, „Kenobi”). `personaj` rămâne numele principal.
- **La asistentul de sistem** (rolul `sistem-organizational`), `personaj` e `null` până când organizația îi alege unul; o interfață îi spune atunci „asistentul de sistem”.
- O interfață care cere 1.18–1.30 merge pe 1.31 fără schimbare. Aplicația founderOS 2.51.0 cere 1.31.

## Procesul chemat, cu întoarcere (1.30)

**1.30 (30 dec., procesul chemat; `docs/specificatie.md`, §19, 164), doar adăugiri.**

- **La `proces`, `proceseChemate`** (listă, poate fi goală): procesele cărora procesul de față le așteaptă rezultatul. Fiecare are `id`, `proces` (cheia lui, sau `null` când nu există), `titlu`, `responsabil`, `sistem` (doar când se lucrează în alt sistem), `dupa` (activitatea după care se cheamă, sau `null` când îl cheamă ieșirea unei decizii), `cand` (condiția; `null`: de fiecare dată), `eticheta`, `apoi` sau `sfarsit` (unde ne întoarcem; amândouă `null`: la activitatea următoare) și `trimite` (ce primește cineva din afară de la el).
- **La ieșirea unei decizii, `duce: 'cheama'` și câmpul `cheama`**: id-ul din `proceseChemate`.
- **La `caz`, `chemate`**: chemările cazului, în ordine, cu `caz` (cazul de acolo, sau `null` în alt sistem), `stare` (`asteapta`, `venit`, `fara-rezultat`), `task` (urmărirea sau hotărârea, când există), `continua` (unde se lucrează, în alt sistem) și `hotarare` (`{ intrebare, iesiri }`, cât timp omul are de hotărât). La cazul de acolo, `chematDin` e cazul care l-a chemat.
- **La cererea lui `task.incheie`, `cheama`**: procesul chemat „când e cazul”, unul singur odată. La taskul hotărârii, ieșirea se trimite în `iesire`, cu textul din `hotarare.iesiri`.
- **La răspunsul lui `task.incheie`, `chemat`**: cazul deschis în procesul chemat, sau `null`. Atunci `urmator` e `null`, iar cazul de aici rămâne deschis. În alt sistem, `urmator` e taskul care urmărește rezultatul.
- O interfață care cere 1.18–1.29 merge pe 1.30 fără schimbare, dar nu arată de ce așteaptă un caz. Aplicația founderOS 2.49.0 cere 1.30.

## Granița cu cei din afară (1.29)

**1.29 (30 dec., granița procesului cu cei din afară; `docs/specificatie.md`, §19, 163), doar adăugiri.**

- **La `proces`, `declansatoare`** (listă, poate fi goală): prin ce poate porni procesul, fiecare cu `id`, `titlu`, `cine` (un rol sau cineva din afară, ori `null`) și `dinAfara`. Toate duc la aceeași primă activitate. `declansator` rămâne cum era: felul pornirii, singurul citit de ceas.
- **La `activitate` și la ieșirea unei decizii, `trimite`** (sau `null`): ce pleacă la cineva din afară, cu `cui` (id din `dinAfara`), `ce` (textul de arătat) și `obiect`, când e un obiect al organizației. Pe ieșire e un gest mic, făcut de cine închide taskul; programul îl amintește, nu trimite nimic și nu cere bifă.
- **La `subproces`, `sfarsit`**: sfârșitul la care se încheie cazul după ultima lui activitate, fără întoarcere în flux. Atunci `apoi` e `null`. Fără amândouă, cazul merge mai departe de unde a plecat, ca până acum.
- **La `caz`, `pornitPrin`**, iar la `caz.deschide`, `prin`: declanșatorul ales de om la deschidere. Se poate sări (`null`); unul care nu e în proces e `validare`.
- **La răspunsul lui `task.incheie`, `deTrimis`**: textul care amintește gestul ieșirii alese („De trimis către client: Mesaj de refuz”), sau `null`.
- O interfață care cere 1.18–1.28 merge pe 1.29 fără schimbare, dar nu arată granița. Aplicația founderOS 2.48.0 cere 1.29.

## Decizie după decizie (1.28)

**1.28 (20 dec., decizie după decizie; `docs/specificatie.md`, §19, 157), doar o adăugire.**

- **La ieșirea unei decizii, `duce: 'decizie'` și câmpul `decizie`**: ieșirea duce la altă decizie, întreagă (întrebarea, cine o ia, ieșirile ei), cel mult trei la rând. La celelalte ieșiri, `decizie` e `null`. Pe diagramă, rombul următor stă după ieșire, în banda celui care îl ia.
- **La `task.incheie`, `iesire`** e drumul până la ieșirea de la capăt, cu etichetele despărțite de „ › ” („da › nu”; se primește și „>”). La o singură decizie, eticheta ei, ca până acum.
- O interfață care cere 1.18–1.27 merge pe 1.28 fără schimbare, dar nu știe să arate a doua decizie. Aplicația founderOS 2.46.0 cere 1.28.

## Benzile pe diagramă (1.27)

**1.27 (19 dec., gesturile pe diagramă; `docs/diagrama-procesului.md`, punctul 3), doar o adăugire.**

- **La `proces`, `benzi`** (listă de id-uri de roluri, poate fi goală): ordinea benzilor rolurilor pe diagramă, de sus în jos. O scrie programul la o schimbare făcută cu mouse-ul pe diagramă (o activitate trasă pe altă bandă, adăugată, scoasă sau redenumită), din benzile pe care omul le vedea, ca benzile să nu se mute singure. Cei din afară stau tot deasupra; rolurile care nu sunt în listă vin după ea, în ordinea în care apar în proces.
- **La propunere, `pasiInapoi`** (număr): câte gesturi cu mouse-ul se pot da înapoi, unul câte unul („Înapoi un pas”, prin server: `POST /server/propunere/<id>/inapoi`). Gesturile se fac prin server (`POST /server/propunere/gest`), nu prin operații ale contractului: ca schimbarea vorbind, ele scriu doar în copia din propunerea omului.
- O interfață care cere 1.18–1.26 merge pe 1.27 fără schimbare. Aplicația founderOS 2.42.0 cere 1.27.

## Ce nu fixează contractul

- **Cum ajung datele la interfață**: prin comandă sau printr-un serviciu local. Funcțiile sunt în `nucleu/contract.js` (`instantaneu`, `executa`, `operatii`).
- **Cum arată ecranul.**

## Schimbarea contractului

- Tipurile, tabelele din `verifica.js`, exemplele și acest fișier se schimbă împreună. Testul `teste/contract.test.js` ține la fel tipurile și tabelele, verifică exemplele și instantaneul adevărat față de ele.
- Exemplele se refac din povestea testului: `FOUNDEROS_SCRIE_EXEMPLE=1 node --test teste/contract.test.js`.
- O versiune nouă își scrie și rândurile pentru om în `pe-scurt.md`, cu versiunea ei la capăt („(1.24, nou)”); `teste/versiune.test.js` pică altfel.
- O versiune mică a contractului doar adaugă: versiunea crește cu o zecimală la o adăugire (1.1) și cu o unitate când se schimbă sau se scoate ce există (2.0).

## De unde vine

Din contractul Punții v1 s-au luat regulile: cheile fără diacritice, textele gata scrise, versiunea contractului, verificarea versiunii la scriere, erorile cu cod și starea de acum la conflict, fișierul de exemple și testul lui. Ierarhia v1 nu s-a luat.
