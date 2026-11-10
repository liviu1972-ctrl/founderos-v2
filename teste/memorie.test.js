'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { radacina, termeni, cauta, fireActive, verificaStare, deLaConsolidare, instaleazaConsolidarea, rolulCunoasterii } = require('../nucleu/memorie');

const RADACINA = path.join(__dirname, '..');

function loc(fisiere) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fos-memorie-'));
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}

const git = (dir, ...a) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', ...a], { cwd: dir, stdio: 'pipe' }).toString();

test('radacina și termeni: rădăcina românească din v1, fără diacritice și cuvinte de legătură', () => {
  assert.deepStrictEqual(['prețurile', 'preturi', 'preț', 'deciziile', 'decizie'].map(radacina), ['pret', 'pret', 'pret', 'deciz', 'deciz']);
  assert.deepStrictEqual(termeni('backup-ul tabelelor'), [['backup'], ['tabel']]);
  assert.deepStrictEqual(termeni('Ce am hotărât despre prețurile de anul viitor?'), [['pret'], ['viitor']]);
  assert.deepStrictEqual(termeni('ce am'), []);
});

test('termeni: aliasurile locului și personajele rolurilor găsesc toate formele', () => {
  const d = loc({
    'cunoastere/aliasuri.yaml': 'aliases:\n  sweetprocess: ["Sweet Process", "baza de proceduri"]\nroluri:\n  airtable: ["Obrien"]\n',
    'roluri/airtable/fisa.md': '---\nid: airtable\npersonaj: "Miles O\'Brien"\n---\n',
    'memorie/decizii/dec-2026-10-16-sweetprocess.md': 'SweetProcess: scrierea în trei trepte.\n',
    'memorie/decizii/dec-2026-10-16-airtable.md': 'Specialistul airtable lucrează la N3.\n',
  });
  assert.deepStrictEqual(cauta(d, 'ce știm despre baza de proceduri?').rezultate.map((r) => r.fisier), ['memorie/decizii/dec-2026-10-16-sweetprocess.md']);
  assert.deepStrictEqual(cauta(d, 'ce face Obrien?').rezultate.map((r) => r.fisier), ['memorie/decizii/dec-2026-10-16-airtable.md']);
});

test('cauta: „preturi” găsește „prețurile”; regula înaintea deciziei, decizia înaintea conversației', () => {
  const d = loc({
    'reguli.md': '# Reguli\n\n- Prețurile se schimbă doar în ianuarie.\n',
    'memorie/decizii/dec-2026-10-02-preturi-2027.md': '# Prețurile pe 2027\n\nCreștem prețurile cu 5% din ianuarie 2027.\n',
    'memorie/decizii/dec-2026-09-01-preturi-vechi.md': '# Prețuri\n\nPrețurile rămân la fel.\n',
    'memorie/conversatii/2026/11/2026-11-10-liviu-preturi.md': 'Om: ce facem cu preturile anul viitor?\n',
    'memorie/decizii/README.md': 'prețurile, explicație\n',
    'cunoastere/clienti.md': 'Clientul X plătește la 30 de zile.\n',
  });
  const { rezultate } = cauta(d, 'Ce am hotărât despre prețurile de anul viitor?');
  assert.deepStrictEqual(rezultate.map((r) => r.fisier), [
    'reguli.md',
    'memorie/decizii/dec-2026-10-02-preturi-2027.md',
    'memorie/decizii/dec-2026-09-01-preturi-vechi.md',
    'memorie/conversatii/2026/11/2026-11-10-liviu-preturi.md',
  ]);
  assert.strictEqual(rezultate[1].data, '2026-10-02');
  assert.strictEqual(rezultate[1].randuri[0].rand, 1);
  assert.deepStrictEqual(cauta(d, 'Ce am hotărât despre vacanța de vară?').rezultate, []);
});

const STARE = `---
consolidat: 2026-11-01
---

# Starea

## Fire active
- **Taskurile cu Mădălina** (lucrarea): aer condiționat, blaturi.
- **Închiderea lunii**: Liviu validează „Recurente”.
- Revizia lui O'Brien la început de noiembrie, apoi lunar

## Decizii în așteptare
- (niciuna)
`;

test('fireActive: cheia îngroșată sau primele cuvinte, doar sub „Fire active”', () => {
  assert.deepStrictEqual(fireActive(STARE), ['Taskurile cu Mădălina', 'Închiderea lunii', "Revizia lui O'Brien la început de"]);
});

test('verificaStare: un fir lipsă e pierdut, dacă nu e nici în jurnal; mărimea, față de limită', () => {
  const nou = '## Fire active\n- **Taskurile cu Madalina**: blaturi.\n';
  const r = verificaStare(STARE, nou);
  assert.deepStrictEqual(r.pierdute, ['Închiderea lunii', "Revizia lui O'Brien la început de"]);
  assert.strictEqual(r.inLimita, true);
  const cuJurnal = verificaStare(STARE, nou, '- **Închiderea lunii**: încheiată.\n- Revizia lui O’Brien la început de noiembrie: făcută.');
  assert.deepStrictEqual(cuJurnal.pierdute, []);
  assert.strictEqual(verificaStare(STARE, 'x'.repeat(3001)).inLimita, false);
});

test('deLaConsolidare: fișierele de memorie schimbate după data din stare, fără fișe și README', () => {
  const d = loc({ 'memorie/stare.md': STARE, 'memorie/jurnal/2026-10-20-vechi.md': 'vechi\n', 'roluri/knowledge/fisa.md': '---\nid: knowledge\n---\n' });
  git(d, 'init', '-q');
  git(d, 'add', '-A');
  execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'vechi'], { cwd: d, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-20T10:00:00', GIT_COMMITTER_DATE: '2026-10-20T10:00:00' } });
  fs.mkdirSync(path.join(d, 'memorie/conversatii/2026/11'), { recursive: true });
  fs.writeFileSync(path.join(d, 'memorie/conversatii/2026/11/2026-11-05-liviu-x.md'), 'nou\n');
  fs.writeFileSync(path.join(d, 'roluri/knowledge/caiet.md'), '- notă nouă\n');
  const r = deLaConsolidare(d);
  assert.strictEqual(r.de, '2026-11-01');
  assert.deepStrictEqual(r.fisiere, ['memorie/conversatii/2026/11/2026-11-05-liviu-x.md', 'roluri/knowledge/caiet.md']);
});

test('instaleazaConsolidarea: procedura la rol și rutina; executantul, după fel', () => {
  const firma = loc({ 'loc.yaml': 'fel: firma\n', 'roluri/knowledge/fisa.md': '---\nid: knowledge\n---\n' });
  assert.strictEqual(rolulCunoasterii(firma, 'firma'), 'knowledge');
  instaleazaConsolidarea(firma, 'knowledge');
  assert.match(fs.readFileSync(path.join(firma, 'rutine/consolidare.md'), 'utf8'), /^rol: knowledge\n[\s\S]*procedura: roluri\/knowledge\/proceduri\/consolidare\.md\nexecuta: firma\n/m);
  assert.ok(fs.existsSync(path.join(firma, 'roluri/knowledge/proceduri/consolidare.md')));
  const personal = loc({ 'loc.yaml': 'fel: personal\nadmin_agenti: liviu\n', 'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\n---\n' });
  assert.strictEqual(rolulCunoasterii(personal, 'personal'), 'personal-asistent');
  instaleazaConsolidarea(personal, 'personal-asistent');
  assert.match(fs.readFileSync(path.join(personal, 'rutine/consolidare.md'), 'utf8'), /^executa: liviu$/m);
  assert.strictEqual(rolulCunoasterii(loc({}), 'firma'), null);
});

test('S8, comanda: verifica pornește de la starea din ultimul commit și se oprește la un fir pierdut', () => {
  const d = loc({ 'memorie/stare.md': STARE });
  git(d, 'init', '-q');
  git(d, 'add', '-A');
  git(d, 'commit', '-q', '-m', 'stare');
  fs.writeFileSync(path.join(d, 'memorie/stare.md'), '---\nconsolidat: 2026-11-10\n---\n\n## Fire active\n- **Taskurile cu Mădălina**: blaturi.\n- **Închiderea lunii**: Recurente.\n');
  const cmd = (...a) => { try { return { cod: 0, out: execFileSync('node', [path.join(RADACINA, 'consolidare.js'), ...a, '--loc', d], { stdio: 'pipe' }).toString() }; } catch (e) { return { cod: e.status, out: e.stdout.toString() }; } };
  let r = cmd('verifica');
  assert.strictEqual(r.cod, 2);
  assert.deepStrictEqual(JSON.parse(r.out).pierdute, ["Revizia lui O'Brien la început de"]);
  fs.mkdirSync(path.join(d, 'memorie/jurnal'), { recursive: true });
  fs.writeFileSync(path.join(d, 'memorie/jurnal/2026-11-10-consolidare.md'), "- Revizia lui O'Brien la început de noiembrie: făcută pe 3 nov.\n");
  r = cmd('verifica');
  assert.strictEqual(r.cod, 0);
  assert.strictEqual(JSON.parse(r.out).consolidat, '2026-11-10');
  // o legătură ruptă în ce a scris consolidarea o oprește
  fs.appendFileSync(path.join(d, 'memorie/jurnal/2026-11-10-consolidare.md'), '- [lucrarea](../../proiecte/general/lucrari/nu-exista.md)\n');
  r = cmd('verifica');
  assert.strictEqual(r.cod, 2);
  assert.deepStrictEqual(JSON.parse(r.out).legaturiRupte, ['memorie/jurnal/2026-11-10-consolidare.md → ../../proiecte/general/lucrari/nu-exista.md']);
});
