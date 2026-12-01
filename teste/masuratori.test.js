'use strict';
// Măsurătorile programului pentru `doar_daca` (rețeta 3, raportul 113): registrul, cititul și fiecare măsurătoare,
// fără model.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const M = require('../nucleu/masuratori');

function scrie(baza, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(baza, rel)), { recursive: true });
    fs.writeFileSync(path.join(baza, rel), text);
  }
}

const observatie = (id, stare = 'noua', subiect = id.slice(11)) => `---\ntip: observatie\nid: ${id}\nversiune: 1\nsubiect: "${subiect}"\nde: om:ana\nfel: problema\nstare: ${stare}\n---\n\nText.\n`;

function loc() {
  const d = temp('fos-masuratori-');
  scrie(d, {
    'loc.yaml': 'id: org\nnume: "Org"\nfel: organizatie\nadmin_agenti: ana\nresponsabil: om:ana\n',
    'membri.yaml': 'membri:\n  - id: ana\n    nume: Ana\n    nivel: admin\n',
  });
  return d;
}

const ACUM = new Date(2026, 11, 1, 10);

test('registrul: numele, numărul la cele care îl primesc, textul de pe pagină', () => {
  assert.deepStrictEqual(M.NUME, ['goluri-model', 'verificare-memorie', 'observatii-vechi']);
  assert.deepStrictEqual(M.citeste('goluri-model'), { nume: 'goluri-model', numar: null });
  assert.deepStrictEqual(M.citeste('observatii-vechi'), { nume: 'observatii-vechi', numar: 30 });
  assert.deepStrictEqual(M.citeste('observatii-vechi:7'), { nume: 'observatii-vechi', numar: 7 });
  assert.deepStrictEqual([M.citeste('goluri-model:3'), M.citeste('altceva'), M.citeste('')], [null, null, null]);
  assert.deepStrictEqual([M.problema('goluri-model'), M.problema('observatii-vechi:7')], [null, null]);
  assert.match(M.problema('altceva'), /nu e o măsurătoare a programului \(goluri-model, verificare-memorie, observatii-vechi\)/);
  assert.deepStrictEqual([M.cand('observatii-vechi:1'), M.cand('observatii-vechi:7'), M.cand('observatii-vechi')],
    ['doar când sunt observații deschise de peste o zi', 'doar când sunt observații deschise de peste 7 zile', 'doar când sunt observații deschise de peste 30 de zile']);
  // o măsurătoare necitită nu oprește procesul: rularea pornește, cu motivul spus
  assert.deepStrictEqual(M.masoara(loc(), 'altceva', { acum: ACUM }), { are: true, numar: null, text: null, motiv: 'doar_daca „altceva” nu se citește; rularea pornește oricum' });
});

test('observatii-vechi: doar cele deschise, mai vechi de N zile, cele mai vechi întâi', () => {
  const d = loc();
  assert.deepStrictEqual(M.masoara(d, 'observatii-vechi:14', { acum: ACUM }), { are: false, numar: 0, text: null, motiv: 'nimic de arătat: nicio observație deschisă de peste 14 zile' });
  scrie(d, {
    'jurnal-operational/2026/2026-11-25-proaspata.md': observatie('2026-11-25-proaspata'),
    'jurnal-operational/2026/2026-10-01-inchisa.md': observatie('2026-10-01-inchisa', 'inchisa'),
    'jurnal-operational/2026/2026-11-01-de-o-luna.md': observatie('2026-11-01-de-o-luna', 'analizata', 'Raportul întârzie'),
    'jurnal-operational/2026/2026-10-10-veche.md': observatie('2026-10-10-veche', 'noua', 'Facturile se pierd'),
  });
  const r = M.masoara(d, 'observatii-vechi:14', { acum: ACUM });
  assert.deepStrictEqual([r.are, r.numar], [true, 2]);
  assert.strictEqual(r.text, 'Observațiile deschise de peste 14 zile (2):\n- „Facturile se pierd” (2026-10-10-veche), deschisă de 52 de zile\n- „Raportul întârzie” (2026-11-01-de-o-luna), deschisă de 30 de zile');
  // fără număr, marginea verificării memoriei (30 de zile)
  assert.strictEqual(M.masoara(d, 'observatii-vechi', { acum: ACUM }).numar, 1);
});

test('verificare-memorie: constatările ultimei verificări care se mai țin', () => {
  const d = loc();
  assert.deepStrictEqual(M.masoara(d, 'verificare-memorie', { acum: ACUM }).motiv, 'nimic de arătat: nicio verificare a memoriei încă');
  scrie(d, {
    'jurnal-operational/2026/2026-10-10-veche.md': observatie('2026-10-10-veche'),
    'jurnal-operational/2026/2026-10-11-rezolvata.md': observatie('2026-10-11-rezolvata', 'inchisa'),
    'memorie/somn/verificare.json': JSON.stringify({ saptamana: '2026-W48', zi: '2026-11-24', constatari: [
      { fel: 'observatie-veche', id: '2026-10-10-veche', observatie: '2026-10-10-veche', oameni: ['ana'], text: 'Observația „veche” e deschisă de 45 de zile.', detaliu: 'Se închide în Jurnalul Operațional.' },
      { fel: 'observatie-veche', id: '2026-10-11-rezolvata', observatie: '2026-10-11-rezolvata', oameni: ['ana'], text: 'Observația „rezolvata” e deschisă de 44 de zile.' },
    ] }),
  });
  const r = M.masoara(d, 'verificare-memorie', { acum: ACUM });
  assert.deepStrictEqual([r.are, r.numar], [true, 1]);
  assert.strictEqual(r.text, 'Ce a găsit verificarea memoriei din 2026-11-24 și se mai ține (1):\n- Observația „veche” e deschisă de 45 de zile. Se închide în Jurnalul Operațional.');
  // închisă și prima, nu mai e nimic
  scrie(d, { 'jurnal-operational/2026/2026-10-10-veche.md': observatie('2026-10-10-veche', 'inchisa') });
  assert.deepStrictEqual(M.masoara(d, 'verificare-memorie', { acum: ACUM }).motiv, 'nimic de arătat: verificarea memoriei din 2026-11-24 n-a găsit nimic care să se mai țină');
});

test('goluri-model: golurile proceselor și problemele verificării modelului, cel mult 25 de rânduri', () => {
  const d = loc();
  assert.strictEqual(M.masoara(d, 'goluri-model', { acum: ACUM }).are, false);
  // somnul locului, pus de program (grup founderos, activitate fără rol și fără unelte): nu e gol al organizației
  require('../nucleu/consolidare').punePeLoc(d);
  assert.ok(require('../nucleu/model').procese(d).some((p) => p.grup === 'founderos'));
  assert.strictEqual(M.masoara(d, 'goluri-model', { acum: ACUM }).are, false);
  const fisiere = {};
  for (let i = 1; i <= 30; i++) {
    fisiere[`operational/procese/p${i}/proces.md`] = `---\nid: p${i}\ntitlu: "Procesul ${i}"\nrezultat: "x"\nactivitati: [a]\n---\n`;
    fisiere[`operational/procese/p${i}/activitati/a.md`] = '---\nid: a\ntitlu: "Activitatea"\nfel_de_lucru: asistat\n---\n';
  }
  scrie(d, fisiere);
  const r = M.masoara(d, 'goluri-model', { acum: ACUM });
  assert.strictEqual(r.numar, 30);
  const randuri = r.text.split('\n');
  assert.strictEqual(randuri[0], 'Golurile modelului organizației (30):');
  assert.strictEqual(randuri.length, 27);
  assert.strictEqual(randuri[26], '- și încă 5');
  assert.match(randuri[1], /^- „Procesul \d+”: Cine face „Activitatea”\?$/);
});
