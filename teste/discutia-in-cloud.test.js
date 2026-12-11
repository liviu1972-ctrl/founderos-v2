'use strict';
// Discuția omului în cloud (§8 „Discuția omului în cloud”, 11 dec.): sesiunea pornită de om din Claude Code pe web, pe o
// ramură a platformei, cu identitatea platformei în Git-ul global și cu verificarea ei la sfârșitul fiecărui răspuns.
// A: locul trece pe ramura principală; B: autorul e omul, cel care comite e platforma; C: sesiunea ceasului se
// deosebește de discuția omului prin semnul pus de frână; D: salvarea de la sfârșitul răspunsului (`hook stop`);
// E: commitul unei operații pleacă pe loc pe GitHub; G: salvarea după fiecare unealtă care scrie (`hook dupa-unealta`);
// H: emailul omului se îndreaptă în clonă. „GitHub” e un depozit gol local; identitatea platformei vine dintr-un
// GIT_CONFIG_GLOBAL temporar, nu din configurația calculatorului.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
const P = PROGRAM.replace(/\\/g, '/');
process.env.FOUNDEROS_CLAUDE_HOME = temp('fos-discutia-claude-');
// identitatea „platformei”, ca în /root/.gitconfig din cloud (fără semnare: aici nu e cheia platformei)
const GLOBAL = path.join(temp('fos-discutia-global-'), 'gitconfig');
fs.writeFileSync(GLOBAL, '[user]\n\tname = Claude\n\temail = noreply@anthropic.com\n[commit]\n\tgpgsign = false\n');
process.env.GIT_CONFIG_GLOBAL = GLOBAL;
process.env.GIT_CONFIG_NOSYSTEM = '1';
for (const k of ['GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL', 'FOUNDEROS_OM', 'FOUNDEROS_CALCULATOR', 'FOUNDEROS_CEAS']) delete process.env[k];

const R = require('../nucleu/ceas');
const S = require('../nucleu/sincronizare');
const { pregateste } = require('../adaptoare/claude/clona');
const H = require('../adaptoare/claude/hook');
const F = require('../adaptoare/claude/frana');

const CLOUD = { ...process.env, FOUNDEROS_CALCULATOR: 'cloud' };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const gh = (gol, ...a) => execFileSync('git', ['--git-dir', gol, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const cine = (cwd, ref = 'HEAD') => git(cwd, 'log', '-1', '--format=%an|%ae|%cn|%ce', ref);

// Procesul `cuMediu` cu FOUNDEROS_CALCULATOR dat, pentru nucleul care citește mediul procesului (salveazaCai).
function cuMediu(calculator, fn) {
  const vechi = process.env.FOUNDEROS_CALCULATOR;
  process.env.FOUNDEROS_CALCULATOR = calculator;
  try { return fn(); } finally { if (vechi === undefined) delete process.env.FOUNDEROS_CALCULATOR; else process.env.FOUNDEROS_CALCULATOR = vechi; }
}
// Ce scrie o funcție pe stderr.
function stderrDin(fn) {
  const scrie = process.stderr.write;
  let text = '';
  process.stderr.write = (x) => { text += x; return true; };
  try { fn(); } finally { process.stderr.write = scrie; }
  return text;
}

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}

const activitate = (id) => `---\nid: ${id}\ntitlu: "${id}"\nrol: observator\nfel_de_lucru: autonom\nunelte_permise: [citire-fisiere]\n---\n\n## Procedura\n\nNimic în afară.\n`;
const proces = (id) => `---\nid: ${id}\ntitlu: "${id}"\nstare: activ\ncreat_la: ${new Date(2026, 10, 1).toISOString()}\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  fereastra: noaptea\ngazda: organizatie\nactivitati: [${id}]\n---\n`;

// Delta, a Ilincăi Marin, pe „GitHub”; clona din cloud stă pe ramura platformei `claude/discutie`, care urmărește
// `origin/claude/discutie` (referința există local, ramura încă nu e pe GitHub), ca în proba din 11 dec.
function inCloud({ ramura = 'claude/discutie' } = {}) {
  const r = temp('fos-discutia-');
  const sursa = path.join(r, 'sursa');
  scrie(sursa, {
    'loc.yaml': 'id: delta\nnume: "Delta"\nfel: organizatie\nadmin_agenti: ilinca\nceas_in_cloud: da\n',
    'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n    email: [ilinca@delta.test]\n',
    'roluri/observator/fisa.md': '---\nid: observator\ntitular: ilinca\n---\n',
    'operational/procese/observa/proces.md': proces('observa'),
    'operational/procese/observa/activitati/observa.md': activitate('observa'),
    'nota.md': 'început\n',
  });
  git(sursa, 'init', '-q', '-b', 'main');
  git(sursa, 'add', '-A');
  git(sursa, 'commit', '-q', '-m', 'început');
  const gol = path.join(r, 'github.git');
  execFileSync('git', ['clone', '-q', '--bare', sursa, gol], { stdio: 'ignore' });
  git(sursa, 'remote', 'add', 'origin', gol);
  const loc = path.join(r, 'organizatii', 'delta');
  execFileSync('git', ['clone', '-q', gol, loc], { stdio: 'ignore' });
  if (ramura) {
    git(loc, 'checkout', '-q', '-b', ramura);
    git(loc, 'update-ref', `refs/remotes/origin/${ramura}`, 'HEAD');
    git(loc, 'config', `branch.${ramura}.remote`, 'origin');
    git(loc, 'config', `branch.${ramura}.merge`, `refs/heads/${ramura}`);
  }
  return { r, sursa, gol, loc };
}
// Un coleg (sau calculatorul) trimite un commit pe main, pe GitHub.
function peGitHub(sursa, rel, text) {
  git(sursa, 'pull', '-q', '--no-rebase', 'origin', 'main');
  scrie(sursa, { [rel]: text });
  git(sursa, 'add', '-A');
  git(sursa, 'commit', '-q', '-m', `colegul: ${rel}`);
  git(sursa, 'push', '-q', 'origin', 'main');
  return git(sursa, 'rev-parse', 'HEAD');
}

// ---------- A: tot pe ramura principală ----------

test('A: de pe ramura platformei, fără commituri proprii, locul trece pe main la zi, cu fișierele nesalvate purtate', () => {
  const { sursa, gol, loc } = inCloud();
  const nou = peGitHub(sursa, 'de-la-coleg.md', 'x\n');
  fs.writeFileSync(path.join(loc, 'ciorna.md'), 'scrisă de mână\n');
  fs.appendFileSync(path.join(loc, 'nota.md'), 'schimbat aici\n');
  const o = pregateste(loc, CLOUD);
  assert.deepStrictEqual(o.ramura, { ramura: 'main', din: 'claude/discutie', unit: false });
  assert.strictEqual(git(loc, 'symbolic-ref', '--short', 'HEAD'), 'main');
  assert.strictEqual(git(loc, 'rev-parse', 'HEAD'), nou);
  assert.strictEqual(git(loc, 'rev-parse', '--abbrev-ref', '@{u}'), 'origin/main');
  assert.strictEqual(fs.readFileSync(path.join(loc, 'ciorna.md'), 'utf8'), 'scrisă de mână\n');
  assert.match(fs.readFileSync(path.join(loc, 'nota.md'), 'utf8'), /schimbat aici/);
  // a doua chemare (fiecare hook trece pe aici) nu mai face nimic
  assert.strictEqual(pregateste(loc, CLOUD).ramura, null);
  assert.strictEqual(gh(gol, 'rev-parse', 'main'), nou);
  // pe calculator, nimic
  assert.strictEqual(pregateste(loc, { ...process.env, FOUNDEROS_CALCULATOR: 'desktop' }), null);
});

test('A: cu un commit propriu pe ramura platformei, locul trece pe main și unește commitul, ca platforma', () => {
  const { sursa, loc } = inCloud();
  scrie(loc, { 'din-sesiune.md': 'scris în sesiune\n' });
  git(loc, 'add', '-A');
  git(loc, 'commit', '-q', '-m', 'commitul sesiunii');
  const propriu = git(loc, 'rev-parse', 'HEAD');
  const nou = peGitHub(sursa, 'de-la-coleg.md', 'x\n');
  const o = pregateste(loc, CLOUD);
  assert.deepStrictEqual(o.ramura, { ramura: 'main', din: 'claude/discutie', unit: true });
  assert.strictEqual(git(loc, 'symbolic-ref', '--short', 'HEAD'), 'main');
  assert.strictEqual(git(loc, 'merge-base', '--is-ancestor', propriu, 'HEAD'), '');
  assert.strictEqual(git(loc, 'merge-base', '--is-ancestor', nou, 'HEAD'), '');
  assert.ok(fs.existsSync(path.join(loc, 'din-sesiune.md')) && fs.existsSync(path.join(loc, 'de-la-coleg.md')));
  // commitul de unire: autorul e omul, cel care comite e platforma (identitatea s-a pus înaintea trecerii)
  assert.strictEqual(cine(loc), 'Ilinca Marin|ilinca@delta.test|Claude|noreply@anthropic.com');
});

test('A: fără GitHub, locul rămâne pe ramura lui, cu un rând', () => {
  const { r, loc } = inCloud();
  git(loc, 'remote', 'set-url', 'origin', path.join(r, 'nu-exista.git'));
  let o;
  const err = stderrDin(() => { o = pregateste(loc, CLOUD); });
  assert.strictEqual(o.ramura, null);
  assert.strictEqual(git(loc, 'symbolic-ref', '--short', 'HEAD'), 'claude/discutie');
  assert.match(err, /ramura principală nu s-a putut aduce de pe GitHub; locul rămâne pe ramura claude\/discutie/);
});

test('A: o unire în conflict se anulează: locul rămâne pe ramura veche, cu commitul, nimic pierdut', () => {
  const { sursa, gol, loc } = inCloud();
  fs.writeFileSync(path.join(loc, 'nota.md'), 'varianta din sesiune\n');
  git(loc, 'commit', '-qam', 'nota, în sesiune');
  const propriu = git(loc, 'rev-parse', 'HEAD');
  const nou = peGitHub(sursa, 'nota.md', 'varianta colegului\n');
  let o;
  const err = stderrDin(() => { o = pregateste(loc, CLOUD); });
  assert.strictEqual(o.ramura, null);
  assert.strictEqual(git(loc, 'symbolic-ref', '--short', 'HEAD'), 'claude/discutie');
  assert.strictEqual(git(loc, 'rev-parse', 'HEAD'), propriu);
  assert.strictEqual(fs.readFileSync(path.join(loc, 'nota.md'), 'utf8'), 'varianta din sesiune\n');
  assert.ok(!fs.existsSync(path.join(loc, '.git', 'MERGE_HEAD')));
  assert.strictEqual(git(loc, 'status', '--porcelain'), '');
  assert.strictEqual(gh(gol, 'rev-parse', 'main'), nou, 'GitHub neatins');
  assert.match(err, /commiturile de pe ramura claude\/discutie nu s-au putut uni în main .*locul a rămas pe claude\/discutie, cu ele/);
});

// ---------- B: autorul e omul, cel care comite e platforma ----------

test('B: commiturile programului au autorul omul și pe cel care comite platforma; un autor dat rămâne', () => {
  const { loc } = inCloud({ ramura: null });
  const o = pregateste(loc, CLOUD);
  assert.deepStrictEqual(o.identitate, { nume: 'Ilinca Marin', email: 'ilinca@delta.test' });
  assert.deepStrictEqual(o.comite, { nume: 'Claude', email: 'noreply@anthropic.com' });
  assert.strictEqual(git(loc, 'config', '--local', 'committer.email'), 'noreply@anthropic.com');
  // omul de aici rămâne omul (de el depind plasa regulilor, memoria organizației)
  assert.strictEqual(require('../nucleu/om').omulDeAici(loc).om, 'ilinca');
  cuMediu('desktop', () => {
    scrie(loc, { 'a.md': 'a\n' });
    assert.strictEqual(S.salveazaCai(loc, 'a', ['a.md']), true);
    assert.strictEqual(cine(loc), 'Ilinca Marin|ilinca@delta.test|Claude|noreply@anthropic.com');
    scrie(loc, { 'b.md': 'b\n' });
    S.salveazaCai(loc, 'b', ['b.md'], { autor: 'Tudor Pavel <tudor@delta.test>' });
    assert.strictEqual(cine(loc), 'Tudor Pavel|tudor@delta.test|Claude|noreply@anthropic.com');
  });
  // a doua oară nu mai pune nimic; fără identitate globală, nimic
  assert.strictEqual(require('../nucleu/om').comitePlatforma(loc, CLOUD), null);
  const gol = path.join(temp('fos-discutia-fara-'), 'gitconfig');
  fs.writeFileSync(gol, '');
  const { loc: alt } = inCloud({ ramura: null });
  assert.strictEqual(require('../nucleu/om').comitePlatforma(alt, { ...CLOUD, GIT_CONFIG_GLOBAL: gol }), null);
});

// ---------- C și D: sesiunea ceasului și discuția omului ----------

const rand = (o) => JSON.stringify(o);
function transcriere(dir, sesiune, text = 'Bună, ce am azi?') {
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, `${sesiune}.jsonl`);
  fs.writeFileSync(f, `${[
    rand({ type: 'user', sessionId: sesiune, cwd: dir, timestamp: '2026-12-11T09:00:00.000Z', message: { role: 'user', content: text } }),
    rand({ type: 'assistant', sessionId: sesiune, timestamp: '2026-12-11T09:00:05.000Z', message: { role: 'assistant', content: [{ type: 'text', text: 'Iată.' }] } }),
  ].join('\n')}\n`);
  return f;
}
const ACUM = new Date(2026, 10, 11, 5, 30);

test('C: frâna pune semnul sesiunii ceasului doar în cloud; sesiunea e a ceasului doar cu id-ul din semn', () => {
  const { loc } = inCloud({ ramura: null });
  assert.strictEqual(F.puneSemnulCeasului(loc, 'ceas-1', { ...process.env, FOUNDEROS_CALCULATOR: 'desktop' }), false, 'pe calculator, nimic');
  assert.ok(!fs.existsSync(path.join(loc, '.git', F.SEMN_CEAS)));
  // ca hook: mesajul ceasului, oprit de frână (nimic de rulat), lasă semnul; din subfolderul locului, tot în loc
  const x = spawnSync(process.execPath, [path.join(PROGRAM, 'adaptoare', 'claude', 'frana.js')], { input: JSON.stringify({ prompt: F.MARCAJ, session_id: 'ceas-1', permission_mode: 'auto' }), encoding: 'utf8', env: { ...CLOUD, CLAUDE_PROJECT_DIR: path.join(loc, 'roluri') } });
  assert.strictEqual(x.status, 0, x.stderr);
  assert.strictEqual(fs.readFileSync(path.join(loc, '.git', F.SEMN_CEAS), 'utf8'), 'ceas-1');
  // un mesaj al omului nu-l atinge
  spawnSync(process.execPath, [path.join(PROGRAM, 'adaptoare', 'claude', 'frana.js')], { input: JSON.stringify({ prompt: 'Bună', session_id: 'om-1' }), encoding: 'utf8', env: { ...CLOUD, CLAUDE_PROJECT_DIR: loc } });
  assert.strictEqual(fs.readFileSync(path.join(loc, '.git', F.SEMN_CEAS), 'utf8'), 'ceas-1');
  assert.strictEqual(F.eSesiuneaCeasului(loc, { session_id: 'ceas-1' }, CLOUD), true);
  assert.strictEqual(F.eSesiuneaCeasului(loc, { session_id: 'om-1' }, CLOUD), false);
  assert.strictEqual(F.eSesiuneaCeasului(loc, {}, CLOUD), true, 'fără id, ca înainte');
  assert.strictEqual(F.eSesiuneaCeasului(loc, { session_id: 'om-1' }, { ...CLOUD, FOUNDEROS_CEAS: '1' }), true, 'rularea pornită de ceas');
});

test('C și D: în sesiunea ceasului, `stop` nu face nimic, iar sfârșitul e ca înainte', () => {
  const { loc } = inCloud({ ramura: null });
  pregateste(loc, CLOUD);
  F.puneSemnulCeasului(loc, 'ceas-1', CLOUD);
  const dir = temp('fos-discutia-transcrieri-');
  const inainte = git(loc, 'rev-parse', 'HEAD');
  scrie(loc, { 'scris-de-rulare.md': 'x\n' });
  assert.strictEqual(H.stopInCloud(loc, { hook_event_name: 'Stop', session_id: 'ceas-1', transcript_path: transcriere(dir, 'ceas-1') }, { env: CLOUD }), null);
  assert.strictEqual(git(loc, 'rev-parse', 'HEAD'), inainte);
  fs.rmSync(path.join(loc, 'scris-de-rulare.md'));
  // sfârșitul sesiunii ceasului încheie rularea rămasă, ca azi
  R.incepe(loc, 'observa', { acum: ACUM, program: P, env: CLOUD });
  const e = H.sfarsitInCloud(loc, { session_id: 'ceas-1', transcript_path: transcriere(dir, 'ceas-1') }, { env: CLOUD, acum: new Date(ACUM.getTime() + 60000) });
  assert.strictEqual(e.incheiata && e.incheiata.rezultat, 'esuata');
  assert.match(git(loc, 'log', '-1', '--format=%s'), /^Rularea ceasului: delta\/observa, esuata/);
});

test('C și D: în discuția omului, `stop` salvează și trimite în main „Conversația din …”, iar rularea în lucru rămâne', () => {
  const { gol, loc } = inCloud();
  pregateste(loc, CLOUD);
  F.puneSemnulCeasului(loc, 'ceas-1', CLOUD);
  R.incepe(loc, 'observa', { acum: ACUM, program: P, env: CLOUD });
  const dir = temp('fos-discutia-transcrieri-');
  // fișiere scrise de mână, cum le lasă un răspuns
  scrie(loc, { 'clienti/ciorna.md': 'ciorna\n' });
  fs.appendFileSync(path.join(loc, 'nota.md'), 'adăugat\n');
  const o = H.stopInCloud(loc, { hook_event_name: 'Stop', session_id: 'om-1', transcript_path: transcriere(dir, 'om-1'), stop_hook_active: true }, { env: CLOUD });
  assert.ok(o && o.conversatii.length === 1, JSON.stringify(o));
  assert.ok(['sincronizat', 'la-zi'].includes(o.sincronizare.rezultat), JSON.stringify(o.sincronizare));
  assert.strictEqual(git(loc, 'symbolic-ref', '--short', 'HEAD'), 'main');
  assert.strictEqual(gh(gol, 'rev-parse', 'main'), git(loc, 'rev-parse', 'HEAD'), 'pe GitHub, în main');
  assert.match(gh(gol, 'log', '-1', '--format=%s', 'main'), /^Conversația din \d{4}-\d{2}-\d{2}, Ilinca Marin$/);
  assert.strictEqual(cine(loc), 'Ilinca Marin|ilinca@delta.test|Claude|noreply@anthropic.com');
  // ce verifică platforma: nimic nesalvat, nimic neurmărit, nimic netrimis
  assert.strictEqual(git(loc, 'status', '--porcelain'), '');
  assert.strictEqual(git(loc, 'rev-list', '--count', 'HEAD', '--not', '--remotes'), '0');
  assert.ok(R.lacat(loc), 'rularea ceasului rămâne în lucru');
  assert.ok(gh(gol, 'show', 'main:clienti/ciorna.md'));
  // sfârșitul discuției: nicio rulare încheiată, conversația salvată ca pe calculator
  const e = H.sfarsitInCloud(loc, { session_id: 'om-1', transcript_path: transcriere(dir, 'om-1', 'Mulțumesc') }, { env: CLOUD, acum: new Date(ACUM.getTime() + 60000) });
  assert.strictEqual(e.incheiata, null);
  assert.strictEqual(e.omul, true);
  assert.ok(R.lacat(loc));
  assert.match(gh(gol, 'log', '-1', '--format=%s', 'main'), /^Conversația din .*, Ilinca Marin$/);
  // chemat de mână, fără intrarea unui hook: salvează la fel
  scrie(loc, { 'dupa.md': 'x\n' });
  const x = spawnSync(process.execPath, [path.join(PROGRAM, 'adaptoare', 'claude', 'hook.js'), 'stop'], { input: '', encoding: 'utf8', env: { ...CLOUD, CLAUDE_PROJECT_DIR: loc } });
  assert.strictEqual(x.status, 0, x.stderr);
  assert.strictEqual(x.stdout, '', 'nimic pe stdout');
  assert.ok(gh(gol, 'show', 'main:dupa.md'));
});

// ---------- D: lansatorul și setările ----------

test('D: lansatorul iese pe loc la `stop` pe calculator; în cloud îl dă programului; setările vechi primesc Stop la regenerare', () => {
  const { genereaza, scrieLansatorul } = require('../adaptoare/claude/genereaza');
  const r = temp('fos-discutia-lansator-');
  scrie(path.join(r, 'program'), {
    'ceas.js': '',
    'adaptoare/claude/hook.js': "process.stdin.resume(); process.stdin.on('end', () => process.exit(7));\n",
  });
  const loc = path.join(r, 'personal');
  scrie(loc, { 'loc.yaml': 'fel: personal\n' });
  process.env.FOUNDEROS_ADRESA_PROGRAM = 'https://github.com/exemplu/founderos-v2';
  try { scrieLansatorul(loc); } finally { delete process.env.FOUNDEROS_ADRESA_PROGRAM; }
  const L = path.join(loc, '.claude', 'founderos.js');
  const faraCloud = { ...process.env };
  delete faraCloud.FOUNDEROS_CALCULATOR;
  const pc = spawnSync(process.execPath, [L, 'hook', 'stop'], { input: '{}', encoding: 'utf8', env: faraCloud });
  assert.deepStrictEqual([pc.status, pc.stdout], [0, '']);
  assert.strictEqual(spawnSync(process.execPath, [L, 'hook', 'stop'], { input: '{}', encoding: 'utf8', env: { ...faraCloud, FOUNDEROS_CALCULATOR: 'cloud' } }).status, 7);
  // un loc cu setările de dinainte primește intrarea Stop, prin lansator, cu limita de 60 s
  const { loc: d } = inCloud({ ramura: null });
  scrie(d, { '.claude/settings.json': JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.claude/founderos.js" hook start' }] }] } }) });
  genereaza(d);
  const s = JSON.parse(fs.readFileSync(path.join(d, '.claude', 'settings.json'), 'utf8'));
  assert.deepStrictEqual(s.hooks.Stop, [{ hooks: [{ type: 'command', timeout: 60, command: 'node "$CLAUDE_PROJECT_DIR/.claude/founderos.js" hook stop' }] }]);
  assert.match(fs.readFileSync(path.join(d, '.claude', 'founderos.js'), 'utf8'), /stop: \['hook\.js', 'stop'\]/);
});

test('F: pornirea în cloud spune ramura, salvarea programului și ce face sesiunea cu mesajul platformei', () => {
  const { loc } = inCloud({ ramura: null });
  const t = H.pornireInCloud(loc);
  assert.match(t, /ramura principală/);
  assert.match(t, /nu faci commit, nu rescrii niciun commit, nu împingi nimic de mână/);
  assert.match(t, /node \.claude\/founderos\.js hook stop < \/dev\/null/);
  assert.ok(t.length < require('../nucleu/trepte').MARGINI.contextPornire);
  // G și proba din 11 dec.: salvarea după fiecare unealtă; dacă mesajul tot apare, un singur cuvânt
  assert.match(t, /după fiecare unealtă care scrie și la sfârșitul fiecărui răspuns/);
  assert.match(t, /nu-ți repeți răspunsul, nu adaugi explicații/);
  assert.match(t, /verifici o dată cu `git status -sb`/);
  assert.match(t, /închei cu un singur cuvânt: „Salvat\.”/);
});

// ---------- E: operațiile contractului trimit pe loc, în cloud ----------

test('E: în cloud, commitul unei operații a contractului e pe GitHub; pe calculator, nu; refuzat, operația reușește oricum', () => {
  const C = require('../nucleu/contract');
  const { sursa, gol, loc } = inCloud({ ramura: null });
  pregateste(loc, CLOUD);
  const ILINCA = { de: 'om:ilinca' };
  const nor = cuMediu('cloud', () => C.executa(loc, 'task.creeaza', { titlu: 'Sună furnizorul', responsabil: 'om:ilinca' }, ILINCA));
  assert.ok(nor.element, JSON.stringify(nor.eroare));
  assert.strictEqual(gh(gol, 'rev-parse', 'main'), git(loc, 'rev-parse', 'HEAD'), 'pe GitHub');
  assert.strictEqual(git(loc, 'rev-list', '--count', 'HEAD', '--not', '--remotes'), '0', 'verificarea platformei n-are ce spune');
  const calc = cuMediu('desktop', () => C.executa(loc, 'task.creeaza', { titlu: 'Pe calculator', responsabil: 'om:ilinca' }, ILINCA));
  assert.ok(calc.element);
  assert.notStrictEqual(gh(gol, 'rev-parse', 'main'), git(loc, 'rev-parse', 'HEAD'), 'pe calculator trimite sincronizarea');
  // GitHub a mers mai departe: trimiterea e refuzată, operația reușește, commitul rămâne pentru sincronizare
  git(loc, 'push', '-q', 'origin', 'HEAD');
  peGitHub(sursa, 'de-la-coleg.md', 'x\n');
  const refuzat = cuMediu('cloud', () => C.executa(loc, 'task.creeaza', { titlu: 'Refuzat', responsabil: 'om:ilinca' }, ILINCA));
  assert.ok(refuzat.element, JSON.stringify(refuzat.eroare));
  assert.strictEqual(git(loc, 'rev-list', '--count', 'HEAD', '--not', '--remotes'), '1');
  // sub lacătul sincronizării nu trimite
  fs.writeFileSync(path.join(loc, '.git', 'founderos-sync.lock'), '1');
  assert.strictEqual(S.trimiteInCloud(loc, CLOUD), false);
  fs.rmSync(path.join(loc, '.git', 'founderos-sync.lock'));
  assert.strictEqual(S.trimiteInCloud(loc, { ...process.env, FOUNDEROS_CALCULATOR: 'desktop' }), false);
});

// ---------- G: salvarea după fiecare unealtă care scrie ----------

const UNEALTA = { hook_event_name: 'PostToolUse', session_id: 'om-1', tool_name: 'Write' };

test('G: după o unealtă, fișierul nou al locului e comis și trimis în main; locul rămâne curat pentru verificarea platformei', () => {
  const { gol, loc } = inCloud();
  pregateste(loc, CLOUD);
  scrie(loc, { 'jurnal-operational/nota-sesiunii.md': 'nota\n' });
  let o;
  const err = stderrDin(() => { o = H.dupaUnealtaInCloud(loc, UNEALTA, { env: CLOUD }); });
  assert.strictEqual(err, '');
  assert.ok(o && ['sincronizat', 'la-zi'].includes(o.sincronizare.rezultat), JSON.stringify(o));
  assert.strictEqual(gh(gol, 'rev-parse', 'main'), git(loc, 'rev-parse', 'HEAD'), 'pe GitHub, în main');
  assert.ok(gh(gol, 'show', 'main:jurnal-operational/nota-sesiunii.md'));
  assert.match(gh(gol, 'log', '-1', '--format=%s', 'main'), /^Conversația din \d{4}-\d{2}-\d{2}, Ilinca Marin$/);
  assert.strictEqual(cine(loc), 'Ilinca Marin|ilinca@delta.test|Claude|noreply@anthropic.com');
  assert.strictEqual(git(loc, 'status', '--porcelain'), '');
  assert.strictEqual(git(loc, 'rev-list', '--count', 'HEAD', '--not', '--remotes'), '0');
  // un commit făcut de altcineva și netrimis pleacă și el
  scrie(loc, { 'b.md': 'b\n' });
  git(loc, 'add', '-A');
  git(loc, 'commit', '-q', '-m', 'b');
  H.dupaUnealtaInCloud(loc, UNEALTA, { env: CLOUD });
  assert.strictEqual(gh(gol, 'rev-parse', 'main'), git(loc, 'rev-parse', 'HEAD'));
});

test('G: cu locul curat nu face nimic și nu atinge rețeaua; în sesiunea ceasului și în rulările lui, nimic', () => {
  const { r, loc } = inCloud();
  pregateste(loc, CLOUD);
  // „GitHub” care nu răspunde: cu locul curat, nicio eroare
  git(loc, 'remote', 'set-url', 'origin', path.join(r, 'nu-exista.git'));
  let o;
  const err = stderrDin(() => { o = H.dupaUnealtaInCloud(loc, UNEALTA, { env: CLOUD }); });
  assert.strictEqual(o, null);
  assert.strictEqual(err, '');
  // sesiunea ceasului (id-ul din semn) și o rulare pornită de el
  const inainte = git(loc, 'rev-parse', 'HEAD');
  F.puneSemnulCeasului(loc, 'ceas-1', CLOUD);
  scrie(loc, { 'scris-de-rulare.md': 'x\n' });
  assert.strictEqual(H.dupaUnealtaInCloud(loc, { ...UNEALTA, session_id: 'ceas-1' }, { env: CLOUD }), null);
  assert.strictEqual(H.dupaUnealtaInCloud(loc, UNEALTA, { env: { ...CLOUD, FOUNDEROS_CEAS: '1' } }), null);
  assert.strictEqual(git(loc, 'rev-parse', 'HEAD'), inainte);
  assert.match(git(loc, 'status', '--porcelain'), /scris-de-rulare\.md/);
});

test('G: cu lacătul sincronizării ținut de alt hook, așteaptă și salvează după ce se eliberează', () => {
  const { gol, loc } = inCloud();
  pregateste(loc, CLOUD);
  const lacat = path.join(loc, '.git', 'founderos-sync.lock');
  fs.writeFileSync(lacat, '1');
  scrie(loc, { 'a-doua-unealta.md': 'x\n' });
  let pasi = 0;
  const dorm = () => { pasi += 1; if (pasi === 3) fs.rmSync(lacat); };
  const o = H.dupaUnealtaInCloud(loc, UNEALTA, { env: { ...CLOUD, FOUNDEROS_ASTEPTARE_UNEALTA: '1' }, dorm });
  assert.strictEqual(pasi, 3);
  assert.ok(o && o.sincronizare && o.sincronizare.rezultat !== 'ocupat', JSON.stringify(o));
  assert.ok(gh(gol, 'show', 'main:a-doua-unealta.md'));
  assert.strictEqual(git(loc, 'status', '--porcelain'), '');
  // celălalt hook a salvat între timp și fișierul acestei unelte: nu mai e nimic de făcut
  fs.writeFileSync(lacat, '1');
  scrie(loc, { 'a-treia.md': 'x\n' });
  const deAltul = () => { git(loc, 'add', '-A'); git(loc, 'commit', '-q', '-m', 'al celuilalt'); git(loc, 'push', '-q', 'origin', 'HEAD'); fs.rmSync(lacat); };
  const p = H.dupaUnealtaInCloud(loc, UNEALTA, { env: { ...CLOUD, FOUNDEROS_ASTEPTARE_UNEALTA: '1' }, dorm: deAltul });
  assert.deepStrictEqual(p, { sincronizare: null });
  assert.strictEqual(gh(gol, 'log', '-1', '--format=%s', 'main'), 'al celuilalt');
});

test('G: ca hook, în cloud salvează fără nimic pe stdout; lansatorul iese pe loc pe calculator; setările au PostToolUse', () => {
  const { gol, loc } = inCloud();
  pregateste(loc, CLOUD);
  scrie(loc, { 'din-bash.md': 'x\n' });
  const x = spawnSync(process.execPath, [path.join(PROGRAM, 'adaptoare', 'claude', 'hook.js'), 'dupa-unealta'], { input: JSON.stringify({ ...UNEALTA, tool_name: 'Bash' }), encoding: 'utf8', env: { ...CLOUD, CLAUDE_PROJECT_DIR: loc } });
  assert.strictEqual(x.status, 0, x.stderr);
  assert.strictEqual(x.stdout, '');
  assert.ok(gh(gol, 'show', 'main:din-bash.md'));
  // pe calculator, hook-ul nu face nimic
  scrie(loc, { 'pe-calculator.md': 'x\n' });
  const faraCloud = { ...process.env };
  delete faraCloud.FOUNDEROS_CALCULATOR;
  const pc = spawnSync(process.execPath, [path.join(PROGRAM, 'adaptoare', 'claude', 'hook.js'), 'dupa-unealta'], { input: JSON.stringify(UNEALTA), encoding: 'utf8', env: { ...faraCloud, CLAUDE_PROJECT_DIR: loc } });
  assert.deepStrictEqual([pc.status, pc.stdout], [0, '']);
  assert.match(git(loc, 'status', '--porcelain'), /pe-calculator\.md/);
  // lansatorul: pe calculator iese pe loc, în cloud îl dă programului
  const { genereaza, scrieLansatorul } = require('../adaptoare/claude/genereaza');
  const r = temp('fos-discutia-lansator-g-');
  scrie(path.join(r, 'program'), {
    'ceas.js': '',
    'adaptoare/claude/hook.js': "process.stdin.resume(); process.stdin.on('end', () => process.exit(process.argv[2] === 'dupa-unealta' ? 7 : 3));\n",
  });
  const lp = path.join(r, 'personal');
  scrie(lp, { 'loc.yaml': 'fel: personal\n' });
  process.env.FOUNDEROS_ADRESA_PROGRAM = 'https://github.com/exemplu/founderos-v2';
  try { scrieLansatorul(lp); } finally { delete process.env.FOUNDEROS_ADRESA_PROGRAM; }
  const L = path.join(lp, '.claude', 'founderos.js');
  const l1 = spawnSync(process.execPath, [L, 'hook', 'dupa-unealta'], { input: '{}', encoding: 'utf8', env: faraCloud });
  assert.deepStrictEqual([l1.status, l1.stdout], [0, '']);
  assert.strictEqual(spawnSync(process.execPath, [L, 'hook', 'dupa-unealta'], { input: '{}', encoding: 'utf8', env: { ...faraCloud, FOUNDEROS_CALCULATOR: 'cloud' } }).status, 7);
  // setările: PostToolUse pe uneltele care scriu, prin lansator, cu limita de 60 s
  const { loc: d } = inCloud({ ramura: null });
  genereaza(d);
  const s = JSON.parse(fs.readFileSync(path.join(d, '.claude', 'settings.json'), 'utf8'));
  assert.deepStrictEqual(s.hooks.PostToolUse, [{ matcher: 'Write|Edit|MultiEdit|NotebookEdit|Bash', hooks: [{ type: 'command', timeout: 60, command: 'node "$CLAUDE_PROJECT_DIR/.claude/founderos.js" hook dupa-unealta' }] }]);
  assert.match(fs.readFileSync(path.join(d, '.claude', 'founderos.js'), 'utf8'), /'dupa-unealta': \['hook\.js', 'dupa-unealta'\]/);
});

// ---------- H: emailul omului se îndreaptă în clonă ----------

test('H: numele omului cu emailul platformei: emailul devine al omului, iar cel care comite rămâne platforma', () => {
  const { loc } = inCloud({ ramura: null });
  git(loc, 'config', '--local', 'user.name', 'Ilinca Marin');
  git(loc, 'config', '--local', 'user.email', 'noreply@anthropic.com');
  const o = pregateste(loc, CLOUD);
  assert.deepStrictEqual(o.identitate, { email: 'ilinca@delta.test' });
  assert.deepStrictEqual(o.comite, { nume: 'Claude', email: 'noreply@anthropic.com' });
  assert.strictEqual(git(loc, 'config', '--local', 'user.email'), 'ilinca@delta.test');
  cuMediu('desktop', () => {
    scrie(loc, { 'a.md': 'a\n' });
    assert.strictEqual(S.salveazaCai(loc, 'a', ['a.md']), true);
  });
  assert.strictEqual(cine(loc), 'Ilinca Marin|ilinca@delta.test|Claude|noreply@anthropic.com');
  // a doua oară, nimic; o adresă a lui (alta decât prima) rămâne
  assert.strictEqual(require('../nucleu/om').identitateaClonei(loc, 'ilinca'), null);
  scrie(loc, { 'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n    email: [ilinca@delta.test, Ilinca@Acasa.test]\n' });
  git(loc, 'config', '--local', 'user.email', 'ilinca@acasa.test');
  assert.strictEqual(require('../nucleu/om').identitateaClonei(loc, 'ilinca'), null);
  assert.strictEqual(git(loc, 'config', '--local', 'user.email'), 'ilinca@acasa.test');
  // fără adresă în membri.yaml, nimic schimbat
  const { loc: fara } = inCloud({ ramura: null });
  scrie(fara, { 'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n' });
  git(fara, 'config', '--local', 'user.name', 'Ilinca Marin');
  git(fara, 'config', '--local', 'user.email', 'noreply@anthropic.com');
  assert.strictEqual(require('../nucleu/om').identitateaClonei(fara, 'ilinca'), null);
  assert.strictEqual(git(fara, 'config', '--local', 'user.email'), 'noreply@anthropic.com');
});

test('D: salvarea pornită de hook așteaptă verificarea platformei; chemată de mână, nu', () => {
  assert.strictEqual(H.asteaptaVerificareaPlatformei({}, {}), 0, 'de mână');
  assert.strictEqual(H.asteaptaVerificareaPlatformei({ hook_event_name: 'SessionEnd' }, {}), 0, 'la sfârșitul sesiunii');
  assert.strictEqual(H.asteaptaVerificareaPlatformei({ hook_event_name: 'Stop' }, { FOUNDEROS_ASTEPTARE_STOP: '0' }), 0, 'în teste');
  const t0 = Date.now();
  assert.strictEqual(H.asteaptaVerificareaPlatformei({ hook_event_name: 'Stop' }, { FOUNDEROS_ASTEPTARE_STOP: '120' }), 120);
  assert.ok(Date.now() - t0 >= 100);
});
