'use strict';
// Ceasul în cloud (docs/arhitectura-ceasul-in-cloud.md §8a): nucleul. Executorul „cloud” (2), un singur loc (3),
// comutatorul pe loc (1), omul și identitatea commiturilor (4), fusul orar (5), împărțirea după numele uneltelor (7) și
// reparațiile (12: lista rulărilor unită pe rânduri, data apariției procesului, clona scurtă). Plus paza: un loc fără
// comutator, pe calculator, merge ca înainte.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
process.env.FOUNDEROS_CLAUDE_HOME = temp('fos-cloud-claude-');
// pe calculator, omul de aici (`omulDeAici`) e FOUNDEROS_OM, din mediul procesului
process.env.FOUNDEROS_OM = 'ilinca';
const R = require('../nucleu/ceas');
const C = require('../nucleu/conectori');
const S = require('../nucleu/structura');
const taskuri = require('../nucleu/taskuri');
const cazuri = require('../nucleu/cazuri');

const CLOUD = { FOUNDEROS_CALCULATOR: 'cloud' };
const DESKTOP = { FOUNDEROS_CALCULATOR: 'desktop', FOUNDEROS_OM: 'ilinca' };
const GIT = ['-c', 'user.name=Proba', '-c', 'user.email=proba@exemplu.test', '-c', 'commit.gpgsign=false'];
const git = (cwd, ...a) => execFileSync('git', [...GIT, ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}

const activitate = (id, unelte = [], { rol = 'observator' } = {}) => `---\nid: ${id}\ntitlu: "${id}"\nrol: ${rol}\nfel_de_lucru: autonom\nunelte_permise: [${unelte.join(', ')}]\n---\n\n## Procedura\n\nNimic în afară.\n`;
const proces = (id, { activitati = [id], creat = null } = {}) => `---\nid: ${id}\ntitlu: "${id}"\nstare: activ\n${creat ? `creat_la: ${creat}\n` : ''}declansator:\n  fel: timp\n  cadenta: zilnic\n  fereastra: noaptea\ngazda: organizatie\nactivitati: [${activitati.join(', ')}]\n---\n`;

// Miercuri, 11 nov. 2026, 5:30, în fereastra „noaptea”
const ACUM = new Date(2026, 10, 11, 5, 30);
const IERI = new Date(2026, 10, 1).toISOString();

// Organizația Delta, cu Ilinca Marin, și două procese de noapte: „observa” (doar Gmail-ul contului) și „grupuri”
// (WhatsApp, un conector propriu). `cloud`: comutatorul în loc.yaml. `cuPersonal`: și locul personal, alături.
function delta({ cloud = null, cuPersonal = false } = {}) {
  const r = temp('fos-cloud-');
  const loc = path.join(r, 'organizatii', 'delta');
  scrie(loc, {
    'loc.yaml': `id: delta\nnume: "Delta"\nfel: organizatie\nadmin_agenti: ilinca\n${cloud ? `ceas_in_cloud: ${cloud}\n` : ''}`,
    'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n    email: [ilinca@delta.test]\n',
    'roluri/observator/fisa.md': '---\nid: observator\ntitular: ilinca\n---\n',
    'operational/procese/observa/proces.md': proces('observa', { creat: IERI }),
    'operational/procese/observa/activitati/observa.md': activitate('observa', ['citire-fisiere', 'citeste-email']),
    'operational/procese/grupuri/proces.md': proces('grupuri', { creat: IERI }),
    'operational/procese/grupuri/activitati/grupuri.md': activitate('grupuri', ['citeste-whatsapp']),
  });
  git(loc, 'init', '-q', '-b', 'main');
  let personal = null;
  if (cuPersonal) {
    personal = path.join(r, 'personal');
    scrie(personal, {
      'loc.yaml': 'id: personal\nfel: personal\nadmin_agenti: ilinca\ncalculator_ceas: desktop\n',
      'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n',
    });
    git(personal, 'init', '-q', '-b', 'main');
  }
  return { r, loc, personal };
}

const refs = (x) => x.map((y) => y.ref).sort();
const motivul = (x, ref) => (x.find((y) => y.ref === ref) || {}).motiv;

// ---------- Executorul (punctul 2) ----------

test('executorul: „cloud” din FOUNDEROS_CALCULATOR sau din adaptor; un calculator numit are întâietate', () => {
  assert.strictEqual(R.executorul({}), 'calculator');
  assert.strictEqual(R.executorul({ FOUNDEROS_CALCULATOR: 'cloud' }), 'cloud');
  assert.strictEqual(R.executorul({ CLAUDE_CODE_REMOTE: 'true' }), 'cloud');
  assert.strictEqual(R.executorul({ CLAUDE_CODE_REMOTE: 'false' }), 'calculator');
  assert.strictEqual(R.executorul({ CLAUDE_CODE_REMOTE: 'true', FOUNDEROS_CALCULATOR: 'desktop' }), 'calculator');
  const { inCloud } = require('../adaptoare/claude/mediu');
  assert.strictEqual(inCloud({ CLAUDE_CODE_REMOTE: '1' }), true);
  assert.strictEqual(inCloud({}), false);
  // nucleul nu citește variabilele platformei: doar adaptorul
  assert.doesNotMatch(fs.readFileSync(path.join(PROGRAM, 'nucleu', 'ceas.js'), 'utf8'), /\.CLAUDE_CODE_REMOTE/);
});

// ---------- Împărțirea (punctul 7) ----------

test('cere calculator: după numele uneltelor; conectorul contului și programul nu, unul propriu da', () => {
  assert.strictEqual(C.felulUneltei('Read'), 'program');
  assert.strictEqual(C.felulUneltei('mcp__claude_ai_Gmail__search_threads'), 'cont');
  assert.strictEqual(C.felulUneltei('mcp__whatsapp__list_chats'), 'calculator');
  assert.deepStrictEqual(C.undeRuleaza([]), { cereCalculator: false, deCalculator: [] });
  assert.strictEqual(C.undeRuleaza(['citire-fisiere', 'scriere-fisiere', 'citeste-web']).cereCalculator, false);
  assert.strictEqual(C.undeRuleaza(['citeste-email', 'trimite-email', 'citeste-calendar', 'citeste-drive']).cereCalculator, false);
  assert.deepStrictEqual(C.undeRuleaza(['citeste-whatsapp', 'citire-fisiere']).deCalculator, [{ actiune: 'citeste-whatsapp', conector: 'WhatsApp personal' }]);
  // un nume brut de unealtă nu e o acțiune (§8): nu dă nicio unealtă rulării, deci nu e nici a contului (proba din 9 dec.)
  assert.deepStrictEqual(C.undeRuleaza(['mcp__claude_ai_Gmail__search_threads']).deCalculator, [{ actiune: 'mcp__claude_ai_Gmail__search_threads', conector: 'mcp__claude_ai_Gmail__search_threads' }]);
  assert.strictEqual(C.areUnelteCont(['mcp__claude_ai_Gmail__search_threads']), false);
  assert.strictEqual(C.areUnelteCont(['citeste-email']), true);
  assert.strictEqual(C.undeRuleaza(['mcp__registru__list_orders']).deCalculator[0].conector, 'mcp__registru__list_orders');
  // o acțiune pe care programul nu o are (un conector propriu instalat la om) e de calculator
  assert.deepStrictEqual(C.undeRuleaza(['citeste-comenzi']).deCalculator, [{ actiune: 'citeste-comenzi', conector: 'citeste-comenzi' }]);
  // fără unelte „dacă există” (10 dec., §19, 123): cont și calculator în aceeași activitate o duc toată pe calculator;
  // un câmp vechi `unelteOptionale` nu mai schimbă nimic
  assert.strictEqual(C.cereCalculator({ unelte: ['citeste-email', 'citeste-whatsapp'], unelteOptionale: ['citeste-whatsapp'] }), true);
  assert.strictEqual(C.cereCalculator({ unelte: ['citeste-whatsapp'] }), true);
  assert.strictEqual(C.cereCalculator({ unelte: ['citeste-email', 'citeste-calendar'] }), false);
});

// ---------- Executorul cloud, un singur loc, comutatorul (punctele 1–3, 7) ----------

test('cloud, fără comutator: frâna oprește bătaia, fără nimic scris în loc', () => {
  const { loc } = delta();
  const r = R.scadente(loc, { acum: ACUM, env: CLOUD });
  assert.deepStrictEqual(r.rulari, []);
  assert.strictEqual(r.motiv, 'ceasul din cloud nu e pornit pentru acest loc (ceas_in_cloud în loc.yaml)');
  assert.ok(!fs.existsSync(path.join(loc, 'memorie', 'rulari')));
  assert.strictEqual(R.scadente(loc, { acum: ACUM, env: { CLAUDE_CODE_REMOTE: 'true' } }).motiv, r.motiv, 'la fel din adaptor');
});

test('cloud, un singur loc fără locul personal: rulează ce nu cere calculator; ce cere așteaptă la vedere, fără task și fără rând', () => {
  const { loc } = delta({ cloud: 'da' });
  const r = R.scadente(loc, { acum: ACUM, env: CLOUD });
  assert.deepStrictEqual(refs(r.rulari), ['delta/observa']);
  assert.strictEqual(motivul(r.amanate, 'delta/grupuri'), 'așteaptă calculatorul: cere WhatsApp personal');
  assert.deepStrictEqual(R.randuri(loc), [], 'amânarea nu e o rulare');
  assert.deepStrictEqual(taskuri.toate(loc), [], 'fără task nou');
  // bătaia se notează în loc, cu executorul
  const batai = fs.readFileSync(path.join(loc, '.git', 'founderos-batai.ndjson'), 'utf8').trim().split('\n').map((x) => JSON.parse(x));
  assert.strictEqual(batai[batai.length - 1].executor, 'cloud');
  // din alt folder al locului, tot locul lui; din afara oricărui loc, motivul
  assert.deepStrictEqual(refs(R.scadente(path.join(loc, 'operational'), { acum: ACUM, env: CLOUD }).rulari), ['delta/observa']);
  assert.match(R.scadente(path.dirname(path.dirname(loc)), { acum: ACUM, env: CLOUD }).motiv, /nu e un loc founderOS/);
  // nu-l pornește nici `incepe`
  assert.throws(() => R.incepe(loc, 'grupuri', { acum: ACUM, program: PROGRAM, env: CLOUD }), /nu rulează aici: așteaptă calculatorul: cere WhatsApp personal/);
  const l = R.incepe(loc, 'observa', { acum: ACUM, program: PROGRAM, env: CLOUD });
  assert.strictEqual(l.id, 'observa');
});

test('cloud: doar locul în care stă; locul personal de alături nu se citește, nici calculator_ceas', () => {
  const { loc, personal } = delta({ cloud: 'da', cuPersonal: true });
  fs.writeFileSync(path.join(personal, 'loc.yaml'), 'id: personal\nfel: personal\nadmin_agenti: ilinca\ncalculator_ceas: alt-calculator\n');
  assert.deepStrictEqual(R.locurileCeasului(loc, CLOUD), [loc]);
  assert.deepStrictEqual(refs(R.scadente(loc, { acum: ACUM, env: CLOUD }).rulari), ['delta/observa']);
  assert.ok(!fs.existsSync(path.join(personal, '.git', 'founderos-batai.ndjson')), 'nimic notat în personal');
});

test('calculatorul, într-un loc cu ceas_in_cloud: da, rulează doar ce cere calculator', () => {
  const { loc } = delta({ cloud: 'da', cuPersonal: true });
  const r = R.scadente(loc, { acum: ACUM, env: DESKTOP });
  assert.deepStrictEqual(refs(r.rulari), ['delta/grupuri']);
  assert.strictEqual(motivul(r.amanate, 'delta/observa'), 'rulează în cloud');
  assert.deepStrictEqual(R.randuri(loc), []);
  assert.throws(() => R.incepe(loc, 'observa', { acum: ACUM, program: PROGRAM, env: DESKTOP }), /nu rulează aici: rulează în cloud/);
});

test('paza: un loc fără comutator, pe calculator, rulează tot, ca înainte', () => {
  for (const cloud of [null, 'nu']) {
    const { loc } = delta({ cloud, cuPersonal: true });
    const r = R.scadente(loc, { acum: ACUM, env: DESKTOP });
    assert.deepStrictEqual(refs(r.rulari), ['delta/grupuri', 'delta/observa'], String(cloud));
    assert.ok(!r.amanate.some((y) => /cloud|așteaptă calculatorul/.test(y.motiv)));
    assert.strictEqual(R.undeNuRuleaza(loc, { unelte: ['citeste-email'] }, DESKTOP), null);
  }
});

test('ștafeta: regula e pe task, nu doar pe proces', () => {
  const { loc } = delta({ cloud: 'da' });
  scrie(loc, {
    'operational/procese/oferta/proces.md': '---\nid: oferta\ntitlu: "Oferta"\nstare: activ\ndeclansator:\n  fel: om\nactivitati: [calcul, redactare, grupuri]\n---\n',
    'operational/procese/oferta/activitati/calcul.md': '---\nid: calcul\ntitlu: "calcul"\nrol: observator\nfel_de_lucru: manual\n---\n',
    'operational/procese/oferta/activitati/redactare.md': activitate('redactare', ['citeste-drive']),
    'operational/procese/oferta/activitati/grupuri.md': activitate('grupuri', ['citeste-whatsapp']),
  });
  const ILINCA = { de: 'om:ilinca' };
  const { task } = cazuri.deschide(loc, { proces: 'oferta', titlu: 'Oferta X' }, ILINCA);
  const T1 = taskuri.incheie(loc, task.id, { versiune: task.versiune, rezultat: 'reusita' }, ILINCA);
  const { urmator } = cazuri.dupaInchidere(loc, T1, {}, ILINCA);
  const st = (env) => R.scadente(loc, { acum: ACUM, env }).rulari.filter((y) => y.stafeta).map((y) => y.activitate);
  assert.deepStrictEqual(st(CLOUD), ['redactare']);
  const T2 = taskuri.incheie(loc, urmator.id, { versiune: urmator.versiune, rezultat: 'reusita' }, ILINCA);
  cazuri.dupaInchidere(loc, T2, {}, ILINCA);
  const r = R.scadente(loc, { acum: ACUM, env: CLOUD });
  assert.deepStrictEqual(r.rulari.filter((y) => y.stafeta), []);
  assert.ok(r.amanate.some((y) => y.stafeta && y.motiv === 'așteaptă calculatorul: cere WhatsApp personal'));
});

test('comutatorul: ceasInCloud citește da/nu/lipsă; puneCeasInCloud și `ceas.js ceas --cloud` îl scriu, fără să atingă restul', () => {
  const { loc } = delta();
  assert.strictEqual(R.ceasInCloud(loc), false);
  const inainte = fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8');
  assert.strictEqual(R.puneCeasInCloud(loc, true), 'da');
  assert.strictEqual(R.ceasInCloud(loc), true);
  const dupa = fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8');
  assert.ok(dupa.startsWith(inainte));
  const iesire = execFileSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), 'ceas', '--cloud', 'nu', '--loc', loc], { encoding: 'utf8' });
  assert.match(iesire, /Ceasul din cloud e oprit pentru delta/);
  assert.strictEqual(R.ceasInCloud(loc), false);
  assert.strictEqual(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8').match(/^ceas_in_cloud:/gm).length, 1);
  // din subfolderul locului; fără depozit pe GitHub, „da” nu are cine să-l citească, deci se dă înapoi (146b, 10)
  const x = spawnSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), 'ceas', '--cloud', 'da'], { cwd: path.join(loc, 'roluri'), encoding: 'utf8' });
  assert.strictEqual(x.status, 1);
  assert.match(x.stdout, /Ceasul din cloud NU e pornit pentru delta\..*Comutatorul a rămas „nu”/);
  assert.strictEqual(R.ceasInCloud(loc), false);
});

test('model.js verifica: unde rulează fiecare activitate autonomă; în text doar cu ceasul din cloud pornit', () => {
  const { loc } = delta();
  const verifica = () => { try { return execFileSync(process.execPath, [path.join(PROGRAM, 'model.js'), 'verifica', '--loc', loc], { encoding: 'utf8' }); } catch (e) { return String(e.stdout); } };
  assert.doesNotMatch(verifica(), /Unde rulează/);
  assert.deepStrictEqual(R.undeRuleazaActivitatile(loc).map((x) => [x.proces, x.unde, x.cere.join()]).sort(), [['grupuri', 'calculator', 'WhatsApp personal'], ['observa', 'cloud', '']]);
  R.puneCeasInCloud(loc, true);
  const t = verifica();
  // într-o organizație, ce cere calculator rulează pe calculatorul administratorului agenților (10 dec.)
  assert.match(t, /Unde rulează: operational\/procese\/grupuri\/activitati\/grupuri\.md: pe calculatorul administratorului agenților, ilinca \(cere WhatsApp personal\)/);
  assert.match(t, /Unde rulează: operational\/procese\/observa\/activitati\/observa\.md: în cloud, în contul lui ilinca/);
});

// ---------- Organizațiile: cele două moduri (10 dec.; §8, „Gazda și conturile”) ----------

test('contul organizației (faza 2): `cont_agenti` în loc.yaml; model.js verifica și ceas.js cloud îl spun, ce cere calculator rămâne la administrator', () => {
  const { loc, r } = delta();
  assert.strictEqual(R.contulAgentilor(loc), null, 'fără câmp: contul comun');
  fs.appendFileSync(path.join(loc, 'loc.yaml'), 'cont_agenti: ai@delta.test\n');
  assert.strictEqual(R.contulAgentilor(loc), 'ai@delta.test');
  // contul nu e membru și nu schimbă omul ceasului: tot administratorul agenților
  assert.strictEqual(R.omulCeasului(loc, CLOUD), 'ilinca');
  // în locul personal câmpul nu înseamnă nimic
  const p = path.join(r, 'personal');
  scrie(p, { 'loc.yaml': 'id: personal\nfel: personal\ncont_agenti: x@y.test\n', 'membri.yaml': 'membri:\n  - id: ilinca\n' });
  assert.strictEqual(R.contulAgentilor(p), null);
  const verifica = () => { try { return execFileSync(process.execPath, [path.join(PROGRAM, 'model.js'), 'verifica', '--loc', loc], { encoding: 'utf8' }); } catch (e) { return String(e.stdout); } };
  let t = verifica();
  assert.match(t, /Contul organizației: ai@delta\.test: în el se fac programările din cloud, iar pașii care rulează acolo își trimit emailurile din el; un pas care cere calculator folosește contul Claude al calculatorului care îl rulează\. De el răspunde ilinca\./);
  // fără ceasul în cloud, nimic nu rulează „în cloud”: ceasul organizației bate pe calculatorul administratorului (151b, 4)
  assert.doesNotMatch(t, /Unde rulează/);
  R.puneCeasInCloud(loc, true);
  t = verifica();
  assert.match(t, /observa\.md: în cloud, în contul ai@delta\.test/);
  assert.match(t, /grupuri\.md: pe calculatorul administratorului agenților, ilinca \(cere WhatsApp personal\)/);
  const o = require('../ceas').pregatireCloud(loc);
  assert.deepStrictEqual({ fel: o.programare.cont.fel, adresa: o.programare.cont.adresa, om: o.programare.cont.om }, { fel: 'organizatie', adresa: 'ai@delta.test', om: 'ilinca' });
  assert.ok(o.verificari.some((v) => /în contul organizației \(ai@delta\.test\)/.test(v.ce)));
  assert.match(o.pasi.find((x) => /^Programarea/.test(x)), /^Programarea, în contul organizației, ai@delta\.test,/);
  assert.ok(o.deSpus.some((d) => /Emailurile rolurilor pleacă din ai@delta\.test/.test(d)));
  assert.ok(o.deSpus.some((d) => /pe calculatorul lui ilinca/.test(d)));
});

// S178 (§19, 119): un conector cu cheie de API (SweetProcess, cheia în `.env` al administratorului) e instalat doar pe
// calculatorul lui; acțiunea lui nu e a programului, deci activitatea cere calculator: cloudul o sare, iar calculatorul
// administratorului o rulează, și în contul organizației.
test('S178: o activitate cu un conector cu cheie rulează pe calculatorul administratorului agenților, nu în cloud', () => {
  const { loc } = delta({ cloud: 'da', cuPersonal: true });
  scrie(loc, {
    'operational/procese/proceduri/proces.md': proces('proceduri', { creat: IERI }),
    'operational/procese/proceduri/activitati/proceduri.md': activitate('proceduri', ['citire-fisiere', 'citeste-proceduri']),
  });
  for (const cont of [null, 'ai@delta.test']) {
    if (cont) fs.appendFileSync(path.join(loc, 'loc.yaml'), `cont_agenti: ${cont}\n`);
    const x = R.undeRuleazaActivitatile(loc).find((y) => y.proces === 'proceduri');
    assert.deepStrictEqual([x.unde, x.cere, x.gazda], ['calculator', ['citeste-proceduri'], null], String(cont));
    assert.strictEqual(R.undeRuleazaText(loc, x), 'pe calculatorul administratorului agenților, ilinca (cere citeste-proceduri)');
    // cloudul o sare, cu motivul; calculatorul Ilincăi o rulează
    const nor = R.scadente(loc, { acum: ACUM, env: CLOUD });
    assert.ok(!refs(nor.rulari).includes('delta/proceduri'));
    assert.match(motivul(nor.amanate, 'delta/proceduri'), /^așteaptă calculatorul: cere citeste-proceduri/);
    const calc = R.scadente(loc, { acum: ACUM, env: DESKTOP });
    assert.deepStrictEqual(refs(calc.rulari), ['delta/grupuri', 'delta/proceduri']);
    // programarea din cloud nu primește nimic pentru ea
    const o = require('../ceas').pregatireCloud(loc);
    assert.ok(!o.programare.conectori.some((c) => c.activitati.includes('proceduri/proceduri')));
  }
});

// S180 (§19, 121): rutinele se despart după loc. Cea făcută cu asistenta personală stă în locul Ilincăi, pe ceasul ei;
// cea făcută cu rolul de vânzări al Deltei stă în organizație, pe ceasul ei (al administratorului agenților), și o
// vede orice membru, fiindcă e în depozitul organizației.
test('S180: rutina făcută cu asistentul personal e a omului, pe ceasul lui; cea făcută cu un rol al organizației e a organizației, pe ceasul ei', () => {
  const { loc, personal } = delta({ cloud: 'da', cuPersonal: true });
  fs.writeFileSync(path.join(loc, 'membri.yaml'), 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n  - id: tudor\n    nume: Tudor Pavel\n    nivel: standard\n');
  fs.appendFileSync(path.join(personal, 'loc.yaml'), 'ceas_in_cloud: da\n');
  scrie(personal, {
    'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\ntitular: ilinca\n---\n',
    'operational/procese/facturi/proces.md': proces('facturi', { creat: IERI }).replace('gazda: organizatie', 'gazda: ilinca'),
    'operational/procese/facturi/activitati/facturi.md': activitate('facturi', ['citeste-email'], { rol: 'personal-asistent' }),
  });
  scrie(loc, {
    'roluri/vanzari/fisa.md': '---\nid: vanzari\ntitular: tudor\n---\n',
    'operational/procese/oferte/proces.md': proces('oferte', { creat: IERI }),
    'operational/procese/oferte/activitati/oferte.md': activitate('oferte', ['citeste-email'], { rol: 'vanzari' }),
  });
  const M = require('../nucleu/model');
  // fiecare în locul lui: organizația nu vede rutina personală, locul personal nu o are pe a organizației
  assert.ok(M.procese(personal).some((p) => p.id === 'facturi') && !M.procese(personal).some((p) => p.id === 'oferte'));
  assert.ok(M.procese(loc).some((p) => p.id === 'oferte') && !M.procese(loc).some((p) => p.id === 'facturi'));
  // pe ceasul cui: al Ilincăi pentru cea personală, al organizației (administratorul agenților) pentru cealaltă
  assert.strictEqual(R.omulProcesului(personal, M.proces(personal, 'facturi')), 'ilinca');
  assert.strictEqual(R.omulProcesului(loc, M.proces(loc, 'oferte')), 'ilinca');
  fs.writeFileSync(path.join(loc, 'loc.yaml'), 'id: delta\nnume: "Delta"\nfel: organizatie\nadmin_agenti: tudor\nceas_in_cloud: da\n');
  assert.strictEqual(R.omulProcesului(loc, M.proces(loc, 'oferte')), 'tudor', 'cu alt administrator, pe ceasul lui, nu al celui care a făcut-o');
  // în cloud, fiecare programare își vede doar locul ei
  assert.ok(refs(R.scadente(personal, { acum: ACUM, env: CLOUD }).rulari).every((x) => !x.startsWith('delta/')));
  assert.ok(refs(R.scadente(personal, { acum: ACUM, env: CLOUD }).rulari).some((x) => x.endsWith('/facturi')));
  const org = refs(R.scadente(loc, { acum: ACUM, env: CLOUD }).rulari);
  assert.ok(org.includes('delta/oferte') && !org.some((x) => x.endsWith('/facturi')));
  // ce rămâne de făcut după rutina organizației e al rolului, deci al titularului lui
  assert.strictEqual(M.activitate(loc, 'oferte', 'oferte').rol, 'vanzari');
  assert.deepStrictEqual(require('../nucleu/model').titulari(loc, 'vanzari'), ['tudor']);
});

test('contul comun (faza 1): programarea o face doar administratorul agenților; altcineva primește „NU” și ce are de spus', () => {
  const { loc } = delta();
  const { pregatireCloud } = require('../ceas');
  const v = (o) => o.verificari.find((x) => /contul administratorului agenților/.test(x.ce));
  assert.strictEqual(v(pregatireCloud(loc)).bine, true, 'Ilinca e administratorul');
  const vechi = process.env.FOUNDEROS_OM;
  process.env.FOUNDEROS_OM = 'tudor';
  try {
    const o = pregatireCloud(loc);
    assert.strictEqual(v(o).bine, false);
    assert.match(v(o).cum, /programarea o face el/);
    assert.strictEqual(o.gata, false);
  } finally { process.env.FOUNDEROS_OM = vechi; }
});

// Rescris pe 10 dec. (hotărârea lui Liviu, revizuită; §8, „Gazda și conturile”): `gazda: <om>` pe proces, într-o
// organizație, spune doar pe al cui calculator rulează ce cere calculator. Până atunci, procesul rămânea întreg pe
// calculatorul omului lui.
test('un proces cu gazda un om, într-o organizație cu ceasul în cloud: ce nu cere calculator e al cloudului, ce cere, al calculatorului omului', () => {
  const { loc } = delta({ cloud: 'da', cuPersonal: true });
  fs.writeFileSync(path.join(loc, 'membri.yaml'), 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n  - id: tudor\n    nume: Tudor Pavel\n    nivel: standard\n');
  fs.writeFileSync(path.join(loc, 'loc.yaml'), 'id: delta\nnume: "Delta"\nfel: organizatie\nadmin_agenti: tudor\nceas_in_cloud: da\n');
  fs.writeFileSync(path.join(loc, 'operational/procese/observa/proces.md'), proces('observa', { creat: IERI }).replace('gazda: organizatie', 'gazda: ilinca'));
  fs.writeFileSync(path.join(loc, 'operational/procese/grupuri/proces.md'), proces('grupuri', { creat: IERI }).replace('gazda: organizatie', 'gazda: ilinca'));
  // pe calculatorul Ilincăi: doar „grupuri” (cere WhatsApp); „observa” nu cere calculator, deci nu e al ei
  const r = R.scadente(loc, { acum: ACUM, env: DESKTOP });
  assert.deepStrictEqual(refs(r.rulari), ['delta/grupuri']);
  assert.ok(!r.amanate.some((y) => y.ref === 'delta/observa'));
  assert.strictEqual(R.undeNuRuleaza(loc, require('../nucleu/model').activitate(loc, 'observa', 'observa'), DESKTOP, 'ilinca'), 'rulează în cloud');
  // ceasul din cloud al organizației (în contul lui Tudor) ia „observa” și amână „grupuri”, cu al cui calculator
  const c = R.scadente(loc, { acum: ACUM, env: CLOUD });
  assert.ok(refs(c.rulari).includes('delta/observa'));
  assert.strictEqual(motivul(c.amanate, 'delta/grupuri'), 'așteaptă calculatorul lui ilinca, gazda procesului: cere WhatsApp personal');
  // `verifica`, `ceas.js cloud` și Legăturile spun la fel
  const x = (id) => R.undeRuleazaActivitatile(loc).find((y) => y.proces === id);
  assert.deepStrictEqual([x('observa').unde, x('observa').gazda], ['cloud', null]);
  assert.deepStrictEqual([x('grupuri').unde, x('grupuri').gazda, x('grupuri').gazdaDin], ['calculator', 'ilinca', 'proces']);
  let t;
  try { t = execFileSync(process.execPath, [path.join(PROGRAM, 'model.js'), 'verifica', '--loc', loc], { encoding: 'utf8' }); } catch (e) { t = String(e.stdout); }
  assert.match(t, /grupuri\.md: pe calculatorul lui ilinca, gazda procesului \(cere WhatsApp personal\)/);
  assert.match(t, /observa\.md: în cloud, în contul lui tudor/);
  const o = require('../ceas').pregatireCloud(loc);
  assert.ok(o.programare.conectori.some((c2) => c2.activitati.includes('observa/observa')), 'Gmail-ul lui „observa” intră în programarea din cloud');
});

test('frâna în cloud: nu repornește uși (stau pe calculatorul omului)', () => {
  const { loc } = delta({ cloud: 'da', cuPersonal: true });
  let pornite = 0;
  assert.deepStrictEqual(require('../adaptoare/claude/frana').reporneUsile(loc, { env: CLOUD, porneste: () => { pornite++; } }), []);
  assert.strictEqual(pornite, 0);
});

// ---------- Omul și identitatea (punctul 4) ----------

test('omul ceasului: în cloud, admin_agenti al organizației, omul locului personal; FOUNDEROS_OM are întâietate', () => {
  const { loc, personal } = delta({ cloud: 'da', cuPersonal: true });
  git(loc, 'config', 'user.name', 'Claude');
  assert.strictEqual(R.omulCeasului(loc, CLOUD), 'ilinca');
  assert.strictEqual(R.omulCeasului(personal, CLOUD), 'ilinca');
  assert.strictEqual(R.omulCeasului(loc, { ...CLOUD, FOUNDEROS_OM: 'Ilinca Marin' }), 'ilinca');
  assert.strictEqual(R.omulCeasului(loc, { ...CLOUD, FOUNDEROS_OM: 'Alt Om' }), 'alt-om');
});

test('identitatea clonei: numele și emailul omului din membri.yaml, când Git-ul are pe al platformei; o singură dată', () => {
  const { loc } = delta();
  git(loc, 'config', 'user.name', 'Claude');
  git(loc, 'config', 'user.email', 'noreply@anthropic.com');
  const { identitateaClonei } = require('../nucleu/om');
  assert.deepStrictEqual(identitateaClonei(loc, 'ilinca'), { nume: 'Ilinca Marin', email: 'ilinca@delta.test' });
  const config = (k) => execFileSync('git', ['config', k], { cwd: loc, encoding: 'utf8' }).trim();
  assert.strictEqual(config('user.name'), 'Ilinca Marin');
  assert.strictEqual(config('user.email'), 'ilinca@delta.test');
  assert.strictEqual(identitateaClonei(loc, 'ilinca'), null, 'deja a omului');
  assert.strictEqual(identitateaClonei(loc, 'necunoscut'), null);
});

// ---------- Fusul orar (punctul 5) ----------

test('fusul locului: fus_orar din loc.yaml, implicit Europe/Bucharest; un nume necunoscut nu strică', () => {
  const { loc } = delta();
  assert.strictEqual(S.fusulLocului(loc), 'Europe/Bucharest');
  fs.appendFileSync(path.join(loc, 'loc.yaml'), 'fus_orar: Europe/Lisbon\n');
  assert.strictEqual(S.fusulLocului(loc), 'Europe/Lisbon');
  fs.writeFileSync(path.join(loc, 'loc.yaml'), 'id: delta\nfel: organizatie\nfus_orar: Pe/Marte\n');
  assert.strictEqual(S.fusulLocului(loc), 'Europe/Bucharest');
  assert.strictEqual(S.puneFusul(null, {}), null, 'în afara unui loc nu se atinge nimic');
  const env = {};
  const pus = S.puneFusul(loc, env);
  assert.ok(pus === null || env.TZ === 'Europe/Bucharest');
});

test('fusul la pornire: o comandă pe un container UTC judecă ziua și ora în fusul locului', () => {
  const { loc } = delta();
  // 9 dec. 2026, 22:30 UTC = 10 dec., 00:30 la București
  const cod = `require(${JSON.stringify(path.join(PROGRAM, 'nucleu', 'structura.js'))}); const d = new Date('2026-12-09T22:30:00Z'); console.log(JSON.stringify({ zi: d.getDate(), ora: d.getHours(), tz: process.env.TZ || null }));`;
  const ruleaza = (cwd, extra = []) => JSON.parse(execFileSync(process.execPath, ['-e', cod, ...extra], { cwd, encoding: 'utf8', env: { ...process.env, TZ: 'UTC' } }).trim());
  assert.deepStrictEqual(ruleaza(loc), { zi: 10, ora: 0, tz: 'Europe/Bucharest' });
  assert.deepStrictEqual(ruleaza(PROGRAM, ['--', '--loc', loc]), { zi: 10, ora: 0, tz: 'Europe/Bucharest' });
  // în afara unui loc, fusul procesului rămâne
  assert.deepStrictEqual(ruleaza(PROGRAM), { zi: 9, ora: 22, tz: 'UTC' });
});

// ---------- Reparațiile (punctul 12) ----------

test('lista rulărilor: două ceasuri care scriu în aceeași lună se unesc pe rânduri, fără variantă', () => {
  const { loc } = delta();
  fs.copyFileSync(path.join(PROGRAM, 'sabloane', 'loc', 'gitattributes'), path.join(loc, '.gitattributes'));
  R.scrieRand(loc, { inceput: '2026-11-10T03:00:00.000Z', id: 'observa', rezultat: 'reusita' });
  git(loc, 'add', '-A');
  git(loc, 'commit', '-q', '-m', 'început');
  git(loc, 'checkout', '-q', '-b', 'cloud');
  R.scrieRand(loc, { inceput: '2026-11-11T03:00:00.000Z', id: 'observa', rezultat: 'reusita' });
  git(loc, 'commit', '-q', '-am', 'cloudul');
  git(loc, 'checkout', '-q', 'main');
  R.scrieRand(loc, { inceput: '2026-11-11T03:05:00.000Z', id: 'grupuri', rezultat: 'reusita' });
  git(loc, 'commit', '-q', '-am', 'calculatorul');
  git(loc, 'merge', '-q', '--no-edit', 'cloud');
  assert.deepStrictEqual(R.randuri(loc).map((x) => x.id), ['observa', 'observa', 'grupuri']);
  assert.doesNotMatch(fs.readFileSync(path.join(loc, 'memorie', 'rulari', '2026-11.md'), 'utf8'), /^<<<<<<<|^>>>>>>>/m);
});

test('data apariției: scrisă în proces la primul commit; ceasul o ia de acolo, iar procesul vechi rămâne pe istoric', () => {
  const { loc } = delta();
  const sync = require('../nucleu/sincronizare');
  scrie(loc, { 'operational/procese/nou/proces.md': proces('nou'), 'operational/procese/nou/activitati/nou.md': activitate('nou') });
  const atinse = sync.noteazaProceseleNoi(loc, { acum: new Date('2026-11-05T10:00:00.000Z') });
  assert.ok(atinse.includes('operational/procese/nou/proces.md'));
  assert.ok(!atinse.includes('operational/procese/observa/proces.md'), 'avea deja creat_la');
  assert.match(fs.readFileSync(path.join(loc, 'operational/procese/nou/proces.md'), 'utf8'), /^creat_la: 2026-11-05T10:00:00\.000Z$/m);
  assert.strictEqual(R.creat(loc, 'nou', '2026-11-05T10:00:00.000Z').toISOString(), '2026-11-05T10:00:00.000Z');
  assert.strictEqual(R.citesteProcese(loc).find((x) => x.id === 'nou').creat.toISOString(), '2026-11-05T10:00:00.000Z');
  // salvarea o pune singură; un proces deja urmărit nu se mai atinge
  scrie(loc, { 'operational/procese/altul/proces.md': proces('altul') });
  sync.salveaza(loc, 'proba');
  assert.match(fs.readFileSync(path.join(loc, 'operational/procese/altul/proces.md'), 'utf8'), /^creat_la: /m);
  fs.writeFileSync(path.join(loc, 'operational/procese/altul/proces.md'), proces('altul'));
  assert.deepStrictEqual(sync.noteazaProceseleNoi(loc), []);
});

test('data apariției într-o clonă scurtă: istoricul se întregește întâi, o dată', () => {
  const sursa = temp('fos-cloud-sursa-');
  scrie(sursa, { 'loc.yaml': 'id: s\nfel: organizatie\n', 'operational/procese/vechi/proces.md': proces('vechi') });
  git(sursa, 'init', '-q', '-b', 'main');
  git(sursa, 'add', '-A');
  execFileSync('git', [...GIT, 'commit', '-q', '-m', 'procesul'], { cwd: sursa, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-01T10:00:00Z', GIT_COMMITTER_DATE: '2026-10-01T10:00:00Z' } });
  for (let i = 0; i < 3; i++) {
    fs.writeFileSync(path.join(sursa, `nota-${i}.md`), `${i}\n`);
    git(sursa, 'add', '-A');
    execFileSync('git', [...GIT, 'commit', '-q', '-m', `nota ${i}`], { cwd: sursa, env: { ...process.env, GIT_AUTHOR_DATE: `2026-11-0${i + 1}T10:00:00Z`, GIT_COMMITTER_DATE: `2026-11-0${i + 1}T10:00:00Z` } });
  }
  const clona = path.join(temp('fos-cloud-clona-'), 'c');
  execFileSync('git', ['clone', '-q', '--depth', '1', `file://${sursa.replace(/\\/g, '/')}`, clona], { stdio: 'pipe' });
  assert.strictEqual(git(clona, 'rev-parse', '--is-shallow-repository'), 'true');
  assert.strictEqual(R.creat(clona, 'vechi').toISOString(), '2026-10-01T10:00:00.000Z');
  assert.strictEqual(git(clona, 'rev-parse', '--is-shallow-repository'), 'false');
});
