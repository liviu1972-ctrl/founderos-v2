# WhatsApp personal

## Ce face

Leagă rolurile de WhatsApp-ul tău, ca al doilea dispozitiv asociat telefonului (ca WhatsApp Web). Acoperă capacitatea `mesagerie`. Un rol care o cere poate:

- vedea starea legăturii, conversațiile, cele necitite și mesajele unei conversații;
- căuta în arhiva locală a mesajelor și citi datele unui contact sau ale unui grup;
- deschide un atașament: o poză sau un text se arată, restul doar se descrie;
- vedea starea pe înțeles: neasociat, în sincronizare (câte din câte conversații), la zi sau cu erori (câte), cu ce ai de făcut;
- pregăti o operație (un mesaj text, un răspuns, o reacție, o editare): pregătirea nu face nimic în WhatsApp, doar arată blocul operației, pe înțelesul tău.

Execuția unei operații pregătite (`trimite-whatsapp`) cere acordul tău de fiecare dată: fereastra aplicației îți arată blocul întreg, cu destinatarul, numărul, atașamentele și textul. O operație se execută o singură dată; un rezultat neclar nu se reia singur.

Din 1.1.0, operațiile pregătite se aprobă și în afara chatului, pe Pagina ta, la asistent, și de pe un card din Slack, dacă ai pachetul `slack`: programul le cere conectorului fără model (contractul operațiilor pregătite), deci pleacă exact blocul pe care l-ai văzut. Aprobată într-un loc, nu mai pleacă a doua oară din altul.

Din 1.2.0, **asistentul personal îți poate scrie pe WhatsApp, în conversația ta cu tine**, dacă l-ai ales printre canalele tale: rezultatul proceselor lui și ce nu poate aștepta. Le trimite programul, fără model și fără acord, fiindcă nu pleacă la nimeni altcineva: destinatarul e chiar contul tău, nu vine din cerere. Mesajul începe cu numele asistentului personal.

Citirea nu trimite confirmări de citire și nu te arată „online”.

## Ce nu face

Nu trimite nimic altcuiva fără acordul tău din fereastra aplicației. Nu atașează fișiere cu chei, configurații personale sau din spațiul privat WhatsApp. Nu se leagă la WhatsApp-ul altui om și nu folosește sesiunea din founderOS v1: e o asociere nouă, separată.

Nu trimite atașamente, nu redirecționează și nu blochează contacte: sunt stricate în biblioteca de acum, deci nu se oferă (vezi limitele).

Nu e un serviciu pornit tot timpul: componenta pornește la prima cerere a unei sesiuni și se oprește singură după 15 minute fără cereri, dar niciodată în timpul unei sincronizări. La fiecare pornire aduce doar conversațiile cu mesaje noi; o sincronizare întreruptă (calculatorul închis) se reia de unde a rămas.

## Limitele cunoscute

- **Metoda e neoficială** (whatsapp-web.js, WhatsApp Web într-un Chrome administrat): WhatsApp poate restricționa contul, iar o schimbare în WhatsApp Web poate opri citirea sau trimiterea zile întregi, până la o versiune nouă a bibliotecii.
- **Biblioteca e o excepție de la regula „fără dependențe npm”** (hotărârea lui Liviu, pachetul 18): versiunile sunt fixate în `package-lock.json`, iar `conector.js instaleaza whatsapp` le instalează la tine, în `%USERPROFILE%\.founderos\v2\whatsapp\_lib`, fără scripturile lor de instalare și fără un browser descărcat. Folosește Chrome-ul de pe calculator.
- **Sesiunea și arhiva stau necriptate în profilul tău**, în `%USERPROFILE%\.founderos\v2\whatsapp\cont`, în afara Git și în afara backup-ului locurilor. Cine are acces la profilul tău Windows are acces la ele.
- **Stricate în biblioteca de acum și nereparate, deci neoferite** (din v1): redirecționarea unui mesaj, blocarea unui contact și trimiterea cu atașament (ocolișul din v1 n-a fost probat pe un cont real). Confirmarea trimiterii la conversațiile cu id `@lid` poate lipsi: operația iese atunci „neclară” și nu se repetă singură. Descărcarea pozelor primite merge pe un ocoliș, scris în cod.
- **Un mesaj trimis ție însuți nu sună pe telefon**: îl vezi când deschizi conversația cu tine. Trimiterea către propriul număr e cea a bibliotecii (`sendMessage` către contul propriu); pe un cont real nu e încă probată.
- Prima sincronizare după asociere durează câteva minute (sute de conversații, câte o cerere telefonului pentru fiecare); telefonul trebuie să rămână pornit și conectat.
