# Istoricul conectorului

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
