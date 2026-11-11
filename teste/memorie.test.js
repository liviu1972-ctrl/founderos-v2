'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { radacina, termeni, cauta, sertare, preferinte,fireActive, verificaStare, deLaConsolidare, instaleazaConsolidarea, rolulCunoasterii } = require('../nucleu/memorie');

const RADACINA = path.join(__dirname, '..');

function loc(fisiere) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fos-memorie-'));
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}

const git = (dir, ...a) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', ...a], { cwd: dir, stdio: 'pipe' }).toString();

test('radacina și termeni: rădăcina românească din v1, fără diacritice și cuvinte de legătură', () => {
  assert.deepStrictEqual(['prețurile', 'preturi', 'preț', 'deciziile', 'decizie'].map(radacina), ['pret', 'pret', 'pret', 'deciz', 'deciz']);
  assert.deepStrictEqual(termeni('backup-ul tabelelor'), [['backup'], ['tabel']]);
  assert.deepStrictEqual(termeni('Ce am hotărât despre prețurile de anul viitor?'), [['pret'], ['viitor']]);
  assert.deepStrictEqual(termeni('ce am'), []);
});

test('termeni: aliasurile locului și personajele rolurilor găsesc toate formele', () => {
  const d = loc({
    'cunoastere/aliasuri.yaml': 'aliases:\n  sweetprocess: ["Sweet Process", "baza de proceduri"]\nroluri:\n  airtable: ["Obrien"]\n',
    'roluri/airtable/fisa.md': '---\nid: airtable\npersonaj: "Miles O\'Brien"\n---\n',
    'memorie/decizii/dec-2026-10-16-sweetprocess.md': 'SweetProcess: scrierea în trei trepte.\n',
    'memorie/decizii/dec-2026-10-16-airtable.md': 'Specialistul airtable lucrează la N3.\n',
  });
  assert.deepStrictEqual(cauta(d, 'ce știm despre baza de proceduri?').rezultate.map((r) => r.fisier), ['memorie/decizii/dec-2026-10-16-sweetprocess.md']);
  assert.deepStrictEqual(cauta(d, 'ce face Obrien?').rezultate.map((r) => r.fisier), ['memorie/decizii/dec-2026-10-16-airtable.md']);
});

test('cauta: „preturi” găsește „prețurile”; regula înaintea deciziei, decizia înaintea conversației', () => {
  const d = loc({
    'reguli.md': '# Reguli\n\n- Prețurile se schimbă doar în ianuarie.\n',
    'memorie/decizii/dec-2026-10-02-preturi-2027.md': '# Prețurile pe 2027\n\nCreștem prețurile cu 5% din ianuarie 2027.\n',
    'memorie/decizii/dec-2026-09-01-preturi-vechi.md': '# Prețuri\n\nPrețurile rămân la fel.\n',
    'memorie/conversatii/2026/11/2026-11-10-liviu-preturi.md': 'Om: ce facem cu preturile anul viitor?\n',
    'memorie/decizii/README.md': 'prețurile, explicație\n',
    'cunoastere/clienti.md': 'Clientul X plătește la 30 de zile.\n',
  });
  const { rezultate } = cauta(d, 'Ce am hotărât despre prețurile de anul viitor?');
  assert.deepStrictEqual(rezultate.map((r) => r.fisier), [
    'reguli.md',
    'memorie/decizii/dec-2026-10-02-preturi-2027.md',
    'memorie/decizii/dec-2026-09-01-preturi-vechi.md',
    'memorie/conversatii/2026/11/2026-11-10-liviu-preturi.md',
  ]);
  assert.strictEqual(rezultate[1].data, '2026-10-02');
  assert.strictEqual(rezultate[1].randuri[0].rand, 1);
  assert.deepStrictEqual(cauta(d, 'Ce am hotărât despre vacanța de vară?').rezultate, []);
});

test('cauta: decizia înlocuită sau retrasă iese după cele valabile, cu starea ei (semnul v2 și cel din v1)', () => {
  const d = loc({
    'memorie/decizii/dec-2026-11-05-preturi-noi.md': '---\ninlocuita_de: dec-2026-11-09-preturi.md\n---\n# Prețurile, prețurile, prețurile\n',
    'memorie/decizii/dec-2026-11-01-preturi-v1.md': '---\nlifecycle: superseded\nsuperseded_by: dec-2026-11-09-preturi\n---\n# Prețurile\n',
    'memorie/decizii/dec-2026-10-20-preturi-retrase.md': '---\nlifecycle: retracted\nretracted_at: 2026-10-25\n---\n# Prețurile\n',
    'memorie/decizii/dec-2026-10-01-preturi-vechi.md': '---\nlifecycle: active\n---\n# Prețurile rămân\n',
    'memorie/decizii/dec-2026-11-09-preturi.md': '# Prețurile cresc cu 5%\n',
    'memorie/lectii/les-2026-10-03-preturi.md': '# Prețurile se verifică în tabel\n',
  });
  const { rezultate } = cauta(d, 'prețurile');
  assert.deepStrictEqual(rezultate.map((r) => [r.zona, path.basename(r.fisier, '.md'), r.stare]), [
    ['decizie', 'dec-2026-11-09-preturi', null],
    ['decizie', 'dec-2026-10-01-preturi-vechi', null],
    ['decizie', 'dec-2026-11-05-preturi-noi', { fel: 'inlocuita', de: 'dec-2026-11-09-preturi.md' }],
    ['decizie', 'dec-2026-11-01-preturi-v1', { fel: 'inlocuita', de: 'dec-2026-11-09-preturi' }],
    ['decizie', 'dec-2026-10-20-preturi-retrase', { fel: 'retrasa', de: null }],
    ['lectie', 'les-2026-10-03-preturi', null],
  ]);
  const iesire = execFileSync('node', [path.join(RADACINA, 'cauta.js'), 'prețurile', '--loc', d]).toString();
  assert.match(iesire, /\[decizie, înlocuită de dec-2026-11-09-preturi\.md\] memorie\/decizii\/dec-2026-11-05-preturi-noi\.md \(2026-11-05\)/);
  assert.match(iesire, /\[decizie, retrasă\] memorie\/decizii\/dec-2026-10-20-preturi-retrase\.md/);
  const scurt = execFileSync('node', [path.join(RADACINA, 'cauta.js'), 'prețurile', '--loc', d, '--max', '3']).toString();
  assert.match(scurt, /Au mai rămas: decizie 2, lectie 1\. Le vezi cu --zona <zona>\./);
  assert.doesNotMatch(execFileSync('node', [path.join(RADACINA, 'cauta.js'), 'prețurile', '--loc', d, '--zona', 'lectie']).toString(), /decizie/);
});

test('cauta: o zonă mare nu le acoperă pe celelalte; ce nu încape se numără', () => {
  const multe = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`memorie/decizii/dec-2026-10-${String(i % 28 + 1).padStart(2, '0')}-blat-${i}.md`, 'Blaturile.\n']));
  const d = loc({ ...multe, 'roluri/airtable/caiet.md': '- Blaturile se comandă luni.\n', 'memorie/jurnal/2026-11-01-blat.md': 'Blaturile au venit.\n' });
  const r = cauta(d, 'blaturile');
  assert.deepStrictEqual(r.rezultate.map((x) => x.zona).filter((z) => z !== 'decizie'), ['caiet', 'jurnal']);
  assert.strictEqual(r.rezultate.length, 30);
  assert.deepStrictEqual(r.ramase, { decizie: 12 });
  assert.strictEqual(cauta(d, 'blaturile', { max: 6 }).rezultate.filter((x) => x.zona === 'decizie').length, 4);
});

// Din v1 (`tests/search.test.js`: „fără diacritice, cu prefix…”, „…fragmentele pe titluri”, „ciclul de viață…” pentru parțiale).
test('cauta: cuvintele se numără pe toată nota, de la început de cuvânt; nota cu toate cuvintele iese înaintea celor parțiale', () => {
  const lung = `${'umplutură '.repeat(40)}prețul nou e 120 de lei pe metru, de la furnizorul din Cluj.`;
  const d = loc({
    'memorie/decizii/dec-2026-10-02-furnizorul-de-blaturi.md': `# Furnizorul de blaturi\n\nDin ianuarie schimbăm.\n\n${lung}\n`,
    'memorie/decizii/dec-2026-11-01-furnizor-vechi.md': '# Furnizorul vechi\n\nRămâne pentru mobilier.\n',
    'memorie/decizii/dec-2026-11-05-control.md': '# Controlul calității\n\nAutocontrol la fiecare lot.\n',
    'proiecte/comenzi/lucrari/blaturi.md': '# Lucrarea blaturilor\n\nFurnizorul livrează în ianuarie, la prețul vechi.\n',
    'proiecte/comenzi/sarcini/s-20261111-abcdefgh.md': 'furnizor ianuarie preț\n',
  });
  const r = cauta(d, 'furnizor ianuarie preț').rezultate;
  assert.deepStrictEqual(r.map((x) => [x.zona, path.basename(x.fisier, '.md'), x.cuvinte]), [
    ['decizie', 'dec-2026-10-02-furnizorul-de-blaturi', 3], ['proiect', 'blaturi', 3],
  ], 'titlul are un cuvânt, rândurile pe celelalte; decizia cu un singur cuvânt din trei nu intră; sarcinile nu se caută aici');
  assert.match(r[0].randuri.map((x) => x.text).join('\n'), /^…[\s\S]*prețul nou e 120 de lei/, 'fragmentul arătat conține potrivirea');
  assert.deepStrictEqual(cauta(d, 'rol').rezultate, [], '„rol” nu găsește „control”');
  const doua = cauta(d, 'furnizor mobilier').rezultate.map((x) => [path.basename(x.fisier, '.md'), x.cuvinte, x.din]);
  assert.deepStrictEqual(doua, [['dec-2026-11-01-furnizor-vechi', 2, 2], ['dec-2026-10-02-furnizorul-de-blaturi', 1, 2], ['blaturi', 1, 2]], 'completul înaintea parțialului, deși e mai vechi în listă');
  assert.match(execFileSync('node', [path.join(RADACINA, 'cauta.js'), 'furnizor mobilier', '--loc', d]).toString(), /furnizorul-de-blaturi\.md \(2026-10-02\) \(1 din 2 cuvinte\)/);
});

test('sertare: fișa și caietul întreg al rolului, cu standardul proiectului; rolul personal, din locul personal', () => {
  const radacina = fs.mkdtempSync(path.join(os.tmpdir(), 'fos-sertare-'));
  const scrie = (rel, text) => { fs.mkdirSync(path.dirname(path.join(radacina, rel)), { recursive: true }); fs.writeFileSync(path.join(radacina, rel), text); };
  scrie('firme/yobi/roluri/airtable/fisa.md', '---\nid: airtable\npersonaj: "Miles O\'Brien"\nfunctie: "Specialist Airtable"\n---\nMandatul.\n');
  scrie('firme/yobi/roluri/airtable/caiet.md', '- Spune întâi câte rânduri are lista.\n');
  scrie('firme/yobi/roluri/airtable/caiet/v1/repere.md', '- Baza Comenzi.\n');
  scrie('firme/yobi/proiecte/comenzi/standard.md', 'Data promisă stă pe Linii_comenzi.\n');
  scrie('personal/roluri/personal-asistent/fisa.md', '---\nid: personal-asistent\npersonaj: "Janice Rand"\n---\nFișa lui Janice.\n');
  const firma = path.join(radacina, 'firme', 'yobi');
  const personal = path.join(radacina, 'personal');
  const r = sertare(firma, "o'brien", { proiect: 'comenzi', personal });
  assert.strictEqual(r.rol, 'airtable');
  assert.match(r.text, /^# Miles O'Brien, Specialist Airtable: fișa, caietul și standardul proiectului\n\n## Fișa: `roluri\/airtable\/fisa\.md`\n[\s\S]*## Caietul: `roluri\/airtable\/caiet\.md`\n\n- Spune întâi câte rânduri are lista\.\n\n## Caietul: `roluri\/airtable\/caiet\/v1\/repere\.md`\n\n- Baza Comenzi\.\n\n## Standardul proiectului: `proiecte\/comenzi\/standard\.md`\n\nData promisă stă pe Linii_comenzi\.\n$/);
  const j = sertare(firma, 'Janice', { personal });
  assert.match(j.text, /Caietul e gol: ce înveți despre meserie scrii în `.*\/personal\/roluri\/personal-asistent\/caiet\.md`\./);
  assert.strictEqual(sertare(firma, 'nimeni', { personal }), null);
  assert.match(execFileSync('node', [path.join(RADACINA, 'rol.js'), 'airtable', '--loc', firma]).toString(), /^# Miles O'Brien, Specialist Airtable: fișa, caietul\n/);
});

test('preferinte: câte un rând pe preferința valabilă a omului, plafonat; cele retrase nu intră', () => {
  const p = loc({
    'loc.yaml': 'fel: personal\n',
    'cunoastere/profil/preferinte/pref-2026-10-10-sume.md': '---\ntitle: "Sumele din rapoarte: implicit fără TVA"\nlifecycle: active\n---\n# Sumele\n',
    'cunoastere/profil/preferinte/pref-2026-11-11-pasi.md': '# Pașii, câte unul, numerotați\n\nDetaliul.\n',
    'cunoastere/profil/preferinte/pref-2026-10-03-veche.md': '---\ntitle: "Veche"\nlifecycle: retracted\n---\n',
  });
  const r = preferinte(p);
  assert.deepStrictEqual(r.randuri, ['- Pașii, câte unul, numerotați (`pref-2026-11-11-pasi.md`)', '- Sumele din rapoarte: implicit fără TVA (`pref-2026-10-10-sume.md`)']);
  assert.deepStrictEqual([preferinte(p, { max: 60 }).randuri.length, preferinte(p, { max: 60 }).ramase], [1, 1]);
  assert.deepStrictEqual(preferinte(loc({})).randuri, []);
});

const STARE = `---
consolidat: 2026-11-01
---

# Starea

## Fire active
- **Taskurile cu Mădălina** (lucrarea): aer condiționat, blaturi.
- **Închiderea lunii**: Liviu validează „Recurente”.
- Revizia lui O'Brien la început de noiembrie, apoi lunar

## Decizii în așteptare
- (niciuna)
`;

test('fireActive: cheia îngroșată sau primele cuvinte, doar sub „Fire active”', () => {
  assert.deepStrictEqual(fireActive(STARE), ['Taskurile cu Mădălina', 'Închiderea lunii', "Revizia lui O'Brien la început de"]);
});

test('verificaStare: un fir lipsă e pierdut, dacă nu e nici în jurnal; mărimea, față de limită', () => {
  const nou = '## Fire active\n- **Taskurile cu Madalina**: blaturi.\n';
  const r = verificaStare(STARE, nou);
  assert.deepStrictEqual(r.pierdute, ['Închiderea lunii', "Revizia lui O'Brien la început de"]);
  assert.strictEqual(r.inLimita, true);
  const cuJurnal = verificaStare(STARE, nou, '- **Închiderea lunii**: încheiată.\n- Revizia lui O’Brien la început de noiembrie: făcută.');
  assert.deepStrictEqual(cuJurnal.pierdute, []);
  assert.strictEqual(verificaStare(STARE, 'x'.repeat(3001)).inLimita, false);
});

test('deLaConsolidare: fișierele de memorie schimbate după data din stare, fără fișe și README', () => {
  const d = loc({ 'memorie/stare.md': STARE, 'memorie/jurnal/2026-10-20-vechi.md': 'vechi\n', 'roluri/knowledge/fisa.md': '---\nid: knowledge\n---\n' });
  git(d, 'init', '-q');
  git(d, 'add', '-A');
  execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'vechi'], { cwd: d, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-20T10:00:00', GIT_COMMITTER_DATE: '2026-10-20T10:00:00' } });
  fs.mkdirSync(path.join(d, 'memorie/conversatii/2026/11'), { recursive: true });
  fs.writeFileSync(path.join(d, 'memorie/conversatii/2026/11/2026-11-05-liviu-x.md'), 'nou\n');
  fs.writeFileSync(path.join(d, 'roluri/knowledge/caiet.md'), '- notă nouă\n');
  const r = deLaConsolidare(d);
  assert.strictEqual(r.de, '2026-11-01');
  assert.deepStrictEqual(r.fisiere, ['memorie/conversatii/2026/11/2026-11-05-liviu-x.md', 'roluri/knowledge/caiet.md']);
});

test('instaleazaConsolidarea: procedura la rol și rutina; executantul, după fel', () => {
  const firma = loc({ 'loc.yaml': 'fel: firma\n', 'roluri/knowledge/fisa.md': '---\nid: knowledge\n---\n' });
  assert.strictEqual(rolulCunoasterii(firma, 'firma'), 'knowledge');
  instaleazaConsolidarea(firma, 'knowledge');
  assert.match(fs.readFileSync(path.join(firma, 'rutine/consolidare.md'), 'utf8'), /^rol: knowledge\n[\s\S]*procedura: roluri\/knowledge\/proceduri\/consolidare\.md\nexecuta: firma\n/m);
  assert.ok(fs.existsSync(path.join(firma, 'roluri/knowledge/proceduri/consolidare.md')));
  const personal = loc({ 'loc.yaml': 'fel: personal\nadmin_agenti: liviu\n', 'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\n---\n' });
  assert.strictEqual(rolulCunoasterii(personal, 'personal'), 'personal-asistent');
  instaleazaConsolidarea(personal, 'personal-asistent');
  assert.match(fs.readFileSync(path.join(personal, 'rutine/consolidare.md'), 'utf8'), /^executa: liviu$/m);
  assert.strictEqual(rolulCunoasterii(loc({}), 'firma'), null);
});

test('S8, comanda: verifica pornește de la starea din ultimul commit și se oprește la un fir pierdut', () => {
  const d = loc({ 'memorie/stare.md': STARE });
  git(d, 'init', '-q');
  git(d, 'add', '-A');
  git(d, 'commit', '-q', '-m', 'stare');
  fs.writeFileSync(path.join(d, 'memorie/stare.md'), '---\nconsolidat: 2026-11-10\n---\n\n## Fire active\n- **Taskurile cu Mădălina**: blaturi.\n- **Închiderea lunii**: Recurente.\n');
  const cmd = (...a) => { try { return { cod: 0, out: execFileSync('node', [path.join(RADACINA, 'consolidare.js'), ...a, '--loc', d], { stdio: 'pipe' }).toString() }; } catch (e) { return { cod: e.status, out: e.stdout.toString() }; } };
  let r = cmd('verifica');
  assert.strictEqual(r.cod, 2);
  assert.deepStrictEqual(JSON.parse(r.out).pierdute, ["Revizia lui O'Brien la început de"]);
  fs.mkdirSync(path.join(d, 'memorie/jurnal'), { recursive: true });
  fs.writeFileSync(path.join(d, 'memorie/jurnal/2026-11-10-consolidare.md'), "- Revizia lui O'Brien la început de noiembrie: făcută pe 3 nov.\n");
  r = cmd('verifica');
  assert.strictEqual(r.cod, 0);
  assert.strictEqual(JSON.parse(r.out).consolidat, '2026-11-10');
  // o legătură ruptă în ce a scris consolidarea o oprește
  fs.appendFileSync(path.join(d, 'memorie/jurnal/2026-11-10-consolidare.md'), '- [lucrarea](../../proiecte/general/lucrari/nu-exista.md)\n');
  r = cmd('verifica');
  assert.strictEqual(r.cod, 2);
  assert.deepStrictEqual(JSON.parse(r.out).legaturiRupte, ['memorie/jurnal/2026-11-10-consolidare.md → ../../proiecte/general/lucrari/nu-exista.md']);
});

test('cauta: titlul din frontmatter cântărește ca numele fișierului; rol.js spune procedurile proiectului', () => {
  const d = loc({
    'cunoastere/nota-17.md': '---\ntitle: "Furnizorii de blaturi"\n---\nLista e în tabel.\n',
    'cunoastere/alta.md': 'Despre furnizorii noștri, pe scurt.\n',
    'roluri/ssm/fisa.md': '---\nid: ssm\npersonaj: "Scotty"\n---\nFișa.\n',
    'proiecte/comenzi/proceduri/receptie.md': '# Recepția\n',
  });
  const r = cauta(d, 'furnizorii blaturi');
  assert.deepStrictEqual([r.rezultate[0].fisier, r.rezultate[0].inTitlu], ['cunoastere/nota-17.md', 2]);
  assert.match(sertare(d, 'ssm', { proiect: 'comenzi' }).text, /Procedurile proiectului, de deschis când treaba le cere: `proiecte\/comenzi\/proceduri\/receptie\.md`/);
});
