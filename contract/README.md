# Contractul founderOS pentru interfețe (versiunea 1.3)

Forma datelor dintre program și orice interfață, vizuală sau nu (specificația, §13). O interfață e o variantă de afișare și de interacțiune peste acest contract: citește un instantaneu al locului și scrie doar prin lista de operații. Datele stau în fișierele locului, nu în interfață.

| Fișier | Ce conține |
|---|---|
| [founderos.d.ts](founderos.d.ts) | Tipurile și operațiile. E sursa de adevăr; o interfață o importă direct. |
| [exemple.json](exemple.json) | Un instantaneu complet, fiecare operație cu intrarea și răspunsul ei și câte o eroare pe fiecare cod. Sunt făcute de program, pe exemplul de referință (Yobi). |
| [verifica.js](verifica.js) | Aceeași formă, ca date pe care programul le rulează fără compilator, și verificarea exemplelor: `node contract/verifica.js`. |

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
| `organizatie` | nimic | | | felul locului (`personal` sau `organizatie`), limba |
| `divizie` | organizația | | responsabilul diviziei | |
| `macroproces` | organizația | | | codul (`MP01`), scopul |
| `proces` | macroprocesul, altfel organizația | `activ`, `pauza`, `proba` | | rezultatul, declanșatorul (cu textul lui gata scris), gazda |
| `subproces` | procesul | | | condiția, în cuvinte, și activitatea după care poate urma; din 1.3, `apoi`, activitatea de la care continuă ștafeta după el (o întoarcere) |
| `activitate` | subprocesul ei, altfel procesul | | rolul | rolul, felul de lucru (`manual`, `asistat`, `autonom`), intrarea, rezultatul, pașii, procedura |
| `caz` | procesul | `deschis`, `inchis`, `anulat` | | declanșatorul, cine și când l-a deschis, când s-a închis, rezultatul, subprocesele aplicate, taskurile, contextul; din 1.2, fișierele din folderul cazului (`cale`, `nume`, `marime`, și `text` la cele text de cel mult 64 KB) |
| `strategie` | organizația | | | descrierea |
| `proiect` | strategia, altfel organizația | `propus`, `activ`, `incheiat`, `oprit` | responsabilul | obiectivul, începutul, condițiile de finalizare, când s-a închis, decizia |
| `etapa` | proiectul | | | |
| `livrabil` | etapa lui, altfel proiectul | `de_facut`, `in_lucru`, `de_acceptat`, `acceptat`, `anulat` | responsabilul | termenul, criteriile de acceptare, pașii, textul |
| `task` | cazul, sau livrabilul, sau proiectul, sau nimic | `de_facut`, `in_lucru`, `asteapta`, `de_verificat`, `incheiata`, `anulata` | responsabilul | contractul taskului, întreg: legăturile (`caz`, `activitate`, `proiect`, `livrabil`), checklistul, comentariile, contribuțiile, istoricul; felul de lucru dedus |
| `observatie` | nimic | `noua`, `analizata`, `inchisa` | | cine a scris-o, felul, despre ce (cheia elementului), urmarea, textul |
| `rol` | organizația | `pornit`, `pregatit` | titularul | personajul, funcția, de ce se ocupă, titularul, dacă are agent, mandatul (face singur, întreabă omul, nu face); din 1.2, `text`, fișa întreagă fără antet |

Câteva lămuriri:

- **Subprocesul și etapa** nu au titlu în fișiere: titlul lor e id-ul.
- **Felul de lucru** se declară la activitate. La task e dedus din responsabil: `autonom` când responsabilul e un rol, altfel `om` (manual sau asistat). Nu e un câmp de ales pe ecran.
- **Taskul** își păstrează contractul (`task-v1`) întreg. Câmpurile comune (id, titlu, stare, responsabil, versiune, cale) stau o singură dată, în forma comună.
- **Observația** nu are părinte: Jurnalul Operațional nu e un nivel al ierarhiei. `despre` e cheia elementului la care se referă și poate numi un element care nu e în instantaneu (șters, sau închis de mult).
- **O trimitere care nu duce nicăieri nu se inventează.** Procesul cu un macroproces care nu există urcă la organizație; taskul unui caz care nu mai există rămâne fără părinte. Lipsa apare în `erori`.
- **Frații se afișează în ordinea din `elemente`**: activitățile în ordinea procesului (subprocesul, după activitatea lui `dupa`), etapele în ordinea proiectului, livrabilele după termen, cazurile și observațiile de la cele mai noi, taskurile în ordinea în care au apărut.

## Instantaneul

```
Instantaneu { contract, la, loc: { id, nume, fel, limba, repetitie, proba }, om: { id, nume }, elemente, actori, vederi, rulari, erori }
```

- `om` e omul de la calculator.
- `loc.proba` (1.2): organizația e una de probă, inventată (`proba: true` în `loc.yaml`).
- `inlocuiri` (1.3), la task, proiect, livrabil și observație: schimbările unui om înlocuite la unirea a două calculatoare (același câmp, schimbat de doi oameni înainte să sincronizeze; a rămas varianta mai nouă): `{ id, la, camp, valoare, pentru, inlocuitDe, vazuta, text }`. `text` e gata scris pentru `pentru`. Cele nevăzute ale omului se arată la „Te așteaptă”, până la `inlocuire.vazuta`.
- `rulari` (1.2): rulările autonome ale agenților, din `memorie/rulari/`, cele mai noi întâi, din aceeași fereastră de zile ca elementele închise: `{ la, proces, activitate, rol, rezultat, task, cost, rezumat }`. `activitate` e a taskului la ștafetă; `rol` e al activității rulate; `task` e cheia taskului rulării.
- `actori` dă numele de afișat: oamenii locului, rolurile lui și asistenții personali ai oamenilor.
- `erori` sunt fișierele care nu s-au putut citi și ce ar face programul să greșească (o activitate numită în proces care nu are fișier, un rol fără fișă), fiecare cu `cale` și `mesaj`.

**Vederile** sunt cele patru din metodologie și „taskurile mele”. Fiecare e lista cheilor rădăcinilor ei, în ordinea de afișat; de la ele se coboară prin `parinte`.

| Vedere | Rădăcinile |
|---|---|
| `operational` (Sistemul Operațional) | macroprocesele, apoi procesele fără macroproces |
| `crestere` (Sistemul de Creștere) | strategiile, apoi proiectele fără strategie |
| `jurnal` (Jurnalul Operațional) | observațiile, cele mai noi întâi |
| `roluri` (Roluri și agenți) | rolurile pornite, apoi cele pregătite |
| `taskurileMele` | taskurile deschise de care răspunde omul de la calculator: întâi termenul cel mai apropiat, apoi prioritatea |

Taskurile fără părinte ale altor oameni nu sunt în nicio vedere; se iau din `elemente`, după `tip`.

**Ce intră.** Implicit, elementele deschise și cele închise în ultimele 30 de zile (taskuri, cazuri, proiecte, livrabile, observații). Părintele unui element e mereu în instantaneu, oricât de vechi. Modelul (macroprocese, procese, activități, strategii, roluri) intră întotdeauna. Cu `--inchise <zile>` se schimbă numărul de zile; cu `--tot` intră tot, și taskurile din coș (cele cu `cos`, aduse din v1).

## Operațiile

Lista e fixă. Intrarea e un obiect JSON; `null` la un câmp opțional înseamnă „nimic”.

| Operația | Ce face | Cere | Poate primi |
|---|---|---|---|
| `task.creeaza` | Creează un task: liber, într-un caz sau într-un proiect | `titlu`, `responsabil` | `caz`, `activitate`, `proiect`, `livrabil`, `descriere`, `pasi`, `termen`, `ziLucru`, `solicitant`, `continua`, `verificator`, `participanti`, `prioritate`, `fel`, `criteriu`, `creare` |
| `task.modifica` | Schimbă câmpuri; un task închis se redeschide cu o stare deschisă | `id`, `versiune` | `titlu`, `descriere`, `caz`, `activitate`, `proiect`, `livrabil`, `responsabil`, `participanti`, `solicitant`, `continua`, `inceput`, `ziLucru`, `termen`, `durataMin`, `prioritate`, `fel`, `stare`, `motiv`, `verificator`, `criteriu`, `cerinte`, `cerere`, `blocataDe`, `ordine`, `recurenta` |
| `task.pas` | Adaugă un pas în checklist; cu `pas`, îl corectează sau îl scoate | `id`, `versiune` | `text`, `executant`, `zi`, `lista`, `pas`, `sterge` |
| `task.bifeaza` | Bifează un pas sau, cu `gata: false`, îl debifează | `id`, `versiune`, `pas` | `gata` |
| `task.comenteaza` | Adaugă un comentariu | `id`, `text` | `mentiuni` |
| `task.contribuie` | Scrie o contribuție: ce a adus cineva în task | `id`, `rezumat` | `stare`, `pas`, `materiale`, `agent` |
| `task.incheie` | Încheie taskul: `reusita`, `nereusita` sau `anulata` | `id`, `versiune`, `rezultat` | `explicatie`, `subprocese` |
| `caz.deschide` | Deschide un caz și creează taskul primei activități | `proces`, `titlu` | `context` |
| `caz.inchide` | Închide un caz înainte de capăt, cu rezultatul lui | `id`, `rezultat` | |
| `caz.anuleaza` | Anulează un caz și taskurile lui deschise | `id`, `explicatie` | |
| `proiect.creeaza` | Creează un proiect | `titlu`, `responsabil` | `id`, `strategie`, `divizie`, `stare`, `inceput`, `conditiiFinalizare`, `etape`, `obiectiv`, `decizie` |
| `proiect.modifica` | Schimbă un proiect; închiderea cere `decizie` | `id`, `versiune` | `titlu`, `responsabil`, `strategie`, `divizie`, `stare`, `inceput`, `conditiiFinalizare`, `etape`, `obiectiv`, `decizie` |
| `livrabil.creeaza` | Creează un livrabil într-un proiect | `proiect`, `titlu` | `id`, `etapa`, `responsabil`, `termen`, `stare`, `criteriiAcceptare`, `pasi`, `text` |
| `livrabil.modifica` | Schimbă un livrabil | `id`, `versiune` | `titlu`, `etapa`, `responsabil`, `termen`, `stare`, `criteriiAcceptare`, `pasi`, `text` |
| `observatie.adauga` | Scrie o observație în Jurnalul Operațional | `text` | `fel`, `despre`, `subiect` |
| `observatie.analizeaza` | O observație nouă devine analizată | `id`, `versiune` | |
| `observatie.inchide` | Închide o observație cu ce a ieșit din ea | `id`, `versiune`, `urmare` | `legatura` |
| `inlocuire.vazuta` | 1.3: omul înlocuit a văzut rândul; doar el îl marchează, fără versiune; răspunsul e elementul rândului | `cheie`, `id` | |

- `id` e `id`-ul elementului, așa cum vine în instantaneu. La `livrabil.modifica` e deci cel compus, `<proiect>/<livrabil>`. La creare, `id` e numele nou (la livrabil, numele lui în proiect); fără el, iese din titlu.
- `task.modifica` primește doar o stare deschisă; încheierea și anularea se fac cu `task.incheie`. Explicația e obligatorie, în afară de reușită. Starea `asteapta` cere `motiv`.
- `task.comenteaza` și `task.contribuie` nu cer versiune: se adaugă, deci mai mulți pot scrie deodată.
- `creare` e cheia unei creări: aceeași cheie, reluată, întoarce același task, nu unul nou.
- La `task.incheie`, `subprocese` spune ce subprocese ale procesului se aplică de aici înainte în cazul taskului. Programul nu evaluează condiții: o spune cine închide taskul dinaintea subprocesului.

**Modelul organizației nu are operații de scriere.** Macroprocesele, procesele, subprocesele, activitățile, diviziile, strategiile și rolurile le schimbă oamenii, din chat, ca fișiere. O interfață le arată; cine vede ceva de schimbat scrie o observație. O operație pe un asemenea tip (`proces.modifica`) primește `interzis`.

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

O operație refuzată nu schimbă nimic. O singură excepție: la `task.incheie`, dacă ștafeta cazului nu poate continua (activitatea următoare lipsește din model), taskul rămâne încheiat, iar eroarea spune de ce; aceeași încheiere, reluată cu versiunea nouă, duce ștafeta la capăt.

### Cine scrie

Autorul unei scrieri se dă lângă intrare: `de` (`om:<id>`, `rol:<id>`), cu `sesiune`, `rol` și `client` (numele interfeței), opționale. La comandă stau în același JSON cu intrarea. Fără `de`, scrie omul de la calculator.

## Comanda

```
node contract.js instantaneu [--inchise <zile>] [--tot] [--loc <cale>]
node contract.js operatii
node contract.js operatie <nume> '<json>' [--loc <cale>]
node contract.js versiune
```

Răspunsul e JSON. La o eroare, forma e cea de mai sus, iar comanda iese cu codul 1. Fără `--loc`, locul e folderul curent.

## Ce nu fixează contractul

- **Cum ajung datele la interfață**: prin comandă sau printr-un serviciu local. Funcțiile sunt în `nucleu/contract.js` (`instantaneu`, `executa`, `operatii`).
- **Cum arată ecranul.**

## Schimbarea contractului

- Tipurile, tabelele din `verifica.js`, exemplele și acest fișier se schimbă împreună. Testul `teste/contract.test.js` ține la fel tipurile și tabelele, verifică exemplele și instantaneul adevărat față de ele.
- Exemplele se refac din povestea testului: `FOUNDEROS_SCRIE_EXEMPLE=1 node --test teste/contract.test.js`.
- O versiune mică a contractului doar adaugă: versiunea crește cu o zecimală la o adăugire (1.1) și cu o unitate când se schimbă sau se scoate ce există (2.0).

## De unde vine

Din contractul Punții v1 s-au luat regulile: cheile fără diacritice, textele gata scrise, versiunea contractului, verificarea versiunii la scriere, erorile cu cod și starea de acum la conflict, fișierul de exemple și testul lui. Ierarhia v1 nu s-a luat.
