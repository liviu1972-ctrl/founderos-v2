// WhatsApp personal: trimiterea cu atașament. Istoric: 28 oct. 2026, orice poză sau fișier trimis cădea cu „Data passed
// to getter must include an id property (it's how we memoize) but got undefined”. Cauza (whatsapp-web.js#201922):
// `processMediaData` întoarce modelul MediaData cu câmpurile interne `__x_id` și `id`, pe care `sendMessage` le întinde
// peste id-ul mesajului nou. Aici: învelișul pus în pagină (`reparaMediaInPagina`), pe o pagină imitată; datele sunt
// inventate.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { reparaMediaInPagina } = require('../server/client-wwebjs.js');

// Un model ca MediaData: câmpuri proprii cu `__x_`, getter-e pe prototip, `toJSON()` cu atributele, inclusiv `id`.
class ModelFals {
  constructor() {
    this.__x_id = 'id-intern-al-modelului';
    this.__x_filehash = 'hash-fals';
    this.__x_type = 'image';
  }
  get id() { return this.__x_id; }
  get preview() { return 'previzualizare'; }
  get mediaHandle() { return null; }
  toJSON() { return { id: this.__x_id, filehash: this.__x_filehash, type: this.__x_type, mimetype: 'image/png' }; }
}

// Ce face `sendMessage` din biblioteca 1.34.7 cu rezultatul (Injected/Utils.js): îl întinde în mesaj după `id`.
function mesajCaBiblioteca(mediaOptions) {
  const content = mediaOptions.preview;
  return { id: 'id-mesaj-nou', body: content, type: 'chat', ...mediaOptions, ...(mediaOptions.toJSON ? mediaOptions.toJSON() : {}) };
}

function cuPagina(f) {
  const vechi = global.window;
  global.window = { WWebJS: { processMediaData: async () => new ModelFals() } };
  try { return f(global.window); } finally { if (vechi === undefined) delete global.window; else global.window = vechi; }
}

test('fără reparație: modelul îi suprascrie mesajului id-ul (eroarea din 28 oct.)', async () => {
  await cuPagina(async (w) => {
    const m = mesajCaBiblioteca(await w.WWebJS.processMediaData());
    assert.notStrictEqual(m.id, 'id-mesaj-nou');
    assert.ok('__x_id' in m);
  });
});

test('cu reparația: mesajul își păstrează id-ul, iar datele fișierului rămân', async () => {
  await cuPagina(async (w) => {
    assert.strictEqual(reparaMediaInPagina(), true);
    const m = mesajCaBiblioteca(await w.WWebJS.processMediaData());
    assert.strictEqual(m.id, 'id-mesaj-nou');
    assert.ok(!('__x_id' in m));
    assert.strictEqual(m.filehash, 'hash-fals');
    assert.strictEqual(m.__x_filehash, 'hash-fals');
    assert.strictEqual(m.mimetype, 'image/png');
    assert.strictEqual(m.body, 'previzualizare');
  });
});

test('reparația se pune o singură dată (biblioteca reinjectată primește din nou învelișul)', async () => {
  await cuPagina(async (w) => {
    reparaMediaInPagina();
    const primul = w.WWebJS.processMediaData;
    assert.strictEqual(reparaMediaInPagina(), true);
    assert.strictEqual(w.WWebJS.processMediaData, primul);
    w.WWebJS = { processMediaData: async () => new ModelFals() }; // pagina reîncărcată: biblioteca din nou, fără înveliș
    reparaMediaInPagina();
    assert.strictEqual(w.WWebJS.processMediaData.__founderos, true);
  });
});

test('o bibliotecă fără forma așteptată rămâne neatinsă', () => {
  cuPagina((w) => {
    delete w.WWebJS.processMediaData;
    assert.strictEqual(reparaMediaInPagina(), false);
    assert.strictEqual(w.WWebJS.processMediaData, undefined);
  });
});
