---
id: founderos-v2-nivelul-2-plan
date: 2026-12-01
status: working
scope: os/founderos
---

# Nivelul 2, gata de dat unui client: imaginea întreagă

Ce înseamnă nivelul 2 e hotărât în [specificație](../specificatie.md), §22: organizația, cu Sistemul Operațional ca model, Sistemul de Creștere, Jurnalul Operațional cu ședința lui, rolurile, agentul Yobi și memoria organizației. Fără cazuri și fără agenți de rol: aceștia vin la nivelul 3. Documentul acesta spune ce lipsește ca nivelul 2 să fie „gata de dat unui client” (§22: patru piese, trei probe) și cum se probează. Proba adevărată e cerută de Liviu pe 1 dec.: întâi el, apoi Mădălina, pentru că lucrează amândoi în aceleași organizații.

## 1. Ce e deja și ce lipsește

| Partea | Ce e deja | Ce lipsește |
|---|---|---|
| Locul organizației | `loc-nou.js --fel organizatie`, cu macroprocesele, sistemele goale, repo Git și omul în `membri.yaml` | Agentul Yobi pus de la început; proiectul implementării (S55) |
| Mai mulți oameni | `membri.yaml`, sincronizarea Git la pornirea și la sfârșitul sesiunii, somnul organizației pe calculatorul administratorului agenților (cu discuțiile colegilor aduse din depozit), „Țin de <organizație>” | Intrarea unui coleg fără pași de Git; depozitul pe GitHub-ul adevărat, probat cu doi oameni |
| Aplicația founderOS | Cele patru capitole, „Activitatea mea”, schema procesului, „Schimbă vorbind”, pagina organizației și a memoriei ei | Vederea ședinței (S62); strategia cu elementele ei și grupele „Fără …” (S55, S64); Rolurile refăcute (S68); pagina agentului Yobi (S67); asistentul în organizație; nivelul arătat (S66); contractul 1.14 |
| Jurnalul și responsabilii | Responsabilul cu urcarea, „de discutat”, sesiunea Jurnalului din chat (până pe 1 dec., „ședința”), cu urma ei | Vederea sesiunii Jurnalului în aplicație; numele nou, în program |
| Agentul Yobi | Ciorna metodei ([metoda-yobi.md](../metoda-yobi.md)), cu 15 locuri `[de completat]` de la Mădălina | Pachetul `metoda` întreg |
| Cele patru piese din §22 | Doar la nivelul 1 | Pagina dinaintea vizitei, ghidul adminului, comanda, verificarea |

## 2. Drumul, în patru scenarii

**A. Fondatorul face organizația** (Liviu, pe calculatorul lui; la un client, fondatorul, cu adminul lângă el). Nivelul 1 e complet pe calculator. În PowerShell:

```
node C:\founderos\program\instaleaza.js organizatie --nume "<Numele organizației>"
```

Comanda ia omul din locul personal (id-ul, numele), deci nu le mai cere. Face locul în `C:\founderos\organizatii\<id>`, cu el responsabil, admin și administrator al agenților. Pune agentul Yobi, pornit, cu titularul fondatorul și onboardingul de făcut, și somnul locului. Arată apoi lista nivelului 2, cu „Ce faci acum”. A doua rulare nu strică nimic.

Apoi, în aplicația Claude, un environment cu folderul organizației și propoziția de pe ecran, care îl cheamă pe agentul Yobi la onboarding. Agentul Yobi duce restul: promisiunea de valoare și fluxul de valoare (cum aduceți clienți, cum vindeți, cum executați), strategia (măcar titlul), proiectul implementării sub ea, colegii adăugați în `membri.yaml`, copia pe GitHub (depozitul privat gol, legat ca la nivelul 1, cu `instaleaza.js organizatie copie <adresa>`) și primul proces (S56).

**B. Colegul intră** (Mădălina, pe calculatorul ei). Fondatorul a pus-o în membri (prin agentul Yobi) și i-a dat acces la depozit pe GitHub. Ea are nivelul 1 complet. În PowerShell:

```
node C:\founderos\program\instaleaza.js intra <adresa depozitului>
```

Comanda clonează organizația în `C:\founderos\organizatii\<id>` și verifică trei lucruri, fiecare cu „ce faci acum” când nu merge:
- că omul din locul ei personal e în `membri.yaml`;
- că numele ei din Git se potrivește cu acel om (altfel semnăturile și taskurile ei poartă alt nume, ghidul de azi, pasul 9);
- că organizația are administratorul agenților pe alt calculator, deci ceasul ei nu rulează lucrul autonom al organizației.

Apoi deschide organizația în aplicația Claude, iar asistentul ei o însoțește acolo.

**C. Lucrul zilnic în doi.** Fiecare deschide aceeași organizație pe calculatorul lui. Sincronizarea aduce și trimite la fiecare sesiune. O observație pusă de Mădălina ajunge la responsabilul ei (S63) și apare în „Activitatea mea” a lui Liviu, cu numele organizației lângă ea (S57). Somnul organizației rulează noaptea pe calculatorul lui Liviu, cu discuțiile amândurora. Ședința Jurnalului o ține responsabilul organizației, din chat sau din aplicație (S62).

**D. Mai multe organizații comune.** Fiecare organizație e un depozit separat. Pentru fiecare se repetă A (o dată, de fondator) și B (o dată, de fiecare coleg). Pe Pagina omului, „Organizațiile mele” le arată pe toate, fiecare cu nivelul ei (S66).

## 3. Verificarea nivelului 2

Aceeași funcție ca la nivelul 1 (`nucleu/instalare.js`, `NIVELURI[2]`), pe fiecare organizație de pe calculator, arătată în trei locuri:
- `instaleaza.js stare`, care dă întâi nivelul 1, apoi câte o listă pe organizație;
- placa „Instalarea” din aplicația organizației;
- agentul Yobi, în onboarding.

Pașii sunt ai omului de la calculator: la fondator, toți; la coleg, cei marcați „și colegul”.

| Pasul | Urma |
|---|---|
| Nivelul 1, complet pe acest calculator (și colegul) | disc |
| Locul organizației, cu tine în membri (și colegul) | disc |
| Organizația deschisă în aplicația Claude (și colegul) | o sesiune pornită în loc |
| Numele tău din Git, același cu cel din membri (și colegul) | disc |
| Agentul Yobi pornit, cu onboardingul început | disc |
| Strategia și proiectul implementării | disc |
| Copia organizației pe GitHub, cu ultimul commit acolo (fără „dacă vrei” când sunt mai mulți membri) | disc |
| Fiecare coleg a lucrat aici: „<Nume>, ultimul commit pe <data>”; un coleg fără commit rămâne pas deschis | disc (autorii din Git) |
| Primul proces scris cu agentul Yobi și păstrat | disc |
| Somnul organizației a rulat o dată, pe calculatorul administratorului agenților | disc |

Nivelul 2 e „complet” pe o organizație când toți pașii ei sunt bifați. Ședința nu e pas: e lucrul obișnuit al organizației, nu instalare.

## 4. Agentul Yobi

Pachetul `metoda` 0.1 se face acum, după rețeta `pachet-nou`, din ce e sigur:
- metodologia 1.3;
- [schema procesului](../schema-procesului.md);
- părțile întregi din `metoda-yobi.md`.

Din cele 15 locuri `[de completat]`, cartea Mădălinei („Jocul Antreprenorial”, 1 dec.) răspunde la nouă ([analiza](../jocul-antreprenorial-si-founderos.md) §7). Celelalte rămân întrebări în caietul lui, iar agentul Yobi le spune cinstit („aici nu știu încă felul vostru”) când ajunge la ele. Proba cu Liviu și Mădălina e și locul în care le completează Mădălina: ea e autoarea metodei. Răspunsurile ei intră în pachet ca 0.2, iar fără 0.2 nivelul 2 nu se dă unui client plătitor. Asta schimbă hotărârea din `metoda-yobi.md` („pachetul nu se face până când locurile goale nu sunt completate”). Din 1 dec., agentul Yobi e „agentul modelului”: ține și obiectele organizației (analiza, §9).

## 5. Ce se construiește, în ordine

1. **Comanda și verificarea:**
   - `instaleaza.js organizatie`, `organizatie copie`, `intra`;
   - `NIVELURI[2]` în `nucleu/instalare.js`;
   - placa „Instalarea” în aplicația organizației;
   - proiectul implementării pus de comandă, ca ciornă, cu strategia de ales în onboardingul agentului Yobi.
2. **Pachetul `metoda` 0.1:** fișa agentului Yobi, onboardingul (promisiunea de valoare, fluxul de valoare, strategia, proiectul, membrii, copia, primul proces), caietul, cărțile; pus de comandă, pornit.
3. **Aplicația, ce lipsește la nivelul 2:** strategia și grupele „Fără …”, vederea sesiunii Jurnalului, Rolurile refăcute, pagina agentului Yobi, asistentul în organizație, nivelul arătat, contractul 1.14.
4. **Ghidurile:** `nivelul-2-inainte.md` și `nivelul-2.md`, cu pașii fondatorului și ai colegului, și varianta de email, ca la nivelul 1.
5. **Proba pe fictiv:** doi oameni inventați pe două rădăcini, cu un depozit `file://` între ele (ca proba 11 din 12 nov.), prin scenariile A–D și S55–S57, S62–S64, S66–S68.

Construcția merge pe o ramură a ei. Lucrul pregătit (tranșele de după 1) atinge aceleași fișiere la proiecte și taskuri, deci strategia și grupele „Fără …” se fac după ce tranșa lui curentă ajunge în `main`.

## 6. Probele lui Liviu

1. **Liviu, fondator.** Face prima organizație comună (scenariul A) și lucrează în ea câteva zile.
2. **Mădălina, colegă.** Intră în aceeași organizație de pe calculatorul ei (scenariul B). Lucrează în ea, completează cu agentul Yobi locurile metodei, iar o observație a ei trebuie să ajungă la Liviu.

Bifa „Trecut de Liviu” la nivelul 2 se pune după a doua. Ce n-a fost limpede se notează ca la nivelul 1: numărul pasului și ce scria pe ecran.

## 7. Hotărârile arhitectului (de confirmat sau de schimbat)

1. Omul, fondator sau coleg, se ia din locul personal de pe calculator; comanda nu-l mai întreabă.
2. Copia pe GitHub e obligatorie la o organizație cu mai mulți membri, fiindcă fără ea colegul nu are de unde intra.
3. Depozitul organizației stă, deocamdată, pe contul GitHub al fondatorului. Organizația GitHub a firmei rămâne în propunerea din 24 nov.
4. „Colegul a lucrat aici” se vede din autorii commiturilor, fără un fișier nou.
5. Agentul Yobi 0.1 se face acum, din carte și din metodologie, cu golurile rămase la vedere; 0.2 vine cu răspunsurile Mădălinei (punctul 4).
6. Ședința nu e pas de instalare.
