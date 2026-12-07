// Serverul pornit ca de Claude Code, pe stdio, cu un Google simulat (google-simulat.js): lista fixă fără token,
// schemele de la Google după legare, calea /mcp/v1 sau /mcp/v1self, formularul de acord trecut clientului (S145),
// tokenul căzut care nu blochează (S144) și cheia-capcană (S146): niciun secret în ieșire, în erori sau în stare.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { spawn } = require('node:child_process');
const A = require('../server/autorizare.js');
const S = require('./google-simulat.js');

const SERVER = path.resolve(__dirname, '..', 'server', 'server.js');
const ACTIUNI = fs.readFileSync(path.join(__dirname, '..', 'actiuni.yaml'), 'utf8');
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gp-srv-'));
const mediu = (s, d, extra = {}) => ({ PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, GMAIL_PERSONAL_GOOGLE: s.adresa, FOUNDEROS_GMAIL_PERSONAL_DIR: d, GMAIL_PERSONAL_CLIENT_ID: s.clientId, GMAIL_PERSONAL_CLIENT_SECRET: s.secret, ...extra });

// Un client ca Claude Code: cere, primește răspunsuri și răspunde la formularele serverului cu `laFormular`.
function client(env, { elicitare = true, laFormular = () => ({ action: 'decline' }) } = {}) {
  const p = spawn(process.execPath, [SERVER], { env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  let iesire = '';
  let erori = '';
  const asteapta = new Map();
  const formulare = [];
  p.stderr.on('data', (x) => { erori += x; });
  readline.createInterface({ input: p.stdout }).on('line', (l) => {
    iesire += `${l}\n`;
    const m = JSON.parse(l);
    if (m.method === 'elicitation/create') {
      formulare.push(m.params);
      p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: m.id, result: laFormular(m.params) })}\n`);
      return;
    }
    if (asteapta.has(m.id)) { asteapta.get(m.id)(m); asteapta.delete(m.id); }
  });
  let n = 0;
  const cere = (method, params = {}) => new Promise((ok) => { const id = ++n; asteapta.set(id, ok); p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`); });
  const gata = cere('initialize', { protocolVersion: '2025-06-18', capabilities: elicitare ? { elicitation: { form: {}, url: {} } } : {}, clientInfo: { name: 'claude-code', version: 'x' } });
  return {
    gata, cere, formulare,
    unealta: (name, args) => cere('tools/call', { name, arguments: args }),
    toate: () => iesire + erori,
    opreste: () => new Promise((r) => { p.on('exit', r); p.stdin.end(); setTimeout(() => p.kill(), 2000); }),
  };
}
const legat = async (s, d) => { await A.conecteaza({ env: mediu(s, d), deschide: S.browser }); };

test('uneltele din actiuni.yaml sunt ale Google, fără create_filter', () => {
  const ale = [...ACTIUNI.matchAll(/\[([^\]]*)\]/g)].flatMap((m) => m[1].split(',').map((x) => x.trim()));
  for (const u of ale) assert.ok(S.UNELTE_GOOGLE.includes(u), u);
  assert.ok(!ale.includes('create_filter'));
  assert.deepEqual(require(SERVER).UNELTE, ale);
});

test('fără token: lista fixă, fără nicio cerere la Google', async () => {
  const s = await S.porneste();
  const c = client(mediu(s, dir()));
  try {
    await c.gata;
    const r = await c.cere('tools/list');
    assert.equal(r.result.tools.length, require(SERVER).UNELTE.length);
    assert.match(r.result.tools[0].description, /PERSONAL/);
    assert.equal(s.cereri.length, 0);
    const x = await c.unealta('search_threads', { query: 'from:dan' });
    assert.equal(x.result.isError, true);
    assert.match(x.result.content[0].text, /nu e legat/);
  } finally { await c.opreste(); await s.opreste(); }
});

test('S140: legat, în sesiune: schemele de la Google pe /mcp/v1, căutarea spune contul personal', async () => {
  const s = await S.porneste();
  const d = dir();
  await legat(s, d);
  const c = client(mediu(s, d));
  try {
    await c.gata;
    const l = await c.cere('tools/list');
    const nume = l.result.tools.map((t) => t.name);
    assert.ok(nume.includes('send_message') && !nume.includes('create_filter'));
    assert.ok(l.result.tools.find((t) => t.name === 'send_message').inputSchema.properties.to, 'schema e a Google');
    const r = await c.unealta('search_threads', { query: 'from:dan newer_than:7d' });
    assert.equal(r.result.content[0].text, `[Gmail personal: ${s.cont}]`);
    assert.match(r.result.content[1].text, /Excursia/);
    assert.ok(s.cereri.filter((x) => x.cale.startsWith('/mcp')).every((x) => x.cale === '/mcp/v1'));
    assert.ok(JSON.parse(fs.readFileSync(path.join(d, 'stare.json'), 'utf8')).ultima_reusita);
  } finally { await c.opreste(); await s.opreste(); }
});

test('S145: formularul de acord al Google ajunge la client; refuzul oprește trimiterea, acordul o lasă', async () => {
  const s = await S.porneste();
  const d = dir();
  await legat(s, d);
  let raspuns = { action: 'decline' };
  const c = client(mediu(s, d), { laFormular: () => raspuns });
  try {
    await c.gata;
    const nu = await c.unealta('send_message', { to: ['dan@exemplu.test'], subject: 'Da', body: 'Ne vedem.' });
    assert.equal(c.formulare.length, 1);
    assert.match(c.formulare[0].message, /dan@exemplu\.test/);
    assert.equal(nu.result.isError, true);
    assert.equal(s.trimise.length, 0);
    raspuns = { action: 'accept', content: { confirm: true } };
    const da = await c.unealta('send_message', { to: ['dan@exemplu.test'], subject: 'Da', body: 'Ne vedem.' });
    assert.ok(!da.result.isError);
    assert.equal(s.trimise.length, 1);
    assert.deepEqual(s.raspunsuriFormular.map((x) => x.action), ['decline', 'accept']);
  } finally { await c.opreste(); await s.opreste(); }
});

test('S143: într-o rulare fără om, /mcp/v1self: citirea merge, uneltele de trimitere nu sunt în listă și nu se trimite nimic', async () => {
  const s = await S.porneste();
  const d = dir();
  await legat(s, d);
  const c = client(mediu(s, d, { FOUNDEROS_CEAS: '1' }), { laFormular: () => assert.fail('fără om nu se cere niciun formular') });
  try {
    await c.gata;
    const l = await c.cere('tools/list');
    assert.ok(!l.result.tools.some((t) => ['send_message', 'reply', 'forward'].includes(t.name)));
    const r = await c.unealta('search_threads', { query: 'newer_than:1d' });
    assert.ok(!r.result.isError);
    const t = await c.unealta('send_message', { to: ['dan@exemplu.test'] });
    assert.equal(t.result.isError, true);
    assert.equal(s.trimise.length, 0);
    assert.ok(s.cereri.filter((x) => x.cale.startsWith('/mcp')).every((x) => x.cale === '/mcp/v1self'));
  } finally { await c.opreste(); await s.opreste(); }
});

test('un client fără formulare primește tot /mcp/v1self', async () => {
  const s = await S.porneste();
  const d = dir();
  await legat(s, d);
  const c = client(mediu(s, d), { elicitare: false });
  try {
    await c.gata;
    await c.unealta('search_threads', {});
    assert.ok(s.cereri.filter((x) => x.cale.startsWith('/mcp')).every((x) => x.cale === '/mcp/v1self'));
  } finally { await c.opreste(); await s.opreste(); }
});

test('S144: accesul retras: chemarea spune „reconectat”, nu se blochează, iar starea e „de reconectat”', async () => {
  const s = await S.porneste();
  const d = dir();
  await legat(s, d);
  const c = client(mediu(s, d));
  try {
    await c.gata;
    s.retrage();
    const r = await c.unealta('search_threads', {});
    assert.equal(r.result.isError, true);
    assert.match(r.result.content[0].text, /reconectează/);
    assert.equal(A.stare({ env: mediu(s, d) }).deReconectat, true);
    // a doua chemare răspunde și ea, fără să atârne
    const r2 = await c.unealta('get_thread', { threadId: 'fir-dan' });
    assert.equal(r2.result.isError, true);
  } finally { await c.opreste(); await s.opreste(); }
});

test('S146: cheia-capcană: secretul clientului și tokenurile nu apar în ieșire, în erori sau în profil (afară de token.json)', async () => {
  const s = await S.porneste();
  const d = dir();
  await legat(s, d);
  const c = client(mediu(s, d), { laFormular: () => ({ action: 'accept' }) });
  try {
    await c.gata;
    await c.cere('tools/list');
    await c.unealta('search_threads', {});
    await c.unealta('send_message', { to: ['dan@exemplu.test'], subject: 'x', body: 'y' });
    await c.unealta('nu_exista', {});
    s.retrage();
    await c.unealta('search_threads', {});
    assert.doesNotMatch(c.toate(), new RegExp(S.CANAR));
    assert.doesNotMatch(fs.readFileSync(path.join(d, 'stare.json'), 'utf8'), new RegExp(S.CANAR));
  } finally { await c.opreste(); await s.opreste(); }
});
