// WhatsApp personal: mesajul la care răspunde un reply (cine l-a scris și textul lui). Date inventate; nimic din conversații
// reale. Arhiva e în foldere temporare, iar componenta rulează cu clientul simulat.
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
const temp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-wa-citat-')); temporare.push(d); return d; };
test.after(() => { for (const d of temporare) fs.rmSync(d, { recursive: true, force: true }); });

const GRUP = '120363000000000009@g.us';
const ANA = '40700000011@c.us';
const BOB = '40700000012@c.us';
// Ca în WhatsApp: `<fromMe>_<conversație>_<stanza>_<autor>`.
const idMesaj = (stanza, autor) => `false_${GRUP}_${stanza}_${autor}`;
const mesaj = (stanza, autor, nume, ts, text, extra = {}) => ({ id: idMesaj(stanza, autor), conversatie: GRUP, ts, de_la: autor, de_la_nume: nume, eu: false, tip: 'chat', text, ...extra });

test('arhiva: răspunsul își găsește mesajul citat în arhivă (după „stanza”), cu autorul și textul lui', () => {
  const a = arhivaLib.deschide(temp());
  try {
    a.salveazaMesaje([
      mesaj('3EB0AAA1', ANA, 'Ana', 1000, 'Termenul e vineri'),
      mesaj('3EB0BBB2', BOB, 'Bob', 1100, 'Mulțumesc, am notat', { raspuns_la: '3EB0AAA1', citat: { de_la: ANA, text: 'Termenul e vineri' } }),
      mesaj('3EB0CCC3', BOB, 'Bob', 1200, 'Fără citat'),
    ]);
    const r = a.citat(a.mesaj(idMesaj('3EB0BBB2', BOB)));
    assert.deepEqual(r, { id: idMesaj('3EB0AAA1', ANA), de_la: 'Ana', text: 'Termenul e vineri' });
    assert.equal(a.citat(a.mesaj(idMesaj('3EB0CCC3', BOB))), null, 'un mesaj care nu e răspuns nu are citat');
    // O stanza care e doar o parte dintr-un alt id nu se potrivește (se compară segmentele întregi).
    a.salveazaMesaje([mesaj('3EB0DDD4', ANA, 'Ana', 1300, 'x', { raspuns_la: '3EB0AAA' })]);
    assert.deepEqual(a.citat(a.mesaj(idMesaj('3EB0DDD4', ANA))), { id: '3EB0AAA', indisponibil: true });
  } finally { a.inchide(); }
});

test('arhiva: mesajul citat lipsește din arhivă — se folosește copia din clipa captării; fără ea, doar id-ul, marcat indisponibil', () => {
  const a = arhivaLib.deschide(temp());
  try {
    a.salveazaMesaje([
      mesaj('3EB0AAA1', ANA, 'Ana', 1000, 'Am văzut oferta'),
      mesaj('3EB0EEE5', BOB, 'Bob', 1100, 'De acord', { raspuns_la: '3EB0VECHI1', citat: { de_la: ANA, text: 'Oferta e valabilă o lună' } }),
      mesaj('3EB0FFF6', BOB, 'Bob', 1200, 'Și eu', { raspuns_la: '3EB0VECHI2' }),
    ]);
    // Autorul citatului se numește ca la `de_la`: numele din arhivă, nu numărul.
    assert.deepEqual(a.citat(a.mesaj(idMesaj('3EB0EEE5', BOB))), { id: '3EB0VECHI1', de_la: 'Ana', text: 'Oferta e valabilă o lună' });
    assert.deepEqual(a.citat(a.mesaj(idMesaj('3EB0FFF6', BOB))), { id: '3EB0VECHI2', indisponibil: true });
  } finally { a.inchide(); }
});

test('arhiva: un mesaj deja arhivat primește citatul care îi lipsea, fără să i se schimbe restul; o arhivă veche se migrează', () => {
  const dir = temp();
  // Arhivă „veche”: schema de dinainte de citat, cu un răspuns păstrat doar prin „stanza”.
  const { DatabaseSync } = require('node:sqlite');
  const vechi = new DatabaseSync(path.join(dir, 'whatsapp.db'));
  vechi.exec(`CREATE TABLE mesaje (id TEXT PRIMARY KEY, conversatie TEXT NOT NULL, ts INTEGER NOT NULL, de_la TEXT, de_la_nume TEXT, eu INTEGER NOT NULL DEFAULT 0,
    tip TEXT, text TEXT, are_media INTEGER NOT NULL DEFAULT 0, media_nume TEXT, media_tip TEXT, media_octeti INTEGER,
    raspuns_la TEXT, redirectionat INTEGER NOT NULL DEFAULT 0, sters INTEGER NOT NULL DEFAULT 0, editat INTEGER NOT NULL DEFAULT 0, arhivat_la TEXT NOT NULL)`);
  vechi.prepare('INSERT INTO mesaje (id, conversatie, ts, de_la, de_la_nume, text, raspuns_la, arhivat_la) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(idMesaj('3EB0BBB2', BOB), GRUP, 1100, BOB, 'Bob', 'Mulțumesc', '3EB0AAA1', '2026-10-01T00:00:00Z');
  vechi.close();
  const a = arhivaLib.deschide(dir);
  try {
    assert.equal(a.mesaje(GRUP).length, 1, 'nimic nu s-a pierdut la migrare');
    assert.deepEqual(a.citat(a.mesaj(idMesaj('3EB0BBB2', BOB))), { id: '3EB0AAA1', indisponibil: true }, 'doar „stanza”, fără ce să arate');
    // Citirea adâncă aduce din nou același mesaj, de data asta cu citat: se completează.
    const noi = a.salveazaMesaje([mesaj('3EB0BBB2', BOB, 'Bob', 1100, 'ALT TEXT', { raspuns_la: '3EB0AAA1', citat: { de_la: ANA, text: 'Termenul e vineri' } })]);
    assert.equal(noi, 0, 'nu e mesaj nou');
    const m = a.mesaj(idMesaj('3EB0BBB2', BOB));
    assert.equal(m.text, 'Mulțumesc', 'textul deja arhivat nu se rescrie');
    assert.deepEqual(a.citat(m), { id: '3EB0AAA1', de_la: ANA, text: 'Termenul e vineri' });
  } finally { a.inchide(); }
});

test('citire-pagina: citatul se ia din date, corpul doar la mesajele text, legenda la cele cu fișier; mesajul fără răspuns rămâne neschimbat', () => {
  const baza = { id: 'false_' + '40700000031@c.us' + '_1', from: '40700000031@c.us', to: '40700000032@c.us', author: null, t: 5, fromMe: false, type: 'chat', text: 'salut', cuFisier: false, isForwarded: false, notifyName: 'Ana' };
  const fara = pagina.forma({ ...baza, quoted: null, quotedParticipant: null, quotedMsg: null });
  assert.equal(fara.raspuns_la, null);
  assert.equal(fara.citat, null);
  const text = pagina.forma({ ...baza, quoted: 'S1', quotedParticipant: ANA, quotedMsg: { type: 'chat', body: 'Textul citat', caption: '' } });
  assert.deepEqual(text.citat, { de_la: ANA, text: 'Textul citat' });
  const poza = pagina.forma({ ...baza, quoted: 'S2', quotedParticipant: ANA, quotedMsg: { type: 'image', body: 'BASE64MINIATURA', caption: 'Legenda pozei' } });
  assert.deepEqual(poza.citat, { de_la: ANA, text: 'Legenda pozei' });
  const farăLegenda = pagina.forma({ ...baza, quoted: 'S3', quotedParticipant: ANA, quotedMsg: { type: 'image', body: 'BASE64MINIATURA', caption: '' } });
  assert.equal(farăLegenda.citat.text, '');
  const lung = pagina.citat(ANA, { type: 'chat', body: 'x'.repeat(5000) });
  assert.equal(lung.text.length, 1000);
});

async function pornita(dateDate = null) {
  const baza = temp();
  const env = { ...process.env, FOUNDEROS_WHATSAPP_DIR: path.join(baza, 'privat') };
  const om = 'proba';
  locuri.scrieJson(locuri.aleOmului(om, env).config, { om, arhiva: path.join(baza, '_arhiva', 'ProbaOS', 'whatsapp'), mod: 'permanent', limita_sincronizare: 50 });
  const date = dateDate || {
    eu: { id: '40700000010@c.us', nume: 'Omul de probă' },
    contacte: [{ id: ANA, nume: 'Ana', numar: '40700000011' }, { id: BOB, nume: 'Bob', numar: '40700000012' }],
    conversatii: [{
      id: GRUP, nume: 'Grupul de probă', grup: true, participanti: [ANA, BOB],
      mesaje: [
        { id: 'g-1', ts: 1761000000, de_la: ANA, text: 'Facturile se trimit vineri' },
        { id: 'g-2', ts: 1761000100, de_la: BOB, text: 'Perfect, mulțumesc', raspuns_la: 'g-1', citat: { de_la: ANA, text: 'Facturile se trimit vineri' } },
        { id: 'g-3', ts: 1761000200, eu: true, text: 'Trimit eu', raspuns_la: 'g-2', citat: { de_la: BOB, text: 'Perfect, mulțumesc' } },
        { id: 'g-4', ts: 1761000300, de_la: ANA, text: 'Mesaj obișnuit' },
        { id: 'g-5', ts: 1761000400, de_la: BOB, text: 'Mă refer la altceva', raspuns_la: '3EB0NEARHIVAT', citat: { de_la: ANA, text: 'Ceva mai vechi' } },
      ],
    }],
  };
  const client = simulat.creeaza(date);
  const c = await componenta.porneste({ om, env, clientDat: client });
  for (let i = 0; i < 50 && client.stare() !== 'conectat'; i++) await new Promise((r) => setTimeout(r, 20));
  return { c, client, cere: (op, p = {}) => ipc.cere(om, op, p, { env }) };
}

test('componenta: `mesaje` și `cauta` arată raspuns_la doar la răspunsuri; celelalte mesaje rămân neschimbate', async () => {
  const k = await pornita();
  try {
    const m = await k.cere('mesaje', { conversatie: GRUP, limita: 10 });
    const dupa = Object.fromEntries(m.map((x) => [x.id, x]));
    assert.deepEqual(dupa['g-2'].raspuns_la, { id: 'g-1', de_la: 'Ana', text: 'Facturile se trimit vineri' });
    assert.deepEqual(dupa['g-3'].raspuns_la, { id: 'g-2', de_la: 'Bob', text: 'Perfect, mulțumesc' });
    assert.deepEqual(dupa['g-5'].raspuns_la, { id: '3EB0NEARHIVAT', de_la: 'Ana', text: 'Ceva mai vechi' });
    for (const id of ['g-1', 'g-4']) assert.equal('raspuns_la' in dupa[id], false, `${id} nu e răspuns`);
    assert.deepEqual(Object.keys(dupa['g-1']), ['id', 'ora', 'de_la', 'text']);
    const g = await k.cere('cauta', { text: 'trimit eu' });
    assert.equal(g.length, 1);
    assert.equal(g[0].conversatie, GRUP);
    assert.deepEqual(g[0].raspuns_la, { id: 'g-2', de_la: 'Bob', text: 'Perfect, mulțumesc' });
  } finally { await k.c.opreste('proba'); }
});

test('componenta: un mesaj primit ca reply cât componenta e pornită intră în arhivă cu citatul', async () => {
  const k = await pornita();
  try {
    await k.cere('mesaje', { conversatie: GRUP });
    const m = { ts: 1761000500, de_la: BOB, text: 'Reply nou', raspuns_la: 'g-4', citat: { de_la: ANA, text: 'Mesaj obișnuit' } };
    const id = k.client.primeste(GRUP, 'Reply nou', { raspuns_la: m.raspuns_la, citat: m.citat });
    const g = await k.cere('cauta', { text: 'Reply nou' });
    assert.deepEqual(g.map((x) => x.id), [id]);
    assert.deepEqual(g[0].raspuns_la, { id: 'g-4', de_la: 'Ana', text: 'Mesaj obișnuit' });
  } finally { await k.c.opreste('proba'); }
});

// ---------- Numele pentru id-urile @lid ----------
const LID_ANA = '155000000000011@lid';
const LID_BOB = '155000000000012@lid';
const LID_NECUNOSCUT = '155000000000099@lid';

test('arhiva: numele unui autor — agendă, apoi numele de profil din mesaj, apoi cel din contacte, apoi id-ul; și pe celălalt id al persoanei', () => {
  const a = arhivaLib.deschide(temp());
  try {
    a.salveazaMesaje([
      mesaj('3EB0A001', LID_ANA, null, 1000, 'Salut'),
      mesaj('3EB0A002', LID_BOB, 'Profil Bob', 1100, 'Bună'),
      mesaj('3EB0A003', LID_NECUNOSCUT, null, 1200, 'Eu cine sunt?'),
      mesaj('3EB0A004', ANA, 'Profil Ana', 1300, 'Același om, alt id'),
    ]);
    const dupa = (stanza, autor) => a.autor(a.mesaj(idMesaj(stanza, autor)));
    // Fără nimic despre ele: id-ul, ca până acum; numele de profil din mesaj, când există.
    assert.equal(dupa('3EB0A001', LID_ANA), LID_ANA);
    assert.equal(dupa('3EB0A002', LID_BOB), 'Profil Bob');
    // Contactul aflat de la WhatsApp: numele din agendă bate numele de profil din mesaj; aliasul dă numele și pe celălalt id.
    a.salveazaContacte([{ id: LID_ANA, nume: 'Ana Agendă', push: 'Profil Ana', alias: ANA }, { id: LID_BOB, nume: null, push: 'Bob Contact', alias: null }]);
    assert.equal(dupa('3EB0A001', LID_ANA), 'Ana Agendă');
    assert.equal(dupa('3EB0A004', ANA), 'Ana Agendă', 'celălalt id al persoanei primește același nume');
    assert.equal(dupa('3EB0A002', LID_BOB), 'Profil Bob', 'fără agendă, numele din mesaj (de la captare) rămâne');
    assert.equal(dupa('3EB0A003', LID_NECUNOSCUT), LID_NECUNOSCUT);
    // Un contact fără alte surse: numele de profil din contacte.
    assert.equal(a.nume(LID_BOB), 'Bob Contact', 'fără mesaj la îndemână, numele de profil din contacte');
    a.salveazaContacte([{ id: '155000000000013@lid', nume: null, push: 'Doar profil', alias: null }]);
    assert.equal(a.nume('155000000000013@lid'), 'Doar profil');
    // O salvare fără nume nu șterge numele știut.
    a.salveazaContacte([{ id: LID_ANA, nume: null, push: null, alias: null }]);
    assert.equal(a.nume(LID_ANA), 'Ana Agendă');
  } finally { a.inchide(); }
});

test('arhiva: citatul își numește autorul `@lid` din contacte; „eu” rămâne „eu”; id-urile fără nume se cer o singură dată pe zi', () => {
  const a = arhivaLib.deschide(temp());
  try {
    a.salveazaMesaje([
      mesaj('3EB0B001', BOB, 'Bob', 1100, 'Răspund', { raspuns_la: '3EB0VECHI9', citat: { de_la: LID_ANA, text: 'Mesaj mai vechi' } }),
      mesaj('3EB0B002', BOB, 'Bob', 1200, 'Încă unul', { raspuns_la: '3EB0VECHI8', citat: { de_la: LID_NECUNOSCUT, text: 'Alt vechi' } }),
      { id: `true_${GRUP}_3EB0B003`, conversatie: GRUP, ts: 1300, de_la: '40700000010@c.us', eu: true, tip: 'chat', text: 'al meu', raspuns_la: '3EB0VECHI7', citat: { de_la: '40700000010@c.us', text: 'propriu' } },
    ]);
    assert.deepEqual(a.deRezolvat().sort(), [LID_ANA, BOB, LID_NECUNOSCUT].sort());
    a.salveazaContacte([{ id: LID_ANA, nume: 'Ana Agendă', push: null, alias: ANA }, { id: LID_NECUNOSCUT, nume: null, push: null, alias: null }]);
    assert.deepEqual(a.deRezolvat(), [BOB], 'cel încercat azi fără nume nu se mai cere; cel cu nume, nici atât');
    assert.equal(a.citat(a.mesaj(idMesaj('3EB0B001', BOB))).de_la, 'Ana Agendă');
    assert.equal(a.citat(a.mesaj(idMesaj('3EB0B002', BOB))).de_la, LID_NECUNOSCUT);
    assert.equal(a.citat(a.mesaj(`true_${GRUP}_3EB0B003`)).de_la, 'eu');
  } finally { a.inchide(); }
});

test('arhiva: „stanza” se potrivește fără deosebire de litere și, ca plasă, și în altă conversație; un mesaj deja arhivat își completează numele de profil', () => {
  const a = arhivaLib.deschide(temp());
  try {
    const ALTUL = '120363000000000008@g.us';
    a.salveazaMesaje([
      { ...mesaj('3EB0C001', ANA, 'Ana', 1000, 'Citat'), id: `false_${ALTUL}_3EB0C001_${ANA}`, conversatie: ALTUL },
      mesaj('3EB0C002', BOB, 'Bob', 1100, 'Reply', { raspuns_la: '3eb0c001' }),
      mesaj('3EB0C003', LID_BOB, null, 1200, 'Fără nume'),
    ]);
    assert.equal(a.citat(a.mesaj(idMesaj('3EB0C002', BOB))).text, 'Citat');
    a.salveazaMesaje([mesaj('3EB0C003', LID_BOB, 'Profil Bob', 1200, 'Fără nume')]);
    assert.equal(a.mesaj(idMesaj('3EB0C003', LID_BOB)).de_la_nume, 'Profil Bob');
  } finally { a.inchide(); }
});

test('componenta: autorii `@lid` primesc numele din agendă (și pe celălalt id) la citire, la `mesaje`, `cauta` și în citat', async () => {
  const k = await pornita({
    eu: { id: '40700000010@c.us', nume: 'Omul de probă' },
    contacte: [{ id: ANA, nume: 'Ana Agendă', numar: '40700000011', lid: LID_ANA }, { id: BOB, nume: null, pushname: 'Profil Bob', numar: '40700000012', lid: LID_BOB }],
    conversatii: [{
      id: GRUP, nume: 'Grupul de probă', grup: true,
      mesaje: [
        { id: 'l-1', ts: 1761000000, de_la: LID_ANA, text: 'Mesaj de la un lid cu agendă' },
        { id: 'l-2', ts: 1761000100, de_la: LID_BOB, text: 'Mesaj de la un lid cu profil', raspuns_la: 'l-1', citat: { de_la: LID_ANA, text: 'Mesaj de la un lid cu agendă' } },
        { id: 'l-3', ts: 1761000200, de_la: LID_NECUNOSCUT, text: 'Mesaj de la un lid necunoscut' },
      ],
    }],
  });
  try {
    let dupa = {};
    for (let i = 0; i < 50; i++) {
      const m = await k.cere('mesaje', { conversatie: GRUP, limita: 10 });
      dupa = Object.fromEntries(m.map((x) => [x.id, x]));
      if (dupa['l-1'].de_la !== LID_ANA) break;
      await new Promise((r) => setTimeout(r, 40));
    }
    assert.equal(dupa['l-1'].de_la, 'Ana Agendă');
    assert.equal(dupa['l-2'].de_la, 'Profil Bob');
    assert.equal(dupa['l-2'].raspuns_la.de_la, 'Ana Agendă');
    assert.equal(dupa['l-3'].de_la, LID_NECUNOSCUT, 'ce WhatsApp nu știe rămâne id');
    const g = await k.cere('cauta', { text: 'lid cu profil' });
    assert.equal(g[0].de_la, 'Profil Bob');
    // Un mesaj nou de la un autor necunoscut declanșează o cerere de nume, singură.
    k.client.primeste(GRUP, 'Altul', { raspuns_la: null, citat: null });
  } finally { await k.c.opreste('proba'); }
});
