'use strict';
// Ușa unui conector propriu (§10; §19, 73; S86): `usa:` în pachet.yaml, verificarea ei, pornirea, oprirea și starea
// (`conector.js usa …`, `conector.js stare`), cheile ei doar în mână, nu în mediul procesului, rândul din hook-ul de
// pornire o singură dată pe oprire; pornirea la logare, din v1 (`tests/pornire-la-logare.test.js`), adaptată: ținta e
// Node, fără lansatorul `.cmd`, fără scurtătura veche. Nu atinge folderul Startup adevărat: APPDATA e mereu temporar.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
const U = require('../nucleu/usa');
const C = require('../nucleu/conectori');
const L = require('../nucleu/pornire-la-logare');
const { verifica } = require('../nucleu/pachet-conector');

// O ușă de probă: scrie în folderul ei ce chei a primit și dacă mediul procesului le are; se oprește la cerere.
const USA = `'use strict';
const fs = require('fs');
const path = require('path');
async function porneste({ chei, date, jurnal }) {
  fs.writeFileSync(path.join(date, 'porni.json'), JSON.stringify({ chei: Object.keys(chei).sort(), inMediu: Object.keys(process.env).filter((k) => /^PROBA_/.test(k)), valoare: chei.PROBA_UNU_BOT || null }));
  jurnal('ascult');
  const ceas = setInterval(() => {}, 1000);
  return { opreste: async (motiv) => { clearInterval(ceas); fs.writeFileSync(path.join(date, 'oprit.txt'), String(motiv)); } };
}
module.exports = { porneste };
`;

function conector(personal, { usa = 'server/usa.js' } = {}) {
  const d = path.join(personal, 'conectori', 'proba-usa');
  fs.mkdirSync(path.join(d, 'server'), { recursive: true });
  fs.mkdirSync(path.join(d, 'teste'), { recursive: true });
  fs.writeFileSync(path.join(d, 'pachet.yaml'), `id: proba-usa\nfel: conector\nversiune: 0.1.0\nnume: "Ușa de probă"\ndescriere: "O ușă."\nforma: propriu\nserver: proba-usa\nchei: [PROBA_*]\ncapacitati: [mesagerie]\nal: om\n${usa ? `usa: ${usa}\n` : ''}`);
  fs.writeFileSync(path.join(d, 'actiuni.yaml'), 'citeste-proba: [get_status]\n');
  fs.writeFileSync(path.join(d, 'fisa.md'), '# Ușa\n');
  fs.writeFileSync(path.join(d, 'instalare.md'), '1. Pune cheile.\n');
  fs.writeFileSync(path.join(d, 'istoric.md'), '# Istoric\n\n## 0.1.0, prima\n');
  fs.writeFileSync(path.join(d, 'server', 'server.js'), "require('readline').createInterface({ input: process.stdin }).on('line', (l) => { const m = JSON.parse(l); if (m.id === undefined) return; process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: m.method === 'tools/list' ? { tools: [{ name: 'get_status' }] } : { protocolVersion: '2025-06-18', capabilities: {}, serverInfo: { name: 'x' } } }) + '\\n'); });\n");
  fs.writeFileSync(path.join(d, 'server', 'usa.js'), USA);
  fs.writeFileSync(path.join(d, 'teste', 'usa.test.js'), "const test = require('node:test');\nconst usa = require('../server/usa.js');\ntest('ușa are porneste', () => { if (typeof usa.porneste !== 'function') throw new Error('x'); });\n");
  return d;
}
function locPersonal() {
  const r = temp('fos-usa-');
  const personal = path.join(r, 'personal');
  fs.mkdirSync(personal);
  fs.writeFileSync(path.join(personal, 'loc.yaml'), 'id: personal\nnume: "Ela"\nfel: personal\n');
  fs.writeFileSync(path.join(personal, '.env'), 'PROBA_UNU_BOT=xoxb-capcana-123\nPROBA_UNU_APP=xapp-capcana-456\nALTA_CHEIE=nu-e-a-usii\n');
  const date = path.join(r, 'profil');
  return { r, personal, date, env: { ...process.env, FOUNDEROS_PROBA_USA_DIR: date } };
}
const asteapta = async (cond, ms = 10000) => { const t0 = Date.now(); while (!(await cond())) { if (Date.now() - t0 > ms) throw new Error('timp depășit'); await new Promise((r) => setTimeout(r, 100)); } };

test('verificarea: `usa:` doar a unui conector propriu, în server/, cu un test care o încarcă; doar ce are Node', () => {
  const { personal } = locPersonal();
  const d = conector(personal);
  const pb = (o) => verifica(d, { instalare: false, ...o }).filter((x) => /usa|ușa/i.test(x));
  assert.deepStrictEqual(pb(), []);
  fs.writeFileSync(path.join(d, 'teste', 'usa.test.js'), "require('node:test')('nimic', () => {});\n");
  assert.match(pb().join('\n'), /niciun test nu încarcă ușa/);
  fs.writeFileSync(path.join(d, 'server', 'usa.js'), `${USA}\nrequire('ws');\n`);
  assert.match(verifica(d, { instalare: false }).join('\n'), /server\/usa\.js: folosește „ws”, care nu e al lui Node/);
  fs.rmSync(path.join(d, 'server', 'usa.js'));
  assert.match(pb().join('\n'), /server\/usa\.js: lipsește/);
  const d2 = conector(locPersonal().personal, { usa: 'usa.js' });
  assert.match(verifica(d2, { instalare: false }).join('\n'), /`usa` \(„usa\.js”\): fișierul ușii, în server\//);
  assert.strictEqual(C.citeste(d2).usa, 'usa.js');
});

// S147 (7 dec.): `reconectare` (WhatsApp: „server/whatsapp.js asociaza”), comanda pornită de butonul din Legături
test('verificarea: `reconectare:` e un fișier din server/ și o comandă pe care fișierul o are; doar a unui conector propriu', () => {
  const d = conector(locPersonal().personal);
  const yaml = fs.readFileSync(path.join(d, 'pachet.yaml'), 'utf8');
  const cu = (v) => { fs.writeFileSync(path.join(d, 'pachet.yaml'), `${yaml}reconectare: ${v}\n`); return verifica(d, { instalare: false }).filter((x) => /reconectare|comanda `/.test(x)).join('\n'); };
  fs.writeFileSync(path.join(d, 'server', 'asociere.js'), "if (process.argv[2] === 'asociaza') console.log('da');\n");
  assert.strictEqual(cu('server/asociere.js asociaza'), '');
  assert.deepStrictEqual(C.citeste(d).reconectare, { fisier: 'server/asociere.js', comanda: 'asociaza' });
  assert.match(cu('server/asociere.js leaga'), /server\/asociere\.js: nu are comanda `leaga`/);
  assert.match(cu('server/lipsa.js asociaza'), /server\/lipsa\.js: lipsește: reconectarea declarată/);
  assert.match(cu('asociere.js'), /`reconectare` \(„asociere\.js”\): fișierul din server\/ și comanda/);
  assert.strictEqual(C.citeste(d).reconectare, null);
  fs.writeFileSync(path.join(d, 'pachet.yaml'), `${yaml.replace('forma: propriu', 'forma: cont\ncont: "Ceva"')}reconectare: server/asociere.js asociaza\n`);
  assert.match(verifica(d, { instalare: false }).join('\n'), /`reconectare` e doar a unui conector propriu/);
});

test('rularea: starea (merge, de când), cheile doar în mână, nu în mediu; oprirea curată, cu motivul; rândul din hook o singură dată', async () => {
  const { personal, date, env } = locPersonal();
  const d = conector(personal);
  const p = C.citeste(d);
  assert.deepStrictEqual([U.stare(p, { env }).niciodata, U.stare(p, { env }).merge], [true, false]);
  assert.match(U.textOprite(personal, { env, marcheaza: false }), /Ușa de probă: ușa n-a pornit încă de la instalare/);
  const r = await U.ruleaza(d, { env, iesire: () => {} });
  const s = U.stare(p, { env });
  assert.strictEqual(s.merge, true);
  assert.ok(Date.now() - Date.parse(s.deCand) < 10000);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(date, 'porni.json'), 'utf8')), { chei: ['PROBA_UNU_APP', 'PROBA_UNU_BOT'], inMediu: [], valoare: 'xoxb-capcana-123' });
  assert.strictEqual(U.textOprite(personal, { env }), '', 'merge: nimic de spus');
  assert.match(U.randStare(s), /^ușa merge din \d{4}-\d{2}-\d{2}, la \d+:\d{2}$/);
  await assert.rejects(U.ruleaza(d, { env, iesire: () => {} }), /merge deja/, 'o singură ușă');
  // oprirea: fișierul citit de ușă
  fs.writeFileSync(U.caiUsa('proba-usa', env).opreste, 'acum');
  await asteapta(() => !U.stare(p, { env }).merge);
  const o = U.stare(p, { env });
  assert.deepStrictEqual([o.merge, o.oprita.motiv], [false, 'oprită de om (conector.js usa opreste)']);
  assert.strictEqual(fs.readFileSync(path.join(date, 'oprit.txt'), 'utf8'), 'oprită de om (conector.js usa opreste)');
  // S86: prima sesiune după oprire află de când e oprită și cum o pornește; a doua, nu
  const t = U.textOprite(personal, { env });
  assert.match(t, /Ușa de probă: ușa e oprită din \d{4}-\d{2}-\d{2}, la \d+:\d{2}, deci mesajele de acolo așteaptă\. O pornești cu `node ".*\/conector\.js" usa porneste proba-usa`\./);
  assert.strictEqual(U.textOprite(personal, { env }), '');
  await r.opreste('a doua oară');
  // un proces mort fără să spună: oprită de la ultimul semn de viață
  const st = JSON.parse(fs.readFileSync(U.caiUsa('proba-usa', env).stare, 'utf8'));
  fs.writeFileSync(U.caiUsa('proba-usa', env).stare, JSON.stringify({ ...st, pid: 999999, oprita: null, motiv: null, viu: '2026-11-20T08:00:00.000Z' }));
  const mort = U.stare(p, { env });
  assert.deepStrictEqual([mort.merge, mort.deCand], [false, '2026-11-20T08:00:00.000Z']);
  assert.match(mort.oprita.motiv, /fără să spună/);
  assert.match(U.textOprite(personal, { env }), /oprită din 2026-11-20/, 'altă oprire: se spune din nou');
});

test('S86 doar cu omul de față: o sesiune pe ceas nu spune și nu consumă rândul ușii oprite (ușa Slack, 5 dec.)', () => {
  const { personal, env } = locPersonal();
  const d = conector(personal);
  const H = require('../adaptoare/claude/hook');
  fs.mkdirSync(U.caiUsa('proba-usa', env).dir, { recursive: true });
  fs.writeFileSync(U.caiUsa('proba-usa', env).stare, JSON.stringify({ pid: 999999, pornita: '2026-12-02T08:14:00.000Z', viu: '2026-12-04T22:29:00.000Z', oprita: null, motiv: null }));
  assert.strictEqual(C.citeste(d).id, 'proba-usa');
  assert.strictEqual(H.usiOpriteLaPornire(personal, false, { env }), '', 'pe ceas: nimic');
  assert.strictEqual(H.usiOpriteLaPornire(personal, false, { env }), '', 'nici a doua oară');
  assert.match(H.usiOpriteLaPornire(personal, true, { env }), /Ușa de probă: ușa e oprită din 2026-12-0\d, la \d+:\d{2}/, 'prima sesiune cu omul o află');
  assert.strictEqual(H.usiOpriteLaPornire(personal, true, { env }), '', 'o singură dată pe oprire');
});

test('ceasul repornește ușa căzută (7 dec.): nu pe cea oprită de om, nici una care n-a pornit niciodată; de cel mult 3 ori pe zi', () => {
  const { personal, env } = locPersonal();
  const d = conector(personal);
  const p = C.citeste(d);
  const cai = U.caiUsa('proba-usa', env);
  const pornite = [];
  const porneste = (dir) => pornite.push(dir);
  const acum = new Date(2026, 11, 7, 9, 10);
  // n-a pornit niciodată: nimic de repornit (e pas de instalare, nu cădere)
  assert.deepStrictEqual(U.reporneste(personal, { env, acum, porneste }), []);
  fs.mkdirSync(cai.dir, { recursive: true });
  const scrie = (o) => fs.writeFileSync(cai.stare, JSON.stringify({ pid: 999999, pornita: '2026-12-02T06:14:00.000Z', viu: '2026-12-04T22:29:00.000Z', oprita: null, motiv: null, ...o }));
  // oprită de om, cu `conector.js usa opreste`: rămâne oprită
  scrie({ oprita: '2026-12-04T22:29:00.000Z', motiv: 'oprită de om (conector.js usa opreste)' });
  assert.strictEqual(U.cazuta(U.stare(p, { env })), false);
  assert.deepStrictEqual(U.reporneste(personal, { env, acum, porneste }), []);
  scrie({ oprita: '2026-12-04T22:29:00.000Z', motiv: 'oprită de tot: nu s-a închis singură la timp' });
  assert.deepStrictEqual(U.reporneste(personal, { env, acum, porneste }), []);
  // moartă fără să spună (ușa Slack, 5 dec., 0:29): repornită, cu urma în jurnal și în repornirile de azi
  scrie({});
  assert.deepStrictEqual(U.reporneste(personal, { env, acum, porneste }), [{ id: 'proba-usa', repornita: true }]);
  assert.deepStrictEqual(pornite, [d]);
  assert.match(fs.readFileSync(cai.jurnal, 'utf8'), /"eveniment":"repornita-de-ceas","cazutaLa":"2026-12-04T22:29:00.000Z"/);
  assert.deepStrictEqual(U.repornirileDeAzi('proba-usa', { env, acum }), { n: 1, la: acum.toISOString(), cazutaLa: '2026-12-04T22:29:00.000Z', motiv: 'procesul s-a oprit fără să spună de ce (calculatorul oprit, o eroare)' });
  // un semnal al sistemului și o pornire căzută (fără rețea după somn) se repornesc și ele
  scrie({ oprita: '2026-12-07T07:20:00.000Z', motiv: 'semnal' });
  U.reporneste(personal, { env, acum, porneste });
  scrie({ oprita: '2026-12-07T07:30:00.000Z', motiv: 'n-a pornit: getaddrinfo ENOTFOUND slack.com' });
  U.reporneste(personal, { env, acum, porneste });
  assert.strictEqual(pornite.length, 3);
  // a patra cădere în aceeași zi: nu mai e pornită, se spune de ce
  assert.deepStrictEqual(U.reporneste(personal, { env, acum, porneste }), [{ id: 'proba-usa', sarita: 'repornită deja de 3 ori azi' }]);
  assert.strictEqual(pornite.length, 3);
  // a doua zi, numărătoarea o ia de la capăt
  const maine = new Date(2026, 11, 8, 9, 10);
  assert.deepStrictEqual(U.repornirileDeAzi('proba-usa', { env, acum: maine }).n, 0);
  assert.deepStrictEqual(U.reporneste(personal, { env, acum: maine, porneste }), [{ id: 'proba-usa', repornita: true }]);
});

test('frâna: repornirea ușilor doar pe calculatorul ceasului', () => {
  const { personal, env } = locPersonal();
  const d = conector(personal);
  const cai = U.caiUsa('proba-usa', env);
  fs.mkdirSync(cai.dir, { recursive: true });
  fs.writeFileSync(cai.stare, JSON.stringify({ pid: 999999, pornita: '2026-12-02T06:14:00.000Z', viu: '2026-12-04T22:29:00.000Z', oprita: null, motiv: null }));
  fs.mkdirSync(path.join(personal, '.git'), { recursive: true });
  const F = require('../adaptoare/claude/frana');
  const pornite = [];
  const porneste = (dir) => pornite.push(dir);
  const e = { ...env, FOUNDEROS_CALCULATOR: 'laptop' };
  fs.appendFileSync(path.join(personal, 'loc.yaml'), 'calculator_ceas: desktop\n');
  assert.deepStrictEqual(F.reporneUsile(personal, { env: e, porneste }), [], 'alt calculator: nimic');
  assert.deepStrictEqual(F.reporneUsile(personal, { env: { ...e, FOUNDEROS_CALCULATOR: 'desktop' }, porneste }), [{ id: 'proba-usa', repornita: true }]);
  assert.deepStrictEqual(pornite, [d]);
  assert.match(fs.readFileSync(path.join(personal, '.git', 'founderos-batai.ndjson'), 'utf8'), /"comanda":"usi","origine":"frana","usi":\[\{"id":"proba-usa","repornita":true\}\]/);
});

// Pornirea întâi: prin funcție, cu o așteptare mai lungă decât cele 8 s ale comenzii, ca o pornire la rece sub
// încărcarea suitei întregi să nu pice testul (raportul 151b); comanda se probează apoi pe ușa pornită. La sfârșit,
// procesul detașat se oprește și când testul pică: după pid-ul din starea ușii, dacă oprirea comenzii nu l-a găsit.
test('conector.js usa porneste | stare | opreste: un proces ascuns, detașat; `conector.js stare` spune rândul ușii; cheia nu apare în ieșire', { timeout: 90000 }, async () => {
  const { personal, env } = locPersonal();
  const d = conector(personal);
  fs.writeFileSync(path.join(d, 'pachet.json'), JSON.stringify({ sursa: 'proba', versiune: '0.1.0', instalat_la: '2026-11-21', unelte: ['get_status'] }));
  const cmd = (...a) => spawnSync(process.execPath, [path.join(PROGRAM, 'conector.js'), ...a, '--loc', personal], { encoding: 'utf8', env, timeout: 30000 });
  try {
    let r = cmd('usa', 'stare');
    assert.match(r.stdout, /Ușa de probă: ușa n-a pornit încă/);
    const s = await U.porneste(d, { env, asteptareMs: 45000 });
    assert.ok(s.merge && !s.nepornita, JSON.stringify(s));
    assert.match(cmd('usa', 'stare').stdout, /Ușa de probă: ușa merge din/);
    assert.match(cmd('usa', 'porneste', 'proba-usa').stdout, /ușa mergea deja/);
    r = cmd('stare');
    assert.match(r.stdout, /proba-usa \(Ușa de probă, propriu\): mesagerie\n\s+ușa merge din/);
    assert.ok(!/capcana/.test(r.stdout + r.stderr + fs.readFileSync(U.caiUsa('proba-usa', env).jurnal, 'utf8') + fs.readFileSync(U.caiUsa('proba-usa', env).stare, 'utf8')), 'cheia-capcană nu apare nicăieri');
  } finally {
    const r = cmd('usa', 'opreste');
    let pid = null;
    try { pid = JSON.parse(fs.readFileSync(U.caiUsa('proba-usa', env).stare, 'utf8')).pid; } catch { pid = null; }
    if (pid && !/ușa e oprită din .* \(oprită de om/.test(r.stdout)) {
      try { if (process.platform === 'win32') spawnSync('taskkill', ['/T', '/F', '/PID', String(pid)], { windowsHide: true }); else process.kill(pid, 'SIGKILL'); } catch { /* deja oprit */ }
    }
    assert.match(r.stdout, /ușa e oprită din .* \(oprită de om/);
  }
  assert.match(cmd('usa', 'porneste', 'altul').stderr, /nu e instalat la acest om sau nu are ușă/);
});

// ---------- Pornirea la logare, din v1 ----------

function mediuLogare() {
  const dir = temp('fos-logare-');
  return { dir, env: { ...process.env, APPDATA: path.join(dir, 'AppData', 'Roaming') } };
}

test('pornirea la logare: calea scurtăturii e în folderul Startup al utilizatorului; starea o arată înainte și după', () => {
  const { env } = mediuLogare();
  const s = L.stare(PROGRAM, env);
  assert.strictEqual(s.exista, false);
  assert.strictEqual(s.lansatorExista, true);
  assert.strictEqual(s.scurtatura, path.join(env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', L.NUME_SCURTATURA));
  assert.throws(() => L.dirStartup({}), /lipsește APPDATA/);
});

test('pornirea la logare: scriptul PowerShell e fix, căile intră prin mediu; ținta e Node cu `usa porneste --la-logare`; o eroare se spune', () => {
  const { env } = mediuLogare();
  const apeluri = [];
  const ruleaza = (cmd, args, opt) => { apeluri.push({ cmd, args, opt }); fs.writeFileSync(opt.env.FOUNDEROS_LNK, 'lnk'); return { status: 0, stdout: '', stderr: '' }; };
  const s = L.instaleaza(PROGRAM, { env, ruleaza, dinAplicatie: null, node: 'C:\\Program Files\\nodejs\\node.exe' });
  assert.strictEqual(s.exista, true);
  assert.strictEqual(apeluri[0].cmd, 'powershell.exe');
  assert.deepStrictEqual(apeluri[0].args.slice(0, 3), ['-NoProfile', '-NonInteractive', '-Command']);
  assert.ok(!apeluri[0].args.includes('Bypass'), 'nicio politică de execuție slăbită');
  assert.strictEqual(apeluri[0].args[3], L.SCRIPT);
  assert.ok(!L.SCRIPT.includes(PROGRAM) && !L.SCRIPT.includes(env.APPDATA), 'nicio cale în textul scriptului');
  assert.match(L.SCRIPT, /WindowStyle = 7/, 'Node pornește minimizat, pornește ușile ascunse și iese');
  assert.strictEqual(apeluri[0].opt.env.FOUNDEROS_CIBLA, 'C:\\Program Files\\nodejs\\node.exe');
  assert.strictEqual(apeluri[0].opt.env.FOUNDEROS_ARG, `"${path.join(PROGRAM, 'conector.js')}" usa porneste --la-logare`);
  assert.strictEqual(apeluri[0].opt.env.FOUNDEROS_RAD, PROGRAM);
  assert.strictEqual(L.scoate(PROGRAM, { env }).exista, false);
  assert.strictEqual(L.scoate(PROGRAM, { env }).exista, false, 'scoaterea e liniștită când nu mai există');
  assert.throws(() => L.instaleaza(PROGRAM, { env, dinAplicatie: null, ruleaza: () => ({ status: 1, stdout: '', stderr: 'acces refuzat' }) }), /nu s-a putut crea scurtătura: acces refuzat/);
  assert.throws(() => L.instaleaza(PROGRAM, { env, dinAplicatie: null, ruleaza: () => ({ error: new Error('lipsește powershell') }) }), /lipsește powershell/);
  assert.throws(() => L.instaleaza(PROGRAM, { env, dinAplicatie: null, ruleaza: () => ({ status: 0 }) }), /nu a apărut în folderul Startup/);
  // din aplicația Claude din Microsoft Store, scurtătura n-ar porni la logare: refuzată (incidentul din 26–27 oct.)
  assert.throws(() => L.instaleaza(PROGRAM, { env, ruleaza, dinAplicatie: 'Claude_pzs8sxrjxfjjc' }), /aplicația Claude din Microsoft Store \(Claude_pzs8sxrjxfjjc\)/);
});

test('virtualizarea: fără APPDATA sau pe alt sistem, nicio redirecționare; copiile din pachete se găsesc', () => {
  const V = require('../nucleu/virtualizare');
  assert.strictEqual(V.pachetRedirectionat({ env: {}, platforma: 'win32' }), null);
  assert.strictEqual(V.pachetRedirectionat({ env: { APPDATA: 'x', LOCALAPPDATA: 'y' }, platforma: 'linux' }), null);
  const d = temp('fos-virt-');
  fs.mkdirSync(path.join(d, 'Packages', 'Claude_x', 'LocalCache', 'Local', 'founderOS'), { recursive: true });
  assert.deepStrictEqual(V.copiiInPachete(path.join('Local', 'founderOS'), { LOCALAPPDATA: d }), [path.join(d, 'Packages', 'Claude_x', 'LocalCache', 'Local', 'founderOS')]);
});

test('pornirea la logare: pe Windows, scurtătura reală țintește Node, pornește minimizată și se scoate', { skip: process.platform !== 'win32' }, () => {
  const { env } = mediuLogare();
  const s = L.instaleaza(PROGRAM, { env, dinAplicatie: null });
  assert.ok(fs.statSync(s.scurtatura).size > 0);
  const citeste = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    '$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:FOUNDEROS_LNK); "$($s.TargetPath)|$($s.Arguments)|$($s.WorkingDirectory)|$($s.WindowStyle)"'],
  { env: { ...env, FOUNDEROS_LNK: s.scurtatura }, encoding: 'utf8', windowsHide: true });
  assert.strictEqual(citeste.status, 0, citeste.stderr);
  assert.strictEqual(citeste.stdout.trim().toLowerCase(), `${process.execPath}|"${path.join(PROGRAM, 'conector.js')}" usa porneste --la-logare|${PROGRAM}|7`.toLowerCase());
  assert.strictEqual(L.scoate(PROGRAM, { env }).exista, false);
});
