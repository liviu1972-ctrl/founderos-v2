# Gmail secundar

## Ce face

Leagă al doilea cont Gmail al omului (personal sau tot de lucru; „secundar” fiindcă primul e pe conectorul din contul Claude), prin serverul MCP Gmail al Google: caută și citește emailurile, le pune etichete, le mută în coș, scrie ciorne și, cu acordul omului, trimite. Uneltele au aceleași nume și aceleași acțiuni ca la Gmail-ul de lucru, deci drepturile omului rămân aceleași (`trimite-email` le acoperă pe amândouă). În procese, acțiunile lui se cer cu numele lor (`citeste-email-secundar`; `citeste-email` simplu e doar Gmail-ul de lucru), iar o activitate care le cere rulează pe calculatorul omului: pagina dimineții îl citește prin rutina „Emailul secundar”. Fiecare răspuns începe cu „[Gmail secundar: <adresa>]”, ca asistentul personal să spună din care cont e un email.

## Ce nu face

- Nu ține emailuri pe calculator și nici în locuri: trece doar chemările la Google.
- Nu face filtre și nu schimbă setările contului (fără `create_filter`, fără dreptul `gmail.settings.basic`): un filtru e o regulă permanentă.
- Nu e canalul prin care asistentul personal îi scrie omului: acela rămâne Gmail-ul de lucru (§10, „Canalele către om”).
- Într-o rulare fără om nu trimite nimic: uneltele lui de trimitere nu intră în rulări, iar acolo cheamă `/mcp/v1self`, unde ele lipsesc.
- Nu rulează în cloud: e un server de pe calculatorul omului, deci rutinele care îl cer așteaptă calculatorul pornit.

## Limitele cunoscute

- Acordurile sunt în două straturi: ale founderOS (drepturi.yaml, fereastra aplicației, paza pe destinatar) și ale Google, care cere singur acordul cu un formular: la trimiteri mereu, la citire când sunt emailuri de la alții. În sesiune, formularul ajunge la om în aplicație; „Always allow this tool” îl oprește pentru unealta aceea. Într-o rulare fără om nu are cine răspunde: citirea Gmail-ului secundar merge doar după ce omul a ales „Always allow this tool” pentru citire, iar până atunci Legăturile arată „așteaptă acordul tău”. Formularul în aplicația desktop e încă de probat pe viu.
- Tokenul de reîmprospătare stă necriptat în profilul omului (`%USERPROFILE%\.founderos\v2\gmail-secundar\token.json`), în afara Git, ca datele WhatsApp. Cine are fișierul are accesul dat: se retrage din contul Google sau cu `autorizare.js deconecteaza`.
- O schimbare a parolei contului Google sau retragerea accesului din cont oprește legătura: Legăturile arată „de reconectat”, iar rularea spune că Gmail-ul secundar n-a putut fi citit, fără să se blocheze.
- Lista uneltelor e fixă, din `actiuni.yaml`; o unealtă nouă a Google intră doar cu o versiune nouă a pachetului.
- De la 1 aprilie 2027, Google spune că cererile MCP se facturează „de la prima cerere”: de verificat în martie 2027 ce înseamnă pentru proiectul omului.
