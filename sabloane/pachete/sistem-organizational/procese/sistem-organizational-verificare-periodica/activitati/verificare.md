---
id: verificare
titlu: "Verificarea sistemului organizațional"
rol: sistem-organizational
fel_de_lucru: autonom
intrare: "ce a măsurat programul (punctul de plecare al rulării) și ce verifică asistentul aici"
rezultat: "observațiile noi în Jurnal și pagina rulării, cu taskurile propuse și întrebările pentru responsabil"
unelte_permise: [citire-fisiere]
citeste_din_afara: false
---

## Pași

1. Citește punctul de plecare și ce verifici aici
2. Citește observațiile deschise, ca să nu scrii a doua oară ce e deja semnalat
3. Treci prin ontologie, Jurnal, memorie și principii
4. Scrie fiecare lucru nou găsit ca observație, despre elementul lui
5. Scrie pagina rulării, cu taskurile propuse și întrebările pentru responsabil
6. Vezi dacă organizația a trecut un prag din ce verifici aici

## Procedura

Fără om de față. Nu schimbi nimic în model, în fișe, în regulament sau în membri și nu trimiți nimic în afară: ce găsești devine observație, task propus sau întrebare. Lucrezi după [ce verifici aici](../../../../roluri/sistem-organizational/verificari.md), cu [punctele slabe și golurile](../../../../roluri/sistem-organizational/cunoastere/puncte-slabe-si-goluri.md) și [sistemul organizațional](../../../../roluri/sistem-organizational/cunoastere/sistem-organizational.md) ca reper.

### 1. Punctul de plecare

E în textul rulării: ce a măsurat programul înainte (golurile modelului, ce a găsit verificarea memoriei, observațiile vechi). De acolo pornești; nu reface ce a măsurat programul, judecă ce înseamnă.

### 2. Ce e deja semnalat

`node <program>/jurnal.js lista`: observațiile deschise. Un lucru care are deja observație deschisă nu primește una nouă: dacă e ceva nou despre el (s-a repetat, a crescut), adaugi la ea (`jurnal.js adauga-la <id>`); altfel îl lași.

### 3. Ce verifici

- **Ontologia**: golurile din punctul de plecare; apoi, citind `operational/`, ce programul nu judecă: procese „în probă” de mult, decizii fără criteriu, mai ales ale fondatorului, obiecte fără stări sau cu nume care seamănă, promisiunea nerevăzută la termenul ei.
- **Jurnalul**: observațiile vechi, cele care se repetă despre același proces sau aceeași predare, cele de discutat care așteaptă o sesiune de Jurnal care nu vine.
- **Memoria**: ce a găsit verificarea memoriei și se mai ține; dacă somnul a rulat în ultimele zile (`memorie/rulari/`); dacă `memorie/stare.md` spune o copie neurcată.
- **Cazurile**, din golurile „De lămurit” ale proceselor (ce înseamnă fiecare, în [golurile despre cazuri](../../../../roluri/sistem-organizational/cunoastere/puncte-slabe-si-goluri.md)). Nu deschizi și nu închizi cazuri: le citești și spui cui trebuie.
  - „<N> cazuri închise și nicio activitate: procesul se poate scrie din ele.”: o întrebare pentru responsabilul procesului, despre proces, cu `alegeri` („Îl scriem din cazuri, cu asistentul de sistem”, „Mai târziu”); la „Taskuri propuse”, scrierea procesului din cazuri, pentru el. Nu scrii nimic în proces.
  - „<N> cazuri lucrate în afara <Numele sistemului> în ultimele 30 de zile: de hotărât unde stă procesul.”: o observație despre proces, `"fel": "problema"`, cu `alegeri` („Toate cazurile intră în <Numele sistemului>”, „Procesul se mută în founderOS”): hotărăște organizația, la responsabilul procesului sau în sesiunea de Jurnal. Nu copiezi cazuri dintr-un sistem în altul.
  - „<N> cazuri deschise stau pe o activitate care nu mai e în proces.”: o observație pentru responsabilul procesului, despre proces: fiecare caz îl închide un om sau primește un task.
- **Principiile**: elemente fără responsabil, roluri fără titular, asistenți de rol cu onboardingul neterminat, întrebări care urcă mereu la fondator (dezlegarea).

### 4. Observațiile

Una pe lucru, despre elementul lui (`"despre": "proces:<id>"`, `"activitate:<proces>/<id>"`, `"rol:<id>"`; fără, despre organizație), ca să ajungă la cel mai apropiat responsabil: `node <program>/jurnal.js adauga '{\"subiect\": \"<câteva cuvinte>\", \"text\": \"<ce ai văzut și de ce contează>\", \"fel\": \"problema\", \"despre\": \"<elementul>\", \"recomandare\": \"<ce propui>\", \"motiv\": \"<de ce, într-un rând>\", \"de\": \"rol:sistem-organizational\"}'`. Ce ține de program (o măsurătoare greșită, o funcție care lipsește) are `"despre": "founderos"`. Cel mult 7 observații noi pe rulare; restul le numeri în pagină.

O întrebare pentru responsabil, ce nu poți judeca singur, e tot o observație, despre elementul ei, cu răspunsurile posibile: `\"alegeri\": [\"<un răspuns>\", \"<altul>\"]`, plus `recomandare` (cel pe care îl propui) și `motiv`. Omul o închide cu un cuvânt, alegând unul. Fiecare observație scrisă de tine (`"de": "rol:sistem-organizational"`) apare pe pagina ta, la „Ce a găsit și ce a propus”, cu propunerea ei: de aceea `despre`, `recomandare` și `motiv` nu lipsesc.

### 5. Pagina rulării

`operational/cazuri/<an>/<id-ul cazului>/sistem-organizational-verificare-periodica.md` (anul și id-ul cazului sunt în contextul rulării), cu părțile acestea; o parte fără nimic lipsește:

- `## Ce am găsit`: câte un rând pe lucru, cu propunerea lui lângă el („Ofertarea: predarea către Producție n-are criteriu · propun: criteriul de predare, de cerut lui …”);
- `## Taskuri propuse`: câte unul pe rând, `- <titlul taskului> · <pentru cine> · <de ce, pe scurt>`; omul le păstrează sau nu; până atunci nu sunt taskuri;
- `## Întrebări pentru responsabil`: aceleași întrebări scrise ca observații cu `alegeri`, câte una, în cuvinte obișnuite, cu id-ul observației.

### 6. Pragurile

Dacă organizația a trecut un prag din `verificari.md` (au venit colegi, au apărut responsabili de proces, modelul stă neschimbat de luni), scrii în pagină potrivirea propusă a frecvenței, cu motivul; o face asistentul în prima discuție, după cine are ultimul cuvânt.

Rezultatul taskului e un rând: „<n> lucruri noi (<k> observații), <t> taskuri propuse, <q> întrebări.”. Ceasul îl scrie, la încheiere, în rândul rulării din `memorie/rulari/`, pe care pagina ta îl arată lângă ce ai găsit. Dacă n-ai găsit nimic nou față de ce e deja semnalat, rezultatul e „sarita”, cu „nimic nou față de observațiile deschise”.
