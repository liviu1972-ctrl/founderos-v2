'use strict';
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { radacina, termeni, cauta, sertare, preferinte,fireActive, verificaStare, deLaConsolidare, instaleazaConsolidarea, rolulCunoasterii } = require('../nucleu/memorie');

const RADACINA = path.join(__dirname, '..');

function loc(fisiere) {
  const dir = temp('fos-memorie-');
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
  const d = loc({ ...multe, 'roluri/airtable/caiet.md': '- Blaturile se comandă luni.\n', 'memorie/sesiuni/2026-11-01-blat.md': 'Blaturile au venit.\n' });
  const r = cauta(d, 'blaturile');
  assert.deepStrictEqual(r.rezultate.map((x) => x.zona).filter((z) => z !== 'decizie'), ['caiet', 'sesiune']);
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
    'crestere/proiecte/comenzi/livrabile/blaturi.md': '# Livrabilul blaturilor\n\nFurnizorul livrează în ianuarie, la prețul vechi.\n',
    'taskuri/2026/t-20261111-abcdefgh.md': 'furnizor ianuarie preț\n',
    'operational/cazuri/2026/aprovizionare-20261111-abcdefgh.md': 'furnizor ianuarie preț\n',
  });
  const r = cauta(d, 'furnizor ianuarie preț').rezultate;
  assert.deepStrictEqual(r.map((x) => [x.zona, path.basename(x.fisier, '.md'), x.cuvinte]), [
    ['decizie', 'dec-2026-10-02-furnizorul-de-blaturi', 3], ['model', 'blaturi', 3],
  ], 'titlul are un cuvânt, rândurile pe celelalte; decizia cu un singur cuvânt din trei nu intră; taskurile și cazurile nu se caută aici');
  assert.match(r[0].randuri.map((x) => x.text).join('\n'), /^…[\s\S]*prețul nou e 120 de lei/, 'fragmentul arătat conține potrivirea');
  assert.deepStrictEqual(cauta(d, 'rol').rezultate, [], '„rol” nu găsește „control”');
  const doua = cauta(d, 'furnizor mobilier').rezultate.map((x) => [path.basename(x.fisier, '.md'), x.cuvinte, x.din]);
  assert.deepStrictEqual(doua, [['dec-2026-11-01-furnizor-vechi', 2, 2], ['dec-2026-10-02-furnizorul-de-blaturi', 1, 2], ['blaturi', 1, 2]], 'completul înaintea parțialului, deși e mai vechi în listă');
  assert.match(execFileSync('node', [path.join(RADACINA, 'cauta.js'), 'furnizor mobilier', '--loc', d]).toString(), /furnizorul-de-blaturi\.md \(2026-10-02\) \(1 din 2 cuvinte\)/);
});

test('cauta: zonele metodologiei, în ordine: regulă, decizie, lecție, caiet, standard, model, Jurnalul Operațional, cunoaștere, stare, sesiune, conversație', () => {
  const d = loc({
    'reguli.md': '- Garanția e de doi ani.\n',
    'memorie/decizii/dec-2026-10-02-garantie.md': 'Garanția crește la doi ani.\n',
    'memorie/lectii/les-2026-10-03-garantie.md': 'Garanția se verifică în contract.\n',
    'roluri/vanzari/caiet.md': '- Garanția se spune în ofertă.\n',
    'operational/procese/ofertare/standard.md': 'Garanția apare pe prima pagină a ofertei.\n',
    'crestere/proiecte/crm/standard.md': 'Garanția are câmpul ei în CRM.\n',
    'operational/macroprocese/flux-de-valoare.md': '---\nid: flux-de-valoare\n---\nGaranția ține de relația cu clientul.\n',
    'operational/procese/ofertare/proces.md': '---\nid: ofertare\nrezultat: "oferta, cu garanția ei"\n---\n',
    'operational/procese/ofertare/activitati/redactare.md': '---\nid: redactare\n---\n## Pași\n- Scrie garanția\n',
    'crestere/strategii/digitalizare.md': '---\nid: digitalizare\n---\nGaranția, urmărită în sistem.\n',
    'crestere/proiecte/crm/proiect.md': '---\nid: crm\n---\n## Obiectiv\nGaranția fiecărei comenzi, la vedere.\n',
    'crestere/proiecte/crm/livrabile/campuri.md': '---\nid: campuri\n---\nCâmpul de garanție.\n',
    'crestere/proiecte/crm/livrabile/campuri/analiza.md': 'Materialul livrabilului: garanția pe produse.\n',
    'jurnal-operational/2026/2026-11-12-garantie-lipsa.md': '---\ntip: observatie\n---\nGaranția lipsește din trei oferte.\n',
    'cunoastere/garantii.md': 'Garanția legală e de doi ani.\n',
    'memorie/stare.md': '## Fire active\n- **Garanția**: de trecut în oferte.\n',
    'memorie/sesiuni/2026-11-10-garantie.md': 'Am stabilit garanția.\n',
    'memorie/conversatii/2026/11/2026-11-10-liviu-garantie.md': 'Om: ce garanție dăm?\n',
    // execuția nu intră în căutare
    'taskuri/2026/t-20261112-abcd2345.md': 'Garanția, de scris.\n',
    'operational/cazuri/2026/ofertare-20261112-ab12cd34.md': 'Garanția clientului X.\n',
    'operational/cazuri/2026/ofertare-20261112-ab12cd34/material.md': 'Garanția, materialul cazului.\n',
    'memorie/rulari/2026-11.md': 'garanția\n',
  });
  const r = cauta(d, 'garanția', { max: 100, peZona: 100 }).rezultate;
  const zone = r.map((x) => x.zona);
  assert.deepStrictEqual([...new Set(zone)], ['regula', 'decizie', 'lectie', 'caiet', 'standard', 'model', 'jurnal', 'cunoastere', 'stare', 'sesiune', 'conversatie']);
  assert.deepStrictEqual(r.filter((x) => x.zona === 'standard').map((x) => x.fisier), ['operational/procese/ofertare/standard.md', 'crestere/proiecte/crm/standard.md']);
  assert.deepStrictEqual(r.filter((x) => x.zona === 'model').map((x) => x.fisier).sort(), [
    'crestere/proiecte/crm/livrabile/campuri.md', 'crestere/proiecte/crm/livrabile/campuri/analiza.md', 'crestere/proiecte/crm/proiect.md',
    'operational/procese/ofertare/activitati/redactare.md', 'operational/procese/ofertare/proces.md',
  ], 'modelul: procesele cu activitățile, proiectele cu livrabilele și materialele lor; standardele au zona lor, iar macroprocesele și strategiile nu se caută');
  assert.deepStrictEqual(r.filter((x) => x.zona === 'jurnal').map((x) => x.fisier), ['jurnal-operational/2026/2026-11-12-garantie-lipsa.md']);
  assert.ok(!r.some((x) => /^(taskuri|operational\/cazuri|memorie\/rulari)\//.test(x.fisier)), 'taskurile, cazurile și rulările nu se caută');
  const iesire = execFileSync('node', [path.join(RADACINA, 'cauta.js'), 'garanția', '--loc', d, '--zona', 'jurnal']).toString();
  assert.match(iesire, /^\[jurnal\] jurnal-operational\/2026\/2026-11-12-garantie-lipsa\.md \(2026-11-12\)\n/);
  assert.match(execFileSync('node', [path.join(RADACINA, 'cauta.js'), 'vacanța', '--loc', d]).toString(), /Căutat în regulament, decizii, lecții, caiete, standarde, model, Jurnalul Operațional, cunoaștere, stare, notele sesiunilor și conversații\./);
});

test('sertare: fișa și caietul întreg al rolului, cu standardul proiectului; rolul personal, din locul personal', () => {
  const radacina = temp('fos-sertare-');
  const scrie = (rel, text) => { fs.mkdirSync(path.dirname(path.join(radacina, rel)), { recursive: true }); fs.writeFileSync(path.join(radacina, rel), text); };
  scrie('organizatii/yobi/roluri/airtable/fisa.md', '---\nid: airtable\npersonaj: "Miles O\'Brien"\nfunctie: "Specialist Airtable"\n---\nMandatul.\n');
  scrie('organizatii/yobi/roluri/airtable/caiet.md', '- Spune întâi câte rânduri are lista.\n');
  scrie('organizatii/yobi/roluri/airtable/caiet/v1/repere.md', '- Baza Comenzi.\n');
  scrie('organizatii/yobi/crestere/proiecte/comenzi/standard.md', 'Data promisă stă pe Linii_comenzi.\n');
  scrie('personal/roluri/personal-asistent/fisa.md', '---\nid: personal-asistent\npersonaj: "Janice Rand"\n---\nFișa lui Janice.\n');
  const org = path.join(radacina, 'organizatii', 'yobi');
  const personal = path.join(radacina, 'personal');
  const r = sertare(org, "o'brien", { proiect: 'comenzi', personal });
  assert.strictEqual(r.rol, 'airtable');
  assert.match(r.text, /^# Miles O'Brien, Specialist Airtable: fișa, caietul și standardul proiectului\n\n## Fișa: `roluri\/airtable\/fisa\.md`\n[\s\S]*## Caietul: `roluri\/airtable\/caiet\.md`\n\n- Spune întâi câte rânduri are lista\.\n\n## Caietul: `roluri\/airtable\/caiet\/v1\/repere\.md`\n\n- Baza Comenzi\.\n\n## Standardul proiectului: `crestere\/proiecte\/comenzi\/standard\.md`\n\nData promisă stă pe Linii_comenzi\.\n$/);
  assert.match(sertare(org, 'airtable', { proiect: 'altul', personal }).text, /Proiectul „altul” nu are încă `standard\.md`\./);
  const j = sertare(org, 'Janice', { personal });
  assert.match(j.text, /Caietul e gol: ce înveți despre meserie scrii în `.*\/personal\/roluri\/personal-asistent\/caiet\.md`\./);
  assert.strictEqual(sertare(org, 'nimeni', { personal }), null);
  assert.match(execFileSync('node', [path.join(RADACINA, 'rol.js'), 'airtable', '--loc', org]).toString(), /^# Miles O'Brien, Specialist Airtable: fișa, caietul\n/);
});

test('sertare cu --proces: standardul procesului și activitățile de care răspunde rolul, cu felul de lucru', () => {
  const d = loc({
    'roluri/vanzari/fisa.md': '---\nid: vanzari\npersonaj: "Quark"\nfunctie: "Vânzări"\n---\nMandatul.\n',
    'roluri/vanzari/caiet.md': '- Prețul se spune fără TVA.\n',
    'roluri/logistica/fisa.md': '---\nid: logistica\npersonaj: "Rom"\n---\n',
    'operational/procese/ofertare/proces.md': '---\nid: ofertare\ntitlu: "Ofertare"\nmacroproces: flux-de-valoare\nstare: activ\nrezultat: "oferta trimisă clientului"\ndeclansator:\n  fel: om\nactivitati: [calcul-pret, redactare, trimitere]\n---\n',
    'operational/procese/ofertare/standard.md': 'Oferta e valabilă 30 de zile.\n',
    'operational/procese/ofertare/activitati/calcul-pret.md': '---\nid: calcul-pret\ntitlu: "Calculul prețului"\nrol: vanzari\nfel_de_lucru: asistat\n---\n\n## Pași\n\n- Ia cererea\n\n## Procedura\n\nPe larg, doar în fișierul activității.\n',
    'operational/procese/ofertare/activitati/redactare.md': '---\nid: redactare\ntitlu: "Redactarea ofertei"\nrol: vanzari\nfel_de_lucru: autonom\nunelte_permise: [citeste-drive]\n---\n',
    'operational/procese/ofertare/activitati/trimitere.md': '---\nid: trimitere\ntitlu: "Trimiterea ofertei"\nrol: logistica\nfel_de_lucru: manual\n---\n',
    'operational/procese/livrare/proces.md': '---\nid: livrare\ntitlu: "Livrare"\nstare: activ\ndeclansator:\n  fel: om\nactivitati: []\n---\n',
  });
  const r = sertare(d, 'Quark', { proces: 'ofertare' });
  assert.match(r.text, /^# Quark, Vânzări: fișa, caietul și standardul procesului\n\nActivitățile tale din procesul „ofertare”, cu felul de lucru; procedura fiecăreia e în fișierul ei, de deschis când treaba o cere:\n- Calculul prețului \(asistat\): `operational\/procese\/ofertare\/activitati\/calcul-pret\.md`\n- Redactarea ofertei \(autonom\): `operational\/procese\/ofertare\/activitati\/redactare\.md`\n\n## Fișa: /);
  assert.match(r.text, /\n## Caietul: `roluri\/vanzari\/caiet\.md`\n\n- Prețul se spune fără TVA\.\n\n## Standardul procesului: `operational\/procese\/ofertare\/standard\.md`\n\nOferta e valabilă 30 de zile\.\n$/);
  assert.doesNotMatch(r.text, /Trimiterea ofertei|Pe larg, doar în fișierul activității/, 'activitățile altui rol nu apar, iar procedurile nu se încarcă întregi');
  assert.match(sertare(d, 'logistica', { proces: 'ofertare' }).text, /- Trimiterea ofertei \(manual\): `operational\/procese\/ofertare\/activitati\/trimitere\.md`/);
  const fara = sertare(d, 'vanzari', { proces: 'livrare' }).text;
  assert.match(fara, /Procesul „livrare” nu are încă `standard\.md`\.\n\nRolul nu răspunde de nicio activitate a procesului „livrare”\./);
  assert.match(sertare(d, 'vanzari', { proces: 'nu-exista' }).text, /Procesul „nu-exista” nu e definit în `operational\/procese\/`\./);
  // comanda: --proces sau --proiect, nu amândouă
  const rol = (...a) => execFileSync('node', [path.join(RADACINA, 'rol.js'), ...a, '--loc', d], { stdio: 'pipe' }).toString();
  assert.match(rol('vanzari', '--proces', 'ofertare'), /^# Quark, Vânzări: fișa, caietul și standardul procesului\n\nActivitățile tale din procesul „ofertare”/);
  assert.throws(() => rol('vanzari', '--proces', 'ofertare', '--proiect', 'crm'), /un proces sau de un proiect, nu de amândouă/);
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
- **Taskurile cu Mădălina** (livrabilul): aer condiționat, blaturi.
- **Închiderea lunii**: Liviu validează „Recurente”.
- Revizia lui O'Brien la început de noiembrie, apoi lunar

## Decizii în așteptare
- (niciuna)
`;

test('fireActive: cheia îngroșată sau primele cuvinte, doar sub „Fire active”', () => {
  assert.deepStrictEqual(fireActive(STARE), ['Taskurile cu Mădălina', 'Închiderea lunii', "Revizia lui O'Brien la început de"]);
});

test('verificaStare: un fir lipsă e pierdut, dacă nu e nici în nota consolidării; mărimea, față de limită', () => {
  const nou = '## Fire active\n- **Taskurile cu Madalina**: blaturi.\n';
  const r = verificaStare(STARE, nou);
  assert.deepStrictEqual(r.pierdute, ['Închiderea lunii', "Revizia lui O'Brien la început de"]);
  assert.strictEqual(r.inLimita, true);
  const cuNota = verificaStare(STARE, nou, '- **Închiderea lunii**: încheiată.\n- Revizia lui O’Brien la început de noiembrie: făcută.');
  assert.deepStrictEqual(cuNota.pierdute, []);
  assert.strictEqual(verificaStare(STARE, 'x'.repeat(3001)).inLimita, false);
});

test('deLaConsolidare: fișierele de memorie schimbate după data din stare, fără fișe și README', () => {
  const d = loc({ 'memorie/stare.md': STARE, 'memorie/sesiuni/2026-10-20-vechi.md': 'vechi\n', 'roluri/knowledge/fisa.md': '---\nid: knowledge\n---\n' });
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

test('deLaConsolidare, pe structura metodologiei: notele sesiunilor, observațiile, standardele și modelul; nu taskurile, cazurile și pagina metodologiei', () => {
  const d = loc({ 'memorie/stare.md': STARE, 'cunoastere/metodologie.md': '# veche\n', 'operational/procese/ofertare/proces.md': '---\nid: ofertare\n---\n' });
  git(d, 'init', '-q');
  git(d, 'add', '-A');
  execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'vechi'], { cwd: d, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-20T10:00:00', GIT_COMMITTER_DATE: '2026-10-20T10:00:00' } });
  const scrie = (rel, text) => { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), text); };
  scrie('memorie/sesiuni/2026-11-06-oferta.md', 'nota sesiunii\n');
  scrie('memorie/sesiuni/2026-10-25-veche.md', 'dinaintea consolidării\n');
  scrie('jurnal-operational/2026/2026-11-07-pret-lipsa.md', 'observație\n');
  scrie('operational/procese/ofertare/standard.md', 'standard nou\n');
  // un nume cu diacritice, găsit doar prin Git (fără core.quotepath venea escapat în octal și se pierdea)
  scrie('operational/procese/ofertare/activitati/calcul-preț.md', 'activitate nouă\n');
  scrie('crestere/proiecte/crm/livrabile/campuri.md', 'livrabil nou\n');
  scrie('cunoastere/metodologie.md', '# adusă la zi de program\n');
  scrie('taskuri/2026/t-20261107-abcd2345.md', 'task\n');
  scrie('operational/cazuri/2026/ofertare-20261107-ab12cd34.md', 'caz\n');
  assert.deepStrictEqual(deLaConsolidare(d).fisiere, [
    'crestere/proiecte/crm/livrabile/campuri.md', 'jurnal-operational/2026/2026-11-07-pret-lipsa.md', 'memorie/sesiuni/2026-11-06-oferta.md', 'operational/procese/ofertare/activitati/calcul-preț.md', 'operational/procese/ofertare/standard.md',
  ]);
});

test('instaleazaConsolidarea: procesul de consolidare, cu activitatea lui autonomă; rolul și gazda, completate după fel', () => {
  const { frontmatter } = require('../nucleu/yaml');
  const org = loc({ 'loc.yaml': 'fel: organizatie\nadmin_agenti: liviu\n', 'roluri/knowledge/fisa.md': '---\nid: knowledge\n---\n' });
  assert.strictEqual(rolulCunoasterii(org, 'organizatie'), 'knowledge');
  assert.deepStrictEqual(instaleazaConsolidarea(org, 'knowledge'), { proces: 'operational/procese/consolidare/proces.md', activitate: 'operational/procese/consolidare/activitati/consolidare.md' });
  const proces = frontmatter(fs.readFileSync(path.join(org, 'operational/procese/consolidare/proces.md'), 'utf8')).date;
  assert.deepStrictEqual(proces, { id: 'consolidare', titlu: 'Consolidarea memoriei', macroproces: 'administrativ-legal', stare: 'activ', rezultat: proces.rezultat,
    declansator: { fel: 'timp', cadenta: 'saptamanal', fereastra: 'noaptea' }, gazda: 'organizatie', activitati: ['consolidare'] });
  const act = frontmatter(fs.readFileSync(path.join(org, 'operational/procese/consolidare/activitati/consolidare.md'), 'utf8'));
  assert.deepStrictEqual([act.date.id, act.date.rol, act.date.fel_de_lucru, act.date.unelte_permise, act.date.citeste_din_afara], ['consolidare', 'knowledge', 'autonom', ['citire-fisiere', 'scriere-fisiere'], false]);
  assert.match(act.corp, /## Pași\n\n1\. [^\n]+\n(\d\. [^\n]+\n){8}\n## Procedura\n/, 'nouă pași, apoi procedura');
  assert.match(act.corp, /consolidare\.js" ce-e-nou[\s\S]*`memorie\/sesiuni\/<data de azi>-consolidare\.md`[\s\S]*consolidare\.js" verifica/);
  assert.doesNotMatch(`${JSON.stringify(proces)}${act.corp}`, /\{\{|memorie\/jurnal|rutin/i);
  for (const f of ['rutine', 'roluri/knowledge/proceduri']) assert.ok(!fs.existsSync(path.join(org, f)), `nu mai are ce căuta: ${f}`);

  const personal = loc({ 'loc.yaml': 'fel: personal\nadmin_agenti: liviu\n', 'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\n---\n' });
  assert.strictEqual(rolulCunoasterii(personal, 'personal'), 'personal-asistent');
  instaleazaConsolidarea(personal, 'personal-asistent');
  assert.match(fs.readFileSync(path.join(personal, 'operational/procese/consolidare/proces.md'), 'utf8'), /^gazda: liviu$/m, 'pentru un rol personal, gazda e omul lui');
  assert.match(fs.readFileSync(path.join(personal, 'operational/procese/consolidare/activitati/consolidare.md'), 'utf8'), /^rol: personal-asistent$/m);
  assert.strictEqual(rolulCunoasterii(loc({}), 'organizatie'), null);
  assert.throws(() => instaleazaConsolidarea(org, 'nu-exista'), /nu are fișă/);
});

test('procesul de consolidare instalat e citit de model: declanșator pe timp, o activitate autonomă a rolului', () => {
  const model = require('../nucleu/model');
  const org = loc({ 'loc.yaml': 'fel: organizatie\nadmin_agenti: liviu\n', 'roluri/knowledge/fisa.md': '---\nid: knowledge\ntitular: liviu\n---\n',
    'operational/macroprocese/administrativ-legal.md': '---\nid: administrativ-legal\ntitlu: "Administrativ–Legal"\n---\n' });
  execFileSync('node', [path.join(RADACINA, 'consolidare.js'), 'instaleaza', '--rol', 'knowledge', '--loc', org], { stdio: 'pipe' });
  const p = model.proces(org, 'consolidare');
  assert.deepStrictEqual([p.macroproces, p.stare, p.declansator.fel, p.declansator.cadenta, p.declansator.fereastra, p.gazda, p.activitati], ['administrativ-legal', 'activ', 'timp', 'saptamanal', 'noaptea', 'organizatie', ['consolidare']]);
  const [a] = model.activitati(org, 'consolidare');
  assert.deepStrictEqual([a.id, a.rol, a.felDeLucru, a.unelte, a.citesteDinAfara, a.pasi.length], ['consolidare', 'knowledge', 'autonom', ['citire-fisiere', 'scriere-fisiere'], false, 9]);
  assert.match(a.procedura, /Taskul se încheie doar când verificarea e curată\./);
  assert.deepStrictEqual(model.verifica(org), [], 'modelul nu are nimic de reproșat procesului instalat');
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
  fs.mkdirSync(path.join(d, 'memorie/sesiuni'), { recursive: true });
  fs.writeFileSync(path.join(d, 'memorie/sesiuni/2026-11-10-consolidare.md'), "- Revizia lui O'Brien la început de noiembrie: făcută pe 3 nov.\n");
  r = cmd('verifica');
  assert.strictEqual(r.cod, 0);
  assert.strictEqual(JSON.parse(r.out).consolidat, '2026-11-10');
  // o legătură ruptă în ce a scris consolidarea o oprește
  fs.appendFileSync(path.join(d, 'memorie/sesiuni/2026-11-10-consolidare.md'), '- [livrabilul](../../crestere/proiecte/crm/livrabile/nu-exista.md)\n');
  r = cmd('verifica');
  assert.strictEqual(r.cod, 2);
  assert.deepStrictEqual(JSON.parse(r.out).legaturiRupte, ['memorie/sesiuni/2026-11-10-consolidare.md → ../../crestere/proiecte/crm/livrabile/nu-exista.md']);
});

// Lista procedurilor și a instruirilor unui proiect, pe care o spunea `rol.js --proiect`, a plecat odată cu ierarhia
// veche: locul ei l-a luat lista activităților rolului, la `--proces` (testul de mai sus). Rămâne trimiterea rolului
// la îndrumările lui de întreținere.
test('cauta: titlul din frontmatter cântărește ca numele fișierului; sertarele trimit rolul la îndrumările lui (`indrumari/`)', () => {
  const d = loc({
    'cunoastere/nota-17.md': '---\ntitle: "Furnizorii de blaturi"\n---\nLista e în tabel.\n',
    'cunoastere/alta.md': 'Despre furnizorii noștri, pe scurt.\n',
    'roluri/ssm/fisa.md': '---\nid: ssm\npersonaj: "Scotty"\nonboarding: de-facut\n---\nFișa.\n',
    'roluri/psi/fisa.md': '---\nid: psi\npersonaj: "Tuvok"\nschimbari: de-citit\n---\nFișa.\n',
  });
  const r = cauta(d, 'furnizorii blaturi');
  assert.deepStrictEqual([r.rezultate[0].fisier, r.rezultate[0].inTitlu], ['cunoastere/nota-17.md', 2]);
  assert.match(sertare(d, 'ssm').text, /\*\*Înainte de altă treabă:\*\* onboardingul nu e făcut\. Începi cu `roluri\/ssm\/indrumari\/onboarding\.md`/);
  assert.match(sertare(d, 'psi').text, /Citești intrările noi din `roluri\/psi\/biblioteca\/schimbari\.md` și faci pașii din `roluri\/psi\/indrumari\/biblioteca\.md`/);
});
