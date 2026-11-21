// WhatsApp personal: contractul operațiilor pregătite (§10; §19, 73), cu clientul simulat, în foldere temporare.
// Lista fără componentă pornită; executarea o singură dată, legată de bloc prin amprentă; anularea, și cu componenta
// oprită; pleacă exact textul pregătit. Cheia-capcană a rețetei: cheia canalului nu apare în niciun răspuns.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const OP = require('../server/operatii-pregatite.js');
const ipc = require('../server/ipc.js');

const temporare = [];
test.after(() => { for (const d of temporare) fs.rmSync(d, { recursive: true, force: true, maxRetries: 40, retryDelay: 500 }); });

test('operațiile pregătite: lista, executarea o singură dată, amprenta, anularea; pleacă exact textul pregătit', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-v2-wa-op-'));
  temporare.push(dir);
  const env = OP.proba.mediu(dir);
  try {
    assert.deepEqual(await OP.lista({ env }), []);
    const a = await OP.proba.pregateste(env, 'Mulțumesc, ne vedem joi.');
    const b = await OP.proba.pregateste(env, 'Al doilea răspuns');
    const c = await OP.proba.pregateste(env, 'Al treilea răspuns');
    const l = await OP.lista({ env });
    assert.deepEqual(l.map((x) => x.id), [a.id, b.id, c.id]);
    assert.deepEqual(Object.keys(l[0]).sort(), ['amprenta', 'conector', 'creata', 'expira', 'id', 'prezentare']);
    assert.equal(l[0].conector, 'whatsapp');
    assert.match(l[0].prezentare, /^WhatsApp: trimiterea unui mesaj\nCătre: „Contact Unu”, numărul \+40 700 000 002\n[\s\S]*Textul:\nMulțumesc, ne vedem joi\.$/);
    // amprenta altei operații: refuzat, nimic trimis
    await assert.rejects(OP.executa({ id: a.id, amprenta: b.amprenta }, { env }), (e) => e.cod === 'conflict');
    assert.deepEqual(await OP.executa({ id: a.id, amprenta: a.amprenta }, { env }), { id: a.id, stare: 'executata', deja: false });
    assert.deepEqual(await OP.executa({ id: a.id, amprenta: a.amprenta }, { env }), { id: a.id, stare: 'executata', deja: true }, 'a doua apăsare nu trimite a doua oară');
    assert.deepEqual(await OP.anuleaza({ id: c.id }, { env }), { id: c.id, stare: 'anulata' });
    await assert.rejects(OP.executa({ id: c.id, amprenta: c.amprenta }, { env }), /anulată/);
    assert.deepEqual((await OP.lista({ env })).map((x) => x.id), [b.id]);
    // ce a plecat în WhatsApp: doar textul aprobat
    const trimise = await ipc.cere('cont', 'mesaje', { conversatie: '40700000002@c.us', limita: 50 }, { env });
    const pregatite = ['Mulțumesc, ne vedem joi.', 'Al doilea răspuns', 'Al treilea răspuns'];
    assert.deepEqual(trimise.filter((m) => pregatite.includes(m.text)).map((m) => m.text), ['Mulțumesc, ne vedem joi.']);
    // anularea cu componenta oprită se scrie direct în operație
    await OP.proba.opreste(env);
    for (let i = 0; i < 40 && fs.existsSync(path.join(dir, 'profil', 'cont', 'conexiune.json')); i++) await new Promise((r) => setTimeout(r, 100));
    assert.deepEqual(await OP.anuleaza({ id: b.id }, { env }), { id: b.id, stare: 'anulata' });
    assert.deepEqual(await OP.lista({ env }), []);
    await assert.rejects(OP.executa({ id: 'wa-nuexista', amprenta: 'x' }, { env }), (e) => e.cod === 'inexistent');
    await assert.rejects(OP.executa({ id: '../x', amprenta: 'x' }, { env }), (e) => e.cod === 'validare');
  } finally {
    await OP.proba.opreste(env);
    for (let i = 0; i < 60 && fs.existsSync(path.join(dir, 'profil', 'cont', 'conexiune.json')); i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 500));
  }
});
