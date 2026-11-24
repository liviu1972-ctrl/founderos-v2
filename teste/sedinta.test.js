'use strict';
// Ședința Jurnalului (metodologia 1.3, §9): observațiile de discutat din zona responsabilului și de sub ea, hotărârea
// la fiecare, urma ei ca hotărâre în `memorie/decizii/` (docs/memoria-organizatiei.md §8) și închiderea observațiilor.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const j = require('../nucleu/jurnal');
const s = require('../nucleu/sedinta');
const antet = require('../nucleu/antet');

const RADACINA = path.join(__dirname, '..');
const LIVIU = { de: 'om:liviu' };
const MADALINA = { de: 'om:madalina' };
const VANZARI = { de: 'rol:vanzari' };
const validare = (re) => (e) => e.cod === 'validare' && re.test(e.message);
const azi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function delta() {
  const loc = temp('founderos-sedinta-');
  for (const [rel, t] of Object.entries({
    '.git/.gol': '',
    'loc.yaml': 'id: delta\nfel: organizatie\nresponsabil: om:liviu\nadmin_agenti: liviu\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu Test\n    nivel: admin\n  - id: madalina\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\ntitular: madalina\n---\n',
    'operational/macroprocese/flux-de-valoare.md': '---\nid: flux-de-valoare\ntitlu: "Fluxul de Valoare"\n---\n',
    'operational/procese/ofertare/proces.md': '---\nid: ofertare\ntitlu: "Ofertare"\nmacroproces: flux-de-valoare\nresponsabil: rol:vanzari\nactivitati: [calcul-pret]\nsubprocese:\n  - { id: negociere, activitati: [recalculare] }\n---\n',
    'crestere/proiecte/crm/proiect.md': '---\ntip: proiect\nid: crm\ntitlu: "CRM"\nresponsabil: om:liviu\nstare: activ\n---\n',
  })) { fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true }); fs.writeFileSync(path.join(loc, rel), t); }
  return loc;
}

// Patru observații de discutat: una a procesului, una a unei activități din subproces, una a proiectului, una fără „despre”.
function observatii(loc) {
  const o = {};
  for (const [k, despre] of [['proces', 'proces:ofertare'], ['activitate', 'activitate:ofertare/recalculare'], ['proiect', 'proiect:crm'], ['org', undefined]]) {
    o[k] = j.adauga(loc, { text: `Ceva de schimbat la ${k}.`, subiect: k, despre }, VANZARI);
    j.deDiscutat(loc, o[k].id, LIVIU);
  }
  o.noua = j.adauga(loc, { text: 'Doar nouă, nepusă de discutat.', subiect: 'noua', despre: 'proces:ofertare' }, VANZARI);
  return o;
}

test('de discutat în zonă: zona și ce e sub ea; organizația le are pe toate', () => {
  const loc = delta();
  const o = observatii(loc);
  assert.deepStrictEqual(s.deDiscutatIn(loc, 'proces:ofertare').map((x) => x.id), [o.activitate.id, o.proces.id].sort());
  assert.deepStrictEqual(s.deDiscutatIn(loc, 'macroproces:flux-de-valoare').map((x) => x.id), [o.activitate.id, o.proces.id].sort());
  assert.deepStrictEqual(s.deDiscutatIn(loc, 'subproces:ofertare/negociere').map((x) => x.id), [o.activitate.id]);
  assert.deepStrictEqual(s.deDiscutatIn(loc, 'proiect:crm').map((x) => x.id), [o.proiect.id]);
  assert.strictEqual(s.deDiscutatIn(loc).length, 4);
  assert.throws(() => s.deDiscutatIn(loc, 'activitate:ofertare/x'), validare(/Zona ședinței/));
});

test('ședința: începe, hotărăște la fiecare observație, se încheie; urma e o hotărâre în memorie/decizii', () => {
  const loc = delta();
  const o = observatii(loc);
  assert.throws(() => s.incepe(loc, { zona: 'proces:ofertare' }, VANZARI), validare(/o ține un om/));
  const { sedinta: S0, deDiscutat } = s.incepe(loc, { zona: 'proces:ofertare', au_fost: ['madalina'] }, LIVIU);
  const idS = `${azi()}-sedinta-proces-ofertare`;
  assert.deepStrictEqual([S0.id, S0.zona, S0.tinutaDe, S0.auFost, S0.stare, S0.observatii, S0.cale, S0.titlu],
    [idS, 'proces:ofertare', 'om:liviu', ['om:liviu', 'om:madalina'], 'deschisa', [], `memorie/decizii/${idS}.md`, `Ședința Jurnalului: procesul „Ofertare”, ${azi()}`]);
  assert.deepStrictEqual(deDiscutat.map((x) => x.id), [o.activitate.id, o.proces.id].sort());
  // a doua ședință în aceeași zi și zonă: alt fișier
  assert.strictEqual(s.incepe(loc, { zona: 'proces:ofertare' }, LIVIU).sedinta.id, `${idS}-2`);

  // un proiect, cu legătura; o observație rămâne de discutat; o alta se hotărăște și ea
  const h1 = s.hotaraste(loc, idS, o.proces.id, { urmare: 'proiect', legatura: 'lista-de-preturi', hotarare: 'facem lista de prețuri la zi' }, MADALINA);
  assert.deepStrictEqual([h1.observatie.stare, h1.observatie.urmare, h1.observatie.sedinta, h1.observatie.inchisaDe], ['inchisa', 'proiect', idS, 'om:madalina']);
  const h2 = s.hotaraste(loc, idS, o.activitate.id, { hotarare: 'așteptăm cifrele pe octombrie' }, LIVIU);
  assert.deepStrictEqual([h2.observatie.stare, h2.sedinta.observatii[1]], ['de_discutat', { id: o.activitate.id, urmare: null, legatura: null, alegere: null, hotarare: 'așteptăm cifrele pe octombrie' }]);
  // a doua oară, în aceeași ședință, rândul se înlocuiește
  const h3 = s.hotaraste(loc, idS, o.activitate.id, { urmare: 'nimic', lamurire: 'Recalcularea se face din aceeași listă.' }, LIVIU);
  assert.deepStrictEqual(h3.sedinta.observatii.map((x) => [x.id, x.urmare, x.hotarare]), [[o.proces.id, 'proiect', 'facem lista de prețuri la zi'], [o.activitate.id, 'nimic', 'Recalcularea se face din aceeași listă.']]);
  assert.strictEqual(j.gaseste(loc, o.activitate.id).lamurire, 'Recalcularea se face din aceeași listă.');
  // o închisă nu mai poate „rămâne de discutat”
  assert.throws(() => s.hotaraste(loc, idS, o.proces.id, {}, LIVIU), validare(/e deja închisă/));
  assert.deepStrictEqual(h3.sedinta.auFost, ['om:liviu', 'om:madalina']);

  const I = s.incheie(loc, idS, { note: 'Am discutat ofertarea; lista de prețuri e proiect.' }, LIVIU);
  assert.deepStrictEqual([I.stare, I.note], ['incheiata', 'Am discutat ofertarea; lista de prețuri e proiect.']);
  assert.match(I.incheiataLa, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  // încheiată, urma nu se mai rescrie
  assert.throws(() => s.hotaraste(loc, idS, o.org.id, { urmare: 'nimic' }, LIVIU), validare(/e încheiată/));
  assert.throws(() => s.incheie(loc, idS, {}, LIVIU), validare(/e încheiată/));
  assert.strictEqual(j.gaseste(loc, o.org.id).stare, 'de_discutat');

  // urma, în forma din specificație (§7), cu textul pentru om
  const { date, corp } = antet.citeste(loc, I.cale);
  assert.deepStrictEqual(Object.keys(date), ['tip', 'id', 'versiune', 'titlu', 'zona', 'tinuta_de', 'au_fost', 'data', 'stare', 'observatii', 'la', 'incheiata_la']);
  assert.deepStrictEqual([date.tip, date.data, date.observatii[0]], ['sedinta', azi(), { id: o.proces.id, urmare: 'proiect', legatura: 'lista-de-preturi', hotarare: 'facem lista de prețuri la zi' }]);
  assert.match(corp, /^# Ședința Jurnalului: procesul „Ofertare”/);
  // raportul 93: oamenii cu numele lor (fără nume, id-ul), un singur punct la capătul rândului
  assert.match(corp, /Ținută de Liviu Test; au fost: Liviu Test, madalina\./);
  assert.match(corp, /: Recalcularea se face din aceeași listă \(ieșirea: lămurire\)\.\n/);
  assert.doesNotMatch(corp, /\.\.|\. \(/);
  assert.match(corp, new RegExp(`- „proces” \\(\`${o.proces.id}\`\\): facem lista de prețuri la zi \\(ieșirea: un proiect, lista-de-preturi\\)\\.`));
  assert.match(corp, /## Notițele\n\nAm discutat ofertarea/);
  assert.deepStrictEqual(s.sedinte(loc).map((x) => [x.id, x.stare]), [[idS, 'incheiata'], [`${idS}-2`, 'deschisa']]);
  // nimic de aici nu face taskuri
  assert.ok(!fs.existsSync(path.join(loc, 'taskuri')));
});

test('ședința și observația cu alegeri: alegerea închide observația, iar urma o spune', () => {
  const loc = delta();
  const O = j.adauga(loc, { text: 'Două vorbe despre reducere.', despre: 'rol:vanzari', subiect: 'reducere', alegeri: ['rămâne a Lucianei', 'rămâne a Andreei'], recomandare: 'rămâne a Lucianei' }, { de: 'sistem' });
  const idS = s.incepe(loc, {}, LIVIU).sedinta.id;
  assert.strictEqual(idS, `${azi()}-sedinta-organizatie`);
  const h = s.hotaraste(loc, idS, O.id, { alegere: 1 }, LIVIU);
  assert.deepStrictEqual([h.observatie.urmare, h.observatie.alegere, h.sedinta.observatii[0].hotarare, h.sedinta.observatii[0].alegere], ['nimic', 'rămâne a Lucianei', 'rămâne a Lucianei', 'rămâne a Lucianei']);
  assert.throws(() => s.hotaraste(loc, 'nu-e-o-sedinta', O.id, {}, LIVIU), (e) => e.cod === 'lipsa');
  assert.throws(() => s.incepe(loc, { au_fost: ['Ana Maria'] }, LIVIU), validare(/„au_fost” e o listă de oameni/));
});

test('comanda jurnal.js sedinta: incepe, de-discutat, hotaraste, incheie, lista', () => {
  const loc = delta();
  const o = observatii(loc);
  const rul = (...a) => {
    const r = spawnSync(process.execPath, [path.join(RADACINA, 'jurnal.js'), ...a, '--loc', loc], { encoding: 'utf8', env: { ...process.env, FOUNDEROS_OM: 'Liviu' } });
    return { cod: r.status, json: JSON.parse(r.stdout) };
  };
  assert.deepStrictEqual(rul('sedinta', 'de-discutat', 'proiect:crm').json.map((x) => x.id), [o.proiect.id]);
  const inc = rul('sedinta', 'incepe', 'proiect:crm', '{"au_fost": ["madalina"]}');
  assert.deepStrictEqual([inc.cod, inc.json.sedinta.zona, inc.json.sedinta.auFost, inc.json.deDiscutat.length], [0, 'proiect:crm', ['om:liviu', 'om:madalina'], 1]);
  const idS = inc.json.sedinta.id;
  const h = rul('sedinta', 'hotaraste', idS, o.proiect.id, '{"urmare": "ajustare", "hotarare": "schimbăm etapele"}');
  assert.deepStrictEqual([h.cod, h.json.observatie.stare, h.json.observatie.sedinta], [0, 'inchisa', idS]);
  assert.strictEqual(rul('sedinta', 'incheie', idS).json.stare, 'incheiata');
  assert.deepStrictEqual(rul('sedinta', 'lista').json.map((x) => x.id), [idS]);
  const gresit = rul('sedinta', 'incepe', 'activitate:x/y');
  assert.deepStrictEqual([gresit.cod, gresit.json.eroare], [1, 'validare']);
});
