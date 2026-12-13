'use strict';
// Livrarea unui conector către o singură organizație (13 dec.; §10, „Livrarea către o organizație”; §19, 141; S203–S208):
// autorul pune ultima versiune publicată în `<organizatie>/conectori/<id>/`, cu `livrare.json`; sincronizarea locului o
// duce la membri, care o instalează fără locul pachetelor; un pachet schimbat după livrare e refuzat; o versiune mai
// nouă se anunță. Organizații și conectori inventați.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
Object.assign(process.env, { GIT_AUTHOR_NAME: 'Radu Pescaru', GIT_AUTHOR_EMAIL: 'radu@exemplu.ro', GIT_COMMITTER_NAME: 'Radu Pescaru', GIT_COMMITTER_EMAIL: 'radu@exemplu.ro', FOUNDEROS_OM: 'Radu Pescaru' });
const C = require('../nucleu/conectori');
const { sincronizeaza } = require('../nucleu/sincronizare');

const ID = 'registru-comenzi';
const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { stdio: 'pipe' }).toString();

function scrie(baza, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(baza, rel)), { recursive: true });
    fs.writeFileSync(path.join(baza, rel), text);
  }
}

// Serverul de probă: răspunde la `tools/list` cu două unelte.
const SERVER = `'use strict';
const readline = require('readline');
const scrie = (m) => process.stdout.write(JSON.stringify(m) + '\\n');
readline.createInterface({ input: process.stdin }).on('line', (rand) => {
  let m; try { m = JSON.parse(rand); } catch { return; }
  if (m.id == null) return;
  if (m.method === 'initialize') return scrie({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'registru', version: '1' } } });
  if (m.method === 'tools/list') return scrie({ jsonrpc: '2.0', id: m.id, result: { tools: [{ name: 'list_orders' }, { name: 'get_order' }].map((u) => ({ ...u, description: u.name, inputSchema: { type: 'object', properties: {} } })) } });
  scrie({ jsonrpc: '2.0', id: m.id, result: {} });
});
`;

const yamlPachet = (versiune, al = 'om') => `id: ${ID}\nfel: conector\nversiune: ${versiune}\nnume: "Registrul de comenzi"\ndescriere: "Comenzile atelierului, doar citire."\nreteta: 1\nforma: propriu\nserver: ${ID}\nchei: [REGISTRU_COMENZI_CHEIE]\ncapacitati: [comenzi]\nal: ${al}\n`;

const locNou = (cale, nume, fel, om = 'radu', numeOm = 'Radu Pescaru') => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), cale, '--nume', nume, '--fel', fel, '--om', om, '--nume-om', numeOm], { stdio: 'pipe' });

// Autorul: rădăcina cu locul personal, locul pachetelor (conectorul propriu, publicat 1.0.0) și organizația clientului,
// cu un depozit gol ca „remote”.
function autor({ al = 'om' } = {}) {
  const rad = temp('fos-livrare-autor-');
  process.env.FOUNDEROS_CLAUDE_CONFIG = path.join(rad, 'claude.json');
  process.env.FOUNDEROS_CLAUDE_HOME = path.join(rad, 'profil-claude');
  const personal = path.join(rad, 'personal');
  locNou(personal, 'Radu Pescaru', 'personal');
  const pachete = path.join(rad, 'organizatii', 'pachete');
  scrie(pachete, {
    'loc.yaml': 'id: pachete\nnume: "Pachetele"\nfel: organizatie\n',
    [`conectori/${ID}/pachet.yaml`]: yamlPachet('1.0.0', al),
    [`conectori/${ID}/actiuni.yaml`]: 'citeste-comenzi: [list_orders, get_order]\n',
    [`conectori/${ID}/fisa.md`]: '# Registrul\n\n## Ce face\n\nCitește comenzile.\n',
    [`conectori/${ID}/instalare.md`]: `# Instalarea\n\n1. \`conector.js instaleaza ${ID}\`\n2. Cheia în \`.env\`.\n`,
    [`conectori/${ID}/istoric.md`]: '# Istoricul\n\n## 1.0.0, prima formă\n',
    [`conectori/${ID}/server/server.js`]: SERVER,
  });
  git(pachete, 'init', '-q', '-b', 'main');
  git(pachete, 'add', '-A');
  git(pachete, 'commit', '-qm', 'registru 1.0.0');
  git(pachete, 'tag', `${ID}-1.0.0`);
  const org = path.join(rad, 'organizatii', 'atelierul-dunarea');
  locNou(org, 'Atelierul Dunărea', 'organizatie');
  const remote = path.join(temp('fos-livrare-remote-'), 'atelierul-dunarea.git');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', remote]);
  git(org, 'remote', 'add', 'origin', remote);
  git(org, 'push', '-q', '-u', 'origin', 'main');
  return { rad, personal, pachete, org, remote, dir: path.join(pachete, 'conectori', ID) };
}

// O versiune nouă publicată în locul pachetelor.
function publicaVersiunea(pachete, versiune, schimbare = {}) {
  scrie(path.join(pachete, 'conectori', ID), { 'pachet.yaml': yamlPachet(versiune), ...schimbare });
  git(pachete, 'add', '-A');
  git(pachete, 'commit', '-qm', `registru ${versiune}`);
  git(pachete, 'tag', `${ID}-${versiune}`);
}

// Membrul: altă rădăcină, cu locul personal și organizația clonată din depozitul ei; fără locul pachetelor.
function membru(remote) {
  const rad = temp('fos-livrare-membru-');
  const personal = path.join(rad, 'personal');
  locNou(personal, 'Ioana Stan', 'personal', 'ioana', 'Ioana Stan');
  const org = path.join(rad, 'organizatii', 'atelierul-dunarea');
  execFileSync('git', ['clone', '-q', remote, org], { stdio: 'pipe' });
  return { rad, personal, org };
}

const pachetJs = (args, env = {}) => spawnSync(process.execPath, [path.join(PROGRAM, 'pachet.js'), ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
const conectorJs = (args, env = {}) => spawnSync(process.execPath, [path.join(PROGRAM, 'conector.js'), ...args], { encoding: 'utf8', env: { ...process.env, ...env } });

test('S203: livrarea ia ultima versiune publicată, nu folderul de lucru; livrare.json și commitul doar pe folderul livrat', () => {
  const a = autor();
  fs.writeFileSync(path.join(a.dir, 'fisa.md'), '# În lucru, nepublicat\n');
  fs.writeFileSync(path.join(a.org, 'nesalvat.md'), 'lucrul altei sesiuni\n');
  const r = pachetJs(['livreaza', ID, '--organizatie', a.org, '--loc', a.pachete]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Livrat: conectorul „registru-comenzi” 1\.0\.0 în organizația „Atelierul Dunărea”/);
  const tinta = path.join(a.org, 'conectori', ID);
  assert.match(fs.readFileSync(path.join(tinta, 'fisa.md'), 'utf8'), /Citește comenzile/, 'versiunea publicată, nu ce e în lucru');
  const l = JSON.parse(fs.readFileSync(path.join(tinta, C.LIVRARE), 'utf8'));
  assert.deepStrictEqual(Object.keys(l), ['versiune', 'livrat_la', 'de', 'amprenta']);
  assert.strictEqual(l.versiune, '1.0.0');
  assert.match(l.livrat_la, /^\d{4}-\d{2}-\d{2}$/);
  assert.strictEqual(l.de, 'radu');
  assert.strictEqual(l.amprenta, C.amprentaPachet(tinta));
  assert.ok(!fs.existsSync(path.join(tinta, 'pachet.json')), 'nu e „instalat la om”');
  assert.deepStrictEqual(git(a.org, 'show', '--name-only', '--format=%s', 'HEAD').trim().split('\n').filter(Boolean),
    ['Conectorul „registru-comenzi” 1.0.0, livrat', ...['actiuni.yaml', 'fisa.md', 'instalare.md', 'istoric.md', 'livrare.json', 'pachet.yaml', 'server/server.js'].map((f) => `conectori/${ID}/${f}`)]);
  assert.match(git(a.org, 'status', '--porcelain'), /\?\? nesalvat\.md/, 'restul locului rămâne cum era');
  // a doua livrare a aceleiași versiuni nu schimbă nimic
  assert.match(pachetJs(['livreaza', ID, '--organizatie', a.org, '--loc', a.pachete]).stdout, /e deja livrat .*neschimbat/);
});

test('livreaza refuză: un pachet de rol, unul nepublicat, locul personal, un fișier pe care organizația îl ignoră', () => {
  const a = autor();
  scrie(a.pachete, { 'pachete/vanzari/pachet.yaml': 'id: vanzari\nversiune: 0.1.0\n' });
  let r = pachetJs(['livreaza', 'vanzari', '--organizatie', a.org, '--loc', a.pachete]);
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /e un pachet de rol: rolurile se pun într-o organizație cu `node rol-din-pachet\.js <pachet> <loc>`/);
  scrie(a.pachete, { 'conectori/stoc/pachet.yaml': 'id: stoc\nfel: conector\nversiune: 0.1.0\nforma: cont\ncont: "claude.ai Stoc"\n' });
  r = pachetJs(['livreaza', 'stoc', '--organizatie', a.org, '--loc', a.pachete]);
  assert.match(r.stderr, /Conectorul „stoc” nu are nicio versiune publicată \(`pachet\.js publica stoc`\)/);
  assert.throws(() => C.livreaza({ pachet: a.dir, organizatie: a.personal }), /unei organizații, nu locului personal/);
  assert.throws(() => C.livreaza({ pachet: a.dir, organizatie: a.pachete }), /nu își livrează lui însuși/);
  publicaVersiunea(a.pachete, '1.0.1', { 'server/date.local.js': '// doar pe calculator\n' });
  assert.throws(() => C.livreaza({ pachet: a.dir, organizatie: a.org }), /ignoră în Git conectori\/registru-comenzi\/server\/date\.local\.js/);
  assert.ok(!fs.existsSync(path.join(a.org, 'conectori')), 'nimic scris');
});

test('S204: membrul fără locul pachetelor primește livrarea prin sincronizare și instalează versiunea livrată', () => {
  const a = autor();
  C.livreaza({ pachet: a.dir, organizatie: a.org, de: 'radu', azi: '2026-12-13' });
  assert.notStrictEqual(sincronizeaza(a.org, { om: 'radu' }).rezultat, 'oprit');
  const m = membru(a.remote);
  assert.ok(!fs.existsSync(path.join(m.rad, 'organizatii', 'pachete')));
  // „ce lipsește” îl numește, din livrare
  const cunoscut = C.cunoscute(m.personal).find((p) => p.id === ID);
  assert.ok(cunoscut && cunoscut.livrata, 'cunoscut din livrare');
  assert.deepStrictEqual(C.capacitatiLipsa([{ nume: 'Vânzări', capacitati: ['comenzi'] }], C.cunoscute(m.personal), { mcpServers: {} }), [{ capacitate: 'comenzi', roluri: ['Vânzări'], pachete: [ID] }]);
  assert.ok(!C.toate(m.personal).some((p) => p.id === ID), 'regulile: doar cei instalați');
  const r = conectorJs(['instaleaza', ID, '--loc', m.personal, '--fara-inregistrare']);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /„registru-comenzi” 1\.0\.0 e instalat .*din livrarea în organizația „Atelierul Dunărea”/);
  const inst = path.join(m.personal, 'conectori', ID);
  const pj = JSON.parse(fs.readFileSync(path.join(inst, 'pachet.json'), 'utf8'));
  assert.strictEqual(pj.versiune, '1.0.0');
  assert.strictEqual(pj.sursa, path.join(m.org, 'conectori', ID).replace(/\\/g, '/'));
  assert.deepStrictEqual(pj.unelte, ['get_order', 'list_orders']);
  assert.ok(!fs.existsSync(path.join(inst, C.LIVRARE)), 'fără livrare.json la om');
});

test('S205: amprenta ține la CRLF; un fișier schimbat după livrare e refuzat, fără să cadă pe altă sursă', () => {
  const a = autor();
  C.livreaza({ pachet: a.dir, organizatie: a.org, de: 'radu' });
  const tinta = path.join(a.org, 'conectori', ID);
  const amprenta = C.amprentaPachet(tinta);
  for (const f of ['fisa.md', 'pachet.yaml', 'server/server.js']) fs.writeFileSync(path.join(tinta, f), fs.readFileSync(path.join(tinta, f), 'utf8').replace(/\n/g, '\r\n'));
  assert.strictEqual(C.amprentaPachet(tinta), amprenta, 'CRLF în loc de LF nu strică amprenta');
  assert.strictEqual(C.sursaDe(ID, null, a.rad), tinta, 'fără locul pachetelor, sursa e livrarea');
  C.instaleaza({ pachet: tinta, personal: a.personal });
  fs.appendFileSync(path.join(tinta, 'server', 'server.js'), '// reparat direct în organizație\n');
  assert.throws(() => C.instaleaza({ pachet: tinta, personal: a.personal }),
    /Conectorul „registru-comenzi”, livrat în organizația „Atelierul Dunărea”, a fost schimbat după livrare: nu se instalează\. Un conector se schimbă în locul pachetelor și se livrează din nou/);
  const r = conectorJs(['instaleaza', ID, '--loc', a.org, '--sursa', path.join(a.rad, 'nu-e'), '--fara-inregistrare']);
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /a fost schimbat după livrare/);
  // un folder fără livrare.json nu e o livrare
  fs.rmSync(path.join(tinta, C.LIVRARE));
  assert.strictEqual(C.sursaDe(ID, null, a.rad), null);
  assert.ok(!C.cunoscute(a.personal).some((p) => p.id === ID && p.livrata));
  assert.deepStrictEqual(C.livrari(a.rad), []);
});

test('S206: întâietatea între locul pachetelor, livrări și program: cea mai nouă câștigă; la egalitate, locul, livrarea, programul', () => {
  const a = autor();
  C.livreaza({ pachet: a.dir, organizatie: a.org, de: 'radu' });
  const livrata = path.join(a.org, 'conectori', ID);
  assert.strictEqual(C.sursaDe(ID, a.pachete, a.rad), a.dir, 'egalitate 1.0.0: locul pachetelor');
  // o livrare mai nouă decât ce e publicat pe acest calculator (alt autor a livrat 1.1.0)
  const l = JSON.parse(fs.readFileSync(path.join(livrata, C.LIVRARE), 'utf8'));
  fs.writeFileSync(path.join(livrata, C.LIVRARE), JSON.stringify({ ...l, versiune: '1.1.0' }));
  assert.strictEqual(C.sursaDe(ID, a.pachete, a.rad), livrata);
  // două organizații cu aceeași versiune: prima în ordine alfabetică
  const alta = path.join(a.rad, 'organizatii', 'atelierul-arges');
  locNou(alta, 'Atelierul Argeș', 'organizatie');
  fs.cpSync(livrata, path.join(alta, 'conectori', ID), { recursive: true });
  assert.strictEqual(C.sursaDe(ID, a.pachete, a.rad), path.join(alta, 'conectori', ID));
  assert.deepStrictEqual(C.surse(ID, a.pachete, a.rad).map((s) => s.fel), ['livrare', 'livrare', 'loc']);
  // față de program: o livrare a unui conector care vine cu programul
  const wa = C.citeste(path.join(C.INCLUSI, 'whatsapp'));
  const dirWa = path.join(a.org, 'conectori', 'whatsapp');
  scrie(dirWa, { 'pachet.yaml': `id: whatsapp\nfel: conector\nversiune: ${wa.versiune}\nforma: propriu\nserver: whatsapp\nal: om\n`, [C.LIVRARE]: JSON.stringify({ versiune: wa.versiune }) });
  assert.strictEqual(C.sursaDe('whatsapp', null, a.rad), dirWa, 'egalitate: livrarea înaintea programului');
  fs.writeFileSync(path.join(dirWa, C.LIVRARE), JSON.stringify({ versiune: '0.0.1' }));
  assert.strictEqual(C.sursaDe('whatsapp', null, a.rad), path.join(C.INCLUSI, 'whatsapp'), 'programul, mai nou');
});

test('S207: a doua livrare: `conector.js stare` și pornirea sesiunii spun versiunea mai nouă, cu comanda de adus la zi', () => {
  const a = autor();
  C.livreaza({ pachet: a.dir, organizatie: a.org, de: 'radu' });
  sincronizeaza(a.org, { om: 'radu' });
  const m = membru(a.remote);
  C.instaleaza({ pachet: path.join(m.org, 'conectori', ID), personal: m.personal });
  assert.deepStrictEqual(C.versiuniNoi(m.personal), []);
  publicaVersiunea(a.pachete, '1.1.0', { 'actiuni.yaml': 'citeste-comenzi: [list_orders, get_order]\n# 1.1.0\n' });
  const r = C.livreaza({ pachet: a.dir, organizatie: a.org, de: 'radu' });
  assert.strictEqual(r.dinVersiunea, '1.0.0');
  sincronizeaza(a.org, { om: 'radu' });
  assert.notStrictEqual(sincronizeaza(m.org, { om: 'ioana' }).rezultat, 'oprit');
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(m.org, 'conectori', ID, C.LIVRARE), 'utf8')).versiune, '1.1.0');
  const noi = C.versiuniNoi(m.personal);
  assert.deepStrictEqual(noi.map((x) => [x.id, x.are, x.noua, x.fel]), [[ID, '1.0.0', '1.1.0', 'livrare']]);
  const s = conectorJs(['stare', '--loc', m.personal]);
  assert.strictEqual(s.status, 0, s.stderr);
  assert.match(s.stdout, /versiune mai nouă: 1\.1\.0; ai 1\.0\.0 \(livrată în organizația „Atelierul Dunărea”\)\. Se aduce la zi cu: node ".*conector\.js" instaleaza registru-comenzi/);
  assert.strictEqual(JSON.parse(conectorJs(['stare', '--loc', m.personal, '--json']).stdout).conectori.find((x) => x.id === ID).versiune_noua.noua, '1.1.0');
  const t = C.textVersiuniNoi(noi, '/p');
  assert.match(t, /- Registrul de comenzi: versiune mai nouă, 1\.1\.0; omul are 1\.0\.0 \(livrată în organizația „Atelierul Dunărea”\); se aduce la zi cu `node "\/p\/conector\.js" instaleaza registru-comenzi`/);
  assert.match(t, /Propune-i omului, într-un rând, aducerea la zi/);
  assert.strictEqual(C.textVersiuniNoi([], '/p'), '');
  // pornirea sesiunii în organizație, la membru: rândul, doar cu omul de față
  const porneste = (intrare) => execFileSync('node', [path.join(PROGRAM, 'adaptoare', 'claude', 'hook.js'), 'start'], { input: intrare, stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, FOUNDEROS_FARA_INTERFATA: '1', CLAUDE_PROJECT_DIR: m.org, FOUNDEROS_OM: 'Ioana Stan', FOUNDEROS_CLAUDE_HOME: path.join(m.rad, 'profil-claude'), FOUNDEROS_CLAUDE_CONFIG: path.join(m.rad, 'claude.json') } }).toString();
  assert.match(porneste('{}'), /conectori instalați la omul de față care au o versiune mai nouă:\n- Registrul de comenzi: versiune mai nouă, 1\.1\.0; omul are 1\.0\.0/);
  assert.doesNotMatch(porneste('{"permission_mode":"dontAsk"}'), /versiune mai nouă/, 'pe ceas, fără om de față, nu');
  // adus la zi: anunțul tace
  C.instaleaza({ pachet: path.join(m.org, 'conectori', ID), personal: m.personal });
  assert.deepStrictEqual(C.versiuniNoi(m.personal), []);
});

test('S208: --scoate retrage livrarea și comite doar folderul; ce e instalat la om rămâne', () => {
  const a = autor();
  C.livreaza({ pachet: a.dir, organizatie: a.org, de: 'radu' });
  C.instaleaza({ pachet: path.join(a.org, 'conectori', ID), personal: a.personal });
  const r = pachetJs(['livreaza', ID, '--organizatie', a.org, '--scoate', '--loc', a.pachete]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Livrarea conectorului „registru-comenzi” 1\.0\.0 e retrasă din organizația „Atelierul Dunărea”/);
  assert.ok(!fs.existsSync(path.join(a.org, 'conectori', ID)));
  assert.match(git(a.org, 'log', '-1', '--format=%s'), /livrarea retrasă/);
  assert.ok(git(a.org, 'show', '--name-only', '--format=', 'HEAD').trim().split('\n').every((f) => f.startsWith(`conectori/${ID}/`)));
  assert.ok(fs.existsSync(path.join(a.personal, 'conectori', ID, 'pachet.json')), 'instalat la om: rămâne');
  assert.deepStrictEqual(C.versiuniNoi(a.personal), [], 'nimic nu se plânge');
  assert.match(pachetJs(['livreaza', ID, '--organizatie', a.org, '--scoate', '--loc', a.pachete]).stderr, /nu e livrat conectorul „registru-comenzi”/);
});

test('S209: `al: organizatie`: livrarea e aceeași; „ce lipsește” spune membrului la cine stă cheia, nu să-l instaleze', () => {
  const a = autor({ al: 'organizatie' });
  const r = C.livreaza({ pachet: a.dir, organizatie: a.org, de: 'radu' });
  assert.strictEqual(r.al, 'organizatie');
  assert.ok(!/CHEIE=/.test(fs.readFileSync(path.join(a.org, 'conectori', ID, 'pachet.yaml'), 'utf8')));
  // omul la care stă cheia îl instalează cu --organizatie, din livrare
  C.instaleaza({ pachet: path.join(a.org, 'conectori', ID), personal: a.personal, organizatie: a.org, om: 'radu', azi: '2026-12-13' });
  const conturi = require('../nucleu/yaml').parseaza(fs.readFileSync(path.join(a.org, 'loc.yaml'), 'utf8')).conturi_de_serviciu;
  assert.deepStrictEqual(conturi, [{ conector: ID, la: 'radu', din: '2026-12-13' }]);
  const pachete = C.cunoscute(null).concat(C.citeste(path.join(a.org, 'conectori', ID)));
  const roluri = [{ nume: 'Vânzări', capacitati: ['comenzi'] }];
  const laIoana = C.capacitatiLipsa(roluri, pachete, { mcpServers: {} }, { conturi, om: 'ioana' });
  assert.deepStrictEqual(laIoana, [{ capacitate: 'comenzi', roluri: ['Vânzări'], pachete: [ID], laAltOm: [{ id: ID, la: 'radu' }] }]);
  const t = C.textLipsa(laIoana, '/p');
  assert.match(t, /conectorul registru-comenzi e al organizației, cu cheia la radu \(cont de serviciu\): nu se instalează la omul de față, iar ce îl cere se face la radu/);
  assert.ok(!/pașii sunt în/.test(t), 'nu e trimisă să-l instaleze');
  // la omul cu cheia, neinstalat încă: pașii, ca până acum
  assert.match(C.textLipsa(C.capacitatiLipsa(roluri, pachete, { mcpServers: {} }, { conturi, om: 'radu' }), '/p'), /nu e conectat la omul de față; pașii sunt în/);
  // nedeclarat la nimeni: pașii (cineva îl instalează cu --organizatie)
  assert.match(C.textLipsa(C.capacitatiLipsa(roluri, pachete, { mcpServers: {} }, { conturi: [], om: 'ioana' }), '/p'), /pașii sunt în/);
});
