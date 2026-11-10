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
- 10 nov., de la Liviu, **A. Repetiția: aprobată și trecută în specificație** (§6, §8, §16, §17): LiviuOS se copiază în `C:\founderos\personal` și YobiOS în `C:\founderos\firme\yobi`, ca repetiție; trecerea vine pe rând, când v2 acoperă ce folosește Liviu acolo. Condițiile:
  1. Un loc de repetiție e marcat în `loc.yaml`, iar sesiunea deschisă în el spune din primul rând: „Repetiție: ce lucrezi aici se pierde la refacerea copiei.”
  2. Refacerea copiei LiviuOS în `C:\founderos\personal` păstrează ce e născut în v2: fișele și caietele rolurilor personale, „cine sunt”.
  3. ~~JocOS rămâne prima trecere reală, în F2.~~ Schimbat de Liviu (10 nov.): JocOS nu se migrează acum, fiindcă acolo lucrează Mădălina; probele F2 se fac pe LiviuOS și YobiOS, iar S4–S5 pe O'Brien (`airtable`) din Yobi. LiviuOS și YobiOS trec după condițiile de mai jos.
  4. Copia Yobi rămâne locală, fără repo pe GitHub până la trecere. Fișierele cu chei nu se copiază.
  5. În locurile de repetiție nu pornește nicio rutină.
- 10 nov., de la Liviu, **B. Drepturile rolurilor: înlocuită** în aceeași zi de drepturile omului (rândul de mai jos); rămân harta acțiunilor și numele scurte. Textul vechi: (§5, §7, §11, §14), după probele din aplicație cu Liviu de față. Problema: la un rol chemat, singura frână la trimitere e acordul omului, iar oamenii apasă „da” fără să citească. Fără nivelurile N și fără hook-urile din v1; cele trei rânduri din fișă se impun prin platformă.
  1. `face_singur`, `intreaba_omul` și `nu_face` nu rămân doar text: adaptorul le traduce în regulile native ale platformei (permite, întreabă, refuză). Fără hook propriu, fără niveluri N.
  2. `nu_face` scoate uneltele respective din agentul generat al rolului. `face_singur` și `intreaba_omul` devin reguli de permisiuni la nivelul omului (pentru rolurile personale) sau al locului (pentru rolurile firmei).
  3. Acțiunile au nume scurte, comune (`trimite-email`, `trimite-whatsapp`, `partajeaza`, `sterge`, `organizeaza-email`, `scrie-drive`). Programul ține o singură hartă de la aceste nume la uneltele conectorilor.
  4. Viteza o alege fiecare om, în fișa asistentului lui: `trimite-email` la `nu_face` (doar ciorne), la `intreaba_omul` (cu acord) sau la `face_singur`.
  5. Un rol al firmei care citește lucruri din afară poate avea `trimite-email` la `nu_face`; când trebuie trimis ceva, o face asistentul omului.
  6. Nu se preiau numărătorile pe sesiune și regulile fine din `autonomy.yaml` al v1.
  7. Rândul `unelte` din fișă rămâne îndrumare și nu restrânge tehnic nimic. Limita tehnică vine doar din `nu_face` și, la rutine, din `unelte_permise`.
  **Starea, 10 nov.:** toate probele au trecut în `claude -p` (vezi `f0.md`), și la un rol chemat ca subagent. Liviu a aprobat `conectori.yaml` în locul personal, doar cu numele, scris de o procedură a asistentului rulată în aplicație, nu de mână. Procedura a fost scoasă în aceeași zi: pentru „permite” nu se mai scrie regulă (§7). Specificația se schimbă după ce cele patru probe trec în aplicație, cu Liviu de față.
- 10 nov., **căzută** odată cu rolul ca subagent: un rol chemat de mai multe ori în aceeași sesiune pornește de fiecare dată un subagent nou, care știe din conversație doar ce îi scrie sesiunea principală. Propunerea sesiunii, dacă se confirmă că se pierde context: regula delegării din `CLAUDE.md` spune să se continue agentul deja pornit al rolului (`SendMessage`), nu să se pornească altul.
- 10 nov., **rezolvată** de drepturile omului (refuzurile se scriu cu numele generic): la o reconectare cu alt nume, `nu_face` nu mai prinde conectorul până la rularea din nou a procedurii. O plasă posibilă: acțiunile pe care nu le face nimeni într-un loc (de exemplu `sterge-definitiv`) se pun și ca refuz la nivelul locului, cu numele generic, care merge.
  Probele: Janice (după fișa ei din v1) etichetează în Gmail fără întrebare, cere acord la trimitere și e refuzată la ștergerea definitivă; un rol al firmei cu `trimite-email` la `nu_face`, chemat pe nume, nu poate trimite; regulile țin și la un rol chemat ca subagent.
- 10 nov., cererea lui Liviu, înlocuită de A: pilotul F2 se face pe LiviuOS (în `C:\founderos\personal`) și pe YobiOS (în `C:\founderos\firme\yobi`), nu pe JocOS, fiindcă acolo lucrează Liviu cel mai mult. JocOS rămâne pe v1: acolo lucrează mai ales Mădălina (83 din ultimele 119 commituri). Propunerea sesiunii: în F2, migrarea celor două se face ca repetiție, refăcută oricând din v1, fără moment de trecere. Fiecare trece când v2 acoperă ce folosește Liviu acolo. Pentru LiviuOS: cele 5 rutine v1 (F4), WhatsApp-ul (proba F0) și telefonul în locul Slack-ului. Pentru YobiOS: Airtable și SweetProcess ca servere MCP ale omului, plus instalarea la Mădălina. Schimbă §16.10, §17 (F2, F5, F7) și ordinea F4.
- 10 nov.: în §5, accesul la locul personal din orice loc (`additionalDirectories`) stă, până la F7, în setările fiecărui loc v2, generate de adaptor, nu în `~/.claude/settings.json`. Motivul: setarea de utilizator s-ar aplica și sesiunilor v1, iar Liviu a cerut ca instalarea să nu schimbe nimic pentru v1. La F7 se mută în setările de utilizator, cum scrie în §5.
- 10 nov.: în §14, rândul „Conectorii contului într-o rulare fără om” devine „merg, dar nesigur la pornire”, iar alegerea căii de rezervă din §8 se face înainte de F4, nu în F0. Motivul: cursa de la pornire, în [f0.md](f0.md).
- 10 nov., de la Liviu, **drepturile omului: aprobată, în specificație** (§5, §7, §11, §14), de probat în aplicație. Rolul e voce, cunoștințe și proceduri; uneltele și limitele sunt ale omului (când e de față) și ale rutinei (când nu e). Rolul chemat pe nume nu mai e subagent: sesiunea devine rolul până omul schimbă. Fiecare om are `personal\drepturi.yaml` (permite / întreabă / refuză, pe acțiuni), tradus în reguli native; un om nou pornește din modelul prudent (trimiterea, partajarea și ștergerea refuzate). Fișa rolului rămâne îndrumare; rutinele rămân cu `unelte_permise`. Problema care a dus aici: hotărârea ca limitele să stea pe rol cerea rolul ca subagent, de unde mesajele de așteptare.
- 10 nov., după proba S5 cu Liviu, **aprobată și trecută în specificație** (§9, §17; criteriul în `AGENTS.md`): în §17, S5 devine „O corectură făcută lui O'Brien ajunge în caietul lui sau în standardul proiectului, după ce privește, și se aplică într-o sesiune nouă”. La probă, O'Brien a pus „data promisă stă pe Linii_comenzi” în `proiecte/airtable/standard.md`, cu data, sursa și „spus de om”, fiindcă e o regulă a bazei SalesONE, nu a meseriei; în sesiunea nouă a aplicat-o. Așa o vede și alt rol care lucrează pe SalesONE.
