---
id: founderos-nivelul-2
date: 2026-12-01
status: working
scope: os/founderos
---

# Nivelul 2, Organizația: ghidul adminului

Pașii de la un calculator cu nivelul 1 complet până la organizația deschisă în aplicația Claude, cu asistentul de sistem pornit (§22 din [specificație](../specificatie.md); scenariile din [plan](nivelul-2-plan.md), §2). După pași conduce asistentul de sistem: îi spune omului ce urmează și îl duce prin onboardingul organizației. Ghidul e pentru tine, adminul; clienții au primit înainte [pagina lor](nivelul-2-inainte.md).

Doi oameni, două feluri de pași:
- **fondatorul** face organizația (scenariul A): pașii 1–7, pe calculatorul lui;
- **colegul** intră într-o organizație făcută de altcineva (scenariul B): pașii 8–12, pe calculatorul lui.

Cu mai multe organizații (scenariul D), fiecare e un depozit separat: pașii fondatorului se fac o dată pe fiecare organizație, de fondatorul ei, iar pașii colegului o dată pe fiecare organizație în care intră.

## Cel mai simplu: programul de instalare

Ca la nivelul 1, comenzile de mai jos le rulează un program, cu dublu clic: `C:\founderos\program\instalare\instaleaza-organizatie.cmd` (programul vine cu el de la 5 dec.; unul mai vechi îl primește cu `git -C C:\founderos\program pull`, pasul 2). Verifică nivelul 1, aduce programul la zi și întreabă:
- `1`, fondatorul: numele organizației (arată folderul în care o face și cere „D”), colegii, câte unul, cu numele întreg scris ca la instalarea founderOS-ului lor și ce pot face (Enter = standard, `a` = admin, `c` = citire; Enter gol, când a terminat), apoi adresa depozitului privat și gol de pe GitHub (pasul 4; Enter, dacă îl face mai târziu). Face pașii 2, 3 și 5, iar colegii îi pune în membri înainte de copie, cu `instaleaza.js organizatie membru --nume "<Numele întreg>" [--nivel admin|standard|citire] --loc <id>`: ajung pe GitHub odată cu organizația, deci fiecare intră din prima, fără adăugarea prin asistentul de sistem de la pasul 7.
- `2`, colegul: adresa depozitului de la fondator. Face pașii 9 și 10.

La sfârșit scrie ce rămâne de făcut cu mâna: accesul colegilor pe GitHub (pasul 6), environmentul din aplicația Claude și propoziția de la pasul 7 sau 11. Rulat a doua oară, nu strică nimic. Cu `-DoarVerifica` (în PowerShell: `C:\founderos\program\instalare\instaleaza-organizatie.cmd -DoarVerifica`) spune doar ce a găsit și ce ar face. Ce scrie pe ecran și ce faci când nu merge e la pașii de mai jos, la comanda pe care o rulează.

În ghid, `<Numele organizației>` e numele ei întreg (Atelierul Verde), `<id>` e numele ei de folder, scos de program din nume (`atelierul-verde`), `<adresa>` e adresa depozitului ei de pe GitHub (`https://github.com/<cont>/atelierul-verde.git`), `<Personaj>` e numele asistentului omului (Ada).

## Înainte de vizită

- La fiecare om, nivelul 1 e complet: `node C:\founderos\program\instaleaza.js stare` arată `[x]` la toate rândurile nivelului 1 fără „(dacă vrei)”. Pasul cu primul rezultat se bifează abia a doua zi după instalarea nivelului 1, deci cele două niveluri nu se fac în aceeași zi.
- Știi ce organizații se fac, cine e fondatorul fiecăreia și cine sunt colegii (pagina clientului, punctul 3).
- Fondatorul are numele de utilizator GitHub ale colegilor.

## Exemplu: doi oameni, două organizații

Liviu și Mădălina lucrează împreună în două organizații. Liviu face „Atelierul Verde”, Mădălina face „Studioul Lun” (nume de exemplu). Ordinea la vizită:

| | Liviu, pe calculatorul lui | Mădălina, pe calculatorul ei |
|---|---|---|
| 1 | Pașii 1–7 pentru „Atelierul Verde”: el e fondatorul | Pașii 1–7 pentru „Studioul Lun”: ea e fondatoarea |
| 2 | Îi spune asistentului de sistem din „Atelierul Verde” s-o adauge pe Mădălina și îi dă acces la depozit (pașii 6, 7) | Îi spune asistentului de sistem din „Studioul Lun” să-l adauge pe Liviu și îi dă acces la depozit |
| 3 | Pașii 8–12 cu adresa depozitului „Studioul Lun” | Pașii 8–12 cu adresa depozitului „Atelierul Verde” |

La sfârșit, fiecare are pe calculator ambele organizații, în `C:\founderos\organizatii\atelierul-verde` și `C:\founderos\organizatii\studioul-lun`, și vede pe Pagina omului, la „Organizațiile mele”, pe amândouă. Lucrul care merge singur al „Atelierului Verde” (somnul, verificarea asistentului de sistem) rulează pe calculatorul lui Liviu; al „Studioului Lun”, pe al Mădălinei.

## Fondatorul: face organizația

1. **Deschizi PowerShell.** Apeși tasta Windows, scrii `PowerShell` și apeși Enter. Toate comenzile de mai jos se scriu acolo, câte una, urmate de Enter.

2. **Aduci programul la zi.** Asistentul de sistem vine cu programul; un program adus înainte de 1 dec. nu-l are.

   ```
   git -C C:\founderos\program pull
   ```

   Vezi câteva rânduri cu fișiere schimbate, sau `Already up to date.`
   - Dacă scrie că nu poate aduce (o eroare de la GitHub): contul GitHub al omului nu mai are acces la repo-ul programului. Verifici accesul ca la nivelul 1 și rulezi din nou comanda.

3. **Faci organizația:**

   ```
   node C:\founderos\program\instaleaza.js organizatie --nume "<Numele organizației>"
   ```

   Comanda ia omul din locul lui personal, deci nu-i cere numele. Pe ecran vezi:

   ```
   - Organizația „Atelierul Verde” e făcută, în C:\founderos\organizatii\atelierul-verde. Tu (Liviu …) ești responsabilul ei, admin și administratorul agenților: lucrul ei autonom, cu somnul ei, rulează pe ceasul tău.
   - Asistentul de sistem e pus, pornit, cu tine titular și onboardingul de făcut.
   ```

   apoi lista nivelului 2 („Organizația „Atelierul Verde”, instalarea, nivelul 2: 3 din 8 pași”) și „Ce faci acum”. Notezi `<id>`, numele folderului din primul rând (`atelierul-verde`): îl folosești la pașii următori.
   - Dacă scrie „Întâi nivelul 1: locul personal nu e pe acest calculator”: pe calculator nu e nivelul 1; nu continui.
   - Dacă scrie „Asistentul de sistem nu e pus: pachetul lui („sistem-organizational”) lipsește din program”: pasul 2 n-a adus programul la zi. Îl faci din nou, apoi rulezi din nou comanda.
   - Dacă scrie „era deja … o las cum e”: organizația e deja făcută; comanda n-a stricat nimic. Treci mai departe.
   - Dacă scrie că folderul „există și nu e gol, dar nu e locul unei organizații”: alegi alt nume de folder, adăugând la comandă `--id <alt-id>` (litere mici, cifre și cratimă).
   - Lista spune la „Copia organizației pe GitHub” și la „Fiecare coleg a lucrat aici” „(dacă vrei)” cât ești singur în membri; când asistentul de sistem adaugă colegii, devin pași de făcut.

4. **Faci depozitul pe GitHub.** Pe github.com/new, cu contul GitHub al fondatorului: la „Repository name” scrii `<id>`, alegi **Private** și nu bifezi nimic altceva (fără README, fără `.gitignore`, fără licență). „Create repository”. Pe pagina care se deschide copiezi adresa care se termină în `.git`.

5. **Legi organizația de depozit:**

   ```
   node C:\founderos\program\instaleaza.js organizatie copie <adresa> --loc <id>
   ```

   Dacă apare o fereastră GitHub, omul confirmă. Pe ecran vezi:

   ```
   Organizația „Atelierul Verde” e legată de https://github.com/…/atelierul-verde.git (ramura main) și a ajuns acolo (2 commituri). De acum, fiecare sesiune își trimite singură munca, la pornire și la sfârșit.
   Un coleg intră, după ce îi dai acces la depozit pe github.com și e în membri.yaml, rulând pe calculatorul lui: node "C:\founderos\program\instaleaza.js" intra https://github.com/…/atelierul-verde.git
   ```

   - Dacă scrie că depozitul „nu e gol”: s-a bifat ceva la creare. Faci pe github.com alt depozit, gol, și rulezi comanda cu adresa lui.
   - Dacă scrie „Spune organizația, cu --loc <id>”: ai uitat `--loc`; lista de după „sunt:” are id-urile organizațiilor de pe calculator.
   - Dacă scrie că locul „e legat deja de alt depozit”: organizația are deja o copie. Nu legi alta; dacă cea veche nu mai e bună, o scoate cineva care știe Git.
   - Rulată a doua oară, comanda spune „era deja legată … N-am schimbat nimic”.

6. **Dai acces colegilor la depozit.** Pe github.com, în depozitul de la pasul 4: „Settings”, „Collaborators”, „Add people”, numele de utilizator GitHub al colegului, „Add … to this repository”. Colegul primește pe email invitația și apasă „Accept invitation”. Faci așa pentru fiecare coleg.

7. **Deschizi organizația în aplicația Claude.** Fila Code, un „environment” nou cu folderul `C:\founderos\organizatii\<id>` (chiar el, nu `C:\founderos\organizatii`), în modul „Auto”. Scrii propoziția de la „Ce faci acum”:

   ```
   asistentul de sistem, hai să facem onboardingul
   ```

   Asistentul de sistem răspunde și începe onboardingul organizației. Primul lucru pe care i-l ceri, dacă sunt colegi la vizită: „asistentul de sistem, adaugă-i în membri pe <Numele întreg al colegului>”, cu numele întreg din founderOS-ul colegului. Ce scrie asistentul de sistem pleacă pe GitHub la sfârșitul sesiunii sau la pornirea uneia noi: ca să ajungă acum la colegi, deschizi o sesiune nouă în aceeași organizație, apoi continui onboardingul acolo.
   - Dacă răspunde doar aplicația, nu asistentul de sistem: verifici că environmentul e chiar folderul organizației și că ai scris „asistentul de sistem” la început.

## Colegul: intră în organizație

8. **Accepți invitația.** În emailul de la GitHub („… invited you to collaborate”) apeși „View invitation”, apoi „Accept invitation”.

9. **Deschizi PowerShell** (ca la pasul 1) **și aduci programul la zi** (ca la pasul 2):

   ```
   git -C C:\founderos\program pull
   ```

10. **Aduci organizația.** Adresa o ai de la fondator (rândul „Un coleg intră …” de la pasul 5, sau butonul „Code” al depozitului pe github.com):

    ```
    node C:\founderos\program\instaleaza.js intra <adresa>
    ```

    Prima dată se poate deschide o fereastră GitHub: colegul intră cu contul lui și apasă „Authorize”. Pe ecran vezi:

    ```
    - Organizația „Atelierul Verde” e adusă pe calculator, în C:\founderos\organizatii\atelierul-verde.
    - Ești în membrii organizației, ca „Mădălina …”.
    - Numele tău din Git („Mădălina …”) se potrivește cu cel din membri.
    - Lucrul autonom al organizației (somnul și procesele care rulează singure) e pe calculatorul administratorului agenților, Liviu …: ceasul acestui calculator nu-l pornește.
    ```

    apoi lista colegului, cu 4 pași („Organizația „Atelierul Verde” (pașii tăi, de coleg), instalarea, nivelul 2”), și „Ce faci acum”.
    - „Nu ești în membrii organizației: … lipsește din membri.yaml”: organizația e adusă, dar fondatorul nu te-a adăugat încă sau adăugarea n-a ajuns pe GitHub. Fondatorul face pasul 7 (adăugarea și sesiunea nouă), apoi rulezi din nou aceeași comandă; a doua oară scrie „era deja pe calculator …: am adus ce era nou”.
    - „Numele tău din Git („…”) nu e al tău”: rulezi comanda din același rând, `git config --global user.name "<Numele tău>"`, apoi din nou comanda `intra`.
    - „Nu pot aduce organizația de la …”: adresa e greșită sau contul GitHub nu are încă acces. Verifici adresa cu fondatorul și că ai acceptat invitația (pasul 8), apoi rulezi din nou.
    - „… nu arată a adresă de depozit”: ai copiat altceva decât adresa; o iei din nou de la butonul „Code”.
    - „Pe calculator e deja organizația …, legată de alt depozit”: pe calculator e altă organizație cu același id. Nu o atinge; scrii fondatorului.

    **Membrul simplu, fără loc personal** (de pildă contul unui departament; §22 din specificație): pe calculatorul lui nu se face nivelul 1. Înainte, fondatorul îl pune în membri (`instaleaza.js organizatie membru --nume "<Numele>" --nivel standard`, apoi `git -C C:\founderos\organizatii\<id> push`), iar pe calculatorul membrului instalezi Git, Node.js, aplicația Claude și comanda Claude Code (nivelul 1, pașii 1–5), pui numele din Git exact ca în membri (`git config --global user.name "<Numele>"` și `user.email`) și aduci programul (nivelul 1, pasul 6). Apoi:

    ```
    node C:\founderos\program\instaleaza.js intra <adresa> --fara-loc-personal
    ```

    Pe ecran vezi, în plus, „Intri fără loc personal, ca membru simplu …”; în listă, nivelul 1 e „(dacă vrei)”. La pasul 11 scrii doar „Ce e organizația aceasta?”: nu e un asistent personal de chemat. Același cont, pe un al doilea calculator: aceiași pași, încă o dată.
    - „Fără loc personal, te recunosc după numele tău din Git, pe care Git nu-l are”: pui numele cu `git config --global user.name "<Numele>"`, apoi din nou comanda.

11. **Deschizi organizația în aplicația Claude.** Fila Code, un „environment” nou cu folderul `C:\founderos\organizatii\<id>`, în modul „Auto”. Scrii propoziția de la „Ce faci acum”, cu numele asistentului tău:

    ```
    <Personaj>, ce e organizația aceasta?
    ```

    Asistentul tău te însoțește și în organizație: îți spune ce e acolo și ce ai de făcut. Asistentul de sistem îl chemi când lucrezi la model („asistentul de sistem, …”).

12. **Verifici.** În PowerShell:

    ```
    node C:\founderos\program\instaleaza.js stare
    ```

    Vezi întâi nivelul 1, apoi câte o listă pe organizație. La organizația în care ești coleg, cei 4 pași ai tăi au `[x]`. La fondator, rândul „Fiecare coleg a lucrat aici” se bifează când colegul a lucrat o dată în organizație („din Git: Mădălina …, ultimul commit pe 1 dec.”), după următoarea sesiune a fondatorului.

## De aici conduce asistentul de sistem

La fondator, asistentul de sistem citește lista nivelului 2 și îl duce prin ce a rămas, în onboardingul organizației: promisiunea de valoare (ce rezultat obține clientul), fluxul de valoare (cum aduceți clienți, cum vindeți, cum executați), harta macroproceselor, strategia (măcar titlul) și, sub ea, proiectul implementării founderOS, colegii, copia pe GitHub (dacă n-ai făcut pașii 4–5) și primul proces, scris din materialele aduse (diagrame, documente, jurnalul zilnic de activitate). Primul proces durează, așa că asistentul de sistem te întreabă dacă îl scrieți atunci sau după onboarding. Nimic nu intră în modelul organizației fără „da”-ul omului. Onboardingul se poate întrerupe și relua oricând cu „asistentul de sistem, hai să continuăm onboardingul”.

Lista o vezi oricând cu `node C:\founderos\program\instaleaza.js stare` și în aplicația founderOS a organizației (din Pagina omului, „Organizațiile mele”), la placa „Instalarea”. Nivelul 2 e complet pe o organizație când toți pașii ei fără „dacă vrei” au `[x]`; ultimul, „Somnul organizației a rulat o dată”, se bifează a doua zi, după prima noapte cu aplicația Claude deschisă pe calculatorul fondatorului.

## Probat

Comenzile, cu textele de pe ecran de mai sus, pe două calculatoare inventate, cu depozite `file://` în locul GitHub-ului (raportul 121; înainte, raportul 112). Nu încă pe GitHub-ul adevărat, nici trecut de Liviu (proba 3 din §22).
