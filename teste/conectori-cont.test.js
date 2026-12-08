'use strict';
// Conectorii din contul Claude (8 dec.; nucleu/conectori-cont.js; §7, §10, §13; S149): sursa e `claude mcp list`, ținută
// într-un fișier al programului și reîmprospătată în fundal cel mult o dată pe oră, fără s-o aștepte nimeni; apoi
// câmpul vechi `claudeAiMcpEverConnected`; fără nicio sursă, „nu știu”. Claude Code e o comandă falsă
// (`claude-mcp-fals.js`): niciun test nu-l cheamă de adevărat.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const K = require('../nucleu/conectori-cont');
const C = require('../nucleu/conectori');

const FALS = path.join(__dirname, 'claude-mcp-fals.js');
const ORA = 60 * 60 * 1000;
const mediu = (extra = {}) => {
  const d = temp('fos-cont-');
  return { ...process.env, FOUNDEROS_CONECTORI_CONT: path.join(d, 'stare', 'conectori-cont.json'), FOUNDEROS_CLAUDE_MCP: FALS, FALS_MCP_JURNAL: path.join(d, 'apeluri.jsonl'), ...extra };
};
const apeluri = (env) => (fs.existsSync(env.FALS_MCP_JURNAL) ? fs.readFileSync(env.FALS_MCP_JURNAL, 'utf8').split('\n').filter(Boolean).map(JSON.parse) : []);
const citesteFisier = (env) => JSON.parse(fs.readFileSync(env.FOUNDEROS_CONECTORI_CONT, 'utf8'));
const GMAIL = { forma: 'cont', cont: 'claude.ai Gmail', server: 'claude_ai_Gmail' };
const CANVA = { forma: 'cont', cont: 'claude.ai Canva', server: 'claude_ai_Canva' };
const DRIVE = { forma: 'cont', cont: 'claude.ai Google Drive', server: 'claude_ai_Google_Drive' };

test('ieșirea comenzii: √ și ✓ → legat, „Needs authentication” → de reconectat, „Failed to connect” → legat în cont; rândurile fără „claude.ai” se sar', () => {
  const iesire = [
    'Checking MCP server health...',
    '',
    'claude.ai Google Calendar: https://calendar.example/mcp - √ Connected',
    'claude.ai Gmail: https://gmail.example/mcp - ✓ Connected\r',
    'claude.ai Canva: https://canva.example/mcp - ! Needs authentication',
    'claude.ai Google Drive: https://drive.example/mcp - ✗ Failed to connect',
    'whatsapp: node C:\\founderos\\program\\conector.js porneste C:\\x - ✓ Connected',
    'registru: node server.js - ✗ Failed to connect',
  ].join('\n');
  assert.deepStrictEqual(K.parseaza(iesire), {
    'claude.ai Google Calendar': 'legat', 'claude.ai Gmail': 'legat', 'claude.ai Canva': 'de_reconectat', 'claude.ai Google Drive': 'legat',
  });
  assert.deepStrictEqual(K.parseaza('No MCP servers configured. Use `claude mcp add` to add a server.'), {});
  assert.deepStrictEqual(K.parseaza(''), {});
});

test('primul mesaj al unei sesiuni: connected → legat, needs-auth → de reconectat; pending și failed păstrează ce se știa; fără conectori din cont, nimic', () => {
  assert.deepStrictEqual(K.dinServere([
    { name: 'claude.ai Gmail', status: 'connected' }, { name: 'claude.ai Canva', status: 'needs-auth' },
    { name: 'claude.ai Google Calendar', status: 'pending' }, { name: 'claude.ai Google Drive', status: 'failed' }, { name: 'registru', status: 'connected' },
  ], { 'claude.ai Google Drive': 'de_reconectat' }), {
    'claude.ai Gmail': 'legat', 'claude.ai Canva': 'de_reconectat', 'claude.ai Google Calendar': 'legat', 'claude.ai Google Drive': 'de_reconectat',
  });
  assert.strictEqual(K.dinServere([{ name: 'registru', status: 'connected' }]), null);
  assert.strictEqual(K.dinServere(undefined), null);
  const env = mediu();
  assert.strictEqual(K.dinSesiune([{ name: 'registru', status: 'connected' }], { env }), null);
  assert.ok(!fs.existsSync(env.FOUNDEROS_CONECTORI_CONT), 'o sesiune fără conectori din cont nu scrie nimic');
  K.dinSesiune([{ name: 'claude.ai Gmail', status: 'connected' }], { env });
  assert.deepStrictEqual([citesteFisier(env).sursa, K.citeste(env).conectori], ['sesiune', { 'claude.ai Gmail': 'legat' }]);
});

test('ordinea surselor: fișierul programului, apoi câmpul vechi, apoi „nu știu”; un conector propriu, după mcpServers', () => {
  const fisier = { conectoriCont: { la: '2026-12-08T09:00:00.000Z', conectori: { 'claude.ai Gmail': 'legat', 'claude.ai Canva': 'de_reconectat' } } };
  const vechi = { claudeAiMcpEverConnected: ['claude.ai Google Drive', 'claude.ai Gmail'] };
  // întâi fișierul: Drive-ul din câmpul vechi (scos din cont) nu mai e legat
  assert.deepStrictEqual([GMAIL, CANVA, DRIVE].map((p) => C.stareConector(p, { ...vechi, ...fisier })), ['legat', 'de_reconectat', null]);
  // fără fișier, câmpul vechi
  assert.deepStrictEqual([GMAIL, CANVA, DRIVE].map((p) => C.stareConector(p, vechi)), ['legat', null, 'legat']);
  // fără nimic, „nu știu”
  assert.deepStrictEqual([GMAIL, CANVA].map((p) => C.stareConector(p, {})), ['nu_stiu', 'nu_stiu']);
  // `conectat` rămâne boolean: doar cel legat
  assert.deepStrictEqual([C.conectat(GMAIL, fisier), C.conectat(CANVA, fisier), C.conectat(GMAIL, {})], [true, false, false]);
  assert.deepStrictEqual([C.nuLipseste(GMAIL, {}), C.nuLipseste(CANVA, fisier)], [true, false]);
  const propriu = { forma: 'propriu', server: 'registru' };
  assert.deepStrictEqual([C.stareConector(propriu, { mcpServers: { registru: {} } }), C.stareConector(propriu, {})], ['legat', null]);
});

test('configClaude citește fișierul programului lângă configurația Claude; fără el, câmpul vechi', () => {
  const d = temp('fos-cont-config-');
  const salvat = { FOUNDEROS_CLAUDE_CONFIG: process.env.FOUNDEROS_CLAUDE_CONFIG, FOUNDEROS_CONECTORI_CONT: process.env.FOUNDEROS_CONECTORI_CONT, FOUNDEROS_CLAUDE_MCP: process.env.FOUNDEROS_CLAUDE_MCP };
  try {
    delete process.env.FOUNDEROS_CONECTORI_CONT; delete process.env.FOUNDEROS_CLAUDE_MCP;
    process.env.FOUNDEROS_CLAUDE_CONFIG = path.join(d, 'claude.json');
    fs.writeFileSync(process.env.FOUNDEROS_CLAUDE_CONFIG, JSON.stringify({ claudeAiMcpEverConnected: ['claude.ai Slack'], mcpServers: { registru: {} } }));
    assert.strictEqual(K.fisier(), path.join(d, 'conectori-cont.json'));
    let c = C.configClaude();
    assert.deepStrictEqual([c.conectoriCont, C.stareConector(GMAIL, c)], [null, null]);
    fs.writeFileSync(path.join(d, 'conectori-cont.json'), JSON.stringify({ la: new Date().toISOString(), sursa: 'claude mcp list', conectori: { 'claude.ai Gmail': 'legat', 'claude.ai X': 'altceva' } }));
    c = C.configClaude();
    assert.deepStrictEqual([c.conectoriCont.conectori, C.stareConector(GMAIL, c), !!c.mcpServers.registru], [{ 'claude.ai Gmail': 'legat' }, 'legat', true]);
    // un fișier doar cu încercarea (comanda n-a mers încă) nu e o sursă
    fs.writeFileSync(path.join(d, 'conectori-cont.json'), JSON.stringify({ incercat_la: new Date().toISOString() }));
    assert.strictEqual(C.configClaude().conectoriCont, null);
  } finally { for (const [k, v] of Object.entries(salvat)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
});

test('„nu știu” fără sursă: rândul de pornire tace; cu fișierul, lipsa se spune', () => {
  const roluri = [{ nume: 'Asistent', capacitati: ['email', 'calendar'] }];
  const pachete = C.alProgramului();
  assert.deepStrictEqual(C.capacitatiLipsa(roluri, pachete, {}), []);
  assert.strictEqual(C.textLipsa(C.capacitatiLipsa(roluri, pachete, {}), '/p'), '');
  const cu = { conectoriCont: { conectori: { 'claude.ai Gmail': 'legat' } } };
  assert.deepStrictEqual(C.capacitatiLipsa(roluri, pachete, cu).map((x) => x.capacitate), ['calendar']);
});

test('reîmprospătarea: fișierul vechi sau lipsă o pornește fără s-o aștepte; proaspăt sau încercat de curând, nu', () => {
  const acum = Date.parse('2026-12-08T10:00:00.000Z');
  const env = mediu();
  const pornite = [];
  const porneste = (e) => pornite.push(e.FOUNDEROS_CONECTORI_CONT);
  // fără fișier: pornită, cu încercarea notată întâi
  assert.strictEqual(K.reimprospateazaInFundal({ env, acum, porneste }), true);
  assert.deepStrictEqual(pornite, [env.FOUNDEROS_CONECTORI_CONT]);
  assert.strictEqual(citesteFisier(env).incercat_la, new Date(acum).toISOString());
  // a doua sesiune, peste un minut: nu încă o dată
  assert.strictEqual(K.reimprospateazaInFundal({ env, acum: acum + 60000, porneste }), false);
  // proaspăt (citit acum 10 minute): nu
  fs.writeFileSync(env.FOUNDEROS_CONECTORI_CONT, JSON.stringify({ la: new Date(acum - 10 * 60000).toISOString(), conectori: {} }));
  assert.strictEqual(K.reimprospateazaInFundal({ env, acum, porneste }), false);
  // vechi de peste o oră: da, iar ce era rămâne de citit până vine răspunsul
  fs.writeFileSync(env.FOUNDEROS_CONECTORI_CONT, JSON.stringify({ la: new Date(acum - ORA - 1).toISOString(), conectori: { 'claude.ai Gmail': 'legat' } }));
  assert.strictEqual(K.reimprospateazaInFundal({ env, acum, porneste }), true);
  assert.strictEqual(pornite.length, 2);
  assert.deepStrictEqual(K.citeste(env).conectori, { 'claude.ai Gmail': 'legat' });
  // sub `node --test`, fără comanda falsă, Claude Code nu se cheamă deloc
  const fara = { ...env, FOUNDEROS_CLAUDE_MCP: '', NODE_TEST_CONTEXT: 'child' };
  fs.writeFileSync(env.FOUNDEROS_CONECTORI_CONT, '{}');
  assert.strictEqual(K.reimprospateazaInFundal({ env: fara, acum, porneste }), false);
  assert.strictEqual(K.comanda(fara), null);
  // sub `node --test`, fără niciun loc numit, nu e niciun fișier: profilul adevărat nu se atinge
  assert.strictEqual(K.fisier({ NODE_TEST_CONTEXT: 'child' }), null);
});

test('comanda rulată: ieșirea ei ajunge în fișier; o comandă care cade sau nu dă o listă lasă fișierul cum era', () => {
  const env = mediu();
  assert.deepStrictEqual(K.reimprospateaza({ env }), { 'claude.ai Google Calendar': 'legat', 'claude.ai Gmail': 'legat', 'claude.ai Canva': 'de_reconectat' });
  assert.deepStrictEqual(apeluri(env), [['mcp', 'list']]);
  const o = citesteFisier(env);
  assert.strictEqual(o.sursa, 'claude mcp list');
  assert.strictEqual(K.reimprospateaza({ env: { ...env, FALS_MCP_COD: '1' } }), null);
  assert.strictEqual(K.reimprospateaza({ env: { ...env, FALS_MCP_IESIRE: '{"type":"result","result":"nu e o listă"}' } }), null);
  assert.deepStrictEqual(citesteFisier(env), o, 'neschimbat');
  // un cont fără niciun conector: lista goală e o citire bună
  assert.deepStrictEqual(K.reimprospateaza({ env: { ...env, FALS_MCP_IESIRE: 'No MCP servers configured. Use `claude mcp add` to add a server.' } }), {});
  assert.deepStrictEqual(K.citeste(env).conectori, {});
});

test('în fundal, pe bune: procesul detașat rulează comanda și scrie fișierul, iar cel care a pornit-o nu așteaptă', { timeout: 90000 }, async () => {
  const env = mediu();
  const t0 = Date.now();
  assert.strictEqual(K.reimprospateazaInFundal({ env }), true);
  assert.ok(Date.now() - t0 < 2000, 'pornirea nu așteaptă comanda');
  // până la un minut: în suita întreagă, cu sute de procese deodată, pornirea detașată a trecut uneori de 20 de secunde
  for (let i = 0; i < 300 && !(K.citeste(env)); i++) await new Promise((r) => setTimeout(r, 200));
  assert.deepStrictEqual(K.citeste(env).conectori, { 'claude.ai Google Calendar': 'legat', 'claude.ai Gmail': 'legat', 'claude.ai Canva': 'de_reconectat' });
});
