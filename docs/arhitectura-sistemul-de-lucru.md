---
id: founderos-v2-arhitectura-sistemul-de-lucru
date: 2026-11-17
status: working
scope: os/founderos
---

# founderOS și sistemul de lucru: imaginea întreagă

Ce a hotărât Liviu în discuția din 17 nov. 2026 și ce decurge din ea, pe toate cele trei sisteme. E o propunere: specificația nu se schimbă și nu se construiește nimic până nu o aprobă Liviu. Rândul ei e în [propuneri](propuneri.md); ce privește metodologia e în [recomandări](recomandari-metodologie-v1.3.md), punctele 8–11.

## 1. Principiul

**founderOS e locul din care organizația e condusă, nu locul în care își face munca de zi cu zi.** Cu el, fondatorii și managerii țin modelul organizației, o dezvoltă și o îmbunătățesc. Cazurile proceselor se lucrează mai departe în sistemul fiecărei organizații (CRM, ERP, task management), numit aici **sistemul de lucru**. founderOS nu le dublează.

Numele canonice sunt legătura dintre cele două: orice sistem de lucru are ceva care e „caz” și ceva care e „task”, oricum le-ar spune el.

## 2. Ce stă unde

| Felul muncii | Modelul | Execuția | Unde stă execuția |
|---|---|---|---|
| Sistemul Operațional | macroproces, proces, subproces, activitate, pas, procedură | caz, task, checklist | în sistemul de lucru |
| Sistemul de Creștere | strategie, proiect, etapă, livrabil, pas | proiectul activ, taskurile livrabilelor | în founderOS |
| Îmbunătățirea continuă | Jurnalul Operațional | observația și ce iese din ea: lămurire, task, proiect, schimbarea modelului | în founderOS |
| Sistemul Agentic | rol, titular, agent, mandat, felul de lucru | rularea | rularea în founderOS; taskul, acolo unde stă el |

Modelul întreg, al tuturor sistemelor, stă în founderOS. Din execuție, founderOS ține doar ce înseamnă conducere: creșterea și îmbunătățirea.

## 3. Cine folosește ce

- **Fondatorii și managerii** sunt membrii founderOS. Aici își văd și își lucrează proiectele, livrabilele, observațiile și taskurile născute din ele.
- **Ceilalți oameni** lucrează doar în sistemul de lucru. Nimeni nu e pus să lucreze în două sisteme de taskuri.
- **Un task din founderOS pentru un om care nu e membru** (o reparație ieșită dintr-o observație, o bucată dintr-un livrabil) se trimite în sistemul lui de lucru, ca task obișnuit acolo. founderOS ține trimiterea și îi citește starea; nu ține o copie.
- **Agentul** lucrează în același loc cu omul al cărui rol îl are: taskul unui caz, în sistemul de lucru; taskul unui livrabil sau al unei observații, în founderOS. Felul de lucru (manual, asistat, autonom) schimbă cine execută, nu unde stă taskul.

## 4. Aplicația founderOS (interfața de bază)

Patru capitole și „Activitatea mea”.

1. **Sistemul Operațional**: doar modelul. Macroprocesele, procesele, subprocesele, activitățile cu rolul și felul lor de lucru, pașii, procedurile. La fiecare proces, în ce sistem de lucru îi stau cazurile și, dacă legătura poate citi, câte sunt deschise. Fără lista cazurilor, fără taskurile lor.
2. **Sistemul de Creștere**: întreg, cu tot ce are metodologia. Aici se creează și se schimbă strategiile, proiectele (propus, activ, încheiat sau oprit cu decizie scrisă), etapele, livrabilele (responsabil, termen, criterii de acceptare, pași) și taskurile lor; se acceptă un livrabil; se închide un proiect. La închidere, omul spune ce se schimbă în model (principiul 8 al metodologiei), iar schimbarea apare ca atare.
3. **Rolurile**: fișa, mandatul, titularul, agentul, activitățile rolului cu felul lor de lucru și rulările agentului, fiecare cu trimitere la taskul pe care a lucrat.
4. **Jurnalul Operațional**: observațiile, cu scrierea, analiza și închiderea lor. Patru ieșiri: o lămurire, un task, un proiect sau schimbarea modelului.

**„Activitatea mea”** arată doar ce ține de conducere: observațiile de analizat, taskurile născute din observații și din livrabile, livrabilele mele și cele de acceptat, proiectele mele, schimbările de model. Nimic din cazuri.

**Prima pagină are două vederi** peste aceleași date, alese de fiecare om din setări (hotărârea lui Liviu, 17 nov., după machete): „o cerere mare” (implicită) și „patru plăci”. Alegerea e a omului, nu a organizației, și se ține în locul lui personal, nu în browser.

**Schimbarea modelului Sistemului Operațional** se face cu agentul, în lucru asistat, pornit din aplicație chiar de pe proces sau activitate (mecanismul există: sesiunea rolului pe un element). Aplicația arată modelul și ce s-a schimbat în el, de cine și din ce observație.

## 5. Legătura cu sistemul de lucru

Un singur contract, același pentru orice sistem. Fiecare proces spune în ce sistem îi stau cazurile. Trei trepte; fiecare conector declară până la care ajunge.

| Treapta | Ce poate founderOS | La ce folosește |
|---|---|---|
| 1. Știe unde | trimite omul la cazurile procesului | orice organizație, din prima zi |
| 2. Citește | cazurile deschise și starea lor, taskurile unui om sau ale unui agent, starea unui task trimis | lucrul asistat; numărul de cazuri la proces; observarea |
| 3. Lucrează | ia un task, bifează, scrie rezultatul, îl închide sau îl trece titularului; creează un task pentru un om | lucrul autonom; taskurile trimise din founderOS |

- **Ceasul întreabă sistemul de lucru** ce taskuri are agentul unui rol și pornește rularea pe ele. Agentul are cont acolo, ca un coleg.
- **Excepțiile rămân în sistemul de lucru**: ce depășește mandatul trece la titular, acolo.
- **Doar problemele de sistem ajung în Jurnal.** Problemele obișnuite ale unui caz se rezolvă în caz.
- **Potrivirea se verifică, nu se impune.** founderOS compară activitățile procesului cu ce are sistemul de lucru și spune ce nu se mai potrivește. Modelul e adevărul; sistemul de lucru îl aduce la zi omul.
- **Privit pe MiniCRM** (17 nov., doar citire, nimic scris): se așază fără forțări. Pipeline-ul e procesul, înregistrarea din el e cazul, starea ei e starea cazului, to-do-ul e taskul, tipul de to-do e activitatea, checklistul e checklist, utilizatorul e responsabilul.

## 6. Sistemul de lucru de bază și „Zona de lucru”

founderOS are propriul sistem de lucru, cel construit până acum (cazul, ștafeta, ceasul). Rămâne în program, în spatele aceluiași contract, cu toate cele trei trepte.

- **Îl folosesc mereu** procesele despre founderOS însuși: verificarea de securitate, instruirea periodică a agenților, îmbunătățirea lor. Rulează nevăzut.
- **Îl poate folosi** o organizație pentru procesele pentru care nu are încă un sistem. Alegerea e pe proces: unul în CRM, altul aici.
- **„Zona de lucru”** e aplicația lui pentru oameni: pachet separat, instalat doar de cine nu are sistemul lui. E interfața de azi, fără capitolele de model: taskurile mele din cazuri, bifa, comentariul, închiderea, deschiderea unui caz și butonul „Scrie o observație”.
- **Rămâne săracă, cu voie:** caz, task, checklist, comentariu, fișiere. Fără fișe de clienți, sume, pipeline sau câmpuri proprii. Cine are nevoie de ele își ia un sistem adevărat și leagă procesul de el; modelul nu se schimbă.
- **Regula integrării:** founderOS vorbește cu Zona de lucru doar prin contractul de la punctul 5. Ce e mai ușor la ea (fără instalare, fără traducerea numelor, pașii citiți direct din model, taskul următor creat singur) vine din faptul că împlinește tot contractul, nu dintr-o scurtătură.
- **Taskul blocat al unui proces despre founderOS** devine observație în Jurnal, ca fondatorul să afle de el fără Zona de lucru.

## 7. Scenariile

1. **Prima zi, cu CRM.** Un fondator instalează founderOS și leagă CRM-ul. founderOS îi propune o ciornă a Sistemului Operațional citită de acolo (pipeline-urile ca procese, tipurile de to-do ca activități); el o corectează cu agentul. Nu mută niciun caz.
2. **Prima zi, fără nimic.** Un fondator scrie două procese cu agentul și instalează Zona de lucru. Oamenii lui lucrează acolo.
3. **Cazul în CRM.** „Contractare ABC SRL” se deschide și se lucrează în MiniCRM. În founderOS, la procesul „Contractare clienți”, apare un caz deschis în plus. Nimic în „Activitatea mea”.
4. **Activitatea autonomă.** Taskul „Verificare date firmă” din cazul ABC e atribuit agentului în MiniCRM. Ceasul îl găsește, agentul lucrează după pașii din founderOS, scrie rezultatul și îl închide acolo. În founderOS rămâne rularea.
5. **Excepția.** Agentul nu găsește firma la registru: taskul trece la titular, în MiniCRM, cu explicația. Nu intră în Jurnal.
6. **Problema de sistem.** A treia contractare se oprește fiindcă nu se știe cine aprobă reducerile. Managerul scrie observația. La analiză: procesul primește activitatea „Aprobare reducere”, schimbată cu agentul; founderOS spune că în MiniCRM lipsește tipul de to-do pentru ea.
7. **Agentul observă.** Un proces despre founderOS citește săptămânal sistemul de lucru și scrie o observație: „o treime din cazuri stau peste cinci zile la aprobarea logoului”.
8. **Proiectul.** Din observație iese proiectul „Politica de prețuri”, creat în aplicație, sub o strategie, cu două etape și patru livrabile. Managerii își lucrează taskurile în founderOS, cu agentul. Un livrabil e al unui om din vânzări, care nu e membru: taskul lui pleacă în MiniCRM, iar founderOS îi arată starea.
9. **Închiderea proiectului.** Fondatorul acceptă livrabilele, scrie decizia și spune ce se schimbă în model: procedura activității „Ofertare”.
10. **Taskul blocat.** Verificarea de securitate nu poate intra într-un cont. Agentul scrie observația, fondatorul o vede în „Activitatea mea”.
11. **Trecerea.** Firma din scenariul 2 își ia un CRM. Leagă procesul de el; cazurile noi se deschid acolo, cele vechi se termină în Zona de lucru.

## 8. Ce se schimbă față de azi

| Azi | Propus |
|---|---|
| §8: founderOS e singura evidență a muncii | evidența cazurilor e în sistemul de lucru; în founderOS, doar creșterea și îmbunătățirea |
| mecanismul de cazuri e miezul programului | devine sistemul de lucru de bază, în spatele contractului de legătură |
| ceasul caută taskuri în fișierele locului | ceasul întreabă sistemul de lucru al procesului |
| interfața de bază: șase capitole, cazuri, panoul de task | patru capitole și „Activitatea mea”; Sistemul de Creștere întreg |
| interfața de azi | devine Zona de lucru |
| conectorul dă unelte unui om sau unui agent | un conector de sistem de lucru împlinește și contractul de legătură |
| proiectele și livrabilele se fac din chat | se fac și din aplicație; strategia și etapa primesc operații |

Nu se aruncă nimic din ce e probat: cazurile, ștafeta, ceasul și interfața de azi își schimbă locul.

## 9. Ordinea propusă

1. Machetele celor două aplicații, pe scenariile de mai sus, aprobate de Liviu.
2. Specificația rescrisă (§3, §8, §10, §13, §17).
3. Contractul de legătură și sistemul de lucru de bază în spatele lui; Zona de lucru.
4. Aplicația founderOS.
5. Conectorul MiniCRM: întâi treptele 1 și 2 (doar citire), apoi treapta 3 pe un pipeline de probă.

## 10. Ce a hotărât Liviu (17 nov., după machete)

Machetele sunt în `lucru/machete/` (`d-founderos.html`, `e-zona-de-lucru.html`), cu raportul 24a. Liviu a aprobat propunerile și trecerea la specificație.

1. Taskul unui om care nu e membru se trimite în sistemul lui de lucru (punctul 3).
2. Modelul Sistemului Operațional se schimbă cu agentul, pornit din aplicație; fără editor de procese cu formulare.
3. Agentul care citește săptămânal sistemul de lucru și scrie observații intră (scenariul 7), ca proces despre founderOS.
4. Prima pagină are două vederi, alese de om din setări (punctul 4).
5. Membrii au și taskuri de caz, când o activitate e a rolului lor („Aprobare reducere”, a fondatorului). Ele rămân în sistemul de lucru, ca ale oricărui coleg; nu apar în „Activitatea mea”.
6. Procesele despre founderOS stau într-un grup separat, „founderOS”, nu într-un macroproces al organizației.
7. Nepotrivirea dintre model și sistemul de lucru devine singură task, la omul care a schimbat procesul.
8. Costul agenților se vede doar la rol, la cerere; nu pe prima pagină.

## 12. După tranșa A (hotărârile lui Liviu, 17 nov., seara)

1. Lucrarea s-a tăiat în două: tranșa A (simplificarea, fără niciun sistem extern) e construită; tranșa B (legătura adevărată cu un sistem de lucru extern) e amânată.
2. Interfața de bază rămâne simplă, dar frumoasă. Interfețele făcute de Liviu pentru o organizație anume pot fi oricât de bogate.
3. Zona de lucru are două trepte: cea de bază, săracă, vine cu programul; cea profesională e un produs separat, în genul Punții V4, pus în locul ei ca pachet. Nu se construiește acum.
4. Regula „fără dependențe npm” a devenit „nimic de instalat și nimic de compilat la client” (specificația, §18).

## 11. Numele (hotărâte de Liviu, 17 nov.)

1. „Sistemul de lucru” rămâne numele canonic și merge așa în metodologie.
2. „Zona de lucru” rămâne numele aplicației.
