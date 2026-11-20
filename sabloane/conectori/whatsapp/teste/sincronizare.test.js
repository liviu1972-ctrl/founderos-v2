// WhatsApp personal: sincronizarea (pachetul 21), cu clientul simulat. O singură sincronizare la conectare, oricâte
// „conectat” ar veni; una întreruptă se reia de unde a rămas, fără erori; a doua pornire aduce doar ce e nou; modul
// „la cerere” nu oprește componenta în timpul ei; starea spune adevărul (neasociat, în sincronizare, la zi, cu erori).
// Date inventate, foldere temporare; nimic nu se conectează la WhatsApp.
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

// Un cont inventat cu `n` conversații, câte trei mesaje.
function date(n, { neasociat = false } = {}) {
  const conversatii = Array.from({ length: n }, (_, i) => {
    const id = `4070000${String(1000 + i)}@c.us`;
    return { id, nume: `Contact ${i}`, mesaje: [1, 2, 3].map((k) => ({ id: `m-${i}-${k}`, ts: 1000 + i * 10 + k, text: `mesaj ${k}` })) };
  });
  return { eu: { id: '40700000000@c.us', nume: 'Eu' }, contacte: [], conversatii, ...(neasociat ? { neasociat: true } : {}) };
}

function mediu() {
  const baza = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-wa-sinc-'));
  temporare.push(baza);
  return { baza, env: { ...process.env, FOUNDEROS_WHATSAPP_DIR: path.join(baza, 'privat') }, om: 'proba' };
}

// Clientul simulat, cu cererile de mesaje numărate și, la nevoie, încetinite sau stricate pe o conversație.
function client(d, { intarziere = 0, strica = null } = {}) {
  const c = simulat.creeaza(d);
  const mesaje = c.mesaje.bind(c);
  c.cereri = [];
  c.mesaje = async (id, o) => {
    c.cereri.push(id);
    if (intarziere) await asteapta(intarziere);
    if (strica && strica.has(id)) throw new Error('eroare simulată');
    return mesaje(id, o);
  };
  return c;
}

const jurnal = (m) => fs.readFileSync(locuri.aleOmului(m.om, m.env).jurnal, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const sincronizari = (m) => jurnal(m).filter((e) => e.eveniment === 'sincronizare');
const stareDisc = (m) => JSON.parse(fs.readFileSync(path.join(locuri.aleOmului(m.om, m.env).dir, 'stare.json'), 'utf8'));
async function pana(cond, ms = 5000) { for (let t = 0; t < ms && !cond(); t += 20) await asteapta(20); assert.ok(cond(), 'condiția n-a venit la timp'); }

test('o singură sincronizare la conectare, oricâte „conectat” trimite biblioteca (5 la asociere, proba din 12 nov.)', async () => {
  const m = mediu();
  const cl = client(date(20), { intarziere: 5 });
  const k = await componenta.porneste({ om: m.om, env: m.env, clientDat: cl });
  try {
    for (let i = 0; i < 4; i++) await cl.porneste(); // „gata” repetat, ca la reîncărcările paginii după QR
    await k.trateaza('sincronizeaza', {}); // și o cerere a omului în timpul ei: aceeași sincronizare
    await pana(() => sincronizari(m).length >= 1);
    await asteapta(100);
    assert.equal(sincronizari(m).length, 1);
    assert.equal(cl.cereri.length, 20, 'fiecare conversație cerută o singură dată');
    assert.equal(jurnal(m).filter((e) => e.eveniment === 'stare' && e.stare === 'conectat').length, 1);
  } finally { await k.opreste('proba'); }
});

test('întreruptă la jumătate: fără erori; la pornirea următoare se reia de unde a rămas; a treia aduce doar ce e nou', async () => {
  const m = mediu();
  const d = date(30);
  let cl = client(d, { intarziere: 20 });
  let k = await componenta.porneste({ om: m.om, env: m.env, clientDat: cl });
  await pana(() => cl.cereri.length >= 10);
  await k.opreste('proba'); // calculatorul închis, componenta oprită
  let s = stareDisc(m).sincronizare;
  assert.equal(s.stare, 'intrerupta');
  assert.equal(s.erori, 0);
  assert.ok(s.la_zi >= 9 && s.la_zi < 30, `la zi: ${s.la_zi}`);
  assert.equal(sincronizari(m)[0].erori, 0);
  const facute = s.la_zi;
  // pornirea următoare, fără asociere: doar ce a rămas
  cl = client(d);
  k = await componenta.porneste({ om: m.om, env: m.env, clientDat: cl });
  await pana(() => stareDisc(m).sincronizare.stare === 'la_zi');
  assert.equal(cl.cereri.length, 30 - facute, 'doar conversațiile rămase');
  assert.equal(stareDisc(m).sincronizare.la_zi, 30);
  assert.equal((await k.trateaza('istoric', {})).mesaje, 90, 'toate mesajele, o singură dată');
  await k.opreste('proba');
  // a treia pornire: un mesaj nou într-o singură conversație
  d.conversatii[7].mesaje.push({ id: 'm-nou', ts: 99999, text: 'nou' });
  cl = client(d);
  k = await componenta.porneste({ om: m.om, env: m.env, clientDat: cl });
  try {
    await pana(() => sincronizari(m).length === 3);
    assert.deepEqual(cl.cereri, [d.conversatii[7].id], 'doar conversația cu mesaj nou');
    assert.equal(sincronizari(m)[2].noi, 1);
    assert.equal(stareDisc(m).sincronizare.stare, 'la_zi');
  } finally { await k.opreste('proba'); }
});

test('modul „la cerere” nu oprește componenta în timpul sincronizării; după ea, da', async () => {
  const m = mediu();
  locuri.scrieJson(locuri.aleOmului(m.om, m.env).config, { inactivitate_minute: 0.003 }); // ~0,2 secunde
  const cl = client(date(25), { intarziere: 40 }); // ~1 secundă de sincronizare
  const k = await componenta.porneste({ om: m.om, env: m.env, clientDat: cl, mod: 'la-cerere' });
  try {
    await pana(() => sincronizari(m).length === 1, 8000);
    assert.equal(cl.cereri.length, 25);
    assert.equal(sincronizari(m)[0].intrerupta, false);
    assert.ok(!jurnal(m).some((e) => e.eveniment === 'oprita' && e.motiv === 'inactivitate' && e.ts < sincronizari(m)[0].ts), 'nu s-a oprit în timpul ei');
    await pana(() => jurnal(m).some((e) => e.eveniment === 'oprita' && e.motiv === 'inactivitate'), 3000);
  } finally { await k.opreste('proba'); }
});

test('starea spune adevărul: neasociat; în sincronizare, cu câte din câte; cu erori, câte; la zi', async () => {
  let m = mediu();
  let k = await componenta.porneste({ om: m.om, env: m.env, clientDat: client(date(3, { neasociat: true })) });
  try {
    const s = await ipc.cere(m.om, 'stare', {}, { env: m.env });
    assert.equal(s.situatie.eticheta, 'neasociat');
    assert.match(s.situatie.text, /whatsapp\.js asociaza/);
  } finally { await k.opreste('proba'); }

  m = mediu();
  const d = date(12);
  const strica = new Set([d.conversatii[3].id]);
  const cl = client(d, { intarziere: 30, strica });
  k = await componenta.porneste({ om: m.om, env: m.env, clientDat: cl });
  try {
    await pana(() => cl.cereri.length >= 4);
    let s = await ipc.cere(m.om, 'stare', {}, { env: m.env });
    assert.equal(s.situatie.eticheta, 'in_sincronizare');
    assert.match(s.situatie.text, /Sincronizare în curs: \d+ din 12 conversații/);
    await pana(() => sincronizari(m).length === 1);
    s = await ipc.cere(m.om, 'stare', {}, { env: m.env });
    assert.equal(s.situatie.eticheta, 'cu_erori');
    assert.match(s.situatie.text, /Sincronizat 11 din 12 conversații; 1 conversații cu eroare/);
    // conversația cu eroare se reîncearcă la sincronizarea următoare, singură
    strica.clear();
    cl.cereri.length = 0;
    await k.trateaza('sincronizeaza', {});
    assert.deepEqual(cl.cereri, [d.conversatii[3].id]);
    s = await ipc.cere(m.om, 'stare', {}, { env: m.env });
    assert.equal(s.situatie.eticheta, 'la_zi');
    assert.equal(s.situatie.text, 'La zi: toate cele 12 conversații.');
    assert.equal(s.asociat, true);
  } finally { await k.opreste('proba'); }
  // oprită: starea se citește de pe disc
  assert.equal(locuri.situatie(stareDisc(m)).eticheta, 'la_zi');
  assert.equal(locuri.situatie({}).eticheta, 'neasociat');
  assert.equal(locuri.situatie({ asociat: true }).eticheta, 'asociat');
});

test('modul „la cerere” nu oprește componenta nici cât se conectează (pornirea și încărcarea paginii durează)', async () => {
  const m = mediu();
  locuri.scrieJson(locuri.aleOmului(m.om, m.env).config, { inactivitate_minute: 0.003 }); // ~0,2 secunde
  const cl = client(date(5));
  const pornesteSim = cl.porneste.bind(cl);
  const stari = [];
  cl.on('stare', (s) => stari.push(s));
  cl.porneste = async () => { for (const f of cl.ascultatoriStare || []) f('porneste'); await asteapta(1000); return pornesteSim(); };
  // starea „porneste” cât așteaptă: clientul simulat o raportează prin stare()
  const stare = cl.stare.bind(cl);
  let pornit = false;
  cl.stare = () => (pornit ? stare() : 'porneste');
  setTimeout(() => { pornit = true; }, 1000);
  const k = await componenta.porneste({ om: m.om, env: m.env, clientDat: cl, mod: 'la-cerere' });
  try {
    await pana(() => sincronizari(m).length === 1, 5000);
    const ev = jurnal(m);
    const oprire = ev.find((e) => e.eveniment === 'oprita' && e.motiv === 'inactivitate');
    assert.ok(!oprire || oprire.ts > sincronizari(m)[0].ts, 'nu s-a oprit înainte de sincronizare');
    assert.equal(cl.cereri.length, 5);
  } finally { await k.opreste('proba'); }
});
