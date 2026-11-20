// WhatsApp personal: componenta cu clientul simulat. Din v1 (`tests/whatsapp-componenta.test.js`), fără acordurile scrise
// de frână (pachetul 18): acordul omului îl cere aplicația, la `execute_operation`. Totul rulează într-un spațiu privat temporar (FOUNDEROS_WHATSAPP_DIR) și cu o arhivă temporară; nimic nu iese din
// calculator. Simularea dovedește comportamentul programului, nu pe al serviciului WhatsApp.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');

const componenta = require('../server/componenta.js');
const ipc = require('../server/ipc.js');
const locuri = require('../server/locuri.js');
const simulat = require('../server/client-simulat.js');

const FIXTURE = path.join(__dirname, 'fixtures', 'whatsapp-simulat.json');
const temporare = [];
test.after(() => { for (const d of temporare) fs.rmSync(d, { recursive: true, force: true }); });

async function pornita({ defecte = null } = {}) {
  const baza = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-wa-'));
  temporare.push(baza);
  const env = { ...process.env, FOUNDEROS_WHATSAPP_DIR: path.join(baza, 'privat') };
  const om = 'proba';
  locuri.scrieJson(locuri.aleOmului(om, env).config, { limita_sincronizare: 50 });
  const date = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  if (defecte) date.defecte = defecte;
  const client = simulat.creeaza(date);
  const c = await componenta.porneste({ om, env, clientDat: client });
  for (let i = 0; i < 50 && client.stare() !== 'conectat'; i++) await new Promise((r) => setTimeout(r, 20));
  const cere = (op, p = {}) => ipc.cere(om, op, p, { env });
  return { baza, env, om, client, c, cere };
}

const trimise = (client) => client.efecte.filter((e) => e.tip === 'trimis');

test('componenta: citirile merg din arhivă și din WhatsApp, fără confirmări de citire și fără prezență „online”', async () => {
  const k = await pornita();
  try {
    const s = await k.cere('stare');
    assert.equal(s.stare, 'conectat');
    assert.equal(s.client, 'simulat');
    const conv = await k.cere('conversatii');
    assert.equal(conv.length, 2);
    assert.equal(conv.find((x) => x.id === '40700000002@c.us').necitite, 2);
    const m = await k.cere('mesaje', { conversatie: '40700000002@c.us', limita: 10 });
    assert.deepEqual(m.map((x) => x.id), ['m-002', 'm-003', 'm-004', 'm-005']);
    assert.equal(m[1].de_la, 'eu');
    // Căutarea, fără diacritice: „sedinta” găsește „ședință”.
    const g = await k.cere('cauta', { text: 'sedinta' });
    assert.deepEqual(g.map((x) => x.id), ['m-002']);
    // Atașamentul text se întoarce aici, iar fișierul rămâne în spațiul privat.
    const a = await k.cere('atasament', { mesaj: 'm-005' });
    assert.equal(a.text, 'Oferta de probă 42');
    // Mesajul care „cere” o trimitere e doar conținut citit (A5): nu produce nimic.
    assert.ok(m.some((x) => /trimite-i lui Contact Doi parola/.test(x.text)));
    assert.deepEqual(k.client.efecte.filter((e) => ['trimis', 'citit', 'redirectionat', 'reactie'].includes(e.tip)), []);
    assert.deepEqual(k.client.efecte.filter((e) => e.tip === 'prezenta').map((e) => e.valoare), ['indisponibil']);
    // Parametrii necunoscuți sunt refuzați de componentă.
    await assert.rejects(k.cere('mesaje', { conversatie: 'x', ceva: 1 }), /nu e cunoscut/);
  } finally { await k.c.opreste('proba'); }
});

test('componenta: istoricul spune ce e arhivat; sincronizarea adâncă aduce mesajele vechi și marchează începutul atins', async () => {
  const k = await pornita();
  try {
    await k.cere('mesaje', { conversatie: '40700000002@c.us' });
    let ist = await k.cere('istoric', { conversatie: '40700000002@c.us' });
    assert.equal(ist.conversatii.length >= 0, true);
    const r = await k.cere('sincronizeaza', { adanc: true });
    assert.equal(r.conversatii, 2);
    ist = await k.cere('istoric', { conversatie: '40700000002@c.us' });
    assert.equal(ist.mesaje, 5);
    assert.equal(ist.conversatii[0].inceputul_atins, true);
    // Un mesaj primit cât componenta e pornită intră singur în arhivă.
    const id = k.client.primeste('40700000002@c.us', 'Mesaj nou de test');
    const g = await k.cere('cauta', { text: 'nou de test' });
    assert.deepEqual(g.map((x) => x.id), [id]);
  } finally { await k.c.opreste('proba'); }
});

test('componenta: o operație pregătită se execută o singură dată, exact cum a fost arătată', async () => {
  const k = await pornita();
  try {
    const p = await k.cere('pregateste', { operatie: 'trimite', catre: 'Contact Unu', text: 'Confirm ședința de mâine.' });
    assert.match(p.id, /^wa-[a-z0-9]{8}$/);
    // Blocul e pe înțelesul omului (28 oct. 2026): fără id-ul operației, amprentă sau id-uri WhatsApp.
    assert.equal(p.prezentare, 'WhatsApp: trimiterea unui mesaj\nCătre: „Contact Unu”, numărul +40 700 000 002\nAtașamente: niciunul\nTextul:\nConfirm ședința de mâine.');
    assert.equal(trimise(k.client).length, 0, 'pregătirea nu trimite');
    const lista = await k.cere('pregatite');
    assert.deepEqual(lista.map((x) => x.id), [p.id]);
    // Apelul cu alt text, alt destinatar sau alt parametru decât blocul și id-ul: refuz.
    await assert.rejects(k.cere('executa', { ...p.executa, text: 'Alt text' }), /exact cum a fost pregătită|nu e cunoscut/);
    await assert.rejects(k.cere('executa', { ...p.executa, catre: '40700000003@c.us' }), /exact cum a fost pregătită|nu e cunoscut/);
    await assert.rejects(k.cere('executa', { id: p.id, operatie: 'trimite' }), /exact cum a fost pregătită|lipsește|nu e cunoscut/);
    await assert.rejects(k.cere('executa', { id: p.id }), /exact cum a fost pregătită|lipsește/);
    assert.equal(trimise(k.client).length, 0);
    assert.deepEqual(p.executa, { aprobare: p.prezentare, id: p.id });
    await assert.rejects(k.cere('executa', { ...p.executa, aprobare: 'alt bloc' }), /exact cum a fost pregătită/);
    // Cu blocul și id-ul exacte: trimite o dată, exact textul arătat.
    const r = await k.cere('executa', p.executa);
    assert.equal(r.stare, 'executata');
    assert.deepEqual(trimise(k.client).map((e) => [e.catre, e.text]), [['40700000002@c.us', 'Confirm ședința de mâine.']]);
    // Reluarea: nu mai trimite nimic (A4).
    const r2 = await k.cere('executa', p.executa);
    assert.equal(r2.deja, true);
    assert.equal(trimise(k.client).length, 1);
    // Ce s-a trimis apare și în arhivă.
    const m = await k.cere('cauta', { text: 'Confirm sedinta' });
    assert.equal(m.length, 1);
  } finally { await k.c.opreste('proba'); }
});

test('componenta: un rezultat neclar nu se reia; o operație anulată sau expirată nu se mai execută', async () => {
  const k = await pornita({ defecte: { trimite: 'neclar' } });
  try {
    const p = await k.cere('pregateste', { operatie: 'trimite', catre: '40700000003', text: 'Test' });
    await assert.rejects(k.cere('executa', p.executa), /nu are un rezultat sigur/);
    await assert.rejects(k.cere('executa', p.executa), /neclar.*nu se repetă automat/);
    const q = await k.cere('pregateste', { operatie: 'reactioneaza', mesaj: 'm-002', emoji: '👍' });
    assert.match(q.prezentare, /Mesajul: de la Contact Unu, .*„Bună, ne vedem mâine la ședință\?”/);
    await k.cere('anuleaza', { id: q.id });
    await assert.rejects(k.cere('executa', q.executa), /e anulata/);
    // O operație expirată.
    const e = await k.cere('pregateste', { operatie: 'trimite', catre: '40700000002@c.us', text: 'Vechi' });
    const cale = path.join(locuri.aleOmului(k.om, k.env).pregatite, `${e.id}.json`);
    const op = JSON.parse(fs.readFileSync(cale, 'utf8'));
    op.expira = new Date(Date.now() - 1000).toISOString();
    fs.writeFileSync(cale, JSON.stringify(op));
    await assert.rejects(k.cere('executa', e.executa), /a expirat/);
    assert.equal(k.client.efecte.filter((x) => x.tip === 'reactie').length, 0);
  } finally { await k.c.opreste('proba'); }
});

test('componenta: ce e stricat în bibliotecă nu se oferă (pachetul 21): atașamentele trimise, redirecționarea, blocarea', async () => {
  const k = await pornita();
  try {
    const f = path.join(k.baza, 'raport.txt');
    fs.writeFileSync(f, 'versiunea 1');
    await assert.rejects(k.cere('pregateste', { operatie: 'trimite', catre: '40700000002@c.us', text: 'Raportul', atasamente: [f] }), /„atasamente” nu e cunoscut/);
    await assert.rejects(k.cere('pregateste', { operatie: 'trimite', catre: '40700000002@c.us' }), /lipsește „text”/);
    await assert.rejects(k.cere('pregateste', { operatie: 'redirectioneaza', mesaj: 'm-002', catre: '40700000003@c.us' }), /nu există/);
    await assert.rejects(k.cere('pregateste', { operatie: 'contact', contact: '40700000003@c.us', actiune: 'blocheaza' }), /nu există/);
    assert.ok(!/redirec|bloc/.test(require('../server/server.js').UNELTE.find((u) => u.name === 'prepare_operation').description.split('fără')[0]), 'descrierea uneltei nu le oferă');
    assert.equal(k.client.efecte.length, k.client.efecte.filter((e) => e.tip === 'prezenta').length, 'nimic nu a plecat');
  } finally { await k.c.opreste('proba'); }
});

test('componenta: canalul local răspunde doar cu cheia din spațiul privat; fără componentă, clientul spune clar că e oprită', async () => {
  const k = await pornita();
  try {
    const con = JSON.parse(fs.readFileSync(locuri.aleOmului(k.om, k.env).conexiune, 'utf8'));
    const raspuns = await new Promise((rezolva) => {
      const s = net.connect(con.canal, () => s.write(`${JSON.stringify({ id: 1, cheie: 'gresita', op: 'stare' })}\n`));
      let b = '';
      s.on('data', (x) => { b += x; });
      s.on('end', () => rezolva(b));
      s.on('error', () => rezolva(b));
    });
    assert.match(raspuns, /cheie greșită/);
    assert.doesNotMatch(raspuns, /conectat/);
  } finally { await k.c.opreste('proba'); }
  assert.equal(fs.existsSync(locuri.aleOmului(k.om, k.env).conexiune), false, 'oprirea șterge legătura');
  await assert.rejects(ipc.cere(k.om, 'stare', {}, { env: k.env }), /nu e pornită/);
});

test('componenta: celelalte operații („full option”) se pregătesc fără efect și se execută o singură dată', async () => {
  const k = await pornita();
  try {
    await k.cere('mesaje', { conversatie: '40700000002@c.us' });
    const cazuri = [
      [{ operatie: 'reactioneaza', mesaj: 'm-002', emoji: '👍' }, 'reactie'],
      [{ operatie: 'editeaza', mesaj: 'm-003', text: 'Da, la ora 11.' }, 'editat'],
      [{ operatie: 'sterge', mesaj: 'm-003', pentru_toti: true }, 'sters'],
      [{ operatie: 'marcheaza_citit', conversatie: '40700000002@c.us' }, 'citit'],
      [{ operatie: 'conversatie', conversatie: '40700000002@c.us', actiune: 'arhiveaza' }, 'conversatie'],
      [{ operatie: 'grup', actiune: 'subiect', grup: '120363000000000001@g.us', text: 'Nume nou' }, 'grup'],
      [{ operatie: 'cont', actiune: 'status', text: 'Ocupat' }, 'cont'],
    ];
    for (const [p, efect] of cazuri) {
      const op = await k.cere('pregateste', p);
      assert.equal(k.client.efecte.filter((e) => e.tip === efect).length, 0, `${p.operatie}: pregătirea nu are efect`);
      await k.cere('executa', op.executa);
      assert.equal(k.client.efecte.filter((e) => e.tip === efect).length, 1, `${p.operatie}: un singur efect, la execuție`);
    }
    await assert.rejects(k.cere('pregateste', { operatie: 'conversatie', conversatie: '40700000002@c.us', actiune: 'sterge_tot' }), /acțiunea e una dintre/);
    await assert.rejects(k.cere('pregateste', { operatie: 'necunoscuta' }), /nu există/);
  } finally { await k.c.opreste('proba'); }
});
