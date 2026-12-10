'use strict';
// Al doilea cont Gmail (7 dec.; §10, „Gmail-ul secundar”; §11; §19, 99; §17 S139, S141–S144, S146): conectorul propriu
// `gmail-secundar` în program: paza pe destinatar lărgită la el, regulile fără `ask` pentru trimiterile lui, rulările
// care îl citesc dar nu trimit prin el, canalul către om rămas pe Gmail-ul de lucru, rândul din Legături, profilul,
// pasul din lista instalării, `conector.js stare` și semnul ceasului dat serverului. Google e simulat
// (`sabloane/conectori/gmail-secundar/teste/google-simulat.js`), pe 127.0.0.1. Testele serverului și ale autorizării
// stau în pachet; aici, doar legăturile cu programul.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' });
const SURSA = path.join(PROGRAM, 'sabloane', 'conectori', 'gmail-secundar');
const C = require('../nucleu/conectori');
const O = require('../nucleu/catre-om');
const I = require('../nucleu/instalare');
const L = require('../nucleu/starea-legaturilor');
const actiuni = require('../adaptoare/claude/actiuni');
const paza = require('../adaptoare/claude/paza-email');
const S = require(path.join(SURSA, 'teste', 'google-simulat.js'));

const FIRMA = 'ilinca@firma.test';
const STRAIN = 'dan@altundeva.test';
const SEND = 'mcp__gmail-secundar__send_message';

// Ilinca Marin, cu asistenta Ada, într-un loc personal făcut de program; Gmail-ul secundar „instalat” (fișierele
// pachetului copiate, cu `pachet.json`, fără `claude mcp add`); datele lui într-un folder de probă.
function om({ adrese = FIRMA, instalat = true } = {}) {
  const r = temp('fos-gmail-secundar-');
  const personal = path.join(r, 'personal');
  const config = path.join(r, 'claude.json');
  fs.writeFileSync(config, JSON.stringify({ mcpServers: instalat ? { 'gmail-secundar': { type: 'stdio', command: 'node' } } : {}, claudeAiMcpEverConnected: ['claude.ai Gmail'] }));
  const env = {
    ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(r, 'claude-home'), FOUNDEROS_CLAUDE_CONFIG: config, FOUNDEROS_CATRE_OM_DIR: path.join(r, 'stare'),
    FOUNDEROS_GMAIL_SECUNDAR_DIR: path.join(r, 'gmail-secundar'), FOUNDEROS_CEAS: '',
  };
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), personal, '--nume', 'Ilinca', '--fel', 'personal', '--om', 'ilinca', '--nume-om', 'Ilinca Marin', '--asistent', 'Ada'], { stdio: 'pipe', env });
  if (instalat) {
    const d = path.join(personal, 'conectori', 'gmail-secundar');
    fs.cpSync(SURSA, d, { recursive: true, filter: (f) => !f.includes(`${path.sep}teste`) });
    fs.writeFileSync(path.join(d, 'pachet.json'), JSON.stringify({ sursa: SURSA, versiune: '0.1.0', unelte: require(path.join(d, 'server', 'server.js')).UNELTE }));
  }
  if (adrese) O.scrieAdrese(personal, adrese);
  const pazeste = (tool_input, o = {}) => {
    const x = spawnSync(process.execPath, [path.join(PROGRAM, 'adaptoare', 'claude', 'paza-email.js')], { input: JSON.stringify({ tool_name: o.unealta || SEND, tool_input, permission_mode: o.mod || 'default', cwd: personal }), encoding: 'utf8', env: { ...env, ...(o.env || {}) } });
    const out = String(x.stdout || '').trim();
    return { cod: x.status, decizie: out ? JSON.parse(out).hookSpecificOutput.permissionDecision : null, motiv: out ? JSON.parse(out).hookSpecificOutput.permissionDecisionReason : '' };
  };
  return { r, personal, env, config, pazeste };
}
// Variabilele de mediu ale omului, cât rulează o funcție a programului care citește `process.env`.
function cu(env, f) {
  const vechi = { ...process.env };
  Object.assign(process.env, env);
  try { return f(); } finally { for (const k of Object.keys(process.env)) if (!(k in vechi)) delete process.env[k]; Object.assign(process.env, vechi); }
}
const scrieDate = (a, o) => { fs.mkdirSync(a.env.FOUNDEROS_GMAIL_SECUNDAR_DIR, { recursive: true }); for (const [f, v] of Object.entries(o)) fs.writeFileSync(path.join(a.env.FOUNDEROS_GMAIL_SECUNDAR_DIR, f), JSON.stringify(v)); };
const LEGAT = { 'token.json': { refresh_token: 'canar-gmailsecundar-k3x9-refresh', cont: 'ilinca.personal@gmail.test', legat_la: '2026-12-07T08:00:00.000Z' }, 'stare.json': { legat_la: '2026-12-07T08:00:00.000Z', cont: 'ilinca.personal@gmail.test', ultima_reusita: '2026-12-07T09:30:00.000Z' } };
const CAZUT = { ...LEGAT, 'stare.json': { ...LEGAT['stare.json'], eroare: { cod: 'invalid_grant', text: 'Google nu mai primește accesul dat; omul îl reconectează.', la: '2026-12-07T09:35:00.000Z' } } };

// ---------- funcțiile care transformă date ----------

test('S142: paza, pe uneltele Gmail-ului secundar: către Ilinca însăși trece, către un străin cere acordul, fără om e refuzat', () => {
  const pachete = [...C.alProgramului(), C.citeste(SURSA)];
  assert.ok(paza.unelte(pachete).includes('send_message'));
  assert.deepStrictEqual(paza.emailProprii(pachete), ['gmail-secundar']);
  const decide = (to, o = {}) => paza.decide({ tool_name: SEND, tool_input: { to, subject: 'Salut', body: 'x' }, permission_mode: o.mod || 'default' }, { adrese: [FIRMA, 'ilinca.personal@gmail.test'], pazite: paza.unelte(pachete), proprii: paza.emailProprii(pachete), env: o.env || {} });
  assert.strictEqual(decide([FIRMA]).decizie, 'allow');
  assert.strictEqual(decide(['ilinca.personal@gmail.test']).decizie, 'allow', 'adresa personală, pusă cu destinatari.js eu');
  // fără regulă în drepturi: la Gmail-ul secundar cere acordul, oricare ar fi modul sesiunii
  assert.strictEqual(decide([STRAIN]).decizie, 'ask');
  assert.strictEqual(decide([STRAIN], { mod: 'dontAsk' }).decizie, 'deny');
  assert.strictEqual(decide([STRAIN], { env: { FOUNDEROS_CEAS: '1' } }).decizie, 'deny');
  // la conectorul de cont, aceeași trimitere nenumită rămâne după modul sesiunii, ca până acum
  assert.strictEqual(paza.decide({ tool_name: 'mcp__claude_ai_Gmail__send_message', tool_input: { to: [STRAIN], subject: 'x' } }, { adrese: [FIRMA], pazite: paza.unelte(pachete), proprii: paza.emailProprii(pachete), env: {} }).decizie, null);
});

test('regulile: trimiterile Gmail-ului secundar nu primesc „ask” sau „deny” (le aplică paza); celelalte acțiuni da', () => {
  const pachete = [...C.alProgramului(), C.citeste(SURSA)];
  // serverul Google n-are unelte de ștergere definitivă (tools/list real, 7 dec.): altă acțiune ține locul ei aici
  const r = actiuni.reguli({ intreaba: ['trimite-email', 'organizeaza-email'], refuza: [] }, pachete);
  for (const u of ['send_message', 'reply', 'forward']) assert.ok(!r.ask.includes(`mcp__gmail-secundar__${u}`), u);
  assert.ok(r.ask.includes('mcp__gmail-secundar__trash_thread'), 'celelalte acțiuni rămân la regula omului');
  assert.ok(!actiuni.refuzate(['trimite-email'], pachete).includes(SEND));
});

test('S143, S189: rularea citește Gmail-ul secundar doar cu acțiunea lui și nu trimite prin el; canalul către om rămâne Gmail-ul de lucru', () => {
  const pachete = [...C.alProgramului(), C.citeste(SURSA)];
  const lista = actiuni.pentruRulare(['citeste-email-secundar', 'trimite-email-secundar'], PROGRAM, { pachete, catreOm: true });
  assert.ok(lista.includes('mcp__gmail-secundar__search_threads'));
  assert.ok(lista.includes('mcp__gmail-secundar__get_thread'));
  for (const u of ['send_message', 'reply', 'forward']) assert.ok(!lista.includes(`mcp__gmail-secundar__${u}`), u);
  assert.ok(lista.includes('mcp__claude_ai_Gmail__send_message'), 'mesajul către om, prin conectorul de cont');
  // `citeste-email` și `trimite-email` simple: doar Gmail-ul contului, chiar cu Gmail-ul secundar instalat (10 dec., §19, 135)
  const simplu = actiuni.pentruRulare(['citeste-email', 'trimite-email'], PROGRAM, { pachete });
  assert.deepStrictEqual(simplu.filter((u) => /gmail-secundar/.test(u)), []);
  assert.ok(simplu.includes('mcp__claude_ai_Gmail__search_threads'));
  assert.strictEqual(C.nuInRulare(C.citeste(SURSA), 'trimite-email'), true);
  assert.strictEqual(C.nuInRulare(C.citeste(SURSA), 'citeste-email'), false);
  const a = om();
  cu(a.env, () => {
    const e = O.emailul(a.personal, { config: JSON.parse(fs.readFileSync(a.config, 'utf8')) });
    assert.strictEqual(e.conector.id, 'gmail', 'canalul de email e conectorul de cont, nu gmail-secundar');
  });
});

test('lansatorul: semnul ceasului ajunge la server, cheile clientului doar ale lui', () => {
  const a = om();
  fs.writeFileSync(path.join(a.personal, '.env'), 'GMAIL_SECUNDAR_CLIENT_ID=c.apps.googleusercontent.com\nGMAIL_SECUNDAR_CLIENT_SECRET=canar-gmailsecundar-k3x9\nALTA_CHEIE=nu\n');
  const dir = path.join(a.personal, 'conectori', 'gmail-secundar');
  const m = C.mediuServer(dir, { PATH: process.env.PATH, FOUNDEROS_CEAS: '1' });
  assert.deepStrictEqual([m.FOUNDEROS_CEAS, m.GMAIL_SECUNDAR_CLIENT_ID, m.ALTA_CHEIE], ['1', 'c.apps.googleusercontent.com', undefined]);
  assert.strictEqual(C.mediuServer(dir, { PATH: process.env.PATH }).FOUNDEROS_CEAS, undefined, 'în sesiune, fără semn');
});

// ---------- scenariile ----------

test('S139: Ilinca leagă Gmail-ul secundar; conector.js stare îl arată legat, cu adresa; pasul din listă e bifat', async () => {
  const a = om();
  const g = await S.porneste();
  try {
    const env = { ...a.env, GMAIL_SECUNDAR_GOOGLE: g.adresa, GMAIL_SECUNDAR_CLIENT_ID: g.clientId, GMAIL_SECUNDAR_CLIENT_SECRET: g.secret };
    const A = require(path.join(a.personal, 'conectori', 'gmail-secundar', 'server', 'autorizare.js'));
    // înainte: instalat, nelegat; pasul trimite la programul de instalare (sare peste ce e făcut)
    let v = I.verificare(a.personal, { env });
    let p = v.pasi.find((x) => x.id === 'gmail-secundar');
    assert.deepStrictEqual([p.stare, p.optional, p.titlu], ['de_facut', true, 'Gmail secundar legat']);
    assert.match(p.cum, /dublu clic pe .*\\instalare\\instaleaza-gmail-secundar\.cmd; te duce pas cu pas/);
    await A.conecteaza({ env, deschide: S.browser, cont: g.cont });
    v = I.verificare(a.personal, { env });
    p = v.pasi.find((x) => x.id === 'gmail-secundar');
    assert.deepStrictEqual([p.stare, p.urma], ['facut', `pe disc: legat, ${g.cont}`]);
    const st = spawnSync(process.execPath, [path.join(PROGRAM, 'conector.js'), 'stare', '--loc', a.personal], { encoding: 'utf8', env });
    assert.strictEqual(st.status, 0, st.stderr);
    assert.match(st.stdout, /^conectat {2}gmail-secundar \(Gmail secundar, propriu\): email$/m);
    assert.match(st.stdout, new RegExp(`^ {10}legat: ${g.cont.replace(/\./g, '\\.')}`, 'm'));
    assert.doesNotMatch(st.stdout + st.stderr, /canar/, 'S146: niciun token sau secret pe ecran');
  } finally { await g.opreste(); }
});

test('pasul „Gmail secundar legat”: neinstalat → programul de instalare; „nu-l vreau” se poate nota; de reconectat → comanda', () => {
  const a = om({ instalat: false });
  let p = I.verificare(a.personal, { env: a.env }).pasi.find((x) => x.id === 'gmail-secundar');
  const prog = path.join(PROGRAM, 'instalare', 'instaleaza-gmail-secundar.cmd').replace(/\//g, '\\');
  assert.ok(fs.existsSync(path.join(PROGRAM, 'instalare', 'instaleaza-gmail-secundar.cmd')), 'programul de instalare e în program');
  assert.strictEqual(p.cum, `Dacă vrei: dublu clic pe ${prog}; te duce pas cu pas prin clientul Google, cheile, instalarea conectorului și legarea celui de-al doilea cont Gmail. După legare, în aplicația Claude, în locul personal (${a.personal.replace(/\//g, '\\')}), scrii: „Ada, hai să verificăm Gmail-ul secundar”.`);
  I.noteaza(a.personal, 'gmail-secundar', { nuVreau: true });
  p = I.verificare(a.personal, { env: a.env }).pasi.find((x) => x.id === 'gmail-secundar');
  assert.match(p.urma, /^nu-l vrei/);
  assert.match(p.cum, /^Ai spus că nu-l vrei\. Dacă te răzgândești: dublu clic pe /);
  const b = om();
  scrieDate(b, { 'token.json': {}, 'stare.json': { legat_la: '2026-12-01T08:00:00.000Z', cont: 'ilinca.personal@gmail.test' } });
  p = I.verificare(b.personal, { env: b.env }).pasi.find((x) => x.id === 'gmail-secundar');
  assert.match(p.cum, /E de reconectat: rulezi în PowerShell node ".*autorizare\.js" conecteaza --cont ilinca\.personal@gmail\.test/);
});

test('S144: tokenul căzut → Legăturile arată „de reconectat”, cu comanda; profilul o spune în rândul emailului', () => {
  const a = om();
  scrieDate(a, LEGAT);
  let l = L.stare(a.personal, { env: a.env, config: JSON.parse(fs.readFileSync(a.config, 'utf8')) });
  let r = l.canale.find((x) => x.id === 'gmail-secundar');
  assert.deepStrictEqual([r.fel, r.bine, r.cont, r.ultima], ['autorizare', true, 'ilinca.personal@gmail.test', '2026-12-07T09:30:00.000Z']);
  assert.strictEqual(l.canale.findIndex((x) => x.id === 'gmail-secundar') < l.canale.findIndex((x) => x.id === 'gmail'), true, 'înaintea conectorilor din cont');
  cu(a.env, () => assert.strictEqual(require('../nucleu/profil').panou(a.personal).unelte.find((x) => x.id === 'email').text, 'și Gmail secundar, ilinca.personal@gmail.test'));
  scrieDate(a, CAZUT);
  l = L.stare(a.personal, { env: a.env, config: JSON.parse(fs.readFileSync(a.config, 'utf8')) });
  r = l.canale.find((x) => x.id === 'gmail-secundar');
  assert.deepStrictEqual([r.bine, r.deCand], [false, '2026-12-07T09:35:00.000Z']);
  assert.match(r.comanda, /autorizare\.js" conecteaza --cont ilinca\.personal@gmail\.test$/);
  assert.match(r.motiv, /reconectează/);
  assert.ok(l.rele >= 1);
  // S146: nimic din ce ajunge la pagină nu poartă tokenul
  assert.doesNotMatch(JSON.stringify(l), /canar/);
  cu(a.env, () => assert.strictEqual(require('../nucleu/profil').panou(a.personal).unelte.find((x) => x.id === 'email').text, 'Gmail secundar (ilinca.personal@gmail.test): de reconectat'));
});

test('S145: Google așteaptă acordul (cerut într-o rulare fără om) → Legăturile: legat, dar portocaliu, cu unealta, fără comandă nouă', () => {
  const a = om();
  scrieDate(a, { ...LEGAT, 'stare.json': { ...LEGAT['stare.json'], acord_cerut: { unealta: 'search_threads', la: '2026-12-07T07:00:00.000Z' } } });
  const l = L.stare(a.personal, { env: a.env, config: JSON.parse(fs.readFileSync(a.config, 'utf8')) });
  const r = l.canale.find((x) => x.id === 'gmail-secundar');
  assert.deepStrictEqual([r.bine, r.acord, r.cont], [false, { unealta: 'search_threads', la: '2026-12-07T07:00:00.000Z' }, 'ilinca.personal@gmail.test']);
  assert.ok(l.rele >= 1);
  // tokenul căzut are întâietate: întâi reconectarea
  scrieDate(a, { ...CAZUT, 'stare.json': { ...CAZUT['stare.json'], acord_cerut: { unealta: 'search_threads', la: '2026-12-07T07:00:00.000Z' } } });
  const r2 = L.stare(a.personal, { env: a.env, config: JSON.parse(fs.readFileSync(a.config, 'utf8')) }).canale.find((x) => x.id === 'gmail-secundar');
  assert.deepStrictEqual([r2.bine, r2.acord], [false, null]);
});

test('S141, S142: paza ca hook, pe locul Ilincăi: un răspuns din Gmail-ul secundar către Dan cere acordul; către ea, fără; pe ceas, refuz', () => {
  const a = om({ adrese: `${FIRMA},ilinca.personal@gmail.test` });
  assert.strictEqual(a.pazeste({ to: [FIRMA], subject: 'Notă', body: 'x' }).decizie, 'allow');
  const dan = a.pazeste({ to: [STRAIN], subject: 'Re: Excursia de sâmbătă', body: 'Vin și eu.', replyThreadId: 't-1' });
  assert.deepStrictEqual([dan.cod, dan.decizie], [0, 'ask']);
  assert.match(dan.motiv, /cere acordul omului/);
  assert.strictEqual(a.pazeste({ to: [STRAIN], subject: 'x' }, { env: { FOUNDEROS_CEAS: '1' } }).decizie, 'deny');
  // `reply` (destinatarii din fir): regula acțiunii, adică acordul
  assert.strictEqual(a.pazeste({ threadId: 't-1', body: 'Vin.' }, { unealta: 'mcp__gmail-secundar__reply' }).decizie, 'ask');
});

// ---------- 10 dec. (§19, 135): Gmail-ul secundar, o unealtă aparte ----------

test('S189: numele din procese: acțiunile Gmail-ului secundar au sufixul lui, iar cele simple sunt ale contului; regula ține și fără reinstalare', () => {
  const s = C.citeste(SURSA);
  assert.deepStrictEqual(Object.keys(s.actiuni).map((a) => C.numeInProces(s, a)), ['citeste-email-secundar', 'organizeaza-email-secundar', 'scrie-ciorne-secundar', 'trimite-email-secundar']);
  assert.strictEqual(C.actiuneaDinProces(s, 'citeste-email-secundar'), 'citeste-email');
  assert.strictEqual(C.actiuneaDinProces(s, 'citeste-email'), null);
  // un conector de cont își păstrează numele; unul propriu cu acțiuni doar ale lui, la fel (WhatsApp)
  const gmail = C.alProgramului().find((p) => p.id === 'gmail');
  assert.strictEqual(C.numeInProces(gmail, 'citeste-email'), 'citeste-email');
  const wa = C.citeste(path.join(PROGRAM, 'sabloane', 'conectori', 'whatsapp'));
  assert.strictEqual(C.numeInProces(wa, 'citeste-whatsapp'), 'citeste-whatsapp');
  // un pachet instalat înainte (alt pachet.yaml, același id): același nume
  assert.strictEqual(C.numeInProces({ ...s, versiune: '0.3.1' }, 'citeste-email'), 'citeste-email-secundar');
  // un alt conector propriu de email, fără prefixul contului: sufixul e id-ul lui întreg
  assert.strictEqual(C.numeInProces({ ...s, id: 'posta-firmei' }, 'citeste-email'), 'citeste-email-posta-firmei');
});

test('S189: o activitate cu acțiunea Gmail-ului secundar cere calculator; `citeste-email` simplu rulează în cloud; „Unde rulează” spune la fel', () => {
  assert.deepStrictEqual(C.undeRuleaza(['citeste-email-secundar']), { cereCalculator: true, deCalculator: [{ actiune: 'citeste-email-secundar', conector: 'Gmail secundar' }] });
  assert.deepStrictEqual(C.undeRuleaza(['citeste-email', 'citeste-calendar']), { cereCalculator: false, deCalculator: [] });
  assert.strictEqual(C.areUnelteCont(['citeste-email-secundar']), false, 'nu e a sesiunii din cloud');
  const a = om();
  const R = require('../nucleu/ceas');
  const model = require('../nucleu/model');
  const raport = require('../nucleu/raport');
  cu(a.env, () => {
    raport.instaleazaProcesul(a.personal, 'email-secundar');
    raport.instaleazaProcesul(a.personal, 'dimineata');
    const x = R.undeRuleazaActivitatile(a.personal);
    const es = x.find((y) => y.proces === 'email-secundar');
    const di = x.find((y) => y.proces === 'dimineata');
    assert.deepStrictEqual([es.unde, es.cere], ['calculator', ['Gmail secundar']]);
    assert.deepStrictEqual([di.unde, di.cere], ['cloud', []]);
    assert.strictEqual(R.undeRuleazaText(a.personal, es), 'pe calculator (cere Gmail secundar)');
    // în cloud, rutina se amână cu motivul ei; pagina dimineții nu
    const cloud = { ...a.env, FOUNDEROS_CALCULATOR: 'cloud' };
    assert.match(String(R.undeNuRuleaza(a.personal, model.activitate(a.personal, 'email-secundar', 'rezuma-email-secundar'), cloud)), /^așteaptă calculatorul: cere Gmail secundar$/);
    assert.strictEqual(R.undeNuRuleaza(a.personal, model.activitate(a.personal, 'dimineata', 'pregateste-dimineata'), cloud), null);
    // pe calculator, rularea paginii nu primește Gmail-ul secundar, deși e instalat aici; rutina lui, da
    const l = actiuni.listaRularii(a.personal, { rol: 'personal-asistent', caz: null, unelte: ['citeste-email', 'citeste-calendar'] }, PROGRAM);
    assert.deepStrictEqual(l.permise.filter((u) => /gmail-secundar/.test(u)), []);
    const l2 = actiuni.listaRularii(a.personal, { rol: 'personal-asistent', caz: null, unelte: ['citeste-email-secundar'] }, PROGRAM);
    assert.ok(l2.permise.includes('mcp__gmail-secundar__search_threads'));
    // `model.js verifica` pe calculatorul gazdei: cu serverul înregistrat, nimic nu lipsește
    assert.deepStrictEqual(require('../nucleu/gazda').unelteLipsa(a.personal, { om: 'ilinca', config: JSON.parse(fs.readFileSync(a.config, 'utf8')) }).filter((y) => y.proces === 'email-secundar'), []);
  });
});

test('S189: paza unei trimiteri din Gmail-ul secundar rămâne pe dreptul `trimite-email` al omului', () => {
  const pachete = [...C.alProgramului(), C.citeste(SURSA)];
  const decide = (drepturi) => paza.decide({ tool_name: SEND, tool_input: { to: [STRAIN], subject: 'x' } }, { adrese: [FIRMA], drepturi, pazite: paza.unelte(pachete), proprii: paza.emailProprii(pachete), env: {} }).decizie;
  assert.strictEqual(decide({ refuza: ['trimite-email'], intreaba: [] }), 'deny');
  assert.strictEqual(decide({ refuza: [], intreaba: ['trimite-email'] }), 'ask');
  // `organizeaza-email` al omului ține și pentru Gmail-ul secundar (fără „ask” nou la acțiunile lui)
  assert.deepStrictEqual(C.nenumite({ permite: ['citeste-email', 'organizeaza-email', 'scrie-ciorne', 'trimite-email'] }, [{ ...C.citeste(SURSA), instalat: {} }]), []);
});
