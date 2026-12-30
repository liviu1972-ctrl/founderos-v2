'use strict';
// Conectorii ca pachete (§7, §10): harta acțiunilor din `actiuni.yaml` ale pachetelor, Gmail, Calendar și Drive care
// vin cu programul, conectorul propriu (verificat, publicat, instalat la om, pornit cu cheile lui), capacitățile
// cerute de roluri și contul de serviciu al organizației. Din v1: clasificarea pe verbe (`tests/minicrm.test.js`) și
// cheia-capcană (`tests/sweetprocess.test.js`).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { execFileSync, spawn } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' });
const C = require('../nucleu/conectori');
const P = require('../nucleu/pachete');
const { clasifica } = require('../nucleu/verbe');
const { pentruRulare, reguli, refuzate } = require('../adaptoare/claude/actiuni');
const publica = require('./publica');

const CAPCANA = 'capcana-registru-k3v9p1';

function scrie(baza, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(baza, rel)), { recursive: true });
    fs.writeFileSync(path.join(baza, rel), text);
  }
}

// Serverul unui conector propriu de probă: trei unelte, dintre care una fără acțiune; cere API-ul cu cheia din mediu.
const SERVER = `'use strict';
const readline = require('readline');
const ADRESA = process.env.REGISTRU_ADRESA || '';
const CHEIA = process.env.REGISTRU_CHEIE || '';
const UNELTE = [{ name: 'list_orders' }, { name: 'get_order' }, { name: 'export_orders' }].map((u) => ({ ...u, description: u.name, inputSchema: { type: 'object', properties: {} } }));
const ascunde = (t) => (CHEIA ? String(t).split(CHEIA).join('[cheie ascunsă]') : String(t));
const scrie = (m) => process.stdout.write(JSON.stringify(m) + '\\n');
async function raspunde(m) {
  if (m.method === 'initialize') return { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'registru', version: '1' } };
  if (m.method === 'tools/list') return { tools: UNELTE };
  if (m.method === 'tools/call') {
    if (!ADRESA || !CHEIA) return { content: [{ type: 'text', text: 'Lipsește adresa sau cheia.' }], isError: true };
    const r = await fetch(ADRESA + '/comenzi', { headers: { Authorization: 'Bearer ' + CHEIA } });
    return { content: [{ type: 'text', text: ascunde(await r.text()) }] };
  }
  return {};
}
const deschise = new Set();
readline.createInterface({ input: process.stdin }).on('line', (rand) => {
  let m; try { m = JSON.parse(rand); } catch { return; }
  if (m.id == null) return;
  const p = raspunde(m).then((result) => scrie({ jsonrpc: '2.0', id: m.id, result })).finally(() => deschise.delete(p));
  deschise.add(p);
}).on('close', () => { Promise.all(deschise).then(() => process.exit(0)); });
`;

// Un loc al pachetelor cu un conector propriu (`registru`, capacitatea `comenzi`) și unul de cont (`facturier`).
function locPachete() {
  const loc = temp('fos-conectori-');
  scrie(loc, {
    'loc.yaml': 'id: pachete\nnume: "Pachetele"\nfel: organizatie\n',
    'reteta/conventii.yaml': 'reteta: 1\nloc_gol: "[de completat"\nsectiuni:\n  fisa.md: [Ce face, Ce nu face, Limitele cunoscute]\n',
    'conectori/registru/pachet.yaml': 'id: registru\nfel: conector\nversiune: 0.1.0\nnume: "Registrul de comenzi"\ndescriere: "Comenzile, doar citire."\nreteta: 1\nforma: propriu\nserver: registru\nchei: [REGISTRU_ADRESA, REGISTRU_CHEIE]\ncapacitati: [comenzi]\nal: om\n',
    'conectori/registru/actiuni.yaml': 'citeste-comenzi: [list_orders, get_order]\n',
    'conectori/registru/fisa.md': '# Registrul\n\n## Ce face\n\nCitește comenzile.\n\n## Ce nu face\n\nNu scrie.\n\n## Limitele cunoscute\n\nNiciuna știută.\n',
    'conectori/registru/instalare.md': '# Instalarea\n\n1. `conector.js instaleaza registru`\n2. Cheile în `.env`.\n',
    'conectori/registru/istoric.md': '# Istoricul\n\n## 0.1.0, prima formă\n',
    'conectori/registru/server/server.js': SERVER,
    'conectori/registru/teste/server.test.js': "'use strict';\nrequire('node:test')('serverul există', () => require('node:assert').ok(require('fs').existsSync(require('path').join(__dirname, '..', 'server', 'server.js'))));\n",
    'conectori/facturier/pachet.yaml': 'id: facturier\nfel: conector\nversiune: 0.1.0\nnume: "Facturierul"\ndescriere: "Facturile."\nreteta: 1\nforma: cont\ncont: "claude.ai Facturier"\ncapacitati: [facturare]\nal: om\n',
    'conectori/facturier/actiuni.yaml': 'citeste-facturi: [list_invoices]\ntrimite-facturi: [send_invoice]\n',
    'conectori/facturier/fisa.md': '# Facturierul\n\n## Ce face\n\nx\n\n## Ce nu face\n\nx\n\n## Limitele cunoscute\n\nx\n',
    'conectori/facturier/instalare.md': '# Instalarea\n\n1. Conectează Facturierul în aplicație.\n',
    'conectori/facturier/istoric.md': '# Istoricul\n\n## 0.1.0, prima formă\n',
  });
  execFileSync('git', ['-C', loc, 'init', '-q', '-b', 'main']);
  return loc;
}

const locNou = (cale, nume, fel) => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), cale, '--nume', nume, '--fel', fel, '--om', 'liviu', '--nume-om', 'Liviu'], { stdio: 'pipe' });

function asezare() {
  const radacina = temp('fos-om-conectori-');
  process.env.FOUNDEROS_CLAUDE_HOME = path.join(radacina, 'profil-claude');
  process.env.FOUNDEROS_CLAUDE_CONFIG = path.join(radacina, 'claude.json');
  const personal = path.join(radacina, 'personal');
  locNou(personal, 'Liviu', 'personal');
  return { radacina, personal };
}

test('verbele, din v1 (MiniCRM): citirile, ștergerile și citirile deghizate', () => {
  for (const n of ['list_todos', 'get_contact', 'search_threads', 'get_payments', 'mcp__x__list_orders']) assert.strictEqual(clasifica(n), 'citire', n);
  for (const n of ['get_and_delete_contact', 'list_then_update_todos', 'get_and_set_status', 'list_then_complete_todos', 'get_and_tag_contact', 'get_then_reopen_todo', 'get_and_close_deal', 'get_and_untag_contact', 'list_and_update_x']) assert.notStrictEqual(clasifica(n), 'citire', n);
  assert.strictEqual(clasifica('get_and_delete_contact'), 'stergere');
  assert.strictEqual(clasifica('delete_contact'), 'stergere');
  assert.strictEqual(clasifica('delete_draft'), 'stergere', 'delete_draft e ștergere, nu ciornă');
  assert.strictEqual(clasifica('send_message'), 'trimitere');
  assert.strictEqual(clasifica('label_message'), 'modificare', 'o etichetă nu trimite');
  assert.strictEqual(clasifica('get_and_pay'), 'financiar');
  assert.strictEqual(clasifica('export_orders'), 'export');
});

test('Gmail, Calendar și Drive vin cu programul ca pachete; harta dă aceleași reguli ca înainte', () => {
  const ale = C.alProgramului();
  assert.deepStrictEqual(ale.map((p) => p.id).sort(), ['calendar', 'drive', 'gmail']);
  for (const p of ale) assert.deepStrictEqual(P.verifica(p.dir), [], p.id);
  assert.deepStrictEqual(ale.map((p) => [p.id, p.server, p.capacitati.join()]).sort(), [['calendar', 'claude_ai_Google_Calendar', 'calendar'], ['drive', 'claude_ai_Google_Drive', 'fisiere'], ['gmail', 'claude_ai_Gmail', 'email']]);
  const r = reguli({ intreaba: ['trimite-email', 'partajeaza', 'sterge'], refuza: ['sterge-definitiv'] });
  // trimiterea pe email (send_message, reply, forward) nu mai primește reguli: o păzește hook-ul paza-email.js (22 nov., §11)
  assert.deepStrictEqual(r.ask, ['mcp__*__delete_event', 'mcp__*__share_file', 'mcp__*__trash_file']);
  assert.deepStrictEqual(r.deny, ['mcp__*__delete_draft', 'mcp__*__delete_label']);
  assert.deepStrictEqual(reguli({ intreaba: ['trimite-whatsapp'], refuza: [] }).ask, [], 'fără pachet WhatsApp, acțiunea rămâne text: nicio potrivire generică „executa”');
});

test('verifica: conectorul propriu trece; ce iese din structură se spune', () => {
  const loc = locPachete();
  const dir = path.join(loc, 'conectori', 'registru');
  assert.deepStrictEqual(P.verifica(dir), []);
  assert.deepStrictEqual(P.verifica(path.join(loc, 'conectori', 'facturier')), []);
  scrie(dir, {
    'actiuni.yaml': 'citeste-comenzi: [list_orders, get_and_delete_order, get_order]\nscrie-comenzi: [get_order]\nalta: [create_ghost]\n',
    'server/ajutor.js': "const _ = require('lodash');\n",
    'package.json': '{}',
  });
  const pr = P.verifica(dir);
  for (const x of [
    'actiuni.yaml: „get_and_delete_order” stă la „citeste-comenzi”, dar după nume e o ștergere',
    'actiuni.yaml: unealta „get_order” stă la două acțiuni (citeste-comenzi, scrie-comenzi)',
    'server/ajutor.js: folosește „lodash”, care nu e al lui Node: un conector propriu nu are dependențe npm',
    'package.json: un conector propriu nu are dependențe npm (excepția, hotărâtă de Liviu: `dependente_la_om: lock`)',
  ]) assert.ok(pr.includes(x), `${x}\n${pr.join('\n')}`);
  fs.rmSync(path.join(dir, 'server', 'ajutor.js'));
  fs.rmSync(path.join(dir, 'package.json'));
  assert.ok(P.verifica(dir).some((x) => x.startsWith('actiuni.yaml: unealta „create_ghost” nu e a serverului')), 'o unealtă din hartă care nu e a serverului');
  scrie(path.join(loc, 'conectori', 'facturier'), { 'server/server.js': '' });
  assert.ok(P.verifica(path.join(loc, 'conectori', 'facturier')).includes('server/: un conector de cont nu are server: îl dă aplicația'));
});

test('nou --fel conector: scheletul locului, cheile după id, un id pentru un singur pachet', () => {
  const loc = locPachete();
  scrie(loc, {
    'reteta/schelet/conector/pachet.yaml': 'id: {{id}}\nfel: conector\nversiune: 0.1.0\nnume: "{{nume}}"\nforma: cont\n',
    'reteta/schelet/conector/actiuni.yaml': '# [de completat: uneltele]\n',
    'reteta/schelet/conector-propriu/pachet.yaml': 'id: {{id}}\nfel: conector\nforma: propriu\nchei: [{{CHEIE}}_CHEIE]\n',
    'reteta/schelet/conector-propriu/server/server.js': '// {{nume}}\n',
  });
  const r = P.nou(loc, 'stoc-depozit', { fel: 'conector', forma: 'propriu', nume: 'Stocul' });
  assert.deepStrictEqual(r.fisiere, ['actiuni.yaml', 'pachet.yaml', 'server/server.js']);
  assert.match(fs.readFileSync(path.join(loc, 'conectori/stoc-depozit/pachet.yaml'), 'utf8'), /forma: propriu\nchei: \[STOC_DEPOZIT_CHEIE\]/);
  P.nou(loc, 'banca', { fel: 'conector', nume: 'Banca' });
  assert.ok(!fs.existsSync(path.join(loc, 'conectori/banca/server')), 'cel de cont n-are server');
  assert.throws(() => P.nou(loc, 'registru', { fel: 'conector' }), /există deja/);
  fs.mkdirSync(path.join(loc, 'pachete', 'vanzari'), { recursive: true });
  assert.throws(() => P.nou(loc, 'vanzari', { fel: 'conector' }), /există deja/, 'id-ul unui pachet de rol nu se ia');
  assert.throws(() => P.nou(loc, 'altul', { fel: 'conector', forma: 'local' }), /Forma conectorului/);
});

test('instalarea la om: din versiunea publicată, cu uneltele serverului; neclasificata la „întreabă”, numele întregi', () => {
  const loc = locPachete();
  const { personal } = asezare();
  const dir = path.join(loc, 'conectori', 'registru');
  assert.throws(() => C.instaleaza({ pachet: dir, personal }), /nu are nicio versiune publicată/);
  publica(dir);
  fs.writeFileSync(path.join(dir, 'actiuni.yaml'), 'citeste-comenzi: [list_orders]\n'); // în lucru, nepublicat
  const p = C.instaleaza({ pachet: dir, personal, azi: '2026-11-12' });
  const inst = path.join(personal, 'conectori', 'registru');
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(inst, 'pachet.json'), 'utf8')).unelte, ['export_orders', 'get_order', 'list_orders']);
  assert.match(fs.readFileSync(path.join(inst, 'actiuni.yaml'), 'utf8'), /get_order/, 'versiunea publicată, nu ce e în lucru');
  assert.strictEqual(p.versiune, '0.1.0');
  const pachete = C.toate(personal);
  assert.deepStrictEqual(pachete.map((x) => x.id).sort(), ['calendar', 'drive', 'gmail', 'registru']);
  const r = reguli({ intreaba: ['trimite-email'], refuza: ['citeste-comenzi'] }, pachete);
  assert.ok(r.ask.includes('mcp__registru__export_orders'), 'unealta neclasificată merge la „întreabă”, cu numele întreg');
  assert.ok(!r.ask.includes('mcp__*__send_message'), 'trimiterea Gmail o păzește hook-ul, nu o regulă');
  assert.deepStrictEqual(r.deny, ['mcp__registru__get_order', 'mcp__registru__list_orders']);
  assert.ok(!r.ask.concat(r.deny).some((u) => /^mcp__\*__(list_orders|get_order|export_orders)$/.test(u)), 'la cel propriu, nicio potrivire generică');
  assert.deepStrictEqual(refuzate(['citeste-comenzi'], pachete), ['mcp__registru__get_order', 'mcp__registru__list_orders']);
  const rulare = pentruRulare(['citeste-comenzi', 'citeste-email'], '/p', { pachete });
  for (const u of ['mcp__registru__list_orders', 'mcp__registru__get_order', 'mcp__claude_ai_Gmail__search_threads']) assert.ok(rulare.includes(u), u);
  assert.ok(!rulare.includes('mcp__registru__export_orders'), 'neclasificata nu intră într-o rulare fără om');
  assert.ok(!pentruRulare(['citeste-comenzi'], '/p').some((u) => u.includes('registru')), 'fără pachetele omului, rularea nu-l are');
});

test('regulile din aplicație: conectorul instalat de om intră în settings.local.json al fiecărui loc', () => {
  const loc = locPachete();
  const { radacina, personal } = asezare();
  publica(path.join(loc, 'conectori', 'registru'));
  C.instaleaza({ pachet: path.join(loc, 'conectori', 'registru'), personal });
  fs.writeFileSync(path.join(personal, 'drepturi.yaml'), 'intreaba: [trimite-email]\nrefuza: [sterge-definitiv]\n');
  const org = path.join(radacina, 'organizatii', 'proba');
  locNou(org, 'Proba', 'organizatie');
  require('../adaptoare/claude/genereaza').genereaza(org);
  const { permissions: p } = JSON.parse(fs.readFileSync(path.join(org, '.claude', 'settings.local.json'), 'utf8'));
  assert.ok(p.ask.includes('mcp__registru__export_orders') && !p.ask.includes('mcp__*__send_message'), p.ask.join(', '));
  assert.ok(!p.ask.includes('mcp__registru__list_orders'), 'citirea clasificată trece după modul sesiunii');
});

test('capacitățile: ce cer rolurile și nu e conectat; un conector de cont după aplicație, unul propriu după server', () => {
  const loc = locPachete();
  const { personal } = asezare();
  publica(path.join(loc, 'conectori', 'registru'));
  publica(path.join(loc, 'conectori', 'facturier'));
  C.instaleaza({ pachet: path.join(loc, 'conectori', 'registru'), personal });
  C.instaleaza({ pachet: path.join(loc, 'conectori', 'facturier'), personal });
  const pachete = C.toate(personal);
  const roluri = [{ nume: 'Vânzări', capacitati: ['email', 'comenzi'] }, { nume: 'Contabil', capacitati: ['facturare', 'email', 'stoc'] }];
  const config = { claudeAiMcpEverConnected: ['claude.ai Gmail'], mcpServers: {} };
  assert.deepStrictEqual(C.capacitatiLipsa(roluri, pachete, config), [
    { capacitate: 'comenzi', roluri: ['Vânzări'], pachete: ['registru'] },
    { capacitate: 'facturare', roluri: ['Contabil'], pachete: ['facturier'] },
    { capacitate: 'stoc', roluri: ['Contabil'], pachete: [] },
  ]);
  const cu = { claudeAiMcpEverConnected: ['claude.ai Gmail', 'claude.ai Facturier'], mcpServers: { registru: { command: 'node' } } };
  assert.deepStrictEqual(C.capacitatiLipsa(roluri, pachete, cu).map((x) => x.capacitate), ['stoc']);
  const t = C.textLipsa(C.capacitatiLipsa(roluri, pachete, config), '/p');
  assert.match(t, /- comenzi \(cerută de Vânzări\): conectorul registru nu e conectat/);
  assert.match(t, /- stoc \(cerută de Contabil\): niciun conector cunoscut nu o acoperă/);
  assert.match(t, /Rolul lucrează și fără ele: când o treabă le cere, spune ce nu poate face/);
  assert.strictEqual(C.textLipsa([], '/p'), '');
  fs.writeFileSync(process.env.FOUNDEROS_CLAUDE_CONFIG, JSON.stringify(cu));
  assert.ok(C.conectat(pachete.find((x) => x.id === 'registru')), 'citit din configurația Claude a omului');
  // 8 dec.: fără nicio sursă pentru cei din cont (nici fișierul programului, nici câmpul vechi), „nu știu”: nu lipsesc
  const fara = { mcpServers: {} };
  assert.strictEqual(C.stareConector(pachete.find((x) => x.id === 'facturier'), fara), 'nu_stiu');
  assert.deepStrictEqual(C.capacitatiLipsa(roluri, pachete, fara).map((x) => x.capacitate), ['comenzi', 'stoc'], 'email și facturare, din cont: nu se spun');
  // fișierul programului are întâietate față de câmpul vechi; „de reconectat” se spune cu drumul din aplicația Claude
  const dinFisier = { ...config, conectoriCont: { la: '2026-12-08T09:00:00.000Z', conectori: { 'claude.ai Gmail': 'de_reconectat' } } };
  const l = C.capacitatiLipsa(roluri, pachete, dinFisier);
  assert.deepStrictEqual(l.find((x) => x.capacitate === 'email'), { capacitate: 'email', roluri: ['Vânzări', 'Contabil'], pachete: ['gmail'], deReconectat: ['gmail'] });
  assert.match(C.textLipsa(l, '/p'), /- email \(cerută de Vânzări, Contabil\): conectorul gmail e în contul Claude, dar cere reconectare: în aplicația Claude, Setări → Conectori, „Connect” la el/);
});

test('cheile: doar cele declarate, din .env al locului personal; cheia-capcană nu apare în ieșire (v1, SweetProcess)', async () => {
  const loc = locPachete();
  const { personal } = asezare();
  publica(path.join(loc, 'conectori', 'registru'));
  C.instaleaza({ pachet: path.join(loc, 'conectori', 'registru'), personal });
  const inst = path.join(personal, 'conectori', 'registru');
  const cereri = [];
  const api = http.createServer((req, res) => { cereri.push(req.headers.authorization); res.end(`[{"id":1,"ecou":"${req.headers.authorization}"}]`); });
  await new Promise((ok) => api.listen(0, '127.0.0.1', ok));
  fs.writeFileSync(path.join(personal, '.env'), `# cheile omului\nREGISTRU_ADRESA=http://127.0.0.1:${api.address().port}\nREGISTRU_CHEIE="${CAPCANA}"\nALTA_CHEIE=secret-strain\n`);
  const env = C.mediuServer(inst);
  assert.strictEqual(env.REGISTRU_CHEIE, CAPCANA);
  assert.ok(!('ALTA_CHEIE' in env), 'o cheie nedeclarată nu ajunge la server');
  const copil = spawn(process.execPath, [path.join(PROGRAM, 'conector.js'), 'porneste', inst], { stdio: ['pipe', 'pipe', 'pipe'] });
  let iesire = '';
  copil.stdout.on('data', (d) => { iesire += d; });
  copil.stderr.on('data', (d) => { iesire += d; });
  copil.stdin.end(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_orders', arguments: {} } })}\n`);
  await new Promise((ok) => copil.on('exit', ok));
  api.close();
  assert.deepStrictEqual(cereri, [`Bearer ${CAPCANA}`], 'cheia ajunge la API, în antet');
  assert.match(iesire, /\[cheie ascunsă\]/);
  assert.ok(!iesire.includes(CAPCANA), 'cheia nu apare în ieșire, nici când API-ul o întoarce');
});

test('conectorul organizației: un cont de serviciu declarat în organizație (§10), fără cheie acolo', () => {
  const loc = locPachete();
  const { radacina, personal } = asezare();
  const dir = path.join(loc, 'conectori', 'registru');
  fs.writeFileSync(path.join(dir, 'pachet.yaml'), fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8').replace('al: om', 'al: organizatie'));
  publica(dir);
  assert.throws(() => C.instaleaza({ pachet: dir, personal }), /e al organizației: spune organizația/);
  const org = path.join(radacina, 'organizatii', 'yobi');
  locNou(org, 'Yobi', 'organizatie');
  C.instaleaza({ pachet: dir, personal, organizatie: org, om: 'liviu', azi: '2026-11-12' });
  C.instaleaza({ pachet: dir, personal, organizatie: org, om: 'liviu', azi: '2026-11-13' });
  const date = require('../nucleu/yaml').parseaza(fs.readFileSync(path.join(org, 'loc.yaml'), 'utf8'));
  assert.deepStrictEqual(date.conturi_de_serviciu, [{ conector: 'registru', la: 'liviu', din: '2026-11-12' }], 'o singură declarație');
  assert.ok(!/capcana|CHEIE=/.test(fs.readFileSync(path.join(org, 'loc.yaml'), 'utf8')));
  assert.throws(() => C.instaleaza({ pachet: dir, personal, organizatie: personal }), /se declară într-o organizație/);
});

test('o activitate care citește din afară nu poate avea trimiterea unui conector instalat (`trimite-…`)', () => {
  const { TRIMITE } = require('../nucleu/model');
  assert.ok(['trimite-email', 'trimite-whatsapp', 'trimite-facturi', 'partajeaza'].every(TRIMITE));
  assert.ok(!['citeste-comenzi', 'scrie-ciorne', 'sterge'].some(TRIMITE));
});

test('contul de serviciu: un conector de cont e mereu al omului; refuzat la verifica și la instalarea cu --organizatie (09)', () => {
  const loc = locPachete();
  const { radacina, personal } = asezare();
  const org = path.join(radacina, 'organizatii', 'yobi');
  locNou(org, 'Yobi', 'organizatie');
  const dir = path.join(loc, 'conectori', 'facturier');
  publica(dir);
  assert.throws(() => C.instaleaza({ pachet: dir, personal, organizatie: org, om: 'liviu' }), /e de cont: îl conectează omul în aplicația Claude, cu contul lui/);
  assert.ok(!/conturi_de_serviciu/.test(fs.readFileSync(path.join(org, 'loc.yaml'), 'utf8')), 'nimic declarat');
  // unul publicat înainte de regulă, cu `al: organizatie`, e refuzat și fără --organizatie
  fs.writeFileSync(path.join(dir, 'pachet.yaml'), fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8').replace('al: om', 'al: organizatie').replace('0.1.0', '0.1.1'));
  assert.ok(require('../nucleu/pachet-conector').verifica(dir).some((x) => /un conector de cont e mereu al omului/.test(x)), 'verifica îl refuză');
  execFileSync('git', ['-C', loc, 'add', '-A']); execFileSync('git', ['-C', loc, 'commit', '-qm', 'x']); execFileSync('git', ['-C', loc, 'tag', 'facturier-0.1.1']);
  assert.throws(() => C.instaleaza({ pachet: dir, personal }), /e de cont/);
  // un conector al omului nu se declară în organizație
  const reg = path.join(loc, 'conectori', 'registru');
  publica(reg);
  assert.throws(() => C.instaleaza({ pachet: reg, personal, organizatie: org }), /e al omului \(`al: om`\): nu se declară în organizație/);
});

test('contul de serviciu se retrage din loc.yaml al organizației (`scoate --organizatie`)', () => {
  const { radacina } = asezare();
  const org = path.join(radacina, 'organizatii', 'yobi');
  locNou(org, 'Yobi', 'organizatie');
  const f = path.join(org, 'loc.yaml');
  fs.appendFileSync(f, 'conturi_de_serviciu:\n  - { conector: casuta, la: liviu, din: 2026-11-12 }\n  - { conector: registru, la: liviu, din: 2026-11-12 }\n');
  assert.strictEqual(C.retrageContul(org, 'casuta'), true);
  assert.deepStrictEqual(require('../nucleu/yaml').parseaza(fs.readFileSync(f, 'utf8')).conturi_de_serviciu, [{ conector: 'registru', la: 'liviu', din: '2026-11-12' }]);
  assert.strictEqual(C.retrageContul(org, 'registru'), true);
  assert.ok(!/conturi_de_serviciu/.test(fs.readFileSync(f, 'utf8')), 'lista goală pleacă');
  assert.strictEqual(C.retrageContul(org, 'altul'), false);
});

test('acțiunile unui conector instalat pe care drepturile nu le numesc: citirile trec, restul la „întreabă” (pachetul 18)', () => {
  const loc = locPachete();
  const { radacina, personal } = asezare();
  const dir = path.join(loc, 'conectori', 'registru');
  fs.writeFileSync(path.join(dir, 'actiuni.yaml'), 'citeste-comenzi: [list_orders, get_order]\najutor-comenzi: [help_orders]\nscrie-comenzi: [create_order]\ntrimite-comenzi: [send_order]\nexporta-comenzi: [export_orders]\nsterge-comenzi: [delete_order]\narhiveaza-comenzi: [archive_order]\n');
  fs.writeFileSync(path.join(dir, 'server', 'server.js'), SERVER.replace("{ name: 'export_orders' }]", "{ name: 'export_orders' }, { name: 'help_orders' }, { name: 'create_order' }, { name: 'send_order' }, { name: 'delete_order' }, { name: 'archive_order' }]"));
  publica(dir);
  C.instaleaza({ pachet: dir, personal });
  const pachete = C.toate(personal);
  const nenumite = ['create_order', 'send_order', 'export_orders', 'delete_order', 'archive_order'].map((u) => `mcp__registru__${u}`);
  // cu drepturi.yaml care nu știe de conector
  let r = reguli({ permite: ['citeste-email'], intreaba: ['trimite-email'], refuza: [] }, pachete);
  for (const u of nenumite) assert.ok(r.ask.includes(u), `${u} la „întreabă”`);
  for (const u of ['list_orders', 'get_order', 'help_orders']) assert.ok(!r.ask.includes(`mcp__registru__${u}`), `${u} trece`);
  assert.ok(!r.ask.includes('mcp__*__list_events'), 'conectorii programului rămân cum erau');
  // numită de om: „permite” o lasă după mod, „refuză” o refuză
  r = reguli({ permite: ['scrie-comenzi'], intreaba: [], refuza: ['trimite-comenzi'] }, pachete);
  assert.ok(!r.ask.includes('mcp__registru__create_order'), 'scrierea permisă de om trece');
  assert.ok(r.deny.includes('mcp__registru__send_order') && !r.ask.includes('mcp__registru__send_order'));
  // modelul prudent (fără drepturi.yaml), prin adaptor
  fs.rmSync(path.join(personal, 'drepturi.yaml'));
  const org = path.join(radacina, 'organizatii', 'proba');
  locNou(org, 'Proba', 'organizatie');
  require('../adaptoare/claude/genereaza').genereaza(org);
  const { permissions: p } = JSON.parse(fs.readFileSync(path.join(org, '.claude', 'settings.local.json'), 'utf8'));
  for (const u of nenumite) assert.ok(p.ask.includes(u), `prudent: ${u}`);
  assert.ok(!p.ask.includes('mcp__registru__list_orders'));
  // un conector al programului nu e „instalat”: acțiunile lui nenumite trec ca înainte
  assert.deepStrictEqual(C.nenumite({}, C.alProgramului()), []);
});

test('dependente_la_om: lock: verifica primește package.json doar cu lock-ul fixat; instalarea la om, în afara programului (pachetul 18)', () => {
  const loc = locPachete();
  const dir = path.join(loc, 'conectori', 'registru');
  const V = require('../nucleu/pachet-conector');
  const scrieJ = (rel, o) => fs.writeFileSync(path.join(dir, rel), JSON.stringify(o));
  const pj = { name: 'x', private: true, dependencies: { 'lib-x': '1.2.3' } };
  const lock = { name: 'x', lockfileVersion: 3, requires: true, packages: { '': { name: 'x', dependencies: { 'lib-x': '1.2.3' } }, 'node_modules/lib-x': { version: '1.2.3', resolved: 'https://registry.npmjs.org/lib-x/-/lib-x-1.2.3.tgz', integrity: 'sha512-abc' } } };
  scrieJ('package.json', pj);
  assert.ok(V.verifica(dir, { instalare: false }).some((x) => /^package\.json: un conector propriu nu are dependențe npm/.test(x)), 'fără câmp, refuzat ca înainte');
  fs.appendFileSync(path.join(dir, 'pachet.yaml'), 'dependente_la_om: lock\n');
  assert.ok(V.verifica(dir, { instalare: false }).some((x) => /package-lock\.json: lipsește/.test(x)), 'fără lock, refuzat');
  scrieJ('package-lock.json', lock);
  assert.deepStrictEqual(V.verifica(dir, { instalare: false }), [], 'cu lock-ul fixat trece');
  scrieJ('package.json', { ...pj, dependencies: { 'lib-x': '^1.2.3' } });
  assert.ok(V.verifica(dir, { instalare: false }).some((x) => /nu e o versiune exactă/.test(x)));
  scrieJ('package.json', pj);
  scrieJ('package-lock.json', { ...lock, packages: { ...lock.packages, 'node_modules/lib-x': { version: '1.2.3' } } });
  assert.ok(V.verifica(dir, { instalare: false }).some((x) => /fără resolved și integrity/.test(x)));
  scrieJ('package-lock.json', lock);
  fs.writeFileSync(path.join(dir, 'server', 'alt.js'), "const x = require('lib-x');\n");
  assert.ok(V.verifica(dir, { instalare: false }).some((x) => /folosește „lib-x”.*createRequire/.test(x)), 'require direct: refuzat și cu excepția');
  fs.rmSync(path.join(dir, 'server', 'alt.js'));
  // instalarea la om: spusă înainte, npm ci --ignore-scripts în profilul omului, nu în program
  publica(dir);
  const { personal } = asezare();
  const p = C.instaleaza({ pachet: dir, personal });
  assert.strictEqual(p.dependente, 'lock');
  const env = { FOUNDEROS_DEPENDENTE_DIR: temp('fos-profil-') };
  const cereri = [];
  const lib = C.instaleazaDependente(p, { env, ruleaza: (args, cwd) => { cereri.push({ args, cwd }); return { status: 0 }; } });
  assert.strictEqual(lib, path.join(env.FOUNDEROS_DEPENDENTE_DIR, 'registru', '_lib'));
  assert.deepStrictEqual(cereri, [{ args: ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], cwd: lib }]);
  assert.ok(fs.existsSync(path.join(lib, 'package-lock.json')));
  assert.match(C.ceFaceDependente(p, lib), /npm ci --ignore-scripts/);
  assert.throws(() => C.instaleazaDependente(p, { env, ruleaza: () => ({ status: 1, stderr: 'EINTEGRITY' }) }), /npm ci n-a mers.*EINTEGRITY/);
  assert.strictEqual(C.mediuServer(path.join(personal, 'conectori', 'registru'), { ...process.env, ...env }).FOUNDEROS_DEPENDENTE, lib, 'serverul află folderul de la lansator');
  assert.strictEqual(C.instaleazaDependente({ ...p, dependente: null }), null);
});

// Raportul 20: rolul cerea „comenzi”, locul pachetelor de pe calculator avea `registru-comenzi`, neinstalat la om, iar
// `stare` și pornirea sesiunii spuneau „niciun conector cunoscut nu o acoperă”. Acum îl numesc; regulile rămân pe cei instalați.
// Proba lui Liviu, 20 nov.: pe o instalare nouă, fără locul pachetelor, `conector.js instaleaza whatsapp` spunea
// „nu e în …\organizatii\pachete\conectori”. WhatsApp vine acum cu programul și se instalează din el.
test('WhatsApp vine cu programul: se instalează la om fără locul pachetelor și nu e cunoscut înainte de instalare', () => {
  const r = temp('fos-inclus-');
  const personal = path.join(r, 'personal');
  fs.mkdirSync(personal, { recursive: true });
  fs.writeFileSync(path.join(personal, 'loc.yaml'), 'nume: "Ana"\nfel: personal\n');
  assert.ok(!C.toate(personal).some((p) => p.id === 'whatsapp'), 'neinstalat: fără reguli și fără „WhatsApp legat”');
  assert.ok(C.cunoscute(personal).some((p) => p.id === 'whatsapp'), '„ce lipsește” îl poate numi');
  const sursa = C.sursaDe('whatsapp', path.join(r, 'organizatii', 'pachete'));
  assert.strictEqual(sursa, path.join(C.INCLUSI, 'whatsapp'));
  assert.strictEqual(C.sursaDe('nu-exista', path.join(r, 'organizatii', 'pachete')), null);
  const p = C.instaleaza({ pachet: sursa, personal, azi: '2026-11-20' });
  const tinta = path.join(personal, 'conectori', 'whatsapp');
  assert.strictEqual(p.versiune, C.citeste(sursa).versiune);
  assert.ok(fs.existsSync(path.join(tinta, 'server', 'server.js')) && fs.existsSync(path.join(tinta, 'package-lock.json')));
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(tinta, 'pachet.json'), 'utf8')).versiune, p.versiune);
  assert.ok(Array.isArray(p.unelte) && p.unelte.length > 0, 'uneltele serverului, aflate la instalare');
  assert.ok(C.toate(personal).some((x) => x.id === 'whatsapp' && Object.hasOwn(x.actiuni, 'citeste-whatsapp')), 'instalat: cunoscut');
  // locul pachetelor, când e pe calculator și are conectorul, trece înaintea celui din program
  const dinLoc = path.join(r, 'organizatii', 'pachete', 'conectori', 'whatsapp');
  fs.mkdirSync(dinLoc, { recursive: true });
  fs.writeFileSync(path.join(dinLoc, 'pachet.yaml'), 'id: whatsapp\nfel: conector\nversiune: 9.9.9\nforma: propriu\nserver: whatsapp\nal: om\n');
  assert.strictEqual(C.sursaDe('whatsapp', path.join(r, 'organizatii', 'pachete')), dinLoc);
});

// WhatsApp-ul la nivelul 1 (7 dec.): programul de instalare sare peste asociere când e făcută; o află din
// `conector.js stare --json`, fără să citească textul unei comenzi.
test('S148: conector.js stare: asocierea WhatsApp-ului instalat, din stare.json al componentei, ca în Legături', () => {
  const { spawnSync } = require('node:child_process');
  const r = temp('fos-wa-asociere-');
  const personal = path.join(r, 'personal');
  fs.mkdirSync(personal, { recursive: true });
  fs.writeFileSync(path.join(personal, 'loc.yaml'), 'nume: "Ana"\nfel: personal\n');
  const env = { ...process.env, FOUNDEROS_WHATSAPP_DIR: path.join(r, 'wa'), FOUNDEROS_CLAUDE_CONFIG: path.join(r, 'claude.json') };
  const stare = (...a) => { const x = spawnSync(process.execPath, [path.join(PROGRAM, 'conector.js'), 'stare', '--loc', personal, ...a], { encoding: 'utf8', env }); assert.strictEqual(x.status, 0, x.stderr); return x.stdout; };
  const randul = () => JSON.parse(stare('--json')).conectori.find((c) => c.id === 'whatsapp');
  assert.strictEqual(randul(), undefined, 'neinstalat: nici rândul');
  C.instaleaza({ pachet: path.join(C.INCLUSI, 'whatsapp'), personal, azi: '2026-12-07' });
  assert.deepStrictEqual(randul().asociere, { asociat: false, asociat_la: null });
  assert.match(stare(), /neasociat: „Asociază” în Legăturile aplicației/);
  fs.mkdirSync(path.join(r, 'wa', 'cont'), { recursive: true });
  fs.writeFileSync(path.join(r, 'wa', 'cont', 'stare.json'), JSON.stringify({ asociat: true, asociat_la: '2026-12-07T20:00:00.000Z' }));
  assert.deepStrictEqual(randul().asociere, { asociat: true, asociat_la: '2026-12-07T20:00:00.000Z' });
  assert.match(stare(), /asociat din 2026-12-07/);
});

// Mădălina, 30 dec.: locul personal adus de pe GitHub pe al doilea calculator are conectorul, dar nu și biblioteca lui.
test('S284: al doilea calculator: conectorul venit prin Git, fără bibliotecă, nu e socotit instalat', () => {
  const { spawnSync } = require('node:child_process');
  const r = temp('fos-wa-biblioteca-');
  const personal = path.join(r, 'personal');
  fs.mkdirSync(personal, { recursive: true });
  fs.writeFileSync(path.join(personal, 'loc.yaml'), 'nume: "Ana"\nfel: personal\n');
  const p = C.instaleaza({ pachet: path.join(C.INCLUSI, 'whatsapp'), personal, azi: '2026-12-30' });
  const env = { ...process.env, FOUNDEROS_WHATSAPP_DIR: path.join(r, 'wa'), FOUNDEROS_DEPENDENTE_DIR: path.join(r, 'dep'), FOUNDEROS_CLAUDE_CONFIG: path.join(r, 'claude.json') };
  const stare = (...a) => spawnSync(process.execPath, [path.join(PROGRAM, 'conector.js'), 'stare', '--loc', personal, ...a], { encoding: 'utf8', env }).stdout;
  const randul = () => JSON.parse(stare('--json')).conectori.find((c) => c.id === 'whatsapp');
  assert.strictEqual(randul().biblioteca, false);
  assert.match(stare(), /biblioteca lipsește de pe acest calculator/);
  for (const n of Object.keys(JSON.parse(fs.readFileSync(path.join(p.dir, 'package.json'), 'utf8')).dependencies)) fs.mkdirSync(path.join(C.dirDependente('whatsapp', env), 'node_modules', n), { recursive: true });
  assert.strictEqual(randul().biblioteca, true);
  assert.strictEqual(C.areBiblioteca({ ...p, dependente: null }, env), true, 'fără biblioteci: nimic de căutat');
});

// Proba lui Liviu, 22 nov.: programul adus la zi avea WhatsApp 1.2.1, locul pachetelor de pe calculator, neadus la zi,
// avea publicată doar 1.1.0, iar `conector.js instaleaza whatsapp` a instalat 1.1.0.
test('conectorul din amândouă locurile: câștigă versiunea mai nouă, a programului sau cea publicată în locul pachetelor', () => {
  const { spawnSync } = require('node:child_process');
  const r = temp('fos-versiune-noua-');
  const loc = path.join(r, 'organizatii', 'pachete');
  const dinLoc = path.join(loc, 'conectori', 'whatsapp');
  fs.mkdirSync(dinLoc, { recursive: true });
  fs.writeFileSync(path.join(dinLoc, 'pachet.yaml'), 'id: whatsapp\nfel: conector\nversiune: 0.0.1\nforma: propriu\nserver: whatsapp\nal: om\n');
  const git = (...a) => { const x = spawnSync('git', a, { cwd: loc, encoding: 'utf8' }); assert.strictEqual(x.status, 0, x.stderr); };
  git('init', '-q');
  git('add', '-A');
  git('-c', 'user.name=Proba', '-c', 'user.email=proba@exemplu.ro', 'commit', '-q', '-m', 'whatsapp 0.0.1');
  git('tag', 'whatsapp-0.0.1');
  assert.strictEqual(C.sursaDe('whatsapp', loc), path.join(C.INCLUSI, 'whatsapp'), 'programul are una mai nouă decât cea publicată în loc');
  git('tag', 'whatsapp-99.0.0');
  assert.strictEqual(C.sursaDe('whatsapp', loc), dinLoc, 'locul pachetelor are una mai nouă');
  git('tag', '-d', 'whatsapp-99.0.0');
  git('tag', `whatsapp-${C.citeste(path.join(C.INCLUSI, 'whatsapp')).versiune}`);
  assert.strictEqual(C.sursaDe('whatsapp', loc), dinLoc, 'la egalitate, locul pachetelor');
});

test('ce lipsește: un conector din locul pachetelor, neinstalat, e numit; regulile nu-l cuprind', () => {
  const r = temp('fos-20-cunoscute-');
  const personal = path.join(r, 'personal');
  fs.mkdirSync(personal, { recursive: true });
  const sursa = path.join(r, 'organizatii', 'pachete', 'conectori', 'registru-x');
  fs.mkdirSync(sursa, { recursive: true });
  fs.writeFileSync(path.join(sursa, 'pachet.yaml'), 'id: registru-x\nfel: conector\nversiune: 0.1.0\nnume: "Registrul X"\nforma: propriu\nserver: registru-x\ncapacitati: [comenzi-x]\nal: om\n');
  fs.writeFileSync(path.join(sursa, 'actiuni.yaml'), 'citeste-comenzi-x: [list_x]\n');
  assert.ok(!C.toate(personal).some((p) => p.id === 'registru-x'), 'neinstalat: nu e printre cei cu reguli');
  const lipsa = C.capacitatiLipsa([{ nume: 'Nog', capacitati: ['comenzi-x'] }], C.cunoscute(personal), { mcpServers: {} });
  assert.deepStrictEqual(lipsa, [{ capacitate: 'comenzi-x', roluri: ['Nog'], pachete: ['registru-x'] }]);
  assert.match(C.textLipsa(lipsa, '/p'), /conectorul registru-x nu e conectat/);
});

test('bibliotecile unui conector: doar versiunile stabile publicate după cea fixată, cea mai nouă întâi; comanda numită a rulării', async () => {
  const timp = { created: '2020-01-01T00:00:00Z', modified: '2026-11-20T00:00:00Z', '1.34.6': '2026-10-01T00:00:00Z', '1.34.7': '2026-10-20T00:00:00Z',
    '1.34.8': '2026-11-12T10:00:00Z', '1.35.0-beta.1': '2026-11-15T00:00:00Z', '1.34.10': '2026-11-25T08:00:00Z', '2.0.0': '2026-11-26T00:00:00Z' };
  assert.deepStrictEqual(C.versiuniMaiNoi(timp, '1.34.7'), [
    { versiune: '2.0.0', data: '2026-11-26' }, { versiune: '1.34.10', data: '2026-11-25' }, { versiune: '1.34.8', data: '2026-11-12' }]);
  assert.deepStrictEqual(C.versiuniMaiNoi(timp, '2.0.0'), []);
  const dir = temp('biblioteci-');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ dependencies: { 'whatsapp-web.js': '1.34.7' } }));
  const cerute = [];
  const r = await C.biblioteci({ dir }, { citeste: async (n) => { cerute.push(n); return timp; } });
  assert.deepStrictEqual(cerute, ['whatsapp-web.js']);
  assert.strictEqual(r[0].fixata, '1.34.7');
  assert.strictEqual(r[0].mai_noi.length, 3);
  assert.deepStrictEqual(await C.biblioteci({ dir: temp('fara-biblioteci-') }), []);
  const u = pentruRulare(['verifica-biblioteci'], '/p');
  assert.ok(u.includes('Bash(node "/p/conector.js" biblioteca:*)'));
  assert.ok(!pentruRulare([], '/p').some((x) => x.includes('conector.js')), 'doar activitatea care o numește');
});
