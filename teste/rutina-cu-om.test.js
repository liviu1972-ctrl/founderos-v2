'use strict';
// Rutina care începe cu pasul unui om (hotărârea lui Liviu, 10 dec., „Da, construiește varianta b”; §7, §8, §17 S188,
// §19 134): la scadență, ceasul locului deschide cazul și îi dă taskul primei activități titularului rolului ei, fără
// model; pașii agentului de după îi ia ceasul, ca la orice caz. Organizația inventată „Atelierul Nord”: Ilinca Marin e
// administratorul agenților, Ana Pop e la financiar. Rutina „Închiderea lunii”, pe 1 ale lunii la 9:00: Ana verifică
// facturile (pasul ei), agentul financiar face situația lunii (autonom), Ilinca aprobă (pasul ei).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
process.env.FOUNDEROS_CLAUDE_HOME = temp('fos-rutina-om-claude-');
process.env.FOUNDEROS_OM = 'ilinca';
Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' });
const R = require('../nucleu/ceas');
const cazuri = require('../nucleu/cazuri');
const taskuri = require('../nucleu/taskuri');

const CLOUD = { FOUNDEROS_CALCULATOR: 'cloud' };
const DESKTOP = { FOUNDEROS_CALCULATOR: 'desktop' };
// Marți, 1 dec. 2026, 9:20: scadența de la 9:00 a rutinei
const ACUM = new Date(2026, 11, 1, 9, 20);
const PESTE = (min) => new Date(ACUM.getTime() + min * 60000);
const IERI = new Date(2026, 10, 1).toISOString();
const ANA = { de: 'om:ana' };

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const activitate = (id, titlu, rol, fel, unelte = []) => `---\nid: ${id}\ntitlu: "${titlu}"\nrol: ${rol}\nfel_de_lucru: ${fel}\n${unelte.length ? `unelte_permise: [${unelte.join(', ')}]\n` : ''}---\n\n## Pași\n\n- Fă pasul.\n`;
const LUNAR = '  fel: timp\n  cadenta: lunar\n  ziua: 1\n  ore: 9-10\n';
const proces = (id, titlu, activitati, { stare = 'activ', declansator = LUNAR } = {}) => `---\nid: ${id}\ntitlu: "${titlu}"\nstare: ${stare}\ncreat_la: ${IERI}\ndeclansator:\n${declansator}gazda: organizatie\nactivitati: [${activitati.join(', ')}]\n---\n`;
const MEMBRI = 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n  - id: ana\n    nume: Ana Pop\n    nivel: standard\n';
const PERSONAL = 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n';

function atelier({ cloud = null, stare = 'activ', declansator = LUNAR } = {}) {
  const r = temp('fos-rutina-om-');
  const loc = path.join(r, 'organizatii', 'atelier-nord');
  scrie(loc, {
    'loc.yaml': `id: atelier-nord\nnume: "Atelierul Nord"\nfel: organizatie\nadmin_agenti: ilinca\n${cloud ? `ceas_in_cloud: ${cloud}\n` : ''}`,
    'membri.yaml': MEMBRI,
    'roluri/financiar/fisa.md': '---\nid: financiar\nfunctie: "Financiar"\ntitular: ana\n---\n',
    'roluri/administrare/fisa.md': '---\nid: administrare\nfunctie: "Administrare"\ntitular: ilinca\n---\n',
    'operational/procese/inchiderea-lunii/proces.md': proces('inchiderea-lunii', 'Închiderea lunii', ['verificare-facturi', 'situatia-lunii', 'aprobare'], { stare, declansator }),
    'operational/procese/inchiderea-lunii/activitati/verificare-facturi.md': activitate('verificare-facturi', 'Verificarea facturilor lunii', 'financiar', 'manual'),
    'operational/procese/inchiderea-lunii/activitati/situatia-lunii.md': activitate('situatia-lunii', 'Situația lunii', 'financiar', 'autonom', ['citire-fisiere', 'scriere-fisiere']),
    'operational/procese/inchiderea-lunii/activitati/aprobare.md': activitate('aprobare', 'Aprobarea situației', 'administrare', 'manual'),
  });
  git(loc, 'init', '-q', '-b', 'main');
  const personal = path.join(r, 'personal');
  scrie(personal, { 'loc.yaml': 'id: personal\nfel: personal\ncalculator_ceas: desktop\n', 'membri.yaml': PERSONAL });
  git(personal, 'init', '-q', '-b', 'main');
  return { r, loc, personal };
}
const CAZ = 'inchiderea-lunii-2026-12-01';
const randurile = (loc) => R.randuri(loc).filter((x) => x.id === 'inchiderea-lunii');

test('S188: pe calculatorul Ilincăi, la 9:00 pe 1, ceasul deschide cazul și Ana are taskul primului pas; niciun asistent', () => {
  const { loc, personal } = atelier();
  // verificarea nu mai cere o primă activitate autonomă la o rutină pe timp
  assert.ok(!R.verifica(loc).some((m) => /autonom/.test(m)), R.verifica(loc).join('\n'));
  const b = R.scadente(personal, { acum: ACUM, env: DESKTOP });
  assert.deepStrictEqual(b.rulari, [], 'nimic pentru un asistent: bătaia rămâne goală');
  assert.strictEqual(b.deschise.length, 1);
  assert.strictEqual(b.deschise[0].ref, 'atelier-nord/inchiderea-lunii');
  assert.strictEqual(b.deschise[0].rezumat, 'Am deschis cazul; primul pas e la Ana Pop.');
  assert.match(b.motiv, /^atelier-nord\/inchiderea-lunii: Am deschis cazul; primul pas e la Ana Pop\. Pentru asistenți, /);
  const C = cazuri.gaseste(loc, CAZ);
  assert.strictEqual(C.stare, 'deschis');
  assert.strictEqual(C.declansator, 'timp');
  const T = taskuri.gaseste(loc, b.deschise[0].task);
  assert.strictEqual(T.activitate, 'verificare-facturi');
  assert.strictEqual(T.responsabil, 'om:ana', 'titularul rolului, ca la orice pas al unui om');
  assert.ok(['de_facut', 'in_lucru'].includes(T.stare));
  // rândul rulării: o stare existentă, cu rezumatul pentru placă și „Rutinele mele”; nimic în lacăt, niciun cost
  const rd = randurile(loc);
  assert.strictEqual(rd.length, 1);
  assert.strictEqual(rd[0].rezultat, 'reusita');
  assert.strictEqual(rd[0].rezumat, 'Am deschis cazul; primul pas e la Ana Pop.');
  assert.strictEqual(rd[0].cost, null);
  assert.ok(rd[0].task.endsWith(taskuri.caleTask(T.id)));
  assert.strictEqual(R.lacat(loc), null);
  // cazul, taskul și rândul sunt salvate, doar ele
  assert.strictEqual(git(loc, 'status', '--porcelain', '--', 'operational/cazuri', 'taskuri', 'memorie/rulari'), '');
  assert.match(git(loc, 'log', '-1', '--format=%s'), /^Rularea ceasului: atelier-nord\/inchiderea-lunii, cazul inchiderea-lunii-2026-12-01 deschis$/);
  // pornirea de mână a rutinei nu pornește niciun agent
  assert.throws(() => R.incepe(loc, 'inchiderea-lunii', { acum: ACUM, program: PROGRAM, env: DESKTOP }), /începe cu pasul unui om/);
  // starea rutinei: a rulat, pe ceasul organizației
  const st = R.stari(loc, { acum: PESTE(5) }).find((x) => x.id === 'inchiderea-lunii');
  assert.strictEqual(st.om, 'ilinca');
  assert.strictEqual(st.ultima.rezultat, 'reusita');
});

test('S188: a doua bătaie din aceeași zi nu mai deschide un caz; după ce Ana își încheie pasul, ceasul ia pasul asistentului', () => {
  const { loc, personal } = atelier();
  const b1 = R.scadente(personal, { acum: ACUM, env: DESKTOP });
  const b2 = R.scadente(personal, { acum: PESTE(20), env: DESKTOP });
  assert.deepStrictEqual(b2.deschise, []);
  assert.deepStrictEqual(b2.rulari, []);
  assert.strictEqual(cazuri.toate(loc).length, 1);
  assert.strictEqual(randurile(loc).length, 1);
  // Ana își încheie pasul (din aplicație, ca orice task): ștafeta cazului dă taskul activității următoare agentului
  const T1 = taskuri.gaseste(loc, b1.deschise[0].task);
  const I = taskuri.incheie(loc, T1.id, { versiune: T1.versiune, rezultat: 'reusita', explicatie: 'facturile lunii sunt în regulă' }, ANA);
  const { urmator } = cazuri.dupaInchidere(loc, I, {}, ANA);
  assert.strictEqual(urmator.responsabil, 'rol:financiar');
  const b3 = R.scadente(personal, { acum: PESTE(30), env: DESKTOP });
  assert.deepStrictEqual(b3.rulari.map((x) => x.ref), [`atelier-nord/inchiderea-lunii#${urmator.id}`]);
  assert.strictEqual(b3.rulari[0].stafeta, true);
  assert.deepStrictEqual(b3.deschise, []);
});

test('S188: cu ceasul organizației în cloud, cloudul deschide cazul, calculatorul nu; calculatorul Anei nu ia nimic', () => {
  const { loc, personal } = atelier({ cloud: 'da' });
  const pc = R.scadente(personal, { acum: ACUM, env: DESKTOP });
  assert.deepStrictEqual(pc.deschise, []);
  assert.strictEqual((pc.amanate.find((y) => y.ref === 'atelier-nord/inchiderea-lunii') || {}).motiv, 'rulează în cloud');
  assert.strictEqual(cazuri.toate(loc).length, 0);
  // calculatorul Anei: nu e ceasul organizației
  fs.writeFileSync(path.join(personal, 'membri.yaml'), 'membri:\n  - id: ana\n    nume: Ana Pop\n    nivel: admin\n');
  process.env.FOUNDEROS_OM = 'ana';
  try {
    const an = R.scadente(personal, { acum: ACUM, env: DESKTOP });
    assert.deepStrictEqual(an.deschise, []);
    assert.ok(!an.amanate.some((y) => y.ref === 'atelier-nord/inchiderea-lunii'));
  } finally { process.env.FOUNDEROS_OM = 'ilinca'; fs.writeFileSync(path.join(personal, 'membri.yaml'), PERSONAL); }
  assert.strictEqual(cazuri.toate(loc).length, 0);
  const cl = R.scadente(loc, { acum: ACUM, env: CLOUD });
  assert.deepStrictEqual(cl.rulari, []);
  assert.strictEqual(cl.deschise.length, 1);
  assert.strictEqual(cl.deschise[0].rezumat, 'Am deschis cazul; primul pas e la Ana Pop.');
  assert.strictEqual(taskuri.gaseste(loc, cl.deschise[0].task).responsabil, 'om:ana');
  // a doua bătaie a cloudului, și apoi calculatorul: niciun caz în plus
  assert.deepStrictEqual(R.scadente(loc, { acum: PESTE(20), env: CLOUD }).deschise, []);
  assert.deepStrictEqual(R.scadente(personal, { acum: PESTE(20), env: DESKTOP }).deschise, []);
  assert.strictEqual(cazuri.toate(loc).length, 1);
});

test('„în probă” nu pornește; pe email, prima activitate a unui om nu face o rutină', () => {
  const { loc, personal } = atelier({ stare: 'proba' });
  const b = R.scadente(personal, { acum: ACUM, env: DESKTOP });
  assert.deepStrictEqual(b.proba.map((x) => x.ref), ['atelier-nord/inchiderea-lunii']);
  assert.deepStrictEqual(b.deschise, []);
  assert.strictEqual(cazuri.toate(loc).length, 0);
  const e = atelier({ declansator: '  fel: email\n  de_la: "facturi@exemplu.test"\n  verifica_la: 4h\n' });
  assert.ok(R.verifica(e.loc).some((m) => /pe email, prima activitate \(„verificare-facturi”\) trebuie să fie autonomă/.test(m)));
  const be = R.scadente(e.personal, { acum: ACUM, env: DESKTOP });
  assert.deepStrictEqual([be.rulari, be.deschise], [[], []]);
  assert.strictEqual(cazuri.toate(e.loc).length, 0);
});

test('cazul lunii trecute încă deschis: scadența nouă își deschide cazul ei (cazurile se adună, ca la orice caz deschis de om)', () => {
  const { loc, personal } = atelier();
  R.scadente(personal, { acum: ACUM, env: DESKTOP });
  const ian = new Date(2027, 0, 1, 9, 20);
  const b = R.scadente(personal, { acum: ian, env: DESKTOP });
  assert.strictEqual(b.deschise.length, 1);
  assert.deepStrictEqual(cazuri.toate(loc).filter((C) => C.stare === 'deschis').map((C) => C.id).sort(), [CAZ, 'inchiderea-lunii-2027-01-01']);
});

test('locul personal: rutina omului care începe cu pasul lui îi pune taskul lui', () => {
  const r = temp('fos-rutina-om-personal-');
  const personal = path.join(r, 'personal');
  scrie(personal, {
    'loc.yaml': 'id: personal\nfel: personal\ncalculator_ceas: desktop\n',
    'membri.yaml': PERSONAL,
    'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\nfunctie: "Asistent personal"\ntitular: ilinca\n---\n',
    'operational/procese/plata-facturilor/proces.md': proces('plata-facturilor', 'Plata facturilor', ['strange-facturile', 'lista-platilor']).replace('gazda: organizatie\n', ''),
    'operational/procese/plata-facturilor/activitati/strange-facturile.md': activitate('strange-facturile', 'Strânge facturile', 'personal-asistent', 'asistat'),
    'operational/procese/plata-facturilor/activitati/lista-platilor.md': activitate('lista-platilor', 'Lista plăților', 'personal-asistent', 'autonom', ['citire-fisiere']),
  });
  git(personal, 'init', '-q', '-b', 'main');
  const b = R.scadente(personal, { acum: ACUM, env: DESKTOP });
  assert.deepStrictEqual(b.rulari, []);
  assert.strictEqual(b.deschise.length, 1);
  assert.strictEqual(b.deschise[0].rezumat, 'Am deschis cazul; primul pas e la Ilinca Marin.');
  assert.strictEqual(taskuri.gaseste(personal, b.deschise[0].task).responsabil, 'om:ilinca');
});

test('o bătaie doar cu rutine care încep cu un om: frâna o oprește înainte de model (0 tokeni), după ce a deschis cazul', () => {
  // frâna citește ora adevărată: o rutină zilnică, oricând, făcută acum zece zile, are mereu un loc trecut
  const { loc, personal } = atelier({ declansator: '  fel: timp\n  cadenta: zilnic\n  fereastra: oricand\n' });
  const p = path.join(loc, 'operational/procese/inchiderea-lunii/proces.md');
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(IERI, new Date(Date.now() - 10 * 24 * 3600000).toISOString()));
  const iesire = execFileSync(process.execPath, [path.join(PROGRAM, 'adaptoare', 'claude', 'frana.js')], {
    input: JSON.stringify({ prompt: 'Ești ceasul founderOS.\nPașii…', session_id: 's1', cwd: personal }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: personal, FOUNDEROS_CALCULATOR: 'desktop' },
  }).toString();
  const r = JSON.parse(iesire);
  assert.strictEqual(r.decision, 'block');
  assert.match(r.reason, /^Nimic de rulat: atelier-nord\/inchiderea-lunii: Am deschis cazul; primul pas e la Ana Pop\. Pentru asistenți, .*0 tokeni/);
  assert.strictEqual(cazuri.toate(loc).length, 1);
  assert.strictEqual(taskuri.gaseste(loc, cazuri.toate(loc)[0].taskuri[0]).responsabil, 'om:ana');
});
