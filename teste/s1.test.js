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
  assert.match(fs.readFileSync(path.join(loc, 'CLAUDE.md'), 'utf8'), /^@AGENTS\.md\n\n## Rolurile chemate pe nume\n\n- Când omul cheamă un rol pe nume/);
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

test('loc-nou refuză un folder care nu e gol', () => {
  const loc = locDeProba();
  assert.throws(() => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), loc, '--nume', 'X', '--om', 'liviu'], { stdio: 'pipe' }));
});
