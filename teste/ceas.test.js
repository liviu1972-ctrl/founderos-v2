'use strict';
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const R = require('../nucleu/ceas');
const S = require('../nucleu/taskuri');
const C = require('../nucleu/cazuri');
const { pentruRulare } = require('../adaptoare/claude/actiuni');
const { argumenteRol, textProgramare, MARCAJ, agentulRolului } = require('../ceas');
const frana = require('../adaptoare/claude/frana');

const RADACINA = path.join(__dirname, '..');
process.env.FOUNDEROS_OM = 'liviu';
process.env.FOUNDEROS_CALCULATOR = 'desktop';
// liniștea se citește dintr-un folder gol, nu din transcrierile adevărate ale calculatorului
process.env.FOUNDEROS_CLAUDE_HOME = temp('fos-claude-gol-');

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}

const activitate = (id, { titlu = id, rol = 'knowledge', fel = 'autonom', unelte = [], pasi = [] } = {}) => `---\nid: ${id}\ntitlu: "${titlu}"\nrol: ${rol}\nfel_de_lucru: ${fel}\n${unelte.length ? `unelte_permise: [${unelte.join(', ')}]\n` : ''}---\n${pasi.length ? `\n## Pași\n\n${pasi.map((p, i) => `${i + 1}. ${p}`).join('\n')}\n` : ''}\n## Procedura\n\nNimic în afară.\n`;

const RAPORT = '---\nid: raport\ntitlu: "Raportul de noapte"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  fereastra: noaptea\ngazda: organizatie\nactivitati: [raport]\n---\n\nUn raport de noapte.\n';

// Rădăcina founderOS de probă: spațiul personal (cu calculatorul ceasului) și organizația Yobi, cu un proces zilnic de
// noapte, cu o singură activitate autonomă (arhitectura, scenariul D).
function radacina({ calculator = 'desktop', repetitie = false } = {}) {
  const r = temp('fos-ceas-');
  const personal = path.join(r, 'personal');
  const yobi = path.join(r, 'organizatii', 'yobi');
  scrie(personal, {
    'loc.yaml': `id: personal\nfel: personal\nadmin_agenti: liviu\n${calculator ? `calculator_ceas: ${calculator}\n` : ''}`,
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n',
    'drepturi.yaml': 'refuza: [sterge-definitiv, partajeaza]\n',
  });
  scrie(yobi, {
    'loc.yaml': `id: yobi\nfel: organizatie\nadmin_agenti: liviu\n${repetitie ? 'repetitie: true\n' : ''}`,
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: madalina\n    nume: Mădălina\n    nivel: membru\n',
    'roluri/knowledge/fisa.md': '---\nid: knowledge\ntitular: liviu\n---\n',
    'operational/procese/raport/proces.md': RAPORT,
    'operational/procese/raport/activitati/raport.md': activitate('raport', { titlu: 'Raportul', unelte: ['citire-fisiere', 'scriere-fisiere', 'citeste-email'], pasi: ['Citește notele.', 'Scrie raportul.'] }),
  });
  for (const d of [personal, yobi]) execFileSync('git', ['init', '-q'], { cwd: d });
  return { r, personal, yobi };
}

// Procesul „Ofertare” (arhitectura, scenariul C), pornit de om: calcul asistat, redactare autonomă, trimitere manuală.
// Fără procesul de noapte, ca bătăile să vadă doar ștafeta.
function cuOfertare(yobi, { antet = '' } = {}) {
  fs.rmSync(path.join(yobi, 'operational', 'procese', 'raport'), { recursive: true, force: true });
  scrie(yobi, {
    'roluri/vanzari/fisa.md': '---\nid: vanzari\ntitular: madalina\n---\n',
    'operational/procese/ofertare/proces.md': `---\nid: ofertare\ntitlu: "Ofertare"\n${antet}declansator:\n  fel: om\nactivitati: [calcul-pret, redactare, trimitere]\n---\n`,
    'operational/procese/ofertare/activitati/calcul-pret.md': activitate('calcul-pret', { titlu: 'Calculul prețului', rol: 'vanzari', fel: 'asistat', pasi: ['Ia costurile.'] }),
    'operational/procese/ofertare/activitati/redactare.md': activitate('redactare', { titlu: 'Redactarea ofertei', rol: 'vanzari', unelte: ['citeste-drive', 'scrie-drive'], pasi: ['Ia prețul din taskul precedent.', 'Completează șablonul.'] }),
    'operational/procese/ofertare/activitati/trimitere.md': activitate('trimitere', { titlu: 'Trimiterea ofertei', rol: 'vanzari', fel: 'manual' }),
  });
}

const MADALINA = { de: 'om:madalina' };

// Un caz de ofertare ajuns la redactare: calculul, asistat, l-a închis Mădălina.
function laRedactare(yobi, titlu = 'Ofertă client X') {
  const { caz, task } = C.deschide(yobi, { proces: 'ofertare', titlu }, MADALINA);
  const T1 = S.incheie(yobi, task.id, { versiune: task.versiune, rezultat: 'reusita', explicatie: 'prețul: 1.200 lei' }, MADALINA);
  const { urmator } = C.dupaInchidere(yobi, T1, {}, MADALINA);
  return { caz, T1, T2: urmator };
}

// Miercuri, 11 nov. 2026, ora 5:30: în fereastra „noaptea”, după locul zilei (orele 1–4).
const ACUM = new Date(2026, 10, 11, 5, 30);
const PESTE = (ore) => new Date(ACUM.getTime() + ore * 3600000);

test('cadența, ca în v1; pașii rulării sunt ai activității, iar o activitate fără pași dă un task fără checklist', () => {
  assert.deepStrictEqual(R.cadenta('la-14-zile'), { tip: 'zile', n: 14 });
  // rețeta 3: frecvențele pe luni mai rare și „niciodata”
  assert.deepStrictEqual(R.cadenta('trimestrial'), { tip: 'trimestrial', n: 90, luni: 3 });
  assert.deepStrictEqual(R.cadenta('niciodata'), { tip: 'niciodata', n: null });
  assert.strictEqual(R.cadenta('bianual'), null);
  const { yobi } = radacina();
  scrie(yobi, { 'operational/procese/raport/activitati/raport.md': activitate('raport', { titlu: 'Raportul' }) });
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  assert.deepStrictEqual(S.gaseste(yobi, l.task).pasi, [], 'în v1, fără pași, taskul primea un singur pas; acum rămâne fără checklist');
  assert.match(l.text, /activitatea nu are pași: urmezi procedura/);
});

test('scadente: procesul de azi apare; repetițiile, alt calculator și liniștea îl opresc', () => {
  const { personal } = radacina();
  const s = R.scadente(personal, { acum: ACUM });
  assert.deepStrictEqual(s.rulari.map((x) => x.ref), ['yobi/raport']);
  assert.match(R.scadente(radacina({ calculator: 'laptop' }).personal, { acum: ACUM }).motiv, /rulează pe „laptop”/);
  assert.match(R.scadente(radacina({ calculator: null }).personal, { acum: ACUM }).motiv, /niciun calculator/);
  assert.strictEqual(R.scadente(radacina({ repetitie: true }).personal, { acum: ACUM }).rulari.length, 0);
  // o altă sesiune a scris de curând în transcrierile locului: se amână
  const gol = process.env.FOUNDEROS_CLAUDE_HOME;
  const acasa = temp('fos-claude-');
  process.env.FOUNDEROS_CLAUDE_HOME = acasa;
  const { personal: p2, yobi: y2 } = radacina();
  const dir = path.join(acasa, 'projects', R.codProiect(y2));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'alta-sesiune.jsonl'), '{}\n');
  assert.match(R.scadente(p2, { acum: new Date() }).motiv || '', /nu e liniște/);
  assert.strictEqual(R.liniste([y2], { acum: new Date(), minute: 20 }).liniste, false);
  assert.strictEqual(R.liniste([y2], { acum: new Date(), minute: 20, sesiune: 'alta-sesiune' }).liniste, true);
  process.env.FOUNDEROS_CLAUDE_HOME = gol;
});

test('S21: frâna oprește bătaia goală înainte de model și lasă să treacă orice alt mesaj', () => {
  const { personal, yobi } = radacina();
  fs.rmSync(path.join(yobi, 'operational'), { recursive: true });
  const bate = (prompt) => execFileSync('node', [path.join(RADACINA, 'adaptoare', 'claude', 'frana.js')], {
    input: JSON.stringify({ prompt, session_id: 's1', cwd: personal }), env: { ...process.env, CLAUDE_PROJECT_DIR: personal },
  }).toString();
  const r = JSON.parse(bate('<scheduled-task name="ceas">\nEști ceasul founderOS.\nPașii…'));
  assert.strictEqual(r.decision, 'block');
  assert.match(r.reason, /^Nimic de rulat: niciun proces scadent și niciun task autonom de făcut\. .*0 tokeni/);
  assert.strictEqual(bate('Janice, ce am azi?'), '');
  // marcajul e același în frână și în textul sarcinii programate, care îl are pe primul rând
  assert.strictEqual(MARCAJ, 'Ești ceasul founderOS.');
  assert.strictEqual(frana.MARCAJ, MARCAJ);
  const text = textProgramare(personal);
  assert.ok(text.startsWith(`${MARCAJ}\n`) && frana.esteCeasul(text));
  assert.match(text, /ceas\.js" scadente/);
  assert.match(text, /<loc>\/<proces>#<task>/);
  assert.doesNotMatch(text, /rutin/i);
});

test('S21: un task de ștafetă lasă bătaia să treacă de frână', () => {
  const { personal, yobi } = radacina();
  cuOfertare(yobi);
  laRedactare(yobi);
  const iesire = execFileSync('node', [path.join(RADACINA, 'adaptoare', 'claude', 'frana.js')], {
    input: JSON.stringify({ prompt: `${MARCAJ}\nPașii…`, session_id: 's1', cwd: personal }), env: { ...process.env, CLAUDE_PROJECT_DIR: personal },
  }).toString();
  assert.strictEqual(iesire, '', 'e ceva de rulat: mesajul trece neschimbat');
});

test('S22: după zile ratate, o singură recuperare; după ea, nimic restant', () => {
  const { personal, yobi } = radacina();
  R.scrieRand(yobi, { inceput: new Date(2026, 10, 8, 3, 0).toISOString(), id: 'raport', rezultat: 'reusita' });
  const s = R.scadente(personal, { acum: ACUM });
  assert.strictEqual(s.rulari.length, 1);
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  assert.strictEqual(l.recuperare, true);
  const r = R.incheie(yobi, 'raport', { rezultat: 'reusita', rezumat: 'gata', acum: ACUM });
  assert.strictEqual(r.rezultat, 'recuperata');
  assert.strictEqual(R.scadente(personal, { acum: PESTE(1) }).rulari.length, 0);
  // o singură recuperare înseamnă un singur caz, al ultimei scadențe, închis cu rezultatul rulării
  assert.strictEqual(r.cazInchis, true);
  assert.deepStrictEqual(C.toate(yobi).map((x) => [x.id, x.stare, x.rezultat, x.declansator, x.deschis_de]), [['raport-2026-11-11', 'inchis', 'gata', 'timp', 'sistem']]);
});

test('S20: reluarea după lacătul expirat găsește același caz și același task, cu pașii bifați', () => {
  const { yobi } = radacina();
  const a = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  let T = S.gaseste(yobi, a.task);
  assert.deepStrictEqual(T.pasi.map((p) => p.text), ['Citește notele.', 'Scrie raportul.']);
  assert.deepStrictEqual([T.caz, T.activitate, T.responsabil, T.creare, T.titlu], ['raport-2026-11-11', 'raport', 'rol:knowledge', 'caz:raport-2026-11-11/raport', 'Raportul: Raportul de noapte, 2026-11-11']);
  S.bifeaza(yobi, a.task, { versiune: T.versiune, pas: T.pasi[0].id }, { de: 'rol:knowledge' });
  const dupa = PESTE(3); // lacătul (120 min) a expirat fără încheiere
  const b = R.incepe(yobi, 'raport', { acum: dupa, program: RADACINA });
  assert.deepStrictEqual([b.task, b.caz], [a.task, a.caz]);
  T = S.gaseste(yobi, b.task);
  assert.deepStrictEqual(T.pasi.map((p) => p.gata), [true, false]);
  assert.deepStrictEqual(R.rezultate(yobi, 'raport').map((x) => x.rezultat), ['asteapta']);
  assert.strictEqual(C.toate(yobi).length, 1, 'aceeași scadență, același caz');
  assert.strictEqual(S.toate(yobi).length, 1, 'și același task');
});

test('încheierea: „blocata” lasă taskul titularului, cu ce n-a putut face; lista rulărilor are rândul cu legătura', () => {
  const { yobi } = radacina();
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  assert.throws(() => R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA }), /rulează deja/);
  const r = R.incheie(yobi, 'raport', { rezultat: 'blocata', rezumat: 'trimiterea emailului a fost refuzată pe loc', acum: ACUM });
  const T = S.gaseste(yobi, l.task);
  assert.strictEqual(T.responsabil, 'om:liviu');
  assert.strictEqual(T.stare, 'de_facut');
  assert.match(T.comentarii[0].text, /blocata\. trimiterea emailului a fost refuzată pe loc/);
  const rulari = fs.readFileSync(path.join(yobi, 'memorie', 'rulari', '2026-11.md'), 'utf8');
  assert.match(rulari, new RegExp(`· raport · blocata · \\[task\\]\\(\\.\\./\\.\\./${l.caleTask}\\) · trimiterea`));
  assert.deepStrictEqual(R.rezultate(yobi, 'raport').map((x) => [x.rezultat, x.task]), [['blocata', `../../${l.caleTask}`]]);
  // cazul rămâne deschis, cu taskul la titular; când îl închide el, cazul se închide
  assert.deepStrictEqual([r.cazInchis, r.urmator, C.gaseste(yobi, l.caz).stare], [false, null, 'deschis']);
  const inchis = S.incheie(yobi, l.task, { versiune: T.versiune, rezultat: 'reusita', explicatie: 'trimis de mână' }, { de: 'om:liviu' });
  assert.deepStrictEqual(C.dupaInchidere(yobi, inchis, {}, { de: 'om:liviu' }), { urmator: null, cazInchis: true });
  assert.strictEqual(C.gaseste(yobi, l.caz).rezultat, 'trimis de mână');
});

test('pauza după două eșecuri și reluarea de om; limita abonamentului e „asteapta”', () => {
  const { yobi } = radacina();
  R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  assert.strictEqual(R.incheie(yobi, 'raport', { rezultat: 'esuata', rezumat: 'You have hit your session limit · limita abonamentului', acum: ACUM }).rezultat, 'asteapta');
  for (const zi of [9, 10]) R.scrieRand(yobi, { inceput: new Date(2026, 10, zi, 3).toISOString(), id: 'raport', rezultat: 'esuata' });
  assert.strictEqual(R.pauzaDupaEsecuri(R.rezultate(yobi, 'raport')), true);
  assert.throws(() => R.incepe(yobi, 'raport', { acum: PESTE(3), program: RADACINA }), /pe pauză după două eșecuri/);
  R.reia(yobi, 'raport');
  assert.strictEqual(R.pauzaDupaEsecuri(R.rezultate(yobi, 'raport')), false);
});

test('pe email: scadent la verifica_la de la ultima verificare; textul rulării dă fereastra mesajelor; un caz pe verificare', () => {
  const { personal, yobi } = radacina();
  scrie(yobi, {
    'operational/procese/cereri/proces.md': '---\nid: cereri\ntitlu: "Cererile de concediu"\ndeclansator:\n  fel: email\n  de_la: "manag.yobi@gmail.com"\n  subiect_contine: "cerere de concediu"\n  verifica_la: "4h"\ngazda: organizatie\nactivitati: [citire]\n---\n',
    'operational/procese/cereri/activitati/citire.md': activitate('citire', { titlu: 'Citirea cererilor', unelte: ['citeste-email', 'scrie-ciorne'] }),
  });
  fs.rmSync(path.join(yobi, 'operational', 'procese', 'raport'), { recursive: true });
  assert.deepStrictEqual(R.verifica(yobi), []);
  assert.deepStrictEqual(R.scadente(personal, { acum: ACUM }).rulari.map((x) => x.ref), ['yobi/cereri']);
  const l = R.incepe(yobi, 'cereri', { acum: ACUM, program: RADACINA });
  assert.match(l.text, /emailurile de la manag\.yobi@gmail\.com, cu „cerere de concediu” în subiect, venite după 2026-11-04T/);
  assert.strictEqual(l.caz, 'cereri-2026-11-11t05');
  assert.strictEqual(R.incheie(yobi, 'cereri', { rezultat: 'sarita', rezumat: 'niciun email nou', acum: ACUM }).cazInchis, true);
  assert.deepStrictEqual([C.gaseste(yobi, l.caz).declansator, C.gaseste(yobi, l.caz).rezultat], ['email', 'niciun email nou']);
  assert.strictEqual(R.scadente(personal, { acum: PESTE(3) }).rulari.length, 0, 'în 4 ore, nu');
  const dupa = new Date(ACUM.getTime() + 4 * 3600000 + 60000);
  assert.deepStrictEqual(R.scadente(personal, { acum: dupa }).rulari.map((x) => x.ref), ['yobi/cereri']);
  const l2 = R.incepe(yobi, 'cereri', { acum: dupa, program: RADACINA });
  assert.match(l2.text, new RegExp(`venite după ${ACUM.toISOString()}`));
  assert.strictEqual(l2.caz, 'cereri-2026-11-11t09');
  scrie(yobi, {
    'operational/procese/rea/proces.md': '---\nid: rea\ndeclansator:\n  fel: email\n  verifica_la: "10m"\nactivitati: [citire]\n---\n',
    'operational/procese/rea/activitati/citire.md': activitate('citire'),
  });
  assert.deepStrictEqual(R.verifica(yobi), ['operational/procese/rea/proces.md: lipsește de_la (adresa exactă a expeditorului)', 'operational/procese/rea/proces.md: verifica_la „10m”: de exemplu 4h sau 1d, cel puțin o oră']);
});

test('S20: o scadență oprită („asteapta”, „esuata”) se reia pe cazul ei și pe taskul ei, și la altă oră sau în altă zi (citirea critică din 12 nov.)', () => {
  const { yobi } = radacina();
  scrie(yobi, {
    'operational/procese/cereri/proces.md': '---\nid: cereri\ntitlu: "Cererile"\ndeclansator:\n  fel: email\n  de_la: "a@b.ro"\n  verifica_la: "1h"\ngazda: organizatie\nactivitati: [citire]\n---\n',
    'operational/procese/cereri/activitati/citire.md': activitate('citire', { titlu: 'Citirea', pasi: ['Citește.', 'Scrie.'] }),
  });
  const l = R.incepe(yobi, 'cereri', { acum: ACUM, program: RADACINA });
  R.incheie(yobi, 'cereri', { rezultat: 'asteapta', rezumat: 'limita abonamentului', acum: ACUM });
  const l2 = R.incepe(yobi, 'cereri', { acum: PESTE(2), program: RADACINA });
  assert.deepStrictEqual([l2.caz, l2.task], [l.caz, l.task], 'același caz și același task, nu cereri-…t07');
  R.incheie(yobi, 'cereri', { rezultat: 'reusita', rezumat: 'gata', acum: PESTE(2) });
  assert.strictEqual(C.gaseste(yobi, l.caz).stare, 'inchis');
  assert.strictEqual(C.toate(yobi).filter((x) => x.proces === 'cereri').length, 1);
  // procesul zilnic: eșuat azi, reluat mâine pe cazul de azi
  const r = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  R.incheie(yobi, 'raport', { rezultat: 'esuata', rezumat: 'n-a mers', acum: ACUM });
  const r2 = R.incepe(yobi, 'raport', { acum: PESTE(24), program: RADACINA });
  assert.deepStrictEqual([r2.caz, r2.task], [r.caz, r.task]);
});

test('§11, punctul 2: o activitate care citește din afară și are unelte de trimitere nu rulează; ceasul spune de ce', () => {
  const { personal, yobi } = radacina();
  scrie(yobi, { 'operational/procese/raport/activitati/raport.md': activitate('raport', { titlu: 'Raportul', unelte: ['citeste-email', 'trimite-email'] }).replace('---\n\n', 'citeste_din_afara: true\n---\n\n') });
  const s = R.scadente(personal, { acum: ACUM });
  assert.strictEqual(s.rulari.length, 0);
  assert.match(s.amanate.map((x) => x.motiv).join('\n'), /citește din afară și are unelte care trimit în afară \(trimite-email\)/);
  assert.throws(() => R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA }), /§11/);
});

test('rolul pornește în dontAsk, fără setările locale, doar cu uneltele activității și cu refuzurile omului', () => {
  const { yobi } = radacina();
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  const a = argumenteRol(yobi, l);
  const dupa = (f) => a[a.indexOf(f) + 1];
  assert.strictEqual(dupa('--permission-mode'), 'dontAsk');
  assert.strictEqual(dupa('--setting-sources'), 'user,project');
  assert.strictEqual(dupa('--agent'), 'knowledge');
  const permise = a.slice(a.indexOf('--allowedTools') + 1, a.indexOf('--disallowedTools'));
  assert.ok(permise.includes('Edit') && permise.includes('mcp__claude_ai_Gmail__search_threads'));
  assert.ok(!permise.some((u) => /send_message/.test(u)), 'trimiterea nu e în unelte_permise');
  // refuzurile omului se citesc din spațiul lui personal (personal/drepturi.yaml); într-o organizație, și lista
  // destinatarilor ei (10 dec.; §11, „Destinatarii organizației”)
  const refuzate = a.slice(a.indexOf('--disallowedTools') + 1, a.includes('--model') ? a.indexOf('--model') : undefined);
  assert.deepStrictEqual(refuzate.slice(0, 3), ['mcp__*__delete_draft', 'mcp__*__delete_label', 'mcp__*__share_file']);
  assert.match(refuzate[3], /^Edit\(\/\/.*\/organizatii\/yobi\/destinatari\.yaml\)$/);
  assert.strictEqual(refuzate.length, 4);
  // comenzile pe care textul rulării le cere rolului sunt printre uneltele oricărei rulări
  const comenzi = pentruRulare(['necunoscuta'], '/p').slice(3);
  for (const c of ['task.js', 'jurnal.js']) for (const u of ['Bash', 'PowerShell']) assert.ok(comenzi.includes(`${u}(node "/p/${c}":*)`), `${u} ${c}`);
});

test('ceas.js agent: asistentul unui rol pornit de curând (fără sesiune de atunci) se scrie înainte de rulare; unul pregătit nu are asistent (proba S30)', () => {
  const { yobi } = radacina();
  const f = path.join(yobi, '.claude', 'agents', 'knowledge.md');
  assert.ok(!fs.existsSync(f), 'niciun asistent înainte: rolul a fost pornit, dar nicio sesiune n-a pornit de atunci');
  agentulRolului(yobi, 'knowledge');
  assert.ok(fs.existsSync(f));
  fs.writeFileSync(path.join(yobi, 'roluri', 'knowledge', 'fisa.md'), '---\nid: knowledge\nstare: pregatit\ntitular: liviu\n---\n');
  assert.throws(() => agentulRolului(yobi, 'knowledge'), /nu are asistent/);
});

test('textul rulării: comenzile sunt task.js și jurnal.js; rolul lucrează în execuție și nu schimbă modelul; procedura e fișierul activității', () => {
  const { yobi } = radacina();
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: '/p' });
  assert.match(l.text, /^Te pornește ceasul founderOS, fără om de față/);
  assert.match(l.text, /Procesul „Raportul de noapte” \(raport\), activitatea „Raportul” \(raport\), rolul knowledge\. Cazul: raport-2026-11-11\./);
  assert.match(l.text, /Procedura: operational\/procese\/raport\/activitati\/raport\.md\. Taskul rulării: taskuri\/\d{4}\/t-\d{8}-[a-z0-9]{8}\.md/);
  // în forma care merge și în Bash, și în Windows PowerShell 5.1 (ghilimelele interioare cu \)
  assert.ok(l.text.includes(`node "/p/task.js" bifeaza ${l.task} '{\\"versiune\\": <n>, \\"pas\\": \\"<id>\\", \\"de\\": \\"rol:knowledge\\"}'`));
  assert.ok(l.text.includes('node "/p/jurnal.js" adauga \'{\\"subiect\\": \\"<câteva cuvinte>\\", \\"text\\": \\"<ce ai văzut>\\", \\"despre\\": \\"activitate:raport/raport\\", \\"de\\": \\"rol:knowledge\\"}\''));
  // 36a: observația agentului are subiect, fără id-uri (pe prima pagină apărea „…pe cazul contractare-client-2026…”)
  assert.match(l.text, /Subiectul e titlul observației pentru oameni: câteva cuvinte despre problemă, fără id-uri/);
  assert.match(l.text, /Lucrezi în execuție.*Modelul \(procese, activități, roluri, reguli\) nu-l schimbi/);
  assert.doesNotMatch(l.text, /rutin|sarcin/i);
  assert.deepStrictEqual(l.unelte, ['citire-fisiere', 'scriere-fisiere', 'citeste-email']);
});

test('S126, lucrul pregătit (raportul 105, §6): textul rulării următoare are alegerile omului la propunerile procesului, cel mult 1.200 de caractere; fără alegeri, nimic', () => {
  const K = require('../nucleu/contract');
  const { yobi } = radacina();
  const l1 = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  assert.doesNotMatch(l1.text, /Alegerile omului/, 'fără alegeri, nimic');
  const caz = C.gaseste(yobi, l1.caz);
  const propuneri = Array.from({ length: 15 }, (_, i) => `- Propunerea ${i + 1}, cu un titlu destul de lung ca să umple rândul · grupul ${i + 1}`);
  scrie(yobi, { [`${caz.cale.replace(/\.md$/, '')}/raport.md`]: `## Taskuri propuse\n\n- Plătește factura de făină · email de la moară\n${propuneri.join('\n')}\n` });
  R.incheie(yobi, 'raport', { rezultat: 'reusita', rezumat: '16 taskuri propuse', acum: PESTE(1) });
  const LIVIU = { de: 'om:liviu', client: 'test' };
  const r = K.executa(yobi, 'propus.lasa', { cheie: `propus:${l1.task}/1`, alegere: 'nu-e-cazul', motiv: 'am plătit-o ieri' }, LIVIU);
  assert.ok(!r.eroare, JSON.stringify(r.eroare));
  for (let i = 2; i <= 16; i++) assert.ok(!K.executa(yobi, 'propus.lasa', { cheie: `propus:${l1.task}/${i}`, alegere: 'facut' }, LIVIU).eroare);
  const l2 = R.incepe(yobi, 'raport', { acum: PESTE(24), program: RADACINA, oricum: true });
  const i = l2.text.indexOf('Alegerile omului la propunerile acestui proces, ultimele 14 zile');
  assert.ok(i > 0, l2.text);
  const bloc = l2.text.slice(i, l2.text.indexOf('\nLa final întorci'));
  assert.ok(bloc.length <= 1200, `${bloc.length} caractere`);
  assert.ok(bloc.split('\n').length - 1 <= 12, 'cel mult 12 rânduri');
  // cele mai noi întâi; „Nu e cazul”, scris primul, cade sub plafon, dar cu un plafon mai mare e acolo, cu motivul
  const tot = require('../nucleu/pregatite').randuriAlegeri(yobi, { proces: 'raport', max: 20, plafon: 5000, acum: PESTE(24) });
  assert.match(tot, /- \d+ [a-z.]+ · „Plătește factura de făină” · nu e cazul: „am plătit-o ieri”$/m);
});

// Din v1 (`tests/rutine.test.js`, „limita abonamentului…”; `mecanism/ai.js`, mesajul din 25 oct. 2026).
test('limita săptămânală e recunoscută; o limită a altui serviciu, spusă de rol, nu e limita abonamentului', () => {
  assert.ok(R.LIMITA_ATINSA.test("You've hit your weekly limit · resets 12pm"));
  assert.ok(R.LIMITA_ATINSA.test('Claude usage limit reached. Your limit will reset at 3pm.'));
  const { yobi } = radacina();
  R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  assert.strictEqual(R.incheie(yobi, 'raport', { rezultat: 'esuata', rezumat: "You've hit your weekly limit · resets 12pm", acum: ACUM }).rezultat, 'asteapta');
  R.incepe(yobi, 'raport', { acum: PESTE(3), program: RADACINA });
  assert.strictEqual(R.incheie(yobi, 'raport', { rezultat: 'esuata', rezumat: 'Airtable a răspuns cu rate limit la a treia cerere', acum: ACUM }).rezultat, 'esuata');
});

test('limita abonamentului: după 3 opriri într-o zi, procesul nu mai e luat până mâine', () => {
  const { personal, yobi } = radacina();
  for (let i = 0; i < 3; i++) {
    R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
    R.incheie(yobi, 'raport', { rezultat: 'asteapta', rezumat: 'limita abonamentului', acum: ACUM });
  }
  const s = R.scadente(personal, { acum: ACUM });
  assert.deepStrictEqual([s.rulari.length, s.amanate.map((x) => x.ref)], [0, ['yobi/raport']]);
  assert.match(s.amanate[0].motiv, /oprit azi de 3 ori de limita abonamentului/);
  assert.throws(() => R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA }), /oprit azi de 3 ori/);
  assert.strictEqual(S.toate(yobi).length, 1, 'toate încercările, pe același task');
});

test('pauza după două eșecuri nu e mută: taskul trece la titular, cu mențiune și cu comanda de reluare', () => {
  const { yobi } = radacina();
  R.scrieRand(yobi, { inceput: new Date(2026, 10, 10, 3).toISOString(), id: 'raport', rezultat: 'esuata' });
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  const r = R.incheie(yobi, 'raport', { rezultat: 'esuata', rezumat: 'tabelul nu s-a deschis', acum: ACUM });
  assert.strictEqual(r.pauza, true);
  const T = S.gaseste(yobi, l.task);
  assert.strictEqual(T.responsabil, 'om:liviu');
  assert.deepStrictEqual(T.comentarii[0].mentiuni, ['om:liviu']);
  assert.match(T.comentarii[0].text, /esuata\. tabelul nu s-a deschis Procesul e pe pauză după două eșecuri: îl reiei cu `ceas\.js reia yobi\/raport`\./);
});

test('un task al rulării închis între timp de om rămâne cum l-a lăsat el; rularea se încheie oricum', () => {
  const { yobi } = radacina();
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  const T = S.gaseste(yobi, l.task);
  S.incheie(yobi, l.task, { versiune: T.versiune, rezultat: 'nereusita', explicatie: 'nu mai e nevoie luna asta' }, { de: 'om:liviu' });
  const r = R.incheie(yobi, 'raport', { rezultat: 'reusita', rezumat: 'raport scris', acum: ACUM });
  assert.strictEqual(r.rezultat, 'reusita');
  const dupa = S.gaseste(yobi, l.task);
  assert.deepStrictEqual([dupa.stare, dupa.rezultat], ['incheiata', 'nereusita']);
  assert.match(dupa.comentarii[0].text, /reusita\. raport scris/);
  assert.strictEqual(R.lacat(yobi), null);
  // un task închis de om fără succes nu duce cazul mai departe: rămâne deschis, pentru om
  assert.deepStrictEqual([r.cazInchis, C.gaseste(yobi, l.caz).stare], [false, 'deschis']);
});

// Din v1 (`tests/rutine-oameni.test.js`, „verifica: executa…”).
test('verifica: gazda trebuie să fie un om al locului; varianta lăsată de sincronizare nu e un al doilea proces', () => {
  const { yobi } = radacina();
  assert.deepStrictEqual(R.verifica(yobi), []);
  const dir = path.join(yobi, 'operational', 'procese', 'raport');
  fs.writeFileSync(path.join(dir, 'proces.varianta-madalina-2026-11-11.md'), RAPORT);
  fs.copyFileSync(path.join(dir, 'activitati', 'raport.md'), path.join(dir, 'activitati', 'raport.varianta-madalina-2026-11-11.md'));
  assert.deepStrictEqual(R.citesteProcese(yobi).map((x) => x.id), ['raport']);
  assert.deepStrictEqual(R.verifica(yobi), []);
  fs.writeFileSync(path.join(dir, 'proces.md'), RAPORT.replace('gazda: organizatie', 'gazda: lucian'));
  assert.match(JSON.stringify(R.verifica(yobi)), /gazda „lucian” nu e un om al locului/);
});

test('registrul: un proces pe email a cărui primă activitate nu e autonomă apare la verifica și nu rulează', () => {
  // pe timp, o primă activitate a unui om e o rutină care începe cu un om (§19, 134; teste/rutina-cu-om.test.js)
  const { personal, yobi } = radacina();
  scrie(yobi, {
    'operational/procese/raport/proces.md': RAPORT.replace(/declansator:\n(?: {2}.*\n)+/, 'declansator:\n  fel: email\n  de_la: "a@b.ro"\n  verifica_la: 4h\n'),
    'operational/procese/raport/activitati/raport.md': activitate('raport', { fel: 'asistat' }),
  });
  assert.match(JSON.stringify(R.verifica(yobi)), /prima activitate \(„raport”\) trebuie să fie autonomă, nu „asistat”/);
  assert.strictEqual(R.scadente(personal, { acum: ACUM }).rulari.length, 0);
  assert.throws(() => R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA }), /prima activitate nu e autonomă/);
  assert.strictEqual(C.toate(yobi).length, 0, 'nu s-a deschis niciun caz');
  // un proces pornit de om nu e în registrul scadențelor
  cuOfertare(yobi);
  assert.deepStrictEqual(R.citesteProcese(yobi), []);
  assert.throws(() => R.incepe(yobi, 'ofertare', { acum: ACUM, program: RADACINA }), /nu e o rutină în .*: nu are declanșator automat/);
});

test('starea „proba”: ceasul vede procesul, dar nu îl rulează; „pauza” îl scoate', () => {
  const { personal, yobi } = radacina();
  const p = path.join(yobi, 'operational', 'procese', 'raport', 'proces.md');
  fs.writeFileSync(p, RAPORT.replace('stare: activ', 'stare: proba'));
  const s = R.scadente(personal, { acum: ACUM });
  assert.deepStrictEqual([s.rulari.length, s.proba.map((x) => x.ref)], [0, ['yobi/raport']]);
  assert.throws(() => R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA }), /e în probă/);
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA, proba: true });
  assert.strictEqual(R.incheie(yobi, 'raport', { rezultat: 'reusita', rezumat: 'proba a mers', acum: ACUM }).cazInchis, true);
  assert.strictEqual(C.gaseste(yobi, l.caz).stare, 'inchis');
  fs.writeFileSync(p, RAPORT.replace('stare: activ', 'stare: pauza'));
  const t = R.scadente(personal, { acum: PESTE(24) });
  assert.deepStrictEqual([t.rulari.length, t.proba.length], [0, 0]);
  assert.throws(() => R.incepe(yobi, 'raport', { acum: PESTE(24), program: RADACINA }), /e pe pauză/);
});

test('un rol pregătit, nepornit, nu primește rulări: scadența și ștafeta lui se amână, cu motivul, iar incepe refuză', () => {
  const { personal, yobi } = radacina();
  const fisa = path.join(yobi, 'roluri', 'knowledge', 'fisa.md');
  fs.writeFileSync(fisa, '---\nid: knowledge\nstare: pregatit\ntitular: liviu\n---\n');
  const s = R.scadente(personal, { acum: ACUM });
  assert.strictEqual(s.rulari.length, 0);
  assert.match(s.amanate.map((x) => `${x.ref}: ${x.motiv}`).join('\n'), /yobi\/raport: rolul „knowledge” e pregătit, nepornit/);
  assert.throws(() => R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA }), /pregătit, nepornit/);
  fs.writeFileSync(fisa, '---\nid: knowledge\ntitular: liviu\n---\n');
  assert.deepStrictEqual(R.scadente(personal, { acum: ACUM }).rulari.map((x) => x.ref), ['yobi/raport']);
  // ștafeta: activitatea autonomă din mijlocul unui caz, a unui rol pregătit
  cuOfertare(yobi);
  const { T2 } = laRedactare(yobi);
  fs.writeFileSync(path.join(yobi, 'roluri', 'vanzari', 'fisa.md'), '---\nid: vanzari\nstare: pregatit\ntitular: madalina\n---\n');
  const t = R.scadente(personal, { acum: PESTE(5) });
  assert.strictEqual(t.rulari.length, 0);
  assert.ok(t.amanate.some((x) => x.task === T2.id && /pregătit, nepornit/.test(x.motiv)));
});

test('scenariul D: procesul cu declanșator lunar deschide un caz pe lună și îl închide; ce nu poate face asistentul rămâne task la titular', () => {
  const { personal, yobi } = radacina();
  fs.rmSync(path.join(yobi, 'operational', 'procese', 'raport'), { recursive: true });
  scrie(yobi, {
    'roluri/ssm/fisa.md': '---\nid: ssm\ntitular: luciana\n---\n',
    'operational/procese/verificare-ssm/proces.md': '---\nid: verificare-ssm\ntitlu: "Verificarea lunară SSM"\nmacroproces: oameni\ndeclansator:\n  fel: timp\n  cadenta: lunar\n  fereastra: zi-lucratoare\ngazda: organizatie\nactivitati: [verificare]\n---\n',
    'operational/procese/verificare-ssm/activitati/verificare.md': activitate('verificare', { titlu: 'Verificarea', rol: 'ssm', unelte: ['citeste-drive'], pasi: ['Citește tabelul.', 'Notează ce expiră.'] }),
  });
  const urmatorul = (dupa) => R.calendar(yobi, { acum: dupa }).find((x) => x.id === 'verificare-ssm' && x.la > dupa);
  const loc1 = urmatorul(new Date(2026, 10, 1));
  const acum1 = new Date(loc1.la.getTime() + 30 * 60000);
  assert.deepStrictEqual(R.scadente(personal, { acum: acum1 }).rulari.map((x) => x.ref), ['yobi/verificare-ssm']);
  const l1 = R.incepe(yobi, 'verificare-ssm', { acum: acum1, program: RADACINA });
  assert.strictEqual(l1.caz, `verificare-ssm-${loc1.zi}`);
  const r1 = R.incheie(yobi, 'verificare-ssm', { rezultat: 'reusita', rezumat: 'nimic nu expiră luna asta', acum: acum1 });
  assert.deepStrictEqual([r1.rezultat, r1.cazInchis, r1.urmator], ['reusita', true, null]);
  const caz1 = C.gaseste(yobi, l1.caz);
  assert.deepStrictEqual([caz1.stare, caz1.rezultat, caz1.declansator, caz1.deschis_de, caz1.taskuri], ['inchis', 'nimic nu expiră luna asta', 'timp', 'sistem', [l1.task]]);
  assert.strictEqual(caz1.titlu, `Verificarea lunară SSM, ${loc1.zi}`);
  assert.strictEqual(S.gaseste(yobi, l1.task).stare, 'incheiata');
  // în aceeași lună nu mai e nimic scadent
  assert.strictEqual(R.scadente(personal, { acum: new Date(acum1.getTime() + 24 * 3600000) }).rulari.length, 0);
  // luna următoare: alt caz; agentul nu poate face tot, iar taskul rămâne la Luciana, titulara rolului
  const loc2 = urmatorul(acum1);
  assert.notStrictEqual(loc2.zi.slice(0, 7), loc1.zi.slice(0, 7));
  const acum2 = new Date(loc2.la.getTime() + 30 * 60000);
  assert.deepStrictEqual(R.scadente(personal, { acum: acum2 }).rulari.map((x) => [x.ref, x.recuperare]), [['yobi/verificare-ssm', false]]);
  const l2 = R.incepe(yobi, 'verificare-ssm', { acum: acum2, program: RADACINA });
  assert.strictEqual(l2.caz, `verificare-ssm-${loc2.zi}`);
  const r2 = R.incheie(yobi, 'verificare-ssm', { rezultat: 'blocata', rezumat: 'fișa medicală a lui Ion lipsește din tabel', acum: acum2 });
  assert.deepStrictEqual([r2.rezultat, r2.cazInchis], ['blocata', false]);
  const T2 = S.gaseste(yobi, l2.task);
  assert.deepStrictEqual([T2.responsabil, T2.stare, T2.comentarii[0].mentiuni], ['om:luciana', 'de_facut', ['om:luciana']]);
  assert.deepStrictEqual(C.toate(yobi).map((x) => [x.id, x.stare]), [[l1.caz, 'inchis'], [l2.caz, 'deschis']], 'un caz pe lună');
  // taskul trecut la om nu mai e luat de ceas; când îl închide Luciana, cazul se închide
  assert.strictEqual(R.scadente(personal, { acum: new Date(acum2.getTime() + 3600000) }).rulari.length, 0);
  const inchis = S.incheie(yobi, T2.id, { versiune: T2.versiune, rezultat: 'reusita', explicatie: 'am cerut fișa' }, { de: 'om:luciana' });
  assert.strictEqual(C.dupaInchidere(yobi, inchis, {}, { de: 'om:luciana' }).cazInchis, true);
});

test('ștafeta: taskul autonom din mijlocul unui caz deschis de om e luat de ceas la bătaia următoare și dă ștafeta mai departe', () => {
  const { personal, yobi } = radacina();
  cuOfertare(yobi);
  const { caz, task } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă client X' }, MADALINA);
  assert.strictEqual(R.scadente(personal, { acum: ACUM }).rulari.length, 0, 'calculul e asistat: taskul e la Mădălina, nu la ceas');
  const T1 = S.incheie(yobi, task.id, { versiune: task.versiune, rezultat: 'reusita', explicatie: 'prețul: 1.200 lei' }, MADALINA);
  const T2 = C.dupaInchidere(yobi, T1, {}, MADALINA).urmator;
  assert.strictEqual(T2.responsabil, 'rol:vanzari');
  const s = R.scadente(personal, { acum: ACUM });
  assert.deepStrictEqual(s.rulari.map((x) => [x.ref, x.stafeta, x.rol, x.caz, x.activitate]), [[`yobi/ofertare#${T2.id}`, true, 'vanzari', caz.id, 'redactare']]);
  assert.throws(() => R.incepe(yobi, 'ofertare', { acum: ACUM, program: RADACINA, task: T1.id }), /nu e autonomă/);
  const l = R.incepe(yobi, 'ofertare', { acum: ACUM, program: RADACINA, task: T2.id });
  assert.deepStrictEqual([l.id, l.stafeta, l.task, l.caz, l.activitate, l.rol, l.unelte], ['ofertare', true, T2.id, caz.id, 'redactare', 'vanzari', ['citeste-drive', 'scrie-drive']]);
  assert.match(l.text, /Procesul „Ofertare” \(ofertare\), activitatea „Redactarea ofertei” \(redactare\), rolul vanzari/);
  assert.doesNotMatch(l.text, /emailurile de la/);
  // lacătul e pe acest task: aceeași rulare nu pornește a doua oară, iar încheierea cere aceeași referință
  assert.strictEqual(R.scadente(personal, { acum: ACUM }).rulari.length, 0, 'locul are lacătul pus: bătaia nu-l mai ia');
  assert.throws(() => R.incepe(yobi, 'ofertare', { acum: ACUM, program: RADACINA, task: T2.id }), /rulează deja/);
  assert.throws(() => R.incheie(yobi, 'ofertare', { rezultat: 'reusita', acum: ACUM }), /nu rulează „ofertare” acum/);
  const r = R.incheie(yobi, 'ofertare', { rezultat: 'reusita', rezumat: 'ciorna ofertei e în Drive', acum: ACUM, task: T2.id });
  assert.deepStrictEqual([r.rezultat, r.cazInchis, r.pauza], ['reusita', false, false]);
  const T3 = S.gaseste(yobi, r.urmator);
  assert.deepStrictEqual([T3.activitate, T3.responsabil, T3.titlu], ['trimitere', 'om:madalina', 'Trimiterea ofertei: Ofertă client X']);
  assert.match(T3.descriere, /ciorna ofertei e în Drive/);
  // rularea de ștafetă se scrie cu <proces>/<activitate> și nu e a niciunei scadențe
  const rulari = fs.readFileSync(path.join(yobi, 'memorie', 'rulari', '2026-11.md'), 'utf8');
  assert.match(rulari, new RegExp(`· ofertare/redactare · reusita · \\[task\\]\\(\\.\\./\\.\\./${l.caleTask}\\) · ciorna`));
  assert.deepStrictEqual(R.rezultate(yobi, 'ofertare'), []);
  assert.deepStrictEqual(R.randuri(yobi).map((x) => x.id), ['ofertare/redactare']);
  assert.strictEqual(R.scadente(personal, { acum: ACUM }).rulari.length, 0, 'trimiterea e manuală: nimic pentru ceas');
});

test('ștafeta: „blocata” și „esuata” trec taskul la titular, fără pauză; „asteapta” îl lasă pentru bătaia următoare, de cel mult 3 ori pe zi', () => {
  const { personal, yobi } = radacina();
  cuOfertare(yobi);
  const a = laRedactare(yobi, 'Ofertă A');
  R.incepe(yobi, 'ofertare', { acum: ACUM, program: RADACINA, task: a.T2.id });
  let r = R.incheie(yobi, 'ofertare', { rezultat: 'blocata', rezumat: 'nu am acces la folderul clientului', acum: ACUM, task: a.T2.id });
  let T = S.gaseste(yobi, a.T2.id);
  assert.deepStrictEqual([r.rezultat, r.pauza, r.cazInchis, T.responsabil, T.stare, T.comentarii[0].mentiuni], ['blocata', false, false, 'om:madalina', 'de_facut', ['om:madalina']]);
  assert.match(T.comentarii[0].text, /blocata\. nu am acces la folderul clientului/);
  assert.strictEqual(C.gaseste(yobi, a.caz.id).stare, 'deschis');
  // două eșecuri la rând, pe două cazuri: taskurile trec la om, iar procesul nu intră pe pauză
  for (const titlu of ['Ofertă B', 'Ofertă C']) {
    const x = laRedactare(yobi, titlu);
    R.incepe(yobi, 'ofertare', { acum: ACUM, program: RADACINA, task: x.T2.id });
    r = R.incheie(yobi, 'ofertare', { rezultat: 'esuata', rezumat: 'șablonul nu s-a deschis', acum: ACUM, task: x.T2.id });
    T = S.gaseste(yobi, x.T2.id);
    assert.deepStrictEqual([r.rezultat, r.pauza, T.responsabil, T.comentarii[0].mentiuni], ['esuata', false, 'om:madalina', ['om:madalina']]);
    assert.doesNotMatch(T.comentarii[0].text, /pe pauză/);
  }
  assert.strictEqual(R.scadente(personal, { acum: ACUM }).rulari.length, 0, 'un task trecut la om nu mai e luat de ceas');
  // limita abonamentului: taskul rămâne la rol și e luat din nou, de cel mult 3 ori pe zi
  const d = laRedactare(yobi, 'Ofertă D');
  const ref = `yobi/ofertare#${d.T2.id}`;
  for (let i = 0; i < 3; i++) {
    assert.deepStrictEqual(R.scadente(personal, { acum: ACUM }).rulari.map((x) => x.ref), [ref]);
    R.incepe(yobi, 'ofertare', { acum: ACUM, program: RADACINA, task: d.T2.id });
    r = R.incheie(yobi, 'ofertare', { rezultat: 'esuata', rezumat: "You've hit your session limit", acum: ACUM, task: d.T2.id });
    assert.strictEqual(r.rezultat, 'asteapta');
    assert.strictEqual(S.gaseste(yobi, d.T2.id).responsabil, 'rol:vanzari');
  }
  const s = R.scadente(personal, { acum: ACUM });
  assert.deepStrictEqual([s.rulari.length, s.amanate.map((x) => x.ref)], [0, [ref]]);
  assert.match(s.amanate[0].motiv, /oprit azi de 3 ori de limita abonamentului/);
  assert.throws(() => R.incepe(yobi, 'ofertare', { acum: ACUM, program: RADACINA, task: d.T2.id }), /oprit azi de 3 ori/);
  assert.deepStrictEqual(R.scadente(personal, { acum: PESTE(24) }).rulari.map((x) => x.ref), [ref], 'a doua zi îl ia din nou');
});

test('ștafeta: o rulare întreruptă se reia pe același caz și pe același task, cu pașii bifați', () => {
  const { personal, yobi } = radacina();
  cuOfertare(yobi);
  const { caz, T2 } = laRedactare(yobi);
  const a = R.incepe(yobi, 'ofertare', { acum: ACUM, program: RADACINA, task: T2.id });
  S.bifeaza(yobi, T2.id, { versiune: T2.versiune, pas: T2.pasi[0].id }, { de: 'rol:vanzari' });
  // calculatorul s-a oprit: lacătul (120 min) expiră fără încheiere, iar bătaia următoare găsește același task
  assert.strictEqual(R.scadente(personal, { acum: PESTE(1) }).rulari.length, 0, 'cât ține lacătul, nu');
  assert.deepStrictEqual(R.scadente(personal, { acum: PESTE(3) }).rulari.map((x) => x.ref), [`yobi/ofertare#${T2.id}`]);
  const b = R.incepe(yobi, 'ofertare', { acum: PESTE(3), program: RADACINA, task: T2.id });
  assert.deepStrictEqual([b.task, b.caz], [a.task, caz.id]);
  assert.deepStrictEqual(S.gaseste(yobi, T2.id).pasi.map((p) => p.gata), [true, false]);
  assert.deepStrictEqual(R.randuri(yobi).map((x) => [x.id, x.rezultat, x.rezumat]), [['ofertare/redactare', 'asteapta', 'lacătul a expirat fără încheiere']]);
  assert.strictEqual(S.toate(yobi).filter((x) => x.activitate === 'redactare').length, 1);
});

test('ștafeta: primul task al unei scadențe nu e al ei; plafoanele, starea procesului și gazda se aplică', () => {
  const { personal, yobi } = radacina();
  // procesul de noapte a eșuat azi: taskul lui rămâne la rol, dar îl reia scadența (mâine), nu ștafeta
  R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  R.incheie(yobi, 'raport', { rezultat: 'esuata', rezumat: 'tabelul nu s-a deschis', acum: ACUM });
  let s = R.scadente(personal, { acum: PESTE(0.25) });
  assert.deepStrictEqual([s.rulari.length, s.amanate.map((x) => [x.ref, x.motiv])], [0, [['yobi/raport', 'a eșuat azi; reîncerc mâine']]]);
  // trei taskuri de ștafetă: două la o bătaie (plafonul bătăii), restul la următoarea
  cuOfertare(yobi);
  const trei = ['A', 'B', 'C'].map((x) => laRedactare(yobi, `Ofertă ${x}`).T2.id);
  s = R.scadente(personal, { acum: ACUM });
  assert.deepStrictEqual([s.rulari.length, s.amanate.length, s.amanate[0].motiv], [2, 1, 'plafonul bătăii']);
  assert.ok(s.rulari.every((x) => trei.includes(x.task)));
  // politica locului se citește din `ceas:` în loc.yaml
  fs.appendFileSync(path.join(yobi, 'loc.yaml'), 'ceas:\n  max_pe_bataie: 1\n');
  assert.strictEqual(R.politica(yobi).max_pe_bataie, 1);
  assert.strictEqual(R.scadente(personal, { acum: ACUM }).rulari.length, 1);
  // plafonul zilei numără și rulările de ștafetă: după una făcută azi, cu max_pe_zi 1, nu mai pornește nimic
  R.incepe(yobi, 'ofertare', { acum: ACUM, program: RADACINA, task: trei[2] });
  R.incheie(yobi, 'ofertare', { rezultat: 'blocata', rezumat: 'lipsește șablonul', acum: ACUM, task: trei[2] });
  fs.appendFileSync(path.join(yobi, 'loc.yaml'), '  max_pe_zi: 1\n');
  s = R.scadente(personal, { acum: ACUM });
  assert.deepStrictEqual([s.rulari.length, s.motiv, s.amanate.map((x) => x.motiv)], [0, 'plafonul zilei e atins', ['plafonul zilei', 'plafonul zilei']]);
  fs.writeFileSync(path.join(yobi, 'loc.yaml'), 'id: yobi\nfel: organizatie\nadmin_agenti: liviu\n');
  // în probă, ceasul vede taskurile, dar nu le rulează; pe pauză, nu le ia deloc
  const p = path.join(yobi, 'operational', 'procese', 'ofertare', 'proces.md');
  const text = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, text.replace('declansator:', 'stare: proba\ndeclansator:'));
  s = R.scadente(personal, { acum: ACUM });
  assert.deepStrictEqual([s.rulari.length, s.proba.length], [0, 2]);
  assert.throws(() => R.incepe(yobi, 'ofertare', { acum: ACUM, program: RADACINA, task: trei[0] }), /e în probă/);
  fs.writeFileSync(p, text.replace('declansator:', 'stare: pauza\ndeclansator:'));
  s = R.scadente(personal, { acum: ACUM });
  assert.deepStrictEqual([s.rulari.length, s.proba.length], [0, 0]);
  // gazda: lipsa ei înseamnă administratorul agenților. Din 10 dec. (revizuită), o altă gazdă scrisă pe proces ia doar
  // ce cere calculator; redactarea (Drive, din cont) rămâne pe ceasul organizației
  fs.writeFileSync(p, text.replace('declansator:', 'gazda: madalina\ndeclansator:'));
  assert.strictEqual(R.scadente(personal, { acum: ACUM }).rulari.length, 2);
  const red = path.join(yobi, 'operational', 'procese', 'ofertare', 'activitati', 'redactare.md');
  const textRed = fs.readFileSync(red, 'utf8');
  fs.writeFileSync(red, textRed.replace('citeste-drive, scrie-drive', 'citeste-drive, scrie-drive, citeste-erp'));
  assert.strictEqual(R.scadente(personal, { acum: ACUM }).rulari.length, 0);
  assert.throws(() => R.incepe(yobi, 'ofertare', { acum: ACUM, program: RADACINA, task: trei[0] }), /are gazda „madalina”/);
  fs.writeFileSync(red, textRed);
  fs.writeFileSync(p, text);
  assert.strictEqual(R.scadente(personal, { acum: ACUM }).rulari.length, 2);
});

test('gazda: „organizatie” sau lipsa ei e administratorul agenților; în spațiul personal fără admin_agenti, omul locului', () => {
  const { personal, yobi } = radacina();
  assert.strictEqual(R.omulProcesului(yobi, { gazda: 'organizatie' }), 'liviu');
  assert.strictEqual(R.omulProcesului(yobi, { gazda: null }), 'liviu');
  assert.strictEqual(R.omulProcesului(yobi, { gazda: 'madalina' }), 'madalina');
  fs.writeFileSync(path.join(personal, 'loc.yaml'), 'id: personal\nfel: personal\ncalculator_ceas: desktop\n');
  assert.strictEqual(R.omulProcesului(personal, { gazda: null }), 'liviu');
  fs.writeFileSync(path.join(yobi, 'loc.yaml'), 'id: yobi\nfel: organizatie\n');
  assert.strictEqual(R.omulProcesului(yobi, { gazda: null }), '', 'o organizație fără administrator al agenților nu are gazdă');
  // procesul personal fără gazdă scrisă rulează pe ceasul omului
  scrie(personal, {
    'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\ntitular: liviu\n---\n',
    'operational/procese/dimineata/proces.md': '---\nid: dimineata\ntitlu: "Dimineața"\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  fereastra: noaptea\nactivitati: [rezumat]\n---\n',
    'operational/procese/dimineata/activitati/rezumat.md': activitate('rezumat', { rol: 'personal-asistent' }),
  });
  assert.ok(R.scadente(personal, { acum: ACUM }).rulari.some((x) => x.ref === 'personal/dimineata'));
});

test('ceas.js: scadente, incepe și incheie cu referința de ștafetă; ceas --aici scrie calculator_ceas', () => {
  const { personal, yobi } = radacina({ calculator: null });
  cuOfertare(yobi);
  const { T2 } = laRedactare(yobi);
  const ceas = (...args) => execFileSync('node', [path.join(RADACINA, 'ceas.js'), ...args, '--loc', personal], { env: process.env }).toString();
  assert.match(ceas('scadente'), /Nimic de rulat: niciun calculator nu e ales pentru ceas \(calculator_ceas în personal\/loc\.yaml\)/);
  assert.match(ceas('ceas', '--aici'), /Ales pentru ceas: desktop/);
  assert.match(fs.readFileSync(path.join(personal, 'loc.yaml'), 'utf8'), /^calculator_ceas: desktop/m);
  assert.ok(ceas('ceas', '--programare').startsWith(MARCAJ));
  const ref = `yobi/ofertare#${T2.id}`;
  assert.deepStrictEqual(JSON.parse(ceas('scadente', '--json')).rulari.map((x) => x.ref), [ref]);
  assert.match(ceas('incepe', ref), new RegExp(`^Început: ${ref} \\(vanzari\\), cazul ofertare-\\d{8}-[a-z0-9]{8}, taskul taskuri/`));
  assert.match(ceas('incheie', ref, '--rezultat', 'reusita', '--rezumat', 'ciorna e în Drive'), /^Încheiat: .*, reusita; taskul taskuri\/.*; urmează taskul t-\d{8}-[a-z0-9]{8}\.\n$/);
  // §8, pasul 5 al unei rulări: programul salvează repo-ul locului (proba S30: încheierea rămânea necomisă)
  assert.strictEqual(execFileSync('git', ['status', '--porcelain'], { cwd: yobi }).toString(), '');
  assert.match(execFileSync('git', ['log', '-1', '--format=%s'], { cwd: yobi }).toString(), new RegExp(`^Rularea ceasului: ${ref}, reusita`));
  // starea locului o face programul la sfârșitul rulării, și pleacă odată cu ea (memoria organizației §10, P6)
  const stare = fs.readFileSync(path.join(yobi, 'memorie', 'stare.md'), 'utf8');
  assert.match(stare, /Starea o face programul/);
  assert.match(stare, /## Cazurile în lucru: 1\n\n- `ofertare`: /);
  assert.match(ceas('stare'), /yobi:\n {2}—/);
  assert.match(ceas('verifica'), /personal:\n {2}—\nyobi:\n {2}—/);
});

test('frâna oprește și programarea rămasă cu marcajul de dinaintea rescrierii, fără model', () => {
  const { spawnSync } = require('node:child_process');
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'adaptoare', 'claude', 'frana.js')], { input: JSON.stringify({ prompt: 'Ești ceasul rutinelor founderOS.\nLucrezi în …' }), encoding: 'utf8' });
  const o = JSON.parse(r.stdout);
  assert.strictEqual(o.decision, 'block');
  assert.match(o.reason, /ceas\.js ceas --programare/);
});

// ---------- Calendarul, din v1 (`tests/rutine.test.js`), adaptat la procese (citirea critică din 12 nov.) ----------

// Procese cu declanșator pe timp, fiecare cu o activitate autonomă, în Yobi; `ceas` e politica din loc.yaml.
function cuProcese(yobi, procese, ceas = '') {
  fs.rmSync(path.join(yobi, 'operational', 'procese', 'raport'), { recursive: true, force: true });
  if (ceas) fs.appendFileSync(path.join(yobi, 'loc.yaml'), `ceas:\n${ceas}`);
  for (const [id, cadenta, fereastra = 'oricand'] of procese) {
    scrie(yobi, {
      [`operational/procese/${id}/proces.md`]: `---\nid: ${id}\ntitlu: "Procesul ${id}"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: ${cadenta}\n  fereastra: ${fereastra}\ngazda: organizatie\nactivitati: [lucru]\n---\n`,
      [`operational/procese/${id}/activitati/lucru.md`]: activitate('lucru', { titlu: 'Lucrul' }),
    });
  }
}
const local = (an, luna, zi, ora) => new Date(an, luna - 1, zi, ora, 0, 0, 0);

test('calendarul (din v1): determinist, cu loc fix din id, fără zile peste plafon și fără lunarele grămadă pe 1', () => {
  const { yobi } = radacina();
  cuProcese(yobi, Array.from({ length: 12 }, (_, i) => [`lunara-${i}`, 'lunar']), '  max_pe_zi: 1\n');
  const pol = R.politica(yobi);
  const a = R.calendar(yobi, { acum: local(2026, 10, 15, 10), zile: 31, pol });
  const b = R.calendar(yobi, { acum: local(2026, 10, 3, 22), zile: 31, pol });
  const cheie = (c) => c.filter((x) => x.zi >= '2026-10-15' && x.zi <= '2026-11-09').map((x) => `${x.id}@${x.la.toISOString()}`);
  assert.deepStrictEqual(cheie(a), cheie(b), 'aceeași lună, același calendar');
  const pe = new Map();
  for (const x of a) pe.set(x.zi, (pe.get(x.zi) || 0) + 1);
  assert.ok([...pe.values()].every((n) => n <= 1), 'nicio zi peste plafon');
  const noiembrie = R.calendar(yobi, { acum: local(2026, 10, 15, 10), zile: 60, pol }).filter((x) => x.zi.startsWith('2026-11'));
  assert.strictEqual(new Set(noiembrie.map((x) => x.id)).size, 12, 'fiecare lunară o dată în noiembrie');
  assert.strictEqual(new Set(noiembrie.map((x) => x.zi)).size, 12, 'nu grămadă în aceeași zi');
  assert.strictEqual(R.hash('analiza'), R.hash('analiza'));
});

test('fereastra zilei lucrătoare (din v1): locurile cad doar luni–vineri, între 9 și 17; săptămânalul, o dată pe săptămână', () => {
  const { yobi } = radacina();
  cuProcese(yobi, [...['a', 'b', 'c', 'd'].map((x) => [`z-${x}`, 'la-3-zile', 'zi-lucratoare']), ['sapt', 'saptamanal', 'zi-lucratoare']]);
  const c = R.calendar(yobi, { acum: local(2026, 10, 15, 10), zile: 40 });
  assert.ok(c.length > 20);
  for (const x of c) {
    assert.ok(x.la.getDay() >= 1 && x.la.getDay() <= 5, `${x.id} ${x.zi}`);
    assert.ok(x.ora >= 9 && x.ora < 17, `${x.id} ${x.ora}`);
  }
  const sapt = c.filter((x) => x.id === 'sapt').map((x) => x.la.getTime());
  assert.ok(sapt.length >= 5);
  for (let i = 1; i < sapt.length; i++) assert.strictEqual(Math.round((sapt[i] - sapt[i - 1]) / 86400000), 7, 'la o săptămână');
});

test('plafonul (din v1): cel mult 2 procese pe bătaie și cel mult max_pe_zi pe zi', () => {
  const { personal, yobi } = radacina();
  cuProcese(yobi, ['a', 'b', 'c'].map((x) => [`zi-${x}`, 'zilnic']), '  max_pe_zi: 3\n');
  const ziua = local(2026, 10, 15, 21);
  const ruleaza = (id, acum) => { R.incepe(yobi, id, { acum, program: RADACINA }); R.incheie(yobi, id, { rezultat: 'reusita', rezumat: 'gata', acum }); };
  const s = R.scadente(personal, { acum: ziua });
  assert.strictEqual(s.rulari.length, 2);
  assert.strictEqual(s.amanate.filter((x) => x.motiv === 'plafonul bătăii').length, 1);
  for (const x of s.rulari) ruleaza(x.id, ziua);
  const t = R.scadente(personal, { acum: PESTE_DIN(ziua, 1) });
  assert.strictEqual(t.rulari.length, 1, 'a treia, la bătaia următoare');
  ruleaza(t.rulari[0].id, PESTE_DIN(ziua, 1));
  // ziua plină: nimic nu mai pornește, iar motivul e plafonul zilei
  const doi = radacina();
  cuProcese(doi.yobi, ['a', 'b'].map((x) => [`zi-${x}`, 'zilnic']), '  max_pe_zi: 1\n');
  const u = R.scadente(doi.personal, { acum: ziua });
  assert.strictEqual(u.rulari.length, 1);
  R.incepe(doi.yobi, u.rulari[0].id, { acum: ziua, program: RADACINA });
  R.incheie(doi.yobi, u.rulari[0].id, { rezultat: 'reusita', rezumat: 'gata', acum: ziua });
  const v = R.scadente(doi.personal, { acum: PESTE_DIN(ziua, 1) });
  assert.deepStrictEqual(v.rulari, []);
  assert.strictEqual(v.amanate[0].motiv, 'plafonul zilei');
});
const PESTE_DIN = (d, ore) => new Date(d.getTime() + ore * 3600000);

test('rulările ceasului nu mai stau în memorie/stare.md (D §6, P5a): incheie n-o atinge, secțiunea veche se scoate, iar `cazute` dă rândul de pornire', () => {
  const { yobi } = radacina();
  const f = path.join(yobi, 'memorie', 'stare.md');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const sesiune = '# Starea\n\n- Raportul: îl scrie rolul la rulare (scris de o sesiune).\n';
  fs.writeFileSync(f, sesiune);
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  R.incheie(yobi, 'raport', { rezultat: 'esuata', rezumat: 'trimiterea a căzut', acum: ACUM });
  assert.strictEqual(fs.readFileSync(f, 'utf8'), sesiune, 'rularea nu scrie în stare; starea o reface programul, după încheiere (`ceas.js incheie`, memoria organizației §10)');
  // la pornire: un rând doar pentru ce a căzut sau așteaptă, după ultima rulare a fiecărui proces
  assert.deepStrictEqual(R.cazute(yobi, { acum: PESTE(1) }).map((x) => [x.id, x.rezultat]), [['raport', 'esuata']]);
  const T = S.gaseste(yobi, l.task);
  S.modifica(yobi, l.task, { versiune: T.versiune, responsabil: 'rol:raport' }, { de: 'om:liviu' });
  R.incepe(yobi, 'raport', { acum: PESTE(1), program: RADACINA, oricum: true });
  R.incheie(yobi, 'raport', { rezultat: 'reusita', rezumat: 'raportul e gata', acum: PESTE(1) });
  assert.deepStrictEqual(R.cazute(yobi, { acum: PESTE(2) }), [], 'reluată cu bine: nimic de spus');
  assert.deepStrictEqual(R.cazute(yobi, { acum: PESTE(24 * 9) }), [], 'doar ultimele 7 zile');
  // secțiunea veche (09) se scoate întreagă; ce au scris sesiunile, înainte și după ea, rămâne
  fs.writeFileSync(f, `${sesiune}\n## Rulările ceasului\n\nSecțiunea e a programului.\n\n- \`raport-2026-11-11\`: cazul e închis\n\n## Fire active\n\n- **Oferta**: joi.\n`);
  assert.strictEqual(R.scoateRularileDinStare(yobi), true);
  assert.strictEqual(fs.readFileSync(f, 'utf8'), `${sesiune}\n## Fire active\n\n- **Oferta**: joi.\n`);
  assert.strictEqual(R.scoateRularileDinStare(yobi), false, 'a doua oară nu schimbă nimic');
});

test('fereastra ca interval de ore pe proces (`ore: 7-9`), cu zilele ferestrei sau în orice zi (09)', () => {
  const { yobi } = radacina();
  cuProcese(yobi, [['dimineata', 'zilnic', 'zi-lucratoare']]);
  const f = path.join(yobi, 'operational/procese/dimineata/proces.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('  fereastra: zi-lucratoare\n', '  fereastra: zi-lucratoare\n  ore: 7-9\n'));
  scrie(yobi, {
    'operational/procese/oricand-ore/proces.md': '---\nid: oricand-ore\ntitlu: "Seara"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  ore: 19-20\ngazda: organizatie\nactivitati: [lucru]\n---\n',
    'operational/procese/oricand-ore/activitati/lucru.md': activitate('lucru', { titlu: 'Lucrul' }),
  });
  assert.deepStrictEqual(R.verifica(yobi), []);
  const cal = R.calendar(yobi, { acum: local(2026, 11, 9, 6), zile: 14 });
  const dim = cal.filter((x) => x.id === 'dimineata');
  assert.ok(dim.length && dim.every((x) => [7, 8].includes(x.ora) && ![0, 6].includes(x.la.getDay())), 'între 7 și 9, doar în zile lucrătoare');
  const sea = cal.filter((x) => x.id === 'oricand-ore');
  assert.ok(sea.some((x) => x.la.getDay() === 0) && sea.every((x) => x.ora === 19), 'fără fereastră: orice zi, la 19');
  // fereastra procesului: zilele lucrătoare, orele 7–9, cu textul ei
  assert.deepStrictEqual(R.fereastraLui({ fereastra: 'zi-lucratoare', ore: { de: 7, pana: 9 } }), { zile: [1, 2, 3, 4, 5], permis: [7, 9], loc: [7, 9], text: 'zi lucrătoare, 7–9' });
  assert.strictEqual(R.fereastraLui({ fereastra: 'oricand', ore: { de: 19, pana: 20 } }).text, '19–20');
  assert.match(require('../nucleu/model').declansatorText({ fel: 'timp', cadenta: 'zilnic', fereastra: 'zi-lucratoare', ore: '7-9' }), /zilnic, în zi lucrătoare, între 7 și 9/);
  // ore greșite se spun la verificare
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('ore: 7-9', 'ore: 9-7'));
  assert.ok(R.verifica(yobi).some((m) => /orele „9-7”: un interval în aceeași zi/.test(m)));
});

// ---------- Pachetul 13: hotărârile la rapoartele 09–12 ----------

const comite = (dir, data) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qam', 'model'], {
  cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: data.toISOString(), GIT_COMMITTER_DATE: data.toISOString() },
});

test('un proces nou nu recuperează scadențe dinaintea apariției lui în loc (13; rapoartele 11 și 12)', () => {
  const { personal, yobi } = radacina();
  // procesul a intrat în loc azi la 5:00, după locul zilei (1–4 noaptea): azi nu e nimic scadent
  execFileSync('git', ['add', '-A'], { cwd: yobi });
  comite(yobi, new Date(2026, 10, 11, 5, 0));
  assert.deepStrictEqual(R.scadente(personal, { acum: ACUM }).rulari, []);
  assert.throws(() => R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA }), /nu e scadent/);
  // a doua zi, locul zilei e scadent, fără recuperare
  const maine = PESTE(24);
  assert.deepStrictEqual(R.scadente(personal, { acum: maine }).rulari.map((x) => [x.ref, x.recuperare]), [['yobi/raport', false]]);
  // un proces lunar instalat pe 23 dec. nu recuperează luna trecută
  const { personal: p2, yobi: y2 } = radacina();
  cuProcese(y2, [['raport-lunar', 'lunar']]);
  execFileSync('git', ['add', '-A'], { cwd: y2 });
  comite(y2, new Date(2026, 11, 23, 12, 0));
  assert.deepStrictEqual(R.scadente(p2, { acum: new Date(2026, 11, 24, 12, 0) }).rulari, []);
});

test('procesul lunar cu zi fixă („ziua: 1”); raportul lunar și verificarea de securitate cad în primele trei zile (13)', () => {
  const { yobi } = radacina();
  cuProcese(yobi, [['lunara', 'lunar']]);
  const f = path.join(yobi, 'operational/procese/lunara/proces.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('  cadenta: lunar\n', '  cadenta: lunar\n  ziua: 1\n'));
  assert.deepStrictEqual(R.verifica(yobi), []);
  const zile = R.calendar(yobi, { acum: local(2026, 11, 15, 10), zile: 90 }).map((x) => x.la.getDate());
  assert.ok(zile.length >= 3 && zile.every((z) => z === 1), String(zile));
  assert.match(require('../nucleu/model').declansatorText({ fel: 'timp', cadenta: 'lunar', ziua: '1' }), /^lunar, pe 1/);
  // ziua se spune doar la lunar, între 1 și 28
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('ziua: 1', 'ziua: 31'));
  assert.ok(R.verifica(yobi).some((m) => /ziua „31”: doar la cadențele pe luni \(lunar, trimestrial, semestrial, anual\)/.test(m)));
  // șabloanele: raportul pe 1, securitatea pe 2, în orice zi a săptămânii
  for (const [sablon, zi] of [['raport-lunar', 1], ['securitate', 2]]) {
    const t = fs.readFileSync(path.join(RADACINA, 'sabloane', 'procese', sablon, 'proces.md'), 'utf8');
    assert.ok(t.includes(`\n  ziua: ${zi}\n`), sablon);
    assert.ok(!t.includes('fereastra: zi-lucratoare'), sablon);
  }
});

test('costul rulării (total_cost_usd) se scrie în rândul din memorie/rulari (13)', () => {
  const { yobi } = radacina();
  R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  R.costInLacat(yobi, 0.2512);
  R.incheie(yobi, 'raport', { rezultat: 'reusita', rezumat: 'gata', acum: ACUM });
  const r = R.randuri(yobi);
  assert.deepStrictEqual(r.map((x) => [x.id, x.rezultat, x.cost, x.rezumat]), [['raport', 'reusita', 0.2512, 'gata']]);
  assert.ok(fs.readFileSync(path.join(yobi, 'memorie', 'rulari', '2026-11.md'), 'utf8').includes(' · 0.2512 $ · gata\n'));
  // un rând fără cost se citește la fel
  R.scrieRand(yobi, { inceput: PESTE(2).toISOString(), id: 'raport', rezultat: 'sarita', rezumat: 'nimic' });
  assert.strictEqual(R.randuri(yobi)[1].cost, null);
});

test('ceas.js agent primește modelul din proces sau din loc.yaml; fără ele, „cel ieftin” al programului, nu cel al contului (13; Liviu, 1 dec.)', () => {
  const { yobi } = radacina();
  const model = (l) => { const a = argumenteRol(yobi, l); return a.includes('--model') ? a[a.indexOf('--model') + 1] : null; };
  let l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  assert.strictEqual(model(l), 'sonnet', 'mai ieftin decât cel implicit al contului, dar nu cel mai ieftin');
  R.incheie(yobi, 'raport', { rezultat: 'reusita', rezumat: 'proba', acum: ACUM });
  fs.appendFileSync(path.join(yobi, 'loc.yaml'), 'modele:\n  ieftin: claude-sonnet-5-4\n');
  l = R.incepe(yobi, 'raport', { acum: PESTE(24), program: RADACINA });
  assert.strictEqual(model(l), 'claude-sonnet-5-4', 'locul își poate alege „cel ieftin”');
  R.incheie(yobi, 'raport', { rezultat: 'reusita', rezumat: 'proba', acum: PESTE(24) });
  fs.appendFileSync(path.join(yobi, 'loc.yaml'), 'model: claude-sonnet-5-5\n');
  l = R.incepe(yobi, 'raport', { acum: PESTE(48), program: RADACINA });
  assert.strictEqual(model(l), 'claude-sonnet-5-5');
  R.incheie(yobi, 'raport', { rezultat: 'reusita', rezumat: 'proba', acum: PESTE(48) });
  // al agentului, din fișa rolului, înaintea celui al organizației (Liviu, 1 dec.: „la fiecare agent modelul”)
  const fisa = path.join(yobi, 'roluri', l.rol, 'fisa.md');
  const original = fs.readFileSync(fisa, 'utf8');
  fs.writeFileSync(fisa, '---\nid: knowledge\ntitular: liviu\nmodel: haiku\n---\n');
  assert.strictEqual(R.modelulRularii(yobi, { rol: l.rol }), 'haiku', 'asistentul înaintea organizației');
  assert.strictEqual(R.modelulRularii(yobi, { proces: 'opus', rol: l.rol }), 'opus', 'procesul înaintea asistentului');
  fs.writeFileSync(fisa, '---\nid: knowledge\ntitular: liviu\nmodel: "nu e un model"\n---\n');
  assert.strictEqual(R.modelulRularii(yobi, { rol: l.rol }), 'claude-sonnet-5-5', 'un nume greșit în fișă se sare');
  fs.writeFileSync(fisa, original);
  const f = path.join(yobi, 'operational/procese/raport/proces.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('gazda: organizatie\n', 'gazda: organizatie\nmodel: claude-opus-5-5\n'));
  l = R.incepe(yobi, 'raport', { acum: PESTE(72), program: RADACINA });
  assert.strictEqual(model(l), 'claude-opus-5-5', 'procesul are întâietate');
});

test('cazul închis de om după rulare nu atinge memorie/stare.md (P5a: rândul ceasului a plecat de acolo; 13, raportul 09)', () => {
  const { yobi } = radacina();
  const f = path.join(yobi, 'memorie', 'stare.md');
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  R.incheie(yobi, 'raport', { rezultat: 'blocata', rezumat: 'lipsește nota', acum: ACUM });
  const sus = '# Starea\n\n- `' + l.caz + '`: cazul e deschis; scris de o sesiune\n';
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, sus);
  const T = S.gaseste(yobi, l.task);
  const inchis = S.incheie(yobi, T.id, { versiune: T.versiune, rezultat: 'reusita', explicatie: 'am pus nota' }, { de: 'om:liviu' });
  assert.strictEqual(C.dupaInchidere(yobi, inchis, {}, { de: 'om:liviu' }).cazInchis, true);
  assert.strictEqual(fs.readFileSync(f, 'utf8'), sus, 'rândul sesiunii rămâne întocmai');
});

test('S49: taskul blocat al unui proces despre founderOS scrie o observație în Jurnal; omul care rezolvă taskul o închide', () => {
  const { yobi } = radacina();
  const J = require('../nucleu/jurnal');
  // același proces de noapte, dar în grupul proceselor despre founderOS
  const proces = path.join(yobi, 'operational', 'procese', 'raport', 'proces.md');
  fs.writeFileSync(proces, fs.readFileSync(proces, 'utf8').replace('stare: activ\n', 'stare: activ\ngrup: founderos\n'));
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  R.incheie(yobi, 'raport', { rezultat: 'blocata', rezumat: 'nu pot intra în contul asistentului: parola a expirat', acum: ACUM });
  const [o] = J.lista(yobi);
  assert.deepStrictEqual([o.de, o.despre, o.fel, o.stare], ['rol:knowledge', `caz:${l.caz}`, 'blocaj', 'noua']);
  assert.match(o.text, /Raportul de noapte s-a oprit la „Raportul”: nu pot intra în contul asistentului: parola a expirat\./);
  // o a doua oprire a aceluiași caz nu scrie a doua observație
  R.incepe(yobi, 'raport', { acum: PESTE(1), program: RADACINA, oricum: true });
  R.incheie(yobi, 'raport', { rezultat: 'blocata', rezumat: 'tot parola', acum: PESTE(1) });
  assert.strictEqual(J.lista(yobi).length, 1);
  // titularul rezolvă taskul: observația se închide, cu taskul ca legătură
  const T = S.gaseste(yobi, l.task);
  const inchis = S.incheie(yobi, l.task, { versiune: T.versiune, rezultat: 'reusita', explicatie: 'am schimbat parola' }, { de: 'om:liviu' });
  C.dupaInchidere(yobi, inchis, {}, { de: 'om:liviu' });
  const [dupa] = J.lista(yobi);
  assert.deepStrictEqual([dupa.stare, dupa.urmare, dupa.legatura, dupa.inchisaDe], ['inchisa', 'nimic', l.task, 'om:liviu']);
  // la un proces al organizației, oprirea nu ajunge în Jurnal (§8: excepțiile rămân în sistemul de lucru)
  const alt = radacina().yobi;
  R.incepe(alt, 'raport', { acum: ACUM, program: RADACINA });
  R.incheie(alt, 'raport', { rezultat: 'blocata', rezumat: 'parola', acum: ACUM });
  assert.deepStrictEqual(J.lista(alt), []);
});

// ---------- 23 nov. 2026 (raportul 69b): modul verificat de frână, recuperarea în aceeași zi, motivul cu amânările ----------

const bataiaFranei = (personal, intrare) => execFileSync('node', [path.join(RADACINA, 'adaptoare', 'claude', 'frana.js')], {
  input: JSON.stringify({ prompt: `<scheduled-task name="founderos-ceas">\n${MARCAJ}\nPașii…`, session_id: 's1', cwd: personal, ...intrare }), env: { ...process.env, CLAUDE_PROJECT_DIR: personal },
}).toString();
const bataile = (personal) => fs.readFileSync(path.join(personal, '.git', 'founderos-batai.ndjson'), 'utf8').trim().split('\n').map((x) => JSON.parse(x));

test('frâna verifică modul de permisiuni, nu modelul: alt mod decât „auto” oprește bătaia; „auto” și câmpul lipsă trec la scadențe; modul se notează (69b)', () => {
  const { personal, yobi } = radacina();
  cuOfertare(yobi);
  laRedactare(yobi); // e ceva de rulat: un task de ștafetă
  for (const mod of ['default', 'acceptEdits', 'plan', 'dontAsk', 'bypassPermissions']) {
    const r = JSON.parse(bataiaFranei(personal, { permission_mode: mod }));
    assert.strictEqual(r.decision, 'block', mod);
    assert.match(r.reason, new RegExp(`^Ceasul nu pornește: programarea ceasului rulează în modul „${mod}”, nu în „Auto”.*„Scheduled”.*0 tokeni`));
  }
  assert.strictEqual(bataiaFranei(personal, { permission_mode: 'auto' }), '', 'în „auto”, cu treabă, mesajul trece neschimbat');
  assert.strictEqual(bataiaFranei(personal, {}), '', 'fără câmp, mesajul trece (fail-open)');
  const note = bataile(personal);
  assert.deepStrictEqual(note.map((x) => x.mod), ['default', 'acceptEdits', 'plan', 'dontAsk', 'bypassPermissions', 'auto', 'lipsa']);
  assert.ok(note.slice(0, 5).every((x) => x.comanda === 'frana' && x.rulari === 0));
  // fără treabă, în „auto”, frâna oprește ca înainte, cu „Nimic de rulat”
  const gol = radacina();
  fs.rmSync(path.join(gol.yobi, 'operational'), { recursive: true });
  assert.match(JSON.parse(bataiaFranei(gol.personal, { permission_mode: 'auto' })).reason, /^Nimic de rulat: niciun proces scadent/);
});

test('textul programării nu mai cere modelului să-și verifice modul: pașii încep cu scadente (69b)', () => {
  const text = textProgramare(radacina().personal);
  assert.doesNotMatch(text, /Auto|permisiuni/);
  assert.match(text, /Pașii, în ordine:\n1\. Rulezi: node ".*\/ceas\.js" scadente\n/);
  assert.match(text, /\n2\. Pentru fiecare rulare din listă/);
  assert.doesNotMatch(text, /\n3\. /);
});

const DIMINEATA = '---\nid: dimineata\ntitlu: "Dimineața"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  ore: 8-9\ngazda: organizatie\nactivitati: [pregateste]\n---\n';
function cuDimineata(yobi) {
  fs.rmSync(path.join(yobi, 'operational', 'procese', 'raport'), { recursive: true, force: true });
  scrie(yobi, {
    'operational/procese/dimineata/proces.md': DIMINEATA,
    'operational/procese/dimineata/activitati/pregateste.md': activitate('pregateste', { titlu: 'Pagina dimineții', unelte: ['citire-fisiere'] }),
  });
}
// Luni, 16 nov. 2026, ora locală. Ziua e în trecut față de ziua testului: un proces necomis „apare” la data fișierului
// (acum), iar locurile dinaintea apariției lui nu sunt scadențe (13); cu o zi în trecut, apariția nu contează.
const LUNI = (h, m = 11) => new Date(2026, 10, 16, h, m);
const MARTI = (h, m = 11) => new Date(2026, 10, 17, h, m);

test('recuperarea în aceeași zi: locul de azi al unui proces cu `ore`, ratat, rulează o dată după ore, până la sfârșitul zilei; fără rulare dublă (69b)', () => {
  const { personal, yobi } = radacina();
  cuDimineata(yobi);
  const rulari = (acum) => R.scadente(personal, { acum }).rulari.map((x) => [x.ref, x.recuperare]);
  assert.deepStrictEqual(rulari(LUNI(7)), [], 'înainte de ore, locul de azi nu e încă scadent');
  assert.deepStrictEqual(rulari(LUNI(8)), [['yobi/dimineata', false]], 'în ore, locul obișnuit');
  // bătaia de la 8:11 n-a rulat nimic (23 nov.: s-a oprit la pasul 1); la 9:11, același loc, ca recuperare
  assert.deepStrictEqual(rulari(LUNI(9)), [['yobi/dimineata', true]]);
  assert.deepStrictEqual(rulari(LUNI(23, 50)), [['yobi/dimineata', true]], 'până la sfârșitul zilei');
  const l = R.incepe(yobi, 'dimineata', { acum: LUNI(9), program: RADACINA });
  assert.deepStrictEqual([l.recuperare, l.caz], [true, 'dimineata-2026-11-16']);
  assert.match(l.text, /Este o recuperare/);
  R.incheie(yobi, 'dimineata', { rezultat: 'blocata', rezumat: 'conectorul lipsă', acum: LUNI(9, 14) });
  // o singură dată: după o rulare tratată azi (și blocată), nimic până mâine
  assert.deepStrictEqual(rulari(LUNI(10)), []);
  assert.deepStrictEqual(rulari(LUNI(23)), []);
  // mâine, locul zilei, obișnuit, fără coadă de restanțe
  assert.deepStrictEqual(rulari(MARTI(0)), [], 'locul de mâine încă n-a venit');
  assert.deepStrictEqual(rulari(MARTI(8)), [['yobi/dimineata', false]]);
});

test('recuperarea în aceeași zi nu trece peste un eșec de azi și nu atinge locurile din zilele trecute (69b)', () => {
  const { personal, yobi } = radacina();
  cuDimineata(yobi);
  R.incepe(yobi, 'dimineata', { acum: LUNI(8), program: RADACINA });
  R.incheie(yobi, 'dimineata', { rezultat: 'esuata', rezumat: 'eroare', acum: LUNI(8, 15) });
  const s = R.scadente(personal, { acum: LUNI(9) });
  assert.deepStrictEqual([s.rulari.length, s.amanate.map((x) => [x.ref, x.motiv])], [0, [['yobi/dimineata', 'a eșuat azi; reîncerc mâine']]]);
  // un loc ratat ieri, fără rulare azi: rămâne pe regula de acum (doar în ore), ca recuperare
  const b = radacina();
  cuDimineata(b.yobi);
  R.scrieRand(b.yobi, { inceput: new Date(2026, 10, 14, 8, 11).toISOString(), id: 'dimineata', rezultat: 'reusita' });
  const marti = (h) => R.scadente(b.personal, { acum: MARTI(h) });
  assert.deepStrictEqual(R.scadente(b.personal, { acum: MARTI(0) }).amanate.map((x) => [x.ref, x.motiv]), [['yobi/dimineata', 'în afara ferestrei (8–9)']], 'locul de ieri, după miezul nopții: în afara orelor');
  assert.deepStrictEqual(marti(8).rulari.map((x) => [x.ref, x.recuperare]), [['yobi/dimineata', true]]);
});

test('ștafeta într-un proces cu `ore`: taskul făcut azi e luat după ore, în aceeași zi; cel de ieri așteaptă orele; fără `ore`, regula veche (69b)', () => {
  // Taskul primei activități a unui caz deschis de om e de ștafetă. `creataLa` e momentul real al creării (taskuri.js),
  // deci bătăile se socotesc față de ziua lui locală, nu față de o dată fixă.
  const deStafeta = (s) => [...s.rulari.filter((x) => x.stafeta).map((x) => [x.task, 'rulare']), ...s.amanate.filter((x) => x.stafeta).map((x) => [x.task, x.motiv])];
  const { personal, yobi } = radacina();
  cuDimineata(yobi);
  const { task: T } = C.deschide(yobi, { proces: 'dimineata', titlu: 'Pagina cerută de om' }, { de: 'om:liviu' });
  assert.strictEqual(S.gaseste(yobi, T.id).responsabil, 'rol:knowledge');
  const zi = new Date(T.creataLa);
  const la = (zile, h) => new Date(zi.getFullYear(), zi.getMonth(), zi.getDate() + zile, h, 11);
  // (a) făcut azi: la 9:11, după ore, e luat în aceeași zi
  assert.deepStrictEqual(deStafeta(R.scadente(personal, { acum: la(0, 9) })), [[T.id, 'rulare']]);
  assert.deepStrictEqual(deStafeta(R.scadente(personal, { acum: la(0, 23) })), [[T.id, 'rulare']]);
  // (b) făcut ieri: a doua zi la 9:11 rămâne în afara ferestrei, iar la 8:11 e luat
  assert.deepStrictEqual(deStafeta(R.scadente(personal, { acum: la(1, 9) })), [[T.id, 'în afara ferestrei (8–9)']]);
  assert.deepStrictEqual(deStafeta(R.scadente(personal, { acum: la(1, 8) })), [[T.id, 'rulare']]);
  // (c) un proces fără `ore` (fereastra „noaptea”, din v1): taskul de azi așteaptă fereastra, ca înainte
  const b = radacina();
  const { task: N } = C.deschide(b.yobi, { proces: 'raport', titlu: 'Raportul cerut de om' }, { de: 'om:liviu' });
  const zn = new Date(N.creataLa);
  const lan = (zile, h) => new Date(zn.getFullYear(), zn.getMonth(), zn.getDate() + zile, h, 11);
  assert.deepStrictEqual(deStafeta(R.scadente(b.personal, { acum: lan(0, 9) })), [[N.id, 'în afara ferestrei (noaptea, 0–6)']]);
  assert.deepStrictEqual(deStafeta(R.scadente(b.personal, { acum: lan(0, 23) })), [[N.id, 'în afara ferestrei (noaptea, 0–6)']]);
  assert.deepStrictEqual(deStafeta(R.scadente(b.personal, { acum: lan(1, 2) })), [[N.id, 'rulare']]);
});

test('motivul unei bătăi fără rulări numește amânările, nu „niciun proces scadent” (69b)', () => {
  const { personal, yobi } = radacina();
  cuDimineata(yobi);
  R.incepe(yobi, 'dimineata', { acum: LUNI(8), program: RADACINA });
  R.incheie(yobi, 'dimineata', { rezultat: 'esuata', rezumat: 'eroare', acum: LUNI(8, 15) });
  assert.strictEqual(R.scadente(personal, { acum: LUNI(9) }).motiv, 'ce e scadent e amânat: yobi/dimineata (a eșuat azi; reîncerc mâine)');
  // raportul de noapte (fereastra din v1, fără `ore`), ratat azi: la 7:30 e amânat, iar frâna o spune
  const b = radacina();
  const s = R.scadente(b.personal, { acum: new Date(2026, 10, 11, 7, 30) });
  assert.strictEqual(s.motiv, 'ce e scadent e amânat: yobi/raport (în afara ferestrei (noaptea, 0–6))');
  assert.deepStrictEqual(R.scadente(b.personal, { acum: new Date(2026, 10, 11, 23, 30) }).rulari, [], 'fără `ore`, regula din v1: nicio recuperare în aceeași zi');
});

test('ceas.js stare și verifica, în afara unui loc, spun că nu au găsit niciun loc (23 nov.)', () => {
  const gol = fs.mkdtempSync(path.join(os.tmpdir(), 'fos-fara-loc-'));
  for (const cmd of ['stare', 'verifica']) {
    const iesire = execFileSync('node', [path.join(RADACINA, 'ceas.js'), cmd, '--loc', gol], { env: process.env }).toString();
    assert.match(iesire, /^Niciun loc founderOS în .*--loc <cale>/);
  }
  assert.deepStrictEqual(JSON.parse(execFileSync('node', [path.join(RADACINA, 'ceas.js'), 'stare', '--json', '--loc', gol], { env: process.env }).toString()), []);
});

// ---------- Somnul agenților pe ceas (docs/memoria-agentilor.md §6, P4) ----------

// Organizația Yobi cu procesul `consolidare` din șablon (zilnic, `ore: 1-5`, activitatea `prin: somn`, a locului),
// fără raportul de noapte.
function cuSomn(yobi, { memorie = null } = {}) {
  fs.rmSync(path.join(yobi, 'operational', 'procese', 'raport'), { recursive: true, force: true });
  if (memorie) scrie(yobi, { 'roluri/knowledge/fisa.md': `---\nid: knowledge\ntitular: liviu\nmemorie: ${memorie}\n---\n` });
  require('../nucleu/consolidare').instaleaza(yobi);
}
// o notă a zilei în caietul lui knowledge: somnul are ce așeza
const notaZilei = (yobi) => scrie(yobi, { 'roluri/knowledge/caiet.md': '# Caietul\n\n- 2026-11-15 · raportul de noapte · dedus de model: Raportul iese mai limpede dacă citesc întâi notele.\n' });
const somnulDin = (zi) => `# Somnul din ${zi}\n\n## knowledge · 01:10, lotul 1\n\nDoar notele zilei.\n\n- nimic de ținut minte\n`;

test('somnul fără nimic nou: scadente scrie „sarita · nimic nou” fără model, iar bătaia rămâne goală; o dată pe zi (scenariul 9)', () => {
  const { personal, yobi } = radacina();
  cuSomn(yobi);
  const s = R.scadente(personal, { acum: LUNI(5, 30) });
  assert.deepStrictEqual([s.rulari, s.amanate], [[], []]);
  assert.deepStrictEqual(R.rezultate(yobi, 'consolidare').map((x) => [x.rezultat, x.rezumat, x.task]), [['sarita', 'nimic nou', null]]);
  assert.match(fs.readFileSync(path.join(yobi, 'memorie', 'rulari', '2026-11.md'), 'utf8'), /^- \S+ · consolidare · sarita · nimic nou$/m);
  assert.strictEqual(fs.existsSync(path.join(yobi, 'operational', 'cazuri')), false, 'niciun caz deschis');
  assert.strictEqual(fs.existsSync(path.join(yobi, 'memorie', 'somn')), false, 'somnul nu a rulat');
  // locul zilei e închis: bătăile următoare nu mai scriu
  R.scadente(personal, { acum: LUNI(9) });
  assert.strictEqual(R.rezultate(yobi, 'consolidare').length, 1);
  // a doua zi, cu o notă a zilei, e de rulat
  notaZilei(yobi);
  assert.deepStrictEqual(R.scadente(personal, { acum: MARTI(5, 30) }).rulari.map((x) => x.ref), ['yobi/consolidare']);
});

test('rândul „sarita · nimic nou” se salvează pe loc, doar el: altfel lista lunii, nesalvată, oprea aducerea rândurilor din cloud (raportul 141)', () => {
  const { personal, yobi } = radacina();
  cuSomn(yobi);
  const g = (...a) => execFileSync('git', ['-c', 'user.name=P', '-c', 'user.email=p@example.com', '-c', 'commit.gpgsign=false', ...a], { cwd: yobi, stdio: 'pipe' }).toString();
  g('add', '-A');
  g('commit', '-q', '-m', 'locul');
  scrie(yobi, { 'note-de-mana.md': 'lucrul unei sesiuni\n' });
  process.env.GIT_AUTHOR_NAME = process.env.GIT_COMMITTER_NAME = 'P';
  process.env.GIT_AUTHOR_EMAIL = process.env.GIT_COMMITTER_EMAIL = 'p@example.com';
  R.scadente(personal, { acum: LUNI(5, 30) });
  assert.strictEqual(g('status', '--porcelain', '--', 'memorie/rulari'), '', 'rândul e comis');
  assert.strictEqual(g('log', '-1', '--format=%s').trim(), 'Rularea ceasului: yobi/consolidare, sarita');
  assert.match(g('status', '--porcelain'), /\?\? note-de-mana\.md/, 'lucrul nesalvat al sesiunii rămâne al ei');
});

test('somnul aduce depozitul înainte să hotărască „nimic nou”: discuția unei colege, venită prin sincronizare, e de lucru (memoria organizației §5, riscul 1)', () => {
  const { r, personal, yobi } = radacina();
  cuSomn(yobi);
  const g = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=P', '-c', 'user.email=p@example.com', '-c', 'commit.gpgsign=false', ...a], { cwd, stdio: 'pipe' }).toString();
  const depozit = path.join(r, 'depozite', 'yobi.git');
  fs.mkdirSync(depozit, { recursive: true });
  g(depozit, 'init', '-q', '--bare', '-b', 'main');
  g(yobi, 'checkout', '-q', '-b', 'main');
  g(yobi, 'add', '-A');
  g(yobi, 'commit', '-q', '-m', 'locul');
  g(yobi, 'remote', 'add', 'origin', depozit);
  g(yobi, 'push', '-q', '-u', 'origin', 'main');
  // Mădălina lucrează pe calculatorul ei: o discuție fără agent, trimisă în depozit
  const coleg = path.join(r, 'madalina', 'yobi');
  fs.mkdirSync(path.dirname(coleg), { recursive: true });
  g(path.dirname(coleg), 'clone', '-q', depozit, 'yobi');
  require('./memoria-exemplu').conversatia(coleg, 'furnizorul', { zi: '2026-11-15', om: 'madalina', numeOm: 'Mădălina', mesaje: [['om', 'Hârtia o luăm de acum de la Arca.'], ['model', 'Bine.']] });
  g(coleg, 'add', '-A');
  g(coleg, 'commit', '-q', '-m', 'discuția Mădălinei');
  g(coleg, 'push', '-q');
  assert.strictEqual(require('../nucleu/somn-ritm').deLucru(yobi).are, false, 'pe calculatorul ceasului, încă nimic nou');
  const s = R.scadente(personal, { acum: LUNI(5, 30) });
  assert.deepStrictEqual(s.rulari.map((x) => x.ref), ['yobi/consolidare'], 'adus depozitul, somnul are de lucru');
  assert.ok(fs.existsSync(path.join(yobi, 'memorie', 'conversatii', '2026', '11', '2026-11-15-furnizorul.md')));
  assert.deepStrictEqual(R.rezultate(yobi, 'consolidare'), [], 'nicio „sarita · nimic nou”');
});

test('somnul pe ceas: ratat noaptea, se face în aceeași zi la prima bătaie liniștită; `ceas.js agent` pornește programul somnului, nu un asistent (scenariul 7)', () => {
  const { personal, yobi } = radacina();
  cuSomn(yobi);
  notaZilei(yobi);
  const { ora } = R.calendar(yobi, { acum: LUNI(12) }).find((x) => x.id === 'consolidare' && x.zi === '2026-11-16');
  assert.ok(ora >= 1 && ora < 5, `locul zilei e noaptea, între 1 și 5 (${ora})`);
  const rulari = (acum) => R.scadente(personal, { acum }).rulari.map((x) => [x.ref, x.recuperare]);
  assert.deepStrictEqual(rulari(LUNI(0, 30)), [], 'înainte de 1, locul de azi n-a venit');
  assert.deepStrictEqual(rulari(LUNI(ora, 30)), [['yobi/consolidare', false]]);
  assert.deepStrictEqual(rulari(LUNI(9)), [['yobi/consolidare', true]], 'calculatorul a fost închis noaptea: la prima bătaie de după, recuperare');
  assert.deepStrictEqual(rulari(LUNI(23, 50)), [['yobi/consolidare', true]], 'până la sfârșitul zilei');
  const l = R.incepe(yobi, 'consolidare', { acum: LUNI(9), program: RADACINA });
  assert.deepStrictEqual([l.prin, l.recuperare, l.rol], ['somn', true, null], 'somnul e al locului: fără rol');
  // raportul 93 (principiul 8): întreținerea memoriei nu face caz și task; rămâne doar rândul rulării
  assert.deepStrictEqual([l.caz, l.task, l.caleTask], [null, null, null]);
  assert.strictEqual(fs.existsSync(path.join(yobi, 'operational', 'cazuri')), false, 'niciun caz');
  assert.deepStrictEqual(S.toate(yobi), [], 'niciun task');

  const jurnal = path.join(temp('fos-ceas-somn-'), 'apeluri.ndjson');
  const env = { ...process.env, FOUNDEROS_CLAUDE: path.join(__dirname, 'claude-fals.js'), FALS_JURNAL: jurnal, FALS_OBIECTE: JSON.stringify({
    candidati: { candidati: [{ fel: 'meserie', text: 'Raportul iese mai limpede dacă citesc întâi notele.', provenienta: 'dedus de model', temei: 'lucru', conversatia: null, tema: 'raport', din_zilei: 'z-1' }] },
    text: { text: '- Liviu.' },
  }) };
  const out = execFileSync('node', [path.join(RADACINA, 'ceas.js'), 'agent', 'yobi/consolidare', '--loc', personal], { env }).toString();
  assert.match(out, /^Somnul locului \(yobi, făcut de program/);
  assert.doesNotMatch(out.split('\n')[0], /knowledge/, 'fără nume de asistent');
  const rez = /\nRezultat: (\w+) — (.*)$/.exec(out.trim());
  assert.deepStrictEqual([rez[1], /^Somnul locului: 1 lot așezat; /.test(rez[2])], ['reusita', true], out);
  const apeluri = fs.readFileSync(jurnal, 'utf8').trim().split('\n').map((x) => JSON.parse(x));
  assert.ok(apeluri.length >= 1);
  for (const a of apeluri) {
    assert.ok(!a.argv.includes('--agent') && a.argv[a.argv.indexOf('--tools') + 1] === '', 'modelul fără unelte, niciun asistent');
    assert.strictEqual(a.env.FOUNDEROS_SOMN, '1');
    assert.notStrictEqual(path.resolve(a.cwd), path.resolve(yobi), 'nu din loc');
  }
  assert.ok(Math.abs(R.lacat(yobi).cost - 0.0123 * apeluri.length) < 1e-9, 'costul apelurilor, în lacăt');
  assert.match(fs.readFileSync(path.join(yobi, 'roluri', 'knowledge', 'caiet', 'raport.md'), 'utf8'), /Raportul iese mai limpede/);
  const inch = R.incheie(yobi, 'consolidare', { rezultat: rez[1], rezumat: rez[2], acum: LUNI(9, 5) });
  assert.deepStrictEqual([inch.task, inch.caz, inch.cazInchis], [null, null, false]);
  const [r] = R.rezultate(yobi, 'consolidare');
  assert.deepStrictEqual([r.rezultat, r.cost > 0, /^Somnul locului: 1 lot așezat/.test(r.rezumat), r.task], ['recuperata', true, true, null]);
  assert.match(fs.readFileSync(path.join(yobi, 'memorie', 'rulari', '2026-11.md'), 'utf8'), /^- \S+ · consolidare · recuperata · [\d.]+ \$ · Somnul locului: 1 lot așezat/m, 'rândul din memorie/rulari, fără nume de asistent');
  assert.deepStrictEqual(S.toate(yobi), [], 'niciun task nici după încheiere');
  assert.strictEqual(R.lacat(yobi), null);
  assert.deepStrictEqual(rulari(LUNI(10)), [], 'o singură dată pe zi');
});

test('somnul la limita abonamentului nu se reîncearcă azi: „sarita”, pașii nebifați, locul zilei închis; rămâne pentru noaptea următoare (P5a)', () => {
  const { personal, yobi } = radacina();
  cuSomn(yobi);
  notaZilei(yobi);
  const l = R.incepe(yobi, 'consolidare', { acum: LUNI(9), program: RADACINA });
  const env = { ...process.env, FOUNDEROS_CLAUDE: path.join(__dirname, 'claude-fals.js'), FALS_MOD: 'limita' };
  const out = execFileSync('node', [path.join(RADACINA, 'ceas.js'), 'agent', 'yobi/consolidare', '--loc', personal], { env }).toString();
  const rez = /\nRezultat: (\w+) — (.*)$/.exec(out.trim());
  assert.deepStrictEqual([rez[1], /limita abonamentului.*noaptea următoare/.test(rez[2])], ['sarita', true], out);
  assert.strictEqual(l.task, null, 'fără task (raportul 93)');
  // sesiunea ceasului urmează textul programării („la limită, asteapta”): pentru somn, încheierea tot „sarita” dă
  R.incheie(yobi, 'consolidare', { rezultat: 'asteapta', rezumat: rez[2], acum: LUNI(9, 5) });
  assert.deepStrictEqual(R.rezultate(yobi, 'consolidare').map((x) => x.rezultat), ['sarita']);
  assert.deepStrictEqual(R.scadente(personal, { acum: LUNI(10) }).rulari, [], 'nu se reia în aceeași zi');
  assert.deepStrictEqual(R.scadente(personal, { acum: MARTI(5, 30) }).rulari.map((x) => x.ref), ['yobi/consolidare'], 'noaptea următoare');
});

test('ceas.js agent dă somnului lista asistenților de lucrat: cel de pe treapta mică, sărit, nu e luat odată cu ceilalți (P5a)', () => {
  const { personal, yobi } = radacina();
  cuSomn(yobi);
  notaZilei(yobi);
  scrie(yobi, {
    'roluri/mic/fisa.md': '---\nid: mic\npersonaj: "Mic"\ntitular: liviu\nmemorie: mica\n---\n',
    'roluri/mic/caiet.md': '# Caietul\n\n- 2026-11-15 · lucrul · dedus de model: O notă a asistentului mic.\n',
  });
  // `ceas.js agent` rulează azi, pe ceasul calculatorului: ultimul somn al celui mic, acum două zile
  const alaltaieri = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
  scrie(yobi, { [`memorie/somn/${alaltaieri}.md`]: `# Somnul din ${alaltaieri}\n\n## mic · 01:10, lotul 1\n\nDoar notele zilei.\n` });
  R.incepe(yobi, 'consolidare', { acum: LUNI(9), program: RADACINA });
  const env = { ...process.env, FOUNDEROS_CLAUDE: path.join(__dirname, 'claude-fals.js'), FALS_OBIECTE: JSON.stringify({ candidati: { candidati: [] }, text: { text: '- Liviu.' } }) };
  execFileSync('node', [path.join(RADACINA, 'ceas.js'), 'agent', 'yobi/consolidare', '--loc', personal], { env });
  assert.match(fs.readFileSync(path.join(yobi, 'roluri', 'mic', 'caiet.md'), 'utf8'), /O notă a asistentului mic/, 'asistentul mic n-a dormit azi');
  assert.doesNotMatch(fs.readFileSync(path.join(yobi, 'roluri', 'knowledge', 'caiet.md'), 'utf8'), /Raportul iese mai limpede/, 'knowledge a dormit');
});

test('treapta mică: asistentul e sărit până la 7 zile de la ultimul lui somn, cu rândul care spune până când; apoi doarme', () => {
  const { personal, yobi } = radacina();
  cuSomn(yobi, { memorie: 'mica' });
  notaZilei(yobi);
  scrie(yobi, { 'memorie/somn/2026-11-12.md': somnulDin('2026-11-12') });
  assert.deepStrictEqual(R.scadente(personal, { acum: LUNI(5, 30) }).rulari, []);
  assert.deepStrictEqual(R.rezultate(yobi, 'consolidare').map((x) => [x.rezultat, x.rezumat]), [['sarita', 'nimic nou; treapta mică: knowledge până pe 2026-11-19']]);
  // la 7 zile de la ultimul somn, doarme
  const b = radacina();
  cuSomn(b.yobi, { memorie: 'mica' });
  notaZilei(b.yobi);
  scrie(b.yobi, { 'memorie/somn/2026-11-09.md': somnulDin('2026-11-09') });
  assert.deepStrictEqual(R.scadente(b.personal, { acum: LUNI(5, 30) }).rulari.map((x) => x.ref), ['yobi/consolidare']);
  // pe treapta „medie”, somnul de ieri nu oprește nimic
  const c = radacina();
  cuSomn(c.yobi);
  notaZilei(c.yobi);
  scrie(c.yobi, { 'memorie/somn/2026-11-15.md': somnulDin('2026-11-15') });
  assert.deepStrictEqual(R.scadente(c.personal, { acum: LUNI(5, 30) }).rulari.map((x) => x.ref), ['yobi/consolidare']);
});

// ---------- Rețeta 3: frecvențele rare, „niciodata”, `doar_daca` (raportul 113) ----------

const luniIntre = (a, b) => (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();

test('rețeta 3: trimestrial, semestrial și anual cad la pasul lor de luni, cu ziua spusă, și au mereu un loc următor', () => {
  const { yobi } = radacina();
  cuProcese(yobi, [['trim', 'trimestrial'], ['sem', 'semestrial'], ['an', 'anual']]);
  const f = path.join(yobi, 'operational/procese/an/proces.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('  cadenta: anual\n', '  cadenta: anual\n  ziua: 10\n'));
  assert.deepStrictEqual(R.verifica(yobi), []);
  const acum = local(2026, 11, 15, 10);
  const cal = R.calendar(yobi, { acum });
  for (const [id, pas] of [['trim', 3], ['sem', 6], ['an', 12]]) {
    const ale = cal.filter((x) => x.id === id);
    assert.ok(ale.length >= 2, id);
    for (let i = 1; i < ale.length; i++) assert.strictEqual(luniIntre(ale[i - 1].la, ale[i].la), pas, `${id}: ${ale.map((x) => x.zi).join(', ')}`);
    assert.ok(ale.some((x) => x.la > acum), `${id}: are un loc următor`);
  }
  assert.ok(cal.filter((x) => x.id === 'an').every((x) => x.la.getDate() === 10), 'ziua 10');
  assert.strictEqual(require('../nucleu/model').declansatorText({ fel: 'timp', cadenta: 'trimestrial', fereastra: 'oricand' }), 'trimestrial, oricând');
});

test('rețeta 3: rutina cu frecvența „niciodata” rămâne în model, dar ceasul nu o socotește scadentă; repornită, rulează', () => {
  const { personal, yobi } = radacina();
  cuProcese(yobi, [['oprita', 'niciodata'], ['zilnica', 'zilnic']]);
  assert.deepStrictEqual(R.verifica(yobi), []);
  assert.deepStrictEqual(R.scadente(personal, { acum: ACUM }).rulari.map((x) => x.ref), ['yobi/zilnica']);
  assert.ok(!R.calendar(yobi, { acum: ACUM }).some((x) => x.id === 'oprita'));
  assert.throws(() => R.incepe(yobi, 'oprita', { acum: ACUM, program: RADACINA, oricum: true }), /frecvența „niciodata”: nu rulează; îl repornești schimbându-i frecvența/);
  const st = R.stari(yobi, { acum: ACUM }).find((x) => x.id === 'oprita');
  assert.deepStrictEqual([st.niciodata, st.urmatorul, st.restant], [true, null, false]);
  // pe pagină și în harta organizației: „nu rulează”
  assert.match(require('../nucleu/model').hartaOrganizatiei(yobi), /\*\*Procesul oprita\*\* \(`oprita`\), niciodată \(nu rulează\)/);
  // repornită, schimbându-i doar frecvența
  const f = path.join(yobi, 'operational/procese/oprita/proces.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('cadenta: niciodata', 'cadenta: zilnic'));
  assert.deepStrictEqual(R.scadente(personal, { acum: ACUM }).rulari.map((x) => x.ref).sort(), ['yobi/oprita', 'yobi/zilnica']);
});

test('rețeta 3: `doar_daca` — fără nimic de arătat, rularea se încheie „sarita” fără model; cu ceva, pornește, cu măsurătoarea ca punct de plecare', () => {
  const { personal, yobi } = radacina();
  fs.rmSync(path.join(yobi, 'operational', 'procese', 'raport'), { recursive: true, force: true });
  scrie(yobi, {
    'operational/procese/goluri/proces.md': '---\nid: goluri\ntitlu: "Golurile modelului"\nstare: activ\nrezultat: "golurile spuse omului"\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  fereastra: oricand\n  doar_daca: goluri-model\ngazda: organizatie\nactivitati: [lucru]\n---\n',
    'operational/procese/goluri/activitati/lucru.md': activitate('lucru', { titlu: 'Lucrul', unelte: ['citire-fisiere'] }),
    // promisiunea lipsă e și ea un gol al ontologiei (raportul 119)
    'promisiune.md': '---\npromisiunea: "Clientul primește la timp."\n---\n',
  });
  assert.deepStrictEqual(R.verifica(yobi), []);
  const M = require('../nucleu/masuratori');
  assert.deepStrictEqual(M.masoara(yobi, 'goluri-model', { acum: ACUM }), { are: false, numar: 0, text: null, motiv: 'nimic de arătat: modelul nu are goluri' });
  // nimic de arătat: rândul „sarita” închide locul zilei, iar bătaia rămâne goală (frâna o oprește)
  const r = R.scadente(personal, { acum: ACUM });
  assert.deepStrictEqual(r.rulari, []);
  assert.deepStrictEqual(R.rezultate(yobi, 'goluri').map((x) => [x.rezultat, x.rezumat]), [['sarita', 'nimic de arătat: modelul nu are goluri']]);
  assert.match(require('../nucleu/model').declansatorText(require('../nucleu/model').proces(yobi, 'goluri').declansator), /zilnic, oricând, doar când modelul are goluri/);
  // o pornire de mână se oprește la fel, fără model
  assert.throws(() => R.incepe(yobi, 'goluri', { acum: ACUM, program: RADACINA, oricum: false }), /nu e scadent|nu are ce arăta/);
  // a doua zi, modelul are un gol: o activitate fără rol într-un proces pornit de om
  scrie(yobi, {
    'operational/procese/ofertare/proces.md': '---\nid: ofertare\ntitlu: "Ofertare"\nrezultat: "oferta"\ndeclansator:\n  fel: om\nactivitati: [calcul]\n---\n',
    'operational/procese/ofertare/activitati/calcul.md': '---\nid: calcul\ntitlu: "Calculul prețului"\nfel_de_lucru: asistat\n---\n',
  });
  const seara = local(2026, 11, 12, 21);
  assert.deepStrictEqual(R.scadente(personal, { acum: seara }).rulari.map((x) => x.ref), ['yobi/goluri'], 'pornește: s-ar chema modelul');
  const l = R.incepe(yobi, 'goluri', { acum: seara, program: RADACINA });
  assert.match(l.punctDePlecare, /^Golurile modelului organizației \(1\):\n- „Ofertare”: Cine face „Calculul prețului”\?$/);
  assert.match(l.text, /Punctul de plecare, măsurat de program înainte de rulare:\n\nGolurile modelului organizației \(1\)/);
});
