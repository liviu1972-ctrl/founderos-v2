'use strict';
// Interfețele (§13): serverul local al contractului, interfața de bază care vine cu programul și interfața ca pachet
// (făcută pornind de la alta, verificată, publicată, instalată într-o organizație, scoasă). Din v1, adaptate: paza
// serverului și pornirea repetată (`tests/punte-serviciu.test.js`), deschiderea browserului (`tests/punte-pornire.test.js`).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { EventEmitter } = require('events');
const { PassThrough } = require('stream');
const { execFileSync, spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com', FOUNDEROS_OM: 'liviu' });
process.env.FOUNDEROS_STARE = temp('fos-stare-interfata-');
const S = require('../nucleu/server-interfata');
const I = require('../nucleu/interfete');
const P = require('../nucleu/pachete');
const { comandaBrowser, deschideBrowser, porneste } = require('../interfata');

const locNou = (cale, nume, fel) => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), cale, '--nume', nume, '--fel', fel, '--om', 'liviu', '--nume-om', 'Liviu'], { stdio: 'pipe' });
function scrie(baza, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(baza, rel)), { recursive: true });
    fs.writeFileSync(path.join(baza, rel), text);
  }
}
function organizatie() {
  const r = temp('fos-interfata-');
  const loc = path.join(r, 'organizatii', 'nord');
  locNou(path.join(r, 'personal'), 'Liviu', 'personal');
  locNou(loc, 'Atelierul de probă', 'organizatie');
  return { radacina: r, loc };
}
async function pornit(t, loc, optiuni = {}) {
  const s = S.creeazaServer({ loc, port: 0, ...optiuni });
  const url = await s.porneste();
  t.after(() => s.opreste());
  const html = await (await fetch(url)).text();
  const cheie = /<meta name="founderos-cheie" content="([a-f0-9]{64})">/.exec(html)[1];
  const cere = async (cale, metoda = 'GET', corp, antete = {}) => {
    const r = await fetch(url.replace(/\/$/, '') + cale, { method: metoda, headers: { 'x-cheie': cheie, 'Content-Type': 'application/json', ...antete }, body: corp === undefined ? undefined : JSON.stringify(corp) });
    return { cod: r.status, json: await r.json(), antete: r.headers };
  };
  return { s, url, html, cheie, cere };
}
const brut = (url, antete) => new Promise((rezolva, respinge) => { http.get(url, { headers: antete }, (res) => { res.resume(); res.once('end', () => rezolva(res.statusCode)); }).once('error', respinge); });

// ---------- Serverul ----------

test('serverul: pagina interfeței de bază, cu cheia ca meta și CSP doar „self”; instantaneul și operațiile cer cheia', async (t) => {
  const { loc } = organizatie();
  const f = await pornit(t, loc);
  assert.match(f.html, /<script src="logica\.js"><\/script>/);
  const pagina = await fetch(f.url);
  assert.strictEqual(pagina.headers.get('content-security-policy'), S.POLITICA);
  assert.match(S.POLITICA, /connect-src 'self'/);
  assert.match(S.POLITICA, /script-src 'self';/, 'fără script în linie');
  assert.strictEqual(pagina.headers.get('x-frame-options'), 'DENY');
  assert.strictEqual(pagina.headers.get('cache-control'), 'no-store');
  const i = await f.cere('/contract/instantaneu');
  assert.strictEqual(i.cod, 200);
  assert.strictEqual(i.json.contract, '1.28');
  // 1.4 (17 nov.): și agentul personal al omului, din locul lui personal; 1.24: toți agenții personali, asistentul întâi
  const asistentul = { rol: 'personal-asistent', personaj: 'Asistentul', functie: 'Asistent personal', imagine: null };
  assert.deepStrictEqual(i.json.om, { id: 'liviu', nume: 'Liviu', primaPagina: 'cerere', vedereProces: 'lista', agentPersonal: asistentul, agentiPersonali: [asistentul], aplicatie: 'founderos' });
  assert.ok((await f.cere('/contract/operatii')).json.some((o) => o.nume === 'task.creeaza'));
  assert.strictEqual((await fetch(f.url + 'contract/instantaneu')).status, 403, 'fără cheie');
  assert.strictEqual((await fetch(f.url + 'contract/instantaneu', { headers: { 'x-cheie': 'a'.repeat(64) } })).status, 403, 'cheie greșită');
  assert.strictEqual((await fetch(f.url + 'logica.js')).status, 200);
  for (const rau of ['/../loc.yaml', '/%2e%2e/loc.yaml', '/..%5cloc.yaml', '/pachet.yaml', '/nu-exista.js']) assert.strictEqual((await fetch(f.url.replace(/\/$/, '') + rau)).status, 404, rau);
});

test('poza asistentului (22 nov.): `GET /server/poza/<rol>` dă imaginea cu tipul ei, fără cheie doar din pagina serverului; 404 fără poză sau cu id rău', async (t) => {
  const { loc } = organizatie();
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  scrie(loc, { 'roluri/vanzari/poza.png': PNG, 'roluri/ssm/poza.jpeg': PNG, 'roluri/calitate/poza.webp': PNG, 'roluri/fara/fisa.md': '---\nid: fara\n---\n' });
  const f = await pornit(t, loc);
  const adresa = (rol) => `${f.url.replace(/\/$/, '')}/server/poza/${rol}`;
  const dinPagina = { 'Sec-Fetch-Site': 'same-origin' };
  const r = await fetch(adresa('vanzari'), { headers: dinPagina });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers.get('content-type'), 'image/png');
  assert.strictEqual(r.headers.get('x-content-type-options'), 'nosniff');
  assert.strictEqual(r.headers.get('cross-origin-resource-policy'), 'same-origin');
  assert.match(r.headers.get('cache-control'), /max-age=\d+/);
  assert.ok(Buffer.from(await r.arrayBuffer()).equals(PNG));
  assert.strictEqual((await fetch(adresa('ssm'), { headers: dinPagina })).headers.get('content-type'), 'image/jpeg');
  assert.strictEqual((await fetch(adresa('calitate'), { headers: dinPagina })).headers.get('content-type'), 'image/webp');
  // cu cheia merge și fără antetul browserului; fără niciuna, sau de pe alt port („same-site”) ori alt site, nu
  assert.strictEqual((await fetch(adresa('vanzari'), { headers: { 'x-cheie': f.cheie } })).status, 200);
  assert.strictEqual((await fetch(adresa('vanzari'))).status, 403, 'fără cheie și fără pagină');
  assert.strictEqual((await fetch(adresa('vanzari'), { headers: { 'Sec-Fetch-Site': 'same-site' } })).status, 403, 'alt port');
  assert.strictEqual((await fetch(adresa('vanzari'), { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403, 'alt site');
  assert.strictEqual((await fetch(adresa('vanzari'), { method: 'POST', headers: dinPagina })).status, 405);
  // fără poză, rol care nu există, id rău
  for (const rau of ['fara', 'nu-exista', '..%2F..%2Floc.yaml', '..%5Cloc.yaml', 'Vanzari', '']) assert.strictEqual((await fetch(adresa(rau), { headers: dinPagina })).status, 404, rau);
});

test('serverul, din v1: refuză gazde, origini și cereri din alt site', async (t) => {
  const { loc } = organizatie();
  const f = await pornit(t, loc);
  assert.strictEqual(await brut(f.url, { Host: 'evil.example' }), 403);
  assert.strictEqual((await f.cere('/contract/instantaneu', 'GET', undefined, { Origin: 'https://evil.example' })).cod, 403);
  assert.strictEqual((await f.cere('/contract/instantaneu', 'GET', undefined, { 'Sec-Fetch-Site': 'cross-site' })).cod, 403);
  assert.strictEqual((await f.cere('/contract/instantaneu', 'GET', undefined, { Origin: f.url.replace(/\/$/, '') })).cod, 200);
});

test('operațiile: scrie mereu omul de la calculator; „de” trimis de pagină se refuză; erorile au codul contractului', async (t) => {
  const { loc } = organizatie();
  const f = await pornit(t, loc);
  const creat = await f.cere('/contract/operatie/task.creeaza', 'POST', { titlu: 'Sună furnizorul', responsabil: 'om:liviu' });
  assert.strictEqual(creat.cod, 200);
  const t1 = creat.json.element;
  assert.strictEqual(t1.campuri.creataDe, 'om:liviu');
  assert.strictEqual(t1.campuri.istoric[0].client, 'interfata:baza');
  for (const k of ['de', 'sesiune', 'rol', 'client']) {
    const r = await f.cere('/contract/operatie/task.creeaza', 'POST', { titlu: 'x', responsabil: 'om:liviu', [k]: 'om:altcineva' });
    assert.deepStrictEqual([r.cod, r.json.eroare.cod, r.json.eroare.camp], [400, 'validare', k]);
  }
  assert.strictEqual((await f.cere('/contract/operatie/proces.modifica', 'POST', { id: 'x' })).json.eroare.cod, 'interzis');
  assert.strictEqual((await f.cere('/contract/operatie/proces.modifica', 'POST', { id: 'x' })).cod, 403);
  assert.strictEqual((await f.cere('/contract/operatie/task.modifica', 'POST', { id: 't-20260101-aaaaaaaa', versiune: 1, titlu: 'x' })).cod, 404);
  // conflictul: altcineva a schimbat taskul între timp (din chat); răspunsul are elementul de acum
  execFileSync('node', [path.join(PROGRAM, 'contract.js'), 'operatie', 'task.modifica', JSON.stringify({ id: t1.id, versiune: t1.versiune, titlu: 'Sună furnizorul de făină' }), '--loc', loc], { stdio: 'pipe' });
  const c = await f.cere('/contract/operatie/task.modifica', 'POST', { id: t1.id, versiune: t1.versiune, termen: '2026-11-20' });
  assert.deepStrictEqual([c.cod, c.json.eroare.cod, c.json.eroare.actual.titlu, c.json.eroare.actual.versiune], [409, 'conflict', 'Sună furnizorul de făină', t1.versiune + 1]);
  const peste = await f.cere('/contract/operatie/task.modifica', 'POST', { id: t1.id, versiune: c.json.eroare.actual.versiune, termen: '2026-11-20' });
  assert.strictEqual(peste.json.element.campuri.termen, '2026-11-20');
  const inchis = await f.cere('/contract/operatie/task.incheie', 'POST', { id: t1.id, versiune: peste.json.element.versiune, rezultat: 'reusita' });
  assert.strictEqual(inchis.json.element.stare, 'incheiata');
  assert.strictEqual((await f.cere('/contract/operatie/task.creeaza', 'POST', 'nu e obiect')).cod, 400);
});

test('omul de la calculator: cel din membri.yaml, cu numele lui; serverul îl spune la „despre”', async (t) => {
  const { loc } = organizatie();
  const f = await pornit(t, loc);
  const d = await f.cere('/server/despre');
  const asistentul = { rol: 'personal-asistent', personaj: 'Asistentul', functie: 'Asistent personal', imagine: null };
  assert.deepStrictEqual(d.json.om, { id: 'liviu', nume: 'Liviu', primaPagina: 'cerere', vedereProces: 'lista', agentPersonal: asistentul, agentiPersonali: [asistentul], aplicatie: 'founderos' });
  assert.deepStrictEqual(d.json.interfata, { id: 'baza', nume: 'founderOS', versiune: I.citeste(I.DIR_BAZA).versiune, dinProgram: true });
  assert.strictEqual(d.json.comandaChat, `cd "${fs.realpathSync(loc)}"; claude`);
  const V = require('../nucleu/versiune');
  assert.deepStrictEqual(d.json.program, { ...V.versiune(), ...V.noutati(undefined, 0), pas: V.pasulDeAcum(undefined, 0) }, 'versiunea programului (26 nov.), cu noutățile necitite (7 dec.) și pasul mare (12 dec.)');
  // S200 (12 dec.): instalat direct pe 2.1 (versiunea citită 0), omul vede pasul liniștit, fără „Versiune nouă”
  assert.strictEqual(d.json.program.pas.id, V.versiune().baza);
  assert.strictEqual(d.json.program.pas.nou, false);
  assert.deepStrictEqual(d.json.versiuni, { contractZi: V.ziua(undefined, 'contract/founderos.d.ts'), ecranZi: { aplicatie: V.ziua(undefined, 'interfete/baza/pachet.yaml'), zona: null } });
  // 7 dec. (§22): jurnalul versiunilor și contractul pe scurt, la cerere; după versiunea citită, fără noutăți
  const v = (await f.cere('/server/versiuni')).json;
  assert.strictEqual(v.program.versiune, V.versiune().versiune);
  assert.strictEqual(v.jurnal[0].versiune, V.versiune().versiune);
  assert.strictEqual(v.vazuta, 0);
  assert.strictEqual(v.contract.versiune, require('../nucleu/contract').VERSIUNE);
  assert.ok(v.contract.grupe.length === 3 && v.contract.intro);
  // 12 dec. (§22, „Pașii mari”): pașii, cu ce cere pagina fiecăruia; fiecare versiune din jurnal cu pasul ei
  assert.deepStrictEqual(v.pasi, V.pasi());
  assert.deepStrictEqual(v.pasi.map((p) => p.id).slice(-2), ['2.1', '2.0']);
  assert.deepStrictEqual(v.pas, V.pasulDeAcum(undefined, 0));
  assert.ok(v.jurnal.every((x) => x.versiune.startsWith(`${x.pas}.`)));
  // S200: cine a citit jurnalul înainte de commitul care a adus pasul îl vede „nou”, până citește din nou
  const sub = V.pasi()[0].anuntatLa - 1;
  await f.cere('/server/setari', 'POST', { versiune_vazuta: sub });
  assert.strictEqual((await f.cere('/server/despre')).json.program.pas.nou, true);
  assert.strictEqual((await f.cere('/server/versiuni')).json.pas.nou, true);
  await f.cere('/server/setari', 'POST', { versiune_vazuta: V.versiune().numar });
  assert.strictEqual((await f.cere('/server/despre')).json.program.noutati, 0);
  assert.strictEqual((await f.cere('/server/versiuni')).json.vazuta, V.versiune().numar);
});

test('1.9: panoul de onboarding, la /server/profil: în locul personal, cu forma contractului; cere cheia; în organizație nu există', async (t) => {
  const { radacina, loc } = organizatie();
  const personal = path.join(radacina, 'personal');
  fs.appendFileSync(path.join(personal, 'cunoastere', 'profil', 'profil.md'), '\n## Organizațiile și proiectele\n- Atelier Nord · organizație · o conduci (dedus; sursa: semnătura emailurilor)\n');
  const f = await pornit(t, personal);
  const p = await f.cere('/server/profil');
  assert.strictEqual(p.cod, 200);
  assert.deepStrictEqual(require('../contract/verifica').verificaPanou(p.json), []);
  assert.deepStrictEqual([p.json.contract, p.json.asistent.personaj, p.json.cine.organizatii[0].nume, p.json.cine.organizatii[0].stare], ['1.28','Asistentul', 'Atelier Nord', 'dedus']);
  assert.strictEqual((await fetch(f.url + 'server/profil')).status, 403, 'fără cheie');
  const o = await pornit(t, loc);
  const r = await o.cere('/server/profil');
  assert.deepStrictEqual([r.cod, r.json.eroare.cod], [404, 'inexistent']);
});

test('cererea sesiunii rolului se verifică: elementul, rolul și textul; un element care nu e în loc e „inexistent”', async (t) => {
  const { loc } = organizatie();
  const f = await pornit(t, loc);
  assert.strictEqual((await f.cere('/server/sesiune', 'POST', { element: 'nimic' })).json.eroare.camp, 'element');
  assert.strictEqual((await f.cere('/server/sesiune', 'POST', { element: 'task:x', rol: 'Rol Mare' })).json.eroare.camp, 'rol');
  assert.strictEqual((await f.cere('/server/sesiune', 'POST', { element: 'task:x', text: 'a'.repeat(8001) })).json.eroare.camp, 'text');
  const r = await f.cere('/server/sesiune', 'POST', { element: 'task:t-20261112-abcd2345', text: 'Scrie oferta.' });
  assert.deepStrictEqual([r.cod, r.json.eroare.cod], [404, 'inexistent']);
  assert.strictEqual((await f.cere('/server/sesiune/abcdef123456')).cod, 404);
});

test('pornirea repetată, din v1: același loc pe port e recunoscut fără căi; alt loc sau alt serviciu nu', async (t) => {
  const { loc } = organizatie();
  const f = await pornit(t, loc);
  const port = Number(new URL(f.url).port);
  const s = await (await fetch(f.url + 'server/sanatate')).json();
  assert.deepStrictEqual(Object.keys(s).sort(), ['contract', 'loc', 'lucreaza', 'pagina', 'program', 'serviciu', 'versiune']);
  assert.strictEqual(s.pagina, null, 'nicio pagină n-a cerut încă nimic cu cheia');
  assert.ok(!JSON.stringify(s).includes(path.basename(loc)), 'fără cale');
  assert.strictEqual(await S.verificaInstanta({ loc, port }), true);
  const deschise = [];
  const r = await porneste({ loc, port, deschide: true }, { deschide: (u) => deschise.push(u), scrie: () => {} });
  assert.deepStrictEqual([r.existent, deschise], [true, [`http://127.0.0.1:${port}/`]]);
  const alt = organizatie();
  await assert.rejects(porneste({ loc: alt.loc, port }, { deschide: () => {}, scrie: () => {} }), /ocupat de alt serviciu sau de interfața altui loc/);
  const strain = http.createServer((q, res) => { res.end(JSON.stringify({ serviciu: 'altul', loc: S.amprenta(loc) })); });
  await new Promise((rez) => strain.listen(0, '127.0.0.1', rez));
  t.after(() => new Promise((rez) => strain.close(rez)));
  assert.strictEqual(await S.verificaInstanta({ loc, port: strain.address().port }), false);
});

// Proba 49a: pornit în fundalul sesiunii asistentului, serverul murea odată cu ea. `--desprins` îl
// pornește în procesul lui: comanda spune adresa și se încheie, serverul rămâne; a doua oară spune că merge deja.
test('pornirea desprinsă: comanda se încheie, serverul rămâne, a doua oară „merge deja”, apoi se oprește curat', async (t) => {
  const { pornesteDesprins, opreste } = require('../interfata');
  const { loc } = organizatie();
  const proba = http.createServer();
  await new Promise((rez) => proba.listen(0, '127.0.0.1', rez));
  const port = proba.address().port;
  await new Promise((rez) => proba.close(rez));
  t.after(async () => { try { await opreste({ port }, () => {}); } catch { /* deja oprit */ } });
  const scris = [];
  const r = await pornesteDesprins({ loc, port }, { scrie: (x) => scris.push(x) });
  assert.deepStrictEqual([r.existent, r.url], [false, `http://127.0.0.1:${port}/`]);
  assert.match(scris.join(''), /Rămâne pornită și după ce se închide această fereastră sau sesiune/);
  assert.strictEqual(await S.verificaInstanta({ loc, port }), true);
  const iar = await pornesteDesprins({ loc, port }, { scrie: (x) => scris.push(x) });
  assert.strictEqual(iar.existent, true);
  assert.match(scris.join(''), /merge deja/);
  assert.strictEqual(await opreste({ port }, () => {}), 0);
  assert.strictEqual(await S.verificaInstanta({ loc, port }), false);
});

// ---------- Aplicația la începutul sesiunii (Liviu, 22 nov.) ----------
// Pornirea e injectată: niciun test nu lasă în urmă un server desprins.

function lansatorServer(dupa = () => {}) {
  const apeluri = [];
  const lanseaza = (exe, args, opt) => { apeluri.push({ exe, args, opt }); dupa(); const c = new EventEmitter(); c.unref = () => { c.unrefuit = true; }; return c; };
  return { apeluri, lanseaza };
}

test('aplicația la sesiune: un server viu al acestui loc, pe orice port, rămâne; nu se pornește nimic', async (t) => {
  const { asiguraInterfata } = require('../interfata');
  const { loc } = organizatie();
  const s = S.creeazaServer({ loc, port: 0 });
  await s.porneste();
  t.after(() => s.opreste());
  fs.mkdirSync(process.env.FOUNDEROS_STARE, { recursive: true });
  const stare = path.join(process.env.FOUNDEROS_STARE, `${s.port}.json`);
  fs.writeFileSync(stare, JSON.stringify({ pid: process.pid, port: s.port, loc }));
  t.after(() => fs.rmSync(stare, { force: true }));
  const L = lansatorServer();
  const r = await asiguraInterfata(loc, { lanseaza: L.lanseaza });
  assert.deepStrictEqual(r, { stare: 'mergea', port: s.port, url: `http://127.0.0.1:${s.port}/` });
  assert.strictEqual(L.apeluri.length, 0);
  // și când portul e ocupat de acest loc, dar starea lui e în alt folder
  const ocupat = await asiguraInterfata(loc, { lanseaza: L.lanseaza, pornite: async () => [], porturi: [s.port, s.port], liber: async () => false });
  assert.deepStrictEqual([ocupat.stare, ocupat.port, L.apeluri.length], ['mergea', s.port, 0]);
});

test('aplicația la sesiune: 3230 ținut de alt loc, deci 3231; pornită desprins, fără browser, fără variabilele sesiunii', async () => {
  const { asiguraInterfata } = require('../interfata');
  const { loc, radacina } = organizatie();
  let pornit = false;
  const L = lansatorServer(() => { pornit = true; });
  const intrebate = [];
  process.env.CLAUDE_PROJECT_DIR_PROBA = 'x';
  try {
    const r = await asiguraInterfata(loc, {
      lanseaza: L.lanseaza, pasMs: 5,
      pornite: async () => [{ port: 3230, loc: path.join(radacina, 'personal') }],
      liber: async (p) => { intrebate.push(p); return true; },
      verifica: async ({ port }) => pornit && port === 3231,
    });
    assert.deepStrictEqual(r, { stare: 'pornita', port: 3231, url: 'http://127.0.0.1:3231/', raspunde: true });
  } finally { delete process.env.CLAUDE_PROJECT_DIR_PROBA; }
  assert.deepStrictEqual(intrebate, [3231], 'portul altui loc nu se încearcă');
  assert.strictEqual(L.apeluri.length, 1);
  const { exe, args, opt } = L.apeluri[0];
  assert.strictEqual(exe, process.execPath);
  assert.deepStrictEqual(args.slice(1), ['porneste', '--loc', fs.realpathSync(loc), '--port', '3231']);
  assert.ok(!args.includes('--deschide'), 'fără browser');
  assert.deepStrictEqual([opt.detached, opt.stdio, opt.windowsHide], [true, 'ignore', true]);
  assert.ok(!Object.keys(opt.env).some((k) => /^(CLAUDE|ANTHROPIC)/.test(k)), 'serverul nu ia variabilele sesiunii');
  assert.strictEqual(opt.env.FOUNDEROS_STARE, process.env.FOUNDEROS_STARE, 'dar ia folderul de stare');
});

test('aplicația la sesiune: n-a răspuns în timpul dat, adresa se dă oricum; niciun port liber, nu pornește; o eroare se întoarce, nu se aruncă', async () => {
  const { asiguraInterfata } = require('../interfata');
  const { loc } = organizatie();
  const L = lansatorServer();
  const incet = await asiguraInterfata(loc, { lanseaza: L.lanseaza, asteaptaMs: 30, pasMs: 5, pornite: async () => [], liber: async () => true, verifica: async () => false });
  assert.deepStrictEqual(incet, { stare: 'pornita', port: 3230, url: 'http://127.0.0.1:3230/', raspunde: false });
  const plin = await asiguraInterfata(loc, { lanseaza: L.lanseaza, pornite: async () => [], liber: async () => false, verifica: async () => false });
  assert.strictEqual(plin.stare, 'fara-port');
  assert.match(plin.motiv, /3230–3239/);
  assert.strictEqual(L.apeluri.length, 1, 'fără port, nu se lansează nimic');
  const cazut = await asiguraInterfata(loc, { pornite: async () => { throw new Error('starea nu se citește'); } });
  assert.deepStrictEqual(cazut, { stare: 'eroare', motiv: 'starea nu se citește' });
  const nelansat = await asiguraInterfata(loc, { lanseaza: () => { throw new Error('spawn EPERM'); }, pornite: async () => [], liber: async () => true });
  assert.strictEqual(nelansat.stare, 'eroare');
  assert.strictEqual((await asiguraInterfata(path.join(loc, 'nu-exista'))).stare, 'eroare');
});

test('aplicația la sesiune: un loc a cărui interfață nu se poate servi nu pornește nimic și spune de ce', async () => {
  const { asiguraInterfata } = require('../interfata');
  const { loc } = organizatie();
  fs.appendFileSync(path.join(loc, 'loc.yaml'), 'interfata: lipsa\n');
  const L = lansatorServer();
  const r = await asiguraInterfata(loc, { lanseaza: L.lanseaza, pornite: async () => [], liber: async () => true });
  assert.strictEqual(r.stare, 'fara-interfata');
  assert.match(r.motiv, /„lipsa”, dar ea nu e instalată/);
  assert.strictEqual(L.apeluri.length, 0);
});

test('hook-ul de pornire: rândul cu adresa în context; nu pornește pe ceas, la dontAsk, la discuția de la distanță, în teste; o eroare e înghițită', async () => {
  const { interfataLaPornire } = require('../adaptoare/claude/hook');
  const chemari = [];
  const asigura = (r) => async (loc) => { chemari.push(loc); return r; };
  // browserul, injectat: testele nu deschid nimic
  const deschise = [];
  // la „browser” (alegerea omului; din 7 dec. nu mai e cea implicită), ca înainte
  const mut = { deschide: async (u) => { deschise.push(u); }, deschisa: async () => false, deschidere: 'browser' };
  assert.strictEqual(await interfataLaPornire('L', {}, { env: {}, ...mut, asigura: asigura({ stare: 'pornita', port: 3231, url: 'http://127.0.0.1:3231/', raspunde: false }) }),
    'founderOS: aplicația founderOS a acestui loc merge la http://127.0.0.1:3231/ (pornită acum); i-o dai omului când o cere.\n');
  assert.match(await interfataLaPornire('L', {}, { env: {}, ...mut, asigura: asigura({ stare: 'mergea', port: 3230, url: 'http://127.0.0.1:3230/' }) }), /merge la http:\/\/127\.0\.0\.1:3230\/ \(mergea deja\)/);
  assert.match(await interfataLaPornire('L', {}, { env: {}, ...mut, asigura: asigura({ stare: 'fara-port', motiv: 'porturile 3230–3239 sunt ocupate' }) }), /n-a pornit \(porturile 3230–3239 sunt ocupate\)/);
  assert.strictEqual(await interfataLaPornire('L', {}, { env: {}, ...mut, asigura: asigura({ stare: 'eroare', motiv: 'x' }) }), '');
  assert.strictEqual(chemari.length, 4);
  // browserul (23 nov.): la pornire și când omul n-are fila deschisă; nu când o are; nu când aplicația n-a pornit
  assert.deepStrictEqual(deschise, ['http://127.0.0.1:3231/', 'http://127.0.0.1:3230/']);
  await interfataLaPornire('L', {}, { env: {}, ...mut, deschisa: async () => true, asigura: asigura({ stare: 'mergea', port: 3230, url: 'http://127.0.0.1:3230/' }) });
  assert.strictEqual(deschise.length, 2, 'cu fila deschisă, nu se mai deschide una');
  assert.match(await interfataLaPornire('L', {}, { env: {}, ...mut, deschide: () => { throw new Error('fără browser'); }, asigura: asigura({ stare: 'pornita', port: 3231, url: 'http://127.0.0.1:3231/' }) }), /pornită acum/);
  chemari.length = 4;
  const pornit = asigura({ stare: 'pornita', url: 'u' });
  for (const [intrare, env] of [[{}, { FOUNDEROS_CEAS: '1' }], [{ permission_mode: 'dontAsk' }, {}], [{}, { FOUNDEROS_SALVARE: 'apelant' }], [{}, { FOUNDEROS_FARA_INTERFATA: '1' }], [{}, { NODE_TEST_CONTEXT: 'child-v8' }]]) {
    assert.strictEqual(await interfataLaPornire('L', intrare, { env, asigura: pornit }), '', JSON.stringify([intrare, env]));
  }
  assert.strictEqual(chemari.length, 4, 'fără om de față, nu se cheamă deloc');
  assert.strictEqual(await interfataLaPornire('L', {}, { env: {}, ...mut, asigura: async () => { throw new Error('cade'); } }), '');
});

test('eroarea browserului, din v1: serverul nou se oprește și portul rămâne liber', async () => {
  const { loc } = organizatie();
  const proba = http.createServer();
  await new Promise((rez) => proba.listen(0, '127.0.0.1', rez));
  const port = proba.address().port;
  await new Promise((rez) => proba.close(rez));
  const scris = [];
  await assert.rejects(porneste({ loc, port, deschide: true }, { deschide: async () => { throw new Error('Browserul nu s-a putut deschide automat.'); }, scrie: (x) => scris.push(x) }), /Browserul nu s-a putut/);
  assert.strictEqual(await S.verificaInstanta({ loc, port }), false);
  const din = http.createServer();
  await new Promise((rez, resp) => { din.once('error', resp); din.listen(port, '127.0.0.1', rez); });
  await new Promise((rez) => din.close(rez));
  assert.ok(!fs.existsSync(path.join(process.env.FOUNDEROS_STARE, `${port}.json`)), 'starea serverului oprit a plecat');
});

// ---------- Browserul, din v1 (tests/punte-pornire.test.js) ----------

function lansator(cod) {
  const copil = new EventEmitter();
  copil.stderr = new PassThrough();
  copil.kill = () => {};
  const apeluri = [];
  return { copil, apeluri, lanseaza: (...a) => { apeluri.push(a); queueMicrotask(() => { copil.stderr.end('Eroare care conține http://127.0.0.1:3230/'); if (cod !== undefined) copil.emit('close', cod); }); return copil; } };
}

test('browserul: lansatorul e așteptat, nu detașat; eroarea lui nu spune adresa', async () => {
  const bun = lansator(0);
  await deschideBrowser('http://127.0.0.1:3230/', bun);
  assert.notStrictEqual(bun.apeluri[0][2].detached, true);
  assert.deepStrictEqual(bun.apeluri[0][2].stdio, ['ignore', 'ignore', 'pipe']);
  await assert.rejects(deschideBrowser('http://127.0.0.1:3230/', lansator(1)), (e) => /Browserul.*cod 1/.test(e.message) && !e.message.includes('127.0.0.1'));
});

test('browserul: un lansator absent sau blocat dă eroare și se închide', async () => {
  await assert.rejects(deschideBrowser('http://127.0.0.1:3230/', { lanseaza: () => { throw new Error('Secret în eroarea sistemului'); } }), /Browserul nu s-a putut/);
  const blocat = lansator();
  let oprit = false;
  blocat.copil.kill = () => { oprit = true; };
  await assert.rejects(deschideBrowser('http://127.0.0.1:3230/', { ...blocat, timeoutMs: 10 }), /timp depășit/);
  assert.strictEqual(oprit, true);
});

test('browserul pe Windows: Start-Process primește adresa întreagă, cu caractere speciale', { skip: process.platform !== 'win32' }, () => {
  const url = "http://127.0.0.1:3230/#x=1&y=$value'a;b";
  const capcana = 'function Start-Process { param([string]$FilePath) [Console]::Write($FilePath) }; ';
  const c = comandaBrowser(url, 'win32');
  const script = Buffer.from(c.args.at(-1), 'base64').toString('utf16le');
  const r = spawnSync(c.comanda, [...c.args.slice(0, -1), Buffer.from(capcana + script, 'utf16le').toString('base64')], { encoding: 'utf8', windowsHide: true, timeout: 15000 });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout, url);
});

// ---------- Interfața ca pachet ----------

function locPachete() {
  const loc = temp('fos-pachete-interfete-');
  scrie(loc, {
    'loc.yaml': 'id: pachete\nnume: "Pachetele"\nfel: organizatie\n',
    'reteta/conventii.yaml': 'reteta: 2\nloc_gol: "[de completat"\nsectiuni:\n  fisa.md: [Ce face, Ce nu face, Limitele cunoscute]\n',
    'reteta/schelet/interfata/pachet.yaml': 'id: {{id}}\nnume: "{{nume}}"\ndescriere: "[de completat: ce arată interfața și pentru cine]"\nversiune: 0.1.0\nfel: interfata\ncontract: "{{contract}}"\nreteta: {{reteta}}\n',
    'reteta/schelet/interfata/fisa.md': '# {{nume}}\n\nPornită de la „{{deLa}}” {{versiuneDeLa}}.\n\n## Ce face\n\n[de completat: ce arată]\n\n## Ce nu face\n\nNu ține date.\n\n## Limitele cunoscute\n\n[de completat]\n',
    'reteta/schelet/interfata/istoric.md': '# Istoricul\n\n## 0.1.0, prima formă\n',
  });
  execFileSync('git', ['-C', loc, 'init', '-q', '-b', 'main']);
  return loc;
}

test('interfața de bază vine cu programul și trece verificarea', () => {
  assert.deepStrictEqual(P.verifica(I.DIR_BAZA), []);
  assert.strictEqual(P.felul(I.DIR_BAZA), 'interfata');
});

test('o interfață nouă, pornind de la cea de bază: scheletul locului, pagina și testele ei; verifica spune locurile goale', () => {
  const loc = locPachete();
  const r = P.nou(loc, 'tabla', { fel: 'interfata', nume: 'Tabla', deLa: 'baza' });
  assert.ok(r.fisiere.includes('pagina/index.html') && r.fisiere.includes('teste/logica.test.js') && r.fisiere.includes('fisa.md'));
  assert.match(fs.readFileSync(path.join(r.dir, 'fisa.md'), 'utf8'), /Pornită de la „baza” \d+\.\d+\.\d+/);
  assert.match(fs.readFileSync(path.join(r.dir, 'pachet.yaml'), 'utf8'), /contract: "1\.28"/);
  const pb = P.verifica(r.dir);
  assert.ok(pb.some((x) => /^pachet\.yaml: \[de completat/.test(x)) && pb.some((x) => /^fisa\.md: \[de completat/.test(x)), pb.join('\n'));
  assert.throws(() => P.nou(loc, 'alta', { fel: 'interfata', deLa: 'nu-exista' }), /nu e în/);
  assert.throws(() => P.nou(loc, 'tabla', { fel: 'interfata' }), /există deja/);
});

test('verifica: doar serverul contractului, fără rețea, fără date ținute, fără fișiere scrise, nimic de instalat la client, cu teste care trec', () => {
  const loc = locPachete();
  const { dir } = P.nou(loc, 'rea', { fel: 'interfata', nume: 'Rea' });
  const pune = (rel, text) => scrie(dir, { [rel]: text });
  pune('pachet.yaml', fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8').replace(/\[de completat[^\]]*\]/, 'Probă.'));
  pune('fisa.md', fs.readFileSync(path.join(dir, 'fisa.md'), 'utf8').replace(/\[de completat[^\]]*\]/g, 'x'));
  assert.deepStrictEqual(P.verifica(dir), [], 'copia interfeței de bază trece');
  const rele = {
    'pagina/a.js': ["fetch('https://exemplu.ro/api')", 'nu iese în rețea'],
    'pagina/b.html': ['<script src="//cdn.exemplu.ro/x.js"></script>', 'fără protocol'],
    'pagina/c.js': ["localStorage.setItem('x', 1)", 'ține date în browser'],
    'pagina/d.js': ['window.showSaveFilePicker()', 'scrie fișiere'],
    'pagina/e.js': ["const fs = require('fs')", 'cod Node'],
    'pagina/f.js': ["fetch('/api/altceva')", 'altceva decât serverul contractului'],
    'pagina/g.js': ["new WebSocket('/x')", 'legătură'],
    'pagina/h.exe': ['MZ', 'nu e un fișier de pagină'],
    'package.json': ['{}', 'nimic de instalat la client'],
    'pagina/node_modules/x/index.js': ['module.exports = 1;', 'nimic de instalat la client'],
    'server.js': ["'use strict';", 'cod în afara paginii'],
  };
  for (const [rel, [text]] of Object.entries(rele)) pune(rel, text);
  const pb = P.verifica(dir, { instalare: false });
  for (const [rel, [, ce]] of Object.entries(rele)) assert.ok(pb.some((x) => x.startsWith(`${rel}: `) && x.includes(ce)), `${rel}: ${ce}\n${pb.join('\n')}`);
  assert.ok(!pb.some((x) => x.startsWith('pagina/logica.js') || x.startsWith('pagina/app.js')), 'pagina de bază nu e prinsă');
  for (const rel of Object.keys(rele)) fs.rmSync(path.join(dir, rel));
  pune('teste/logica.test.js', "require('node:test')('cade', () => { throw new Error('cade'); });\n");
  assert.ok(P.verifica(dir).some((x) => /^teste\/: testele nu trec/.test(x)));
  fs.rmSync(path.join(dir, 'teste'), { recursive: true });
  assert.ok(P.verifica(dir).some((x) => /^teste\/: nu are niciun test/.test(x)));
  pune('pachet.yaml', fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8').replace('contract: "1.28"', 'contract: "2.0"'));
  assert.ok(P.verifica(dir, { instalare: false }).some((x) => /cere contractul 2\.0, iar programul are 1\.28/.test(x)));
});

test('§18, nimic de instalat la client: o interfață compilată la sursa ei ține sursele și lock-ul în `sursa/`; `pagina/` rămâne fără adrese din afară; instalarea nu duce `sursa/` în organizație', () => {
  const loc = locPachete();
  const { dir } = P.nou(loc, 'bogata', { fel: 'interfata', nume: 'Bogată' });
  const pune = (rel, text) => scrie(dir, { [rel]: text });
  pune('pachet.yaml', fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8').replace(/\[de completat[^\]]*\]/, 'Probă.'));
  pune('fisa.md', fs.readFileSync(path.join(dir, 'fisa.md'), 'utf8').replace(/\[de completat[^\]]*\]/g, 'x'));
  // sursele, uneltele de compilare și lock-ul, la autor; bibliotecile instalate acolo nu se citesc
  pune('sursa/package.json', '{ "private": true, "devDependencies": { "vite": "5.4.0" } }');
  pune('sursa/src/main.jsx', "import React from 'react';\nexport const App = () => fetch('https://exemplu.ro/api');\n");
  pune('sursa/vite.config.js', "module.exports = { build: { outDir: '../pagina' } };\n");
  pune('sursa/node_modules/react/index.js', "fetch('https://exemplu.ro/x');\n");
  let pb = P.verifica(dir, { instalare: false });
  assert.ok(pb.some((x) => x.startsWith('sursa/package.json: ') && /lock/.test(x)), `fără lock: refuzat\n${pb.join('\n')}`);
  pune('sursa/package-lock.json', '{ "lockfileVersion": 3, "packages": { "": {} } }');
  pb = P.verifica(dir, { instalare: false });
  assert.deepStrictEqual(pb, [], 'cu lock, sursele trec; node_modules de la sursă nu e citit');
  // pagina compilată rămâne fără nicio adresă din afară
  pune('pagina/assets/index-abc.js', "import('https://cdn.exemplu.ro/react.js');\n");
  pb = P.verifica(dir, { instalare: false });
  assert.ok(pb.some((x) => x.startsWith('pagina/assets/index-abc.js: ') && /adresă din afară/.test(x)), pb.join('\n'));
  fs.rmSync(path.join(dir, 'pagina/assets'), { recursive: true });
  // publicată și instalată: în organizație ajunge pagina, nu sursele
  assert.strictEqual(P.publica(dir).tag, 'bogata-0.1.0');
  const org = organizatie().loc;
  I.instaleaza({ pachet: dir, loc: org, azi: '2026-11-17' });
  assert.ok(fs.existsSync(path.join(org, 'interfata', 'pagina', 'index.html')));
  assert.ok(!fs.existsSync(path.join(org, 'interfata', 'sursa')), 'sursa/ rămâne la autor');
});

test('publicată, instalată într-o organizație și declarată în loc.yaml; serverul o servește; scoasă, revine cea de bază', async (t) => {
  const pachete = locPachete();
  const { dir } = P.nou(pachete, 'tabla', { fel: 'interfata', nume: 'Tabla' });
  scrie(dir, {
    'pachet.yaml': fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8').replace(/\[de completat[^\]]*\]/, 'Taskurile ca tablă.'),
    'fisa.md': fs.readFileSync(path.join(dir, 'fisa.md'), 'utf8').replace(/\[de completat[^\]]*\]/g, 'x'),
    'pagina/index.html': fs.readFileSync(path.join(dir, 'pagina/index.html'), 'utf8').replace('<title>founderOS</title>', '<title>Tabla</title>'),
  });
  const { loc } = organizatie();
  assert.throws(() => I.instaleaza({ pachet: dir, loc }), /nicio versiune publicată/);
  assert.strictEqual(P.publica(dir).tag, 'tabla-0.1.0');
  scrie(dir, { 'pagina/index.html': 'neterminat' });
  const p = I.instaleaza({ pachet: dir, loc, azi: '2026-11-12' });
  assert.strictEqual(p.versiune, '0.1.0');
  assert.match(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'), /^interfata: tabla\b/m);
  assert.match(fs.readFileSync(path.join(loc, 'interfata', 'pagina', 'index.html'), 'utf8'), /<title>Tabla<\/title>/, 'din versiunea publicată, nu din lucru');
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(loc, 'interfata', 'pachet.json'), 'utf8')).versiune, '0.1.0');
  assert.strictEqual(I.aLocului(loc).id, 'tabla');
  const f = await pornit(t, loc);
  assert.match(f.html, /<title>Tabla<\/title>/);
  assert.strictEqual((await f.cere('/server/despre')).json.interfata.id, 'tabla');
  // a doua instalare o înlocuiește pe prima: o organizație are o singură interfață
  I.instaleaza({ pachet: dir, loc });
  assert.strictEqual((fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8').match(/^interfata:/gm) || []).length, 1);
  assert.strictEqual(I.scoate(loc), 'tabla');
  assert.ok(!fs.existsSync(path.join(loc, 'interfata')));
  assert.doesNotMatch(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'), /^interfata:/m);
  assert.strictEqual(I.aLocului(loc).id, 'baza');
  assert.throws(() => I.instaleaza({ pachet: I.DIR_BAZA, loc }), /vine cu programul/);
});

test('o interfață declarată, dar neinstalată, sau care cere alt contract, nu pornește serverul', () => {
  const { loc } = organizatie();
  fs.appendFileSync(path.join(loc, 'loc.yaml'), 'interfata: tabla\n');
  assert.throws(() => S.creeazaServer({ loc, port: 0 }), /nu e instalată/);
  scrie(loc, { 'interfata/pachet.yaml': 'id: tabla\nfel: interfata\nversiune: 0.1.0\ncontract: "2.0"\n' });
  assert.throws(() => S.creeazaServer({ loc, port: 0 }), /cere contractul 2\.0/);
});

// ---------- Diagrama în fila ei („Deschide separat”, 18 nov.) ----------

test('diagrama separată: fila se deschide în browserul calculatorului, dă semn că e deschisă, trimite locul arătat și află că s-a schimbat ceva', async (t) => {
  const { loc } = organizatie();
  const deschise = [];
  const f = await pornit(t, loc, { deschide: async (u) => { deschise.push(u); } });
  const cheie = 'founderos:proces:oferta';
  // înainte: nimic deschis
  assert.deepStrictEqual((await f.cere(`/server/diagrama-separata?cheie=${cheie}`)).json, { deschisa: false, arata: null });
  // deschiderea: doar adresa unei diagrame din aplicație, pe acest server
  const d = await f.cere('/server/diagrama-separata/deschide', 'POST', { cheie, adresa: '/#/diagrama/oferta' });
  assert.strictEqual(d.cod, 200);
  assert.deepStrictEqual(deschise, [`http://127.0.0.1:${f.s.port}/#/diagrama/oferta`]);
  assert.strictEqual((await f.cere('/server/diagrama-separata/deschide', 'POST', { cheie, adresa: 'https://exemplu.ro/' })).cod, 400);
  assert.strictEqual((await f.cere('/server/diagrama-separata/deschide', 'POST', { cheie: 'altceva', adresa: '/#/diagrama/oferta' })).cod, 400);
  assert.strictEqual(deschise.length, 1, 'o adresă străină nu se deschide');
  // semnul filei: e deschisă; cu un loc arătat, pagina procesului îl primește, numerotat
  assert.deepStrictEqual((await f.cere('/server/diagrama-separata/semn', 'POST', { cheie })).json, { schimbat: 0 });
  assert.strictEqual((await f.cere(`/server/diagrama-separata?cheie=${cheie}`)).json.deschisa, true);
  await f.cere('/server/diagrama-separata/semn', 'POST', { cheie, arata: { text: 'între „Cotația” și „Oferta”', muchie: 'a:cotatie>a:oferta' } });
  assert.deepStrictEqual((await f.cere(`/server/diagrama-separata?cheie=${cheie}`)).json.arata, { nr: 1, text: 'între „Cotația” și „Oferta”', muchie: 'a:cotatie>a:oferta' });
  // pagina procesului spune că propunerea s-a schimbat; fila află la semnul următor
  await f.cere('/server/diagrama-separata/schimbat', 'POST', { cheie, faraLoc: true });
  assert.deepStrictEqual((await f.cere('/server/diagrama-separata/semn', 'POST', { cheie })).json, { schimbat: 1 });
  assert.strictEqual((await f.cere(`/server/diagrama-separata?cheie=${cheie}`)).json.arata, null);
  // fila închisă
  await f.cere('/server/diagrama-separata/semn', 'POST', { cheie, inchisa: true });
  assert.strictEqual((await f.cere(`/server/diagrama-separata?cheie=${cheie}`)).json.deschisa, false);
  // fără cheia paginii, nimic
  assert.strictEqual((await fetch(`${f.url}server/diagrama-separata?cheie=${cheie}`)).status, 403);
});

test('diagrama separată: un server fără deschizător de browser spune că nu poate, iar pagina deschide ea fila', async (t) => {
  const { loc } = organizatie();
  const f = await pornit(t, loc);
  const r = await f.cere('/server/diagrama-separata/deschide', 'POST', { cheie: 'zona:caz:c-1', adresa: '/zona/#/diagrama/caz/c-1' });
  assert.strictEqual(r.cod, 503);
  assert.strictEqual(r.json.eroare.cod, 'indisponibil');
});
