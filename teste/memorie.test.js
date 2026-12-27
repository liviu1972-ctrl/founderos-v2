'use strict';
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { radacina, termeni, cauta, sertare, preferinte,fireActive, verificaStare, deLaConsolidare } = require('../nucleu/memorie');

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
  assert.match(execFileSync('node', [path.join(RADACINA, 'cauta.js'), 'vacanța', '--loc', d]).toString(), /Căutat în regulament, decizii, lecții, caiete, standarde, model, Jurnalul Operațional, cunoașterea locului, ce știu rolurile, cuprinsurile bibliotecilor, stare, notele sesiunilor și conversații\./);
});

// O notă în forma din D §4, cu coadă (pe de rost, teme) sau fără (notele zilei).
const nota = (zi, text, coada = '') => `- ${zi} · discuția · spus de om: ${text}${coada ? ` \`${coada}\`` : ''}`;

test('sertare (D §6 „Dimineața”): fișa, pe de rost fără cozi, cuprinsul temelor, ultimele note ale zilei, biblioteca și semnele; temele și istoricul nu se încarcă', () => {
  const radacina = temp('fos-sertare-');
  const scrie = (rel, text) => { fs.mkdirSync(path.dirname(path.join(radacina, rel)), { recursive: true }); fs.writeFileSync(path.join(radacina, rel), text); };
  const r_ = 'organizatii/yobi/roluri/airtable';
  scrie(`${r_}/fisa.md`, '---\nid: airtable\npersonaj: "Miles O\'Brien"\nfunctie: "Specialist Airtable"\n---\nMandatul.\n');
  scrie(`${r_}/caiet/pe-de-rost.md`, `# Pe de rost\n\nPuținele note.\n\n${nota('2026-11-02', 'Spune întâi câte rânduri are lista.', 'n-ab12 ×3 2026-11-20')}\n`);
  scrie(`${r_}/caiet/comenzi.md`, `# Tema „comenzi”\n\n${nota('2026-11-03', 'Baza Comenzi are tabelul Linii_comenzi.', 'n-cd34 ×1 2026-11-03')}\n`);
  scrie(`${r_}/caiet/istoric/2026.md`, `# Istoricul caietului, 2026\n\n${nota('2026-10-01', 'O notă veche, ieșită din caiet.', 'n-ef56 ×1 2026-10-01')}\n`);
  scrie(`${r_}/caiet.md`, `# Caietul\n\nNotele zilei.\n\n${Array.from({ length: 25 }, (_, i) => nota('2026-11-24', `Rândul ${i + 1} al zilei.`)).join('\n')}\n`);
  scrie(`${r_}/biblioteca/cuprins.md`, '# Biblioteca: cuprinsul\n\nBiblioteca nu are încă nicio carte.\n');
  scrie(`${r_}/biblioteca/semne.md`, '# Semnele locului\n\n## Semnele\n\n_Niciun semn încă._\n');
  scrie('organizatii/yobi/crestere/proiecte/comenzi/standard.md', 'Data promisă stă pe Linii_comenzi.\n');
  scrie('personal/roluri/personal-asistent/fisa.md', '---\nid: personal-asistent\npersonaj: "Janice Rand"\n---\nFișa lui Janice.\n');
  const org = path.join(radacina, 'organizatii', 'yobi');
  const personal = path.join(radacina, 'personal');
  const r = sertare(org, "o'brien", { proiect: 'comenzi', personal });
  assert.strictEqual(r.rol, 'airtable');
  assert.match(r.text, /^# Miles O'Brien, Specialist Airtable: fișa, caietul și standardul proiectului\n\nO temă a caietului o deschizi din cuprins \(`roluri\/airtable\/caiet\/<tema>\.md`\)[^\n]*`cauta\.js "<întrebarea>" --zona caiet`\. Istoricul îl cauți când ți-l cere omul\.\n\n## Fișa: `roluri\/airtable\/fisa\.md`\n/);
  assert.match(r.text, /\n## Pe de rost: `roluri\/airtable\/caiet\/pe-de-rost\.md`\n\n- 2026-11-02 · discuția · spus de om: Spune întâi câte rânduri are lista\.\n\n## Cuprinsul temelor: `roluri\/airtable\/caiet\/cuprins\.md`\n\n[^#]*- comenzi \(`caiet\/comenzi\.md`\): o notă, ultima din 2026-11-03\n/);
  assert.ok(fs.existsSync(path.join(org, 'roluri/airtable/caiet/cuprins.md')), 'cuprinsul lipsă îl face programul');
  // notele zilei: cel mult ultimele 20 de rânduri (trepte.js), cu câte au rămas în fișier
  assert.match(r.text, /\n## Notele zilei: `roluri\/airtable\/caiet\.md`\n\nUltimele 20 de rânduri; încă 5, mai vechi, sunt în fișier și le așază somnul\.\n\n- 2026-11-24 · discuția · spus de om: Rândul 6 al zilei\.\n[\s\S]*Rândul 25 al zilei\.\n\n## Biblioteca: `roluri\/airtable\/biblioteca\/cuprins\.md`\n\nBiblioteca nu are încă nicio carte\.\n\n## Standardul proiectului: `crestere\/proiecte\/comenzi\/standard\.md`\n\nData promisă stă pe Linii_comenzi\.\n$/);
  assert.doesNotMatch(r.text, /Linii_comenzi\.\n[\s\S]*n-ab12|Baza Comenzi are tabelul|O notă veche|## Semnele|Rândul 5 al zilei/, 'fără cozi; temele, istoricul și semnele goale nu se încarcă');
  assert.doesNotMatch(r.text, /12000|peste marginea/, 'marginea de 12.000 a plecat (D §12)');
  assert.match(sertare(org, 'airtable', { proiect: 'altul', personal }).text, /Proiectul „altul” nu are încă `standard\.md`\./);
  const j = sertare(org, 'Janice', { personal });
  assert.match(j.text, /Caietul e gol: ce înveți despre meserie scrii în notele zilei, `.*\/personal\/roluri\/personal-asistent\/caiet\.md`\./);
  assert.strictEqual(sertare(org, 'nimeni', { personal }), null);
  assert.match(execFileSync('node', [path.join(RADACINA, 'rol.js'), 'airtable', '--loc', org]).toString(), /^# Miles O'Brien, Specialist Airtable: fișa, caietul\n/);
});

test('sertare: semnele, „de reverificat” și rândul căutării în istoric după treaptă (D §7, §8)', () => {
  const d = loc({
    'roluri/ssm/fisa.md': '---\nid: ssm\npersonaj: "Scotty"\nmemorie: mare\n---\n',
    'roluri/ssm/biblioteca/legea.md': '---\ntitlu: "Legea"\nfel: lege\n---\n# Legea\n\n#### Articolul 7\n\nInstruirea.\n',
    'roluri/ssm/biblioteca/semne.md': '# Semnele locului\n\n## Semnele\n\n- legea#Articolul 7 · instruirea la angajare `×2 2026-11-20 · de reverificat`\n',
    'roluri/ssm/caiet/pe-de-rost.md': `# Pe de rost\n\n${nota('2026-11-02', 'Instruirea se face în prima zi.', 'n-ab12 ×1 2026-11-02 · carte: legea#Articolul 7 · de reverificat')}\n`,
    'roluri/mic/fisa.md': '---\nid: mic\npersonaj: "Mic"\nmemorie: mica\n---\n',
  });
  const t = sertare(d, 'ssm').text;
  assert.match(t, /\*\*De reverificat:\*\* cartea s-a schimbat sub acestea; recitești locul din carte înainte să te sprijini pe ele\.\n- semnul legea#Articolul 7: instruirea la angajare\n- nota din pe de rost: Instruirea se face în prima zi\./);
  assert.match(t, /\n## Semnele: `roluri\/ssm\/biblioteca\/semne\.md`\n\n# Semnele locului/);
  assert.match(t, /La un răspuns cu urmări \(o sumă, un termen, ceva ce pleacă în afară\) cauți singur și în istoric, înainte să răspunzi\./, 'treapta mare');
  assert.doesNotMatch(sertare(d, 'mic').text, /Istoricul îl cauți|cauți singur și în istoric/, 'treapta mică nu caută în istoric');
});

test('sertare în locul personal: „pe de rost” al asistentului personal nu repetă ce a încărcat pornirea (laPornire, marginea cu extrasul)', () => {
  const { laPornire } = require('../nucleu/memorie');
  const lung = (i) => `Nota ${i}: ${'verific starea conexiunii înainte să trimit și scriu scurt, fără saluturi lungi, cu pașii numerotați; '.repeat(3).slice(0, 200)}`;
  const d = loc({
    'loc.yaml': 'id: personal\nnume: Ilinca\nfel: personal\n',
    'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\npersonaj: "Mira"\n---\n',
    'cunoastere/profil/pe-scurt.md': `---\namprenta: x\n---\n${'Ilinca Marin, fondatoarea Atelierului Nord. '.repeat(18).slice(0, 790)}\n`,
    'roluri/personal-asistent/caiet/pe-de-rost.md': `# Pe de rost\n\n${Array.from({ length: 20 }, (_, i) => nota('2026-11-0' + ((i % 9) + 1), lung(i + 1), `n-a${String(i).padStart(3, '0')} ×${i === 19 ? 9 : 1} 2026-11-20`)).join('\n')}\n`,
  });
  const m = laPornire(d);
  assert.ok(m.extras.startsWith('Ilinca Marin') && !m.extras.includes('amprenta'), 'extrasul, fără antet');
  assert.ok(m.extras.length + m.note.reduce((n, t) => n + t.length + 1, 0) <= require('../nucleu/trepte').MARGINI.peDeRostLaPornire, 'împreună, în marginea din trepte.js');
  assert.ok(m.note[0].startsWith('Nota 20:'), 'cele mai întărite întâi');
  assert.ok(m.ramase > 0 && m.note.length + m.ramase === 20);
  const t = sertare(d, 'personal-asistent').text;
  assert.match(t, new RegExp(`## Pe de rost: \`roluri/personal-asistent/caiet/pe-de-rost\\.md\`\\n\\nÎncărcat la pornirea sesiunii \\(${m.note.length} note, cele mai întărite\\); aici, restul:\\n`));
  assert.doesNotMatch(t, /Nota 20:/, 'ce a adus pornirea nu se repetă');
  assert.strictEqual((t.match(/^- 2026-11-0\d · discuția · spus de om: Nota \d+:/gm) || []).length, m.ramase);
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
  assert.match(r.text, /^# Quark, Vânzări: fișa, caietul, contextul treburii și standardul procesului\n\nActivitățile tale din procesul „ofertare”, cu felul de lucru; procedura fiecăreia e în fișierul ei, de deschis când treaba o cere:\n- Calculul prețului \(asistat\): `operational\/procese\/ofertare\/activitati\/calcul-pret\.md`\n- Redactarea ofertei \(autonom\): `operational\/procese\/ofertare\/activitati\/redactare\.md`\n\nO temă a caietului o deschizi din cuprins[^\n]*\n\n## Fișa: /);
  // contextul treburii (29 nov.): procesul, cu rezultatul lui; macroprocesul nu există în loc, deci nu se numește
  assert.match(r.text, /\n## Notele zilei: `roluri\/vanzari\/caiet\.md`\n\n- Prețul se spune fără TVA\.\n\n## Contextul treburii: `operational\/procese\/ofertare\/proces\.md`\n\nProcesul „Ofertare” \(`ofertare`\):\n- Rezultatul: oferta trimisă clientului\n\n## Standardul procesului: `operational\/procese\/ofertare\/standard\.md`\n\nOferta e valabilă 30 de zile\.\n$/);
  assert.doesNotMatch(r.text, /Trimiterea ofertei|Pe larg, doar în fișierul activității/, 'activitățile altui rol nu apar, iar procedurile nu se încarcă întregi');
  assert.match(sertare(d, 'logistica', { proces: 'ofertare' }).text, /- Trimiterea ofertei \(manual\): `operational\/procese\/ofertare\/activitati\/trimitere\.md`/);
  const fara = sertare(d, 'vanzari', { proces: 'livrare' }).text;
  assert.match(fara, /Procesul „livrare” nu are încă `standard\.md`\.\n\nRolul nu răspunde de nicio activitate a procesului „livrare”\./);
  assert.match(sertare(d, 'vanzari', { proces: 'nu-exista' }).text, /Procesul „nu-exista” nu e definit în `operational\/procese\/`\./);
  // comanda: --proces sau --proiect, nu amândouă
  const rol = (...a) => execFileSync('node', [path.join(RADACINA, 'rol.js'), ...a, '--loc', d], { stdio: 'pipe' }).toString();
  assert.match(rol('vanzari', '--proces', 'ofertare'), /^# Quark, Vânzări: fișa, caietul, contextul treburii și standardul procesului\n\nActivitățile tale din procesul „ofertare”/);
  assert.throws(() => rol('vanzari', '--proces', 'ofertare', '--proiect', 'crm'), /O treabă se dă cu un singur element: taskul, livrabilul, procesul sau proiectul/);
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

// Instalarea și cadența consolidării, cu comanda `consolidare.js`, sunt în `teste/consolidare.test.js`.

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
  assert.match(sertare(d, 'psi').text, /Citești intrările noi din `roluri\/psi\/schimbari\.md` și faci pașii din `roluri\/psi\/indrumari\/schimbari\.md`/);
});

// 1.17 (lucrul pregătit, raportul 105, §6; S133): la al doilea proiect pregătit, sertarele rolului au ce a ales omul la primul.
test('S133: sertarele rolului au alegerile omului la ce a pregătit rolul (proiectele lui), cel mult 800 de caractere; ale altui rol, nu', () => {
  const d = loc({
    'loc.yaml': 'id: atelier\nnume: "Atelier"\nfel: organizatie\nlimba: ro\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: ana\n    nume: Ana\n  - id: matei\n    nume: Matei\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\npersonaj: "Vera"\nfunctie: "Vânzări"\ntitular: liviu\n---\n',
    'roluri/ssm/fisa.md': '---\nid: ssm\npersonaj: "Scotty"\n---\n',
  });
  fs.mkdirSync(path.join(d, '.git'), { recursive: true });
  assert.doesNotMatch(sertare(d, 'vanzari').text, /Ce a ales omul/, 'fără alegeri, nimic');
  const PR = require('../nucleu/proiecte');
  const C = require('../nucleu/contract');
  const r = PR.pregateste(d, { titlu: 'Oferta pentru baie', responsabil: 'om:liviu', livrabile: [{ titlu: 'Devizul', id: 'devizul', taskuri: [{ titlu: 'Cere prețurile', responsabil: 'om:ana' }] }, { titlu: 'Anunțul', id: 'anuntul' }] }, { de: 'rol:vanzari' });
  const v = () => require('../nucleu/model').proiect(d, 'oferta-pentru-baie').versiune;
  const scrie = (x) => assert.ok(!C.executa(d, 'propus.schimba', { cheie: 'proiect:oferta-pentru-baie', versiune: v(), ...x }, { de: 'om:liviu' }).eroare);
  scrie({ schimbari: [{ parte: `task:${r.taskuri[0].id}`, campuri: { responsabil: 'om:matei' } }] });
  scrie({ schimbari: [{ scoate: 'livrabil:oferta-pentru-baie/anuntul' }] });
  const t = sertare(d, 'vanzari').text;
  const bucata = /\n## Ce a ales omul la ce ai pregătit\n\n([\s\S]*?)(?=\n## |\n?$)/.exec(t);
  assert.ok(bucata, t.slice(-600));
  assert.match(bucata[1], /^Ce a ales omul la ce ai pregătit, ultimele 60 de zile \(date de program; ține seama de ele când pregătești din nou\):\n- \d+ [a-z]+\.? · proiectul „Oferta pentru baie” · „Cere prețurile”: corectat omul: ana → matei; „Anunțul”: scos din propunere$/);
  assert.ok(bucata[1].length <= 800);
  assert.doesNotMatch(sertare(d, 'ssm').text, /Ce a ales omul/, 'ale altui rol, nu');
  // multe alegeri: plafonul ține
  for (let i = 0; i < 12; i += 1) PR.pregateste(d, { titlu: `Oferta ${i} ${'x'.repeat(150)}`, id: `oferta-${i}`, responsabil: 'om:liviu' }, { de: 'rol:vanzari' });
  for (let i = 0; i < 12; i += 1) assert.ok(!C.executa(d, 'propus.lasa', { cheie: `proiect:oferta-${i}`, versiune: 1, alegere: 'nu-e-cazul', motiv: `motivul ${i} ${'y'.repeat(100)}` }, { de: 'om:liviu' }).eroare);
  const mult = /\n## Ce a ales omul la ce ai pregătit\n\n([\s\S]*?)(?=\n## |\n?$)/.exec(sertare(d, 'vanzari').text)[1];
  assert.ok(mult.length <= 800 && mult.split('\n').length <= 11, `${mult.length}`);
});
