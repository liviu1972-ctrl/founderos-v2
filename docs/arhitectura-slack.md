---
id: founderos-v2-arhitectura-slack
date: 2026-11-21
status: hotarat
scope: os/founderos
---

# Pachetul Slack: agenții pe telefon, ca niște contacte

Cererea lui Liviu (21 nov.): un loc din care omul lucrează cu agenții de pe telefon. Întâi cu agenții lui personali, apoi, în organizații, cu agenții organizației, arătați ca niște utilizatori, lângă oameni. Prima formă a documentului a scris-o sesiunea de execuție. Liviu a cerut a doua verificare și a hotărât, pe rând: Slack intră ca **pachet opțional**; totul merge pe **abonamentul Claude Team**, niciodată pe o cheie de API; în Slack-ul unei organizații **fiecare om lucrează pe calculatorul și pe contul lui**, ca în chat. Documentul e rescris de arhitectul principal în această formă; variantele dinainte rămân în istoricul Git.

**Liviu a confirmat alegerile de la punctul 20 (21 nov., seara; specificația, §19, 73). Construcția începe după ce arhitectura intră în specificație.** Macheta mesajelor: `lucru/machete/k-slack.html`.

## 1. Pe scurt

1. **Calea de bază de pe telefon rămâne a platformei** (§13): aplicația Claude de pe telefon, legată de desktopul pornit. Cine vrea doar să-i scrie asistentei și să-și dea acordul de pe telefon nu are nevoie de Slack.
2. **Pachetul Slack e opțional** și aduce ce platforma nu are: agenții ca niște contacte, carduri cu butoane, mesaje venite singure când e ceva de făcut și un loc comun pentru oamenii și agenții unei organizații. Nu e parte a programului și nu e pas al vreunui nivel. Spațiul personal se poate pune de la nivelul 1; spațiul unei organizații, de la nivelul 2.
3. **Slack e chatul, pe telefon, cu fețe de agenți.** O discuție din Slack e o sesiune a omului, pe calculatorul lui, pe contul lui, cu conectorii și drepturile lui, exact ca una din chat. Nu apare un fel nou de lucru.
4. **Fiecare om are ușa lui.** Ușa e un proces care ascultă Slack pe calculatorul omului și pornește discuțiile lui. E piesa nouă a unui pachet de conector propriu, `slack`.
5. **În spațiul personal:** omul și agenții lui personali, fiecare cu aplicația lui Slack.
6. **În spațiul unei organizații:** oamenii ei, fiecare cu ușa lui (o aplicație Slack pe om). Agentul unui rol e unul singur pentru toți și apare pe mesaj cu numele și poza lui; răspunsul îl dă calculatorul celui care a întrebat, din abonamentul lui.
7. **Gazda organizației (§8) rămâne doar pentru ce rulează singur.** În Slack nu răspunde nimănui.
8. **Asistentul personal nu intră în Slack-ul organizației** (punctul 8).
9. **Programul nu primește o buclă proprie de agenți, o bază de date sau un server** (§21). Un fir e o sesiune Claude obișnuită, reluată.

## 2. Calea de bază și ce aduce pachetul

| Nevoia | Calea platformei (de bază) | Pachetul Slack (opțional) |
|---|---|---|
| Îi scriu asistentei de pe telefon | Da, într-o discuție lăsată deschisă la desktop; o discuție nouă nu pornește de pe telefon | Da: conversația cu agentul, ca un contact; fiecare mesaj nou e o discuție nouă |
| Îmi dau acordul de pe telefon | Da | Da: card cu butoane |
| Agenți cu nume și poză | Nu: doar sesiuni | Da |
| Mesaje venite singure (un răspuns pregătit, un task blocat) | Nu | Da |
| Colegi și agenți în același loc | Nu | Da |
| Ce se instalează | Nimic de-al nostru | Slack, câte o aplicație Slack, pachetul |
| Calculatorul pornit | Da | Da |

Calea platformei merge: Liviu o folosește zi de zi (21 nov.: mesajul, urmărirea unei discuții și acordul, din aplicația Claude de pe telefon, cu desktopul pornit). O discuție nouă nu a pornit de pe telefon (încercat de Liviu); hotărârea lui: ajunge o discuție lăsată deschisă la desktop. De ținut minte la un client: pe planul Team, accesul de la distanță e oprit implicit și îl pornește proprietarul organizației.

## 3. De ce un program care ascultă (documentația, 21 nov. 2026, citită de două ori)

- **Claude în Slack („Claude Tag”)** rulează în cloud, fără calculator, și e pe planul Team. Nu acoperă nevoia din trei motive: are un singur bot, „Claude”, fără redenumire, deci fără Janice sau agenții organizației; lucrează în modul automat, fără acordul omului la o acțiune obișnuită; rulează într-un spațiu din cloud, fără programul, fișierele locului și conectorii proprii de pe calculator (WhatsApp, Instagram).
- **Accesul de la distanță la sesiuni** e calea de bază de la punctul 2.
- **Sarcinile programate din cloud** pornesc după ceas, la o cerere de program sau la un eveniment GitHub; nu dintr-un mesaj Slack.
- **Canalele Claude Code** (Telegram, Discord, iMessage) sunt în probă; Slack nu e printre ele, iar un canal scris de noi nu merge în `claude -p`.
- **Un server al nostru în cloud** ar ține cheile și datele clienților la Liviu. §21 l-a scos.

Ce ar schimba răspunsul: Claude Tag cu agenți cu nume, cu acordul omului și cu acces la conectorii de pe calculator. Atunci s-ar muta doar ușa.

## 4. Imaginea întreagă

Exemplul lui Liviu: un Claude Team cu patru conturi, patru oameni, o organizație la care lucrează toți.

```
 SPAȚIUL PERSONAL al lui Liviu             SPAȚIUL ORGANIZAȚIEI (un singur Slack al ei)
 ─ Liviu                                   ─ Liviu, Mădălina, Luciana, al patrulea om
 ─ Janice (asistenta)   ─┐                 ─ ușa lui Liviu     ─► calculatorul lui Liviu, contul lui
 ─ Deanna Troi (coach)  ─┤                 ─ ușa Mădălinei     ─► calculatorul Mădălinei, contul ei
                         │                 ─ ușa Lucianei      ─► calculatorul Lucianei, contul ei
        calculatorul lui Liviu,            ─ ușa celui de-al patrulea ─► calculatorul lui, contul lui
        contul lui
                                           Agenții organizației (O'Brien, SSM, …) apar pe mesaj,
                                           cu numele și poza lor, oricare ușă ar răspunde.
                                           Toate calculatoarele au repo-ul organizației.
```

| Cine scrie în Slack-ul organizației | Ce calculator răspunde | Din ce abonament |
|---|---|---|
| Liviu | al lui Liviu | al lui Liviu |
| Mădălina | al Mădălinei | al Mădălinei |
| Luciana | al Lucianei | al Lucianei |

- Pe un calculator rulează **o singură ușă**, a omului de acolo. Ea ascultă toate aplicațiile lui: pe cele ale agenților personali, în spațiul lui, și câte una în fiecare organizație în care lucrează.
- **De ce o aplicație pe om, nu una pe organizație:** Slack dă fiecare mesaj al unei aplicații unui singur calculator. Cu o singură aplicație, toate cererile ar ajunge pe un calculator și pe un cont, iar colegii i-ar consuma limita abonamentului.
- O aplicație are **un singur calculator**: cel ales de om (calculatorul ceasului lui). Pe alt calculator al lui, ușa nu se leagă și spune de ce.
- Liviu e în mai multe spații: al lui și al fiecărei organizații. Aplicația Slack de pe telefon le arată pe toate; trecerea e o apăsare.

## 5. Pachetul: ce are și ce intră în program

**Pachetul `slack`** se face în locul pachetelor, după rețeta `conector-nou`, și se instalează la fiecare om, cu `conector.js instaleaza slack`. E un conector propriu, al omului (`al: om`, §10), cu tot ce cere `pachet.js verifica`: doar ce are Node, teste pe un Slack simulat, cheia-capcană.

- **Cheile** (cheia botului și cheia aplicației, câte două pe aplicație) stau în `personal\.env` al omului, numite la `chei`. Le scrie omul. Lansatorul programului le dă doar ușii și serverului.
- **Ușa** (`server/usa.js`, declarată cu `usa:` în `pachet.yaml`) ține conexiunea cu Slack (modul Socket, cu WebSocket-ul lui Node), primește mesajele și apăsările omului ei, pornește și reia sesiuni, pune răspunsurile și cardurile. Pornește la logarea în Windows, fără fereastră. E singura adăugire la formatul pachetului de conector. WhatsApp are deja un proces care stă pornit (componenta); ușa e pasul următor, nu un al patrulea fel de pachet.
- **Serverul MCP** al pachetului are puține unelte: cea prin care o sesiune cere acordul omului la distanță (punctul 10) și una prin care un agent îi scrie omului lui.
- **Legăturile** omului (ce aplicație, în ce spațiu, pentru ce loc sau agent personal) stau în locul lui personal, fără chei. Într-o organizație, `membri.yaml` ține la fiecare om id-ul lui Slack și dacă are ușă.
- **Starea** (firele și sesiunile lor, cursoarele, cardurile deschise) stă în `%USERPROFILE%\.founderos\v2\slack`, în fișiere JSON, în afara Git. Fără bază de date.

**În program intră doar ce nu ține de Slack**, două piese:

1. **Discuția de la distanță**: pornirea și reluarea unei sesiuni a omului din afara chatului, cu acordul cerut pe altă cale decât fereastra aplicației. Perechea există: `nucleu/sesiune-interfata.js` pornește deja rolul din pagină (`claude -p`, cu `--resume`) și se oprește la „ce e la «întreabă» nu trece din pagină”. Piesa se lărgește, nu se dublează; mai târziu poate ridica și limita paginii.
2. **Contractul operațiilor pregătite** (punctul 10): un conector propriu care pregătește operații le dă programului, fără model: lista lor, executarea uneia, anularea. E același tipar ca la contractul de legătură (`server/legatura.js`, §10).

## 6. Cine vorbește

v2 are deja regula: cel care vorbește e mereu sesiunea omului; rolurile organizației sunt priceperea ei, încărcată după treabă; rolurile personale se cheamă pe nume (§7, „treaba e ancora”). În Slack, regula rămâne aceeași:

| În Slack | În v2 |
|---|---|
| Un mesaj nou (în conversația cu o aplicație sau în canal, cu chemare) | O discuție nouă, o sesiune nouă a celui care a scris |
| Un răspuns al aceluiași om în firul lui | Aceeași discuție: sesiunea se reia |
| Conversația cu agentul personal | Discuția lui: ușa pune numele agentului în capul primului mesaj („Janice, …”) |
| Conversația cu ușa din organizație, fără nume | Treaba alege responsabilul; primul rând îl spune: „De asta se ocupă O'Brien, de la Airtable.” |
| „O'Brien, …” în primul mesaj | Rolul numit e responsabilul (§7, punctul 1) |
| Altă treabă în același fir | Agentul propune un mesaj nou, cu ce s-a stabilit pe scurt (§7, punctul 2) |
| Alt om scrie agentului în același fir | Îi răspunde ușa lui, într-o sesiune a lui, care primește firul de până atunci ca dată |

În spațiul organizației, răspunsul vine din ușa celui care a întrebat, cu numele și poza agentului responsabil pe mesaj. Nu apare un termen nou: în specificație e „sesiunea”.

## 7. Spațiul personal (de la nivelul 1)

- **Cine e în el:** omul și agenții lui personali, fiecare cu aplicația lui Slack (Janice, Deanna Troi; la Ela, asistenta ei, numită aici „Ada”, nume de probă). Nimeni altcineva. Dacă apare alt om într-un canal, agenții tac acolo (regula din v1).
- **Ce face omul:** îi scrie asistentei: „ce am mâine?”, „răspunde-i Mariei că joi nu pot”. Sesiunea pornește în locul personal, ca omul de la calculator: cu conectorii lui și cu drepturile lui (`drepturi.yaml`). Ce e la „întreabă” devine un card în fir; ce e la „refuză” nu se face.
- **Unde rulează:** pe calculatorul omului, din abonamentul lui.

## 8. Asistentul personal și organizația

Întrebarea lui Liviu: cum vine asistentul personal în Slack-ul organizației și ce facem cu asistenții celorlalți oameni?

**Asistentul rămâne în spațiul personal.** Ce se spune într-un loc al organizației e al organizației: conversația intră în arhiva ei (§9), cine a făcut aplicația îi ține cheia, iar într-un canal citesc colegii. Asistentul citește emailul și WhatsApp-ul omului; locul lui e spațiul omului. În Slack-ul organizației, „Janice, …” primește un rând: „Janice e în spațiul tău personal.”

Liviu îi scrie lui Janice în spațiul lui; Janice lucrează pentru Yobi din repo-ul Yobi de pe calculatorul lui și lasă acolo taskuri și observații, semnate „Janice (asistenta lui Liviu)”. Cei care le primesc află din Slack-ul Yobi, fiecare de la ușa lui. Asistenții celorlalți oameni stau la fel, fiecare în spațiul omului lui.

## 9. Spațiul organizației (de la nivelul 2)

- **Cine e în el:** oamenii organizației. Fiecare om cu founderOS (cont Claude și locul organizației pe calculator, §13) are în el ușa lui: o aplicație Slack a lui („founderOS · Liviu”; forma numelui o alege organizația).
- **Agenții organizației** nu au aplicații: apar pe mesaj, cu numele și poza lor, și se cheamă pe nume. Agentul unui rol e unul singur pentru toți (fișa, caietul și cunoașterea lui stau în repo-ul organizației), oricare ușă ar răspunde. O aplicație proprie a unui agent nu se face: ar duce cererile tuturor pe un singur calculator.
- **Cum se lucrează:** ca în chat, în lucru asistat (§8). Omul îi scrie ușii lui sau cheamă un agent pe nume într-un canal. Sesiunea pornește pe calculatorul lui, în locul organizației, cu rolul responsabil lângă el, cu cele trei sertare, cu conectorii și drepturile lui. Costul e din abonamentul lui; nu există plafon al organizației și nici listă de unelte a ei.
- **În canale:** fiecare ușă vede mesajele canalului și le ia doar pe ale omului ei. Răspunde doar când e chemat un agent (pe nume) și în canalul agenților (`#agenti`), ca să nu intre în discuțiile oamenilor. Colegii văd răspunsul, cu numele și poza agentului.
- **Cine nu are ușă** (un om fără cont Claude, sau cu pachetul nepus) nu comandă agenți, ca în chat. Dacă le scrie, primește o dată pe zi o notă fixă, fără model, de la ușa administratorului agenților; tot de la ea primește anunțurile lui (punctul 11).
- **Cu calculatorul închis**, agenții nu-i răspund acelui om; ceilalți nu sunt atinși. Mesajele lui așteaptă.
- **Modelul îl schimbă oamenii** (§11): din Slack, un om lucrează cu agentul un task, primește un răspuns, scrie o observație. Un proces nou sau schimbat se propune; omul îl păstrează în chat sau în aplicație.
- **Gazda organizației** (§8) rămâne ce e: calculatorul sau cloudul, în contul care ține ceasul organizației (contul comun sau al organizației, 10 dec.), pe care rulează activitățile autonome. Slack nu-i adaugă nimic.
- **Planul gratuit Slack** ține 10 aplicații, deci până la 10 oameni cu ușă într-o organizație; peste, Slack plătit.

## 10. Aprobările

Aceeași regulă pentru amândouă felurile: pe card scrie exact ce se face, contează doar apăsarea omului ușii, o singură dată, iar după apăsare cardul își pierde butoanele și arată ce s-a hotărât (din v1). Aprobă mereu omul al cărui calculator execută, cu drepturile lui, ca în chat.

1. **Operația pregătită** (conectorii proprii: WhatsApp, Instagram). O pregătește un proces sau o discuție; conectorul o ține, cu blocul ei de prezentare și amprenta (WhatsApp face deja asta: pregătește, anulează, execută). Prin contractul operațiilor pregătite, programul o arată și o execută fără model, deci un text străin citit de agent nu poate schimba ce pleacă. Operația e a conectorului, nu a ușii; se vede și se aprobă în trei locuri: în chat (fereastra aplicației, ca azi), pe Pagina omului, la asistent, și pe cardul din Slack (**Trimite / Schimbă / Nu**). Așa Instagramul și WhatsApp-ul nu depind de un pachet opțional.
2. **Acordul viu**, într-o discuție: când agentul vrea o acțiune aflată la „întreabă”, Claude Code o trimite uneltei de acord a pachetului (`--permission-prompt-tool`), care pune cardul în fir și așteaptă. Cardul arată chiar chemarea uneltei, deci și aici pleacă ce scrie pe card. Emailul merge doar pe acest drum: Gmail e conector de cont și trăiește doar într-o sesiune.

**Cu calculatorul închis** un buton nu răspunde. La o operație pregătită, omul poate scrie „da” sau „nu” în firul cardului; ușa îl citește la pornire și execută o singură dată. La un acord viu, procesul care a întrebat nu mai există: agentul întreabă din nou la mesajul următor. v1 nu recupera răspunsurile din fire; partea aceasta e nouă.

## 11. Ce primește omul singur

Puține mesaje, fiecare cu ceva de făcut. Ușa nu are o evidență a ei: recitește locurile omului prin contractul interfețelor (§13), ca o pagină, și îi anunță ce e nou pentru el. Anunțurile nu folosesc modelul.

- În spațiul personal: operațiile pregătite, ca carduri, și mesajele către om (22 nov., specificația §10, „Canalele către om”): rezultatul proceselor asistentei (dimineața, seara) și ce îi scrie ea, puse de program într-o coadă fără destinatar, pe care ușa o golește în conversația omului cu asistenta. Ușa nu mai anunță singură rezultatele din instantaneu.
- În spațiul organizației, în conversația omului cu ușa lui: taskul blocat al unei rulări autonome, la titular, cu ce a rămas; un task primit de la altcineva (și de la asistentul cuiva); o observație, la responsabilul ei.
- Omul fără ușă primește aceleași anunțuri de la ușa administratorului agenților.

## 12. Siguranța

- **Ce scrie în Slack omul ușii e o cerere a lui.** Ce citește agentul din afară rămâne dată, nu instrucțiune (§11); la fel ce au scris alți oameni în firul în care e chemat. O activitate care citește din afară tot nu trimite singură: trimiterea trece prin card.
- **Fiecare lucrează pe calculatorul lui**, cu ale lui. Nu există o sesiune care să servească alt om, deci nu e nimic de izolat între colegi.
- **Datele personale** stau în spațiul personal: agenții personali nu răspund în spațiul organizației.
- **Cheile** stau în `personal\.env` al fiecărui om; ușa nu le arată nicăieri. Cine are cheia unei aplicații poate deschide o conexiune concurentă (limita din v1).
- **Cine controlează contul Slack al omului poate aproba** în numele lui (limita din v1, spusă ca atare).
- **Mesajele stau pe serverele Slack**; planul gratuit le arată 90 de zile și le șterge după un an. Memoria rămâne în Git.

## 13. Firul, transcrierea și memoria

- Fiecare fir e o sesiune Claude Code obișnuită, pornită în folderul locului și reluată la fiecare răspuns. Transcrierea e cea nativă, deci conversia și arhiva din §9 o iau ca pe oricare, cu responsabilul în cap și cu „din Slack”.
- Ușa ține doar legătura fir–sesiune. v1 punea istoria în prompt la fiecare pas, dintr-o bază proprie; aici nu mai e nevoie.
- **Salvările unui fir se strâng** (hotărârea lui Liviu, 21 nov., după proba B: cu hook-urile de azi, fiecare răspuns ar lăsa un commit și o trimitere la GitHub, adică zeci pe zi dintr-o discuție simplă). Regula:
  - **Conversația** se salvează o dată pe fir, nu la fiecare răspuns: când locul a tăcut 15 minute (niciun fir al lui nu mai mișcă), și la oprirea ușii; un commit acoperă toate firele locului. (La construcție, liniștea ținută pe fir lua în commitul firului tăcut și conversația celui care încă vorbea.) Între timp, transcrierea se ține la zi doar pe disc. Un fir de zece mesaje lasă un commit, nu zece.
  - **Munca** (un task, o observație, un fișier al unui caz) se salvează și pleacă la GitHub imediat, la sfârșitul răspunsului care a făcut-o, ca s-o vadă colegii. Un răspuns care doar a vorbit nu trimite nimic.
  - Ușa pornește sesiunile cu un semn pentru hook-ul de sfârșit (fără hook nou): hook-ul copiază transcrierea, dar lasă salvarea ei pe seama ușii. Sesiunile din chat și din pagină rămân cum sunt.
  - Perechea din v1 (`hooks/sync.js`) se citește înainte de construcție.

## 14. Calculatorul închis și starea ușii

- Cât calculatorul e închis, mesajele omului așteaptă în Slack. La pornire, ușa ia mesajele noi (cursoarele din v1) și răspunsurile scrise la cardurile operațiilor pregătite. Limita se spune clientului ca la ceas (§8): merge cât calculatorul e pornit și treaz.
- **Starea ușii se vede.** În v1, pe 6 oct., ușa a stat oprită zile întregi fără nicio urmă. De aceea `conector.js stare` spune dacă ușa merge și de când, iar sesiunea află la pornire, din hook-ul care există, că ușa instalată e oprită. Fără hook nou.
- **Ceasul** rămâne cum e. Ușa, fiind pornită tot timpul, ar putea bate ea ora; e o hotărâre separată, în afara acestei propuneri.

## 15. Ce se ia din v1 și ce nu

**Ce are v1** (`mecanism/`, 2.637 de rânduri, și `tools/slack-*.js`): ușa în modul Socket, fără biblioteci; două aplicații pe spațiu (coordonatorul și asistentul), celelalte roluri cu numele pe mesaj; rutarea (boții și editările ignorate, spațiul verificat, un mesaj tratat o singură dată); **doar proprietarul dă comenzi**; cardul înlocuit după apăsare; tăcerea la alt om, în spațiul personal; generatorul de manifeste și verificarea permisiunilor; cursoarele pentru recuperare; un singur calculator pe aplicație; acordul viu în fir (`aprobare-mcp.js`); pornirea la logare, cu paza pentru folderele mutate de aplicația Claude (`virtualizare.js`, incidentul din 26–27 oct.). Testele: `mecanism.test.js` (68), `mecanism-slack-v2`, `slack-manifest`, `slack-configureaza`, `aprobari`, `aprobari-claude`, `pornire-la-logare`. Rulate pe 21 nov., dintr-o copie: trec toate, în afară de `aprobari-claude`, care cere Claude adevărat și a fost sărit (raportul 54a).

**Ce se ia:** piesele de mai sus, pe funcții, cu testele lor adaptate. Regula „doar proprietarul dă comenzi” rămâne întocmai: fiecare ușă răspunde doar omului ei. E o extragere, nu o copiere: codul stă azi pe frâne și pe copia aprobată, iar testele trag după ele între 3.000 și 6.600 de rânduri din afara lui `mecanism/`. `aprobare-mcp.js` și pornirea la logare se iau aproape întregi.

**Ce se schimbă și de ce:** firul e o sesiune nativă reluată, nu o misiune cu istoria în prompt (transcrierea și memoria v2 merg fără nimic nou, iar baza SQLite dispare, §21); drepturile vin din `drepturi.yaml` al omului (v2 nu are frâne); unealta de acord pornește din pachet, nu din copia aprobată; într-un spațiu pot fi mai mulți oameni, fiecare cu ușa lui (v1 avea un singur proprietar pe spațiu și a renunțat la colegi, fiindcă memoria proprietarului ajungea la ei; aici nicio sesiune nu servește alt om); răspunsul scris la un card se recuperează după oprire.

**Ce nu se ia:** frânele și copia aprobată, profilurile prin hook, pagina locală de pe portul 3220, skin-urile, consultările, sinteza angajamentelor, rolul de coordonator (în v2 e sesiunea).

## 16. Ce se schimbă în specificație

- §21: rândul despre Slack (schimbat pe 21 nov.). §15: la fel.
- §13: rândul „Telefonul” (schimbat pe 21 nov.). Contractul primește operațiile pregătite (o versiune mică: doar adaugă).
- §10: ușa, ca piesă a unui conector propriu; contractul operațiilor pregătite; pachetul `slack`.
- §7: în `membri.yaml`, id-ul Slack al omului și dacă are ușă; regula firului.
- §8: nimic nou. O discuție din Slack e lucru asistat, iar gazda rămâne doar pentru lucrul autonom.
- §11: cele două feluri de aprobare, pe orice față (chat, pagină, Slack).
- §17: scenariile de mai jos; §19: hotărârea 73.
- §22 nu se schimbă: pachetul nu e pas al niciunui nivel.

## 17. Scenariile

- *S72. Ela aprobă de pe telefon.* Procesul Adei pregătește trei răspunsuri la Instagram. Ela primește trei carduri; la primul apasă „Trimite”, la al doilea scrie altă variantă și aprobă cardul nou, la al treilea „Nu”. Pleacă exact cele două texte aprobate.
- *S73. O comandă cu acord viu.* Ela îi scrie Adei „răspunde-i Mariei pe email că joi nu pot”. Ada scrie răspunsul; trimiterea e la „întreabă”, deci în fir apare cardul cu emailul întreg. Ela apasă „Aprobă”; emailul pleacă; cardul arată „Aprobat”.
- *S74. Laptopul închis.* Seara, cu laptopul închis, Ela scrie „da” la cardul unei operații pregătite și îi lasă Adei un mesaj. Dimineața, la pornire, operația pleacă o singură dată, iar Ada răspunde la mesaj. Un acord viu rămas fără răspuns e cerut din nou.
- *S75. Doi agenți personali.* Liviu îi scrie lui Janice și, separat, Deannei Troi. Fiecare răspunde din aplicația ei; un „Janice, …” scris în conversația cu Deanna Troi aduce un răspuns semnat de Janice, iar discuția rămâne a Deannei.
- *S76. Fiecare pe contul lui.* În Slack-ul Yobi, Luciana îi scrie ușii ei: „când expiră fișa lui X?”. Primul rând: „De asta se ocupă [personajul SSM], de la SSM.” Răspunsul vine cu numele și poza agentului SSM. A rulat pe calculatorul Lucianei, din abonamentul ei; pe calculatorul lui Liviu nu a pornit nimic.
- *S77. Un agent chemat pe nume, în canal.* În `#vanzari`, Mădălina scrie: „[personajul Vânzări], fă-mi ciorna ofertei pentru clientul X”. Răspunde ușa Mădălinei, în fir, cu numele agentului; ciorna e în materialele cazului; colegii văd răspunsul. Ușile celorlalți au văzut mesajul și nu au făcut nimic.
- *S78. Cine nu are ușă.* Un om fără cont Claude îi scrie unui agent. Primește o dată nota fixă, de la ușa administratorului agenților; nu pornește nicio sesiune. Un invitat din afară, la fel.
- *S79. Taskul blocat ajunge pe telefon.* Verificarea lunară SSM, rulată pe gazdă, se blochează (lipsește un document). Luciana primește de la ușa ei, fără model, ce a rămas și taskul.
- *S80. Asistentul lucrează pentru organizație.* Liviu îi scrie lui Janice, în spațiul personal: „spune-i Lucianei, la Yobi, să verifice fișa lui X”. Janice scrie în Yobi un task pentru Luciana, semnat „Janice (asistenta lui Liviu)”; Luciana află din Slack-ul Yobi, de la ușa ei. În Slack-ul Yobi nu apare nimic din spațiul personal al lui Liviu.
- *S81. Altă treabă în același fir.* În firul ofertei vine o întrebare despre o factură. Agentul propune un mesaj nou, cu ce s-a stabilit, și nu schimbă responsabilul firului.
- *S82. Doi oameni în același fir.* În firul ofertei Mădălinei, Liviu îi scrie agentului Vânzări. Îi răspunde ușa lui, într-o sesiune a lui, care a primit firul ca dată; sesiunea Mădălinei rămâne a ei.
- *S83. Al doilea calculator.* Pe laptopul lui Liviu pornește ușa; aplicațiile lui sunt legate de desktop, deci laptopul nu se leagă și spune de ce.
- *S84. Fără pachet.* Ela nu are Slack. Aceleași trei răspunsuri la Instagram le vede pe Pagina omului, la asistentă, și le aprobă acolo; de pe telefon îi scrie Adei prin aplicația Claude. Pachetul scos de la un om care îl avea nu lasă nimic stricat.
- *S85. Calculatorul unui coleg e închis.* Luciana scrie de pe telefon, cu calculatorul ei închis. Mesajul așteaptă; Mădălina și Liviu lucrează mai departe cu agenții. La pornire, ușa Lucianei răspunde.
- *S86. Ușa oprită.* Ușa s-a oprit. `conector.js stare` o spune, iar prima sesiune din chat îi spune omului, pe un rând, de când e oprită și cum o pornește.
- *S87. Un fir, un commit.* Un fir de zece mesaje fără nicio muncă lasă un singur commit, după 15 minute de liniște. Un răspuns care a scris un task îl trimite la GitHub pe loc.

## 18. Instalarea

**Spațiul personal (Ela), de la nivelul 1:**

1. 👤 Ela își instalează Slack pe telefon și pe laptop și își face un spațiu gratuit, cu adminul alături.
2. 👤 Adminul rulează `conector.js instaleaza slack`, apoi face aplicația Adei din manifestul dat de pachet („Create app”, „From manifest”, lipește, instalează). Cam 5 minute pe agent.
3. 👤 Ela lipește în `personal\.env` cele două chei arătate de admin.
4. 👤 Adminul rulează legarea: verifică cheile și permisiunile, află id-ul Elei, scrie legătura în locul personal (fără chei) și pune ușa să pornească la logare.
5. 👤 Ela îi scrie Adei „Bună”. Ada răspunde și spune când vede mesajele.

**Spațiul organizației (Yobi), de la nivelul 2:**

1. 👤 Adminul face spațiul Yobi sau îl folosește pe cel existent și îi invită pe oameni.
2. 👤 Pentru fiecare om cu founderOS: adminul face aplicația omului din manifest (cam 5 minute), iar omul lipește cele două chei în `personal\.env` al lui.
3. 👤 Pe calculatorul fiecărui om: `conector.js instaleaza slack` (dacă nu e pus deja) și legarea de organizație, care verifică, scrie în `membri.yaml` id-ul lui Slack și că are ușă și pune ușa să pornească la logare.
4. 👤 Fiecare om îi scrie ușii lui un prim mesaj de probă.

## 19. Probele dinaintea construcției

1. **Calea platformei, de pe telefon:** trecută (21 nov., din folosirea lui Liviu): mesajul, urmărirea și acordul merg, într-o discuție lăsată deschisă la desktop. O discuție nouă nu pornește de pe telefon; Liviu a hotărât că nu e nevoie.
2. **Conectorii de cont (Gmail, Calendar) într-o sesiune pornită din afara aplicației.** *Ține (raportul 54a).* În 18 sesiuni din 18, erau legați de la primul mesaj, la cam 3 secunde. Ușa citește starea lor din primul mesaj al sesiunii și, dacă lipsesc, repornește sesiunea. Prima pornire de după logarea în Windows, cu aplicația Claude închisă, se probează la construcție, cu această plasă făcută de la început.
3. **Ce costă o reluare.** *Ține.* Un răspuns în fir vine în 3–4 secunde, iar id-ul sesiunii și transcrierea rămân una. Costul raportat la reluare e cumulat pe toată sesiunea: ușa scade pasul dinainte (în program, defectul e reparat: raportul 55a).
4. **Unealta de acord.** *Ține.* Chemarea ajunge întreagă pe card; „permite” trece o singură dată; „refuză” oprește cu mesajul dat; 1, 10 și 30 de minute de așteptare au trecut. După o oprire în timpul așteptării, nimic nu s-a executat, iar la reluare agentul cere din nou. Regulile de cale ale pachetului se scriu cu `Edit(…)`: forma `Write(…)` e ignorată fără niciun semn.
5. **Ce vede omul când apasă un buton cu ușa oprită** (documentația Slack nu spune). La construcție, cu prima aplicație adevărată.
6. **Termenii Anthropic.** Fiecare om lucrează pe contul lui, cu Claude Code neschimbat: un om, un cont. Nicio cerere a unui om nu rulează pe contul altuia.

## 20. Alegerile, confirmate de Liviu (21 nov.)

1. **Slack e un pachet de conector propriu, cu ușa ca piesă nouă**, iar în program intră doar discuția de la distanță și contractul operațiilor pregătite (punctul 5).
2. **Calea de bază de pe telefon rămâne a platformei.**
3. **Asistentul personal nu intră în Slack-ul organizației.**
4. **În spațiul organizației, fiecare om cu founderOS are ușa lui**, o aplicație pe om; agenții apar pe mesaj, cu numele și poza lor. (Înlocuiește „o singură aplicație pe organizație”.)
5. **Fiecare cerere rulează pe calculatorul și din abonamentul celui care a scris**, ca în chat, în lucru asistat. Totul pe abonamentul Claude Team; nicio cheie de API. (Înlocuiește „pe abonamentul gazdei”.)
6. **Gazda organizației rămâne doar pentru lucrul autonom**; în Slack nu răspunde nimănui. (Înlocuiește „sesiunile pornesc ca rulările autonome”.)
7. **Operațiile pregătite sunt ale conectorului** și se aprobă și din Pagina omului; „da” scris în fir merge doar la ele.
8. **În canale, agenții răspund doar chemați** sau în `#agenti`.

Alegerile arhitectului din forma aceasta, de știut: omul fără ușă primește nota fixă și anunțurile de la ușa administratorului agenților; alt om care scrie agentului într-un fir primește răspuns de la ușa lui; conversația unui fir se salvează după 15 minute de liniște.

În afara propunerii, de hotărât separat: ceasul bătut de ușă; acordul la distanță și pentru sesiunile pornite din pagină.

## Surse

- Claude Tag: https://claude.com/docs/claude-tag/overview, https://claude.com/docs/claude-tag/concepts/how-it-works, https://claude.com/docs/claude-tag/admins/customize, https://claude.com/docs/claude-tag/admins/setup-overview
- Accesul de la distanță: https://code.claude.com/docs/en/remote-control; comenzile: https://code.claude.com/docs/en/cli-reference
- Sarcinile programate din cloud: https://code.claude.com/docs/en/routines; canalele: https://code.claude.com/docs/en/channels, https://code.claude.com/docs/en/channels-reference
- Slack: https://slack.com/help/articles/115002422943 (planul gratuit), https://docs.slack.dev/apis/events-api/using-socket-mode, https://docs.slack.dev/reference/methods/chat.postMessage
- v1: `mecanism/`, `tests/`, `docs/tehnic/mecanism.md`, `docs/tehnic/slack.md`; jurnalele LiviuOS din 6, 15, 16 și 26–27 oct.
- Probele: `lucru/rapoarte/54a-probele-slack.md`, `lucru/rapoarte/55a-costul-reluarii.md`
