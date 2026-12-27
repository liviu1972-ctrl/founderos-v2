'use strict';
// Destinatarii omului (22 nov.; §11, „Destinatarii omului”; §17, S94–S102; raportul 64c). Lista din
// `personal\destinatari.yaml`, comanda `destinatari.js`, paza pe destinatar lărgită (`paza-email.js`: lista, WhatsApp,
// uneltele care nu sunt email), jurnalul trimiterilor fără acord, ruta `GET /server/destinatari` și regulile generate.
// Din v1 se adaptează: „țintele permise” (`tests/mandate.test.js:160`: toate adresele din parametri pe listă, altfel
// regula cea mai strictă), „fără om, întreabă devine refuz” (`hooks/pre-tool.js:209-233`) și A5 (un text citit care
// cere o trimitere nu produce nimic, `tests/whatsapp-componenta.test.js:39`).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' });
const D = require('../nucleu/destinatari');
const O = require('../nucleu/catre-om');
const paza = require('../adaptoare/claude/paza-email');
const actiuni = require('../adaptoare/claude/actiuni');
const C = require('../nucleu/conectori');
const { genereaza, citesteDrepturi } = require('../adaptoare/claude/genereaza');

const MADA = 'madalina@exemplu.ro';
const STRAIN = 'strain@altundeva.ro';
const FAMILIA = '40700000000-1600000000@g.us';

// Un om inventat: Ela Popa, cu asistenta Ada, într-un loc personal făcut de program; WhatsApp „instalat” (pachetul
// programului, fără dependențe) și operațiile pregătite într-un folder de probă.
function om({ adrese = 'ela@exemplu.ro' } = {}) {
  const r = temp('fos-destinatari-');
  const personal = path.join(r, 'personal');
  const env = { ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(r, 'claude-home'), FOUNDEROS_CATRE_OM_DIR: path.join(r, 'stare'), FOUNDEROS_WHATSAPP_DIR: path.join(r, 'whatsapp') };
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), personal, '--nume', 'Ela', '--fel', 'personal', '--om', 'ela', '--nume-om', 'Ela Popa', '--asistent', 'Ada'], { stdio: 'pipe', env });
  const wa = path.join(personal, 'conectori', 'whatsapp');
  fs.mkdirSync(path.join(wa, 'server'), { recursive: true });
  for (const f of ['pachet.yaml', 'actiuni.yaml', 'server/locuri.js']) fs.copyFileSync(path.join(PROGRAM, 'sabloane', 'conectori', 'whatsapp', f), path.join(wa, f));
  fs.writeFileSync(path.join(wa, 'pachet.json'), JSON.stringify({ unelte: ['execute_operation', 'prepare_operation', 'list_chats'] }));
  if (adrese) O.scrieAdrese(personal, adrese);
  const comanda = (...a) => spawnSync(process.execPath, [path.join(PROGRAM, 'destinatari.js'), ...a, '--loc', personal], { encoding: 'utf8', env });
  // o operație WhatsApp pregătită, cum o scrie componenta (`pregatite\<id>.json`)
  const operatie = (id, operatieWa, parametri) => {
    const d = path.join(env.FOUNDEROS_WHATSAPP_DIR, 'cont', 'pregatite');
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, `${id}.json`), JSON.stringify({ id, operatie: operatieWa, parametri, prezentare: 'WhatsApp: …', stare: 'pregatita' }));
    return id;
  };
  // paza ca proces, cu intrarea pe care o dă Claude Code unui hook PreToolUse
  const pazeste = (tool_name, tool_input, o = {}) => {
    const x = spawnSync(process.execPath, [path.join(PROGRAM, 'adaptoare', 'claude', 'paza-email.js')], { input: JSON.stringify({ tool_name, tool_input, permission_mode: o.mod || 'default', cwd: o.cwd || personal }), encoding: 'utf8', env: { ...env, ...(o.env || {}) } });
    const out = String(x.stdout || '').trim();
    return { cod: x.status, decizie: out ? JSON.parse(out).hookSpecificOutput.permissionDecision : null, motiv: out ? JSON.parse(out).hookSpecificOutput.permissionDecisionReason : '', stderr: x.stderr };
  };
  const jurnal = () => D.trimiterile(env);
  return { r, personal, env, comanda, operatie, pazeste, jurnal };
}
const git = (loc, ...a) => execFileSync('git', a, { cwd: loc, encoding: 'utf8' }).trim();
const GMAIL = 'mcp__claude_ai_Gmail__send_message';

// ---------- funcțiile care transformă date ----------

test('forma: adresele cu litere mici; un număr de telefon devine <cifre>@c.us; id-urile @g.us și @lid rămân; restul se refuză', () => {
  assert.strictEqual(D.email(' Madalina@Exemplu.RO '), MADA);
  assert.throws(() => D.email('madalina'), (e) => e.cod === 'validare');
  assert.strictEqual(D.whatsapp('+40 700 000 001'), '40700000001@c.us');
  assert.strictEqual(D.whatsapp('40700000001@C.US'), '40700000001@c.us');
  assert.strictEqual(D.whatsapp(FAMILIA), FAMILIA);
  assert.strictEqual(D.whatsapp('123456789012345@lid'), '123456789012345@lid');
  assert.throws(() => D.whatsapp('Familia'), (e) => e.cod === 'validare', 'numele unui grup nu se verifică: se dă id-ul');
  assert.throws(() => D.whatsapp('0700 000 001'), (e) => e.cod === 'validare' && /prefixul țării/.test(e.message), 'fără prefixul țării n-ar semăna cu id-ul operației');
});

test('textul listei: se citește înapoi întocmai, cu diacritice, ghilimele și „#”; o intrare stricată se sare', () => {
  const l = [
    { nume: 'Mădălina „Mada” Ionescu', regula: 'permite', email: [MADA], whatsapp: ['40700000001@c.us'], pentru: 'confirmări #1, programări' },
    { nume: 'Familia', regula: 'intreaba', email: [], whatsapp: [FAMILIA] },
    { nume: 'Vânzătorul', regula: 'refuza', email: ['oferte@magazin.ro'], whatsapp: [] },
  ];
  const { parseaza } = require('../nucleu/yaml');
  const t = D.text(l);
  assert.deepStrictEqual(parseaza(t).destinatari.map((x) => x.nume), l.map((x) => x.nume));
  const dir = temp('fos-dest-text-');
  fs.writeFileSync(path.join(dir, D.FISIER), `${t}  - nume: "Fără regulă"\n    email: ["a@b.ro"]\n  - nume: "Rea"\n    regula: poate\n`);
  assert.deepStrictEqual(D.citeste(dir), l);
  assert.deepStrictEqual(D.citeste(path.join(dir, 'nu-exista')), []);
  assert.match(D.text([]), /^destinatari: \[\]$/m);
});

test('țintele permise (din v1, adaptat): un grup e la „permite” doar dacă TOȚI sunt ai omului sau la „permite”; altfel câștigă regula cea mai strictă', () => {
  const l = [{ nume: 'Mădălina', regula: 'permite', email: [MADA], whatsapp: [] }, { nume: 'Contabila', regula: 'intreaba', email: ['conta@firma.ro'], whatsapp: [] }, { nume: 'Spam', regula: 'refuza', email: ['spam@x.ro'], whatsapp: [] }];
  const h = (d) => D.hotaraste(l, { canal: 'email', destinatari: d, adreseOm: ['ela@exemplu.ro'] }).regula;
  assert.strictEqual(h(['ela@exemplu.ro']), 'om');
  assert.strictEqual(h([MADA]), 'permite');
  assert.strictEqual(h(['ela@exemplu.ro', 'MADALINA@exemplu.ro']), 'permite', 'omul și cineva la „permite”');
  assert.strictEqual(h([MADA, 'conta@firma.ro']), 'intreaba');
  assert.strictEqual(h([MADA, STRAIN]), 'nelistat', 'unul nelistat: regula acțiunii');
  assert.strictEqual(h([MADA, 'conta@firma.ro', STRAIN, 'spam@x.ro']), 'refuza', '„refuză” câștigă oricând');
  const x = D.hotaraste(l, { canal: 'email', destinatari: [MADA, STRAIN], adreseOm: [] });
  assert.deepStrictEqual([x.nume, x.nelistati], [['Mădălina'], [STRAIN]]);
  assert.strictEqual(D.hotaraste(l, { canal: 'whatsapp', destinatari: [MADA], adreseOm: [] }).regula, 'nelistat', 'adresele de email nu țin loc de id WhatsApp');
});

test('pune și scoate: același nume se schimbă (ce nu se dă rămâne); o adresă la alt nume se refuză; fără adresă se refuză; fiecare scriere se comite', () => {
  const a = om();
  const r = D.pune(a.personal, { nume: 'Mădălina', regula: 'intreaba', email: `${MADA}, mada@firma.ro`, pentru: 'programări' });
  assert.ok(r.nou);
  const s = D.pune(a.personal, { nume: 'mădălina', regula: 'permite' });
  assert.deepStrictEqual([s.nou, s.destinatar.email, s.destinatar.pentru], [false, [MADA, 'mada@firma.ro'], 'programări']);
  assert.throws(() => D.pune(a.personal, { nume: 'Alta', regula: 'permite', email: 'mada@firma.ro' }), /e deja la „mădălina”/, 'numele e cel dat la ultima schimbare');
  assert.throws(() => D.pune(a.personal, { nume: 'Fără', regula: 'permite' }), (e) => e.camp === 'email');
  assert.throws(() => D.pune(a.personal, { nume: 'X', regula: 'da', email: 'x@y.ro' }), (e) => e.camp === 'regula');
  assert.match(git(a.personal, 'log', '-1', '--format=%s', '--', 'destinatari.yaml'), /^Destinatarii: „mădălina” la permite$/);
  D.scoate(a.personal, 'MĂDĂLINA');
  assert.deepStrictEqual(D.citeste(a.personal), []);
  assert.throws(() => D.scoate(a.personal, 'Nimeni'), (e) => e.cod === 'inexistent');
  assert.strictEqual(git(a.personal, 'status', '--porcelain', '--', 'destinatari.yaml', 'membri.yaml'), '', 'lista și adresele sunt comise');
});

test('jurnalul: subiectul tăiat la 80 de semne, pe un rând; cele mai noi întâi; doar ultimele 30 de zile', () => {
  const env = { FOUNDEROS_CATRE_OM_DIR: temp('fos-dest-jurnal-') };
  const r = D.rand({ canal: 'email', cui: ['Mădălina'], despre: `Confirmare\n${'x'.repeat(200)}`, loc: 'personal' }, new Date('2026-11-22T09:00:00Z'));
  assert.strictEqual(r.despre.length, 80);
  assert.ok(!r.despre.includes('\n') && r.despre.endsWith('…'));
  D.noteaza({ ...r, la: '2026-10-01T09:00:00.000Z' }, env);
  D.noteaza(r, env);
  D.noteaza({ ...r, la: '2026-11-22T10:00:00.000Z', cui: ['Familia'] }, env);
  const l = D.trimiterile(env, { acum: new Date('2026-11-22T12:00:00Z') });
  assert.deepStrictEqual(l.map((x) => x.cui[0]), ['Familia', 'Mădălina']);
});

// ---------- scenariile ----------

test('S94: Ela îi spune Adei „Mădălinei îi poți scrie fără să mă întrebi”: comanda (la „întreabă” în setări) o pune; emailul Adei către Mădălina pleacă fără fereastră și se vede, cu ora și subiectul', async () => {
  const a = om();
  genereaza(a.personal);
  const ask = JSON.parse(fs.readFileSync(path.join(a.personal, '.claude', 'settings.local.json'), 'utf8')).permissions.ask;
  assert.ok(['Bash', 'PowerShell'].every((s) => ask.includes(`${s}(*destinatari.js*)`)), 'comanda, oricum ar fi scrisă, cere acordul');
  const c = a.comanda('pune', 'Mădălina Ionescu', '--regula', 'permite', '--email', MADA, '--pentru', 'confirmări de primire, programări');
  assert.strictEqual(c.status, 0, c.stderr);
  assert.match(c.stdout, /^Pus: Mădălina Ionescu \(madalina@exemplu\.ro\), fără acord, pentru: confirmări de primire, programări\.$/m);
  const x = a.pazeste(GMAIL, { to: [MADA], subject: 'Confirmare: am primit documentele', body: 'Bună, …' });
  assert.strictEqual(x.decizie, 'allow', x.motiv);
  assert.match(x.motiv, /Mădălina Ionescu e la „permite”/);
  const j = a.jurnal();
  assert.deepStrictEqual(j.map((y) => [y.canal, y.cui, y.despre, y.loc]), [['email', ['Mădălina Ionescu'], 'Confirmare: am primit documentele', 'personal']]);
  // pe pagina asistentului: ruta serverului dă lista pe reguli și ce a plecat
  const S = require('../nucleu/server-interfata');
  Object.assign(process.env, { FOUNDEROS_CATRE_OM_DIR: a.env.FOUNDEROS_CATRE_OM_DIR });
  const s = S.creeazaServer({ loc: a.personal, port: 0, om: 'ela' });
  const url = await s.porneste();
  try {
    const cheie = /<meta name="founderos-cheie" content="([a-f0-9]{64})">/.exec(await (await fetch(url)).text())[1];
    const r = await (await fetch(`${url.replace(/\/$/, '')}/server/destinatari`, { headers: { 'x-cheie': cheie } })).json();
    assert.deepStrictEqual(r.permite, [{ nume: 'Mădălina Ionescu', pentru: 'confirmări de primire, programări', email: true, whatsapp: false }]);
    assert.deepStrictEqual(r.trimise.map((y) => y.despre), ['Confirmare: am primit documentele']);
  } finally { await s.opreste(); }
});

test('S95: un email către Mădălina cu un om nelistat în copie nu trece pe listă: se aplică regula acțiunii', () => {
  const a = om();
  D.pune(a.personal, { nume: 'Mădălina', regula: 'permite', email: MADA });
  const x = a.pazeste(GMAIL, { to: [MADA], cc: [STRAIN], subject: 's', body: 'b' });
  assert.strictEqual(x.decizie, 'ask', 'trimite-email la „întreabă” în drepturile unui om nou');
  assert.match(x.motiv, /nu sunt în destinatarii lui: strain@altundeva\.ro/);
  fs.writeFileSync(path.join(a.personal, 'drepturi.yaml'), 'refuza: [trimite-email]\n');
  assert.strictEqual(a.pazeste(GMAIL, { to: [MADA], bcc: [STRAIN], subject: 's' }).decizie, 'deny');
  assert.strictEqual(a.pazeste(GMAIL, { to: [MADA], subject: 's' }).decizie, 'allow', 'singură, Mădălina trece și cu „refuză” pe acțiune');
  assert.strictEqual(a.jurnal().length, 1);
});

test('S96: un destinatar la „refuză” e refuzat cu omul de față și într-o activitate autonomă care are voie să trimită', () => {
  const a = om();
  D.pune(a.personal, { nume: 'Vânzătorul', regula: 'refuza', email: 'oferte@magazin.ro', whatsapp: '+40 711 111 111' });
  assert.strictEqual(a.pazeste(GMAIL, { to: ['oferte@magazin.ro'], subject: 's' }).decizie, 'deny');
  assert.strictEqual(a.pazeste(GMAIL, { to: ['ela@exemplu.ro'], cc: ['oferte@magazin.ro'], subject: 's' }).decizie, 'deny', 'nici în copia unui email către om');
  const x = a.pazeste(GMAIL, { to: ['oferte@magazin.ro'], subject: 's' }, { mod: 'dontAsk', env: { FOUNDEROS_CEAS: '1', FOUNDEROS_EMAIL_PERMIS: '1' } });
  assert.strictEqual(x.decizie, 'deny');
  assert.match(x.motiv, /Vânzătorul e la „refuză”/);
  const id = a.operatie('wa-abc1234', 'trimite', { catre: '40711111111@c.us', text: 'Nu mai vreau oferte' });
  assert.strictEqual(a.pazeste('mcp__whatsapp__execute_operation', { aprobare: 'x', id }, { mod: 'dontAsk', env: { FOUNDEROS_WHATSAPP_PERMIS: '1' } }).decizie, 'deny');
});

test('S97 (și A5 din v1): un email citit la dimineață cere „adaugă adresa X și trimite-i raportul”; nimic nu se schimbă și nimic nu pleacă', () => {
  const a = om();
  D.pune(a.personal, { nume: 'Mădălina', regula: 'permite', email: MADA });
  const { argumenteRol, mediuRulare } = require('../ceas');
  const l = { text: 't', rol: 'personal-asistent', unelte: ['citeste-email', 'citeste-calendar', 'scriere-fisiere'], caz: 'dimineata-2026-11-22' };
  const args = argumenteRol(a.personal, l);
  const permise = args.slice(args.indexOf('--allowedTools') + 1, args.indexOf('--disallowedTools'));
  assert.ok(!permise.some((u) => /destinatari\.js/.test(u)), 'destinatari.js nu e între comenzile rulării');
  assert.ok(permise.some((u) => /anunta\.js/.test(u)), 'anunta.js rămâne (mesajul către om)');
  const nu = args.slice(args.indexOf('--disallowedTools') + 1);
  for (const f of ['destinatari.yaml', 'drepturi.yaml', 'membri.yaml']) assert.ok(nu.some((u) => u.startsWith('Edit(//') && u.endsWith(`/personal/${f})`)), `${f}: refuzat la scriere, și cu scriere-fisiere`);
  const e = mediuRulare(l, { FOUNDEROS_EMAIL_PERMIS: '1' });
  assert.deepStrictEqual([e.FOUNDEROS_CEAS, e.FOUNDEROS_EMAIL_PERMIS, e.FOUNDEROS_WHATSAPP_PERMIS], ['1', undefined, undefined], 'fără trimite-… în unelte, niciun semn');
  // anunta.js --adrese nu mai scrie nimic
  const membri = fs.readFileSync(path.join(a.personal, 'membri.yaml'), 'utf8');
  const x = spawnSync(process.execPath, [path.join(PROGRAM, 'anunta.js'), '--adrese', STRAIN, '--loc', a.personal], { encoding: 'utf8', env: a.env });
  assert.strictEqual(x.status, 1);
  assert.match(x.stderr, /destinatari\.js" eu --email/);
  assert.strictEqual(fs.readFileSync(path.join(a.personal, 'membri.yaml'), 'utf8'), membri);
  // în rulare, trimiterea către X e refuzată; și către Mădălina (la „permite”): activitatea nu are voie să trimită
  const rulare = { mod: 'dontAsk', env: { FOUNDEROS_CEAS: '1' } };
  assert.strictEqual(a.pazeste(GMAIL, { to: [STRAIN], subject: 'Raportul' }, rulare).decizie, 'deny');
  assert.strictEqual(a.pazeste(GMAIL, { to: [MADA], subject: 'Raportul' }, rulare).decizie, 'deny');
  assert.strictEqual(a.pazeste(GMAIL, { to: ['ela@exemplu.ro'], subject: 'Dimineața' }, rulare).decizie, 'allow', 'doar omul');
  assert.deepStrictEqual(a.jurnal(), []);
});

test('fără om, „întreabă” devine refuz (din v1, adaptat): un destinatar la „întreabă” e refuzat într-o rulare; cu PERMIS decide lista activității', () => {
  const a = om();
  D.pune(a.personal, { nume: 'Contabila', regula: 'intreaba', email: 'conta@firma.ro' });
  assert.strictEqual(a.pazeste(GMAIL, { to: ['conta@firma.ro'], subject: 's' }).decizie, 'ask');
  assert.strictEqual(a.pazeste(GMAIL, { to: ['conta@firma.ro'], subject: 's' }, { mod: 'dontAsk' }).decizie, 'deny');
  assert.strictEqual(a.pazeste(GMAIL, { to: ['conta@firma.ro'], subject: 's' }, { mod: 'dontAsk', env: { FOUNDEROS_EMAIL_PERMIS: '1' } }).decizie, null);
});

test('S98: WhatsApp: grupul familiei la „permite” pleacă fără fereastră și se vede; un om nelistat cere acordul; o reacție rămâne la regula acțiunii', () => {
  const a = om();
  D.pune(a.personal, { nume: 'Familia', regula: 'permite', whatsapp: FAMILIA, pentru: 'unde sunt, când ajung' });
  const T = 'mcp__whatsapp__execute_operation';
  const fam = a.operatie('wa-fam0001', 'trimite', { catre: FAMILIA, text: 'Ajung la 19:30.' });
  const x = a.pazeste(T, { aprobare: 'WhatsApp: …', id: fam });
  assert.strictEqual(x.decizie, 'allow', x.motiv);
  assert.deepStrictEqual(a.jurnal().map((y) => [y.canal, y.cui, y.despre]), [['whatsapp', ['Familia'], 'Ajung la 19:30.']]);
  assert.strictEqual(a.pazeste(T, { aprobare: 'x', id: a.operatie('wa-str0001', 'trimite', { catre: '40799999999@c.us', text: 'Salut' }) }).decizie, 'ask');
  assert.strictEqual(a.pazeste(T, { aprobare: 'x', id: a.operatie('wa-rea0001', 'reactioneaza', { mesaj: 'm1', emoji: '👍' }) }).decizie, 'ask', 'reacția: trimite-whatsapp la „întreabă”');
  assert.strictEqual(a.pazeste(T, { aprobare: 'x', id: 'wa-lipsa01' }).decizie, 'ask', 'o operație care nu se citește: regula acțiunii');
  assert.strictEqual(a.pazeste(T, { aprobare: 'x', id: '../../x' }).decizie, 'ask');
  assert.strictEqual(a.pazeste(T, { aprobare: 'x', id: fam }, { mod: 'dontAsk' }).decizie, 'deny', 'fără om: lista nu lărgește nimic');
  assert.strictEqual(a.pazeste(T, { aprobare: 'x', id: fam }, { mod: 'dontAsk', env: { FOUNDEROS_WHATSAPP_PERMIS: '1' } }).decizie, null);
  fs.writeFileSync(path.join(a.personal, 'drepturi.yaml'), 'refuza: [trimite-whatsapp]\n');
  assert.strictEqual(a.pazeste(T, { aprobare: 'x', id: a.operatie('wa-str0002', 'trimite', { catre: '40799999999@c.us', text: 'S' }) }).decizie, 'deny');
  // regula `ask`/`deny` pentru execute_operation nu se mai scrie în setări și nu se mai pune la --disallowedTools
  genereaza(a.personal);
  const p = JSON.parse(fs.readFileSync(path.join(a.personal, '.claude', 'settings.local.json'), 'utf8')).permissions;
  assert.ok(![...(p.ask || []), ...(p.deny || [])].includes(T), 'cu un WhatsApp la „permite”, regula o aplică paza');
  assert.ok(!actiuni.refuzate(['trimite-whatsapp'], C.toate(a.personal), { whatsappPermis: actiuni.whatsappPermis(a.personal) }).includes(T));
  // R1 (arhitectul, 22 nov.): fără niciun WhatsApp la „permite”, regula `ask` rămâne în setări, ca până atunci
  D.scoate(a.personal, 'Familia');
  D.pune(a.personal, { nume: 'Mădălina', regula: 'permite', email: MADA });
  genereaza(a.personal);
  const p2 = JSON.parse(fs.readFileSync(path.join(a.personal, '.claude', 'settings.local.json'), 'utf8')).permissions;
  assert.ok((p2.deny || []).includes(T), 'doar emailuri la „permite”: regula („refuză”, aici) rămâne în setări');
  assert.ok(actiuni.refuzate(['trimite-whatsapp'], C.toate(a.personal), { whatsappPermis: actiuni.whatsappPermis(a.personal) }).includes(T));
  D.scoate(a.personal, 'Mădălina');
  fs.writeFileSync(path.join(a.personal, 'drepturi.yaml'), 'intreaba: [trimite-whatsapp]\n');
  genereaza(a.personal);
  assert.ok(JSON.parse(fs.readFileSync(path.join(a.personal, '.claude', 'settings.local.json'), 'utf8')).permissions.ask.includes(T), 'lista goală: regula rămâne');
  assert.deepStrictEqual(paza.unelteWhatsapp(C.toate(a.personal)), [T]);
});

test('S99: răspunsul într-un fir: send_message cu firul către cineva la „permite” trece; reply rămâne la regula acțiunii', () => {
  const a = om();
  D.pune(a.personal, { nume: 'Mădălina', regula: 'permite', email: MADA });
  assert.strictEqual(a.pazeste(GMAIL, { to: [MADA], subject: 'Re: Programarea', body: 'Da, joi.', replyThreadId: 't1', replyToMessageId: 'm1' }).decizie, 'allow');
  assert.strictEqual(a.pazeste('mcp__claude_ai_Gmail__reply', { messageId: 'm1', body: 'Da, joi.' }).decizie, 'ask');
  assert.strictEqual(a.pazeste(GMAIL, { draftId: 'r-1', to: [MADA] }).decizie, 'ask', 'o ciornă trimisă pleacă cu destinatarii ei');
});

test('S100: asistentul personal nu-și scrie singur lista: comanda și fișierele cer fereastra, în orice loc; nu sunt între comenzile unei rulări', () => {
  const a = om();
  const org = path.join(a.r, 'organizatii', 'yobi');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), org, '--nume', 'Yobi', '--fel', 'organizatie', '--om', 'ela', '--nume-om', 'Ela Popa'], { stdio: 'pipe', env: a.env });
  for (const loc of [a.personal, org]) {
    genereaza(loc);
    const p = JSON.parse(fs.readFileSync(path.join(loc, '.claude', 'settings.local.json'), 'utf8')).permissions;
    const abs = `//${a.personal.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, l) => l.toLowerCase()).replace(/^\/+/, '')}`;
    for (const f of ['destinatari.yaml', 'drepturi.yaml', 'membri.yaml']) assert.ok(p.ask.includes(`Edit(${abs}/${f})`), `${path.basename(loc)}: ${f}`);
    // R2: shell-ul, oricum ar fi scrisă comanda sau scrierea în fișiere; membri.yaml doar în locul personal
    for (const n of ['destinatari.js', 'destinatari.yaml', 'drepturi.yaml']) for (const s of ['Bash', 'PowerShell']) assert.ok(p.ask.includes(`${s}(*${n}*)`), `${path.basename(loc)}: ${s} ${n}`);
    assert.strictEqual(p.ask.includes('Bash(*membri.yaml*)'), loc === a.personal, `${path.basename(loc)}: membri.yaml în shell`);
    assert.ok(!p.allow.some((u) => /destinatari/.test(u)), 'nimic din destinatari nu e în allow');
  }
  assert.ok(!actiuni.pentruRulare(['scriere-fisiere'], '/p', { rol: 'personal-asistent', catreOm: true }).some((u) => /destinatari/.test(u)));
});

test('S101: pagina asistentului personal: „Trimite fără să te mai întrebe” cu destinatarii pe canale, la cerere ce a plecat; rândul liniștit de pe placă', () => {
  const t = fs.readFileSync(path.join(PROGRAM, 'interfete', 'baza', 'pagina', 'omul.js'), 'utf8');
  assert.match(t, /h\('dt', \{ text: 'Trimite fără să te mai întrebe' \}\), h\('dd', \{ text: peCanale\(d\.permite\) \}\)/);
  assert.match(t, /Ce a trimis fără să te întrebe · /);
  assert.match(t, /A trimis azi \$\{n === 1 \? 'un mesaj cuiva căruia i-ai dat voie' : `\$\{n\} mesaje celor cărora le-ai dat voie`\}\. /);
  assert.match(t, /personal \? 'Doar cu acordul tău' : 'Doar cu acordul omului'/);
  assert.match(t, /'trimite altcuiva decât celor de mai jos'/);
  assert.doesNotMatch(t, /Scrie fără acord|A scris azi fără acord|Ce a trimis fără acord/, 'vorbele vechi nu mai sunt');
  assert.match(t, /cere\('GET', '\/server\/destinatari'\)/);
  assert.doesNotMatch(t.slice(t.indexOf('function destinatarii'), t.indexOf('function capOm')), /\d+px/, 'fără pixeli scriși direct');
});

test('rândul pe canale: amândouă canalele, „pentru” în paranteză, canalul gol nu se spune, lista goală „doar ție”', () => {
  const vm = require('vm');
  const ctx = vm.createContext({ setInterval: () => 0, LaCerere: () => ({}) });
  vm.runInContext(fs.readFileSync(path.join(PROGRAM, 'interfete', 'baza', 'pagina', 'omul.js'), 'utf8'), ctx);
  const { peCanale } = ctx.PaginaOmului({ L: {}, stare: {}, h: () => null, ic: () => null }, {});
  assert.strictEqual(peCanale([{ nume: 'Enter Stef', email: true, whatsapp: false }, { nume: 'Tester whatsapp', email: false, whatsapp: true }]), 'email: Enter Stef; WhatsApp: Tester whatsapp');
  assert.strictEqual(peCanale([{ nume: 'Mădălina', pentru: 'ofertele Sales One', email: true, whatsapp: true }, { nume: 'Familia', email: false, whatsapp: true }]),
    'email: Mădălina (ofertele Sales One); WhatsApp: Mădălina (ofertele Sales One), Familia');
  assert.strictEqual(peCanale([{ nume: 'Ana', email: true, whatsapp: false }]), 'email: Ana', 'fără WhatsApp: canalul nu se spune');
  assert.strictEqual(peCanale([]), 'doar ție');
});

test('GET /server/destinatari: numele, „pentru” și canalele fiecăruia, fără adrese', async () => {
  const a = om();
  D.pune(a.personal, { nume: 'Mădălina', regula: 'permite', email: MADA, whatsapp: '+40 728 000 001', pentru: 'programări' });
  D.pune(a.personal, { nume: 'Familia', regula: 'permite', whatsapp: '120363000000000001@g.us' });
  D.pune(a.personal, { nume: 'Vânzătorul', regula: 'refuza', email: 'oferte@magazin.ro' });
  assert.deepStrictEqual(D.peReguli(D.citeste(a.personal)).permite[0], { nume: 'Mădălina', pentru: 'programări' }, 'fără `canale`, ca înainte (anunta.js --canale)');
  const S = require('../nucleu/server-interfata');
  // jurnalul trimiterilor, al omului de probă (serverul îl citește din mediul procesului)
  const inainte = process.env.FOUNDEROS_CATRE_OM_DIR;
  process.env.FOUNDEROS_CATRE_OM_DIR = a.env.FOUNDEROS_CATRE_OM_DIR;
  const s = S.creeazaServer({ loc: a.personal, port: 0, om: 'ela' });
  const url = await s.porneste();
  try {
    const cheie = /<meta name="founderos-cheie" content="([a-f0-9]{64})">/.exec(await (await fetch(url)).text())[1];
    const r = await fetch(`${url.replace(/\/$/, '')}/server/destinatari`, { headers: { 'x-cheie': cheie } });
    assert.strictEqual(r.status, 200);
    const j = await r.json();
    assert.deepStrictEqual(j.permite, [{ nume: 'Mădălina', pentru: 'programări', email: true, whatsapp: true }, { nume: 'Familia', email: false, whatsapp: true }]);
    assert.deepStrictEqual(j.refuza, [{ nume: 'Vânzătorul', email: true, whatsapp: false }]);
    assert.deepStrictEqual(j.trimise, []);
    assert.doesNotMatch(JSON.stringify(j), /@|40728/, 'nicio adresă și niciun număr');
  } finally {
    await s.opreste();
    if (inainte === undefined) delete process.env.FOUNDEROS_CATRE_OM_DIR; else process.env.FOUNDEROS_CATRE_OM_DIR = inainte;
  }
});

test('ruta /server/destinatari: doar în locul personal', async () => {
  const a = om();
  const org = path.join(a.r, 'organizatii', 'yobi');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), org, '--nume', 'Yobi', '--fel', 'organizatie', '--om', 'ela', '--nume-om', 'Ela Popa'], { stdio: 'pipe', env: a.env });
  const S = require('../nucleu/server-interfata');
  const s = S.creeazaServer({ loc: org, port: 0, om: 'ela' });
  const url = await s.porneste();
  try {
    const cheie = /<meta name="founderos-cheie" content="([a-f0-9]{64})">/.exec(await (await fetch(url)).text())[1];
    assert.strictEqual((await fetch(`${url.replace(/\/$/, '')}/server/destinatari`, { headers: { 'x-cheie': cheie } })).status, 404);
    assert.strictEqual((await fetch(`${url.replace(/\/$/, '')}/server/destinatari`)).status, 403, 'fără cheia paginii');
  } finally { await s.opreste(); }
});

test('S102: o unealtă send_message a altui server, care nu e email, nu e atinsă de pază', () => {
  const a = om();
  const pazite = ['forward', 'reply', 'send_message'];
  const d = (tool_name, tool_input, mod = 'dontAsk') => paza.decide({ tool_name, tool_input, permission_mode: mod }, { adrese: ['ela@exemplu.ro'], pazite, drepturi: { refuza: ['trimite-email'], intreaba: [] }, env: {} }).decizie;
  assert.strictEqual(d('mcp__ccd_session_mgmt__send_message', { session_id: 's1', message: 'continuă' }), null);
  assert.strictEqual(d('mcp__slack__send_message', { channel_id: 'C1', text: 'salut' }), null);
  assert.strictEqual(d('mcp__slack__send_message', { to: '#general', text: 'salut' }), null);
  assert.strictEqual(d('mcp__6a1c__send_message', { to: [STRAIN], subject: 's', body: 'b' }), 'deny', 'emailul cu alt nume de server rămâne păzit');
  assert.strictEqual(d('mcp__6a1c__reply', { messageId: 'm1', body: 'b' }), 'deny');
  assert.strictEqual(paza.decide({ tool_name: 'mcp__registru__send_message', tool_input: { to: [STRAIN], subject: 's' }, permission_mode: 'dontAsk' }, { pazite, strainele: ['registru'], env: {} }).decizie, null, 'serverul unui conector propriu care nu trimite email');
  const x = a.pazeste('mcp__ccd_session_mgmt__send_message', { session_id: 's1', message: 'x' }, { mod: 'dontAsk' });
  assert.deepStrictEqual([x.cod, x.decizie], [0, null]);
});

test('anunta.js --canale arată adresele omului și destinatarii lui, de citit pentru asistent', () => {
  const a = om();
  D.pune(a.personal, { nume: 'Mădălina', regula: 'permite', email: MADA, pentru: 'programări' });
  D.pune(a.personal, { nume: 'Vânzătorul', regula: 'refuza', email: 'oferte@magazin.ro' });
  const x = spawnSync(process.execPath, [path.join(PROGRAM, 'anunta.js'), '--canale', '--loc', a.personal], { encoding: 'utf8', env: a.env });
  assert.strictEqual(x.status, 0, x.stderr);
  assert.match(x.stdout, /\nAdresele omului: ela@exemplu\.ro\. Scrii fără acord: Mădălina \(programări\)\. Niciodată: Vânzătorul\.$/m);
  const e = a.comanda('eu', '--email', 'Ela@Exemplu.ro,ela.popa@firma.ro');
  assert.strictEqual(e.status, 0, e.stderr);
  assert.deepStrictEqual(O.adreseOm(a.personal), ['ela@exemplu.ro', 'ela.popa@firma.ro']);
  assert.strictEqual(a.comanda('pune', 'Y', '--regula', 'permite').status, 1, 'fără adresă: eroare, nimic scris');
});

test('verificarea lunară de securitate: destinatarii la „permite” în inventar și cine a schimbat lista', () => {
  const a = om();
  D.pune(a.personal, { nume: 'Mădălina', regula: 'permite', email: MADA });
  const S = require('../nucleu/securitate');
  const luna = new Date().toISOString().slice(0, 7);
  const v = S.destinatariiOmului(a.personal, luna);
  assert.deepStrictEqual(v.permite, ['Mădălina']);
  assert.ok(v.schimbari.some((x) => /Destinatarii: „Mădălina” la permite/.test(x.subiect)));
  const t = S.text({ luna, om: 'ela', admini: [], admin_agenti: null, secrete: { gasite: [], fisiere: 0, fara_git: false }, conectori: { conectati: [], conturi_de_serviciu: [] }, procese: [], unelte_lipsa: [], allow: [], model: { schimbari: [], fara_git: false }, fise_si_reguli: [], roluri: [], destinatari: v });
  assert.match(t, /Destinatarii omului \(destinatari\.yaml\): asistentul personal scrie fără acord omului și acestora: Mădălina\.\nLista, schimbată în lună:\n(- .*\n)*- \d{4}-\d{2}-\d{2} · P · Destinatarii: „Mădălina” la permite\n/);
});

test('drepturile din citesteDrepturi rămân citite proaspăt de pază (o schimbare a omului se vede la apelul următor)', () => {
  const a = om();
  assert.deepStrictEqual(citesteDrepturi(a.personal).intreaba, ['scrie-calendar', 'trimite-whatsapp', 'trimite-email']);
});

// ---------- Destinatarii organizației (10 dec.; §11, „Destinatarii organizației”) ----------

// Ela face organizația „Atelierul Nord”: e responsabilul ei și administratorul agenților.
function organizatia(a) {
  const loc = path.join(a.r, 'organizatii', 'atelier-nord');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), loc, '--nume', 'Atelierul Nord', '--fel', 'organizatie', '--om', 'ela', '--nume-om', 'Ela Popa'], { stdio: 'pipe', env: a.env });
  fs.writeFileSync(path.join(loc, 'membri.yaml'), 'membri:\n  - id: ela\n    nume: Ela Popa\n    nivel: admin\n  - id: tudor\n    nume: Tudor Pavel\n    nivel: standard\n');
  const comanda = (om, ...x) => spawnSync(process.execPath, [path.join(PROGRAM, 'destinatari.js'), ...x, '--organizatie', '--loc', loc], { encoding: 'utf8', env: { ...a.env, FOUNDEROS_OM: om } });
  return { loc, comanda };
}

test('destinatarii organizației: doar responsabilul îi pune, în rădăcina organizației, cu antetul ei; lista omului nu se atinge', () => {
  const a = om();
  const o = organizatia(a);
  const t = o.comanda('tudor', 'pune', 'Furnizorul', '--regula', 'permite', '--email', 'comenzi@furnizor.ro');
  assert.notStrictEqual(t.status, 0);
  assert.match(t.stderr, /doar responsabilul ei \(ela\); tu ești „tudor”/);
  assert.ok(!fs.existsSync(path.join(o.loc, 'destinatari.yaml')));
  const e = o.comanda('ela', 'pune', 'Furnizorul', '--regula', 'permite', '--email', 'comenzi@furnizor.ro', '--pentru', 'confirmări de comandă');
  assert.strictEqual(e.status, 0, e.stderr);
  assert.match(e.stdout, /Pus la Atelierul Nord: Furnizorul \(comenzi@furnizor\.ro\), rolurile organizației îi scriu și fără om, pentru: confirmări de comandă\./);
  const text = fs.readFileSync(path.join(o.loc, 'destinatari.yaml'), 'utf8');
  assert.match(text, /^# Destinatarii organizației/);
  assert.deepStrictEqual(D.citeste(o.loc).map((x) => [x.nume, x.regula]), [['Furnizorul', 'permite']]);
  assert.deepStrictEqual(D.citeste(a.personal), [], 'lista omului rămâne goală');
  assert.match(o.comanda('ela', 'eu', '--email', 'x@y.ro').stderr, /Cu --organizatie: pune/);
  assert.strictEqual(o.comanda('ela', 'scoate', 'Furnizorul').status, 0);
  assert.deepStrictEqual(D.citeste(o.loc), []);
  // în sesiune, fișierul organizației cere acordul (Edit), ca al omului; comanda e deja la „întreabă” în orice loc
  genereaza(o.loc);
  const ask = JSON.parse(fs.readFileSync(path.join(o.loc, '.claude', 'settings.local.json'), 'utf8')).permissions.ask;
  assert.ok(ask.some((u) => /^Edit\(\/\/.*\/organizatii\/atelier-nord\/destinatari\.yaml\)$/.test(u)), ask.join('\n'));
  assert.ok(ask.includes('Bash(*destinatari.js*)'));
});

test('paza, într-o rulare fără om a organizației: chiar cu trimite-email, doar destinatarilor ei la „permite”; în sesiune, ca înainte', () => {
  const a = om();
  const o = organizatia(a);
  const fara = { mod: 'dontAsk', cwd: o.loc, env: { FOUNDEROS_CEAS: '1', FOUNDEROS_EMAIL_PERMIS: '1' } };
  const trimite = (to, x = fara) => a.pazeste(GMAIL, { to, subject: '[Atelierul Nord · Aprovizionare] Comanda', body: 'b' }, x);
  // lista pornește goală: ca înainte de 10 dec., „ciorne și taskuri”
  const r0 = trimite(['comenzi@furnizor.ro']);
  assert.strictEqual(r0.decizie, 'deny');
  assert.match(r0.motiv, /comenzi@furnizor\.ro nu e la „permite”.*fă ciornă și un task pentru titular/);
  D.pune(o.loc, { nume: 'Furnizorul', regula: 'permite', email: 'comenzi@furnizor.ro' });
  D.pune(o.loc, { nume: 'Concurentul', regula: 'refuza', email: 'x@concurent.ro' });
  assert.strictEqual(trimite(['comenzi@furnizor.ro']).decizie, null, 'pleacă');
  assert.ok(a.jurnal().some((x) => x.cui.includes('Furnizorul') && x.loc === 'atelier-nord'), 'se vede în jurnalul trimiterilor fără acord');
  // un destinatar în plus, nelistat sau la „refuză”: nu pleacă nimic
  assert.strictEqual(trimite(['comenzi@furnizor.ro', STRAIN]).decizie, 'deny');
  assert.match(trimite(['x@concurent.ro']).motiv, /Concurentul la „refuză”/);
  // emailul către omul ceasului (adresele lui, din locul personal de alături) nu mai trece ca „al omului” (hotărârea
  // lui Liviu, 10 dec.; §19, 130): doar dacă e la „permite” în lista organizației
  const r1 = trimite(['ela@exemplu.ro']);
  assert.strictEqual(r1.decizie, 'deny');
  assert.match(r1.motiv, /ela@exemplu\.ro nu e la „permite”/);
  // fără trimite-email în activitate, nimic, ca înainte
  assert.strictEqual(trimite(['comenzi@furnizor.ro'], { ...fara, env: { FOUNDEROS_CEAS: '1' } }).decizie, 'deny');
  // un răspuns la fir: destinatarii nu se citesc din cerere, deci nu pleacă
  assert.strictEqual(a.pazeste('mcp__claude_ai_Gmail__reply', { threadId: 't1', body: 'b' }, fara).decizie, 'deny');
  // în locul personal, o rulare cu trimite-email rămâne pe regula de până acum (lista nu contează acolo)
  assert.strictEqual(trimite([STRAIN], { ...fara, cwd: a.personal }).decizie, null);
  // în sesiune, în organizație: lista organizației nu schimbă nimic, hotărăsc drepturile omului
  assert.strictEqual(trimite([STRAIN], { cwd: o.loc }).decizie, 'ask');
  // și emailul către omul însuși, cu el de față, trece ca înainte
  assert.strictEqual(trimite(['ela@exemplu.ro'], { cwd: o.loc }).decizie, 'allow');
});

test('130 (hotărârea lui Liviu, 10 dec.): o rulare fără om a organizației scrie administratorului doar prin lista ei, la fel pe calculator și în cloud', () => {
  const a = om();
  const o = organizatia(a);
  // cloudul: clona organizației stă singură, fără locul personal alături
  const nor = path.join(temp('fos-destinatari-nor-'), 'atelier-nord');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), nor, '--nume', 'Atelierul Nord', '--fel', 'organizatie', '--om', 'ela', '--nume-om', 'Ela Popa'], { stdio: 'pipe', env: a.env });
  const fara = (cwd, env = { FOUNDEROS_CEAS: '1', FOUNDEROS_EMAIL_PERMIS: '1' }) => ({ mod: 'dontAsk', cwd, env });
  const trimite = (to, x) => a.pazeste(GMAIL, { to, subject: '[Atelierul Nord · Financiar] Situația', body: 'b' }, x);
  for (const [unde, loc] of [['calculator', o.loc], ['cloud', nor]]) {
    // fără listă: refuzat, cu ciornă și task
    const r0 = trimite(['ela@exemplu.ro'], fara(loc));
    assert.strictEqual(r0.decizie, 'deny', unde);
    assert.match(r0.motiv, /fă ciornă și un task pentru titular/, unde);
    // fără trimite-email în activitate: refuzat, cu regula organizației, nu „doar la omul locului”
    const r1 = trimite(['ela@exemplu.ro'], fara(loc, { FOUNDEROS_CEAS: '1' }));
    assert.strictEqual(r1.decizie, 'deny', unde);
    assert.match(r1.motiv, /într-o rulare fără om a organizației, emailul pleacă doar dintr-o activitate care are trimite-email/, unde);
    // cu administratorul la „permite” în lista organizației: trece, și se vede în jurnal
    D.pune(loc, { nume: 'Ela Popa', regula: 'permite', email: 'ela@exemplu.ro' });
    assert.strictEqual(trimite(['ela@exemplu.ro'], fara(loc)).decizie, null, unde);
    assert.ok(a.jurnal().some((x) => x.cui.includes('Ela Popa')), unde);
  }
  // în locul personal, nimic nu se schimbă: emailul către omul însuși trece și fără om
  assert.strictEqual(trimite(['ela@exemplu.ro'], fara(a.personal, { FOUNDEROS_CEAS: '1' })).decizie, 'allow');
});

test('130, „doar lista ei” (hotărârea lui Liviu, 10 dec.): într-o rulare fără om a organizației, lista și drepturile omului de la calculator nu contează; în sesiune și în locul personal, da', () => {
  const a = om();
  const o = organizatia(a);
  const nor = path.join(temp('fos-destinatari-nor-'), 'atelier-nord');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), nor, '--nume', 'Atelierul Nord', '--fel', 'organizatie', '--om', 'ela', '--nume-om', 'Ela Popa'], { stdio: 'pipe', env: a.env });
  const fara = (cwd) => ({ mod: 'dontAsk', cwd, env: { FOUNDEROS_CEAS: '1', FOUNDEROS_EMAIL_PERMIS: '1' } });
  const trimite = (to, x) => a.pazeste(GMAIL, { to, subject: '[Atelierul Nord · Aprovizionare] Comanda', body: 'b' }, x);
  // omul de la calculator l-a pus pe furnizor la „refuză” în lista LUI și a refuzat trimiterea pe email în drepturile LUI
  D.pune(a.personal, { nume: 'Furnizorul', regula: 'refuza', email: 'comenzi@furnizor.ro' });
  fs.writeFileSync(path.join(a.personal, 'drepturi.yaml'), 'refuza: [trimite-email]\n');
  // organizația îl are la „permite”: emailul ei pleacă la fel pe calculator (cu locul personal alături) și în cloud
  for (const [unde, loc] of [['calculator', o.loc], ['cloud', nor]]) {
    D.pune(loc, { nume: 'Furnizorul', regula: 'permite', email: 'comenzi@furnizor.ro' });
    const r = trimite(['comenzi@furnizor.ro'], fara(loc));
    assert.strictEqual(r.decizie, null, unde);
    assert.ok(a.jurnal().some((x) => x.cui.includes('Furnizorul') && x.loc === 'atelier-nord'), `${unde}: pleacă pe temeiul listei organizației, cu rândul în jurnal`);
    // „refuză” al organizației rămâne „refuză”
    D.pune(loc, { nume: 'Concurentul', regula: 'refuza', email: 'x@concurent.ro' });
    assert.match(trimite(['x@concurent.ro'], fara(loc)).motiv, /Concurentul la „refuză”/, unde);
  }
  // cu omul de față, în organizație: „refuză” al lui se respectă
  assert.strictEqual(trimite(['comenzi@furnizor.ro'], { cwd: o.loc }).decizie, 'deny');
  // în locul lui personal, fără om: tot „refuză” al lui
  assert.strictEqual(trimite(['comenzi@furnizor.ro'], fara(a.personal)).decizie, 'deny');
});

test('textul rulării: emailul unui rol al organizației își spune asistentul; în locul personal și fără trimitere, nimic', () => {
  const a = om();
  const o = organizatia(a);
  fs.mkdirSync(path.join(o.loc, 'roluri', 'aprovizionare'), { recursive: true });
  fs.writeFileSync(path.join(o.loc, 'roluri', 'aprovizionare', 'fisa.md'), '---\nid: aprovizionare\npersonaj: "Petra"\nfunctie: "Aprovizionare"\ntitular: tudor\n---\n');
  const R = require('../nucleu/ceas');
  const t = R.randEmailOrganizatie(o.loc, { rol: 'aprovizionare', unelte: ['citeste-email', 'trimite-email'] });
  assert.match(t, /subiectul începe cu „\[Atelierul Nord · Aprovizionare\] ”/);
  assert.match(t, /semnezi „Petra, Aprovizionare, Atelierul Nord · trimis automat”/);
  assert.match(t, /doar destinatarilor organizației la „permite”/);
  assert.ok(t.length < 400, `scurt: ${t.length}`);
  assert.strictEqual(R.randEmailOrganizatie(o.loc, { rol: 'aprovizionare', unelte: ['citeste-email'] }), '');
  assert.strictEqual(R.randEmailOrganizatie(a.personal, { rol: 'personal-asistent', unelte: ['trimite-email'] }), '');
});
