# Istoricul conectorului

## 1.2.9, ora mesajelor e a calculatorului (17 dec. 2026)

La proba rezumatului WhatsApp-ului din 17 dec. (raportul 170), citirile dădeau ora mesajelor în UTC, fără să o spună: un mesaj de la 10:31 apărea la 08:31. Agentul a socotit corect de când citește, dar o oră spusă omului ar fi fost cu două ore mai devreme. Acum citirile (`read_messages`, `list_chats`, `get_history`, starea arhivei, pregătirile) dau ora calculatorului, cu decalajul ei: „2026-12-17 10:31 +02:00”. `dupa` și `inainte_de` primesc ora cum o arată citirile, cu decalaj, fără el (ora calculatorului) sau cu „Z” (UTC); citirea orei e una singură, `arhiva.momentDin`, cu testul ei (`ora-locala.test.js`). Hotărârea lui Liviu, 17 dec.: „Da, repară-le”.

## 1.2.8, deconectarea spune ce a făcut (7 dec. 2026)

La proba din 7 dec., `whatsapp.js deconecteaza` a scris „Deconectat”, dar dispozitivul a rămas pe telefon, la Dispozitive asociate: componenta era oprită, deci s-a șters doar sesiunea de pe calculator. Acum textul spune ce s-a întâmplat. Cu componenta pornită, dispozitivul e scos din WhatsApp. Fără ea, se șterge doar sesiunea, iar dispozitivul îl scoate omul din telefon. Logica nu se schimbă (hotărârea lui Liviu, 7 dec.: „corectează doar textul”). Testul nou e în `asociere-in-curs.test.js`.

## 1.2.7, asocierea din butonul „Asociază” (7 dec. 2026)

Liviu a văzut în Legăturile aplicației rândul „Neasociat din azi, la 19:13”, cu o comandă de copiat în PowerShell: „pentru un om obișnuit e prea complicat; omul trebuie doar să dea clic”. Acum `pachet.yaml` declară `reconectare: server/whatsapp.js asociaza`, iar butonul „Asociază” al Legăturilor pornește comanda pe calculator, detașată, fără fereastră de consolă. `asociaza` ține în `asociere.json` (folderul contului) procesul, începutul și rezultatul: „in_curs” cât fereastra e deschisă și se verifică sesiunea, apoi „asociat”, „neprinsa” sau „eroare”, cu mesajul. Legăturile îl citesc. O a doua asociere, din terminal sau din buton, nu pornește cât merge prima. Serverul MCP nu mai pornește componenta cât merge asocierea: ar fi deschis același profil Chrome cu fereastra omului. Întoarce „WhatsApp se asociază acum pe acest calculator…”, fără să aștepte (la fel canalul către om). Un „in_curs” mai vechi de 20 de minute sau cu procesul mort nu mai ține nimic. Starea „neasociat” spune acum de butonul „Asociază”. Asocierea însăși nu se schimbă. Testul nou: `asociere-in-curs.test.js`.

## 1.2.6, asocierea de mână, cu biblioteca 1.34.8 (29 nov. 2026)

Din 27 nov., `whatsapp.js asociaza` nu ajungea la codul QR: WhatsApp Web s-a schimbat, iar biblioteca (1.34.7, și 1.34.8, ultima de pe npm) cade pe pagina ei de autentificare (caută `WAWebSocketModel`, care acolo nu mai e încărcat). Reparația bibliotecii (commitul 38eb45b) e nepublicată. Proba din 29 nov., pe contul real: asocierea făcută de mână, într-un Chrome simplu deschis pe profilul pe care îl folosește biblioteca (`<sesiune>\session-<cont>`, convenția `LocalAuth`), apoi componenta pornită obișnuit, fără fereastră, cu 1.34.8: conectat în 4 secunde, 423 din 423 de conversații sincronizate în 56 de secunde, fără erori, trimiterea către sine confirmată (`catre-om`), a doua pornire tot în 4 secunde, `deconecteaza` a scos dispozitivul. Acum biblioteca e fixată la 1.34.8, iar `asociaza` face asta: deschide Chrome-ul simplu (fără shell, `dirProfil` și `argumenteAsociere` în `client-wwebjs.js`), omul scanează codul, așteaptă lista conversațiilor și închide fereastra (cel mult 10 minute), apoi componenta pornește fără fereastră; „conectat” duce la prima sincronizare, ca înainte. O sesiune neasociată (fereastra închisă prea devreme) se vede în cel mult două minute, din starea clientului („asteapta_qr”, „neasociat”) sau din `eroare-pornire` în jurnal, iar comanda se încheie cu „asocierea nu s-a prins”, cu componenta oprită. Asocierea nu mai depinde de pagina de autentificare a bibliotecii. În modul simulat rămâne drumul vechi. Un fapt aflat la probă: pe un profil cu cale lungă (145 de caractere) WhatsApp Web dă „A database error occurred on your browser” și nu încarcă codul; pe 53 și 65 de caractere merge (calea conectorului e scurtă). Testul nou: `asociere.test.js`.

## 1.2.5, un mesaj rămas cu ceasul e o eroare (27 nov. 2026)

Din 26 nov., pe la 17:00, WhatsApp Web a refuzat orice trimitere a dispozitivului asociat („ERROR_UNKNOWN”, în rezultatul trimiterii din pagină). Mesajele lui Janice către Liviu (seara, somnul, dimineața din 27 nov.) au rămas cu ceasul (`ack` 0) pe calculator, iar componenta le dădea drept trimise: avea id-ul mesajului, pus în conversație înainte de trimitere. Acum trimiterea așteaptă rezultatul ei (`waitUntilMsgSent`), iar un mesaj care după câteva secunde n-a ajuns la serverul WhatsApp (`ack` sub 1) e o eroare care spune ce are omul de făcut. Nu se reîncearcă. `trimisRecent` întoarce și starea mesajului; `catre_om` scrie eroarea în jurnal. Testul nou: `trimitere-refuzata.test.js`. Asocierea nouă nu merge pe WhatsApp Web-ul de după 27 nov. nici cu 1.34.7 („reading 'Socket'”), nici cu 1.34.8 (așteptare depășită). Reparația bibliotecii e pe GitHub (commitul 38eb45b), nepublicată încă; se așteaptă versiunea de pe npm (hotărârea lui Liviu, 27 nov.).

## 1.2.4, istoricul mai vechi al unei singure conversații (24 nov. 2026)

O discuție avea în arhivă 476 de mesaje, fără începutul atins, și nicio cale de a-i aduce restul fără `sincronizeaza --adanc` pe toate conversațiile (sute, până la o oră). Acum: `whatsapp.js sincronizeaza --adanc --conversatie <id>` aduce tot istoricul unei singure conversații (id-ul poate fi oricare dintre cele două ale persoanei); `read_messages` cu `inainte_de`, când arhiva nu are destule mesaje înaintea acelui moment și începutul nu e atins, cere paginii istoricul conversației o singură dată pe cerere, cu adâncimea arhivatelor plus 500, și așteaptă cel mult `istoric_adanc_secunde` (45 s; ce vine după se salvează oricum). Citirile notează perioada citită și începutul atins, sub id-ul canonic, deci `get_history` spune adevărul și după citiri obișnuite (`client.mesaje` duce semnalul paginii). Ora din citiri („AAAA-LL-ZZ HH:MM”, UTC) dată în `inainte_de`/`dupa` se citește în UTC și cu tot minutul ei: mersul înapoi nu mai sare ore (ora locală) și nu pierde mesaje la margine. Descrierea `read_messages` spune cum se merge înapoi. Fără parametri și unelte noi; limita de 500 pe cerere rămâne. Testul nou: `istoric-adanc.test.js`.

## 1.2.3, o discuție sub două id-uri (24 nov. 2026)

WhatsApp Web ține unele discuții unu la unu sub `…@lid`, dar mesajele lor mai vechi au from/to pe număr (`…@c.us`). Citirea din pagină punea conversația din from/to, așa că discuția stătea ruptă în arhivă sub două id-uri, iar `read_messages` pe număr cădea cu „nu e în WhatsApp Web” fără să mai citească arhiva. Acum mesajul citit din pagină e al conversației din care a fost citit; recitirea îl mută acolo (evenimentele nu mută nimic). La citire, id-ul și aliasul lui din `contacte` sunt aceeași conversație: `read_messages`, `search_messages` cu filtru, `get_history` și `list_chats` (un singur rând, sub id-ul din listă). Aliasul se cere și pentru conversațiile care nu-l au, nu doar pentru autori; harta bibliotecii se cere și pentru numere. Dacă pagina nu știe id-ul cerut, se încearcă aliasul; dacă nici așa, eroarea merge în jurnal și se întoarce arhiva. Testul nou: `doua-iduri.test.js`.

## 1.2.2, citirile așteaptă conexiunea (23 nov. 2026)

Procesul „Seara” din 23 nov. a citit în modul „la cerere” cât starea era „porneste”. A primit arhiva veche de o zi, fără niciun semn, iar `get_status` spunea „la zi”. Conexiunea și sincronizarea au venit la 4 secunde după ultima citire (raportul 69a). Acum citirile (`list_chats`, `read_messages`, `search_messages`, `get_history`, `get_contact`, `get_attachment`) așteaptă starea „conectat” și încheierea primei sincronizări de după pornire, cel mult `asteptare_citire_secunde` (60), sub termenul canalului (120 s). La termen depășit întorc o eroare cu starea și ora până la care e la zi arhiva. O sincronizare de mai târziu nu le ține: ele merg pe arhivă. Dacă prima sincronizare eșuează de tot, citirile spun eroarea ei până la o reluare reușită. Un cont neasociat primește eroarea pe loc. `get_status` are etichetele noi `se_conecteaza` și `sincronizare_esuata`. Modul „la cerere” rămâne implicit. Testul nou: `asteptare-citire.test.js`.

## 1.2.1, îngroșarea în mesajele către om (22 nov. 2026)

La proba 62a, rezultatul dimineții a ajuns în conversația cu sine cu `**Dimineața**`, cum îl scrie programul pentru Slack; WhatsApp îngroașă cu o singură steluță. `**…**` devine `*…*`. Un test nou.

## 1.2.0, mesajele asistentului către om (22 nov. 2026)

Canalul către om (§10, „Canalele către om”; §11): `server/catre-om.js`, declarat în `pachet.yaml` (`catre_om`). Programul îi scrie omului fără model, în conversația lui cu sine: operația nouă a componentei, `catre_om`, trimite doar la contul propriu (din `client.eu()`), fără operație pregătită și fără acord; nu e o unealtă MCP, deci modelul n-o poate chema. Componenta oprită pornește la cerere. Clientul simulat are conversația cu sine. Trimiterea către alții nu se schimbă (`pregateste-whatsapp` + `trimite-whatsapp`, la „întreabă”). Neprobat pe un cont real: trimiterea către propriul număr (biblioteca o face cu `sendMessage` către contul propriu) și faptul, cunoscut, că telefonul nu sună la un mesaj trimis sieși. Testul nou: `catre-om.test.js`.

## 1.1.0, operațiile pregătite prin contract (21 nov. 2026)

Contractul operațiilor pregătite (§10; §19, 73): `server/operatii-pregatite.js`, cu `lista` (operațiile care așteaptă, cu blocul de prezentare și amprenta, citite din folderul contului, fără să pornească componenta), `executa` (o singură dată, legată de blocul văzut prin amprentă; a doua cerere spune „deja” și nu mai trimite) și `anuleaza` (și cu componenta oprită, direct în operație). Programul le cheamă fără model, ca operația să se aprobe la fel din chat, din Pagina omului și de pe un card din Slack; `pachet.js verifica` le încearcă pe clientul simulat (`proba`). Un test nou. Uneltele, componenta și drepturile nu se schimbă.

## 1.0.0, după probă (pachetul 21)

Pe viu, pe contul lui Liviu, asociere nouă: 400 din 400 de conversații sincronizate, 0 erori, o singură sincronizare; a doua pornire a cerut doar cele 40 noi (din 440); o sincronizare întreruptă la 208 din 440 s-a reluat cu cele 232 rămase, 0 erori; „la cerere” n-a oprit-o; starea a spus neasociat, întreruptă și la zi. Rolul de probă Uhura (`proba`) a citit starea, numărul conversațiilor și o căutare, iar trimiterea a ajuns la „întreabă” și n-a plecat.

## 0.2.1, inactivitatea nu se numără la pornire

Proba pe viu a modului „la cerere”, cu inactivitatea scurtată la 3 secunde: componenta se oprea înainte să se conecteze, deci și înaintea sincronizării. Acum ceasul nu numără cât se conectează sau sincronizează. Un test nou.

## 0.2.0, sincronizarea întreagă (pachetul 21)

Cauza celor 172 de conversații cu eroare din proba din 12 nov.: sincronizarea dura minute, iar oprirea componentei (de `asociaza` și apoi de mână) închidea Chrome în mijlocul ei; fiecare conversație rămasă ieșea „eroare”, iar următoarea pornire o lua de la capăt. La asociere, WhatsApp Web se reîncarcă de câteva ori și biblioteca trimite „gata” la fiecare: 5 sincronizări paralele ale acelorași conversații (la fel în v1). Acum: o singură sincronizare odată; marcajul „la zi” pe conversație (reluarea de unde a rămas, apoi doar ce e nou); oprirea o încheie „întreruptă”, fără erori; modul „la cerere” n-o oprește; `stare.json` și `get_status` spun neasociat, în sincronizare (câte din câte), la zi sau cu erori; `asociaza` șterge sesiunea închisă de WhatsApp și așteaptă sfârșitul sincronizării. Nu se mai oferă: redirecționarea, blocarea, atașamentele trimise. 4 teste noi.

## 0.1.1, asocierea așteaptă prima sincronizare

`whatsapp.js asociaza` oprea componenta la primele mesaje arhivate, în mijlocul primei sincronizări (proba pe contul real, 12 nov.: 172 de conversații întrerupte). Acum așteaptă rândul „sincronizare” din jurnal, cel mult 10 minute.

## 0.1.0, prima formă

Din founderOS v1 (`packs/tools/whatsapp`, `tools/lib/whatsapp-*`, 25 oct.–10 nov. 2026): componenta, adaptorul whatsapp-web.js 1.34.7 cu ocolișurile lui, citirea din pagină, arhiva SQLite, canalul local și testele lor (41, plus 2 noi pentru locuri). Schimbat pentru v2 (pachetul 18): uneltele în engleză, verb_substantiv; biblioteca și datele în profilul omului (`dependente_la_om: lock`); modul „la cerere”, cu oprire după 15 minute; acordul omului îl cere aplicația, la `execute_operation`. Nu s-au preluat: frâna și acordurile ei scrise, mandatele, Slack, „cine sunt”, pornirea la logare, arhiva din folderul comun.
