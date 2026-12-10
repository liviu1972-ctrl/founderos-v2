---
id: founderos-v2-arhitectura-ceasul-in-cloud
date: 2026-12-09
status: hotarat
scope: os/founderos
---

# Ceasul în cloud: imaginea întreagă

> **Din 10 dec.:** hotărârile lui Liviu din 10 dec. (contul comun și contul organizației, trei feluri de conectori, „Spune-mi pe Slack”, rutinele despărțite, bătaia de pe calculator la :25, gazda pe pas) sunt în specificație, §8 și §19, 117–133, și au întâietate față de acest document, inclusiv față de §8a. Ele înlocuiesc 4.6, 4.7, C13, C14 și §10, punctul 6, și fac depășite, nemarcate în locul lor, fraza din 4.1 despre cine n-are calculator cu ceas (119: ce cere calculator rulează pe calculatorul administratorului) și orele din C7 (125: calculatorul bate pe la :25, după cloud). Gazda unui agent (133) spune doar pe al cui calculator rulează ce cere calculator: pe calculatorul administratorului sau, la un agent cu `gazda: <om>`, pe calculatorul gazdei; restul rulează pe ceasul organizației. Documentul nu se rescrie: e istoria hotărârii. Ce e construit și ce e probat se ține în `docs/progres.md`.

Cererea lui Liviu (9 dec.): frameworkul să nu mai depindă de un calculator ținut pornit. Ceasul să bată din oră în oră în cloudul furnizorului, pe abonamentul existent, fără servere ale noastre, iar oamenii să lucreze la fel ca până acum. Conectorii proprii (WhatsApp, Gmail secundar) rămân pe calculator, cu limita acceptată. La unii clienți founderOS e deja instalat ca acum: trebuie să meargă în ambele feluri. Claude Code are prioritate; alt LLM se migrează la cererea clientului, de mână, dar relativ ușor.

**Liviu a hotărât cele șapte puncte de la sfârșit (9 dec.; „prefer simplu de întreținut”), cu simplificările cerute de el. Urmează probele din cloud (punctul 8); nimic nu e construit și nimic nu e încă în specificație.** *(Starea din 9 dec. Din 10 dec., construit după §8a și probat pe viu pe fictiv, „Rezultatele probei întregi” de mai jos și raportul 137; în specificație, §8 „Ceasul în cloud” și §19, 104–133.)* Desenul, cu scenariile pe el: `lucru/ceasul-in-cloud/index.html` (publicat și ca artefact). Faptele din cod sunt în raportul 128, ce au v1 și LiviuOS, în raportul 129.

## 1. Pe scurt

- Cloudul e încă un loc în care bate același ceas, cu același program. Nu e un al doilea mecanism.
- *(Înlocuit de §8a, punctul 1: comutatorul e pe loc.)* Un singur comutator pe om, `ceas_in_cloud`, în locul personal. Lipsă sau „nu”: calculatorul rulează tot, ca azi. „Da”: cloudul ia tot ce poate, iar calculatorul doar ce are numai el.
- Împărțirea se calculează din fișiere, fără model: o activitate cu măcar o unealtă a unui conector propriu „cere calculator”; restul merge în cloud. Amândouă ceasurile fac același calcul, deci aceeași rulare nu pornește în două locuri.
- Cele două ceasuri nu vorbesc între ele. Se întâlnesc doar în GitHub, ca doi colegi.
- Nu există preluare automată („cloudul intră când calculatorul e închis”). Ea ar cere ca fiecare ceas să știe dacă celălalt e viu.

## 2. Ce am verificat

**Claude Code, programările din cloud** (documentația de azi; „research preview”, se pot schimba):

- Rulează fără niciun calculator, din oră în oră cel mai des, pe abonament (și pe Team), fără cheie de API. Pot porni cu câteva minute întârziere.
- Programarea e a contului unui om, nu a organizației. Un Owner le poate opri pentru toți.
- Fiecare rulare clonează din nou depozitele atașate (pot fi mai multe), de pe GitHub, din ramura implicită, pe Linux. Nu rămâne nimic local de la o rulare la alta.
- Scrie implicit pe ramuri `claude/…`; altă ramură se cere în textul programării.
- Conectorii contului sunt incluși și pot scrie. Serverele MCP locale nu există acolo.
- Rulează în „Auto”. O acțiune care cere acord oprește rularea și așteaptă un om.
- Hook-urile, `CLAUDE.md`, skills și agenții depozitului se încarcă „în sesiunile cu un singur depozit”. Pentru mai multe depozite, documentația nu spune.
- Nedocumentate: durata maximă a unei rulări, ce se întâmplă când bătaia următoare prinde rularea precedentă în lucru, ce se întâmplă când legătura unui conector a expirat.

**Codex și ChatGPT**: nu au o programare nativă în cloud care să lucreze într-un depozit și să scrie în ramura principală pe un abonament personal. Programările ChatGPT de pe web merg din oră în oră, dar fără depozit, iar scrierile se pot opri la acord. Un client pe Codex primește deci ceasul de pe calculator.

**Din codul de azi** (raportul 128):

- Scadențele, recuperarea, plafonul pe zi, pauza după două eșecuri și reîncercările la limita abonamentului se calculează deja doar din `memorie/rulari/`, care e în Git.
- Lacătul (`.git/founderos-ceas.json`) și liniștea (urmele din `~/.claude/projects`) există doar pe calculator. Nimic nu oprește azi două ceasuri să ruleze același proces.
- `memorie/rulari/<an>-<luna>.md` nu are unire pe rânduri: două părți care adaugă rânduri dau conflict și un fișier „varianta”, pe care calculul nu-l citește. Caietul și notele zilei au deja `merge=union`.
- `incepe` trimite pe GitHub înainte să deschidă cazul, iar pornirea rulării mai sincronizează o dată: cazul și taskul sunt pe GitHub înainte ca modelul să lucreze.
- Hook-urile locului au căi relative (`$CLAUDE_PROJECT_DIR/../program/…`): merg oriunde locurile și programul sunt așezate ca în instalare, `<rădăcină>/{program, personal, organizatii/*}`.
- `calculator_ceas` are o singură valoare, numele calculatorului, comparat cu `FOUNDEROS_CALCULATOR` sau cu numele mașinii. Omul se ia din `FOUNDEROS_OM` sau din `git config user.name`.
- Conectorii au deja `forma: cont | propriu` în `pachet.yaml`. `model.js verifica` doar spune ce acțiuni lipsesc pe gazdă; ceasul nu ține seama.
- Declanșatorul pe email nu citește căsuța din program: scadența vine din `verifica_la` și din rulări, iar rolul caută cu unealta conectorului. Merge la fel în cloud.
- Pe drumul ceasului și al sincronizării nu e nimic care să meargă doar pe Windows.

**Din v1 și LiviuOS** (raportul 129):

- Nicio hotărâre nu respinge cloudul pentru ceas; v1 nu l-a încercat.
- „Un ceas pe om” (19 oct.) are un motiv care rămâne: lacătul e local, deci două executoare ar rula de două ori.
- Frâna există fiindcă 24 de bătăi goale au costat cam 6,3 milioane de tokeni într-o zi (16 oct.). O bătaie goală în cloud nu e deci un cost de ignorat.
- Un mod de permisiuni greșit a ținut o rulare blocată șapte ore (3 oct.). În cloud, „Auto” e implicit, dar rămâne de văzut ce primește frâna.
- Un audit din 1 oct. spunea că sesiunile din cloud nu au hook-uri. E vechi și neprobat.

## 3. Variantele cântărite

| Varianta | Cu totul închis | Clienții de acum | Ce aduce în plus | Judecata |
|---|---|---|---|---|
| **A. Cloudul ia ce poate, calculatorul restul** | Merge, afară de ce cere calculator | Neschimbați | Un comutator, o regulă de împărțire, o programare în cont | **Aleasă.** Împărțirea e fixă, din fișiere; nu există cursă |
| B. Două ceasuri care se întrec | Merge, cu preluare automată în ambele sensuri | Primesc și ei rezerva | Fiecare rulare se revendică în GitHub înainte să pornească; expirări, ceasuri potrivite | Respinsă: rulări duble posibile și revendicări agățate, pentru un câștig mic |
| C. Frâna pe GitHub, munca în cloud | Merge | Neschimbați | Un flux GitHub Actions din oră în oră, care rulează frâna și pornește programarea prin declanșatorul ei doar când e de lucru | Ultima rezervă pentru A, după „cloudul bate mai rar”: e cel mai greu de întreținut (un flux în fiecare depozit personal, un secret, o interfață în „beta”) |
| D. Cloud doar pentru contul agenților | Doar pentru organizație | Neschimbați | Aproape nimic | Prea puțin: oamenii rămân legați de calculatorul pornit. E conținută în A |

## 4. Arhitectura aleasă

### 4.1 Unde bate ceasul

- Cloudul e, pentru program, un calculator numit `cloud`: mediul programării are `FOUNDEROS_CALCULATOR=cloud` și `FOUNDEROS_OM=<id-ul omului>`. Nu apare un al doilea drum prin cod.
- `calculator_ceas` rămâne ce e: calculatorul omului pe care bate ceasul local.
- Apare `ceas_in_cloud: da | nu` în `loc.yaml` al locului personal. E în Git, deci îl citesc amândouă părțile.

| `ceas_in_cloud` | Ceasul din cloud | Ceasul de pe `calculator_ceas` |
|---|---|---|
| lipsă sau `nu` | nu rulează nimic | rulează tot (ca azi) |
| `da` | rulează tot ce nu cere calculator | rulează doar ce cere calculator |

Cine nu are niciun calculator cu ceas (de pildă contul agenților, în faza 2) are doar partea din cloud.

### 4.2 Regula de împărțire

- O unealtă e **de cont** (a unui conector cu `forma: cont`, sau a programului) sau **de calculator** (a unui conector cu `forma: propriu`). Un conector propriu poate spune mai târziu, în `pachet.yaml`, că merge și în cloud; până atunci e de calculator.
- O activitate autonomă **cere calculator** dacă are în `unelte_permise` măcar o unealtă de calculator. Procesele nu primesc niciun câmp nou: capabilitatea e `unelte_permise`, care există.
- Ceasul care nu e „al ei” o sare înainte de model, cu motivul numit în amânări: „așteaptă calculatorul: cere WhatsApp”.
- Regula se aplică pe task, nu pe proces: într-un caz, activitățile pot alterna între cloud și calculator. Ștafeta e în Git, deci trecerea nu cere nimic în plus.
- `model.js verifica` spune, la scrierea procesului, unde va rula fiecare activitate autonomă și, pentru un om fără calculator cu ceas, ce nu va rula deloc.
- O unealtă de cont care lipsește la rulare (conector deconectat) dă „blocată”, ca azi.

### 4.3 Bătaia în cloud

1. Programarea omului pornește, din oră în oră, la un minut ales (`:07`). Are atașate depozitul programului, locul personal și organizațiile în care omul e gazdă.
2. Clonele se așază ca în instalare: `<rădăcină>/program`, `personal`, `organizatii/<id>`. Așa merg neschimbate hook-urile locului și comenzile programului.
3. Mesajul începe cu „Ești ceasul founderOS.” Frâna calculează ce e de rulat pentru calculatorul `cloud`. Fără nimic, oprește bătaia.
4. Pentru fiecare rulare: `incepe` (sincronizează, deschide cazul și taskul, scrie rândul de pornire), `agent` (pornește agentul rolului doar cu uneltele activității), `incheie` (închide sau predă taskul, scrie rândul, sincronizează). Sunt comenzile de azi.
5. Ce a scris ajunge în ramura principală a fiecărui loc. Omul îl primește la prima sincronizare, pe orice aparat.

### 4.4 Ce trece în Git

- **Unirea rulărilor.** `memorie/rulari/*.md` primește `merge=union`, ca notele zilei: două părți care adaugă rânduri nu mai dau conflict.
- **Data apariției unui proces** se ia azi din istoricul Git; o clonă scurtă o strică. Ceasul din cloud cere istoricul întreg sau data se scrie în proces, la creare. Se face doar dacă proba arată că e nevoie.
- **Fără rând de pornire.** O rulare are limită de 9 minute și sunt cel mult două pe bătaie, deci o bătaie se încheie cu mult înainte de ora următoare. Lacătul din `.git` ajunge pentru cele trei comenzi ale aceleiași bătăi, iar între cloud și calculator nu e nimic de păzit, fiindcă nu împart nicio rulare.
- **Fără semn de viață separat.** Somnul lasă deja un rând pe zi în rulări, și când nu are nimic de făcut. Dacă rândul de azi lipsește, ceasul din cloud a tăcut: prima sesiune a zilei o spune pe un rând. De probat că rândul ajunge pe GitHub și la o bătaie oprită de frână.

### 4.5 Ce rămâne al calculatorului

- Conectorii proprii, cheile din `.env`, ușa Slack, pagina, arhiva brută a conversațiilor. Ceasul local bate mai departe și repornește ușa, ca azi.
- **Liniștea** (ceasul nu rulează cât omul a lucrat în ultimele 20 de minute) se sprijină pe urmele sesiunilor de pe calculator. În cloud nu se aplică: conflictul îl acoperă unirea fișierelor.
- **Canalele programului** (Slack, WhatsApp) pleacă doar de pe calculator. Vezi 4.6.

### 4.6 Rezultatul către om

*Înlocuit de §19, 113 și 125 (10 dec.): pe email pleacă când rularea o face sesiunea; pe Slack sau pe WhatsApp, prin activitatea „Spune-mi pe Slack” a rutinei, de pe calculator.*

- Rezultatul unei rulări e în task, ca azi, deci omul îl vede de pe orice aparat după sincronizare.
- Pe email îl trimite asistentul, în rulare, cu Gmail-ul contului: merge și din cloud.
- Pe Slack și pe WhatsApp pleacă doar rezultatele rulărilor făcute pe calculator. Rezultatul unei rulări din cloud nu se trimite mai târziu pe aceste canale: n-avem o listă de „netrimise” de ținut.

### 4.7 Organizațiile

*Înlocuit de §19, 117–119 (10 dec.): programarea din cloud a locului, în contul comun sau în contul organizației; ce cere calculator rulează pe calculatorul administratorului agenților, în amândouă fazele, sau, la un agent cu `gazda: <om>`, pe calculatorul gazdei (§19, 133).*

- **Faza 1** (administratorul agenților): procesele cu `gazda: organizatie` rulează pe ceasul administratorului. Dacă el are `ceas_in_cloud: da`, cele care nu cer calculator rulează în cloud, pe contul lui; restul, pe calculatorul lui. Regula „agenții organizației nu trimit nimic în afară” a fost înlocuită pe 10 dec.: trimit din contul care ține ceasul, doar destinatarilor organizației la „permite” (specificația, §8 „Gazda și conturile” și §11).
- **Faza 2** (contul agenților): contul are doar programarea din cloud, fără calculator. E răspunsul la întrebarea din §20, punctul 8. Ce cere calculator nu rulează acolo, iar `model.js verifica` o spune.
- **Procesele din locul personal** rămân pe ceasul omului lor. Într-o organizație, unii oameni pot fi pe cloud și alții pe calculator, fără nicio legătură între alegeri.

### 4.8 Trecerea și întoarcerea

- **Trecerea unui om** e un pas de onboarding, făcut de asistent: verifică (locul personal și organizațiile au depozit pe GitHub, contul Claude e legat de GitHub, conectorii contului sunt legați), face programarea, pune `ceas_in_cloud: da`, rulează o bătaie de probă. Programarea de pe calculator rămâne.
- În ora trecerii nu apar dubluri: amândouă ceasurile aduc locul înainte de calcul, iar cazul are id determinist și e pe GitHub înainte ca modelul să lucreze.
- **Întoarcerea** e `ceas_in_cloud: nu`. La prima bătaie, calculatorul ia tot și recuperează o singură dată, după regula de azi. Programarea din cloud poate rămâne: nu mai rulează nimic.
- Clienții instalați nu au nimic de făcut. Aducerea la zi a programului nu le schimbă ceasul.

### 4.9 Alt LLM

Calculul scadențelor, regula de împărțire, rulările și sincronizarea sunt ale nucleului și nu țin de Claude. Țin de adaptor trei lucruri: cum se programează bătaia, cum pornește o rulare și cum oprește frâna. Un client pe alt furnizor primește ceasul de pe calculator, cu adaptorul acelui furnizor; cloudul lui se adaugă când furnizorul are o programare care lucrează într-un depozit.

## 5. Scenarii

Oamenii și organizația sunt inventați: Ilinca Marin, administratorul agenților la „Atelierul Nord”, și colegul ei Tudor.

- **C1. Totul închis.** Noaptea, toate calculatoarele Ilincăi sunt închise. La 03:07 cloudul rulează somnul; la 08:07, pagina dimineții, cu Gmail și Calendar. La 08:30 ea deschide telefonul și o are.
- **C2. Ora goală.** La 14:07 nu e nimic scadent. Frâna oprește bătaia. În cloud, de probat că oprirea e fără model.
- **C3. Cere WhatsApp.** „Reamintire către furnizor” e scadent la 10:07 și are WhatsApp în unelte. Cloudul îl sare, cu „așteaptă calculatorul: cere WhatsApp”, iar pagina o arată. La 13:00 Ilinca deschide laptopul; ceasul de acolo îl rulează o singură dată.
- **C4. Ștafeta trece dincolo.** Cazul „Ofertă pentru client” are trei activități autonome: ciorna în Gmail (cloud), anunțul pe WhatsApp (calculator), notarea răspunsului (cloud). Fiecare task îl ia ceasul lui, la bătaia lui.
- **C5. Omul lucrează în același timp.** Ilinca schimbă un task într-o sesiune, în timp ce cloudul închide o rulare în același loc. La sincronizare, taskul se unește câmp cu câmp, iar rândurile din rulări se adună din ambele părți.
- **C6. Client rămas pe calculator.** Tudor nu are comutatorul. Ceasul lui rulează tot, ca înainte de această schimbare; cloudul nu există pentru el.
- **C7. Trecerea.** Luni la 11:20 asistentul pune `ceas_in_cloud: da` și face programarea. Bătaia calculatorului de la 12:00 ia doar ce cere calculator; cea din cloud de la 12:07 ia restul. Nicio rulare dublă.
- **C8. Întoarcerea.** Platforma schimbă programările din cloud. Ilinca pune `nu`; la prima bătaie, calculatorul ia tot și recuperează o dată.
- **C9. Cloudul tace.** Legătura contului cu GitHub a expirat și programarea s-a oprit. A doua zi, prima sesiune spune: „ceasul din cloud n-a mai bătut de ieri”. Ce era scadent se recuperează o dată, după reparare.
- **C10. Limita abonamentului.** O rulare din cloud se oprește la limită. Rândul „așteaptă” e în Git, deci reluarea de cel mult trei ori pe zi se numără la fel din orice loc.
- **C11. Rularea întreruptă.** Containerul din cloud moare în mijlocul unei rulări. Cazul și taskul sunt deja pe GitHub; bătaia următoare le regăsește și reia taskul de la pașii nebifați, ca azi după un calculator oprit.
- **C12. Conector expirat.** Gmail-ul contului cere reconectare. Rularea se încheie „blocată”, taskul trece la titular cu ce lipsește, iar Legăturile arată „de reconectat”. De probat că nu rămâne agățată.
- **C13. Contul agenților.** „Atelierul Nord” trece în faza 2: contul `agenti@` are doar programarea din cloud. Procesele organizației rulează acolo; cel cu WhatsApp e arătat de verificare ca „nu are unde rula”. *(Înlocuit de §19, 117–119, 10 dec.: rulează pe calculatorul administratorului; specificația, S171.)*
- **C14. Rezultatul pe Slack.** Pagina dimineții s-a făcut în cloud la 08:07. Pe email a plecat atunci și e în task. Pe Slack nu mai pleacă; acolo ajung doar rezultatele rulărilor de pe calculator. *(Înlocuit de §19, 125, 10 dec.: „Spune-mi pe Slack”; specificația, S173–S175.)*
- **C15. Alt furnizor.** Un client cere Codex. Primește ceasul de pe calculator, cu adaptorul lui; procesele nu se rescriu.

## 6. Ce se schimbă în program

1. `ceas_in_cloud` în locul personal și regula din 4.1, în `scadente`, în frână (ușile), în instalare și în Legături.
2. „Cere calculator”, din `forma` conectorului, și amânarea cu motiv; aceeași judecată în `model.js verifica`.
3. `merge=union` pentru `memorie/rulari/*.md`, pus și în locurile existente la pornire, ca la notele zilei.
4. Pasul de onboarding „Ceasul în cloud”: verificările, programarea, bătaia de probă; textul programării pentru cloud, cu așezarea clonelor și ramura principală.
5. Rândul din prima sesiune a zilei când ceasul din cloud a tăcut, citit din rulări.
6. Data apariției procesului, fără istoricul Git întreg (doar dacă proba o cere).
7. Testele: cele din v1 pentru lacăt, recuperare, plafoane și reluare, rulate și pe executorul `cloud`; câte unul pe scenariile C1–C15.

## 7. Ce nu se schimbă

Procesele, cazurile, ștafeta, standardul, memoria și somnul. Calculul scadențelor, ferestrele, recuperarea, plafoanele, pauza. Sesiunile omului, pe desktop, laptop sau telefon. Conectorii proprii, ușa și pagina. Niciun server al nostru, nicio bază de date: fișiere și Git.

## 8. De probat, după ce imaginea e hotărâtă

| Ce | Dacă nu merge |
|---|---|
| 1. Hook-urile locului rulează într-o sesiune din cloud cu mai multe depozite, iar frâna oprește bătaia goală fără model | Se măsoară cât costă o oră goală în cloud (cifra din v1, cam 6,3 milioane de tokeni pe zi, era cu contextul de atunci). Mică: se acceptă. Mare: cloudul bate mai rar, de pildă din trei în trei ore. Frâna pe GitHub (varianta C) e ultima |
| 2. `claude -p --agent … --allowedTools` merge dinăuntrul sesiunii din cloud, pe abonament, cu mediul curățat ca azi; la fel apelul somnului | Agentul rolului pornește din sesiunea ceasului, cu aceeași listă de unelte în definiția lui; somnul cheamă modelul prin sesiune |
| 3. Rularea scrie direct în ramura principală a fiecărui loc | Scrie pe o ramură a ei, iar programul o unește la prima sincronizare |
| 4. Un conector de cont expirat dă refuz, nu așteptare | Timpul rulării o încheie „blocată”, cu task la titular |
| 5. Așezarea clonelor ca în instalare; ce mod de permisiuni primește frâna; unde stă transcrierea rulării (sursa somnului) | Se potrivesc textul programării și hook-ul de sfârșit |
| 6. Testele programului trec pe Linux | Se repară ce cade |

### Rezultatele primei runde (9 dec., seara)

Trei programări rulate o dată în cloud, pe Opus 5.5, pe locuri inventate (Ilinca, Delta). Pregătirea e în raportul 130; rezultatele întregi, în `lucru/proba-cloud/rezultate-cloud-2026-12-09.md` și în raportul 131.

| Proba | Rezultatul |
|---|---|
| 1. Frâna, cu trei depozite atașate | **Nu merge.** Sesiunea pornește în `/home/user`, deasupra clonelor; setările niciunui loc nu se încarcă, niciun hook nu rulează, mesajul ajunge la model |
| 1. Frâna, cu un singur depozit atașat | **Merge.** Sesiunea pornește în clonă; hook-ul a oprit bătaia cu zero ture; primește modul „auto”; a comis și a trimis în `main` fără model; transcrierea e pe disc |
| 2. `claude -p` dinăuntru | **Merge**, și cu mediul curățat, și cu `dontAsk` și `--allowedTools`, și apelul somnului. Lanțul `scadente` → `incepe` → `agent` → `incheie` a rulat pe Linux pentru ambele locuri (14 și 17 secunde pe rulare, 0,21 și 0,31 $) |
| 3. Scrisul în ramura principală | **Merge direct**, și din hook. La două sesiuni deodată, a doua e refuzată, unește și trimite: comportamentul obișnuit |
| 4. Conector expirat | Neprobat (ar cere deconectarea unui conector real) |
| 5. Așezarea | Clonele sunt frați, cu numele depozitelor. Rădăcina din legături simbolice merge pentru comenzi, cu `--loc` dat de fiecare dată; din folderul clonei, frâna nu găsește nici programul, nici „spațiul personal” |
| 6. Testele pe Linux | 956 din 972 trec; 11 cad (verificarea pachetelor și a interfeței, căi de Windows în instalare), niciunul pe drumul ceasului |

Ce a mai ieșit, neașteptat:

- **Clonele sunt scurte** (cam 50 de commituri). Data apariției unui proces, luată din istoric, iese greșită: un proces scadent a fost sărit. Data trebuie scrisă în proces.
- **Clonele ajung pe HEAD detașat**, iar sincronizarea programului refuză atunci să salveze („revino cu `git switch main`”). Rulările au mers, dar commiturile ceasului nu s-au făcut.
- **Variabilele de mediu nu se pot pune din programare**; doar în mediul din cloud, de pe web.
- **O programare primește implicit toți conectorii contului** (Gmail, Calendar, Drive, miniCRM și alții). La probe au fost scoși, fiindcă sunt conturi reale. De aceea nu știm încă dacă un `claude -p` pornit dinăuntru îi vede: e întrebarea cea mai importantă rămasă, fiindcă așa pornește azi rolul.
- **Pe Team, GitHub se pornește întâi pentru organizație**, de un Owner (Organization settings → Git providers → „Enable GitHub integration”, apoi „Connect”). Fără asta, omul nu are niciun buton de conectare.
- **`genereaza` rescrie `.claude/settings.json`** la fiecare pornire și scoate orice hook care nu e al programului.

Ce schimbă în arhitectură:

- **Programarea atașează un singur depozit: locul personal.** Altfel frâna nu există. Programul și organizațiile trebuie aduse lângă el înainte de primul mesaj: de scriptul de pregătire al mediului din cloud sau de un hook de pornire ținut în locul personal. De probat care dintre ele poate clona alte depozite.
- **Locul personal se recunoaște după `fel: personal`**, nu după numele folderului, iar programul se caută și sub numele depozitului. E o schimbare mică în program, cerută de așezarea din cloud.
- **Ceasul din cloud trece clona pe ramura principală** înainte de orice salvare.

### Rezultatele rundei a doua (9 dec., noaptea)

O programare cu un singur depozit atașat (Delta) și un singur conector al contului (Google Calendar, nechemat). Rezultatele întregi: `lucru/proba-cloud/rezultate-cloud-runda-2.md`.

| Întrebarea | Răspunsul |
|---|---|
| Vede sesiunea din cloud conectorul contului? | **Da**: `Google_Calendar`, 9 unelte |
| Îl vede un `claude -p` pornit dinăuntru? | **Nu**, în nicio variantă (mediu neschimbat, curățat, ca rolul pornit de ceas). `claude mcp list`: „No MCP servers configured” |
| Poate un hook de pornire să aducă programul lângă loc? | **Da**: l-a clonat în 1,1 secunde, înainte de primul mesaj; frâna era la locul ei |
| Poate fi adus un depozit privat neatașat? | **Nu**: `founderos-proba-personal` a fost refuzat. Programul a mers doar fiindcă depozitul lui e public |
| Pe ce ramură e clona? | HEAD detașat și cu un singur depozit |

Ce înseamnă:

- **Hotărârea „rolul rulează într-un `claude -p` pornit de `ceas.js agent`” nu ține în cloud pentru activitățile cu conectori.** Conectorii contului sunt ai sesiunii programate, nu ai proceselor pornite din ea. O activitate fără conectori merge ca azi (probat în prima rundă). Una cu Gmail sau Calendar ar trebui făcută de sesiunea însăși, în pielea rolului (sau de un subagent al ei, care îi moștenește uneltele): `incepe` și `incheie` rămân, dar pasul `agent` se schimbă, iar permisiunile nu mai sunt `dontAsk` cu lista de unelte, ci modul „auto” al programării. E o schimbare de hotărâre, nu un detaliu.
- **Frâna și organizațiile nu încap în aceeași programare.** Frâna cere un singur depozit atașat; un loc privat de organizație nu poate fi adus altfel decât atașat. Rămân două drumuri: o programare pe loc (cea a locului personal și câte una pentru fiecare organizație, fiecare cu frâna ei), sau o singură programare cu toate locurile, fără frână, care bate mai rar. Unealta `add_repo` a sesiunii e a modelului, deci nu ajută frâna.
- **Programul se aduce cu un hook de pornire ținut în loc**, cât depozitul lui e public. Dacă devine privat, trebuie atașat, și atunci pică frâna.

**Hotărârea lui Liviu (9 dec., noaptea): „Sesiunea face rolul.”** În cloud, activitatea care are nevoie de conectorii contului e făcută de sesiunea programată însăși, în pielea rolului; `incepe` și `incheie` rămân ale programului. Regula de împărțire rămâne cea din 4.2 (doar conectorul propriu cere calculator). Ce urmează din ea: permisiunile rulării din cloud sunt modul „auto” al programării, nu `dontAsk` cu lista de unelte a activității; limita de 9 minute și numărătoarea rulărilor pe bătaie trebuie ținute altfel decât prin procesul pornit. Neprobat încă pe viu. **A doua hotărâre a lui Liviu (9 dec., noaptea): „Da, una pe loc.”** Fiecare loc are programarea lui în cloud, cu un singur depozit atașat și cu frâna lui: una pentru locul personal și câte una pentru fiecare organizație în care omul are roluri cu ceas. Programul îl aduce hook-ul de pornire al locului. Ce urmează din ea:

- Bătaia unei organizații nu mai are locul personal lângă ea. Tot ce citește azi ceasul din locul personal (comutatorul `ceas_in_cloud`, `calculator_ceas`, cine e omul) trebuie să-i vină altfel: din mediul programării (`FOUNDEROS_CALCULATOR=cloud`, `FOUNDEROS_OM`) și din locul organizației. Existența programării devine, pentru acel loc, comutatorul.
- Faza 1 și faza 2 din 4.7 se contopesc: organizațiile intră în cloud câte una, când li se face programarea.
- Limitele de rulări pe bătaie și pe zi se țin pe loc, nu pe om, cât timp locurile nu se văd între ele.
- Un om cu trei organizații are patru programări de făcut și de ținut; făcutul lor trebuie să fie un pas al programului, nu o muncă de mână.

Limitele programărilor, din documentația de azi (code.claude.com/docs/en/routines, „Usage and limits”): 100 de rulări programate pe oră pe cont; cel mai des, o dată pe oră; rulările consumă din abonament ca sesiunile obișnuite. Nu e scris un plafon pe zi (anunțul din aprilie spunea 25 pe zi pe Team; documentația nu-l mai are), nici câte programări poate avea un cont, nici dacă o bătaie oprită de hook se numără. De văzut pe viu, în pagina de consum a contului, după o zi de bătăi.

### Rezultatele rundei a treia: „sesiunea face rolul”, pe viu (9 dec., noaptea)

O programare pe Delta, cu un singur depozit atașat și cu Google Calendar atașat și nechemat. Rezultatele întregi: `lucru/proba-cloud/rezultate-cloud-runda-3.md`.

**Merge.** Programul a început rularea (`incepe`), sesiunea a lucrat ca rolul „observator” (a bifat pașii taskului, a scris fișierul cazului), programul a încheiat-o (`incheie`). Commitul „Rularea ceasului: delta/observa-delta, recuperata” a ajuns în ramura principală, făcut de program, cu rândul în `memorie/rulari`. Totul, 18 secunde. Cu clona trecută pe `main` înainte, salvarea n-a mai fost refuzată.

Ce nu mai ține nimeni, fiindcă rolul nu e un proces separat:

- **Lista de unelte a activității.** Sesiunea a avut toate uneltele ei (comenzi, scris, subagenți, conectorul); a respectat `unelte_permise` doar din disciplină. Pe calculator o refuză programul.
- **Limita de timp** (lacătul, cele 9 minute) și **modelul procesului** (rulează modelul programării).
- **Contextul curat.** Rolul lucrează cu toată conversația sesiunii, nu pornit de la zero.
- **Conversația rulării** nu s-a păstrat în memoria locului.
- **Fișa rolului ca agent** (`.claude/agents/observator.md`) nu exista în clonă, deci rolul nu apare ca subagent al sesiunii; sesiunea a citit fișa din `roluri/`.

Ce a mai arătat:

- **Fără locul personal alături, ceasul unei organizații refuză**: „nu există spațiul personal, unde se alege calculatorul ceasului”. E schimbarea cerută de „una pe loc”, acum văzută pe viu.
- **Sesiunea își poate adăuga singură un depozit privat** (unealta `add_repo`, apoi clonarea a mers). E a modelului, deci nu ajută frâna, dar înseamnă că o rulare pornită poate aduce un al doilea loc când are nevoie.

### Rezultatele rundei a patra: lista de unelte, ținută de un hook (9 dec., noaptea)

Un hook dinaintea uneltei, în locul Delta, care refuză orice unealtă din afara listei cât e o rulare în lucru. Jurnalul rulării: programarea `trig_01Kedvm8gv5M87NgiennXey9`.

**Merge, în cloud, fără model.** Fără rulare în lucru, nu oprește nimic. Cu rulare în lucru: unealta permisă a trecut; `Write`, `Glob`, `Edit` și o unealtă de conector (`mcp__…`) au fost refuzate pe loc, cu mesajul hook-ului; scrisul încercat printr-un subagent a fost refuzat și el; fișierele nepermise nu s-au făcut. După limita de timp, a refuzat tot, inclusiv comenzile.

Ce trebuie ținut minte la construcție:

- **Hook-ul vede și uneltele platformei**, nu doar ale rolului: a refuzat întoarcerea raportului de către subagent și notificarea de la sfârșit. Lista lui trebuie să lase să treacă un mic set al platformei, altfel subagenții rămân muți.
- **„Bash” permis înseamnă orice comandă.** Pe calculator, lista spune și ce comenzi; hook-ul trebuie să judece la fel și textul comenzii (doar `node <program>/…`).
- **După limita de timp, sesiunea nu mai poate nici încheia rularea.** Încheierea trebuie făcută de program, dintr-un hook de sfârșit, nu de model.
- Programul are deja un hook de acest fel (`paza-email.js`, pentru trimiteri); cel nou stă lângă el.

### Rezultatele probei întregi, cu programul construit (9 spre 10 dec., noaptea)

Două programări făcute întocmai cum le dă `ceas.js cloud` (numele, un singur depozit, mesajul, conectorii), pe locurile de probă: locul personal al Ilincăi Marin, fără conectori, și organizația Delta, cu Google Calendar îngrădit la o unealtă. Patru bătăi; jurnalele: `trig_01U5CFx8F5NzY9osf3onjvtz` și `trig_01WK6YDiA5t9qZEfvthA9siW`.

**Locul personal, clonă proaspătă (51 s): totul a mers.** Lansatorul a adus programul și a trecut clona pe ramura principală; frâna a scris semnul zilei; `scadente` a găsit o recuperare și un task de ștafetă; amândouă au rulat pe drumul „agent” (0,33 $ și 0,21 $); rulările, conversațiile și commiturile, pe numele Ilincăi, au ajuns în ramura principală.

**Delta, prima bătaie: oprită de o greșeală a lansatorului.** A doua oară platforma nu mai clonează: refolosește clona („Restored saved setup”, „Fetching repository”), aduce commitul nou pe HEAD detașat și lasă `origin/main` în urmă. Lansatorul trecea locul pe acel `origin/main` vechi, adică pe un commit de dinaintea lui însuși: `.claude/founderos.js` dispărea de sub el. Reparat: lansatorul aduce întâi ramura principală de pe GitHub; dacă aducerea cade, rămâne pe commitul pus de platformă (raportul 137).

**Delta, după reparație (53 s): toate cele trei drumuri.**

- **Sesiunea a făcut rolul** pentru activitatea cu Calendar. Unealta s-a văzut ca `mcp__claude_ai_Google_Calendar__list_events`, deci numele `claude_ai_<Nume>` dat conectorului în programare ține (punctul 11 din §8a); n-a fost chemată. `permitted_tools` îngrădește conectorul la uneltele spuse.
- **Paza uneltelor a refuzat de trei ori**: `WebFetch` (nu e a activității) și două comenzi legate cu „;” și „>”. Sesiunea a reluat de fiecare dată comanda simplă și a încheiat rularea singură.
- **Activitatea fără unelte ale contului** a mers pe „agent”, cu lista strânsă (0,21 $).
- **Cea cu WhatsApp a fost sărită**: „așteaptă calculatorul: cere WhatsApp personal”.
- Cazurile poartă data din fusul locului (10 dec.), deși containerul era pe UTC (9 dec., 22:01).

**Bătaia goală: zero ture.** A treia bătaie din Delta a fost oprită de frână, prin lansator, în mai puțin de o secundă de la pornire: „Nimic de rulat: ce e scadent e amânat: delta/whatsapp-delta (așteaptă calculatorul: cere WhatsApp personal)”. Semnul zilei a rămas un singur rând.

Ce a mai arătat proba și s-a îndreptat (raportul 137): referința rulării purta numele folderului clonei (`founderos-proba-personal/…`), nu `id`-ul locului, deci alta decât pe calculator; acum e după `id`.

**Suita de teste, pe Linux, în cloud** (programarea `trig_01BdGJrq7TXN5hY56tZjvgoh`, Node 22): 1014 din 1020 trec, 5 sunt sărite, unul a căzut (un test nou care depindea de ziua rulării; îndreptat). Interfețele: 108 din 108. Cele 11 teste care cădeau pe Linux la prima rundă trec.

Sesiunea din cloud are și o unealtă a platformei care trimite o notificare pe telefonul omului: când o bătaie n-a putut rula (prima din Delta), sesiunea a trimis singură una. Paza uneltelor o lasă să treacă.

Rămâne de știut: o sesiune care face rolul cheamă comenzile programului și direct (`node "/home/program/task.js" …`), iar paza le lasă doar ca o singură comandă; modelul sesiunii e cel al programării, nu al procesului.

## 8a. Hotărârile de construcție (după probe; ele înlocuiesc ce spun altfel 4.1, 4.3, 4.7 și §6)

Liviu, 9 dec., noaptea: „pornește”; macheta o face arhitectul; comiterea și trimiterea în ramura principală, îngăduite pentru această lucrare.

1. **Comutatorul e pe loc, nu pe om.** `ceas_in_cloud: da | nu` stă în `loc.yaml` al fiecărui loc (personal sau organizație). E în Git, deci îl citesc amândouă ceasurile. Lipsă înseamnă „nu”.
   - Ceasul din cloud, într-un loc cu „nu”: frâna oprește bătaia („ceasul din cloud nu e pornit pentru acest loc”).
   - Ceasul de pe calculator, într-un loc cu „da”: rulează doar ce cere calculator.
2. **Executorul „cloud”.** Programul e în cloud când mediul are `FOUNDEROS_CALCULATOR=cloud` sau când adaptorul o spune (la Claude: `CLAUDE_CODE_REMOTE`). Nucleul nu citește variabile ale Claude; întreabă adaptorul. În cloud nu se compară `calculator_ceas`.
3. **Un singur loc.** În cloud, ceasul lucrează doar pe locul în care stă: nu caută rădăcina, locul personal sau alte organizații. Locul se recunoaște după `loc.yaml` (`fel`), nu după numele folderului.
4. **Omul.** În locul personal, omul locului; într-o organizație, `admin_agenti` (procesele cu `gazda: organizatie` rulează pe ceasul lui, ca azi). `FOUNDEROS_OM` rămâne cu întâietate. Commiturile din cloud poartă numele acelui om.
5. **Fusul orar.** Containerul e pe UTC. Ferestrele și „azi” se judecă în fusul locului (`fus_orar` în `loc.yaml`, implicit `Europe/Bucharest`), și în cloud, și pe calculator.
6. **Lansatorul.** Hook-urile locului nu mai cheamă programul printr-o cale relativă, ci printr-un lansator mic ținut în loc (`.claude/founderos.js`, scris de `genereaza`, în Git). El găsește programul (`../program`, `../../program`, apoi folderul din cloud) și îi dă hook-ul. În cloud, dacă programul lipsește, îl clonează (depozit public, ramura principală, clonă scurtă) și trece clona locului pe ramura principală, înainte de orice alt hook. Pe calculator nu schimbă nimic din ce vede omul.
7. **Împărțirea, după numele uneltei.** O unealtă `mcp__claude_ai_<Nume>__…` e a contului; orice altă unealtă `mcp__…` e de calculator; restul sunt ale programului. Așa, amândouă ceasurile fac același calcul doar din procesul din Git, fără pachetele de pe un calculator anume. O activitate cu măcar o unealtă de calculator „cere calculator”.
8. **Cum rulează o activitate în cloud.** `incepe` hotărăște, fără model:
   - fără unelte ale contului: `agent`, ca azi (`claude -p`, lista strânsă, modelul procesului, context curat);
   - cu unelte ale contului: **sesiunea face rolul**. `incepe` scrie rularea în lucru (uneltele, limita de 9 minute) și îi dă sesiunii mesajul rolului; sesiunea lucrează și cheamă `incheie`.
9. **Paza uneltelor** (hook dinaintea uneltei, lângă `paza-email.js`). Cât e o rulare în lucru făcută de sesiune, lasă: uneltele activității, cele de bază ale unei rulări (aceleași pe care le dă `agent`, judecate la fel și pentru textul comenzilor) și un set mic al platformei. După limită, lasă doar `ceas.js incheie`. Fără rulare în lucru, nu oprește nimic.
10. **Sfârșitul.** Hook-ul de sfârșit al sesiunii din cloud încheie „eșuată” o rulare rămasă în lucru, păstrează conversația în memoria locului și trimite pe GitHub.
11. **Numele conectorilor în cloud.** Programarea își numește conectorii `claude_ai_<Nume>`, ca uneltele să aibă aceleași nume ca pe calculator. Probat în proba întreagă: unealta s-a văzut ca `mcp__claude_ai_Google_Calendar__list_events`.
12. **Reparațiile**: `merge=union` pentru `memorie/rulari/*.md`, pus și în locurile existente; data apariției scrisă în proces la creare (fără ea, istoricul, ca azi; într-o clonă scurtă, istoricul se întregește întâi); testele care cad pe Linux.
13. **Programările.** Programul nu are drum propriu spre cloud: programarea o face agentul omului, într-o sesiune, cu unealta de programări a aplicației. Programul dă tot ce trebuie pus în ea (`ceas.js cloud` pentru un loc: verificările, numele, ora `:07`, depozitul, mesajul „Ești ceasul founderOS.”, conectorii de care au nevoie activitățile autonome ale locului și numai ei) și pune comutatorul. Oprirea: comutatorul pe „nu”.
14. **Ce vede omul.** În Legături, pe loc: unde bate ceasul (calculator, cloud sau amândouă) și când a bătut ultima oară cel din cloud; „ceasul din cloud a tăcut” când lipsește rândul zilei. Pe pagină, la ce așteaptă: „așteaptă calculatorul: cere <conectorul>”.
15. **Rămân neprobate**: conectorul expirat, plafonul de rulări pe zi. Ziua întreagă se face pe instalarea lui Liviu, împreună cu el.

## 9. Hotărârile atinse în specificație

- §19, punctul 5 (10 nov.): „un desktop ținut pornit… cloudul mai târziu”. Devine: pe om, calculator sau cloud.
- §8, „Un singur ceas pe gazdă”: rămâne ca regulă pe rulare (o rulare are un singur ceas), nu pe om.
- §8, „o unealtă care lipsește la rulare dă «blocată»”: pentru uneltele de calculator devine „se sare dinainte, cu motivul”.
- §21, „nu se introduce… un serviciu în cloud”: de spus ca „niciunul al nostru”; programarea furnizorului nu e a noastră.
- §17, S21 (0 tokeni într-o oră goală): rămâne întreagă pe calculator; în cloud, după proba 1.
- §20, punctul 8 (găzduirea contului agenților): se închide cu „programarea din cloud a acelui cont”. *(Înlocuit de §19, 117–119, 10 dec.: ce cere calculator, pe calculatorul administratorului.)*
- §19, punctul 98 (repornirea ușii doar pe calculatorul ceasului): neschimbat, fiindcă ceasul local rămâne.

## 10. Hotărârile lui Liviu (9 dec.)

„Accept toate recomandările”; criteriul lui: simplu de întreținut.

1. Varianta A, fără preluare automată.
2. Ora goală în cloud depinde de probe: dacă frâna oprește și acolo, nu mai e nimic de hotărât; altfel se măsoară, iar „cloudul bate mai rar” e bună dacă nu avem altă soluție. Frâna pe GitHub rămâne ultima.
3. Ce cere calculator așteaptă la vedere, fără task nou, și se rulează o dată, după regula de recuperare de azi.
4. Locul personal pe GitHub devine obligatoriu pentru cine alege cloudul.
5. Liniștea nu se aplică în cloud.
6. Din cloud, rezultatul pleacă pe email și stă în task; pe Slack și pe WhatsApp pleacă doar rezultatele rulărilor de pe calculator. Fără trimitere întârziată. *(Înlocuit de §19, 113 și 125, 10 dec.)*
7. §21 se spune ca „niciun serviciu al nostru”.
8. Ies din propunere rândul de pornire și semnul de viață (4.4).
