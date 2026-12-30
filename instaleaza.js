#!/usr/bin/env node
'use strict';
// Comanda de instalare a unui nivel (§22, „Un nivel gata de dat unui client”), la nivelul 1: face tot ce se poate face
// fără om și spune la sfârșit ce a mers, ce n-a mers și ce urmează. Rulată a doua oară, nu strică nimic: sare peste ce
// e făcut, aduce la zi îndrumările asistentului din program și pune somnul locului (fără rol) în fiecare loc.
// Biblioteca verificării: nucleu/instalare.js.
//
//   --nume "<Numele>" --email <adresa> --asistent "<Personaj>" [--voce "<cum vorbește>"] [--om <id>]
//                              instalarea: Node și Git, identitatea Git (doar dacă lipsește), locul personal, ceasul
//                              pe acest calculator; apoi verificarea, cu primul pas rămas scris întreg
//   stare [--json]             verificarea nivelului 1: pașii făcuți și cei rămași
//   noteaza <pas> --merge | --nu-merge "<ce ai văzut>" | --nu-vreau
//                              asistentul notează un conector încercat (email, calendar, drive, whatsapp,
//                              gmail-secundar); la un pas „dacă vrei” (drive, whatsapp, gmail-secundar), --nu-vreau: omul nu-l vrea și nu i se mai amintește
//   alege [dimineata | seara]  procesele gata făcute ale asistentului: fără nume, lista; cu nume, îl pune în locul personal
//   urmareste --id <id> --titlu "<titlu>" --ce "<ce urmărește>" [--cadenta la-2-zile] [--ore 9-12] [--surse <site>,<site>]
//                              un proces „Urmărește pe internet” (27 nov.): asistentul caută la ora lui și îi spune
//                              omului doar ce e nou; paginile se deschid doar de pe site-urile din --surse
//   copie <adresa>             copia memoriei: leagă locul personal de un depozit gol (privat, pe GitHub) și urcă memoria;
//                              a doua oară doar urcă ce a rămas; un depozit care nu e gol sau e al altui loc: oprire
//
// Nivelul 2, organizația (docs/niveluri/nivelul-2-plan.md); omul se ia din locul personal, deci nivelul 1 e întâi:
//   organizatie --nume "<Numele organizației>" [--id <id>]
//                              fondatorul face organizația în <rădăcina>\organizatii\<id>, cu el responsabil, admin și
//                              administrator al agenților, și pune asistentul de sistem dacă pachetul lui e în locul pachetelor;
//                              apoi verificarea nivelului 2 a organizației; a doua oară nu strică nimic
//   organizatie copie <adresa> [--loc <organizatie>]
//                              leagă organizația de un depozit gol (privat, pe GitHub), ca `copie` la locul personal
//   organizatie membru --nume "<Numele întreg>" [--om <id>] [--nivel admin|standard|citire] [--loc <organizatie>]
//                              fondatorul pune un coleg în membri.yaml, de la început (id-ul din prenume, ca la nivelul
//                              1; nivelul implicit, standard); un id care e deja acolo rămâne neschimbat
//   intra <adresa> [--fara-loc-personal]
//                              colegul aduce organizația din depozitul ei și află dacă e membru, dacă numele lui din Git
//                              se potrivește și unde rulează lucrul autonom al organizației; apoi verificarea. Fără loc
//                              personal, doar cu --fara-loc-personal: membrul simplu, recunoscut după numele din Git
//   stare [--json]             arată întâi nivelul 1, apoi câte o listă a nivelului 2 pe organizație
//
// Rădăcina e folderul în care stă `program` (de regulă C:\founderos); locul personal e `<rădăcina>\personal`.
// `--radacina <cale>` o dă altfel, doar pentru probe.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname);
const VALORI = ['--nume', '--email', '--asistent', '--voce', '--om', '--radacina', '--nu-merge', '--id', '--titlu', '--ce', '--cadenta', '--ore', '--surse', '--loc', '--nivel'];

function argumente(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (VALORI.includes(argv[i])) a[argv[i].slice(2)] = argv[++i];
    else if (argv[i].startsWith('--')) a[argv[i].slice(2)] = true;
    else a._.push(argv[i]);
  }
  return a;
}

// Id-ul omului, din prenume: „Ilinca Marin” → ilinca.
function idDinNume(nume) {
  const prenume = String(nume || '').trim().split(/\s+/)[0] || '';
  return prenume.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const git = (args, opt = {}) => spawnSync('git', args, { encoding: 'utf8', windowsHide: true, timeout: 30000, ...opt });

// Instalarea. Întoarce rândurile spuse omului; o oprire (Node vechi, fără Git, date lipsă) aruncă, cu mesajul pentru om.
function instaleaza(a, { env = process.env } = {}) {
  const radacina = path.resolve(a.radacina || path.dirname(PROGRAM));
  const personal = path.join(radacina, 'personal');
  const spus = [];
  const major = Number(process.versions.node.split('.')[0]);
  // Node și Git se verifică întâi, înainte de orice modul al programului.
  if (major < 22) throw new Error(`Node e prea vechi: ${process.versions.node}. Trebuie 22 sau mai nou: îl instalezi de la nodejs.org (varianta LTS), închizi și redeschizi PowerShell, apoi rulezi din nou comanda.`);
  const g = git(['--version'], { env });
  if (g.error || g.status !== 0) throw new Error('Git nu e instalat sau nu se găsește: îl instalezi de la git-scm.com, cu opțiunile implicite, închizi și redeschizi PowerShell, apoi rulezi din nou comanda.');
  spus.push(`Node ${process.versions.node} și ${String(g.stdout).trim()}: bune.`);

  const exista = fs.existsSync(path.join(personal, 'loc.yaml'));
  if (!exista && (!a.nume || !a.email || !a.asistent)) throw new Error('Lipsesc datele omului. Comanda întreagă: node instaleaza.js --nume "<Numele>" --email <adresa> --asistent "<Personaj>"');
  if (a.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(a.email))) throw new Error(`Adresa de email nu arată a adresă: „${a.email}”.`);

  // Identitatea Git globală: doar ce lipsește; una existentă nu se schimbă.
  for (const [cheie, val] of [['user.name', a.nume], ['user.email', a.email]]) {
    const are = git(['config', '--global', '--get', cheie], { env });
    if (are.status === 0 && String(are.stdout).trim()) { spus.push(`Identitatea Git (${cheie}): era deja, „${String(are.stdout).trim()}”.`); continue; }
    if (!val) { spus.push(`Identitatea Git (${cheie}) lipsește și n-am cu ce o pune: rulezi comanda cu --nume și --email.`); continue; }
    const r = git(['config', '--global', cheie, String(val)], { env });
    spus.push(r.status === 0 ? `Identitatea Git (${cheie}): pusă, „${val}”.` : `Identitatea Git (${cheie}) n-a mers: ${String(r.stderr).trim()}`);
  }

  // Modulele programului cer Node 22; se încarcă după verificare.
  const { locNou } = require('./loc-nou');
  const R = require('./nucleu/ceas');
  const { dateLoc } = require('./nucleu/structura');

  if (exista) {
    spus.push(`Locul personal era deja, în ${personal}: îl las cum e.`);
    const aduse = aduIndrumari(personal, { env });
    if (aduse) spus.push(aduse);
    spus.push(...aduSomnul(personal, { env }));
    // procesele asistentului (dimineața, seara), la forma de acum, cât procedura lor n-a schimbat-o omul (26 nov.)
    const procese = require('./nucleu/instalare').aduProceseleLaZi(personal, { env });
    if (procese) spus.push(procese);
    // folderul citirii vocii, scos din Git și într-un loc făcut înainte de șablonul care îl scoate
    if (require('./nucleu/voce').ignoraVoce(personal)) {
      git(['add', '--', '.gitignore'], { cwd: personal, env });
      const c = git(['commit', '-q', '-m', 'Folderul citirii vocii (.founderos/voce/), scos din Git', '--', '.gitignore'], { cwd: personal, env });
      spus.push(`Folderul citirii vocii e scos din Git.${c.status === 0 ? '' : ` Schimbarea n-a putut fi salvată în Git: ${String(c.stderr || c.stdout).trim().slice(0, 200)}`}`);
    }
  } else {
    const om = a.om || idDinNume(a.nume);
    if (!om) throw new Error('Nu pot scoate id-ul omului din nume: dă-l cu --om <id> (litere mici, cifre și cratimă).');
    locNou({ cale: personal, nume: a.nume, fel: 'personal', om, numeOm: a.nume, asistent: a.asistent, voce: a.voce });
    spus.push(`Locul personal e făcut, în ${personal}, cu ${a.asistent}; omul are id-ul „${om}”.`);
    spus.push(a.voce ? `${a.asistent} vorbește cum ai cerut: „${String(a.voce).trim()}”. Se poate schimba oricând, spunându-i.` : `${a.asistent} vorbește deocamdată la fel pentru toți; la onboarding întreabă o dată cum să vorbească.`);
  }

  // Ceasul, pe acest calculator, dacă nu e pus pe niciunul; pus pe altul, rămâne acolo (se spune la verificare).
  const ales = String(dateLoc(personal).calculator_ceas || '');
  if (!ales) {
    const nume = R.alegeCalculatorul(personal, env);
    const c = git(['commit', '-q', '-m', `Ceasul omului, pe calculatorul ${nume}`, '--', 'loc.yaml'], { cwd: personal, env });
    spus.push(`Ceasul e pus pe acest calculator („${nume}”).${c.status === 0 ? '' : ` Schimbarea n-a putut fi salvată în Git: ${String(c.stderr || c.stdout).trim().slice(0, 200)}`}`);
  } else spus.push(ales === R.calculatorul(env) ? `Ceasul era deja pus pe acest calculator („${ales}”).` : `Ceasul e pus pe alt calculator („${ales}”): îl las acolo.`);
  return { radacina, personal, spus };
}

// Îndrumările asistentului (`roluri/personal-asistent/indrumari/`) sunt text al programului: `git pull` aduce programul,
// dar locul personal are copia de la instalare. O rulare din nou le aduce la zi din șabloane, cu numele asistentului și
// al omului puse ca la instalare, și le salvează în Git. Doar `indrumari/`: fișa, caietul și profilul nu se ating.
// Întoarce rândul pentru om, sau null când erau la zi.
function aduIndrumari(personal, { env = process.env } = {}) {
  const sursa = path.join(PROGRAM, 'sabloane', 'om', 'loc', 'roluri', 'personal-asistent', 'indrumari');
  const rol = path.join(personal, 'roluri', 'personal-asistent');
  if (!fs.existsSync(sursa) || !fs.existsSync(path.join(rol, 'fisa.md'))) return null;
  const { frontmatter } = require('./nucleu/yaml');
  const { citesteYaml } = require('./nucleu/structura');
  const fisa = frontmatter(fs.readFileSync(path.join(rol, 'fisa.md'), 'utf8')).date || {};
  const membru = (citesteYaml(path.join(personal, 'membri.yaml')).membri || [])[0] || {};
  const curat = (s) => String(s).replace(/["\r\n]/g, ' ').replace(/\s+/g, ' ').trim();
  const valori = { asistent: curat(fisa.personaj || 'Asistentul'), nume_om: curat(membru.nume || membru.id || '') };
  const schimbate = [];
  for (const f of fs.readdirSync(sursa).filter((x) => x.endsWith('.md')).sort()) {
    const nou = fs.readFileSync(path.join(sursa, f), 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => (k in valori ? valori[k] : m));
    const tinta = path.join(rol, 'indrumari', f);
    let vechi = null;
    try { vechi = fs.readFileSync(tinta, 'utf8'); } catch { /* lipsește */ }
    if (vechi === nou) continue;
    fs.mkdirSync(path.dirname(tinta), { recursive: true });
    fs.writeFileSync(tinta, nou);
    schimbate.push(f);
  }
  if (!schimbate.length) return null;
  const rel = schimbate.map((f) => `roluri/personal-asistent/indrumari/${f}`);
  git(['add', '--', ...rel], { cwd: personal, env });
  const c = git(['commit', '-q', '-m', `Îndrumările asistentului personal, aduse la zi din program (${schimbate.join(', ')})`, '--', ...rel], { cwd: personal, env });
  return `Îndrumările asistentului personal, aduse la zi din program: ${schimbate.join(', ')}.${c.status === 0 ? '' : ` Schimbarea n-a putut fi salvată în Git: ${String(c.stderr || c.stdout).trim().slice(0, 200)}`}`;
}

// Somnul locului (procesul `consolidare`, docs/memoria-agentilor.md §6), în locurile făcute înainte: la aducerea la zi a
// programului, fiecare loc de sub rădăcină îl primește o singură dată, fără să se strice ce are (`punePeLoc`); unde
// activitatea de somn era agățată de un rol (înainte de 24 nov.), rolul pleacă și titlul se aduce la zi. Schimbarea are
// commitul ei în Git-ul locului. Întoarce rândurile pentru om.
function aduSomnul(personal, { env = process.env } = {}) {
  const C = require('./nucleu/consolidare');
  const { locurile } = require('./nucleu/structura');
  const spus = [];
  for (const loc of locurile(personal)) {
    let r;
    try { r = C.punePeLoc(loc); } catch (e) { spus.push(`Somnul locului nu s-a putut pune în ${path.basename(loc)}: ${e.message}`); continue; }
    const rand = C.rand(loc, r);
    if (!rand) continue;
    const s = C.salveaza(loc, r, { env });
    spus.push(`${rand}${!s || s.ok ? '' : ` Schimbarea n-a putut fi salvată în Git: ${s.eroare}`}`);
  }
  return spus;
}

// ---------- Nivelul 2: organizația (docs/niveluri/nivelul-2-plan.md §2) ----------

// Locul personal și omul lui; fără el, nivelul 2 nu începe (omul se ia de acolo, comanda nu-l mai cere).
function omulDeLaCalculator(personal) {
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) throw new Error(`Întâi nivelul 1: locul personal nu e pe acest calculator (${personal}). Rulezi întâi: node instaleaza.js --nume "<Numele>" --email <adresa> --asistent "<Personaj>".`);
  const om = require('./nucleu/instalare').omulPersonal(personal);
  if (!om) throw new Error(`Locul personal (${personal}) n-are omul în membri.yaml: nu știu cine ești.`);
  return om;
}

// Id-ul organizației, din tot numele: „Atelier Nord” → atelier-nord.
function idOrganizatie(nume) {
  return require('./nucleu/om').slug(String(nume || '')).slice(0, 64).replace(/-+$/, '');
}

// Scenariul A: fondatorul face organizația, cu el responsabil, admin și administrator al agenților, și cu asistentul de sistem
// pornit (pus de `loc-nou.js`, din pachetul care vine cu programul). A doua rulare nu strică nimic: lasă organizația cum
// e și pune doar ce lipsește (asistentul de sistem, într-o organizație făcută înaintea lui). → { loc, spus }
function organizatie(a, { env = process.env } = {}) {
  const radacina = path.resolve(a.radacina || path.dirname(PROGRAM));
  const om = omulDeLaCalculator(path.join(radacina, 'personal'));
  const { ID, dateLoc, membri } = require('./nucleu/structura');
  const nume = typeof a.nume === 'string' ? a.nume.trim() : '';
  const id = typeof a.id === 'string' ? a.id.trim() : idOrganizatie(nume);
  if (!nume && !id) throw new Error('Spune numele organizației: node instaleaza.js organizatie --nume "<Numele organizației>".');
  if (!ID.test(id)) throw new Error(`Id-ul organizației e din litere mici, cifre și cratimă (de exemplu atelier-nord), nu „${id}”: îl dai cu --id <id>.`);
  const loc = path.join(radacina, 'organizatii', id);
  const spus = [];
  const nou = !fs.existsSync(path.join(loc, 'loc.yaml'));
  if (!nou) {
    spus.push(`Organizația „${dateLoc(loc).nume || id}” era deja, în ${loc}: o las cum e.`);
    if (!membri(loc).includes(om.id)) spus.push(`Tu (${om.nume}, „${om.id}”) nu ești în membrii ei: verificarea de mai jos spune ce faci.`);
  } else {
    if (!nume) throw new Error(`Organizația „${id}” nu e pe acest calculator: o faci cu --nume "<Numele organizației>".`);
    if (fs.existsSync(loc) && fs.readdirSync(loc).length) throw new Error(`Folderul ${loc} există și nu e gol, dar nu e locul unei organizații. Nu-l ating: alegi alt id, cu --id <id>.`);
    const { locNou } = require('./loc-nou');
    locNou({ cale: loc, nume, fel: 'organizatie', om: om.id, numeOm: om.nume });
    // responsabilul organizației (metodologia 1.3, §9); fără el ar răspunde tot administratorul agenților, dar scris e limpede
    const p = path.join(loc, 'loc.yaml');
    const text = fs.readFileSync(p, 'utf8');
    if (!/^responsabil:/m.test(text)) {
      fs.writeFileSync(p, `${text.replace(/\n?$/, '\n')}responsabil: om:${om.id}         # responsabilul organizației, fondatorul\n`);
      git(['commit', '-q', '-m', `Responsabilul organizației: ${om.nume}`, '--', 'loc.yaml'], { cwd: loc, env });
    }
    spus.push(`Organizația „${dateLoc(loc).nume}” e făcută, în ${loc}. Tu (${om.nume}) ești responsabilul ei, admin și administratorul agenților: lucrul ei autonom, cu somnul ei, rulează pe ceasul tău.`);
  }
  const Y = require('./nucleu/asistentul-de-sistem');
  const { cale } = require('./nucleu/structura');
  // `loc-nou.js` l-a pus deja într-o organizație nouă; într-una făcută înainte, îl pune acum
  spus.push(nou && fs.existsSync(path.join(loc, cale.fisa(Y.PACHET_SISTEM))) ? 'Asistentul de sistem e pus, pornit, cu tine titular și onboardingul de făcut.' : puneAsistentulDeSistem(loc, om, radacina, { env }));
  return { loc, spus };
}

// Asistentul de sistem, din pachetul lui care vine cu programul (sau din locul pachetelor, cu o versiune mai nouă), pornit, cu
// fondatorul titular și onboardingul de făcut. O organizație nouă îl are deja de la `loc-nou.js`; aici se pune doar
// într-una făcută înainte (raportul 119).
function puneAsistentulDeSistem(loc, om, radacina, { env = process.env } = {}) {
  const Y = require('./nucleu/asistentul-de-sistem');
  let r;
  try { r = Y.pune(loc, { titular: om.id, radacinaFounderos: radacina }); } catch (e) {
    return `Asistentul de sistem n-a putut fi pus: ${String(e.message || e).split('\n')[0]}. Restul a mers; rulezi din nou aceeași comandă după ce se lămurește.`;
  }
  if (r.era) return 'Asistentul de sistem e pus în organizație: îl las cum e.';
  if (!r.pus) return `Asistentul de sistem nu e pus: pachetul lui („${Y.PACHET_SISTEM}”) lipsește din program. Aduci programul la zi și rulezi din nou aceeași comandă.`;
  require('./nucleu/consolidare').punePeLoc(loc);
  require('./adaptoare/claude/genereaza').genereaza(loc);
  git(['add', '-A'], { cwd: loc, env });
  git(['commit', '-q', '-m', `Asistentul de sistem (${Y.PACHET_SISTEM} ${r.versiune}), pornit, cu titularul ${om.id}`], { cwd: loc, env });
  return `Asistentul de sistem e pus, pornit, cu tine titular și onboardingul de făcut.`;
}

// Organizația dată cu --loc (id sau cale); fără --loc, singura organizație de pe calculator.
function organizatiaAleasa(radacina, loc) {
  const I = require('./nucleu/instalare');
  if (typeof loc === 'string' && loc.trim()) {
    const p = /[\\/]/.test(loc) ? path.resolve(loc) : path.join(radacina, 'organizatii', loc.trim());
    if (!fs.existsSync(path.join(p, 'loc.yaml'))) throw new Error(`Nu găsesc organizația „${loc}” (${p}).`);
    return p;
  }
  const toate = I.organizatiile(path.join(radacina, 'personal'));
  if (toate.length === 1) return toate[0];
  throw new Error(toate.length ? `Spune organizația, cu --loc <id> (sunt: ${toate.map((x) => path.basename(x)).join(', ')}).` : 'Nu e nicio organizație pe acest calculator: o faci cu node instaleaza.js organizatie --nume "<Numele organizației>".');
}

// Colegii de la început, puși de fondator la instalare (cerut de Liviu, 5 dec.), înainte de copia pe GitHub: așa
// ajung acolo cu primul push, iar colegul intră din prima. Id-ul se scoate din prenume, cu aceeași regulă ca la
// nivelul 1 (`idDinNume`), deci e cel din locul personal al colegului dacă numele e scris la fel. Un id care e deja în
// membri nu se schimbă. → { adaugat, id, nume, nivel }
const NIVELURI_MEMBRU = ['admin', 'standard', 'citire'];
function adaugaMembru(loc, { nume, om, nivel = 'standard' } = {}, { env = process.env } = {}) {
  const { ID, membri } = require('./nucleu/structura');
  const curat = String(nume || '').replace(/["\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!curat) throw new Error('Spune numele întreg al colegului: node instaleaza.js organizatie membru --nume "<Numele întreg>".');
  const id = String(om || idDinNume(curat)).trim();
  if (!ID.test(id)) throw new Error(`Din numele „${curat}” nu iese un id (litere mici, cifre și cratimă): îl dai cu --om <id>, cel din founderOS-ul colegului.`);
  const n = String(nivel || 'standard').trim().toLowerCase();
  if (!NIVELURI_MEMBRU.includes(n)) throw new Error(`Nivelul e admin, standard sau citire, nu „${nivel}”.`);
  if (membri(loc).includes(id)) return { adaugat: false, id, nume: curat, nivel: n };
  const f = path.join(loc, 'membri.yaml');
  const text = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : 'membri:\n';
  // numele rămâne simplu, ca al fondatorului din șablon; între ghilimele doar când YAML l-ar citi altfel
  const val = /^[\p{L}\p{M}0-9][\p{L}\p{M}0-9 .'-]*$/u.test(curat) ? curat : JSON.stringify(curat);
  fs.writeFileSync(f, `${text.replace(/\n*$/, '\n')}  - id: ${id}\n    nume: ${val}\n    nivel: ${n}\n`);
  git(['add', '--', 'membri.yaml'], { cwd: loc, env });
  git(['commit', '-q', '-m', `Membru nou: ${curat} (${n})`, '--', 'membri.yaml'], { cwd: loc, env });
  return { adaugat: true, id, nume: curat, nivel: n };
}

// Scenariul B: colegul intră într-o organizație din depozitul ei. Clonează în `organizatii\<id>` (id-ul din loc.yaml al
// depozitului) și verifică omul: membru, numele din Git, administratorul agenților pe alt calculator. Rulată din nou,
// aduce ce e nou (doar înainte, fără unire). → { loc, spus }
function intra(adresa, a, { env = process.env } = {}) {
  const I = require('./nucleu/instalare');
  const { dateLoc, ID } = require('./nucleu/structura');
  const radacina = path.resolve(a.radacina || path.dirname(PROGRAM));
  const personal = path.join(radacina, 'personal');
  // Membrul fără loc personal (Liviu, 22 dec.: „construiește să avem și posibilitatea fără loc personal”; propunerea
  // din 24 nov., punctul 2): îl recunoaștem după numele din Git, ca sesiunile din organizație (`om.omulDeAici`).
  const faraLoc = !fs.existsSync(path.join(personal, 'loc.yaml'));
  if (faraLoc && a['fara-loc-personal'] !== true) throw new Error(`Întâi nivelul 1: locul personal nu e pe acest calculator (${personal}). Rulezi întâi: node instaleaza.js --nume "<Numele>" --email <adresa> --asistent "<Personaj>". Sau intri fără loc personal, ca membru simplu, fără asistent personal: node instaleaza.js intra <adresa> --fara-loc-personal.`);
  let numeGit = '';
  if (faraLoc) {
    const g = git(['config', 'user.name'], { cwd: radacina, env });
    numeGit = g.status === 0 ? String(g.stdout).trim() : '';
    if (!numeGit) throw new Error('Fără loc personal, te recunosc după numele tău din Git, pe care Git nu-l are. Rulezi în PowerShell git config --global user.name "<Numele tău, cum e în membrii organizației>", apoi din nou comanda.');
  }
  let om = faraLoc ? null : omulDeLaCalculator(personal);
  const adr = String(adresa || '').trim();
  if (!adr) throw new Error('Spune adresa depozitului organizației: node instaleaza.js intra <adresa> (ți-o dă cine a făcut organizația; pe github.com, butonul „Code” al depozitului).');
  if (!I.ADRESA.test(adr)) throw new Error(`„${adr}” nu arată a adresă de depozit. Pe github.com, butonul „Code” al depozitului dă adresa, de forma https://github.com/<cont>/<organizatie>.git.`);
  const spus = [];
  const dirOrg = path.join(radacina, 'organizatii');
  fs.mkdirSync(dirOrg, { recursive: true });
  const tmp = path.join(radacina, `.intra-${process.pid}-${Date.now()}`);
  let loc;
  try {
    const c = git(['clone', '-q', adr, tmp], { env: { ...env, ...I.CU_CONT }, timeout: 300000 });
    if (c.status !== 0) throw new Error(`Nu pot aduce organizația de la ${I.faraParola(adr)}: ${String(c.stderr || '').trim().split('\n')[0] || 'Git n-a spus de ce'}. Verifici adresa, că ți s-a dat acces la depozit pe github.com și că ești logat(ă) acolo.`);
    const d = dateLoc(tmp);
    if (d.fel !== 'organizatie') throw new Error(`Depozitul de la ${I.faraParola(adr)} nu e o organizație founderOS (n-are loc.yaml de organizație). Nu-l pun pe calculator.`);
    const id = String(d.id || '').trim();
    if (!ID.test(id)) throw new Error(`Organizația din depozit are un id care nu se poate folosi ca folder („${id}”).`);
    loc = path.join(dirOrg, id);
    if (fs.existsSync(path.join(loc, 'loc.yaml'))) {
      const acum = git(['remote', 'get-url', 'origin'], { cwd: loc, env });
      const url = acum.status === 0 ? String(acum.stdout).trim() : '';
      if (url !== adr) throw new Error(`Pe calculator e deja organizația „${id}”, în ${loc}, ${url ? `legată de alt depozit (${I.faraParola(url)})` : 'fără depozit la distanță'}. N-o ating.`);
      const p = git(['pull', '-q', '--ff-only'], { cwd: loc, env: { ...env, ...I.CU_CONT }, timeout: 300000 });
      spus.push(p.status === 0 ? `Organizația „${d.nume || id}” era deja pe calculator, în ${loc}: am adus ce era nou.` : `Organizația „${d.nume || id}” era deja pe calculator, în ${loc}; ce e nou n-a putut fi adus acum (${String(p.stderr || '').trim().split('\n')[0]}): vine la pornirea sesiunii.`);
    } else {
      if (fs.existsSync(loc) && fs.readdirSync(loc).length) throw new Error(`Folderul ${loc} există și nu e gol. Nu-l ating.`);
      if (fs.existsSync(loc)) fs.rmdirSync(loc);
      // pe Windows, un fișier abia scris poate fi ținut o clipă de antivirus: câteva încercări, apoi eroarea
      for (let i = 0; ; i++) {
        try { fs.renameSync(tmp, loc); break; } catch (e) { if (i >= 9 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300); }
      }
      spus.push(`Organizația „${d.nume || id}” e adusă pe calculator, în ${loc}.`);
    }
  } finally {
    if (fs.existsSync(tmp)) fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
  }
  if (faraLoc) {
    const m = require('./nucleu/om').membrul(loc, numeGit);
    om = m ? { id: String(m.id), nume: String(m.nume || m.id) } : { id: require('./nucleu/om').slug(numeGit), nume: numeGit };
    spus.push('Intri fără loc personal, ca membru simplu: asistentul personal nu te însoțește, iar programul te recunoaște după numele din Git. Trimiterea, partajarea și ștergerea îți cer acordul. Locul personal îl poți face oricând, cu nivelul 1.');
  }
  spus.push(...verificariColeg(loc, om, { env, faraLoc }));
  return { loc, spus };
}

// Cele trei verificări ale colegului, fiecare cu „ce faci acum” când nu merge. → rânduri.
function verificariColeg(loc, om, { env = process.env, faraLoc = false } = {}) {
  const I = require('./nucleu/instalare');
  const { dateLoc } = require('./nucleu/structura');
  const membrii = I.membriiOrganizatiei(loc);
  const eu = membrii.find((m) => m.id === om.id);
  const admin = String(dateLoc(loc).admin_agenti || '');
  const numeAdmin = (membrii.find((m) => m.id === admin) || {}).nume || admin;
  const r = [];
  r.push(eu ? `Ești în membrii organizației, ca „${eu.nume}”.`
    : `Nu ești în membrii organizației: ${om.nume} („${om.id}”) lipsește din membri.yaml. Ce faci acum: îi spui lui ${numeAdmin || 'cine a făcut organizația'} să te adauge, cu id-ul „${om.id}”, apoi rulezi din nou aceeași comandă.`);
  const r2 = git(['config', 'user.name'], { cwd: loc, env });
  const numeGit = r2.status === 0 ? String(r2.stdout).trim() : '';
  const m = numeGit ? require('./nucleu/om').membrul(loc, numeGit) : null;
  const bun = eu ? eu.nume : om.nume;
  const { slug } = require('./nucleu/om');
  const alMeu = numeGit && [om.id, slug(om.nume)].includes(slug(numeGit));
  // fără loc personal, numele din Git e chiar omul: cât nu e în membri, se potrivește după adăugare
  if (!eu && faraLoc) r.push(`Numele tău din Git („${numeGit}”) se potrivește cu membri.yaml după ce ești adăugat(ă) acolo exact cu acest nume.`);
  else if (!eu && alMeu) r.push(`Numele tău din Git („${numeGit}”) e cel din locul tău personal; cu membri.yaml se potrivește după ce ești adăugat(ă) acolo cu același nume.`);
  else {
    r.push(m && String(m.id) === om.id ? `Numele tău din Git („${numeGit}”) se potrivește cu cel din membri.`
      : `${numeGit ? `Numele tău din Git („${numeGit}”) nu e al tău ${eu ? 'în membri.yaml' : 'nici în locul personal'}` : 'Git nu are numele tău'}: commiturile și taskurile tale ar purta alt nume. Ce faci acum: rulezi în PowerShell git config --global user.name "${bun}".`);
  }
  if (!admin) r.push('Organizația n-are administrator al agenților (admin_agenti în loc.yaml): lucrul ei autonom nu rulează nicăieri. Ce faci acum: îi spui celui care a făcut-o.');
  else if (admin === om.id) r.push(`Administratorul agenților organizației ești tu: lucrul ei autonom (somnul și rutinele) pornește de pe ceasul tău. Dacă îi pornești ceasul în cloud, rulează acolo, în contul care ține ceasul ei. Ce faci acum: dacă rulează deja pe calculatorul altcuiva, îi spui să schimbe admin_agenti în loc.yaml; altfel, nimic.`);
  else r.push(`Rutinele organizației rulează pe ceasul ei (în cloud, dacă îl are acolo, altfel pe calculatorul lui ${numeAdmin}, administratorul agenților). Pe calculatorul tău rulează doar ce cere calculator la asistenții la care ești gazda.`);
  return r;
}

function main(argv, { env = process.env } = {}) {
  const a = argumente(argv);
  const [cmd, pas] = a._;
  const radacina = path.resolve(a.radacina || path.dirname(PROGRAM));
  const personal = path.join(radacina, 'personal');
  const I = () => require('./nucleu/instalare');
  if (!cmd) {
    const r = instaleaza(a, { env });
    const I_ = I();
    return `${r.spus.map((x) => `- ${x}`).join('\n')}\n\n${I_.text(I_.verificare(personal, { env, program: PROGRAM }))}`;
  }
  if (cmd === 'stare') {
    const sistem = I().programul({ env });
    const v = I().verificare(personal, { env, program: PROGRAM, sistem });
    // nivelul 2, câte o listă pe organizație de pe calculator (fără ateliere)
    const org = I().verificareOrganizatii(personal, { env, program: PROGRAM, sistem, nivel1: v });
    // membrul simplu (fără loc personal, cu organizații pe calculator): nivelul 1 nu e de făcut, se spune într-un rând
    const faraLoc = !fs.existsSync(path.join(personal, 'loc.yaml')) && org.length > 0;
    const n1 = faraLoc ? 'Fără loc personal: lucrezi ca membru simplu, fără asistent personal. Nivelul 1 îl faci doar dacă vrei.\n' : I().text(v);
    // versiunea programului (26 nov.), pe primul rând: „founderOS 2.1.404” (cifra din mijloc e pasul mare, 12 dec.)
    return a.json ? `${JSON.stringify({ ...v, ...(faraLoc ? { faraLocPersonal: true } : {}), organizatii: org }, null, 1)}\n` : `${require('./nucleu/versiune').text(PROGRAM)}\n${[n1, ...org.map((x) => I().text(x))].join('\n')}`;
  }
  if (cmd === 'organizatie' && pas === 'copie') {
    const adresa = a._[2];
    if (!adresa) throw new Error('Spune adresa depozitului: node instaleaza.js organizatie copie <adresa> --loc <organizatie> (pe github.com, butonul „Code” al depozitului nou).');
    const org = organizatiaAleasa(radacina, a.loc);
    const r = I().leagaCopiaOrganizatiei(org, adresa);
    const nume = require('./nucleu/structura').dateLoc(org).nume || path.basename(org);
    const cate = r.urcate === 1 ? 'un commit' : `${r.urcate} commituri`;
    if (!r.nou) return r.urcate ? `Organizația „${nume}” era deja legată de ${r.adresa}; am urcat ce rămăsese (${cate}). Ultimul commit e acolo.\n` : `Organizația „${nume}” era deja legată de ${r.adresa}, iar ultimul commit e acolo. N-am schimbat nimic.\n`;
    return `Organizația „${nume}” e legată de ${r.adresa} (ramura ${r.ramura}) și a ajuns acolo (${cate}). De acum, fiecare sesiune își trimite singură munca, la pornire și la sfârșit.\nUn coleg intră, după ce îi dai acces la depozit pe github.com și e în membri.yaml, rulând pe calculatorul lui: node "${path.join(PROGRAM, 'instaleaza.js')}" intra ${r.adresa}\n`;
  }
  if (cmd === 'organizatie' && pas === 'membru') {
    const org = organizatiaAleasa(radacina, a.loc);
    const r = adaugaMembru(org, { nume: a.nume, om: a.om, nivel: a.nivel }, { env });
    const numeOrg = require('./nucleu/structura').dateLoc(org).nume || path.basename(org);
    return r.adaugat
      ? `${r.nume} e în membrii organizației „${numeOrg}”, cu id-ul „${r.id}” și nivelul ${r.nivel}. Id-ul trebuie să fie cel din founderOS-ul lui; dacă nu e, comanda „intra” de pe calculatorul lui îi spune id-ul bun.\n`
      : `În membrii organizației „${numeOrg}” e deja cineva cu id-ul „${r.id}”: îl las cum e.\n`;
  }
  if (cmd === 'organizatie') {
    if (pas) return null;
    const r = organizatie(a, { env });
    return `${r.spus.map((x) => `- ${x}`).join('\n')}\n\n${I().text(I().verificare(r.loc, { nivel: 2, env, program: PROGRAM }))}`;
  }
  if (cmd === 'intra') {
    const r = intra(pas, a, { env });
    return `${r.spus.map((x) => `- ${x}`).join('\n')}\n\n${I().text(I().verificare(r.loc, { nivel: 2, env, program: PROGRAM }))}`;
  }
  if (cmd === 'noteaza') {
    if ([a.merge === true, a['nu-merge'] !== undefined, a['nu-vreau'] === true].filter(Boolean).length > 1) throw new Error('Spui doar una: --merge, --nu-merge "<ce ai văzut>" sau --nu-vreau.');
    const merge = a.merge === true ? true : a['nu-merge'] !== undefined ? false : null;
    // un pas „dacă vrei” pe care omul nu-l vrea: nu i se mai amintește (proba 122)
    const n = I().noteaza(personal, pas, { merge, text: a['nu-merge'] === true ? '' : a['nu-merge'], nuVreau: a['nu-vreau'] === true });
    return `Notat: ${pas}, ${n.nu_vreau ? 'nu-l vrea; nu i se mai amintește' : n.merge ? 'merge' : `nu merge (${n.text})`}, ${I().dataScurta(n.la)}\n`;
  }
  if (cmd === 'alege') {
    if (!pas) {
      const l = I().proceseDeAles(personal);
      // 10 dec. (§19, 124): lista e de exemple; nimic nu se pune din oficiu, în afară de întreținere
      return `Exemple de rutine gata făcute. Omul alege una, o schimbă după ce vrea sau spune ce vrea, iar asistentul personal face rutina de la zero; nimic nu se pune fără el, în afară de întreținere.\n${l.map((p) => `- ${p.id}: ${p.titlu}, ${p.ce}${p.pus ? '; pus deja' : p.sePoate ? '' : `; nu se poate alege acum: ${p.motiv}`}`).join('\n')}\n`;
    }
    const r = I().alegeProces(personal, pas);
    const titlu = (I().proceseDeAles(personal).find((p) => p.id === pas) || {}).titlu || pas;
    return r.deja ? `Rutina „${titlu}” e pusă deja; o schimbi vorbind cu asistentul personal.\n` : `Rutina „${titlu}” e pusă în locul personal (${r.fisiere.length} fișiere). O rulează ceasul, la ora ei.${(r.cu || []).map((x) => ` Cu ea a venit și „${(I().PROCESE_ASISTENT.find((y) => y.id === x) || { titlu: x }).titlu}”: ${I().VIN_CU_DIMINEATA[x].ce}.`).join('')}\n`;
  }
  if (cmd === 'urmareste') {
    const r = I().urmareste(personal, { id: a.id, titlu: a.titlu, ce: a.ce, cadenta: a.cadenta || undefined, ore: a.ore || undefined, surse: a.surse || [] });
    return `Rutina „${r.id}” e pusă în locul personal (${r.fisiere.length} fișiere): caută pe internet${r.surse.length ? ` și deschide pagini doar de pe ${r.surse.join(', ')}` : ', fără să deschidă pagini'}. O rulează ceasul, la ora ei, de a doua zi.\n`;
  }
  if (cmd === 'copie') {
    if (!pas) throw new Error('Spune adresa depozitului: node instaleaza.js copie <adresa> (pe github.com, butonul „Code” al depozitului nou).');
    const r = I().leagaCopia(personal, pas);
    const cate = r.urcate === 1 ? 'un commit' : `${r.urcate} commituri`;
    if (!r.nou) return r.urcate ? `Locul personal era deja legat de ${r.adresa}; am urcat ce rămăsese (${cate}). Ultimul commit e acolo.\n` : `Locul personal era deja legat de ${r.adresa}, iar ultimul commit e acolo. N-am schimbat nimic.\n`;
    return `Locul personal e legat de ${r.adresa} (ramura ${r.ramura}) și memoria a ajuns acolo (${cate}). De acum, fiecare sesiune își trimite singură munca, la pornire și la sfârșit.\nÎn depozit sunt și conversațiile cu asistentul personal, de aceea rămâne privat; secretele (fișierele .env) nu pleacă.\n`;
  }
  return null;
}

const AJUTOR = 'Folosire: node instaleaza.js --nume "<Numele>" --email <adresa> --asistent "<Personaj>" [--voce "<cum vorbește>"] [--om <id>] | stare [--json] | noteaza <pas> --merge | --nu-merge "<ce ai văzut>" | --nu-vreau | alege [dimineata | seara] | urmareste --id <id> --titlu "<titlu>" --ce "<ce>" [--cadenta …] [--ore …] [--surse …] | copie <adresa> | organizatie --nume "<Numele organizației>" [--id <id>] | organizatie copie <adresa> [--loc <organizatie>] | organizatie membru --nume "<Numele întreg>" [--om <id>] [--nivel admin|standard|citire] [--loc <organizatie>] | intra <adresa>';

if (require.main === module) {
  try {
    const t = main(process.argv.slice(2));
    if (t === null) { console.log(AJUTOR); process.exitCode = 1; } else process.stdout.write(t);
  } catch (e) { console.error(e.message); process.exit(1); }
}

module.exports = { main, instaleaza, idDinNume, aduIndrumari, aduSomnul, organizatie, adaugaMembru, intra, idOrganizatie, verificariColeg };
