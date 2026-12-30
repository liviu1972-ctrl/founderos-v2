---
id: founderos-v2-jocul-antreprenorial
date: 2026-12-01
status: working
scope: os/founderos
---

# Cartea Mădălinei, ontologia și founderOS: analiza

Pe 1 dec. 2026, Liviu a adus două lucruri noi față de ce a stat la baza founderOS v2:
- **Cartea Mădălinei, „Jocul Antreprenorial”**, prima variantă (versiunea din 1 dec.). E temelia metodologiei, din care au ieșit numele canonice.
- **Un video despre ontologie** în sistemele cu agenți, despre care el și Mădălina spun că e vital pentru founderOS.

A cerut ca founderOS să fie analizat și redefinit cu ele, înainte de nivelul 2 și înainte să hotărâm ce face agentul Yobi. Documentul acesta e analiza, pentru discuție. Nu se construiește nimic din el fără hotărârea lui Liviu și a Mădălinei.

**Unde stă cartea.** Copia e în `lucru/surse/jocul-antreprenorial/2026-12-01.md`. Variantele următoare vin lângă ea, cu data lor în nume. `lucru/` e în afara Git, din alegerea arhitectului: depozitul programului ajunge prin clonă la fiecare client, iar cartea e o ciornă nepublicată. Așa, cartea stă doar pe calculatorul lui Liviu. Dacă vor să fie și în program, se mută în `docs/` cu un singur commit.

**Avertismentul lui Liviu, ținut în tot documentul:** metodologia a fost făcută întâi pentru oameni și pentru digitalizare, iar agenții au venit pe parcurs. Nu tot ce e în carte e despre agenți. Mai jos, fiecare idee e trecută la cine folosește întâi: oamenii, sistemele digitale sau agenții.

## 1. Cartea, pe scurt

Cartea are cinci părți. Fiecare adaugă un strat peste cel dinainte.

1. **Jocul începe cu tine.**
   - Fondatorul e primul sistem al companiei.
   - Maturizarea înseamnă ca ce știe el să devină cunoaștere a tuturor.
   - De la fondatorul-salvator la fondatorul-arhitect.
   - Procese, oameni, sisteme.
   - Structură fără rigiditate, libertate fără haos.
2. **Fluxul de valoare.**
   - Cele cinci trepte: creație și validare, marketing, vânzări, execuție și livrare, încasare și feedback.
   - Promisiunea de valoare și matricea de marketing.
   - Calificarea leadurilor: necalificate, calificate și VIP, iar VIP-urile au un traseu de explorare.
   - Diagrama de proces și diagrama Swimlane: declanșatorul, activitatea numită cu verb și obiect, decizia cu criteriul ei, rezultatul, benzile pe roluri, ștafeta dintre oameni, traseul principal întâi, validarea cu oamenii, AS-IS și TO-BE.
   - „Ești aici” și explorarea care precedă sistematizarea.
3. **Oamenii.**
   - Nivelurile de responsabilitate: operatorul, specialistul, ownerul de proces, ownerul de funcțiune, iar la fondator, cauzalitatea.
   - Cinci trepte de competență: formarea, execuția însoțită, competența stabilă, autonomia, mentoratul.
   - Performanța, evaluarea care începe cu sistemul și recrutarea pornită din proces.
   - Onboardingul de trei luni și salarizarea pe trei componente.
   - Codul de apartenență, sistemul „locuibil” și agentul ca unealtă a omului.
4. **Finanțele.** Costurile legate de procese, centrele de cost, Activity Based Costing, costul fiecărui rezultat, ownerul care răspunde de rezultat și de cost, profitul operațional, activitatea curentă despărțită de proiectele de creștere.
5. **Creșterea și „Jocul continuă”.**
   - Jurnalul Operațional, cu cele două direcții: clarificarea și explorarea.
   - Sesiunea Jurnalului și Proiectele de Creștere.
   - Memoria folosită, nu doar scrisă.
   - De la automatizare la agentizare; responsabilitatea rămâne la oameni.
   - Informarea și transformarea, dezlegarea, eliberarea creatorului.

O observație pentru Mădălina, despre ciornă: mai multe secțiuni din „Oamenii” apar aproape la fel și în „Jocul continuă”, între ele „Sistemul trebuie să fie al oamenilor”, „Memoria organizației trebuie să fie utilizată” și „De la automatizare la agentizare”.

## 2. Ce are deja founderOS din carte

| Din carte | În founderOS azi |
|---|---|
| Fluxul de valoare ca macroproces | Macroprocesul „Fluxul de Valoare” (MP01), arătat și cu un singur proces |
| Diagrama Swimlane | Schema procesului: benzile pe roluri, declanșatorul, deciziile cu ieșiri, sfârșiturile, cei din afară, subprocesul, fazele, harta proceselor |
| Ștafeta dintre oameni | Ștafeta cazului, de la o activitate la alta |
| Diagrama validată de oameni | „Schimbă vorbind”, propunerea păstrată de responsabil, observația scrisă de pe cutie |
| Biblioteca de procese, memoria de lungă durată | Modelul în fișiere, istoria în Git, „Cum a fost” |
| Ownerul de proces | Responsabilul procesului, cu urcarea până la organizație |
| Jurnalul Operațional, sesiunea lui, „omul vede ce s-a întâmplat” | Jurnalul, ședința, cele patru ieșiri, autorul care află (S117) |
| Proiectele de Creștere | Sistemul de Creștere: strategie, proiect, livrabil |
| Memoria folosită (răspunsul dat pe WhatsApp ajunge în baza de cunoștințe) | Somnul organizației, care duce în memoria ei ce s-a aflat în discuții |
| Agentul ca unealtă a omului, potrivit rolului | Agentul rolului, titularul, mandatul |
| Agentul execută sau propune, omul aprobă | Felurile de lucru, acordul omului, „Păstrează” |
| Agentizarea începe cu claritatea procesului | Nivelurile: întâi modelul (2), apoi specialiștii (3), apoi execuția (4, 5) |
| Sistemul „locuibil”, făcut pentru cel care lucrează în el | „Activitatea mea”, Pagina omului, Zona de lucru |

Partea cea mai apropiată de program e „Fluxul de valoare”. Cea mai îndepărtată e „Oamenii”, cu „Finanțele” imediat după.

## 3. Ce aduce cartea nou

Ideile sunt grupate după cine le folosește întâi.

### Întâi pentru oameni

1. **Promisiunea de valoare** e firul cărții: matricea de marketing, sensul muncii, feedbackul clientului întors la oameni. În metodologia 1.3 apare doar în definiția organizației. Ar putea fi un element al organizației, cu matricea lângă el: profilul clientului, nevoia, produsul, unicitatea, beneficiul.
2. **Nivelul de responsabilitate al unui loc din proces.** La un operator, activitatea se descrie prin pașii procedurii. La un specialist, prin intrare, rezultat și criteriile de acceptare, fără pași, fiindcă metoda e a lui. Azi founderOS cere pași la orice activitate (`metoda-yobi.md` §4). Cartea spune că la un specialist pașii nu se scriu.
3. **Funcțiunea și ownerul ei.** De exemplu, marketingul cu cinci procese și un om care răspunde de toate și își alege strategia. Metodologia 1.3 n-are funcțiune: marketingul e un singur proces din MP01. „Strategia unui domeniu” din 1.3 („Strategia de marketing”) e chiar strategia ownerului de funcțiune.
4. **Criteriile:**
   - **de decizie**, ca omul să poată hotărî singur, acolo unde are informația;
   - **de predare și acceptare**, la fiecare săgeată care trece de la un rol la altul.

   În founderOS decizia are întrebare și ieșiri, dar nu are criteriul după care se alege. O activitate are intrare și rezultat, dar nu are condițiile predării.
5. **Competența omului**, în cinci trepte, pe activitate sau pe rol. Din ea ies matricea de competențe, onboardingul de trei luni (cine predă, criteriul verificării, treapta atinsă), evaluarea și salarizarea. founderOS nu ține nimic despre competența oamenilor. Onboardingul pe care îl are e al agenților.
6. **Codul de apartenență**, o formă de guvernanță: principiile după care lucrează oamenii împreună, pe care le pot schimba. Cel mai aproape în founderOS e regulamentul organizației (`reguli.md`), dar acela e făcut pentru sesiuni și agenți, nu pentru oameni.
7. **Dezlegarea.** Fiecare întrebare care se întoarce la fondator arată un criteriu, o informație sau o responsabilitate care lipsește. E o practică a fondatorului. founderOS o poate sprijini, de exemplu cu un fel de observație „criteriu lipsă”.
8. **Explorarea înainte de sistematizare.** Potecile devin alei abia când s-au dovedit. Un proces „în explorare” se deosebește de unul validat, iar AS-IS se deosebește de TO-BE. founderOS are doar `stare: proba` la proces.

### Întâi pentru digitalizare

9. **Costul fiecărui rezultat** (Activity Based Costing): costul unui lead calificat, al unei oferte, al unei unități de produs. Ownerul răspunde și de rezultat, și de cost. Activitatea curentă se ține separat de proiecte. founderOS nu are costuri în model. Are doar costul agenților, la „Cât costă”.
10. **Sistemul făcut pentru rol**: tabla Kanban a vânzătorului, progresul echipei față de capacitate. Asta privește mai ales sistemul de lucru (nivelurile 4 și 6), nu modelul.
11. **Baza de cunoștințe a oamenilor**, deschisă și de pe telefon, pe care o completează și omul nou. founderOS are cunoașterea locului, dar e citită mai ales de agenți. Pentru oameni ar trebui o față a ei în aplicație.

### Întâi pentru agenți

12. **Nivelurile de acces pornesc din proces.** Ce citește agentul, ce sisteme folosește, ce operații face și când cere un om se hotărăsc pe proces. founderOS are mandatul la rol și uneltele la activitate. Cartea pune procesul în față, iar cele două se potrivesc.

Restul cărții despre agenți e deja în metodologia 1.3, Partea IV.

## 4. Numele: unde cartea și metodologia 1.3 spun diferit

Numele canonice se iau din metodologie (`CLAUDE.md`, §3 din specificație). Cartea e temelia metodologiei, deci diferențele de mai jos se hotărăsc de Liviu și Mădălina, în metodologia 1.4. Programul nu schimbă nimic până atunci.

| Cartea | Metodologia 1.3 și programul | De hotărât |
|---|---|---|
| owner de proces | responsabilul procesului | un singur nume |
| owner de funcțiune; funcțiune | — (lipsește) | intră? unde stă: între macroproces și proces? |
| operator, specialist | titular (cine ocupă rolul) | nivelul de responsabilitate, pe rol sau pe activitate |
| sesiunea de Jurnal Operațional | ședința Jurnalului | un singur nume |
| diagrama de proces, Swimlane | schema procesului | „schema” rămâne numele din program? |
| trigger | declanșator | rămâne „declanșator”? |
| traseul principal (happy path) | — | intră ca semn pe schemă? |
| Proiect de Creștere | proiect (în Sistemul de Creștere) | e același lucru |
| baza de cunoștințe | cunoașterea locului | un nume pentru fața ei văzută de oameni |
| promisiunea de valoare, matricea de marketing | doar în definiția organizației | element al organizației? |
| nivel de competență (5 trepte) | — | intră în model? |

## 5. Lumea organizației

### Ce este

Cartea are ontologia în ea, fără să-i spună așa:
- activitatea se numește cu **verb și obiect**: calificare lead, creare ofertă, confirmare comandă;
- rezultatul se desenează ca un **cilindru**, adică un lucru care rămâne;
- la ștafetă, omul trebuie să știe **ce primește și ce predă**, și în ce condiții;
- leadul are **stări**: necalificat, calificat, VIP, fiecare cu criteriile ei;
- decizia întreabă de un lucru: „produsul face parte din **portofoliul validat**?”;
- costul se socotește **pe rezultat**: un lead calificat, o ofertă, o unitate.

Toate obiectele din aceste exemple sunt lucruri care trec prin fluxul de valoare.

**Lumea organizației e descrierea comună a lucrurilor care trec prin fluxul ei de valoare.** Pentru fiecare lucru se spun:
- numele, plus cum îi mai spun oamenii și sistemele;
- ce înseamnă;
- prin ce stări trece și după ce criterii;
- ce activitate îl face, cui îl predă și cine îl primește;
- unde se ține (CRM, Excel, un dosar);
- ce repere îl descriu: politica comercială, matricea de marketing, standardul de producție.

Un exemplu, după carte:

```
Lead (necalificat → calificat | VIP)
  → Ofertă (ciornă → trimisă → acceptată | pierdută)
    → Comandă (confirmată → planificată → livrată)
      → Factură (emisă → încasată)
        → Feedback (al clientului, întors la oameni)
```

Nu e un concept străin de metodologie. E intrarea și rezultatul activității, din definiția ei din 1.3 („transformă o intrare într-un rezultat transferabil”), luate în serios. Azi ele sunt text liber în program (`intrare: "prețul calculat"`, `rezultat: "ciorna ofertei, în Drive"`). „Ciorna ofertei, în Drive” înseamnă de fapt o ofertă, în starea „ciornă”, ținută în Drive.

### Cui folosește, în ordine

1. **Oamenilor.** Tot ce cere cartea pentru oameni se sprijină pe ea:
   - predările limpezi, fiindcă săgeata duce un lucru cu nume, stare și criteriu;
   - „Ești aici”;
   - același cuvânt pentru același lucru;
   - omul nou, care află ce înseamnă un „lead calificat”;
   - costul pe rezultat, fiindcă se poate număra doar ce are nume și stare.
2. **Digitalizării.** Câmpurile unui CRM se aleg din lucruri și stări, nu din ce vrea managerul să vadă. Nivelul 6 devine o potrivire: „oferta noastră” e obiectul cutare din MiniCRM.
3. **Agenților.** Videoul are dreptate: un agent care acționează singur fără sensul comun al lucrurilor e periculos. Dar ordinea e cea de mai sus. Agentul folosește aceeași hartă ca oamenii; nu primește una a lui.

### Program sau agent

**Amândouă, cu roluri diferite, ca la procese.**

- **Programul ține lumea în model**, lângă procese, în fișiere cu formă fixă:
  - o arată oamenilor în aplicație (o pagină a lucrurilor organizației, cu legăturile la procese);
  - o desenează pe schemă (săgeata poartă lucrul și starea lui);
  - o verifică fără model: un lucru pe care nu-l face nicio activitate, un rezultat pe care nu-l primește nimeni, două nume pentru același lucru;
  - o dă oricui lucrează la un proces, om sau agent, odată cu procesul.
- **Oamenii răspund de ea.** Sensul unui lucru e al ownerului procesului care îl face. Cuvintele comune ale organizației sunt ale responsabilului organizației. Lumea se schimbă ca orice parte a modelului: prin Jurnal, prin „Schimbă vorbind” și cu „Păstrează”.
- **Un agent ajută** la scrierea și la ținerea ei în ordine.

Nimic din ea nu trebuie definit dinainte. Lumea crește din procese: fiecare proces scris aduce lucrurile lui.

## 6. Agentul Yobi sau doi agenți

**Recomandarea: un singur agent, agentul Yobi, cu rostul lărgit de la „agentul metodei” la „agentul modelului”.** Modelul înseamnă procesele și lumea lor. Motivele:

1. **Lumea și procesele sunt aceeași hartă.** Un lucru e definit de activitățile care îl fac și îl predau. Doi agenți ar scrie în aceleași procese și s-ar contrazice la fiecare săgeată.
2. **Metodologia îi dă deja agentului Yobi rolul acesta**: participă la orice creare sau schimbare a modelului, ca el să rămână coerent. Lumea e parte din model.
3. **E ce face Mădălina** când lucrează cu o firmă: face vizibil fluxul, numește lucrurile, caută predările neclare. Agentul Yobi e metoda ei pusă într-un agent.
4. **Un agent în plus e un cost pentru client**: încă un onboarding, încă un nume, încă o întrebare „pe cine întreb?”.

Ce face agentul Yobi, concret:

- **Forma.** Fiecare element e scris după metodă, inclusiv numele cu verb și obiect și pașii doar unde e operator.
- **Lumea.** Strânge lucrurile din procese pe măsură ce apar și întreabă când un nume nou seamănă cu unul existent („«oferta acceptată» e oferta din Ofertare?”). Cere criteriile de predare la săgețile dintre roluri.
- **Punctele slabe**, din carte, scrise ca observații în Jurnal:
  - întoarcerile;
  - aprobările în plus;
  - informația care trece prin prea mulți;
  - verificările făcute de doi;
  - deciziile trimise fondatorului din obișnuință;
  - un rezultat pe care nu-l primește nimeni.
- **Fără meseria organizației.** Ce e o ofertă bună la Cartobello știe omul și, de la nivelul 3, agentul rolului.

**Când ar avea sens un agent separat:** la nivelul 6, legarea lumii de un CRM sau ERP e muncă tehnică de integrare. Acolo poate veni un rol prefabricat de integrare, din pachet. Nu e agentul metodei și nu e nevoie de el la nivelul 2.

**Ce nu face agentul Yobi:** oamenii (competența, onboardingul de trei luni, salarizarea) și finanțele (costurile). Acestea sunt meserii, deci roluri de specialist la nivelul 3, în pachete: „Oameni” și „Financiar”. Agentul Yobi le dă forma; specialistul știe conținutul.

## 7. Ce răspunde cartea din golurile agentului Yobi

Din cele 15 locuri `[de completat]` din [metoda-yobi.md](metoda-yobi.md), cartea răspunde, întreg sau în parte, la nouă:

| Golul | Ce spune cartea |
|---|---|
| Cum se numesc activitățile | verb și obiect („creare ofertă”) |
| Cât de mare e o activitate; când o spargi | o activitate cu mulți pași devine subproces; schema ține doar ce privește colaborarea dintre roluri, procedura stă separat |
| Subproces sau proces separat | excepțiile complexe, care pornesc alt proces sau o explorare, se scriu separat |
| Punctele slabe căutate mereu | lista de la §6 |
| Regulile benzilor | o bandă pe rol, iar clientul pe banda lui |
| Cu ce proces se începe | cu fluxul de valoare întreg: cum aduc clienți, cum vând, cum execut; întâi traseul principal |
| Ce întreabă agentul Yobi în prima zi | cele trei întrebări de mai sus și promisiunea de valoare |
| Ședința Jurnalului | periodică, cu oamenii implicați, de la proces spre cauză; omul vede ce s-a întâmplat cu observația lui (fără ritm sau ordine fixe) |
| Ce le spui oamenilor (jurnalul zilnic) | nu sunt evaluați după ce scriu: problemele sunt informații despre sistem, nu greșeli |

Rămân fără răspuns:
- coloanele jurnalului zilnic de activitate, câte zile se ține și de câți oameni;
- cum se recunoaște din jurnal granița dintre două activități;
- felul de lucru ales la un proces nou;
- întrebările despre presupunerile de piață.

## 8. Ce înseamnă pentru nivelul 2

Planul din [niveluri/nivelul-2-plan.md](niveluri/nivelul-2-plan.md) rămâne, cu trei schimbări, dacă le acceptă Liviu și Mădălina:

1. **Onboardingul agentului Yobi pornește din fluxul de valoare**, ca în carte: promisiunea de valoare, cele trei întrebări, harta macroproceselor cu „Ești aici”. Abia apoi vine primul proces.
2. **Lumea crește odată cu primul proces**: intrarea și rezultatul fiecărei activități primesc numele unui lucru, iar săgețile dintre roluri primesc criteriul predării.
3. **Agentul Yobi 0.1 se face din carte și din metodologie.** Mădălina completează doar ce a rămas de la §7.

Mai multe organizații comune pentru Liviu și Mădălina nu schimbă nimic din asta. Fiecare are lumea ei; cuvintele comune ale celor două firme nu se amestecă.

## 9. Hotărârile lui Liviu (1 dec.)

Răspunsurile lui Liviu la cele șase puncte, cu recomandările arhitectului acolo unde a spus „cum recomanzi”.

1. **Numele** (§4), pentru metodologia 1.4:
   - „responsabil” rămâne; „owner de proces” nu intră;
   - „funcțiune” nu intră deocamdată;
   - „titular” rămâne; „operator” și „specialist” nu intră;
   - **„sesiunea de Jurnal Operațional”**, pe scurt „sesiunea de Jurnal” (îndreptat de Liviu, 1 dec.: nu „sesiunea Jurnalului”), înlocuiește „ședința Jurnalului” peste tot. „Ședința” nu se mai folosește. Hotărârea arhitectului: fiindcă „sesiune” înseamnă în program și o discuție cu un agent, numele se scrie mereu cu „de Jurnal”, niciodată „sesiunea” singur, iar numele tehnic e `sesiune-jurnal`;
   - „diagrama procesului” înlocuiește „schema procesului”;
   - „declanșator” rămâne;
   - „baza de cunoștințe” e numele cunoașterii organizației văzute de oameni;
   - „traseul principal” intră ca semn pe diagramă, fără grabă.
2. **Lucrurile care trec prin fluxul de valoare** intră în model, ca lărgire a intrării și rezultatului activității. **Numele, confirmat de Liviu:** un lucru e un **obiect**; stratul nou se cheamă **„obiectele organizației”**; tot modelul (procese, roluri, obiecte) e **„ontologia organizației”**. „Lumea organizației” nu se folosește.
3. **Agentul Yobi** se ocupă de toată ontologia organizației: forma, obiectele și punctele slabe, fără meserie, oameni și finanțe. Se scrie mereu „agentul Yobi”, niciodată „Yobi” singur, fiindcă Yobi e și numele organizației Yobi Manufacturing. Tot pe 1 dec., Liviu a hotărât ca agentul Yobi să țină în mână și funcționarea frameworkului în organizație (memoria, principiile, verificările), iar rolul să se cheme „agentul sistemului organizațional” (§10).
4. **Oamenii și finanțele**: se hotărăsc mai târziu. Până atunci nu intră nimic în model; dacă nivelul 2 cere ceva, doar minimul necesar, spus lui Liviu înainte.
5. **Promisiunea de valoare** (lăsată arhitectului): intră, în forma ușoară. E o secțiune a organizației, cu promisiunea și matricea ei (cui, ce nevoie, ce produs, ce unicitate, ce beneficiu), prima întrebare a agentului Yobi la onboarding, arătată pe pagina organizației.
6. **Cartea** rămâne în `lucru/surse/jocul-antreprenorial/`, în afara Git, cât e ciornă nepublicată.

## 10. Cine ține frameworkul viu într-o organizație (hotărât pe 1 dec.)

**Ideea lui Liviu (1 dec.).** founderOS a ajuns un sistem complex: ontologia, Jurnalul, memoria organizației și a agenților, somnul, verificările. Cineva trebuie să-l cunoască bine, să verifice din când în când dacă principiile se respectă și să ia măsuri. Pornește prefabricat, dar trebuie să rămână viu și să crească odată cu organizația, deci îi trebuie un responsabil. Liviu propune ca acesta să fie agentul Yobi.

**Răspunsul arhitectului: agent și program, fiecare cu partea lui; agentul Yobi e potrivit.**

| Programul (versiunile lui) | Agentul Yobi |
|---|---|
| Face, la fel de fiecare dată: păstrarea, sincronizarea, somnul, copia, pornirea, marginile | Citește ce arată programul și judecă ce înseamnă în organizația aceea |
| Măsoară, fără model și fără cost: verificarea modelului, verificarea săptămânală a memoriei, plasa regulilor, golurile | Propune măsuri: observații în Jurnal, taskuri de lămurire, pregătirea sesiunii de Jurnal |
| Păzește: drepturile, frânele, opririle tari. Paza nu depinde niciodată de judecata unui agent | Ține minte ce e propriu organizației (în caietul lui) și crește odată cu ea |
| Se schimbă doar prin versiuni noi, aceleași pentru toți | Stă de vorbă cu oamenii și cu responsabilul |

Pe scurt: **programul face și măsoară, agentul Yobi judecă și propune, omul hotărăște.** Doar programul nu ajunge, fiindcă e același peste tot și nu vede contextul. Doar agentul nu ajunge, fiindcă ar fi scump și nesigur acolo unde trebuie să fie sigur.

**De ce agentul Yobi:**
1. Lucrează cu același lucru: sistemul organizației, nu meseria ei. Ontologia și mecanismele frameworkului sunt două fețe ale aceluiași sistem.
2. În carte, fondatorul-arhitect privește sistemul ca să-l facă să meargă fără el. Agentul Yobi e unealta lui pentru asta, exact ce face Mădălina ca consultant.
3. Un agent separat pentru memorie ar trebui oricum să cunoască modelul, iar doi agenți s-ar călca pe picioare.
4. Agentul Yobi vine deja cu orice organizație.

**Ce ar face, concret, o dată pe săptămână și înaintea fiecărei sesiuni de Jurnal.** Programul îl trezește doar dacă are ce să-i arate (ca frâna ceasului: fără semne, fără model, fără cost).
- **Ontologia:** goluri, obiecte pe care nu le face nimeni, nume duble, procese rămase „în probă”, decizii fără criteriu.
- **Jurnalul:** observații vechi neînchise, probleme care se repetă, observații „de discutat” care așteaptă sesiunea de Jurnal.
- **Memoria:** ce a găsit verificarea săptămânală (pagini vechi, contraziceri rămase deschise, cărți de reverificat), un somn care n-a rulat, o copie neurcată pe GitHub.
- **Principiile:** elemente fără responsabil, roluri fără titular, onboardinguri neterminate, întrebări care se întorc mereu la fondator (dezlegarea din carte).

**Ce rămâne neschimbat:**
- somnul rămâne al locului, nu al unui rol (hotărârea lui Liviu din 24 nov.); agentul Yobi urmărește doar ce iese din el;
- agentul Yobi nu schimbă singur modelul și nu atinge programul. Ce găsește despre founderOS însuși (o funcție care nu ajunge) devine observație „despre founderOS”, care ajunge la dezvoltare.

**Hotărât de Liviu (1 dec.):**
1. **Împărțirea:** programul face și măsoară; agentul Yobi verifică (din când în când, cu judecata lui, pe lângă ce măsoară programul), judecă și propune; omul hotărăște.
2. **Numele rolului:** **„agentul sistemului organizațional”**, propus de Liviu și susținut de arhitect. Se potrivește, fiindcă „Sistemul Organizațional” e în metodologie numele întregului, iar agentul ține tocmai întregul: ontologia și mecanismele. O singură condiție: numele se spune mereu întreg. „Agentul sistemului” singur s-ar încurca cu „sistemul de lucru” (CRM-ul, nivelul 6). În vorbire rămâne „agentul Yobi”. În metodologia 1.4, rândul „Agentul metodei, agentul Yobi” devine „Agentul sistemului organizațional, agentul Yobi”.
3. **Mandatul** nu se hotărăște acum. Agentul Yobi e un rol prefabricat, ca oricare altul: îl facem noi, în pachetul lui, și acolo hotărâm ce face singur și ce face cu acordul omului.
4. **Locul personal:** rolul acesta îl are asistentul, pentru locul lui.
5. **Restul** merge pe recomandările arhitectului de mai sus.

## 11. Cartea terminată (30 dec.)

Mădălina a terminat cartea și a trimis tot textul pe 30 dec. 2026. Urmează corectura și editura. Copia e în `lucru/surse/jocul-antreprenorial/2026-12-30.md`, lângă ciorna din 1 dec., tot în afara Git. Liviu a cerut să intre în metodologie, împreună cu asistentul Yobi. Rezultatul e [metodologia 1.12](<FounderOS_structura framework v1.12.md>). Secțiunile 1–10 de mai sus rămân cum au fost scrise pe ciornă.

### Ce s-a schimbat față de ciornă

| Capitolul | Ce e nou |
|---|---|
| Fluxul de valoare | Același conținut, mai strâns. |
| Oamenii | Cele trei niveluri spuse limpede (responsabilitate, competență, performanță); „Macroprocesul Oameni”, cu patru procese legate în cerc; un exemplu de venit construit pe componente. |
| Finanțele | Mult mai larg: legătura conturilor contabile cu centrele de cost, repartizarea cheltuielilor comune, inductorii de cost, prețul de listă, politica comercială, alocarea pentru viitor, profitul deosebit de banii din cont. |
| Creșterea | Sesiunea de Jurnal are ritm (o dată pe săptămână) și întrebarea ei; ce nu s-a rezolvat revine; amânarea se explică; Jurnalul păstrează contextul hotărârilor. |
| Jocul continuă | Rescris. Conține acum arhitectura: cele trei sisteme, scara Sistemului Operațional, modelul și execuția, oglinda, Jurnalul ca legătură, șase capacități ale Sistemului Agentic, 11 principii. Secțiunile care se repetau din „Oamenii” au ieșit. |

### Ce a intrat în 1.12

| Din carte | Unde |
|---|---|
| Codul de apartenență; promisiunea confirmată de piață; feedbackul ajuns la cei care au lucrat | §3 |
| Nivelurile de responsabilitate, de competență și de performanță; funcțiunea; cauzalitatea fondatorului; autonomia și dezlegarea; cele patru procese ale macroprocesului Oameni | §4a, nouă |
| Costul pe rezultat, centrul de cost, inductorul de cost, profitul operațional, prețul de listă, politica comercială, alocarea resurselor | §4b, nouă |
| Sistemul locuibil | §5 |
| Bugetul și momentele de verificare ale proiectului | §8 |
| Momentul problemei și momentul analizei; ritmul; amânarea; contextul păstrat | §9 |
| Automatizarea față de lucrul ca agent; ce se lămurește înainte ca un asistent să lucreze singur | §12, §13 |
| Explorarea precedă sistematizarea | §20 |

**Rămâne doar în carte**, pentru că ține de meserii: leadurile necalificate, calificate și VIP, „Give Value”, procesele de marketing, calculul prețului, exemplele de sume. Intră în pachetele rolurilor (vânzări, marketing, oameni, financiar), când se fac.

### Hotărârile din 1 dec. pe care le atinge

Pe 1 dec. (§9, punctele 1 și 4), funcțiunea, operatorul și specialistul nu intrau „deocamdată”, iar oamenii și finanțele se hotărau mai târziu. În 1.12 au intrat, la cererea lui Liviu de a integra cartea terminată, ca definiții pentru oameni:

- **Operator și specialist** sunt niveluri de responsabilitate, nu alte nume pentru titular. Fără ele, evaluarea și salarizarea din carte nu se pot spune.
- **Funcțiunea** nu e element de structură. Nici scara din carte (organizație, divizie, macroproces, proces, subproces, activitate, pas) nu o conține.
- **Programul nu ține nimic din ele.** Contractul, aplicația și verificarea modelului rămân neschimbate până hotărăște Liviu ([propuneri](propuneri.md), 30 dec.).

### Numele, hotărâte de Liviu pe 30 dec.

Liviu a confirmat cele patru recomandări. Numele metodologiei se spune întreg, cu tot cu cuvântul „metodologia”.

1. **Numele metodologiei.** Cartea îi spune „Organizația adaptivă” și nu numește FounderOS nicăieri. Hotărât: **Metodologia Organizația adaptivă**, iar founderOS e programul ei.
2. **„Owner” sau „responsabil”.** Cartea spune „owner de proces” și „owner de funcțiune”, iar la Finanțe și „responsabil de proces”, „manager”. Metodologia spune „responsabil”. Hotărât: rămâne „responsabil”. Cititorul cărții va găsi alt cuvânt în program.
3. **Codurile L0–L6.** Cartea le are în două desene și în paragraful despre structura Sistemului Agentic; metodologia le-a scos în 1.3, fiindcă adâncimea se schimbă când apare un element opțional. Hotărât: ies și din carte, înainte de editură; le scoate Mădălina.
4. **„Agent” sau „asistent”.** Din 1.9 (27 dec., cu acordul Mădălinei), AI-ul unui rol e „asistentul”, iar „agent” spune că lucrează singur. Cartea folosește mai ales „agent AI” și, de două ori, „asistenți și agenți AI”. Hotărât: rămâne „asistent”.

### Ce a cerut Mădălina, în discuția ei cu asistentul Yobi (30 dec.)

- **Titularul asistentului sistemului organizațional**: la început, automat, administratorul organizației; rolul se poate preda altui om. A intrat în 1.12, §12 și §17.
- **„Task” în loc de „Pas”**: propus și retras de ea în aceeași discuție. Rămâne „pas”.
- **Subprocesul** (din 19 dec.): „o buclă care intră doar la un declanșator suplimentar”. În §3 e spus ca „ceva în plus față de drumul obișnuit”, fiindcă „declanșator” e numele a ceea ce pornește un caz.

### Pentru Mădălina, înainte de corectură

- **Profitul operațional are două înțelesuri.** La „De la profitul global la costul fiecărui rezultat”, cei 66.000 € sunt „profit operațional” înainte de costurile administrative. La „Profitul operațional și capacitatea de regenerare”, e ce rămâne după cheltuielile comune. În 1.12, primul se numește „rezultatul fluxului de valoare”.
- **Tabelul „De la model la execuție”** e cel dinainte de decizie, sfârșit, obiect și proces chemat. Nu e greșit, doar mai scurt decât metodologia de azi.
- **Rămășițe de pe pânză:** „Structura 1”, „Cod QR”, „Programul de mentorat”, „Proces de contractare” ca rânduri singure; desenul etapelor vânzării apare de două ori.
- **Două paragrafe aproape la fel** în „De la promisiunea de valoare la procesele de marketing” („Îmi place acest exercițiu…” și „Îmi place această etapă…”); la fel, fraza despre managerul care nu vede costurile apare de două ori în „Finanțele”.
- **Scăpări de scriere:** „awerness”, „hartile spatiului”, „Fara această libertate, organizatia nu utilizeaza”, „recunoscute i prin premii”, „obținute proiectele de crestere”, „sa își păstreaze”.
- Calculele din exemple sunt corecte (costul pe rezultat, prețul de listă, venitul pe componente, alocarea).
