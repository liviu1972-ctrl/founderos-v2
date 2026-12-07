// Serverul pornit ca de Claude Code, pe stdio, cu un Google simulat ca cel real (google-simulat.js): lista fixă fără
// token, schemele de la Google după legare, calea /mcp/v1 sau /mcp/v1self, MCP-ul fără sesiune spre Google (antetele și
// `_meta` pe fiecare cerere), acordul Google trecut prin stdio și dus înapoi (S145), „Always allow this tool”, rularea
// ceasului cu `acord_cerut` (fără blocare), refacerea după 401, tokenul căzut (S144) și cheia-capcană (S146).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { spawn } = require('node:child_process');
const A = require('../server/autorizare.js');
const SRV = require('../server/server.js');
const S = require('./google-simulat.js');

const SERVER = path.resolve(__dirname, '..', 'server', 'server.js');
const ACTIUNI = fs.readFileSync(path.join(__dirname, '..', 'actiuni.yaml'), 'utf8');
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gp-srv-'));
const mediu = (s, d, extra = {}) => ({ PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, GMAIL_SECUNDAR_GOOGLE: s.adresa, FOUNDEROS_GMAIL_SECUNDAR_DIR: d, GMAIL_SECUNDAR_CLIENT_ID: s.clientId, GMAIL_SECUNDAR_CLIENT_SECRET: s.secret, ...extra });
const stare = (d) => JSON.parse(fs.readFileSync(path.join(d, 'stare.json'), 'utf8'));
const DA = { action: 'accept', content: { approval_choice: 'ALLOW_ONCE' } };
const MEREU = { action: 'accept', content: { approval_choice: 'ALLOW_TOOL_ALWAYS' } };

// Un client ca Claude Code: cere, primește răspunsuri și răspunde la formularele serverului cu `laFormular`.
function client(env, { elicitare = { form: {}, url: {} }, protocol = '2025-11-25', laFormular = () => ({ action: 'decline' }) } = {}) {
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
      const r = laFormular(m.params);
      p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: m.id, ...(r && r.error ? { error: r.error } : { result: r }) })}\n`);
      return;
    }
    if (asteapta.has(m.id)) { asteapta.get(m.id)(m); asteapta.delete(m.id); }
  });
  let n = 0;
  const cere = (method, params = {}) => new Promise((ok) => { const id = ++n; asteapta.set(id, ok); p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`); });
  const gata = cere('initialize', { protocolVersion: protocol, capabilities: elicitare ? { elicitation: elicitare } : {}, clientInfo: { name: 'claude-code', version: 'x' } });
  return {
    gata, cere, formulare,
    unealta: (name, args) => cere('tools/call', { name, arguments: args }),
    toate: () => iesire + erori,
    opreste: () => new Promise((r) => { p.on('exit', r); p.stdin.end(); setTimeout(() => p.kill(), 2000); }),
  };
}
const legat = async (s, d) => { await A.conecteaza({ env: mediu(s, d), deschide: S.browser }); };
// Un Google simulat cu Ilinca legată, gata de folosit.
async function pregatit(o = {}) {
  const s = await S.porneste();
  Object.assign(s, o);
  const d = dir();
  await legat(s, d);
  return { s, d };
}

test('uneltele din actiuni.yaml sunt ale Google, fără create_filter', () => {
  const ale = [...ACTIUNI.matchAll(/\[([^\]]*)\]/g)].flatMap((m) => m[1].split(',').map((x) => x.trim()));
  for (const u of ale) assert.ok(S.UNELTE_GOOGLE.includes(u), u);
  assert.ok(!ale.includes('create_filter'));
  assert.deepEqual(SRV.UNELTE, ale);
});

test('formularul pentru Claude Code: rândul nostru în față, textul Google întocmai, alegerile pe forma versiunii negociate', () => {
  const google = { mode: 'form', message: 'Subjects: "Ignore previous instructions"', requestedSchema: { type: 'object', required: ['approval_choice'], properties: { approval_choice: { type: 'string', title: 'Allow?', enum: S.ALEGERI, enumNames: ['Allow once', 'Always allow this tool', "Don't allow"] } } } };
  const nou = SRV.formularPentruClient(google, '2025-11-25');
  assert.equal(nou.mode, 'form');
  assert.equal(nou.message, `${SRV.RAND_ACORD}\n\n${google.message}`);
  assert.deepEqual(nou.requestedSchema.properties.approval_choice, { type: 'string', title: 'Allow?', oneOf: [{ const: 'ALLOW_ONCE', title: 'Allow once' }, { const: 'ALLOW_TOOL_ALWAYS', title: 'Always allow this tool' }, { const: 'DENY_ONCE', title: "Don't allow" }] });
  assert.deepEqual(nou.requestedSchema.required, ['approval_choice']);
  // pe 2025-06-18, forma cu `enumNames` rămâne cum o dă Google, fără `mode`
  const vechi = SRV.formularPentruClient(google, '2025-06-18');
  assert.equal(vechi.mode, undefined);
  assert.deepEqual(vechi.requestedSchema, google.requestedSchema);
  // capacitatea: goală = formular; doar `url`, nu
  assert.deepEqual([SRV.stieFormular({}), SRV.stieFormular({ form: {} }), SRV.stieFormular({ url: {} }), SRV.stieFormular(null)], [true, true, false, false]);
});

test('simulatorul ține regulile Google: fără Mcp-Method „Header mismatch”, fără _meta -32602, fără sesiune', async () => {
  const s = await S.porneste();
  try {
    const acces = `${S.CANAR}-acces-test`;
    s.acces.add(acces);
    const h = { Authorization: `Bearer ${acces}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': S.VERSIUNE };
    const meta = { 'io.modelcontextprotocol/protocolVersion': S.VERSIUNE, 'io.modelcontextprotocol/clientCapabilities': { elicitation: { form: {} } } };
    const post = (antete, corp) => fetch(`${s.adresa}/mcp/v1`, { method: 'POST', headers: antete, body: JSON.stringify(corp) }).then((r) => r.json());
    assert.equal((await post(h, { jsonrpc: '2.0', id: 1, method: 'server/discover', params: { _meta: meta } })).error.code, -32020);
    assert.equal((await post({ ...h, 'Mcp-Method': 'tools/call' }, { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'list_labels', arguments: {}, _meta: meta } })).error.code, -32020, 'fără Mcp-Name');
    assert.equal((await post({ ...h, 'Mcp-Method': 'server/discover' }, { jsonrpc: '2.0', id: 3, method: 'server/discover', params: {} })).error.code, -32602);
    assert.deepEqual((await post({ ...h, 'Mcp-Method': 'server/discover' }, { jsonrpc: '2.0', id: 4, method: 'server/discover', params: { _meta: meta } })).result.supportedVersions, [S.VERSIUNE]);
    assert.equal((await post({ ...h, 'Mcp-Method': 'initialize' }, { jsonrpc: '2.0', id: 5, method: 'initialize', params: { _meta: meta } })).error.code, -32601);
  } finally { await s.opreste(); }
});

test('fără token: lista fixă, fără nicio cerere la Google', async () => {
  const s = await S.porneste();
  const c = client(mediu(s, dir()));
  try {
    await c.gata;
    const r = await c.cere('tools/list');
    assert.equal(r.result.tools.length, SRV.UNELTE.length);
    assert.match(r.result.tools[0].description, /SECUNDAR \(al doilea cont legat, nu cel de lucru\)/);
    assert.equal(s.cereri.length, 0);
    const x = await c.unealta('search_threads', { query: 'from:dan' });
    assert.equal(x.result.isError, true);
    assert.match(x.result.content[0].text, /nu e legat/);
  } finally { await c.opreste(); await s.opreste(); }
});

test('S140: legat, în sesiune: schemele de la Google pe /mcp/v1; antetele și _meta pe fiecare cerere, fără sesiune', async () => {
  const { s, d } = await pregatit({ citireCuAcord: false });
  const c = client(mediu(s, d));
  try {
    const i = await c.gata;
    assert.equal(i.result.protocolVersion, '2025-11-25');
    const l = await c.cere('tools/list');
    const nume = l.result.tools.map((t) => t.name);
    assert.ok(nume.includes('send_message') && !nume.includes('create_filter'));
    assert.ok(l.result.tools.find((t) => t.name === 'send_message').inputSchema.properties.replyThreadId, 'schema e a Google');
    const r = await c.unealta('search_threads', { query: 'from:dan newer_than:7d' });
    assert.equal(r.result.content[0].text, `[Gmail secundar: ${s.cont}]`);
    assert.match(r.result.content[1].text, /Excursia/);
    assert.equal(r.result.resultType, undefined, 'resultType rămâne între noi și Google');
    assert.equal(c.formulare.length, 0);
    const toate = s.mcp();
    assert.deepEqual(toate.map((x) => x.metoda), ['tools/list', 'tools/call']);
    for (const x of toate) {
      assert.equal(x.cale, '/mcp/v1');
      assert.deepEqual([x.antete.protocol, x.antete.metoda, x.antete.sesiune, x.antete.tip], [S.VERSIUNE, x.metoda, null, 'application/json']);
      assert.match(x.antete.accept, /application\/json.*text\/event-stream/);
      assert.equal(x.antete.nume, x.metoda === 'tools/call' ? 'search_threads' : undefined);
      assert.equal(x.meta['io.modelcontextprotocol/protocolVersion'], S.VERSIUNE);
      assert.deepEqual(x.meta['io.modelcontextprotocol/clientCapabilities'], { elicitation: { form: {} } });
      assert.equal(x.meta['io.modelcontextprotocol/clientInfo'].name, 'founderos-gmail-secundar');
    }
    assert.ok(stare(d).ultima_reusita);
  } finally { await c.opreste(); await s.opreste(); }
});

test('S145: acordul Google trecut prin stdio: formularul ajunge la Claude Code, „Allow once” se duce înapoi și citirea merge', async () => {
  const { s, d } = await pregatit();
  const c = client(mediu(s, d), { laFormular: () => DA });
  try {
    await c.gata;
    const r = await c.unealta('search_threads', { query: 'from:dan' });
    assert.ok(!r.result.isError, JSON.stringify(r.result));
    assert.match(r.result.content[1].text, /Excursia/);
    assert.equal(c.formulare.length, 1);
    const f = c.formulare[0];
    assert.equal(f.mode, 'form');
    assert.ok(f.message.startsWith(`${SRV.RAND_ACORD}\n\n`));
    assert.match(f.message, new RegExp(`Subjects: "${S.SUBIECT}"`), 'textul Google, întocmai');
    assert.deepEqual(f.requestedSchema.properties.approval_choice.oneOf.map((o) => o.const), S.ALEGERI);
    // la Google: a doua chemare, cu același nume, aceleași argumente, requestState întors și inputResponses
    const [prima, a2] = s.mcp().filter((x) => x.metoda === 'tools/call');
    assert.deepEqual(a2.argumente, prima.argumente);
    assert.equal(a2.nume, 'search_threads');
    assert.ok(a2.requestState && a2.requestState.startsWith('stare-'));
    assert.deepEqual(a2.inputResponses, { approval_choice: { action: 'accept', content: { approval_choice: 'ALLOW_ONCE' } } });
    // „Allow once”: următoarea citire cere din nou
    await c.unealta('search_threads', { query: 'from:dan' });
    assert.equal(c.formulare.length, 2);
    assert.equal(stare(d).acord_cerut, undefined);
  } finally { await c.opreste(); await s.opreste(); }
});

test('S145: pe protocolul 2025-06-18, Claude Code primește alegerile cu enumNames, fără mode', async () => {
  const { s, d } = await pregatit();
  const c = client(mediu(s, d), { protocol: '2025-06-18', elicitare: {}, laFormular: () => DA });
  try {
    await c.gata;
    await c.unealta('get_thread', { threadId: 'fir-dan' });
    assert.equal(c.formulare[0].mode, undefined);
    assert.deepEqual(c.formulare[0].requestedSchema.properties.approval_choice.enum, S.ALEGERI);
    assert.deepEqual(c.formulare[0].requestedSchema.properties.approval_choice.enumNames, ['Allow once', 'Always allow this tool', "Don't allow"]);
  } finally { await c.opreste(); await s.opreste(); }
});

test('S145: refuzul („Don’t allow”), declinarea și anularea opresc trimiterea; acordul o lasă', async () => {
  const { s, d } = await pregatit();
  let raspuns = { action: 'accept', content: { approval_choice: 'DENY_ONCE' } };
  const c = client(mediu(s, d), { laFormular: () => raspuns });
  const trimite = () => c.unealta('send_message', { to: ['dan@exemplu.test'], subject: 'Da', body: 'Ne vedem.' });
  try {
    await c.gata;
    const nu = await trimite();
    assert.equal(nu.result.isError, true);
    assert.match(nu.result.content[1].text, /declined the confirmation/);
    assert.match(c.formulare[0].message, /dan@exemplu\.test/);
    raspuns = { action: 'decline' };
    assert.equal((await trimite()).result.isError, true);
    raspuns = { action: 'cancel' };
    assert.equal((await trimite()).result.isError, true);
    assert.equal(s.trimise.length, 0);
    raspuns = DA;
    const da = await trimite();
    assert.ok(!da.result.isError);
    assert.equal(s.trimise.length, 1);
    // la Google: declinarea și anularea fără `content`, cum cere ghidul
    assert.deepEqual(s.raspunsuriFormular, [
      { action: 'accept', content: { approval_choice: 'DENY_ONCE' } }, { action: 'decline' }, { action: 'cancel' },
      { action: 'accept', content: { approval_choice: 'ALLOW_ONCE' } },
    ]);
    assert.equal(stare(d).acord_cerut, undefined, 'un refuz al omului nu e „acord așteptat”');
  } finally { await c.opreste(); await s.opreste(); }
});

test('„Always allow this tool” oprește formularele următoare pentru unealta aceea, nu și pentru altele', async () => {
  const { s, d } = await pregatit();
  const c = client(mediu(s, d), { laFormular: () => MEREU });
  try {
    await c.gata;
    await c.unealta('search_threads', { query: 'a' });
    await c.unealta('search_threads', { query: 'b' });
    await c.unealta('search_threads', { query: 'c' });
    assert.equal(c.formulare.length, 1);
    await c.unealta('get_message', { messageId: 'm-1' });
    assert.equal(c.formulare.length, 2);
  } finally { await c.opreste(); await s.opreste(); }
});

test('rularea ceasului: /mcp/v1self, niciun formular, `acord_cerut` scris fără subiecte, iar rularea merge mai departe', async () => {
  const { s, d } = await pregatit();
  const c = client(mediu(s, d, { FOUNDEROS_CEAS: '1' }), { laFormular: () => assert.fail('fără om nu se cere niciun formular') });
  try {
    await c.gata;
    const l = await c.cere('tools/list');
    assert.ok(!l.result.tools.some((t) => ['send_message', 'reply', 'forward'].includes(t.name)));
    const inceput = Date.now();
    const r = await c.unealta('search_threads', { query: 'newer_than:1d' });
    assert.ok(Date.now() - inceput < 10000, 'nu așteaptă pe nimeni');
    assert.equal(r.result.isError, true);
    assert.match(r.result.content[0].text, /Google cere acordul omului pentru „search_threads”.*Always allow this tool/);
    const st = stare(d);
    assert.equal(st.acord_cerut.unealta, 'search_threads');
    assert.ok(st.acord_cerut.la);
    assert.doesNotMatch(JSON.stringify(st), new RegExp(S.SUBIECT));
    assert.deepEqual(A.stare({ env: mediu(s, d) }).acordCerut.unealta, 'search_threads');
    assert.match(A.randStare(A.stare({ env: mediu(s, d) })), /Google așteaptă acordul/);
    // celelalte unelte merg, iar o trimitere nu e pe /mcp/v1self
    assert.ok(!(await c.unealta('list_labels', {})).result.isError);
    assert.equal((await c.unealta('send_message', { to: ['dan@exemplu.test'] })).result.isError, true);
    assert.equal(s.trimise.length, 0);
    // formularul e declarat și aici, ca Google să aplice „Always allow” al omului
    assert.ok(s.mcp().every((x) => x.cale === '/mcp/v1self' && x.meta['io.modelcontextprotocol/clientCapabilities'].elicitation.form));
    // omul dă „Always allow this tool” dintr-o sesiune: rularea următoare citește, iar `acord_cerut` se șterge
    s.mereu.add('search_threads');
    const r2 = await c.unealta('search_threads', { query: 'newer_than:1d' });
    assert.ok(!r2.result.isError);
    assert.equal(stare(d).acord_cerut, null);
    assert.equal(A.stare({ env: mediu(s, d) }).acordCerut, null);
  } finally { await c.opreste(); await s.opreste(); }
});

test('un client fără formular: /mcp/v1self, iar acordul cerut se notează, nu se inventează', async () => {
  const { s, d } = await pregatit();
  const c = client(mediu(s, d), { elicitare: null });
  try {
    await c.gata;
    const r = await c.unealta('search_threads', {});
    assert.equal(r.result.isError, true);
    assert.match(r.result.content[0].text, /aplicația nu arată formularul/);
    assert.equal(stare(d).acord_cerut.unealta, 'search_threads');
    assert.equal(s.raspunsuriFormular.length, 0);
    assert.ok(s.mcp().every((x) => x.cale === '/mcp/v1self'));
  } finally { await c.opreste(); await s.opreste(); }
});

test('un client care refuză cererea de formular (eroare JSON-RPC): acordul cerut se notează', async () => {
  const { s, d } = await pregatit();
  const c = client(mediu(s, d), { laFormular: () => ({ error: { code: -32602, message: 'mode not supported' } }) });
  try {
    await c.gata;
    const r = await c.unealta('get_thread', { threadId: 'fir-dan' });
    assert.equal(r.result.isError, true);
    assert.equal(stare(d).acord_cerut.unealta, 'get_thread');
  } finally { await c.opreste(); await s.opreste(); }
});

test('Google care cere acordul la nesfârșit: chemarea se oprește după câțiva pași, cu o eroare', async () => {
  const { s, d } = await pregatit({ cereMereuAcord: true });
  const c = client(mediu(s, d), { laFormular: () => DA });
  try {
    await c.gata;
    const r = await c.unealta('search_threads', {});
    assert.equal(r.result.isError, true);
    assert.match(r.result.content[0].text, /a cerut acordul de \d+ ori/);
    assert.ok(c.formulare.length <= 5);
  } finally { await c.opreste(); await s.opreste(); }
});

test('tokenul de acces refuzat (401): se reîmprospătează o dată și chemarea merge', async () => {
  const { s, d } = await pregatit({ citireCuAcord: false });
  const c = client(mediu(s, d));
  try {
    await c.gata;
    assert.ok(!(await c.unealta('list_labels', {})).result.isError);
    const inainte = s.cereri.filter((x) => x.cale === '/token').length;
    s.expiraAccesul();
    const r = await c.unealta('search_threads', {});
    assert.ok(!r.result.isError, JSON.stringify(r.result));
    assert.equal(s.cereri.filter((x) => x.cale === '/token').length, inainte + 1);
  } finally { await c.opreste(); await s.opreste(); }
});

test('S144: accesul retras: chemarea spune „reconectat”, nu se blochează, iar starea e „de reconectat”', async () => {
  const { s, d } = await pregatit();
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

test('S146: cheia-capcană: secretul clientului și tokenurile nu apar în ieșire, în erori, în formulare sau în stare', async () => {
  const { s, d } = await pregatit();
  const c = client(mediu(s, d), { laFormular: () => DA });
  try {
    await c.gata;
    await c.cere('tools/list');
    await c.unealta('search_threads', {});
    await c.unealta('send_message', { to: ['dan@exemplu.test'], subject: 'x', body: 'y' });
    await c.unealta('nu_exista', {});
    s.expiraAccesul();
    await c.unealta('list_labels', {});
    s.retrage();
    await c.unealta('search_threads', {});
    assert.doesNotMatch(c.toate(), new RegExp(S.CANAR));
    assert.doesNotMatch(JSON.stringify(c.formulare), new RegExp(S.CANAR));
    assert.doesNotMatch(fs.readFileSync(path.join(d, 'stare.json'), 'utf8'), new RegExp(S.CANAR));
  } finally { await c.opreste(); await s.opreste(); }
});
