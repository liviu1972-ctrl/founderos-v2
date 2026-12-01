# Diagrama procesului: ce se scrie în plus

Pagina programului, ca `formate.md`; nu se editează aici. Totul e opțional: un proces scris fără ele rămâne valid și se desenează. Diagrama din aplicația founderOS e desenată din aceste câmpuri, de program; nimeni nu aranjează nimic de mână.

**În `proces.md`:**

```yaml
din_afara: [{ id: client, titlu: "Clientul" }]   # pe cine așteaptă procesul; id-ul nu e al unui rol
faze:                                            # activități principale la rând, cu nume („fază”; „etapă” e a proiectului)
  - { id: descoperire, titlu: "Descoperire", activitati: [d1, d2, d3] }
sfarsituri:                                      # unul singur cu rezultat; celelalte, fără
  - { id: contract-semnat, titlu: "Contract semnat", fel: rezultat, proces: comanda }   # proces: cazul se încheie și se deschide unul acolo
  - { id: client-pierdut, titlu: "Client pierdut", fel: fara-rezultat }
subprocese:                                      # pe lângă id, titlu, cand, dupa, apoi, activitati:
  - { id: special, titlu: "Dimensiune specială", responsabil: operator-personalizari, rezultat: "cotația nouă", eticheta: "dimensiune specială", cand: "…", activitati: [incadrare] }
```

`responsabil` e un rol cu fișă; `eticheta` e textul scurt de pe săgeată. Un subproces la care duce o decizie nu are `dupa`: ieșirea îi ține locul.

**În activitate:**

```yaml
asteapta: client                                 # unul din `din_afara`
decizie:
  intrebare: "Ce răspunde clientul la cotație?"
  ia: client                                     # un rol sau unul din afară; fără el, rolul activității
  iesiri:
    - { eticheta: "acceptă", duce: mai-departe }
    - { eticheta: "dimensiune specială", duce: "subproces:special" }
    - { eticheta: "nu acceptă", duce: "sfarsit:client-pierdut" }
    - { eticheta: "altă ofertă", duce: "proces:ofertare" }   # cazul trece în alt proces
```

Programul nu evaluează condiții: la „Gata”, cine închide taskul alege ieșirea dintre cele scrise (`task.js incheie`, cu `"iesire": "<eticheta>"`). O ieșire spre un sfârșit închide cazul cu acel rezultat; spre alt proces, îl închide și deschide unul acolo, dacă procesul își ține cazurile în baza (altfel spune unde se lucrează). O decizie stă doar pe o activitate principală, dacă duce la un subproces.

**Procedura pe pași:** sub `## Procedura`, câte un `### 1. Titlu` pe pas, cu același număr ca pasul din `## Pași`; pe diagramă, un clic pe pas duce la partea lui.

**Ce a ghicit agentul:** `nesigur`, în activitate (`[{ parte: rol | loc | decizie | titlu, intrebare }]`) sau în `proces.md` (cu `la: subproces:<id>` sau `activitate:<id>`; fără `la`, procesul). O singură întrebare scurtă, în cuvinte obișnuite („Aprobă Mădălina sau Liviu?”). Pe diagramă apare „?”; răspunsul omului vine înapoi la agent. Ce nu știi deloc lași gol: golul îl arată programul, fără `nesigur`.

**Propunerea din aplicație:** când omul cere o schimbare de lângă diagramă, agentul lucrează pe o copie a procesului, într-un folder din afara locului (calea e în cererea lui), nu în `operational/`. Scrie ce a înțeles, nu inventează ce nu i s-a spus, pune `nesigur` unde a ales singur, păstrează întocmai ce nu i s-a cerut și verifică: `node <program>/model.js verifica --propunere <folder>`. Primul rând al răspunsului spune, pentru om, ce s-a schimbat. Omul apasă „Păstrează” (programul scrie și salvează) sau „Renunță”.

**Dintr-o imagine:** o diagramă veche sau o poză cu o tablă se citește cutie cu cutie: activitățile, romburile (deciziile, cu ieșirile scrise pe săgeți), benzile (rolurile), ramurile și sfârșiturile. Un proces nou intră cu `stare: proba`. Ce nu se citește sau nu se vede (cine face, unde se întoarce o ramură) rămâne gol sau devine `nesigur`; un rol se numește doar dacă există în `roluri/`.

**Golurile:** programul le calculează (`model.js verifica` spune doar ce e greșit). Opresc lucrul: o activitate fără rol (afară de procesele despre founderOS), un rol fără fișă, un rol fără titular la o activitate a unui om, o ieșire care nu duce nicăieri. Sunt de lămurit: o decizie cu o singură ieșire, un subproces fără responsabil sau fără condiție, o ramură care nu spune de unde pleacă și unde se întoarce, o activitate autonomă fără unelte, un proces fără rezultat.
