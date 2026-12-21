---
id: founderos-v2-implementare-pe-niveluri
date: 2026-11-18
status: working
scope: os/founderos
---

# founderOS la client: implementarea pe niveluri

Document de discuție. Partea I strânge ce au stabilit Liviu și Mădălina în discuția despre nivelurile 1–3 (două transcrieri, `despre framework nivelele1-3 partea 1_2.txt` și `partea 2_2.txt`). Partea a II-a așază fiecare nivel pe arhitectura v2 și spune ce există deja și ce lipsește. Partea a III-a e contribuția arhitectului. Partea a IV-a strânge hotărârile de luat. E o propunere: specificația nu se schimbă și nu se construiește nimic până nu o aprobă Liviu. Rândul ei e în [propuneri](propuneri.md).

Transcrierile sunt făcute automat și au goluri. Unde textul nu se înțelege, e scris „neclar în transcriere”, nu ghicit. În transcrieri, vorbitorul A e Liviu, iar B e Mădălina.

## Partea I. Ce s-a stabilit în discuție

### 1. De ce niveluri

founderOS întreg, așa cum a fost pus în proba SalesONE, e prea mult pentru un om care abia începe. Clientul îl primește pe niveluri și se poate opri la oricare. Fiecare nivel trebuie să fie folositor singur, cu o excepție spusă de Mădălina: nivelul 2 e fundație și nu aduce clientului un beneficiu de sine stătător, deci se face împreună cu cel puțin un agent de la nivelul 3.

| Nivel | Ce primește clientul | Cine îl folosește |
|---|---|---|
| 1 | Omul și asistentul lui | Fiecare om cu cont, separat |
| 2 | Organizația: Sistemul Operațional, Sistemul de Creștere, Jurnalul Operațional, Rolurile | Fondatorii și managerii |
| 3 | Agenți specialiști, pe procese | Omul care răspunde de proces și colegii lui |

### 2. Nivelul 1: omul și asistentul lui

- Se instalează pentru o echipă, cu cel puțin două conturi. Unealta e Claude Code (aplicația Claude, fila Code), nu altceva.
- Fiecare cont primește un asistent, căruia omul îi dă ce nume vrea. Asistentul e doar al lui.
- Asistentul e legat la patru lucruri ale omului: emailul, calendarul, fișierele (Google Drive, dacă lucrează în cloud, sau folderele de pe calculatorul lui) și, dacă se poate, WhatsApp. Mădălina vrea WhatsApp în pachetul de bază.
- WhatsApp: asistentul vede ce se scrie, face rezumate și scoate taskuri din ele. Trimite doar cu acordul omului, ca la email.
- Tot acum se face onboardingul asistentului.
- La nivelul 1 nu există nimic din Sistemul de Creștere, din Sistemul Operațional sau din Jurnalul Operațional.

**Prima fereastră: „eu și asistentul meu”.**

- Chatul stă în stânga (Claude Code), aplicația în dreapta. Cu AI-ul se vorbește în chat, nu în aplicație. Mădălina vrea să poată pune acolo și o întrebare oarecare, ca într-un chat obișnuit.
- Prima pagină a aplicației arată ce e al omului: rutinele pe care și le-a stabilit (din email, din WhatsApp, din calendar), cu rezultatele lor, și „Activitatea mea”.
- Pagina nu arată totul deodată („prea aglomerat, obosește”). Mădălina preferă varianta cu plăci: câteva pătrate mari, iar omul intră în cel care îl interesează.
- Din aceeași fereastră omul alege organizația în care vrea să intre (Yobi, Cartobello), când are una.
- „Activitatea mea” e locul în care se strânge tot ce îl privește pe om, din toate părțile: la nivelul 1, taskurile lui personale; de la nivelul 2, și ce vine din organizații (din Jurnalul Operațional, din proiecte), fiecare cu eticheta locului din care vine.

**Taskul personal.**

- La nivelul 1 există un sistem minimal de taskuri personale. Mădălina vrea să rămână minimal.
- Omul își trece taskul singur sau i-l dictează asistentului („sunt la cafea, îi zic asistentului să-mi pună un task”).
- Taskul are data la care apare în „Activitatea mea” și o durată (de la 15 minute la câteva ore).
- Taskul se poate lega de un proiect, dar nu e obligatoriu: „nu știu ce-i cu el, n-am niciun proiect, vreau să mă gândesc mai târziu”. Dacă omul nu are încă Sistemul de Creștere, alegerea proiectului pur și simplu lipsește.
- Asistentul poate crea taskul și îl poate lega de un proiect care există. Nu poate crea proiectul.
- E același modul de taskuri la nivelul 1 și mai sus: nu se fac două.

### 3. Nivelul 2: organizația

- Apare organizația (firma), cu cele patru părți: Sistemul Operațional, Sistemul de Creștere, Jurnalul Operațional și Rolurile.
- Rolurile sunt oamenii; la Roluri se vede ce oameni lucrează cu ce agent, ce știe agentul și ce are sau nu are voie.
- Omul primește în „Activitatea mea” și ce vine din organizație, cu eticheta de proveniență („din Jurnal”, „din proiectul X”).
- La nivelul 2 nu se lucrează cazuri.

**Sistemul Operațional se construiește bucată cu bucată**, nu tot deodată: se intră cu procesul de care are nevoie clientul (calitatea, comercialul), din orice punct.

- Macroprocesul se arată și când are un singur proces, ca omul să se obișnuiască cu imaginea întreagă („asta e claritatea pe care o primește”).
- Procesele se scriu cu **agentul Sistemului Operațional**: un agent pregătit cu metodologia Mădălinei, cu un nume al lui, același la orice client, instalat odată cu frameworkul. Știe metoda: primește documentele pe care le are clientul (diagrame, fișiere), cere jurnalul zilnic de activitate al oamenilor din proces (un Excel), deduce din ele procesul și arată punctele slabe („aici ai, aici n-ai”). Fondatorul trebuie să poată continua cu el și după ce consultantul a plecat.
- Liviu: același lucru se poate face și fără un agent anume, când clientul are documente (în proba SalesONE procesele au ieșit din analiza documentelor). Agentul duce însă metoda și convențiile Mădălinei (de exemplu, cum se așază benzile unei diagrame).

**Sistemul de Creștere.**

- Liviu: nu orice are nevoie de un agent specializat. Proiectele se pot face vorbind direct cu Claude. „Procesul de a crea procese” și „procesul de a crea proiecte” sunt procese interne ale frameworkului.
- Regula spusă în discuție: un proiect nou nu se face până nu e legat de o strategie. Organizația are strategii, strategiile au proiecte, proiectele au etape.
- Mădălina: oamenii nu știu ce să scrie la strategie, deci trebuie ghidați. Felul ei de a ajunge la o strategie: întâi se strâng presupunerile despre piață (oricâte, ca idei); apoi vin analizele de piață, cu agentul; apoi, împreună cu agentul, fondatorul alege dintre presupuneri și formulează linia de strategie; proiectele se leagă de ea.
- Liviu: canonic, strategia e doar felul în care se grupează proiectele. Ghidarea Mădălinei poate intra în metodologie, dar trebuie dezvoltată și explicată limpede.

**Jurnalul Operațional.** Omul ajunge la el și prin asistentul lui. Discuția pomenește și ședințele Jurnalului (neclar în transcriere ce anume s-a stabilit despre ele).

### 4. Nivelul 3: agenții specialiști

- Un agent specialist e un agent cu un domeniu: calitate, SSM, comercial. Nu se „antrenează” la client: vine gata făcut, se instalează în organizație și face un onboarding în care învață despre ea.
- **Procesul întâi, apoi agentul.** Agenții se fac pe procese. Întâi se scrie procesul de calitate, apoi vine execuția lui. Liviu: „acesta e procesul și aceasta e execuția procesului”; agenții țin de execuție.
- **Același agent și la scrierea procesului, și la execuție.** Specialistul care știe domeniul (legislația SSM, cerințele de calitate) ajută la construirea procesului și tot el ajută apoi la activitățile lui. Nu se fac doi.
- **Doi agenți la scrierea unui proces de specialitate.** Vin împreună agentul Sistemului Operațional, care știe metoda (benzi, responsabilități, taskuri), și agentul specialist, care știe domeniul.
- Cazurile se lucrează în aplicația pe care o are clientul; dacă nu are niciuna, într-o aplicație pusă de noi.
- Și cel mai mic lucru cerut unui agent are nevoie de un proces. Exemplul lui Liviu: „informarea zilnică a directorului de vânzări” e un proces simplu, cu o procedură: ia o dată de aici, una de acolo.

### 5. Primul client: Casa Antonie

Numele oamenilor sunt nesigure în transcriere.

- Nivelul 1 și 2 pentru omul de calitate; nivelul 2 pentru amândoi utilizatorii.
- Nivelul 3: agentul de calitate, pentru omul de calitate, cu acces și pentru inginerul tehnolog. La Casa Antonie nu se vor cazuri acum: Mădălina vrea să construiască sistemul de calitate, cu un specialist lângă ea, fiindcă nu cunoaște domeniul.
- Pentru directorul comercial: partea comercială și un agent de comercial. Datele lui sunt în Gmail; de la logistică ar veni exporturi (comenzile intrate și ieșite), iar de la financiar câteva date, ca el să vadă situația. Cum intră acestea într-un proces rămâne de văzut. În primul an se lucrează asistat, cu oamenii.

## Partea a II-a. Cum se așază pe founderOS v2

Pe scurt: cele trei niveluri se suprapun aproape întocmai peste trei lucruri care există deja în v2. Nivelul 1 e locul personal al omului. Nivelul 2 e locul unei organizații, cu aplicația founderOS din tranșa A. Nivelul 3 e rolul prefabricat, instalat din pachet. Ce lipsește e mai ales la nivelul 1 (pagina omului) și la agentul sistemului organizațional.

Ce e scris „există” vine din specificație și din cod, citite azi; ce n-a fost încercat pe viu e spus ca atare.

### 6. Nivelul 1 este locul personal

| Ce cere discuția | Ce are v2 | Ce lipsește |
|---|---|---|
| Un asistent al omului, cu numele ales de el | Rolul personal `personal-asistent`, cu personaj și voce alese de om (§5, §7); `loc-nou.js … --fel personal --asistent "<nume>"` | Nimic |
| Onboardingul asistentului | Există, în reprize, cu testul vocii și „primul câștig” ([om-nou](om-nou.md), S37) | Nimic |
| Doar omul, fără organizație | Locul personal se instalează singur; pașii din om-nou se termină înainte de orice organizație | Instalarea pe un calculator gol e încă deschisă în progres |
| Email, calendar, Drive | Conectorii Gmail, Calendar și Drive vin cu programul (§10) | Nimic |
| WhatsApp: citire, rezumate, trimitere cu acord | Pachetul de conector `whatsapp` din locul pachetelor: citește, pregătește, trimite doar cu acordul omului. Are o bibliotecă de instalat la om (excepția din §10) | Rezumatele și taskurile scoase din grupuri nu sunt făcute; ar fi o rutină (mai jos) |
| Folderele de pe calculatorul omului | Nimic în specificație. Platforma poate da unei sesiuni directoare în plus; programul o folosește doar pentru locul personal | De proiectat: ce foldere, declarate unde |
| Taskul personal, cu zi și durată, cu sau fără proiect | Taskul fără nicio legătură e valid (§7); contractul are deja `ziLucru`, `durataMin`, `termen`; legătura la proiect e opțională; e același `task.js` în orice loc | Câmpurile de pe ecran. „Asistentul nu creează proiecte” e o regulă de mandat, nu o oprire tehnică |
| Rutinele și rezultatele lor | „Rutina” ca obiect e retrasă (§3): e un proces cu declanșator pe timp și o singură activitate autonomă. În locul personal rulează pe contul omului, pornit de ceasul lui (§8). Rezultatul stă în taskul cazului | O pagină în care omul își vede rutinele și rezultatele; cuvântul de pe ecran (hotărârea 3) |
| Prima fereastră: „eu și asistentul meu”, cu plăci | Aplicația founderOS pornește și pe locul personal, dar nu are nicio ramură pentru el și niciun test: arată meniul organizației, cu cele patru capitole. Vederea „patru plăci” există, aleasă de om | Pagina omului: de proiectat și de construit |
| „Activitatea mea” strânsă din toate locurile, cu eticheta locului | `GET /server/activitate` adună taskurile omului din locul personal și din organizațiile lui, doar citire. Pagina de azi nu îl folosește. Instantaneul și „Activitatea mea” sunt pe un singur loc. Eticheta „din observația…”, „din proiectul…” există, în interiorul unui loc | Adunarea folosită de pagină, cu observațiile și livrabilele, nu doar cu taskurile |
| Alegerea organizației din prima fereastră | Fiecare loc are aplicația lui, pe portul lui; adunarea dă comanda de deschidere a celuilalt loc | Trecerea dintr-un clic |

Un lucru de știut la rutine. După principiul „founderOS conduce, sistemul de lucru execută”, taskurile cazurilor nu apar în „Activitatea mea”, cu o singură excepție: procesele despre founderOS. O rutină a omului e tot un proces cu cazuri, deci azi rezultatul ei nu ar apărea pe prima pagină. Pagina omului are nevoie de aceeași excepție.

### 7. Nivelul 2 este locul organizației, cu aplicația founderOS

| Ce cere discuția | Ce are v2 | Ce lipsește |
|---|---|---|
| Organizația cu cele patru părți | Aplicația founderOS: Sistemul Operațional, Sistemul de Creștere, Rolurile, Jurnalul Operațional și „Activitatea mea” (§13), încercată cap-coadă pe SalesONE | Nimic |
| Fără cazuri la nivelul 2 | Sistemul Operațional arată doar modelul (hotărârea din 17 nov.). Cazurile se văd doar în Zona de lucru, care se instalează separat | Nimic: nivelul 2 e founderOS fără Zona de lucru |
| Procesele, bucată cu bucată | Nimic nu e obligatoriu (§2); procesul în probă; golurile arătate cu „?”; „Schimbă vorbind”; „Adu o diagramă” dintr-o imagine | Intrarea din jurnalul zilnic de activitate (un Excel), nu doar dintr-o imagine |
| Macroprocesul se vede și cu un singur proces | Orice loc vine cu cele patru macroprocese, iar harta le arată și goale | De privit pe ecran |
| Agentul Sistemului Operațional, cu metoda Mădălinei | Nu există. La „Schimbă vorbind” răspunde agentul primului rol din proces; la un proces nou, asistentul personal al omului. Amândoi lucrează după pagina programului `cunoastere/diagrama.md` | Agentul sistemului organizațional (punctul 12) și metoda scrisă |
| Sistemul de Creștere, vorbind cu Claude | Întreg în aplicație și din chat | Nimic |
| Niciun proiect fără strategie | Azi strategia e opțională (`strategie:` în proiect, principiul 10) | Hotărârea 6 |
| Drumul până la o strategie (presupuneri, analize, alegere) | Nu e în metodologia 1.2 | Întâi metodologia (punctul 15) |
| Jurnalul, și prin asistent | Există; asistentul scrie observații în numele omului (`de: asistent:<om>`) | Sesiunile de Jurnal: nimic |
| Rolurile: omul, agentul, ce are voie | Capitolul Rolurile, cu fișa, mandatul, titularii și rulările | Nimic |

**„Agenții sunt la procese sau la roluri?”** Întrebarea din discuție are un singur răspuns în metodologie: agentul e al unui rol, iar rolul răspunde de activități, care stau în procese. Agentul ajunge deci la proces prin activitățile rolului lui. Nu e nimic de schimbat: în Rolurile se vede omul cu agentul și mandatul, iar pe diagrama procesului se vede cine face fiecare activitate, „cu omul întâi”.

### 8. Nivelul 3 este rolul prefabricat

| Ce cere discuția | Ce are v2 | Ce lipsește |
|---|---|---|
| Specialistul vine gata făcut și învață organizația | Rolul prefabricat: „știe meseria, nu locul”, se instalează pregătit și începe cu onboardingul (§7); `rol-din-pachet.js` | Nimic ca mecanism |
| Specialiști pe domenii | Pachetele `ssm-su` (3.0.0) și `retrospective`; rețeta `pachet-nou` din locul pachetelor | Pachetele de calitate și de comercial nu există |
| Același agent la scrierea procesului și la execuție | Un rol are un singur agent; omul poate lucra la model cu agentul, în lucru asistat (metodologia, Partea IV) | Nimic |
| Doi agenți la scrierea unui proces | „Treaba e ancora”: discuția are un singur rol responsabil, iar un coleg se aduce separat, pentru priceperea lui (§7) | Regula care spune cine e responsabilul (punctul 13) |
| Acces și pentru inginerul tehnolog | Rolul e al organizației: orice membru primește același agent, cu același caiet. Rolul poate avea și doi titulari | Nimic |
| Execuția în aplicația clientului sau într-una a noastră | Zona de lucru, pentru cine nu are nimic. La un sistem al clientului există doar treapta „știe unde”; restul e tranșa B, neîncepută | Tranșa B, când o cere un client |
| Informarea zilnică a directorului comercial | Un proces cu declanșator pe timp și o activitate autonomă | A cui e căsuța de email (punctul 14) |

## Partea a III-a. Contribuția arhitectului

### 9. Nivelul nu e un mecanism nou

Recomand ca programul să nu afle niciodată la ce nivel e un client: fără cheie în `loc.yaml`, fără părți încuiate. Metodologia spune deja că folosirea e parțială și că agenții se adaugă „treptat, rol cu rol”, iar specificația, că „ce lipsește nu încurcă”. Un nivel e ce s-a instalat:

- nivelul 1: locul personal;
- nivelul 2: și locul unei organizații;
- nivelul 3: și unul sau mai multe roluri din pachet, cu Zona de lucru doar când încep cazurile.

Ce trebuie construit e regula „aplicația arată doar ce există”, nu un comutator de nivel. Trecerea la nivelul următor e atunci o instalare, iar întoarcerea nu strică nimic.

Numele. „Nivel” mai înseamnă deja două lucruri în program: codurile de nivel ale metodologiei, pe care nu le folosim, și `nivel: admin` din `membri.yaml`. „Treaptă” și „fază” sunt și ele luate. Propun ca nivelurile să poarte nume, nu numere, ca tot restul: „Asistentul”, „Organizația”, „Agenții”.

### 10. Pagina omului

Discuția cere de fapt un lucru pe care v2 nu îl are: o pagină a omului, nu a unei organizații. Azi fiecare organizație are „Activitatea mea” a ei, deci un om cu două organizații are trei pagini de pornire.

Propun ca aplicația pornită pe locul personal să fie prima fereastră a omului:

- **Sus, cererea zilei sau plăcile**, după vederea aleasă de om. Pentru nivelul 1 aș face „plăcile” vederea implicită, cum a cerut Mădălina.
- **„Activitatea mea”**: taskurile personale și, din organizații, ce arată azi „Activitatea mea” a fiecăreia (observații de analizat, taskuri, livrabile), fiecare rând cu numele organizației și cu eticheta lui de proveniență. E doar citire: un clic deschide rândul în aplicația organizației lui. Nimic nu se copiază în locul personal, deci regula „ce e al organizației rămâne în organizație” ține.
- **Rutinele mele**, cu ultimul rezultat al fiecăreia.
- **Organizațiile mele**, când există.
- Capitolele organizației (Sistemul Operațional și celelalte) nu apar pe locul personal cât timp omul nu are nimic în ele.

În aplicația unei organizații, „Activitatea mea” rămâne cum e, doar pentru acea organizație.

Costul: e o interfață de proiectat de la început, cu machete, și e singura piesă mare care lipsește nivelului 1.

### 11. Rutina

*Înlocuit pe 10 dec.: „rutină” e nume canonic, în orice loc (metodologia 1.5; specificația, §3); omul alege din exemple sau își face rutina, nimic din oficiu, iar ceasul poate bate și în cloud, după instalare (§8). Mai jos, textul din 18 nov.*

Modelul rămâne cel de azi: o rutină e un proces al locului personal, cu declanșator pe timp și o activitate autonomă. Două lucruri de adăugat:

- **Rutine gata făcute**, puse de onboardingul asistentului ca „primul câștig”: dimineața (tot ce a venit: emailul, grupurile de WhatsApp, agenda, cu taskurile propuse; în weekend, doar ce nu poate aștepta), seara (rezumatul zilei, în zilele lucrătoare; 26 nov.). Omul nu scrie procese la nivelul 1; le alege dintr-o listă și le schimbă vorbind cu asistentul. O rutină care citește din afară nu primește unelte de trimitere (`citeste_din_afara`, §7), deci rezumatele sunt sigure prin construcție.
- **Cuvântul.** Pe ecranul omului, „procesele mele cu declanșator automat” nu merge. Propun ca „rutină” să revină ca vorbă de zi cu zi, doar pentru procesele locului personal, cum „treabă” e vorba de zi cu zi pentru caz, livrabil sau task. E pe lista numelor retrase, deci o hotărăște Liviu.

Limita care trebuie spusă clientului: rutinele rulează pe calculatorul omului, cu aplicația deschisă și calculatorul treaz, pe abonamentul lui. La un om netehnic, acesta e punctul slab al nivelului 1 (punctele deschise 2 și 6 din §20).

### 12. Agentul sistemului organizațional e un rol prefabricat

„Agentul Sistemului Operațional” din discuție are exact forma unui rol din pachet: știe o meserie (metodologia FounderOS și metoda Mădălinei de a scoate un proces din jurnalul zilnic de activitate), e același la orice client, are un nume al lui și învață organizația la onboarding. Mecanismul există și a fost încercat pe `ssm-su`. Propun:

- un pachet de rol făcut după rețeta `pachet-nou`, cu metodologia și pagina diagramei drept cărți de referință, cu metoda scrisă în cunoaștere și cu șablonul jurnalului zilnic de activitate;
- instalat în orice organizație care ajunge la nivelul 2; titular e consultantul cât ține implementarea, apoi fondatorul (schimbarea titularului nu schimbă rolul);
- regula de la „Schimbă vorbind” se schimbă: pe un proces răspunde agentul sistemului organizațional, nu agentul primului rol din proces și nu asistentul personal.

Ce câștigăm: când Mădălina își îmbunătățește metoda, noua versiune a pachetului ajunge la toți clienții, cu lista schimbărilor, fără nicio muncă la fiecare. Clientul poate și rămâne pe versiunea lui, deci nu depinde de noi (principiul 12 al metodologiei).

Un singur rol al metodei, nu câte unul pe sistem: tot el ghidează și Sistemul de Creștere, când metodologia va spune cum (punctul 15).

Ce lipsește nu e cod, ci conținut: metoda e în capul Mădălinei. Pachetul se poate face abia după ce ea o spune, pas cu pas.

### 13. Cei doi agenți și ordinea „procesul întâi”

Regula „treaba e ancora” nu lasă doi agenți să vorbească deodată, și e bine așa. Propun:

- la **scrierea sau schimbarea unui proces**, responsabil e agentul sistemului organizațional; specialistul e colegul adus pentru conținut (ce cere legea, ce cere standardul);
- la **execuție**, responsabil e specialistul, ca azi.

Ordinea „întâi procesul, apoi agentul” are două cazuri, pe care discuția le-a amestecat:

- **Domeniul are pachet** (SSM azi; calitatea, dacă o facem). Pachetul vine cu procesele rolului, ca ciorne. Ordinea e: instalezi rolul, face onboardingul, apoi adaptezi cu el procesele. E exact ce vrea Mădălina la Casa Antonie: specialistul lângă ea, fiindcă nu cunoaște domeniul.
- **Domeniul e al firmei** (partea comercială a directorului de la Casa Antonie). Nu se face pachet pentru un singur client: procesul se scrie cu agentul sistemului organizațional, iar rolul se face în organizație. Devine pachet abia la al doilea client care îl cere. Motivul e costul: `ssm-su` are 27 de cărți verificate la sursă.

### 14. Informarea zilnică și a cui e căsuța

O rulare autonomă folosește conturile gazdei, nu ale titularului (§8). Dacă „informarea zilnică a directorului comercial” e un proces al organizației, rulează pe calculatorul administratorului agenților și nu vede Gmailul directorului. Sunt două forme curate:

- e **rutina directorului**, în locul lui personal: rulează pe contul și pe calculatorul lui, îi vede Gmailul și folderul cu exporturile. E nivelul 1, nu 3, și se poate livra imediat;
- e **proces al organizației**: citește o căsuță comună și un folder comun de exporturi, pe calculatorul administratorului agenților.

Pentru Casa Antonie aș începe cu prima.

### 15. Strategia

Două lucruri diferite s-au spus în discuție.

**„Niciun proiect fără strategie.”** Contrazice principiul 10 („nimic nu e obligatoriu”) și chiar începutul discuției, unde un task poate sta fără proiect. Propun: la crearea unui proiect, aplicația cere strategia și lasă omul să facă una pe loc, doar cu un titlu; fișierul rămâne îngăduitor, ca proiectele vechi și locul personal să nu se strice. Omul e ghidat, datele nu sunt forțate.

**Drumul până la strategie** (presupuneri, analize, alegere). E o adăugire la metodologie, deci întâi intră în recomandările pentru versiunea 1.3. Până atunci, are deja un loc firesc, fără niciun concept nou: o presupunere despre piață e o observație de felul „oportunitate” în Jurnalul Operațional, iar Jurnalul are deja ieșirea „informație pentru strategie” (`urmare: strategie`). Fondatorul strânge presupunerile în Jurnal, le analizează cu agentul și le închide în strategia aleasă.

### 16. Nivelul 2 să aducă ceva din prima săptămână

Mădălina are dreptate că nivelul 2 singur nu aduce beneficiu. Se poate repara cu ce e deja construit: **implementarea însăși e un proiect în Sistemul de Creștere al clientului.**

- Proiectul „Sistemul de calitate”, sub o strategie, cu livrabilele metodei: jurnalul zilnic de activitate strâns, procesul scris și păstrat de fondator, punctele slabe, rolul specialist pornit.
- Punctele slabe găsite de metodă se scriu ca observații în Jurnalul Operațional. Clientul are din prima săptămână bucla de îmbunătățire, cu ale lui.
- Consultantul e membru al organizației cât ține implementarea, cum e Mădălina la Cartobello. Când pleacă, tot ce s-a lucrat rămâne al clientului.

Așa clientul învață Sistemul de Creștere folosindu-l pe propria implementare, iar noi avem același proiect, repetabil, la fiecare client. Un șablon de proiect ar fi o piesă nouă; la primul client se face de mână.

### 17. Scenariile

1. **Prima zi, Asistentul.** Adminul instalează; omul își numește asistentul, îi leagă emailul, calendarul și fișierele și face onboardingul. Alege rutina de dimineață. A doua zi, prima pagină îi arată rezultatul.
2. **Taskul dictat.** „Pune-mi un task: sun la bancă, joi, un sfert de oră.” Joi apare în „Activitatea mea”. Nu are proiect și nimeni nu i-l cere.
3. **WhatsApp.** Dimineața, rutina rezumă trei grupuri de ieri și propune două taskuri. Omul păstrează unul. Nimic nu s-a trimis.
4. **Omul se oprește aici.** Trec trei luni. Pagina lui nu are nicio parte goală și niciun capitol de organizație.
5. **Intrarea Organizației.** Se face locul organizației; consultantul și fondatorul sunt membri. Pe pagina fondatorului apare organizația. Se deschide proiectul „Sistemul de calitate”.
6. **Primul proces.** Fondatorul dă agentului sistemului organizațional două diagrame și jurnalul zilnic de activitate. Primește o ciornă a procesului, cu „?” unde agentul a ghicit, și patru observații cu punctele slabe. Răspunde la întrebări și păstrează procesul.
7. **Activitatea adunată.** Dimineața, pe pagina omului stau un task personal și o observație de analizat, cu „Casa Antonie · din Jurnal” lângă ea.
8. **Specialistul.** Rolul de calitate se instalează pregătit; omul de calitate îl pornește și face onboardingul. Procesul se adaptează cu agentul sistemului organizațional, care îl întreabă pe specialist ce cere standardul. Inginerul tehnolog îi pune a doua zi o întrebare: primește același agent, cu ce a învățat ieri.
9. **Informarea zilnică.** Rutina directorului comercial îi citește emailurile și exporturile de la logistică și îi lasă, la 8, situația zilei.
10. **Încep cazurile.** Peste un an, calitatea vrea să-și lucreze neconformitățile ca pe cazuri. Se instalează Zona de lucru. Modelul nu se schimbă.
11. **Consultantul pleacă.** Iese din membri. Procesele, rolurile, caietele și proiectul închis rămân.

### 18. Ordinea de lucru propusă

1. Hotărârile din Partea a IV-a.
2. Metoda Mădălinei, spusă pas cu pas și scrisă (fără ea nu se poate face agentul sistemului organizațional).
3. Machetele paginii omului, pe scenariile 1–4 și 7, aprobate de Liviu.
4. Instalarea pe un calculator gol, dusă la capăt: fără ea, nivelul 1 nu se poate da unui client.
5. Specificația: locul paginii omului în §13, rutinele în §8, regula de la „Schimbă vorbind”, scenariile în §17.
6. Construcția: pagina omului; rutinele gata făcute; pachetul agentului sistemului organizațional.
7. Casa Antonie: Asistentul pentru primul om, Organizația pentru amândoi, proiectul „Sistemul de calitate”.

## Partea a IV-a. Hotărârile de luat

| Nr. | Întrebarea | Ce recomand |
|---|---|---|
| 1 | Nivelul e un mecanism al programului sau doar ce s-a instalat? | Doar ce s-a instalat (punctul 9) |
| 2 | Cum se numesc nivelurile? | „Asistentul”, „Organizația”, „Agenții” |
| 3 | „Rutină” revine ca vorbă de zi cu zi, pentru procesele locului personal? | Da |
| 4 | Prima fereastră e aplicația pornită pe locul personal, cu „Activitatea mea” adunată din organizații, doar citire? | Da (punctul 10) |
| 5 | La nivelul 1 există și o organizație goală? Discuția spune o dată da, o dată nu | Nu: nivelul 1 e doar locul personal |
| 6 | Proiectul cere obligatoriu o strategie? | Aplicația o cere și o poate face pe loc; fișierul rămâne îngăduitor (punctul 15) |
| 7 | Agentul sistemului organizațional: rol din pachet, unul singur pentru amândouă sistemele, instalat în orice organizație? | Da (punctul 12) |
| 8 | La scrierea unui proces, responsabil e agentul sistemului organizațional, iar specialistul e coleg? | Da (punctul 13) |
| 9 | Drumul până la strategie merge în recomandările pentru metodologia 1.3, iar până atunci presupunerile stau în Jurnal? | Da (punctul 15) |
| 10 | Folderele de pe calculatorul omului: intră în nivelul 1 de la început sau rămâne doar Drive? | Doar Drive la început; folderele, după primul client care le cere |
| 11 | WhatsApp e în pachetul de bază al nivelului 1? | Da, dar instalat de admin, fiindcă are o bibliotecă de pus pe calculatorul omului |
| 12 | Pachetul de calitate se face acum, pentru Casa Antonie? | Da: hotărârea lui Liviu, 21 dec. (specificația, §19, 158), fiindcă e contractat cu ei; pachetul `calitate-ifs` |

Ce nu am putut scoate din transcrieri și trebuie întrebat: ce s-a stabilit despre ședințele Jurnalului Operațional; de ce „minimum două conturi” (o limită a abonamentului sau o alegere comercială); numele oamenilor de la Casa Antonie și ce rol are fiecare.

## Partea a V-a. Ce a răspuns Liviu (18 nov.)

Răspunsurile de mai jos trec înaintea textului de mai sus, acolo unde diferă.

1. **Sesiunea de Jurnal Operațional** (până la 1 dec., „ședința Jurnalului Operațional”). Azi, cine analizează o observație alege dintre patru ieșiri: lămurire, task, proiect, schimbarea modelului. De acum, responsabilul procesului (doar el) poate alege singur doar două: cere o lămurire (problema nu e destul de explicată ca să se poată hotărî) sau face un task. Dacă socotește că e nevoie de un proiect sau de schimbarea procesului, pune observația „de discutat” în următoarea sesiune de Jurnal. În sesiunea de Jurnal, cu echipa lui, se pot alege toate cele patru ieșiri. Atinge §7 (stările observației) și §13 (Jurnalul în aplicație).
2. **Minimum două conturi** vine din abonamentul Claude Team, care cere cel puțin două locuri. Liviu vrea ca fiecare client să lucreze într-un cont de organizație. A pomenit și Codex, dacă îl preferă clientul; azi §21 spune că nu se scrie un al doilea adaptor, deci e o temă separată.
3. **Casa Antonie** a fost doar exemplul pe care s-a gândit discuția. Punctul 5 și ce ține de el în scenarii rămân exemple, nu plan.
4. **Rutina.** Cuvântul vechi nu revine: se folosește ce are metodologia de azi, procesul cu declanșator automat. Hotărârea 3 se închide cu „nu”; rămâne de ales, la machete, cum se spune pe ecranul omului.
   *Întors pe 10 dec.: „rutină” e nume canonic, procesul pornit singur, după oră sau la un email urmărit (metodologia 1.5; specificația, §3). Înlocuiește și rândul „Rutinele și rezultatele lor” și §11 de mai sus, unde spun că rutina e retrasă sau doar a locului personal.*
5. **Organizația la nivelul 1:** nu. Nivelul 1 e doar locul personal (hotărârea 5, închisă).
6. **Proiectul și strategia.** „Niciun proiect fără strategie” a fost prea strict, dar nici „nimic nu e obligatoriu” nu poate însemna „orice”: omul trebuie ghidat. Se caută o cale de mijloc, aceeași în toată interfața (hotărârea 6, în discuție).
7. **Strategia nu are încă elementele definite.** Proiectul e limpede; la strategie se știe doar că grupează proiecte (Strategia de marketing, de vânzări, de dublare a profitului). De definit, cu ce fac alte metode și programe.

### Hotărâte în discuție (18 nov.)

8. **Ce lipsește se arată ca grupă calculată**, nu se ține ca element: proiectele fără strategie stau la „Fără strategie”, taskurile fără proiect la „Fără proiect”, procesele fără macroproces la „Fără macroproces”. La crearea unui proiect, aplicația întreabă strategia (una existentă, una nouă făcută pe loc, „deocamdată fără”); un proiect rămas fără strategie apare la „De lămurit” și nu oprește nimic. Principiul 10 devine „nimic nu e obligatoriu, dar ce lipsește se vede și se cere” (hotărârea 6, închisă).
9. **Elementele strategiei**, de dus Mădălinei ca recomandare pentru metodologia 1.3: titlul; responsabilul; „De ce”, făcut cum spune Mădălina, din presupuneri și din analizele care le verifică; direcția (ce alegem și ce nu); obiectivul, cu măsură și orizont; revizuirea (cât de des și starea). Proiectele se văd din legătura lor.
10. **Sesiunea de Jurnal lasă o urmă**: data, cine a fost și ce s-a hotărât la fiecare observație.
11. **Cine se ocupă de o observație: cel mai apropiat responsabil.** Ierarhia e organizație, macroproces, proces, subproces, fiecare cu responsabilul lui. De observație se ocupă responsabilul cel mai de jos care există (lămurire sau task pe loc, ori „de discutat” în sesiunea de Jurnal); cei de deasupra doar o văd. Forma, aprobată de Liviu: câmpul `responsabil` (un om sau un rol, ca la livrabil) apare și la proces, la macroproces și la organizație; numele e „responsabil”, nu „owner”. Un responsabil care lipsește trece observația la cel de deasupra, deci o organizație în care doar fondatorul e trecut merge din prima zi. Sistemul de Creștere, în oglindă: livrabil, proiect, strategie, organizație. Responsabilul de proces și de macroproces nu e în metodologia 1.2: merge la Mădălina, pentru 1.3.
12. **Forma sesiunii de Jurnal** (aprobată de Liviu). Observația primește starea „de discutat”; singur, responsabilul alege doar lămurirea sau taskul. Sesiunea de Jurnal o ține orice responsabil, cu echipa lui: aplicația îi arată observațiile „de discutat” din zona lui și de sub ea, iar la fiecare se alege una din cele patru ieșiri. Urma e un fișier al sesiunii de Jurnal: data, cine a fost și, pe rând, fiecare observație cu hotărârea și cu ce a ieșit din ea; observația ține minte sesiunea de Jurnal în care s-a hotărât. Presupunerile pentru strategie trec prin aceeași sesiune de Jurnal. „De ce” al strategiei = presupunerile și analizele care le verifică; „Direcția” = alegerea.
13. **Pe ecranul omului, procesele lui cu declanșator automat** stau sub titlul „Ce rulează singur” (alegerea arhitectului pentru machetă, după „rulează singur” din aplicația de azi; o hotărăște Liviu la machetă).
14. **Nivelul nu e o setare și nu are încuietoare** (aprobat de Liviu): același program la toți, iar ecranul arată ce există. Trecerea la nivelul următor e un pas de instalare făcut de admin. Nivelul e ținut de contract, nu de program (hotărârea 1, închisă).
15. **Nivelul se vede, discret** (cerut de Liviu): programul îl socotește din ce există și îl arată, fără să-l țină undeva. E pe organizație, fiindcă un om poate fi la niveluri diferite în organizații diferite.
16. **Nivelul 3 e fără cazuri** (corectura lui Liviu, verificată în transcrieri). La nivelul 3 specialistul ajută la scrierea proceselor, a subproceselor și a activităților domeniului lui; nu se lucrează cazuri și nu rulează nimic autonom în organizație. Punctele 8, 13, 14 și scenariile 9 și 10 de mai sus, unde pun cazurile, Zona de lucru sau lucrul autonom la nivelul 3, se citesc ca niveluri de după 3. Execuția Sistemului Operațional începe la nivelul 4; nivelurile de după 3 sunt propunerea arhitectului, nehotărâtă.
17. **Nivelurile de execuție** (Liviu): nu există un nivel „doar cu oameni”, fiindcă acela ar fi un CRM. Nivelul 4 e execuția asistată: omul lucrează cazul cu agentul lângă el (o activitate manuală poate exista în proces, dar nu e un nivel). Nivelul 5 e execuția autonomă. Legătura cu sistemul clientului (tranșa B) rămâne o ramură, propusă ca nivelul 6.
18. **Trei feluri de agenți** (Liviu). Agenții personali merg cu omul: asistentul și, mai târziu, alții (coach). Agenții proceselor sunt specializați pe procesul lor: cu același agent se creează procesul, se schimbă și se execută cazurile; nu se face un agent separat pentru execuție. Agentul sistemului organizațional știe cum se fac corect procesele, subprocesele, legăturile dintre ele și rolurile și participă la orice creare sau schimbare de proces, ca modelul să fie coerent. Vine în pachetul de bază al oricărei organizații, cum asistentul vine cu locul personal. **Numele lui e Yobi.** Punctul 13 de mai sus se schimbă: la nivelul 2, unde nu sunt încă agenți de proces, procesele se scriu cu Yobi; de la nivelul 3, conduce agentul procesului, iar Yobi participă.
19. **Agentul rămâne al rolului** (hotărât de Liviu, după simularea pe SSM și SU, calitate, managerul de cont, informarea zilnică și Yobi). Meseria trece prin mai multe procese, iar mandatul ține de rol; un agent al procesului ar fi fie dublat (SSM, în cinci procese), fie cu mai multe mandate deodată (ofertarea, cu trei roluri). „Agentul procesului” din discuție înseamnă agentul rolului care răspunde de proces: cu el se creează și se schimbă procesul. La execuție, la fiecare activitate ajută agentul rolului acelei activități.
20. **Cunoașterea procesului stă la proces și ajunge la orice agent care lucrează în el, în orice fel de lucru** (hotărât de Liviu; criteriul e ce e corect, nu ce e construit). Trei straturi: meseria, la rol (caietul); ce e propriu procesului, la proces (standardul și procedurile activităților); ce ține de om, la om. Față de azi se schimbă: (a) programul dă standardul procesului odată cu rolul, de fiecare dată, fără să depindă de sesiune; (b) rularea autonomă îl primește și ea (§8, „Pornirea unei rulări autonome”); (c) ce învață un agent despre proces într-o rulare autonomă devine observație în Jurnalul Operațional, de unde omul o trece în standard, fiindcă standardul e parte din model (§9).
21. **Metodologia 1.3 e baza** (Liviu, 18 nov.: „consideră că Mădălina a aprobat metodologia 1.3 cum e propusă de noi”). E scrisă în [FounderOS_structura framework v1.3.md](<FounderOS_structura framework v1.3.md>): cele 13 recomandări mai vechi și tot ce s-a hotărât aici. `CLAUDE.md` trimite la ea; specificația trimite încă la 1.2, până la integrare. Ciorna metodei lui Yobi, cu locurile goale pentru Mădălina, e în [metoda-yobi.md](metoda-yobi.md).
22. **Cele patru întrebări de la macheta paginii omului**, cu alegerea arhitectului, de confirmat de Liviu: (a) titlul rămâne „Ce rulează singur”; (b) un task personal legat de proiectul unei organizații se scrie în acea organizație, ca proiectul să-și vadă taskul; (c) calendarul rămâne o placă a lui; (d) prima zi nu are comutatorul dintre vederi.
23. **„Agentul Yobi”, mereu cu „agentul” în față** (Liviu, 18 nov.), ca să nu se confunde cu organizația Yobi. În textele de mai sus, „Yobi” singur, acolo unde e vorba de metodă, se citește „agentul Yobi”. Numele tehnic al rolului rămâne funcția, nu personajul.
24. **Metoda agentului Yobi rămâne ciornă** ([metoda-yobi.md](metoda-yobi.md)) până vine Liviu cu materialele Mădălinei, într-o discuție separată: din ele se scoate felul ei de a scrie procese, se unește cu metodologia și se face cunoașterea rolului.
25. **Trecută în specificație** (18 nov., versiunea a cincea; §22 e secțiunea nivelurilor, F9 e faza, hotărârile sunt 40–56 în §19). Arhitectul a citit diferența rând cu rând și a schimbat trei lucruri, de confirmat de Liviu: (a) nivelul arătat e cel mai mare dintre 1–5, iar legătura cu sistemul de lucru se arată alături, nu ca „nivelul 6”, fiindcă e ramură; (b) nivelul 3 se socotește din orice rol al organizației cu agent, pornit, altul decât agentul Yobi, fie din pachet, fie scris în organizație; (c) titularul agentului Yobi e fondatorul, iar consultantul poate fi al doilea titular cât ține implementarea. Alegeri ale sesiunii care a scris, lăsate așa și tot de confirmat: „doar responsabilul alege lămurirea sau taskul” e o regulă a aplicațiilor și a sesiunii, nu o oprire în comandă (nicio frână nouă); cei de deasupra văd observația în Jurnal și în sesiunea de Jurnal, nu în „Activitatea mea”; agentul Yobi vine pornit, cu onboardingul de făcut; placa calendarului arată agenda din procesul de dimineață, fiindcă pagina nu citește conectorii.
26. **„Titular” e termen canonic** (19 nov.), confirmat de Liviu cu Mădălina: „titularul rolului” sau „titularii rolului”. Verificarea din 19 nov. arătase că termenul nu apare în metodologia 1.0 și 1.1 și nici în SweetProcess; apăruse în specificația v2 pe 10 nov. și urcase în metodologia 1.2. Acum e trecut în metodologia 1.3 (§12) și în specificație (§3 și §19, hotărârea 57). Meniul Rolurile din machetă arată rolul, titularii și agentul, separat.
27. **Macheta drumului pe niveluri, aprobată** (Liviu, 19 nov.; `lucru/machete/h-drumul-pe-niveluri.html`, rapoartele 38a–42a; în specificație, §19, hotărârile 58–63). Hotărârile: (a) puțin în față, restul la cerere: fiecare bucată e un rând închis, cu ce e, starea și ce așteaptă de la om, desfăcut pe loc la apăsare, la Rolurile, la pagina agentului și la Jurnalul Operațional; Sistemul Operațional și Sistemul de Creștere rămân cum erau; (b) Rolurile au două vederi, „Pe roluri” și „Pe oameni”, iar omul și agentul se deosebesc la vedere; pagina rolului e despre rol, iar agentul și omul au pagini separate; (c) pagina agentului e aceeași pentru orice agent: „Ce face”, „Ce știe”, „Ce are voie”, „Cât costă”; (d) asistentul e agent de la nivelul 1: placa lui înlocuiește „Ce rulează singur” (alegerea (a) de la punctul 22); celelalte trei alegeri de la punctul 22 rămân; (e) agenții vin instalați, omul nu își adaugă unul; (f) asistentul vine cu omul în organizație și se vede acolo, cât spune §7 despre rolurile personale. Rămâne pentru mai târziu, nehotărât: citirea și corectarea notelor agentului de către om.


