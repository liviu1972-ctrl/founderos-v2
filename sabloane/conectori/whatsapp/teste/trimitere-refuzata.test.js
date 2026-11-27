// Adaptorul whatsapp-web.js: un mesaj pe care WhatsApp Web îl pune în conversație, dar nu-l trimite (rămâne cu ceasul,
// `ack` 0), e o eroare, nu o trimitere (proba pe viu din 27 nov.: dimineața, seara și somnul, date drept trimise, n-au
// ajuns pe telefon). Biblioteca și pagina sunt false; datele sunt inventate.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const locuri = require('../server/locuri.js');

const ADAPTOR = path.join(__dirname, '..', 'server', 'client-wwebjs.js');
const NUMAR = '40700000031@c.us';
const LID = '900000000000031@lid';

// Clientul fals: `sendMessage` pune mesajul în „pagină” cu starea dată de test; `pupPage.evaluate` rulează funcția aici,
// pe fereastra imitată. `optiuni` ține ce i s-a cerut bibliotecii.
const BIBLIOTECA_FALSA = `
class Client {
  constructor() { this.h = {}; Client.ultim = this; this.pagina = []; this.optiuni = []; this.ackNou = 0; this.pupPage = { evaluate: async (f, ...a) => f(...a) }; }
  on(ev, f) { (this.h[ev] = this.h[ev] || []).push(f); }
  async attachEventListeners() {}
  async initialize() {}
  async destroy() {}
  async sendMessage(chatId, text, opt) {
    this.optiuni.push(opt);
    const m = { id: { _serialized: 'true_${LID}_3EB0' + this.pagina.length + '_out', fromMe: true, remote: { _serialized: '${LID}' } }, t: Math.floor(Date.now() / 1000), body: text, ack: this.ackNou };
    this.pagina.push(m);
    return undefined; // ca WhatsApp Web de acum: trimiterea nu întoarce mesajul
  }
}
class LocalAuth { constructor(o) { this.o = o; } }
module.exports = { Client, LocalAuth, MessageMedia: {} };
`;

function adaptor(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-refuz-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const env = { FOUNDEROS_WHATSAPP_DIR: path.join(dir, 'spatiu') };
  const lib = path.join(locuri.dirLib(env), 'node_modules', 'whatsapp-web.js');
  fs.mkdirSync(lib, { recursive: true });
  fs.writeFileSync(path.join(lib, 'index.js'), BIBLIOTECA_FALSA);
  const prev = { c: process.env.FOUNDEROS_WHATSAPP_CHROME, p: process.env.FOUNDEROS_WHATSAPP_PAS_ACK_MS };
  process.env.FOUNDEROS_WHATSAPP_CHROME = process.execPath;
  process.env.FOUNDEROS_WHATSAPP_PAS_ACK_MS = '5';
  delete require.cache[require.resolve(ADAPTOR)];
  const { creeaza } = require(ADAPTOR);
  for (const [k, v] of [['FOUNDEROS_WHATSAPP_CHROME', prev.c], ['FOUNDEROS_WHATSAPP_PAS_ACK_MS', prev.p]]) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  const c = creeaza({ om: 'proba', env });
  const client = require(lib).Client.ultim;
  // Pagina imitată: mesajele trimise de clientul fals; conversația cu numărul stă sub `@lid`.
  const wid = (s) => ({ _serialized: s });
  global.window = {
    require: (n) => ({ WAWebCollections: { Chat: { get: () => undefined }, Msg: { getModelsArray: () => client.pagina } }, WAWebWidFactory: { createWid: wid } })[n],
    WWebJS: { getChat: async (id) => (id === NUMAR ? { id: wid(LID) } : null) },
  };
  t.after(() => { delete global.window; });
  const evenimente = [];
  c.on('eveniment', (e) => evenimente.push(e));
  return { c, client, evenimente };
}

test('client-wwebjs: mesajul rămas cu ceasul (ack 0) e o eroare, cu ce are omul de făcut; nu se reîncearcă', async (t) => {
  const { c, client, evenimente } = adaptor(t);
  await assert.rejects(c.trimite(NUMAR, { text: 'Dimineața a mers' }), /WhatsApp n-a primit mesajul: a rămas pe calculator, cu ceasul.*whatsapp\.js asociaza/);
  assert.equal(client.pagina.length, 1, 'o singură trimitere');
  assert.equal(client.optiuni[0].waitUntilMsgSent, true, 'biblioteca așteaptă rezultatul trimiterii');
  assert.equal(client.optiuni[0].sendSeen, false);
  assert.ok(evenimente.some((e) => e.tip === 'trimitere_refuzata' && e.ack === 0));
});

test('client-wwebjs: mesajul ajuns la server (ack 1) e confirmat; unul care ajunge după o clipă la fel', async (t) => {
  const { c, client } = adaptor(t);
  client.ackNou = 1;
  assert.deepEqual(await c.trimite(NUMAR, { text: 'Seara a mers' }), { id: `true_${LID}_3EB00_out`, confirmat: true });
  client.ackNou = 0;
  const p = c.trimite(NUMAR, { text: 'Somnul a mers' });
  setTimeout(() => { client.pagina[1].ack = 2; }, 12);
  assert.deepEqual(await p, { id: `true_${LID}_3EB01_out`, confirmat: true });
});

test('client-wwebjs: un mesaj pe care pagina nu-l găsește rămâne neconfirmat, fără eroare (ca înainte)', async (t) => {
  const { c, client } = adaptor(t);
  client.sendMessage = async () => undefined; // nu pune nimic în pagină
  assert.deepEqual(await c.trimite(NUMAR, { text: 'Fără urmă' }), { id: null, confirmat: false });
});
