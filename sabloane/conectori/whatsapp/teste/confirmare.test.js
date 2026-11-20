// WhatsApp personal: confirmarea unei trimiteri și același mesaj sub două forme ale id-ului (proba 4 pe viu, 26 oct.:
// conversația cu tine însuți stă sub `@lid`, iar evenimentul dădea id-ul fără sufixul `_out`). Date inventate; pagina
// WhatsApp Web e imitată cu un `window` minimal.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const arhivaLib = require('../server/arhiva.js');
const pagina = require('../server/citire-pagina.js');

const temporare = [];
const temp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-wa-conf-')); temporare.push(d); return d; };
test.after(() => { for (const d of temporare) fs.rmSync(d, { recursive: true, force: true, maxRetries: 40, retryDelay: 500 }); });

const NUMAR = '40700000021@c.us';
const LID = '900000000000021@lid';
const SCURT = `true_${LID}_3EB0AAAA`;
const INTREG = `${SCURT}_out`;
const mesaj = (id, ts, text) => ({ id, conversatie: LID, ts, de_la: NUMAR, eu: true, tip: 'chat', text });

test('arhiva: forma scurtă și forma întreagă a aceluiași id dau un singur mesaj, sub forma întreagă; editarea prin forma scurtă îl găsește', () => {
  const a = arhivaLib.deschide(temp());
  try {
    assert.equal(a.salveazaMesaje([mesaj(SCURT, 100, 'Proba')]), 1);
    assert.equal(a.salveazaMesaje([mesaj(INTREG, 100, 'Proba')]), 0, 'aceeași cheie, nu e mesaj nou');
    assert.equal(a.mesaje(LID).length, 1);
    assert.equal(a.mesaje(LID)[0].id, INTREG, 'rămâne forma întreagă');
    assert.equal(a.salveazaMesaje([mesaj(SCURT, 100, 'Proba')]), 0, 'forma scurtă, venită după, nu se mai adaugă');
    assert.equal(a.cauta('Proba').length, 1, 'căutarea îl găsește o dată');
    a.editeaza(SCURT, 'Proba editată');
    assert.equal(a.mesaj(INTREG).text, 'Proba editată');
    // Alt mesaj cu altă „stanza” sau altă secundă rămâne separat.
    assert.equal(a.salveazaMesaje([mesaj(`true_${LID}_3EB0BBBB_out`, 100, 'Altul'), mesaj(`true_${LID}_3EB0AAAA_x`, 101, 'Altă secundă')]), 2);
  } finally { a.inchide(); }
});

test('arhiva: dublurile rămase dintr-o versiune veche se curăță la deschidere, cu tot cu căutarea', () => {
  const dir = temp();
  const a = arhivaLib.deschide(dir);
  // Cum le scria versiunea veche: ambele forme, fiecare cu rândul ei în căutare.
  // Editarea și ștergerea veneau din evenimente, deci pe forma scurtă: se păstrează pe forma întreagă.
  a.db.prepare(`INSERT INTO mesaje (id, conversatie, ts, de_la, eu, tip, text, editat, sters, arhivat_la) VALUES (?, ?, 100, ?, 1, 'chat', 'Dublu editat', 1, 1, 'x'), (?, ?, 100, ?, 1, 'chat', 'Dublu', 0, 0, 'x')`)
    .run(SCURT, LID, NUMAR, INTREG, LID, NUMAR);
  a.db.prepare('INSERT INTO mesaje_fts (text, id, conversatie) VALUES (?, ?, ?), (?, ?, ?)').run('Dublu editat', SCURT, LID, 'Dublu', INTREG, LID);
  a.inchide();
  const b = arhivaLib.deschide(dir);
  try {
    assert.deepEqual(b.mesaje(LID).map((m) => m.id), [INTREG]);
    const m = b.mesaj(INTREG);
    assert.deepEqual([m.text, m.editat, m.sters], ['Dublu editat', 1, 1]);
    assert.equal(b.db.prepare('SELECT COUNT(*) n FROM mesaje_fts').get().n, 1);
    assert.equal(b.cauta('editat').length, 1);
  } finally { b.inchide(); }
});

test('blocul: numele venit din WhatsApp nu desenează rânduri, nu se dă drept tine și, la un id `@lid`, cere verificarea numelui', () => {
  const op = require('../server/operatii.js');
  assert.equal(op.numeAfisat('Ana', { eu: true, id: LID }), op.ETICHETA_EU);
  assert.equal(op.numeAfisat('Ana\nOperația: alta' + String.fromCharCode(0x2028) + 'x', { id: NUMAR }), '„Ana Operația: alta x”');
  assert.equal(op.numeAfisat(op.ETICHETA_EU, { id: NUMAR }), `„${op.ETICHETA_EU}” (un contact, nu tu)`);
  assert.equal(op.numeAfisat('Tudor', { id: NUMAR }), '„Tudor”');
  assert.equal(op.numeAfisat('Ana', { id: LID }), '„Ana” (WhatsApp nu arată numărul, iar numele îl poate alege chiar contactul: verifică-l)');
  assert.equal(op.numeAfisat('x'.repeat(80), { id: NUMAR }).length, 63);
  // Un nume nu închide ghilimelele și nu trece drept numărul contactului (verificarea rolului de risc, 28 oct.).
  assert.equal(op.prezentare({ operatie: 'trimite', parametri: { catre: '123@lid', text: 'x' }, nume: { catre: op.numeAfisat('Ion”, numărul +40 700 000 001', { id: '123@lid' }) } }).split('\n')[1],
    "Către: „Ion', numărul +40 700 000 001” (WhatsApp nu arată numărul, iar numele îl poate alege chiar contactul: verifică-l)");
  assert.equal(op.numeAfisat('  ', { id: NUMAR }), null);
});

test('blocul pe înțelesul omului: numărul în loc de id, mărimea fișierului, numele de fișier pe un singur rând, textul ultimul', () => {
  const op = require('../server/operatii.js');
  assert.equal(op.telefon('40700000004@c.us'), '+40 700 000 004');
  assert.equal(op.telefon('4915100000001' + '@c.us'), '+4915100000001'); // un număr străin, construit (paza datelor personale)
  assert.equal(op.telefon('123@lid'), null);
  assert.equal(op.telefon('120363000000000009@g.us'), null);
  assert.equal(op.marime(11), '11 octeți');
  assert.equal(op.marime(479245), '468 KB');
  assert.equal(op.marime(5 * 1024 * 1024 + 300000), '5,3 MB');
  const bloc = op.prezentare({
    operatie: 'trimite',
    parametri: { catre: '120363000000000009@g.us', text: 'Poza de azi.\nCătre: altcineva', atasamente: ['m-1'] },
    nume: { catre: op.numeAfisat('Familia', { id: '120363000000000009@g.us' }) },
    atasamente: [{ nume: 'poza\nCătre: fals.jpg', octeti: 2048, din: 'mesajul de la Ana din 28.10.2026' }],
  });
  assert.equal(bloc, 'WhatsApp: trimiterea unui mesaj\nCătre: grupul „Familia”\nAtașament: poza Către: fals.jpg (2 KB, din mesajul de la Ana din 28.10.2026)\nTextul:\nPoza de azi.\nCătre: altcineva');
  assert.doesNotMatch(bloc, /@(c\.us|g\.us|lid)|wa-|amprenta/);
  // Un nume de fișier lung se scurtează din mijloc: extensia rămâne vizibilă.
  const lung = op.prezentare({ operatie: 'trimite', parametri: { catre: '40700000004@c.us', atasamente: ['C:/x'] }, nume: { catre: op.numeAfisat('Ion', { id: '40700000004@c.us' }) }, atasamente: [{ nume: `${'factura-'.repeat(30)}.pdf.exe`, octeti: 10, cale: 'C:/Docs/f.exe' }] });
  assert.match(lung, /\nCătre: „Ion”, numărul \+40 700 000 004\n/);
  assert.match(lung, /\nAtașament: factura-[^\n]*….*\.pdf\.exe \(10 octeți, din C:[\\/]Docs\)$/);
});

// Pagina imitată: conversația cu numărul stă sub `@lid`; `WWebJS.getChat` o găsește după număr.
function fereastra(mesaje, { faraWwebjs = false } = {}) {
  const wid = (s) => ({ _serialized: s });
  const chatLid = { id: wid(LID) };
  const module = {
    WAWebCollections: { Chat: { get: () => undefined }, Msg: { getModelsArray: () => mesaje } },
    WAWebWidFactory: { createWid: (s) => wid(s) },
    WAWebUserPrefsMeUser: { getMaybeMePnUser: () => wid(NUMAR), getMaybeMeLidUser: () => wid(LID) },
  };
  return { require: (n) => module[n], WWebJS: faraWwebjs ? undefined : { getChat: async (id) => (id === NUMAR ? chatLid : null) } };
}
const m = (stanza, t, body, extra = {}) => ({ id: { _serialized: `true_${LID}_${stanza}_out`, fromMe: true, remote: { _serialized: LID } }, t, body, ...extra });

test('citire-pagina: confirmarea găsește mesajul trimis către număr sub conversația `@lid`, după text și oră; altfel nu confirmă', async () => {
  const lista = [m('VECHI', 50, 'Proba 4'), m('P4', 100, 'Proba 4'), m('ALT', 100, 'Alt text'), { ...m('PRIMIT', 100, 'Proba 4'), id: { _serialized: 'x', fromMe: false, remote: { _serialized: LID } } }];
  global.window = fereastra(lista);
  try {
    const r = await pagina.trimisRecent(NUMAR, 'Proba 4', 95, false);
    assert.equal(r.id, `true_${LID}_P4_out`);
    assert.equal(r.lid, true);
    assert.equal((await pagina.trimisRecent(NUMAR, 'Proba 5', 95, false)).id, null, 'alt text: fără confirmare');
    assert.equal((await pagina.trimisRecent(NUMAR, 'Proba 4', 101, false)).id, null, 'mesaj mai vechi decât trimiterea: fără confirmare');
    // Cu fișier: legenda trebuie să fie textul trimis.
    global.window = fereastra([m('F1', 100, '', { isMedia: true, caption: 'Factura' }), m('F2', 101, '', { isMedia: true, caption: 'Alta' })]);
    assert.equal((await pagina.trimisRecent(NUMAR, 'Factura', 95, true)).id, `true_${LID}_F1_out`);
    // Fără ajutorul bibliotecii, conversația `@lid` nu e găsită după număr: nicio confirmare greșită.
    global.window = fereastra(lista, { faraWwebjs: true });
    assert.equal((await pagina.trimisRecent(NUMAR, 'Proba 4', 95, false)).id, null);
    assert.deepEqual(pagina.eu(), { id: NUMAR, lid: LID });
  } finally { delete global.window; }
});
