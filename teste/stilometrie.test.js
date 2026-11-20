'use strict';
// Stilometria vocii (A): testele din v1 (`tests/voce.test.js`, „stilometria: numele mascate, cifrele pe grupuri,
// expresiile de stil” și „rândurile rupte ale emailului nu rup fraza”), adaptate la intrarea din memorie și la
// categoriile de destinatari în locul benzilor de vechime; plus ce cere panoul: frazele pe lungimi, diacriticele pe
// texte, saluturile și încheierile fără nume, orele.
const test = require('node:test');
const assert = require('node:assert');
const { masoara, mascheaza } = require('../nucleu/stilometrie');

const fara = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

test('mascarea numelor (din v1): după majusculă în interiorul frazei, după adresare și la mențiuni', () => {
  assert.strictEqual(mascheaza('Buna ziua, dl. Popescu, vorbim cu Ana mâine. Mersi!'), 'Buna ziua, dl. <nume>, vorbim cu <nume> mâine. Mersi!');
  assert.strictEqual(mascheaza('Salut @ion.pop, ok'), 'Salut <nume>, ok');
  assert.strictEqual(mascheaza('Vorbim cu Ilinca mâine', new Set(['ilinca'])), 'Vorbim cu Ilinca mâine', 'numele omului rămâne');
});

function corpus() {
  const t = [];
  for (let i = 0; i < 12; i++) {
    t.push({ sursa: 'email', categorie: i % 2 ? 'echipa' : 'clienti', ora: 8, text: 'Buna ziua Maria,\nVă rog să verificați oferta. Cred că e bine asa, dar nu stiu sigur!\nMulțumesc,\nAndrei' });
    t.push({ sursa: 'email', categorie: 'furnizori', ora: 21, text: 'Salut Ion, va rog sa trimiteti factura pana maine, ca sa fie in regula. Am un deadline si trebuie un feedback ok.' });
  }
  return t;
}

test('stilometria (din v1): cifrele pe categorii, romgleza, registrul, saluturile, expresiile de stil, fără niciun nume', () => {
  const r = masoara(corpus());
  assert.strictEqual(r.texte, 24);
  assert.deepStrictEqual(r.pe_categorii.map((x) => x.categorie), ['furnizori', 'clienti', 'echipa'], 'cele cu mai multe texte întâi');
  const cat = Object.fromEntries(r.pe_categorii.map((x) => [x.categorie, x]));
  assert.ok(cat.echipa.diacritice_texte_procent === 100 && cat.furnizori.diacritice_texte_procent === 0, JSON.stringify(r.pe_categorii));
  assert.strictEqual(r.diacritice_texte_procent, 50);
  assert.ok(r.engleza_procent > 2, 'romgleza se vede');
  assert.ok(r.formal_la_1000 > 0);
  // din v1: salutul e un prim rând de cel mult 6 cuvinte; „Salut Ion, va rog…” e o frază întreagă, deci „fără salut”
  assert.deepStrictEqual(r.incepe.map((x) => x.text && fara(x.text)), ['buna ziua', null], 'saluturile fără numele celui salutat');
  assert.deepStrictEqual(r.incepe.map((x) => x.procent), [50, 50]);
  assert.ok(r.expresii.some((e) => fara(e.text).startsWith('va rog')), JSON.stringify(r.expresii));
  assert.ok(r.expresii.every((e) => Number.isInteger(e.de) && e.de >= 3));
  assert.doesNotMatch(JSON.stringify(r), /Maria|Ion\b|Andrei/, 'niciun nume în ieșire');
  assert.deepStrictEqual(r.ore.filter(Boolean), [12, 12]);
  assert.strictEqual(r.ore[8], 12);
  assert.strictEqual(r.fraze.reduce((s, x) => s + x, 0) >= 99, true, 'procentele frazelor fac 100, cu rotunjirea');
});

test('încheierea: ultimul rând scurt, cu semnătura omului lângă formulă; numele altcuiva pleacă', () => {
  const cuNume = masoara(corpus(), { nume: ['Andrei Pop'] });
  assert.strictEqual(cuNume.incheie[0].text, 'Mulțumesc, Andrei', 'semnătura e a omului: rămâne');
  const faraNume = masoara(corpus());
  assert.strictEqual(faraNume.incheie[0].text, 'Mulțumesc');
  // la WhatsApp nu există încheiere
  const wa = masoara([{ sursa: 'whatsapp', text: 'ok, vin la 5\nmersi' }, { sursa: 'whatsapp', text: 'da' }]);
  assert.deepStrictEqual(wa.incheie, [{ text: null, procent: 100 }]);
  assert.strictEqual(wa.ore, null, 'fără ore, nimic inventat');
  // proba 49a: rândurile de semnătură de la coadă (organizația, telefonul, pagina) nu sunt încheierea omului
  const semnat = masoara([
    { sursa: 'email', text: 'Bună ziua,\nVă trimit oferta pentru dulapuri, cum am vorbit ieri la telefon.\nMulțumesc,\nIlinca\nAdministrator, Atelier Nord SRL\ntel. 0700 000 000' },
    { sursa: 'email', text: 'Bună ziua,\nRevin mâine cu măsurătorile pentru bucătărie, după ce trec pe la atelier.\nMulțumesc,\nIlinca\nAtelier Nord SRL\nwww.atelier-nord.exemplu' },
  ], { nume: ['Ilinca Marin'] });
  assert.strictEqual(semnat.incheie[0].text, 'Mulțumesc, Ilinca');
  assert.ok(!semnat.incheie.some((x) => /SRL|tel|www/.test(String(x.text))), 'nicio semnătură printre încheieri');
});

test('stilometria (din v1): rândurile rupte ale emailului nu rup fraza; în chat, fiecare rând e un mesaj', () => {
  const lung = 'Am vorbit cu furnizorul si mi-a spus ca materialul ajunge saptamana viitoare, deci';
  const r = masoara([{ sursa: 'email', text: `Buna ziua,\n${lung}\nputem incepe productia de luni.` }]);
  assert.strictEqual(r.texte, 1);
  assert.strictEqual(r.cuvinte_pe_fraza, 10, 'salutul (2) și fraza ruptă pe două rânduri (18); fără legare ar fi 6,7');
  const chat = masoara([{ sursa: 'whatsapp', text: `${lung}\nputem incepe productia de luni.` }]);
  assert.strictEqual(chat.cuvinte_pe_fraza, 9);
});

test('diacriticele pe texte: se numără doar textele care au un cuvânt ce le cere; un corpus gol nu dă cifre', () => {
  const r = masoara([
    { text: 'ok' }, { text: 'Da, merge.' },
    { text: 'Mulțumesc, revin mâine.' }, { text: 'multumesc, revin maine' },
  ]);
  assert.strictEqual(r.diacritice_texte_procent, 50, '„ok” și „Da, merge.” nu pot avea diacritice');
  assert.strictEqual(r.litera_mica_procent, 50);
  assert.strictEqual(masoara([]), null);
  assert.strictEqual(masoara([{ text: '   ' }]), null);
});
