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
    id, subiect: 'Preț lipsă', de: 'rol:vanzari', semnatura: null, despre: 'proces:ofertare', fel: 'blocaj', stare: 'noua', urmare: null, legatura: null, la: null,
    analizataDe: null, analizataLa: null, inchisaDe: null, inchisaLa: null, versiune: 1,
    text: 'A treia ofertă întârziată: lipsește prețul din „lista de prețuri”.', lamurire: null, cale: `jurnal-operational/${id.slice(0, 4)}/${id}.md`,
    deDiscutatDe: null, deDiscutatLa: null, sesiuneJurnal: null, vorbe: [], recomandare: null, motiv: null, alegeri: [], alegere: null, adaugari: [], pregatire: null,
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
  assert.throws(() => j.lista(loc, { stare: 'deschisa' }), validare(/Starea unei observații e una dintre: noua, analizata, de_discutat, inchisa/));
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

// ---------- Memoria organizației (P1) ----------

const CONTRAZICERE = {
  text: 'Luciana și Andreea i-au spus lui Nog lucruri diferite despre reducerea la clienții vechi.', despre: 'rol:vanzari', subiect: 'Reducerea la clienții vechi',
  vorbe: [{ om: 'luciana', text: 'Reducerea e 5% la toți clienții vechi.' }, { om: 'om:andreea', text: 'Reducerea e 10% doar peste 3 comenzi.' }],
  alegeri: ['rămâne a Lucianei', 'rămâne a Andreei', 'amândouă, fiecare la cazul ei'], recomandare: 'amândouă, fiecare la cazul ei', motiv: 'Țin de cazuri diferite: clientul cu 3 comenzi și restul.',
};

test('despre: și un rol, un subproces, un macroproces, o strategie', () => {
  const loc = locGol();
  for (const despre of ['rol:vanzari', 'subproces:ofertare/negociere', 'macroproces:flux-de-valoare', 'strategie:digitalizare']) {
    assert.strictEqual(j.adauga(loc, { text: 'Ceva.', despre, subiect: 'despre' }, VANZARI).despre, despre);
  }
  assert.throws(() => j.adauga(loc, { text: 'Ceva.', despre: 'rol:' }, VANZARI), validare(/„rol:<id>”/));
});

test('observația cu vorbe, alegeri și recomandare: antetul și verificările', () => {
  const loc = locGol();
  const O = j.adauga(loc, CONTRAZICERE, { de: 'sistem' });
  assert.deepStrictEqual([O.vorbe, O.alegeri, O.recomandare, O.motiv, O.alegere], [
    [{ om: 'luciana', text: 'Reducerea e 5% la toți clienții vechi.' }, { om: 'andreea', text: 'Reducerea e 10% doar peste 3 comenzi.' }],
    CONTRAZICERE.alegeri, CONTRAZICERE.recomandare, CONTRAZICERE.motiv, null]);
  const { date } = antet.citeste(loc, O.cale);
  assert.deepStrictEqual(Object.keys(date), ['tip', 'id', 'versiune', 'subiect', 'de', 'despre', 'fel', 'stare', 'urmare', 'legatura', 'la', 'vorbe', 'recomandare', 'motiv', 'alegeri']);
  assert.match(fs.readFileSync(path.join(loc, O.cale), 'utf8'), /\nvorbe:\n {2}- \{ om: luciana, text: "Reducerea e 5% la toți clienții vechi\." \}\n/);
  const refuza = (input, re) => assert.throws(() => j.adauga(loc, { text: 'Ceva.', ...input }, VANZARI), validare(re), JSON.stringify(input));
  refuza({ alegeri: ['una'] }, /între 2 și 6 alegeri/);
  refuza({ alegeri: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }, /între 2 și 6 alegeri/);
  refuza({ alegeri: 'a, b' }, /listă de texte/);
  refuza({ alegeri: ['a', 'b'], recomandare: 'c' }, /Recomandarea e una din alegeri/);
  refuza({ motiv: 'pentru că' }, /„motiv” însoțește recomandarea/);
  refuza({ vorbe: [{ om: 'Luciana Pop', text: 'x' }] }, /„om” e id-ul unui om/);
  refuza({ vorbe: [{ om: 'luciana' }] }, /listă de \{ om, text \}/);
});

test('închiderea cu alegerea făcută, într-un singur pas: textul, numărul sau cuvântul ei; cine a scris află cum s-a închis', () => {
  const loc = locGol();
  const O = j.adauga(loc, CONTRAZICERE, { de: 'sistem' });
  assert.throws(() => j.inchide(loc, O.id, { alegere: 'altceva' }, LIVIU), validare(/Alegerea e una din: 1\. „rămâne a Lucianei”, 2\. „rămâne a Andreei”, 3\./));
  assert.throws(() => j.inchide(loc, O.id, { alegere: 4 }, LIVIU), validare(/Alegerea e una din/));
  assert.throws(() => j.inchide(loc, O.id, { alegere: 1 }, { de: 'rol:vanzari' }), validare(/un om/));
  const I = j.inchide(loc, O.id, { alegere: 2 }, LIVIU);
  assert.deepStrictEqual([I.stare, I.urmare, I.alegere, I.inchisaDe], ['inchisa', 'nimic', 'rămâne a Andreei', 'om:liviu']);
  assert.match(I.inchisaLa, MOMENT);
  assert.deepStrictEqual(Object.keys(antet.citeste(loc, O.cale).date).slice(8, 10), ['urmare', 'alegere']);
  // cuvântul alegerii, fără grijă la litere mari; și cu o urmare spusă
  const b = j.adauga(loc, { ...CONTRAZICERE, subiect: 'a doua' }, { de: 'sistem' });
  assert.strictEqual(j.inchide(loc, b.id, { alegere: 'Rămâne a Lucianei', urmare: 'ajustare' }, LIVIU).urmare, 'ajustare');
  // fără alegeri, alegerea nu are sens; fără urmare și fără alegere, închiderea cere urmarea, ca înainte
  const c = j.adauga(loc, { text: 'Simplă.' }, VANZARI);
  assert.throws(() => j.inchide(loc, c.id, { alegere: '1' }, LIVIU), validare(/nu are alegeri/));
  assert.throws(() => j.inchide(loc, c.id, { alegere: '' }, LIVIU), validare(/cere „urmare”/));
  // cine a scris-o și cine a adăugat la ea; închiderile după un moment, pentru rândul de dimineață
  assert.deepStrictEqual(j.autori(j.gaseste(loc, O.id)), ['sistem']);
  assert.deepStrictEqual(j.inchiseDupa(loc, '2000-01-01T00:00:00Z').map((o) => o.id).sort(), [O.id, b.id].sort());
  assert.deepStrictEqual(j.inchiseDupa(loc, '2999-01-01T00:00:00Z'), []);
});

test('de discutat: pusă de un om pentru sesiunea de Jurnal; rămâne deschisă; se închide ca oricare', () => {
  const loc = locGol();
  const O = j.adauga(loc, { text: 'Lista de prețuri trebuie refăcută de tot.', despre: 'proces:ofertare' }, VANZARI);
  assert.throws(() => j.deDiscutat(loc, O.id, VANZARI), validare(/un om/));
  const D = j.deDiscutat(loc, O.id, LIVIU);
  assert.deepStrictEqual([D.stare, D.deDiscutatDe, D.versiune], ['de_discutat', 'om:liviu', 2]);
  assert.match(D.deDiscutatLa, MOMENT);
  // a doua oară și analiza nu schimbă nimic
  assert.deepStrictEqual([j.deDiscutat(loc, O.id, LIVIU).versiune, j.analizeaza(loc, O.id, LIVIU).versiune], [2, 2]);
  assert.deepStrictEqual(j.lista(loc, { stare: j.STARI_DESCHISE }).map((o) => o.id), [O.id]);
  assert.deepStrictEqual(j.lista(loc, { stare: 'de_discutat' }).map((o) => o.id), [O.id]);
  const I = j.inchide(loc, O.id, { urmare: 'proiect', legatura: 'lista-de-preturi' }, LIVIU);
  assert.deepStrictEqual([I.stare, I.deDiscutatDe], ['inchisa', 'om:liviu']);
  assert.deepStrictEqual(Object.keys(antet.citeste(loc, O.cale).date).slice(-4), ['de_discutat_de', 'de_discutat_la', 'inchisa_de', 'inchisa_la']);
  assert.throws(() => j.deDiscutat(loc, O.id, LIVIU), validare(/e închisă/));
});

test('adauga-la: constatarea nouă intră în observația deschisă, nu face alta; aceeași, a doua oară, nu se mai adaugă', () => {
  const loc = locGol();
  const O = j.adauga(loc, { ...CONTRAZICERE, vorbe: CONTRAZICERE.vorbe.slice(0, 1), alegeri: undefined, recomandare: undefined, motiv: undefined }, { de: 'sistem' });
  const A1 = j.adaugaLa(loc, O.id, { text: 'Și Radu a spus altceva: 7%.', vorbe: [{ om: 'radu', text: 'Reducerea e 7%.' }, CONTRAZICERE.vorbe[0]], alegeri: ['rămâne a Lucianei', 'rămâne a lui Radu'], recomandare: 'rămâne a Lucianei', motiv: 'E responsabilul ofertării.' }, { de: 'rol:vanzari' });
  assert.deepStrictEqual([A1.vorbe.map((v) => v.om), A1.alegeri, A1.recomandare, A1.adaugari.map((x) => x.de), A1.versiune], [['luciana', 'radu'], ['rămâne a Lucianei', 'rămâne a lui Radu'], 'rămâne a Lucianei', ['rol:vanzari'], 2]);
  assert.match(A1.text, /^Luciana și Andreea[\s\S]*\n\n\*\*Adăugat la \d{4}-\d{2}-\d{2}, de rol:vanzari:\*\* Și Radu a spus altceva: 7%\.$/);
  // captarea repetată (v1): aceeași constatare nu se mai adaugă și nu schimbă versiunea
  assert.strictEqual(j.adaugaLa(loc, O.id, { text: 'Și Radu a spus altceva: 7%.', vorbe: [{ om: 'radu', text: 'Reducerea e 7%.' }] }, { de: 'sistem' }).versiune, 2);
  // o alegere în plus se adaugă la listă; recomandarea rămâne verificată pe toată lista
  assert.deepStrictEqual(j.adaugaLa(loc, O.id, { text: 'Andreea: 10%.', alegeri: ['rămâne a Andreei'] }, { de: 'om:andreea' }).alegeri, ['rămâne a Lucianei', 'rămâne a lui Radu', 'rămâne a Andreei']);
  assert.throws(() => j.adaugaLa(loc, O.id, { text: 'Altceva.', recomandare: 'nimic din toate' }, VANZARI), validare(/Recomandarea e una din alegeri/));
  assert.throws(() => j.adaugaLa(loc, O.id, { text: '' }, VANZARI), validare(/are nevoie de „text”/));
  assert.deepStrictEqual(j.autori(j.gaseste(loc, O.id)), ['sistem', 'rol:vanzari', 'om:andreea']);
  assert.strictEqual(j.lista(loc).length, 1);
  // închisă, o constatare nouă face o observație nouă
  j.inchide(loc, O.id, { alegere: 1 }, LIVIU);
  assert.throws(() => j.adaugaLa(loc, O.id, { text: 'Încă una.' }, VANZARI), validare(/e închisă; o constatare nouă face o observație nouă/));
});

test('aduna: pe un subiect deschis se adaugă; pe altul, despre alt element sau după închidere, face observație nouă', () => {
  const loc = locGol();
  const a = j.aduna(loc, { text: 'Prețul lipsește din ofertă.', subiect: 'Preț lipsă', despre: 'proces:ofertare' }, VANZARI);
  const b = j.aduna(loc, { text: 'A doua ofertă fără preț.', subiect: 'preț lipsă', despre: 'proces:ofertare' }, { de: 'rol:ssm' });
  assert.deepStrictEqual([a.adaugata, b.adaugata, b.observatie.id, b.observatie.adaugari.map((x) => x.de)], [false, true, a.observatie.id, ['rol:ssm']]);
  assert.strictEqual(j.aduna(loc, { text: 'Prețul lipsește din proiect.', subiect: 'Preț lipsă', despre: 'proiect:crm' }, VANZARI).adaugata, false);
  assert.strictEqual(j.deschisaPe(loc, { subiect: 'Preț lipsă', despre: 'proces:ofertare' }).id, a.observatie.id);
  j.inchide(loc, a.observatie.id, { urmare: 'nimic' }, LIVIU);
  const c = j.aduna(loc, { text: 'Iar lipsește prețul.', subiect: 'Preț lipsă', despre: 'proces:ofertare' }, VANZARI);
  // „-2” e cea despre proiect
  assert.deepStrictEqual([c.adaugata, c.observatie.id], [false, `${a.observatie.id}-3`]);
  // și sufixul „-2” e același subiect
  assert.strictEqual(j.aduna(loc, { text: 'Încă o dată.', subiect: 'Preț lipsă', despre: 'proces:ofertare' }, VANZARI).observatie.id, c.observatie.id);
});

test('unirea a două calculatoare: două constatări adăugate deodată rămân amândouă, cu vorbele și autorii lor', () => {
  const unire = require('../nucleu/unire-antet');
  const loc = locGol();
  const O = j.adauga(loc, { ...CONTRAZICERE, vorbe: CONTRAZICERE.vorbe.slice(0, 1), alegeri: undefined, recomandare: undefined, motiv: undefined }, { de: 'sistem' });
  const baza = fs.readFileSync(path.join(loc, O.cale), 'utf8');
  j.adaugaLa(loc, O.id, { text: 'Constatarea de aici.', vorbe: [{ om: 'radu', text: '7%.' }] }, { de: 'rol:vanzari' });
  const a = fs.readFileSync(path.join(loc, O.cale), 'utf8');
  fs.writeFileSync(path.join(loc, O.cale), baza);
  j.adaugaLa(loc, O.id, { text: 'Constatarea de pe GitHub.', vorbe: [{ om: 'andreea', text: '10%.' }] }, { de: 'om:andreea' });
  const g = fs.readFileSync(path.join(loc, O.cale), 'utf8');
  const r = unire.uneste({ baza, a, g, oameni: { a: 'liviu', g: 'andreea' } });
  assert.deepStrictEqual(r.suprapuneri, []);
  fs.writeFileSync(path.join(loc, O.cale), r.text);
  const U = j.gaseste(loc, O.id);
  assert.deepStrictEqual([U.vorbe.map((v) => v.om), U.adaugari.map((x) => x.de).sort(), U.versiune], [['luciana', 'andreea', 'radu'], ['om:andreea', 'rol:vanzari'], 3]);
  assert.match(U.text, /Constatarea de pe GitHub\.[\s\S]*Constatarea de aici\./);
});

test('comanda jurnal.js: de-discutat, adauga-la, inchide cu alegere, lista --al, cine', () => {
  const loc = temp('founderos-jurnal-');
  fs.mkdirSync(path.join(loc, '.git'));
  for (const [rel, t] of Object.entries({
    'loc.yaml': 'id: delta\nfel: organizatie\nresponsabil: om:liviu\nadmin_agenti: liviu\n',
    'membri.yaml': 'membri:\n  - id: liviu\n  - id: madalina\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\ntitular: madalina\n---\n',
    'operational/procese/ofertare/proces.md': '---\nid: ofertare\nresponsabil: rol:vanzari\nactivitati: [calcul-pret]\n---\n',
  })) { fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true }); fs.writeFileSync(path.join(loc, rel), t); }
  const O = comanda(loc, 'adauga', JSON.stringify({ ...CONTRAZICERE, despre: 'activitate:ofertare/calcul-pret', de: 'rol:vanzari' }));
  const P = comanda(loc, 'adauga', JSON.stringify({ text: 'Despre organizație.' }));
  const id = O.json.id;
  assert.deepStrictEqual(comanda(loc, 'lista', '--al', 'madalina').json.map((o) => o.id), [id]);
  assert.deepStrictEqual(comanda(loc, 'lista', '--al', 'om:liviu').json.map((o) => o.id), [P.json.id]);
  const C = comanda(loc, 'cine', id).json;
  assert.deepStrictEqual([C.seOcupa.om, C.seOcupa.rol, C.vad.map((x) => x.om)], ['madalina', 'vanzari', ['liviu']]);
  const A = comanda(loc, 'adauga-la', id, JSON.stringify({ text: 'O constatare în plus.' }));
  assert.deepStrictEqual([A.cod, A.json.adaugari.map((x) => x.de)], [0, ['om:liviu']]);
  assert.strictEqual(comanda(loc, 'de-discutat', id).json.stare, 'de_discutat');
  const I = comanda(loc, 'inchide', id, '{"alegere": 3}');
  assert.deepStrictEqual([I.cod, I.json.stare, I.json.alegere, I.json.urmare], [0, 'inchisa', 'amândouă, fiecare la cazul ei', 'nimic']);
  // nimic de aici nu face taskuri
  assert.ok(!fs.existsSync(path.join(loc, 'taskuri')));
});

// Puntea spre dezvoltare (30 nov.; §7, §17 S123): „despre: founderos” și `jurnal.js founderos --instalare <cale>`.
function instalareDeProba() {
  const rad = temp('founderos-instalare-');
  const loc = (rel, fel, membri) => {
    const l = path.join(rad, rel);
    fs.mkdirSync(path.join(l, '.git'), { recursive: true });
    fs.writeFileSync(path.join(l, 'loc.yaml'), `nume: ${path.basename(l)}\nfel: ${fel}\n`);
    fs.writeFileSync(path.join(l, 'membri.yaml'), `membri:\n${membri.map(([id, nivel]) => `  - id: ${id}\n    nivel: ${nivel}\n`).join('')}`);
    return l;
  };
  return { rad, personal: loc('personal', 'personal', [['ilinca', 'admin']]), org: loc(path.join('organizatii', 'atelier-nord'), 'organizatie', [['ilinca', 'admin'], ['radu', 'membru']]) };
}

test('despre founderos: observația despre program se scrie, urcă la vârful locului și se închide ca oricare alta', () => {
  const { org } = instalareDeProba();
  const o = j.adauga(org, { text: 'Butonul „Fă un task” nu spune ziua taskului.', despre: 'founderos', subiect: 'Ziua taskului' }, { de: 'asistent:ilinca' });
  assert.deepStrictEqual([o.despre, o.stare, o.de], ['founderos', 'noua', 'asistent:ilinca']);
  assert.strictEqual(antet.citeste(org, o.cale).date.despre, 'founderos');
  // responsabilul: ca la o observație fără element anume
  assert.deepStrictEqual(j.cine(org, o), j.cine(org, { despre: null }));
  assert.strictEqual(j.cine(org, o).seOcupa.om, 'ilinca');
  // o formă apropiată nu trece: semnul e întocmai
  for (const despre of ['founderOS', 'founderos:program', 'program']) assert.throws(() => j.adauga(org, { text: 'Ceva.', despre }, LIVIU), validare(/„founderos”/));
  assert.strictEqual(j.inchide(org, o.id, { urmare: 'nimic', lamurire: 'S-a schimbat în 2.13.' }, { de: 'om:ilinca' }).stare, 'inchisa');
});

test('jurnal.js founderos: doar observațiile deschise cu semnul, din toate locurile instalării, fără să scrie nimic', () => {
  const { rad, personal, org } = instalareDeProba();
  const ILINCA = { de: 'om:ilinca' };
  const p1 = j.adauga(personal, { text: 'Pagina de dimineață se încarcă greu.', despre: 'founderos', fel: 'problema' }, ILINCA);
  j.adauga(personal, { text: 'Rutina de seară ar trebui mutată la 21.', subiect: 'Seara' }, ILINCA);
  const o1 = j.adauga(org, { text: 'Ar prinde bine un filtru pe roluri.', despre: 'founderos', fel: 'oportunitate', subiect: 'Filtru pe roluri' }, { de: 'om:radu' });
  const o2 = j.adauga(org, { text: 'Ședința nu arată cine a lipsit.', despre: 'founderos', subiect: 'Cine a lipsit' }, ILINCA);
  const o3 = j.adauga(org, { text: 'Exportul a rămas gol.', despre: 'founderos', subiect: 'Exportul' }, ILINCA);
  j.adauga(org, { text: 'Oferta X a întârziat.', despre: 'proces:ofertare', subiect: 'Oferta X' }, ILINCA);
  j.analizeaza(org, o2.id, ILINCA);
  j.deDiscutat(org, o3.id, ILINCA);
  const inchisa = j.adauga(org, { text: 'Deja rezolvată.', despre: 'founderos', subiect: 'Rezolvata' }, ILINCA);
  j.inchide(org, inchisa.id, { urmare: 'nimic' }, ILINCA);

  const inainte = fs.readdirSync(rad, { recursive: true }).sort();
  const r = j.despreFounderos(rad);
  assert.deepStrictEqual(r.map((x) => [x.loc, x.id, x.stare]).sort(), [
    ['atelier-nord', o1.id, 'noua'], ['atelier-nord', o2.id, 'analizata'], ['atelier-nord', o3.id, 'de_discutat'], ['personal', p1.id, 'noua'],
  ].sort());
  assert.deepStrictEqual(Object.keys(r[0]), ['loc', 'id', 'stare', 'la', 'de', 'fel', 'subiect', 'text']);
  const f = r.find((x) => x.id === o1.id);
  assert.deepStrictEqual([f.de, f.fel, f.subiect, f.text], ['om:radu', 'oportunitate', 'Filtru pe roluri', 'Ar prinde bine un filtru pe roluri.']);
  assert.deepStrictEqual(fs.readdirSync(rad, { recursive: true }).sort(), inainte, 'nu scrie nimic în instalare');

  // comanda, din alt folder decât instalarea; un fișier stricat se spune, cu locul lui
  fs.writeFileSync(path.join(org, 'jurnal-operational', o1.id.slice(0, 4), `${o1.id.slice(0, 11)}stricata.md`), 'nu e o observație');
  const c = spawnSync(process.execPath, [path.join(RADACINA, 'jurnal.js'), 'founderos', '--instalare', rad], { encoding: 'utf8', cwd: os.tmpdir() });
  assert.strictEqual(c.status, 0, c.stdout);
  const json = JSON.parse(c.stdout);
  assert.deepStrictEqual([json.observatii.length, json.ilizibile.map((x) => x.loc)], [4, ['atelier-nord']]);
  // fără instalare găsită: eroare cu cod, nu o listă goală
  const lipsa = spawnSync(process.execPath, [path.join(RADACINA, 'jurnal.js'), 'founderos', '--instalare', path.join(rad, 'nu-e')], { encoding: 'utf8' });
  assert.deepStrictEqual([lipsa.status, JSON.parse(lipsa.stdout).eroare], [1, 'lipsa']);
  assert.strictEqual(JSON.parse(spawnSync(process.execPath, [path.join(RADACINA, 'jurnal.js'), 'founderos'], { encoding: 'utf8' }).stdout).eroare, 'lipsa');
});

test('comanda pornită din afara unui loc: oprire, nimic scris; dintr-un subfolder al locului, scrie în loc (proba 122)', () => {
  const rad = temp('founderos-jurnal-radacina-');
  const loc = path.join(rad, 'organizatii', 'atelier');
  fs.mkdirSync(path.join(loc, 'operational'), { recursive: true });
  fs.mkdirSync(path.join(loc, '.git'));
  fs.writeFileSync(path.join(loc, 'loc.yaml'), 'nume: Atelier\nfel: organizatie\n');
  const jurnal = (cwd, ...args) => spawnSync(process.execPath, [path.join(RADACINA, 'jurnal.js'), ...args], { encoding: 'utf8', cwd, env: { ...process.env, FOUNDEROS_OM: 'Liviu' } });
  // din rădăcina instalării (deasupra locurilor): oprire, fără jurnal-operational lângă locuri
  const afara = jurnal(rad, 'adauga', JSON.stringify({ text: 'Firmele cer mostre.' }));
  assert.strictEqual(afara.status, 1);
  assert.match(`${afara.stdout}${afara.stderr}`, /nu e un loc founderOS și nici nu e într-unul/);
  assert.ok(!fs.existsSync(path.join(rad, 'jurnal-operational')), 'nimic scris în afara locului');
  // ajutorul merge oriunde
  assert.strictEqual(jurnal(rad, 'ajutor').status, 0);
  // dintr-un subfolder al locului: locul care îl cuprinde
  const din = jurnal(path.join(loc, 'operational'), 'adauga', JSON.stringify({ text: 'Firmele cer mostre.' }));
  assert.strictEqual(din.status, 0, din.stderr);
  assert.ok(fs.existsSync(path.join(loc, 'jurnal-operational')), 'observația e în loc');
  assert.ok(!fs.existsSync(path.join(loc, 'operational', 'jurnal-operational')));
});
