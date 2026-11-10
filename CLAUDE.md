# founderOS v2: programul

Repo-ul de dezvoltare al founderOS v2. Instalarea se face prin clonă în `C:\founderos\program\`; aici nu se lucrează pe date reale.

- Contractul e [docs/specificatie.md](docs/specificatie.md). Autoritatea: ce spune Liviu în sesiune, apoi specificația (§0).
- Progresul se ține doar în [docs/progres.md](docs/progres.md); un rând se bifează când a trecut pe viu.
- Ideile care schimbă specificația merg într-un rând în [docs/propuneri.md](docs/propuneri.md) și i se spun lui Liviu; nu se construiesc fără acordul lui.
- founderOS v1 (`C:\Claude projects\founderOS`) e doar sursă de piese: se citește, nu se scrie, regulile și deciziile lui nu se aplică aici.
- Nu reinventăm ce merge în v1. Înainte să proiectezi sau să construiești un mecanism, caută perechea lui în v1 (`tools`, `hooks`, `docs/tehnic`) și în deciziile din LiviuOS (`memory/decisions`). Spune-i lui Liviu în trei rânduri: ce are v1, dacă merge pe viu, ce schimbi și de ce. Implicit îl iei cum e, cu modificări mici; te abați doar dacă îl oprește o hotărâre din §19 sau §21, și atunci o numești. Se ia mecanismul, nu și schelăria lui: rămân valabile §15 și §21.
- Texte pentru oameni în română, cu diacritice și ghilimele „”. Nume tehnice fără diacritice, cu litere mici.
- Bugete (§18): `reguli.md` și `AGENTS.md` ale unui loc, câte o pagină; cel mult trei hook-uri; fără dependențe npm în afara Punții.
- Teste: unul pe scenariu din §17 și pe fiecare funcție care transformă date.
- Nicio frână sau confirmare nouă fără un incident real. Opririle tari sunt doar cele din §11.
- Pașii lui Liviu: exacți, numerotați, câte unul, marcați cu 👤 în progres.
- Când o probă nu trece sau rezultatul nu e bun, nu se propune un ocoliș: se spune care hotărâre a produs problema și ce ar însemna schimbarea ei.
