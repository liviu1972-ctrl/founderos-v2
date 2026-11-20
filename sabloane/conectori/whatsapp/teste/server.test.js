// WhatsApp personal: serverul MCP și comanda omului, cap la cap, cu clientul simulat. Din v1 (`tests/whatsapp-server.test.js`),
// adaptat la v2 (pachetul 18): uneltele în engleză, componenta pornită de server la prima cerere și oprită după
// inactivitate, fără „cine sunt” și fără frână. Cheia-capcană a rețetei: cheia canalului nu apare în nicio ieșire.
// Totul în foldere temporare; nimic nu se conectează la WhatsApp.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const SERVER = path.join(__dirname, '..', 'server', 'server.js');
const UNEALTA = path.join(__dirname, '..', 'server', 'whatsapp.js');
const FIXTURE = path.join(__dirname, 'fixtures', 'whatsapp-simulat.json');
const asteapta = (ms) => new Promise((r) => setTimeout(r, ms));

const temporare = [];
test.after(() => { for (const d of temporare) fs.rmSync(d, { recursive: true, force: true, maxRetries: 40, retryDelay: 500 }); });

function mediu() {
  const baza = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-v2-wa-'));
  temporare.push(baza);
  const env = { ...process.env, FOUNDEROS_WHATSAPP_DIR: path.join(baza, 'profil'), FOUNDEROS_DEPENDENTE: path.join(baza, 'profil', '_lib'), FOUNDEROS_WHATSAPP_SIMULAT: FIXTURE };
  const unealta = (...args) => {
    const r = spawnSync(process.execPath, [UNEALTA, ...args], { env, encoding: 'utf8', timeout: 90000 });
    return { cod: r.status, iesire: `${r.stdout}${r.stderr}` };
  };
  const cont = path.join(baza, 'profil', 'cont');
  return { baza, env, unealta, cont };
}

// Un client MCP minimal: trimite cereri JSON-RPC și așteaptă răspunsul cu același id.
function clientMcp(m) {
  const p = spawn(process.execPath, [SERVER], { env: m.env, stdio: ['pipe', 'pipe', 'pipe'] });
  let tampon = '';
  let tot = '';
  const asteptate = new Map();
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', (b) => {
    tampon += b;
    tot += b;
    let i;
    while ((i = tampon.indexOf('\n')) >= 0) {
      const r = JSON.parse(tampon.slice(0, i));
      tampon = tampon.slice(i + 1);
      if (asteptate.has(r.id)) { asteptate.get(r.id)(r); asteptate.delete(r.id); }
    }
  });
  p.stderr.on('data', (b) => { tot += b; });
  let id = 0;
  const cere = (method, params = {}) => new Promise((rezolva) => { const k = ++id; asteptate.set(k, rezolva); p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: k, method, params })}\n`); });
  const unealta = async (name, args = {}) => {
    const r = await cere('tools/call', { name, arguments: args });
    return { eroare: Boolean(r.result.isError), text: r.result.content.filter((x) => x.type === 'text').map((x) => x.text).join('\n'), continut: r.result.content };
  };
  return { cere, unealta, iesire: () => tot, inchide: () => p.kill() };
}

test('serverul MCP: uneltele în engleză, verb_substantiv; componenta pornește la prima cerere; citirea și pregătirea prin ea', async () => {
  const m = mediu();
  assert.match(m.unealta('stare').iesire, /componenta: oprită/);
  const c = clientMcp(m);
  try {
    const init = await c.cere('initialize', { protocolVersion: '2025-06-18' });
    assert.equal(init.result.serverInfo.name, 'whatsapp');
    const lista = await c.cere('tools/list');
    assert.deepEqual(lista.result.tools.map((x) => x.name), ['get_status', 'list_chats', 'read_messages', 'search_messages', 'get_contact', 'get_attachment', 'get_history', 'list_prepared', 'prepare_operation', 'cancel_operation', 'execute_operation']);
    assert.deepEqual(lista.result.tools.find((x) => x.name === 'execute_operation').inputSchema.required, ['aprobare', 'id']);
    // componenta e oprită: serverul o pornește (modul „la cerere”)
    let r = await c.unealta('get_status');
    assert.equal(r.eroare, false, r.text);
    assert.match(r.text, /"mod": "la-cerere"/);
    assert.ok(fs.existsSync(path.join(m.cont, 'conexiune.json')));
    r = await c.unealta('read_messages', { conversatie: '40700000002@c.us' });
    assert.equal(r.eroare, false, r.text);
    assert.match(r.text, /ne vedem mâine la ședință/);
    r = await c.unealta('search_messages', { text: 'ședință' });
    assert.match(r.text, /40700000002@c\.us/);
    r = await c.unealta('list_chats');
    assert.match(r.text, /Contact Unu/);
    r = await c.unealta('prepare_operation', { operatie: 'trimite', catre: 'Contact Unu', text: 'Salut' });
    assert.match(r.text, /^Operația e pregătită, NU executată\.\n\n```\nWhatsApp: trimiterea unui mesaj\nCătre: „Contact Unu”, numărul \+40 700 000 002\n/);
    assert.match(r.text, /execute_operation/);
    const id = /wa-[a-z0-9]{8}/.exec(r.text)[0];
    // fără blocul arătat omului, execuția e refuzată de componentă
    r = await c.unealta('execute_operation', { id });
    assert.equal(r.eroare, true);
    assert.match(r.text, /exact cum a fost pregătită|lipsește „aprobare”/);
    r = await c.unealta('get_attachment', { mesaj: 'm-005' });
    assert.match(r.text, /Oferta de probă 42/);
    r = await c.unealta('nimic');
    assert.match(r.text, /unealtă necunoscută/);
    // cheia canalului nu apare în ieșirea serverului și nici în starea arătată omului
    const cheie = JSON.parse(fs.readFileSync(path.join(m.cont, 'conexiune.json'), 'utf8')).cheie;
    assert.ok(!c.iesire().includes(cheie));
    const s = m.unealta('stare');
    assert.match(s.iesire, /componenta: pornită \(simulat/);
    assert.ok(!s.iesire.includes(cheie));
  } finally {
    c.inchide();
    m.unealta('opreste');
  }
  assert.equal(fs.existsSync(path.join(m.cont, 'conexiune.json')), false);
});

test('modul „la cerere”: componenta se oprește singură după inactivitate, iar serverul o pornește din nou', async () => {
  const m = mediu();
  fs.mkdirSync(m.cont, { recursive: true });
  fs.writeFileSync(path.join(m.cont, 'config.json'), JSON.stringify({ inactivitate_minute: 0.03 })); // ~2 secunde
  const c = clientMcp(m);
  try {
    assert.equal((await c.unealta('get_status')).eroare, false);
    let oprita = false;
    for (let i = 0; i < 40 && !oprita; i++) { await asteapta(250); oprita = !fs.existsSync(path.join(m.cont, 'conexiune.json')); }
    assert.ok(oprita, 'componenta s-a oprit după inactivitate');
    assert.match(fs.readFileSync(path.join(m.cont, 'componenta.log'), 'utf8'), /"motiv":"inactivitate"/);
    const r = await c.unealta('list_chats');
    assert.equal(r.eroare, false, r.text);
  } finally {
    c.inchide();
    m.unealta('opreste');
  }
});

test('whatsapp.js: starea fără bibliotecă spune ce lipsește; asocierea nu pornește fără ea; o comandă necunoscută e refuzată', () => {
  const m = mediu();
  let r = m.unealta('stare');
  assert.match(r.iesire, /neinstalată/);
  r = m.unealta('asociaza');
  assert.notEqual(r.cod, 0);
  assert.match(r.iesire, /conector\.js instaleaza whatsapp/);
  r = m.unealta('trimite');
  assert.match(r.iesire, /comandă necunoscută/);
});
