'use strict';
// Ceasul în cloud (docs/arhitectura-ceasul-in-cloud.md §8a): hook-urile. Lansatorul locului (6), cele două drumuri ale
// lui `incepe` în cloud (8), paza uneltelor (9) și numele conectorilor (11), paza pe destinatar cât sesiunea face rolul,
// sfârșitul (10), semnul zilei (14) și `ceas.js cloud` (13). Testele merg și pe Linux: căile cu path.join.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync, spawn } = require('child_process');
const { pathToFileURL } = require('url');

const PROGRAM = path.resolve(__dirname, '..');
const P = PROGRAM.replace(/\\/g, '/');
process.env.FOUNDEROS_CLAUDE_HOME = temp('fos-cloudh-claude-');
process.env.FOUNDEROS_OM = 'ilinca';
// commiturile testelor, fără să depindă de Git-ul calculatorului
Object.assign(process.env, { GIT_AUTHOR_NAME: 'Proba', GIT_AUTHOR_EMAIL: 'proba@exemplu.test', GIT_COMMITTER_NAME: 'Proba', GIT_COMMITTER_EMAIL: 'proba@exemplu.test' });
const R = require('../nucleu/ceas');
const actiuni = require('../adaptoare/claude/actiuni');
const paza = require('../adaptoare/claude/paza-unelte');
const { genereaza, scrieLansatorul } = require('../adaptoare/claude/genereaza');

const CLOUD = { FOUNDEROS_CALCULATOR: 'cloud' };
const GIT = ['-c', 'user.name=Proba', '-c', 'user.email=proba@exemplu.test', '-c', 'commit.gpgsign=false'];
const git = (cwd, ...a) => execFileSync('git', [...GIT, ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}

const activitate = (id, unelte = []) => `---\nid: ${id}\ntitlu: "${id}"\nrol: observator\nfel_de_lucru: autonom\nunelte_permise: [${unelte.join(', ')}]\n---\n\n## Procedura\n\nNimic în afară.\n`;
const proces = (id) => `---\nid: ${id}\ntitlu: "${id}"\nstare: activ\ncreat_la: ${new Date(2026, 10, 1).toISOString()}\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  fereastra: noaptea\ngazda: organizatie\nactivitati: [${id}]\n---\n`;
const ACUM = new Date(2026, 10, 11, 5, 30);

// Delta, a Ilincăi Marin: „observa” citește Gmail-ul contului; „fisiere” doar fișiere; „grupuri” cere WhatsApp.
function delta({ cloud = 'da', unde = null } = {}) {
  const r = temp('fos-cloudh-');
  const loc = unde ? path.join(r, unde) : path.join(r, 'organizatii', 'delta');
  scrie(loc, {
    'loc.yaml': `id: delta\nnume: "Delta"\nfel: organizatie\nadmin_agenti: ilinca\n${cloud ? `ceas_in_cloud: ${cloud}\n` : ''}`,
    'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n    email: [ilinca@delta.test]\n',
    'roluri/observator/fisa.md': '---\nid: observator\npersonaj: "Ochi"\ntitular: ilinca\n---\n# Ochi\n',
    'operational/procese/observa/proces.md': proces('observa'),
    'operational/procese/observa/activitati/observa.md': activitate('observa', ['citire-fisiere', 'citeste-email']),
    'operational/procese/fisiere/proces.md': proces('fisiere'),
    'operational/procese/fisiere/activitati/fisiere.md': activitate('fisiere', ['citire-fisiere']),
    'operational/procese/grupuri/proces.md': proces('grupuri'),
    'operational/procese/grupuri/activitati/grupuri.md': activitate('grupuri', ['citeste-whatsapp']),
  });
  git(loc, 'init', '-q', '-b', 'main');
  return { r, loc };
}

// ---------- Lansatorul (punctul 6) ----------

// Un program de probă: hook.js spune ce a primit și iese cu 7; ceas.js spune folderul și argumentele; paza uneltelor,
// dacă ar rula, ar ieși cu 9.
function programFals(dir) {
  scrie(dir, {
    'ceas.js': "process.stdout.write(JSON.stringify({ cwd: process.cwd(), args: process.argv.slice(2) }));\n",
    'adaptoare/claude/hook.js': "let t = ''; process.stdin.on('data', (d) => { t += d; }); process.stdin.on('end', () => { process.stdout.write(`fals:${process.argv.slice(2).join(' ')}:${t}`); process.exit(7); });\n",
    'adaptoare/claude/paza-unelte.js': 'process.exit(9);\n',
    'adaptoare/claude/paza-email.js': 'process.exit(0);\n',
  });
  return dir;
}

function cuLansator(loc, adresa = 'https://github.com/exemplu/founderos-v2') {
  const vechi = process.env.FOUNDEROS_ADRESA_PROGRAM;
  process.env.FOUNDEROS_ADRESA_PROGRAM = adresa;
  try { scrieLansatorul(loc); } finally { if (vechi === undefined) delete process.env.FOUNDEROS_ADRESA_PROGRAM; else process.env.FOUNDEROS_ADRESA_PROGRAM = vechi; }
  return path.join(loc, '.claude', 'founderos.js');
}

const faraCloud = () => { const e = { ...process.env }; delete e.CLAUDE_CODE_REMOTE; delete e.FOUNDEROS_CALCULATOR; return e; };
const lanseaza = (lansator, args, { input = '', env = faraCloud(), cwd } = {}) => spawnSync(process.execPath, [lansator, ...args], { input, encoding: 'utf8', env, cwd });

test('lansatorul găsește programul în cele trei așezări și îi dă hook-ul neatins (intrarea, ieșirea, codul)', () => {
  const r = temp('fos-lansator-');
  programFals(path.join(r, 'program'));
  for (const [rel, fel] of [['personal', 'personal'], [path.join('organizatii', 'delta'), 'organizatie']]) {
    const loc = path.join(r, rel);
    scrie(loc, { 'loc.yaml': `fel: ${fel}\n` });
    const x = lanseaza(cuLansator(loc), ['hook', 'start'], { input: '{"a":1}' });
    assert.strictEqual(x.status, 7, rel);
    assert.strictEqual(x.stdout, 'fals:start:{"a":1}');
  }
  // folderul din cloud: programul lângă loc, cu numele depozitului lui
  const c = temp('fos-lansator-');
  programFals(path.join(c, 'founderos-v2'));
  const loc = path.join(c, 'delta');
  scrie(loc, { 'loc.yaml': 'fel: organizatie\n' });
  const L = cuLansator(loc);
  assert.strictEqual(lanseaza(L, ['hook', 'end'], { input: 'x' }).stdout, 'fals:end:x');
  // comanda programului rulează în folderul locului, cu argumentele întocmai
  const j = JSON.parse(lanseaza(L, ['ceas', 'incheie', 'delta/observa', '--rezumat', 'a b'], { cwd: c }).stdout);
  assert.strictEqual(path.resolve(j.cwd), path.resolve(loc));
  assert.deepStrictEqual(j.args, ['incheie', 'delta/observa', '--rezumat', 'a b']);
  // pe calculator, paza uneltelor iese pe loc, fără să pornească programul
  assert.strictEqual(lanseaza(L, ['hook', 'paza-unelte'], { input: '{}' }).status, 0);
  assert.strictEqual(lanseaza(L, ['hook', 'paza-unelte'], { input: '{}', env: { ...faraCloud(), FOUNDEROS_CALCULATOR: 'cloud' } }).status, 9, 'în cloud o dă programului');
  // o comandă care nu e a programului
  assert.strictEqual(lanseaza(L, ['../ceas'], {}).status, 1);
});

test('lansatorul fără program: hook-urile trec, paza pe destinatar blochează, comanda cade', () => {
  const loc = path.join(temp('fos-lansator-'), 'personal');
  scrie(loc, { 'loc.yaml': 'fel: personal\n' });
  const L = cuLansator(loc);
  assert.strictEqual(lanseaza(L, ['hook', 'start'], { input: '{}' }).status, 0);
  assert.strictEqual(lanseaza(L, ['hook', 'paza-email'], { input: '{}' }).status, 2);
  assert.strictEqual(lanseaza(L, ['ceas', 'stare']).status, 1);
});

test('un loc vechi, fără lansator, merge mai departe; prima generare scrie lansatorul și setările prin el', () => {
  // setările vechi chemau direct scripturile programului: ele rămân la locul lor
  for (const f of ['hook.js', 'frana.js', 'paza-email.js']) assert.ok(fs.existsSync(path.join(PROGRAM, 'adaptoare', 'claude', f)), f);
  const { loc } = delta({ cloud: null });
  scrie(loc, { '.claude/settings.json': JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/../../program/adaptoare/claude/hook.js" start' }] }] } }) });
  genereaza(loc);
  const s = JSON.parse(fs.readFileSync(path.join(loc, '.claude', 'settings.json'), 'utf8'));
  assert.strictEqual(s.hooks.SessionStart[0].hooks[0].command, 'node "$CLAUDE_PROJECT_DIR/.claude/founderos.js" hook start');
  assert.strictEqual(s.hooks.SessionEnd[0].hooks[0].command, 'node "$CLAUDE_PROJECT_DIR/.claude/founderos.js" hook end');
  assert.strictEqual(s.hooks.UserPromptSubmit[0].hooks[0].command, 'node "$CLAUDE_PROJECT_DIR/.claude/founderos.js" hook frana');
  assert.deepStrictEqual(s.hooks.PreToolUse.map((h) => h.hooks[0].command), ['node "$CLAUDE_PROJECT_DIR/.claude/founderos.js" hook paza-email'], 'fără ceasul în cloud, fără paza uneltelor');
  assert.match(fs.readFileSync(path.join(loc, '.claude', 'founderos.js'), 'utf8'), /^const ADRESA = 'https:\/\/github\.com\/[^']+';$/m);
  // cu ceasul în cloud pornit, paza uneltelor intră, fără matcher
  R.puneCeasInCloud(loc, true);
  genereaza(loc);
  const p = JSON.parse(fs.readFileSync(path.join(loc, '.claude', 'settings.json'), 'utf8')).hooks.PreToolUse;
  assert.deepStrictEqual(p.map((h) => [h.matcher || null, h.hooks[0].command.split(' hook ')[1]]).sort(), [[null, 'paza-unelte'], [p[0].matcher, 'paza-email']].sort());
});

test('în cloud, fișierele generate au căile așezării din instalare, ca pe calculator', () => {
  const { loc } = delta({ unde: 'delta' });
  const vechi = process.env.FOUNDEROS_CALCULATOR;
  process.env.FOUNDEROS_CALCULATOR = 'cloud';
  try { genereaza(loc); } finally { if (vechi === undefined) delete process.env.FOUNDEROS_CALCULATOR; else process.env.FOUNDEROS_CALCULATOR = vechi; }
  assert.match(fs.readFileSync(path.join(loc, 'CLAUDE.md'), 'utf8'), /`\.\.\/\.\.\/personal\/roluri\/`/);
  assert.match(fs.readFileSync(path.join(loc, '.claude', 'agents', 'observator.md'), 'utf8'), /node "\.\.\/\.\.\/program\/rol\.js" observator/);
});

function depozit(dir) {
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'inceput');
  const gol = `${dir}.git`;
  execFileSync('git', ['clone', '-q', '--bare', dir, gol], { stdio: 'ignore' });
  return gol;
}

test('în cloud, lansatorul clonează programul o dată (două hook-uri deodată) și trece locul pe ramura principală', async () => {
  const r = temp('fos-lansator-clona-');
  const prog = depozit(programFals(path.join(r, 'sursa-program')));
  const sursaLoc = path.join(r, 'sursa-delta');
  scrie(sursaLoc, { 'loc.yaml': 'fel: organizatie\n' });
  const locGol = depozit(sursaLoc);
  const loc = path.join(r, 'home', 'user', 'delta');
  execFileSync('git', ['clone', '-q', locGol, loc], { stdio: 'ignore' });
  git(loc, 'checkout', '-q', '--detach');
  const L = cuLansator(loc, pathToFileURL(prog).href);
  const env = { ...faraCloud(), CLAUDE_CODE_REMOTE: 'true' };
  const unul = () => new Promise((rez) => {
    const c = spawn(process.execPath, [L, 'hook', 'start'], { env });
    let out = '';
    c.stdout.on('data', (d) => { out += d; });
    c.on('close', (cod) => rez({ cod, out }));
    c.stdin.end('{}');
  });
  const [a, b] = await Promise.all([unul(), unul()]);
  assert.deepStrictEqual([a.cod, b.cod], [7, 7]);
  assert.strictEqual(a.out, 'fals:start:{}');
  // o organizație: programul în ../../program, ca în instalare
  assert.ok(fs.existsSync(path.join(r, 'home', 'program', 'ceas.js')));
  assert.deepStrictEqual(fs.readdirSync(path.join(r, 'home')).filter((f) => f.includes('.clona-')), [], 'nicio clonă pe jumătate');
  assert.strictEqual(git(loc, 'symbolic-ref', '--short', 'HEAD'), 'main');
  assert.strictEqual(git(loc, 'rev-parse', '--abbrev-ref', '@{u}'), 'origin/main');
});

// Clona refolosită de platformă (proba din 9 dec., Delta: „Restored saved setup”, apoi „Fetching repository”): clona e
// făcută când pe GitHub era doar commitul A (fără lansator); platforma aduce commitul nou și îl pune pe HEAD detașat, fără
// să mute `origin/main`, rămas pe A. `ramura`: ramura de pe GitHub pe care stă commitul nou (main, sau alta: atunci
// ramura principală de pe GitHub e chiar dinaintea lansatorului).
function clonaRefolosita({ ramura = 'main' } = {}) {
  const r = temp('fos-lansator-refolosit-');
  const prog = depozit(programFals(path.join(r, 'sursa-program')));
  const sursa = path.join(r, 'sursa-delta');
  scrie(sursa, { 'loc.yaml': 'id: delta\nfel: organizatie\n' });
  const gol = depozit(sursa);
  const A = git(sursa, 'rev-parse', 'HEAD');
  const loc = path.join(r, 'home', 'user', 'founderos-proba-delta');
  execFileSync('git', ['clone', '-q', gol, loc], { stdio: 'ignore' });
  if (ramura !== 'main') git(sursa, 'checkout', '-q', '-b', ramura);
  cuLansator(sursa, pathToFileURL(prog).href);
  git(sursa, 'add', '-A');
  git(sursa, 'commit', '-q', '-m', 'lansatorul');
  git(sursa, 'push', '-q', gol, ramura);
  const B = git(sursa, 'rev-parse', 'HEAD');
  // cu adresa, nu cu numele „origin”: doar FETCH_HEAD, ca platforma
  git(loc, 'fetch', '-q', gol, ramura);
  git(loc, 'checkout', '-q', '--detach', 'FETCH_HEAD');
  assert.strictEqual(git(loc, 'rev-parse', 'origin/main'), A, 'origin/main a rămas în urmă');
  assert.strictEqual(git(loc, 'rev-parse', 'HEAD'), B);
  return { r, loc, A, B, L: path.join(loc, '.claude', 'founderos.js') };
}
const pornesteInCloud = (L) => spawnSync(process.execPath, [L, 'hook', 'start'], { input: '{}', encoding: 'utf8', env: { ...faraCloud(), CLAUDE_CODE_REMOTE: 'true' } });

test('clona refolosită: lansatorul aduce ramura de pe GitHub și trece pe ea, nu pe origin/main rămas în urmă', () => {
  const { loc, B, L } = clonaRefolosita();
  const x = pornesteInCloud(L);
  assert.strictEqual(x.status, 7, x.stderr);
  assert.strictEqual(git(loc, 'symbolic-ref', '--short', 'HEAD'), 'main');
  assert.strictEqual(git(loc, 'rev-parse', 'HEAD'), B, 'locul rămâne pe commitul nou');
  assert.ok(fs.existsSync(L), 'lansatorul e la locul lui');
  assert.strictEqual(git(loc, 'rev-parse', '--abbrev-ref', '@{u}'), 'origin/main');
  assert.strictEqual(git(loc, 'rev-parse', 'origin/main'), B);
  assert.strictEqual(git(loc, 'status', '--porcelain'), '');
});

test('clona refolosită, fără GitHub: locul rămâne pe commitul pus de platformă, pe ramura principală, cu motivul spus', () => {
  const { r, loc, B, L } = clonaRefolosita();
  git(loc, 'remote', 'set-url', 'origin', path.join(r, 'nu-exista.git'));
  const x = pornesteInCloud(L);
  assert.strictEqual(x.status, 7, x.stderr);
  assert.match(x.stderr, /ramura main nu s-a putut aduce de pe GitHub; locul rămâne pe commitul adus de platformă/);
  assert.strictEqual(git(loc, 'symbolic-ref', '--short', 'HEAD'), 'main');
  assert.strictEqual(git(loc, 'rev-parse', 'HEAD'), B, 'niciodată înapoi pe origin/main neadus');
  assert.ok(fs.existsSync(L));
  assert.strictEqual(git(loc, 'rev-parse', '--abbrev-ref', '@{u}'), 'origin/main');
});

test('ramura principală de pe GitHub e dinaintea lansatorului: lansatorul rămas fără el însuși o spune tare', () => {
  const { loc, A, L } = clonaRefolosita({ ramura: 'sesiune' });
  const x = pornesteInCloud(L);
  assert.strictEqual(git(loc, 'rev-parse', 'HEAD'), A);
  assert.ok(!fs.existsSync(L));
  assert.match(x.stderr, /GREȘEALĂ: după trecerea pe ramura main \([0-9a-f]+\), lansatorul locului \(\.claude\/founderos\.js\) nu mai e pe disc/);
});

// Raportul 146b, 4: mediul refolosit de platformă păstrează clona veche a programului; la pornire se aduce la zi.
test('146b, 4: în cloud, la pornirea sesiunii, lansatorul aduce programul la zi; fără GitHub rulează cu ce are și o spune', () => {
  const r = temp('fos-lansator-program-');
  const sursa = programFals(path.join(r, 'sursa-program'));
  const gol = depozit(sursa);
  const prog = path.join(r, 'home', 'program');
  execFileSync('git', ['clone', '-q', '--depth', '1', pathToFileURL(gol).href, prog], { stdio: 'ignore' });
  // programul nou, pe GitHub: hook.js iese acum cu 8
  scrie(sursa, { 'adaptoare/claude/hook.js': "process.stdin.resume(); process.stdin.on('end', () => process.exit(8));\n" });
  git(sursa, 'commit', '-qam', 'programul nou');
  git(sursa, 'push', '-q', gol, 'main');
  const loc = path.join(r, 'home', 'user', 'delta');
  scrie(loc, { 'loc.yaml': 'id: delta\nfel: organizatie\n' });
  git(loc, 'init', '-q', '-b', 'main');
  git(loc, 'add', '-A');
  git(loc, 'commit', '-qm', 'loc');
  const L = cuLansator(loc, pathToFileURL(gol).href);
  const porneste = (env) => spawnSync(process.execPath, [L, 'hook', 'start'], { input: '{}', encoding: 'utf8', env });
  // o probă pe calculator (FOUNDEROS_CALCULATOR=cloud) nu atinge programul
  assert.strictEqual(porneste({ ...faraCloud(), FOUNDEROS_CALCULATOR: 'cloud' }).status, 7);
  const x = porneste({ ...faraCloud(), CLAUDE_CODE_REMOTE: 'true' });
  assert.strictEqual(x.status, 8, `programul de acum a rulat: ${x.stderr}`);
  assert.strictEqual(git(prog, 'rev-parse', 'HEAD'), git(sursa, 'rev-parse', 'HEAD'));
  // GitHub nu răspunde: bătaia merge cu programul pe care îl are, cu un rând
  git(prog, 'remote', 'set-url', 'origin', path.join(r, 'nu-exista.git'));
  const y = porneste({ ...faraCloud(), CLAUDE_CODE_REMOTE: 'true' });
  assert.strictEqual(y.status, 8);
  assert.match(y.stderr, /founderOS: programul nu s-a putut aduce la zi de pe GitHub .*bătaia rulează cu programul de acum \([0-9a-f]+\)/);
});

// ---------- Numele locului în referința rulării (proba din 9 dec.) ----------

test('referința rulării poartă id-ul din loc.yaml, nu numele folderului (clona din cloud are alt nume)', () => {
  const { loc } = delta({ unde: 'founderos-proba-delta' });
  assert.strictEqual(R.idLoc(loc), 'delta');
  const r = R.scadente(loc, { acum: ACUM, env: CLOUD });
  assert.ok(r.rulari.length && r.rulari.every((y) => y.ref.startsWith('delta/') && y.loc === 'delta'), JSON.stringify(r.rulari));
  const env = { ...faraCloud(), FOUNDEROS_CALCULATOR: 'cloud', FOUNDEROS_OM: 'ilinca' };
  const ceas = (...a) => spawnSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), ...a], { cwd: loc, env, encoding: 'utf8' });
  const inc = ceas('incepe', 'delta/fisiere', '--oricum', '--json');
  assert.strictEqual(inc.status, 0, inc.stderr);
  assert.match(JSON.parse(inc.stdout).text || '', /./);
  // numele folderului merge și el, ca înainte
  const inch = ceas('incheie', 'founderos-proba-delta/fisiere', '--rezultat', 'reusita', '--rezumat', 'gata');
  assert.strictEqual(inch.status, 0, inch.stderr);
  // comanda merge pe ceasul adevărat: a doua zi după data procesului de probă, aceeași rulare e o recuperare
  assert.match(inch.stdout, /^Încheiat: founderos-proba-delta\/fisiere, (reusita|recuperata)/);
  // paza din cloud numește rularea cu id-ul și lasă încheierea scrisă oricum
  const l = R.incepe(loc, 'observa', { acum: ACUM, program: P, env: CLOUD });
  const { permise, refuzate } = actiuni.listaRularii(loc, l, P);
  const judeca = (command) => paza.decide({ tool_name: 'Bash', tool_input: { command }, cwd: loc }, { l, permise, refuzate, program: P, loc, acum: ACUM });
  assert.strictEqual(judeca('node .claude/founderos.js ceas incheie "delta/observa" --rezultat reusita --rezumat "gata"').decizie, null);
  assert.strictEqual(judeca('node .claude/founderos.js ceas incheie "founderos-proba-delta/observa" --rezultat reusita --rezumat "gata"').decizie, null);
  assert.match(judeca('node .claude/founderos.js ceas agent "delta/observa"').motiv, /incheie "delta\/observa"/);
  // un loc fără id: numele folderului, ca înainte
  const fara = path.join(temp('fos-cloudh-faraid-'), 'yobi');
  scrie(fara, { 'loc.yaml': 'fel: organizatie\n' });
  assert.strictEqual(R.idLoc(fara), 'yobi');
});

// ---------- Numele brut de unealtă în unelte_permise ----------

test('unelte_permise cu numele brut al unei unelte: nu e a contului, nu intră în rulare, iar verifica îl refuză limpede', () => {
  const { loc } = delta();
  const brut = 'mcp__claude_ai_Google_Calendar__list_events';
  scrie(loc, { 'operational/procese/fisiere/activitati/fisiere.md': activitate('fisiere', ['citire-fisiere', brut]) });
  const C = require('../nucleu/conectori');
  assert.strictEqual(C.areUnelteCont([brut]), false, 'împărțirea nu-l socotește unealtă a contului');
  assert.deepStrictEqual(C.pentruRulare([brut], C.alProgramului()), [], 'nu intră în lista rulării');
  const p = require('../nucleu/model').verifica(loc).filter((x) => x.includes(brut));
  assert.ok(p.some((x) => /e numele unei unelte, nu o acțiune; scrii acțiunea din harta conectorului \(de exemplu citeste-calendar\)/.test(x)), JSON.stringify(p));
  // în cloud nu ajunge la „sesiunea face rolul”: cere calculator, ca orice acțiune necunoscută
  assert.match(R.undeNuRuleaza(loc, require('../nucleu/model').activitate(loc, 'fisiere', 'fisiere'), CLOUD) || '', /așteaptă calculatorul/);
});

// ---------- Cum rulează o activitate în cloud (punctul 8) ----------

test('incepe în cloud: cu unelte ale contului face sesiunea rolul (limita de 9 minute); fără ele, agent', () => {
  const { loc } = delta();
  const l = R.incepe(loc, 'observa', { acum: ACUM, program: P, env: CLOUD });
  assert.strictEqual(l.prin, 'sesiune');
  assert.strictEqual(l.limita, new Date(ACUM.getTime() + 9 * 60000).toISOString());
  assert.deepStrictEqual(R.rulareaSesiunii(loc), R.lacat(loc));
  const { urmeazaInCloud, textProgramareCloud, MARCAJ } = require('../ceas');
  const t = urmeazaInCloud(loc, l, 'delta/observa');
  assert.match(t, /^Urmează: tu faci rolul\./);
  // 10 dec., pe viu: o tură pierdută pe o comandă legată cu „;”; se spune dinainte
  assert.match(t, /O singură comandă pe apel: paza refuză comenzile legate cu ; \| && sau >\./);
  assert.match(t, /node \.claude\/founderos\.js ceas incheie "delta\/observa" --rezultat/);
  assert.match(t, /fișa e `roluri\/observator\/fisa\.md`/);
  // ce primește agentul rolului, cu calea programului de aici, și textul rulării
  assert.ok(t.includes(`node "${P}/rol.js" observator`));
  assert.ok(t.includes(l.text));
  assert.doesNotMatch(t, /^name: /m, 'fără antetul asistentului');
  R.incheie(loc, 'observa', { rezultat: 'reusita', rezumat: 'gata', acum: ACUM });
  const f = R.incepe(loc, 'fisiere', { acum: ACUM, program: P, env: CLOUD });
  assert.strictEqual(f.prin, undefined);
  assert.strictEqual(f.limita, undefined);
  assert.match(urmeazaInCloud(loc, f, 'delta/fisiere'), /^Urmează: agent: node \.claude\/founderos\.js ceas agent "delta\/fisiere"/);
  // pe calculator, nicio schimbare: nicio sesiune care face rolul
  R.incheie(loc, 'fisiere', { rezultat: 'reusita', rezumat: 'gata', acum: ACUM });
  const pc = R.incepe(loc, 'observa', { acum: new Date(2026, 10, 12, 5, 30), program: P, env: { FOUNDEROS_CALCULATOR: 'desktop' }, oricum: true });
  assert.strictEqual(pc.prin, undefined);
  // mesajul programării din cloud: marcajul, lansatorul, cele două drumuri
  const m = textProgramareCloud();
  assert.ok(m.startsWith(`${MARCAJ}\n`));
  assert.match(m, /node \.claude\/founderos\.js ceas scadente/);
  assert.match(m, /„Urmează: agent”/);
  assert.match(m, /„Urmează: tu faci rolul”/);
  assert.ok(m.length < 1400, `scurt: ${m.length}`);
});

test('ceas.js în cloud: incepe spune drumul; agent refuză rularea făcută de sesiune', () => {
  const { loc } = delta();
  const env = { ...faraCloud(), FOUNDEROS_CALCULATOR: 'cloud', FOUNDEROS_OM: 'ilinca' };
  const out = execFileSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), 'incepe', 'delta/observa', '--oricum', '--json'], { cwd: loc, env, encoding: 'utf8' });
  assert.strictEqual(JSON.parse(out).urmeaza, 'sesiune');
  const a = spawnSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), 'agent', 'delta/observa'], { cwd: loc, env, encoding: 'utf8' });
  assert.strictEqual(a.status, 1);
  assert.match(a.stderr, /o face sesiunea/);
});

// ---------- Paza uneltelor (punctele 9 și 11) ----------

function cuRulare(unelte = ['citire-fisiere', 'citeste-email']) {
  const { loc } = delta();
  scrie(loc, { 'operational/procese/observa/activitati/observa.md': activitate('observa', unelte) });
  const l = R.incepe(loc, 'observa', { acum: ACUM, program: P, env: CLOUD });
  const { permise, refuzate } = actiuni.listaRularii(loc, l, P);
  const judeca = (tool_name, tool_input = {}, acum = ACUM) => paza.decide({ tool_name, tool_input, cwd: loc }, { l, permise, refuzate, program: P, loc, acum }).decizie;
  return { loc, l, permise, judeca };
}

test('paza uneltelor: lista e exact cea dată lui claude -p de ceas.js agent', () => {
  const { loc, l, permise } = cuRulare();
  const args = require('../ceas').argumenteRol(loc, l);
  const i = args.indexOf('--allowedTools');
  const j = args.indexOf('--disallowedTools');
  assert.deepStrictEqual(args.slice(i + 1, j > i ? j : args.indexOf('--model') > i ? args.indexOf('--model') : undefined), permise);
});

test('paza uneltelor: uneltele activității, cele de bază, conectorul contului (și cu numele din cloud); restul, refuzat', () => {
  const { loc, l, judeca } = cuRulare();
  assert.strictEqual(judeca('Read', { file_path: path.join(loc, 'loc.yaml') }), null);
  assert.strictEqual(judeca('Grep', { pattern: 'x' }), null);
  assert.strictEqual(judeca('Write', { file_path: path.join(loc, 'x.md') }), 'deny');
  assert.strictEqual(judeca('Edit', { file_path: path.join(loc, 'roluri', 'observator', 'caiet.md') }), null, 'notele zilei ale rolului');
  assert.strictEqual(judeca('Write', { file_path: path.join(loc, 'operational', 'cazuri', '2026', l.caz, 'nota.md') }), null, 'materialele cazului');
  assert.strictEqual(judeca('Write', { file_path: path.join(loc, 'operational', 'cazuri', '2026', 'alt-caz', 'nota.md') }), 'deny');
  assert.strictEqual(judeca('mcp__claude_ai_Gmail__search_threads'), null);
  assert.strictEqual(judeca('mcp__Gmail__search_threads'), null, 'numele din cloud, fără claude_ai_');
  assert.strictEqual(judeca('mcp__claude_ai_Gmail__send_message', { to: ['x@y.ro'] }), 'deny', 'trimiterea nu e a activității');
  assert.strictEqual(judeca('mcp__claude_ai_Google_Drive__search_files'), 'deny');
  assert.strictEqual(judeca('mcp__Google_Calendar__list_events'), 'deny');
  assert.strictEqual(judeca('WebSearch', { query: 'x' }), 'deny');
  assert.deepStrictEqual(paza.numele('mcp__Google_Calendar__list_events'), ['mcp__Google_Calendar__list_events', 'mcp__claude_ai_Google_Calendar__list_events']);
  // setul platformei
  for (const u of Object.keys(paza.PLATFORMA)) assert.strictEqual(judeca(u), null, u);
  assert.strictEqual(judeca('Skill', { skill: 'x' }), 'deny');
  assert.strictEqual(judeca('NotebookEdit', { notebook_path: path.join(loc, 'a.ipynb') }), 'deny');
});

test('paza uneltelor: comenzile, pe text, ca regula Bash(node "<program>/…":*)', () => {
  const { judeca } = cuRulare();
  const bash = (command) => judeca('Bash', { command });
  assert.strictEqual(bash(`node "${P}/task.js" bifeaza t-20261111-abcdefgh '{\\"versiune\\": 1, \\"pas\\": \\"p1\\"}'`), null);
  assert.strictEqual(bash('node .claude/founderos.js task arata t-20261111-abcdefgh'), null, 'prin lansator');
  assert.strictEqual(bash(`node ${P}/caz.js arata x`), null, 'și fără ghilimele');
  assert.strictEqual(bash(`node "${P}/consolidare.js" ce-e-nou`), null);
  assert.strictEqual(bash(`node "${P}/consolidare.js" instaleaza x`), 'deny', 'subcomanda care scrie în model');
  assert.strictEqual(bash(`node "${P}/model.js" verifica`), 'deny', 'nu e a rulării');
  assert.strictEqual(bash(`node "${P}/task.js" arata x; rm -rf .`), 'deny');
  assert.strictEqual(bash(`node "${P}/task.js" arata x && git push`), 'deny');
  assert.strictEqual(bash(`node "${P}/task.js" arata x | tee y`), 'deny');
  assert.strictEqual(bash(`node "${P}/task.js" arata x > y.md`), 'deny');
  assert.strictEqual(bash(`node "${P}/task.js" arata "$(cat .env)"`), 'deny');
  assert.strictEqual(bash('node "$CLAUDE_PROJECT_DIR/.claude/founderos.js" task arata x'), 'deny', 'fără variabile');
  assert.strictEqual(bash(`cd x && node "${P}/task.js" arata x`), 'deny');
  assert.strictEqual(bash('git status'), 'deny');
  assert.strictEqual(bash('node -e "1"'), 'deny');
  assert.strictEqual(judeca('PowerShell', { command: `node "${P}/task.js" arata x` }), null);
  // încheierea rulării: doar a ei
  assert.strictEqual(bash('node .claude/founderos.js ceas incheie "delta/observa" --rezultat reusita --rezumat "gata"'), null);
  assert.strictEqual(bash('node .claude/founderos.js ceas incheie "delta/altul" --rezultat reusita'), 'deny');
  assert.strictEqual(bash('node .claude/founderos.js ceas incepe "delta/fisiere"'), 'deny');
});

test('paza uneltelor: după limita de timp, doar încheierea; motivul spune ce unealtă și de ce', () => {
  const { l, judeca } = cuRulare();
  const dupa = new Date(Date.parse(l.limita) + 1000);
  assert.strictEqual(judeca('Read', { file_path: 'loc.yaml' }, dupa), 'deny');
  assert.strictEqual(judeca('ToolSearch', { query: 'x' }, dupa), 'deny');
  assert.strictEqual(judeca('Bash', { command: 'node .claude/founderos.js ceas incheie "delta/observa" --rezultat esuata --rezumat "timp"' }, dupa), null);
  const r = paza.decide({ tool_name: 'Write', tool_input: { file_path: 'x' } }, { l, permise: [], refuzate: [], program: P, loc: path.dirname(path.dirname(require.resolve('../ceas'))), acum: ACUM });
  assert.match(r.motiv, /unealta „Write” nu e printre uneltele activității/);
});

test('paza uneltelor ca hook: fără rulare făcută de sesiune nu oprește nimic; un subagent e judecat la fel', () => {
  const { loc } = delta();
  const hook = (intrare) => spawnSync(process.execPath, [path.join(PROGRAM, 'adaptoare', 'claude', 'paza-unelte.js')], { input: JSON.stringify({ cwd: loc, ...intrare }), encoding: 'utf8', env: { ...faraCloud(), CLAUDE_PROJECT_DIR: loc } });
  assert.strictEqual(hook({ tool_name: 'Write', tool_input: { file_path: 'x' } }).stdout, '', 'fără lacăt');
  R.incepe(loc, 'fisiere', { acum: new Date(), program: P, env: CLOUD, oricum: true });
  assert.strictEqual(hook({ tool_name: 'Write', tool_input: { file_path: 'x' } }).stdout, '', 'rularea o face asistentul, cu dontAsk');
  R.incheie(loc, 'fisiere', { rezultat: 'reusita', rezumat: 'gata' });
  R.incepe(loc, 'observa', { acum: new Date(), program: P, env: CLOUD, oricum: true });
  const x = JSON.parse(hook({ tool_name: 'Write', tool_input: { file_path: 'x' }, agent_id: 'a1', agent_type: 'general-purpose' }).stdout);
  assert.strictEqual(x.hookSpecificOutput.permissionDecision, 'deny');
  assert.strictEqual(hook({ tool_name: 'Read', tool_input: { file_path: 'loc.yaml' }, agent_id: 'a1' }).stdout, '');
});

test('paza pe destinatar, cât sesiunea face rolul: rulare fără om, cu semnul din uneltele activității', () => {
  const pe = require('../adaptoare/claude/paza-email');
  const trimite = (loc) => pe.ruleaza(JSON.stringify({ tool_name: 'mcp__Gmail__send_message', tool_input: { to: ['client@afara.ro'], subject: 's', body: 'b' }, permission_mode: 'auto', cwd: loc }), { ...faraCloud(), CLAUDE_PROJECT_DIR: loc });
  const fara = cuRulare(['citeste-email']);
  assert.match(trimite(fara.loc).iesire, /"permissionDecision":"deny".*într-o rulare fără om/);
  const cu = cuRulare(['citeste-email', 'trimite-email']);
  // Delta e o organizație: și cu trimite-email, doar destinatarilor ei la „permite” (10 dec.); lista pornește goală
  assert.match(trimite(cu.loc).iesire, /"permissionDecision":"deny".*doar destinatarilor organizației la „permite”.*client@afara\.ro nu e la „permite”/);
  require('../nucleu/destinatari').pune(cu.loc, { nume: 'Clientul', regula: 'permite', email: 'client@afara.ro' });
  const jurnal = temp('fos-jurnal-');
  const r = pe.ruleaza(JSON.stringify({ tool_name: 'mcp__Gmail__send_message', tool_input: { to: ['client@afara.ro'], subject: 's', body: 'b' }, permission_mode: 'auto', cwd: cu.loc }), { ...faraCloud(), CLAUDE_PROJECT_DIR: cu.loc, FOUNDEROS_CATRE_OM_DIR: jurnal });
  assert.doesNotMatch(r.iesire, /deny/);
  assert.match(fs.readFileSync(path.join(jurnal, 'fara-acord.jsonl'), 'utf8'), /"cui":\["Clientul"\]/);
  assert.deepStrictEqual(pe.semne(['trimite-email']), { FOUNDEROS_EMAIL_PERMIS: '1' });
});

// ---------- Sfârșitul (punctul 10) ----------

const rand = (o) => JSON.stringify(o);
function transcriere(dir, { cuModel }) {
  const f = path.join(dir, 's1.jsonl');
  const linii = [rand({ type: 'user', sessionId: 'c10ad000-0000-4000-8000-000000000001', cwd: dir, timestamp: '2026-11-11T03:30:00.000Z', message: { role: 'user', content: 'Ești ceasul founderOS.' } })];
  if (cuModel) linii.push(rand({ type: 'assistant', sessionId: 'c10ad000-0000-4000-8000-000000000001', timestamp: '2026-11-11T03:30:05.000Z', message: { role: 'assistant', content: [{ type: 'text', text: 'Am rulat.' }] } }));
  fs.writeFileSync(f, `${linii.join('\n')}\n`);
  return f;
}

test('sfârșitul în cloud: rularea rămasă se încheie „esuata”, cu motivul; conversația se păstrează doar dacă a lucrat modelul', () => {
  const { sfarsitInCloud } = require('../adaptoare/claude/hook');
  const { loc } = delta();
  const l = R.incepe(loc, 'observa', { acum: ACUM, program: P, env: CLOUD });
  // o rulare pornită de ceas (claude -p) nu încheie rularea ceasului
  const copil = sfarsitInCloud(loc, {}, { env: { ...CLOUD, FOUNDEROS_CEAS: '1' }, acum: ACUM });
  assert.strictEqual(copil.incheiata, null);
  assert.ok(R.lacat(loc));
  const dir = temp('fos-cloudh-transcrieri-');
  const r = sfarsitInCloud(loc, { transcript_path: transcriere(dir, { cuModel: true }) }, { env: CLOUD, acum: new Date(ACUM.getTime() + 60000) });
  assert.strictEqual(r.incheiata.rezultat, 'esuata');
  assert.strictEqual(r.incheiata.motiv, 'sesiunea s-a încheiat fără rezultat');
  assert.strictEqual(R.lacat(loc), null);
  assert.match(fs.readFileSync(path.join(loc, 'memorie', 'rulari', '2026-11.md'), 'utf8'), / · observa · esuata · \[task\][^\n]* · sesiunea s-a încheiat fără rezultat\n$/);
  assert.strictEqual(r.conversatii.length, 1);
  assert.ok(fs.existsSync(path.join(loc, r.conversatii[0])));
  assert.strictEqual(git(loc, 'status', '--porcelain'), '', 'totul salvat');
  // după limită, motivul o spune
  const z2 = new Date(2026, 10, 12, 5, 30);
  const l2 = R.incepe(loc, 'observa', { acum: z2, program: P, env: CLOUD });
  assert.strictEqual(sfarsitInCloud(loc, {}, { env: CLOUD, acum: new Date(Date.parse(l2.limita) + 1) }).incheiata.motiv, 'a depășit limita de timp');
  // o bătaie oprită de frână (fără model, fără rulare) nu scrie nimic
  const inainte = git(loc, 'rev-list', '--count', 'HEAD');
  const gol = sfarsitInCloud(loc, { transcript_path: transcriere(temp('fos-cloudh-transcrieri-'), { cuModel: false }) }, { env: CLOUD, acum: z2 });
  assert.deepStrictEqual([gol.incheiata, gol.conversatii, gol.sincronizare], [null, [], null]);
  assert.strictEqual(git(loc, 'rev-list', '--count', 'HEAD'), inainte);
  assert.ok(l);
});

test('pornirea în cloud: fără rădăcină, arhivă, uși sau pagină; doar contextul scurt și unirea pe rânduri', () => {
  const { pornireInCloud } = require('../adaptoare/claude/hook');
  const { loc } = delta({ unde: 'delta' });
  const t = pornireInCloud(loc);
  assert.match(t, /node \.claude\/founderos\.js <comanda>/);
  assert.match(fs.readFileSync(path.join(loc, '.gitattributes'), 'utf8'), /^memorie\/ceas-cloud\.md merge=union$/m);
  // ca hook, în cloud, iese repede și nu scrie fișiere generate
  const x = spawnSync(process.execPath, [path.join(PROGRAM, 'adaptoare', 'claude', 'hook.js'), 'start'], { input: JSON.stringify({ cwd: loc }), encoding: 'utf8', env: { ...faraCloud(), CLAUDE_CODE_REMOTE: 'true', CLAUDE_PROJECT_DIR: loc } });
  assert.strictEqual(x.status, 0);
  assert.match(x.stdout, /sesiune în cloud/);
  assert.ok(!fs.existsSync(path.join(loc, 'CLAUDE.md')));
  assert.ok(!fs.existsSync(path.join(path.dirname(loc), 'arhiva')));
});

// ---------- Semnul zilei (punctul 14) ----------

test('semnul zilei: un rând la prima bătaie din cloud a zilei, trimis pe GitHub; doar în cloud și cu comutatorul', () => {
  const { loc } = delta();
  assert.strictEqual(R.ultimaBataieCloud(loc), null);
  assert.strictEqual(R.semnulZilei(loc, { acum: ACUM, env: {} }), false, 'pe calculator, nimic');
  git(loc, 'add', '-A');
  git(loc, 'commit', '-q', '-m', 'inceput');
  const gol = `${loc}-github.git`;
  execFileSync('git', ['clone', '-q', '--bare', loc, gol], { stdio: 'ignore' });
  git(loc, 'remote', 'add', 'origin', gol);
  git(loc, 'fetch', '-q', 'origin');
  git(loc, 'branch', '-q', '--set-upstream-to=origin/main');
  const { semnulZilei } = require('../adaptoare/claude/frana');
  const s = semnulZilei(loc, { env: CLOUD, acum: ACUM });
  assert.ok(s && !['oprit', 'offline'].includes(s.rezultat), JSON.stringify(s));
  assert.strictEqual(R.ultimaBataieCloud(loc), ACUM.toISOString());
  assert.match(execFileSync('git', ['--git-dir', gol, 'show', 'main:memorie/ceas-cloud.md'], { encoding: 'utf8' }), new RegExp(`^- ${ACUM.toISOString().replace(/[.]/g, '\\.')}$`, 'm'));
  assert.strictEqual(semnulZilei(loc, { env: CLOUD, acum: new Date(ACUM.getTime() + 3600000) }), null, 'a doua bătaie a zilei nu scrie');
  const maine = new Date(2026, 10, 12, 0, 7);
  assert.strictEqual(R.semnulZilei(loc, { acum: maine, env: CLOUD }), true);
  assert.strictEqual(R.ultimaBataieCloud(loc), maine.toISOString());
  R.puneCeasInCloud(loc, false);
  assert.strictEqual(R.semnulZilei(loc, { acum: new Date(2026, 10, 13, 0, 7), env: CLOUD }), false, 'fără comutator, nimic');
});

// ---------- ceas.js cloud (punctul 13) ----------

test('ceas.js cloud: verificările, numele, ora, depozitul, mesajul și doar conectorii contului ceruți în cloud', () => {
  const { loc } = delta();
  git(loc, 'remote', 'add', 'origin', 'https://github.com/exemplu/delta.git');
  const { pregatireCloud, textProgramareCloud } = require('../ceas');
  const r = pregatireCloud(loc);
  assert.strictEqual(r.programare.nume, 'founderOS: ceasul Delta');
  assert.strictEqual(r.programare.cron, '7 * * * *');
  assert.deepStrictEqual(r.programare.depozite, ['https://github.com/exemplu/delta']);
  assert.strictEqual(r.programare.mesaj, textProgramareCloud());
  // „grupuri” cere WhatsApp, deci rulează pe calculator: conectorul lui nu intră
  assert.deepStrictEqual(r.programare.conectori.map((c) => [c.nume, c.conector, c.activitati.join()]), [['claude_ai_Gmail', 'Gmail', 'observa/observa']]);
  assert.strictEqual(r.verificari.find((v) => /GitHub$/.test(v.ce)).bine, true);
  assert.strictEqual(r.verificari.find((v) => /Lansatorul/.test(v.ce)).bine, false);
  assert.strictEqual(r.gata, false);
  // comutatorul e pornit: verificarea o spune, iar pasul lui nu mai e cerut (proba din 9 dec.)
  assert.strictEqual(r.verificari.find((v) => /^Comutatorul/.test(v.ce)).bine, true);
  assert.ok(!r.pasi.some((p) => /--cloud da/.test(p)), r.pasi.join('\n'));
  // modelul programării: unde nimeni n-a ales, „cel bun” (hotărârea lui Liviu, 10 dec.: programările din cloud, pe
  // Opus); rularea prin `agent` rămâne pe „cel ieftin”
  assert.strictEqual(r.programare.model, 'opus');
  assert.match(r.pasi[1], /modelul opus/);
  assert.strictEqual(R.modelulRularii(loc, { rol: 'operatiuni' }), 'sonnet', 'rularea prin asistent, neschimbată');
  assert.ok(!Object.hasOwn(r.programare, 'unelte'), 'fără listă de unelte');
  // cu modelul procesului, al lui
  scrie(loc, { 'operational/procese/observa/proces.md': proces('observa').replace('gazda:', 'model: haiku\ngazda:') });
  assert.strictEqual(pregatireCloud(loc).programare.model, 'haiku');
  // comutatorul oprit: pasul lui e cerut, fără să oprească pregătirea
  R.puneCeasInCloud(loc, false);
  const o = pregatireCloud(loc);
  assert.strictEqual(o.verificari.find((v) => /^Comutatorul/.test(v.ce)).bine, false);
  assert.ok(o.pasi.some((p) => /ceas\.js" ceas --cloud da --loc/.test(p)));
  assert.strictEqual(o.gata, r.gata);
  R.puneCeasInCloud(loc, true);
  const j = JSON.parse(execFileSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), 'cloud', '--loc', loc, '--json'], { encoding: 'utf8', env: faraCloud() }));
  assert.strictEqual(j.programare.nume, 'founderOS: ceasul Delta');
  const t = execFileSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), 'cloud', '--loc', loc], { encoding: 'utf8', env: faraCloud() });
  assert.match(t, /- conectorii: claude_ai_Gmail \(Gmail; pentru observa\/observa\)/);
  assert.ok(t.includes(textProgramareCloud()));
});

// Lecțiile din 10 dec. (pornirea pe locul personal al lui Liviu): accesul aplicației Claude de pe GitHub la depozit,
// comutatorul abia după programare, ștergerea programării de om, conectorii de calculator folosiți „dacă îi are”.
test('ceas.js cloud: pașii după 10 dec. și ce rulează în cloud fără conectorii de pe acest calculator', () => {
  const { r, loc } = delta({ cloud: null });
  git(loc, 'remote', 'add', 'origin', 'https://github.com/exemplu/delta.git');
  const { pregatireCloud } = require('../ceas');
  const o = pregatireCloud(loc);
  const gh = o.verificari.find((v) => /^Contul Claude e legat de GitHub/.test(v.ce));
  assert.match(gh.cum, /repo_access_denied/);
  assert.match(gh.cum, /https:\/\/github\.com\/settings\/installations → „Configure” la aplicația Claude → „Repository access” → adaugă depozitul locului → „Save”/);
  // ordinea: programarea, apoi comutatorul, apoi bătaia de probă cu jurnalul ei
  const iProg = o.pasi.findIndex((p) => /^Programarea/.test(p));
  const iCom = o.pasi.findIndex((p) => /--cloud da/.test(p));
  assert.ok(iProg >= 0 && iCom > iProg, o.pasi.join('\n'));
  assert.match(o.pasi[iCom], /abia după ce programarea există/);
  assert.match(o.pasi[iCom], /nu mai rulează nicăieri/);
  assert.match(o.pasi[iProg], /literă cu literă/);
  assert.match(o.pasi[o.pasi.length - 2], /îi citești jurnalul/);
  // 10 dec. (§19, 125): bătaia de pe calculator, pe la :25, cu minutul din cron ales după ora la care bate de fapt
  assert.match(o.pasi[o.pasi.length - 1], /^Bătaia de pe calculator, pe la minutul 25 \(10 dec\.\): programarea de acolo se pune să bată pe la minutul 25, .*întârziere fixă, de până la 15 minute, deci minutul din cron îl alegi după ora la care bate de fapt/);
  // Delta e o organizație fără `cont_agenti`: contul comun, al administratorului agenților (10 dec.)
  assert.strictEqual(o.programare.cont.fel, 'comun');
  assert.ok(o.deSpus.some((d) => /pe ceasul ei, în contul comun/.test(d) && /titularul rolului/.test(d)), o.deSpus.join('\n'));
  assert.ok(o.deSpus.some((d) => /destinatarii organizației la „permite”/.test(d)));
  assert.ok(!o.deSpus.some((d) => /placa asistentului/.test(d)), 'placa asistentului personal e a locului personal');
  assert.ok(o.deSpus.some((d) => /https:\/\/claude\.ai\/code\/routines/.test(d) && /--cloud nu/.test(d)));
  assert.strictEqual(o.faraInCloud, undefined, '10 dec. (§19, 135): nimic nu mai rulează în cloud „fără” un conector de pe calculator');
  // WhatsApp și Gmail-ul secundar instalate la om; „dimineata” citește emailul, „secundar” Gmail-ul secundar. Un
  // `unelte_daca_exista` rămas dintr-o formă veche nu mai dă WhatsApp (retras pe 10 dec., §19, 123)
  for (const id of ['whatsapp', 'gmail-secundar']) {
    for (const f of ['pachet.yaml', 'actiuni.yaml']) scrie(path.join(r, 'personal', 'conectori', id), { [f]: fs.readFileSync(path.join(PROGRAM, 'sabloane', 'conectori', id, f), 'utf8') });
  }
  scrie(loc, {
    'operational/procese/dimineata/proces.md': proces('dimineata'),
    'operational/procese/dimineata/activitati/dimineata.md': activitate('dimineata', ['citeste-email']).replace('unelte_permise:', 'unelte_daca_exista: [citeste-whatsapp]\nunelte_permise:'),
    'operational/procese/secundar/proces.md': proces('secundar'),
    'operational/procese/secundar/activitati/secundar.md': activitate('secundar', ['citeste-email-secundar']),
  });
  const x = pregatireCloud(loc);
  // S189: „secundar” cere calculator, deci nu e a programării; „dimineata” și „observa” rulează în cloud, doar cu Gmail-ul contului
  const unde = Object.fromEntries(require('../nucleu/ceas').undeRuleazaActivitatile(loc).map((y) => [y.proces, [y.unde, y.cere.join()]]));
  assert.deepStrictEqual([unde.secundar, unde.dimineata, unde.observa], [['calculator', 'Gmail secundar'], ['cloud', ''], ['cloud', '']]);
  assert.deepStrictEqual(x.programare.conectori.map((c) => [c.nume, c.activitati.sort().join()]), [['claude_ai_Gmail', 'dimineata/dimineata,observa/observa']]);
  const t = execFileSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), 'cloud', '--loc', loc], { encoding: 'utf8', env: faraCloud() });
  assert.match(t, /De spus omului, înainte de pornire:/);
  assert.doesNotMatch(t, /WhatsApp personal, care e doar pe acest calculator|doar dacă îl a|rulează fără/);
  // îndrumarea asistentului: un rând în fișă, care trimite la pagina din `indrumari/` (adusă la zi și în locurile
  // de dinainte), iar pagina, la comandă; harta o numește, ca s-o găsească și un loc cu fișa veche (10 dec.)
  const rol = path.join(PROGRAM, 'sabloane', 'om', 'loc', 'roluri', 'personal-asistent');
  const fisa = fs.readFileSync(path.join(rol, 'fisa.md'), 'utf8');
  assert.match(fisa, /Pornește ceasul în cloud pentru <loc>/);
  assert.match(fisa, /indrumari\/ceasul-in-cloud\.md/);
  const pagina = fs.readFileSync(path.join(rol, 'indrumari', 'ceasul-in-cloud.md'), 'utf8');
  assert.match(pagina, /ceas\.js cloud --loc/);
  assert.ok(pagina.indexOf('Faci programarea') < pagina.indexOf('--cloud da'), 'programarea, înaintea comutatorului');
  assert.match(fs.readFileSync(path.join(PROGRAM, 'nucleu', 'harta.js'), 'utf8'), /ceasul-in-cloud\.md/);
});

// Locul cu depozitul lui (un depozit gol, local, în locul celui de pe GitHub), urmărit: comutatorul poate ajunge acolo.
function cuDepozit(loc) {
  git(loc, 'commit', '-q', '--allow-empty', '-m', 'inceput');
  const gol = `${loc}-depozit.git`;
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', gol], { stdio: 'ignore' });
  git(loc, 'remote', 'add', 'origin', gol);
  git(loc, 'push', '-q', '-u', 'origin', 'main');
  return gol;
}

test('146b, 10: comutatorul care nu ajunge pe GitHub se dă înapoi în loc.yaml, iar omul află de ce', () => {
  const { r, loc } = delta({ cloud: null });
  cuDepozit(loc);
  git(loc, 'remote', 'set-url', 'origin', path.join(r, 'nu-exista.git'));
  const x = spawnSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), 'ceas', '--cloud', 'da', '--loc', loc], { encoding: 'utf8', env: faraCloud() });
  assert.strictEqual(x.status, 1, x.stdout + x.stderr);
  assert.match(x.stdout, /^Ceasul din cloud NU e pornit pentru delta\. Trimiterea pe GitHub n-a mers: .* Comutatorul a rămas „nu”/);
  assert.strictEqual(R.ceasInCloud(loc), false);
  assert.doesNotMatch(fs.readFileSync(path.join(loc, '.claude', 'settings.json'), 'utf8'), /hook paza-unelte/, 'setările, date înapoi și ele');
  assert.strictEqual(git(loc, 'status', '--porcelain', '--', 'loc.yaml', '.claude/settings.json'), '', 'întoarcerea e comisă');
  // fără depozit deloc: „da” se dă înapoi (cloudul n-are de unde-l citi), „nu” rămâne
  const f = delta({ cloud: 'da' }).loc;
  const { comuta } = require('../ceas');
  assert.deepStrictEqual([comuta(f, false).pus, R.ceasInCloud(f)], ['nu', false]);
  const d = comuta(f, true);
  assert.deepStrictEqual([d.pus, d.ajuns, R.ceasInCloud(f)], ['nu', false, false]);
});

test('ceas.js ceas --cloud da: comutatorul, paza uneltelor și lansatorul, comise doar ele', () => {
  const { loc } = delta({ cloud: null });
  const gol = cuDepozit(loc);
  scrie(loc, { 'nesalvat.md': 'lucrul omului\n' });
  // și lista rulărilor de până acum, nesalvată: din cloud vin rânduri în același fișier (raportul 141)
  scrie(loc, { 'memorie/rulari/2026-12.md': '# Rulările ceasului, 2026-12\n\n- 2026-12-06T02:00:00.000Z · consolidare · sarita · nimic nou\n' });
  execFileSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), 'ceas', '--cloud', 'da', '--loc', loc], { encoding: 'utf8', env: faraCloud() });
  assert.strictEqual(R.ceasInCloud(loc), true);
  const comise = git(loc, 'show', '--name-only', '--format=', 'HEAD').split('\n').sort();
  assert.deepStrictEqual(comise, ['.claude/founderos.js', '.claude/settings.json', '.gitattributes', 'loc.yaml', 'memorie/rulari/2026-12.md']);
  assert.match(git(loc, 'status', '--porcelain'), /nesalvat\.md/);
  assert.match(fs.readFileSync(path.join(loc, '.claude', 'settings.json'), 'utf8'), /hook paza-unelte/);
  assert.match(execFileSync('git', ['show', 'main:loc.yaml'], { cwd: gol, encoding: 'utf8' }), /^ceas_in_cloud: da/m, 'a ajuns pe depozit');
});
