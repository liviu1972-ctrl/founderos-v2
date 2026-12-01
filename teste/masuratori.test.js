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
    // cu promisiunea: fără ea, organizația are un gol al ei (raportul 119), iar măsurătorile de mai jos ar fi pline
    'promisiune.md': '---\npromisiunea: "Clientul primește la timp."\n---\n',
  });
  return d;
}

const ACUM = new Date(2026, 11, 1, 10);

test('registrul: numele, numărul la cele care îl primesc, textul de pe pagină', () => {
  assert.deepStrictEqual(M.NUME, ['goluri-model', 'verificare-memorie', 'observatii-vechi', 'de-discutat']);
  assert.deepStrictEqual(M.citeste('goluri-model'), { nume: 'goluri-model', numar: null });
  assert.deepStrictEqual(M.citeste('observatii-vechi'), { nume: 'observatii-vechi', numar: 30 });
  assert.deepStrictEqual(M.citeste('observatii-vechi:7'), { nume: 'observatii-vechi', numar: 7 });
  assert.deepStrictEqual([M.citeste('goluri-model:3'), M.citeste('altceva'), M.citeste('')], [null, null, null]);
  assert.deepStrictEqual([M.problema('goluri-model'), M.problema('observatii-vechi:7')], [null, null]);
  assert.match(M.problema('altceva'), /nu e o măsurătoare a programului \(goluri-model, verificare-memorie, observatii-vechi, de-discutat\)/);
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

test('de-discutat: observațiile puse de discutat, care așteaptă sesiunea de Jurnal (raportul 119)', () => {
  const d = loc();
  assert.deepStrictEqual(M.masoara(d, 'de-discutat', { acum: ACUM }), { are: false, numar: 0, text: null, motiv: 'nimic de arătat: nicio observație de discutat' });
  scrie(d, {
    'jurnal-operational/2026/2026-11-20-noua.md': observatie('2026-11-20-noua'),
    'jurnal-operational/2026/2026-11-21-predarea.md': observatie('2026-11-21-predarea', 'de_discutat', 'Predarea către producție'),
  });
  const r = M.masoara(d, 'de-discutat', { acum: ACUM });
  assert.deepStrictEqual([r.are, r.numar], [true, 1]);
  assert.strictEqual(r.text, 'Observațiile de discutat (1):\n- „Predarea către producție” (2026-11-21-predarea)');
  assert.strictEqual(M.cand('de-discutat'), 'doar când sunt observații de discutat');
});

test('o listă de măsurători (raportul 119): pornește când oricare are ceva; punctul de plecare le are pe cele pline', () => {
  const d = loc();
  const lista = ['goluri-model', 'de-discutat', 'observatii-vechi:14'];
  // din YAML vine ca listă; din model, ca text cu virgule: amândouă se citesc la fel
  assert.deepStrictEqual(M.toate(lista).map((c) => c.nume), ['goluri-model', 'de-discutat', 'observatii-vechi']);
  assert.deepStrictEqual(M.toate('goluri-model, de-discutat').map((c) => c.nume), ['goluri-model', 'de-discutat']);
  assert.strictEqual(M.problema(lista), null);
  assert.match(M.problema(['goluri-model', 'altceva']), /^„altceva”: nu e o măsurătoare a programului/);
  assert.strictEqual(M.cand(lista), 'doar când modelul are goluri, sunt observații de discutat sau sunt observații deschise de peste 14 zile');
  const gol = M.masoara(d, lista, { acum: ACUM });
  assert.deepStrictEqual([gol.are, gol.motiv], [false, 'nimic de arătat: modelul nu are goluri; nicio observație de discutat; nicio observație deschisă de peste 14 zile']);
  scrie(d, { 'jurnal-operational/2026/2026-11-21-predarea.md': observatie('2026-11-21-predarea', 'de_discutat', 'Predarea') });
  const plin = M.masoara(d, 'goluri-model, de-discutat', { acum: ACUM });
  assert.deepStrictEqual([plin.are, plin.numar], [true, 1]);
  assert.strictEqual(plin.text, 'Observațiile de discutat (1):\n- „Predarea” (2026-11-21-predarea)');
  // o bucată necitită: rularea pornește oricum, ca la una singură
  assert.strictEqual(M.masoara(d, ['goluri-model', 'altceva'], { acum: ACUM }).are, true);
  // modelul ține lista ca text cu virgule, iar verificarea modelului o primește
  scrie(d, {
    'operational/procese/verificare/proces.md': '---\nid: verificare\ntitlu: "Verificarea"\ngrup: founderos\nstare: activ\nrezultat: "x"\ndeclansator:\n  fel: timp\n  cadenta: saptamanal\n  fereastra: zi-lucratoare\n  doar_daca: [goluri-model, de-discutat]\nactivitati: [v]\n---\n',
    'operational/procese/verificare/activitati/v.md': '---\nid: v\ntitlu: "V"\nrol: yobi\nfel_de_lucru: autonom\nunelte_permise: [citire-fisiere]\n---\n',
    'roluri/yobi/fisa.md': '---\nid: yobi\npersonaj: "Yobi"\ntitular: ana\n---\n',
  });
  const model = require('../nucleu/model');
  assert.strictEqual(model.proces(d, 'verificare').declansator.doar_daca, 'goluri-model, de-discutat');
  assert.deepStrictEqual(model.verifica(d).filter((x) => /doar_daca/.test(x)), []);
  assert.match(model.declansatorText(model.proces(d, 'verificare').declansator), /doar când modelul are goluri sau sunt observații de discutat$/);
});

test('goluri-model ține și golurile organizației întregi: promisiunea lipsă, obiectul pe care nu-l face nimeni (raportul 119)', () => {
  const d = loc();
  fs.rmSync(path.join(d, 'promisiune.md'));
  const r = M.masoara(d, 'goluri-model', { acum: ACUM });
  assert.deepStrictEqual([r.are, r.numar], [true, 1]);
  assert.match(r.text, /^Golurile modelului organizației \(1\):\n- Ce rezultat obține clientul de la „Org”\? Organizația nu are încă promisiunea de valoare\.$/);
});
