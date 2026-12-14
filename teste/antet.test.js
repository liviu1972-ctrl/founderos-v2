'use strict';
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const antet = require('../nucleu/antet');
const { frontmatter } = require('../nucleu/yaml');

const locGol = () => temp('founderos-antet-');
// Ce se scrie se citește înapoi întocmai, cu cititorul programului.
const dusIntors = (date, corp = '', optiuni) => frontmatter(antet.compune(date, corp, optiuni));

test('val: text simplu doar când e sigur, altfel JSON', () => {
  assert.strictEqual(antet.val('activ'), 'activ');
  assert.strictEqual(antet.val('flux-de-valoare'), 'flux-de-valoare');
  assert.strictEqual(antet.val('de_facut'), '"de_facut"');
  assert.strictEqual(antet.val('om:liviu'), '"om:liviu"');
  assert.strictEqual(antet.val('true'), '"true"');
  assert.strictEqual(antet.val('null'), '"null"');
  assert.strictEqual(antet.val('2026-11-12'), '"2026-11-12"');
  assert.strictEqual(antet.val('12'), '"12"');
  assert.strictEqual(antet.val(''), '""');
  assert.strictEqual(antet.val(null), 'null');
  assert.strictEqual(antet.val(undefined), 'null');
  assert.strictEqual(antet.val(true), 'true');
  assert.strictEqual(antet.val(2), '2');
  assert.strictEqual(antet.val(-1.5), '-1.5');
  assert.strictEqual(antet.val(['a', 'b c']), '[a, "b c"]');
  assert.strictEqual(antet.val({ id: 'x', n: 1 }), '{ id: x, n: 1 }');
  assert.strictEqual(antet.val({}), '{}');
  assert.strictEqual(antet.val([]), '[]');
});

test('compune: forma fișierului, cu ordinea cheilor și corpul', () => {
  const text = antet.compune({ titlu: 'Implementarea CRM', id: 'implementare-crm', tip: 'proiect', etape: ['analiza', 'implementare'], decizie: null },
    '\n\n## Obiectiv\n\nUn CRM folosit.\n\n', { ordine: ['tip', 'id', 'titlu'] });
  assert.strictEqual(text, `---
tip: proiect
id: implementare-crm
titlu: "Implementarea CRM"
etape: [analiza, implementare]
decizie: null
---

## Obiectiv

Un CRM folosit.
`);
});

test('compune: o listă de hărți, câte un rând; o hartă de la primul nivel, pe niveluri', () => {
  const date = {
    id: 'ofertare',
    declansator: { fel: 'email', de_la: 'contact#1@exemplu.ro', verifica_la: '4h', subiect_contine: 'Ofertă: cerere' },
    subprocese: [{ id: 'negociere', dupa: 'trimitere', cand: 'clientul cere alt preț', activitati: ['recalculare'] }, { id: 'refuz', dupa: null, cand: 'nu', activitati: [] }],
  };
  const text = antet.compune(date);
  assert.strictEqual(text, `---
id: ofertare
declansator:
  fel: email
  de_la: "contact#1@exemplu.ro"
  verifica_la: "4h"
  subiect_contine: "Ofertă: cerere"
subprocese:
  - { id: negociere, dupa: trimitere, cand: "clientul cere alt preț", activitati: [recalculare] }
  - { id: refuz, dupa: null, cand: nu, activitati: [] }
---
`);
  assert.deepStrictEqual(frontmatter(text).date, date);
});

test('dus-întors: diacritice, ghilimele, două puncte, „#”, rânduri noi și spații în text', () => {
  const date = {
    titlu: 'Ofertă „la cheie”: prețul, apoi "restul" și \'atât\'',
    rezultat: 'oferta trimisă clientului # nu e comentariu',
    nota: 'rândul unu\nrândul doi\tcu tab și \\ bară',
    spatii: '  cu spații la capete  ',
    gol: '',
    virgule: 'a, b, c] } {',
    cratima: '- nu e listă',
    acolada: '{ nu e hartă }',
    cifre: '0123',
    adevarat: 'true',
    nimic: 'null',
    tilda: '~',
    data: '2026-11-12',
    moment: '2026-11-12T10:00:00Z',
    responsabil: 'om:mădălina',
    numar: 2,
    zecimal: 2.5,
    negativ: -3,
    da: true,
    nu: false,
    lipsa: null,
    lista: ['unu', 'Două cuvinte', 'cu, virgulă', 'cu: două puncte', '„ghilimele”', 3, true, null],
    listaGoala: [],
    hartaGoala: {},
    imbricat: { text: 'ceva: cu „de toate”, #și', lista: ['a', 'b: c'], harta: { k: 'v w', n: 1 }, hartiInLista: [{ a: 'x y' }, { b: null }] },
    obiecte: [{ id: 'p1', text: 'Citește: tabelul „mare”', gata: false, cine: null }, { id: 'p2', text: 'Scrie, apoi trimite', gata: true, zile: [1, 2] }],
    listaAmestecata: [{ a: 1 }, 'text'],
    listaDeListe: [['a', 'b c'], []],
  };
  const { date: citite, corp } = dusIntors(date, 'Corpul: cu „diacritice” și ---\n\n## Titlu\n\n- un rând');
  assert.deepStrictEqual(citite, date);
  assert.strictEqual(corp.trim(), 'Corpul: cu „diacritice” și ---\n\n## Titlu\n\n- un rând');
});

test('dus-întors: ordinea cheilor nu schimbă ce se citește; cheile nedefinite nu se scriu', () => {
  const date = { b: 'doi', a: 'unu', c: undefined, harta: { x: 1, y: undefined } };
  const text = antet.compune(date, '', { ordine: ['a', 'lipseste', 'b'] });
  assert.match(text, /^---\na: unu\nb: doi\nharta:\n {2}x: 1\n---\n$/);
  assert.deepStrictEqual(frontmatter(text).date, { a: 'unu', b: 'doi', harta: { x: 1 } });
});

test('compune: antet fără nicio cheie rămâne antet; numerele pe care cititorul nu le știe se scriu ca text', () => {
  assert.deepStrictEqual(dusIntors({}, 'Doar corp'), { date: {}, corp: '\nDoar corp\n' });
  assert.deepStrictEqual(dusIntors({ mare: 1e21 }).date, { mare: '1e+21' });
});

test('compune: o cheie care ar strica rândul e refuzată', () => {
  assert.throws(() => antet.compune({ 'cu spatiu': 1 }), /Cheie de antet nepermisă/);
  assert.throws(() => antet.compune({ 'a:b': 1 }), /Cheie de antet nepermisă/);
  assert.throws(() => antet.compune({ harta: { 'x#y': 1 } }), /Cheie de antet nepermisă/);
  assert.throws(() => antet.compune({ lista: [{ 'x,y': 1 }] }), /Cheie de antet nepermisă/);
});

// 14 dec.: id-ul unui livrabil poate începe cu o cifră („5-km-cronometrati”) și e cheie în `pornit.livrabile` al
// proiectului; înainte, „Pornește proiectul” pica la scriere (raportul 167).
test('dus-întors: o cheie care începe cu o cifră se scrie și se citește la fel', () => {
  const date = { pornit: { la: '2027-01-04', livrabile: { '5-km-cronometrati': 2, 'harta-vietii': 1 } } };
  assert.deepStrictEqual(dusIntors(date).date.pornit.livrabile, { '5-km-cronometrati': 2, 'harta-vietii': 1 });
});

test('scrie și citeste: folderul se creează, fișierul se înlocuiește întreg, fără rest temporar', () => {
  const loc = locGol();
  const rel = 'crestere/proiecte/crm/proiect.md';
  const date = { tip: 'proiect', id: 'crm', titlu: 'CRM: „primul” pas', etape: ['analiza'], inchis_la: null };
  assert.strictEqual(antet.scrie(loc, rel, date, '## Obiectiv\n\nSă meargă.', { ordine: ['tip', 'id'] }), rel);
  assert.deepStrictEqual(antet.citeste(loc, rel), { date, corp: '## Obiectiv\n\nSă meargă.' });
  // a doua scriere înlocuiește fișierul
  antet.scrie(loc, rel, { ...date, titlu: 'Altul' }, 'Alt corp');
  assert.deepStrictEqual(antet.citeste(loc, rel), { date: { ...date, titlu: 'Altul' }, corp: 'Alt corp' });
  assert.deepStrictEqual(fs.readdirSync(path.join(loc, 'crestere/proiecte/crm')), ['proiect.md']);
});

test('citeste: un fișier fără antet are datele goale și tot textul drept corp; ce a scris citeste se scrie la fel', () => {
  const loc = locGol();
  fs.writeFileSync(path.join(loc, 'nota.md'), '\n# Titlu\n\nText.\n\n');
  assert.deepStrictEqual(antet.citeste(loc, 'nota.md'), { date: {}, corp: '# Titlu\n\nText.' });
  // un fișier scris de mână, cu comentarii și rânduri Windows, se citește și se rescrie fără pierderi de date
  fs.writeFileSync(path.join(loc, 'proces.md'), '---\r\nid: ofertare   # comentariu\r\ndeclansator:\r\n  fel: om\r\nactivitati: [a, b]\r\n---\r\n\r\nCorp\r\npe două rânduri\r\n');
  const citit = antet.citeste(loc, 'proces.md');
  assert.deepStrictEqual(citit, { date: { id: 'ofertare', declansator: { fel: 'om' }, activitati: ['a', 'b'] }, corp: 'Corp\npe două rânduri' });
  antet.scrie(loc, 'proces.md', citit.date, citit.corp);
  assert.deepStrictEqual(antet.citeste(loc, 'proces.md'), citit);
  assert.strictEqual(antet.compune(citit.date, citit.corp), fs.readFileSync(path.join(loc, 'proces.md'), 'utf8'));
});
