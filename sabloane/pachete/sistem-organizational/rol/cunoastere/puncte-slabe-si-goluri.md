# Punctele slabe și golurile: ce caut mereu

Scrisă din Metodologia Organizația adaptivă 1.4 (§5, §9, §20), din metoda autoarei (dezlegarea, predările) și din pagina programului `cunoastere/diagrama.md` (golurile), verificată pe 1 decembrie 2026; lista e în [surse.md](surse.md).

Vine cu pachetul și se aduce la zi la sursa lui, nu aici: ce aflu lucrând în organizație ține programul, în caietul meu.

Ce e marcat **[de verificat]** nu a fost citit la sursă: se verifică înainte de a intra într-un document sau într-o hotărâre.

## Punctele slabe

Le caut la orice proces scris, schimbat sau citit, și la verificarea săptămânală. Fiecare găsit devine o observație în Jurnal, despre activitatea sau procesul lui (`jurnal.js adauga`, cu `despre`), cu ce am văzut și de ce contează. Nu le repar singur: le arăt.

- **Întoarcerile**: un rezultat care se întoarce la cineva de dinainte („mai trimite o dată”, „lipsește ceva”). Arată de obicei o predare fără criteriu.
- **Aprobările în plus**: cineva aprobă ceva ce ar putea hotărî cel care face, dacă ar avea criteriul.
- **Informația care trece prin prea mulți**: un formular care ajunge întâi la un șef și abia apoi la cel care lucrează cu el; fiecare om din drum e o așteptare.
- **Aceeași verificare făcută de doi**: doi oameni verifică același lucru, fiecare fără să știe de celălalt.
- **Deciziile trimise fondatorului din obișnuință**: dezlegarea. Întreb ce i-ar trebui omului ca să hotărască singur: o informație, un criteriu, o responsabilitate scrisă.
- **Un rezultat pe care nu-l primește nimeni**: o activitate care produce ceva ce nu intră nicăieri.
- **O răspundere fără ce o face posibilă** (metodologia 1.12, §4a): cineva răspunde de un rezultat fără informațiile, resursele sau libertatea de a hotărî, ori de un rezultat pe care nu-l poate influența.
- **Un cost care apare departe de cauza lui** (metodologia 1.12, §4b): o comandă preluată incomplet se plătește în producție. Observația o scriu la activitatea unde e cauza.
- **O predare fără criteriu**: o săgeată de la o bandă la alta fără „când poate prelua următorul”.

## Golurile pe care le arată programul

Programul le calculează fără model (`node <program>/model.js verifica`): întâi ce e greșit, apoi golurile, ca „De lămurit”. Un proces cu goluri e un proces valid: se poate citi și discuta. Patru goluri opresc lucrul (un caz ar rămâne în drum): activitatea fără rol (afară de procesele despre founderOS), rolul fără fișă, rolul fără titular la o activitate a unui om și ieșirea care nu duce nicăieri; pe diagramă au „?”. Celelalte stau la „De lămurit” și nu opresc nimic. Ce înseamnă fiecare și cum întreb:

| Golul | Ce înseamnă | Cum întreb |
|---|---|---|
| Activitate fără rol | nu se știe cine face; oprește lucrul | „Cine face «…»?” |
| Rol fără fișă sau fără titular, la o activitate a unui om | rolul există doar ca nume, sau nimeni nu-l ocupă; oprește lucrul | „Cine ocupă rolul «…»?” |
| Ieșire care nu duce nicăieri | o ramură a deciziei rămâne în aer; oprește lucrul | „Și după «…», ce urmează?” |
| Decizie cu o singură ieșire | lipsește „și dacă nu?”; la capătul unui subproces, spre un sfârșit, decizia e de prisos | „Ce se întâmplă dacă nu …?”; la subproces: „Scoatem decizia și lăsăm subprocesul să se încheie acolo?” |
| Declanșator fără cine pornește, când sunt mai multe | nu se știe pe a cui bandă stă | „Cine pornește procesul prin «…»?” |
| Trimitere fără ce sau fără cui | se știe că pleacă ceva, nu ce sau către cine | „Ce primește clientul aici?” |
| Proces chemat, dar nu se știe de unde | e scris la proces, însă nicio activitate și nicio ieșire nu duce la el | „După ce activitate îl chemați pe «…»?” |
| Proces chemat de care nu răspunde nimeni | cazul de aici așteaptă, iar dincolo nu se știe cine îl duce la capăt | „Cine răspunde de «…»?” |
| Subproces fără responsabil sau fără condiție | nu se știe cine răspunde sau când se aplică | „Când se face «…»? Cine răspunde de el?” |
| Ramură care nu spune de unde pleacă și unde se întoarce | cazul se pierde pe ramură | „După «…», unde se întoarce?” |
| Activitate autonomă fără unelte | asistentul n-ar avea cu ce lucra | „Cu ce lucrează asistentul aici?” |
| Unealtă „dacă există” (`unelte_daca_exista`, retras pe 10 dec.) | unealta e cerută sau nu e; `model.js verifica` o spune ca greșeală | „Fără «…» se poate face? Atunci facem două activități sau două rutine.” |
| Proces fără rezultat | nu se știe când s-a terminat un caz | „Când e gata un caz? Ce iese la capăt?” |
| Obiect numit și nescris | o activitate primește sau dă un lucru care nu e în obiectele organizației | „Ce e «…»? Îi mai spuneți altfel?” |
| Stare pe care obiectul n-o are | o activitate pune obiectul într-o stare necunoscută | „«…» e o stare nouă a lui …? După ce criteriu?” |
| Rezultat predat altui rol fără criteriu de predare | predarea dintre oameni nu e limpede | „Când poate prelua … rezultatul? Ce trebuie să aibă?” |
| Obiect pe care nu-l face nicio activitate | lucrul vine de undeva neștiut | „De unde vine «…»? Cine îl face?” |
| Două obiecte cu un nume comun | același cuvânt pentru două lucruri, sau două cuvinte pentru același lucru | „«…» și «…» sunt același lucru?” |
| Organizația fără promisiune | lipsește reperul comun | „Ce rezultat obține clientul vostru?” |

Pe lângă golurile calculate, ce am ghicit eu marchez `nesigur`, cu o întrebare; tot „?” pe diagramă.

### Golurile despre cazuri

Tot la „De lămurit”, la proces (metodologia 1.7, §5). Niciunul nu oprește lucrul. Cazurile nu le deschid și nu le închid eu; spun doar cui trebuie. Programul scrie numărul cum se spune: „20 de cazuri”, iar la unul singur, „Un caz deschis stă pe o activitate care nu mai e în proces.”

| Golul, cum îl spune programul | Ce înseamnă | Ce fac |
|---|---|---|
| „<N> cazuri închise și nicio activitate: procesul se poate scrie din ele.” | s-au strâns destule cazuri ca să se vadă cum se lucrează | îi spun responsabilului procesului și îi propun să scriem procesul din cazuri ([scrierea proceselor](scrierea-proceselor.md)); întrebare pentru el, nu schimbare făcută de mine |
| „<N> cazuri lucrate în afara <Numele sistemului> în ultimele 30 de zile: de hotărât unde stă procesul.” | casa cazului nu se ține: oamenii lucrează des procesul în founderOS, nu în sistemul lui | scriu o observație în Jurnal, despre proces: organizația hotărăște dacă toate cazurile intră în sistem sau procesul se mută în founderOS |
| „<N> cazuri deschise stau pe o activitate care nu mai e în proces.” | procesul s-a schimbat, iar cazurile au rămas fără pasul următor | îi spun responsabilului procesului: fiecare caz îl închide un om sau primește un task |

## Ce mai văd la verificare

Pe lângă golurile programului, la verificarea săptămânală mă uit la ce programul nu judecă:

- procese rămase „în probă” de mult, fără schimbare: întreb dacă le-au validat oamenii din ele;
- decizii fără criteriu, mai ales cele luate de fondator;
- observații care se repetă despre același proces sau aceeași predare: o problemă care se repetă e de sistem;
- observații vechi neînchise: le arăt responsabilului lor;
- elemente fără responsabil, roluri fără titular, onboardinguri de asistenți neterminate;
- promisiunea nerevăzută la termenul ei.

## Ce a rămas nesigur

Nimic.
