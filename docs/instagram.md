---
id: founderos-v2-instagram
date: 2026-11-21
status: propunere
scope: os/founderos
---

# Instagram pe calea oficială Meta: propunerea

Cererea: Ela folosește Instagramul mai mult decât WhatsApp și emailul și vrea ca asistenta ei să afle despre ea și de acolo și să se ocupe de Instagramul ei, fără unelte neoficiale și cu „asistenta pregătește, omul aprobă”. Punctul de plecare e rândul din 21 nov. din [propuneri](propuneri.md). **Nu se construiește nimic până nu hotărăște Liviu.**

Documentația Meta a fost citită pe 21 nov. 2026 (lista surselor e la sfârșit). Paginile Meta nu au dată de actualizare, în afara jurnalului de schimbări (ultima intrare, 30 iul. 2026). founderOS v1 și deciziile LiviuOS nu au nimic despre Instagram: nu e nimic de preluat.

## 1. Recomandarea

Ținta (Liviu, 21 nov.): Ela vrea să dea din sarcini unui asistent virtual. Soluția se măsoară după cât îi ia de pe umeri: ea citește ce i s-a pregătit, schimbă dacă vrea și apasă o dată „Trimite”; restul îl face asistenta.

**Schimbat în aceeași seară:** drumul aprobării prin ciorna de Gmail (punctul 4 și §6) cade, fiindcă o ciornă nu sună pe telefon. Aprobarea se hotărăște odată cu ușa Slack (rândul din 21 nov., seara, din [propuneri](propuneri.md)): un card cu „Trimite / Schimbă / Nu”. Restul acestui document rămâne valabil.

1. **Întâi exportul contului**, fără Meta: treapta (1) din rândul din 21 nov. Asistenta află despre Ela din „Download your information” (JSON), citit local, cu aceleași excluderi ca la emailuri. Merge oricum ar ieși restul.
2. **Apoi o probă mică pe conturi fictive** (punctul 4), care lămurește din fapte singura întrebare care hotărăște tot: dacă o aplicație Meta proprie, rămasă în modul de dezvoltare, fără verificarea firmei și fără App Review, citește mesajele și comentariile unui cont adăugat la ea. Paginile Meta se contrazic aici.
3. **Dacă proba trece: un conector `instagram`** care citește (postări, comentarii, mesajele recente, cifrele) și trimite răspunsurile aprobate de om, cu **aplicația Meta a fiecărui client**, făcută de admin la instalare, în contul de dezvoltator al clientului. Fără webhook, fără server, fără nicio bibliotecă (Node are `fetch`).
4. **Aprobarea e o apăsare pe „Trimite”, în Gmail, pe telefon.** La fiecare trecere, asistenta pune răspunsurile pregătite (la mesaje și la comentarii) într-o ciornă de Gmail către Ela. Ela o citește, schimbă ce vrea, șterge ce nu vrea și o trimite către ea însăși. La trecerea următoare, asistenta găsește emailul în „Trimise” și trimite în Instagram exact textele din el. E felul de lucru pe care Liviu îl are deja la Gmail: asistenta pune în ciorne, omul trimite. Ela nu copiază nimic și nu deschide Instagramul pentru fiecare răspuns. Unde fereastra de 24 de ore a trecut, asistenta îi spune și îi dă legătura spre conversație, ca să răspundă ea.
5. **Mai departe, tot ce poate lua de pe ea, pe rând:** cifrele săptămânii și ce a mers; ideile și textele postărilor, cu calendarul lor; mesajele care o cer pe ea personal, separate de cele de rutină. Când are încredere, Ela poate lăsa asistenta să răspundă singură la un fel de comentarii (mulțumirile, de pildă), din drepturile ei (`permite`), ca la orice acțiune. Publicarea prin API vine abia când pozele ajung pe calculator: Meta le cere la o adresă publică.
6. **O singură aplicație a lui Liviu pentru toți clienții, nu acum.** Se reia când sunt destui clienți cu Instagram încât pașii de la fiecare instalare să coste mai mult decât aprobarea Meta (cam zece).

Dacă proba nu trece (Meta cere App Review și pentru aplicația proprie), recomandarea devine: rămânem la export și la texte pregătite fără conector (treptele 1 și 2), iar conectorul așteaptă aplicația unică, aprobată.

## 2. Ce e verificat în documentația Meta

| Ce | Ce spune Meta | Sursa |
|---|---|---|
| Felul contului | Doar cont profesional (Business sau Creator). Contul personal nu are nicio cale oficială: Basic Display API răspunde cu eroare din 4 dec. 2024. | S1, S14, S17 |
| Pagina de Facebook | Nu trebuie: „Instagram API with Instagram Login” folosește datele de Instagram, pe `graph.instagram.com`. | S1, S3, S5 |
| Standard Access | Pentru conturile profesionale „pe care le deții sau le administrezi” și pe care le-ai adăugat la aplicație. Permisiunile de Standard Access se cer doar de la cei care au un rol în aplicație. | S3, S4 |
| App Review la aplicația proprie | Tabelul Meta: aplicație doar pentru o afacere pe care o deții sau o administrezi, Instagram Login, Standard Access: App Review „Not required”. Un furnizor care servește mai multe afaceri are nevoie de App Review. | S2 |
| Advanced Access | Pentru conturile altora; cere App Review, verificarea firmei (Business Verification) și o verificare anuală a folosirii datelor (Data Use Checkup). Cere politică de confidențialitate, adresă pentru cererile de ștergere a datelor și o pictogramă. | S2, S4, S5 |
| Permisiunile | `instagram_business_basic`, `instagram_business_manage_messages`, `instagram_business_manage_comments`, `instagram_business_content_publish`; „Human Agent” ca funcție separată, cu Advanced Access. | S2, S5 |
| Ce se poate | Citirea profilului și a postărilor proprii, comentariile (citire, răspuns, ascundere, ștergere, oprirea lor la o postare), mențiunile, cifrele (insights), mesajele, publicarea. Nu se poate: căutarea după hashtag, etichetarea produselor, reclamele. | S1, S13 |
| Mesajele: cine scrie primul | Aplicația poate scrie cuiva doar după ce omul acela a scris contului. Nu poate scrie prima. | S7 |
| Fereastra de 24 de ore | Răspunsul prin API se trimite în 24 de ore de la ultimul mesaj al omului (până la 7 zile doar după o reclamă „Click-to-Direct”). Eticheta „human_agent” dă 7 zile, pentru un om care răspunde, și e funcție cu Advanced Access. | S7, S9, S2 |
| Ciorne de mesaje | Nu există. Orice trimitere din API pleacă pe loc; nicio pagină nu are o stare „netrimis”. | S7, S8 |
| Citirea conversațiilor | Lista conversațiilor și a mesajelor; detaliile (textul) doar pentru **ultimele 20 de mesaje** dintr-o conversație. Cererile de mesaj inactive de 30 de zile nu se mai întorc. Folderele nu se pot alege. | S7, S8 |
| Citit / necitit | Mesajele luate prin API nu apar citite în aplicația Instagram până nu se răspunde. | S7 |
| Răspuns privat la un comentariu | Un singur mesaj către cel care a comentat, în 7 zile de la comentariu; următorul, doar dacă omul răspunde, în 24 de ore. | S10 |
| Publicarea | 100 de postări prin API în 24 de ore (pagina spune și 50, la carusele: contradicție). Poza sau filmul trebuie să fie **la o adresă publică**, de unde le descarcă Meta; încărcarea directă e doar pe Facebook Login. Programarea o face aplicația. Există eticheta „făcut cu AI”. | S12 |
| Webhook-uri | Cer o adresă HTTPS publică, cu certificat valid, și aplicație publicată („Live”). | S11 |
| Tokenul | Codul de autorizare ține o oră. Tokenul lung ține 60 de zile și se reîmprospătează după ce are cel puțin 24 de ore, dacă nu a expirat și omul a dat `instagram_business_basic`. Unul nereîmprospătat 60 de zile expiră și nu se mai poate reîmprospăta. | S3 |
| Cotele | 4.800 × numărul de afișări ale contului în ultimele 24 de ore, pe perechea aplicație–cont; mesajele au cote separate (2 cereri pe secundă la conversații, 750 pe oră la răspunsurile private). Peste cotă, cererile întorc eroare. API-ul nu costă bani. | S15 |
| Cifrele | Unele cifre lipsesc sub 100 de urmăritori; cifrele contului se țin 90 de zile. Meta a scos mai multe cifre în 2024–2025 (`impressions`, `plays`, `profile_views`…). | S14, S17 |
| Versiunile | Fiecare versiune ține cel puțin doi ani; acum e v27.0 (4 nov. 2026). Schimbările apar în jurnalul de schimbări; Meta își păstrează dreptul la schimbări în afara ciclului, pentru securitate și confidențialitate. | S16, S18 |
| Dezvăluirea automatizării | Unde o cere legea (de pildă California, Germania), conversațiile automate spun că omul vorbește cu un serviciu automat; Meta o recomandă oricum. | S9 |
| Contul de dezvoltator | Se face fiind logat în contul de Facebook, cu acceptarea termenilor platformei (pagină din 2024). | S19 |
| Contul profesional e public | Un cont Business sau Creator nu poate fi privat (Centrul de ajutor Instagram, găsit prin căutare; de deschis la probă). Trecerea unui cont privat pe profesional îl face public și acceptă cererile de urmărire în așteptare (doar bloguri). | S20 |

## 3. Ce e contradictoriu sau presupus

- **Contradicția care hotărăște tot.** Tabelul App Review spune „Not required” pentru aplicația proprie (S2). Ghidul de creare a aplicației spune, la pasul 10, că Instagram cere App Review „înainte ca aplicația să primească date reale”, iar la pasul 2, că aplicația se publică doar legată de o firmă verificată (S5). Pagina despre aplicațiile pentru propria afacere, la mesagerie, descrie o cerere întreagă de App Review pentru o căsuță proprie (S21). **Presupunere:** în modul de dezvoltare, aplicația primește date pentru conturile cu rol, fără review și fără verificare, cum merge la Meta în general. Proba o lămurește.
- **Tokenul din panou.** Presupunere: tokenul se poate genera din panoul aplicației („API setup with Instagram login”, butonul de generare), fără un server de redirecționare; ghidul spune doar că omul e trimis să se logheze în Instagram (S5).
- **Secretul aplicației.** Presupunere, după forma cererii din S3: reîmprospătarea cere doar tokenul, deci secretul aplicației nu trebuie să stea pe calculatorul clientului.
- **Contul de Instagram adăugat la aplicație.** Ghidul spune că se adaugă din panou, cu logare în Instagram, și că trebuie să fie public (S5). Rolul „Instagram Tester” și acceptarea invitației din aplicația Instagram nu mai apar în paginile citite.
- **Cifrele pe Instagram Login.** Prezentarea le dă ca „Supported” (S1), lista permisiunilor de review nu are permisiune de cifre pentru Instagram Login (S2).
- **Legătura spre conversație.** Presupunere: `https://ig.me/m/<nume>` deschide conversația în aplicația Instagram de pe telefon.
- **Răspunsul la comentariu prin API** nu are fereastră de timp în paginile citite.

## 4. Proba, înainte de orice construcție

Pe conturi fictive (regula probelor pe fictiv), nu pe contul Elei și nu pe al lui Liviu. Pașii lui Liviu sunt doar cei care cer contul sau telefonul lui; scriptul și raportul le face sesiunea.

Ce lămurește, din fapte:

1. O aplicație nouă, în modul de dezvoltare, fără verificarea firmei și fără App Review, citește profilul, postările, comentariile și conversațiile contului adăugat.
2. Tokenul se generează din panou, fără server, și se reîmprospătează fără secretul aplicației.
3. Ce conversații se întorc (urmăritori, neurmăritori, cereri), cele 20 de mesaje și faptul că citirea nu le marchează ca citite.
4. Răspunsul la un comentariu merge; un răspuns la un mesaj merge în 24 de ore și e refuzat după (de aici o așteptare de o zi între două rulări). Drumul întreg al aprobării: ciorna de Gmail, trimisă de om către el însuși, găsită în „Trimise”, răspunsurile plecate în Instagram.
5. Ce cifre se întorc la un cont mic.
6. Ce se vede în aplicația Instagram a contului după toate acestea (nicio notificare de risc, nicio restricție).

Pașii lui Liviu (cam 45 de minute, apoi încă 5 minute a doua zi):

1. 👤 Face două conturi de Instagram de probă: unul trecut pe Creator, celălalt rămâne personal.
2. 👤 Se înregistrează ca dezvoltator Meta, cu Facebookul lui, dacă nu e deja.
3. 👤 Face aplicația după pașii scriși de sesiune și adaugă contul Creator.
4. 👤 Generează tokenul și îl pune în fișierul arătat de sesiune, în afara repo-ului.
5. 👤 Din contul personal de probă: un comentariu la o postare și un mesaj către contul Creator.

Sesiunea rulează un script de probă, doar cu Node, și scrie raportul. A doua zi rulează din nou partea cu fereastra de 24 de ore și reîmprospătarea.

## 5. Aplicația: a fiecărui client sau una pentru toți

**Aplicația clientului (recomandată acum).** Adminul o face la instalare, cu clientul de față, în contul de dezvoltator al clientului; adminul intră ca administrator al ei.

- Timp: cam 20 de minute la instalare, fără așteptare la Meta (dacă proba trece).
- Risc: mic pentru cont: e calea pe care Meta o descrie pentru contul propriu, iar datele merg doar de la Meta la calculatorul clientului; Liviu nu ține date ale nimănui. Riscul e la Meta: dacă începe să ceară review și pentru aplicațiile proprii, conectorul se oprește, iar contul nu pățește nimic.
- Cere: clientul are cont de Facebook (pentru contul de dezvoltator) și cont profesional, deci public. Fiecare client e o aplicație de ținut în viață: tokenul se reîmprospătează singur cât timp asistenta citește măcar o dată în 60 de zile.
- De ce nu aplicația lui Liviu cu contul Elei adăugat: tehnic ar merge pe Standard Access, dar Liviu ar servi contul altcuiva, adică scenariul de furnizor pentru care Meta cere App Review (S2).

**O singură aplicație a lui Liviu, cu Advanced Access (mai târziu).**

- Timp: verificarea firmei, App Review pe fiecare permisiune, cu filmări ale aplicației, politică de confidențialitate, adresă de ștergere a datelor; săptămâni, cu rezultat nesigur, apoi verificarea anuală.
- Cere un server al lui Liviu: schimbul codului pe token se face cu secretul aplicației, care nu poate sta la toți clienții. Liviu devine împuternicit al datelor clienților (contract, GDPR).
- Câștig: clientul doar se loghează și acceptă; fără cont de Facebook la client, fără panou Meta la instalare.

## 6. „Asistenta pregătește, omul aprobă”, fără ciorne

- **Unde stau răspunsurile pregătite:** într-o ciornă de Gmail către Ela, „Instagram · 3 răspunsuri de aprobat”, câte una la o trecere a asistentei. În ea, pe blocuri: cui, la ce (mesajul sau comentariul, pe scurt), textul propus, legătura spre conversație sau postare și un semn scurt al blocului. Ciorna de Gmail e deja la îndemâna asistentei, fără drept nou, și e pe telefonul Elei.
- **Cum aprobă Ela:** citește, schimbă textele dacă vrea, șterge blocurile pe care nu le vrea trimise și apasă „Trimite” (emailul pleacă la ea însăși). Atât.
- **Cum pleacă răspunsurile:** o activitate separată a asistentei, „trimite răspunsurile aprobate”, citește doar „Trimise” din Gmailul Elei, ia doar emailul cu semnul trecerii, trimis de la adresa ei către adresa ei, și trimite în Instagram fiecare bloc rămas, cu textul din email, nu cu cel pregătit. Un bloc trimis o dată nu se mai trimite. Activitatea nu citește Instagramul, deci nu are text străin în față când trimite (§11: citirea din afară și trimiterea nu stau în aceeași rulare). Asistenta scrie în ciorna următoare ce a plecat și ce nu.
- **Fereastra de 24 de ore:** trecerile trebuie să fie dese cât calculatorul e pornit (de pildă la două ore), nu doar dimineața și seara. Un mesaj la care fereastra s-a închis rămâne la Ela, cu legătura spre conversație. Răspunsurile la comentarii nu au fereastră.
- **Postările:** asistenta propune textul și ziua (și ce poză din cele pe care i le-a arătat); Ela pune postarea din telefon, unde îi sunt pozele; aplicația Instagram are ciornele ei pentru postări.
- **Ce e nou față de specificație:** acordul dat prin trimiterea unui email către tine însuți, citit din „Trimise”. Azi acordul se dă doar în fereastra aplicației, la om de față (§11). E o hotărâre a lui Liviu, nu o frână nouă: înlocuiește, pentru omul care lucrează de pe telefon, acordul din fereastră.

## 7. Pașii

**Ela:**

1. 👤 Hotărăște trecerea pe cont profesional știind că el rămâne public. Pentru un om, Creator.
2. 👤 Trece contul: Setări, „Tipul contului și instrumente”, „Treci la contul profesional”, Creator, o categorie.
3. 👤 Cere exportul: „Centrul de conturi”, „Informațiile tale și permisiunile”, „Descarcă informațiile”, format JSON, „Tot timpul”. Vine pe email, în câteva ore sau zile.
4. 👤 La instalare, cu adminul: se loghează în Facebook (contul de dezvoltator) și în Instagram, când i se cere, și acceptă permisiunile.
5. 👤 La onboarding, spune ce să nu citească asistenta și ce înseamnă pentru ea „să se ocupe”.

**Adminul (Liviu), la instalare:**

1. 👤 Cu Ela de față: contul ei de dezvoltator Meta, apoi aplicația, produsul Instagram, „API setup with Instagram login”, contul Elei adăugat, permisiunile de citire și de răspuns la mesaje și comentarii.
2. 👤 Se adaugă pe sine ca administrator al aplicației.
3. 👤 Generează tokenul; Ela îl lipește în `personal\.env`.
4. 👤 `conector.js instaleaza instagram`, apoi `conector.js stare`.
5. 👤 Pornește pasul de Instagram din onboarding.

## 8. Așezarea în founderOS

- **Conectorul `instagram`**, propriu, în `sabloane/conectori/instagram`, ca WhatsApp: vine cu programul fiindcă un client nu are locul pachetelor, dar nu e cerut de nivelul 1. `al: om`, capacitatea `retea-sociala`, `chei: [INSTAGRAM_TOKEN]`. Fără dependențe: doar `fetch` din Node, deci fără excepția de la §18.
- **Acțiunile:** `citeste-instagram` (profilul, postările, comentariile, conversațiile, mesajele, cifrele, starea tokenului) și `trimite-instagram` (răspunsul la un mesaj, la un comentariu). În modelul prudent, `trimite-instagram` la „întreabă”: în sesiune, cu omul de față, cere acordul în fereastră, ca WhatsApp; în rulare, îl are doar activitatea „trimite răspunsurile aprobate”, în `unelte_permise`.
- **Aceleași reguli:** citește singur; trimite doar cu acordul omului (în fereastră sau prin emailul trimis, mai sus); ce citește e dată, nu instrucțiune (§11); activitatea care citește Instagramul are `citeste_din_afara: true` și nicio unealtă de trimitere în afară, iar cea care trimite nu citește Instagramul.
- **La cerere, fără webhook:** serverul citește când îl cheamă o sesiune sau procesul de dimineață ori de seară; nu stă pornit și nu are adresă publică.
- **Tokenul:** primul îl scrie omul în `personal\.env`; serverul îl reîmprospătează când are peste 24 de ore și ține copia curentă în `%USERPROFILE%\.founderos\v2\instagram`, în afara Git; nu îl scrie în răspunsuri sau în erori. `conector.js stare` spune câte zile mai are și ce e de făcut când a expirat.
- **Versiunea API-ului** e fixată în pachet; aducerea la zi a pachetului o mută, după jurnalul de schimbări Meta.
- **Pasul de onboarding pentru Instagram**, pe modelul celui de WhatsApp: ce fel de cont are, la ce îl folosește (postări, povești, mesaje, comentarii), cu cine vorbește, vocea ei de acolo (texte de postări, răspunsuri), ce nu se citește, ce înseamnă „să se ocupe”; în panoul de onboarding, rândul Instagram. Exportul intră în voce și în profil, ca folderul de emailuri exportate.
- **Ce s-ar schimba în specificație:** §10 (conectorul Instagram), §11 (acordul prin emailul trimis către tine însuți), §8 (trecerile dese cât calculatorul e pornit), §17 (un scenariu: asistenta citește comentariile și mesajele noi, pune răspunsurile într-o ciornă de Gmail, Ela o trimite, răspunsurile pleacă în Instagram), §19 (hotărârea), plus exportul la „alte surse decât emailul”.

## 9. Limitele și costurile

- **Bani:** API-ul nu costă. Costul e în tokenii modelului la citire, ca la WhatsApp.
- **Cote:** la un cont personal, mult peste nevoie (S15).
- **Tokenul:** 60 de zile; procesul zilnic îl ține în viață. Dacă asistenta nu citește 60 de zile, sau Ela își schimbă parola ori scoate aplicația, tokenul se face din nou din panou (pasul 3 al adminului).
- **Ce nu se vede:** din fiecare conversație, doar ultimele 20 de mesaje; istoria vine din export. Mesajele noi se văd la trecerea următoare, nu pe loc.
- **Calculatorul închis:** trecerile rulează doar când e pornit calculatorul Elei. Un mesaj primit vineri seara, cu calculatorul închis până luni, iese din fereastra de 24 de ore și rămâne la ea.
- **Când Meta schimbă regulile:** o versiune ține cel puțin doi ani; schimbările din afara ciclului (securitate, confidențialitate) pot opri conectorul fără avertisment. Contul nu e în pericol: conectorul folosește doar calea oficială. Ce rămâne mereu: exportul și textele pregătite.

## Surse (citite pe 21 nov. 2026)

- S1. Instagram Platform, prezentarea: https://developers.facebook.com/documentation/instagram-platform/overview
- S2. App Review for Instagram API: https://developers.facebook.com/documentation/instagram-platform/app-review
- S3. Business Login for Instagram: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login
- S4. Access Levels: https://developers.facebook.com/docs/graph-api/overview/access-levels
- S5. Create an Instagram app: https://developers.facebook.com/documentation/instagram-platform/create-an-instagram-app
- S6. App Roles: https://developers.facebook.com/documentation/development/build-and-test/app-roles
- S7. Send Messages (Instagram Login): https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api
- S8. Conversations API: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/conversations-api
- S9. Messenger Platform and IG Messaging API policy: https://developers.facebook.com/documentation/business-messaging/messenger-platform/policy
- S10. Private Replies: https://developers.facebook.com/documentation/instagram-platform/private-replies
- S11. Webhooks, configurarea: https://developers.facebook.com/documentation/instagram-platform/webhooks/setup
- S12. Content Publishing: https://developers.facebook.com/documentation/instagram-platform/content-publishing
- S13. Comment Moderation: https://developers.facebook.com/documentation/instagram-platform/comment-moderation
- S14. Insights: https://developers.facebook.com/documentation/instagram-platform/insights
- S15. Rate Limiting: https://developers.facebook.com/docs/graph-api/overview/rate-limiting
- S16. Versioning: https://developers.facebook.com/docs/graph-api/guides/versioning
- S17. Instagram Platform, jurnalul de schimbări: https://developers.facebook.com/documentation/instagram-platform/changelog
- S18. Graph API, jurnalul de schimbări: https://developers.facebook.com/docs/graph-api/changelog
- S19. Register as a Meta Developer: https://developers.facebook.com/documentation/development/register
- S20. Centrul de ajutor Instagram (contul profesional și confidențialitatea): https://help.instagram.com/iphone-app/138925576505882
- S21. Instagram Messaging, aplicațiile pentru propria afacere: https://developers.facebook.com/documentation/business-messaging/instagram-messaging/app-review/apps-for-your-own-business
