---
id: founderos-v2-progres
date: 2026-11-10
status: working
scope: os/founderos
---

# founderOS v2: progresul

Ce e de făcut și ce s-a făcut, după [specificație](specificatie.md). Un singur fișier; nu există alt jurnal de construcție.

**Semnele:** `[ ]` de făcut · `[~]` în lucru · `[x]` făcut, cu data · 👤 pasul lui Liviu, cu pașii exacți dedesubt.

**Regulile:** un rând se bifează doar când lucrul a trecut pe viu, nu când e scris. Scenariile S1–S24 sunt cele din §17 al specificației. Alegerile tehnice locale se notează la sfârșit, câte un rând.

## Unde suntem

Faza curentă: **Pregătirea**. Următorul pas: 👤 rândul din `~/.claude/CLAUDE.md`.

## Pregătirea

- [x] Specificația scrisă și revăzută cu a doua opinie (10 nov.)
- [x] Folderele `C:\dev\founderos-v2` și `C:\founderos` create; specificația, analiza și progresul copiate în `C:\dev\founderos-v2\docs\` (10 nov.)
- [ ] 👤 Rândul care scoate folderele noi de sub LiviuOS
  1. Deschide PowerShell (tasta Windows, scrie „PowerShell”, Enter).
  2. Lipește comanda de mai jos și apasă Enter:
     `Add-Content -Path "$env:USERPROFILE\.claude\CLAUDE.md" -Encoding utf8 -Value "`n# founderOS v2`nÎn C:\dev\founderos-v2 și în C:\founderos nu se aplică LiviuOS: acolo se lucrează după docs/specificatie.md din C:\dev\founderos-v2."`
  3. Verifică: `Get-Content "$env:USERPROFILE\.claude\CLAUDE.md" -Encoding utf8`. Ultimele două rânduri trebuie să fie cele adăugate.
- [ ] 👤 Sesiunea de construcție
  1. În aplicația Claude, fila Code, apasă „New”.
  2. La folder, alege `C:\dev\founderos-v2`.
  3. La model, alege modelul cu care vrei să construiești.
  4. Lipește mesajul de pornire din §16 al specificației și trimite-l.
  5. Când sesiunea cere acces la `C:\Claude projects\founderOS`, aprobă.
- [ ] `git init`, `CLAUDE.md` de cel mult 20 de rânduri, `docs/propuneri.md` gol
- [ ] 👤 Repo privat pe GitHub pentru program (pașii îi dă sesiunea)

## F0. Probele platformei

Rezultatul fiecărei probe se scrie în `docs/f0.md`: versiunea instalată, proba, ce s-a observat, limita.

- [ ] Asistentul de la nivel de utilizator răspunde în două foldere diferite
- [ ] Un conector al contului și un server MCP de utilizator (WhatsApp) merg în două foldere diferite
- [ ] Din folderul unei firme se citește locul personal; se probează și scrierea
- [ ] `claude -p` pornește cu un rol anume ca agent principal
- [ ] `claude -p` are conectorii contului (Gmail, Drive)
- [ ] Limitele efective: o rulare restrânsă nu poate trimite nimic, nici prin shell, nici prin alt conector
- [ ] Programatorul Windows pornește scriptul ceasului; cu nimic scadent, zero sesiuni
- [ ] Scriptul verifică o căsuță de email fără model (sau se alege varianta cu sesiune scurtă)
- [ ] La sfârșitul sesiunii, transcrierea se copiază în timpul permis
- [ ] Regulile de refuz: `.env` și comenzile Git distructive; ce ocolișuri rămân
- [ ] Acordul la trimitere, pe un conector real
- [ ] Plugin sau generator mic: care cere mai puțin cod și mai puțini pași la instalare
- [ ] Pornirea și urmărirea unei sesiuni de pe telefon; cum se dau acordurile
- [ ] Consumul unei rulări obișnuite de rutină
- [ ] 👤 Liviu citește `docs/f0.md` și spune dacă se merge mai departe

## F1. Nucleul, cu păstrarea minimă

- [ ] Structura unui loc și șabloanele ei
- [ ] `loc-nou`: un loc creat cu o comandă
- [ ] Adaptorul Claude: rolurile din `roluri/` devin agenți
- [ ] Instalarea stratului omului (asistent, „cine sunt”, acces la locul personal)
- [ ] Operațiile pe sarcini: creare fără dubluri, verificarea versiunii, istoric
- [ ] Captarea conversațiilor
- [ ] Sincronizarea de bază, cu păstrarea ambelor variante
- [ ] S1: loc nou, deschis, rol chemat pe nume
- [ ] S2: fișă schimbată, văzută la sesiunea următoare
- [ ] S6: transcrierea apare în `memorie/conversatii/` și pe GitHub

## F2. Pilotul: stratul omului și JocOS

- [ ] 👤 Conectorii lui Liviu la nivel de utilizator (pașii îi dă sesiunea)
- [ ] Asistentul lui Liviu instalat la nivel de utilizator
- [ ] Scriptul de migrare a unui loc, cu verificarea legăturilor
- [ ] JocOS migrat în `C:\founderos\firme\` (repo nou, din istoricul celui vechi)
- [ ] 👤 Momentul de trecere pentru JocOS: de aici se lucrează doar în v2
- [ ] S3: WhatsApp cerut din JocOS, fără refuz
- [ ] S4: Tom folosește cele trei sertare
- [ ] S5: corectura ajunge în caiet și se aplică în sesiunea următoare

## F3. Memoria

- [ ] Proveniența notelor (spus de om, verificat în sursă, dedus de model)
- [ ] Regăsirea cu surse
- [ ] Rutina de consolidare a rolului Cunoaștere
- [ ] S7: „ce am hotărât despre X?” primește răspunsul cu sursa sau „Nu știu”
- [ ] S8: consolidarea scurtează `stare.md` fără să piardă firele active

## F4. Rutinele

- [ ] Scriptul ceasului: scadențe, frâna la intrare, rulări pierdute
- [ ] 👤 Intrarea în programatorul Windows (pașii îi dă sesiunea)
- [ ] Pornirea unei rutine: sarcina rulării, limitele efective, reluarea
- [ ] Rutina pe email
- [ ] Hook-ul de detectare pentru rutine
- [ ] S9: rutină pe timp, de la pornire la sarcina închisă
- [ ] S10: rutină pe email, cu ciornă și sarcină, fără trimitere
- [ ] S11: unealtă nepermisă, sarcina rămâne titularului
- [ ] S20: reluare fără dubluri
- [ ] S21: oră fără nimic scadent, nicio sesiune
- [ ] S22: recuperarea după două zile cu desktopul oprit

## F5. Yobi, cu doi oameni

- [ ] Yobi migrat; `loc.yaml` cu administratorul agenților (faza 1)
- [ ] Rolul SSM, cu fișă, caiet și o rutină
- [ ] Ghidul scurt de instalare pentru un om nou
- [ ] 👤 Instalarea pe calculatorul Mădălinei, după ghid
- [ ] 👤 Momentul de trecere pentru Yobi
- [ ] S12: același răspuns SSM pentru Liviu și Mădălina
- [ ] S13: Seneca, cu aceiași conectori, în Yobi și în Cartobello
- [ ] S14: corectura Lucianei ajunge în caiet; schimbarea fișei apare în raport
- [ ] S15: Liviu nu are nimic din Cartobello
- [ ] S16: schimbarea titularului
- [ ] S23: două corecturi simultane, ambele păstrate
- [ ] S24: trecerea Yobi, fără legături rupte

## F6. Fața și telefonul (opțional)

- [ ] 👤 Liviu hotărăște dacă Puntea se preia acum
- [ ] Puntea peste operațiile v2; bagheta
- [ ] S17: un om netehnic dă o sarcină unui rol din Punte

## F7. Încheierea

- [ ] LiviuOS migrat; regulile curente în `reguli.md`, deciziile ca istorie
- [ ] Rutina lunară de securitate
- [ ] Ghidul de instalare la o firmă nouă
- [ ] 👤 `~/.claude/CLAUDE.md` rescris pentru v2
- [ ] 👤 v1 înghețat definitiv
- [ ] S18: firmă nouă instalată din șabloane
- [ ] S19: un loc restaurat de pe GitHub pe un calculator curat

## Alegeri tehnice

Câte un rând: data, ce s-a ales, de ce.

## Măsurători pe faze

La fiecare fază încheiată: câți pași manuali cere instalarea, cât context se încarcă la pornirea unei sesiuni, câte dependențe de v1 au rămas.
