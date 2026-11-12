---
id: founderos-om-nou
date: 2026-11-12
status: working
scope: os/founderos
---

# Primirea unui om nou

Ghidul pentru omul care începe founderOS de la zero, fără nimic din v1 (scenariul S37 din [specificație](specificatie.md), §17). Pașii sunt pentru Windows, în PowerShell. Unde scrie `<id>`, pui id-ul tău: litere mici, cifre și cratimă (`ana`); unde scrie `<Numele>`, numele tău întreg.

## Ce instalezi, în ordine

1. **Git**, de la git-scm.com, cu opțiunile implicite.
2. **Node.js**, versiunea 22 sau mai nouă, de la nodejs.org.
3. **Aplicația Claude**, de la claude.ai/download, cu contul tău; folosești fila Code.
4. **Identitatea Git**, o dată, în PowerShell:

   ```
   git config --global user.name "<Numele>"
   git config --global user.email "<adresa ta>"
   ```

5. **Programul**:

   ```
   git clone <adresa repo-ului founderOS> C:\founderos\program
   ```

## Locul tău personal

6. **Îl face programul**, cu asistentul tău în el. `--asistent` e numele cu care îl chemi (îl poți schimba la onboarding):

   ```
   node C:\founderos\program\loc-nou.js C:\founderos\personal --fel personal --nume "<Numele>" --om <id> --nume-om "<Numele>" --asistent "Ada"
   ```

   Ar trebui să scrie „Locul e gata”. Locul are asistentul pornit, cu onboardingul de făcut, profilul tău gol (`cunoastere\profil\`) și drepturile prudente: asistentul nu trimite, nu partajează și nu șterge nimic în numele tău.

7. **Sursa de emailuri**, ca asistentul să te cunoască din ce ai scris. Una din două:
   - conectorul de email al contului tău (în aplicație, la conectori, Gmail);
   - un folder cu emailuri exportate, ca fișiere `.eml` (în Gmail: deschizi emailul, ⋮, „Descarcă mesajul”; în Outlook le tragi dintr-un dosar într-un folder). Pune în el cel puțin 20 de răspunsuri ale tale, cu mesajele la care ai răspuns, de exemplu în `C:\founderos\arhiva\emailuri`.

## Onboardingul, cu asistentul

8. **Deschizi locul personal** în aplicație: fila Code, folderul `C:\founderos\personal`, modul „Auto”.
9. **Scrii**: „Ada, hai să facem onboardingul”. Asistentul îți pune întâi întrebările despre surse (adresele tale, unde sunt emailurile, ce nu se citește), apoi le citește singur.
10. **Reprizele**: 10–15 minute fiecare, când ai timp („Ada, o repriză”). Îți arată ce a înțeles despre tine, iar tu răspunzi cu ✅, ✏️ și corectura, ❌, sau „nu știu”. Poți cere oricând altceva; onboardingul nu blochează nimic.
11. **Testul vocii**: zece emailuri, cinci ale tale, îndreptate la ortografie, și cinci scrise de asistent după vocea ta. Le dai stele, apoi afli care cui era și spui ce l-a dat de gol. Rezultatul ajunge în `cunoastere\profil\voce.md` și merge cu tine în orice organizație.
12. **Primul câștig**: asistentul îți propune 2–3 lucruri mici din ce a citit și face unul pe loc. Când minimul e gata, onboardingul e încheiat.

## Intrarea într-o organizație

13. **Adminul organizației** te pune în `membri.yaml` și îți dă adresa repo-ului ei.
14. **O aduci pe calculator**:

    ```
    git clone <adresa repo-ului organizației> C:\founderos\organizatii\<id-ul organizației>
    ```

15. **O deschizi în aplicație**, ca la pasul 8. Asistentul vine cu tine, chemat pe nume; un email cerut acolo e scris în vocea ta.

## Opțional

16. **Copia locului personal pe GitHub**: un repo privat gol, apoi, în `C:\founderos\personal`: `git remote add origin <adresa>` și `git push -u origin main`.

## Probat

12 nov. 2026, pașii 6–15 pe un om inventat, într-o rădăcină separată (`C:\founderos-proba-om\`), cu 34 de emailuri inventate puse într-un folder, în sesiuni fără om (raportul 10); pasul 14 cu o clonă dintr-un depozit local, nu de pe GitHub. 13 nov. 2026, a doua oară, pașii 5–15 pe Teodora Lungu, în `C:\founderos-b` (al doilea „calculator”), cu 51 de emailuri inventate și organizația clonată din GitHub-ul simulat (raportul 20). Neprobați: pașii 1–4 pe un calculator gol, pasul 16 și conectorul de email ca sursă.
