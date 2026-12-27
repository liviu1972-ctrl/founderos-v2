# Instalarea

Cel mai simplu: dublu clic pe `instaleaza-gmail-secundar.cmd`, în `C:\founderos\program\instalare\`. Programul te duce prin pașii de mai jos, câte unul, scrie cheile în `.env`, instalează conectorul și îl leagă; pornit a doua oară, sare peste ce e făcut. Pașii de aici sunt pentru cine nu folosește programul.

Conectorul leagă al doilea cont Gmail al omului, Gmail-ul secundar (personal sau tot de lucru); Gmail-ul de lucru rămâne pe conectorul din contul Claude. E un server făcut de noi, care rulează pe calculatorul omului și cheamă serverul MCP Gmail al Google, cu un client Google făcut de om, o dată, în contul secundar (cam 10 minute, cu adminul alături).

Pașii (probați pe viu pe 7 dec. 2026, pe un cont Gmail vechi):

1. În browser, intră doar cu contul Gmail secundar, nu cu cel de lucru (o fereastră privată, Ctrl+Shift+N în Chrome, e cea mai sigură): clientul Google se poate folosi doar de contul care l-a făcut.
2. Contul secundar trebuie să aibă verificarea în doi pași: din 12 iulie 2026, Google Cloud nu se deschide fără ea („Google Cloud access blocked”). Dacă pagina de la pasul 3 arată asta, apeși „Enable MFA”, pornești verificarea în doi pași (de obicei telefonul și un cod prin SMS), apoi reîncarci pagina după un minut sau două.
3. În aceeași fereastră, deschide `https://console.cloud.google.com/auth/overview/personal?apis=ws,wsmcp,tasksmcp&clientType=desktop&isAgent=true`. Pagina „Personal mode onboarding” vine completată: „Create a new project”, „Desktop app”, bifa „Use this client for an AI-powered asistent”.
4. La „Name” scrie `founderOS`, bifează „I agree to the Google API Services: User Data Policy.” și apasă „Continue”.
5. Apare fereastra cu „Client ID” și „Client Secret”. **Nu o închide** până nu le-ai lipit: secretul nu se mai arată. Le lipești în fereastra programului de instalare, când le cere. Fără program, le scrii în `C:\founderos\personal\.env`, pe două rânduri: `GMAIL_SECUNDAR_CLIENT_ID=<Client ID>` și `GMAIL_SECUNDAR_CLIENT_SECRET=<Client Secret>`. Dacă fereastra s-a închis: `https://console.cloud.google.com/auth/clients`, clientul `founderOS`, „Client ID” se copiază de acolo, iar la „Client secrets” apeși „Add secret” și îl copiezi pe cel nou, pe loc.
6. Fără program, în PowerShell: `node C:\founderos\program\conector.js instaleaza gmail-secundar --loc C:\founderos\personal`. Serverul se înregistrează în aplicația Claude.
7. Fără program, în același PowerShell: `node C:\founderos\personal\conectori\gmail-secundar\server\autorizare.js conecteaza --cont <adresa secundară>`. Se deschide pagina Google: alegi contul secundar, apeși „Continue” (sau „Continuă”) și bifezi tot ce cere accesul la Gmail. Pagina spune „Gata”, iar PowerShell scrie „Legat”.
8. Verifică: `node C:\founderos\program\conector.js stare` arată rândul `gmail-secundar` „conectat”, cu „legat: <adresa secundară>” sub el.
9. Închide aplicația Claude și deschide-o din nou: asistentul personal vede Gmail-ul secundar din sesiunea următoare. Îi spui, în chatul locului personal: „<Asistentul personal>, hai să verificăm Gmail-ul secundar”; el face o căutare de probă.
10. Google cere atunci acordul tău, într-un formular al lui, în aplicație („Allow this app to use search_threads?”). Alegi „Always allow this tool”: altfel asistentul personal nu poate citi Gmail-ul secundar în rutinele care rulează fără tine (rutina „Emailul secundar”, pentru pagina dimineții). La fel, prima dată când deschide un fir sau un mesaj (`get_thread`, `get_message`). Pentru trimiteri alegi ce vrei: acordul tău din fereastra aplicației rămâne oricum.

Dacă Legăturile arată „Gmail secundar: așteaptă acordul tău”, o rulare fără tine a dat de formularul Google: deschizi un chat și ceri asistentului personal o căutare în Gmail-ul secundar, apoi alegi „Always allow this tool”.

Dacă Legăturile arată „Gmail secundar: de reconectat” (parola contului schimbată sau accesul retras din contul Google), apeși „Reconectează” acolo, sau rulezi din nou pasul 7. Retragerea de tot: `autorizare.js deconecteaza`, apoi `conector.js scoate gmail-secundar`.
