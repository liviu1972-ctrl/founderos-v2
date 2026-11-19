# Istoricul interfeței de bază

## 2.7.0, 19 nov. 2026

Nivelul 1 (§13, §22; macheta aprobată `lucru/machete/h-drumul-pe-niveluri.html`; raportul 44a), pe contractul 1.8. Pe locul personal, aplicația e **Pagina omului**: plăcile („Instalarea” cât nivelul are pași rămași, „Activitatea mea”, „<Personaj>, asistenta ta”, „Calendarul”, „Organizațiile mele” când există), fără comutatorul dintre vederi; „Activitatea mea” adunată din organizațiile omului, doar de citit (`GET /server/activitate`, lărgit la observații, livrabile, proiecte și schimbările de model), fiecare rând cu organizația și proveniența și cu trecerea în aplicația ei; placa asistentului cu ce face singur(ă): cadența ca fereastră, ultima rulare, rezultatul (întreg la clic) și „Păstrează” la taskurile propuse; calendarul din rezultatul de dimineață; „Task nou” cu titlul, ziua, durata și, doar dacă omul are proiecte, proiectul (cel al unei organizații se scrie acolo, `POST /server/task-organizatie`); prima zi, cu pașii instalării; „Nivelul 1 · Asistentul” sub numele omului, cât n-are nicio organizație; capitolele organizației ascunse cât omul n-are nimic în ele. **Pagina agentului** (`#/agent/<rol>`), aceeași pentru orice agent, acum a asistentului: antetul, apoi la cerere „Ce face”, „Ce știe”, „Ce are voie”, „Cât costă”, apoi onboardingul și „În <organizație>”. **Rândurile la cerere** (`la-cerere.js`), piesa comună a aplicației: rândul închis cu rezumat și semn, desfăcut pe loc, mai multe deodată, ținut deschis la redesenare. `la-cerere.js` și `omul.js` sunt doar ale aplicației founderOS: le încarcă `app.js`, ca `index.html` să rămână același cu al Zonei de lucru.

## 2.6.0, 18 nov. 2026

Lățimile paginii pe desktop și schema în fila ei (hotărârea lui Liviu, 18 nov.). Două lățimi, mereu centrate (`comun.css`): paginile de citit rămân la 860 px; listele capitolelor (Sistemul Operațional, Sistemul de Creștere, Rolurile, Jurnalul Operațional) și pagina procesului au 1150 px, cu schema în cadrul ei. „Deschide separat”, în bara schemei, deschide schema într-o filă nouă (`#/schema/<proces>`), pe toată fereastra, fără meniu: clicul pe o cutie deschide același sertar, propunerea omului se vede desenată, iar fila se ține singură la zi (recitirea paginii și, la 5 secunde, propunerile), deci poate sta pe al doilea monitor cât omul vorbește cu agentul. Schimbarea modelului („Schimbă vorbind”, „Păstrează”, „Renunță”) rămâne în pagina procesului. Piesele sunt comune (`butonSeparat`, `separat` și `plin` în `schema-vedere.js`).

Fila se deschide în browserul calculatorului, nu în cel în care stă aplicația (serverul o deschide, cu deschizătorul de la pornire), ca omul s-o mute pe alt ecran; dacă serverul nu poate, pagina deschide o filă nouă. Fiind browsere diferite, cele două își vorbesc prin server (`/server/schema-separata`, stare doar în memorie): fila dă semn la 2 secunde. Cât e deschisă, în pagina procesului schema stă strânsă într-un rând („Schema e deschisă separat”, cu „Arat-o și aici”) și se întoarce singură când fila se închide. Un clic în fila separată pe un „+”, pe o săgeată sau pe „Schimbă aici” pune locul în „Schimbă vorbind” din pagină; când pagina trimite cererea, păstrează sau renunță, fila se desenează din nou pe loc.

## 2.5.0, 18 nov. 2026

Proba cap-coadă pe SalesONE (raportul 36a), pe contractul 1.7. Comutatorul nu se arată omului care lucrează doar în Zona de lucru (`om.aplicatie`). Două bife la rând (sau o bifă și „Gata”) nu mai dau „conflict” omului cu el însuși: scrierile pe același element pleacă una după alta, iar versiunea depășită chiar de el pleacă la zi (`versiuneaDeTrimis`, `tineMinteScrierea` în `logica.js`). Unde merge cazul după un task dintr-un subproces se spune ca motorul (următoarea din subproces, „apoi” sau activitatea de după locul lui), nu „E ultima activitate”. Schema unui caz se derulează la noul loc după ce cazul s-a mutat (`Schema.loculCazului`).

## 2.4.0, 17 nov. 2026

Aceeași suită cu Zona de lucru (raportul 35a). Piesele comune ale celor două aplicații au acum o singură sursă, aici, în `pagina/`: `comun.css` (nou, desprins din `stil.css`: rama, piesele, schema, fontul, lumina și întunericul), `comun.js` (în plus: meniul, omul jos cu setările lui, comutatorul, căutarea, pornirea, felul de lucru, cine face, activitățile în ordine, butonul de ajutor pe task), `schema-vedere.js` (nou: pânza schemei, clicul și sertarul, scoase din `app.js`; founderOS își pune propunerea, observațiile și „Schimbă aici” prin cârlige), `logica.js` (cu funcțiile Zonei: decizia la „Gata”, sfârșitul cazului, ramurile de la închidere), `schema.js` (locul unui caz pe schemă), `iconite.js`, fonturile și licențele. Zona de lucru le are copiate întocmai (`node interfata.js comune`); un test prinde depărtarea. Sus, sub organizație, comutatorul dintre founderOS și Zona de lucru, când organizația are un proces al ei în sistemul de lucru de bază (pe pagina unui astfel de proces, duce la același proces); rândul „Zona de lucru” din setări a plecat, iar trimiterile spre Zonă se deschid în aceeași fereastră. Felul „cu agentul” are aceeași culoare în toată suita. Butonul de ajutor pe task spune agentul întâi: „Lucrează cu agentul Uhura (agentul rolului Manager de cont)”, „Lucrează cu Janice Rand (agentul tău personal)”.

## 2.3.0, 17 nov. 2026

Schema procesului, partea a doua (raportul 34a, pe contractul 1.6): lângă schemă, „Schimbă vorbind”; agentul schimbă modelul ca propunere, desenată peste procesul de acum (ce apare verde, ce dispare tăiat, ce se schimbă marcat), cu un rând în cuvinte și conversația pe aceeași propunere. „Păstrează” (administratorii) sau „Renunță”; ceilalți membri „Trimite ca observație”, iar propunerea atașată se vede și se păstrează din Jurnal. Arătând: „+” între două cutii, o săgeată sau „Schimbă aici” pe o cutie aleg locul cererii. „?” pune o singură întrebare (golul sau ce a ghicit agentul), cu loc de răspuns. „Adu o schemă” (o imagine devine ciorna procesului deschis sau a unuia nou, din Sistemul Operațional). „Cum a fost”: schema de la o zi din trecut și ce s-a schimbat de atunci. Butonul de ajutor al Zonei: numele agentului întâi. Iconița `upload` (Lucide 1.49.0).

## 2.2.0, 17 nov. 2026

Schema procesului, partea întâi (raportul 33a, pe contractul 1.5): pagina procesului are vederile „Listă” și „Schemă”, alegerea fiind a omului, ținută în `personal\setari.yaml`. Schema e desenată de program din model, fără nimic aranjat de mână: benzile pe rol (și a celor din afară), începutul, activitățile cu semnul felului de lucru, deciziile, subprocesele strânse și desfăcute la clic, fazele, sfârșiturile, trimiterea la alt proces; la clic pe o activitate, pașii, procedura, omul și agentul în casete separate; la clic pe un pas, partea lui din procedură; „nou” și „schimbat” din istoric, punctul observațiilor deschise, „?” pe golurile care opresc lucrul și lista „de lămurit” la cerere; „Scrie o observație” de pe o cutie; mărire, micșorare, „potrivește”; scoaterea ca imagine. Harta proceselor în Sistemul Operațional. Cine face se spune cu omul întâi: „Liviu, cu agentul Scotty (agentul rolului Specialist packaging)”.

## 2.1.0, 17 nov. 2026

Finisajele cerute de Liviu (raportul 32a), pe contractul 1.4 cu adăugirile din 17 nov.: cine face se spune cu rolul în față („Manager de cont · Andreea, Cristina · agentul rolului: Uhura”), fără „o face X, cu Y”; Rolurile spun titularii (mai mulți, unde sunt), agentul rolului și de unde vine rolul; agentul personal al omului apare jos, lângă om, și ajută pe „Activitatea mea”, pe un task fără rol și pe observații; felul fiecărui element, cu numele canonic, mic și gri, unde nu reiese din pagină; subprocesul cu numele lui; observația cu subiectul ei.

## 2.0.0, 17 nov. 2026

Aplicația founderOS (tranșa A, contractul 1.4), după macheta `lucru/machete/d-founderos.html`: o versiune mare, fiindcă taskurile și cazurile organizației au plecat în Zona de lucru (`interfete/zona-de-lucru/`). „Activitatea mea” doar cu ce ține de conducere, în două vederi alese de om și ținute în `personal\setari.yaml`; un meniu în stânga, mereu vizibil, cu „Activitatea mea” și cele patru capitole (la telefon, un rând sub bară; raportul 27a); taskul unui proces despre founderOS spus pe limba omului; Sistemul Operațional doar ca model, cu unde se lucrează cazurile și grupul „founderOS”; Sistemul de Creștere întreg (strategii, proiecte, etape, livrabile, taskuri, acceptarea, închiderea cu decizia și „Ce se schimbă în model?”); Rolurile cu costul la cerere; Jurnalul cu cele patru ieșiri; „Schimbă cu agentul” pe proces și pe activitate; prima zi. Rămân conflictul de versiune, recitirea, sesiunea rolului, bagheta, căutarea, „copiază” și lățimea de telefon. Aspectul (raportul 28a): fontul Inter și iconițele Lucide, copiate în pagină (fisa.md); paleta verde în lumină și în întuneric; meniul în stânga cu semnul și numele organizației sus și omul de la calculator jos, cu setările lui (prima pagină, Zona de lucru, recitirea, chatul); rândurile pe o foaie, pastile, avatare cu nuanțe, stări goale; o trecere scurtă la schimbarea paginii. Pagina taskului unui proces despre founderOS nu mai arată descrierea scrisă de program.

## 1.3.0, 13 nov. 2026

Pe contractul 1.3 (pachetul 22): la „Te așteaptă” apar și schimbările tale înlocuite la unirea a două calculatoare (același câmp, schimbat de doi oameni), cu valoarea ta și butonul „Am văzut”; la un rol fără agent nu se oferă „Pornește agentul”; „Activitatea mea” se recitește ca restul paginii; un task închis nu mai arată „de făcut” în formular.

## 1.2.1, 13 nov. 2026

Proba finală (raportul 20): la taskul unui rol fără agent, pagina nu mai oferă „Pornește agentul”, ci o sesiune fără rol; conflictul de la salvare se aduce în vedere (se arăta sus în panou, nevăzut).

## 1.2.0, 12 nov. 2026

Pachetul 19: răspunsul agentului se arată formatat (titluri, liste, tabele, **tare**, cod), fără semnele Markdown; ce așteaptă acordul omului (regulile „întreabă” din drepturile lui) se arată separat, cu comanda de continuat în chat; capitolul „Activitatea mea”, peste toate locurile omului de pe calculator, doar citire.

## 1.1.0, 12 nov. 2026

Pe contractul 1.2 (pachetul 17): sesiunea rolului pe un task, din pagină, cu răspunsul, costul și comanda de continuare în chat; bagheta („mai clar”, „pașii din text”, „gata când”), ca propunere; rulările autonome și fișa întreagă la Roluri; fișierele cazului; „te așteaptă”; căutarea în pagină; butonul „copiază”; recitirea la 30 de secunde, care nu desenează peste o ciornă; lățimea de telefon.

## 1.0.0, 12 nov. 2026

Prima versiune: cele patru capitole ale metodologiei și „taskurile mele”, cu operațiile contractului pe task, caz, livrabil și observație, versiunea elementului și conflictul arătat omului. Un task asistat arată comanda cu care se deschide sesiunea în loc.
