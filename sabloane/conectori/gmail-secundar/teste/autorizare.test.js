// Autorizarea (S139, S144, S146): PKCE și întoarcerea pe 127.0.0.1, tokenul în profilul omului, starea fără tokenuri,
// refuzul din pagina Google, alt cont decât cel cerut, cheile lipsă, deconectarea. Google e simulat (google-simulat.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const A = require('../server/autorizare.js');
const G = require('../server/google.js');
const S = require('./google-simulat.js');

const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gp-aut-'));
const mediu = (s, d) => ({ GMAIL_SECUNDAR_GOOGLE: s.adresa, FOUNDEROS_GMAIL_SECUNDAR_DIR: d, GMAIL_SECUNDAR_CLIENT_ID: s.clientId, GMAIL_SECUNDAR_CLIENT_SECRET: s.secret });
const totul = (d) => fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join('\n');

test('PKCE: provocarea e SHA-256 al verificatorului, în base64url', () => {
  const p = A.pkce();
  assert.match(p.verificator, /^[A-Za-z0-9_-]{43,128}$/);
  assert.equal(p.provocare, crypto.createHash('sha256').update(p.verificator).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
});

test('adresa paginii Google: drepturile cerute, offline, PKCE, fără gmail.settings', () => {
  const u = new URL(A.urlAutorizare({ env: {}, clientId: 'c', redirect: 'http://127.0.0.1:5000', provocare: 'p', stare: 's', cont: 'a@b.test' }));
  assert.equal(u.origin + u.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  const q = u.searchParams;
  assert.equal(q.get('scope'), 'openid email https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.compose https://www.googleapis.com/auth/gmail.modify');
  assert.equal(q.get('access_type'), 'offline');
  assert.equal(q.get('code_challenge_method'), 'S256');
  assert.equal(q.get('login_hint'), 'a@b.test');
  assert.doesNotMatch(q.get('scope'), /settings/);
});

test('Google simulat doar pe acest calculator: altă adresă e refuzată', () => {
  assert.throws(() => G.adrese({ GMAIL_SECUNDAR_GOOGLE: 'https://rau.exemplu.test' }), /doar pentru probe/);
  assert.equal(G.adrese({}).mcp, 'https://gmailmcp.googleapis.com');
});

test('S139: conecteaza leagă contul secundar; tokenul stă în profil, starea spune adresa, fără niciun token', async () => {
  const s = await S.porneste();
  const d = dir();
  try {
    const spuse = [];
    const r = await A.conecteaza({ env: mediu(s, d), deschide: S.browser, spune: (t) => spuse.push(t), cont: s.cont });
    assert.equal(r.cont, s.cont);
    const t = JSON.parse(fs.readFileSync(path.join(d, 'token.json'), 'utf8'));
    assert.match(t.refresh_token, /canar/);
    assert.equal(t.cont, s.cont);
    const st = A.stare({ env: mediu(s, d) });
    assert.deepEqual([st.legat, st.cont, st.niciodata, st.deReconectat], [true, s.cont, false, false]);
    assert.doesNotMatch(fs.readFileSync(path.join(d, 'stare.json'), 'utf8'), /canar/);
    assert.doesNotMatch(spuse.join('\n'), /canar/, 'pe ecran nu apare niciun secret');
    // redirect_uri e pe 127.0.0.1, la un port ales de sistem
    assert.match(s.cereri.find((c) => c.cale === '/auth').parametri.redirect_uri, /^http:\/\/127\.0\.0\.1:\d+$/);
  } finally { await s.opreste(); }
});

test('refuzul din pagina Google: nimic scris, mesaj limpede', async () => {
  const s = await S.porneste();
  const d = dir();
  try {
    s.refuzaAcordul = true;
    await assert.rejects(A.conecteaza({ env: mediu(s, d), deschide: S.browser }), (e) => e.cod === 'refuzat' && /n-a fost dat/.test(e.message));
    assert.equal(fs.existsSync(path.join(d, 'token.json')), false);
    assert.equal(A.stare({ env: mediu(s, d) }).niciodata, true);
  } finally { await s.opreste(); }
});

test('alt cont decât cel cerut (cel de lucru, de pildă): legarea nu se face', async () => {
  const s = await S.porneste({ cont: 'ilinca@lucru.test' });
  const d = dir();
  try {
    await assert.rejects(A.conecteaza({ env: mediu(s, d), deschide: S.browser, cont: 'ilinca.personal@gmail.test' }), (e) => e.cod === 'alt-cont');
    assert.equal(fs.existsSync(path.join(d, 'token.json')), false);
  } finally { await s.opreste(); }
});

test('fără citire bifată în pagina Google: legarea nu se face', async () => {
  const s = await S.porneste();
  const d = dir();
  try {
    s.scopeDat = 'openid email';
    await assert.rejects(A.conecteaza({ env: mediu(s, d), deschide: S.browser }), (e) => e.cod === 'drepturi');
  } finally { await s.opreste(); }
});

test('fără cheile clientului: spune ce lipsește, fără să pornească nimic', async () => {
  await assert.rejects(A.conecteaza({ env: { FOUNDEROS_GMAIL_SECUNDAR_DIR: dir() }, deschide: () => assert.fail('nu deschide browserul'), dirServer: dir() }), (e) => e.cod === 'fara-chei');
});

test('cheile din .env al locului personal: doar cele două', () => {
  const personal = dir();
  const server = path.join(personal, 'conectori', 'gmail-secundar', 'server');
  fs.mkdirSync(server, { recursive: true });
  fs.writeFileSync(path.join(personal, '.env'), 'ALTA=x\nGMAIL_SECUNDAR_CLIENT_ID=id-din-env\nGMAIL_SECUNDAR_CLIENT_SECRET="secret din env"\n');
  assert.deepEqual(A.cheiClient({}, { dirServer: server }), { id: 'id-din-env', secret: 'secret din env' });
});

test('S144: accesul retras la Google: starea „de reconectat”; după reconectare, din nou legat', async () => {
  const s = await S.porneste();
  const d = dir();
  const env = mediu(s, d);
  try {
    await A.conecteaza({ env, deschide: S.browser });
    s.retrage();
    const ctx = G.context(env);
    await assert.rejects(G.tokenDeAcces(ctx), (e) => e.cod === 'invalid_grant');
    G.noteazaEroarea(env, { cod: 'invalid_grant', message: G.TEXTE.invalid_grant }, ctx.secrete());
    const st = A.stare({ env });
    assert.deepEqual([st.legat, st.deReconectat], [false, true]);
    assert.match(A.randStare(st), /^de reconectat/);
    await A.conecteaza({ env, deschide: S.browser });
    assert.equal(A.stare({ env }).legat, true);
    assert.doesNotMatch(totul(d).replace(/"refresh_token": "[^"]*"/, ''), /canar/, 'în afara tokenului, niciun secret în profil');
  } finally { await s.opreste(); }
});

test('deconectarea: accesul retras la Google și tokenul șters', async () => {
  const s = await S.porneste();
  const d = dir();
  const env = mediu(s, d);
  try {
    await A.conecteaza({ env, deschide: S.browser });
    const r = await A.deconecteaza({ env });
    assert.equal(r.revocat, true);
    assert.equal(fs.existsSync(path.join(d, 'token.json')), false);
    assert.equal(s.reimprospatare.size, 0);
  } finally { await s.opreste(); }
});
