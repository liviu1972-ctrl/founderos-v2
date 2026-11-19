# Aplicația founderOS (interfața de bază)

Vine cu programul. E locul din care fondatorii și managerii conduc organizația (§13). O organizație o folosește până când declară alta în `loc.yaml` (`interfata: <id>`). Cazurile proceselor nu se lucrează aici, ci în sistemul de lucru al fiecărui proces; pentru cele din sistemul de lucru de bază, în Zona de lucru (`interfete/zona-de-lucru/`).

## Ce face

- „Activitatea mea”, doar ce ține de conducere: observațiile de analizat, livrabilele de acceptat, taskurile omului din afara cazurilor (născute din observații și din livrabile) și cele ale proceselor despre founderOS, livrabilele și proiectele lui, ce îl așteaptă în taskurile altora. Două vederi, alese de om: „o cerere mare” (implicită) și „patru plăci”; alegerea se ține în `personal\setari.yaml`, prin server.
- Sistemul Operațional, doar modelul: macroprocesele, procesele (și grupul „founderOS”), activitățile cu rolul și felul lor de lucru, ramurile, pașii, procedura; la fiecare proces, unde se lucrează cazurile (Zona de lucru, cu numărul celor deschise, sau alt sistem, cu trimiterea acolo). „Schimbă cu agentul” pe proces și pe activitate (sesiunea rolului pe element) și „Ce s-a schimbat”, din istoricul Git și din observațiile închise cu schimbarea modelului.
- Schema procesului (2.2.0–2.3.0): „Listă” sau „Schemă”, desenată de program din model; clicuri până la pași și procedură; harta proceselor. Modelul se schimbă de lângă schemă, vorbind sau arătând (un loc dintre cutii, o săgeată, o cutie), ori dintr-o imagine („Adu o schemă”): agentul face o propunere, desenată peste procesul de acum, pe care un administrator o păstrează sau la care se renunță; alt membru o trimite ca observație. „?” pune întrebarea golului sau a ce a ghicit agentul. „Cum a fost”: procesul la o zi din trecut.
- Sistemul de Creștere întreg: strategii (create și schimbate), proiecte (create, pornite, schimbate, închise cu decizia și cu „Ce se schimbă în model?”, fiecare schimbare devenind un task al omului), etape (adăugate, redenumite, mutate), livrabile (create, schimbate, date la acceptat, acceptate sau întoarse la refacere) și taskurile lor.
- Rolurile: fișa, mandatul, titularii (unul sau mai mulți), agentul rolului (sau „fără agent”), de unde vine rolul (scris în organizație sau din ce pachet și ce versiune), activitățile pe feluri de lucru, rulările agentului cu trimitere la task și costul, doar la cerere.
- Aceeași suită cu Zona de lucru (2.4.0, raportul 35a): aceeași ramă și aceleași piese, din aceleași fișiere; sus, sub organizație, comutatorul dintre cele două aplicații, când organizația are un proces al ei în sistemul de lucru de bază; nu și pentru cine lucrează doar în Zona de lucru (`om.aplicatie`, contractul 1.7).
- Cine face, cu omul întâi: „Andreea, Cristina, cu agentul Uhura (agentul rolului Manager de cont)”, oriunde apare o activitate sau un responsabil; butonul de ajutor, la fel: „Lucrează cu agentul Uhura (agentul rolului Manager de cont)”. Felul fiecărui element (proces, activitate, subproces, proiect, livrabil, task, observație, rol…), cu numele canonic, mic și gri, unde nu reiese din pagină.
- Agentul personal al omului, jos în meniu, lângă om („agentul tău personal: Janice Rand”); ajută pe ce e al omului: „Activitatea mea”, un task fără rol, o observație de scris sau de analizat. Pe treaba unui rol ajută agentul rolului.
- Jurnalul Operațional: scrierea, analiza și închiderea observațiilor, cu cele patru ieșiri: o lămurire, un task, un proiect, schimbarea modelului.
- Taskul: checklistul, „Gata” cu rezultat, lucrul cu agentul, „Scrie o observație”, schimbarea taskului cu bagheta („mai clar”, „pașii din text”, „gata când”), comentariile și istoricul. La „conflict” arată ce a scris omul și ce e acum.
- Prima zi: o organizație goală arată capitolele goale și „scrie primele procese cu agentul”.
- Pagina omului (2.7.0, nivelul 1, contractul 1.8): pe locul personal, plăcile „Instalarea” (cât nivelul are pași rămași), „Activitatea mea” (taskurile personale de la ziua lor și, doar de citit, ce așteaptă omul în organizațiile lui, cu trecerea în aplicația fiecăreia), asistentul („<Personaj>, asistenta ta”, cu ce face singur(ă), rezultatul și „Păstrează” la taskurile propuse), calendarul (din rezultatul de dimineață) și „Organizațiile mele”, cu nivelul fiecăreia; „Task nou”, cu ziua și durata; prima zi, cu pașii instalării. Pagina agentului (`#/agent/<rol>`, acum a asistentului): „Ce face”, „Ce știe”, „Ce are voie”, „Cât costă”, ca rânduri la cerere (`la-cerere.js`, piesa comună a aplicației), apoi onboardingul și „În <organizație>”.
- Caută în pagină; recitește locul la 30 de secunde, fără să deseneze peste ce scrie omul; are butonul „copiază”; merge pe lățimea unui telefon.

## Ce nu face

- Nu arată cazurile organizației și taskurile lor (§8): sunt în sistemul de lucru. Excepția: taskurile pentru om ale proceselor despre founderOS.
- Nu schimbă modelul cu formulare: îl schimbă oamenii, cu agentul (fără editor de procese, hotărârea lui Liviu, 17 nov.).
- Nu ține date și nu scrie fișiere: după fiecare scriere recitește instantaneul. Propunerea stă la server, în afara locului, până la „Păstrează”; pagina ține doar locul arătat și ziua din „Cum a fost”.

## Ce ține în pagină

Fără pas de compilare și fără nimic adus din afară la deschidere (§18). Copiate întocmai, cu licența lor în `licente/`:

| Ce | Unde | Sursa și versiunea | Licența | Cât cântărește |
|---|---|---|---|---|
| Fontul Inter, variabil (grosimile 100–900), literele latine și cele românești (ș, ț, ă, â, î) | `pagina/fonturi/inter-latin.woff2`, `inter-latin-ext.woff2` | Inter, versiunea fontului v20, din `@fontsource-variable/inter` 5.3.0 (fișierele `inter-latin-wght-normal` și `inter-latin-ext-wght-normal`), autor Rasmus Andersson | SIL Open Font License 1.1 (`licente/inter-OFL-1.1.txt`) | 48 KB + 85 KB |
| Iconițele: 60 din setul Lucide, doar cele folosite (aceleași în Zona de lucru) | `pagina/iconite.js` | `lucide-react` 1.49.0 (formele SVG din `dist/esm/icons`), scoase cu un script, fără bibliotecă | ISC (`licente/lucide-ISC.txt`) | 11 KB |

Aspectul ia din ghidul Punții V4 din v1 (paleta „verde”, scara mărimilor, pastilele, rândurile pe o foaie, un singur buton plin pe ecran), nu tehnologia ei. Respectă tema calculatorului (lumină sau întuneric) și `prefers-reduced-motion`.

**Piesele comune ale suitei** (raportul 35a) au sursa aici și o copie întocmai în Zona de lucru: `pagina/comun.css`, `comun.js`, `schema.js`, `schema-vedere.js`, `logica.js`, `iconite.js`, fonturile și `licente/`. O schimbare se face aici și se aduce în Zonă cu `node interfata.js comune` (lista e `COMUNE`, în `nucleu/interfete.js`); `npm test` și `pachet.js verifica zona-de-lucru` nu trec cât timp copia diferă, iar un test cere ca `stil.css` al fiecărei aplicații să nu rescrie un selector din `comun.css`. În `stil.css` de aici stau doar piesele care există numai în founderOS (prima pagină, Creșterea, Rolurile, ieșirile din Jurnal, propunerea de pe schemă, rândurile la cerere, Pagina omului, pagina agentului); culoarea verde e cea implicită din `comun.css`. Tot numai ale founderOS sunt `la-cerere.js` și `omul.js` (2.7.0): nu stau în `index.html`, ci le încarcă `app.js` la pornire, ca pagina să încarce aceleași fișiere ca Zona de lucru.

## Limitele cunoscute (tranșa B)

- Nu trimite taskuri unui om care nu e membru (`task.trimite`), nu citește numărul de cazuri din alt sistem de lucru și nu arată nepotrivirile cu el: sunt tranșa B (§19, 29).
- „Din ce observație” vine o schimbare a modelului se vede din observațiile închise cu „schimbarea modelului” despre proces sau activitate; o schimbare păstrată din aplicație (2.3.0) o poartă și în commit. Una făcută din chat, nu.
