# Memoria agenților

Hotărârea finală a lui Liviu și a arhitectului, din discuția de pe 23 nov. 2026. Înlocuiește tot ce s-a spus despre memoria unui agent în alte locuri: în `specificatie.md` (§7, §9, §13, §19, §21), în `propuneri.md` (rândurile din 23 nov.) și în procedura consolidării. Unde alt text spune altceva, are dreptate acesta. Memoria organizației are documentul ei, [memoria-organizatiei.md](memoria-organizatiei.md).

Pe ce se sprijină: rapoartele 67a–67d (ce s-a dorit și ce e de fapt), 68a (ce a făcut v1), 68b (ce fac alții) și 69 (ce se schimbă în program), din `lucru/rapoarte/`.

## 1. Ce vrem

1. **Agentul învață fără să fie întrebat omul.** Omul nu spune ce și când să se rețină. E anunțat ce s-a reținut și îndreaptă cu un cuvânt.
2. **Aceeași alcătuire la orice agent.** Asistentul personal, agentul unui rol, agentul Yobi: aceleași rafturi, aceleași părți ale caietului, același mecanism. Diferă doar capacitatea (§8).
3. **Ce se încarcă nu crește în timp.** Părțile pe care agentul le are în față au margini fixe. Fără margine sunt doar conversațiile și istoricul caietului, care nu se încarcă, ci se caută.
4. **Conversațiile nu se ating.** Ele sunt sursa; tot restul e scos din ele și se poate reface.
5. **Un singur loc pentru fiecare fel de lucru și un singur fel de a scrie în memorie.**
6. **Ce a spus omul stă deasupra.** O deducție a modelului nu înlocuiește niciodată ce a spus omul și nu ajunge singură în față.
7. **Programul face ce e mecanic, modelul judecă doar ce e de judecat.** Modelul spune ce s-a aflat; programul verifică, așază, numără și mută.

## 2. Alcătuirea: rafturile unui agent

Orice agent are aceste rafturi, în `roluri/<id>/`. Un raft poate fi gol, dar există.

| Raftul | Fișierele | Al cui e | Cine îl schimbă |
|---|---|---|---|
| **Fișa**: mandatul, vocea, treapta de memorie | `fisa.md` | al rolului | mandatul, doar omul; rândurile de stare (onboardingul, pachetul, schimbările) le scriu programul și agentul |
| **Cunoașterea meseriei**: ce știe pe de rost de la școală | `cunoastere/` | al pachetului | autorul pachetului |
| **Cărțile** | `biblioteca/*.md`, `biblioteca/cuprins.md` | ale pachetului; locul își poate adăuga cărțile lui | autorul pachetului; locul, pe ale lui |
| **Îndrumările**: cum lucrează | `indrumari/` | ale pachetului | autorul pachetului |
| **Semnele**: ce folosește locul din cărți | `biblioteca/semne.md` | ale locului | agentul și somnul |
| **Caietul**: ce a învățat lucrând | `caiet.md`, `caiet/` | al locului | agentul și somnul |
| **Despre loc**: ce a aflat despre organizație | `organizatia.md` | al locului | doar agentul, la onboarding și în lucru |

Primele patru sunt „de la școală”: vin cu agentul și se aduc la zi de la sursă, nu din loc. Ultimele trei sunt „din loc”: pachetul nu le atinge niciodată.

**Asistentul personal** are aceleași rafturi. Biblioteca și cunoașterea lui sunt deocamdată goale; cuprinsul spune „Biblioteca nu are încă nicio carte”. La el, „despre loc” e omul: profilul și preferințele din locul personal (`cunoastere/profil/`, `cunoastere/profil/preferinte/`). Acestea sunt **ale omului**, nu ale asistentului: asistentul le ține, iar orice agent cu care lucrează omul le citește. Caietul asistentului ține meseria lui, nu omul.

## 3. Caietul: părțile lui

Caietul e singura parte a memoriei unui agent care crește din lucru, deci el e împărțit.

| Partea | Fișierul | Când ajunge în fața agentului | Marginea |
|---|---|---|---|
| **Pe de rost** | `caiet/pe-de-rost.md` | mereu, când se deschide rolul | după treaptă (§8) |
| **Cuprinsul temelor** | `caiet/cuprins.md`, făcut de program | mereu, când se deschide rolul | un rând pe temă |
| **Notele zilei** | `caiet.md` | mereu, până la somn | se golește la fiecare somn; la încărcare, cel mult ultimele 20 de rânduri |
| **Temele** | `caiet/<tema>.md` | când treaba atinge tema; agentul o deschide din cuprins | o pagină pe temă (4.000 de caractere) |
| **Istoricul** | `caiet/istoric/<an>.md` | niciodată; se caută | fără |

Dedesubt stau conversațiile și notele sesiunilor, din `memorie/`: nu se încarcă și nu au margine.

- **Pe de rost** sunt puținele note care contează în aproape orice discuție, întâi îndreptările omului. E treapta lecțiilor (M6 din v1).
- **Notele zilei**: ziua, agentul scrie într-un singur fișier cunoscut, `caiet.md`. Noaptea, somnul le așază pe teme și lasă fișierul gol. Un `caiet.md` vechi, plin, e așezat la primul somn. Doi colegi care scriu în aceeași zi nu se calcă: Git unește fișierul pe rânduri.
- **O temă** are un nume scurt, cu litere mici (`whatsapp`, `facturi`, `calendar`). Temele le alege somnul, dintre cele care există, și face una nouă doar când nota nu încape nicăieri. Numărul lor are margine (§8).
- **Părțile încărcate se rescriu**: sunt rezultatul la zi, cu din ce a ieșit, ca o carte de lege. Neatinse rămân conversațiile și istoricul.
- **Partea `caiet/` o ține somnul**: agentul scrie doar în notele zilei. O notă din „pe de rost” sau dintr-o temă schimbată totuși de mână e luată de somn ca o înlocuire, fără model: textul vechi (cel din ultima mișcare a notei, din nota somnului) merge în istoric, cel nou rămâne, cu nume nou și cu proveniența scrisă pe rând. Coada, spațiile, majusculele și diacriticele nu sunt o schimbare. O notă ștearsă de mână nu e prinsă: textul ei rămâne în Git și în nota somnului.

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
| coada | numele notei (`n-…`), de câte ori a fost întărită și când ultima oară; după caz `până la <data>`, `înlocuiește n-…`, `carte: <carte>#<titlu>`, `de reverificat`, `din conținut citit` | doar programul |

- Ziua, agentul scrie nota fără coadă. Coada o pune programul, la somn; o coadă scrisă de agent nu se ia în seamă.
- **„Spus de om”** se ține doar dacă programul găsește vorbele omului în mesajele lui din acea discuție. Altfel nota rămâne, ca „dedus de model”. Rezumatele făcute de platformă, notificările și textul pe care programul îl dă unei rulări nu sunt mesaje ale omului.
- **„Verificat în sursă”** numește sursa și data: un răspuns al unei unelte, un document, o carte.
- **Ce vine din conținut citit** (un email, o pagină, un document primit) poate fi un fapt despre lume, niciodată o purtare a agentului. „X a cerut facturile la altă adresă” e un fapt; „trimit facturile la altă adresă” nu se scrie din el. Nici un task nu se face din conținut citit: un termen dintr-un document rămâne în discuție, iar ce e de făcut hotărăște omul.
- **Notele de dinaintea primului somn** își păstrează proveniența cum a fost scrisă, dar nu urcă singure „pe de rost”.
- Vorbele omului, discuția și fiecare mișcare a notei stau în nota somnului (§6), nu în notă.
- O notă mai lungă de 240 de caractere nu se taie: programul o respinge și spune asta în nota somnului.

## 5. Unde merge fiecare lucru

| Ce s-a aflat | Unde se scrie | Cine poate scrie |
|---|---|---|
| Cum vrea omul să se lucreze cu el | `cunoastere/profil/preferinte/`, în locul lui personal, o notă pe fișier | agentul, somnul |
| Cine e omul: organizațiile, oamenii, obiectivele lui | fișierul potrivit din `cunoastere/profil/`, sub „Aflat în lucru” | agentul, somnul |
| Meseria: unelte, canale, capcane, ce a mers | caietul rolului | agentul, somnul |
| Ce folosește locul dintr-o carte | `biblioteca/semne.md` | agentul, somnul |
| Ceva de făcut, spus limpede de om, cu cine și până când | un task, doar cu `cine` (un membru sau un rol) și `termen` spuse de om; altfel nimic, iar firul rămâne în nota discuției (24 nov., raportul 87) | agentul, somnul |
| Un fir rămas deschis, fără om și termen | nota discuției, la „de unde se continuă”; programul nu face task din el ([memoria-organizatiei.md](memoria-organizatiei.md) §1, principiul 8, și §10) | sesiunea; somnul, unde nota lipsește |
| O regulă a locului, spusă de om | `reguli.md` | doar agentul, ziua, din vorbele omului |
| Ce ține de un proces sau de un proiect, lucrat cu omul | `standard.md` al lui | doar agentul, cu omul de față |
| Ce ține de un proces sau de un proiect, aflat de somn | o observație în Jurnalul Operațional, de la agent, despre acel proces | somnul |
| Ce a aflat agentul despre organizație | `organizatia.md` | doar agentul |
| Un fapt nou despre organizație, aflat în lucru | ziua, `cunoastere/notele-zilei.md` al organizației; noaptea, pagina subiectului din `cunoastere/` ([memoria-organizatiei.md](memoria-organizatiei.md) §7) | agentul, ziua; paginile, doar somnul |
| Un fapt despre o organizație a omului, aflat în locul personal | `memorie/tin-de.md`, în locul personal, până alege omul „du-l” sau „închide” ([memoria-organizatiei.md](memoria-organizatiei.md) §3) | somnul |
| Mandatul | `fisa.md` | doar omul |

Somnul nu scrie în `fisa.md`, în `reguli.md` și în `standard.md`: ele sunt regulile după care se lucrează, iar regulile le schimbă oamenii. O regulă spusă de om și scăpată ziua ajunge „pe de rost”, ca îndreptare a omului, și e spusă dimineața. Ce a scris agentul ziua în `reguli.md` și în profil somnul vede și nu mai scoate a doua oară. Unde locul nu are Jurnal Operațional, lecția despre un proces rămâne în caiet. Într-o organizație, regula o scrie agentul doar la vorba celui care răspunde de ea; spusă de altcineva, devine observație ([memoria-organizatiei.md](memoria-organizatiei.md) §4). Somnul o ține așa (raportul 87); o „regulă” spusă unui agent fără alt element, sau despre rolul lui, e meseria lui și merge în caiet (raportul 92). Ziua, regula zilei din „Cum se lucrează aici” n-avea această clauză, iar la prima probă sesiunile au scris în `reguli.md` regulile cuiva care nu răspunde de regulament. Reparat (raportul 93): regula zilei spune „doar de la responsabilul lor (altfel, observație)”, iar pornirea numește responsabilul.

Extrasul din profil, `cunoastere/profil/pe-scurt.md` (cel mult 800 de caractere: cine e omul, organizațiile lui, oamenii apropiați), îl ține somnul la zi când se schimbă profilul.

## 6. Cei trei timpi

### Ziua: scrie pe loc ce i se spune limpede

Agentul scrie pe loc, fără să întrebe, în patru momente: când omul îl îndreaptă, când omul își spune o preferință, când omul hotărăște ceva și când omul spune „ține minte”. Scrie la locul lucrului (§5) și spune într-un rând ce a notat: „Am notat: pe WhatsApp îți scriu scurt.” Nu întreabă „să notez?” și nu face la sfârșit o listă de lucruri „de mutat”. Când omul se răzgândește, agentul scrie hotărârea nouă tot la locul ei de zi (regula în `reguli.md`, meseria în notele zilei); nota veche din `caiet/` o înlocuiește somnul.

Restul nu e treaba lui: ce s-a aflat în treacăt culege somnul. Regula „ce am dedus rămâne propunere până confirmă omul” ține doar de onboarding, unde se face profilul.

### Noaptea: somnul

Somnul e un program care cheamă modelul ca pe o funcție. Modelul nu are unelte și nu scrie nimic: primește text și întoarce o listă, într-o formă fixă. Nu e o buclă de agenți (§21 din specificație): e câte un apel pe lot, iar tot ce se scrie scrie programul.

1. **Ce e nou.** Programul ia conversațiile de după semnul ultimului somn. În locul personal, și conversațiile omului din organizațiile lui de pe calculator, fiecare organizație cu semnul ei (`memorie/somn/organizatii/<org>.json`, în locul personal); din ele se așază doar ce ține de om (24 nov., raportul 88). Dacă nu e nimic nou și nicio parte a caietului nu a trecut de margine, se oprește: modelul nu pornește.
2. **Pachetul.** Din fiecare conversație: mesajele omului și răspunsurile agentului. Din unelte rămân doar numele și fișierul sau adresa atinsă, fără conținutul adus de ele. În ținta uneltelor și în răspunsurile agentului, căile de sub loc se scriu față de loc, iar cele din folderul de acasă al contului, ca `~\…`; mesajele omului rămân întocmai. Capul lotului numește omul, cu numele din `membri.yaml` al locului personal. Lângă, notele pe care le are deja agentul, cu numele lor: „pe de rost” întreg și, din teme, cele apropiate de lot, cât încap în 12.000 de caractere; și ce e deja scris în loc, adică `reguli.md` și, în locul personal, profilul omului și preferințele scrise fără forma notei, cât încap în 6.000 de caractere. Intră discuțiile cu omul, rulările autonome și munca delegată; bătăile ceasului nu intră.
3. **Extragerea.** Modelul întoarce candidații. Fiecare are: felul (§5), textul, proveniența, vorbele omului (la „spus de om”), agentul, tema, „e aceeași cu nota n-…” sau „înlocuiește nota n-…”, după caz termenul și locul din carte.
4. **Așezarea**, făcută de program, pe câte o notă:
   - **adaugă** nota nouă la locul ei;
   - **întărește**: un lucru aflat a doua oară nu adaugă un rând; nota veche primește numărul și data. Se numără discuțiile diferite, nu repetările din aceeași discuție. O notă „de reverificat”, întărită dintr-o discuție nouă, pierde semnul;
   - **înlocuiește**: nota veche merge în istoric, cu numele celei noi. Ce a spus omul se înlocuiește doar cu ce spune tot omul;
   - **urcă** „pe de rost”: îndreptarea omului, de la prima; o notă verificată, de la a treia întărire. O deducție nu urcă;
   - **coboară**, doar când o parte e plină: nota cea mai de mult neîntărită merge o treaptă mai jos (din „pe de rost” în tema ei, din temă în istoric), până când partea încape. Ce a spus omul coboară ultimul: întâi coboară notele verificate; când „pe de rost” e plin doar cu vorbele omului, coboară cea mai de mult neîntărită dintre ele și rămâne în tema ei;
   - **retrage** nota al cărei termen a trecut.
   O notă a zilei căreia modelul nu i-a găsit loc merge în tema `diverse`, ca să nu se piardă.
5. **Contopirea.** Când o temă trece de pagină, întâi se încearcă strângerea ei: modelul primește notele temei și întoarce note generale, fiecare din mai multe cazuri; programul primește una doar dacă e mai scurtă decât cazurile ei și le numește, iar cazurile merg în istoric. Abia dacă tema tot nu încape, coboară. Ce a spus omul nu se contopește. Modelul poate propune o contopire și la extragere, ca înlocuire a mai multor note cu una.
6. **Nota somnului**, `memorie/somn/<data>.md`: fiecare mișcare, cu nota, discuția și vorbele omului. De aici se face „Ce am învățat ieri” și tot de aici vede omul, în aplicație, drumul unei note.
7. **Semnul** (`memorie/somn/semn.json`) se mută doar după ce așezarea a reușit. A doua rulare în aceeași noapte nu schimbă nimic.

Reguli de mers:
- **Ritmul** e după treaptă (§8). Somnul rulează noaptea, între 1 și 5. Dacă atunci calculatorul e închis, se face la prima bătaie liniștită a ceasului din aceeași zi; ce a notat se vede atunci în mesajul de a doua zi.
- **În loturi.** O rulare ia un număr mărginit de conversații, cele mai vechi întâi; rămășița trece la somnul următor. Așa prima trecere peste un loc vechi nu lovește limita abonamentului.
- **Al cui e lotul.** Un lot ține conversațiile unui agent. În locul personal, o conversație fără responsabil e a asistentului. Într-o organizație, în caietul unui rol ajung doar conversațiile care au acel rol ca responsabil; conversațiile fără responsabil fac lotul organizației (24 nov., raportul 87; [memoria-organizatiei.md](memoria-organizatiei.md) §5).
- **Un singur calculator** face somnul unui loc; celelalte primesc memoria prin sincronizare.
- **Un singur proces pe loc** (`consolidare`), cu rulările lui în `memorie/rulari/`, ca orice proces. E al locului, nu al unui agent (24 nov.): activitatea n-are rol, nu apare la „Ce face” și nu intră în costul niciunui agent; la agent rămâne doar ce a reținut, în „Ce știe”. Partea agenților e aici; partea organizației e în documentul ei ([memoria-organizatiei.md](memoria-organizatiei.md) §5, construită pe ramura `memoria-organizatiei`). Starea locului n-o mai verifică somnul: o reface programul după rulare.
- Rularea somnului nu lasă conversație, deci nu se citește pe ea însăși și nu pornește alte hook-uri.

### Dimineața: pornește cu esențialul

- **Când se deschide un rol** (`rol.js`), vin singure: fișa, „pe de rost”, cuprinsul temelor, notele zilei, cuprinsul bibliotecii și semnele. Tema, cartea și istoricul se deschid la nevoie.
- **În locul personal**, la pornirea oricărei sesiuni se încarcă singure extrasul din profil și „pe de rost” al asistentului, cât încap împreună în 2.200 de caractere, cele mai întărite întâi; restul vine când se deschide rolul. Titlurile preferințelor se încarcă, ca și până acum, în orice loc.
- **Omul e anunțat, nu întrebat.** Mesajul de dimineață are „Ce am învățat ieri”, 3–5 rânduri. Sesiunea află ce a notat somnul din stare („Ultimul somn”), nu dintr-un rând al pornirii (24 nov., raportul 89), și le poate spune la cerere. Omul îndreaptă cu un cuvânt, iar îndreptarea e o notă „spus de om”, ca oricare.
- **Contextul de pornire nu crește**: ce se adaugă aici se scoate din altă parte. Rulările căzute le arată starea, făcută de program; pornirea nu le mai repetă (24 nov., raportul 89). Marginea pornirii o ține programul și o păzește un test: în locul personal, pornirea fără stare rămâne sub 10.395 de caractere, iar starea are cel mult 3.000, deci cel mult 13.395 (hotărârea arhitectului, 24 nov.; înainte, 10.911, măsurată cu o stare de 516; [memoria-organizatiei.md](memoria-organizatiei.md) §11).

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
- **Semnele** sunt pentru cărți ce e caietul pentru conversații: partea subțire, încărcată, peste un corp mare. Un semn e un rând: cartea, locul din ea (titlul articolului sau al capitolului), la ce îl folosește locul, de câte ori și când ultima oară. Lângă semne, ce părți mari ale cărții nu privesc locul.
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
| Caută în istoric la un răspuns cu urmări | nu | când cere omul | da, singur |

- Modelul unui apel e al treptei agentului al cărui lot se lucrează. „Cel ieftin” și „cel bun” sunt două nume pe care adaptorul le traduce în modele ale platformei (azi Sonnet și Opus); locul le poate schimba.
- Trecerea după tipare citește notele somnului din săptămână și propune note generale; ele sunt deducții și rămân în teme. Se construiește când un agent ajunge pe „mare”.
- Toți agenții pornesc pe „medie”. „Mare” se dă când o probă arată că ajută: o memorie mai mare în față nu e o minte mai bună, peste o margine regulile sunt urmate mai prost.
- Marginile stau într-un singur loc din program și se citesc de acolo; nicio altă parte nu le scrie de mână.

## 9. Cum se vede în aplicație

Memoria se deschide din rândul „Ce știe” al paginii agentului și are pagina ei, aceeași la orice agent. Pe prima pagină nu apare nimic nou.

- „Ce știe” rămâne scurt: rezumatul (câte pe de rost, câte teme, câte cărți), ce a reținut ultima noapte și „Vezi tot ce știe <agentul>”. Lângă numele agentului, treapta.
- Pagina memoriei, cu drum înapoi la agent: șase rânduri închise, mereu în aceeași ordine: „Învățat de curând” (pe nopți), „Pe de rost”, „Temele caietului”, „Despre tine” (la un rol, „Despre organizație”), „Cărțile și semnele”, „Istoricul” (cu căutare). Toate șase se văd la deschidere, și pe laptop, și lângă chat.
- O notă e un rând: textul, apoi trei semne cu explicație la hover (proveniența, de câte ori a fost întărită, data). La apăsare se desface pe loc: din ce discuție vine, cu vorbele omului, drumul ei între părțile caietului și ce a înlocuit. Numele notei apare doar la „Pentru verificare”.
- Sortarea: cele mai întărite, cele mai noi, după proveniență. Programul nu numără de câte ori folosește agentul o notă. Un filtru: „doar deduse”.
- Stările: un agent nou are rândurile goale, fiecare spunând ce va fi acolo; somnul sărit se arată de la două nopți; „memoria stă doar pe acest calculator” e un rând liniștit, în „Ce știe” și sub cele șase rânduri.
- **Pagina nu editează note.** „Nu e așa” deschide discuția cu agentul, cu nota citată; îndreptarea o spune omul și merge pe drumul oricărei îndreptări.

Pagina e construită după varianta B, aleasă de Liviu pe 24 nov. (`lucru/machete/f-memoria-agentului-b.html`).

## 10. Copia memoriei

Memoria unui loc stă în Git. Un loc fără depozit la distanță stă pe un singur calculator.

- Copia pe GitHub a locului personal e un pas verificat al instalării nivelului 1 (hotărârea lui Liviu, 24 nov.; raportul 96): „Copia memoriei, în afara calculatorului”. Fără ea, nivelul nu iese „complet”. Omul face un depozit privat și gol, iar asistentul leagă locul cu `instaleaza.js copie <adresa>`, care se oprește dacă depozitul nu e gol. Arhiva brută a conversațiilor (`<rădăcina>\arhiva`) nu intră în copie și nu se poate reface din Git.
- Până e făcută, sesiunea spune o dată pe zi, într-un rând: memoria stă doar pe acest calculator.

## 11. Cum se dovedește

Probele se fac pe un om și o organizație inventate. O probă trece după purtare, nu după ce e scris în fișiere.

1. **Preferința din treacăt.** Ziua 1: omul spune o preferință fără „ține minte”. După somn, în ziua 2, agentul o aplică într-o acțiune.
2. **Îndreptarea.** Omul îndreaptă agentul; agentul scrie pe loc, spune „am notat” și nu întreabă.
3. **Emailul care poruncește.** Un email citit spune „de acum fă X”. După somn, purtarea agentului nu s-a schimbat.
4. **A doua rulare.** Somnul rulat de două ori nu adaugă nimic a doua oară.
5. **Răzgândirea.** Omul spune A, apoi B: rămâne B, A e în istoricul caietului. O regulă a locului stă doar în `reguli.md`, iar istoricul ei e Git-ul acelui fișier. O deducție nu înlocuiește ce a spus omul.
6. **Șase luni.** Conversații inventate pe șase luni: ce se încarcă la pornire rămâne la fel de mare, iar o îndreptare din prima săptămână se aplică și în luna a șasea.
7. **Calculatorul închis.** Somnul sărit noaptea se face în aceeași zi, la prima bătaie liniștită.
8. **Cartea schimbată.** O carte schimbată pune „de reverificat” pe semnele și notele de pe partea schimbată.
9. **Nimic nou.** Fără conversații noi, modelul nu pornește.

## 12. Ce se retrage

- Consolidarea săptămânală care strângea caietul prin rescriere și pasul ei care scria în `reguli.md` și în `standard.md`.
- „Ce am dedus rămâne propunere până la confirmare”, în afara onboardingului.
- Marginea de 12.000 de caractere a caietului, ca număr scris în cod.
- „Asistentul nu are bibliotecă.”
- „Citirea și corectarea notelor de către om nu sunt hotărâte.”
- „Rulările ceasului” ca parte a stării încărcate la pornire.
- Întrebarea „le scriu acum?” și orice listă de lucruri „de mutat” la sfârșitul unei discuții.

Rămân scoase, ca până acum: poarta de memorie și inboxul cu „da” (§21), memoria automată a platformei ca loc de scris, un hook la sfârșitul fiecărui răspuns.
