'use strict';
// Sesiunea de Jurnal Operațional (metodologia 1.4, §9): observațiile de discutat din zona responsabilului și de sub ea,
// hotărârea la fiecare, urma ei ca hotărâre în `memorie/decizii/` (docs/memoria-organizatiei.md §8) și închiderea
// observațiilor. Ultimul test: urmele și observațiile scrise cu numele vechi („ședința Jurnalului”, până la 1 dec.).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const j = require('../nucleu/jurnal');
const s = require('../nucleu/sesiune-jurnal');
const antet = require('../nucleu/antet');

const RADACINA = path.join(__dirname, '..');
const LIVIU = { de: 'om:liviu' };
const MADALINA = { de: 'om:madalina' };
const VANZARI = { de: 'rol:vanzari' };
const validare = (re) => (e) => e.cod === 'validare' && re.test(e.message);
const azi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function delta() {
  const loc = temp('founderos-sesiune-jurnal-');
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
  assert.throws(() => s.deDiscutatIn(loc, 'activitate:ofertare/x'), validare(/Zona sesiunii de Jurnal/));
});

test('sesiunea de Jurnal: începe, hotărăște la fiecare observație, se încheie; urma e o hotărâre în memorie/decizii', () => {
  const loc = delta();
  const o = observatii(loc);
  assert.throws(() => s.incepe(loc, { zona: 'proces:ofertare' }, VANZARI), validare(/o ține un om/));
  const { sesiuneJurnal: S0, deDiscutat } = s.incepe(loc, { zona: 'proces:ofertare', au_fost: ['madalina'] }, LIVIU);
  const idS = `${azi()}-sesiune-jurnal-proces-ofertare`;
  assert.deepStrictEqual([S0.id, S0.zona, S0.tinutaDe, S0.auFost, S0.stare, S0.observatii, S0.cale, S0.titlu],
    [idS, 'proces:ofertare', 'om:liviu', ['om:liviu', 'om:madalina'], 'deschisa', [], `memorie/decizii/${idS}.md`, `Sesiunea de Jurnal: procesul „Ofertare”, ${azi()}`]);
  assert.deepStrictEqual(deDiscutat.map((x) => x.id), [o.activitate.id, o.proces.id].sort());
  // a doua sesiune de Jurnal în aceeași zi și zonă: alt fișier
  assert.strictEqual(s.incepe(loc, { zona: 'proces:ofertare' }, LIVIU).sesiuneJurnal.id, `${idS}-2`);

  // un proiect, cu legătura; o observație rămâne de discutat; o alta se hotărăște și ea
  const h1 = s.hotaraste(loc, idS, o.proces.id, { urmare: 'proiect', legatura: 'lista-de-preturi', hotarare: 'facem lista de prețuri la zi' }, MADALINA);
  assert.deepStrictEqual([h1.observatie.stare, h1.observatie.urmare, h1.observatie.sesiuneJurnal, h1.observatie.inchisaDe], ['inchisa', 'proiect', idS, 'om:madalina']);
  assert.strictEqual(antet.citeste(loc, h1.observatie.cale).date.sesiune_jurnal, idS);
  const h2 = s.hotaraste(loc, idS, o.activitate.id, { hotarare: 'așteptăm cifrele pe octombrie' }, LIVIU);
  assert.deepStrictEqual([h2.observatie.stare, h2.sesiuneJurnal.observatii[1]], ['de_discutat', { id: o.activitate.id, urmare: null, legatura: null, alegere: null, hotarare: 'așteptăm cifrele pe octombrie' }]);
  // a doua oară, în aceeași sesiune de Jurnal, rândul se înlocuiește
  const h3 = s.hotaraste(loc, idS, o.activitate.id, { urmare: 'nimic', lamurire: 'Recalcularea se face din aceeași listă.' }, LIVIU);
  assert.deepStrictEqual(h3.sesiuneJurnal.observatii.map((x) => [x.id, x.urmare, x.hotarare]), [[o.proces.id, 'proiect', 'facem lista de prețuri la zi'], [o.activitate.id, 'nimic', 'Recalcularea se face din aceeași listă.']]);
  assert.strictEqual(j.gaseste(loc, o.activitate.id).lamurire, 'Recalcularea se face din aceeași listă.');
  // o închisă nu mai poate „rămâne de discutat”
  assert.throws(() => s.hotaraste(loc, idS, o.proces.id, {}, LIVIU), validare(/e deja închisă/));
  assert.deepStrictEqual(h3.sesiuneJurnal.auFost, ['om:liviu', 'om:madalina']);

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
  assert.deepStrictEqual([date.tip, date.data, date.observatii[0]], ['sesiune-jurnal', azi(), { id: o.proces.id, urmare: 'proiect', legatura: 'lista-de-preturi', hotarare: 'facem lista de prețuri la zi' }]);
  assert.match(corp, /^# Sesiunea de Jurnal: procesul „Ofertare”/);
  // raportul 93: oamenii cu numele lor (fără nume, id-ul), un singur punct la capătul rândului
  assert.match(corp, /Ținută de Liviu Test; au fost: Liviu Test, madalina\./);
  assert.match(corp, /: Recalcularea se face din aceeași listă \(ieșirea: lămurire\)\.\n/);
  assert.doesNotMatch(corp, /\.\.|\. \(/);
  assert.match(corp, new RegExp(`- „proces” \\(\`${o.proces.id}\`\\): facem lista de prețuri la zi \\(ieșirea: un proiect, lista-de-preturi\\)\\.`));
  assert.match(corp, /## Notițele\n\nAm discutat ofertarea/);
  assert.deepStrictEqual(s.sesiuni(loc).map((x) => [x.id, x.stare]), [[idS, 'incheiata'], [`${idS}-2`, 'deschisa']]);
  // nimic de aici nu face taskuri
  assert.ok(!fs.existsSync(path.join(loc, 'taskuri')));
});

test('sesiunea de Jurnal și observația cu alegeri: alegerea închide observația, iar urma o spune', () => {
  const loc = delta();
  const O = j.adauga(loc, { text: 'Două vorbe despre reducere.', despre: 'rol:vanzari', subiect: 'reducere', alegeri: ['rămâne a Lucianei', 'rămâne a Andreei'], recomandare: 'rămâne a Lucianei' }, { de: 'sistem' });
  const idS = s.incepe(loc, {}, LIVIU).sesiuneJurnal.id;
  assert.strictEqual(idS, `${azi()}-sesiune-jurnal-organizatie`);
  const h = s.hotaraste(loc, idS, O.id, { alegere: 1 }, LIVIU);
  assert.deepStrictEqual([h.observatie.urmare, h.observatie.alegere, h.sesiuneJurnal.observatii[0].hotarare, h.sesiuneJurnal.observatii[0].alegere], ['nimic', 'rămâne a Lucianei', 'rămâne a Lucianei', 'rămâne a Lucianei']);
  assert.throws(() => s.hotaraste(loc, 'nu-e-o-sesiune', O.id, {}, LIVIU), (e) => e.cod === 'lipsa');
  assert.throws(() => s.incepe(loc, { au_fost: ['Ana Maria'] }, LIVIU), validare(/„au_fost” e o listă de oameni/));
});

test('comanda jurnal.js sesiune-jurnal: incepe, de-discutat, hotaraste, incheie, lista', () => {
  const loc = delta();
  const o = observatii(loc);
  const rul = (...a) => {
    const r = spawnSync(process.execPath, [path.join(RADACINA, 'jurnal.js'), ...a, '--loc', loc], { encoding: 'utf8', env: { ...process.env, FOUNDEROS_OM: 'Liviu' } });
    return { cod: r.status, json: JSON.parse(r.stdout) };
  };
  assert.deepStrictEqual(rul('sesiune-jurnal', 'de-discutat', 'proiect:crm').json.map((x) => x.id), [o.proiect.id]);
  const inc = rul('sesiune-jurnal', 'incepe', 'proiect:crm', '{"au_fost": ["madalina"]}');
  assert.deepStrictEqual([inc.cod, inc.json.sesiuneJurnal.zona, inc.json.sesiuneJurnal.auFost, inc.json.deDiscutat.length], [0, 'proiect:crm', ['om:liviu', 'om:madalina'], 1]);
  const idS = inc.json.sesiuneJurnal.id;
  const h = rul('sesiune-jurnal', 'hotaraste', idS, o.proiect.id, '{"urmare": "ajustare", "hotarare": "schimbăm etapele"}');
  assert.deepStrictEqual([h.cod, h.json.observatie.stare, h.json.observatie.sesiuneJurnal], [0, 'inchisa', idS]);
  assert.strictEqual(rul('sesiune-jurnal', 'incheie', idS).json.stare, 'incheiata');
  assert.deepStrictEqual(rul('sesiune-jurnal', 'lista').json.map((x) => x.id), [idS]);
  const gresit = rul('sesiune-jurnal', 'incepe', 'activitate:x/y');
  assert.deepStrictEqual([gresit.cod, gresit.json.eroare], [1, 'validare']);
  // comanda veche (`sedinta`, metodologia 1.3) merge mai departe
  assert.deepStrictEqual(rul('sedinta', 'lista').json.map((x) => x.id), [idS]);
});

test('numele vechi (până la 1 dec.): urma `<zi>-sedinta-<zona>` cu `tip: sedinta` și `sedinta:` din observație se citesc; ce se scrie de acum poartă numele nou', () => {
  const loc = delta();
  const o = observatii(loc);
  // o urmă deschisă și o observație închisă la ea, scrise cu numele vechi
  const vechi = '2026-11-20-sedinta-organizatie';
  fs.mkdirSync(path.join(loc, 'memorie', 'decizii'), { recursive: true });
  fs.writeFileSync(path.join(loc, 'memorie', 'decizii', `${vechi}.md`), `---\ntip: sedinta\nid: ${vechi}\nversiune: 1\ntitlu: "Ședința Jurnalului: organizația, 2026-11-20"\nzona: organizatie\ntinuta_de: om:liviu\nau_fost: [om:liviu]\ndata: 2026-11-20\nstare: deschisa\nla: 2026-11-20T09:00:00Z\n---\n\n# Ședința Jurnalului\n`);
  const caleObs = j.gaseste(loc, o.org.id).cale;
  const { date: d0, corp: c0 } = antet.citeste(loc, caleObs);
  antet.scrie(loc, caleObs, { ...d0, stare: 'inchisa', urmare: 'nimic', sedinta: vechi }, c0);
  assert.strictEqual(j.gaseste(loc, o.org.id).sesiuneJurnal, vechi, 'câmpul vechi al observației se citește');
  // urma veche se citește, se listează și se poate continua sub id-ul ei
  assert.deepStrictEqual(s.sesiuni(loc).map((x) => [x.id, x.stare]), [[vechi, 'deschisa']]);
  const h = s.hotaraste(loc, vechi, o.proces.id, { urmare: 'task' }, LIVIU);
  assert.strictEqual(h.observatie.sesiuneJurnal, vechi);
  const dObs = antet.citeste(loc, h.observatie.cale).date;
  assert.deepStrictEqual([dObs.sesiune_jurnal, 'sedinta' in dObs], [vechi, false], 'observația primește doar câmpul nou');
  assert.strictEqual(antet.citeste(loc, `memorie/decizii/${vechi}.md`).date.tip, 'sesiune-jurnal', 'urma rescrisă are tipul nou');
  // o sesiune de Jurnal nouă, alături de cea veche; hotărârile obișnuite nu le numără pe niciuna
  const nou = s.incepe(loc, {}, LIVIU).sesiuneJurnal.id;
  assert.deepStrictEqual(s.sesiuni(loc).map((x) => x.id), [vechi, nou]);
  assert.deepStrictEqual(require('../nucleu/decizii').lista(loc), []);
});
