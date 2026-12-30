'use strict';
// Așezarea pe disc și structura unui loc (§5, §6), după Metodologia Organizația adaptivă: Sistemul Operațional (macroprocese,
// procese, activități, cazuri), Sistemul de Creștere (strategii, proiecte, livrabile), taskurile, comune celor două,
// și Jurnalul Operațional. Ierarhia se ține prin trimiteri în antet, nu prin foldere în foldere: un nivel opțional
// (divizie, subproces, etapă) nu schimbă nicio cale. Toate căile programului se iau de aici; nimeni nu le compune de mână.
//
//   C:\founderos\{program, personal, organizatii\<id>, arhiva}

const fs = require('fs');
const path = require('path');
const { parseaza } = require('./yaml');

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const ID_TASK = /^t-\d{8}-[a-z0-9]{8}$/;
// Cazul deschis de om: <proces>-<AAAALLZZ>-<8 aleator>; de timp: <proces>-<AAAA-LL-ZZ>; de email: <proces>-<AAAA-LL-ZZ>t<HH>.
const ID_CAZ = /^[a-z0-9][a-z0-9-]{0,63}-(\d{8}-[a-z0-9]{8}|\d{4}-\d{2}-\d{2}(t\d{2})?)$/;

// C:\founderos\organizatii\yobi → C:\founderos ; C:\founderos\personal → C:\founderos
function radacina(loc) {
  const parinte = path.dirname(path.resolve(loc));
  return path.basename(parinte).toLowerCase() === 'organizatii' ? path.dirname(parinte) : parinte;
}

const locPersonal = (loc) => path.join(radacina(loc), 'personal');

// Locul unei comenzi a programului (`jurnal.js`, `task.js`, `caz.js`, `proiect.js`, `model.js`): `--loc`, scos din
// argumente, altfel locul care cuprinde folderul curent (el sau cel mai apropiat părinte cu `loc.yaml`). Fără niciunul,
// comanda ar scrie în afara oricărui loc (proba 122: o observație pusă din rădăcina instalării a rămas într-un folder
// `jurnal-operational` al rădăcinii, fără Git și fără responsabil): oprire, cu ce faci. Ajutorul merge oriunde.
function loculComenzii(argv, cwd = process.cwd()) {
  const i = argv.indexOf('--loc');
  if (i >= 0) return path.resolve(argv.splice(i, 2)[1]);
  for (let d = path.resolve(cwd); ;) {
    if (fs.existsSync(path.join(d, 'loc.yaml'))) return d;
    const sus = path.dirname(d);
    if (sus === d) break;
    d = sus;
  }
  if (!argv.length || argv[0] === 'ajutor') return path.resolve(cwd);
  throw new Error(`Folderul ${path.resolve(cwd)} nu e un loc founderOS și nici nu e într-unul: comanda ar scrie în afara oricărui loc. O rulezi din folderul locului (personal sau organizatii\\<id>) sau îi dai --loc <calea locului>.`);
}

// Locul care cuprinde folderul dat (el sau cel mai apropiat părinte cu `loc.yaml`), sau null.
function loculCareCuprinde(dir) {
  for (let d = path.resolve(dir); ;) {
    if (fs.existsSync(path.join(d, 'loc.yaml'))) return d;
    const sus = path.dirname(d);
    if (sus === d) return null;
    d = sus;
  }
}

// Locurile de sub rădăcina founderOS: întâi spațiul personal, apoi organizațiile.
function locurile(oricare) {
  const r = radacina(oricare);
  const org = path.join(r, 'organizatii');
  const lista = [path.join(r, 'personal'), ...(fs.existsSync(org) ? fs.readdirSync(org).sort().map((f) => path.join(org, f)) : [])];
  return lista.filter((x) => fs.existsSync(path.join(x, 'loc.yaml')));
}

const citesteYaml = (p) => { try { return parseaza(fs.readFileSync(p, 'utf8')) || {}; } catch { return {}; } };
const dateLoc = (loc) => citesteYaml(path.join(loc, 'loc.yaml'));
const membri = (loc) => (citesteYaml(path.join(loc, 'membri.yaml')).membri || []).map((m) => String(m.id));
// personal | organizatie
const felulLocului = (loc) => (dateLoc(loc).fel === 'personal' ? 'personal' : 'organizatie');

// Anul din id-ul unui task: t-20261112-… → 2026. Fișierul unui task nu se mută niciodată.
const anulTaskului = (id) => String(id).slice(2, 6);
// Ziua de azi (sau a unui moment) în ora calculatorului, AAAA-LL-ZZ: zilele sunt ale oamenilor. Cu toISOString ar fi
// ziua din UTC, deci între miezul nopții și ora 2–3 ziua de ieri (raportul 20: taskuri, cazuri și conversații din „12 nov.” pe 13).
const ziLocala = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const anul = (moment) => String(moment || new Date().toISOString()).slice(0, 4);

// Căile, relative la loc, cu „/”.
const cale = {
  harta: () => 'harta.md',
  divizie: (id) => `divizii/${id}.md`,
  macroprocese: () => 'operational/macroprocese',
  macroproces: (id) => `operational/macroprocese/${id}.md`,
  procese: () => 'operational/procese',
  dirProces: (id) => `operational/procese/${id}`,
  proces: (id) => `operational/procese/${id}/proces.md`,
  standardProces: (id) => `operational/procese/${id}/standard.md`,
  activitati: (proces) => `operational/procese/${proces}/activitati`,
  activitate: (proces, id) => `operational/procese/${proces}/activitati/${id}.md`,
  // obiectele organizației (metodologia 1.4, §3a): câte un fișier pe obiect, lângă procese
  obiecte: () => 'operational/obiecte',
  obiect: (id) => `operational/obiecte/${id}.md`,
  // promisiunea de valoare (metodologia 1.4, §3), în rădăcina unui loc de organizație
  promisiune: () => 'promisiune.md',
  cazuri: () => 'operational/cazuri',
  caz: (id, an) => `operational/cazuri/${an}/${id}.md`,
  strategii: () => 'crestere/strategii',
  strategie: (id) => `crestere/strategii/${id}.md`,
  proiecte: () => 'crestere/proiecte',
  dirProiect: (id) => `crestere/proiecte/${id}`,
  proiect: (id) => `crestere/proiecte/${id}/proiect.md`,
  standardProiect: (id) => `crestere/proiecte/${id}/standard.md`,
  livrabile: (proiect) => `crestere/proiecte/${proiect}/livrabile`,
  livrabil: (proiect, id) => `crestere/proiecte/${proiect}/livrabile/${id}.md`,
  taskuri: () => 'taskuri',
  task: (id) => `taskuri/${anulTaskului(id)}/${id}.md`,
  jurnal: () => 'jurnal-operational',
  observatie: (id) => `jurnal-operational/${String(id).slice(0, 4)}/${id}.md`,
  locYaml: () => 'loc.yaml',
  // pachetele de conector livrate unei organizații (13 dec.; §6, §10): doar cod, cu `livrare.json`; nicio cheie
  conectoriLivrati: () => 'conectori',
  conectorLivrat: (id) => `conectori/${id}`,
  reguli: () => 'reguli.md',
  cunoastere: () => 'cunoastere',
  aliasuri: () => 'cunoastere/aliasuri.yaml',
  preferinte: () => 'cunoastere/profil/preferinte',
  // profilul omului, în locul personal (S37): ce a confirmat la onboarding și vocea lui, care merge cu el peste tot
  profil: () => 'cunoastere/profil',
  voce: () => 'cunoastere/profil/voce.md',
  voceDetaliat: () => 'cunoastere/profil/voce-detaliat.md',
  deConfirmat: () => 'cunoastere/profil/de-confirmat.md',
  // cifrele profilului (emailuri citite, vocea măsurată, WhatsApp, timpul, costul), scrise doar de comenzile programului
  cifre: () => 'cunoastere/profil/cifre.yaml',
  whatsapp: () => 'cunoastere/profil/whatsapp.md',
  // corpusul și testul vocii, doar pe acest calculator, șterse după test
  voceLocal: () => '.founderos/voce',
  metodologie: () => 'cunoastere/metodologie.md',
  formate: () => 'cunoastere/formate.md',
  // forma diagramei procesului (metodologia 1.4; până la 1 dec., „schema.md”)
  diagrama: () => 'cunoastere/diagrama.md',
  // drumul unui asistent sau al unui rol nou, făcut în loc (27 dec.; §7)
  asistentNou: () => 'cunoastere/asistent-nou.md',
  stare: () => 'memorie/stare.md',
  decizii: () => 'memorie/decizii',
  // urma unei sesiuni de Jurnal e o hotărâre (docs/memoria-organizatiei.md §8): <AAAA-LL-ZZ>-sesiune-jurnal-<zona>
  // (cele dinainte de 1 dec., <AAAA-LL-ZZ>-sedinta-<zona>, stau în același folder)
  sesiuneJurnal: (id) => `memorie/decizii/${id}.md`,
  lectii: () => 'memorie/lectii',
  conversatii: () => 'memorie/conversatii',
  sesiuni: () => 'memorie/sesiuni',
  rulari: () => 'memorie/rulari',
  // ce a verificat asistentul prin conectori, la instalarea unui nivel (§22), în locul personal
  instalare: () => 'memorie/instalare.yaml',
  roluri: () => 'roluri',
  hartaRoluri: () => 'roluri/harta.md',
  dirRol: (rol) => `roluri/${rol}`,
  fisa: (rol) => `roluri/${rol}/fisa.md`,
  // caietul rolului, pe părți (docs/memoria-agentilor.md §3): notele zilei în `caiet.md`; în `caiet/` „pe de rost”,
  // cuprinsul temelor (făcut de program), temele și istoricul, pe ani
  caiet: (rol) => `roluri/${rol}/caiet.md`,
  dirCaiet: (rol) => `roluri/${rol}/caiet`,
  peDeRost: (rol) => `roluri/${rol}/caiet/pe-de-rost.md`,
  cuprinsCaiet: (rol) => `roluri/${rol}/caiet/cuprins.md`,
  tema: (rol, tema) => `roluri/${rol}/caiet/${tema}.md`,
  dirIstoricCaiet: (rol) => `roluri/${rol}/caiet/istoric`,
  istoricCaiet: (rol, an) => `roluri/${rol}/caiet/istoric/${an}.md`,
  // somnul (D §6): nota fiecărui somn și semnul ultimului
  somn: () => 'memorie/somn',
  notaSomnului: (data) => `memorie/somn/${data}.md`,
  semnSomn: () => 'memorie/somn/semn.json',
  // în locul personal: semnul somnului omului pe conversațiile lui dintr-o organizație, câte unul pe organizație, și
  // lista „Țin de <organizație>” (docs/memoria-organizatiei.md §3)
  semnSomnOrganizatiei: (org) => `memorie/somn/organizatii/${org}.json`,
  tinDe: () => 'memorie/tin-de.md',
  // într-o organizație (memoria organizației §6): semnul verificării săptămânale a memoriei, cu constatările ei, și ce a
  // închis fiecare om din rândurile lui de dimineață cu „am văzut” (un fișier pe om, scris doar pentru el)
  semnVerificare: () => 'memorie/somn/verificare.json',
  vazutDimineata: (om) => `memorie/dimineata/${om}.json`,
  // extrasul din profil, ținut la zi de somn (D §5)
  peScurt: () => 'cunoastere/profil/pe-scurt.md',
  schimbariRol: (rol) => `roluri/${rol}/schimbari.md`,
  biblioteca: (rol) => `roluri/${rol}/biblioteca`,
  indrumari: (rol) => `roluri/${rol}/indrumari`,
};

// Calea unui task, recunoscută de sincronizare (unirea automată) și de căutare.
const CALE_TASK = /^taskuri\/\d{4}\/t-\d{8}-[a-z0-9]{8}\.md$/;

// ---------- Fusul orar al locului (ceasul în cloud, §8a punctul 5) ----------
// Zilele, orele ferestrelor și „azi” se judecă în ora locală a procesului Node (`getHours`, `getDate`). Containerul din
// cloud e pe UTC, deci ar muta ferestrele cu două-trei ore și ar schimba ziua între miezul nopții și 3. Locul își spune
// fusul (`fus_orar` în loc.yaml; implicit Europe/Bucharest), iar programul îl pune în `TZ` la încărcarea acestui
// modul, înaintea oricărui `Date` al comenzii sau al hook-ului, când comanda rulează într-un loc (`--loc`, folderul
// proiectului Claude sau folderul curent): calculul calendarului rămâne același. Pe un calculator care e deja în fusul
// locului nu se schimbă nimic (nici mediul).
const FUS_IMPLICIT = 'Europe/Bucharest';
function fusValid(f) {
  if (!f || typeof f !== 'string') return false;
  try { new Intl.DateTimeFormat('en-US', { timeZone: f }); return true; } catch { return false; }
}
// Fusul locului: `fus_orar` din loc.yaml, dacă e unul cunoscut, altfel cel implicit.
function fusulLocului(loc) {
  const f = loc ? String(dateLoc(loc).fus_orar || '').trim() : '';
  return fusValid(f) ? f : FUS_IMPLICIT;
}
const fusulProcesului = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return null; } };
// Pune fusul locului în mediul procesului, când diferă de cel în care e. Întoarce fusul pus sau null (nimic schimbat).
// În afara oricărui loc nu se atinge nimic.
function puneFusul(loc, env = process.env) {
  if (!loc) return null;
  const fus = fusulLocului(loc);
  if (fusulProcesului() === fus && (!env.TZ || env.TZ === fus)) return null;
  env.TZ = fus;
  return fus;
}
// Locul comenzii la pornire, pentru fus: `--loc` din argumente, altfel folderul proiectului Claude (hook-urile), altfel
// folderul curent, urcând până la `loc.yaml`.
function loculPornirii(argv = process.argv, env = process.env, cwd = process.cwd()) {
  const i = argv.indexOf('--loc');
  const dir = i >= 0 && argv[i + 1] ? argv[i + 1] : env.CLAUDE_PROJECT_DIR || cwd;
  try { return loculCareCuprinde(dir); } catch { return null; }
}
try { puneFusul(loculPornirii()); } catch { /* fusul procesului rămâne */ }

module.exports = {
  ID, ID_TASK, ID_CAZ, CALE_TASK, cale, anul, ziLocala, anulTaskului, radacina, locPersonal, loculComenzii, loculCareCuprinde, locurile, citesteYaml, dateLoc, membri, felulLocului,
  FUS_IMPLICIT, fusulLocului, puneFusul, loculPornirii,
};
