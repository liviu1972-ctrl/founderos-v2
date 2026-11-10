---
id: founderos-v2-propuneri
date: 2026-11-10
status: working
scope: os/founderos
---

# founderOS v2: propunerile

Ideile care ar schimba specificația, câte un rând: data, propunerea, de ce. Nu se construiesc până nu le aprobă Liviu.

- 10 nov.: în §16, la „ce s-a verificat”, se adaugă că instrucțiunile organizației din claude.ai („Stefan Family”) se încarcă în orice sesiune, inclusiv în rutine, și trimit la v1. Asta se schimbă din setările organizației, nu din fișiere. Proba e în [f0.md](f0.md).
- 10 nov., de la Liviu, **aprobată și trecută în specificație** (§3, §5, §7, §16, §19): precizări la stratul omului și la numele rolurilor.
  1. Omul are mai multe roluri personale (asistent, coach, altele adăugate de el), nu doar asistentul. Fișele lor stau la nivel de utilizator, iar caietele lor în locul personal.
  2. Numele tehnic al unui rol e funcția, nu personajul. Rolurile omului au prefixul `personal-` (`personal-asistent`, `personal-coach`); firmele nu folosesc acest prefix. Agentul nu se numește `janice`.
  3. Fiecare fișă de rol are două câmpuri: numele personajului și vocea. La rolurile omului le alege omul (Janice, Seneca). La rolurile firmei le alege firma, aceleași pentru toți. Nu se preia mecanismul de skin-uri din v1.
  4. Se probează că „Janice, …” pornește `personal-asistent` după numele din fișă, în sesiune și cu `claude -p --agent`.
  5. Numele și vocea rolurilor lui Liviu din v1 se copiază din skin-ul actual (`startrek`), fără întrebări noi.
  6. Cine are cont Claude are loc personal și roluri personale; cine nu are cont nu are. Un om fără cont poate fi titular al unui rol al firmei.
  7. În fișierele unei firme (sarcini, conversații, caiete), un rol personal semnează cu personajul și omul: „Janice (asistenta lui Liviu)”. Numele tehnic `personal-asistent` nu apare în texte citite de om.
- 10 nov., cererea lui Liviu, **de confirmat în detaliu**: pilotul F2 se face pe LiviuOS (în `C:\founderos\personal`) și pe YobiOS (în `C:\founderos\firme\yobi`), nu pe JocOS, fiindcă acolo lucrează Liviu cel mai mult. JocOS rămâne pe v1: acolo lucrează mai ales Mădălina (83 din ultimele 119 commituri). Propunerea sesiunii: în F2, migrarea celor două se face ca repetiție, refăcută oricând din v1, fără moment de trecere. Fiecare trece când v2 acoperă ce folosește Liviu acolo. Pentru LiviuOS: cele 5 rutine v1 (F4), WhatsApp-ul (proba F0) și telefonul în locul Slack-ului. Pentru YobiOS: Airtable și SweetProcess ca servere MCP ale omului, plus instalarea la Mădălina. Schimbă §16.10, §17 (F2, F5, F7) și ordinea F4.
- 10 nov.: în §5, accesul la locul personal din orice loc (`additionalDirectories`) stă, până la F7, în setările fiecărui loc v2, generate de adaptor, nu în `~/.claude/settings.json`. Motivul: setarea de utilizator s-ar aplica și sesiunilor v1, iar Liviu a cerut ca instalarea să nu schimbe nimic pentru v1. La F7 se mută în setările de utilizator, cum scrie în §5.
- 10 nov.: în §14, rândul „Conectorii contului într-o rulare fără om” devine „merg, dar nesigur la pornire”, iar alegerea căii de rezervă din §8 se face înainte de F4, nu în F0. Motivul: cursa de la pornire, în [f0.md](f0.md).
