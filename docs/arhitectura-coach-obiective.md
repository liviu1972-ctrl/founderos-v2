---
id: founderos-v2-arhitectura-coach-obiective
date: 2026-12-12
status: hotarat
scope: os/founderos
---

# Coach-ul și obiectivele omului: imaginea întreagă

Cererea lui Liviu (12 dec.): locul personal are „Ariile vieții” și „Proiectele mele”, dar oamenii nu le completează, fiindcă nu știu ce să pună. Onboardingul a mers fiindcă era un proces de urmat. Vrea același lucru aici, pe procesul Mădălinei de identificare a obiectivelor, ca modul opțional, separat de program. Hotărârile lui din discuție sunt în [propuneri](propuneri.md) (12 dec.) și la punctul 15; alegerile arhitectului, la punctul 16. Macheta paginii: `lucru/machete/r-cercul-vietii.html`.

**Liviu a confirmat alegerile de la punctul 16 (14 dec.), iar Mădălina a dat definițiile Mizei și Misiunii (punctul 6). Nimic nu e construit.** Construcția începe la cuvântul lui Liviu, după ce arhitectura intră în specificație.

## 1. Pe scurt

1. **Cine te conduce:** coach-ul, al doilea agent personal al omului (`personal-coach`), prevăzut de metodologie (Partea IV; 1.6 adaugă Miza și Misiunea) și de specificație (§3). Vine dintr-un pachet de rol, după rețeta de azi, instalat doar de cine vrea.
2. **Cum începe:** cu onboardingul coach-ului, care e „al doilea onboarding”: Miza, Misiunea, ariile vieții și ce cuprinde fiecare.
3. **Ce urmează:** în fiecare an, un proiect „Obiectivele <anului>”, cu patru livrabile: harta vieții, inventarul anului încheiat, intențiile și obiectivele anului, obiectivele trimestrului. Apoi, din trei în trei luni, trimestrul următor.
4. **Unde rămâne:** în ce are deja locul personal. Ariile sunt ariile, intenția e direcția ariei, obiectivul anului e obiectivul ariei, obiectivul unui trimestru e un proiect sub arie. Fișe nu există.
5. **Cuvinte noi:** două, Miza și Misiunea, ale omului, în profilul lui. Atât.
6. **Unde vezi:** cercul vieții, în capul paginii „Proiectele mele” (punctul 8), cu Miza în centru și ariile în jur; se umple cât vorbești cu coach-ul în chat. Cercul e al programului și arată ariile oricui, cu sau fără coach.
7. **Cum lucrează coach-ul:** întreabă, arată ce vede în date și propune; omul scrie și hotărăște. Nimic nu se scrie fără vorbele omului. Orice poate rămâne pe jumătate și se reia.
8. **Ce se construiește în program:** puțin. Două rânduri în profil, cercul din „Proiectele mele” și patru potriviri mici pentru al doilea agent personal (punctul 11). Niciun element nou, niciun fel nou de pachet, niciun zid între agenți.

## 2. De unde pornim

**Procesul Mădălinei** („Proces de identificare obiective”, în Drive, folderul „Obiective 2027”) are patru fișe:

| Fișa | Ce face omul | Cu ce rămâne |
|---|---|---|
| 1. Ariile vieții | Își identifică și definește ariile, în jurul Mizei | Harta vieții, așa cum o trăiește acum |
| 2. Inventarul spațiului personal | Privește anul încheiat, pe fiecare arie, apoi anul întreg | Realitatea din care pornește |
| 3. Intențiile anului | Se reconectează la Misiune și Miză, alege două-trei arii, formulează intenția, obiectivul anual și cel pe primul trimestru | Direcțiile anului și prioritățile trimestrului |
| 4. Obiectivul prin metoda excedentului | Pentru fiecare obiectiv de trimestru: ce creează, pe ce se bazează, rezultatul vizibil, primul pas, acțiunea repetabilă, verificarea, revizia de la sfârșit | Un plan pentru fiecare obiectiv de trimestru |

**Ce arată trei fișe completate de oameni** (toate Fișa 1; fișele 2–4 nu le-am văzut completate, deci acolo proiectez din șablon):

- Miza e scrisă în unu până la trei cuvinte; oamenii o aveau dinainte.
- Fiecare are 6–7 arii, cu nume apropiate; toți despart vocația de munca de zi cu zi.
- Coloana „Ce cuprinde această arie” e aproape goală: una sau două arii din șase-șapte.
- Cercul nu l-a desenat nimeni.

Concluzia: oamenii numesc ușor ariile și se opresc la definirea lor. Acolo e nevoie de cineva care întreabă și propune.

**Ce are locul personal azi** (specificația §7, §13; rapoartele 160 și 161):

- „Proiectele mele”, cu „Ariile vieții” (în date, `strategie`) și proiectele de sub ele; goală la început, cu „Arie nouă” și „Proiect nou”.
- Aria are deja direcție, obiectiv cu măsură, țintă și orizont, „De ce” și revizuire (lunar, trimestrial, semestrial, anual). Pe ecran apar doar numele și direcția (hotărârea din 29 nov.).
- Proiectul are obiectiv, început, termen, condiții de finalizare, livrabile și taskuri; un om îl închide, cu o decizie scrisă. Agentul poate pregăti un proiect din vorbele omului, iar omul îl pornește cu un gest (§13, „Lucrul pregătit”).
- Profilul omului (`cunoastere/profil/`) și panoul „Ce a învățat … despre tine”, care se umple lângă chat.

**Ce are v1 și ce luăm** (regula din §15):

- *Ce are v1:* rolul „Coach personal” (`roles/coach.md`), doar ca text de rol: obiectivele personale, obiceiurile, energia, tiparele, reflecția, cu revizie trimestrială; trei roluri sub el (Sănătate & Energie, Familie & Relații, Învățare); modelul GROW. Cod și teste are doar pentru memoria privată a rolurilor. Niciun mecanism de obiective.
- *Ce luăm:* felul de lucru („întrebări, nu predici”; nicio concluzie despre om fără confirmarea lui; nu e terapeut și nu e medic) și revizia din trei în trei luni.
- *Ce schimbăm și de ce:* cele trei roluri de sub el nu se aduc, fiindcă un agent în plus e un cost pentru om, iar coach-ul lucrează singur cu toate ariile. GROW nu se aduce: frameworkul se face pe metodele Mădălinei, acolo unde ea are o metodă. Zidul memoriei private nu se aduce (punctul 9).

## 3. Imaginea întreagă

```text
        OMUL (Ilinca)                      LOCUL PERSONAL
   ┌──────────────────────┐        ┌────────────────────────────────────┐
   │ vorbește în chat     │        │ profilul: Miza, Misiunea           │
   │ cu coach-ul (Deanna) │──────▶ │ ariile vieții: ce cuprinde,        │
   │                      │ scrie  │   direcția, obiectivul anului      │
   │ vede lângă chat      │ doar   │ proiectul anului: 4 livrabile      │
   │ „Cercul vieții”      │◀────── │ proiectele trimestrului, sub arii  │
   └──────────────────────┘ arată  │ taskuri cu zi                      │
              ▲                    └────────────────────────────────────┘
              │ o dată pe lună                     │ contextul treburii
   ┌──────────────────────┐                        ▼
   │ rutina coach-ului:   │        ┌────────────────────────────────────┐
   │ verificarea          │        │ asistentul (Ada), zi de zi: când   │
   │ obiectivelor         │        │ lucrează la un task, primește      │
   └──────────────────────┘        │ direcția și obiectivul ariei       │
                                   └────────────────────────────────────┘
```

Coach-ul și metoda vin din pachet. Ariile, proiectele, profilul și pagina sunt ale programului și există și fără el.

## 4. Coach-ul: pachetul

Un pachet de rol, `personal-coach`, făcut în locul pachetelor după rețeta 3 (procesul `pachet-nou`), publicat cu tag. Instalarea într-un loc personal merge azi fără cod nou (raportul 160, A).

| Piesa | Ce conține |
|---|---|
| `rol/fisa.md` | `id: personal-coach`, funcția „Coach personal”, personajul și vocea (omul le schimbă la prima întâlnire, ca la asistent), mandatul de mai jos |
| `rol/biblioteca/` | Cartea de referință: procesul Mădălinei, cu cele patru fișe, întocmai, cu autoarea în antet (`putere: sfatuieste`, `se_verifica: niciodata`) |
| `rol/cunoastere/` | Cum conduce coach-ul (punctul 5); unde scrie fiecare lucru (punctul 6); cum arată un an (punctul 7) |
| Golurile, „[de aflat: …]” | Cum își descoperă omul Miza; cum își descoperă Misiunea; obiceiurile și energia. Rămân goale până le scrie Mădălina; o versiune nouă a pachetului le aduce |
| `rol/indrumari/onboarding.md` | Al doilea onboarding (punctul 7.1) |
| `rol/organizatia.md` | Formularul cerut de rețetă: aici, doar starea onboardingului și ritmul ales de om. Numele fișierului rămâne cel al rețetei; omul nu îl vede |
| `rol/verificari.md` | „Ce verific și când”: verificarea lunară |
| `procese/personal-coach-verificarea-obiectivelor/` | Rutina lunară (punctul 7.4) |

**Mandatul:**

- *Singur:* verificarea lunară (citește locul personal și îi scrie omului); pregătirea unui proiect ca propunere.
- *Doar cu omul:* orice scriere în arii și în profil. Pornirea și închiderea unui proiect le face omul, în aplicație.
- *Niciodată:* nu trimite nimic altcuiva; nu scrie în organizații; nu pune diagnostice; la semne de epuizare sau de boală recomandă un specialist și se oprește acolo.

**Condiția pachetului**, spusă la prima întâlnire, ca fapt, nu ca întrebare: coach-ul lucrează cu toate ariile vieții, și cu familia și sănătatea, și poate citi toate sursele omului despre ele, oricare ar fi alegerea făcută pentru asistent. Cine nu vrea asta nu instalează pachetul. Alegerea se scrie pe un rând în `surse.md`.

## 5. Cum lucrează coach-ul cu omul

Hotărârea lui Liviu: nici formular completat doar de om, nici ceva făcut de agent și doar confirmat. La fiecare întrebare a metodei, ordinea e aceeași:

1. **Întreabă.** Un singur lucru pe mesaj. Omul răspunde cu vorbele lui.
2. **Arată ce vede**, ca întrebare, nu ca verdict: „În calendar văd 14 weekenduri la munte. Țin de «Sănătate» sau e altă arie?”
3. **Propune** o formulare doar când omul o cere sau s-a oprit. Propunerea se vede ca propunere și nu se scrie nicăieri până nu o spune omul.
4. **Scrie** doar ce a spus sau a confirmat omul, cu „(spus de om, data)” la rândurile din profil.
5. **Lasă gol.** „Nu știu încă” e un răspuns bun: locul rămâne gol, se merge mai departe și se revine. Nimic nu oprește pasul următor.

Ce citește ca să poată arăta: locul personal (proiectele, livrabilele și taskurile anului, pe arii), calendarul anului și, la nevoie, emailul, prin căutări țintite pornite de la ce spune omul. Nu face o citire în masă, ca la vocea asistentului. Despre alți oameni ține minte doar ce spune omul; nimic despre sănătatea sau conflictele altora.

Programul ajută la descoperire prin pasul 2: omul vede în datele lui lucruri pe care nu le-ar fi scris singur.

## 6. Unde ajunge fiecare lucru

| În procesul Mădălinei | În locul personal | Cum |
|---|---|---|
| Aria vieții | Aria vieții (`strategie`) | Numele; „ce cuprinde” e descrierea ei |
| Miza, Misiunea | Profilul: secțiunea „Miza și Misiunea” din `profil.md` | Două rânduri, cu vorbele omului |
| Aria Spirituală | Centrul cercului | E Miza; nu e un rând între arii |
| Cercul vieții | Capul paginii „Proiectele mele” | Se desenează singur, din arii și din Miză |
| Inventarul anului | Livrabilul „Inventarul lui <an>” al proiectului anului | Textul, pe arii, apoi sinteza anului |
| „De ce aleg această arie” | „De ce” al ariei | Două-trei rânduri, cu trimitere la inventar |
| Intenția anuală | „Direcția” ariei | „În 2027 aleg să … astfel încât …” |
| Obiectivul anual | Obiectivul ariei | Cu orizontul la 31 decembrie și revizuire trimestrială |
| Obiectivul trimestrului | Un proiect sub arie, pregătit de coach | Obiectivul, începutul și termenul trimestrului |
| Rezultatul vizibil | Condițiile de finalizare ale proiectului | |
| Primul pas | Un task cu zi, în proiect | |
| Acțiunea repetabilă | Un livrabil al proiectului, cu criteriul lui („de trei ori pe săptămână, 12 săptămâni”); dacă o poate face un agent, o rutină | Coach-ul întreabă de ea la verificare |
| Verificarea pe parcurs | Rutina lunară a coach-ului și, dacă omul vrea mai des, taskuri cu zi | |
| Revizia de la sfârșitul trimestrului | Închiderea proiectului, cu decizia scrisă de om | E regula de azi a proiectului |
| Excedentul, felurile de a fi, 5D | Întrebările coach-ului, din carte; răspunsurile, în textul proiectului, la „Cum am gândit obiectivul” | Nu sunt câmpuri |

**Miza și Misiunea, în cuvintele Mădălinei** (14 dec.; intră întocmai în metodologie și în cartea din pachet):

| | Definiția | Întrebarea-cheie |
|---|---|---|
| **Miza** | Ceea ce contează profund pentru mine și dă sens alegerilor mele. Ocupă centrul cercului ariilor vieții și îmi servește drept criteriu când aleg ce merită atenția și energia mea. | Ce contează pentru mine în toate ariile vieții? |
| **Misiunea** | Contribuția pe care aleg să o aduc în mod constant, prin felul meu de a fi și prin ceea ce creez. Exprimă cum dau formă Mizei mele în viața de zi cu zi, în relații și în proiectele pe care le construiesc. | Cum aleg să contribui și ce vreau să devină posibil prin contribuția mea? |

Pe scurt: Miza exprimă ce contează pentru mine; Misiunea, cum aleg să dau viață acelui lucru prin contribuția mea. De aici ies două lucruri pentru construcție: Miza e criteriul după care se aleg ariile anului (coach-ul o aduce în discuție la alegere), iar cele două întrebări-cheie sunt ce întreabă coach-ul când omul nu le are încă scrise.

Trei lucruri se citesc din date, fără câmp nou:

- **Aria aleasă pentru anul acesta** e aria cu obiectiv și cu orizontul în anul în curs.
- **Proiectul trimestrului** al unei arii e proiectul de sub ea cu termenul în trimestrul în curs.
- **Unde a ajuns omul** se vede din ce e scris, nu dintr-o stare ținută separat: ce arii au descriere, care au direcție și obiectiv, câte livrabile ale proiectului anului sunt acceptate.

Față de rândul din propuneri, o îndreptare: acțiunea repetabilă a omului nu e un proces pornit de om. Un obicei nu are cazuri și activități; e un livrabil cu criteriul lui.

## 7. Anul

### 7.1 Onboardingul coach-ului (o dată)

Un pas pe mesaj, cu numărătoarea la vedere, ca la asistent. Starea lui stă în formularul coach-ului, câte un rând pe pas.

1. **Cine sunt și cum lucrăm.** Numele și vocea; condiția pachetului; ce rămâne între om și coach (punctul 9). Coach-ul deschide „Cercul vieții” lângă chat.
2. **Miza și Misiunea.** Omul le spune, dacă le are. Dacă nu, coach-ul pune o dată întrebarea-cheie a fiecăreia (punctul 6); „nu știu încă” le lasă goale și se merge mai departe. O metodă întreagă de descoperire vine cu o versiune viitoare a pachetului.
3. **Ariile.** Omul le numește. Coach-ul arată ce vede (ariile deja făcute, organizațiile și proiectele din profil, unde merge timpul în calendar) și întreabă ce lipsește.
4. **Ce cuprinde fiecare arie.** Câte o arie pe mesaj; coach-ul propune din date, omul scrie. Aici s-au oprit oamenii din exemple.
5. **Ritmul.** Când se fac obiectivele (acum sau la o zi aleasă) și pornirea verificării lunare. Coach-ul pregătește proiectul anului.

La sfârșit scrie `onboarding: incheiat` și lasă un task cu zi pentru pasul următor.

### 7.2 Proiectul anului

Un proiect, „Obiectivele 2027”, fără arie, pregătit de coach și pornit de om, cu patru livrabile:

| Livrabilul | Se acceptă când |
|---|---|
| Harta vieții | Ariile sunt numite și omul spune că harta arată viața lui de acum |
| Inventarul lui 2026 | Fiecare arie are inventarul ei, iar anul are sinteza |
| Intențiile și obiectivele anului | Două-trei arii au direcție, „De ce” și obiectiv pentru 2027 |
| Obiectivele trimestrului 1 | Fiecare arie aleasă are proiectul ei pe trimestru, pornit |

De ce proiect, și nu proces cu caz: livrabilele se lucrează în orice ordine, rămân în lucru cât e nevoie și se reiau; omul le acceptă el, cu un gest; bara „2 din 4” e numărătoarea pe care a avut-o la onboarding; proiectul stă în „Proiectele mele”, exact pagina care era goală. Un caz ar merge în ordine fixă, din task în task, iar taskurile unui caz nu se văd în locul personal fără Zona de lucru.

Reprizele sunt scurte, de 10–15 minute. La inventar, câte o arie pe repriză; omul poate pune fiecare repriză ca task cu zi.

### 7.3 Trimestrul

Pentru fiecare arie aleasă, coach-ul trece cu omul prin întrebările metodei și **pregătește** un proiect (`proiect.js pregateste`): obiectivul, în cuvintele omului, termenul la sfârșitul trimestrului, condițiile de finalizare, livrabilele, primul task. Omul corectează ce vrea și apasă „Pornește proiectul”. Până atunci, proiectul e o propunere.

La sfârșitul trimestrului, omul închide proiectul cu decizia lui: ce a creat, ce a înțeles, ce continuă. Apoi se pregătesc proiectele trimestrului următor.

### 7.4 Verificarea lunară

O rutină a coach-ului, `personal-coach-verificarea-obiectivelor`, în prima zi a lunii. Citește doar locul personal, deci rulează și în cloud. Scrie pagina verificării, în cazul ei, cu cel mult cinci rânduri și o întrebare:

- în orice lună: ce a înaintat și ce a stat, pe ariile alese;
- în prima zi a unui trimestru: „Trimestrul s-a încheiat. Închidem proiectele și alegem ce urmează?”;
- pe 1 decembrie: „Pregătim anul următor? Începem cu inventarul.”, cu proiectul „Obiectivele 2028” scris ca propunere în pagină.

Trei lucruri aflate la construcția pachetului (raportul 166), lăsate cum le are programul, fără drepturi noi pentru rulări:

- **La om ajunge un singur rând**, rezultatul rulării: ce e mai important și întrebarea. Pagina întreagă o deschide coach-ul la prima discuție. În cloud, rândul rămâne în task și pe placă: emailul către om îl au doar rulările asistentului.
- **O rulare fără om nu are comanda proiectelor**, deci nu pregătește singură niciun proiect. Proiectul anului următor și proiectele trimestrului le pregătește coach-ul în discuția cu omul, din pagina verificării.
- **Proiectul îl închide omul, în aplicație**, la „Închide proiectul”, cu decizia scrisă de el. Coach-ul îl ajută să o pună în cuvinte; nu o scrie în numele lui.

Vine oprită, în probă, și o pornește onboardingul. Luna nu se poate alege azi la o rutină trimestrială sau anuală (raportul 160, E), de aceea e una singură, lunară, care știe ce lună e.

### 7.5 Cine intră în cursul anului

Cine instalează coach-ul în mai face „Obiectivele 2026”: inventarul de la începutul anului până acum, obiectivul ariilor cu orizontul la 31 decembrie și proiecte doar pentru trimestrele rămase. De la anul următor, toate patru.

### 7.6 Anul următor

Proiectul nou are aceleași patru livrabile. Harta se revede, nu se reface: ariile sunt deja acolo. Aria nu se încheie: primește un obiectiv nou, cum spune metodologia despre strategia unui domeniu. Inventarul de anul trecut rămâne în proiectul lui, închis.

## 8. Cercul vieții, capul paginii „Proiectele mele”

O pagină a aplicației founderOS din locul personal, făcută după tiparul panoului „Ce a învățat … despre tine” (raportul 161, B).

- **Ce arată:** Miza în centru; ariile pe un inel în jur, cu numele mare și trei semne mici: definită, cu obiectivul anului, cu proiect pe trimestru. Ariile alese ies în față. Lângă cerc, un singur card, „Urmează”, cu pasul următor într-o propoziție și rândul proiectului anului („Obiectivele 2027 · 2 din 4”).
- **La clic pe o arie:** ce cuprinde, direcția, obiectivul anului cu termenul, proiectul trimestrului cu bara lui și „Discut cu <coach>”.
- **Lângă chat:** aceeași pagină, îngustă, fără meniu. Se recitește la câteva secunde și animă doar ce s-a schimbat, deci omul vede cercul umplându-se cât vorbește.
- **Unde stă:** cercul e capul paginii „Proiectele mele”, în locul listei „Ariile vieții”; proiectele rămân dedesubt, grupate pe arii, ca azi (hotărârea lui Liviu, 14 dec., varianta B a machetei). Nu e o pagină aparte în meniu. Lângă chat se deschide singur, îngust, fără meniu și fără lista proiectelor.
- **Fără coach:** pagina arată ariile și Miza oricui. Ariile se fac de mână sau cu asistentul; „Discut cu …” duce la asistent.
- **Datele:** ariile și proiectele sunt deja în ce primește pagina; Miza și Misiunea vin prin citirea profilului, care e în contract.
- **Desenul:** SVG scris de mână, cu așezarea pe unghiuri într-o funcție pură, cu test. Fără bibliotecă.

Pagina arată obiectivul ariei, pe care hotărârea din 29 nov. îl ținea în afara ecranului în locul personal. Rămâne ascuns în lista din „Proiectele mele”; se vede doar în detaliul ariei din cerc.

**Hotărât de arhitect la construcție** (raportul 167; de spus lui Liviu):

- **Anul cercului.** Cercul arată anul și trimestrul de azi. Excepția: cât e deschis proiectul „Obiectivele <anul următor>”, cercul arată anul următor, trimestrul 1. Altfel, în decembrie, ariile abia alese pentru anul următor n-ar avea niciun semn.
- **„Ce cuprinde” în formulare.** „Arie nouă” și „Schimbă” au, în locul personal, câmpul „Ce cuprinde”, separat de direcție. Fără el, omul fără coach n-ar putea face de mână primul semn al unei arii, iar „Schimbă” putea șterge descrierea. Lista de sub cerc arată tot doar numele și direcția (hotărârea din 29 nov.).
- **„Discut cu <agent>”** pornește discuția adevărată din pagină, cu subiectul cercului pus în față; butonul spune doar numele agentului.
- **Fără rândul „Ultima verificare”** din machetă: pagina verificării lunare nu e în datele pe care le primește pagina. Se poate adăuga când rutina a rulat la oameni reali.
- **O arie „rămasă în urmă”** e una cu proiectul trimestrului în care livrabilele acceptate sunt cu mai mult de un sfert sub cât a trecut din trimestru.

## 9. Coach-ul și asistentul

**Cine răspunde.** Regula de azi (§7): omul numește agentul în primul mesaj („Deanna, hai să continuăm”) sau sesiunea anunță „De asta se ocupă Deanna”. „Discut cu Deanna” din pagină pornește discuția cu numele lui în față. Așa discuția ajunge în memoria coach-ului, nu a asistentului.

**Ce primește asistentul.** Direcția și obiectivul ariei și proiectul cu livrabilele lui, când lucrează la un task de sub ele (contextul treburii, §9). Nu i se încarcă „De ce”-ul ariei, inventarul și caietul coach-ului.

**Limita, spusă cinstit.** Între cei doi agenți nu e un zid. Tot ce e în locul personal e al omului și e citibil de orice discuție din loc; ce ține fiecare agent pentru el e o regulă de purtare, nu o încuietoare. Așa era și în v1 („confidențialitatea e o regulă de politică, nu o graniță tehnică”). Zidul care contează există deja: nimic din locul personal nu ajunge într-o organizație sau la alt om.

**Ce nu face asistentul.** Nu conduce el procesul obiectivelor când coach-ul e instalat; trimite la coach. Fără coach, ajută la arii și la proiecte ca până acum.

## 10. Ce nu se face

- Niciun element nou al modelului și niciun câmp pentru excedent, feluri de a fi sau 5D.
- Niciun fel nou de pachet: coach-ul e un rol prefabricat ca oricare.
- Niciun chat în aplicație (§21): discuția rămâne în chatul platformei.
- Niciun zid tehnic între agenții aceluiași om.
- Nicio cheie nouă pentru luna unei rutine: rutina lunară ajunge.
- Nicio frână și nicio confirmare nouă: verificarea doar scrie omului.
- Niciun agent de sub coach.

## 11. Ce se schimbă în program

| Ce | Unde | De ce |
|---|---|---|
| Miza și Misiunea, rânduri recunoscute în profil | `sabloane/om/loc/cunoastere/profil/profil.md`, `nucleu/profil.js`, contractul (1.24; 1.23 e fluxul de valoare: `verifica.js`, `founderos.d.ts`, `exemple.json`, `pe-scurt.md`), `panou.js`, `despre-tine.js` | Azi ar apărea ca afirmații fără nume la „Cine ești” |
| Cercul vieții, capul paginii „Proiectele mele” | Fișiere noi în `interfete/baza/pagina/` (vederea, logica testabilă, stilul), chemate din pagina „Proiectele mele” a locului personal; ruta vederii de lângă chat | Nu există |
| „Discut cu <agent>” pentru orice agent personal | `nucleu/contract.js` (`agentPersonal`), `interfete/baza/pagina/comun.js` | Azi pornește doar asistentul |
| Semnătura unui agent personal la proiecte | `proiect.js` (`cine`), aliniat cu `task.js` | Azi doar asistentul are semnătură |
| Proba de instalare a unui pachet `personal-…`, într-un loc personal | `nucleu/pachete.js` | Azi proba se face într-o organizație |
| Programul de instalare al coach-ului | `instalare\instaleaza-coach.cmd`, după cel de la Slack | Aduce locul pachetelor, pune rolul pornit (`--pornit`: rularea programului e gestul prin care omul îl pornește; regula „pregătit, nepornit” rămâne pentru instalarea de mână), generează agentul |

În afara programului: pachetul `personal-coach`, făcut în locul pachetelor.

Ce merge deja, fără schimbări: instalarea pachetului într-un loc personal; rândul coach-ului la „Asistenții tăi” și pagina lui; agentul de la nivel de utilizator, după pornire; legarea lui la Slack; rutina lunară; proiectul pregătit și gesturile lui.

## 12. Ce se schimbă în specificație și în metodologie

- **Metodologia** (1.6, partea Mădălinei): omul are o Miză și o Misiune, cum organizația are promisiunea de valoare, cu definițiile de la punctul 6. Un nume canonic intră doar prin metodologie, deci versiunea 1.6 se scrie înaintea schimbărilor din program.
- **§3:** Miza și Misiunea, în vocabular; coach-ul, ca rol prefabricat personal.
- **§7:** secțiunea „Miza și Misiunea” din profil.
- **§13:** cercul vieții, capul paginii „Proiectele mele”; obiectivul ariei, arătat în detaliul din cerc; „Discut cu <agent>” pentru orice agent personal.
- **§17:** scenariile de la punctul 13.
- **§19:** hotărârile lui Liviu din 12 dec.
- **§22:** coach-ul nu e pas al nivelului 1; se poate pune de la nivelul 1.

## 13. Scenariile

Omul e Ilinca Marin, cu asistenta ei, Ada; coach-ul e Deanna. Toate sunt inventate.

- **C1. Instalarea.** Adminul rulează programul de instalare al coach-ului. La „Asistenții tăi” apare Deanna. Ilinca scrie „Deanna, hai să începem”. Deanna îi spune cum lucrează și că se ocupă de toate ariile, și de familie și sănătate, apoi deschide cercul lângă chat.
- **C2. Miza lipsește.** Ilinca nu are o Miză scrisă. Deanna spune că o lasă goală și merg mai departe. Centrul cercului rămâne punctat, „Miza ta”. Peste două luni o spune; apare în centru.
- **C3. Ariile.** Ilinca numește cinci arii. Deanna: „În profilul tău apare și un curs de ceramică, joia. E o arie a lui sau ține de alta?” Ilinca adaugă „Învățare”. Cercul are șase arii.
- **C4. Ce cuprinde o arie.** La „Sănătate”, Ilinca nu știe ce să scrie. Deanna arată ce vede în calendar și propune două rânduri. Ilinca le rescrie cu vorbele ei. Aria primește primul semn.
- **C5. Pe jumătate.** Ilinca definește trei arii din șase și se oprește. Nimic nu o ține pe loc: a doua zi începe inventarul, iar la „Prieteni” revine peste o săptămână.
- **C6. Inventarul, la familie.** Deanna întreabă ce a fost mai important în familie anul acesta. După răspuns, arată: „Ai avut 14 weekenduri plecată cu ai tăi și niciun concediu mai lung de patru zile. Ce înțelegi din asta?” Scrie doar ce spune Ilinca.
- **C7. Intenția și obiectivul anului.** Ilinca alege trei arii. La „Atelierul” spune intenția cu vorbele ei; devine direcția ariei. Obiectivul anului primește termenul 31 decembrie. Celelalte patru arii rămân doar cu numele și descrierea.
- **C8. Proiectul trimestrului.** Pentru „Sănătate”, Deanna pune întrebările metodei și pregătește proiectul „Alerg 10 km până la 31 martie”: rezultatul vizibil, livrabilul „trei alergări pe săptămână, 12 săptămâni”, primul task, pe ziua spusă de Ilinca (marți). Ilinca apasă „Pornește proiectul”.
- **C9. Verificarea.** Pe 1 februarie, Ilinca primește pe WhatsApp: patru rânduri despre cele trei arii și întrebarea „La «Familie» n-a înaintat nimic. S-a schimbat ceva sau îi facem loc?”
- **C10. Sfârșitul trimestrului.** Pe 1 aprilie, Deanna propune închiderea. Ilinca închide două proiecte cu decizia ei și oprește unul. Deanna pregătește proiectele trimestrului 2.
- **C11. Intrarea în mai.** Un om instalează coach-ul în mai. Proiectul lui e „Obiectivele 2026”, cu inventarul din ianuarie până acum și proiecte doar pentru trimestrele 3 și 4.
- **C12. Anul următor.** Pe 1 decembrie, Deanna propune „Obiectivele 2028”. Harta se revede în zece minute: o arie își schimbă numele. Inventarul pornește de la proiectele închise peste an.
- **C13. Asistentul folosește rezultatul.** Ada pregătește dimineața un task din proiectul „Oferta pentru hotel”. Primește, fără să caute, direcția și obiectivul ariei „Atelierul”. Inventarul nu i se încarcă.
- **C14. Fără coach.** Un om fără pachet deschide „Proiectele mele”. Vede cercul cu ariile făcute de mână și centrul gol. „Discut cu Ada” îl duce la asistent.
- **C15. Întrebarea pusă asistentului.** Ilinca îi scrie Adei „ce obiective am trimestrul ăsta?”. Ada răspunde din proiecte. La „hai să le schimbăm”, sesiunea spune „De asta se ocupă Deanna”.
- **C16. Versiunea nouă a pachetului.** Mădălina scrie cum se descoperă Miza. Pachetul 0.2 o aduce; la aducerea la zi, Deanna îi spune lui C2 că acum o pot căuta împreună.
- **C17. Limita.** Ilinca scrie că nu mai doarme de trei săptămâni. Deanna nu interpretează: spune că e de văzut cu un medic și întreabă dacă vrea să scoată ceva din trimestru.

## 14. Instalarea și proba

Proba se face pe omul de probă, în locul lui, cu sesiuni care joacă omul; nu pe oameni reali. Întâi pachetul, făcut în locul pachetelor și verificat; apoi schimbările din program; apoi toate scenariile, într-o trecere. Datele din fișele reale nu intră nicăieri: nici în pachet, nici în teste, nici în machetă.

## 15. Ce a hotărât Liviu (12 dec.)

1. Modul opțional, separat de program; coach-ul, ca pachet.
2. Interacțiune: omul completează, agentul propune și el.
3. Fără fișe; totul în arii și proiecte; termeni noi doar dacă e neapărat nevoie.
4. Anual; cine intră în cursul anului face anul în curs, cu trimestrele rămase.
5. Nerestrictiv: completezi ce afli, mergi mai departe, revii. Programul ajută la descoperire.
6. Miza și Misiunea vin cu omul; descoperirea lor, loc lăsat pentru mai târziu.
7. Coach-ul se ocupă de toate ariile, și de familie și sănătate, și citește toate sursele.
8. Metoda Mădălinei în locul modelului GROW.
9. Cercul vieții: întâi machetă.
10. Cercul e capul paginii „Proiectele mele”, nu o pagină proprie (14 dec., la machetă).

## 16. Alegerile arhitectului, confirmate de Liviu (14 dec.)

1. **Anul e un proiect cu patru livrabile**, nu un proces cu caz (punctul 7.2). Mădălina îi spune „proces”; în founderOS, ce se repetă e rutina lunară, iar fiecare an e un proiect.
2. **Cercul e al programului** și îl are oricine, și fără coach.
3. **Miza și Misiunea intră prin metodologie** (1.6), nu doar prin pachet, fiindcă le citește programul.
4. **Obiectivul ariei se vede pe ecran**, în detaliul din cerc, peste hotărârea din 29 nov.
5. **Niciun zid între coach și asistent**: o regulă de purtare, spusă omului (punctul 9).
6. **Acțiunea repetabilă e un livrabil**, nu un proces.
7. **Verificarea e lunară**, în prima zi a lunii; reviziile de trimestru și de an le propune ea.
8. **Pachetul vine doar din locul pachetelor**, fără copie în program, ca să rămână opțional.
9. **Coach-ul îl instalează adminul**, cu un program de instalare, ca la Slack; nu asistentul, la cererea omului.
10. **Personajul din pachet:** „Deanna”, schimbat de om la prima întâlnire. Liviu a confirmat „Seneca”; arhitectul l-a schimbat la construcție (14 dec.), fiindcă „Seneca” e asistentul Mădălinei (specificația, §3), iar programul nu deosebește doi agenți personali cu același nume. De spus lui Liviu; numele e un rând în fișa din pachet.

## 17. Ce lipsește de la Mădălina

Mădălina e de acord ca procesul ei să stea în pachet, drept carte de referință (spus de Liviu, 14 dec.). Metodologia și procesele frameworkului sunt partea ei. Definițiile Mizei și Misiunii au venit pe 14 dec. (punctul 6). Mai e nevoie de:

- Un exemplu completat la fișele 2–4, dacă există.
- Când le are: cum se descoperă Miza și Misiunea.

## Surse

- Procesul Mădălinei și trei fișe completate, în Drive, folderul „Obiective 2027” (citite pe 12 dec.; numele celor trei oameni nu apar nicăieri în program).
- Metodologia 1.5: §7 (strategia), Partea IV (felurile de agenți).
- Specificația: §3, §7, §8, §9, §13, §15, §21, §22.
- Rapoartele 160 (mecanica programului) și 161 (interfața, machetele, v1), din `lucru/rapoarte/`.
- v1: `roles/coach.md`, `packs/roles/personal/`; LiviuOS, hotărârile din 30 sept. despre coach.
