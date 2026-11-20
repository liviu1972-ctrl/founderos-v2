// Adaptorul whatsapp-web.js: starea după conectare. Un procent de încărcare venit după `ready` nu coboară starea
// (altfel componenta refuză trimiterile, deși WhatsApp merge); o deconectare reală o coboară. Biblioteca e una falsă,
// pusă într-un spațiu privat de probă.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const locuri = require('../server/locuri.js');

const ADAPTOR = path.join(__dirname, '..', 'server', 'client-wwebjs.js');

// Clasa își ține ultima instanță, ca testul să emită evenimentele în locul paginii WhatsApp Web.
const BIBLIOTECA_FALSA = `
class Client {
  constructor() { this.h = {}; this.pupPage = { evaluate: async () => null }; Client.ultim = this; }
  on(ev, f) { (this.h[ev] = this.h[ev] || []).push(f); }
  async emit(ev, ...a) { for (const f of this.h[ev] || []) await f(...a); }
  async attachEventListeners() {}
  async initialize() {}
  async destroy() {}
  async sendPresenceUnavailable() {}
}
class LocalAuth { constructor(o) { this.o = o; } }
module.exports = { Client, LocalAuth, MessageMedia: {} };
`;

test('client-wwebjs: procentul întârziat după conectare nu coboară starea; deconectarea o coboară', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-stare-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const env = { FOUNDEROS_WHATSAPP_DIR: path.join(dir, 'spatiu'), FOUNDEROS_WHATSAPP_CHROME: process.execPath };
  const lib = path.join(locuri.dirLib(env), 'node_modules', 'whatsapp-web.js');
  fs.mkdirSync(lib, { recursive: true });
  fs.writeFileSync(path.join(lib, 'index.js'), BIBLIOTECA_FALSA);

  // Lista locurilor Chrome se citește la încărcarea modulului, din mediul procesului.
  const prev = process.env.FOUNDEROS_WHATSAPP_CHROME;
  process.env.FOUNDEROS_WHATSAPP_CHROME = process.execPath;
  delete require.cache[require.resolve(ADAPTOR)];
  const { creeaza } = require(ADAPTOR);
  if (prev === undefined) delete process.env.FOUNDEROS_WHATSAPP_CHROME; else process.env.FOUNDEROS_WHATSAPP_CHROME = prev;

  const c = creeaza({ om: 'proba', env });
  const client = require(lib).Client.ultim;
  assert.ok(client, 'clientul fals nu a fost creat');
  const stari = [];
  c.on('stare', (s) => stari.push(s));

  await client.emit('authenticated');
  await client.emit('loading_screen', 50);
  assert.strictEqual(c.stare(), 'se_incarca_50%');
  await client.emit('ready');
  assert.strictEqual(c.stare(), 'conectat');
  await client.emit('loading_screen', 99); // semnalul întârziat din 27 oct. 2026
  assert.strictEqual(c.stare(), 'conectat');
  await client.emit('disconnected', 'NAVIGATION');
  assert.strictEqual(c.stare(), 'deconectat');
  await client.emit('loading_screen', 30); // o reconectare reală își arată din nou procentul
  assert.strictEqual(c.stare(), 'se_incarca_30%');
  assert.deepStrictEqual(stari.slice(0, 3), ['autentificat', 'se_incarca_50%', 'conectat']);
});
