---
id: founderos-instalare
date: 2026-11-12
status: working
scope: os/founderos
---

# Instalarea founderOS la o organizație nouă

Ghidul pentru adminul care face o organizație nouă (scenariul S18 din [specificație](specificatie.md), §17). Pașii sunt pentru Windows, în PowerShell. Unde scrie `<id>`, pui id-ul organizației: litere mici, cifre și cratimă (`atelier-nord`).

## Ce trebuie să existe înainte

Pe calculatorul adminului:

1. Git, Node.js (versiunea 22 sau mai nouă) și aplicația Claude, cu fila Code.
2. Programul, în `C:\founderos\program`, ca clonă a repo-ului founderOS. Dacă lipsește: `git clone <adresa repo-ului founderOS> C:\founderos\program`.
3. Locul personal al omului, în `C:\founderos\personal`, cu `drepturi.yaml`. Dacă lipsește, îl faci la fel ca o organizație, cu `--fel personal` (pasul 1 de mai jos, cu calea `C:\founderos\personal`). Copia lui pe GitHub e un pas al instalării omului, dus de asistent în onboarding ([om-nou.md](om-nou.md), pasul 18; [memoria-agentilor.md](memoria-agentilor.md) §10).
4. Identitatea Git a omului (`git config --global user.name` și `user.email`), ca primul commit să meargă.

## Pașii

1. **Faci locul.** Rulezi:

   ```
   node C:\founderos\program\loc-nou.js C:\founderos\organizatii\<id> --nume "<Numele organizației>" --fel organizatie --om <id-ul tău> --nume-om <Numele tău>
   ```

   Ar trebui să scrie „Locul e gata”. Locul are cele patru macroprocese, cele două sisteme goale, un repo Git cu primul commit și pe tine în `membri.yaml`, ca admin.

2. **Verifici `loc.yaml`.** `admin_agenti` e omul pe al cărui cont ține ceasul organizației („contul comun”), dacă organizația nu are un cont al ei (`cont_agenti`, „contul organizației”); ce cere calculatorul rulează pe calculatorul lui în amândouă (§8); implicit ești tu. `limba` e limba textelor (`ro`).

3. **Adaugi oamenii**, dacă sunt mai mulți, în `membri.yaml`: `id`, `nume`, `nivel` (`admin`, `standard` sau `citire`).

4. **Deschizi locul în aplicație.** În aplicația Claude, fila Code, alegi folderul `C:\founderos\organizatii\<id>`, modul „Auto”. La prima sesiune programul face hărțile și regulile locului. Întrebi, ca probă: „Ce e locul acesta și ce roluri are?”. Răspunsul trebuie să spună că locul e nou, fără roluri, procese sau proiecte.

5. **Lucrezi cu taskuri.** Nimic nu trebuie definit înainte: ceri „fă-mi un task: …” și sesiunea îl scrie în `taskuri/`. Asistentul tău personal vine cu tine, chemat pe nume.

6. **Adaugi rolurile**, când ai nevoie de ele:
   - un rol prefabricat, dintr-un pachet: `node C:\founderos\program\rol-din-pachet.js <folderul pachetului> C:\founderos\organizatii\<id> --titular <id om>`, cu `--personaj "<nume>"` dacă vrei alt nume decât cel cu care vine (tot așa îl schimbi și mai târziu, fără să editezi fișa). Vine pregătit, nepornit; îl pornești cerând în sesiune „pornește rolul …”, apoi faci onboardingul lui;
   - un rol al tău: îi ceri sesiunii „fă un rol pentru …”, cu personajul, titularul și mandatul. Fișa e în `roluri/<id>/fisa.md` (forma e în §7).

7. **Adaugi procesele și proiectele**, când vrei: un proces îl descrii sesiunii („procesul de ofertare are trei activități: …”), un proiect îl ceri („vreau să implementăm un CRM”). La sfârșit, `node C:\founderos\program\model.js verifica` trebuie să spună „Nicio problemă.”

8. **Lucrul autonom.** Un proces cu declanșator pe timp sau pe email îl rulează ceasul adminului asistenților, care trece singur prin toate locurile lui; nu e nimic de făcut pentru organizația nouă. Dacă ceasul nu e încă pornit pe calculatorul acela, pașii sunt în [om-nou.md](om-nou.md), pasul 17. Ca procesele organizației să pornească și cu calculatorul închis, după pasul 9 administratorul agenților îi cere asistentului personal ceasul în cloud pentru organizație, în contul comun sau în contul organizației: [ceasul-in-cloud.md](ceasul-in-cloud.md).

9. **Repo-ul pe GitHub** (când vrei copia și lucrul cu alți oameni): faci un repo privat gol, apoi rulezi `node C:\founderos\program\instaleaza.js organizatie copie <adresa> --loc <id>` (pașii întregi, cu ce se vede pe ecran: [nivelul-2.md](niveluri/nivelul-2.md), pașii 4–6). De atunci, sincronizarea merge singură, la pornirea și la sfârșitul fiecărei sesiuni. Până atunci, memoria organizației și a asistenților ei stă doar pe acest calculator, iar sesiunea o spune o dată pe zi, într-un rând (23 nov.; [memoria-agentilor.md](memoria-agentilor.md) §10).

   Un coleg își aduce locul pe calculatorul lui: îi dai acces la repo, apoi el rulează `node C:\founderos\program\instaleaza.js intra <adresa>`. Comanda aduce organizația în `C:\founderos\organizatii\<id>` și îi spune dacă e în `membri.yaml` și dacă numele lui din Git se potrivește cu cel de acolo, fiecare cu ce face când nu merge. Pașii colegului: [nivelul-2.md](niveluri/nivelul-2.md), pașii 8–12. Restul vine la prima sesiune, ca la tine.

## Probat

12 nov. 2026, pașii 1–7 pe „Atelierul Nord”, pe calculatorul lui Liviu, în sesiuni fără om (S18, cu S1, S2, S27 și S32). Pasul 9, cu un al doilea om, pe un repo gol local în locul GitHub-ului: 12 nov. 2026, „Atelierul Comun (probă)” (proba 11). Neprobat încă: pasul 9 pe GitHub-ul adevărat (contul și accesul colegului) și secțiunea „Ce trebuie să existe înainte” pe un calculator gol.

## Ce nu face ghidul

- Nu instalează un om nou pe calculatorul lui (stratul omului, onboardingul): asta e „primirea unui om nou”, separat.
- Nu aduce nimic din v1: o organizație care vine din v1 trece cu `migreaza.js`.

## Probe

Probele pe fictiv (organizații și oameni inventați, sesiuni fără om) nu ating conturile omului de la calculator:

- Sesiunile de probă pornesc cu `ENABLE_CLAUDEAI_MCP_SERVERS=false`: conectorii contului (Gmail, Calendar, Drive) nu se încarcă, cei proprii rămân.
- O capacitate cerută de un pachet (calendar, email) se dă printr-un conector propriu simulat (server local, cu date inventate), instalat doar în rădăcina probei.
- Un al doilea loc personal pe același calculator rulează cu `FOUNDEROS_CLAUDE_HOME` separat; altfel programul refuză să-i scrie asistenții (§7).
- `~/.claude.json` (conectorii contului și cei adăugați cu `claude mcp add`) e unul pe calculator, comun tuturor rădăcinilor de probă: al doilea „om” vede ca „conectate” Gmailul și WhatsApp-ul omului de la calculator, iar un conector simulat scos după probă lipsește și din locurile lui (raportul 20). E o limită a probei, nu a programului: pe calculatorul altui om, fișierul e al lui.
