---
id: founderos-nivelul-1
date: 2026-11-19
status: working
scope: os/founderos
---

# Nivelul 1, Asistentul: ghidul adminului

Pașii de la un Windows fără nimic până la comanda de instalare (§22 din [specificație](../specificatie.md)). După comandă conduce programul: îți spune ce a făcut și ce urmează, iar asistentul omului îl duce pe om prin restul. Ghidul e pentru tine, adminul; clientul a primit înainte [pagina lui](nivelul-1-inainte.md).

Înainte de vizită: ai dat acces de citire la repo-ul programului contului GitHub al clientului (GitHub, repo-ul programului, Settings, Collaborators, „Add people”, numele lui de utilizator), iar el a acceptat invitația.

Tot înainte de vizită: ai aflat că emailul și calendarul omului sunt la Google (Gmail sau Google Workspace). Asistentul citește deocamdată doar Gmail, Google Calendar și Google Drive; cu Outlook sau Microsoft 365, nivelul 1 nu se poate instala încă.

În ghid, `<Numele>` e numele întreg al omului (Ilinca Marin), `<adresa>` emailul lui, `<Personaj>` numele asistentului (Ada), `<rădăcina>` e `C:\founderos`.

## Pașii

1. **Deschizi PowerShell.** Apeși tasta Windows, scrii `PowerShell` și apeși Enter. Se deschide o fereastră albastră sau neagră, cu un rând care începe cu `PS C:\Users\...>`. Toate comenzile de mai jos se scriu acolo, câte una, urmate de Enter.

2. **Instalezi Git.** Din browser, git-scm.com, „Download for Windows”, apoi rulezi fișierul descărcat și apeși „Next” la fiecare pas, cu opțiunile implicite, apoi „Install” și „Finish”.
   - Închizi PowerShell și îl deschizi din nou (pasul 1), apoi scrii `git --version`. Vezi `git version 2.…`.
   - Dacă scrie că `git` nu e recunoscut: repornești calculatorul și încerci din nou; dacă tot nu, reinstalezi Git.

3. **Instalezi Node.js.** Din browser, nodejs.org, butonul cu „LTS”, apoi rulezi fișierul descărcat, cu opțiunile implicite.
   - În PowerShell nou: `node --version`. Vezi `v22.…` sau un număr mai mare.
   - Dacă vezi un număr mai mic de 22, dezinstalezi Node (Setări, Aplicații) și îl instalezi din nou de pe nodejs.org.

4. **Instalezi aplicația Claude.** Din browser, claude.ai/download, varianta pentru Windows; o rulezi. Omul intră în aplicație cu contul lui Claude (adresa și parola le scrie el). Sus în aplicație vezi filele, printre ele „Code”.
   - Dacă nu vezi „Code”: contul nu are abonamentul potrivit; omul verifică pe claude.ai, la setări, planul contului.

5. **Instalezi comanda Claude Code.** Cu ea pornesc agenții când lucrează singuri; aplicația de la pasul 4 nu o aduce neapărat. În PowerShell:

   ```
   irm https://claude.ai/install.ps1 | iex
   ```

   - Închizi PowerShell și îl deschizi din nou, apoi scrii `claude --version`. Vezi un număr de versiune.
   - Dacă `claude --version` răspundea deja înainte de instalare, sari peste pas.
   - La prima pornire, comanda poate cere intrarea în cont: scrii `claude`, omul intră cu același cont Claude ca în aplicație, apoi închizi cu `/exit`.

6. **Aduci programul.** În PowerShell:

   ```
   git clone <adresa repo-ului founderOS> C:\founderos\program
   ```

   Prima dată se deschide o fereastră de la GitHub: omul intră cu contul lui GitHub și apasă „Authorize”. Apoi vezi `Cloning into 'C:\founderos\program'...` și, după câteva secunde, din nou rândul `PS …>`.
   - „Repository not found” sau „Permission denied”: contul GitHub al omului nu are încă acces. Verifici că a acceptat invitația (emailul de la GitHub) și că ai dat acces exact numelui lui de utilizator, apoi rulezi din nou comanda.
   - „destination path already exists”: programul e deja acolo; treci la pasul 7.

7. **Rulezi comanda de instalare:**

   ```
   node C:\founderos\program\instaleaza.js --nume "<Numele>" --email <adresa> --asistent "<Personaj>"
   ```

   Comanda verifică Node și Git, pune identitatea Git dacă lipsește, face locul personal în `C:\founderos\personal`, cu asistentul numit, pune ceasul pe acest calculator și arată lista nivelului 1: rândurile cu `[x]` sunt făcute, cele cu `[ ]` rămân. Ultimul paragraf, „Ce faci acum”, e primul pas rămas, scris întreg.
   - Id-ul omului se scoate din prenume (Ilinca → `ilinca`). Dacă vrei altul: adaugi `--om <id>`.
   - Dacă scrie ce lipsește (Node prea vechi, Git negăsit), faci ce scrie acolo și rulezi din nou comanda. Rulată a doua oară, nu strică nimic: sare peste ce e făcut.
   - Dacă scrie că folderul „există și nu e gol”: în `C:\founderos\personal` e altceva decât un loc founderOS. Îl muți în altă parte și rulezi din nou.

8. **Faci ce scrie la „Ce faci acum”.** De regulă: în aplicația Claude, fila Code, alegi folderul `C:\founderos\personal`, modul „Auto”, și scrii „<Personaj>, hai să facem onboardingul”.

## De aici conduce programul

Asistentul citește singur lista (`instaleaza.js stare`) și îl duce pe om prin ce a rămas: emailul și calendarul legate, ceasul programat în aplicație, onboardingul, alegerea a ce face singur. Tu rămâi doar pentru WhatsApp, dacă omul îl vrea:

```
node C:\founderos\program\conector.js instaleaza whatsapp --loc C:\founderos\personal
```

Omul scanează codul QR cu telefonul, din WhatsApp, la „Dispozitive asociate”. Lista o vezi oricând cu `node C:\founderos\program\instaleaza.js stare`. Nivelul e complet când toate rândurile fără „dacă vrei” au `[x]`; cel din urmă se bifează a doua zi dimineață, după prima rulare a procesului ales.

## Proba pe un al doilea utilizator al aceluiași calculator

Pentru o probă fără un calculator gol, pe un calculator care are deja founderOS. Partea aceasta se citește singură, de la primul pas la ultimul: nu trimite la pașii de mai sus. Programul se pune în `C:\founderos-ana`, ca să nu se amestece cu `C:\founderos` al celuilalt utilizator.

Proba se face cu contul tău Claude, fără un al doilea abonament. Conectorii țin de cont, nu de calculator, așa că la pasul 9 îi dezlegi pe toți și îi legi la loc cu asistentul, cum s-ar lega la un client. Asistentul îți va citi emailul și calendarul adevărate; ce notează rămâne în `C:\founderos-ana`, pe care îl ștergi la sfârșit.

Ai la îndemână: contul tău Claude, contul GitHub care are acces la repo-ul programului și contul Google cu emailul și calendarul.

1. **Faci un utilizator nou de Windows.** Setări, Conturi, „Alți utilizatori”, „Adăugați un cont”, „Nu am informațiile de conectare ale acestei persoane”, „Adăugați un utilizator fără cont Microsoft”. Îi dai un nume (`ana`) și o parolă. Apoi: meniul Start, poza contului, „Deconectare”, și intri cu utilizatorul nou. Prima intrare durează un minut-două.

2. **Deschizi PowerShell.** Apeși tasta Windows, scrii `PowerShell` și apeși Enter. Se deschide o fereastră cu un rând care începe cu `PS C:\Users\ana>`. Toate comenzile de mai jos se scriu acolo, câte una, urmate de Enter.

3. **Verifici Git.** Scrii:

   ```
   git --version
   ```

   Vezi `git version 2.…`: Git e pe calculator pentru toți utilizatorii.
   - Dacă scrie că `git` nu e recunoscut: din browser, git-scm.com, „Download for Windows”, rulezi fișierul descărcat, „Next” la fiecare pas, cu opțiunile implicite, apoi „Install” și „Finish”. Închizi PowerShell, îl deschizi din nou și repeți comanda.

4. **Verifici Node.js.** Scrii:

   ```
   node --version
   ```

   Vezi `v22.…` sau un număr mai mare.
   - Dacă nu e recunoscut sau numărul e mai mic de 22: din browser, nodejs.org, butonul cu „LTS”, rulezi fișierul descărcat, cu opțiunile implicite. Închizi PowerShell, îl deschizi din nou și repeți comanda.

5. **Instalezi aplicația Claude.** Se instalează pe utilizator, deci cel nou nu o are. Din browser, claude.ai/download, varianta pentru Windows; o rulezi. Intri în aplicație cu contul Claude. Sus în aplicație vezi filele, printre ele „Code”.
   - Dacă nu vezi „Code”: contul nu are abonamentul potrivit; verifici pe claude.ai, la setări, planul contului.

6. **Instalezi comanda Claude Code.** Cu ea pornesc agenții când lucrează singuri; și ea se instalează pe utilizator. Întâi verifici dacă a adus-o aplicația:

   ```
   claude --version
   ```

   - Dacă vezi un număr de versiune, treci la pasul 7.
   - Dacă scrie că `claude` nu e recunoscut, scrii:

     ```
     irm https://claude.ai/install.ps1 | iex
     ```

     Închizi PowerShell, îl deschizi din nou și scrii iar `claude --version`. Vezi un număr de versiune.
   - Apoi scrii `claude`. Dacă cere intrarea în cont, intri cu același cont Claude ca în aplicație. Închizi cu `/exit`.

7. **Aduci programul.** Scrii:

   ```
   git clone https://github.com/liviu1972-ctrl/founderos-v2.git C:\founderos-ana\program
   ```

   Se deschide o fereastră de la GitHub: intri cu contul GitHub și apeși „Authorize”. Apoi vezi `Cloning into 'C:\founderos-ana\program'...` și, după câteva secunde, din nou rândul `PS …>`.
   - „Repository not found” sau „Permission denied”: contul GitHub cu care ai intrat nu are acces la repo. Intri cu cel care are și rulezi din nou comanda.
   - „destination path already exists”: programul e deja acolo; treci la pasul 8.

8. **Rulezi comanda de instalare.** Pui numele omului de probă, adresa ta de Google și numele asistentului:

   ```
   node C:\founderos-ana\program\instaleaza.js --nume "Ana Pop" --email <adresa ta de Google> --asistent "Ada"
   ```

   Comanda verifică Node, Git și comanda Claude Code, pune identitatea Git, face locul personal în `C:\founderos-ana\personal`, cu asistentul Ada, pune ceasul pentru acest utilizator și arată lista nivelului 1: rândurile cu `[x]` sunt făcute, cele cu `[ ]` rămân. Ultimul paragraf, „Ce faci acum”, e primul pas rămas, scris întreg.
   - Dacă scrie ce lipsește, faci ce scrie acolo și rulezi din nou comanda. Rulată a doua oară, nu strică nimic: sare peste ce e făcut.
   - Dacă scrie că folderul „există și nu e gol”: în `C:\founderos-ana\personal` e altceva decât un loc founderOS. Îl muți în altă parte și rulezi din nou.

9. **Dezlegi conectorii din contul Claude.** În aplicația Claude: numele tău din colțul de jos, „Settings”, „Connectors”. La Gmail, Google Calendar și Google Drive apeși pe rând meniul din dreapta și „Disconnect”. La sfârșit niciunul dintre cele trei nu mai apare ca legat.
   - Cât sunt dezlegați, lipsesc din toate sesiunile contului, și la celălalt utilizator de Windows.
   - WhatsApp nu e aici: se leagă pe fiecare loc în parte, deci locul de probă nu îl are.
   - Dacă meniurile se numesc altfel decât scrie aici, notează cum se numesc.

10. **Deschizi locul personal.** În aplicația Claude, fila Code, alegi folderul `C:\founderos-ana\personal`, modul „Auto”, și scrii:

    ```
    Ada, hai să facem onboardingul
    ```

11. **Mergi după Ada.** Ea citește lista și te duce prin ce a rămas: emailul, calendarul și Drive legate la loc, ceasul programat în aplicație, onboardingul, alegerea a ce face singură. La fiecare pas îți spune ce ai de făcut; când nu e limpede, o întrebi pe ea, nu ghidul. Un conector abia legat se vede într-o sesiune nouă: când Ada ți-o cere, deschizi una și îi scrii din nou.

12. **Vezi lista oricând.** În PowerShell:

    ```
    node C:\founderos-ana\program\instaleaza.js stare
    ```

    Aceeași listă o vezi pe Pagina omului, la placa „Instalarea”.

13. **Legi WhatsApp.** Se leagă numărul tău, deci asistentul îi va citi mesajele. În PowerShell:

    ```
    node C:\founderos-ana\program\conector.js instaleaza whatsapp --loc C:\founderos-ana\personal
    ```

    Scanezi codul QR cu telefonul, din WhatsApp, la „Dispozitive asociate”.

14. **A doua zi dimineață** intri iar cu utilizatorul de probă și deschizi aplicația Claude: ceasul merge doar cât e deschisă. După prima rulare a procesului ales, ultimul rând din listă primește `[x]` și nivelul e complet: toate rândurile fără „dacă vrei” sunt bifate.

Ceasul celuilalt utilizator nu se atinge: fiecare îl are pe al lui, cu aplicația lui deschisă.

Pe parcurs notezi numărul pasului și ce ai văzut pe ecran oriunde ceva nu e limpede sau nu merge.

Când proba s-a încheiat, conectorii rămân legați la contul tău, cum i-a legat proba; utilizatorul de probă se șterge din Setări, Conturi, „Alți utilizatori”, iar folderul `C:\founderos-ana`, din Explorer.

## Probat

Nu încă pe un calculator gol (proba 3 din §22: „trecut de Liviu”). Comanda și verificarea sunt probate în teste, într-o rădăcină temporară (raportul 43a).
