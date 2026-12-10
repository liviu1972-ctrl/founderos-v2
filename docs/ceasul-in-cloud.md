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
| Pagina dimineții și a serii (email, calendar; WhatsApp și Gmail-ul secundar doar „dacă le are”) | În cloud, fără WhatsApp și fără Gmail-ul secundar |
| Somnul, raportul lunar, verificarea de securitate | În cloud |
| Urmărirea unei pagini de pe internet | În cloud |
| O activitate care cere WhatsApp (de pildă rezumatul unui grup) | Pe calculator; în aplicație, „așteaptă calculatorul”, apoi rulează o dată, la prima bătaie de acolo |
| Ușa Slack, aplicația founderOS, arhiva conversațiilor | Pe calculator, ca înainte |

- **Rezultatul.** Din cloud, rezultatul unei rulări ajunge la om pe email și pe placa asistentului. Pe Slack și pe WhatsApp pleacă doar ce rulează pe calculator; nu se trimite nimic mai târziu.
- **WhatsApp și Gmail-ul secundar** rămân pe calculator. `ceas.js cloud` spune dinainte care activități vor rula în cloud fără ele.
- **Programarea de pe calculator rămâne**: ia ce cere calculatorul și locurile fără cloud.

## Cum arată în aplicație

În Legături, rândul „Ceasul”; la un clic se desfac locurile omului, fiecare cu unde bate: „pe calculator”, „în cloud” sau „în amândouă”, și când a bătut ultima oară cel din cloud. Antetul panoului spune și el unde bate ceasul. Dacă cel din cloud n-a mai bătut de o zi, locul apare desfăcut, cu „Ceasul din cloud a tăcut” și propoziția de spus asistentului („Repară ceasul în cloud pentru …”); de obicei s-a rupt legătura contului cu GitHub sau programarea s-a oprit. Pe pagina agentului, ce așteaptă calculatorul are rândul lui.

## Oprirea

1. Omul apasă „Oprește ceasul din cloud” la locul lui, în Legături, sau îi spune asistentului (care rulează `ceas.js ceas --cloud nu --loc <locul>`). De la bătaia următoare, calculatorul ia iar tot și face o dată ce a rămas.
2. Programarea din cloud nu mai rulează nimic, dar rămâne în cont. Unealta de programări nu o poate șterge: omul o șterge la https://claude.ai/code/routines.

## Organizațiile

O organizație are un singur ceas: al administratorului agenților (`admin_agenti` din `loc.yaml`), în contul lui Claude. Procesele cu `gazda: organizatie` rulează pe el, în cloud sau pe calculatorul lui. O programare pe loc: locul personal și fiecare organizație au fiecare programarea lor, cu depozitul lor. Un coleg care nu e administratorul agenților nu face nimic.

## Ce nu e încă probat

- O zi întreagă de bătăi pe o instalare adevărată și consumul ei din abonament.
- Ce se întâmplă când legătura unui conector al contului a expirat.
- Un plafon de rulări pe zi al contului (documentația nu mai spune unul).
- Mai mulți oameni într-o organizație, fiecare cu ceasul lui în cloud.

## Probat

9 spre 10 dec. 2026, pe omul de probă (Ilinca Marin și organizația inventată Delta): patru bătăi în cloud, toate cele trei drumuri, bătaia goală oprită fără model. 10 dec. 2026, pornit pe locul personal al lui Liviu: de acolo lecțiile „repo_access_denied”, comutatorul abia după programare și ștergerea programării de om.
