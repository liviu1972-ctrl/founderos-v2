# Instalarea

Conectorul e un server făcut de noi, care rulează pe calculatorul tău, cu o bibliotecă instalată la tine (versiuni fixate). Nu are chei: legătura cu WhatsApp e o asociere, ca la WhatsApp Web.

Fără nicio comandă: programul de instalare founderOS (`instaleaza-founderos.cmd`, dublu clic) întreabă „Vrei și WhatsApp-ul pe acest calculator?”. La „d”, instalează conectorul și deschide fereastra cu codul QR (pașii 3–4 de mai jos), apoi spune ce urmează. Pornit din nou, sare peste ce e făcut. După prima instalare, când WhatsApp închide legătura: în aplicația founderOS, jos în meniu, „Legăturile” → WhatsApp → „Asociază”.

De mână, pentru admin:

1. Deschide Terminalul în `C:\founderos\personal` și scrie: `node C:\founderos\program\conector.js instaleaza whatsapp`. Programul spune ce face, instalează biblioteca în `%USERPROFILE%\.founderos\v2\whatsapp\_lib` (un minut, cu internet) și înregistrează serverul în aplicația Claude.
2. În același Terminal scrie: `node C:\founderos\personal\conectori\whatsapp\server\whatsapp.js asociaza`. Se deschide o fereastră Chrome cu WhatsApp Web și un cod QR.
3. Pe telefon, deschide WhatsApp, apasă pe cele trei puncte (Android) sau pe „Setări” (iPhone), apoi pe „Dispozitive asociate” și pe „Asociază un dispozitiv”.
4. Scanează cu telefonul codul QR din fereastra Chrome. Așteaptă să apară în fereastră lista conversațiilor, apoi închide fereastra (nu se închide singură). Terminalul scrie „Asociat”, apoi progresul sincronizării (câteva minute; telefonul rămâne pornit și conectat) și „Gata”. Dacă ai închis fereastra prea devreme, Terminalul spune că asocierea nu s-a prins: reiei pasul 2.
5. Închide aplicația Claude și deschide-o din nou.
6. Verifică: `node C:\founderos\personal\conectori\whatsapp\server\whatsapp.js stare` arată „starea: la_zi”, iar `node C:\founderos\program\conector.js stare` arată `whatsapp` „conectat” și „asociat”.
