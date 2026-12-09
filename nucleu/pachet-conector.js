'use strict';
// Verificarea unui pachet de conector la sursă (§7, §10): ce lipsește sau iese din structură, ca rânduri „cale:
// problema”; goală înseamnă că trece. Ce cere programul oricum (pachetul, harta acțiunilor, serverul propriu fără
// dependențe npm și testele lui) e aici; convențiile de scriere sunt ale locului pachetelor (`reteta/conventii.yaml`).
//
// Un pachet de conector: `pachet.yaml`, `actiuni.yaml` (fiecare unealtă la acțiunea ei), `fisa.md` (ce face, ce nu face,
// limitele), `instalare.md` (pașii omului, numerotați), `istoric.md`; la cel propriu și `server/server.js` cu
// `teste/*.test.js` (pe un API simulat, cu o cheie-capcană care nu apare în ieșire).

const fs = require('fs');
const path = require('path');
const { builtinModules, isBuiltin } = require('module');
const { spawnSync } = require('child_process');
const { parseaza } = require('./yaml');
const { ID } = require('./structura');
const { clasifica } = require('./verbe');
const C = require('./conectori');

const VERSIUNE = /^\d+\.\d+\.\d+$/;
// O cheie, sau un prefix al lor (`SLACK_*`: câte două pe aplicație, numite la legare)
const CHEIE = /^[A-Z][A-Z0-9_]*(?:_\*)?$/;
// Ce nu stă la o acțiune de citire, după verbul din numele uneltei (v1, `citireStricta`).
const NU_E_CITIRE = ['stergere', 'trimitere', 'financiar', 'modificare'];
// Modulele lui Node. `builtinModules` nu are, în Node 22, modulele doar cu prefix (`node:test`, `node:sqlite`,
// `node:sea`): pe Linux-ul din cloud, testele unui conector, care încep cu `require('node:test')`, ieșeau „nu e al lui
// Node” (proba din 9 dec.). `isBuiltin` le știe pe toate.
const PE_SET = new Set(builtinModules.flatMap((m) => [m, `node:${m}`]));
const BUILTIN = { has: (m) => PE_SET.has(m) || (typeof isBuiltin === 'function' && isBuiltin(m)) };

function fisiere(dir, baza = dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? fisiere(p, baza) : [path.relative(baza, p).split(path.sep).join('/')];
  }).sort();
}
const lista = (v) => (Array.isArray(v) ? v.map(String) : v ? [String(v)] : []);

// `dependente_la_om: lock`: doar cu `package.json` (versiuni exacte, fără scripturi) și `package-lock.json` fixat (fiecare
// pachet cu `resolved` și `integrity`, aceleași dependențe ca în `package.json`). Problemele, ca { cale, problema }.
function dependenteLaOm(dir, p) {
  if (String(p.dependente_la_om) !== 'lock') return [{ cale: 'pachet.yaml', problema: `dependente_la_om („${p.dependente_la_om}”): singura valoare e „lock”` }];
  const r = [];
  const json = (rel) => { try { return JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8')); } catch { return null; } };
  const pj = json('package.json');
  const lock = json('package-lock.json');
  if (!pj) r.push({ cale: 'package.json', problema: 'lipsește sau nu e JSON: dependente_la_om: lock cere package.json în rădăcina pachetului' });
  if (!lock) r.push({ cale: 'package-lock.json', problema: 'lipsește sau nu e JSON: dependente_la_om: lock cere lock-ul fixat în pachet' });
  if (!pj || !lock) return r;
  const dep = pj.dependencies || {};
  if (!Object.keys(dep).length) r.push({ cale: 'package.json', problema: 'nu are nicio dependență: atunci nu e nevoie de dependente_la_om' });
  for (const [k, v] of Object.entries(dep)) if (!/^\d+\.\d+\.\d+$/.test(String(v))) r.push({ cale: 'package.json', problema: `„${k}”: „${v}” nu e o versiune exactă` });
  for (const k of ['devDependencies', 'optionalDependencies', 'scripts']) if (pj[k] && Object.keys(pj[k]).length) r.push({ cale: 'package.json', problema: `„${k}” nu are ce căuta la un conector` });
  const pachete = lock.packages || {};
  if (!(Number(lock.lockfileVersion) >= 2) || !pachete['']) r.push({ cale: 'package-lock.json', problema: 'lockfileVersion 2 sau 3, cu rădăcina pachetului (npm 7+)' });
  else if (JSON.stringify(pachete[''].dependencies || {}) !== JSON.stringify(dep)) r.push({ cale: 'package-lock.json', problema: 'dependențele nu sunt aceleași ca în package.json: lock-ul se face din nou' });
  const nefixate = Object.entries(pachete).filter(([k, v]) => k && !v.link && (!v.resolved || !v.integrity)).map(([k]) => k);
  if (nefixate.length) r.push({ cale: 'package-lock.json', problema: `${nefixate.length} pachete fără resolved și integrity (primul: ${nefixate[0]})` });
  return r;
}

function verifica(dirPachet, { instalare = true, conventii = {} } = {}) {
  const dir = path.resolve(dirPachet);
  const probleme = [];
  const pb = (cale, m) => probleme.push(`${cale}: ${m}`);
  const exista = (rel) => fs.existsSync(path.join(dir, rel));
  const text = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
  const p = parseaza(text('pachet.yaml')) || {};
  const id = String(p.id || '');
  const versiune = String(p.versiune || '');
  const forma = String(p.forma || '');

  if (!ID.test(id)) pb('pachet.yaml', `id-ul („${id}”) nu e un id`);
  if (path.basename(dir) !== id) pb('pachet.yaml', `id-ul („${id}”) nu e numele folderului („${path.basename(dir)}”)`);
  if (!VERSIUNE.test(versiune)) pb('pachet.yaml', `versiunea („${versiune}”) nu are forma 1.2.3`);
  for (const k of ['nume', 'descriere']) if (!p[k]) pb('pachet.yaml', `lipsește \`${k}\``);
  if (!C.FORME.includes(forma)) pb('pachet.yaml', `forma („${forma}”): ${C.FORME.join(' sau ')}`);
  if (!C.AL.includes(String(p.al || ''))) pb('pachet.yaml', `\`al\` („${p.al || ''}”): om sau organizatie (al cui e contul)`);
  if (forma === 'cont' && p.al === 'organizatie') pb('pachet.yaml', 'un conector de cont e mereu al omului (`al: om`); contul de serviciu al organizației se face cu forma „propriu”, cu cheia comună în .env (§10)');
  const capacitati = lista(p.capacitati);
  if (!capacitati.length) pb('pachet.yaml', '`capacitati` e gol: ce capacitate acoperă conectorul (email, calendar, fisiere, crm…)');
  for (const c of capacitati.filter((x) => !ID.test(x))) pb('pachet.yaml', `capacitatea „${c}” nu e un nume scurt`);
  const reteta = Number(p.reteta || 0);
  if (conventii.reteta && reteta < conventii.reteta) pb('pachet.yaml', `făcut după rețeta ${reteta}; rețeta e acum la ${conventii.reteta}: de adus la zi (vezi reteta/istoric.md)`);

  for (const rel of ['actiuni.yaml', 'fisa.md', 'instalare.md', 'istoric.md']) if (!exista(rel)) pb(rel, 'lipsește');
  if (exista('istoric.md') && VERSIUNE.test(versiune) && !new RegExp(`^## ${versiune.replace(/\./g, '\\.')}\\b`, 'm').test(text('istoric.md'))) pb('istoric.md', `nu are intrarea versiunii ${versiune} (\`## ${versiune}, …\`)`);
  if (exista('instalare.md') && !/^\d+\.\s/m.test(text('instalare.md'))) pb('instalare.md', 'nu are pași numerotați: ce face omul, câte unul');
  if (exista('pachet.json')) pb('pachet.json', 'îl face instalarea la om, nu stă în pachet');

  // forma: de cont sau propriu
  if (forma === 'cont') {
    if (!p.cont) pb('pachet.yaml', 'lipsește `cont`: numele conectorului în aplicația Claude („claude.ai …”)');
    if (exista('server')) pb('server/', 'un conector de cont nu are server: îl dă aplicația');
  }
  const toate = fisiere(dir);
  if (forma === 'propriu') {
    if (!ID.test(String(p.server || ''))) pb('pachet.yaml', `\`server\` („${p.server || ''}”): numele serverului MCP, litere mici, cifre și cratimă`);
    for (const k of lista(p.chei).filter((x) => !CHEIE.test(x))) pb('pachet.yaml', `cheia „${k}” nu are forma NUME_MARE (sau PREFIX_*)`);
    if (!exista('server/server.js')) pb('server/server.js', 'lipsește: serverul conectorului');
    if (!toate.some((r) => /^teste\/[^/]+\.test\.js$/.test(r))) pb('teste/', 'nu are niciun test (`teste/*.test.js`): serverul pe un API simulat, cu o cheie-capcană');
    // Excepția de la §18 (pachetul 18): `dependente_la_om: lock` lasă `package.json` și `package-lock.json` în rădăcina
    // pachetului, cu versiuni fixate; biblioteca se instalează la om, în afara programului și a Git, și se încarcă din
    // folderul ei cu `createRequire`. Un `require` direct al unui modul din afara lui Node rămâne refuzat.
    const laOm = p.dependente_la_om != null;
    if (laOm) for (const x of dependenteLaOm(dir, p)) pb(x.cale, x.problema);
    const radacina = (r) => r === 'package.json' || r === 'package-lock.json';
    for (const rel of toate.filter((r) => /(^|\/)node_modules\//.test(r) || (/(^|\/)(package\.json|package-lock\.json)$/.test(r) && !(laOm && radacina(r))))) {
      pb(rel, laOm ? 'dependențele stau doar în rădăcina pachetului (package.json, package-lock.json), fără node_modules' : 'un conector propriu nu are dependențe npm (excepția, hotărâtă de Liviu: `dependente_la_om: lock`)');
      break;
    }
    for (const rel of toate.filter((r) => /\.(c|m)?js$/.test(r))) {
      // `window.require(…)` e codul paginii unui browser, nu al lui Node: un apel de metodă nu se socotește
      for (const m of text(rel).matchAll(/(?<![.\w$])require\(\s*['"]([^'"]+)['"]\s*\)|\bfrom\s+['"]([^'"]+)['"]/g)) {
        const mod = m[1] || m[2];
        if (!mod.startsWith('.') && !BUILTIN.has(mod)) pb(rel, `folosește „${mod}”, care nu e al lui Node: un conector propriu nu are dependențe npm${laOm ? '; biblioteca de la om se încarcă cu createRequire, din folderul ei' : ''}`);
      }
    }
    // Ușa (§10, „Ușa, piesă a unui conector propriu”): un proces care stă pornit pe calculatorul omului și ascultă un
    // serviciu. Doar cu ce are Node (verificarea de mai sus, pe toate fișierele) și cu teste pe serviciul simulat.
    if (p.usa != null) {
      const usa = String(p.usa);
      if (!/^server\/[a-z0-9][a-z0-9-]*\.js$/.test(usa)) pb('pachet.yaml', `\`usa\` („${usa}”): fișierul ușii, în server/ (de exemplu server/usa.js)`);
      else if (!exista(usa)) pb(usa, 'lipsește: ușa declarată în pachet.yaml');
      else {
        const nume = path.basename(usa, '.js');
        const cuTest = toate.filter((r) => /^teste\/[^/]+\.test\.js$/.test(r)).some((r) => new RegExp(`require\\(\\s*['"][./]*(?:\\.\\./)?server/${nume}(?:\\.js)?['"]\\s*\\)`).test(text(r)));
        if (!cuTest) pb('teste/', `niciun test nu încarcă ușa (${usa}): ușa se probează pe serviciul simulat`);
      }
    }
    // Canalul către om (§10, „Canalele către om”): funcțiile prin care programul îi scrie omului, fără model, cu
    // destinatarul fix în conector. Se încearcă pe serviciul simulat, mai jos, odată cu serverul.
    if (p.catre_om != null) {
      const f = String(p.catre_om);
      if (!/^server\/[a-z0-9][a-z0-9-]*\.js$/.test(f)) pb('pachet.yaml', `\`catre_om\` („${f}”): fișierul canalului către om, în server/ (de exemplu server/catre-om.js)`);
      else if (!exista(f)) pb(f, 'lipsește: canalul către om declarat în pachet.yaml');
      else if (!/module\.exports\s*=\s*\{[^}]*\btrimite\b[^}]*\bproba\b|module\.exports\s*=\s*\{[^}]*\bproba\b[^}]*\btrimite\b/.test(text(f))) pb(f, 'nu exportă „trimite” și „proba”');
    }
    // Autorizarea la un serviciu (§10; 7 dec., Gmail secundar): `conecteaza` (pornit de om sau de „Reconectează”) și
    // `stare`, citită de program fără model și fără rețea; probată pe serviciul simulat din teste.
    if (p.autorizare != null) {
      const f = String(p.autorizare);
      if (!/^server\/[a-z0-9][a-z0-9-]*\.js$/.test(f)) pb('pachet.yaml', `\`autorizare\` („${f}”): fișierul autorizării, în server/ (de exemplu server/autorizare.js)`);
      else if (!exista(f)) pb(f, 'lipsește: autorizarea declarată în pachet.yaml');
      else {
        if (!/module\.exports\s*=\s*\{[^}]*\bconecteaza\b/.test(text(f)) || !/module\.exports\s*=\s*\{[^}]*\bstare\b/.test(text(f))) pb(f, 'nu exportă „conecteaza” și „stare”');
        if (!/\bconecteaza\b/.test(text(f).split('module.exports')[0]) || !/['"]conecteaza['"]/.test(text(f))) pb(f, 'nu are comanda `conecteaza` (node <fișier> conecteaza)');
        const nume = path.basename(f, '.js');
        const cuTest = toate.filter((r) => /^teste\/[^/]+\.test\.js$/.test(r)).some((r) => new RegExp(`require\\(\\s*['"][./]*(?:\\.\\./)?server/${nume}(?:\\.js)?['"]\\s*\\)`).test(text(r)));
        if (!cuTest) pb('teste/', `niciun test nu încarcă autorizarea (${f}): se probează pe serviciul simulat`);
      }
    }
    // Reconectarea (§10, §13; 7 dec., WhatsApp): comanda pornită de butonul din Legături, pe calculatorul omului
    // („server/whatsapp.js asociaza”). Fără câmp, un conector cu `autorizare` se reconectează cu `conecteaza`.
    if (p.reconectare != null) {
      const r = C.reconectarea(p.reconectare);
      if (!r) pb('pachet.yaml', `\`reconectare\` („${p.reconectare}”): fișierul din server/ și comanda, de exemplu „server/whatsapp.js asociaza”`);
      else if (!exista(r.fisier)) pb(r.fisier, 'lipsește: reconectarea declarată în pachet.yaml');
      else if (!new RegExp(`['"]${r.comanda}['"]`).test(text(r.fisier))) pb(r.fisier, `nu are comanda \`${r.comanda}\` (node ${r.fisier} ${r.comanda}), declarată la \`reconectare\``);
    }
  } else if (toate.some((r) => r.startsWith('teste/'))) pb('teste/', 'testele sunt ale serverului unui conector propriu');
  if (forma !== 'propriu' && p.reconectare != null) pb('pachet.yaml', '`reconectare` e doar a unui conector propriu');
  if (forma !== 'propriu' && p.autorizare != null) pb('pachet.yaml', '`autorizare` e doar a unui conector propriu');
  if (forma !== 'propriu' && p.usa != null) pb('pachet.yaml', '`usa` e doar a unui conector propriu');
  if (forma !== 'propriu' && p.catre_om != null) pb('pachet.yaml', '`catre_om` e doar a unui conector propriu: programul îl cheamă fără model');

  // harta acțiunilor
  let actiuni = {};
  if (exista('actiuni.yaml')) {
    actiuni = parseaza(text('actiuni.yaml')) || {};
    if (!Object.keys(actiuni).length) pb('actiuni.yaml', 'nu are nicio acțiune');
    const vazute = new Map();
    for (const [act, v] of Object.entries(actiuni)) {
      const unelte = lista(v);
      if (!ID.test(act)) pb('actiuni.yaml', `acțiunea „${act}” nu e un nume scurt`);
      if (!unelte.length) pb('actiuni.yaml', `acțiunea „${act}” nu are nicio unealtă`);
      for (const u of unelte) {
        if (vazute.has(u)) pb('actiuni.yaml', `unealta „${u}” stă la două acțiuni (${vazute.get(u)}, ${act})`);
        vazute.set(u, act);
        const clasa = clasifica(u);
        if (/^citeste-/.test(act) && NU_E_CITIRE.includes(clasa)) pb('actiuni.yaml', `„${u}” stă la „${act}”, dar după nume e ${clasa === 'modificare' ? 'o modificare' : clasa === 'stergere' ? 'o ștergere' : clasa === 'trimitere' ? 'o trimitere' : 'o operațiune financiară'}`);
      }
    }
  }

  // convențiile locului pachetelor
  const deCitit = toate.filter((r) => r.endsWith('.md') || r.endsWith('.yaml'));
  for (const rel of deCitit) {
    const t = text(rel);
    if (conventii.loc_gol) for (let i = t.indexOf(conventii.loc_gol); i >= 0; i = t.indexOf(conventii.loc_gol, i + 1)) { const sf = t.indexOf(']', i); pb(rel, t.slice(i, sf < 0 ? i + 120 : sf + 1).replace(/\s+/g, ' ')); }
    for (const m of lista(conventii.marcaje_retrase)) if (t.includes(m)) pb(rel, `marcajul „${m}”: se scrie „${conventii.marcaj_neverificat}”`);
  }
  for (const [rel, sectiuni] of Object.entries(conventii.sectiuni || {})) {
    if (!exista(rel) || rel.startsWith('rol/')) continue;
    for (const s of lista(sectiuni)) if (!new RegExp(`^## ${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'm').test(text(rel))) pb(rel, `nu are secțiunea „## ${s}”`);
  }

  // serverul, pornit: uneltele lui și testele lui
  if (instalare && forma === 'propriu' && exista('server/server.js') && !probleme.some((x) => /folosește „|dependențe npm/.test(x))) {
    try {
      const pe = C.listeazaUnelte(dir);
      for (const u of Object.values(actiuni).flatMap(lista).filter((x) => !pe.includes(x))) pb('actiuni.yaml', `unealta „${u}” nu e a serverului (are: ${pe.join(', ') || 'niciuna'})`);
    } catch (e) { pb('server/server.js', e.message); }
    if (toate.some((r) => /^teste\/[^/]+\.test\.js$/.test(r))) {
      // fără NODE_TEST_CONTEXT: pornită dintr-un test, verificarea ar raporta testelor de afară și ar ieși mereu cu 0
      const env = { ...process.env };
      delete env.NODE_TEST_CONTEXT;
      const t = spawnSync(process.execPath, ['--test', ...toate.filter((r) => /^teste\/[^/]+\.test\.js$/.test(r))], { cwd: dir, encoding: 'utf8', timeout: 300000, windowsHide: true, env });
      if (t.status !== 0) pb('teste/', `testele nu trec: ${String(t.stdout || t.stderr || '').split('\n').filter((r) => /^not ok|Error|assert/i.test(r)).slice(0, 3).join(' | ') || `cod ${t.status}`}`);
    }
    // Operațiile pregătite (§10): funcțiile contractului, încercate pe serviciul simulat al pachetului
    if (exista('server/operatii-pregatite.js')) for (const x of require('./operatii-pregatite').incercaSincron(dir)) pb('server/operatii-pregatite.js', x);
    // Canalul către om: mesajul ajunge o singură dată, doar la om, pe serviciul simulat
    if (p.catre_om != null && exista(String(p.catre_om))) for (const x of require('./catre-om').incercaSincron(dir)) pb(String(p.catre_om), x);
  }
  if (!instalare && exista('server/operatii-pregatite.js')) {
    // fără pornire: măcar funcțiile, citite din text
    const t = text('server/operatii-pregatite.js');
    for (const f of ['lista', 'executa', 'anuleaza', 'proba']) if (!new RegExp(`module\\.exports\\s*=\\s*\\{[^}]*\\b${f}\\b`).test(t)) pb('server/operatii-pregatite.js', `nu exportă „${f}”`);
  }
  return probleme;
}

module.exports = { verifica, dependenteLaOm };
