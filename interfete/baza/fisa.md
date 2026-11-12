# Interfața de bază

Vine cu programul. O organizație o folosește până când declară alta în `loc.yaml` (`interfata: <id>`).

## Ce face

- Arată „taskurile mele” (taskurile deschise ale omului de la calculator), Sistemul Operațional (macroprocesele, procesele cu activitățile și subprocesele lor, cazurile cu taskurile lor), Sistemul de Creștere (strategiile, proiectele, etapele, livrabilele), Jurnalul Operațional și Rolurile (fișa, mandatul, titularul, agentul, procesele cu declanșatorul lor).
- Scrie prin operațiile contractului: creează un task, îl modifică, îi bifează pașii, îl comentează, îl încheie; deschide un caz; schimbă starea unui livrabil; scrie, analizează și închide o observație.
- La o schimbare trimite versiunea citită. Dacă elementul s-a schimbat între timp, arată conflictul: ce a scris omul, ce e acum, cine a schimbat ultimul; omul alege dacă scrie peste versiunea de acum sau renunță.
- La un task asistat arată comanda cu care se deschide sesiunea în loc și textul de spus agentului.

## Ce nu face

- Nu schimbă modelul organizației (procese, activități, roluri): îl schimbă oamenii, din chat. Cine vede ceva de schimbat scrie o observație.
- Nu ține date: după fiecare scriere recitește instantaneul.
- Nu pornește încă o sesiune a rolului din pagină (pachetul 15); cererea răspunde „neconstruit”.
- Nu iese în rețea și nu scrie fișiere.

## Limitele cunoscute

- Rulările agentului și textul întreg al fișei rolului nu sunt în contractul 1.1: capitolul Rolurile arată doar câmpurile fișei.
- Arată elementele închise în ultimele 30 de zile, ca instantaneul implicit.
- Nu creează și nu modifică proiecte și livrabile (în afara stării unui livrabil), deși contractul are operațiile.
