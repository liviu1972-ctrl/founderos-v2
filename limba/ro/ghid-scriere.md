# Ghidul de scriere în română

Pentru orice rol care scrie în română: documentație, memorie, mesaje, texte externe. Se citește integral la textele lungi sau externe; pentru restul ajunge rezumatul de mai jos.

- **Normă** înseamnă regula academică (DOOM3). **Regulă de casă** înseamnă o convenție founderOS, aleasă acolo unde norma admite variante sau nu spune nimic. Un loc își poate schimba regulile de casă în `cunoastere/glosar.md`.
- Formele greșite din exemple sunt scrise ca `cod`, ca să nu fie semnalate de `limba.js`.

## Rezumatul în 5 rânduri

1. Diacritice întotdeauna: ș și ț cu virgulă, nu cu sedilă; â în interiorul cuvântului, î la început și la sfârșit.
2. Ghilimele „…”, cele interioare «…»; punctele de suspensie ca un singur semn: …; linia de pauză „–”, cu spații.
3. Fără virgulă între subiect și predicat; cu virgulă înaintea lui „dar”, „iar”, „ci”, „deci”.
4. Fraze scurte, verbe active, cuvinte românești acolo unde există; fără romgleză, pleonasme și ticuri AI.
5. Înainte de a trimite: `limba.js`, apoi, la textele externe, procedura de umanizare ([umanizare.md](umanizare.md)).

## 1. Diacriticele

- Limba are cinci litere cu diacritice: ă, â, î, ș, ț (și majusculele Ă, Â, Î, Ș, Ț).
- **Ș și Ț se scriu cu virgulă dedesubt** (Unicode U+0218–U+021B). Formele cu sedilă (`ş`, `ţ`, U+015E–U+0163) sunt ale altor limbi și apar din tastaturi sau fonturi vechi. Tastatura „Romanian (Standard)” din Windows, macOS și Linux produce forma corectă. `limba.js` le semnalează ca **eroare**.
- **Î sau â** (normă):
  - â în interiorul cuvântului: „câine”, „român”, „mâine”, „urâm”;
  - î la începutul și la sfârșitul cuvântului: „început”, „înțelege”, „a coborî”, „a hotărî”;
  - î se păstrează după prefix sau în compuse: „neînțeles”, „reîntoarcere”, „bineînțeles”;
  - verbul „a fi”: „sunt”, „suntem”, „sunteți” (nu `sînt`);
  - familia unui cuvânt cu î inițial păstrează î: „înger”, „întreprinde” (nu `ânger`).
- **M înainte de b și p:** „împodobi”, „împroșca”, „îmbunătăți” (nu `înpodobi`).
- Un text fără diacritice e ambiguu, nu doar urât: „fata”, „fată” și „față” sunt cuvinte diferite, la fel „peste” și „pește”, „tanc” și „tânc”.

## 2. Punctuația

### Ghilimelele

- Se scriu „…” (jos la deschidere, sus la închidere). Ghilimelele din interiorul unui citat sunt «…». Nu `"…"` (drepte) și nu `“…”` (englezești).
- Regulă de casă: când citatul face parte din frază, punctul final stă după ghilimele: Mi-a scris că vine „mâine dimineață”. Semnul întrebării și cel al exclamării rămân înăuntru dacă aparțin citatului: M-a întrebat „Merge?”, apoi a plecat.
- Citat în citat: „Mi-a spus «nu azi», așa că am amânat.”

### Punctele de suspensie, linia de pauză, cratima

- Punctele de suspensie sunt un singur semn: … (nu `...`). Lipite de cuvântul dinainte. Textul omis dintr-un citat: […].
- **Cratima** „-” leagă: „într-un”, „s-a”, „dă-mi”. **Linia de pauză** „–” desparte și are spațiu de ambele părți: „Rezultatul – spre surprinderea tuturor – a fost bun.”
- Regulă de casă: intervalele se scriu cu „–”, fără spații: „2020–2026”, „F0–F6”, „paginile 3–7”.

### Spațiile

- Niciun spațiu înainte de „,”, „.”, „;”, „:”, „!”, „?”, „…”; un spațiu după ele.
- Niciun spațiu în interiorul ghilimelelor sau al parantezelor: „(vezi mai jos)”, nu `( vezi mai jos )`.
- Un singur spațiu între cuvinte.
- Numele semnelor, după DOOM3: „două-puncte”, „punct-și-virgulă”.

### Virgula

Nu se pune virgulă (normă):
- între subiect și predicat: `Echipa de proiect, a decis.` → „Echipa de proiect a decis.”;
- între verb și complementul direct sau completiva directă: `Știu, că vine.` → „Știu că vine.”;
- înaintea lui „și” sau „sau” simple: „Am citit și am răspuns.”; „rolurile, skill-urile și hook-urile” (fără virgula englezească de dinaintea lui „și”);
- înaintea lui „etc.”: „roluri, skill-uri etc.” (și nici `și etc.`: „etc.” conține deja „și”).

Se pune virgulă (normă):
- înaintea conjuncțiilor adversative și concluzive: „E scump, dar merită.”; „Nu e o regulă, ci o recomandare.”; „Testele trec, deci facem commit.”;
- când „și” se repetă: „și la birou, și acasă”;
- la vocativ: „Mulțumesc, Ana.”;
- în enumerări: „memoria, deciziile și lecțiile”;
- în jurul apoziției și al cuvintelor incidente: „Coordonatorul, primul rol din organigramă, deleagă.”; „Rolul acesta, de exemplu, nu scrie în Git.”;
- după un conector la început de frază: „Totuși, merge.”; „Prin urmare, am ales varianta a doua.”;
- după o subordonată circumstanțială așezată înaintea regentei: „Dacă testele trec, facem commit.” (dar „Facem commit dacă testele trec.”);
- la relativa explicativă, nu și la cea restrictivă: „Rolurile care au memorie scriu în Git.” (doar acelea) față de „Auditul, care doar citește, nu are memorie.” (o explicație despre singurul audit).

## 3. Cratima și împrumuturile

- Cuvintele rostite împreună: „într-o”, „dintr-un”, „s-a”, „n-am”, „mi-a”, „ia-l”, „de-a lungul”.
- Compusele consacrate: „după-amiază”, „nou-născut”, „prim-ministru”.
- **Împrumuturile, cu articol sau plural** (normă): cu cratimă doar când finala scrisă nu se pronunță ca în română: „site-ul”, „update-ul”, „mouse-ul”, „show-ul”. Fără cratimă când finala se citește cum se scrie: „blogul”, „trendul”, „laptopuri”, „e-mailul”. DOOM3 a extins scrierea fără cratimă la cuvintele terminate în „-y” citit „i”: „bodyul”, „bodyuri”.
- Regulă de casă pentru termenii tehnici pe care DOOM3 nu îi înregistrează: articol și plural cu cratimă, ca să rămână vizibil cuvântul englezesc: „hook-ul”, „skill-uri”, „commit-ul”. Un termen pe care DOOM3 îl are deja adaptat urmează forma din DOOM3. Forma aleasă se trece în glosar.
- Siglele se articulează cu cratimă: „PR-ul”, „API-ul”, „CEO-ul”.
- „E-mail” are, în DOOM, forma cu cratimă (plural „e-mailuri”). Dacă un loc preferă `email` în textele interne, o notează în `glosar.md` ca abatere asumată.
- Ordinalele: „al 2-lea”, „a 3-a”, „secolul al XXI-lea”.

## 4. Împreună sau separat

| Scrie | Când | Exemplu |
|---|---|---|
| „odată” | cândva; imediat ce | „Odată terminat, raportul se trimite.” |
| „o dată” | o singură dată | „Rulează testul o dată pe zi.” |
| „numai” | doar | „Numai Asistentul are acces la e-mail.” |
| „nu mai” | negația lui „mai” | „Nu mai rula testul.” |
| „altfel” | în alt mod | „Fă altfel.” |
| „alt fel” | alt tip | „un alt fel de plan” |
| „deloc” | nicidecum | „Nu e deloc greu.” |
| „de asemenea” | la fel (niciodată `deasemenea`) | „De asemenea, se salvează jurnalul.” |
| „niciun”, „nicio” | regulă de casă: legat (forma din DOOM2, admisă și de DOOM3) | „Nu am primit nicio cheie.” |
| „bineînțeles”, „totodată”, „deodată” | legat | „Totodată, se actualizează indexul.” |

## 5. Forme și acorduri greșite des

- **Articulat sau nu:** „doi membri”, dar „membrii echipei”; „trei miniștri”, dar „miniștrii au votat”; „copii” (nearticulat), „copiii” (articulat).
- **Aceeași, aceiași, aceleași:** „aceeași decizie” (feminin singular), „aceiași oameni” (masculin plural), „aceleași reguli” (feminin plural).
- **Să fii / să fi:** „Vreau să fii sincer.” (persoana a II-a), dar „Ar trebui să fi terminat.” (conjunctivul perfect).
- **Infinitivul:** „mi-ar plăcea” (nu `mi-ar place`), „ar apărea” (nu `ar apare`).
- **Pe care:** „documentul pe care l-am trimis” (nu `documentul care l-am trimis`).
- **Căruia, căreia, cărora:** „rolul căruia i-am delegat sarcina”.
- **Decât** doar în comparații sau cu negație: „Nu am decât o întrebare.” În frază afirmativă: „Am doar o întrebare.” (nu `Am decât o întrebare.`).
- **Datorită / din cauza** (recomandare larg acceptată): „datorită” pentru o cauză bună, „din cauza” pentru una rea.
- **Forme verbale:** „eu creez”, „el creează” (nu `crează`, `creiez`); „să aibă” (nu `să aibe`); „Fii atent!” (imperativul lui „a fi”, nu `Fi atent!`); „aș veni” (nu `aș venii`); „Nu face asta!” (imperativul negativ, nu `Nu fă asta!`); „nu merită” (nu `nu se merită`); „tu plecaseși” (nu `tu plecasei`).
- **Pronumele de întărire:** „eu însumi”, „eu însămi”, „noi înșine” (nu `eu însuși`).
- **Pluralul cu alternanță:** „gardă – gărzi”, „comandă – comenzi”, „grindă – grinzi” (nu `gardele`, `comandele`). Sensul tehnic al cuvântului nu schimbă flexiunea.
- **Comparația:** „ca mine”, „mai mare decât casa” (nu `ca și mine`).
- **Numeralul cu „de”:** de la 20 în sus se pune „de”, mai puțin după numerele terminate în 01–19: „20 de roluri”, „100 de lei”, „101 lei”, „119 lei”, „120 de lei”.

### Paronimele

Cuvinte apropiate ca formă, cu sens diferit:

| Greșit | Corect | De ce |
|---|---|---|
| `a fost investit în funcție` | a fost învestit în funcție | „a investi” e despre bani |
| `fumător învederat` | fumător inveterat | „învederat” înseamnă evident |
| `ameliorarea durerii` | atenuarea durerii | ameliorezi o stare, atenuezi o durere |
| `preț scump` | preț mare | scump e produsul, nu prețul |
| `plouă în continuu` | plouă încontinuu | adverb scris legat |
| `la maxim` | la maximum | locuțiunea cere forma latinească |

### Formele greșite detectabile automat

Blocul de mai jos e citit de `limba.js` (codul RO12). Un rând: `forma greșită | forma corectă`. Comparația ignoră majusculele și diacriticele și cere cuvinte întregi. Intră doar forme fără alt sens corect frecvent.

```lang-check-ro-forme
crează | creează
creiez | creez
agreiez | agreez
să aibe | să aibă
mi-ar place | mi-ar plăcea
aș venii | aș veni
nu se merită | nu merită
eu însuși | eu însumi, eu însămi
ca și mine | ca mine
în continuu | încontinuu
la maxim | la maximum
cel mai optim | optim
dar însă | dar, sau însă
deci prin urmare | deci, sau prin urmare
și etc. | etc.
deasemenea | de asemenea
a reveni înapoi | a reveni
a urca sus | a urca
a coborî jos | a coborî
a-și aduce aportul | a contribui
a prefera mai bine | a prefera
a avansa înainte | a avansa
face sens | are sens
```

### Genul rolurilor și al oamenilor

- **Româna are două genuri pentru persoane, „el” și „ea”**, iar acordurile (adjective, participii, pronume) le urmează. Nu se folosește varianta „they/them” din engleză; pentru politețe, româna are „dumneavoastră” (și pluralul de politețe).
- **Rolurile cu personaj** iau genul personajului din fișa rolului: un personaj feminin e „ea”, cu „pregătită”, „a ei”, „memoria ei”. Un rol fără personaj ia genul gramatical al titlului.
- **Genitivul numelor:** cu numele feminine care nu se termină în -a, genitivul cu „lui” e corect („echipa lui Carmen”), dar mai clar e prenumele articulat, unde se poate („echipa Carmenei”). Greșeala de evitat e pronumele: „la Carmen, în memoria `lui`” → „la Carmen, în memoria ei”.

## 6. Majusculele

- **Titlurile** (documente, secțiuni, e-mailuri) au majusculă doar la primul cuvânt și la numele proprii: „Ghidul de scriere în română”, nu `Ghidul De Scriere În Română` (obiceiul englezesc).
- Zilele, lunile, limbile și popoarele se scriu cu literă mică: „luni, 29 septembrie”, „limba română”, „românii”.
- Instituțiile și denumirile oficiale au majusculă la fiecare cuvânt, mai puțin la cuvintele de legătură: „Academia Română”, „Ministerul Educației”.
- După două-puncte urmează literă mică, dacă nu începe vorbirea directă sau un nume propriu.
- Pronumele de politețe se scriu în mod obișnuit cu literă mică: „dumneavoastră”. DOOM3 scrie tot cu literă mică și formele din seria „domnia-sa”.

## 7. Numere, date, unități

- Zecimalele au virgulă: „3,5”. Miile se grupează cu punct: „10.000”, „1.234.567,89” (convenția regională pentru română, folosită și de ghidul Microsoft). Anii nu se grupează: „2026”.
- Regulă de casă: procentul lipit de număr („25%”); ora cu două-puncte („14:30”); data în text „29 septembrie 2026”, numeric „29.09.2026”, iar în numele fișierelor forma ISO `2026-09-29`.
- Moneda după număr, cu regula lui „de”: „100 de lei”, „25 de euro”, „1,33 USD”.

## 8. Stilul: clar, direct, românesc

- **Fraze scurte:** o idee pe frază; peste 25 de cuvinte, de regulă se poate tăia în două.
- **Verbe active și subiect clar:** „Coordonatorul trimite brief-ul.”, nu `Brief-ul este trimis de către coordonator.`
- **Verbul, nu substantivul:** „a decide”, nu `a lua decizia de a`; „a verifica”, nu `a efectua verificarea`.
- **Registrul se alege după audiență și se ține consecvent.** Ghidul Microsoft de localizare pentru română cere, în interfețe, adresarea formală (persoana a II-a plural, „dumneavoastră” scris întreg, nu „dvs.”) și evitarea traducerii cuvânt cu cuvânt. În interiorul unui loc, tonul vine din vocea rolului (fișa lui); textele externe urmează audiența lor.
- **Termenii tehnici:** un termen englezesc consacrat (commit, push, hook, skill) se folosește, articulat după regula din secțiunea 3, și se trece o singură dată în glosar. Dacă există un cuvânt românesc la fel de clar, are prioritate.

### Cacofoniile

Secvențele `ca ca`, `ca că`, `ca co`, `că ca`, `că când`, `că cu` și altele asemenea se evită prin reformulare: „drept”, „în calitate de”, un cuvânt intercalat sau altă ordine a cuvintelor. `ca și` nu e o soluție: sună a calc și îngreunează fraza.

- `Lucrează ca coordonator.` → „Lucrează drept coordonator.” sau „Are rolul de coordonator.”
- `A spus că când termină, trimite.` → „A spus că trimite când termină.”

### Pleonasmele

| Greșit | Corect |
|---|---|
| `a reveni înapoi` | a reveni |
| `a urca sus`, `a coborî jos` | a urca, a coborî |
| `cel mai optim`, `cel mai maxim` | optim, maxim |
| `a colabora împreună`, `a conlucra împreună` | a colabora, a conlucra |
| `prima premieră` | premiera |
| `dar însă`, `deci prin urmare` | dar; deci |
| `a-și aduce aportul` | a contribui |
| `a prefera mai bine` | a prefera |
| `a avansa înainte` | a avansa |
| `scurtă alocuțiune` | alocuțiune |
| `a prevedea dinainte` | a prevedea |
| `și etc.` | etc. |

### Romgleza

Calcuri din engleză care schimbă sensul sau sună străin:

| Evită | Scrie | De ce |
|---|---|---|
| `a aplica pentru un post` | a candida la un post | „a aplica” înseamnă a pune în practică |
| `a realiza că` | a-și da seama că | „a realiza” înseamnă a înfăptui |
| `a adresa o problemă` | a aborda, a rezolva o problemă | se adresează o scrisoare, nu o problemă |
| `eventual` (în sensul „în final”) | în cele din urmă | „eventual” înseamnă posibil |
| `a suporta o funcție` | a oferi, a accepta, a fi compatibil cu | „a suporta” înseamnă a îndura |
| `a face sens` | a avea sens | calc |
| `a lua loc` | a avea loc | calc după `take place` |
| `în ordine să` | pentru a | calc după `in order to` |
| `actualmente` (în sensul „de fapt”) | de fapt | „actualmente” înseamnă în prezent |
| `a agrea o propunere` | a fi de acord cu o propunere | „a agrea” înseamnă a simpatiza pe cineva |
| `locație` (loc) | loc, sediu, adresă | sensul de bază e închiriere |
| `oportunitate` (ocazie) | ocazie, șansă | sensul de bază e caracterul oportun |
| `focusat`, `customizat` | concentrat, personalizat | există cuvântul românesc |
| `la finalul zilei` | până la urmă | calc |
| `a determina cauza` (a afla) | a afla, a stabili cauza | „a determina” înseamnă a provoca |
| `a implementa un feature` | a adăuga o funcție | amestec inutil de calc și anglicism |
| `poate fi observat că` | se vede că | pasiv calchiat |

Obiceiuri englezești de punctuație de evitat: majuscula la fiecare cuvânt din titlu, virgula dinaintea lui „și” din enumerare, ghilimelele `“…”`, cratima folosită ca linie de pauză.

## 9. Lista de verificare

Înainte de un text lung sau extern:

- [ ] `node limba.js <fișier>` fără semnalări (diacritice, ghilimele, spații, ticuri).
- [ ] Virgulele: niciuna între subiect și predicat; cele obligatorii puse.
- [ ] Titlurile au majusculă doar la primul cuvânt.
- [ ] Fără romgleză, pleonasme, cacofonii.
- [ ] Termenii din glosarul locului, folosiți consecvent.
- [ ] Registrul potrivit audienței.
- [ ] La textele externe: procedura de umanizare ([umanizare.md](umanizare.md)) (ticurile AI din [ticuri-ai-ro.md](ticuri-ai-ro.md)).

## Surse

Regulile vin din sursele de mai jos; formulările și exemplele sunt ale noastre.

- **DOOM3:** *Dicționarul ortografic, ortoepic și morfologic al limbii române*, ediția a III-a, Academia Română, Institutul de Lingvistică „Iorgu Iordan – Al. Rosetti”, Univers Enciclopedic Gold, 2021. Online, cu studiul introductiv (ortografia și punctuația): https://doom.lingv.ro/
- **dexonline:** dicționarele și articolele de gramatică, inclusiv „Ce este nou în DOOM3”: https://dexonline.ro/ și „Ghid de exprimare corectă” (perechi greșit–corect): https://dexonline.ro/article/Ghid_de_exprimare_corect%C4%83
- **Microsoft:** *Romanian Localization Style Guide*: https://aka.ms/romanian-styleguide (lista ghidurilor: https://learn.microsoft.com/en-us/globalization/reference/microsoft-style-guides)
- **Unicode:** literele cu virgulă dedesubt, U+0218–U+021B (blocul Latin Extended-B).
