'use strict';
// Verificarea lunară de securitate (§11) și uneltele gazdei (§8): secretele din repo, cu cheia-capcană care nu apare
// în ieșire (din v1, `tests/sweetprocess.test.js`); regulile „allow” din setările de utilizator, spuse cu ce ar lăsa să
// treacă într-o rulare autonomă; uneltele din `unelte_permise` pe care gazda nu le are, și în `model.js verifica`;
// procesul „securitate” deschis de ceas, cu taskul la administrator. Raportează, nu oprește. Scenariul S38 (§17).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RADACINA = path.join(__dirname, '..');
process.env.FOUNDEROS_OM = 'liviu';
process.env.FOUNDEROS_CALCULATOR = 'desktop';
Object.assign(process.env, { GIT_AUTHOR_NAME: 'Liviu', GIT_AUTHOR_EMAIL: 'l@example.com', GIT_COMMITTER_NAME: 'Liviu', GIT_COMMITTER_EMAIL: 'l@example.com' });
const S = require('../nucleu/securitate');
const G = require('../nucleu/gazda');
const R = require('../nucleu/raport');
const ceas = require('../nucleu/ceas');
const T = require('../nucleu/taskuri');
const { ALE_PROGRAMULUI } = require('../adaptoare/claude/actiuni');
const cmd = require('../securitate.js');
const modelCmd = require('../model.js');

const CAPCANA = 'capcana-zefir-q8w2m5x7';

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}
const git = (loc, ...a) => execFileSync('git', a, { cwd: loc, encoding: 'utf8' });

// Organizația cu un proces autonom care cere „citeste-comenzi” (conectorul propriu „registru”, instalat la om) și
// setările de utilizator și configurația aplicației într-un folder de probă.
function organizatia({ allow = [], conectat = false } = {}) {
  const r = temp('fos-securitate-');
  const personal = path.join(r, 'personal');
  const loc = path.join(r, 'organizatii', 'zefir');
  scrie(personal, {
    'loc.yaml': 'id: personal\nfel: personal\ncalculator_ceas: desktop\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n',
    '.env': `REGISTRU_CHEIE=${CAPCANA}\nSCURTA=abc\n`,
    'conectori/registru/pachet.yaml': 'id: registru\nfel: conector\nforma: propriu\nserver: registru\ncapacitati: [comenzi]\nchei: [REGISTRU_CHEIE]\n',
    'conectori/registru/actiuni.yaml': 'citeste-comenzi: [list_orders]\n',
  });
  scrie(loc, {
    'loc.yaml': 'id: zefir\nnume: "Zefir"\nfel: organizatie\nadmin_agenti: liviu\nconturi_de_serviciu:\n  - { conector: registru, la: liviu, din: 2026-11-12 }\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nivel: admin\n  - id: ioana\n    nivel: standard\n',
    'operational/macroprocese/administrativ-legal.md': '---\nid: administrativ-legal\ntitlu: "Administrativ și legal"\n---\n',
    'roluri/livrari/fisa.md': '---\nid: livrari\ntitular: ioana\n---\n',
    'operational/procese/urmarire/proces.md': '---\nid: urmarire\ntitlu: "Urmărirea"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  fereastra: oricand\ngazda: organizatie\nactivitati: [verificare]\n---\n',
    'operational/procese/urmarire/activitati/verificare.md': '---\nid: verificare\ntitlu: "Verificarea"\nrol: livrari\nfel_de_lucru: autonom\nunelte_permise: [citeste-comenzi, citire-fisiere]\n---\n',
  });
  for (const d of [personal, loc]) git(d, 'init', '-q');
  const setari = path.join(r, 'settings.json');
  fs.writeFileSync(setari, JSON.stringify({ permissions: { allow } }));
  const config = path.join(r, 'claude.json');
  fs.writeFileSync(config, JSON.stringify(conectat ? { mcpServers: { registru: { command: 'node' } } } : {}));
  process.env.FOUNDEROS_SETARI_UTILIZATOR = setari;
  process.env.FOUNDEROS_CLAUDE_CONFIG = config;
  return { r, personal, loc };
}

const verifica = (loc, luna = '2026-11') => S.verifica(loc, { luna, om: 'liviu', programul: ALE_PROGRAMULUI, program: RADACINA });

test('secretele: valoarea unei chei din .env personal, tiparele și fișierul .env, spuse doar cu numele', () => {
  const { loc } = organizatia();
  scrie(loc, {
    'cunoastere/note.md': `Cheia registrului e ${CAPCANA}, de pus în altă parte.\nScurt: abc\n`,
    'cunoastere/api.md': `token: sk-ant-api03-${'x'.repeat(30)}\n`,
    'config/.env': 'X=1\n',
    'config/.env.example': 'X=\n',
    'imagine.png': Buffer.from([0, 1, 2, ...Buffer.from(CAPCANA)]),
  });
  fs.writeFileSync(path.join(loc, '.gitignore'), 'ignorat.md\n');
  scrie(loc, { 'ignorat.md': CAPCANA });
  const v = verifica(loc);
  const ce = v.secrete.gasite.map((x) => `${x.fisier}:${x.rand}:${x.ce}`).sort();
  assert.deepStrictEqual(ce, [
    'config/.env:null:fișier .env în repo',
    'cunoastere/api.md:1:cheie Anthropic',
    'cunoastere/note.md:1:valoarea cheii REGISTRU_CHEIE din .env personal',
  ]);
  const toate = [S.text(v, 'Zefir'), cmd.main(['verifica', '--luna', '2026-11', '--loc', loc]), cmd.main(['verifica', '--json', '--luna', '2026-11', '--loc', loc]), S.rezumat(v)].join('\n');
  assert.ok(!toate.includes(CAPCANA), 'cheia-capcană nu apare în ieșire');
  assert.ok(!toate.includes('sk-ant-api03'), 'nici potrivirea unui tipar');
  assert.match(S.rezumat(v), /^2026-11: 4 găsiri \(secrete, unelte\); 1 procese automate/);
});

test('allow: regulile din setările de utilizator, cu ce ar lăsa să treacă într-o rulare autonomă', () => {
  const { loc } = organizatia({ allow: ['Bash', 'Bash(git push:*)', 'mcp__claude_ai_Gmail__send_message', 'mcp__registru__list_orders', 'mcp__registru', 'Write', 'WebFetch'], conectat: true });
  scrie(loc, { '.claude/settings.json': JSON.stringify({ permissions: { allow: [`Bash(node "${RADACINA.replace(/\\/g, '/')}/model.js":*)`, 'Edit(reguli.md)'] } }) });
  const v = verifica(loc);
  assert.deepStrictEqual(v.allow.map((x) => [x.unde, x.regula, x.lasa]), [
    ['setările de utilizator', 'Bash', 'orice comandă de shell, în orice rulare: și ce ar scoate cheile sau ar trimite în afară'],
    ['setările de utilizator', 'Bash(git push:*)', 'comanda de shell „git push”, în orice rulare'],
    ['setările de utilizator', 'mcp__claude_ai_Gmail__send_message', 'unealta „send_message”, care după nume face trimitere'],
    ['setările de utilizator', 'mcp__registru__list_orders', 'unealta „list_orders” (citire)'],
    ['setările de utilizator', 'mcp__registru', 'toate uneltele serverului „registru”, și cele care trimit sau șterg'],
    ['setările de utilizator', 'Write', 'scrierea oricărui fișier, și în model'],
    ['setările de utilizator', 'WebFetch', 'ieșirea pe internet'],
    ['.claude/settings.json al locului', 'Edit(reguli.md)', 'scrierea în reguli.md'],
  ]);
  assert.strictEqual(S.gasiri(v).filter((g) => g.fel === 'allow').length, 8);
  // fără reguli: o rulare autonomă are doar uneltele activității
  organizatia();
  const gol = verifica(loc);
  assert.deepStrictEqual(gol.allow.filter((x) => x.unde === 'setările de utilizator'), []);
});

test('uneltele gazdei: ce acțiune din unelte_permise nu are calculatorul gazdei, și în model.js verifica', () => {
  const { loc } = organizatia();
  const lipsa = G.unelteLipsa(loc, { om: 'liviu', program: ALE_PROGRAMULUI });
  assert.deepStrictEqual(lipsa.map((x) => [x.proces, x.actiune, x.pachete]), [['urmarire', 'citeste-comenzi', ['registru']]]);
  // alt om nu e gazda: nu i se spune nimic
  assert.deepStrictEqual(G.unelteLipsa(loc, { om: 'ioana', program: ALE_PROGRAMULUI }), []);
  const r = modelCmd.main(['verifica', '--loc', loc]);
  assert.strictEqual(r.cod, 1);
  assert.match(r.text, /verificare\.md: gazda „liviu” \(acest calculator\) nu are „citeste-comenzi” din unelte_permise: registru nu e conectat aici/);
  // o acțiune pe care n-o are nicio hartă
  fs.writeFileSync(path.join(loc, 'operational/procese/urmarire/activitati/verificare.md'), '---\nid: verificare\ntitlu: "Verificarea"\nrol: livrari\nfel_de_lucru: autonom\nunelte_permise: [citeste-crm]\n---\n');
  assert.match(G.text(G.unelteLipsa(loc, { om: 'liviu', program: ALE_PROGRAMULUI })[0]), /nicio hartă de conector nu o are/);
  // conectat: nimic de spus
  organizatia({ conectat: true });
  fs.writeFileSync(path.join(loc, 'operational/procese/urmarire/activitati/verificare.md'), '---\nid: verificare\ntitlu: "Verificarea"\nrol: livrari\nfel_de_lucru: autonom\nunelte_permise: [citeste-comenzi, raport-lunar]\n---\n');
  assert.deepStrictEqual(G.unelteLipsa(loc, { om: 'liviu', program: ALE_PROGRAMULUI }), []);
});

test('S38: procesul „securitate”, deschis de ceas: verificarea în folderul cazului, taskul la administrator, nimic oprit', () => {
  const { loc } = organizatia({ allow: ['Bash'], conectat: true });
  R.instaleazaProcesul(loc, 'securitate', 'livrari');
  assert.deepStrictEqual(require('../nucleu/model').verifica(loc), []);
  git(loc, 'add', '-A');
  git(loc, 'commit', '-q', '-m', 'Rularea ceasului: zefir/urmarire, reusita');
  const acum = new Date('2026-12-21T10:00:00');
  const l = ceas.incepe(loc, 'securitate', { acum, program: RADACINA, oricum: true });
  const iesire = cmd.main(['verifica', '--caz', l.caz, '--loc', loc]);
  assert.ok(iesire.startsWith(`${R.lunaCazului(l.caz)}: `));
  assert.match(iesire, /găsiri \(allow/);
  assert.ok(iesire.endsWith(`Verificarea: operational/cazuri/2026/${l.caz}/securitate.md\n`));
  const text = fs.readFileSync(path.join(loc, 'operational/cazuri/2026', l.caz, 'securitate.md'), 'utf8');
  assert.match(text, /^# Verificarea de securitate, Zefir/);
  assert.match(text, /Conturi de serviciu declarate: registru la liviu din 2026-11-12/);
  assert.match(text, /- urmarire · activ · timp · gazda liviu · rolul livrari/);
  ceas.incheie(loc, 'securitate', { rezultat: 'reusita', rezumat: iesire.trim(), acum });
  const urm = T.toate(loc).find((x) => x.caz === l.caz && x.activitate === 'citeste-verificarea');
  assert.strictEqual(urm.responsabil, 'om:liviu');
});

test('model schimbat de o rulare autonomă: găsire, nu oprire', () => {
  const { loc } = organizatia();
  git(loc, 'add', '-A');
  execFileSync('git', ['commit', '-q', '-m', 'Rularea ceasului: zefir/urmarire, reusita'], { cwd: loc, env: { ...process.env, GIT_AUTHOR_DATE: '2026-11-05T10:00:00', GIT_COMMITTER_DATE: '2026-11-05T10:00:00' } });
  const g = S.gasiri(verifica(loc));
  assert.ok(g.some((x) => x.fel === 'model' && /ceasul \(urmarire\)/.test(x.text)));
});
