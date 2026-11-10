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
