'use strict';
// Raportul lunar (§6, §11) și procesele lunare ale programului: cine a schimbat modelul (sesiunea, o interfață, o rulare
// autonomă), fără rândurile de stare ale rolului; cazurile, proiectele, rulările și observațiile lunii; procesul
// „raport-lunar” deschis de ceas, cu taskul de citire la administratorul agenților. Scenariul S38 (§17).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RADACINA = path.join(__dirname, '..');
process.env.FOUNDEROS_OM = 'liviu';
process.env.FOUNDEROS_CALCULATOR = 'desktop';
Object.assign(process.env, { GIT_AUTHOR_NAME: 'Liviu', GIT_AUTHOR_EMAIL: 'l@example.com', GIT_COMMITTER_NAME: 'Liviu', GIT_COMMITTER_EMAIL: 'l@example.com' });
const R = require('../nucleu/raport');
const ceas = require('../nucleu/ceas');
const T = require('../nucleu/taskuri');
const cazuri = require('../nucleu/cazuri');
const model = require('../nucleu/model');
const { pentruRulare } = require('../adaptoare/claude/actiuni');
const cmd = require('../raport.js');

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}
const git = (loc, ...a) => execFileSync('git', a, { cwd: loc, encoding: 'utf8' });
const comite = (loc, mesaj, data) => {
  git(loc, 'add', '-A');
  execFileSync('git', ['commit', '-q', '-m', mesaj], { cwd: loc, env: { ...process.env, GIT_AUTHOR_DATE: data, GIT_COMMITTER_DATE: data } });
};

function organizatia() {
  const r = temp('fos-raport-');
  const personal = path.join(r, 'personal');
  const loc = path.join(r, 'organizatii', 'zefir');
  scrie(personal, {
    'loc.yaml': 'id: personal\nfel: personal\ncalculator_ceas: desktop\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n',
  });
  scrie(loc, {
    'loc.yaml': 'id: zefir\nnume: "Zefir"\nfel: organizatie\nadmin_agenti: liviu\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nivel: admin\n  - id: ioana\n    nivel: standard\n',
    'roluri/administrare/fisa.md': '---\nid: administrare\ntitular: ioana\nonboarding: de-facut\n---\n\n# Administrare\n',
    'operational/macroprocese/administrativ-legal.md': '---\nid: administrativ-legal\ntitlu: "Administrativ și legal"\n---\n',
    'operational/procese/ofertare/proces.md': '---\nid: ofertare\ntitlu: "Ofertare"\nstare: activ\ndeclansator:\n  fel: om\nactivitati: [oferta]\n---\n',
    'operational/procese/ofertare/activitati/oferta.md': '---\nid: oferta\ntitlu: "Oferta"\nrol: administrare\nfel_de_lucru: manual\n---\n',
  });
  for (const d of [personal, loc]) git(d, 'init', '-q');
  comite(loc, 'Locul „Zefir”, creat din șabloanele founderOS', '2026-10-20T10:00:00');
  return { r, personal, loc };
}

test('raportul lunar: cine a schimbat modelul, fără rândurile de stare ale rolului și fără execuție', () => {
  const { loc } = organizatia();
  // doar starea rolului: nu se arată
  fs.writeFileSync(path.join(loc, 'roluri/administrare/fisa.md'), '---\nid: administrare\ntitular: ioana\nonboarding: incheiat\n---\n\n# Administrare\n');
  comite(loc, 'Conversația din 2026-11-03, Liviu', '2026-11-03T10:00:00');
  // mandatul schimbat de om, în sesiune
  fs.appendFileSync(path.join(loc, 'roluri/administrare/fisa.md'), '\n## Mandatul\n\nȚine evidența.\n');
  comite(loc, 'Conversația din 2026-11-04, Liviu', '2026-11-04T10:00:00');
  // o activitate schimbată de o rulare autonomă: semnalată
  fs.appendFileSync(path.join(loc, 'operational/procese/ofertare/activitati/oferta.md'), '\nUn pas nou.\n');
  comite(loc, 'Rularea ceasului: zefir/ofertare#t-20261105-abcdabcd, reusita', '2026-11-05T10:00:00');
  // o operație a unei interfețe, cu actorul ei
  scrie(loc, { 'crestere/proiecte/dosar/proiect.md': '---\nid: dosar\ntitlu: "Dosar"\nstare: activ\nresponsabil: om:ioana\ninceput: 2026-11-06\n---\n' });
  comite(loc, 'Interfața: proiect.creeaza, om:ioana', '2026-11-06T10:00:00');
  // execuția nu e model
  scrie(loc, { 'taskuri/2026/t-20261107-abcdabcd.md': '---\nid: t-20261107-abcdabcd\n---\n', 'operational/procese/.gitkeep': '' });
  comite(loc, 'Interfața: task.creeaza, om:ioana', '2026-11-07T10:00:00');
  // altă lună
  fs.appendFileSync(path.join(loc, 'reguli.md'), 'Regula din decembrie.\n');
  comite(loc, 'Conversația din 2026-12-01, Liviu', '2026-12-01T10:00:00');

  const r = R.raport(loc, { luna: '2026-11' });
  assert.deepStrictEqual(r.schimbari.map((x) => [x.cine, x.cum, x.fisiere.map((f) => `${f.fisier} ${f.ce}`)]), [
    ['Liviu', 'sesiune', ['roluri/administrare/fisa.md schimbat']],
    ['ceasul (ofertare)', 'rulare autonomă', ['operational/procese/ofertare/activitati/oferta.md schimbat']],
    ['om:ioana', 'interfață', ['crestere/proiecte/dosar/proiect.md adăugat']],
  ]);
  assert.strictEqual(r.schimbari[1].autonom, true);
  const t = R.text(r, 'Zefir');
  assert.match(t, /\*\*Atenție:\*\* 1 schimbări ale modelului au venit dintr-o rulare autonomă/);
  assert.match(t, /fișa rolului administrare \(schimbat\)/);
  assert.match(t, /proiectul dosar \(adăugat\)/);
  assert.doesNotMatch(t, /reguli|t-20261107/);
  assert.deepStrictEqual(r.proiecte.map((p) => p.id), ['dosar']);
  // octombrie: crearea locului
  assert.match(R.text(R.raport(loc, { luna: '2026-10' })), /procesul ofertare \(adăugat\)/);
});

test('raportul lunar: cazurile, rulările și observațiile deschise; costul rulărilor, cu cele fără cost numărate (13)', () => {
  const { loc } = organizatia();
  scrie(loc, {
    'operational/cazuri/2026/ofertare-20261110-abcd1234.md': '---\ntip: caz\nid: ofertare-20261110-abcd1234\nproces: ofertare\ntitlu: "Client X"\nstare: inchis\ndeclansator: om\ndeschis_de: om:ioana\ndeschis_la: 2026-11-10T09:00:00Z\ninchis_la: 2026-11-11T09:00:00Z\nrezultat: "oferta trimisă"\nsubprocese: []\ntaskuri: []\n---\n',
    'operational/cazuri/2026/ofertare-20261001-abcd1234.md': '---\ntip: caz\nid: ofertare-20261001-abcd1234\nproces: ofertare\ntitlu: "Client vechi"\nstare: inchis\ndeclansator: om\ndeschis_de: om:ioana\ndeschis_la: 2026-10-01T09:00:00Z\ninchis_la: 2026-10-02T09:00:00Z\nrezultat: "gata"\nsubprocese: []\ntaskuri: []\n---\n',
    'memorie/rulari/2026-11.md': '# Rulările ceasului, 2026-11\n\n- 2026-11-12T12:18:44.840Z · ofertare/oferta · reusita · [task](../../taskuri/2026/t-20261112-f43e6b93.md) · 0.2512 $ · gata\n- 2026-11-12T13:00:00.000Z · urmarire · reusita · 0.25 $\n- 2026-11-13T12:18:44.840Z · urmarire · esuata\n',
    'jurnal-operational/2026/2026-11-12-pret-lipsa.md': '---\ntip: observatie\nid: 2026-11-12-pret-lipsa\nversiune: 1\nde: rol:administrare\nfel: problema\nstare: noua\nla: 2026-11-12T10:00:00Z\n---\n\nPrețul lipsește.\n',
  });
  const r = R.raport(loc, { luna: '2026-11' });
  assert.deepStrictEqual(r.cazuri.map((c) => c.id), ['ofertare-20261110-abcd1234']);
  assert.strictEqual(r.rulari.numar, 3);
  assert.deepStrictEqual(r.rulari.pe_rezultat, { reusita: 2, esuata: 1 });
  assert.deepStrictEqual([r.rulari.cost, r.rulari.fara_cost, r.rulari.rulari[0].rezumat], [0.5, 1, 'gata']);
  assert.deepStrictEqual(r.observatii.map((o) => o.id), ['2026-11-12-pret-lipsa']);
  const t = R.text(r);
  assert.match(t, /Costul: 0\.50 \$, fără 1 rulare al căror cost nu se știe\./);
  assert.match(R.rezumat(r), /^2026-11: 0 schimbări de model, 1 cazuri, 0 proiecte, 3 rulări autonome, 1 observații deschise$/);
  // fără niciun cost în rânduri: se spune că nu se știe
  fs.writeFileSync(path.join(loc, 'memorie/rulari/2026-11.md'), '# Rulările\n\n- 2026-11-13T12:18:44.840Z · urmarire · esuata\n');
  assert.match(R.text(R.raport(loc, { luna: '2026-11' })), /Costul nu se știe/);
});

test('luna raportului: cea dinaintea scadenței cazului', () => {
  assert.strictEqual(R.lunaCazului('raport-lunar-2026-12-03'), '2026-11');
  assert.strictEqual(R.lunaCazului('raport-lunar-2026-01-23'), '2025-12');
  assert.strictEqual(R.lunaCazului('raport-lunar-2026-03-05t09'), '2026-02');
  assert.strictEqual(R.lunaCazului('fara-data'), null);
});

test('S38: procesul „raport-lunar”, deschis de ceas: raportul în folderul cazului, taskul de citire la administrator', () => {
  const { loc } = organizatia();
  assert.throws(() => R.instaleazaProcesul(loc, 'raport-lunar', 'nimeni'), /nu are fișă/);
  R.instaleazaProcesul(loc, 'raport-lunar', 'administrare');
  fs.writeFileSync(path.join(loc, 'roluri/administrare/fisa.md'), '---\nid: administrare\ntitular: ioana\n---\n');
  assert.deepStrictEqual(model.verifica(loc), []);
  const a = model.activitate(loc, 'raport-lunar', 'scrie-raportul');
  assert.deepStrictEqual(a.unelte, ['raport-lunar']);
  // rularea are comanda raportului, nu și pe a securității
  const unelte = pentruRulare(a.unelte, RADACINA.replace(/\\/g, '/'), { rol: 'administrare', caz: 'x' });
  assert.ok(unelte.some((u) => u.includes('raport.js" lunar')));
  assert.ok(!unelte.some((u) => u.includes('securitate.js')));

  const acum = new Date('2026-12-23T10:00:00');
  const l = ceas.incepe(loc, 'raport-lunar', { acum, program: RADACINA, oricum: true });
  // id-ul are ziua scadenței (aici, o recuperare); raportul e al lunii dinaintea ei
  assert.match(l.caz, /^raport-lunar-2026-1[12]-\d\d$/);
  const luna = R.lunaCazului(l.caz);
  // ce face agentul: comanda, apoi închiderea cu rezumatul
  const iesire = cmd.main(['lunar', '--caz', l.caz, '--loc', loc]);
  assert.ok(iesire.startsWith(`${luna}: `));
  assert.ok(iesire.endsWith(`Raportul: operational/cazuri/2026/${l.caz}/raport-lunar.md\n`));
  const fisier = path.join(loc, 'operational/cazuri/2026', l.caz, 'raport-lunar.md');
  assert.ok(fs.readFileSync(fisier, 'utf8').startsWith(`# Raportul lunar, Zefir, ${luna}`));
  ceas.incheie(loc, 'raport-lunar', { rezultat: 'reusita', rezumat: iesire.trim(), acum });
  const urm = T.toate(loc).find((x) => x.caz === l.caz && x.activitate === 'citeste-raportul');
  assert.ok(urm, 'taskul de citire există');
  assert.strictEqual(urm.responsabil, 'om:liviu'); // administratorul agenților, nu titularul rolului (ioana)
  assert.strictEqual(cazuri.gaseste(loc, l.caz).stare, 'deschis');
});

test('în locul personal, raportul și verificarea le pornește personal-asistent, iar citirea e a omului locului (13); luna greșită e refuzată', () => {
  const { personal } = organizatia();
  scrie(personal, { 'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\n---\n' });
  assert.throws(() => R.instaleazaProcesul(personal, 'raport-lunar', 'administrare'), /îl pornește personal-asistent/);
  for (const sablon of ['raport-lunar', 'securitate']) {
    const f = R.instaleazaProcesul(personal, sablon);
    assert.strictEqual(f.rol, 'personal-asistent');
    assert.strictEqual(model.activitati(personal, sablon)[0].rol, 'personal-asistent');
  }
  assert.deepStrictEqual(model.verifica(personal), []);
  // ceasul îl rulează pe calculatorul omului, iar taskul de citire ajunge la el
  const acum = new Date('2027-01-01T10:30:00');
  const l = ceas.incepe(personal, 'raport-lunar', { acum, program: RADACINA, oricum: true });
  assert.strictEqual(l.rol, 'personal-asistent');
  const iesire = cmd.main(['lunar', '--caz', l.caz, '--loc', personal]);
  ceas.incheie(personal, 'raport-lunar', { rezultat: 'reusita', rezumat: iesire.trim(), acum });
  const urm = T.toate(personal).find((x) => x.caz === l.caz && x.activitate === 'citeste-raportul');
  assert.strictEqual(urm.responsabil, 'om:liviu');
  // într-o organizație, rolul se alege la instalare
  const { loc } = organizatia();
  assert.throws(() => R.instaleazaProcesul(loc, 'raport-lunar'), /--rol/);
  assert.throws(() => R.raport(personal, { luna: '2026-13' }), /AAAA-LL/);
});
