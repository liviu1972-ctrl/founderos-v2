'use strict';
// Vocea pe oameni (Liviu, 22 nov. 2026): câți oameni (N = rotunjit(1 / Σ p²), între 5 și 10, pe zilele de contact),
// pragul de text, legarea emailului de WhatsApp, rândul de canal doar la diferență, oamenii scoși care nu intră;
// apoi de la cap la coadă, într-un loc personal de probă: alegerea, importurile, cifrele pe om. Date inventate.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const temp = require('./temp');
const VO = require('../nucleu/voce-oameni');
const P = require('../nucleu/profil');
const cifre = require('../nucleu/cifre');

const PROGRAM = path.resolve(__dirname, '..');
const ACUM = new Date('2026-11-20T18:00:00');
const zi = (i) => new Date(Date.UTC(2026, 10, 1) - i * 86400000).toISOString().slice(0, 10);
const EU = 'mara@exemplu.test';
// un om cu `zile` emailuri trimise doar lui, în zile diferite
const emailuri = (nume, adresa, zile, de = 0) => Array.from({ length: zile }, (_, i) => ({ data: zi(de + i), catre: `${nume} <${adresa}>` }));

test('câți oameni: exemplele lui Liviu și două de mijloc', () => {
  assert.strictEqual(VO.numarul(Array(20).fill(0.05)), 10, '20 de oameni cu 5% fiecare → 10');
  assert.strictEqual(VO.numarul([0.4, 0.3, ...Array(18).fill(0.3 / 18)]), 5, '40%, 30%, restul egal → 5');
  assert.strictEqual(VO.numarul([0.25, 0.15, 0.1, 0.1, ...Array(16).fill(0.4 / 16)]), 9);
  assert.strictEqual(VO.numarul([0.3, 0.2, 0.1, ...Array(17).fill(0.4 / 17)]), 7);
  assert.strictEqual(VO.numarul([1]), 5, 'un singur om: tot între 5 și 10');
  assert.strictEqual(VO.numarul([]), 0);
  // aceleași două exemple, din zilele de contact
  const egal = VO.alege({ email: Array.from({ length: 20 }, (_, k) => emailuri(`Om${k}`, `om${k}@x.test`, 10)).flat(), adrese: [EU], acum: ACUM });
  assert.deepStrictEqual([egal.mod, egal.candidati, egal.n, egal.alesi.length, egal.alesi[0].pondere], ['zile', 20, 10, 10, 5]);
  const doi = VO.alege({ email: [...emailuri('Ana', 'ana@x.test', 120), ...emailuri('Bogdan', 'b@x.test', 90), ...Array.from({ length: 18 }, (_, k) => emailuri(`Om${k}`, `om${k}@x.test`, 5)).flat()], adrese: [EU], acum: ACUM });
  assert.deepStrictEqual([doi.n, doi.alesi[0].pondere, doi.alesi[1].pondere], [5, 40, 30]);
});

test('pragul de text: cine are sub 8 texte e sărit și intră următorul; mai puțini de 5 se spun', () => {
  // „Cristi” are zile multe pe WhatsApp, dar fără text cu litere nu există zilele; aici are doar 6 emailuri
  const r = VO.alege({
    email: [...emailuri('Ana', 'ana@x.test', 40), ...emailuri('Bogdan', 'b@x.test', 30), ...emailuri('Cristi', 'c@x.test', 6), ...emailuri('Dana', 'd@x.test', 20),
      ...emailuri('Elena', 'e@x.test', 15), ...emailuri('Florin', 'f@x.test', 12), ...emailuri('Gina', 'g@x.test', 10), ...emailuri('Horia', 'h@x.test', 9)],
    adrese: [EU], acum: ACUM,
  });
  assert.strictEqual(r.n, 6, '1 / Σ p² = 5,78');
  assert.deepStrictEqual(r.alesi.map((o) => o.nume), ['Ana', 'Bogdan', 'Dana', 'Elena', 'Florin', 'Gina']);
  assert.deepStrictEqual(r.sariti, [{ nume: 'Cristi', motiv: 'prea puține texte (6, trebuie 8)' }]);
  assert.deepStrictEqual(r.rezerve.map((o) => o.nume), ['Horia']);
  const putini = VO.alege({ email: [...emailuri('Ana', 'ana@x.test', 40), ...emailuri('Bogdan', 'b@x.test', 9), ...emailuri('Cristi', 'c@x.test', 3)], adrese: [EU], acum: ACUM });
  assert.deepStrictEqual([putini.n, putini.alesi.length, putini.mai_putini], [5, 2, true]);
});

test('zilele: un email cu copii sau cu doi destinatari nu e „în doi”; mai vechi de 24 de luni nu contează; o zi pe două canale e una', () => {
  const r = VO.alege({
    email: [
      ...emailuri('Ana Pop', 'ana@x.test', 10),
      { data: zi(0), catre: 'Ana Pop <ana@x.test>, Bogdan <b@x.test>' }, // doi în „Către”: nu
      { data: '2023-01-10', catre: 'Ana Pop <ana@x.test>' }, // mai vechi de 24 de luni
      { data: zi(1), catre: `Mara <${EU}>, Ana Pop <ana@x.test>` }, // omul însuși nu se numără
      { data: zi(50), catre: 'ana.pop@personal.test' }, // altă adresă, fără nume: alt om (nu se ghicește)
    ],
    whatsapp: [{ id: '1@c.us', nume: 'Ana Pop', zile: [zi(0), zi(1), zi(30)] }],
    adrese: [EU], acum: ACUM,
  });
  const ana = r.alesi.find((o) => o.nume === 'Ana Pop');
  assert.strictEqual(ana.zile, 11, '10 zile de email ∪ 3 de WhatsApp, două la fel');
  assert.deepStrictEqual(ana.texte, { email: 11, whatsapp: 3 });
  assert.deepStrictEqual(ana.conversatii, [{ id: '1@c.us', nume: 'Ana Pop' }]);
});

test('legarea email–WhatsApp: numele întreg, apoi prenumele doar când e unic de ambele părți', () => {
  const r = VO.alege({
    email: [...emailuri('Oana Pop', 'oana@x.test', 10), ...emailuri('Andrei Ene', 'andrei@x.test', 10), ...emailuri('Andrei Marin', 'am@x.test', 10, 20), ...emailuri('Ioana Rus', 'ioana@x.test', 10)],
    whatsapp: [
      { id: '1@c.us', nume: 'Oana', zile: [zi(100), zi(101)] }, // prenume unic → Oana Pop
      { id: '2@c.us', nume: 'Andrei', zile: [zi(100), zi(101)] }, // doi Andrei în emailuri → nu se leagă
      { id: '3@c.us', nume: 'Ioana Rus', zile: [zi(100), zi(101)] }, // nume întreg
    ],
    adrese: [EU], acum: ACUM,
  });
  const cu = (n) => [...r.alesi, ...r.rezerve].find((o) => o.nume === n) || r.sariti.find((o) => o.nume === n);
  assert.deepStrictEqual(cu('Oana Pop').texte, { email: 10, whatsapp: 2 });
  assert.deepStrictEqual(cu('Ioana Rus').texte, { email: 10, whatsapp: 2 });
  assert.deepStrictEqual(cu('Andrei Ene').texte, { email: 10, whatsapp: 0 });
  assert.ok(r.sariti.some((o) => o.nume === 'Andrei'), 'conversația cu „Andrei” rămâne a ei, cu prea puține texte');
});

test('oamenii scoși nu intră: adresa sau domeniul din R0, conversația scoasă (cu emailurile omului legat de ea)', () => {
  const r = VO.alege({
    email: [...emailuri('Ana', 'ana@x.test', 30), ...emailuri('Medicul', 'dr@clinica.test', 30), ...emailuri('Sora mea', 'sora@x.test', 30), ...emailuri('Bogdan', 'b@x.test', 10)],
    whatsapp: [{ id: 'scoasa:Sora mea', nume: 'Sora mea', zile: [], scoasa: true }],
    adrese: [EU], fara: ['clinica.test'], acum: ACUM,
  });
  const toti = [...r.alesi, ...r.rezerve, ...r.sariti].map((o) => o.nume);
  assert.deepStrictEqual(toti.sort(), ['Ana', 'Bogdan']);
  assert.strictEqual(r.scoase, 2);
});

test('varianta de rezervă: o sursă fără zile → ponderea e media ponderilor pe canale', () => {
  const r = VO.alege({
    email: [{ catre: 'Ana <ana@x.test>', mesaje: 30 }, { catre: 'Bogdan <b@x.test>', mesaje: 10 }],
    whatsapp: [{ id: '1@c.us', nume: 'Bogdan', zile: Array.from({ length: 30 }, (_, i) => zi(i)) }, { id: '2@c.us', nume: 'Cristi', zile: Array.from({ length: 10 }, (_, i) => zi(i)) }],
    adrese: [EU], acum: ACUM,
  });
  assert.strictEqual(r.mod, 'medie-canale');
  // email: Ana 75%, Bogdan 25%; WhatsApp: Bogdan 75%, Cristi 25% → Bogdan 50%, Ana 37,5%, Cristi 12,5%
  assert.deepStrictEqual([...r.alesi].map((o) => [o.nume, o.pondere, o.zile]), [['Bogdan', 50, null], ['Ana', 37.5, null], ['Cristi', 12.5, null]]);
});

test('antetul „Către”: numele și adresele', () => {
  assert.deepStrictEqual(VO.persoane('"Oana Pop" <Oana@X.test>, b@y.test; Ion <ion@z.test>'), [
    { adresa: 'oana@x.test', nume: 'Oana Pop' }, { adresa: 'b@y.test', nume: null }, { adresa: 'ion@z.test', nume: 'Ion' }]);
});

const f = (o) => ({ texte: 10, cu_salut_procent: 90, litera_mica_procent: 5, diacritice_texte_procent: 95, cuvinte_pe_text: 60, ...o });
// Observația din 30 nov. (Luciana: 12 emailuri, 27 de zile de WhatsApp, un rând comun care descria WhatsApp-ul):
// cu destule texte pe ambele canale, vocea se scrie pe fiecare canal, oricare ar fi cifrele.
test('vocea pe canal: cu cel puțin 5 texte pe fiecare canal, rânduri pe canal oricum; diferențele limpezi, și lungimea', () => {
  assert.deepStrictEqual(VO.peCanal({ email: f(), whatsapp: f({ cu_salut_procent: 70, litera_mica_procent: 30 }) }), { diferente: [] }, 'cifre apropiate: tot pe canal');
  assert.deepStrictEqual(VO.peCanal({ email: f(), whatsapp: f({ cuvinte_pe_text: 8 }) }).diferente, [{ ce: 'lungimea (cuvinte pe text)', email: 60, whatsapp: 8 }], 'mult mai scurt e o diferență a omului');
  assert.deepStrictEqual(VO.peCanal({ email: f(), whatsapp: f({ cuvinte_pe_text: 35 }) }).diferente, [], 'sub de două ori: nu se spune');
  assert.deepStrictEqual(VO.peCanal({ email: f({ texte: 12 }), whatsapp: f({ texte: 27, cu_salut_procent: 5, litera_mica_procent: 80, diacritice_texte_procent: 10, cuvinte_pe_text: 9 }) }), {
    diferente: [
      { ce: 'salutul', email: 90, whatsapp: 5 }, { ce: 'literele mici la început', email: 5, whatsapp: 80 }, { ce: 'diacriticele', email: 95, whatsapp: 10 },
      { ce: 'lungimea (cuvinte pe text)', email: 60, whatsapp: 9 }],
  });
  assert.strictEqual(VO.peCanal({ email: f(), whatsapp: f({ texte: 4, cu_salut_procent: 0 }) }), null, 'sub 5 texte pe un canal: un singur rând, al canalului citit');
  assert.strictEqual(VO.peCanal({ email: f(), whatsapp: null }), null);
});

test('profilul: vocea pe om, sub rândul lui din „Oamenii”, ajunge la „cum” (panoul o arată deja)', () => {
  const loc = temp('founderos-oameni-profil-');
  fs.mkdirSync(path.join(loc, 'cunoastere', 'profil'), { recursive: true });
  fs.writeFileSync(path.join(loc, 'cunoastere', 'profil', 'oameni.md'), [
    '# Oamenii', '',
    '- Oana, comenzi · Atelier Nord · categoria: echipa (confirmat, 2026-11-20)',
    '  - cum îi scrii: tutuit, scurt și direct (dedus; sursa: 18 emailuri, 20 de zile de mesaje WhatsApp)',
    '  - pe WhatsApp: fără salut, litere mici (dedus; sursa: 20 de zile de mesaje WhatsApp)',
    '- Ioana, arhitecta · categoria: partenerii · cum îi scrii: politicos (confirmat, 2026-11-20)',
    '- Sorin, client · categoria: clienții (dedus; sursa: 5 emailuri)', '',
  ].join('\n'));
  const o = P.oameni(loc).oameni;
  assert.deepStrictEqual(o.map((x) => [x.nume, x.cum]), [['Oana', 'tutuit, scurt și direct; pe WhatsApp: fără salut, litere mici'], ['Ioana', 'politicos'], ['Sorin', null]]);
  assert.strictEqual(o[0].stare, 'confirmat', 'starea rândului omului rămâne a lui');
});

// ---------- De la cap la coadă, într-un loc personal de probă ----------

const node = (args, cwd) => execFileSync('node', args, { cwd, stdio: 'pipe', encoding: 'utf8', env: process.env });
function eml({ id, catre, data, corp, subiect = 'Comanda' }) {
  return `Message-ID: <${id}>\nFrom: Mara Ilie <${EU}>\nTo: ${catre}\nDate: ${data}\nSubject: ${subiect}\n\n${corp}`;
}

test('de la cap la coadă: alegerea din antete și WhatsApp, cota în plan, importurile, cifrele pe om, fără adrese în cifre', () => {
  const radacina = temp('founderos-oameni-');
  process.env.FOUNDEROS_CLAUDE_HOME = path.join(radacina, 'profil-claude');
  const personal = path.join(radacina, 'personal');
  node([path.join(PROGRAM, 'loc-nou.js'), personal, '--nume', 'Mara Ilie', '--fel', 'personal', '--om', 'mara', '--nume-om', 'Mara Ilie', '--asistent', 'Ada'], radacina);
  // arhiva WhatsApp: Oana (în doi, des, fără salut și diacritice), un grup (nu contează), „Familia” scoasă
  const dirA = path.join(temp('founderos-oameni-wa-'), 'arhiva');
  const a = require(path.join(PROGRAM, 'sabloane', 'conectori', 'whatsapp', 'server', 'arhiva.js')).deschide(dirA);
  a.salveazaConversatii([{ id: '1@c.us', nume: 'Oana Pop', grup: false }, { id: 'g@g.us', nume: 'Echipa', grup: true }, { id: '2@c.us', nume: 'Familia mea', grup: false }]);
  const ts = (i) => Math.floor(new Date(Date.now() - (i + 1) * 86400000).setHours(10, 0, 0, 0) / 1000);
  const m = [];
  for (let i = 0; i < 25; i++) m.push({ id: `o${i}`, conversatie: '1@c.us', ts: ts(i), eu: true, de_la: 'eu', text: `ok, vin maine la ${i % 12 + 1}, pregatesti tu comanda?` });
  for (let i = 0; i < 40; i++) m.push({ id: `g${i}`, conversatie: 'g@g.us', ts: ts(i), eu: true, de_la: 'eu', text: 'salut tuturor' });
  for (let i = 0; i < 30; i++) m.push({ id: `f${i}`, conversatie: '2@c.us', ts: ts(i), eu: true, de_la: 'eu', text: 'TAINA familiei' });
  a.salveazaMesaje(m.map((x) => ({ ...x, redirectionat: false })));
  a.inchide();
  const arhiva = path.join(dirA, 'whatsapp.db');
  cifre.scrie(personal, { whatsapp: { scoase: [{ nume: 'Familia mea', fel: 'in-doi' }] } });
  // antetele: Oana (email, cu salut și diacritice) și încă șase oameni
  const oameni = [['Oana Pop', 'oana@atelier.test', 30], ['Radu Ene', 'radu@furnizor.test', 25], ['Ioana Rus', 'ioana@arhitect.test', 20], ['Sorin Lupu', 'sorin@hotel.test', 15], ['Dan Mihai', 'dan@banca.test', 12], ['Ilie Tudor', 'ilie@x.test', 10], ['Paul Neagu', 'paul@x.test', 9]];
  const antete = oameni.flatMap(([n, ad, z]) => Array.from({ length: z }, (_, i) => ({ data: new Date(Date.now() - (i * 3 + 2) * 86400000).toISOString().slice(0, 10), catre: `${n} <${ad}>` })));
  fs.writeFileSync(path.join(radacina, 'antete.json'), JSON.stringify(antete));
  const alege = JSON.parse(node([path.join(PROGRAM, 'voce.js'), 'oameni', 'alege', '--antete', path.join(radacina, 'antete.json'), '--adrese', EU, '--arhiva', arhiva], personal));
  assert.strictEqual(alege.whatsapp, true);
  assert.ok(!alege.alesi.concat(alege.rezerve).some((o) => /Familia|Echipa/.test(o.nume)), 'grupul și conversația scoasă nu sunt candidați');
  assert.strictEqual(alege.alesi[0].nume, 'Oana Pop');
  assert.deepStrictEqual(alege.alesi[0].texte, { email: 30, whatsapp: 25 });
  // oameni.json e local, ignorat de Git
  assert.ok(fs.existsSync(path.join(personal, '.founderos', 'voce', 'oameni.json')));
  assert.strictEqual(execFileSync('git', ['status', '--porcelain', '--', '.founderos'], { cwd: personal, encoding: 'utf8' }).trim(), '');
  // planul are cota pe oameni
  const plan = JSON.parse(node([path.join(PROGRAM, 'voce.js'), 'plan', '--de-la', '2020-01-01', '--json'], personal));
  assert.deepStrictEqual(plan.oameni[0], { nume: 'Oana Pop', rezerva: false, cota: 20, interogare: 'in:sent to:(oana@atelier.test)' });
  // emailurile citite: 12 către Oana (cu salut și diacritice), 9 către Radu, unul către Oana cu copie la Radu (nu e în doi)
  const sursa = path.join(radacina, 'sursa');
  fs.mkdirSync(sursa);
  // către Oana: 8 treburi noi (cu context și motiv) și 4 răspunsuri scurte („Re:”)
  for (let i = 0; i < 12; i++) {
    const nou = i < 8;
    fs.writeFileSync(path.join(sursa, `o${i}.eml`), eml({
      id: `o${i}@x`, catre: 'Oana Pop <oana@atelier.test>', data: `Mon, ${i + 1} Nov 2026 09:00:00 +0200`, subiect: nou ? 'Comanda' : 'Re: Comanda',
      corp: nou ? `Bună, Oana,\n\nTe rog să pregătești comanda numărul ${i} până mâine la prânz, fiindcă vine clientul joi dimineață și cred că ar fi bine să verificăm împreună stocul de plăci înainte.\n\nMulțumesc,\nMara` : `Bună, Oana,\n\nDa, e bine așa.\n\nMara`,
    }));
  }
  for (let i = 0; i < 9; i++) fs.writeFileSync(path.join(sursa, `r${i}.eml`), eml({ id: `r${i}@x`, catre: 'radu@furnizor.test', data: `Tue, ${i + 1} Oct 2026 10:00:00 +0300`, corp: `Bună ziua,\n\nVă rog să ne trimiteți oferta pentru plăcile de ${i + 16} mm.\n\nCu stimă,\nMara Ilie` }));
  fs.writeFileSync(path.join(sursa, 'c.eml'), eml({ id: 'c@x', catre: 'Oana Pop <oana@atelier.test>, radu@furnizor.test', data: 'Wed, 5 Nov 2026 09:00:00 +0200', corp: 'Bună amândurora, vă scriu amândurora despre livrarea de joi.' }));
  fs.copyFileSync(path.join(sursa, 'o0.eml'), path.join(sursa, 'o0-dublura.eml'));
  const imp = JSON.parse(node([path.join(PROGRAM, 'voce.js'), 'importa', sursa, '--adrese', EU, '--fire', '0'], personal));
  assert.strictEqual(imp.ale_lui, 22, 'dublura (același Message-ID) se citește o dată');
  assert.match(fs.readFileSync(imp.fisiere.corpus, 'utf8'), /## 2026-11-0\d · atelier\.test · Oana Pop\n/);
  assert.deepStrictEqual(imp.oameni.masurati.map((o) => [o.nume, o.emailuri, o.whatsapp]), [['Oana Pop', 12, 0], ['Radu Ene', 9, 0]]);
  assert.ok(imp.oameni.sariti.some((o) => o.nume === 'Ioana Rus' && /prea puține texte citite \(0/.test(o.motiv)));
  // WhatsApp: Oana primește zilele de mesaje; cu ambele canale citite, vocea se scrie pe canal, iar cifrele arată
  // ce diferă limpede (emailul, cu salut, majuscule, diacritice și mai lung)
  const w = JSON.parse(node([path.join(PROGRAM, 'voce.js'), 'whatsapp', 'importa', '--arhiva', arhiva], personal));
  const oana = w.oameni.masurati.find((o) => o.nume === 'Oana Pop');
  assert.deepStrictEqual([oana.emailuri, oana.whatsapp, oana.sursa], [12, 20, '12 emailuri, 20 de zile de mesaje WhatsApp']);
  assert.deepStrictEqual(oana.pe_canal.diferente.map((d) => d.ce), ['salutul', 'literele mici la început', 'diacriticele', 'lungimea (cuvinte pe text)']);
  // pe email, răspunsul și treaba nouă, separat
  assert.deepStrictEqual([oana.email_feluri.raspuns.texte, oana.email_feluri.nou.texte], [4, 8]);
  assert.ok(oana.email_feluri.nou.cuvinte_pe_text > 3 * oana.email_feluri.raspuns.cuvinte_pe_text, 'treaba nouă e mult mai lungă decât răspunsul');
  const radu = w.oameni.masurati.find((o) => o.nume === 'Radu Ene');
  assert.deepStrictEqual([radu.pe_canal, radu.email_feluri], [null, null], 'doar email, doar treburi noi: un rând, fără feluri');
  assert.doesNotMatch(fs.readFileSync(path.join(personal, '.founderos', 'voce', 'oameni-whatsapp.json'), 'utf8'), /TAINA|salut tuturor/);
  // cifrele: nume și cifre, fără adrese
  const c = fs.readFileSync(path.join(personal, 'cunoastere', 'profil', 'cifre.yaml'), 'utf8');
  assert.doesNotMatch(c, /@/);
  assert.strictEqual(cifre.citeste(personal).oameni_voce.masurat[0].nume, 'Oana Pop');
  const scris = cifre.citeste(personal).oameni_voce.masurat[0];
  assert.deepStrictEqual([scris.pe_canal, scris.email_feluri], [oana.pe_canal, oana.email_feluri], 'cifre.yaml se citește înapoi întocmai');
});
