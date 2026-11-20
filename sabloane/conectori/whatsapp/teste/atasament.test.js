// WhatsApp personal: descărcarea atașamentelor. Istoric: 27 oct. 2026, unealta `atasament` întorcea mereu „Eroare: r”.
// Cauza (whatsapp-web.js#201908, #5744): managerul de descărcare al WhatsApp Web refuză acum o poză cerută fără `mimetype`
// („InvalidMediaFileType”, minificat „r”) și cade fără obiectul de măsurare `downloadQpl` („reading 'addAnnotations'”).
// Pagina imitată de aici se poartă la fel. Biblioteca și pagina sunt imitate; datele sunt inventate.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const locuri = require('../server/locuri.js');
const pagina = require('../server/citire-pagina.js');

const ADAPTOR = path.join(__dirname, '..', 'server', 'client-wwebjs.js');
const ID = 'false_' + '120363000000000009@g.us' + '_AC0000000000000000000000000000AA_' + '900000000000001@lid';
const POZA = Buffer.from('octeti-de-proba-ai-unei-poze');

const BIBLIOTECA_FALSA = `
class Client {
  constructor() { this.h = {}; this.pupPage = { evaluate: async () => null }; Client.ultim = this; }
  on(ev, f) { (this.h[ev] = this.h[ev] || []).push(f); }
  async attachEventListeners() {}
  async initialize() {}
  async destroy() {}
  async getMessageById() { return null; }
}
class LocalAuth { constructor(o) { this.o = o; } }
module.exports = { Client, LocalAuth, MessageMedia: {} };
`;

function clientul(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-atas-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const env = { FOUNDEROS_WHATSAPP_DIR: path.join(dir, 'spatiu'), FOUNDEROS_WHATSAPP_CHROME: process.execPath };
  const lib = path.join(locuri.dirLib(env), 'node_modules', 'whatsapp-web.js');
  fs.mkdirSync(lib, { recursive: true });
  fs.writeFileSync(path.join(lib, 'index.js'), BIBLIOTECA_FALSA);
  const prev = process.env.FOUNDEROS_WHATSAPP_CHROME;
  process.env.FOUNDEROS_WHATSAPP_CHROME = process.execPath;
  delete require.cache[require.resolve(ADAPTOR)];
  const { creeaza } = require(ADAPTOR);
  if (prev === undefined) delete process.env.FOUNDEROS_WHATSAPP_CHROME; else process.env.FOUNDEROS_WHATSAPP_CHROME = prev;
  const c = creeaza({ om: 'proba', env });
  return { c, bib: require(lib).Client.ultim };
}

// Pagina imitată: `evaluate` rulează funcția cu un `window` fals, ca puppeteer în pagină. `memorie` imită
// `WAWebMediaInMemoryBlobCache` (fișierele deja descărcate de pagină, după filehash).
function paginaImitata({ manager, memorie = new Map() } = {}, mesaje = []) {
  const msgs = new Map(mesaje.map((x) => [x.idText, x]));
  const module = {
    WAWebCollections: { Msg: { get: (id) => msgs.get(id) } },
    WAWebMediaInMemoryBlobCache: { InMemoryMediaBlobCache: { get: (fh) => memorie.get(fh) } },
    ...(manager ? { WAWebDownloadManager: { downloadManager: manager } } : {}),
  };
  const win = { require: (n) => { if (!(n in module)) throw new Error(`modulul ${n} lipsește`); return module[n]; } };
  return async (fn, ...args) => {
    global.window = win;
    try { return await fn(...args); } finally { delete global.window; }
  };
}
const blobDin = (buf) => ({ arrayBuffer: async () => new Uint8Array(buf).buffer });
const mesajPoza = (extra = {}) => ({ idText: ID, type: 'image', mimetype: 'image/jpeg', directPath: '/v/x', mediaKey: 'k', encFilehash: 'e', filehash: 'f', mediaData: { mediaStage: 'RESOLVED' }, ...extra });

// Managerul ca pe WhatsApp Web de azi: cere `downloadQpl` (cu addAnnotations/addPoint) și un tip de fișier potrivit.
function managerCaAzi(apeluri = []) {
  return {
    downloadAndMaybeDecrypt: async (o) => {
      apeluri.push(o);
      o.downloadQpl.addAnnotations({ x: 1 }).addPoint('start'); // fără downloadQpl: TypeError „reading 'addAnnotations'”
      const tip = o.mimetype || 'application/octet-stream';
      if (o.type === 'image' && !/^image\//.test(tip)) { const e = new Error(`Unexpected mimetype ${tip} for media type image`); e.name = 'InvalidMediaFileType'; throw e; }
      return new Uint8Array(POZA).buffer;
    },
  };
}
const managerCade = { downloadAndMaybeDecrypt: async () => { throw new Error('r'); } };
const biblioteca17 = { hasMedia: true, type: 'image', downloadMedia: async () => { throw new Error('r'); } }; // 1.34.7: fără mimetype

test('atasament: pe WhatsApp Web de azi, managerul primește tipul și obiectul de măsurare și aduce poza', async (t) => {
  const { c, bib } = clientul(t);
  let bibChemata = false;
  bib.getMessageById = async () => ({ ...biblioteca17, downloadMedia: async () => { bibChemata = true; throw new Error('r'); } });
  const apeluri = [];
  bib.pupPage.evaluate = paginaImitata({ manager: managerCaAzi(apeluri) }, [mesajPoza()]);
  const r = await c.descarcaMedia(ID);
  assert.strictEqual(r.tip, 'image/jpeg');
  assert.strictEqual(r.octeti, POZA.length);
  assert.deepStrictEqual(Buffer.from(r.date, 'base64'), POZA);
  assert.strictEqual(r.via, 'pagina:manager');
  assert.strictEqual(apeluri[0].mimetype, 'image/jpeg');
  assert.strictEqual(apeluri[0].directPath, '/v/x');
  assert.strictEqual(bibChemata, false, 'biblioteca e doar rezervă: nu se cheamă când pagina reușește');
});

test('atasament: o poză fără tip în mesaj primește tipul obișnuit (image/jpeg), ca managerul să n-o refuze', async () => {
  const apeluri = [];
  const r = await paginaImitata({ manager: managerCaAzi(apeluri) }, [mesajPoza({ mimetype: undefined })])(pagina.descarca, ID);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(apeluri[0].mimetype, 'image/jpeg');
  assert.strictEqual(r.tip, 'image/jpeg');
});

test('atasament: obiectul de măsurare răspunde și la metode noi, fără să se dea drept promisiune', async () => {
  let qpl;
  const manager = { downloadAndMaybeDecrypt: async (o) => { qpl = o.downloadQpl; o.downloadQpl.addAnnotations().addPoint().endSuccess().metodaNoua(1); return new Uint8Array(POZA).buffer; } };
  const r = await paginaImitata({ manager }, [mesajPoza()])(pagina.descarca, ID);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(qpl.then, undefined);
  assert.strictEqual(String(qpl), '[qpl]');
});

test('atasament: un fișier deja în memoria paginii se ia de acolo, fără manager (fără rețea)', async () => {
  const apeluri = [];
  const memorie = new Map([['f', blobDin(POZA)]]);
  const r = await paginaImitata({ manager: managerCaAzi(apeluri), memorie }, [mesajPoza()])(pagina.descarca, ID);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.via, 'memorie-la început');
  assert.strictEqual(apeluri.length, 0);
});

test('atasament: dacă managerul cade, pagina descarcă singură (ca la apăsare) și fișierul se ia din obiectul media', async () => {
  const opt = [];
  const mesaj = mesajPoza();
  mesaj.downloadMedia = async (o) => { opt.push(o); mesaj.mediaObject = { filehash: 'f', mediaBlob: { forceToBlob: async () => blobDin(POZA) } }; };
  const r = await paginaImitata({ manager: managerCade }, [mesaj])(pagina.descarca, ID);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.via, 'obiect-după descărcarea paginii');
  assert.deepStrictEqual(opt, [{ downloadEvenIfExpensive: true, rmrReason: 1, isUserInitiated: true }]);
  assert.match(r.date, /^[A-Za-z0-9+/=]+$/);
});

test('atasament: dacă pică și pagina, și biblioteca, eroarea spune ce a spus fiecare pas, nu doar „r”', async (t) => {
  const { c, bib } = clientul(t);
  bib.getMessageById = async () => biblioteca17;
  const mesaj = mesajPoza({ mediaData: { mediaStage: 'ERROR_UNKNOWN' }, downloadMedia: async () => { throw new Error('r'); } });
  bib.pupPage.evaluate = paginaImitata({ manager: managerCade }, [mesaj]);
  await assert.rejects(c.descarcaMedia(ID), (e) => {
    assert.match(e.message, /pagina: fișierul nu s-a putut descărca din pagină/);
    assert.match(e.message, /nimic în memoria paginii la început \(etapa ERROR_UNKNOWN\)/);
    assert.match(e.message, /managerul de descărcare: Error: r/);
    assert.match(e.message, /descărcarea paginii: Error: r/);
    assert.match(e.message, /biblioteca: Error: r \(mesaj intern/);
    return true;
  });
});

test('atasament: pagina cade, biblioteca (o versiune reparată) preia ca rezervă', async (t) => {
  const { c, bib } = clientul(t);
  bib.getMessageById = async () => ({ hasMedia: true, type: 'image', downloadMedia: async () => ({ filename: null, mimetype: 'image/jpeg', data: POZA.toString('base64') }) });
  bib.pupPage.evaluate = async () => { throw 'boom'; }; // eslint-disable-line no-throw-literal
  const r = await c.descarcaMedia(ID);
  assert.strictEqual(r.via, 'biblioteca');
  assert.strictEqual(r.octeti, POZA.length);
});

test('atasament: o valoare aruncată care nu e Error (un șir) se vede cu tot cu tip', async (t) => {
  const { c, bib } = clientul(t);
  bib.getMessageById = async () => ({ hasMedia: true, type: 'image', downloadMedia: async () => { throw 'r'; } }); // eslint-disable-line no-throw-literal
  bib.pupPage.evaluate = async () => { throw 'boom'; }; // eslint-disable-line no-throw-literal
  await assert.rejects(c.descarcaMedia(ID), /pagina: string „boom”.*biblioteca: string „r”/);
});

test('atasament: fișier expirat (404, sau telefonul îl reîncarcă) dă un motiv pe înțeles', async () => {
  const cade404 = { downloadAndMaybeDecrypt: async () => { const e = new Error('r'); e.status = 404; throw e; } };
  const r = await paginaImitata({ manager: cade404 }, [mesajPoza()])(pagina.descarca, ID);
  assert.strictEqual(r.ok, false);
  assert.ok(r.diag.some((d) => /404; atașament expirat/.test(d)));
  const re = await paginaImitata({ manager: managerCaAzi() }, [mesajPoza({ mediaData: { mediaStage: 'REUPLOADING' } })])(pagina.descarca, ID);
  assert.match(re.motiv, /expirat pe server/);
});

test('atasament: fără mesaj în bibliotecă, pagina îl găsește singură; un mesaj fără fișier rămâne refuzat', async (t) => {
  const { c, bib } = clientul(t);
  bib.getMessageById = async () => null;
  bib.pupPage.evaluate = paginaImitata({ manager: managerCaAzi() }, [mesajPoza()]);
  assert.strictEqual((await c.descarcaMedia(ID)).octeti, POZA.length);
  bib.getMessageById = async () => ({ hasMedia: false, type: 'chat' });
  await assert.rejects(c.descarcaMedia(ID), /nu are atașament/);
  bib.getMessageById = async () => null;
  bib.pupPage.evaluate = paginaImitata({ manager: managerCaAzi() }, [{ idText: ID, type: 'chat' }]);
  await assert.rejects(c.descarcaMedia(ID), /^Error: mesajul nu are atașament$/);
});

test('citire-pagina.descarca: mesaj necunoscut sau id lipsă dau motiv clar; nicio cale nu trimite și nu marchează citit', async () => {
  const lipsa = await paginaImitata({ manager: managerCaAzi() }, [])(pagina.descarca, ID);
  assert.deepStrictEqual([lipsa.ok, lipsa.motiv], [false, 'mesajul nu e în WhatsApp Web']);
  const faraId = await paginaImitata({ manager: managerCaAzi() }, [])(pagina.descarca, null);
  assert.strictEqual(faraId.motiv, 'id-ul mesajului lipsește');
  const sursa = pagina.descarca.toString();
  assert.doesNotMatch(sursa, /sendSeen|sendMessage|markAsRead|sendReadReceipt|fetch\(|XMLHttpRequest|eval\(|new Function/);
});
