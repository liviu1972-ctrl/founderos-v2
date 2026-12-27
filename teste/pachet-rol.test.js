'use strict';
// Rolul prefabricat (§7): instalarea dintr-un pachet și aducerea la zi, fără să se atingă ce e al locului.
// Pachetul aduce rolul (fișa, îndrumările, cunoașterea) și procesele lui, cu activitățile lor.
const temp = require('./temp');
const publica = require('./publica');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { instaleazaRol, aduceLaZiRolurile } = require('../nucleu/pachet-rol');
const { frontmatter } = require('../nucleu/yaml');

const PROGRAM = path.join(__dirname, '..');

function scrie(baza, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(baza, rel)), { recursive: true });
    fs.writeFileSync(path.join(baza, rel), text);
  }
}

const fisa = (corp) => `---\nid: ssm-su\npersonaj: "SSM și SU"\nvoce: "precis"\nfunctie: "Securitatea muncii și situații de urgență"\nse_ocupa_de: "instruirile și stingătoarele"\n---\n\n# SSM și SU\n\n${corp}\n`;
// Procesul cu declanșator automat al pachetului: fosta rutină, cu o activitate autonomă.
const lunar = (rezultat = 'lista termenelor') => `---\nid: ssm-su-verificare-lunara\ntitlu: "Verificarea lunară SSM și SU"\nmacroproces: administrativ-legal\nstare: activ\nrezultat: "${rezultat}"\ndeclansator:\n  fel: timp\n  cadenta: lunar\n  fereastra: zi-lucratoare\nactivitati: [verificare]\n---\n\nVerificarea lunară.\n`;
const verificare = (pasi) => `---\nid: verificare\ntitlu: "Verificarea termenelor"\nrol: ssm-su\nfel_de_lucru: autonom\nunelte_permise: [citire-fisiere, scriere-fisiere]\nciteste_din_afara: false\n---\n\n## Pași\n\n- ${pasi}\n`;
// Un proces pornit de om, cu o activitate asistată.
const control = '---\nid: ssm-su-control\ntitlu: "Pregătirea unui control"\nmacroproces: administrativ-legal\nstare: activ\nrezultat: "dosarul de control"\ndeclansator:\n  fel: om\nactivitati: [pregatire]\n---\n';
const pregatire = '---\nid: pregatire\ntitlu: "Pregătirea dosarului"\nrol: ssm-su\nfel_de_lucru: asistat\n---\n\n## Pași\n\n- Află ce control e.\n';

const LUNAR = 'operational/procese/ssm-su-verificare-lunara';
const CONTROL = 'operational/procese/ssm-su-control';

function pregateste() {
  const radacina = temp('fos-pachet-');
  const pachet = path.join(radacina, 'pachet');
  const loc = path.join(radacina, 'organizatie');
  scrie(pachet, {
    'pachet.yaml': 'id: ssm-su\nversiune: 1.0.0\nnume: "SSM și SU"\n',
    'rol/fisa.md': fisa('Mandatul, versiunea 1.'),
    'rol/indrumari/onboarding.md': '# Onboarding\n\nÎntrebările.\n',
    'rol/cunoastere/ssm.md': '# SSM\n\nLegea, versiunea 1.\n',
    'rol/cunoastere/vechi.md': '# De scos\n',
    'procese/ssm-su-verificare-lunara/proces.md': lunar(),
    'procese/ssm-su-verificare-lunara/activitati/verificare.md': verificare('Pașii, versiunea 1.'),
    'procese/ssm-su-control/proces.md': control,
    'procese/ssm-su-control/activitati/pregatire.md': pregatire,
  });
  scrie(loc, { 'loc.yaml': 'id: organizatie\nnume: "Organizația"\nfel: organizatie\nadmin_agenti: ana\n' });
  return { radacina, pachet, loc };
}

const citeste = (loc, rel) => fs.readFileSync(path.join(loc, rel), 'utf8');

test('instalarea: fișa cu titularul și versiunea, îndrumările, cunoașterea și procesele cu activitățile lor ajung în loc', () => {
  const { pachet, loc } = pregateste();
  // rolul vine pregătit, nepornit, cu onboardingul de făcut (§7)
  const r = instaleazaRol({ pachet, loc, personaj: 'Tuvok' });
  assert.deepStrictEqual([r.id, r.versiune, r.dinVersiunea, r.noi.length], ['ssm-su', '1.0.0', null, 8]);
  const f = citeste(loc, 'roluri/ssm-su/fisa.md');
  assert.match(f, /^---\nid: ssm-su\ntitular: ana\nonboarding: de-facut\nstare: pregatit\npachet: "ssm-su@1\.0\.0"\npersonaj: "Tuvok"\nvoce: "precis"\n/);
  assert.ok(fs.existsSync(path.join(loc, 'roluri/ssm-su/indrumari/onboarding.md')));
  // procesul cu declanșator automat vine în probă, cu gazda completată; restul antetului e al pachetului
  const p = frontmatter(citeste(loc, `${LUNAR}/proces.md`)).date;
  assert.deepStrictEqual([p.id, p.stare, p.gazda, p.macroproces, p.declansator, p.activitati],
    ['ssm-su-verificare-lunara', 'proba', 'organizatie', 'administrativ-legal', { fel: 'timp', cadenta: 'lunar', fereastra: 'zi-lucratoare' }, ['verificare']]);
  assert.match(citeste(loc, `${LUNAR}/activitati/verificare.md`), /fel_de_lucru: autonom[\s\S]*Pașii, versiunea 1\./);
  // procesul pornit de om vine cum e în pachet: starea lui nu pornește nimic singură
  assert.strictEqual(citeste(loc, `${CONTROL}/proces.md`), control);
  assert.ok(fs.existsSync(path.join(loc, `${CONTROL}/activitati/pregatire.md`)));
  // locul ține minte în pachet.json ce a adus pachetul, și din procese
  const manifest = JSON.parse(citeste(loc, 'roluri/ssm-su/pachet.json'));
  assert.strictEqual(manifest.versiune, '1.0.0');
  for (const rel of [`${LUNAR}/proces.md`, `${LUNAR}/activitati/verificare.md`, `${CONTROL}/proces.md`, 'roluri/ssm-su/indrumari/onboarding.md']) assert.ok(manifest.fisiere[rel], rel);
  // modelul citește procesele aduse fără nimic de semnalat la ele (rolul are fișă, prima activitate e autonomă)
  scrie(loc, { 'operational/macroprocese/administrativ-legal.md': '---\nid: administrativ-legal\ntitlu: "Administrativ și legal"\n---\n', 'membri.yaml': 'membri:\n  - id: ana\n    nume: Ana\n    nivel: admin\n' });
  assert.deepStrictEqual(require('../nucleu/model').verifica(loc), []);
  // a doua rulare cu același pachet nu schimbă nimic
  const r2 = instaleazaRol({ pachet, loc });
  assert.deepStrictEqual([r2.noi, r2.aduseLaZi, r2.pastrate, r2.scoase], [[], [], [], []]);
});

test('aducerea la zi: partea pachetului se înlocuiește, ce e al locului rămâne', () => {
  const { pachet, loc } = pregateste();
  instaleazaRol({ pachet, loc });
  // locul: pornește rolul, încheie onboardingul, îi schimbă personajul, scrie în caiet și își schimbă o activitate
  const caleFisa = path.join(loc, 'roluri/ssm-su/fisa.md');
  fs.writeFileSync(caleFisa, fs.readFileSync(caleFisa, 'utf8').replace('stare: pregatit\n', '').replace('onboarding: de-facut', 'onboarding: incheiat').replace('personaj: "SSM și SU"', 'personaj: "Tuvok"'));
  scrie(loc, { 'roluri/ssm-su/caiet.md': 'Ce am aflat în organizație.\n', [`${LUNAR}/activitati/verificare.md`]: verificare('Pașii noștri.') });
  // pachetul: versiune nouă, cu fișa și cunoașterea schimbate și un fișier scos
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.1.0\n', 'rol/fisa.md': fisa('Mandatul, versiunea 2.'), 'rol/cunoastere/ssm.md': '# SSM\n\nLegea, versiunea 2.\n',
    'procese/ssm-su-verificare-lunara/activitati/verificare.md': verificare('Pașii, versiunea 2.') });
  fs.rmSync(path.join(pachet, 'rol/cunoastere/vechi.md'));

  const r = instaleazaRol({ pachet, loc });
  assert.deepStrictEqual([r.dinVersiunea, r.versiune], ['1.0.0', '1.1.0']);
  assert.deepStrictEqual(r.aduseLaZi, ['roluri/ssm-su/cunoastere/ssm.md', 'roluri/ssm-su/fisa.md']);
  assert.deepStrictEqual(r.pastrate, [`${LUNAR}/activitati/verificare.md`]);
  assert.deepStrictEqual(r.scoase, ['roluri/ssm-su/cunoastere/vechi.md']);
  const f = fs.readFileSync(caleFisa, 'utf8');
  assert.match(f, /personaj: "Tuvok"/);
  assert.match(f, /pachet: "ssm-su@1\.1\.0"/);
  assert.match(f, /Mandatul, versiunea 2\./);
  assert.doesNotMatch(f, /stare:/, 'rolul pornit de loc rămâne pornit');
  assert.match(f, /onboarding: incheiat/, 'onboardingul încheiat nu se reia');
  assert.match(citeste(loc, `${LUNAR}/activitati/verificare.md`), /Pașii noștri/);
  assert.strictEqual(citeste(loc, 'roluri/ssm-su/caiet.md'), 'Ce am aflat în organizație.\n');

  // o fișă cu corpul rescris de loc rămâne a lui; doar versiunea se notează
  fs.writeFileSync(caleFisa, f.replace('Mandatul, versiunea 2.', 'Mandatul nostru.'));
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.2.0\n', 'rol/fisa.md': fisa('Mandatul, versiunea 3.') });
  const r3 = instaleazaRol({ pachet, loc });
  assert.ok(r3.pastrate.includes('roluri/ssm-su/fisa.md'));
  assert.match(fs.readFileSync(caleFisa, 'utf8'), /pachet: "ssm-su@1\.2\.0"[\s\S]*Mandatul nostru\./);
});

test('procesul adus de pachet: aducerea la zi îi înlocuiește partea pachetului și lasă alegerile locului', () => {
  const { pachet, loc } = pregateste();
  instaleazaRol({ pachet, loc });
  const caleProces = path.join(loc, LUNAR, 'proces.md');
  // locul pornește procesul, îl pune pe contul unui om, îl mută la alt macroproces și îi dă o divizie
  fs.writeFileSync(caleProces, fs.readFileSync(caleProces, 'utf8').replace('stare: proba', 'stare: activ').replace('gazda: organizatie', 'gazda: ana')
    .replace('macroproces: administrativ-legal', 'macroproces: oameni\ndivizie: nord'));
  // fără nimic nou în pachet, alegerile locului nu se văd ca o schimbare
  const r0 = instaleazaRol({ pachet, loc });
  assert.deepStrictEqual([r0.aduseLaZi, r0.pastrate], [[], []]);
  // pachetul își schimbă procesul: alt rezultat și încă o activitate
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.1.0\n',
    'procese/ssm-su-verificare-lunara/proces.md': lunar('lista termenelor, pe trei trepte').replace('activitati: [verificare]', 'activitati: [verificare, predare]'),
    'procese/ssm-su-verificare-lunara/activitati/predare.md': '---\nid: predare\ntitlu: "Predarea listei"\nrol: ssm-su\nfel_de_lucru: asistat\n---\n' });
  const r = instaleazaRol({ pachet, loc });
  assert.deepStrictEqual([r.noi, r.aduseLaZi, r.pastrate], [[`${LUNAR}/activitati/predare.md`], [`${LUNAR}/proces.md`], []]);
  const p = frontmatter(fs.readFileSync(caleProces, 'utf8')).date;
  assert.deepStrictEqual([p.stare, p.gazda, p.macroproces, p.divizie], ['activ', 'ana', 'oameni', 'nord'], 'alegerile locului rămân');
  assert.deepStrictEqual([p.rezultat, p.activitati], ['lista termenelor, pe trei trepte', ['verificare', 'predare']], 'partea pachetului e cea nouă');
  // un proces nou într-o versiune nouă vine și el în probă, ca la instalare
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.2.0\n',
    'procese/ssm-su-email/proces.md': '---\nid: ssm-su-email\ntitlu: "Fișele de la medic"\ndeclansator:\n  fel: email\n  de_la: "medic@example.com"\n  verifica_la: "4h"\ngazda: ana\nactivitati: [citire]\n---\n',
    'procese/ssm-su-email/activitati/citire.md': '---\nid: citire\nrol: ssm-su\nfel_de_lucru: autonom\n---\n' });
  instaleazaRol({ pachet, loc });
  const e = frontmatter(citeste(loc, 'operational/procese/ssm-su-email/proces.md')).date;
  assert.deepStrictEqual([e.stare, e.gazda], ['proba', 'ana'], 'gazda spusă de pachet rămâne; starea e proba');
  assert.strictEqual(frontmatter(fs.readFileSync(caleProces, 'utf8')).date.stare, 'activ');

  // un proces rescris de loc dincolo de alegerile lui (aici, titlul) rămâne al locului
  fs.writeFileSync(caleProces, fs.readFileSync(caleProces, 'utf8').replace('titlu: "Verificarea lunară SSM și SU"', 'titlu: "Verificarea noastră"'));
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.3.0\n', 'procese/ssm-su-verificare-lunara/proces.md': lunar('altă listă') });
  const r3 = instaleazaRol({ pachet, loc });
  assert.deepStrictEqual(r3.pastrate, [`${LUNAR}/proces.md`]);
  assert.match(fs.readFileSync(caleProces, 'utf8'), /titlu: "Verificarea noastră"[\s\S]*rezultat: "lista termenelor, pe trei trepte"/);
  assert.doesNotMatch(fs.readFileSync(caleProces, 'utf8'), /altă listă/);

  // un proces scos din pachet pleacă din loc cu tot cu folder, dacă locul nu l-a schimbat; alegerile locului nu-l țin
  const caleControl = path.join(loc, CONTROL, 'proces.md');
  fs.writeFileSync(caleControl, fs.readFileSync(caleControl, 'utf8').replace('stare: activ', 'stare: pauza'));
  fs.rmSync(path.join(pachet, 'procese/ssm-su-control'), { recursive: true });
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.4.0\n' });
  const r4 = instaleazaRol({ pachet, loc });
  assert.deepStrictEqual(r4.scoase, [`${CONTROL}/activitati/pregatire.md`, `${CONTROL}/proces.md`]);
  assert.ok(!fs.existsSync(path.join(loc, CONTROL)), 'folderul procesului scos nu rămâne gol');
});

test('rețeta 3: frecvența rutinei e a organizației; „semestrial”, apoi „niciodata”, rămân la o versiune nouă, iar restul procesului se aduce la zi', () => {
  const { pachet, loc } = pregateste();
  instaleazaRol({ pachet, loc });
  const caleProces = path.join(loc, LUNAR, 'proces.md');
  const dec = () => frontmatter(fs.readFileSync(caleProces, 'utf8')).date.declansator;
  // la onboarding, agentul potrivește rutina: o firmă mică, semestrial, pe 5, între 9 și 12 (fără fereastra pachetului)
  fs.writeFileSync(caleProces, fs.readFileSync(caleProces, 'utf8').replace('  cadenta: lunar\n  fereastra: zi-lucratoare\n', '  cadenta: semestrial\n  ziua: 5\n  ore: 9-12\n'));
  // alegerea locului nu e o schimbare a procesului
  const r0 = instaleazaRol({ pachet, loc });
  assert.deepStrictEqual([r0.aduseLaZi, r0.pastrate], [[], []]);
  // pachetul: versiune nouă, cu alt rezultat și altă frecvență obișnuită
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.1.0\n', 'procese/ssm-su-verificare-lunara/proces.md': lunar('lista termenelor, pe trei trepte').replace('cadenta: lunar', 'cadenta: saptamanal') });
  const r = instaleazaRol({ pachet, loc });
  assert.deepStrictEqual([r.aduseLaZi, r.pastrate], [[`${LUNAR}/proces.md`], []], 'procesul nu îngheață');
  assert.deepStrictEqual(dec(), { fel: 'timp', cadenta: 'semestrial', ziua: 5, ore: '9-12' }, 'frecvența locului rămâne, fără fereastra pachetului');
  assert.strictEqual(frontmatter(fs.readFileSync(caleProces, 'utf8')).date.rezultat, 'lista termenelor, pe trei trepte', 'restul e al pachetului');
  // apoi procesul nu se mai aplică: „niciodata”, cu motivul în declanșator (al locului, ca frecvența)
  fs.writeFileSync(caleProces, fs.readFileSync(caleProces, 'utf8').replace('  cadenta: semestrial\n', '  cadenta: niciodata\n  motiv: "firma nu are angajați: nimic de verificat"\n'));
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.2.0\n', 'procese/ssm-su-verificare-lunara/proces.md': lunar('lista termenelor, a treia formă') });
  const r2 = instaleazaRol({ pachet, loc });
  assert.deepStrictEqual([r2.aduseLaZi, r2.pastrate], [[`${LUNAR}/proces.md`], []]);
  assert.deepStrictEqual([dec().cadenta, dec().motiv, frontmatter(fs.readFileSync(caleProces, 'utf8')).date.rezultat], ['niciodata', 'firma nu are angajați: nimic de verificat', 'lista termenelor, a treia formă']);
  // corpul schimbat de loc face procesul al locului; frecvența și motivul singure nu
  fs.writeFileSync(caleProces, fs.readFileSync(caleProces, 'utf8').replace('Verificarea lunară.', 'Verificarea noastră.'));
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.3.0\n', 'procese/ssm-su-verificare-lunara/proces.md': lunar('lista termenelor, a patra formă') });
  assert.deepStrictEqual(instaleazaRol({ pachet, loc }).pastrate, [`${LUNAR}/proces.md`]);
  fs.writeFileSync(caleProces, fs.readFileSync(caleProces, 'utf8').replace('Verificarea noastră.', 'Verificarea lunară.'));
  // modelul îl citește, iar ceasul nu-l socotește scadent niciodată
  scrie(loc, { 'operational/macroprocese/administrativ-legal.md': '---\nid: administrativ-legal\ntitlu: "Administrativ și legal"\n---\n', 'membri.yaml': 'membri:\n  - id: ana\n    nume: Ana\n    nivel: admin\n' });
  assert.deepStrictEqual(require('../nucleu/model').verifica(loc), []);
  assert.deepStrictEqual(require('../nucleu/ceas').calendar(loc, { acum: new Date(2026, 11, 1, 10) }).filter((x) => x.id === 'ssm-su-verificare-lunara'), []);
});

test('rețeta 3: un manifest de dinainte (amprenta cu frecvența pachetului) nu face procesul neschimbat „schimbat de loc”', () => {
  const { pachet, loc } = pregateste();
  instaleazaRol({ pachet, loc });
  // manifestul vechi ținea amprenta procesului cu tot cu frecvență (fără stare, gazdă, macroproces, divizie)
  const caleManifest = path.join(loc, 'roluri/ssm-su/pachet.json');
  const m = JSON.parse(fs.readFileSync(caleManifest, 'utf8'));
  const { puneCheie } = require('../nucleu/pachet-rol');
  const vechi = ['stare', 'gazda', 'macroproces', 'divizie'].reduce((t, k) => puneCheie(t, k, null), fs.readFileSync(path.join(loc, LUNAR, 'proces.md'), 'utf8'));
  m.fisiere[`${LUNAR}/proces.md`] = require('crypto').createHash('sha256').update(vechi).digest('hex').slice(0, 16);
  fs.writeFileSync(caleManifest, JSON.stringify(m));
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.1.0\n', 'procese/ssm-su-verificare-lunara/proces.md': lunar('altă listă') });
  const r = instaleazaRol({ pachet, loc });
  assert.deepStrictEqual([r.aduseLaZi, r.pastrate], [[`${LUNAR}/proces.md`], []]);
});

test('pachetul nu se pune peste un proces făcut de loc cu același id', () => {
  const { pachet, loc } = pregateste();
  // locul are deja un proces al lui cu id-ul unuia din pachet
  scrie(loc, { [`${CONTROL}/proces.md`]: '---\nid: ssm-su-control\ntitlu: "Controlul nostru"\ndeclansator:\n  fel: om\n---\n' });
  assert.throws(() => instaleazaRol({ pachet, loc }), /are deja un proces „ssm-su-control” făcut aici, nu din acest pachet/);
  assert.ok(!fs.existsSync(path.join(loc, 'roluri/ssm-su')), 'refuzul vine înainte de orice scriere');
  assert.match(citeste(loc, `${CONTROL}/proces.md`), /Controlul nostru/);
  fs.rmSync(path.join(loc, 'operational'), { recursive: true });
  instaleazaRol({ pachet, loc });
  // la aducerea la zi: un proces nou al pachetului dă peste unul făcut între timp de loc; rolul rămâne la versiunea lui
  scrie(loc, { 'operational/procese/ssm-su-eveniment/proces.md': '---\nid: ssm-su-eveniment\ntitlu: "Al nostru"\n---\n' });
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.1.0\n', 'procese/ssm-su-eveniment/proces.md': '---\nid: ssm-su-eveniment\ntitlu: "Un eveniment"\ndeclansator:\n  fel: om\n---\n' });
  publica(pachet);
  const [r] = aduceLaZiRolurile(loc, { retea: false });
  assert.match(r.eroare, /are deja un proces „ssm-su-eveniment” făcut aici/);
  assert.strictEqual(JSON.parse(citeste(loc, 'roluri/ssm-su/pachet.json')).versiune, '1.0.0');
  assert.match(citeste(loc, 'operational/procese/ssm-su-eveniment/proces.md'), /Al nostru/);
  // un proces fără proces.md nu e un proces
  fs.rmSync(path.join(loc, 'operational/procese/ssm-su-eveniment'), { recursive: true });
  fs.rmSync(path.join(pachet, 'procese/ssm-su-eveniment/proces.md'));
  scrie(pachet, { 'procese/ssm-su-eveniment/activitati/pe-loc.md': '---\nid: pe-loc\n---\n' });
  assert.throws(() => instaleazaRol({ pachet, loc }), /Procesul „ssm-su-eveniment” din pachet nu are proces\.md/);
});

test('pachetul nu se pune peste un rol făcut în loc; comanda face asistentul și harta', () => {
  const { radacina, pachet, loc } = pregateste();
  scrie(loc, { 'roluri/ssm-su/fisa.md': '---\nid: ssm-su\n---\nFăcut aici.\n' });
  assert.throws(() => instaleazaRol({ pachet, loc }), /făcut aici, nu din pachet/);
  fs.rmSync(path.join(loc, 'roluri'), { recursive: true });
  // un pachet fără onboarding nu e un rol prefabricat; onboardingul stă în îndrumări, nu în vechiul `proceduri/`
  fs.renameSync(path.join(pachet, 'rol/indrumari/onboarding.md'), path.join(pachet, 'o.md'));
  scrie(pachet, { 'rol/proceduri/onboarding.md': '# Onboarding, pe calea veche\n' });
  assert.throws(() => instaleazaRol({ pachet, loc }), /nu are rol\/indrumari\/onboarding\.md: un rol prefabricat vine cu onboardingul lui/);
  fs.rmSync(path.join(pachet, 'rol/proceduri'), { recursive: true });
  fs.renameSync(path.join(pachet, 'o.md'), path.join(pachet, 'rol/indrumari/onboarding.md'));
  // se instalează doar o versiune publicată
  assert.throws(() => execFileSync('node', [path.join(PROGRAM, 'rol-din-pachet.js'), pachet, loc], { stdio: 'pipe' }), /nu are nicio versiune publicată/);
  publica(pachet);
  const comanda = (...x) => execFileSync('node', [path.join(PROGRAM, 'rol-din-pachet.js'), pachet, loc, '--personaj', 'Tuvok', ...x],
    { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(radacina, 'profil') } });
  // instalat, rolul e pregătit: fără agent, pe rândul celor nepornite
  comanda();
  assert.match(fs.readFileSync(path.join(loc, 'roluri/harta.md'), 'utf8'), /Pregătite, nepornite[^\n]*\*\*Tuvok\*\*/);
  assert.ok(!fs.existsSync(path.join(loc, '.claude/agents/ssm-su.md')));
  // pornit de om (rândul `stare` scos din fișă): harta spune că prima lui treabă e onboardingul
  const caleFisa = path.join(loc, 'roluri/ssm-su/fisa.md');
  fs.writeFileSync(caleFisa, fs.readFileSync(caleFisa, 'utf8').replace('stare: pregatit\n', ''));
  comanda();
  assert.match(fs.readFileSync(path.join(loc, 'roluri/harta.md'), 'utf8'), /- \*\*Tuvok\*\*, Securitatea muncii și situații de urgență[^\n]*Onboardingul nu e făcut: întâi `roluri\/ssm-su\/indrumari\/onboarding\.md`; omului îi spui că îl pornește pe nume \(„Tuvok, hai să facem onboardingul”\)\.\n/);
  assert.ok(fs.existsSync(path.join(loc, '.claude/agents/ssm-su.md')));
  // onboardingul încheiat: rândul dispare din hartă
  fs.writeFileSync(caleFisa, fs.readFileSync(caleFisa, 'utf8').replace('onboarding: de-facut', 'onboarding: incheiat'));
  comanda();
  assert.doesNotMatch(fs.readFileSync(path.join(loc, 'roluri/harta.md'), 'utf8'), /Onboardingul nu e făcut/);
});

test('cărțile schimbate ajung la rol și când fișa e păstrată sau lista schimbărilor vine prima oară; titularul e din membri.yaml (citirea critică din 12 nov.)', () => {
  const { pachet, loc } = pregateste();
  instaleazaRol({ pachet, loc });
  const caleFisa = path.join(loc, 'roluri/ssm-su/fisa.md');
  // locul pornește rolul, face onboardingul și îi rescrie corpul fișei
  fs.writeFileSync(caleFisa, fs.readFileSync(caleFisa, 'utf8').replace('stare: pregatit\n', '').replace('onboarding: de-facut', 'onboarding: incheiat').replace('Mandatul, versiunea 1.', 'Mandatul nostru.'));
  // versiunea nouă aduce, pentru prima oară, lista schimbărilor din bibliotecă
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.1.0\n', 'rol/schimbari.md': '# Lista schimbărilor\n\n- 2026-11-12: articolul 26.\n' });
  const r = instaleazaRol({ pachet, loc });
  assert.ok(r.pastrate.includes('roluri/ssm-su/fisa.md'));
  const f = fs.readFileSync(caleFisa, 'utf8');
  assert.match(f, /schimbari: de-citit/);
  assert.match(f, /Mandatul nostru\./);
  // titularul trebuie să fie un om al locului
  scrie(loc, { 'membri.yaml': 'membri:\n  - id: ana\n    nume: Ana\n    nivel: admin\n' });
  assert.throws(() => instaleazaRol({ pachet, loc, titular: 'luciana' }), /nu e în membri\.yaml/);
});

test('sursa pachetului se ține față de loc: pe alt calculator, aducerea la zi ia clona de acolo (proba 11)', () => {
  const { radacina, pachet, loc } = pregateste();
  publica(pachet);
  instaleazaRol({ pachet, loc });
  assert.strictEqual(JSON.parse(citeste(loc, 'roluri/ssm-su/pachet.json')).sursa, '../pachet');
  // „al doilea calculator”: aceeași așezare, altă rădăcină, cu clona lui a pachetelor
  const alta = temp('fos-pachet-b-');
  fs.cpSync(radacina, alta, { recursive: true });
  const pachetB = path.join(alta, 'pachet');
  const locB = path.join(alta, 'organizatie');
  scrie(pachetB, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.1.0\nnume: "SSM și SU"\n', 'rol/cunoastere/ssm.md': '# SSM\n\nLegea, versiunea 1.1.\n' });
  publica(pachetB);
  const [r] = aduceLaZiRolurile(locB, { retea: false });
  assert.strictEqual(r.versiune, '1.1.0');
  assert.match(citeste(locB, 'roluri/ssm-su/cunoastere/ssm.md'), /versiunea 1\.1/);
  assert.deepStrictEqual(aduceLaZiRolurile(loc, { retea: false }), [], 'primul calculator nu vede pachetele celuilalt');
  // un manifest vechi, cu sursa absolută, se citește la fel
  const m = JSON.parse(citeste(loc, 'roluri/ssm-su/pachet.json'));
  fs.writeFileSync(path.join(loc, 'roluri/ssm-su/pachet.json'), JSON.stringify({ ...m, sursa: pachet.split(path.sep).join('/') }));
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.0.1\nnume: "SSM și SU"\n' });
  publica(pachet);
  assert.strictEqual(aduceLaZiRolurile(loc, { retea: false })[0].versiune, '1.0.1');
  // o versiune instalată mai nouă decât ultima publicată nu coboară
  const m2 = JSON.parse(citeste(loc, 'roluri/ssm-su/pachet.json'));
  fs.writeFileSync(path.join(loc, 'roluri/ssm-su/pachet.json'), JSON.stringify({ ...m2, versiune: '2.0.0' }));
  assert.deepStrictEqual(aduceLaZiRolurile(loc, { retea: false }), []);
});

// Memoria agenților, §7, scenariul 8: o carte a rolului schimbată la aducerea la zi pune „de reverificat” pe semnele și
// pe notele caietului care stau pe partea schimbată, și doar pe ele.
test('scenariul 8 (aducerea la zi a rolului): articolul schimbat marchează doar semnele și notele de pe el; cartea scoasă, pe toate ale ei', () => {
  const S = require('../nucleu/semne');
  const B = require('../nucleu/biblioteca');
  const Caiet = require('../nucleu/caiet');
  const carte = (art2) => `---\ntitlu: "Legea 319/2006"\nfel: lege\nputere: obliga\npentru: "SSM"\nse_verifica: niciodata\n---\n\n# Legea 319/2006\n\n## Capitolul I: Dispoziții generale\n\n#### Articolul 1\n\nScopul legii.\n\n## Capitolul III: Obligațiile angajatorilor\n\n#### Articolul 6\n\n${art2}\n\n#### Articolul 7\n\nEvaluarea riscurilor.\n`;
  const { pachet, loc } = pregateste();
  scrie(pachet, {
    'rol/biblioteca/legea-319.md': carte('Angajatorul asigură securitatea.'),
    'rol/biblioteca/ordinul-1.md': '---\ntitlu: "Ordinul 1"\nfel: lege\nputere: obliga\npentru: "x"\nse_verifica: niciodata\n---\n\n# Ordinul 1\n\n#### Articolul 1\n\nText.\n',
    'rol/biblioteca/semne.md': '# Semnele locului\n\n## Semnele\n\n_Niciun semn încă._\n',
    'pachet.yaml': 'id: ssm-su\nversiune: 1.0.0\nnume: "SSM și SU"\nformulare: [biblioteca/semne.md]\n',
  });
  instaleazaRol({ pachet, loc, pornit: true });
  const rol = 'ssm-su';
  for (const titlu of ['Articolul 1', 'Articolul 6', 'Articolul 7', 'Capitolul III: Obligațiile angajatorilor']) S.puneSemn(loc, rol, { carte: 'legea-319', titlu, text: `folosim ${titlu}`, zi: '2026-11-20' });
  S.puneSemn(loc, rol, { carte: 'ordinul-1', titlu: 'Articolul 1', text: 'formularul', zi: '2026-11-20' });
  const nota = (nume, text, carte) => ({ data: '2026-11-20', sursa: 'legea 319', provenienta: 'verificat în sursă', text, nume, carti: [carte] });
  Caiet.scrieNota(loc, rol, 'instruiri', nota('n-aaaa', 'Angajatorul răspunde de securitate.', 'legea-319#Articolul 6'));
  Caiet.scrieNota(loc, rol, 'instruiri', nota('n-bbbb', 'Evaluarea riscurilor e obligatorie.', 'legea-319#Articolul 7'));
  Caiet.scrieNota(loc, rol, 'pe-de-rost', nota('n-cccc', 'Formularul vine din ordin.', 'ordinul-1#Articolul 1'));
  // versiunea nouă: articolul 6 schimbat, ordinul scos din pachet
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.1.0\nnume: "SSM și SU"\nformulare: [biblioteca/semne.md]\n', 'rol/biblioteca/legea-319.md': carte('Angajatorul asigură securitatea și sănătatea lucrătorilor.') });
  fs.rmSync(path.join(pachet, 'rol/biblioteca/ordinul-1.md'));
  const r = instaleazaRol({ pachet, loc });
  assert.ok(r.aduseLaZi.includes('roluri/ssm-su/biblioteca/legea-319.md'));
  assert.deepStrictEqual(r.deReverificat.map((d) => [d.carte, d.semne.length, d.note.map((n) => n.nume)]), [['legea-319', 2, ['n-aaaa']], ['ordinul-1', 1, ['n-cccc']]]);
  const dr = B.deReverificat(loc, rol);
  assert.deepStrictEqual(dr.semne.map((s) => `${s.carte}#${s.titlu}`).sort(), ['legea-319#Articolul 6', 'legea-319#Capitolul III: Obligațiile angajatorilor', 'ordinul-1#Articolul 1']);
  assert.deepStrictEqual(dr.note.map((n) => n.nume).sort(), ['n-aaaa', 'n-cccc']);
  // semnele sunt ale locului: rândurile nemarcate și textul fișierului rămân
  const text = citeste(loc, 'roluri/ssm-su/biblioteca/semne.md');
  assert.match(text, /^- legea-319#Articolul 7 · folosim Articolul 7 `×1 2026-11-20`$/m);
  assert.match(text, /^- legea-319#Articolul 6 · folosim Articolul 6 `×1 2026-11-20 · de reverificat`$/m);
  assert.match(text, /^# Semnele locului\n\n## Semnele\n\n- /);
  // a doua aducere, fără schimbare de carte, nu mai marchează nimic
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.2.0\nnume: "SSM și SU"\nformulare: [biblioteca/semne.md]\n' });
  assert.deepStrictEqual(instaleazaRol({ pachet, loc }).deReverificat, []);
});

test('memoria asistenților, §8: treapta de memorie pusă de loc (`memorie: mare`) rămâne după aducerea la zi', () => {
  const { pachet, loc } = pregateste();
  instaleazaRol({ pachet, loc });
  const caleFisa = path.join(loc, 'roluri/ssm-su/fisa.md');
  fs.writeFileSync(caleFisa, require('../nucleu/pachet-rol').puneCheie(fs.readFileSync(caleFisa, 'utf8'), 'memorie', 'mare'));
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.1.0\n', 'rol/fisa.md': fisa('Mandatul, versiunea 2.') });
  const r = instaleazaRol({ pachet, loc });
  assert.ok(r.aduseLaZi.includes('roluri/ssm-su/fisa.md'), 'fișa e adusă la zi, nu păstrată');
  const f = fs.readFileSync(caleFisa, 'utf8');
  assert.match(f, /^memorie: mare$/m);
  assert.match(f, /Mandatul, versiunea 2\./);
});

test('modelul asistentului (`model:` în fișă) e alegerea locului: rămâne după aducerea la zi (Liviu, 1 dec.)', () => {
  const { pachet, loc } = pregateste();
  instaleazaRol({ pachet, loc });
  const caleFisa = path.join(loc, 'roluri/ssm-su/fisa.md');
  fs.writeFileSync(caleFisa, require('../nucleu/pachet-rol').puneCheie(fs.readFileSync(caleFisa, 'utf8'), 'model', 'opus'));
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.1.0\n', 'rol/fisa.md': fisa('Mandatul, versiunea 2.') });
  const r = instaleazaRol({ pachet, loc });
  assert.ok(r.aduseLaZi.includes('roluri/ssm-su/fisa.md'), 'fișa e adusă la zi, nu păstrată');
  const f = fs.readFileSync(caleFisa, 'utf8');
  assert.match(f, /^model: opus$/m);
  assert.match(f, /Mandatul, versiunea 2\./);
});

test('pachetul 22, §7: un rol fără asistent n-are personaj și voce; instalarea cu --personaj se refuză', () => {
  const { pachet, loc } = pregateste();
  scrie(pachet, { 'rol/fisa.md': '---\nid: ssm-su\nagent: false\nfunctie: "Securitatea muncii"\n---\n\n# SSM\n' });
  assert.throws(() => instaleazaRol({ pachet, loc, personaj: 'Tuvok' }), /fără asistent \(agent: false\): n-are personaj și voce/);
  assert.ok(!fs.existsSync(path.join(loc, 'roluri', 'ssm-su')), 'nu s-a scris nimic');
  assert.strictEqual(instaleazaRol({ pachet, loc, titular: 'ana' }).id, 'ssm-su');
});
