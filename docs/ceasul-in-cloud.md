---
id: founderos-ceasul-in-cloud
date: 2026-12-10
status: working
scope: os/founderos
---

# Ceasul în cloud: ghidul omului și al celui care instalează

Pentru omul care vrea ca procesele lui să pornească și cu calculatorul închis, și pentru cel care instalează founderOS la clienți. De ce e așa și cum merge pe dinăuntru: [arhitectura](arhitectura-ceasul-in-cloud.md) (§8a și „Rezultatele probei întregi”); regulile: [specificația](specificatie.md), §8, „Ceasul în cloud”.

## Ce e

Ceasul pornește procesele la ora lor: pagina dimineții, a serii, somnul, rapoartele. Implicit bate pe calculatorul omului, din programarea din aplicația Claude, și merge doar cât aplicația e deschisă și calculatorul treaz. Așa rămâne după instalare, pentru toată lumea.

Ceasul în cloud e o alegere de după instalare, pe fiecare loc (locul personal, o organizație): o programare în contul Claude al omului, care bate din oră în oră, la :07, pe serverele Claude, pe abonamentul lui, fără niciun server al nostru. Ia tot ce poate rula acolo; calculatorul păstrează ce are doar el. Cele două ceasuri nu vorbesc între ele: se întâlnesc în GitHub.

## Când merită

- Omul își închide des calculatorul sau lucrează mult de pe telefon, iar pagina dimineții trebuie să fie gata la 7.
- Organizația are procese pe ceas care nu cer nimic de pe calculator (somnul, raportul lunar, verificările).

Nu merită când aproape tot ce rulează cere WhatsApp-ul sau Gmail-ul secundar: acelea rămân oricum pe calculator.

## Ce trebuie înainte

1. **Locul pe GitHub.** Locul personal are copia pe GitHub ([om-nou.md](om-nou.md), pasul 18); o organizație, depozitul ei ([instalare.md](instalare.md), pasul 9). Fără ea nu se poate.
2. **Pe un cont Team: integrarea GitHub pornită de Owner.** În claude.ai, Organization settings → Git providers → „Enable GitHub integration”, apoi „Connect”. Fără asta, omul nu are buton de conectare la GitHub.
3. **Contul Claude al omului legat de GitHub**, iar aplicația Claude de pe GitHub cu acces la depozitul locului. Dacă la instalarea aplicației pe GitHub s-au ales doar unele depozite, programarea e refuzată cu „repo_access_denied” („You don't have access to a repository this scheduled task uses”). Pașii omului:
   1. Deschide https://github.com/settings/installations.
   2. La aplicația Claude, apasă „Configure”.
   3. La „Repository access”, adaugă depozitul locului.
   4. Apasă „Save”.
4. **Conectorii contului legați** (Gmail, Google Calendar, Drive), în aplicația Claude, la Setări → Conectori: în cloud există doar ei.

## Pornirea

1. Omul îi spune asistentului, în chat, propoziția pe care o vede în aplicație, la Legături, la „Ceasul” („Și cu calculatorul închis?”): „Pornește ceasul în cloud pentru locul meu personal” (sau „pentru <organizația>”). Cererea lui, scrisă, e acordul pentru programare.
2. Asistentul rulează `node <program>/ceas.js cloud --loc <locul>`. Comanda tipărește verificările, programarea întreagă, pașii și ce e de spus omului.
3. Asistentul repară verificările cu „NU” (sau îi dă omului pașii lor, câte unul).
4. Asistentul face programarea cu unealta de programări a aplicației, întocmai cum o dă comanda: numele, ora, modelul, un singur depozit, doar conectorii numiți, mesajul literă cu literă.
5. **Abia apoi** pune comutatorul: `ceas.js ceas --cloud da --loc <locul>`. Pus fără programare, ce e al cloudului nu mai rulează nicăieri: calculatorul îl lasă cloudului, iar în cloud nu bate nimic (pățit pe 10 dec.).
6. Asistentul rulează o bătaie de probă, îi citește jurnalul și îi spune omului ce a mers, plus rândurile „De spus omului” ale comenzii.

Dacă aplicația refuză programarea, asistentul nu încearcă a doua oară la fel: spune refuzul și pasul care lipsește (de obicei punctul 3 de mai sus).

## Ce se schimbă

Împărțirea se face singură, din uneltele fiecărei activități: o activitate care cere un conector de pe calculator (WhatsApp, Gmail-ul secundar) rulează pe calculator; restul, în cloud.

| Activitatea | Unde rulează |
|---|---|
| Pagina dimineții și a serii (Gmail-ul de lucru, calendar) | În cloud; iau rezumatele grupurilor și ale Gmail-ului secundar din fișier, dacă sunt făcute |
| Rezumatul grupurilor de WhatsApp și „Emailul secundar” (rutinele lor, seara, între 18 și 19, doar la cine are WhatsApp, respectiv Gmail-ul secundar legat) | Pe calculator; dacă era închis, rulează târziu, ca recuperare, și atunci ți se spune singur |
| Somnul, raportul lunar, verificarea de securitate | În cloud |
| Urmărirea unei pagini de pe internet | În cloud |
| O activitate care cere WhatsApp | Pe calculator; în aplicație, „așteaptă calculatorul”, apoi rulează o dată, la prima bătaie de acolo |
| „Spune-mi pe Slack” (sau pe WhatsApp), activitatea a doua a unei rutine, doar la cine o vrea | Pe calculator, când e pornit: programul îți scrie rezumatul paginii, o singură dată |
| Ușa Slack, aplicația founderOS, arhiva conversațiilor | Pe calculator, ca înainte |

O activitate nu mai are unelte „dacă există” (10 dec.): o unealtă e cerută sau nu e. Ce vrea și cloud, și calculator se face din două rutine, ca dimineața și rezumatul grupurilor, sau din două activități, ca pagina și „Spune-mi pe Slack”.

- **Rezultatul.** Din cloud, rezultatul unei rulări ajunge la om pe email și pe placa asistentului: emailul îl trimite asistentul la sfârșitul rulării, doar la adresele omului, oricare ar fi canalul ales de om. Pe Slack și pe WhatsApp pleacă doar ce rulează pe calculator; nu se trimite nimic mai târziu. Cine vrea pagina și pe Slack îi cere asistentului „vreau pagina și pe Slack”: rutina primește a doua activitate, „Spune-mi pe Slack”, care rulează pe calculator. Programarea are Gmail-ul între conectori când activitățile asistentului citesc emailul; altfel emailul nu pleacă, iar rezultatul rămâne pe placă.
- **WhatsApp și Gmail-ul secundar** rămân pe calculator, fiecare în rutina lui; nimic din ce rulează în cloud nu le cere (10 dec.: `citeste-email` e doar Gmail-ul de lucru, Gmail-ul secundar are `citeste-email-secundar`).
- **Programarea de pe calculator rămâne**: ia ce cere calculatorul și locurile fără cloud. Se pune să bată pe la minutul 25: cloudul bate pe la :07–:10, iar o rulare durează cel mult 9 minute, deci la :25 calculatorul prinde ce a lăsat cloudul în aceeași oră. Aplicația Claude adaugă o întârziere fixă, de până la 15 minute: minutul din cron îl alegi după ora la care bate de fapt, care se vede în lista programărilor (de pildă, cron „14 * * * *” a bătut la :25).

## Cum arată în aplicație

În Legături, rândul „Ceasul”; la un clic se desfac locurile omului, fiecare cu unde bate: „pe calculator”, „în cloud” sau „în amândouă”, și când a bătut ultima oară cel din cloud. Antetul panoului spune și el unde bate ceasul. Dacă cel din cloud n-a mai bătut de o zi, locul apare desfăcut, cu „Ceasul din cloud a tăcut” și propoziția de spus asistentului („Repară ceasul în cloud pentru …”); de obicei s-a rupt legătura contului cu GitHub sau programarea s-a oprit. Pe pagina agentului, ce așteaptă calculatorul are rândul lui.

## Oprirea

1. Omul îi spune asistentului, în chat: „Oprește ceasul din cloud pentru <loc>”; Legăturile îi arată propoziția la fiecare loc în cloud (din 10 dec. nu mai e buton: hotărârea lui Liviu, specificația §19, 129). Asistentul rulează `ceas.js ceas --cloud nu --loc <locul>`, care trimite oprirea pe GitHub pe loc și o dă înapoi, cu motivul, dacă nu ajunge. De la bătaia următoare, calculatorul ia iar tot și face o dată ce a rămas.
2. Programarea din cloud nu mai rulează nimic, dar rămâne în cont. Unealta de programări nu o poate șterge: omul o șterge la https://claude.ai/code/routines.

## Organizațiile

Un ceas pe loc, în contul celui care îl are în grijă. Niciodată un cont Claude pe agent. Locul personal și fiecare organizație au fiecare programarea lor, cu depozitul lor.

**Cele două moduri ale unei organizații** (hotărârea lui Liviu, 10 dec.):

| | Contul comun | Contul organizației |
|---|---|---|
| În ce cont bate ceasul din cloud | al administratorului agenților (`admin_agenti`), cu conectorii lui | al organizației, de felul `ai_firma@…` (`cont_agenti` în `loc.yaml`), cu conectorii lui |
| De la ce adresă pleacă emailul unui rol | a administratorului | a contului organizației |
| Unde rulează ce cere calculator (un conector cu cheie, WhatsApp) | pe calculatorul administratorului, cât e pornit, sau, la un agent cu `gazda: <om>`, pe calculatorul gazdei | la fel: pe calculatorul administratorului sau al gazdei agentului |
| Cine face programarea | administratorul, din sesiunea lui | administratorul, cu aplicația deschisă pe contul organizației |
| Cine răspunde | administratorul agenților | administratorul agenților; contul nu e membru |

`ceas.js cloud --loc <organizația>` spune contul programării și adresa emailului; dacă altcineva decât administratorul o pregătește în contul comun, verificarea iese „NU”. `model.js verifica` spune unde rulează fiecare activitate autonomă. Contul organizației nu s-a probat încă pe viu.

**Ce trimit rolurile organizației singure.** Pot trimite emailuri din contul care ține ceasul, doar dintr-o activitate care are trimiterea în unelte și doar destinatarilor organizației la „permite”. Lista stă în `destinatari.yaml` al organizației, pornește goală și o schimbă doar responsabilul organizației, cu `destinatari.js pune "<nume>" --regula permite --email <adresa> --organizatie --loc <organizația>`. Cât e goală, rolurile fac ciorne și taskuri, ca înainte. Regula e una singură, pe calculator și în cloud (hotărârea lui Liviu, 10 dec.): nici administratorul agenților, nici gazda, nici titularul nu primesc emailuri de la agenți doar fiindcă sunt oamenii organizației; le primesc dacă responsabilul îi pune în listă, la „permite”. Ce are agentul de spus oamenilor lui lasă ca task. Orice email al unui rol începe subiectul cu „[<organizația> · <funcția rolului>]” și semnează cu personajul, rolul și „trimis automat”. În contul comun, o activitate citește doar emailurile pe care le numește procedura ei (de la cine, subiectul, eticheta), nu căsuța întreagă.

**Conectorii, trei feluri.** Ai contului (Gmail, Calendar, Drive) merg și în cloud. Cei cu cheie (un SweetProcess, cu cheia de API; Gmail-ul secundar, cu cheile în `.env` și tokenul în profilul calculatorului) se instalează doar pe calculatorul administratorului, sau al gazdei agentului care îi folosește (mai jos); cheia nu ajunge în cloud. Cei legați de un aparat (WhatsApp, prin telefonul asociat) rămân pe calculatorul omului lor.

**Rutinele se despart după loc, nu după cine le-a făcut.** Exemplul, cu oameni inventați: Ilinca Marin e administratorul agenților la Atelierul Nord, colegul ei Tudor Pavel e titularul rolului SSM („Sorin”).

| Rutina | Făcută de | Al cui e și unde stă | Pe ce ceas, cu ce conectori | Cine o vede | Unde ajunge rezultatul |
|---|---|---|---|---|---|
| „Facturile de la contabil, vinerea” | Ilinca, cu asistenta ei, Ada | a Ilincăi, în locul ei personal | ceasul Ilincăi, contul ei | doar Ilinca | la Ilinca: pe email, din cloud, și pe placa Adei |
| „Agenda săptămânii, lunea” | Tudor, cu asistentul lui, Leo | a lui Tudor, în locul lui personal | ceasul lui Tudor, contul lui | doar Tudor | la Tudor, la fel |
| „Verificarea lunară a instruirilor SSM” | Ilinca, cu Sorin | a Atelierului Nord | ceasul organizației: contul Ilincăi (contul comun) sau `ai@atelierulnord.ro` (contul organizației) | toți membrii | în cazul și taskul ei; ce rămâne de făcut, la Tudor, titularul rolului |
| „Reamintirea pentru medicina muncii” | Tudor, cu Sorin | a Atelierului Nord | la fel ca rândul de mai sus | toți membrii | la fel: nu contează că a făcut-o Tudor |
| „Situația zilnică din ERP” | Ilinca, cu agentul financiar („Fina”), a cărui fișă are `gazda: ana` | a Atelierului Nord | pasul care citește ERP-ul (cere cheia, pusă de Ilinca pe calculatorul Anei Pop, de la financiar): ceasul de pe calculatorul Anei, cu conectorii ei, cât e pornit; ceilalți pași (emailurile, raportul): ceasul organizației, ca la orice agent | toți membrii | în cazul și taskul ei; ce rămâne de făcut, la Ana, titulara rolului |

Un membru „standard” o propune; o păstrează responsabilul procesului.

O organizație pornește fără agenți, afară de asistentul de sistem, care vine cu ea și cu rutinele lui (cele două procese ale lui, în probă până la sfârșitul onboardingului); pe lângă ele, doar somnul locului. Un agent adus dintr-un pachet vine cu rutinele pachetului; alte rutine se fac la nevoie, cu rolul de care țin (hotărârea lui Liviu, 10 dec.). Paginile dimineții și a serii sunt ale omului și citesc doar locul lui personal, oriunde ar rula: pe calculator și în cloud dau aceeași pagină, fără nimic despre organizații.

**Gazda agentului** (hotărârea lui Liviu, 10 dec., revizuită în aceeași zi). Gazda spune un singur lucru: pe al cui calculator rulează ce cere calculator (un conector cu cheie, legat de un aparat). Din oficiu e administratorul agenților; se schimbă cu rândul `gazda: <om>` în fișa rolului. Ce nu cere calculator rulează pe ceasul organizației, oricare ar fi gazda: în cloud, dacă organizația îl are acolo, altfel pe calculatorul administratorului; conectorii de cont ai acelor pași intră în programarea din cloud. Ce cere calculator rulează pe calculatorul gazdei, cu conectorii ei, cât e pornit; cheile stau acolo, la cine are oricum acces la date. De obicei gazda e titularul rolului, dar nu se ia singură din el. Pe un singur proces, `gazda: tudor` în `proces.md` are același înțeles, pentru toți pașii lui. Alegerea e pe activitate: un caz trece între cloud și calculatorul gazdei pe ștafeta de azi (taskurile stau în depozit, fiecare ceas ia doar ce e al lui), iar ce scoate pasul de pe calculator ajunge în depozitul organizației, ca să-l ia pasul următor. Un pas de pe calculatorul gazdei își scrie rezultatul, iar emailul îl trimite pasul următor, din cloud. Unde un pas așteaptă, programul spune al cui calculator („așteaptă calculatorul lui ana, gazda agentului”), în `model.js verifica`, `ceas.js cloud`, Legături și pe pagina agentului.

**Mutarea unui agent la altă gazdă** (de pildă agentul financiar, de la Ilinca la Ana):

1. Ana e membru al organizației (`membri.yaml`) și are founderOS instalat pe calculatorul ei, cu ceasul ales acolo (`calculator_ceas` în locul ei personal) și cu organizația adusă alături, sub `organizatii`.
2. Pe calculatorul Anei, administratorul pune conectorii cu cheie ai agentului (cheia ERP-ului), local, cu `conector.js instaleaza`; cheia nu trece prin rețea. Ana își leagă în aplicația Claude conectorii contului de care are nevoie agentul (Gmail, Drive).
3. Administratorul (sau asistentul de sistem, la cererea lui) scrie `gazda: ana` în fișa rolului (`roluri/financiar/fisa.md`) și trimite locul pe GitHub.
4. Pe calculatorul Anei, după sincronizare, `node <program>/model.js verifica --loc <organizația>` spune pașii care cer calculator „pe calculatorul lui ana, gazda agentului” și ce unelte nu are calculatorul ei; se leagă ce lipsește.
5. Dacă organizația are ceasul în cloud, `ceas.js cloud --loc <organizația>`, pe calculatorul administratorului, arată programarea: conectorii de cont ai agentului rămân în ea (pașii fără calculator rulează tot în cloud), iar „De spus omului” numește pașii de pe calculatorul Anei.
6. La prima bătaie de pe calculatorul Anei, pașii care cer calculator rulează acolo; ceilalți rămân în cloud (sau pe calculatorul Ilincăi, fără cloud).

## Ce nu e încă probat

- O zi întreagă de bătăi pe o instalare adevărată și consumul ei din abonament.
- Ce se întâmplă când legătura unui conector al contului a expirat.
- Un plafon de rulări pe zi al contului (documentația nu mai spune unul).
- Mai mulți oameni într-o organizație, fiecare cu ceasul lui în cloud.
- Contul organizației (`cont_agenti`) și emailurile rolurilor către destinatarii organizației.
- Un agent cu gazda alt om decât administratorul, pe două calculatoare adevărate.

## Probat

9 spre 10 dec. 2026, pe omul de probă (Ilinca Marin și organizația inventată Delta): patru bătăi în cloud, toate cele trei drumuri, bătaia goală oprită fără model. 10 dec. 2026, pornit pe locul personal al lui Liviu: de acolo lecțiile „repo_access_denied”, comutatorul abia după programare și ștergerea programării de om.
