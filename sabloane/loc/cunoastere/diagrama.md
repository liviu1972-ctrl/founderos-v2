# Diagrama procesului: ce se scrie în plus

Pagina programului, ca `formate.md`; nu se editează aici. Totul e opțional: un proces scris fără ele rămâne valid și se desenează. Diagrama din aplicația founderOS e desenată din aceste câmpuri, de program; nimeni nu aranjează nimic de mână.

**În `proces.md`:**

```yaml
din_afara: [{ id: client, titlu: "Clientul" }]   # cine din afară intră în proces; id-ul nu e al unui rol
declansatoare:                                   # în câte feluri pornește; toate duc la prima activitate
  - { id: chestionar, titlu: "Chestionar completat", cine: client }   # cine: unul din `din_afara` sau un rol
  - { id: contact-direct, titlu: "Contact direct", cine: client }
benzi: [manager-cont, director-vanzari]           # ordinea benzilor pe diagramă; o scrie programul la gesturile cu mouse-ul: o păstrezi
faze:                                            # activități principale la rând, cu nume („fază”; „etapă” e a proiectului)
  - { id: descoperire, titlu: "Descoperire", activitati: [d1, d2, d3] }
sfarsituri:                                      # unul singur cu rezultat; celelalte, fără
  - { id: contract-semnat, titlu: "Contract semnat", fel: rezultat, proces: comanda }   # proces: cazul se încheie și se deschide unul acolo
  - { id: client-pierdut, titlu: "Client pierdut", fel: fara-rezultat }
subprocese:                                      # pe lângă id, titlu, cand, dupa, apoi, activitati:
  - { id: special, titlu: "Dimensiune specială", responsabil: operator-personalizari, rezultat: "cotația nouă", eticheta: "dimensiune specială", cand: "…", activitati: [incadrare] }
  - { id: necalificat, titlu: "Lead necalificat", cand: "…", activitati: [recomandare], apoi: "sfarsit:client-pierdut" }   # se încheie aici
procese_chemate:                                 # alt proces, căruia îi așteptăm rezultatul
  - { id: mostre, proces: livrare-mostre, dupa: cotatie, cand: "clientul vrea mostre", eticheta: "vrea mostre", apoi: urmarire, trimite: { cui: client, ce: "Mostrele" } }
```

`declansatoare` stă lângă `declansator`, care rămâne al programului (om, timp, email); cel automat nu se mai scrie aici. La deschiderea cazului, omul alege prin ce a pornit sau sare peste (`caz.js deschide`, cu `"prin": "<id>"`).

`responsabil` e un rol cu fișă; `eticheta` e textul scurt de pe săgeată. Un subproces la care duce o decizie nu are `dupa`: ieșirea îi ține locul.

**În activitate:**

```yaml
asteapta: client                                 # unul din `din_afara`
trimite: { cui: client, obiect: mostre }         # ce primește cineva din afară din munca asta; sau, fără obiect, ce: "Confirmarea"
decizie:
  intrebare: "Ce răspunde clientul la cotație?"
  ia: client                                     # un rol sau unul din afară; fără el, rolul activității
  criteriu: "acceptă dacă prețul e sub buget"    # opțional: după ce se alege
  iesiri:
    - { eticheta: "acceptă", duce: mai-departe }
    - { eticheta: "dimensiune specială", duce: "subproces:special" }
    - { eticheta: "nu acceptă", duce: "sfarsit:client-pierdut", trimite: { cui: client, ce: "Mulțumiri" } }   # un gest mic
    - { eticheta: "altă ofertă", duce: "proces:ofertare" }   # cazul trece în alt proces
```

Programul nu evaluează condiții: la „Gata”, cine închide taskul alege ieșirea dintre cele scrise (`task.js incheie`, cu `"iesire": "<eticheta>"`). O ieșire spre un sfârșit închide cazul cu acel rezultat; spre alt proces, îl închide și deschide unul acolo, dacă procesul își ține cazurile în baza (altfel spune unde se lucrează). O decizie stă doar pe o activitate principală, dacă duce la un subproces.

**Granița cu cei din afară** (metodologia 1.10): cei din afară pornesc, primesc, sunt așteptați sau decid; nu au activități. Ce primesc se scrie la activitatea rolului care trimite (`trimite`), iar programul desenează plicul sau obiectul pe banda lor, cu săgeată punctată, și sfârșitul după el. **Gestul mic** (`trimite` pe o ieșire) îl face cine încheie activitatea; la „Gata”, programul i-l amintește și nu trimite nimic. Îl fac activitate separată când o face alt rol, când are termenul ei sau mai mulți pași. **Un subproces după care cazul se închide** are `apoi: "sfarsit:<id>"`; nu inventez o decizie cu o singură ieșire ca să ajung la sfârșit. Dacă după ultima lui activitate cazul fie se închide, fie merge mai departe, e o decizie adevărată, cu amândouă ieșirile.

**Procesul chemat** (metodologia 1.11). La o bucată de lucru mai mare întreb: **„Lucrul acesta ar exista și fără procesul de față?”** Nu: e subproces, pe banda celui care îl face. Da, și ne întoarcem cu rezultatul: e proces chemat (`procese_chemate`). Da, și nu ne mai întoarcem: e un sfârșit cu trimitere (`proces`, la sfârșit). Rolurile din procesul chemat nu primesc bandă aici, iar el nu se trece la `din_afara`.

`proces` e id-ul procesului chemat, care are folderul lui; dacă nu există încă, îl scriu ca ciornă sau întreb. `dupa` e activitatea principală după care se cheamă: fără `cand`, de fiecare dată; cu `cand`, doar când o cere omul la „Gata” (`task.js incheie`, cu `"cheama": "<id>"`). În locul lui `dupa`, îl poate chema ieșirea unei decizii: `duce: "cheama:mostre"`. `apoi` spune unde ne întoarcem: o activitate principală sau `sfarsit:<id>`; fără el, la activitatea următoare. `trimite` e ce primește cineva din afară de la el.

Cazul de aici rămâne deschis și așteaptă; programul deschide un caz legat în procesul chemat. Când acela se încheie cu rezultat, ștafeta continuă singură. Fără rezultat, omul de aici primește un task cu întrebarea ce urmează: mergem mai departe, îl cerem din nou sau închidem. Când procesul chemat se lucrează în alt sistem, programul nu deschide nimic acolo: pune aici un task care îl urmărește, cu adresa lui, iar omul îl încheie când a venit rezultatul.

**Decizie după decizie** (metodologia 1.8): un romb pune o singură întrebare, iar pe fiecare ieșire scrie un singur răspuns, fără virgule care adună două răspunsuri („calificat, produs standard” sunt două). Două întrebări sunt două decizii: ieșirea primei poartă, în locul lui `duce`, decizia a doua, cu întrebarea, cine o ia și ieșirile ei (cel mult trei romburi la rând):

```yaml
decizie:
  intrebare: "Leadul e calificat?"
  iesiri:
    - { eticheta: "nu", duce: "sfarsit:lead-pierdut" }
    - eticheta: "da"
      decizie:
        intrebare: "Produsul e special?"
        ia: operator-personalizari                 # o poate lua alt rol; rombul stă în banda lui
        iesiri:
          - { eticheta: "da", duce: "subproces:special" }
          - { eticheta: "nu", duce: mai-departe }
```

La „Gata”, ieșirea se alege cu drumul întreg: `"iesire": "da › nu"` (se primește și `da > nu`). Când găsesc într-un proces o întrebare dublă, o despart așa sau o pun la „De lămurit”; programul o arată și el acolo.

**Obiectele activității** (metodologia 1.4): `intrare` și `rezultat` pot numi obiecte, în stările lor: `{ obiect: lead, stare: calificat }` sau o listă (`- { obiect: oferta, stare: ciorna }`, `- "în Drive"`); textul liber rămâne bun. Când rezultatul trece la alt rol: `criteriu_predare: "are buget și termen"` (când îl poate prelua următorul). Activitatea se numește cu verb și obiect („Creare ofertă”).

**Obiectul**, `operational/obiecte/<id>.md`: un lucru care trece prin fluxul de valoare; crește din procese, nu se scrie dinainte.

```yaml
id: lead
titlu: "Lead"
alte_nume: [client potențial]                    # cum îi mai spun oamenii și sistemele
stari:
  - { id: necalificat, titlu: "necalificat" }
  - { id: calificat, titlu: "calificat", criteriu: "are buget și termen" }
unde: "MiniCRM, pipeline-ul Vânzări"
repere: [cunoastere/politica-comerciala.md]
```

Corpul: ce înseamnă, în una-două propoziții. Responsabilul nu se scrie: e al procesului care îl face. `model.js obiecte` le arată, cu activitățile care le fac și le primesc.

**Ordinea fluxului**, în fișierul macroprocesului (`operational/macroprocese/<id>.md`): `procese: [atragere, ofertare, comanda]`, procesele lui, în ordinea în care trece clientul prin ele; și cutiile goale, cu `activitati: []`. Un proces care merge în paralel stă în șir, la locul lui. Le scrie omul, cu sesiunea; programul le desenează pe pagina „Sistemul Operațional”, pune pe săgeată obiectul predat (când rezultatul ultimei activități a unui proces e intrarea primei activități a următorului) și arată „!” unde modelul spune altceva. Fără listă, macroprocesul rămâne o hartă.

**Promisiunea de valoare**, `promisiune.md`, în rădăcina organizației (locul personal nu are): `promisiunea` (rezultatul clientului, una-două propoziții), `responsabil` (`om:<id>`; fără el, al organizației), `revizuire` (lunar | trimestrial | semestrial | anual), `profiluri: [{ cui, nevoia, produsul, unicitatea, beneficiul }]`; corpul, liber. `model.js promisiune` o arată.

**Procedura pe pași:** sub `## Procedura`, câte un `### 1. Titlu` pe pas, cu același număr ca pasul din `## Pași`; pe diagramă, un clic pe pas duce la partea lui.

**Ce a ghicit asistentul:** `nesigur`, în activitate (`[{ parte: rol | loc | decizie | titlu, intrebare }]`) sau în `proces.md` (cu `la: subproces:<id>` sau `activitate:<id>`; fără `la`, procesul). O singură întrebare scurtă, în cuvinte obișnuite („Aprobă Mădălina sau Liviu?”). Pe diagramă apare „?”; răspunsul omului vine înapoi la asistent. Ce nu știi deloc lași gol: golul îl arată programul, fără `nesigur`.

**Propunerea din aplicație:** când omul cere o schimbare de lângă diagramă, asistentul lucrează pe o copie a procesului, într-un folder din afara locului (calea e în cererea lui), nu în `operational/`. Scrie ce a înțeles, nu inventează ce nu i s-a spus, pune `nesigur` unde a ales singur, păstrează întocmai ce nu i s-a cerut și verifică: `node <program>/model.js verifica --propunere <folder>`. Primul rând al răspunsului spune, pentru om, ce s-a schimbat. Omul apasă „Păstrează” (programul scrie și salvează) sau „Renunță”. Omul poate schimba și cu mouse-ul (o activitate trasă pe altă bandă, redenumită, adăugată, ștearsă): programul scrie atunci în aceeași copie, iar cererea ta poate veni după gesturile lui; pornești de la fișierele din copie, cum sunt.

**Dintr-o imagine:** o diagramă veche sau o poză cu o tablă se citește cutie cu cutie: activitățile, romburile (deciziile, cu ieșirile scrise pe săgeți), benzile (rolurile), ramurile și sfârșiturile. O cutie desenată pe banda clientului (sau a altcuiva din afară) nu devine niciodată activitate: e o pornire („Completează chestionarul”: un declanșator), o primire („Primește oferta”: `trimite`, la activitatea rolului care trimite) sau o decizie („Acceptă?”: `decizie`, cu `ia`). Când nu se vede care, întreb, cu `nesigur`. Un proces nou intră cu `stare: proba`. Ce nu se citește sau nu se vede (cine face, unde se întoarce o ramură) rămâne gol sau devine `nesigur`; un rol se numește doar dacă există în `roluri/`.

**Golurile:** programul le calculează (`model.js verifica` spune ce e greșit, apoi golurile ontologiei, ca „De lămurit”). Opresc lucrul: o activitate fără rol (afară de procesele despre founderOS), un rol fără fișă, un rol fără titular la o activitate a unui om, o ieșire care nu duce nicăieri. Sunt de lămurit: un declanșator fără cine pornește, când sunt mai multe; o trimitere fără ce sau fără cui; un proces chemat care nu spune de unde se cheamă sau de care nu răspunde nimeni; o decizie cu o singură ieșire, un subproces fără responsabil sau fără condiție, o ramură care nu spune de unde pleacă și unde se întoarce, o activitate autonomă fără unelte, un proces fără rezultat; din 1.4, un obiect numit și nescris, o stare pe care obiectul n-o are, un rezultat predat altui rol fără `criteriu_predare`, un obiect pe care nu-l face nicio activitate, două obiecte cu un nume comun și organizația fără promisiune.
