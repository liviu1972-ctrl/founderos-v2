---
id: founderos-om-nou
date: 2026-11-12
status: working
scope: os/founderos
---

# Primirea unui om nou

Ghidul pentru omul care intră într-o organizație founderOS (scenariul S37 din [specificație](specificatie.md), §17). Pașii sunt pentru Windows, în PowerShell. Unde scrie `<id>`, pui id-ul tău: litere mici, cifre și cratimă (`ana`); unde scrie `<Numele>`, numele tău întreg.

## Pașii 1–12: nivelul 1

Programul, locul personal cu asistentul personal și onboardingul se fac după [ghidul nivelului 1](niveluri/nivelul-1.md): adminul îl urmează până la comanda de instalare (`instaleaza.js`), apoi conduce programul, iar asistentul personal te duce prin restul (conectorii, ceasul, reprizele onboardingului, testul vocii, primul câștig, copia pe GitHub a locului personal, pasul 18).

Sursa de emailuri pentru onboarding, ca asistentul personal să te cunoască din ce ai scris: conectorul de email al contului tău sau un folder cu emailuri exportate, ca fișiere `.eml` (în Gmail: deschizi emailul, ⋮, „Descarcă mesajul”; în Outlook le tragi dintr-un dosar într-un folder), cu cel puțin 20 de răspunsuri ale tale și mesajele la care ai răspuns. Asistentul personal te întreabă de ea la început.

## Intrarea într-o organizație

13. **Adminul organizației** te pune în `membri.yaml` și îți dă adresa repo-ului ei.
14. **O aduci pe calculator**:

    ```
    git clone <adresa repo-ului organizației> C:\founderos\organizatii\<id-ul organizației>
    ```

15. **O deschizi în aplicație**, ca locul personal: fila Code, folderul organizației, modul „Auto”. Asistentul personal vine cu tine, chemat pe nume; un email cerut acolo e scris în vocea ta.
16. **Locul pachetelor**, dacă organizația are roluri din pachete (în `roluri\<id>\pachet.json` scrie `"sursa": "../pachete/…"`). Fără el, rolurile acelea nu se aduc la zi pe calculatorul tău. Adresa ți-o dă adminul:

    ```
    git clone <adresa repo-ului pachetelor> C:\founderos\organizatii\pachete
    ```

    La pornirea următoarei sesiuni în organizație, rolurile se aduc singure la versiunea publicată.
17. **Ceasul pe calculatorul tău**: pentru rutinele tale și, dacă ești gazda unui asistent, pentru pașii lui care cer calculator. Fără ceas, `ceas.js scadente` spune „niciun calculator ales”:
    1. Deschide PowerShell și rulează: `node C:\founderos\program\ceas.js ceas --aici --loc C:\founderos\personal`. Ar trebui să spună că ceasul e pe acest calculator.
    2. Rulează: `node C:\founderos\program\ceas.js ceas --programare --loc C:\founderos\personal`. Selectează textul afișat și copiază-l (nu cu `Set-Clipboard`, care strică diacriticele).
    3. În aplicația Claude, în bara laterală, la „Scheduled”, fă o programare nouă: numele „Ceasul founderOS (<Numele>)”, folderul `C:\founderos\personal`, modul „Auto”, la fiecare oră; lipește textul copiat. Primul rând trebuie să fie „Ești ceasul founderOS.”
    4. Salvează și apasă „Run now”. Ar trebui să scrie ce a rulat sau „Nimic de rulat: …”.

    Ceasul acesta merge doar cât aplicația e deschisă. Dacă vrei ca procesele să pornească și cu calculatorul închis, după ce locul are copia pe GitHub (pasul 18) îi spui asistentului personal „Pornește ceasul în cloud pentru locul meu personal” (sau pentru organizație, dacă ești administratorul agenților ei); ce trebuie înainte și ce se schimbă: [ceasul-in-cloud.md](ceasul-in-cloud.md). Ceasul de pe calculator rămâne pentru ce cere calculatorul.

## Copia locului personal

18. **Copia locului personal pe GitHub**, pas al instalării, dus de asistent (23 nov.; [memoria-agentilor.md](memoria-agentilor.md) §10). Fără ea, memoria ta și a asistentului personal stă doar pe acest calculator; până e făcută, sesiunea îți spune asta o dată pe zi, într-un rând. Asistentul personal ți-o propune în onboarding; o poți amâna, nivelul 1 nu așteaptă după ea. Pașii tăi, câte unul: intri pe github.com cu contul tău (sau îți faci unul); faci un depozit nou, privat și gol (fără README), de pildă `founderos-personal`; îi dai asistentului personal adresa lui; te conectezi în fereastra GitHub, dacă apare. Legarea o face asistentul personal, în `C:\founderos\personal`: `git remote add origin <adresa>` și `git push -u origin main`. Dacă amâni, ți-o propune din nou la repriza următoare.

## Probat

12 nov. 2026, pașii 6–15 pe un om inventat, într-o rădăcină separată (`C:\founderos-proba-om\`), cu 34 de emailuri inventate puse într-un folder, în sesiuni fără om (raportul 10); pasul 14 cu o clonă dintr-un depozit local, nu de pe GitHub. 13 nov. 2026, a doua oară, pașii 5–15 pe Teodora Lungu, în `C:\founderos-b` (al doilea „calculator”), cu 51 de emailuri inventate și organizația clonată din GitHub-ul simulat (raportul 20). Neprobați: pașii 1–4 pe un calculator gol, pasul 18 și conectorul de email ca sursă. Pașii 16–17, adăugați după proba 20, urmați pe viu pe Teodora, în `C:\founderos-b` (raportul 22).
