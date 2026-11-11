'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const s = require('../nucleu/sarcini');

const LIVIU = { de: 'om:liviu', client: 'claude', sesiune: 'abc' };

function locGol() {
  const loc = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-sarcini-'));
  fs.mkdirSync(path.join(loc, '.git'));
  return loc;
}

test('creare: fișierul stă în proiect, cu contractul și istoricul', () => {
  const loc = locGol();
  const S = s.creeaza(loc, { titlu: 'Verificarea lunară', responsabil: 'rol:ssm', pasi: ['Citește tabelul', 'Scrie raportul'] }, LIVIU);
  assert.match(S.id, /^s-\d{8}-[a-z0-9]{8}$/);
  assert.strictEqual(S.cale, `proiecte/general/sarcini/${S.id}.md`);
  const citita = s.citeste(loc, S.cale);
  assert.strictEqual(citita.editataInAfara, false);
  assert.strictEqual(citita.versiune, 1);
  assert.deepStrictEqual(citita.pasi.map((p) => p.text), ['Citește tabelul', 'Scrie raportul']);
  assert.deepStrictEqual(citita.istoric.map((e) => e.tip), ['creare']);
  assert.strictEqual(citita.contract, 'sarcina-v2');
});

test('creare repetabilă: aceeași cheie sau aceeași rulare nu face a doua sarcină', () => {
  const loc = locGol();
  const a = s.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', creare: 'cerere-12345678' }, LIVIU);
  const b = s.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', creare: 'cerere-12345678' }, LIVIU);
  assert.strictEqual(a.id, b.id);
  const r1 = s.creeaza(loc, { titlu: 'Rutina SSM', responsabil: 'rol:ssm', rutina: 'ssm-lunar', rulare: 'ssm-lunar@2026-12-01' }, { de: 'rol:ssm' });
  const r2 = s.creeaza(loc, { titlu: 'Rutina SSM', responsabil: 'rol:ssm', rutina: 'ssm-lunar', rulare: 'ssm-lunar@2026-12-01' }, { de: 'rol:ssm' });
  assert.strictEqual(r1.id, r2.id);
  assert.strictEqual(s.toate(loc).length, 2);
  const citita = s.gaseste(loc, r1.id);
  assert.strictEqual(citita.rulare, 'ssm-lunar@2026-12-01');
  assert.strictEqual(citita.contract, 'sarcina-v3');
});

test('versiunea: o modificare pe o versiune veche e refuzată, cu sarcina actuală', () => {
  const loc = locGol();
  const S = s.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu' }, LIVIU);
  const v2 = s.modifica(loc, S.id, { versiune: 1, termen: '2026-12-01' }, LIVIU);
  assert.strictEqual(v2.versiune, 2);
  assert.throws(() => s.modifica(loc, S.id, { versiune: 1, termen: '2026-12-05' }, { de: 'om:madalina' }),
    (e) => e.cod === 'conflict' && e.sarcina.termen === '2026-12-01');
  assert.throws(() => s.modifica(loc, S.id, { termen: '2026-12-05' }, LIVIU), /versiunea citită/);
});

test('fără schimbare reală, versiunea nu crește; pașii, comentariile, încheierea intră în istoric', () => {
  const loc = locGol();
  const S = s.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', pasi: ['Unu'] }, LIVIU);
  assert.strictEqual(s.modifica(loc, S.id, { versiune: 1, titlu: 'X' }, LIVIU).versiune, 1);
  const b = s.bifeaza(loc, S.id, { versiune: 1, pas: S.pasi[0].id }, LIVIU);
  assert.strictEqual(b.pasi[0].bifatDe, 'om:liviu');
  const c = s.comenteaza(loc, S.id, { text: 'Gata partea mea', mentiuni: ['om:madalina'] }, LIVIU);
  const k = s.contribuie(loc, S.id, { rezumat: 'Am citit tabelul', stare: 'partiala' }, { de: 'rol:ssm', client: 'claude' });
  const i = s.incheie(loc, S.id, { versiune: k.versiune, rezultat: 'reusita', explicatie: 'Totul la zi' }, LIVIU);
  assert.strictEqual(i.stare, 'incheiata');
  assert.deepStrictEqual(i.istoric.map((e) => e.tip), ['creare', 'pas', 'comentariu', 'contributie', 'incheiere']);
  assert.strictEqual(c.comentarii[0].mentiuni[0], 'om:madalina');
  assert.throws(() => s.modifica(loc, S.id, { versiune: i.versiune, stare: 'incheiata' }, LIVIU), /incheie/);
});

test('cine scrie trebuie să fie un actor', () => {
  assert.throws(() => s.creeaza(locGol(), { titlu: 'X', responsabil: 'om:liviu' }, { de: 'liviu' }), /om:<id>/);
});

test('o sarcină v1 se citește fără conversie și nu apare editată de mână', () => {
  const loc = locGol();
  const v1 = `---
contract: sarcina-v2
id: s-20261031-h6asw4qq
tip: sarcina
titlu: "Proba: termenele, cu \\"ghilimele\\" și # diez"
proiect: general
lucrare: null
versiune: 3
responsabil: "om:liviu"
participanti: []
solicitant: "om:liviu"
continua: null
continuaMotiv: null
inceput: null
ziLucru: null
termen: null
durataMin: null
prioritate: normala
fel: null
stare: "de_facut"
motiv: null
verificator: null
rezultat: null
explicatie: null
criteriu: null
cerinte: []
cerere: null
liste:
  - { id: l1, titlu: "" }
pasi:
  - { id: p22kv7s, lista: l1, text: "Pasul unu, cu: două puncte", executant: "rol:secretary", gata: true, bifatDe: "om:liviu", bifatLa: "2026-10-31T09:34:21Z", zi: null, promovat: null }
legaturi: []
contributii:
  - { id: cp7q2vknh, la: "2026-10-31T09:34:20Z", actor: "rol:secretary", executie: { client: claude, sesiune: e29106ff-c912, agent: null }, dovada: declarata, rezumat: "Rând\\nnou", stare: gata, pas: p22kv7s, materiale: [], amprentaCerere: "78163534ea80" }
verificari: []
predare: null
actiuni: []
comentarii: []
cos: null
creataDe: "om:liviu"
creataLa: "2026-10-31T09:32:45Z"
creataPrin: { canal: chat, client: claude, sesiune: e29106ff-c912, rol: secretary }
creare: null
actualizata: "2026-11-02T11:50:01Z"
modificataDe: "om:liviu"
istoric:
  - { la: "2026-10-31T09:32:45Z", de: "om:liviu", tip: creare, ce: "A creat sarcina.", client: claude }
amprenta: 0000000000000000
---

## Descriere

Proba.
`;
  fs.mkdirSync(path.join(loc, 'proiecte', 'general', 'sarcini'), { recursive: true });
  const rel = 'proiecte/general/sarcini/s-20261031-h6asw4qq.md';
  fs.writeFileSync(path.join(loc, rel), v1);
  const S = s.citeste(loc, rel);
  assert.strictEqual(S.titlu, 'Proba: termenele, cu "ghilimele" și # diez');
  assert.strictEqual(S.pasi[0].text, 'Pasul unu, cu: două puncte');
  assert.strictEqual(S.contributii[0].rezumat, 'Rând\nnou');
  assert.deepStrictEqual(S.contributii[0].executie, { client: 'claude', sesiune: 'e29106ff-c912', agent: null });
  assert.strictEqual(S.descriere, 'Proba.');
  assert.strictEqual(S.editataInAfara, true, 'amprenta falsă: editată în afara operațiilor');
  // scrisă din nou de noi, amprenta se potrivește, iar citirea dă aceleași date
  const m = s.modifica(loc, S.id, { versiune: 3, termen: '2026-12-01' }, LIVIU);
  const din = s.citeste(loc, rel);
  assert.strictEqual(din.editataInAfara, false);
  assert.deepStrictEqual({ ...din, cale: null }, { ...m, cale: null, editataInAfara: false });
});

test('sarcina de împăcare: una singură pentru aceleași variante', () => {
  const loc = locGol();
  const v = [{ cale: 'caiet/nota.md', varianta: 'caiet/nota.varianta-madalina-2026-11-10.md' }];
  const a = s.sarcinaImpacare(loc, v, 'madalina');
  const b = s.sarcinaImpacare(loc, v, 'madalina');
  assert.strictEqual(a.id, b.id);
  assert.strictEqual(a.responsabil, 'om:madalina');
  assert.match(a.pasi[0].text, /nota\.varianta-madalina/);
  assert.strictEqual(s.sarcinaImpacare(loc, [], 'madalina'), null);
});

test('un rol personal scrie în sarcina firmei cu referința tehnică și semnează cu personajul', () => {
  const radacina = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-semnatura-'));
  const fisa = path.join(radacina, 'personal', 'roluri', 'personal-asistent');
  fs.mkdirSync(fisa, { recursive: true });
  fs.writeFileSync(path.join(fisa, 'fisa.md'), '---\nid: personal-asistent\npersonaj: "Janice Rand"\nsemneaza: "Janice (asistenta lui Liviu)"\n---\n');
  const firma = path.join(radacina, 'firme', 'yobi');
  fs.mkdirSync(path.join(firma, '.git'), { recursive: true });
  process.env.FOUNDEROS_OM = 'Liviu';
  const { main } = require('../sarcini');
  const S = main(['creeaza', JSON.stringify({ titlu: 'Comanda', responsabil: 'om:liviu', de: 'rol:personal-asistent' }), '--loc', firma]);
  assert.strictEqual(S.creataDe, 'asistent:liviu');
  const C = main(['contribuie', S.id, JSON.stringify({ rezumat: 'Am pregătit ciorna.', de: 'rol:personal-asistent' }), '--loc', firma]);
  assert.strictEqual(C.contributii[0].actor, 'asistent:liviu');
  const text = fs.readFileSync(path.join(firma, C.cale), 'utf8');
  assert.match(text, /Janice \(asistenta lui Liviu\) \(gata\): Am pregătit ciorna\./);
  assert.doesNotMatch(text, /personal-asistent/);
});

// Comportamentele de mai jos sunt cele din v1 (`tests/punte-sarcini.test.js`, `punte-acceptare` C12), pe nucleul v2.
test('varianta lăsată de sincronizare nu e a doua sarcină; un fișier de sarcină ilizibil se raportează', () => {
  const loc = locGol();
  const S = s.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu' }, LIVIU);
  const dir = path.join(loc, 'proiecte', 'general', 'sarcini');
  fs.copyFileSync(path.join(dir, `${S.id}.md`), path.join(dir, `${S.id}.varianta-madalina-2026-11-11.md`));
  assert.deepStrictEqual(s.toate(loc).map((x) => x.id), [S.id]);
  assert.deepStrictEqual(s.ilizibile(loc), []);
  fs.writeFileSync(path.join(dir, 's-20261111-stricata.md'), '---\ncontract: sarcina-v2\ntip: nota\n---\n');
  assert.deepStrictEqual(s.toate(loc).map((x) => x.id), [S.id]);
  assert.deepStrictEqual(s.ilizibile(loc).map((x) => x.cale), ['proiecte/general/sarcini/s-20261111-stricata.md']);
  const lista = require('../sarcini').main(['lista', '--loc', loc]);
  assert.deepStrictEqual([lista.sarcini.length, lista.ilizibile.length], [1, 1]);
});

test('crearea reluată: altă cerere sub aceeași cheie e conflict, nu primește tăcut sarcina veche', () => {
  const loc = locGol();
  const a = s.creeaza(loc, { titlu: 'Comanda de blaturi', responsabil: 'om:liviu', creare: 'cerere-12345678' }, LIVIU);
  assert.throws(() => s.creeaza(loc, { titlu: 'Altceva', responsabil: 'om:liviu', creare: 'cerere-12345678' }, LIVIU), (e) => e.cod === 'conflict' && e.sarcina.id === a.id);
});

test('modificarea validează: dată reală, actor, proiect care rămâne în loc, titlu, prioritate', () => {
  const loc = locGol();
  const S = s.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu' }, LIVIU);
  for (const [schimbare, mesaj] of [
    [{ termen: '2026-02-30' }, /dată de forma/], [{ ziLucru: 'mâine' }, /dată de forma/], [{ responsabil: 'Worf' }, /om:<id>/], [{ responsabil: null }, /om:<id>/],
    [{ verificator: 'cineva' }, /om:<id>/], [{ proiect: '../../../afara' }, /Proiect invalid/], [{ titlu: '   ' }, /titlu/], [{ prioritate: 'maxima' }, /Prioritatea/],
  ]) assert.throws(() => s.modifica(loc, S.id, { versiune: 1, ...schimbare }, LIVIU), mesaj, JSON.stringify(schimbare));
  assert.throws(() => s.creeaza(loc, { titlu: 'Y', responsabil: 'om:liviu', termen: '31.12.2026' }, LIVIU), /dată de forma/);
  assert.strictEqual(s.gaseste(loc, S.id).versiune, 1, 'nimic nu s-a scris');
  assert.strictEqual(s.modifica(loc, S.id, { versiune: 1, verificator: null, termen: null }, LIVIU).versiune, 1);
});

test('mutarea zilei intră în istoric cu valoarea veche și cea nouă', () => {
  const loc = locGol();
  const S = s.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', termen: '2026-12-01' }, LIVIU);
  const v2 = s.modifica(loc, S.id, { versiune: 1, termen: '2026-12-05', descriere: 'o descriere nouă, mai lungă decât încape pe un rând de istoric, așa că rămâne doar numele câmpului' }, LIVIU);
  assert.deepStrictEqual(v2.istoric.slice(1).map((e) => e.ce), ['A schimbat „termen”: 2026-12-01 → 2026-12-05.', 'A schimbat „descriere”.']);
});

test('așteptarea cere motiv; sarcina închisă nu se modifică până nu e redeschisă', () => {
  const loc = locGol();
  const S = s.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu' }, LIVIU);
  assert.throws(() => s.modifica(loc, S.id, { versiune: 1, stare: 'asteapta' }, LIVIU), /motivul e obligatoriu/);
  const a = s.modifica(loc, S.id, { versiune: 1, stare: 'asteapta', motiv: 'oferta furnizorului' }, LIVIU);
  assert.match(a.istoric.map((e) => e.ce).join(' '), /Starea: de_facut → asteapta \(oferta furnizorului\)\./);
  const l = s.modifica(loc, S.id, { versiune: a.versiune, stare: 'in_lucru' }, LIVIU);
  assert.strictEqual(l.motiv, null, 'motivul pleacă odată cu așteptarea');
  const i = s.incheie(loc, S.id, { versiune: l.versiune, rezultat: 'reusita' }, LIVIU);
  assert.throws(() => s.modifica(loc, S.id, { versiune: i.versiune, termen: '2026-12-01' }, LIVIU), /Sarcina e închisă/);
  assert.throws(() => s.modifica(loc, S.id, { versiune: i.versiune, stare: 'anulata' }, LIVIU), /se fac cu „incheie”/);
  const r = s.modifica(loc, S.id, { versiune: i.versiune, stare: 'de_facut' }, LIVIU);
  assert.deepStrictEqual([r.stare, r.rezultat, r.explicatie], ['de_facut', null, null]);
  assert.match(r.istoric.map((e) => e.ce).join(' '), /A redeschis sarcina \(era încheiată cu succes\)\./);
});

test('încheierea fără succes și anularea cer explicație; o sarcină închisă nu se închide a doua oară altfel', () => {
  const loc = locGol();
  const S = s.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu' }, LIVIU);
  assert.throws(() => s.incheie(loc, S.id, { versiune: 1, rezultat: 'nereusita' }, LIVIU), /explicația e obligatorie/);
  assert.throws(() => s.incheie(loc, S.id, { versiune: 1, rezultat: 'anulata', explicatie: ' ' }, LIVIU), /explicația e obligatorie/);
  const n = s.incheie(loc, S.id, { versiune: 1, rezultat: 'nereusita', explicatie: 'furnizorul a renunțat' }, LIVIU);
  assert.deepStrictEqual([n.stare, n.rezultat], ['incheiata', 'nereusita']);
  assert.strictEqual(s.incheie(loc, S.id, { versiune: n.versiune, rezultat: 'nereusita', explicatie: 'furnizorul a renunțat' }, LIVIU).versiune, n.versiune, 'aceeași încheiere, reluată, nu schimbă nimic');
  assert.throws(() => s.incheie(loc, S.id, { versiune: n.versiune, rezultat: 'reusita' }, { de: 'sistem' }), /deja închisă/);
  const T = s.creeaza(loc, { titlu: 'Y', responsabil: 'om:liviu' }, LIVIU);
  const an = s.incheie(loc, T.id, { versiune: 1, rezultat: 'anulata', explicatie: 'nu mai e nevoie' }, LIVIU);
  assert.deepStrictEqual([an.stare, an.rezultat, an.explicatie], ['anulata', null, 'nu mai e nevoie']);
});

test('contribuția reluată din aceeași sesiune nu se scrie a doua oară', () => {
  const loc = locGol();
  const S = s.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu' }, LIVIU);
  s.contribuie(loc, S.id, { rezumat: 'Am citit tabelul.' }, LIVIU);
  s.contribuie(loc, S.id, { rezumat: 'Am citit tabelul.' }, LIVIU);
  s.contribuie(loc, S.id, { rezumat: 'Am citit tabelul.' }, { ...LIVIU, sesiune: 'alta' });
  assert.strictEqual(s.gaseste(loc, S.id).contributii.length, 2);
});

test('pas: un pas se corectează și se scoate, cu istoric; o cheie necunoscută nu se pierde, sarcina se raportează', () => {
  const loc = locGol();
  const S = s.creeaza(loc, { titlu: 'Oferta', responsabil: 'om:liviu', pasi: ['Cere pretul', 'Trimite'] }, LIVIU);
  const a = s.schimbaPas(loc, S.id, { versiune: 1, pas: S.pasi[0].id, text: 'Cere prețul' }, LIVIU);
  assert.deepStrictEqual(a.pasi.map((p) => p.text), ['Cere prețul', 'Trimite']);
  const b = s.schimbaPas(loc, S.id, { versiune: a.versiune, pas: S.pasi[1].id, sterge: true }, LIVIU);
  assert.deepStrictEqual(b.pasi.map((p) => p.text), ['Cere prețul']);
  assert.match(b.istoric[b.istoric.length - 1].ce, /A scos pasul „Trimite”/);
  assert.throws(() => s.schimbaPas(loc, S.id, { versiune: b.versiune, pas: 'pxxxxxx', text: 'x' }, LIVIU), /n-are pasul/);
  const abs = path.join(loc, S.cale);
  fs.writeFileSync(abs, fs.readFileSync(abs, 'utf8').replace(/^titlu:/m, 'culoare: rosie\ntitlu:'));
  assert.deepStrictEqual(s.toate(loc), []);
  assert.match(s.ilizibile(loc)[0].mesaj, /culoare/);
  assert.match(fs.readFileSync(abs, 'utf8'), /culoare: rosie/, 'fișierul rămâne neatins');
});
