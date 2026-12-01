# founderOS v2: programul

Repo-ul de dezvoltare al founderOS v2. Instalarea se face prin clonă în `C:\founderos\program\`; aici nu se lucrează pe date reale.

- Temelia e metodologia FounderOS, [docs/FounderOS_structura framework v1.4.md](<docs/FounderOS_structura framework v1.4.md>), scrisă pe cartea Mădălinei, „Jocul Antreprenorial” (ciorna e doar pe calculatorul lui Liviu, în `lucru/surse/jocul-antreprenorial/`; analiza ei, în [docs/jocul-antreprenorial-si-founderos.md](docs/jocul-antreprenorial-si-founderos.md)). Metodologia e făcută întâi pentru oameni, apoi pentru digitalizare, abia apoi pentru agenți. Contractul e [docs/specificatie.md](docs/specificatie.md). Autoritatea: ce spune Liviu în sesiune, metodologia, apoi specificația (§0).
- Numele canonice se iau din metodologie, întocmai, și în numele tehnice (§3): task, caz, proces, activitate, proiect, livrabil, organizație. Fără coduri de nivel și fără numele retrase (lista e în §3). Un nume canonic se schimbă doar când se schimbă metodologia.
- La începutul sesiunii rulezi `node jurnal.js founderos --instalare C:\founderos` și îi spui lui Liviu observațiile noi despre founderOS, ca să hotărâți pe fiecare (§7, §19, 96). E singura excepție de la „aici nu se lucrează pe date reale”: se citesc doar aceste observații și nu se scrie nimic în instalare; le închide Liviu, din loc.
- Progresul se ține doar în [docs/progres.md](docs/progres.md); un rând se bifează când a trecut pe viu.
- Ideile care schimbă specificația merg într-un rând în [docs/propuneri.md](docs/propuneri.md) și i se spun lui Liviu; nu se construiesc fără acordul lui.
- founderOS v1 (`C:\Claude projects\founderOS`) e doar sursă de piese: se citește, nu se scrie, regulile și deciziile lui nu se aplică aici.
- Nu reinventăm ce merge în v1 (regula întreagă e în §15). Înainte să proiectezi sau să construiești un mecanism, caută perechea lui în v1 (`tools`, `hooks`, `tests`, `docs/tehnic`) și în deciziile din LiviuOS (`memory/decisions`): ce face, ce incidente rezolvă, ce teste are. Testele comportamentelor păstrate se preiau întotdeauna; codul se preia pe funcție, când e independent, și se rescrie doar cu un motiv tehnic numit. Spune-i lui Liviu în trei rânduri: ce are v1, ce ai luat, ce ai schimbat și de ce. Mecanismele din „Nu se preia” (§15) și din §21 rămân scoase.
- Texte pentru oameni în română, cu diacritice și ghilimele „”. Nume tehnice fără diacritice, cu litere mici.
- Bugete (§18): `reguli.md` și `AGENTS.md` ale unui loc, câte o pagină; hook-uri puține, fiecare cu rostul lui numit (nu mai e o limită fixă de trei: hotărârea lui Liviu, 22 nov.); nimic de instalat și nimic de compilat la client: programul folosește doar ce are Node, iar un pachet se publică gata făcut, cu bibliotecile în el.
- Teste (§18): cele din v1 pentru comportamentele păstrate, adaptate; pe lângă ele, unul pe scenariu din §17 și pe fiecare funcție care transformă date.
- Nicio frână sau confirmare nouă fără un incident real. Opririle tari sunt doar cele din §11.
- Codul, YAML-ul și căile de Windows se scriu cu uneltele de editare (Edit, Write), nu prin shell (`sed`, `echo`, heredoc, `node -e` cu înlocuiri): acolo se pierd backslash-urile (rapoartele 11, 17, 20, 22).
- Pașii lui Liviu: exacți, numerotați, câte unul, marcați cu 👤 în progres.
- Când o probă nu trece sau rezultatul nu e bun, nu se propune un ocoliș: se spune care hotărâre a produs problema și ce ar însemna schimbarea ei.
