'use strict';
// Pachetele de rol la sursa lor (§7): scheletul unui pachet nou, verificarea structurii și publicarea unei versiuni.
// Programul ține doar invarianții de care depinde instalarea și piesele (texte oficiale, lucrări de referință,
// calendar, evidențe); rețeta, textele comune ale scheletului și convențiile de scriere sunt ale locului pachetelor,
// în `reteta/` (`conventii.yaml`, `schelet/<parte>/`), ca o idee valabilă pentru toate să se schimbe acolo.
//
// Un pachet stă în `pachete/<id>/` al locului pachetelor: `pachet.yaml`, `istoric.md` (schimbările de formă, nu ajung
// în organizații), `rol/**`, `procese/<id>-<proces>/**`. O organizație ia pachetul doar dintr-o versiune publicată:
// tagul Git `<id>-<versiune>`, nu folderul de lucru.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { parseaza, frontmatter } = require('./yaml');
const { ID, cale } = require('./structura');

// Piesele pe care le poate avea un rol, în orice combinație (hotărârea lui Liviu, 12 nov.). Ce e la toate
// (fișa, cunoașterea, procesele, onboardingul organizației, lista schimbărilor) nu e piesă.
// `verificari` (rețeta 3, raportul 113): formularul `rol/verificari.md`, „ce verific aici și când”, umplut la
// onboarding și citit de procesul periodic al rolului; al organizației, deci vine o dată și nu se suprascrie (e în `formulare`).
const PIESE = ['texte-oficiale', 'carti-de-referinta', 'calendar', 'evidente', 'verificari'];
const FORMULAR_VERIFICARI = 'verificari.md';
const CU_BIBLIOTECA = ['texte-oficiale', 'carti-de-referinta'];
const FISA_ANTET = ['id', 'personaj', 'voce', 'functie', 'se_ocupa_de', 'face_singur', 'intreaba_omul', 'nu_face'];
const SE_VERIFICA = ['lunar', 'trimestrial', 'anual', 'niciodata'];
const { PUTERI } = require('./biblioteca');
// Fișierele pe care le face programul în loc, nu pachetul.
const DOAR_IN_LOC = [/^rol\/biblioteca\/cuprins\.md$/, /^rol\/caiet(\.md|\/)/, /^rol\/pachet\.json$/];
// Convențiile fără un loc al pachetelor (un pachet verificat singur): doar ce cere programul.
// `gol_spus` (rețeta 3): golul spus cinstit, „[de aflat: …]”, ce nu se știe încă și se află la onboarding sau mai
// târziu; se numără la `verifica`, dar nu oprește publicarea, ca `loc_gol`.
const CONVENTII_GOALE = { reteta: 0, marcaj_neverificat: '[de verificat]', loc_gol: '[de completat', gol_spus: '[de aflat', marcaje_retrase: [], sectiuni: {}, formulare: [], schelet: {} };

const VERSIUNE = /^(\d+)\.(\d+)\.(\d+)$/;
const comparaVersiuni = (a, b) => { const x = VERSIUNE.exec(a).slice(1).map(Number); const y = VERSIUNE.exec(b).slice(1).map(Number); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };

function fisiere(dir, baza = dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? fisiere(p, baza) : [path.relative(baza, p).split(path.sep).join('/')];
  }).sort();
}

const citesteYaml = (p) => (fs.existsSync(p) ? parseaza(fs.readFileSync(p, 'utf8')) || {} : {});
const lista = (v) => (Array.isArray(v) ? v.map(String) : v ? [String(v)] : []);

// Locul pachetelor al unui pachet: `<loc>/pachete/<id>` sau `<loc>/conectori/<id>` → `<loc>`, dacă are `loc.yaml`.
function loculPachetelor(dirPachet) {
  const loc = path.dirname(path.dirname(path.resolve(dirPachet)));
  return FOLDERE.includes(path.basename(path.dirname(path.resolve(dirPachet)))) && fs.existsSync(path.join(loc, 'loc.yaml')) ? loc : null;
}

// Felurile de pachet și folderul fiecăruia în locul pachetelor: rolurile în `pachete/`, conectorii în `conectori/`,
// interfețele în `interfete/` (§13).
const FELURI = { rol: 'pachete', conector: 'conectori', interfata: 'interfete' };
const FOLDERE = Object.values(FELURI);
const felul = (dirPachet) => { const f = String(citesteYaml(path.join(dirPachet, 'pachet.yaml')).fel || ''); return f === 'conector' || f === 'interfata' ? f : 'rol'; };
// Un id e al unui singur pachet în tot locul, ca tagul `<id>-<versiune>` să nu se calce.
const ocupat = (locPachete, id) => FOLDERE.some((f) => fs.existsSync(path.join(locPachete, f, id)));

function conventii(locPachete) {
  if (!locPachete) return { ...CONVENTII_GOALE };
  const c = citesteYaml(path.join(locPachete, 'reteta', 'conventii.yaml'));
  return { ...CONVENTII_GOALE, ...c, marcaje_retrase: lista(c.marcaje_retrase), formulare: lista(c.formulare), sectiuni: c.sectiuni || {}, schelet: c.schelet || {} };
}

// ---------- Scheletul ----------

// Pachetul nou, din textele comune ale locului pachetelor: `reteta/schelet/baza/**` și, pentru fiecare piesă, părțile
// ei (`schelet:` din convenții). Ce e comun vine scris; ce e specific vine ca loc gol cu întrebarea lui.
function nou(locPachete, id, { piese = [], nume = '', fel = 'rol', forma = 'cont', deLa = null } = {}) {
  if (!ID.test(String(id || ''))) throw new Error(`Id-ul pachetului („${id}”) nu e un id: litere mici, cifre și cratimă.`);
  if (!FELURI[fel]) throw new Error(`Felul pachetului („${fel}”): ${Object.keys(FELURI).join(' sau ')}.`);
  if (ocupat(locPachete, id)) throw new Error(`Pachetul „${id}” există deja în locul pachetelor.`);
  if (fel === 'conector') return nouConector(locPachete, id, { nume, forma });
  if (fel === 'interfata') return nouaInterfata(locPachete, id, { nume, deLa });
  const necunoscute = piese.filter((p) => !PIESE.includes(p));
  if (necunoscute.length) throw new Error(`Piese necunoscute: ${necunoscute.join(', ')}. Piesele sunt: ${PIESE.join(', ')}.`);
  const dir = path.join(locPachete, 'pachete', id);
  if (fs.existsSync(dir)) throw new Error(`Pachetul „${id}” există deja: ${dir}`);
  const c = conventii(locPachete);
  const schelet = path.join(locPachete, 'reteta', 'schelet');
  if (!fs.existsSync(path.join(schelet, 'baza'))) throw new Error(`Locul pachetelor nu are scheletul (${path.join(schelet, 'baza')}).`);
  const parti = ['baza', ...new Set(piese.flatMap((p) => lista(c.schelet[p] || p)))];
  const valori = { id, nume: nume || id, piese: `[${piese.join(', ')}]`, reteta: String(c.reteta) };
  // `<!-- doar: piesa, alta -->` … `<!-- /doar -->`: rânduri ale unui text comun care țin doar de unele piese
  // (în fișă, rândul bibliotecii); rămân dacă pachetul are măcar una, fără semne, altfel pleacă.
  const doar = (s) => s.replace(/^[ \t]*<!-- doar: ([^>]*?) -->[ \t]*\r?\n([\s\S]*?)^[ \t]*<!-- \/doar -->[ \t]*\r?\n?/gm,
    (m, cine, corp) => (cine.split(',').map((x) => x.trim()).some((x) => piese.includes(x)) ? corp : ''));
  const pune = (s) => doar(s).replace(/\{\{(\w+)\}\}/g, (m, k) => (k in valori ? valori[k] : m));
  const scrise = [];
  for (const parte of parti) {
    const sursa = path.join(schelet, parte);
    if (!fs.existsSync(sursa)) throw new Error(`Scheletul nu are partea „${parte}” (${sursa}).`);
    for (const rel of fisiere(sursa)) {
      const tinta = path.join(dir, pune(rel));
      fs.mkdirSync(path.dirname(tinta), { recursive: true });
      fs.writeFileSync(tinta, pune(fs.readFileSync(path.join(sursa, rel), 'utf8')));
      scrise.push(pune(rel));
    }
  }
  // formularele: cele din convenții pe care scheletul le-a adus
  const formulare = c.formulare.filter((f) => fs.existsSync(path.join(dir, 'rol', f)));
  const yaml = path.join(dir, 'pachet.yaml');
  const date = citesteYaml(yaml);
  if (!date.id) throw new Error('Scheletul nu are pachet.yaml cu id.');
  fs.writeFileSync(yaml, fs.readFileSync(yaml, 'utf8').replace(/^formulare:.*$/m, `formulare: [${formulare.join(', ')}]`));
  return { dir, fisiere: [...new Set(scrise)].sort(), formulare };
}

// ---------- Verificarea ----------

// Ce lipsește sau iese din structură la un pachet: o listă de rânduri „cale: problema”. Goală înseamnă că trece.
// `instalare` (implicit da): pachetul se instalează într-un loc temporar, ca să se vadă și procesele și legăturile cum
// le vede o organizație.
function verifica(dirPachet, { instalare = true } = {}) {
  const dir = path.resolve(dirPachet);
  const probleme = [];
  const pb = (cale, m) => probleme.push(`${cale}: ${m}`);
  if (!fs.existsSync(path.join(dir, 'pachet.yaml'))) return [`pachet.yaml: lipsește; ${dir} nu e un pachet`];
  if (felul(dir) === 'conector') return require('./pachet-conector').verifica(dir, { instalare, conventii: conventii(loculPachetelor(dir)) });
  if (felul(dir) === 'interfata') return require('./interfete').verifica(dir, { instalare, conventii: conventii(loculPachetelor(dir)) });
  const c = conventii(loculPachetelor(dir));
  const p = citesteYaml(path.join(dir, 'pachet.yaml'));
  const id = String(p.id || '');
  const versiune = String(p.versiune || '');
  if (!ID.test(id)) pb('pachet.yaml', `id-ul („${id}”) nu e un id`);
  if (path.basename(dir) !== id) pb('pachet.yaml', `id-ul („${id}”) nu e numele folderului („${path.basename(dir)}”)`);
  if (!VERSIUNE.test(versiune)) pb('pachet.yaml', `versiunea („${versiune}”) nu are forma 1.2.3`);
  for (const k of ['nume', 'descriere']) if (!p[k]) pb('pachet.yaml', `lipsește \`${k}\``);
  const piese = lista(p.piese);
  for (const x of piese.filter((x) => !PIESE.includes(x))) pb('pachet.yaml', `piesa „${x}” nu există (${PIESE.join(', ')})`);
  const are = (x) => piese.includes(x);
  const formulare = lista(p.formulare);
  const reteta = Number(p.reteta || 0);
  if (c.reteta && reteta < c.reteta) pb('pachet.yaml', `făcut după rețeta ${reteta}; rețeta e acum la ${c.reteta}: de adus la zi (vezi reteta/istoric.md)`);

  const toate = fisiere(dir);
  const exista = (rel) => fs.existsSync(path.join(dir, rel));
  const text = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
  for (const rel of toate) if (DOAR_IN_LOC.some((r) => r.test(rel))) pb(rel, 'îl face locul, nu stă în pachet');

  // ce e la toate
  for (const rel of ['istoric.md', 'rol/fisa.md', 'rol/schimbari.md', 'rol/indrumari/onboarding.md', 'rol/indrumari/schimbari.md']) if (!exista(rel)) pb(rel, 'lipsește');
  if (exista('istoric.md') && VERSIUNE.test(versiune) && !new RegExp(`^## ${versiune.replace(/\./g, '\\.')}\\b`, 'm').test(text('istoric.md'))) pb('istoric.md', `nu are intrarea versiunii ${versiune} (\`## ${versiune}, …\`)`);
  if (!formulare.includes('organizatia.md')) pb('pachet.yaml', '`formulare` nu are `organizatia.md`: ce află rolul despre organizație');
  for (const f of formulare) if (!exista(`rol/${f}`)) pb(`rol/${f}`, 'formularul e numit în pachet.yaml, dar lipsește');
  if (!toate.some((r) => /^rol\/cunoastere\/[^/]+\.md$/.test(r))) pb('rol/cunoastere/', 'nu are niciun fișier: ce știe rolul despre meserie');
  if (exista('rol/fisa.md')) {
    const d = frontmatter(text('rol/fisa.md')).date || {};
    // asistentul de sistem vine fără personaj: îl alege organizația (Liviu, 30 dec.; §19, 167)
    const cerute = FISA_ANTET.filter((k) => k !== 'personaj' || !require('./asistentul-de-sistem').eDeSistem(id));
    for (const k of cerute) if (d[k] === undefined || d[k] === null || d[k] === '') pb('rol/fisa.md', `antetul nu are \`${k}\``);
    if (d.id !== undefined && String(d.id) !== id) pb('rol/fisa.md', `id-ul fișei („${d.id}”) nu e id-ul pachetului`);
    // Personajul e un nume de chemat, al rolului, nu numele pachetului (proba 08: „Retrospectivele (probă)” chemat pe
    // nume; hotărârea arhitectului, 09). Locul îl poate schimba la instalare (`rol-din-pachet.js --personaj`).
    const fara = (v) => String(v || '').replace(/\([^)]*\)/g, '').trim().toLowerCase();
    if (d.personaj && [p.nume, p.id, d.functie].some((x) => x && fara(x) === fara(d.personaj))) pb('rol/fisa.md', `personajul („${d.personaj}”) e numele pachetului sau al funcției: rolul are un personaj al lui, un nume cu care e chemat (rețeta îl cere la delimitare)`);
  }

  // piesele: fiecare „da” cere piesa ei, iar ce nu e declarat nu stă în pachet
  const carti = toate.filter((r) => /^rol\/biblioteca\/[^/]+\.md$/.test(r) && !/\/(semne|cuprins|schimbari)\.md$/.test(r));
  const cuBiblioteca = CU_BIBLIOTECA.some(are);
  if (cuBiblioteca) {
    if (!carti.length) pb('rol/biblioteca/', 'nu are nicio carte, deși pachetul are bibliotecă');
    for (const rel of ['rol/indrumari/biblioteca.md', 'rol/biblioteca/semne.md']) if (!exista(rel)) pb(rel, 'lipsește (rolul are bibliotecă)');
    if (!formulare.includes('biblioteca/semne.md')) pb('pachet.yaml', '`formulare` nu are `biblioteca/semne.md`: semnele sunt ale organizației');
  } else if (carti.length || exista('rol/biblioteca/semne.md')) pb('rol/biblioteca/', 'pachetul are bibliotecă, dar nu declară piesa (texte-oficiale sau carti-de-referinta)');
  for (const rel of carti) {
    const d = frontmatter(text(rel)).date || {};
    for (const k of ['titlu', 'fel', 'pentru', 'se_verifica']) if (!d[k]) pb(rel, `antetul cărții nu are \`${k}\``);
    // puterea cărții (docs/memoria-agentilor.md §7): cine are dreptate când cartea și organizația spun altceva
    if (!d.putere) pb(rel, `antetul cărții nu are \`putere\` (${PUTERI.join(', ')})`);
    else if (!PUTERI.includes(String(d.putere))) pb(rel, `putere „${d.putere}”: ${PUTERI.join(', ')}`);
    if (d.se_verifica && !SE_VERIFICA.includes(String(d.se_verifica))) pb(rel, `se_verifica „${d.se_verifica}”: ${SE_VERIFICA.join(', ')}`);
    if (d.se_verifica && d.se_verifica !== 'niciodata') for (const k of ['sursa', 'verificat_la', 'amprenta']) if (!d[k]) pb(rel, `cartea se verifică la sursă, dar antetul nu are \`${k}\``);
  }
  const deUrmarit = carti.filter((rel) => { const v = (frontmatter(text(rel)).date || {}).se_verifica; return v && v !== 'niciodata'; });
  if (are('texte-oficiale') && carti.length && !deUrmarit.length) pb('rol/biblioteca/', 'texte-oficiale: nicio carte nu se verifică la sursă (`se_verifica: niciodata` la toate)');
  if (!are('texte-oficiale') && deUrmarit.length) pb('rol/biblioteca/', `cărți urmărite la sursă fără piesa texte-oficiale: ${deUrmarit.map((r) => path.basename(r)).join(', ')}`);
  if (are('calendar') && !exista('rol/cunoastere/calendar.md')) pb('rol/cunoastere/calendar.md', 'lipsește (pachetul are calendar)');
  if (!are('calendar') && exista('rol/cunoastere/calendar.md')) pb('rol/cunoastere/calendar.md', 'pachetul are calendar, dar nu declară piesa');
  const evidente = formulare.filter((f) => f.startsWith('evidente/'));
  if (are('evidente') && !evidente.length) pb('pachet.yaml', '`formulare` nu are nicio evidență (`evidente/…`), deși pachetul are evidențe');
  if (!are('evidente') && toate.some((r) => r.startsWith('rol/evidente/'))) pb('rol/evidente/', 'pachetul are evidențe, dar nu declară piesa');
  if (are('verificari') && !exista(`rol/${FORMULAR_VERIFICARI}`)) pb(`rol/${FORMULAR_VERIFICARI}`, 'lipsește (pachetul are verificări): ce verifică rolul aici și când');
  if (are('verificari') && exista(`rol/${FORMULAR_VERIFICARI}`) && !formulare.includes(FORMULAR_VERIFICARI)) pb('pachet.yaml', `\`formulare\` nu are \`${FORMULAR_VERIFICARI}\`: ce verifică rolul e al organizației, umplut la onboarding`);
  if (!are('verificari') && exista(`rol/${FORMULAR_VERIFICARI}`)) pb(`rol/${FORMULAR_VERIFICARI}`, 'pachetul are verificări, dar nu declară piesa');

  // procesele
  const procese = fs.existsSync(path.join(dir, 'procese')) ? fs.readdirSync(path.join(dir, 'procese'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : [];
  if (!procese.length) pb('procese/', 'nu are niciun proces: muncile rolului');
  for (const pr of procese) {
    if (!pr.startsWith(`${id}-`)) pb(`procese/${pr}`, `id-ul procesului începe cu id-ul pachetului („${id}-…”)`);
    for (const rel of toate.filter((r) => r.startsWith(`procese/${pr}/activitati/`))) {
      const a = text(rel);
      const d = frontmatter(a).date || {};
      if (String(d.rol || '') !== id) pb(rel, `rol: „${d.rol || ''}”, nu „${id}”`);
      const pasi = /^## Pași\s*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(a);
      if (pasi) for (const r of pasi[1].split('\n').filter((x) => /^\s*([-*]|\d+\.)\s/.test(x))) if (!/^\d+\.\s/.test(r)) { pb(rel, '`## Pași` au rânduri nenumerotate'); break; }
    }
  }

  // convențiile locului pachetelor
  const deCitit = toate.filter((r) => (r.endsWith('.md') || r === 'pachet.yaml') && !carti.includes(r));
  for (const rel of deCitit) {
    const t = text(rel);
    // fiecare loc gol, cu întrebarea lui: lista de lucru a rețetei
    if (c.loc_gol) for (let i = t.indexOf(c.loc_gol); i >= 0; i = t.indexOf(c.loc_gol, i + 1)) { const sf = t.indexOf(']', i); pb(rel, t.slice(i, sf < 0 ? i + 120 : sf + 1).replace(/\s+/g, ' ')); }
    for (const m of c.marcaje_retrase) if (t.includes(m)) pb(rel, `marcajul „${m}”: se scrie „${c.marcaj_neverificat}”`);
  }
  for (const [rel, sectiuni] of Object.entries(c.sectiuni)) {
    if (!exista(rel)) continue;
    const t = text(rel);
    for (const s of lista(sectiuni)) if (!new RegExp(`^## ${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'm').test(t)) pb(rel, `nu are secțiunea „## ${s}”`);
  }

  if (instalare && !probleme.some((x) => /^pachet\.yaml: (id-ul|versiunea)|rol\/fisa\.md: lipsește|onboarding\.md: lipsește/.test(x))) probleme.push(...inLocDeProba(dir, id));
  return probleme;
}

// Ce spune `verifica` pe lângă probleme, fără să oprească publicarea (rețeta 3, raportul 113):
//   avertismente   ce ține de loc, nu de pachet, sau ce programul n-ar citi: `memorie:` în fișă (treapta e alegerea
//                  locului), semnele în altă formă decât cea a programului (`nucleu/semne.js`), un proces `prin: somn`
//                  (somnul e al locului), piesa `verificari` fără niciun proces pe timp care să citească formularul
//   deAflat        golurile spuse cinstit, „[de aflat: …]”: se numără și se arată, ca autorul să le știe
// Doar la pachetele de rol; la celelalte, liste goale.
function semnale(dirPachet) {
  const dir = path.resolve(dirPachet);
  const out = { avertismente: [], deAflat: [] };
  if (!fs.existsSync(path.join(dir, 'pachet.yaml')) || felul(dir) !== 'rol') return out;
  const c = conventii(loculPachetelor(dir));
  const av = (rel, m) => out.avertismente.push(`${rel}: ${m}`);
  const toate = fisiere(dir);
  const exista = (rel) => fs.existsSync(path.join(dir, rel));
  const text = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
  const p = citesteYaml(path.join(dir, 'pachet.yaml'));
  if (exista('rol/fisa.md') && (frontmatter(text('rol/fisa.md')).date || {}).memorie !== undefined) {
    av('rol/fisa.md', '`memorie:` e alegerea locului (treapta de memorie a asistentului, „medie” fără rând): pachetul n-o pune, altfel o impune la prima instalare');
  }
  // semnele: rândurile de listă din formularul semnelor, în afara blocurilor de cod și a comentariilor, trebuie să
  // fie citite de program; altfel somnul nu le întărește și cartea schimbată nu le marchează
  if (exista('rol/biblioteca/semne.md')) {
    const S = require('./semne');
    const carti = new Set(toate.filter((r) => /^rol\/biblioteca\/[^/]+\.md$/.test(r)).map((r) => path.basename(r, '.md')));
    let inCod = false;
    let inComentariu = false;
    text('rol/biblioteca/semne.md').split(/\r?\n/).forEach((r, i) => {
      if (/^\s*(```|~~~)/.test(r)) { inCod = !inCod; return; }
      if (inComentariu || /^\s*<!--/.test(r)) { inComentariu = !/-->/.test(r); return; }
      if (inCod || !/^\s*[-*]\s/.test(r) || (c.loc_gol && r.includes(c.loc_gol)) || (c.gol_spus && r.includes(c.gol_spus))) return;
      const s = S.citesteRand(r.trim().replace(/^\*\s/, '- '));
      if (!s) av('rol/biblioteca/semne.md', `rândul ${i + 1} nu are forma semnelor („- <carte>#<titlu> · <la ce>” sau „- nu ne privește: <carte>[#<titlu>] · <de ce>”): programul nu-l citește`);
      else if (!carti.has(s.carte)) av('rol/biblioteca/semne.md', `rândul ${i + 1} trimite la cartea „${s.carte}”, care nu e în bibliotecă`);
    });
  }
  const procese = toate.filter((r) => /^procese\/[^/]+\/proces\.md$/.test(r));
  for (const rel of toate.filter((r) => /^procese\/[^/]+\/activitati\/[^/]+\.md$/.test(r))) {
    if ((frontmatter(text(rel)).date || {}).prin === 'somn') av(rel, 'activitate `prin: somn`: somnul e al locului (îl pune programul în fiecare organizație), nu vine dintr-un pachet');
  }
  if (lista(p.piese).includes('verificari') && !procese.some((rel) => { const d = (frontmatter(text(rel)).date || {}).declansator; return d && typeof d === 'object' && d.fel === 'timp'; })) {
    av('procese/', 'piesa verificari, dar niciun proces pe timp: formularul „ce verific aici și când” îl citește procesul periodic al rolului');
  }
  if (c.gol_spus) {
    for (const rel of toate.filter((r) => r.endsWith('.md') || r === 'pachet.yaml')) {
      const t = text(rel);
      for (let i = t.indexOf(c.gol_spus); i >= 0; i = t.indexOf(c.gol_spus, i + 1)) { const sf = t.indexOf(']', i); out.deAflat.push(`${rel}: ${t.slice(i, sf < 0 ? i + 120 : sf + 1).replace(/\s+/g, ' ')}`); }
    }
  }
  return out;
}

// Pachetul instalat într-un loc temporar: modelul (procesele, activitățile, rolul lor) și legăturile, cum le vede o organizație.
// Un pachet `personal-…` (coach-ul; 14 dec., arhitectura coach-ului, punctul 11) se instalează de probă într-un loc
// personal temporar, cu aceleași verificări: acolo se aplică regulile locului personal (de pildă `prin: scrie-omului`).
function inLocDeProba(dir, id) {
  const { aplicaSablon, aplicaSablonOm } = require('../loc-nou');
  const { instaleazaRol } = require('./pachet-rol');
  const model = require('./model');
  const { verificaLegaturi } = require('./migrare');
  const { scrieCuprinsuri } = require('./biblioteca');
  const radacina = fs.mkdtempSync(path.join(os.tmpdir(), 'fos-verifica-pachet-'));
  const personal = /^personal-/.test(String(id));
  const loc = path.join(radacina, personal ? 'personal' : 'verificare');
  const unde = personal ? 'în locul personal' : 'în organizație';
  try {
    aplicaSablon(loc, { nume: 'Verificarea pachetului', fel: personal ? 'personal' : 'organizatie', om: 'verificare', numeOm: 'Verificare' });
    if (personal) aplicaSablonOm(loc, { nume: 'Verificarea pachetului', numeOm: 'Verificare' });
    instaleazaRol({ pachet: dir, loc, titular: 'verificare' });
    scrieCuprinsuri(loc);
    const dirRol = `${cale.dirRol(id)}/`;
    const procese = `${cale.procese()}/`;
    const ale = fisiere(loc).filter((r) => r.startsWith(dirRol) || (r.startsWith(procese) && r.includes(`/${id}-`)));
    const inPachet = (r) => r.replace(dirRol, 'rol/').replace(procese, 'procese/');
    return [
      ...model.verifica(loc).filter((x) => x.includes(cale.dirRol(id)) || x.includes(`/${id}-`)).map((x) => `instalat: ${x}`),
      ...verificaLegaturi(loc, ale.filter((r) => !/\/biblioteca\/(?!semne|cuprins|schimbari)[^/]+\.md$/.test(r)))
        .map((x) => `${inPachet(x.fisier)}: legătura „${x.tinta}” nu duce nicăieri ${unde}`),
    ];
  } catch (e) {
    return [`instalat: pachetul nu se instalează: ${e.message}`];
  } finally {
    fs.rmSync(radacina, { recursive: true, force: true });
  }
}

// ---------- Pachetele de rol care vin cu programul ----------

// Copia unei versiuni publicate în locul pachetelor, în `sabloane/pachete/<id>/` (raportul 119: asistentul de sistem, pus în
// orice organizație fără rețea și fără locul pachetelor). Versiunea e cea din `pachet.yaml`; nu are taguri.
const INCLUSE = path.join(__dirname, '..', 'sabloane', 'pachete');
function inclus(id) {
  if (!ID.test(String(id || ''))) return null;
  const d = path.join(INCLUSE, String(id));
  return fs.existsSync(path.join(d, 'pachet.yaml')) ? d : null;
}
const eInclus = (dir) => !!dir && path.resolve(path.dirname(path.resolve(dir))).toLowerCase() === path.resolve(INCLUSE).toLowerCase();

// ---------- Versiunile publicate ----------

const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { stdio: 'pipe', maxBuffer: 256 * 1024 * 1024, windowsHide: true });
const gitText = (cwd, ...a) => git(cwd, ...a).toString().trim();

// Unde stă pachetul în Git: rădăcina depozitului și calea folderului în el (`pachete/ssm-su`).
function inGit(dirPachet) {
  try {
    const dir = path.resolve(dirPachet);
    return { depozit: gitText(dir, 'rev-parse', '--show-toplevel'), cale: gitText(dir, 'rev-parse', '--show-prefix').replace(/\/$/, '') };
  } catch { return null; }
}

// Versiunile publicate ale unui pachet, din tagurile `<id>-<versiune>`, crescător.
function versiuni(dirPachet, id) {
  const g = inGit(dirPachet);
  if (!g) return [];
  return gitText(g.depozit, 'tag', '--list', `${id}-*`).split('\n').map((t) => t.slice(id.length + 1)).filter((v) => VERSIUNE.test(v)).sort(comparaVersiuni);
}

// Pachetul dintr-o versiune publicată, scos într-un folder temporar (de șters de cine îl cere): ce s-a publicat,
// nu ce e acum în folderul de lucru.
function scoateVersiunea(dirPachet, id, versiune) {
  const g = inGit(dirPachet);
  if (!g) throw new Error(`Pachetul „${id}” nu e într-un depozit Git: nu are versiuni publicate.`);
  const tag = `${id}-${versiune}`;
  const prefix = g.cale ? `${g.cale}/` : '';
  const rels = git(g.depozit, 'ls-tree', '-r', '-z', '--name-only', tag, '--', prefix || '.').toString().split('\0').filter(Boolean);
  if (!rels.length) throw new Error(`Versiunea publicată ${tag} nu are fișierele pachetului.`);
  const tinta = fs.mkdtempSync(path.join(os.tmpdir(), `fos-pachet-${id}-`));
  for (const rel of rels) {
    const p = path.join(tinta, rel.slice(prefix.length));
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, git(g.depozit, 'show', `${tag}:${rel}`));
  }
  return tinta;
}

// Publicarea: verificarea trece, folderul pachetului se comite, iar versiunea primește tagul ei, doar local. Tagul
// pleacă la depozitul de la distanță la sincronizarea locului, cu commitul lui (hotărârea arhitectului, 12 nov., 09).
function publica(dirPachet, { autor = null } = {}) {
  const dir = path.resolve(dirPachet);
  const p = citesteYaml(path.join(dir, 'pachet.yaml'));
  const id = String(p.id || '');
  const versiune = String(p.versiune || '');
  const probleme = verifica(dir);
  if (probleme.length) { const e = new Error(`Pachetul „${id}” nu trece verificarea; nu se publică.\n${probleme.map((x) => `  ${x}`).join('\n')}`); e.probleme = probleme; throw e; }
  const g = inGit(dir);
  if (!g) throw new Error(`Pachetul „${id}” nu e într-un depozit Git.`);
  const vechi = versiuni(dir, id);
  if (vechi.includes(versiune)) throw new Error(`Versiunea ${versiune} a pachetului „${id}” e deja publicată: crește \`versiune\` în pachet.yaml și scrie intrarea în istoric.md.`);
  const ultima = vechi[vechi.length - 1];
  if (ultima && comparaVersiuni(versiune, ultima) < 0) throw new Error(`Versiunea ${versiune} e mai mică decât ultima publicată (${ultima}).`);
  git(g.depozit, 'add', '-A', '--', g.cale || '.');
  let comis = false;
  try { git(g.depozit, 'diff', '--cached', '--quiet', '--', g.cale || '.'); } catch {
    git(g.depozit, 'commit', '-q', '-m', `Pachetul „${id}” ${versiune}`, ...(autor ? [`--author=${autor}`] : []), '--', g.cale || '.');
    comis = true;
  }
  git(g.depozit, 'tag', '-a', `${id}-${versiune}`, '-m', `Pachetul „${id}” ${versiune}`);
  return { id, versiune, tag: `${id}-${versiune}`, comis, dinVersiunea: ultima || null };
}

// Conectorul nou, din scheletul lui (`reteta/schelet/conector/` și, la cel propriu, `conector-propriu/`).
function nouConector(locPachete, id, { nume = '', forma = 'cont' } = {}) {
  const { FORME } = require('./conectori');
  if (!FORME.includes(forma)) throw new Error(`Forma conectorului („${forma}”): ${FORME.join(' sau ')}.`);
  const c = conventii(locPachete);
  const schelet = path.join(locPachete, 'reteta', 'schelet');
  const parti = ['conector', ...(forma === 'propriu' ? ['conector-propriu'] : [])];
  const dir = path.join(locPachete, 'conectori', id);
  // `CHEIE`: prefixul cheilor din `.env` ale unui conector propriu (`registru-comenzi` → `REGISTRU_COMENZI`)
  const valori = { id, nume: nume || id, forma, reteta: String(c.reteta), CHEIE: id.toUpperCase().replace(/-/g, '_') };
  const pune = (s) => s.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in valori ? valori[k] : m));
  const scrise = [];
  for (const parte of parti) {
    const sursa = path.join(schelet, parte);
    if (!fs.existsSync(sursa)) throw new Error(`Scheletul nu are partea „${parte}” (${sursa}).`);
    for (const rel of fisiere(sursa)) {
      const tinta = path.join(dir, pune(rel));
      fs.mkdirSync(path.dirname(tinta), { recursive: true });
      fs.writeFileSync(tinta, pune(fs.readFileSync(path.join(sursa, rel), 'utf8')));
      scrise.push(pune(rel));
    }
  }
  return { dir, fisiere: [...new Set(scrise)].sort(), formulare: [] };
}

// Interfața nouă, pornind de la alta (§13): scheletul locului (`reteta/schelet/interfata/`: pachet.yaml, fișa,
// istoricul) și pagina cu testele interfeței de la care pornește: cea de bază, a programului, sau o interfață a locului.
function nouaInterfata(locPachete, id, { nume = '', deLa = null } = {}) {
  const I = require('./interfete');
  const de = deLa || I.IMPLICITA;
  const sursa = de === I.IMPLICITA ? I.DIR_BAZA : path.join(locPachete, FELURI.interfata, de);
  if (!fs.existsSync(path.join(sursa, 'pagina', 'index.html'))) throw new Error(`Interfața de la care pornești („${de}”) nu e în ${path.dirname(sursa)}.`);
  const c = conventii(locPachete);
  const schelet = path.join(locPachete, 'reteta', 'schelet', 'interfata');
  if (!fs.existsSync(schelet)) throw new Error(`Scheletul nu are partea „interfata” (${schelet}).`);
  const { VERSIUNE: CONTRACT } = require('./contract');
  const dir = path.join(locPachete, FELURI.interfata, id);
  const valori = { id, nume: nume || id, reteta: String(c.reteta), contract: CONTRACT, deLa: de, versiuneDeLa: I.citeste(sursa).versiune };
  const pune = (s) => s.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in valori ? valori[k] : m));
  const scrise = [];
  for (const rel of fisiere(schelet)) {
    const tinta = path.join(dir, pune(rel));
    fs.mkdirSync(path.dirname(tinta), { recursive: true });
    fs.writeFileSync(tinta, pune(fs.readFileSync(path.join(schelet, rel), 'utf8')));
    scrise.push(pune(rel));
  }
  for (const parte of ['pagina', 'teste']) {
    for (const rel of fisiere(path.join(sursa, parte))) {
      const tinta = path.join(dir, parte, rel);
      fs.mkdirSync(path.dirname(tinta), { recursive: true });
      fs.copyFileSync(path.join(sursa, parte, rel), tinta);
      scrise.push(`${parte}/${rel}`);
    }
  }
  return { dir, fisiere: [...new Set(scrise)].sort(), formulare: [] };
}

module.exports = { FELURI, felul, PIESE, FORMULAR_VERIFICARI, nou, verifica, semnale, publica, versiuni, scoateVersiunea, inGit, conventii, loculPachetelor, comparaVersiuni, inclus, eInclus, INCLUSE };
