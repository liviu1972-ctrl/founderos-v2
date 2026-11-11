'use strict';
// Migrarea (§6, §16): căile, legăturile, cheile, manifestul și refacerea repetiției.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' });
const PROGRAM = path.resolve(__dirname, '..');
const { mapeaza } = require('../nucleu/migrare');

function scrie(radacina, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(radacina, rel)), { recursive: true });
    fs.writeFileSync(path.join(radacina, rel), text);
  }
}

// C:\Claude projects\{founderOS, YobiOS} în mic, plus C:\founderos în mic.
function asezare() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-migrare-'));
  const v1 = path.join(dir, 'claude-projects');
  scrie(path.join(v1, 'founderOS'), {
    'roles/secretary.md': '---\nid: secretary\ntitle: Secretar\nmandate: >\n  Evidențele și\n  termenele.\n---\n\n## Responsabilități\n- Termenele.\n',
    'packs/tools/airtable/roles/airtable.md': '---\nid: airtable\ntitle: Specialist Airtable\nmandate: >\n  Bazele Airtable.\n---\n\n## Responsabilități\n- Bazele.\n',
    'packs/roles/personal/health-energy.md': '---\nid: health-energy\ntitle: Sănătate & Energie\nmandate: >\n  Somnul și mișcarea.\n---\n\n# Sănătate & Energie\n\n- Nu e medic.\n',
    'skins/startrek.yaml': 'id: startrek\nroles:\n  health-energy:\n    name: Beverly Crusher\n    voice: practic\n  secretary:\n    name: Hoshi Sato\n    voice: limpede\n    tone: calm\n  airtable:\n    name: Miles O\'Brien\n',
    'docs/ghid.md': '# Ghid\n',
  });
  const sursa = path.join(v1, 'YobiOS');
  scrie(sursa, {
    'os.yaml': 'name: YobiOS\nskin: startrek\n',
    'org/chart.yaml': 'roles:\n  secretary: { reports_to: owner, status: active }\n  airtable: { reports_to: technology, status: active }\n  assistant: { reports_to: owner, status: active }\n  coach: { reports_to: owner, status: inactive }\n  health-energy: { reports_to: coach, status: active }\n',
    'org/roles/secretary.md': '---\nid: secretary\n---\nCe ține locul.\n',
    'org/rutine.yaml': 'rutine: []\n',
    'domains/general/lucrari/a.md': '# A\nVezi [cunoașterea](../../../knowledge/k.md#sus), [decizia](../../../memory/decisions/d.md), [ghidul](../../../../founderOS/docs/ghid.md), [Slack](../../../integrations/slack.md), [nimic](../../../lipsa.md) și [web](https://example.com).\n',
    'domains/airtable/proiect.md': '---\nid: airtable\n---\n# Airtable\n\n## Ce e\n\nBazele.\n\n## Reguli\n\nFără diacritice în Airtable.\n\n## Altceva\n\nNu intră.\n',
    'domains/general/sarcini/s-20261031-aaaaaaaa.md': '---\ncontract: sarcina-v2\nid: s-20261031-aaaaaaaa\ntip: sarcina\n---\n',
    'knowledge/k.md': '# K\nÎnapoi la [lucrare](../domains/general/lucrari/a.md).\n',
    'memory/decisions/d.md': '# D\n',
    'memory/working.md': '# Starea din v1\n',
    'memory/lessons/les-2026-10-03-x.md': '# Lecția\n',
    'memory/arhiva/conversatii/2026-10/2026-10-05_abc.ndjson': [
      { tip: 'antet', client: 'claude', sesiune: 'abc', os: 'YobiOS', om: 'liviu', titlu: 'Blaturile', inceput: '2026-10-05T08:00:00.000Z', sfarsit: '2026-10-05T08:05:00.000Z', modele: ['m1'] },
      { t: '2026-10-05T08:00:00.000Z', rol: 'om', text: 'Ce facem cu blaturile?' },
      { t: '2026-10-05T08:01:00.000Z', rol: 'unealta', unealta: 'Bash', text: '{"command":"ls"}' },
      { t: '2026-10-05T08:01:01.000Z', rol: 'rezultat', unealta: 'Bash', text: 'IESIRE-BRUTA' },
      { t: '2026-10-05T08:02:00.000Z', rol: 'model', text: 'Le comandăm luni.' },
    ].map((x) => JSON.stringify(x)).join('\n'),
    'integrations/slack.md': '# Slack\n',
    'docs/raport.md': '# Raport\n',
    '.claude/agent-memory/secretary/MEMORY.md': '# Ce a învățat Hoshi\n',
    '.claude/agent-memory/assistant/MEMORY.md': '# Ce a învățat Janice\n',
    '.claude/agent-memory/health-energy/MEMORY.md': '# Ce a învățat Beverly\n',
    '.claude/agents/secretary.md': 'adaptor v1\n',
    '.mcp.json': '{}\n',
    '.env.example': 'X=\n',
    'knowledge/cheie.md': 'AIRTABLE_TOKEN=patabcdefghijklmn.0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef\n',
  });
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: sursa });
  fs.writeFileSync(path.join(sursa, '.env'), 'SECRET=nu-e-urmarit\n');
  execFileSync('git', ['add', '-A'], { cwd: sursa });
  execFileSync('git', ['commit', '-q', '-m', 'v1'], { cwd: sursa });
  const radacina = path.join(dir, 'founderos');
  return { sursa, radacina, v1 };
}

const migreaza = (sursa, loc, fel, nume) => execFileSync('node', [path.join(PROGRAM, 'migreaza.js'), sursa, loc, '--fel', fel, '--nume', nume, '--om', 'liviu', '--nume-om', 'Liviu'],
  { encoding: 'utf8', env: { ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(path.dirname(loc), 'profil') } });

test('căile din §6', () => {
  assert.strictEqual(mapeaza('domains/carte/lucrari/x.md', 'firma'), 'proiecte/carte/lucrari/x.md');
  assert.strictEqual(mapeaza('memory/working.md', 'firma'), 'memorie/stare.md');
  assert.strictEqual(mapeaza('memory/journal/z.md', 'firma'), 'memorie/jurnal/z.md');
  assert.strictEqual(mapeaza('.claude/agent-memory/assistant/a.md', 'personal'), 'roluri/personal-asistent/caiet/v1/a.md');
  assert.strictEqual(mapeaza('.claude/agent-memory/assistant/a.md', 'firma'), 'cunoastere/istoric/v1/agent-memory/assistant/a.md');
  assert.strictEqual(mapeaza('dna/voce.md', 'personal'), 'cunoastere/profil/voce.md');
  // pachetul personal din v1 devine roluri personale; celelalte roluri active ale unui OS personal rămân ale locului
  assert.strictEqual(mapeaza('.claude/agent-memory/health-energy/a.md', 'personal'), 'roluri/personal-sanatate/caiet/v1/a.md');
  assert.strictEqual(mapeaza('.claude/agent-memory/health-energy/a.md', 'firma'), 'cunoastere/istoric/v1/agent-memory/health-energy/a.md');
  assert.strictEqual(mapeaza('.claude/agent-memory/technology/a.md', 'personal', new Set(['technology'])), 'roluri/technology/caiet/v1/a.md');
  assert.strictEqual(mapeaza('.claude/agent-memory/technology/a.md', 'personal', new Set()), 'cunoastere/istoric/v1/agent-memory/technology/a.md', 'rolul oprit rămâne istorie');
  assert.strictEqual(mapeaza('rapoarte/r.md', 'firma'), 'cunoastere/istoric/rapoarte/r.md');
  for (const x of ['.mcp.json', '.env', '.env.example', '.claude/agents/a.md', 'integrations/registry.yaml', 'data/x.json', 'k.pem']) assert.strictEqual(mapeaza(x, 'firma'), null, x);
});

test('repetiția unei firme: legături rescrise și explicate, chei și secrete lăsate, roluri gata de chemat', () => {
  const { sursa, radacina, v1 } = asezare();
  const loc = path.join(radacina, 'firme', 'yobi');
  const iesire = migreaza(sursa, loc, 'firma', 'Yobi');
  assert.match(iesire, /legături rupte de migrare: 0/);
  const a = fs.readFileSync(path.join(loc, 'proiecte/general/lucrari/a.md'), 'utf8');
  assert.match(a, /\[cunoașterea\]\(\.\.\/\.\.\/\.\.\/cunoastere\/k\.md#sus\)/);
  assert.match(a, /\[decizia\]\(\.\.\/\.\.\/\.\.\/memorie\/decizii\/d\.md\)/);
  assert.ok(a.includes(`[ghidul](<${path.join(v1, 'founderOS', 'docs', 'ghid.md').split(path.sep).join('/')}>)`), 'spre programul v1: calea întreagă');
  assert.match(a, /\[web\]\(https:\/\/example\.com\)/);
  assert.match(iesire, /spre ce nu se copiază.*: 1/);
  assert.match(iesire, /ruptă și în v1: 1/);
  assert.match(fs.readFileSync(path.join(loc, 'cunoastere/k.md'), 'utf8'), /\(\.\.\/proiecte\/general\/lucrari\/a\.md\)/);
  assert.ok(fs.existsSync(path.join(loc, 'proiecte/general/sarcini/s-20261031-aaaaaaaa.md')), 'identificatorii rămân');
  assert.strictEqual(fs.readFileSync(path.join(loc, 'memorie/stare.md'), 'utf8'), '# Starea din v1\n');
  // conversația v1 intră ca text, fără rezultatele uneltelor, și e găsită de căutare, la fel și lecția
  const conv = fs.readFileSync(path.join(loc, 'memorie/conversatii/v1/2026-10/2026-10-05_abc.md'), 'utf8');
  assert.match(conv, /^---\nsesiune: abc\nloc: YobiOS\nom: liviu\n[\s\S]*atribuire: v1\nsursa: v1:memory\/arhiva\/conversatii\/2026-10\/2026-10-05_abc\.ndjson\n---\n\n# Blaturile\n/);
  assert.match(conv, /\*\*liviu\*\* \(\d\d:\d\d\):\nCe facem cu blaturile\?\n\n> Bash: \{"command":"ls"\}\n\n\*\*Claude\*\* \(\d\d:\d\d\):\nLe comandăm luni\.\n$/);
  assert.doesNotMatch(conv, /IESIRE-BRUTA/);
  assert.ok(!fs.existsSync(path.join(loc, 'memorie/conversatii/v1/2026-10/2026-10-05_abc.ndjson')), 'brutul rămâne în v1');
  const { cauta } = require('../nucleu/memorie');
  assert.deepStrictEqual(cauta(loc, 'blaturile').rezultate.map((r) => [r.zona, r.fisier, r.data]), [['conversatie', 'memorie/conversatii/v1/2026-10/2026-10-05_abc.md', '2026-10-05']]);
  assert.deepStrictEqual(cauta(loc, 'lecția').rezultate.map((r) => r.zona), ['lectie']);
  assert.match(iesire, /par să conțină o cheie: 1\n\s+knowledge\/cheie\.md/);
  for (const x of ['.env', '.mcp.json', '.env.example', 'cunoastere/cheie.md']) assert.ok(!fs.existsSync(path.join(loc, x)), x);
  // rolurile: fișa v2 pentru cel activ al firmei, nimic pentru cele personale
  const fisa = fs.readFileSync(path.join(loc, 'roluri/secretary/fisa.md'), 'utf8');
  assert.match(fisa, /^---\nid: secretary\npersonaj: "Hoshi Sato"\nvoce: "limpede; calm"\nfunctie: "Secretar"/);
  const obrien = fs.readFileSync(path.join(loc, 'roluri/airtable/fisa.md'), 'utf8');
  assert.match(obrien, /^---\nid: airtable\npersonaj: "Miles O'Brien"\nvoce: ""\nfunctie: "Specialist Airtable"/, 'specialistul din pachetul de unelte: funcția e id-ul, personajul e numele');
  assert.match(obrien, /Bazele Airtable\./);
  const standard = fs.readFileSync(path.join(loc, 'proiecte/airtable/standard.md'), 'utf8');
  assert.match(standard, /Fără diacritice în Airtable\.\n$/, 'standardul vine din „Reguli”');
  assert.doesNotMatch(standard, /Nu intră/);
  assert.ok(!fs.existsSync(path.join(loc, 'proiecte/general/standard.md')), 'fără „Reguli”, fără standard');
  assert.match(fisa, /Evidențele și termenele\./);
  assert.match(fisa, /\nse_ocupa_de: "Evidențele și termenele\."\n/, 'mandatul v1, pe un rând');
  assert.match(fs.readFileSync(path.join(loc, 'roluri/harta.md'), 'utf8'), /- \*\*Hoshi Sato\*\*, Secretar \(`roluri\/secretary\/`\): Evidențele și termenele\.\n/);
  assert.ok(fs.existsSync(path.join(loc, 'roluri/secretary/fisa-v1.md')));
  assert.ok(fs.existsSync(path.join(loc, 'roluri/secretary/caiet/v1/MEMORY.md')));
  assert.ok(!fs.existsSync(path.join(loc, 'roluri/assistant')));
  assert.ok(fs.existsSync(path.join(loc, '.claude/agents/secretary.md')));
  const loc_ = fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8');
  assert.match(loc_, /^repetitie: true$/m);
  assert.match(fs.readFileSync(path.join(loc, 'CLAUDE.md'), 'utf8'), /„Repetiție: ce lucrezi aici se pierde la refacerea copiei\.”/);
  assert.strictEqual(execFileSync('git', ['remote'], { cwd: loc, encoding: 'utf8' }).trim(), '', 'fără repo pe GitHub');

  // refacerea: munca de probă dispare, istoricul Git rămâne
  fs.writeFileSync(path.join(loc, 'proiecte/general/proba.md'), 'lucru de probă');
  migreaza(sursa, loc, 'firma', 'Yobi');
  assert.ok(!fs.existsSync(path.join(loc, 'proiecte/general/proba.md')));
  assert.ok(fs.existsSync(path.join(loc, 'proiecte/general/lucrari/a.md')));
  assert.ok(Number(execFileSync('git', ['rev-list', '--count', 'HEAD'], { cwd: loc, encoding: 'utf8' })) >= 3);
});

test('repetiția în locul personal păstrează ce e născut în v2', () => {
  const { sursa, radacina } = asezare();
  const loc = path.join(radacina, 'personal');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), loc, '--nume', 'Liviu', '--fel', 'personal', '--om', 'liviu'], { stdio: 'pipe', env: { ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(radacina, 'profil') } });
  scrie(loc, {
    'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\npersonaj: "Janice Rand"\n---\nFișa v2.\n',
    'roluri/personal-asistent/caiet.md': 'Caietul v2.\n',
    'memorie/conversatii/2026/11/conv-v2.md': 'Conversația v2.\n',
  });
  migreaza(sursa, loc, 'personal', 'Liviu');
  assert.ok(fs.existsSync(path.join(loc, 'roluri/personal-asistent/caiet/v1/MEMORY.md')), 'caietul v1 al lui Janice, lângă cel v2');
  // rolurile unui OS personal: pachetul personal devine `personal-…` (merge cu omul), celelalte active rămân ale locului
  const crusher = fs.readFileSync(path.join(loc, 'roluri/personal-sanatate/fisa.md'), 'utf8');
  assert.match(crusher, /^---\nid: personal-sanatate\npersonaj: "Beverly Crusher"\nvoce: "practic"\nfunctie: "Sănătate & Energie"\nsemneaza: "Beverly Crusher \(Sănătate & Energie, pentru Liviu\)"\nse_ocupa_de: "Somnul și mișcarea\."\ntitular: liviu\n/);
  assert.match(crusher, /## Mandatul\n\nSomnul și mișcarea\.\n\n- Nu e medic\.\n/);
  assert.ok(fs.existsSync(path.join(loc, 'roluri/personal-sanatate/caiet/v1/MEMORY.md')));
  assert.match(fs.readFileSync(path.join(loc, 'roluri/secretary/fisa.md'), 'utf8'), /^---\nid: secretary\npersonaj: "Hoshi Sato"/);
  assert.ok(fs.existsSync(path.join(loc, 'roluri/secretary/caiet/v1/MEMORY.md')));
  assert.ok(!fs.existsSync(path.join(loc, 'roluri/personal-coach')), 'rolul oprit în v1 nu primește fișă');
  assert.match(fs.readFileSync(path.join(loc, 'roluri/harta.md'), 'utf8'), /- \*\*Beverly Crusher\*\*[^\n]*\n\nRolurile de mai jos lucrează doar în locul personal, nu și în firme:\n\n- \*\*Miles O'Brien\*\*[^\n]*\n- \*\*Hoshi Sato\*\*/);
  assert.ok(fs.existsSync(path.join(radacina, 'profil/agents/personal-sanatate.md')), 'rolul personal nou ajunge agent la nivel de utilizator');
  assert.ok(fs.existsSync(path.join(loc, '.claude/agents/secretary.md')) && !fs.existsSync(path.join(radacina, 'profil/agents/secretary.md')));
  fs.writeFileSync(path.join(loc, 'proiecte/general/lucrari/a.md'), 'schimbat în repetiție');
  migreaza(sursa, loc, 'personal', 'Liviu');
  assert.strictEqual(fs.readFileSync(path.join(loc, 'roluri/personal-asistent/fisa.md'), 'utf8'), '---\nid: personal-asistent\npersonaj: "Janice Rand"\n---\nFișa v2.\n');
  assert.strictEqual(fs.readFileSync(path.join(loc, 'roluri/personal-asistent/caiet.md'), 'utf8'), 'Caietul v2.\n');
  assert.ok(fs.existsSync(path.join(loc, 'memorie/conversatii/2026/11/conv-v2.md')));
  assert.match(fs.readFileSync(path.join(loc, 'proiecte/general/lucrari/a.md'), 'utf8'), /^# A/, 'fișierul venit din v1 se reface');
  assert.match(fs.readFileSync(path.join(loc, 'CLAUDE.md'), 'utf8'), /Rămân doar fișele și caietele rolurilor personale/);

  // omul alege ce roluri rămân pe lângă asistent; cele scoase rămân istorie
  const cuRoluri = (lista, ...x) => execFileSync('node', [path.join(PROGRAM, 'migreaza.js'), sursa, loc, '--fel', 'personal', '--nume', 'Liviu', '--om', 'liviu', '--roluri', lista, ...x],
    { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(radacina, 'profil') } });
  cuRoluri('airtable');
  assert.ok(fs.existsSync(path.join(loc, 'roluri/airtable/fisa.md')) && fs.existsSync(path.join(loc, 'roluri/personal-asistent/fisa.md')));
  assert.ok(!fs.existsSync(path.join(loc, 'roluri/secretary')), 'rolul scos nu mai are fișă și nici caiet în loc');
  assert.ok(!fs.existsSync(path.join(loc, 'roluri/personal-sanatate')) && !fs.existsSync(path.join(radacina, 'profil/agents/personal-sanatate.md')), 'și un rol personal nealese pleacă, cu agentul lui');
  assert.ok(fs.existsSync(path.join(loc, 'cunoastere/istoric/v1/agent-memory/health-energy/MEMORY.md')));

  // un rol pregătit: fișa făcută, dar fără agent și pe rândul celor nepornite din hartă (§7)
  cuRoluri('health-energy', '--pregatite', 'health-energy');
  assert.match(fs.readFileSync(path.join(loc, 'roluri/personal-sanatate/fisa.md'), 'utf8'), /^---\nid: personal-sanatate\nstare: pregatit\n/);
  assert.ok(!fs.existsSync(path.join(radacina, 'profil/agents/personal-sanatate.md')) && !fs.existsSync(path.join(loc, 'roluri/airtable')));
  const hartaP = fs.readFileSync(path.join(loc, 'roluri/harta.md'), 'utf8');
  assert.match(hartaP, /\nPregătite, nepornite \([^)]*\): \*\*Beverly Crusher\*\* \(Sănătate & Energie\)\.\n/);
  assert.doesNotMatch(hartaP, /- \*\*Beverly Crusher\*\*/);
  assert.throws(() => cuRoluri('airtable', '--pregatite', 'health-energy'), /pregătite nu sunt printre cele păstrate: health-energy/);
  cuRoluri('airtable,health-energy');
  assert.doesNotMatch(fs.readFileSync(path.join(loc, 'roluri/personal-sanatate/fisa.md'), 'utf8'), /stare:/);
  assert.ok(fs.existsSync(path.join(loc, 'cunoastere/istoric/v1/agent-memory/secretary/MEMORY.md')), 'caietul lui rămâne istorie');
  assert.ok(!fs.existsSync(path.join(loc, '.claude/agents/secretary.md')));
  assert.throws(() => cuRoluri('airtable,inexistent'), /nu sunt pornite în v1: inexistent/);

  // trecerea scoate marca de repetiție; după ea, locul personal nu se mai reface din v1 peste ce s-a lucrat
  const env = { ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(radacina, 'profil') };
  const comanda = (...x) => execFileSync('node', [path.join(PROGRAM, 'migreaza.js'), sursa, loc, '--fel', 'personal', '--nume', 'Liviu', '--om', 'liviu', ...x], { encoding: 'utf8', env, stdio: 'pipe' });
  comanda('--trecere');
  assert.doesNotMatch(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'), /repetitie/);
  fs.writeFileSync(path.join(loc, 'proiecte/general/lucrari/a.md'), 'lucrat după trecere');
  assert.throws(() => comanda(), /nu e o repetiție; nu se reface peste el/);
  assert.strictEqual(fs.readFileSync(path.join(loc, 'proiecte/general/lucrari/a.md'), 'utf8'), 'lucrat după trecere');
});

test('trecerea aduce istoricul Git al v1, într-un singur commit de restructurare', () => {
  const { sursa, radacina } = asezare();
  fs.writeFileSync(path.join(sursa, 'memory', 'working.md'), '# Starea din v1, a doua zi\n');
  execFileSync('git', ['commit', '-q', '-am', 'v1, a doua zi'], { cwd: sursa });
  const loc = path.join(radacina, 'firme', 'yobi');
  migreaza(sursa, loc, 'firma', 'Yobi'); // întâi repetiția, cu o probă lucrată în ea
  fs.writeFileSync(path.join(loc, 'proba.md'), 'muncă de probă\n');
  // cu ceva nesalvat în v1, trecerea nu pornește
  fs.writeFileSync(path.join(sursa, 'nesalvat.md'), 'încă necomis\n');
  assert.throws(() => execFileSync('node', [path.join(PROGRAM, 'migreaza.js'), sursa, loc, '--fel', 'firma', '--nume', 'Yobi', '--om', 'liviu', '--trecere'], { encoding: 'utf8', stdio: 'pipe' }), /modificări nesalvate/);
  fs.rmSync(path.join(sursa, 'nesalvat.md'));
  execFileSync('node', [path.join(PROGRAM, 'migreaza.js'), sursa, loc, '--fel', 'firma', '--nume', 'Yobi', '--om', 'liviu', '--trecere'],
    { encoding: 'utf8', env: { ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(radacina, 'profil') } });
  const git = (...x) => execFileSync('git', x, { cwd: loc, encoding: 'utf8' }).trim();
  const istoric = git('log', '--format=%s');
  assert.match(istoric, /^Migrarea din v1, YobiOS la /, 'ultimul commit e restructurarea');
  for (const m of ['v1, a doua zi', 'v1', 'Repetiție: copia din v1']) assert.ok(istoric.split('\n').includes(m) || istoric.includes(m), m);
  assert.strictEqual(git('rev-list', '--parents', '-n', '1', 'HEAD').split(' ').length, 3, 'doi părinți: locul și v1');
  assert.strictEqual(git('status', '--porcelain'), '', 'nimic rămas nesalvat');
  assert.match(fs.readFileSync(path.join(loc, 'memorie', 'stare.md'), 'utf8'), /a doua zi/);
  assert.ok(!fs.existsSync(path.join(loc, 'proba.md')), 'munca din repetiție nu trece');
  assert.doesNotMatch(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'), /repetitie: true/, 'marca de repetiție dispare');
  assert.ok(!git('log', '-1', '--format=%s', 'HEAD^2').includes('Migrarea'));
  assert.strictEqual(execFileSync('git', ['status', '--porcelain'], { cwd: sursa, encoding: 'utf8' }), '', 'v1 neatins');
});
