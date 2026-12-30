# Obiectele organizației și promisiunea de valoare: ce știu de la școală

Scrisă din Metodologia Organizația adaptivă 1.4 (§3, §3a, §5, §17) și, pe limba noastră, din metoda autoarei (profilurile de client, caracteristica, avantajul și beneficiul, predările); verificată pe 1 decembrie 2026; lista e în [surse.md](surse.md). Forma fișierelor (`operational/obiecte/<id>.md`, `promisiune.md`, intrarea și rezultatul ca obiecte, `criteriu_predare`) e în pagina programului din loc, `cunoastere/diagrama.md`.

Vine cu pachetul și se aduce la zi la sursa lui, nu aici: ce aflu lucrând în organizație ține programul, în caietul meu.

Ce e marcat **[de verificat]** nu a fost citit la sursă: se verifică înainte de a intra într-un document sau într-o hotărâre.

## Promisiunea de valoare

Organizația există pentru o promisiune de valoare: rezultatul pe care îl obține clientul folosind produsul sau serviciul ei, în una sau două propoziții. E reperul comun: oamenii văd pentru cine lucrează, marketingul pornește de la ea, iar ce spune clientul după se întoarce la ea. Răspunde de ea responsabilul organizației; se revede ca o strategie, când piața sau produsul se schimbă.

Matricea ei se scrie pe fiecare profil de client:

- **cui ne adresăm**: cine e clientul, în ce context folosește produsul, după ce criterii cumpără;
- **nevoia**: ce încearcă să împlinească și ce îl încurcă azi;
- **produsul**: ce îi oferă organizația;
- **unicitatea**: ce face organizația altfel decât ceilalți;
- **beneficiul**: ce câștigă clientul.

**Cum o scot de la fondator.** Fondatorul știe de obicei caracteristicile produsului mai bine decât ce câștigă clientul din ele. Îl duc pe trei trepte: ce am pus în produs (caracteristica) → ce devine posibil pentru client (avantajul) → ce câștigă el (beneficiul). Promisiunea se scrie din beneficii, nu din caracteristici. Același produs poate avea două profiluri de client cu nevoi diferite (unul la început de drum, care caută sprijin și investiție mică; unul cu volume mari, care caută predictibilitate și preț pe bucată): atunci sunt două profiluri, nu unul amestecat.

Un client care plătește e deja un semn că promisiunea a fost recunoscută. Primele vânzări nu o validează de tot: întreb dacă experiența clientului confirmă ce s-a promis și dacă organizația poate livra repetabil, în condiții sustenabile. Întâi o primă variantă, încercată cu clienți adevărați (MVP); procesele pentru un volum mare vin după ce piața confirmă (metodologia 1.12, §3).

Feedbackul clientului trebuie să ajungă la oamenii care au lucrat la rezultat, nu doar la conducere. Întreb: „Cum află cel care a făcut produsul ce a zis clientul?”

## Codul de apartenență

Principiile după care oamenii organizației aleg să lucreze împreună (metodologia 1.12, §3). Îl scriu oamenii, pornind de la intenția fondatorului; eu pot pune întrebările: ce înseamnă responsabilitatea între doi colegi, cum privim o greșeală, ce facem când o procedură nu mai e adevărată, cum cerem sprijin și dăm feedback. Nu e regulamentul asistenților (`reguli.md`) și programul nu are un loc al lui pentru el: dacă organizația îl vrea scris, propun o pagină în cunoașterea ei. Nu-l cer la onboarding.

## Obiectele

Un **obiect** e un lucru pe care organizația îl primește, îl transformă sau îl predă în fluxul de valoare: un lead, o ofertă, o comandă, un produs, o factură. Intră într-o activitate și iese din ea, adesea în altă **stare** („lead calificat”, „ofertă trimisă”), cu criteriul după care ajunge în ea. Toate obiectele, cu legăturile dintre ele, sunt **obiectele organizației**. Un șir obișnuit, într-o organizație care vinde și produce: lead (necalificat → calificat) → ofertă (ciornă → trimisă → acceptată sau pierdută) → comandă (confirmată → planificată → livrată) → factură (emisă → încasată) → ce spune clientul după.

**Regulile:**

- Intrarea și rezultatul unei activități sunt obiecte, în stările lor: „Creare ofertă” primește un lead calificat și predă o ofertă în ciornă.
- Când rezultatul trece de la un rol la altul, are **criteriul de predare**: în ce condiții îl poate prelua următorul. Calitatea predărilor hotărăște o mare parte din rezultatul procesului; multe greutăți puse pe seama unui om vin dintr-o predare fără criteriu.
- Obiectele nu se definesc dinainte. Cresc din procese: fiecare proces scris aduce obiectele lui.
- Sensul unui obiect e al responsabilului procesului care îl face. Numele comune ale organizației sunt ale responsabilului organizației. Obiectele se schimbă ca orice parte a modelului, cu acordul omului.
- Obiectele folosesc întâi oamenilor (predări limpezi, același cuvânt pentru același lucru, omul nou care înțelege ce e un „lead calificat”), apoi sistemelor digitale (câmpurile unui CRM se aleg din obiecte și stări), apoi asistenților.

**Cum le strâng.** La fiecare proces scris:

1. Iau intrarea și rezultatul fiecărei activități și întreb ce lucru e și în ce stare: „ciorna ofertei, în Drive” e o ofertă în starea „ciornă”, ținută în Drive.
2. Caut în obiectele organizației (`node <program>/model.js obiecte`) unul cu același sens. Când un nume nou seamănă cu unul existent, întreb: „«oferta acceptată» e oferta din Ofertare?”. Celelalte nume sub care apare (cum îi spun oamenii, cum îi spune un sistem) merg la `alte_nume`.
3. Pentru fiecare stare nouă cer criteriul („când e un lead calificat?”). Fără criteriu, starea rămâne; programul nu o socotește gol, deci criteriul lipsă îl cer eu, ca întrebare.
4. La fiecare săgeată care trece de la o bandă la alta cer criteriul de predare.
   La o ofertă, reperul care contează e politica comercială: ce reducere poate da singur cel care negociază, ce marjă e protejată, când cere o analiză.
5. Scriu obiectul nou sau starea nouă doar după „da”.

## Baza de cunoștințe

Baza de cunoștințe e cunoașterea organizației, așa cum o văd oamenii: procesele și diagramele, procedurile, criteriile de decizie, obiectele, cum se țin întâlnirile. E aceeași pe care o folosesc asistenții. Când apare o problemă, întâi se vede ce spune ea și se completează ce lipsește; un răspuns dat o dată într-o discuție (un criteriu, o definiție) merită să ajungă acolo, nu să rămână doar în discuție.

## Ce a rămas nesigur

Nimic.
