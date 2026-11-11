---
id: founderos-arhitectura-pe-metodologie
date: 2026-11-11
status: aprobata
scope: os/founderos
---

# founderOS pe metodologie: arhitectura întreagă

Arhitectura founderOS ca și cum [metodologia](<FounderOS_structura framework v1.2.md>) ar fi fost de la început. Aprobată de Liviu pe 11 nov. 2026 („rămân toate propunerile tale”); [specificația](specificatie.md) și programul sunt rescrise pe ea. Documentul rămâne ca explicație a hotărârilor; contractul de lucru e specificația.

Hotărârile lui Liviu de la care pornește (11 nov.): metodologia e cea care contează și numele ei se folosesc peste tot; numerotarea L0–L6 nu se preia; structura de foldere se regândește acum, cât suntem în dezvoltare; Partea IV (Sistemul Agentic) e singura în care avem un cuvânt de spus; proiectele din v1 se aleg la trecerea fiecărui loc, nu acum.

## 1. Ce se schimbă și ce nu

**Rămâne cum e:** memoria (conversațiile, căutarea, consolidarea, starea, proveniența notelor), sincronizarea, drepturile omului, ceasul cu frâna, biblioteca rolului, pachetele de roluri, cele trei hook-uri, „treaba e ancora”.

**Se schimbă:** vocabularul, structura unui loc, formatele muncii (ce era proiect / lucrare / sarcină și procedură / rutină), harta de la pornire, migrarea. Apare un contract pentru interfețe.

**Hotărârile vechi care au produs problema:** maparea `domains/<d>` → `proiecte/<d>` din §6 (a adus în v2 ierarhia Punții V4) și rândul din §21 care îngheța vocabularul din §3.

## 2. Numerotarea nivelurilor

În founderOS nu apare niciun cod de nivel. Fiecare element se recunoaște după numele lui, care e unic: „activitate”, „livrabil”, „proces”.

Motivul, ca arhitectură: un număr de nivel spune adâncimea, iar adâncimea nu e stabilă. Versiunea 1.1 a trebuit să renumeroteze tot (L0–L5 a devenit L0–L6) doar fiindcă a apărut Divizia; un sistem care ar fi ținut „L4” în date ar fi avut acum date greșite. În plus, nivelurile opționale (divizie, subproces, etapă) fac ca același element să stea la adâncimi diferite de la o organizație la alta.

Corespondența dintre cele două sisteme rămâne utilă pentru explicat și se ține ca tabel de perechi, fără coduri: macroproces ↔ strategie, proces ↔ proiect, subproces ↔ etapă, activitate ↔ livrabil. Organizația, divizia, pasul, taskul și checklistul sunt comune.

Pentru metodologie (de discutat cu Mădălina): fie tabelul „în oglindă” rămâne fără coduri, fie codurile primesc litera sistemului (O și C). Codurile MP01–MP04 pot rămâne ca etichete; în founderOS id-ul macroprocesului e numele lui (`flux-de-valoare`).

## 3. Numele

### Din metodologie, întocmai

| Nume canonic | Nume tehnic | Ce înlocuiește în v2 de azi |
|---|---|---|
| Organizație | `organizatie` | „firmă”; `firme\` devine `organizatii\` |
| Divizie | `divizie` | nu exista |
| Sistemul Operațional | `operational` | „Operațiuni” |
| Sistemul de Creștere | `crestere` | „Proiecte” |
| Macroproces | `macroproces` | nu exista |
| Proces | `proces` | era doar un cuvânt în §8 |
| Subproces | `subproces` | nu exista |
| Activitate | `activitate` | „procedura” ca unitate de muncă |
| Pas | `pas` | la fel |
| Procedură | `procedura` | rămâne, mai îngust: instrucțiunile unei activități |
| Caz | `caz` | „lucrarea” operațională și „rularea” unei rutine |
| Task | `task` | „sarcină” |
| Checklist | `checklist` | la fel |
| Strategie | `strategie` | nu exista |
| Proiect | `proiect` | același cuvânt, acum cu sensul adevărat (temporar, sub o strategie) |
| Etapă | `etapa` | etapele lucrării din v1 |
| Livrabil | `livrabil` | „lucrare” |
| Jurnalul Operațional | `jurnal-operational` | nu exista |

Cuvântul „jurnal” rămâne doar al Jurnalului Operațional. `memorie/jurnal/` (ce s-a făcut într-o sesiune) devine `memorie/sesiuni/`; „jurnalul schimbărilor” din bibliotecă devine „lista schimbărilor”.

### Ale noastre, pentru partea cu agenți (hotărâte de sesiune)

| Nume | Ce înseamnă | Ce înlocuiește |
|---|---|---|
| **Rol** | Postul din organizație care răspunde de activități. Cuvântul e al metodologiei („sub responsabilitatea unui rol”) | la fel, dar acum poate exista și fără agent |
| **Titular** | Omul care ocupă rolul și primește excepțiile | la fel |
| **Agent** | AI-ul unui rol: personajul, vocea, cunoașterea, caietul, biblioteca. Un rol are cel mult un agent | „rolul” ca personaj AI; „execuția” |
| **Mandat** | Ce are voie agentul: face singur, întreabă omul, nu face | la fel; ține locul „misiunii” din propunerea Părții IV |
| **Fel de lucru** | Cine execută un task: **manual**, **asistat** sau **autonom** | regimurile „chemat” și „pornit” |
| **Declanșator** | Ce deschide un caz: un om, timpul sau un eveniment (email) | „rutina” ca obiect separat |
| **Gazdă** | Contul și calculatorul pe care rulează execuțiile autonome | „executant” (se confunda cu „cine execută taskul”) |
| **Rulare** | O încercare a agentului de a executa autonom un task | la fel |
| **Loc** | Termen tehnic: folderul și repo-ul unei organizații sau al spațiului personal | la fel |

Rămân neschimbate: administratorul agenților, ceasul, caietul, cunoașterea, biblioteca, sertarele, personajul și vocea. „Treabă” rămâne cuvântul de zi cu zi din regula „treaba e ancora”: o treabă e un caz, un livrabil sau un task.

### Cele trei feluri de lucru

| Fel | Cine execută | Cine răspunde de task | Cu ce unelte | În v2 de azi |
|---|---|---|---|---|
| **manual** | omul, fără agent | omul | ale lui | task cu responsabil om |
| **asistat** | omul, cu agentul rolului lângă el, în sesiune | omul | conectorii și drepturile omului | regimul „chemat” |
| **autonom** | agentul rolului, fără om de față | rolul; excepțiile merg la titular | doar `unelte_permise` ale activității | regimul „pornit” |

„Semiautonom” nu e al patrulea fel: e autonom cu puncte unde agentul se oprește. Un pas pe care agentul nu-l poate face singur oprește taskul și îl trece titularului; mecanismul există („blocată”).

Felul de lucru se declară la **activitate** (cum se face de obicei) și se vede la **task** din cine e responsabilul. Nu e un câmp de ales pe ecran la fiecare task (hotărârea din v1, 31 oct., rămâne).

## 4. Partea IV: Sistemul Agentic, varianta noastră

Propunerea Mădălinei are dreptate în esență: sistemul e transversal, nu înlocuiește celelalte două și nu primește singur autoritate asupra obiectivelor, bugetelor, responsabilităților sau regulilor. Ce aș schimba e tabelul de sinteză, unde agentul capătă unități proprii: misiuni, acțiuni agentice, acțiuni autorizate. Acolo s-ar naște a treia ierarhie de muncă, lângă procese și proiecte, adică exact amestecul din Puntea V4.

Varianta propusă, în șase reguli:

1. **Agentul nu are muncă a lui.** Lucrează în aceleași taskuri, cu același checklist, în cazurile și proiectele celor două sisteme. Sistemul Agentic nu adaugă niveluri.
2. **Agentul ține de un rol.** Rolul e postul; titularul e omul; agentul e AI-ul rolului. Un rol poate fi doar al omului, fără agent.
3. **Trei feluri de lucru:** manual, asistat, autonom (mai sus).
4. **Mandatul spune limitele.** Ce face singur, ce întreabă, ce nu face. Uneltele și drepturile sunt ale omului când e de față și ale activității când nu e.
5. **Agentul lucrează în execuție, nu în model.** Scrie în cazuri, taskuri, checklist și în caietul lui. Procesele, activitățile, proiectele, rolurile și regulile le schimbă oamenii. Când vede ceva de schimbat, agentul scrie o observație în Jurnalul Operațional.
6. **Ce învață agentul rămâne al organizației:** caietul rolului și memoria.

Cele șase capacități din propunere se regăsesc în ce există:

| Capacitate | Unde e în founderOS |
|---|---|
| Observare, Contextualizare | memoria organizației, căutarea, sertarele rolului |
| Analiză, Recomandare | ciorne, propuneri și observații în Jurnalul Operațional |
| Acțiune | taskuri executate asistat sau autonom, în limitele mandatului |
| Îmbunătățire | caietul rolului, consolidarea |

Coloana „Sistem Agentic” din sinteză ar deveni:

| Dimensiune | Sistem Agentic |
|---|---|
| Scop | Inteligență și acțiune asistată |
| Organizare | Roluri, agenți, mandate |
| Unitate centrală | Agent (al unui rol) |
| Execuție | Rulare (asistată sau autonomă) |
| Unitate de lucru / rezultat | aceeași: activitate sau livrabil |
| Muncă atribuită | Task, același |
| Confirmare pași | Checklist, același |
| Continuitate | Agentul susține continuu ambele sisteme; ce învață stă în caietul rolului |

## 5. Structura de foldere

Structura de azi nu e cea mai bună pentru metodologie: `proiecte/<p>/{lucrari,sarcini}` ține un singur sistem și pune execuția sub el.

### Principiile

1. **Fiecare element al modelului e un fișier Markdown cu antet**, iar id-ul lui e numele fișierului sau al folderului.
2. **Ierarhia se ține prin trimiteri în antet, nu prin foldere în foldere.** Un proces are `macroproces:` și `divizie:` și își numește subprocesele; un livrabil are `etapa:`. Așa nivelurile opționale chiar sunt opționale, iar adăugarea unei divizii sau mutarea unui proces la alt macroproces nu mută niciun folder și nu rupe nicio legătură.
3. **Folder în folder doar acolo unde copilul nu poate exista fără părinte și nu se mută:** activitățile în procesul lor, livrabilele în proiectul lor.
4. **Modelul stă separat de execuție.** Modelul (procese, activități) se schimbă rar, de oameni; execuția (cazuri, taskuri) se scrie zilnic, de oricine, și de agenți. Despărțite pe foldere, regula 5 din Partea IV se poate verifica: raportul lunar arată cine a schimbat modelul.
5. **Taskurile stau toate într-un singur loc**, fiindcă taskul e elementul comun al celor două sisteme. Calea unui task nu se schimbă niciodată, nici când e mutat la alt livrabil.
6. **Nimic nu e obligatoriu.** O organizație poate avea doar roluri și taskuri; un proces poate sta fără macroproces; o activitate, fără pași.

### Calculatorul

```
C:\founderos\
  program\
  personal\             spațiul personal al omului; aceeași structură, totul opțional
  organizatii\
    yobi\
  arhiva\
```

Cine nu are nicio organizație lucrează în spațiul personal, cu aceleași două sisteme, dacă le vrea.

### Un loc

```
<loc>\
  AGENTS.md  CLAUDE.md  loc.yaml  reguli.md  membri.yaml
  divizii\<id>.md                          opțional
  operational\
    macroprocese\<id>.md                   cele patru, din șablon
    procese\<proces>\
      proces.md                            macroproces, divizie, declanșator, rezultat, subprocese, ordinea activităților
      standard.md                          opțional: ce e propriu procesului
      activitati\<activitate>.md           rol, intrare, rezultat, fel de lucru, pași, procedura
    cazuri\<an>\<caz>.md                   execuția unui proces; lângă el, <caz>\ pentru materiale
  crestere\
    strategii\<id>.md
    proiecte\<proiect>\
      proiect.md                           strategie, divizie, obiectiv, responsabil, început, condiții de finalizare, stare, etape
      standard.md                          opțional
      livrabile\<livrabil>.md              etapă, responsabil, termen, criterii de acceptare, pași; <livrabil>\ pentru materiale
  taskuri\<an>\<id>.md                     toate taskurile; trimit la caz și activitate, sau la proiect și livrabil, sau la nimic
  jurnal-operational\<an>\<data>-<subiect>.md
  roluri\
    harta.md
    <id>\  fisa.md  caiet.md  cunoastere\  biblioteca\  indrumari\ (onboardingul, biblioteca)
  cunoastere\                              a organizației; aici și standardele sistemelor folosite (Airtable)
  memorie\
    stare.md  sesiuni\  decizii\  conversatii\  rulari\
  .claude\
```

Ce dispare: `proiecte\<p>\lucrari`, `proiecte\<p>\sarcini`, `rutine\`, `roluri\<id>\proceduri\` (îndrumările de întreținere ale agentului trec în `indrumari\`; muncile rolului devin activități ale proceselor).

### Formatele noi, pe scurt

```markdown
--- proces.md ---
id: ofertare
macroproces: flux-de-valoare        # opțional
divizie:                            # opțional
declansator: { fel: om }            # om | timp | email; la timp și email, câmpurile rutinei de azi
gazda: organizatie                  # doar la declanșator automat; organizatie | <id om>
rezultat: "oferta trimisă clientului"
activitati: [calcul-pret, redactare, trimitere]     # ordinea
subprocese:
  - { id: negociere, cand: "clientul cere alt preț", activitati: [recalculare] }
```

```markdown
--- activitati/redactare.md ---
id: redactare
rol: vanzari
fel_de_lucru: autonom               # manual | asistat | autonom
intrare: "prețul calculat"
rezultat: "ciorna ofertei, în Drive"
unelte_permise: [citeste-drive, scrie-drive]    # doar la autonom
citeste_din_afara: false

## Pași
- Ia prețul din taskul precedent
- Completează șablonul de ofertă
- Verifică textul cu limba.js

## Procedura
Instrucțiunile pe larg, când e nevoie de ele.
```

Taskul păstrează contractul de azi (versiune, istoric, contribuții, verificări, unire automată); se schimbă doar legăturile: `caz` și `activitate`, sau `proiect` și `livrabil`, în locul lui `proiect` și `lucrare`. O observație din Jurnalul Operațional are: cine a scris-o (om sau rol), despre ce (proces, activitate, caz, proiect), felul (problemă, blocaj, neconformitate, oportunitate), starea și ce a ieșit din ea (o ajustare, un task, o propunere de proiect, o informație pentru strategie).

## 6. Cum merge un caz

Singurul mecanism cu adevărat nou. Nu e un motor de procese; e ștafeta din v1 (1 nov.), pusă pe activități.

1. **Cazul se deschide** de un om („ofertă pentru clientul X”) sau de declanșator (timp, email). Programul creează fișierul cazului și taskul primei activități, cu pașii ei drept checklist.
2. **Când un task se închide**, programul creează taskul activității următoare din ordinea procesului și îi dă rezultatul celui dinainte.
3. **Felul de lucru al activității hotărăște cine îl ia:** manual sau asistat, apare la titularul rolului; autonom, îl pornește ceasul la bătaia următoare, cu limitele de azi ale unei rutine.
4. **Subprocesul** e o condiție scrisă în cuvinte. Cine închide taskul dinaintea lui spune dacă se aplică; programul nu evaluează condiții.
5. **Cazul se închide** când se închide ultimul task, cu rezultatul procesului.

Ce face azi o rutină devine un proces cu declanșator automat și o singură activitate autonomă. Ceasul, frâna, scadențele, reluarea fără dubluri și limitele rămân; se schimbă de unde citește (din `proces.md`) și ce creează (un caz și taskul lui; id-ul rulării de azi devine id-ul cazului).

## 7. Scenarii

Cu exemplul de referință: Yobi, Liviu, Mădălina, Luciana.

**A. Organizație nouă, nimic definit.** Liviu creează Yobi. Are asistentul lui și taskuri fără părinte. Cele două sisteme sunt goale și nu-l încurcă. E felul de lucru de azi.

**B. Un proiect.** Liviu spune „vreau să implementăm un CRM”. Sesiunea face proiectul `implementare-crm`, sub strategia „Digitalizare și automatizare”, cu trei livrabile, fiecare cu responsabil, termen și criterii de acceptare. Taskurile se fac asistat. La sfârșit, Liviu hotărăște închiderea.

**C. Un proces cu trei feluri de lucru.** Procesul „Ofertare”, în Fluxul de Valoare. Mădălina deschide cazul „Ofertă client X”. Calculul prețului e asistat: taskul apare la ea, îl face cu agentul rolului Vânzări. Redactarea e autonomă: la închiderea calculului, ceasul pornește agentul, care scrie ciorna în Drive. Trimiterea e manuală: taskul apare la Mădălina, care trimite oferta ea însăși. Cazul se închide.

**D. Fosta rutină.** „Verificarea lunară SSM”: proces cu declanșator lunar, o activitate autonomă a rolului SSM, titular Luciana. În fiecare lună se deschide un caz; agentul parcurge checklistul; ce nu poate face rămâne task la Luciana.

**E. Îmbunătățirea continuă.** La a treia ofertă întârziată din lipsa prețului, agentul Vânzări scrie o observație în Jurnalul Operațional. Liviu o citește la revizia săptămânală și face din ea un proiect, „Lista de prețuri la zi”. Livrabilul lui schimbă activitatea „calcul preț”. Schimbarea în model o face un om.

**F. Fără pași.** Un antreprenor își scrie activitățile fără pași. Taskurile ies fără checklist și se închid cu un rezultat. Nimic nu-l obligă la mai mult.

**G. Divizia apare mai târziu.** Yobi deschide o a doua linie de produse. Se adaugă două fișiere în `divizii\` și câmpul `divizie:` pe procesele care țin de fiecare. Niciun folder nu se mută, nicio legătură nu se rupe.

**H. Rolul prefabricat.** Pachetul `ssm-su` aduce rolul (fișa, cunoașterea, biblioteca, onboardingul) și procesele lui, cu activitățile lor, pe care instalarea le pune în `operational\procese\`.

## 8. Contractul pentru interfețe

Contractul e forma datelor dintre framework și orice interfață, cu versiune proprie, ca în v1 (unde ajunsese la 3.7). Interfețele sunt variante de afișare și de interacțiune peste același contract.

- **Ce citește o interfață:** un arbore de elemente, toate cu aceeași formă de bază: tipul (numele canonic), id-ul, titlul, părintele, starea, responsabilul și câmpurile proprii tipului. Fiindcă părintele e o trimitere, o interfață simplă poate arăta doar procesele, alta doar activitățile, alta tot, fără un contract diferit.
- **Patru vederi:** Sistemul Operațional (macroprocese, procese, cazuri), Sistemul de Creștere (strategii, proiecte, livrabile), Jurnalul Operațional, Roluri și agenți. Pe lângă ele, „taskurile mele”.
- **Ce scrie o interfață:** doar printr-o listă fixă de operații (deschide un caz, creează, modifică și închide un task, bifează un pas, scrie o observație, creează un proiect sau un livrabil). Sunt aceleași operații pe care le folosește sesiunea din chat. Interfața nu scrie fișiere.
- **Reguli luate din contractul v1:** cheile fără diacritice, textele de afișat gata scrise în limba organizației, verificarea versiunii la scriere, erorile cu cod, un fișier de exemple și un test care verifică exemplele față de tipuri.
- **Ce nu fixează contractul:** cum ajung datele la interfață (serviciu local sau comandă) și cum arată ecranul.

Se scrie odată cu rescrierea programului: `contract/founderos.d.ts`, `exemple.json` și testul lor. Interfața standard vine după.

## 9. Cum rămâne metodologia de bază

- Ordinea autorității: ce spune Liviu în sesiune, metodologia, specificația.
- Specificația se rescrie pe metodologie; §3 are două tabele, ca aici: numele canonice, întocmai, și numele noastre, definite față de ele.
- Un nume canonic se schimbă doar când se schimbă metodologia. La o versiune nouă a ei, sesiunea spune ce diferă și ce atinge în program.
- Un test al programului semnalează numele retrase („sarcină”, „lucrare”, „rutină”, codurile de nivel) în șabloane, în specificație și în textele pe care programul le arată omului.
- Fiecare loc primește de la program o pagină cu numele canonice (`cunoastere/metodologie.md`), ca agenții să vorbească la fel peste tot.

## 10. Observații pentru versiunea următoare a metodologiei

De dus Mădălinei; nu blochează nimic.

1. „Sistem operațional” are două sensuri: definiția Organizației și unul dintre cele trei sisteme.
2. Rolul, Procedura și Responsabilul sunt folosite, dar nu sunt definite.
3. Nu spune cine răspunde de un caz cap-coadă.
4. Nu spune dacă există task fără proces și fără proiect. founderOS îl permite.
5. La Jurnalul Operațional e scrisă doar ierarhia Sistemului de Creștere.
6. Codurile de nivel (punctul 2 de aici) și Partea IV (punctul 4 de aici).

## 11. Ce s-a hotărât

1. **Partea IV**, varianta de la punctul 4: aprobată de Liviu și scrisă în metodologia v1.2 (11 nov.).
2. **Mersul unui caz** (punctul 6): ștafeta simplă, fără condiții evaluate de program; construită așa.
