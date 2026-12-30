---
id: founderos-nivelul-1
date: 2026-11-19
status: working
scope: os/founderos
---

# Nivelul 1, Asistentul personal: ghidul adminului

Pașii de la un Windows fără nimic până la comanda de instalare (§22 din [specificație](../specificatie.md)). După comandă conduce programul: îți spune ce a făcut și ce urmează, iar asistentul omului îl duce pe om prin restul. Ghidul e pentru tine, adminul; clientul a primit înainte [pagina lui](nivelul-1-inainte.md).

Înainte de vizită: ai dat acces de citire la repo-ul programului contului GitHub al clientului (GitHub, repo-ul programului, Settings, Collaborators, „Add people”, numele lui de utilizator), iar el a acceptat invitația.

Tot înainte de vizită: ai aflat că emailul și calendarul omului sunt la Google (Gmail sau Google Workspace). Asistentul personal citește deocamdată doar Gmail, Google Calendar și Google Drive; cu Outlook sau Microsoft 365, nivelul 1 nu se poate instala încă.

Omul are deja founderOS pe alt calculator: nu ghidul acesta, ci [al doilea calculator](al-doilea-calculator.md); locul personal se aduce, nu se face din nou.

În ghid, `<Numele>` e numele întreg al omului (Ilinca Marin), `<adresa>` emailul lui, `<Personaj>` numele asistentului personal (Ada), `<rădăcina>` e `C:\founderos`.

## Scurtătura, pe Windows 11: programul de instalare

Pașii 2–7 de mai jos îi face și un program de instalare, pe care îl duci tu pe calculatorul omului (stick sau email): folderul `instalare` din program, cu fișierele lui, `instaleaza-founderos.cmd` și `instaleaza-founderos.ps1` (nivelul 1), `instaleaza-slack.cmd` și `instaleaza-slack.ps1` (Slack, opțional), `instaleaza-gmail-secundar.cmd` și `instaleaza-gmail-secundar.ps1` (al doilea cont Gmail, opțional).

1. Copiezi folderul `instalare` pe calculatorul omului, de exemplu pe Desktop.
2. Dacă vrei să vezi întâi ce ar face, fără să instaleze ceva: deschizi Terminal în folderul `instalare` și rulezi `.\instaleaza-founderos.cmd -DoarVerifica`. Programul spune, pas cu pas, ce a găsit (cu versiunea) și ce ar face; nu instalează, nu aduce și nu schimbă nimic.
3. Dublu clic pe `instaleaza-founderos.cmd`. Dacă Windows arată „Windows protected your PC”, apeși „More info”, apoi „Run anyway”.
4. Programul instalează Git, Node.js, aplicația Claude și comanda Claude Code. Ce e deja instalat nu atinge și îți scrie versiunea găsită; aduce la zi doar un Git mai vechi de 2.40 sau un Node.js mai vechi de 22, și îți spune înainte. Comanda Claude Code o caută întâi în `%USERPROFILE%\.local\bin\claude.exe`: găsită acolo, nu o descarcă din nou, doar îi pune folderul în calea Windows a omului. Când Windows întreabă dacă îngădui schimbări, apeși „Da”.
5. La „programul founderOS” se deschide o fereastră GitHub: omul intră cu contul lui și apasă „Authorize”.
6. Programul întreabă numele omului, adresa lui Google, dacă are și un al doilea cont Gmail pe care să-l citească asistentul personal, dacă vrea și WhatsApp-ul pe acest calculator, numele asistentului personal și cum să vorbească asistentul personal (Enter, dacă lași întrebarea pentru onboarding), apoi face locul personal și arată lista nivelului 1. La „da” pentru al doilea cont, la sfârșit pornește programul Gmail-ului secundar (mai jos), cu adresa dată. La „da” pentru WhatsApp, la sfârșit face pasul 8 de mai jos, în aceeași fereastră: instalează conectorul și deschide fereastra Chrome cu codul QR, pe care omul îl scanează cu telefonul.
7. Continui de la pasul 9. Dacă omul vrea WhatsApp-ul mai târziu, sau asocierea nu s-a încheiat: pornești din nou `instaleaza-founderos.cmd` și răspunzi „d” la întrebarea despre WhatsApp; ce e făcut se sare. Întrebarea apare și când locul personal există deja; nu mai apare când WhatsApp-ul e instalat și asociat.

Dacă programul se oprește, scrie ce lipsește și ce ai de făcut; pornit din nou, sare peste ce e făcut. Dacă nu merge deloc (un Windows 10 vechi, un calculator cu restricții), faci pașii de mână, de mai jos.

Slack (opțional), după ce omul a deschis locul personal în aplicația Claude: dublu clic pe `instaleaza-slack.cmd` (și el are `-DoarVerifica`). Programul verifică nivelul 1, aduce locul pachetelor de pe GitHub în `<rădăcina>\organizatii\pachete` (sau îl aduce la zi), instalează pachetul `slack` în locul personal, întreabă rolul asistentului (implicit `personal-asistent`) și id-ul lui scurt (propune numele asistentului personal), scrie manifestul aplicației și îl deschide în Notepad, spune pașii din Slack („Create app”, „From a manifest”, „Install to Workspace”, cele două chei), pregătește în `personal\.env` cele două rânduri goale și îl deschide în Notepad, așteaptă ca omul să lipească cheile, apoi leagă aplicația, pornește ușa și arată starea ei. La sfârșit întreabă dacă mai legi un asistent al omului (coach-ul, `personal-coach`). Cheile nu apar pe ecran; programul verifică doar că rândurile nu mai sunt goale.

Gmail-ul secundar (opțional), al doilea cont Gmail al omului, personal sau tot de lucru: dublu clic pe `instaleaza-gmail-secundar.cmd` (și el are `-DoarVerifica`), oricând după `instaleaza-founderos.cmd`. Programul întreabă adresa contului, apoi spune pașii din Google Cloud câte unul, cu „Apeși Enter când ai făcut” între ei: fereastra privată a browserului, logată doar în contul secundar; pagina „Personal mode onboarding”, pe care o deschide el; verificarea în doi pași, dacă Google o cere; numele clientului, `founderOS`. Cere apoi Client ID și Client Secret (secretul nu apare pe ecran), le scrie în `personal\.env` fără să atingă alte rânduri, instalează conectorul `gmail-secundar` și deschide pagina Google a legării, unde omul alege contul secundar și acceptă. La sfârșit spune ce urmează în aplicația Claude: omul o închide și o redeschide, îi spune asistentului personal „hai să verificăm Gmail-ul secundar” și alege „Always allow this tool” la formularul Google. Pornit din nou, sare peste ce e făcut.

## Pașii

1. **Deschizi PowerShell.** Apeși tasta Windows, scrii `PowerShell` și apeși Enter. Se deschide o fereastră albastră sau neagră, cu un rând care începe cu `PS C:\Users\...>`. Toate comenzile de mai jos se scriu acolo, câte una, urmate de Enter.

2. **Instalezi Git.** Din browser, git-scm.com, „Download for Windows”, apoi rulezi fișierul descărcat și apeși „Next” la fiecare pas, cu opțiunile implicite, apoi „Install” și „Finish”. O singură alegere schimbi: la pasul „Choosing the default editor used by Git”, din listă alegi „Use Notepad as Git's default editor” în loc de Vim. Dacă Git deschide vreodată un text de scris, îl deschide în Notepad, nu într-un editor din care omul nu știe să iasă.
   - Închizi PowerShell și îl deschizi din nou (pasul 1), apoi scrii `git --version`. Vezi `git version 2.…`.
   - Dacă scrie că `git` nu e recunoscut: repornești calculatorul și încerci din nou; dacă tot nu, reinstalezi Git.

3. **Instalezi Node.js.** Din browser, nodejs.org, butonul cu „LTS”, apoi rulezi fișierul descărcat, cu opțiunile implicite.
   - În PowerShell nou: `node --version`. Vezi `v22.…` sau un număr mai mare.
   - Dacă vezi un număr mai mic de 22, dezinstalezi Node (Setări, Aplicații) și îl instalezi din nou de pe nodejs.org.

4. **Instalezi aplicația Claude.** Din browser, claude.ai/download, varianta pentru Windows; o rulezi. Omul intră în aplicație cu contul lui Claude (adresa și parola le scrie el). Sus în aplicație vezi filele, printre ele „Code”.
   - Dacă nu vezi „Code”: contul nu are abonamentul potrivit; omul verifică pe claude.ai, la setări, planul contului.

5. **Verifici comanda Claude Code și o instalezi doar dacă lipsește.** Cu ea pornesc asistenții când lucrează singuri; aplicația de la pasul 4 nu o aduce neapărat. Întâi verifici, într-un PowerShell nou:

   ```
   claude --version
   ```

   - Dacă vezi un număr de versiune, comanda există: sari la pasul 6.
   - Dacă scrie că `claude` nu e recunoscut, o instalezi:

   ```
   irm https://claude.ai/install.ps1 | iex
   ```

   - Comanda descarcă un program de câteva sute de MB și nu arată nicio bară de progres: un minut-două pe o legătură bună, până la zece minute pe una lentă. Nu da clic în fereastră cât lucrează: clicul o îngheață, iar un Enter o dezgheață. Dacă vrei să vezi că lucrează: Task Manager (Ctrl+Shift+Esc), fila „Processes”, coloana „Network” la „Windows PowerShell”.
   - La sfârșit închizi PowerShell, îl deschizi din nou și scrii iar `claude --version`. Vezi un număr de versiune.
   - Dacă la sfârșit scrie că folderul `.local\bin` nu e în „PATH” și `claude` tot nu e recunoscut, adaugi calea cu comanda de mai jos, apoi deschizi un PowerShell nou:

   ```
   [Environment]::SetEnvironmentVariable('Path', [Environment]::GetEnvironmentVariable('Path','User').TrimEnd(';') + ';' + $env:USERPROFILE + '\.local\bin', 'User')
   ```
   - La prima pornire, comanda poate cere intrarea în cont: scrii `claude`, omul intră cu același cont Claude ca în aplicație, apoi închizi cu `/exit`.

6. **Aduci programul.** În PowerShell:

   ```
   git clone https://github.com/liviu1972-ctrl/founderos-v2.git C:\founderos\program
   ```

   Prima dată se deschide o fereastră de la GitHub: omul intră cu contul lui GitHub și apasă „Authorize”. Apoi vezi `Cloning into 'C:\founderos\program'...` și, după câteva secunde, din nou rândul `PS …>`.
   - „Repository not found” sau „Permission denied”: contul GitHub al omului nu are încă acces. Verifici că a acceptat invitația (emailul de la GitHub) și că ai dat acces exact numelui lui de utilizator, apoi rulezi din nou comanda.
   - „destination path already exists”: programul e deja acolo; treci la pasul 7.

7. **Rulezi comanda de instalare:**

   ```
   node C:\founderos\program\instaleaza.js --nume "<Numele>" --email <adresa> --asistent "<Personaj>"
   ```

   Comanda verifică Node și Git, pune identitatea Git dacă lipsește, face locul personal în `C:\founderos\personal`, cu asistentul personal numit, pune ceasul pe acest calculator și arată lista nivelului 1: rândurile cu `[x]` sunt făcute, cele cu `[ ]` rămân. Ultimul paragraf, „Ce faci acum”, e primul pas rămas, scris întreg.
   - Dacă omul știe deja cum vrea să vorbească asistentul personal, adaugi `--voce "<cum vorbește>"`, de exemplu `--voce "caldă, cu umor"` sau `--voce "ca Janice Rand din Star Trek"`. Fără `--voce`, asistentul personal întreabă o dată, la începutul onboardingului. Se poate schimba oricând, spunându-i asistentului personal.
   - Id-ul omului se scoate din prenume (Ilinca → `ilinca`). Dacă vrei altul: adaugi `--om <id>`.
   - Dacă scrie ce lipsește (Node prea vechi, Git negăsit), faci ce scrie acolo și rulezi din nou comanda. Rulată a doua oară, nu strică nimic: sare peste ce e făcut.
   - Dacă scrie că folderul „există și nu e gol”: în `C:\founderos\personal` e altceva decât un loc founderOS. Îl muți în altă parte și rulezi din nou.

8. **Legi WhatsApp, dacă omul îl vrea.** Acum, înainte de a deschide sesiunea cu asistentul personal: aplicația Claude pornește conectorul la deschiderea sesiunii, iar asistentul personal află și de acolo cum scrie omul și cum își folosește grupurile. Dacă omul nu vrea WhatsApp, sari la pasul 9. Cu programul de instalare (scurtătura de mai sus), pasul îl face el, la „da”; de mână, sunt două comenzi:

   ```
   node C:\founderos\program\conector.js instaleaza whatsapp --loc C:\founderos\personal
   ```

   Conectorul vine cu programul. Comanda instalează biblioteca lui (un minut, cu internet) și îl înregistrează în aplicația Claude. Apoi:

   ```
   node C:\founderos\personal\conectori\whatsapp\server\whatsapp.js asociaza
   ```

   Se deschide o fereastră Chrome cu un cod QR. Omul îl scanează cu telefonul, din WhatsApp, la „Dispozitive asociate”, „Asociază un dispozitiv”, așteaptă să apară în fereastră lista conversațiilor și închide fereastra. PowerShell scrie „Asociat”, apoi mersul sincronizării (câteva minute, cu telefonul pornit) și „Gata”. Dacă aplicația Claude era deschisă, o închizi și o deschizi din nou.
   - Dacă îl legi mai târziu, după pasul 9: pornești din nou programul de instalare, cu „d” la WhatsApp (sau rulezi aceleași două comenzi), apoi deschizi o sesiune nouă. Dacă WhatsApp-ul e instalat, dar nu mai e asociat, omul apasă „Asociază” în Legăturile aplicației founderOS. Limita e ca WhatsApp să fie legat înainte ca omul să răspundă „da” la „Pornesc?”, adică înainte de citirea emailurilor.

9. **Faci ce scrie la „Ce faci acum”.** Prima dată: în aplicația Claude, fila Code, faci un „environment” nou cu folderul `C:\founderos\personal` (chiar el, nu `C:\founderos`), în modul „Auto”, și scrii propoziția de pe ecran: „<Personaj>, hai să facem onboardingul”. Asistentul personal vorbește când îl chemi pe nume; la un simplu „bună” răspunde aplicația și îți spune cum îl chemi.

## De aici conduce programul

Asistentul personal citește singur lista (`instaleaza.js stare`) și îl duce pe om prin ce a rămas: emailul și calendarul legate, ceasul programat în aplicație, onboardingul, „Alege prima rutină” (cel puțin o rutină: una din exemple, schimbată sau nu, ori una făcută de la zero cu asistentul personal; întreținerea nu se numără, iar nimic nu se pune din oficiu). Cu WhatsApp legat, odată cu dimineața vine și rezumatul grupurilor, pe calculator, seara, între 18 și 19; cu Gmail-ul secundar legat, la fel „Emailul secundar”. Pagina serii și cea a dimineții le iau rezumatul. La începutul onboardingului pornește pagina omului și deschide, în dreapta chatului, panoul „Ce a învățat <Personaj> despre tine”: omul nu scrie nimic în el, panoul se umple pe măsură ce asistentul personal citește și omul confirmă în chat. Dacă nu se deschide singur, adresa lui e `http://127.0.0.1:3230/#/despre-tine`.

Lista o vezi oricând cu `node C:\founderos\program\instaleaza.js stare`. Nivelul e complet când toate rândurile fără „dacă vrei” au `[x]`; cel din urmă se bifează a doua zi dimineață, după prima rulare a rutinei alese.

Ceasul pus de instalare bate pe acest calculator: procesele pornesc doar cât aplicația Claude e deschisă și calculatorul treaz. Dacă omul vrea să meargă și cu calculatorul închis, după instalare îi poate cere asistentului personal ceasul în cloud, pe fiecare loc; ce trebuie înainte (locul pe GitHub, pe Team integrarea GitHub pornită de Owner) și cum se pornește: [ceasul-in-cloud.md](../ceasul-in-cloud.md). Nu e pas al nivelului 1.

## Proba de la zero pe un calculator care are deja founderOS

Pentru cel care are founderOS instalat în felul vechi, dinaintea nivelurilor, și îl reface după ghid, cu contul lui Claude. Partea aceasta se citește singură, de la primul pas la ultimul: nu trimite la pașii de mai sus. Instalarea veche nu se șterge: se mută întreagă în `C:\founderos-vechi`.

Ce nu probează: Git, Node.js, aplicația Claude și comanda Claude Code sunt deja pe calculator, deci pașii 1–5 de mai sus se văd abia pe un calculator gol.

Ai la îndemână: contul Claude, contul GitHub care are acces la repo-ul programului și contul Google cu emailul și calendarul.

1. **Închizi tot ce lucrează în `C:\founderos`.** Închizi ferestrele PowerShell în care rulează pagina sau ceasul founderOS. În aplicația Claude închizi sesiunile deschise în foldere din `C:\founderos`, apoi închizi aplicația de tot: clic dreapta pe semnul ei de lângă ceasul Windows, „Quit”.

2. **Muți instalarea veche.** În Explorer, la `C:`, clic dreapta pe folderul `founderos`, „Redenumire”, scrii `founderos-vechi` și apeși Enter.
   - Dacă Windows spune că folderul e folosit de alt program: repornești calculatorul și redenumești înainte să deschizi altceva.

3. **Ștergi programarea veche a ceasului.** Deschizi aplicația Claude, la „Scheduled” găsești sarcina `ceas-rutine-founderos` și o ștergi. Altfel ceasul ar apărea programat fără să-l fi programat tu acum. Celelalte sarcini de acolo nu se ating.

4. **Dezlegi conectorii din contul Claude.** În aplicația Claude: numele tău din colțul de jos, „Settings”, „Connectors”. La Gmail, Google Calendar și Google Drive apeși pe rând meniul din dreapta și „Disconnect”. La sfârșit niciunul dintre cele trei nu mai apare ca legat.
   - Cât sunt dezlegați, lipsesc din toate sesiunile contului.
   - WhatsApp nu e aici: se leagă separat, la pasul 11.
   - Dacă meniurile se numesc altfel decât scrie aici, notează cum se numesc.

5. **Deschizi PowerShell.** Apeși tasta Windows, scrii `PowerShell` și apeși Enter. Toate comenzile de mai jos se scriu acolo, câte una, urmate de Enter.

6. **Aduci programul.** Scrii:

   ```
   git clone https://github.com/liviu1972-ctrl/founderos-v2.git C:\founderos\program
   ```

   Vezi `Cloning into 'C:\founderos\program'...` și, după câteva secunde, din nou rândul `PS …>`.
   - Dacă se deschide o fereastră de la GitHub: intri cu contul GitHub și apeși „Authorize”.
   - „destination path already exists”: pasul 2 n-a mutat folderul vechi; te întorci la el.

7. **Rulezi comanda de instalare.** Pui numele tău întreg, adresa ta de Google și numele asistentului personal:

   ```
   node C:\founderos\program\instaleaza.js --nume "<Numele tău>" --email <adresa ta de Google> --asistent "<Personaj>"
   ```

   Comanda verifică Node, Git și comanda Claude Code, face locul personal în `C:\founderos\personal`, cu asistentul personal numit, pune ceasul pe acest calculator și arată lista nivelului 1: rândurile cu `[x]` sunt făcute, cele cu `[ ]` rămân. Ultimul paragraf, „Ce faci acum”, e primul pas rămas, scris întreg.
   - Rândul „Locul personal deschis în aplicația Claude” poate apărea bifat din prima: aplicația ține minte sesiunile instalării vechi.
   - Dacă scrie ce lipsește, faci ce scrie acolo și rulezi din nou comanda. Rulată a doua oară, nu strică nimic: sare peste ce e făcut.

8. **Deschizi locul personal.** În aplicația Claude, fila Code, faci un „environment” nou cu folderul `C:\founderos\personal` (chiar el, nu `C:\founderos`), în modul „Auto”, și scrii propoziția de pe ecran, de la „Ce faci acum”, cu numele asistentului tău:

   ```
   <Personaj>, hai să facem onboardingul
   ```

9. **Mergi după asistent.** El citește lista și te duce prin ce a rămas: emailul, calendarul și Drive legate la loc, ceasul programat în aplicație, onboardingul, prima rutină. La fiecare pas îți spune ce ai de făcut; când nu e limpede, îl întrebi pe el, nu ghidul. Un conector abia legat se vede într-o sesiune nouă: când ți-o cere, deschizi una și îi scrii din nou. La începutul onboardingului, asistentul deschide în dreapta chatului panoul „Ce a învățat despre tine” (dacă nu se deschide singur: `http://127.0.0.1:3230/#/despre-tine`): nu scrii nimic în el, se umple din ce citește asistentul personal și din ce îi confirmi în chat. Când ajunge la WhatsApp, faci pasul 11 și te întorci la el: WhatsApp se leagă înainte de citirea emailurilor.

10. **Vezi lista oricând.** În PowerShell:

    ```
    node C:\founderos\program\instaleaza.js stare
    ```

    Aceeași listă o vezi pe Pagina omului, la placa „Instalarea”.

11. **Legi WhatsApp.** Asistentul personal îți va citi mesajele. În PowerShell:

    ```
    node C:\founderos\program\conector.js instaleaza whatsapp --loc C:\founderos\personal
    ```

    Conectorul vine cu programul. Comanda instalează biblioteca lui (un minut, cu internet) și îl înregistrează în aplicația Claude. Apoi scrii:

    ```
    node C:\founderos\personal\conectori\whatsapp\server\whatsapp.js asociaza
    ```

    Se deschide o fereastră Chrome cu un cod QR. Îl scanezi cu telefonul, din WhatsApp, la „Dispozitive asociate”, „Asociază un dispozitiv”, aștepți să apară în fereastră lista conversațiilor și închizi fereastra. PowerShell scrie „Asociat”, apoi mersul sincronizării (câteva minute, cu telefonul pornit) și „Gata”. La sfârșit închizi aplicația Claude, o deschizi din nou și îi scrii asistentului personal să încerce să citească un grup.

12. **A doua zi dimineață** deschizi aplicația Claude: ceasul de pe calculator merge doar cât e deschisă (cu calculatorul închis: [ceasul în cloud](../ceasul-in-cloud.md), după instalare). După prima rulare a rutinei alese, ultimul rând din listă primește `[x]` și nivelul e complet: toate rândurile fără „dacă vrei” sunt bifate.

Pe parcurs notezi numărul pasului și ce ai văzut pe ecran oriunde ceva nu e limpede sau nu merge.

`C:\founderos-vechi` rămâne pe disc cât vrei; nimic din programul nou nu se uită în el.

## Probat

Nu încă pe un calculator gol (proba 3 din §22: „trecut de Liviu”). Comanda și verificarea sunt probate în teste, într-o rădăcină temporară (raportul 43a).

