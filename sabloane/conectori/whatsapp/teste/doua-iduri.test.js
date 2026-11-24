// WhatsApp personal: o discuție unu la unu ținută de WhatsApp Web sub `@lid`, ale cărei mesaje mai vechi poartă numărul
// (`@c.us`). În arhivă, discuția stătea ruptă sub două id-uri; acum id-ul și aliasul lui din `contacte` sunt aceeași
// conversație. Date inventate; arhiva e în foldere temporare, iar componenta rulează cu clientul simulat.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const arhivaLib = require('../server/arhiva.js');
const componenta = require('../server/componenta.js');
const ipc = require('../server/ipc.js');
const locuri = require('../server/locuri.js');
const simulat = require('../server/client-simulat.js');
const pagina = require('../server/citire-pagina.js');

const temporare = [];
const temp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-wa-doua-')); temporare.push(d); return d; };
test.after(() => { for (const d of temporare) fs.rmSync(d, { recursive: true, force: true, maxRetries: 40, retryDelay: 500 }); });

const NR = '40700000051@c.us';
const LID = '155000000000051@lid';
const STRAIN = '40700000059@c.us';
const GRUP = '120363000000000051@g.us';
const msg = (conversatie, id, ts, text, extra = {}) => ({ id, conversatie, ts, de_la: NR, de_la_nume: 'Ana', eu: false, tip: 'chat', text, ...extra });
const VECHI1 = `false_${NR}_3EB0V001`;
const VECHI2 = `false_${NR}_3EB0V002`;
const NOU = `false_${LID}_3EB0N001`;

// Arhiva ruptă, cum a lăsat-o citirea veche (conversația din from/to): mesajele vechi sub număr, cele noi sub `@lid`.
function rupta(a) {
  a.salveazaMesaje([msg(NR, VECHI1, 1000, 'Factura veche'), msg(NR, VECHI2, 1100, 'Plata e făcută'), msg(LID, NOU, 2000, 'Ne vedem joi')]);
  a.salveazaConversatii([{ id: LID, nume: 'Ana', ultimul_ts: 2000 }]);
}

test('arhiva: discuția ruptă se citește întreagă din oricare dintre cele două id-uri, odată ce aliasul e știut', () => {
  const a = arhivaLib.deschide(temp());
  try {
    rupta(a);
    assert.deepEqual(a.mesaje(LID).map((m) => m.id), [NOU], 'fără alias, doar ce e sub id');
    a.salveazaContacte([{ id: LID, nume: null, push: null, alias: NR }]);
    assert.deepEqual(a.iduri(LID), [LID, NR]);
    assert.deepEqual(a.iduri(NR), [NR, LID]);
    assert.deepEqual(a.mesaje(LID).map((m) => m.id), [VECHI1, VECHI2, NOU]);
    assert.deepEqual(a.mesaje(NR).map((m) => m.id), [VECHI1, VECHI2, NOU]);
    assert.deepEqual(a.mesaje(NR, { limita: 1 }).map((m) => m.id), [NOU], 'limita se aplică peste ambele');
    assert.equal(a.canonic(NR), LID, 'canonic: cel din lista conversațiilor');
    assert.equal(a.canonic(STRAIN), STRAIN, 'niciunul în listă: cel cerut');
  } finally { a.inchide(); }
});

test('arhiva: recitirea din pagină mută mesajul pe conversația din care a fost citit (și în căutare); evenimentul nu mută', () => {
  const a = arhivaLib.deschide(temp());
  try {
    rupta(a);
    // Evenimentul (`message_create`) vine cu from/to: nu mută nimic.
    assert.equal(a.salveazaMesaje([msg(NR, VECHI1, 1000, 'Factura veche')]), 0);
    assert.equal(a.salveazaMesaje([msg(LID, VECHI1, 1000, 'Factura veche')]), 0);
    assert.equal(a.mesaj(VECHI1).conversatie, NR, 'fără `dinPagina`, mesajul rămâne unde e');
    // Citirea din pagină: mesajul e al conversației citite.
    assert.equal(a.salveazaMesaje([msg(LID, VECHI1, 1000, 'Factura veche')], { dinPagina: true }), 0, 'nu e mesaj nou');
    assert.equal(a.mesaj(VECHI1).conversatie, LID);
    assert.equal(a.db.prepare('SELECT conversatie FROM mesaje_fts WHERE id = ?').get(VECHI1).conversatie, LID);
    assert.deepEqual(a.cauta('factura', { conversatie: LID }).map((m) => m.id), [VECHI1], 'căutarea cu filtru îl găsește fără alias');
    assert.equal(a.mesaj(VECHI2).conversatie, NR, 'cel necitit rămâne');
    // Forma scurtă a id-ului, arhivată dintr-un eveniment sub număr; pagina aduce forma întreagă, sub `@lid`: un singur
    // mesaj, cu forma întreagă, mutat pe `@lid`. Perechea se găsește după conversația din id-ul mesajului...
    const scurt = `true_${NR}_3EB0S001`;
    a.salveazaMesaje([{ ...msg(NR, scurt, 1500, 'Trimis de mine'), eu: true }]);
    assert.equal(a.salveazaMesaje([{ ...msg(LID, `${scurt}_out`, 1500, 'Trimis de mine'), eu: true }], { dinPagina: true }), 0);
    assert.equal(a.mesaj(scurt), null);
    assert.equal(a.mesaj(`${scurt}_out`).conversatie, LID);
    assert.equal(a.db.prepare('SELECT COUNT(*) n FROM mesaje WHERE text = ?').get('Trimis de mine').n, 1);
    // ... și, când id-ul poartă `@lid` iar evenimentul a pus numărul, după alias.
    const scurt2 = `true_${LID}_3EB0S002`;
    a.salveazaMesaje([{ ...msg(NR, scurt2, 1600, 'Al doilea al meu'), eu: true }]);
    a.salveazaContacte([{ id: LID, nume: null, push: null, alias: NR }]);
    assert.equal(a.salveazaMesaje([{ ...msg(LID, `${scurt2}_out`, 1600, 'Al doilea al meu'), eu: true }], { dinPagina: true }), 0);
    assert.equal(a.mesaj(scurt2), null);
    assert.equal(a.mesaj(`${scurt2}_out`).conversatie, LID);
    assert.equal(a.db.prepare('SELECT conversatie FROM mesaje_fts WHERE id = ?').get(`${scurt2}_out`).conversatie, LID);
  } finally { a.inchide(); }
});

test('arhiva: căutarea cu filtru prinde ambele id-uri și arată conversația canonică; citatul se găsește peste ambele', () => {
  const a = arhivaLib.deschide(temp());
  try {
    rupta(a);
    a.salveazaContacte([{ id: NR, nume: 'Ana Agendă', push: null, alias: LID }]);
    const r = a.cauta('plata', { conversatie: LID });
    assert.deepEqual(r.map((m) => [m.id, m.conversatie]), [[VECHI2, LID]]);
    assert.deepEqual(a.cauta('joi', { conversatie: NR }).map((m) => m.conversatie), [LID]);
    assert.deepEqual(a.cauta('plata').map((m) => m.conversatie), [LID], 'și fără filtru, conversația canonică');
    // Un răspuns sub `@lid` la un mesaj aflat sub număr (după „stanza”).
    a.salveazaMesaje([msg(LID, `false_${LID}_3EB0R001`, 2100, 'Da, am primit', { raspuns_la: '3EB0V002' })]);
    assert.equal(a.citat(a.mesaj(`false_${LID}_3EB0R001`)).text, 'Plata e făcută');
  } finally { a.inchide(); }
});

test('arhiva: istoricul unei persoane contopește numărul și perioada celor două id-uri, sub id-ul canonic', () => {
  const a = arhivaLib.deschide(temp());
  try {
    rupta(a);
    a.noteazaSincronizare(NR, 1000, 1100, false);
    a.noteazaSincronizare(LID, 2000, 2000, true);
    a.salveazaContacte([{ id: LID, nume: null, push: null, alias: NR }]);
    for (const cerut of [NR, LID]) {
      const i = a.istoric(cerut);
      assert.equal(i.mesaje, 3);
      assert.equal(i.de_la, arhivaLib.zi(1000));
      assert.equal(i.pana_la, arhivaLib.zi(2000));
      assert.deepEqual(i.conversatii, [{ conversatie: LID, de_la: arhivaLib.zi(1000), pana_la: arhivaLib.zi(2000), inceputul_atins: true }]);
    }
    assert.equal(a.istoric().conversatii.length, 1, 'și în istoricul întreg, un singur rând');
  } finally { a.inchide(); }
});

test('arhiva: lista nu are rânduri duble pentru aceeași persoană; filtrul o găsește după oricare id; grupul rămâne neatins', () => {
  const a = arhivaLib.deschide(temp());
  try {
    rupta(a);
    a.salveazaConversatii([{ id: NR, nume: null, ultimul_ts: 1100 }, { id: GRUP, nume: 'Grupul de probă', grup: true, ultimul_ts: 1500 }]);
    a.salveazaMesaje([{ ...msg(GRUP, `false_${GRUP}_3EB0G001_${NR}`, 1500, 'În grup'), conversatie: GRUP }]);
    assert.equal(a.conversatii().length, 3, 'fără alias, două conversații separate');
    a.salveazaContacte([{ id: LID, nume: null, push: null, alias: NR }]);
    const l = a.conversatii();
    assert.deepEqual(l.map((c) => [c.id, c.nume]), [[LID, 'Ana'], [GRUP, 'Grupul de probă']]);
    assert.deepEqual(a.conversatii({ cauta: '40700000051' }).map((c) => c.id), [LID]);
    assert.deepEqual(a.conversatii({ cauta: 'ana' }).map((c) => c.id), [LID]);
    // Cel cu ultimul mesaj mai nou e canonic, iar numele vine de la celălalt rând, dacă lui îi lipsește.
    a.salveazaConversatii([{ id: NR, nume: null, ultimul_ts: 3000 }]);
    assert.deepEqual(a.conversatii().map((c) => [c.id, c.nume]), [[NR, 'Ana'], [GRUP, 'Grupul de probă']]);
    // Grupul: un singur id, nimic contopit.
    assert.deepEqual(a.iduri(GRUP), [GRUP]);
    assert.deepEqual(a.mesaje(GRUP).map((m) => m.text), ['În grup']);
    assert.equal(a.istoric(GRUP).mesaje, 1);
  } finally { a.inchide(); }
});

test('arhiva: `deRezolvat` cere și conversațiile fără alias (din listă și din mesaje), chiar cu nume știut, o dată pe zi', () => {
  const a = arhivaLib.deschide(temp());
  try {
    rupta(a);
    a.salveazaConversatii([{ id: GRUP, nume: 'Grupul de probă', grup: true, ultimul_ts: 1 }]);
    assert.deepEqual(a.deRezolvat().sort(), [LID, NR].sort(), 'NR e autor și conversație; LID, conversație din listă; grupul nu');
    // Un contact cu nume, dar fără alias, încercat ieri: autorul nu se mai cere, conversația da.
    a.salveazaContacte([{ id: NR, nume: 'Ana Agendă', push: null, alias: null }]);
    assert.deepEqual(a.deRezolvat(), [LID], 'NR încercat azi');
    a.db.prepare('UPDATE contacte SET actualizat = ? WHERE id = ?').run('2020-01-01T00:00:00.000Z', NR);
    assert.deepEqual(a.deRezolvat().sort(), [LID, NR].sort(), 'are nume, dar n-are alias: conversația se cere din nou');
    // Cu aliasul aflat, niciunul.
    a.salveazaContacte([{ id: LID, nume: null, push: null, alias: NR }]);
    assert.deepEqual(a.deRezolvat(), []);
  } finally { a.inchide(); }
});

test('citire-pagina: mesajul citit ia conversația din care a fost citit; fără ea, from/to; eroarea „necunoscută” are cod', () => {
  const m = { id: VECHI1, from: NR, to: '40700000050@c.us', author: null, t: 5, fromMe: false, type: 'chat', text: 'x', cuFisier: false, isForwarded: false, quoted: null };
  assert.equal(pagina.forma(m, LID).conversatie, LID);
  assert.equal(pagina.forma(m).conversatie, NR);
  assert.equal(pagina.forma(m, 3).conversatie, NR, 'un index (din `map`) nu e conversație');
  const e = pagina.conversatieNecunoscuta(NR);
  assert.equal(pagina.esteNecunoscuta(e), true);
  assert.equal(pagina.esteNecunoscuta(new Error(`conversatia ${NR} nu e in WhatsApp Web`)), false, 'doar codul o recunoaște');
});

// ---------- Componenta, cu clientul simulat ----------
async function pornita() {
  const baza = temp();
  const env = { ...process.env, FOUNDEROS_WHATSAPP_DIR: path.join(baza, 'privat') };
  const om = 'proba';
  const cai = locuri.aleOmului(om, env);
  locuri.scrieJson(cai.config, { om, arhiva: path.join(baza, '_arhiva', 'ProbaOS', 'whatsapp'), mod: 'permanent', limita_sincronizare: 50 });
  // Arhiva ruptă de dinainte: un mesaj vechi pe care pagina nu-l mai are, sub număr; numărul și în listă, fără nume;
  // o discuție străină, sub un număr pe care pagina nu-l are deloc.
  const a = arhivaLib.deschide(path.join(cai.dir, 'arhiva-simulata'));
  a.salveazaMesaje([msg(NR, VECHI1, 1760000000, 'Factura veche'), { ...msg(STRAIN, `false_${STRAIN}_3EB0X001`, 1760000050, 'Discuție veche'), de_la: STRAIN }]);
  a.salveazaConversatii([{ id: NR, nume: null, ultimul_ts: 1760000000 }]);
  a.inchide();
  const client = simulat.creeaza({
    eu: { id: '40700000050@c.us', nume: 'Omul de probă' },
    contacte: [{ id: NR, nume: 'Ana', numar: '40700000051', lid: LID }],
    conversatii: [
      {
        id: LID, numar: NR, nume: 'Ana',
        mesaje: [
          { id: VECHI2, ts: 1760000100, de_la: NR, text: 'Plata e făcută', pe_numar: true },
          { id: NOU, ts: 1761000000, de_la: LID, text: 'Ne vedem joi' },
        ],
      },
      { id: GRUP, nume: 'Grupul de probă', grup: true, mesaje: [{ id: `false_${GRUP}_3EB0G001_${NR}`, ts: 1761000100, de_la: NR, text: 'În grup' }] },
    ],
  });
  const c = await componenta.porneste({ om, env, clientDat: client });
  for (let i = 0; i < 50 && client.stare() !== 'conectat'; i++) await new Promise((r) => setTimeout(r, 20));
  const cere = (op, p = {}) => ipc.cere(om, op, p, { env });
  // Aliasul se află după prima sincronizare (cererea de contacte, în simulare imediată).
  for (let i = 0; i < 100 && c.arhiva.iduri(LID).length < 2; i++) await new Promise((r) => setTimeout(r, 30));
  const jurnal = () => { try { return fs.readFileSync(cai.jurnal, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
  return { c, client, cere, jurnal };
}

test('componenta: discuția se citește întreagă din oricare id; pagina care nu știe id-ul nu oprește citirea; evenimentul nu mută; grupul neatins', async () => {
  const k = await pornita();
  try {
    assert.deepEqual(k.c.arhiva.iduri(LID).sort(), [LID, NR].sort(), 'aliasul aflat pentru conversație, nu doar pentru autori');
    const dinLid = await k.cere('mesaje', { conversatie: LID, limita: 10 });
    assert.deepEqual(dinLid.map((m) => m.id), [VECHI1, VECHI2, NOU]);
    assert.equal(k.c.arhiva.mesaj(VECHI2).conversatie, LID, 'citit din pagină: al conversației `@lid`');
    // Pagina nu are conversația sub număr: se încearcă aliasul, iar rezultatul are aceeași formă (lista de mesaje).
    const dinNr = await k.cere('mesaje', { conversatie: NR, limita: 10 });
    assert.deepEqual(dinNr.map((m) => m.id), [VECHI1, VECHI2, NOU]);
    assert.deepEqual(Object.keys(dinNr[0]), ['id', 'ora', 'de_la', 'text']);
    assert.equal(k.jurnal().some((e) => e.eveniment === 'conversatie-necunoscuta-paginii'), false, 'aliasul a mers: nimic în jurnal');
    // Fără alias și necunoscută paginii: arhiva, nu o eroare; eroarea paginii în jurnal, fără text de mesaj.
    const strain = await k.cere('mesaje', { conversatie: STRAIN });
    assert.deepEqual(strain.map((m) => m.text), ['Discuție veche']);
    const e = k.jurnal().find((x) => x.eveniment === 'conversatie-necunoscuta-paginii');
    assert.ok(e && e.conversatie === STRAIN);
    assert.equal(JSON.stringify(e).includes('Discuție veche'), false);
    // Un id pe care nu-l știe nici pagina, nici arhiva: eroare, nu o listă goală.
    await assert.rejects(k.cere('mesaje', { conversatie: '40700000099@c.us' }), /nu e in WhatsApp Web/);
    // Căutarea cu filtru pe număr găsește și ce e sub `@lid`, cu conversația canonică.
    const g = await k.cere('cauta', { text: 'joi', conversatie: NR });
    assert.deepEqual(g.map((m) => [m.id, m.conversatie]), [[NOU, LID]]);
    // Lista: o singură Ana.
    const l = await k.cere('conversatii', { limita: 10 });
    assert.deepEqual(l.filter((c) => c.nume === 'Ana').map((c) => c.id), [LID]);
    assert.equal(l.filter((c) => c.id === NR).length, 0);
    // Istoricul, cerut pe număr: totul, sub `@lid`.
    const i = await k.cere('istoric', { conversatie: NR });
    assert.equal(i.mesaje, 3);
    assert.deepEqual(i.conversatii.map((x) => x.conversatie), [LID]);
    // Evenimentul vine cu numărul (from/to): mesajul rămâne pe `@lid`.
    k.client.reemite(VECHI2);
    assert.equal(k.c.arhiva.mesaj(VECHI2).conversatie, LID);
    // Grupul: citit normal, sub un singur id.
    const gr = await k.cere('mesaje', { conversatie: GRUP });
    assert.deepEqual(gr.map((m) => m.text), ['În grup']);
    assert.deepEqual(k.c.arhiva.iduri(GRUP), [GRUP]);
  } finally { await k.c.opreste('proba'); }
});

test('componenta: alte erori ale paginii rămân erori', async () => {
  const k = await pornita();
  try {
    k.client.mesaje = async () => { throw new Error('eroare simulată a paginii'); };
    await assert.rejects(k.cere('mesaje', { conversatie: LID }), /eroare simulată a paginii/);
  } finally { await k.c.opreste('proba'); }
});
