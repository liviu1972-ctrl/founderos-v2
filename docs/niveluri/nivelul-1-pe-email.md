---
id: founderos-nivelul-1-pe-email
date: 2026-11-23
status: working
scope: os/founderos
---

# Instalarea founderOS, nivelul 1: pașii, pentru email

Varianta de trimis pe email a [ghidului adminului](nivelul-1.md), cu programul de instalare (`instalare.zip`, folderul `instalare` din program). Se deschide pe calculatorul clientului; comenzile se copiază de aici și se lipesc în PowerShell, fiecare pe un singur rând, fără să fie schimbate.

## Înainte (verificat cu o zi înainte)

- Clientul are cont Claude cu abonament (adresa și parola le scrie el).
- Clientul are cont GitHub și a acceptat invitația la repo-ul programului (emailul de la GitHub, „Accept invitation”).
- Emailul și calendarul lui sunt la Google (Gmail sau Google Workspace).
- Telefonul cu WhatsApp la îndemână, dacă îl vrea legat.

## Pașii

**1. Aduci programul de instalare.** Descarci `instalare.zip` pe calculatorul clientului. Clic dreapta pe el, „Properties”, jos bifezi „Unblock” (dacă apare), „OK”. Apoi clic dreapta, „Extract All”, alegi Desktop și apeși „Extract”. Deschizi folderul până vezi programele de instalare, între ele `instaleaza-founderos.cmd`, `instaleaza-founderos.ps1`, `instaleaza-slack.cmd` și `instaleaza-gmail-secundar.cmd`.

**2. Verifici întâi, fără să instalezi nimic** (dacă vrei). În folderul cu cele patru fișiere, dai clic în bara de adresă din Explorer, scrii `powershell` și apeși Enter. În fereastra care se deschide lipești (clic dreapta sau Ctrl+V) și apeși Enter:

```
.\instaleaza-founderos.cmd -DoarVerifica
```

Programul spune ce a găsit pe calculator (cu versiunea) și ce ar face; nu instalează și nu schimbă nimic. La sfârșit apeși o tastă și închizi fereastra.

**3. Pornești instalarea.** Dublu clic pe `instaleaza-founderos.cmd`.
- Dacă Windows arată „Windows protected your PC”: „More info”, apoi „Run anyway”.
- Când Windows întreabă dacă îngădui schimbări, apeși „Da”.

**4. Lași programul să lucreze.** Instalează Git, Node.js, aplicația Claude și comanda Claude Code; ce e deja instalat nu atinge. Comanda Claude Code se descarcă fără bară de progres, de la un minut la zece: nu da clic în fereastră cât lucrează (clicul o îngheață; Enter o dezgheață).

**5. GitHub.** La „programul founderOS” se deschide o fereastră GitHub: clientul intră cu contul lui GitHub și apasă „Authorize”.

**6. Întrebările.** Le scrii direct în fereastră, fiecare urmată de Enter:
- numele întreg al clientului (de exemplu: Ilinca Marin);
- adresa lui de Google;
- dacă are și un al doilea cont Gmail pe care să-l citească asistentul (`d` sau `n`; la `d`, adresa lui);
- dacă vrea și WhatsApp-ul pe acest calculator (`d` sau `n`; telefonul lui, la îndemână);
- numele asistentului (de exemplu: Ada);
- cum vorbește asistentul („caldă, cu umor”), sau doar Enter: atunci întreabă asistentul, la onboarding.

La sfârșit vezi lista nivelului 1 (`[x]` făcut, `[ ]` rămas) și paragraful „Ce faci acum”. La `d` pentru WhatsApp, programul continuă cu el, în aceeași fereastră: instalează conectorul (un minut, cu internet), apoi deschide o fereastră Chrome cu un cod QR. Clientul îl scanează din WhatsApp, la „Dispozitive asociate”, „Asociază un dispozitiv”, așteaptă să apară în fereastră lista conversațiilor și închide fereastra. Programul scrie „Asociat”, apoi mersul sincronizării (câteva minute, cu telefonul pornit) și „Gata”.

Dacă programul se oprește: scrie ce lipsește și ce ai de făcut. Faci ce scrie, apoi dublu clic din nou pe `instaleaza-founderos.cmd`: sare peste ce e făcut.

**7. Comanda Claude Code intră în cont.** Deschizi un PowerShell nou (tasta Windows, scrii `PowerShell`, Enter) și lipești:

```
claude
```

Clientul intră cu același cont Claude, apoi scrii `/exit` și apeși Enter. Dacă `claude` nu e recunoscut, lipești comanda de mai jos, închizi PowerShell, îl deschizi din nou și reiei pasul:

```
irm https://claude.ai/install.ps1 | iex
```

**8. Aplicația Claude.** O deschizi din meniul Start; clientul intră cu contul lui. Sus trebuie să se vadă fila „Code”. Dacă nu se vede, contul nu are abonamentul potrivit.

**9. WhatsApp, dacă clientul îl vrea** (înainte de sesiunea cu asistentul; altfel sari la pasul 10). Dacă ai răspuns `d` la pasul 6, e pus. Dacă ai răspuns `n` și clientul se răzgândește, sau asocierea nu s-a încheiat: dublu clic din nou pe `instaleaza-founderos.cmd` și răspunzi `d` la întrebarea despre WhatsApp; ce e făcut se sare. Dacă aplicația Claude era deschisă când s-a pus WhatsApp-ul, o închizi de tot (clic dreapta pe semnul ei de lângă ceas, „Quit”) și o deschizi din nou.

**10. Prima sesiune cu asistentul.** În aplicația Claude, fila „Code”, faci un „environment” nou cu folderul `C:\founderos\personal` (chiar el, nu `C:\founderos`), în modul „Auto”. Scrii propoziția de la „Ce faci acum”, cu numele asistentului:

```
<Numele asistentului>, hai să facem onboardingul
```

De aici conduce asistentul: emailul, calendarul și Drive-ul legate, ceasul programat în aplicație, onboardingul și ce face singur dimineața. Când cere o sesiune nouă (după legarea unui conector), deschizi una și îi scrii din nou.

**11. Copia memoriei, pe GitHub.** Fără ea, memoria asistentului (profilul, caietul, conversațiile) stă doar pe acest calculator. Se poate face oricând în vizită.
- Pe github.com/new, cu contul GitHub al clientului: la „Repository name” scrii `founderos-personal`, alegi **Private** și nu bifezi nimic altceva (fără README, fără `.gitignore`, fără licență). „Create repository”.
- Pe pagina care se deschide, copiezi adresa care se termină în `.git` (de forma `https://github.com/<cont>/founderos-personal.git`).
- În PowerShell lipești comanda de mai jos; când cere adresa, o lipești și apeși Enter. Dacă apare o fereastră GitHub, clientul confirmă.

```
$adresa = Read-Host 'Adresa depozitului'; node C:\founderos\program\instaleaza.js copie $adresa
```

Trece când scrie „memoria a ajuns acolo”. Dacă scrie că depozitul „nu e gol”, s-a bifat ceva la creare: faci altul, gol, cu alt nume. De aici, fiecare sesiune își trimite singură munca. Același pas îl poate face și asistentul, cu propoziția „<Numele asistentului>, hai să facem copia memoriei”.

## Oricând

Unde a rămas instalarea, în PowerShell:

```
node C:\founderos\program\instaleaza.js stare
```

Nivelul e complet când toate rândurile fără „dacă vrei” au `[x]`; ultimul se bifează a doua zi dimineață, după prima rulare. Aplicația Claude trebuie să fie deschisă dimineața: ceasul merge doar cât e deschisă.

Dacă ceva nu merge: notezi numărul pasului și ce scrie pe ecran.
