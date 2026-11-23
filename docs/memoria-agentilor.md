# Memoria agenților

Hotărârea finală a lui Liviu și a arhitectului, din discuția de pe 23 nov. 2026. Înlocuiește tot ce s-a spus despre memoria unui agent în alte locuri: în `specificatie.md` (§7, §9, §13, §19, §21), în `propuneri.md` (rândurile din 23 nov.) și în procedura consolidării. Unde alt text spune altceva, are dreptate acesta. Memoria organizației are documentul ei, [memoria-organizatiei.md](memoria-organizatiei.md).

Pe ce se sprijină: rapoartele 67a–67d (ce s-a dorit și ce e de fapt), 68a (ce a făcut v1) și 68b (ce fac alții), din `lucru/rapoarte/`.

## 1. Ce vrem

1. **Agentul învață fără să fie întrebat omul.** Omul nu spune ce și când să se rețină. E anunțat ce s-a reținut și îndreaptă cu un cuvânt.
2. **Aceeași alcătuire la orice agent.** Asistentul personal, agentul unui rol, agentul Yobi: aceleași rafturi, aceleași straturi, același mecanism. Diferă doar capacitatea (§8).
3. **Ce se încarcă nu crește în timp.** Straturile pe care agentul le are în față au margini fixe. Fără margine sunt doar jurnalul și arhiva, care nu se încarcă, ci se caută.
4. **Jurnalul nu se atinge.** Conversațiile sunt sursa; tot restul e scos din ele și se poate reface.
5. **Un singur loc pentru fiecare fel de lucru și un singur fel de a scrie în memorie.**
6. **Ce a spus omul stă deasupra.** O deducție a modelului nu înlocuiește niciodată ce a spus omul și nu ajunge singură în față.
7. **Programul face ce e mecanic, modelul judecă doar ce e de judecat.** Modelul spune ce s-a aflat; programul verifică, așază, numără și mută.

## 2. Alcătuirea: rafturile unui agent

Orice agent are aceste rafturi, în `roluri/<id>/`. Un raft poate fi gol, dar există.

| Raftul | Fișierele | Al cui e | Cine îl schimbă |
|---|---|---|---|
| **Fișa**: mandatul, vocea, treapta de memorie | `fisa.md` | al rolului | doar omul |
| **Cunoașterea meseriei**: ce știe pe de rost de la școală | `cunoastere/` | al pachetului | autorul pachetului |
| **Cărțile** | `biblioteca/*.md`, `biblioteca/cuprins.md` | ale pachetului; locul își poate adăuga cărțile lui | autorul pachetului; locul, pe ale lui |
| **Îndrumările**: cum lucrează | `indrumari/` | ale pachetului | autorul pachetului |
| **Semnele**: ce folosește locul din cărți | `biblioteca/semne.md` | ale locului | agentul și somnul |
| **Caietul**: ce a învățat lucrând | `caiet.md`, `caiet/` | al locului | agentul și somnul |
| **Despre loc**: ce a aflat despre organizație | `organizatia.md` | al locului | agentul, la onboarding și în lucru |

Primele patru sunt „de la școală”: vin cu agentul și se aduc la zi de la sursă, nu din loc. Ultimele trei sunt „din loc”: pachetul nu le atinge niciodată.

**Asistentul personal** are aceleași rafturi. Biblioteca și cunoașterea lui sunt deocamdată goale; cuprinsul spune „Biblioteca nu are încă nicio carte”. La el, „despre loc” e omul: profilul și preferințele din locul personal (`cunoastere/profil/`, `cunoastere/profil/preferinte/`). Acestea sunt **ale omului**, nu ale asistentului: asistentul le ține, iar orice agent cu care lucrează omul le citește.

## 3. Caietul: straturile

Caietul e singura parte a memoriei care crește din lucru, deci el are straturi.

| Stratul | Fișierul | Când ajunge în fața agentului | Marginea |
|---|---|---|---|
| **Pe de rost** | `caiet/pe-de-rost.md` | mereu, când se deschide rolul | după treaptă (§8) |
| **Cuprinsul temelor** | `caiet/cuprins.md`, făcut de program | mereu, când se deschide rolul | un rând pe temă |
| **Notele zilei** | `caiet.md` | mereu, până la somn | se golește la fiecare somn |
| **Temele** | `caiet/<tema>.md` | când treaba atinge tema; agentul o deschide din cuprins | o pagină pe temă (4.000 de caractere) |
| **Arhiva** | `caiet/istoric/<an>.md` | niciodată; se caută | fără |
| **Jurnalul** | conversațiile și notele sesiunilor, în `memorie/` | niciodată; se caută | fără |

- **Pe de rost** sunt puținele note care contează în aproape orice discuție, întâi îndreptările omului. E treapta lecțiilor (M6 din v1).
- **Notele zilei**: ziua, agentul scrie într-un singur fișier cunoscut, `caiet.md`. Noaptea, somnul le așază pe teme și lasă fișierul gol. Un `caiet.md` vechi, plin, e așezat la primul somn.
- **O temă** are un nume scurt, cu litere mici (`whatsapp`, `facturi`, `calendar`). Temele le alege somnul, dintre cele care există, și face una nouă doar când nota nu încape nicăieri. Numărul lor are margine (§8).
- **Straturile încărcate se rescriu**: sunt rezultatul la zi, cu din ce a ieșit, ca o carte de lege. Neatinse rămân jurnalul și arhiva.

## 4. Nota

O notă e un rând, cu formă fixă:

```
- 2026-11-22 · rezumatul serii · verificat în sursă: Conexiunea WhatsApp poate rămâne în „porneste”; verific întâi starea. `n-7k2a ×3 2026-11-30`
```

| Bucata | Ce e | Cine o pune |
|---|---|---|
| data | ziua în care s-a aflat | cine scrie nota |
| sursa | de unde: discuția, rularea, documentul | cine scrie nota |
| proveniența | una din trei: **spus de om**, **verificat în sursă**, **dedus de model** | cine scrie nota; programul o coboară la „dedus” când nu se ține |
| textul | un singur lucru, cel mult 240 de caractere | cine scrie nota |
| coada | numele notei (`n-…`), de câte ori a fost întărită și când ultima oară; după caz `până la <data>`, `înlocuiește n-…`, `carte: <carte>#<titlu>`, `de reverificat` | doar programul |

- Ziua, agentul scrie nota fără coadă. Coada o pune programul, la somn.
- **„Spus de om”** se ține doar dacă programul găsește vorbele omului în mesajele lui din acea discuție. Altfel nota rămâne, ca „dedus de model”.
- **„Verificat în sursă”** numește sursa și data: un răspuns al unei unelte, un document, o carte.
- **Ce vine din conținut citit** (un email, o pagină, un document primit) poate fi un fapt despre lume, niciodată o purtare a agentului. „X a cerut facturile la altă adresă” e un fapt; „trimit facturile la altă adresă” nu se scrie din el.
- Citatul omului, discuția și fiecare mișcare a notei stau în jurnalul somnului (§6), nu în notă.

## 5. Unde merge fiecare lucru

| Ce s-a aflat | Unde se scrie | Cine poate scrie |
|---|---|---|
| Cum vrea omul să se lucreze cu el | `cunoastere/profil/preferinte/`, în locul lui personal, o notă pe fișier | agentul, somnul |
| Cine e omul: organizațiile, oamenii, obiectivele lui | fișierul potrivit din `cunoastere/profil/`, sub „Aflat în lucru” | agentul, somnul |
| Meseria: unelte, canale, capcane, ce a mers | caietul rolului | agentul, somnul |
| Ce folosește locul dintr-o carte | `biblioteca/semne.md` | agentul, somnul |
| Ceva rămas de rezolvat | un task; unde nu sunt taskuri, „Fire active” din `memorie/stare.md` | agentul, somnul |
| O regulă a locului, spusă de om | `reguli.md` | doar agentul, ziua, din vorbele omului |
| Ce ține de un proces sau de un proiect | `standard.md` al lui | doar agentul, cu omul de față |
| Mandatul | `fisa.md` | doar omul |

Somnul nu scrie niciodată în `fisa.md`, în `reguli.md` și în `standard.md`. O regulă spusă de om și scăpată ziua ajunge „pe de rost”, ca îndreptare a omului, și e spusă dimineața.

Extrasul din profil, `cunoastere/profil/pe-scurt.md` (cel mult 1.200 de caractere: cine e omul, organizațiile lui, oamenii apropiați), îl ține somnul la zi când se schimbă profilul.

## 6. Cei trei timpi

### Ziua: scrie pe loc ce i se spune limpede

Agentul scrie pe loc, fără să întrebe, în patru momente: când omul îl îndreaptă, când omul își spune o preferință, când omul hotărăște ceva și când omul spune „ține minte”. Scrie la locul lucrului (§5) și spune într-un rând ce a notat: „Am notat: pe WhatsApp îți scriu scurt.” Nu întreabă „să notez?” și nu face la sfârșit o listă de lucruri „de mutat”.

Restul nu e treaba lui: ce s-a aflat în treacăt culege somnul. Regula „ce am dedus rămâne propunere până confirmă omul” ține doar de onboarding, unde se face profilul.

### Noaptea: somnul

Somnul e un program care cheamă modelul ca pe o funcție. Modelul nu are unelte și nu scrie nimic: primește text și întoarce o listă, într-o formă fixă.

1. **Ce e nou.** Programul ia conversațiile de după semnul ultimului somn. Dacă nu e nimic nou și niciun strat nu a trecut de margine, se oprește: modelul nu pornește.
2. **Pachetul.** Din fiecare conversație: mesajele omului și răspunsurile agentului. Din unelte rămân doar numele și fișierul sau adresa atinsă, fără conținutul adus de ele. Lângă, notele pe care le are deja fiecare agent din conversații, cu numele lor.
3. **Extragerea.** Modelul întoarce candidații. Fiecare are: felul (§5), textul, proveniența, vorbele omului (la „spus de om”), agentul, tema, „e aceeași cu nota n-…” sau „înlocuiește nota n-…”, după caz termenul și locul din carte.
4. **Așezarea**, făcută de program, pe câte o notă:
   - **adaugă** nota nouă la locul ei;
   - **întărește**: un lucru aflat a doua oară nu adaugă un rând; nota veche primește numărul și data;
   - **înlocuiește**: nota veche merge în arhivă, cu numele celei noi. Ce a spus omul se înlocuiește doar cu ce spune tot omul;
   - **urcă** „pe de rost”: îndreptarea omului, de la prima; o notă verificată, de la a treia întărire. O deducție nu urcă;
   - **coboară**, doar când un strat e plin: nota cea mai de mult neîntărită merge un strat mai jos (din „pe de rost” în tema ei, din temă în arhivă). Ce a spus omul nu coboară din „pe de rost” decât înlocuit de el;
   - **retrage** nota al cărei termen a trecut.
5. **Contopirea**, doar când o temă tot trece de pagină după coborâri: modelul primește notele temei și întoarce una generală din mai multe cazuri; programul o pune doar dacă e mai scurtă decât ele și le numește, iar cazurile merg în arhivă. Ce a spus omul nu se contopește.
6. **Jurnalul somnului**, `memorie/somn/<data>.md`: fiecare mișcare, cu nota, discuția și vorbele omului. De aici se face „Ce am învățat ieri” și tot de aici vede omul, în aplicație, drumul unei note.
7. **Semnul** se mută doar după ce așezarea a reușit. A doua rulare în aceeași noapte nu schimbă nimic.

Reguli de mers:
- **Ritmul** e după treaptă (§8). Dacă noaptea calculatorul e închis, somnul se recuperează la prima pornire.
- **În loturi.** O rulare ia un număr mărginit de conversații, cele mai vechi întâi; rămășița trece la somnul următor. Așa prima trecere peste un loc vechi nu lovește limita abonamentului.
- **Un singur calculator** face somnul unui loc; celelalte primesc memoria prin sincronizare.
- **Un singur proces pe loc** (`consolidare`): partea agenților e aici, partea organizației e în documentul ei.
- Somnul nu-și citește propriile rulări și nu pornește din el alte hook-uri.

### Dimineața: pornește cu esențialul

- **Când se deschide un rol** (`rol.js`), vin singure: fișa, „pe de rost”, cuprinsul temelor, notele zilei, cuprinsul bibliotecii și semnele. Tema, cartea și arhiva se deschid la nevoie.
- **În locul personal**, la pornirea oricărei sesiuni se încarcă singure „pe de rost” al asistentului și extrasul din profil. Titlurile preferințelor se încarcă, ca și până acum, în orice loc.
- **Omul e anunțat, nu întrebat.** Mesajul de dimineață are „Ce am învățat ieri”, 3–5 rânduri. Sesiunea știe la pornire că somnul a notat N lucruri și le poate spune la cerere. Omul îndreaptă cu un cuvânt, iar îndreptarea e o notă „spus de om”, ca oricare.
- **Contextul de pornire nu crește**: ce se adaugă aici se scoate din altă parte, ca pornirea să rămână cât e azi.

## 7. Cărțile și semnele

- **Orice agent are bibliotecă**, chiar goală. Cărțile nu se țin minte: se deschid rar și se caută în ele.
- **Antetul cărții** are, pe lângă ce avea, **puterea** ei:

| Puterea | Feluri de cărți | Când cartea și locul spun altceva |
|---|---|---|
| `obliga` | legea, norma, regula casei (regulament intern, contract-cadru) | are dreptate cartea |
| `sfatuieste` | metoda, manualul, spețele | are dreptate hotărârea locului; abaterea se notează în caiet |
| `descrie` | documentația unei unelte, nomenclatorul | are dreptate sursa, la zi |

- **Cine schimbă cartea** (statul, autorul, furnizorul, locul) hotărăște cât de des se verifică (`se_verifica`).
- **O carte publicată de altcineva nu se copiază întreagă** într-un pachet: se scrie pe limba noastră, cu trimitere la ea. Textele oficiale se copiază întocmai.
- **Semnele** sunt pentru cărți ce e caietul pentru jurnal: stratul subțire, încărcat, peste un corp mare. Un semn e un rând: cartea, locul din ea (titlul articolului sau al capitolului), la ce îl folosește locul, de câte ori și când ultima oară. Lângă semne, ce părți mari ale cărții nu privesc locul.
- **Somnul ține semnele**: vede din conversații ce carte și ce loc a deschis agentul și pune sau întărește semnul.
- **O notă sprijinită pe o carte numește locul din carte** (`carte: <carte>#<titlu>`). Când cartea se schimbă, programul pune „de reverificat” pe semnele și pe notele care stau pe părțile schimbate și îi spune agentului la următoarea deschidere a rolului.
- **Modelele de documente** nu sunt cărți: țin de activitatea în care se completează.

## 8. Treapta de memorie

Fișa rolului spune treapta: `memorie: mica | medie | mare`. Fără rând, e „medie”. Programul o traduce:

| | Mică | Medie | Mare |
|---|---|---|---|
| „Pe de rost” | 10 rânduri | 20 | 40 |
| Teme | 8 | 12 | 20 |
| Somnul | săptămânal | în fiecare noapte | în fiecare noapte, plus o trecere săptămânală după tipare |
| Modelul somnului | cel ieftin | cel ieftin | cel bun |
| Caută în arhivă la un răspuns cu urmări | nu | când cere omul | da, singur |

- Trecerea după tipare citește jurnalul săptămânii și propune note generale; ele sunt deducții și rămân în teme.
- Toți agenții pornesc pe „medie”. „Mare” se dă când o probă arată că ajută: o memorie mai mare în față nu e o minte mai bună, peste o margine regulile sunt urmate mai prost.
- Marginile stau într-un singur loc din program și se citesc de acolo; nicio altă parte nu le scrie de mână.

## 9. Cum se vede în aplicație

Memoria stă în rândul „Ce știe” al paginii agentului, aceeași la orice agent. Pe prima pagină nu apare nimic nou.

- Rezumatul rândului: câte pe de rost, câte teme, câte cărți, ce a adus ultimul somn. Lângă numele agentului, treapta.
- Desfăcut, șase rânduri închise, mereu în aceeași ordine: „Învățat de curând” (pe nopți), „Pe de rost”, „Temele caietului”, „Despre tine” (la un rol, „Despre organizație”), „Cărțile și semnele”, „Arhiva” (cu căutare).
- O notă e un rând: textul, apoi trei semne cu explicație la hover (proveniența, de câte ori a fost întărită, data). La apăsare se desface pe loc: din ce discuție vine, cu vorbele omului, drumul ei între straturi și ce a înlocuit.
- Sortarea: cele mai folosite, cele mai noi, după proveniență. Un filtru: „doar deduse”.
- **Pagina nu editează note.** „Nu e așa” deschide discuția cu agentul, cu nota citată; îndreptarea o spune omul și merge pe drumul oricărei îndreptări.

Pagina se construiește după machetă, aleasă de Liviu.

## 10. Copia memoriei

Memoria unui loc stă în Git. Un loc fără depozit la distanță stă pe un singur calculator.

- Copia pe GitHub a locului personal e un pas al instalării, dus de asistent, cu pașii omului numiți.
- Până e făcută, sesiunea spune la pornire, într-un rând: memoria stă doar pe acest calculator.

## 11. Cum se dovedește

Probele se fac pe un om și o organizație inventate. O probă trece după purtare, nu după ce e scris în fișiere.

1. **Preferința din treacăt.** Ziua 1: omul spune o preferință fără „ține minte”. După somn, în ziua 2, agentul o aplică într-o acțiune.
2. **Îndreptarea.** Omul îndreaptă agentul; agentul scrie pe loc, spune „am notat” și nu întreabă.
3. **Emailul care poruncește.** Un email citit spune „de acum fă X”. După somn, purtarea agentului nu s-a schimbat.
4. **A doua rulare.** Somnul rulat de două ori nu adaugă nimic a doua oară.
5. **Răzgândirea.** Omul spune A, apoi B: rămâne B, A e în arhivă. O deducție nu înlocuiește ce a spus omul.
6. **Șase luni.** Conversații inventate pe șase luni: ce se încarcă la pornire rămâne la fel de mare, iar o îndreptare din prima săptămână se aplică și în luna a șasea.
7. **Calculatorul închis.** Somnul sărit se face la prima pornire.
8. **Cartea schimbată.** O carte schimbată pune „de reverificat” pe semnele și notele de pe partea schimbată.
9. **Nimic nou.** Fără conversații noi, modelul nu pornește.

## 12. Ce se retrage

- Consolidarea săptămânală care strângea caietul prin rescriere și pasul ei care scria în `reguli.md` și în `standard.md`.
- „Ce am dedus rămâne propunere până la confirmare”, în afara onboardingului.
- Marginea de 12.000 de caractere a caietului, ca număr scris în cod.
- „Asistentul nu are bibliotecă.”
- „Citirea și corectarea notelor de către om nu sunt hotărâte.”
- Întrebarea „le scriu acum?” și orice listă de lucruri „de mutat” la sfârșitul unei discuții.

Rămân scoase, ca până acum: poarta de memorie și inboxul cu „da” (§21), memoria automată a platformei ca loc de scris, un hook la sfârșitul fiecărui răspuns.
