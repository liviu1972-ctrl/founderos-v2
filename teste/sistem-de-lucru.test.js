'use strict';
// Tranșa A (§7, §19 hotărârea 29): procesul și sistemul lui de lucru. Lipsa înseamnă `baza`; alt sistem se declară
// în `loc.yaml` (treapta „știe unde”), iar programul nu deschide cazuri acolo; procesele despre founderOS stau în
// grupul lor. Scenariile S50 (trecerea) și harta.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const m = require('../nucleu/model');
const C = require('../nucleu/cazuri');
const T = require('../nucleu/taskuri');
const ceas = require('../nucleu/ceas');

const RADACINA = path.join(__dirname, '..');
process.env.FOUNDEROS_OM = 'liviu';
process.env.FOUNDEROS_CALCULATOR = 'desktop';
process.env.FOUNDEROS_CLAUDE_HOME = temp('fos-claude-gol-');

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}

const act = (id, fel = 'manual', rol = 'vanzari') => `---\nid: ${id}\ntitlu: "${id}"\nrol: ${rol}\nfel_de_lucru: ${fel}\n${fel === 'autonom' ? 'unelte_permise: [citeste-drive]\n' : ''}---\n\n## Pași\n\n- Primul pas\n`;

// Brutăria de probă: „Comenzi” în baza (fără rândul), „Contractare” în MiniCRM, „Securitate” despre founderOS.
function brutaria({ minicrm = true } = {}) {
  const r = temp('fos-sistem-');
  const loc = path.join(r, 'organizatii', 'spic');
  scrie(path.join(r, 'personal'), { 'loc.yaml': 'id: personal\nfel: personal\nadmin_agenti: liviu\ncalculator_ceas: desktop\n' });
  scrie(loc, {
    'loc.yaml': `id: spic\nfel: organizatie\nnume: "Brutăria Spic"\nadmin_agenti: liviu\n${minicrm ? 'sisteme_de_lucru:\n  minicrm: { nume: "MiniCRM", adresa: "https://r3.minicrm.ro/" }\n' : ''}`,
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\ntitular: liviu\n---\n',
    'operational/macroprocese/flux-de-valoare.md': '---\nid: flux-de-valoare\ntitlu: "Fluxul de valoare"\n---\n',
    'operational/procese/comenzi/proces.md': '---\nid: comenzi\ntitlu: "Comenzi pentru evenimente"\nmacroproces: flux-de-valoare\ndeclansator:\n  fel: om\nactivitati: [preluare, livrare]\n---\n',
    'operational/procese/comenzi/activitati/preluare.md': act('preluare'),
    'operational/procese/comenzi/activitati/livrare.md': act('livrare'),
    'operational/procese/contractare/proces.md': '---\nid: contractare\ntitlu: "Contractare clienți"\nmacroproces: flux-de-valoare\nsistem_de_lucru: minicrm\nadresa_cazuri: "https://r3.minicrm.ro/pipeline/12"\ndeclansator:\n  fel: om\nactivitati: [verificare, ofertare]\n---\n',
    'operational/procese/contractare/activitati/verificare.md': act('verificare', 'autonom'),
    'operational/procese/contractare/activitati/ofertare.md': act('ofertare'),
    'operational/procese/securitate/proces.md': '---\nid: securitate\ntitlu: "Verificarea de securitate"\ngrup: founderos\ndeclansator:\n  fel: timp\n  cadenta: lunar\n  ziua: 2\n  ore: 9-18\ngazda: organizatie\nactivitati: [verifica]\n---\n',
    'operational/procese/securitate/activitati/verifica.md': act('verifica', 'autonom'),
  });
  execFileSync('git', ['init', '-q'], { cwd: loc });
  return loc;
}

test('procesul: fără rând, sistemul de lucru e baza; altul, cu numele și adresa din loc.yaml, adresa procesului întâi', () => {
  const loc = brutaria();
  const c = m.proces(loc, 'comenzi');
  assert.deepStrictEqual([c.sistemDeLucru, c.adresaCazuri, c.grup], ['baza', null, null]);
  assert.deepStrictEqual(m.sistemulProcesului(loc, c), { id: 'baza', nume: 'Zona de lucru', adresa: null, declarat: true });
  const k = m.proces(loc, 'contractare');
  assert.deepStrictEqual(m.sistemulProcesului(loc, k), { id: 'minicrm', nume: 'MiniCRM', adresa: 'https://r3.minicrm.ro/pipeline/12', declarat: true });
  scrie(loc, { 'operational/procese/contractare/proces.md': fs.readFileSync(path.join(loc, 'operational/procese/contractare/proces.md'), 'utf8').replace(/adresa_cazuri:.*\n/, '') });
  assert.strictEqual(m.sistemulProcesului(loc, m.proces(loc, 'contractare')).adresa, 'https://r3.minicrm.ro/', 'fără adresa procesului, a sistemului');
  assert.strictEqual(m.proces(loc, 'securitate').grup, 'founderos');
  assert.deepStrictEqual(m.verifica(loc), [], 'modelul brutăriei e curat');
});

test('verificarea: sistemul nedeclarat, grupul founderOS cu macroproces sau cu alt sistem, adresa la baza sunt erori', () => {
  const loc = brutaria({ minicrm: false });
  scrie(loc, {
    'operational/procese/raport/proces.md': '---\nid: raport\ngrup: founderos\nmacroproces: flux-de-valoare\nsistem_de_lucru: minicrm\nactivitati: []\n---\n',
    'operational/procese/altul/proces.md': '---\nid: altul\ngrup: echipa\nadresa_cazuri: "r3.minicrm.ro"\nactivitati: []\n---\n',
  });
  const p = m.verifica(loc).join('\n');
  assert.match(p, /contractare\/proces\.md: sistem_de_lucru „minicrm” nu e declarat în loc\.yaml/);
  assert.match(p, /raport\/proces\.md: un proces despre founderOS \(grup: founderos\) nu are macroproces/);
  assert.match(p, /raport\/proces\.md: un proces despre founderOS \(grup: founderos\) are mereu sistemul de lucru de bază/);
  assert.match(p, /altul\/proces\.md: grup „echipa”: founderos/);
  assert.match(p, /altul\/proces\.md: adresa_cazuri are rost doar la un proces din alt sistem/);
  assert.match(p, /altul\/proces\.md: adresa_cazuri \(„r3\.minicrm\.ro”\) nu începe cu http/);
});

test('avertismentele: activitatea autonomă și declanșatorul automat dintr-un proces din alt sistem nu sunt erori', () => {
  const loc = brutaria();
  scrie(loc, { 'operational/procese/contractare/proces.md': fs.readFileSync(path.join(loc, 'operational/procese/contractare/proces.md'), 'utf8').replace('  fel: om\n', '  fel: timp\n  cadenta: zilnic\n') });
  assert.deepStrictEqual(m.verifica(loc), [], 'nicio eroare: nici gazda, nici prima activitate nu se cer la alt sistem');
  const av = m.avertismente(loc);
  assert.strictEqual(av.length, 2);
  assert.match(av[0], /contractare\/proces\.md: declanșatorul automat nu rulează: cazurile procesului se lucrează în MiniCRM/);
  assert.match(av[1], /contractare\/activitati\/verificare\.md: activitatea autonomă nu rulează/);
  // comanda le spune după probleme, fără să schimbe codul de ieșire
  const r = require('../model').main(['verifica', '--loc', loc]);
  assert.strictEqual(r.cod, 0);
  assert.match(r.text, /^Nicio problemă\.\nAvertisment: operational\/procese\/contractare/m);
  // ceasul nu-l vede printre procesele lui
  assert.deepStrictEqual(ceas.citesteProcese(loc).map((x) => x.id), ['securitate']);
});

test('caz.js deschide refuză la alt sistem și spune unde se lucrează; un caz început în baza se termină în baza (S50)', () => {
  const loc = brutaria();
  const A = { de: 'om:liviu' };
  assert.throws(() => C.deschide(loc, { proces: 'contractare', titlu: 'Contractare ABC' }, A),
    (e) => e.cod === 'validare' && /se lucrează în MiniCRM: https:\/\/r3\.minicrm\.ro\/pipeline\/12\. Programul nu le deschide aici/.test(e.message));
  // prin linia de comandă, același refuz, ca JSON
  let iesire = '';
  try { execFileSync('node', [path.join(RADACINA, 'caz.js'), 'deschide', 'contractare', '{"titlu": "ABC"}', '--loc', loc], { stdio: 'pipe', encoding: 'utf8' }); } catch (e) { iesire = e.stdout; }
  assert.match(JSON.parse(iesire).mesaj, /MiniCRM/);
  // S50: „Comenzi” trece în MiniCRM cu un caz deschis în baza: cel vechi merge mai departe, unul nou se refuză
  const { caz, task } = C.deschide(loc, { proces: 'comenzi', titlu: 'Nunta Popescu' }, A);
  const proces = path.join(loc, 'operational/procese/comenzi/proces.md');
  fs.writeFileSync(proces, fs.readFileSync(proces, 'utf8').replace('macroproces: flux-de-valoare\n', 'macroproces: flux-de-valoare\nsistem_de_lucru: minicrm\n'));
  const t = T.gaseste(loc, task.id);
  const I = T.incheie(loc, t.id, { versiune: t.versiune, rezultat: 'reusita' }, A);
  const { urmator } = C.dupaInchidere(loc, I, {}, A);
  assert.strictEqual(urmator.activitate, 'livrare', 'ștafeta cazului vechi continuă');
  assert.strictEqual(C.gaseste(loc, caz.id).stare, 'deschis');
  assert.throws(() => C.deschide(loc, { proces: 'comenzi', titlu: 'Botez Ionescu' }, A), /se lucrează în MiniCRM/);
});

test('harta: procesele despre founderOS pe rândul lor, sistemul de lucru spus doar când nu e baza', () => {
  const loc = brutaria();
  const h = m.hartaOrganizatiei(loc);
  assert.match(h, /### Fluxul de valoare\n\n- \*\*Comenzi pentru evenimente\*\* \(`comenzi`\), pornit de om: preluare/);
  assert.match(h, /- \*\*Contractare clienți\*\* \(`contractare`\), pornit de om, cazurile în MiniCRM: /);
  assert.match(h, /### founderOS \(procesele despre program, rulează singure\)\n\n- \*\*Verificarea de securitate\*\*/);
  assert.ok(h.indexOf('Fără macroproces') < 0, 'procesul despre founderOS nu e „fără macroproces”');
});

test('șabloanele proceselor despre founderOS sunt în grupul lor, fără macroproces', () => {
  const { frontmatter } = require('../nucleu/yaml');
  for (const p of ['consolidare', 'raport-lunar', 'securitate']) {
    const d = frontmatter(fs.readFileSync(path.join(RADACINA, 'sabloane', 'procese', p, 'proces.md'), 'utf8').replace(/\{\{gazda\}\}/g, 'organizatie')).date;
    assert.deepStrictEqual([d.grup, d.macroproces, d.sistem_de_lucru], ['founderos', undefined, undefined], p);
  }
});
