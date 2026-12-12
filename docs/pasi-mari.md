# Pașii mari ai programului

Cifra din mijloc a versiunii programului („2.1” în „founderOS 2.1.404”) se schimbă rar, la un pas mare de arhitectură, hotărât de Liviu (§22, „Pașii mari”). Fiecare pas are un nume și o pagină pe înțelesul omului: ce merge altfel, ce rămâne la fel, ce are el de făcut. Programul citește fișierul acesta: din el află de la ce commit începe fiecare pas, iar aplicația arată pasul în panoul versiunii, în „Ce s-a schimbat” și pe pagina lui.

<!--
Forma, câte o secțiune pe pas, cel mai nou sus:

## <cifrele> · <numele pasului, cu literă mică>
- de la: <numărul commitului de la care versiunile poartă pasul; ultima cifră a versiunii nu se reia>
- ziua: <AAAA-LL-ZZ, ziua acelui commit>
- anunțat la: <numărul commitului care aduce pasul în program; cine a citit jurnalul înainte de el vede pasul „nou”>
- desen: <numele desenului de pe pagina pasului; opțional>
- pe scurt: <o propoziție, pentru panoul versiunii>
- subtitlu: <sub titlul paginii pasului>
- în jurnal: <sub capul pasului din „Ce s-a schimbat”, după „Ai trecut de la … la …”>

### <titlul unei grupe a paginii> (merge | asteapta | faci)
- <un rând; ce omul îi spune asistentului stă între « »>

Un pas fără grupe n-are pagină proprie. Pasul cel mai nou are aceleași cifre ca `version` din `package.json` (un test o cere).
-->

## 2.1 · și fără calculator lăsat pornit
- de la: 380
- ziua: 2026-12-09
- anunțat la: 404
- desen: cloud
- pe scurt: O parte din muncă se face acum în cloud, în contul tău Claude, și cu calculatorul închis.
- subtitlu: Până la 2.0, founderOS lucra doar cât era pornit calculatorul tău. De la 2.1, o parte din muncă se face în cloud, în contul tău Claude, pe abonamentul pe care îl ai deja.
- în jurnal: Până acum, founderOS lucra doar cât era pornit calculatorul tău. De acum, o parte din muncă se face în cloud, în contul tău Claude, și cu calculatorul închis.

### Ce merge cu calculatorul închis (merge)
- Rutinele pe ceas: pagina dimineții, pagina serii, verificările și rapoartele.
- Discuția cu asistentul, de pe telefon sau de pe web. Ce hotărâți se salvează singur în locul tău.
- Emailul, calendarul și Drive-ul contului tău.
- La o organizație: procesele pe ceas, din contul comun sau din contul organizației.

### Ce așteaptă calculatorul (asteapta)
- WhatsApp, Slack și Gmail-ul secundar merg doar cât e pornit calculatorul pe care sunt instalate.
- Ce a rămas de făcut se face singur, când pornești calculatorul.

### Ce ai de făcut (faci)
- Nimic, dacă nu vrei. founderOS merge mai departe ca până acum, pe calculatorul tău.
- Dacă vrei și cu calculatorul închis, îi spui asistentului: «Pornește ceasul în cloud pentru locul meu personal».
- Locul tău trebuie să aibă copia pe GitHub.

## 2.0 · founderOS pe calculatorul tău
- de la: 1
- ziua: 2026-11-10
- pe scurt: founderOS lucrează pe calculatorul tău, cât e pornit.
