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

Pentru o probă fără un calculator gol, pe un calculator care are deja founderOS:

1. Faci un utilizator nou de Windows: Setări, Conturi, „Alți utilizatori”, „Adăugați un cont”, apoi varianta fără cont Microsoft. Te deconectezi și intri cu el.
2. Git și Node sunt deja pe calculator, pentru toți utilizatorii: în PowerShell, `git --version` și `node --version` trebuie să răspundă. Dacă nu răspund, le instalezi ca la pașii 2 și 3.
3. Aplicația Claude o instalezi și intri în ea cu contul de probă (pasul 4), apoi comanda Claude Code (pasul 5): amândouă se instalează pe utilizator, deci cel nou nu le are.
4. Programul îl aduci în altă rădăcină, ca să nu se amestece cu `C:\founderos` al celuilalt utilizator:

   ```
   git clone <adresa repo-ului founderOS> C:\founderos-ana\program
   node C:\founderos-ana\program\instaleaza.js --nume "<Numele>" --email <adresa> --asistent "<Personaj>"
   ```

   Rădăcina e folderul în care stă `program`, deci locul personal iese în `C:\founderos-ana\personal`. Restul, ca mai sus, cu `C:\founderos-ana` în loc de `C:\founderos`.
5. Ceasul: fiecare utilizator are ceasul lui, cu aplicația lui deschisă. Pentru probă, ceasul celuilalt utilizator nu se atinge.

## Probat

Nu încă pe un calculator gol (proba 3 din §22: „trecut de Liviu”). Comanda și verificarea sunt probate în teste, într-o rădăcină temporară (raportul 43a).
