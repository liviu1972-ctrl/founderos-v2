'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const R = require('../nucleu/rutine');
const S = require('../nucleu/sarcini');
const { pentruRutina } = require('../adaptoare/claude/actiuni');
const { argumenteRol } = require('../rutine');

const RADACINA = path.join(__dirname, '..');
process.env.FOUNDEROS_OM = 'liviu';
process.env.FOUNDEROS_CALCULATOR = 'desktop';

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}

// Rădăcina founderOS de probă: locul personal (cu calculatorul ceasului) și firma Yobi, cu o rutină zilnică de noapte.
function radacina({ calculator = 'desktop', repetitie = false } = {}) {
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'fos-rutine-'));
  const personal = path.join(r, 'personal');
  const yobi = path.join(r, 'firme', 'yobi');
  scrie(personal, {
    'loc.yaml': `id: personal\nfel: personal\nadmin_agenti: liviu\n${calculator ? `calculator_rutine: ${calculator}\n` : ''}`,
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n',
    'drepturi.yaml': 'refuza: [sterge-definitiv, partajeaza]\n',
  });
  scrie(yobi, {
    'loc.yaml': `id: yobi\nfel: firma\nadmin_agenti: liviu\n${repetitie ? 'repetitie: true\n' : ''}`,
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n',
    'roluri/knowledge/fisa.md': '---\nid: knowledge\ntitular: liviu\n---\n',
    'roluri/knowledge/proceduri/raport.md': '# Raportul\n\n## Pașii\n\n1. Citește jurnalul.\n2. Scrie raportul.\n\n## Limite\n\n- Nimic în afară.\n',
    'rutine/raport.md': '---\nid: raport\nrol: knowledge\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  fereastra: noaptea\nprocedura: roluri/knowledge/proceduri/raport.md\nexecuta: firma\nunelte_permise: [citire-fisiere, scriere-fisiere, citeste-email]\n---\n\nUn raport de noapte.\n',
  });
  for (const d of [personal, yobi]) execFileSync('git', ['init', '-q'], { cwd: d });
  return { r, personal, yobi };
}

// Miercuri, 11 nov. 2026, ora 5:30: în fereastra „noaptea”, după locul zilei (orele 1–4).
const ACUM = new Date(2026, 10, 11, 5, 30);

test('cadența și pașii procedurii, ca în v1', () => {
  assert.deepStrictEqual(R.cadenta('la-14-zile'), { tip: 'zile', n: 14 });
  assert.strictEqual(R.cadenta('anual'), null);
  assert.deepStrictEqual(R.pasiProcedurii('# X\n\n## Pașii\n\n1. Unu.\n2. Doi.\n   detaliu\n\n## Limite\n\n1. nu e pas\n'), ['Unu.', 'Doi.']);
  assert.deepStrictEqual(R.pasiProcedurii('fără pași'), ['Urmează procedura, de la capăt.']);
});

test('scadente: rutina de azi apare; repetițiile, alt calculator și liniștea o opresc', () => {
  const { personal } = radacina();
  const s = R.scadente(personal, { acum: ACUM });
  assert.deepStrictEqual(s.rutine.map((x) => x.ref), ['yobi/raport']);
  assert.match(R.scadente(radacina({ calculator: 'laptop' }).personal, { acum: ACUM }).motiv, /rulează pe „laptop”/);
  assert.match(R.scadente(radacina({ calculator: null }).personal, { acum: ACUM }).motiv, /niciun calculator/);
  assert.strictEqual(R.scadente(radacina({ repetitie: true }).personal, { acum: ACUM }).rutine.length, 0);
  // o altă sesiune a scris de curând în transcrierile locului: se amână
  const acasa = fs.mkdtempSync(path.join(os.tmpdir(), 'fos-claude-'));
  process.env.FOUNDEROS_CLAUDE_HOME = acasa;
  const { personal: p2, yobi: y2 } = radacina();
  const dir = path.join(acasa, 'projects', R.codProiect(y2));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'alta-sesiune.jsonl'), '{}\n');
  assert.match(R.scadente(p2, { acum: new Date() }).motiv || '', /nu e liniște|nicio rutină|ferestrei/);
  assert.strictEqual(R.liniste([y2], { acum: new Date(), minute: 20 }).liniste, false);
  assert.strictEqual(R.liniste([y2], { acum: new Date(), minute: 20, sesiune: 'alta-sesiune' }).liniste, true);
  delete process.env.FOUNDEROS_CLAUDE_HOME;
});

test('S21: frâna oprește bătaia goală înainte de model și lasă să treacă orice alt mesaj', () => {
  const { personal, yobi } = radacina();
  fs.rmSync(path.join(yobi, 'rutine', 'raport.md'));
  const frana = (prompt) => execFileSync('node', [path.join(RADACINA, 'adaptoare', 'claude', 'frana.js')], {
    input: JSON.stringify({ prompt, session_id: 's1', cwd: personal }), env: { ...process.env, CLAUDE_PROJECT_DIR: personal },
  }).toString();
  const r = JSON.parse(frana('<scheduled-task name="ceas">\nEști ceasul rutinelor founderOS.\nPașii…'));
  assert.strictEqual(r.decision, 'block');
  assert.match(r.reason, /^Nimic de rulat: nicio rutină scadentă\. .*0 tokeni/);
  assert.strictEqual(frana('Janice, ce am azi?'), '');
});

test('S22: după zile ratate, o singură recuperare; după ea, nimic restant', () => {
  const { personal, yobi } = radacina();
  R.scrieRand(yobi, { inceput: new Date(2026, 10, 8, 3, 0).toISOString(), id: 'raport', rezultat: 'reusita' });
  const s = R.scadente(personal, { acum: ACUM });
  assert.strictEqual(s.rutine.length, 1);
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  assert.strictEqual(l.recuperare, true);
  assert.strictEqual(R.incheie(yobi, 'raport', { rezultat: 'reusita', rezumat: 'gata', acum: ACUM }).rezultat, 'recuperata');
  assert.strictEqual(R.scadente(personal, { acum: new Date(ACUM.getTime() + 3600000) }).rutine.length, 0);
});

test('S20: reluarea după lacătul expirat găsește aceeași sarcină, cu pașii bifați', () => {
  const { yobi } = radacina();
  const a = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  let T = S.gaseste(yobi, a.sarcina);
  assert.deepStrictEqual(T.pasi.map((p) => p.text), ['Citește jurnalul.', 'Scrie raportul.']);
  S.bifeaza(yobi, a.sarcina, { versiune: T.versiune, pas: T.pasi[0].id }, { de: 'rol:knowledge' });
  const dupa = new Date(ACUM.getTime() + 3 * 3600000); // lacătul (120 min) a expirat fără încheiere
  const b = R.incepe(yobi, 'raport', { acum: dupa, program: RADACINA });
  assert.strictEqual(b.sarcina, a.sarcina);
  T = S.gaseste(yobi, b.sarcina);
  assert.deepStrictEqual(T.pasi.map((p) => p.gata), [true, false]);
  assert.deepStrictEqual(R.rezultate(yobi, 'raport').map((x) => x.rezultat), ['asteapta']);
});

test('încheierea: „blocata” lasă sarcina titularului, cu ce n-a putut face; jurnalul are rândul cu legătura', () => {
  const { yobi } = radacina();
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  assert.throws(() => R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA }), /rulează deja/);
  R.incheie(yobi, 'raport', { rezultat: 'blocata', rezumat: 'trimiterea emailului a fost refuzată pe loc', acum: ACUM });
  const T = S.gaseste(yobi, l.sarcina);
  assert.strictEqual(T.responsabil, 'om:liviu');
  assert.strictEqual(T.stare, 'de_facut');
  assert.match(T.comentarii[0].text, /blocata\. trimiterea emailului a fost refuzată pe loc/);
  const jurnal = fs.readFileSync(path.join(yobi, 'memorie', 'rutine', '2026-11.md'), 'utf8');
  assert.match(jurnal, new RegExp(`· raport · blocata · \\[sarcina\\]\\(\\.\\./\\.\\./${l.caleSarcina}\\) · trimiterea`));
  assert.deepStrictEqual(R.rezultate(yobi, 'raport').map((x) => [x.rezultat, x.sarcina]), [['blocata', `../../${l.caleSarcina}`]]);
});

test('pauza după două eșecuri și reluarea de om; limita abonamentului e „asteapta”', () => {
  const { yobi } = radacina();
  R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  assert.strictEqual(R.incheie(yobi, 'raport', { rezultat: 'esuata', rezumat: 'You have hit your session limit · limita abonamentului', acum: ACUM }).rezultat, 'asteapta');
  for (const zi of [9, 10]) R.scrieRand(yobi, { inceput: new Date(2026, 10, zi, 3).toISOString(), id: 'raport', rezultat: 'esuata' });
  assert.strictEqual(R.pauzaDupaEsecuri(R.rezultate(yobi, 'raport')), true);
  assert.throws(() => R.incepe(yobi, 'raport', { acum: new Date(ACUM.getTime() + 3 * 3600000), program: RADACINA }), /pe pauză după două eșecuri/);
  R.reia(yobi, 'raport');
  assert.strictEqual(R.pauzaDupaEsecuri(R.rezultate(yobi, 'raport')), false);
});

test('pe email: scadentă la verifica_la de la ultima verificare; textul rulării dă fereastra mesajelor', () => {
  const { personal, yobi } = radacina();
  scrie(yobi, { 'rutine/cereri.md': '---\nid: cereri\nrol: knowledge\ndeclansator:\n  fel: email\n  de_la: "manag.yobi@gmail.com"\n  subiect_contine: "cerere de concediu"\n  verifica_la: "4h"\nprocedura: roluri/knowledge/proceduri/raport.md\nexecuta: firma\nunelte_permise: [citeste-email, scrie-ciorne]\n---\n' });
  fs.rmSync(path.join(yobi, 'rutine', 'raport.md'));
  assert.deepStrictEqual(R.verifica(yobi), []);
  assert.deepStrictEqual(R.scadente(personal, { acum: ACUM }).rutine.map((x) => x.ref), ['yobi/cereri']);
  const l = R.incepe(yobi, 'cereri', { acum: ACUM, program: RADACINA });
  assert.match(l.text, /emailurile de la manag\.yobi@gmail\.com, cu „cerere de concediu” în subiect, venite după 2026-11-04T/);
  R.incheie(yobi, 'cereri', { rezultat: 'sarita', rezumat: 'niciun email nou', acum: ACUM });
  assert.strictEqual(R.scadente(personal, { acum: new Date(ACUM.getTime() + 3 * 3600000) }).rutine.length, 0, 'în 4 ore, nu');
  const dupa = new Date(ACUM.getTime() + 4 * 3600000 + 60000);
  assert.deepStrictEqual(R.scadente(personal, { acum: dupa }).rutine.map((x) => x.ref), ['yobi/cereri']);
  assert.match(R.incepe(yobi, 'cereri', { acum: dupa, program: RADACINA }).text, new RegExp(`venite după ${ACUM.toISOString()}`));
  scrie(yobi, { 'rutine/rea.md': '---\nid: rea\nrol: knowledge\ndeclansator:\n  fel: email\n  verifica_la: "10m"\nprocedura: roluri/knowledge/proceduri/raport.md\n---\n' });
  assert.deepStrictEqual(R.verifica(yobi), ['rutine/rea.md: lipsește de_la (adresa exactă a expeditorului)', 'rutine/rea.md: verifica_la „10m”: de exemplu 4h sau 1d, cel puțin o oră']);
});

test('rolul pornește în dontAsk, fără setările locale, doar cu uneltele rutinei și cu refuzurile omului', () => {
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
  assert.deepStrictEqual(a.slice(a.indexOf('--disallowedTools') + 1), ['mcp__*__delete_draft', 'mcp__*__delete_label', 'mcp__*__share_file']);
  assert.deepStrictEqual(pentruRutina(['necunoscuta'], '/p').slice(3), ['Bash(node "/p/sarcini.js":*)', 'PowerShell(node "/p/sarcini.js":*)', 'Bash(node "/p/cauta.js":*)', 'PowerShell(node "/p/cauta.js":*)', 'Bash(node "/p/consolidare.js":*)', 'PowerShell(node "/p/consolidare.js":*)']);
});

// Din v1 (`tests/rutine.test.js`, „limita abonamentului…”; `mecanism/ai.js`, mesajul din 25 oct. 2026).
test('limita săptămânală e recunoscută; o limită a altui serviciu, spusă de rol, nu e limita abonamentului', () => {
  assert.ok(R.LIMITA_ATINSA.test("You've hit your weekly limit · resets 12pm"));
  assert.ok(R.LIMITA_ATINSA.test('Claude usage limit reached. Your limit will reset at 3pm.'));
  const { yobi } = radacina();
  R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  assert.strictEqual(R.incheie(yobi, 'raport', { rezultat: 'esuata', rezumat: "You've hit your weekly limit · resets 12pm", acum: ACUM }).rezultat, 'asteapta');
  R.incepe(yobi, 'raport', { acum: new Date(ACUM.getTime() + 3 * 3600000), program: RADACINA });
  assert.strictEqual(R.incheie(yobi, 'raport', { rezultat: 'esuata', rezumat: 'Airtable a răspuns cu rate limit la a treia cerere', acum: ACUM }).rezultat, 'esuata');
});

test('pauza după două eșecuri nu e mută: sarcina trece la titular, cu mențiune și cu comanda de reluare', () => {
  const { yobi } = radacina();
  R.scrieRand(yobi, { inceput: new Date(2026, 10, 10, 3).toISOString(), id: 'raport', rezultat: 'esuata' });
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  const r = R.incheie(yobi, 'raport', { rezultat: 'esuata', rezumat: 'tabelul nu s-a deschis', acum: ACUM });
  assert.strictEqual(r.pauza, true);
  const T = S.gaseste(yobi, l.sarcina);
  assert.strictEqual(T.responsabil, 'om:liviu');
  assert.deepStrictEqual(T.comentarii[0].mentiuni, ['om:liviu']);
  assert.match(T.comentarii[0].text, /esuata\. tabelul nu s-a deschis Rutina e pe pauză după două eșecuri: o reiei cu `rutine\.js reia yobi\/raport`\./);
});

test('o sarcină a rulării închisă între timp de om rămâne cum a lăsat-o el; rularea se încheie oricum', () => {
  const { yobi } = radacina();
  const l = R.incepe(yobi, 'raport', { acum: ACUM, program: RADACINA });
  const T = S.gaseste(yobi, l.sarcina);
  S.incheie(yobi, l.sarcina, { versiune: T.versiune, rezultat: 'nereusita', explicatie: 'nu mai e nevoie luna asta' }, { de: 'om:liviu' });
  assert.strictEqual(R.incheie(yobi, 'raport', { rezultat: 'reusita', rezumat: 'raport scris', acum: ACUM }).rezultat, 'reusita');
  const dupa = S.gaseste(yobi, l.sarcina);
  assert.deepStrictEqual([dupa.stare, dupa.rezultat], ['incheiata', 'nereusita']);
  assert.match(dupa.comentarii[0].text, /reusita\. raport scris/);
  assert.strictEqual(R.lacat(yobi), null);
});

// Din v1 (`tests/rutine-oameni.test.js`, „verifica: executa…”).
test('verifica: executantul trebuie să fie un om al locului; varianta lăsată de sincronizare nu e o rutină', () => {
  const { yobi } = radacina();
  assert.deepStrictEqual(R.verifica(yobi), []);
  const rutina = fs.readFileSync(path.join(yobi, 'rutine', 'raport.md'), 'utf8');
  fs.writeFileSync(path.join(yobi, 'rutine', 'raport.varianta-madalina-2026-11-11.md'), rutina);
  assert.deepStrictEqual(R.citesteRutine(yobi).map((x) => x.id), ['raport']);
  fs.writeFileSync(path.join(yobi, 'rutine', 'raport.md'), rutina.replace('executa: firma', 'executa: lucian'));
  assert.match(JSON.stringify(R.verifica(yobi)), /executa „lucian” nu e un om al locului/);
});
