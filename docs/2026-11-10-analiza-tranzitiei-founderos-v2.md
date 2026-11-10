---
id: analiza-tranzitiei-founderos-v2-2026-11-10
date: 2026-11-10
status: proposal
scope: os/founderos
---

# Analiza trecerii la founderOS v2

Recomandarea: reconstrucție separată, după direcția specificației, cu migrare controlată a patrimoniului și reutilizare selectivă a componentelor. Specificația este suficientă pentru verificările F0, dar are nevoie de completări înainte să fie contractul complet de implementare.

Analiza privește [specificația din 10 noiembrie](2026-11-10-founderos-v2-specificatie.md), codul programului la `7bc7030` și regulile actuale relevante. Repo-ul programului era curat la verificare. Este analiză statică și confruntare cu documentația oficială; nu s-au executat probele F0, conectori, rutine sau teste de acceptare și nu s-au schimbat drepturi ori programul.

## 1. Ce se schimbă cu adevărat

V2 separă explicit trei lucruri: persoana cu asistentul și conturile ei, organizația cu memoria și munca ei, platforma care execută. Aceasta este schimbarea utilă; denumirile folderelor sunt consecința ei.

O parte din direcție există deja în [planul din 24 octombrie](../../founderOS/docs/tehnic/plan-arhitectural.md): platforma întâi, date portabile, asistentul persoanei, rolurile organizației, arhivă bogată și context selectiv. Problema actuală este și distanța dintre aceste principii și mecanismele acumulate. V2 trebuie judecat după experiența reală și dependențele eliminate, nu după numărul de fișiere redenumite.

Păstrarea rolurilor comune, cele trei surse de context, separarea fișei de caiet și procedura care produce o sarcină sunt alegeri coerente. Regulile curente într-un document scurt, cu deciziile păstrate ca istorie, pot reduce negocierile repetitive cu trecutul. Independența de model rămâne realistă dacă datele și procedurile sunt neutre, iar comportamentul specific platformei stă în adaptor; nu cere două implementări acum.

## 2. Ce păstrăm și ce reconstruim

| Componentă | Recomandare |
|---|---|
| Cunoaștere, conversații, decizii, lecții, materiale, dovezi | Păstrate cu proveniență și relații; fără comprimare distructivă |
| Proiecte, lucrări, sarcini, responsabilități, contribuții | Păstrat sensul modelului V4; format neutru și cititori v2 |
| Fișe de rol, proceduri și instruiri utile | Rescrise pentru noua autoritate, cu materialele și probele păstrate |
| Captare, căutare, sincronizare | Extrase doar funcțiile necesare; vechiul cod este sursă de soluții și cazuri-limită |
| Conectori MCP | Refolosiți unde funcționează cu identitatea persoanei, cu instalarea și pornirea verificate |
| Copie aprobată, ștampile, generatorul actual de securitate | Nu fac parte din ținta v2 propusă |
| Registru repetat de conexiuni pentru fiecare OS | Înlocuit de conexiunile persoanei și cele declarate pentru automatizări |
| Punte V4 | Interfață opțională peste serviciile v2; extracție separată, fără transplantarea întregului backend |
| Slack | Păstrat în v1 până când calea alternativă folosită efectiv acoperă nevoia; nu reconstruit preventiv în v2 |

Nucleul propriu ar trebui să se limiteze la formatele organizației, citirea și scrierea lor sigură, păstrarea și sincronizarea memoriei, identificarea execuțiilor și migrare. Adaptorul Claude traduce acest nucleu în agenți, instrucțiuni, conectori și lansări native. Puntea folosește aceleași operații. Nu este necesară o nouă buclă generală de orchestrare a agenților.

### Repere verificate în cod

Verificarea tehnică a fost făcută de rolul Tehnologie, în context separat, numai prin citire:

- [Contractul sarcinii](../../founderOS/punte/contract/punte.d.ts), liniile 475–555, păstrează deja solicitantul, responsabilul, continuarea, contribuțiile, verificările, istoricul și legătura către rutină. Nu ar trebui redus la cele câteva câmpuri enumerate în specificație. Originea unei execuții de rutină trebuie deosebită de o simplă legătură către definiția rutinei.
- [Operațiile asupra sarcinilor](../../founderOS/punte/sarcini.js), liniile 478–495, au cheie de creare repetabilă; liniile 874–899 au evidența acțiunilor; liniile 1007–1020 verifică versiunea înaintea modificării. Aceste mecanisme protejează munca și merită desprinse de vechea autorizare. Ele nu garantează singure executarea exact o dată a unui efect extern.
- Același modul folosește explicit `domains/` în căi și validare (liniile 187, 260–297, 365). [Unirea la sincronizare](../../founderOS/hooks/lib/unire-sync.js), liniile 31–32, recunoaște tot căile vechi. Redenumirea în `proiecte/` cere adaptarea ambelor părți.
- [Rutinele actuale](../../founderOS/tools/lib/rutine.js), liniile 580–643 și 717–730, pregătesc textul muncii și rapoarte, fără crearea automată a unei sarcini V4. Legătura procedură → sarcină este funcție nouă. Lacătul actual nu trebuie preluat ca dovadă de revendicare atomică între procese concurente.
- [Arhivarea](../../founderOS/tools/lib/arhiva.js), liniile 638–684, oferă proveniență și deduplicare, dar formatul și redacția au dependențe v1. [Sincronizarea Git](../../founderOS/hooks/lib/git.js), liniile 42–90 și 424–492, include blocări și păstrarea variantelor, nu doar pull/push. [Sincronizarea Punții](../../founderOS/punte/sincronizare.js), liniile 24–36 și 80–83, depinde de observarea chatului activ; eliminarea acesteia cere o alternativă explicită.
- [Bagheta](../../founderOS/punte/bagheta.js), linia 11, importă executarea AI din `mecanism/ai.js`. Renunțarea la Slack nu înseamnă că orice cod aflat sub acel mecanism este inutil: această dependență trebuie extrasă dacă bagheta se păstrează.

## 3. Completările necesare specificației

### Identitatea unei rutine

`titular`, contul aplicației-sursă și contul care execută modelul sunt trei relații diferite. Formula „contul titularului, pe desktopul lui Liviu” nu spune cum ajunge autentificarea titularului acolo. Schimbarea titularului în fișă nu transferă automat accesul la email sau la alte aplicații.

Specificația trebuie să descrie un exemplu complet: cine răspunde de rutina SSM, cu ce identitate citește emailul, ce cont Claude consumă și unde există autentificările. La schimbarea titularului, accesul se verifică înainte de reluare; lipsa lui produce o sarcină pentru om. F0 trebuie să probeze această combinație, nu doar existența programatorului.

### Unelte aprobate versus unelte disponibile

Documentația CLI precizează că `--allowedTools` aprobă folosirea fără întrebare, în timp ce `--tools` restrânge uneltele native disponibile; acesta din urmă nu restrânge uneltele MCP. `--strict-mcp-config` controlează configurațiile MCP încărcate. Prin urmare, câmpul neutru `unelte_permise` are nevoie de o traducere explicită și verificată în adaptor. [Sursa oficială](https://code.claude.com/docs/en/cli-reference).

O rutină care nu trebuie să trimită nu primește o cale alternativă de trimitere prin shell, HTTP sau alt conector. Separat, promisiunea „aplicația cere acordul la orice acțiune externă” trebuie probată pe conectorii reali și pe modul de permisiuni folosit. Nu rezultă automat din prezența omului.

Regulile de refuz pentru fișiere nu acoperă orice acces indirect prin subprocess. Documentația distinge aceste reguli de izolarea la nivelul sistemului de operare. În v2, limita trebuie descrisă exact, fără a reintroduce întregul sistem vechi. [Sursa oficială](https://code.claude.com/docs/en/permissions).

### Reversibilitatea

Afirmația „Git ține minte tot și orice se poate anula” trebuie restrânsă la conținutul versionat. Un mesaj trimis, o modificare într-o aplicație externă sau o informație divulgată nu sunt anulate prin revenirea unui commit. Verificarea periodică este potrivită pentru abateri de regulament într-o echipă de încredere; nu înlocuiește acordul cerut pentru un efect extern.

Nivelul „citire” pe GitHub împiedică publicarea modificărilor în repo-ul comun; nu face copia locală imposibil de editat și nu limitează drepturile persoanei în conectori. Această limită trebuie spusă simplu în contract.

### Memoria simplă trebuie să rămână verificabilă

Se poate renunța la poarta de confirmare și la contractul complex v1 fără să se piardă diferența dintre o observație, o ipoteză și un fapt confirmat. Pentru informațiile consolidate ajung repere minime: sursa, data și starea când aceasta contează. O sugestie a modelului salvată într-un caiet nu devine automat regulă.

Consolidarea trebuie să arate de unde vine informația, ce a înlocuit și unde poate fi regăsit originalul. Caietele pot fi împărțite în note pentru a reduce editarea simultană a aceluiași fișier. Nu este nevoie de un nou registru complicat de memorie.

### Sincronizarea și rulările repetate

Un repo clonat nu înseamnă încă memorie comună actualizată. Sunt necesare reguli scurte pentru aducerea modificărilor, salvare fără internet, conflicte și reluare. Două corecturi făcute de doi oameni trebuie păstrate chiar dacă ating aceeași informație.

Relația `rutina: <id>` arată originea unei sarcini, dar nu identifică fiecare apariție a rutinei. Este necesar un identificator stabil al rulării ori al evenimentului, starea și rezultatul ei. Același email recitit sau aceeași pornire reluată nu trebuie să producă încă o sarcină și încă un efect.

Programatorul desktop poate recupera o singură rulare recentă după o absență, nu toate aparițiile ratate. Procedura trebuie să spună dacă prelucrează intervalul rămas sau doar starea actuală. [Sursa oficială](https://code.claude.com/docs/en/desktop-scheduled-tasks).

### Mutarea datelor și revenirea

Tabelul de corespondență al folderelor este începutul migrării. Mai trebuie: identificatori păstrați, legături relative rescrise, referințe dintre lucrări și sarcini, atașamente, surse ale lecțiilor și arhive locale. Păstrarea istoricului Git nu repară legăturile din documentele mutate.

Pentru fiecare loc trebuie stabilite commitul de plecare și momentul din care numai v2 primește scrieri. Dacă v1 continuă între clonarea inițială și trecere, se importă și diferența finală. Rutinele v1 ale locului sunt oprite înainte de activarea echivalentelor v2.

Revenirea trebuie să păstreze și munca făcută între timp în v2. Repo-ul v1 neatins permite revenirea la trecut, dar nu rezolvă singur transferul muncii noi. Arhiva brută și fișierele grele păstrate numai local au nevoie de backup separat; restaurarea din GitHub nu le include.

### Bugete care măsoară rezultatul

O pagină de reguli și cel mult trei hook-uri sunt constrângeri utile, însă nu măsoară singure complexitatea. Aș urmări și câte intervenții manuale cere instalarea, câte reguli sunt duplicate, cât context se încarcă, cât durează recuperarea după o eroare și câte dependențe v1 mai există.

„Nicio verificare fără incident” ar trebui să privească adăugarea de frâne în lucru. Verificarea migrării, restaurării și permisiunilor promise este necesară înainte de pierderea datelor sau de primul efect nedorit. Testele merită păstrate acolo unde confirmă comportamentul, inclusiv când acesta este determinat de configurație.

## 4. Ordinea recomandată a trecerii

1. **F0: probele care pot schimba proiectarea.** Identitate și conexiuni între locuri, citirea și scrierea memoriei personale, conturile rutinelor pe executor, restricțiile efective, captarea și calea de consum. Rezultatul este o matrice cu versiunea instalată, proba și limita observată. Documentația nu înlocuiește proba.
2. **F1: nucleul împreună cu păstrarea minimă.** Structură, roluri, sarcini, adaptor, captare de bază, salvare și sincronizare. Captarea vine înaintea pilotului real, chiar dacă rutina de consolidare rămâne în F3.
3. **F2: trecerea completă a unui loc mic.** JocOS și stratul personal necesar lui. V2 devine locul real de lucru pentru acesta, cu sursele și legăturile verificate. Nu este un prototip abandonabil.
4. **F3–F4: memoria consolidată și operațiunile.** Regăsire cu surse, consolidare, rutină pe timp și pe eveniment, reluare după întrerupere fără dublare.
5. **F5: Yobi cu oamenii reali.** Editări concurente, același caiet actualizat, funcționare fără internet, revenire, schimbare de titular și revocarea unui acces. Puntea minimă se aduce aici dacă este necesară muncii zilnice a colegilor.
6. **F6–F7: interfețe, migrarea restului și retragerea v1.** Locul personal complet are o singură migrare autoritativă; F2 nu trebuie să creeze o a doua copie personală activă până la F7. Instalarea unei firme curate și restaurarea sunt demonstrate înaintea retragerii mecanismelor vechi.

Înghețarea v1 ar trebui să însemne oprirea funcțiilor noi, cu reparațiile necesare continuității permise până la ultima trecere. Pentru fiecare loc există o singură versiune care primește munca nouă.

## 5. Verdict

Direcția propusă merită urmată. Cel mai mare câștig este o organizație explicabilă prin puține obiecte și reguli curente, care folosește platforma pentru execuție. Cel mai mare risc este eliminarea, odată cu birocrația, a comportamentelor care păstrau munca: proveniență, sincronizare fără pierderi, reluare fără dublare și restaurare.

Pasul următor recomandat este completarea specificației cu aceste contracte scurte și probele aferente, apoi F0 în mediul separat prevăzut. Analiza nu activează v2 și nu schimbă regulile v1.
