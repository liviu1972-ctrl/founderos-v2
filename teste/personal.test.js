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

test('drepturile din fișă devin reguli native: permite, întreabă, uneltele scoase din agent', () => {
  const { radacina, acasa, personal } = asezare();
  const fisa = path.join(personal, 'roluri', 'personal-asistent', 'fisa.md');
  fs.writeFileSync(fisa, '---\nid: personal-asistent\npersonaj: "Janice Rand"\nface_singur: [organizeaza-email, trimite-email]\nintreaba_omul: [trimite-email]\nnu_face: [sterge-definitiv, actiune-necunoscuta]\n---\n');
  const firma = path.join(radacina, 'firme', 'yobi');
  locNou(firma, 'Yobi', 'firma');
  fs.mkdirSync(path.join(firma, 'roluri', 'secretary'), { recursive: true });
  fs.writeFileSync(path.join(firma, 'roluri', 'secretary', 'fisa.md'), '---\nid: secretary\npersonaj: "Hoshi Sato"\nface_singur: [citeste-email]\nnu_face: [trimite-email]\n---\n');
  genereaza(personal);
  genereaza(firma);
  const { permissions: p } = JSON.parse(fs.readFileSync(path.join(firma, '.claude', 'settings.json'), 'utf8'));
  assert.ok(p.allow.includes('mcp__claude_ai_Gmail__label_thread'), 'organizeaza-email al lui Janice: permis în orice loc v2');
  assert.ok(p.allow.includes('mcp__claude_ai_Gmail__search_threads'), 'citeste-email al secretarului: permis în locul lui');
  assert.ok(p.ask.includes('mcp__claude_ai_Gmail__send_message'));
  assert.ok(!p.allow.includes('mcp__claude_ai_Gmail__send_message'), 'ce e de întrebat la un rol nu se permite pentru altul');
  assert.match(fs.readFileSync(path.join(acasa, 'agents', 'personal-asistent.md'), 'utf8'), /\ndisallowedTools: mcp__claude_ai_Gmail__delete_draft, mcp__claude_ai_Gmail__delete_label\n---/);
  assert.match(fs.readFileSync(path.join(firma, '.claude', 'agents', 'secretary.md'), 'utf8'), /\ndisallowedTools: mcp__claude_ai_Gmail__forward, mcp__claude_ai_Gmail__reply, mcp__claude_ai_Gmail__send_message\n---/);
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
