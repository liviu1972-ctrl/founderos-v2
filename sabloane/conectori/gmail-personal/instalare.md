# Instalarea

Conectorul leagă al doilea cont Gmail al omului, cel personal; Gmail-ul de lucru rămâne pe conectorul din contul Claude. E un server făcut de noi, care rulează pe calculatorul omului și cheamă serverul MCP Gmail al Google, cu un client Google făcut de om, o dată, în contul lui personal (cam 10 minute, cu adminul alături). Scriptul de instalare al nivelului 1 face pașii 4–7 singur, după ce omul răspunde „d” la întrebarea despre Gmail-ul personal.

Pașii (pagina Google și numele butoanelor, după ghidul Google „Configure the Gmail MCP server”, citit pe 7 dec. 2026; se fixează la proba pe viu):

1. În browser, deschide o fereastră privată (Ctrl+Shift+N în Chrome) și intră în ea doar cu contul Gmail personal, nu cu cel de lucru: clientul Google se poate folosi doar de contul care l-a făcut.
2. În aceeași fereastră, deschide `https://console.cloud.google.com/auth/overview/personal?apis=ws,wsmcp,tasksmcp&clientType=desktop&isAgent=true` și apasă „Set up personal mode”. La „Select Project”, apasă „Create a new project” și completează ce cere pagina.
3. La „Application type” alege „Desktop app” (dacă pagina arată „Web application”, o schimbi), scrie la „Name” `founderOS`, verifică să fie bifat „Use this client for an AI-powered agent”, bifează „I agree to the Google API Services: User Data Policy.” și apasă „Continue”. Pagina pornește singură API-ul Gmail și serverul MCP Gmail.
4. Copiază „Client ID” și „Client Secret” și lipește-le în fereastra scriptului de instalare, când le cere. Fără script, le scrii în `C:\founderos\personal\.env`, pe două rânduri: `GMAIL_PERSONAL_CLIENT_ID=<Client ID>` și `GMAIL_PERSONAL_CLIENT_SECRET=<Client Secret>`. Nu închide pagina până nu le-ai lipit: secretul s-ar putea să nu se mai arate.
5. Fără script, în PowerShell: `node C:\founderos\program\conector.js instaleaza gmail-personal --loc C:\founderos\personal`. Serverul se înregistrează în aplicația Claude.
6. Fără script, în același PowerShell: `node C:\founderos\personal\conectori\gmail-personal\server\autorizare.js conecteaza --cont <adresa personală>`. Se deschide pagina Google: alegi contul personal, apeși „Continue” (sau „Continuă”) și bifezi tot ce cere accesul la Gmail. Pagina spune „Gata”, iar PowerShell scrie „Legat”.
7. Verifică: `node C:\founderos\program\conector.js stare` arată rândul `gmail-personal` „conectat”, cu „legat: <adresa personală>” sub el.
8. Închide aplicația Claude și deschide-o din nou: asistentul vede Gmail-ul personal din sesiunea următoare. Îi spui: „<Asistentul>, hai să verificăm Gmail-ul personal”; el încearcă o căutare și o notează.

Dacă Legăturile arată „Gmail personal: de reconectat” (parola contului schimbată sau accesul retras din contul Google), apeși „Reconectează” acolo, sau rulezi din nou pasul 6. Retragerea de tot: `autorizare.js deconecteaza`, apoi `conector.js scoate gmail-personal`.
