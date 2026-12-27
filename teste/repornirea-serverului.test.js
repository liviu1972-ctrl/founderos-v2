'use strict';
// Serverul unui loc, după aducerea la zi a programului (13 dec., hotărârea lui Liviu: „Da, construiește”, după
// incidentul cu fluxul de valoare; §13, „Serverul, după aducerea la zi a programului”; §17 S216–S220; §19, 143).
// Perechea din v1 (`punte/versiune-ui.js`, `compilare-ui.js`) compara amprenta surselor cu interfața compilată; testele
// ei sunt despre compilare și nu se pot adapta. De aici: semnul programului citit din fișierele Git, sănătatea cu
// `program` și `lucreaza`, pagina de așteptare și repornirea chemată o singură dată, ceasul, `asiguraInterfata` pe
// toate ramurile, hook-ul de pornire, `reporneste` pe un server adevărat și hotărârea paginii la cheia veche.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com', FOUNDEROS_OM: 'liviu' });
process.env.FOUNDEROS_STARE = temp('fos-stare-repornire-');
const S = require('../nucleu/server-interfata');
const V = require('../nucleu/versiune');
const L = require('../interfete/baza/pagina/logica.js');
const Itf = require('../interfata');
const { interfataLaPornire } = require('../adaptoare/claude/hook');

const H1 = 'a'.repeat(40);
const H2 = 'b'.repeat(40);
const H3 = 'c'.repeat(40);
const asteapta = (ms) => new Promise((r) => setTimeout(r, ms));

function organizatie() {
  const r = temp('fos-repornire-');
  const loc = path.join(r, 'organizatii', 'nord');
  const nou = (cale, nume, fel) => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), cale, '--nume', nume, '--fel', fel, '--om', 'liviu', '--nume-om', 'Liviu'], { stdio: 'pipe' });
  nou(path.join(r, 'personal'), 'Liviu', 'personal');
  nou(loc, 'Atelierul de probă', 'organizatie');
  return { radacina: r, loc };
}
function scrie(baza, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(baza, rel)), { recursive: true });
    fs.writeFileSync(path.join(baza, rel), text);
  }
}
async function portLiberDeLaSistem() {
  const p = http.createServer();
  await new Promise((rez) => p.listen(0, '127.0.0.1', rez));
  const port = p.address().port;
  await new Promise((rez) => p.close(rez));
  return port;
}

// ---------- Semnul programului ----------

test('semnul programului: ref liber, packed-refs, HEAD desprins, `.git` ca fișier (worktree), fără Git → null', () => {
  const liber = temp('fos-semn-');
  scrie(liber, { '.git/HEAD': 'ref: refs/heads/main\n', '.git/refs/heads/main': `${H1}\n` });
  assert.strictEqual(V.semn(liber), H1);

  const impachetat = temp('fos-semn-');
  scrie(impachetat, { '.git/HEAD': 'ref: refs/heads/main\n', '.git/packed-refs': `# pack-refs with: peeled fully-peeled sorted\n${H3} refs/heads/alta\n${H2} refs/heads/main\n^${H3}\n` });
  assert.strictEqual(V.semn(impachetat), H2);

  const desprins = temp('fos-semn-');
  scrie(desprins, { '.git/HEAD': `${H3}\n` });
  assert.strictEqual(V.semn(desprins), H3);

  // worktree: `.git` e un fișier; HEAD în folderul worktree-ului, ref-urile în cel comun (`commondir`)
  const r = temp('fos-semn-');
  scrie(r, {
    'principal/.git/refs/heads/ramura': `${H2}\n`,
    'principal/.git/worktrees/wt/HEAD': 'ref: refs/heads/ramura\n',
    'principal/.git/worktrees/wt/commondir': '../..\n',
    'wt/.git': `gitdir: ${path.join(r, 'principal', '.git', 'worktrees', 'wt')}\n`,
  });
  assert.strictEqual(V.semn(path.join(r, 'wt')), H2);
  // cu calea relativă, la fel
  scrie(r, { 'wt2/.git': 'gitdir: ../principal/.git/worktrees/wt\n' });
  assert.strictEqual(V.semn(path.join(r, 'wt2')), H2);

  // la orice îndoială: null
  assert.strictEqual(V.semn(temp('fos-semn-')), null, 'fără Git');
  const stricat = temp('fos-semn-');
  scrie(stricat, { '.git/HEAD': 'ceva\n' });
  assert.strictEqual(V.semn(stricat), null, 'HEAD stricat');
  const faraRef = temp('fos-semn-');
  scrie(faraRef, { '.git/HEAD': 'ref: refs/heads/main\n' });
  assert.strictEqual(V.semn(faraRef), null, 'ref negăsit');
  const iesire = temp('fos-semn-');
  scrie(iesire, { '.git/HEAD': 'ref: refs/../../HEAD\n' });
  assert.strictEqual(V.semn(iesire), null, 'ref care iese din .git');
  const gitdirRau = temp('fos-semn-');
  scrie(gitdirRau, { '.git': 'altceva\n' });
  assert.strictEqual(V.semn(gitdirRau), null);

  // programul însuși: același hash pe care îl dă Git
  assert.strictEqual(V.semn(), execFileSync('git', ['rev-parse', 'HEAD'], { cwd: PROGRAM, encoding: 'utf8' }).trim());
});

// ---------- Serverul ----------

// Un agent simulat care lucrează până apare fișierul `gata` (o sesiune pornită din pagină „în lucru”).
function agentLent() {
  const d = temp('fos-agent-lent-');
  const gata = path.join(d, 'gata');
  const script = path.join(d, 'agent.js');
  fs.writeFileSync(script, `'use strict';\nconst fs = require('fs');\ntry { fs.readFileSync(0); } catch {}\nconst t = setInterval(() => { if (fs.existsSync(${JSON.stringify(gata)})) { clearInterval(t); process.stdout.write(JSON.stringify({ result: 'gata', total_cost_usd: 0, session_id: 's-1' })); } }, 20);\n`);
  return { exe: [process.execPath, script], termina: () => fs.writeFileSync(gata, '') };
}

async function pornit(t, loc, optiuni = {}) {
  const s = S.creeazaServer({ loc, port: 0, ...optiuni });
  const url = await s.porneste();
  t.after(() => s.opreste());
  return { s, url, baza: url.replace(/\/$/, '') };
}
async function cheiaDin(url) {
  const html = await (await fetch(url)).text();
  return /<meta name="founderos-cheie" content="([a-f0-9]{64})">/.exec(html)[1];
}

test('sănătatea spune `program` (semnul de la pornire) și `lucreaza`; cheia greșită are `camp: \'cheie\'`', async (t) => {
  const { loc } = organizatie();
  const f = await pornit(t, loc, { semn: () => H1 });
  const s = await (await fetch(`${f.baza}/server/sanatate`)).json();
  assert.deepStrictEqual([s.program, s.lucreaza], [H1, false]);
  const fara = await pornit(t, loc, { semn: () => null });
  assert.strictEqual((await (await fetch(`${fara.baza}/server/sanatate`)).json()).program, null);
  const r = await fetch(`${f.baza}/contract/instantaneu`, { headers: { 'x-cheie': 'a'.repeat(64) } });
  assert.strictEqual(r.status, 403);
  assert.deepStrictEqual((await r.json()).eroare, { cod: 'interzis', mesaj: 'Cheia paginii lipsește sau e greșită: reîncarcă pagina.', camp: 'cheie', actual: null });
  // celelalte refuzuri rămân fără câmp
  const gazda = await new Promise((rez) => { http.get(`${f.baza}/contract/instantaneu`, { headers: { Host: 'evil.example' } }, (res) => { let x = ''; res.on('data', (b) => { x += b; }); res.on('end', () => rez(JSON.parse(x))); }); });
  assert.strictEqual(gazda.eroare.camp, null);
});

test('S217. serverul învechit: `index.html` e pagina de așteptare (503, fără script, cu reîmprospătare), iar `laInvechit` se cheamă o singură dată', async (t) => {
  const { loc } = organizatie();
  let semn = H1;
  const chemari = [];
  const f = await pornit(t, loc, { semn: () => semn, laInvechit: () => chemari.push(Date.now()), ceasMs: 60 * 60 * 1000 });
  assert.strictEqual((await fetch(f.url)).status, 200, 'la zi: pagina obișnuită');
  assert.strictEqual(f.s.invechit, false);
  semn = H2;
  assert.strictEqual(f.s.invechit, true);
  const r = await fetch(f.url);
  assert.strictEqual(r.status, 503);
  assert.strictEqual(r.headers.get('content-security-policy'), S.POLITICA);
  assert.match(r.headers.get('content-type'), /^text\/html/);
  const html = await r.text();
  assert.match(html, /<meta http-equiv="refresh" content="2">/);
  assert.match(html, /Programul a fost adus la zi\. Aplicația repornește, durează câteva secunde\./);
  assert.doesNotMatch(html, /<script/i, 'fără script: CSP-ul îl oprește oricum');
  assert.doesNotMatch(html, /founderos-cheie/, 'fără cheie');
  assert.strictEqual((await fetch(`${f.baza}/index.html`)).status, 503);
  assert.strictEqual(chemari.length, 1, 'o singură dată');
  // restul fișierelor și sănătatea merg ca înainte; sănătatea spune semnul de la pornire
  assert.strictEqual((await fetch(`${f.baza}/logica.js`)).status, 200);
  assert.strictEqual((await (await fetch(`${f.baza}/server/sanatate`)).json()).program, H1);
  // semnul de acum necunoscut (Git în lucru): nu e învechit
  semn = null;
  assert.strictEqual(f.s.invechit, false);
  assert.strictEqual((await fetch(f.url)).status, 200);
});

test('S217. fără `laInvechit`, sau după ce repornirea n-a venit în 30 s, pagina obișnuită: fără cerc de reîncărcări', async (t) => {
  const { loc } = organizatie();
  let semn = H1;
  const f = await pornit(t, loc, { semn: () => semn, ceasMs: 60 * 60 * 1000 });
  semn = H2;
  assert.strictEqual((await fetch(f.url)).status, 200, 'fără cine să-l repornească, pagina rămâne');
  let chemat = 0;
  const semnG = { v: H1 };
  const g = await pornit(t, loc, { semn: () => semnG.v, laInvechit: () => { chemat += 1; }, ceasMs: 60 * 60 * 1000 });
  semnG.v = H3;
  assert.strictEqual((await fetch(g.url)).status, 503);
  const real = Date.now;
  try {
    Date.now = () => real() + 31000;
    assert.strictEqual((await fetch(g.url)).status, 200, 'după 30 s fără repornire');
  } finally { Date.now = real; }
  assert.strictEqual(chemat, 1);
});

test('S219. cu o sesiune pornită din pagină în lucru: pagina obișnuită și nicio chemare; după ea, repornirea', async (t) => {
  const { loc } = organizatie();
  let semn = H1;
  const chemari = [];
  const ag = agentLent();
  t.after(() => ag.termina());
  const f = await pornit(t, loc, { semn: () => semn, laInvechit: () => chemari.push(1), claudeExe: ag.exe, ceasMs: 40 });
  const cheie = await cheiaDin(f.url);
  const cere = async (cale, metoda = 'GET', corp) => (await fetch(`${f.baza}${cale}`, { method: metoda, headers: { 'x-cheie': cheie, 'Content-Type': 'application/json' }, body: corp === undefined ? undefined : JSON.stringify(corp) })).json();
  const task = (await cere('/contract/operatie/task.creeaza', 'POST', { titlu: 'Sună furnizorul', responsabil: 'om:liviu' })).element;
  const l = await cere('/server/sesiune', 'POST', { element: `task:${task.id}`, text: 'Scrie oferta.' });
  assert.strictEqual(l.stare, 'lucreaza');
  assert.strictEqual((await (await fetch(`${f.baza}/server/sanatate`)).json()).lucreaza, true);
  semn = H2;
  assert.strictEqual((await fetch(f.url)).status, 200, 'pagina obișnuită cât lucrează sesiunea');
  await asteapta(200);
  assert.strictEqual(chemari.length, 0, 'nici la pagină, nici la ceas');
  ag.termina();
  const pana = Date.now() + 5000;
  while ((await cere(`/server/sesiune/${l.id}`)).stare === 'lucreaza' && Date.now() < pana) await asteapta(30);
  assert.strictEqual((await (await fetch(`${f.baza}/server/sanatate`)).json()).lucreaza, false);
  await asteapta(200);
  assert.strictEqual(chemari.length, 1, 'la bătaia următoare a ceasului, o singură dată');
});

test('S216. ceasul: învechit, `laInvechit` vine singur, fără nicio cerere, o singură dată; `opreste()` oprește ceasul', async (t) => {
  const { loc } = organizatie();
  let semn = H1;
  let chemari = 0;
  const f = await pornit(t, loc, { semn: () => semn, laInvechit: () => { chemari += 1; }, ceasMs: 30 });
  await asteapta(120);
  assert.strictEqual(chemari, 0, 'la zi: nimic');
  semn = H2;
  await asteapta(200);
  assert.strictEqual(chemari, 1);
  await f.s.opreste();
  const g = S.creeazaServer({ loc, port: 0, semn: () => semn, laInvechit: () => { chemari += 1; }, ceasMs: 30 });
  semn = H1;
  await g.porneste();
  await g.opreste();
  semn = H2;
  await asteapta(150);
  assert.strictEqual(chemari, 1, 'oprit: ceasul nu mai bate');
});

// ---------- `asiguraInterfata`, la chatul nou ----------

test('S218. `asiguraInterfata`: repornește un server dinaintea schimbării sau cu alt program; nu unul la zi, în lucru, cerut fără repornire', async () => {
  const { loc } = organizatie();
  const port = 3236;
  const pornite = async () => [{ port, loc }];
  const caz = async ({ sanatate, semnDisc = () => H2, faraRepornire = false, deschisa = async () => true, reporneste = null }) => {
    const ordine = [];
    const r = await Itf.asiguraInterfata(loc, {
      pornite, faraRepornire, semnDisc,
      sanatate: async (p) => { ordine.push(`sanatate:${p}`); return sanatate; },
      deschisa: async (p) => { ordine.push(`deschisa:${p}`); return deschisa(p); },
      reporneste: reporneste || (async (p) => { ordine.push(`reporneste:${p}`); }),
    });
    return { r, ordine };
  };
  const url = `http://127.0.0.1:${port}/`;
  // la zi: rămâne
  assert.deepStrictEqual((await caz({ sanatate: { program: H2, lucreaza: false } })).r, { stare: 'mergea', port, url });
  // alt program: repornit; pagina citită înainte de repornire
  const alt = await caz({ sanatate: { program: H1, lucreaza: false } });
  assert.deepStrictEqual(alt.r, { stare: 'repornita', port, url, aveaPagina: true });
  assert.deepStrictEqual(alt.ordine, [`sanatate:${port}`, `deschisa:${port}`, `reporneste:${port}`]);
  // dinaintea schimbării (sănătatea fără `program`, fără `lucreaza`): repornit
  const vechi = await caz({ sanatate: { serviciu: S.SERVICIU, versiune: 1, pagina: null }, deschisa: async () => false });
  assert.deepStrictEqual(vechi.r, { stare: 'repornita', port, url, aveaPagina: false });
  // `program: null` trimis de server e „altul”
  assert.strictEqual((await caz({ sanatate: { program: null, lucreaza: false } })).r.stare, 'repornita');
  // o sesiune din pagină în lucru: rămâne
  const lucreaza = await caz({ sanatate: { program: H1, lucreaza: true } });
  assert.deepStrictEqual([lucreaza.r.stare, lucreaza.ordine.includes(`reporneste:${port}`)], ['mergea', false]);
  // cerut fără repornire (o sesiune pornită din pagină): nici nu întreabă
  const fara = await caz({ sanatate: { program: H1, lucreaza: false }, faraRepornire: true });
  assert.deepStrictEqual([fara.r, fara.ordine], [{ stare: 'mergea', port, url }, []]);
  // semnul de pe disc necunoscut: rămâne
  assert.strictEqual((await caz({ sanatate: { program: H1 }, semnDisc: () => null })).r.stare, 'mergea');
  // sănătatea nu se citește: rămâne
  assert.strictEqual((await caz({ sanatate: null })).r.stare, 'mergea');
  // repornirea cade: „mergea”, ca înainte, fără să arunce
  const cazut = await caz({ sanatate: { program: H1 }, reporneste: async () => { throw new Error('portul n-a rămas liber'); } });
  assert.deepStrictEqual(cazut.r, { stare: 'mergea', port, url });
  // și pe portul găsit ocupat de acest loc, cu starea în alt folder
  let repornit = 0;
  const ocupat = await Itf.asiguraInterfata(loc, { pornite: async () => [], porturi: [3237, 3237], liber: async () => false, verifica: async () => true,
    semnDisc: () => H2, sanatate: async () => ({ program: H1 }), deschisa: async () => false, reporneste: async () => { repornit += 1; } });
  assert.deepStrictEqual([ocupat.stare, ocupat.port, repornit], ['repornita', 3237, 1]);
});

// ---------- Hook-ul de pornire ----------

test('S218. hook-ul de pornire: „repornită acum, cu programul adus la zi”; fila deschisă înainte nu se dublează; din pagină, fără repornire', async () => {
  const optiuni = [];
  const asigura = (r) => async (loc, o) => { optiuni.push(o); return r; };
  const deschise = [];
  const cereri = [];
  const mut = { deschide: async (u) => { deschise.push(u); }, deschisa: async () => { throw new Error('nu se întreabă după repornire'); }, cerePanou: (l, x) => cereri.push(x.url) };
  const rep = (aveaPagina) => ({ stare: 'repornita', port: 3231, url: 'http://127.0.0.1:3231/', aveaPagina });
  assert.strictEqual(await interfataLaPornire('L', { session_id: 's1' }, { env: {}, ...mut, deschidere: 'claude', asigura: asigura(rep(true)) }),
    'founderOS: aplicația founderOS a acestui loc merge la http://127.0.0.1:3231/ (repornită acum, cu programul adus la zi); i-o dai omului când o cere.\n');
  assert.deepStrictEqual(cereri, ['http://127.0.0.1:3231/'], 'lângă chat: panoul, ca la „pornită”');
  await interfataLaPornire('L', {}, { env: {}, ...mut, deschidere: 'browser', asigura: asigura(rep(true)) });
  assert.deepStrictEqual(deschise, [], 'fila deschisă se reîncarcă singură: nu se deschide alta');
  await interfataLaPornire('L', {}, { env: {}, ...mut, deschidere: 'browser', asigura: asigura(rep(false)) });
  assert.deepStrictEqual(deschise, ['http://127.0.0.1:3231/']);
  assert.deepStrictEqual(optiuni.map((o) => o.faraRepornire), [false, false, false]);
  // o sesiune pornită din pagină nu-și repornește serverul care o ține
  await interfataLaPornire('L', {}, { env: { FOUNDEROS_SURSA: 'pagina' }, ...mut, deschidere: 'claude', asigura: asigura({ stare: 'mergea', port: 3231, url: 'http://127.0.0.1:3231/' }) });
  assert.strictEqual(optiuni[3].faraRepornire, true);
});

// ---------- `reporneste`, pe un server adevărat ----------

test('S216. `interfata.js reporneste`: oprește curat serverul portului și pornește desprins același loc pe același port, alt proces', async (t) => {
  const { loc } = organizatie();
  const port = await portLiberDeLaSistem();
  const stare = path.join(process.env.FOUNDEROS_STARE, `${port}.json`);
  t.after(async () => { try { await Itf.opreste({ port }, () => {}); } catch { /* deja oprit */ } });
  await Itf.pornesteDesprins({ loc, port }, { scrie: () => {} });
  const inainte = JSON.parse(fs.readFileSync(stare, 'utf8'));
  const scris = [];
  assert.strictEqual(await Itf.reporneste({ port }, (x) => scris.push(x)), 0);
  assert.match(scris.join(''), new RegExp(`Am repornit interfața lui nord: http://127\\.0\\.0\\.1:${port}/`));
  const dupa = JSON.parse(fs.readFileSync(stare, 'utf8'));
  assert.notStrictEqual(dupa.pid, inainte.pid, 'alt proces');
  assert.notStrictEqual(dupa.oprire, inainte.oprire, 'alt jeton');
  assert.strictEqual(fs.realpathSync(dupa.loc), fs.realpathSync(loc));
  assert.strictEqual(await S.verificaInstanta({ loc, port }), true);
  const s = await Itf.citesteSanatatea(port);
  assert.strictEqual(s.program, V.semn(), 'serverul nou poartă semnul programului de pe disc');
  // fără server pe port: spune de ce
  await Itf.opreste({ port }, () => {});
  await assert.rejects(Itf.reporneste({ port }, () => {}), /nu e niciun server de interfață pornit/);
});

test('serverul învechit își cere repornirea într-un proces desprins, fără variabilele sesiunii', () => {
  const apeluri = [];
  const fals = { on() {}, unref() { this.unrefuit = true; } };
  process.env.CLAUDE_PROBA_REPORNIRE = 'x';
  try { Itf.lanseazaRepornirea(3233, { lanseaza: (exe, args, opt) => { apeluri.push({ exe, args, opt }); return fals; } }); } finally { delete process.env.CLAUDE_PROBA_REPORNIRE; }
  assert.strictEqual(apeluri.length, 1);
  const { exe, args, opt } = apeluri[0];
  assert.strictEqual(exe, process.execPath);
  assert.deepStrictEqual(args, [path.join(PROGRAM, 'interfata.js'), 'reporneste', '--port', '3233']);
  assert.deepStrictEqual([opt.detached, opt.stdio, opt.windowsHide], [true, 'ignore', true]);
  assert.ok(!Object.keys(opt.env).some((k) => /^(CLAUDE|ANTHROPIC|NODE_TEST)/.test(k)));
  assert.strictEqual(opt.env.FOUNDEROS_STARE, process.env.FOUNDEROS_STARE);
  assert.strictEqual(fals.unrefuit, true);
});

// ---------- Pagina, la cheia veche ----------

test('S220. pagina, la cheia veche: se reîncarcă o dată dacă nu se pierde nimic; cu text netrimis sau asistent în lucru doar anunță; nu în cerc', () => {
  const cheie = { cod: 403, eroare: { cod: 'interzis', camp: 'cheie' }, dejaTratat: false, scrisNetrimis: false, lucreazaAgentul: false, reincarcataAcumMs: null };
  assert.strictEqual(L.dupaCheiaVeche(cheie), 'reincarca');
  assert.strictEqual(L.dupaCheiaVeche({ ...cheie, scrisNetrimis: true }), 'anunta');
  assert.strictEqual(L.dupaCheiaVeche({ ...cheie, lucreazaAgentul: true }), 'anunta');
  assert.strictEqual(L.dupaCheiaVeche({ ...cheie, reincarcataAcumMs: 10000 }), 'anunta', 'reîncărcată acum 10 s: nu din nou');
  assert.strictEqual(L.dupaCheiaVeche({ ...cheie, reincarcataAcumMs: 31000 }), 'reincarca');
  assert.strictEqual(L.dupaCheiaVeche({ ...cheie, dejaTratat: true }), null, 'o singură dată pe pagină');
  // altele: nimic
  assert.strictEqual(L.dupaCheiaVeche({ ...cheie, eroare: { cod: 'interzis', camp: null } }), null);
  assert.strictEqual(L.dupaCheiaVeche({ ...cheie, cod: 200, eroare: undefined }), null);
  assert.strictEqual(L.dupaCheiaVeche({ ...cheie, cod: 400, eroare: { cod: 'validare', camp: 'cheie' } }), null, 'un câmp „cheie” al unei operații nu e cheia paginii');
  assert.strictEqual(L.dupaCheiaVeche(null), null);
  // Zona de lucru are aceeași funcție (piesele comune)
  assert.strictEqual(require('../interfete/zona-de-lucru/pagina/logica.js').dupaCheiaVeche(cheie), 'reincarca');
});
