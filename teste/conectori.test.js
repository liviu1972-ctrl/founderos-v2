'use strict';
// Numele conectorilor din aplicație (propunerea B): recunoașterea după unelte și regulile care le folosesc.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' });
const PROGRAM = path.resolve(__dirname, '..');
const { recunoaste } = require('../conectori');

const GMAIL = 'mcp__6a1c4ac8-3bde-40ab-a3ae-63a19ba2de8e';
const NUME = [
  `${GMAIL}__search_threads`, `${GMAIL}__send_message`, `${GMAIL}__delete_draft`,
  'mcp__15c71925-eb5e-4d9e-bbf6-b14cd103c38b__list_events',
  'mcp__d65f16e5-8a34-4dbf-b9b6-87f9c48bbcae__read_file_content',
  'mcp__1a59c906-04da-521d-bda7-7f71b9f9e01c__batch',
  'mcp__whatsapp__cauta', 'Read', 'nu e o unealta',
];

test('serverele se recunosc după uneltele lor, nu după nume', () => {
  assert.deepStrictEqual(recunoaste(NUME), {
    gmail: [GMAIL],
    calendar: ['mcp__15c71925-eb5e-4d9e-bbf6-b14cd103c38b'],
    drive: ['mcp__d65f16e5-8a34-4dbf-b9b6-87f9c48bbcae'],
    whatsapp: ['mcp__whatsapp'],
  });
});

test('procedura scrie conectori.yaml, iar regulile și agenții folosesc și numele din aplicație', () => {
  const radacina = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-conectori-'));
  const env = { ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(radacina, 'profil') };
  const personal = path.join(radacina, 'personal');
  const firma = path.join(radacina, 'firme', 'proba');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), personal, '--nume', 'Liviu', '--fel', 'personal', '--om', 'liviu'], { stdio: 'pipe', env });
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), firma, '--nume', 'Proba', '--fel', 'firma', '--om', 'liviu'], { stdio: 'pipe', env });
  fs.mkdirSync(path.join(personal, 'roluri', 'personal-asistent'), { recursive: true });
  fs.writeFileSync(path.join(personal, 'roluri', 'personal-asistent', 'fisa.md'), '---\nid: personal-asistent\npersonaj: "Janice Rand"\nface_singur: [citeste-email]\nintreaba_omul: [trimite-email]\nnu_face: [sterge-definitiv]\n---\n');
  const iesire = execFileSync('node', [path.join(PROGRAM, 'conectori.js'), 'scrie', ...NUME], { cwd: firma, encoding: 'utf8', env });
  assert.match(iesire, /gmail: mcp__6a1c4ac8/);
  const yaml = fs.readFileSync(path.join(personal, 'conectori.yaml'), 'utf8');
  assert.match(yaml, new RegExp(`^gmail: \\[${GMAIL}\\]$`, 'm'));
  assert.doesNotMatch(yaml, /send_message|delete_draft/, 'doar numele serverelor');
  const { permissions: p } = JSON.parse(fs.readFileSync(path.join(firma, '.claude', 'settings.json'), 'utf8'));
  assert.ok(p.allow.includes(`${GMAIL}__search_threads`) && p.allow.includes('mcp__claude_ai_Gmail__search_threads'));
  assert.ok(p.ask.includes(`${GMAIL}__send_message`));
  assert.ok(p.allow.some((r) => /^Bash\(node .*\/conectori\.js:\*\)$/.test(r)), 'procedura poate rula fără întrebare');
  const agent = fs.readFileSync(path.join(radacina, 'profil', 'agents', 'personal-asistent.md'), 'utf8');
  assert.match(agent, new RegExp(`disallowedTools: .*${GMAIL}__delete_draft`));
  assert.throws(() => execFileSync('node', [path.join(PROGRAM, 'conectori.js'), 'scrie', 'Read', 'Write'], { cwd: firma, stdio: 'pipe', env }), 'fără niciun conector recunoscut nu scrie nimic');
});
