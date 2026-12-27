# Ceasul în cloud

Când omul spune „Pornește ceasul în cloud pentru <loc>”, „Repară ceasul în cloud pentru <loc>” sau „Oprește ceasul din cloud pentru <loc>”. În aplicație nu e un buton de oprire: Legăturile îi spun omului să ți-o ceară ție. Cererea lui, scrisă, e acordul. Nu e pas al onboardingului și nu îl propui tu.

## Pornirea

1. Rulezi `node <program>/ceas.js cloud --loc <calea locului>`. Comanda tipărește verificările, programarea, pașii și rândurile „De spus omului”. Ea e sursa: dacă spune altceva decât pagina aceasta, urmezi comanda.
2. Repari verificările cu „NU”. Ce ține de contul omului (GitHub, conectorii) îi dai lui, pas cu pas, câte unul.
3. Faci programarea cu unealta de programări a aplicației, întocmai cum o dă comanda: numele, ora, modelul, un singur depozit, doar conectorii numiți, mesajul literă cu literă.
4. Dacă aplicația refuză programarea, nu încerci a doua oară la fel. Îi spui omului refuzul și pasul care lipsește. La „repo_access_denied”: github.com/settings/installations → „Configure” la aplicația Claude → „Repository access” → adaugă depozitul locului → „Save”.
5. Abia după ce programarea există, pui comutatorul: `node <program>/ceas.js ceas --cloud da --loc <calea locului>`. Pus fără programare, ce e al cloudului nu mai rulează nicăieri.
6. Pornești o bătaie de probă a programării și îi citești jurnalul.
7. Muți programarea de pe calculator să bată pe la minutul 25, după pasul din `ceas.js cloud` (minutul din cron îl alegi după ora la care bate de fapt).
8. Îi spui omului ce a mers și rândurile „De spus omului”, pe scurt.

## Repararea

Rulezi aceeași comandă de la pasul 1 și repari ce arată cu „NU”. De obicei s-a rupt legătura contului cu GitHub sau programarea e oprită.

## Oprirea

`node <program>/ceas.js ceas --cloud nu --loc <calea locului>`. Comanda trimite oprirea pe GitHub pe loc; dacă nu ajunge, o dă înapoi și spune de ce, iar tu îi spui omului. Calculatorul ia iar tot. Programarea rămâne în cont; unealta nu o poate șterge, o șterge omul la claude.ai/code/routines.

## De știut

- O organizație are un singur ceas: în contul administratorului agenților („contul comun”) sau în contul organizației, dacă are unul („contul organizației”). Programarea o face administratorul. Dacă omul tău nu e acela, îi spui cine e și nu faci programarea; `ceas.js cloud` îi spune în ce cont.
- O rutină făcută cu tine e a omului, în locul lui personal; una făcută cu un rol al organizației e a organizației, pe ceasul ei.
- Din cloud, rezultatul unei rulări ajunge la om doar pe email și pe placa ta.
- Ce cere WhatsApp, al doilea Gmail sau verificarea de securitate rămâne pe calculator: al administratorului agenților sau, la un asistent cu altă gazdă, al gazdei lui.
- Programarea de pe calculator nu se șterge: ia ce cere calculatorul și locurile fără cloud. Bate pe la minutul 25 (pasul 7).
