// WhatsApp personal: citirile așteaptă conexiunea și prima sincronizare de după pornire (incidentul din 23 nov.: procesul
// „Seara” a citit cât starea era „porneste”, a primit arhiva veche de o zi, fără niciun semn, iar „get_status” spunea
// „la zi”). Clientul simulat, cu conectarea întârziată sau fără conectare; date inventate, foldere temporare; nimic nu
// se conectează la WhatsApp.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const componenta = require('../server/componenta.js');
const ipc = require('../server/ipc.js');
const locuri = require('../server/locuri.js');
const simulat = require('../server/client-simulat.js');

const temporare = [];
test.after(() => { for (const d of temporare) fs.rmSync(d, { recursive: true, force: true }); });
const asteapta = (ms) => new Promise((r) => setTimeout(r, ms));

const GRUP = '120363000000000001@g.us';
const date = (o = {}) => ({
  eu: { id: '40700000000@c.us', nume: 'Eu' },
  contacte: [],
  conversatii: [{ id: GRUP, nume: 'Grupul de probă', grup: true, mesaje: [1, 2, 3].map((k) => ({ id: `m-${k}`, ts: 1795000000 + k, de_la: '40711111111@c.us', text: `mesajul de azi ${k}` })) }],
  ...o,
});

function mediu(config = null) {
  const baza = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-wa-astept-'));
  temporare.push(baza);
  const m = { baza, env: { ...process.env, FOUNDEROS_WHATSAPP_DIR: path.join(baza, 'privat') }, om: 'proba' };
  if (config) locuri.scrieJson(locuri.aleOmului(m.om, m.env).config, config);
  return m;
}

// Clientul simulat care stă în „porneste” `ms` milisecunde înainte de „conectat” (null: nu ajunge niciodată conectat).
function clientIntarziat(ms, d = date()) {
  const cl = simulat.creeaza(d);
  const pornesteSim = cl.porneste.bind(cl);
  const stareSim = cl.stare.bind(cl);
  let gata = false;
  cl.stare = () => (gata ? stareSim() : 'porneste');
  cl.porneste = async () => {
    if (ms == null) return;
    await asteapta(ms);
    gata = true;
    return pornesteSim();
  };
  return cl;
}

test('o citire cerută cât starea e „porneste” așteaptă conexiunea și sincronizarea, apoi întoarce mesajele noi', async () => {
  const m = mediu();
  const k = await componenta.porneste({ om: m.om, env: m.env, clientDat: clientIntarziat(800), mod: 'la-cerere' });
  try {
    // „get_status” nu așteaptă, dar nu mai spune „la zi” cât clientul se conectează
    const s = await ipc.cere(m.om, 'stare', {}, { env: m.env });
    assert.equal(s.stare, 'porneste');
    assert.equal(s.situatie.eticheta, 'neasociat', 'contul nou, încă neasociat pe disc');
    const t0 = Date.now();
    const mesaje = await ipc.cere(m.om, 'mesaje', { conversatie: GRUP }, { env: m.env });
    assert.ok(Date.now() - t0 >= 600, 'a așteptat conexiunea');
    assert.deepEqual(mesaje.map((x) => x.text), ['mesajul de azi 1', 'mesajul de azi 2', 'mesajul de azi 3'], 'fără așteptare, lista era goală');
    const dupa = await ipc.cere(m.om, 'stare', {}, { env: m.env });
    assert.equal(dupa.situatie.eticheta, 'la_zi');
  } finally { await k.opreste('proba'); }
});

test('un cont asociat, cu arhiva de ieri: „get_status” spune „se_conecteaza” și până când e la zi arhiva, nu „la zi”', async () => {
  const m = mediu();
  // prima pornire: asociat, sincronizat, oprit
  let k = await componenta.porneste({ om: m.om, env: m.env, clientDat: simulat.creeaza(date()) });
  await ipc.cere(m.om, 'conversatii', {}, { env: m.env });
  await k.opreste('proba');
  // a doua pornire, „la cerere”: încă în „porneste”
  k = await componenta.porneste({ om: m.om, env: m.env, clientDat: clientIntarziat(600), mod: 'la-cerere' });
  try {
    const s = await ipc.cere(m.om, 'stare', {}, { env: m.env });
    assert.equal(s.situatie.eticheta, 'se_conecteaza');
    assert.match(s.situatie.text, /Se conectează \(starea: porneste\); arhiva e la zi doar până la \d{4}-\d\d-\d\d \d\d:\d\d [+-]\d\d:\d\d\. Citirile așteaptă/);
    await ipc.cere(m.om, 'conversatii', {}, { env: m.env });
    assert.equal((await ipc.cere(m.om, 'stare', {}, { env: m.env })).situatie.eticheta, 'la_zi');
  } finally { await k.opreste('proba'); }
});

test('termen depășit: citirea eșuează cu starea și ora până la care e la zi arhiva, nu cu o listă goală', async () => {
  const m = mediu({ asteptare_citire_secunde: 0.3 });
  const k = await componenta.porneste({ om: m.om, env: m.env, clientDat: clientIntarziat(null), mod: 'la-cerere' });
  try {
    for (const [op, p] of [['mesaje', { conversatie: GRUP }], ['conversatii', {}], ['cauta', { text: 'azi' }], ['istoric', {}], ['contact', { id: GRUP }]]) {
      await assert.rejects(ipc.cere(m.om, op, p, { env: m.env }), /WhatsApp nu s-a conectat în 0\.3 s \(starea: porneste\); arhiva e la zi doar până la niciun mesaj/, op);
    }
  } finally { await k.opreste('proba'); }
});

test('neasociat: citirea eșuează îndată, fără să aștepte termenul', async () => {
  const m = mediu();
  const k = await componenta.porneste({ om: m.om, env: m.env, clientDat: simulat.creeaza(date({ neasociat: true })) });
  try {
    const t0 = Date.now();
    await assert.rejects(ipc.cere(m.om, 'mesaje', { conversatie: GRUP }, { env: m.env }), /nu e asociat pe acest calculator.*whatsapp\.js asociaza/);
    assert.ok(Date.now() - t0 < 2000);
  } finally { await k.opreste('proba'); }
});

test('componenta deja conectată și sincronizată: citirea nu întârzie', async () => {
  const m = mediu();
  const k = await componenta.porneste({ om: m.om, env: m.env, clientDat: simulat.creeaza(date()) });
  try {
    await ipc.cere(m.om, 'conversatii', {}, { env: m.env }); // prima: după sincronizare
    const t0 = Date.now();
    const r = await ipc.cere(m.om, 'mesaje', { conversatie: GRUP }, { env: m.env });
    assert.ok(Date.now() - t0 < 200, `a durat ${Date.now() - t0} ms`);
    assert.equal(r.length, 3);
  } finally { await k.opreste('proba'); }
});

test('o sincronizare de mai târziu (cerută, la reconectare) nu întârzie citirile: ele merg pe arhivă', async () => {
  const m = mediu({ asteptare_citire_secunde: 0.5 });
  const cl = simulat.creeaza(date());
  const k = await componenta.porneste({ om: m.om, env: m.env, clientDat: cl });
  try {
    await ipc.cere(m.om, 'istoric', {}, { env: m.env }); // după prima sincronizare
    const conversatiiSim = cl.conversatii.bind(cl);
    cl.conversatii = async () => { await asteapta(1500); return conversatiiSim(); }; // a doua, lungă
    const aDoua = k.trateaza('sincronizeaza', {});
    await asteapta(50);
    const t0 = Date.now();
    const r = await ipc.cere(m.om, 'istoric', {}, { env: m.env });
    assert.ok(Date.now() - t0 < 200, `a durat ${Date.now() - t0} ms`);
    assert.equal(r.mesaje, 3);
    assert.equal((await ipc.cere(m.om, 'cauta', { text: 'azi' }, { env: m.env })).length, 3, 'nici după termenul de 0,5 s nu dă eroare');
    await aDoua;
  } finally { await k.opreste('proba'); }
});

test('prima sincronizare eșuată de tot: citirea nu trece în tăcere cu arhiva veche, ci spune eroarea, fără să aștepte termenul', async () => {
  const m = mediu();
  const cl = simulat.creeaza(date());
  cl.conversatii = async () => { throw new Error('lista simulată a eșuat'); };
  const k = await componenta.porneste({ om: m.om, env: m.env, clientDat: cl });
  try {
    const t0 = Date.now();
    await assert.rejects(ipc.cere(m.om, 'istoric', {}, { env: m.env }), /prima sincronizare de după pornire a eșuat: lista conversațiilor din WhatsApp Web a eșuat .*lista simulată a eșuat.*; se reia la reconectare sau cu `whatsapp\.js sincronizeaza`; arhiva e la zi doar până la niciun mesaj/);
    assert.ok(Date.now() - t0 < 2000, 'fără termenul de 60 s');
    const s = await ipc.cere(m.om, 'stare', {}, { env: m.env });
    assert.equal(s.situatie.eticheta, 'sincronizare_esuata');
  } finally { await k.opreste('proba'); }
});

test('situatie: „se_conecteaza” cât clientul nu e conectat sau sincronizarea de după pornire n-a venit; de pe disc, ca înainte', () => {
  const disc = { asociat: true, sincronizare: { stare: 'la_zi', total: 407, la_zi: 407, erori: 0, inceput: '2026-11-22T17:53:51Z', sfarsit: '2026-11-22T17:53:52Z' } };
  const porneste = locuri.situatie(disc, 'porneste', { sincronizat: false, panaLa: '2026-11-22 18:46' });
  assert.equal(porneste.eticheta, 'se_conecteaza');
  assert.equal(porneste.text, 'Se conectează (starea: porneste); arhiva e la zi doar până la 2026-11-22 18:46. Citirile așteaptă conexiunea și sincronizarea.');
  assert.equal(locuri.situatie(disc, 'se_incarca_49%', { sincronizat: true }).eticheta, 'se_conecteaza');
  const conectat = locuri.situatie(disc, 'conectat', { sincronizat: false, panaLa: '2026-11-22 18:46' });
  assert.equal(conectat.eticheta, 'se_conecteaza');
  assert.match(conectat.text, /sincronizarea de după pornire n-a început încă; arhiva e la zi doar până la 2026-11-22 18:46/);
  assert.equal(locuri.situatie(disc, 'conectat', { sincronizat: true }).eticheta, 'la_zi');
  const inCurs = { asociat: true, sincronizare: { ...disc.sincronizare, stare: 'in_curs', la_zi: 100 } };
  assert.match(locuri.situatie(inCurs, 'conectat', { sincronizat: false }).text, /Sincronizare în curs: 100 din 407 conversații\. E prima de după pornire: citirile o așteaptă/);
  assert.match(locuri.situatie(inCurs, 'conectat', { sincronizat: true }).text, /Sincronizare în curs: 100 din 407 conversații\. Citirile merg pe ce e deja în arhivă/);
  assert.equal(locuri.situatie(disc, 'conectat', { sincronizat: false, eroare: 'lista a eșuat' }).eticheta, 'sincronizare_esuata');
  assert.equal(locuri.situatie(disc).eticheta, 'la_zi', 'componenta oprită: doar discul');
  assert.equal(locuri.situatie({ asociat: false }, 'porneste', { sincronizat: false }).eticheta, 'neasociat');
});
