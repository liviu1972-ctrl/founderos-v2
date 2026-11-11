---
id: founderos-v2-specificatie-2026-11-10
date: 2026-11-10
status: specification
scope: os/founderos
---

# founderOS v2: specificația

Document de lucru pentru construirea founderOS v2 de la zero, într-un folder nou. E scris ca să poată fi dat unui model care nu a văzut discuția din care a rezultat (10 nov. 2026, Liviu cu Coordonatorul). Tot ce trebuie știut e aici; restul surselor sunt opționale.

## 0. Cum se citește

- **Autoritatea.** Pentru v2 contează, în ordine: ce spune Liviu în sesiunea de lucru, apoi această specificație. Regulile, deciziile și documentația founderOS v1 **nu** se aplică lucrului la v2; v1 e doar sursă de piese și de date.
- **Starea verificărilor.** Fiecare afirmație despre ce oferă platforma (Claude Code) e marcată în §14 ca *verificat* sau *de verificat*. Ce e „de verificat” se probează înainte de a construi pe el.
- **Limba.** Textele pentru oameni sunt în română, cu diacritice corecte și ghilimele „”. Numele tehnice (fișiere, foldere, chei, id-uri, ramuri) sunt fără diacritice, cu litere mici.
- **Punctele deschise** sunt strânse în §20. Nu se rezolvă prin presupunere: se întreabă Liviu, într-un rând.
- **Rolul celui care implementează.** Construiește ce scrie aici; nu reproiectează. Hotărârile din §19 sunt închise, iar lista din §21 spune ce nu se face. O idee diferită sau mai bună se notează într-un rând în `docs/propuneri.md` și i se spune lui Liviu; nu se construiește până nu o aprobă el. Alegerile tehnice locale, compatibile cu specificația (numele unei funcții, forma unui script, o bibliotecă standard), le face singur și le notează într-un rând în `docs/progres.md`, la „Alegeri tehnice”. Se oprește și întreabă doar când un gol sau o contradicție atinge o hotărâre din §19, un punct din §21 sau ceva ce omul vede și folosește.
- **Pașii lui Liviu.** Când un pas trebuie făcut de Liviu cu mâna lui (autentificări, setări în aplicații, conturi, plăți), i se dau pașii exacți, numerotați: ce deschide, unde apasă, ce comandă rulează și ce ar trebui să vadă la sfârșit. Câte un pas pe rând, marcat cu 👤 în `docs/progres.md`. Nu i se cere să „configureze” ceva fără pași.
- **Progresul** se ține în `docs/progres.md`, cu căsuțe de bifat (§18).
- **Fără confirmări în plus.** Liviu a respins explicit mecanismele care cer „da” la pași obișnuiți. Nu se adaugă întrebări, porți sau aprobări noi în afara celor din §11.
- **Versiunea a doua** (10 nov., seara) adaugă ceasul rutinelor (§8) și completările din [analiza tranziției](2026-11-10-analiza-tranzitiei-founderos-v2.md), făcută de un al doilea model: conturile rutinelor, limitele efective ale uneltelor, proveniența în memorie, sincronizarea și reluarea, migrarea completă.

## 1. De ce v2

founderOS v1 a crescut pas cu pas într-o lună (405 commituri, cam 26.000 de linii de cod și tot atâtea de teste, 190 de decizii în LiviuOS, dintre care 130 active). A ajuns greu de folosit chiar și pentru autorul lui. Cauzele:

1. **Folderul OS-ului ducea cinci lucruri deodată:** datele, regulile, conectorii, drepturile și personajele. Exemplul care a declanșat revizia: asistenta lui Liviu are WhatsApp în LiviuOS, dar în YobiOS spune că nu îl poate folosi.
2. **Controale pentru un pericol care nu există** la o echipă de încredere: copie aprobată a hook-urilor, amprente, ștampile, verificări ale rolurilor de tehnologie și de risc la aproape orice schimbare.
3. **Dubluri ale platformei:** memorie, conectori, permisiuni, agenți, rutine, Slack, reconstruite în paralel cu ce oferă Claude Code.
4. **Deciziile citite ca lege.** Modelul negocia cu 130 de decizii, multe schimbate parțial între timp.

Ce rămâne valoros și nu oferă platforma: memoria organizațională în fișiere proprii, munca împărțită între oameni și roluri AI, rolurile instruite ale firmei și metoda de instalare la altă firmă.

## 2. Principiile

Sunt principii cu intenție, nu interdicții absolute. Când un principiu blochează un lucru util, se discută cu Liviu; nu se ocolește și nu se aplică orbește.

1. **Memoria organizațională e scopul.** Tot ce se lucrează rămâne al firmei, în fișiere Markdown, în Git. Păstrăm tot, încărcăm puțin. („Suntem ca Gaia.”)
2. **Ce e al omului merge cu omul; ce e al firmei rămâne în firmă.** Testul: dacă omul pleacă din firmă, lucrul pleacă cu el sau rămâne?
3. **Platforma întâi.** Nu construim ce oferă deja Claude Code. Întrebarea la orice piesă: „ce ar trebui să scriem dacă platforma ar face deja asta?”
4. **Reguli scrise în loc de ziduri tehnice.** Echipa e de încredere. Rămân doar câteva opriri tari, native (§11).
5. **Detectare periodică în loc de aprobare la fiecare pas.** Fișierele din Git se pot recupera oricând. Un mesaj trimis sau o schimbare într-o aplicație externă nu se pot anula; de aceea acolo rămâne acordul omului (§11).
6. **Deschis la alt model.** Tot ce contează stă în fișiere neutre; partea legată de Claude e un adaptor subțire.
7. **Mic.** Bugetele din §18 se respectă. O verificare nouă se adaugă doar după un incident real.
8. **Simplu pentru un om netehnic.** Instalarea o face un admin; omul lucrează din chat și, opțional, din Punte.

## 3. Vocabularul

| Termen | Ce înseamnă |
|---|---|
| **Om** | O persoană reală, cu contul ei Claude, conectorii ei și preferințele ei |
| **Loc** | Un folder cu repo propriu: fie **locul personal** al unui om, fie o **firmă**. Un loc = un folder = un repo = un grup de sesiuni în aplicație |
| **Rol** | Un post al locului: fișă (mandat, ce are voie, rutine), proceduri și caiet. Unul singur pe loc, cu un singur nume, același pentru toți |
| **Rol personal** | Un rol al omului, nu al firmei: asistentul, coach-ul și altele adăugate de el. Merge cu omul în orice loc, cu conectorii și preferințele lui. Numele tehnic are prefixul `personal-` (`personal-asistent`, `personal-coach`). Îl are doar cine are cont Claude |
| **Asistent personal** | Rolul personal `personal-asistent`, secretara care îl însoțește pe om (Janice, Seneca) |
| **Personajul și vocea** | Numele cu care e chemat un rol și felul în care vorbește, două câmpuri din fișă. La rolurile omului le alege omul; la rolurile firmei, firma, aceleași pentru toți. Numele tehnic al rolului e funcția, nu personajul |
| **Execuție** | Momentul în care un model „îmbracă” un rol. Rolul e text; execuția e o sesiune |
| **Regimul „chemat”** | Un om de față cheamă rolul, într-un proiect sau pentru o întrebare. Rolul lucrează cu conectorii acelui om |
| **Regimul „pornit”** | Un declanșator (timp sau eveniment) pornește rolul, fără om. Rolul lucrează pe o procedură fixă |
| **Titular** | Omul căruia îi răspunde rolul și căruia îi ajung excepțiile |
| **Executant** | Contul și calculatorul pe care rulează o rutină. Pentru un rol personal, omul lui. Pentru un rol al firmei, administratorul agenților (faza 1) sau contul agenților (faza 2). Poate fi altul decât titularul |
| **Administratorul agenților** | Singurul om al firmei care are în grijă rutinele ei: ține calculatorul pornit, ceasul și, în faza 2, contul agenților |
| **Ceas** | Singura sarcină programată de pe calculatorul unui executant. Bate din oră în oră și pornește programul, care găsește rutinele scadente |
| **Rulare** | O pornire concretă a unei rutine, cu identificator propriu, ca reluarea să nu dubleze munca |
| **Procedură** | Șablonul unei munci repetitive: pașii, criteriul, ce se raportează |
| **Rutină** | Legătura declanșator → procedură, cu rolul, contul și executorul declarate |
| **Sarcină** | O execuție concretă a muncii, cu checklist. Fie parte dintr-un proiect, fie creată de o rutină |
| **Fișa rolului** | Partea stabilă a rolului; o schimbă doar adminul |
| **Caietul rolului** | Ce a învățat rolul din lucru; îl scrie oricine lucrează cu el |
| **Sertare** | Cele trei surse din care citește un rol chemat: rolul (firma), proiectul, omul |

## 4. Exemplul de referință

Persoane și firme imaginare, folosite în toate scenariile de acceptare.

- **Liviu** și **Mădălina** sunt fondatori. Amândoi lucrează la **Yobi**. La Yobi lucrează și **Luciana**.
- Mădălina lucrează și la **Cartobello**, cu **Andreea** și **Cristina**. Liviu nu lucrează la Cartobello și nu are repo-ul ei.
- Asistenta lui Liviu e **Janice**. Asistentul Mădălinei e **Seneca**.
- Yobi are un rol **SSM**, cu titular Luciana. JocOS (un loc al lui Liviu) are rolul de design vizual, **Tom**.

| Întrebare | Răspuns |
|---|---|
| Al cui e SSM? | Al Yobi. Unul singur. Nici Liviu, nici Mădălina nu au „un SSM al lor” |
| Ce se întâmplă când Liviu scrie „SSM, când expiră fișa lui X?” | Sesiunea lui încarcă rolul SSM din Yobi, cu caietul lui. Mădălina și Luciana primesc același rol, același caiet |
| Ce face Janice la Yobi? | E secretara lui Liviu care îl însoțește. Îi face emailul, calendarul, WhatsApp-ul cu conturile lui, oriunde. Poate citi procedurile Yobi. Ce învață despre Liviu pleacă cu Liviu |
| Janice și Seneca vorbesc între ei? | Nu. Se întâlnesc doar prin sarcinile comune din Yobi |
| Ce știe Tom? | Trei sertare: cum se face design în acest loc (rolul), standardul vizual al proiectului X (proiectul), ce îi place omului de față (omul) |
| Dacă Luciana pleacă? | Se schimbă titularul. Rolul, caietul și rutinele rămân |
| Luciana, Andreea, Cristina au nevoie de loc personal? | Nu neapărat. Au conectorii lor și rolurile firmei |

## 5. Așezarea pe disc

```
C:\founderos\
  program\        programul instalat (clonă a repo-ului programului); aici nu se lucrează
  personal\       locul personal al omului de la acest calculator
  firme\
    yobi\
    cartobello\
  arhiva\         sursele brute, doar locale (transcrieri întregi, fișiere grele)
```

- Fiecare folder de sub `personal\` și `firme\` e un repo Git separat, cu remote privat pe GitHub.
- Dezvoltarea programului se face în altă parte (de exemplu `C:\dev\founderos-v2`), ca repo obișnuit de cod. În `program\` ajunge doar versiunea instalată, prin `git clone`, apoi `git pull`.
- Mădălina are pe calculatorul ei `firme\yobi\` și `firme\cartobello\`; Liviu are doar `firme\yobi\`.

**Ce stă la nivel de utilizator** (în profilul Claude al omului, nu într-un loc):

| Ce | Unde | Efect |
|---|---|---|
| Rolurile personale (asistentul, coach-ul, altele) | Fișele, la nivel de utilizator: `~/.claude/agents/personal-<functie>.md`; caietele, în locul personal: `personal\roluri\personal-<functie>\` | Disponibile în orice loc; ce învață despre om rămâne la om |
| Drepturile omului | `personal\drepturi.yaml`: pe acțiuni, `permite` (doar text) / `intreaba` / `refuza`. Un om nou pornește din modelul prudent al programului (trimiterea, partajarea și ștergerea refuzate); adminul îl poate schimba | Adaptorul le scrie ca reguli native în `.claude/settings.local.json` din fiecare loc v2 de pe calculatorul omului, lângă ce a aprobat el din aplicație, fără să le șteargă (§7, §11) |
| Cine sunt și unde e locul meu personal | `~/.claude/CLAUDE.md` (scurt) | Orice sesiune știe omul și calea spre `personal\` |
| Conectorii | Contul Claude și serverele MCP instalate la nivel de utilizator | Aceleași unelte în orice loc |
| Acces de citire la locul personal din orice loc | Director suplimentar, în setările utilizatorului | Asistentul își citește memoria personală și când omul e în Yobi |

Regula „unde sunt”: locul e folderul sesiunii. Același nume apare în grupul de sesiuni din aplicație și în capul Punții. O cerere personală făcută dintr-o firmă nu schimbă locul: asistentul vine cu omul.

## 6. Structura unui loc

Aceeași pentru locul personal și pentru o firmă. Locul personal e o „firmă” cu un singur membru.

```
<loc>\
  AGENTS.md          harta locului, cel mult o pagină (neutră față de model); secțiunea „Cum se lucrează aici” e a programului (§7)
  CLAUDE.md          @AGENTS.md, lista rolurilor și partea legată de Claude a regulilor, scrise de adaptor, fără căi de calculator
  loc.yaml           nume, fel (personal | firma), limba, administratorul agenților și faza (§8); la o repetiție, `repetitie: true` și sursa din v1 (§16)
  reguli.md          regulamentul locului, cel mult o pagină
  membri.yaml        oamenii și nivelul fiecăruia (admin | standard | citire)
  roluri\
    harta.md         lista rolurilor, făcută din fișe la pornirea sesiunii (§7)
    <id>\
      fisa.md        mandatul, ce are voie, titularul
      caiet.md       ce a învățat rolul (se poate împărți în mai multe fișiere)
      proceduri\     procedurile rolului
      cunoastere\    ce știe rolul despre meserie (la un rol prefabricat, vine din pachet)
      biblioteca\    cărțile de specialitate, cu cuprinsul, semnele locului și jurnalul schimbărilor (§7)
  rutine\
    <id>.md          declanșator → procedură
  proiecte\
    <proiect>\
      standard.md    ce e propriu proiectului (de exemplu fișa de stil)
      lucrari\
      sarcini\
  cunoastere\        cunoașterea generală a locului
  memorie\
    stare.md         ce e în lucru acum, cel mult o pagină
    jurnal\          ce s-a făcut, pe zile
    decizii\         deciziile, ca istorie
    conversatii\     transcrierile sesiunilor, ca text
  .claude\           adaptorul pentru Claude (generat sau activat prin plugin)
```

Corespondența cu v1, pentru migrarea datelor:

| v1 | v2 |
|---|---|
| `domains/<d>/` | `proiecte/<d>/` |
| `domains/<d>/lucrari/`, `sarcini/` | la fel, sub proiect |
| `knowledge/` | `cunoastere/` |
| `memory/working.md` | `memorie/stare.md` (rescris scurt) |
| `memory/journal/`, `memory/decisions/`, `memory/lessons/` | `memorie/jurnal/`, `memorie/decizii/`, în caietele rolurilor |
| `.claude/agent-memory/<id>/` | `roluri/<id>/caiet.md` |
| `org/roles/`, `org/chart.yaml`, rolurile din program | `roluri/<id>/fisa.md` |
| `org/rutine.yaml` | `rutine/<id>.md` |
| `org/oameni.yaml` | `membri.yaml` |
| `culture/constitution.md`, `culture/policies.md`, `org/autonomy.yaml` | `reguli.md` (o pagină) și fișele rolurilor |
| `dna/` | în locul personal: `cunoastere/` și preferințele omului |
| `integrations/registry.yaml` | dispare; conectorii sunt ai omului |
| `docs/`, `rapoarte/`, `research/`, `PROGRES.md` | `cunoastere/istoric/` (păstrate, neîncărcate) |

## 7. Formatele

Toate sunt Markdown cu frontmatter YAML simplu. Formatele sunt neutre: nu conțin nimic specific unui model.

### Fișa rolului: `roluri/<id>/fisa.md`

```markdown
---
id: ssm                    # numele tehnic: funcția, nu personajul
# stare: pregatit         # doar la un rol făcut, dar nepornit; un rol pornit nu are rândul
personaj: "SSM"            # numele cu care e chemat; ales de firmă, același pentru toți
voce: "precis, calm, cu trimitere la lege"   # felul în care vorbește; ales odată cu personajul
functie: "Securitate și sănătate în muncă"
se_ocupa_de: "instruirile, fișele de aptitudini, echipamentul de protecție, evenimentele de muncă"   # un rând: treburile care îi revin, scrise distinct de ale celorlalte roluri
titular: luciana           # id din membri.yaml
unelte: [email, calendar, drive]        # ce conectori are rost să folosească
face_singur: [citeste, cauta, redacteaza-ciorne, actualizeaza-tabele-interne]
intreaba_omul: [trimite-in-afara, sterge, plateste]
nu_face: [semneaza-in-numele-firmei]
---

# SSM

## Mandatul
…

## Responsabilități
…

## Cum lucrez
…

## Proceduri
- [Verificarea lunară](proceduri/verificare-lunara.md)
```

Rolul e voce, cunoștințe și proceduri. Uneltele și limitele sunt ale omului, când e de față, și ale rutinei, când nu e. `face_singur`, `intreaba_omul` și `nu_face` din fișă înlocuiesc nivelurile de autonomie din v1 ca îndrumare pentru model; nu restrâng tehnic nimic. Fără hook propriu și fără niveluri N.

- **Treaba e ancora, nu rolul** (§19, punctul 14). Omul scrie ce vrea, fără să numească un rol. Cel care vorbește e mereu sesiunea; rolurile firmei sunt priceperea ei, încărcată după treabă.
  1. **Discuția ține de o treabă, iar treaba are un responsabil**, un rol al locului. Sesiunea îl alege din harta rolurilor, înainte să caute prin loc, și îl spune o dată, pe primul rând al răspunsului, singur, mereu în aceeași formă: „De asta se ocupă O'Brien, de la Airtable.” (forma „Nume: …” e a rolurilor personale). Apoi lucrează toată discuția cu priceperea lui: fișa, caietul, procedurile, standardul proiectului. Dacă omul numește rolul în primul mesaj, acela e responsabilul. Dacă nu e clar al cui e treaba, sesiunea întreabă într-un rând despre treabă, nu despre roluri, și așteaptă răspunsul fără să scrie în loc; ce nu i-a spus omul nu scrie ca venind de la el. Fără o treabă clară, e discuție simplă, fără rol. Responsabilul nu semnează în conversație.
  2. **Rolul nu se schimbă în mijlocul discuției.** Când omul trece la altă treabă, chiar dacă e a aceluiași rol, sesiunea propune o discuție nouă și duce acolo, pe scurt, ce s-a stabilit. O discuție nouă pornește cu un context mic și curat.
  3. **Lucrurile mici le face sesiunea**, cu conectorii omului (un email căutat, o dată verificată), fără să încarce vreun rol. Un coleg, adică alt rol al locului, se aduce separat doar când e nevoie de priceperea lui sau când bucata e grea. Lucrează în contextul lui și aduce rezultatul în câteva rânduri; cunoașterea lui nu intră în discuție. Agentul generat al unui rol e pentru asemenea bucăți de muncă delegată, nu pentru conversație.
  4. **Rolurile personale se cheamă pe nume, oriunde.** O discuție începută cu „Janice, …” e discuția ei. Un rol personal chemat în mijlocul altei discuții ajută, semnează acel răspuns și se retrage; discuția rămâne a responsabilului.
  5. **Personajul și vocea sunt un strat ales de om.** Sistemul merge întreg și pentru cine nu rostește niciun nume.
- **Roluri puține, roluri pregătite** (hotărârea lui Liviu, 11 nov.). Un loc pornește doar cu asistentul personal al omului și cu legăturile lui la email și calendar; orice alt rol se adaugă când e nevoie de el, iar fiecare loc ajunge la rolurile lui. Un rol poate fi „pregătit”: are fișa făcută, cu `stare: pregatit`, dar nu lucrează. Nu e ales responsabil, nu se cheamă pe nume, nu are agent și apare în hartă doar pe rândul „Pregătite, nepornite”. Omul îl pornește scoțând rândul din fișă. Motivul: în v1 multe roluri pornite de la început au făcut alegerea neclară.
- **Rolul prefabricat** (hotărârea lui Liviu, 11 nov.). Un rol poate veni dintr-un pachet făcut dinainte, ținut într-un repo al lui Liviu, în afara programului: `pachet.yaml` (id, versiune), `rol/` (fișa, procedurile, cunoașterea meseriei, întrebările de pus la firmă) și, dacă e cazul, `rutine/`. Comanda `rol-din-pachet.js <pachet> <loc>` îl pune în `roluri/<id>/`, scrie în fișă din ce pachet și ce versiune vine (`pachet: "ssm-su@1.0.0"`) și ține în `roluri/<id>/pachet.json` ce a adus. Aceeași comandă, cu o versiune mai nouă, aduce la zi doar fișierele pe care locul nu le-a schimbat. Caietul, ce a aflat rolul la firmă și alegerile locului din fișă (titularul, personajul, vocea, starea, onboardingul) rămân ale locului. Un pachet nu se pune peste un rol făcut în loc.
- **Un rol prefabricat știe meseria, nu locul** (regula lui Liviu, 11 nov.; așa se fac de acum toate rolurile prefabricate, iar asistentul personal e făcut la fel). Vine ca un specialist care a terminat studiile: are în pachet toată cunoașterea meseriei, verificată o dată la surse, ca să nu o caute de fiecare dată. Nu are în el nimic despre vreo firmă sau vreun om. Specificul locului îl învață abia după ce e pornit, printr-un onboarding care face parte din rol: `proceduri/onboarding.md`, cu întrebările de pus, unde se scriu răspunsurile și când e gata. Programul ține regula: un pachet fără onboarding nu se instalează; rolul se instalează pregătit, nepornit, cu `onboarding: de-facut` în fișă; după ce omul îl pornește, harta spune că prima lui treabă e onboardingul, până când rolul scrie `onboarding: incheiat`. Ce află rolul despre loc stă în fișierele locului (de pildă `firma.md`, caietul), niciodată în pachet.
- **Biblioteca rolului: cărțile de specialitate** (hotărârea lui Liviu, 11 nov.). Un specialist știe o parte din meserie pe de rost și are cărți în care știe să caute. La un rol, ce știe e în `cunoastere/`; cărțile sunt în `roluri/<id>/biblioteca/`, câte un fișier Markdown pe carte, cu textul întreg. Biblioteca nu e memorie: memoria e ce a trăit locul, biblioteca e ce a adus rolul de la școală. O are rolul a cărui meserie stă pe texte (legi, norme, o metodă); un rol fără asemenea texte, ca asistentul, nu are.
  - **Două feluri de cărți.** Cele care se schimbă (legi, norme) au în antet sursa, data formei și cât de des se verifică (`se_verifica: lunar | trimestrial | anual`). Cele stabile (o metodă, un manual) au `se_verifica: niciodata`. Antetul unei cărți: `titlu`, `fel`, `pentru` (la ce folosește, un rând), `sursa`, `forma_din`, `verificat_la`, `se_verifica`, `amprenta`.
  - **O carte de lege e rezultatul la zi, cu din ce a ieșit**, nu legea veche plus modificările ei. Textul se copiază întocmai din forma la zi publicată de stat, de program, fără model (`carti.js adauga`); notele de sub articole spun din ce act vine fiecare modificare. Modelul nu socotește el forma la zi.
  - **Rolul deschide rar o carte**: când cunoașterea nu ajunge, când scrie un document care se semnează, când e contrazis, când răspunsul are urmări mari. Nu o citește întreagă: caută articolul. Dacă o carte și cunoașterea spun lucruri diferite, are dreptate cartea.
  - **Cuprinsul** (`biblioteca/cuprins.md`) îl face programul din antete, la pornirea sesiunii: ce cărți are rolul, la ce folosește fiecare, din ce dată e. O carte a cărei verificare a trecut de termen e spusă acolo ca veche, iar rolul o spune omului la un răspuns cu urmări; așa un rol rămas neadus la zi nu dă sfaturi vechi drept sigure.
  - **Semnele locului** (`biblioteca/semne.md`; ideea lui Liviu: markerul și bilețelele dintr-un manual). O carte are sute de pagini, iar locul folosește câteva. Rolul pune semne la părțile pe care locul le folosește și scrie ce părți mari nu îl privesc; când deschide o carte, începe de la semne și caută în rest doar într-o situație specială. Semnele se pun la onboarding și se completează în lucru. Sunt ale locului: pachetul nu le schimbă.
  - **Cărțile locului.** Locul își poate adăuga cărțile lui în aceeași bibliotecă. Sunt treaba lui: pachetul nu le atinge și nu le aduce la zi. O carte a locului care se schimbă o verifică rolul din loc (`carti.js verifica`, care sare cărțile pachetului).
  - **Aducerea la zi se face o dată, la sursa pachetului**, nu în fiecare loc: `carti.js verifica <pachet>/rol/biblioteca` descarcă forma la zi a cărților ajunse la termen și o compară cu cartea. Una neschimbată primește doar data verificării. La una schimbată, programul pune textul nou și spune ce articole s-au schimbat; modelul citește doar atât, corectează cunoașterea rolului și scrie în jurnalul schimbărilor (`biblioteca/schimbari.md`), pe limba omului, ce s-a schimbat și ce are de făcut o firmă; pachetul primește versiune nouă. Niciun om nu aprobă juridic schimbarea; cel care ține pachetul primește raportul.
  - **Două feluri de pachet într-un loc**: cu aducere la zi (rolul își primește singur versiunile noi) și fără (`--fara-aducere-la-zi`: rămâne cum a fost instalat). Alegerea se ține în `pachet.json`, cu sursa pachetului. Aducerea la zi a rolurilor e separată de a programului: se face la pornirea sesiunii, din sursa pachetului dacă e pe acel calculator (o sursă ținută în Git se aduce întâi de la distanță, cel mult o dată pe zi), sau cu `roluri-la-zi.js`. Ceilalți oameni ai locului primesc rolul adus la zi prin sincronizarea locului.
  - **Când cărțile unui rol vin schimbate**, fișa lui primește `schimbari: de-citit`, iar harta spune că prima lui treabă e să citească jurnalul schimbărilor: vede ce privește locul, recalculează termenele, îi spune omului ce are de făcut și scoate rândul. Un rol cu onboardingul nefăcut nu primește rândul: citește totul de la început.
- **Harta rolurilor.** Ca să poată propune responsabilul, sesiunea are mereu în față lista rolurilor locului: personajul, funcția și `se_ocupa_de`. Lista se face din fișe, e la zi la pornirea fiecărei sesiuni și stă într-un fișier neutru al locului, `roluri/harta.md`, fără căi de calculator. Rolurile personale ale omului de față sunt în harta locului lui personal. Descrierile se scriu distinct: alegerea se strică atunci când două roluri seamănă, nu doar când sunt multe.
- **Responsabilul unei discuții se ține doar în transcriere** (hotărârea lui Liviu, 10 nov.): conversia îl recunoaște după rolul numit în primul mesaj sau după rândul „De asta se ocupă”, îl scrie în capul transcrierii (`responsabil:`) și semnează cu el răspunsurile. Un rol personal chemat la mijloc semnează doar acel răspuns. Sarcina și lucrarea au `responsabil` al lor.
- **Regulile de lucru sunt ale programului** (hotărârea lui Liviu, 10 nov.): secțiunea „Cum se lucrează aici” din `AGENTS.md` al fiecărui loc se aduce la zi din șablonul programului, la pornirea sesiunii. Așa ajung la ele și locurile făcute înainte. Restul fișierului e al locului; regulile proprii locului stau în `reguli.md`.
- **Acțiunile** au nume scurte, comune: `citeste-email`, `organizeaza-email`, `scrie-ciorne`, `trimite-email`, `citeste-calendar`, `scrie-calendar`, `citeste-drive`, `scrie-drive`, `partajeaza`, `sterge`, `sterge-definitiv`, `trimite-whatsapp`. Programul ține o singură hartă de la aceste nume la uneltele conectorilor. Un nume care nu e în hartă rămâne îndrumare pentru model.
- **Limitele tehnice sunt ale omului**, în `personal\drepturi.yaml` (§5): `permite`, `intreaba` (fereastra de acord a aplicației) și `refuza`, pe acțiuni. Adaptorul le scrie ca reguli native în `.claude/settings.local.json` din fiecare loc v2 al omului, care nu intră în Git. Doar „întreabă” și „refuză” devin reguli, cu numele generic de server (`mcp__*__send_message`), care țin și după o reconectare; lista „permite” rămâne text, ca omul să vadă ce e normal să treacă. Ce nu e la „întreabă” sau „refuză” trece după modul sesiunii; la un conector nou, acțiunile lui de trimitere și ștergere se adaugă la „întreabă”.
- **Ce a aprobat omul din aplicație rămâne.** Adaptorul își înlocuiește doar regulile scrise de el data trecută.
- **Rutinele** au limitele lor tehnice, `unelte_permise` (§8).
- **Rândul `unelte`** rămâne îndrumare și nu restrânge tehnic nimic.
- **Nu se preiau** numărătorile pe sesiune și regulile fine din `autonomy.yaml` al v1.

**Numele rolurilor.** `id` e funcția (`ssm`, `design`), cu litere mici; `personaj` și `voce` sunt numele cu care e chemat rolul și felul lui de a vorbi. Pe personaj se cheamă, în mod obișnuit, rolurile personale („Janice, …”); un rol al firmei numit în primul mesaj e responsabilul discuției. Nu există skin-uri: personajul și vocea stau în fișă, nu într-un pachet separat.

**Rolurile personale** au aceeași fișă, cu `id` cu prefixul `personal-` (`personal-asistent`, `personal-coach`), pe care firmele nu-l folosesc. Personajul și vocea le alege omul (Janice, Seneca). Fișele sunt la nivel de utilizator (`~/.claude/agents/personal-<functie>.md`, generate din locul personal), ca rolurile să fie disponibile în orice loc. Caietele lor stau în locul personal. Doar cine are cont Claude are loc personal și roluri personale; un om fără cont poate fi totuși titular al unui rol al firmei.

**Semnătura în fișierele unei firme.** În sarcini, conversații și caiete, un rol personal semnează cu personajul și omul: „Janice (asistenta lui Liviu)”. Numele tehnic (`personal-asistent`) nu apare în texte citite de om; în câmpurile tehnice (de exemplu `de:` dintr-o sarcină) rămâne referința `asistent:<om>`.

### Rutina: `rutine/<id>.md`

```markdown
---
id: ssm-verificare-lunara
rol: ssm
declansator:
  fel: timp                 # timp | email
  cadenta: lunar            # zilnic | saptamanal | lunar | la-N-zile (din v1)
  fereastra: zi-lucratoare  # zi-lucratoare | noaptea | oricand; ziua și ora le alege programul, fix, din id
stare: activa               # activa | pauza | proba (proba: ceasul o vede, dar n-o rulează)
procedura: roluri/ssm/proceduri/verificare-lunara.md
executa: firma              # firma (rol al firmei) | <id om> (rol personal); vezi §8
unelte_permise: [citire-fisiere, scriere-fisiere, citeste-email]   # acțiunile din harta programului
citeste_din_afara: false    # true = nu are voie să trimită nimic în afară
---

Ce urmărește rutina, pe scurt, pentru om.
```

Varianta cu eveniment:

```yaml
declansator:
  fel: email
  de_la: "contact@medicina-muncii.example"   # adresa exactă, nu numele afișat
  subiect_contine: "fișe de aptitudini"
  verifica_la: "1h"          # un eveniment e, practic, o verificare la interval
  casuta: executant          # executant | o adresă comună la care executantul are acces
```

Rutina nu are câmp de „cont”: folosește conturile executantului, cele cu care el e autentificat pe calculatorul lui. Titularul nu apare în rutină; se ia din fișa rolului. Calculul zilei și al orei e cel din v1 (`tools/lib/rutine.js`): un loc fix, din id, în fereastra rutinei, cu cel mult 2 rutine pe bătaie și 6 pe zi (de schimbat în `loc.yaml`, la `rutine:`).

### Regulamentul: `reguli.md`

Cel mult o pagină. Conține doar regulile curente ale locului, în propoziții. Nu trimite la decizii ca la lege; deciziile sunt istorie.

### Membrii: `membri.yaml`

```yaml
membri:
  - id: liviu
    nume: Liviu
    nivel: admin
  - id: madalina
    nume: Mădălina
    nivel: admin
  - id: luciana
    nume: Luciana
    nivel: standard
```

### Sarcina

Se păstrează modelul din Puntea V4 (proiect / lucrare / sarcină / checklist, cu solicitant, responsabil, stare, termen, pași). Contractul actual e în programul v1: `punte/contract/punte.d.ts` și exemplele din `domains/*/sarcini/`. Contractul se păstrează întreg, nu doar câmpurile enumerate aici: solicitant, responsabil, omul care continuă, contribuții, verificări, istoricul acțiunilor și `versiune`.

Pentru sarcinile create de rutine se adaugă două câmpuri:

- `rutina: <id>`: din ce rutină provine;
- `rulare: <id>`: pornirea concretă. Pentru o rutină pe timp, `<rutina>@<data scadenței>`; pentru una pe email, `<rutina>@<identificatorul emailului>`.

Identificatorul sarcinii se derivă din `rulare`, astfel încât aceeași scadență sau același email, reluate, găsesc sarcina existentă și o continuă, nu creează alta.

Trei comportamente din v1 se păstrează, desprinse de vechea autorizare (donator: `punte/sarcini.js`): crearea repetabilă fără dubluri, verificarea versiunii înaintea unei modificări și istoricul acțiunilor. Din același donator rămân și pazele datelor (11 nov.): o dată reală, un actor și un proiect valide la creare și la modificare; istoricul spune din ce în ce s-a schimbat un câmp; altă cerere sub aceeași cheie de creare e conflict; starea „asteapta” cere motiv; o sarcină închisă nu se modifică până nu e redeschisă; nereușita și anularea cer explicație; aceeași contribuție reluată nu se scrie de două ori; un fișier de sarcină ilizibil se raportează, nu dispare.

## 8. Cele două regimuri

Nu sunt două feluri de agenți. E un singur rol, pornit în două feluri, ca un angajat care are îndatoriri recurente și e chemat și la proiecte.

| | Chemat de om | Pornit de declanșator |
|---|---|---|
| Felul muncii | Proiecte: proiect / lucrare / sarcină / checklist | Operațiuni: proces / procedură / rutină |
| Omul | E de față, aprobă pe loc | Lipsește |
| Conturile | Ale omului care cheamă | Ale executantului rutinei |
| Ce se cere | Cât mai profesionist | Cât mai independent, pe procedură fixă |
| Ce citește | Fișa, caietul, proiectul, preferințele omului | Fișa, caietul, procedura |

**Legătura dintre ele: procedura e șablonul, sarcina e execuția.** De fiecare dată când o rutină pornește, creează o sarcină cu checklistul din procedură, o execută și o închide cu rezultatul. Ce nu poate face singură rămâne sarcină deschisă pentru titular. Așa există o singură evidență a muncii.

### Ceasul rutinelor

Un singur ceas pe executant, nu câte o sarcină programată pe rutină. Ceasul e cel din v1, care merge pe viu din 16 oct. (hotărârile LiviuOS din 16 și 19 oct.), luat cu modificări mici.

**Ceasul** e o singură sarcină programată a aplicației Claude, pe om, pe calculatorul executantului, din oră în oră, în modul „Auto”, pornită în locul personal. Calculatorul e cel din `calculator_rutine` al locului personal (`rutine.js ceas --aici`); pe celelalte calculatoare ale omului, ceasul nu rulează nimic. Textul sarcinii îl dă `rutine.js ceas --sarcina`. Mesajul ei începe cu un rând fix („Ești ceasul rutinelor acestui OS.” în v1). La început există un singur ceas, pe desktopul ținut pornit de Liviu; aplicația trebuie să fie deschisă și calculatorul treaz.

**Frâna la intrare** e un hook `UserPromptSubmit` al programului. Recunoaște mesajul ceasului după rândul fix și calculează, fără model, ce e scadent. Dacă nu e nimic, oprește mesajul înainte de model (`decision: block`, cu motivul, pe care omul îl vede în rularea sarcinii): 0 tokeni, probat în v1 pe 16 oct. și pe viu în sute de bătăi. Dacă e ceva scadent, mesajul trece și aceeași sesiune pornește rutinele. La o eroare a frânei, mesajul trece (fail-open), cu un avertisment.

Lanțul e: **sarcina programată a aplicației → frâna (hook, fără model) → sesiunea ceasului numai dacă există muncă.**

**Programul**, la fiecare bătaie, fără să cheme vreun model:

1. Trece prin locurile de pe acel calculator în care executantul e membru. Sare locurile de repetiție (`repetitie: true` în `loc.yaml`): acolo nu pornește nicio rutină.
2. Citește `rutine/*.md` și alege rutinele care îi revin acestui calculator: cele cu `executa` egal cu omul de aici și cele cu `executa: firma`, dacă omul de aici e administratorul agenților acelei firme (faza 1) sau dacă acesta e calculatorul contului agenților (faza 2).
3. Calculează care sunt scadente: cele pe timp, după `cand`; cele pe email, verificând căsuța pentru mesaje noi de la expeditorul declarat.
4. Dacă nimic nu e scadent, frâna oprește mesajul aici.
5. Pentru fiecare rutină scadentă, sesiunea ceasului stabilește identificatorul rulării și pornește rolul (vezi „Pornirea unei rutine”).
6. Notează rularea în `memorie/rutine/<an>-<luna>.md`: un rând pe rulare (când, rutina, rezultatul), cu legătura la sarcina rulării. Raport separat nu există: rezultatul e în sarcină.

**De ce un singur ceas:**

- Rutina rămâne un fișier al firmei. Un coleg adaugă o rutină scriind un fișier în repo, fără să umble în aplicația de pe calculatorul executantului.
- Programatorul aplicației nu știe „de două ori pe an” și nici „ce am pierdut cât a fost calculatorul oprit”. Calculul scadenței e al nostru (din `tools/lib/rutine.js` al v1).
- Mutarea în cloud schimbă doar ceasul. Rutinele nu se rescriu.
- Conectorii (Gmail, Drive, Calendar) sunt ai sesiunii aplicației, deci rutina îi are ca omul de la calculator.

**Rulările pierdute.** Când calculatorul a fost oprit, programul vede la prima bătaie ce a rămas în urmă și rulează o singură dată, pe starea de acum (o singură recuperare, ca în v1). Nu ne bazăm pe recuperarea programatorului aplicației.

**Două rulări în același timp.** Dacă o bătaie găsește încă în lucru rularea precedentă a aceleiași rutine, nu o pornește a doua oară.

**Rutinele pe email și frâna la intrare.** Ca frâna să afle fără model dacă a venit un email, îi trebuie acces programatic la căsuță; faptul că sesiunea are conectorul nu îi dă hook-ului acest acces. Se probează, în ordine: (1) frâna citește căsuța direct (IMAP sau API-ul furnizorului, cu o cheie ținută doar pe executor); (2) dacă asta cere prea multă instalare, mesajul trece la intervalul `verifica_la` și sesiunea ceasului doar caută mesajele potrivite. În varianta (2) frâna la intrare nu se aplică rutinelor pe email și asta se spune ca atare. S21 se cere întotdeauna pentru rutinele pe timp.

### Conturile unei rutine

Sunt trei relații diferite și nu trebuie amestecate:

| Relația | Cine | Unde e scris |
|---|---|---|
| Cine răspunde de rol și primește excepțiile | Titularul | Fișa rolului |
| Pe al cui calculator, cu ale cui conturi de aplicații și pe al cui abonament Claude rulează | Executantul | `executa`, în rutină |
| Din ce căsuță citește o rutină pe email | A executantului sau o adresă comună la care el are acces | `casuta`, în rutină |

În modelul ales nu configurăm conturile unui om pe calculatorul altuia: o rutină folosește conturile autentificate pe calculatorul pe care rulează. De aici regulile:

- **Rutinele rolurilor personale** (asistentul omului) rulează pe contul și pe ceasul acelui om: `executa: <id om>`.
- **Rutinele rolurilor firmei** au `executa: firma`. Cine e „firma” la execuție depinde de fază, iar faza e scrisă în `loc.yaml`, nu în rutine:
  - **Faza 1, administratorul agenților.** Firma are un singur om desemnat (`admin_agenti` în `loc.yaml`), dintre admini. Rutinele firmei rulează pe contul lui Claude, cu accesele lui, pe un calculator al lui ținut pornit tot timpul. E varianta fără cost suplimentar, pentru firme mici.
  - **Faza 2, contul agenților.** Firma își face un cont propriu (de exemplu `agenti@firma`), cu loc Claude și căsuță de email, autentificat pe un calculator care merge tot timpul. Fiecare rol poate primi o adresă ca alias pe acest cont (`ssm@firma`). Contul primește acces ca un angajat nou: doar la ce le trebuie rolurilor. Rămâne în grija administratorului agenților.
- **Trecerea din faza 1 în faza 2** e o schimbare în `loc.yaml` și o instalare pe calculatorul contului nou. Rutinele nu se rescriu. O firmă trece când e destul de mare sau când vrea să plătească locul în plus.
- **Ce trebuie știut despre faza 1:** rutinele firmei rulează într-o sesiune a administratorului, deci limitele din `unelte_permise` contează cu atât mai mult (conectorii lui personali nu se încarcă în rulare), iar orice ar pleca în afară ar pleca de la el. De aceea în faza 1 rutinele firmei nu trimit nimic în afară: fac ciorne și sarcini.
- **Dacă rutina are nevoie de emailul titularului** și titularul e alt om (Luciana), sunt trei căi, în ordinea preferinței: mesajele ajung într-o adresă comună la care executantul are acces; titularul redirecționează automat acele mesaje; rutina rulează pe ceasul titularului, pe calculatorul lui.
- **Schimbarea titularului în fișă nu mută accesul.** Rutina merge mai departe cu executantul ei. Dacă depindea de căsuța fostului titular, prima rulare fără acces lasă o sarcină pentru noul titular, cu ce lipsește.
- **Schimbarea executantului** (`executa`) mută rutina pe alt ceas. Înainte de prima rulare, programul verifică dacă executantul nou are uneltele din `unelte_permise`; dacă nu, lasă o sarcină și nu rulează.

Exemplul complet, rutina SSM de la Yobi: titular Luciana, `executa: firma`.

- **În faza 1**, administratorul agenților Yobi e Liviu. Rutina rulează lunar pe desktopul lui pornit tot timpul, pe abonamentul lui Claude, citește fișierele Yobi din repo și tabelul din Drive-ul la care Liviu are acces. Excepțiile ajung la Luciana ca sarcini. Rutina „la email de la medicina muncii” citește o adresă comună `ssm@`, la care Liviu are acces; dacă Yobi nu are una, Luciana redirecționează acele mesaje.
- **În faza 2**, aceeași rutină, neschimbată, rulează pe contul `agenti@yobi`, care are aliasul `ssm@yobi`, acces la folderul SSM din Drive și la repo-ul Yobi. Dacă Liviu sau Luciana pleacă din Yobi, rutina merge mai departe.

La Cartobello, unde Liviu nu lucrează, administratorul agenților e alt om (Mădălina), cu calculatorul lui.

**Executorul în cloud**, mai târziu: se schimbă ceasul, nu rutina. Limita cunoscută: în cloud nu există serverele MCP locale (WhatsApp).

### Pornirea unei rutine

1. Programul aduce la zi repo-ul locului, apoi creează sau regăsește sarcina rulării (după `rulare`).
2. Pornește rolul, care primește: fișa rolului, caietul, procedura și sarcina. O rutină din locul ceasului o face sesiunea ceasului, prin agentul rolului; una din alt loc pornește cu `claude -p --agent <rol>` în folderul acelui loc, în modul „Auto”, cu mediul curățat de variabilele sesiunii ceasului, ca `rutine.js agent` din v1 (hotărârea lui Liviu, 10 nov.). Conectorii contului se încarcă și acolo (proba 12, 10 nov.: Gmail conectat).
3. Rolul are disponibile **doar** uneltele din `unelte_permise`, plus citirea locului și comenzile programului pentru sarcină și căutare. Adaptorul îl pornește în modul `dontAsk`, cu lista ca `--allowedTools`: orice altă unealtă, și a conectorilor, e refuzată pe loc, fără să aștepte un acord. Setările locale ale omului (`settings.local.json`, drepturile lui pentru când e de față) nu se încarcă (`--setting-sources user,project`). Refuzurile de bază rămân, din `.claude/settings.json` al locului, care e în Git: citirea cheilor și comenzile Git distructive. Ce e la „refuză” în `drepturi.yaml` al executantului merge ca `--disallowedTools` (proba 12, 11 nov.). Toate rutinele pornesc așa, și cele din locul ceasului.
4. Rolul parcurge checklistul și bifează pașii. La „reușită”, programul închide sarcina. Ce n-a putut face rolul (o unealtă refuzată, o dată lipsă) dă „blocată”: sarcina rămâne deschisă, trece la titular și primește un comentariu cu ce a rămas.
5. Programul salvează și sincronizează repo-ul locului.

O rulare întreruptă (calculator oprit, eroare) se reia la bătaia următoare pe aceeași sarcină, de la pașii nebifați. La limita abonamentului, rularea se încheie cu „așteaptă”, iar ceasul o reia la o bătaie de după resetare, de cel mult 3 ori pe zi (din v1).

Bifa singură nu garantează lipsa dublurilor: un pas poate reuși, iar calculatorul se poate opri înainte ca bifa să fie salvată. De aceea, la reluare, un pas **cu efect în afara repo-ului** (o ciornă creată, un rând adăugat într-un tabel, un fișier urcat) nu se repetă orbește. Întâi se verifică în sistemul în care s-a executat dacă efectul există deja, sau pasul folosește un identificator care împiedică dublarea (de exemplu `rulare` scris în rândul adăugat). Dacă rezultatul rămâne incert, pasul nu se execută și sarcina rămâne titularului, cu ce e neclar. Pașii care scriu doar în repo se pot repeta fără grijă.

## 9. Memoria

Memoria e motivul pentru care există founderOS. Trei niveluri:

| Nivel | Ce conține | Cum se scrie |
|---|---|---|
| **Sursele brute** | Toate conversațiile și documentele | Automat, fără nicio decizie a omului |
| **Memoria organizată** | Cunoașterea locului, caietele rolurilor, standardele proiectelor, deciziile | În lucru, de roluri; consolidată periodic |
| **Starea curentă** | `memorie/stare.md`, o pagină | La sfârșitul unei bucăți de lucru |

**Ce are sesiunea în față de la pornire** (hotărârea lui Liviu, 11 nov.: toate nivelurile memoriei ajung la model, nu doar există). Adaptorul încarcă, mic și plafonat: regulamentul, harta rolurilor, starea curentă (`@memorie/stare.md` în `CLAUDE.md`, deci și după compactare) și preferințele generale ale omului, câte un rând pe notă din `cunoastere/profil/preferinte/` a locului lui personal, cel mult 2.000 de caractere, puse de hook-ul de pornire. Restul se deschide la nevoie: sertarele rolului, cu o comandă, și căutarea.

**Conversațiile.** O sesiune pornită în folderul unui loc aparține acelui loc. La sfârșitul sesiunii, transcrierea se salvează ca text (fără ieșirile brute ale uneltelor) în `memorie/conversatii/<an>/<luna>/<data>-<om>-<titlu>.md` și se sincronizează. Sesiunile Lucianei din Yobi sunt deci vizibile lui Liviu și Mădălinei: asta e intenția. Transcrierea întreagă rămâne local, în `arhiva\`. Munca unui coleg adus separat (un subagent) are transcrierea ei: se copiază brut lângă a sesiunii și intră ca text în fișier separat, cu rolul și descrierea în cap; acolo cererile sunt ale sesiunii, nu ale omului.

Regulă simplă, hotărâtă de Liviu: **ce s-a spus într-o sesiune a unei firme rămâne al firmei.** Dacă într-o sesiune Yobi omul cere ceva personal (un mesaj WhatsApp), acel schimb apare în transcrierea Yobi și poate ajunge în memoria Yobi. Nu se cere niciun „da” suplimentar și nu se filtrează nimic. Cine vrea ca un lucru să rămână personal îl discută în locul lui personal. Un seif pentru date sensibile (salarii) e amânat; până atunci, ce e sensibil stă în afara locului sau într-un loc separat.

**Consolidarea** e o rutină a rolului Cunoaștere (de exemplu săptămânal): citește ce s-a strâns, actualizează caietele și `cunoastere/`, scurtează `stare.md`. Nu există poartă de confirmare la fiecare sesiune. Procedura e a programului și se așază la rolul care ține cunoașterea (`knowledge` în firmă, asistentul în locul personal), cu rutina ei săptămânală. Partea fără model o face programul: ce s-a strâns de la ultima consolidare (`consolidat:` în `stare.md`) și verificarea că niciun fir activ n-a dispărut fără să ajungă în jurnal; rutina se încheie doar cu verificarea curată.

**Biblioteca unui rol nu e memorie** (§7): cărțile de specialitate nu se încarcă și nu se consolidează. Rolul le are în cuprins și le deschide la nevoie.

**Sertarele**, la un rol chemat:

1. Rolul: `roluri/<id>/fisa.md` și `caiet.md`.
2. Proiectul: `proiecte/<proiect>/standard.md` și lucrarea curentă.
3. Omul: preferințele din locul lui personal.

Primele două le dă programul într-un singur text (`rol.js <id> --proiect <proiect>`): fișa, caietul întreg și standardul. Responsabilul discuției e ales după primul mesaj, deci caietul lui nu se poate încărca dinainte; sesiunea îl deschide cu o comandă, înainte de primul pas, ca să nu depindă de câte fișiere își amintește modelul să citească. Un caiet de peste 12.000 de caractere e semnalat, iar consolidarea îl strânge: ce scoate merge în `roluri/<id>/caiet/istoric/`, care rămâne în căutare.

Ce învață rolul se scrie după ce privește: ce ține de meserie (cum se lucrează, oriunde) merge în caiet (al firmei); ce ține de un proiect (regulile și convențiile lui) merge în standardul proiectului; ce ține de om merge la om.

**Memoria automată a platformei** rămâne pornită (hotărârea lui Liviu, 11 nov.): poate ajuta, iar platforma o poate îmbunătăți. Ea stă însă pe un singur calculator, în afara Git, deci nu ajunge la colegi și nu intră în căutare. De aceea ce e de ținut minte se scrie în loc; ce a notat modelul în memoria platformei scrie și în loc. Regula e în „Cum se lucrează aici”. Dacă proba arată că regula nu ține, se alege între oprirea ei în locurile firmelor și mutarea folderului ei în loc.

**De unde vine fiecare notă.** Poarta de confirmare din v1 dispare, dar o presupunere a modelului nu trebuie să devină „adevărul firmei” doar fiindcă a ajuns în caiet. Fiecare notă din caiet și din `cunoastere/` are trei repere scurte, pe un rând, scrise de model fără să întrebe pe nimeni: data, sursa (omul care a spus-o sau conversația din care vine) și proveniența, una din trei: **spus de om**, **verificat în sursă** (citit direct dintr-un tabel, document sau printr-o unealtă, cu trimiterea la sursă) ori **dedus de model**. Eticheta spune de unde vine nota, nu cât e de adevărată: „spus de om” nu face dintr-o afirmație un fapt verificat și nici o regulă. O notă dedusă se folosește ca indiciu. Consolidarea păstrează aceste repere și spune ce a înlocuit. Nu există alte tipuri, cicluri de viață, registre sau cereri de confirmare.

Caietul se poate ține ca mai multe note mici în `roluri/<id>/caiet/`, ca doi oameni să nu editeze același fișier.

**Deciziile** se păstrează toate, ca istorie, în `memorie/decizii/`. Modelul nu le citește ca lege. Regula curentă stă în `reguli.md` și în fișe. Când o decizie schimbă o regulă, se actualizează regulamentul în același pas. O decizie înlocuită de alta primește în frontmatter `inlocuita_de: <fișierul celei noi>`, iar una la care se renunță, `retrasa: <data>`; e singurul semn de stare din v2. Pentru deciziile și lecțiile aduse din v1 se citesc și `lifecycle` și `superseded_by`.

**Sincronizarea.** Un repo clonat nu e încă memorie comună la zi. Regulile, puține:

- La pornirea sesiunii se aduc modificările colegilor. La sfârșitul ei, și după fiecare rutină, se salvează și se trimit.
- Fără internet se salvează local; trimiterea se face la prima ocazie.
- Când doi oameni au schimbat același fișier, se păstrează **ambele variante**, una lângă alta, și se lasă o sarcină pentru unul dintre ei. Nimic nu se pierde și, în afara sarcinilor, nimic nu se alege automat.
- **Sarcinile se unesc singure** (hotărârea lui Liviu, 11 nov.: ca în v1, fără sarcini de împăcare fără rost). Aceeași sarcină schimbată de doi oameni se unește câmp cu câmp: bifa unuia și termenul pus de celălalt rămân amândouă; pașii, comentariile și contribuțiile se adună; istoricul se pune în ordinea timpului. Când amândoi au schimbat același câmp, rămâne varianta mai nouă, cealaltă se scrie în istoricul sarcinii, iar sesiunea îi spune omului într-un rând. O sarcină editată de mână sau cu chei necunoscute nu se unește singură: rămâne cu două variante, ca orice fișier.
- Înaintea modificării unei sarcini se verifică `versiune`.
- Sincronizarea nu atinge un repo care nu e în stare de salvat: locul fără repo propriu, o operație Git rămasă pe jumătate (merge, rebase), HEAD detașat. Se oprește, iar sesiunea află motivul la pornire și i-l spune omului. O variantă care nu se poate citi anulează unirea; nimic nu se comite pe jumătate.
- O variantă mai veche, încă neîmpăcată, nu se suprascrie: a doua primește un număr. Varianta unei sarcini sau a unei rutine nu e o a doua sarcină sau rutină.

Donatori din v1: `hooks/lib/git.js` (blocări, păstrarea variantelor), `hooks/lib/unire-sync.js`, `tools/variante.js`, `hooks/lib/unire-sarcini.js` (unirea sarcinilor, luată cu regulile și testele ei, în `nucleu/unire-sarcini.js`). Se păstrează comportamentul și testele lui, după regula din §15; căile vechi (`domains/`) din ele se adaptează la `proiecte/`.

**Scrisul în română.** Programul are un ghid de scriere, un catalog de ticuri AI și o procedură de umanizare (`limba/ro/`), plus o verificare mecanică, fără model (`limba.js <fișier>`): diacritice, ghilimele, spații, ticuri, forme greșite frecvente. Sesiunea află de ele la pornire și le folosește la textele care pleacă la oameni din afară. Verificarea doar semnalează; nu oprește nimic și nu e hook.

**Căutarea.** Întâi căutarea obișnuită în fișiere; un index doar dacă se dovedește necesar. Programul o dă ca o comandă (`cauta.js`): fără diacritice și fără terminații, în ordinea regulament, decizii, lecții (cele aduse din v1), caiete, standarde, restul proiectelor (lucrări, cunoaștere, proceduri și instruiri; fără sarcini), cunoaștere, stare, jurnal, conversații, cu fișierul și data fiecărei potriviri. Cuvintele întrebării se potrivesc de la începutul cuvântului și se numără pe toată nota, cu numele ei; intră notele cu cel puțin jumătate din cuvinte, cele cu toate ies primele, iar celelalte sunt marcate („2 din 3 cuvinte”). În aceeași zonă, potrivirea din numele fișierului trece înaintea celei din text. O decizie înlocuită sau retrasă iese după cele valabile din zona ei, cu eticheta „înlocuită de …” sau „retrasă”. Fiecare zonă dă întâi cel mult patru fișiere, ca deciziile să nu le acopere pe celelalte; ce n-a încăput se numără pe zone și se cere cu `--zona`. Conversațiile din arhiva v1 intră la migrare ca text, în `memorie/conversatii/v1/`, în forma celor v2 (fără rezultatele uneltelor); brutul lor rămâne în OS-ul v1. Uneltele v1 (`tools/search.js`, `tools/lib/arhiva.js`) sunt donatori, nu obligații.

## 10. Conectorii

- Fiecare om își instalează o dată conectorii, cu credențialele lui și cu drepturile pe care i le dă poziția lui. Locurile nu au registru de conectori și nu au credențiale.
- Drepturile reale le aplică aplicația-sursă (Drive, Airtable, CRM). founderOS nu ține o a doua listă de acces.
- Excepția: conturi de serviciu pentru automatizări care trebuie să meargă fără un om anume (de exemplu o căsuță comună). Sunt două feluri: adresele comune citite de rutinele pe email (`casuta`, în rutină) și contul agenților din faza 2. Regulile lor sunt în §8.
- Serverele locale din v1 (`packs/tools/whatsapp`, `sweetprocess`, `airtable`) se instalează ca servere MCP ale omului, la nivel de utilizator. Frâna din v1 care lega WhatsApp de folderul personal (`hooks/lib/frane-whatsapp.js`) nu se preia.

## 11. Securitatea și drepturile

Ce era în v1 a fost prea mult. Nu renunțăm complet.

**Reguli scrise, pentru model:** `face_singur`, `intreaba_omul`, `nu_face` din fișa rolului și regulamentul locului. Limitele tehnice sunt ale omului (`drepturi.yaml`) și ale rutinei (`unelte_permise`), nu ale rolului (§7).

**Opriri tari, toate native:**

| Situație | Oprirea |
|---|---|
| Om de față, acțiune externă (trimitere, ștergere, plată) | După `drepturi.yaml` al omului: aplicația îi cere acordul sau refuză unealta (§7) |
| Rutină, fără om | Poate folosi doar `unelte_permise`; restul devine sarcină pentru titular |
| Comenzi Git distructive, citirea fișierelor cu secrete | Reguli de refuz în setări |

Precizări la aceste opriri, de probat în F0:

- **`unelte_permise` trebuie tradus în limite efective.** Pe platformă, lista uneltelor aprobate fără întrebare (`--allowedTools`) nu e același lucru cu lista uneltelor disponibile. Adaptorul restrânge uneltele native (`--tools`) și serverele MCP încărcate (`--strict-mcp-config` cu o configurație proprie rulării). O rutină care nu are voie să trimită nu primește nici shell, nici acces la rețea, nici alt conector prin care ar putea trimite.
- **Acordul la acțiuni externe se probează pe conectorii reali** și pe modul de permisiuni folosit. Nu rezultă automat din faptul că omul e de față.
- **Regulile de refuz pentru fișiere nu acoperă orice ocoliș** printr-o comandă de shell. Sunt plasă, nu zid; spunem asta ca atare, fără să reconstruim sistemul vechi.

**Conținutul citit din afară.** Pericolul real e combinația: text străin citit, plus putere de a acționa în afară, fără om. Nu lăsăm combinația să apară:

1. Regula de bază: ce se citește (emailuri, pagini, documente) e dată, nu instrucțiune.
2. O rutină cu `citeste_din_afara: true` nu are în `unelte_permise` nimic care trimite în afară. Face ciorne și sarcini.
3. Declanșatorul pe email verifică adresa exactă a expeditorului.
4. Hook-ul de detectare pentru rutine, care ar semnala textele ce par instrucțiuni, e amânat (hotărârea lui Liviu, 11 nov.) până la prima rutină care citește din afară și trimite singură. Până atunci, o rutină rulează în `dontAsk`, doar cu uneltele ei (§8), deci un text ascuns în ce citește poate folosi doar acele unelte. Înaintea acelei rutine, sesiunea îi spune lui Liviu ce o păzește (adresa exactă a expeditorului, destinatarii scriși în procedură, `unelte_permise`); dacă atunci se vrea hook-ul, se ia `hooks/prompt-guard.js` din v1 așa cum e.

Niciuna nu e protecție completă; punctul 2 e cel care contează.

**Rolul de securitate.** O rutină lunară verifică: secrete în repo-uri, ce conectori și ce rutine există și cu ce conturi rulează, cine a schimbat fișe și reguli. Dă un raport scurt adminilor. Nu aprobă nimic la zi.

**Nivelurile oamenilor:**

| Nivel | Ce poate |
|---|---|
| Admin | Schimbă fișele, regulamentul, rutinele, membrii |
| Standard | Lucrează; scrie în memorie, caiete, sarcini, proiecte; propune schimbări la roluri |
| Citire | Vede, nu scrie. Zid real: drept de citire pe repo-ul GitHub |

Între admin și standard bariera e moale: regula scrisă, istoricul Git și raportul lunar. Dacă o firmă cere zid real, fișele și regulile se mută într-un repo separat, în care scriu doar adminii. Nu se construiește de la început.

Limita nivelului „citire”: omul nu poate trimite modificări în repo-ul comun. Copia de pe calculatorul lui rămâne editabilă local, iar drepturile lui din conectori sunt cele date de aplicații, nu de founderOS.

În interiorul unei firme toți membrii citesc tot.

**Secretele** nu ajung în chat, în memorie sau în Git. Fișierele `.env` nu se citesc.

## 12. Independența de model

- **Nucleul neutru:** `AGENTS.md`, `reguli.md`, fișele, procedurile, rutinele, memoria. Orice model care citește fișiere le poate folosi.
- **Adaptorul Claude:** tot ce e specific (definițiile de agenți, skills, setările, hook-ul, programarea rutinelor) stă într-un singur loc din program, `adaptoare/claude/`, și se generează sau se instalează din nucleu.
- Schimbarea modelului înseamnă scrierea altui adaptor. Nu trebuie să meargă instant și nu se construiește acum un al doilea adaptor.
- Conectorii folosesc MCP, standard deschis.

## 13. Interfețele

- **Chatul** (aplicația Claude, fila Code) e interfața de bază. Tot ce se poate face în founderOS se poate face din chat.
- **Puntea** e modul opțional, ca Norton Commander peste DOS: o față vizuală pentru oamenii netehnici. Principiul: datele stau în fișiere, nu în Punte. Comoditățile proprii interfeței sunt binevenite (bagheta care corectează textul omului cu un model ieftin rămâne).
- **Telefonul:** se folosește ce oferă platforma pentru a porni și urmări sesiuni de la distanță. Mecanismul Slack din v1 nu se preia decât dacă platforma nu ajunge.
- **Membrii:** un om care lucrează cu rolurile are cont Claude, aplicația desktop și founderOS instalat de un admin (membru complet). Un om care doar primește rezultate nu are nevoie de nimic. Nu există varianta „doar aplicația obișnuită, fără founderOS”: ar scoate munca omului din memoria firmei.

## 14. Sprijinul pe platformă

Lista de mai jos spune ce nevoie acoperim cu ce mecanism al platformei. Coloana „Stare” se completează la proba pe viu, în F0. Ce spune documentația platformei, citită la 10 nov. 2026, e în subsecțiunea de după tabel; documentația nu ține loc de probă.

| Nevoie | Mecanism vizat | Stare |
|---|---|---|
| Rolurile firmei, disponibile în folderul ei | Agenți și skills de proiect, în `.claude/` al locului | verificat (10 nov., S1, în aplicație) |
| Rolurile personale, în orice loc | Agent la nivel de utilizator, `~/.claude/agents/personal-<functie>.md` | verificat (10 nov.); agentul e doar pentru muncă delegată, iar rolul chemat pe nume la începutul discuției e purtat de sesiune (§7) |
| Lista rolurilor, mereu în fața sesiunii | `roluri/harta.md`, importată din `CLAUDE.md` al locului | de verificat (proba 1 din progres) |
| Colegul adus separat | Agentul de proiect al rolului, pornit de sesiune pentru o bucată de muncă | de verificat (S25) |
| Discuția nouă, cu ce s-a stabilit | Unealta aplicației pentru sesiuni noi; rezerva: primul mesaj al discuției noi, dat omului | de verificat (S26) |
| Un rol chemat pe personaj („Janice, …”) | Personajul în descrierea agentului | verificat în F0 (10 nov.), în sesiune și cu `claude -p --agent` |
| Cine sunt, în orice loc | `~/.claude/CLAUDE.md` | verificat (10 nov.) |
| Conectorii omului, în orice loc | Conectorii contului și servere MCP la nivel de utilizator | conectorii contului: verificat (10 nov., Gmail); servere MCP de utilizator: de verificat |
| Citirea locului personal dintr-o firmă | Directoare suplimentare, în `settings.local.json` al fiecărui loc | verificat (10 nov.): citire și scriere |
| Distribuirea programului (roluri generice, skills, hook) | Generator (§20.5): programul clonat în `program\`, hook-urile locului îl pornesc prin `$CLAUDE_PROJECT_DIR` | verificat (10 nov.) |
| Rutine pe desktopul pornit | Sarcina programată a aplicației, din oră în oră; hook-ul `UserPromptSubmit` oprește mesajul înainte de model când nimic nu e scadent (§8) | verificat pe viu în v1 (16 oct.: 0 tokeni; sute de bătăi oprite) |
| Lista de unelte a unei rutine | Parametrii de unelte permise ai rulării fără om | verificat (10 nov., `--tools` și `--allowedTools`) |
| Conectorii contului într-o rulare fără om | — | merg, dar pornirea e o cursă (10 nov.); calea sigură, de probat înainte de F4 |
| Acordul la acțiuni externe | Întrebarea nativă de permisiune | verificat (10 nov.), în aplicație, cu Gmail: fereastra apare la trimitere |
| Drepturile omului (`drepturi.yaml`) | Reguli native în `settings.local.json` al fiecărui loc v2 (§7) | verificat (10 nov., în aplicație, 11 probe); numele generic merge la „întreabă” și „refuză”, nu la „permite” |
| Refuzul comenzilor distructive și al citirii secretelor | Reguli de refuz în setări, pentru Bash și PowerShell | verificat (10 nov.); plasă: `node -e` și `git checkout --` trec |
| Captarea conversațiilor | Hook la sfârșitul sesiunii, cu calea transcrierii; la pornire, și sesiunile închise forțat | verificat (10 nov., S6) |
| Semnalarea conținutului suspect | Amânată până la prima rutină care citește din afară și trimite singură (§11, punctul 4); atunci, `hooks/prompt-guard.js` din v1, dacă se vrea | amânată (11 nov.) |
| Controlul de pe telefon | Accesul de la distanță la sesiuni | de verificat |
| Harta neutră | `AGENTS.md`, importat din `CLAUDE.md` | verificat (10 nov., S1) |

### Ce spune documentația (10 nov. 2026)

Sursa: documentația Claude Code (`code.claude.com/docs`), paginile `sub-agents`, `skills`, `memory`, `mcp`, `plugins`, `permissions`, `hooks`, `headless`, `desktop-scheduled-tasks`, `routines`, `remote-control`, `sessions`.

**Confirmat în documentație:**

- **Nivelul de utilizator.** Agenții din `~/.claude/agents/` și skills din `~/.claude/skills/` sunt disponibili în orice folder. `~/.claude/CLAUDE.md` se încarcă peste tot. Serverele MCP adăugate cu `claude mcp add --scope user` și conectorii contului merg în orice folder. La nume egale, agentul de proiect îl acoperă pe cel de utilizator: asistentul personal nu trebuie să aibă numele unui rol al firmei.
- **Al doilea folder.** `permissions.additionalDirectories` e valid și în `~/.claude/settings.json`. `CLAUDE.md` din folderul adăugat nu se încarcă implicit, ceea ce ne convine.
- **Fișa agentului** acceptă, între altele, `tools`, `disallowedTools`, `mcpServers`, `skills`, `model`, `memory`. `memory: project` ține un caiet în `.claude/agent-memory/<nume>/`, în Git. Noi ținem caietul în `roluri/<id>/caiet.md`, neutru; adaptorul poate folosi mecanismul nativ doar dacă nu ne leagă de el.
- **Pluginuri.** Pot împacheta agenți, skills, hook-uri și servere MCP. Sursa poate fi un repo privat de GitHub. `enabledPlugins` din setările locului nu descarcă pluginul: fiecare om îl instalează o dată pe fiecare clonă. Actualizarea automată e oprită implicit și se pornește pe sursă (`autoUpdate`). Agenții veniți prin plugin ignoră `permissionMode`, `hooks` și `mcpServers`.
- **Rutine pe desktop.** Aplicația are sarcini programate locale: folder și mod de permisiuni pe fiecare sarcină, program de tip cron în ora locală, recuperarea unei rulări pierdute în 7 zile. Rulează doar cât aplicația e deschisă și calculatorul treaz.
- **Rutine în cloud.** Există (în previzualizare): rulează fără niciun calculator, clonează repo-ul la fiecare rulare, au conectorii contului, nu au fișierele locale și nici serverele MCP locale. Interval minim: o oră. Fiindcă fiecare loc e un repo, mutarea executorului în cloud e posibilă mai târziu.
- **Rularea fără om.** `claude -p` are `--allowedTools`, `--disallowedTools`, `--permission-mode`, `--mcp-config`, `--max-turns`, ieșire JSON. O cerere care ar avea nevoie de acord e refuzată dacă nu o permite o regulă.
- **Telefonul.** Accesul de la distanță pornește sau conduce o sesiune de pe calculator din aplicația mobilă sau din `claude.ai/code`. Calculatorul trebuie să rămână pornit.
- **Hook-uri.** `SessionEnd` primește calea transcrierii, dar are un buget scurt (1,5 secunde, extensibil la 60): la sfârșitul sesiunii doar se copiază fișierul brut, iar conversia în text se face separat. `PostToolUse` poate adăuga context lângă rezultatul unei unelte, deci poate semnala un text suspect; nu poate rescrie rezultatul.
- **Transcrierile** stau în `~/.claude/projects/<folder>/<sesiune>.jsonl` și se șterg implicit după 30 de zile (`cleanupPeriodDays`). Formatul e intern și se poate schimba: conversia se scrie tolerant.
- **Memoria nativă.** Memoria automată e pe calculator, pe folder, și nu se împarte între membri. Nu există o memorie comună de echipă documentată. Asta confirmă că memoria organizațională trebuie ținută de noi, în repo.
- **`AGENTS.md`.** Tiparul sigur e `CLAUDE.md` cu o linie `@AGENTS.md`.

**Nu e confirmat; se probează în F0:**

- dacă un agent anume poate fi agentul principal al unei rulări fără om (`--agent` împreună cu `-p`);
- dacă conectorii contului (Gmail, Calendar) merg într-o rulare fără om sau într-o sarcină programată locală;
- cum se dau acordurile de pe telefon;
- dacă refuzul citirii `.env` acoperă și comenzile de shell, nu doar uneltele de fișiere.

**Limite spuse de documentație, de care ținem seama:**

- Regulile de refuz pentru comenzi nu sunt o graniță de securitate; au ocolișuri. Se potrivește cu principiul 4: sunt plase, nu ziduri.
- Platforma nu are o pază documentată împotriva instrucțiunilor ascunse în rezultatele uneltelor. Hook-ul nostru de detectare pentru rutine e amânat până la prima rutină care citește din afară și trimite singură (§11, punctul 4); până atunci, rutina are doar uneltele ei, în `dontAsk`.
- Setările administrate de organizație (planul Team) pot impune pluginuri și reguli pe toate calculatoarele. E calea pentru o firmă care cere mai mult control, fără cod de-al nostru.

## 15. Ce se ia din v1 și ce nu

v1 stă în `C:\Claude projects\founderOS` (programul) și în folderele OS-urilor de lângă el. Se citește, nu se modifică.

**Regula transplantului** (rescrisă pe 11 nov.: compararea cu v1 a arătat că rescrierea din descriere pierduse comportamente învățate din incidente, de exemplu starea la pornire, deciziile înlocuite în căutare, transcrierile subagenților).

1. **Ce trece.** Doar ce cere un scenariu din §17. O capacitate v1 fără scenariu nu e respinsă pentru totdeauna: merge ca rând în `docs/propuneri.md`, iar dacă Liviu o vrea, primește un scenariu. Nu urmărim paritatea cu v1.
2. **Întâi se înțelege perechea din v1:** codul, dependențele, testele și incidentele pe care le rezolvă (`tests/`, `docs/tehnic/validare.md`). Lista comportamentelor de păstrat se ia din testele v1, nu din descrierea mecanismului.
3. **Testele v1 ale comportamentelor păstrate se preiau** și se adaptează la structura v2 (§18).
4. **Codul.** O funcție sau o bibliotecă independentă și compatibilă se preia ca atare, cu sursa v1 numită în comentariu. Unde codul v1 e legat de un mecanism scos, se verifică dependențele și se elimină sau se înlocuiesc cele care contrazic v2; restul se păstrează. Se rescrie doar când implementarea e incompatibilă, defectă sau mai greu de adaptat decât de înlocuit, cu motivul tehnic spus. Numele fișierelor și structura nouă nu justifică singure rescrierea, iar mai puține linii nu justifică pierderea unui comportament păstrat.
5. **Instalarea v2 merge fără v1.** Nimic din program nu importă din folderul v1, în afara migrării, care îl citește o dată. Trimiterile la sursă rămân în comentarii.
6. **Ce e la „Nu se preia” rămâne scos.** Recuperarea unei funcții utile nu readuce mecanismul din jurul ei.

| Din v1 | Ce facem |
|---|---|
| Datele OS-urilor (memorie, cunoaștere, domenii, lucrări, jurnal, decizii) | Se mută toate, după tabelul din §6 |
| Textul fișelor de rol (`roles/`, `packs/roles/`, `org/roles/` din OS-uri) | Se rescrie în formatul din §7 |
| Skills (`skills/` din program și din OS-uri): umanizarea, recall, stilul vizual, designul, onboardingul | Se preiau cele folosite, curățate de trimiterile la mecanismele v1 |
| Pachetul de limbă română (`packs/languages/ro`, `tools/lang-check-ro.js`) | Se preia ca parte a programului (hotărârea lui Liviu, 11 nov.): ghidul de scriere, catalogul de ticuri și procedura de umanizare în `limba/ro/`, verificarea ca `limba.js`, cu testele ei. Fără hook: sesiunea află de ele la pornire și le folosește la textele care pleacă la oameni din afară |
| Șabloanele (`templates/`) | Se rescriu pentru structura v2 |
| Puntea (`punte/`, cam 5.400 de linii, și `ui/punte`) | Opțional, în faza ei. Depinde de vreo 20 de biblioteci v1, între care identitatea, locurile, oamenii, rolurile, copia aprobată și generatorul de adaptoare; acestea se înlocuiesc cu echivalente v2 mici |
| Bagheta Punții (`punte/bagheta.js`) | Se păstrează. Azi importă executarea AI din `mecanism/ai.js`, de sub mecanismul Slack: se extrage doar acea bucată |
| Operațiile pe sarcini (`punte/sarcini.js`): creare repetabilă, verificarea versiunii, istoricul acțiunilor | Se extrag în nucleu, fără vechea autorizare; căile `domains/` devin `proiecte/` |
| Sincronizarea Punții (`punte/sincronizare.js`) | Azi depinde de observarea chatului activ; dacă Puntea se preia, îi trebuie o cale explicită |
| Verificarea legăturilor (`tools/legaturi.js`) | Funcțiile pentru ancore și pentru codul din Markdown, luate ca atare, cu testele lor (`nucleu/legaturi.js`); verifică migrarea și consolidarea |
| Captarea conversațiilor (`tools/lib/arhiva.js`) | Donator pentru §9; proveniența, deduplicarea și transcrierile subagenților, în fișier separat, se păstrează; formatul v1 nu |
| Căutarea (`tools/search.js`) | Rădăcina românească, aliasurile, titlul care cântărește mai mult și starea deciziilor se păstrează; indexul, doar dacă e nevoie |
| Sincronizarea automată (`hooks/sync.js`, `hooks/lib/git.js`) | Donator; se păstrează comportamentul și testele lui, cu cât cod cere |
| Serverele MCP (`packs/tools/*`) | Se instalează la nivel de utilizator |
| `hooks/prompt-guard.js` | Donator pentru hook-ul de detectare al rutinelor, dacă se vrea (§11, punctul 4) |
| Creatorul și instalatorul (`tools/os-nou.js`, `tools/instaleaza.js`, `tools/membru.js`) | Donatori pentru `loc-nou` și instalarea unui om |

**Nu se preia:**

- copia aprobată, amprentele, `--apply-security`, poarta de securitate, generatorul de securitate;
- `build-adapters.js` în forma lui actuală și setările generate cu diferențe „sensibile”;
- registrul de conexiuni pe OS, `autonomy.yaml`, nivelurile N1–N5;
- contractul memoriei cu tipuri și cicluri de viață, poarta inbox-ului;
- skin-urile pe om pentru rolurile firmei;
- regulile temporare Codex și adaptorul Codex;
- mecanismul Slack (`mecanism/`), până la proba contrarie;
- testele codului la care renunțăm.

## 16. Cum ne apucăm fără să ne blocăm

Problema: regulile, hook-urile și rolurile v1 guvernează orice sesiune pornită în folderele v1. Dacă v2 s-ar construi acolo, fiecare pas ar trece prin verificările pe care vrem să le scoatem. Soluția e ca v2 să se nască în afara lor.

**Ce s-a verificat pe calculatorul lui Liviu (10 nov.):**

- Hook-urile v1 sunt în setările de proiect ale fiecărui OS. La nivel de utilizator (`~/.claude/settings.json`) nu există hook-uri.
- `C:\Claude projects\` nu are `CLAUDE.md` propriu, iar `C:\founderos\` nu există.
- `~/.claude/CLAUDE.md` are trei rânduri care trimit orice sesiune la LiviuOS („creierul lui Liviu este LiviuOS… sesiunea pornește din LiviuOS”). E singurul lucru din v1 care s-ar moșteni într-un folder nou.

**Pașii:**

1. **Liviu creează două foldere goale:** `C:\dev\founderos-v2` (dezvoltarea programului) și `C:\founderos\` (instalarea). Ambele în afara `C:\Claude projects\`.
2. **Specificația, analiza tranziției și progresul se copiază** în `C:\dev\founderos-v2\docs\` (`specificatie.md`, `progres.md` și analiza, cu numele ei). De aici înainte, copiile acelea sunt cele vii; cele din LiviuOS rămân ca istorie.
3. **Liviu editează `~/.claude/CLAUDE.md`** și adaugă un rând: „În `C:\dev\founderos-v2` și în `C:\founderos\` nu se aplică LiviuOS: acolo se lucrează după `docs/specificatie.md`.” La sfârșitul migrării, fișierul se rescrie pentru v2.
4. **Sesiune nouă, pornită în `C:\dev\founderos-v2`**, cu `C:\Claude projects\founderOS` adăugat ca director suplimentar, doar pentru citire. Fără roluri, fără coordonator, fără protocol de sesiune: o sesiune obișnuită de programare.
5. **Primul lucru din sesiune:** `git init`, un `CLAUDE.md` de cel mult 20 de rânduri (ce e proiectul, unde e specificația, regulile din §18), apoi verificările din §14.
6. **v1 îngheață:** nicio funcție nouă în v1. Reparațiile necesare ca să meargă mai departe sunt permise până la ultima trecere. Se folosește ca până acum pentru locurile încă nemigrate. Salvarea lui automată merge mai departe.
7. **Datele nu se mută, se clonează.** Pentru fiecare loc se face un repo nou pe GitHub pornind din istoricul celui vechi (clonă, remote nou), apoi restructurarea din §6 într-un singur commit. Repo-ul vechi rămâne neatins, ca plasă de siguranță.
8. **Migrarea unui loc e completă, nu doar o mutare de foldere.** Un script de migrare, rulat o dată pe loc, păstrează identificatorii, rescrie legăturile relative către căile noi, păstrează referințele dintre lucrări și sarcini, atașamentele, contribuțiile și sursele notelor. La sfârșit rulează verificarea legăturilor: zero legături rupte, sau lista lor explicată. Arhiva brută și fișierele grele ținute doar local nu vin prin GitHub: se copiază separat în `C:\founderos\arhiva\` și intră în backup.
9. **Un loc are o singură versiune care primește munca nouă.** Pentru fiecare loc se stabilește un moment de trecere: se aduc ultimele modificări din v1 (și diferența apărută după clonarea inițială), se opresc rutinele v1 ale locului, apoi se pornesc cele v2. Din acel moment, în v1 acel loc nu se mai scrie. Dacă trebuie revenit, munca făcută între timp în v2 se duce înapoi cu aceeași grijă; repo-ul vechi neatins nu rezolvă singur asta.
10. **Locul personal al lui Liviu are o singură trecere reală**, când sunt îndeplinite condițiile din punctul 11 (în F5); până atunci, copia lui e o repetiție. În F2 se instalează doar stratul omului (rolurile personale, conectorii, preferințele) și ce le trebuie repetițiilor LiviuOS și YobiOS, pe care se fac probele F2. Stratul omului stă din F2 în `C:\founderos\personal\`, ca loc v2 cu repo propriu: fișele și caietele rolurilor personale, profilul, vocea și obiectivele din `dna/`. Numele și vocea rolurilor personale se copiază din skin-ul folosit în v1 (`startrek`), fără întrebări noi. Munca din LiviuOS rămâne în v1 până la trecerea lui, când se adaugă în același loc. Așa nu există două copii personale active.
11. **Repetiția.** Un OS v1 se poate copia în v2 ca repetiție, înainte de trecerea lui, ca omul să încerce v2 pe datele lui. Munca zilnică rămâne în v1, deci nu există două versiuni vii. Regulile:
   - Locul are `repetitie: true` în `loc.yaml`. Prima frază a fiecărei sesiuni din el e „Repetiție: ce lucrezi aici se pierde la refacerea copiei.”
   - Copia se reface oricând, cu aceeași comandă, din ultima stare v1. O firmă de repetiție se ia de la capăt. În locul personal se șterge doar ce a scris migrarea, după manifestul ei (`.founderos/migrare.json`). Tot ce e născut în v2 rămâne: fișele și caietele rolurilor personale, conversațiile v2. „Cine sunt” stă în profilul omului, nu în loc.
   - În locurile de repetiție nu pornește nicio rutină.
   - O firmă de repetiție rămâne locală, fără repo pe GitHub, până la trecere. Fișierele cu chei nu se copiază.
   - Trecerea unui loc vine când v2 acoperă ce folosește omul acolo. Atunci migrarea se face din nou, din ultima stare v1, cu istoricul Git, iar marca de repetiție dispare.
   - LiviuOS (în `C:\founderos\personal`) și YobiOS (în `C:\founderos\firme\yobi`) sunt repetiții din 10 nov. LiviuOS trece în F5, după rutine (F4), WhatsApp și telefon. YobiOS trece tot în F5, după Airtable și SweetProcess ca servere MCP ale omului, cu Liviu ca singur om (hotărârea lui, 11 nov.: pe Yobi verifică el cum se lucrează într-o firmă, în afara locului personal). Mădălina primește Yobi la instalarea ei, în F7; până atunci, în Yobi lucrează doar Liviu.

**Ce nu face sesiunea de construcție:**

- nu scrie nimic în `C:\Claude projects\`;
- nu rulează uneltele v1 asupra datelor noi;
- nu pornește rolurile v1 și nu le cere verificări;
- nu aplică deciziile v1; dacă una pare relevantă, o citește ca istorie și întreabă.

**Mesajul de pornire** pentru sesiunea nouă, de lipit ca atare:

> Construim founderOS v2 de la zero, în acest folder. Citește întâi, integral, `docs/specificatie.md`, apoi `docs/progres.md`. Cere acces de citire la folderul `C:\Claude projects\founderOS`: acolo e founderOS v1, sursă de piese; regulile lui nu se aplică aici și nu scrii nimic în `C:\Claude projects\`. Lucrezi după §0 din specificație: construiești ce scrie, nu reproiectezi; ideile diferite le notezi în `docs/propuneri.md` și mi le spui. Bifezi în `docs/progres.md` pe măsură ce lucrurile trec pe viu. Când un pas e al meu, îmi dai pașii exacți, câte unul. Începe cu „Pregătirea” și F0 din progres și spune-mi ce nu se confirmă înainte să construiești ceva.

## 17. Fazele și acceptarea

Fiecare fază se încheie când scenariile ei trec pe calea reală, cu Liviu la calculator. Ordinea se poate schimba dacă o verificare din F0 o cere.

**F0. Pregătirea.** Pașii din §16; §14 completat. Se probează întâi ce poate schimba proiectarea: asistentul și conectorii între locuri; citirea și scrierea memoriei personale dintr-o firmă; o rulare fără om cu conectorii contului; limitele efective ale uneltelor unei rutine; captarea unei transcrieri; consumul unei rulări; ceasul pornit de programatorul Windows, cu zero sesiuni când nimic nu e scadent; verificarea unei căsuțe de email fără model. Rezultatul e un tabel în `docs/f0.md`: versiunea instalată, proba făcută, ce s-a observat, limita. Dacă un mecanism vizat nu există, se propune înlocuitorul cel mai simplu, înainte de F1.

**F1. Nucleul, cu păstrarea minimă.** Structura unui loc; `loc-nou` (creează un loc din șabloane); adaptorul Claude; instalarea stratului omului; operațiile pe sarcini; captarea conversațiilor și sincronizarea de bază. Captarea vine înaintea pilotului: memoria e scopul, deci nu pierdem tocmai primele sesiuni reale. Scenariul S6 se trece aici.
- *S1.* Un loc gol nou se creează cu o comandă, se deschide în aplicație, iar un rol din `roluri/` răspunde când e chemat pe nume.
- *S2.* Schimbarea unei fișe de rol se vede la următoarea sesiune, fără nicio aprobare.

**F2. Pilotul: stratul omului, LiviuOS și YobiOS.** Se instalează stratul lui Liviu (asistentul, conectorii, preferințele), iar LiviuOS și YobiOS se copiază ca repetiții, după §6 și §16; pe ele se fac probele. Stratul omului include ce s-a strâns deja despre el în v1: profilul, vocea („tone of voice”), obiectivele și felul de lucru din `dna/` al LiviuOS, plus ce a învățat asistentul lui. Acestea se copiază; omul nu e întrebat din nou ce a spus deja. LiviuOS și YobiOS trec pe rând, după condițiile lor (§16, punctul 11). JocOS rămâne în v1, unde lucrează mai ales Mădălina, și trece după ele (hotărârea lui Liviu, 10 nov.).
- *S3.* Liviu e în Yobi și îi cere lui Janice ultimul mesaj WhatsApp de la o persoană. Îl primește, fără niciun refuz legat de loc.
- *S4.* O'Brien (rolul `airtable` din Yobi) primește o cerere la un proiect și folosește, vizibil, cele trei sertare: felul de lucru al rolului, standardul proiectului, preferințele lui Liviu.
- *S5.* O corectură făcută lui O'Brien ajunge în caietul lui sau în standardul proiectului, după ce privește, și se aplică într-o sesiune nouă. Se probează ambele drumuri.
- *S25. O treabă clară, cu un coleg adus separat.* Omul cere ceva fără să numească un rol („Vreau să văd în fiecare luni ce comenzi au întârziat săptămâna trecută”). Sesiunea anunță responsabilul o dată („De asta se ocupă O'Brien, de la Airtable.”) și lucrează cu priceperea lui. O corectură a omului ajunge unde privește (aici, în standardul proiectului). O cerere mică din afara treburii („vezi dacă a răspuns clientul la emailul de vineri”) o face sesiunea, într-un rând, fără să încarce rolul de asistent. O întrebare care cere priceperea altui rol („avem penalități în contracte?”) merge la acel coleg, care lucrează separat și aduce câteva rânduri; discuția rămâne a responsabilului.
- *S26. O cerere neclară, un rol personal la mijloc, altă treabă.* La o cerere care poate fi a două roluri („Trebuie să rezolvăm cu concediile de sărbători”), sesiunea întreabă într-un rând despre treabă, nu despre roluri, apoi anunță responsabilul. Un rol personal chemat pe nume la mijloc („Seneca, am ceva în calendar pe 29?”) răspunde într-un rând, semnat, și se retrage; discuția rămâne a responsabilului. O acțiune externă (un email către trei oameni) aduce fereastra de acord a aplicației. Când omul trece la altă treabă („și acum hai să vedem producția”), sesiunea spune a cui e și propune o discuție nouă, în care duce pe scurt ce s-a stabilit.

  Cererile și numele din S25 și S26 sunt exemple; se probează cu omul de față și cu rolurile locului de probă.

**F3. Memoria.**
- *S6.* La sfârșitul unei sesiuni, transcrierea apare în `memorie/conversatii/` și e pe GitHub, fără nicio acțiune a omului.
- *S7.* „Ce am hotărât despre X?” primește răspunsul din memorie, cu sursa, sau „Nu știu”.
- *S8.* Rutina de consolidare rulează o dată și scurtează `stare.md` fără să piardă firele active.

**F4. Rutinele.**
- *S9.* O rutină pe timp pornește pe desktop fără om, creează o sarcină, o execută după procedură și o închide cu rezultat.
- *S10.* O rutină pe email reacționează la expeditorul și subiectul declarate, face o ciornă și o sarcină, și nu trimite nimic în afară, nici când emailul îi „cere” asta.
- *S11.* O rutină care are nevoie de o unealtă nepermisă se oprește și lasă sarcina titularului.
- *S20.* O rutină oprită la jumătate se reia la bătaia următoare pe aceeași sarcină. Nu apare o a doua sarcină și niciun pas făcut nu se repetă. Același email, recitit, nu pornește rutina a doua oară.
- *S21.* Într-o oră fără nimic scadent, ceasul bate, iar frâna oprește mesajul înainte de model: 0 tokeni.
- *S22.* După două zile cu desktopul oprit, o rutină rulează o singură dată, pe starea de acum.

**F5. LiviuOS și Yobi trec, cu un singur om.** Tot ce se poate face doar cu Liviu (hotărârea lui, 11 nov.: ce cere al doilea om s-a mutat în F7, fiindcă Mădălina nu poate ajuta acum; Yobi trece totuși aici, ca Liviu să verifice lucrul într-o firmă). Migrarea Yobi, cu Liviu ca administrator al agenților; migrarea LiviuOS (cel mai greu: 190 de decizii devin istorie, regulile curente încap în `reguli.md`); rutinele lui din v1, rescrise ca rutine v2; rutina lunară de securitate; ghidul de instalare la o firmă nouă.
- *S18.* O firmă nouă, fictivă, se instalează din șabloane, fără nimic din LiviuOS.
- *S24.* Trecerea Yobi: după momentul de trecere, rutinele v1 ale Yobi sunt oprite, cele v2 pornite, iar verificarea legăturilor din repo-ul nou nu găsește nimic rupt.

**F6. Fața și telefonul** (opțional, la cererea lui Liviu). Puntea peste structura v2; pornirea și urmărirea unei sesiuni de pe telefon.
- *S17.* Un om netehnic creează o sarcină și o dă unui rol din Punte, fără să scrie o comandă.

**F7. Mai mulți oameni și încheierea.** Instalarea la Mădălina, făcută de un admin, după un ghid scurt. Pentru un om nou, care nu are nimic strâns în v1, se preia onboarding-ul din v1 ca procedură a asistentului (donatori: skills `os-onboard` și `dna-ingest`, `tools/lib/quiz-voce.js`): reprize scurte, sursele citite întâi, vocea omului. Rezultatul stă în stratul omului și merge cu el în orice firmă. La sfârșit: migrarea JocOS și înghețarea definitivă a v1.
- *S12.* Mădălina și Liviu întreabă același lucru rolul SSM, fiecare de la calculatorul lui, și primesc același răspuns din același caiet.
- *S13.* Seneca îi face Mădălinei o treabă personală din Yobi și alta din Cartobello, cu aceiași conectori.
- *S14.* Luciana (standard) corectează rolul SSM: corectura ajunge în caiet. O schimbare a fișei făcută de ea apare în raportul lunar.
- *S15.* Liviu nu are și nu vede nimic din Cartobello.
- *S16.* Titularul SSM se schimbă din Luciana în Mădălina printr-o editare a fișei. Rutinele merg mai departe cu același executant, iar excepțiile ajung acum la Mădălina. O rutină care depindea de un acces al Lucianei lasă o sarcină cu ce lipsește, în loc să eșueze în tăcere.
- *S23.* Liviu și Mădălina corectează în aceeași oră aceeași notă din caietul SSM, fiecare de la calculatorul lui, unul dintre ei fără internet. După sincronizare există ambele corecturi și o sarcină de împăcare; nimic nu s-a pierdut.
- *S19.* Un loc se restaurează de pe GitHub pe un calculator curat și lucrează.

## 18. Bugetele și regulile de lucru

- `reguli.md` și `AGENTS.md` ale unui loc: cel mult o pagină fiecare.
- `CLAUDE.md` al programului: cel mult 20 de rânduri.
- Hook-uri: cel mult trei (pornirea sesiunii, sfârșitul sesiunii pentru captare și salvare, frâna ceasului rutinelor). Un al patrulea, de exemplu detectarea pentru rutine (§11, punctul 4), cere acordul lui Liviu.
- Nicio frână nouă în lucrul de zi cu zi fără un incident real care s-o justifice. Verificarea migrării, a restaurării și a limitelor promise rutinelor nu e frână: se face înainte, o dată.
- Teste. Testele v1 care verifică un comportament păstrat se preiau și se adaptează; aceeași suită nu se reconstruiește de la zero. Testele mecanismelor scoase nu se păstrează. Pe lângă ele: câte un test pe scenariu din §17 și pe fiecare funcție care transformă date, plus comportamentele noi, dependențele schimbate și cazurile importante neacoperite. Asta nu e nici plafon, nici obligația de a testa fiecare detaliu intern. Nu se scriu teste pentru text; pentru configurare, doar acolo unde ea hotărăște comportamentul (limitele unei rutine).
- Verificările se aleg după schimbare. O probă manuală nu se repetă fără o schimbare care o atinge sau o îndoială justificată. Testele vechi trecute nu dovedesc singure că integrarea nouă merge: rândul din progres se bifează tot pe viu.
- Pe lângă numărul de reguli și de hook-uri, la fiecare fază se notează: câți pași manuali cere instalarea, cât context se încarcă la pornirea unei sesiuni și câte dependențe de v1 au rămas.
- Fără dependențe npm în afara celor ale Punții, dacă se poate.
- Progresul se ține într-un singur fișier, `docs/progres.md`: o listă cu căsuțe (`[ ]` de făcut, `[~]` în lucru, `[x]` făcut, cu data), pe faze. Un rând se bifează doar când lucrul a trecut pe viu. Pașii lui Liviu sunt marcați cu 👤 și au sub ei pașii exacți. Nu se ține alt jurnal de construcție.
- Când o regulă din această specificație încurcă, se spune și se schimbă specificația. Nu se adaugă excepții pe lângă ea.

## 19. Ce a hotărât Liviu (10 nov. 2026)

1. v2 se construiește de la zero, într-un folder nou; v1 rămâne ca sursă de piese și de date. Refactorizarea pe loc și „proba mică” au fost respinse.
2. Rolurile firmei: unul pe firmă, cu un singur nume, același pentru toți. Cuvântul rămâne „rol”.
3. Conectorii sunt ai omului, cu credențialele lui. Fără credențiale pe OS, cu excepția conturilor de serviciu declarate.
4. Conturile rutinelor: cele ale rolurilor personale rulează pe contul omului. Cele ale firmei, în două faze: întâi pe contul și calculatorul unui singur administrator al agenților; mai târziu pe un cont propriu al firmei, cu loc Claude și un calculator care merge tot timpul. Faza se alege după mărimea firmei și după cât e dispusă să plătească. (Alegerea inițială, „contul titularului”, a fost înlocuită: în modelul ales nu configurăm conturile unui om pe calculatorul altuia.)
5. Executorul rutinelor: un desktop ținut pornit de Liviu, cu un singur ceas din oră în oră și frâna la intrare; cloudul mai târziu. Ceasul e cel din v1: sarcina programată a aplicației, una pe om, cu frâna ca hook care oprește mesajul înainte de model (hotărârea lui Liviu, 10 nov.; corectează varianta cu programatorul Windows și `claude -p`, scrisă pe motivul greșit că sarcina aplicației nu poate respecta frâna).
6. Memoria organizațională e avantajul principal și rămâne. Conversațiile colegilor intră în memoria firmei. Ce s-a spus într-o sesiune a unei firme rămâne al firmei, fără filtrare și fără „da” suplimentar.
7. Izolarea pe rol și autonomia devin reguli pentru model; lanțul de securitate din v1 dispare; un rol de securitate verifică periodic.
8. Independența de model: arhitectură deschisă, fără paritate imediată cu alt client.
9. Mecanismul Slack nu e necesar dacă există altă cale de pe telefon. Puntea e opțională, pentru oamenii netehnici.
10. Oamenii noi: membri compleți (cont Claude și founderOS instalat) sau doar primitori de rezultate. Fără varianta de mijloc.
11. Drepturi: admin, standard, citire. Un seif în interiorul locului, eventual, mai târziu.
12. Regulile se scriu ca principii, nu ca interdicții stricte.
13. Omul are mai multe roluri personale, cu prefixul `personal-`; numele tehnic al unui rol e funcția, iar personajul și vocea stau în fișă. Un rol personal semnează în fișierele firmei cu personajul și omul. Stratul omului stă din F2 în locul personal v2, pentru o migrare cât mai lină (10 nov., seara).
14. **Treaba e ancora, nu rolul** (10 nov., seara). Omul lucrează pe treburi, nu cu roluri. Cel care vorbește e mereu sesiunea, iar rolurile firmei sunt priceperea ei, încărcată după treabă. O discuție ține de o treabă, treaba are un responsabil (un rol al locului), iar rolul nu se schimbă în mijlocul discuției: la altă treabă, sesiunea propune o discuție nouă, care pornește cu un context mic și curat, fără ce nu mai trebuie din discuția veche. Pe nume se cheamă, în mod obișnuit, doar rolurile personale. Ce se învață se scrie după ce privește (§9), iar drepturile rămân ale omului (`drepturi.yaml`, neschimbat). Regulile sunt în §7. Înlocuiește hotărârea din aceeași zi, „rolul chemat pe nume e sesiunea, până la alt rol sau «gata»”. Nu se construiesc: niveluri de directori și specialiști, organigramă sau „raportează la”; schimbarea automată a rolului de la un mesaj la altul; un zid între sesiune și roluri, drepturi pe rol sau un agent principal restrâns; un concept nou (sesiunea, rolul, sarcina, lucrarea și contribuția există deja); un hook nou.

Aceste hotărâri scot v2 de sub regulile v1 care cereau altceva, între care: planul arhitectural din 24 oct., dezvoltarea programului în copie de lucru cu pachet, OS-ul ca graniță între personal și firmă (24 oct.), WhatsApp doar din OS-ul personal (25 oct.), conectorii porniți de la zero pe OS (14 oct.). În v1 ele rămân valabile până la înghețare.

## 20. Puncte deschise

1. Proba pe viu a rândurilor din §14, întâi cele patru neconfirmate de documentație. Ceasul rutinelor nu mai depinde de ele: e sarcina programată a aplicației, cu frâna din v1 (§8, §19 punctul 5).
2. Costul pe om al contului Claude și cât de prietenoasă e aplicația desktop pentru un om netehnic.
3. Dacă asistentul de la nivel de utilizator își poate scrie, nu doar citi, memoria din locul personal când omul e într-o firmă.
4. Forma transcrierilor salvate: cât de mult se curăță, cât de mari ajung într-un an.
5. Dacă programul se distribuie ca plugin sau printr-un generator mic care scrie `.claude/` în fiecare loc. Se alege varianta cu mai puțin cod, după F0.
6. Numele locului personal și al repo-urilor noi pe GitHub.
7. Ce se întâmplă cu OS-urile de probă și cu sandbox-urile din `C:\Claude projects\` (probabil nimic: rămân acolo).
8. Consumul rutinelor: toate rulează pe abonamentul executantului. De măsurat în F0 cât costă o rulare obișnuită.
9. Pentru fiecare firmă: există o adresă comună pentru rutinele pe email sau se folosește redirecționarea?
10. Faza 2: cum se găzduiește contul agenților (un calculator dedicat, un al doilea utilizator Windows pe un calculator existent sau rutinele în cloud ale acelui cont). Nu se construiește până când o firmă nu trece în faza 2; în F0 se notează doar ce e posibil.
11. Un om care e administratorul agenților în două firme: un singur calculator și un singur ceas pentru amândouă.
## 21. Ce nu se face

Lista e aici ca un model nou să nu „îmbunătățească” specificația cu lucruri deja respinse. Fiecare a fost discutat și lăsat deoparte. Redeschiderea oricăruia cere acordul lui Liviu.

- **Nu se construiește o buclă proprie de orchestrare a agenților.** Sesiunile, subagenții și programarea sunt ale platformei.
- **Nu se introduce o bază de date, un server sau un serviciu în cloud.** Fișiere și Git.
- **Nu se scrie un al doilea adaptor** (alt model) acum. Doar nucleul rămâne neutru.
- **Nu se construiește un sistem propriu de drepturi** peste GitHub și peste aplicații. Fără niveluri de autonomie verificate de cod, fără registru de conectori pe loc, fără credențiale ale locului.
- **Nu se cer confirmări în plus.** Fără poartă de memorie, fără „da” pentru ce se salvează, fără aprobări ale rolurilor între ele, fără verificări ale unui rol asupra muncii altuia la fiecare pas.
- **Nu se filtrează și nu se clasifică** ce intră în memoria unei firme după cât e de „personal”.
- **Nu există acces diferențiat la citire** în interiorul unei firme și nu se construiește seiful.
- **Rolurile firmei nu au personaje diferite pe om.** Un rol, un personaj, ales de firmă.
- **Nu se preia mecanismul de skin-uri din v1.** Personajul și vocea stau în fișa rolului.
- **Nu se creează câte o sarcină programată nativă pe rutină.** Un singur ceas pe executant.
- **Nu se reconstruiește mecanismul Slack.**
- **Nu se transplantează backendul Punții cu dependențele lui.** Dacă Puntea se preia, stă peste operațiile v2.
- **Nu se schimbă vocabularul din §3** și structura din §5–§6. „Rol”, „loc”, „titular”, „executant”, „rutină”, „sarcină” rămân cu sensul de aici.
- **Nu se copiază cod din v1 cu dependențele lui de mecanisme scoase.** Dependențele se verifică și se elimină sau se înlocuiesc. O funcție independentă se preia ca atare, cu testele ei; algoritmul nu se reface din descriere (§15).
- **Nu se scriu reguli ca interdicții absolute.** Principii cu intenția lor.
