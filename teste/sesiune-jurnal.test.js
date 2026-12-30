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

// ---------- 1.20: sesiunea de Jurnal din aplicație, cu pregătirea asistentului de sistem (raportul 118, macheta 4A) ----------

const YOBI = { de: 'rol:sistem-organizational' };
const P = require('../nucleu/pregatite');
const C = require('../nucleu/contract');

test('pregătirea asistentului de sistem: ce a găsit, ce s-ar întâmpla la fiecare ieșire, ieșirea propusă; una nouă o înlocuiește; nu hotărăște nimic', () => {
  const loc = delta();
  const o = observatii(loc);
  const p = j.pregateste(loc, o.proces.id, { gasit: ['Predarea n-are criteriu.', 'S-a repetat după un task.'], ce: { model: 'Criteriul de predare la „Confirmare”.', task: 'Ghidul fișierului.' }, propune: 'model', motiv: 'Ține de model.', task: { titlu: 'Trimite ghidul', responsabil: 'om:madalina' } }, YOBI);
  assert.deepStrictEqual([p.stare, p.pregatire.de, p.pregatire.gasit.length, p.pregatire.propune, p.pregatire.ce.model, p.pregatire.task], ['de_discutat', 'rol:sistem-organizational', 2, 'model', 'Criteriul de predare la „Confirmare”.', { titlu: 'Trimite ghidul', responsabil: 'om:madalina' }]);
  // a doua pregătire o înlocuiește pe prima; fără ieșire propusă („nu propune nimic”)
  const p2 = j.pregateste(loc, o.proces.id, { gasit: ['Altceva.'], ce: { lamurire: 'Nimic.' } }, YOBI);
  assert.deepStrictEqual([p2.pregatire.gasit, p2.pregatire.propune, p2.pregatire.motiv, p2.pregatire.task], [['Altceva.'], null, null, null]);
  // drumurile rele: o ieșire care nu e, motiv fără ieșire, o observație închisă
  assert.throws(() => j.pregateste(loc, o.proces.id, { propune: 'poate' }, YOBI), validare(/„propune” e una din ieșiri/));
  assert.throws(() => j.pregateste(loc, o.proces.id, { motiv: 'așa' }, YOBI), validare(/„motiv” însoțește/));
  assert.throws(() => j.pregateste(loc, o.proces.id, { ce: { altceva: 'x' } }, YOBI), validare(/Ieșirile sunt/));
  j.inchide(loc, o.org.id, { urmare: 'nimic' }, LIVIU);
  assert.throws(() => j.pregateste(loc, o.org.id, { gasit: ['x'] }, YOBI), validare(/e închisă/));
  // în instantaneu, la observație
  const el = C.instantaneu(loc, { om: 'liviu' }).elemente.find((e) => e.cheie === `observatie:${o.proces.id}`);
  assert.deepStrictEqual(el.campuri.pregatire, { de: 'rol:sistem-organizational', la: el.campuri.pregatire.la, gasit: ['Altceva.'], ce: { lamurire: 'Nimic.' }, propune: null, motiv: null, task: null, proiect: null });
});

test('„Hotărăște” (propus.pastreaza, iesire:<observație>): sesiunea de Jurnal începe la prima hotărâre; ieșirea propusă sau alta; taskul se face; „Rămâne de discutat”; „Mă răzgândesc”; încheierea', () => {
  const loc = delta();
  const o = observatii(loc);
  j.pregateste(loc, o.proces.id, { gasit: ['Predarea n-are criteriu.'], ce: { model: 'Criteriul de predare.' }, propune: 'model', motiv: 'Ține de model.' }, YOBI);
  j.pregateste(loc, o.activitate.id, { gasit: ['Un șablon.'], ce: { task: 'Un task: șablonul nou.' }, propune: 'task', motiv: 'O schimbare mică.', task: { titlu: 'Refă șablonul ofertei', responsabil: 'om:madalina' } }, YOBI);
  const lucrul = (id) => P.lucrul(loc, `iesire:${id}`);
  assert.deepStrictEqual([lucrul(o.proces.id).stare, lucrul(o.proces.id).campuri.iesire, lucrul(o.proces.id).campuri.motiv], ['propus', 'model', 'Ține de model.']);
  // un agent nu hotărăște; nici fără ieșire, acolo unde asistentul de sistem n-a propus una
  assert.throws(() => P.pastreaza(loc, { cheie: `iesire:${o.proces.id}` }, YOBI), (e) => e.cod === 'interzis');
  assert.throws(() => P.pastreaza(loc, { cheie: `iesire:${o.proiect.id}` }, LIVIU), (e) => e.cod === 'validare' && e.camp === 'iesire');
  assert.strictEqual(s.deschisa(loc), null);
  // prima hotărâre: ieșirea propusă; sesiunea de Jurnal începe, cu cine a venit
  const r1 = P.pastreaza(loc, { cheie: `iesire:${o.proces.id}`, auFost: ['om:madalina'] }, LIVIU);
  assert.strictEqual(r1.element, `observatie:${o.proces.id}`);
  const ses = s.deschisa(loc);
  assert.deepStrictEqual([ses.tinutaDe, ses.auFost, ses.observatii[0].urmare, ses.observatii[0].hotarare], ['om:liviu', ['om:liviu', 'om:madalina'], 'ajustare', 'Criteriul de predare.']);
  assert.deepStrictEqual([j.gaseste(loc, o.proces.id).stare, j.gaseste(loc, o.proces.id).urmare, j.gaseste(loc, o.proces.id).sesiuneJurnal], ['inchisa', 'ajustare', ses.id]);
  assert.strictEqual(lucrul(o.proces.id).stare, 'pastrat');
  // a doua oară: validare; „Mă răzgândesc” o readuce, iar observația redevine de discutat
  assert.throws(() => P.pastreaza(loc, { cheie: `iesire:${o.proces.id}` }, LIVIU), validare(/e hotărâtă deja/));
  P.razgandeste(loc, { cheie: `iesire:${o.proces.id}` }, LIVIU);
  assert.deepStrictEqual([j.gaseste(loc, o.proces.id).stare, j.gaseste(loc, o.proces.id).urmare, j.gaseste(loc, o.proces.id).sesiuneJurnal, s.deschisa(loc).observatii.length], ['de_discutat', null, null, 0]);
  // altă ieșire decât cea propusă, cu lămurirea în cuvinte: se închide cu „nimic” și lămurirea în corp
  P.pastreaza(loc, { cheie: `iesire:${o.proces.id}`, iesire: 'lamurire', hotarare: 'E deja în standard.' }, LIVIU);
  assert.deepStrictEqual([j.gaseste(loc, o.proces.id).urmare, j.gaseste(loc, o.proces.id).lamurire], ['nimic', 'E deja în standard.']);
  // ieșirea „task”: taskul pregătit se face, iar observația se leagă de el; „Mă răzgândesc” îl șterge cât nu l-a atins nimeni
  const r2 = P.pastreaza(loc, { cheie: `iesire:${o.activitate.id}` }, LIVIU);
  const T = require('../nucleu/taskuri').gaseste(loc, r2.creat.slice(5));
  assert.deepStrictEqual([T.titlu, T.responsabil, j.gaseste(loc, o.activitate.id).legatura], ['Refă șablonul ofertei', 'om:madalina', T.id]);
  P.razgandeste(loc, { cheie: `iesire:${o.activitate.id}` }, LIVIU);
  assert.ok(!fs.existsSync(path.join(loc, require('../nucleu/taskuri').caleTask(T.id))));
  const r3 = P.pastreaza(loc, { cheie: `iesire:${o.activitate.id}`, task: { titlu: 'Altul' } }, LIVIU);
  require('../nucleu/taskuri').modifica(loc, r3.creat.slice(5), { versiune: 1, prioritate: 'ridicata' }, MADALINA);
  assert.throws(() => P.razgandeste(loc, { cheie: `iesire:${o.activitate.id}` }, LIVIU), validare(/S-a lucrat deja la „Altul”/));
  // „Rămâne de discutat”: rândul intră în urmă, observația rămâne de discutat
  P.lasa(loc, { cheie: `iesire:${o.proiect.id}`, alegere: 'nu-acum', hotarare: 'Aduce Mădălina cifrele.' }, LIVIU);
  assert.deepStrictEqual([j.gaseste(loc, o.proiect.id).stare, s.deschisa(loc).observatii.find((x) => x.id === o.proiect.id).hotarare, lucrul(o.proiect.id).stare], ['de_discutat', 'Aduce Mădălina cifrele.', 'amanat']);
  assert.throws(() => P.lasa(loc, { cheie: `iesire:${o.proiect.id}`, alegere: 'facut' }, LIVIU), (e) => e.cod === 'validare');
  // „iesire” la alt fel: validare
  assert.throws(() => P.pastreaza(loc, { cheie: 'propus:t-20260101-aaaaaaaa/1', iesire: 'task' }, LIVIU), (e) => e.cod === 'validare' && e.camp === 'iesire');
  // sesiunile de Jurnal, pentru pagină: cea deschisă, cu titlurile și ieșirile în numele aplicației
  const sj = C.sesiuniJurnal(loc);
  assert.deepStrictEqual(require('../contract/verifica').verificaSesiuniJurnal(sj), []);
  assert.deepStrictEqual(sj.deschisa.observatii.map((x) => [x.titlu, x.iesire]), [['proces', 'lamurire'], ['activitate', 'task'], ['proiect', null]]);
  // încheierea, prin contract, de un om; un agent primește `interzis`
  assert.strictEqual(C.executa(loc, 'sesiuneJurnal.incheie', { id: sj.deschisa.id }, YOBI).eroare.cod, 'interzis');
  const inch = C.executa(loc, 'sesiuneJurnal.incheie', { id: sj.deschisa.id, note: 'Bună.', auFost: ['om:madalina'] }, LIVIU);
  assert.deepStrictEqual([inch.element, inch.sesiuneJurnal.stare, inch.sesiuneJurnal.note], [null, 'incheiata', 'Bună.']);
  assert.deepStrictEqual(require('../contract/verifica').verificaRaspuns('sesiuneJurnal.incheie', inch), []);
  assert.deepStrictEqual([C.sesiuniJurnal(loc).deschisa, C.sesiuniJurnal(loc).trecute.length], [null, 1]);
  // după încheiere, „Mă răzgândesc” nu mai are ce lua înapoi
  assert.throws(() => P.razgandeste(loc, { cheie: `iesire:${o.proces.id}` }, LIVIU), validare(/s-a încheiat/));
});

// ---------- 1.21: sesiunea de Jurnal e a responsabilului (metodologia 1.4, §9; hotărârea arhitectului, 1 dec.) ----------

const interzis = (re) => (e) => e.cod === 'interzis' && re.test(e.message);

test('sesiunea de Jurnal a organizației o ține responsabilul ei: colegul o vede și pune de discutat, dar nu hotărăște, nu schimbă și nu încheie', () => {
  const loc = delta();
  const o = observatii(loc);
  j.pregateste(loc, o.activitate.id, { gasit: ['Un șablon.'], ce: { task: 'Șablonul nou.' }, propune: 'task', task: { titlu: 'Refă șablonul', responsabil: 'om:madalina' } }, YOBI);
  assert.deepStrictEqual(s.cineTin(loc), ['liviu']);
  assert.deepStrictEqual(C.sesiuniJurnal(loc).tin, ['om:liviu']);
  // Mădălina, colega: „Hotărăște” e refuzat cinstit, înainte de orice scriere (niciun task făcut, nicio sesiune începută)
  assert.throws(() => P.pastreaza(loc, { cheie: `iesire:${o.activitate.id}` }, MADALINA), interzis(/o ține cine răspunde de organizație: Liviu Test\. Tu o vezi și poți pune o observație de discutat/));
  assert.throws(() => P.lasa(loc, { cheie: `iesire:${o.activitate.id}`, alegere: 'nu-acum' }, MADALINA), (e) => e.cod === 'interzis');
  assert.throws(() => s.incepe(loc, {}, MADALINA), (e) => e.cod === 'interzis');
  assert.strictEqual(s.deschisa(loc), null);
  assert.ok(!fs.existsSync(path.join(loc, 'taskuri')));
  // prin contract, la fel: `interzis`
  const r = C.executa(loc, 'propus.pastreaza', { cheie: `iesire:${o.activitate.id}` }, MADALINA);
  assert.strictEqual(r.eroare.cod, 'interzis');
  // dar pune de discutat (1.21, din aplicație)
  const noua = j.adauga(loc, { text: 'Clientul a cerut de două ori termenul.', subiect: 'termenul' }, MADALINA);
  const pus = C.executa(loc, 'observatie.deDiscutat', { id: noua.id }, MADALINA);
  assert.deepStrictEqual([pus.eroare, pus.element.stare], [undefined, 'de_discutat']);
  assert.strictEqual(C.executa(loc, 'observatie.deDiscutat', { id: noua.id }, YOBI).eroare.cod, 'interzis');
  // Liviu hotărăște; Mădălina nu poate lua hotărârea înapoi, nici încheia sesiunea
  P.pastreaza(loc, { cheie: `iesire:${o.activitate.id}` }, LIVIU);
  const S = s.deschisa(loc);
  assert.throws(() => P.razgandeste(loc, { cheie: `iesire:${o.activitate.id}` }, MADALINA), (e) => e.cod === 'interzis');
  assert.strictEqual(C.executa(loc, 'sesiuneJurnal.incheie', { id: S.id }, MADALINA).eroare.cod, 'interzis');
  assert.strictEqual(C.executa(loc, 'sesiuneJurnal.incheie', { id: S.id }, LIVIU).sesiuneJurnal.stare, 'incheiata');
});

// ---------- 1.22: reparațiile după proba 122 (raportul 123) ----------

test('S62: „Un proiect” face un proiect pregătit, propus, al celui care ține sesiunea, cu titlul din hotărâre și strategia din pregătire; „Mă răzgândesc” îl scoate cât e neatins', () => {
  const loc = delta();
  const o = observatii(loc);
  require('../nucleu/proiecte').creeazaStrategie(loc, { titlu: 'Dublarea comenzilor' }, LIVIU);
  j.pregateste(loc, o.proces.id, { gasit: ['Nu e pas pentru mostre.'], ce: { proiect: 'Un proiect „Mostre de material”, sub strategia dublării comenzilor.' }, propune: 'proiect', motiv: 'Soluție nouă.', proiect: { titlu: 'Mostrele', strategie: 'dublarea-comenzilor' } }, YOBI);
  assert.throws(() => j.pregateste(loc, o.proiect.id, { proiect: { strategie: 'nu-exista' } }, YOBI), validare(/Strategia „nu-exista” nu există/));
  // hotărârea din pagină: textul pregătirii, cu numele proiectului între ghilimele
  const r = P.pastreaza(loc, { cheie: `iesire:${o.proces.id}`, hotarare: 'Un proiect „Mostre de material”, sub strategia dublării comenzilor.' }, LIVIU);
  assert.match(r.creat, /^proiect:/);
  const pr = require('../nucleu/model').proiect(loc, r.creat.slice('proiect:'.length));
  assert.deepStrictEqual([pr.titlu, pr.stare, pr.responsabil, pr.strategie, pr.pregatit.din, pr.pregatit.de, pr.pregatit.sesiune], ['Mostre de material', 'propus', 'om:liviu', 'dublarea-comenzilor', 'sesiune-jurnal', 'rol:sistem-organizational', s.deschisa(loc).id]);
  assert.deepStrictEqual([j.gaseste(loc, o.proces.id).urmare, j.gaseste(loc, o.proces.id).legatura], ['proiect', pr.id]);
  // e lucrul pregătit obișnuit: „Pornește proiectul” e al omului, pe pagina proiectului
  assert.strictEqual(P.lucrul(loc, `proiect:${pr.id}`).stare, 'propus');
  // „Mă răzgândesc” îl scoate, cât e neatins; fără strategie în pregătire, „deocamdată fără”; titlul, din pregătire
  P.razgandeste(loc, { cheie: `iesire:${o.proces.id}` }, LIVIU);
  assert.ok(!fs.existsSync(path.join(loc, 'crestere', 'proiecte', pr.id)));
  j.pregateste(loc, o.proces.id, { gasit: ['x'], propune: 'proiect', proiect: { titlu: 'Mostrele de material' } }, YOBI);
  const r2 = P.pastreaza(loc, { cheie: `iesire:${o.proces.id}` }, LIVIU);
  const pr2 = require('../nucleu/model').proiect(loc, r2.creat.slice('proiect:'.length));
  assert.deepStrictEqual([pr2.titlu, pr2.strategie], ['Mostrele de material', null]);
  // atins (pornit), nu se mai scoate
  P.pastreaza(loc, { cheie: r2.creat, versiune: pr2.versiune }, LIVIU);
  assert.throws(() => P.razgandeste(loc, { cheie: `iesire:${o.proces.id}` }, LIVIU), validare(/S-a lucrat deja la proiectul „Mostrele de material”/));
});

test('S62: „Schimbarea modelului” face taskul celui care ține sesiunea, „Schimbă cu asistentul de sistem: <hotărârea>”, legat de observație', () => {
  const loc = delta();
  const o = observatii(loc);
  j.pregateste(loc, o.proces.id, { gasit: ['Predarea n-are criteriu.'], ce: { model: 'Criteriul de predare la „Confirmare”.' }, propune: 'model' }, YOBI);
  const r = P.pastreaza(loc, { cheie: `iesire:${o.proces.id}` }, LIVIU);
  const T = require('../nucleu/taskuri').gaseste(loc, r.creat.slice('task:'.length));
  assert.deepStrictEqual([T.titlu, T.responsabil, T.stare], ['Schimbă cu asistentul de sistem: Criteriul de predare la „Confirmare”', 'om:liviu', 'de_facut']);
  assert.deepStrictEqual([j.gaseste(loc, o.proces.id).urmare, j.gaseste(loc, o.proces.id).legatura], ['ajustare', T.id]);
  // prin contract, taskul e la „creat”
  P.razgandeste(loc, { cheie: `iesire:${o.proces.id}` }, LIVIU);
  assert.ok(!fs.existsSync(path.join(loc, require('../nucleu/taskuri').caleTask(T.id))));
  const c = C.executa(loc, 'propus.pastreaza', { cheie: `iesire:${o.proces.id}` }, LIVIU);
  assert.deepStrictEqual([c.creat.tip, c.creat.responsabil], ['task', 'om:liviu']);
});

test('urma sesiunii de Jurnal: „au_fost” e lista din pagină la încheiere; titlul unei observații cu subiectul ca id e din text (proba 122)', () => {
  const loc = delta();
  const o = j.adauga(loc, { text: 'Firmele cer mostre de material înainte să comande.', subiect: 'mostre-de-material' }, { de: 'asistent:madalina', semnatura: 'Tudor' });
  j.deDiscutat(loc, o.id, MADALINA);
  // pagina pornește cu toți bifați: prima hotărâre îi aduce pe amândoi
  P.pastreaza(loc, { cheie: `iesire:${o.id}`, iesire: 'lamurire', hotarare: 'E în standard.', auFost: ['om:liviu', 'om:madalina'] }, LIVIU);
  const S = s.deschisa(loc);
  assert.deepStrictEqual(S.auFost, ['om:liviu', 'om:madalina']);
  // la încheiere, Mădălina debifată: urma o scoate; cine o ține rămâne
  const I = s.incheie(loc, S.id, { au_fost: [] }, LIVIU);
  assert.deepStrictEqual(I.auFost, ['om:liviu']);
  const corp = antet.citeste(loc, I.cale).corp;
  assert.match(corp, /- „Firmele cer mostre de material înainte să comande\.?” \(`/);
  assert.doesNotMatch(corp, /„mostre-de-material”/);
});

test('observația pusă de asistentul personal unui om poartă numele lui („Tudor”), și pe calculatorul celuilalt membru (proba 122)', () => {
  const loc = delta();
  const o = j.adauga(loc, { text: 'Clientul cere mostre.' }, { de: 'asistent:madalina', semnatura: 'Tudor' });
  assert.strictEqual(antet.citeste(loc, o.cale).date.semnatura, 'Tudor');
  // un rol nu primește semnătură în antet
  assert.strictEqual(antet.citeste(loc, j.adauga(loc, { text: 'Altceva.' }, { de: 'rol:vanzari', semnatura: 'Vânzări' }).cale).date.semnatura, undefined);
  // Liviu, pe calculatorul lui, fără fișa asistentului Mădălinei: actorul are numele din semnătură
  const inst = C.instantaneu(loc, { om: 'liviu' });
  assert.strictEqual(inst.actori.find((a) => a.ref === 'asistent:madalina').nume, 'Tudor');
  assert.strictEqual(inst.elemente.find((e) => e.cheie === `observatie:${o.id}`).campuri.semnatura, 'Tudor');
});

test('sesiunea de Jurnal a unei zone o ține responsabilul zonei sau unul de deasupra lui; altcineva, nu', () => {
  const loc = delta();
  fs.appendFileSync(path.join(loc, 'membri.yaml'), '  - id: radu\n');
  observatii(loc);
  // procesul „Ofertare” e al rolului Vânzări (Mădălina); Liviu răspunde de organizație, deasupra; Radu, de nimic
  assert.deepStrictEqual(s.cineTin(loc, 'proces:ofertare').sort(), ['liviu', 'madalina']);
  assert.ok(s.incepe(loc, { zona: 'proces:ofertare' }, MADALINA).sesiuneJurnal.id);
  assert.throws(() => s.incepe(loc, { zona: 'proces:ofertare' }, { de: 'om:radu' }), interzis(/Sesiunea de Jurnal pentru procesul „Ofertare” o ține cine răspunde de ea: .*hotărârile le ia unul dintre ei/));
  assert.throws(() => s.incepe(loc, {}, MADALINA), interzis(/a organizației/));
});
