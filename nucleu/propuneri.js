'use strict';
// Propunerea (diagrama procesului, partea a doua; docs/diagrama-procesului.md, punctul 3; §13): o schimbare a modelului
// făcută de agent din aplicație nu ajunge direct la ceilalți. Stă ca propunere până când omul apasă „Păstrează” sau
// „Renunță”.
//
// Forma: un folder al omului, în afara locului (`%LOCALAPPDATA%\founderOS\propuneri\<amprenta locului>\<om>\<id>\`),
// cu `propunere.json` și `model/`, copia fișierelor procesului, la aceleași căi ca în loc. Agentul schimbă doar copia.
// De ce așa: folderul nu e în Git, deci nu pleacă la colegi și nu-l ia nicio salvare (nici `git add -A` de la sfârșitul
// unei sesiuni); cazurile în lucru citesc mai departe modelul din loc; pagina îl găsește după reîncărcare; „Renunță”
// îl șterge și nu rămâne nimic. Pagina vede propunerea citind modelul cu fișierele ei puse peste cele din loc
// (`model.cuSuprapunere`), cu aceleași funcții ca modelul adevărat; aceeași suprapunere, cu fișierele din Git de la o
// dată, dă „cum a fost” (`procesLa`).
//
// „Păstrează” (administratorii organizației, `nivel: admin`): verifică întâi că fișierele din loc sunt cele de la
// începutul propunerii și n-au lucru nesalvat al altei sesiuni (incidentul din pachetul 17), apoi le scrie și le
// comite singure, doar pe ele, cu omul ca autor și cu observația sau proiectul din care vine. Alt membru o trimite ca
// observație în Jurnal, cu schimbarea atașată (`jurnal-operational/<an>/<observatie>/propunere/`), iar un
// administrator o păstrează de acolo.

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const model = require('./model');
const { ID, cale } = require('./structura');

const C = () => require('./contract');
const S = () => require('./sincronizare');
const jurnal = () => require('./jurnal');

const ID_PROPUNERE = /^p-\d{8}-[a-f0-9]{6}$/;
const PROCESE = cale.procese();
const eroare = (cod, mesaj, camp = null) => Object.assign(new Error(mesaj), { cod, camp });
const moment = (d = new Date()) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
const amprenta = (t) => (t === null || t === undefined ? null : crypto.createHash('sha1').update(String(t)).digest('hex'));
const posix = (p) => p.split(path.sep).join('/');
const TEXT_MAX = 8000;

// ---------- Unde stau ----------

function radacina() {
  if (process.env.FOUNDEROS_PROPUNERI) return path.resolve(process.env.FOUNDEROS_PROPUNERI);
  return process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'founderOS', 'propuneri') : path.join(os.tmpdir(), 'founderos-propuneri');
}
function alLocului(loc) {
  const r = fs.realpathSync(loc);
  return crypto.createHash('sha256').update(process.platform === 'win32' ? r.toLowerCase() : r).digest('hex').slice(0, 16);
}
const dirOmului = (loc, om) => path.join(radacina(), alLocului(loc), om);
function dirPropunerii(loc, om, id) {
  if (!ID_PROPUNERE.test(String(id))) throw eroare('validare', '„id” e id-ul unei propuneri (p-AAAALLZZ-xxxxxx).', 'id');
  return path.join(dirOmului(loc, om), id);
}

// Fișierele de sub un folder, ca { cale relativă cu „/” → text }; `prefix` se pune înaintea căii.
function fisiereDin(dir, prefix = '') {
  const out = {};
  const umbla = (d) => {
    let intrari = [];
    try { intrari = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of intrari) {
      const abs = path.join(d, e.name);
      if (e.isDirectory()) umbla(abs);
      else if (e.isFile()) out[`${prefix}${posix(path.relative(dir, abs))}`] = fs.readFileSync(abs, 'utf8');
    }
  };
  umbla(dir);
  return out;
}
// Fișierele unui proces din loc: { 'operational/procese/<id>/…' → text }.
const fisiereProces = (loc, id) => (ID.test(String(id)) ? fisiereDin(path.join(loc, cale.dirProces(id)), `${cale.dirProces(id)}/`) : {});

// ---------- Citirea ----------

function citesteMeta(dir) {
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'propunere.json'), 'utf8'));
  return { ...m, dir };
}
function scrieMeta(m) {
  const { dir, ...rest } = m;
  fs.writeFileSync(path.join(dir, 'propunere.json'), `${JSON.stringify(rest, null, 2)}\n`);
  return m;
}

// Procesele din copia propunerii (un proces nou apare aici abia după ce l-a scris agentul).
function proceseleDin(m) {
  const dir = path.join(m.dir, 'model', ...PROCESE.split('/'));
  let p = [];
  try { p = fs.readdirSync(dir, { withFileTypes: true }).filter((x) => x.isDirectory() && ID.test(x.name)).map((x) => x.name); } catch { p = []; }
  return [...new Set([...(m.proces ? [m.proces] : []), ...p])];
}

// Fișierele propunerii, ca suprapunere peste loc: ce e în copie, plus `null` pentru ce era la început și a scos agentul.
function suprapunerea(m) {
  const copie = fisiereDin(path.join(m.dir, 'model'));
  const s = { ...copie };
  for (const rel of Object.keys(m.baza || {})) if (!(rel in copie)) s[rel] = null;
  return s;
}

const citesteDinLoc = (loc, rel) => { try { return fs.readFileSync(path.join(loc, rel), 'utf8'); } catch { return null; } };
// Căile pe care propunerea le schimbă față de ce e acum în loc.
function schimbate(loc, m) {
  return Object.entries(suprapunerea(m)).filter(([rel, t]) => citesteDinLoc(loc, rel) !== t).map(([rel]) => rel).sort();
}

const alProceselor = (ids) => (e) => ids.some((p) => e.cheie === `proces:${p}` || e.cheie.startsWith(`activitate:${p}/`) || e.cheie.startsWith(`subproces:${p}/`));

// Elementele procesului (proces, activități, subprocese), citite cu fișierele suprapuse.
function elementeCu(loc, fisiere_, ids) {
  return model.cuSuprapunere(loc, fisiere_, () => C().construieste(loc, { tot: true, erori: false, doarModel: true }).elemente.filter(alProceselor(ids)));
}

// Ce ar face programul să greșească în procesele propunerii (`model.js verifica`, doar pe ele).
function erorileCu(loc, fisiere_, ids) {
  const pref = ids.map((p) => `${cale.dirProces(p)}/`);
  return model.cuSuprapunere(loc, fisiere_, () => model.verifica(loc)).filter((t) => pref.some((x) => t.startsWith(x)))
    .map((t) => { const i = t.indexOf(': '); return i > 0 ? { cale: t.slice(0, i), mesaj: t.slice(i + 2) } : { cale: '', mesaj: t }; });
}

// Forma din contract (1.6) a unei propuneri. `vie(lucrare)`: lucrarea agentului mai rulează pe acest server?
function forma(loc, m, { eu, admin, vie = () => false }) {
  const ids = proceseleDin(m);
  const sup = suprapunerea(m);
  const el = ids.length ? elementeCu(loc, sup, ids) : [];
  const p = el.find((e) => e.tip === 'proces') || null;
  let stare = m.stare || 'gata';
  if (stare === 'lucreaza' && !vie(m.lucrare)) stare = 'eroare';
  return {
    id: m.id, proces: p ? p.id : m.proces || null, titlu: p ? p.titlu : m.titlu || 'Proces nou', nou: !!(p && !fs.existsSync(path.join(loc, cale.proces(p.id)))),
    de: `om:${m.om}`, la: m.creata_la, din: m.din || null, stare, lucrare: stare === 'lucreaza' ? m.lucrare || null : null,
    mesaj: stare === 'eroare' ? m.mesaj || 'Asistentul s-a oprit înainte să termine (serverul a fost oprit între timp). Spune din nou ce vrei.' : null,
    rezumat: m.rezumat || null, conversatie: (m.conversatie || []).map((x) => ({ de: x.de, text: x.text, la: x.la, loc: x.loc || null, cost: Number.isFinite(x.cost) ? x.cost : null })),
    imagine: !!m.imagine, elemente: el, erori: ids.length ? erorileCu(loc, sup, ids) : [], schimbate: schimbate(loc, m),
    observatie: m.observatie || null, poatePastra: admin, aOmului: !m.observatie && m.om === eu,
    // 1.27: gesturile cu mouse-ul de dat înapoi (`nucleu/gesturi-diagrama.js`); una trimisă ca observație nu le mai are
    pasiInapoi: m.observatie ? 0 : (m.inapoi || []).length,
  };
}

// Propunerile omului de la calculator, cele mai noi întâi.
function aleOmului(loc, om) {
  const d = dirOmului(loc, om);
  let f = [];
  try { f = fs.readdirSync(d).filter((x) => ID_PROPUNERE.test(x)); } catch { f = []; }
  return f.map((x) => { try { return citesteMeta(path.join(d, x)); } catch { return null; } }).filter(Boolean).sort((a, b) => String(b.creata_la).localeCompare(String(a.creata_la)));
}

// Propunerile trimise ca observație, atașate observațiilor deschise din Jurnal.
function atasate(loc) {
  const out = [];
  for (const o of jurnal().lista(loc, { stare: jurnal().STARI_DESCHISE })) {
    const dir = path.join(loc, o.cale.replace(/\.md$/, ''), 'propunere');
    if (!fs.existsSync(path.join(dir, 'propunere.json'))) continue;
    try { out.push({ ...citesteMeta(dir), observatie: `observatie:${o.id}`, atasata: true }); } catch { /* atașament stricat: observația rămâne */ }
  }
  return out;
}

// GET /contract/propuneri: ale omului și cele atașate observațiilor deschise.
function lista(loc, { eu, vie } = {}) {
  const admin = C().eAdmin(loc, eu);
  return [...aleOmului(loc, eu), ...atasate(loc)].map((m) => forma(loc, m, { eu, admin, vie }));
}

// ---------- Crearea și conversația ----------

function creeaza(loc, { om, proces = null, din = null, acum = new Date() }) {
  if (proces !== null && (!ID.test(String(proces)) || !fs.existsSync(path.join(loc, cale.proces(proces))))) throw eroare('inexistent', `Nu există procesul „${proces}”.`, 'proces');
  if (din !== null && !/^(observatie|proiect):[a-z0-9][a-z0-9-]*$/.test(String(din))) throw eroare('validare', '„din” e cheia unei observații sau a unui proiect.', 'din');
  const id = `p-${acum.toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex')}`;
  const dir = dirPropunerii(loc, om, id);
  const fis = proces ? fisiereProces(loc, proces) : {};
  for (const [rel, t] of Object.entries(fis)) {
    const abs = path.join(dir, 'model', ...rel.split('/'));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, t);
  }
  fs.mkdirSync(path.join(dir, 'model', ...PROCESE.split('/')), { recursive: true });
  return scrieMeta({ id, dir, proces, om, creata_la: moment(acum), din, baza: Object.fromEntries(Object.entries(fis).map(([r, t]) => [r, amprenta(t)])), conversatie: [], sesiune: null, rezumat: null, imagine: null, stare: 'gata' });
}

const citeste = (loc, om, id) => {
  const dir = dirPropunerii(loc, om, id);
  if (!fs.existsSync(path.join(dir, 'propunere.json'))) throw eroare('inexistent', 'Propunerea nu mai e: s-a păstrat sau s-a renunțat la ea.', 'id');
  return citesteMeta(dir);
};
const actualizeaza = (m, schimbare) => scrieMeta(Object.assign(m, schimbare));

// Imaginea adusă de om (o diagramă, o poză cu o tablă): stă în folderul propunerii, de unde o citește agentul.
const IMAGINI = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
function puneImaginea(m, { tip, date }) {
  if (!IMAGINI[tip]) throw eroare('validare', 'Imaginea e PNG, JPEG, WebP sau GIF.', 'imagine');
  const buf = Buffer.from(String(date || ''), 'base64');
  if (!buf.length || buf.length > 8 * 1024 * 1024) throw eroare('validare', 'Imaginea lipsește sau are peste 8 MB.', 'imagine');
  const nume = `imagine.${IMAGINI[tip]}`;
  fs.writeFileSync(path.join(m.dir, nume), buf);
  return actualizeaza(m, { imagine: nume });
}

// ---------- Păstrarea, renunțarea, trimiterea ----------

const numeOm = (loc, om) => (C().membrii(loc).find((x) => x.id === om) || { nume: om }).nume;
const autorul = (loc, om) => `${numeOm(loc, om)} <${om}@founderos.local>`;

// Scrie în loc fișierele propunerii, după ce verifică baza și lucrul nesalvat. Întoarce căile scrise.
function scrieInLoc(loc, m) {
  const sup = suprapunerea(m);
  const cai = schimbate(loc, m);
  if (!cai.length) throw eroare('validare', 'Propunerea nu schimbă nimic față de modelul de acum.');
  const nesalvate = fs.existsSync(path.join(loc, '.git')) ? S().nesalvate(loc) : new Map();
  for (const rel of cai) {
    const acum = citesteDinLoc(loc, rel);
    const baza = Object.prototype.hasOwnProperty.call(m.baza || {}, rel) ? m.baza[rel] : null;
    if (amprenta(acum) !== baza) throw eroare('conflict', `„${rel}” s-a schimbat de când a început propunerea (altcineva a schimbat procesul între timp). Renunță și cere din nou, pe modelul de acum.`, 'id');
    if (nesalvate.has(rel)) throw eroare('conflict', `„${rel}” are lucru nesalvat al altei sesiuni din acest loc. Se salvează întâi acela; propunerea rămâne și o poți păstra după.`, 'id');
  }
  for (const rel of cai) {
    const abs = path.join(loc, ...rel.split('/'));
    if (sup[rel] === null) fs.rmSync(abs, { force: true });
    else { fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, sup[rel]); }
  }
  return cai;
}

const titlulProcesului = (loc, m) => { const ids = proceseleDin(m); const p = ids.length ? elementeCu(loc, suprapunerea(m), ids).find((e) => e.tip === 'proces') : null; return p ? p.titlu : m.proces || 'proces nou'; };
const dinText = (loc, din) => {
  if (!din) return '';
  const [tip, id] = din.split(':');
  return tip === 'observatie' ? ` (din observația ${id})` : ` (din proiectul ${id})`;
};

// „Păstrează”: o propunere a omului sau una atașată unei observații (`observatie`: cheia ei).
function pastreaza(loc, { om, id, observatie = null }) {
  if (!C().eAdmin(loc, om)) throw eroare('interzis', 'Doar administratorii organizației păstrează o schimbare a modelului. Trimite-o ca observație: un administrator o păstrează din Jurnal.', 'id');
  const m = observatie ? atasata(loc, observatie, id) : citeste(loc, om, id);
  const titlu = titlulProcesului(loc, m);
  const cai = scrieInLoc(loc, m);
  const din = m.din || m.observatie || null;
  const rezumat = m.rezumat ? `: ${m.rezumat.length > 240 ? `${m.rezumat.slice(0, 239).trimEnd()}…` : m.rezumat}` : '';
  const de = m.om !== om ? `, propusă de ${numeOm(loc, m.om)}` : '';
  // „din …” rămâne întreg, la sfârșit: e legătura schimbării cu motivul ei
  const mesaj = `Schimbarea procesului „${titlu}”, păstrată de ${numeOm(loc, om)}${de}${rezumat}${dinText(loc, din)}`;
  let inPlus = [];
  if (m.observatie) {
    const o = jurnal().inchide(loc, m.observatie.slice('observatie:'.length), { urmare: 'ajustare', lamurire: `Schimbarea propusă a fost păstrată de ${numeOm(loc, om)}.` }, { de: `om:${om}` });
    fs.rmSync(m.dir, { recursive: true, force: true });
    inPlus = [o.cale, posix(path.relative(loc, m.dir))];
  }
  let comis = false;
  try { comis = S().salveazaCai(loc, mesaj, [...cai, ...inPlus], { autor: autorul(loc, om) }); } catch (e) { throw eroare('indisponibil', `Schimbarea e scrisă în model, dar commitul n-a mers: ${e.message}`); }
  if (!m.observatie) fs.rmSync(m.dir, { recursive: true, force: true });
  return { fisiere: cai, comis, mesaj, proces: proceseleDin({ ...m, dir: m.dir })[0] || m.proces };
}

// „Renunță”: propunerea omului se șterge; una atașată unei observații o închide un administrator, fără schimbare.
function renunta(loc, { om, id, observatie = null }) {
  if (!observatie) {
    const m = citeste(loc, om, id);
    fs.rmSync(m.dir, { recursive: true, force: true });
    return { sters: true };
  }
  if (!C().eAdmin(loc, om)) throw eroare('interzis', 'Doar administratorii organizației hotărăsc asupra unei schimbări propuse din Jurnal.', 'id');
  const m = atasata(loc, observatie, id);
  const o = jurnal().inchide(loc, observatie.slice('observatie:'.length), { urmare: 'nimic', lamurire: `Schimbarea propusă nu s-a păstrat (${numeOm(loc, om)}).` }, { de: `om:${om}` });
  fs.rmSync(m.dir, { recursive: true, force: true });
  try { S().salveazaCai(loc, `Schimbarea propusă în ${observatie} nu s-a păstrat (${numeOm(loc, om)})`, [o.cale, posix(path.relative(loc, m.dir))], { autor: autorul(loc, om) }); } catch { /* rămâne pentru salvarea următoare */ }
  return { sters: true };
}

function atasata(loc, observatie, id) {
  const m = atasate(loc).find((x) => x.observatie === observatie && (!id || x.id === id));
  if (!m) throw eroare('inexistent', 'Schimbarea propusă nu mai e atașată observației (s-a hotărât deja).', 'id');
  return m;
}

// Membrul fără dreptul de a păstra: propunerea pleacă în Jurnal ca observație, cu schimbarea atașată.
function trimite(loc, { om, id, text = '' }) {
  const m = citeste(loc, om, id);
  if (!schimbate(loc, m).length) throw eroare('validare', 'Propunerea nu schimbă nimic față de modelul de acum.');
  const titlu = titlulProcesului(loc, m);
  const ids = proceseleDin(m);
  const cerere = (m.conversatie || []).filter((x) => x.de === 'om').map((x) => `„${x.text}”`).join(', ');
  const corp = [`Propun o schimbare a procesului „${titlu}”${m.rezumat ? `: ${m.rezumat}` : '.'}`, cerere ? `Am cerut: ${cerere}.` : '', String(text || '').trim(),
    'Schimbarea e atașată: un administrator o vede pe diagramă și o păstrează sau nu.'].filter(Boolean).join('\n\n');
  const r = C().executa(loc, 'observatie.adauga', { text: corp, fel: 'oportunitate', despre: ids[0] && fs.existsSync(path.join(loc, cale.proces(ids[0]))) ? `proces:${ids[0]}` : null, subiect: `Schimbare propusă: ${titlu}`.slice(0, 120) }, { de: `om:${om}`, client: 'interfata:baza' });
  if (r.eroare) throw eroare(r.eroare.cod, r.eroare.mesaj, r.eroare.camp);
  const o = r.element;
  const tinta = path.join(loc, o.cale.replace(/\.md$/, ''), 'propunere');
  fs.mkdirSync(tinta, { recursive: true });
  fs.cpSync(path.join(m.dir, 'model'), path.join(tinta, 'model'), { recursive: true });
  if (m.imagine && fs.existsSync(path.join(m.dir, m.imagine))) fs.copyFileSync(path.join(m.dir, m.imagine), path.join(tinta, m.imagine));
  const { dir, ...rest } = m;
  fs.writeFileSync(path.join(tinta, 'propunere.json'), `${JSON.stringify({ ...rest, stare: 'gata', lucrare: null }, null, 2)}\n`);
  try { S().salveazaCai(loc, `Schimbare propusă ca observație: „${titlu}” (${numeOm(loc, om)})`, [posix(path.relative(loc, tinta))], { autor: autorul(loc, om) }); } catch { /* rămâne pentru salvarea următoare */ }
  fs.rmSync(m.dir, { recursive: true, force: true });
  return { observatie: o.cheie };
}

// ---------- „Cum a fost”: procesul la o dată, din istoricul locului ----------

function procesLa(loc, id, la) {
  if (!ID.test(String(id))) throw eroare('validare', '„proces” e id-ul unui proces.', 'proces');
  // o zi (sfârșitul ei) sau un moment al zilei, în ora calculatorului (proba 34a: tot istoricul SalesONE era dintr-o zi)
  const m = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?$/.exec(String(la));
  if (!m || !Number.isFinite(Date.parse(`${m[1]}T${m[2] || '00:00'}:00`))) throw eroare('validare', '„la” e o zi, AAAA-LL-ZZ, sau un moment, AAAA-LL-ZZTHH:MM.', 'la');
  if (!fs.existsSync(path.join(loc, '.git'))) throw eroare('indisponibil', 'Locul nu are istoric (nu e un repo Git).', 'la');
  const git = (args) => S().git(loc, ['-c', 'core.quotepath=false', ...args]);
  const pana = new Date(`${m[1]}T${m[2] || '23:59'}:59`);
  const commit = git(['rev-list', '-1', `--before=${pana.toISOString()}`, 'HEAD']).out.trim();
  if (!commit) throw eroare('inexistent', `Locul nu are istoric până la ${la.replace('T', ', ora ')}.`, 'la');
  const dir = cale.dirProces(id);
  const vechi = {};
  for (const rel of git(['ls-tree', '-r', '-z', '--name-only', commit, '--', `${dir}/`]).out.split('\0').filter(Boolean)) {
    const r = git(['show', `${commit}:${rel}`]);
    if (r.cod === 0) vechi[rel] = r.out;
  }
  if (!vechi[cale.proces(id)]) throw eroare('inexistent', `Procesul nu exista la ${la.replace('T', ', ora ')}.`, 'la');
  const sup = { ...vechi };
  for (const rel of Object.keys(fisiereProces(loc, id))) if (!(rel in sup)) sup[rel] = null;
  const data = git(['show', '-s', '--format=%aI', commit]).out.trim();
  return { proces: id, la, commit: commit.slice(0, 7), din: data ? new Date(data).toISOString().replace(/\.\d{3}Z$/, 'Z') : null, elemente: elementeCu(loc, sup, [id]) };
}

// ---------- Verificarea copiei, pentru agent (`model.js verifica --propunere <folder>`) ----------

function verificaDir(loc, dir) {
  const m = citesteMeta(path.resolve(dir));
  const ids = proceseleDin(m);
  return ids.length ? erorileCu(loc, suprapunerea(m), ids).map((x) => `${x.cale}: ${x.mesaj}`) : ['propunerea nu are încă niciun proces în model/operational/procese/'];
}

module.exports = {
  ID_PROPUNERE, TEXT_MAX, radacina, dirOmului, dirPropunerii, creeaza, citeste, actualizeaza, puneImaginea, lista, aleOmului, atasate, forma,
  suprapunerea, schimbate, proceseleDin, pastreaza, renunta, trimite, procesLa, verificaDir, fisiereProces, elementeCu,
};
