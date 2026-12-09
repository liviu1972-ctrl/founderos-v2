'use strict';
// Interfețele (§13): al treilea fel de pachet, după rol și conector. O interfață e o pagină peste contract: citește
// instantaneul și cheamă operațiile, prin serverul local al programului (`nucleu/server-interfata.js`). Nu ține date,
// nu are reguli și nu scrie fișiere; ce nu se poate face prin contract nu se face din ea.
//
// Un pachet de interfață stă în `interfete/<id>/` al locului pachetelor: `pachet.yaml` (cu `fel: interfata` și
// `contract`, versiunea contractului pe care o cere), `fisa.md`, `istoric.md`, `pagina/**` (fișierele statice, cu
// bibliotecile grafice în ele), `teste/*.test.js` și, la un pachet compilat la sursa lui, `sursa/` (sursele, uneltele
// și lock-ul, §18), care nu se servește și nu ajunge în organizație. O organizație are o singură interfață, declarată în `loc.yaml`
// (`interfata: <id>`) și instalată în `<loc>/interfata/` dintr-o versiune publicată; fără declarație, e cea de bază,
// care vine cu programul (`interfete/baza/`), ca Gmail, Calendar și Drive la conectori.

const fs = require('fs');
const path = require('path');
const { builtinModules, isBuiltin } = require('module');
const { spawnSync } = require('child_process');
const { parseaza } = require('./yaml');
const { ID, dateLoc } = require('./structura');

const PROGRAM = path.join(__dirname, '..');
const IMPLICITA = 'baza';
const DIR_BAZA = path.join(PROGRAM, 'interfete', IMPLICITA);
// Zona de lucru (§13, tranșa A): aplicația sistemului de lucru de bază, tot un pachet de interfață, cu
// `aplicatie: sistem-de-lucru`. Vine cu programul, ca baza, dar se pornește doar unde e declarată (`zona_de_lucru:`
// în loc.yaml), la `/zona/` pe același server. Scrie doar prin operațiile pe task, caz și `observatie.adauga`.
const ZONA = 'zona-de-lucru';
const DIR_ZONA = path.join(PROGRAM, 'interfete', ZONA);
const APLICATII = ['founderos', 'sistem-de-lucru'];
// Piesele comune ale celor două aplicații din aceeași suită (raportul 35a): rama, piesele, diagrama, logica, stilul,
// fontul, iconițele și licențele lor. Sursa e una, interfața de bază; Zona de lucru a programului are o copie întocmai
// (un pachet de interfață e întreg în folderul lui, deci se servește și se verifică singur). Copia o face
// `node interfata.js comune`; `comuneDepartate` spune ce s-a depărtat, iar testele o cer goală.
const COMUNE = ['pagina/comun.css', 'pagina/comun.js', 'pagina/iconite.js', 'pagina/logica.js', 'pagina/diagrama.js', 'pagina/diagrama-vedere.js',
  'pagina/fonturi/inter-latin.woff2', 'pagina/fonturi/inter-latin-ext.woff2', 'licente/inter-OFL-1.1.txt', 'licente/lucide-ISC.txt'];
// Ce piese comune diferă între sursă (baza) și copia din `dir` (implicit Zona de lucru a programului).
function comuneDepartate(dir = DIR_ZONA) {
  return COMUNE.filter((rel) => {
    const a = path.join(DIR_BAZA, rel);
    const b = path.join(dir, rel);
    return !fs.existsSync(b) || !fs.readFileSync(a).equals(fs.readFileSync(b));
  });
}
// Aduce piesele comune din sursă în copia din `dir`; întoarce ce s-a schimbat.
function aduComunele(dir = DIR_ZONA) {
  const schimbate = comuneDepartate(dir);
  for (const rel of schimbate) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.copyFileSync(path.join(DIR_BAZA, rel), path.join(dir, rel));
  }
  return schimbate;
}
const OPERATII_ZONEI = (nume) => /^(task|caz)\./.test(nume) || nume === 'observatie.adauga';
const VERSIUNE = /^\d+\.\d+\.\d+$/;
// cu `isBuiltin`: în Node 22, `builtinModules` nu are `node:test` (proba pe Linux din 9 dec.; ca în pachet-conector.js)
const PE_SET = new Set(builtinModules.flatMap((m) => [m, `node:${m}`]));
const BUILTIN = { has: (m) => PE_SET.has(m) || (typeof isBuiltin === 'function' && isBuiltin(m)) };

// Fișierele de pagină pe care le servește serverul, cu tipul lor. Altele nu stau în `pagina/`.
const TIPURI = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
};
const TEXT = ['.html', '.css', '.js', '.mjs', '.json', '.svg'];

// Ce nu face o interfață, căutat în textul paginii. Paza de la rulare e a serverului (CSP: doar „self”).
const OPRITE = [
  { re: /\b(?:https?|wss?|ftp):\/\/(?!www\.w3\.org\/)/i, ce: 'are o adresă din afară: o interfață nu iese în rețea, folosește doar serverul contractului' },
  { re: /(?:\b(?:src|href|action)\s*=\s*["']|url\(\s*["']?)\/\//i, ce: 'are o adresă fără protocol („//…”), care iese în rețea' },
  { re: /\b(?:localStorage|sessionStorage|indexedDB)\b/, ce: 'ține date în browser: o interfață nu ține date, le citește din instantaneu' },
  { re: /\b(?:showSaveFilePicker|showDirectoryPicker|requestFileSystem|webkitRequestFileSystem)\b/, ce: 'scrie fișiere: o interfață scrie doar prin operațiile contractului' },
  { re: /\b(?:WebSocket|EventSource|sendBeacon|RTCPeerConnection)\b/, ce: 'deschide o legătură pe care serverul contractului nu o are' },
  { re: /\brequire\s*\(|\bfrom\s+["']node:|\bimport\s*\(\s*["']node:/, ce: 'are cod Node: pagina rulează în browser, nu pe calculator' },
  { re: /\bfetch\s*\(\s*["'`](?!\/(?:contract|server)\/)/, ce: 'cere altceva decât serverul contractului (`/contract/…`, `/server/…`)' },
];

// Bibliotecile instalate la sursă (`sursa/node_modules`) nu sunt ale pachetului: nu se citesc și nu se publică.
const LA_SURSA = 'sursa/node_modules';
function fisiere(dir, baza = dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    const rel = path.relative(baza, p).split(path.sep).join('/');
    if (rel === LA_SURSA) return [];
    return e.isDirectory() ? fisiere(p, baza) : [rel];
  }).sort();
}
const citesteYaml = (p) => { try { return parseaza(fs.readFileSync(p, 'utf8')) || {}; } catch { return {}; } };
const lista = (v) => (Array.isArray(v) ? v.map(String) : v ? [String(v)] : []);

// Pachetul unei interfețe, din `pachet.yaml`.
function citeste(dir) {
  const p = citesteYaml(path.join(dir, 'pachet.yaml'));
  return { dir: path.resolve(dir), id: String(p.id || ''), nume: String(p.nume || p.id || ''), descriere: String(p.descriere || ''),
    versiune: String(p.versiune || ''), fel: String(p.fel || ''), contract: String(p.contract || ''), reteta: Number(p.reteta || 0),
    // §13: fața founderOS (lipsa rândului) sau aplicația sistemului de lucru de bază
    aplicatie: String(p.aplicatie || 'founderos') };
}

// Zona de lucru a unei organizații, când e declarată în loc.yaml (`zona_de_lucru: <id>`): cea a programului sau una
// făcută după rețetă, instalată în `<loc>/zona-de-lucru/`. Fără declarație, null: procesele din baza se lucrează din chat.
function aZonei(loc) {
  const declarata = dateLoc(loc).zona_de_lucru;
  if (!declarata) return null;
  const id = String(declarata);
  if (id === ZONA) return { ...citeste(DIR_ZONA), dinProgram: true, eroare: null };
  const dir = path.join(loc, ZONA);
  if (!fs.existsSync(path.join(dir, 'pachet.yaml'))) return { id, dir, dinProgram: false, eroare: `loc.yaml declară Zona de lucru „${id}”, dar ea nu e instalată în ${dir}.` };
  const p = citeste(dir);
  if (p.id !== id) return { ...p, dinProgram: false, eroare: `loc.yaml declară Zona de lucru „${id}”, dar în ${dir} e instalată „${p.id}”.` };
  return { ...p, dinProgram: false, eroare: null };
}

// Interfața unei organizații: cea declarată în `loc.yaml` și instalată în `<loc>/interfata/`, altfel cea de bază.
// Întoarce pachetul, cu `eroare` când declarația nu are o interfață instalată care să i se potrivească.
function aLocului(loc) {
  const declarata = dateLoc(loc).interfata;
  const id = declarata ? String(declarata) : IMPLICITA;
  if (id === IMPLICITA) return { ...citeste(DIR_BAZA), dinProgram: true, eroare: null };
  const dir = path.join(loc, 'interfata');
  if (!fs.existsSync(path.join(dir, 'pachet.yaml'))) return { id, dir, dinProgram: false, eroare: `loc.yaml declară interfața „${id}”, dar ea nu e instalată în ${dir} (node interfata.js instaleaza ${id} --loc …).` };
  const p = citeste(dir);
  if (p.id !== id) return { ...p, dinProgram: false, eroare: `loc.yaml declară interfața „${id}”, dar în ${dir} e instalată „${p.id}”.` };
  return { ...p, dinProgram: false, eroare: null };
}

// ---------- Verificarea ----------

// Ce lipsește sau iese din structură la un pachet de interfață: rânduri „cale: problema”; goală înseamnă că trece.
// Cere: folosește doar serverul contractului, nu scrie fișiere, nu iese în rețea, are teste care trec.
function verifica(dirPachet, { instalare = true, conventii = {} } = {}) {
  const dir = path.resolve(dirPachet);
  const probleme = [];
  const pb = (cale, m) => probleme.push(`${cale}: ${m}`);
  const exista = (rel) => fs.existsSync(path.join(dir, rel));
  const text = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
  const p = citeste(dir);
  const { VERSIUNE: CONTRACT } = require('./contract');

  if (!ID.test(p.id)) pb('pachet.yaml', `id-ul („${p.id}”) nu e un id`);
  if (path.basename(dir) !== p.id) pb('pachet.yaml', `id-ul („${p.id}”) nu e numele folderului („${path.basename(dir)}”)`);
  if (!VERSIUNE.test(p.versiune)) pb('pachet.yaml', `versiunea („${p.versiune}”) nu are forma 1.2.3`);
  if (p.fel !== 'interfata') pb('pachet.yaml', '`fel` nu e „interfata”');
  if (!APLICATII.includes(p.aplicatie)) pb('pachet.yaml', `\`aplicatie\` e „sistem-de-lucru” (Zona de lucru) sau lipsește (fața founderOS); nu „${p.aplicatie}”`);
  for (const k of ['nume', 'descriere']) if (!citesteYaml(path.join(dir, 'pachet.yaml'))[k]) pb('pachet.yaml', `lipsește \`${k}\``);
  if (!p.contract) pb('pachet.yaml', '`contract` lipsește: versiunea contractului pe care o cere interfața');
  else if (!require('../contract/verifica').compatibil(p.contract)) pb('pachet.yaml', `cere contractul ${p.contract}, iar programul are ${CONTRACT}`);
  if (conventii.reteta && p.reteta < conventii.reteta) pb('pachet.yaml', `făcut după rețeta ${p.reteta}; rețeta e acum la ${conventii.reteta}: de adus la zi (vezi reteta/istoric.md)`);

  for (const rel of ['fisa.md', 'istoric.md', 'pagina/index.html']) if (!exista(rel)) pb(rel, 'lipsește');
  if (exista('istoric.md') && VERSIUNE.test(p.versiune) && !new RegExp(`^## ${p.versiune.replace(/\./g, '\\.')}\\b`, 'm').test(text('istoric.md'))) pb('istoric.md', `nu are intrarea versiunii ${p.versiune} (\`## ${p.versiune}, …\`)`);
  if (exista('pachet.json')) pb('pachet.json', 'îl face instalarea în organizație, nu stă în pachet');

  // §18: nimic de instalat și nimic de compilat la client. `pagina/` e gata făcută, cu bibliotecile, fonturile și
  // iconițele copiate în ea; un pachet compilat la sursa lui își ține sursele, uneltele și lock-ul în `sursa/`, care
  // nu se servește și nu ajunge în organizație.
  const toate = fisiere(dir);
  for (const rel of toate.filter((r) => !r.startsWith('sursa/') && /(^|\/)(package\.json|package-lock\.json|node_modules\/)/.test(r))) { pb(rel, 'nimic de instalat la client: o interfață nu are dependențe de instalat; ce se compilează stă în `sursa/` (cu lock-ul), iar `pagina/` e gata făcută'); }
  for (const rel of toate.filter((r) => r.startsWith('sursa/') && /(^|\/)node_modules\//.test(r))) { pb(rel, 'bibliotecile instalate la sursă nu intră în pachet: doar `sursa/package.json` și lock-ul'); break; }
  if (exista('sursa/package.json') && !exista('sursa/package-lock.json')) pb('sursa/package.json', 'fără `sursa/package-lock.json`: versiunile bibliotecilor de la sursă se fixează printr-un lock');
  const pagina = toate.filter((r) => r.startsWith('pagina/'));
  // 1.10: regula afișării (contract/README.md, „Afișarea (1.10)”), la pachetele care cer 1.10 sau mai nou: în foi și în
  // cod, nicio măsură în pixeli în afara celor îngăduite și niciun prefers-color-scheme. O verificare a pachetului, nu
  // o oprire la rulare: o interfață mai veche se deschide ca până acum.
  const cuAfisarea = (() => { const m = /^(\d+)\.(\d+)$/.exec(p.contract); return !!m && (Number(m[1]) > 1 || Number(m[2]) >= 10); })();
  for (const rel of pagina) {
    const ext = path.extname(rel).toLowerCase();
    if (!TIPURI[ext]) { pb(rel, `nu e un fișier de pagină (${Object.keys(TIPURI).join(' ')})`); continue; }
    if (!TEXT.includes(ext)) continue;
    const t = text(rel);
    for (const o of OPRITE) if (o.re.test(t)) pb(rel, o.ce);
    if (cuAfisarea && ['.css', '.js', '.mjs'].includes(ext)) for (const a of require('./afisare').abateri(t, ext === '.css' ? '.css' : '.js').slice(0, 5)) pb(rel, `afișarea (contractul 1.10): ${a}`);
    // §13: o Zonă de lucru cheamă doar operațiile pe task, caz și `observatie.adauga`; modelul, proiectele și
    // strategiile nu sunt ale ei. Se caută numele operațiilor contractului scrise în pagină.
    if (p.aplicatie === 'sistem-de-lucru' && ['.js', '.mjs', '.html'].includes(ext)) {
      const ale = Object.keys(require('../contract/verifica').OPERATII);
      for (const nume of new Set([...t.matchAll(/['"`]([a-z]+\.[a-z]+)['"`]/g)].map((x) => x[1]).filter((x) => ale.includes(x) && !OPERATII_ZONEI(x)))) pb(rel, `cheamă „${nume}”: o Zonă de lucru scrie doar pe task, caz și cu „observatie.adauga”`);
    }
  }
  for (const rel of toate.filter((r) => !r.startsWith('pagina/') && !r.startsWith('teste/') && !r.startsWith('sursa/') && /\.(c|m)?js$/.test(r))) pb(rel, 'o interfață nu are cod în afara paginii, a testelor și a surselor (`sursa/`)');
  const teste = toate.filter((r) => /^teste\/[^/]+\.test\.(c|m)?js$/.test(r));
  if (!teste.length) pb('teste/', 'nu are niciun test (`teste/*.test.js`)');
  for (const rel of toate.filter((r) => r.startsWith('teste/') && /\.(c|m)?js$/.test(r))) {
    for (const m of text(rel).matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)|\bfrom\s+['"]([^'"]+)['"]/g)) {
      const mod = m[1] || m[2];
      if (!mod.startsWith('.') && !BUILTIN.has(mod)) pb(rel, `folosește „${mod}”, care nu e al lui Node: testele unei interfețe rulează doar cu ce are Node, fără nimic de instalat`);
    }
  }

  // convențiile locului pachetelor: locurile goale, marcajele, secțiunile fișei
  for (const rel of toate.filter((r) => /\.(md|yaml)$/.test(r) && !r.startsWith('pagina/'))) {
    const t = text(rel);
    if (conventii.loc_gol) for (let i = t.indexOf(conventii.loc_gol); i >= 0; i = t.indexOf(conventii.loc_gol, i + 1)) { const sf = t.indexOf(']', i); pb(rel, t.slice(i, sf < 0 ? i + 120 : sf + 1).replace(/\s+/g, ' ')); }
    for (const m of lista(conventii.marcaje_retrase)) if (t.includes(m)) pb(rel, `marcajul „${m}”: se scrie „${conventii.marcaj_neverificat}”`);
  }
  if (exista('fisa.md')) for (const s of lista((conventii.sectiuni || {})['fisa.md'])) if (!new RegExp(`^## ${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'm').test(text('fisa.md'))) pb('fisa.md', `nu are secțiunea „## ${s}”`);

  // testele, rulate; ele pot citi programul (exemplele contractului) din FOUNDEROS_PROGRAM
  if (instalare && teste.length && !probleme.some((x) => /nimic de instalat|nu e al lui Node/.test(x))) {
    // fără NODE_TEST_CONTEXT: verificarea pornită dintr-un test ar raporta testelor de afară și ar ieși mereu cu 0
    const env = { ...process.env, FOUNDEROS_PROGRAM: PROGRAM };
    delete env.NODE_TEST_CONTEXT;
    const t = spawnSync(process.execPath, ['--test', ...teste], { cwd: dir, encoding: 'utf8', timeout: 120000, windowsHide: true, env });
    if (t.status !== 0) pb('teste/', `testele nu trec: ${String(t.stdout || t.stderr || '').split('\n').filter((r) => /^not ok|Error|assert/i.test(r)).slice(0, 3).join(' | ') || `cod ${t.status}`}`);
  }
  return probleme;
}

// ---------- Instalarea într-o organizație ----------

// La client ajunge pagina gata făcută, nu sursele ei (§18): `sursa/` rămâne la autorul pachetului.
const faraSursa = (radacina) => (de) => path.relative(radacina, de).split(path.sep)[0] !== 'sursa';

// Interfața, din ultima versiune publicată, în `<loc>/interfata/`, cu `pachet.json` (sursa, versiunea, ziua), și
// declarată în `loc.yaml`. O organizație are una singură: cea de dinainte pleacă.
function instaleaza({ pachet, loc, azi = require('./structura').ziLocala() }) {
  const P = require('./pachete');
  const sursa = path.resolve(pachet);
  const p = citeste(sursa);
  if (p.fel !== 'interfata' || !ID.test(p.id)) throw new Error(`${sursa} nu e un pachet de interfață.`);
  if (p.id === IMPLICITA) throw new Error(`„${IMPLICITA}” vine cu programul: nu se instalează; se revine la ea cu \`interfata.js scoate\`.`);
  const date = dateLoc(loc);
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) throw new Error(`${loc} nu e un loc founderOS.`);
  if (date.fel === 'personal') throw new Error('O interfață se instalează într-o organizație, nu în locul personal.');
  if (p.aplicatie === 'sistem-de-lucru') return instaleazaZona({ sursa, p, loc });
  const versiuni = P.versiuni(sursa, p.id);
  if (!versiuni.length) throw new Error(`Interfața „${p.id}” nu are nicio versiune publicată (\`pachet.js publica ${p.id}\`).`);
  const versiune = versiuni[versiuni.length - 1];
  const scos = P.scoateVersiunea(sursa, p.id, versiune);
  const tinta = path.join(loc, 'interfata');
  try {
    const { VERSIUNE: CONTRACT } = require('./contract');
    const v = citeste(scos);
    if (!require('../contract/verifica').compatibil(v.contract)) throw new Error(`Interfața „${p.id}” ${versiune} cere contractul ${v.contract}, iar programul are ${CONTRACT}.`);
    fs.rmSync(tinta, { recursive: true, force: true });
    fs.cpSync(scos, tinta, { recursive: true, filter: faraSursa(scos) });
  } finally { fs.rmSync(scos, { recursive: true, force: true }); }
  fs.writeFileSync(path.join(tinta, 'pachet.json'), JSON.stringify({ sursa: sursa.replace(/\\/g, '/'), versiune, instalat_la: azi }, null, 2) + '\n');
  declara(loc, p.id);
  // commit doar pe fișierele instalării (pachetul 17), nu pe tot locul
  require('./sincronizare').salveazaCai(loc, `Interfața „${p.id}” ${versiune}, instalată`, ['interfata', 'loc.yaml']);
  return { ...citeste(tinta), versiune };
}

// Zona de lucru (§13): cea a programului doar se declară (vine cu programul, ca baza); una făcută după rețetă se ia
// din ultima versiune publicată, în `<loc>/zona-de-lucru/`. Aplicația founderOS a organizației nu se schimbă.
function instaleazaZona({ sursa, p, loc }) {
  if (p.id === ZONA && path.resolve(sursa) === path.resolve(DIR_ZONA)) {
    declaraZona(loc, ZONA);
    require('./sincronizare').salveazaCai(loc, 'Zona de lucru, pornită pentru procesele din sistemul de lucru de bază', ['loc.yaml']);
    return { ...citeste(DIR_ZONA), dinProgram: true };
  }
  const P = require('./pachete');
  const versiuni = P.versiuni(sursa, p.id);
  if (!versiuni.length) throw new Error(`Zona de lucru „${p.id}” nu are nicio versiune publicată (\`pachet.js publica ${p.id}\`).`);
  const versiune = versiuni[versiuni.length - 1];
  const scos = P.scoateVersiunea(sursa, p.id, versiune);
  const tinta = path.join(loc, ZONA);
  try {
    if (!require('../contract/verifica').compatibil(citeste(scos).contract)) throw new Error(`Zona de lucru „${p.id}” ${versiune} cere alt contract decât al programului.`);
    fs.rmSync(tinta, { recursive: true, force: true });
    fs.cpSync(scos, tinta, { recursive: true, filter: faraSursa(scos) });
  } finally { fs.rmSync(scos, { recursive: true, force: true }); }
  fs.writeFileSync(path.join(tinta, 'pachet.json'), JSON.stringify({ sursa: path.resolve(sursa).replace(/\\/g, '/'), versiune, instalat_la: require('./structura').ziLocala() }, null, 2) + '\n');
  declaraZona(loc, p.id);
  require('./sincronizare').salveazaCai(loc, `Zona de lucru „${p.id}” ${versiune}, instalată`, [ZONA, 'loc.yaml']);
  return { ...citeste(tinta), versiune };
}

function declaraZona(loc, id) {
  const f = path.join(loc, 'loc.yaml');
  const text = fs.readFileSync(f, 'utf8');
  const fara = text.replace(/^zona_de_lucru:[^\n]*\r?\n?/m, '');
  fs.writeFileSync(f, id ? `${fara.replace(/\s*$/, '\n')}zona_de_lucru: ${id}                # Zona de lucru, aplicația sistemului de lucru de bază (§13), la /zona/\n` : fara);
}

// Organizația nu mai are Zona de lucru: procesele din baza se lucrează din chat.
function scoateZona(loc) {
  const declarata = dateLoc(loc).zona_de_lucru;
  if (!declarata) return null;
  fs.rmSync(path.join(loc, ZONA), { recursive: true, force: true });
  declaraZona(loc, null);
  require('./sincronizare').salveazaCai(loc, `Zona de lucru „${declarata}” scoasă`, [ZONA, 'loc.yaml']);
  return String(declarata);
}

// `interfata: <id>` în `loc.yaml`; fără id, rândul pleacă (cea de bază).
function declara(loc, id) {
  const f = path.join(loc, 'loc.yaml');
  const text = fs.readFileSync(f, 'utf8');
  const fara = text.replace(/^interfata:[^\n]*\r?\n?/m, '');
  fs.writeFileSync(f, id ? `${fara.replace(/\s*$/, '\n')}interfata: ${id}                # interfața organizației (§13); fără rând, cea de bază\n` : fara);
}

// Organizația revine la interfața de bază.
function scoate(loc) {
  const declarata = dateLoc(loc).interfata;
  fs.rmSync(path.join(loc, 'interfata'), { recursive: true, force: true });
  if (declarata) declara(loc, null);
  if (declarata) require('./sincronizare').salveazaCai(loc, `Interfața „${declarata}” scoasă; revine cea de bază`, ['interfata', 'loc.yaml']);
  return declarata ? String(declarata) : null;
}

module.exports = { IMPLICITA, DIR_BAZA, ZONA, DIR_ZONA, APLICATII, TIPURI, OPRITE, COMUNE, comuneDepartate, aduComunele, citeste, aLocului, aZonei, verifica, instaleaza, scoate, scoateZona };
