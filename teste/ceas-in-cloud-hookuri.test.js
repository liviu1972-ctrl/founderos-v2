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
  assert.match(t, /node \.claude\/founderos\.js ceas incheie "delta\/observa" --rezultat/);
  assert.match(t, /fișa e `roluri\/observator\/fisa\.md`/);
  // ce primește agentul rolului, cu calea programului de aici, și textul rulării
  assert.ok(t.includes(`node "${P}/rol.js" observator`));
  assert.ok(t.includes(l.text));
  assert.doesNotMatch(t, /^name: /m, 'fără antetul agentului');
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
  assert.strictEqual(hook({ tool_name: 'Write', tool_input: { file_path: 'x' } }).stdout, '', 'rularea o face agentul, cu dontAsk');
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
  assert.doesNotMatch(trimite(cu.loc).iesire, /deny/);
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
  assert.match(r.pasi[2], /ceas\.js" ceas --cloud da --loc/);
  const j = JSON.parse(execFileSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), 'cloud', '--loc', loc, '--json'], { encoding: 'utf8', env: faraCloud() }));
  assert.strictEqual(j.programare.nume, 'founderOS: ceasul Delta');
  const t = execFileSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), 'cloud', '--loc', loc], { encoding: 'utf8', env: faraCloud() });
  assert.match(t, /- conectorii: claude_ai_Gmail \(Gmail; pentru observa\/observa\)/);
  assert.ok(t.includes(textProgramareCloud()));
});

test('ceas.js ceas --cloud da: comutatorul, paza uneltelor și lansatorul, comise doar ele', () => {
  const { loc } = delta({ cloud: null });
  scrie(loc, { 'nesalvat.md': 'lucrul omului\n' });
  execFileSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), 'ceas', '--cloud', 'da', '--loc', loc], { encoding: 'utf8', env: faraCloud() });
  assert.strictEqual(R.ceasInCloud(loc), true);
  const comise = git(loc, 'show', '--name-only', '--format=', 'HEAD').split('\n').sort();
  assert.deepStrictEqual(comise, ['.claude/founderos.js', '.claude/settings.json', '.gitattributes', 'loc.yaml']);
  assert.match(git(loc, 'status', '--porcelain'), /nesalvat\.md/);
  assert.match(fs.readFileSync(path.join(loc, '.claude', 'settings.json'), 'utf8'), /hook paza-unelte/);
});
