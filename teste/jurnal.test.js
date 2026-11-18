'use strict';
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const j = require('../nucleu/jurnal');
const antet = require('../nucleu/antet');

const RADACINA = path.join(__dirname, '..');
const VANZARI = { de: 'rol:vanzari' };
const LIVIU = { de: 'om:liviu' };
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

function locGol() {
  const loc = temp('founderos-jurnal-');
  fs.mkdirSync(path.join(loc, '.git'));
  return loc;
}

const validare = (re) => (e) => e.cod === 'validare' && re.test(e.message);
const azi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

test('observație nouă: fișierul în forma din plan, cu id din zi și subiect', () => {
  const loc = locGol();
  const O = j.adauga(loc, { text: 'A treia ofertă întârziată: lipsește prețul din „lista de prețuri”.', despre: 'proces:ofertare', fel: 'blocaj', subiect: 'Preț lipsă' }, VANZARI);
  const id = `${azi()}-pret-lipsa`;
  assert.deepStrictEqual({ ...O, la: null }, {
    id, subiect: 'Preț lipsă', de: 'rol:vanzari', despre: 'proces:ofertare', fel: 'blocaj', stare: 'noua', urmare: null, legatura: null, la: null,
    analizataDe: null, analizataLa: null, inchisaDe: null, inchisaLa: null, versiune: 1,
    text: 'A treia ofertă întârziată: lipsește prețul din „lista de prețuri”.', lamurire: null, cale: `jurnal-operational/${id.slice(0, 4)}/${id}.md`,
  });
  assert.match(O.la, MOMENT);
  const { date, corp } = antet.citeste(loc, O.cale);
  assert.deepStrictEqual(Object.keys(date), ['tip', 'id', 'versiune', 'subiect', 'de', 'despre', 'fel', 'stare', 'urmare', 'legatura', 'la']);
  assert.deepStrictEqual({ ...date, la: null }, { tip: 'observatie', id, versiune: 1, subiect: 'Preț lipsă', de: 'rol:vanzari', despre: 'proces:ofertare', fel: 'blocaj', stare: 'noua', urmare: null, legatura: null, la: null });
  // fără subiect dat, antetul nu are rândul (subiectul e atunci doar în numele fișierului)
  const alt = locGol();
  const fara = j.adauga(alt, { text: 'Șablonul nu are TVA.' }, VANZARI);
  assert.ok(!('subiect' in antet.citeste(alt, fara.cale).date) && fara.subiect === null);
  assert.strictEqual(corp, 'A treia ofertă întârziată: lipsește prețul din „lista de prețuri”.');
  assert.deepStrictEqual(j.lista(loc), [O]);
  assert.deepStrictEqual(j.gaseste(loc, id), O);
  assert.deepStrictEqual(fs.readdirSync(path.join(loc, '.git')), []);
});

test('observație nouă: valorile implicite; subiectul din primele cuvinte; sufix numeric la același id', () => {
  const loc = locGol();
  const a = j.adauga(loc, { text: 'Șablonul de ofertă nu are câmp pentru TVA, deci îl scriem de mână de fiecare dată.' }, LIVIU);
  assert.deepStrictEqual([a.id, a.fel, a.despre, a.de], [`${azi()}-sablonul-de-oferta-nu-are`, 'problema', null, 'om:liviu']);
  const b = j.adauga(loc, { text: 'Altă observație, cu același subiect.', subiect: 'pret-lipsa' }, VANZARI);
  const c = j.adauga(loc, { text: 'A doua.', subiect: 'Preț lipsă' }, VANZARI);
  const d = j.adauga(loc, { text: 'A treia.', subiect: 'preț   lipsă!' }, { de: 'asistent:liviu' });
  assert.deepStrictEqual([b.id, c.id, d.id], [`${azi()}-pret-lipsa`, `${azi()}-pret-lipsa-2`, `${azi()}-pret-lipsa-3`]);
  assert.deepStrictEqual([b.text, c.text, d.text, d.de], ['Altă observație, cu același subiect.', 'A doua.', 'A treia.', 'asistent:liviu']);
  assert.strictEqual(j.lista(loc).length, 4);
  // un subiect foarte lung se scurtează, fără cratimă la capăt; „sistem” poate scrie și el
  const lung = j.adauga(loc, { text: 'x', subiect: 'cuvânt '.repeat(20) }, { de: 'sistem' });
  assert.ok(j.ID_OBSERVATIE.test(lung.id) && lung.id.length <= 59 && !lung.id.endsWith('-'), lung.id);
  assert.strictEqual(lung.de, 'sistem');
});

test('observație nouă: „despre” se verifică doar ca formă; celelalte validări', () => {
  const loc = locGol();
  for (const despre of ['proces:ofertare', 'activitate:ofertare/calcul-pret', 'caz:ofertare-20261112-ab12cd34', 'caz:verificare-ssm-2026-11-12', 'caz:pe-email-2026-11-12t09', 'proiect:implementare-crm', 'livrabil:implementare-crm/lista-campuri']) {
    // nimic din toate acestea nu există în loc: forma e de ajuns
    assert.strictEqual(j.adauga(loc, { text: 'Ceva.', despre, subiect: 'despre' }, VANZARI).despre, despre);
  }
  const refuza = (input, re, A = VANZARI) => assert.throws(() => j.adauga(loc, { text: 'Ceva.', ...input }, A), validare(re), JSON.stringify(input));
  for (const despre of ['ofertare', 'proces:', 'proces:Ofertare', 'activitate:calcul-pret', 'activitate:ofertare/calcul/pret', 'caz:ofertare', 'task:t-20261112-abcd2345', 'livrabil:lista', 'proiect:crm/lista', 'proces:ofertare și altele']) {
    refuza({ despre }, /„despre” e „proces:<id>”/);
  }
  refuza({ text: '' }, /are nevoie de „text”/);
  refuza({ text: undefined }, /are nevoie de „text”/);
  refuza({ fel: 'idee' }, /Felul observației e unul dintre: problema, blocaj, neconformitate, oportunitate/);
  refuza({ text: '„…”' }, /nu iese un subiect/);
  refuza({}, /Cine scrie trebuie să fie/, { de: 'vanzari' });
  refuza({}, /Cine scrie trebuie să fie/, {});
  for (const fel of j.FELURI) assert.strictEqual(j.adauga(loc, { text: 'Ceva.', fel, subiect: fel }, VANZARI).fel, fel);
});

test('analizeaza și inchide: stările, urmarea, legătura; textul rămâne cum a fost scris', () => {
  const loc = locGol();
  const O = j.adauga(loc, { text: 'Prețul lipsește: a treia oară.\n\n- oferta 1\n- oferta 2', fel: 'blocaj', despre: 'activitate:ofertare/calcul-pret', subiect: 'pret' }, VANZARI);
  const A = j.analizeaza(loc, O.id, LIVIU);
  assert.deepStrictEqual([A.stare, A.analizataDe, A.urmare, A.text, A.de, A.la], ['analizata', 'om:liviu', null, O.text, 'rol:vanzari', O.la]);
  assert.match(A.analizataLa, MOMENT);
  // analizată deja: rămâne cum e, cu primul care a analizat-o
  assert.deepStrictEqual(j.analizeaza(loc, O.id, { de: 'om:madalina' }), A);

  assert.throws(() => j.inchide(loc, O.id, {}, LIVIU), validare(/Închiderea cere „urmare”: ajustare, task, proiect, strategie, nimic/));
  assert.throws(() => j.inchide(loc, O.id, { urmare: 'altceva' }, LIVIU), validare(/Închiderea cere „urmare”/));
  assert.throws(() => j.inchide(loc, O.id, { urmare: 'proiect', legatura: 'Lista de prețuri' }, LIVIU), validare(/„legatura” e id-ul unui task sau al unui proiect/));
  assert.throws(() => j.inchide(loc, O.id, { urmare: 'task', legatura: 'lista-de-preturi' }, LIVIU), validare(/„legatura” e id-ul taskului/));
  assert.throws(() => j.inchide(loc, O.id, { urmare: 'nimic' }, { de: 'nimeni' }), validare(/Cine scrie/));
  assert.strictEqual(j.gaseste(loc, O.id).stare, 'analizata');

  const I = j.inchide(loc, O.id, { urmare: 'proiect', legatura: 'lista-de-preturi-la-zi' }, LIVIU);
  assert.deepStrictEqual([I.stare, I.urmare, I.legatura, I.inchisaDe, I.analizataDe, I.text], ['inchisa', 'proiect', 'lista-de-preturi-la-zi', 'om:liviu', 'om:liviu', O.text]);
  assert.match(I.inchisaLa, MOMENT);
  const { date, corp } = antet.citeste(loc, O.cale);
  assert.deepStrictEqual(Object.keys(date), ['tip', 'id', 'versiune', 'subiect', 'de', 'despre', 'fel', 'stare', 'urmare', 'legatura', 'la', 'analizata_de', 'analizata_la', 'inchisa_de', 'inchisa_la']);
  assert.strictEqual(corp, O.text);
  // închisă, nu se mai închide o dată și nu se mai analizează
  assert.throws(() => j.inchide(loc, O.id, { urmare: 'nimic' }, LIVIU), validare(/e deja închisă \(urmare: proiect\)/));
  assert.throws(() => j.analizeaza(loc, O.id, LIVIU), validare(/e închisă/));

  // o observație nouă se poate închide direct; fiecare urmare e primită, cu sau fără legătură
  for (const urmare of j.URMARI) {
    const x = j.adauga(loc, { text: 'Ceva.', subiect: urmare }, VANZARI);
    const legatura = urmare === 'task' ? 't-20261112-abcd2345' : null;
    const y = j.inchide(loc, x.id, { urmare, legatura }, LIVIU);
    assert.deepStrictEqual([y.stare, y.urmare, y.legatura, y.analizataDe], ['inchisa', urmare, legatura, null]);
  }
  for (const f of [j.analizeaza, (l, id, A) => j.inchide(l, id, { urmare: 'nimic' }, A)]) {
    assert.throws(() => f(loc, `${azi()}-nu-exista`, LIVIU), (e) => e.cod === 'lipsa' && /Nu există observația/.test(e.message));
    assert.throws(() => f(loc, '../../loc', LIVIU), (e) => e.cod === 'lipsa');
  }
});

test('lista: după stare, în ordinea zilelor; variantele sincronizării și fișierele necitite', () => {
  const loc = locGol();
  assert.deepStrictEqual(j.lista(loc), []);
  assert.deepStrictEqual(j.ilizibile(loc), []);
  const observatie = (id, stare) => `---\ntip: observatie\nid: ${id}\nde: rol:vanzari\nfel: problema\nstare: ${stare}\nurmare: null\nlegatura: null\nla: ${id.slice(0, 10)}T10:00:00Z\n---\n\nText ${id}.\n`;
  const scrie = (rel, text) => { fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true }); fs.writeFileSync(path.join(loc, rel), text); };
  scrie('jurnal-operational/2026/2026-11-12-pret-lipsa.md', observatie('2026-11-12-pret-lipsa', 'analizata'));
  scrie('jurnal-operational/2026/2026-03-01-sablon.md', observatie('2026-03-01-sablon', 'inchisa'));
  scrie('jurnal-operational/2025/2025-12-30-arhiva.md', observatie('2025-12-30-arhiva', 'noua'));
  scrie('jurnal-operational/2026/2026-11-12-pret-lipsa.varianta-liviu-2026-11-13.md', observatie('2026-11-12-pret-lipsa', 'noua'));
  scrie('jurnal-operational/2026/2026-11-13-stricata.md', '---\ntip: observatie\nlista: [a, b\n---\n');
  scrie('jurnal-operational/2026/2026-11-14-nota.md', '# O notă pusă aici de mână\n');
  scrie('jurnal-operational/citeste-ma.md', 'Nu e o observație.\n');
  assert.deepStrictEqual(j.lista(loc).map((o) => [o.id, o.stare]), [['2025-12-30-arhiva', 'noua'], ['2026-03-01-sablon', 'inchisa'], ['2026-11-12-pret-lipsa', 'analizata']]);
  assert.deepStrictEqual(j.lista(loc, { stare: 'noua' }).map((o) => o.id), ['2025-12-30-arhiva']);
  assert.deepStrictEqual(j.lista(loc, { stare: j.STARI_DESCHISE }).map((o) => o.id), ['2025-12-30-arhiva', '2026-11-12-pret-lipsa']);
  assert.deepStrictEqual(j.lista(loc, { stare: 'inchisa' }).map((o) => o.text), ['Text 2026-03-01-sablon.']);
  assert.throws(() => j.lista(loc, { stare: 'deschisa' }), validare(/Starea unei observații e una dintre: noua, analizata, inchisa/));
  // ce nu se poate citi se spune, nu dispare
  assert.deepStrictEqual(j.ilizibile(loc).map((e) => e.cale), ['jurnal-operational/2026/2026-11-13-stricata.md', 'jurnal-operational/2026/2026-11-14-nota.md']);
  assert.match(j.ilizibile(loc)[1].mesaj, /nu e o observație/);
  // o observație din alt an se găsește după id
  assert.strictEqual(j.inchide(loc, '2025-12-30-arhiva', { urmare: 'nimic' }, LIVIU).stare, 'inchisa');
});

// ---------- Comanda ----------

function comanda(loc, ...args) {
  const r = spawnSync(process.execPath, [path.join(RADACINA, 'jurnal.js'), ...args, '--loc', loc], { encoding: 'utf8', env: { ...process.env, FOUNDEROS_OM: 'Liviu' } });
  return { cod: r.status, json: r.stdout.trim().startsWith('{') || r.stdout.trim().startsWith('[') ? JSON.parse(r.stdout) : null, text: r.stdout };
}

test('comanda jurnal.js: adauga, lista, analizeaza, inchide; erorile ca JSON', () => {
  const loc = locGol();
  const O = comanda(loc, 'adauga', JSON.stringify({ text: 'Prețul lipsește: a treia oară.', fel: 'blocaj', despre: 'proces:ofertare', subiect: 'Preț lipsă', de: 'rol:vanzari' }));
  assert.deepStrictEqual([O.cod, O.json.id, O.json.de, O.json.stare], [0, `${azi()}-pret-lipsa`, 'rol:vanzari', 'noua']);
  // implicit scrie omul de la calculator; un rol personal scrie ca asistentul omului
  const P = comanda(loc, 'adauga', JSON.stringify({ text: 'O oportunitate.', fel: 'oportunitate' }));
  assert.deepStrictEqual([P.json.de, P.json.fel], ['om:liviu', 'oportunitate']);
  const Q = comanda(loc, 'adauga', JSON.stringify({ text: 'De la asistent.', de: 'rol:personal-asistent' }));
  assert.strictEqual(Q.json.de, 'asistent:liviu');

  assert.strictEqual(comanda(loc, 'lista').json.length, 3);
  const A = comanda(loc, 'analizeaza', O.json.id);
  assert.deepStrictEqual([A.cod, A.json.stare, A.json.analizataDe], [0, 'analizata', 'om:liviu']);
  const fara = comanda(loc, 'inchide', O.json.id, '{}');
  assert.deepStrictEqual([fara.cod, fara.json.eroare], [1, 'validare']);
  assert.match(fara.json.mesaj, /cere „urmare”/);
  const I = comanda(loc, 'inchide', O.json.id, JSON.stringify({ urmare: 'task', legatura: 't-20261112-abcd2345' }));
  assert.deepStrictEqual([I.cod, I.json.stare, I.json.urmare, I.json.legatura], [0, 'inchisa', 'task', 't-20261112-abcd2345']);
  assert.deepStrictEqual(comanda(loc, 'lista').json.map((o) => o.id).sort(), [P.json.id, Q.json.id].sort());
  assert.strictEqual(comanda(loc, 'lista', '--toate').json.length, 3);

  // un fișier necitit apare în listă, lângă observații
  fs.writeFileSync(path.join(loc, 'jurnal-operational', azi().slice(0, 4), `${azi()}-stricata.md`), '---\ntip: observatie\nx: [a\n---\n');
  const cuStricate = comanda(loc, 'lista').json;
  assert.deepStrictEqual([cuStricate.observatii.length, cuStricate.ilizibile.map((e) => path.basename(e.cale))], [2, [`${azi()}-stricata.md`]]);

  const lipsa = comanda(loc, 'analizeaza', '2020-01-01-nu-exista');
  assert.deepStrictEqual([lipsa.cod, lipsa.json.eroare], [1, 'lipsa']);
  const ajutor = comanda(loc, 'ajutor');
  assert.strictEqual(ajutor.cod, 0);
  assert.match(ajutor.text, /Jurnalul Operațional al locului founderOS/);
  assert.strictEqual(comanda(loc, 'altceva').cod, 1);
});

test('§7: o observație o scrie oricine, dar o analizează și o închide un om (citirea critică din 12 nov.)', () => {
  const loc = locGol();
  const o = j.adauga(loc, { text: 'Prețul lipsește din listă.', fel: 'blocaj' }, VANZARI);
  assert.throws(() => j.analizeaza(loc, o.id, VANZARI), validare(/un om/));
  assert.throws(() => j.inchide(loc, o.id, { urmare: 'nimic' }, { de: 'sistem' }), validare(/un om/));
  assert.strictEqual(j.inchide(loc, o.id, { urmare: 'nimic' }, LIVIU).stare, 'inchisa');
});
