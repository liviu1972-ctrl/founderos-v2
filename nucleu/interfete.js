'use strict';
// Interfețele (§13): al treilea fel de pachet, după rol și conector. O interfață e o pagină peste contract: citește
// instantaneul și cheamă operațiile, prin serverul local al programului (`nucleu/server-interfata.js`). Nu ține date,
// nu are reguli și nu scrie fișiere; ce nu se poate face prin contract nu se face din ea.
//
// Un pachet de interfață stă în `interfete/<id>/` al locului pachetelor: `pachet.yaml` (cu `fel: interfata` și
// `contract`, versiunea contractului pe care o cere), `fisa.md`, `istoric.md`, `pagina/**` (fișierele statice, cu
// bibliotecile grafice în ele) și `teste/*.test.js`. O organizație are o singură interfață, declarată în `loc.yaml`
// (`interfata: <id>`) și instalată în `<loc>/interfata/` dintr-o versiune publicată; fără declarație, e cea de bază,
// care vine cu programul (`interfete/baza/`), ca Gmail, Calendar și Drive la conectori.

const fs = require('fs');
const path = require('path');
const { builtinModules } = require('module');
const { spawnSync } = require('child_process');
const { parseaza } = require('./yaml');
const { ID, dateLoc } = require('./structura');

const PROGRAM = path.join(__dirname, '..');
const IMPLICITA = 'baza';
const DIR_BAZA = path.join(PROGRAM, 'interfete', IMPLICITA);
const VERSIUNE = /^\d+\.\d+\.\d+$/;
const BUILTIN = new Set(builtinModules.flatMap((m) => [m, `node:${m}`]));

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

function fisiere(dir, baza = dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? fisiere(p, baza) : [path.relative(baza, p).split(path.sep).join('/')];
  }).sort();
}
const citesteYaml = (p) => { try { return parseaza(fs.readFileSync(p, 'utf8')) || {}; } catch { return {}; } };
const lista = (v) => (Array.isArray(v) ? v.map(String) : v ? [String(v)] : []);

// Pachetul unei interfețe, din `pachet.yaml`.
function citeste(dir) {
  const p = citesteYaml(path.join(dir, 'pachet.yaml'));
  return { dir: path.resolve(dir), id: String(p.id || ''), nume: String(p.nume || p.id || ''), descriere: String(p.descriere || ''),
    versiune: String(p.versiune || ''), fel: String(p.fel || ''), contract: String(p.contract || ''), reteta: Number(p.reteta || 0) };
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
  for (const k of ['nume', 'descriere']) if (!citesteYaml(path.join(dir, 'pachet.yaml'))[k]) pb('pachet.yaml', `lipsește \`${k}\``);
  if (!p.contract) pb('pachet.yaml', '`contract` lipsește: versiunea contractului pe care o cere interfața');
  else if (!require('../contract/verifica').compatibil(p.contract)) pb('pachet.yaml', `cere contractul ${p.contract}, iar programul are ${CONTRACT}`);
  if (conventii.reteta && p.reteta < conventii.reteta) pb('pachet.yaml', `făcut după rețeta ${p.reteta}; rețeta e acum la ${conventii.reteta}: de adus la zi (vezi reteta/istoric.md)`);

  for (const rel of ['fisa.md', 'istoric.md', 'pagina/index.html']) if (!exista(rel)) pb(rel, 'lipsește');
  if (exista('istoric.md') && VERSIUNE.test(p.versiune) && !new RegExp(`^## ${p.versiune.replace(/\./g, '\\.')}\\b`, 'm').test(text('istoric.md'))) pb('istoric.md', `nu are intrarea versiunii ${p.versiune} (\`## ${p.versiune}, …\`)`);
  if (exista('pachet.json')) pb('pachet.json', 'îl face instalarea în organizație, nu stă în pachet');

  const toate = fisiere(dir);
  for (const rel of toate.filter((r) => /(^|\/)(package\.json|package-lock\.json|node_modules\/)/.test(r))) { pb(rel, 'o interfață nu are dependențe npm: bibliotecile stau copiate în `pagina/`'); break; }
  const pagina = toate.filter((r) => r.startsWith('pagina/'));
  for (const rel of pagina) {
    const ext = path.extname(rel).toLowerCase();
    if (!TIPURI[ext]) { pb(rel, `nu e un fișier de pagină (${Object.keys(TIPURI).join(' ')})`); continue; }
    if (!TEXT.includes(ext)) continue;
    const t = text(rel);
    for (const o of OPRITE) if (o.re.test(t)) pb(rel, o.ce);
  }
  for (const rel of toate.filter((r) => !r.startsWith('pagina/') && !r.startsWith('teste/') && /\.(c|m)?js$/.test(r))) pb(rel, 'o interfață nu are cod în afara paginii și a testelor');
  const teste = toate.filter((r) => /^teste\/[^/]+\.test\.(c|m)?js$/.test(r));
  if (!teste.length) pb('teste/', 'nu are niciun test (`teste/*.test.js`)');
  for (const rel of toate.filter((r) => r.startsWith('teste/') && /\.(c|m)?js$/.test(r))) {
    for (const m of text(rel).matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)|\bfrom\s+['"]([^'"]+)['"]/g)) {
      const mod = m[1] || m[2];
      if (!mod.startsWith('.') && !BUILTIN.has(mod)) pb(rel, `folosește „${mod}”, care nu e al lui Node: fără dependențe npm`);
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
  if (instalare && teste.length && !probleme.some((x) => /dependențe npm|nu e al lui Node/.test(x))) {
    // fără NODE_TEST_CONTEXT: verificarea pornită dintr-un test ar raporta testelor de afară și ar ieși mereu cu 0
    const env = { ...process.env, FOUNDEROS_PROGRAM: PROGRAM };
    delete env.NODE_TEST_CONTEXT;
    const t = spawnSync(process.execPath, ['--test', ...teste], { cwd: dir, encoding: 'utf8', timeout: 120000, windowsHide: true, env });
    if (t.status !== 0) pb('teste/', `testele nu trec: ${String(t.stdout || t.stderr || '').split('\n').filter((r) => /^not ok|Error|assert/i.test(r)).slice(0, 3).join(' | ') || `cod ${t.status}`}`);
  }
  return probleme;
}

// ---------- Instalarea într-o organizație ----------

// Interfața, din ultima versiune publicată, în `<loc>/interfata/`, cu `pachet.json` (sursa, versiunea, ziua), și
// declarată în `loc.yaml`. O organizație are una singură: cea de dinainte pleacă.
function instaleaza({ pachet, loc, azi = new Date().toISOString().slice(0, 10) }) {
  const P = require('./pachete');
  const sursa = path.resolve(pachet);
  const p = citeste(sursa);
  if (p.fel !== 'interfata' || !ID.test(p.id)) throw new Error(`${sursa} nu e un pachet de interfață.`);
  if (p.id === IMPLICITA) throw new Error(`„${IMPLICITA}” vine cu programul: nu se instalează; se revine la ea cu \`interfata.js scoate\`.`);
  const date = dateLoc(loc);
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) throw new Error(`${loc} nu e un loc founderOS.`);
  if (date.fel === 'personal') throw new Error('O interfață se instalează într-o organizație, nu în locul personal.');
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
    fs.cpSync(scos, tinta, { recursive: true });
  } finally { fs.rmSync(scos, { recursive: true, force: true }); }
  fs.writeFileSync(path.join(tinta, 'pachet.json'), JSON.stringify({ sursa: sursa.replace(/\\/g, '/'), versiune, instalat_la: azi }, null, 2) + '\n');
  declara(loc, p.id);
  // commit doar pe fișierele instalării (pachetul 17), nu pe tot locul
  require('./sincronizare').salveazaCai(loc, `Interfața „${p.id}” ${versiune}, instalată`, ['interfata', 'loc.yaml']);
  return { ...citeste(tinta), versiune };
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

module.exports = { IMPLICITA, DIR_BAZA, TIPURI, OPRITE, citeste, aLocului, verifica, instaleaza, scoate };
