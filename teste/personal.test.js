'use strict';
// Stratul omului (§5, §7): rolurile personale ale locului personal devin agenți la nivel de utilizator,
// iar orice loc v2 de pe calculator primește acces la locul personal.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
const ENV = { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' };
Object.assign(process.env, ENV);
const { genereaza } = require('../adaptoare/claude/genereaza');

const locNou = (cale, nume, fel) => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), cale, '--nume', nume, '--fel', fel, '--om', 'liviu', '--nume-om', 'Liviu'], { stdio: 'pipe' });

function asezare() {
  const radacina = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-om-'));
  const acasa = path.join(radacina, 'profil-claude');
  process.env.FOUNDEROS_CLAUDE_HOME = acasa;
  const personal = path.join(radacina, 'personal');
  locNou(personal, 'Liviu', 'personal');
  const fisa = path.join(personal, 'roluri', 'personal-asistent');
  fs.mkdirSync(fisa, { recursive: true });
  fs.writeFileSync(path.join(fisa, 'fisa.md'), '---\nid: personal-asistent\npersonaj: "Janice Rand"\nvoce: "eficientă și discretă"\nfunctie: "Asistent personal"\nsemneaza: "Janice (asistenta lui Liviu)"\n---\n# Janice\n');
  return { radacina, acasa, personal };
}

test('rolul personal ajunge la nivel de utilizator, nu în proiect', () => {
  const { acasa, personal } = asezare();
  fs.mkdirSync(path.join(acasa, 'agents'), { recursive: true });
  fs.writeFileSync(path.join(acasa, 'agents', 'scris-de-mana.md'), '---\nname: scris-de-mana\n---\n');
  genereaza(personal);
  const agent = fs.readFileSync(path.join(acasa, 'agents', 'personal-asistent.md'), 'utf8');
  assert.match(agent, /^---\nname: personal-asistent\ndescription: Rolul personal „Janice Rand” \(Asistent personal\) al lui Liviu/);
  assert.match(agent, /doar ca să-i dai rolului o bucată de muncă delegată/);
  assert.match(agent, /Nu-l folosi în folderele founderOS v1/);
  assert.match(agent, /Vocea ta: eficientă și discretă\./);
  assert.match(agent, /semnezi „Janice \(asistenta lui Liviu\)”/);
  assert.match(agent, new RegExp(`${personal.replace(/\\/g, '/').replace(/[.*+?^${}()|[\]]/g, '\\$&')}/roluri/personal-asistent/fisa\\.md`));
  assert.ok(!fs.existsSync(path.join(personal, '.claude', 'agents', 'personal-asistent.md')));
  assert.ok(fs.existsSync(path.join(acasa, 'agents', 'scris-de-mana.md')), 'un agent al omului nu se atinge');

  fs.rmSync(path.join(personal, 'roluri', 'personal-asistent'), { recursive: true });
  genereaza(personal);
  assert.ok(!fs.existsSync(path.join(acasa, 'agents', 'personal-asistent.md')), 'rolul personal șters dispare');
  assert.ok(fs.existsSync(path.join(acasa, 'agents', 'scris-de-mana.md')));
});

test('drepturile omului devin reguli native în settings.local.json; fișa rolului nu scoate unelte', () => {
  const { radacina, acasa, personal } = asezare();
  assert.match(fs.readFileSync(path.join(personal, 'drepturi.yaml'), 'utf8'), /refuza: \[trimite-email/, 'un om nou pornește cu modelul prudent');
  fs.writeFileSync(path.join(personal, 'drepturi.yaml'), 'permite: [organizeaza-email, trimite-email]\nintreaba: [trimite-email]\nrefuza: [sterge-definitiv, actiune-necunoscuta]\n');
  fs.writeFileSync(path.join(personal, 'roluri', 'personal-asistent', 'fisa.md'), '---\nid: personal-asistent\npersonaj: "Janice Rand"\nnu_face: [sterge-definitiv]\n---\n');
  const firma = path.join(radacina, 'firme', 'yobi');
  locNou(firma, 'Yobi', 'firma');
  genereaza(personal);
  genereaza(firma);
  const { permissions: p } = JSON.parse(fs.readFileSync(path.join(firma, '.claude', 'settings.local.json'), 'utf8'));
  assert.strictEqual(p.allow, undefined, '„permite” nu devine regulă: trece după modul sesiunii');
  assert.ok(p.ask.includes('mcp__*__send_message'), 'întreabă: numele generic');
  assert.deepStrictEqual(p.deny, ['mcp__*__delete_draft', 'mcp__*__delete_label']);
  const comun = JSON.parse(fs.readFileSync(path.join(firma, '.claude', 'settings.json'), 'utf8'));
  assert.ok(!JSON.stringify(comun).includes('mcp__'), 'regulile omului nu intră în setările comune ale firmei');
  assert.doesNotMatch(fs.readFileSync(path.join(acasa, 'agents', 'personal-asistent.md'), 'utf8'), /disallowedTools/);
});

test('ce a aprobat omul din aplicație rămâne; ce am scris noi data trecută se înlocuiește', () => {
  const { personal } = asezare();
  fs.writeFileSync(path.join(personal, 'drepturi.yaml'), 'intreaba: [sterge-definitiv]\n');
  genereaza(personal);
  const p = path.join(personal, '.claude', 'settings.local.json');
  const s = JSON.parse(fs.readFileSync(p, 'utf8'));
  s.permissions.allow = ['mcp__6a1c__list_labels'];
  s.permissions.allow.push('mcp__6a1c__send_message', 'Bash(npm test:*)');
  s.altceva = true;
  fs.writeFileSync(p, JSON.stringify(s));
  fs.writeFileSync(path.join(personal, 'drepturi.yaml'), 'permite: [citeste-email]\nintreaba: [trimite-email]\nrefuza: []\n');
  genereaza(personal);
  const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  assert.ok(d.permissions.allow.includes('mcp__6a1c__send_message') && d.permissions.allow.includes('Bash(npm test:*)'), 'aprobările omului rămân');
  assert.strictEqual(d.altceva, true);
  assert.ok(!d.permissions.ask.includes('mcp__*__delete_label'), 'regula noastră veche a plecat');
  assert.ok(d.permissions.ask.includes('mcp__*__send_message'), 'și trimiterea rămâne la întreabă, care e mai tare decât permite');
  assert.strictEqual(d.permissions.deny, undefined);
});

test('un loc al firmei primește acces la locul personal; o firmă nu face agenți de utilizator', () => {
  const { radacina, acasa, personal } = asezare();
  const firma = path.join(radacina, 'firme', 'yobi');
  locNou(firma, 'Yobi', 'firma');
  fs.mkdirSync(path.join(firma, 'roluri', 'personal-ceva'), { recursive: true });
  fs.writeFileSync(path.join(firma, 'roluri', 'personal-ceva', 'fisa.md'), '---\nid: personal-ceva\npersonaj: "X"\n---\n');
  genereaza(firma);
  const setari = JSON.parse(fs.readFileSync(path.join(firma, '.claude', 'settings.json'), 'utf8'));
  assert.deepStrictEqual(setari.permissions.additionalDirectories, [personal.replace(/\\/g, '/')]);
  assert.ok(!fs.existsSync(path.join(acasa, 'agents', 'personal-ceva.md')));
  const pers = JSON.parse(fs.readFileSync(path.join(personal, '.claude', 'settings.json'), 'utf8'));
  assert.strictEqual(pers.permissions.additionalDirectories, undefined, 'locul personal nu se adaugă la el însuși');
});
