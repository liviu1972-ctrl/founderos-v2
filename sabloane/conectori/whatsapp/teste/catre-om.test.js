// WhatsApp personal: canalul către om (`server/catre-om.js`, §10, „Canalele către om”), cu clientul simulat, în foldere
// temporare. Mesajul pleacă doar în conversația omului cu sine, fără operație pregătită și fără acord; un „destinatar”
// pus în cerere nu schimbă nimic; trimiterea către alții rămâne pregătire + execuție. Componenta oprită pornește la cerere.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const CO = require('../server/catre-om.js');
const OP = require('../server/operatii-pregatite.js');
const componenta = require('../server/componenta.js');
const simulat = require('../server/client-simulat.js');
const locuri = require('../server/locuri.js');

const temporare = [];
test.after(() => { for (const d of temporare) fs.rmSync(d, { recursive: true, force: true, maxRetries: 40, retryDelay: 500 }); });

test('textul: numele asistentului personal în față și „Grabnic.” la cerere', () => {
  assert.equal(CO.textMesaj({ text: 'Bună', de: 'Ada', grabnic: true }), '*Grabnic.* *Ada:* Bună');
  assert.equal(CO.textMesaj({ text: 'Bună', de: 'A*d\na' }), '*A d a:* Bună');
  assert.equal(CO.textMesaj({ text: '**Dimineața** a mers, la 7:31.' }), '*Dimineața* a mers, la 7:31.', 'îngroșarea WhatsApp');
});

test('mesajul către om: componenta pornește la cerere, mesajul ajunge doar în conversația cu sine, o dată; un „catre” în cerere nu contează; nicio operație pregătită', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-v2-wa-om-'));
  temporare.push(dir);
  const env = CO.proba.mediu(dir);
  try {
    const r = await CO.trimite({ text: 'Rezumatul serii: 3 grupuri, 2 taskuri propuse.', de: 'Ada', catre: '40700000002@c.us' }, { env });
    assert.equal(r.unde, 'WhatsApp, în conversația ta cu tine');
    const p = await CO.proba.primite(env);
    // („Da, la ora 10.” e un mesaj vechi al omului, din conversația de probă)
    assert.deepEqual(p.filter((x) => /Rezumatul serii/.test(x.text)), [{ catre: 'om', text: '*Ada:* Rezumatul serii: 3 grupuri, 2 taskuri propuse.' }]);
    assert.deepEqual(await OP.lista({ env }), [], 'nicio operație pregătită');
    await assert.rejects(CO.trimite({ text: ' ' }, { env }), /Lipsește textul/);
  } finally { await CO.proba.opreste(env); }
});

test('componenta: catre_om trimite la contul propriu, nu la altcineva; operația nu e o unealtă MCP', async () => {
  const baza = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-wa-om-'));
  temporare.push(baza);
  const env = { ...process.env, FOUNDEROS_WHATSAPP_DIR: path.join(baza, 'privat') };
  locuri.scrieJson(locuri.aleOmului('proba', env).config, { limita_sincronizare: 50 });
  const client = simulat.creeaza(JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'whatsapp-simulat.json'), 'utf8')));
  const c = await componenta.porneste({ om: 'proba', env, clientDat: client });
  try {
    await require('../server/ipc.js').cere('proba', 'catre_om', { text: 'Pentru tine', catre: '40700000002@c.us' }, { env });
    assert.deepEqual(client.efecte.filter((e) => e.tip === 'trimis').map((e) => [e.catre, e.text]), [['40700000001@c.us', 'Pentru tine']]);
    assert.ok(!require('../server/server.js').UNELTE.some((u) => /catre|om$/.test(u.name)), 'nicio unealtă a modelului nu ajunge la ea');
  } finally { await c.opreste('proba'); }
});
