'use strict';
// S1 (§17), partea care se poate testa fără aplicație: un loc gol se creează cu o comandă,
// iar un rol pus în roluri/ devine agent al locului. Proba pe viu se face cu omul, în aplicație.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { genereaza } = require('../adaptoare/claude/genereaza');
const { parseaza } = require('../nucleu/yaml');

const PROGRAM = path.resolve(__dirname, '..');

function locDeProba() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-s1-'));
  const loc = path.join(dir, 'jocos');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), loc, '--nume', 'JocOS', '--fel', 'firma', '--om', 'liviu', '--nume-om', 'Liviu'],
    { stdio: 'pipe', env: { ...process.env, GIT_AUTHOR_NAME: 'Proba', GIT_AUTHOR_EMAIL: 'proba@example.com', GIT_COMMITTER_NAME: 'Proba', GIT_COMMITTER_EMAIL: 'proba@example.com' } });
  return loc;
}

test('S1: loc-nou face structura din §6, cu repo și adaptor', () => {
  const loc = locDeProba();
  for (const f of ['AGENTS.md', 'CLAUDE.md', 'loc.yaml', 'reguli.md', 'membri.yaml', 'memorie/stare.md',
    '.gitignore', '.gitattributes', '.claude/settings.json', 'roluri', 'rutine', 'proiecte', 'cunoastere',
    'memorie/jurnal', 'memorie/decizii', 'memorie/conversatii']) {
    assert.ok(fs.existsSync(path.join(loc, f)), `lipsește ${f}`);
  }
  assert.match(fs.readFileSync(path.join(loc, 'CLAUDE.md'), 'utf8'), /^@AGENTS\.md\n\n@reguli\.md\n\n@roluri\/harta\.md\n\n@memorie\/stare\.md\n\n## Rolurile, în Claude\n/);
  assert.match(fs.readFileSync(path.join(loc, 'roluri', 'harta.md'), 'utf8'), /^# Rolurile locului „JocOS”\n[\s\S]*Locul nu are încă roluri\.\n$/);
  assert.match(fs.readFileSync(path.join(loc, 'AGENTS.md'), 'utf8'), /pe primul rând al răspunsului[^]*„De asta se ocupă O'Brien, de la Airtable.”/);
  const date = parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'));
  assert.deepStrictEqual(date, { id: 'jocos', nume: 'JocOS', fel: 'firma', limba: 'ro', admin_agenti: 'liviu', faza: 1 });
  assert.doesNotMatch(fs.readFileSync(path.join(loc, 'AGENTS.md'), 'utf8'), /\{\{/);
  assert.match(execFileSync('git', ['log', '--oneline'], { cwd: loc }).toString(), /JocOS/);
});

test('S1: un rol din roluri/ devine agent; rolul șters dispare', () => {
  const loc = locDeProba();
  fs.mkdirSync(path.join(loc, 'roluri', 'design'));
  fs.writeFileSync(path.join(loc, 'roluri', 'design', 'fisa.md'), '---\nid: design\npersonaj: "Tom"\nvoce: "scurt, vizual, cu exemple"\nfunctie: "Design vizual"\n---\n# Tom\n');
  genereaza(loc);
  const agent = fs.readFileSync(path.join(loc, '.claude', 'agents', 'design.md'), 'utf8');
  assert.match(agent, /^---\nname: design\ndescription: Rolul „Tom” \(Design vizual\) al locului JocOS\. Folosește-l doar ca să-i dai rolului o bucată de muncă delegată/);
  assert.match(agent, /roluri\/design\/fisa\.md/);
  assert.match(agent, /Vocea ta: scurt, vizual, cu exemple\./);

  fs.rmSync(path.join(loc, 'roluri', 'design'), { recursive: true });
  fs.writeFileSync(path.join(loc, '.claude', 'agents', 'scris-de-mana.md'), '---\nname: scris-de-mana\n---\n');
  genereaza(loc);
  assert.ok(!fs.existsSync(path.join(loc, '.claude', 'agents', 'design.md')));
  assert.ok(fs.existsSync(path.join(loc, '.claude', 'agents', 'scris-de-mana.md')), 'un agent scris de mână nu se șterge');
});

test('harta rolurilor se face din fișe: personajul, funcția și de ce se ocupă', () => {
  const loc = locDeProba();
  const fisa = (id, cap) => { fs.mkdirSync(path.join(loc, 'roluri', id)); fs.writeFileSync(path.join(loc, 'roluri', id, 'fisa.md'), `---\nid: ${id}\n${cap}\n---\n# ${id}\n`); };
  fisa('ssm', 'personaj: "SSM"\nfunctie: "Securitate și sănătate în muncă"\nse_ocupa_de: "instruirile, fișele de aptitudini"');
  fisa('design', 'personaj: "Tom"\nfunctie: "Design vizual"');
  genereaza(loc);
  const harta = () => fs.readFileSync(path.join(loc, 'roluri', 'harta.md'), 'utf8');
  assert.match(harta(), /\n- \*\*Tom\*\*, Design vizual \(`roluri\/design\/`\)\n- \*\*SSM\*\*, Securitate și sănătate în muncă \(`roluri\/ssm\/`\): instruirile, fișele de aptitudini\n$/);
  assert.ok(!harta().includes(loc) && !harta().includes(loc.replace(/\\/g, '/')), 'nicio cale a calculatorului');

  fs.rmSync(path.join(loc, 'roluri', 'design'), { recursive: true });
  genereaza(loc);
  assert.doesNotMatch(harta(), /Tom/, 'harta e la zi la fiecare pornire');
});

test('regulile de lucru din AGENTS.md se aduc la zi; restul fișierului rămâne al locului', () => {
  const loc = locDeProba();
  const p = path.join(loc, 'AGENTS.md');
  const reguli = /## Cum se lucrează aici\n[\s\S]*$/.exec(fs.readFileSync(p, 'utf8'))[0];
  // un loc făcut înaintea hotărârii: regula veche, plus ce a adăugat locul
  fs.writeFileSync(p, '# Yobi\n\nRândul locului.\n\n## Ce e unde\n\n- al locului\n\n## Cum se lucrează aici\n\n- Când omul cheamă un rol pe nume, lucrezi ca acel rol.\n\n## Altceva al locului\n\n- rămâne\n');
  genereaza(loc);
  assert.strictEqual(fs.readFileSync(p, 'utf8'), `# Yobi\n\nRândul locului.\n\n## Ce e unde\n\n- al locului\n\n${reguli.trimEnd()}\n\n## Altceva al locului\n\n- rămâne\n`);
  genereaza(loc);
  assert.doesNotMatch(fs.readFileSync(p, 'utf8'), /lucrezi ca acel rol/);

  fs.writeFileSync(p, '# Fără secțiune\n');
  genereaza(loc);
  assert.strictEqual(fs.readFileSync(p, 'utf8'), `# Fără secțiune\n\n${reguli.trimEnd()}\n`);
});

test('loc-nou refuză un folder care nu e gol', () => {
  const loc = locDeProba();
  assert.throws(() => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), loc, '--nume', 'X', '--om', 'liviu'], { stdio: 'pipe' }));
});

test('loc-nou refuză un loc făcut în alt loc; ghilimelele drepte din nume nu strică loc.yaml', () => {
  const loc = locDeProba();
  const nou = (cale, nume) => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), cale, '--nume', nume, '--om', 'liviu'], { stdio: 'pipe' });
  assert.throws(() => nou(path.join(loc, 'proiecte', 'altul'), 'Altul'), /interiorul altui loc/);
  const alt = path.join(path.dirname(loc), `ghilimele-${process.pid}`);
  nou(alt, 'Firma "Blat" SRL');
  const { parseaza } = require('../nucleu/yaml');
  assert.strictEqual(parseaza(fs.readFileSync(path.join(alt, 'loc.yaml'), 'utf8')).nume, 'Firma ”Blat” SRL');
  fs.rmSync(alt, { recursive: true, force: true });
});
