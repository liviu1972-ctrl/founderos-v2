---
id: founderos-v2-gmail-personal
date: 2026-12-07
status: working
scope: os/founderos
---

# Al doilea cont Gmail: conectorul `gmail-personal`

Hotărât de Liviu pe 7 dec. („cel mai bine e să te apuci de treabă să facem acest conector”), după a doua opinie cerută la alt model. Rândul din [propuneri](propuneri.md) (7 dec.) are motivele și sursele; aici e imaginea întreagă: ce e, unde stă, cine ce face, scenariile și lista de lucru.

## 1. Problema și hotărârea

Conectorul Gmail din Claude leagă un singur cont Google; al doilea îl înlocuiește pe primul (`anthropics/claude-code#100407`, deschisă). Mulți oameni au, pe lângă adresa de lucru, un Gmail personal.

**Hotărârea:** Gmail-ul de lucru rămâne pe conectorul din Claude. Gmail-ul personal intră printr-un conector propriu, `gmail-personal`, un server MCP local care cheamă **serverul MCP oficial Gmail al Google** (`https://gmailmcp.googleapis.com/mcp/v1`). Nu IMAP: Google cere, de la 1 feb. 2027, ca agenții externi să treacă prin MCP-ul lui, iar parola de aplicație dă acces la tot contul și se revocă la schimbarea parolei.

## 2. Ce vede omul

- La instalare, scriptul îl întreabă: „Ai și un Gmail personal pe care să-l vadă asistentul?” Dacă da, adminul face cu el, în browser, proiectul Google (cam 10 minute), iar omul acceptă o dată, în pagina Google, accesul.
- În chat, asistentul caută și citește în ambele conturi și spune din care e un email („în Gmail-ul personal, de la…”). Răspunde din contul din care a venit firul.
- O trimitere din contul personal cere acordul, ca la cel de lucru; către el însuși pleacă fără întrebare.
- În aplicație, la „Legăturile”, apare rândul „Gmail personal”: legat, cu adresa, sau „de reconectat”, cu butonul care deschide din nou pagina Google.

## 3. Piesele

**Pachetul** `sabloane/conectori/gmail-personal/` (vine cu programul, ca WhatsApp; nu e cerut de nivelul 1):
- `pachet.yaml`: `id: gmail-personal`, `forma: propriu`, `al: om`, `capacitati: [email]`, `server: gmail-personal`, `chei: [GMAIL_PERSONAL_CLIENT_ID, GMAIL_PERSONAL_CLIENT_SECRET]`. Id-ul `gmail` e al conectorului de cont și nu se refolosește (§10: un id, un singur pachet).
- `actiuni.yaml`: aceleași acțiuni ca la `conectori/gmail` (`citeste-email`, `organizeaza-email`, `scrie-ciorne`, `trimite-email`, `sterge-definitiv` dacă există unealta), deci aceleași drepturi din `drepturi.yaml` și aceleași `unelte_permise` în procesele de dimineață și de seară, fără schimbare acolo.
- Uneltele: lista fixă din pachet, luată din `tools/list` al serverului Google la proba pe viu și ținută pe versiune (`verifica` cere ca serverul să-și arate uneltele fără token). Numele sunt ale Google, aceleași ca la conectorul de cont. Fără `create_filter` și fără setări: un filtru e o regulă permanentă, iar dreptul `gmail.settings.basic` nu se cere.
- `server/server.js`: MCP pe stdio, cu `fetch` spre Google (Streamable HTTP); doar ce are Node, fără biblioteci și fără excepția din §18.
- `server/autorizare.js` (comanda `conecteaza`, ca `asociaza` la WhatsApp): client OAuth Desktop, întoarcerea pe `127.0.0.1` la un port liber, PKCE, `access_type=offline`. Drepturile cerute: `openid email gmail.readonly gmail.compose gmail.modify`.
- Tokenul de reîmprospătare și adresa contului stau în `%USERPROFILE%\.founderos\v2\gmail-personal\token.json`, în afara Git, ca datele WhatsApp; tokenul de acces doar în memorie. `stare.json` alături: ultima chemare reușită, ultima eroare (de pildă `invalid_grant`). Niciun token în răspunsuri, erori sau jurnal (testul cheii-capcană).
- `fisa.md`, `instalare.md` (pașii numerotați de mai jos), `istoric.md`, `teste/`.

**Acordurile, în două straturi:**
1. Ale noastre, neschimbate: `trimite-email` la „întreabă”, fereastra aplicației, paza pe destinatar (§11).
2. Ale Google: serverul Google cere el acordul omului, cu un formular (`approval_choice`: „Allow once”, „Always allow this tool”, „Don't allow”): la trimiteri și la cele două `apply_sensitive_*` mereu, la citire (`search_threads`, `get_thread`, `get_message`) când sunt emailuri de la alții. Aflat la proba pe viu din 7 dec. (conectorul 0.2.0): Google vrea MCP-ul fără sesiune, protocolul 2026-07-28 (ghidul Google, https://developers.google.com/workspace/guides/mcp-elicitation). Pe cel vechi, cu sesiune, trata clientul ca fără formular și omitea emailurile („DATA_PROTECTION_POLICY”). Pe forma nouă:
   - fiecare POST are antetele `Authorization`, `Content-Type: application/json`, `Accept: application/json, text/event-stream`, `MCP-Protocol-Version: 2026-07-28`, `Mcp-Method` și, la `tools/call`, `Mcp-Name` (altfel, -32020 „Header mismatch”); fiecare cerere are în `params._meta` versiunea, clientul și capacitatea de formular (`{ elicitation: { form: {} } }`), altfel -32602. Nu există `initialize` și nici sesiune;
   - acordul vine ca rezultat `resultType: "input_required"`, cu `inputRequests` (formularul, ca `elicitation/create`) și `requestState`; se dă repetând `tools/call` cu același nume, aceleași argumente, `requestState` întors întocmai și `inputResponses: { approval_choice: { action: "accept", content: { approval_choice: "ALLOW_ONCE" } } }` (sau `{ action: "decline" }` / `{ action: "cancel" }`, fără `content`, pe care Google le ia ca „Don't allow”). Răspunsul final are `resultType: "complete"`; un refuz e un rezultat cu `isError` (`UserDeniedAction`), la fel o blocare a adminului (`AdminPolicyBlock`);
   - în sesiunea cu omul, serverul local cheamă `/mcp/v1` și trece formularul la Claude Code pe stdio, ca cerere `elicitation/create`, cu un rând al nostru în față („Google cere acordul tău pentru Gmail-ul personal:”); textul Google poartă subiecte de emailuri și e dată, nu instrucțiune. Alegerile merg ca `oneOf` cu `const` și `title` de la protocolul 2025-11-25 (specificația MCP a scos `enumNames`), ca `enum` cu `enumNames` înainte. Răspunsul omului se duce înapoi la Google în aceeași chemare;
   - într-o rulare fără om (ceasul), sau la un client fără formular, cheamă `/mcp/v1self`, unde lipsesc trimiterile și `apply_sensitive_*`. Formularul se declară și aici: fără el, Google nu ține seama de „Always allow this tool” și omite emailurile pe tăcute; cu el, spune limpede când vrea acordul. Nu are cine răspunde, deci serverul nu inventează un răspuns: agentul primește „Google cere acordul omului pentru <unealtă>…”, `stare.json` primește `acord_cerut: { unealta, la }` (fără nimic din emailuri), iar rularea merge mai departe. Legăturile arată „Gmail personal: așteaptă acordul tău” până când o chemare a aceleiași unelte se încheie;
   - de aceea, la legare, asistentul face o căutare de probă, iar omul alege „Always allow this tool” pentru citire (`search_threads`, `get_thread`, `get_message`); la trimiteri alege ce vrea, acordul nostru din fereastră rămâne oricum.

**Paza pe destinatar** (`adaptoare/claude/paza-email.js`, `actiuni.js` `pazite`): azi ține doar conectorii de cont. Se lărgește la orice conector cu capacitatea `email` și acțiunea `trimite-email`. Câmpurile destinatarilor (`to`, `cc`, `bcc`, `draftId`) se confirmă pe `tools/list` real. Fără hook nou.

**Rulările fără om:** citesc și Gmail-ul personal, prin `/mcp/v1self`. Uneltele lui de trimitere nu se dau în rulări: rezultatul către om pleacă tot prin Gmail-ul de lucru (§10, „Canalele către om”). Un token căzut nu blochează rularea (ca S93): ce nu s-a putut citi se spune.

**Adresele omului:** adresa personală intră în adresele lui (`destinatari.js eu --email`), deci un email către el însuși, din oricare cont, pleacă fără întrebare.

**Legăturile** (`nucleu/starea-legaturilor.js`): azi un conector propriu are rând doar dacă are ușă sau e WhatsApp. Se adaugă ramura pentru `gmail-personal`, citită fără model din `token.json` și `stare.json`: „Legat · adresa”, „De reconectat” (cu „Reconectează”, care pornește `conecteaza` pe calculatorul omului) sau „Neinstalat”. Pagina tratează azi orice alt fel ca „în contul Claude”: e o schimbare de contract (versiune nouă).

**Profilul** („Uneltele”, mereu patru rânduri în contract): fără rând nou; rândul emailului spune ambele adrese, dacă se poate fără a schimba forma; altfel, versiune de contract.

**Îndrumările asistentului:** două conturi de email; caută în amândouă când omul nu spune unde; spune din care cont e un email; răspunde din contul firului; nu amestecă emailurile personale în lucrul organizației (sertarul personal). Onboarding-ul: rândul conectorului după Gmail; la R0, și adresa personală; o întrebare „ce să nu citesc din Gmail-ul personal”, scrisă în regulile locului personal. Vocea și inventarul rămân din contul de lucru, dacă omul nu cere altfel.

## 4. Instalarea

**Scriptul nivelului 1** (`instalare/instaleaza-founderos.ps1`), după adresa Google: „Ai și un Gmail personal pe care să-l vadă asistentul? (d/n)”. La „da”: adresa; scriptul deschide pagina Google „Personal mode”, spune ce se apasă, cere ID-ul și secretul clientului și le scrie în `personal\.env`; rulează `conector.js instaleaza gmail-personal` și `conecteaza`. La „nu”, se poate face oricând după, din `instalare.md`.

**Pasul nou** în `nucleu/instalare.js` (NIVEL_1), opțional, după „Emailul legat”: „Gmailul personal legat”, ca pasul de WhatsApp. Nota lui, cu `instaleaza.js noteaza gmail-personal`.

**Pașii, pentru om și admin** (cei exacți, probați pe viu pe 7 dec., sunt în `instalare.md` al pachetului; aflat la probă: Google Cloud cere verificarea în doi pași pe contul personal din 12 iulie 2026, iar secretul clientului se arată o singură dată, altfel „Add secret”):
1. 👤 În browser, logat în contul Gmail personal (nu în cel de lucru): pagina Google Cloud „Personal mode”, tipul aplicației „Desktop”, „Use this client for an AI-powered agent”, acceptă termenii.
2. 👤 Copiază ID-ul și secretul clientului (secretul nu se mai arată după ce închizi fereastra) și le lipește când le cere scriptul.
3. 👤 Dacă pagina cere, pornește în proiect API-ul Gmail și serverul MCP Gmail (se confirmă la probă).
4. 👤 În pagina Google deschisă de `conecteaza`: alege contul personal și acceptă.
5. 👤 `node C:\founderos\program\conector.js stare`: rândul `gmail-personal` e legat, cu adresa.

## 5. Scenariile (§17)

Pe fictiv: Ilinca Marin, cu Gmail-ul de lucru simulat, „ilinca.personal” pe serverul Google simulat.

- *S139. Al doilea cont, la instalare.* Ilinca răspunde „da” la întrebarea scriptului; după pași, `conector.js stare` arată `gmail-personal` legat, cu adresa, iar pasul „Gmailul personal legat” e bifat.
- *S140. Căutarea în ambele conturi.* „Ce mi-a scris Dan săptămâna asta?”: asistentul caută în amândouă și spune din care cont e fiecare email.
- *S141. Răspunsul din contul firului.* Un fir din Gmail-ul personal primește răspuns din Gmail-ul personal, cu acordul Ilincăi în fereastră.
- *S142. Către ea însăși.* Un email din contul personal către adresa ei de lucru pleacă fără fereastră; către un străin, paza cere acordul (în sesiune) sau refuză (fără om).
- *S143. Rularea de dimineață.* Rezumatul cuprinde și Gmail-ul personal, citit prin `/mcp/v1self`; trimiterea rezultatului merge tot pe canalele ei, prin Gmail-ul de lucru.
- *S144. Tokenul căzut.* Ilinca își schimbă parola Google: rularea nu se blochează și spune că Gmail-ul personal n-a putut fi citit; „Legăturile” arată „De reconectat”; „Reconectează” deschide pagina Google, iar după acord rândul e din nou legat.
- *S145. Acordul Google.* La legare, asistentul face o căutare de probă: formularul Google apare în aplicație, cu rândul nostru în față; Ilinca alege „Always allow this tool”, iar căutările următoare nu mai cer acord. O trimitere arată și ea formularul; „Don't allow” (sau închiderea lui) o oprește. Într-o rulare de dimineață, înainte de acord, citirea Gmail-ului personal nu se face, rezultatul spune ce are de făcut, iar Legăturile arată „așteaptă acordul tău”.
- *S146. Cheia-capcană.* Secretul clientului și tokenurile nu apar în niciun răspuns, eroare, jurnal sau pagină.

## 6. Lista de lucru

Construcția (cu teste pe un Google simulat: serverul de tokenuri și serverul MCP cu formularul de acord, pe `127.0.0.1`):
1. Pachetul `sabloane/conectori/gmail-personal` (pachet, acțiuni, fișă, instalare, istoric), trecut de `pachet.js verifica`.
2. Serverul: lista fixă de unelte, chemarea Google prin `fetch`, alegerea `/mcp/v1` sau `/mcp/v1self`, trecerea formularului de acord, reîmprospătarea tokenului, `stare.json`.
3. Autorizarea: `conecteaza`, cu PKCE și întoarcerea pe `127.0.0.1`.
4. Paza pe destinatar și regulile: lărgirea la conectorii proprii cu `trimite-email`; uneltele de trimitere ale lui nu intră în rulări.
5. Legăturile: rândul „Gmail personal”, „Reconectează”; contractul și pagina.
6. Profilul: rândul emailului cu ambele adrese.
7. Instalarea: întrebarea din `.ps1`, scrierea în `.env`, pasul din `nucleu/instalare.js`, nota.
8. Îndrumările asistentului și onboarding-ul (două conturi, adresa a doua, ce nu se citește).
9. Specificația: §10 (conectorul), §11 (paza lărgită), §14 (rândul verificării), §17 (S139–S146), §19 (hotărârea 99), §20 (facturarea din aprilie 2027), §22 (nivelul 1 și tabelul pașilor).
10. Testele: ale pachetului, S139–S146, cele existente lărgite (`conectori`, `paza-email`/`destinatari`, `starea-legaturilor`, `instalare`, `logica` din pagină).

Proba pe viu (o fac eu, după pașii lui Liviu):
11. `tools/list` real: numele, câmpurile destinatarilor, ce lipsește pe `/mcp/v1self`; lista din pachet se aliniază.
12. Clientul Desktop din Personal mode primit de serverul MCP; tokenul ține după repornire și după o oră.
13. Căutare, citire, ciornă, trimitere către sine; formularul Google în aplicație; o rulare `claude -p` pe `/mcp/v1self`.
14. Revocarea accesului din contul Google: rândul „De reconectat” și reconectarea.

Pașii lui Liviu, pentru probă:
15. 👤 Un cont Gmail pentru probă (unul de test sau cel personal, cum hotărăște) și pașii 1–4 de la instalare, pe acel cont.

De urmărit:
16. Facturarea MCP de la 1 aprilie 2027 („billed from the first request”): dacă proiectul omului va cere un cont de facturare și cât costă. Se verifică în martie 2027.
17. Cererea `anthropics/claude-code#100407`: dacă Claude ajunge să lege două conturi Google, conectorul rămâne doar pentru rulările fără om sau se scoate.

## 7. Ce are v1

Nimic: niciun IMAP, niciun Gmail API, niciun OAuth. Modelele sunt în v2: WhatsApp (pachet livrat cu programul, date în profil, comanda de asociere), SweetProcess (cheie în `.env`, `fetch`, Google simulat la teste) și proiectul Instagram ([instagram.md](instagram.md): tokenul reîmprospătat, aplicația făcută la client).
