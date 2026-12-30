---
id: founderos-v2-diagrama-procesului
date: 2026-11-17
status: working
scope: os/founderos
---

# Diagrama procesului: același model, în cuvinte și în imagine

Până la 1 dec. 2026 s-a numit „schema procesului”; numele e cel din metodologia 1.4 (hotărârea lui Liviu, 1 dec.). Cerută de Liviu pe 17 nov. 2026, după ce a văzut diagramele din SweetProcess: „oamenii înțeleg mult mai bine vizual decât scris; programele înțeleg mai bine scris. Tot ce avem scris să se reflecte în imagine și invers, cu clicuri pe imagine care duc la procedură și la pași. Eu vorbesc în chat și se creează sau se modifică schema.” E specificația întreagă a ideii, scrisă de arhitect; rândul ei e în [propuneri](propuneri.md). Nu se construiește până nu vede Liviu macheta.

## 1. Principiul

**Un singur model, două fețe.** Modelul scris (fișierele procesului, cu numele canonice) e adevărul. Diagrama e desenul lui, făcut de program de fiecare dată din model. Nimeni nu desenează și nimeni nu aranjează: nu există coordonate salvate sau un al doilea fișier al desenului. Orice schimbare făcută pe diagramă scrie modelul; orice schimbare a modelului se vede în diagramă. Din 19 dec. (hotărârea lui Liviu), o cutie se poate trage cu mouse-ul pe altă bandă: tragerea nu așază cutia, ci schimbă rolul activității, iar programul desenează din nou (punctul 3, „Cu mouse-ul”). Singurul lucru de așezare pe care îl ține modelul e ordinea benzilor, ca ele să nu se mute singure.

De ce: o diagramă desenată de mână (draw.io) rămâne în urmă față de procedură din prima săptămână. La SalesONE, legătura dintre diagrame și proceduri e doar numele.

## 2. Ce vede omul

Patru adâncimi, fiecare la un clic de cea dinainte.

1. **Harta proceselor.** Macroprocesele, cu procesele ca niște cutii și săgeți între procesele care se cheamă unul pe altul („Contractare client” → „Comandă”).
2. **Diagrama unui proces.**
   - Benzi orizontale pe rol, cu titularul și asistentul rolului la capătul benzii.
   - Un cerc la început, cu ce declanșează procesul. Când procesul pornește în mai multe feluri, câte un cerc pentru fiecare, pe banda celui care pornește, unul lângă altul; toate duc la prima activitate (metodologia 1.10).
   - Activitățile, în ordine, de la stânga la dreapta, fiecare în banda rolului ei. Pe cutie: numele și semnul felului de lucru (om, om cu asistent, asistent).
   - Deciziile ca romburi, cu întrebarea și ieșirile scrise pe săgeți.
   - Subprocesul ca o cutie cu margine dublă, cu numele, condiția și responsabilul lui. La clic se desface pe loc și își arată activitățile; la al doilea clic se strânge.
   - Sfârșiturile, cercuri cu margine groasă: unul pentru rezultatul procesului („contract semnat”), altele pentru ieșirile fără rezultat („client pierdut”). Stau pe banda unde s-a petrecut ultimul lucru: la client, după un mesaj primit sau o decizie a lui; la rol, după o activitate.
   - Procesul chemat, căruia îi așteptăm rezultatul: o cutie cu margine groasă, cu numele lui și cine răspunde, pe banda subțire „Alte procese”, care apare doar când e nevoie. Rolurile din el nu primesc bandă aici; un clic deschide diagrama lui (metodologia 1.11).
   - Trimiterea la alt proces, ca o cutie de alt fel, care duce la diagrama acelui proces.
   - Banda celor din afară (clientul, furnizorul), ori de câte ori pornesc, primesc, sunt așteptați sau hotărăsc ceva. Ce primesc e un plic sau un obiect pe banda lor. Săgeata punctată are un singur înțeles: ce pleacă la cineva din afară.
3. **Activitatea.** Clic pe o cutie deschide alături pașii, procedura, rolul cu titularul și asistentul, felul de lucru, termenul și uneltele.
4. **Pasul**, cu partea lui din procedură.

**Aceeași pagină are două vederi, „Listă” și „Diagramă”**, alese de om, ca prima pagină. Lista e cea de azi. Pe telefon, diagrama curge de sus în jos.

**Semne pe diagramă, toate cu explicație la cerere:**
- „nou” sau „schimbat”, pe ce a atins ultima schimbare, cu trimitere la observația sau proiectul din care vine;
- un punct cu numărul observațiilor deschise despre acea activitate: fondatorul vede unde doare procesul;
- „?” acolo unde modelul are un gol (mai jos, punctul 4).

Fără date de caz pe diagramă. Când va exista tranșa B, câte cazuri stau la fiecare activitate.

## 3. Cum se schimbă

Patru căi, toate ajung în același model.

1. **Vorbind.** Lângă diagramă, omul scrie sau dictează ce vrea, în cuvintele lui: „după ofertă, dacă clientul vrea reducere mai mare de 10%, aprobă Mădălina”. Asistentul rolului schimbă modelul. Diagrama arată **propunerea** înainte să fie păstrată: ce apare, verde; ce dispare, tăiat; ce se schimbă, marcat. Omul apasă „Păstrează” sau „Renunță”, ori spune mai departe ce nu e bine. Până la „Păstrează”, modelul organizației nu e schimbat pentru ceilalți.
2. **Arătând.** Un clic pe o cutie, pe o săgeată sau pe locul dintre două cutii spune asistentului despre ce e vorba; omul scrie doar ce vrea acolo („mută asta înaintea cotației”, „aici mai e un pas”). Nu există formular de editare a procesului (hotărârea din 17 nov. rămâne): gesturile de mai jos schimbă doar cine face o activitate, numele ei și locul ei în șir.
3. **Cu mouse-ul** (hotărârea lui Liviu, 19 dec., după macheta gesturilor: „Mutam prin drag and drop … lane-urile rămân la fel, se mișcă doar dreptunghiul … redenumirea prin dublu click … la click pe dreptunghi se deschide [sertarul] ca și până acum … în plus … ștergere și redenumire … și mutare pe altă bandă”). Patru gesturi, fără reordonare:
   - **Trasă pe altă bandă:** activitatea trece la rolul benzii; ordinea activităților, deci legăturile, rămâne. Pe banda celor din afară nu se lasă. Se trage doar o activitate, nu o decizie, un subproces sau un sfârșit.
   - **Redenumită:** dublu clic pe cutie, sau „Redenumește” în sertar.
   - **Adăugată** la un „+” dintre două cutii: numele și cine o face; restul (pașii, procedura, ce primește și ce dă) se scrie apoi, cu asistentul. Unde „+” nu are un loc limpede în șir (lângă o fază strânsă, după un sfârșit), se adaugă vorbind.
   - **Ștearsă**, din sertar. Ce s-ar strica se face vorbind: o activitate cu decizie (ieșirile ei duc undeva), singura activitate a unui subproces, cea după care pornește un subproces. Când un subproces se întoarce la ea, omul alege unde se întoarce de acum.
   Clicul simplu deschide sertarul, ca până acum; „Mută pe altă bandă” e și acolo, pentru un rol care n-are încă bandă. Fiecare gest face sau continuă propunerea omului, ca vorbind, cu „Înapoi un pas”, „Păstrează” și „Renunță”. **Benzile nu se mută singure:** la fiecare gest, programul scrie în proces ordinea benzilor pe care o vedea omul (`benzi`), iar cât e deschisă propunerea, o bandă golită rămâne pe locul ei. Nu pe telefon (diagrama curge de sus în jos, într-o singură bandă) și nu în Zona de lucru.
4. **În scris**, din chat sau din fișier, ca până acum.

**Dintr-o diagramă existentă.** Omul aduce o imagine (o diagramă veche, o poză cu o tablă, un export draw.io). Asistentul o citește și scrie ciorna procesului, care apare ca diagramă, cu „?” unde imaginea nu spune destul. O cutie desenată pe banda clientului e o pornire, o primire sau o decizie, niciodată o activitate; când nu se vede care, devine „?”. Așa intră în founderOS diagramele pe care organizația le are deja.

**Cine nu are dreptul să schimbe modelul** scrie o observație direct de pe cutie.

## 4. Oamenii nu dau intrări, ieșiri și condiții limpezi

Programul nu le cere. Asistentul scrie ce a înțeles și lasă gol ce nu știe, iar diagrama arată golurile ca „?”:

- o activitate fără rol, sau un rol fără titular;
- o decizie cu o singură ieșire („și dacă nu?”);
- o ramură care nu spune unde se întoarce;
- un subproces fără responsabil sau fără condiție;
- o activitate autonomă fără uneltele ei.

Un clic pe „?” pune întrebarea, una singură, în cuvinte obișnuite („Ce se întâmplă dacă clientul nu acceptă cotația?”). Un proces cu goluri e un proces valid: se poate citi, discuta și lucra. Golurile se arată, nu opresc deschiderea unui caz (hotărârea din raportul 33a: nicio frână fără incident, §18); cele care ar opri un caz în drum („cine face?”, „unde duce ieșirea?”) au „?” pe diagramă, celelalte stau la „De lămurit”.

Pe lângă golurile calculate, asistentul își marchează ce a ghicit (`nesigur`, cu întrebarea lui): tot „?” pe diagramă. Răspunsul omului pleacă la asistent, ca schimbare pe aceeași propunere.

## 5. Ce se adaugă la formatul procesului

Doar adăugiri; un proces scris azi rămâne valid și se desenează.

1. **Subprocesul** (precizarea lui Liviu, 17 nov.): e ca un proces care stă cu totul în interiorul procesului și are, de regulă, alt responsabil. Primește `responsabil` (un rol) și `rezultat` (rezultatul lui intermediar), pe lângă condiția în cuvinte, locul din care pleacă și activitățile lui.
2. **Sfârșiturile.** Procesul își numește sfârșiturile: rezultatul lui și ieșirile fără rezultat („client pierdut”). O ramură poate duce la un sfârșit.
3. **Decizia.** O activitate poate avea o decizie: întrebarea, cine o ia (un rol sau cineva din afară) și ieșirile ei. Fiecare ieșire spune unde duce: mai departe, la un subproces, la un sfârșit sau la alt proces. Programul nu evaluează condiții: la închiderea taskului, omul sau asistentul alege ieșirea dintre cele scrise.
4. **Trimiterea la alt proces**, la un sfârșit sau la o ieșire: cazul se încheie aici și se deschide unul în procesul numit.
5. **Cei din afară.** Procesul numește pe cine așteaptă (clientul, furnizorul). O activitate sau o decizie poate fi „în așteptarea” unuia dintre ei.
6. **Granița cu cei din afară** (30 dec., metodologia 1.10). Procesul poate avea mai multe declanșatoare, fiecare cu cine îl pornește. O activitate spune ce trimite și cui; la fel o ieșire a unei decizii, ca gest mic al celui care încheie activitatea. Un subproces se poate încheia cu un sfârșit, fără o decizie. Cei din afară nu au activități.
7. **Procesul chemat** (30 dec., metodologia 1.11). Procesul numește procesele pe care le cheamă: de unde, când, unde se întoarce și ce primește cineva din afară de la ele. Întrebarea care îl desparte de subproces: „Lucrul acesta ar exista și fără procesul de față?”

**Nu acum:** activitățile în paralel. Rămân scrise în cuvinte; ștafeta de azi e una după alta.

Sistemul de lucru de bază urmează aceste adăugiri: în Zona de lucru, la „Gata”, omul primește întrebarea deciziei cu ieșirile ca butoane.

## 6. Cum desenează programul

- **Așezare automată și stabilă.** Același model dă mereu același desen, iar o schimbare mică în model mută puțin în desen. Benzile sunt rolurile, în ordinea în care apar; coloanele sunt pașii procesului; o ramură coboară sub locul din care pleacă și se întoarce unde spune modelul.
- **Desenul e text al paginii** (SVG), nu o imagine: se poate căuta, mări, citi de pe telefon și apăsa.
- **Se poate scoate** ca imagine sau pe hârtie, pentru oamenii care nu au founderOS.
- **Fără pas de compilare** (§18). O bibliotecă mică de așezare, copiată în pachet, doar dacă așezarea proprie nu ajunge.
- **Cum a fost.** Diagrama poate arăta procesul de la o dată din trecut și ce s-a schimbat de atunci, din istoricul locului.

## 7. Scenariile

1. Mădălina deschide „Contractare client” și comută pe „Diagramă”: vede benzile, ramurile și cele două sfârșituri.
2. Apasă pe „Cotație”: pașii și procedura apar alături.
3. Apasă pe subprocesul „Dimensiune specială”: se desface, cu responsabilul lui și cu întoarcerea la „Contract”.
4. Liviu scrie: „după ofertă, dacă clientul vrea reducere mai mare de 10%, aprobă Mădălina”. Apare propunerea, cu decizia și activitatea nouă în verde. O păstrează.
5. Liviu scrie ceva neclar: „și mai e treaba cu mostrele”. Asistentul pune o cutie „Mostre” cu „?” la rol și la loc și îl întreabă un singur lucru.
6. Andreea, care nu poate schimba modelul, scrie o observație de pe cutia „Aprobare logo”. Pe diagramă apare punctul observației.
7. Liviu aduce diagrama veche a contractării, ca imagine. Primește ciorna procesului ca diagramă, cu patru „?”.
8. Cineva schimbă fișierul procesului din chat. Diagrama arată schimbarea la următoarea recitire, cu semnul „schimbat”.
9. Un proces scris înaintea acestor adăugiri se desenează ca un șir de activități, cu ramurile lui.
10. În Zona de lucru, Cristina închide taskul „Cotație” și alege ieșirea „clientul nu acceptă”: cazul se închide ca „client pierdut”.
11. Mădălina scoate diagrama ca imagine și o trimite unui coleg nou.
12. Fondatorul se uită la diagrama de acum trei luni și vede ce s-a schimbat.
13. (19 dec.) Mădălina trage „Machetă” de pe banda operatorului de personalizări pe a specialistului de packaging. Benzile stau pe loc; „Machetă” e marcată „schimbat”, cu săgețile ei. Dublu clic pe „Primirea cererii” și o numește „Primirea comenzii”. La „+” dintre „Calculul prețului” și „Machetă” adaugă „Verificarea stocului de cutii”, la operatorul de comenzi. Apasă „Înapoi un pas”, apoi o adaugă din nou și apasă „Păstrează”.
14. (19 dec.) Andreea vrea să șteargă „Trimiterea ofertei”: pe ea stă decizia clientului, deci sertarul îi spune s-o șteargă vorbind. Șterge „Predarea în producție” și trimite propunerea ca observație.

## 8. Ordinea propusă

1. Macheta, pe „Contractare client” de la SalesONE, cu desenul făcut de cod dintr-un model, nu de mână.
2. După aprobarea lui Liviu: formatul (punctul 5) în specificație și în program, cu testele lui.
3. Diagrama în aplicația founderOS: citire, clicuri, cele două vederi.
4. Schimbarea vorbind și arătând, cu propunerea de păstrat.
5. Aducerea unei diagrame existente dintr-o imagine; „cum a fost”.

Starea (17 nov.): pașii 1–5 sunt construiți (rapoartele 31a, 33a, 34a).

## 10. Ce a hotărât Liviu după machetă (17 nov., noaptea)

Macheta e `lucru/machete/f-schema-procesului.html`, cu raportul 31a. Liviu a cerut diagrama în aplicația de bază, integrată cum trebuie, nu pe jumătate.

1. **Mărimea nu e o problemă.** La calculator, diagrama crește spre dreapta cât e nevoie; pe telefon, în jos. Nu se strânge ca să încapă într-o privire.
2. **Benzile rămân** cum sunt în machetă, cu a clientului cu tot.
3. **Fazele procesului** intră: un grup de activități la rând, cu nume („Descoperire”: D1–D3), care se poate strânge într-o cutie. Implicit, toate sunt desfăcute. Numele e „fază”, nu „etapă”: etapa e a proiectului, în metodologie.
4. **Omul întâi, pe rânduri**: „Liviu, cu asistentul Scotty (asistentul rolului Specialist packaging)”. Înlocuiește formularea „rolul în față” din aceeași zi. La clic, omul și asistentul apar în două casete separate, ca acum.

Hotărâte de arhitect, cu propunerile din raportul 31a:
5. „Păstrează” e al administratorilor; alt membru trimite propunerea ca observație, cu schimbarea atașată.
6. „?” pe diagramă apare doar la golurile care opresc lucrul; celelalte stau într-o listă „de lămurit”, la cerere.
7. Formatul primește și: `nesigur` (ce a ghicit asistentul), procedura împărțită pe pași, eticheta scurtă a subprocesului, istoricul ultimei schimbări pe activitate, „în așteptarea” cuiva din afară și cine ia decizia. `dupa` rămâne pentru subprocesele fără decizie.

## 9. De hotărât după machetă

1. Dacă diagrama se arată și în Zona de lucru, la un caz, cu locul în care a ajuns cazul.
2. Dacă banda celor din afară rămâne sau acțiunile lor stau doar ca text pe săgeți.
3. Dacă „Păstrează” cere un al doilea om la procesele altuia.
