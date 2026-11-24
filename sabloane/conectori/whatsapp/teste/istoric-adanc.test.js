// WhatsApp personal: istoricul mai vechi al unei singure conversații. Cazul real: o discuție cu 476 de mesaje în arhivă,
// fără începutul atins, și nicio cale de a-i aduce restul fără sincronizarea adâncă a tuturor conversațiilor. Acum:
// `whatsapp.js sincronizeaza --adanc --conversatie <id>` (calea explicită), `read_messages` cu `inainte_de` care cere
// paginii ce lipsește (calea la cerere) și începutul atins notat și din citirile obișnuite. Date inventate, foldere
// temporare, clientul simulat; nimic nu se conectează la WhatsApp.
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
const server = require('../server/server.js');

const temporare = [];
test.after(() => { for (const d of temporare) fs.rmSync(d, { recursive: true, force: true, maxRetries: 40, retryDelay: 500 }); });
const asteapta = (ms) => new Promise((r) => setTimeout(r, ms));

const A = '40700000061@c.us';
const B = '40700000062@c.us';
const NR = '40700000063@c.us';
const LID = '155000000000063@lid';
const GRUP = '120363000000000061@g.us';
const T0 = 1760000000;
// `n` mesaje, din oră în oră, dintre care primele `ascunse` se văd doar la cerere (istoricul mai vechi al telefonului).
const conversatie = (id, n, ascunse, extra = {}) => ({
  id, nume: `Conversația ${id.slice(9, 11)}`, inceput_disponibil: ascunse,
  mesaje: Array.from({ length: n }, (_, i) => ({ id: `false_${id}_3EB0${String(i).padStart(4, '0')}`, ts: T0 + i * 3600, de_la: id, text: `mesajul ${i}` })),
  ...extra,
});

async function pornita(conversatii, { config = {}, contacte = [] } = {}) {
  const baza = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-wa-adanc-'));
  temporare.push(baza);
  const env = { ...process.env, FOUNDEROS_WHATSAPP_DIR: path.join(baza, 'privat') };
  const om = 'proba';
  locuri.scrieJson(locuri.aleOmului(om, env).config, { limita_sincronizare: 10, ...config });
  const client = simulat.creeaza({ eu: { id: '40700000060@c.us', nume: 'Omul de probă' }, contacte, conversatii });
  // Cererile de istoric mai vechi către „pagină”, cu id-ul și adâncimea cerute.
  const cereri = [];
  const maiVechiSim = client.maiVechi.bind(client);
  client.maiVechi = async (id, o = {}) => { cereri.push({ id, limita: o.limita || null }); return maiVechiSim(id, o); };
  const c = await componenta.porneste({ om, env, clientDat: client });
  const cere = (op, p = {}) => ipc.cere(om, op, p, { env });
  await cere('istoric'); // după prima sincronizare
  return { c, client, cere, cereri, om, env };
}

test('sincronizarea adâncă a unei singure conversații: doar ea, cu începutul atins; celelalte rămân neatinse', async () => {
  const k = await pornita([conversatie(A, 30, 20), conversatie(B, 8, 5)]);
  try {
    assert.equal((await k.cere('istoric', { conversatie: A })).mesaje, 10, 'sincronizarea obișnuită vede doar ultimele 10');
    const r = await k.cere('sincronizeaza', { adanc: true, conversatie: A });
    assert.deepEqual(k.cereri.map((x) => x.id), [A], 'pagina a fost întrebată doar despre A');
    assert.equal(r.conversatie, A);
    assert.equal(r.mesaje_noi, 20);
    assert.equal(r.mesaje, 30);
    assert.equal(r.inceput_atins, true);
    const iA = await k.cere('istoric', { conversatie: A });
    assert.equal(iA.mesaje, 30);
    assert.equal(iA.conversatii[0].inceputul_atins, true);
    const iB = await k.cere('istoric', { conversatie: B });
    assert.equal(iB.mesaje, 3, 'B: doar ce a adus sincronizarea obișnuită');
    assert.equal(iB.conversatii.length ? iB.conversatii[0].inceputul_atins : false, false);
    // Fără conversație, sincronizarea adâncă rămâne a tuturor.
    const toate = await k.cere('sincronizeaza', { adanc: true });
    assert.equal(toate.conversatii, 2);
    assert.deepEqual(k.cereri.map((x) => x.id).sort(), [A, A, B].sort());
  } finally { await k.c.opreste('proba'); }
});

test('citirea cu `inainte_de` aduce singură ce lipsea din arhivă, o singură dată pe cerere, cu adâncimea arhivatelor plus 500', async () => {
  const k = await pornita([conversatie(A, 1200, 1190)]);
  try {
    const ultimele = await k.cere('mesaje', { conversatie: A, limita: 10 });
    assert.equal(ultimele.length, 10);
    assert.equal(k.cereri.length, 0, 'citirea obișnuită nu cere nimic adânc');
    // Înapoi, de la cel mai vechi mesaj primit (secundele lui): arhiva nu are nimic înainte, deci se cere paginii.
    const r1 = await k.cere('mesaje', { conversatie: A, limita: 10, inainte_de: String(T0 + 1190 * 3600) });
    assert.deepEqual(k.cereri, [{ id: A, limita: 10 + 500 }], 'o cerere, cu adâncimea: cele 10 arhivate plus pasul de 500');
    assert.deepEqual(r1.map((m) => m.text), Array.from({ length: 10 }, (_, i) => `mesajul ${1180 + i}`));
    let ist = await k.cere('istoric', { conversatie: A });
    assert.equal(ist.mesaje, 510);
    assert.equal(ist.conversatii[0].inceputul_atins, false, '1200 de mesaje: cu 510 nu s-a ajuns la început');
    // Cât arhiva are destule înaintea momentului cerut, nimic nou nu se cere.
    const r490 = await k.cere('mesaje', { conversatie: A, limita: 400, inainte_de: String(T0 + 1180 * 3600) });
    assert.equal(r490.length, 400);
    assert.equal(k.cereri.length, 1);
    // Mai înapoi decât arhiva: încă o cerere, mai adâncă (510 + 500), apoi încă una, care ajunge la început.
    await k.cere('mesaje', { conversatie: A, limita: 500, inainte_de: String(T0 + 690 * 3600) });
    assert.deepEqual(k.cereri.map((x) => x.limita), [510, 1010]);
    await k.cere('mesaje', { conversatie: A, limita: 500, inainte_de: String(T0 + 190 * 3600) });
    assert.deepEqual(k.cereri.map((x) => x.limita), [510, 1010, 1510]);
    ist = await k.cere('istoric', { conversatie: A });
    assert.equal(ist.mesaje, 1200);
    assert.equal(ist.conversatii[0].inceputul_atins, true);
    // Începutul atins: nicio cerere în plus, oricât de înapoi.
    const r2 = await k.cere('mesaje', { conversatie: A, limita: 500, inainte_de: String(T0 + 100 * 3600) });
    assert.equal(r2.length, 100);
    assert.equal(k.cereri.length, 3);
  } finally { await k.c.opreste('proba'); }
});

test('`inainte_de` cu ora cum o arată citirile se citește în UTC, cu tot minutul ei: nimic nu se pierde între pagini', async () => {
  const k = await pornita([conversatie(A, 30, 0)]);
  try {
    const p1 = await k.cere('mesaje', { conversatie: A, limita: 10 });
    const p2 = await k.cere('mesaje', { conversatie: A, limita: 10, inainte_de: p1[0].ora });
    assert.equal(p2[p2.length - 1].id, p1[0].id, 'minutul de la margine se repetă, nu se sare');
    assert.equal(p2[0].text, 'mesajul 11');
    await assert.rejects(k.cere('mesaje', { conversatie: A, inainte_de: 'ieri' }), /„ieri” nu e o dată/);
  } finally { await k.c.opreste('proba'); }
});

test('începutul atins se notează din citirile obișnuite și îl arată `get_history`; o citire care nu ajunge acolo nu-l notează', async () => {
  const k = await pornita([conversatie(A, 5, 0), conversatie(B, 30, 0)]);
  try {
    await k.cere('mesaje', { conversatie: A, limita: 50 });
    const iA = await k.cere('istoric', { conversatie: A });
    assert.deepEqual(iA.conversatii.map((x) => [x.conversatie, x.inceputul_atins]), [[A, true]]);
    await k.cere('mesaje', { conversatie: B, limita: 20 });
    const iB = await k.cere('istoric', { conversatie: B });
    assert.equal(iB.conversatii[0].inceputul_atins, false, 'pagina avea mai multe: începutul nu e atins');
    assert.equal(iB.conversatii[0].de_la, require('../server/arhiva.js').zi(T0 + 10 * 3600), 'perioada citită e notată');
    assert.equal(k.cereri.length, 0);
    // Marcajele de „la zi” ale sincronizării rămân ale ei: o sincronizare obișnuită nu mai aduce nimic.
    const s = await k.cere('sincronizeaza', {});
    assert.equal(s.de_facut, 0);
  } finally { await k.c.opreste('proba'); }
});

test('discuția sub două id-uri: citirea pe număr aduce istoricul vechi prin `@lid`, iar începutul atins se arată sub id-ul canonic', async () => {
  const lid = conversatie(LID, 40, 30, { numar: NR, nume: 'Ana' });
  lid.mesaje = lid.mesaje.map((m, i) => (i < 20 ? { ...m, id: m.id.replace(LID, NR), de_la: NR, pe_numar: true } : m));
  const k = await pornita([lid, { id: GRUP, nume: 'Grupul de probă', grup: true, mesaje: [{ id: `false_${GRUP}_3EB0G001_${NR}`, ts: T0, de_la: NR, text: 'În grup' }] }], {
    contacte: [{ id: NR, nume: 'Ana', numar: '40700000063', lid: LID }],
  });
  try {
    for (let i = 0; i < 100 && k.c.arhiva.iduri(LID).length < 2; i++) await asteapta(30);
    assert.deepEqual(k.c.arhiva.iduri(NR).sort(), [LID, NR].sort());
    const ultimele = await k.cere('mesaje', { conversatie: NR, limita: 10 });
    assert.equal(ultimele[0].id, lid.mesaje[30].id);
    assert.equal(k.cereri.length, 0);
    const r = await k.cere('mesaje', { conversatie: NR, limita: 10, inainte_de: String(lid.mesaje[30].ts) });
    assert.deepEqual(k.cereri.map((x) => x.id), [NR, LID], 'pagina nu știe numărul: se încearcă `@lid`, o dată');
    assert.deepEqual(r.map((m) => m.text), Array.from({ length: 10 }, (_, i) => `mesajul ${20 + i}`));
    for (const cerut of [NR, LID]) {
      const i = await k.cere('istoric', { conversatie: cerut });
      assert.equal(i.mesaje, 40);
      assert.deepEqual(i.conversatii.map((x) => [x.conversatie, x.inceputul_atins]), [[LID, true]]);
    }
    // Calea explicită, cu numărul: ajunge tot la `@lid`.
    const s = await k.cere('sincronizeaza', { adanc: true, conversatie: NR });
    assert.equal(s.conversatie, LID);
    assert.equal(s.inceput_atins, true);
  } finally { await k.c.opreste('proba'); }
});

test('pagina care nu termină în termen: citirea răspunde din arhivă, iar ce vine după se salvează pentru citirea următoare', async () => {
  const k = await pornita([conversatie(A, 30, 20)], { config: { istoric_adanc_secunde: 0.2 } });
  try {
    const maiVechi = k.client.maiVechi;
    k.client.maiVechi = async (id, o) => { await asteapta(700); return maiVechi(id, o); };
    const t0 = Date.now();
    const r1 = await k.cere('mesaje', { conversatie: A, limita: 10, inainte_de: String(T0 + 20 * 3600) });
    assert.ok(Date.now() - t0 < 650, `a așteptat ${Date.now() - t0} ms`);
    assert.equal(r1.length, 0);
    for (let i = 0; i < 60 && (await k.cere('istoric', { conversatie: A })).mesaje < 30; i++) await asteapta(50);
    const r2 = await k.cere('mesaje', { conversatie: A, limita: 10, inainte_de: String(T0 + 20 * 3600) });
    assert.equal(r2.length, 10);
    assert.equal(k.cereri.length, 1, 'a doua citire găsește începutul atins: nicio cerere nouă');
  } finally { await k.c.opreste('proba'); }
});

test('conexiunea oprită: nicio cerere către pagină; citirea spune până când e la zi arhiva, sincronizarea țintită refuză', async () => {
  const k = await pornita([conversatie(A, 30, 20)], { config: { asteptare_citire_secunde: 0.3 } });
  try {
    await k.client.opreste();
    await assert.rejects(k.cere('mesaje', { conversatie: A, limita: 10, inainte_de: String(T0 + 20 * 3600) }), /arhiva e la zi doar până la/);
    await assert.rejects(k.cere('sincronizeaza', { adanc: true, conversatie: A }), /conexiunea nu e activă/);
    assert.equal(k.cereri.length, 0);
  } finally { await k.c.opreste('proba'); }
});

test('descrierea `read_messages` spune cum se merge înapoi, fără parametri noi', () => {
  const u = server.UNELTE.find((x) => x.name === 'read_messages');
  assert.match(u.description, /inainte_de.*500/);
  assert.match(u.description, /se aduc singure din WhatsApp/);
  assert.deepEqual(Object.keys(u.inputSchema.properties), ['conversatie', 'limita', 'inainte_de', 'dupa']);
});
